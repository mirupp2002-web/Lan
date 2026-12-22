// Prüft die Choreografie auf Sprünge und schreibt die Ereignisliste für den Ton: node tools/check.js audio/events.json
const { chromium } = require('playwright'); const srv = require('./serve'); const fs = require('fs');
(async () => {
  const { server, port } = await srv.start(); const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 320, height: 180 } }); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => /INIT/.test(m.text()) && console.log(m.text()));
  await p.goto(`http://127.0.0.1:${port}/index.html?w=320&h=180&msaa=0`); await p.waitForFunction('window.KCR_READY', null, { timeout: 90000 });
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(await p.evaluate(() => KCR_EVENTS())));
  console.log((await p.evaluate(() => KCR_JUMPS())).map(x => x.join(' ')).join('\n') || 'keine Sprünge'); await b.close(); server.close();
})();
