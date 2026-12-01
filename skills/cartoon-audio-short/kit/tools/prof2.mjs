// per-pass profile: node prof2.mjs "<a-b>" [hash]   (adds on=prof; env WEB, ANGLE) -> mean ms per pass
import { chromium } from 'playwright'; import http from 'http'; import fs from 'fs'; import path from 'path';
const [,, spec, hash = ''] = process.argv; const [a, b] = spec.split('-').map(Number);
const root = process.env.WEB || path.resolve('web');
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]), p = path.join(root, u); if (!fs.existsSync(p)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': p.endsWith('.js') || p.endsWith('.mjs') ? 'text/javascript' : 'text/html' }); fs.createReadStream(p).pipe(s); }).listen(0);
await new Promise((r) => srv.on('listening', r));
const br = await chromium.launch({ args: [`--use-angle=${process.env.ANGLE || 'd3d11'}`, '--ignore-gpu-blocklist', '--enable-gpu', '--use-gl=angle'] });
const pg = await br.newPage({ viewport: { width: 1080, height: 1920 } }); pg.on('pageerror', (e) => console.log('ERR', e.message));
await pg.goto(`http://localhost:${srv.address().port}/index.html${hash ? hash + '&on=prof' : '#on=prof'}`); await pg.waitForFunction(() => window.ready || window.err, null, { timeout: 180000 });
const r = await pg.evaluate(([a, b]) => { window.renderFrame(a); window.__prof = {}; window.__profN = 0; for (let f = a; f <= b; f++) window.renderFrame(f); return [window.__prof, window.__profN]; }, [a, b]);
let tot = 0; for (const [k, v] of Object.entries(r[0])) { console.log(`${k.padEnd(22)} ${(v / r[1]).toFixed(0).padStart(5)} ms`); tot += v / r[1]; }
console.log(`${'total'.padEnd(22)} ${tot.toFixed(0).padStart(5)} ms   (${hash || 'default'}, frames ${a}-${b})`);
await br.close(); srv.close();
