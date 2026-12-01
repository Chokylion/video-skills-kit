// frame-time profile: node prof.mjs "<frames a-b>" [hash1] [hash2] ...   (env WEB, ANGLE). Per hash: mean ms of renderFrame (GPU
// work, forced to finish with a 1-pixel read) and of the JPEG encode, measured in ONE page load each, runs interleaved twice.
import { chromium } from 'playwright'; import http from 'http'; import fs from 'fs'; import path from 'path';
const [,, spec, ...hashes] = process.argv; const [a, b] = spec.split('-').map(Number); if (!hashes.length) hashes.push('');
const root = process.env.WEB || path.resolve('web');
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]), p = path.join(root, u); if (!fs.existsSync(p)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': p.endsWith('.js') || p.endsWith('.mjs') ? 'text/javascript' : 'text/html' }); fs.createReadStream(p).pipe(s); }).listen(0);
await new Promise((r) => srv.on('listening', r));
const br = await chromium.launch({ args: [`--use-angle=${process.env.ANGLE || 'd3d11'}`, '--ignore-gpu-blocklist', '--enable-gpu', '--use-gl=angle'] });
const res = {};
for (let rep = 0; rep < 2; rep++) for (const h of hashes) {
  const pg = await br.newPage({ viewport: { width: 1080, height: 1920 } }); pg.on('pageerror', (e) => console.log('ERR', e.message));
  await pg.goto(`http://localhost:${srv.address().port}/index.html${h}`); await pg.waitForFunction(() => window.ready || window.err, null, { timeout: 180000 });
  const r = await pg.evaluate(([a, b]) => { const c = document.getElementById('c'), gl = c.getContext('webgl2'), px = new Uint8Array(4); let tr = 0, te = 0, n = 0;
    window.renderFrame(a); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);                                  // warm-up (shader compiles, card draws)
    for (let f = a; f <= b; f++) { const t0 = performance.now(); window.renderFrame(f); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const t1 = performance.now(); c.toDataURL('image/jpeg', 1.0); te += performance.now() - t1; tr += t1 - t0; n++; }
    return [tr / n, te / n]; }, [a, b]);
  (res[h] = res[h] || []).push(r); await pg.close();
}
for (const h of hashes) { const m = res[h]; console.log(`${(h || '(default)').padEnd(34)} render ${m.map((x) => x[0].toFixed(0)).join(' / ')} ms   jpeg ${m.map((x) => x[1].toFixed(0)).join(' / ')} ms`); }
await br.close(); srv.close();
