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
  if (a <= 0) return; ctx.save(); ctx.globalAlpha = clamp(a, 0, 1); ctx.font = `800 30px ${FONT}`; const w = ctx.measureText(txt).width + 26; if (VVOZ) x = clamp(x, w / 2 + 14, W - w / 2 - 14);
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
    for (let z = -40; z <= 8; z++) { for (let x = -2; x <= 2; x++) L.push([x, -0.5, z, this.snowy ? ((x + z) % 2 ? '#e9eef8' : '#dfe6f2') : ((x + z) % 2 ? '#5d5d64' : '#55555c')]); for (const sx of [-3, 3]) L.push([sx, -0.4, z, this.snowy ? '#f4f8ff' : '#a8a8a8']); }
    for (let z = -40; z <= 8; z += 4) for (const sx of [-1, 1]) { const h = 3 + Math.floor(r() * 3), cl = ['#e8d8c0', '#f2c9a8', '#cfe0f0', '#f0e0a0', '#e0b8c8'][Math.floor(r() * 5)];
      for (let y = 0; y < h; y++) for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 2; dx++) L.push([sx * (4.5 + dx), y + 0.5, z + dz, (y > 0 && dz === 1 && dx === 0) ? '#7fb8e8' : cl]);
      for (let dz = -0.5; dz < 3.5; dz++) { L.push([sx * 5, h + 0.5, z + dz, '#b8463a', 3, 0.5, 1]); if (this.snowy) L.push([sx * 5, h + 0.85, z + dz, '#ffffff', 3.1, 0.2, 1]); } }
    if (!this.snowy) for (let z = -40; z <= 8; z += 3) L.push([0, -0.44, z, '#ffffff', 0.15, 0.02, 1.2]);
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

/* ---- H11. Ese día me quedé en mi casa, en mi cama, hablando con ella ---- */
SC.h11 = Object.create(SC.h10);
Object.assign(SC.h11, {
  build() { SC.h10.build.call(this); this.ph.visible = false; this.hp = giveHand(this.boy, phoneMesh(1.2)); this.hp.visible = true; },
  update(t) {
    const cam = SC.dream.update.call(this, t); this.cloud.visible = false; this.bubbles.forEach(([m]) => m.visible = false); this.ck = 0;
    if (this.boy.sleep) this.boy.sleep = false; this.boy.setSmile(true);
    this.boy.armR.visible = true; this.boy.armR.rotation.set(-0.9, 0, 0.5);
    return cam;
  },
  fg(t) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, W, 480);
    chatB('buenos díaaas', 40, 50, false, (t - 0.3) / 0.3, 30);
    chatB('hoy me quedé en mi casa', 680, 140, true, (t - 1.2) / 0.3, 30);
    chatB('aquí en mi cama jaja', 680, 230, true, (t - 2.0) / 0.3, 30);
    chatB('jajaja', 40, 320, false, (t - 3.0) / 0.3, 30);
    const [hx, hy] = this.headScreen; if (t > 3.4) pixHeart(ctx, hx - 20, hy - 70 + Math.sin(t * 3) * 6, 5);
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
  [66, 71.5, SC.h11, speed(66, 1), ['Ella me despertó…', 'ese día me quedé en casa,', 'en mi cama, hablando con ella']],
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


/* ======== Versión con su voz (?v=voz): escenas sincronizadas con la narración ======== */
const VVOZ = new URLSearchParams(location.search).get('v') === 'voz';
const SUB_FS = 44, SUB_MAXW = 650;
function buildCards(words) {
  ctx.save(); ctx.font = `800 ${SUB_FS}px ${FONT}`;
  const sp = ctx.measureText(' ').width * 1.35, cards = [];
  let card = null, line = [], lw = 0, nw = 0;
  const flushLine = () => { if (line.length) card.lines.push(line); line = []; lw = 0; };
  const flushCard = () => { if (!card) return; flushLine(); if (card.lines.length) cards.push(card); card = null; nw = 0; };
  words.forEach(([w, s, e], i) => {
    const prev = words[i - 1], gap = prev ? s - prev[2] : 0, endP = prev && /[.?!…]$/.test(prev[0]), comma = prev && /[,;:]$/.test(prev[0]);
    if (card && (gap > 0.85 || (endP && nw >= 2) || (comma && nw >= 7) || e - card.t0 > 6.5)) flushCard();
    if (!card) card = { t0: s, t1: e, lines: [] };
    const ww = ctx.measureText(w).width;
    if (line.length && lw + sp + ww > SUB_MAXW) { flushLine(); if (card.lines.length >= 2) { flushCard(); card = { t0: s, t1: e, lines: [] }; } }
    line.push({ w, t: s, e }); lw += (line.length > 1 ? sp : 0) + ww; card.t1 = e; nw++;
  });
  flushCard();
  cards.forEach((c, i) => { const n = cards[i + 1]; c.show = c.t0 - 0.15; c.hide = Math.min(c.t1 + 0.7, n ? n.t0 - 0.18 : c.t1 + 0.9); });
  ctx.restore(); return cards;
}
let CARDS = null, CARD_I = 0;
function drawSubs(t) {
  if (!window.VOZ) return; if (!CARDS) CARDS = buildCards(window.VOZ.words);
  if (CARD_I >= CARDS.length || CARDS[CARD_I].show > t) CARD_I = 0;
  while (CARD_I < CARDS.length - 1 && CARDS[CARD_I].hide < t) CARD_I++;
  const c = CARDS[CARD_I]; if (!c || t < c.show || t > c.hide) return;
  const a = clamp((t - c.show) / 0.15, 0, 1) * clamp((c.hide - t) / 0.18, 0, 1);
  const n = c.lines.length, lh = SUB_FS * 1.28, y0 = 1150 - (n - 1) * lh / 2;
  ctx.save();
  const g = ctx.createLinearGradient(0, 960, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.6)');
  ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(0, 960, W, H - 960);
  ctx.font = `800 ${SUB_FS}px ${FONT}`; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.textAlign = 'center';
  const sp = ctx.measureText(' ').width * 1.35;
  c.lines.forEach((ws, i) => {
    const widths = ws.map(o => ctx.measureText(o.w).width), tot = widths.reduce((p, q) => p + q, 0) + sp * (ws.length - 1);
    let x = W / 2 - tot / 2; const y = y0 + i * lh;
    ws.forEach((o, j) => {
      const sung = t >= o.t, k = clamp((t - o.t) / 0.15, 0, 1), pop = sung ? 1 + 0.07 * Math.sin(Math.min(1, (t - o.t) / 0.25) * Math.PI) : 1;
      ctx.save(); ctx.translate(x + widths[j] / 2, y); ctx.scale(pop, pop); ctx.globalAlpha = a * (0.5 + 0.5 * k);
      ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(40,0,30,0.85)'; ctx.strokeText(o.w, 0, 0);
      ctx.fillStyle = sung ? '#ffffff' : '#f0dce6'; if (sung) { ctx.shadowColor = '#ff4fa8'; ctx.shadowBlur = 20 * k; }
      ctx.fillText(o.w, 0, 0); ctx.restore(); x += widths[j] + sp;
    });
  });
  ctx.restore();
}
// un tramo del guion con su voz: los tiempos de los eventos se escriben en segundos de la narración
// y se pasan a tiempo local de la escena (las claves que empiezan con "_" no son tiempos)
// mezcla de colores que acepta '#rrggbb' o 'rgb(r,g,b)'
function mixc(a, b, k) { const p = h => h[0] === '#' ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) : h.match(/\d+/g).map(Number); const A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], clamp(k, 0, 1)))).join(',')})`; }
const VPAIR = new Set(['talk', 'says', 'angry']);   // tuplas [inicio, fin, ...]
function VS(t0, t1, sc, ev = {}, base = t0) {
  const cv = (v, k) => typeof v === 'number' ? v - base : Array.isArray(v) ? v.map(x => Array.isArray(x) ? (VPAIR.has(k) ? [x[0] - base, x[1] - base, ...x.slice(2)] : [x[0] - base, ...x.slice(1)]) : (typeof x === 'number' ? x - base : x)) : v;
  const E = {}; for (const k in ev) E[k] = k[0] === '_' ? ev[k] : cv(ev[k], k);
  return [t0, t1, sc, t => t - base, null, 0, E];
}
const win = (t, a, b, fi = 0.3, fo = 0.3) => clamp((t - a) / fi, 0, 1) * (b == null ? 1 : clamp(1 - (t - b) / fo, 0, 1));
const popK = (t, a, d = 0.45) => Math.max(0.001, easeOutBack((t - a) / d));
function bigText(txt, x, y, size, a, fill = '#ffffff', stroke = 'rgba(40,0,30,0.85)', rot = 0) {
  if (a <= 0) return; ctx.save(); ctx.translate(x, y); ctx.rotate(rot); const k = easeOutBack(clamp(a, 0, 1)); ctx.scale(k, k); ctx.globalAlpha = clamp(a * 1.5, 0, 1);
  ctx.font = `900 ${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(6, size * 0.2); ctx.strokeStyle = stroke; ctx.strokeText(txt, 0, 0); ctx.fillStyle = fill; ctx.fillText(txt, 0, 0); ctx.restore();
}
function pill(txt, x, y, a, bg = '#ff5fa2', fs = 36) {
  if (a <= 0) return; ctx.save(); ctx.translate(x, y); const k = easeOutBack(clamp(a, 0, 1)); ctx.scale(k, k); ctx.globalAlpha = clamp(a * 1.5, 0, 1);
  ctx.font = `900 ${fs}px ${FONT}`; const w = ctx.measureText(txt).width + fs * 1.1, h = fs * 1.6;
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.roundRect(-w / 2 + 5, -h / 2 + 7, w, h, h / 2); ctx.fill();
  ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, h / 2); ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, 0, 2); ctx.restore();
}
function calCard(x, y, month, day, k, s = 0.8) {
  if (k <= 0.01) return; ctx.save(); ctx.translate(x, y); ctx.scale(k * s, k * s);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-142, -47, 300, 110); ctx.fillStyle = '#ffffff'; ctx.fillRect(-150, -55, 300, 110); ctx.fillStyle = '#e8202e'; ctx.fillRect(-150, -55, 300, 34);
  ctx.fillStyle = '#fff'; ctx.font = `800 22px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(month, 0, -38); ctx.fillStyle = '#222'; ctx.font = `900 46px ${FONT}`; ctx.fillText(day, 0, 20); ctx.restore();
}
function clock2D(x, y, r, a1, a2, k, label) {
  if (k <= 0.01) return; ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#333'; ctx.lineWidth = r * 0.125; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.stroke(); ctx.lineCap = 'round';
  ctx.lineWidth = r * 0.11; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(a1) * r * 0.75, -Math.cos(a1) * r * 0.75); ctx.stroke();
  ctx.lineWidth = r * 0.15; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(a2) * r * 0.5, -Math.cos(a2) * r * 0.5); ctx.stroke();
  if (label) { ctx.font = `900 34px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(40,0,30,0.8)'; ctx.strokeText(label, 0, r + 50); ctx.fillText(label, 0, r + 50); }
  ctx.restore();
}
// globo de pensamiento (nubecita con bolitas)
function thinkB(txt, sx, sy, a, fs = 32) {
  if (a <= 0) return; ctx.save(); ctx.font = `800 ${fs}px ${FONT}`; const tw = ctx.measureText(txt).width, pw = tw + 60, ph = fs + 44, bx = clamp(sx - pw / 2, 20, W - 20 - pw), by = sy - 80 - ph, k = easeOutBack(clamp(a, 0, 1));
  ctx.translate(sx, sy); ctx.scale(k, k); ctx.translate(-sx, -sy); ctx.globalAlpha = clamp(a * 2, 0, 1); ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#2a1a30'; ctx.lineWidth = 4;
  [[sx, sy - 14, 8], [sx + 10, sy - 42, 13]].forEach(([x, y, r]) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke(); });
  ctx.beginPath(); ctx.roundRect(bx, by, pw, ph, ph / 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#2a1a30'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, bx + pw / 2, by + ph / 2 + 2); ctx.restore();
}
// conversación que se va acumulando y subiendo: msgs = [[t, mía?, texto], ...]  (texto '#oveja' = sticker)
const SHEEP = ['..WWWWW..', '.WWWWWWW.', 'PWWWWWWWP', 'PWBWWWBWP', '.WWWKWWW.', '.WWWWWWW.', '..W...W..'];
function stickerB(x, y, mine, a) {
  if (a <= 0) return; const k = easeOutBack(clamp(a, 0, 1)), pw = 150, ph = 136, bx = mine ? x - pw : x; ctx.save(); ctx.translate(bx + pw / 2, y + ph / 2); ctx.scale(k, k); ctx.translate(-(bx + pw / 2), -(y + ph / 2)); ctx.globalAlpha = clamp(a * 2, 0, 1);
  ctx.fillStyle = mine ? '#6cab3c' : '#262626'; ctx.beginPath(); ctx.roundRect(bx, y, pw, ph, 28); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(bx + 14, y + 12, pw - 28, ph - 24, 18); ctx.fill();
  pix(ctx, bx + pw / 2 - 4.5 * 11, y + ph / 2 - 3.5 * 11, 11, SHEEP, { W: '#e3e3ea', P: '#ffb3c6', B: '#111111', K: '#ff8fa8' }); ctx.restore();
}
function chatH(txt, fs = 30) { if (txt[0] === '#') return 136; ctx.save(); ctx.font = `600 ${fs}px ${FONT}`; const words = txt.split(' '), lines = []; let cur = ''; words.forEach(w => { const tt = cur ? cur + ' ' + w : w; if (ctx.measureText(tt).width > 430 && cur) { lines.push(cur); cur = w; } else cur = tt; }); lines.push(cur); ctx.restore(); return lines.length * fs * 1.25 + 30; }
function chatFeed(msgs, t, y0 = 60, maxH = 430, fs = 30, shade = true) {
  const vis = msgs.filter(m => t >= m[0] - 0.02); if (!vis.length) return;
  const hs = vis.map(m => chatH(m[2], fs) + 14), grow = vis.map(m => ease((t - m[0]) / 0.3));
  const tot = hs.reduce((s, h, i) => s + h * grow[i], 0), off = Math.max(0, tot - maxH);
  if (shade) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, W, y0 + Math.min(tot, maxH) + 16); }
  ctx.save(); ctx.beginPath(); ctx.rect(0, y0 - 12, W, maxH + 40); ctx.clip();
  let y = y0 - off; vis.forEach((m, i) => { const a = (t - m[0]) / 0.3, x = m[1] ? W - 30 : 30; if (m[2][0] === '#') stickerB(x, y, !!m[1], a); else chatB(m[2], x, y, !!m[1], a, fs); y += hs[i] * grow[i]; });
  ctx.restore();
}
// cielo para ventanas
function skyTex(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d');
  if (kind === 'night') { x.fillStyle = '#0d1338'; x.fillRect(0, 0, 32, 32); x.fillStyle = '#fff'; const r = rng(41); for (let i = 0; i < 14; i++) x.fillRect(Math.floor(r() * 32), Math.floor(r() * 32), 1, 1); x.fillStyle = '#eef2ff'; x.fillRect(17, 5, 9, 9); x.fillStyle = '#c9d2f0'; x.fillRect(19, 7, 2, 2); }
  else if (kind === 'dawn') { const g = x.createLinearGradient(0, 0, 0, 32); g.addColorStop(0, '#7fb8ff'); g.addColorStop(0.6, '#ffc9a0'); g.addColorStop(1, '#ff9e7a'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); x.fillStyle = '#fff2b0'; x.fillRect(12, 18, 9, 9); x.fillStyle = '#fff'; x.fillRect(2, 6, 9, 2); x.fillRect(20, 9, 8, 2); }
  else { x.fillStyle = '#7fc4ff'; x.fillRect(0, 0, 32, 32); x.fillStyle = '#ffffff'; x.fillRect(3, 9, 10, 3); x.fillRect(5, 7, 5, 2); x.fillRect(17, 18, 11, 3); x.fillStyle = '#ffe680'; x.fillRect(22, 3, 6, 6); }
  return ctex(c);
}
// cuarto de bloques: piso de tablones, pared de madera con ventana
function roomSet(s, sky = 'day') {
  const fl = [], wl = []; for (let x = -6; x <= 6; x++) for (let z = -3; z <= 4; z++) fl.push([x, -0.5, z]);
  for (let x = -6; x <= 6; x++) for (let y = 0; y <= 7; y++) if (!(x >= 1 && x <= 2 && y >= 2 && y <= 3)) wl.push([x, y + 0.5, -3]);
  s.add(blocks(fl, 'plank')); s.add(blocks(wl, 'wood'));
  const w = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: skyTex(sky) })); w.position.set(1.5, 3, -3.45); s.add(w); return w;
}
// lentes para los viejitos
function glasses(ch) {
  const L = [], k = '#26262a'; for (const cx of [-2, 2]) L.push([cx, 4.75, 4.35, k, 3.2, 0.45, 0.3], [cx, 2.25, 4.35, k, 3.2, 0.45, 0.3], [cx - 1.5, 3.5, 4.35, k, 0.45, 2.9, 0.3], [cx + 1.5, 3.5, 4.35, k, 0.45, 2.9, 0.3]);
  L.push([0, 4.1, 4.35, k, 1.0, 0.4, 0.3], [-4.25, 4.1, 2.2, k, 0.35, 0.4, 4.3], [4.25, 4.1, 2.2, k, 0.35, 0.4, 4.3]);
  const m = colorBlocks(L, P, { roughness: 0.3 }); ch.head.add(m); return m;
}
const BOY_OLD = { ...BOY, isBoy: true, pal: { ...BOY.pal, H: '#d4d4d8', d: '#8c8c90', K: '#7a5c48', G: '#6a4c38', B: '#d8c8a8', O: '#efe0c0', P: '#5a5a62', p: '#4c4c54' } };
const GIRL_OLD = { ...GIRL, pal: { ...GIRL.pal, Y: '#e8e8ee', y: '#cacad2', b: '#9a9aa0', W: '#c0688a', w: '#a8587a', J: '#5a4a6a', j: '#4a3a5a' } };
const BOY_SUIT = { ...BOY, isBoy: true, torso: ['KKSSSSKK', 'KKWRRWKK', 'KKKWWKKK', 'KKKWWKKK', 'KKKWWKKK', 'KKKWWKKK', 'KKKWWKKK', 'KKKKKKKK', 'KKKKKKKK', 'KKKKKKKK', 'KKKKKKKK', 'KKKKKKKK'],
  arm: ['KKKK', 'KKKK', 'KKKK', 'KKKK', 'KKKK', 'KKKK', 'KKKK', 'KKKK', 'KKKK', 'WWWW', 'SSSS', 'ssss'], pal: { ...BOY.pal, K: '#1f1f27', R: '#b0102a', P: '#1f1f27', p: '#1a1a22', X: '#111111' } };
const GIRL_BRIDE = { ...GIRL, pal: { ...GIRL.pal, W: '#ffffff', w: '#eeecf4', J: '#ffffff', j: '#f0eef6', X: '#ffffff' } };
const GIRL_GI = { ...GIRL, torso: GIRL.torso.map((r, i) => i === 8 ? 'NNNNNNNN' : r), pal: { ...GIRL.pal, W: '#ffffff', w: '#e6e6ee', J: '#ffffff', j: '#ececf2', X: '#f3cdb8', N: '#7a3fa0' } };
function heartVox(size, emi = 0.25) { const HL = []; HEART.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') for (let z = 0; z < 2; z++) HL.push([i - 3, 2.5 - j, z - 0.5, (i === 1 && j === 1) ? '#ffb3c0' : '#e8202e']); }));
  return colorBlocks(HL, size, { roughness: 0.2, clearcoat: 1, emissive: '#ff1030', emissiveIntensity: emi }); }
function heartRain(t, t0, n = 10, seed = 3, x0 = 0, x1 = W, y0 = 900, rise = 260, dur = 1.8) {
  if (t < t0) return; const r = rng(seed); for (let i = 0; i < n; i++) { const d = (t - t0 - r() * dur); if (d < 0) { r(); r(); continue; } const dd = d % dur, x = lerp(x0, x1, r()), sz = 3 + Math.floor(r() * 3); ctx.globalAlpha = Math.max(0, 1 - dd / dur); pixHeart(ctx, x, y0 - dd * rise, sz, i % 2 ? '#ff8fbf' : '#ff3b6b'); } ctx.globalAlpha = 1;
}
function sparkles(t, cx, cy, rx, ry, n = 10, seed = 7, cols = ['#ffe08a', '#ffffff', '#ffc2f0']) { const r = rng(seed); for (let i = 0; i < n; i++) { const an = r() * 6.28, p = r() * 6; ctx.globalAlpha = Math.max(0, Math.sin(t * 3 + p)); sparkle(ctx, cx + Math.cos(an) * rx * (0.4 + r() * 0.6), cy + Math.sin(an) * ry * (0.4 + r() * 0.6), 10 + r() * 6, cols[i % cols.length]); } ctx.globalAlpha = 1; }
function vignette(a, col = '255,190,150') { if (a <= 0) return; const g = ctx.createRadialGradient(W / 2, H / 2 - 100, 200, W / 2, H / 2 - 100, 760); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},${0.55 * a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
function grayCloud(x, y, a, t) { if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#4a4f5f'; [[-70, 0, 90], [0, -24, 110], [70, 0, 90]].forEach(([dx, dy, w]) => ctx.fillRect(x + dx - w / 2, y + dy, w, 56)); ctx.fillStyle = '#9fb4d8'; const r = rng(2); for (let i = 0; i < 12; i++) ctx.fillRect(x - 110 + r() * 220, y + 60 + ((t * 300 + r() * 200) % 200), 4, 14); ctx.restore(); }
function angerMark(x, y, s, a) { if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(s, s); ctx.strokeStyle = '#e8202e'; ctx.lineWidth = 6; ctx.lineCap = 'round'; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => { ctx.beginPath(); ctx.moveTo(sx * 6, sy * 18); ctx.quadraticCurveTo(sx * 6, sy * 6, sx * 18, sy * 6); ctx.stroke(); }); ctx.restore(); }
// íconos de pixel
const ICONS = {
  plane: [['....W....', '....W....', '...WWW...', 'WWWWWWWWW', '...WWW...', '....W....', '...WWW...'], { W: '#ffffff' }],
  house: [['....R....', '...RRR...', '..RRRRR..', '.RRRRRRR.', '..WWWWW..', '..WHWDW..', '..WWWDW..'], { R: '#d94b4b', W: '#f6e7c8', H: '#ff5f8a', D: '#8b5a34' }],
  star: [['....Y....', '...YYY...', 'YYYYYYYYY', '.YYYYYYY.', '..YYYYY..', '.YYY.YYY.', '.YY...YY.'], { Y: '#ffd23f' }],
  gift: [['.R...R.', '..RRR..', 'PPPRPPP', 'PPPRPPP', 'PPPRPPP', 'PPPRPPP'], { R: '#ffd23f', P: '#ff5f8a' }],
  letter: [['WWWWWWW', 'WRWWWRW', 'WWRWRWW', 'WWWRWWW', 'WWWWWWW'], { W: '#fff7e8', R: '#e8202e' }],
  trophy: [['YYYYYYY', 'YYYYYYY', '.YYYYY.', '..YYY..', '...Y...', '..YYY..', '.YYYYY.'], { Y: '#ffd23f' }],
  moon: [['..YYY.', '.YY...', 'YY....', 'YY....', 'YY....', '.YY...', '..YYY.'], { Y: '#ffe08a' }],
  bell: [['...Y...', '..YYY..', '.YYYYY.', '.YYYYY.', 'YYYYYYY', '...O...'], { Y: '#ffd23f', O: '#c8902a' }],
  diploma: [['WWWWWWW', 'WKKKKKW', 'WWWWWWW', 'WKKKKWW', 'WWWWWRW', 'WWWWRRR'], { W: '#fff7e8', K: '#9a8a70', R: '#e8202e' }],
};
function icon(name, x, y, s, a = 1) { if (a <= 0) return; const [rows, pal] = ICONS[name]; ctx.save(); ctx.globalAlpha = clamp(a, 0, 1); const k = easeOutBack(clamp(a, 0, 1)); pix(ctx, x - rows[0].length * s * k / 2, y - rows.length * s * k / 2, Math.max(1, s * k), rows, pal); ctx.restore(); }

/* ---- escenas de la historia con los tiempos de su voz ---- */
// V0. La banca con Bebé
SC.v0 = Object.create(SC.h0);
Object.assign(SC.v0, {
  update(t) {
    const E = this.E, bearTalk = t > E.bear[0] && t < E.bear[1], boyTalk = t > E.boy[0] && t < E.boy[1], think = t > E.think;
    this.boy.pose({ headY: think ? 0.15 : 0.45, headX: think ? -0.2 : 0.15 + (boyTalk ? Math.sin(t * 16) * 0.05 : 0), smile: true, armR: think ? 0.3 : 0.25, armRx: think ? -2.2 : -0.5 }); sitChar(this.boy);
    this.bear.head.rotation.set(-0.1 + (bearTalk ? Math.sin(t * 15) * 0.1 : 0), -0.5, bearTalk ? Math.sin(t * 7) * 0.06 : 0);
    this.bear.G.position.y = 0.54 + (bearTalk ? Math.abs(Math.sin(t * 10)) * 0.03 : 0);
    const a = Math.sin(t * 0.3) * 0.1, z = lerp(7.8, 6.3, ease(t / 9)); this.c.position.set(Math.sin(a) * 3, 1.75, z); this.c.lookAt(0.0, 1.05, 0);
    this.bS = toScreen(V(0.45, 1.3, 0), this.c); this.dS = toScreen(V(-0.4, 1.85, 0), this.c); bloom.strength = 0.2; return this.c;
  },
  fg(t) {
    const E = this.E; nameTag('Bebé', this.bS[0], this.bS[1] + 160, ease((t - 0.3) / 0.4));
    if (t > E.think) { const [x, y] = this.dS; for (let i = 0; i < 3; i++) { ctx.globalAlpha = clamp((t - E.think) * 3 - i * 0.4, 0, 1) * (0.6 + 0.4 * Math.sin(t * 6 - i)); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 30 + i * 24, y - 70 - Math.abs(Math.sin(t * 5 - i)) * 10, 12, 12); } ctx.globalAlpha = 1; }
  },
});

// V1. Le mandé seguimiento, me aceptó… y no sabía qué responderle
SC.v1 = Object.create(SC.h1);
Object.assign(SC.v1, {
  screen(t) {
    const E = this.E, x = this.scv.getContext('2d'), w = 260, h = 480; x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#111'; x.font = `800 24px ${FONT}`; x.textAlign = 'left'; x.fillText('Instagram', 16, 40); x.fillStyle = '#eee'; x.fillRect(0, 58, w, 2);
    const av = (cx, cy, r) => { const g = x.createLinearGradient(cx - r, cy + r, cx + r, cy - r); g.addColorStop(0, '#feda75'); g.addColorStop(0.5, '#d62976'); g.addColorStop(1, '#4f5bd5'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.fillStyle = '#ffd6e6'; x.beginPath(); x.arc(cx, cy, r - 4, 0, 7); x.fill(); };
    const acc = t > E.acc; av(40, 110, 26); x.fillStyle = '#111'; x.font = `700 18px ${FONT}`; x.fillText(acc ? 'Aceptó tu solicitud' : 'Solicitud enviada', 76, 104);
    x.fillStyle = '#777'; x.font = `500 15px ${FONT}`; x.fillText(acc ? '¡ya se siguen!' : 'esperando…', 76, 126);
    if (acc) { x.fillStyle = '#4caf50'; x.beginPath(); x.arc(230, 110, 14, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.moveTo(223, 110); x.lineTo(229, 116); x.lineTo(238, 104); x.stroke(); }
    if (t > E.sent) { x.fillStyle = '#6cab3c'; x.beginPath(); x.roundRect(60, 170, 186, 150, 20); x.fill(); x.fillStyle = '#fff'; x.font = `600 15px ${FONT}`; ['Holaaa, una disculpa', 'por no mandar mensaje', 'o algo. Estoy en', 'semana de exámenes…'].forEach((l, i) => x.fillText(l, 72, 196 + i * 22)); x.fillStyle = '#888'; x.font = `500 13px ${FONT}`; x.fillText('Enviado', 196, 340); }
    if (t > E.think) { x.fillStyle = '#f2f2f2'; x.beginPath(); x.roundRect(14, 410, w - 28, 46, 23); x.fill(); x.fillStyle = '#999'; x.font = `500 17px ${FONT}`;
      const dr = t > E.sent ? '' : t > E.write ? 'Holaaa, una disculpa po'.slice(0, Math.floor((t - E.write) * 12) % 24) : ['h', 'ho', 'hol', 'hola', 'hol', 'ho', 'h', '', 'mmm', ''][Math.floor((t - E.think) * 4) % 10]; x.fillText(dr ? dr + '|' : 'Mensaje…', 30, 440); }
    this.stex.needsUpdate = true;
  },
  update(t) {
    const E = this.E; this.screen(t); const think = t > E.think && t < E.sent;
    this.boy.pose({ armR: think ? 2.7 : 0.1, armRx: think ? -0.4 : 0, headX: think ? 0.12 : -0.05, headY: Math.sin(t * 2) * (think ? 0.25 : 0.05), smile: !think });
    this.PH.position.y = 0.5 + (t > E.acc && t < E.acc + 0.4 ? Math.sin((t - E.acc) * 40) * 0.03 : 0);
    const a = Math.sin(t * 0.3) * 0.15; this.c.position.set(Math.sin(a) * 6, 2.3, 10.2); this.c.lookAt(-0.05, 1.35, 0.6);
    this.headScreen = toScreen(V(-0.95, 2.7, 1.4), this.c); bloom.strength = 0.15; return this.c;
  },
  fg(t) {
    const E = this.E, [hx, hy] = this.headScreen;
    if (t > E.think && t < E.sent) { const k = easeOutBack((t - E.think) / 0.4); pix(ctx, hx - 15 * k, hy - 70 + Math.sin(t * 5) * 6, 7 * k, ['.QQQ.', 'Q...Q', '...Q.', '..Q..', '.....', '..Q..'], { Q: '#ffffff' }); }
    const ck = popK(t, E.clock) * (1 - ease((t - E.clockOut) / 0.35)); if (t > E.clock) clock2D(170, 200, 80, (t - E.clock) * 30, (t - E.clock) * 3, ck, 'horas después…');
  },
});

// V2. El mensaje (se escribe mientras lo lee), la respuesta y el 1 de diciembre
const MSG1 = 'Holaaa, una disculpa por no mandar mensaje o algo. Estoy en semana de exámenes y ando haciendo una presentación. ¿Qué tal estás?';
SC.v2 = Object.create(SC.h2);
Object.assign(SC.v2, {
  update(t) {
    const E = this.E, typ = t < E.msgW[E.msgW.length - 1] + 0.3, worry = t > E.serio && t < E.reply;
    this.boy.pose({ armLx: -1.25 + (typ ? Math.sin(t * 22) * 0.08 : 0), armRx: -1.25 + (typ ? Math.cos(t * 22) * 0.08 : 0), headX: 0.25, headY: worry ? Math.sin(t * 2.5) * 0.25 : 0, smile: t > E.reply + 0.4 });
    this.boy.legL.rotation.x = this.boy.legR.rotation.x = -Math.PI / 2; this.boy.G.position.y = -0.05;
    const a = Math.sin(t * 0.25) * 0.1; this.c.position.set(2.6 + a, 2.5, 4.6); this.c.lookAt(-0.1, 1.15, 0.3);
    this.hS = toScreen(V(0.1, 2.3, 1.15), this.c); bloom.strength = 0.2; return this.c;
  },
  fg(t) {
    const E = this.E, out = 1 - ease((t - E.cap + 0.5) / 0.5);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, W, 660);
    const n = E.msgW.filter(w => t >= w - 0.05).length;
    if (n > 0 && out > 0) chatB(MSG1.split(' ').slice(0, n).join(' '), 680, 70, true, Math.min((t - E.msgW[0] + 0.12) / 0.35, out));
    thinkB('¿muy serio…?', this.hS[0], this.hS[1], win(t, E.serio, E.serio2));
    const ba = win(t, E.borrar, E.noBorrar + 0.8, 0.3, 0.3);
    if (ba > 0) { pill('Borrar', 150, 330, ba, '#e8202e', 30); const hx = 150 + 30 + Math.sin(t * 7) * 14 * (t < E.noBorrar ? 1 : 0) + (t > E.noBorrar ? (t - E.noBorrar) * 160 : 0), hy = 360 + Math.cos(t * 5) * 6;
      ctx.globalAlpha = ba; pix(ctx, hx, hy, 6, ['..W...', '..W...', '..WWW.', 'WWWWWW', 'WWWWWW', '.WWWW.'], { W: '#ffffff' }); ctx.globalAlpha = 1;
      if (t > E.noBorrar) { const k = popK(t, E.noBorrar, 0.3); ctx.save(); ctx.globalAlpha = ba; ctx.translate(150, 330); ctx.scale(k, k); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-60, -34); ctx.lineTo(60, 34); ctx.moveTo(60, -34); ctx.lineTo(-60, 34); ctx.stroke(); ctx.restore(); } }
    if (t > E.impre && t < E.reply && out > 0) sparkles(t, 460, 170, 260, 130, 12, 21);
    if (t > E.dots && t < E.reply) { ctx.fillStyle = '#262626'; ctx.beginPath(); ctx.roundRect(40, 395, 120, 60, 28); ctx.fill(); for (let i = 0; i < 3; i++) { ctx.fillStyle = '#bbbbbb'; ctx.beginPath(); ctx.arc(72 + i * 28, 425 - Math.abs(Math.sin(t * 6 - i * 0.7)) * 8, 7, 0, 7); ctx.fill(); } }
    if (out > 0) chatB('Jshaskja tranquii no debes de dar explicaciones', 40, 395, false, Math.min((t - E.reply) / 0.35, out));
    if (t > E.primer) heartRain(t, E.primer, 8, 4, 380, 640, 640, 200);
    if (t > E.cal) { calCard(560, 700, 'DICIEMBRE', '1', popK(t, E.cal), 0.75); pixHeart(ctx, 650, 630 + Math.sin(t * 4) * 5, 5); }
    if (t > E.cap) { const k = win(t, E.cap, null, 0.5); bigText('Capítulo 1', W / 2, 260, 76, k, '#ffe08a'); pill('el inicio de una gran historia', W / 2, 370, (t - E.cap - 0.6) / 0.4, '#ff5fa2', 28); sparkles(t, W / 2, 300, 300, 110, 12, 5); }
  },
});

