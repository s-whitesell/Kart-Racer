// node races6.js dir tracks games mind : who wins, how the back does, star use
globalThis.console=console;require('./sim6.js');
const G=+process.argv[4]||4;
for(const id of process.argv[3].split(',')){Track.use(id);let S={},hits={},T=[],gap=[],rails=0,bad=0,change=0,nch=0,un=0,press=0,gain=[],lead7=0,got=0;
 for(let g=0;g<G;g++){const nn=g%2&&!Track.untaught;const mind=nn?Neural.team(Brain2):'planner';const r=mk(9,()=>mind);r.racers.forEach(o=>{o.ai.level=.55+.45*rnd()});
  const run={};
  r.log=new Proxy({got(o){const p=o.lucky;(S[p]||={})[o.held]=(S[p][o.held]||0)+1;got++},used(o,k){if(k==='goldstar'||k==='star')run[o.id]={k,p:Race.standings(r).indexOf(o)+1,t:r.time}},hit(o,what){hits[what]=(hits[what]||0)+1}},{get:(t,k)=>t[k]||(()=>{})});
  let mid=null;const from=r.racers.map(()=>0);
  for(let t=0;t<60*330;t++){Race.step(r);for(const f of r.fx)if(f.type==='surge')press++;r.fx.length=r.events.length=0;
   for(const o of r.racers){if(!Number.isFinite(o.x+o.v))bad++;if(o.star>0&&o.rail>.2)rails++;const u=run[o.id];if(u&&r.time-u.t>10){gain.push([u.k,u.p-(Race.standings(r).indexOf(o)+1)]);delete run[o.id]}}
   if(!mid&&Math.max(...r.racers.map(o=>o.progress))>Track.L)mid=Race.standings(r).map(o=>o.id);
   if(r.racers.every(o=>o.finishTime!=null))break}
  un+=r.racers.filter(o=>o.finishTime==null).length;const F=[...r.racers].sort((a,b)=>(a.finishTime||999)-(b.finishTime||999));T.push(...F.map(o=>o.finishTime||330));gap.push((F[8].finishTime||330)-F[0].finishTime);
  F.forEach((o,i)=>{change+=Math.abs(mid.indexOf(o.id)-i);nch++});if(mid.indexOf(F[0].id)>=5)lead7++}
 const mean=a=>a.length?+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(2):null;
 console.log(process.argv[2].slice(-5),id,JSON.stringify({time:mean(T),gap:mean(gap),shuffle:+(change/nch).toFixed(2),wonFrom6plus:lead7+'/'+G,gold:[gain.filter(q=>q[0]==='goldstar').length,mean(gain.filter(q=>q[0]==='goldstar').map(q=>q[1]))],star:[gain.filter(q=>q[0]==='star').length,mean(gain.filter(q=>q[0]==='star').map(q=>q[1]))],press,railSec:+(rails/60).toFixed(1),bad,un,hits}));if(process.argv[5])console.log(JSON.stringify(S))}
