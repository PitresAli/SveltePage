import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, realpathSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repo = dirname(dirname(fileURLToPath(import.meta.url)));
test('production render endpoint can load and list when the render directory is absent', async () => {
  const root = realpathSync(tmpdir());
  const sandbox = realpathSync(mkdtempSync(join(root, 'sveltepage-render-')));
  assert.ok(sandbox.startsWith(`${root}${sep}`));
  const original = process.cwd();
  try {
    process.chdir(sandbox);
    const endpoint = await import(pathToFileURL(join(repo, '.svelte-kit/output/server/entries/endpoints/api/renders/_server.js')).href);
    assert.equal(existsSync(join(sandbox, 'static')), false);
    const response = await endpoint.GET();
    assert.deepEqual((await response.json()).renders, []);
    assert.equal(existsSync(join(sandbox, 'static')), false);
  } finally {
    process.chdir(original);
    if (existsSync(join(sandbox, 'static', 'renders'))) rmdirSync(join(sandbox, 'static', 'renders'));
    if (existsSync(join(sandbox, 'static'))) rmdirSync(join(sandbox, 'static'));
    rmdirSync(sandbox);
  }
});
