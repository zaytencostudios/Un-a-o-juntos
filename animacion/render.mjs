// Renderiza index.html cuadro a cuadro y genera el MP4 con la música.
// Uso: node render.mjs [salida.mp4] [--preview t1,t2,...]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const out = args.find(a => a.endsWith('.mp4') && !a.startsWith('--')) || path.join(dir, 'ojala_nosotros.mp4');
const pi = args.indexOf('--preview');
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const pageFile = arg('--page', 'index.html'), musicFile = arg('--music', 'musica.wav');
const FPS = 30;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 720, height: 1280 } });
page.on('pageerror', e => { console.error('page error', e); process.exit(1); });
await page.goto('file://' + path.join(dir, pageFile) + '?capture');
await page.evaluate(async () => { await document.fonts.ready; if (window.READY) await window.READY; });
const grab = async (t, fmt = 'image/jpeg') => {
  const url = await page.evaluate(([t, fmt]) => { render(t); return document.getElementById('c').toDataURL(fmt, 0.93); }, [t, fmt]);
  return Buffer.from(url.split(',')[1], 'base64');
};

if (pi >= 0) {
  for (const t of args[pi + 1].split(',').map(Number)) fs.writeFileSync(path.join(dir, `preview_${t}.png`), await grab(t, 'image/png'));
} else {
  const dur = await page.evaluate(() => window.DUR);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-i', path.join(dir, musicFile), '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n = Math.round(dur * FPS);
  for (let i = 0; i < n; i++) {
    const buf = await grab(i / FPS);
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 150 === 0) console.log(`cuadro ${i}/${n}`);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  console.log('listo', out);
}
await browser.close();
