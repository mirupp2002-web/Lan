const W=require('../src/watten.js');const assert=require('assert');
// Stich-Regeln
const T=(cs,lead=0)=>cs.map((c,i)=>({seat:(lead+i)%4,c}));
assert.equal(W.trickWinner(T(['H-9','H-O','E-A','H-K']),'8','S'),3); // Farbe
assert.equal(W.trickWinner(T(['H-9','S-7','H-A','E-8']),'8','E'),1); // Schell7 Krit
assert.equal(W.trickWinner(T(['H-8','E-8','S-8','H-A']),'8','S'),2); // Rechter
assert.equal(W.trickWinner(T(['H-8','E-8','H-A','G-9']),'8','S'),0); // erster Schlag
assert.equal(W.trickWinner(T(['H-A','S-9','E-8','H-K']),'8','S'),2); // Schlag > Trumpf
let r=W.trickExtras(T(['S-7','G-7','H-A','G-K']),'8','E');assert.equal(r.winner,3);assert.deepEqual(r.extras.map(x=>x.type),['krit']);
r=W.trickExtras(T(['H-9','H-O','E-A','H-K']),'8','S');assert.equal(r.winner,3);assert.deepEqual(r.extras.map(x=>x.type+x.team),['dant1']);
r=W.trickExtras(T(['H-9','E-A','H-O','H-10']),'8','S');assert.deepEqual(r.extras,[]); // Partner sticht
r=W.trickExtras(T(['H-9','H-O','S-A','H-K']),'8','S');assert.deepEqual(r.extras,[]); // Trumpf liegt drin
// komplette Partien simulieren
const ps={a:{name:'A'},b:{name:'B'},c:{name:'C'},d:{name:'D'}};
for(let k=0;k<200;k++){
 const g=W.newTable('x','T',15,0);['a','b','c','d'].forEach((p,i)=>assert.equal(W.act(g,{type:'sit',seat:i},p,ps),null));
 assert.equal(W.act(g,{type:'start'},'a',ps),null);
 let steps=0;
 while(g.status==='play'&&steps++<5000){
  const h=g.hand,P=s=>g.seats[s];let e;
  if(h.phase==='cut'){e=W.act(g,{type:'cut'},P(W.cutter(g)),ps)}
  else if(h.phase==='keep'){e=W.act(g,{type:'keep',keep:Math.random()<.7},P(W.cutter(g)),ps)}
  else if(h.phase==='schlag'){e=W.act(g,{type:'schlag',rank:W.RANKS[k%8]},P(W.vorhand(g)),ps)}
  else if(h.phase==='trumpf'){e=W.act(g,{type:'trumpf',suit:W.SUITS[k%4]},P(g.dealer),ps)}
  else if(h.phase==='play'){const v=W.view(g,P(h.turn));const sl=v.hand.slots[h.turn].findIndex(x=>x);assert(sl>=0);e=W.act(g,{type:'play',slot:sl},P(h.turn),ps)}
  else if(h.phase==='take'){const w=W.trickExtras(h.trick,h.schlag,h.trumpf).winner;assert.equal(W.view(g,'a').hand.turn,null);assert.equal(W.act(g,{type:'take'},P((w+1)%4),ps),'DUMM');e=W.act(g,{type:'take'},P(w),ps)}
  else if(h.phase==='end'){const all=h.hands.flat().filter(Boolean);assert.equal(all.length,0);e=W.act(g,{type:'next'},'b',ps)}
  assert.equal(e,null,e);
  // Niemand sieht fremde Karten
  const v=W.view(g,'a');v.hand&&v.hand.slots.forEach((sl,s)=>sl.forEach(x=>assert(x===0||x===1||(s===0&&W.isKrit(x)))));
 }
 assert.equal(g.status,'over');
 assert.equal(W.act(g,{type:'again'},'c',ps),null);assert.equal(g.status,'play');
}
// Doppelte Karten?
const g=W.newTable('x','T',15,0);['a','b','c','d'].forEach((p,i)=>W.act(g,{type:'sit',seat:i},p,ps));W.act(g,{type:'start'},'a',ps);
W.act(g,{type:'cut'},g.seats[W.cutter(g)],ps);if(g.hand.phase==='keep')W.act(g,{type:'keep',keep:true},g.seats[W.cutter(g)],ps);
const all=g.hand.hands.flat();assert.equal(new Set(all).size,20);
console.log('watten ok');
// Ein Mensch gegen drei Bots
for(let k=0;k<50;k++){
 const g=W.newTable('b','B',11,0);W.act(g,{type:'sit',seat:2},'a',ps);[0,1,3].forEach(s=>assert.equal(W.act(g,{type:'bot',seat:s},'a',ps),null));
 assert.equal(W.act(g,{type:'start'},'a',ps),null);W.runBots(g,ps);
 let n=0;while(g.status==='play'&&n++<3000){const h=g.hand;let a;
  if(h.phase==='end')a={type:'next'};else if(h.phase==='take'){const w=W.trickExtras(h.trick,h.schlag,h.trumpf).winner;if(w!==2){assert.equal(W.act(g,{type:'take'},'a',ps),'DUMM');g.updated=0;assert(W.tick(g,Date.now(),ps));continue}a={type:'take'}}else if(h.phase==='play'){assert.equal(h.turn,2);a={type:'play',slot:h.hands[2].findIndex(Boolean)}}
  else if(h.phase==='cut')a={type:'cut'};else if(h.phase==='keep')a={type:'keep',keep:false};else if(h.phase==='schlag')a={type:'schlag',rank:'U'};else a={type:'trumpf',suit:'G'};
  assert.equal(W.act(g,a,'a',ps),null);W.runBots(g,ps)}
 assert.equal(g.status,'over');assert(g.log.some(l=>l.includes('Bot ')));
}
// Krit mit Krit nur gegen Gegner
r=W.trickExtras(T(['G-7','H-9','G-K','E-8']),'8','S');assert.equal(r.winner,2);assert.deepEqual(r.extras,[]);
r=W.trickExtras(T(['G-7','G-K','H-9','E-8']),'8','S');assert.equal(r.winner,1);assert.deepEqual(r.extras.map(x=>x.type),['krit']);
console.log('bots ok');
// Abheben: Karte aussuchen, liegt offen (nicht in einer Hand), alle sehen sie
{const g=W.newTable('c','c',11,0);const ps={};['a','b','c','d'].forEach((p,i)=>{W.act(g,{type:'sit',seat:i},p,ps)});W.act(g,{type:'start'},'a',ps);
 const cu=g.seats[W.cutter(g)],pick=g.hand.deck[7];W.act(g,{type:'cut',idx:7},cu,ps);if(g.hand.phase==='keep')W.act(g,{type:'keep',keep:false},cu,ps);
 if(g.hand.cut!==pick)throw new Error('falsche Karte');if(g.hand.hands.flat().includes(pick))throw new Error('Karte in Hand');
 if(g.hand.hands.some(x=>x.length!==5))throw new Error('Hand nicht 5');if(W.view(g,g.seats[(W.cutter(g)+1)%4]).hand.cut!==pick)throw new Error('nicht offen');console.log('abheben ok')}
