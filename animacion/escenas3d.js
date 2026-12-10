// Versión 3D de "Me gustas tú": bloques tipo Minecraft en 3D, avatares tipo Roblox con volumen,
// luces, sombras, reflejos y resplandor. Las letras y efectos de pantalla se dibujan en 2D encima.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/* ---------------- motor ---------------- */
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
const ENV = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const bgCanvas = document.createElement('canvas'); bgCanvas.width = W; bgCanvas.height = H; const bctx = bgCanvas.getContext('2d');
const bgTex = new THREE.CanvasTexture(bgCanvas); bgTex.colorSpace = THREE.SRGBColorSpace;
const composer = new EffectComposer(renderer); composer.setSize(W, H);
const rpass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.5, 0.55, 0.82);
composer.addPass(rpass); composer.addPass(bloom); composer.addPass(new OutputPass());

/* ---------------- utilidades ---------------- */
const P = 1 / 16;
const BOXG = new THREE.BoxGeometry(1, 1, 1);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function ctex(cnv, nearest = true) { const t = new THREE.CanvasTexture(cnv); if (nearest) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; } t.colorSpace = THREE.SRGBColorSpace; return t; }
const std = o => new THREE.MeshStandardMaterial(o);
const phys = o => new THREE.MeshPhysicalMaterial(o);
function newScene(envI = 1) { const s = new THREE.Scene(); s.environment = ENV; s.environmentIntensity = envI; return s; }
function cam(fov = 35) { return new THREE.PerspectiveCamera(fov, W / H, 0.1, 500); }
function shadows(o, cast = true, recv = true) { o.traverse(m => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = recv; } }); return o; }
function sun(s, color, inten, pos, size = 12, map = 2048) {
  const l = new THREE.DirectionalLight(color, inten); l.position.copy(pos); l.castShadow = true;
  l.shadow.mapSize.set(map, map); const c = l.shadow.camera; c.left = -size; c.right = size; c.top = size; c.bottom = -size; c.near = 0.5; c.far = 80; l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02;
  s.add(l); s.add(l.target); return l;
}
function toScreen(v, camera) { camera.updateMatrixWorld(); const p = v.clone().project(camera); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; }
function photoTex(img) { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }

/* bloques texturizados (instanciados) */
const MATS = {};
function blockMat(name) {
  if (MATS[name]) return MATS[name];
  const T = (c, o = {}) => std({ map: ctex(c), roughness: 0.92, ...o });
  const top = noiseTex(50, ['#5fae3c', '#4f9a32', '#6cbf45'], '#3f8a2a');
  MATS[name] = ({
    grass: () => [T(T_GRASS), T(T_GRASS), T(top), T(T_DIRT), T(T_GRASS), T(T_GRASS)],
    dirt: () => T(T_DIRT), sand: () => T(T_SAND), stone: () => T(T_STONE), wood: () => T(T_WOOD),
    leaf: () => T(T_LEAF), plank: () => T(T_PLANK),
    water: () => phys({ map: ctex(T_WATER[0]), color: '#9cc8ff', roughness: 0.05, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.8 }),
  })[name]();
  return MATS[name];
}
function blocks(list, name, size = 1) {
  const mesh = new THREE.InstancedMesh(BOXG, blockMat(name), list.length); const m = new THREE.Matrix4();
  list.forEach((p, i) => { m.makeScale(size, size, size).setPosition(p[0] * size, p[1] * size, p[2] * size); mesh.setMatrixAt(i, m); });
  mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
}
// bloques de colores (un solo InstancedMesh con color por cubo)
function colorBlocks(list, size = 1, mopts = {}) {
  const mesh = new THREE.InstancedMesh(BOXG, std({ roughness: 0.55, metalness: 0.05, ...mopts }), list.length); const m = new THREE.Matrix4(), c = new THREE.Color();
  list.forEach((p, i) => { m.makeScale(size * (p[4] || 1), size * (p[5] || 1), size * (p[6] || 1)).setPosition(p[0] * size, p[1] * size, p[2] * size); mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.set(p[3])); });
  mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
}
function cloud3(seed, w = 5) {
  const r = rng(seed), L = [];
  for (let x = 0; x < w; x++) for (let z = 0; z < 3; z++) L.push([x, 0, z, '#ffffff']);
  for (let x = 1; x < w - 1; x++) for (let z = 0; z < 3; z++) if (r() < 0.7) L.push([x, 1, z, '#ffffff']);
  if (w > 4) L.push([Math.floor(w / 2), 2, 1, '#ffffff']);
  const g = colorBlocks(L, 1, { roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.28 }); g.castShadow = false; return g;
}

/* ---------------- personajes de bloques en 3D ---------------- */
const fill = (w, h, c) => Array.from({ length: h }, () => c.repeat(w));
const mirrorRows = r => r.map(s => [...s].reverse().join(''));
const rep = (rows, a, b) => rows.map(s => s.split(a).join(b));
function hairRows(w, h, seed, a = 'Y', b = 'y') { const r = rng(seed); return Array.from({ length: h }, (_, j) => Array.from({ length: w }, (_, i) => (r() < 0.22 || (i % 3 === 0 && r() < 0.5)) ? b : a).join('')); }
function pboxMesh(w, h, d, faces, pal) {
  const me = new THREE.Mesh(new THREE.BoxGeometry(w * P, h * P, d * P), faces.map(r => std({ map: ctex(tex(r, pal)), roughness: 0.85 })));
  me.castShadow = me.receiveShadow = true; return me;
}
function buildChar(ch) {
  const boy = ch === BOY || !!ch.isBoy, pal = { ...ch.pal }, hair = boy ? 'H' : 'Y', shirt = boy ? 'K' : 'W', pants = boy ? 'P' : 'J';
  const G = new THREE.Group(), parts = { G };
  const grp = (x, y, z, parent = G) => { const g = new THREE.Group(); g.position.set(x * P, y * P, z * P); parent.add(g); return g; };
  const side = boy ? ['HHHHHHHH', 'HHHHHHHH', 'SHHHHHHH', 'SSSHHHHH', 'SSSSsHHH', 'SSSSSHHH', 'SSSSSSHH', 'SSSSSSSS'] : hairRows(8, 8, 3);
  const head = pboxMesh(8, 8, 8, [side, mirrorRows(side), fill(8, 8, hair), fill(8, 8, 'S'), ch.head, boy ? fill(8, 8, 'H') : hairRows(8, 8, 4)], pal);
  parts.faces = [ctex(tex(ch.head, pal)), ctex(tex(ch.headSmile, pal))];
  parts.setSmile = s => { if (!parts.sleep) head.material[4].map = parts.faces[s ? 1 : 0]; };
  parts.setSleep = () => { parts.sleep = true; const rows = ch.head.slice(); rows[4] = rows[4].replace(/[WEGb]/g, 'S'); rows[3] = rows[3].replace(/[db]/g, 'S'); rows[4] = rows[4].slice(0, 1) + (boy ? 'ddSSdd' : 'bbSSbb') + rows[4].slice(7); head.material[4].map = ctex(tex(rows, pal)); };
  const arm = [ch.arm, ch.arm, fill(4, 4, ch.arm[0][0]), fill(4, 4, 's'), ch.arm, ch.arm];
  const leg = [ch.leg, ch.leg, fill(4, 4, pants), fill(4, 4, 'X'), ch.leg, ch.leg];
  parts.legL = grp(-2, 12, 0); const lL = pboxMesh(4, 12, 4, leg, pal); lL.position.y = -6 * P; parts.legL.add(lL);
  parts.legR = grp(2, 12, 0); const lR = pboxMesh(4, 12, 4, leg, pal); lR.position.y = -6 * P; parts.legR.add(lR);
  const torso = pboxMesh(8, 12, 4, [fill(4, 12, shirt), fill(4, 12, shirt), fill(8, 4, shirt), fill(8, 4, pants), ch.torso, rep(ch.torso, 'S', shirt)], pal);
  torso.position.y = 18 * P; G.add(torso);
  parts.armL = grp(-6, 24, 0); const aL = pboxMesh(4, 12, 4, arm, pal); aL.position.y = -6 * P; parts.armL.add(aL);
  parts.armR = grp(6, 24, 0); const aR = pboxMesh(4, 12, 4, arm, pal); aR.position.y = -6 * P; parts.armR.add(aR);
  parts.head = grp(0, 24, 0); head.position.y = 4 * P; parts.head.add(head);
  if (!boy) {
    const hm = std({ map: ctex(tex(hairRows(10, 18, 5), pal)), roughness: 0.75 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(10 * P, 18 * P, 1.6 * P), hm); slab.position.set(0, -0.5 * P, -4.8 * P);
    const sL = new THREE.Mesh(new THREE.BoxGeometry(1.3 * P, 11 * P, 7 * P), hm); sL.position.set(-4.65 * P, 2.5 * P, -0.7 * P);
    const sR = sL.clone(); sR.position.x = 4.65 * P;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(9.4 * P, 1 * P, 9.4 * P), hm); cap.position.set(0, 8.5 * P, -0.2 * P);
    const clip = new THREE.Mesh(new THREE.BoxGeometry(2 * P, 0.8 * P, 0.6 * P), std({ color: '#ff7aa8', roughness: 0.3 })); clip.position.set(-2.4 * P, 7.3 * P, 4.2 * P); clip.rotation.z = 0.3;
    [slab, sL, sR, cap, clip].forEach(m => { m.castShadow = m.receiveShadow = true; parts.head.add(m); });
  }
  parts.pose = (o = {}) => {
    const w = o.walk ? Math.sin(o.walk) : 0;
    parts.legL.rotation.x = w * 0.6; parts.legR.rotation.x = -w * 0.6;
    parts.armL.rotation.set(-w * 0.6 + (o.armLx || 0), 0, -(o.armL || 0));
    parts.armR.rotation.set(w * 0.6 + (o.armRx || 0), 0, (o.armR || 0));
    parts.head.rotation.set(o.headX || 0, o.headY || 0, 0);
    parts.setSmile(!!o.smile);
    if (o.baseY !== undefined || o.bob) G.position.y = (o.baseY || 0) + (o.bob || 0);
  };
  return parts;
}
function addGoggles(c) {
  const strap = new THREE.Mesh(new THREE.BoxGeometry(8.4 * P, 1 * P, 8.4 * P), std({ color: '#5a3b22', roughness: 0.7 })); strap.position.y = 6.2 * P;
  const lensM = phys({ color: '#7fd3ff', roughness: 0.05, metalness: 0.2, clearcoat: 1, emissive: '#2a7fb0', emissiveIntensity: 0.3 });
  const l1 = new THREE.Mesh(new THREE.BoxGeometry(2.4 * P, 1.6 * P, 0.8 * P), lensM); l1.position.set(-2 * P, 6.2 * P, 4.4 * P); const l2 = l1.clone(); l2.position.x = 2 * P;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(8.8 * P, 1.6 * P, 8.8 * P), std({ color: '#7a4f2a', roughness: 0.6 })); cap.position.y = 8.6 * P;
  [strap, l1, l2, cap].forEach(m => { m.castShadow = true; c.head.add(m); });
}

/* ---------------- corazones de cubitos 3D ---------------- */
const HMAT = {
  K: std({ color: '#1a0a0a', roughness: 0.4, metalness: 0.1 }),
  R: phys({ color: '#e0202e', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, emissive: '#ff1030', emissiveIntensity: 0.1 }),
  r: phys({ color: '#9e1220', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1, emissive: '#80101c', emissiveIntensity: 0.05 }),
  W: std({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 0.2 }),
};
function crackX(y) { for (let i = 0; i < CRACK.length - 1; i++) { const [x1, y1] = CRACK[i], [x2, y2] = CRACK[i + 1]; if (y <= y2) return lerp(x1, x2, clamp((y - y1) / (y2 - y1), 0, 1)); } return 4.5; }
function buildHeart() {
  const G = new THREE.Group(), L = new THREE.Group(), R = new THREE.Group(); G.add(L, R);
  MCH.forEach((row, j) => [...row].forEach((k, i) => {
    if (k === '.') return; const m = new THREE.Mesh(BOXG, HMAT[k]); m.scale.set(1, 1, k === 'K' ? 2 : 3); m.position.set(i - 4, 3.5 - j, 0);
    m.castShadow = m.receiveShadow = true; ((i + 0.5) < crackX(j + 0.5) ? L : R).add(m);
  }));
  return { G, L, R };
}

/* ---------------- avatares estilo Roblox en 3D ---------------- */
function faceCanvas(kind, sleep, tongue) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#111'; x.strokeStyle = '#111'; x.lineCap = 'round';
  if (sleep) { x.lineWidth = 10; [88, 168].forEach(ex => { x.beginPath(); x.arc(ex, 112, 20, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke(); }); }
  else { [88, 168].forEach(ex => { x.beginPath(); x.ellipse(ex, 112, 14, 22, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(ex - 4, 104, 5, 0, 7); x.fill(); x.fillStyle = '#111'; }); }
  x.lineWidth = 9; x.beginPath(); x.arc(128, 150, 36, 0.18 * Math.PI, 0.82 * Math.PI); x.stroke();
  if (tongue) { x.fillStyle = '#f08a9a'; x.beginPath(); x.roundRect(114, 180, 28, 26, 12); x.fill(); }
  if (kind === 'girl') { x.lineWidth = 6; [[62, 92, 52, 80], [194, 92, 204, 80]].forEach(([a, b, cc, d]) => { x.beginPath(); x.moveTo(a, b); x.lineTo(cc, d); x.stroke(); });
    x.fillStyle = 'rgba(242,120,140,0.45)'; [70, 186].forEach(ex => { x.beginPath(); x.ellipse(ex, 152, 18, 10, 0, 0, 7); x.fill(); }); }
  return c;
}
function shirtCanvas(boy, sleeveSplit) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); const r = rng(boy ? 7 : 8);
  if (sleeveSplit) { x.fillStyle = boy ? '#c98e66' : '#f3cdb8'; x.fillRect(0, 0, 256, 256); x.fillStyle = boy ? '#17171b' : '#f7f7f5'; x.fillRect(0, 0, 256, 100); }
  else { x.fillStyle = boy ? '#17171b' : '#f7f7f5'; x.fillRect(0, 0, 256, 256); }
  if (boy) { x.fillStyle = '#4a5060'; for (let i = 0; i < 22; i++) { x.beginPath(); x.ellipse(r() * 256, r() * (sleeveSplit ? 100 : 256), 10 + r() * 22, 6 + r() * 12, r() * 3, 0, 7); x.fill(); }
    if (!sleeveSplit) { x.fillStyle = '#4f6fa8'; x.beginPath(); x.ellipse(128, 140, 60, 28, 0, 0, 7); x.fill(); x.fillStyle = '#d9a83a'; x.beginPath(); x.ellipse(128, 140, 34, 13, 0, 0, 7); x.fill(); } }
  if (!sleeveSplit) { x.fillStyle = boy ? '#c98e66' : '#f3cdb8'; x.beginPath(); x.moveTo(98, 0); x.lineTo(158, 0); x.lineTo(128, 44); x.fill(); }
  return c;
}
function buildAvatar(boy, o = {}) {
  const G = new THREE.Group(), parts = { G }; const skin = boy ? '#c98e66' : '#f3cdb8';
  const skinM = phys({ color: skin, roughness: 0.55, clearcoat: 0.2 });
  const rb = (w, h, d, m, r = 0.12) => { const me = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m); me.castShadow = me.receiveShadow = true; return me; };
  const grp = (x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); G.add(g); return g; };
  const pantsM = std({ color: boy ? '#2f3139' : '#6f8fc4', roughness: 0.8 }), shoeM = std({ color: '#f2f2f2', roughness: 0.5 });
  ['legL', 'legR'].forEach((k, i) => { parts[k] = grp(i ? 0.5 : -0.5, 2, 0); const l = rb(0.96, 2, 0.96, pantsM); l.position.y = -1; parts[k].add(l); const s = rb(1, 0.35, 1.08, shoeM, 0.1); s.position.set(0, -1.85, 0.04); parts[k].add(s); });
  const torso = rb(2, 2, 1, std({ map: ctex(shirtCanvas(boy, false), false), roughness: 0.8 })); torso.position.y = 3; G.add(torso);
  const armM = std({ map: ctex(shirtCanvas(boy, true), false), roughness: 0.75 });
  ['armL', 'armR'].forEach((k, i) => { parts[k] = grp(i ? 1.5 : -1.5, 3.95, 0); const a = rb(0.96, 2, 0.96, armM); a.position.y = -0.95; parts[k].add(a); });
  parts.head = grp(0, 4, 0);
  const head = rb(1.2, 1.2, 1.2, skinM, 0.32); head.position.y = 0.62; parts.head.add(head);
  const fm = std({ map: ctex(faceCanvas(boy ? 'boy' : 'girl', false, boy && o.tongue), false), transparent: true, roughness: 0.6 });
  parts.faces = [fm.map, ctex(faceCanvas(boy ? 'boy' : 'girl', true, false), false)];
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), fm); face.position.set(0, 0.6, 0.605); parts.head.add(face);
  parts.setSleep = s => { fm.map = parts.faces[s ? 1 : 0]; };
  const hairM = phys({ color: boy ? '#16110f' : '#e3c27a', roughness: 0.45, sheen: 1, sheenColor: boy ? '#555' : '#fff3c4' });
  if (boy) {
    const cap = rb(1.32, 0.5, 1.32, hairM, 0.2); cap.position.set(0, 1.18, -0.02); parts.head.add(cap);
    for (let i = 0; i < 5; i++) { const b = rb(0.3, 0.36, 0.2, hairM, 0.08); b.position.set(-0.5 + i * 0.25, 0.98 - (i % 2) * 0.06, 0.6); b.rotation.z = (i - 2) * 0.15; parts.head.add(b); }
    const back = rb(1.3, 0.9, 0.3, hairM, 0.12); back.position.set(0, 0.85, -0.55); parts.head.add(back);
  } else {
    const cap = rb(1.36, 0.42, 1.36, hairM, 0.2); cap.position.set(0, 1.2, -0.02); parts.head.add(cap);
    const back = rb(1.4, 2.5, 0.42, hairM, 0.18); back.position.set(0, 0.05, -0.6); parts.head.add(back);
    [-1, 1].forEach(sd => { const s = rb(0.24, 1.9, 1.0, hairM, 0.1); s.position.set(sd * 0.7, 0.35, -0.1); parts.head.add(s); });
    const clip = rb(0.3, 0.1, 0.1, std({ color: '#ff7aa8', roughness: 0.3 }), 0.04); clip.position.set(-0.35, 1.05, 0.66); clip.rotation.z = 0.3; parts.head.add(clip);
  }
  parts.pose = (q = {}) => {
    parts.armL.rotation.set(q.armLx || 0, 0, -(q.armL || 0)); parts.armR.rotation.set(q.armRx || 0, 0, (q.armR || 0));
    parts.legL.rotation.x = q.legL || 0; parts.legR.rotation.x = q.legR || 0; parts.head.rotation.set(q.headX || 0, q.headY || 0, q.headZ || 0);
  };
  return parts;
}

/* =====================================================================
   ESCENAS
   ===================================================================== */
const SC = {};

