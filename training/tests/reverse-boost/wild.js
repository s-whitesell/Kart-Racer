const fs=require('fs'),path=require('path'),[,,root,ids]=process.argv;const html=fs.readFileSync(root+'/index.html','utf8');const list=[...html.matchAll(/src="(js\/[\w-]+\.js)"/g)].map(m=>m[1]);for(const f of list.slice(0,list.indexOf('js/driver.js')+1))(0,eval)(fs.readFileSync(path.join(root,f),'utf8'));
const st={speed:1,accel:1,handling:1,weight:1};for(const id of ids.split(',')){Track.use(id);let top=0,low=0,nan=0,launched=0,was=false,done='';
for(let g=0;g<3;g++){const grid=Array.from({length:9},(_,i)=>({character:i,level:.7+.3*i/8,vehicle:i,bike:false,stats:st,isPlayer:i===7}));const r=Race.create(grid,Math.random,{speed:1,laps:1}),k=r.player;r.running=true;let turn=0;
for(let i=0;i<60*100&&!r.over;i++){if(i%50===0){const at=Track.at(k.s).h,nose=(Math.floor(i/900)%2)*Math.PI;turn=nose}
 const e=Track.wrapAngle(Track.at(k.s+(turn?6:-6)).h+turn-k.h),pull=-k.d/14*(turn?1:-1);const want=Math.max(-1,Math.min(1,e*2*(1)));k.input={steer:k.v<0?-want+ (Math.random()-.5):want,gas:Math.random()<.1&&i%900<60,brake:i%900>=60,drift:false,item:Math.random()<.01,back:false};
 Race.step(r);r.events.length=r.honks.length=r.fx.length=0;for(const q of r.racers){top=Math.max(top,q.v);low=Math.min(low,q.v);if(!isFinite(q.x+q.v+q.y))nan++}if(k.rear&&!was)launched++;was=k.rear}
 done+=r.racers.filter(q=>q!==k&&q.laps>=1).length+' '}
console.log(id,'top',top.toFixed(0),'low',low.toFixed(0),'broken',nan,'launched back',launched,'rivals done',done)}
