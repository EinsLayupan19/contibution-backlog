import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { issueDrafts, validateBacklog } from '../skills/contribution-backlog/scripts/backlog.mjs';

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

test('renders only selected ready items as Markdown drafts', () => {
  const other = { ...ready, id: 'second', title: 'Second change' };
  const blocked = { id: 'blocked', title: 'Blocked change', status: 'blocked', blocker: 'Await data' };
  const backlog = validateBacklog(plan(ready, other, blocked));
  const draft = issueDrafts(backlog, ['second', 'second', 'blocked']);
  assert.equal((draft.match(/^# /gm) ?? []).length, 1);
  assert.match(draft, /^# Second change/);
  assert.match(draft, /## Acceptance check/);
  assert.match(draft, /Repository: example\/app/);
  assert.match(draft, /Branch: main/);
  assert.ok(draft.includes('Reviewed revision: ' + base.base));
  assert.throws(() => issueDrafts(backlog, ['typo']), /Unknown item/);
});

test('a lead needs a next check and a blocked item needs a blocker', () => {
  assert.throws(() => validateBacklog(plan({ ...ready, status: 'investigation' })), /next check/);
  assert.throws(() => validateBacklog(plan({ ...ready, status: 'blocked' })), /identify its blocker/);
  assert.equal(validateBacklog(plan({ ...ready, status: 'blocked', blocker: 'Await fixture data' })).items.length, 1);
});

test('a selected issue draft lists prerequisites even when those drafts are omitted', () => {
  const next = { ...ready, id: 'next', title: 'Verify the fix', dependsOn: [ready.id] };
  const markdown = issueDrafts(validateBacklog(plan(ready, next)), ['next']);
  assert.match(markdown, /## Prerequisites\n\n- restore-sort/);
  assert.doesNotMatch(markdown, /^# Restore the selected sort$/m);
});

test('the example handoff validates and can be exported as a draft', async () => {
  const url = new URL('../skills/contribution-backlog/references/example-backlog.json', import.meta.url);
  const example = validateBacklog(JSON.parse(await readFile(url, 'utf8')));
  assert.deepEqual(example.items.map(item => item.status), ['ready', 'investigation', 'blocked']);
  const markdown = issueDrafts(example);
  assert.match(markdown, /^# Restore the selected sort after reloading/);
  assert.doesNotMatch(markdown, /## .*Measure export time/);
});

test('the CLI explains a selection with no ready drafts without emitting Markdown', () => {
  const script = fileURLToPath(new URL('../skills/contribution-backlog/scripts/backlog.mjs', import.meta.url));
  const fixture = fileURLToPath(new URL('../skills/contribution-backlog/references/example-backlog.json', import.meta.url));
  const result = spawnSync(process.execPath, [script, fixture, '--issues', 'measure-export'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /No ready backlog items/);
});


test('reports skipped draft IDs on stderr while keeping ready Markdown on stdout', () => {
  const script = fileURLToPath(new URL('../skills/contribution-backlog/scripts/backlog.mjs', import.meta.url));
  const fixture = fileURLToPath(new URL('../skills/contribution-backlog/references/example-backlog.json', import.meta.url));
  const result = spawnSync(process.execPath, [
    script, fixture, '--issues', 'restore-sort', 'measure-export', 'confirm-sharing',
  ], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^# Restore the selected sort/);
  assert.doesNotMatch(result.stdout, /Skipped|measure-export|confirm-sharing/);
  assert.match(result.stderr, /Skipped measure-export \(investigation\)/);
  assert.match(result.stderr, /Skipped confirm-sharing \(blocked\)/);
});

test('keeps repository and branch metadata on separate single lines', () => {
  const meta = { ...plan(ready), repository: '  example/app\n archived label  ', branch: ' main\r\n preview  ' };
  const draft = issueDrafts(validateBacklog(meta));
  assert.match(draft, /^Repository: example\/app archived label$/m);
  assert.match(draft, /^Branch: main preview$/m);
});