/* ---- 1. Espejo dorado que gira y se vuelve diamante ---- */
SC.mirror = {
  build() {
    const s = newScene(1.1), c = cam(35); c.position.set(0, 0, 8.5); c.lookAt(0, 0, 0);
    s.add(new THREE.HemisphereLight('#ffe6f4', '#3a1250', 0.6));
    const key = new THREE.DirectionalLight('#ffffff', 2.4); key.position.set(3, 4, 6); s.add(key);
    const rim = new THREE.PointLight('#ff7ac8', 25, 0, 2); rim.position.set(-3, 2, 3); s.add(rim);
    const M = new THREE.Group(); s.add(M);
    // marco de bloques de oro en óvalo pixelado
    const B = 0.1, AX = 1.08, AY = 1.42, FR = [], r0 = rng(9), GOLDS = ['#f2c14e', '#e6ad2e', '#ffd86b', '#d99b22'];
    const mask = document.createElement('canvas'); const NX = Math.round(AX * 2 / B), NY = Math.round(AY * 2 / B); mask.width = NX; mask.height = NY; const mx = mask.getContext('2d'); mx.fillStyle = '#000'; mx.fillRect(0, 0, NX, NY);
    for (let i = -NX / 2; i < NX / 2; i++) for (let j = -NY / 2; j < NY / 2; j++) {
      const x = (i + 0.5) * B, y = (j + 0.5) * B, e = Math.sqrt((x / AX) ** 2 + (y / AY) ** 2);
      if (e < 0.8) { mx.fillStyle = '#fff'; mx.fillRect(i + NX / 2, NY / 2 - 1 - j, 1, 1); }
      else if (e < 0.87) FR.push([i + 0.5, j + 0.5, 0.3, (i + j) % 2 ? '#ff8fbf' : '#ff6fa8']);
      else if (e < 1.13) { const g = GOLDS[Math.floor(r0() * 4)]; FR.push([i + 0.5, j + 0.5, 0, g, 1, 1, 1.6]); }
      if (e < 1.13) FR.push([i + 0.5, j + 0.5, -0.8, '#b8861c']);
    }
    M.add(colorBlocks(FR, B, { roughness: 0.28, metalness: 0.85 }));
    // perlas/pepitas de oro y gemas de bloque alrededor
    const NUG = []; for (let i = 0; i < 28; i++) { const an = i / 28 * Math.PI * 2; NUG.push([Math.cos(an) * 1.2 / 0.07, Math.sin(an) * 1.57 / 0.07, 0.6, i % 2 ? '#fff6e8' : '#ffd86b']); }
    M.add(colorBlocks(NUG, 0.07, { roughness: 0.2, metalness: 0.4, clearcoat: 1 }));
    this.gems = [];
    for (let i = 0; i < 8; i++) { const an = i / 8 * Math.PI * 2 + Math.PI / 8; const g = new THREE.Mesh(BOXG, phys({ color: i % 2 ? '#ff4d8d' : '#5ee7ff', roughness: 0.05, metalness: 0.1, clearcoat: 1, emissive: i % 2 ? '#ff2070' : '#20c0ff', emissiveIntensity: 0.6 }));
      g.scale.setScalar(0.13); g.position.set(Math.cos(an) * AX * 1.0, Math.sin(an) * AY * 1.0, 0.12); M.add(g); this.gems.push(g); }
    // corona: corazón de píxeles rojo con borde dorado
    this.crest = new THREE.Group(); this.crest.position.set(0, AY + 0.28, 0.05); M.add(this.crest);
    const HL = []; HEART.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') HL.push([i - 3, 2.5 - j, 0.4, (i === 1 && j === 1) ? '#ffd1dc' : '#ff2a55']); }));
    HEART.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') HL.push([i - 3, 2.5 - j, -0.4, '#f2c14e', 1.3, 1.3, 1]); }));
    this.crest.add(colorBlocks(HL, 0.075, { roughness: 0.2, metalness: 0.3, emissive: '#ff1040', emissiveIntensity: 0.15 }));
    // lazo de píxeles
    const BOW = ['PP...PP', 'PPP.PPP', 'PPPKPPP', 'PPP.PPP', 'PP...PP'], BL = [];
    BOW.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') BL.push([i - 3, 2 - j, 0, ch === 'K' ? '#ff3f8a' : ((i + j) % 2 ? '#ff6fa8' : '#ff8fbf')]); }));
    const bow = colorBlocks(BL, 0.07, { roughness: 0.5 }); bow.position.set(0, -AY - 0.12, 0.12); M.add(bow);
    // cristal con la foto (borde escalonado tipo Minecraft)
    const mt = ctex(mask);
    const pt = photoTex(CARA2);
    pt.repeat.set(0.76, 1); pt.offset.set(0.12, 0);
    this.glassM = std({ map: pt, emissiveMap: pt, emissive: '#ffffff', emissiveIntensity: 0.3, roughness: 0.12, metalness: 0, alphaMap: mt, alphaTest: 0.5 });
    const pg = new THREE.PlaneGeometry(AX * 2, AY * 2);
    M.add(new THREE.Mesh(pg, this.glassM));
    this.fogM = new THREE.MeshBasicMaterial({ color: '#fff0f8', transparent: true, opacity: 1, alphaMap: mt });
    const fog = new THREE.Mesh(pg, this.fogM); fog.position.z = 0.006; M.add(fog);
    const sc = document.createElement('canvas'); sc.width = 32; sc.height = 32; const sx = sc.getContext('2d');
    sx.fillStyle = 'rgba(255,255,255,0.55)'; for (let y = 0; y < 32; y++) sx.fillRect(Math.round(8 - y * 0.25), y, 4, 1);
    sx.fillStyle = 'rgba(255,255,255,0.3)'; for (let y = 0; y < 32; y++) sx.fillRect(Math.round(15 - y * 0.25), y, 2, 1);
    this.shineT = ctex(sc); this.shineT.wrapS = THREE.RepeatWrapping; this.shineT.repeat.set(0.5, 1);
    const shine = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: this.shineT, alphaMap: mt, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); shine.position.z = 0.012; M.add(shine);
    // diamante de vóxeles
    const GEM = ['....OOOOOOO....', '...OLLWLLLLO...', '..OLWWLLLLLCO..', '.OLLLLLLLLCCCO.', 'OCCCCCCCCCCCCCO', '.OCLLLLLLLLCCO.', '..OCLLLLLLCCO..', '...OCLLLLCCO...', '....OCLLCCO....', '.....OCCCO.....', '......OCO......', '.......O.......'];
    const GC = { O: '#1c8f99', L: '#8ff3f0', W: '#ffffff', C: '#3fd0d4' }, GL = [];
    GEM.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; for (let z = -1; z <= 1; z++) GL.push([i - 7, 5.5 - j, z, GC[ch]]); }));
    this.dMat = { roughness: 0.05, metalness: 0.1, clearcoat: 1, emissive: '#2fc8d0', emissiveIntensity: 0.12 };
    this.D = colorBlocks(GL, 0.14, this.dMat); this.D.visible = false; s.add(this.D);
    this.minis = []; for (let i = 0; i < 6; i++) { const m = colorBlocks(GL, 0.14, this.dMat); m.castShadow = false; m.scale.setScalar(0.2); m.visible = false; s.add(m); this.minis.push(m); }
    Object.assign(this, { s, c, M });
  },
  update(t) {
    const { M } = this, enter = easeOutBack(t / 0.9), e = ease(t / 0.9), bob = Math.sin(t * 2.4) * 0.07;
    const spinK = clamp((t - 2.9) / 1.0, 0, 1), sk = spinK < 0.5 ? 2 * spinK * spinK : 1 - Math.pow(-2 * spinK + 2, 2) / 2, phi = sk * Math.PI * 4;
    this.swapped = phi > Math.PI * 2.5;
    const shake = t > 2.4 && t < 2.9 ? Math.sin(t * 70) * 0.03 : 0;
    M.position.set(shake, 0.35 + bob + (1 - e) * 4, 0); M.scale.setScalar(Math.max(0.001, enter));
    M.rotation.set(Math.sin(t * 1.1) * 0.08, Math.sin(t * 0.9) * 0.28 + phi + (1 - e) * 2, (1 - e) * -1.2 + Math.sin(t * 1.3) * 0.04);
    this.fogM.opacity = 1 - ease((t - 0.5) / 1.1);
    this.shineT.offset.x = -t * 0.45;
    this.glassM.emissiveIntensity = 0.3 + clamp((t - 2.6) / 0.9, 0, 1) * 1.6;
    this.gems.forEach((g, i) => { g.rotation.set(t * 2 + i, t * 1.5, 0); });
    const hb = 1 + Math.max(0, Math.sin(t * Math.PI / BEAT * 2)) * 0.12; this.crest.scale.setScalar(hb);
    M.visible = !this.swapped; this.D.visible = this.swapped;
    if (this.swapped) {
      const k = easeOutBack((t - 3.5) / 0.7), pop = 1 + 0.05 * Math.sin(t * 2.5);
      this.D.scale.setScalar(Math.max(0.001, 1.05 * k * pop)); this.D.position.set(0, 0.35 + bob, 0); this.D.rotation.set(0.25 + Math.sin(t) * 0.1, phi + t * 0.9, 0);
      this.minis.forEach((m, i) => { const a = t * 1.2 + i * 1.047; m.visible = t > 3.8; m.position.set(Math.cos(a) * 2.1, 0.5 + Math.sin(a * 2) * 0.2, Math.sin(a) * 1.2); m.rotation.y = t * 3 + i; });
    }
    bloom.strength = this.swapped ? 0.32 : 0.22 + clamp((t - 2.6) / 0.9, 0, 1) * 0.4;
    return this.c;
  },
  bg(t) {
    const g = ctx.createRadialGradient(W / 2, 560, 50, W / 2, 560, 950); g.addColorStop(0, '#7a2f8a'); g.addColorStop(0.5, '#3d1550'); g.addColorStop(1, '#12061c'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const r = rng(3);
    for (let i = 0; i < 26; i++) { const x = r() * W + Math.sin(t + i) * 20, y = H - ((t * (20 + r() * 50) + r() * H) % (H + 200)) + 100, rad = 14 + r() * 40;
      const bg = ctx.createRadialGradient(x, y, 0, x, y, rad); const col = ['255,143,191', '255,214,236', '186,140,255', '255,230,150'][i % 4];
      bg.addColorStop(0, `rgba(${col},0.35)`); bg.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill(); }
    const rayA = clamp((t - 2.4) / 0.8, 0, 1);
    if (rayA > 0) { ctx.save(); ctx.translate(W / 2, 560); ctx.rotate(t * 0.6); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 14; i++) { ctx.rotate(Math.PI / 7); const lg = ctx.createLinearGradient(0, 0, 0, -800); lg.addColorStop(0, `rgba(255,220,250,${0.3 * rayA})`); lg.addColorStop(1, 'rgba(255,220,250,0)');
        ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-70, -800); ctx.lineTo(70, -800); ctx.lineTo(14, 0); ctx.fill(); } ctx.restore(); }
  },
  fg(t) {
    const r = rng(33);
    for (let i = 0; i < 16; i++) { const x = (r() * W + Math.sin(t * 1.5 + i) * 40), y = ((t * (60 + r() * 60) + r() * H) % (H + 100)) - 50;
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * 2 + i); ctx.globalAlpha = 0.8;
      if (i % 3) { ctx.fillStyle = i % 2 ? '#ff8fbf' : '#ffc2dc'; ctx.fillRect(-8, -4, 16, 8); } else { pixHeart(ctx, -10, -9, 3); }
      ctx.restore(); }
    const cy = 560;
    if (t > 0.9) { for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2 + t * 1.4, rr2 = this.swapped ? 330 : 290;
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 5 + i); sparkle(ctx, W / 2 + Math.cos(a) * rr2 * 0.95, cy + Math.sin(a) * rr2 * 1.2, 7 + (i % 3) * 3, i % 2 ? '#ffd6ec' : '#fff6c8'); } ctx.globalAlpha = 1; }
    const swapT = 3.5, lt = t - swapT;
    if (lt > 0 && lt < 1.6) { const rp = rng(6);
      for (let i = 0; i < 46; i++) { const a = rp() * 6.28, v = 300 + rp() * 600; ctx.globalAlpha = Math.max(0, 1 - lt / 1.4); sparkle(ctx, W / 2 + Math.cos(a) * v * lt, cy + Math.sin(a) * v * lt + 200 * lt * lt, 8 + rp() * 12, ['#fff', '#9be8ff', '#ffd6ec', '#ffe08a'][i % 4]); }
      ctx.globalAlpha = Math.max(0, 1 - lt / 0.8); ctx.strokeStyle = '#fff'; ctx.lineWidth = 10 * (1 - lt / 0.8) + 1; ctx.beginPath(); ctx.arc(W / 2, cy, 40 + lt * 700, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
    if (this.swapped) { for (let i = 0; i < 6; i++) { const p = i * 1.3; ctx.globalAlpha = Math.max(0, Math.sin(t * 4 + p)); sparkle(ctx, W / 2 + Math.cos(p * 2) * 150, cy + Math.sin(p * 3) * 100, 16 + i * 3, ['#fff', '#ffe08a', '#ffc2f0', '#b8f3ff', '#fff', '#fff'][i]); } ctx.globalAlpha = 1; }
    const fl = 1 - Math.abs(t - swapT) / 0.22; if (fl > 0) { ctx.globalAlpha = fl; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  },
};

/* ---- 2+3. Corazón que se rompe, el otro lo une, se ilumina y suben al cielo ---- */
SC.hearts = {
  build() {
    const s = newScene(0.08), c = cam(35);
    this.floorM = std({ color: '#0a080c', roughness: 0.6, metalness: 0, transparent: true });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), this.floorM); floor.rotation.x = -Math.PI / 2; floor.position.y = -2.2; floor.receiveShadow = true; s.add(floor);
    const spot = new THREE.SpotLight('#fff1e6', 9, 0, 0.42, 0.6, 0); spot.position.set(0, 7.5, 0.8); spot.target.position.set(0, -2.2, 0); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0005;
    s.add(spot, spot.target);
    this.coneM = new THREE.MeshBasicMaterial({ color: '#ffeef6', transparent: true, opacity: 0.035, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.9, 9.7, 48, 1, true), this.coneM); cone.position.set(0, 7.5 - 4.85, 0.6); s.add(cone);
    this.hemi = new THREE.HemisphereLight('#ffd6ec', '#200010', 0.12); s.add(this.hemi);
    this.pink = new THREE.PointLight('#ff4fa8', 0, 0, 0); s.add(this.pink);
    this.fill = new THREE.DirectionalLight('#ffd0e8', 0); this.fill.position.set(2, 3, 6); s.add(this.fill);
    this.H1 = buildHeart(); this.H2 = buildHeart(); this.HG = new THREE.Group(); this.HG.add(this.H1.G, this.H2.G); s.add(this.HG);
    this.shards = []; for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(BOXG, i % 2 ? HMAT.R : HMAT.r); m.castShadow = true; m.scale.setScalar(0.11); s.add(m); this.shards.push(m); }
    this.clouds = []; const r = rng(71);
    for (let i = 0; i < 16; i++) { const cl = cloud3(100 + i, 4 + Math.floor(r() * 4)); cl.position.set((i % 2 ? 1 : -1) * (3 + r() * 4), 4 + i * 1.6 + r(), -9 - r() * 6); cl.scale.setScalar(0.7 + r() * 0.6); s.add(cl); this.clouds.push(cl); }
    Object.assign(this, { s, c, spot, cone });
  },
  update(lt) {
    const { H1, H2 } = this, S = 0.22;
    const hugK = ease((lt - 4.9) / 0.6), split = ease((lt - 2.2) / 0.5) * (1 - hugK);
    const lit = ease((lt - 7.4) / 1.2), up = ease((lt - 8.7) / 3);
    const beat = 1 + Math.max(0, Math.sin(lt * Math.PI / BEAT * 2)) * 0.05 * (lt < 1.4 || lt > 5.4 ? 1 : 0);
    const appear = Math.max(0.001, ease(lt / 0.7));
    const tremble = lt > 2.7 && lt < 4.9 ? Math.sin(lt * 60) * 0.025 : (lt > 1.4 && lt < 2.2 ? Math.sin(lt * 80) * 0.012 : 0);
    H1.G.scale.setScalar(S * appear * beat); H1.G.position.set(lerp(0, -0.99, ease((lt - 4) / 1)) + tremble, 0.35, 0);
    H2.G.visible = lt > 4; H2.G.scale.setScalar(S * beat); H2.G.position.set(lerp(7, 0.99, ease((lt - 4) / 1.1)), 0.35, 0);
    H1.L.position.set(-split * 1.3, -split * 0.5, 0); H1.L.rotation.z = split * 0.28; H1.R.position.set(split * 1.3, -split * 0.5, 0); H1.R.rotation.z = -split * 0.28;
    const ry = Math.sin(lt * 0.8) * 0.35;
    // pedacitos que caen
    this.shards.forEach((m, i) => { const r = rng(300 + i); const st = 2.2 + r() * 0.5, d = lt - st; m.visible = d > 0 && lt < 7.4;
      if (d > 0) { const vx = (r() - 0.5) * 1.2, vz = (r() - 0.5) * 0.8; let y = 0.2 + 0.8 * d - 4.9 * d * d; y = Math.max(y, -2.2 + 0.055); m.position.set(H1.G.position.x + vx * d, y, vz * d + 0.3); m.rotation.set(d * 5 * r(), d * 4, d * 3 * r()); } });
    // luz rosa y subida
    this.spot.intensity = 9 * (1 - lit); this.coneM.opacity = 0.035 * (1 - lit); this.floorM.opacity = 1 - lit;
    this.hemi.intensity = 0.12 + lit * 0.9; this.fill.intensity = lit * 1.2;
    HMAT.R.emissive.set(lit > 0 ? '#ff3a8a' : '#ff1030'); HMAT.R.emissiveIntensity = 0.1 + lit * 0.3; HMAT.r.emissiveIntensity = 0.05 + lit * 0.15;
    this.HG.position.set(Math.sin(lt * 2.2) * 0.3 * up, up * 15, 0); this.HG.rotation.set(0, ry, Math.sin(lt * 2.2) * 0.06 * up);
    this.pink.position.set(this.HG.position.x, 0.4 + this.HG.position.y, 2); this.pink.intensity = lit * 2;
    this.clouds.forEach(cl => { cl.visible = lit > 0.02; });
    this.c.position.set(0, 0.9 + up * 14.2, 13); this.c.lookAt(0, 0.1 + up * 14.2, 0);
    this.heartScreen = toScreen(V(this.HG.position.x, 0.35 + this.HG.position.y, 0), this.c);
    this.up = up; this.lit = lit;
    bloom.strength = 0.3 + lit * 0.25;
    return this.c;
  },
  bg(lt) {
    const lit = ease((lt - 7.4) / 1.2);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    if (lit > 0) { ctx.globalAlpha = lit; const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ff8cc6'); g.addColorStop(1, '#ffd9ec'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  },
  fg(lt) {
    const [hx, hy] = this.heartScreen || [W / 2, 600];
    if (lt > 5.4 && lt < 7.6) { const r = rng(12); for (let i = 0; i < 14; i++) { const d = lt - 5.4 - r() * 1; if (d < 0) continue; ctx.globalAlpha = Math.max(0, 1 - d / 1.2); pixHeart(ctx, W / 2 + (r() - 0.5) * 420, 480 - d * 140 + (r() - 0.5) * 100, 4 + Math.floor(r() * 3), r() < .5 ? '#ff3b6b' : '#ff8fbf'); } ctx.globalAlpha = 1; }
    if (this.lit > 0) { for (let i = 0; i < 10; i++) { const a = lt * 2 + i * 0.63; ctx.globalAlpha = this.lit; sparkle(ctx, hx + Math.cos(a) * 210, hy + Math.sin(a) * 150, 9); } ctx.globalAlpha = 1; }
    if (this.up > 0.02) {
      ctx.strokeStyle = `rgba(255,255,255,${0.6 * this.up})`; ctx.lineWidth = 4; const r2 = rng(15); for (let i = 0; i < 14; i++) { const x = r2() * W, y = (r2() * H + lt * 900) % H; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 80); ctx.stroke(); }
      const r3 = rng(13); for (let i = 0; i < 16; i++) { const d = lt - 8.7 - r3() * 3.2; if (d < 0 || d > 1.4) continue; ctx.globalAlpha = 1 - d / 1.4; pixHeart(ctx, hx + (r3() - 0.5) * 240, hy + 120 + d * 260, 4 + Math.floor(r3() * 2), r3() < .5 ? '#ff3b6b' : '#ffffff'); } ctx.globalAlpha = 1;
    }
  },
};

/* ---- 4. Avión de bloques y zoom a la cabina ---- */
SC.plane = {
  build() {
    const s = newScene(0.7), c = cam(35);
    s.add(new THREE.HemisphereLight('#cfeaff', '#ffd6ea', 1.0));
    this.sun = sun(s, '#fff4e0', 2.6, V(6, 12, 8), 8);
    const u = 0.45, L = []; const W_ = '#f4f4f4', RED = '#d62839', GR = '#8a8a8a';
    for (let x = -6; x <= 7; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      if (y === 1 && x >= 0 && x <= 3) continue; if (Math.abs(z) < 1 && Math.abs(y) < 1 && x > -6 && x < 7) continue;
      L.push([x, y, z, y === 0 ? RED : (x === 7 ? GR : W_)]); }
    for (let x = 0; x <= 3; x++) L.push([x, -0.5, 0, '#3a2a20', 1, 0.2, 2.8]); // piso de cabina
    for (let x = -1; x <= 2; x++) for (let z = -7; z <= 7; z++) if (Math.abs(z) > 1) L.push([x, -0.6, z, Math.abs(z) > 5 ? W_ : RED, 1, 0.45, 1]);
    L.push([-6, 2, 0, RED], [-6, 3, 0, RED], [-5, 2, 0, RED]);
    for (let z = -3; z <= 3; z++) if (Math.abs(z) > 1) L.push([-6, 0.6, z, W_, 1, 0.4, 1]);
    L.push([1, -2, -1, '#333', 0.5, 1, 0.5], [1, -2, 1, '#333', 0.5, 1, 0.5], [8, 0, 0, '#444', 0.6, 0.6, 0.6]);
    for (let i = -5; i <= 5; i += 2) [-1.52, 1.52].forEach(z => L.push([i, 0.75, z / 1.52 * 1.51, '#9fd8ff', 0.6, 0.3, 0.05]));
    const PL = new THREE.Group(); const body = colorBlocks(L, u, { roughness: 0.4, metalness: 0.15 }); PL.add(body);
    this.prop = new THREE.Group(); this.prop.position.set(8.4 * u, 0, 0); PL.add(this.prop);
    const blade = new THREE.Mesh(BOXG, std({ color: '#2a2a2a', roughness: 0.4 })); blade.scale.set(0.06, 2.4, 0.16); this.prop.add(blade);
    const blur = new THREE.Mesh(new THREE.CircleGeometry(1.2, 48), new THREE.MeshBasicMaterial({ color: '#cccccc', transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })); blur.rotation.y = Math.PI / 2; this.prop.add(blur);
    const glassM = phys({ color: '#d8f2ff', roughness: 0.02, metalness: 0, transparent: true, opacity: 0.2, clearcoat: 1, envMapIntensity: 2, side: THREE.DoubleSide, depthWrite: false });
    const ws = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.55, 1.3), glassM); ws.position.set(3.6 * u, 0.75 * u + 0.28, 0); ws.rotation.z = -0.35; PL.add(ws);
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); [this.boy, this.girl].forEach((ch, i) => { addGoggles(ch); ch.G.scale.setScalar(0.72); ch.G.rotation.y = Math.PI / 2; ch.G.position.set(1.4 * u, -0.38, i ? 0.3 : -0.3); PL.add(ch.G); });
    shadows(PL); s.add(PL);
    this.clouds = new THREE.Group(); const r = rng(81);
    for (let i = 0; i < 26; i++) { const cl = cloud3(200 + i, 4 + Math.floor(r() * 4)); cl.position.set(-25 + r() * 90, (i % 2 ? 1 : -1) * (5 + r() * 4), -16 + r() * 8); this.clouds.add(cl); }
    s.add(this.clouds);
    Object.assign(this, { s, c, PL, u });
  },
  update(t) {
    const { PL, c, u } = this;
    const px = t < 2.4 ? lerp(-9, 0, ease(t / 2.4)) : 0;
    PL.position.set(px, Math.sin(t * 2) * 0.12, 0); PL.rotation.set(Math.sin(t * 1.3) * 0.07, 0, Math.sin(t * 1.7) * 0.03);
    this.prop.rotation.x = t * 45;
    this.clouds.position.x = -t * 7;
    const sm = t > 4.4; this.boy.pose({ smile: sm, headY: sm ? 0.25 : 0, armR: 0, armL: 0 }); this.girl.pose({ smile: true, headY: sm ? -0.25 : 0 });
    const k = ease((t - 2.3) / 1.5);
    const A = V(px + 8, 3.2, 13), B = V(3.05 * u + 1.7, 1.05, 0);
    const pos = A.clone().lerp(B, k); pos.y += Math.sin(k * Math.PI) * 0.8; pos.z = lerp(13, 0, k) + Math.sin(k * Math.PI) * 1.2;
    if (t > 3.8) { pos.x += Math.sin(t * 31) * 0.006; pos.y += Math.sin(t * 27) * 0.006; }
    c.position.copy(pos); c.fov = lerp(35, 52, k); c.updateProjectionMatrix();
    const look = V(px + 0.5, 0.3, 0).lerp(V(1.4 * u, 0.72, 0), k); c.lookAt(look.x, look.y + PL.position.y, look.z);
    this.sun.position.set(6 + px, 12, 8); this.sun.target.position.set(px, 0, 0);
    this.inside = k; bloom.strength = 0.3;
    return c;
  },
  bg(t) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#5bb8ff'); g.addColorStop(1, '#ffd0e6'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); },
  fg(t) { if (t > 4.3) { const r = rng(18); for (let i = 0; i < 8; i++) { const d = t - 4.3 - r() * 1.2; if (d < 0) continue; ctx.globalAlpha = Math.max(0, 1 - d / 1.5); pixHeart(ctx, W / 2 + (r() - 0.5) * 260, 420 - d * 130, 5); } ctx.globalAlpha = 1; } },
};

/* ---- 5. Playa de bloques ---- */
SC.beach = {
  build() {
    const s = newScene(0.6), c = cam(38);
    s.add(new THREE.HemisphereLight('#bfe6ff', '#e8d9a0', 0.9));
    sun(s, '#fff1d6', 3.0, V(7, 11, 6), 12);
    const sand = []; for (let x = -11; x <= 11; x++) for (let z = -6; z <= 6; z++) { sand.push([x, 0, z]); if (z === 6 || Math.abs(x) === 11) sand.push([x, -1, z]); }
    s.add(blocks(sand, 'sand'));
    this.water = []; for (let x = -16; x <= 16; x++) for (let z = -7; z >= -30; z--) this.water.push([x, -0.2, z]);
    this.waterMesh = blocks(this.water, 'water'); this.waterMesh.castShadow = false; s.add(this.waterMesh);
    const tr = []; for (let i = 1; i <= 6; i++) tr.push([-6 + Math.floor(i / 3) * 0.3, i, -2]); s.add(blocks(tr, 'wood'));
    const lv = []; [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-2, 0], [2, 0], [0, -2], [0, 2], [-3, -0.6], [3, -0.6], [0.0, 3]].forEach(([dx, dz]) => lv.push([-5.4 + dx, 7 + (Math.abs(dx) + Math.abs(dz) > 2 ? -0.6 : 0), -2 + dz]));
    s.add(blocks(lv, 'leaf'));
    const U = []; for (let y = 1; y <= 4; y++) U.push([4.5, y, -1, '#eeeeee', 0.3, 1, 0.3]);
    for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) if (Math.abs(x) + Math.abs(z) <= 3) U.push([4.5 + x, 5 - (Math.abs(x) + Math.abs(z) > 2 ? 0.4 : 0), -1 + z, (x + 10) % 2 ? '#ff4d6d' : '#ffffff', 1, 0.35, 1]);
    U.push([-1.6, 0.53, 2.2, '#ff8fbf', 2.6, 0.06, 1.4], [2.5, 0.75, 2.4, '#e2cf8c', 1.2, 0.5, 1.2], [2.0, 1.15, 1.95, '#e2cf8c', 0.35, 0.6, 0.35], [3.0, 1.15, 1.95, '#e2cf8c', 0.35, 0.6, 0.35], [2.0, 1.15, 2.85, '#e2cf8c', 0.35, 0.6, 0.35], [3.0, 1.15, 2.85, '#e2cf8c', 0.35, 0.6, 0.35]);
    s.add(colorBlocks(U, 1));
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL);
    this.boy.G.position.set(-0.6, 0, 3.2); this.girl.G.position.set(0.6, 0, 3.2); s.add(this.boy.G, this.girl.G);
    shadows(this.boy.G); shadows(this.girl.G);
    Object.assign(this, { s, c });
  },
  update(t) {
    const m = new THREE.Matrix4();
    this.water.forEach((p, i) => { m.makeTranslation(p[0], p[1] + Math.sin(t * 2.2 + p[0] * 0.5 + p[2] * 0.4) * 0.1, p[2]); this.waterMesh.setMatrixAt(i, m); }); this.waterMesh.instanceMatrix.needsUpdate = true;
    const bob = Math.abs(Math.sin(t * Math.PI / BEAT)) * 0.06;
    this.boy.pose({ armR: 2.6 + Math.sin(t * 10) * 0.3, smile: true, baseY: 0.5, bob, headY: 0.15 });
    this.girl.pose({ armL: 0.35, smile: true, baseY: 0.5, bob, headY: -0.15 });
    this.boy.G.rotation.y = 0.12; this.girl.G.rotation.y = -0.12;
    const a = Math.sin(t * 0.3) * 0.25; this.c.position.set(Math.sin(a) * 9, 2.8, 4 + Math.cos(a) * 6.5); this.c.lookAt(0, 1.7, 1.5);
    this.heartScreen = toScreen(V(0, 3.3, 3.2), this.c); bloom.strength = 0.25;
    return this.c;
  },
  bg(t) {
    const g = ctx.createLinearGradient(0, 0, 0, 760); g.addColorStop(0, '#4fb6ff'); g.addColorStop(1, '#d6f1ff'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,250,200,0.5)'; ctx.fillRect(500, 110, 140, 140); ctx.fillStyle = '#fff8c4'; ctx.fillRect(525, 135, 90, 90);
    const r = rng(19); for (let i = 0; i < 5; i++) { const w = 3 + Math.floor(r() * 3), y = 260 + r() * 200, x = ((r() * W + t * 18) % (W + 300)) - 150; ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fillRect(Math.round(x), Math.round(y), w * 32, 32); }
    for (let i = 0; i < 3; i++) { const x = ((t * 60 + i * 260) % (W + 100)) - 50, y = 330 + i * 50 + Math.sin(t * 3 + i) * 8; pix(ctx, x, y, 5, ['K.....K', '.K...K.', '..K.K..', '...K...'], { K: '#333' }); }
  },
  fg(t) { if (t > 1.5) { const k = ease((t - 1.5) / 0.4), [x, y] = this.heartScreen; pixHeart(ctx, x - 42 * k, y - 40 + Math.sin(t * 4) * 6, 12 * k); } },
};

/* ---- 6. Amanecer con el sol de su carita ---- */
SC.sun = {
  thr: 0.92,
  build() {
    const s = newScene(0.3), c = cam(40);
    this.hemi = new THREE.HemisphereLight('#bfe2ff', '#3f6b2a', 0.1); s.add(this.hemi);
    this.light = sun(s, '#ffd9a0', 0.2, V(0, 6, -30), 16);
    const G = [], D = [], T = [];
    const hgt = (x, z) => z > -3 ? 0 : Math.max(0, Math.round(1.2 + 1.4 * Math.sin(x * 0.33 + 1) + 1.3 * Math.cos(z * 0.27) + (z < -12 ? 2 : 0)));
    for (let x = -16; x <= 16; x++) for (let z = -22; z <= 5; z++) { const h = hgt(x, z); G.push([x, h, z]); const mn = Math.min(hgt(x - 1, z), hgt(x + 1, z), hgt(x, z - 1), hgt(x, z + 1)); for (let y = h - 1; y >= Math.min(mn, h - 1); y--) D.push([x, y, z]); }
    s.add(blocks(G, 'grass')); s.add(blocks(D, 'dirt'));
    [[-7, -6], [6, -9], [-10, -14], [10, -4]].forEach(([x, z]) => { const h = hgt(x, z); const tr = [], lv = []; for (let i = 1; i <= 4; i++) tr.push([x, h + i, z]); for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (let dy = 0; dy <= 1; dy++) lv.push([x + dx, h + 4 + dy, z + dz]); s.add(blocks(tr, 'wood')); s.add(blocks(lv, 'leaf')); });
    // sol
    this.SUN = new THREE.Group(); s.add(this.SUN);
    const core = new THREE.Mesh(new THREE.SphereGeometry(5, 48, 32), std({ color: '#ffcc33', emissive: '#ffb400', emissiveIntensity: 2.2 })); this.SUN.add(core);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.25, 0.35, 20, 80), std({ color: '#ffd23f', emissive: '#ffb703', emissiveIntensity: 2.5, metalness: 0.4, roughness: 0.3 })); ring.position.z = 5.2; this.SUN.add(ring);
    const face = new THREE.Mesh(new THREE.CircleGeometry(4.0, 64), new THREE.MeshBasicMaterial({ map: photoTex(CARA_SOL), toneMapped: false, color: '#f2e6d6' })); face.position.z = 5.25; this.SUN.add(face);
    this.rays = new THREE.Group(); this.rays.position.z = 5; this.SUN.add(this.rays);
    const rayM = std({ color: '#ffd23f', emissive: '#ffb703', emissiveIntensity: 2.4 });
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; for (let j = 0; j < (i % 2 ? 3 : 4); j++) { const b = new THREE.Mesh(BOXG, rayM); const rr2 = 5.6 + j * 1.1; b.scale.setScalar(0.9 - j * 0.18); b.position.set(Math.cos(a) * rr2, Math.sin(a) * rr2, 0); b.rotation.z = a; this.rays.add(b); } }
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); [this.boy, this.girl].forEach((ch, i) => { ch.G.rotation.y = Math.PI; ch.G.position.set(i ? -0.55 : 0.55, 0.5, -1.2); s.add(shadows(ch.G)); });
    Object.assign(this, { s, c });
  },
  update(t) {
    const k = ease(t / 3), sy = lerp(-8, 15, ease(t / 2.8));
    this.SUN.position.set(0, sy, -45); this.rays.rotation.z = t * 0.4; this.rays.children.forEach((b, i) => b.scale.setScalar((0.9 - (i % 4) * 0.18) * (1 + 0.1 * Math.sin(t * 4 + i))));
    this.light.intensity = 0.2 + k * 3.2; this.light.position.set(0, sy + 4, -30); this.light.target.position.set(0, 0, 0);
    this.light.color.set(mix('#ff7a3d', '#fff1d6', k)); this.hemi.intensity = 0.1 + k * 1.0;
    this.boy.pose({ armL: 0.25, baseY: 0.5, smile: true }); this.girl.pose({ armR: 0.25, baseY: 0.5, smile: true });
    this.c.position.set(0, 3.4, 12); this.c.lookAt(0, 6.2, -20);
    bloom.strength = 0.35 + k * 0.15;
    return this.c;
  },
  bg(t) {
    const k = ease(t / 3); const g = ctx.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, mix('#0b1240', '#5ec2ff', k)); g.addColorStop(0.7, mix('#3a2a6b', '#ffd0a0', k)); g.addColorStop(1, mix('#5a2a50', '#fff0c4', k));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); const r = rng(22); ctx.globalAlpha = 1 - k; for (let i = 0; i < 60; i++) { ctx.fillStyle = '#fff'; ctx.fillRect(r() * W, r() * 700, 3, 3); } ctx.globalAlpha = 1;
  },
};

/* ---- 7. Viento: isla flotante y letras burbuja ---- */
SC.wind = {
  build() {
    const s = newScene(0.7), c = cam(38);
    s.add(new THREE.HemisphereLight('#d6f0ff', '#ffd6ea', 1.1)); sun(s, '#ffffff', 2.4, V(5, 10, 7), 8);
    this.I = new THREE.Group(); s.add(this.I);
    const top = [], dirt = [], stone = [];
    for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) { const d = Math.abs(x) + Math.abs(z); if (d > 4) continue; top.push([x, 0, z]); for (let y = -1; y >= -4 + d * 0.6; y--) (y < -2 ? stone : dirt).push([x, y, z]); }
    this.I.add(blocks(top, 'grass')); this.I.add(blocks(dirt, 'dirt')); if (stone.length) this.I.add(blocks(stone, 'stone'));
    const tr = [[-2, 1, -1], [-2, 2, -1], [-2, 3, -1]], lv = []; for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) lv.push([-2 + dx, 4, -1 + dz]); lv.push([-2, 5, -1]);
    this.I.add(blocks(tr, 'wood')); this.leaves = blocks(lv, 'leaf'); this.I.add(this.leaves);
    this.I.add(colorBlocks([[1.5, 0.75, 1, '#3a8f2c', 0.15, 0.5, 0.15], [1.5, 1.1, 1, '#e63946', 0.35, 0.3, 0.35], [2.2, 0.75, -0.5, '#3a8f2c', 0.15, 0.5, 0.15], [2.2, 1.1, -0.5, '#ffd166', 0.35, 0.3, 0.35]], 1));
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); this.boy.G.position.set(0.1, 0.5, 0.8); this.girl.G.position.set(1.0, 0.5, 0.8); this.I.add(shadows(this.boy.G), shadows(this.girl.G));
    this.bits = []; const r = rng(91);
    for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(BOXG, std({ color: r() < 0.5 ? '#5fae3c' : (r() < 0.5 ? '#ff8fbf' : '#ffd166'), roughness: 0.6 })); m.scale.setScalar(0.18 + r() * 0.15); m.castShadow = true; s.add(m); this.bits.push([m, r(), r(), r()]); }
    Object.assign(this, { s, c });
  },
  update(t) {
    this.I.position.set(0, -4.2 + Math.sin(t * 1.4) * 0.15, 0); this.I.rotation.y = -0.5 + t * 0.12;
    this.boy.pose({ smile: true, armR: 0.5, headY: 0.3 }); this.girl.pose({ smile: true, armL: 0.5, headY: -0.3 });
    this.leaves.rotation.z = Math.sin(t * 3) * 0.02;
    this.bits.forEach(([m, a, b, cc], i) => { const x = ((t * (4 + a * 4) + b * 30) % 22) - 11; m.position.set(x, -6 + cc * 14 + Math.sin(t * 2 + i) * 0.6, -3 + a * 4); m.rotation.set(t * (2 + a * 3), t * 2, t * (1 + b * 2)); });
    this.c.position.set(0, 0.5, 13); this.c.lookAt(0, -0.3, 0); bloom.strength = 0.2;
    return this.c;
  },
  bg(t) {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#9fdcff'); g.addColorStop(1, '#ffe3f1'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const r = rng(25); ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) { const y0 = r() * H, sp = 300 + r() * 300, len = 200 + r() * 200, x0 = ((t * sp + r() * 2000) % (W + 800)) - 400;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 5; ctx.beginPath(); for (let j = 0; j <= 20; j++) { const x = x0 + j / 20 * len, y = y0 + Math.sin(x * 0.012 + t * 2) * 20; j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
  },
  fg(t) {
    bubbleText(ctx, 'Me gusta', W / 2, 330, 120, t, 0.2, { wind: true, depth: 8 });
    bubbleText(ctx, 'el viento,', W / 2, 470, 120, t, 0.8, { wind: true, depth: 8 });
    bubbleText(ctx, 'me gustas tú', W / 2, 640, 96, t, 2.0, { wind: true, stroke: '#7b1fa2', f2: '#e0c3ff', depth: 7, side: '#3f0d63' });
  },
};

