/* ===== Video 2: frases por escena ===== */
const DUR2 = 70;
const CARA = new Image();
const CARA2 = new Image(), CARA_SOL = new Image();
window.READY = Promise.all([new Promise(r => { CARA.onload = r; CARA.src = CARA_SRC; }), new Promise(r => { CARA2.onload = r; CARA2.src = CARA2_SRC; }), new Promise(r => { CARA_SOL.onload = r; CARA_SOL.src = CARA_SOL_SRC; })]);
// centro de la cara dentro de la foto recortada (512x512)
const FACE_C = [285, 265];

// ella: pinza rosa en el pelo como en la foto
GIRL.head[1] = 'YCCyYYYY'; GIRL.headSmile[1] = 'YCCyYYYY'; GIRL.pal.C = '#ff7aa8';

const easeOutBack = x => { x = clamp(x, 0, 1); const c1 = 1.7, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
function mix(a, b, k) { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], k))).join(',')})`; }
function planks(seed, cols) { const r = rng(seed), o = document.createElement('canvas'); o.width = 16; o.height = 16; const c = o.getContext('2d');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { c.fillStyle = (y % 4 === 3) ? cols[2] : (r() < .5 ? cols[0] : cols[1]); c.fillRect(x, y, 1, 1); }
  for (let y = 0; y < 16; y += 4) { c.fillStyle = cols[2]; c.fillRect(((y / 4) % 2) * 8 + 3, y, 1, 3); } return o; }
const T_PLANK = planks(8, ['#b8894f', '#a97c46', '#7d5a30']);
const T_PLANK_D = planks(9, ['#6b4a2c', '#5f4126', '#3f2a18']);
const T_SAND = noiseTex(10, ['#e8d9a0', '#dccb8c', '#efe2b0'], '#cdb978');
const T_WATER = [0, 1, 2].map(i => noiseTex(20 + i, ['#2f6fd6', '#3b7ee6', '#2a63c4'], '#6aa8f5'));
const T_PINK = noiseTex(30, ['#f48fb1', '#f8a5c2', '#ee7fa7'], null);
const T_GLASS = (() => { const o = document.createElement('canvas'); o.width = 16; o.height = 16; const c = o.getContext('2d'); c.fillStyle = 'rgba(190,230,255,0.25)'; c.fillRect(0, 0, 16, 16); c.fillStyle = '#e8f6ff'; c.fillRect(0, 0, 16, 1); c.fillRect(0, 15, 16, 1); c.fillRect(0, 0, 1, 16); c.fillRect(15, 0, 1, 16); c.fillRect(4, 3, 1, 2); c.fillRect(5, 2, 1, 1); return o; })();

function drawFace(c, x, y, rad, extra) {
  c.save(); c.beginPath(); c.arc(x, y, rad, 0, 7); c.clip();
  const sc = rad * 2 / 512; c.drawImage(CARA_SOL, x - 256 * sc, y - 256 * sc, 512 * sc, 512 * sc);
  if (extra) extra(); c.restore();
}

/* ---------- texto de la canción ---------- */
function lyric(lines, lt, d) {
  if (!lines) return;
  const n = lines.length, fs = n > 2 ? 40 : 46, lh = fs * 1.25, y0 = 1150 - (n - 1) * lh / 2;
  const g = ctx.createLinearGradient(0, 980, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.save(); ctx.globalAlpha = clamp(lt / 0.4, 0, 1) * clamp((d - lt) / 0.35, 0, 1); ctx.fillStyle = g; ctx.fillRect(0, 980, W, H - 980);
  ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  lines.forEach((ln, i) => {
    const a = ease((lt - 0.2 - i * 0.9) / 0.4); if (a <= 0) return;
    ctx.globalAlpha = a * clamp((d - lt) / 0.35, 0, 1);
    const y = y0 + i * lh + (1 - a) * 20;
    ctx.font = `800 ${fs}px ${FONT}`; ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(40,0,30,0.75)'; ctx.strokeText(ln, W / 2, y);
    ctx.fillStyle = '#fff'; ctx.shadowColor = '#ff6fa8'; ctx.shadowBlur = 18; ctx.fillText(ln, W / 2, y); ctx.shadowBlur = 0;
  });
  ctx.restore();
}

/* ---------- letras burbuja ---------- */
function bubbleText(c, text, cx, y, size, t, t0, o = {}) {
  c.save(); c.font = `900 ${size}px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
  const ws = [...text].map(ch => c.measureText(ch).width), tot = ws.reduce((a, b) => a + b, 0) + (text.length - 1) * size * 0.04;
  let x = cx - tot / 2;
  [...text].forEach((ch, i) => {
    const w = ws[i], lc = x + w / 2; x += w + size * 0.04;
    if (ch === ' ') return;
    const k = (t - t0 - i * 0.06) / 0.35; if (k <= 0) return;
    let sc = easeOutBack(k), dy = Math.sin(t * 4 + i * 0.7) * size * 0.06, dx = (o.wind ? Math.sin(t * 2.2 + i * 0.45) * size * 0.1 : 0), al = 1;
    let bubble = 0;
    if (o.rise != null) { const r = t - o.rise - i * 0.07; if (r > 0) { bubble = clamp(r / 0.5, 0, 1); dy -= r * r * 260 + r * 60; dx += Math.sin(r * 6 + i) * 14; al = 1 - clamp((r - 0.3) / 0.4, 0, 1); } }
    c.save(); c.translate(lc + dx, y + dy); c.rotate(Math.sin(t * 3 + i) * 0.06); c.scale(sc, sc);
    if (al > 0) {
      c.globalAlpha = al;
      if (o.depth) { c.lineWidth = size * 0.22; for (let k = o.depth; k >= 1; k--) { const sh = k / o.depth; c.strokeStyle = o.side || '#7a0f3a'; c.fillStyle = o.side || '#7a0f3a'; c.strokeText(ch, -w / 2 + k * 1.6, k * 2.2); c.fillText(ch, -w / 2 + k * 1.6, k * 2.2); } }
      c.lineWidth = size * 0.22; c.strokeStyle = o.stroke || '#c2185b'; c.strokeText(ch, -w / 2, 0);
      const g = c.createLinearGradient(0, -size * 0.8, 0, 0); g.addColorStop(0, o.f1 || '#ffffff'); g.addColorStop(1, o.f2 || '#ffb3d1');
      c.fillStyle = g; c.fillText(ch, -w / 2, 0);
      c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.ellipse(-w * 0.18, -size * 0.58, size * 0.07, size * 0.04, -0.5, 0, 7); c.fill();
    }
    if (bubble > 0) { // la letra se vuelve burbuja
      c.globalAlpha = 1 - clamp((t - o.rise - i * 0.07 - 1.3) / 0.3, 0, 1);
      const br = size * 0.55 * bubble; c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.9)'; c.fillStyle = 'rgba(180,230,255,0.18)';
      c.beginPath(); c.arc(0, -size * 0.35, br, 0, 7); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-br * 0.4, -size * 0.35 - br * 0.45, br * 0.18, br * 0.1, -0.6, 0, 7); c.fill();
    }
    c.restore();
  });
  c.restore();
}

