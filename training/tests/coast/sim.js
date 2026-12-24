process.argv[2]=process.argv[2]||'coast,coast-fair,coast-cliff,coast-hills,coast-all';
eval(fs0=require('fs').readFileSync(__dirname+'/check.js','utf8').split('globalThis.ids')[0]);
const id=process.argv[2],mode=+(process.argv[3]||2),races=+(process.argv[4]||2);
Track.use(id);let s=41;const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647};Math.random=rnd;
const M=[[.8,.15,.5],[.9,.45,.8],[1,1,1]][mode],st=[[1,1,1,1],[1.02,.9,.95,1.2],[.99,1.1,1.1,.8]];
const I=Track.ideas||{};
for(let n=0;n<races;n++){const grid=Array.from({length:9},(_,i)=>{const[a,b,c,d]=st[i%3];return{character:i,vehicle:i%6,bike:i%3===2,level:M[1]+(M[2]-M[1])*i/8,stats:{speed:a,accel:b,handling:c,weight:d}}});
const race=Race.create(grid,rnd,{speed:M[0],laps:2});race.running=true;const hits={},c={carried:0,fell:0,air:0,alley:0,maxhigh:0};let where={};race.log={hit(r,w){hits[w]=(hits[w]||0)+1;where[Math.round(r.s/50)*50+w]=(where[Math.round(r.s/50)*50+w]||0)+1},step(){},got(){},used(){},blocked(){},bump(){}};
const was=race.racers.map(()=>({}));let t0=performance.now(),k=0,slow={},stuck=0;
for(;k<60*300&&!race.racers.every(r=>r.finishTime!=null);k++){Race.step(race);for(const r of race.racers){const w=was[r.id];if(!isFinite(r.x+r.y+r.v))throw Error('nan');if(r.carried>=0&&!(w.c>=0))c.carried++;if(r.lost>0&&!w.l)c.fell++;if(r.sky&&r.high>1)c.air++;if(r.sky)c.maxhigh=Math.max(c.maxhigh,r.high);w.c=r.carried;w.l=r.lost>0;const al=Track.alley&&Track.alley.d[r.idx]===Track.alley.d[r.idx]&&Track.alley.apart(r.idx)&&r.d>r.idx*0+Track.pts[r.idx].half;if(al&&!w.a)c.alley++;w.a=al;if(Track.alley&&r.s>Track.alley.spans.at(-1).from+60&&!(w.z>Track.alley.spans.at(-1).from+60)&&w.z>0){c.passed=(c.passed||0)+1;if(r.ai.alley)c.meant=(c.meant||0)+1}w.z=r.s;if(r.v<8&&r.spin<=0&&race.time>3&&!r.lost){slow[Math.round(r.s/50)*50]=(slow[Math.round(r.s/50)*50]||0)+1}}race.events.length=race.honks.length=race.fx.length=0}
const ts=race.racers.map(r=>r.finishTime).sort((a,b)=>a-b);console.log(id,'mode',mode,'L',Track.L|0,'home',ts.filter(x=>x!=null).length,'first',ts[0]?.toFixed(1),'last',ts[8]?.toFixed(1),'air s',(c.air/60).toFixed(0),JSON.stringify(c),JSON.stringify(hits),'slowTicks',JSON.stringify(slow),((performance.now()-t0)/k).toFixed(1)+'ms');
if(process.argv[5])console.log(JSON.stringify(where))}
