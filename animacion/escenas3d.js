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
function toScreen(v, camera) { const p = v.clone().project(camera); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; }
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
  const boy = ch === BOY, pal = { ...ch.pal }, hair = boy ? 'H' : 'Y', shirt = boy ? 'K' : 'W', pants = boy ? 'P' : 'J';
  const G = new THREE.Group(), parts = { G };
  const grp = (x, y, z, parent = G) => { const g = new THREE.Group(); g.position.set(x * P, y * P, z * P); parent.add(g); return g; };
  const side = boy ? ['HHHHHHHH', 'HHHHHHHH', 'SHHHHHHH', 'SSSHHHHH', 'SSSSsHHH', 'SSSSSHHH', 'SSSSSSHH', 'SSSSSSSS'] : hairRows(8, 8, 3);
  const head = pboxMesh(8, 8, 8, [side, mirrorRows(side), fill(8, 8, hair), fill(8, 8, 'S'), ch.head, boy ? fill(8, 8, 'H') : hairRows(8, 8, 4)], pal);
  parts.faces = [ctex(tex(ch.head, pal)), ctex(tex(ch.headSmile, pal))];
  parts.setSmile = s => { head.material[4].map = parts.faces[s ? 1 : 0]; };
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
    const gold = phys({ color: '#f2c14e', metalness: 1, roughness: 0.17, clearcoat: 0.6 });
    const frame = new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 28, 140), gold); frame.scale.set(1, 1.32, 1); M.add(frame);
    const inner = new THREE.Mesh(new THREE.TorusGeometry(0.93, 0.025, 12, 140), phys({ color: '#ff8fbf', metalness: 0.7, roughness: 0.25 })); inner.scale.set(1, 1.32, 1); inner.position.z = 0.03; M.add(inner);
    const pearlM = phys({ color: '#fff6e8', roughness: 0.12, metalness: 0.25, iridescence: 0.8, clearcoat: 1 });
    for (let i = 0; i < 34; i++) { const a = i / 34 * Math.PI * 2; const p = new THREE.Mesh(new THREE.SphereGeometry(i % 2 ? 0.06 : 0.08, 20, 14), i % 2 ? gold : pearlM); p.position.set(Math.cos(a) * 1.12, Math.sin(a) * 1.46, 0.02); M.add(p); }
    this.gems = [];
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8; const g = new THREE.Mesh(new THREE.OctahedronGeometry(0.085), phys({ color: i % 2 ? '#ff4d8d' : '#5ee7ff', roughness: 0.02, metalness: 0.1, clearcoat: 1, emissive: i % 2 ? '#ff2070' : '#20c0ff', emissiveIntensity: 0.6 }));
      g.position.set(Math.cos(a) * 1.0, Math.sin(a) * 1.32, 0.1); M.add(g); this.gems.push(g); }
    // corazón de la corona
    const hs = new THREE.Shape(); hs.moveTo(5, 5); hs.bezierCurveTo(5, 5, 4, 0, 0, 0); hs.bezierCurveTo(-6, 0, -6, 7, -6, 7); hs.bezierCurveTo(-6, 11, -3, 15.4, 5, 19); hs.bezierCurveTo(12, 15.4, 16, 11, 16, 7); hs.bezierCurveTo(16, 7, 16, 0, 10, 0); hs.bezierCurveTo(7, 0, 5, 5, 5, 5);
    const hg = new THREE.ExtrudeGeometry(hs, { depth: 3, bevelEnabled: true, bevelThickness: 1.5, bevelSize: 1.2, bevelSegments: 4, curveSegments: 24 }); hg.center(); hg.rotateZ(Math.PI);
    this.crest = new THREE.Group(); this.crest.position.set(0, 1.68, 0.05); M.add(this.crest);
    const hGold = new THREE.Mesh(hg, gold); hGold.scale.setScalar(0.022); hGold.position.z = -0.03; this.crest.add(hGold);
    const hRed = new THREE.Mesh(hg, phys({ color: '#ff2a55', roughness: 0.15, clearcoat: 1, emissive: '#ff1040', emissiveIntensity: 0.35 })); hRed.scale.setScalar(0.016); hRed.position.z = 0.04; this.crest.add(hRed);
    // lazo
    const bowM = phys({ color: '#ff6fa8', roughness: 0.35, sheen: 1, sheenColor: '#ffd1e6' });
    [-1, 1].forEach(sd => { const l = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.045, 12, 30), bowM); l.scale.set(1.3, 0.8, 1); l.position.set(sd * 0.16, -1.58, 0.05); M.add(l); });
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), bowM); knot.position.set(0, -1.58, 0.07); M.add(knot);
    // cristal con la foto
    const pt = photoTex(CARA2); const ax = 0.9 / 1.22; pt.repeat.set(ax, 1); pt.offset.set((1 - ax) / 2, 0);
    this.glassM = std({ map: pt, emissiveMap: pt, emissive: '#ffffff', emissiveIntensity: 0.3, roughness: 0.12, metalness: 0 });
    const disc = new THREE.CircleGeometry(1, 96);
    const glass = new THREE.Mesh(disc, this.glassM); glass.scale.set(0.9, 1.22, 1); M.add(glass);
    this.fogM = new THREE.MeshBasicMaterial({ color: '#fff0f8', transparent: true, opacity: 1 });
    const fog = new THREE.Mesh(disc, this.fogM); fog.scale.set(0.9, 1.22, 1); fog.position.z = 0.006; M.add(fog);
    const sc = document.createElement('canvas'); sc.width = 256; sc.height = 256; const sx = sc.getContext('2d');
    sx.fillStyle = 'rgba(255,255,255,0.55)'; sx.beginPath(); sx.moveTo(60, 0); sx.lineTo(100, 0); sx.lineTo(40, 256); sx.lineTo(0, 256); sx.fill();
    sx.fillStyle = 'rgba(255,255,255,0.3)'; sx.beginPath(); sx.moveTo(115, 0); sx.lineTo(128, 0); sx.lineTo(68, 256); sx.lineTo(55, 256); sx.fill();
    this.shineT = ctex(sc, false); this.shineT.wrapS = THREE.RepeatWrapping; this.shineT.repeat.set(0.5, 1);
    const shine = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ map: this.shineT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); shine.scale.set(0.9, 1.22, 1); shine.position.z = 0.012; M.add(shine);
    const back = new THREE.Mesh(new THREE.CircleGeometry(1.1, 64), gold); back.scale.set(1, 1.32, 1); back.rotation.y = Math.PI; back.position.z = -0.04; M.add(back);
    // diamante
    const pts = [[0.001, -1.05], [1, 0], [1, 0.07], [0.62, 0.46], [0.001, 0.46]].map(([x, y]) => new THREE.Vector2(x, y));
    const dg = new THREE.LatheGeometry(pts, 10); this.dMat = phys({ color: '#c8f4ff', roughness: 0, metalness: 0.05, iridescence: 1, iridescenceIOR: 1.6, clearcoat: 1, flatShading: true, envMapIntensity: 1.6, emissive: '#4fb3ff', emissiveIntensity: 0.06, transparent: true, opacity: 0.96 });
    this.D = new THREE.Mesh(dg, this.dMat); this.D.visible = false; s.add(this.D);
    this.minis = []; for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(dg, this.dMat); m.scale.setScalar(0.17); m.visible = false; s.add(m); this.minis.push(m); }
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
      this.D.scale.setScalar(Math.max(0.001, 1.05 * k * pop)); this.D.position.set(0, 0.45 + bob, 0); this.D.rotation.set(0.25 + Math.sin(t) * 0.1, phi + t * 0.9, 0);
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
      if (i % 3) { ctx.fillStyle = i % 2 ? '#ff8fbf' : '#ffc2dc'; ctx.beginPath(); ctx.ellipse(0, 0, 9, 5, 0, 0, 7); ctx.fill(); } else { ctx.fillStyle = '#ff3b6b'; heartPath(ctx, 0, -6, 9); ctx.fill(); }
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
    const s = newScene(0.5), c = cam(40);
    s.add(new THREE.HemisphereLight('#8f8ad8', '#3a2a20', 0.7));
    const moon = sun(s, '#b9c8ff', 1.4, V(5, 9, 6), 9);
    const lamp = new THREE.PointLight('#ffc27a', 14, 12, 1.6); lamp.position.set(4.6, 3.2, 1); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); s.add(lamp);
    const wood = document.createElement('canvas'); wood.width = wood.height = 512; const wx = wood.getContext('2d'); const r = rng(41);
    for (let i = 0; i < 8; i++) { wx.fillStyle = mix('#8b5a34', '#a0703f', r()); wx.fillRect(0, i * 64, 512, 64); wx.fillStyle = 'rgba(60,30,10,0.35)'; wx.fillRect(0, i * 64, 512, 3); for (let k = 0; k < 6; k++) { wx.fillStyle = 'rgba(60,30,10,0.12)'; wx.fillRect(r() * 512, i * 64 + r() * 60, 80 + r() * 120, 2); } }
    const wt = ctex(wood, false); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(3, 3);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), std({ map: wt, roughness: 0.45, metalness: 0.05 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor);
    const wallM = std({ color: '#3f3878', roughness: 0.9 }); const wall = new THREE.Mesh(new THREE.PlaneGeometry(24, 16), wallM); wall.position.set(0, 8, -3); wall.receiveShadow = true; s.add(wall);
    // ventana con luna
    const wc = document.createElement('canvas'); wc.width = 256; wc.height = 256; const x = wc.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#0b1033'); g.addColorStop(1, '#24306b'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    x.fillStyle = '#fff6c8'; x.beginPath(); x.arc(170, 80, 34, 0, 7); x.fill(); x.fillStyle = '#0f1438'; x.beginPath(); x.arc(156, 70, 30, 0, 7); x.fill(); x.fillStyle = '#fff'; for (let i = 0; i < 30; i++) x.fillRect(r() * 256, r() * 256, 2, 2);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), new THREE.MeshBasicMaterial({ map: ctex(wc, false) })); win.position.set(4.2, 7.2, -2.95); s.add(win);
    const frM = std({ color: '#ece6ff', roughness: 0.5 }); [[4.2, 8.65, 3.1, 0.18], [4.2, 5.75, 3.1, 0.18], [2.75, 7.2, 0.18, 3.1], [5.65, 7.2, 0.18, 3.1], [4.2, 7.2, 0.12, 2.8], [4.2, 7.2, 2.8, 0.12]].forEach(([px, py, w, h]) => { const b = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.15, 2, 0.04), frM); b.position.set(px, py, -2.9); s.add(b); });
    // cama
    const rb = (w, h, d, m, rr = 0.15) => { const me = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, rr), m); me.castShadow = me.receiveShadow = true; return me; };
    const bedW = std({ color: '#8b5a34', roughness: 0.5 });
    const fr = rb(7, 0.7, 3, bedW); fr.position.set(0, 0.6, 0); s.add(fr);
    const hb = rb(0.4, 2.6, 3, bedW); hb.position.set(-3.6, 1.3, 0); s.add(hb); const fb = rb(0.4, 1.6, 3, bedW); fb.position.set(3.6, 0.8, 0); s.add(fb);
    const mat = rb(6.6, 0.6, 2.8, std({ color: '#f5f5ff', roughness: 0.8 }), 0.2); mat.position.set(0, 1.2, 0); s.add(mat);
    const pil = rb(1.4, 0.55, 2.0, std({ color: '#ffffff', roughness: 0.9 }), 0.25); pil.position.set(-2.6, 1.75, 0); s.add(pil);
    const bc = document.createElement('canvas'); bc.width = bc.height = 256; const bx = bc.getContext('2d'); bx.fillStyle = '#5b7cfa'; bx.fillRect(0, 0, 256, 256); bx.fillStyle = '#7d97ff'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { bx.beginPath(); heartPath(bx, 32 + i * 64, 18 + j * 64, 14); bx.fill(); }
    this.blanket = rb(4.3, 2.1, 3.0, std({ map: ctex(bc, false), roughness: 0.95 }), 0.4); this.blanket.position.set(0.9, 2.35, 0.05); s.add(this.blanket);
    // mesita y lámpara
    const ns = rb(1.2, 1.6, 1.2, bedW); ns.position.set(4.6, 0.8, 0); s.add(ns);
    const lb = new THREE.Mesh(new THREE.SphereGeometry(0.38, 24, 16), std({ color: '#ffe0a8', emissive: '#ffb45a', emissiveIntensity: 2.2 })); lb.position.set(4.6, 2.2, 0); s.add(lb);
    // él dormido
    this.boy = buildAvatar(true); this.boy.setSleep(true); this.boy.armL.visible = this.boy.armR.visible = false;
    this.boy.G.rotation.z = Math.PI / 2; this.boy.G.position.set(2.4, 2.25, 0.1); this.boy.G.scale.setScalar(0.92); s.add(this.boy.G);
    // nube de sueño con ella
    this.cloud = new THREE.Group(); s.add(this.cloud);
    const cm = phys({ color: '#ffffff', roughness: 0.85, emissive: '#fff0fa', emissiveIntensity: 0.35, sheen: 1, sheenColor: '#ffd6ec' });
    [[0, 0, 1.7], [-1.6, -0.2, 1.25], [1.6, -0.2, 1.25], [-0.8, 0.9, 1.25], [0.9, 0.9, 1.35], [-2.6, -0.5, 0.9], [2.6, -0.5, 0.9], [0, -0.8, 1.4], [-1.4, -1, 1.0], [1.4, -1, 1.0]].forEach(([px, py, rr]) => { const sp = new THREE.Mesh(new THREE.SphereGeometry(rr, 32, 24), cm); sp.position.set(px, py, -0.6); this.cloud.add(sp); });
    const glow = new THREE.Mesh(new THREE.CircleGeometry(1.9, 48), new THREE.MeshBasicMaterial({ color: '#ffd1ea', transparent: true, opacity: 0.9 })); glow.scale.set(1.3, 0.95, 1); glow.position.set(0, -0.1, 1.05); this.cloud.add(glow);
    this.girl = buildAvatar(false); this.girl.G.scale.setScalar(0.42); this.girl.G.position.set(0, -1.15, 1.2); this.cloud.add(this.girl.G);
    this.bubbles = [[-2.3, 3.3, 0.22, 0.6], [-1.9, 4.0, 0.32, 0.9], [-1.3, 4.8, 0.42, 1.2]].map(([px, py, rr, st]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(rr, 24, 16), cm); m.position.set(px, py, 0.6); s.add(m); return [m, st]; });
    Object.assign(this, { s, c });
  },
  update(t) {
    const br = Math.sin(t * 2.2); this.blanket.scale.y = 1 + br * 0.03; this.boy.pose({ headZ: br * 0.02 });
    this.bubbles.forEach(([m, st]) => { const k = easeOutBack((t - st) / 0.35); m.visible = k > 0; m.scale.setScalar(Math.max(0.001, k)); });
    const ck = easeOutBack((t - 1.5) / 0.6); this.cloud.visible = ck > 0; this.cloud.scale.setScalar(Math.max(0.001, ck)); this.cloud.position.set(0.2, 7.2 + Math.sin(t * 1.6) * 0.12, 0);
    this.girl.pose({ armR: 2.1 + Math.sin(t * 6) * 0.25, armL: 0.3, headZ: Math.sin(t * 2) * 0.08 });
    this.c.position.set(0.2, 4.4, 16.5); this.c.lookAt(0.2, 4.1, 0);
    this.headScreen = toScreen(V(-2.2, 2.6, 0.6), this.c); this.cloudScreen = toScreen(V(0.2, 7.2, 0.5), this.c); this.ck = ck;
    bloom.strength = 0.35;
    return this.c;
  },
  bg() { ctx.fillStyle = '#2d2a5a'; ctx.fillRect(0, 0, W, H); },
  fg(t) {
    const [hx, hy] = this.headScreen; ctx.font = `900 42px ${FONT}`; ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) { const lt = (t + i * 0.7) % 2.1; ctx.globalAlpha = Math.sin(lt / 2.1 * Math.PI); ctx.fillStyle = '#fff'; ctx.fillText('z', hx + 40 + lt * 50 + Math.sin(lt * 4) * 10, hy - 40 - lt * 120); } ctx.globalAlpha = 1;
    if (this.ck > 0.5) { const [cx, cy] = this.cloudScreen, r = rng(26); for (let i = 0; i < 9; i++) { const a = r() * 6.28, p = r() * 6; ctx.globalAlpha = Math.max(0, Math.sin(t * 3 + p)); sparkle(ctx, cx + Math.cos(a) * 250, cy + Math.sin(a) * 130, 12, '#ffd23f'); }
      ctx.globalAlpha = 1; ctx.fillStyle = '#ff3b6b'; heartPath(ctx, cx - 190, cy - 30 + Math.sin(t * 3) * 6, 16); ctx.fill(); heartPath(ctx, cx + 190, cy - 50 + Math.cos(t * 3) * 6, 12); ctx.fill(); }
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
const TL = VSONG ? SEGSONG : VFULL2 ? SEGFULL2 : VFULL ? SEGFULL : V16 ? SEG16 : SEG3, DURX = VSONG ? DSONG : VFULL2 ? DUR3 + SHIFT + OFF : VFULL ? DUR3 + SHIFT : V16 ? 16.02 : DUR3;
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
