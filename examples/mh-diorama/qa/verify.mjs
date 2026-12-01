import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
/**
 * Invariants over a long run: per-lot % never decreases, every lot finishes,
 * no actor stands inside a prop footprint, no page errors.
 */
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=d3d11'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(pathToFileURL(resolve('mh-diorama.html')).href);
await page.waitForFunction(() => window.__dioramaReady === true);
const res = await page.evaluate(() => {
  const S = window.__sim;
  S.pause(true);
  const sim = S.sim;
  const rects = [
    [-9.6, -6.6, -7.3, -2.6], [-9.45, -1.75, -8.45, 0.15], [-9.45, 1.0, -8.65, 4.6], [-5.7, -2.35, -4.3, -0.85], [-5.55, -0.45, -4.45, 0.05],
    [-1.9, 0.75, 2.9, 1.55], [3.5, 0.75, 4.9, 1.55], [6.3, 2.3, 8.9, 3.3], ...[-3.3, -1.05, 1.2, 3.45, 5.7, 7.95].map((x) => [x - 0.75, -5.7, x + 0.75, -4.45]),
  ];
  const fails = [];
  const last = new Map();
  for (let i = 0; i < 16; i++) S.add(i % 3 ? 'STD' : 'CSP');
  let t = 0;
  for (; t < 600; t += 1 / 30) {
    sim.update(1 / 30);
    if (Math.round(t * 30) % 15 === 0) {
      for (const l of sim.lots) {
        const p = sim.progress(l);
        if (p + 1e-9 < (last.get(l) ?? 0)) fails.push(`${l.name} went back ${last.get(l).toFixed(3)} -> ${p.toFixed(3)} (${l.state})`);
        last.set(l, p);
      }
      for (const a of sim.actors)
        for (const [x0, z0, x1, z1] of rects)
          if (a.pos[0] > x0 + 0.05 && a.pos[0] < x1 - 0.05 && a.pos[1] > z0 + 0.05 && a.pos[1] < z1 - 0.05) fails.push(`${a.name} inside prop at ${a.pos.map((v) => v.toFixed(2))}`);
    }
    if (sim.lots.every((l) => l.state === 'done')) break;
  }
  const states = sim.lots.map((l) => l.state);
  return { t: t.toFixed(0), done: states.filter((s) => s === 'done').length, total: states.length, fails: [...new Set(fails)].slice(0, 10) };
});
console.log(res);
console.log(errors.length ? 'ERRORS ' + errors.join('\n') : 'no page errors');
await browser.close();
