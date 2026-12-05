// Times the Contact page under three device and network profiles.
//   pnpm build && pnpm start, then: node scripts/benchmark-contact.mjs [baseUrl]
// Needs `playwright`, which is not a dependency of the site: install it where you run this.
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://localhost:3000';

const profiles = [
  { name: 'Desktop, local network', latency: 0, downMbps: 1000, upMbps: 1000, cpu: 1 },
  { name: 'Weak device, slow 4G', latency: 150, downMbps: 1.6, upMbps: 0.75, cpu: 4 },
  { name: 'Very slow device/network', latency: 400, downMbps: 0.4, upMbps: 0.2, cpu: 6 }
];

const browser = await chromium.launch({ headless: true });
for (const profile of profiles) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  await page.addInitScript(({ downlink, memory }) => {
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      value: { downlink, effectiveType: downlink < 1 ? '2g' : '4g', saveData: false }
    });
    Object.defineProperty(navigator, 'deviceMemory', { configurable: true, value: memory });
  }, { downlink: profile.downMbps, memory: profile.cpu >= 4 ? 4 : 8 });
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: profile.latency,
    downloadThroughput: profile.downMbps * 1024 * 1024 / 8,
    uploadThroughput: profile.upMbps * 1024 * 1024 / 8,
    connectionType: profile.downMbps < 1 ? 'cellular3g' : 'cellular4g'
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: profile.cpu });

  const started = Date.now();
  await page.goto(`${base}/contact`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  const dcl = Date.now() - started;
  // The navigation cover starts fading once the page reports its first frame (usePageReady) ...
  await page.waitForSelector('.navigation-cover[data-phase="revealing"]', { state: 'attached', timeout: 180000 });
  const ready = Date.now() - started;
  // ... and is removed when the page is fully revealed.
  await page.waitForSelector('.navigation-cover', { state: 'detached', timeout: 180000 });
  const revealed = Date.now() - started;

  const resourceData = await page.evaluate(() => performance.getEntriesByType('resource').map(entry => ({
    name: entry.name,
    transferSize: entry.transferSize,
    encodedBodySize: entry.encodedBodySize,
    responseEnd: entry.responseEnd
  })));
  const earth = resourceData.filter(entry => entry.name.includes('/images/earth/'));
  const totalBytes = resourceData.reduce((sum, entry) => sum + (entry.transferSize || entry.encodedBodySize || 0), 0);
  const earthBytes = earth.reduce((sum, entry) => sum + (entry.transferSize || entry.encodedBodySize || 0), 0);
  const earthResponseEnd = Math.max(...earth.map(entry => entry.responseEnd), 0);
  const frameTimes = await page.evaluate(() => new Promise(resolve => {
    const values = [];
    let previous = performance.now();
    function frame(now) {
      values.push(now - previous);
      previous = now;
      if (values.length >= 120) resolve(values.slice(5));
      else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }));
  frameTimes.sort((a, b) => a - b);
  const meanFrame = frameTimes.reduce((sum, value) => sum + value, 0) / frameTimes.length;
  const p95Frame = frameTimes[Math.floor(frameTimes.length * 0.95)];

  console.log(JSON.stringify({
    profile: profile.name,
    dclMs: dcl,
    navigationReadyMs: ready,
    texturesFinishedMs: Math.round(earthResponseEnd),
    revealedMs: revealed,
    totalTransferMB: +(totalBytes / 1024 / 1024).toFixed(2),
    earthTransferMB: +(earthBytes / 1024 / 1024).toFixed(2),
    earthFiles: earth.map(entry => entry.name.split('/').pop()),
    averageFps: +(1000 / meanFrame).toFixed(1),
    p95FrameMs: +p95Frame.toFixed(1)
  }));
  await context.close();
}
await browser.close();
