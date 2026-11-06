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

async function withoutWebGL(viewport, touch) {
	const context = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch });
	await context.addInitScript(() => {
		const getContext = HTMLCanvasElement.prototype.getContext;
		HTMLCanvasElement.prototype.getContext = function (type, ...args) {
			if (['webgl', 'webgl2', 'experimental-webgl'].includes(type)) return null;
			return getContext.call(this, type, ...args);
		};
	});
	return context;
}

test('ARGO presentation can resize and leave its intro without WebGL', { timeout: 45000 }, async () => {
	const context = await withoutWebGL({ width: 1280, height: 800 }, false);
	const page = await context.newPage();
	const errors = [];
	page.on('pageerror', (error) => errors.push(error.message));
	try {
		await page.goto(`${baseUrl}/projects/argo`);
		await page.locator('.navigation-loader').waitFor({ state: 'detached', timeout: 20000 });
		const intro = page.locator('.hero-logo-base');
		await intro.waitFor({ state: 'visible', timeout: 10000 });
		await page.setViewportSize({ width: 1100, height: 700 });
		await page.keyboard.press('ArrowDown');
		await page.waitForURL(/slide=1/, { timeout: 10000 });
		await intro.waitFor({ state: 'detached', timeout: 10000 });
		assert.deepEqual(errors, []);
	} finally {
		await context.close();
	}
});

for (const [name, route, canvasSelector, fallbackRole] of [
	['contacts', '/contact', '.earth-globe canvas', 'Contact options'],
	['ARGO challenges', '/projects/argo/challenges', 'canvas.argo-world', 'Choose a challenge']
]) {
	test(`${name} exposes its fallback after WebGL context loss`, { timeout: 45000 }, async (t) => {
		const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
		const page = await context.newPage();
		const errors = [];
		page.on('pageerror', (error) => errors.push(error.message));
		try {
			await page.goto(`${baseUrl}${route}`);
			await page.locator('.navigation-loader').waitFor({ state: 'detached', timeout: 20000 });
			const canvas = page.locator(canvasSelector);
			if (!(await canvas.count())) {
				t.skip('A normal WebGL context could not be created in this environment');
				return;
			}
			const lost = await canvas.evaluate((element) => {
				const gl = element.getContext('webgl2') || element.getContext('webgl');
				const extension = gl?.getExtension('WEBGL_lose_context');
				if (!extension) return false;
				extension.loseContext();
				return true;
			});
			if (!lost) {
				t.skip('WEBGL_lose_context is unavailable in this environment');
				return;
			}
			await page.getByRole('navigation', { name: fallbackRole }).waitFor({ state: 'visible', timeout: 10000 });
			assert.deepEqual(errors, []);
		} finally {
			await context.close();
		}
	});
}

for (const [name, viewport, touch] of [
	['desktop', { width: 1280, height: 800 }, false],
	['phone', { width: 390, height: 844 }, true],
	['narrow phone', { width: 320, height: 700 }, true],
	['landscape phone', { width: 640, height: 360 }, true]
]) {
	test(`contacts remain usable without WebGL on ${name}`, { timeout: 45000 }, async () => {
		const context = await withoutWebGL(viewport, touch);
		const page = await context.newPage();
		const errors = [];
		page.on('pageerror', (error) => errors.push(error.message));
		try {
			await page.goto(`${baseUrl}/contact`);
			const options = page.getByRole('navigation', { name: 'Contact options' });
			await options.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
			assert.equal(await options.isVisible(), true, `Contact fallback did not appear. Page errors: ${errors.join('; ')}`);
			for (const name of ['email', 'school', 'discord', 'linked in']) {
				assert.equal(await options.getByRole('button', { name, exact: true }).isVisible(), true);
			}
			const lastOption = options.getByRole('button', { name: 'linked in', exact: true });
			const initialBounds = await lastOption.boundingBox();
			if (initialBounds.y + initialBounds.height > viewport.height) {
				const overflow = await options.evaluate((element) => getComputedStyle(element).overflowY);
				assert.ok(['auto', 'scroll'].includes(overflow), 'Clipped contact actions need a user-scrollable list');
			}
			await lastOption.scrollIntoViewIfNeeded();
			const lastBounds = await lastOption.boundingBox();
			assert.ok(lastBounds.y >= 0 && lastBounds.y + lastBounds.height <= viewport.height, 'Last contact action must be reachable within the viewport');
			const email = options.getByRole('button', { name: 'email', exact: true });
			if (touch) await email.tap(); else await email.click();
			const cancel = page.getByRole('button', { name: 'Cancel' });
			if (touch) await cancel.tap(); else await cancel.click();
			assert.equal(await page.getByRole('dialog').count(), 0);
			assert.deepEqual(errors, []);
		} finally {
			await context.close();
		}
	});

	test(`ARGO challenges remain selectable without WebGL on ${name}`, { timeout: 45000 }, async () => {
		const context = await withoutWebGL(viewport, touch);
		const page = await context.newPage();
		const errors = [];
		page.on('pageerror', (error) => errors.push(error.message));
		try {
			await page.goto(`${baseUrl}/projects/argo/challenges`);
			const picker = page.getByRole('navigation', { name: 'Choose a challenge' });
			await picker.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
			assert.equal(await picker.isVisible(), true, `Challenge fallback did not appear. Page errors: ${errors.join('; ')}`);
			assert.equal(await picker.getByRole('button').count(), 6);
			const challenge = picker.getByRole('button', { name: 'Ballast and trim (BUOYANCY)' });
			const headingBounds = await page.getByRole('heading', { name: 'CHALLENGES' }).boundingBox();
			const firstBounds = await challenge.boundingBox();
			assert.ok(firstBounds.y >= headingBounds.y + headingBounds.height, 'Challenge list must not overlap the heading');
			if (touch) await challenge.tap(); else await challenge.click();
			const dialog = page.locator('.challenge-lightbox [role="dialog"]');
			await dialog.waitFor({ state: 'visible', timeout: 10000 });
			assert.match(await dialog.locator('h2').innerText(), /ballast and trim/i);
			const back = page.locator('.challenge-lightbox a[aria-label="Back"]');
			if (touch) await back.tap(); else await back.click();
			await page.locator('.challenge-lightbox').waitFor({ state: 'detached', timeout: 5000 });
			assert.deepEqual(errors, []);
		} finally {
			await context.close();
		}
	});
}
