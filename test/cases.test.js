const C=require('../src/cases.js');const I=require('../src/caseimg.js');const N=500000;
for(const cid of Object.keys(C.CASES)){const cnt=[],od=C.odds(0,cid);let st=0,fn=0,bad=0;const names=new Set();
for(let i=0;i<N;i++){const it=C.roll(cid);cnt[it.r]=(cnt[it.r]||0)+1;if(it.st)st++;if(it.f!==undefined&&C.wearOf(it.f)[1]==='FN')fn++;if(it.f!==undefined&&(it.f<0||it.f>=1))bad++;names.add(C.full({...it,st:false,x:undefined}))}
console.log(cid,C.tiersOf(cid).map(([r])=>C.R[r].n+' '+((cnt[r]||0)/N*100).toFixed(2)+'% (soll '+(od[r]*100).toFixed(2)+')').join(' | '),'ST',(st/N*100).toFixed(1)+'%','FN',(fn/N*100).toFixed(1)+'%','bad',bad,'verschiedene',names.size);
const cs=C.CASES[cid],all=[...Object.values(cs.items).flat().map(([w,s])=>w+'|'+s),...cs.rare.map(([k,s])=>'★ '+k+'|'+s)];
const noimg=all.filter(k=>!I.img[k]&&!I.img[k+'|Phase 1']);if(noimg.length){console.log('ohne Bild',noimg);bad++}
const nofl=all.filter(k=>!k.endsWith('|')&&!I.fl[k]);if(nofl.length){console.log('ohne Float',nofl);bad++}
if(Math.abs(od.reduce((a,b)=>a+(b||0),0)-1)>1e-9)bad++;
const b=C.odds(.25,cid),top=C.tiersOf(cid).at(-1)[0];if(Math.abs(b[top]-.25)>1e-12||Math.abs(b.reduce((a,x)=>a+(x||0),0)-1)>1e-9)bad++;
if(bad)process.exit(1)}
const k=C.roll('chroma2',Math.random,4);console.log(C.full(k),k.f);
const g=C.roll('brokenfang',Math.random,4);console.log(C.full(g),g.f);if(g.st)process.exit(1);
const d=C.roll('cobble',Math.random,3);console.log(C.full(d),d.f);if(d.full||d.st||!d.sv)process.exit(1);
// Preise: jeder Gegenstand hat einen Preis, jede Kiste kostet was
for(const cid of Object.keys(C.CASES)){if(!(C.cost(cid)>0))process.exit(1);for(let i=0;i<20000;i++){const it=C.roll(cid,Math.random,i%50===0&&C.CASES[cid].rare.length?4:undefined);if(!(C.price(it)>0)){console.log('ohne Preis',C.full(it),it.f);process.exit(1)}}}
console.log('Preise ok',C.cost('breakout'),C.price({w:'P90',s:'Asiimov',f:.3}),C.price({w:'P90',s:'Asiimov',f:.3,st:true}));
