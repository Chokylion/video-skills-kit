import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
// Real-time check: click the real button, let the loop run, measure fps.
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=d3d11'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(pathToFileURL(resolve('mh-diorama.html')).href);
await page.waitForFunction(() => window.__dioramaReady === true);
const fps = await page.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else r(n / 2); }; requestAnimationFrame(f); }));
console.log('fps', fps);
await page.evaluate(() => { document.querySelector('[data-speed="4"]').click(); document.querySelector('#add').click(); });
await page.waitForTimeout(1500);
const a = await page.evaluate(() => window.__sim.sim.actors.map((x) => x.name + '=' + x.label).join(' | '));
console.log('after click:', a);
await page.screenshot({ path: 'qa/shots/live.png' });
console.log(errors.length ? errors.join('\n') : 'no page errors');
await browser.close();
