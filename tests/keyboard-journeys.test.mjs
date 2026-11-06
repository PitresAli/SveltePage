import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';

let server;
let browser;
let baseUrl;

before(async () => {
	server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0 } });
	await server.listen();
	baseUrl = `http://127.0.0.1:${server.httpServer.address().port}`;
	browser = await chromium.launch({ headless: true, args: ['--enable-webgl', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
});

after(async () => {
	await browser?.close();
	await server?.close();
});

async function pageFor(route, mobile = false) {
	const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: mobile, isMobile: mobile });
	const page = await context.newPage();
	await page.goto(`${baseUrl}${route}`);
	await page.locator('.navigation-loader').waitFor({ state: 'detached', timeout: 25000 });
	return { context, page };
}

async function changeRangeWithArrow(range) {
	const before = Number(await range.inputValue());
	const max = Number(await range.getAttribute('max'));
	await range.focus();
	await range.press(before < max ? 'ArrowRight' : 'ArrowLeft');
	assert.notEqual(Number(await range.inputValue()), before, 'Arrow keys must adjust the focused range');
}

test('project carousel does not steal arrow keys from its settings slider', { timeout: 45000 }, async () => {
	const { context, page } = await pageFor('/projects');
	try {
		await page.getByRole('button', { name: 'Toggle cover controls' }).click();
		const title = page.getByRole('heading', { level: 2 }).first();
		const beforeTitle = await title.innerText();
		await changeRangeWithArrow(page.locator('.controls-panel input[type="range"]').first());
		assert.equal(await title.innerText(), beforeTitle);
	} finally { await context.close(); }
});

test('Space opens the ARGO toolbox without advancing the presentation', { timeout: 45000 }, async () => {
	const { context, page } = await pageFor('/projects/argo');
	try {
		const trigger = page.getByRole('button', { name: 'World settings toolbox' });
		await trigger.focus();
		await trigger.press('Space');
		const toolbox = page.locator('.toolbox');
		await toolbox.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
		assert.equal(await toolbox.isVisible(), true, 'Focused toolbox button must respond to Space');
		assert.equal(new URL(page.url()).searchParams.has('slide'), false);
	} finally { await context.close(); }
});

test('ARGO design navigation leaves arrow keys available to focused settings', { timeout: 45000 }, async () => {
	const { context, page } = await pageFor('/projects/argo/designs');
	try {
		await page.getByRole('button', { name: 'World settings toolbox' }).click();
		const active = page.locator('.progress-seg[aria-current="true"]');
		const before = await active.getAttribute('aria-label');
		await changeRangeWithArrow(page.locator('.toolbox input[type="range"]').first());
		assert.equal(await page.locator('.progress-seg[aria-current="true"]').getAttribute('aria-label'), before);
	} finally { await context.close(); }
});

test('mobile ARGO design selectors are tappable and select the requested design', { timeout: 45000 }, async () => {
	const { context, page } = await pageFor('/projects/argo/designs', true);
	try {
		const target = page.getByRole('button', { name: 'Show design 3' });
		const bounds = await target.boundingBox();
		assert.ok(bounds.width >= 44 && bounds.height >= 44, 'Design selector needs a 44 × 44 px tap area');
		await target.tap();
		assert.equal(await target.getAttribute('aria-current'), 'true');
	} finally { await context.close(); }
});
