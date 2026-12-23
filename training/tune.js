const {C,P,solo}=require('./hand_run.js');const fs=require('fs');const F=process.env.TF;
const sp={wv:[0,2],wb:[0,40],wc:[0,30],wh:[0,30],switch:[0,1],wl:[0,1],w9:[0,8]};
const HT=[[14,8],[18,6],[12,8],[16,8],[12,10],[20,6]];
const ev=()=>{let s=0;for(const v of VS)s+=C.trial('hand',v).t;return s/VS.length};const VS=(process.env.VS||'0,3').split(',').map(Number);
const rd=C.rng(+process.env.SEED||1);let best;try{best=JSON.parse(fs.readFileSync(F))}catch{best={t:1e9,p:{...P}}}
for(const k in P)best.p[k]??=P[k];Object.assign(P,best.p);best.t=ev();console.log('start',best.t);const end=Date.now()+(+process.env.SEC||50)*1e3;let n=0;
while(Date.now()<end){const p={...best.p};if(+process.env.WIDE){for(const k in sp)p[k]=sp[k][0]+rd()**1.5*(sp[k][1]-sp[k][0]);}else{const ks=Object.keys(sp);for(let i=0;i<2;i++){const k=ks[rd()*ks.length|0];p[k]=Math.max(0,p[k]*Math.exp((rd()-.5)*1.4)+(rd()<.2?(rd()-.3)*.1*sp[k][1]:0))}}
if(rd()<.35)[p.H,p.T]=HT[rd()*HT.length|0];Object.assign(P,p);const t=ev();n++;if(t<best.t){best={t,p};fs.writeFileSync(F,JSON.stringify(best));console.log(t.toFixed(3),JSON.stringify(p))}}
console.log('evals',n)
