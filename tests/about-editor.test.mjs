import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';
let server, browser, base;
before(async () => {
 server = await createServer({logLevel:'error', server:{host:'127.0.0.1',port:0}}); await server.listen();
 base = `http://127.0.0.1:${server.httpServer.address().port}`;
 browser = await chromium.launch({headless:true});
});
after(async()=>{await browser?.close(); await server?.close();});
test('narrow mobile editor controls fit and can be minimized and reopened', {timeout:60000}, async()=>{
 const context=await browser.newContext({viewport:{width:320,height:700},isMobile:true,hasTouch:true});
 const page=await context.newPage();
 // The cloud shader is exceptionally expensive in headless software rendering.
 // Exercise the editor controls with a deliberately unavailable WebGL2 context;
 // rendering itself is outside this test's scope.
 await page.addInitScript(() => {
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function(type, ...args) {
   return type === 'webgl2' ? null : original.call(this, type, ...args);
  };
 });
 try {
  await page.goto(`${base}/about/edit`); await page.locator('.gui-panel').waitFor();
  const bounds=await page.locator('.gui-panel').boundingBox();
  assert.ok(bounds.x >= 0 && bounds.x+bounds.width <= 320, `panel extends outside viewport: ${JSON.stringify(bounds)}`);
  const close=page.getByRole('button',{name:'Minimize cloud controls'});
  const closeBounds=await close.boundingBox(); assert.ok(closeBounds.width>=44 && closeBounds.height>=44);
  await close.tap();
  const reopen=page.getByRole('button',{name:'Open cloud controls'}); await reopen.tap();
  assert.equal(await page.locator('.gui-panel').isVisible(),true);
 } finally {await context.close();}
});

