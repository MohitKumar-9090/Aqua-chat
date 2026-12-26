import { chromium, firefox } from 'playwright';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { releasesPage, downloadUrl } from '../client/src/config/download.js';

// Only browser layout and behavior are under test. Never use live auth or a live APK.
Object.assign(process.env, {
  VITE_FIREBASE_PROJECT_ID:'demo-aqua', VITE_FIREBASE_API_KEY:'demo-only',
  VITE_FIREBASE_AUTH_DOMAIN:'demo-aqua.firebaseapp.com', VITE_FIREBASE_APP_ID:'1:123:web:test'
});
process.chdir('client');
const server = await createServer({server:{host:'127.0.0.1',port:0}, logLevel:'error'});
await server.listen();
try {
  for (const engine of process.env.CI ? [chromium,firefox] : [chromium]) {
    const browser = await engine.launch({ headless:true, ...(!process.env.CI && { channel: 'chrome' }) });
    try {
      for (const [width,height] of [[360,740],[1280,800]]) {
        const page = await browser.newPage({viewport:{width,height}});
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        let available = false;
        await page.route('**/*', route => {
          const url = new URL(route.request().url());
          if (url.hostname === '127.0.0.1') return route.continue();
          if (url.hostname !== 'api.github.com') return route.abort();
          if (!available) return route.fulfill({status:404,json:{message:'No release'}});
          return route.fulfill({json:{ tag_name:'v1.2.0',assets:[{
            name:'AquaChat.apk', size:10485760, state:'uploaded',
            browser_download_url:releasesPage+'/download/v1.2.0/AquaChat.apk'
          }] }});
        });
        await page.goto(server.resolvedUrls.local[0],{waitUntil:'domcontentloaded',timeout:90000});
        page.setDefaultTimeout(60000);
        await page.getByRole('button',{name:'Download Aqua Chat App'}).click();
        const dialog = page.getByRole('dialog');
        await dialog.getByText('No stable Android download', {exact:false}).waitFor();
        assert.equal(await dialog.locator('a').count(),1);
        assert.equal(await dialog.locator('a').getAttribute('href'),releasesPage);
        available = true;
        await dialog.getByRole('button',{name:'Try again'}).click();
        await dialog.getByText('v1.2.0 · 10.0 MiB').waitFor();
        assert.equal(await dialog.getByText('Download AquaChat.apk').getAttribute('href'), downloadUrl);
        assert.equal(await dialog.locator('svg title').count(),1);
        assert.ok(await dialog.evaluate(d => d.scrollWidth <= d.clientWidth));
        await page.keyboard.press('Escape');
        await dialog.waitFor({state:'detached'});
        await page.getByRole('button',{name:'Forgot password?'}).click();
        await page.getByRole('button',{name:/send reset/i}).waitFor();
        assert.deepEqual(errors,[]);
        console.log(engine.name(), width, 'login, recovery, fallback, QR and release link passed');
        await page.close();
      }
    } finally { await browser.close(); }
  }
} finally { await server.close(); }
