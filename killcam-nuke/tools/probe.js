// Führt JS-Code in einer Seite mit THREE aus: node tools/probe.js script.js  (Skript liefert JSON per `return`)
const { chromium } = require('playwright'); const srv = require('./serve'); const fs = require('fs');
(async () => {
  const { server, port } = await srv.start();
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('console', m => console.log('[page]', m.text())); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(`http://127.0.0.1:${port}/probe.html`);
  const code = fs.readFileSync(process.argv[2], 'utf8');
  const out = await p.evaluate(`(async()=>{${code}})()`);
  if (out !== undefined) console.log(typeof out === 'string' ? out : JSON.stringify(out, null, 1));
  await b.close(); server.close();
})();
