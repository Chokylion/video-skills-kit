// Canvas2D painted textures (ours). All deterministic. The HD painters at the end are ported from mromidev/claude-animated-shorts (MIT).
import * as THREE from './lib/three.module.js';

export const rng = (seed) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
export const tex = (c, rx = 1, ry = 1) => {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
};
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
const speckle = (g, w, h, r, n, cols, rad = [1, 3]) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[(r() * cols.length) | 0]; g.beginPath(); g.ellipse(r() * w, r() * h, rad[0] + r() * rad[1], rad[0] + r() * rad[1] * 0.7, r() * 3, 0, 7); g.fill(); } };

export function planks(seed = 1, rot = 0) {
  const [c, g] = cv(512, 512), r = rng(seed), n = 8, w = 512 / n;
  for (let i = 0; i < n; i++) {
    const L = 52 + r() * 10, H = 30 + r() * 6;
    g.fillStyle = hsl(H, 42, L); g.fillRect(i * w, 0, w, 512);
    for (let k = 0; k < 14; k++) { g.strokeStyle = hsl(H - 4, 40, L - 10 - r() * 8, 0.5); g.lineWidth = 1 + r() * 2; g.beginPath(); const x = i * w + 4 + r() * (w - 8); g.moveTo(x, 0); g.bezierCurveTo(x + r() * 6 - 3, 170, x + r() * 6 - 3, 340, x + r() * 4 - 2, 512); g.stroke(); }
    const cut = r() * 512; g.fillStyle = 'rgba(40,24,14,.9)'; g.fillRect(i * w, cut, w, 4);
    for (const y of [cut - 18, cut + 18]) { g.fillStyle = '#2b2620'; g.beginPath(); g.arc(i * w + w * 0.3, y, 2.6, 0, 7); g.arc(i * w + w * 0.7, y, 2.6, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(30,18,10,.95)'; g.fillRect(i * w, 0, 3, 512);
    if (r() < 0.5) { g.fillStyle = hsl(H, 40, L - 16, .8); g.beginPath(); g.ellipse(i * w + w / 2, r() * 512, 5, 9, 0, 0, 7); g.fill(); }
  }
  return c;
}
export function beam(seed = 2, base = [30, 40, 40]) {
  const [c, g] = cv(256, 512), r = rng(seed);
  g.fillStyle = hsl(base[0], base[1], base[2]); g.fillRect(0, 0, 256, 512);
  for (let k = 0; k < 40; k++) { g.strokeStyle = hsl(base[0] - 3, base[1], base[2] - 8 - r() * 10, .45); g.lineWidth = 1 + r() * 3; g.beginPath(); const x = r() * 256; g.moveTo(x, 0); g.bezierCurveTo(x + 8, 170, x - 8, 340, x + r() * 10 - 5, 512); g.stroke(); }
  return c;
}
/** rotting pile: wet dark lower part, moss, rot holes, pale fungus streaks */
export function rotten(seed = 3) {
  const [c, g] = cv(256, 1024), r = rng(seed);
  const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, '#6b4a2e'); gr.addColorStop(0.45, '#4f3722'); gr.addColorStop(0.8, '#33281c'); gr.addColorStop(1, '#22231a');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 1024);
  for (let k = 0; k < 50; k++) { g.strokeStyle = `rgba(20,12,6,${.3 + r() * .4})`; g.lineWidth = 1 + r() * 3; g.beginPath(); const x = r() * 256; g.moveTo(x, 0); g.bezierCurveTo(x + 10, 300, x - 10, 700, x + r() * 10 - 5, 1024); g.stroke(); }
  // moss bands near the water line and patches
  for (let i = 0; i < 260; i++) { const y = 650 + Math.pow(r(), 0.6) * 374; g.fillStyle = hsl(85 + r() * 25, 45, 26 + r() * 14, .85); g.beginPath(); g.ellipse(r() * 256, y, 4 + r() * 12, 3 + r() * 6, 0, 0, 7); g.fill(); }
  for (let i = 0; i < 70; i++) { g.fillStyle = hsl(95, 40, 30 + r() * 10, .8); g.beginPath(); g.ellipse(r() * 256, r() * 650, 3 + r() * 8, 2 + r() * 5, 0, 0, 7); g.fill(); }
  // rot holes with cracks
  for (let i = 0; i < 9; i++) {
    const x = r() * 256, y = 200 + r() * 760, w = 10 + r() * 26, h = 18 + r() * 50;
    g.fillStyle = '#120c08'; g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 7); g.fill();
    g.strokeStyle = '#8a6a48'; g.lineWidth = 3; g.beginPath(); g.ellipse(x - 2, y - 2, w, h, 0, 3.6, 5.6); g.stroke();
    g.strokeStyle = '#120c08'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + 6, y - h - 40 - r() * 60); g.moveTo(x, y + h); g.lineTo(x - 5, y + h + 30 + r() * 50); g.stroke();
  }
  // pale fungus spots
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(226,214,180,${.5 + r() * .4})`; g.beginPath(); g.ellipse(r() * 256, 150 + r() * 700, 2 + r() * 4, 2 + r() * 3, 0, 0, 7); g.fill(); }
  return c;
}
export function stone(seed = 4, hue = 36, sat = 14, lig = 66, bw = 128, bh = 64) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#4a4238'; g.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 512 / bh; row++) for (let col = -1; col < 512 / bw + 1; col++) {
    const x = col * bw + (row % 2) * bw / 2, y = row * bh, L = lig - 6 + r() * 12;
    g.fillStyle = hsl(hue + r() * 8 - 4, sat, L); g.beginPath(); g.roundRect(x + 3, y + 3, bw - 6, bh - 6, 6); g.fill();
    g.fillStyle = hsl(hue, sat, L + 7, .6); g.fillRect(x + 6, y + 5, bw - 14, 5);
    g.fillStyle = hsl(hue, sat, L - 12, .5); g.fillRect(x + 6, y + bh - 10, bw - 12, 5);
    speckle(g, 0, 0, r, 0, ['#000']);
    for (let k = 0; k < 6; k++) { g.fillStyle = hsl(hue, sat, L - 8 - r() * 8, .6); g.beginPath(); g.ellipse(x + r() * bw, y + r() * bh, 2 + r() * 5, 1 + r() * 3, 0, 0, 7); g.fill(); }
  }
  return c;
}
export function mossy(c0, seed = 5, amt = 1) {
  const [c, g] = cv(c0.width, c0.height), r = rng(seed); g.drawImage(c0, 0, 0);
  for (let i = 0; i < 500 * amt; i++) { const y = c.height * (0.4 + 0.6 * Math.pow(r(), 0.5)); g.fillStyle = hsl(90 + r() * 30, 40, 28 + r() * 16, .85); g.beginPath(); g.ellipse(r() * c.width, y, 4 + r() * 10, 3 + r() * 6, 0, 0, 7); g.fill(); }
  // ivy strands with leaves
  for (let s = 0; s < 8 * amt; s++) {
    let x = r() * c.width, y = c.height;
    for (let k = 0; k < 40; k++) { x += (r() - 0.5) * 18; y -= 8 + r() * 6; g.fillStyle = hsl(100 + r() * 20, 45, 30 + r() * 15); g.beginPath(); g.ellipse(x, y, 7, 5, r() * 3, 0, 7); g.fill(); g.strokeStyle = '#1d2b14'; g.lineWidth = 1.5; g.stroke(); }
  }
  return c;
}
export function grass(seed = 6) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#6fa04a'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) { g.fillStyle = hsl(85 + r() * 20, 42, 38 + r() * 14, .5); g.beginPath(); g.ellipse(r() * 512, r() * 512, 20 + r() * 50, 12 + r() * 30, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 1400; i++) { const x = r() * 512, y = r() * 512; g.strokeStyle = hsl(80 + r() * 30, 45, 30 + r() * 25, .9); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 4 - 2, y - 5 - r() * 7); g.stroke(); }
  for (let i = 0; i < 30; i++) { g.fillStyle = ['#f3e27a', '#ffffff', '#e8a0c0'][i % 3]; g.beginPath(); g.arc(r() * 512, r() * 512, 2.5, 0, 7); g.fill(); }
  return c;
}
export function dirt(seed = 7) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#a88a62'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 300; i++) { g.fillStyle = hsl(30 + r() * 10, 25, 40 + r() * 25, .6); g.beginPath(); g.ellipse(r() * 512, r() * 512, 3 + r() * 14, 2 + r() * 8, r() * 3, 0, 7); g.fill(); }
  return c;
}
export function plaster(seed = 8, hue = 40) {
  const [c, g] = cv(256, 256), r = rng(seed);
  g.fillStyle = hsl(hue, 40, 86); g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) { g.fillStyle = hsl(hue, 30, 76 + r() * 8, .5); g.beginPath(); g.ellipse(r() * 256, r() * 256, 10 + r() * 30, 6 + r() * 16, 0, 0, 7); g.fill(); }
  g.fillStyle = hsl(hue, 20, 60, .5); g.fillRect(0, 236, 256, 20);
  return c;
}
export function roof(seed = 9) {
  const [c, g] = cv(256, 256), r = rng(seed);
  g.fillStyle = '#7b2e1c'; g.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
    const x = col * 32 + (row % 2) * 16, y = row * 32; g.fillStyle = hsl(12 + r() * 8, 58, 42 + r() * 10);
    g.beginPath(); g.ellipse(x + 16, y + 16, 14, 17, 0, 0, Math.PI); g.lineTo(x + 2, y); g.fill();
    g.fillStyle = 'rgba(255,220,180,.25)'; g.fillRect(x + 6, y + 2, 5, 22);
  }
  return c;
}
export function marble(seed = 10) {
  const [c, g] = cv(256, 512), r = rng(seed);
  g.fillStyle = '#efe7d6'; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(160,140,110,.25)'; g.fillRect(i * 32 + 2, 0, 6, 512); }
  for (let k = 0; k < 10; k++) { g.strokeStyle = 'rgba(150,140,130,.35)'; g.lineWidth = 1.5; g.beginPath(); let x = r() * 256, y = 0; g.moveTo(x, y); while (y < 512) { x += r() * 30 - 15; y += 20 + r() * 30; g.lineTo(x, y); } g.stroke(); }
  return c;
}
export function banner() {
  const [c, g] = cv(256, 512);
  g.fillStyle = '#b8282b'; g.fillRect(0, 0, 256, 512);
  g.fillStyle = '#8a1c22'; for (let i = 0; i < 5; i++) g.fillRect(20 + i * 50, 0, 12, 512);
  g.strokeStyle = '#e6b84a'; g.lineWidth = 12; g.strokeRect(14, 14, 228, 484);
  g.fillStyle = '#e6b84a'; g.font = 'bold 66px DejaVu Serif, serif'; g.textAlign = 'center'; g.fillText('SPQR', 128, 300);
  g.lineWidth = 9; g.beginPath(); g.arc(128, 180, 60, 0.4, Math.PI - 0.4, true); g.stroke();
  for (let i = 0; i < 9; i++) { const a = Math.PI + 0.35 + i * 0.3; g.beginPath(); g.ellipse(128 + Math.cos(a) * 60, 180 - Math.sin(a) * 60 * -1, 10, 5, a, 0, 7); g.fill(); }
  for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(i * 32, 512); g.lineTo(i * 32 + 16, 470); g.lineTo(i * 32 + 32, 512); g.fillStyle = '#000'; g.globalCompositeOperation = 'destination-out'; g.fill(); g.globalCompositeOperation = 'source-over'; }
  return c;
}
/** interior of the helmet, planar-mapped: rusty iron + the carved message */
export function helmetInside(reveal = 1) {
  const [c, g] = cv(1024, 1024), r = rng(77);
  const gr = g.createRadialGradient(512, 512, 40, 512, 512, 520); gr.addColorStop(0, '#6d675e'); gr.addColorStop(0.7, '#575148'); gr.addColorStop(1, '#3a352f');
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 220; i++) { g.fillStyle = hsl(22 + r() * 12, 55, 28 + r() * 16, .35 + r() * .4); g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 4 + r() * 26, 3 + r() * 14, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(30,26,22,${.2 + r() * .3})`; g.lineWidth = 1 + r() * 2; g.beginPath(); const x = r() * 1024, y = r() * 1024; g.moveTo(x, y); g.lineTo(x + r() * 60 - 30, y + r() * 60 - 30); g.stroke(); }
  const lines = ['THE BRIDGE', 'IS NOT', 'SAFE'], ys = [400, 530, 670], sz = [104, 112, 150];
  g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((t, li) => {
    g.font = `bold ${sz[li]}px DejaVu Serif, serif`;
    const w = g.measureText(t).width; let x = 512 - w / 2;
    for (const ch of t) {
      const cw = g.measureText(ch).width, a = (r() - 0.5) * 0.12, dy = (r() - 0.5) * 10;
      g.save(); g.translate(x + cw / 2, ys[li] + dy); g.rotate(a);
      g.fillStyle = '#d6cdbd'; g.fillText(ch, 3, 4);       // lit lower lip of the groove
      g.fillStyle = '#16120f'; g.fillText(ch, 0, 0);       // groove
      g.fillStyle = 'rgba(70,60,50,.9)'; g.fillText(ch, -2, -3);
      g.restore(); x += cw;
    }
  });
  // scratch-out flourish under the words
  g.strokeStyle = '#16120f'; g.lineWidth = 7; g.beginPath(); g.moveTo(330, 765); g.lineTo(700, 760); g.stroke();
  g.strokeStyle = '#cbbfa9'; g.lineWidth = 3; g.beginPath(); g.moveTo(332, 772); g.lineTo(702, 767); g.stroke();
  return c;
}
export function radial(col = '0,0,0', a = 0.55) {
  const [c, g] = cv(128, 128), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(0.55, `rgba(${col},${a * 0.6})`); gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return c;
}