/* ===== 1. Espejo → diamante ===== */
function diamond(c, x, y, s, t) {
  const top = y - 0.55 * s, gir = y - 0.15 * s, bot = y + 0.95 * s;
  const P = { tl: [x - 0.5 * s, top], tr: [x + 0.5 * s, top], gl: [x - s, gir], gr: [x + s, gir], gml: [x - 0.5 * s, gir], gmr: [x + 0.5 * s, gir], gm: [x, gir], b: [x, bot], tm: [x, top] };
  const faces = [[P.gl, P.tl, P.gml], [P.tl, P.tm, P.gm, P.gml], [P.tm, P.tr, P.gmr, P.gm], [P.tr, P.gr, P.gmr], [P.gl, P.gml, P.b], [P.gml, P.gm, P.b], [P.gm, P.gmr, P.b], [P.gmr, P.gr, P.b]];
  const cols = ['#bfefff', '#e8fbff', '#7fd3ff', '#a6e4ff', '#4fb3ff', '#9be0ff', '#d6f6ff', '#3a9ff0'];
  faces.forEach((f, i) => { const k = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.3);
    c.fillStyle = mix(cols[i], '#ffffff', k * 0.55); c.beginPath(); f.forEach(([px, py], j) => j ? c.lineTo(px, py) : c.moveTo(px, py)); c.closePath(); c.fill(); });
  c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 3; c.lineJoin = 'round';
  faces.forEach(f => { c.beginPath(); f.forEach(([px, py], j) => j ? c.lineTo(px, py) : c.moveTo(px, py)); c.closePath(); c.stroke(); });
}
function sparkle(c, x, y, r, col = '#fff') { c.fillStyle = col; c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill(); }
function ornateFrame(c, rx, ry, t) {
  // brillo exterior
  c.save(); c.shadowColor = '#ffd1ec'; c.shadowBlur = 50;
  // festones dorados alrededor
  const N = 30;
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, x = Math.cos(a) * (rx + 22), y = Math.sin(a) * (ry + 22);
    const g = c.createRadialGradient(x - 6, y - 6, 2, x, y, 24); g.addColorStop(0, '#fff6c8'); g.addColorStop(0.6, '#e8b923'); g.addColorStop(1, '#a8740a');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, 22, 0, 7); c.fill(); }
  c.restore();
  // aro principal dorado
  const rg = c.createLinearGradient(-rx, -ry, rx, ry); rg.addColorStop(0, '#fff2b0'); rg.addColorStop(0.3, '#d4a017'); rg.addColorStop(0.55, '#fff6d0'); rg.addColorStop(0.8, '#c08a10'); rg.addColorStop(1, '#fff2b0');
  c.lineWidth = 34; c.strokeStyle = rg; c.beginPath(); c.ellipse(0, 0, rx + 4, ry + 4, 0, 0, 7); c.stroke();
  c.lineWidth = 6; c.strokeStyle = '#ff8fbf'; c.beginPath(); c.ellipse(0, 0, rx - 12, ry - 12, 0, 0, 7); c.stroke();
  // luz que recorre el marco
  const la = t * 2.2; c.lineWidth = 12; c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineCap = 'round'; c.beginPath(); c.ellipse(0, 0, rx + 4, ry + 4, 0, la, la + 0.5); c.stroke();
  // gemas
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8, x = Math.cos(a) * (rx + 4), y = Math.sin(a) * (ry + 4);
    c.fillStyle = i % 2 ? '#ff4d8d' : '#5ee7ff'; c.beginPath(); c.ellipse(x, y, 11, 14, a, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.arc(x - 3, y - 4, 3.5, 0, 7); c.fill();
    c.globalAlpha = Math.max(0, Math.sin(t * 4 + i * 1.7)); sparkle(c, x + 8, y - 10, 12); c.globalAlpha = 1; }
  // corazón en la corona
  const hb = 1 + Math.max(0, Math.sin(t * Math.PI / BEAT * 2)) * 0.12;
  c.save(); c.translate(0, -ry - 46); c.scale(hb, hb); c.fillStyle = '#e8b923'; heartPath(c, 0, -26, 40); c.fill(); c.fillStyle = '#ff3b6b'; heartPath(c, 0, -18, 30); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.ellipse(-12, -8, 7, 4, -0.6, 0, 7); c.fill(); c.restore();
  // lazo abajo
  c.save(); c.translate(0, ry + 40); c.fillStyle = '#ff6fa8';
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-60, -40, -70, 10); c.quadraticCurveTo(-40, 20, 0, 0); c.fill();
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(60, -40, 70, 10); c.quadraticCurveTo(40, 20, 0, 0); c.fill();
  c.fillStyle = '#e0457f'; c.beginPath(); c.arc(0, 0, 14, 0, 7); c.fill(); c.restore();
}
function sMirror(t, d) {
  // fondo soñado con luces bokeh
  const g = ctx.createRadialGradient(W / 2, 560, 50, W / 2, 560, 950); g.addColorStop(0, '#7a2f8a'); g.addColorStop(0.5, '#3d1550'); g.addColorStop(1, '#12061c'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = rng(3);
  for (let i = 0; i < 26; i++) { const x = r() * W + Math.sin(t + i) * 20, y = H - ((t * (20 + r() * 50) + r() * H) % (H + 200)) + 100, rad = 14 + r() * 40;
    const bg = ctx.createRadialGradient(x, y, 0, x, y, rad); const col = ['255,143,191', '255,214,236', '186,140,255', '255,230,150'][i % 4];
    bg.addColorStop(0, `rgba(${col},0.35)`); bg.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill(); }
  // pétalos y corazoncitos cayendo
  for (let i = 0; i < 16; i++) { const x = (r() * W + Math.sin(t * 1.5 + i) * 40), y = ((t * (60 + r() * 60) + r() * H) % (H + 100)) - 50;
    ctx.save(); ctx.translate(x, y); ctx.rotate(t * 2 + i); ctx.globalAlpha = 0.8;
    if (i % 3) { ctx.fillStyle = i % 2 ? '#ff8fbf' : '#ffc2dc'; ctx.beginPath(); ctx.ellipse(0, 0, 9, 5, 0, 0, 7); ctx.fill(); } else { ctx.fillStyle = '#ff3b6b'; heartPath(ctx, 0, -6, 9); ctx.fill(); }
    ctx.restore(); }
  ctx.globalAlpha = 1;
  const cx = W / 2, cy = 560;
  // giro que lo transforma
  const spinK = clamp((t - 2.9) / 1.0, 0, 1), sk = spinK < 0.5 ? 2 * spinK * spinK : 1 - Math.pow(-2 * spinK + 2, 2) / 2;
  const phi = sk * Math.PI * 4, swapped = phi > Math.PI * 2.5;
  const swapT = 2.9 + 0.6; // momento aproximado del cambio
  // rayos de luz detrás
  const rayA = clamp((t - 2.4) / 0.8, 0, 1);
  if (rayA > 0) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 0.6); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) { ctx.rotate(Math.PI / 7); const lg = ctx.createLinearGradient(0, 0, 0, -800); lg.addColorStop(0, `rgba(255,220,250,${0.35 * rayA})`); lg.addColorStop(1, 'rgba(255,220,250,0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-70, -800); ctx.lineTo(70, -800); ctx.lineTo(14, 0); ctx.fill(); }
    ctx.restore(); }
  const enter = easeOutBack(t / 0.9), bob = Math.sin(t * 2.4) * 12;
  const sx = Math.cos(phi) * (spinK > 0 ? 1 : 1) * (0.94 + 0.06 * Math.cos(t * 1.7)), shake = t > 2.4 && t < 2.9 ? Math.sin(t * 70) * 4 : 0;
  ctx.save(); ctx.translate(cx + shake, cy + bob - (1 - ease(t / 0.9)) * 500); ctx.rotate((1 - ease(t / 0.9)) * -1.2 + Math.sin(t * 1.3) * 0.04);
  ctx.scale(sx * enter, enter);
  if (!swapped) {
    const rx = 205, ry = 270;
    ornateFrame(ctx, rx, ry, t);
    ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, rx - 14, ry - 14, 0, 0, 7); ctx.clip();
    ctx.fillStyle = '#f2dff5'; ctx.fillRect(-rx, -ry, 2 * rx, 2 * ry);
    const zoom = 1 + 0.06 * ease((t - 0.8) / 2), sc = (2 * ry / 512) * zoom; ctx.drawImage(CARA2, -256 * sc, -256 * sc, 512 * sc, 512 * sc);
    // tinte rosa suave
    ctx.fillStyle = 'rgba(255,170,220,0.10)'; ctx.fillRect(-rx, -ry, 2 * rx, 2 * ry);
    // niebla que se despeja desde el centro
    const rev = ease((t - 0.5) / 1.1) * 420;
    const fog = ctx.createRadialGradient(0, 0, rev, 0, 0, rev + 160); fog.addColorStop(0, 'rgba(255,240,250,0)'); fog.addColorStop(1, 'rgba(255,240,250,0.97)');
    ctx.fillStyle = fog; ctx.fillRect(-rx, -ry, 2 * rx, 2 * ry);
    // destellos de cristal
    for (let k = 0; k < 2; k++) { const p = ((t + k * 1.1) % 2.2) / 2.2, x = lerp(-450, 450, p);
      ctx.fillStyle = 'rgba(255,255,255,0.42)'; ctx.beginPath(); ctx.moveTo(x, -ry); ctx.lineTo(x + 60, -ry); ctx.lineTo(x - 140, ry); ctx.lineTo(x - 200, ry); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.moveTo(x + 80, -ry); ctx.lineTo(x + 100, -ry); ctx.lineTo(x - 100, ry); ctx.lineTo(x - 120, ry); ctx.fill(); }
    const rs = rng(4); for (let i = 0; i < 6; i++) { const p = rs() * 6; ctx.globalAlpha = Math.max(0, Math.sin(t * 3 + p)); sparkle(ctx, (rs() - 0.5) * 300, (rs() - 0.5) * 420, 10 + rs() * 10); } ctx.globalAlpha = 1;
    // brillo blanco al cargar el giro
    ctx.fillStyle = `rgba(255,255,255,${clamp((t - 2.6) / 0.9, 0, 0.9)})`; ctx.fillRect(-rx, -ry, 2 * rx, 2 * ry);
    ctx.restore();
  } else {
    ctx.shadowColor = '#9be8ff'; ctx.shadowBlur = 70; const pop = 1 + 0.08 * Math.sin(t * 2.5); diamond(ctx, 0, 30, 250 * pop, t); ctx.shadowBlur = 0;
    // destellos arcoíris en las caras
    for (let i = 0; i < 5; i++) { const p = i * 1.3; ctx.globalAlpha = Math.max(0, Math.sin(t * 4 + p)); sparkle(ctx, Math.cos(p * 2) * 150, Math.sin(p * 3) * 90 + 10, 16 + i * 3, ['#fff', '#ffe08a', '#ffc2f0', '#b8f3ff', '#fff'][i]); } ctx.globalAlpha = 1;
  }
  ctx.restore();
  // anillo de chispas que gira alrededor
  if (t > 0.9) { ctx.save(); ctx.translate(cx, cy + bob); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2 + t * 1.4, rr2 = swapped ? 330 : 300;
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 5 + i); sparkle(ctx, Math.cos(a) * rr2 * 0.95, Math.sin(a) * rr2 * 1.15, 7 + (i % 3) * 3, i % 2 ? '#ffd6ec' : '#fff6c8'); } ctx.restore(); ctx.globalAlpha = 1; }
  // explosión de chispas y onda al transformarse
  if (swapped) { const lt = t - swapT; if (lt > 0 && lt < 1.6) { const rp = rng(6);
    for (let i = 0; i < 46; i++) { const a = rp() * 6.28, v = 300 + rp() * 600, x = cx + Math.cos(a) * v * lt, y = cy + Math.sin(a) * v * lt + 200 * lt * lt;
      ctx.globalAlpha = Math.max(0, 1 - lt / 1.4); sparkle(ctx, x, y, 8 + rp() * 12, ['#fff', '#9be8ff', '#ffd6ec', '#ffe08a'][i % 4]); }
    ctx.globalAlpha = Math.max(0, 1 - lt / 0.8); ctx.strokeStyle = '#fff'; ctx.lineWidth = 10 * (1 - lt / 0.8) + 1; ctx.beginPath(); ctx.arc(cx, cy, 40 + lt * 700, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
    // mini diamantes orbitando
    for (let i = 0; i < 5; i++) { const a = t * 1.2 + i * 1.256; ctx.save(); ctx.globalAlpha = ease((t - swapT - 0.3) / 0.5); diamond(ctx, cx + Math.cos(a) * 300, cy + Math.sin(a) * 120 + 40, 26, t + i); ctx.restore(); } ctx.globalAlpha = 1; }
  // destello del cambio
  const fl = 1 - Math.abs(t - swapT) / 0.22; if (fl > 0) { ctx.globalAlpha = fl; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
}

/* ===== 2. Corazón de bloques que se rompe y otro lo abraza ===== */
const MCH = ['.KK...KK.', 'KRRK.KRRK', 'KRWRKRRRK', 'KRRRRRRrK', '.KRRRRrK.', '..KRRrK..', '...KrK...', '....K....'];
const T_H1 = tex(MCH, { K: '#1a0a0a', R: '#e0202e', r: '#9e1220', W: '#ffffff' });
const T_H2 = tex(MCH, { K: '#1a0a0a', R: '#e0202e', r: '#9e1220', W: '#ffffff' });
const CRACK = [[4.5, 1], [3.8, 2.6], [5, 4], [4, 5.4], [4.5, 8]];
function sHearts(t, d) {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const warm = ease((t - 5.4) / 1);
  const sp = ease(t / 0.8);
  // foco de luz
  ctx.save(); ctx.globalAlpha = sp; const lg = ctx.createLinearGradient(0, 0, 0, 900);
  lg.addColorStop(0, mix('#fff7d6', '#ffc2dc', warm).replace('rgb', 'rgba').replace(')', ',0.55)')); lg.addColorStop(1, 'rgba(255,255,255,0.03)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(W / 2 - 40, 0); ctx.lineTo(W / 2 + 40, 0); ctx.lineTo(W / 2 + 330, 900); ctx.lineTo(W / 2 - 330, 900); ctx.fill();
  const fg = ctx.createRadialGradient(W / 2, 900, 10, W / 2, 900, 330); fg.addColorStop(0, 'rgba(255,240,220,0.35)'); fg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = fg; ctx.beginPath(); ctx.ellipse(W / 2, 900, 330, 60, 0, 0, 7); ctx.fill();
  ctx.restore();
  const s = 22, hw = 9 * s, hh = 8 * s;
  const hugK = ease((t - 4.9) / 0.6);
  const h1x = lerp(W / 2, W / 2 - 95, ease((t - 4) / 1)), h1y = 600;
  const beat = 1 + Math.max(0, Math.sin(t * Math.PI / BEAT * 2)) * 0.05 * (t < 1.4 || t > 5.4 ? 1 : 0);
  const split = ease((t - 2.2) / 0.5) * (1 - hugK);
  const tremble = t > 2.7 && t < 4.9 ? Math.sin(t * 60) * 2 : 0;
  ctx.imageSmoothingEnabled = false;
  // corazón 2 detrás (llega y abraza)
  const h2x = lerp(W + 200, W / 2 + 95, ease((t - 4) / 1.1)), h2y = 600;
  if (t > 4) { ctx.save(); ctx.translate(h2x, h2y); ctx.scale(beat, beat); ctx.drawImage(T_H2, -hw / 2, -hh / 2, hw, hh); ctx.restore(); }
  // corazón 1 (con grieta y mitades)
  ctx.save(); ctx.translate(h1x + tremble, h1y); ctx.scale(beat * ease(t / 0.7), beat * ease(t / 0.7));
  const half = (side) => { ctx.save();
    ctx.translate(side * split * 26, split * 10); ctx.rotate(side * split * 0.18);
    ctx.beginPath(); const ex = side < 0 ? -1 : 10; ctx.moveTo((ex) * s - hw / 2, -s - hh / 2); ctx.lineTo(4.5 * s - hw / 2, -s - hh / 2);
    CRACK.forEach(([x, y]) => ctx.lineTo(x * s - hw / 2, y * s - hh / 2)); ctx.lineTo(4.5 * s - hw / 2, 9 * s - hh / 2); ctx.lineTo(ex * s - hw / 2, 9 * s - hh / 2); ctx.closePath(); ctx.clip();
    ctx.drawImage(T_H1, -hw / 2, -hh / 2, hw, hh); ctx.restore(); };
  half(-1); half(1);
  // grieta que crece
  const ck = clamp((t - 1.4) / 0.8, 0, 1) * (1 - hugK);
  if (ck > 0 && split < 0.05) { ctx.strokeStyle = '#1a0a0a'; ctx.lineWidth = 7; ctx.lineJoin = 'miter'; ctx.beginPath(); const n = ck * (CRACK.length - 1);
    for (let i = 0; i <= Math.floor(n); i++) { const [x, y] = CRACK[i]; i ? ctx.lineTo(x * s - hw / 2, y * s - hh / 2) : ctx.moveTo(x * s - hw / 2, y * s - hh / 2); }
    const i = Math.floor(n); if (i < CRACK.length - 1) { const f = n - i, [x1, y1] = CRACK[i], [x2, y2] = CRACK[i + 1]; ctx.lineTo(lerp(x1, x2, f) * s - hw / 2, lerp(y1, y2, f) * s - hh / 2); } ctx.stroke(); }
  ctx.restore();
  // pedacitos que caen
  if (t > 2.2 && t < 5) { const r = rng(9); for (let i = 0; i < 8; i++) { const lt = t - 2.2 - r() * 0.6; if (lt < 0) continue; ctx.fillStyle = r() < .5 ? '#e0202e' : '#9e1220';
    ctx.fillRect(h1x + (r() - 0.5) * 60 + lt * (r() - 0.5) * 80, h1y + 40 + lt * lt * 300, 10, 10); } }
  // brillos al final
  if (t > 5.4) { const r = rng(12); for (let i = 0; i < 14; i++) { const lt = t - 5.4 - r() * 1; if (lt < 0) continue; ctx.globalAlpha = Math.max(0, 1 - lt / 1.2); pixHeart(ctx, W / 2 + (r() - 0.5) * 420, 520 - lt * 140 + (r() - 0.5) * 100, 4 + Math.floor(r() * 3), r() < .5 ? '#ff3b6b' : '#ff8fbf'); } ctx.globalAlpha = 1; }
}

/* ===== 3. Los corazones abrazados se iluminan y suben al cielo ===== */
function hugHearts(c, beat) {
  c.save(); c.scale(beat, beat); c.imageSmoothingEnabled = false;
  c.drawImage(T_H2, 95 - 99, -88, 198, 176);
  c.drawImage(T_H1, -95 - 99, -88, 198, 176);
  c.restore();
}
function sRoom(t, d) {
  const lit = ease((t - 0.4) / 1.2), up = ease((t - 1.7) / 3);
  // negro -> cielo rosa
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.globalAlpha = lit; const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ff9ccf'); g.addColorStop(1, '#ffd9ec'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
  // foco (se desvanece con la luz rosa)
  ctx.save(); ctx.globalAlpha = 1 - lit; const lg = ctx.createLinearGradient(0, 0, 0, 900); lg.addColorStop(0, 'rgba(255,194,220,0.55)'); lg.addColorStop(1, 'rgba(255,255,255,0.03)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(W / 2 - 40, 0); ctx.lineTo(W / 2 + 40, 0); ctx.lineTo(W / 2 + 330, 900); ctx.lineTo(W / 2 - 330, 900); ctx.fill(); ctx.restore();
  // nubes que pasan hacia abajo mientras suben
  const r = rng(14); ctx.globalAlpha = lit;
  for (let i = 0; i < 10; i++) { const x = r() * W, y = ((r() * H + up * 1600 + t * 160 * up) % (H + 200)) - 100, w = 3 + Math.floor(r() * 4);
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(Math.round(x), Math.round(y), w * 30, 30); ctx.fillRect(Math.round(x + 30), Math.round(y - 22), (w - 2) * 30, 22); }
  ctx.globalAlpha = 1;
  // líneas de velocidad
  if (up > 0.05) { ctx.strokeStyle = `rgba(255,255,255,${0.7 * up})`; ctx.lineWidth = 4; const rr2 = rng(15); for (let i = 0; i < 14; i++) { const x = rr2() * W, y = (rr2() * H + t * 900) % H; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 80); ctx.stroke(); } }
  const cx = W / 2 + Math.sin(t * 2.2) * 25 * up, cy = 600 - up * 230 + Math.sin(t * 3) * 6 * up;
  // resplandor rosa desde los corazones
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; const pulse = 1 + Math.sin(t * 5) * 0.05;
  const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, 700 * lit * pulse + 1); rg.addColorStop(0, 'rgba(255,120,200,0.75)'); rg.addColorStop(1, 'rgba(255,80,160,0)'); ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H); ctx.restore();
  // estela de corazoncitos
  if (up > 0) { const r2 = rng(13); for (let i = 0; i < 16; i++) { const lt = t - 1.7 - r2() * 3.2; if (lt < 0 || lt > 1.4) continue; ctx.globalAlpha = 1 - lt / 1.4;
    pixHeart(ctx, cx + (r2() - 0.5) * 220, cy + 110 + lt * 260, 4 + Math.floor(r2() * 2), r2() < .5 ? '#ff3b6b' : '#ffffff'); } ctx.globalAlpha = 1; }
  // los corazones abrazados
  const beat = 1 + Math.max(0, Math.sin(t * Math.PI / BEAT * 2)) * 0.05;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.sin(t * 2.2) * 0.07 * up); ctx.scale(1 - 0.25 * up, 1 - 0.25 * up); hugHearts(ctx, beat); ctx.restore();
  for (let i = 0; i < 10; i++) { const a = t * 2 + i * 0.63; ctx.globalAlpha = lit; sparkle(ctx, cx + Math.cos(a) * 190, cy + Math.sin(a) * 140, 9); } ctx.globalAlpha = 1;
}

