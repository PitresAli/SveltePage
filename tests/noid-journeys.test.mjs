import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';

let server, browser, baseUrl;
before(async () => {
    server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0 } });
    await server.listen();
    baseUrl = `http://127.0.0.1:${server.httpServer.address().port}`;
    browser = await chromium.launch({ headless: true, args: ['--enable-webgl', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
});
after(async () => { await browser?.close(); await server?.close(); });

async function noidPage(mobile = false) {
    const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: mobile, isMobile: mobile });
    const page = await context.newPage();
    await page.goto(`${baseUrl}/projects/noid`);
    await page.locator('.navigation-loader').waitFor({ state: 'detached', timeout: 25000 });
    await page.locator('.fullscreen-video').waitFor({ state: 'visible', timeout: 15000 });
    return { context, page };
}

test('NOID video controls are visible on first load without mouse movement', { timeout: 45000 }, async () => {
    const { context, page } = await noidPage(true);
    try {
        const controls = page.locator('.video-controls-pill');
        const style = await controls.evaluate(el => ({ opacity: Number(getComputedStyle(el).opacity), pointerEvents: getComputedStyle(el).pointerEvents }));
        assert.ok(style.opacity > 0.9 && style.pointerEvents !== 'none', 'Touch users must immediately see and use Play and Exit');
    } finally { await context.close(); }
});

test('NOID video position can be named and changed with the keyboard', { timeout: 60000 }, async () => {
    const { context, page } = await noidPage();
    try {
        await page.mouse.move(10, 10);
        const slider = page.getByRole('slider', { name: 'Video position' });
        await slider.waitFor({ state: 'visible', timeout: 5000 });
        await page.waitForFunction(() => Number.isFinite(document.querySelector('.fullscreen-video')?.duration) && document.querySelector('.fullscreen-video').duration > 0, { timeout: 20000 });
        await page.locator('.fullscreen-video').evaluate(video => video.pause());
        await slider.focus();
        await slider.press('Home');
        await slider.press('ArrowRight');
        assert.ok(Number(await slider.inputValue()) > 0, 'ArrowRight should seek forward');
        assert.ok(await page.locator('.fullscreen-video').evaluate(video => video.currentTime) > 0, 'Slider value should change actual playback position');
    } finally { await context.close(); }
});

test('NOID video can be sought by dragging the position control on a phone', { timeout: 60000 }, async () => {
    const { context, page } = await noidPage(true);
    try {
        await page.waitForFunction(() => Number.isFinite(document.querySelector('.fullscreen-video')?.duration) && document.querySelector('.fullscreen-video').duration > 0, null, { timeout: 20000 });
        await page.locator('.fullscreen-video').evaluate(video => video.pause());
        const slider = page.getByRole('slider', { name: 'Video position' });
        const box = await slider.boundingBox();
        assert.ok(box.height >= 44, 'Seek control should have a comfortable touch target');
        for (const button of [page.getByRole('button', { name: /^(Play|Pause)$/ }), page.getByRole('button', { name: 'Exit Fullscreen' })]) {
            const bounds = await button.boundingBox();
            assert.ok(bounds.width >= 44 && bounds.height >= 44, 'Video buttons should have comfortable touch targets');
        }
        const cdp = await context.newCDPSession(page);
        const point = fraction => ({ x: box.x + box.width * fraction, y: box.y + box.height / 2, id: 1 });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(0.2)] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(0.8)] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        assert.ok(Number(await slider.inputValue()) > 65, 'Touch drag should move the seek position forward');
        const fraction = await page.locator('.fullscreen-video').evaluate(video => video.currentTime / video.duration);
        assert.ok(fraction > 0.65, 'Touch drag should seek the actual video');
    } finally { await context.close(); }
});

test('NOID hero image can be opened and closed by keyboard', { timeout: 45000 }, async () => {
    const { context, page } = await noidPage();
    try {
        await page.mouse.move(10, 10);
        await page.getByRole('button', { name: 'Exit Fullscreen' }).click();
        const hero = page.getByRole('button', { name: 'Open NOID hero image' });
        await hero.focus({ timeout: 5000 });
        await hero.press('Enter');
        const dialog = page.getByRole('dialog', { name: 'NOID hero image' });
        await dialog.waitFor({ state: 'visible', timeout: 5000 });
        const close = dialog.getByRole('button', { name: 'Close' });
        await page.keyboard.press('Tab');
        assert.equal(await close.evaluate(el => el === document.activeElement), true, 'Tab stays within the open dialog');
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'detached', timeout: 5000 });
        assert.equal(await hero.evaluate(el => el === document.activeElement), true, 'Focus returns to the hero opener');
    } finally { await context.close(); }
});

test('NOID process cell opens its details with the keyboard', { timeout: 45000 }, async () => {
    const { context, page } = await noidPage();
    try {
        await page.mouse.move(10, 10);
        await page.getByRole('button', { name: 'Exit Fullscreen' }).click();
        const step = page.getByRole('button', { name: /open process: inspired sketch/i });
        await step.focus({ timeout: 5000 });
        await step.press('Enter');
        const dialog = page.getByRole('dialog', { name: /inspired sketch/i });
        await dialog.waitFor({ state: 'visible', timeout: 10000 });
        assert.match(await dialog.locator('h2').innerText(), /inspired sketch/i);
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'detached', timeout: 5000 });
        assert.equal(await step.evaluate(el => el === document.activeElement), true, 'Focus returns to the process cell');
    } finally { await context.close(); }
});