// ======================================================================================================================
// HD painters + painted clouds: ported from github.com/mromidev/claude-animated-shorts (MIT, templates/bridge/paint.ts;
// numbers in references/reference-study/reports/textures.md). Painter code keeps the reference's design coordinates
// (e.g. planksHD 2048 px = 2 m); `scale` renders the canvas smaller to fit our RAM (default 0.5 = 1024 px = 5.6 MB with
// mips; use scale 1 only for the one hero surface a close-up sits on). Seams are painted last with a dark core and a soft
// rim so they survive mips. All tile seamlessly in x (wrapX); scattered marks also wrap in y (wrap2).
// Returned values are THREE.CanvasTexture (RepeatWrapping, sRGB, anisotropy 8), cached by key.
// ======================================================================================================================
const _jc = new THREE.Color(), _hsl = { h: 0, s: 0, l: 0 };
const TAU = Math.PI * 2, U = (r, a, b) => a + (b - a) * r(), pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
const hdCache = new Map();
/** cached painted texture: draw(g, r) paints in design px (w x h); the canvas is w*scale x h*scale */
export const ctex = (key, w, h, draw, scale = 1) => {
  const k = key + '@' + scale; let t = hdCache.get(k); if (t) return t;
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * scale)); c.height = Math.max(1, Math.round(h * scale));
  const g = c.getContext('2d'); g.scale(scale, scale); draw(g, rng(key.length * 131 + key.charCodeAt(0) * 7 + w));
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  hdCache.set(k, t); return t;
};
/** per-tile colour jitter in sRGB HSL: lightness x(1 +- dv), hue +- dh degrees, saturation x(1 +- ds) -> css hex.
 *  About +-10 % per tile breaks visible tiling (stones, bricks, boards). */
