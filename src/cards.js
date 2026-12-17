// Bayrisches Blatt als SVG, selbst gezeichnet: Eichel, Gras, Herz, Schelln, Unter/Ober/König, Sau.
const CARDS = (() => {
  const L = 'stroke="#2a1a0a" stroke-width=".7" stroke-linejoin="round"';
  const PIP = {
    H: `<path d="M0 7.5C-3-4-10.5-1.5-9.5-5.5-8.8-9.3-3.6-9.8 0-5.6 3.6-9.8 8.8-9.3 9.5-5.5 10.5-1.5 3 4 0 7.5Z" transform="scale(.92)" fill="#d8202a" ${L}/>
        <path d="M-6.8-6.2C-5.3-8.2-2.9-7.6-1.9-6" stroke="#ff9a9a" stroke-width="1.3" fill="none" stroke-linecap="round"/>
        <path d="M0 6.6C3.4 3.6 8.2-.6 8.4-4.6" stroke="#8e0d14" stroke-width="1" fill="none"/>`,
    G: `<path d="M0 9V6.2" stroke="#2c5a12" stroke-width="1.4"/>
        <path d="M0 6.4C-3.6 5.6-7.6 2.4-8 -1.2-7-1.2-7.6-3-8.2-4.4-6.6-4.2-6.4-6-6.8-7.4-4.6-7-3.4-8.6-3.2-9.6-1.6-9-.6-10.6 0-11.6.6-10.6 1.6-9 3.2-9.6 3.4-8.6 4.6-7 6.8-7.4 6.4-6 6.6-4.2 8.2-4.4 7.6-3 7-1.2 8-1.2 7.6 2.4 3.6 5.6 0 6.4Z" fill="#3c9a2e" ${L}/>
        <path d="M0 6.4C1.8 5.6 6.6 2.6 7.6-1.4 7-1.2 7.6-3 8.2-4.4 6.6-4.2 6.4-6 6.8-7.4 4.6-7 3.4-8.6 3.2-9.6 1.6-9 .6-10.6 0-11.6Z" fill="#287a1e"/>
        <path d="M0 6V-10M0 2-4.5-2M0 2 4.5-2M0-2.5-3.8-6M0-2.5 3.8-6" stroke="#174e0f" stroke-width=".6" fill="none"/>`,
    E: `<path d="M0-6.5C.5-9 2-10.5 3.6-11" stroke="#4a3512" stroke-width="1.1" fill="none"/>
        <path d="M2.2-10C4.4-12.2 7.6-11.6 8.6-9.6 6.6-8.2 4-8.4 2.2-10Z" fill="#4f8f26" ${L}/>
        <path d="M1.6-9.6C-.2-12.4-3.6-12.4-5-10.6-3.2-8.8-.6-8.6 1.6-9.6Z" fill="#3d7a1c" ${L}/>
        <path d="M-4.6 0C-4.8 5.4-2.4 9.2 0 9.6 2.4 9.2 4.8 5.4 4.6 0Z" fill="#c8862c" ${L}/>
        <path d="M2.2 1.2C2.8 4.4 2.2 7 .9 8.4" stroke="#f2c47a" stroke-width="1" fill="none" stroke-linecap="round"/>
        <path d="M-5.8.6C-6.4-3.4-3.6-6.6 0-6.6 3.6-6.6 6.4-3.4 5.8.6Z" fill="#7a5a1e" ${L}/>
        <path d="M-4.6-3.6 3.6.4M-2.4-5.6 5.4-1.6M-5.4-.8-1.6.4M-1.4-5.4-5.6-.6M2.6-6-4.4.4M5.4-3.2 1.2.4" stroke="#4a3410" stroke-width=".45"/>`,
    S: `<circle cy="-8.6" r="1.6" fill="none" stroke="#7a5200" stroke-width="1"/>
        <circle r="8" fill="#f0b400" ${L}/>
        <path d="M-8 .4A8 8 0 0 0 8 .4Z" fill="#d18e00"/>
        <path d="M-5.2-6C-3.4-7.4-1-7.8 1-7.4" stroke="#ffe680" stroke-width="1.3" fill="none" stroke-linecap="round"/>
        <path d="M-7.9-1.8H7.9M-7.9 1.4H7.9" stroke="#b3241b" stroke-width="1.6"/>
        <circle cx="-4" cy="-.2" r=".7" fill="#fff4b0"/><circle cx="0" cy="-.2" r=".7" fill="#fff4b0"/><circle cx="4" cy="-.2" r=".7" fill="#fff4b0"/>
        <circle cy="4.6" r="1.5" fill="#3a2600"/><path d="M0 5.8V8" stroke="#3a2600" stroke-width="1.1"/>`
  };
  const pip = (su, x, y, k = 1, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})">${PIP[su]}</g>`;
  const POS = {
    '7': [[-11, -27], [11, -27], [0, -11], [-11, 6], [11, 6], [-11, 27], [11, 27]],
    '8': [[-11, -27], [11, -27], [-11, -9], [11, -9], [-11, 9], [11, 9], [-11, 27], [11, 27]],
    '9': [[-13, -25], [0, -25], [13, -25], [-13, 0], [0, 0], [13, 0], [-13, 25], [0, 25], [13, 25]],
    '10': [[-11, -29], [11, -29], [-11, -14.5], [11, -14.5], [-11, 0], [11, 0], [-11, 14.5], [11, 14.5], [-11, 29], [11, 29]]
  };
  // Kostümfarben je Farbe: [Wams, Umhang/Ärmel, Hose]
  const COL = { E: ['#5f7f22', '#7a3a1a', '#c9a227'], G: ['#2f8a2f', '#2b4c9a', '#d8b23a'], H: ['#c91f2a', '#2b4c9a', '#e2c14a'], S: ['#e0a400', '#a12b2b', '#3a5a9a'] };
  function figure(su, r) {
    const [c1, c2, c3] = COL[su], o = L;
    let f = '';
    // Beine und Schuhe
    f += `<path d="M-6 18-6.6 33H-2.2L-1.4 18ZM1.4 18 2.2 33H6.6L6 18Z" fill="${c3}" ${o}/><path d="M-8.4 33H-1.6V35.4H-9.2ZM1.6 33H8.4L9.2 35.4H1.6Z" fill="#3a2210" ${o}/>`;
    // Umhang hinten
    f += `<path d="M-9-6C-14 4-14 16-11.5 24H11.5C14 16 14 4 9-6Z" fill="${c2}" ${o}/>`;
    // Wams
    f += `<path d="M-7.5-6C-9 4-8.5 14-7.5 20H7.5C8.5 14 9 4 7.5-6Z" fill="${c1}" ${o}/>`;
    f += `<path d="M-7.6 11H7.6V13.4H-7.6Z" fill="#3a2210"/><rect x="-1.4" y="10.6" width="2.8" height="3.2" fill="#e8c35a" ${o}/>`;
    f += `<path d="M0-6V10" stroke="rgba(0,0,0,.35)" stroke-width=".6"/><circle cy="-1" r=".7" fill="#f2d06b"/><circle cy="3" r=".7" fill="#f2d06b"/><circle cy="7" r=".7" fill="#f2d06b"/>`;
    // Kragen
    f += `<path d="M-6-7.5C-3-4.5 3-4.5 6-7.5L4.5-5C2-3.6-2-3.6-4.5-5Z" fill="#fbf6e8" ${o}/>`;
    // Kopf
    f += `<ellipse cy="-13" rx="5" ry="5.8" fill="#f3cfa6" ${o}/><path d="M-2.2-13.8h1.2M1-13.8h1.2" stroke="#2a1a0a" stroke-width="1.1"/><path d="M0-12.6.6-11" stroke="#b07a50" stroke-width=".6" fill="none"/>`;
    if (r === 'U') {
      f += `<path d="M-1.6-9.4Q0-8.4 1.6-9.4" stroke="#7a2020" stroke-width=".7" fill="none"/>`;
      f += `<path d="M-5.6-16C-5-21 5-21 5.6-16Z" fill="#6b2b8a" ${o}/><path d="M-6.4-16H6.4V-14.8H-6.4Z" fill="#3a1a50"/><path d="M3-19C6-24 10-24 12-22" stroke="#e6e6e6" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
      // Arm nach unten, hält Farbzeichen
      f += `<path d="M-7-4-12 8-10 9.5-5.4-1Z" fill="${c2}" ${o}/><circle cx="-11.6" cy="10.4" r="1.8" fill="#f3cfa6" ${o}/>`;
      f += pip(su, -15.5, 21, .95);
      f += `<path d="M7-4 10.6 6 8.6 7.2 5.4-1Z" fill="${c2}" ${o}/>`;
    } else if (r === 'O') {
      f += `<path d="M-3.2-10.2Q0-11.4 3.2-10.2Q1.6-9 0-9.4-1.6-9-3.2-10.2Z" fill="#6b4320"/>`;
      f += `<path d="M-9-17.2C-6-21.4 6-21.4 9-17.2C5-16.2-5-16.2-9-17.2Z" fill="#2b2b2b" ${o}/><path d="M-4.6-17.6C-4-21.4 4-21.4 4.6-17.6Z" fill="#1d1d1d" ${o}/>`;
      f += `<path d="M2-20C4-27 10-28 13-24.5C9-25 6-23 4-20Z" fill="#fff" ${o}/><path d="M1-19.6C0-25 4-28.6 7-27.6C4-26.4 2.8-23.4 2.6-19.6Z" fill="#d8202a" ${o}/>`;
      // Arm hoch, hält Farbzeichen über dem Kopf
      f += `<path d="M-7-4-12-18-9.8-19-5.2-6Z" fill="${c2}" ${o}/><circle cx="-11.2" cy="-19.8" r="1.8" fill="#f3cfa6" ${o}/>`;
      f += pip(su, -12, -30, .9);
      f += `<path d="M7-4 11 9 9 10 5.4-1Z" fill="${c2}" ${o}/><path d="M10 9.5 15 28" stroke="#9a9a9a" stroke-width="1.4"/><path d="M8.2 9 12.2 8" stroke="#c9a227" stroke-width="1.4"/>`;
    } else {
      f += `<path d="M-4.6-11.4C-4-6 4-6 4.6-11.4C3-9.8-3-9.8-4.6-11.4Z" fill="#8a5a2b" ${o}/><path d="M-3-10.6Q0-11.8 3-10.6" stroke="#6b4320" stroke-width="1" fill="none"/>`;
      f += `<path d="M-5.6-17.2-6.4-24.4-3.2-20.8 0-25.6 3.2-20.8 6.4-24.4 5.6-17.2Z" fill="#f2c200" ${o}/><path d="M-5.6-17.2H5.6V-15.6H-5.6Z" fill="#d9a400" ${o}/>`;
      f += `<circle cx="0" cy="-19.6" r="1" fill="#d8202a"/><circle cx="-3.6" cy="-18.6" r=".8" fill="#2b4c9a"/><circle cx="3.6" cy="-18.6" r=".8" fill="#2b4c9a"/>`;
      // Hermelinkragen und Zepter
      f += `<path d="M-9-6C-5-2.4 5-2.4 9-6L8.4-3C4.6 0-4.6 0-8.4-3Z" fill="#fbf6e8" ${o}/><circle cx="-5" cy="-3.6" r=".6"/><circle cx="0" cy="-2.6" r=".6"/><circle cx="5" cy="-3.6" r=".6"/>`;
      f += `<path d="M7-4 11 8 9 9 5.4-1Z" fill="${c2}" ${o}/><path d="M11 8 13-17" stroke="#c9a227" stroke-width="1.6"/><circle cx="13.2" cy="-18.6" r="2.2" fill="#f2c200" ${o}/>`;
      f += `<path d="M-7-4-10 6-8 7-5.4-1Z" fill="${c2}" ${o}/>`;
      f += pip(su, -13, -29, .9);
    }
    return f;
  }
  const flourish = c => `<g fill="none" stroke="${c}" stroke-width="1" stroke-linecap="round">
      <path d="M-20 30C-14 24-8 30-12 33-15 35-17 31-14 30"/><path d="M20 30C14 24 8 30 12 33 15 35 17 31 14 30"/>
      <path d="M-20-31C-14-25-8-31-12-34-15-36-17-32-14-31"/><path d="M20-31C14-25 8-31 12-34 15-36 17-32 14-31"/></g>`;
  const BACK = `<svg viewBox="-30 -45 60 90" aria-hidden="true" preserveAspectRatio="none"><defs><pattern id="bkp" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#1f3f8a"/><path d="M0 3H6M3 0V6" stroke="#6f8fdc" stroke-width=".8"/><circle cx="3" cy="3" r="1" fill="#e9c75a"/></pattern></defs><rect x="-29.5" y="-44.5" width="59" height="89" rx="5" fill="#fff"/><rect x="-26" y="-41" width="52" height="82" rx="3" fill="url(#bkp)" stroke="#1f3f8a"/></svg>`;
  function svg(c, suit, rank, isKrit) {
    let body;
    if (POS[rank]) body = POS[rank].map(([x, y]) => pip(suit, x, y, rank === '10' ? .78 : rank === '9' ? .7 : rank === '7' ? .85 : .84)).join('') + (rank === '10' ? '' : '');
    else if (rank === 'A') body = flourish({ E: '#7a5a1e', G: '#287a1e', H: '#b3241b', S: '#c98a00' }[suit]) + pip(suit, 0, -1, 2.5);
    else body = figure(suit, rank);
    const idx = { U: 'U', O: 'O', K: 'K', A: 'A' }[rank] || rank;
    return `<svg viewBox="-30 -45 60 90" aria-hidden="true"><rect x="-29.5" y="-44.5" width="59" height="89" rx="5" fill="#fffaf0" stroke="#8a7a5a" stroke-width=".8"/><rect x="-26.5" y="-41.5" width="53" height="83" rx="3" fill="none" stroke="#c8b98f" stroke-width=".5"/>${body}<text x="-27" y="-35" font-size="7.5" font-weight="700" font-family="Georgia,serif" fill="#2a1a0a">${idx}</text><text x="27" y="41" font-size="7.5" font-weight="700" font-family="Georgia,serif" fill="#2a1a0a" text-anchor="end">${idx}</text></svg>`;
  }
  return { svg, BACK, PIP };
})();
if (typeof module !== 'undefined') module.exports = CARDS;
