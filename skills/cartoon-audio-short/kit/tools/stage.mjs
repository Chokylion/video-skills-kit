// usage: node stage.mjs [outdir = stills/stage] [shots = "all" | "id,id"]
//   The stage check (run it BEFORE rendering frames, and again after any change to a camera or a set).
//   For every shot it writes <outdir>/<n>_<id>.jpg: the plan of the set (north up) with the actors, the camera path and what
//   the lens covers, and the first / middle / last frame with every pixel that shows NOTHING (sky, void) in magenta.
//   It prints one line per sampled frame:  nothing % (limit 45), open width % (limit 25 = a quarter of the picture's
//   width has no set at all behind the subject), sky % (information: aim for 10-25 outdoors) and ends % (limit 4 = the
//   ground stops inside the picture, orange on the sheet).  A flagged shot fails unless its SHOTS entry says why it is
//   open on purpose: { id: 'reveal', ..., open: 'the sky is the subject' }.  Exit code 2 = at least one shot failed.
//   env: ANGLE=d3d11, WEB=<dir>, HASH (as render.mjs). Results also go to work/stage.json.
import { chromium } from 'playwright'; import http from 'http'; import fs from 'fs'; import path from 'path';
const [,, outdir = 'stills/stage', only = 'all'] = process.argv;
fs.mkdirSync(outdir, { recursive: true });
const root = process.env.WEB || path.resolve('web');
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]), p = path.join(root, u); if (!fs.existsSync(p)) { if (!u.endsWith('/world.js')) console.log('404', u); s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': p.endsWith('.js') || p.endsWith('.mjs') ? 'text/javascript' : 'text/html' }); fs.createReadStream(p).pipe(s); }).listen(0);
await new Promise(r => srv.on('listening', r));
const b = await chromium.launch({ args: [`--use-angle=${process.env.ANGLE || 'swiftshader'}`, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(process.env.ANGLE === 'd3d11' ? ['--enable-gpu', '--use-gl=angle'] : [])] });
const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
pg.on('console', m => { const t = m.text(); if (!t.includes('status of 404') && !t.startsWith('THREE.WebGLProgram: Program Info Log')) console.log('PAGE', t); }); pg.on('pageerror', e => console.log('ERR', e.message));
await pg.goto(`http://localhost:${srv.address().port}/index.html${process.env.HASH || ''}`);
await pg.waitForFunction(() => window.ready || window.err, null, { timeout: 180000 });
if (await pg.evaluate(() => window.err)) { console.log('page error'); process.exit(1); }
if (!(await pg.evaluate(() => !!window.stageSheet))) { console.log('this project has an engine without the stage tools: copy kit/engine/main.js into web/'); process.exit(1); }
const shots = await pg.evaluate(() => window.STORY.SHOTS.map((s) => s.id));
const want = only === 'all' ? null : new Set(only.split(','));
const all = []; let bad = 0;
console.log('shot            frame  nothing%  open%  sky%  ends%  ground%  set%  card%');
for (let i = 0; i < shots.length; i++) {
  if (want && !want.has(shots[i])) continue;
  const r = await pg.evaluate((i) => window.stageSheet(i), i);
  const file = path.join(outdir, `${String(i).padStart(2, '0')}_${r.id}.jpg`);
  fs.writeFileSync(file, Buffer.from(r.url.split(',')[1], 'base64')); delete r.url; r.sheet = file; all.push(r);
  const flag = r.rows.some((x) => x.flag), fail = flag && !r.open; if (fail) bad++;
  for (const x of r.rows) console.log(`${r.id.padEnd(15)} ${String(x.f).padStart(5)} ${String(x.nothing).padStart(8)} ${String(x.open).padStart(6)} ${String(x.sky).padStart(5)} ${String(x.hole).padStart(6)} ${String(x.ground).padStart(8)} ${String(x.set).padStart(5)} ${String(x.card).padStart(6)}  ${x.flag ? (r.open ? 'open on purpose' : 'BLANK') : 'ok'}`);
  if (fail) console.log(`  -> FAIL ${r.id}: the lens looks where the set has nothing. Look at ${file}, then close that side of the set (buildings, a wall, a skyline, trees) or move the camera.`);
  else if (flag) console.log(`  -> ${r.id} is open on purpose: "${r.open}"`);
}
fs.mkdirSync('work', { recursive: true }); fs.writeFileSync('work/stage.json', JSON.stringify(all, null, 1));
console.log(bad ? `STAGE CHECK FAILED: ${bad} shot(s) with a blank background. Fix the set, run this again, then render.` : `stage check passed (${all.length} shots). Sheets in ${outdir}: look at each one before rendering.`);
await b.close(); srv.close(); process.exit(bad ? 2 : 0);
