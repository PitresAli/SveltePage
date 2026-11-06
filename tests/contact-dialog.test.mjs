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
	browser = await chromium.launch({ headless: true });
});

after(async () => {
	await browser?.close();
	await server?.close();
});

async function openContactPage(clipboardMode = 'native') {
	const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
	await context.addInitScript((mode) => {
		const getContext = HTMLCanvasElement.prototype.getContext;
		HTMLCanvasElement.prototype.getContext = function (type, ...args) {
			if (['webgl', 'webgl2', 'experimental-webgl'].includes(type)) return null;
			return getContext.call(this, type, ...args);
		};
		if (mode !== 'native') Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { if (mode === 'fail') throw new Error('clipboard unavailable'); } } });
	}, clipboardMode);
	const page = await context.newPage();
	await page.goto(`${baseUrl}/contact`);
	const trigger = page.getByRole('navigation', { name: 'Contact options' }).getByRole('button', { name: 'email', exact: true });
	await trigger.waitFor({ state: 'visible', timeout: 15000 });
	await trigger.focus();
	await trigger.press('Enter');
	return { context, page, trigger };
}

test('contact dialog receives focus, closes with Escape, and returns focus', { timeout: 45000 }, async () => {
	const { context, page, trigger } = await openContactPage();
	try {
		const dialog = page.getByRole('dialog', { name: 'email' });
		await dialog.waitFor({ state: 'visible', timeout: 5000 });
		assert.equal(await dialog.getAttribute('aria-modal'), 'true');
		assert.equal(await dialog.evaluate((element) => element.contains(document.activeElement)), true);
		await page.keyboard.press('Tab');
		assert.equal(await dialog.getByRole('button', { name: 'Copy to clipboard' }).evaluate((element) => element === document.activeElement), true);
		await page.keyboard.press('Shift+Tab');
		assert.equal(await dialog.getByRole('button', { name: 'Cancel' }).evaluate((element) => element === document.activeElement), true);
		await page.keyboard.press('Tab');
		assert.equal(await dialog.getByRole('button', { name: 'Copy to clipboard' }).evaluate((element) => element === document.activeElement), true);
		await page.keyboard.press('Escape');
		await dialog.waitFor({ state: 'detached', timeout: 5000 });
		assert.equal(await trigger.evaluate((element) => document.activeElement === element), true);
	} finally {
		await context.close();
	}
});

test('contact dialog reports clipboard failure and stays open', { timeout: 45000 }, async () => {
	const { context, page } = await openContactPage('fail');
	try {
		const dialog = page.getByRole('dialog', { name: 'email' });
		await dialog.getByRole('button', { name: 'Copy to clipboard' }).click();
		assert.match(await dialog.getByRole('alert').innerText(), /could not copy/i);
		assert.equal(await dialog.isVisible(), true);
	} finally {
		await context.close();
	}
});

test('contact dialog confirms a successful copy and returns focus', { timeout: 45000 }, async () => {
	const { context, page, trigger } = await openContactPage('success');
	try {
		const dialog = page.getByRole('dialog', { name: 'email' });
		await dialog.getByRole('button', { name: 'Copy to clipboard' }).click();
		await dialog.getByRole('button', { name: 'Copied' }).waitFor({ state: 'visible', timeout: 5000 });
		await dialog.waitFor({ state: 'detached', timeout: 5000 });
		assert.equal(await trigger.evaluate((element) => document.activeElement === element), true);
	} finally {
		await context.close();
	}
});
