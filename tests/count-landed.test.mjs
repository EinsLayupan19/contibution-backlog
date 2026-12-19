import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../skills/contribution-backlog/scripts/count-landed.mjs', import.meta.url));
const owner = 'owner@example.test';
const defaults = ['--ref', 'main', '--author-email', owner, '--time-zone', 'Asia/Manila'];
const day = ['--date', '2026-12-12'];

function init(t, objectFormat, prefix = 'contribution-backlog-test-') {
  const root = realpathSync(tmpdir());
  const cwd = mkdtempSync(join(root, prefix));
  t.after(() => {
    assert.equal(dirname(realpathSync(cwd)), root);
    rmSync(cwd, { recursive: true, force: true });
  });
  const git = (args, extraEnv = {}) => execFileSync('git', [
    '-c', 'user.name=Fixture Author',
    '-c', 'user.email=' + owner,
    '-c', 'commit.gpgSign=false',
    '-c', 'core.hooksPath=' + join(cwd, 'empty-hooks'),
    ...args,
  ], { cwd, env: { ...process.env, ...extraEnv }, encoding: 'utf8' }).trim();

  git(['init', '--quiet', '--initial-branch=main', ...(objectFormat ? ['--object-format=' + objectFormat] : [])]);
  const commit = (email, date, committerDate = date) => {
    git(['commit', '--quiet', '--allow-empty', '-m', 'Test data'], {
      GIT_AUTHOR_NAME: 'Fixture Author',
      GIT_AUTHOR_EMAIL: email,
      GIT_AUTHOR_DATE: date,
      GIT_COMMITTER_DATE: committerDate,
    });
    return git(['rev-parse', 'HEAD']);
  };
  return { cwd, git, commit };
}