export const jit = (r, hex, dv = 0.1, dh = 5, ds = 0.15) => {
  _jc.set(hex).getHSL(_hsl); const k = (a) => 1 + (r() * 2 - 1) * a;
  _jc.setHSL((_hsl.h + ((r() * 2 - 1) * dh) / 360 + 1) % 1, Math.min(1, _hsl.s * k(ds)), Math.min(0.97, _hsl.l * k(dv)));
  return '#' + _jc.getHexString();
};
export const dimHex = (hex, k) => { _jc.set(hex).getHSL(_hsl); _jc.setHSL(_hsl.h, _hsl.s, Math.min(0.92, _hsl.l * k)); return '#' + _jc.getHexString(); };
/** run fn at x and again one tile over when [x, x + w] crosses an edge (seamless repeat in x) */
export const wrapX = (W, x, w, fn) => { fn(x); if (x + w > W) fn(x - W); if (x < 0) fn(x + W); };
/** same for a scattered mark of radius rad, in x and y */
export const wrap2 = (W, H, x, y, rad, fn) => { for (const ox of [0, -W, W]) for (const oy of [0, -H, H]) { const X = x + ox, Y = y + oy; if (X + rad > 0 && X - rad < W && Y + rad > 0 && Y - rad < H) fn(X, Y); } };
const rr = (g, x, y, w, h, k) => { k = Math.max(0, Math.min(k, w / 2, h / 2)); g.beginPath(); g.moveTo(x + k, y); g.arcTo(x + w, y, x + w, y + h, k); g.arcTo(x + w, y + h, x, y + h, k); g.arcTo(x, y + h, x, y, k); g.arcTo(x, y, x + w, y, k); g.closePath(); };
/** soft elliptical blotch (radial gradient) stretched sx along x: tone drift of about +-2 L* */
export const blotch = (g, x, y, rad, sx, rgb, a) => { g.save(); g.translate(x, y); g.scale(sx, 1); const gr = g.createRadialGradient(0, 0, 0, 0, 0, rad); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(-rad, -rad, rad * 2, rad * 2); g.restore(); };
/** long soft wood-grain stroke along +x, wrapped */
export const grain = (g, r, W, x, y, len, amp, lw, col) => {
  const n = Math.max(2, Math.round(len / 180)), dy = Array.from({ length: n + 1 }, () => (r() - 0.5) * 2 * amp);
  wrapX(W, x, len, (xx) => { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(xx, y + dy[0]);
    for (let i = 1; i <= n; i++) { const x1 = xx + (len * i) / n; g.quadraticCurveTo(x1 - len / n / 2, y + (dy[i - 1] + dy[i]) / 2 + (i % 2 ? 0.3 : -0.3) * amp, x1, y + dy[i]); } g.stroke(); });
};
/** nail / bolt head with a painted catch-light */
export const nail = (g, x, y, rad, col = '#3a2212') => { g.fillStyle = col; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,240,215,0.55)'; g.beginPath(); g.arc(x - rad * 0.32, y - rad * 0.32, rad * 0.36, 0, TAU); g.fill(); };

