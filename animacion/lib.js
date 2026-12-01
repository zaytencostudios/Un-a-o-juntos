const W = 720, H = 1280, DUR = 44;
const cv = document.getElementById('c'); cv.width = W; cv.height = H;
const ctx = cv.getContext('2d');
const BEAT = 60 / 84;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const FONT = 'Inter, "DejaVu Sans", sans-serif';

/* ---------- utilidades de pixel art ---------- */
function pix(c, x, y, s, rows, pal) {
  for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) {
    const k = rows[j][i]; if (k === '.') continue;
    const x0 = Math.round(x + i * s), y0 = Math.round(y + j * s);
    c.fillStyle = pal[k]; c.fillRect(x0, y0, Math.round(x + (i + 1) * s) - x0, Math.round(y + (j + 1) * s) - y0);
  }
}
function tex(rows, pal) {
  const o = document.createElement('canvas'); o.width = rows[0].length; o.height = rows.length;
  pix(o.getContext('2d'), 0, 0, 1, rows, pal); return o;
}
function noiseTex(seed, base, spots, top) {
  const r = rng(seed), o = document.createElement('canvas'); o.width = 16; o.height = 16; const c = o.getContext('2d');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    let col = base[Math.floor(r() * base.length)];
    if (top && (y < 3 || (y < 5 && r() < 0.5))) col = top[Math.floor(r() * top.length)];
    if (spots && r() < 0.08) col = spots;
    c.fillStyle = col; c.fillRect(x, y, 1, 1);
  }
  return o;
}
const T_GRASS = noiseTex(1, ['#8a5a3b', '#7a4e33', '#966645'], '#6b4329', ['#5fae3c', '#4f9a32', '#6cbf45']);
const T_DIRT = noiseTex(2, ['#8a5a3b', '#7a4e33', '#966645'], '#5e3a24');
const T_STONE = noiseTex(3, ['#8c8c8c', '#7d7d7d', '#999'], '#666');
const T_LEAF = noiseTex(4, ['#3f8f2a', '#357d22', '#4aa333', '#2c6b1c'], null);
const T_WOOD = (() => { const r = rng(5), o = document.createElement('canvas'); o.width = 16; o.height = 16; const c = o.getContext('2d');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { c.fillStyle = (x % 4 === 0) ? '#4d3520' : (r() < .5 ? '#6b4a2c' : '#5d4126'); c.fillRect(x, y, 1, 1); } return o; })();
const T_FLOWER_R = tex(['................', '......RR........', '.....RYYR.......', '......RR........', '.......G........', '.......G..G.....', '.....G.G.G......', '......GGG.......', '.......G........', '.......G........'], { R: '#e63946', Y: '#ffd166', G: '#3a8f2c' });

function block(c, t, x, y, s) { c.imageSmoothingEnabled = false; c.drawImage(t, Math.round(x), Math.round(y), s, s); }

