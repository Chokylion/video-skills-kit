// Diegetic screens (canvas): CT scans, heart monitor, laptop. Pure functions of (mode, frame).
const TH = '"Leelawadee UI", "Leelawadee", Tahoma, sans-serif';

/** body scan, front view, patient's right on screen-left. mode: full | lower | upper. k = shard glow 0..1, t = frame */
export function ctScan(g, W, H, mode, f, k = 1) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#04101e'; g.fillRect(0, 0, W, H);
  const s = W / 600; g.scale(s, s); const Hs = H / s;
  // header
  g.fillStyle = '#5fd0ff'; g.font = 'bold 22px Consolas, monospace'; g.textAlign = 'left';
  g.fillText('CT  ' + (mode === 'upper' ? 'SERIES 2' : 'SERIES 1'), 24, 40);
  g.fillStyle = '#3a8fb8'; g.font = '18px Consolas, monospace';
  g.fillText('kV 120  mA 210  SL 1.25', 24, 66); g.textAlign = 'right'; g.fillText('W 400 L 40', 576, 40); g.fillText('IMG ' + String(40 + (f >> 2) % 60).padStart(3, '0'), 576, 66);
  // scan range: lower = waist..knees, upper = head..waist, full = all
  const y0 = mode === 'lower' ? 455 : 90, y1 = mode === 'upper' ? 470 : mode === 'lower' ? 760 : Hs - 40;
  const body = (bright) => {
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    // flesh silhouette
    g.fillStyle = bright ? '#123a5c' : '#0a1d30';
    g.beginPath(); g.ellipse(300, 150, 52, 62, 0, 0, 7); g.fill();
    g.fillRect(280, 200, 40, 40);
    g.beginPath(); g.roundRect(208, 232, 184, 240, 40); g.fill();
    g.beginPath(); g.roundRect(222, 440, 156, 110, 30); g.fill();
    for (const sx of [-1, 1]) { g.beginPath(); g.roundRect(300 + sx * 118 - 22, 245, 44, 300, 22); g.fill(); g.beginPath(); g.roundRect(300 + sx * 40 - 34, 520, 68, 360, 30); g.fill(); }
    if (!bright) { g.restore(); return; }
    // bones
    g.strokeStyle = '#bfefff'; g.lineWidth = 7; g.fillStyle = '#bfefff';
    g.beginPath(); g.ellipse(300, 145, 40, 50, 0, 0, 7); g.stroke();
    for (let i = 0; i < 22; i++) { g.fillRect(294, 205 + i * 13, 12, 8); }
    g.lineWidth = 5; for (let i = 0; i < 7; i++) { const y = 262 + i * 24; g.beginPath(); g.ellipse(300, y + 18, 80 - i * 2, 26, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); g.beginPath(); g.ellipse(300, y + 18, 80 - i * 2, 26, 0, Math.PI * 0.05 + Math.PI, Math.PI * 1.95, true); }
    g.lineWidth = 8; for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(300 + sx * 12, 240); g.quadraticCurveTo(300 + sx * 60, 228, 300 + sx * 104, 246); g.stroke(); }  // clavicles
    for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(300 + sx * 112, 255); g.lineTo(300 + sx * 120, 390); g.stroke(); g.beginPath(); g.moveTo(300 + sx * 120, 400); g.lineTo(300 + sx * 118, 530); g.stroke(); }  // arms
    g.lineWidth = 9; g.beginPath(); g.moveTo(232, 470); g.quadraticCurveTo(300, 560, 368, 470); g.quadraticCurveTo(300, 500, 232, 470); g.stroke(); // pelvis
    for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(300 + sx * 46, 520); g.lineTo(300 + sx * 40, 700); g.stroke(); g.beginPath(); g.ellipse(300 + sx * 40, 712, 13, 11, 0, 0, 7); g.stroke(); g.beginPath(); g.moveTo(300 + sx * 40, 724); g.lineTo(300 + sx * 38, 870); g.stroke(); }
    g.restore();
  };
  body(false);
  g.save(); g.beginPath(); g.rect(0, y0, 600, y1 - y0); g.clip(); body(true); g.restore();
  // range brackets
  if (mode !== 'full') {
    g.strokeStyle = '#ffd25a'; g.lineWidth = 3; g.setLineDash([12, 8]); g.strokeRect(150, y0, 300, y1 - y0); g.setLineDash([]);
    g.fillStyle = '#ffd25a'; g.font = 'bold 18px Consolas, monospace'; g.textAlign = 'left'; g.fillText('RANGE', 156, y0 - 8);
  }
  // scan line
  const sy = y0 + ((f * 4) % Math.max(1, y1 - y0)); g.fillStyle = 'rgba(95,208,255,.16)'; g.fillRect(0, sy - 6, 600, 12);
  // the shards
  const shard = (x, y, size, ring) => {
    const gl = g.createRadialGradient(x, y, 0, x, y, size * 4.5); gl.addColorStop(0, `rgba(255,255,255,${0.95 * k})`); gl.addColorStop(0.25, `rgba(150,245,255,${0.7 * k})`); gl.addColorStop(1, 'rgba(150,245,255,0)');
    g.fillStyle = gl; g.fillRect(x - size * 5, y - size * 5, size * 10, size * 10);
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x - size, y + size * 0.4); g.lineTo(x + size * 0.3, y - size); g.lineTo(x + size, y + size * 0.6); g.closePath(); g.fill();
    if (ring) { g.strokeStyle = `rgba(255,80,80,${0.6 + 0.4 * Math.sin(f * 0.25)})`; g.lineWidth = 4; g.beginPath(); g.arc(x, y, size * 4 + 4 * Math.sin(f * 0.25), 0, 7); g.stroke(); }
  };
  if (mode === 'full' || mode === 'upper') shard(222, 240, 10, mode === 'upper');
  if (mode === 'lower') shard(184, 498, 9, true);
  // scale bar + footer
  g.fillStyle = '#3a8fb8'; g.font = '16px Consolas, monospace'; g.textAlign = 'left'; g.fillText('R', 20, Hs / 2); g.textAlign = 'right'; g.fillText('L', 580, Hs / 2);
  g.setTransform(1, 0, 0, 1, 0, 0);
}

