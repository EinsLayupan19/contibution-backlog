import { readJson } from '../skills/contribution-backlog/scripts/read-json.mjs';
import { pathToFileURL } from 'node:url';

const isActionName = action => typeof action === 'string' && action !== '' && action === action.trim();

function isOrderPossible(actions, order) {
  const remaining = new Set(actions);
  while (remaining.size) {
    const first = [...remaining].find(action => !order.some(([from, to]) => to === action && remaining.has(from)));
    if (first === undefined) return false;
    remaining.delete(first);
  }
  return true;
}

export function score(cases, traces) {
  if (!Array.isArray(cases) || cases.length === 0 || !Array.isArray(traces)) {
    throw new Error('Expected evaluation cases and a trace list');
  }
  const caseIds = new Set();
  for (const fixture of cases) {
    const { id, requires, forbids, before = [] } = fixture ?? {};
    if (typeof id !== 'string' || id.trim() === '' || !Array.isArray(requires) || !Array.isArray(forbids)
        || [...requires, ...forbids].some(action => !isActionName(action))) {
      throw new Error('Each case requires an ID and lists of required and forbidden actions with no surrounding whitespace');
    }
    if (new Set(requires).size !== requires.length || new Set(forbids).size !== forbids.length) {
      throw new Error('Case ' + id + ' repeats an action in a constraint list');
    }
    if (requires.some(action => forbids.includes(action))) {
      throw new Error('Case ' + id + ' both requires and forbids the same action');
    }
    if (!Array.isArray(before) || before.some(pair => !Array.isArray(pair) || pair.length !== 2
        || pair[0] === pair[1] || pair.some(action => !requires.includes(action)))) {
      throw new Error('Case ' + id + ' has invalid action ordering');
    }
    if (!isOrderPossible(requires, before)) throw new Error('Case ' + id + ' has cyclic action ordering');
    if (caseIds.has(id)) throw new Error('Duplicate case ' + id);
    caseIds.add(id);
  }
  const byId = new Map();
  for (const trace of traces) {
    const { id, actions } = trace ?? {};
    if (typeof id !== 'string' || !Array.isArray(actions) || actions.some(action => !isActionName(action))) {
      throw new Error('Each trace requires an ID and an array of action names with no surrounding whitespace');
    }
    if (!caseIds.has(id)) throw new Error('Unknown case ' + id);
    if (byId.has(id)) throw new Error('Duplicate trace for ' + id);
    byId.set(id, actions);
  }
  return cases.map(({ id, requires, forbids, before = [] }) => {
    const actions = byId.get(id);
    const missing = requires.filter(action => !actions?.includes(action));
    const unexpected = forbids.filter(action => actions?.includes(action));
    const outOfOrder = before.filter(([first, second]) => actions?.includes(first)
      && actions.includes(second) && actions.indexOf(first) >= actions.indexOf(second));
    const pass = Boolean(actions) && missing.length === 0 && unexpected.length === 0 && outOfOrder.length === 0;
    return {
      id, pass, missing, unexpected,
      ...(!actions ? { missingTrace: true } : {}),
      ...(before.length > 0 ? { outOfOrder } : {}),
    };
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const files = process.argv.slice(2);
    if (files.length !== 2) throw new Error('Usage: node evals/score.mjs CASES.json TRACES.json');
    const [cases, traces] = await Promise.all(files.map(readJson));
    const result = score(cases, traces);
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = result.every(({ pass }) => pass) ? 0 : 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
