import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const out = 'output/playwright';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1050 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
await page.goto('http://127.0.0.1:5174/projects/interface', { waitUntil: 'networkidle' });
await page.locator('.soft-image-grid').scrollIntoViewIfNeeded();
await page.locator('.soft-image-grid.ready').waitFor({ timeout: 20000 });
await page.locator('.navigation-loader').waitFor({ state: 'detached' });
const grid = page.locator('.soft-image-grid');
await grid.scrollIntoViewIfNeeded();
await page.mouse.move(2, 100);
await page.waitForTimeout(250);
await grid.screenshot({ path: `${out}/interface-grid-rest.png` });
await page.locator('.image-tile').nth(5).hover();
await page.waitForTimeout(280);
await grid.screenshot({ path: `${out}/interface-grid-hover.png` });
const layout = await grid.evaluate((element) => ({
    columns: getComputedStyle(element).gridTemplateColumns,
    width: element.clientWidth, height: element.clientHeight,
    images: element.querySelectorAll('.image-tile').length,
    squares: [...element.querySelectorAll('.image-tile')].map((tile) => ({ width: tile.clientWidth, height: tile.clientHeight })),
    canvas: { width: element.querySelector('canvas').width, height: element.querySelector('canvas').height }
}));
await page.locator('.image-tile').nth(5).click();
await page.locator('dialog[open]').waitFor();
await page.locator('.lb-image').waitFor();
await page.waitForTimeout(600);
await page.screenshot({ path: `${out}/interface-lightbox.png` });
console.log(JSON.stringify({ layout, errors, lightbox: await page.locator('dialog').getAttribute('aria-label') }, null, 2));
await browser.close();
