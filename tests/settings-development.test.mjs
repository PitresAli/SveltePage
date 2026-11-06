import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const repo = dirname(dirname(fileURLToPath(import.meta.url)));
const originalCwd = process.cwd();
const snapshot = { profiles: { desktop: { marker: 'desktop' }, mobile: { marker: 'mobile' } } };
let sandbox;
let server;
let contact;
let noid;

before(async () => {
	const tempRoot = realpathSync(tmpdir());
	sandbox = realpathSync(mkdtempSync(join(tempRoot, 'sveltepage-settings-dev-')));
	assert.ok(sandbox.startsWith(`${tempRoot}${sep}`));
	mkdirSync(join(sandbox, 'src', 'lib'), { recursive: true });
	writeFileSync(join(sandbox, 'src', 'lib', 'noidSettings.json'), '{}');
	server = await createServer({ root: repo, configFile: join(repo, 'vite.config.js'), logLevel: 'error', server: { host: '127.0.0.1', port: 0 } });
	await server.listen();
	process.chdir(sandbox);
	contact = await server.ssrLoadModule('/src/routes/api/contact-settings/+server.ts');
	noid = await server.ssrLoadModule('/src/routes/api/noid-settings/+server.ts');
});

after(async () => {
	process.chdir(originalCwd);
	await server?.close();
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
	test(`local development saves ${name} to the isolated workspace`, async () => {
		const request = new Request('http://localhost/api/settings', {
			method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(snapshot)
		});
		const response = await getHandler()({ request });
		assert.equal(response.status, 200);
		assert.deepEqual(JSON.parse(readFileSync(join(sandbox, target), 'utf8')), snapshot);
	});
}

test('local development can read both saved profiles back', async () => {
	for (const endpoint of [contact, noid]) {
		const response = endpoint.GET();
		assert.equal(response.status, 200);
		assert.deepEqual(await response.json(), snapshot);
	}
});

for (const [name, getHandler, method, target] of [
	['contact settings', () => contact.PUT, 'PUT', '.contact-settings.saved.json'],
	['NOID saved settings', () => noid.PUT, 'PUT', '.noid-settings.saved.json'],
	['NOID defaults', () => noid.POST, 'POST', 'src/lib/noidSettings.json']
]) {
	test(`local development rejects incomplete ${name} without changing the fixture`, async () => {
		const path = join(sandbox, target);
		const before = readFileSync(path, 'utf8');
		const request = new Request('http://localhost/api/settings', {
			method, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ profiles: { desktop: {} } })
		});
		const response = await getHandler()({ request });
		assert.equal(response.status, 400);
		assert.equal(readFileSync(path, 'utf8'), before);
	});
}
