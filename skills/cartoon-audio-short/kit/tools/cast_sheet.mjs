// cast / expression sheet: node cast_sheet.mjs <spec.json> <out.png>   (spec format: see web/cast_sheet.html; env WEB=<dir>)
import { chromium } from 'playwright'; import http from 'http'; import fs from 'fs'; import path from 'path';
const spec = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), out = process.argv[3] || 'stills/cast_sheet.png';
const root = process.env.WEB || path.resolve('web');
const srv = http.createServer((q, s) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(p)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': p.endsWith('.js') ? 'text/javascript' : p.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); fs.createReadStream(p).pipe(s); }).listen(0);
await new Promise((r) => srv.on('listening', r));
const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1200, height: 800 } });
pg.on('pageerror', (e) => console.log('ERR', e.message)); pg.on('console', (m) => console.log('PAGE', m.text()));
await pg.goto(`http://localhost:${srv.address().port}/cast_sheet.html#${encodeURIComponent(JSON.stringify(spec))}`);
await pg.waitForFunction(() => window.done, null, { timeout: 60000 });
fs.mkdirSync(path.dirname(out), { recursive: true }); await (await pg.$('#c')).screenshot({ path: out }); await b.close(); srv.close(); console.log(out);