/* ---- 8. Sueño en versión Roblox 3D ---- */
SC.dream = {
  build() {
    const s = newScene(0.45), c = cam(40);
    s.add(new THREE.HemisphereLight('#8f8ad8', '#3a2a20', 0.6));
    sun(s, '#b9c8ff', 0.9, V(4, 7, 6), 6);
    // cuarto de bloques: piso y pared de tablones, ventana con luna cuadrada
    const fl = [], wl = [];
    for (let x = -4; x <= 4; x++) for (let z = -3; z <= 3; z++) fl.push([x, -0.5, z]);
    for (let x = -4; x <= 4; x++) for (let y = 0; y <= 8; y++) if (!(x >= 1 && x <= 2 && y >= 4 && y <= 5)) wl.push([x, y + 0.5, -3]);
    s.add(blocks(fl, 'plank')); s.add(blocks(wl, 'wood'));
    const sky = document.createElement('canvas'); sky.width = sky.height = 32; const x = sky.getContext('2d'); x.fillStyle = '#0d1338'; x.fillRect(0, 0, 32, 32);
    x.fillStyle = '#fff'; const r = rng(41); for (let i = 0; i < 14; i++) x.fillRect(Math.floor(r() * 32), Math.floor(r() * 32), 1, 1);
    x.fillStyle = '#eef2ff'; x.fillRect(16, 5, 9, 9); x.fillStyle = '#c9d2f0'; x.fillRect(18, 7, 2, 2); x.fillRect(21, 10, 3, 2);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: ctex(sky) })); win.position.set(1.5, 5, -3.6); s.add(win);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 0.06), phys({ color: '#cfe8ff', roughness: 0.05, transparent: true, opacity: 0.18, depthWrite: false })); glass.position.set(1.5, 5, -3); 
    // cama de Minecraft: base de tablones, cobija roja, almohada blanca
    const BED = [];
    for (let i = 0; i < 4; i++) BED.push([-1.5 + i, 0.28, 0, '#8b5a34', 1, 0.56, 1.4]);
    for (let i = 0; i < 3; i++) BED.push([-0.5 + i, 0.66, 0, '#c9302c', 1.02, 0.22, 1.44]);
    BED.push([-1.5, 0.66, 0, '#f2f2f2', 1.02, 0.22, 1.44]);
    s.add(colorBlocks(BED, 0.62, { roughness: 0.85 }));
    this.blanket = colorBlocks([[0, 0, 0, '#b8282a'], [0, 0.52, 0.02, '#d9413d', 1.02, 0.04, 1.02]], 1, { roughness: 0.95 });
    this.blanket.scale.set(1.86, 0.5, 0.95); this.blanket.position.set(0.33, 0.73, 0.05); s.add(this.blanket);
    // mesita con antorcha
    s.add(blocks([[-2.05 / 0.62, 0.31 / 0.62 + 0.0, 0]], 'plank', 0.62));
    const stick = new THREE.Mesh(BOXG, std({ color: '#6b4a2c' })); stick.scale.set(0.08, 0.4, 0.08); stick.position.set(-2.05, 0.82, 0); s.add(stick);
    const flame = new THREE.Mesh(BOXG, std({ color: '#ffd35a', emissive: '#ffb02e', emissiveIntensity: 3 })); flame.scale.setScalar(0.11); flame.position.set(-2.05, 1.06, 0); s.add(flame); this.flame = flame;
    const lamp = new THREE.PointLight('#ffb766', 7, 7, 1.6); lamp.position.set(-2.05, 1.3, 0.4); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); s.add(lamp); this.lamp = lamp;
    // él dormido (personaje de bloques, ojos cerrados)
    this.boy = buildChar(BOY); this.boy.setSleep(); this.boy.pose({});
    this.boy.G.rotation.z = Math.PI / 2; this.boy.G.scale.setScalar(0.62); this.boy.G.position.set(0.25, 0.67, 0.05); s.add(this.boy.G);
    // nube de sueño de cubos con ella
    this.cloud = new THREE.Group(); s.add(this.cloud);
    const CL = []; const rc = rng(12);
    for (let i = -6; i <= 6; i++) for (let j = -3; j <= 3; j++) { const e = (i * i) / 40 + (j * j) / 10; if (e < 1 || (e < 1.25 && rc() < 0.5)) CL.push([i, j, 0, (i + j) % 2 ? '#ffffff' : '#fff2f9']); }
    const cm = colorBlocks(CL, 0.24, { roughness: 0.9, emissive: '#ffe6f4', emissiveIntensity: 0.35 }); cm.position.z = -0.25; cm.castShadow = false; this.cloud.add(cm);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.1), new THREE.MeshBasicMaterial({ color: '#ffd1ea', transparent: true, opacity: 0.85 })); glow.position.z = -0.1; this.cloud.add(glow);
    this.girl = buildChar(GIRL); this.girl.G.scale.setScalar(0.4); this.girl.G.position.set(0, -0.42, 0.05); this.cloud.add(this.girl.G);
    this.bubbles = [[-0.8, 1.45, 0.12, 0.6], [-0.6, 1.95, 0.18, 0.9], [-0.3, 2.5, 0.24, 1.2]].map(([px, py, rr, st]) => { const m = colorBlocks([[0, 0, 0, '#ffffff']], rr, { roughness: 0.9, emissive: '#fff0fa', emissiveIntensity: 0.3 }); m.position.set(px, py, 0.3); s.add(m); return [m, st]; });
    Object.assign(this, { s, c });
  },
  update(t) {
    const br = Math.sin(t * 2.2); this.blanket.scale.y = 0.5 * (1 + br * 0.04);
    this.flame.scale.setScalar(0.11 * (1 + Math.sin(t * 17) * 0.12)); this.lamp.intensity = 7 + Math.sin(t * 13) * 0.8;
    this.bubbles.forEach(([m, st]) => { const k = easeOutBack((t - st) / 0.35); m.visible = k > 0; m.scale.setScalar(Math.max(0.001, k)); m.rotation.y = t; });
    const ck = easeOutBack((t - 1.5) / 0.6); this.cloud.visible = ck > 0; this.cloud.scale.setScalar(Math.max(0.001, ck)); this.cloud.position.set(0.15, 3.55 + Math.sin(t * 1.6) * 0.06, 0.3);
    this.girl.pose({ armR: 2.3 + Math.sin(t * 6) * 0.35, armL: 0.2, smile: true, headY: Math.sin(t * 2) * 0.15 });
    this.c.position.set(0.1, 2.0, 8.6); this.c.lookAt(0.1, 1.85, 0);
    this.headScreen = toScreen(V(-0.85, 0.95, 0.3), this.c); this.cloudScreen = toScreen(V(0.15, 3.55, 0.3), this.c); this.ck = ck;
    bloom.strength = 0.35;
    return this.c;
  },
  bg() { ctx.fillStyle = '#2d2a5a'; ctx.fillRect(0, 0, W, H); },
  fg(t) {
    const [hx, hy] = this.headScreen;
    for (let i = 0; i < 3; i++) { const lt = (t + i * 0.7) % 2.1; ctx.globalAlpha = Math.sin(lt / 2.1 * Math.PI); pix(ctx, hx + 30 + lt * 50 + Math.sin(lt * 4) * 10, hy - 40 - lt * 120, 5, ['ZZZZ', '..Z.', '.Z..', 'ZZZZ'], { Z: '#ffffff' }); } ctx.globalAlpha = 1;
    if (this.ck > 0.5) { const [cx, cy] = this.cloudScreen, r = rng(26); for (let i = 0; i < 9; i++) { const a = r() * 6.28, p = r() * 6; ctx.globalAlpha = Math.max(0, Math.sin(t * 3 + p)); sparkle(ctx, cx + Math.cos(a) * 250, cy + Math.sin(a) * 140, 12, '#ffd23f'); }
      ctx.globalAlpha = 1; pixHeart(ctx, cx - 230, cy - 60 + Math.sin(t * 3) * 6, 6); pixHeart(ctx, cx + 190, cy - 80 + Math.cos(t * 3) * 6, 5); }
  },
};

/* ---- 9. Bajo el mar ---- */
SC.sea = {
  build() {
    const s = newScene(0.4), c = cam(38); s.fog = new THREE.FogExp2('#0d5f95', 0.045);
    s.add(new THREE.HemisphereLight('#7fd6ff', '#0a2a4a', 1.0)); this.l = sun(s, '#bfeaff', 2.2, V(2, 14, 4), 10);
    const sand = []; for (let x = -12; x <= 12; x++) for (let z = -14; z <= 4; z++) sand.push([x, -4 + (Math.abs(x * 7 + z * 3) % 5 === 0 ? 1 : 0) * 0 , z]); s.add(blocks(sand, 'sand'));
    this.kelp = []; const r = rng(51);
    for (let k = 0; k < 9; k++) { const x = -7 + r() * 14, z = -9 + r() * 10, h = 5 + Math.floor(r() * 5); const segs = []; for (let i = 0; i < h; i++) { const m = new THREE.Mesh(BOXG, std({ color: i % 2 ? '#2e8b3a' : '#3fa64b', roughness: 0.7 })); m.scale.set(0.45, 0.6, 0.45); m.castShadow = true; s.add(m); segs.push(m); } this.kelp.push([x, z, segs, r() * 6]); }
    const coral = []; for (let i = 0; i < 26; i++) coral.push([-8 + r() * 16, -3.2 + r() * 0.6, -6 + r() * 8, ['#ff6f91', '#ff9f1c', '#c77dff', '#ff4d6d'][i % 4], 0.5, 0.6 + r(), 0.5]); s.add(colorBlocks(coral, 1, { roughness: 0.6 }));
    this.fish = []; for (let i = 0; i < 6; i++) { const col = ['#ff9f1c', '#ffd23f', '#ff6fa8', '#7bdff2', '#ff9f1c', '#c77dff'][i]; const f = new THREE.Group(); f.add(colorBlocks([[0, 0, 0, col, 1.2, 0.7, 0.5], [-0.9, 0, 0, col, 0.4, 0.8, 0.15], [0.45, 0.12, 0.26, '#111', 0.15, 0.15, 0.05]], 0.5)); s.add(f); this.fish.push([f, r(), r(), i % 2 ? 1 : -1]); }
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); s.add(shadows(this.boy.G), shadows(this.girl.G));
    this.bub = []; const bm = phys({ color: '#e8f8ff', roughness: 0, metalness: 0, transparent: true, opacity: 0.35, clearcoat: 1, envMapIntensity: 2.5 });
    for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.08 + r() * 0.16, 16, 12), bm); s.add(m); this.bub.push([m, r(), r(), r()]); }
    Object.assign(this, { s, c });
  },
  update(t) {
    this.kelp.forEach(([x, z, segs, p]) => segs.forEach((m, i) => { m.position.set(x + Math.sin(t * 1.8 + p + i * 0.5) * i * 0.07, -3.2 + i * 0.6, z); m.rotation.z = Math.sin(t * 1.8 + p + i * 0.5) * 0.15; }));
    this.fish.forEach(([f, a, b, d], i) => { const x = d * (((t * (1.2 + a) + b * 20) % 20) - 10); f.position.set(x, -1.5 + a * 4 + Math.sin(t * 2 + i) * 0.2, -4 + b * 5); f.rotation.y = d > 0 ? 0 : Math.PI; });
    const sw = Math.sin(t * 3);
    this.boy.G.position.set(-0.9, -2.3 + Math.sin(t * 2) * 0.15, 1.2); this.boy.G.rotation.set(0.2, 0.15, -0.15);
    this.girl.G.position.set(0.9, -2.3 + Math.cos(t * 2) * 0.15, 1.2); this.girl.G.rotation.set(0.2, -0.15, 0.15);
    this.boy.pose({ armR: 2.3 + sw * 0.4, armL: 2.3 - sw * 0.4, walk: t * 4, smile: true }); this.girl.pose({ armR: 2.3 - sw * 0.4, armL: 2.3 + sw * 0.4, walk: t * 4 + 1, smile: true });
    this.bub.forEach(([m, a, b, cc]) => { m.position.set(-6 + a * 12 + Math.sin(t * 2 + b * 6) * 0.2, -4 + ((t * (0.8 + cc) + b * 10) % 10), -5 + cc * 7); });
    this.l.position.set(2 + Math.sin(t) * 2, 14, 4);
    this.c.position.set(0, 0.4, 10); this.c.lookAt(0, 0.2, 0); bloom.strength = 0.3;
    return this.c;
  },
  bg(t) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2bb3e6'); g.addColorStop(1, '#062a5a'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); },
  fg(t) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) { const x = 60 + i * 130 + Math.sin(t * 0.8 + i) * 40; const lg = ctx.createLinearGradient(0, 0, 0, 1100); lg.addColorStop(0, 'rgba(200,240,255,0.14)'); lg.addColorStop(1, 'rgba(200,240,255,0)'); ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(x - 30, 0); ctx.lineTo(x + 30, 0); ctx.lineTo(x + 140, 1100); ctx.lineTo(x - 20, 1100); ctx.fill(); }
    ctx.restore();
    bubbleText(ctx, 'Me gusta la mar,', W / 2, 330, 84, t, 0.4, { rise: 3.0, stroke: '#0b4f8a', f2: '#9fe3ff', depth: 6, side: '#06305a' });
    bubbleText(ctx, 'me gustas tú', W / 2, 450, 84, t, 1.4, { rise: 3.4, stroke: '#0b4f8a', f2: '#ffc2e0', depth: 6, side: '#06305a' });
    if (t < 0.7) { const k = t / 0.7; ctx.fillStyle = `rgba(255,255,255,${1 - k})`; ctx.fillRect(0, 0, W, H); const r = rng(28); for (let i = 0; i < 40; i++) { ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(r() * W, H - k * H * (0.8 + r()), 6 + r() * 20, 0, 7); ctx.stroke(); } }
  },
};

/* ---- 10. Recortes de revistas y periódicos en 3D ---- */
function wordCanvas(st) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); x.font = st.font; const tw = x.measureText(st.txt).width;
  c.width = Math.ceil(tw + 70); c.height = Math.ceil(st.s * 1.6); const hw = tw / 2 + 18, hh = st.s * 0.62, cx = c.width / 2, cy = c.height / 2, j = st.jit;
  x.fillStyle = st.bg; x.beginPath(); x.moveTo(cx - hw + j[0], cy - hh + j[1]); x.lineTo(cx + j[2], cy - hh + j[3]); x.lineTo(cx + hw + j[4], cy - hh + j[5]); x.lineTo(cx + hw + j[6], cy + hh + j[7]); x.lineTo(cx + j[8], cy + hh + j[9]); x.lineTo(cx - hw + j[10], cy + hh + j[11]); x.closePath(); x.fill();
  x.font = st.font; x.fillStyle = st.fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(st.txt, cx, cy + 4); return c;
}
SC.collage = {
  build() {
    if (!COLLAGE) buildCollage();
    const s = newScene(0.6), c = cam(40);
    s.add(new THREE.HemisphereLight('#fff6ea', '#806a50', 0.9)); this.l = sun(s, '#fff4e2', 2.6, V(-3, 10, 5), 9);
    const ct = ctex(COLLAGE, false);
    const table = new THREE.Mesh(new THREE.PlaneGeometry(9, 15), std({ map: ct, roughness: 0.85 })); table.rotation.x = -Math.PI / 2; table.receiveShadow = true; s.add(table);
    const r = rng(61);
    for (let i = 0; i < 14; i++) { const w = 160 + r() * 200, h = 140 + r() * 200, sx = r() * (900 - w), sy = r() * (1500 - h); const cc = document.createElement('canvas'); cc.width = w; cc.height = h; cc.getContext('2d').drawImage(COLLAGE, sx, sy, w, h, 0, 0, w, h);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w / 100, h / 100), std({ map: ctex(cc, false), roughness: 0.8, side: THREE.DoubleSide })); m.rotation.set(-Math.PI / 2 + (r() - 0.5) * 0.15, (r() - 0.5) * 0.1, (r() - 0.5) * 0.8);
      m.position.set(-4 + r() * 8, 0.05 + r() * 0.35, -6.5 + r() * 13); m.castShadow = m.receiveShadow = true; s.add(m); }
    // palabras recortadas
    this.lines = [];
    const mk = (words, z, t0, seed, out) => {
      const cards = words.map((w, i) => { const st = ransomStyle(seed + i * 7, w); const cv2 = wordCanvas(st);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(cv2.width / 70, cv2.height / 70), std({ map: ctex(cv2, false), transparent: true, alphaTest: 0.5, roughness: 0.7, side: THREE.DoubleSide }));
        m.castShadow = true; m.receiveShadow = true; s.add(m); return { m, w: cv2.width / 70, rot: st.rot, dz: st.dy / 150 }; });
      const gap = 0.12, tot = cards.reduce((a, b) => a + b.w, 0) + gap * (cards.length - 1), sc = Math.min(1, 3.9 / tot); let x = -tot * sc / 2;
      cards.forEach((cd, i) => { cd.x = x + cd.w * sc / 2; x += (cd.w + gap) * sc; cd.sc = sc; cd.z = z + cd.dz; cd.t0 = t0 + i * 0.48; cd.out = out; cd.i = i; });
      this.lines.push(...cards);
    };
    mk(['¿Qué', 'voy', 'a', 'hacer?'], -1.0, 0.3, 100, 3.95); mk(['Je', 'ne', 'sais', 'pas'], 0.5, 2.25, 200, 3.95);
    mk(['¿Qué', 'voy', 'a', 'hacer?'], -1.0, 4.3, 300, null); mk(['Je', 'ne', 'sais', 'plus'], 0.5, 6.2, 400, null);
    Object.assign(this, { s, c });
  },
  update(t) {
    this.lines.forEach(cd => { const k = (t - cd.t0) / 0.35; cd.m.visible = k > 0; if (k <= 0) return;
      const e = clamp(k, 0, 1), drop = 1 - e; const o = cd.out != null ? ease((t - cd.out - cd.i * 0.04) / 0.4) : 0; cd.m.visible = o < 1;
      const bounce = e < 1 ? Math.abs(Math.sin(e * Math.PI * 1.5)) * (1 - e) * 0.25 : 0;
      cd.m.position.set(cd.x + o * (cd.i % 2 ? 6 : -6), 0.75 + drop * 3 + bounce + o * 3, cd.z - o * 2);
      cd.m.rotation.set(-Math.PI / 2 + drop * 0.9 - o, drop * 0.5, cd.rot + drop * 1.5 + o * 2); cd.m.scale.setScalar(cd.sc * (1 + drop * 0.4)); });
    const d = Math.sin(t * 0.25) * 0.4; this.c.position.set(d, 8.6 - t * 0.08, 5.2 - t * 0.05); this.c.lookAt(0, 0, -0.35); bloom.strength = 0.1;
    return this.c;
  },
  bg() { ctx.fillStyle = '#d8cfbd'; ctx.fillRect(0, 0, W, H); },
  fg() { const v = ctx.createRadialGradient(W / 2, H / 2, 300, W / 2, H / 2, 820); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.4)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H); },
};

/* ---- 11. Espacio con el planeta corazón de cubitos ---- */
SC.space = {
  build() {
    const s = newScene(0.5), c = cam(35);
    s.add(new THREE.HemisphereLight('#ffd6ec', '#2a0a3a', 0.5));
    const key = new THREE.DirectionalLight('#ffffff', 2.4); key.position.set(-5, 6, 8); s.add(key);
    this.pinkL = new THREE.PointLight('#ff5fa8', 40, 0, 1.5); this.pinkL.position.set(4, -1, 5); s.add(this.pinkL);
    // corazón 3D voxelizado: (x² + 9/4 z² + y² − 1)³ − x² y³ − 9/80 z² y³ ≤ 0
    const st = 0.085, inside = (x, y, z) => { const a = x * x + 2.25 * z * z + y * y - 1; return a * a * a - x * x * y * y * y - 0.1125 * z * z * y * y * y <= 0; };
    const L = [], O = [], r = rng(77), N = Math.ceil(1.4 / st);
    for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) for (let k = -N; k <= N; k++) {
      const x = i * st, y = j * st, z = k * st; if (!inside(x, y, z)) continue;
      if (inside(x + st, y, z) && inside(x - st, y, z) && inside(x, y + st, z) && inside(x, y - st, z) && inside(x, y, z + st) && inside(x, y, z - st)) continue;
      const q = r(); if (q < 0.05) O.push([i, j, k, q < 0.025 ? '#ff9ed0' : '#ffffff']); else L.push([i, j, k, ['#e0202e', '#c81828', '#ef2d56', '#b0101f', '#ff3b5c'][Math.floor(r() * 5)]]);
    }
    this.PH = new THREE.Group(); this.PH.add(colorBlocks(L, st, { roughness: 0.3, metalness: 0.1 })); this.PH.add(colorBlocks(O, st, { roughness: 0.2, emissive: '#ff4fa8', emissiveIntensity: 1.6 })); s.add(this.PH);
    // anillo de cubitos
    this.ring = new THREE.Group(); const RL = []; for (let i = 0; i < 220; i++) { const a = r() * Math.PI * 2, rr2 = 2.0 + r() * 0.5; RL.push([Math.cos(a) * rr2 / 0.06, (r() - 0.5) * 0.06 / 0.06, Math.sin(a) * rr2 / 0.06, ['#ffc2e0', '#ffffff', '#d7b8ff', '#ff8fbf'][i % 4]]); }
    const rm = colorBlocks(RL, 0.06, { roughness: 0.3, emissive: '#ff9fd0', emissiveIntensity: 0.5 }); rm.castShadow = false; this.ring.add(rm); this.ring.rotation.set(1.25, 0, -0.28); s.add(this.ring);
    // estrellas 3D
    const sp = new Float32Array(900 * 3); for (let i = 0; i < 900; i++) { const v = V(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(60 + r() * 40); sp.set([v.x, v.y, v.z], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); s.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 0.35, sizeAttenuation: true, transparent: true, opacity: 0.9 })));
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); s.add(this.boy.G, this.girl.G);
    Object.assign(this, { s, c });
  },
  update(t) {
    const pk = easeOutBack((t - 0.8) / 1.4), pul = 1 + Math.sin(t * Math.PI / BEAT) * 0.03;
    this.PH.scale.setScalar(Math.max(0.001, 1.55 * pk * pul)); this.PH.position.set(0, 1.85, 0); this.PH.rotation.set(0.12, t * 0.4, 0);
    this.ring.scale.setScalar(Math.max(0.001, pk)); this.ring.position.copy(this.PH.position); this.ring.rotation.y = t * 0.3;
    const cy = lerp(-10, -3.95, ease(t / 2.4)) + Math.sin(t * 1.8) * 0.08;
    [this.boy, this.girl].forEach((ch, i) => { ch.G.scale.setScalar(0.55); ch.G.position.set(i ? 0.26 : -0.26, cy, 3); ch.G.rotation.set(0, i ? -0.15 : 0.15, i ? -0.05 : 0.05); });
    this.boy.pose({ armR: 0.45, armL: 0.2, smile: true, headY: 0.2 }); this.girl.pose({ armL: 0.45, armR: 0.2, smile: true, headY: -0.2 });
    this.c.position.set(Math.sin(t * 0.2) * 0.6, 0.5, 15); this.c.lookAt(0, 0.5, 0); bloom.strength = 0.45;
    return this.c;
  },
  bg(t) {
    const sk = ease(t / 2);
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, mix('#ff9ccf', '#05030f', sk)); g.addColorStop(1, mix('#ffd9ec', '#120726', sk)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const n1 = ctx.createRadialGradient(150, 300, 0, 150, 300, 400); n1.addColorStop(0, `rgba(160,60,200,${0.35 * sk})`); n1.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = n1; ctx.fillRect(0, 0, W, H);
    const n2 = ctx.createRadialGradient(600, 900, 0, 600, 900, 420); n2.addColorStop(0, `rgba(255,80,150,${0.25 * sk})`); n2.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = n2; ctx.fillRect(0, 0, W, H);
    const r = rng(40); for (let i = 0; i < 200; i++) { const x = r() * W, y = (r() * H + t * (10 + r() * 30)) % H, s2 = r() < 0.1 ? 3 : 2, p = r() * 6; ctx.globalAlpha = sk * (0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + p))); ctx.fillStyle = '#fff'; ctx.fillRect(x, y, s2, s2); }
    ctx.globalAlpha = 1;
  },
  fg(t) {
    const sk = ease(t / 2), r = rng(41);
    for (let i = 0; i < 10; i++) { const p = r() * 6, x = r() * W, y = r() * 700; ctx.globalAlpha = sk * Math.max(0, Math.sin(t * 2 + p)); sparkle(ctx, x, y, 10 + r() * 8, '#fff6c8'); } ctx.globalAlpha = 1;
    const ft = (t - 3) % 4; if (t > 3 && ft < 0.8) { const fx = lerp(650, 150, ft / 0.8), fy = lerp(80, 330, ft / 0.8); const lg = ctx.createLinearGradient(fx, fy, fx + 160, fy - 80); lg.addColorStop(0, 'rgba(255,255,255,0.95)'); lg.addColorStop(1, 'rgba(255,255,255,0)'); ctx.strokeStyle = lg; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + 160, fy - 80); ctx.stroke(); }
    ctx.textAlign = 'center';
    const line = (txt, y, st, fs, col, glow) => { const a = ease((t - st) / 0.8); if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.font = `800 ${fs}px ${FONT}`; ctx.shadowColor = glow; ctx.shadowBlur = 24; ctx.fillStyle = col; ctx.fillText(txt, W / 2, y + (1 - a) * 20); ctx.restore(); };
    line('Un año conociéndonos,', 830, 2.4, 50, '#ffffff', '#ff8fbf');
    line('un año que veo las estrellas', 905, 4.2, 40, '#ffe9f3', '#ffffff');
    line('en tus hermosos ojitos,', 955, 5.0, 40, '#ffe9f3', '#ffffff');
    line('te amo mucho mi bebé', 1045, 6.8, 56, '#ff7aa8', '#ff3b6b');
  },
};