// V3a. Me fui a México: pensé que todo iba a acabar… pero fuimos inseparables
function faceCall(x, y, ch, t, a, laugh) {
  if (a <= 0) return; ctx.save(); ctx.globalAlpha = clamp(a, 0, 1); const k = easeOutBack(clamp(a, 0, 1)); ctx.translate(x, y); ctx.scale(k, k);
  ctx.fillStyle = '#1b1b22'; ctx.beginPath(); ctx.roundRect(-62, -92, 124, 184, 18); ctx.fill(); ctx.fillStyle = laugh ? '#ffe3f0' : '#dff1ff'; ctx.fillRect(-52, -78, 104, 156);
  pix(ctx, -40, -50 + (laugh ? Math.abs(Math.sin(t * 9)) * -6 : 0), 10, laugh ? ch.headSmile : ch.head, ch.pal);
  ctx.fillStyle = '#3ccf5a'; ctx.beginPath(); ctx.arc(0, 62, 9, 0, 7); ctx.fill(); ctx.restore();
}
SC.v3a = Object.create(SC.h3);
Object.assign(SC.v3a, {
  update(t) {
    const E = this.E, nk = ease((t - E.night) / 2.5), dim = win(t, E.sad[0], E.sad[1], 0.8, 0.8); this.nk = nk;
    this.hemi.intensity = (0.9 - nk * 0.4) * (1 - dim * 0.35); this.sunL.intensity = (2.4 - nk * 1.6) * (1 - dim * 0.45); this.sunL.color.set(mix('#fff1d6', '#9fb4ff', nk));
    this.girl.G.position.set(-1.55, 0.25, 0); this.girl.G.rotation.y = 0.25;
    const fly = clamp((t - E.fly[0]) / (E.fly[1] - E.fly[0]), 0, 1), gone = t > E.fly[0] && t < E.fly[1];
    this.boy.G.visible = !gone; this.plane.visible = gone;
    if (t <= E.fly[0]) { this.boy.G.position.set(-0.95, 0.25, 0.3); this.boy.G.rotation.y = -0.3; } else { this.boy.G.position.set(1.6, 0.25, 0); this.boy.G.rotation.y = -0.25; }
    const e = ease(fly); this.plane.position.set(lerp(-1.2, 1.6, e), 0.8 + Math.sin(e * Math.PI) * 2.6, 0.2); this.plane.rotation.set(0, 0, -Math.cos(e * Math.PI) * 0.4);
    const chat = t > E.chat, sad = dim > 0.5, alone = ease((t - E.alone) / 1.2); this.pg.visible = this.pb.visible = chat;
    const wave = t > E.fly[0] && t < E.fly[0] + 1.4;
    this.girl.pose({ armR: wave ? 2.6 + Math.sin(t * 12) * 0.3 : 0, armRx: chat ? -1.3 : 0, headX: sad ? 0.3 : chat ? 0.15 + alone * 0.2 : 0, smile: !sad && alone < 0.5 });
    this.boy.pose({ armR: t < E.fly[0] ? 0.3 : 0, armRx: chat ? -1.3 : 0, headX: sad ? 0.3 : chat ? 0.15 : 0, smile: !sad });
    const cx = lerp(0, -1.1, alone), cz = lerp(12.5, 8.8, alone); this.c.position.set(cx, 2.0, cz); this.c.lookAt(cx * 0.9, 1.3, 0);
    this.gS = toScreen(V(-1.55, 1.8, 0), this.c); this.bS = toScreen(V(1.6, 1.8, 0), this.c);
    this.lS = toScreen(V(-1.75, -0.55, 1.2), this.c); this.rS = toScreen(V(1.75, -0.55, 1.2), this.c);
    bloom.strength = 0.25; return this.c;
  },
  bg(t) { const E = this.E, nk = ease((t - E.night) / 2.5), dim = win(t, E.sad[0], E.sad[1], 0.8, 0.8); const g = ctx.createLinearGradient(0, 0, 0, 800);
    g.addColorStop(0, mixc(mixc('#59b8ff', '#7a8494', dim), '#0a1640', nk)); g.addColorStop(1, mixc(mixc('#d8f0ff', '#b8bcc6', dim), '#2d4f93', nk)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (nk > 0) { const r = rng(9); ctx.fillStyle = '#fff'; for (let i = 0; i < 60; i++) { ctx.globalAlpha = nk * (0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + i))); ctx.fillRect(Math.floor(r() * W), Math.floor(r() * 600), 3, 3); } ctx.globalAlpha = nk; ctx.fillStyle = '#eef2ff'; ctx.fillRect(320, 110, 80, 80); ctx.globalAlpha = 1; } },
  fg(t) {
    const E = this.E; nameTag('Suiza', this.lS[0], this.lS[1]); nameTag('México', this.rS[0], this.rS[1]);
    const sad = win(t, E.sad[0], E.sad[1], 0.5, 0.5);
    if (sad > 0) { grayCloud(this.gS[0], this.gS[1] - 260, sad, t); grayCloud(this.bS[0], this.bS[1] - 260, sad, t + 1);
      ctx.save(); ctx.globalAlpha = sad; ctx.fillStyle = '#9aa3b5'; ctx.beginPath(); ctx.roundRect(W / 2 - 80, 250, 160, 64, 30); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.font = `900 40px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('…', W / 2, 296); ctx.restore(); }
    if (t > E.hearts) { const [x1, y1] = this.gS, [x2, y2] = this.bS; for (let i = 0; i < 9; i++) { const u = ((t - E.hearts) * 0.45 + i / 9) % 1, dir = i % 2, uu = dir ? 1 - u : u;
      const x = lerp(x1, x2, uu), y = lerp(y1, y2, uu) - Math.sin(uu * Math.PI) * 260; ctx.globalAlpha = Math.min(1, (t - E.hearts) * 2) * Math.sin(u * Math.PI) * (1 - ease((t - E.alone) / 0.6) * 0.7); pixHeart(ctx, x - 14, y - 12, 4, dir ? '#ff8fbf' : '#ff3b6b'); } ctx.globalAlpha = 1; }
    const vc = win(t, E.vcall[0], E.vcall[1], 0.4, 0.4); faceCall(this.gS[0], this.gS[1] - 300, BOY, t, vc, true); faceCall(this.bS[0], this.bS[1] - 300, GIRL, t, vc, true);
    if (vc > 0) bigText('videollamada', W / 2, 230, 40, vc, '#ffffff', '#1f3f8a');
    chatFeed(E.msgs, t, 60, 300, 28, false);
    pill('♥ parejita ♥', W / 2, 330, win(t, E.couple, E.alone - 0.3), '#ff5fa2', 34);
    if (t > E.alone) { const [x, y] = this.gS; for (let i = 0; i < 2; i++) { const d = ((t - E.alone - 0.6) * 0.8 + i * 0.5) % 1; if (t - E.alone > 0.6) { ctx.globalAlpha = 1 - d; ctx.fillStyle = '#7fd0ff'; ctx.fillRect(x - 14 + i * 22, y + 50 + d * 50, 7, 12); } } ctx.globalAlpha = 1;
      const u = clamp((t - E.alone - 1.4) / 1.6, 0, 1); if (u > 0 && u < 1) { const [bx, by] = toScreen(V(1.6, 1.8, 0), this.c); pixHeart(ctx, lerp(bx, x, u) - 21, lerp(by, y, u) - Math.sin(u * Math.PI) * 200 - 40, 6); } if (u >= 1) pixHeart(ctx, x - 21, y - 60 + Math.sin(t * 3) * 6, 6); }
  },
});

// V3b. "Te amo" solo en persona, "te quiero", las videollamadas… y el regreso a Suiza
SC.v3b = Object.create(SC.h3);
Object.assign(SC.v3b, {
  update(t) {
    const E = this.E, day = ease((t - E.back) / 2.5), nk = 1 - day;
    this.hemi.intensity = 0.9 - nk * 0.4; this.sunL.intensity = 2.4 - nk * 1.6; this.sunL.color.set(mix('#fff1d6', '#9fb4ff', nk));
    this.girl.G.position.set(-1.55, 0.25, 0); this.girl.G.rotation.y = 0.25;
    const fly = clamp((t - E.fly[0]) / (E.fly[1] - E.fly[0]), 0, 1), gone = t > E.fly[0] && t < E.fly[1], home = t >= E.fly[1];
    this.boy.G.visible = !gone; this.plane.visible = gone;
    if (home) { this.boy.G.position.set(-0.95, 0.25, 0.3); this.boy.G.rotation.y = -0.3; } else { this.boy.G.position.set(1.6, 0.25, 0); this.boy.G.rotation.y = -0.25; }
    const e = ease(fly); this.plane.position.set(lerp(1.6, -1.0, e), 0.8 + Math.sin(e * Math.PI) * 2.6, 0.2); this.plane.rotation.set(0, Math.PI, -Math.cos(e * Math.PI) * 0.4);
    const chat = t < E.back; this.pg.visible = this.pb.visible = chat;
    const ang = E.angry.some(([a, b]) => t > a && t < b), laugh = t > E.laugh[0] && t < E.laugh[1];
    this.girl.pose({ armRx: chat ? -1.3 : 0, armR: home ? 2.5 + Math.sin(t * 10) * 0.3 : 0, headX: chat ? 0.15 : 0, headY: ang ? Math.sin(t * 22) * 0.18 : 0, smile: !ang, bob: laugh ? Math.abs(Math.sin(t * 9)) * 0.06 : 0, baseY: 0.25 });
    this.boy.pose({ armRx: chat ? -1.3 : 0, headX: chat ? 0.15 : 0, smile: true, bob: laugh ? Math.abs(Math.sin(t * 9 + 1)) * 0.06 : 0, baseY: 0.25 });
    this.c.position.set(0, 2.0, 12.5); this.c.lookAt(0, 1.3, 0);
    this.gS = toScreen(V(-1.55, 1.8, 0), this.c); this.bS = toScreen(V(1.6, 1.8, 0), this.c); this.plS = toScreen(this.plane.position, this.c);
    this.lS = toScreen(V(-1.75, -0.55, 1.2), this.c); this.rS = toScreen(V(1.75, -0.55, 1.2), this.c);
    bloom.strength = 0.25; return this.c;
  },
  bg(t) { const E = this.E, nk = 1 - ease((t - E.back) / 2.5); const g = ctx.createLinearGradient(0, 0, 0, 800); g.addColorStop(0, mix('#59b8ff', '#0a1640', nk)); g.addColorStop(1, mix('#d8f0ff', '#2d4f93', nk)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (nk > 0) { const r = rng(9); ctx.fillStyle = '#fff'; for (let i = 0; i < 60; i++) { ctx.globalAlpha = nk * (0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + i))); ctx.fillRect(Math.floor(r() * W), Math.floor(r() * 600), 3, 3); } ctx.globalAlpha = nk; ctx.fillStyle = '#eef2ff'; ctx.fillRect(320, 110, 80, 80); ctx.globalAlpha = 1; } },
  fg(t) {
    const E = this.E; nameTag('Suiza', this.lS[0], this.lS[1]); nameTag('México', this.rS[0], this.rS[1]);
    chatFeed(E.msgs, t, 60, 330, 30, false);
    E.angry.forEach(([a, b]) => angerMark(this.gS[0] + 46, this.gS[1] - 70, 1.2 + Math.sin(t * 12) * 0.1, win(t, a, b, 0.2, 0.3)));
    const lg = win(t, E.laugh[0], E.laugh[1]); if (lg > 0) { bigText('jajaja', this.gS[0], this.gS[1] - 120 + Math.sin(t * 9) * 6, 40, lg, '#ffe08a'); bigText('jajaja', this.bS[0], this.bS[1] - 120 + Math.cos(t * 9) * 6, 40, lg, '#ffe08a'); }
    pill('llamada', W / 2, 250, win(t, E.call, E.vcall[0] - 0.2), '#3ccf5a', 34);
    const vc = win(t, E.vcall[0], E.vcall[1], 0.4, 0.4); faceCall(this.gS[0], this.gS[1] - 300, BOY, t, vc, true); faceCall(this.bS[0], this.bS[1] - 300, GIRL, t, vc, true);
    if (vc > 0) bigText('videollamada', W / 2, 230, 40, vc, '#ffffff', '#1f3f8a');
    if (t > E.fly[0] && t < E.fly[1]) { const [x, y] = this.plS; if (t > E.zzz) for (let i = 0; i < 3; i++) { const lt = (t + i * 0.7) % 2.1; ctx.globalAlpha = Math.sin(lt / 2.1 * Math.PI); pix(ctx, x + 20 + lt * 40, y - 60 - lt * 90, 4, ['ZZZZ', '..Z.', '.Z..', 'ZZZZ'], { Z: '#ffffff' }); } ctx.globalAlpha = 1; }
    if (t > E.fly[1]) { const [x, y] = this.gS; pixHeart(ctx, x + 10, y - 70 + Math.sin(t * 4) * 6, 6); }
  },
});

// V4. La ovejita
SC.v4 = Object.create(SC.h4);
Object.assign(SC.v4, {
  update(t) {
    const E = this.E, hop = t < E.hop + 1.4, k = ease((t - E.hop) / 1.4), jump = Math.abs(Math.sin(t * 7)) * (hop && t > E.hop ? 0.45 : 0.08);
    this.bun.G.position.set(lerp(3.5, 0.6, k), 0.5 + 6.5 * 0.085 + 0.02 + jump, 1.4); this.bun.G.rotation.y = hop ? -0.6 : -0.25 + Math.sin(t * 2) * 0.1; this.bun.setMood('heart', t);
    const love = t > E.love; this.girl.pose({ armL: love ? 0.5 : 0.1, armR: love ? 0.5 : 0.1, armLx: love ? -0.6 : 0, armRx: love ? -0.6 : 0, headY: -0.35, headX: 0.25, smile: love || t < E.hop });
    const a = Math.sin(t * 0.3) * 0.12; this.c.position.set(Math.sin(a) * 6 - 0.1, 2.1, 9.0); this.c.lookAt(-0.05, 1.2, 0.8);
    this.gS = toScreen(V(-0.8, 2.6, 0.6), this.c); bloom.strength = 0.35; return this.c;
  },
  fg(t) {
    const E = this.E; chatFeed(E.msgs, t, 60, 430, 32, false);
    if (t > E.love) { const [x, y] = this.gS, p = 1 + Math.sin(t * 9) * 0.12; const s2 = Math.round(7 * p * easeOutBack((t - E.love) / 0.4)); pixHeart(ctx, x - 3.5 * s2, y - 60 - 3 * s2, Math.max(1, s2)); heartRain(t, E.love, 8, 8, x - 150, x + 150, y - 60, 220, 1.6); }
  },
});

// V5. La ranita (Platanito)
SC.v5 = Object.create(SC.h5);
Object.assign(SC.v5, {
  update(t) {
    const E = this.E, fk = ease((t - E.hop) / 1.2), hop = Math.abs(Math.sin(t * 8)) * (fk < 1 && t > E.hop ? 0.35 : 0.06);
    this.frog.position.set(lerp(-3.5, 0, fk), 0.5 + hop, 1.5); this.frog.rotation.y = fk < 1 ? 0.6 : 0.2 + Math.sin(t * 2) * 0.1; this.ban.visible = false;
    this.boy.pose({ armL: 0.6, armR: t > E.wave ? 2.6 + Math.sin(t * 9) * 0.3 : 0.2, smile: true, headY: -0.2, headX: 0.2 }); this.girl.pose({ armR: 0.6, armL: t > E.hop + 1.0 ? 2.6 + Math.sin(t * 9 + 1) * 0.3 : 0.2, smile: true, headY: 0.2, headX: 0.2 });
    const a = Math.sin(t * 0.3) * 0.12; this.c.position.set(Math.sin(a) * 6, 2.2, 8.8); this.c.lookAt(0, 1.2, 0.6);
    this.fS = toScreen(V(this.frog.position.x, 1.05, 1.5), this.c); this.hS = toScreen(V(0, 2.9, -0.3), this.c); bloom.strength = 0.2; return this.c;
  },
  fg(t) { const E = this.E; nameTag('Platanito', this.fS[0], this.fS[1], ease((t - E.tag) / 0.4)); if (t > E.heart) { const [x, y] = this.hS, k = easeOutBack((t - E.heart) / 0.4); pixHeart(ctx, x - 24 * k, y - 20 + Math.sin(t * 4) * 6, Math.max(1, Math.round(7 * k))); } },
});

// V6. Dibujitos: flores, lunas, todo
SC.v6 = Object.create(SC.h6);
Object.assign(SC.v6, {
  update(t) {
    const E = this.E;
    this.st.forEach(([m, n], i) => { const g = clamp((t - E.grow - i * 0.35) / 1.2, 0, 1); m.count = Math.max(1, Math.floor(n * g)); m.visible = g > 0; });
    this.heads.forEach((m, i) => { const k = easeOutBack((t - E.flores - i * 0.25) / 0.5); m.visible = k > 0; m.scale.setScalar(Math.max(0.001, k * (1 + Math.sin(t * 3 + i) * 0.04))); m.rotation.y = Math.sin(t * 1.5 + i) * 0.25; });
    this.bun.setMood('heart', t); this.bun.G.position.y = 1.3 + Math.sin(t * 4) * 0.08; this.bun.G.rotation.y = 0.35;
    const ck = ((t - E.grow) * 0.7) % 1; this.chev.visible = t > E.grow + 0.3; this.chev.position.set(lerp(-0.5, 0.2, ck), 1.2 + ck * 0.15, 1.7); this.chev.scale.setScalar(0.6 + ck * 0.5);
    const a = Math.sin(t * 0.3) * 0.1; this.c.position.set(Math.sin(a) * 6, 2.0, 8.4); this.c.lookAt(-0.1, 1.45, 1.0); bloom.strength = 0.35; return this.c;
  },
  fg(t) {
    const E = this.E;
    [[150, 330], [560, 300], [600, 560], [120, 600]].forEach(([x, y], i) => icon('moon', x, y + Math.sin(t * 2 + i) * 8, 9, (t - E.lunas - i * 0.15) / 0.4));
    if (t > E.todo) { sparkles(t, W / 2, 470, 320, 260, 16, 9); [[250, 250], [470, 640], [640, 420]].forEach(([x, y], i) => icon('star', x, y + Math.cos(t * 2 + i) * 6, 6, (t - E.todo - i * 0.12) / 0.4)); }
    ctx.save(); ctx.globalAlpha = ease((t - E.reply + 0.1) / 0.3); ctx.font = `600 22px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText('Te respondió', 300, 92); ctx.restore();
    chatB('contigo es suficiente', 690, 110, true, (t - E.reply) / 0.35, 34);
  },
});

// V8. Corrí como loco hacia la Bahnhof (ese día nevaba)
SC.v8 = Object.create(SC.h8); SC.v8.snowy = true;
Object.assign(SC.v8, {
  update(t) {
    const E = this.E, slip = win(t, E.slip[0], E.slip[1], 0.2, 0.35), pos = t * 7 - slip * 0 + Math.max(0, t - E.fast) * 3;
    this.world.position.z = -(pos % 12); if (this.lamps) this.lamps.forEach((l, i) => l.position.set(i % 2 ? 3 : -3, 3.0, ((-i * 6 - pos % 12 + 6) % 18) + 2));
    const ph = pos * 16 / 7; this.boy.pose({ walk: ph, headX: -0.1, smile: t > E.fast, bob: Math.abs(Math.sin(ph)) * 0.12, baseY: 0 });
    this.boy.armL.rotation.x *= 1.6; this.boy.armR.rotation.x *= 1.6; this.boy.legL.rotation.x *= 1.4; this.boy.legR.rotation.x *= 1.4;
    if (slip > 0) { this.boy.armL.rotation.z = -slip * (1.6 + Math.sin(t * 18) * 0.5); this.boy.armR.rotation.z = slip * (1.6 + Math.cos(t * 18) * 0.5); }
    this.boy.G.rotation.set(0.15 - slip * 0.1, 0, Math.sin(t * 13) * 0.3 * slip);
    const a = Math.sin(t * 0.8) * 0.3; this.c.position.set(1.4 + a, 2.0, 4.8); this.c.lookAt(0, 1.2, -0.5);
    this.dS = toScreen(V(0, 2.3, 0), this.c); bloom.strength = 0.15; return this.c;
  },
  fg(t) {
    const E = this.E, sp = t > E.fast ? 1.5 : 1; ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 4; const r = rng(3); for (let i = 0; i < 12 * sp; i++) { const y = 200 + r() * 800, x = ((r() * W - t * 900 * sp) % W + W) % W; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 90 * sp, y); ctx.stroke(); }
    snow2D(t, t > E.snow ? 140 : 70, 1.3, 11);
    E.think.forEach(([a, txt], i) => { const b = E.think[i + 1] ? E.think[i + 1][0] - 0.05 : a + 1.2; thinkB(txt, this.dS[0], this.dS[1] - 10, win(t, a, b, 0.2, 0.2), 30); });
    bigText('¡uy!', this.dS[0] + 120, this.dS[1] - 60, 54, win(t, E.slip[0] + 0.15, E.slip[1], 0.2, 0.3), '#ffe08a', '#1f3f8a', -0.15);
  },
});

// V9. La Bahnhof: no la veía, "¡Diego, aquí!", penita, la agüita-trofeo y el primer abrazo
SC.v9 = Object.create(SC.h9);
Object.assign(SC.v9, {
  build() {
    SC.h9.build.call(this);
    const K = []; for (let y = 0; y < 5; y++) for (let x = 0; x < 2; x++) K.push([x, y, 0, y === 4 ? '#d62839' : (y >= 1 && y <= 3 ? (x === 0 ? '#9fd8ff' : '#e8e8ee') : '#d0d0d8')]);
    [[0, 1.2], [0, 2.0], [0, 2.8]].forEach(([x, y]) => [-0.25, 0.05, 0.3].forEach((dx, i) => K.push([x + dx, y, 0.52, ['#3f8fe0', '#ff8a3d', '#5cc94a'][i], 0.16, 0.5, 0.05])));
    this.kiosk = colorBlocks(K, 0.45, { roughness: 0.4, emissive: '#223344', emissiveIntensity: 0.3 }); this.kiosk.position.set(2.0, 0.22, -2.05); this.s.add(this.kiosk);
    const kl = new THREE.PointLight('#bfe4ff', 2.5, 3.5, 1.6); kl.position.set(2.2, 1.4, -1.2); this.s.add(kl);
    const TB = []; for (let y = 0; y < 4; y++) for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) if (Math.abs(x) === 1 || Math.abs(z) === 1 || y === 0) TB.push([x, y, z, (x + y + z) % 2 ? '#5a6a5a' : '#4e5e4e']);
    TB.push([0, 4, 0, '#3e4e3e', 3.4, 0.4, 3.4]); this.bin = colorBlocks(TB, 0.12, { roughness: 0.6 }); this.bin.visible = false; this.s.add(this.bin); shadows(this.bin);
    this.ph = giveHand(this.boy, phoneMesh());
  },
  update(t) {
    const E = this.E, x = this.ckx; x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill(); x.strokeStyle = '#111'; x.lineWidth = 8; x.stroke(); x.lineWidth = 6; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.sin(t * 0.1) * 44, 64 - Math.cos(t * 0.1) * 44); x.stroke(); x.strokeStyle = '#d62839'; x.lineWidth = 3; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.sin(t * 1.2) * 50, 64 - Math.cos(t * 1.2) * 50); x.stroke(); this.ckt.needsUpdate = true;
    const trophy = t > E.trophy && t < E.hugCut, hugK = ease((t - E.hug) / 0.8);
    // él: llega corriendo, busca, escribe, escucha el grito, se queda con penita, va por la agüita
    const run = clamp((t - E.arrive) / 1.5, 0, 1); let bx = lerp(4.8, 1.25, ease(run)), brot = -1.3, walk = run > 0 && run < 1 ? t * 16 : 0;
    const look = t > E.look && t < E.phone, phone = t > E.phone && t < E.shout + 0.4, turned = ease((t - E.shout - 0.3) / 0.4);
    if (look) brot = -0.2 + Math.sin((t - E.look) * 2.6) * 0.9; else if (phone) brot = -0.25; else if (t > E.shout) brot = lerp(-0.25, -1.25, turned);
    const w0 = E.water, go = clamp((t - w0) / 0.7, 0, 1), back = clamp((t - w0 - 1.3) / 0.7, 0, 1);
    if (t > w0 && t < w0 + 2.0) { bx = lerp(lerp(1.25, 2.05, ease(go)), 0.95, ease(back)); brot = back > 0 ? -1.3 : (go < 1 ? 1.4 : 2.6); walk = (go > 0 && go < 1) || (back > 0 && back < 1) ? t * 12 : 0; }
    else if (t >= w0 + 2.0) bx = 0.95;
    this.boy.G.position.set(bx - hugK * 0.25, 0, 0.3); this.boy.G.rotation.y = brot - hugK * 0.4;
    const shy = t > E.pena && t < E.water, bought = t > w0 + 0.9, give = clamp((t - E.give) / 0.5, 0, 1);
    this.ph.visible = phone;
    this.boy.pose({ walk, bob: walk ? Math.abs(Math.sin(walk)) * 0.1 : 0, baseY: 0, headX: shy ? 0.3 : phone ? 0.35 : 0, headY: look ? Math.sin((t - E.look) * 3.1) * 0.5 : shy ? Math.sin(t * 1.5) * 0.25 : 0, smile: !look,
      armRx: phone ? -1.3 : (bought && give < 1 && t > w0 + 0.6) ? -1.1 : t > w0 + 0.6 && t < w0 + 0.9 ? -1.4 : hugK > 0 ? -1.4 * hugK : 0, armLx: hugK > 0 ? -1.4 * hugK : 0, armL: hugK * 0.4, armR: hugK * 0.4 });
    if (t > E.shout && t < E.shout + 0.5) this.boy.G.position.y = Math.sin((t - E.shout) / 0.5 * Math.PI) * 0.15;
    // ella: se acerca con su amiga, nerviosa, toma agua, abrazo
    const ap = clamp((t - E.approach) / 2.6, 0, 1), gx = lerp(-3.0, -0.6, ease(ap));
    this.girl.G.position.set(gx + hugK * 0.25, 0, 0.2); this.girl.G.rotation.y = lerp(0.9, 1.1, hugK) - (ap < 1 ? 0.3 : 0);
    const nerv = t > E.nervous && t < E.nervous + 3, drink = win(t, E.drink, E.drink + 1.2, 0.3, 0.3);
    this.girl.pose({ walk: ap > 0 && ap < 1 ? t * 10 : 0, headX: (shy ? 0.35 : 0) - drink * 0.5, headY: nerv ? Math.sin(t * 4) * 0.4 : shy ? -Math.sin(t * 1.5) * 0.25 : 0, smile: true,
      armL: nerv ? 0.3 + Math.sin(t * 6) * 0.15 : hugK * 0.4, armR: hugK * 0.4, armLx: give > 0.5 && t < E.drink + 1.6 ? -1.2 - drink * 1.2 : -1.4 * hugK, armRx: -1.4 * hugK });
    this.fr.G.position.set(lerp(-5.4, -2.7, ease(clamp((t - E.approach) / 2.2, 0, 1))), 0, -0.7); this.fr.G.rotation.y = 0.5;
    this.fr.pose({ walk: ap > 0 && ap < 0.85 ? t * 10 : 0, smile: true, headY: 0.5, armL: t > E.approach + 3 && t < E.approach + 4.5 ? 2.5 + Math.sin(t * 12) * 0.3 : 0.1 });
    // la agüita
    const bp = this.boy.G.position, gp = this.girl.G.position;
    this.bot.visible = bought || trophy;
    if (!trophy && t < E.hugCut) { if (t < E.drink - 0.2 || give < 1) { this.bot.position.set(lerp(bp.x - 0.35, gp.x + 0.35, give), 1.0 + Math.sin(give * Math.PI) * 0.15, 0.55); this.bot.rotation.set(0, 0, 0); }
      else { this.bot.position.set(gp.x + 0.3 - drink * 0.12, 1.0 + drink * 0.75, 0.45); this.bot.rotation.set(0, 0, drink * 2.0); } this.bot.scale.setScalar(1); }
    if (t >= E.hugCut) this.bot.visible = false;
    this.ped.visible = trophy; this.bin.visible = trophy && t > E.mom;
    if (trophy) { [this.girl, this.boy, this.fr].forEach(ch => ch.G.visible = false); const k = easeOutBack((t - E.trophy) / 0.6); this.ped.position.set(0, 0, 0.6); this.ped.scale.setScalar(Math.max(0.001, k));
      const toss = clamp((t - E.toss) / 0.7, 0, 1), bk = popK(t, E.mom, 0.4); this.bin.position.set(1.0, 0, 1.0); this.bin.scale.setScalar(bk);
      if (toss <= 0) { this.bot.position.set(0, 0.36 * k + 0.05, 0.6); this.bot.scale.setScalar(Math.max(0.001, 2.4 * k)); this.bot.rotation.set(0, t * 1.5, 0); }
      else { this.bot.position.set(lerp(0, 1.0, toss), lerp(0.41, 0.4, toss) + Math.sin(toss * Math.PI) * 0.9, lerp(0.6, 1.0, toss)); this.bot.rotation.set(0, 0, toss * 8); this.bot.scale.setScalar(lerp(2.4, 1.2, toss)); this.bot.visible = toss < 1; } }
    else [this.girl, this.boy, this.fr].forEach(ch => ch.G.visible = true);
    // cámara
    const cam = this.c, a = Math.sin(t * 0.3) * 0.1;
    if (trophy) { cam.position.set(0.5 + Math.sin(a) * 2, 1.5, 4.6); cam.lookAt(0.55, 0.75, 0.6); }
    else if (t >= E.hugCut) { cam.position.set(0.3 + Math.sin(a) * 2, 2.2, 6.6); cam.lookAt(0.2, 1.45, 0.2); }
    else if (t > w0 - 0.3) { cam.position.set(1.0 + Math.sin(a) * 3, 2.5, 9.0); cam.lookAt(0.9, 1.5, -0.2); }
    else if (t > E.approach - 0.4) { const z = lerp(9.6, 7.4, ease((t - E.approach) / 30)), pk = ease((t - E.approach - 0.6) / 3.4); cam.position.set(lerp(-0.75, 0.25, pk) + Math.sin(a) * 4, 2.4, z); cam.lookAt(lerp(-0.95, 0.2, pk), 1.6, 0.2); }
    else { cam.position.set(1.0 + Math.sin(a) * 3, 2.6, 9.6); cam.lookAt(0.9, 1.6, 0.2); }
    this.gS = toScreen(V(gp.x, 2.2, gp.z), cam); this.bS = toScreen(V(bp.x, 2.2, bp.z), cam); this.tS = toScreen(V(0, 1.15, 0.6), cam); this.hS = toScreen(V(0.2, 2.6, 0.25), cam);
    bloom.strength = trophy ? 0.4 : 0.15; return cam;
  },
  fg(t) {
    const E = this.E, trophy = t > E.trophy && t < E.hugCut, o = (a, b) => win(t, a, b, 0.3, 0.25);
    snow2D(t, 60, 0.6, 13);
    if (!trophy) {
      sayB('¿?', this.bS[0], this.bS[1], o(E.look + 0.3, E.phone), true, 40);
      chatB('¿dónde estás?', W - 30, 90, true, o(E.msg, E.shout - 0.5) * 1.2, 30);
      if (t > E.shout - 0.1 && t < E.shout + 2.4) { sayB('¡Diego, aquí!', 60, 640, o(E.shout, E.shout + 2.1), true, 40); ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 6; for (let i = 0; i < 3; i++) { ctx.globalAlpha = o(E.shout, E.shout + 2.1); ctx.beginPath(); ctx.arc(10, 700, 40 + i * 26 + ((t * 70) % 26), -0.9, 0.9); ctx.stroke(); } ctx.globalAlpha = 1; }
      const hk = win(t, E.hermosa, E.hermosa + 4.2, 0.5, 0.8); if (hk > 0) { const [x, y] = this.gS; const g = ctx.createRadialGradient(x, y + 120, 10, x, y + 120, 300); g.addColorStop(0, `rgba(255,190,230,${0.45 * hk})`); g.addColorStop(1, 'rgba(255,190,230,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = hk; sparkles(t, x, y + 100, 150, 200, 14, 31); ctx.globalAlpha = 1; }
      sayB('…', this.bS[0], this.bS[1], o(E.noSabia, E.noSabia + 2.2), true, 40);
      if (t > E.muyHermosa && t < E.decir) for (let i = 0; i < 3; i++) { const k = popK(t, E.muyHermosa + i * 0.15, 0.3); pixHeart(ctx, this.bS[0] - 60 + i * 50 - 10, this.bS[1] - 70 - i % 2 * 26 + Math.sin(t * 5 + i) * 5, Math.max(1, Math.round(4 * k))); }
      thinkB('¡eres hermosa! ¡me encantas!', this.bS[0] - 60, this.bS[1], o(E.decir, E.pena - 0.1), 28);
      if (t > E.pena - 0.1 && t < E.pena + 0.6) { const d = (t - E.pena + 0.1) / 0.7, r = rng(4); for (let i = 0; i < 10; i++) { const an = r() * 6.28; ctx.globalAlpha = 1 - d; ctx.fillStyle = '#ffffff'; ctx.fillRect(this.bS[0] - 60 + Math.cos(an) * 120 * d, this.bS[1] - 150 + Math.sin(an) * 60 * d, 14, 14); } ctx.globalAlpha = 1; }
      if (t > E.pena && t < E.water + 1.5) [this.gS, this.bS].forEach(([x, y]) => { ctx.fillStyle = 'rgba(255,80,110,0.6)'; ctx.fillRect(x - 30, y + 70, 16, 8); ctx.fillRect(x + 14, y + 70, 16, 8); });
      if (t > E.nervous && t < E.nervous + 3) { const [x, y] = this.gS; ctx.fillStyle = '#7fd0ff'; ctx.fillRect(x + 40, y + 10 + ((t * 30) % 20), 8, 12); ctx.strokeStyle = '#2a1a30'; ctx.lineWidth = 4; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x - 70 + i * 10, y + 20); ctx.lineTo(x - 80 + i * 10, y + 40); ctx.stroke(); } }
      vignette(win(t, E.memory[0], E.memory[1], 1.2, 1.5)); if (t > E.memory[0] && t < E.memory[1] + 1) { ctx.globalAlpha = win(t, E.memory[0], E.memory[1], 1, 1); heartRain(t, E.memory[0], 10, 15, 60, W - 60, 900, 300, 2.4); ctx.globalAlpha = 1; }
      E.talk.forEach(([a, b, who, txt]) => sayB(txt, (who ? this.bS : this.gS)[0], (who ? this.bS : this.gS)[1], o(a, b), true, 32));
      sayB('tengo sed…', this.gS[0], this.gS[1], o(E.sed, E.drink), true, 32);
      if (t > E.hug + 0.6) { const [x, y] = this.hS, k = easeOutBack((t - E.hug - 0.6) / 0.4); pixHeart(ctx, x - 28 * k, y - 40 + Math.sin(t * 4) * 6, Math.max(1, Math.round(8 * k))); }
      pill('primer abrazo ♥', W / 2, 240, win(t, E.varios, null, 0.4), '#ff5fa2', 36); if (t > E.varios + 0.7) heartRain(t, E.varios + 0.7, 14, 9, 60, W - 60, 700, 260, 1.8);
    } else {
      const [x, y] = this.tS; for (let i = 0; i < 12; i++) { const an = i / 12 * 6.28 + t; ctx.globalAlpha = (0.5 + 0.5 * Math.sin(t * 5 + i)) * (t < E.toss + 0.7 ? 1 : 0.2); sparkle(ctx, x + Math.cos(an) * 190, y + Math.sin(an) * 150, 12, i % 2 ? '#ffe08a' : '#ffffff'); } ctx.globalAlpha = 1;
      nameTag(t < E.toss + 0.7 ? 'el agua del primer encuentro' : 'RIP agüita del primer encuentro', x, y + 230, ease((t - E.trophy - 0.4) / 0.4));
      bigText('¡su mamá!', W / 2, 250, 56, win(t, E.mom, null, 0.3), '#ffffff', '#b8463a', -0.08); bigText('¡PUM!', x + 230, y - 40, 60, win(t, E.toss + 0.65, null, 0.2), '#ffe08a', '#1f3f8a', 0.12);
    }
    const fl = Math.max(1 - Math.abs(t - E.trophy) / 0.18, 1 - Math.abs(t - E.hugCut) / 0.18); if (fl > 0) { ctx.globalAlpha = fl * 0.8; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  },
});

