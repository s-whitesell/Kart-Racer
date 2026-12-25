require('./sim6.js');const A=require('assert'),K=Race.K;Driver.think=()=>{};Track.use('sunway');const S0=straight();
const race=n=>{const r=Race.create(Array.from({length:n},(_,i)=>({character:i,vehicle:0,mind:'planner',isPlayer:i===0,stats:{speed:1,accel:1,handling:1,weight:1}})),rnd,{items:false});r.running=true;const L=r.L=[];r.log=new Proxy({hit:(o,w,by,u)=>L.push(['hit',o.id,w,by]),used:(o,k)=>L.push(['used',k]),blocked:(o,k,by,u)=>L.push(['blocked',k,by,u])},{get:(t,k)=>t[k]||(()=>{})});return r};
const go=(r,n,f)=>{for(let i=0;i<n;i++){f&&f(i);Race.step(r)}};
const tap=(r,p,back)=>{p.input.item=true;p.input.back=!!back;p.input.brake=false;Race.step(r);p.input.item=false;Race.step(r)};
const kinds=p=>Object.fromEntries(Race.odds(p).filter(q=>q[1]));
for(const p of [1,2,3])A(kinds(p).banana&&!kinds(p).bananas);for(const p of [4,5,6])A(!kinds(p).banana&&kinds(p).bananas);for(const p of [7,8,9])A.deepEqual(Object.keys(kinds(p)),['goldstar']);
// three throws, one at a time, and the hand is empty after the third
{const r=race(1),[p]=r.racers;put(p,S0,0);p.held='bananas';tap(r,p);A.equal(p.peels,3);A.equal(r.items.length,1);go(r,15);tap(r,p);A([1,2].includes(p.peels));A.equal(p.held,'bananas');A.equal(r.items.length,2);go(r,15);tap(r,p);A.equal(p.held,null);A.equal(p.peels,0);A.equal(r.items.length,3);A(r.items.every(i=>i.kind==='banana'));A.equal(r.L.filter(q=>q[0]==='used').length,3)}
// run out after WHIRL seconds
{const r=race(1),[p]=r.racers;put(p,S0,0);p.held='bananas';tap(r,p);r.items.length=0;let n=0;go(r,800,()=>{if(p.peels)n++});A(Math.abs(n/60-K.WHIRL)<.1);A.equal(p.held,null)}
const ring=r=>{const p=r.racers[0];put(p,S0,0);p.held='bananas';tap(r,p);r.items.length=0;return p};
// drivers: how close alongside is a hit
const gap=(d,ds=0,set)=>{const r=race(2),p=ring(r),o=r.racers[1];go(r,120,()=>{put(p,S0,0);if(!r.L.some(q=>q[0]==='hit'))put(o,S0+ds,d);set&&set(o)});return r.L.filter(q=>q[0]==='hit')};
let edge=0,front=0;for(let d=2.4;d<6;d+=.05){if(gap(d).length)edge=d;if(gap(0,d).length)front=d}
console.log('hit out to',edge.toFixed(2),'m beside,',front.toFixed(2),'m ahead (ring',K.WHIRL_R,')');A(edge<K.WHIRL_R+1.1+.55);A(front<K.WHIRL_R+1.85+.55);
A.deepEqual(gap(3)[0],['hit',1,'whirl',0]);A.equal(gap(3).length,1);A.equal(gap(3,0,o=>o.safe=1).length,0);A.equal(gap(3,0,o=>o.star=1).length,0);
// shots from behind, from many angles in the turn: how many of each are stopped; one peel gone each time; blocked ones do no harm
for(const kind of ['rocket','ball','lob','banana']){let stopped=0,harm=0;const N=60;for(let k=0;k<N;k++){const r=race(2),p=ring(r),o=r.racers[1];go(r,k);put(p,S0,0);put(o,S0-60,0);if(kind==='banana'){const q=Track.point(S0+20,0);r.items.push({id:9e3,use:9,kind,owner:1,x:q.x,y:q.y,z:q.z,ox:q.x,oz:q.z,air:0,age:9,fly:.7,h:0,vx:0,vz:0,idx:q.i,s:S0+20,d:0,hush:0,life:1/0})}else{put(o,S0-40,0);o.held=kind==='ball'?'cannon':kind;tap(r,o);if(kind==='ball'){go(r,20);tap(r,o)}}
 go(r,150,()=>{put(p,p.s+(kind==='banana'?.5:0),0,0)});const b=r.L.filter(q=>q[0]==='blocked');if(b.length){stopped++;A.equal(b[0][1],kind)}if(r.L.some(q=>q[0]==='hit'&&q[1]===0))harm++;A(stopped+harm<=N+1)}console.log(kind,'stopped',stopped,'hit the driver',harm,'of',N)}
// two rings meet
{const r=race(2),p=ring(r),o=r.racers[1];o.held='bananas';put(o,S0+30,0);tap(r,o);r.items.length=0;go(r,100,()=>{if(!r.L.some(q=>q[0]==='hit')){put(p,S0,0);put(o,S0,5.6)}});console.log('rings',p.peels,o.peels);A(p.peels<3)}
// rainbow star
{const r=race(1),[p]=r.racers;put(p,S0,0,45);p.input.gas=true;p.held='star';tap(r,p);A.equal(p.held,'star');A.equal(p.pushes,3);A(p.boost<=0);let surges=0;for(let i=0;i<8;i++){go(r,12,()=>{const v=p.v;put(p,S0,0,v)});tap(r,p);surges+=r.events.splice(0).filter(e=>e==='surge').length}A.equal(surges,3);A.equal(p.pushes,0);A.equal(p.held,'star');A(p.star>0);go(r,400,()=>put(p,S0,0,40));A.equal(p.held,null);A(!p.riding);A.deepEqual(r.L.filter(q=>q[0]==='used'),[['used','star']])}
console.log('unit7 ok');
