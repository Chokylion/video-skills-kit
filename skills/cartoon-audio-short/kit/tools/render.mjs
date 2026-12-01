// usage: node render.mjs <outdir> <frames: "a-b" or "1,2,3"> [step] [quality]
//   env: ANGLE=d3d11 (Intel GPU, ~0.3-1 s/frame) | swiftshader (CPU, default); RESUME=1 skips frames already on disk;
//        WEB=<dir> (default ./web); HASH='#off=bloom,lens2' (feature switches, see main.js OFF);
//        MEM=1 prints the Playwright Chromium working set (all its processes) after the last frame.
import { chromium } from 'playwright'; import http from 'http'; import fs from 'fs'; import path from 'path'; import { execSync } from 'child_process';
const [,, outdir, spec, step = '1', qual = '1.0'] = process.argv;
const RES = +(((process.env.HASH || '').match(/[#&]res=(\d+)/) || [])[1] || 1080);   // output width (v4: HASH='#res=1440&rs=1.5')
fs.mkdirSync(outdir, { recursive: true });
let frames = [];
for (const part of spec.split(',')) { if (part.includes('-')) { const [a, b] = part.split('-').map(Number); for (let f = a; f <= b; f += +step) frames.push(f); } else frames.push(+part); }
const root = process.env.WEB || path.resolve('web');
// world.js is optional (engine v3 world plugin): its 404 is expected, every other 404 is reported
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]), p = path.join(root, u); if (!fs.existsSync(p)) { if (!u.endsWith('/world.js')) console.log('404', u); s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': p.endsWith('.js') || p.endsWith('.mjs') ? 'text/javascript' : 'text/html' }); fs.createReadStream(p).pipe(s); }).listen(0);
await new Promise(r => srv.on('listening', r));
const b = await chromium.launch({ args: [`--use-angle=${process.env.ANGLE||'swiftshader'}`, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(process.env.ANGLE==='d3d11'?['--enable-gpu','--use-gl=angle']:[])] });
const pg = await b.newPage({ viewport: { width: RES, height: Math.round(RES * 16 / 9) } });
pg.on('console', m => { const t = m.text(); if (!t.includes('status of 404') && !t.startsWith('THREE.WebGLProgram: Program Info Log')) console.log('PAGE', t); }); pg.on('pageerror', e => console.log('ERR', e.message));
const tb = Date.now();
await pg.goto(`http://localhost:${srv.address().port}/index.html${process.env.HASH||""}`);
await pg.waitForFunction(() => window.ready || window.err, null, { timeout: 180000 });
if (await pg.evaluate(() => window.err)) { console.log('page error'); process.exit(1); }
const t0 = Date.now(); let n = 0;
for (const f of frames) {
  if (process.env.RESUME && fs.existsSync(path.join(outdir, `f${String(f).padStart(4, '0')}.jpg`))) continue;
  const d = await pg.evaluate(([f, q]) => { if (/(^#|&)nd(&|$)/.test(window.location.hash)) window.DEBUG_ND=1; if (/(^#|&)e(&|$)/.test(window.location.hash)) window.DEBUG_E=1; window.renderFrame(f); return document.getElementById('c').toDataURL('image/jpeg', q); }, [f, +qual]);
  fs.writeFileSync(path.join(outdir, `f${String(f).padStart(4, '0')}.jpg`), Buffer.from(d.split(',')[1], 'base64')); n++;
}
console.log(`done ${n} of ${frames.length} frames, ${n ? ((Date.now() - t0) / n / 1000).toFixed(2) : '-'} s/frame (page boot ${((t0 - tb) / 1000).toFixed(1)} s)`);
if (process.env.MEM) {
  try {
    const ws = execSync(`powershell -NoProfile -Command "(Get-Process | Where-Object { $_.Path -like '*ms-playwright*' } | Measure-Object WorkingSet64 -Sum).Sum"`, { encoding: 'utf8' }).trim();
    const heap = await pg.evaluate(() => (performance.memory ? performance.memory.usedJSHeapSize : 0));
    const dc = await pg.evaluate(() => [window.__calls, window.__tris, window.__redraws]);
    console.log(`MEM chromium working set ${(+ws / 2 ** 20).toFixed(0)} MB, JS heap ${(heap / 2 ** 20).toFixed(0)} MB, colour pass ${dc[0]} draw calls / ${dc[1]} tris (last frame), ${dc[2] ?? '-'} card redraws in ${n} frames`);
  } catch (e) { console.log('MEM n/a', e.message); }
}
await b.close(); srv.close();
