// Renderiza una página de animación cuadro a cuadro y genera el MP4 con la música.
// Uso: node render.mjs [salida.mp4] [--page pagina.html] [--music musica.wav] [--preview t1,t2,...] [--from s --to s] [--fps n]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const out = args.find(a => a.endsWith('.mp4') && !a.startsWith('--')) || path.join(dir, 'ojala_nosotros.mp4');
const pageFile = arg('--page', 'index.html'), musicFile = arg('--music', 'musica.wav');
const preview = arg('--preview', null);
const FPS = Number(arg('--fps', 30));

// servidor estático local (los módulos ES no cargan desde file://)
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const p = path.join(dir, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(dir) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 720, height: 1280 } });
page.on('pageerror', e => { console.error('page error', e); process.exit(1); });
page.on('console', m => { if (m.type() === 'error') console.error('console:', m.text()); });
await page.goto(base + pageFile + '?capture');
await page.waitForFunction(() => window.READY !== undefined && typeof window.render === 'function' && (!window.NO_AUTO || window.PAGE_OK === true), null, { timeout: 120000 });
await page.evaluate(async () => { await document.fonts.ready; await window.READY; });
const grab = async (t, fmt = 'image/jpeg') => {
  const url = await page.evaluate(async ([t, fmt]) => { await render(t); return document.getElementById('c').toDataURL(fmt, 0.93); }, [t, fmt]);
  return Buffer.from(url.split(',')[1], 'base64');
};

if (preview) {
  for (const t of preview.split(',').map(Number)) { const t0 = Date.now(); fs.writeFileSync(path.join(dir, `preview_${t}.png`), await grab(t, 'image/png')); console.log(`t=${t} ${Date.now() - t0}ms`); }
} else {
  const dur = await page.evaluate(() => window.DUR);
  const from = Number(arg('--from', 0)), to = Number(arg('--to', dur));
  const ffArgs = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-'];
  if (from === 0 && to === dur) ffArgs.push('-i', path.join(dir, musicFile), '-c:a', 'aac', '-b:a', '192k', '-shortest');
  ffArgs.push('-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out);
  const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
  const n0 = Math.round(from * FPS), n1 = Math.round(to * FPS), st = Date.now();
  for (let i = n0; i < n1; i++) {
    const buf = await grab(i / FPS);
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if ((i - n0) % 150 === 0) console.log(`cuadro ${i}/${n1}  ${((Date.now() - st) / 1000).toFixed(0)}s`);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  console.log('listo', out);
}
await browser.close();
server.close();
