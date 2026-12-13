import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateBacklog } from '../skills/contribution-backlog/scripts/backlog.mjs';

const base = { version: 1, repository: 'example/app', branch: 'main', base: 'a'.repeat(40) };
const ready = {
  id: 'restore-sort', title: 'Restore the selected sort', status: 'ready',
  evidence: 'Reloading the list resets a saved choice',
  scope: 'Restore the saved list setting',
  acceptance: 'Select a sort, reload, and verify the selected and displayed order',
};
const plan = (...items) => ({ ...base, items });

test('requires an acceptance check for every ready item', () => {
  assert.deepEqual(validateBacklog(plan(ready)), plan(ready));
  assert.throws(() => validateBacklog(plan({ ...ready, acceptance: ' ' })), /acceptance check/);
});

test('accepts forward references and rejects duplicate, missing, and cyclic prerequisites', () => {
  const next = { ...ready, id: 'verify-sort', dependsOn: [ready.id] };
  assert.equal(validateBacklog(plan(next, ready)).items.length, 2);
  assert.throws(() => validateBacklog(plan(ready, ready)), /Duplicate item ID/);
  assert.throws(() => validateBacklog(plan(next)), /missing item/);
  assert.throws(() => validateBacklog(plan(next, { ...ready, dependsOn: [next.id] })), /contain a cycle/);
  assert.throws(() => validateBacklog(plan(ready, { ...next, dependsOn: [ready.id, ready.id] })), /dependency twice/);
});

test('a lead needs a next check and a blocked item needs a blocker', () => {
  assert.throws(() => validateBacklog(plan({ ...ready, status: 'investigation' })), /next check/);
  assert.throws(() => validateBacklog(plan({ ...ready, status: 'blocked' })), /identify its blocker/);
  assert.equal(validateBacklog(plan({ ...ready, status: 'blocked', blocker: 'Await fixture data' })).items.length, 1);
});
