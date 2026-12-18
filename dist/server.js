// LAN-Turniere: lokaler Server ohne Zusatzpakete. Start: node server.js
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const PORT = +process.env.PORT || 8080;
const DIR = __dirname, FILE = path.join(DIR, 'daten.json');
const HTML = fs.readFileSync(path.join(DIR, 'index.html'));
// Blindwatten: Spiel-Logik. Läuft auf dem Server (entscheidet) und im Browser (Anzeige).
const WAT = (() => {
  const SUITS = ['E', 'G', 'H', 'S'];
  const SUIT_NAME = { E: 'Eichel', G: 'Gras', H: 'Herz', S: 'Schelln' };
  const RANKS = ['7', '8', '9', '10', 'U', 'O', 'K', 'A'];
  const RANK_NAME = { '7': '7er', '8': '8er', '9': '9er', '10': '10er', U: 'Unter', O: 'Ober', K: 'König', A: 'Sau' };
  // Kritische, höchster zuerst
  const KRITS = ['G-K', 'G-7', 'S-7'];
  const GAME_PTS = 2;

  const suit = c => c.split('-')[0];
  const rank = c => c.split('-')[1];
  const cardName = c => SUIT_NAME[suit(c)] + ' ' + RANK_NAME[rank(c)];
  const team = seat => seat % 2;
  const isKrit = c => KRITS.includes(c);
  const isBot = id => typeof id === 'string' && id.startsWith('bot:');
  const botName = id => isBot(id) ? 'Bot ' + id.slice(4) : null;

  function shuffle(a, rnd = Math.random) {
    a = [...a];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
    return a;
  }
  const deck = () => SUITS.flatMap(s => RANKS.map(r => s + '-' + r));

  // Stärke einer Karte im Stich: [Stufe, Rang]. Stufe 3 (Schlag) schlägt sich gegenseitig nicht: der erste gewinnt.
  function level(c, led, schlag, trumpf) {
    if (isKrit(c)) return [5, 3 - KRITS.indexOf(c)];
    if (rank(c) === schlag && suit(c) === trumpf) return [4, 0];
    if (rank(c) === schlag) return [3, 0];
    if (suit(c) === trumpf) return [2, RANKS.indexOf(rank(c))];
    if (suit(c) === led) return [1, RANKS.indexOf(rank(c))];
    return [0, 0];
  }
  function beats(c, best, led, schlag, trumpf) {
    const a = level(c, led, schlag, trumpf), b = level(best, led, schlag, trumpf);
    if (a[0] !== b[0]) return a[0] > b[0];
    if (a[0] === 3 || a[0] === 0) return false;
    return a[1] > b[1];
  }
  // trick: [{seat, c}] in Ausspiel-Reihenfolge
  function trickWinner(trick, schlag, trumpf) {
    const led = suit(trick[0].c);
    let w = 0;
    for (let i = 1; i < trick.length; i++) if (beats(trick[i].c, trick[w].c, led, schlag, trumpf)) w = i;
    return w;
  }
  // Extrapunkte für einen fertigen Stich
  function trickExtras(trick, schlag, trumpf) {
    const wi = trickWinner(trick, schlag, trumpf), win = trick[wi];
    const out = [];
    const beatenKrit = trick.slice(0, wi).filter(x => isKrit(x.c) && team(x.seat) !== team(win.seat)).pop();
    if (isKrit(win.c) && beatenKrit)
      out.push({ team: team(win.seat), type: 'krit', text: `${cardName(win.c)} sticht ${cardName(beatenKrit.c)} (Krit mit Krit)` });
    const led = suit(trick[0].c);
    const plain = trick.every(x => !isKrit(x.c) && rank(x.c) !== schlag && suit(x.c) !== trumpf);
    if (plain && wi > 0 && suit(win.c) === led && team(win.seat) !== team(trick[0].seat))
      out.push({ team: team(win.seat), type: 'dant', text: `Dant: ${cardName(win.c)} sticht ${cardName(trick[0].c)}` });
    return { wi, winner: win.seat, extras: out };
  }

  // opt.seats: 4 Spieler-IDs vorbelegen (Turnierspiel), opt.link: {tid, mid, a, b} Turnierspiel, in das das Ergebnis geht
  function newTable(id, name, target, now, opt) {
    const str = x => typeof x === 'string' && x.length > 0 && x.length <= 60;
    const seats = opt && Array.isArray(opt.seats) && opt.seats.length === 4 ? opt.seats.map(x => str(x) ? x : null) : [null, null, null, null];
    const l = opt && opt.link;
    const link = l && ['tid', 'mid', 'a', 'b'].every(k => str(l[k])) ? { tid: l.tid, mid: l.mid, a: l.a, b: l.b, tn: String(l.tn || '').slice(0, 60) } : null;
    return { id, name: String(name || 'Tisch').slice(0, 40), target: Math.max(5, Math.min(50, +target || 11)), seats, link, status: 'wait', score: [0, 0], games: 0, dealer: 0, hand: null, log: [], created: now, updated: now };
  }

  function ev(g, e) { g.evn = (g.evn || 0) + 1; g.ev = [...(g.ev || []), { ...e, n: g.evn }].slice(-24) }
  function newHand(g, rnd) {
    ev(g, { t: 'deal' });
    g.hand = { st: [0, 0, 0, 0], phase: 'cut', deck: shuffle(deck(), rnd), hands: [[], [], [], []], known: {}, cut: null, kept: false, schlag: null, trumpf: null, turn: null, trick: [], last: null, tricks: [0, 0], extras: [] };
  }
  const cutter = g => (g.dealer + 3) % 4;
  const vorhand = g => (g.dealer + 1) % 4;

  function deal(g) {
    const h = g.hand, d = h.deck;
    // Die abgehobene Karte kommt aus dem Stapel: behalten -> in die Hand des Abhebers, sonst bleibt sie offen auf dem Tisch liegen.
    if (h.cut) d.splice(d.indexOf(h.cut), 1);
    if (h.kept) { h.hands[cutter(g)].push(h.cut); h.known[cutter(g)] = 0 }
    for (let s = 0; s < 4; s++) { const seat = (g.dealer + 1 + s) % 4; while (h.hands[seat].length < 5) h.hands[seat].push(d.shift()) }
    h.deck = [];
    h.phase = 'schlag';
  }

  const logIt = (g, t) => { g.log.push(t); if (g.log.length > 40) g.log.splice(0, g.log.length - 40) };

  // Aktion ausführen. Gibt Fehlertext zurück oder null. Ändert g.
  function act(g, a, pid, players, rnd = Math.random) {
    const seat = g.seats.indexOf(pid);
    const nm = s => botName(g.seats[s]) || (players && players[g.seats[s]] && players[g.seats[s]].name) || 'Platz ' + (s + 1);
    const h = g.hand;
    switch (a.type) {
      case 'sit': {
        if (g.status !== 'wait') return 'Das Spiel läuft schon.';
        const s = +a.seat;
        if (!(s >= 0 && s < 4) || g.seats[s]) return 'Platz ist besetzt.';
        if (seat >= 0) g.seats[seat] = null;
        g.seats[s] = pid; return null;
      }
      case 'bot': case 'unbot': {
        if (g.status !== 'wait') return 'Das Spiel läuft schon.';
        const s = +a.seat;
        if (!(s >= 0 && s < 4)) return 'Ungültig.';
        if (a.type === 'unbot') { if (isBot(g.seats[s])) g.seats[s] = null; return null }
        if (g.seats[s]) return 'Platz ist besetzt.';
        g.seats[s] = 'bot:' + (s + 1); return null;
      }
      case 'leave':
        if (seat < 0) return null;
        if (g.status === 'play') return 'Mitten im Spiel kann man nicht aufstehen.';
        g.seats[seat] = null; return null;
      case 'again':
        if (g.status !== 'over' || seat < 0) return 'Nicht möglich.';
        g.status = 'wait'; g.hand = null; delete g.winner;
        return act(g, { type: 'start' }, pid, players, rnd);
      case 'start':
        if (g.status === 'play') return 'Läuft schon.';
        if (g.seats.some(x => !x)) return 'Es braucht 4 Spieler.';
        if (seat < 0 || isBot(pid)) return 'Du sitzt nicht am Tisch.';
        if (g.seats.every(isBot)) return 'Es braucht mindestens einen Menschen.';
        g.status = 'play'; g.score = [0, 0]; g.games = 0; g.log = [];
        g.dealer = Math.floor(rnd() * 4);
        newHand(g, rnd); logIt(g, `${nm(g.dealer)} gibt.`);
        return null;
    }
    if (g.status !== 'play' || !h) return 'Kein Spiel aktiv.';
    if (seat < 0) return 'Du sitzt nicht am Tisch.';
    switch (a.type) {
      case 'cut': {
        if (h.phase !== 'cut' || seat !== cutter(g)) return 'Du bist nicht dran mit Abheben.';
        // Der Abheber sucht sich eine der 32 verdeckten Karten aus (ohne Angabe: zufällig).
        const i = Number.isInteger(a.idx) && a.idx >= 0 && a.idx < h.deck.length ? a.idx : Math.floor(rnd() * h.deck.length);
        h.cut = h.deck[i];
        if (isKrit(h.cut)) { h.phase = 'keep'; return null }
        logIt(g, `${nm(seat)} hat ${cardName(h.cut)} abgehoben.`); ev(g, { t: 'cut', seat, c: h.cut, kept: false }); deal(g); return null;
      }
      case 'keep': {
        if (h.phase !== 'keep' || seat !== cutter(g)) return 'Nicht möglich.';
        h.kept = !!a.keep;
        logIt(g, h.kept ? `${nm(seat)} hat ${cardName(h.cut)} abgehoben und behält den Krit!` : `${nm(seat)} hat ${cardName(h.cut)} abgehoben und lässt ihn liegen.`);
        ev(g, { t: 'cut', seat, c: h.cut, kept: h.kept }); deal(g); return null;
      }
      case 'schlag': {
        if (h.phase !== 'schlag' || seat !== vorhand(g)) return 'Du sagst den Schlag nicht an.';
        if (!RANKS.includes(a.rank)) return 'Ungültig.';
        h.schlag = a.rank; h.phase = 'trumpf'; logIt(g, `${nm(seat)} hat den Schlag angesagt.`); ev(g, { t: 'ansage', seat, what: 'Schlag', v: RANK_NAME[a.rank] }); return null;
      }
      case 'trumpf': {
        if (h.phase !== 'trumpf' || seat !== g.dealer) return 'Du sagst den Trumpf nicht an.';
        if (!SUITS.includes(a.suit)) return 'Ungültig.';
        h.trumpf = a.suit; h.phase = 'play'; h.turn = vorhand(g); logIt(g, `${nm(seat)} hat den Trumpf angesagt.`); ev(g, { t: 'ansage', seat, what: 'Trumpf', v: SUIT_NAME[a.suit] }); return null;
      }
      case 'play': {
        if (h.phase !== 'play' || seat !== h.turn) return 'Du bist nicht dran.';
        const i = +a.slot, c = h.hands[seat][i];
        if (!c) return 'Die Karte gibt es nicht.';
        h.hands[seat][i] = null;
        if (h.known[seat] === i) delete h.known[seat];
        h.trick.push({ seat, c });
        ev(g, { t: 'play', seat, c });
        if (h.trick.length < 4) { h.turn = (seat + 1) % 4; return null }
        h.phase = 'take'; h.turn = null;
        ev(g, { t: 'trick', cards: h.trick });
        return null;
      }
      case 'take': {
        if (h.phase !== 'take') return 'Da liegt kein Stich.';
        const r = trickExtras(h.trick, h.schlag, h.trumpf);
        const wid = g.seats[r.winner];
        if (seat !== r.winner) return 'DUMM';
        h.tricks[team(r.winner)]++; h.st[r.winner]++;
        h.last = { trick: h.trick, winner: r.winner };
        ev(g, { t: 'take', winner: r.winner });
        for (const x of r.extras) { g.score[x.team]++; h.extras.push(x); logIt(g, `+1 Team ${'AB'[x.team]}: ${x.text}`); ev(g, { t: 'extra', team: x.team, text: x.text }) }
        h.trick = []; h.turn = r.winner;
        const n = h.tricks[0] + h.tricks[1];
        if (n < 5) { h.phase = 'play'; return null }
        const wt = h.tricks[0] > h.tricks[1] ? 0 : 1;
        if (h.tricks[wt] === 5) { g.score[wt]++; h.extras.push({ team: wt, type: 'alle5', text: 'Alle 5 Stiche' }); logIt(g, `+1 Team ${'AB'[wt]}: alle 5 Stiche`); ev(g, { t: 'extra', team: wt, text: 'Alle 5 Stiche' }) }
        g.score[wt] += GAME_PTS; g.games++;
        h.won = wt; h.phase = 'end'; h.turn = null;
        logIt(g, `Schlag war ${RANK_NAME[h.schlag]}, Trumpf ${SUIT_NAME[h.trumpf]}.`);
        logIt(g, `Team ${'AB'[wt]} gewinnt das Spiel ${h.tricks[wt]}:${h.tricks[1 - wt]} (+${GAME_PTS}). Stand ${g.score[0]}:${g.score[1]}`);
        if (Math.max(...g.score) >= g.target && g.score[0] !== g.score[1]) { g.status = 'over'; g.winner = g.score[0] > g.score[1] ? 0 : 1; logIt(g, `Team ${'AB'[g.winner]} hat gewonnen!`) }
        return null;
      }
      case 'next': {
        if (h.phase !== 'end') return 'Das Spiel ist noch nicht fertig.';
        g.dealer = (g.dealer + 1) % 4; newHand(g, rnd); logIt(g, `${nm(g.dealer)} gibt.`); return null;
      }
    }
    return 'Unbekannte Aktion.';
  }
  // Bots spielen blind wie alle anderen: einfach zufällig. Danach ist ein Mensch dran.
  function runBots(g, players, rnd = Math.random) {
    for (let i = 0; i < 60 && g.status === 'play' && g.hand; i++) {
      const h = g.hand, who = { cut: cutter(g), keep: cutter(g), schlag: vorhand(g), trumpf: g.dealer, play: h.turn }[h.phase];
      if (who === undefined || !isBot(g.seats[who])) return;
      const id = g.seats[who];
      const a = h.phase === 'cut' ? { type: 'cut', idx: Math.floor(rnd() * 32) } : h.phase === 'keep' ? { type: 'keep', keep: true }
        : h.phase === 'schlag' ? { type: 'schlag', rank: RANKS[Math.floor(rnd() * 8)] }
        : h.phase === 'trumpf' ? { type: 'trumpf', suit: SUITS[Math.floor(rnd() * 4)] }
        : { type: 'play', slot: h.hands[who].findIndex(Boolean) };
      if (act(g, a, id, players, rnd)) return;
    }
  }

  // Bots sammeln ihren Stich nach kurzer Pause selbst ein. Gibt true zurück, wenn sich etwas geändert hat.
  function tick(g, now, players, rnd = Math.random) {
    const h = g.hand;
    if (g.status !== 'play' || !h || h.phase !== 'take' || now - (g.updated || 0) < 2200) return false;
    const w = trickWinner(h.trick, h.schlag, h.trumpf), id = g.seats[h.trick[w].seat];
    if (!isBot(id)) return false;
    if (act(g, { type: 'take' }, id, players, rnd)) return false;
    runBots(g, players, rnd);
    return true;
  }

  // Was ein Spieler sehen darf: keine Karten in der Hand, außer der behaltenen Krit-Karte. Die abgehobene Karte sehen alle.
  // Turnierspiel: Ergebnis-Dokument, sobald der Tisch fertig ist
  function linkResult(g) {
    const L = g.link;
    if (!L || g.status !== 'over') return null;
    return { id: L.tid + '__' + L.mid, data: { s: { [L.a]: g.score[0], [L.b]: g.score[1] }, by: 'Blindwatten-Tisch', table: g.id, at: Date.now() } };
  }
  function view(g, pid) {
    const seat = g.seats.indexOf(pid);
    const v = { ...g, hand: null };
    const h = g.hand;
    if (h) {
      v.hand = {
        phase: h.phase, st: h.st, schlag: h.phase === 'end' ? h.schlag : null, trumpf: h.phase === 'end' ? h.trumpf : null, turn: h.turn, trick: h.trick, tricks: h.tricks, extras: h.extras, won: h.won, kept: h.kept,
        slots: h.hands.map((cs, s) => cs.map((c, i) => c ? (s === seat && h.known[s] === i ? c : 1) : 0)),
        cut: h.cut || null, // die abgehobene Karte liegt offen, alle sehen sie
        cutter: cutter(g), vorhand: vorhand(g)
      };
    }
    return v;
  }

  return { SUITS, SUIT_NAME, RANKS, RANK_NAME, KRITS, GAME_PTS, suit, rank, cardName, team, isKrit, deck, shuffle, level, beats, trickWinner, trickExtras, newTable, act, runBots, tick, isBot, botName, view, linkResult, cutter, vorhand };
})();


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
