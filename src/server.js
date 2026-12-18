// LAN-Turniere: lokaler Server ohne Zusatzpakete. Start: node server.js
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const PORT = +process.env.PORT || 8080;
const DIR = __dirname, FILE = path.join(DIR, 'daten.json');
const HTML = fs.readFileSync(path.join(DIR, 'index.html'));
/*WATTEN*/
const games = db0 => db0.games || (db0.games = {});
const waiters = new Set();
const COLS = ['players', 'tournaments', 'results', 'config', 'sips', 'spiele', 'polls', 'votes', 'cases'];
let db = { v: 1, docs: { players: {}, tournaments: {}, results: {}, config: {}, sips: {}, spiele: {}, polls: {}, votes: {} } };
try { db = JSON.parse(fs.readFileSync(FILE, 'utf8')) } catch {}
for (const c of COLS) db.docs[c] = db.docs[c] || {};
let saveT;
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { fs.writeFileSync(FILE + '.tmp', JSON.stringify(db)); fs.renameSync(FILE + '.tmp', FILE) }, 200) };
const send = (res, code, body, type = 'application/json') => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)) };
setInterval(() => { let ch = false; for (const x of Object.values(games(db))) { const g = JSON.parse(JSON.stringify(x.g)); if (WAT.tick(g, Date.now(), db.docs.players)) { const lr = WAT.linkResult(g); if (lr && !db.docs.results[lr.id]) { db.docs.results[lr.id] = lr.data; db.v++ } g.updated = Date.now(); x.g = g; x.ver++; ch = true } } if (ch) { save(); wake() } }, 400);
function wake() { for (const w of waiters) w(); waiters.clear() }
function watten(u, req, res) {
  const G = games(db), p = u.pathname.slice(7);
  if (p === 'list') return send(res, 200, Object.values(G).filter(x => x.g.updated > Date.now() - 3 * 864e5).sort((a, b) => b.g.updated - a.g.updated).map(({ g }) => ({ id: g.id, name: g.name, seats: g.seats, status: g.status, score: g.score, target: g.target })));
  if (p === 'get') {
    const id = u.searchParams.get('id'), me = u.searchParams.get('me'), v = +u.searchParams.get('v');
    const reply = () => { const x = G[id]; send(res, 200, x ? { ver: x.ver, g: WAT.view(x.g, me) } : { gone: true }) };
    if (!G[id] || G[id].ver !== v) return reply();
    const t = setTimeout(() => { waiters.delete(f); reply() }, 20000);
    const f = () => { clearTimeout(t); reply() };
    waiters.add(f); return;
  }
  if (p === 'act' && req.method === 'POST') {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 1e5) req.destroy() });
    req.on('end', () => {
      let b; try { b = JSON.parse(body) } catch { return send(res, 400, { error: 'bad request' }) }
      const { id, me, a } = b || {};
      if (typeof id !== 'string' || typeof me !== 'string' || !a) return send(res, 400, { error: 'bad request' });
      if (a.type === 'create') G[id] = { ver: 1, g: WAT.newTable(id, a.name, a.target, Date.now(), a) };
      else if (a.type === 'close') delete G[id];
      else {
        const x = G[id]; if (!x) return send(res, 200, { error: 'Tisch gibt es nicht mehr.' });
        const g = JSON.parse(JSON.stringify(x.g));
        const err = WAT.act(g, a, me, db.docs.players);
        if (!err) WAT.runBots(g, db.docs.players);
        if (err) return send(res, 200, { error: err, ver: x.ver, g: WAT.view(x.g, me) });
        const lr = x.g.status !== 'over' && WAT.linkResult(g);
        if (lr && !db.docs.results[lr.id]) { db.docs.results[lr.id] = lr.data; db.v++ }
        g.updated = Date.now(); x.g = g; x.ver++;
      }
      save(); wake();
      const x = G[id]; send(res, 200, x ? { ok: true, ver: x.ver, g: WAT.view(x.g, me) } : { ok: true });
    });
    return;
  }
  send(res, 404, { error: 'nicht gefunden' });
}
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/api/w/')) return watten(u, req, res);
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
  if (u.pathname === '/kc3d.js') return send(res, 200, fs.readFileSync(path.join(DIR, 'kc3d.js')), 'text/javascript; charset=utf-8');
  send(res, 404, 'nicht gefunden', 'text/plain');
}).listen(PORT, () => {
  console.log('\nLAN-Turniere läuft! Öffne auf den Handys im WLAN:');
  for (const l of Object.values(os.networkInterfaces()).flat()) if (l && l.family === 'IPv4' && !l.internal) console.log(`   http://${l.address}:${PORT}`);
  console.log(`Auf diesem PC: http://localhost:${PORT}\nFenster offen lassen. Beenden mit Strg+C.\n`);
});
