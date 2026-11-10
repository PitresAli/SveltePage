import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ headless: true });
try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.goto('http://127.0.0.1:5174/projects/interface#image-grid', { waitUntil: 'domcontentloaded' });
    await page.locator('.navigation-loader').waitFor({ state: 'detached' });
    await page.locator('.soft-image-grid.ready').waitFor();
    await page.locator('.image-tile').first().tap();
    await page.waitForFunction(() => document.querySelector('.lb-image')?.naturalWidth > 0);
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'output/playwright/interface-lightbox-mobile.png' });
    await page.getByRole('button', { name: 'Image 12', exact: true }).tap();
    assert.match(await page.locator('.lb-stage-tools output').textContent(), /12 \/ 12/);
    assert.ok(await page.getByRole('button', { name: 'Next image', exact: true }).isDisabled());
    const bounds = await page.locator('.lb-thumb-btn').last().boundingBox();
    assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= 844);
    await page.getByRole('button', { name: 'Close image gallery', exact: true }).tap();
    await page.locator('dialog').waitFor({ state: 'detached' });
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ result: 'Mobile final thumbnail is visible and selectable; close works.', bounds, errors }));
} finally { await browser.close(); }