/** deck / floor boards, 2048 design px = 2 m x 2 m, 8 boards of 0.25 m. Sunlit target on screen L* 72-80; gaps ~4 % of the pitch. */
export const planksHD = (scale = 0.5, fills = ['#c99669', '#c18e64', '#d19f6e', '#bb8961', '#c69466', '#c79b6f']) => ctex('planksHD' + fills[0], 2048, 2048, (g, r) => {
  const S = 2048, B = 256, GAP = 12;
  for (let i = 0; i < 8; i++) {
    const y = i * B; g.save(); g.beginPath(); g.rect(0, y, S, B); g.clip();
    g.fillStyle = jit(r, pick(r, fills), 0.05, 3, 0.08); g.fillRect(0, y, S, B);
    for (let k = 0; k < 5; k++) { const x = U(r, 0, S), rad = U(r, 120, 260), light = r() > 0.5; wrapX(S, x - rad * 3, rad * 6, (xx) => blotch(g, xx + rad * 3, y + B / 2, rad, 3, light ? '255,236,200' : '110,60,25', light ? 0.12 : 0.1)); }
    for (let k = 0; k < 18; k++) { const light = r() < 0.25; grain(g, r, S, U(r, 0, S), y + U(r, 16, B - 16), U(r, 500, 1600), U(r, 2, 8), U(r, 2, 4), light ? 'rgba(255,232,195,0.2)' : 'rgba(95,48,18,0.3)'); }
    for (let k = 0; k < 4; k++) grain(g, r, S, U(r, 0, S), y + U(r, 30, B - 30), U(r, 900, 1900), U(r, 4, 10), 3.5, 'rgba(70,32,10,0.4)');
    if (r() < 0.35) { const kx = U(r, 120, S - 120), ky = y + U(r, 70, B - 70), rx = U(r, 14, 24), ry = rx * U(r, 0.45, 0.6);
      g.strokeStyle = 'rgba(140,82,36,0.20)'; g.lineWidth = 2; g.beginPath(); g.ellipse(kx, ky, rx * 2.3, ry * 1.9, 0, 0, TAU); g.stroke();
      g.fillStyle = 'rgba(150,88,38,0.30)'; g.beginPath(); g.ellipse(kx, ky, rx, ry, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(105,55,22,0.55)'; g.lineWidth = 2.5; g.stroke(); }
    for (let k = 0; k < 3; k++) blotch(g, U(r, 100, S - 100), y + U(r, 40, B - 40), U(r, 40, 110), 1.6, '120,70,30', 0.06);
    g.fillStyle = 'rgba(255,238,200,0.35)'; g.fillRect(0, y + GAP / 2 + 1, S, 3);                    // sunlit lip
    const sh = g.createLinearGradient(0, y + B - GAP / 2 - 18, 0, y + B - GAP / 2); sh.addColorStop(0, 'rgba(80,35,10,0)'); sh.addColorStop(1, 'rgba(80,35,10,0.24)');
    g.fillStyle = sh; g.fillRect(0, y + B - GAP / 2 - 18, S, 18);                                      // shaded lip
    const jx = U(r, 90, S - 90); g.fillStyle = '#24110a'; g.fillRect(jx - 3, y, 7, B); g.fillStyle = 'rgba(255,238,200,0.30)'; g.fillRect(jx + 4, y, 2, B);
    for (const nx of [jx - 24, jx + 24]) for (const f of [0.28, 0.72]) nail(g, nx, y + B * f, 5, '#22140c');
    for (const nx of [512, 1536]) for (const f of [0.3, 0.7]) nail(g, nx + U(r, -3, 3), y + B * f, 5, '#22140c');
    g.restore();
  }
  for (let i = 0; i <= 8; i++) { g.fillStyle = 'rgba(40,18,8,0.6)'; g.fillRect(0, i * B - GAP / 2 - 3, S, GAP + 6); g.fillStyle = '#1c0c05'; g.fillRect(0, i * B - GAP / 2, S, GAP); }
}, scale);

/** side beams / stringers: 1024 x 512 = 3 m x 1 m, 7 timbers; timber in shade stays at L* 27-34 (never a black band) */
export const beamHD = (scale = 1) => ctex('beamHD', 1024, 512, (g, r) => {
  const W = 1024, H = 512, T = H / 7;
  for (let k = 0; k < 7; k++) {
    const y = k * T; g.save(); g.beginPath(); g.rect(0, y, W, T); g.clip();
    g.fillStyle = pick(r, ['#a8743f', '#9e6b39', '#b07a44']); g.fillRect(0, y, W, T);
    for (let i = 0; i < 6; i++) { const light = r() < 0.3; grain(g, r, W, U(r, 0, W), y + U(r, 8, T - 8), U(r, 250, 700), U(r, 1.5, 4), U(r, 1.5, 3), light ? 'rgba(255,232,190,0.12)' : 'rgba(85,48,20,0.16)'); }
    g.fillStyle = 'rgba(255,235,195,0.30)'; g.fillRect(0, y + 3, W, 3);
    const sh = g.createLinearGradient(0, y + T - 12, 0, y + T); sh.addColorStop(0, 'rgba(60,28,8,0)'); sh.addColorStop(1, 'rgba(60,28,8,0.26)'); g.fillStyle = sh; g.fillRect(0, y + T - 12, W, 12);
    const jx = U(r, 120, W - 120); g.fillStyle = '#4a2510'; g.fillRect(jx - 2, y, 4, T); for (const bx of [jx - 30, jx + 30]) nail(g, bx, y + T / 2, 7, '#2f2a2a');
    g.restore(); g.fillStyle = '#4a2510'; g.fillRect(0, y - 1.5, W, 3);
  }
}, scale);

/** warm stone palettes: the two-tone shade multiplies by a blue-violet, so neutral greys would turn lavender in shade */
export const STONE_PAL = {
  stoneHD: { cols: ['#d6c4a8', '#cbb89c', '#decfb5', '#c2ae91', '#d0bea2'], mortar: '#a08e76' },
  wallHD: { cols: ['#c3b198', '#b8a68b', '#cdbda3', '#af9c83', '#beac94'], mortar: '#887762' },
  copeHD: { cols: ['#e5d9c1', '#dbcdb5', '#ebe1ce', '#d3c4ac'], mortar: '#a99982' },
  concreteHD: { cols: ['#c9c4bb', '#c1bcb2', '#d0cbc2', '#bab4aa'], mortar: '#9c968c' },
};
/** ashlar courses: 1024 design px = 2 m tile (0.25 m courses); mortar ~3 px at 1080, top bevel +5 L*, bottom -3 L* */
export const stoneHD = (key = 'stoneHD', scale = 1) => {
  const pal = STONE_PAL[key] || STONE_PAL.stoneHD;
  return ctex(key, 1024, 1024, (g, r) => {
    const S = 1024, RH = 128, J = 7; g.fillStyle = pal.mortar; g.fillRect(0, 0, S, S);
    for (let row = 0; row < S / RH; row++) {
      const y = row * RH, ws = []; let sum = 0; while (sum < S) { const w = U(r, 200, 360); ws.push(w); sum += w; }
      const k = S / sum; let x = (row % 2) * 140 + U(r, 0, 60);
      for (const w0 of ws) {
        const w = w0 * k, col = jit(r, pick(r, pal.cols), 0.1, 5, 0.18), dl = U(r, -1, 1), sp = Array.from({ length: 16 }, () => [r(), r(), U(r, 1, 2.2), r() < 0.6 ? 1 : 0]);
        const crack = r() < 0.15 ? Array.from({ length: 4 }, () => [r(), r()]) : null;
        wrapX(S, x % S, w, (xx) => {
          const X = xx + J / 2, Y = y + J / 2, BW = w - J, BH = RH - J; rr(g, X, Y, BW, BH, 5); g.fillStyle = col; g.fill();
          g.fillStyle = dl > 0 ? `rgba(255,252,245,${0.07 * dl})` : `rgba(70,55,45,${-0.06 * dl})`; g.fill();
          g.fillStyle = 'rgba(255,252,245,0.22)'; g.fillRect(X + 3, Y, BW - 6, 6); g.fillStyle = 'rgba(255,252,245,0.10)'; g.fillRect(X, Y + 4, 4, BH - 8);
          g.fillStyle = 'rgba(70,55,45,0.14)'; g.fillRect(X + 3, Y + BH - 5, BW - 6, 5);
          for (const [u, v, s, dark] of sp) { g.fillStyle = dark ? 'rgba(95,82,72,0.38)' : 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(X + 6 + u * (BW - 12), Y + 8 + v * (BH - 16), s, 0, TAU); g.fill(); }
          if (crack) { g.strokeStyle = 'rgba(110,90,70,0.45)'; g.lineWidth = 1.2; g.beginPath(); crack.forEach(([u, v], i) => { const px = X + 10 + u * (BW - 20), py = Y + 10 + v * (BH - 20); if (i) g.lineTo(px, py); else g.moveTo(px, py); }); g.stroke(); }
        });
        x += w;
      }
    }
    for (let i = 0; i < 14; i++) { const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 50, 170), dark = r() < 0.75; wrap2(S, S, x, y, rad * 1.4, (xx, yy) => blotch(g, xx, yy, rad, 1.4, dark ? '105,82,55' : '255,246,225', dark ? U(r, 0.07, 0.13) : 0.09)); }
    for (let i = 0; i < 160; i++) { const x = U(r, 0, S), y = U(r, 0, S), s = U(r, 1.2, 3), d = r() < 0.65; g.fillStyle = d ? 'rgba(90,70,50,0.32)' : 'rgba(255,248,230,0.35)'; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); }
  }, scale);
};

