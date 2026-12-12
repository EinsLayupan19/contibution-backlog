import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { test } from 'node:test';

const skillUrl = new URL('../skills/contribution-backlog/SKILL.md', import.meta.url);
const readmeUrl = new URL('../README.md', import.meta.url);

test('the skill manifest uses the same name as the install folder', async () => {
  const text = await readFile(skillUrl, 'utf8');
  const frontmatter = /^---\r?\n([\s\S]+?)\r?\n---(?:\r?\n|$)/.exec(text)?.[1];
  assert.ok(frontmatter, 'SKILL.md needs YAML frontmatter');
  const name = /^name:[ \t]*(\S+)[ \t]*\r?$/m.exec(frontmatter)?.[1];
  const description = /^description:[ \t]*([^\r\n]*)/m.exec(frontmatter)?.[1].trim();
  const folder = new URL('.', skillUrl).pathname.split('/').at(-2);
  assert.match(name ?? '', /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert.equal(name, folder);
  assert.ok(name.length <= 64);
  assert.ok(description?.length > 0 && description.length <= 1024);
});

test('local documentation links stay inside the published package and resolve', async () => {
  const root = new URL('../', import.meta.url).href;
  for (const source of [skillUrl, readmeUrl]) {
    const text = await readFile(source, 'utf8');
    for (const [, path] of text.matchAll(/\[[^\]\r\n]+\]\(([^)\r\n]+)\)/g)) {
      if (/^(?:[a-z][a-z+.-]*:|#)/i.test(path)) continue;
      const resource = new URL(path, source);
      assert.ok(resource.href.startsWith(root), path + ' points outside the package');
      await assert.doesNotReject(stat(resource), path + ' does not resolve');
    }
  }
});
