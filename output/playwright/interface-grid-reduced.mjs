import { chromium } from 'playwright';
import sharp from 'sharp';
const browser = await chromium.launch({ headless: true });
try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 1000 }, reducedMotion: 'reduce' });
    await page.goto('http://127.0.0.1:5174/projects/interface#image-grid', { waitUntil: 'domcontentloaded' });
    await page.locator('.soft-image-grid.ready').waitFor();
    await page.locator('.navigation-loader').waitFor({ state: 'detached' });
    await page.mouse.move(1, 1);
    const before = await page.locator('.soft-image-grid').screenshot({ path: 'output/playwright/reduced-before.png' });
    await page.locator('.image-tile').nth(5).hover(); await page.waitForTimeout(300);
    const after = await page.locator('.soft-image-grid').screenshot({ path: 'output/playwright/reduced-after.png' });
    const a = await sharp(before).raw().toBuffer(), b = await sharp(after).raw().toBuffer();
    let count = 0, max = 0; for (let i = 0; i < a.length; i++) { if (a[i] !== b[i]) count++; max = Math.max(max, Math.abs(a[i] - b[i])); }
    console.log(JSON.stringify({ reduce: await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), before: await sharp(before).metadata(), after: await sharp(after).metadata(), count, max }));
} finally { await browser.close(); }
