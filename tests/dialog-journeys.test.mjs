import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';

let server;
let browser;
let baseUrl;

before(async () => {
	server = await createServer({
		logLevel: 'error',
		server: { host: '127.0.0.1', port: 0 }
	});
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

for (const [name, viewport] of [
	['desktop', { width: 1280, height: 800 }],
	['phone width', { width: 390, height: 844 }]
]) {
	test(`gallery photo details open and close on ${name}`, { timeout: 60000 }, async () => {
		const page = await browser.newPage({ viewport });
		const errors = [];
		page.on('pageerror', (error) => errors.push(error.message));
		try {
			await page.goto(`${baseUrl}/pictures`);
			await page.locator('.navigation-loader').waitFor({ state: 'detached', timeout: 25000 });
			await page.locator('.voronoi-gallery-container').click();
			const heading = page.locator('.lightbox-content h2');
			await heading.waitFor({ state: 'visible', timeout: 12000 }).catch(() => {});
			assert.equal(await heading.isVisible(), true, `Photo details did not appear. Page errors: ${errors.join('; ')}`);
			assert.ok((await heading.innerText()).trim());
			await page.locator('.lightbox-overlay a[aria-label="Back"]:visible').click();
			await page.locator('.lightbox-overlay').waitFor({ state: 'detached', timeout: 5000 });
			assert.equal(await page.evaluate(() => document.body.style.overflow), '');
			assert.deepEqual(errors, []);
		} finally {
			await page.close();
		}
	});

	test(`ARGO challenge details open and close on ${name}`, { timeout: 60000 }, async () => {
		const page = await browser.newPage({ viewport });
		const errors = [];
		page.on('pageerror', (error) => errors.push(error.message));
		try {
			await page.goto(`${baseUrl}/projects/argo/challenges`);
			await page.locator('.navigation-loader').waitFor({ state: 'detached', timeout: 25000 });
			const challenge = page.getByRole('button', { name: 'Ballast and trim (BUOYANCY)' });
			await challenge.focus();
			await challenge.press('Enter');
			const dialog = page.locator('.challenge-lightbox [role="dialog"]');
			await dialog.waitFor({ state: 'visible', timeout: 12000 }).catch(() => {});
			assert.equal(await dialog.isVisible(), true, `Challenge details did not appear. Page errors: ${errors.join('; ')}`);
			assert.match(await dialog.locator('h2').innerText(), /ballast and trim/i);
			await page.locator('.challenge-lightbox a[aria-label="Back"]').click();
			await page.locator('.challenge-lightbox').waitFor({ state: 'detached', timeout: 5000 });
			assert.deepEqual(errors, []);
		} finally {
			await page.close();
		}
	});
}

test('gallery photo can be previewed and opened with touch', { timeout: 60000 }, async () => {
	const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
	const page = await context.newPage();
	const errors = [];
	page.on('pageerror', (error) => errors.push(error.message));
	try {
		await page.goto(`${baseUrl}/pictures`);
		await page.locator('.navigation-loader').waitFor({ state: 'detached', timeout: 25000 });
		const gallery = page.locator('.voronoi-gallery-container');
		await gallery.tap();
		await page.getByText('Tap to view').waitFor({ state: 'visible', timeout: 5000 });
		await gallery.tap();
		const heading = page.locator('.lightbox-content h2');
		await heading.waitFor({ state: 'visible', timeout: 12000 });
		assert.ok((await heading.innerText()).trim());
		await page.locator('.lightbox-overlay a[aria-label="Back"]:visible').tap();
		await page.locator('.lightbox-overlay').waitFor({ state: 'detached', timeout: 5000 });
		assert.deepEqual(errors, []);
	} finally {
		await context.close();
	}
});

test('leaving an open gallery lightbox restores page scrolling', { timeout: 60000 }, async () => {
	const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
	try {
		await page.goto(`${baseUrl}/`);
		await page.locator('.navigation-loader').waitFor({ state: 'detached', timeout: 25000 });
		await page.getByRole('link', { name: 'gallery', exact: true }).press('Enter');
		await page.waitForURL(`${baseUrl}/pictures`);
		await page.locator('.navigation-loader').waitFor({ state: 'detached', timeout: 25000 });
		await page.locator('.voronoi-gallery-container').click();
		await page.locator('.lightbox-content h2').waitFor({ state: 'visible', timeout: 12000 });
		assert.equal(await page.evaluate(() => document.body.style.overflow), 'hidden');
		await page.goBack();
		await page.waitForURL(`${baseUrl}/`, { timeout: 10000 });
		await page.locator('.navigation-loader').waitFor({ state: 'detached', timeout: 25000 });
		assert.equal(await page.evaluate(() => document.body.style.overflow), '');
	} finally {
		await page.close();
	}
});
