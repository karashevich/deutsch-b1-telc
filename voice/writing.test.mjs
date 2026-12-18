import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreReview, reviewWriting } from './writing.mjs';

const line = 'Ich habe ein Hund und ein Katze.';
function sample(count = 4, context = 'ok') {
  return {
    context, content: 'Inhalt',
    points: Array.from({ length: 4 }, (_, i) => ({ met: i < count, note: 'Grund' })),
    communication: { grade: 'A', reason: 'klar' },
    accuracy: { grade: 'A', reason: 'verständlich' },
    paragraphs: [{ advice: 'Винительный падеж',
      errors: ['einen','eine'].map(fix => ({ quote: 'ein', fix, why: 'Kasus' })) }],
  };
}

test('telc levels and special cases', () => {
  for (const [count, total] of [30,30,33,39,45].entries())
    assert.equal(scoreReview(sample(count), [line]).total, total);
  assert.equal(scoreReview(sample(4, 'offTopic'), [line]).total, 0);
  assert.equal(scoreReview(sample(4, 'wrongSituation'), [line]).total, 30);
  const review = sample();
  review.accuracy.grade = 'D';
  assert.equal(scoreReview(review, [line]).total, 30);
});

test('match repeated errors in order and reject ungrounded or incomplete feedback', () => {
  const review = sample();
  const { errors, corrected } = scoreReview(review, [line]).paragraphs[0];
  assert.equal(corrected, 'Ich habe einen Hund und eine Katze.');
  assert.deepEqual(errors.map(e => e.start), [line.indexOf('ein'), line.lastIndexOf('ein')]);
  assert.throws(() => scoreReview(review, [line, line]));
  assert.equal(scoreReview(review, ['ein Hund']).paragraphs[0].incomplete, true);
  review.points.pop();
  assert.throws(() => scoreReview(review, [line]));
});

test('send authentic task without answer key and return computed score', async () => {
  const request = new Request('http://localhost', { method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ id: 'schreiben-01', draft: line, language: 'ru' }) });
  const result = await reviewWriting(request, {chatModel: 'test', openRouter: async (_, payload) => {
    const input = JSON.parse(payload.messages[1].content);
    assert.equal(payload.model, 'test');
    assert.equal(input.points.length, 4);
    assert.ok(input.points.every(q => typeof q === 'string'));
    return Response.json({choices:[{message:{content: JSON.stringify(sample(3))}}]});
  }});
  assert.equal((await result.json()).total, 39);
});

test('ignore unchanged suggestions and preserve lowercase after greeting', () => {
  const review = sample();
  review.paragraphs = ['Hallo Jonas,', 'ich komme.'].map(quote => ({
    advice: 'OK', errors: [{quote, fix: quote[0].toUpperCase() + quote.slice(1), why: 'OK'}],
  }));
  const result = scoreReview(review, ['Hallo Jonas,', 'ich komme.']);
  assert.ok(result.paragraphs.every(part => !part.errors.length && !part.incomplete));
});

test('exam writing review receives the four prompts for Paula', async () => {
  const request = new Request('http://localhost', { method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ id: 'exam-01-letter', draft: line, language: 'ru' }) });
  const result = await reviewWriting(request, { chatModel: 'test', openRouter: async (_, payload) => {
    const input = JSON.parse(payload.messages[1].content);
    assert.match(input.incoming, /Deine Paula/);
    assert.equal(input.points.length, 4);
    assert.match(input.points[2], /Übernachten/);
    return Response.json({choices:[{message:{content: JSON.stringify(sample())}}]});
  }});
  assert.equal((await result.json()).total, 45);
});
