// CS-Cases zum Spaß: echte Skin-Namen und die von Valve veröffentlichten Seltenheits-Chancen.
// Kein Echtgeld, kein Handel. Alle Bilder (Waffen, Kisten) sind selbst gezeichnet.
const CASE = (() => {
  // Seltenheit: Name, Farbe, Chance (offizielle Valve-Zahlen für Waffenkisten)
  const R = [
    { n: 'Mil-Spec', c: '#4b69ff', p: .7992 },
    { n: 'Restricted', c: '#8847ff', p: .1598 },
    { n: 'Classified', c: '#d32ce6', p: .032 },
    { n: 'Covert', c: '#eb4b4b', p: .0064 },
    { n: 'Rare Special Item', c: '#e4ae39', p: .0026 }
  ];
  // Zustand: Name, Kürzel, Float-Bereich, Häufigkeit (Community-Daten aus ~4500 Öffnungen)
  const WEAR = [
    ['Factory New', 'FN', 0, .07, .1471],
    ['Minimal Wear', 'MW', .07, .15, .2468],
    ['Field-Tested', 'FT', .15, .38, .4318],
    ['Well-Worn', 'WW', .38, .45, .0792],
    ['Battle-Scarred', 'BS', .45, 1, .0993]
  ];
  const ST = .1; // StatTrak-Chance
  const DOPPLER = [['Phase 1', 23], ['Phase 2', 23], ['Phase 3', 23], ['Phase 4', 23], ['Ruby', 3], ['Sapphire', 3], ['Black Pearl', 2]];
  // Waffe | Skin | Art (für die Zeichnung)
  const CASES = {
    breakout: {
      name: 'Operation Breakout Weapon Case', short: 'Breakout', year: 2014, c1: '#ff8a1f', c2: '#3a2a1c', c3: '#1b1512',
      items: [
        [['P2000', 'Ivory', 'pistol'], ['MP7', 'Urban Hazard', 'smg'], ['Negev', 'Desert-Strike', 'mg'], ['SSG 08', 'Abyss', 'sniper'], ['UMP-45', 'Labyrinth', 'smg']],
        [['PP-Bizon', 'Osiris', 'smg'], ['CZ75-Auto', 'Tigris', 'pistol'], ['Nova', 'Koi', 'shotgun'], ['P250', 'Supernova', 'pistol']],
        [['Desert Eagle', 'Conspiracy', 'pistol'], ['Five-SeveN', 'Fowl Play', 'pistol'], ['Glock-18', 'Water Elemental', 'pistol']],
        [['M4A1-S', 'Cyrex', 'rifle'], ['P90', 'Asiimov', 'smg']]
      ],
      knives: ['Butterfly Knife'],
      fin: [['', null], ['Blue Steel'], ['Boreal Forest'], ['Case Hardened'], ['Crimson Web'], ['Fade', [0, .08]], ['Forest DDPAT'], ['Night'], ['Safari Mesh'], ['Scorched'], ['Slaughter', [.01, .26]], ['Stained'], ['Urban Masked']]
    },
    chroma2: {
      name: 'Chroma 2 Case', short: 'Chroma 2', year: 2015, c1: '#c13cff', c2: '#2a1f5c', c3: '#120d2a',
      items: [
        [['AK-47', 'Elite Build', 'rifle'], ['Desert Eagle', 'Bronze Deco', 'pistol'], ['P250', 'Valence', 'pistol'], ['MP7', 'Armor Core', 'smg'], ['Negev', 'Man-o\'-war', 'mg'], ['Sawed-Off', 'Origami', 'shotgun']],
        [['AWP', 'Worm God', 'sniper'], ['MAG-7', 'Heat', 'shotgun'], ['UMP-45', 'Grand Prix', 'smg'], ['CZ75-Auto', 'Pole Position', 'pistol']],
        [['Galil AR', 'Eco', 'rifle'], ['Five-SeveN', 'Monkey Business', 'pistol'], ['FAMAS', 'Djinn', 'rifle']],
        [['M4A1-S', 'Hyper Beast', 'rifle'], ['MAC-10', 'Neon Rider', 'smg']]
      ],
      knives: ['Bayonet', 'Flip Knife', 'Gut Knife', 'Karambit', 'M9 Bayonet'],
      fin: [['Doppler', [0, .08], 1], ['Marble Fade', [0, .08]], ['Tiger Tooth', [0, .08]], ['Damascus Steel'], ['Rust Coat', [.4, 1]], ['Ultraviolet', [.06, .8]]]
    }
  };
  const pick = (list, w, r) => { let x = r() * list.reduce((s, o) => s + w(o), 0); for (const o of list) { x -= w(o); if (x < 0) return o } return list[list.length - 1] };
  // Messer-Chance einstellbar (kp = 0 heißt echte Chance); die anderen Stufen schrumpfen im gleichen Verhältnis
  const odds = kp => kp ? R.map((o, i) => i === 4 ? kp : o.p * (1 - kp) / (1 - R[4].p)) : R.map(o => o.p);
  const rarity = (r, kp) => { const o = odds(kp); return pick([0, 1, 2, 3, 4], i => o[i], r) };
  const wearOf = f => WEAR.find(w => f < w[3]) || WEAR[4];
  // Float wie im Spiel: erst Zustandsband würfeln, dann in den Bereich des Skins abbilden
  function float(range, r) {
    const b = pick(WEAR, w => w[4], r), raw = b[2] + r() * (b[3] - b[2]);
    const [lo, hi] = range || [0, 1];
    return Math.round((lo + raw * (hi - lo)) * 1e6) / 1e6;
  }
  // Ein Item aus der Kiste ziehen. r = Zufallsfunktion [0,1)
  const FL = () => (typeof CASEIMG !== 'undefined' ? CASEIMG : require('./caseimg.js')).fl;
  function roll(cid, r = Math.random, forceR, kp) {
    const cs = CASES[cid], ri = forceR ?? rarity(r, kp), st = r() < ST;
    if (ri === 4) {
      const kn = cs.knives[Math.floor(r() * cs.knives.length)], fn = cs.fin[Math.floor(r() * cs.fin.length)];
      const it = { c: cid, r: 4, w: '★ ' + kn, s: fn[0], t: 'knife', st };
      if (fn[1] !== null) it.f = float(FL()[it.w + '|' + it.s] || fn[1], r);
      if (fn[2]) it.x = pick(DOPPLER, d => d[1], r)[0];
      return it;
    }
    const [w, s, t] = cs.items[ri][Math.floor(r() * cs.items[ri].length)];
    return { c: cid, r: ri, w, s, t, st, f: float(FL()[w + '|' + s], r) };
  }
  const full = it => (it.st ? 'StatTrak™ ' : '') + it.w + (it.s ? ' | ' + it.s : '') + (it.x ? ' (' + it.x + ')' : '');
  const chance = (cid, ri, kp) => odds(kp)[ri] / (ri === 4 ? CASES[cid].knives.length * CASES[cid].fin.length : CASES[cid].items[ri].length);
  return { R, WEAR, ST, CASES, roll, rarity, odds, wearOf, full, chance };
})();
if (typeof module !== 'undefined') module.exports = CASE;
