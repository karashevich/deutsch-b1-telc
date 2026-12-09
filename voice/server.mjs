import { readFile } from 'node:fs/promises';
import { speakingFiles, speakingExercisesFrom } from '../exercises.mjs';
import { RequestError, body, hasText, json, jsonBody } from '../http.mjs';

const root = new URL('../', import.meta.url);
const apiKey = process.env.OPENROUTER_API_KEY?.trim();
const exerciseGroups = await Promise.all(speakingFiles.map(async (file, index) => {
  const data = JSON.parse(await readFile(new URL(file, root), 'utf8'));
  return speakingExercisesFrom(data, index + 1);
}));
const speakingExercises = new Map(exerciseGroups.flat().map(exercise => [exercise.id, exercise]));
const provider = { only: ['fish-audio'] };
const speechVoice = 'b5b77e8422b948efbf13be1e567a406c'; // Amelie, Fish Official German voice
const maxText = 3000;

async function openRouter(path, payload, signal) {
  const result = await fetch(`https://openrouter.ai/api/v1/${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.any([signal, AbortSignal.timeout(18_000)]),
    redirect: 'error',
  });
  if (!result.ok) {
    const status = result.status;
    await result.body?.cancel();
    if (status === 401 || status === 403) throw new RequestError(502, 'key');
    if (status === 429) throw new RequestError(429, 'rate');
    console.error(`OpenRouter ${path}: HTTP ${status}`);
    throw new RequestError(502, 'provider');
  }
  return result;
}

async function transcribe(request, response, signal) {
  if (request.headers['content-type'] !== 'audio/wav') throw new RequestError(415, 'invalid');
  const wav = await body(request, 1_500_000);
  if (wav.length <= 44 || wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE') {
    throw new RequestError(400, 'invalid');
  }
  const result = await openRouter('audio/transcriptions', {
    model: 'fish-audio/transcribe-2-pro:free',
    input_audio: { data: wav.toString('base64'), format: 'wav' },
    language: 'de',
    provider,
  }, signal);
  const { text } = await result.json();
  if (typeof text !== 'string') throw new RequestError(502, 'provider');
  const transcript = text.replace(/<\|?\s*speaker\s*:\s*\d+\s*\|?>/gi, ' ').replace(/\s+/g, ' ').trim();
  json(response, { text: transcript.slice(0, maxText) });
}

async function reply(request, response, signal) {
  const { exerciseId, history, role = 'A' } = await jsonBody(request, 240_000);
  const exercise = speakingExercises.get(exerciseId);
  if (!exercise || (exercise.part === 2 && role !== 'A' && role !== 'B') ||
      !Array.isArray(history) || history.length < 1 || history.length > 11 || history.length % 2 !== 1 ||
      !history.every((turn, index) => turn?.role === (index % 2 === 0 ? 'user' : 'assistant') &&
        hasText(turn.content) && turn.content.length <= maxText)) {
    throw new RequestError(400, 'invalid');
  }
  const partnerRole = role === 'A' ? 'B' : 'A';
  const instructions = {
    1: `Lernt euch in einem Gespräch kennen. Beantworte Fragen zu deiner Person mit glaubwürdigen, erfundenen Details, die du im Gespräch beibehältst.
Erzähle auch von dir und stelle kurze Rückfragen, die zum Gesagten passen. Frage pro Antwort höchstens nach einem Thema.`,
    2: `Die lernende Person hat Aufgabenblatt ${role}, du hast Aufgabenblatt ${partnerRole}.
Inhalt deines Aufgabenblatts: ${exercise.cards?.[partnerRole]?.source} sagt: „${exercise.cards?.[partnerRole]?.text}“
Fasse zu Beginn deine Karte kurz in eigenen Worten zusammen. Wechsle dann zum freien Austausch. Reagiere auf die Meinung der lernenden Person, begründe deine eigene Meinung und erzähle ein kurzes eigenes Beispiel. Frage nach einer Meinung oder Erfahrung, wenn es passt. Ihr dürft unterschiedlicher Meinung bleiben.`,
    3: `Ihr plant gemeinsam etwas.
Reagiere konkret auf den letzten Beitrag und beachte bisherige Absprachen. Mache eigene konkrete Vorschläge und stelle höchstens eine passende Rückfrage.
Wenn ihr euch auf einen Plan geeinigt habt, bestätige zum Schluss kurz, wer was macht.`,
  };
  const completionRule = exercise.part === 3
    ? 'Ein Punkt ist erst erledigt, wenn für alle seine Teile eine konkrete Vereinbarung getroffen wurde. Eine Person schlägt etwas vor und die andere stimmt zu, gegebenenfalls in deiner gerade erzeugten Antwort. Eine Erwähnung, ein Vorschlag ohne Zustimmung oder eine offene Frage zählen nicht. Prüfe nur Vereinbarungen aus dem Gespräch.'
    : 'Markiere einen Punkt, sobald die lernende Person ihn im Gespräch erfüllt hat. Eine Frage oder Aussage allein in deiner Rolle zählt dafür nicht.';
  const system = `Du bist der Gesprächspartner in einer telc-Deutsch-B1-Übung (Sprechen, Teil ${exercise.part}).
Antworte immer auf Deutsch auf B1-Niveau, in der Du-Form und in höchstens drei kurzen, natürlichen Sätzen.
${instructions[exercise.part]}
Wenn der Beitrag unverständlich ist oder vom Thema abweicht, frage kurz nach oder lenke zum Thema zurück.
Spiele die Rolle weiter, ohne Korrekturen, Regieanweisungen, Rollenbezeichnungen oder Markdown.

Thema: ${exercise.title}
Situation: ${exercise.situation}
Besprecht diese Punkte im Verlauf des Gesprächs:
${exercise.structure.map((point, index) => `${index + 1}. ${point}`).join('\n')}

Antworte als JSON-Objekt mit "text" (deine gesprochene Antwort) und "completed" (Liste der Nummern der erledigten Punkte).
${completionRule} Falls kein Punkt erledigt ist, gib eine leere Liste aus.`;
  const result = await openRouter('chat/completions', {
    model: process.env.OPENROUTER_CHAT_MODEL?.trim() || 'openrouter/free',
    messages: [
      { role: 'system', content: system },
      ...history.map(({ role, content }) => ({ role, content })),
    ],
    response_format: { type: 'json_object' },
    reasoning: { effort: 'none' },
    max_tokens: 450,
  }, signal);
  const completion = await result.json();
  const text = completion.choices?.[0]?.message?.content;
  if (!hasText(text)) throw new RequestError(502, 'provider');
  const content = text.trim().replace(/^```(?:json)?\s*|\s*```$/gi, '');
  if (!content.startsWith('{')) {
    json(response, { text: content.slice(0, maxText), completed: [] });
    return;
  }
  const resultBody = JSON.parse(content);
  if (!hasText(resultBody.text)) throw new RequestError(502, 'provider');
  const completed = Array.isArray(resultBody.completed) ? resultBody.completed : [];
  json(response, {
    text: resultBody.text.trim().slice(0, maxText),
    completed: [...new Set(completed.filter((number) =>
      Number.isInteger(number) && number >= 1 && number <= exercise.structure.length))],
  });
}

async function speech(request, response, signal) {
  const { text } = await jsonBody(request, 24_000);
  if (!hasText(text) || text.length > maxText) throw new RequestError(400, 'invalid');
  const result = await openRouter('audio/speech', {
    model: 'fish-audio/s3-pro:free',
    voice: speechVoice,
    input: text,
    response_format: 'mp3',
    provider,
  }, signal);
  const audio = Buffer.from(await result.arrayBuffer());
  if (!audio.length || !/^(audio\/|application\/octet-stream)/i.test(result.headers.get('content-type') ?? '')) {
    throw new RequestError(502, 'provider');
  }
  response.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' });
  response.end(audio);
}

export const voiceEndpoints = new Map([
  ['/api/speaking/transcribe', transcribe],
  ['/api/speaking/reply', reply],
  ['/api/speaking/speech', speech],
]);

export const voiceConfigured = Boolean(apiKey);