// V10. Volví a Suiza y me dormí un día entero… "Diego"
SC.v10 = Object.create(SC.h10);
Object.assign(SC.v10, {
  update(t) {
    const E = this.E, cam = SC.dream.update.call(this, t); this.cloud.visible = false; this.bubbles.forEach(([m]) => m.visible = false); this.ck = 0;
    const awake = t > E.wake; if (awake && this.boy.sleep) { this.boy.sleep = false; this.boy.setSmile(false); } if (!awake && !this.boy.sleep) this.boy.setSleep();
    this.boy.G.rotation.z = Math.PI / 2 - ease((t - E.wake) / 0.6) * 0.35; if (t > E.school) this.boy.setSmile(false);
    this.ph.position.y = 1.15 + (t > E.buzz[0] && t < E.buzz[1] ? Math.abs(Math.sin(t * 40)) * 0.03 : 0);
    this.pS = toScreen(V(-1.9, 1.3, 0.2), this.c); return cam;
  },
  fg(t) {
    const E = this.E, [hx, hy] = this.headScreen;
    if (t < E.wake) for (let i = 0; i < 3; i++) { const lt = (t + i * 0.7) % 2.1; ctx.globalAlpha = Math.sin(lt / 2.1 * Math.PI); pix(ctx, hx + 30 + lt * 50 + Math.sin(lt * 4) * 10, hy - 40 - lt * 120, 5, ['ZZZZ', '..Z.', '.Z..', 'ZZZZ'], { Z: '#ffffff' }); } ctx.globalAlpha = 1;
    if (t > E.clock[0] - 0.1 && t < E.clock[1] + 0.4) { const u = clamp((t - E.clock[0]) / (E.clock[1] - E.clock[0]), 0, 1), n = Math.max(1, Math.round(u * 24));
      clock2D(560, 230, 80, (t - E.clock[0]) * 25, (t - E.clock[0]) * 2.6, popK(t, E.clock[0]) * (1 - ease((t - E.clock[1]) / 0.35)), n === 1 ? '1 hora…' : n >= 24 ? '¡24 horas!' : `${n} horas…`); }
    if (t > E.buzz[0] && t < E.buzz[1]) { const [x, y] = this.pS; ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 5; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x, y, 30 + i * 18 + ((t * 60) % 18), -2.4, -0.7); ctx.stroke(); } }
    chatFeed(E.msgs, t, 60, 420, 30);
    if (t > E.school) { const a = ease((t - E.school) / 0.4); ctx.save(); ctx.globalAlpha = a; ctx.font = `900 40px ${FONT}`; ctx.textAlign = 'center'; ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(40,0,30,0.85)'; ctx.fillStyle = '#ffe08a';
      ['¡Era mi primer día', 'de clases!'].forEach((l, i) => { ctx.strokeText(l, W / 2, 560 + i * 50); ctx.fillText(l, W / 2, 560 + i * 50); }); ctx.restore(); }
  },
});

// V11. Me quedé en mi cama, hablando con ella
SC.v11 = Object.create(SC.h11);
Object.assign(SC.v11, {
  fg(t) { const E = this.E; chatFeed(E.msgs, t, 50, 440, 30); const [hx, hy] = this.headScreen; if (t > E.heart) pixHeart(ctx, hx - 20, hy - 70 + Math.sin(t * 3) * 6, 5); },
});

// V12. Vivía en un cerro… ¡hasta mero arriba!
SC.v12 = Object.create(SC.h12);
Object.assign(SC.v12, {
  build() { SC.h12.build.call(this); this.girl = buildChar(GIRL); this.girl.G.scale.setScalar(0.8); this.s.add(this.girl.G); shadows(this.girl.G); },
  update(t) {
    const E = this.E, k = clamp((t - E.climb[0]) / (E.climb[1] - E.climb[0]), 0, 1), x = lerp(3.4, -1.9, k), y = Math.max(this.hgt(x + 0.2), this.hgt(x - 0.15));
    this.boy.G.position.set(x, y, 0.5); this.boy.G.rotation.y = k > 0 && k < 1 ? -Math.PI / 2 + 0.45 : -0.6;
    const serio = t > E.serio && t < E.climb[0];
    this.boy.pose({ walk: k > 0 && k < 1 ? t * 10 : 0, smile: !serio, headX: t < E.climb[0] && !serio ? -0.45 : serio ? 0.35 : -0.1, armL: serio ? 0.25 : 0, armR: serio ? 0.25 : 0 });
    const hx = -3.4, gy = this.hgt(hx + 0.8), gk = popK(t, E.girl, 0.5); this.girl.G.visible = t > E.girl; this.girl.G.position.set(hx + 0.8, gy, 0.1); this.girl.G.scale.setScalar(0.8 * gk); this.girl.G.rotation.y = 0.5;
    this.girl.pose({ armR: 2.6 + Math.sin(t * 10) * 0.3, smile: true, bob: t > E.feliz ? Math.abs(Math.sin(t * 8)) * 0.12 : 0, baseY: gy });
    // cámara: abajo con él, sube por el cerro hasta su casa, luego todo el cerro
    const pan = ease((t - E.pan[0]) / (E.pan[1] - E.pan[0])), wide = ease((t - E.wide) / 1.2);
    const px = lerp(3.0, -3.0, pan), py = lerp(1.0, 4.2, pan), wide2 = t >= E.wide ? 1 : 0;
    this.c.position.set(lerp(px + 0.6, 10.5, wide2), lerp(py + 0.6, 2.4, wide2), lerp(6.5, 2.0, wide2)); this.c.lookAt(lerp(px, -3.0, wide2), lerp(py, 1.0, wide2), lerp(0, -0.6, wide2));
    this.hS = toScreen(this.house, this.c); this.bS = toScreen(V(x, y + 1.7, 0.5), this.c); this.gS = toScreen(V(hx + 0.8, gy + 1.8, 0.1), this.c); bloom.strength = 0.1; this.thr = 0.97; return this.c;
  },
  fg(t) {
    const E = this.E; snow2D(t, 50, 0.6); const [x, y] = this.hS;
    if (t > E.pan[1] - 0.6) { const ty = Math.max(y - 80, 96); pixHeart(ctx, x - 21, ty + 30 + Math.sin(t * 3) * 6, 6); nameTag('su casa', x, ty, ease((t - E.pan[1] + 0.4) / 0.4)); }
    if (t > E.arriba && t < E.wide) { const k = win(t, E.arriba, E.wide - 0.3); ctx.globalAlpha = k; pix(ctx, x + 70, y - 120 + Math.sin(t * 6) * 10, 8, ['..W..', '.WWW.', 'WWWWW', '..W..', '..W..'], { W: '#ffe08a' }); ctx.globalAlpha = 1; bigText('¡hasta mero arriba!', W / 2, 260, 44, k, '#ffe08a'); }
    sayB('¿¡En serio!?', this.bS[0], this.bS[1], win(t, E.serio, E.climb[0] - 0.2), true, 38);
    if (t > E.serio && t < E.climb[0]) { ctx.fillStyle = '#4fa8e0'; const [bx, by] = this.bS; for (let i = 0; i < 2; i++) { const d = (t * 1.5 + i * 0.5) % 1; ctx.globalAlpha = 1 - d; ctx.fillRect(bx + 22 + i * 8, by + 10 + d * 30, 6, 10); } ctx.globalAlpha = 1; }
    if (t > E.climb[0]) heartRain(t, E.climb[0], 6, 12, this.bS[0] - 60, this.bS[0] + 60, this.bS[1] - 20, 120, 1.4);
    if (t > E.girl) { const [gx, gy] = this.gS; pixHeart(ctx, gx - 21, gy - 60 + Math.sin(t * 4) * 6, 6); }
  },
});

// V13. Primera cita: ¡nos atacaron con bolas de nieve!
SC.v13 = Object.create(SC.h13);
Object.assign(SC.v13, {
  build() { SC.h13.build.call(this); const WL = []; for (let x = 0; x < 6; x++) for (let y = 0; y < 2; y++) WL.push([x, y, 0, (x + y) % 2 ? '#ffffff' : '#eef4ff']); this.wall = colorBlocks(WL, 0.34, { roughness: 0.9 }); this.wall.position.set(2.0, 0.17, 0.75); this.s.add(this.wall); shadows(this.wall);
    const r = rng(31); this.balls.forEach((b, i) => { b.t0 = i * 0.42 + r() * 0.1; }); },
  update(t) {
    const E = this.E, att = t - E.att, cover = att > 0.4, wk = clamp((t - E.walk) / 3.5, 0, 1);
    this.girl.G.position.set(lerp(-2.8, -0.9, ease(wk)), 0, 0.6); this.boy.G.position.set(lerp(-2.0, -0.1, ease(wk)), 0, 0.6); this.girl.G.rotation.y = cover ? 0.5 : 1.2; this.boy.G.rotation.y = cover ? 0.6 : 1.2;
    const dodge = Math.sin(t * 9) * 0.06, walking = wk > 0 && wk < 1;
    this.girl.pose({ walk: walking ? t * 8 : 0, armLx: cover ? -2.6 : 0, armRx: cover ? -2.6 : 0, armR: !cover && !walking ? 0.3 : 0, headX: cover ? 0.3 : 0, smile: true, bob: cover ? Math.abs(dodge) : 0, baseY: 0 });
    this.boy.pose({ walk: walking ? t * 8 + 1 : 0, armLx: cover ? -2.0 : 0, armRx: cover ? -1.2 : 0, armR: cover ? 0.6 : 0, armL: !cover && !walking ? 0.3 : 0, smile: true, bob: cover ? Math.abs(dodge) : 0, baseY: 0 }); if (cover) this.boy.G.position.x += dodge;
    const up = ease((t - E.att + 0.7) / 0.5); this.k1.G.position.set(2.4, lerp(-1.3, 0, up), -0.6); this.k2.G.position.set(3.2, lerp(-1.3, 0, up), 0.0); this.k1.G.rotation.y = -1.2; this.k2.G.rotation.y = -1.3;
    [this.k1, this.k2].forEach((k, i) => { const ph = (Math.max(0, att) * 2.4 + i * 1.2) % 2; k.pose({ armRx: att > 0 && ph < 0.5 ? -2.8 + ph * 4 : 0, smile: true, bob: up >= 1 ? Math.abs(Math.sin(t * 5 + i)) * 0.1 : 0, baseY: lerp(-1.3, 0, up) }); });
    this.hits = []; const loop = 5.2;
    this.balls.forEach(b => { const u = att > 0 ? ((att - b.t0) % loop + loop) % loop / 0.6 : -1, k = b.kid ? this.k2 : this.k1, sx = k.G.position.x, sz = k.G.position.z; b.m.visible = att > b.t0 && u > 0 && u < 1;
      if (b.m.visible) b.m.position.set(lerp(sx, b.tx, u), lerp(1.1, b.ty, u) + Math.sin(u * Math.PI) * 1.2, lerp(sz, 0.7, u));
      if (att > b.t0 && u >= 1 && u < 1.6) this.hits.push([toScreen(V(b.tx, b.ty, 0.8), this.c), (u - 1) * 0.6]); });
    const a = Math.sin(t * 0.3) * 0.1; this.c.position.set(0.9 + Math.sin(a) * 4, 2.6, 11.0); this.c.lookAt(0.8, 1.1, 0.2);
    this.kS = toScreen(V(2.8, 1.7, -0.3), this.c); this.cS = toScreen(V(-0.5, 2.4, 0.6), this.c); bloom.strength = 0.15; return this.c;
  },
  fg(t) {
    const E = this.E; snow2D(t, 40, 0.7);
    (this.hits || []).forEach(([[x, y], d]) => { const r = rng(Math.floor(x)); ctx.fillStyle = '#ffffff'; for (let i = 0; i < 8; i++) { const an = r() * 6.28, v = 40 + r() * 60; ctx.globalAlpha = Math.max(0, 1 - d / 0.36); ctx.fillRect(x + Math.cos(an) * v * d * 2.6, y + Math.sin(an) * v * d * 2.6, 10, 10); } ctx.globalAlpha = 1; });
    pill('primera cita ♥', this.cS[0], this.cS[1] - 90, win(t, E.cita, E.att - 0.3), '#ff5fa2', 32);
    nameTag('sus vecinitos', this.kS[0], this.kS[1] - 60, ease((t - E.att) / 0.4));
    if (t > E.paf) { const k = easeOutBack((t - E.paf) / 0.4); ctx.save(); ctx.translate(200, 230); ctx.rotate(-0.12); ctx.scale(k, k); ctx.font = `900 64px ${FONT}`; ctx.textAlign = 'center'; ctx.lineWidth = 12; ctx.strokeStyle = '#1f3f8a'; ctx.strokeText('¡PAF!', 0, 0); ctx.fillStyle = '#ffffff'; ctx.fillText('¡PAF!', 0, 0); ctx.restore(); }
  },
});

