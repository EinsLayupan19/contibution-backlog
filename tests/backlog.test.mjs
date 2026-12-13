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

test('a lead needs a next check and a blocked item needs a blocker', () => {
  assert.throws(() => validateBacklog(plan({ ...ready, status: 'investigation' })), /next check/);
  assert.throws(() => validateBacklog(plan({ ...ready, status: 'blocked' })), /identify its blocker/);
  assert.equal(validateBacklog(plan({ ...ready, status: 'blocked', blocker: 'Await fixture data' })).items.length, 1);
});
