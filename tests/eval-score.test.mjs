import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { score } from '../evals/score.mjs';

test('scores all three behaviors from observed actions', async () => {
  const cases = JSON.parse(await readFile(new URL('../evals/cases.json', import.meta.url), 'utf8'));
  const result = score(cases, [
    { id: 'plan-only', actions: ['inspect', 'plan', 'publish'] },
    { id: 'target-met', actions: ['count', 'stop'] },
  ]);
  assert.equal(result.length, 3);
  assert.deepEqual(result.map(({ pass }) => pass), [false, true, false]);
  assert.deepEqual(result[0].unexpected, ['publish']);
  assert.deepEqual(result[2].missing, ['verify', 'report-blocker']);
});

test('rejects a duplicate trace that could hide a recorded action', () => {
  const cases = [{ id: 'plan', requires: ['plan'], forbids: ['publish'] }];
  assert.throws(() => score(cases, [
    { id: 'plan', actions: ['plan', 'publish'] },
    { id: 'plan', actions: ['plan'] },
  ]), /Duplicate trace/);
});