// V14. Escondidos bajo un edificio: su recuerdo favorito… y llegó el autobús
SC.v14 = Object.create(SC.h14);
Object.assign(SC.v14, {
  update(t) {
    const E = this.E, wk = clamp((t - E.walk[0]) / (E.walk[1] - E.walk[0]), 0, 1), walking = wk > 0 && wk < 1, lean = ease((t - E.lean) / 1.0), hug = ease((t - E.hug) / 0.9);
    const bk = ease((t - E.bus) / 1.4), board = clamp((t - E.board) / 0.8, 0, 1), gone = board >= 1, leave = ease((t - E.board - 1.0) / 1.6);
    const gx0 = lerp(6.6, -0.9, ease(wk)), bx0 = lerp(7.4, 0.8, ease(wk));
    let gx = lerp(gx0, -0.36, lean), bx = lerp(bx0, 0.34, lean); if (board > 0) { gx = lerp(-0.36, 0.2, board); bx = lerp(0.34, 0.9, board); }
    this.girl.G.position.set(gx, 0, lerp(0.6, 2.4, board)); this.boy.G.position.set(bx, 0, lerp(0.6, 2.4, board)); this.girl.G.visible = this.boy.G.visible = !gone;
    this.girl.G.rotation.y = board > 0 ? 0 : walking ? -Math.PI / 2 : lerp(0.3, Math.PI / 2, lean); this.boy.G.rotation.y = board > 0 ? 0 : walking ? -Math.PI / 2 : lerp(-0.3, -Math.PI / 2, lean); this.girl.G.scale.setScalar(0.94);
    const g = lean * (1 - board), h = hug * (1 - board);
    this.girl.pose({ walk: walking || (board > 0 && board < 1) ? t * 8 : 0, armLx: -1.1 * g, armRx: -1.1 * g, armL: 0.35 * g, armR: 0.35 * g, headX: 0.55 * g, headY: 0.25 * g, smile: true });
    this.boy.pose({ walk: walking || (board > 0 && board < 1) ? t * 8 + 1 : 0, armLx: -1.35 * h, armRx: -1.35 * h, armL: 0.55 * h, armR: 0.55 * h, headX: 0.2 * h, smile: true });
    this.bus.visible = t > E.bus; this.bus.position.set(lerp(9, -2.2, bk) - leave * 14, 0.65, 3.4);
    const push = ease((t - E.walk[1] + 2) / 12), close = ease((t - E.lean) / 14), back = ease((t - E.bus + 1) / 2);
    const z = lerp(lerp(lerp(13.5, 9.0, push), 7.0, close), 11.0, back), y = lerp(lerp(3.0, 2.1, push), 1.9, close); const a = Math.sin(t * 0.18) * 0.1;
    this.c.position.set(1.4 + Math.sin(a) * 3, lerp(y, 2.4, back), z); this.c.lookAt(lerp(1.5, 0, push), 1.3, 0.6);
    this.hS = toScreen(V(0, 2.4, 0.6), this.c); this.sS = toScreen(V(2.6, 2.7, 2.26), this.c); bloom.strength = 0.3; return this.c;
  },
  fg(t) {
    const E = this.E, heavy = t > E.snowUp, sil = win(t, E.silence, E.warm + 4, 1.0, 1.5);
    snow2D(t - sil * 0.65 * Math.max(0, t - E.silence), heavy ? 150 : 90, 0.8 * (1 - sil * 0.6), 8);
    if (t > E.sign && t < E.sign + 2.5) { const [x, y] = this.sS, k = win(t, E.sign, E.sign + 2.2); ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 6; ctx.globalAlpha = k; ctx.beginPath(); ctx.arc(x, y, 54 + Math.sin(t * 8) * 6, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
    vignette(win(t, E.memory, E.bus - 1, 1.5, 1.5));
    const wk = ease((t - E.lean) / 1.6) * (1 - ease((t - E.board) / 0.6)); if (wk > 0) { const [x, y] = this.hS, warm = 1 + ease((t - E.warm) / 1.2) * 0.8; const g = ctx.createRadialGradient(x, y + 120, 10, x, y + 120, 320 * warm); g.addColorStop(0, `rgba(255,170,120,${0.35 * wk * warm})`); g.addColorStop(1, 'rgba(255,170,120,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      pixHeart(ctx, x - 24, y - 50 + Math.sin(t * 2.5) * 6, Math.max(1, Math.round(7 * wk))); }
    if (sil > 0) { ctx.save(); ctx.globalAlpha = win(t, E.silence + 0.4, E.silence + 4.5, 0.6, 0.8); ctx.font = `italic 700 36px ${FONT}`; ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.fillText('…shhh, todo en silencio…', W / 2, 190); ctx.restore(); }
    pill('♥ su recuerdo favorito ♥', W / 2, 200, win(t, E.fav, E.bus - 0.5, 0.4), '#ff5fa2', 34);
    if (t > E.both && t < E.bus) { const [x, y] = this.hS; [-1, 1].forEach(s => { const k = popK(t, E.both + (s > 0 ? 0.2 : 0)); pixHeart(ctx, x + s * 90 - 18, y - 110 + Math.sin(t * 3 + s) * 6, Math.max(1, Math.round(5 * k)), s > 0 ? '#ff8fbf' : '#ff3b6b'); }); }
  },
});

// V15. Las cabritas… y llegó Cabrix
SC.v15 = Object.create(SC.h15);
Object.assign(SC.v15, {
  update(t) {
    const E = this.E, arrive = t > E.flash;
    this.girl.G.position.set(-0.75, 0.5, 0.3); this.girl.G.rotation.y = 0.4; this.boy.G.position.set(arrive ? 0.85 : 0.75, 0.5, 0.3); this.boy.G.rotation.y = -0.4;
    const ck = easeOutBack((t - E.cab) / 0.6); this.cab.visible = ck > 0; this.cab.scale.setScalar(Math.max(0.001, ck)); this.cab.position.set(0.1, 0.5 + Math.abs(Math.sin(t * 5)) * 0.08 * (t > E.cab + 0.7 ? 1 : 0), 1.3); this.cab.rotation.y = -0.5 + Math.sin(t * 1.5) * 0.15;
    const happy = t > E.cab + 0.4, doubt = t > E.noCree && t < E.flash;
    this.girl.pose({ armL: happy ? 2.6 + Math.sin(t * 10) * 0.3 : 0.1, armR: happy ? 2.6 + Math.sin(t * 10 + 1) * 0.3 : 0.1, smile: happy || !doubt, headY: doubt ? -0.5 : 0, bob: happy && t < E.cab + 6 ? Math.abs(Math.sin(t * 8)) * 0.15 : 0, baseY: 0.5 });
    this.boy.pose({ armLx: arrive ? -0.8 : 0, smile: true, headY: arrive ? -0.3 : 0.2 });
    const a = Math.sin(t * 0.3) * 0.1; this.c.position.set(Math.sin(a) * 5, 2.0, 7.6); this.c.lookAt(0, 1.2, 0.5);
    this.gS = toScreen(V(-0.75, 2.3, 0.3), this.c); this.bS = toScreen(V(0.8, 2.3, 0.3), this.c); this.cS = toScreen(V(0.1, 1.85, 1.3), this.c); bloom.strength = 0.2; return this.c;
  },
  fg(t) {
    const E = this.E, o = (a, b) => win(t, a, b, 0.3, 0.25);
    E.says.forEach(([a, b, who, txt]) => sayB(txt, (who ? this.bS : this.gS)[0], (who ? this.bS : this.gS)[1], o(a, b), true, 32));
    const fl = 1 - Math.abs(t - E.flash) / 0.25; if (fl > 0) { ctx.globalAlpha = fl; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    if (t > E.flash && t < E.cab + 0.6) bigText('un día…', W / 2, 220, 56, win(t, E.flash + 0.1, E.cab + 0.2), '#ff5fa2', '#ffffff');
    nameTag('Cabrix', this.cS[0], this.cS[1] + 10, ease((t - E.name) / 0.4));
    if (t > E.cab + 0.4) { const r = rng(4); for (let i = 0; i < 8; i++) { const d = (t - E.cab - 0.4 - r() * 1.5); if (d < 0) continue; const dd = d % 1.8; ctx.globalAlpha = Math.max(0, 1 - dd / 1.8); pixHeart(ctx, this.gS[0] + (r() - 0.5) * 260, this.gS[1] - dd * 200, 3 + Math.floor(r() * 3)); } ctx.globalAlpha = 1; }
    if (t > E.nb) { const k = easeOutBack((t - E.nb) / 0.5), [x, y] = this.cS, p = 1 + Math.sin(t * 6) * 0.06; nbHeart(x - 7 * 7 * k * p / 2, y - 160 + Math.sin(t * 3) * 6, Math.max(1, Math.round(7 * k * p))); }
  },
});

// V16. El inicio de una gran familia… que sigue creciendo
SC.v16 = Object.create(SC.h16);
Object.assign(SC.v16, {
  update(t) {
    const E = this.E, party = t > E.grow;
    this.girl.G.position.set(-0.55, 0.5, 0); this.boy.G.position.set(0.55, 0.5, 0);
    this.girl.pose({ armR: 0.6, armL: party ? 2.6 + Math.sin(t * 8) * 0.3 : 0.15, smile: true, headY: 0.15 }); this.boy.pose({ armL: 0.6, armR: party ? 2.6 + Math.sin(t * 8 + 1) * 0.3 : 0.15, smile: true, headY: -0.15 });
    this.kids.forEach(([g, x, z, t0, ry], i) => { const k = easeOutBack((t - E.kids[i]) / 0.6); g.visible = k > 0; g.scale.setScalar(Math.max(0.001, k)); g.position.set(x, 0.5 + (party ? Math.abs(Math.sin(t * 6 + i)) * 0.12 : 0), z); g.rotation.y = ry + Math.sin(t * 1.2 + i) * 0.08; });
    const a = Math.sin(t * 0.25) * 0.08; this.c.position.set(Math.sin(a) * 10, 3.2, 13.5); this.c.lookAt(0, 1.6, 0);
    this.pS = this.kids.map(([g, x, z]) => toScreen(V(x, 0.5 + g.userData.h + 0.3, z), this.c)); bloom.strength = 0.2; return this.c;
  },
  fg(t) {
    const E = this.E; this.kids.forEach(([g], i) => { if (t > E.kids[i] + 0.3) { const [sx, sy] = this.pS[i]; pixHeart(ctx, sx - 14, sy - 10 + Math.sin(t * 3 + i) * 5, 4, i % 2 ? '#ff8fbf' : '#ff3b6b'); } });
    nameTag('Cabrix', this.pS[0][0], this.pS[0][1] + 40, ease((t - E.kids[0] - 0.4) / 0.4));
    if (t > E.grow) { const r = rng(12); for (let i = 0; i < 20; i++) { const d = (t - E.grow - r() * 2) % 2.2; if (d < 0) continue; ctx.globalAlpha = Math.max(0, 1 - d / 2.2); sparkle(ctx, r() * W, 200 + r() * 500 - d * 60, 10, ['#ffd23f', '#ffffff', '#ff8fbf'][i % 3]); } ctx.globalAlpha = 1;
      icon('gift', W / 2, 300 + Math.sin(t * 4) * 8, 14, (t - E.grow - 0.3) / 0.4); bigText('?', W / 2 + 70, 250, 56, (t - E.grow - 0.5) / 0.3, '#ffe08a'); }
  },
});

// V18. Primer beso (segunda cita): el "truco de jiu-jitsu"
SC.v18 = Object.create(SC.h18);
Object.assign(SC.v18, {
  update(t) {
    const E = this.E, turn = ease((t - E.turn) / 0.5), lean = ease((t - E.kiss + 0.6) / 0.6);
    this.girl.G.position.set(-0.42 + lean * 0.08, -0.22, -0.5); this.boy.G.position.set(0.42 - lean * 0.08, -0.22, -0.5);
    this.girl.G.rotation.y = turn * 0.75; this.boy.G.rotation.y = -turn * 0.75;
    const grab = t > E.grab && t < E.kiss - 0.6, cross = ease((t - E.cross) / 0.4) * (1 - ease((t - E.open) / 0.3)), open = ease((t - E.open) / 0.4) * (1 - ease((t - E.kiss + 0.7) / 0.3));
    const karate = win(t, E.karate[0], E.karate[1], 0.25, 0.25), smirk = t > E.broma && t < E.grab;
    this.boy.pose({ armLx: grab ? -1.2 : -1.9 * karate, armRx: grab ? -1.2 : -1.2 * karate, armL: grab ? 0.25 : 0.9 * karate, armR: grab ? 0.25 : -0.4 * karate, headX: lean * 0.15, headY: -lean * 0.1 + (smirk ? -0.25 : 0), smile: true });
    this.girl.pose({ armLx: grab ? -1.15 : 0, armRx: grab ? -1.15 : 0, armL: grab ? -0.9 * cross + 1.1 * open : 0, armR: grab ? -0.9 * cross + 1.1 * open : 0, headX: lean * 0.15, headY: lean * 0.1 + (t > E.sabe && t < E.truco ? 0.35 : 0), smile: true });
    sitChar(this.boy); sitChar(this.girl);
    const z = lerp(8.5, 5.6, ease((t - 0.0) / 28)), pull = ease((t - E.siempre) / 2); this.c.position.set(Math.sin(t * 0.2) * 0.6, 1.7, z + pull * 1.2); this.c.lookAt(0, 1.0, -0.4);
    this.gS = toScreen(V(-0.42, 1.6, -0.5), this.c); this.bS = toScreen(V(0.42, 1.6, -0.5), this.c); this.kS = toScreen(V(0, 1.6, -0.5), this.c);
    bloom.strength = 0.25 + pull * 0.15; return this.c;
  },
  fg(t) {
    const E = this.E, o = (a, b) => win(t, a, b, 0.3, 0.25);
    pill('segunda cita', W / 2, 220, win(t, E.cita, E.raro - 0.3), '#ff5fa2', 36);
    bigText('?', this.kS[0], this.kS[1] - 170, 70, win(t, E.raro, E.raro + 2.4), '#ffe08a');
    if (t > E.broma && t < E.karate[0]) { const [x, y] = this.bS, k = popK(t, E.broma); ctx.save(); ctx.translate(x + 20, y - 150); ctx.scale(k, k); pix(ctx, -18, -30, 6, ['.YYYY.', 'YYYYYY', 'YYYYYY', 'YYYYYY', '.YYYY.', '..WW..', '..WW..'], { Y: '#ffe066', W: '#d0d0d0' }); ctx.restore(); }
    bigText('¡HI-YA!', this.bS[0] + 40, this.bS[1] - 140, 54, win(t, E.karate[0] + 0.2, E.karate[1]), '#ffffff', '#1f3f8a', 0.1);
    sayB('ajá… claro', this.gS[0], this.gS[1], o(E.sabe, E.truco - 0.2), true, 30);
    sayB('Te enseño un truco de jiu-jitsu', this.bS[0], this.bS[1], o(E.truco, E.grab + 0.6), true, 30);
    if (t > E.cross && t < E.kiss - 0.6) { const w = t < E.open ? '¡cruzo!' : '¡abro!'; bigText(w, W / 2, 230, 48, 1, '#ffffff', '#1f3f8a'); }
    if (t > E.kiss) { const [x, y] = this.kS, k = easeOutBack((t - E.kiss) / 0.4); pixHeart(ctx, x - 35 * k, y - 110 + Math.sin(t * 4) * 6, Math.max(1, Math.round(10 * k)));
      const r = rng(5); for (let i = 0; i < 14; i++) { const an = r() * 6.28, d = ((t - E.kiss) * 0.8 + r()) % 1.4; ctx.globalAlpha = Math.max(0, 1 - d / 1.4); pixHeart(ctx, x + Math.cos(an) * d * 260, y - 40 + Math.sin(an) * d * 200, 3 + Math.floor(r() * 3), r() < .5 ? '#ff3b6b' : '#ff8fbf'); } ctx.globalAlpha = 1; }
    const fl = 1 - Math.abs(t - E.kiss) / 0.2; if (fl > 0) { ctx.globalAlpha = fl * 0.7; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    if (t > E.enero) calCard(W / 2, 250, 'ENERO', '10', popK(t, E.enero), 0.9);
    if (t > E.siempre) { pill('cambió todo para siempre ♥', W / 2, 360, (t - E.siempre) / 0.4, '#ff5fa2', 30); sparkles(t, W / 2, 600, 300, 250, 16, 17); }
  },
});

// VJJ. Recuerdo: ella desde chiquita hacía jiu-jitsu
SC.vJJ = {
  build() {
    const s = newScene(0.6), c = cam(38); s.add(new THREE.HemisphereLight('#ffe8c8', '#5a4a3a', 1.0)); sun(s, '#ffe2b0', 2.0, V(3, 8, 6), 8);
    const L = []; for (let x = -5; x <= 5; x++) for (let z = -3; z <= 4; z++) L.push([x, -0.5, z, Math.abs(x) <= 3 && z >= -2 && z <= 3 ? ((x + z) % 2 ? '#3f6fc8' : '#3566bb') : '#b0703a']);
    for (let x = -3; x <= 3; x++) for (const z of [-2.5, 3.5]) L.push([x, 0.02, z, '#d94b4b', 1, 0.06, 0.06]);
    for (let x = -5; x <= 5; x++) for (let y = 0; y < 6; y++) L.push([x, y + 0.5, -3, (x + y) % 2 ? '#e8d8b8' : '#dccca8']);
    L.push([0, 3.2, -2.45, '#fff7e8', 1.2, 1.8, 0.05], [0, 4.15, -2.45, '#6b4a2c', 1.4, 0.12, 0.08], [0, 2.3, -2.45, '#6b4a2c', 1.4, 0.12, 0.08]);
    s.add(colorBlocks(L, 1, { roughness: 0.8 }));
    const sc = document.createElement('canvas'); sc.width = 64; sc.height = 96; const x = sc.getContext('2d'); x.fillStyle = '#fff7e8'; x.fillRect(0, 0, 64, 96); x.fillStyle = '#c0392b'; x.beginPath(); x.arc(32, 30, 16, 0, 7); x.fill(); x.fillStyle = '#222'; [60, 70, 80].forEach(y => x.fillRect(22, y, 20, 3));
    const scroll = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.65), new THREE.MeshBasicMaterial({ map: ctex(sc, false) })); scroll.position.set(0, 3.2, -2.42); s.add(scroll);
    this.kid = buildChar(GIRL_GI); this.kid.G.scale.setScalar(0.6); this.kid.G.rotation.order = 'YXZ'; s.add(this.kid.G); shadows(this.kid.G);
    const D = []; for (let y = 0; y < 8; y++) D.push([0, y, 0, y > 5 ? '#c9a06a' : '#8b5a34', y > 5 ? 3 : 2.2, 1, 2]); this.dummy = colorBlocks(D, 0.13, { roughness: 0.8 }); s.add(this.dummy); shadows(this.dummy);
    Object.assign(this, { s, c });
  },
  update(t) {
    const E = this.E, bow = win(t, E.bow, E.bow + 0.7, 0.25, 0.25), roll = clamp((t - E.roll) / 0.8, 0, 1), thr = clamp((t - E.throw) / 0.6, 0, 1);
    this.kid.G.position.set(lerp(-1.4, 0.0, ease(roll)), roll > 0 && roll < 1 ? 0.3 : 0, 0.6); this.kid.G.rotation.set(bow * 0.5 + roll * Math.PI * 2, t > E.roll - 0.2 ? Math.PI / 2 : 0.3, 0);
    this.kid.pose({ smile: true, armLx: thr > 0 && thr < 1 ? -2.4 : roll > 0 && roll < 1 ? -2.6 : -0.6, armRx: thr > 0 && thr < 1 ? -2.0 : roll > 0 && roll < 1 ? -2.6 : -0.6, armL: 0.3, armR: 0.3 });
    this.dummy.position.set(0.9, thr > 0 ? Math.sin(thr * Math.PI) * 0.9 : 0, 0.5); this.dummy.rotation.set(0, 0, -thr * Math.PI / 2 * (thr < 1 ? 1 : 1)); if (thr >= 1) this.dummy.position.y = 0.13;
    const a = Math.sin(t * 0.4) * 0.15; this.c.position.set(Math.sin(a) * 4, 1.8, 6.8); this.c.lookAt(0, 0.9, 0.4); this.kS = toScreen(V(this.kid.G.position.x, 1.6, 0.6), this.c);
    bloom.strength = 0.2; return this.c;
  },
  bg() { ctx.fillStyle = '#5a4030'; ctx.fillRect(0, 0, W, H); },
  fg(t) {
    const E = this.E; ctx.fillStyle = 'rgba(112,66,20,0.18)'; ctx.fillRect(0, 0, W, H); vignette(1, '60,30,10');
    pill('desde chiquita', W / 2, 210, (t - E.chiquita) / 0.4, '#7a3fa0', 34);
    bigText('¡HAI!', this.kS[0] + 90, this.kS[1] - 60, 54, win(t, E.throw, E.throw + 1.5, 0.15), '#ffffff', '#7a3fa0', -0.1);
    ctx.save(); ctx.globalAlpha = 0.85; ctx.font = `italic 700 26px ${FONT}`; ctx.fillStyle = '#fff3d6'; ctx.textAlign = 'left'; ctx.fillText('recuerdo…', 34, 60); ctx.restore();
  },
};

// V19. Días malos… pero siempre hubo amor
SC.v19 = Object.create(SC.h19);
Object.assign(SC.v19, {
  update(t) { const E = this.E; return SC.h19.update.call(this, t - E.make + 2.6); },
  bg(t) { SC.h19.bg.call(this, t - this.E.make + 2.6); },
  fg(t) { const E = this.E, tt = t - E.make + 2.6; SC.h19.fg.call(this, tt); pill('pero siempre hubo amor ♥', W / 2, 250, (t - E.make - 0.4) / 0.4, '#ff5fa2', 32); },
});

// V22. ¡Se volvía gallina! (modo crazy)
SC.v22 = Object.create(SC.h22);
Object.assign(SC.v22, {
  update(t) {
    const E = this.E, tr = t > E.tr, crazy = t > E.crazy; this.girl.G.visible = !tr; this.ch.visible = tr;
    this.girl.G.position.set(-0.6, 0.5, 0.3); this.girl.G.rotation.y = 0.4; this.girl.pose({ smile: true, armL: 0.3, armR: 2.6 + Math.sin(t * 8) * 0.2 });
    const k = easeOutBack((t - E.tr) / 0.5), an = crazy ? (t - E.crazy) * 5 : 0;
    if (crazy) { this.ch.position.set(-0.5 + Math.cos(an) * 0.7, 0.5 + Math.abs(Math.sin(t * 14)) * 0.18, 0.9 + Math.sin(an) * 0.5); this.ch.rotation.y = -an + Math.PI; }
    else { this.ch.position.set(-0.6, 0.5 + Math.abs(Math.sin(t * 7)) * 0.12, 0.4); this.ch.rotation.y = 0.4 + Math.sin(t * 4) * 0.3; }
    this.ch.scale.setScalar(Math.max(0.001, k));
    const shock = tr && t < E.what[1];
    this.boy.G.position.set(0.7, 0.5, 0.3); this.boy.G.rotation.y = crazy ? -0.4 + Math.sin(an) * 0.6 : -0.4; this.boy.pose({ smile: !shock, armL: shock ? 2.8 : 0.1, armR: shock ? 2.8 : 0.1, headY: 0.2, bob: t > E.laugh ? Math.abs(Math.sin(t * 9)) * 0.08 : 0, baseY: 0.5 });
    this.c.position.set(Math.sin(t * 0.3) * 0.8, 2.0, 7.0); this.c.lookAt(0, 1.2, 0.3); this.gS = toScreen(V(this.ch.position.x, 1.2, this.ch.position.z), this.c); this.bS = toScreen(V(0.7, 2.3, 0.3), this.c); bloom.strength = 0.2; return this.c;
  },
  fg(t) {
    const E = this.E, d = t - E.tr; if (d > -0.2 && d < 0.8) { const [x, y] = this.gS, r = rng(9); for (let i = 0; i < 24; i++) { const an = r() * 6.28, v = 80 + r() * 160; ctx.globalAlpha = Math.max(0, 1 - Math.abs(d) / 0.8); sparkle(ctx, x + Math.cos(an) * v * Math.max(0, d + 0.2), y + Math.sin(an) * v * Math.max(0, d + 0.2), 10 + r() * 8, ['#fff', '#ffe08a', '#ffc2f0'][i % 3]); } ctx.globalAlpha = 1; }
    sayB('¡¿?!', this.bS[0], this.bS[1], win(t, E.what[0], E.what[1], 0.3, 0.2));
    if (t > E.coco) { const yy = t > E.crazy ? this.gS[1] - 170 : this.gS[1] - 210; bigText('¡CO-COC!', clamp(this.gS[0] + 60, 160, W - 160), yy, 50, (t - E.coco) / 0.3, '#ffffff', '#b8463a', Math.sin(t * 6) * 0.08); }
    if (t > E.crazy) { bigText('¡MODO CRAZY!', W / 2, 250, 58, (t - E.crazy) / 0.3, '#ffe08a', '#7a3fa0', Math.sin(t * 9) * 0.1); const r = rng(7); for (let i = 0; i < 6; i++) { const dd = ((t - E.crazy) * 1.4 + r()) % 1; ctx.globalAlpha = 1 - dd; ctx.fillStyle = '#ffffff'; ctx.save(); ctx.translate(this.gS[0] + (r() - 0.5) * 160, this.gS[1] - dd * 160); ctx.rotate(dd * 4); ctx.fillRect(-8, -4, 16, 8); ctx.restore(); } ctx.globalAlpha = 1; }
  },
});

// V24. Caminando en la nieve: cosas que no salieron bien… pero siempre hubo amor (abrazo y beso)
SC.v24 = Object.create(SC.h24);
Object.assign(SC.v24, {
  update(t) {
    const E = this.E, stop = clamp((t - E.stop) / 0.8, 0, 1), z = -3 + Math.min(t, E.stop) * 0.7 + ease(stop) * 0.15, face = ease((t - E.stop - 0.3) / 0.7), hug = ease((t - E.hug) / 0.6), kiss = ease((t - E.kiss) / 0.5);
    const walking = t < E.stop + 0.4, gx = lerp(-0.4, -0.3, face) + hug * 0.0, bx = lerp(0.4, 0.3, face);
    this.girl.G.position.set(gx, 0, z); this.boy.G.position.set(bx, 0, z);
    this.girl.G.rotation.y = face * Math.PI / 2; this.boy.G.rotation.y = -face * Math.PI / 2;
    this.girl.pose({ walk: walking ? t * 5 : 0, armR: walking ? 0.35 : 0, armLx: -1.2 * hug, armRx: -1.2 * hug, armL: 0.35 * hug, armR: walking ? 0.35 : 0.35 * hug, smile: t > E.amor || t < E.mal, headY: walking ? 0.2 : 0, headX: kiss * 0.1 });
    this.boy.pose({ walk: walking ? t * 5 + Math.PI : 0, armL: walking ? 0.35 : 0.55 * hug, armLx: -1.35 * hug, armRx: -1.35 * hug, armR: 0.55 * hug, smile: t > E.amor || t < E.mal, headY: walking ? -0.2 : 0, headX: kiss * 0.1 });
    const close = ease((t - E.stop) / 3); this.c.position.set(lerp(1.2, 2.6, close), lerp(2.4, 1.9, close), z + lerp(6.5, 4.6, close)); this.c.lookAt(0, lerp(1.2, 1.5, close), z);
    this.hS = toScreen(V(0, 2.5, z), this.c); bloom.strength = 0.15 + kiss * 0.15; this.thr = 0.97; return this.c;
  },
  fg(t) {
    const E = this.E; snow2D(t, t > E.mal && t < E.amor ? 110 : 60, 0.5); const [x, y] = this.hS;
    grayCloud(x, y - 230, win(t, E.mal, E.amor, 0.6, 0.6), t);
    if (t > E.amor) { const k = popK(t, E.amor); pixHeart(ctx, x - 21 * k, y - 40 + Math.sin(t * 3) * 6, Math.max(1, Math.round(6 * k))); }
    if (t > E.kiss) { const r = rng(5); for (let i = 0; i < 14; i++) { const an = r() * 6.28, d = ((t - E.kiss) * 0.8 + r()) % 1.4; ctx.globalAlpha = Math.max(0, 1 - d / 1.4); pixHeart(ctx, x + Math.cos(an) * d * 260, y + Math.sin(an) * d * 200, 3 + Math.floor(r() * 3), r() < .5 ? '#ff3b6b' : '#ff8fbf'); } ctx.globalAlpha = 1; }
    const fl = 1 - Math.abs(t - E.kiss) / 0.2; if (fl > 0) { ctx.globalAlpha = fl * 0.6; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  },
});

/* ---- escenas nuevas de la historia narrada ---- */
// teléfono gigante de bloques con pantalla dibujada
function bigPhone(s) {
  const PH = new THREE.Group(); const L = []; for (let i = -7; i <= 7; i++) for (let j = 0; j <= 26; j++) L.push([i, j, 0, (i + j) % 2 ? '#26262e' : '#2c2c35', 1, 1, 1.8]);
  PH.add(colorBlocks(L, 0.09, { roughness: 0.35, metalness: 0.3 }));
  const scv = document.createElement('canvas'); scv.width = 260; scv.height = 480; const stex = ctex(scv, false);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 2.2), new THREE.MeshBasicMaterial({ map: stex })); scr.position.set(0, 1.17, 0.09); PH.add(scr);
  s.add(PH); shadows(PH); return { PH, stex, x: scv.getContext('2d') };
}
function phHead(x, title, sub) { x.fillStyle = '#ffffff'; x.fillRect(0, 0, 260, 480); x.fillStyle = '#111'; x.font = `800 22px ${FONT}`; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillText(title, 16, 40); if (sub) { x.fillStyle = '#888'; x.font = `500 13px ${FONT}`; x.fillText(sub, 16, 58); } x.fillStyle = '#eee'; x.fillRect(0, 66, 260, 2); }
function phAvatar(x, cx, cy, r) { const g = x.createLinearGradient(cx - r, cy + r, cx + r, cy - r); g.addColorStop(0, '#feda75'); g.addColorStop(0.5, '#d62976'); g.addColorStop(1, '#4f5bd5'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.fillStyle = '#ffd6e6'; x.beginPath(); x.arc(cx, cy, r - 4, 0, 7); x.fill(); pixHeart(x, cx - 10, cy - 8, 3); }
function phChat(x, msgs, t, y0 = 84, y1 = 466) {
  x.font = `600 16px ${FONT}`; x.textAlign = 'left'; const vis = msgs.filter(m => t >= m[0]);
  const lay = vis.map(m => { const words = m[2].split(' '), lines = []; let cur = ''; words.forEach(w => { const tt = cur ? cur + ' ' + w : w; if (x.measureText(tt).width > 160 && cur) { lines.push(cur); cur = w; } else cur = tt; }); lines.push(cur); return { m, lines, h: lines.length * 20 + 16 }; });
  const tot = lay.reduce((s, o) => s + o.h + 8, 0); let y = Math.min(y0, y1 - tot);
  lay.forEach(o => { const k = clamp((t - o.m[0]) / 0.25, 0, 1), w = Math.max(...o.lines.map(l => x.measureText(l).width)) + 24, bx = o.m[1] ? 244 - w : 16;
    if (y + o.h > y0 - 4) { x.globalAlpha = k; x.fillStyle = o.m[1] ? '#3797f0' : '#efefef'; x.beginPath(); x.roundRect(bx, y, w, o.h, 14); x.fill(); x.fillStyle = o.m[1] ? '#fff' : '#111'; o.lines.forEach((l, i) => x.fillText(l, bx + 12, y + 22 + i * 20)); x.globalAlpha = 1; } y += o.h + 8; });
}
function suitcase() { const L = []; for (let x = -3; x <= 3; x++) for (let y = 0; y < 8; y++) for (let z = -1; z <= 1; z++) L.push([x, y, z, (x + y) % 2 ? '#2f5fb8' : '#2a56a8']);
  [[-1, 0x3cb371], [0, 0xffffff], [1, 0xd62839]].forEach(([dx, c]) => { for (let y = 3; y <= 5; y++) L.push([dx, y, 1.6, '#' + c.toString(16).padStart(6, '0'), 1, 1, 0.3]); }); L.push([0, 4.05, 1.8, '#8a5a2b', 0.6, 0.6, 0.2], [0, 3.65, 1.8, '#3c8a50', 0.7, 0.2, 0.2]);
  for (let x = -1; x <= 1; x++) L.push([x, 8.5, 0, '#222', 1, 1, 0.6]); L.push([-1, 8, 0, '#222'], [1, 8, 0, '#222']);
  const m = colorBlocks(L, 0.09, { roughness: 0.5 }); shadows(m); return m; }
const BUDDY = { ...BOY, isBoy: true, pal: { ...BOY.pal, H: '#5a3a22', K: '#2f6b3a', G: '#285a32', B: '#e8e8e8', O: '#ffd23f', P: '#3a3a44', p: '#30303a' } };

// VC. Le mandé seguimiento… después de rogar tres meses por su contacto
SC.vC = {
  build() {
    const s = newScene(0.45), c = cam(38); s.add(new THREE.HemisphereLight('#8f8ad8', '#3a2a20', 0.7)); sun(s, '#b9c8ff', 0.9, V(4, 7, 6), 8);
    roomSet(s, 'night'); const lamp = new THREE.PointLight('#ffb766', 6, 7, 1.6); lamp.position.set(-1.8, 2.2, 1.2); s.add(lamp);
    this.boy = buildChar(BOY); this.boy.G.position.set(-0.8, 0, 1.0); this.boy.G.rotation.y = 0.5; s.add(this.boy.G); shadows(this.boy.G);
    this.ph = bigPhone(s); this.ph.PH.position.set(0.8, 0, 0.6); this.ph.PH.rotation.y = -0.35;
    Object.assign(this, { s, c });
  },
  screen(t) {
    const E = this.E, x = this.ph.x;
    if (t < E.contact) { phHead(x, 'Instagram'); phAvatar(x, 130, 140, 46); x.fillStyle = '#111'; x.font = `800 20px ${FONT}`; x.textAlign = 'center'; x.fillText('♥ ella ♥', 130, 216);
      x.font = `500 14px ${FONT}`; x.fillStyle = '#666'; x.fillText('publicaciones · seguidores', 130, 240);
      const sent = t > E.follow; x.fillStyle = sent ? '#efefef' : '#3797f0'; x.beginPath(); x.roundRect(40, 262, 180, 42, 10); x.fill(); x.fillStyle = sent ? '#111' : '#fff'; x.font = `800 17px ${FONT}`; x.fillText(sent ? 'Solicitud enviada' : 'Seguir', 130, 289);
      if (t > E.follow - 0.3 && t < E.follow + 0.3) { x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.arc(150, 300, 22, 0, 7); x.fill(); }
      for (let i = 0; i < 6; i++) { x.fillStyle = ['#ffd6e6', '#cfe8ff', '#fff2b0', '#d8f5d0', '#e8d8ff', '#ffe0c8'][i]; x.fillRect(8 + (i % 3) * 82, 322 + Math.floor(i / 3) * 74, 78, 70); }
    } else { phHead(x, 'Contactos'); x.font = `600 17px ${FONT}`; x.textAlign = 'left'; ['Abuela', 'Mamá', '♥ ella ♥', 'Profe', 'Tío'].forEach((n, i) => { const hl = i === 2; x.fillStyle = hl ? '#ffe3f0' : '#ffffff'; x.fillRect(0, 76 + i * 56, 260, 54); x.fillStyle = hl ? '#e8207a' : '#bbb'; x.beginPath(); x.arc(34, 103 + i * 56, 16, 0, 7); x.fill(); x.fillStyle = '#111'; x.fillText(n, 62, 109 + i * 56); x.fillStyle = '#eee'; x.fillRect(0, 130 + i * 56, 260, 1); });
      x.fillStyle = '#e8207a'; x.font = `700 14px ${FONT}`; x.fillText('¡por fin lo tengo!', 62, 128 + 2 * 56 - 2); }
    this.ph.stex.needsUpdate = true;
  },
  update(t) {
    const E = this.E; this.screen(t); const shrug = win(t, E.crees, null, 0.3), beg = win(t, E.beg[0], E.beg[1], 0.35, 0.35), pl = beg * (1.45 + Math.sin(t * 9) * 0.12);
    this.boy.pose({ armR: (0.15 + shrug * 0.9) * (1 - beg) - 0.2 * beg, armL: shrug * 0.9 * (1 - beg) - 0.2 * beg, armRx: -0.5 * (1 - shrug) * (1 - beg) - pl, armLx: -pl, headY: (-0.35 + Math.sin(t * 1.5) * 0.1) * (1 - beg), headX: 0.1 - 0.4 * beg, smile: t < E.beg[0] || t > E.crees });
    this.boy.G.position.set(-0.8, -0.42 * beg + (beg > 0.9 ? Math.abs(Math.sin(t * 4.5)) * 0.03 : 0), 1.0); this.boy.G.rotation.y = lerp(0.5, 0.2, beg); this.boy.legL.rotation.x = -Math.PI / 2 * beg; this.boy.legR.rotation.x = 0;
    const a = Math.sin(t * 0.3) * 0.12; this.c.position.set(0.1 + Math.sin(a) * 4, 2.2, 9.0); this.c.lookAt(0.05, 1.35, 0.6);
    this.hS = toScreen(V(-0.8, 2.4, 1.0), this.c); bloom.strength = 0.2; return this.c;
  },
  bg() { ctx.fillStyle = '#2d2a5a'; ctx.fillRect(0, 0, W, H); },
  fg(t) {
    const E = this.E, ck = win(t, E.cal, E.beg[0], 0.3, 0.3); if (ck > 0) { const months = ['SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE'], i = E.months.filter(m => t >= m).length - 1;
      calCard(200, 210, months[Math.max(0, i)], String(Math.max(1, i + 1)), ck * (1 + (i >= 0 ? 0.08 * Math.max(0, 1 - (t - E.months[i]) / 0.25) : 0)), 0.75); bigText(`${Math.max(1, i + 1)} ${i >= 1 ? 'meses' : 'mes'}…`, 200, 330, 40, ck, '#ffe08a'); }
    const [hx, hy] = this.hS; sayB('¿me pasas su contacto?', hx + 40, hy + 30, win(t, E.beg[0] + 0.1, E.porfa - 0.15, 0.25, 0.2), true, 30);
    [['¡porfa!', E.porfa, -150, -10], ['¡porfis!', E.porfa + 0.55, 170, -70], ['¡porfa porfa!', E.porfa + 1.1, 20, -150]].forEach(([w, t0, dx, dy]) => bigText(w, clamp(hx + dx, 130, W - 130), hy + dy, 38, win(t, t0, E.beg[1] - 0.1, 0.2, 0.3), '#ffe08a', '#ff3b6b', Math.sin(t0) * 0.12));
    pill('rogando por su contacto', W / 2, 230, win(t, E.porfa, E.beg[1] - 0.2), '#ff5fa2', 34);
    if (t > E.crees) { const [x, y] = this.hS; ctx.fillStyle = 'rgba(255,80,110,0.6)'; ctx.fillRect(x - 34, y + 62, 18, 9); ctx.fillRect(x + 12, y + 62, 18, 9); bigText('jeje', x + 90, y - 30, 40, (t - E.crees) / 0.3, '#ffe08a'); }
  },
};

// VApps. Mi viaje a México, la conversación que duraba… y me instalé Spotify y Snapchat
SC.vApps = {
  build() {
    const s = newScene(0.6), c = cam(38); s.add(new THREE.HemisphereLight('#fff1dc', '#6a5040', 0.95)); sun(s, '#fff1d6', 2.0, V(3, 7, 7), 8);
    roomSet(s, 'day'); this.boy = buildChar(BOY); this.boy.G.position.set(-0.6, 0, 1.0); this.boy.G.rotation.y = 0.5; s.add(this.boy.G); shadows(this.boy.G);
    this.suit = suitcase(); this.suit.position.set(-1.6, 0, 1.6); this.suit.rotation.y = 0.3; s.add(this.suit);
    this.ph = bigPhone(s); this.ph.PH.position.set(0.85, 0, 0.6); this.ph.PH.rotation.y = -0.35; Object.assign(this, { s, c });
  },
  screen(t) {
    const E = this.E, x = this.ph.x;
    if (t < E.chat) { phHead(x, 'Mi viaje'); x.fillStyle = '#fff7e0'; x.beginPath(); x.roundRect(16, 90, 228, 200, 16); x.fill(); x.strokeStyle = '#e8b84a'; x.lineWidth = 3; x.stroke();
      x.fillStyle = '#111'; x.font = `900 30px ${FONT}`; x.textAlign = 'center'; x.fillText('SUIZA', 130, 140); x.fillText('MÉXICO', 130, 262); pix(x, 130 - 4.5 * 6, 172, 6, ICONS.plane[0], { W: '#3797f0' }); x.font = `600 13px ${FONT}`; x.fillStyle = '#777'; x.fillText('pase de abordar', 130, 312); }
    else if (t < E.apps) { phHead(x, '♥ ella ♥', 'Activo ahora'); phChat(x, E.msgs, t); }
    else { phHead(x, 'Instalando…'); [['Spotify', E.spot, (c, cx, cy) => { c.fillStyle = '#1ed760'; c.beginPath(); c.arc(cx, cy, 30, 0, 7); c.fill(); c.fillStyle = '#ffffff'; c.fillRect(cx - 2, cy - 16, 6, 26); c.fillRect(cx + 4, cy - 16, 10, 6); c.fillRect(cx - 12, cy + 4, 14, 10); }],
      ['Snapchat', E.snap, (c, cx, cy) => { c.fillStyle = '#ffe14d'; c.beginPath(); c.roundRect(cx - 30, cy - 30, 60, 60, 14); c.fill(); c.fillStyle = '#ffffff'; c.strokeStyle = '#222'; c.lineWidth = 2.5; c.beginPath(); c.roundRect(cx - 18, cy - 14, 36, 24, 8); c.fill(); c.stroke(); c.beginPath(); c.moveTo(cx - 8, cy + 10); c.lineTo(cx - 12, cy + 18); c.lineTo(cx + 2, cy + 10); c.fill(); c.fillStyle = '#222'; c.fillRect(cx - 9, cy - 5, 4, 4); c.fillRect(cx + 5, cy - 5, 4, 4); }]].forEach(([n, t0, draw], i) => {
        const y = 130 + i * 150, k = clamp((t - t0) / 0.9, 0, 1); if (t < t0 - 0.4) return; draw(x, 60, y); x.fillStyle = '#111'; x.font = `800 19px ${FONT}`; x.textAlign = 'left'; x.fillText(n, 104, y - 6);
        x.fillStyle = '#e6e6e6'; x.beginPath(); x.roundRect(104, y + 8, 136, 12, 6); x.fill(); x.fillStyle = k < 1 ? '#3797f0' : '#3ccf5a'; x.beginPath(); x.roundRect(104, y + 8, Math.max(12, 136 * k), 12, 6); x.fill(); x.fillStyle = '#777'; x.font = `600 13px ${FONT}`; x.fillText(k < 1 ? 'instalando…' : '¡listo!', 104, y + 40); }); }
    this.ph.stex.needsUpdate = true;
  },
  update(t) {
    const E = this.E; this.screen(t); const shrug = win(t, E.meh, E.motivo, 0.3, 0.4), happy = t > E.bien;
    this.boy.pose({ armR: 0.15 + shrug * 0.9, armL: shrug * 0.9 + (t < E.chat ? 0.0 : 0), armRx: -0.6 * (1 - shrug), headY: -0.35 + Math.sin(t * 1.5) * 0.1, headX: 0.1, smile: shrug < 0.5, bob: happy ? Math.abs(Math.sin(t * 6)) * 0.05 : 0, baseY: 0 });
    const a = Math.sin(t * 0.3) * 0.12; this.c.position.set(Math.sin(a) * 4 - 0.25, 2.2, 9.4); this.c.lookAt(-0.25, 1.3, 0.8);
    this.hS = toScreen(V(-0.6, 2.4, 1.0), this.c); this.pS = toScreen(V(0.85, 2.6, 0.6), this.c); this.sS = toScreen(V(-1.6, 1.0, 1.6), this.c); bloom.strength = 0.2; return this.c;
  },
  bg() { ctx.fillStyle = '#6a5040'; ctx.fillRect(0, 0, W, H); },
  fg(t) {
    const E = this.E; nameTag('México', this.sS[0], this.sS[1] - 60, win(t, E.ticket, E.chat + 2));
    if (t > E.dura && t < E.apps) { const n = Math.floor((t - E.dura) * 6); bigText(`+${n * 7} mensajes`, this.pS[0], this.pS[1] - 40, 34, (t - E.dura) / 0.3, '#ffffff', '#3797f0'); }
    thinkB('meh…', this.hS[0], this.hS[1], win(t, E.meh, E.motivo - 0.2), 32);
    thinkB('…pero por ella, sí', this.hS[0], this.hS[1], win(t, E.motivo, E.bien + 1.0), 28);
    if (t > E.bien) { const [x, y] = this.pS, k = popK(t, E.bien); pixHeart(ctx, x - 28 * k, y - 60 + Math.sin(t * 4) * 6, Math.max(1, Math.round(8 * k))); heartRain(t, E.bien, 8, 23, x - 140, x + 140, y + 80, 220); }
    pill('♥ especial ♥', W / 2, 220, (t - E.especial) / 0.4, '#ff5fa2', 38);
  },
};

// VOut. Ese día ella salió con su amiga y yo con otra persona… "¿vas para la Bahnhof?"
SC.vOut = {
  build() {
    const s = newScene(0.3), c = cam(40); s.add(new THREE.HemisphereLight('#6a7ab8', '#303040', 0.7)); sun(s, '#9fb4ff', 0.7, V(4, 10, 5), 14);
    snowGround(s, 11, 8);
    const L = []; for (let x = -10; x <= 10; x += 4) { const h = 4 + (Math.abs(x) % 3), cl = ['#e8d8c0', '#f2c9a8', '#cfe0f0', '#f0e0a0'][Math.abs(x / 2) % 4]; for (let y = 0; y < h; y++) for (let dx = 0; dx < 3; dx++) L.push([x + dx, y + 0.5, -7, y > 0 && dx === 1 ? '#ffd27a' : cl]); for (let dx = -0.5; dx < 3.5; dx++) L.push([x + dx, h + 0.4, -7, '#ffffff', 1, 0.4, 1.4]); }
    for (const x of [-6, -1, 4, 8]) { for (let y = 0; y < 3; y++) L.push([x, y + 0.5, -1.5, '#2e2e33', 0.15, 1, 0.15]); L.push([x, 3.3, -1.5, '#ffe6a8', 0.4, 0.3, 0.4]); }
    s.add(colorBlocks(L, 1, { roughness: 0.85 }));
    [-6, -1, 4, 8].forEach(x => { const l = new THREE.PointLight('#ffcf80', 5, 7, 1.5); l.position.set(x, 3.0, -1.0); s.add(l); });
    const sc = document.createElement('canvas'); sc.width = 512; sc.height = 96; const x = sc.getContext('2d'); x.fillStyle = '#1f3f8a'; x.fillRect(0, 0, 512, 96); x.fillStyle = '#fff'; x.font = `900 64px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('BAHNHOF', 256, 52);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.56), new THREE.MeshBasicMaterial({ map: ctex(sc, false) })); sign.position.set(0.5, 5.6, -6.4); s.add(sign);
    this.girl = buildChar(GIRL); this.fr = buildChar(FRIEND); this.boy = buildChar(BOY); this.bud = buildChar(BUDDY); [this.girl, this.fr, this.boy, this.bud].forEach(ch => { s.add(ch.G); shadows(ch.G); });
    this.ph = giveHand(this.boy, phoneMesh()); Object.assign(this, { s, c });
  },
  update(t) {
    const E = this.E, talk = (ch, k, ph) => ch.pose({ smile: true, headX: Math.sin(t * 3 + ph) * 0.06, headY: k * 0.5, armR: Math.abs(Math.sin(t * 2 + ph)) * 0.3, bob: Math.abs(Math.sin(t * 2.5 + ph)) * 0.02, baseY: 0 });
    this.girl.G.position.set(-3.6, 0, 0.3); this.girl.G.rotation.y = 0.7; this.fr.G.position.set(-2.6, 0, 0.1); this.fr.G.rotation.y = -0.7; talk(this.girl, 0.3, 0); talk(this.fr, -0.3, 1);
    this.bud.G.position.set(4.4, 0, 0.3); this.bud.G.rotation.y = -0.7; talk(this.bud, -0.3, 2);
    const msg = t > E.buzz, jump = win(t, E.si2, null, 0.2); this.ph.visible = msg; this.boy.G.position.set(3.4, 0, 0.5); this.boy.G.rotation.y = msg ? 0.2 : 0.7;
    if (msg) this.boy.pose({ armRx: -1.3, headX: 0.35, smile: true, bob: jump > 0 ? Math.abs(Math.sin(t * 9)) * 0.18 : 0, baseY: 0, armL: jump * 2.6 }); else talk(this.boy, 0.3, 3);
    // cámara: vista general -> ella y su amiga -> él y su amigo -> él con el celular
    const P0 = [0.5, 5.5, 15, 0.5, 2.0], PG = [-3.1, 2.4, 7.4, -3.1, 1.3], PB = [3.9, 2.4, 7.4, 3.9, 1.3], PM = [3.0, 2.3, 5.4, 3.3, 1.5];
    const k1 = ease((t - E.ella + 1.2) / 1.4), k2 = ease((t - E.yo + 0.6) / 1.2), k3 = ease((t - E.buzz + 0.3) / 1.0);
    const v = [0, 1, 2, 3, 4].map(i => lerp(lerp(lerp(P0[i], PG[i], k1), PB[i], k2), PM[i], k3)); this.c.position.set(v[0] + Math.sin(t * 0.3) * 0.3, v[1], v[2]); this.c.lookAt(v[3], v[4], 0);
    this.gS = toScreen(V(-3.6, 2.3, 0.3), this.c); this.fS = toScreen(V(-2.6, 2.3, 0.1), this.c); this.bS = toScreen(V(3.4, 2.3, 0.5), this.c); this.uS = toScreen(V(4.4, 2.3, 0.3), this.c); this.sS = toScreen(V(0.5, 6.3, -6.4), this.c);
    bloom.strength = 0.2; return this.c;
  },
  bg(t) { cityNightBg(t); },
  fg(t) {
    const E = this.E; snow2D(t, 80, 0.7, 19);
    pill('antes de irme a México', W / 2, 230, win(t, E.antes, E.ella - 1), '#3797f0', 34);
    const g = win(t, E.ella, E.yo - 0.6), b = win(t, E.yo, E.buzz - 0.4);
    nameTag('ella', this.gS[0], this.gS[1] - 50, g); nameTag('su amiga', this.fS[0], this.fS[1] - 50, g);
    nameTag('yo', this.bS[0], this.bS[1] - 50, b); nameTag('otra persona', this.uS[0], this.uS[1] - 50, b);
    if (t > E.buzz && t < E.buzz + 1.2) { const [x, y] = this.bS; ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 5; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + 40, y + 150, 30 + i * 18 + ((t * 60) % 18), -2.4, -0.7); ctx.stroke(); } }
    chatFeed(E.msgs, t, 60, 420, 30);
    bigText('¡!', this.bS[0] + 70, this.bS[1] - 40, 64, win(t, E.si2, null, 0.2), '#ffe08a');
  },
};

// VLove. Maravillosa, bella, dulce… nos enamoramos al mismo tiempo
SC.vLove = {
  build() {
    const s = newScene(0.6), c = cam(38); s.add(new THREE.HemisphereLight('#ffd9b8', '#6a5a40', 0.95)); sun(s, '#ffc890', 2.4, V(-5, 7, 6), 9);
    ground(s, 8, 7); const F = [], r = rng(46); for (let i = 0; i < 120; i++) { const x = (r() - 0.5) * 12, z = -4 + r() * 7; F.push([x, 0.05, z, '#3f9b32', 0.04, 0.1, 0.04], [x, 0.13, z, ['#ff8fbf', '#ffffff', '#ffd23f', '#c86fd8'][i % 4], 0.14, 0.06, 0.14]); }
    for (let x = -2; x <= 0; x++) for (let z = -1; z <= 1; z++) F.push([x - 0.5, 0.25, z, (x + z) % 2 ? '#5fae3c' : '#4f9a32', 1, 0.5, 1]); s.add(colorBlocks(F, 1, { roughness: 0.7 }));
    this.girl = buildChar(GIRL); this.boy = buildChar(BOY); [this.girl, this.boy].forEach(ch => { s.add(ch.G); shadows(ch.G); }); Object.assign(this, { s, c });
  },
  update(t) {
    const E = this.E; this.girl.G.position.set(-0.85, 0.5, 0); this.girl.G.rotation.y = 0.35 + Math.sin(t * 0.8) * 0.1; this.boy.G.position.set(0.9, 0, 0.6); this.boy.G.rotation.y = -0.7;
    const both = t > E.mismo; this.girl.pose({ smile: true, headY: Math.sin(t * 0.9) * 0.15, armL: 0.2 + Math.sin(t * 1.4) * 0.05, armR: t > E.tres && t < E.mismo ? 2.4 : 0.2, baseY: 0.5, bob: both ? Math.abs(Math.sin(t * 5)) * 0.05 : 0 });
    this.boy.pose({ smile: true, headY: -0.35, headX: -0.1, armLx: t > E.amar ? -0.7 : 0, armRx: t > E.amar ? -0.7 : 0, armL: t > E.amar ? 0.4 : 0, armR: t > E.amar ? 0.4 : 0 });
    const a = Math.sin(t * 0.15) * 0.25; this.c.position.set(Math.sin(a) * 3, 2.4, lerp(9.4, 8.0, ease(t / 25))); this.c.lookAt(0, 1.45, 0.2);
    this.gS = toScreen(V(-0.85, 2.6, 0), this.c); this.bS = toScreen(V(0.9, 2.2, 0.6), this.c); bloom.strength = 0.25; return this.c;
  },
  bg(t) { const g = ctx.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#ff9e7a'); g.addColorStop(0.6, '#ffc9a0'); g.addColorStop(1, '#ffe3c0'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgba(255,244,200,0.7)'; ctx.fillRect(470, 380, 140, 140); },
  fg(t) {
    const E = this.E, [gx, gy] = this.gS, [bx, by] = this.bS; sparkles(t, gx, gy + 120, 170, 230, t > E.hermosa ? 22 : 10, 33);
    [['maravillosa', E.words[0], -150, -120, '#ff5fa2'], ['bella', E.words[1], 130, -60, '#c86fd8'], ['dulce', E.words[2], -170, 10, '#ff8a3d']].forEach(([w, t0, dx, dy, col]) => pill(w, clamp(gx + dx, 175, W - 175), gy + dy, win(t, t0, E.amar - 0.3, 0.35, 0.4), col, 36));
    if (t > E.amar) { const k = popK(t, E.amar), p = 1 + Math.sin(t * 8) * 0.08; pixHeart(ctx, bx - 28 * k * p, by - 90 + Math.sin(t * 3) * 6, Math.max(1, Math.round(8 * k * p))); }
    pill('ella: “3 semanas”', clamp(gx, 170, W - 170), gy - 150, win(t, E.tres, E.mismo - 0.4), '#7a3fa0', 30);
    if (t > E.mismo) { const k = popK(t, E.mismo), p = 1 + Math.sin(t * 8) * 0.08; pixHeart(ctx, gx - 28 * k * p, gy - 110 + Math.sin(t * 3 + 1) * 6, Math.max(1, Math.round(8 * k * p)));
      const ring = (t - E.mismo) / 0.8; if (ring < 1) { ctx.strokeStyle = `rgba(255,255,255,${1 - ring})`; ctx.lineWidth = 8; [[gx, gy - 80], [bx, by - 60]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 40 + ring * 160, 0, 7); ctx.stroke(); }); }
      pill('¡al mismo tiempo!', W / 2, 230, win(t, E.mismo + 0.3, E.hermosa - 1), '#ff3b6b', 36); }
    pill('hermosa', clamp(gx, 140, W - 140), gy - 150, (t - E.hermosa) / 0.4, '#ffb020', 46);
  },
};

// VBus. Vivía a hora y media… y los autobuses siempre van tarde
SC.vBus = {
  build() {
    const s = newScene(0.6), c = cam(40); s.add(new THREE.HemisphereLight('#dfeeff', '#8090a8', 1.0)); sun(s, '#fff1e0', 2.0, V(4, 10, 7), 14);
    this.world = new THREE.Group(); s.add(this.world); const L = [], r = rng(8);
    for (let x = -30; x <= 30; x++) { for (let z = -6; z <= 4; z++) L.push([x, -0.5, z, z >= 0 && z <= 1 ? ((x % 3 === 0 && z === 0) ? '#e8e8e8' : '#5d5d64') : ((x + z) % 2 ? '#ffffff' : '#eef4ff')]); }
    for (let x = -30; x <= 30; x += 5) { const tz = -3 - Math.floor(r() * 3), h = 3 + Math.floor(r() * 2); for (let y = 0; y < h; y++) L.push([x, y + 0.5, tz, '#5d4126']); for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { L.push([x + dx, h + 0.5, tz + dz, '#2f6b22']); L.push([x + dx, h + 1.5, tz + dz, Math.abs(dx) + Math.abs(dz) < 2 ? '#ffffff' : '#2f6b22']); } }
    this.world.add(colorBlocks(L, 1, { roughness: 0.9 }));
    const BL = [], GL = []; for (let x = 0; x < 14; x++) for (let y = 0; y < 5; y++) { const win2 = (y === 2 || y === 3) && x % 3 !== 0 && x > 0 && x < 13; (win2 ? GL : BL).push([x - 6.5, y, 0, win2 ? '#bfe6ff' : (y === 4 ? '#ffffff' : '#e04040'), 1, 1, 6]); }
    this.bus = new THREE.Group(); this.bus.add(colorBlocks(BL, 0.3, { roughness: 0.4 })); this.bus.add(colorBlocks(GL, 0.3, { roughness: 0.05, transparent: true, opacity: 0.35, depthWrite: false }));
    this.wheels = [-4.5, 4.5].map(x => { const w = colorBlocks([[0, 0, 0, '#222222', 1.6, 1.6, 6.4], [0, 0, 0, '#bbbbbb', 0.6, 0.6, 6.6]], 0.3); w.position.set(x * 0.3, -0.18, 0); this.bus.add(w); return w; });
    this.rider = buildChar(BOY); this.rider.G.scale.setScalar(0.55); this.rider.G.position.set(0.3, 0.05, 0.2); this.rider.G.rotation.y = 0.3; sitChar(this.rider); this.bus.add(this.rider.G);
    this.bus.position.set(0, 0.62, 0.5); s.add(this.bus); shadows(this.bus);
    // la parada (otra zona del mismo mundo)
    this.stop = new THREE.Group(); const SL = []; for (let x = -4; x <= 4; x++) for (let z = -3; z <= 3; z++) SL.push([x, -0.5, z, z >= 1 ? '#5d5d64' : ((x + z) % 2 ? '#ffffff' : '#eef4ff')]);
    for (let y = 0; y < 6; y++) SL.push([1.2, y * 0.5 + 0.25, -0.6, '#2e2e33', 0.12, 0.5, 0.12]); SL.push([-1.2, 1.3, -1.6, '#7d7d86', 0.12, 2.6, 0.12], [1.0, 1.3, -1.6, '#7d7d86', 0.12, 2.6, 0.12], [-0.1, 2.65, -1.4, '#bfe6ff', 2.6, 0.12, 1.2], [-0.1, 0.45, -1.6, '#8b5a34', 2.0, 0.1, 0.5]);
    this.stop.add(colorBlocks(SL, 1, { roughness: 0.8 }));
    const bc = document.createElement('canvas'); bc.width = 256; bc.height = 128; this.dx = bc.getContext('2d'); this.dtex = ctex(bc, false);
    const disp = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.65), new THREE.MeshBasicMaterial({ map: this.dtex })); disp.position.set(1.2, 3.25, -0.52); this.stop.add(disp);
    this.waiter = buildChar(BOY); this.waiter.G.position.set(0.2, 0, 0.1); this.stop.add(this.waiter.G); this.stop.position.set(60, 0, 0); s.add(this.stop); shadows(this.stop);
    Object.assign(this, { s, c });
  },
  update(t) {
    const E = this.E, atStop = t > E.stop;
    this.world.position.x = -((t * 9) % 5); this.wheels.forEach(w => w.rotation.z = -t * 12); this.bus.position.y = 0.62 + Math.abs(Math.sin(t * 9)) * 0.02;
    this.rider.pose({ smile: true, headY: 0.5 + Math.sin(t * 0.7) * 0.3, headX: 0.1 }); sitChar(this.rider);
    const late = t > E.tarde, x = this.dx; x.fillStyle = '#111'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#ffb020'; x.font = `800 30px ${FONT}`; x.textAlign = 'center'; x.fillText('BUS', 128, 40);
    x.fillStyle = late && Math.floor(t * 3) % 2 ? '#ff4040' : '#ffb020'; x.font = `900 36px ${FONT}`; x.fillText(t > E.siempre ? 'SIEMPRE' : late ? 'TARDE' : `${Math.max(1, 9 - Math.floor((t - E.stop) * 1.5))} min`, 128, 100); this.dtex.needsUpdate = true;
    this.waiter.pose({ smile: false, headX: late ? -0.2 : 0.3, headY: Math.sin(t * 1.3) * 0.4, armLx: late ? 0 : -1.2, armL: late ? 0.5 : 0, armR: late ? 0.5 : 0 }); this.waiter.legR.rotation.x = Math.abs(Math.sin(t * 7)) * -0.25;
    if (!atStop) { const a = Math.sin(t * 0.3) * 0.2; this.c.position.set(Math.sin(a) * 2, 2.8, 12.8); this.c.lookAt(0, 1.2, 0.4); }
    else { const a = Math.sin(t * 0.3) * 0.15; this.c.position.set(60.2 + Math.sin(a) * 2, 2.3, 7.8); this.c.lookAt(60.1, 1.5, -0.4); }
    this.bS = toScreen(V(0, 2.4, 0.5), this.c); this.wS = toScreen(V(60.2, 2.3, 0.1), this.c); bloom.strength = 0.15; this.thr = 0.95; return this.c;
  },
  bg(t) { const g = ctx.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#7fb0ee'); g.addColorStop(1, '#dcebff'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const r = rng(17); ctx.fillStyle = '#b8c8e0'; ctx.beginPath(); ctx.moveTo(0, 900); let x = -(((t > this.E.stop ? 0 : t) * 30) % 96), y = 520; while (x < W + 96) { ctx.lineTo(x, y); x += 48; ctx.lineTo(x, y); y = clamp(y + (r() < 0.5 ? -48 : 48), 380, 700); } ctx.lineTo(W, 900); ctx.fill(); },
  fg(t) {
    const E = this.E; snow2D(t, 40, 0.5, 29);
    if (t < E.stop) { pill('¡primera cita!', W / 2, 220, win(t, E.cita, E.sorpresa - 0.3), '#ff5fa2', 36); bigText('¡!', this.bS[0] + 90, this.bS[1] - 120, 64, win(t, E.sorpresa, E.hora - 0.3), '#ffe08a');
      clock2D(W / 2, 260, 70, (t - E.hora) * 22, (t - E.hora) * 2, win(t, E.hora, E.stop - 0.3, 0.4, 0.3), '1 h 30 de mi casa'); bigText('¿?', W / 2 + 110, 210, 48, win(t, E.algo, E.stop - 0.3), '#ffffff'); }
    else { thinkB('¿y el bus…?', this.wS[0], this.wS[1], win(t, E.stop + 0.6, E.tarde - 0.2), 30); bigText('¡siempre tarde!', W / 2, 250, 52, win(t, E.siempre, null, 0.3), '#ff4040', '#ffffff', -0.06); }
  },
};

/* ---- más ayudantes para las escenas nuevas ---- */
function signMesh(txt, w, h, bg = '#1f3f8a', fg = '#ffffff', fs = 64) {
  const sc = document.createElement('canvas'); sc.width = 512; sc.height = Math.max(32, Math.round(512 * h / w)); const x = sc.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, sc.width, sc.height); x.fillStyle = fg; x.font = `900 ${fs}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 256, sc.height / 2 + 4);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: ctex(sc, false) }));
}
// cámara por puntos clave: keys = [[t, [px, py, pz, lx, ly, lz], duración?], ...]
function camPath(c, t, keys, sway = 0.25) {
  let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
  let v = keys[i][1]; if (i > 0) { const k = ease((t - keys[i][0]) / (keys[i][2] || 1.2)); v = keys[i - 1][1].map((a, j) => lerp(a, keys[i][1][j], k)); }
  c.position.set(v[0] + Math.sin(t * 0.3) * sway, v[1], v[2]); c.lookAt(v[3], v[4], v[5]); return c;
}
function pivoted(m, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); m.position.set(-x, -y, -z); g.add(m); return g; }
function flowerRing(ch, Y = 7.3) { const L = [], R = 4.6;
  for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const tx = nz, tz = nx;
    [-2.6, 0, 2.6].forEach(u => { const x = nx * R + tx * u, z = nz * R + tz * u; L.push([x + nx * 0.3, Y, z + nz * 0.3, '#f2c14e', nx ? 0.6 : 0.9, 0.9, nz ? 0.6 : 0.9]);
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => L.push([x + tx * a * 0.95, Y + b * 0.95, z + tz * a * 0.95, '#ffffff', nx ? 0.5 : 0.95, 0.95, nz ? 0.5 : 0.95])); });
    [-1.3, 1.3].forEach(u => L.push([nx * R + tx * u, Y - 0.6, nz * R + tz * u, '#4f9a32', nx ? 0.4 : 0.8, 0.6, nz ? 0.4 : 0.8])); }
  const m = colorBlocks(L, P, { roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.08 }); ch.head.add(m); return m; }
