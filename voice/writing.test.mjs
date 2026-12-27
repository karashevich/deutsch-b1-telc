import { exams } from '../exams.mjs';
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

for (const { letter } of exams) test('review uses the prompts for ' + letter.id, async () => {
  const request = new Request('http://localhost', { method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ id: letter.id, draft: line, language: 'ru' }) });
  const result = await reviewWriting(request, { chatModel: 'test', openRouter: async (_, payload) => {
    const input = JSON.parse(payload.messages[1].content);
    assert.equal(input.incoming, letter.incoming);
    assert.equal(input.points.length, 4);
    assert.deepEqual(input.points, letter.points.map(p => p.question));
    return Response.json({choices:[{message:{content: JSON.stringify(sample())}}]});
  }});
  assert.equal((await result.json()).total, 45);
});

function reviewRequest(scoreOnly = false) {
  return new Request('https://example.test/api/writing/review', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: 'schreiben-01', draft: line, language: 'ru', scoreOnly }),
  });
}

test('a timeout while reading the body retries the entire review with the allowed fallback', async () => {
  const calls = [];
  const result = await reviewWriting(reviewRequest(), {
    chatModel: 'openrouter/free', fallbackModel: 'backup',
    openRouter: async (_, payload, timeout) => {
      calls.push([payload.model, timeout]);
      if (calls.length === 1) return { json: async () => { throw new DOMException('timeout', 'TimeoutError'); } };
      return Response.json({ choices: [{ message: { content: JSON.stringify(sample()) } }] });
    },
  });
  assert.deepEqual(calls, [['openrouter/free', 15000], ['backup', 40000]]);
  const data = await result.json();
  assert.equal(data.attempts, 2);
  assert.equal(data.total, 45);
});

test('two timeouts produce a safe diagnostic, without enabling paid models', async () => {
  const result = await reviewWriting(reviewRequest(), {
    chatModel: 'openrouter/free',
    openRouter: async (_, payload) => {
      assert.equal(payload.model, 'openrouter/free');
      throw new DOMException('private upstream text', 'TimeoutError');
    },
  });
  assert.equal(result.status, 504);
  const { elapsedMs, ...body } = await result.json();
  assert.ok(elapsedMs >= 0);
  assert.deepEqual(body, { error: 'timeout', attempts: 2 });
});

test('score-only validates all criteria without requesting paragraph corrections', async () => {
  const result = await reviewWriting(reviewRequest(true), {
    chatModel: 'test',
    openRouter: async (_, payload) => {
      assert.ok(!payload.response_format.json_schema.schema.properties.paragraphs);
      const data = sample(3);
      delete data.paragraphs;
      return Response.json({ choices: [{ message: { content: JSON.stringify(data) } }] });
    },
  });
  const data = await result.json();
  assert.equal(data.total, 39);
  assert.deepEqual(data.paragraphs, []);
  assert.equal(data.criteria.length, 3);
});

test('invalid model output uses the fallback without disclosing the upstream body', async () => {
  const result = await reviewWriting(reviewRequest(), {
    chatModel: 'openrouter/free', fallbackModel: 'backup',
    openRouter: async (_, payload) => Response.json({
      choices: [{ message: { content: payload.model === 'backup' ? JSON.stringify(sample()) : 'invalid' } }],
    }),
  });
  assert.equal((await result.json()).attempts, 2);
});

test('Ukrainian writing review requests and accepts advice in Ukrainian', async () => {
  const request = new Request('http://localhost', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: 'schreiben-01', draft: line, language: 'uk' }),
  });
  const review = sample();
  review.paragraphs[0].advice = 'Потрібен знахідний відмінок.';
  const result = await reviewWriting(request, { chatModel: 'test', openRouter: async (_, payload) => {
    assert.match(payload.messages[0].content, /in Ukrainian/);
    return Response.json({ choices: [{ message: { content: JSON.stringify(review) } }] });
  } });
  assert.equal((await result.json()).paragraphs[0].advice, review.paragraphs[0].advice);
});
