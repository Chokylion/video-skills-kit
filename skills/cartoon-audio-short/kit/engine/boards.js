// Diegetic screens and signs (v4, kit/engine/boards.js): a canvas texture on a plane that is redrawn only when its value
// changes, plus a few painters. Used by props.js (laptop, phone, tv, sign post) and by sets (counters, shop signs).
//   const b = board(parent, 0.33, 0.21, 3000, laptopDraw, { z: 0.002, glow: true, k: 1.25 });   b.set({ page: 0, done: 14 });
// px = canvas pixels per metre. glow: the screen is lit (unlit material, feeds the glow pass a little, no ink round it).
import * as THREE from './lib/three.module.js';

const FONT = 'Mitr, "Leelawadee UI", Tahoma, sans-serif';
export function board(parent, w, h, px, draw, { k = 1, x = 0, y = 0, z = 0, ry = 0, rx = 0, glow = false } = {}) {
  const c = document.createElement('canvas'); c.width = Math.max(8, Math.round(w * px)); c.height = Math.max(8, Math.round(h * px));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1, 1, 1).multiplyScalar(k), toneMapped: false, fog: !glow, transparent: true });
  mat.userData.glow = glow ? Math.max(0, Math.min(1, k - 1)) * 0.5 : 0;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.castShadow = false; if (glow) m.userData.ndSkip = true; parent.add(m);
  let last = null;
  return { m, mat, c, set(v) { const key = JSON.stringify(v); if (key === last) return; last = key; const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height, v); t.needsUpdate = true; } };
}
// ---- painters: (g, W, H, value) ----
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abfgcd', '-': 'g', ' ': '' };
/** 7-segment display: value = a string or number such as "03:12" or "36.0 t" (digits, ':', '.', '-', then any text as a unit) */
export const ledDraw = (col = '#ff5a3a', bg = 'rgba(10,8,18,0.92)') => (g, W, H, v) => {
  const s = String(v ?? ''), m = s.match(/^([\d:.\- ]*)(.*)$/), num = m[1].trimEnd(), unit = m[2].trim();
  g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, W, H, H * 0.14); g.fill();
  const dh = H * 0.62, dw = dh * 0.52, th = dh * 0.11, gap = dw * 0.26, y0 = (H - dh) / 2;
  let wTot = 0; for (const ch of num) wTot += (ch === ':' || ch === '.' ? dw * 0.36 : dw) + gap;
  const uw = unit ? (g.font = `600 ${Math.round(dh * 0.62)}px ${FONT}`, g.measureText(unit).width + gap * 2) : 0;
  let x = (W - wTot - uw) / 2; g.fillStyle = col; g.shadowColor = col; g.shadowBlur = th * 1.2;
  const seg = (ax, ay, bx, by) => { g.beginPath(); g.lineCap = 'round'; g.lineWidth = th; g.strokeStyle = col; g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); };
  for (const ch of num) {
    if (ch === ':') { g.beginPath(); g.arc(x + dw * 0.18, y0 + dh * 0.32, th * 0.6, 0, 7); g.arc(x + dw * 0.18, y0 + dh * 0.7, th * 0.6, 0, 7); g.fill(); x += dw * 0.36 + gap; continue; }
    if (ch === '.') { g.beginPath(); g.arc(x + dw * 0.18, y0 + dh - th * 0.4, th * 0.65, 0, 7); g.fill(); x += dw * 0.36 + gap; continue; }
    const on = SEG[ch] ?? '', a = x + th * 0.6, b = x + dw - th * 0.6, t0 = y0 + th * 0.5, mid = y0 + dh / 2, bt = y0 + dh - th * 0.5;
    if (on.includes('a')) seg(a, t0, b, t0); if (on.includes('g')) seg(a, mid, b, mid); if (on.includes('d')) seg(a, bt, b, bt);
    if (on.includes('f')) seg(x + th * 0.5, t0 + th * 0.6, x + th * 0.5, mid - th * 0.6); if (on.includes('b')) seg(x + dw - th * 0.5, t0 + th * 0.6, x + dw - th * 0.5, mid - th * 0.6);
    if (on.includes('e')) seg(x + th * 0.5, mid + th * 0.6, x + th * 0.5, bt - th * 0.6); if (on.includes('c')) seg(x + dw - th * 0.5, mid + th * 0.6, x + dw - th * 0.5, bt - th * 0.6);
    x += dw + gap;
  }
  if (unit) { g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillText(unit, x + gap * 0.6, y0 + dh); }
  g.shadowBlur = 0;
};
/** a generic app window: value = { page, done } (done = how many rows are ticked) */
export const laptopDraw = (g, W, H, v = {}) => {
  g.fillStyle = '#eef2f8'; g.fillRect(0, 0, W, H); g.fillStyle = '#2b3a5c'; g.fillRect(0, 0, W, H * 0.1); g.fillStyle = '#d5dcea'; g.fillRect(0, H * 0.1, W * 0.2, H);
  for (let i = 0; i < 3; i++) { g.fillStyle = ['#ff6058', '#ffbd2e', '#28c93f'][i]; g.beginPath(); g.arc(H * 0.06 + i * H * 0.07, H * 0.05, H * 0.022, 0, 7); g.fill(); }
  for (let r = 0; r < 7; r++) { const y = H * (0.17 + r * 0.115); g.fillStyle = r < (v.done ?? 3) ? '#5aa870' : '#c3cbdb'; g.beginPath(); g.roundRect(W * 0.25, y, H * 0.06, H * 0.06, H * 0.012); g.fill();
    g.fillStyle = '#8f9bb5'; g.fillRect(W * 0.25 + H * 0.1, y + H * 0.018, W * (0.3 + 0.25 * ((r * 37 + (v.page || 0) * 11) % 7) / 7), H * 0.026); }
  for (let r = 0; r < 5; r++) { g.fillStyle = '#b4bdd0'; g.fillRect(W * 0.03, H * (0.18 + r * 0.1), W * 0.13, H * 0.025); }
};
/** phone lock screen: value = { t: '03:12', n: notifications 0-2 } */
export const phoneDraw = (g, W, H, v = {}) => {
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#27407a'); gr.addColorStop(1, '#0f1730'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = '#f2f5ff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${Math.round(W * 0.3)}px ${FONT}`; g.fillText(v.t || '03:12', W / 2, H * 0.24);
  for (let i = 0; i < (v.n ?? 2); i++) { g.fillStyle = 'rgba(255,255,255,0.2)'; g.beginPath(); g.roundRect(W * 0.08, H * (0.44 + i * 0.15), W * 0.84, H * 0.12, W * 0.06); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(W * 0.16, H * (0.475 + i * 0.15), W * 0.5, H * 0.018); g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(W * 0.16, H * (0.51 + i * 0.15), W * 0.36, H * 0.014); }
};
/** tv picture: value = { ch }: ch 0 = a landscape, 1 = colour bars, 2 = a news lower-third */
export const tvDraw = (g, W, H, v = {}) => {
  const ch = v.ch ?? 0;
  if (ch === 1) { ['#e8e8e8', '#e8e84a', '#4ae8e8', '#4ae84a', '#e84ae8', '#e84a4a', '#4a4ae8'].forEach((c, i) => { g.fillStyle = c; g.fillRect((i * W) / 7, 0, W / 7 + 1, H); }); return; }
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#7fc4f0'); gr.addColorStop(0.62, '#f6d9a8'); gr.addColorStop(0.62, '#5c9a58'); gr.addColorStop(1, '#3c6e44'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff4c8'; g.beginPath(); g.arc(W * 0.72, H * 0.3, H * 0.1, 0, 7); g.fill();
  g.fillStyle = '#48704c'; g.beginPath(); g.moveTo(0, H * 0.62); g.lineTo(W * 0.3, H * 0.36); g.lineTo(W * 0.55, H * 0.62); g.fill();
  if (ch === 2) { g.fillStyle = 'rgba(20,40,90,0.9)'; g.fillRect(0, H * 0.78, W, H * 0.14); g.fillStyle = '#fff'; g.fillRect(W * 0.04, H * 0.83, W * 0.5, H * 0.03); }
};
/** painted sign: signDraw({ bg, fg, border }) -> painter; value = { text } (auto-fitted, Mitr) */
export const signDraw = ({ bg = '#f4ead2', fg = '#2a2a34', border = null } = {}) => (g, W, H, v = {}) => {
  g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, W, H, H * 0.12); g.fill();
  if (border) { g.strokeStyle = border; g.lineWidth = H * 0.05; g.beginPath(); g.roundRect(H * 0.05, H * 0.05, W - H * 0.1, H - H * 0.1, H * 0.09); g.stroke(); }
  const text = String(v.text ?? ''); let size = H * 0.62; g.font = `700 ${size}px ${FONT}`; const tw = g.measureText(text).width; if (tw > W * 0.86) size *= (W * 0.86) / tw;
  g.font = `700 ${size}px ${FONT}`; g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H * 0.53);
};
