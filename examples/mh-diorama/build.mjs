import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const minify = process.argv.includes('--minify');
await mkdir('dist', { recursive: true });

await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  target: ['es2020'],
  outfile: 'dist/app.js',
  minify,
  sourcemap: minify ? false : 'inline',
  legalComments: 'none',
  logLevel: 'info',
});

const js = await readFile('dist/app.js', 'utf8');
const safeJs = js.replace(/<\/script/gi, '<\\/script');

const css = `
  :root {
    color-scheme: light;
    --ink: #1b1f24; --soft: #6b7682; --faint: #97a4af; --line: #e3e8ec; --card: #ffffff; --bg: #eef2f5;
    --blue: #1f62b0; --blue-soft: #e4eef9; --amber: #f0a030; --green: #3fb36b;
    --panel-w: 420px; --head-h: 76px;
  }
  * { box-sizing: border-box; }
  html, body { width: 100%; height: 100%; margin: 0; overflow: hidden; background: var(--bg); }
  body { font-family: "Leelawadee UI", "Noto Sans Thai", "Sukhumvit Set", Tahoma, system-ui, sans-serif; color: var(--ink); -webkit-font-smoothing: antialiased; }
  button { font: inherit; color: inherit; }

  /* ---- header */
  #head { position: fixed; inset: 0 0 auto 0; height: var(--head-h); display: flex; align-items: center; gap: 18px; padding: 0 22px; background: var(--card); border-bottom: 1px solid var(--line); z-index: 5; }
  .logo { width: 44px; height: 44px; border-radius: 12px; background: var(--blue); color: #fff; display: grid; place-items: center; font-weight: 800; font-size: 15px; letter-spacing: .04em; box-shadow: inset 0 -3px 0 rgba(0,0,0,.18); }
  .title b { display: block; font-size: 19px; font-weight: 800; letter-spacing: .01em; }
  .title small { display: block; font-size: 12.5px; color: var(--soft); margin-top: 2px; }
  .badge { margin-left: 6px; font-size: 12px; font-weight: 700; color: #8a5a10; background: #fdf0d8; border: 1px solid #f4d49a; padding: 5px 11px; border-radius: 999px; white-space: nowrap; }
  .spacer { flex: 1; }
  .ctl { display: flex; align-items: center; gap: 10px; }
  .seg { display: flex; background: var(--bg); border-radius: 10px; padding: 3px; gap: 2px; }
  .seg button { border: 0; background: transparent; padding: 7px 12px; border-radius: 8px; font-size: 13px; font-weight: 600; color: var(--soft); cursor: pointer; transition: background .15s, color .15s; }
  .seg button.on { background: var(--card); color: var(--ink); box-shadow: 0 1px 2px rgba(20,30,40,.12); }
  .seg button:hover:not(.on) { color: var(--ink); }
  .icon-btn { width: 38px; height: 38px; border-radius: 10px; border: 1px solid var(--line); background: var(--card); cursor: pointer; display: grid; place-items: center; position: relative; transition: background .15s; }
  .icon-btn:hover { background: var(--bg); }
  #play::before, #play::after { content: ""; position: absolute; top: 12px; width: 4px; height: 14px; background: var(--ink); border-radius: 1px; }
  #play::before { left: 13px; } #play::after { left: 20px; }
  #play.paused::before { left: 15px; width: 0; height: 0; background: none; border-style: solid; border-width: 7px 0 7px 12px; border-color: transparent transparent transparent var(--ink); top: 11px; border-radius: 0; }
  #play.paused::after { display: none; }
  #reset svg { width: 18px; height: 18px; }
  #add { border: 0; background: var(--blue); color: #fff; font-weight: 800; font-size: 15px; padding: 0 20px; height: 44px; border-radius: 12px; cursor: pointer; box-shadow: 0 2px 0 #144a87, 0 6px 16px rgba(31,98,176,.28); transition: transform .08s, box-shadow .08s, background .15s; display: flex; align-items: center; gap: 8px; }
  #add:hover { background: #2a70c2; }
  #add:active { transform: translateY(2px); box-shadow: 0 0 0 #144a87, 0 3px 8px rgba(31,98,176,.28); }
  #add .plus { font-size: 20px; line-height: 1; margin-top: -2px; }
  #add.shake { animation: shake .35s; background: #b8483a; }
  @keyframes shake { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
  .lbl { font-size: 11.5px; color: var(--faint); font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }

  /* ---- stage */
  #stagewrap { position: fixed; top: calc(var(--head-h) + 16px); left: 16px; right: calc(var(--panel-w) + 32px); bottom: 16px; background: #fff; border-radius: 18px; border: 1px solid var(--line); overflow: hidden; box-shadow: 0 1px 2px rgba(20,30,40,.05); }
  #stage { position: absolute; inset: 0; width: 100%; height: 100%; display: block; image-rendering: pixelated; image-rendering: crisp-edges; outline: none; }
  #tags { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
  .lot-tag { position: absolute; left: 0; top: 0; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: var(--lot); color: #fff; font-size: 11px; font-weight: 800; display: grid; place-items: center; box-shadow: 0 0 0 1.5px #fff, 0 2px 4px rgba(20,30,40,.25); will-change: transform; }
  .lot-tag { transition: scale .15s; }
  .lot-tag.hl { scale: 1.6; z-index: 5; box-shadow: 0 0 0 2px #fff, 0 0 0 5px var(--lot), 0 4px 10px rgba(20,30,40,.35); }
  .lot-card { cursor: default; }
  .lot-card:hover { border-color: var(--lot); box-shadow: 0 0 0 1px var(--lot); }
  #bubbles { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
  .bubble { position: absolute; left: 0; top: 0; display: flex; align-items: center; gap: 7px; padding: 6px 11px 6px 9px; background: #fff; border-radius: 10px; font-size: 13px; font-weight: 700; white-space: nowrap; box-shadow: 0 0 0 2px var(--who), 0 4px 10px rgba(20,30,40,.18); will-change: transform; }
  .bubble::after { content: ""; position: absolute; left: 50%; bottom: -7px; width: 10px; height: 10px; background: #fff; transform: translateX(-50%) rotate(45deg); box-shadow: 2px 2px 0 0 var(--who); }
  .bubble::before { content: ""; position: absolute; left: 50%; top: 100%; width: 2px; height: var(--lift, 0px); margin-left: -1px; background: var(--who); opacity: 0; }
  .bubble.lifted::before { opacity: .85; }
  .bubble i { width: 10px; height: 10px; border-radius: 3px; background: var(--who); flex: none; }
  .bubble span { position: relative; z-index: 1; }
  .bubble.idle { color: var(--faint); font-weight: 600; }
  .bubble.pop span { animation: pop .3s ease-out; }
  @keyframes pop { from { opacity: 0; transform: translateY(3px); } to { opacity: 1; transform: none; } }
  #hint { position: absolute; left: 18px; top: 16px; font-size: 13px; font-weight: 700; background: var(--ink); color: #fff; padding: 7px 12px; border-radius: 9px; opacity: 0; transform: translateY(-4px); transition: opacity .2s, transform .2s; pointer-events: none; }
  #hint.show { opacity: 1; transform: none; }
  #legend { position: absolute; left: 16px; bottom: 14px; display: flex; gap: 14px; flex-wrap: wrap; font-size: 12px; color: var(--soft); background: rgba(255,255,255,.92); padding: 8px 12px; border-radius: 10px; border: 1px solid var(--line); }
  #legend span { display: flex; align-items: center; gap: 6px; }
  #legend i { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }

  /* ---- panel */
  #panel { position: fixed; top: calc(var(--head-h) + 16px); right: 16px; bottom: 16px; width: var(--panel-w); display: flex; flex-direction: column; gap: 12px; }
  .box { background: var(--card); border: 1px solid var(--line); border-radius: 18px; padding: 14px 16px; }
  .sums { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .sum { background: var(--bg); border-radius: 12px; padding: 10px 12px; }
  .sum b { display: block; font-size: 26px; font-weight: 800; line-height: 1.1; font-variant-numeric: tabular-nums; }
  .sum small { font-size: 12px; color: var(--soft); }
  .sum.wip b { color: var(--blue); } .sum.done b { color: var(--green); }
  .box h3 { margin: 0 0 10px; font-size: 13px; color: var(--soft); font-weight: 700; display: flex; justify-content: space-between; }
  .crew-row { display: grid; grid-template-columns: 82px 1fr auto; align-items: center; gap: 10px; padding: 7px 0; border-top: 1px solid var(--line); font-size: 13.5px; }
  .crew-row:first-of-type { border-top: 0; }
  .crew-row b { display: flex; align-items: center; gap: 7px; font-weight: 800; }
  .crew-row b::before { content: ""; width: 12px; height: 12px; border-radius: 4px; background: var(--who); }
  .crew-row .act { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .crew-row .lot { font-size: 12px; color: var(--soft); background: var(--bg); padding: 2px 8px; border-radius: 999px; }
  .crew-row.idle .act { color: var(--faint); font-weight: 500; }
  #lotsbox { flex: 1; min-height: 0; display: flex; flex-direction: column; padding-bottom: 6px; }
  #lots { flex: 1; overflow-y: auto; margin: 0 -8px; padding: 0 8px 8px; display: flex; flex-direction: column; gap: 9px; scrollbar-width: thin; }
  #empty { margin: 28px 6px; text-align: center; color: var(--faint); font-size: 14px; line-height: 1.6; }
  #empty b { color: var(--blue); }
  .lot-card { border: 1px solid var(--line); border-radius: 14px; padding: 11px 13px 10px; background: #fff; animation: cardIn .35s ease-out; transition: opacity .3s; }
  @keyframes cardIn { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
  .lot-card header { display: flex; align-items: center; gap: 8px; }
  .lot-card .chip { width: 14px; height: 14px; border-radius: 4px; background: var(--lot); box-shadow: inset 0 -2px 0 rgba(0,0,0,.18); }
  .lot-card header b { font-size: 15px; font-weight: 800; }
  .lot-card .type { font-style: normal; font-size: 11px; font-weight: 700; padding: 2px 7px; border-radius: 999px; background: var(--bg); color: var(--soft); }
  .lot-card .type.CSP { background: #f3ecfb; color: #6b4fb8; }
  .lot-card .pct { margin-left: auto; font-size: 17px; font-weight: 800; font-variant-numeric: tabular-nums; }
  .bar { height: 8px; background: var(--bg); border-radius: 99px; margin: 8px 0 7px; overflow: hidden; }
  .fill { height: 100%; width: 0; background: var(--lot); border-radius: 99px; transition: width .25s linear; }
  .meta { display: flex; justify-content: space-between; gap: 8px; font-size: 12.5px; }
  .meta .step { font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .meta .who { color: var(--soft); white-space: nowrap; }
  .trail { list-style: none; margin: 8px 0 0; padding: 0; display: grid; grid-template-columns: repeat(11, 1fr); gap: 3px; }
  .trail li { height: 4px; border-radius: 2px; background: var(--line); }
  .trail li.on { background: var(--lot); opacity: .55; }
  .trail li.now { background: var(--lot); animation: blink 1s ease-in-out infinite; }
  @keyframes blink { 50% { opacity: .35; } }
  .lot-card.done { opacity: .55; }
  .lot-card.done .pct { color: var(--green); }
  @media (max-width: 1280px) { :root { --panel-w: 340px; } .badge { display: none; } }
`;

