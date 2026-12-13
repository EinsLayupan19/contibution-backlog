import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { target: { type: 'string' } },
  });
  if (positionals.length === 0) throw new Error('Provide one or more JSON tally files.');
  const target = values.target === undefined ? null : Number(values.target);
  if (target !== null && (!/^\d+$/.test(values.target) || !Number.isSafeInteger(target))) {
    throw new Error('--target must be a nonnegative integer');
  }

  const entries = await Promise.all(positionals.map(async (path) => {
    const report = JSON.parse(await readFile(path, 'utf8'));
    if (report.complete !== true || typeof report.timeZone !== 'string'
        || !/^\d{4}-\d{2}-\d{2}$/.test(report.date) || !Array.isArray(report.commits)
        || report.commits.some((sha) => !/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/i.test(sha))) {
      throw new Error(path + ' must contain a complete Git tally');
    }
    return { path, date: report.date, timeZone: report.timeZone, commits: new Set(report.commits.map(sha => sha.toLowerCase())) };
  }));
  const { date, timeZone } = entries[0];
  if (entries.some((entry) => entry.date !== date || entry.timeZone !== timeZone)) {
    throw new Error('Tallies must use the same date and time zone');
  }

  const commits = [...new Set(entries.flatMap((entry) => [...entry.commits]))];
  const result = {
    date, timeZone, count: commits.length, commits,
    sources: entries.map(({ path, commits }) => ({ path, count: commits.size })),
  };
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
