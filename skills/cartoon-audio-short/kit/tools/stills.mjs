// Look-check stills + a labelled contact sheet in ONE Playwright page (Thai-safe labels: Chromium draws the text).
//   ANGLE=d3d11 node stills.mjs <outdir> [auto | "f1,f2,..."] [cols=6]      -> <outdir>/fNNNN.jpg + <outdir>/sheet.jpg
// auto = the middle frame of every shot, plus the first frame of each shot after a crossfade / cut (transitions).
// Labels: frame number, shot id, light preset, seconds. Adapted from scripts/bridge-stills.mjs (mromidev/claude-animated-shorts,
// MIT) to our render.mjs page (no Remotion bundle). HASH='#off=bloom' etc. works as in render.mjs.
import { chromium } from 'playwright'; import http from 'http'; import fs from 'fs'; import path from 'path';
const [,, outdir = 'stills/auto', spec = 'auto', cols = '6'] = process.argv;
fs.mkdirSync(outdir, { recursive: true });
const root = process.env.WEB || path.resolve('web'), od = path.resolve(outdir);
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const p = u.startsWith('/__stills/') ? path.join(od, u.slice(10)) : path.join(root, u);
  if (!fs.existsSync(p)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': p.endsWith('.js') ? 'text/javascript' : p.endsWith('.jpg') ? 'image/jpeg' : 'text/html' }); fs.createReadStream(p).pipe(s);
}).listen(0);
await new Promise((r) => srv.on('listening', r));
const port = srv.address().port;
const b = await chromium.launch({ args: [`--use-angle=${process.env.ANGLE || 'swiftshader'}`, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(process.env.ANGLE === 'd3d11' ? ['--enable-gpu', '--use-gl=angle'] : [])] });
let pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
pg.on('pageerror', (e) => console.log('ERR', e.message));
await pg.goto(`http://localhost:${port}/index.html${process.env.HASH || ''}`);
await pg.waitForFunction(() => window.ready || window.err, null, { timeout: 180000 });
const info = await pg.evaluate((spec) => {
  const S = window.STORY, fps = S.FPS || 30; let frames;
  if (spec === 'auto') { frames = []; S.SHOTS.forEach((s, i) => { if (i) frames.push(s.a + 2); frames.push(Math.round((s.a + s.b) / 2)); }); }
  else frames = spec.split(',').map(Number);
  return frames.map((f) => { const s = S.shotAt(f); return { f, id: s.id, light: s.light, t: (f / fps).toFixed(2) }; });
}, spec);
const t0 = Date.now();
for (const it of info) {
  const d = await pg.evaluate((f) => { window.renderFrame(f); return document.getElementById('c').toDataURL('image/jpeg', 0.92); }, it.f);
  fs.writeFileSync(path.join(od, `f${String(it.f).padStart(4, '0')}.jpg`), Buffer.from(d.split(',')[1], 'base64'));
}
console.log(`${info.length} stills, ${((Date.now() - t0) / info.length / 1000).toFixed(2)} s/frame`);
await pg.close();
const C = +cols, w = 270, h = 480, rows = Math.ceil(info.length / C);
const cells = info.map((it) => `<div class=c><img src="/__stills/f${String(it.f).padStart(4, '0')}.jpg"><b>f${it.f} · ${it.id} · ${it.light} · ${it.t}s</b></div>`).join('');
const html = `<!doctype html><meta charset=utf-8><style>body{margin:0;background:#111;font:600 15px "Leelawadee UI",Tahoma,sans-serif}
 .g{display:grid;grid-template-columns:repeat(${C},${w}px);gap:4px;padding:4px}.c{position:relative;width:${w}px;height:${h + 22}px}
 img{width:${w}px;height:${h}px;display:block}b{color:#ffe49a;display:block;padding:2px 4px;white-space:nowrap;overflow:hidden}</style>
 <div class=g>${cells}</div><script>Promise.all([...document.images].map(i=>i.decode().catch(()=>0))).then(()=>window.done=1)</script>`;
fs.writeFileSync(path.join(od, 'sheet.html'), html);
pg = await b.newPage({ viewport: { width: C * (w + 4) + 4, height: rows * (h + 26) + 8 } });
await pg.goto(`http://localhost:${port}/__stills/sheet.html`); await pg.waitForFunction(() => window.done, null, { timeout: 30000 });
await pg.screenshot({ path: path.join(od, 'sheet.jpg'), type: 'jpeg', quality: 86, fullPage: true });
console.log(path.join(outdir, 'sheet.jpg'));
await b.close(); srv.close();