/* ---- 0. "Si te cuesta ser feliz, solamente ven a mí" ---- */
SC.intro = {
  build() {
    const s = newScene(0.5), c = cam(38);
    this.hemi = new THREE.HemisphereLight('#9fb0d0', '#3a4a3a', 0.6); s.add(this.hemi);
    this.l = sun(s, '#b8c4dc', 1.4, V(-5, 9, 6), 10);
    const G = [], D = []; for (let x = -12; x <= 12; x++) for (let z = -14; z <= 5; z++) { const h = z < -6 ? Math.max(0, Math.round(1 + Math.sin(x * 0.4) * 1.2 + (z < -10 ? 1 : 0))) : 0; G.push([x, h, z]); for (let y = h - 1; y >= 0; y--) D.push([x, y, z]); }
    s.add(blocks(G, 'grass')); if (D.length) s.add(blocks(D, 'dirt'));
    [[-6, -4], [7, -5], [-9, -9]].forEach(([x, z]) => { const tr = [], lv = []; for (let i = 1; i <= 4; i++) tr.push([x, i, z]); for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (let dy = 0; dy <= 1; dy++) lv.push([x + dx, 4 + dy, z + dz]); s.add(blocks(tr, 'wood')); s.add(blocks(lv, 'leaf')); });
    const fl = []; const r = rng(55); for (let i = 0; i < 26; i++) { const x = -6 + r() * 12, z = -5 + r() * 5; fl.push([x, 0.75, z, '#3a8f2c', 0.12, 0.5, 0.12], [x, 1.08, z, ['#e63946', '#ffd166', '#ff8fbf', '#c77dff'][i % 4], 0.3, 0.25, 0.3]); }
    s.add(colorBlocks(fl, 1));
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); s.add(shadows(this.boy.G), shadows(this.girl.G));
    Object.assign(this, { s, c });
  },
  update(t) {
    const k = ease((t - 2.3) / 1.6); this.k = k;
    this.l.color.set(mix('#b8c4dc', '#ffd9a8', k)); this.l.intensity = 1.4 + k * 1.8; this.hemi.color.set(mix('#9fb0d0', '#ffd6ea', k)); this.hemi.intensity = 0.6 + k * 0.5;
    const wk = ease((t - 1.6) / 1.7), bx = lerp(5.5, 0.85, wk), walking = t > 1.6 && t < 3.3;
    this.boy.G.position.set(bx, 0, 1.2); this.boy.G.rotation.y = walking ? -0.9 : -0.25;
    const open = ease((t - 3.2) / 0.5);
    this.boy.pose({ walk: walking ? t * 9 : 0, armL: open * 1.3, armR: open * 1.3, smile: t > 3.2, baseY: 0.5, bob: walking ? Math.abs(Math.sin(t * 9)) * 0.05 : 0 });
    const look = ease((t - 2.4) / 0.8), turn = ease((t - 3.5) / 0.6);
    this.girl.G.position.set(-0.85 + turn * 0.45, 0, 1.2); this.girl.G.rotation.y = lerp(0, 0.5, look);
    this.girl.pose({ headX: lerp(0.35, 0, look), smile: t > 3.6, armL: turn * 0.3, armR: turn * 1.2, baseY: 0.5 });
    this.c.position.set(0, 2.6, 11.5); this.c.lookAt(0, 1.3, 0);
    this.heartScreen = toScreen(V(0, 3.0, 1.2), this.c); bloom.strength = 0.25 + k * 0.2;
    return this.c;
  },
  bg(t) {
    const k = ease((t - 2.3) / 1.6); const g = ctx.createLinearGradient(0, 0, 0, 900);
    g.addColorStop(0, mix('#4a5670', '#ff9ccf', k)); g.addColorStop(1, mix('#9aa3b5', '#ffe0c2', k)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  },
  fg(t) {
    const k = ease((t - 2.3) / 1.6);
    if (k < 1) { ctx.strokeStyle = `rgba(210,220,240,${0.45 * (1 - k)})`; ctx.lineWidth = 2; const r = rng(66); for (let i = 0; i < 70; i++) { const x = r() * W, y = (r() * H + t * 1100) % H; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 34); ctx.stroke(); } }
    if (t > 3.7) { const [hx, hy] = this.heartScreen, r = rng(67); for (let i = 0; i < 10; i++) { const d = t - 3.7 - r() * 0.8; if (d < 0) continue; ctx.globalAlpha = Math.max(0, 1 - d / 1.2); pixHeart(ctx, hx + (r() - 0.5) * 260, hy - d * 160, 4 + Math.floor(r() * 3), r() < .5 ? '#ff3b6b' : '#ff8fbf'); } ctx.globalAlpha = 1; }
  },
};

/* ---------------- línea de tiempo (sincronizada con la canción desde 0:24) ---------------- */
const DUR3 = 53;
// tiempo de escena: velocidad constante, o curva por puntos [tiempo de video, tiempo de escena]
const speed = (t0, k) => t => (t - t0) * k;
const curve = pts => t => { for (let i = 0; i < pts.length - 1; i++) { const [a0, b0] = pts[i], [a1, b1] = pts[i + 1]; if (t <= a1) return lerp(b0, b1, clamp((t - a0) / (a1 - a0), 0, 1)); } return pts[pts.length - 1][1]; };
// corazones: aparece (4-6), se agrieta (6-8), se rompe y queda solo (8-~10), llega el otro y se unen (~11), brillan y suben (11-13)
const HEART_T = curve([[4, 0], [6, 1.4], [8, 2.7], [9.8, 4.0], [11, 5.6], [11.3, 7.4], [13, 11.7]]);
const SEG3 = [
  [0, 4, SC.mirror, speed(0, 1.5), ['Ojalá tu carita', 'es un espejo de cristal']],
  [4, 6, SC.hearts, HEART_T, ['Así me amo un poco']],
  [6, 8, SC.hearts, HEART_T, ['Ojalá']],
  [8, 11, SC.hearts, HEART_T, ['Si tu corazón', 'se encuentra en soledad']],
  [11, 13, SC.hearts, HEART_T, ['Me mires a los ojos y']],
  [13, 17, SC.plane, speed(13, 1.5), ['Me gustan los aviones,', 'me gustas tú']],
  [17, 21, SC.beach, speed(17, 1.25), ['Me gusta viajar,', 'me gustas tú']],
  [21, 25, SC.sun, speed(21, 1.25), ['Me gusta la mañana,', 'me gustas tú']],
  [25, 29, SC.wind, speed(25, 1.25), null],
  [29, 33, SC.dream, speed(29, 1.5), ['Me gusta soñar,', 'me gustas tú']],
  [33, 37, SC.sea, speed(33, 1.25), null],
  [37, 41, SC.collage, speed(37, 2), null],
  [41, 53, SC.space, speed(41, 1), null],
];
/* ---- versión de 16 s sincronizada con el audio (?v=16) ---- */
const V16 = new URLSearchParams(location.search).get('v') === '16' || window.VERSION === 16;
// palabras con el segundo exacto en que se cantan (transcripción del audio)
const K = (...ws) => ws.map(([w, t]) => ({ w, t }));
const HEART16 = curve([[5.58, 0], [8.38, 1.4], [9.34, 2.4], [9.8, 2.75], [11.6, 4.0], [12.96, 5.6], [13.3, 7.4], [16, 11.0]]);
const SEG16 = [
  [0, 5.58, SC.mirror, speed(0, 0.875), [K(['Ojalá', 0], ['tu', 1.7], ['carita', 2.24]), K(['es', 2.88], ['un', 3.22], ['espejo', 3.42], ['de', 3.98], ['cristal', 4.2])]],
  [5.58, 8.38, SC.hearts, HEART16, [K(['Así', 5.58], ['me', 6.06], ['amo', 6.4], ['un', 6.76], ['poco', 6.94])]],
  [8.38, 9.34, SC.hearts, HEART16, [K(['Ojalá', 8.38])]],
  [9.34, 12.96, SC.hearts, HEART16, [K(['Si', 9.34], ['tu', 10.04], ['corazón', 10.28]), K(['se', 10.8], ['encuentra', 11.16], ['en', 11.7], ['soledad', 11.92])]],
  [12.96, 16.02, SC.hearts, HEART16, [K(['Me', 12.96], ['mires', 13.56], ['a', 14.12], ['los', 14.4], ['ojos', 14.64], ['y…', 15.12])]],
];
function karaoke(lines, t, segT, d) {
  const n = lines.length, fs = 50, lh = fs * 1.3, y0 = 1140 - (n - 1) * lh / 2;
  const fadeOut = clamp((d - segT) / 0.25, 0, 1);
  const g = ctx.createLinearGradient(0, 980, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.globalAlpha = fadeOut; ctx.fillStyle = g; ctx.fillRect(0, 980, W, H - 980);
  ctx.font = `800 ${fs}px ${FONT}`; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
  lines.forEach((ws, i) => {
    const sp = ctx.measureText(' ').width * 1.5, widths = ws.map(o => ctx.measureText(o.w).width), tot = widths.reduce((a, b) => a + b, 0) + sp * (ws.length - 1);
    let x = W / 2 - tot / 2; const y = y0 + i * lh;
    ws.forEach((o, j) => {
      const k = clamp((t - o.t) / 0.18, 0, 1), sung = t >= o.t, pop = sung ? 1 + 0.07 * Math.sin(Math.min(1, (t - o.t) / 0.25) * Math.PI) : 1;
      ctx.save(); ctx.translate(x + widths[j] / 2, y); ctx.scale(pop, pop); ctx.textAlign = 'center';
      ctx.globalAlpha = fadeOut * (0.35 + 0.65 * k);
      ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(40,0,30,0.8)'; ctx.strokeText(o.w, 0, 0);
      ctx.fillStyle = sung ? '#ffffff' : '#e8d0dc'; if (sung) { ctx.shadowColor = '#ff4fa8'; ctx.shadowBlur = 22 * k; }
      ctx.fillText(o.w, 0, 0); ctx.restore();
      x += widths[j] + sp;
    });
  });
  ctx.globalAlpha = 1;
}
// versión completa (?v=full): los 16 s sincronizados con el audio + el resto de escenas a continuación
const VFULL = new URLSearchParams(location.search).get('v') === 'full';
const SHIFT = 16.02 - 13;
const SEGFULL = [...SEG16, ...SEG3.filter(sg => sg[0] >= 13).map(([a0, a1, sc, f, ly]) => [a0 + SHIFT, a1 + SHIFT, sc, t => f(t - SHIFT), ly])];
// versión completa con el audio largo (?v=full2): intro de 4.88 s + todo lo anterior recorrido
const VFULL2 = new URLSearchParams(location.search).get('v') === 'full2';
const OFF = 4.88;
const SEGFULL2 = [
  [0, OFF, SC.intro, speed(0, 1), [K(['Si', 0], ['te', 0.5], ['cuesta', 0.64], ['ser', 1.0], ['feliz,', 1.34]), K(['solamente', 2.22], ['ven', 2.72], ['a', 3.24], ['mí', 3.5])]],
  ...SEGFULL.map(([a0, a1, sc, f, ly, ks]) => [a0 + OFF, a1 + OFF, sc, t => f(t - OFF), ly, (ks || 0) + OFF]),
];
// versión con la canción completa (?v=song): cada escena con el segundo exacto de la letra
const VSONG = new URLSearchParams(location.search).get('v') === 'song';
const SEND = 34.4, DSONG = SEND + 10.6;
const SEGSONG = [
  [0, 3.86, SC.intro, curve([[0, 0.6], [3.86, 4.9]]), [K(['Solo', 0.05], ['ven', 0.34], ['a', 1.04], ['mí', 1.32])]],
  [3.86, 8.14, SC.mirror, curve([[3.86, 0], [8.14, 4.9]]), [K(['Ojalá', 3.86], ['tu', 4.42], ['carita', 4.98]), K(['es', 5.58], ['un', 5.96], ['espejo', 6.18], ['de', 6.66], ['cristal', 6.92])]],
  ...(() => { const H = curve([[8.14, 0], [11.68, 1.4], [12.24, 2.4], [12.8, 2.75], [14.64, 4.0], [15.68, 5.6], [16.1, 7.4], [18.78, 11.0]]); return [
    [8.14, 11.68, SC.hearts, H, [K(['Así', 8.14], ['me', 8.82], ['amo', 9.1], ['un', 9.48], ['poco', 9.64])]],
    [11.68, 15.68, SC.hearts, H, [K(['Ojalá', 11.68], ['si', 12.24], ['tu', 12.8], ['corazón', 13.02]), K(['se', 13.56], ['encuentra', 13.9], ['en', 14.4], ['soledad', 14.64])]],
    [15.68, 18.78, SC.hearts, H, [K(['Me', 15.68], ['mires', 16.3], ['a', 16.84], ['los', 17.12], ['ojos', 17.3], ['y…', 18.0])]],
  ]; })(),
  [18.78, 20.44, SC.plane, curve([[18.78, 0.9], [20.44, 5.0]]), [K(['Me', 18.78], ['gustan', 18.84], ['los', 19.08], ['aviones,', 19.22]), K(['me', 19.54], ['gustas', 19.8], ['tú', 20.22])]],
  [20.44, 22.38, SC.beach, curve([[20.44, 0.4], [22.38, 4.6]]), [K(['Me', 20.44], ['gusta', 20.76], ['viajar,', 21.0]), K(['me', 21.66], ['gustas', 21.72], ['tú', 22.14])]],
  [22.38, 24.34, SC.sun, curve([[22.38, 0.4], [24.34, 4.6]]), [K(['Me', 22.38], ['gusta', 22.68], ['la', 22.86], ['mañana,', 23.04]), K(['me', 23.56], ['gustas', 23.64], ['tú', 24.06])]],
  [24.34, 26.32, SC.wind, curve([[24.34, 0.2], [24.88, 0.8], [25.46, 2.0], [26.32, 3.6]]), null],
  [26.32, 28.22, SC.dream, curve([[26.32, 0.4], [28.22, 4.6]]), [K(['Me', 26.32], ['gusta', 26.54], ['soñar,', 26.82]), K(['me', 27.44], ['gustas', 27.54], ['tú', 27.94])]],
  [28.22, 30.14, SC.sea, curve([[28.22, 0.35], [29.4, 1.4], [30.14, 2.6]]), null],
  [30.14, SEND, SC.collage, curve([[30.14, 0.3], [31.44, 2.25], [32.38, 4.3], [33.34, 6.2], [SEND, 7.9]]), null],
  [SEND, DSONG, SC.space, speed(SEND, 1), null],
];

/* ======================= HISTORIA: cómo nos conocimos (?v=historia) ======================= */
// burbuja de chat 2D (ella: gris oscuro a la izquierda, él: verde a la derecha)
function chatB(txt, x, y, mine, a, fs = 30) {
  if (a <= 0) return; ctx.save(); ctx.font = `600 ${fs}px ${FONT}`;
  const words = txt.split(' '), lines = []; let cur = '';
  words.forEach(w => { const tt = cur ? cur + ' ' + w : w; if (ctx.measureText(tt).width > 430 && cur) { lines.push(cur); cur = w; } else cur = tt; }); lines.push(cur);
  const lw = Math.max(...lines.map(l => ctx.measureText(l).width)), pw = lw + 44, ph = lines.length * fs * 1.25 + 30;
  const bx = mine ? x - pw : x, k = easeOutBack(clamp(a, 0, 1));
  ctx.translate(bx + (mine ? pw : 0), y + ph / 2); ctx.scale(k, k); ctx.translate(-(bx + (mine ? pw : 0)), -(y + ph / 2));
  ctx.globalAlpha = clamp(a * 2, 0, 1);
  ctx.fillStyle = mine ? '#6cab3c' : '#262626'; ctx.beginPath(); ctx.roundRect(bx, y, pw, ph, 28); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; lines.forEach((l, i) => ctx.fillText(l, bx + 22, y + 15 + i * fs * 1.25));
  ctx.restore();
}
function nameTag(txt, x, y, a = 1) {
  if (a <= 0) return; ctx.save(); ctx.globalAlpha = clamp(a, 0, 1); ctx.font = `800 30px ${FONT}`; const w = ctx.measureText(txt).width + 26;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x - w / 2, y - 22, w, 44); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x, y + 1); ctx.restore();
}
function nightBg(t) {
  const g = ctx.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#0a1640'); g.addColorStop(1, '#2d4f93'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = rng(71); ctx.fillStyle = '#fff'; for (let i = 0; i < 80; i++) { ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.3 + i)); ctx.fillRect(Math.floor(r() * W), Math.floor(r() * 520), 3, 3); } ctx.globalAlpha = 1;
  ctx.fillStyle = '#eef2ff'; ctx.fillRect(540, 120, 80, 80); ctx.fillStyle = '#c9d2f0'; ctx.fillRect(556, 136, 18, 18); ctx.fillRect(588, 166, 22, 14);
  for (let i = 0; i < 4; i++) { const x = ((r() * W + t * 14) % (W + 300)) - 150, y = 240 + r() * 220; ctx.fillStyle = 'rgba(190,210,255,0.35)'; ctx.fillRect(Math.round(x), Math.round(y), (3 + Math.floor(r() * 3)) * 36, 30); }
  ctx.fillStyle = '#1b2d5e'; ctx.beginPath(); ctx.moveTo(0, 900); let x = 0, y = 760; while (x < W) { ctx.lineTo(x, y); x += 40; ctx.lineTo(x, y); y = clamp(y + (r() < 0.5 ? -40 : 40), 580, 820); } ctx.lineTo(W, 900); ctx.fill();
}
const vox = (rx, ry, rz, col) => { const L = []; for (let x = -rx; x <= rx; x++) for (let y = -ry; y <= ry; y++) for (let z = -rz; z <= rz; z++) { const e = (x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2; if (e <= 1) L.push([x, y, z, typeof col === 'function' ? col(x, y, z) : col]); } return L; };
function ground(s, nx, nz, night) {
  const L = []; for (let x = -nx; x <= nx; x++) for (let z = -nz; z <= nz; z++) L.push([x, -0.5, z]);
  s.add(blocks(L, 'grass'));
  const tr = [], lv = []; const tree = (x, z, h) => { for (let y = 0; y < h; y++) tr.push([x, y + 0.5, z]); for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = 0; dy < 2; dy++) if (Math.abs(dx) + Math.abs(dz) < 4) lv.push([x + dx, h + dy, z + dz]); lv.push([x, h + 2, z]); };
  tree(-5, -4, 4); tree(5, -5, 5); tree(-8, -7, 5); tree(9, -3, 4);
  s.add(blocks(tr, 'wood')); s.add(blocks(lv, 'leaf'));
}
function phoneMesh(sc = 1) { const L = []; for (let i = -2; i <= 2; i++) for (let j = -4; j <= 4; j++) L.push([i, j, 0, Math.abs(i) < 2 && Math.abs(j) < 4 ? '#8fd3ff' : '#222228']); const m = colorBlocks(L, 0.045 * sc, { roughness: 0.3, emissive: '#3a7fb0', emissiveIntensity: 0.25 }); return m; }
function giveHand(ch, m) { m.position.set(0, -0.8, 0.12); m.rotation.x = Math.PI / 2; m.visible = false; ch.armR.add(m); return m; }
// el personaje blanco redondito de orejas rosas (Boom)
function buildBunny() {
  const b = 0.085, G = new THREE.Group(), R = { G };
  const body = vox(7, 6, 6, (x, y) => y < -3 ? '#cfcfd8' : ((x + y) % 2 ? '#e4e4ea' : '#dadae2'));
  [-4, 4].forEach(x => [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([dx, dz]) => body.push([x + dx - 0.5, -6.5, 2 + dz, '#ffffff'])));
  for (const sd of [-1, 1]) for (let y = -2; y <= 4; y++) for (let k = 0; k < 2; k++) body.push([sd * (7 + k), y, 1, y > 2 || k === 1 ? '#ffffff' : '#ffb3c6'], [sd * (7 + k), y, 0, '#ffffff']);
  const zf = (x, y) => Math.floor(6 * Math.sqrt(Math.max(0, 1 - (x / 7) ** 2 - (y / 6) ** 2))) + 1;
  body.push([0, -1, zf(0, -1), '#ff8fa8'], [-4, -2, zf(-4, -2), '#ffc6d6'], [4, -2, zf(4, -2), '#ffc6d6']);
  G.add(colorBlocks(body, b, { roughness: 0.6 }));
  const EO = []; for (const sx of [-3, 3]) for (let x = -1; x <= 1; x++) for (let y = 0; y <= 3; y++) if (!(Math.abs(x) === 1 && (y === 0 || y === 3))) EO.push([sx + x, y, zf(sx + x, y), (x === -1 && y === 2) || (x === 0 && y === 3) ? '#ffffff' : '#111111']);
  R.eyes = colorBlocks(EO, b, { roughness: 0.1, clearcoat: 1 }); G.add(R.eyes);
  const EH = []; for (const sx of [-3, 3]) [[-1, 1], [0, 2], [1, 1]].forEach(([x, y]) => EH.push([sx + x, y, zf(sx + x, y), '#111111']));
  R.happy = colorBlocks(EH, b); R.happy.visible = false; G.add(R.happy);
  R.tears = [-3, 3].map(sx => { const m = colorBlocks([[0, 0, 0, '#7fd0ff']], b * 1.1, { roughness: 0, clearcoat: 1, transparent: true, opacity: 0.9 }); m.userData.x = sx * b + (sx < 0 ? -b : b); m.userData.z = zf(sx, -1) * b; G.add(m); return m; });
  const HA = []; for (let i = 0; i < 26; i++) { const an = i / 26 * Math.PI * 2; HA.push([Math.cos(an) * 4.2, 0, Math.sin(an) * 3.2, i % 2 ? '#ffe066' : '#ffd23f']); }
  R.halo = colorBlocks(HA, b, { emissive: '#ffc400', emissiveIntensity: 1.2 }); R.halo.position.y = 8.6 * b; R.halo.visible = false; G.add(R.halo);
  R.wings = [-1, 1].map(sd => { const L = []; for (let x = 0; x < 5; x++) for (let y = 0; y < 4 - Math.floor(x / 2); y++) L.push([x, y, 0, '#ffffff']); const g = new THREE.Group(); const m = colorBlocks(L, b, { emissive: '#ffffff', emissiveIntensity: 0.15 }); m.position.x = 0.3 * b; g.add(m); g.position.set(sd * 6 * b, 1 * b, -3 * b); g.scale.x = sd; G.add(g); g.visible = false; return g; });
  const HL = []; HEART.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') for (let z = 0; z < 2; z++) HL.push([i - 3, 2.5 - j, z, (i === 1 && j === 1) ? '#ffb3c0' : '#e8202e']); }));
  R.heart = colorBlocks(HL, b * 1.15, { roughness: 0.2, clearcoat: 1, emissive: '#ff1030', emissiveIntensity: 0.2 }); R.heart.position.set(0, -4.2 * b, 6.5 * b); R.heart.visible = false; G.add(R.heart);
  R.setMood = (m, t) => { R.eyes.visible = m !== 'heart'; R.happy.visible = m === 'heart'; R.halo.visible = R.wings[0].visible = R.wings[1].visible = m === 'angel'; R.heart.visible = m === 'heart';
    R.tears.forEach((tm, i) => { tm.visible = m === 'cry'; const f = ((t * 1.3 + i * 0.5) % 1); tm.position.set(tm.userData.x, (-0.5 - f * 4.5) * b, tm.userData.z + 0.02); });
    R.wings.forEach((w, i) => { w.rotation.y = (i ? -1 : 1) * (0.4 + Math.sin(t * 14) * 0.5); }); R.halo.rotation.y = t; };
  shadows(G); return R;
}

