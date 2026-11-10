import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { unlink, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';

const browser = await chromium.launch({ headless: true });
const base = 'http://127.0.0.1:5174';
const key = 'interface-project-page-v1';
const out = 'output/playwright';
const results = [];
const errors = [];
const uploaded = [];
function watch(page) { page.on('pageerror', error => errors.push(error.message)); }
async function openGrid(page) {
    await page.goto(`${base}/projects/interface#image-grid`, { waitUntil: 'domcontentloaded' });
    await page.locator('.soft-image-grid.ready').waitFor();
    await page.locator('.navigation-loader').waitFor({ state: 'detached' });
}
async function loaded(page) {
    await page.waitForFunction(() => { const image = document.querySelector('.lb-image'); return image?.complete && image.naturalWidth > 0 && getComputedStyle(image).opacity === '1'; });
}
const zoom = page => page.locator('.lb-image').evaluate(image => new DOMMatrix(getComputedStyle(image).transform).a);

try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1050 } });
    const page = await context.newPage(); watch(page);
    await openGrid(page);
    assert.equal(await page.locator('.image-tile').count(), 12);
    const gridLayout = await page.locator('.soft-image-grid').evaluate(el => ({ columns: getComputedStyle(el).gridTemplateColumns.split(' ').length, gap: getComputedStyle(el).gap, square: [...el.querySelectorAll('button')].every(tile => Math.abs(tile.clientWidth - tile.clientHeight) <= 1) }));
    assert.deepEqual(gridLayout, { columns: 4, gap: '0px', square: true });
    results.push('Desktop: 12 squares, 4 columns, zero layout gap.');

    await page.locator('.image-tile').nth(5).click(); await loaded(page);
    const source = await page.locator('.lb-image').getAttribute('src');
    await page.locator('.lb-image-frame').hover(); await page.mouse.wheel(0, -180);
    assert.ok(await zoom(page) > 1.1);
    assert.equal(await page.locator('.lb-image').getAttribute('src'), source);
    const rect = await page.locator('.lb-image-frame').boundingBox();
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await page.mouse.down(); await page.mouse.move(rect.x + rect.width / 2 + 90, rect.y + rect.height / 2 + 60, { steps: 5 }); await page.mouse.up();
    assert.ok(await page.locator('.lb-image').evaluate(el => Math.abs(new DOMMatrix(getComputedStyle(el).transform).e) > 0));
    await page.keyboard.press('ArrowRight'); await loaded(page);
    assert.notEqual(await page.locator('.lb-image').getAttribute('src'), source);
    assert.equal(await zoom(page), 1);
    await page.getByRole('button', { name: 'Image 1', exact: true }).click(); await loaded(page);
    assert.ok(await page.getByRole('button', { name: 'Previous image', exact: true }).isDisabled());
    for (let i = 0; i < 20; i++) { await page.keyboard.press('Tab'); assert.ok(await page.locator('dialog').evaluate(el => el.contains(document.activeElement))); }
    await page.keyboard.press('Escape'); await page.locator('dialog').waitFor({ state: 'detached' });
    assert.equal(await page.evaluate(() => document.body.style.overflow), '');
    assert.ok(await page.locator('.image-tile').nth(5).evaluate(el => el === document.activeElement));
    results.push('Shared viewer: wheel only zooms, pan, arrows, thumbnails, zoom reset, focus trap, Escape and focus return.');

    // The same surface remains usable after actual WebGL context loss/recovery.
    await page.locator('canvas').evaluate(el => { window.mosaicExtension = el.getContext('webgl2').getExtension('WEBGL_lose_context'); window.mosaicExtension.loseContext(); });
    await page.locator('.soft-image-grid:not(.ready)').waitFor();
    await page.evaluate(() => window.mosaicExtension.restoreContext());
    await page.locator('.soft-image-grid.ready').waitFor();
    results.push('WebGL context recovery restores the grid.');

    await page.getByRole('button', { name: 'Open Interface toolbox' }).click();
    const seam = page.getByLabel('Seam blend');
    await seam.focus(); await page.keyboard.press('ArrowRight');
    const savedSeam = await seam.inputValue();
    await page.reload({ waitUntil: 'domcontentloaded' }); await page.locator('.soft-image-grid.ready').waitFor();
    await page.getByRole('button', { name: 'Open Interface toolbox' }).click();
    assert.equal(await page.getByLabel('Seam blend').inputValue(), savedSeam);

    const tiny = await sharp({ create: { width: 32, height: 32, channels: 3, background: '#fff' } }).png().toBuffer();
    await page.locator('input[type=file]').setInputFiles(Array.from({ length: 21 }, (_, index) => ({ name: `prototype-upload-${index}.png`, mimeType: 'image/png', buffer: tiny })));
    await page.getByRole('status').filter({ hasText: '21 images added.' }).waitFor({ timeout: 30000 });
    const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
    uploaded.push(...saved.images.filter(path => /^\/images\/projects\/interface\/interface-\d+-[a-f0-9]{8}\.png$/.test(path)));
    assert.equal(uploaded.length, 21);
    assert.equal(await page.locator('.image-tile').count(), 33);
    await page.locator('.soft-image-grid.ready').waitFor();
    await page.getByRole('button', { name: 'Move image up', exact: true }).last().click();
    await page.getByRole('button', { name: 'Remove image', exact: true }).last().click();
    assert.equal(await page.locator('.image-tile').count(), 32);
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    assert.equal(await page.locator('.image-tile').count(), 12);
    await page.getByRole('button', { name: 'Close toolbox', exact: true }).click();
    results.push('Toolbox: settings persist; 21-image upload batches correctly; adding, reordering, removing, reset all work.');

    // Repeated image paths and a partial final row are valid gallery content.
    await page.evaluate(key => { const saved = JSON.parse(localStorage.getItem(key)); saved.images.push(...saved.images.slice(1, 6)); localStorage.setItem(key, JSON.stringify(saved)); }, key);
    await page.reload({ waitUntil: 'domcontentloaded' }); await page.locator('.soft-image-grid.ready').waitFor();
    assert.equal(await page.locator('.image-tile').count(), 17);
    assert.ok(await page.locator('.soft-image-grid').evaluate(el => Math.abs(el.clientHeight / el.clientWidth - 1.25) < .01));
    results.push('17 images and repeated sources render five rows with a partial final row.');

    const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    const phone = await mobile.newPage(); watch(phone); await openGrid(phone);
    assert.equal(await phone.locator('.soft-image-grid').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 2);
    assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await phone.locator('.soft-image-grid').screenshot({ path: `${out}/interface-grid-mobile.png` });
    await phone.locator('.image-tile').first().tap(); await loaded(phone); await phone.waitForTimeout(250);
    await phone.screenshot({ path: `${out}/interface-lightbox-mobile.png` });
    const cdp = await mobile.newCDPSession(phone);
    const area = await phone.locator('.lb-image-frame').boundingBox();
    const y = area.y + area.height / 2, x = area.x + area.width / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + 65, y, id: 0 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - 65, y, id: 0 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await loaded(phone);
    assert.match(await phone.locator('.lb-stage-tools output').textContent(), /2 \/ 12/);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x - 35, y, id: 0 }, { x: x + 35, y, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - 75, y, id: 0 }, { x: x + 75, y, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.ok(await zoom(phone) > 1.5);
    assert.match(await phone.locator('.lb-stage-tools output').textContent(), /2 \/ 12/);
    await phone.getByRole('button', { name: 'Close image gallery' }).tap(); await phone.locator('dialog').waitFor({ state: 'detached' });
    results.push('Touch emulation: 2-column layout, no horizontal overflow, swipe navigation, pinch zoom without an image change.');
    await mobile.close();

    const reduce = await browser.newContext({ viewport: { width: 1200, height: 1000 }, reducedMotion: 'reduce' });
    const quiet = await reduce.newPage(); watch(quiet); await openGrid(quiet);
    await quiet.mouse.move(1, 1); const before = await quiet.locator('.soft-image-grid').screenshot();
    await quiet.locator('.image-tile').nth(5).hover(); await quiet.waitForTimeout(300);
    const after = await quiet.locator('.soft-image-grid').screenshot();
    assert.ok((await sharp(before).raw().toBuffer()).equals(await sharp(after).raw().toBuffer()));
    results.push('Reduced motion: pointer hover does not deform the images.');
    await reduce.close();

    const fallback = await browser.newContext({ viewport: { width: 1200, height: 1000 } });
    await fallback.addInitScript(() => { const original = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function(type, ...args) { return type.startsWith('webgl') ? null : original.call(this, type, ...args); }; });
    const plain = await fallback.newPage(); watch(plain);
    await plain.goto(`${base}/projects/interface#image-grid`, { waitUntil: 'domcontentloaded' });
    await plain.locator('.navigation-loader').waitFor({ state: 'detached' });
    assert.equal(await plain.locator('.image-tile').count(), 12);
    assert.equal(await plain.locator('.image-tile img').first().evaluate(el => getComputedStyle(el).opacity), '1');
    await plain.locator('.image-tile').first().click(); await loaded(plain);
    results.push('Without WebGL, the square image grid and shared lightbox still work.');
    await fallback.close();

    // All-white image backgrounds should remain quiet across the joins.
    const white = await browser.newContext({ viewport: { width: 1200, height: 1000 } });
    await white.addInitScript(({ key }) => {
        const tile = (n) => 'data:image/svg+xml;base64,' + btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="white"/><circle cx="200" cy="200" r="55" fill="hsl(${n * 30},40%,45%)"/></svg>`);
        localStorage.setItem(key, JSON.stringify({ images: ['/images/projects/interface/interface-01.png', ...Array.from({ length: 12 }, (_, i) => tile(i))] }));
    }, { key });
    const neutral = await white.newPage(); watch(neutral); await openGrid(neutral);
    const neutralImage = await neutral.locator('.soft-image-grid').screenshot({ path: `${out}/interface-white-backgrounds.png` });
    const { data, info } = await sharp(neutralImage).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const sample = (x, y) => data.subarray((y * info.width + x) * 3, (y * info.width + x) * 3 + 3);
    assert.ok([...sample(Math.round(info.width / 4), 50)].every(c => c > 240));
    results.push('White backgrounds: seam samples stay white instead of forming a dark line.');
    await white.close();

    assert.deepEqual(errors, []);
    await writeFile(`${out}/interface-grid-results.json`, JSON.stringify({ results, errors }, null, 2));
    console.log(JSON.stringify({ results, errors }, null, 2));
} finally {
    await browser.close();
    const directory = resolve('static/images/projects/interface') + sep;
    for (const path of uploaded) {
        const file = resolve('static', path.slice(1));
        assert.ok(file.startsWith(directory));
        await unlink(file);
    }
}
