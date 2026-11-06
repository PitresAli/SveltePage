import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';
let server, browser, base;
before(async () => { server = await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0}}); await server.listen(); base=`http://127.0.0.1:${server.httpServer.address().port}`; browser=await chromium.launch({headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}); });
after(async()=>{await browser?.close(); await server?.close();});
test('keyboard visitor opens a chosen photo, navigates, closes and returns to their place', {timeout:60000}, async()=>{
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 try {
  await page.goto(`${base}/pictures`); await page.locator('.navigation-loader').waitFor({state:'detached',timeout:25000});
  const trigger=page.getByRole('button',{name:'View Cyberpunk Night'}); await trigger.focus(); await trigger.press('Enter');
  const dialog=page.getByRole('dialog',{name:'Cyberpunk Night'}); await dialog.waitFor({state:'visible'});
  assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('role')), 'dialog');
  await page.keyboard.press('ArrowRight'); await page.getByRole('dialog',{name:'Vivid Parrot'}).waitFor();
  await page.keyboard.press('Tab'); assert.equal(await page.evaluate(()=>!!document.activeElement?.closest('[role="dialog"]')),true);
  await page.keyboard.press('Escape'); await dialog.waitFor({state:'detached'}); assert.equal(await trigger.evaluate(el=>el===document.activeElement),true);
 } finally {await page.close();}
});
