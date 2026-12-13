import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

test('the bug form requires the revision, reproduction, and results', async () => {
  const form = await readFile(new URL('../.github/ISSUE_TEMPLATE/bug.yml', import.meta.url), 'utf8');
  assert.match(form, /^name: .+/m);
  assert.match(form, /^description: .+/m);
  const fields = form.split(/\r?\n {2}- type: /).slice(1);
  const ids = fields.map(field => /^ {4}id: (\S+)\s*$/m.exec(field)?.[1]);
  assert.equal(ids.length, new Set(ids).size);
  for (const id of ['skill-version', 'steps', 'expected', 'actual']) {
    const field = fields[ids.indexOf(id)];
    assert.ok(field, id + ' is missing');
    assert.match(field, /validations:\r?\n {6}required: true/);
  }
});