/** bedside monitor: scrolling ECG + numbers */
export function ecg(g, W, H, f, hr = 72) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#06120c'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#123824'; g.lineWidth = 1; for (let x = 0; x < W; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  const per = Math.round(30 * 60 / hr), wave = (x) => { const ph = ((x + f * 6) / (per * 6)) % 1; return ph < 0.04 ? -0.2 * Math.sin(ph / 0.04 * Math.PI) : ph < 0.07 ? 1.0 * Math.sin((ph - 0.04) / 0.03 * Math.PI) : ph < 0.1 ? -0.35 * Math.sin((ph - 0.07) / 0.03 * Math.PI) : ph < 0.3 ? 0.18 * Math.sin((ph - 0.1) / 0.2 * Math.PI) : 0; };
  g.strokeStyle = '#5dff9a'; g.lineWidth = 4; g.beginPath(); for (let x = 0; x < W * 0.68; x += 3) { const y = H * 0.42 - wave(x) * H * 0.26; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  g.fillStyle = '#5dff9a'; g.font = `bold ${H * 0.3 | 0}px Consolas, monospace`; g.textAlign = 'right'; g.fillText(String(hr), W - 14, H * 0.42);
  g.font = `${H * 0.11 | 0}px Consolas, monospace`; g.fillText('HR', W - 14, H * 0.12);
  g.fillStyle = '#67d7ff'; g.font = `bold ${H * 0.2 | 0}px Consolas, monospace`; g.fillText('98%', W - 14, H * 0.8); g.textAlign = 'left'; g.fillText('SpO2', 14, H * 0.8);
}

/** laptop: cost spreadsheet + a decision tree. total blinks "???" */
export function laptop(g, W, H, f) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#f4f7fb'; g.fillRect(0, 0, W, H);
  const s = W / 800; g.scale(s, s);
  g.fillStyle = '#1f6f4a'; g.fillRect(0, 0, 800, 34); g.fillStyle = '#ffffff'; g.font = `bold 18px ${TH}`; g.textAlign = 'left'; g.fillText('ต้นทุนของความผิดพลาด.xlsx', 14, 23);
  // grid
  const rows = [['รายการ', 'ครั้ง', 'บาท'], ['ผ่าตัดครั้งที่ 1', '1', '?'], ['ผ่าตัดครั้งที่ 2', '1', '?'], ['CT', '2', '?'], ['ขาดงาน (วัน)', '?', '?'], ['รวม', '', '???']];
  const x0 = 20, cw = [190, 60, 100], rh = 40, ty = 54;
  rows.forEach((r, i) => { let x = x0; r.forEach((t, j) => { g.fillStyle = i === 0 ? '#dfe8f2' : i === rows.length - 1 ? '#fff3c4' : '#ffffff'; g.fillRect(x, ty + i * rh, cw[j], rh); g.strokeStyle = '#b8c4d2'; g.lineWidth = 1.5; g.strokeRect(x, ty + i * rh, cw[j], rh);
    g.fillStyle = i === rows.length - 1 && j === 2 ? ((f >> 3) % 2 ? '#c0302c' : '#241726') : '#241726'; g.font = `${i === 0 || i === rows.length - 1 ? 'bold ' : ''}18px ${TH}`; g.textAlign = j ? 'center' : 'left';
    g.fillText(t, j ? x + cw[j] / 2 : x + 8, ty + i * rh + 27); x += cw[j]; }); });
  // decision tree
  const node = (x, y, t, col = '#2f5fa8') => { g.font = `bold 16px ${TH}`; const w = g.measureText(t).width + 22; g.fillStyle = col; g.beginPath(); g.roundRect(x - w / 2, y - 16, w, 32, 8); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(t, x, y + 6); };
  const ln = (a, b, c, d) => { g.strokeStyle = '#7d8aa0'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); };
  ln(600, 90, 520, 170); ln(600, 90, 690, 170); ln(520, 170, 470, 250); ln(520, 170, 570, 250); ln(690, 170, 690, 250);
  node(600, 90, 'แผลจากกระจก'); node(520, 170, 'ตรวจ CT', '#5a3b7a'); node(690, 170, 'ไม่ตรวจ', '#5a3b7a');
  node(470, 250, 'เจอ', '#1f6f4a'); node(570, 250, 'ไม่เจอ', '#c0302c'); node(690, 250, '?', '#7d8aa0');
  g.fillStyle = '#7d8aa0'; g.font = `15px ${TH}`; g.textAlign = 'center'; g.fillText('P = ?', 520, 215); g.fillText('ต้นทุน = ?', 570, 290);
  // tiny cursor
  if ((f >> 4) % 2) { g.fillStyle = '#241726'; g.fillRect(352, ty + 5 * rh + 10, 2, 22); }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
