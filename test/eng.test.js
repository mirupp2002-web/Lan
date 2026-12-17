const E=require('../src/engine.js');
const players={};for(let i=0;i<16;i++)players['p'+i]={name:'P'+i};
const ids=Object.keys(players);
function sim(t){const res={};for(let k=0;k<20;k++){const b=E.build(t,res);let ch=false;for(const m of b.matches){if(m.res)continue;if(m.type==='duel'){if(m.a&&m.b){res[t.id+'__'+m.id]={s:{[m.a]:2,[m.b]:Math.floor(Math.random()*2)}};ch=true}}else{res[t.id+'__'+m.id]={order:E.shuffle(m.parts)};ch=true}}if(!ch)break}return [E.build(t,res),res]}
for(const p of E.PRESETS.filter(p=>p.s1)){for(const n of [5,8,13,16]){for(const ts of [1,2]){
 const t={id:'t',name:p.label,s1:p.s1,fin:p.fin};t.entries=E.makeEntries(ids.slice(0,n),ts);
 const ng=Math.min(p.s1.groups, Math.floor(t.entries.length/2)||1);t.groups=E.makeGroups(t.entries.map(e=>e.id),ng);
 const [b,res]=sim(t);
 if(!b.complete) {console.log('INCOMPLETE',p.key,n,ts,b.done,b.total);continue}
 console.log(p.key,n,ts,'matches',b.total,'places',b.ranking.map(r=>r.place).join(','));
}}}
const T=[];
const t={id:'t',name:'x',s1:{type:'ko'},entries:E.makeEntries(ids,2)};t.groups=[t.entries.map(e=>e.id)];
const [b,res]=sim(t);console.log(JSON.stringify(E.overall([t],res,players).list.slice(0,4)));
