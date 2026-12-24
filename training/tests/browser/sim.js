const fs=require('fs'),vm=require('vm');for(const f of['track','coast-track','redwood-track','race'])vm.runInThisContext(fs.readFileSync((__dirname+'/../../../js/')+f+'.js','utf8'));
const T=Track;console.log('L',T.L.toFixed(0),'minR',Math.min(...T.pts.map(p=>1/Math.abs(p.k))).toFixed(0),'maxslope',Math.max(...T.pts.map((p,i)=>Math.abs(T.pts[(i+1)%T.N].y-p.y)/p.len)).toFixed(3),'y',Math.min(...T.pts.map(p=>p.y)).toFixed(1));
console.log('curv',Array.from({length:Math.ceil(T.L/40)},(_,i)=>{const k=T.at(i*40).k;return (i*40)+':'+(k*1000).toFixed(0)}).join(' '));
let worst=0;for(let s=0;s<T.L;s+=7)for(const d of[-13,-5,8,13]){const p=T.point(s,d),q=T.project(p.x,p.z,p.i);worst=Math.max(worst,Math.abs(q.d-d),Math.abs(T.wrapAngle((q.s-s)/T.L*2*Math.PI))*T.L/6.283)}console.log('project err',worst.toFixed(2));
const S=[[1,1,1,1],[.985,1.1,1.02,.9],[.99,.95,.95,1.4],[1.04,.88,.97,1],[1.01,1.05,1.1,.75],[1.03,.92,.92,.9]].map(a=>({speed:a[0],accel:a[1],handling:a[2],weight:a[3]}));
let seed=1;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
function run(style){const r=Race.create(Array.from({length:9},(_,i)=>({character:i,vehicle:i%6,stats:S[i%6],isPlayer:i===6})),rnd);r.running=true;const p=r.player;let t=0;
 let walls=0;while(!r.over&&t<300*60){const T0=T;const a=T.point(p.s+16+p.v*.35,style.line?T.at(p.s+20).k*350:0);const e=T.wrapAngle(Math.atan2(a.x-p.x,a.z-p.z)-p.h);
 p.input.steer=e>.05?1:e<-.05?-1:0;p.input.gas=true;const k=T.at(p.s+15).k;p.input.drift=!!style.drift&&(p.drift?Math.abs(k)>.011:Math.abs(k)>.016);
 if(Math.abs(p.d)>13.6)walls++;Race.step(r);t++}
 return {place:r.result?.find(x=>x.isPlayer).place,time:p.finishTime?.toFixed(1),walls,spread:r.result?.map(x=>x.time?x.time.toFixed(1):'-'+x.toGo.toFixed(0)).join(' ')}}
for(const st of[{},{},{},{line:1},{line:1},{line:1,drift:1},{line:1,drift:1},{line:1,drift:1}])console.log(JSON.stringify(st),run(st));
