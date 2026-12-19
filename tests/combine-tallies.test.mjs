import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../skills/contribution-backlog/scripts/combine-tallies.mjs', import.meta.url));
const daily = { complete: true, date: '2026-12-13', timeZone: 'Asia/Manila' };
const sha = (digit) => digit.repeat(40);

function combine(t, one, two, useStdin = false) {
  const parent = realpathSync(tmpdir());
  const dir = mkdtempSync(join(parent, 'combine-tallies-test-'));
  t.after(() => {
    assert.equal(dirname(realpathSync(dir)), parent);
    rmSync(dir, { recursive: true, force: true });
  });
  for (const [i, entry] of [one, two].entries()) {
    writeFileSync(join(dir, i + '.json'), typeof entry === 'string' || Buffer.isBuffer(entry) ? entry : JSON.stringify(entry));
  }
  return spawnSync(process.execPath, [script, '0.json', useStdin ? '-' : '1.json', '--target', '5'], {
    cwd: dir, encoding: 'utf8', input: useStdin ? JSON.stringify(two) : undefined,
  });
}

test('deduplicates shared commits across complete repository tallies', (t) => {
  const result = combine(t, { ...daily, commits: [sha('a'), sha('b')] }, { ...daily, commits: [sha('b'), sha('c')] });
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.count, 3);
  assert.equal(report.remaining, 2);
  assert.deepEqual(report.sources.map(source => source.count), [2, 2]);
});

test('accepts a saved combined report and deduplicates overlapping commits', (t) => {
  const first = { ...daily, commits: [sha('a'), sha('b')] };
  const second = { ...daily, commits: [sha('b'), sha('c')] };
  const initial = combine(t, first, second);
  assert.equal(initial.status, 0, initial.stderr);
  assert.equal(JSON.parse(initial.stdout).complete, true);

  const rolledUp = combine(t, initial.stdout, { ...daily, commits: [sha('c'), sha('d')] });
  assert.equal(rolledUp.status, 0, rolledUp.stderr);
  const report = JSON.parse(rolledUp.stdout);
  assert.deepEqual(report.commits, ['a', 'b', 'c', 'd'].map(sha));
  assert.equal(report.remaining, 1);
});

test('combines a piped report and rejects reusing standard input', (t) => {
  const saved = { ...daily, commits: [sha('a'), sha('b')] };
  const piped = { ...daily, commits: [sha('b'), sha('c')] };
  const result = combine(t, saved, piped, true);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).commits, [sha('a'), sha('b'), sha('c')]);
  const stdinTwice = spawnSync(process.execPath, [script, '-', '-'], { input: '{}', encoding: 'utf8' });
  assert.equal(stdinTwice.status, 1);
  assert.match(stdinTwice.stderr, /only once/);
});

test('rejects partial histories and inconsistent time zones', (t) => {
  const complete = { ...daily, commits: [sha('a')] };
  const partial = combine(t, complete, { ...complete, complete: false });
  assert.equal(partial.status, 1);
  assert.match(partial.stderr, /complete Git tally/);
  const mismatch = combine(t, complete, { ...complete, timeZone: 'UTC' });
  assert.equal(mismatch.status, 1);
  assert.match(mismatch.stderr, /same date and time zone/);
});

test('rejects impossible days, unrecognized time zones and blank reports', (t) => {
  const valid = { ...daily, commits: [] };
  const invalid = [{ ...valid, date: '2026-02-29' }, { ...valid, timeZone: 'Not/AZone' }, null];
  for (const entry of invalid) {
    const result = combine(t, valid, entry);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /1\.json must contain a complete Git tally/);
  }
});

test('accepts a UTF-8 byte-order mark and names the malformed input', (t) => {
  const valid = { ...daily, commits: [sha('a')] };
  assert.equal(combine(t, '\uFEFF' + JSON.stringify(valid), valid).status, 0);
  const broken = combine(t, valid, '{');
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, /Could not read JSON from 1\.json/);
});

test('both optional backlog tools describe their command line without input', () => {
  for (const name of ['backlog.mjs', 'combine-tallies.mjs']) {
    const tool = join(dirname(script), name);
    for (const flag of ['--help', '-h']) {
      const result = spawnSync(process.execPath, [tool, flag], { encoding: 'utf8' });
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /^Usage:/);
    }
  }
});

test('combines a UTF-16LE JSON file saved with a byte-order mark', (t) => {
  const complete = { ...daily, commits: [sha('c')] };
  const powershell = Buffer.from('\uFEFF' + JSON.stringify(complete), 'utf16le');
  const result = combine(t, powershell, complete);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).count, 1);
});

test('accepts big-endian UTF-16 and rejects invalid UTF-8 bytes', (t) => {
  const valid = { ...daily, commits: [] };
  const bigEndian = Buffer.from('\uFEFF' + JSON.stringify(valid), 'utf16le').swap16();
  assert.equal(combine(t, valid, bigEndian).status, 0);
  const corrupt = Buffer.concat([Buffer.from('{"note":"'), Buffer.from([255]), Buffer.from('"}')]);
  const bad = combine(t, valid, corrupt);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Could not read JSON from 1\.json/);
});

test('combines time zone names with different capitalization', (t) => {
  const first = { ...daily, commits: [] };
  const result = combine(t, first, { ...first, timeZone: 'asia/manila' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).timeZone, 'Asia/Manila');
});

test('rejects commit IDs stored as arrays rather than coercing them', (t) => {
  const valid = { ...daily, commits: [sha('a')] };
  const result = combine(t, valid, { ...daily, commits: [[sha('a')]] });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /1\.json must contain a complete Git tally/);
});

test('combines legacy and explicit non-merge tallies but rejects mixed merge policies', (t) => {
  const legacy = { ...daily, commits: [sha('a')] };
  const inclusive = { ...legacy, includeMerges: true };
  const compatible = combine(t, legacy, { ...legacy, includeMerges: false });
  assert.equal(compatible.status, 0, compatible.stderr);
  const mismatch = combine(t, legacy, inclusive);
  assert.equal(mismatch.status, 1);
  assert.match(mismatch.stderr, /same merge policy/);
  const merged = combine(t, inclusive, inclusive);
  assert.equal(merged.status, 0, merged.stderr);
  assert.equal(JSON.parse(merged.stdout).includeMerges, true);
});