/* ---- H1. El seguimiento en Instagram ---- */
SC.h1 = {
  build() {
    const s = newScene(0.6), c = cam(38);
    s.add(new THREE.HemisphereLight('#bfe6ff', '#6a8a40', 0.9)); sun(s, '#fff1d6', 2.6, V(6, 10, 6), 10);
    ground(s, 7, 6);
    this.boy = buildChar(BOY); this.boy.G.position.set(-0.95, 0.5, 1.4); this.boy.G.rotation.y = 0.55; s.add(this.boy.G); shadows(this.boy.G);
    const PH = new THREE.Group(); const L = []; for (let i = -7; i <= 7; i++) for (let j = 0; j <= 26; j++) L.push([i, j, 0, (i + j) % 2 ? '#26262e' : '#2c2c35', 1, 1, 1.8]);
    PH.add(colorBlocks(L, 0.09, { roughness: 0.35, metalness: 0.3 }));
    this.scv = document.createElement('canvas'); this.scv.width = 260; this.scv.height = 480; this.stex = ctex(this.scv, false);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 2.2), new THREE.MeshBasicMaterial({ map: this.stex })); scr.position.set(0, 1.17, 0.09); PH.add(scr);
    PH.position.set(0.85, 0.5, 0.6); PH.rotation.y = -0.4; s.add(PH); shadows(PH); this.PH = PH;
    Object.assign(this, { s, c });
  },
  screen(t) {
    const x = this.scv.getContext('2d'), w = 260, h = 480; x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#111'; x.font = `800 24px ${FONT}`; x.textAlign = 'left'; x.fillText('Instagram', 16, 40);
    x.fillStyle = '#eee'; x.fillRect(0, 58, w, 2);
    const av = (cx, cy, r) => { const g = x.createLinearGradient(cx - r, cy + r, cx + r, cy - r); g.addColorStop(0, '#feda75'); g.addColorStop(0.5, '#d62976'); g.addColorStop(1, '#4f5bd5'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.fillStyle = '#ffd6e6'; x.beginPath(); x.arc(cx, cy, r - 4, 0, 7); x.fill(); };
    av(40, 110, 26); x.fillStyle = '#111'; x.font = `700 18px ${FONT}`; x.fillText(t < 1.6 ? 'Solicitud enviada' : 'Aceptó tu solicitud', 76, 104);
    x.fillStyle = '#777'; x.font = `500 15px ${FONT}`; x.fillText(t < 1.6 ? 'esperando…' : '¡ya se siguen!', 76, 126);
    if (t > 1.6) { x.fillStyle = '#4caf50'; x.beginPath(); x.arc(230, 110, 14, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.moveTo(223, 110); x.lineTo(229, 116); x.lineTo(238, 104); x.stroke(); }
    if (t > 2.4) { x.fillStyle = '#f2f2f2'; x.beginPath(); x.roundRect(14, 410, w - 28, 46, 23); x.fill(); x.fillStyle = '#999'; x.font = `500 17px ${FONT}`;
      const dr = ['h', 'ho', 'hol', 'hola', 'hol', 'ho', 'h', '', 'mmm', ''][Math.floor((t - 2.4) * 4) % 10]; x.fillText(dr ? dr + '|' : 'Mensaje…', 30, 440); }
    this.stex.needsUpdate = true;
  },
  update(t) {
    this.screen(t);
    const think = t > 2.4;
    this.boy.pose({ armR: think ? 2.7 : 0.1, armRx: think ? -0.4 : 0, headX: think ? 0.12 : -0.05, headY: Math.sin(t * 2) * (think ? 0.25 : 0.05), smile: !think });
    this.PH.position.y = 0.5 + (t > 1.6 && t < 2.0 ? Math.sin((t - 1.6) * 40) * 0.03 : 0);
    const a = Math.sin(t * 0.3) * 0.15; this.c.position.set(0.0 + Math.sin(a) * 6, 2.3, 10.2); this.c.lookAt(-0.05, 1.35, 0.6);
    this.headScreen = toScreen(V(-0.95, 2.7, 1.4), this.c); bloom.strength = 0.15; return this.c;
  },
  bg(t) { const g = ctx.createLinearGradient(0, 0, 0, 800); g.addColorStop(0, '#59b8ff'); g.addColorStop(1, '#d8f0ff'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const r = rng(5); for (let i = 0; i < 5; i++) { const x = ((r() * W + t * 18) % (W + 300)) - 150; ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fillRect(Math.round(x), Math.round(200 + r() * 260), (3 + Math.floor(r() * 3)) * 32, 32); } },
  fg(t) {
    const [hx, hy] = this.headScreen;
    if (t > 2.4) { const k = easeOutBack((t - 2.4) / 0.4); pix(ctx, hx - 15 * k, hy - 70 + Math.sin(t * 5) * 6, 7 * k, ['.QQQ.', 'Q...Q', '...Q.', '..Q..', '.....', '..Q..'], { Q: '#ffffff' }); }
    if (t > 2.8) { // reloj que gira rapidísimo: "me tardé demasiado"
      const k = easeOutBack((t - 2.8) / 0.4), cx = 170, cy = 200; ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k);
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#333'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(0, 0, 80, 0, 7); ctx.fill(); ctx.stroke();
      ctx.lineCap = 'round'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(0, 0); const a1 = (t - 2.8) * 30; ctx.lineTo(Math.sin(a1) * 60, -Math.cos(a1) * 60); ctx.stroke();
      ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(0, 0); const a2 = (t - 2.8) * 3; ctx.lineTo(Math.sin(a2) * 40, -Math.cos(a2) * 40); ctx.stroke();
      ctx.font = `900 34px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(40,0,30,0.8)'; ctx.strokeText('horas después…', 0, 130); ctx.fillText('horas después…', 0, 130); ctx.restore(); }
  },
};

/* ---- H2. "Hola, una disculpa…" / "jajas tranqui" ---- */
SC.h2 = {
  build() {
    const s = newScene(0.5), c = cam(38);
    s.add(new THREE.HemisphereLight('#ffe6c8', '#3a2a20', 0.8)); sun(s, '#fff1d6', 1.6, V(-4, 8, 6), 6);
    const fl = [], wl = []; for (let x = -5; x <= 5; x++) for (let z = -3; z <= 3; z++) fl.push([x, -0.5, z]); for (let x = -5; x <= 5; x++) for (let y = 0; y <= 7; y++) wl.push([x, y + 0.5, -3]);
    s.add(blocks(fl, 'plank')); s.add(blocks(wl, 'wood'));
    const D = []; for (let i = -3; i <= 3; i++) D.push([i * 0.5, 1.1, 0, '#a0703f', 0.5, 0.12, 1.2]); [[-1.5, -0.45], [1.5, -0.45], [-1.5, 0.45], [1.5, 0.45]].forEach(([x, z]) => D.push([x, 0.55, z, '#8b5a34', 0.12, 1.1, 0.12]));
    const BK = ['#d94b4b', '#3f7be0', '#f2c14e', '#46b35a', '#a85ad6', '#ff8fbf']; BK.forEach((cl, i) => D.push([1.25, 1.24 + i * 0.13, -0.1 + (i % 2) * 0.05, cl, 0.55, 0.12, 0.75]));
    D.push([-0.2, 1.19, -0.15, '#333338', 0.9, 0.05, 0.6], [-0.2, 1.5, -0.45, '#333338', 0.9, 0.6, 0.05]);
    D.push([0.1, 0.65, 0.95, '#8b5a34', 0.8, 0.12, 0.8]);
    s.add(colorBlocks(D, 1, { roughness: 0.6 }));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5), std({ color: '#cfe8ff', emissive: '#9fd0ff', emissiveIntensity: 0.9 })); scr.position.set(-0.2, 1.5, -0.42); s.add(scr);
    const lamp = new THREE.PointLight('#ffd08a', 5, 6, 1.6); lamp.position.set(-1.2, 2.2, 0.6); s.add(lamp);
    this.boy = buildChar(BOY); this.boy.G.position.set(0.1, 0, 1.15); this.boy.G.rotation.y = Math.PI; s.add(this.boy.G); shadows(this.boy.G);
    Object.assign(this, { s, c });
  },
  update(t) {
    const typ = t < 3.0;
    this.boy.pose({ armLx: -1.25 + (typ ? Math.sin(t * 22) * 0.08 : 0), armRx: -1.25 + (typ ? Math.cos(t * 22) * 0.08 : 0), headX: 0.25, smile: t > 4 });
    this.boy.legL.rotation.x = this.boy.legR.rotation.x = -Math.PI / 2; this.boy.G.position.y = -0.05;
    const a = Math.sin(t * 0.25) * 0.1; this.c.position.set(2.6 + a, 2.5, 4.6); this.c.lookAt(-0.1, 1.15, 0.3);
    bloom.strength = 0.2; return this.c;
  },
  bg() { ctx.fillStyle = '#3a2a20'; ctx.fillRect(0, 0, W, H); },
  fg(t) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, W, 660);
    chatB('Holaaa, una disculpa por no mandar mensaje o algo. Estoy en semana de exámenes y ando haciendo una presentación. ¿Qué tal estás?', 680, 70, true, (t - 0.5) / 0.35);
    if (t > 3.0) { const a = ease((t - 3.0) / 0.4); ctx.save(); ctx.globalAlpha = a; ctx.font = `700 24px ${FONT}`; ctx.fillStyle = '#ffe9a8'; ctx.textAlign = 'center'; ctx.fillText('— al día siguiente —', W / 2, 360); ctx.restore(); }
    chatB('Jshaskja tranquii no debes de dar explicaciones', 40, 395, false, (t - 3.5) / 0.35);
    if (t > 4.3) { const k = easeOutBack((t - 4.3) / 0.4); ctx.save(); ctx.translate(560, 700); ctx.scale(k * 0.75, k * 0.75);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-150, -55, 300, 110); ctx.fillStyle = '#e8202e'; ctx.fillRect(-150, -55, 300, 34);
      ctx.fillStyle = '#fff'; ctx.font = `800 22px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('DICIEMBRE', 0, -38);
      ctx.fillStyle = '#222'; ctx.font = `900 46px ${FONT}`; ctx.fillText('1', 0, 20); ctx.restore();
      pixHeart(ctx, 650, 630 + Math.sin(t * 4) * 5, 5); }
  },
};

/* ---- H3. Él se va a México, ella en Suiza… e inseparables ---- */
SC.h3 = {
  build() {
    const s = newScene(0.6), c = cam(40);
    this.hemi = new THREE.HemisphereLight('#bfe6ff', '#6a8a40', 0.9); s.add(this.hemi); this.sunL = sun(s, '#fff1d6', 2.4, V(4, 10, 8), 8);
    const SW = [], MX = [];
    for (let i = -5; i <= -2; i++) for (let z = -2; z <= 1; z++) { SW.push([i, 0, z, (i + z) % 2 ? '#f4f8ff' : '#e6eefc', 1, 1, 1]); SW.push([i, -1, z, '#8c8c8c']); }
    [[-5, -2, 3], [-4, -2, 2], [-5, -1, 1], [-2, -2, 1]].forEach(([i, z, h]) => { for (let y = 1; y <= h; y++) SW.push([i, y, z, y === h ? '#ffffff' : '#7d7d7d']); });
    for (let i = 2; i <= 5; i++) for (let z = -2; z <= 1; z++) { MX.push([i, 0, z, (i + z) % 2 ? '#e8d48e' : '#dcc67e']); MX.push([i, -1, z, '#c8a96a']); }
    [[5, -2, 3], [2, -2, 2]].forEach(([i, z, h]) => { for (let y = 1; y <= h; y++) MX.push([i, y, z, '#3d9b3a', 0.8, 1, 0.8]); MX.push([i + 0.6, h - 0.5, z, '#3d9b3a', 0.4, 0.5, 0.4]); });
    s.add(colorBlocks(SW, 0.5, { roughness: 0.85 })); s.add(colorBlocks(MX, 0.5, { roughness: 0.85 }));
    const wat = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), phys({ color: '#3f8fd8', roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.9 })); wat.rotation.x = -Math.PI / 2; wat.position.y = -0.35; s.add(wat); this.wat = wat;
    this.girl = buildChar(GIRL); this.boy = buildChar(BOY);
    [this.girl, this.boy].forEach(ch => { ch.G.scale.setScalar(0.7); s.add(ch.G); shadows(ch.G); });
    this.pg = giveHand(this.girl, phoneMesh()); this.pb = giveHand(this.boy, phoneMesh());
    const PL = []; for (let x = -2; x <= 2; x++) PL.push([x, 0, 0, x === 2 ? '#ffffff' : '#d62839']); for (let z = -3; z <= 3; z++) PL.push([0, 0.2, z, '#f4f4f4', 1, 0.4, 1]); PL.push([-2, 0.8, 0, '#d62839', 1, 1, 0.4]);
    this.plane = colorBlocks(PL, 0.13); this.plane.visible = false; s.add(this.plane);
    Object.assign(this, { s, c });
  },
  update(t) {
    const nk = ease((t - 5) / 2); this.hemi.intensity = 0.9 - nk * 0.4; this.sunL.intensity = 2.4 - nk * 1.6; this.sunL.color.set(mix('#fff1d6', '#9fb4ff', nk));
    this.girl.G.position.set(-1.55, 0.25, 0); this.girl.G.rotation.y = 0.25;
    const fly = clamp((t - 1.0) / 2.4, 0, 1), gone = t > 1.0 && t < 3.4;
    this.boy.G.visible = !gone; this.plane.visible = gone;
    if (t <= 1.0) { this.boy.G.position.set(-0.95, 0.25, 0.3); this.boy.G.rotation.y = -0.3; }
    else { this.boy.G.position.set(1.6, 0.25, 0); this.boy.G.rotation.y = -0.25; }
    const e = ease(fly); this.plane.position.set(lerp(-1.2, 1.6, e), 0.8 + Math.sin(e * Math.PI) * 2.6, 0.2); this.plane.rotation.set(0, 0, -Math.cos(e * Math.PI) * 0.4);
    const chat = t > 4.2; this.pg.visible = this.pb.visible = chat;
    const sad = t > 1.6 && t < 4.2;
    this.girl.pose({ armR: !chat && t < 2.2 && t > 1.0 ? 2.6 + Math.sin(t * 12) * 0.3 : 0, armRx: chat ? -1.3 : 0, headX: sad ? 0.3 : chat ? 0.15 : 0, smile: !sad });
    this.boy.pose({ armR: t < 1 ? 0.3 : 0, armRx: chat ? -1.3 : 0, headX: chat ? 0.15 : 0, smile: true, walk: 0 });
    this.c.position.set(0, 2.0, 12.5); this.c.lookAt(0, 1.3, 0);
    this.gS = toScreen(V(-1.55, 1.8, 0), this.c); this.bS = toScreen(V(1.6, 1.8, 0), this.c);
    this.lS = toScreen(V(-1.75, -0.55, 1.2), this.c); this.rS = toScreen(V(1.75, -0.55, 1.2), this.c);
    bloom.strength = 0.25; return this.c;
  },
  bg(t) {
    const nk = ease((t - 5) / 2); const g = ctx.createLinearGradient(0, 0, 0, 800); g.addColorStop(0, mix('#59b8ff', '#0a1640', nk)); g.addColorStop(1, mix('#d8f0ff', '#2d4f93', nk)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (nk > 0) { const r = rng(9); ctx.fillStyle = '#fff'; for (let i = 0; i < 60; i++) { ctx.globalAlpha = nk * (0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + i))); ctx.fillRect(Math.floor(r() * W), Math.floor(r() * 600), 3, 3); } ctx.globalAlpha = nk; ctx.fillStyle = '#eef2ff'; ctx.fillRect(320, 110, 80, 80); ctx.globalAlpha = 1; }
  },
  fg(t) {
    nameTag('Suiza', this.lS[0], this.lS[1]); nameTag('México', this.rS[0], this.rS[1]);
    if (t > 1.8 && t < 4.2) { const k = ease((t - 1.8) / 0.4) * (1 - ease((t - 3.9) / 0.3)); ctx.globalAlpha = k; for (let i = 0; i < 2; i++) { const d = (t * 0.8 + i * 0.5) % 1; ctx.fillStyle = '#7fd0ff'; ctx.fillRect(this.gS[0] - 18 + i * 30, this.gS[1] + 40 + d * 40, 7, 12); } ctx.globalAlpha = 1; }
    if (t > 4.4) { // hilo de corazones entre los dos
      const [x1, y1] = this.gS, [x2, y2] = this.bS; for (let i = 0; i < 9; i++) { const u = ((t - 4.4) * 0.45 + i / 9) % 1, dir = i % 2; const uu = dir ? 1 - u : u;
        const x = lerp(x1, x2, uu), y = lerp(y1, y2, uu) - Math.sin(uu * Math.PI) * 260; ctx.globalAlpha = Math.min(1, (t - 4.4) * 2) * Math.sin(u * Math.PI); pixHeart(ctx, x - 14, y - 12, 4, dir ? '#ff8fbf' : '#ff3b6b'); } ctx.globalAlpha = 1; }
    const MS = [[4.6, 0, 'holaaa'], [5.3, 1, 'te quiero'], [6.0, 0, 'jajajaja'], [6.8, 1, 'buenas noches'], [7.6, 0, '¿ya comiste?'], [8.4, 1, 'te amo (jaja)'], [9.0, 0, '¡en persona!']];
    MS.forEach(([st, me, txt]) => { const a = (t - st) / 0.3, out = clamp((t - st - 1.6) / 0.3, 0, 1); if (a > 0 && out < 1) { ctx.save(); ctx.globalAlpha = 1 - out; chatB(txt, me ? W - 30 : 30, me ? 360 : 300, !!me, a, 28); ctx.restore(); } });
  },
};

/* ---- H4. La ovejita Boom ---- */
SC.h4 = {
  build() {
    const s = newScene(0.45), c = cam(38);
    s.add(new THREE.HemisphereLight('#8fa8ff', '#203018', 0.75)); sun(s, '#b9c8ff', 1.6, V(-4, 9, 7), 9);
    ground(s, 8, 7, true);
    this.girl = buildChar(GIRL); this.girl.G.position.set(-0.8, 0.5, 0.6); this.girl.G.rotation.y = 0.45; s.add(this.girl.G); shadows(this.girl.G);
    this.bun = buildBunny(); this.bun.G.position.set(0.7, 0, 1.4); s.add(this.bun.G);
    const fill = new THREE.PointLight('#ffd6ec', 2, 6, 1.5); fill.position.set(0.6, 1.8, 3); s.add(fill); this.thr = 0.97;
    Object.assign(this, { s, c });
  },
  update(t) {
    const hop = t < 1.4, k = ease(t / 1.4), jump = Math.abs(Math.sin(t * 7)) * (hop ? 0.45 : 0.08);
    this.bun.G.position.set(lerp(3.5, 0.6, k), 0.5 + 6.5 * 0.085 + 0.02 + jump, 1.4); this.bun.G.rotation.y = hop ? -0.6 : -0.25 + Math.sin(t * 2) * 0.1;
    this.bun.setMood('heart', t);
    const love = t > 1.2; this.girl.pose({ armL: love ? 0.5 : 0.1, armR: love ? 0.5 : 0.1, armLx: love ? -0.6 : 0, armRx: love ? -0.6 : 0, headY: -0.35, headX: 0.25, smile: love });
    const a = Math.sin(t * 0.3) * 0.12; this.c.position.set(Math.sin(a) * 6 - 0.1, 2.1, 9.0); this.c.lookAt(-0.05, 1.2, 0.8);
    this.gS = toScreen(V(-0.8, 2.6, 0.6), this.c); this.bS = toScreen(V(this.bun.G.position.x, this.bun.G.position.y + 0.9, 1.4), this.c);
    bloom.strength = 0.35; return this.c;
  },
  bg(t) { nightBg(t); },
  fg(t) {
    chatB('Ayyyy pero q tiernoooo', 40, 120, false, (t - 1.4) / 0.35, 34);
    chatB('AWWWWW', 40, 250, false, (t - 3.2) / 0.35, 40);
    if (t > 2.0) { const [x, y] = this.gS, p = 1 + Math.sin(t * 9) * 0.12; const s2 = Math.round(7 * p * easeOutBack((t - 2.0) / 0.4)); pixHeart(ctx, x - 3.5 * s2, y - 60 - 3 * s2, s2);
      const r = rng(8); for (let i = 0; i < 8; i++) { const d = (t - 2.0 - r() * 1.2); if (d < 0) continue; const dd = d % 1.6; ctx.globalAlpha = Math.max(0, 1 - dd / 1.6); pixHeart(ctx, x + (r() - 0.5) * 300, y - 60 - dd * 220, 3 + Math.floor(r() * 3), r() < .5 ? '#ff3b6b' : '#ff8fbf'); } ctx.globalAlpha = 1; }
  },
};

/* ---- H5. Nuestros hijitos: la Ranita y Platanito ---- */
function buildFrog() {
  const L = [], b = 0.08;
  for (let x = -4; x <= 4; x++) for (let y = 0; y <= 4; y++) for (let z = -3; z <= 3; z++) L.push([x, y, z, z === 3 && y < 3 && Math.abs(x) < 3 ? '#9be37f' : ((x + y + z) % 2 ? '#5cc94a' : '#52b842')]);
  for (const sx of [-3, 2]) for (let x = 0; x < 2; x++) for (let y = 5; y < 7; y++) for (let z = 1; z < 3; z++) L.push([sx + x, y, z, '#5cc94a']);
  for (const sx of [-3, 2]) { L.push([sx, 6, 3, '#ffffff'], [sx + 1, 6, 3, '#ffffff'], [sx + 1, 5, 3, '#111111'], [sx, 5, 3, '#ffffff']); }
  for (let x = -2; x <= 2; x++) L.push([x, 3, 4, '#d94b6b']); L.push([-3, 4, 4, '#d94b6b'], [3, 4, 4, '#d94b6b']);
  [-4, 4].forEach(x => { L.push([x * 1.15, 0, 2, '#3f9b32'], [x * 1.15, 0, 3, '#3f9b32'], [x * 1.15, 0, -2, '#3f9b32']); });
  const G = new THREE.Group(); const m = colorBlocks(L, b, { roughness: 0.4, clearcoat: 0.6 }); m.position.y = 0.5 * b; G.add(m); shadows(G); return G;
}
function buildBanana() {
  const L = [], b = 0.08, R = 10;
  for (let k = -9; k <= 9; k++) { const an = k / 9 * 1.05, x = Math.sin(an) * R, y = R - Math.cos(an) * R;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { if (Math.abs(dx) + Math.abs(dz) > 1 && Math.abs(k) > 6) continue; L.push([Math.round(x) + dx, Math.round(y) + 1 + (dx === 0 ? 1 : 0), dz, Math.abs(k) > 8 ? '#6b4a2c' : ((k + dx) % 2 ? '#ffe14d' : '#f7d23a')]); L.push([Math.round(x) + dx, Math.round(y), dz, '#f2c933']); } }
  [[-1, 2, 2, '#111'], [1, 2, 2, '#111'], [-1, 3, 2, '#fff'], [1, 3, 2, '#fff'], [0, 1, 2, '#d94b6b'], [-2, 1.5, 2, '#ffb3a0'], [2, 1.5, 2, '#ffb3a0']].forEach(p => L.push(p));
  const G = new THREE.Group(); const m = colorBlocks(L, b, { roughness: 0.45, clearcoat: 0.4 }); m.position.y = 0.5 * b; G.add(m); shadows(G); return G;
}
SC.h5 = {
  build() {
    const s = newScene(0.6), c = cam(38);
    s.add(new THREE.HemisphereLight('#bfe6ff', '#6a8a40', 0.9)); sun(s, '#fff1d6', 2.6, V(5, 10, 7), 10);
    ground(s, 8, 7);
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); this.boy.G.position.set(0.75, 0.5, -0.3); this.girl.G.position.set(-0.75, 0.5, -0.3); s.add(this.boy.G, this.girl.G); shadows(this.boy.G); shadows(this.girl.G);
    this.frog = buildFrog(); this.ban = buildBanana(); s.add(this.frog, this.ban);
    Object.assign(this, { s, c });
  },
  update(t) {
    const fk = ease((t - 0.4) / 1.2), hop = Math.abs(Math.sin(t * 8)) * (fk < 1 ? 0.35 : 0.06);
    this.frog.position.set(lerp(-3.5, 0, fk), 0.5 + hop, 1.5); this.frog.rotation.y = fk < 1 ? 0.6 : 0.2 + Math.sin(t * 2) * 0.1;
    const bk = ease((t - 2.0) / 1.2), bh = Math.abs(Math.sin(t * 7)) * (bk < 1 ? 0.4 : 0.05);
    this.ban.position.set(lerp(3.5, 0.65, bk), 0.5 + bh, 1.5); this.ban.rotation.set(0, -0.25, Math.sin(t * 3) * 0.08);
    this.ban.visible = false;
    this.boy.pose({ armL: 0.6, armR: t > 3.2 ? 2.6 + Math.sin(t * 9) * 0.3 : 0.2, smile: true, headY: -0.2, headX: 0.2 }); this.girl.pose({ armR: 0.6, armL: t > 1.6 ? 2.6 + Math.sin(t * 9 + 1) * 0.3 : 0.2, smile: true, headY: 0.2, headX: 0.2 });
    const a = Math.sin(t * 0.3) * 0.12; this.c.position.set(Math.sin(a) * 6, 2.2, 8.8); this.c.lookAt(0, 1.2, 0.6);
    this.fS = toScreen(V(this.frog.position.x, 1.05, 1.5), this.c); this.nS = toScreen(V(this.ban.position.x, 2.1, 1.5), this.c); this.hS = toScreen(V(0, 2.9, -0.3), this.c);
    bloom.strength = 0.2; return this.c;
  },
  bg(t) { SC.h1.bg(t); },
  fg(t) {
    nameTag('Platanito', this.fS[0], this.fS[1], ease((t - 1.3) / 0.4));
    if (t > 3.5) { const [x, y] = this.hS; pixHeart(ctx, x - 24, y - 20 + Math.sin(t * 4) * 6, 7); }
  },
};

/* ---- H6. Dibujitos: el ramo y "contigo es suficiente" ---- */
SC.h6 = {
  build() {
    const s = newScene(0.45), c = cam(38);
    s.add(new THREE.HemisphereLight('#8fa8ff', '#203018', 0.75)); sun(s, '#b9c8ff', 1.6, V(-4, 9, 7), 9);
    ground(s, 8, 7, true);
    const fill = new THREE.PointLight('#ffd6ec', 3, 7, 1.5); fill.position.set(0.4, 2.2, 3); s.add(fill); this.thr = 0.97;
    this.flw = new THREE.Group(); this.flw.position.set(0.55, 0.5, 1.2); s.add(this.flw); const b = 0.09;
    const stems = [[[0, 0], [0, 6], [-2, 11], [-3, 15]], [[0, 0], [1, 7], [2, 13], [3, 18]], [[0, 0], [2, 6], [5, 10], [7, 12]]];
    this.st = stems.map(pts => { const L = []; for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let k = 0; k < n; k++) L.push([Math.round(x0 + (x1 - x0) * k / n), Math.round(y0 + (y1 - y0) * k / n), 0, '#7fd34e']); } const m = colorBlocks(L, b, { roughness: 0.6 }); this.flw.add(m); return [m, L.length, pts[pts.length - 1]]; });
    const P = (rows, pal) => { const L = []; rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') L.push([i - (r.length - 1) / 2, (rows.length - 1) / 2 - j, 0, pal[ch]]); })); return L; };
    const pink = P(['..PP.PP..', '.PPPPPPP.', 'PPPPPPPPP', 'PPPYPYPPP', '.PPPYPPP.', 'PPPPPPPPP', '.PPP.PPP.', '..P...P..'], { P: '#ef2f86', Y: '#f2c14e' });
    const tulip = P(['R...R...R', 'RR.RRR.RR', 'RRRRRRRRR', 'RRRRRRRRR', '.RRRRRRR.', '..RRRRR..'], { R: '#f2361d' });
    const daisy = P(['...W.W...', '.W.WWW.W.', '..WWWWW..', 'WWWYYWWWW', '..WWYWW..', '.W.WWW.W.', '...W.W...'], { W: '#ffffff', Y: '#f2c14e' });
    this.heads = [pink, tulip, daisy].map((L, i) => { const m = colorBlocks(L.map(p => [p[0], p[1], 0, p[3], 1, 1, 1.5]), b, { roughness: 0.4, emissive: i === 2 ? '#ffffff' : '#000000', emissiveIntensity: i === 2 ? 0.15 : 0 }); const [x, y] = this.st[i][2]; m.position.set(x * b, y * b + 0.3, 0.02); this.flw.add(m); return m; });
    const CH = []; for (let n = 0; n < 3; n++) [[0, 2], [1, 1], [2, 0], [1, -1], [0, -2]].forEach(([x, y]) => { CH.push([x + n * 4, y, 0, '#9b1fe0']); CH.push([x + n * 4 + 1, y, 0, '#9b1fe0']); });
    this.chev = colorBlocks(CH, 0.07, { emissive: '#7a10c0', emissiveIntensity: 0.6 }); s.add(this.chev);
    this.bun = buildBunny(); this.bun.G.position.set(-0.85, 1.3, 1.6); this.bun.G.scale.setScalar(0.8); s.add(this.bun.G);
    Object.assign(this, { s, c });
  },
  update(t) {
    this.st.forEach(([m, n], i) => { const g = clamp((t - 0.3 - i * 0.35) / 1.2, 0, 1); m.count = Math.max(1, Math.floor(n * g)); m.visible = g > 0; });
    this.heads.forEach((m, i) => { const k = easeOutBack((t - 1.5 - i * 0.35) / 0.5); m.visible = k > 0; m.scale.setScalar(Math.max(0.001, k * (1 + Math.sin(t * 3 + i) * 0.04))); m.rotation.y = Math.sin(t * 1.5 + i) * 0.25; });
    this.bun.setMood('heart', t); this.bun.G.position.y = 1.3 + Math.sin(t * 4) * 0.08; this.bun.G.rotation.y = 0.35;
    const ck = ((t - 0.6) * 0.7) % 1; this.chev.visible = t > 0.6; this.chev.position.set(lerp(-0.5, 0.2, ck), 1.2 + ck * 0.15, 1.7); this.chev.scale.setScalar(0.6 + ck * 0.5);
    const a = Math.sin(t * 0.3) * 0.1; this.c.position.set(Math.sin(a) * 6, 2.0, 8.4); this.c.lookAt(-0.1, 1.45, 1.0);
    bloom.strength = 0.35; return this.c;
  },
  bg(t) { nightBg(t); },
  fg(t) {
    ctx.save(); ctx.globalAlpha = ease((t - 2.4) / 0.3); ctx.font = `600 22px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText('Te respondió', 300, 92); ctx.restore();
    chatB('contigo es suficiente', 690, 110, true, (t - 2.5) / 0.35, 34);
    chatB('AWWWWW', 40, 240, false, (t - 3.5) / 0.35, 40);
  },
};

/* ---- H7. Continuará… ---- */
SC.h7 = {
  build() {
    const s = newScene(0.8), c = cam(38); s.add(new THREE.HemisphereLight('#ffe6f4', '#3a1250', 1.0)); sun(s, '#ffffff', 2, V(3, 5, 6), 6);
    const HL = []; HEART.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') for (let z = 0; z < 2; z++) HL.push([i - 3, 2.5 - j, z - 0.5, (i === 1 && j === 1) ? '#ffb3c0' : '#e8202e']); }));
    this.hs = []; const r = rng(3); for (let i = 0; i < 9; i++) { const m = colorBlocks(HL, 0.12 + r() * 0.1, { roughness: 0.2, clearcoat: 1, emissive: '#ff1030', emissiveIntensity: 0.25 }); m.userData = { x: (r() - 0.5) * 6, y: r() * 9 - 4, z: -r() * 4, p: r() * 6 }; s.add(m); this.hs.push(m); }
    c.position.set(0, 0, 10); c.lookAt(0, 0, 0); Object.assign(this, { s, c });
  },
  update(t) { this.hs.forEach(m => { const u = m.userData; m.position.set(u.x + Math.sin(t + u.p) * 0.3, ((u.y + t * 0.8 + 5) % 10) - 5, u.z); m.rotation.y = t * 1.5 + u.p; }); bloom.strength = 0.3; return this.c; },
  bg() { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ff9ccf'); g.addColorStop(1, '#7a2f8a'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); },
  fg(t) { bubbleText(ctx, 'Continuará…', W / 2, 560, 84, t, 0.3, { depth: 8 }); if (t > 1.4) { ctx.save(); ctx.globalAlpha = ease((t - 1.4) / 0.5); ctx.font = `700 34px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText('(adelanto de nuestra historia)', W / 2, 700); ctx.restore(); } },
};

const VHIST = new URLSearchParams(location.search).get('v') === 'historia';
const SEGH = [
  [0, 6, SC.h1, speed(0, 1), ['Todo empezó con un', 'seguimiento en Instagram…', 'y no sabía qué responderle']],
  [6, 12, SC.h2, speed(6, 1), ['Hasta que por fin', 'le escribí…']],
  [12, 16.2, SC.h3, speed(12, 1), ['Me fui a México', 'a ver a mi familia…', 'y la dejé solita en Suiza']],
  [16.2, 22, SC.h3, speed(12, 1), ['Pero la conversación', 'no se murió…', '¡parecíamos inseparables!']],
  [22, 28, SC.h4, speed(22, 1), ['Y la enamoré', 'con una ovejita', 'de Instagram']],
  [28, 33.5, SC.h5, speed(28, 1), ['Nuestro primer hijo', 'fue una ranita']],
  [33.5, 39.5, SC.h6, speed(33.5, 1), ['Nos hacíamos dibujitos…', 'maravillosa, chistosa,', 'creativa… y un poco enojona']],
  [39.5, 44, SC.h7, speed(39.5, 1), null],
];

