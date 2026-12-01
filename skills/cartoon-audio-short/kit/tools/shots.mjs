// Export the story timeline for the sound and QA tools:  node shots.mjs [work/shots.json]
// -> { fps, total, shots: [{id, a, b, light}], xfade: [[a, b]...], planned: [[a, b]...] (flash frames + cuts inside shots) }
// One Playwright page (the same page render.mjs uses), no rendering. Ported idea: bridge_shots.py (mromidev/claude-animated-shorts, MIT).
import { chromium } from 'playwright'; import http from 'http'; import fs from 'fs'; import path from 'path';
const out = process.argv[2] || 'work/shots.json';
const root = process.env.WEB || path.resolve('web');
const srv = http.createServer((q, s) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(p)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': p.endsWith('.js') ? 'text/javascript' : 'text/html' }); fs.createReadStream(p).pipe(s); }).listen(0);
await new Promise((r) => srv.on('listening', r));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
pg.on('pageerror', (e) => console.log('ERR', e.message));
await pg.goto(`http://localhost:${srv.address().port}/index.html`);
await pg.waitForFunction(() => window.ready || window.err, null, { timeout: 180000 });
const T = await pg.evaluate(() => {
  const S = window.STORY, total = S.TOTAL, fps = S.FPS || 30;
  const shots = S.SHOTS.map((s) => ({ id: s.id, a: s.a, b: s.b, light: s.light }));
  const xfade = [], planned = []; let xa = null, fa = null, prevCam = null;
  for (let f = 0; f <= total; f++) {
    const L = f < total && S.layersAt ? S.layersAt(f) : null, inX = !!(L && L.length > 1);
    if (inX && xa === null) xa = f; if (!inX && xa !== null) { xfade.push([xa, f - 1]); xa = null; }
    let fl = 0; try { fl = f < total ? (S.camAt(f).flash || 0) : 0; } catch (e) {}
    if (fl > 0 && fa === null) fa = f; if (!(fl > 0) && fa !== null) { planned.push([fa, f - 1]); fa = null; }
    // cuts inside a shot: the camera jumps more than 1 m (or 8 deg fov) in one frame
    try { const c = f < total ? S.camAt(f) : null; if (c && prevCam && S.shotAt(f) === S.shotAt(f - 1)) { const d = Math.hypot(...c.pos.map((v, i) => v - prevCam.pos[i])); if (d > 1 || Math.abs(c.fov - prevCam.fov) > 8) planned.push([f, f]); } prevCam = c; } catch (e) {}
  }
  return { fps, total, shots, xfade, planned };
});
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(T, null, 1));
console.log(`${out}: ${T.shots.length} shots, ${T.total} frames, xfades ${JSON.stringify(T.xfade)}, planned ${T.planned.length}`);
await b.close(); srv.close();
