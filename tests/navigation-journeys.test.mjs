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

test('each mobile home link has a usable tap target and reaches its page', { timeout: 120000 }, async () => {
	const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
	const page = await context.newPage();
	try {
		for (const [name, path] of [['projects', '/projects'], ['about', '/about'], ['gallery', '/pictures'], ['contacts', '/contact']]) {
			await page.goto(`${baseUrl}/`);
			await page.locator('.navigation-loader').waitFor({ state: 'detached', timeout: 25000 });
			const link = page.getByRole('link', { name, exact: true });
			const bounds = await link.boundingBox();
			assert.ok(bounds.width >= 44 && bounds.height >= 44, `${name} needs a 44 × 44 px tap area`);
			await link.tap();
			await page.waitForURL(`${baseUrl}${path}`, { timeout: 15000 });
		}
	} finally {
		await context.close();
	}
});

test('mobile About selectors are comfortably tappable and select the requested section', { timeout: 45000 }, async () => {
	const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
	const page = await context.newPage();
	try {
		await page.goto(`${baseUrl}/about`);
		await page.locator('.navigation-loader').waitFor({ state: 'detached', timeout: 25000 });
		const target = page.getByRole('button', { name: 'Go to paragraph 5' });
		const bounds = await target.boundingBox();
		assert.ok(bounds.width >= 44 && bounds.height >= 44, 'About selector needs a 44 × 44 px tap area');
		await target.tap();
		assert.equal(await target.getAttribute('aria-current'), 'true');
	} finally {
		await context.close();
	}
});

test('Space activates the focused About section button', { timeout: 45000 }, async () => {
	const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
	try {
		await page.goto(`${baseUrl}/about`);
		await page.locator('.navigation-loader').waitFor({ state: 'detached', timeout: 25000 });
		const target = page.getByRole('button', { name: 'Go to paragraph 4' });
		await target.focus();
		await target.press('Space');
		assert.equal(await target.getAttribute('aria-current'), 'true');
	} finally {
		await page.close();
	}
});