/** roof tiles (slate = true for slates), 1024 design px = 4 m; no per-tile ink: the course shadow carries the pattern */
export const roofHD = (col = '#d27a62', slate = false, scale = 1) => ctex('roofHD' + col + slate, 1024, 1024, (g, r) => {
  const S = 1024, C = 64, TW = slate ? 52 : 77; g.fillStyle = col; g.fillRect(0, 0, S, S);
  for (let row = 0; row < S / C; row++) {
    const y = row * C, off = (row % 2) * TW / 2 + U(r, -6, 6), n = Math.ceil(S / TW) + 1;
    for (let i = 0; i < n; i++) {
      const x = i * TW - off, tone = U(r, -1, 1), fill = tone > 0 ? `rgba(255,240,225,${0.10 * tone})` : `rgba(60,25,20,${-0.10 * tone})`;
      wrapX(S, x, TW, (xx) => { g.fillStyle = fill; g.fillRect(xx, y, TW, C);
        const gr = g.createLinearGradient(xx, 0, xx + TW, 0); gr.addColorStop(0, 'rgba(255,240,225,0.12)'); gr.addColorStop(0.55, 'rgba(255,240,225,0)'); gr.addColorStop(1, slate ? 'rgba(20,25,35,0.10)' : 'rgba(60,25,20,0.12)');
        g.fillStyle = gr; g.fillRect(xx, y, TW, C); g.fillStyle = slate ? 'rgba(20,25,35,0.25)' : 'rgba(60,25,20,0.22)'; g.fillRect(xx, y, 2, C); });
    }
    g.fillStyle = slate ? 'rgba(220,230,245,0.18)' : 'rgba(255,235,220,0.22)'; g.fillRect(0, y + C - 9, S, 3);
    g.fillStyle = slate ? 'rgba(15,20,30,0.32)' : 'rgba(55,22,18,0.32)'; g.fillRect(0, y + C - 5, S, 5);
  }
  for (let i = 0; i < 18; i++) { const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 40, 120); wrap2(S, S, x, y, rad * 1.5, (xx, yy) => blotch(g, xx, yy, rad, 1.5, '70,60,40', 0.08)); }
}, scale);