const RESET_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#1b1f24" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>';

function page(scriptTag) {
  return `<!doctype html>
<html lang="th">
<head>
<meta charset="utf-8" />
<link rel="icon" href="data:," />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>Wafersort · MH Process Simulation</title>
<style>${css}</style>
</head>
<body>
<header id="head">
  <div class="logo">WS</div>
  <div class="title"><b>Wafersort · MH Process Simulation</b><small>จำลองการเคลื่อนย้ายลอต: Die Bank → MH station → Ricmar → Tester → N2 → Check Map → Visual/QA → Die Bank</small></div>
  <span class="badge" title="ระยะเวลาทุกขั้นเป็นค่าสาธิต ไม่ได้มาจากการจับเวลา">ภาพจำลอง · ไม่ใช่เวลามาตรฐาน</span>
  <div class="spacer"></div>
  <div class="ctl">
    <span class="lbl">ประเภท</span>
    <div class="seg" role="group" aria-label="ประเภทลอต"><button data-type="RND" class="on">สุ่ม</button><button data-type="STD">Standard</button><button data-type="CSP">CSP</button></div>
    <span class="lbl">ภาพ</span>
    <div class="seg" role="group" aria-label="ความละเอียด"><button data-px="1" class="on" title="1 พิกเซลต่อ 1 จุดจอ (Full HD)">HD</button><button data-px="0.5" title="พิกเซลใหญ่ 2×">Pixel</button></div>
    <span class="lbl">ความเร็ว</span>
    <div class="seg" role="group" aria-label="ความเร็ว"><button data-speed="1" class="on">1×</button><button data-speed="2">2×</button><button data-speed="4">4×</button></div>
    <button id="play" class="icon-btn" aria-label="หยุด" title="หยุด/เล่น (Space)"></button>
    <button id="reset" class="icon-btn" aria-label="เริ่มใหม่" title="เริ่มใหม่">${RESET_SVG}</button>
    <button id="add" title="เพิ่ม 1 ลอต (A)"><span class="plus">+</span>เพิ่ม 1 ลอต</button>
  </div>
</header>
<main id="stagewrap">
  <canvas id="stage" aria-label="Pixel diorama of the Wafersort floor with three material handlers" tabindex="-1"></canvas>
  <div id="tags"></div>
  <div id="bubbles"></div>
  <div id="hint">คลิกเพื่อเพิ่มลอตที่ Die Bank</div>
  <div id="legend">
    <span><i style="background:#3fb36b"></i>เครื่องกำลังทำงาน</span>
    <span><i style="background:#f0a030"></i>เสร็จ / รอถอดลอต</span>
    <span><i style="background:#1f62b0;border-radius:3px"></i>MH-1</span>
    <span><i style="background:#3fb36b;border-radius:3px"></i>MH-2</span>
    <span><i style="background:#f0a030;border-radius:3px"></i>MH-3</span>
    <span>ทรงกระบอก = canister · กล่อง = FOUP</span>
  </div>
</main>
<aside id="panel">
  <div class="box sums">
    <div class="sum"><b id="sum-bank">0</b><small>รอเบิก · Die Bank</small></div>
    <div class="sum wip"><b id="sum-wip">0</b><small>ระหว่างทาง · WIP</small></div>
    <div class="sum done"><b id="sum-done">0</b><small>เสร็จ · Done</small></div>
  </div>
  <div class="box"><h3><span>ทีม · Crew</span><span>กำลังทำ</span></h3><div id="crew"></div></div>
  <div class="box" id="lotsbox">
    <h3><span>ลอต · Lots</span><span>% ความคืบหน้า</span></h3>
    <div id="lots"></div>
    <div id="empty">ยังไม่มีลอต<br />กด <b>+ เพิ่ม 1 ลอต</b> หรือคลิกที่ Die Bank</div>
  </div>
</aside>
${scriptTag}
</body>
</html>
`;
}

await writeFile('index.html', page('<script src="./dist/app.js"></script>'));
await writeFile('mh-diorama.html', page(`<script>${safeJs}</script>`));
console.log(`built dist/app.js (${(js.length / 1024).toFixed(0)} kB), index.html, mh-diorama.html`);
