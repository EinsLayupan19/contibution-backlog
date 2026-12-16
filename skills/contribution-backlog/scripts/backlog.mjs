import { readJson } from './read-json.mjs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const statuses = new Set(['ready', 'investigation', 'blocked']);
const idFormat = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const shaFormat = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/i;
const nonempty = (text) => typeof text === 'string' && text.trim().length > 0;

export function validateBacklog(value) {
  if (value?.version !== 1 || !nonempty(value.repository) || !nonempty(value.branch)
      || typeof value.base !== 'string' || !shaFormat.test(value.base) || !Array.isArray(value.items)) {
    throw new Error('Expected version 1, repository, branch, full base commit SHA, and items');
  }

  for (const [index, item] of value.items.entries()) {
    if (typeof item?.id !== 'string' || !idFormat.test(item.id) || !nonempty(item.title) || !statuses.has(item.status)) {
      throw new Error('Invalid id, title, or status at item ' + (index + 1));
    }
    if (item.status === 'ready' && ![item.evidence, item.scope, item.acceptance].every(nonempty)) {
      throw new Error(item.id + ' must have evidence, scope, and an acceptance check');
    }
    if (item.status === 'investigation' && !nonempty(item.nextCheck)) {
      throw new Error(item.id + ' must have a next check');
    }
    if (item.status === 'blocked' && !nonempty(item.blocker)) {
      throw new Error(item.id + ' must identify its blocker');
    }
    if (item.dependsOn !== undefined && (!Array.isArray(item.dependsOn)
        || item.dependsOn.some((id) => typeof id !== 'string' || !idFormat.test(id)))) {
      throw new Error(item.id + ' has invalid dependency IDs');
    }
  }

  validateDependencies(value.items);
  return value;
}

function validateDependencies(items) {
  const counts = new Map();
  const dependents = new Map();
  for (const { id, dependsOn = [] } of items) {
    if (counts.has(id)) throw new Error('Duplicate item ID ' + id);
    if (new Set(dependsOn).size !== dependsOn.length) throw new Error(id + ' lists a dependency twice');
    counts.set(id, dependsOn.length);
    dependents.set(id, []);
  }
  for (const { id, dependsOn = [] } of items) {
    for (const dependency of dependsOn) {
      if (!counts.has(dependency)) throw new Error(id + ' depends on missing item ' + dependency);
      dependents.get(dependency).push(id);
    }
  }
  const ordered = [...counts].filter(([, count]) => count === 0).map(([id]) => id);
  for (const id of ordered) {
    for (const dependent of dependents.get(id)) {
      const remaining = counts.get(dependent) - 1;
      counts.set(dependent, remaining);
      if (remaining === 0) ordered.push(dependent);
    }
  }
  if (ordered.length !== items.length) throw new Error('Backlog dependencies contain a cycle');
}

export function issueDrafts(backlog, selected = []) {
  const wanted = new Set(selected);
  const known = new Set(backlog.items.map((item) => item.id));
  for (const id of wanted) {
    if (!known.has(id)) throw new Error('Unknown item ' + id);
  }
  const ready = backlog.items.filter(item => item.status === 'ready' && (!wanted.size || wanted.has(item.id)));
  const oneLine = (value) => value.trim().replace(/\s+/g, ' ');
  return ready.map((item) => [
    '# ' + oneLine(item.title),
    '',
    'Backlog item: ' + item.id,
    'Repository: ' + oneLine(backlog.repository),
    'Branch: ' + oneLine(backlog.branch),
    'Reviewed revision: ' + backlog.base,
    '',
    ...(item.dependsOn?.length ? ['## Prerequisites', '', ...item.dependsOn.map(id => '- ' + id), ''] : []),
    '## Evidence', '', item.evidence, '',
    '## Scope', '', item.scope, '',
    '## Acceptance check', '', item.acceptance,
  ].join('\n')).join('\n\n---\n\n');
}

async function main() {
  const usage = 'Usage: node backlog.mjs BACKLOG.json [--issues ITEM ...]';
  const { values, positionals: [file, ...ids] } = parseArgs({
    allowPositionals: true,
    options: { issues: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } },
  });
  if (values.help) {
    console.log(usage);
    return;
  }
  if (!file || (ids.length && !values.issues)) throw new Error(usage);
  const backlog = validateBacklog(await readJson(file));
  if (!values.issues) {
    console.log('Validated ' + backlog.items.length + ' backlog items.');
    return;
  }
  const draft = issueDrafts(backlog, ids);
  if (draft) console.log(draft);
  else console.error('No ready backlog items matched the selection.');

  const selected = new Set(ids);
  const skipped = backlog.items.filter(item => selected.has(item.id) && item.status !== 'ready');
  for (const { id, status } of skipped) console.error('Skipped ' + id + ' (' + status + ').');
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
