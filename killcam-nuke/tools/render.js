// Bild-für-Bild-Renderer: node tools/render.js --still "t:x,y,z>x,y,z@fov;..." out.png  |  node tools/render.js out.mp4 [fps]
let chromium; try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('playwright-core')) } const srv = require('./serve'); const fs = require('fs'); const { spawn } = require('child_process');
const args = process.argv.slice(2);
(async () => {
  const { server, port } = await srv.start();
  // KC_GPU=1: echte Grafikkarte über installiertes Edge (Windows), sonst Software-Rendering wie in der Cloud
  const b = await chromium.launch(process.env.KC_GPU ? { channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-webgl', '--force_high_performance_gpu'] } : { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const get = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null };
  const w = +get('--w') || 1920, h = +get('--h') || 1080, msaa = get('--msaa') ?? 4;
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('console', m => { const t = m.text(); if (!/GPU stall|GL Driver/.test(t)) console.log('[page]', t) }); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(`http://127.0.0.1:${port}/${get('--page') || 'index.html'}?w=${w}&h=${h}&msaa=${msaa}${get('--dof') === '0' ? '&dof=0' : ''}${get('--q') ? '&' + get('--q') : ''}`);
  await p.waitForFunction('window.KCR_READY', null, { timeout: 180000 });
  console.log('Renderer:', await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), x = g && g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'unbekannt' }));
  if (args.includes('--still')) {
    const spec = get('--still'), out = args[args.indexOf('--still') + 2]; let n = 0;
    for (const s of spec.split(';')) { // t|px,py,pz>tx,ty,tz@fov  (Kamera nur ohne Szenenanimation)
      const [tt, rest0] = s.split('|'); const rel = rest0 && rest0.startsWith('r:'); const rest = rel ? rest0.slice(2) : rest0; if (rest) { const [a, b2] = rest.split('>'); const [tg, fov] = b2.split('@'); await p.evaluate(o => window.KCR_SET(o), { pos: a.split(',').map(Number), tgt: tg.split(',').map(Number), fov: +fov || 40, rel }) }
      const t0 = Date.now(); const d = await p.evaluate(t => window.KCR_FRAME(t, .93), +tt); console.log('frame', tt, (Date.now() - t0) + 'ms');
      fs.writeFileSync(out.replace('.png', `-${n++}.jpg`), Buffer.from(d.split(',')[1], 'base64'));
    }
    await b.close(); server.close(); return;
  }
  const fps = +(args[1]) || 30, dur = await p.evaluate(() => window.KCR_DURATION), t1 = +get('--to') || dur, t0 = +get('--from') || 0;
  const enc = out => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-threads', '2', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const film = async (out, f0, N) => { const ff = enc(out), T0 = Date.now(); for (let i = 0; i < N; i++) { const d = await p.evaluate(t => window.KCR_FRAME(t, .94), f0 + i / fps); if (!ff.stdin.write(Buffer.from(d.split(',')[1], 'base64'))) await new Promise(r => ff.stdin.once('drain', r)); if (i % 30 === 0) console.log(`frame ${i}/${N}  ${((Date.now() - T0) / 1000 / (i + 1)).toFixed(2)}s/frame`) } ff.stdin.end(); await new Promise(r => ff.on('close', r)) };
  const part = get('--part'); // k/n: Ordner args[0] in Stücken zu 1 s füllen, fertige Stücke überspringen (nach Abbruch einfach neu starten)
  if (part) { const [k, n] = part.split('/').map(Number), C = Math.ceil(dur); for (let c = k; c < C; c += n) { const f = `${args[0]}/c_${String(c).padStart(2, '0')}.mp4`; if (fs.existsSync(f)) continue; await film(f + '.tmp.mp4', c, Math.round(Math.min(1, dur - c) * fps)); fs.renameSync(f + '.tmp.mp4', f); console.log('fertig', f) } }
  else await film(args[0], t0, Math.round((t1 - t0) * fps));
  await b.close(); server.close();
})();