/** grass, 1024 design px = 4 m: flat saturated base, broad soft patches (+-4 L*), sparse tufts and flowers */
export const grassHD = (scale = 1, base = '#73b23d') => ctex('grassHD' + base, 1024, 1024, (g, r) => {
  const S = 1024; g.fillStyle = base; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 16; i++) { const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 120, 320), light = r() > 0.5; wrap2(S, S, x, y, rad * 1.4, (xx, yy) => blotch(g, xx, yy, rad, 1.4, light ? '140,198,80' : '92,154,48', 0.35)); }
  g.lineWidth = 2; g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < 1400; i++) { const x = U(r, 0, S), y = U(r, 0, S), h = U(r, 7, 16), lean = U(r, -3, 3), light = r() < 0.4;
    wrap2(S, S, x, y, 20, (xx, yy) => { g.strokeStyle = light ? 'rgba(165,218,98,0.35)' : 'rgba(78,138,38,0.45)'; g.beginPath(); g.moveTo(xx - 3 + lean, yy - h); g.lineTo(xx, yy); g.lineTo(xx + 3 + lean, yy - h * 0.8); g.stroke(); }); }
  for (let i = 0; i < 12; i++) { const x = U(r, 0, S), y = U(r, 0, S), c = pick(r, ['#f7f3e8', '#f4d24a', '#f3a9bb', '#f7f3e8']);
    wrap2(S, S, x, y, 8, (xx, yy) => { g.fillStyle = c; g.beginPath(); g.arc(xx, yy, 3.5, 0, TAU); g.fill(); g.fillStyle = 'rgba(240,190,60,0.9)'; g.beginPath(); g.arc(xx, yy, 1.3, 0, TAU); g.fill(); }); }
}, scale);

/** plaster / timber / brick facade at 72 px/m (cap 2048 px a side): white trim, mid-tone blue-violet glass (never black),
 *  two diagonal glints, curtains in ~1/3, louvred shutters, plinth. Window grid: n = floor(w / 2.2) per 2.8 m floor,
 *  sill 0.9 m (build.js houseDetail puts the 3D sills and hoods on the same grid). o = { wall, shutter, door, timber, brick, lit } */
