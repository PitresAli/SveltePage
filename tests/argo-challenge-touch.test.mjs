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
	browser = await chromium.launch({
		headless: true,
		args: ['--enable-webgl', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
	});
});

after(async () => {
	await browser?.close();
	await server?.close();
});

test('a stationary touch opens the challenge under the finger without a prior hover', { timeout: 90000 }, async () => {
	const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
	const page = await context.newPage();
	const errors = [];
	page.on('pageerror', error => errors.push(error.message));
	try {
		await page.addInitScript(() => {
			window.__challengeHit = -1;
			window.addEventListener('argo-challenge-hover', event => { window.__challengeHit = event.detail.index; });
		});
		await page.goto(`${baseUrl}/projects/argo/challenges`);
		await page.locator('.navigation-loader').waitFor({ state: 'detached', timeout: 25000 });
		await page.locator('.argo-world').waitFor({ state: 'visible', timeout: 10000 });

		// Find an actual visible cell using the existing desktop hover feedback.
		// Then clear that hover before performing a real, stationary touch.
		let target;
		for (let y = 400; y <= 760 && !target; y += 45) {
			for (let x = 55; x <= 335; x += 45) {
				await page.mouse.move(x, y);
				await page.waitForTimeout(100);
				const index = await page.evaluate(() => window.__challengeHit);
				if (index >= 0) { target = { x, y, index }; break; }
			}
		}
		assert.ok(target, 'Could not locate a rendered challenge cell using hover');
		const expected = (await page.getByRole('navigation', { name: 'Choose a challenge' }).getByRole('button').nth(target.index).innerText()).split(' (')[0].trim();
		await page.mouse.move(5, 150);
		await page.waitForFunction(() => window.__challengeHit === -1, null, { timeout: 5000 });
		await page.touchscreen.tap(target.x, target.y);
		const dialog = page.locator('.challenge-lightbox [role="dialog"]');
		await dialog.waitFor({ state: 'visible', timeout: 5000 });
		assert.equal((await dialog.locator('h2').innerText()).trim().toLowerCase(), expected.toLowerCase());
		await page.locator('.challenge-lightbox a[aria-label="Back"]').tap();
		await page.locator('.challenge-lightbox').waitFor({ state: 'detached', timeout: 5000 });

		// A later tap on empty space must not open the previously hovered cell.
		await page.mouse.move(target.x, target.y);
		await page.waitForFunction(index => window.__challengeHit === index, target.index, { timeout: 5000 });
		await page.touchscreen.tap(5, 150);
		await page.waitForTimeout(300);
		assert.equal(await dialog.count(), 0, 'An empty-space tap reused a stale hovered challenge');
		assert.deepEqual(errors, []);
	} finally {
		await context.close();
	}
});
