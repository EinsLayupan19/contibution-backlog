import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export function score(cases, traces) {
  if (!Array.isArray(cases) || cases.length === 0 || !Array.isArray(traces)) {
    throw new Error('Expected evaluation cases and a trace list');
  }
  const caseIds = new Set();
  for (const fixture of cases) {
    const { id, requires, forbids } = fixture ?? {};
    if (typeof id !== 'string' || id.trim() === '' || !Array.isArray(requires) || !Array.isArray(forbids)
        || [...requires, ...forbids].some(action => typeof action !== 'string')) {
      throw new Error('Each case requires an ID and lists of required and forbidden actions');
    }
    if (requires.some(action => forbids.includes(action))) {
      throw new Error('Case ' + id + ' both requires and forbids the same action');
    }
    if (caseIds.has(id)) throw new Error('Duplicate case ' + id);
    caseIds.add(id);
  }
  const byId = new Map();
  for (const trace of traces) {
    const { id, actions } = trace ?? {};
    if (typeof id !== 'string' || !Array.isArray(actions) || actions.some((action) => typeof action !== 'string')) {
      throw new Error('Each trace requires an ID and an array of action names');
    }
    if (!caseIds.has(id)) throw new Error('Unknown case ' + id);
    if (byId.has(id)) throw new Error('Duplicate trace for ' + id);
    byId.set(id, new Set(actions));
  }
  return cases.map(({ id, requires, forbids }) => {
    const seen = byId.get(id);
    const missing = requires.filter((action) => !seen?.has(action));
    const unexpected = forbids.filter((action) => seen?.has(action));
    return { id, pass: Boolean(seen) && missing.length === 0 && unexpected.length === 0, missing, unexpected };
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const [casesFile, tracesFile] = process.argv.slice(2);
    if (!casesFile || !tracesFile) throw new Error('Usage: node evals/score.mjs CASES.json TRACES.json');
    const [cases, traces] = await Promise.all([casesFile, tracesFile].map(async file => JSON.parse(await readFile(file, 'utf8'))));
    const result = score(cases, traces);
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = result.every(({ pass }) => pass) ? 0 : 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
