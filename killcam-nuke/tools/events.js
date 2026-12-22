const { chromium } = require('playwright'); const srv = require('./serve'); const fs = require('fs');
(async () => {
  const { server, port } = await srv.start();
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(`http://127.0.0.1:${port}/${process.argv[3] || 'index.html'}?w=640&h=360&msaa=0`); await p.waitForFunction('window.KCR_READY', null, { timeout: 180000 });
  const ev = await p.evaluate(() => window.KCR_EVENTS()); fs.writeFileSync(process.argv[2], JSON.stringify(ev)); console.log('events', ev.shots.length, 'shots', ev.whiz.length, 'whiz');
  await b.close(); server.close();
})();
