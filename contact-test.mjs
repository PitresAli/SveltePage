import { chromium } from 'playwright';
import { mkdirSync } from 'fs';

const OUT = 'C:/Users/alipi/AppData/Local/Temp/opencode/contact-shots';
mkdirSync(OUT, { recursive: true });

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
const perrs = [];
p.on('pageerror', (e) => perrs.push(e.message));
await p.goto('http://localhost:5173/contact', { waitUntil: 'networkidle' });
await p.waitForTimeout(1500);

// --- gear / panel ---
await p.click('.settings-trigger');
await p.waitForTimeout(400);
console.log('panel visible after gear click:', await p.locator('.settings-panel').isVisible().catch(() => false));
console.log('Lens Distortion sliders:', await p.locator('.settings-panel input[type="range"]').count(), 'total |',
    await p.locator('.settings-panel', { hasText: 'Lens Distortion' }).count() > 0 ? 'section present' : 'SECTION MISSING');
await p.click('.settings-trigger');
await p.waitForTimeout(300);

async function brightCount() {
    return await p.evaluate(() => {
        const cv = document.querySelector('.rings-canvas');
        const c = cv.getContext('2d');
        const d = c.getImageData(0, 0, cv.width, cv.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3] > 90 && d[i] > 190 && d[i + 1] > 190) n++;
        }
        return n;
    });
}

// monitor through a flip: personal mail (dur 45s, reverse) crosses the flip zone ~3.75s after load
const samples = [];
const t0 = Date.now();
while (Date.now() - t0 < 3200) {
    samples.push(await brightCount());
    await p.waitForTimeout(150);
}
const mx = Math.max(...samples), mn = Math.min(...samples);
console.log(`bright px over 3.2s: min=${mn} max=${mx} dip=${(mn / mx * 100).toFixed(0)}%`);

// --- ascii + screenshot at 3 sizes ---
async function dump(label) {
    const s = await p.evaluate(() => {
        const cv = document.querySelector('.rings-canvas');
        const stage = document.querySelector('.sphere-stage');
        const c = cv.getContext('2d');
        const d = c.getImageData(0, 0, cv.width, cv.height).data;
        const w = cv.width, h = cv.height;
        let bright = 0;
        const ascii = [];
        const cols = 64, rows = 28;
        const cellW = w / cols, cellH = h / rows;
        for (let ry = 0; ry < rows; ry++) {
            let line = '';
            for (let rx = 0; rx < cols; rx++) {
                let max = 0;
                for (let y = Math.floor(ry * cellH); y < Math.floor((ry + 1) * cellH) && y < h; y++) {
                    for (let x = Math.floor(rx * cellW); x < Math.floor((rx + 1) * cellW) && x < w; x++) {
                        const i = (y * w + x) * 4;
                        if (d[i + 3] > 90 && d[i] > 190 && d[i + 1] > 190) {
                            if (d[i + 3] > max) max = d[i + 3];
                            bright++;
                        }
                    }
                }
                line += max > 200 ? '#' : max > 100 ? '+' : max > 40 ? '.' : ' ';
            }
            ascii.push(line);
        }
        const rect = stage.getBoundingClientRect();
        return { canvasPx: `${cv.width}x${cv.height}`, stageCss: `${Math.round(rect.width)}x${Math.round(rect.height)}`, bright, ascii };
    });
    console.log(`--- ${label} --- canvas=${s.canvasPx} stage=${s.stageCss} bright=${s.bright}`);
    console.log(s.ascii.join('\n'));
    await p.screenshot({ path: `${OUT}/${label}.png` });
}

await dump('fixed-1280x900');
await p.setViewportSize({ width: 800, height: 600 });
await p.waitForTimeout(1400);
await dump('fixed-800x600');
await p.setViewportSize({ width: 1600, height: 1000 });
await p.waitForTimeout(1400);
await dump('fixed-1600x1000');

console.log('pageerrors:', perrs.length ? perrs.join(' | ') : 'none');
await b.close();
