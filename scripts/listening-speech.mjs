import { readFileSync } from 'node:fs';
import { setTimeout } from 'node:timers/promises';
import { createVoiceService } from '../voice/server.mjs';

const path = '/api/speaking/speech';
const speak = createVoiceService({
  apiKey: process.env.OPENROUTER_API_KEY,
  allowPaid: process.env.OPENROUTER_ALLOW_PAID === "true",
  speechModel: process.env.OPENROUTER_LISTENING_MODEL?.trim() || undefined,
});
const body = readFileSync(0, 'utf8');

async function generateSpeech() {
  for (const delay of [0, 20_000, 40_000]) {
    if (delay) await setTimeout(delay);
    try {
      return await speak(new Request('http://localhost' + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      }), path);
    } catch (error) {
      if (error.status !== 429 || delay === 40_000) throw error;
      console.error('OpenRouter speech rate limit reached. Retrying shortly.');
    }
  }
}

try {
  const result = await generateSpeech();
  process.stdout.write(new Uint8Array(await result.arrayBuffer()));
} catch (error) {
  console.error(`OpenRouter speech failed (${error.message || error.name}).`);
  process.exitCode = 1;
}
