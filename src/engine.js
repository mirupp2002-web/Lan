// Turnier-Logik: alles wird aus Turnier-Einstellungen + Ergebnissen abgeleitet.
const ENG = (() => {
  const FORMATS = {
    ko: 'K.o.-System',
    rr: 'Jeder gegen jeden',
    ffa: 'Rennen / Alle gegen alle'
  };
  const PRESETS = [
    { key: 'ko', label: 'K.o.-System', s1: { type: 'ko', groups: 1, rounds: 1 }, fin: null },
    { key: 'rr', label: 'Jeder gegen jeden', s1: { type: 'rr', groups: 1, rounds: 1 }, fin: null },
    { key: 'grp-ko', label: 'Gruppen, dann K.o.-Finale', s1: { type: 'rr', groups: 4, rounds: 1 }, fin: { type: 'ko', advance: 2, rounds: 1 } },
    { key: 'race', label: 'Rennen, alle zusammen', s1: { type: 'ffa', groups: 1, rounds: 3 }, fin: null },
    { key: 'lobby', label: 'Rennen in Lobbys, dann Finale', s1: { type: 'ffa', groups: 2, rounds: 2 }, fin: { type: 'ffa', advance: 4, rounds: 3 } },
    { key: 'watten', label: 'Watten: feste 2er-Teams, Gruppen, dann K.o.', s1: { type: 'rr', groups: 2, rounds: 1 }, fin: { type: 'ko', advance: 2, rounds: 1 }, teamSize: 2 },
    { key: 'custom', label: 'Eigene Einstellung' }
  ];

  const parsePts = s => String(s || '').split(/[^0-9.]+/).filter(Boolean).map(Number);
  const nm = (players, id) => (players[id] && players[id].name) || '?';
  const entryName = (t, players, eid) => {
    const e = (t.entries || []).find(x => x.id === eid);
    if (!e) return '?';
    return e.members.map(m => nm(players, m)).join(' & ');
  };

  function rrRounds(ids) {
    let a = [...ids];
    if (a.length % 2) a.push(null);
    const n = a.length, rounds = [];
    for (let r = 0; r < n - 1; r++) {
      const ps = [];
      for (let i = 0; i < n / 2; i++) {
        const x = a[i], y = a[n - 1 - i];
        if (x && y) ps.push(r % 2 ? [y, x] : [x, y]);
      }
      rounds.push(ps);
      a = [a[0], a[n - 1], ...a.slice(1, n - 1)];
    }
    return rounds;
  }

  function seedOrder(size) {
    let arr = [1];
    while (arr.length < size) {
      const len = arr.length * 2, nx = [];
      for (const s of arr) nx.push(s, len + 1 - s);
      arr = nx;
    }
    return arr;
  }

  // Ergebnis eines Duells passend zu den Teilnehmern holen
  function duelRes(results, tid, mid, a, b) {
    const r = results[tid + '__' + mid];
    if (!r || !r.s || !(a in r.s) || !(b in r.s)) return null;
    return r;
  }
  function raceRes(results, tid, mid, parts) {
    const r = results[tid + '__' + mid];
    if (!r || !Array.isArray(r.order)) return null;
    if (r.order.length !== parts.length || !parts.every(p => r.order.includes(p))) return null;
    return r;
  }

  function koRoundName(r, R) {
    const left = R - r;
    if (left === 1) return 'Finale';
    if (left === 2) return 'Halbfinale';
    if (left === 3) return 'Viertelfinale';
    if (left === 4) return 'Achtelfinale';
    return 'Runde ' + (r + 1);
  }

  function buildKO(t, results, prefix, seeds) {
    const n = seeds.length;
    let size = 1; while (size < n) size *= 2;
    if (n < 2) return { rounds: [], matches: [], ranking: seeds.map(id => ({ id, place: 1 })), complete: n === 1, champion: seeds[0] };
    const order = seedOrder(size);
    const R = Math.log2(size);
    const rounds = [];
    let prev = [];
    for (let i = 0; i < size / 2; i++) {
      prev.push([seeds[order[2 * i] - 1] ?? null, seeds[order[2 * i + 1] - 1] ?? null]);
    }
    const elimRound = {};
    let champion;
    const semiL = [];
    for (let r = 0; r < R; r++) {
      const ms = [];
      const winners = [];
      prev.forEach((pair, i) => {
        const [a, b] = pair;
        const m = { id: `${prefix}k${r}-${i}`, type: 'duel', a, b, round: r, ko: true, label: koRoundName(r, R) };
        let w;
        if (a === undefined || b === undefined) { m.pending = true; w = undefined; }
        else if (a === null && b === null) { w = null; m.empty = true; }
        else if (a === null) { w = b; m.bye = true; }
        else if (b === null) { w = a; m.bye = true; }
        else {
          const res = duelRes(results, t.id, m.id, a, b);
          m.res = res;
          if (res && res.s[a] !== res.s[b]) {
            w = res.s[a] > res.s[b] ? a : b;
            elimRound[w === a ? b : a] = r;
          } else w = undefined;
        }
        m.winner = w;
        if (r === R - 2) semiL.push(m.bye || m.empty ? null : w === undefined ? undefined : (w === a ? b : a));
        if (!m.bye && !m.empty) ms.push(m);
        winners.push(w);
      });
      rounds.push({ name: koRoundName(r, R), matches: ms });
      if (r === R - 1) champion = winners[0];
      const nx = [];
      for (let i = 0; i < winners.length; i += 2) nx.push([winners[i], winners[i + 1]]);
      prev = nx;
    }
    let third = null;
    if (t.third !== false && R >= 2 && semiL[0] !== null && semiL[1] !== null) {
      const [a, b] = semiL;
      third = { id: `${prefix}k3rd`, type: 'duel', a, b, round: R - 1, ko: true, label: 'Spiel um Platz 3', third: true };
      if (a === undefined || b === undefined) third.pending = true;
      else {
        const res = duelRes(results, t.id, third.id, a, b);
        third.res = res;
        third.winner = res && res.s[a] !== res.s[b] ? (res.s[a] > res.s[b] ? a : b) : undefined;
      }
      rounds[R - 1].matches.push(third);
    }
    const complete = champion !== undefined && champion !== null && (!third || third.winner !== undefined);
    let ranking = null;
    if (complete) {
      ranking = seeds.map(id => {
        if (id === champion) return { id, place: 1 };
        if (third && id === third.winner) return { id, place: 3 };
        if (third && (id === third.a || id === third.b)) return { id, place: 4 };
        const r = elimRound[id];
        return { id, place: r === undefined ? n : size / Math.pow(2, r + 1) + 1 };
      }).sort((x, y) => x.place - y.place);
    }
    return { rounds, matches: rounds.flatMap(r => r.matches), ranking, complete, champion };
  }

  function buildRR(t, results, prefix, ids, cfg) {
    const winP = Number(t.winPts ?? 3), drawP = Number(t.drawPts ?? 1);
    const rows = Object.fromEntries(ids.map(id => [id, { id, sp: 0, w: 0, d: 0, l: 0, f: 0, a: 0, pts: 0 }]));
    const rr = rrRounds(ids);
    const rounds = [];
    const reps = Math.max(1, Number(cfg.rounds) || 1);
    for (let rep = 0; rep < reps; rep++) {
      rr.forEach((ps, ri) => {
        const ms = ps.map(([x, y]) => {
          const [a, b] = rep % 2 ? [y, x] : [x, y];
          const m = { id: `${prefix}r${rep}-${[a, b].sort().join('v')}`, type: 'duel', a, b, round: rounds.length, label: 'Runde ' + (rounds.length + 1) };
          const res = duelRes(results, t.id, m.id, a, b);
          m.res = res;
          if (res) {
            const sa = Number(res.s[a]), sb = Number(res.s[b]);
            const A = rows[a], B = rows[b];
            A.sp++; B.sp++; A.f += sa; A.a += sb; B.f += sb; B.a += sa;
            if (sa > sb) { A.w++; B.l++; A.pts += winP; m.winner = a; }
            else if (sb > sa) { B.w++; A.l++; B.pts += winP; m.winner = b; }
            else { A.d++; B.d++; A.pts += drawP; B.pts += drawP; m.draw = true; }
          }
          return m;
        });
        rounds.push({ name: 'Runde ' + (rounds.length + 1), matches: ms });
      });
    }
    const matches = rounds.flatMap(r => r.matches);
    const table = Object.values(rows).sort((x, y) => y.pts - x.pts || (y.f - y.a) - (x.f - x.a) || y.f - x.f || y.w - x.w);
    return { rounds, matches, table, kind: 'rr', complete: matches.every(m => m.res) };
  }

  function buildFFA(t, results, prefix, ids, cfg) {
    const pts = parsePts(t.racePts || '10,8,6,5,4,3,2,1');
    const rows = Object.fromEntries(ids.map(id => [id, { id, races: 0, pts: 0, wins: 0, places: [] }]));
    const n = Math.max(1, Number(cfg.rounds) || 1);
    const rounds = [];
    for (let k = 0; k < n; k++) {
      const m = { id: `${prefix}race${k}`, type: 'race', parts: ids, round: k, label: 'Rennen ' + (k + 1) };
      const res = raceRes(results, t.id, m.id, ids);
      m.res = res;
      if (res) {
        res.order.forEach((id, i) => {
          const row = rows[id]; row.races++; row.pts += pts[i] || 0; row.places.push(i + 1);
          if (i === 0) row.wins++;
        });
        m.winner = res.order[0];
      }
      rounds.push({ name: m.label, matches: [m] });
    }
    const table = Object.values(rows).sort((x, y) => y.pts - x.pts || y.wins - x.wins);
    return { rounds, matches: rounds.flatMap(r => r.matches), table, kind: 'ffa', complete: rounds.every(r => r.matches[0].res) };
  }

  function buildStage(t, results, prefix, type, ids, cfg) {
    if (type === 'ko') return Object.assign(buildKO(t, results, prefix, ids), { kind: 'ko' });
    if (type === 'ffa') return buildFFA(t, results, prefix, ids, cfg);
    return buildRR(t, results, prefix, ids, cfg);
  }

  const GROUP = 'ABCDEFGHIJKLMNOP';

  function build(t, results) {
    const s1 = t.s1 || { type: 'ko' };
    const groups = (t.groups && t.groups.length ? t.groups : [(t.entries || []).map(e => e.id)]);
    const stage1 = {
      label: t.fin ? (s1.type === 'ffa' ? 'Lobbys' : 'Gruppenphase') : 'Spiele',
      groups: groups.map((ids, gi) => Object.assign(
        buildStage(t, results, groups.length > 1 ? `g${gi}-` : '', s1.type, ids, s1),
        { name: groups.length > 1 ? (s1.type === 'ffa' ? 'Lobby ' : 'Gruppe ') + GROUP[gi] : '', ids }))
    };
    stage1.complete = stage1.groups.every(g => g.complete);
    const out = { stages: [stage1], complete: false, ranking: null };
    const groupRank = g => g.kind === 'ko' ? (g.ranking || []).map(r => r.id) : g.table.map(r => r.id);

    let fin = null;
    if (t.fin && t.fin.type) {
      const adv = Math.max(1, Number(t.fin.advance) || 1);
      let seeds;
      if (stage1.complete) {
        seeds = [];
        for (let p = 0; p < adv; p++) for (const g of stage1.groups) { const id = groupRank(g)[p]; if (id) seeds.push(id); }
      }
      fin = { label: 'Finale', waiting: !stage1.complete, advance: adv, groups: [] };
      if (seeds) {
        fin.groups = [Object.assign(buildStage(t, results, 'f-', t.fin.type, seeds, t.fin), { name: '', ids: seeds })];
        fin.complete = fin.groups[0].complete;
      }
      out.stages.push(fin);
    }

    // Gesamtplatzierung im Turnier
    if (fin) {
      if (fin.complete) {
        const g = fin.groups[0];
        let ranking = g.kind === 'ko' ? g.ranking.slice() : g.table.map((r, i) => ({ id: r.id, place: i + 1 }));
        const inFinal = new Set(g.ids);
        const rest = [];
        stage1.groups.forEach(gr => {
          const ord = groupRank(gr);
          const tab = gr.table || [];
          ord.forEach((id, pos) => { if (!inFinal.has(id)) rest.push({ id, pos, pts: (tab.find(r => r.id === id) || {}).pts || 0 }); });
        });
        rest.sort((x, y) => x.pos - y.pos || y.pts - x.pts);
        rest.forEach((r, i) => ranking.push({ id: r.id, place: g.ids.length + i + 1 }));
        out.ranking = ranking; out.complete = true;
      }
    } else if (stage1.complete) {
      if (stage1.groups.length === 1) {
        const g = stage1.groups[0];
        out.ranking = g.kind === 'ko' ? g.ranking : g.table.map((r, i) => ({ id: r.id, place: i + 1 }));
      } else {
        const all = [];
        stage1.groups.forEach(gr => groupRank(gr).forEach((id, pos) => all.push({ id, pos, pts: ((gr.table || []).find(r => r.id === id) || {}).pts || 0 })));
        all.sort((x, y) => x.pos - y.pos || y.pts - x.pts);
        out.ranking = all.map((r, i) => ({ id: r.id, place: i + 1 }));
      }
      out.complete = true;
    }
    out.matches = out.stages.flatMap(s => s.groups.flatMap(g => g.matches));
    out.done = out.matches.filter(m => m.res).length;
    out.total = out.matches.length;
    return out;
  }

  // Gesamtwertung über alle fertigen Turniere
  function overall(tournaments, results, players) {
    const rows = {};
    const row = id => rows[id] || (rows[id] = { id, pts: 0, played: 0, firsts: 0, list: [] });
    const counted = [];
    for (const t of tournaments) {
      if (t.overall === false) continue;
      const b = build(t, results);
      if (!b.complete || !b.ranking) continue;
      counted.push(t);
      const pp = parsePts(t.placePts || '10,8,6,5,4,3,2,1');
      for (const r of b.ranking) {
        const e = t.entries.find(x => x.id === r.id);
        if (!e) continue;
        for (const m of e.members) {
          if (!players[m]) continue;
          const x = row(m);
          const p = pp[r.place - 1] || 0;
          x.pts += p; x.played++; if (r.place === 1) x.firsts++;
          x.list.push({ t: t.name, place: r.place, pts: p });
        }
      }
    }
    Object.keys(players).forEach(row);
    const list = Object.values(rows).filter(r => players[r.id]).sort((a, b) => b.pts - a.pts || b.firsts - a.firsts);
    return { list, counted };
  }

  // Teams auslosen / Gruppen einteilen
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const rid = () => Math.random().toString(36).slice(2, 9);
  function makeEntries(playerIds, teamSize) {
    const k = Math.max(1, Number(teamSize) || 1);
    const ps = shuffle(playerIds);
    if (k === 1) return ps.map(p => ({ id: 'e' + rid(), members: [p] }));
    const nTeams = Math.max(1, Math.ceil(ps.length / k));
    const teams = Array.from({ length: nTeams }, () => []);
    ps.forEach((p, i) => teams[i % nTeams].push(p));
    return teams.map(m => ({ id: 'e' + rid(), members: m }));
  }
  function makeGroups(entryIds, n) {
    const g = Math.max(1, Math.min(Number(n) || 1, entryIds.length || 1));
    const out = Array.from({ length: g }, () => []);
    shuffle(entryIds).forEach((id, i) => {
      const row = Math.floor(i / g), col = i % g;
      out[row % 2 ? g - 1 - col : col].push(id);
    });
    return out;
  }

  return { FORMATS, PRESETS, build, overall, makeEntries, makeGroups, parsePts, entryName, rid, shuffle };
})();
if (typeof module !== 'undefined') module.exports = ENG;
