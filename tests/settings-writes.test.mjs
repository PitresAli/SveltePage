import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repo = dirname(dirname(fileURLToPath(import.meta.url)));
const originalCwd = process.cwd();
const originalContents = JSON.stringify({ profiles: { desktop: { marker: 'original' }, mobile: { marker: 'original' } } });
const replacement = JSON.stringify({ profiles: { desktop: { marker: 'replacement' }, mobile: { marker: 'replacement' } } });
let sandbox;
let contact;
let noid;

before(async () => {
	const tempRoot = realpathSync(tmpdir());
	sandbox = realpathSync(mkdtempSync(join(tempRoot, 'sveltepage-settings-')));
	assert.ok(sandbox.startsWith(`${tempRoot}${sep}`));
	mkdirSync(join(sandbox, 'src', 'lib'), { recursive: true });
	for (const file of ['.contact-settings.saved.json', '.noid-settings.saved.json', 'src/lib/noidSettings.json']) {
		writeFileSync(join(sandbox, file), originalContents);
	}
	process.chdir(sandbox);
	const endpoint = (name) => pathToFileURL(join(repo, '.svelte-kit', 'output', 'server', 'entries', 'endpoints', 'api', name, '_server.ts.js')).href;
	contact = await import(endpoint('contact-settings'));
	noid = await import(endpoint('noid-settings'));
});

after(() => {
	process.chdir(originalCwd);
	if (!sandbox) return;
	for (const file of ['.contact-settings.saved.json', '.noid-settings.saved.json', 'src/lib/noidSettings.json']) {
		const target = join(sandbox, file);
		if (existsSync(target)) unlinkSync(target);
	}
	rmdirSync(join(sandbox, 'src', 'lib'));
	rmdirSync(join(sandbox, 'src'));
	rmdirSync(sandbox);
});

for (const [name, getHandler, method, target] of [
	['contact settings', () => contact.PUT, 'PUT', '.contact-settings.saved.json'],
	['NOID saved settings', () => noid.PUT, 'PUT', '.noid-settings.saved.json'],
	['NOID defaults', () => noid.POST, 'POST', 'src/lib/noidSettings.json']
]) {
	for (const [kind, body] of [['valid', replacement], ['malformed', '{']]) {
		test(`production rejects ${kind} ${name} ${method} without changing settings`, async () => {
			const targetPath = join(sandbox, target);
			writeFileSync(targetPath, originalContents);
			try {
				const request = new Request('http://localhost/api/settings', {
					method, headers: { 'content-type': 'application/json' }, body
				});
				const response = await getHandler()({ request });
				assert.equal(response.status, 403);
				assert.equal(readFileSync(targetPath, 'utf8'), originalContents);
			} finally {
				writeFileSync(targetPath, originalContents);
			}
		});
	}
}

test('production can still read saved settings', async () => {
	for (const endpoint of [contact, noid]) {
		const response = endpoint.GET();
		assert.equal(response.status, 200);
		assert.deepEqual(await response.json(), JSON.parse(originalContents));
	}
});