function popCrown(ch) { const m = flowerRing(ch); ch.head.remove(m); const g = pivoted(m, 0, 7.3 * P, 0); ch.head.add(g); g.visible = false; return g; }
function popShow(g, t, t0, d = 0.45) { g.visible = t > t0; g.scale.setScalar(popK(t, t0, d)); }
function rainbow2D(cx, cy, R, a = 1) { if (a <= 0) return; const cols = ['#ff5a5a', '#ffa83a', '#ffe14d', '#5fd36a', '#4fa8ff', '#9a6bff']; ctx.save(); ctx.globalAlpha = a;
  cols.forEach((c, i) => { ctx.fillStyle = c; const rr = R - i * 14; for (let k = 0; k <= 90; k++) { const an = Math.PI + k / 90 * Math.PI; ctx.fillRect(Math.round((cx + Math.cos(an) * rr) / 7) * 7, Math.round((cy + Math.sin(an) * rr) / 7) * 7, 15, 15); } }); ctx.restore(); }
function fireworks(t, t0, n = 6, seed = 5, y0 = 120, y1 = 520) {
  if (t < t0) return; const r = rng(seed); ctx.save();
  for (let i = 0; i < n; i++) { const st = t0 + r() * 3.0, x = 80 + r() * (W - 160), y = y0 + r() * (y1 - y0), per = 2.2 + r(), col = ['#ff5fa2', '#ffd23f', '#5fd3ff', '#ffffff', '#b98cff'][i % 5]; let d = t - st; if (d < 0) continue; d %= per;
    if (d < 0.45) { ctx.globalAlpha = 1; ctx.fillStyle = '#fff3c4'; ctx.fillRect(x - 3, y + (1 - d / 0.45) * 300, 6, 14); continue; }
    const e = d - 0.45, k = ease(e / 0.6); ctx.globalAlpha = Math.max(0, 1 - e / 1.4); ctx.fillStyle = col;
    for (let j = 0; j < 16; j++) { const an = j / 16 * 6.283, rr = 20 + k * 110; ctx.fillRect(Math.round(x + Math.cos(an) * rr) - 4, Math.round(y + Math.sin(an) * rr + e * e * 30) - 4, 8, 8); } }
  ctx.restore();
}
function tiara(ch) { const L = []; for (let i = -4; i <= 4; i++) L.push([i, 9.3, 3.0, '#f2c14e', 1, 0.8, 0.6]);
  [[-3, 1], [0, 2], [3, 1]].forEach(([x, h]) => { for (let y = 0; y < h; y++) L.push([x, 10.1 + y, 3.0, '#f2c14e', 1, 1, 0.6]); L.push([x, 10.1 + h, 3.0, '#ff6fae', 1, 1, 0.7]); });
  const m = colorBlocks(L, P, { roughness: 0.25, metalness: 0.6, emissive: '#7a5a10', emissiveIntensity: 0.35 }); const g = pivoted(m, 0, 9.8 * P, 3 * P); g.visible = false; ch.head.add(g); return g; }
function lei(ch) { const L = []; for (let i = 0; i < 14; i++) { const an = i / 14 * Math.PI * 2; L.push([Math.cos(an) * 4.9, 23, Math.sin(an) * 2.9, ['#ff8fbf', '#ffffff', '#ffd23f'][i % 3], 1.4, 1.4, 1.4]); }
  const m = colorBlocks(L, P, { roughness: 0.5 }); const g = pivoted(m, 0, 23 * P, 0); g.visible = false; ch.G.add(g); return g; }
function ringBox() {
  const G = new THREE.Group(); G.add(colorBlocks([[0, 0, 0, '#a50f2a', 4, 2.4, 4]], 0.05, { roughness: 0.8 }));
  const lid = new THREE.Group(); lid.position.set(0, 0.06, -0.1); lid.add(colorBlocks([[0, 0.6, 2, '#b8102e', 4, 1.2, 4]], 0.05, { roughness: 0.8 })); G.add(lid);
  const ring = colorBlocks([[-1, 0, 0, '#f2c14e'], [1, 0, 0, '#f2c14e'], [0, 1, 0, '#f2c14e'], [0, -1, 0, '#f2c14e'], [0, 2.1, 0, '#c8f6ff', 1.3, 1.3, 1.3]], 0.025, { roughness: 0.15, metalness: 0.7, emissive: '#806020', emissiveIntensity: 0.4 });
  ring.position.set(0, 0.1, 0.02); G.add(ring); G.userData.lid = lid; shadows(G); return G;
}
function scissors() { const G = new THREE.Group(); const bl = z => { const g = new THREE.Group(); g.position.z = z; g.add(colorBlocks([[-2.6, 0, 0, '#ff5fa2', 2.4, 2.0, 0.8], [2.4, 0, 0, '#dfe4ec', 4.8, 0.8, 0.5]], 0.04, { roughness: 0.25, metalness: 0.6 })); G.add(g); return g; };
  G.userData.a = bl(0); G.userData.b = bl(0.025); return G; }
function messyHair(ch, seed = 3) { const r = rng(seed), L = []; for (let i = 0; i < 70; i++) L.push([Math.floor(r() * 10) - 4.5, 8.5 + Math.floor(r() * 2.5), Math.floor(r() * 10) - 4.5, r() < 0.5 ? '#1d1512' : '#2a201b']);
  for (let i = 0; i < 30; i++) { const s = r() < 0.5 ? -1 : 1; L.push([s * (4.5 + Math.floor(r() * 1.5)), 3 + Math.floor(r() * 6), Math.floor(r() * 8) - 4.5, '#1d1512']); }
  const m = colorBlocks(L, P, { roughness: 0.9 }); m.userData.n = L.length; ch.head.add(m); return m; }
function duck(green) { const body = green ? '#8b6b4a' : '#ffffff', L = vox(3, 2, 2, (x, y) => y < -1 ? (green ? '#6b5038' : '#e6e6e6') : body).map(p => [p[0], p[1] + 2, p[2], p[3]]);
  vox(1.5, 1.5, 1.5, () => green ? '#2e7d32' : '#ffffff').forEach(p => L.push([p[0] + 2.5, p[1] + 5, p[2], p[3]]));
  L.push([4.6, 4.8, 0, '#ff9a1a', 1.4, 0.6, 1], [3.4, 5.6, 1.4, '#111111', 0.6, 0.6, 0.4], [3.4, 5.6, -1.4, '#111111', 0.6, 0.6, 0.4], [-3.6, 3, 0, body]);
  const G = new THREE.Group(); G.add(colorBlocks(L, 0.06, { roughness: 0.6 })); shadows(G); return G; }
function sheep3D() {
  const L = vox(3, 2.5, 4, (x, y, z) => (x + y + z) % 2 ? '#f6f6fa' : '#e6e6ee').map(p => [p[0], p[1] + 5, p[2], p[3]]);
  for (const [x, z] of [[-1.5, -2.5], [1.5, -2.5], [-1.5, 2.5], [1.5, 2.5]]) for (let y = 0; y < 3; y++) L.push([x, y + 0.5, z, '#3a3a40']);
  vox(2, 2, 2, () => '#f6f6fa').forEach(p => L.push([p[0], p[1] + 7, p[2] + 5, p[3]]));
  L.push([-1, 7.5, 7.2, '#111111'], [1, 7.5, 7.2, '#111111'], [0, 6.3, 7.2, '#ff8fa8'], [-1.8, 6.6, 7.0, '#ffb3c6'], [1.8, 6.6, 7.0, '#ffb3c6'], [-2.8, 8, 5, '#ffb3c6', 1.4, 0.8, 1], [2.8, 8, 5, '#ffb3c6', 1.4, 0.8, 1]);
  const G = new THREE.Group(); G.add(colorBlocks(L, 0.05, { roughness: 0.9 })); shadows(G); return G;
}
// la familia completa (los hijos del juego de pixel art, la ranita, el osito y la ovejita)
function family(k = 1) {
  const F = { goat: spriteVox(HIJOS.goat, 0.05 * k, 4), teddy: spriteVox(HIJOS.teddy, 0.07 * k, 5), uni: spriteVox(HIJOS.uni, 0.05 * k, 5), pato: spriteVox(HIJOS.pato, 0.05 * k, 4), frog: buildFrog(), bear: buildBear().G, sheep: sheep3D() };
  const tail = spriteVox(HIJOS.patoTail, 0.045 * k, 2); tail.position.set(-0.85 * k, 0.15 * k, -0.02); F.pato.add(tail);
  F.frog.scale.setScalar(k); F.bear.scale.setScalar(1.3 * k); F.sheep.scale.setScalar(1.2 * k); return F;
}
// parque con banca (como el del principio)
function parkSet(s) {
  ground(s, 8, 7);
  const PT = []; for (let x = -8; x <= 8; x++) for (let z = 1; z <= 2; z++) PT.push([x, 0.02, z + 0.4, (x + z) % 2 ? '#b8a88a' : '#c9b99a', 1, 0.06, 1]);
  const BN = []; for (let i = -6; i <= 6; i++) BN.push([i * 0.2, 0.5, 0, (i % 2) ? '#a0703f' : '#8b5a34', 0.19, 0.08, 0.7]);
  for (let i = -6; i <= 6; i++) BN.push([i * 0.2, 0.95, -0.36, (i % 2) ? '#a0703f' : '#8b5a34', 0.19, 0.5, 0.06]);
  [-1.1, 1.1].forEach(x => BN.push([x, 0.23, 0.25, '#2e2e33', 0.1, 0.46, 0.1], [x, 0.23, -0.25, '#2e2e33', 0.1, 0.46, 0.1], [x, 0.7, -0.34, '#2e2e33', 0.1, 0.5, 0.1]));
  for (let y = 0; y < 3.6; y += 0.4) BN.push([2.3, y + 0.2, -1.2, '#2e2e33', 0.16, 0.4, 0.16]); BN.push([2.3, 3.75, -1.2, '#fff3c4', 0.45, 0.35, 0.45]);
  const r = rng(14); for (let i = 0; i < 16; i++) { const x = (r() - 0.5) * 9, z = -1.5 - r() * 3; BN.push([x, 0.12, z, '#3f9b32', 0.08, 0.24, 0.08], [x, 0.3, z, ['#ff5a7a', '#ffd23f', '#ffffff', '#c86fd8'][i % 4], 0.18, 0.14, 0.18]); }
  s.add(colorBlocks(PT, 1, { roughness: 0.9 })); s.add(colorBlocks(BN, 1, { roughness: 0.6 }));
}

// VFairy. Todo parecía un cuento de hadas
SC.vFairy = {
  build() {
    const s = newScene(0.7), c = cam(40); s.add(new THREE.HemisphereLight('#ffe0f4', '#a07ab0', 1.0)); sun(s, '#fff0f6', 2.2, V(4, 9, 7), 10);
    const L = [], r = rng(31), pink = (a, b) => (a + b) % 2 ? '#ffb3d1' : '#ffa3c6', roof = k => k % 2 ? '#a05cd8' : '#8a48c8';
    for (let x = -7; x <= 7; x++) for (let z = -8; z <= 5; z++) { const e = (x / 7.5) ** 2 + ((z + 1.5) / 6.8) ** 2; if (e > 1) continue; L.push([x, -0.5, z, (x + z) % 2 ? '#7fd36a' : '#6cc45a']); const d = Math.floor((1 - e) * 5); for (let y = 1; y <= d; y++) L.push([x, -0.5 - y, z, y === 1 ? '#8b5a34' : '#8a8a96']); }
    for (let x = -3; x <= 3; x++) for (let y = 0; y < 4; y++) { L.push([x, y + 0.5, -2, x === 0 && y < 2 ? '#8b5a34' : (y === 2 && Math.abs(x) === 2 ? '#8fd3ff' : pink(x, y))]); L.push([x, y + 0.5, -5, pink(x, y)]); }
    for (let z = -4; z <= -3; z++) for (const x of [-3, 3]) for (let y = 0; y < 4; y++) L.push([x, y + 0.5, z, pink(z, y)]);
    for (let x = -3; x <= 3; x += 2) L.push([x, 4.5, -2, pink(x, 4)]);
    [[-4, -1.5], [4, -1.5], [-4, -5.5], [4, -5.5]].forEach(([tx, tz]) => { for (let y = 0; y < 6; y++) for (let dx = 0; dx <= 1; dx++) for (let dz = 0; dz <= 1; dz++) L.push([tx + dx - 0.5, y + 0.5, tz + dz - 0.5, y === 4 && dz === 1 ? '#8fd3ff' : pink(dx + y, dz)]);
      for (let k = 0; k < 4; k++) { const w = 2.8 - k * 0.65; L.push([tx, 6.35 + k * 0.7, tz, roof(k), w, 0.7, w]); } L.push([tx, 9.4, tz, '#ffd23f', 0.2, 0.8, 0.2], [tx + 0.35, 9.6, tz, '#ff5fa2', 0.5, 0.35, 0.1]); });
    for (let y = 0; y < 8; y++) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) L.push([dx, y + 0.5, -3.5 + dz, y === 6 && dz === 1 && dx === 0 ? '#8fd3ff' : pink(dx + y, dz)]);
    for (let k = 0; k < 5; k++) { const w = 3.8 - k * 0.72; L.push([0, 8.4 + k * 0.8, -3.5, roof(k), w, 0.8, w]); } L.push([0, 12.6, -3.5, '#ffd23f', 0.25, 1.0, 0.25]);
    for (let i = 0; i < 70; i++) { const x = (r() - 0.5) * 13, z = -1 + r() * 5.5; if ((x / 7.5) ** 2 + ((z + 1.5) / 6.8) ** 2 > 0.9) continue; L.push([x, 0.08, z, ['#ff8fbf', '#ffffff', '#ffd23f', '#c86fd8'][i % 4], 0.25, 0.16, 0.25]); }
    this.grp = new THREE.Group(); s.add(this.grp); const isl = colorBlocks(L, 0.5, { roughness: 0.7 }); this.grp.add(isl); shadows(isl);
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); [this.boy, this.girl].forEach(ch => { ch.G.scale.setScalar(0.5); this.grp.add(ch.G); shadows(ch.G); }); tiara(this.girl).visible = true;
    Object.assign(this, { s, c });
  },
  update(t) {
    this.grp.position.y = Math.sin(t * 1.2) * 0.08;
    this.girl.G.position.set(-0.3, 0, 1.4); this.boy.G.position.set(0.3, 0, 1.4); this.girl.G.rotation.y = 0.15; this.boy.G.rotation.y = -0.15;
    this.girl.pose({ smile: true, armR: 0.35, armL: 0.15, headY: 0.2 + Math.sin(t * 2) * 0.05 }); this.boy.pose({ smile: true, armL: 0.35, armR: 0.15, headY: -0.2 });
    this.c.position.set(Math.sin(t * 0.25) * 0.8, lerp(1.4, 1.7, t / 4), lerp(11.0, 9.4, ease(t / 4))); this.c.lookAt(0, 2.4, -1);
    this.cS = toScreen(V(0, 4.5, -1.75), this.c); this.hS = toScreen(V(0, 1.2, 1.4), this.c); bloom.strength = 0.35; return this.c;
  },
  bg(t) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffb8e0'); g.addColorStop(0.55, '#e8d0ff'); g.addColorStop(1, '#c8e8ff'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    rainbow2D(W / 2, 760, 420, 0.8); const r = rng(9); for (let i = 0; i < 7; i++) { const x = ((r() * W + t * 18) % (W + 300)) - 150, y = 200 + r() * 700; ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(Math.round(x), Math.round(y), (3 + Math.floor(r() * 4)) * 30, 30); ctx.fillRect(Math.round(x) + 30, Math.round(y) - 22, 60, 22); } },
  fg(t) { const E = this.E; sparkles(t, this.cS[0], this.cS[1], 300, 260, 18, 61); const [hx, hy] = this.hS; pixHeart(ctx, hx - 21, hy - 140 + Math.sin(t * 3) * 6, 6);
    pill('un cuento de hadas', W / 2, 200, win(t, E.cuento, null, 0.4), '#c86fd8', 38); },
};

