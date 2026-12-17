const C=require('../src/cases.js');const N=500000;
for(const cid of Object.keys(C.CASES)){const cnt=[0,0,0,0,0];let st=0,fn=0,bad=0;const names=new Set();
for(let i=0;i<N;i++){const it=C.roll(cid);cnt[it.r]++;if(it.st)st++;if(it.f!==undefined&&C.wearOf(it.f)[1]==='FN')fn++;if(it.f!==undefined&&(it.f<0||it.f>=1))bad++;names.add(C.full({...it,st:false,x:undefined}))}
console.log(cid,cnt.map((c,i)=>(c/N*100).toFixed(2)+'% (soll '+(C.R[i].p*100).toFixed(2)+')').join(' | '),'ST',(st/N*100).toFixed(1)+'%','FN',(fn/N*100).toFixed(1)+'%','bad',bad,'verschiedene',names.size);
if(bad)process.exit(1)}
const k=C.roll('chroma2',Math.random,4);console.log(C.full(k),k.f);
