import { readJson } from './read-json.mjs';
import { stdin } from 'node:process';
import { parseArgs } from 'node:util';

function validCalendarDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function canonicalTimeZone(value) {
  if (typeof value !== 'string' || value.length === 0) return null;
  try {
    return new Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions().timeZone;
  } catch {
    return null;
  }
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { target: { type: 'string' }, help: { type: 'boolean', short: 'h' } },
  });
  if (values.help) {
    console.log('Usage: node combine-tallies.mjs TALLY.json [TALLY.json ...] [--target COUNT]\nUse - once to read a tally from standard input.');
    return;
  }
  if (positionals.length === 0) throw new Error('Provide one or more JSON tally files.');
  if (positionals.filter(path => path === '-').length > 1) throw new Error('Use - only once for standard input.');
  const target = values.target === undefined ? null : Number(values.target);
  if (target !== null && (!/^\d+$/.test(values.target) || !Number.isSafeInteger(target))) {
    throw new Error('--target must be a nonnegative integer');
  }

  const entries = await Promise.all(positionals.map(async (path) => {
    const report = await readJson(path, { input: path === '-' ? stdin : undefined });
    const timeZone = canonicalTimeZone(report?.timeZone);
    const includeMerges = report?.includeMerges === undefined ? false : report.includeMerges;
    if (report?.complete !== true || !timeZone
        || !validCalendarDay(report.date) || !Array.isArray(report.commits) || typeof includeMerges !== 'boolean'
        || report.commits.some((sha) => typeof sha !== 'string' || !/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/i.test(sha))) {
      throw new Error(path + ' must contain a complete Git tally');
    }
    return { path, date: report.date, timeZone, includeMerges, commits: new Set(report.commits.map(sha => sha.toLowerCase())) };
  }));
  const { date, timeZone, includeMerges } = entries[0];
  if (entries.some((entry) => entry.date !== date || entry.timeZone !== timeZone)) {
    throw new Error('Tallies must use the same date and time zone');
  }

  if (entries.some(entry => entry.includeMerges !== includeMerges)) {
    throw new Error('Tallies must use the same merge policy');
  }

  const commits = [...new Set(entries.flatMap((entry) => [...entry.commits]))];
  const result = {
    date, timeZone, complete: true, count: commits.length, commits,
    sources: entries.map(({ path, commits }) => ({ path, count: commits.size })),
  };
  if (includeMerges) result.includeMerges = true;
  if (target !== null) {
    result.target = target;
    result.remaining = Math.max(0, target - result.count);
  }
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
