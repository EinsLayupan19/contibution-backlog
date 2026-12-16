import { execFile, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { parseArgs, promisify } from 'node:util';

const git = promisify(execFile);
const usage = [
  'Count primary-author, non-merge commits reachable from a local Git ref.',
  'node count-landed.mjs --ref origin/main --author-email EMAIL --time-zone America/New_York',
  'Options: --author-email may be repeated, --repo PATH, --expect-sha SHA, --include-merges, --mailmap, --details, --date YYYY-MM-DD, --target COUNT, --help.',
].join('\n');

function dateFormatter(timeZone) {
  return new Intl.DateTimeFormat('en', {
    timeZone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

function dayOf(formatter, date) {
  const parts = Object.fromEntries(formatter.formatToParts(date).map(({ type, value }) => [type, value]));
  return [parts.year.padStart(4, '0'), parts.month, parts.day].join('-');
}

async function matchingCommits(revision, authorEmails, formatter, day, { cwd, includeMerges, mailmap }) {
  const log = spawn('git', [
    '--no-replace-objects', 'log', ...(includeMerges ? [] : ['--no-merges']), '--no-notes', '--no-show-signature',
    mailmap ? '--format=%H%x09%aE%x09%aI' : '--format=%H%x09%ae%x09%aI', revision, '--',
  ], { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
  let errorText = '';
  log.stderr.setEncoding('utf8');
  log.stderr.on('data', (chunk) => { errorText += chunk; });
  const finished = new Promise((resolve, reject) => {
    log.once('error', reject);
    log.once('close', (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(errorText.trim() || 'git log exited with ' + (signal ?? code)));
    });
  });

  const commits = [];
  const lines = createInterface({ input: log.stdout, crlfDelay: Infinity });
  const scan = async () => {
    for await (const line of lines) {
      const [sha, email, date] = line.split('\t');
      if (authorEmails.has(email?.toLowerCase()) && dayOf(formatter, new Date(date)) === day) {
        commits.push({ sha, authorTimestamp: date, localDay: day });
      }
    }
  };
  await Promise.all([finished, scan()]);
  return commits;
}

async function resolveRevision(ref, options) {
  try {
    const { stdout } = await git('git', ['--no-replace-objects', 'rev-parse', '--verify', '--end-of-options', ref + '^{commit}'], options);
    return stdout.trim();
  } catch (error) {
    const unborn = await git('git', ['symbolic-ref', '--quiet', 'HEAD'], options).catch(() => null);
    const name = unborn?.stdout.trim();
    if (!name || !['HEAD', name, name.replace(/^refs\/heads\//, '')].includes(ref)) throw error;

    try {
      await git('git', ['show-ref', '--verify', '--quiet', name], options);
    } catch (missing) {
      if (missing.code === 1) return null;
    }
    throw error;
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      ref: { type: 'string' },
      repo: { type: 'string' },
      'expect-sha': { type: 'string' },
      'include-merges': { type: 'boolean' },
      mailmap: { type: 'boolean' },
      details: { type: 'boolean' },
      'author-email': { type: 'string', multiple: true },
      'time-zone': { type: 'string' },
      date: { type: 'string' },
      target: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });

  if (values.help) {
    console.log(usage);
    return;
  }

  const ref = values.ref?.trim();
  const timeZone = values['time-zone']?.trim();
  const authorEmails = new Set(values['author-email']?.map((email) => email.trim().toLowerCase()).filter(Boolean));
  if (!ref || !timeZone || !authorEmails.size) {
    throw new Error('--ref, --author-email, and --time-zone are required');
  }

  const formatter = dateFormatter(timeZone);
  const date = values.date ?? dayOf(formatter, new Date());
  const parsedDate = new Date(date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(+parsedDate)
      || parsedDate.toISOString().slice(0, 10) !== date) {
    throw new Error('--date must be a valid YYYY-MM-DD date');
  }

  const target = values.target === undefined ? null : Number(values.target);
  if (target !== null && (!/^\d+$/.test(values.target) || !Number.isSafeInteger(target))) {
    throw new Error('--target must be a nonnegative integer');
  }

  const cwd = values.repo?.trim();
  if (values.repo !== undefined && !cwd) throw new Error('--repo requires a path');
  const options = { cwd };
  const revision = await resolveRevision(ref, options);
  if (values['expect-sha'] !== undefined) {
    const expected = values['expect-sha'].toLowerCase();
    if (!/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(expected)) {
      throw new Error('--expect-sha requires a full commit SHA');
    }
    if (revision !== expected) throw new Error('Ref differs from --expect-sha');
  }
  const { stdout: shallow } = await git('git', ['rev-parse', '--is-shallow-repository'], options);
  const complete = shallow.trim() === 'false';
  const commits = revision ? await matchingCommits(revision, authorEmails, formatter, date, { cwd, includeMerges: values['include-merges'], mailmap: values.mailmap }) : [];
  const result = { ref, revision, date, timeZone, complete, count: commits.length, commits: commits.map(({ sha }) => sha) };
  if (values['include-merges']) result.includeMerges = true;
  if (values.details) result.details = commits;
  if (target !== null) {
    result.target = target;
    if (complete) result.remaining = Math.max(0, target - commits.length);
  }
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error.stderr?.trim() || error.message);
  process.exitCode = 1;
});