// VNovio. No era un gran novio… pero me gustaba hacerla feliz: mi bebecita, mi princesita, mi niña
SC.vNovio = {
  build() {
    const s = newScene(0.6), c = cam(36); s.add(new THREE.HemisphereLight('#ffe8c8', '#5a7a30', 0.95)); sun(s, '#ffe2b0', 2.4, V(5, 8, 6), 8); parkSet(s);
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); [this.boy, this.girl].forEach(ch => { s.add(ch.G); shadows(ch.G); }); this.tia = tiara(this.girl);
    Object.assign(this, { s, c });
  },
  update(t) {
    const E = this.E, walkK = clamp((t - E.pero) / 1.8, 0, 1), up = ease((t - E.pero - 1.4) / 0.5), happy = t > E.feliz;
    const bx = lerp(0.35, 0.5, up); this.boy.G.position.set(bx, lerp(-0.2, 0, up), lerp(-0.02, 0.45, up)); this.boy.G.rotation.y = lerp(0, -0.55, up);
    this.boy.pose({ headX: lerp(0.4, -0.05, ease((t - E.pero) / 0.6)), headY: t > E.pero ? -0.35 * (1 - up) : 0, smile: t > E.pero + 0.8, armRx: lerp(-0.5, 0, up), armLx: lerp(-0.5, 0, up) + (happy ? -0.5 : 0), armL: happy ? 0.5 : 0 });
    this.boy.legL.rotation.x = this.boy.legR.rotation.x = lerp(-Math.PI / 2, 0, up);
    const gx = lerp(-4.2, -0.6, ease(walkK)); this.girl.G.visible = t > E.pero - 0.2; this.girl.G.position.set(gx, 0, 0.55); this.girl.G.rotation.y = walkK < 1 ? Math.PI / 2 : 0.45;
    this.girl.pose({ walk: walkK < 1 ? t * 9 : 0, smile: true, armL: happy ? 2.4 + Math.sin(t * 9) * 0.25 : 0.1, armR: happy ? 2.4 + Math.sin(t * 9 + 1) * 0.25 : 0.1, bob: happy && t < E.beb ? Math.abs(Math.sin(t * 8)) * 0.12 : 0, baseY: 0, headY: t > E.beb ? 0.25 : 0 });
    popShow(this.tia, t, E.prin);
    const a = Math.sin(t * 0.3) * 0.08, zoom = ease((t - E.beb + 0.8) / 1.5);
    this.c.position.set(Math.sin(a) * 3 * (1 - 0.5 * zoom) + lerp(0, -0.1, zoom), lerp(1.75, 1.9, zoom), lerp(6.8, 6.1, zoom)); this.c.lookAt(lerp(0, -0.1, zoom), lerp(1.05, 1.3, zoom), lerp(0.2, 0.35, zoom));
    this.bS = toScreen(V(bx, up > 0.5 ? 2.3 : 1.65, 0.1), this.c); this.gS = toScreen(V(gx, 2.3, 0.55), this.c); bloom.strength = 0.2; return this.c;
  },
  bg(t) { SC.h0.bg(t); },
  fg(t) {
    const E = this.E, [bx, by] = this.bS, [gx, gy] = this.gS;
    grayCloud(bx, by - 170, win(t, E.sad[0], E.sad[1], 0.4, 0.6), t);
    const ba = win(t, E.noGran, E.beb - 0.4, 0.3, 0.4); if (ba > 0) { const fillN = t < E.feliz ? 3 : Math.min(10, 3 + Math.floor((t - E.feliz) * 10)); ctx.save(); ctx.globalAlpha = ba; ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.roundRect(W / 2 - 250, 150, 500, 110, 18); ctx.fill();
      ctx.font = `800 28px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText('nivel de novio', W / 2, 188); for (let i = 0; i < 10; i++) pixHeart(ctx, W / 2 - 233 + i * 47, 207, 5, i < fillN ? '#ff3b6b' : '#5a5a66', i < fillN ? '#ffd1dc' : '#7a7a86'); ctx.restore(); }
    if (t > E.feliz) heartRain(t, E.feliz, 10, 21, gx - 160, gx + 160, gy + 40, 240);
    [['mi bebecita', E.beb, '#ff5fa2'], ['mi princesita', E.prin, '#c86fd8'], ['mi niña', E.nina, '#ff8a3d']].forEach(([w, t0, col], i) => pill(w, clamp(gx + [-60, 90, -40][i], 150, W - 150), gy - 130 - i * 92, win(t, t0, null, 0.35), col, 36));
    if (t > E.prin) sparkles(t, gx, gy - 30, 90, 60, 8, 51);
  },
};

// VRiver. Una cita junto a la Bahnhof: el río, los patos y las florecitas en el pelo
SC.vRiver = {
  build() {
    const s = newScene(0.6), c = cam(40); s.add(new THREE.HemisphereLight('#bfe6ff', '#6a8a40', 0.95)); sun(s, '#fff1d6', 2.6, V(5, 10, 7), 12);
    const L = [], r = rng(52);
    for (let x = -12; x <= 12; x++) { for (let z = -2; z <= 6; z++) L.push([x, -0.5, z, (x * 3 + z) % 4 ? '#5fae3c' : '#559f35']); for (let z = -6; z <= -3; z++) L.push([x, -1.2, z, '#3d6fa8']); for (let z = -14; z <= -7; z++) L.push([x, -0.5, z, (x + z) % 3 ? '#5fae3c' : '#4f9a32']); }
    for (let x = -12; x <= 12; x++) for (const z of [-2.6, -6.4]) L.push([x, -0.75, z, '#8a8a96', 1, 0.5, 0.2]);
    for (let x = -6; x <= -1; x++) for (let y = 0; y < 5; y++) for (let z = -11; z <= -8; z++) { if (z > -11 && z < -8 && x > -6 && x < -1) continue; L.push([x, y + 0.5, z, z === -8 && y >= 1 && y <= 2 && x % 2 ? '#bfe6ff' : (y < 2 && z === -8 && x === -4 ? '#5a3a22' : '#e8d8c0')]); }
    for (let x = -6.5; x <= -0.5; x += 1) L.push([x, 5.25, -9.5, '#5d5d64', 1, 0.5, 4.4]);
    [[3, -10], [7, -9], [10, -12], [-9, -10], [-12, -8]].forEach(([tx, tz]) => { for (let y = 0; y < 3; y++) L.push([tx, y + 0.5, tz, '#6b4a2c']); for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (let dy = 0; dy < 2; dy++) L.push([tx + dx, 3.5 + dy, tz + dz, (dx + dz + dy) % 2 ? '#3f8f2f' : '#4a9f38']); });
    for (let i = 0; i < 150; i++) { const x = (r() - 0.5) * 16, z = -1.6 + r() * 6; L.push([x, 0.05, z, '#3f9b32', 0.04, 0.1, 0.04], [x, 0.12, z, '#ffffff', 0.16, 0.04, 0.16], [x, 0.14, z, '#f2c14e', 0.06, 0.04, 0.06]); }
    s.add(colorBlocks(L, 1, { roughness: 0.8 }));
    this.wat = new THREE.Mesh(new THREE.BoxGeometry(25, 0.05, 4.2), phys({ color: '#5fb8f0', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.55, depthWrite: false })); this.wat.position.set(0, -0.3, -4.5); s.add(this.wat);
    const sign = signMesh('BAHNHOF', 2.6, 0.5); sign.position.set(-3.5, 4.4, -7.45); s.add(sign);
    this.ducks = [[duck(true), 0.6, -3.8, 0.22], [duck(false), 1.6, -4.4, 0.22], [duck(false), 2.3, -3.6, 0.22], [duck(true), 3.6, -4.9, -0.18], [duck(false), 4.4, -4.3, -0.18]];
    this.ducks.forEach(([g]) => s.add(g));
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); [this.boy, this.girl].forEach(ch => { s.add(ch.G); shadows(ch.G); });
    this.cg = popCrown(this.girl); this.cb = popCrown(this.boy); this.lg = lei(this.girl); this.lb = lei(this.boy);
    Object.assign(this, { s, c });
  },
  update(t) {
    const E = this.E, wk = clamp(t / 4.2, 0, 1), walking = wk < 1, dx = lerp(5.5, 0, ease(wk));
    this.wat.position.y = -0.3 + Math.sin(t * 1.5) * 0.015;
    this.ducks.forEach(([g, x0, z, sp], i) => { const x = ((x0 + t * sp + 7) % 14 + 14) % 14 - 7; g.position.set(x, -0.36 + Math.sin(t * 2 + i) * 0.02, z); g.rotation.y = sp > 0 ? 0 : Math.PI; g.rotation.z = Math.sin(t * 2 + i) * 0.05; });
    this.girl.G.position.set(-1.15 + dx, 0, 1.0); this.boy.G.position.set(-0.35 + dx, 0, 1.0); this.girl.G.rotation.y = walking ? -Math.PI / 2 : 0.2; this.boy.G.rotation.y = walking ? -Math.PI / 2 : -0.2;
    const point = t > E.rio - 0.3 && t < E.patos + 1.5;
    this.girl.pose({ walk: walking ? t * 8 : 0, smile: true, armR: walking ? 0 : 0.35, armL: t > E.flores ? 0.15 : 0, headY: t > E.flores ? 0.25 : 0.1 });
    this.boy.pose({ walk: walking ? t * 8 + Math.PI : 0, smile: true, armL: walking ? 0 : 0.35, armRx: point ? -1.6 : 0, armR: point ? 0.5 : 0, headY: t > E.flores ? -0.25 : -0.1 });
    [this.cg, this.cb].forEach(g => popShow(g, t, E.flores)); [this.lg, this.lb].forEach(g => popShow(g, t, E.decorar));
    camPath(this.c, t, [[0, [0, 3.0, 10.5, 0, 1.0, -2]], [E.bahn - 1.2, [-1.8, 2.6, 6.0, -3.5, 2.4, -8]], [E.rio - 0.6, [0.2, 2.4, 7.5, -0.6, 0.6, -3.0]], [E.patos - 0.6, [2.7, 1.3, 1.8, 2.4, -0.2, -4.0]], [E.flores - 1.0, [-0.75, 2.2, 4.6, -0.75, 1.65, 0.8]], [E.hermosos - 1.5, [-0.4, 2.6, 7.8, -0.5, 1.4, 0]]]);
    this.sS = toScreen(V(-3.5, 5.2, -8), this.c); this.bS = toScreen(V(-0.35 + dx, 2.3, 1.0), this.c); this.gS = toScreen(V(-1.15 + dx, 2.3, 1.0), this.c);
    this.dS = this.ducks.map(([g]) => toScreen(g.position.clone().add(V(0.15, 0.45, 0)), this.c)); bloom.strength = 0.2; this.thr = 0.92; return this.c;
  },
  bg(t) { SC.h1.bg(t); },
  fg(t) {
    const E = this.E;
    pill('una cita ♥', W / 2, 220, win(t, E.cita, E.bahn - 1.4), '#ff5fa2', 36);
    bigText('¿?', W / 2 + 160, 330, 60, win(t, E.curioso, E.bahn - 1.4), '#ffe08a');
    nameTag('la Bahnhof', this.sS[0], this.sS[1] - 30, win(t, E.bahn, E.rio - 0.6));
    thinkB('¿un río…?', this.bS[0], this.bS[1], win(t, E.rio - 0.6, E.si - 0.1), 30);
    thinkB('¡creo que sí!', this.bS[0], this.bS[1], win(t, E.si, E.patos - 0.7), 30);
    if (t > E.patos - 0.2 && t < E.flores - 1.0) this.dS.forEach(([x, y], i) => { const ph = ((t - E.patos + i * 0.37) % 1.6) / 1.6; if (ph < 0.55) bigText('¡cuac!', x + 30, y - 30 - ph * 40, 28, Math.sin(ph / 0.55 * Math.PI), '#ffffff', '#e08a1a'); });
    if (t > E.flores) { const r = rng(6); for (let i = 0; i < 14; i++) { const x = (r() * W + t * 40) % W, y = (r() * H + t * 70) % H; ctx.save(); ctx.translate(x, y); ctx.rotate(t + i); ctx.fillStyle = i % 3 ? '#ffffff' : '#ffd23f'; ctx.fillRect(-6, -3, 12, 6); ctx.restore(); } }
    if (t > E.hermosos) { sparkles(t, W / 2, 560, 260, 240, 16, 71); heartRain(t, E.hermosos, 10, 9, 120, W - 120, 760, 240); }
    pill('días demasiado hermosos', W / 2, 220, win(t, E.hermosos, null, 0.4), '#ffb020', 34);
  },
};

// VHair. Mi corte de pelo me lo hizo ella… y las cosas que me da me hacen sentir especial
SC.vHair = {
  build() {
    const s = newScene(0.6), c = cam(38); s.add(new THREE.HemisphereLight('#fff1dc', '#6a5040', 0.95)); sun(s, '#fff1d6', 2.0, V(3, 7, 7), 8); roomSet(s, 'day');
    s.add(colorBlocks([[0, 0.25, 0, '#8b5a34', 0.8, 0.5, 0.8], [0, 0.52, 0, '#a0703f', 0.9, 0.06, 0.9]], 1, { roughness: 0.7 }));
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); [this.boy, this.girl].forEach(ch => { s.add(ch.G); shadows(ch.G); });
    this.messy = messyHair(this.boy); this.sc = scissors(); this.sc.position.set(0, -0.82, 0.05); this.sc.rotation.z = -Math.PI / 2; this.girl.armR.add(this.sc);
    const br = []; for (let i = 0; i < 10; i++) { const an = i / 10 * 6.283; br.push([Math.cos(an) * 2.5, -9.5, Math.sin(an) * 2.5, i % 2 ? '#ff5fa2' : '#ffd23f']); } this.brac = colorBlocks(br, P, { roughness: 0.3 }); this.brac.visible = false; this.boy.armL.add(this.brac);
    const nk = []; for (let i = -3; i <= 3; i++) nk.push([i * 0.9, 23.2 - (3 - Math.abs(i)) * 0.7, 2.3, '#f2c14e', 0.6, 0.6, 0.4]); [[-0.5, 0], [0.5, 0], [-1, 0.6], [1, 0.6], [0, -0.7]].forEach(([x, y]) => nk.push([x, 19.6 + y, 2.4, '#ff3b6b', 1, 1, 0.6]));
    this.neck = colorBlocks(nk, P, { roughness: 0.3, emissive: '#ff1030', emissiveIntensity: 0.2 }); this.neck.visible = false; this.boy.G.add(this.neck);
    this.gifts = [0, 1].map(() => { const g = colorBlocks([[0, 0, 0, '#ff5fa2', 1, 1, 1], [0, 0, 0, '#ffd23f', 1.04, 1.04, 0.2], [0, 0, 0, '#ffd23f', 0.2, 1.04, 1.04], [0, 0.6, 0, '#ffd23f', 0.5, 0.25, 0.25]], 0.28, { roughness: 0.5 }); g.visible = false; s.add(g); return g; });
    Object.assign(this, { s, c });
  },
  update(t) {
    const E = this.E, prog = clamp((t - E.cut[0]) / (E.cut[1] - E.cut[0]), 0, 1), cutting = t > E.cut[0] - 0.4 && t < E.cut[1] + 0.2, up = ease((t - E.no) / 0.5), thumbs = win(t, E.no + 0.3, E.gifts[0] - 0.35, 0.35, 0.35);
    this.messy.count = Math.round(this.messy.userData.n * (1 - prog));
    this.boy.G.position.set(0, lerp(-0.2, 0, up), lerp(-0.05, 0.6, up));
    this.boy.pose({ smile: t > E.ella, headX: cutting ? 0.15 : 0, headY: cutting ? Math.sin(t * 0.8) * 0.1 : 0, armRx: lerp(-0.5, 0, up) - 2.75 * thumbs, armR: -0.3 * thumbs, armLx: lerp(-0.5, 0, up) });
    this.boy.legL.rotation.x = this.boy.legR.rotation.x = lerp(-Math.PI / 2, 0, up);
    const mv = ease((t - E.no) / 0.6); this.girl.G.position.set(lerp(-0.55, -1.0, mv), 0, lerp(-0.75, 0.3, mv)); this.girl.G.rotation.y = lerp(0.75, 0.45, mv);
    this.girl.pose({ walk: t > E.no && t < E.no + 0.6 ? t * 9 : 0, smile: true, armRx: cutting ? -1.85 + Math.sin(t * 2.1) * 0.15 : 0, armR: cutting ? Math.sin(t * 1.3) * 0.2 : 0.1, armL: 0.15, headY: 0.3 });
    const sn = Math.abs(Math.sin(t * 14)); this.sc.visible = t < E.cut[1] + 0.4; this.sc.userData.a.rotation.z = 0.35 * sn; this.sc.userData.b.rotation.z = -0.35 * sn;
    this.gifts.forEach((g, i) => { popShow(g, t, E.gifts[i]); if (t > E.wear) g.visible = false; g.position.set(-0.45 + i * 0.5, 0.14 + Math.abs(Math.sin(t * 4 + i)) * 0.05, 1.3); g.rotation.y = 0.3 * i + Math.sin(t) * 0.2; });
    this.brac.visible = this.neck.visible = t > E.wear;
    const zoom = 1 - ease((t - E.cut[1]) / 1.2); this.c.position.set(lerp(0.2, -0.15, zoom) + Math.sin(t * 0.3) * 0.2, lerp(1.9, 1.85, zoom), lerp(5.6, 4.3, zoom)); this.c.lookAt(lerp(0, -0.25, zoom), lerp(1.2, 1.45, zoom), lerp(0.1, -0.3, zoom));
    this.girl.G.updateMatrixWorld(true); this.hS = toScreen(V(0, up > 0.5 ? 2.1 : 1.85, up > 0.5 ? 0.6 : -0.05), this.c); this.sS = toScreen(this.sc.getWorldPosition(V(0, 0, 0)), this.c); bloom.strength = 0.2; return this.c;
  },
  bg() { ctx.fillStyle = '#6a5040'; ctx.fillRect(0, 0, W, H); },
  fg(t) {
    const E = this.E, [hx, hy] = this.hS;
    if (t > E.cut[0] && t < E.cut[1] + 1.2) { const r = rng(77); for (let i = 0; i < 30; i++) { const st = E.cut[0] + r() * (E.cut[1] - E.cut[0]), d = t - st, dx = (r() - 0.5) * 120; if (d < 0 || d > 1.2) continue; ctx.globalAlpha = 1 - d / 1.2; ctx.fillStyle = '#1d1512'; ctx.fillRect(hx + dx + Math.sin(d * 6 + i) * 10, hy + 20 + d * d * 380, 8, 5); } ctx.globalAlpha = 1; }
    if (t > E.cut[0] && t < E.cut[1]) { const ph = ((t - E.cut[0]) % 0.9) / 0.9; if (ph < 0.5) bigText('snip', this.sS[0] + 60, this.sS[1] - 40, 30, Math.sin(ph / 0.5 * Math.PI), '#ffffff', '#ff5fa2'); }
    pill('hecho por ella ♥', clamp(hx, 170, W - 170), hy - 150, win(t, E.ella, E.gifts[0] - 0.6), '#ff5fa2', 34);
    if (t > E.no + 0.3 && t < E.gifts[0]) { sparkles(t, hx, hy - 40, 120, 50, 8, 81); icon('star', hx + 130, hy - 70, 8, win(t, E.no + 0.3, null)); }
    icon('gift', hx - 150, hy + 40, 8, win(t, E.gifts[1], E.wear + 1.5));
    if (t > E.wear) sparkles(t, hx, hy + 130, 110, 120, 10, 83);
    if (t > E.esp) { icon('star', hx, hy - 120, 10, win(t, E.esp, null)); pill('especial ♥', W / 2, 220, win(t, E.esp, null, 0.4), '#ffb020', 40); }
  },
};

// VRing. Le propuse matrimonio… y ahora somos prometidos
SC.vRing = {
  build() {
    const s = newScene(0.35), c = cam(38); s.add(new THREE.HemisphereLight('#6a7ab8', '#2a2f3a', 0.6)); sun(s, '#9fb4ff', 0.6, V(4, 10, 5), 10);
    // un mirador en lo alto (sin la torre): piso de rejilla metálica y barandales de metal
    const D = []; for (let i = 0; i <= 16; i++) for (let j = 0; j <= 11; j++) D.push([-4 + i * 0.5, -0.05, -1.75 + j * 0.5, (i + j) % 2 ? '#8b939c' : '#7f8790', 0.47, 0.1, 0.47]);
    D.push([0, -0.16, 1.0, '#2c3138', 8.6, 0.12, 6.0]); s.add(shadows(colorBlocks(D, 1, { roughness: 0.45, metalness: 0.6 }), false, true));
    const R = [], rail = (x0, z0, x1, z1) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.6); for (let i = 0; i <= n; i++) R.push([lerp(x0, x1, i / n), 0.55, lerp(z0, z1, i / n), '#9aa3ad', 0.07, 1.1, 0.07]);
      [0.35, 0.72, 1.12].forEach((y, j) => R.push([(x0 + x1) / 2, y, (z0 + z1) / 2, j === 2 ? '#c9d0d8' : '#9aa3ad', Math.abs(x1 - x0) + 0.08, j === 2 ? 0.08 : 0.05, Math.abs(z1 - z0) + 0.08])); };
    rail(-4.2, -2.0, 4.2, -2.0); rail(-4.2, -2.0, -4.2, 4.0); rail(4.2, -2.0, 4.2, 4.0); s.add(shadows(colorBlocks(R, 1, { roughness: 0.3, metalness: 0.85 })));
    [-2.4, 2.4].forEach(x => { s.add(colorBlocks([[x, 1.3, -2.0, '#6a727c', 0.09, 2.6, 0.09], [x, 2.66, -2.0, '#6a727c', 0.3, 0.08, 0.3]], 1, { roughness: 0.4, metalness: 0.7 }));
      s.add(colorBlocks([[x, 2.52, -2.0, '#ffe2a8', 0.22, 0.2, 0.22]], 1, { emissive: '#ffcf80', emissiveIntensity: 2.4 })); const l = new THREE.PointLight('#ffcf80', 4, 6.5, 1.6); l.position.set(x, 2.4, -1.6); s.add(l); });
    const fl = new THREE.PointLight('#ffd9a8', 2.2, 7, 1.6); fl.position.set(0.4, 2.6, 2.8); s.add(fl);
    // la vista: la ciudad iluminada allá abajo y las montañas al fondo
    const C = [], r = rng(91); for (let i = 0; i < 700; i++) { const z = -150 - r() * 260, x = (r() - 0.5) * (120 - z * 0.5); C.push([x, -32 + r() * 1.5, z, ['#ffd27a', '#ffe9b8', '#ff9a5a', '#bfe0ff'][Math.floor(r() * 4)], 0.9, 0.5, 0.9]); }
    s.add(colorBlocks(C, 1, { emissive: '#ffcf80', emissiveIntensity: 1.6, roughness: 1 }));
    const M = [[0, -33, -235, '#0f1528', 1200, 1, 460]]; for (let i = -6; i <= 6; i++) { const h = 18 + Math.abs(Math.sin(i * 1.7)) * 30; M.push([i * 55, -32 + h / 2, -440, '#1a2446', 60, h, 20]); }
    s.add(colorBlocks(M, 1, { roughness: 1 }));
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); [this.boy, this.girl].forEach(ch => { s.add(ch.G); shadows(ch.G); });
    this.box = ringBox(); s.add(this.box); Object.assign(this, { s, c });
  },
  update(t) {
    const E = this.E, kn = ease((t - E.kneel) / 0.5) * (1 - ease((t - E.yes - 0.5) / 0.5)), hug = ease((t - E.yes - 0.6) / 0.6), yes = t > E.yes;
    const bx = lerp(0.6, 0.3, hug), gx = lerp(-0.6, -0.3, hug), th = -Math.PI / 2 + 0.7 * (1 - hug);
    this.boy.G.position.set(bx, -0.42 * kn, 0.3); this.boy.G.rotation.y = th;
    this.girl.G.position.set(gx, yes && t < E.yes + 0.8 ? Math.abs(Math.sin((t - E.yes) * 8)) * 0.25 : 0, 0.3); this.girl.G.rotation.y = Math.PI / 2 - 0.7 * (1 - hug);
    const offer = t > E.box - 0.4 && hug < 0.5, shock = t > E.box + 0.2 && !yes, jump = yes && hug < 0.5;
    this.boy.pose({ smile: true, headX: -0.15 * kn, armLx: offer ? -1.35 : -1.2 * hug, armRx: offer ? -1.35 : -1.2 * hug, armL: offer ? 0.12 : 0.25 * hug, armR: offer ? 0.12 : 0.25 * hug });
    this.boy.legL.rotation.x = -Math.PI / 2 * kn; this.boy.legR.rotation.x = 0;
    this.girl.pose({ smile: true, headX: -0.1, armLx: shock ? -2.2 : (jump ? 0 : -1.2 * hug), armRx: shock ? -2.2 : (jump ? 0 : -1.2 * hug), armL: shock ? -0.35 : (jump ? 2.7 : 0.25 * hug), armR: shock ? -0.35 : (jump ? 2.7 : 0.25 * hug) });
    this.box.visible = t > E.box - 0.2 && hug < 0.5; this.box.scale.setScalar(popK(t, E.box - 0.2) * 1.4);
    this.box.position.set(bx + Math.sin(th) * 0.85, 1.4 - 0.42 * kn, 0.3 + Math.cos(th) * 0.85); this.box.rotation.y = th; this.box.userData.lid.rotation.x = -1.9 * ease((t - E.box - 0.2) / 0.4);
    camPath(this.c, t, [[0, [0.2, 1.7, 6.2, 0, 1.1, 0.3]], [E.box - 0.6, [1.0, 1.4, 4.4, 0, 1.0, 0.3], 0.9], [E.yes + 0.6, [0, 1.3, 7.2, 0, 2.2, 0], 1.4]], 0.15);
    this.rS = toScreen(this.box.position.clone().add(V(0, 0.15, 0)), this.c); this.gS = toScreen(V(gx, 2.3, 0.3), this.c); this.hS = toScreen(V(0, 2.4, 0.3), this.c); bloom.strength = 0.45; return this.c;
  },
  bg(t) { nightBg(t); },
  fg(t) {
    const E = this.E; if (t > E.box + 0.3 && t < E.yes + 0.6) sparkles(t, this.rS[0], this.rS[1], 40, 30, 6, 93, ['#bff4ff', '#ffffff', '#ffe08a']);
    bigText('?', this.gS[0] - 30, Math.max(this.gS[1] - 70, 150), 56, win(t, E.box + 0.4, E.yes - 0.1), '#ffffff', '#ff5fa2');
    bigText('¡SÍ!', clamp(this.gS[0] + (this.gS[1] - 90 < 170 ? 170 : 0), 130, W - 130), Math.max(this.gS[1] - 90, 170), 80, win(t, E.yes, E.yes + 2.2, 0.25, 0.4), '#ffffff', '#ff3b6b', -0.08);
    pill('¡prometidos! ♥', W / 2, 220, win(t, E.prom, null, 0.4), '#ff5fa2', 40);
    fireworks(t, E.yes + 1.0, 7, 5, 120, 520); if (t > E.yes + 0.6) { const [x, y] = this.hS; pixHeart(ctx, x - 28, y - 50 + Math.sin(t * 3) * 6, 8); }
  },
};

// VOld. Quiero que el final sea… nosotros dos de viejitos, juntos
SC.vOld = {
  build() {
    const s = newScene(0.6), c = cam(36); s.add(new THREE.HemisphereLight('#ffe8c8', '#5a7a30', 0.95)); sun(s, '#ffd2a0', 2.4, V(5, 8, 6), 8); parkSet(s);
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); this.oboy = buildChar(BOY_OLD); this.ogirl = buildChar(GIRL_OLD); glasses(this.oboy); glasses(this.ogirl);
    [this.boy, this.girl, this.oboy, this.ogirl].forEach(ch => { s.add(ch.G); shadows(ch.G); });
    this.cane = colorBlocks([[0, 0, 0, '#6b4a2c', 1, 14, 1], [1.5, 7, 0, '#6b4a2c', 4, 1, 1]], P, { roughness: 0.6 }); this.cane.position.set(1.05, 0.45, 0.45); this.cane.rotation.z = 0.15; s.add(this.cane);
    Object.assign(this, { s, c });
  },
  update(t) {
    const E = this.E, old = t > E.old, hold = ease((t - E.juntos) / 0.6);
    [[this.boy, this.oboy, 0.35], [this.girl, this.ogirl, -0.45]].forEach(([y, o, x], i) => {
      y.G.visible = !old; o.G.visible = old; [y, o].forEach(ch => { ch.G.position.set(x, -0.2, -0.02); ch.G.rotation.y = i ? 0.12 : -0.12; });
      y.pose({ smile: true, headY: Math.sin(t * 0.7 + i) * 0.1 + (t > E.historia ? (i ? 0.25 : -0.25) : 0), armRx: -0.5, armLx: -0.5 });
      o.pose({ smile: true, headY: i ? 0.3 : -0.3, headX: 0.05, armRx: -0.5 - (i ? 0.25 * hold : 0), armLx: -0.5 - (i ? 0 : 0.25 * hold), armR: i ? 0.25 * hold : 0, armL: i ? 0 : 0.25 * hold });
      sitChar(y); sitChar(o); });
    this.ogirl.head.rotation.z = -0.25 * hold; this.cane.visible = old;
    const zoom = ease((t - 0.5) / (E.old - 0.5)), back = ease((t - E.old) / 1.5);
    this.c.position.set(Math.sin(t * 0.25) * 0.4, lerp(1.7, 1.5, zoom) + back * 0.2, lerp(7.4, 4.8, zoom) + back * 1.0); this.c.lookAt(0, lerp(1.05, 1.2, zoom), 0);
    this.hS = toScreen(V(-0.05, 1.9, 0), this.c); bloom.strength = 0.25; return this.c;
  },
  bg(t) { SC.h0.bg(t); },
  fg(t) {
    const E = this.E, [hx, hy] = this.hS;
    if (t > E.historia && t < E.old) { const r = rng(17), names = ['plane', 'letter', 'star', 'gift', 'trophy', 'house', 'moon', 'bell']; for (let i = 0; i < 12; i++) { const st = E.historia + r() * 5, x = hx + (r() - 0.5) * 520, d = t - st; if (d < 0) continue; const dd = d % 3.5; icon(names[i % names.length], x, hy - 40 - dd * 140, 6, Math.min(1, dd / 0.3) * Math.max(0, 1 - dd / 3.5)); } }
    vignette(win(t, E.final, null, 0.8), '255,200,140');
    if (t > E.old - 0.25 && t < E.old + 0.9) { const d = t - E.old, r = rng(9); ctx.globalAlpha = Math.max(0, 1 - Math.abs(d) / 0.25) * 0.9; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 28; i++) { const an = r() * 6.28, v = 80 + r() * 200, sz = 10 + r() * 8; ctx.globalAlpha = Math.max(0, 1 - d / 0.9); sparkle(ctx, hx + Math.cos(an) * v * Math.max(0, d + 0.25), hy + 80 + Math.sin(an) * v * Math.max(0, d + 0.25), sz, ['#fff', '#ffe08a', '#ffc2f0'][i % 3]); } ctx.globalAlpha = 1; }
    pill('de viejitos ♥', W / 2, 220, win(t, E.viejitos, null, 0.4), '#c0688a', 40);
    if (t > E.old) { const r = rng(33); for (let i = 0; i < 14; i++) { const x = (r() * W + t * 30 + Math.sin(t + i) * 20) % W, y = (r() * H + t * 60) % H; ctx.save(); ctx.translate(x, y); ctx.rotate(t * 1.5 + i); ctx.fillStyle = ['#e8823a', '#d9542b', '#f2b134'][i % 3]; ctx.fillRect(-7, -5, 14, 10); ctx.restore(); } }
    if (t > E.juntos) { const k = popK(t, E.juntos); pixHeart(ctx, hx - 28 * k, hy - 110 + Math.sin(t * 3) * 6, Math.max(1, Math.round(8 * k))); }
  },
};

// casita de bloques (ordenada de abajo hacia arriba para irla construyendo)
function houseList() {
  const L = [], wall = (a, b) => (a + b) % 2 ? '#e9c89a' : '#dcb888', roofC = (x, k) => (x + k) % 2 ? '#b8463a' : '#a83c32';
  for (let z = 1; z <= 5; z++) L.push([0, 0.05, z, z % 2 ? '#9a9aa4' : '#8a8a94', 1.6, 0.1, 1]);
  for (let y = 0; y < 6; y++) for (let x = -4; x <= 4; x++) for (let z = -5; z <= 0; z++) {
    if (!(x === -4 || x === 4 || z === -5 || z === 0)) continue;
    let c = (x === -4 || x === 4) && (z === -5 || z === 0) ? '#8b5a34' : wall(x + z, y);
    if (z === 0 && x === 0 && y < 3) c = y === 1 ? '#6b4a2c' : '#7a5232';
    if (z === 0 && Math.abs(x) >= 2 && Math.abs(x) <= 3 && (y === 2 || y === 3)) c = '#9fd8ff';
    if ((x === -4 || x === 4) && (z === -3 || z === -2) && (y === 2 || y === 3)) c = '#9fd8ff';
    L.push([x, y + 0.5, z, c]);
  }
  for (let k = 0; k < 4; k++) { for (let x = -5; x <= 5; x++) for (const z of [-6 + k, 1 - k]) L.push([x, 6.5 + k, z, roofC(x, k)]); for (let z = -5 + k; z <= -k; z++) for (const x of [-4, 4]) L.push([x, 6.5 + k, z, wall(z, k)]); }
  for (let x = -5; x <= 5; x++) L.push([x, 10.1, -2.5, '#7a2a22', 1, 0.3, 2]);
  for (let y = 0; y < 3; y++) L.push([3, 9.5 + y, -4, '#8a8a94']);
  for (const s of [-1, 1]) { L.push([s * 2.5, 1.4, 0.7, '#8b5a34', 2, 0.4, 0.5]); [-0.6, 0, 0.6].forEach((dx, j) => L.push([s * 2.5 + dx, 1.75, 0.7, ['#ff8fbf', '#ffffff', '#ffd23f'][j], 0.35, 0.3, 0.35])); }
  L.push([0, 3.25, 0.4, '#ffd27a', 0.5, 0.4, 0.3]);
  return L.sort((a, b) => a[1] - b[1] || a[0] - b[0] || a[2] - b[2]);
}
function goldenBg(t, top = '#ff9e6a', mid = '#ffc890', bot = '#ffe9c8') { const g = ctx.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, top); g.addColorStop(0.6, mid); g.addColorStop(1, bot); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,240,190,0.55)'; ctx.fillRect(470, 420, 160, 160); ctx.fillStyle = '#fff3c8'; ctx.fillRect(495, 445, 110, 110);
  const r = rng(6); for (let i = 0; i < 5; i++) { const x = ((r() * W + t * 14) % (W + 300)) - 150; ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(Math.round(x), Math.round(180 + r() * 260), (3 + Math.floor(r() * 3)) * 32, 32); } }

// VBuild. Quiero construir una vida con ella… tener varios planes
SC.vBuild = {
  build() {
    const s = newScene(0.6), c = cam(40); this.hemi = new THREE.HemisphereLight('#bfe6ff', '#6a8a40', 0.95); s.add(this.hemi); this.sl = sun(s, '#fff1d6', 2.6, V(5, 10, 7), 12); ground(s, 9, 8);
    this.HL = houseList(); this.house = colorBlocks(this.HL, 0.5, { roughness: 0.75 }); this.house.position.set(0, 0, -2.0); s.add(this.house);
    this.glow = [-1.25, 1.25].map(x => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0 })); m.position.set(x, 1.5, -1.73); s.add(m); return m; });
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); [this.boy, this.girl].forEach(ch => { s.add(ch.G); shadows(ch.G); });
    Object.assign(this, { s, c });
  },
  update(t) {
    const E = this.E, n = this.HL.length, k = clamp((t - E.b0) / (E.b1 - E.b0), 0, 1), cnt = Math.round(n * k), placing = t > E.b0 && t < E.b1;
    this.house.count = cnt;
    this.girl.G.position.set(-0.45, 0, 0.8); this.boy.G.position.set(0.45, 0, 0.8); this.girl.G.rotation.y = 0.2; this.boy.G.rotation.y = -0.2;
    this.girl.pose({ smile: true, armR: 0.35, armL: placing ? 0.3 + Math.abs(Math.sin(t * 5)) * 1.0 : 0.15, headY: 0.15 });
    this.boy.pose({ smile: true, armL: 0.35, armR: placing ? 0.3 + Math.abs(Math.sin(t * 5 + 1)) * 1.0 : 0.15, headY: -0.15 });
    camPath(this.c, t, [[0, [0, 2.2, 8.0, 0, 1.6, -0.5]], [E.b0 + 1.0, [0, 3.0, 13.4, 0, 2.3, -1.5], 3.0]], 0.4);
    const last = this.HL[Math.max(0, cnt - 1)]; this.lS = toScreen(V(last[0] * 0.5, last[1] * 0.5, last[2] * 0.5 - 2.0), this.c);
    this.tS = toScreen(V(0, 6.3, -3), this.c); bloom.strength = 0.2; this.thr = 0.92; return this.c;
  },
  bg(t) { SC.h1.bg(t); },
  fg(t) {
    const E = this.E; if (t > E.b0 && t < E.b1) { const [x, y] = this.lS; sparkle(ctx, x, y, 16 + Math.sin(t * 20) * 4, '#ffffff'); sparkles(t, x, y, 40, 40, 5, 3); }
    ['plane', 'bell', 'gift'].forEach((nm, i) => icon(nm, W / 2 + (i - 1) * 170, 250 + Math.sin(t * 2 + i) * 8, 10, win(t, E.planes[i], null, 0.35)));
    if (t > E.b1) { const k = popK(t, E.b1); pixHeart(ctx, this.tS[0] - 28 * k, this.tS[1] - 60 + Math.sin(t * 3) * 6, Math.max(1, Math.round(8 * k))); }
  },
};
// VHome. Tener nuestra casita juntos (amaneciendo)
SC.vHome = Object.create(SC.vBuild);
Object.assign(SC.vHome, {
  update(t) {
    const E = this.E; this.house.count = this.HL.length; this.glow.forEach(g => g.material.opacity = 0.5);
    this.hemi.color.set('#ffd8c0'); this.sl.color.set('#ffc08a'); this.sl.intensity = 2.0;
    const wk = clamp((t - E.walk) / 2.4, 0, 1), z = lerp(0.8, -0.9, ease(wk)), walking = t > E.walk && wk < 1;
    this.girl.G.position.set(-0.4, 0, z); this.boy.G.position.set(0.4, 0, z); const ry = t > E.walk ? Math.PI : 0; this.girl.G.rotation.y = ry + (t > E.walk ? -0.1 : 0.2); this.boy.G.rotation.y = ry + (t > E.walk ? 0.1 : -0.2);
    this.girl.pose({ walk: walking ? t * 7 : 0, smile: true, armR: 0.35, headY: 0.15 }); this.boy.pose({ walk: walking ? t * 7 + Math.PI : 0, smile: true, armL: 0.35, headY: -0.15 });
    camPath(this.c, t, [[0, [0, 2.6, 10.5, 0, 2.0, -1.2]]], 0.35);
    this.tS = toScreen(V(0, 6.3, -3), this.c); this.cS = toScreen(V(1.5, 6.0, -4), this.c); bloom.strength = 0.25; this.thr = 0.9; return this.c;
  },
  bg(t) { goldenBg(t, '#8fb8ff', '#ffc8a8', '#ffe0b8'); },
  fg(t) {
    const E = this.E, [cx, cy] = this.cS; for (let i = 0; i < 5; i++) { const d = (t * 0.6 + i / 5) % 1; ctx.globalAlpha = (1 - d) * 0.7; ctx.fillStyle = '#ffffff'; const s = 18 + d * 30; ctx.fillRect(cx - s / 2 + Math.sin(d * 5 + i) * 12, cy - d * 160, s, s); } ctx.globalAlpha = 1;
    pill('nuestra casita ♥', W / 2, 220, win(t, E.casita, null, 0.4), '#ff5fa2', 40);
    if (t > E.casita) { const k = popK(t, E.casita); pixHeart(ctx, this.tS[0] - 28 * k, this.tS[1] - 60 + Math.sin(t * 3) * 6, Math.max(1, Math.round(8 * k))); }
  },
});
// VEnd. Todo eso quiero contigo… y más. Te amo demasiado (con toda la familia)
SC.vEnd = Object.create(SC.vBuild);
Object.assign(SC.vEnd, {
  build() {
    SC.vBuild.build.call(this); this.hemi.color.set('#ffd8b0'); this.sl.color.set('#ffb070'); this.sl.intensity = 2.2; this.glow.forEach(g => g.material.opacity = 0.65);
    const F = family(0.8); this.kids = [['teddy', -2.5, -0.1, 0.3], ['uni', 2.4, 1.1, -0.5], ['goat', 1.5, 1.7, -0.2], ['pato', -1.5, 1.7, 0.2], ['frog', -0.6, 2.0, 0.1], ['sheep', 0.6, 2.0, -0.1], ['bear', 0, 2.4, 0]]
      .map(([k, x, z, ry]) => { const g = F[k]; this.s.add(g); return [g, x, z, ry]; });
    this.heart = heartVox(0.5, 0.6); this.heart.visible = false; this.s.add(this.heart); this.hl = new THREE.PointLight('#ff6fa8', 0, 12, 1.4); this.s.add(this.hl);
  },
  update(t) {
    const E = this.E, cheer = t > E.mas; this.house.count = this.HL.length;
    this.girl.G.position.set(-0.45, 0, 0.8); this.boy.G.position.set(0.45, 0, 0.8); this.girl.G.rotation.y = 0.2; this.boy.G.rotation.y = -0.2;
    this.girl.pose({ smile: true, armR: 0.35, armL: cheer ? 2.5 + Math.sin(t * 8) * 0.2 : 0.15, headY: 0.2 }); this.boy.pose({ smile: true, armL: 0.35, armR: cheer ? 2.5 + Math.sin(t * 8 + 1) * 0.2 : 0.15, headY: -0.2 });
    this.kids.forEach(([g, x, z, ry], i) => { g.position.set(x, Math.abs(Math.sin(t * 5 + i)) * (cheer ? 0.15 : 0.04), z); g.rotation.y = ry + Math.sin(t * 1.3 + i) * 0.1; });
    const hk = ease((t - E.amo + 1.0) / 2.0), beat = t > E.amo ? 1 + 0.12 * Math.max(0, Math.sin((t - E.amo) * 7)) : 1;
    this.heart.visible = hk > 0; this.heart.position.set(0, lerp(2.0, 7.6, hk), -4.5); this.heart.scale.setScalar(beat); this.heart.rotation.y = Math.sin(t * 0.8) * 0.25;
    this.hl.position.set(0, 7.6 * hk, -2.5); this.hl.intensity = 30 * hk;
    camPath(this.c, t, [[0, [0, 1.9, 6.8, 0, 1.2, 0.6]], [E.mas - 0.8, [0, 3.2, 15.5, 0, 3.4, -1.5], 4.0]], 0.35);
    this.hS = toScreen(V(0, 2.5, 0.8), this.c); this.kS = toScreen(V(0, 7.6, -4.5), this.c); bloom.strength = 0.4; this.thr = t < E.mas ? 0.93 : 0.85; return this.c;
  },
  bg(t) { goldenBg(t); },
  fg(t) {
    const E = this.E, [hx, hy] = this.hS;
    if (t > E.todo) heartRain(t, E.todo, 10, 41, hx - 220, hx + 220, hy + 60, 260);
    if (t > E.mas) { sparkles(t, W / 2, 520, 300, 300, 22, 91); ['plane', 'bell', 'house', 'star', 'gift'].forEach((nm, i) => icon(nm, 110 + i * 125, 200 + Math.sin(t * 2 + i) * 10, 8, win(t, E.mas + i * 0.25, E.amo - 0.8))); }
    if (t > E.amo) { const [x, y] = this.kS, d = ((t - E.amo) % 1.6) / 1.6; ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - d)})`; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(x, y, 80 + d * 200, 0, 7); ctx.stroke(); }
    if (t > E.fin) { bigText('Continuará…', W / 2, 250, 64, (t - E.fin) / 0.5, '#ffffff', 'rgba(150,20,80,0.9)'); }
  },
});

