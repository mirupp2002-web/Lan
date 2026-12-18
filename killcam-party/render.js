// Rendert die Szene (scene.js) Bild für Bild in ein mp4.  Aufruf: node render.js out.mp4 [fps] | node render.js --still t out.png
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const { spawn } = require('child_process');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent('<canvas id=c width=1920 height=1080></canvas>');
  await p.addScriptTag({ path: path.join(__dirname, 'scene.js') });
  p.on('pageerror', e => console.log('ERR', e.message));
  const frame = t => p.evaluate(t => { const c = document.getElementById('c'); PARTY.draw(c.getContext('2d'), t); return c.toDataURL('image/jpeg', .92) }, t);
  if (process.argv[2] === '--still') { for (const t of process.argv[3].split(',')) fs.writeFileSync(process.argv[4].replace('.png', `-${t}.jpg`), Buffer.from((await frame(+t)).split(',')[1], 'base64')); await b.close(); return }
  const fps = +process.argv[3] || 30, dur = await p.evaluate(() => PARTY.DUR);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', process.argv[2]], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < dur * fps; i++) { const d = await frame(i / fps); if (!ff.stdin.write(Buffer.from(d.split(',')[1], 'base64'))) await new Promise(r => ff.stdin.once('drain', r)) }
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); await b.close();
})();