/* ===== 4. Avión de bloques con zoom a la cabina ===== */
function plane(c, x, y, u, t) {
  c.save(); c.translate(x, y);
  const B = (bx, by, col, w = 1, h = 1) => { c.fillStyle = col; c.fillRect(Math.round(bx * u), Math.round(by * u), Math.ceil(w * u), Math.ceil(h * u)); };
  B(-6, -3, '#d62839', 1, 2); B(-5, -2, '#d62839', 1, 1);
  // pilotos dentro de la cabina
  const hs = u * 0.15; pix(c, 0.4 * u, -2.75 * u, hs, BOY.head, BOY.pal); pix(c, 2.3 * u, -2.75 * u, hs, GIRL.headSmile, GIRL.pal);
  c.globalAlpha = 0.35; B(0, -2.9, '#bfe8ff', 4, 1.9); c.globalAlpha = 1; c.strokeStyle = '#555'; c.lineWidth = u * 0.12; c.strokeRect(0, -2.9 * u, 4 * u, 1.9 * u);
  c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(0.2 * u, -2.7 * u, 0.15 * u, 0.6 * u);
  B(-6, -1, '#f4f4f4', 13, 1); B(-6, 0, '#d62839', 13, 1); B(-6, 1, '#d4d4d4', 13, 1);
  for (let i = -5; i < 6; i += 2) B(i, -0.8, '#9fd8ff', 0.5, 0.5);
  B(7, -1, '#8a8a8a', 1, 3);
  const pr = Math.abs(Math.cos(t * 40)); c.fillStyle = '#333'; c.fillRect(8.1 * u, (0.5 - 2.6 * pr) * u, 0.35 * u, 5.2 * pr * u); B(8, 0, '#222', 0.5, 1);
  B(-2, 1.4, '#b51f2e', 6, 0.7); B(-2, 1.4, '#e04454', 6, 0.25);
  B(-1, 2.1, '#333', 0.5, 0.9); B(4, 2.1, '#333', 0.5, 0.9);
  c.restore();
}
function sPlane(t, d) {
  const inside = ease((t - 3.4) / 0.5);
  if (inside < 1) {
    ctx.save();
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#6ec6ff'); g.addColorStop(1, '#ffc6e2'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const u = 34, px = lerp(-400, W / 2, ease(t / 2.2)), py = 600 + Math.sin(t * 2) * 14;
    const z = 1 + 6 * ease((t - 2.4) / 1.3) ** 2;
    const fx = px + 2 * u, fy = py - 1.9 * u;
    ctx.translate(W / 2, 600); ctx.scale(z, z); ctx.translate(-lerp(W / 2, fx, ease((t - 2.2) / 0.6)), -lerp(600, fy, ease((t - 2.2) / 0.6)));
    const r = rng(16); for (let i = 0; i < 9; i++) { const x = ((r() * W * 1.5 - t * 160 * (0.5 + r())) % (W + 400) + W + 400) % (W + 400) - 200, y = r() * H, w = 3 + Math.floor(r() * 4);
      ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fillRect(Math.round(x), Math.round(y), w * 30, 30); ctx.fillRect(Math.round(x + 30), Math.round(y - 22), (w - 2) * 30, 22); }
    plane(ctx, px, py, u, t);
    // estela de corazones
    for (let i = 1; i < 8; i++) { ctx.globalAlpha = 1 - i / 8; pixHeart(ctx, px - 7 * u - i * 46, py + Math.sin(t * 4 + i) * 10, 4); } ctx.globalAlpha = 1;
    ctx.restore();
  }
  if (inside > 0) {
    ctx.save(); ctx.globalAlpha = inside;
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#5bb8ff'); g.addColorStop(1, '#ffd0e6'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const r = rng(17); for (let i = 0; i < 8; i++) { const x = ((r() * W * 2 - t * 500) % (W + 400) + W + 400) % (W + 400) - 200, y = 100 + r() * 600, w = 3 + Math.floor(r() * 3);
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(Math.round(x), Math.round(y), w * 40, 40); }
    // pilotos con gafas
    const shake = Math.sin(t * 30) * 2;
    [[BOY, W / 2 - 140, false], [GIRL, W / 2 + 140, true]].forEach(([ch, x, sm]) => {
      const s = 20, hy = 470 + shake;
      if (ch === GIRL) { ctx.fillStyle = GIRL.hairD; ctx.fillRect(x - 5 * s, hy + 2 * s, 10 * s, 12 * s); }
      pix(ctx, x - 4 * s, hy + 8 * s, s, ch.torso.slice(0, 7), ch.pal);
      if (ch === GIRL) { ctx.fillStyle = GIRL.hair; ctx.fillRect(x - 5 * s, hy, 10 * s, 3 * s); }
      pix(ctx, x - 4 * s, hy, s, sm || t > 4.4 ? ch.headSmile : ch.head, ch.pal);
      pix(ctx, x - 4 * s, hy + 1 * s, s, ['bbbbbbbb', '.LLb.LL.'], { b: '#5a3b22', L: '#7fd3ff' });
      // gorro de piloto
      pix(ctx, x - 4.5 * s, hy - 1 * s, s, ['.ppppppp.', 'ppppppppp'], { p: '#7a4f2a' });
    });
    // cabina
    ctx.fillStyle = '#3c3f46'; ctx.fillRect(0, 0, W, 90); ctx.fillRect(0, 0, 50, H); ctx.fillRect(W - 50, 0, 50, H); ctx.fillRect(W / 2 - 14, 0, 28, 380);
    ctx.fillStyle = '#55595f'; ctx.fillRect(0, 880, W, H - 880); ctx.fillStyle = '#2b2d31'; ctx.fillRect(0, 870, W, 20);
    [[150, 980], [290, 980], [430, 980], [570, 980]].forEach(([x, y], i) => { ctx.fillStyle = '#222'; ctx.fillRect(x - 46, y - 46, 92, 92); ctx.fillStyle = '#eaeaea'; ctx.beginPath(); ctx.arc(x, y, 38, 0, 7); ctx.fill();
      ctx.strokeStyle = '#d62839'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x, y); const a = t * (1 + i) + i; ctx.lineTo(x + Math.cos(a) * 30, y + Math.sin(a) * 30); ctx.stroke(); });
    if (t > 4.3) { const rr2 = rng(18); for (let i = 0; i < 8; i++) { const lt = t - 4.3 - rr2() * 1.2; if (lt < 0) continue; ctx.globalAlpha = inside * Math.max(0, 1 - lt / 1.5); pixHeart(ctx, W / 2 + (rr2() - 0.5) * 200, 420 - lt * 130, 5); } }
    ctx.restore();
  }
}

