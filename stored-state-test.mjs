import { chromium } from 'playwright';
import { readFileSync } from 'fs';

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
const perrs = [];
const consoleErrors = [];
p.on('pageerror', (e) => perrs.push(e.message));
p.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });

// simulate the user's localStorage: settings saved BEFORE hover/imageBlur existed
const old = JSON.parse(readFileSync('src/lib/contactSettings.json', 'utf8'));
delete old.rings.hover;
delete old.rings.imageBlur;
delete old.rings.items[0].font;
delete old.glass.tintA;

await p.addInitScript((data) => {
    localStorage.setItem('contact-settings-v2', JSON.stringify(data));
}, old);

await p.goto('http://localhost:5173/contact', { waitUntil: 'networkidle' });
await p.waitForTimeout(2000);

const state = await p.evaluate(() => {
    const cv = document.querySelector('.rings-canvas');
    const c = cv.getContext('2d');
    const d = c.getImageData(0, 0, cv.width, cv.height).data;
    let bright = 0;
    for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] > 90 && d[i] > 190 && d[i + 1] > 190) bright++;
    }
    return { bright, w: cv.width };
});
console.log('text pixels:', state.bright, '| canvas:', state.w);

await p.click('.settings-trigger');
await p.waitForTimeout(400);
console.log('panel visible:', await p.locator('.settings-panel').isVisible().catch(() => false));
console.log('hover section:', await p.locator('.settings-panel', { hasText: 'Hover Highlight' }).count() > 0 ? 'yes' : 'NO');
console.log('slider count:', await p.locator('.settings-panel input[type="range"]').count());
console.log('pageerrors:', perrs.length ? perrs.join(' | ') : 'none');
console.log('console errors:', consoleErrors.length ? consoleErrors.join(' | ') : 'none');
await b.close();