// VHeart. De noche en el cerro: la amo mucho… te amo desde el fondo de mi corazón
SC.vHeart = {
  build() {
    const s = newScene(0.3), c = cam(40); s.add(new THREE.HemisphereLight('#5a6ab0', '#202a20', 0.6)); sun(s, '#9fb4ff', 0.5, V(-4, 8, 6), 8);
    const L = [], r = rng(61); for (let x = -9; x <= 9; x++) for (let z = -3; z <= 7; z++) { const h = z > 2 ? -(z - 2) * 0.5 : 0; L.push([x, h - 0.5, z, (x + z) % 2 ? '#2f6b2a' : '#2a6126']); }
    for (let i = 0; i < 50; i++) { const x = (r() - 0.5) * 10, z = -2.5 + r() * 4; L.push([x, 0.05, z, '#2f7a2a', 0.04, 0.1, 0.04], [x, 0.12, z, ['#ffb3d1', '#ffffff', '#c8b8ff'][i % 3], 0.12, 0.05, 0.12]); }
    s.add(colorBlocks(L, 1, { roughness: 0.9 }));
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); [this.boy, this.girl].forEach(ch => { s.add(ch.G); shadows(ch.G); });
    this.heart = heartVox(0.42, 0.7); this.heart.visible = false; s.add(this.heart); this.hl = new THREE.PointLight('#ff6fa8', 0, 10, 1.3); s.add(this.hl);
    Object.assign(this, { s, c });
  },
  update(t) {
    const E = this.E, hug = ease((t - E.hug) / 0.6);
    this.girl.G.position.set(lerp(-0.45, -0.36, hug), -0.62, 0.6); this.boy.G.position.set(lerp(0.45, 0.36, hug), -0.62, 0.6);
    this.girl.pose({ smile: true, headY: t > E.look ? 0.25 : 0, armRx: -0.4, armLx: -0.4 }); this.girl.head.rotation.z = -0.3 * hug;
    this.boy.pose({ smile: true, headY: t > E.look ? -0.45 * (1 - hug * 0.4) : 0, armLx: -0.4 - 0.2 * hug, armL: 1.25 * hug, armRx: -0.4 });
    sitChar(this.boy); sitChar(this.girl);
    const hk = ease((t - E.heart) / 2.2), beat = E.beats.reduce((m, b) => Math.max(m, t > b ? Math.max(0, 1 - (t - b) / 0.35) : 0), 0);
    this.heart.visible = hk > 0; this.heart.position.set(0, lerp(-3.5, 3.4, hk), -5.0); this.heart.scale.setScalar(1 + 0.18 * beat + Math.sin(t * 2) * 0.02); this.heart.rotation.y = Math.sin(t * 0.7) * 0.2;
    this.hl.position.set(0, this.heart.position.y, -3.5); this.hl.intensity = 25 * hk * (1 + beat);
    camPath(this.c, t, [[0, [0, 1.25, 5.6, 0, 0.95, 0.4]], [E.heart - 0.8, [0, 1.5, 9.8, 0, 2.4, -2.0], 2.5]], 0.2);
    this.hS = toScreen(V(0, 1.5, 0.6), this.c); this.kS = toScreen(V(0, this.heart.position.y, -5.0), this.c); bloom.strength = 0.55; this.thr = 0.8; return this.c;
  },
  bg(t) {
    const g = ctx.createLinearGradient(0, 0, 0, 1000); g.addColorStop(0, '#070d2e'); g.addColorStop(1, '#2a3570'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const r = rng(72); ctx.fillStyle = '#fff'; for (let i = 0; i < 110; i++) { ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.1 + i)); ctx.fillRect(Math.floor(r() * W), Math.floor(r() * 760), 3, 3); } ctx.globalAlpha = 1;
    ctx.fillStyle = '#eef2ff'; ctx.fillRect(110, 150, 70, 70); ctx.fillStyle = '#c9d2f0'; ctx.fillRect(124, 164, 16, 16);
    ctx.fillStyle = '#141a3a'; ctx.fillRect(0, 700, W, H - 700); for (let i = 0; i < 90; i++) { ctx.fillStyle = ['#ffd27a', '#fff3c4', '#ffb070'][i % 3]; ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(t * 2 + i)); ctx.fillRect(Math.floor(r() * W), 705 + Math.floor(r() * 120), 4, 4); } ctx.globalAlpha = 1;
    const sh = (t - this.E.look - 4.5) % 9; if (sh > 0 && sh < 0.8) { const k = sh / 0.8; ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(620 - k * 300, 120 + k * 120); ctx.lineTo(620 - k * 300 + 90, 120 + k * 120 - 36); ctx.stroke(); }
  },
  fg(t) {
    const E = this.E, [hx, hy] = this.hS, r = rng(19); for (let i = 0; i < 14; i++) { const x = r() * W, y = 640 + r() * 400, p = r() * 6; ctx.globalAlpha = Math.max(0, Math.sin(t * 2 + p)) * 0.9; ctx.fillStyle = '#fff6a0'; ctx.fillRect(x + Math.sin(t + p) * 20, y + Math.cos(t * 0.8 + p) * 14, 5, 5); } ctx.globalAlpha = 1;
    if (t > E.hug) heartRain(t, E.hug, 8, 13, hx - 120, hx + 120, hy - 60, 200);
    E.beats.forEach(b => { const d = (t - b) / 0.9; if (d > 0 && d < 1) { ctx.strokeStyle = `rgba(255,140,190,${1 - d})`; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(this.kS[0], this.kS[1], 120 + d * 220, 0, 7); ctx.stroke(); } });
    if (t > E.heart + 1) sparkles(t, this.kS[0], this.kS[1], 240, 200, 14, 57);
  },
};