export const facadeHD = (key, wm, hm, o) => {
  const PX = Math.min(72, 2048 / Math.max(wm, hm)), W = Math.round(wm * PX), H = Math.round(hm * PX), m = (v) => v * PX;
  return ctex('facHD' + key, W, H, (g, r) => {
    if (o.brick) { g.fillStyle = '#e9d3b4'; g.fillRect(0, 0, W, H); const bw = m(0.25), bh = m(0.085);
      for (let y = 0, row = 0; y < H; y += bh, row++) for (let x = -(row % 2) * bw / 2; x < W; x += bw) { const c = jit(r, pick(r, ['#c0583a', '#b44f35', '#c8643f', '#a94a33', '#cf6e45', '#b9603f']), 0.24, 6, 0.15), u = r(); g.fillStyle = u < 0.12 ? dimHex(c, 0.68) : u > 0.9 ? dimHex(c, 1.22) : c; g.fillRect(x + 1, y + 1, bw - 2, bh - 2); }
      const n = Math.round((wm * hm) / 12) + 3; for (let i = 0; i < n; i++) blotch(g, U(r, 0, W), U(r, 0, H), m(U(r, 0.4, 1.4)), 1.4, '70,40,30', U(r, 0.06, 0.12));
    } else { g.fillStyle = o.wall; g.fillRect(0, 0, W, H); const n = Math.round((wm * hm) / 3) + 6;
      for (let i = 0; i < n; i++) { const light = r() > 0.5; blotch(g, U(r, 0, W), U(r, 0, H), m(U(r, 0.4, 1.5)), 1.5, light ? '255,255,255' : '120,90,60', light ? 0.07 : 0.05); }
      for (let i = 0; i < 4; i++) { let x = U(r, 0, W), y = U(r, 0, H * 0.8); g.strokeStyle = 'rgba(120,100,80,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += m(U(r, -0.08, 0.08)); y += m(U(r, 0.04, 0.12)); g.lineTo(x, y); } g.stroke(); } }
    const floors = Math.max(1, Math.floor(hm / 2.8)), nWin = Math.max(1, Math.floor(wm / 2.2));
    g.fillStyle = 'rgba(70,55,45,0.28)'; g.fillRect(0, H - m(0.45), W, m(0.45)); g.fillStyle = 'rgba(70,55,45,0.35)'; g.fillRect(0, H - m(0.45), W, 2);
    const timberBeam = (x, y, w, h) => { g.fillStyle = '#6e4a30'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(40,25,15,0.5)'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2); g.fillStyle = 'rgba(255,230,200,0.22)'; g.fillRect(x + 2, y + 2, w - 4, 2); };
    if (o.timber) { const t = m(0.18); timberBeam(0, 0, t, H); timberBeam(W - t, 0, t, H); timberBeam(0, 0, W, t); for (let fl = 1; fl < floors; fl++) timberBeam(0, H - m(fl * 2.8) - t / 2, W, t); for (let i = 1; i < nWin; i++) timberBeam((i * W) / nWin - t / 2, 0, t, H - m(2.8)); }
    const door = (cx) => { const dw = m(1.1), dh = m(2.1);
      const path = (k) => { g.beginPath(); g.moveTo(cx - dw / 2 - k, H); g.lineTo(cx - dw / 2 - k, H - dh + dw / 2); g.arc(cx, H - dh + dw / 2, dw / 2 + k, Math.PI, 0); g.lineTo(cx + dw / 2 + k, H); g.closePath(); };
      path(m(0.1)); g.fillStyle = '#e9e2d4'; g.fill(); g.strokeStyle = 'rgba(60,45,40,0.6)'; g.lineWidth = 1.5; g.stroke(); path(0); g.fillStyle = '#7a4a2c'; g.fill();
      g.save(); path(0); g.clip(); for (let x = cx - dw / 2 + m(0.14); x < cx + dw / 2; x += m(0.14)) { g.fillStyle = 'rgba(40,20,10,0.45)'; g.fillRect(x - 1, H - dh, 2, dh); g.fillStyle = 'rgba(255,225,190,0.15)'; g.fillRect(x + 1, H - dh, 2, dh); } g.restore();
      path(0); g.strokeStyle = 'rgba(40,25,15,0.7)'; g.lineWidth = 2; g.stroke(); nail(g, cx + dw / 3, H - dh / 2, m(0.035), '#d9b04a'); };
    for (let fl = 0; fl < floors; fl++) for (let i = 0; i < nWin; i++) {
      const cx = ((i + 0.5) * W) / nWin, by = H - m(fl * 2.8 + 0.9);
      if (o.door && fl === 0 && i === Math.floor(nWin / 2)) { door(cx); continue; }
      const ww = m(0.85), wh = m(1.25), x0 = cx - ww / 2, y0 = by - wh, tr = m(0.08), sw = m(0.45);
      for (const sx of [x0 - tr - sw - m(0.02), x0 + ww + tr + m(0.02)]) { g.fillStyle = o.shutter; g.fillRect(sx, y0, sw, wh); const lw = Math.max(1.5, m(0.012));
        for (let ly = y0 + m(0.06); ly < y0 + wh - m(0.04); ly += m(0.06)) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(sx + m(0.04), ly, sw - m(0.08), lw); g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(sx + m(0.04), ly + lw, sw - m(0.08), 1); }
        g.strokeStyle = 'rgba(40,30,40,0.55)'; g.lineWidth = 1.5; g.strokeRect(sx, y0, sw, wh); }
      g.fillStyle = '#f7f2e8'; g.fillRect(x0 - tr, y0 - tr, ww + 2 * tr, wh + 2 * tr);
      const lit = o.lit && r() < o.lit, gl = g.createLinearGradient(0, y0, 0, y0 + wh);
      if (lit) { gl.addColorStop(0, '#ffe7b0'); gl.addColorStop(1, '#ffb866'); } else { gl.addColorStop(0, '#8d9cdb'); gl.addColorStop(1, '#5761a8'); }
      g.fillStyle = gl; g.fillRect(x0, y0, ww, wh);
      if (r() < 0.35) { g.fillStyle = pick(r, ['#f5c4c8', '#f3e3c6', '#d7e6cf']); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + ww * 0.42, y0); g.lineTo(x0, y0 + wh * 0.75); g.fill(); g.beginPath(); g.moveTo(x0 + ww, y0); g.lineTo(x0 + ww * 0.58, y0); g.lineTo(x0 + ww, y0 + wh * 0.75); g.fill(); }
      if (!lit) { g.save(); g.beginPath(); g.rect(x0, y0, ww, wh); g.clip(); g.fillStyle = 'rgba(255,255,255,0.5)'; for (const [a, b] of [[0.3, m(0.07)], [0.58, m(0.035)]]) { g.save(); g.translate(x0 + ww * a, y0 + wh * 0.5); g.rotate(Math.PI / 4); g.fillRect(-b / 2, -wh, b, wh * 2); g.restore(); } g.restore(); }
      g.fillStyle = '#f7f2e8'; g.fillRect(cx - m(0.02), y0, m(0.04), wh); g.fillRect(x0, y0 + wh * 0.45 - m(0.02), ww, m(0.04));
      g.strokeStyle = 'rgba(60,45,40,0.6)'; g.lineWidth = 1.5; g.strokeRect(x0 - tr, y0 - tr, ww + 2 * tr, wh + 2 * tr); g.strokeStyle = 'rgba(60,45,40,0.45)'; g.strokeRect(x0, y0, ww, wh);
      g.fillStyle = '#ebe3d4'; g.fillRect(x0 - tr - m(0.06), by + tr, ww + 2 * tr + m(0.12), m(0.07)); g.fillStyle = 'rgba(60,45,40,0.35)'; g.fillRect(x0 - tr - m(0.06), by + tr + m(0.07), ww + 2 * tr + m(0.12), m(0.03));
    }
  });
};

/** water marks as a DATA texture (R crest, G trough, B glint), 1024 px = 8 m (near) or 40 m (far); marks thin out toward
 *  the camera; set colorSpace = THREE.NoColorSpace when you sample it in a water shader */
export const waterMarks = (key, nCrest, nGlint) => ctex('waterMarks' + key, 1024, 1024, (g, r) => {
  const S = 1024; g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  for (let i = 0; i < nCrest; i++) { const x = U(r, 0, S), y = U(r, 0, S), w = U(r, 18, 44), sag = w * U(r, 0.3, 0.45), lw = U(r, 3, 5), a = U(r, 0, Math.PI);
    wrap2(S, S, x, y, w, (xx, yy) => { g.save(); g.translate(xx, yy); g.rotate(a); const arc = (dy, col, k) => { g.strokeStyle = col; g.lineWidth = lw * k; g.beginPath(); g.moveTo(-w / 2, dy); g.quadraticCurveTo(0, dy - sag * 2, w / 2, dy); g.stroke(); }; arc(0, 'rgb(255,0,0)', 1); arc(lw * 1.5, 'rgb(0,255,0)', 0.9); g.restore(); }); }
  for (let i = 0; i < nGlint; i++) { const x = U(r, 0, S), y = U(r, 0, S), len = U(r, 40, 140), lw = U(r, 1.2, 2.4), a = U(r, 0, Math.PI);
    wrap2(S, S, x, y, len, (xx, yy) => { g.save(); g.translate(xx, yy); g.rotate(a); g.strokeStyle = 'rgb(0,0,255)'; g.lineWidth = lw; g.beginPath(); g.moveTo(-len / 2, 0); g.lineTo(len / 2, 0); g.stroke(); g.restore(); }); }
  g.globalCompositeOperation = 'source-over';
});
export const waterNear = () => waterMarks('near', 28, 5);
export const waterFar = () => waterMarks('far', 220, 30);

/** painted cloud sprite (cloudHD): 6-9 lobes biggest in the middle + a crown, three blurred tone layers (underside,
 *  mid offset up, lit crown offset up-left), a flat soft bottom; a separate palette per light (never a tinted white).
 *  1024 x 512 design px; scale 0.5 (512 x 256) is enough at 650-900 m. pal = { lit, mid, shade } (shade.js CLOUDS) */
export const cloudHD = (seed, pal, scale = 0.5) => ctex(`cloudHD_${pal.lit}_${seed}`, 1024, 512, (g) => {
  const r = rng(seed * 7919 + 17), base = 400, n = 6 + Math.floor(r() * 4), lobes = [];
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, rad = (60 + 110 * Math.sin(Math.PI * t) ** 0.8) * U(r, 0.75, 1.15); lobes.push({ x: 150 + t * 724 + U(r, -30, 30), y: base - rad * U(r, 0.35, 0.65), r: rad }); }
  for (let i = 0; i < Math.floor(n / 2); i++) { const t = U(r, 0.25, 0.75), rad = U(r, 60, 110); lobes.push({ x: 150 + t * 724, y: base - 150 - rad * U(r, 0.3, 0.7), r: rad }); }
  const layer = (dx, dy, k, col, blur) => { g.save(); g.filter = `blur(${blur}px)`; g.fillStyle = col; g.beginPath(); for (const l of lobes) { const x = l.x + dx * l.r, y = l.y + dy * l.r; g.moveTo(x + l.r * k, y); g.arc(x, y, l.r * k, 0, TAU); } g.fill(); g.restore(); };
  layer(0, 0, 1.0, pal.shade, 6); layer(-0.04, -0.12, 0.9, pal.mid, 8); layer(-0.1, -0.26, 0.72, pal.lit, 10);
  g.globalCompositeOperation = 'destination-in'; const m = g.createLinearGradient(0, base - 18, 0, base + 6); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = m; g.fillRect(0, 0, 1024, 512); g.globalCompositeOperation = 'source-over';
}, scale);

/** sun disc (soft rim) and the flat golden halo (two Gaussians) for the sky sprites */
export const sunDiscTex = () => ctex('sunDisc', 128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
export const sunHaloTex = () => ctex('sunHalo', 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const u = Math.hypot(x - 127.5, y - 127.5) / 128, a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a)); }
  g.putImageData(im, 0, 0);
});
/** RAM budgeting: number of cached HD canvases and their megapixels (GPU cost ~ 5.3 bytes / px with mips) */
export const hdStats = () => { let px = 0; for (const t of hdCache.values()) px += t.image.width * t.image.height; return { count: hdCache.size, mpx: +(px / 1e6).toFixed(2), estMB: +((px * 5.33) / 2 ** 20).toFixed(0), keys: [...hdCache.keys()] }; };