/* ---- historia, parte 2: osito Bebé, la Bahnhof, el día dormido ---- */
// globo de diálogo blanco con colita hacia quien habla
function sayB(txt, sx, sy, a, up = true, fs = 34) {
  if (a <= 0) return; ctx.save(); ctx.font = `800 ${fs}px ${FONT}`;
  const words = txt.split(' '), lines = []; let cur = ''; words.forEach(w => { const tt = cur ? cur + ' ' + w : w; if (ctx.measureText(tt).width > 420 && cur) { lines.push(cur); cur = w; } else cur = tt; }); lines.push(cur);
  const lw = Math.max(...lines.map(l => ctx.measureText(l).width)), pw = lw + 48, ph = lines.length * fs * 1.2 + 30;
  const bx = clamp(sx - pw / 2, 20, W - 20 - pw), by = up ? sy - 40 - ph : sy + 40, k = easeOutBack(clamp(a, 0, 1));
  ctx.translate(sx, sy); ctx.scale(k, k); ctx.translate(-sx, -sy); ctx.globalAlpha = clamp(a * 2, 0, 1);
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#2a1a30'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.roundRect(bx, by, pw, ph, 26); ctx.fill(); ctx.stroke();
  const tx = clamp(sx, bx + 30, bx + pw - 30); ctx.beginPath(); if (up) { ctx.moveTo(tx - 16, by + ph - 3); ctx.lineTo(sx, sy - 8); ctx.lineTo(tx + 16, by + ph - 3); } else { ctx.moveTo(tx - 16, by + 3); ctx.lineTo(sx, sy + 8); ctx.lineTo(tx + 16, by + 3); } ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(tx - 13, up ? by + ph - 8 : by + 2, 26, 7);
  ctx.fillStyle = '#2a1a30'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; lines.forEach((l, i) => ctx.fillText(l, bx + pw / 2, by + 15 + i * fs * 1.2)); ctx.restore();
}
// Bebé: osito de peluche blanco
function buildBear() {
  const b = 0.04, G = new THREE.Group(), R = { G }, W1 = '#f4f1ea', W2 = '#e9e5dc', col = (x, y, z) => (x + y + z) % 2 ? W1 : W2;
  const body = vox(5, 5, 4, col).map(p => [p[0], p[1] + 5, p[2], p[3]]);
  for (const sx of [-2.5, 2.5]) { vox(2, 2, 3, col).forEach(p => body.push([p[0] + sx, p[1] + 2, p[2] + 3, p[3]])); [[-1, 1], [0, 1], [1, 1], [0, 2], [-1, 2], [1, 2], [0, 3]].forEach(([dx, dy]) => body.push([sx + dx, dy, 6.2, dy === 3 || Math.abs(dx) === 1 && dy === 2 ? '#c4c0b8' : '#b5b0a8'])); }
  for (const sx of [-5.5, 5.5]) vox(1.5, 3, 1.5, col).forEach(p => body.push([p[0] + sx, p[1] + 6, p[2] + 1, p[3]]));
  G.add(colorBlocks(body, b, { roughness: 0.95 }));
  R.head = new THREE.Group(); R.head.position.y = 11 * b; G.add(R.head);
  const zf = (x, y) => Math.floor(4.5 * Math.sqrt(Math.max(0, 1 - (x / 5) ** 2 - (y / 4.5) ** 2)));
  const hd = vox(5, 4.5, 4.5, col).map(p => [p[0], p[1] + 4, p[2], p[3]]);
  vox(2, 1.5, 1.5, () => '#fbf9f4').forEach(p => hd.push([p[0], p[1] + 2.5, p[2] + zf(0, -1.5) + 0.5, p[3]]));
  hd.push([-0.5, 3.4, zf(0, -1.5) + 2.2, '#151515'], [0.5, 3.4, zf(0, -1.5) + 2.2, '#151515'], [0, 2.4, zf(0, -1.5) + 2.1, '#151515']);
  hd.push([-2.3, 5.2, zf(2.3, 1.2) + 0.6, '#151515'], [2.3, 5.2, zf(2.3, 1.2) + 0.6, '#151515']);
  for (const sx of [-4, 4]) vox(1.6, 1.6, 1, col).forEach(p => hd.push([p[0] + sx, p[1] + 8, p[2], p[3]]));
  R.head.add(colorBlocks(hd, b, { roughness: 0.95 }));
  shadows(G); return R;
}
function cityNightBg(t) { const g = ctx.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#0a1238'); g.addColorStop(1, '#2a3a78'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = rng(77); ctx.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.3 + i)); ctx.fillRect(Math.floor(r() * W), Math.floor(r() * 560), 3, 3); } ctx.globalAlpha = 1; ctx.fillStyle = '#eef2ff'; ctx.fillRect(120, 120, 70, 70); ctx.fillStyle = '#c9d2f0'; ctx.fillRect(134, 134, 16, 16); }
const FRIEND = { ...GIRL, pal: { ...GIRL.pal, Y: '#3a2418', y: '#2a1a10', W: '#c86fd8', w: '#a957b8', J: '#2e3038', j: '#24262c' } };
function sitChar(ch) { ch.legL.rotation.x = ch.legR.rotation.x = -Math.PI / 2; }
function bottle() { const L = []; for (let y = 0; y < 7; y++) for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) if (Math.abs(x) + Math.abs(z) < 2 || y < 6) L.push([x, y, z, y === 3 || y === 4 ? '#3f8fe0' : '#cfeeff']); L.push([0, 7, 0, '#1f5fb8'], [0, 8, 0, '#1f5fb8']);
  return colorBlocks(L, 0.035, { roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.85 }); }

/* ---- H0. En la banca del parque con Bebé ---- */
SC.h0 = {
  build() {
    const s = newScene(0.6), c = cam(36);
    s.add(new THREE.HemisphereLight('#ffe8c8', '#5a7a30', 0.95)); sun(s, '#ffe2b0', 2.4, V(5, 8, 6), 8);
    ground(s, 8, 7);
    const P = []; for (let x = -8; x <= 8; x++) for (let z = 1; z <= 2; z++) P.push([x, 0.02, z + 0.4, (x + z) % 2 ? '#b8a88a' : '#c9b99a', 1, 0.06, 1]);
    const BN = []; for (let i = -6; i <= 6; i++) BN.push([i * 0.2, 0.5, 0, (i % 2) ? '#a0703f' : '#8b5a34', 0.19, 0.08, 0.7]);
    for (let i = -6; i <= 6; i++) BN.push([i * 0.2, 0.95, -0.36, (i % 2) ? '#a0703f' : '#8b5a34', 0.19, 0.5, 0.06]);
    [[-1.1, 0.28], [1.1, 0.28]].forEach(([x]) => { BN.push([x, 0.23, 0.25, '#2e2e33', 0.1, 0.46, 0.1], [x, 0.23, -0.25, '#2e2e33', 0.1, 0.46, 0.1], [x, 0.7, -0.34, '#2e2e33', 0.1, 0.5, 0.1]); });
    for (let y = 0; y < 3.6; y += 0.4) BN.push([2.3, y + 0.2, -1.2, '#2e2e33', 0.16, 0.4, 0.16]); BN.push([2.3, 3.75, -1.2, '#fff3c4', 0.45, 0.35, 0.45]);
    const r = rng(14); for (let i = 0; i < 16; i++) { const x = (r() - 0.5) * 9, z = -1.5 - r() * 3; BN.push([x, 0.12, z, '#3f9b32', 0.08, 0.24, 0.08], [x, 0.3, z, ['#ff5a7a', '#ffd23f', '#ffffff', '#c86fd8'][i % 4], 0.18, 0.14, 0.18]); }
    s.add(colorBlocks(P, 1, { roughness: 0.9 })); s.add(colorBlocks(BN, 1, { roughness: 0.6 }));
    this.boy = buildChar(BOY); this.boy.G.position.set(-0.4, -0.2, -0.02); s.add(this.boy.G); shadows(this.boy.G);
    this.bear = buildBear(); this.bear.G.position.set(0.45, 0.54, 0.0); this.bear.G.rotation.y = -0.35; s.add(this.bear.G);
    Object.assign(this, { s, c });
  },
  update(t) {
    const bt = (a, b) => t > a && t < b, bearTalk = bt(0.8, 1.6) || bt(3.0, 5.0), boyTalk = bt(1.9, 2.7);
    this.boy.pose({ headY: 0.45, headX: 0.15 + (boyTalk ? Math.sin(t * 16) * 0.05 : 0), smile: true, armR: 0.25, armRx: -0.5 }); sitChar(this.boy);
    this.bear.head.rotation.set(-0.1 + (bearTalk ? Math.sin(t * 15) * 0.1 : 0), -0.5, bearTalk ? Math.sin(t * 7) * 0.06 : 0);
    this.bear.G.position.y = 0.54 + (bearTalk ? Math.abs(Math.sin(t * 10)) * 0.03 : 0);
    const a = Math.sin(t * 0.3) * 0.1; this.c.position.set(0.0 + Math.sin(a) * 3, 1.7, 6.6); this.c.lookAt(0.0, 1.05, 0);
    this.bS = toScreen(V(0.45, 1.3, 0), this.c); this.dS = toScreen(V(-0.4, 1.85, 0), this.c);
    bloom.strength = 0.2; return this.c;
  },
  bg(t) { const g = ctx.createLinearGradient(0, 0, 0, 800); g.addColorStop(0, '#ffb36b'); g.addColorStop(1, '#ffe3b8'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,240,180,0.6)'; ctx.fillRect(120, 160, 120, 120); ctx.fillStyle = '#fff6c8'; ctx.fillRect(140, 180, 80, 80);
    const r = rng(6); for (let i = 0; i < 4; i++) { const x = ((r() * W + t * 14) % (W + 300)) - 150; ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(Math.round(x), Math.round(300 + r() * 200), (3 + Math.floor(r() * 3)) * 32, 32); } },
  fg(t) {
    nameTag('Bebé', this.bS[0], this.bS[1] + 160, ease((t - 0.2) / 0.4));
    const o = (a, b) => (t - a) / 0.3 * (t < b ? 1 : Math.max(0, 1 - (t - b) / 0.25));
    sayB('¡Papi!', this.bS[0], this.bS[1], o(0.8, 2.0));
    sayB('Sí, hijo', this.dS[0], this.dS[1], o(1.9, 3.0));
    sayB('¿Cómo se conocieron tú y mamá?', this.bS[0], this.bS[1], o(3.0, 6.6));
  },
};

/* ---- H8. Corriendo por la calle hacia la Bahnhof ---- */
SC.h8 = {
  build() {
    const N = this.night !== false, s = newScene(N ? 0.25 : 0.6), c = cam(40);
    s.add(new THREE.HemisphereLight(N ? '#6a7ab8' : '#d8ecff', '#303040', N ? 0.6 : 0.9)); sun(s, N ? '#9fb4ff' : '#fff1d6', N ? 0.8 : 2.4, V(4, 10, 5), 14);
    this.world = new THREE.Group(); s.add(this.world); const L = [], r = rng(21);
    if (N) { for (let z = -40; z <= 8; z += 6) for (const sx of [-1, 1]) { for (let y = 0; y < 3; y++) L.push([sx * 3.2, y + 0.5, z, '#2e2e33', 0.15, 1, 0.15]); L.push([sx * 3.2, 3.3, z, '#ffe6a8', 0.4, 0.3, 0.4]); }
      this.lamps = [0, 1, 2].map(i => { const l = new THREE.PointLight('#ffcf80', 6, 7, 1.5); s.add(l); return l; }); }
    for (let z = -40; z <= 8; z++) { for (let x = -2; x <= 2; x++) L.push([x, -0.5, z, (x + z) % 2 ? '#5d5d64' : '#55555c']); for (const sx of [-3, 3]) L.push([sx, -0.4, z, '#a8a8a8']); }
    for (let z = -40; z <= 8; z += 4) for (const sx of [-1, 1]) { const h = 3 + Math.floor(r() * 3), cl = ['#e8d8c0', '#f2c9a8', '#cfe0f0', '#f0e0a0', '#e0b8c8'][Math.floor(r() * 5)];
      for (let y = 0; y < h; y++) for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 2; dx++) L.push([sx * (4.5 + dx), y + 0.5, z + dz, (y > 0 && dz === 1 && dx === 0) ? '#7fb8e8' : cl]);
      for (let dz = -0.5; dz < 3.5; dz++) L.push([sx * 5, h + 0.5, z + dz, '#b8463a', 3, 0.5, 1]); }
    for (let z = -40; z <= 8; z += 3) L.push([0, -0.44, z, '#ffffff', 0.15, 0.02, 1.2]);
    this.world.add(colorBlocks(L, 1, { roughness: 0.85 }));
    this.boy = buildChar(BOY); this.boy.G.position.set(0, 0, 0); this.boy.G.rotation.y = 0; s.add(this.boy.G); shadows(this.boy.G);
    Object.assign(this, { s, c });
  },
  update(t) {
    this.world.position.z = -((t * 7) % 12); if (this.lamps) this.lamps.forEach((l, i) => l.position.set(i % 2 ? 3 : -3, 3.0, ((-i * 6 - (t * 7) % 12 + 6) % 18) + 2));
    this.boy.pose({ walk: t * 16, armLx: 0, armRx: 0, headX: -0.1, smile: t > 2.6, bob: Math.abs(Math.sin(t * 16)) * 0.12, baseY: 0 });
    this.boy.armL.rotation.x *= 1.6; this.boy.armR.rotation.x *= 1.6; this.boy.legL.rotation.x *= 1.4; this.boy.legR.rotation.x *= 1.4; this.boy.G.rotation.x = 0.15;
    const a = Math.sin(t * 0.8) * 0.3; this.c.position.set(1.4 + a, 2.0, 4.8); this.c.lookAt(0, 1.2, -0.5);
    this.dS = toScreen(V(0, 2.3, 0), this.c); bloom.strength = 0.15; return this.c;
  },
  bg(t) { cityNightBg(t); },
  fg(t) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 4; const r = rng(3); for (let i = 0; i < 12; i++) { const y = 200 + r() * 800, x = ((r() * W - t * 900) % W + W) % W; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 90, y); ctx.stroke(); }
    chatB('estoy en la Bahnhof', 40, 90, false, (t - 0.2) / 0.3, 32);
    sayB('¡Estoy cerca!', this.dS[0], this.dS[1] - 20, (t - 1.2) / 0.3);
  },
};

/* ---- H9. La Bahnhof: penita, el agua y el abrazo ---- */
SC.h9 = {
  build() {
    const s = newScene(0.25), c = cam(38);
    s.add(new THREE.HemisphereLight('#5a6aa8', '#202030', 0.4)); sun(s, '#9fb4ff', 0.45, V(5, 9, 7), 9);
    [[-3, 2.2], [3, 2.2], [0, 3.2]].forEach(([x, y]) => { const l = new THREE.PointLight('#ffcf80', 3, 6, 1.8); l.position.set(x, y, 0.5); s.add(l); });
    const L = [];
    for (let x = -7; x <= 7; x++) for (let z = -3; z <= 5; z++) L.push([x, -0.5, z, (x + z) % 2 ? '#bdbdbd' : '#b0b0b0']);
    for (let x = -7; x <= 7; x++) for (let y = 0; y < 5; y++) L.push([x, y + 0.5, -3, (y === 1 || y === 2) && x % 3 !== 0 ? '#ffd27a' : ((x + y) % 2 ? '#8a8478' : '#7e786c')]);
    for (let x = -7; x <= 7; x++) L.push([x, 5.25, -2.6, '#b8463a', 1, 0.5, 1.8]);
    for (let x = -2; x <= 2; x++) for (let y = 0; y < 2; y++) L.push([x * 0.5 + 0.0, y * 0.9 + 0.45, -2.45, '#6b4a2c', 0.48, 0.9, 0.1]);
    s.add(colorBlocks(L, 1, { roughness: 0.85 }));
    const sc = document.createElement('canvas'); sc.width = 512; sc.height = 96; const x = sc.getContext('2d'); x.fillStyle = '#1f3f8a'; x.fillRect(0, 0, 512, 96); x.fillStyle = '#fff'; x.font = `900 64px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('BAHNHOF', 256, 52);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.6), new THREE.MeshBasicMaterial({ map: ctex(sc, false) })); sign.position.set(0, 3.9, -2.44); s.add(sign);
    const ck = document.createElement('canvas'); ck.width = ck.height = 128; this.ckx = ck.getContext('2d'); this.ckt = ctex(ck, false);
    const clk = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32), new THREE.MeshBasicMaterial({ map: this.ckt })); clk.position.set(2.6, 3.9, -2.43); s.add(clk);
    this.girl = buildChar(GIRL); this.fr = buildChar(FRIEND); this.boy = buildChar(BOY); [this.girl, this.fr, this.boy].forEach(ch => { s.add(ch.G); shadows(ch.G); });
    this.bot = bottle(); s.add(this.bot);
    this.ped = new THREE.Group(); const PD = []; for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) for (let y = 0; y < 3; y++) PD.push([x, y, z, y === 2 ? '#ffd86b' : ((x + y + z) % 2 ? '#f2c14e' : '#e6ad2e')]);
    this.ped.add(colorBlocks(PD, 0.12, { roughness: 0.25, metalness: 0.8 })); this.ped.visible = false; s.add(this.ped);
    Object.assign(this, { s, c });
  },
  update(t) {
    const x = this.ckx; x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill(); x.strokeStyle = '#111'; x.lineWidth = 8; x.stroke(); x.lineWidth = 6; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.sin(t * 6) * 44, 64 - Math.cos(t * 6) * 44); x.stroke(); x.strokeStyle = '#d62839'; x.lineWidth = 3; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.sin(t * 40) * 50, 64 - Math.cos(t * 40) * 50); x.stroke(); this.ckt.needsUpdate = true;
    const run = ease(clamp(t / 1.4, 0, 1)), hugK = ease((t - 4.9) / 0.6), trophy = t > 6.6;
    this.fr.G.position.set(-1.6, 0, -0.6); this.fr.G.rotation.y = 0.4; this.fr.pose({ smile: true, headY: 0.5, armL: t > 2.2 && t < 3.2 ? 2.5 + Math.sin(t * 12) * 0.3 : 0.1 });
    this.girl.G.position.set(lerp(-0.6, -0.35, hugK), 0, 0.2); this.girl.G.rotation.y = lerp(0.6, 1.1, hugK);
    this.boy.G.position.set(lerp(3.8, 0.75, run) - hugK * 0.25, 0, 0.3); this.boy.G.rotation.y = lerp(-1.3, -1.0, run) - hugK * 0.4;
    const shy = t > 1.4 && t < 4.9;
    this.boy.pose({ walk: run < 1 ? t * 16 : 0, bob: run < 1 ? Math.abs(Math.sin(t * 16)) * 0.1 : 0, baseY: 0, headX: shy ? 0.3 : 0, headY: shy ? Math.sin(t * 3) * 0.3 : 0, smile: true, armRx: t > 3.6 && t < 4.6 ? -1.3 : hugK > 0 ? -1.4 * hugK : 0, armLx: hugK > 0 ? -1.4 * hugK : 0, armL: hugK * 0.4, armR: hugK * 0.4 });
    this.girl.pose({ headX: shy ? 0.35 : 0, headY: shy ? -Math.sin(t * 3) * 0.3 : 0, smile: true, armL: !shy && t < 1.4 ? 0.2 : hugK * 0.4, armR: hugK * 0.4, armLx: t > 4.2 && t < 4.9 ? -1.2 : -1.4 * hugK, armRx: -1.4 * hugK });
    const give = clamp((t - 4.0) / 0.5, 0, 1);
    this.bot.visible = t > 3.5 && !trophy || trophy; const bp = this.boy.G.position, gp = this.girl.G.position;
    if (!trophy) { this.bot.position.set(lerp(bp.x - 0.35, gp.x + 0.35, give), 1.0 + Math.sin(give * Math.PI) * 0.15, 0.55); this.bot.rotation.set(0, 0, 0); this.bot.scale.setScalar(1); }
    this.ped.visible = trophy;
    if (trophy) { [this.girl, this.boy, this.fr].forEach(ch => ch.G.visible = false); const k = easeOutBack((t - 6.6) / 0.6); this.ped.position.set(0, 0, 0.6); this.ped.scale.setScalar(Math.max(0.001, k)); this.bot.position.set(0, 0.36 * k + 0.05, 0.6); this.bot.scale.setScalar(Math.max(0.001, 2.4 * k)); this.bot.rotation.y = t * 1.5; }
    else [this.girl, this.boy, this.fr].forEach(ch => ch.G.visible = true);
    const a = Math.sin(t * 0.3) * 0.1; this.c.position.set(0.2 + Math.sin(a) * 5, trophy ? 1.5 : 2.6, trophy ? 4.2 : 9.4); this.c.lookAt(0.1, trophy ? 0.75 : 1.7, 0.2);
    this.gS = toScreen(V(gp.x, 2.2, gp.z), this.c); this.bS = toScreen(V(bp.x, 2.2, bp.z), this.c); this.tS = toScreen(V(0, 1.15, 0.6), this.c); this.hS = toScreen(V(0.2, 2.6, 0.25), this.c);
    bloom.strength = trophy ? 0.4 : 0.15; return this.c;
  },
  bg(t) { cityNightBg(t); },
  fg(t) {
    const shy = t > 1.4 && t < 4.9, o = (a, b) => (t - a) / 0.3 * (t < b ? 1 : Math.max(0, 1 - (t - b) / 0.25));
    if (t < 6.6) {
      sayB('¿Dónde estás?', this.bS[0], this.bS[1], o(0.3, 1.5));
      sayB('hola…', this.bS[0], this.bS[1], o(2.3, 3.3), true, 30); sayB('hola…', this.gS[0], this.gS[1], o(2.6, 3.6), true, 30);
      if (shy) [this.gS, this.bS].forEach(([x, y]) => { ctx.fillStyle = 'rgba(255,90,120,0.55)'; ctx.fillRect(x - 30, y + 70, 16, 8); ctx.fillRect(x + 14, y + 70, 16, 8); });
      if (t > 4.9) { const [x, y] = this.hS, k = easeOutBack((t - 4.9) / 0.4); pixHeart(ctx, x - 28 * k, y - 40 + Math.sin(t * 4) * 6, Math.max(1, Math.round(8 * k))); }
    } else {
      const [x, y] = this.tS; for (let i = 0; i < 12; i++) { const an = i / 12 * 6.28 + t; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 5 + i); sparkle(ctx, x + Math.cos(an) * 190, y + Math.sin(an) * 150, 12, i % 2 ? '#ffe08a' : '#ffffff'); } ctx.globalAlpha = 1;
      nameTag('el agua del primer encuentro', x, y + 230, ease((t - 7.0) / 0.4));
    }
  },
};

/* ---- H10. Volví de México y me quedé dormido un día entero ---- */
SC.h10 = Object.create(SC.dream);
Object.assign(SC.h10, {
  build() { SC.dream.build.call(this); this.cloud.visible = false; this.bubbles.forEach(([m]) => m.visible = false); this.ph = phoneMesh(1.3); this.ph.position.set(-1.9, 1.15, 0.2); this.ph.rotation.x = -Math.PI / 2; this.s.add(this.ph); },
  update(t) {
    const cam = SC.dream.update.call(this, t); this.cloud.visible = false; this.bubbles.forEach(([m]) => m.visible = false); this.ck = 0;
    const awake = t > 3.0; if (awake && this.boy.sleep) { this.boy.sleep = false; this.boy.setSmile(false); } if (!awake && !this.boy.sleep) this.boy.setSleep();
    this.ph.position.y = 1.15 + (t > 2.2 && t < 3.0 ? Math.abs(Math.sin(t * 40)) * 0.03 : 0);
    this.pS = toScreen(V(-1.9, 1.3, 0.2), this.c); return cam;
  },
  fg(t) {
    const [hx, hy] = this.headScreen;
    if (t < 3.0) for (let i = 0; i < 3; i++) { const lt = (t + i * 0.7) % 2.1; ctx.globalAlpha = Math.sin(lt / 2.1 * Math.PI); pix(ctx, hx + 30 + lt * 50 + Math.sin(lt * 4) * 10, hy - 40 - lt * 120, 5, ['ZZZZ', '..Z.', '.Z..', 'ZZZZ'], { Z: '#ffffff' }); } ctx.globalAlpha = 1;
    if (t < 2.4) { const cx = 560, cy = 220, k = easeOutBack(t / 0.4); ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k);
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#333'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(0, 0, 80, 0, 7); ctx.fill(); ctx.stroke(); ctx.lineCap = 'round';
      ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(t * 25) * 60, -Math.cos(t * 25) * 60); ctx.stroke(); ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(t * 2.6) * 40, -Math.cos(t * 2.6) * 40); ctx.stroke();
      ctx.font = `900 34px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(40,0,30,0.8)'; const tx = `${Math.min(24, Math.floor(t * 11))} horas…`; ctx.strokeText(tx, 0, 130); ctx.fillText(tx, 0, 130); ctx.restore(); }
    if (t > 2.2 && t < 3.0) { const [x, y] = this.pS; ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 5; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x, y, 30 + i * 18 + ((t * 60) % 18), -2.4, -0.7); ctx.stroke(); } }
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; if (t > 2.3) ctx.fillRect(0, 0, W, 520 * clamp((t - 2.3) / 0.3, 0, 1));
    chatB('Diego', 40, 60, false, (t - 2.4) / 0.3, 34);
    chatB('me dormí todo el día', 680, 170, true, (t - 3.6) / 0.3, 30);
    chatB('¿qué día es hoy?', 680, 260, true, (t - 4.4) / 0.3, 30);
    if (t > 5.4) { const a = ease((t - 5.4) / 0.4); ctx.save(); ctx.globalAlpha = a; ctx.font = `900 40px ${FONT}`; ctx.textAlign = 'center'; ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(40,0,30,0.85)'; ctx.fillStyle = '#ffe08a';
      ['¡Era el primer día', 'de clases!'].forEach((l, i) => { ctx.strokeText(l, W / 2, 400 + i * 50); ctx.fillText(l, W / 2, 400 + i * 50); }); ctx.restore(); }
  },
});

const SEGH2 = [
  [0, 7, SC.h0, speed(0, 1), null],
  ...SEGH.slice(0, 2).map(([a, b, sc, f, ly]) => [a + 7, b + 7, sc, speed(a + 7, 1), ly]),
  [19, 22.5, SC.h8, speed(19, 1), ['Antes de irme a México', 'nos vimos por primera vez…']],
  [22.5, 26.5, SC.h9, speed(22.5, 1), ['Corrí hasta la Bahnhof…', 'y nos dio penita a los dos']],
  [26.5, 29, SC.h9, speed(22.5, 1), ['Le compré un agua…', 'y nos abrazamos']],
  [29, 31.5, SC.h9, speed(22.5, 1), ['¡Ella guardó esa agua', 'como un trofeo!']],
  ...SEGH.slice(2, 7).map(([a, b, sc, f, ly]) => [a + 19.5, b + 19.5, sc, t => f(t - 19.5), ly]),
  [59, 62.3, SC.h10, speed(59, 1), ['Cuando volví de México', 'me quedé dormido…', '¡un día entero!']],
  [62.3, 66, SC.h10, speed(59, 1), null],
  [66, 70.5, SC.h7, speed(66, 1), null],
];

/* ---- historia, parte 3: colegio, montaña, bolas de nieve, el abrazo, Cabrix y la familia ---- */
// convierte un sprite del juego "Reino de los Corazones" en cubitos 3D (más gordito al centro)
function spriteVox(sp, size, maxD = 3) {
  const { w, h, px } = sp, M = new Map(); px.forEach(([x, y, c]) => M.set(x + ',' + y, c)); const L = [];
  px.forEach(([x, y, c]) => { let d = 1; while (d < maxD) { let edge = false; for (let dx = -d; dx <= d && !edge; dx++) for (let dy = -d; dy <= d; dy++) if (!M.has((x + dx) + ',' + (y + dy))) { edge = true; break; } if (edge) break; d++; }
    for (let z = -(d - 1); z <= d - 1; z++) L.push([x - w / 2 + 0.5, h - y - 0.5, z, c]); });
  const g = new THREE.Group(); const m = colorBlocks(L, size, { roughness: 0.55 }); g.add(m); shadows(g); g.userData.w = w * size; g.userData.h = h * size; return g;
}
function snow2D(t, n = 90, sp = 1, seed = 5) { const r = rng(seed); ctx.fillStyle = '#ffffff'; for (let i = 0; i < n; i++) { const s = 3 + Math.floor(r() * 3), x = (r() * W + Math.sin(t * 0.8 + i) * 30 + W) % W, y = (r() * H + t * (60 + r() * 80) * sp) % H; ctx.globalAlpha = 0.6 + r() * 0.4; ctx.fillRect(Math.round(x), Math.round(y), s * 2, s * 2); } ctx.globalAlpha = 1; }
function snowGround(s, nx, nz) { const L = []; for (let x = -nx; x <= nx; x++) for (let z = -nz; z <= nz; z++) L.push([x, -0.5, z, (x * 7 + z * 3) % 3 ? '#f4f8ff' : '#e6eefc']); s.add(colorBlocks(L, 1, { roughness: 0.9 }));
  const tr = [], lv = []; [[-5, -4, 4], [5, -5, 5], [-8, -7, 5], [8, -3, 4]].forEach(([x, z, h]) => { for (let y = 0; y < h; y++) tr.push([x, y + 0.5, z, '#5d4126']); for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) if (Math.abs(dx) + Math.abs(dz) < 4) { lv.push([x + dx, h, z + dz, '#2f6b22']); lv.push([x + dx, h + 1, z + dz, Math.abs(dx) + Math.abs(dz) < 3 ? '#ffffff' : '#2f6b22']); } lv.push([x, h + 2, z, '#ffffff']); });
  s.add(colorBlocks(tr.concat(lv), 1, { roughness: 0.9 })); }
