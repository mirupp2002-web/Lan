// Rendert ein Standbild aus einer Probe-Seite: node tools/shot.js script.js out.png [w h]
// Das Skript liefert per `return` ein Canvas/DataURL-String.
const { chromium } = require('playwright'); const srv = require('./serve'); const fs = require('fs');
(async () => {
  const { server, port } = await srv.start();
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const w = +process.argv[4] || 1000, h = +process.argv[5] || 1000;
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('console', m => console.log('[page]', m.text())); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(`http://127.0.0.1:${port}/probe.html`);
  const code = fs.readFileSync(process.argv[2], 'utf8');
  const out = await p.evaluate(`(async()=>{const W=${w},H=${h};${code}})()`);
  if (typeof out === 'string' && out.startsWith('data:image')) { fs.writeFileSync(process.argv[3], Buffer.from(out.split(',')[1], 'base64')); console.log('saved', process.argv[3]) } else console.log(JSON.stringify(out));
  await b.close(); server.close();
})();
