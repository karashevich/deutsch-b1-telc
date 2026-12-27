import test from 'node:test';
import assert from 'node:assert/strict';
import { createVoteOrder } from './vote-order.mjs';

test('recent languages follow increases, not totals or duplicate requests', () => {
  const order = createVoteOrder();
  const totals = (pl, es) => [{ language: 'pl', votes: pl }, { language: 'es', votes: es }];
  assert.deepEqual(order(totals(10, 1)).map(r => r.recent), [-1, -1]);
  assert.equal(order(totals(10, 2))[0].language, 'es');
  assert.equal(order(totals(10, 2))[0].language, 'es');
  assert.equal(order(totals(11, 2))[0].language, 'pl');
  assert.equal(order(totals(11, 3))[0].language, 'es');
  assert.deepEqual(order([{ language: 'aa', votes: 1 }]), []);
});
