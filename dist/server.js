// LAN-Turniere: lokaler Server ohne Zusatzpakete. Start: node server.js
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const PORT = +process.env.PORT || 8080;
const DIR = __dirname, FILE = path.join(DIR, 'daten.json');
const HTML = fs.readFileSync(path.join(DIR, 'index.html'));
const COLS = ['players', 'tournaments', 'results', 'config', 'sips'];
let db = { v: 1, docs: { players: {}, tournaments: {}, results: {}, config: {}, sips: {} } };
try { db = JSON.parse(fs.readFileSync(FILE, 'utf8')) } catch {}
for (const c of COLS) db.docs[c] = db.docs[c] || {};
let saveT;
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { fs.writeFileSync(FILE + '.tmp', JSON.stringify(db)); fs.renameSync(FILE + '.tmp', FILE) }, 200) };
const send = (res, code, body, type = 'application/json') => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)) };
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/api/state') {
    const v = +u.searchParams.get('v');
    return send(res, 200, v === db.v ? { v: db.v, poll: 2500 } : { v: db.v, poll: 2500, docs: db.docs });
  }
  if (u.pathname === '/api/write' && req.method === 'POST') {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 2e6) req.destroy() });
    req.on('end', () => {
      try {
        const { ops } = JSON.parse(body);
        for (const o of ops) {
          if (!COLS.includes(o.col) || typeof o.id !== 'string' || o.id.length > 200) throw 0;
          if (o.op === 'put') db.docs[o.col][o.id] = o.data; else if (o.op === 'del') delete db.docs[o.col][o.id];
        }
        db.v++; save(); send(res, 200, { v: db.v });
      } catch { send(res, 400, { error: 'bad request' }) }
    });
    return;
  }
  if (u.pathname === '/' || u.pathname === '/index.html') return send(res, 200, HTML, 'text/html; charset=utf-8');
  send(res, 404, 'nicht gefunden', 'text/plain');
}).listen(PORT, () => {
  console.log('\nLAN-Turniere läuft! Öffne auf den Handys im WLAN:');
  for (const l of Object.values(os.networkInterfaces()).flat()) if (l && l.family === 'IPv4' && !l.internal) console.log(`   http://${l.address}:${PORT}`);
  console.log(`Auf diesem PC: http://localhost:${PORT}\nFenster offen lassen. Beenden mit Strg+C.\n`);
});
