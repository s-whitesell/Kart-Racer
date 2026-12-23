const fs=require('fs'),vm=require('vm');const R=process.env.GAME||__dirname+'/game-snapshots/final/';for(const f of['track','race','driver','planner','tactics'])if(fs.existsSync(R+f+'.js'))vm.runInThisContext(fs.readFileSync(R+f+'.js','utf8'),{filename:f});
const STATS=[[1,1,1,1],[.985,1.1,1.02,.9],[.99,.95,.95,1.4],[1.04,.88,.97,1],[1.01,1.05,1.1,.75],[1.03,.92,.92,.9]].map(a=>({speed:a[0],accel:a[1],handling:a[2],weight:a[3]}));
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const RAIL=+(process.env.RAIL??30),STYLE=+process.env.STYLE||0,WIG=+(process.env.WIG??.6);
// solo run; rolling = random place on the lap already moving. returns metres per second
function solo(w,{veh,seconds,rolling,seed}){const rd=rng(seed||1),race=Race.create([{character:0,vehicle:veh,stats:STATS[veh],mind:w}],Math.random,{items:false});race.running=true;const r=race.racers[0];
 if(rolling){const s=rd()*Track.L,d=(rd()*2-1)*10,p=Track.point(s,d);Object.assign(r,{x:p.x,z:p.z,h:p.h+(rd()-.5)*.4,v:35+rd()*15,idx:p.i,s,d,progress:s});r.vh=r.h;race.time=5}
 const p0=r.progress;let boo=0,rail=0,snake=0,wig=0,ls=0;for(let i=0;i<seconds*60;i++){Race.step(race);if(Math.abs(r.d)>13.65)rail++;if(r.boost>0)boo++;if(r.drift&&Math.abs(Track.pts[r.idx].k)<.006)snake++;wig+=Math.abs(r.input.steer-ls);ls=r.input.steer}return (r.progress-p0)/seconds+solo.bonus*boo/(seconds*60)-RAIL*rail/(seconds*60)-STYLE*snake/(seconds*60)-WIG*wig/(seconds*20)}
// time for 3 laps from the grid
function trial(w,veh,extra){const race=Race.create([{character:0,vehicle:veh,stats:STATS[veh],mind:w}],Math.random,{items:false});race.running=true;const r=race.racers[0];const laps=[];let n=0;while(r.finishTime==null&&race.time<250){Race.step(race);if(r.laps>n){n=r.laps;laps.push(race.time)}}return {t:r.finishTime??999,laps}}
solo.bonus=0;
module.exports={RAIL,STYLE,WIG,STATS,rng,solo,trial};
