/* node same.js <folder> <course>: one 150cc lap, a fingerprint of every step */
const fs=require('fs'),path=require('path'),vm=require('vm'),[dir,id]=process.argv.slice(2);
const files=[...fs.readFileSync(dir+'/index.html','utf8').matchAll(/src="(js\/[^"]+)"/g)].map(m=>m[1]);for(const f of files.slice(0,files.indexOf('js/engines/hothatch.js')))vm.runInThisContext(fs.readFileSync(path.join(dir,f),'utf8'),{filename:f});
Track.use(id);let s=41;const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647};Math.random=rnd;
const race=Race.create(Array.from({length:9},(_,i)=>({character:i,vehicle:i%6,bike:i%3===2,level:.8+.02*i,stats:{speed:1,accel:1,handling:1,weight:1}})),rnd,{speed:1,laps:1});race.running=true;let h=0;
for(let k=0;k<60*40;k++){Race.step(race);for(const r of race.racers)h=(h*31+r.x*1e3+r.z*7e3+r.v)%1e9;race.events.length=race.fx.length=race.honks.length=0}console.log(id,h.toFixed(3));