const HEART = ['.RR.RR.', 'RRRRRRR', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...'];
function pixHeart(c, x, y, s, col = '#ff3b6b', hl = '#ffd1dc') {
  pix(c, x, y, s, HEART, { R: col }); pix(c, x, y, s, ['.......', '.H.....', '.......'], { H: hl });
}
function heartPath(c, x, y, s) {
  c.beginPath(); c.moveTo(x, y + s * 0.3);
  c.bezierCurveTo(x, y - s * 0.3, x - s, y - s * 0.3, x - s, y + s * 0.25);
  c.bezierCurveTo(x - s, y + s * 0.7, x, y + s * 0.95, x, y + s * 1.25);
  c.bezierCurveTo(x, y + s * 0.95, x + s, y + s * 0.7, x + s, y + s * 0.25);
  c.bezierCurveTo(x + s, y - s * 0.3, x, y - s * 0.3, x, y + s * 0.3); c.closePath();
}

/* ---------- personajes de bloques ---------- */
const BOY = {
  head: ['HHHHHHHH', 'HHHHHHHH', 'HSHHHSHH', 'SddSSddS', 'SWESSEWS', 'SSSssSSS', 'SSMMMMSS', 'SSSTTSSS'],
  headSmile: ['HHHHHHHH', 'HHHHHHHH', 'HSHHHSHH', 'SddSSddS', 'SWESSEWS', 'SSSssSSS', 'SMSSSSMS', 'SSMMMMSS'],
  torso: ['KKSSSSKK', 'KKKSSKKK', 'KGKKKGKK', 'KKGGKKKG', 'KKKBBBKK', 'KKBOOBBK', 'KGKOOKGK', 'KKKBBKKK', 'KKGKKKGK', 'KKKKGKKK', 'KGKKKKKG', 'KKKKKKKK'],
  arm: ['KKKK', 'KGKK', 'KKGK', 'KKKK', 'SSSS', 'SSSS', 'SSSS', 'SSSS', 'SSSS', 'SSSS', 'ssss', 'ssss'],
  leg: ['PPPP', 'PPpP', 'PPPP', 'PpPP', 'PPPP', 'PPPP', 'PPpP', 'PPPP', 'PPPP', 'PPPP', 'XXXX', 'XXXX'],
  pal: { H: '#1d1512', S: '#c98e66', s: '#b07a55', d: '#2a1a12', W: '#f4f0ea', E: '#3b2416', M: '#5a2027', T: '#f08a9a', K: '#16161a', G: '#4a5060', B: '#4f6fa8', O: '#d9a83a', P: '#2e3038', p: '#24262c', X: '#e8e8e8' }
};
const GIRL = {
  head: ['YYYYYYYY', 'YYYyYYYY', 'YSSySSSY', 'YbbSSbbY', 'YWGSSGWY', 'YRSSSSRY', 'YSSPPSSY', 'YSSSSSSY'],
  headSmile: ['YYYYYYYY', 'YYYyYYYY', 'YSSySSSY', 'YbbSSbbY', 'YWGSSGWY', 'YRSSSSRY', 'YSPSSPSY', 'YSSPPSSY'],
  torso: ['WWSSSSWW', 'WWWSSWWW', 'WWWWWWWW', 'WwWWWWwW', 'WWWWWWWW', 'WWWWWWWW', 'WWwWWWWW', 'WWWWWwWW', 'WWWWWWWW', 'WwWWWWWW', 'WWWWWWwW', 'WWWWWWWW'],
  arm: ['WWWW', 'WwWW', 'WWWW', 'SSSS', 'SSSS', 'SSSS', 'SSSS', 'SSSS', 'SSSS', 'SSSS', 'ssss', 'ssss'],
  leg: ['JJJJ', 'JjJJ', 'JJJJ', 'JJjJ', 'JJJJ', 'JJJJ', 'JjJJ', 'JJJJ', 'JJJJ', 'JJJJ', 'XXXX', 'XXXX'],
  pal: { Y: '#e3c27a', y: '#c9a35e', S: '#f3cdb8', s: '#e2b39c', b: '#b8955a', W: '#f6f6f4', w: '#dcdcd8', G: '#7d8b6a', R: '#f2a3a8', P: '#d9727c', J: '#6f8fc4', j: '#5d7db3', X: '#ffffff' },
  hair: '#e3c27a', hairD: '#c9a35e'
};
function limb(c, px, py, s, rows, pal, ang) {
  c.save(); c.translate(px, py); c.rotate(ang); pix(c, -2 * s, 0, s, rows, pal); c.restore();
}
function blockChar(c, ch, cx, feetY, s, o = {}) {
  const walk = o.walk || 0, ws = Math.sin(walk);
  const legH = 12 * s, torH = 12 * s, headH = 8 * s;
  const bob = o.bob || 0;
  const hipY = feetY - legH - Math.abs(ws) * s * 0.6 + bob;
  const shY = hipY - torH;
  const headY = shY - headH;
  if (ch === GIRL) { // pelo largo detrás
    c.fillStyle = ch.hairD; c.fillRect(Math.round(cx - 5 * s), Math.round(headY + 2 * s), 10 * s, 15 * s);
    c.fillStyle = ch.hair; c.fillRect(Math.round(cx - 5 * s), Math.round(headY + 2 * s), 10 * s, 12 * s);
  }
  limb(c, cx - 2 * s, hipY, s, ch.leg, ch.pal, ws * 0.35);
  limb(c, cx + 2 * s, hipY, s, ch.leg, ch.pal, -ws * 0.35);
  pix(c, cx - 4 * s, shY, s, ch.torso, ch.pal);
  limb(c, cx - 6 * s, shY, s, ch.arm, ch.pal, -ws * 0.5 + (o.armL || 0));
  limb(c, cx + 6 * s, shY, s, ch.arm, ch.pal, ws * 0.5 + (o.armR || 0));
  if (ch === GIRL) { c.fillStyle = ch.hair; c.fillRect(Math.round(cx - 5 * s), Math.round(headY), 10 * s, 3 * s); c.fillRect(Math.round(cx - 5 * s), Math.round(headY), 1 * s, 12 * s); c.fillRect(Math.round(cx + 4 * s), Math.round(headY), 1 * s, 12 * s); }
  pix(c, cx - 4 * s, headY, s, o.smile ? ch.headSmile : ch.head, ch.pal);
  return { headY, shY };
}

/* ---------- ESCENA 0: intro ---------- */
function sceneIntro(t) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#120a24'); g.addColorStop(1, '#3a1240');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = rng(11);
  for (let i = 0; i < 40; i++) {
    const x = r() * W, sp = 40 + r() * 80, y = H - ((t * sp + r() * H) % (H + 100)), s = 3 + Math.floor(r() * 4);
    ctx.globalAlpha = 0.25 + 0.4 * r(); pixHeart(ctx, x, y, s, r() < .5 ? '#ff3b6b' : '#ff8fab'); ctx.globalAlpha = 1;
  }
  const a = ease(t / 1.2);
  ctx.textAlign = 'center';
  ctx.fillStyle = `rgba(255,255,255,${a})`;
  ctx.font = `800 ${Math.round(lerp(90, 128, ease(t / 4)))}px ${FONT}`;
  ctx.shadowColor = '#ff3b6b'; ctx.shadowBlur = 30;
  ctx.fillText('Ojalá', W / 2, 560);
  ctx.shadowBlur = 0;
  ctx.globalAlpha = ease((t - 0.8) / 1);
  ctx.font = `500 34px ${FONT}`; ctx.fillStyle = '#ffd1dc';
  ctx.fillText('una animación de nosotros dos', W / 2, 640);
  ctx.globalAlpha = ease((t - 1.6) / 1);
  ctx.font = `600 28px ${FONT}`; ctx.fillStyle = '#fff';
  ctx.fillText('bloques  ·  obby  ·  óleo', W / 2, 700);
  pixHeart(ctx, W / 2 - 42, 760 + Math.sin(t * 4) * 6, 12);
  ctx.globalAlpha = 1;
}