function tally(cwd, args) {
  return JSON.parse(execFileSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' }));
}

test('matches the author day in the requested time zone and the requested ref', (t) => {
  const { cwd, git, commit } = init(t);
  commit(owner, '2026-12-11T15:59:59Z');
  const first = commit(owner, '2026-12-11T16:00:00Z', '2026-12-13T00:00:00Z');
  commit('someone-else@example.test', '2026-12-12T12:00:00Z');
  const last = commit('alias@example.test', '2026-12-12T15:59:59Z');
  const mainHead = commit(owner, '2026-12-12T16:00:00Z');
  git(['switch', '--quiet', '-c', 'unpublished']);
  commit(owner, '2026-12-12T12:30:00Z');

  const actual = tally(cwd, [...defaults, ...day, '--author-email', 'alias@example.test', '--target', '5']);
  assert.equal(actual.revision, mainHead);
  assert.deepEqual(new Set(actual.commits), new Set([first, last]));
  assert.equal(actual.count, 2);
  assert.equal(actual.remaining, 3);
});

test('excludes a merge commit and clamps remaining work to zero', (t) => {
  const { cwd, git, commit } = init(t);
  const first = commit(owner, '2026-12-12T01:00:00Z');
  git(['switch', '--quiet', '-c', 'topic']);
  commit('someone-else@example.test', '2026-12-12T01:30:00Z');
  git(['switch', '--quiet', 'main']);
  git(['merge', '--quiet', '--no-ff', '-m', 'Merge topic', 'topic'], {
    GIT_AUTHOR_NAME: 'Fixture Author',
    GIT_AUTHOR_EMAIL: owner,
    GIT_AUTHOR_DATE: '2026-12-12T02:00:00Z',
    GIT_COMMITTER_DATE: '2026-12-12T02:00:00Z',
  });
  const actual = tally(cwd, [...defaults, ...day, '--target', '0']);
  assert.deepEqual(actual.commits, [first]);
  assert.equal(actual.remaining, 0);
  const withMerge = tally(cwd, [...defaults, ...day, '--include-merges']);
  assert.deepEqual(new Set(withMerge.commits), new Set([first, git(['rev-parse','HEAD'])]));
  assert.equal(withMerge.count, 2);
  assert.equal(withMerge.includeMerges, true);
});

test('marks shallow history as partial and omits a remaining-work estimate', (t) => {
  const { cwd, git, commit } = init(t);
  commit(owner, '2026-12-12T01:00:00Z');
  const head = commit(owner, '2026-12-12T02:00:00Z');
  assert.equal(tally(cwd, [...defaults, ...day]).complete, true);
  writeFileSync(join(cwd, '.git', 'shallow'), head + '\n');
  assert.equal(git(['rev-parse', '--is-shallow-repository']), 'true');
  const partial = tally(cwd, [...defaults, ...day, '--target', '5']);
  assert.equal(partial.complete, false);
  assert.deepEqual(partial.commits, [head]);
  assert.equal(partial.remaining, undefined);
});

test('returns zero for the current unborn branch in a new repository', (t) => {
  const { cwd } = init(t);
  for (const ref of ['main', 'refs/heads/main', 'HEAD']) {
    const empty = tally(cwd, ['--ref', ref, ...defaults.slice(2), ...day, '--target', '5']);
    assert.equal(empty.revision, null);
    assert.equal(empty.complete, true);
    assert.equal(empty.count, 0);
    assert.equal(empty.remaining, 5);
  }
  const typo = spawnSync(process.execPath, [script, '--ref', 'other', ...defaults.slice(2), ...day], {
    cwd, encoding: 'utf8',
  });
  assert.equal(typo.status, 1);
  assert.equal(typo.stdout, '');
});

test('accepts an explicit checkout outside the current directory', (t) => {
  const { cwd, commit } = init(t);
  const sha = commit(owner, '2026-12-12T01:00:00Z');
  const actual = tally(dirname(cwd), [...defaults, ...day, '--repo', cwd]);
  assert.equal(actual.revision, sha);
  assert.deepEqual(actual.commits, [sha]);
});

test('preserves leading spaces in a relative checkout path', (t) => {
  const { cwd, commit } = init(t, undefined, ' contribution-backlog-test-');
  const sha = commit(owner, '2026-12-12T01:00:00Z');
  const report = tally(dirname(cwd), [...defaults, ...day, '--repo', basename(cwd)]);
  assert.deepEqual(report.commits, [sha]);
});

test('rejects a ref whose SHA differs from the expected destination', (t) => {
  const { cwd, commit } = init(t);
  const first = commit(owner, '2026-12-12T01:00:00Z');
  const latest = commit(owner, '2026-12-12T02:00:00Z');
  const stale = spawnSync(process.execPath, [script, ...defaults, ...day, '--expect-sha', first], {
    cwd, encoding: 'utf8',
  });
  assert.equal(stale.status, 1);
  assert.equal(stale.stdout, '');
  assert.match(stale.stderr, /Ref differs from --expect-sha/);
  assert.equal(tally(cwd, [...defaults, ...day, '--expect-sha', latest.toUpperCase()]).count, 2);
});

test('uses the repository mailmap only when requested', (t) => {
  const { cwd, commit } = init(t);
  const alias = commit('old@example.test', '2026-12-12T01:00:00Z');
  writeFileSync(join(cwd, '.mailmap'), '<' + owner + '> <old@example.test>\n');
  assert.equal(tally(cwd, [...defaults, ...day]).count, 0);
  assert.deepEqual(tally(cwd, [...defaults, ...day, '--mailmap']).commits, [alias]);
});

test('counts both repetitions of a local hour on a daylight-saving boundary', (t) => {
  const { cwd, commit } = init(t);
  commit(owner, '2026-11-01T03:59:59Z');
  const first = commit(owner, '2026-11-01T05:30:00Z');
  const second = commit(owner, '2026-11-01T06:30:00Z');
  commit(owner, '2026-11-02T05:00:00Z');
  const counted = tally(cwd, [...defaults.slice(0, 4), '--time-zone', 'America/New_York', '--date', '2026-11-01']);
  assert.deepEqual(new Set(counted.commits), new Set([first, second]));
});

test('explains matching timestamps without including author email addresses', (t) => {
  const { cwd, commit } = init(t);
  const sha = commit(owner, '2026-12-11T16:00:00Z');
  const actual = tally(cwd, [...defaults, ...day, '--details']);
  assert.deepEqual(actual.commits, [sha]);
  assert.equal(actual.details[0].sha, sha);
  assert.equal(actual.details[0].localDay, '2026-12-12');
  assert.equal(new Date(actual.details[0].authorTimestamp).toISOString(), '2026-12-11T16:00:00.000Z');
  assert.ok(!JSON.stringify(actual).includes(owner));
});

test('rejects invalid dates and unavailable refs without emitting a tally', (t) => {
  const { cwd, commit } = init(t);
  commit(owner, '2026-12-12T01:00:00Z');
  for (const [args, error] of [
    [[...defaults, '--date', '2026-02-30'], /valid YYYY-MM-DD/],
    [['--ref', 'missing', ...defaults.slice(2), ...day], /Needed a single revision/],
    [[...defaults, ...day, '--target', '2.5'], /nonnegative integer/],
  ]) {
    const result = spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, error);
  }
});

test('reads commit history without substituting local replacement objects', (t) => {
  const { cwd, git, commit } = init(t);
  const landed = commit(owner, '2026-12-12T01:00:00Z');
  git(['switch', '--quiet', '--orphan', 'replacement']);
  const changed = commit('different@example.test', '2026-12-12T04:00:00Z');
  git(['switch', '--quiet', 'main']);
  git(['replace', landed, changed]);
  assert.equal(git(['log', '-1', '--format=%ae', 'main']), 'different@example.test');
  assert.deepEqual(tally(cwd, [...defaults, ...day]).commits, [landed]);
});

test('returns full 64-character commit IDs for a SHA-256 repository', (t) => {
  const { cwd, commit } = init(t, 'sha256');
  const sha = commit(owner, '2026-12-12T01:00:00Z');
  assert.equal(sha.length, 64);
  const report = tally(cwd, [...defaults, ...day, '--expect-sha', sha]);
  assert.equal(report.revision, sha);
  assert.deepEqual(report.commits, [sha]);
});

test('prints commit tally help with either common flag', () => {
  for (const flag of ['-h', '--help']) {
    const result = spawnSync(process.execPath, [script, flag], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /--author-email/);
  }
});
