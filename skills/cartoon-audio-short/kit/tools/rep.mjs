// exact-string patcher:  node work/rep.mjs <file> <patchfile>
// patchfile blocks:
//   @@@OLD\n<text>\n@@@NEW\n<text>\n@@@END            OLD must occur exactly once ("@@@OLDALL" = replace every occurrence)
//   @@@FROM\n<start>\n@@@TO\n<end>\n@@@NEW\n<text>\n@@@END   replaces the span start..end (both included; each marker unique)
import fs from 'fs';
const [,, file, patch] = process.argv;
let s = fs.readFileSync(file, 'utf8'); const crlf = s.includes('\r\n'); if (crlf) s = s.replace(/\r\n/g, '\n');
const p = fs.readFileSync(patch, 'utf8').replace(/\r\n/g, '\n');
const re = /@@@(OLDALL|OLD|FROM)\n([\s\S]*?)\n(?:@@@TO\n([\s\S]*?)\n)?@@@NEW\n([\s\S]*?)\n@@@END/g; let m, n = 0, bad = 0;
const count = (t) => s.split(t).length - 1, fail = (why, t) => { console.log(`FAIL ${why}: ${t.slice(0, 100).replace(/\n/g, '\\n')}`); bad++; };
while ((m = re.exec(p))) {
  const [, kind, a, to, b] = m;
  if (kind === 'FROM') {
    if (count(a) !== 1) { fail(`start x${count(a)}`, a); continue; } if (count(to) < 1) { fail('end x0', to); continue; }
    const i = s.indexOf(a), j = s.indexOf(to, i + a.length); if (j < 0) { fail('end before start', to); continue; }
    s = s.slice(0, i) + b + s.slice(j + to.length); n++; continue;
  }
  const c = count(a);
  if (c === 0 || (c > 1 && kind !== 'OLDALL')) { fail(`x${c}`, a); continue; }
  s = kind === 'OLDALL' ? s.split(a).join(b) : s.replace(a, () => b); n++;
}
if (bad) { console.log(`${bad} block(s) failed, file NOT written`); process.exit(1); }
fs.writeFileSync(file, crlf ? s.replace(/\n/g, '\r\n') : s); console.log(`${file}: ${n} block(s) applied`);
