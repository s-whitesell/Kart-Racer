// node sim.js <dir> <speed> <level> <seeds>
const load=require('./load.js');load(process.argv[2]);
const sp=+process.argv[3]||1,lv=+process.argv[4]||1,n=+process.argv[5]||1;Track.use(process.env.T||'fontana');
for(let q=0;q<n;q++){let x=1234+q*77;const rand=()=>{x=(x*16807)%2147483647;return x/2147483647};
const E=Array.from({length:9},(_,i)=>({character:i,vehicle:i,bike:i%3===1,isPlayer:false,stats:{speed:1,accel:1,handling:1,weight:1},level:lv}));
const race=Race.create(E,rand,{speed:sp,laps:1});race.running=true;let rail={},st={},hit=0,tl=new Map(),alley={},spd={};
while(race.racers.some(r=>r.finishTime==null)&&race.time<200){Race.step(race);for(const r of race.racers){if(r.finishTime!=null)continue;const b=Math.floor(r.s/50)*50;(spd[b]||=[]).push(r.v);if(r.rail>0.05)rail[b]=(rail[b]||0)+1;if(r.stun>0)st[b]=(st[b]||0)+1;if(r.d>Track.pts[r.idx].half+1){const k=r.s<2000?'grove':'pit';(alley[k]||=new Set()).add(r.id)}}
 race.fx.length=0;race.events.length=0}
console.log('times',race.racers.map(r=>(r.finishTime||0).toFixed(1)).join(' '));console.log('rail',JSON.stringify(rail));console.log('stun',JSON.stringify(st));console.log('alleys',Object.entries(alley).map(([k,v])=>k+[...v]).join(' | '));
if(q===0)console.log('speed',Object.entries(spd).map(([k,v])=>k+':'+(v.reduce((a,b)=>a+b)/v.length).toFixed(0)).join(' '))}
