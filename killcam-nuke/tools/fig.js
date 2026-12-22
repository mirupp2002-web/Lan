// Figuren-Studio: node tools/fig.js ORDNER  -> Nahaufnahmen von Michi und Thorsten (Gesicht, Seite, Hinterkopf, Hand, Oberkörper) als Kontaktbogen-Einzelbilder
let chromium; try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('playwright-core')) } const srv = require('./serve'), fs = require('fs');
require('esbuild').buildSync({ bundle: true, format: 'iife', target: 'es2022', logLevel: 'warning', entryPoints: ['src/fig/main.js'], outfile: 'dist/fig.js' });
(async () => {
  const { server, port } = await srv.start(), b = await chromium.launch(process.env.KC_GPU ? { channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] } : { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 1000 } }); p.on('console', m => { const t = m.text(); if (!/GPU stall|GL Driver|404/.test(t)) console.log('[page]', t.slice(0, 1500)) }); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(`http://127.0.0.1:${port}/fig.html?w=800&h=800&sub=16`); await p.waitForFunction('window.KCR_READY', null, { timeout: 90000 });
  const S = { front: ['head', [0, .02, 1.05], 17], drei: ['head', [.65, .08, .82], 17], seite: ['head', [1.05, .04, .05], 17], hinten: ['head', [-.35, .15, -1.0], 17], hand: ['hand', [.35, .1, .42], 22], ruecken: ['hand', [-.30, .16, -.40], 20], bauch: ['spine', [2.6, -.15, .1], 32], schraeg: ['spine', [1.9, -.3, 2.3], 38], po: ['spine', [-1.8, -.3, -2.4], 38], oben: ['spine', [.3, .1, 1.9], 24] }, only = process.argv[3] && process.argv[3].split(',');
  fs.mkdirSync(process.argv[2], { recursive: true });
  for (const who of ['michi', 'thor']) for (const [n, [part, off, fov]] of Object.entries(S)) { if (only && !only.includes(n)) continue; const d = await p.evaluate(a => window.SHOT(...a), [who, part, off, fov]); fs.writeFileSync(`${process.argv[2]}/${who}-${n}.jpg`, Buffer.from(d.split(',')[1], 'base64')) }
  await b.close(); server.close();
})();
