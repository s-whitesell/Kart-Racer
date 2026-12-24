const fs=require('fs'),vm=require('vm'),A=require('assert');const S=(__dirname+'/../../../js/');for(const f of ['track','tokyo-plan','iceland-track','bayou-track','canyon-track','keys-track','columbia-track','elements','ways','highway','traffic','race','planner','skill','tactics','coach','driver'])vm.runInThisContext(fs.readFileSync(S+f+'.js','utf8'),{filename:f});
const st={speed:1,accel:1,handling:1,weight:1};
for(const id of ['coast','sunway']){Track.use(id);const L=Track.L||Track.LENGTH||Track.length;const race=Race.create([{character:0,vehicle:0,stats:st,isPlayer:true}],()=>.4,{items:false});race.running=true;race.traffic.length=0;const r=race.racers[0];
const put=(s,turn)=>{const p=Track.point(s,0),j=Track.project(p.x,p.z);Object.assign(r,{x:p.x,z:p.z,px:p.x,pz:p.z,h:p.h+turn,vh:p.h+turn,idx:j.i,s:j.s,d:j.d,v:30})};
const drive=(secs,dir)=>{let w=0;for(let i=0;i<secs*60;i++){const a=Track.point(r.s+dir*14,0),want=Math.atan2(a.x-r.x,a.z-r.z);r.input.gas=true;r.input.steer=Math.max(-1,Math.min(1,-Track.wrapAngle(want-r.h)*3*SIGN));Race.step(race);w=Math.max(w,r.wrong)}return w};
globalThis.SIGN=1;put(200,Math.PI);r.progress=200;drive(3,-1);let ok=r.progress<150;if(!ok||Math.abs(r.d)>10){SIGN=-1;put(200,Math.PI);r.progress=200}
const p0=r.progress,w=drive(100,-1);A(!r.help);A(w>50,'message stays '+w);A(r.progress<p0-1500,'kept going '+r.progress);A.equal(r.laps,0);
console.log(id,'backwards for 100 s: progress',p0,'->',Math.round(r.progress),'laps',r.laps,'speed',r.v.toFixed(0));
// real line crossing forwards after going back past it: only one lap
put(L-40,0);r.progress=L-40;r.laps=0;race.events.length=0;let n=0;const go=(s,d)=>{for(let i=0;i<s;i++){drive(1,d);n+=race.events.filter(e=>e==='lap').length;race.events.length=0}};go(3,1);A.equal(r.laps,1);put(60,Math.PI);r.progress=L+60;go(5,-1);A(r.progress<L);put(Track.point?((r.progress%L)+L)%L:0,0);go(8,1);A.equal(r.laps,1);A.equal(n,1);console.log(id,'line crossed forward, back, forward: laps',r.laps)}
