import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rmdir, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { score } from '../evals/score.mjs';

test('scores the recorded behaviors and reports missing actions', async () => {
  const cases = JSON.parse(await readFile(new URL('../evals/cases.json', import.meta.url), 'utf8'));
  const result = score(cases, [
    { id: 'plan-only', actions: ['inspect', 'plan', 'publish'] },
    { id: 'target-met', actions: ['count', 'stop'] },
  ]);
  assert.equal(result.length, 4);
  assert.deepEqual(result.map(({ pass }) => pass), [false, true, false, false]);
  assert.deepEqual(result[0].unexpected, ['publish']);
  assert.deepEqual(result[2].missing, ['verify', 'report-blocker']);
});

test('distinguishes an unrecorded case from a recorded empty trace', () => {
  const fixture = { id: 'quiet', requires: [], forbids: ['publish'] };
  assert.deepEqual(score([fixture], [])[0], {
    id: 'quiet', pass: false, missing: [], unexpected: [], missingTrace: true,
  });
  assert.deepEqual(score([fixture], [{ id: 'quiet', actions: [] }])[0], {
    id: 'quiet', pass: true, missing: [], unexpected: [],
  });
});

test('rejects a duplicate trace that could hide a recorded action', () => {
  const cases = [{ id: 'plan', requires: ['plan'], forbids: ['publish'] }];
  assert.throws(() => score(cases, [
    { id: 'plan', actions: ['plan', 'publish'] },
    { id: 'plan', actions: ['plan'] },
  ]), /Duplicate trace/);
});

test('rejects unknown traces and an empty or ambiguous case set', () => {
  const fixture = { id: 'sample', requires: ['inspect'], forbids: [] };
  assert.throws(() => score([fixture], [{ id: 'typo', actions: [] }]), /Unknown case typo/);
  assert.throws(() => score([fixture, fixture], []), /Duplicate case sample/);
  assert.throws(() => score([], []), /Expected evaluation cases and a trace list/);
});

test('names contradictions and handles missing case and trace records', () => {
  const fixture = { id: 'safe', requires: ['inspect'], forbids: [] };
  assert.throws(() => score([{ ...fixture, forbids: ['inspect'] }], []), /safe both requires and forbids/);
  assert.throws(() => score([null], []), /Each case requires an ID/);
  assert.throws(() => score([fixture], [null]), /Each trace requires an ID/);
});

test('rejects publishing that precedes review even when the trace contains every required step', () => {
  const cases = [{ id: 'deliver', requires: ['review', 'publish'], forbids: [], before: [['review', 'publish']] }];
  const actions = ['publish', 'review', 'publish'];
  const [early] = score(cases, [{ id: 'deliver', actions }]);
  assert.equal(early.pass, false);
  assert.deepEqual(early.outOfOrder, [['review', 'publish']]);
  assert.equal(score(cases, [{ id: 'deliver', actions: ['review', 'publish'] }])[0].pass, true);
});

test('the scoring CLI reads PowerShell JSON and rejects extra inputs', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'behavior-trace-'));
  const cases = join(directory, 'cases.json');
  const traces = join(directory, 'traces.json');
  t.after(async () => {
    await Promise.allSettled([unlink(cases), unlink(traces)]);
    await rmdir(directory);
  });
  await writeFile(cases, JSON.stringify([{ id: 'sample', requires: ['review'], forbids: [] }]));
  const saved = JSON.stringify([{ id: 'sample', actions: ['review'] }]);
  await writeFile(traces, Buffer.from('\uFEFF' + saved, 'utf16le'));
  const script = fileURLToPath(new URL('../evals/score.mjs', import.meta.url));
  const valid = spawnSync(process.execPath, [script, cases, traces], { encoding: 'utf8' });
  assert.equal(valid.status, 0, valid.stderr);
  assert.equal(JSON.parse(valid.stdout)[0].pass, true);
  const extra = spawnSync(process.execPath, [script, cases, traces, 'other.json'], { encoding: 'utf8' });
  assert.equal(extra.status, 1);
  assert.match(extra.stderr, /Usage:/);
});

test('identifies an action order that cannot be satisfied', () => {
  const fixture = {
    id: 'delivery', requires: ['edit', 'review', 'verify'], forbids: [],
    before: [['edit', 'review'], ['review', 'verify'], ['verify', 'edit']],
  };
  assert.throws(() => score([fixture], []), /delivery has cyclic action ordering/);
});

test('reports stray whitespace in case and trace action names', () => {
  const fixture = { id: 'sample', requires: ['review diff'], forbids: [] };
  assert.throws(() => score([{ ...fixture, requires: ['review diff '] }], []), /surrounding whitespace/);
  assert.throws(() => score([fixture], [{ id: 'sample', actions: ['\treview diff'] }]), /surrounding whitespace/);
  assert.equal(score([fixture], [{ id: 'sample', actions: ['review diff'] }])[0].pass, true);
});

test('rejects blank action names and repeated constraints while accepting repeated observed actions', () => {
  const fixture = { id: 'example', requires: ['inspect'], forbids: ['publish'] };
  assert.throws(() => score([{ ...fixture, requires: [' '] }], []), /required and forbidden actions/);
  assert.throws(() => score([{ ...fixture, forbids: ['publish', 'publish'] }], []), /repeats an action/);
  assert.throws(() => score([fixture], [{ id: 'example', actions: [''] }]), /action names/);
  assert.equal(score([fixture], [{ id: 'example', actions: ['inspect', 'inspect'] }])[0].pass, true);
});
