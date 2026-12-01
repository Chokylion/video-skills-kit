import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

/**
 * Headless Edge QA. PLAN="add:3,shot:a,adv:5,shot:b" — add N lots, advance
 * the sim N seconds (fixed steps), screenshot. Prints lot states + errors.
 */
const OUT = process.env.OUT || 'qa/shots';
const W = +(process.env.W || 1920);
const H = +(process.env.H || 1080);
const PAGE = pathToFileURL(resolve(process.env.PAGE || 'mh-diorama.html')).href;
const plan = (process.env.PLAN || 'shot:a').split(',').map((s) => s.split(':'));
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=d3d11', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(m.type() + ': ' + m.text()));
await page.goto(PAGE, { waitUntil: 'load' });
await page.waitForFunction(() => window.__dioramaReady === true, null, { timeout: 60000 }).catch((e) => errors.push(String(e)));
await page.evaluate(() => window.__sim.pause(true));
for (const [op, arg] of plan) {
  if (op === 'add') await page.evaluate((n) => { for (let i = 0; i < n; i++) window.__sim.add(i % 2 ? 'CSP' : 'STD'); }, +arg);
  if (op === 'adv') await page.evaluate((s) => window.__sim.advance(s), +arg);
  if (op === 'click') await page.evaluate((s) => document.querySelector(s).click(), arg);
  if (op === 'crop') {
    const [n, box] = arg.split('@');
    const [x, y, w, h] = box.split('_').map(Number);
    await page.screenshot({ path: `${OUT}/${n}.png`, clip: { x, y, width: w, height: h } });
  }
  if (op === 'shot') {
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${OUT}/${arg}.png` });
    const info = await page.evaluate(() => {
      const s = window.__sim.sim;
      const r = window.__diorama.renderer.info.render;
      return {
        t: s.time.toFixed(1), calls: r.calls,
        lots: s.lots.map((l) => `${l.name}:${l.state}:${Math.floor(s.progress(l) * 100)}%`).join(' '),
        actors: s.actors.map((a) => `${a.name}=${a.label}`).join(' | '),
      };
    });
    console.log(`[${arg}] t=${info.t} calls=${info.calls}\n  lots: ${info.lots}\n  crew: ${info.actors}`);
  }
}
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no page errors');
await browser.close();