const KID1 = { ...BOY, isBoy: true, pal: { ...BOY.pal, K: '#d94b4b', G: '#ff9a8a', B: '#ffd23f', O: '#ffffff', H: '#6b4a2c', P: '#2e4a8a', p: '#26407a' } };
const KID2 = { ...GIRL, pal: { ...GIRL.pal, W: '#46b35a', w: '#3a9a4a', Y: '#2a1a10', y: '#1a1008', J: '#7a3fa0', j: '#6a3590' } };
function nbHeart(x, y, s) { const rows = ['.RR.RR.', 'RRRRRRR', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...'], cols = ['#fcf434', '#fcf434', '#ffffff', '#9c59d1', '#2c2c2c', '#2c2c2c'];
  rows.forEach((r, j) => pix(ctx, x, y + j * s, s, [r], { R: cols[j] })); }

/* ---- H11. Seguimos hablando mientras íbamos al colegio ---- */
SC.h11 = Object.create(SC.h8); SC.h11.night = false;
Object.assign(SC.h11, {
  build() { SC.h8.build.call(this); this.ph = giveHand(this.boy, phoneMesh()); this.ph.visible = true; },
  update(t) {
    this.world.position.z = -((t * 2.2) % 12);
    this.boy.pose({ walk: t * 6, armRx: -0.85, headX: 0.35, smile: true, bob: Math.abs(Math.sin(t * 6)) * 0.04, baseY: 0 }); this.boy.G.rotation.x = 0;
    const a = Math.sin(t * 0.5) * 0.2; this.c.position.set(2.2 + a, 2.3, 6.0); this.c.lookAt(0, 1.2, -0.5);
    this.dS = toScreen(V(0, 2.3, 0), this.c); bloom.strength = 0.15; return this.c;
  },
  bg(t) { const g = ctx.createLinearGradient(0, 0, 0, 800); g.addColorStop(0, '#ffc89a'); g.addColorStop(1, '#ffeedd'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); },
  fg(t) {
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(0, 0, W, 470);
    chatB('buenos díaaas', 40, 50, false, (t - 0.3) / 0.3, 30);
    chatB('buenos días, ya voy al colegio', 680, 140, true, (t - 1.2) / 0.3, 30);
    chatB('yo tambiéen jaja', 40, 250, false, (t - 2.2) / 0.3, 30);
    chatB('te quiero', 680, 340, true, (t - 3.2) / 0.3, 30);
  },
});

/* ---- H12. Ella vivía en una montaña ---- */
SC.h12 = {
  build() {
    const s = newScene(0.5), c = cam(40);
    s.add(new THREE.HemisphereLight('#dfeeff', '#7080a0', 0.8)); sun(s, '#fff1e0', 1.5, V(6, 12, 8), 12);
    this.hgt = x => Math.max(0, Math.floor((3.0 - x) * 2)) * 0.25;
    const L = []; for (let xi = -16; xi <= 16; xi++) { const x = xi * 0.5, h = this.hgt(x); for (let zi = -6; zi <= 2; zi++) { const z = zi * 0.5, street = zi >= 0 && zi <= 1;
      L.push([x, (h - 0.5) / 2, z, street ? ((xi % 4 === 0 && zi === 0) ? '#dddddd' : '#5d5d64') : ((xi + zi) % 2 ? '#ffffff' : '#eef4ff'), 0.5, h + 0.5, 0.5]); } }
    for (let xi = -14; xi <= 14; xi += 5) { const x = xi * 0.5, h = this.hgt(x); for (let y = 0; y < 5; y++) L.push([x, h + y * 0.4 + 0.2, 1.3, '#2e2e33', 0.1, 0.4, 0.1]); L.push([x, h + 2.1, 1.3, '#ffe6a8', 0.3, 0.2, 0.3]); }
    for (let xi = -12; xi <= 12; xi += 6) { const x = xi * 0.5 + 1, h = this.hgt(x); L.push([x, h + 0.6, -2.2, ['#f2c9a8', '#cfe0f0', '#f0e0a0'][Math.abs(xi) % 3], 1.4, 1.2, 1.2], [x, h + 1.35, -2.2, '#b8463a', 1.6, 0.3, 1.4], [x, h + 1.6, -2.2, '#ffffff', 1.2, 0.2, 1.2]); }
    s.add(colorBlocks(L, 1, { roughness: 0.9 }));
    const hx = -3.4, hy = this.hgt(hx), HS = [];
    for (let x = -1; x <= 1; x++) for (let y = 0; y < 2; y++) HS.push([hx + x * 0.6, hy + y * 0.6 + 0.3, -1.2, (x === 0 && y === 0) ? '#6b4a2c' : (x !== 0 && y === 1 ? '#ffd86b' : '#ffc6d6'), 0.6, 0.6, 1.4]);
    for (let k = 0; k < 3; k++) HS.push([hx, hy + 1.35 + k * 0.25, -1.2, k === 2 ? '#ffffff' : '#b8463a', 2.2 - k * 0.6, 0.25, 1.8]);
    s.add(colorBlocks(HS, 1, { roughness: 0.7 }));
    const win = new THREE.PointLight('#ffd08a', 3, 4, 1.6); win.position.set(hx + 0.6, hy + 1.0, 0.2); s.add(win);
    this.boy = buildChar(BOY); this.boy.G.scale.setScalar(0.8); s.add(this.boy.G); shadows(this.boy.G); this.house = V(hx, hy + 2.4, -1.2);
    Object.assign(this, { s, c });
  },
  update(t) {
    const k = clamp(t / 5.6, 0, 1), x = lerp(3.4, -2.4, k), y = Math.max(this.hgt(x + 0.2), this.hgt(x - 0.15));
    this.boy.G.position.set(x, y, 0.5); this.boy.G.rotation.y = -Math.PI / 2 + 0.45;
    this.boy.pose({ walk: t * 8, smile: t > 5.2, headX: -0.1 });
    this.c.position.set(-0.4, 3.6, 13); this.c.lookAt(-0.4, 2.3, 0);
    this.hS = toScreen(this.house, this.c); this.bS = toScreen(V(x, y + 1.7, 0.5), this.c); bloom.strength = 0.1; this.thr = 0.97; return this.c;
  },
  bg(t) { const g = ctx.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#7fb0ee'); g.addColorStop(1, '#dcebff'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const r = rng(17); ctx.fillStyle = '#b8c8e0'; ctx.beginPath(); ctx.moveTo(0, 900); let x = 0, y = 520; while (x < W) { ctx.lineTo(x, y); x += 48; ctx.lineTo(x, y); y = clamp(y + (r() < 0.5 ? -48 : 48), 380, 700); } ctx.lineTo(W, 900); ctx.fill(); },
  fg(t) {
    snow2D(t, 50, 0.6); const [x, y] = this.hS; pixHeart(ctx, x - 21, y - 50 + Math.sin(t * 3) * 6, 6); nameTag('su casa', x, y - 80, ease((t - 0.3) / 0.4));
    if (t > 1) { ctx.fillStyle = '#4fa8e0'; const [bx, by] = this.bS; for (let i = 0; i < 2; i++) { const d = (t * 1.5 + i * 0.5) % 1; ctx.globalAlpha = 1 - d; ctx.fillRect(bx + 22 + i * 8, by + 10 + d * 30, 6, 10); } ctx.globalAlpha = 1; }
  },
};

/* ---- H13. Primera cita: ¡bolas de nieve! ---- */
SC.h13 = {
  build() {
    const s = newScene(0.6), c = cam(40);
    s.add(new THREE.HemisphereLight('#dfeeff', '#8090a8', 1.0)); sun(s, '#fff1e0', 2.2, V(4, 10, 7), 10);
    snowGround(s, 9, 7);
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); this.k1 = buildChar(KID1); this.k2 = buildChar(KID2);
    [this.boy, this.girl, this.k1, this.k2].forEach(ch => { s.add(ch.G); shadows(ch.G); });
    this.k1.G.scale.setScalar(0.6); this.k2.G.scale.setScalar(0.6);
    const r = rng(31); this.balls = []; for (let i = 0; i < 12; i++) { const m = colorBlocks([[0, 0, 0, '#ffffff']], 0.16, { roughness: 0.8, emissive: '#ffffff', emissiveIntensity: 0.1 }); s.add(m); this.balls.push({ m, t0: 0.6 + i * 0.38 + r() * 0.1, kid: i % 2, tx: -0.9 + r() * 1.6, ty: 0.8 + r() * 1.2 }); }
    Object.assign(this, { s, c });
  },
  update(t) {
    const cover = t > 1.0;
    this.girl.G.position.set(-0.9, 0, 0.6); this.boy.G.position.set(-0.1, 0, 0.6); this.girl.G.rotation.y = 0.5; this.boy.G.rotation.y = 0.6;
    const dodge = Math.sin(t * 9) * 0.06;
    this.girl.pose({ armLx: cover ? -2.6 : 0, armRx: cover ? -2.6 : 0, headX: cover ? 0.3 : 0, smile: true, bob: cover ? Math.abs(dodge) : 0, baseY: 0 });
    this.boy.pose({ armLx: cover ? -2.0 : 0, armRx: cover ? -1.2 : 0, armR: cover ? 0.6 : 0, smile: true, bob: cover ? Math.abs(dodge) : 0, baseY: 0 }); this.boy.G.position.x += dodge;
    this.k1.G.position.set(2.4, 0, -0.6); this.k2.G.position.set(3.2, 0, 0.0); this.k1.G.rotation.y = -1.2; this.k2.G.rotation.y = -1.3;
    [this.k1, this.k2].forEach((k, i) => { const ph = (t * 2.6 + i * 1.3) % 2; k.pose({ armRx: ph < 0.5 ? -2.8 + ph * 4 : 0, smile: true, bob: Math.abs(Math.sin(t * 5 + i)) * 0.1, baseY: 0 }); });
    this.hits = [];
    this.balls.forEach(b => { const u = (t - b.t0) / 0.6, k = b.kid ? this.k2 : this.k1, sx = k.G.position.x, sz = k.G.position.z; b.m.visible = u > 0 && u < 1;
      if (u > 0 && u < 1) b.m.position.set(lerp(sx, b.tx, u), lerp(1.1, b.ty, u) + Math.sin(u * Math.PI) * 1.2, lerp(sz, 0.7, u));
      if (u >= 1 && u < 1.6) this.hits.push([toScreen(V(b.tx, b.ty, 0.8), this.c), u - 1]); });
    const a = Math.sin(t * 0.3) * 0.1; this.c.position.set(0.9 + Math.sin(a) * 4, 2.6, 11.0); this.c.lookAt(1.0, 1.1, 0.2);
    this.kS = toScreen(V(2.8, 1.7, -0.3), this.c); bloom.strength = 0.15; return this.c;
  },
  bg(t) { SC.h12.bg(t); },
  fg(t) {
    snow2D(t, 40, 0.7);
    (this.hits || []).forEach(([[x, y], d]) => { const r = rng(Math.floor(x)); ctx.fillStyle = '#ffffff'; for (let i = 0; i < 8; i++) { const an = r() * 6.28, v = 40 + r() * 60; ctx.globalAlpha = Math.max(0, 1 - d / 0.6); ctx.fillRect(x + Math.cos(an) * v * d * 1.6, y + Math.sin(an) * v * d * 1.6, 10, 10); } ctx.globalAlpha = 1; });
    nameTag('sus vecinitos', this.kS[0], this.kS[1] - 60, ease((t - 0.8) / 0.4));
    if (t > 1.2) { const k = easeOutBack((t - 1.2) / 0.4); ctx.save(); ctx.translate(200, 230); ctx.rotate(-0.12); ctx.scale(k, k); ctx.font = `900 64px ${FONT}`; ctx.textAlign = 'center'; ctx.lineWidth = 12; ctx.strokeStyle = '#1f3f8a'; ctx.strokeText('¡PAF!', 0, 0); ctx.fillStyle = '#ffffff'; ctx.fillText('¡PAF!', 0, 0); ctx.restore(); }
  },
};

/* ---- H14. Escondidos de la nieve: su recuerdo favorito ---- */
SC.h14 = {
  build() {
    const s = newScene(0.45), c = cam(38);
    this.hemi = new THREE.HemisphereLight('#b8c8e8', '#606878', 0.8); s.add(this.hemi); sun(s, '#dfe8ff', 1.2, V(4, 10, 7), 9);
    snowGround(s, 9, 7);
    const L = []; for (let x = -4; x <= 4; x++) for (let y = 0; y < 6; y++) L.push([x, y + 0.5, -1.6, (y === 1 || y === 2) && x % 3 ? '#ffd89a' : ((x + y) % 2 ? '#a8a8b0' : '#9a9aa4')]);
    for (let x = -4; x <= 4; x++) for (let z = -1; z <= 1; z++) L.push([x, 2.9, z, '#6a6a74', 1, 0.3, 1]); for (let x = -4; x <= 4; x++) L.push([x, 3.12, 1, '#ffffff', 1, 0.15, 1]);
    [-3.5, 3.5].forEach(x => { for (let y = 0; y < 3; y++) L.push([x, y + 0.4, 1.3, '#7d7d86', 0.3, 1, 0.3]); });
    for (let y = 0; y < 5; y++) L.push([2.6, y * 0.5 + 0.25, 2.2, '#2e2e33', 0.1, 0.5, 0.1]);
    s.add(colorBlocks(L, 1, { roughness: 0.8 }));
    const bc = document.createElement('canvas'); bc.width = 128; bc.height = 128; const x = bc.getContext('2d'); x.fillStyle = '#ffd23f'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#1a6a3a'; x.fillRect(8, 8, 112, 112); x.fillStyle = '#fff'; x.font = `900 46px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('BUS', 64, 66);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshBasicMaterial({ map: ctex(bc, false) })); sign.position.set(2.6, 2.7, 2.26); s.add(sign);
    const lamp = new THREE.PointLight('#ffcf8a', 2.5, 6, 1.6); this.thr = 0.95; lamp.position.set(0, 2.5, 0.8); s.add(lamp);
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); [this.boy, this.girl].forEach(ch => { s.add(ch.G); shadows(ch.G); });
    const BL = []; for (let x = 0; x < 14; x++) for (let y = 0; y < 5; y++) BL.push([x, y, 0, y === 2 || y === 3 ? (x % 3 ? '#9fd8ff' : '#e04040') : '#e04040', 1, 1, 6]); for (const x of [2, 11]) BL.push([x, -0.6, 0, '#222', 1.6, 1.6, 6.4]);
    this.bus = colorBlocks(BL, 0.3, { roughness: 0.4 }); this.bus.visible = false; s.add(this.bus);
    Object.assign(this, { s, c });
  },
  update(t) {
    const hug = ease((t - 1.6) / 1.0);
    this.girl.G.position.set(lerp(-0.9, -0.36, hug), 0, 0.6); this.girl.G.rotation.y = lerp(0.3, Math.PI / 2, hug); this.girl.G.scale.setScalar(0.94);
    this.boy.G.position.set(lerp(0.8, 0.34, hug), 0, 0.6); this.boy.G.rotation.y = lerp(-0.3, -Math.PI / 2, hug);
    this.girl.pose({ armLx: -1.1 * hug, armRx: -1.1 * hug, armL: 0.35 * hug, armR: 0.35 * hug, headX: 0.55 * hug, headY: 0.25 * hug, smile: true });
    this.boy.pose({ armLx: -1.35 * hug, armRx: -1.35 * hug, armL: 0.55 * hug, armR: 0.55 * hug, headX: 0.2 * hug, smile: true });
    const bk = ease((t - 8.2) / 1.2); this.bus.visible = t > 8.2; this.bus.position.set(lerp(9, -2.2, bk), 0.65, 3.4);
    const a = Math.sin(t * 0.18) * 0.1, z = lerp(10.5, 8.8, ease(t / 6)); this.c.position.set(1.4 + Math.sin(a) * 3, 2.1, z); this.c.lookAt(0, 1.3, 0.6);
    this.hS = toScreen(V(0, 2.4, 0.6), this.c); bloom.strength = 0.3; return this.c;
  },
  bg(t) { const g = ctx.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#47557a'); g.addColorStop(1, '#a9b6d0'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); },
  fg(t) {
    const slow = t > 2.6 ? 0.35 : 1; snow2D(t * slow + (t > 2.6 ? 2.6 * (1 - slow) : 0), 140, 0.8, 8);
    if (t > 2.4) { const [x, y] = this.hS, k = ease((t - 2.4) / 1.2); const g = ctx.createRadialGradient(x, y + 120, 10, x, y + 120, 320); g.addColorStop(0, `rgba(255,170,120,${0.35 * k})`); g.addColorStop(1, 'rgba(255,170,120,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      pixHeart(ctx, x - 24, y - 50 + Math.sin(t * 2.5) * 6, Math.max(1, Math.round(7 * k))); }
    if (t > 3.2 && t < 7.8) { ctx.save(); ctx.globalAlpha = Math.min(ease((t - 3.2) / 0.6), 1 - ease((t - 7.2) / 0.6)); ctx.font = `italic 700 36px ${FONT}`; ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.fillText('…shhh, todo en silencio…', W / 2, 190); ctx.restore(); }
  },
};

/* ---- H15. Las cabritas… y llegó Cabrix ---- */
SC.h15 = {
  build() {
    const s = newScene(0.6), c = cam(38);
    s.add(new THREE.HemisphereLight('#bfe6ff', '#6a8a40', 0.9)); sun(s, '#fff1d6', 2.6, V(5, 10, 7), 10);
    ground(s, 8, 7);
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); [this.boy, this.girl].forEach(ch => { s.add(ch.G); shadows(ch.G); });
    this.cab = spriteVox(HIJOS.goat, 0.05, 4); s.add(this.cab);
    Object.assign(this, { s, c });
  },
  update(t) {
    const arrive = t > 4.0;
    this.girl.G.position.set(-0.75, 0.5, 0.3); this.girl.G.rotation.y = 0.4;
    this.boy.G.position.set(arrive ? 0.85 : 0.75, 0.5, 0.3); this.boy.G.rotation.y = -0.4;
    const ck = easeOutBack((t - 4.3) / 0.6); this.cab.visible = ck > 0; this.cab.scale.setScalar(Math.max(0.001, ck)); this.cab.position.set(0.1, 0.5 + Math.abs(Math.sin(t * 5)) * 0.08 * (t > 5 ? 1 : 0), 1.3); this.cab.rotation.y = -0.5 + Math.sin(t * 1.5) * 0.15;
    const happy = t > 4.6;
    this.girl.pose({ armL: happy ? 2.6 + Math.sin(t * 10) * 0.3 : 0.1, armR: happy ? 2.6 + Math.sin(t * 10 + 1) * 0.3 : 0.1, smile: happy || t < 1.6, headY: t > 2.6 && t < 4 ? -0.5 : 0, bob: happy ? Math.abs(Math.sin(t * 8)) * 0.15 : 0, baseY: 0.5 });
    this.boy.pose({ armLx: arrive ? -0.8 : 0, smile: true, headY: arrive ? -0.3 : 0.2 });
    const a = Math.sin(t * 0.3) * 0.1; this.c.position.set(Math.sin(a) * 5, 2.0, 7.6); this.c.lookAt(0, 1.2, 0.5);
    this.gS = toScreen(V(-0.75, 2.3, 0.3), this.c); this.bS = toScreen(V(0.8, 2.3, 0.3), this.c); this.cS = toScreen(V(0.1, 1.85, 1.3), this.c); bloom.strength = 0.2; return this.c;
  },
  bg(t) { SC.h1.bg(t); },
  fg(t) {
    const o = (a, b) => (t - a) / 0.3 * (t < b ? 1 : Math.max(0, 1 - (t - b) / 0.25));
    sayB('¡Me gustan las cabritas! Quiero una', this.gS[0], this.gS[1], o(0.3, 1.6), true, 32);
    sayB('Sí, te daré una', this.bS[0], this.bS[1], o(1.6, 2.7), true, 32);
    sayB('mmm… no te creo', this.gS[0], this.gS[1], o(2.7, 3.8), true, 32);
    const fl = 1 - Math.abs(t - 4.0) / 0.25; if (fl > 0) { ctx.globalAlpha = fl; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    if (t > 4.3 && t < 4.9) { ctx.save(); ctx.globalAlpha = 1 - ease((t - 4.5) / 0.4); ctx.font = `900 52px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#ff5fa2'; ctx.fillText('un día…', W / 2, 200); ctx.restore(); }
    sayB('Este será nuestro primer hijo. Se llama Cabrix', this.bS[0], this.bS[1], o(5.0, 8.6), true, 32);
    nameTag('Cabrix', this.cS[0], this.cS[1] + 10, ease((t - 5.6) / 0.4));
    if (t > 4.6) { const r = rng(4); for (let i = 0; i < 8; i++) { const d = (t - 4.6 - r() * 1.5); if (d < 0) continue; const dd = d % 1.8; ctx.globalAlpha = Math.max(0, 1 - dd / 1.8); pixHeart(ctx, this.gS[0] + (r() - 0.5) * 260, this.gS[1] - dd * 200, 3 + Math.floor(r() * 3)); } ctx.globalAlpha = 1; }
    if (t > 9.2) { const k = easeOutBack((t - 9.2) / 0.5), [x, y] = this.cS; nbHeart(x - 7 * 7 * k / 2, y - 150 + Math.sin(t * 3) * 6, Math.max(1, Math.round(7 * k))); }
  },
};

/* ---- H16. El inicio de una gran familia ---- */
SC.h16 = {
  build() {
    const s = newScene(0.6), c = cam(45);
    s.add(new THREE.HemisphereLight('#bfe6ff', '#6a8a40', 0.95)); sun(s, '#fff1d6', 2.6, V(5, 11, 8), 12);
    ground(s, 9, 8);
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); [this.boy, this.girl].forEach(ch => { s.add(ch.G); shadows(ch.G); });
    this.kids = [
      [spriteVox(HIJOS.goat, 0.05, 4), -1.3, 1.6, 0.3, 0.4],
      [spriteVox(HIJOS.teddy, 0.085, 5), -1.9, -1.6, 1.3, 0.25],
      [spriteVox(HIJOS.uni, 0.055, 5), 1.75, -1.6, 2.3, -0.3],
      [spriteVox(HIJOS.pato, 0.05, 4), 1.2, 1.6, 3.3, -0.25],
    ];
    const tail = spriteVox(HIJOS.patoTail, 0.045, 2); tail.position.set(-0.85, 0.15, -0.02); this.kids[3][0].add(tail);
    this.kids.forEach(([g]) => s.add(g));
    Object.assign(this, { s, c });
  },
  update(t) {
    this.girl.G.position.set(-0.55, 0.5, 0); this.boy.G.position.set(0.55, 0.5, 0);
    this.girl.pose({ armR: 0.6, armL: t > 4.4 ? 2.6 + Math.sin(t * 8) * 0.3 : 0.15, smile: true, headY: 0.15 }); this.boy.pose({ armL: 0.6, armR: t > 4.4 ? 2.6 + Math.sin(t * 8 + 1) * 0.3 : 0.15, smile: true, headY: -0.15 });
    this.kids.forEach(([g, x, z, t0, ry], i) => { const k = easeOutBack((t - t0) / 0.6); g.visible = k > 0; g.scale.setScalar(Math.max(0.001, k)); g.position.set(x, 0.5 + (t > 4.4 ? Math.abs(Math.sin(t * 6 + i)) * 0.12 : 0), z); g.rotation.y = ry + Math.sin(t * 1.2 + i) * 0.08; });
    const a = Math.sin(t * 0.25) * 0.08; this.c.position.set(Math.sin(a) * 10, 3.2, 13.5); this.c.lookAt(0, 1.6, 0);
    this.pS = this.kids.map(([g, x, z]) => toScreen(V(x, 0.5 + g.userData.h + 0.3, z), this.c)); bloom.strength = 0.2; return this.c;
  },
  bg(t) { SC.h1.bg(t); },
  fg(t) {
    this.kids.forEach(([g, x, z, t0], i) => { if (t > t0 + 0.3) { const [sx, sy] = this.pS[i]; pixHeart(ctx, sx - 14, sy - 10 + Math.sin(t * 3 + i) * 5, 4, i % 2 ? '#ff8fbf' : '#ff3b6b'); } });
    nameTag('Cabrix', this.pS[0][0], this.pS[0][1] + 40, ease((t - 0.8) / 0.4));
    if (t > 4.4) { const r = rng(12); for (let i = 0; i < 20; i++) { const d = (t - 4.4 - r() * 2) % 2.2; if (d < 0) continue; ctx.globalAlpha = Math.max(0, 1 - d / 2.2); sparkle(ctx, r() * W, 200 + r() * 500 - d * 60, 10, ['#ffd23f', '#ffffff', '#ff8fbf'][i % 3]); } ctx.globalAlpha = 1; }
  },
};

const SEGH3 = [
  [66, 71.5, SC.h11, speed(66, 1), ['Ella me despertó y todo siguió…', 'seguimos hablando', 'mientras íbamos al colegio']],
  [71.5, 74.2, SC.h12, speed(71.5, 1), ['Hasta que un día', 'decidimos vernos…']],
  [74.2, 77.5, SC.h12, speed(71.5, 1), ['No sabía que vivía', 'en un cerro…', '¡ahora lo subo cada día!']],
  [77.5, 83, SC.h13, speed(77.5, 1), ['Nuestra primera cita…', '¡nos atacaron con', 'bolas de nieve!']],
  [83, 88, SC.h14, speed(83, 1), ['Estaba nevando…', 'nos escondimos', 'debajo de un edificio']],
  [88, 93, SC.h14, speed(83, 1), ['Se acurrucó en mi pecho', 'y yo la abracé…', 'su recuerdo favorito']],
  [93, 97, SC.h15, speed(93, 1), ['Un día me dijo que', 'le gustaban las cabritas…']],
  [97, 102, SC.h15, speed(93, 1), ['Y un día llegué con…', '¡una cabrita amarilla!']],
  [102, 105, SC.h15, speed(93, 1), ['Era no binario…', '¡y no nos importó!']],
  [105, 112, SC.h16, speed(105, 1), ['Él fue el inicio', 'de una gran familia']],
  [112, 116.5, SC.h7, speed(112, 1), null],
];

/* ---- historia, parte 4: primer beso, días malos y recuerdos hermosos ---- */
const SKIN_B = Array(12).fill('SSSS').map((r, i) => i > 9 ? 'ssss' : r);
const BOY_SWIM = { ...BOY, isBoy: true, torso: Array.from({ length: 12 }, (_, i) => i === 6 ? 'SSSssSSS' : 'SSSSSSSS'), arm: SKIN_B, leg: ['KKKK', 'KKKK', 'KKKK', 'KKKK', 'KKKK', 'SSSS', 'SSSS', 'SSSS', 'SSSS', 'SSSS', 'ssss', 'ssss'] };
const GIRL_SWIM = { ...GIRL, pal: { ...GIRL.pal, K: '#151515' }, torso: ['SSSSSSSS', 'SSSSSSSS', 'SKKSSKKS', 'SKKKKKKS', 'SSSSSSSS', 'SSSSSSSS', 'SSSSSSSS', 'SSSSSSSS', 'SSSSSSSS', 'SSSSSSSS', 'KKKKKKKK', 'KKKKKKKK'], arm: SKIN_B.map(r => r.replace(/S/g, 'S')), leg: ['KKKK', 'SSSS', 'SSSS', 'SSSS', 'SSSS', 'SSSS', 'SSSS', 'SSSS', 'SSSS', 'SSSS', 'ssss', 'ssss'] };
function crown(ch) { const L = []; for (let i = 0; i < 10; i++) { const an = i / 10 * Math.PI * 2, x = Math.cos(an) * 5.2, z = Math.sin(an) * 5.2; [[0, 0, '#f2c14e'], [1, 0, '#fff'], [-1, 0, '#fff'], [0, 1, '#fff'], [0, -1, '#fff']].forEach(([dx, dz, c]) => L.push([(x + dx * Math.cos(an + 1.57)) / 1.7, 8.7 / 1.7, (z + dz) / 1.7, c])); }
  const m = colorBlocks(L, P * 1.7, { roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.1 }); ch.head.add(m); return m; }
function chicken() { const L = vox(6, 5, 5, (x, y) => y < -3 ? '#e8e8ee' : '#ffffff').map(p => [p[0], p[1] + 6, p[2], p[3]]);
  vox(3.5, 3.5, 3.5, () => '#ffffff').forEach(p => L.push([p[0], p[1] + 12, p[2] + 3, p[3]]));
  [[0, 16.5, 3], [0, 17.5, 3], [0, 16.5, 2], [0, 17.5, 4], [0, 18.3, 3]].forEach(p => L.push([...p, '#e8202e']));
  for (let z = 7; z <= 8; z++) L.push([0, 12, z, '#ffb020'], [-0.5, 12, z, '#ffb020'], [0.5, 12, z, '#ffb020']); L.push([0, 10.8, 7, '#e8202e'], [0, 10, 7, '#e8202e']);
  L.push([-2, 13, 6.2, '#111'], [2, 13, 6.2, '#111']);
  for (const sx of [-2, 2]) for (let y = 0; y < 2; y++) L.push([sx, y - 0.5, 1, '#ffb020']);
  for (const sx of [-6.5, 6.5]) for (let y = 3; y < 8; y++) for (let z = -3; z < 3; z++) L.push([sx, y, z, '#f0f0f4']);
  const G = new THREE.Group(); const m = colorBlocks(L, 0.075, { roughness: 0.7 }); m.position.y = 0.04; G.add(m); shadows(G); return G; }

/* ---- H18. Primer beso: la sala de cristal en la Bahnhof ---- */
SC.h18 = {
  build() {
    const s = newScene(0.6), c = cam(38);
    s.add(new THREE.HemisphereLight('#ffd9b8', '#606070', 0.85)); sun(s, '#ffc890', 2.0, V(-5, 7, 6), 9);
    const L = []; for (let x = -7; x <= 7; x++) for (let z = -4; z <= 4; z++) L.push([x, -0.5, z, (x + z) % 2 ? '#bdbdbd' : '#b0b0b0']);
    [[-1.8, -0.9], [1.8, -0.9], [-1.8, 1.2], [1.8, 1.2]].forEach(([x, z]) => L.push([x, 1.3, z, '#3a3a44', 0.1, 2.6, 0.1]));
    L.push([0, 2.65, 0.15, '#3a3a44', 3.8, 0.12, 2.3]);
    for (let i = -6; i <= 6; i++) L.push([i * 0.22, 0.48, -0.45, (i % 2) ? '#a0703f' : '#8b5a34', 0.2, 0.08, 0.6]); [-1.2, 1.2].forEach(x => L.push([x, 0.22, -0.45, '#2e2e33', 0.1, 0.44, 0.5]));
    for (let x = -7; x <= 7; x++) for (let y = 0; y < 4; y++) L.push([x, y + 0.5, -4, (y === 1 || y === 2) && x % 3 !== 0 ? '#ffd89a' : ((x + y) % 2 ? '#e8dcc6' : '#ddd0b8')]);
    s.add(colorBlocks(L, 1, { roughness: 0.6, metalness: 0.1 }));
    const gm = phys({ color: '#d8f2ff', roughness: 0.03, transparent: true, opacity: 0.16, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
    [[0, 1.3, -0.9, 3.6, 2.6, 0], [-1.8, 1.3, 0.15, 2.1, 2.6, Math.PI / 2], [1.8, 1.3, 0.15, 2.1, 2.6, Math.PI / 2]].forEach(([x, y, z, w, h, ry]) => { const g = new THREE.Mesh(new THREE.PlaneGeometry(w, h), gm); g.position.set(x, y, z); g.rotation.y = ry; s.add(g); });
    const sc = document.createElement('canvas'); sc.width = 512; sc.height = 96; const x = sc.getContext('2d'); x.fillStyle = '#1f3f8a'; x.fillRect(0, 0, 512, 96); x.fillStyle = '#fff'; x.font = `900 64px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('BAHNHOF', 256, 52);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.56), new THREE.MeshBasicMaterial({ map: ctex(sc, false) })); sign.position.set(0, 4.0, -3.45); s.add(sign);
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); [this.boy, this.girl].forEach(ch => { s.add(ch.G); shadows(ch.G); });
    Object.assign(this, { s, c });
  },
  update(t) {
    const turn = ease((t - 4.0) / 0.5), lean = ease((t - 7.2) / 0.5);
    this.girl.G.position.set(-0.42 + lean * 0.08, -0.22, -0.5); this.boy.G.position.set(0.42 - lean * 0.08, -0.22, -0.5);
    this.girl.G.rotation.y = turn * 0.75; this.boy.G.rotation.y = -turn * 0.75;
    const grab = t > 4.5 && t < 7.2, cross = ease((t - 5.3) / 0.4) * (1 - ease((t - 6.3) / 0.3)), open = ease((t - 6.3) / 0.4) * (1 - ease((t - 7.1) / 0.3));
    this.boy.pose({ armLx: grab ? -1.2 : 0, armRx: grab ? -1.2 : 0, armL: grab ? 0.25 : 0, armR: grab ? 0.25 : 0, headX: lean * 0.15, headY: -lean * 0.1, smile: true });
    this.girl.pose({ armLx: grab ? -1.15 : 0, armRx: grab ? -1.15 : 0, armL: grab ? -0.9 * cross + 1.1 * open : 0, armR: grab ? -0.9 * cross + 1.1 * open : 0, headX: lean * 0.15, headY: lean * 0.1, smile: true });
    sitChar(this.boy); sitChar(this.girl);
    const z = lerp(8.5, 5.6, ease(t / 7.5)); this.c.position.set(Math.sin(t * 0.2) * 0.6, 1.7, z); this.c.lookAt(0, 1.0, -0.4);
    this.gS = toScreen(V(-0.42, 1.6, -0.5), this.c); this.bS = toScreen(V(0.42, 1.6, -0.5), this.c); this.kS = toScreen(V(0, 1.6, -0.5), this.c);
    bloom.strength = 0.25; return this.c;
  },
  bg(t) { const g = ctx.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#ff9e7a'); g.addColorStop(1, '#ffd9b0'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); },
  fg(t) {
    const o = (a, b) => (t - a) / 0.3 * (t < b ? 1 : Math.max(0, 1 - (t - b) / 0.25));
    sayB('Te enseño un truco de jiu-jitsu', this.bS[0], this.bS[1], o(3.0, 5.0), true, 30);
    if (t > 5.3 && t < 7.1) { ctx.save(); ctx.font = `900 44px ${FONT}`; ctx.textAlign = 'center'; ctx.lineWidth = 9; ctx.strokeStyle = '#1f3f8a'; ctx.fillStyle = '#fff'; const w = t < 6.3 ? '¡cruzo!' : '¡abro!'; ctx.strokeText(w, W / 2, 230); ctx.fillText(w, W / 2, 230); ctx.restore(); }
    if (t > 7.6) { const [x, y] = this.kS, k = easeOutBack((t - 7.6) / 0.4); pixHeart(ctx, x - 35 * k, y - 110 + Math.sin(t * 4) * 6, Math.max(1, Math.round(10 * k)));
      const r = rng(5); for (let i = 0; i < 14; i++) { const an = r() * 6.28, d = ((t - 7.6) * 0.8 + r()) % 1.4; ctx.globalAlpha = Math.max(0, 1 - d / 1.4); pixHeart(ctx, x + Math.cos(an) * d * 260, y - 40 + Math.sin(an) * d * 200, 3 + Math.floor(r() * 3), r() < .5 ? '#ff3b6b' : '#ff8fbf'); } ctx.globalAlpha = 1; }
    const fl = 1 - Math.abs(t - 7.6) / 0.2; if (fl > 0) { ctx.globalAlpha = fl * 0.7; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    if (t > 8.8) { const k = easeOutBack((t - 8.8) / 0.4); ctx.save(); ctx.translate(W / 2, 240); ctx.scale(k * 0.9, k * 0.9);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-150, -55, 300, 110); ctx.fillStyle = '#e8202e'; ctx.fillRect(-150, -55, 300, 34);
      ctx.fillStyle = '#fff'; ctx.font = `800 22px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('ENERO', 0, -38); ctx.fillStyle = '#222'; ctx.font = `900 46px ${FONT}`; ctx.fillText('10', 0, 20); ctx.restore(); }
  },
};

/* ---- H19. Días malos… pero siempre hubo amor ---- */
SC.h19 = {
  build() { const s = newScene(0.5), c = cam(38); this.hemi = new THREE.HemisphereLight('#bfe6ff', '#6a8a40', 0.5); s.add(this.hemi); this.sl = sun(s, '#fff1d6', 1.0, V(5, 10, 7), 10); ground(s, 8, 7);
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); [this.boy, this.girl].forEach(ch => { s.add(ch.G); shadows(ch.G); }); Object.assign(this, { s, c }); },
  update(t) {
    const make = ease((t - 2.6) / 0.8); this.hemi.intensity = 0.5 + make * 0.45; this.sl.intensity = 1.0 + make * 1.6;
    this.girl.G.position.set(lerp(-0.9, -0.36, make), 0.5, 0.3); this.boy.G.position.set(lerp(0.9, 0.36, make), 0.5, 0.3);
    this.girl.G.rotation.y = lerp(-2.3, Math.PI / 2, make); this.boy.G.rotation.y = lerp(2.3, -Math.PI / 2, make);
    const arms = 1 - make; this.girl.pose({ armLx: -1.2 * arms - 1.2 * make, armRx: -1.2 * arms - 1.2 * make, armL: -0.9 * arms + 0.4 * make, armR: -0.9 * arms + 0.4 * make, smile: make > 0.5, headX: arms * 0.1 + make * 0.3 });
    this.boy.pose({ armLx: -1.2 * arms - 1.3 * make, armRx: -1.2 * arms - 1.3 * make, armL: -0.9 * arms + 0.5 * make, armR: -0.9 * arms + 0.5 * make, smile: make > 0.5 });
    this.c.position.set(Math.sin(t * 0.2) * 0.8, 2.2, 7.6); this.c.lookAt(0, 1.3, 0.3); this.hS = toScreen(V(0, 2.5, 0.3), this.c); bloom.strength = 0.2; return this.c;
  },
  bg(t) { const k = ease((t - 2.6) / 0.8); const g = ctx.createLinearGradient(0, 0, 0, 800); g.addColorStop(0, mix('#4a5670', '#59b8ff', k)); g.addColorStop(1, mix('#9aa3b5', '#d8f0ff', k)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); },
  fg(t) {
    const k = 1 - ease((t - 2.4) / 0.6), [x, y] = this.hS;
    if (k > 0) { ctx.globalAlpha = k; ctx.fillStyle = '#3a3f4f'; [[-110, 0, 120], [0, -30, 150], [110, 0, 120]].forEach(([dx, dy, w]) => ctx.fillRect(x + dx - w / 2, y - 200 + dy, w, 80));
      ctx.fillStyle = '#9fb4d8'; const r = rng(2); for (let i = 0; i < 20; i++) { const rx = x - 170 + r() * 340, ry = y - 120 + ((t * 400 + r() * 300) % 300); ctx.fillRect(rx, ry, 4, 16); }
      if ((t * 3) % 1 < 0.12) { ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.moveTo(x + 10, y - 130); ctx.lineTo(x - 20, y - 60); ctx.lineTo(x + 5, y - 60); ctx.lineTo(x - 15, y + 10); ctx.lineTo(x + 30, y - 80); ctx.lineTo(x + 5, y - 80); ctx.fill(); }
      ctx.globalAlpha = 1; }
    if (t > 3.0) { const kk = easeOutBack((t - 3.0) / 0.4); pixHeart(ctx, x - 28 * kk, y - 80 + Math.sin(t * 4) * 6, Math.max(1, Math.round(8 * kk))); }
  },
};

/* ---- H20. Piscina ---- */
SC.h20 = {
  build() { const s = newScene(0.7), c = cam(40); s.add(new THREE.HemisphereLight('#bfe6ff', '#e8d9a0', 1.0)); sun(s, '#fff1d6', 2.8, V(5, 10, 7), 10);
    const L = []; for (let x = -7; x <= 7; x++) for (let z = -5; z <= 5; z++) { const pool = Math.abs(x) <= 3 && z >= -2 && z <= 2; if (!pool) L.push([x, -0.5, z, (x + z) % 2 ? '#f4f4f4' : '#e2eef4']); else L.push([x, -1.6, z, (x + z) % 2 ? '#3fb0e8' : '#55c0f0']); }
    for (let x = -3; x <= 3; x++) for (const z of [-3, 3]) L.push([x, -1.05, z, '#ffffff', 1, 1.1, 1]); for (let z = -2; z <= 2; z++) for (const x of [-4, 4]) L.push([x, -1.05, z, '#ffffff', 1, 1.1, 1]);
    s.add(colorBlocks(L, 1, { roughness: 0.4 }));
    this.wat = new THREE.Mesh(new THREE.BoxGeometry(7, 0.05, 5), phys({ color: '#5fd0ff', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.3, depthWrite: false })); this.wat.position.set(0, 0.6, 0); s.add(this.wat);
    this.boy = buildChar(BOY_SWIM); this.girl = buildChar(GIRL_SWIM); [this.boy, this.girl].forEach(ch => { s.add(ch.G); shadows(ch.G); });
    const BL = []; vox(3, 3, 3, (x, y, z) => ['#ff4d6d', '#ffffff', '#ffd23f', '#3f7be0'][(x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)]).forEach(p => BL.push(p)); this.ball = colorBlocks(BL, 0.07); s.add(this.ball);
    Object.assign(this, { s, c }); },
  update(t) {
    this.wat.position.y = 0.6 + Math.sin(t * 2) * 0.02;
    this.girl.G.position.set(-0.7, -0.3 + Math.sin(t * 2) * 0.03, 0.4); this.boy.G.position.set(0.7, -0.3 + Math.sin(t * 2 + 1) * 0.03, 0.4); this.girl.G.rotation.y = 0.5; this.boy.G.rotation.y = -0.5;
    const ph = (t * 1.2) % 2, toB = ph < 1, u = toB ? ph : ph - 1;
    this.ball.position.set(toB ? lerp(-0.5, 0.5, u) : lerp(0.5, -0.5, u), 2.2 + Math.sin(u * Math.PI) * 1.0, 0.6); this.ball.rotation.set(t * 3, t * 2, 0);
    this.girl.pose({ armL: toB && u < 0.2 ? 2.8 : 0.6, armR: toB && u < 0.2 ? 2.8 : 0.6, smile: true }); this.boy.pose({ armL: !toB && u < 0.2 ? 2.8 : 0.6, armR: !toB && u < 0.2 ? 2.8 : 0.6, smile: true });
    this.c.position.set(Math.sin(t * 0.25) * 1.2, 3.2, 7.6); this.c.lookAt(0, 1.2, 0.2); this.sp = [toScreen(V(-0.7, 0.9, 0.6), this.c), toScreen(V(0.7, 0.9, 0.6), this.c)]; bloom.strength = 0.2; return this.c;
  },
  bg(t) { SC.beach.bg(t); },
  fg(t) { const r = rng(3); this.sp.forEach(([x, y], j) => { for (let i = 0; i < 6; i++) { const d = (t * 1.5 + i / 6 + j * 0.3) % 1; ctx.globalAlpha = 1 - d; ctx.fillStyle = '#e8fbff'; ctx.fillRect(x + (r() - 0.5) * 140 * d, y - 60 * Math.sin(d * Math.PI), 8, 8); } }); ctx.globalAlpha = 1; },
};

/* ---- H21. En el tren, abrazados ---- */
SC.h21 = {
  build() { const s = newScene(0.6), c = cam(42); s.add(new THREE.HemisphereLight('#e8f0ff', '#606070', 1.0)); const d = new THREE.DirectionalLight('#ffffff', 1.4); d.position.set(0, 4, 6); s.add(d);
    const L = []; for (let x = -4; x <= 4; x++) for (let z = -1; z <= 3; z++) L.push([x, -0.5, z, '#4a4f5c']);
    for (let x = -4; x <= 4; x++) for (let y = 0; y < 5; y++) if (!(y >= 1 && y <= 2 && x % 3 !== 0)) L.push([x, y + 0.5, -1.4, y === 0 ? '#d62839' : '#e8e8ee']);
    for (let x = -4; x <= 4; x++) L.push([x, 4.8, 1, '#d8d8e0', 1, 0.3, 5]);
    L.push([0, 0.35, -0.55, '#2f5fb8', 2.0, 0.25, 0.75], [0, 1.0, -0.95, '#2f5fb8', 2.0, 1.1, 0.2], [-1.05, 0.5, -0.55, '#22448a', 0.12, 0.6, 0.75], [1.05, 0.5, -0.55, '#22448a', 0.12, 0.6, 0.75]);
    s.add(colorBlocks(L, 1, { roughness: 0.6 }));
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); [this.boy, this.girl].forEach(ch => { s.add(ch.G); shadows(ch.G); }); Object.assign(this, { s, c }); },
  update(t) {
    const sway = Math.sin(t * 6) * 0.01; this.girl.G.position.set(-0.4, -0.25 + 0.3 + sway, -0.5); this.boy.G.position.set(0.4, -0.25 + 0.3 + sway, -0.5);
    this.girl.pose({ armLx: -0.9, armRx: -0.9, armR: -0.7, smile: true, headX: 0.1 }); this.girl.head.rotation.z = -0.3;
    this.boy.pose({ armL: 1.4, armLx: -0.5, smile: true, headY: 0.25 }); sitChar(this.boy); sitChar(this.girl);
    this.c.position.set(Math.sin(t * 0.2) * 0.5, 1.7, 6.2); this.c.lookAt(0, 1.15, -0.5); this.hS = toScreen(V(0, 2.4, -0.5), this.c); bloom.strength = 0.15; return this.c;
  },
  bg(t) { const g = ctx.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#7fc4ff'); g.addColorStop(1, '#e0f2ff'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const r = rng(8); for (let i = 0; i < 12; i++) { const x = ((r() * 1400 - t * 520) % 1400 + 1400) % 1400 - 300, h = 100 + r() * 200; ctx.fillStyle = i % 2 ? '#5aa84a' : '#4a9a3a'; ctx.fillRect(x, 700 - h, 160 + r() * 120, h + 300); ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 20, 700 - h, 100, 30); } },
  fg(t) { const [x, y] = this.hS; pixHeart(ctx, x - 21, y - 40 + Math.sin(t * 3) * 6, 6); },
};

/* ---- H22. ¡Se volvió gallina! ---- */
SC.h22 = {
  build() { const s = newScene(0.6), c = cam(38); s.add(new THREE.HemisphereLight('#bfe6ff', '#6a8a40', 0.9)); sun(s, '#fff1d6', 2.6, V(5, 10, 7), 10); ground(s, 8, 7);
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); [this.boy, this.girl].forEach(ch => { s.add(ch.G); shadows(ch.G); }); this.ch = chicken(); s.add(this.ch); Object.assign(this, { s, c }); },
  update(t) {
    const tr = t > 1.6; this.girl.G.visible = !tr; this.ch.visible = tr;
    this.girl.G.position.set(-0.6, 0.5, 0.3); this.girl.G.rotation.y = 0.4; this.girl.pose({ smile: true, armL: 0.3, armR: 2.6 + Math.sin(t * 8) * 0.2 });
    const k = easeOutBack((t - 1.6) / 0.5); this.ch.position.set(-0.6, 0.5 + Math.abs(Math.sin(t * 7)) * 0.12, 0.4); this.ch.scale.setScalar(Math.max(0.001, k)); this.ch.rotation.y = 0.4 + Math.sin(t * 4) * 0.3;
    this.boy.G.position.set(0.7, 0.5, 0.3); this.boy.G.rotation.y = -0.4; this.boy.pose({ smile: t > 2.8, armL: tr && t < 2.8 ? 2.8 : 0.1, armR: tr && t < 2.8 ? 2.8 : 0.1, headY: 0.2 });
    this.c.position.set(Math.sin(t * 0.3) * 0.8, 2.0, 7.0); this.c.lookAt(0, 1.2, 0.3); this.gS = toScreen(V(-0.6, 1.2, 0.4), this.c); this.bS = toScreen(V(0.7, 2.3, 0.3), this.c); bloom.strength = 0.2; return this.c;
  },
  bg(t) { SC.h1.bg(t); },
  fg(t) {
    const d = t - 1.6; if (d > -0.2 && d < 0.8) { const [x, y] = this.gS, r = rng(9); for (let i = 0; i < 24; i++) { const an = r() * 6.28, v = 80 + r() * 160; ctx.globalAlpha = Math.max(0, 1 - Math.abs(d) / 0.8); sparkle(ctx, x + Math.cos(an) * v * Math.max(0, d + 0.2), y + Math.sin(an) * v * Math.max(0, d + 0.2), 10 + r() * 8, ['#fff', '#ffe08a', '#ffc2f0'][i % 3]); } ctx.globalAlpha = 1; }
    if (t > 1.9) sayB('¡¿?!', this.bS[0], this.bS[1], (t - 1.9) / 0.3 * (t < 2.8 ? 1 : Math.max(0, 1 - (t - 2.8) / 0.2)));
    if (t > 2.1) { ctx.save(); ctx.globalAlpha = ease((t - 2.1) / 0.3); ctx.font = `900 50px ${FONT}`; ctx.textAlign = 'center'; ctx.lineWidth = 10; ctx.strokeStyle = '#b8463a'; ctx.fillStyle = '#fff'; ctx.strokeText('¡CO-COC!', this.gS[0] + 60, this.gS[1] - 210); ctx.fillText('¡CO-COC!', this.gS[0] + 60, this.gS[1] - 210); ctx.restore(); }
  },
};

/* ---- H23. Florecitas en la cabeza ---- */
SC.h23 = {
  build() { const s = newScene(0.6), c = cam(36); s.add(new THREE.HemisphereLight('#bfe6ff', '#6a8a40', 0.9)); sun(s, '#fff1d6', 2.6, V(5, 10, 7), 10); ground(s, 8, 7);
    const F = [], r = rng(44); for (let i = 0; i < 160; i++) { const x = (r() - 0.5) * 12, z = -4 + r() * 7; F.push([x, 0.05, z, '#3f9b32', 0.04, 0.1, 0.04], [x, 0.12, z, '#ffffff', 0.16, 0.04, 0.16], [x, 0.14, z, '#f2c14e', 0.06, 0.04, 0.06]); } s.add(colorBlocks(F, 1, { roughness: 0.6 }));
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); [this.boy, this.girl].forEach(ch => { s.add(ch.G); shadows(ch.G); }); this.cg = crown(this.girl); this.cb = crown(this.boy); Object.assign(this, { s, c }); },
  update(t) {
    const k = easeOutBack((t - 0.6) / 0.5); [this.cg, this.cb].forEach(m => { m.visible = k > 0; m.scale.setScalar(Math.max(0.001, k)); });
    this.girl.G.position.set(-0.45, 0.5, 0.3); this.boy.G.position.set(0.45, 0.5, 0.3); this.girl.G.rotation.y = 0.2; this.boy.G.rotation.y = -0.2;
    this.girl.pose({ smile: true, headY: 0.2, headX: Math.sin(t * 2) * 0.05, armR: 0.3 }); this.boy.pose({ smile: true, headY: -0.2, armL: 0.3 });
    this.c.position.set(Math.sin(t * 0.3) * 0.8, 2.3, 4.6); this.c.lookAt(0, 1.75, 0.3); bloom.strength = 0.2; return this.c;
  },
  bg(t) { SC.h1.bg(t); },
  fg(t) { const r = rng(6); for (let i = 0; i < 12; i++) { const x = (r() * W + t * 40) % W, y = (r() * H + t * 70) % H; ctx.save(); ctx.translate(x, y); ctx.rotate(t + i); ctx.fillStyle = '#ffffff'; ctx.fillRect(-6, -3, 12, 6); ctx.restore(); } },
};

/* ---- H24. Caminando por la montaña nevada ---- */
SC.h24 = {
  build() { const s = newScene(0.6), c = cam(40); s.add(new THREE.HemisphereLight('#dfeeff', '#8090a8', 0.9)); sun(s, '#fff1e0', 1.8, V(4, 10, 7), 10); snowGround(s, 9, 9);
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); [this.boy, this.girl].forEach(ch => { s.add(ch.G); shadows(ch.G); }); Object.assign(this, { s, c }); },
  update(t) {
    const z = -3 + t * 0.7; this.girl.G.position.set(-0.4, 0, z); this.boy.G.position.set(0.4, 0, z);
    this.girl.pose({ walk: t * 5, armR: 0.35, smile: true, headY: 0.2 }); this.boy.pose({ walk: t * 5 + Math.PI, armL: 0.35, smile: true, headY: -0.2 });
    this.c.position.set(1.2, 2.4, z + 6.5); this.c.lookAt(0, 1.2, z); this.hS = toScreen(V(0, 2.5, z), this.c); bloom.strength = 0.15; this.thr = 0.97; return this.c;
  },
  bg(t) { SC.h12.bg(t); },
  fg(t) { snow2D(t, 60, 0.5); const [x, y] = this.hS; pixHeart(ctx, x - 21, y - 40 + Math.sin(t * 3) * 6, 6); },
};

const SEGH4 = [
  [93, 97, SC.h18, speed(93, 1), ['Nuestro primer beso…', 'fue en nuestra segunda cita']],
  [97, 100.5, SC.h18, speed(93, 1), ['Le enseñé un truco de jiu-jitsu', '(me lo inventé…', 'y ella sí sabía jiu-jitsu)']],
  [100.5, 105, SC.h18, speed(93, 1), ['…y nos besamos', 'Desde ese 10 de enero', 'inició algo tan hermoso']],
  [105, 109, SC.h15, speed(105, 1), ['Un día me dijo que', 'le gustaban las cabritas…']],
  [109, 114, SC.h15, speed(105, 1), ['Y un día llegué con…', '¡una cabrita amarilla!']],
  [114, 117, SC.h15, speed(105, 1), ['Era no binario…', '¡y no nos importó!']],
  [117, 124, SC.h16, speed(117, 1), ['Los días pasaron…', 'y la familia creció']],
  [124, 129, SC.h19, speed(124, 1), ['Hubo días malos…', 'peleamos, discutimos…', 'pero siempre hubo amor']],
  [129, 133.5, SC.h20, speed(129, 1), ['Nos amábamos,', 'reíamos, salíamos…']],
  [133.5, 138, SC.h21, speed(133.5, 1), ['…nos abrazábamos…']],
  [138, 142.5, SC.h22, speed(138, 1), ['…a veces ella', 'se volvía gallina…']],
  [142.5, 147, SC.h23, speed(142.5, 1), ['…nos poníamos', 'florecitas…']],
  [147, 152.5, SC.h24, speed(147, 1), ['Esos días fueron', 'demasiado hermosos']],
  [152.5, 157, SC.h7, speed(152.5, 1), null],
];

const SEGHF = [...SEGH2.slice(0, -1), ...SEGH3.filter(sg => sg[0] < 93), ...SEGH4];
const TL = VHIST ? SEGHF : VSONG ? SEGSONG : VFULL2 ? SEGFULL2 : VFULL ? SEGFULL : V16 ? SEG16 : SEG3, DURX = VHIST ? 157 : VSONG ? DSONG : VFULL2 ? DUR3 + SHIFT + OFF : VFULL ? DUR3 + SHIFT : V16 ? 16.02 : DUR3;
const KARAOKE = VSONG || VFULL2 || VFULL || V16;

function render3(t) {
  const sg = TL.find(s => t >= s[0] && t < s[1]) || TL[TL.length - 1];
  const sc = sg[2], lt = sg[3](t), segT = t - sg[0], d = sg[1] - sg[0];
  if (!sc.s) sc.build();
  ctx.save(); ctx.globalAlpha = 1; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.shadowBlur = 0; sc.bg && sc.bg(lt); ctx.restore();
  bctx.drawImage(cv, 0, 0); bgTex.needsUpdate = true;
  const camera = sc.update(lt); sc.s.background = bgTex;
  bloom.threshold = sc.thr || 0.85; rpass.scene = sc.s; rpass.camera = camera; composer.render();
  ctx.drawImage(renderer.domElement, 0, 0, W, H);
  ctx.save(); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; sc.fg && sc.fg(lt); ctx.restore();
  ctx.save(); if (KARAOKE && sg[4] && typeof sg[4][0][0] === 'object') karaoke(sg[4], t - (sg[5] || 0), segT, d); else lyric(sg[4], segT, d); ctx.restore();
  ctx.save();
  const cont = (a, b) => a && b && a[2] === b[2];
  const i = TL.indexOf(sg), prev = TL[i - 1], next = TL[i + 1];
  let f = 0; if (segT < 0.25 && sg[0] > 0 && !cont(prev, sg)) f = 1 - segT / 0.25; if (d - segT < 0.25 && sg[1] < DURX && !cont(sg, next)) f = Math.max(f, 1 - (d - segT) / 0.25);
  const dark = sc === SC.hearts && !cont(prev, sg);
  if (f > 0) { ctx.globalAlpha = f; ctx.fillStyle = dark ? '#000' : '#fff'; ctx.fillRect(0, 0, W, H); }
  if (t < 0.5) { ctx.globalAlpha = 1 - t / 0.5; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
  if (t > DURX - (V16 && !VFULL && !VFULL2 ? 0.6 : 1.5)) { ctx.globalAlpha = (t - (DURX - (V16 && !VFULL && !VFULL2 ? 0.6 : 1.5))) / (V16 && !VFULL && !VFULL2 ? 0.6 : 1.5); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
}
window.render = render3; window.DUR = DURX;
window.READY = window.READY.then(() => { /* fotos listas */ });
window.PAGE_OK = true;
if (!location.search.includes('capture')) window.READY.then(() => { const t0 = performance.now(); (function loop() { render3(((performance.now() - t0) / 1000) % DURX); requestAnimationFrame(loop); })(); });
