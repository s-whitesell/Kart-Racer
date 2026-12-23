const C=require('./common.js'),hand=require('./hand.js');const old=Driver.think;Driver.think=(race,r)=>r.ai.mind==='hand'?hand.think(race,r):old(race,r);
const P=hand.P;for(const a of process.argv.slice(3)){const[k,v]=a.split('=');P[k]=+v}
const solo=()=>C.STATS.map((_,v)=>C.trial('hand',v).t);
module.exports={C,hand,P,solo};
if(require.main===module){const m=process.argv[2];
if(m==='solo'){const t=Date.now();const x=solo();console.log(x.map(v=>v.toFixed(2)).join(' '),'mean',(x.reduce((a,b)=>a+b)/6).toFixed(3),'cpu',(Date.now()-t)/1000)}
if(m==='race'){const n=+process.env.R||10;let rail=0,bump=0,hard=0,ts=[],rm=[],cpu=Date.now(),sec=0;const o=+process.env.R0||0;for(let q=o;q<o+n;q++){const rd=C.rng(100+q);const vs=[...Array(9)].map((_,i)=>(i+q)%6);for(let i=8;i;i--){const j=rd()*(i+1)|0;[vs[i],vs[j]]=[vs[j],vs[i]]}
const race=Race.create(vs.map((v,i)=>({character:i,vehicle:v,stats:C.STATS[v],mind:'hand'})),rd);race.running=true;const pr=Array(9).fill(0),pb=Array(9).fill(0);
while(race.time<200&&race.racers.some(r=>r.finishTime==null)){Race.step(race);race.racers.forEach((r,i)=>{if(r.finishTime!=null)return;const a=Math.abs(r.d)>13.69?1:0;if(a&&!pr[i])rail++;pr[i]=a;if(r.bump>.28&&pb[i]<=.28)bump++;pb[i]=r.bump})}sec+=race.time;ts.push(...race.racers.map(r=>r.finishTime??999))}
ts.sort((a,b)=>a-b);if(process.env.OUT)require('fs').appendFileSync(process.env.OUT,JSON.stringify({ts,rail,bump,n})+'\n');console.log('mean',(ts.reduce((a,b)=>a+b)/ts.length).toFixed(2),'best',ts[0].toFixed(2),'worst',ts.at(-1).toFixed(2),'rail/race',rail/n,'kart-bumps(kart events)/race',bump/n,'cpu ms per game s',((Date.now()-cpu)/sec).toFixed(1))}}
