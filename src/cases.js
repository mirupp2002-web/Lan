// CS-Cases zum Spaß: echte Skin-Namen und die von Valve veröffentlichten Seltenheits-Chancen.
// Kein Echtgeld, kein Handel. Bilder kommen von Steams Servern (caseimg.js), sonst selbst gezeichnet.
const CASE = (() => {
  // Seltenheit: Name, Farbe, Chance (offizielle Valve-Zahlen für Waffenkisten)
  const R = [
    { n: 'Mil-Spec', c: '#4b69ff', p: .7992 },
    { n: 'Restricted', c: '#8847ff', p: .1598 },
    { n: 'Classified', c: '#d32ce6', p: .032 },
    { n: 'Covert', c: '#eb4b4b', p: .0064 },
    { n: 'Rare Special Item', c: '#e4ae39', p: .0026 },
    // nur in Souvenir-Paketen (Index 5/6, damit gespeicherte Drops ihre Nummer behalten)
    { n: 'Consumer Grade', c: '#b0c3d9' },
    { n: 'Industrial Grade', c: '#5e98d9' }
  ];
  // Rang zum Vergleichen: Consumer -2, Industrial -1, dann 0..4 wie bisher
  const rank = r => r >= 5 ? r - 7 : r;
  // Stufen einer Kiste von häufig nach selten: [Index in R, Chance]
  const TIERS = [[0, .7992], [1, .1598], [2, .032], [3, .0064], [4, .0026]];
  // Souvenir-Pakete: Valve hat dafür keine Zahlen veröffentlicht. Üblich ist die Annahme, dass jede Stufe 5-mal seltener ist.
  const SOUV = (() => { const w = [3125, 625, 125, 25, 5, 1], t = 3906; return [5, 6, 0, 1, 2, 3].map((r, i) => [r, w[i] / t]) })();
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
    },
    brokenfang: {
      name: 'Operation Broken Fang Case', short: 'Broken Fang', year: 2020, c1: '#e5484d', c2: '#2b2f36', c3: '#14161a',
      items: [
        [['CZ75-Auto', 'Vendetta', 'pistol'], ['P90', 'Cocoa Rampage', 'smg'], ['G3SG1', 'Digital Mesh', 'sniper'], ['Galil AR', 'Vandal', 'rifle'], ['P250', 'Contaminant', 'pistol'], ['M249', 'Deep Relief', 'mg'], ['MP5-SD', 'Condition Zero', 'smg']],
        [['AWP', 'Exoskeleton', 'sniper'], ['Dual Berettas', 'Dezastre', 'pistol'], ['Nova', 'Clear Polymer', 'shotgun'], ['SSG 08', 'Parallax', 'sniper'], ['UMP-45', 'Gold Bismuth', 'smg']],
        [['Five-SeveN', 'Fairy Tale', 'pistol'], ['M4A4', 'Cyber Security', 'rifle'], ['USP-S', 'Monster Mashup', 'pistol']],
        [['M4A1-S', 'Printstream', 'rifle'], ['Glock-18', 'Neo-Noir', 'pistol']]
      ],
      // Handschuhe statt Messer, jedes Paar hat eigene Muster; Handschuhe gibt es nie als StatTrak
      rareName: 'Handschuhe', rareST: false,
      rare: [['Broken Fang Gloves', 'Jade'], ['Broken Fang Gloves', 'Needle Point'], ['Broken Fang Gloves', 'Unhinged'], ['Broken Fang Gloves', 'Yellow-banded'],
        ['Driver Gloves', 'Black Tie'], ['Driver Gloves', 'Queen Jaguar'], ['Driver Gloves', 'Rezan the Red'], ['Driver Gloves', 'Snow Leopard'],
        ['Hand Wraps', 'CAUTION!'], ['Hand Wraps', 'Constrictor'], ['Hand Wraps', 'Desert Shamagh'], ['Hand Wraps', 'Giraffe'],
        ['Moto Gloves', '3rd Commando Company'], ['Moto Gloves', 'Blood Pressure'], ['Moto Gloves', 'Finish Line'], ['Moto Gloves', 'Smoke Out'],
        ['Specialist Gloves', 'Field Agent'], ['Specialist Gloves', 'Lt. Commander'], ['Specialist Gloves', 'Marble Fade'], ['Specialist Gloves', 'Tiger Strike'],
        ['Sport Gloves', 'Big Game'], ['Sport Gloves', 'Nocts'], ['Sport Gloves', 'Scarlet Shamagh'], ['Sport Gloves', 'Slingshot']]
    },
    cobble: {
      name: 'ESL One Cologne 2014 Cobblestone Souvenir Package', short: 'Cobblestone', year: 2014, c1: '#e8c15a', c2: '#4a3f2a', c3: '#1a160e',
      // Souvenir: alles kommt als Souvenir (nie StatTrak), keine Messer, Dragon Lore ist das Seltenste
      souv: true, tiers: SOUV,
      items: {
        5: [['P90', 'Storm', 'smg'], ['SCAR-20', 'Storm', 'sniper'], ['Dual Berettas', 'Briar', 'pistol'], ['MAC-10', 'Indigo', 'smg'], ['UMP-45', 'Indigo', 'smg']],
        6: [['MAG-7', 'Silver', 'shotgun'], ['Nova', 'Green Apple', 'shotgun'], ['Sawed-Off', 'Rust Coat', 'shotgun'], ['USP-S', 'Royal Blue', 'pistol']],
        0: [['P2000', 'Chainmail', 'pistol'], ['MP9', 'Dark Age', 'smg']],
        1: [['CZ75-Auto', 'Chalice', 'pistol'], ['Desert Eagle', 'Hand Cannon', 'pistol']],
        2: [['M4A1-S', 'Knight', 'rifle']],
        3: [['AWP', 'Dragon Lore', 'sniper']]
      }
    },
    wc2: {
      name: 'CS:GO Weapon Case 2', short: 'Weapon Case 2', year: 2013, c1: '#4fa3ff', c2: '#283447', c3: '#10161f',
      items: [
        [['Tec-9', 'Blue Titanium', 'pistol'], ['M4A1-S', 'Blood Tiger', 'rifle'], ['FAMAS', 'Hexane', 'rifle'], ['P250', 'Hive', 'pistol'], ['SCAR-20', 'Crimson Web', 'sniper']],
        [['Five-SeveN', 'Case Hardened', 'pistol'], ['MP9', 'Hypnotic', 'smg'], ['Nova', 'Graphite', 'shotgun'], ['Dual Berettas', 'Hemoglobin', 'pistol']],
        [['P90', 'Cold Blooded', 'smg'], ['USP-S', 'Serum', 'pistol']],
        [['SSG 08', 'Blood in the Water', 'sniper']]
      ],
      knives: ['Bayonet', 'Flip Knife', 'Gut Knife', 'Karambit', 'M9 Bayonet'],
      fin: [['', null], ['Blue Steel'], ['Boreal Forest'], ['Case Hardened'], ['Crimson Web'], ['Fade', [0, .08]], ['Forest DDPAT'], ['Night'], ['Safari Mesh'], ['Scorched'], ['Slaughter', [.01, .26]], ['Stained'], ['Urban Masked']]
    }
  };
  // Alle seltenen Gegenstände einer Kiste als [Name, Muster, Zusatz]
  for (const c of Object.values(CASES)) {
    c.tiers = c.tiers || TIERS;
    if (!c.rare && c.knives) c.rare = c.knives.flatMap(k => c.fin.map(f => [k, f[0], f]));
    c.rare = c.rare || [];
  }
  const tiersOf = cid => CASES[cid].tiers;
  const pick = (list, w, r) => { let x = r() * list.reduce((s, o) => s + w(o), 0); for (const o of list) { x -= w(o); if (x < 0) return o } return list[list.length - 1] };
  // Messer-Chance einstellbar (kp = 0 heißt echte Chance); die anderen Stufen schrumpfen im gleichen Verhältnis
  // Ergebnis: Array nach Index in R. Der Boost gilt immer für die seltenste Stufe der Kiste (Messer, Handschuhe, bei Souvenirs das Covert-Item).
  const odds = (kp, cid = 'breakout') => {
    const t = tiersOf(cid), top = t[t.length - 1], o = [];
    for (const [r, p] of t) o[r] = !kp ? p : r === top[0] ? kp : p * (1 - kp) / (1 - top[1]);
    return o;
  };
  const rarity = (r, kp, cid = 'breakout') => { const o = odds(kp, cid); return pick(tiersOf(cid).map(t => t[0]), i => o[i], r) };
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
    const cs = CASES[cid], ri = forceR ?? rarity(r, kp, cid), st = !cs.souv && r() < ST;
    if (ri === 4) {
      const [kn, sk, fn = []] = cs.rare[Math.floor(r() * cs.rare.length)];
      const it = { c: cid, r: 4, w: '★ ' + kn, s: sk, t: 'knife', st: cs.rareST !== false && st };
      if (fn[1] !== null) it.f = float(FL()[it.w + '|' + it.s] || fn[1], r);
      if (fn[2]) it.x = pick(DOPPLER, d => d[1], r)[0];
      return it;
    }
    const [w, s, t] = cs.items[ri][Math.floor(r() * cs.items[ri].length)];
    const it = { c: cid, r: ri, w, s, t, st, f: float(FL()[w + '|' + s], r) };
    if (cs.souv) it.sv = 1;
    return it;
  }
  const full = it => (it.sv ? 'Souvenir ' : '') + (it.st ? 'StatTrak™ ' : '') + it.w + (it.s ? ' | ' + it.s : '') + (it.x ? ' (' + it.x + ')' : '');
  const chance = (cid, ri, kp) => odds(kp, cid)[ri] / (ri === 4 ? CASES[cid].rare.length : CASES[cid].items[ri].length);
  // Preise vom Steam-Markt in Euro (einmal abgerufen, prices.js). p['Waffe|Skin'] = 5 Zustände normal + 5 StatTrak, Vanilla-Messer [normal, StatTrak]
  const PR = () => (typeof PRICES !== 'undefined' ? PRICES : require('./prices.js'));
  function price(it) {
    const a = PR().p[it.w + '|' + (it.s || '')]; if (!a) return 0;
    if (a.length === 2) return (it.st && a[1]) || a[0] || 0;
    const wi = it.f === undefined ? 2 : WEAR.indexOf(wearOf(it.f));
    const near = o => { for (const d of [0, 1, -1, 2, -2, 3, -3, 4, -4]) { const i = wi + d; if (i >= 0 && i < 5 && a[o + i]) return a[o + i] } return 0 };
    return it.st ? near(5) || near(0) * 1.6 : near(0) || near(5) / 1.6;
  }
  // Kiste + Schlüssel (Souvenir-Pakete brauchen keinen Schlüssel)
  const cost = cid => { const c = PR().c[cid]; return c ? Math.round((c[0] + c[1]) * 100) / 100 : 0 };
  const count = cid => Object.values(CASES[cid].items).flat().length;
  return { R, WEAR, ST, CASES, roll, rarity, odds, wearOf, full, chance, rank, tiersOf, count, price, cost, PR };
})();
if (typeof module !== 'undefined') module.exports = CASE;