/* ---------- ESCENA 1: mundo de bloques ---------- */
const BS = 48, GROUND = 1008;
function sceneBlocks(t) {
  const g = ctx.createLinearGradient(0, 0, 0, GROUND);
  g.addColorStop(0, '#3b2a6b'); g.addColorStop(0.45, '#d9607a'); g.addColorStop(0.8, '#ffb36b'); g.addColorStop(1, '#ffd59a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // sol cuadrado
  const sy = 520 + t * 8;
  ctx.fillStyle = 'rgba(255,230,150,0.35)'; ctx.fillRect(W / 2 - 110, sy - 110, 220, 220);
  ctx.fillStyle = '#fff2b0'; ctx.fillRect(W / 2 - 70, sy - 70, 140, 140);
  // nubes de bloques
  const r = rng(21);
  for (let i = 0; i < 6; i++) {
    const w = 3 + Math.floor(r() * 4), y = 120 + r() * 320, x = ((r() * W + t * 14 * (0.6 + r())) % (W + 400)) - 200;
    ctx.fillStyle = 'rgba(255,240,245,0.85)'; ctx.fillRect(Math.round(x), Math.round(y), w * 32, 32); ctx.fillRect(Math.round(x + 32), Math.round(y - 24), (w - 2) * 32, 24);
  }
  // colinas lejanas
  const hill = (seed, base, col, amp) => { const rr = rng(seed); ctx.fillStyle = col; for (let x = 0; x < W; x += 24) { const h = base - Math.floor(rr() * amp) * 24; ctx.fillRect(x, h, 24, GROUND - h); } };
  hill(31, 860, '#7a4b7e', 6); hill(32, 930, '#5b3a63', 4);
  // árboles
  const tree = (cx, h) => { for (let i = 1; i <= h; i++) block(ctx, T_WOOD, cx, GROUND - i * BS, BS);
    for (let dy = -2; dy <= 0; dy++) for (let dx = -2; dx <= 2; dx++) { if (dy === -2 && Math.abs(dx) === 2) continue; block(ctx, T_LEAF, cx + dx * BS, GROUND - (h + 1 + dy) * BS, BS); }
    block(ctx, T_LEAF, cx, GROUND - (h + 3) * BS, BS); };
  tree(0, 5); tree(W - BS, 4);
  // suelo
  for (let x = 0; x < W; x += BS) { block(ctx, T_GRASS, x, GROUND, BS); for (let y = GROUND + BS; y < H; y += BS) block(ctx, (y > GROUND + 3 * BS) ? T_STONE : T_DIRT, x, y, BS); }
  // flores
  [[96, 0], [200, 1], [480, 0], [590, 1]].forEach(([x], i) => block(ctx, T_FLOWER_R, x, GROUND - BS, BS));
  // personajes caminan hacia el centro
  const s = 12, wk = ease(t / 5);
  const bx = lerp(-120, W / 2 - 78, wk), gx = lerp(W + 120, W / 2 + 78, wk);
  const walking = t < 5;
  const ph = t * 9;
  const beatBob = walking ? 0 : Math.abs(Math.sin(t * Math.PI / BEAT)) * -6;
  const shaka = t > 6.5 && t < 9 ? -ease((t - 6.5) / 0.4) * 2.6 + Math.sin(t * 14) * 0.12 * (t > 6.9) : 0;
  const hold = t > 9.2 ? ease((t - 9.2) / 0.5) : 0;
  blockChar(ctx, BOY, bx, GROUND, s, { walk: walking ? ph : 0, bob: beatBob, armR: shaka + hold * -0.6, smile: t > 9.2 });
  blockChar(ctx, GIRL, gx, GROUND, s, { walk: walking ? ph + Math.PI : 0, bob: beatBob, armL: hold * 0.6, smile: t > 5.6 });
  // corazones de pixel
  if (t > 5.2) { const rr = rng(41); for (let i = 0; i < 14; i++) { const st = 5.2 + rr() * 6, lt = t - st; if (lt < 0 || lt > 3) continue;
    ctx.globalAlpha = 1 - lt / 3; pixHeart(ctx, W / 2 + (rr() - 0.5) * 260 + Math.sin(lt * 3 + i) * 14, 560 - lt * 120, 6 + Math.floor(rr() * 4)); ctx.globalAlpha = 1; } }
  if (t > 9.6) { const k = ease((t - 9.6) / 0.5); pixHeart(ctx, W / 2 - 63 * k, 470 - 30 * k + Math.sin(t * 5) * 6, 18 * k); }
  // hud tipo barra de vida (corazones)
  for (let i = 0; i < 10; i++) { ctx.globalAlpha = i < Math.min(10, Math.floor(t * 1.2)) ? 1 : 0.25; pixHeart(ctx, 120 + i * 50, 1220, 6); }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#2a2a2a'; ctx.fillRect(120, 1196, 490, 12); ctx.fillStyle = '#7cfc5a'; ctx.fillRect(120, 1196, 490 * clamp(t / 12, 0, 1), 12);
}

/* ---------- ESCENA 2: obby ---------- */
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function box3d(c, x, y, w, h, d, col, top, side) {
  c.fillStyle = top; c.beginPath(); c.moveTo(x, y); c.lineTo(x + d, y - d * 0.6); c.lineTo(x + w + d, y - d * 0.6); c.lineTo(x + w, y); c.fill();
  c.fillStyle = side; c.beginPath(); c.moveTo(x + w, y); c.lineTo(x + w + d, y - d * 0.6); c.lineTo(x + w + d, y + h - d * 0.6); c.lineTo(x + w, y + h); c.fill();
  c.fillStyle = col; c.fillRect(x, y, w, h);
}
const CAMO = (() => { const r = rng(77), a = []; for (let i = 0; i < 14; i++) a.push([r(), r(), 6 + r() * 14, 4 + r() * 8, r() * 3]); return a; })();
function avatar(c, who, x, feetY, o = {}) {
  const sc = o.scale ?? 1; c.save(); c.translate(x, feetY); c.scale(sc, sc);
  const bob = o.bob || 0, aL = o.armL || 0, aR = o.armR || 0, wk = o.walk || 0;
  const boy = who === 'boy';
  const skin = boy ? '#c98e66' : '#f3cdb8', shirt = boy ? '#17171b' : '#f7f7f5', pants = boy ? '#2f3139' : '#6f8fc4';
  c.translate(0, bob);
  const lw = 52, lh = 120, tw = 116, th = 122, aw = 46, ah = 118;
  const hip = -lh, sh = hip - th;
  if (!boy) { c.fillStyle = '#d7b36a'; rr(c, -74, sh - 118, 148, 230, 40); c.fill(); }
  // piernas
  [[-tw / 2 + 4, Math.sin(wk) * 0.3], [tw / 2 - lw - 4, -Math.sin(wk) * 0.3]].forEach(([lx, a]) => {
    c.save(); c.translate(lx + lw / 2, hip); c.rotate(a); c.fillStyle = pants; rr(c, -lw / 2, 0, lw, lh, 8); c.fill();
    c.fillStyle = boy ? '#f0f0f0' : '#ffffff'; rr(c, -lw / 2, lh - 18, lw, 18, 6); c.fill(); c.restore(); });
  // torso
  c.fillStyle = shirt; rr(c, -tw / 2, sh, tw, th, 10); c.fill();
  c.save(); rr(c, -tw / 2, sh, tw, th, 10); c.clip();
  if (boy) { c.fillStyle = '#4a5060'; CAMO.forEach(([u, v, rx, ry, a]) => { c.beginPath(); c.ellipse(-tw / 2 + u * tw, sh + v * th, rx, ry, a, 0, 7); c.fill(); });
    c.fillStyle = '#4f6fa8'; c.beginPath(); c.ellipse(0, sh + 62, 34, 16, 0, 0, 7); c.fill(); c.fillStyle = '#d9a83a'; c.beginPath(); c.ellipse(0, sh + 62, 20, 8, 0, 0, 7); c.fill(); }
  else { c.fillStyle = 'rgba(0,0,0,0.06)'; c.fillRect(-tw / 2, sh + th - 30, tw, 30); }
  c.fillStyle = skin; c.beginPath(); c.moveTo(-18, sh); c.lineTo(18, sh); c.lineTo(0, sh + 26); c.fill();
  c.restore();
  // brazos
  [[-tw / 2 - aw / 2 - 2, aL - Math.sin(wk) * 0.4, 1], [tw / 2 + aw / 2 + 2, aR + Math.sin(wk) * 0.4, -1]].forEach(([ax, a]) => {
    c.save(); c.translate(ax, sh + 8); c.rotate(a); c.fillStyle = skin; rr(c, -aw / 2, 0, aw, ah, 10); c.fill();
    c.fillStyle = shirt; rr(c, -aw / 2, 0, aw, 46, 10); c.fill();
    if (boy) { c.fillStyle = '#4a5060'; c.beginPath(); c.ellipse(-6, 18, 9, 6, 0.5, 0, 7); c.fill(); }
    c.restore(); });
  // cabeza
  const hy = sh - 104;
  c.fillStyle = skin; rr(c, -50, hy, 100, 100, 30); c.fill();
  c.fillStyle = 'rgba(0,0,0,0.08)'; rr(c, 20, hy, 30, 100, [0, 30, 30, 0]); c.fill();
  c.fillStyle = '#111';
  const blink = o.blink ? 0.15 : 1;
  c.beginPath(); c.ellipse(-20, hy + 46, 7, 11 * blink, 0, 0, 7); c.ellipse(20, hy + 46, 7, 11 * blink, 0, 0, 7); c.fill();
  c.lineWidth = 5; c.strokeStyle = '#111'; c.lineCap = 'round';
  if (boy) {
    c.beginPath(); c.arc(0, hy + 64, 18, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
    if (o.tongue) { c.fillStyle = '#f08a9a'; rr(c, -9, hy + 78, 18, 16, 8); c.fill(); }
    // pelo negro con fleco
    c.fillStyle = '#16110f'; c.beginPath(); c.moveTo(-56, hy + 40); c.quadraticCurveTo(-60, hy - 16, 0, hy - 14); c.quadraticCurveTo(60, hy - 16, 56, hy + 40);
    for (let i = 0; i <= 8; i++) { const xx = 56 - i * 14; c.lineTo(xx, hy + (i % 2 ? 22 : 34)); } c.closePath(); c.fill();
  } else {
    c.beginPath(); c.arc(0, hy + 62, 16, 0.18 * Math.PI, 0.82 * Math.PI); c.stroke();
    c.lineWidth = 3; c.beginPath(); c.moveTo(-28, hy + 36); c.lineTo(-33, hy + 31); c.moveTo(28, hy + 36); c.lineTo(33, hy + 31); c.stroke();
    c.fillStyle = 'rgba(242,120,140,0.45)'; c.beginPath(); c.ellipse(-30, hy + 62, 9, 5, 0, 0, 7); c.ellipse(30, hy + 62, 9, 5, 0, 0, 7); c.fill();
    c.fillStyle = '#e3c27a'; c.beginPath(); c.moveTo(-60, hy + 120); c.quadraticCurveTo(-66, hy - 22, 0, hy - 16); c.quadraticCurveTo(66, hy - 22, 60, hy + 120);
    c.lineTo(46, hy + 120); c.quadraticCurveTo(52, hy + 20, 8, hy + 10); c.lineTo(-4, hy + 10); c.quadraticCurveTo(-50, hy + 20, -46, hy + 120); c.closePath(); c.fill();
  }
  c.restore();
}
const PLAT = [[40, 860, 150, '#ff4d6d'], [210, 760, 120, '#ffb703'], [530, 860, 150, '#3a86ff'], [390, 760, 120, '#06d6a0']];
function sceneObby(t) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3aa0ff'); g.addColorStop(0.7, '#a7dcff'); g.addColorStop(1, '#d9f0ff');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(610, 330, 46, 0, 7); ctx.fill();
  const r = rng(51);
  for (let i = 0; i < 5; i++) { const x = ((r() * W + t * 20) % (W + 300)) - 150, y = 220 + r() * 300; ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.ellipse(x, y, 70, 26, 0, 0, 7); ctx.ellipse(x + 40, y - 16, 46, 26, 0, 0, 7); ctx.fill(); }
  // bloques flotantes al fondo
  [[60, 520, '#ff4d6d'], [300, 430, '#8338ec'], [520, 560, '#ffbe0b'], [180, 640, '#06d6a0'], [610, 420, '#3a86ff']].forEach(([x, y, c], i) => {
    const yy = y + Math.sin(t * 1.5 + i) * 10; box3d(ctx, x, yy, 60, 30, 18, c, '#ffffff88', '#00000033'); });
  // suelo con tachuelas
  const GY = 1040;
  ctx.fillStyle = '#4caf50'; ctx.fillRect(0, GY, W, H - GY); ctx.fillStyle = '#5cc160'; ctx.fillRect(0, GY, W, 14);
  for (let y = GY + 30; y < H; y += 40) for (let x = ((y / 40) % 2) * 20; x < W; x += 40) { ctx.fillStyle = '#43a047'; ctx.beginPath(); ctx.ellipse(x, y, 12, 6, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#66c96a'; ctx.beginPath(); ctx.ellipse(x, y - 3, 10, 4, 0, 0, 7); ctx.fill(); }
  // plataformas
  PLAT.forEach(([x, y, w, c]) => box3d(ctx, x, y, w, 40, 20, c, '#ffffff99', '#00000040'));
  // ruta de saltos
  const pathB = [[-80, GY, 0], [115, 860, 1.2], [270, 760, 2.4], [W / 2 - 95, GY, 3.8]];
  const pathG = [[W + 80, GY, 0], [605, 860, 1.4], [450, 760, 2.6], [W / 2 + 95, GY, 4.0]];
  const posOn = (path, tt) => {
    if (tt < 0.6) return [lerp(path[0][0], path[0][0] + (path[0][0] < 0 ? 60 : -60), ease(tt / 0.6)), path[0][1], 0.0, tt / 0.6];
    for (let i = 0; i < path.length - 1; i++) { const a = path[i], b = path[i + 1]; if (tt <= b[2] || i === path.length - 2) {
      const ax = i === 0 ? a[0] + (a[0] < 0 ? 60 : -60) : a[0]; const k = clamp((tt - Math.max(a[2], 0.6)) / (b[2] - Math.max(a[2], 0.6)), 0, 1);
      return [lerp(ax, b[0], k), lerp(a[1], b[1], k) - Math.sin(k * Math.PI) * 150, 1, 0]; } }
  };
  const sp = ease(t / 0.5);
  let [bx, by] = posOn(pathB, Math.min(t, 3.8)), [gx, gy] = posOn(pathG, Math.min(t, 4.0));
  const dancing = t > 4.4 && t < 9;
  const bt = t * Math.PI / BEAT;
  const bob = dancing ? -Math.abs(Math.sin(bt)) * 22 : 0;
  const armB = dancing ? [-2.6 + Math.sin(bt) * 0.5, 2.6 + Math.sin(bt + 1) * 0.5] : [0.15, -0.15];
  const armG = dancing ? [-2.6 + Math.sin(bt + 2) * 0.5, 2.6 + Math.sin(bt + 3) * 0.5] : [0.15, -0.15];
  const close = t > 9 ? ease((t - 9) / 0.8) : 0;
  if (close) { bx += 30 * close; gx -= 30 * close; armB[1] = lerp(armB[1], -0.7, close); armG[0] = lerp(armG[0], 0.7, close); }
  // sombras
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; [[bx, GY], [gx, GY]].forEach(([x]) => { ctx.beginPath(); ctx.ellipse(x, GY + 8, 80, 14, 0, 0, 7); ctx.fill(); });
  const blink = (Math.floor(t * 10) % 37) === 0;
  avatar(ctx, 'boy', bx, by, { scale: 0.85 * sp, bob, armL: armB[0], armR: armB[1], walk: t < 0.6 ? t * 12 : 0, tongue: t > 4.4, blink });
  avatar(ctx, 'girl', gx, gy, { scale: 0.85 * sp, bob, armL: armG[0], armR: armG[1], walk: t < 0.6 ? t * 12 : 0, blink });
  // destellos de aparición
  if (t < 0.8) { ctx.globalAlpha = 1 - t / 0.8; ctx.fillStyle = '#fff'; [[-20, GY], [W + 20, GY]].forEach(([x]) => { ctx.beginPath(); ctx.arc(x < 0 ? 0 : W, GY - 200, 200 * t, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1; }
  // corazón grande
  if (t > 9.6) { const k = ease((t - 9.6) / 0.6), pul = 1 + Math.sin(t * 8) * 0.05; ctx.save(); ctx.translate(W / 2, 470); ctx.scale(k * pul, k * pul);
    ctx.fillStyle = '#ff3b6b'; ctx.shadowColor = '#ff3b6b'; ctx.shadowBlur = 40; heartPath(ctx, 0, -40, 90); ctx.fill(); ctx.restore(); ctx.shadowBlur = 0; }
  // chat
  const msgs = [[1.0, 'Tú', 'te encontré :)', '#ffb703'], [3.0, 'Yo', 'baila conmigo', '#3a86ff'], [5.5, 'Tú', 'un año juntos <3', '#ffb703'], [7.5, 'Yo', 'y los que faltan', '#3a86ff']];
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, 24, 110, 400, 190, 14); ctx.fill();
  ctx.textAlign = 'left'; ctx.font = `600 24px ${FONT}`;
  msgs.filter(m => t > m[0]).forEach((m, i) => { ctx.globalAlpha = ease((t - m[0]) / 0.3); ctx.fillStyle = m[3]; ctx.fillText(`[${m[1]}]:`, 42, 150 + i * 40); ctx.fillStyle = '#fff'; ctx.fillText(m[2], 42 + ctx.measureText(`[${m[1]}]: `).width, 150 + i * 40); });
  ctx.globalAlpha = 1;
  // jugadores
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, 500, 110, 196, 116, 14); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = `700 20px ${FONT}`; ctx.fillText('Jugadores', 520, 140); ctx.font = `500 22px ${FONT}`; ctx.fillText('Tú', 520, 175); ctx.fillText('Yo', 520, 207);
  ctx.fillStyle = '#ff3b6b'; heartPath(ctx, 664, 160, 9); ctx.fill(); heartPath(ctx, 664, 192, 9); ctx.fill();
  // insignia
  if (t > 10) { const k = ease((t - 10) / 0.4); ctx.save(); ctx.translate(W / 2, 1180 + (1 - k) * 160);
    ctx.fillStyle = 'rgba(20,20,30,0.85)'; rr(ctx, -260, -46, 520, 92, 18); ctx.fill(); ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(-210, 0, 30, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff3b6b'; heartPath(ctx, -210, -14, 18); ctx.fill();
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = `700 26px ${FONT}`; ctx.fillText('¡Insignia obtenida!', -160, -6); ctx.font = `500 22px ${FONT}`; ctx.fillStyle = '#ffd1dc'; ctx.fillText('Un año juntos', -160, 26); ctx.restore(); }
}

/* ---------- ESCENA 3: pintura al óleo ---------- */
let PAINT = null;
function buildPainting() {
  const o = document.createElement('canvas'); o.width = W; o.height = H; const c = o.getContext('2d');
  let g = c.createLinearGradient(0, 0, 0, 760); g.addColorStop(0, '#0d1b4c'); g.addColorStop(0.6, '#1f4e8c'); g.addColorStop(1, '#5b8fc4');
  c.fillStyle = g; c.fillRect(0, 0, W, 760);
  c.fillStyle = '#f7d65a'; c.beginPath(); c.arc(560, 200, 70, 0, 7); c.fill(); c.fillStyle = '#fff1a8'; c.beginPath(); c.arc(560, 200, 46, 0, 7); c.fill();
  c.strokeStyle = '#8fb8e8'; c.lineWidth = 26; c.beginPath(); c.arc(260, 330, 120, 0.3, 5.2); c.stroke(); c.strokeStyle = '#c9dcf2'; c.lineWidth = 12; c.beginPath(); c.arc(260, 330, 60, 1, 5.8); c.stroke();
  c.fillStyle = '#1d3b2a'; c.beginPath(); c.moveTo(0, 760); c.quadraticCurveTo(160, 600, 360, 720); c.quadraticCurveTo(540, 640, W, 700); c.lineTo(W, 800); c.lineTo(0, 800); c.fill();
  // ciprés
  c.fillStyle = '#102a1c'; c.beginPath(); c.moveTo(90, 900); c.quadraticCurveTo(40, 520, 110, 300); c.quadraticCurveTo(170, 560, 140, 900); c.fill();
  g = c.createLinearGradient(0, 760, 0, H); g.addColorStop(0, '#2a5d92'); g.addColorStop(1, '#14305a'); c.fillStyle = g; c.fillRect(0, 780, W, H);
  c.fillStyle = '#f4d35e'; for (let i = 0; i < 8; i++) c.fillRect(530 + Math.sin(i) * 20, 800 + i * 26, 60 - i * 5, 8);
  c.fillStyle = '#3d6b3a'; c.beginPath(); c.moveTo(0, 1060); c.quadraticCurveTo(W / 2, 980, W, 1060); c.lineTo(W, H); c.lineTo(0, H); c.fill();
  c.fillStyle = '#5c8f3e'; c.beginPath(); c.moveTo(0, 1120); c.quadraticCurveTo(W / 2, 1050, W, 1120); c.lineTo(W, H); c.lineTo(0, H); c.fill();
  // figuras
  const fig = (x, boy) => {
    const skin = boy ? '#c98e66' : '#f0c9b0';
    c.fillStyle = boy ? '#2c2c36' : '#6f8fc4'; c.fillRect(x - 34, 960, 30, 120); c.fillRect(x + 4, 960, 30, 120);
    if (!boy) { c.fillStyle = '#d9b45a'; c.beginPath(); c.ellipse(x, 840, 62, 120, 0, 0, 7); c.fill(); }
    c.fillStyle = boy ? '#16161b' : '#f3f1ea'; c.beginPath(); c.roundRect(x - 50, 820, 100, 150, 24); c.fill();
    if (boy) { c.fillStyle = '#4a5060'; c.beginPath(); c.ellipse(x - 20, 860, 14, 9, 0.4, 0, 7); c.ellipse(x + 22, 920, 16, 9, -0.3, 0, 7); c.fill(); c.fillStyle = '#d9a83a'; c.fillRect(x - 22, 885, 44, 14); }
    c.fillStyle = skin; c.beginPath(); c.ellipse(x, 770, 40, 50, 0, 0, 7); c.fill();
    c.fillStyle = boy ? '#16110f' : '#e3c27a';
    if (boy) { c.beginPath(); c.ellipse(x, 740, 44, 30, 0, Math.PI, 0); c.fill(); c.fillRect(x - 44, 738, 88, 16); }
    else { c.beginPath(); c.ellipse(x, 748, 46, 34, 0, Math.PI, 0); c.fill(); c.fillRect(x - 46, 746, 14, 90); c.fillRect(x + 32, 746, 14, 90); }
    c.fillStyle = '#2a1a12'; c.beginPath(); c.arc(x - 14, 772, 4, 0, 7); c.arc(x + 14, 772, 4, 0, 7); c.fill();
    c.fillStyle = '#c2525e'; c.beginPath(); c.ellipse(x, 796, 9, 4, 0, 0, 7); c.fill();
  };
  fig(W / 2 - 70, true); fig(W / 2 + 70, false);
  c.fillStyle = '#f0c9b0'; c.beginPath(); c.ellipse(W / 2, 930, 22, 14, 0, 0, 7); c.fill(); // manos juntas
  const img = c.getImageData(0, 0, W, H).data;
  const r = rng(99), strokes = [];
  const swirl = [[260, 330], [470, 470], [140, 150]];
  const add = (x, y, len, wid, fine) => {
    const i = (Math.floor(y) * W + Math.floor(x)) * 4;
    let ang, sky = y < 700;
    if (sky) { ang = 0; let best = 1e9; swirl.forEach(([sx, sy]) => { const d = Math.hypot(x - sx, y - sy); if (d < best) { best = d; ang = Math.atan2(y - sy, x - sx) + Math.PI / 2; } }); if (best > 230) ang = Math.sin(y * 0.02) * 0.5; }
    else if (fine) ang = Math.PI / 2 + (r() - 0.5) * 0.6; else ang = (r() - 0.5) * 0.4;
    const j = (r() - 0.5) * 30;
    strokes.push({ x, y, len, wid, ang, sky, ph: r() * 6.28, col: `rgb(${clamp(img[i] + j, 0, 255)},${clamp(img[i + 1] + j, 0, 255)},${clamp(img[i + 2] + j, 0, 255)})`, ord: fine ? 1 + r() : r() });
  };
  for (let k = 0; k < 9000; k++) add(r() * W, r() * H, 14 + r() * 22, 6 + r() * 6, false);
  for (let k = 0; k < 4500; k++) add(W / 2 - 130 + r() * 260, 690 + r() * 400, 5 + r() * 8, 3 + r() * 3, true);
  strokes.sort((a, b) => a.ord - b.ord);
  const stars = []; for (let k = 0; k < 16; k++) stars.push([r() * W, 40 + r() * 560, 4 + r() * 8, r() * 6]);
  PAINT = { strokes, stars, src: o };
}
function scenePaint(t) {
  if (!PAINT) buildPainting();
  ctx.fillStyle = '#e9dfc8'; ctx.fillRect(0, 0, W, H);
  const n = Math.floor(PAINT.strokes.length * ease(t / 3.2));
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const s = PAINT.strokes[i]; const a = s.ang + (s.sky ? Math.sin(t * 1.2 + s.ph) * 0.25 : 0);
    const dx = Math.cos(a) * s.len / 2, dy = Math.sin(a) * s.len / 2;
    ctx.strokeStyle = s.col; ctx.lineWidth = s.wid; ctx.beginPath(); ctx.moveTo(s.x - dx, s.y - dy); ctx.lineTo(s.x + dx, s.y + dy); ctx.stroke();
  }
  if (t > 2.5) { ctx.globalAlpha = ease((t - 2.5) / 1); PAINT.stars.forEach(([x, y, rad, p]) => { const pr = 1 + 0.3 * Math.sin(t * 2.5 + p);
    for (let k = 3; k >= 1; k--) { ctx.strokeStyle = k === 1 ? '#fff6c2' : '#f2d36b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, rad * k * pr, 0, 7); ctx.stroke(); } }); ctx.globalAlpha = 1; }
  // corazones de pintura
  if (t > 6) { const rr2 = rng(61); for (let i = 0; i < 10; i++) { const st = 6 + rr2() * 5, lt = t - st; if (lt < 0 || lt > 3) continue;
    ctx.globalAlpha = Math.sin(lt / 3 * Math.PI) * 0.9; ctx.fillStyle = rr2() < .5 ? '#e0475e' : '#f28da0'; heartPath(ctx, W / 2 + (rr2() - .5) * 300, 640 - lt * 90, 16 + rr2() * 12); ctx.fill(); } ctx.globalAlpha = 1; }
  // textura de lienzo + viñeta
  ctx.globalAlpha = 0.06; ctx.fillStyle = '#000'; for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1); for (let x = 0; x < W; x += 4) ctx.fillRect(x, 0, 1, H); ctx.globalAlpha = 1;
  const v = ctx.createRadialGradient(W / 2, H / 2, 300, W / 2, H / 2, 820); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  // marco dorado
  const fz = 1 - ease((t - 9.5) / 2) * 0; ctx.lineWidth = 26; ctx.strokeStyle = '#b8892e'; ctx.strokeRect(13, 13, W - 26, H - 26); ctx.lineWidth = 6; ctx.strokeStyle = '#f2d27a'; ctx.strokeRect(30, 30, W - 60, H - 60);
  if (t > 8.5) { ctx.globalAlpha = ease((t - 8.5) / 0.8); ctx.fillStyle = '#f6ecd0'; rr(ctx, W / 2 - 240, 1146, 480, 76, 6); ctx.fill(); ctx.fillStyle = '#3a2b14'; ctx.textAlign = 'center';
    ctx.font = `italic 600 24px "DejaVu Serif", serif`; ctx.fillText('"Nosotros", óleo sobre lienzo', W / 2, 1182); ctx.font = `400 18px "DejaVu Serif", serif`; ctx.fillText('un año juntos', W / 2, 1206); ctx.globalAlpha = 1; }
}

/* ---------- ESCENA 4: final ---------- */
function sceneOutro(t) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1a0b2e'); g.addColorStop(1, '#4a0f3a'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // los tres pares en miniatura
  ctx.save(); ctx.translate(0, 0);
  blockChar(ctx, BOY, 150, 470, 4, { smile: true }); blockChar(ctx, GIRL, 200, 470, 4, { smile: true });
  ctx.restore();
  avatar(ctx, 'boy', 330, 470, { scale: 0.32, armR: -0.5, tongue: true }); avatar(ctx, 'girl', 390, 470, { scale: 0.32, armL: 0.5 });
  ctx.save(); ctx.beginPath(); ctx.rect(470, 300, 160, 170); ctx.clip(); ctx.drawImage(PAINT ? PAINT.src : cv, W / 2 - 180, 680, 360, 420, 470, 300, 160, 170); ctx.restore();
  ctx.strokeStyle = '#d9b45a'; ctx.lineWidth = 6; ctx.strokeRect(470, 300, 160, 170);
  const pul = 1 + Math.sin(t * Math.PI / BEAT) * 0.06;
  ctx.save(); ctx.translate(W / 2, 640); ctx.scale(pul * ease(t / 0.8), pul * ease(t / 0.8)); ctx.fillStyle = '#ff3b6b'; ctx.shadowColor = '#ff3b6b'; ctx.shadowBlur = 50; heartPath(ctx, 0, -50, 80); ctx.fill(); ctx.restore(); ctx.shadowBlur = 0;
  ctx.textAlign = 'center'; ctx.globalAlpha = ease((t - 0.5) / 0.8); ctx.fillStyle = '#fff'; ctx.font = `800 54px ${FONT}`; ctx.fillText('Tú y yo,', W / 2, 860);
  ctx.fillText('en todos los mundos', W / 2, 924);
  ctx.globalAlpha = ease((t - 1.3) / 0.8); ctx.fillStyle = '#ffd1dc'; ctx.font = `500 30px ${FONT}`; ctx.fillText('un año juntos', W / 2, 990); ctx.globalAlpha = 1;
}

/* ---------- línea de tiempo ---------- */
const SCENES = [[0, 4, sceneIntro, null], [4, 16, sceneBlocks, 'NIVEL 1 · MUNDO DE BLOQUES'], [16, 28, sceneObby, 'NIVEL 2 · MODO OBBY'], [28, 40, scenePaint, 'NIVEL 3 · ÓLEO SOBRE LIENZO'], [40, 44, sceneOutro, null]];
function render(t) {
  ctx.save(); ctx.globalAlpha = 1; ctx.shadowBlur = 0; ctx.textAlign = 'left';
  const sc = SCENES.find(s => t >= s[0] && t < s[1]) || SCENES[SCENES.length - 1];
  const lt = t - sc[0];
  sc[2](lt);
  ctx.restore();
  ctx.save();
  if (sc[3] && lt < 3) { const a = ease(lt / 0.4) * (1 - ease((lt - 2.3) / 0.6));
    ctx.globalAlpha = a; ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 40, W, 56); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = `800 26px ${FONT}`; ctx.fillText(sc[3], W / 2, 77); }
  // transiciones
  const toEnd = sc[1] - t; let f = 0;
  if (lt < 0.35 && sc[0] > 0) f = 1 - lt / 0.35; if (toEnd < 0.35 && sc[1] < DUR) f = Math.max(f, 1 - toEnd / 0.35);
  if (t < 0.6) { ctx.globalAlpha = 1 - t / 0.6; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
  if (t > DUR - 1.2) { ctx.globalAlpha = (t - (DUR - 1.2)) / 1.2; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
  if (f > 0) { ctx.globalAlpha = f; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
}
