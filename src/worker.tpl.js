// LAN-Turniere für Cloudflare Workers mit D1-Datenbank (Binding-Name: DB)
const HTML = __HTML__;
__WATTEN__
const sleep = ms => new Promise(r => setTimeout(r, ms));
const COLS = ['players', 'tournaments', 'results', 'config', 'sips', 'spiele', 'polls', 'votes', 'cases'];
let ready = false;
async function init(db) {
  if (ready) return;
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS docs (col TEXT, id TEXT, data TEXT, PRIMARY KEY (col, id))'),
    db.prepare('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v INTEGER)'),
    db.prepare("INSERT OR IGNORE INTO meta (k, v) VALUES ('v', 1)"),
    db.prepare('CREATE TABLE IF NOT EXISTS games (id TEXT PRIMARY KEY, ver INTEGER, data TEXT, updated INTEGER)')
  ]);
  ready = true;
}
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.pathname === '/' || u.pathname === '/index.html') return new Response(HTML, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
    if (!env.DB) return json({ error: 'Datenbank fehlt: D1-Binding mit Namen DB anlegen' }, 500);
    await init(env.DB);
    if (u.pathname === '/api/state') {
      const v = (await env.DB.prepare("SELECT v FROM meta WHERE k='v'").first('v')) || 1;
      if (+u.searchParams.get('v') === v) return json({ v, poll: 8000 });
      const { results } = await env.DB.prepare('SELECT col, id, data FROM docs').all();
      const docs = Object.fromEntries(COLS.map(c => [c, {}]));
      for (const r of results) if (docs[r.col]) docs[r.col][r.id] = JSON.parse(r.data);
      return json({ v, poll: 8000, docs });
    }
    if (u.pathname.startsWith('/api/w/')) return watten(u, req, env.DB);
    if (u.pathname === '/api/write' && req.method === 'POST') {
      let ops;
      try { ({ ops } = await req.json()) } catch { return json({ error: 'bad request' }, 400) }
      if (!Array.isArray(ops) || ops.length > 200) return json({ error: 'bad request' }, 400);
      const st = [];
      for (const o of ops) {
        if (!COLS.includes(o.col) || typeof o.id !== 'string' || o.id.length > 200) return json({ error: 'bad request' }, 400);
        if (o.op === 'put') st.push(env.DB.prepare('INSERT OR REPLACE INTO docs (col, id, data) VALUES (?, ?, ?)').bind(o.col, o.id, JSON.stringify(o.data)));
        else if (o.op === 'del') st.push(env.DB.prepare('DELETE FROM docs WHERE col = ? AND id = ?').bind(o.col, o.id));
      }
      st.push(env.DB.prepare("UPDATE meta SET v = v + 1 WHERE k='v'"));
      await env.DB.batch(st);
      return json({ ok: true });
    }
    return new Response('nicht gefunden', { status: 404 });
  }
};

// ---------- Blindwatten ----------
async function loadPlayers(db) {
  const pr = await db.prepare("SELECT id, data FROM docs WHERE col = 'players'").all();
  return Object.fromEntries(pr.results.map(r => [r.id, JSON.parse(r.data)]));
}
async function watten(u, req, db) {
  const p = u.pathname.slice(7);
  if (p === 'list') {
    const { results } = await db.prepare('SELECT data FROM games WHERE updated > ? ORDER BY updated DESC LIMIT 30').bind(Date.now() - 3 * 864e5).all();
    return json(results.map(r => { const g = JSON.parse(r.data); return { id: g.id, name: g.name, seats: g.seats, status: g.status, score: g.score, target: g.target } }));
  }
  if (p === 'get') {
    const id = u.searchParams.get('id'), me = u.searchParams.get('me'), v = +u.searchParams.get('v');
    let players = null;
    for (let i = 0; i < 35; i++) {
      const r = await db.prepare('SELECT ver, data FROM games WHERE id = ?').bind(id).first();
      if (!r) return json({ gone: true });
      const g = JSON.parse(r.data);
      if (g.hand && g.hand.phase === 'take') {
        players = players || await loadPlayers(db);
        if (WAT.tick(g, Date.now(), players)) {
          g.updated = Date.now();
          const w = await db.prepare('UPDATE games SET ver = ver + 1, data = ?, updated = ? WHERE id = ? AND ver = ?').bind(JSON.stringify(g), g.updated, id, r.ver).run();
          if (w.meta.changes) return json({ ver: r.ver + 1, g: WAT.view(g, me) });
          continue;
        }
      }
      if (r.ver !== v || i === 34) return json({ ver: r.ver, g: WAT.view(g, me) });
      await sleep(450);
    }
  }
  if (p === 'act' && req.method === 'POST') {
    let b;
    try { b = await req.json() } catch { return json({ error: 'bad request' }, 400) }
    const { id, me, a } = b || {};
    if (typeof id !== 'string' || id.length > 40 || typeof me !== 'string' || !a) return json({ error: 'bad request' }, 400);
    if (a.type === 'create') {
      await db.prepare('INSERT INTO games (id, ver, data, updated) VALUES (?, 1, ?, ?)').bind(id, JSON.stringify(WAT.newTable(id, a.name, a.target, Date.now())), Date.now()).run();
      return json({ ok: true });
    }
    if (a.type === 'close') { await db.prepare('DELETE FROM games WHERE id = ?').bind(id).run(); return json({ ok: true }) }
    const players = await loadPlayers(db);
    for (let t = 0; t < 5; t++) {
      const r = await db.prepare('SELECT ver, data FROM games WHERE id = ?').bind(id).first();
      if (!r) return json({ error: 'Tisch gibt es nicht mehr.' });
      const g = JSON.parse(r.data);
      const err = WAT.act(g, a, me, players);
      if (!err) WAT.runBots(g, players);
      if (err) return json({ error: err, ver: r.ver, g: WAT.view(g, me) });
      g.updated = Date.now();
      const w = await db.prepare('UPDATE games SET ver = ver + 1, data = ?, updated = ? WHERE id = ? AND ver = ?').bind(JSON.stringify(g), g.updated, id, r.ver).run();
      if (w.meta.changes) return json({ ok: true, ver: r.ver + 1, g: WAT.view(g, me) });
    }
    return json({ error: 'Zu viel los, bitte nochmal.' });
  }
  return json({ error: 'nicht gefunden' }, 404);
}