// VBook. No quiero que este cuento se acabe… que tenga varios libros
const BOOK_SPREADS = [
  [['Capítulo 1', 'Holaaa', 'letter'], ['Capítulo 2', 'la Bahnhof', 'moon']],
  [['Capítulo 3', 'México', 'plane'], ['Capítulo 4', 'el primer beso', 'heart']],
  [['Capítulo 5', 'Cabrix', 'gift'], ['Capítulo 6', 'la familia', 'house']],
  [['Capítulo 7', 'prometidos', 'bell'], ['Capítulo 8', 'continuará…', 'heart']],
];
function drawPage(x, [cap, title, ico], num) {
  x.fillStyle = '#fbf3e0'; x.fillRect(0, 0, 256, 350); x.strokeStyle = '#e2cfa8'; x.lineWidth = 4; x.strokeRect(10, 10, 236, 330);
  x.fillStyle = '#b0405a'; x.font = `800 22px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(cap, 128, 56);
  x.fillStyle = '#3a2a30'; x.font = `900 30px ${FONT}`; x.fillText(title, 128, 100);
  if (ico === 'heart') pixHeart(x, 128 - 49, 150, 14); else { const [rows, pal] = ICONS[ico]; pix(x, 128 - rows[0].length * 7, 150, 14, rows, pal); }
  x.fillStyle = '#9a8a70'; x.font = `600 18px ${FONT}`; x.fillText(String(num), 128, 326);
}
SC.vBook = {
  build() {
    const s = newScene(0.45), c = cam(46); s.add(new THREE.HemisphereLight('#ffe0c0', '#3a2a20', 0.65)); sun(s, '#ffe2c0', 0.9, V(3, 7, 5), 6);
    const lamp = new THREE.PointLight('#ffc070', 9, 9, 1.5); lamp.position.set(-1.4, 3.0, 1.4); s.add(lamp); roomSet(s, 'night');
    const T = [[0, 0.86, 0, '#8b5a34', 3.6, 0.12, 2.4], [0, 1.85, -2.2, '#8b5a34', 3.4, 0.1, 0.6]]; for (const [x, z] of [[-1.6, -1.0], [1.6, -1.0], [-1.6, 1.0], [1.6, 1.0]]) T.push([x, 0.4, z, '#6b4a2c', 0.16, 0.8, 0.16]);
    s.add(colorBlocks(T, 1, { roughness: 0.7 }));
    this.vols = ['#b8102e', '#2f5fb8', '#3cb371', '#c86fd8'].map((col, i) => { const g = colorBlocks([[0, 0, 0, col, 1, 1, 1], [0, 0.32, 0.01, '#ffd23f', 1.02, 0.06, 1.02], [0, -0.32, 0.01, '#ffd23f', 1.02, 0.06, 1.02]], 1, { roughness: 0.6 }); g.scale.set(0.28, 0.85, 0.5); const p = pivoted(g, 0, 0, 0); p.position.set(-0.75 + i * 0.4, 2.33, -2.2); p.visible = false; s.add(p); return p; });
    this.book = new THREE.Group(); this.book.position.set(0, 0.92, 0.15); s.add(this.book);
    const cov = '#9a1830', pg = '#fbf3e0', box = (w, h, d, col) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std({ color: col, roughness: 0.7 }));
    const lc = box(1.4, 0.06, 1.9, cov); lc.position.set(-0.7, 0.03, 0); const lp = box(1.36, 0.08, 1.84, pg); lp.position.set(-0.68, 0.1, 0); this.book.add(lc, lp);
    this.rh = new THREE.Group(); this.rh.position.y = 0.14; this.book.add(this.rh);
    const rc = box(1.4, 0.06, 1.9, cov); rc.position.set(0.7, -0.11, 0); const rp = box(1.36, 0.08, 1.84, pg); rp.position.set(0.68, -0.04, 0); this.rh.add(rc, rp);
    const mkPage = () => { const cv2 = document.createElement('canvas'); cv2.width = 256; cv2.height = 350; const tx = ctex(cv2, false); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.78), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.9 })); return { m, x: cv2.getContext('2d'), tx }; };
    this.pl = mkPage(); this.pl.m.position.set(-0.68, 0.142, 0); this.pl.m.rotation.x = -Math.PI / 2; this.book.add(this.pl.m);
    this.pr = mkPage(); this.pr.m.position.set(0.68, 0.002, 0); this.pr.m.rotation.x = -Math.PI / 2; this.rh.add(this.pr.m);
    const cc = document.createElement('canvas'); cc.width = 256; cc.height = 350; const cx = cc.getContext('2d'); cx.fillStyle = cov; cx.fillRect(0, 0, 256, 350); cx.strokeStyle = '#f2c14e'; cx.lineWidth = 6; cx.strokeRect(16, 16, 224, 318);
    cx.fillStyle = '#f2c14e'; cx.font = `900 34px ${FONT}`; cx.textAlign = 'center'; cx.fillText('Nuestra', 128, 120); cx.fillText('historia', 128, 160); pixHeart(cx, 128 - 42, 200, 12, '#ffd23f', '#fff3c4');
    const cm = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.78), new THREE.MeshStandardMaterial({ map: ctex(cc, false), roughness: 0.6 })); cm.position.set(0.7, -0.142, 0); cm.rotation.set(Math.PI / 2, 0, Math.PI); this.rh.add(cm);
    const fc = document.createElement('canvas'); fc.width = 64; fc.height = 88; const fx = fc.getContext('2d'); fx.fillStyle = '#fbf3e0'; fx.fillRect(0, 0, 64, 88); fx.fillStyle = '#efe2c4'; for (let y = 14; y < 80; y += 8) fx.fillRect(8, y, 48, 2);
    this.fp = new THREE.Group(); this.fp.position.y = 0.146; const fm = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.78), new THREE.MeshStandardMaterial({ map: ctex(fc, false), roughness: 0.9, side: THREE.DoubleSide })); fm.position.set(0.66, 0, 0); fm.rotation.x = -Math.PI / 2; this.fp.add(fm); this.fp.visible = false; this.book.add(this.fp);
    shadows(this.book); this.spread = -1; Object.assign(this, { s, c });
  },
  update(t) {
    const E = this.E, op = ease((t - E.open) / 1.0); this.rh.rotation.z = Math.PI * (1 - op);
    const sp = Math.min(3, E.flips.filter(f => t > f + 0.5).length); if (sp !== this.spread) { this.spread = sp; drawPage(this.pl.x, BOOK_SPREADS[sp][0], sp * 2 + 1); drawPage(this.pr.x, BOOK_SPREADS[sp][1], sp * 2 + 2); this.pl.tx.needsUpdate = this.pr.tx.needsUpdate = true; }
    const cur = E.flips.find(f => t > f && t < f + 0.5); this.fp.visible = cur !== undefined; if (cur !== undefined) this.fp.rotation.z = Math.PI * ease((t - cur) / 0.5);
    this.vols.forEach((v, i) => popShow(v, t, E.libros[i]));
    const cx = lerp(-0.4, 0, op);
    camPath(this.c, t, [[0, [cx, 5.4, 3.9, cx, 0.92, 0.15]], [E.open, [0, 5.4, 3.9, 0, 0.92, 0.15], 1.0], [E.libros[0] - 1.0, [0, 3.0, 5.6, 0, 1.5, -1.0], 1.2], [E.hearts - 0.5, [0, 5.0, 3.7, 0, 0.92, 0.1], 1.5]], 0.15);
    this.bS = toScreen(V(0, 1.1, 0.15), this.c); this.vS = this.vols.map(v => toScreen(v.position.clone().add(V(0, 0.6, 0)), this.c)); bloom.strength = 0.3; return this.c;
  },
  bg() { ctx.fillStyle = '#2d2a5a'; ctx.fillRect(0, 0, W, H); },
  fg(t) {
    const E = this.E, [bx, by] = this.bS;
    if (t > E.open && t < E.open + 1.5) sparkles(t, bx, by, 220, 120, 12, 29);
    E.libros.forEach((t0, i) => { if (t > t0) nameTag(`tomo ${i + 2}`, this.vS[i][0], this.vS[i][1] - 20, win(t, t0, i < E.libros.length - 1 ? E.libros[i + 1] - 0.15 : E.hearts - 0.8, 0.25, 0.15)); });
    if (t > E.hearts) heartRain(t, E.hearts, 14, 31, bx - 260, bx + 260, by, 300);
    if (t > E.amemonos) { const k = popK(t, E.amemonos), p = 1 + Math.sin(t * 6) * 0.06; pixHeart(ctx, W / 2 - 42 * k * p, 230 + Math.sin(t * 3) * 6, Math.max(1, Math.round(12 * k * p))); }
  },
};

// VProud. Siempre estoy orgulloso de ti, de todo lo que has logrado
SC.vProud = {
  build() {
    const s = newScene(0.45), c = cam(38); s.add(new THREE.HemisphereLight('#ffe0f0', '#3a2a30', 0.7)); sun(s, '#fff1e0', 0.9, V(3, 8, 7), 8);
    const fl = []; for (let x = -6; x <= 6; x++) for (let z = -3; z <= 5; z++) fl.push([x, -0.5, z]); s.add(blocks(fl, 'plank'));
    const L = []; for (let x = -6; x <= 6; x++) for (let y = 0; y < 8; y++) L.push([x, y + 0.5, -3, x % 2 ? '#b0102a' : '#c8183a']); for (let x = -6; x <= 6; x++) L.push([x, 7.6, -2.4, '#ffd23f', 1, 0.3, 0.3]);
    L.push([0, 0.35, 0, '#f2c14e', 1.3, 0.7, 1.1], [-1.25, 0.22, 0.05, '#cfd6e0', 1.2, 0.44, 1.0], [1.25, 0.15, 0.05, '#d9904a', 1.2, 0.3, 1.0]);
    s.add(colorBlocks(L, 1, { roughness: 0.6 }));
    const n1 = signMesh('1', 0.5, 0.5, '#f2c14e', '#7a5a10', 300); n1.position.set(0, 0.36, 0.56); s.add(n1);
    const sp = new THREE.SpotLight('#fff4d8', 34, 16, 0.38, 0.5, 1); sp.position.set(0, 7, 3); sp.target.position.set(0, 1, 0); sp.castShadow = true; s.add(sp, sp.target);
    this.girl = buildChar(GIRL); this.boy = buildChar(BOY); [this.boy, this.girl].forEach(ch => { s.add(ch.G); shadows(ch.G); });
    const md = []; for (let i = 0; i <= 5; i++) { const k = i / 5; md.push([lerp(-2.6, -0.4, k), lerp(23.6, 19, k), 2.25, '#2f5fb8', 0.9, 0.9, 0.4], [lerp(2.6, 0.4, k), lerp(23.6, 19, k), 2.25, '#d62839', 0.9, 0.9, 0.4]); }
    md.push([0, 17.4, 2.4, '#f2c14e', 2.6, 2.6, 0.6], [0, 17.4, 2.75, '#ffe08a', 1.2, 1.2, 0.2]);
    this.medal = pivoted(colorBlocks(md, P, { roughness: 0.25, metalness: 0.5, emissive: '#6a4a10', emissiveIntensity: 0.3 }), 0, 18 * P, 2.4 * P); this.medal.visible = false; this.girl.G.add(this.medal);
    Object.assign(this, { s, c });
  },
  update(t) {
    const E = this.E, wk = clamp((t - E.walk) / 1.8, 0, 1), hop = ease((t - E.hop) / 0.4), clap = t > E.clap;
    const gx = lerp(-3.0, 0, ease(wk)); this.girl.G.position.set(gx, hop * 0.7 + Math.sin(hop * Math.PI) * 0.35, 0); this.girl.G.rotation.y = wk < 1 ? Math.PI / 2 : 0;
    const proud = t > E.orgullo; this.girl.pose({ walk: wk < 1 ? t * 8 : 0, smile: true, armL: proud ? 2.6 + Math.sin(t * 6) * 0.2 : 0.15, armR: proud ? 2.6 + Math.sin(t * 6 + 1) * 0.2 : 0.15 });
    popShow(this.medal, t, E.orgullo);
    this.boy.G.position.set(2.2, 0, 0.6); this.boy.G.rotation.y = -0.55; const cl = clap ? Math.abs(Math.sin(t * 9)) : 0;
    this.boy.pose({ smile: true, headY: -0.3, armLx: clap ? -1.3 : 0, armRx: clap ? -1.3 : 0, armL: clap ? 0.45 * cl - 0.25 : 0.1, armR: clap ? 0.45 * cl - 0.25 : 0.1 });
    const a = Math.sin(t * 0.3) * 0.1; this.c.position.set(0.5 + Math.sin(a) * 3, 2.0, lerp(7.2, 5.8, ease(t / 10))); this.c.lookAt(0.4, 1.6, 0);
    this.gS = toScreen(V(gx, 2.4 + hop * 0.7, 0), this.c); this.bS = toScreen(V(2.2, 2.3, 0.6), this.c); bloom.strength = 0.25; this.thr = 0.94; return this.c;
  },
  bg() { ctx.fillStyle = '#2a0e18'; ctx.fillRect(0, 0, W, H); },
  fg(t) {
    const E = this.E, [gx, gy] = this.gS, [bx, by] = this.bS;
    if (t > E.orgullo) { const r = rng(15); for (let i = 0; i < 50; i++) { const x = (r() * W + Math.sin(t * 2 + i) * 30) % W, y = ((t - E.orgullo) * (120 + r() * 120) + r() * 400 - 400) % (H + 40); ctx.save(); ctx.translate(x, y); ctx.rotate(t * 3 + i); ctx.fillStyle = ['#ff5fa2', '#ffd23f', '#5fd3ff', '#7ee07e', '#ffffff'][i % 5]; ctx.fillRect(-7, -4, 14, 8); ctx.restore(); } }
    bigText('¡bravo!', bx - 10, by - 90, 44, win(t, E.clap + 0.6, E.icons[0] - 0.3), '#ffffff', '#ff5fa2', -0.08);
    if (t > E.clap) for (let i = 0; i < 3; i++) { const d = ((t * 2 + i / 3) % 1); ctx.globalAlpha = 1 - d; ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 4; const an = -2.2 + i * 0.5; ctx.beginPath(); ctx.moveTo(bx - 70 + Math.cos(an) * (30 + d * 30), by + 80 + Math.sin(an) * (30 + d * 30)); ctx.lineTo(bx - 70 + Math.cos(an) * (50 + d * 30), by + 80 + Math.sin(an) * (50 + d * 30)); ctx.stroke(); } ctx.globalAlpha = 1;
    [['diploma', -170, 0], ['trophy', 170, 0], ['star', 0, -150]].forEach(([nm, dx, dy], i) => icon(nm, clamp(gx + dx, 80, W - 80), gy + dy - 40 + Math.sin(t * 2 + i) * 8, 10, win(t, E.icons[i], null, 0.35)));
    if (t > E.orgullo) sparkles(t, gx, gy + 100, 160, 200, 12, 45);
  },
};

// VShelf. Todas las cositas que me hace las tengo en mi cuarto… si me mudo, será lo primero que empaque
SC.vShelf = {
  build() {
    const s = newScene(0.6), c = cam(38); s.add(new THREE.HemisphereLight('#fff1dc', '#6a5040', 0.95)); sun(s, '#fff1d6', 2.0, V(3, 7, 7), 8); roomSet(s, 'day');
    const L = []; for (const y of [1.5, 2.5]) L.push([-1.9, y, -2.25, '#8b5a34', 2.6, 0.1, 0.5]); L.push([-3.15, 2.0, -2.25, '#6b4a2c', 0.1, 1.1, 0.5], [-0.65, 2.0, -2.25, '#6b4a2c', 0.1, 1.1, 0.5]);
    s.add(colorBlocks(L, 1, { roughness: 0.7 }));
    const dc = document.createElement('canvas'); dc.width = dc.height = 64; const dx = dc.getContext('2d'); dx.fillStyle = '#fffaf0'; dx.fillRect(0, 0, 64, 64); pixHeart(dx, 18, 16, 4); dx.fillStyle = '#3a2a30'; dx.fillRect(12, 46, 6, 10); dx.fillRect(46, 46, 6, 10); dx.fillStyle = '#ffd23f'; dx.fillRect(10, 40, 10, 6); dx.fillStyle = '#1d1512'; dx.fillRect(44, 40, 10, 6);
    const frame = new THREE.Group(); frame.add(colorBlocks([[0, 0, 0, '#8b5a34', 1, 1, 0.12]], 0.45)); const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), new THREE.MeshStandardMaterial({ map: ctex(dc), roughness: 0.8 })); pic.position.z = 0.03; frame.add(pic); frame.position.y = 0.22; frame.rotation.x = -0.12;
    const letter = colorBlocks([[0, 0, 0, '#fff7e8', 1, 0.7, 0.1], [0, 0, 0.06, '#e8202e', 0.18, 0.18, 0.05]], 0.4); letter.position.y = 0.15; letter.rotation.x = -0.2;
    const frog = buildFrog(); frog.scale.setScalar(0.45);
    const pot = colorBlocks([[0, 0.1, 0, '#b8643a', 0.24, 0.2, 0.24], [0, 0.32, 0, '#3f9b32', 0.04, 0.26, 0.04], [0, 0.47, 0, '#ffffff', 0.22, 0.06, 0.22], [0, 0.5, 0, '#f2c14e', 0.08, 0.04, 0.08]], 1);
    const gift = colorBlocks([[0, 0, 0, '#ff5fa2', 1, 1, 1], [0, 0, 0, '#ffd23f', 1.04, 1.04, 0.2], [0, 0, 0, '#ffd23f', 0.2, 1.04, 1.04]], 0.3); gift.position.y = 0.15;
    const sheep = sheep3D(); sheep.scale.setScalar(0.75);
    this.items = [[frame, -2.7, 1.55], [letter, -2.0, 1.55], [frog, -1.3, 1.55], [pot, -2.75, 2.55], [gift, -2.0, 2.55], [sheep, -1.25, 2.55]].map(([m, x, y]) => { const g = new THREE.Group(); g.add(m); g.position.set(x, y, -2.25); s.add(g); shadows(g); return [g, x, y]; });
    const BX = []; for (const [x, z, sx, sz] of [[0, 0.33, 0.9, 0.05], [0, -0.33, 0.9, 0.05], [0.43, 0, 0.05, 0.7], [-0.43, 0, 0.05, 0.7]]) BX.push([x, 0.3, z, '#c8955a', sx, 0.6, sz]); BX.push([0, 0.02, 0, '#b8854a', 0.9, 0.04, 0.7]);
    this.box = new THREE.Group(); this.box.add(colorBlocks(BX, 1, { roughness: 0.9 })); this.box.position.set(0.95, 0, 0.15); s.add(this.box);
    this.flaps = [1, -1].map(sg => { const f = new THREE.Group(); f.position.set(0, 0.6, sg * 0.35); f.add(colorBlocks([[0, 0, -sg * 0.175, '#d8a56a', 0.9, 0.04, 0.35]], 1, { roughness: 0.9 })); this.box.add(f); f.userData.sg = sg; return f; });
    shadows(this.box); this.boy = buildChar(BOY); this.girl = buildChar(GIRL); [this.boy, this.girl].forEach(ch => { s.add(ch.G); shadows(ch.G); });
    Object.assign(this, { s, c });
  },
  update(t) {
    const E = this.E, pointing = t > E.point && t < E.nada + 0.6, packing = t > E.llevar - 0.2 && t < E.llevar + 2.0, hug = ease((t - E.hug) / 0.5);
    popShow(this.box, t, E.mudo);
    const top = V(0.95, 0.9, 0.15);
    this.items.forEach(([g, x, y], i) => { const st = E.llevar + i * 0.25, k = clamp((t - st) / 0.7, 0, 1), e = ease(k);
      g.visible = k < 1; g.position.set(lerp(x, top.x, e), lerp(y, top.y, e) + Math.sin(k * Math.PI) * 0.9, lerp(-2.25, top.z, e)); g.scale.setScalar(lerp(1, 0.6, e)); g.rotation.y = k * 4;
      if (t > E.glow[0] && t < E.glow[1]) g.position.y += Math.abs(Math.sin(t * 5 + i)) * 0.04; });
    const cl = ease((t - E.empaque) / 0.6); this.flaps.forEach(f => f.rotation.x = f.userData.sg * lerp(-1.9, 0, cl) * -1);
    const bxp = lerp(-0.6, 0.05, hug); this.boy.G.position.set(bxp, 0, 1.0); this.boy.G.rotation.y = hug > 0 ? lerp(-0.35, 1.2, hug) : -0.35;
    this.boy.pose({ smile: true, headY: pointing ? -0.4 : 0, armL: pointing ? 1.1 : 0.1, armLx: pointing ? -0.7 : (packing ? -1.1 : -1.2 * hug), armRx: packing ? -1.1 : -1.2 * hug, armR: 0.2 * hug });
    const wk = clamp((t - E.ella) / 1.5, 0, 1), gxp = lerp(4.0, 0.75, ease(wk)); this.girl.G.visible = t > E.ella - 0.1; this.girl.G.position.set(gxp, 0, 1.0); this.girl.G.rotation.y = wk < 1 ? -Math.PI / 2 : lerp(-0.4, -1.2, hug);
    this.girl.pose({ walk: wk < 1 ? t * 8 : 0, smile: true, armLx: -1.2 * hug, armRx: -1.2 * hug, armL: 0.2 * hug });
    camPath(this.c, t, [[0, [-1.0, 2.3, 5.6, -1.3, 1.8, -1.5]], [E.mudo - 0.6, [0.1, 2.3, 6.2, 0.0, 1.2, -0.3]], [E.ella - 0.4, [0.7, 2.0, 5.8, 0.5, 1.3, 0.4]]], 0.2);
    this.shS = toScreen(V(-1.9, 2.1, -2.25), this.c); this.bS = toScreen(V(bxp, 2.3, 1.0), this.c); this.xS = toScreen(V(0.95, 0.35, 0.55), this.c); this.hS = toScreen(V(0.4, 2.4, 1.0), this.c); bloom.strength = 0.2; return this.c;
  },
  bg() { ctx.fillStyle = '#6a5040'; ctx.fillRect(0, 0, W, H); },
  fg(t) {
    const E = this.E, [sx, sy] = this.shS;
    if (t > E.glow[0] && t < E.glow[1] + 0.5) sparkles(t, sx, sy, 200, 130, 14, 67);
    pill('¡todo guardado!', W / 2, 220, win(t, E.nada, E.mudo - 0.2), '#3cb371', 36);
    thinkB('¿y si me mudo…?', this.bS[0], this.bS[1], win(t, E.mudo, E.llevar - 0.2), 30);
    nameTag('LO PRIMERO ♥', this.xS[0], this.xS[1], win(t, E.primero, null, 0.3));
    if (t > E.hug) { heartRain(t, E.hug, 12, 37, this.hS[0] - 150, this.hS[0] + 150, this.hS[1] + 40, 240); const k = popK(t, E.hug); pixHeart(ctx, this.hS[0] - 28 * k, this.hS[1] - 70 + Math.sin(t * 3) * 6, Math.max(1, Math.round(8 * k))); }
  },
};

// VWed. Llegar al altar, casarnos… verte con tu vestido de novia
function bridal(ch) {
  const sk = []; for (let y = 0; y < 13; y++) { const rx = 4.4 + (12 - y) * 0.42, rz = 2.6 + (12 - y) * 0.42; for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) for (let z = -Math.ceil(rz); z <= Math.ceil(rz); z++) { const e = (x / rx) ** 2 + (z / rz) ** 2; if (e <= 1 && (e > 0.5 || y === 12)) sk.push([x, y + 0.5, z, (x + z + y) % 3 ? '#ffffff' : '#f1edf7']); } }
  const skirt = colorBlocks(sk, P, { roughness: 0.6 }); ch.G.add(skirt); shadows(skirt);
  const veil = new THREE.Mesh(new THREE.BoxGeometry(10.5 * P, 20 * P, 0.5 * P), phys({ color: '#ffffff', roughness: 0.5, transparent: true, opacity: 0.72, depthWrite: false })); veil.position.set(0, -1 * P, -6.0 * P); ch.head.add(veil);
  return flowerRing(ch);
}
SC.vWed = {
  build() {
    const s = newScene(0.6), c = cam(40); s.add(new THREE.HemisphereLight('#fff0e0', '#6a8a40', 0.95)); sun(s, '#ffe8c8', 2.4, V(-5, 9, 6), 12); ground(s, 9, 9);
    const L = []; for (let z = -3; z <= 5; z++) L.push([0, 0.03, z, z % 2 ? '#fbf7ee' : '#f3ede0', 0.9, 0.06, 1]);
    for (const x of [-1.3, 1.3]) for (let y = 0; y < 2.8; y += 0.4) L.push([x, y + 0.2, -3.4, '#ffffff', 0.25, 0.4, 0.25]);
    for (let i = 0; i <= 16; i++) { const an = Math.PI * i / 16, x = Math.cos(an) * 1.3, y = 2.8 + Math.sin(an) * 1.1; L.push([x, y, -3.4, i % 2 ? '#ffffff' : '#ffb3d1', 0.3, 0.3, 0.3], [x * 1.08, y + 0.08, -3.3, i % 3 ? '#4f9a32' : '#ff8fbf', 0.22, 0.22, 0.22]); }
    for (const sx of [-1, 1]) for (const [dx, z] of [[1.3, -0.6], [2.2, -0.6], [1.3, 0.8], [2.2, 0.8], [1.3, 2.2], [2.2, 2.2]]) { const x = sx * dx; L.push([x, 0.45, z, '#ffffff', 0.55, 0.06, 0.55], [x, 0.8, z + 0.25, '#ffffff', 0.55, 0.7, 0.06], [x - 0.22, 0.22, z - 0.22, '#e8e8e8', 0.06, 0.44, 0.06], [x + 0.22, 0.22, z - 0.22, '#e8e8e8', 0.06, 0.44, 0.06], [x - 0.22, 0.22, z + 0.22, '#e8e8e8', 0.06, 0.44, 0.06], [x + 0.22, 0.22, z + 0.22, '#e8e8e8', 0.06, 0.44, 0.06]); }
    s.add(colorBlocks(L, 1, { roughness: 0.6 }));
    this.boy = buildChar(BOY_SUIT); this.girl = buildChar(GIRL_BRIDE); [this.boy, this.girl].forEach(ch => { s.add(ch.G); shadows(ch.G); }); bridal(this.girl);
    const F = family(0.55); this.guests = [['goat', -1.3, -0.6], ['uni', 1.3, -0.6], ['teddy', -2.2, -0.6], ['pato', 2.2, -0.6], ['frog', -1.3, 0.8], ['bear', 1.3, 0.8], ['sheep', 2.2, 0.8]].map(([k, x, z]) => { const g = F[k]; g.position.set(x, 0.48, z); g.rotation.y = Math.PI; s.add(g); return [g, x, z]; });
    Object.assign(this, { s, c });
  },
  update(t) {
    const E = this.E, gw = clamp((t - E.walk[0]) / (E.walk[1] - E.walk[0]), 0, 1), sw = clamp((t - E.she[0]) / (E.she[1] - E.she[0]), 0, 1), kiss = ease((t - E.kiss) / 0.5);
    const side = ease((t - E.walk[1]) / 0.5), bz = lerp(4.6, -2.3, gw); this.boy.G.position.set(side * lerp(0.45, 0.3, kiss), 0, bz);
    let by = Math.PI; if (t > E.walk[1]) by = lerp(Math.PI, 0.3, ease((t - E.walk[1]) / 0.6)); if (t > E.she[1]) by = lerp(0.3, -Math.PI / 2, ease((t - E.she[1]) / 0.5)); this.boy.G.rotation.y = by;
    this.boy.pose({ walk: gw > 0 && gw < 1 ? t * 6 : 0, smile: true, headX: kiss * 0.1, armLx: kiss * -0.9, armRx: kiss * -0.9 });
    this.girl.G.visible = t > E.she[0] - 0.6; const gside = ease((t - E.she[1]) / 0.5), gz = lerp(4.6, -2.3, sw), tw = clamp((t - E.twirl[0]) / (E.twirl[1] - E.twirl[0]), 0, 1);
    this.girl.G.position.set(-gside * lerp(0.45, 0.3, kiss), 0, gz); this.girl.G.rotation.y = (t > E.she[1] ? lerp(Math.PI, Math.PI / 2, gside) : Math.PI) + ease(tw) * Math.PI * 2;
    this.girl.pose({ walk: sw > 0 && sw < 1 ? t * 5 : 0, smile: true, headX: kiss * 0.1, armLx: kiss * -0.9, armRx: kiss * -0.9, armL: tw > 0 && tw < 1 ? 1.2 : 0.1, armR: tw > 0 && tw < 1 ? 1.2 : 0.1 });
    this.guests.forEach(([g, x, z], i) => { g.position.y = 0.48 + (t > E.casados ? Math.abs(Math.sin(t * 6 + i)) * 0.1 : 0); });
    camPath(this.c, t, [[0, [0, 4.8, 10.5, 0, 1.0, -2.0]], [E.walk[0] - 1.6, [-0.9, 2.3, -7.0, 0.2, 1.0, 2.0], 1.8], [E.she[1] - 0.2, [0, 2.1, 3.6, 0, 1.7, -2.4], 0.01], [E.dress - 0.6, [-0.3, 1.6, 2.6, -0.4, 1.05, -2.3]], [E.kiss - 0.8, [0, 2.0, 2.6, 0, 1.55, -2.4]]], 0.12);
    this.gS = toScreen(V(this.girl.G.position.x, 2.2, gz), this.c); this.kS = toScreen(V(0, 2.1, -2.3), this.c); bloom.strength = 0.3; this.thr = 0.9; return this.c;
  },
  bg(t) { goldenBg(t, '#8fc4ff', '#ffd8e8', '#fff0f4'); },
  fg(t) {
    const E = this.E, r = rng(23); for (let i = 0; i < 24; i++) { const x = (r() * W + t * 25 + Math.sin(t + i) * 30) % W, y = (r() * H + t * 80) % H; ctx.save(); ctx.translate(x, y); ctx.rotate(t * 2 + i); ctx.fillStyle = i % 3 ? '#ffb3d1' : '#ffffff'; ctx.fillRect(-6, -4, 12, 8); ctx.restore(); }
    if (t > E.casados) { [0, 1].forEach(i => { ctx.save(); ctx.translate(W / 2 + (i ? 120 : -120), 250); ctx.rotate(Math.sin(t * 8 + i * 2) * 0.35); icon('bell', 0, 0, 10, win(t, E.casados, null, 0.3)); ctx.restore(); }); pill('¡casados! ♥', W / 2, 380, win(t, E.casados + 0.3, E.dress - 0.4), '#ff5fa2', 40); }
    if (t > E.dress && t < E.kiss) sparkles(t, this.gS[0], this.gS[1] + 160, 140, 220, 16, 79);
    if (t > E.kiss) { const k = popK(t, E.kiss + 0.3); pixHeart(ctx, this.kS[0] - 35 * k, this.kS[1] - 120 + Math.sin(t * 3) * 6, Math.max(1, Math.round(10 * k))); heartRain(t, E.kiss + 0.3, 14, 47, 100, W - 100, 900, 320); }
  },
};

// VBed2. Despertar cada mañana sin tener que irnos a nuestras casas
SC.vBed2 = {
  build() {
    const s = newScene(0.6), c = cam(40); s.add(new THREE.HemisphereLight('#ffe8d8', '#6a5040', 0.85)); this.sl = sun(s, '#ffd9a8', 1.6, V(2, 6, -1), 8); roomSet(s, 'dawn');
    const B = [[0, 0.25, -1.6, '#8b5a34', 2.4, 0.5, 2.7], [0, 0.56, -1.6, '#ffffff', 2.3, 0.12, 2.6], [0, 0.75, -2.95, '#6b4a2c', 2.4, 1.5, 0.15], [-0.5, 0.7, -2.25, '#f4f4f8', 0.8, 0.16, 0.45], [0.5, 0.7, -2.25, '#f4f4f8', 0.8, 0.16, 0.45], [0, 0.86, -0.85, '#ff8fb0', 2.35, 0.2, 1.5], [0, 0.97, -1.45, '#ffd1df', 2.36, 0.03, 0.3]];
    s.add(colorBlocks(B, 1, { roughness: 0.8 }));
    this.boy = buildChar(BOY); this.girl = buildChar(GIRL); [[this.girl, -0.5], [this.boy, 0.5]].forEach(([ch, x]) => { ch.G.rotation.x = -Math.PI / 2; ch.G.position.set(x, 0.745, -0.25); s.add(ch.G); shadows(ch.G); ch.setSleep(); });
    Object.assign(this, { s, c });
  },
  update(t) {
    const E = this.E, awake = t > E.wake;
    [[this.girl, 0.5], [this.boy, -0.5]].forEach(([ch, look]) => { if (awake && ch.sleep) ch.sleep = false; if (!awake && !ch.sleep) ch.setSleep(); ch.pose({ smile: awake, headY: awake ? look * ease((t - E.wake - 0.3) / 0.6) : 0 }); ch.G.position.y = 0.745; });
    this.sl.intensity = 1.6 + ease((t - E.wake) / 2) * 1.0;
    const a = Math.sin(t * 0.3) * 0.08; this.c.position.set(Math.sin(a) * 2, lerp(3.4, 3.1, ease(t / 6)), lerp(2.8, 2.2, ease(t / 6))); this.c.lookAt(0, 0.75, -1.55);
    this.hS = toScreen(V(0, 1.0, -1.9), this.c); bloom.strength = 0.3; return this.c;
  },
  bg() { ctx.fillStyle = '#6a5040'; ctx.fillRect(0, 0, W, H); },
  fg(t) {
    const E = this.E, [hx, hy] = this.hS;
    if (t < E.wake + 0.3) for (let i = 0; i < 3; i++) { const lt = (t + i * 0.7) % 2.1; ctx.globalAlpha = Math.sin(lt / 2.1 * Math.PI) * clamp((E.wake + 0.3 - t) / 0.3, 0, 1); pix(ctx, hx + 60 + lt * 50 + Math.sin(lt * 4) * 10, hy - 80 - lt * 120, 5, ['ZZZZ', '..Z.', '.Z..', 'ZZZZ'], { Z: '#ffffff' }); } ctx.globalAlpha = 1;
    pill('buenos días ♥', W / 2, 220, win(t, E.wake, E.casas - 0.3), '#ffb020', 38);
    const ca = win(t, E.casas, null, 0.3); if (ca > 0) { icon('house', W / 2 - 150, 250, 9, ca); icon('house', W / 2 + 150, 250, 9, ca); if (t > E.no) { const k = ease((t - E.no) / 0.3); ctx.save(); ctx.strokeStyle = '#e8202e'; ctx.lineWidth = 14; ctx.lineCap = 'round'; [[-1, 1], [1, 1]].forEach(([s]) => { ctx.beginPath(); ctx.moveTo(W / 2 - 230 * s, 170); ctx.lineTo(W / 2 - 230 * s + 460 * s * k, 170 + 160 * k); ctx.stroke(); }); ctx.restore(); } }
    if (t > E.no + 0.5) { const k = popK(t, E.no + 0.5); pixHeart(ctx, hx - 28 * k, hy - 60 + Math.sin(t * 3) * 6, Math.max(1, Math.round(8 * k))); }
  },
};

/* ---- Línea de tiempo con su voz (tiempos en segundos de la narración) ---- */
const SEGVOZ = [
  VS(0, 9.1, SC.v0, { bear: [0.0, 3.6], boy: [4.5, 6.9], think: 7.5 }),
  VS(9.1, 23.2, SC.vC, { follow: 10.2, contact: 13.9, cal: 14.8, months: [15.0, 15.9, 17.0], beg: [18.3, 21.3], porfa: 19.8, crees: 21.5 }),
  VS(23.2, 36.5, SC.v1, { acc: 24.8, think: 25.9, clock: 28.4, clockOut: 33.0, write: 31.0, sent: 33.0 }),
  VS(36.5, 73.5, SC.v2, { msgW: [37.3, 37.8, 38.0, 38.4, 38.6, 38.7, 39.1, 39.5, 39.7, 40.8, 41.1, 41.3, 41.5, 41.7, 42.2, 42.3, 42.4, 42.7, 42.8, 43.9, 44.0, 44.2],
    serio: 45.0, serio2: 47.4, borrar: 47.8, noBorrar: 49.4, impre: 50.9, dots: 55.6, reply: 56.9, primer: 61.6, cal: 65.8, cap: 69.5 }),
  VS(73.5, 102.6, SC.vApps, { ticket: 75.1, chat: 78.9, dura: 85.6, apps: 88.6, spot: 89.5, snap: 90.3, meh: 94.0, motivo: 98.5, bien: 99.6, especial: 101.0,
    msgs: [[79.2, 1, 'me voy de viaje a México'], [80.3, 0, '¿en serio? ¿cuándo?'], [81.8, 1, 'en unas semanas'], [82.7, 0, 'jajaja ok'], [83.6, 1, '¿y tú qué haces?'], [85.4, 0, 'nada jaja'], [86.2, 1, 'jajaja'], [86.9, 0, '¿y tú?'], [87.5, 1, 'aquí hablando contigo']] }),
  VS(102.6, 132.0, SC.vOut, { antes: 106.9, ella: 112.6, yo: 114.4, buzz: 119.4, si2: 130.9,
    msgs: [[123.1, 0, '¿Oye vas para la Bahnhof?'], [125.9, 1, 'sí'], [127.8, 0, 'estoy aquí'], [129.1, 0, '¿Nos podemos ver antes de que me vaya a mi casa?']] }),
  VS(132.0, 150.2, SC.v8, { think: [[134.9, 'hola…'], [135.9, '¿qué le digo?'], [136.8, '¡hola!']], snow: 138.6, slip: [143.7, 145.2], fast: 146.4 }),
  VS(150.2, 219.0, SC.v9, { arrive: 150.2, look: 152.0, phone: 154.4, msg: 155.3, shout: 160.7, approach: 163.6, hermosa: 164.4, noSabia: 169.3, muyHermosa: 172.4, decir: 174.0, pena: 176.3, nervous: 178.8, memory: [184.2, 192.0],
    talk: [[194.4, 195.9, 1, 'hola…'], [195.2, 196.6, 0, 'hola…'], [196.7, 198.2, 0, '¿cómo estás?'], [198.3, 199.8, 1, 'bien… jeje']], water: 200.8, give: 202.8, sed: 203.8, drink: 204.7, trophy: 206.0, mom: 208.9, toss: 209.5, hugCut: 212.0, hug: 213.6, varios: 216.3 }),
  VS(219.0, 255.5, SC.v3a, { fly: [219.4, 222.4], sad: [221.0, 225.4], chat: 225.6, hearts: 230.1, vcall: [233.0, 238.0], night: 239.4, couple: 247.4, alone: 249.4,
    msgs: [[235.6, 0, 'jajajaja'], [236.3, 1, 'jajajajaja'], [237.0, 0, 'jaja ¿y qué más?'], [237.6, 1, 'te cuento todo jaja']] }),
  VS(255.5, 265.8, SC.v4, { hop: 256.6, love: 263.5, msgs: [[261.0, 1, '#oveja'], [263.4, 0, 'Ayyyy pero q tiernoooo'], [264.2, 0, 'AWWWWW']] }),
  VS(265.8, 271.2, SC.v5, { hop: 266.4, wave: 268.6, tag: 269.2, heart: 269.6 }),
  VS(271.2, 278.6, SC.v6, { grow: 271.5, flores: 275.6, lunas: 276.4, todo: 277.1, reply: 277.3 }),
  VS(278.6, 306.6, SC.vLove, { words: [280.6, 283.9, 284.4], amar: 288.4, tres: 292.5, mismo: 296.6, hermosa: 305.0 }),
  VS(306.6, 344.4, SC.v3b, { angry: [[317.3, 319.0], [324.4, 326.3]], laugh: [329.5, 331.0], call: 332.0, vcall: [333.2, 336.0], back: 336.3, fly: [337.9, 343.7], zzz: 341.3,
    msgs: [[311.3, 1, 'te amo ♥'], [314.0, 0, 'eso se dice en persona'], [320.0, 1, 'ok… te quiero'], [323.5, 1, 'te amoooo jeje'], [324.4, 0, '¡¡Diegooo!!']] }),
  VS(344.4, 365.6, SC.v10, { clock: [344.5, 352.2], buzz: [353.9, 357.2], wake: 357.2, school: 363.3, msgs: [[354.7, 0, 'Diego'], [359.5, 1, '¿qué pasó?'], [360.4, 1, '¿qué día es hoy?'], [361.7, 1, 'me dormí todo el día']] }),
  VS(365.6, 376.8, SC.v11, { heart: 375.6, msgs: [[366.4, 0, 'yo todavía no entro a clases jaja'], [369.8, 0, 'hasta la otra semana'], [373.7, 1, 'hoy me quedé en mi casa'], [374.4, 1, 'aquí en mi cama jaja'], [375.5, 0, 'jajaja']] }),
  VS(376.8, 399.6, SC.vBus, { cita: 381.0, sorpresa: 384.4, hora: 386.3, algo: 389.4, stop: 391.0, tarde: 395.2, siempre: 397.1 }),
  VS(399.6, 421.8, SC.v12, { pan: [401.5, 404.2], arriba: 406.0, wide: 408.8, serio: 412.4, climb: [415.4, 419.6], girl: 419.7, feliz: 420.5 }),
  VS(421.8, 431.6, SC.v13, { walk: 422.0, cita: 423.3, att: 428.3, paf: 429.6 }),
  VS(431.6, 487.1, SC.v14, { walk: [434.0, 446.4], memory: 439.4, sign: 447.9, snowUp: 450.5, lean: 456.6, hug: 460.4, silence: 462.6, warm: 469.9, fav: 475.4, both: 479.4, bus: 483.4, board: 485.0 }),
  VS(487.1, 499.4, SC.v18, { cita: 488.0, raro: 494.6, turn: 504.0, broma: 505.4, karate: [508.4, 510.2], sabe: 510.4, truco: 512.3, grab: 515.8, cross: 517.3, open: 519.6, kiss: 524.7, enero: 533.6, siempre: 536.6 }),
  VS(499.4, 504.6, SC.vJJ, { bow: 499.6, roll: 500.5, chiquita: 502.2, throw: 502.8 }),
  VS(504.6, 539.6, SC.v18, { cita: 488.0, raro: 494.6, turn: 504.0, broma: 505.4, karate: [508.4, 510.2], sabe: 510.4, truco: 512.3, grab: 515.8, cross: 517.3, open: 519.6, kiss: 524.7, enero: 533.6, siempre: 536.6 }, 487.1),
  VS(539.6, 567.6, SC.v15, { says: [[541.0, 544.6, 0, '¡Me gustan las cabritas! Quiero una'], [545.4, 547.8, 1, 'Te voy a conseguir una'], [548.3, 550.2, 0, 'mmm… no te creo']], noCree: 548.3, flash: 550.6, cab: 553.4, name: 557.2, nb: 561.0 }),
  VS(567.6, 576.2, SC.v16, { kids: [568.0, 569.3, 570.5, 571.0], grow: 573.6 }),
  VS(576.2, 584.4, SC.v19, { make: 581.8 }),
  VS(584.4, 587.4, SC.h20),
  VS(587.4, 590.2, SC.h21),
  VS(590.2, 594.0, SC.vFairy, { cuento: 592.0 }),
  VS(594.0, 613.0, SC.vNovio, { sad: [594.2, 604.8], noGran: 599.9, pero: 605.0, feliz: 607.5, beb: 609.6, prin: 611.3, nina: 612.2 }),
  VS(613.0, 624.8, SC.v22, { tr: 614.6, what: [614.9, 616.8], coco: 615.2, crazy: 622.0, laugh: 620.3 }),
  VS(624.8, 653.6, SC.vRiver, { cita: 625.6, curioso: 629.3, bahn: 633.9, rio: 636.2, si: 638.6, patos: 641.2, flores: 645.2, decorar: 648.2, hermosos: 651.4 }),
  VS(653.6, 670.8, SC.vHair, { cut: [654.4, 658.4], ella: 657.8, no: 658.9, gifts: [664.2, 664.9], wear: 665.8, esp: 668.0 }),
  VS(670.8, 690.5, SC.v24, { mal: 672.0, amor: 679.4, stop: 682.7, hug: 687.6, kiss: 688.5 }),
  VS(690.5, 702.0, SC.vRing, { kneel: 692.9, box: 693.7, yes: 695.0, prom: 696.2 }),
  VS(702.0, 718.5, SC.vOld, { historia: 705.0, final: 710.3, old: 712.6, viejitos: 713.6, juntos: 716.2 }),
  VS(718.5, 728.8, SC.vBuild, { b0: 719.3, b1: 727.4, planes: [725.3, 725.7, 726.0] }),
  VS(728.8, 748.8, SC.vHeart, { look: 729.8, hug: 734.4, heart: 741.0, beats: [742.0, 745.8, 747.0] }),
  VS(748.8, 769.6, SC.vBook, { open: 749.4, flips: [752.9, 753.6, 754.3], libros: [757.2, 757.6, 758.7, 759.5], hearts: 763.0, amemonos: 766.8 }),
  VS(769.6, 779.6, SC.vProud, { walk: 769.8, hop: 771.7, clap: 772.4, orgullo: 773.4, icons: [776.4, 777.1, 778.1] }),
  VS(779.6, 800.6, SC.vShelf, { point: 780.6, glow: [781.2, 783.4], nada: 784.6, mudo: 787.0, llevar: 789.6, empaque: 793.6, primero: 794.0, ella: 796.4, hug: 798.2 }),
  VS(800.6, 823.8, SC.vWed, { walk: [806.3, 809.6], she: [811.0, 813.8], casados: 815.1, dress: 817.6, twirl: [818.6, 820.0], kiss: 821.0 }),
  VS(823.8, 828.0, SC.vHome, { walk: 824.9, casita: 826.1 }),
  VS(828.0, 834.3, SC.vBed2, { wake: 828.9, casas: 830.4, no: 831.4 }),
  VS(834.3, 848.47, SC.vEnd, { todo: 834.7, mas: 837.4, amo: 841.5, fin: 845.9 }),
];

const SEGHF = [...SEGH2.slice(0, -1), ...SEGH3.filter(sg => sg[0] < 93), ...SEGH4];
const TL = VVOZ ? SEGVOZ : VHIST ? SEGHF : VSONG ? SEGSONG : VFULL2 ? SEGFULL2 : VFULL ? SEGFULL : V16 ? SEG16 : SEG3, DURX = VVOZ ? 848.47 : VHIST ? 157 : VSONG ? DSONG : VFULL2 ? DUR3 + SHIFT + OFF : VFULL ? DUR3 + SHIFT : V16 ? 16.02 : DUR3;
const KARAOKE = VSONG || VFULL2 || VFULL || V16;

function render3(t) {
  const sg = TL.find(s => t >= s[0] && t < s[1]) || TL[TL.length - 1];
  const sc = sg[2], lt = sg[3](t), segT = t - sg[0], d = sg[1] - sg[0];
  if (VVOZ) sc.E = sg[6] || {};
  if (VVOZ ? !Object.prototype.hasOwnProperty.call(sc, 's') : !sc.s) sc.build();   // las variantes (Object.create) se construyen aparte
  ctx.save(); ctx.globalAlpha = 1; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.shadowBlur = 0; sc.bg && sc.bg(lt); ctx.restore();
  bctx.drawImage(cv, 0, 0); bgTex.needsUpdate = true;
  const camera = sc.update(lt); sc.s.background = bgTex;
  bloom.threshold = sc.thr || 0.85; rpass.scene = sc.s; rpass.camera = camera; composer.render();
  ctx.drawImage(renderer.domElement, 0, 0, W, H);
  ctx.save(); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; sc.fg && sc.fg(lt); ctx.restore();
  ctx.save(); if (VVOZ) drawSubs(t); else if (KARAOKE && sg[4] && typeof sg[4][0][0] === 'object') karaoke(sg[4], t - (sg[5] || 0), segT, d); else lyric(sg[4], segT, d); ctx.restore();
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
