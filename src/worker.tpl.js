// LAN-Turniere für Cloudflare Workers mit D1-Datenbank (Binding-Name: DB)
const HTML = __HTML__;
const COLS = ['players', 'tournaments', 'results', 'config', 'sips'];
let ready = false;
async function init(db) {
  if (ready) return;
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS docs (col TEXT, id TEXT, data TEXT, PRIMARY KEY (col, id))'),
    db.prepare('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v INTEGER)'),
    db.prepare("INSERT OR IGNORE INTO meta (k, v) VALUES ('v', 1)")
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