/* ===== 5. Playa de bloques ===== */
function sBeach(t, d) {
  const g = ctx.createLinearGradient(0, 0, 0, 740); g.addColorStop(0, '#4fb6ff'); g.addColorStop(1, '#bfe9ff'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, 740);
  ctx.fillStyle = 'rgba(255,250,200,0.5)'; ctx.fillRect(500, 110, 140, 140); ctx.fillStyle = '#fff8c4'; ctx.fillRect(525, 135, 90, 90);
  const r = rng(19); for (let i = 0; i < 5; i++) { const w = 3 + Math.floor(r() * 3), y = 280 + r() * 260, x = ((r() * W + t * 18) % (W + 300)) - 150; ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fillRect(Math.round(x), Math.round(y), w * 32, 32); }
  // gaviotas
  for (let i = 0; i < 3; i++) { const x = ((t * 60 + i * 260) % (W + 100)) - 50, y = 360 + i * 50 + Math.sin(t * 3 + i) * 8; pix(ctx, x, y, 5, ['K.....K', '.K...K.', '..K.K..', '...K...'], { K: '#333' }); }
  // mar
  for (let y = 720; y < 1008; y += BS) for (let x = 0; x < W; x += BS) block(ctx, T_WATER[(Math.floor(t * 3) + x / BS + y / BS) % 3], x, y, BS);
  // espuma
  for (let x = 0; x < W; x += 12) { const fy = 990 + Math.round(Math.sin(t * 3 + x * 0.03) * 2) * 6; ctx.fillStyle = '#ffffff'; ctx.fillRect(x, fy, 12, 12); }
  for (let y = 1008; y < H; y += BS) for (let x = 0; x < W; x += BS) block(ctx, T_SAND, x, y, BS);
  // palmera
  const tx = 48; for (let i = 1; i <= 7; i++) block(ctx, T_WOOD, tx + Math.floor(i / 3) * 12, 1008 - i * BS, BS);
  const ty = 1008 - 8 * BS; [[-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [0, -1], [-3, 1], [3, 1], [0, 1]].forEach(([dx, dy]) => block(ctx, T_LEAF, tx + 24 + dx * BS, ty + dy * BS, BS));
  // sombrilla
  ctx.fillStyle = '#eee'; ctx.fillRect(608, 820, 12, 190);
  for (let i = -3; i <= 2; i++) { ctx.fillStyle = i % 2 ? '#ff4d6d' : '#fff'; ctx.fillRect(614 + i * 40, 790 + Math.abs(i + 0.5) * 8, 40, 36); }
  // castillo de arena
  pix(ctx, 520, 952, 8, ['S.S.S.S', 'SSSSSSS', 'SSSDSSS', 'SSSDSSS'], { S: '#d9c27c', D: '#8a6d3b' });
  const bob = Math.abs(Math.sin(t * Math.PI / BEAT)) * -5;
  const wave = Math.sin(t * 10) * 0.3;
  blockChar(ctx, BOY, W / 2 - 80, 1008, 10, { armR: -2.6 + wave, bob, smile: true });
  blockChar(ctx, GIRL, W / 2 + 70, 1008, 10, { armL: 0.5, bob, smile: true });
  if (t > 1.5) { const k = ease((t - 1.5) / 0.4); pixHeart(ctx, W / 2 - 42 * k, 560 + Math.sin(t * 4) * 6, 12 * k); }
}

/* ===== 6. Sol con su carita ===== */
function sSun(t, d) {
  const k = ease(t / 3);
  const g = ctx.createLinearGradient(0, 0, 0, 1000); g.addColorStop(0, mix('#0b1240', '#5ec2ff', k)); g.addColorStop(0.7, mix('#3a2a6b', '#ffd0a0', k)); g.addColorStop(1, mix('#5a2a50', '#fff0c4', k));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = rng(22); ctx.globalAlpha = 1 - k; for (let i = 0; i < 60; i++) { ctx.fillStyle = '#fff'; ctx.fillRect(r() * W, r() * 700, 3, 3); } ctx.globalAlpha = 1;
  const sx = W / 2, sy = lerp(1050, 470, ease(t / 2.6)), R = 160;
  // rayos
  ctx.save(); ctx.translate(sx, sy); ctx.rotate(t * 0.4); ctx.globalAlpha = 0.85 * ease(t / 1.2);
  for (let i = 0; i < 16; i++) { ctx.rotate(Math.PI / 8); ctx.fillStyle = i % 2 ? '#ffd23f' : '#ffb703'; ctx.beginPath(); ctx.moveTo(-20, -R - 14); ctx.lineTo(0, -R - 90 - (i % 2) * 40 - Math.sin(t * 4 + i) * 10); ctx.lineTo(20, -R - 14); ctx.fill(); }
  ctx.restore();
  const gl = ctx.createRadialGradient(sx, sy, R * 0.8, sx, sy, R * 3); gl.addColorStop(0, 'rgba(255,220,100,0.6)'); gl.addColorStop(1, 'rgba(255,200,80,0)'); ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(sx, sy, R + 16, 0, 7); ctx.fill();
  drawFace(ctx, sx, sy, R, () => { ctx.fillStyle = 'rgba(255,190,60,0.16)'; ctx.fillRect(sx - R, sy - R, 2 * R, 2 * R); });
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(sx, sy, R + 6, 0, 7); ctx.stroke();
  // colinas que se iluminan
  const hill = (seed, base, c1, c2, amp) => { const rr2 = rng(seed); ctx.fillStyle = mix(c1, c2, k); for (let x = 0; x < W; x += 24) { const h = base - Math.floor(rr2() * amp) * 24; ctx.fillRect(x, h, 24, H - h); } };
  hill(23, 900, '#1d1540', '#7fc46a', 5); hill(24, 980, '#120d2a', '#5fae3c', 3);
  for (let x = 0; x < W; x += BS) for (let y = 1040; y < H; y += BS) { block(ctx, y === 1040 ? T_GRASS : T_DIRT, x, y, BS); }
  ctx.fillStyle = `rgba(10,5,30,${0.6 * (1 - k)})`; ctx.fillRect(0, 1040, W, H - 1040);
  blockChar(ctx, BOY, W / 2 - 40, 1040, 4, { smile: true, armR: -0.4 }); blockChar(ctx, GIRL, W / 2 + 20, 1040, 4, { smile: true, armL: 0.4 });
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,200,120,${0.12 * k})`; ctx.fillRect(0, 0, W, H); ctx.restore();
}

/* ===== 7. Viento con letras burbuja ===== */
function sWind(t, d) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#a8e0ff'); g.addColorStop(1, '#ffe3f1'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.lineCap = 'round';
  const r = rng(25);
  for (let i = 0; i < 12; i++) { const y0 = r() * H, sp = 300 + r() * 300, len = 200 + r() * 200, x0 = ((t * sp + r() * 2000) % (W + 800)) - 400;
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 5; ctx.beginPath();
    for (let j = 0; j <= 20; j++) { const x = x0 + j / 20 * len, y = y0 + Math.sin(x * 0.012 + t * 2) * 20; j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke(); const ex = x0 + len; ctx.beginPath(); ctx.arc(ex, y0 + Math.sin(ex * 0.012 + t * 2) * 20 - 18, 18, Math.PI / 2, Math.PI * 2.2); ctx.stroke(); }
  for (let i = 0; i < 18; i++) { const x = ((t * (200 + r() * 200) + r() * 2000) % (W + 100)) - 50, y = r() * H + Math.sin(t * 3 + i) * 40;
    ctx.save(); ctx.translate(x, y); ctx.rotate(t * 3 + i); pix(ctx, -9, -9, 6, r() < .5 ? ['.G.', 'GGG', '.G.'] : ['PP.', 'PPP', '.PP'], { G: '#5fae3c', P: '#ff8fbf' }); ctx.restore(); }
  bubbleText(ctx, 'Me gusta', W / 2, 500, 120, t, 0.2, { wind: true });
  bubbleText(ctx, 'el viento,', W / 2, 640, 120, t, 0.8, { wind: true });
  bubbleText(ctx, 'me gustas tú', W / 2, 880, 96, t, 2.0, { wind: true, stroke: '#7b1fa2', f2: '#e0c3ff' });
}

/* ===== 8. Sueño (avatares estilo Roblox) ===== */
function cloud(c, x, y, s) { [[0, 0, 1], [-0.9, 0.15, 0.7], [0.9, 0.15, 0.7], [-0.45, -0.45, 0.65], [0.45, -0.4, 0.7], [-1.45, 0.35, 0.45], [1.45, 0.35, 0.45], [0, 0.35, 0.8]].forEach(([dx, dy, r]) => { c.beginPath(); c.arc(x + dx * s, y + dy * s, r * s, 0, 7); c.fill(); }); }
function sDream(t, d) {
  const g = ctx.createLinearGradient(0, 0, 0, 1000); g.addColorStop(0, '#2d2a5a'); g.addColorStop(1, '#4b3f80'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, 1000);
  ctx.fillStyle = '#7a5236'; ctx.fillRect(0, 1000, W, H - 1000); for (let x = 0; x < W; x += 90) { ctx.fillStyle = '#6a462d'; ctx.fillRect(x, 1000, 4, H); }
  // ventana con luna
  ctx.fillStyle = '#0f1236'; rr(ctx, 470, 90, 200, 220, 12); ctx.fill(); ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.arc(620, 150, 30, 0, 7); ctx.fill(); ctx.fillStyle = '#0f1236'; ctx.beginPath(); ctx.arc(608, 140, 26, 0, 7); ctx.fill();
  ctx.strokeStyle = '#e8e0ff'; ctx.lineWidth = 10; rr(ctx, 470, 90, 200, 220, 12); ctx.stroke(); ctx.beginPath(); ctx.moveTo(570, 90); ctx.lineTo(570, 310); ctx.moveTo(470, 200); ctx.lineTo(670, 200); ctx.stroke();
  // cama
  ctx.fillStyle = '#8b5a34'; rr(ctx, 60, 860, 620, 150, 18); ctx.fill(); rr(ctx, 50, 760, 40, 260, 10); ctx.fill(); rr(ctx, 650, 820, 40, 200, 10); ctx.fill();
  ctx.fillStyle = '#f5f5ff'; rr(ctx, 90, 880, 570, 60, 16); ctx.fill();
  ctx.fillStyle = '#ffffff'; rr(ctx, 110, 820, 170, 80, 30); ctx.fill();
  const breath = Math.sin(t * 2.2) * 3;
  ctx.save(); ctx.translate(500, 868 + breath * 0.3); ctx.rotate(-Math.PI / 2); avatar(ctx, 'boy', 0, 0, { scale: 0.95, blink: true }); ctx.restore();
  ctx.fillStyle = '#5b7cfa'; rr(ctx, 270, 800 - breath, 390, 150, 24); ctx.fill(); ctx.fillStyle = '#7d97ff';
  for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(320 + i * 75, 870 - breath, 14, 0, 7); ctx.fill(); }
  // Zzz
  ctx.font = `900 42px ${FONT}`; ctx.textAlign = 'center';
  for (let i = 0; i < 3; i++) { const lt = (t + i * 0.7) % 2.1; ctx.globalAlpha = Math.sin(lt / 2.1 * Math.PI); ctx.fillStyle = '#fff'; ctx.fillText('z', 200 + lt * 50 + Math.sin(lt * 4) * 10, 790 - lt * 120); } ctx.globalAlpha = 1;
  // burbujitas del sueño
  [[300, 760, 16, 0.6], [340, 700, 24, 0.9], [380, 630, 34, 1.2]].forEach(([x, y, r, st]) => { const k = easeOutBack((t - st) / 0.35); if (k <= 0) return; ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.arc(x, y + Math.sin(t * 3 + x) * 4, r * k, 0, 7); ctx.fill(); });
  const ck = easeOutBack((t - 1.5) / 0.6);
  if (ck > 0) {
    ctx.save(); ctx.translate(W / 2, 410 + Math.sin(t * 1.6) * 8); ctx.scale(ck, ck);
    ctx.fillStyle = 'rgba(150,120,255,0.35)'; cloud(ctx, 8, 14, 170); ctx.fillStyle = '#ffffff'; cloud(ctx, 0, 0, 170);
    ctx.fillStyle = '#ffe3f1'; ctx.beginPath(); ctx.ellipse(0, 40, 200, 120, 0, 0, 7); ctx.fill();
    avatar(ctx, 'girl', 0, 150, { scale: 0.5, armL: 0.4 + Math.sin(t * 4) * 0.2, armR: -2.4 + Math.sin(t * 6) * 0.3, blink: (Math.floor(t * 10) % 29) === 0 });
    const r = rng(26); for (let i = 0; i < 8; i++) { const a = r() * 6.28, p = r() * 6; ctx.globalAlpha = Math.max(0, Math.sin(t * 3 + p)); sparkle(ctx, Math.cos(a) * 210, 10 + Math.sin(a) * 110, 10, '#ffd23f'); }
    ctx.globalAlpha = 1; ctx.fillStyle = '#ff3b6b'; heartPath(ctx, -170, -20 + Math.sin(t * 3) * 6, 16); ctx.fill(); heartPath(ctx, 170, -40 + Math.cos(t * 3) * 6, 12); ctx.fill();
    ctx.restore();
  }
}

/* ===== 9. Al mar: letras que se vuelven burbujas ===== */
const KELP = [[60, 7], [130, 5], [560, 8], [640, 6], [300, 4]];
function sSea(t, d) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2bb3e6'); g.addColorStop(1, '#062a5a'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) { const x = 60 + i * 130 + Math.sin(t * 0.8 + i) * 40; const lg = ctx.createLinearGradient(0, 0, 0, 1100); lg.addColorStop(0, 'rgba(200,240,255,0.18)'); lg.addColorStop(1, 'rgba(200,240,255,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(x - 30, 0); ctx.lineTo(x + 30, 0); ctx.lineTo(x + 140, 1100); ctx.lineTo(x - 20, 1100); ctx.fill(); }
  ctx.restore();
  for (let x = 0; x < W; x += BS) { block(ctx, T_SAND, x, 1184, BS); block(ctx, T_SAND, x, 1232, BS); }
  KELP.forEach(([x, h], j) => { for (let i = 0; i < h; i++) { const sw = Math.round(Math.sin(t * 2 + i * 0.6 + j) * i * 0.5) * 6; ctx.fillStyle = i % 2 ? '#2e8b3a' : '#3fa64b'; ctx.fillRect(x + sw, 1184 - (i + 1) * 40, 24, 40); } });
  // peces
  for (let i = 0; i < 4; i++) { const dir = i % 2 ? 1 : -1, x = dir > 0 ? ((t * 90 + i * 200) % (W + 120)) - 60 : W - (((t * 90 + i * 200) % (W + 120)) - 60), y = 700 + i * 90 + Math.sin(t * 2 + i) * 10;
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1); pix(ctx, -24, -12, 6, ['O.OOO.', 'OOOOWK', 'O.OOO.'], { O: ['#ff9f1c', '#ffd23f', '#ff6fa8', '#7bdff2'][i], W: '#fff', K: '#111' }); ctx.restore(); }
  // ellos nadando
  const sw = Math.sin(t * 3);
  ctx.save(); ctx.translate(W / 2 - 90, 1040 + Math.sin(t * 2) * 12); ctx.rotate(-0.15); blockChar(ctx, BOY, 0, 0, 6, { walk: t * 4, armR: -2.4 + sw * 0.4, armL: 2.4 - sw * 0.4, smile: true }); ctx.restore();
  ctx.save(); ctx.translate(W / 2 + 90, 1040 + Math.cos(t * 2) * 12); ctx.rotate(0.15); blockChar(ctx, GIRL, 0, 0, 6, { walk: t * 4 + 1, armR: 2.4 + sw * 0.4, armL: -2.4 - sw * 0.4, smile: true }); ctx.restore();
  // burbujas sueltas
  const r = rng(27); for (let i = 0; i < 30; i++) { const x = r() * W + Math.sin(t * 2 + i) * 10, y = H - ((t * (80 + r() * 120) + r() * H) % H), rad = 4 + r() * 10;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.stroke(); }
  bubbleText(ctx, 'Me gusta la mar,', W / 2, 420, 84, t, 0.4, { rise: 3.0, stroke: '#0b4f8a', f2: '#9fe3ff' });
  bubbleText(ctx, 'me gustas tú', W / 2, 540, 84, t, 1.4, { rise: 3.4, stroke: '#0b4f8a', f2: '#ffc2e0' });
  // chapuzón de entrada
  if (t < 0.7) { const k = t / 0.7; ctx.fillStyle = `rgba(255,255,255,${1 - k})`; ctx.fillRect(0, 0, W, H);
    const rr2 = rng(28); for (let i = 0; i < 40; i++) { ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(rr2() * W, H - k * H * (0.8 + rr2()), 6 + rr2() * 20, 0, 7); ctx.stroke(); } }
}

/* ===== 10. Recortes de revistas y periódicos ===== */
let COLLAGE = null;
const FAKE = ['DIARIO', 'NOTICIAS', 'MODA', 'VERANO', 'AMOR', 'EXCLUSIVA', 'HOY', 'ESTRELLAS', 'MÚSICA', 'VIAJES', 'ESPECIAL', 'CORAZÓN', 'TENDENCIAS', 'CINE', 'ÚLTIMA HORA', 'RECETAS'];
function buildCollage() {
  const o = document.createElement('canvas'); o.width = 900; o.height = 1500; const c = o.getContext('2d'); const r = rng(33);
  c.fillStyle = '#d8cfbd'; c.fillRect(0, 0, 900, 1500);
  for (let k = 0; k < 34; k++) {
    const w = 200 + r() * 260, h = 160 + r() * 300, x = r() * 900, y = r() * 1500, typ = Math.floor(r() * 3);
    c.save(); c.translate(x, y); c.rotate((r() - 0.5) * 0.5); c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 12; c.shadowOffsetY = 4;
    const bg = typ === 0 ? '#ece6d6' : typ === 1 ? ['#ff5c8a', '#ffd23f', '#3bceac', '#7b5cff', '#ff9f1c'][Math.floor(r() * 5)] : '#222';
    c.fillStyle = bg; c.fillRect(-w / 2, -h / 2, w, h); c.shadowColor = 'transparent';
    const word = FAKE[Math.floor(r() * FAKE.length)];
    if (typ === 0) { c.fillStyle = '#111'; c.font = `bold 34px "DejaVu Serif", serif`; c.fillText(word, -w / 2 + 12, -h / 2 + 42); c.fillRect(-w / 2 + 10, -h / 2 + 52, w - 20, 3);
      c.fillStyle = '#8a8478'; for (let col = 0; col < 3; col++) for (let ln = 0; ln < (h - 80) / 12; ln++) c.fillRect(-w / 2 + 12 + col * (w - 24) / 3, -h / 2 + 68 + ln * 12, (w - 24) / 3 - 10 - (r() < .15 ? 30 : 0), 5); }
    else if (typ === 1) { c.fillStyle = r() < .5 ? '#fff' : '#111'; c.font = `900 ${40 + r() * 20}px ${FONT}`; c.fillText(word, -w / 2 + 14, -h / 2 + 60);
      c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.arc(w * 0.15, h * 0.12, Math.min(w, h) * 0.28, 0, 7); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.15)'; for (let i = 0; i < 120; i++) { c.beginPath(); c.arc(-w / 2 + r() * w, -h / 2 + r() * h, 2, 0, 7); c.fill(); } }
    else { const gg = c.createLinearGradient(0, -h / 2, 0, h / 2); gg.addColorStop(0, ['#ff9a8b', '#a1c4fd', '#fbc2eb'][Math.floor(r() * 3)]); gg.addColorStop(1, '#2b2340'); c.fillStyle = gg; c.fillRect(-w / 2 + 8, -h / 2 + 8, w - 16, h - 16);
      c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(0, 0, 26, 0, 7); c.fill(); c.fillStyle = '#1a1530'; c.fillRect(-w / 2 + 8, h / 4, w - 16, h / 4 - 8); }
    c.restore();
  }
  COLLAGE = o;
}
const RANSOM_FONTS = [s => `900 ${s}px Inter`, s => `bold ${s}px "DejaVu Serif"`, s => `bold ${s}px "JetBrains Mono"`, s => `bold italic ${s}px FreeSerif`, s => `bold ${s}px "Courier 10 Pitch"`, s => `900 ${s}px "Inter Display"`, s => `bold ${s}px FreeSans`];
const RANSOM_BG = ['#ffffff', '#ffe66d', '#111111', '#ff4d6d', '#f7f1e3', '#a0e7e5', '#c3f0ca', '#ffd6e8'];
function ransomStyle(seed, word) { const r = rng(seed); const s = 70 + Math.floor(r() * 30), font = RANSOM_FONTS[Math.floor(r() * RANSOM_FONTS.length)](s), bg = RANSOM_BG[Math.floor(r() * RANSOM_BG.length)];
  const dark = bg === '#111111' || bg === '#ff4d6d'; const fg = dark ? '#fff' : ['#111', '#d62839', '#1d3fb8', '#111'][Math.floor(r() * 4)];
  const txt = r() < 0.3 ? word.toUpperCase() : word; const jit = []; for (let i = 0; i < 12; i++) jit.push((r() - 0.5) * 10);
  return { s, font, bg, fg, txt, rot: (r() - 0.5) * 0.28, jit, dy: (r() - 0.5) * 20 }; }
function ransomLine(words, y, t, t0, seed, out) {
  const st = words.map((w, i) => ransomStyle(seed + i * 7, w));
  ctx.save(); const ws = st.map(s => { ctx.font = s.font; return ctx.measureText(s.txt).width + 36; }); ctx.restore();
  const gap = 14, tot = ws.reduce((a, b) => a + b, 0) + gap * (ws.length - 1), sc = Math.min(1, 670 / tot);
  let x = W / 2 - tot * sc / 2;
  st.forEach((s, i) => {
    const w = ws[i] * sc, cx = x + w / 2; x += w + gap * sc;
    const k = (t - t0 - i * 0.48) / 0.18; if (k <= 0) return;
    const o = out != null ? ease((t - out - i * 0.04) / 0.3) : 0; if (o >= 1) return;
    ctx.save(); ctx.translate(cx + o * (i % 2 ? 600 : -600), y + s.dy - o * 200); ctx.rotate(s.rot + o * (i % 2 ? 1 : -1)); const z = sc * lerp(1.7, 1, ease(k)); ctx.scale(z, z);
    ctx.font = s.font; const tw = ctx.measureText(s.txt).width, hw = tw / 2 + 18, hh = s.s * 0.62;
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 10; ctx.shadowOffsetX = 4; ctx.shadowOffsetY = 6;
    ctx.fillStyle = s.bg; ctx.beginPath(); const j = s.jit;
    ctx.moveTo(-hw + j[0], -hh + j[1]); ctx.lineTo(0 + j[2], -hh + j[3]); ctx.lineTo(hw + j[4], -hh + j[5]); ctx.lineTo(hw + j[6], hh + j[7]); ctx.lineTo(0 + j[8], hh + j[9]); ctx.lineTo(-hw + j[10], hh + j[11]); ctx.closePath(); ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.fillStyle = s.fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s.txt, 0, 4);
    ctx.restore();
  });
}
function sCollage(t, d) {
  if (!COLLAGE) buildCollage();
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(Math.sin(t * 0.3) * 0.03); const z = 1 + t * 0.012; ctx.scale(z, z); ctx.drawImage(COLLAGE, -450 - t * 6, -750); ctx.restore();
  ctx.fillStyle = 'rgba(20,10,20,0.25)'; ctx.fillRect(0, 0, W, H);
  ransomLine(['¿Qué', 'voy', 'a', 'hacer?'], 520, t, 0.3, 100, 3.95);
  ransomLine(['Je', 'ne', 'sais', 'pas'], 720, t, 2.25, 200, 3.95);
  ransomLine(['¿Qué', 'voy', 'a', 'hacer?'], 520, t, 4.3, 300, null);
  ransomLine(['Je', 'ne', 'sais', 'plus'], 720, t, 6.2, 400, null);
}

/* ===== 11. Espacio con planeta corazón ===== */
function sSpace(t, d) {
  const sk = ease(t / 2);
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, mix('#ff9ccf', '#05030f', sk)); g.addColorStop(1, mix('#ffd9ec', '#120726', sk)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const n1 = ctx.createRadialGradient(150, 300, 0, 150, 300, 400); n1.addColorStop(0, `rgba(160,60,200,${0.35 * sk})`); n1.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = n1; ctx.fillRect(0, 0, W, H);
  const n2 = ctx.createRadialGradient(600, 900, 0, 600, 900, 420); n2.addColorStop(0, `rgba(255,80,150,${0.25 * sk})`); n2.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = n2; ctx.fillRect(0, 0, W, H);
  const r = rng(40);
  for (let i = 0; i < 260; i++) { const x = r() * W, y = (r() * H + t * (10 + r() * 30)) % H, s = r() < 0.1 ? 3 : 2, p = r() * 6; ctx.globalAlpha = sk * (0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + p))); ctx.fillStyle = r() < .2 ? '#ffd6ec' : '#fff'; ctx.fillRect(x, y, s, s); }
  for (let i = 0; i < 10; i++) { const p = r() * 6, x = r() * W, y = r() * 700; ctx.globalAlpha = sk * Math.max(0, Math.sin(t * 2 + p)); sparkle(ctx, x, y, 10 + r() * 8, '#fff6c8'); }
  ctx.globalAlpha = 1;
  // estrella fugaz
  const ft = (t - 3) % 4; if (t > 3 && ft < 0.8) { const fx = lerp(650, 150, ft / 0.8), fy = lerp(80, 330, ft / 0.8); const lg = ctx.createLinearGradient(fx, fy, fx + 160, fy - 80); lg.addColorStop(0, 'rgba(255,255,255,0.95)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = lg; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + 160, fy - 80); ctx.stroke(); }
  // planeta corazón
  const pk = easeOutBack((t - 0.8) / 1.4), pul = 1 + Math.sin(t * Math.PI / BEAT) * 0.03;
  if (pk > 0) {
    ctx.save(); ctx.translate(W / 2, 470); ctx.scale(pk * pul, pk * pul);
    const ring = (front) => { ctx.save(); ctx.rotate(-0.25); ctx.lineWidth = 18; ctx.strokeStyle = 'rgba(255,200,230,0.75)'; ctx.beginPath(); ctx.ellipse(0, 40, 300, 62, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.ellipse(0, 40, 330, 72, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2); ctx.stroke(); ctx.restore(); };
    ring(false);
    ctx.shadowColor = '#ff3b6b'; ctx.shadowBlur = 80;
    const hg = ctx.createRadialGradient(-70, -60, 10, 0, 40, 260); hg.addColorStop(0, '#ffb3c7'); hg.addColorStop(0.45, '#ef2d56'); hg.addColorStop(1, '#6e0c27');
    ctx.fillStyle = hg; heartPath(ctx, 0, -110, 170); ctx.fill(); ctx.shadowBlur = 0;
    ctx.save(); heartPath(ctx, 0, -110, 170); ctx.clip(); ctx.fillStyle = 'rgba(120,10,40,0.35)';
    [[-60, 20, 26], [50, -30, 18], [30, 90, 30], [-20, 130, 14], [90, 40, 12]].forEach(([x, y, rad]) => { ctx.beginPath(); ctx.ellipse(x + Math.sin(t * 0.3) * 6, y, rad, rad * 0.7, 0, 0, 7); ctx.fill(); });
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(-80, -40, 40, 22, -0.6, 0, 7); ctx.fill(); ctx.restore();
    ring(true);
    ctx.restore();
  }
  // ellos flotando
  const cy = lerp(1600, 1240, ease(t / 2.4)) + Math.sin(t * 1.8) * 10;
  blockChar(ctx, BOY, W / 2 - 48, cy, 5, { armR: -0.9, armL: 0.3, smile: true }); blockChar(ctx, GIRL, W / 2 + 48, cy, 5, { armL: 0.9, armR: -0.3, smile: true });
  // mensaje final
  ctx.textAlign = 'center';
  const line = (txt, y, st, fs, col, glow) => { const a = ease((t - st) / 0.8); if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.font = `800 ${fs}px ${FONT}`;
    ctx.shadowColor = glow; ctx.shadowBlur = 24; ctx.fillStyle = col; ctx.fillText(txt, W / 2, y + (1 - a) * 20); ctx.restore(); };
  line('Un año conociéndonos,', 830, 2.4, 50, '#ffffff', '#ff8fbf');
  line('un año que veo las estrellas', 905, 4.2, 40, '#ffe9f3', '#ffffff');
  line('en tus hermosos ojitos,', 955, 5.0, 40, '#ffe9f3', '#ffffff');
  line('te amo mucho mi bebé', 1045, 6.8, 56, '#ff7aa8', '#ff3b6b');
  if (t > 7.4) { const k = easeOutBack((t - 7.4) / 0.5); pixHeart(ctx, W / 2 - 21 * k, 1075, 6 * k); }
}

/* ===== línea de tiempo ===== */
const SEG = [
  [0, 6, sMirror, ['Ojalá tu carita', 'sea un espejo de cristal']],
  [6, 13, sHearts, ['Así me amo un poco,', 'Ojalá si tu corazón', 'se encuentra en soledad']],
  [13, 18, sRoom, ['Me mires a los ojos, eh']],
  [18, 24, sPlane, ['Me gustan los aviones,', 'me gustas tú']],
  [24, 29, sBeach, ['Me gusta viajar,', 'me gustas tú']],
  [29, 34, sSun, ['Me gusta la mañana,', 'me gustas tú']],
  [34, 39, sWind, null],
  [39, 45, sDream, ['Me gusta soñar,', 'me gustas tú']],
  [45, 50, sSea, null],
  [50, 58, sCollage, null],
  [58, 70, sSpace, null],
];
function render2(t) {
  const sg = SEG.find(s => t >= s[0] && t < s[1]) || SEG[SEG.length - 1];
  const lt = t - sg[0], d = sg[1] - sg[0];
  ctx.save(); ctx.globalAlpha = 1; ctx.shadowBlur = 0; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.imageSmoothingEnabled = true;
  sg[2](lt, d); ctx.restore();
  ctx.save(); lyric(sg[3], lt, d); ctx.restore();
  ctx.save();
  let f = 0; if (lt < 0.25 && sg[0] > 0 && sg[2] !== sRoom) f = 1 - lt / 0.25; if (d - lt < 0.25 && sg[1] < DUR2 && sg[2] !== sHearts) f = Math.max(f, 1 - (d - lt) / 0.25);
  const dark = sg[2] === sHearts || SEG[SEG.indexOf(sg) + 1]?.[2] === sHearts && d - lt < 0.25;
  if (f > 0) { ctx.globalAlpha = f; ctx.fillStyle = dark ? '#000' : '#fff'; ctx.fillRect(0, 0, W, H); }
  if (t < 0.5) { ctx.globalAlpha = 1 - t / 0.5; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
  if (t > DUR2 - 1.5) { ctx.globalAlpha = (t - (DUR2 - 1.5)) / 1.5; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
}
window.render = render2; window.DUR = DUR2;
if (!location.search.includes('capture') && !window.NO_AUTO) window.READY.then(() => { const t0 = performance.now(); (function loop() { render2(((performance.now() - t0) / 1000) % DUR2); requestAnimationFrame(loop); })(); });
