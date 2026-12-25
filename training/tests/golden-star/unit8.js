/* The layered shields. node unit8.js <folder that holds js/> */
require('./sim6.js');const A=require('assert'),K=Race.K;const think=Driver.think;Driver.think=()=>{};Track.use('sunway');const S0=straight();
const race=n=>{const r=Race.create(Array.from({length:n},(_,i)=>({character:i,vehicle:0,mind:'planner',isPlayer:i===0,stats:{speed:1,accel:1,handling:1,weight:1}})),rnd,{items:false});r.running=true;const L=r.L=[];r.log=new Proxy({hit:(o,w)=>L.push(['hit',o.id,w]),blocked:(o,k)=>L.push(['blocked',o.id,k])},{get:(t,k)=>t[k]||(()=>{})});return r};
const go=(r,n,f)=>{for(let i=0;i<n;i++){f&&f(i);Race.step(r)}};
const tap=(r,p,back)=>{p.input.item=true;p.input.back=!!back;Race.step(r);p.input.item=false;Race.step(r)};
const raise=(r,p,kind)=>{p.held=kind;tap(r,p);A.equal(p.guard,kind==='golden'?3:1);A(p.shield>7)};
const banana=(r,p)=>r.items.push({id:r.nextItem++,use:r.nextUse++,kind:'banana',owner:1,x:p.x,y:p.y,z:p.z,ox:p.x,oz:p.z,air:0,age:9,fly:.7,h:0,vx:0,vz:0,idx:p.idx,s:p.s,d:p.d,hush:0,life:1/0});
const layers=r=>r.racers[0].guard;
const hitWith={
 banana:r=>{banana(r,r.racers[0]);go(r,60,()=>put(r.racers[0],S0,0))},
 rocket:r=>{const o=r.racers[1];put(o,S0-40,0);o.held='rocket';tap(r,o);go(r,60,()=>{put(r.racers[0],S0,0);put(o,S0-40,9)});r.items.length=0},
 lob:r=>{const o=r.racers[1],p=r.racers[0];put(o,S0-88,0);o.held='lob';const to=Race.aim(o,false);tap(r,o);go(r,200,()=>{if(r.items.length&&r.items[0].owner===1)Object.assign(p,{x:to.x,z:to.z,px:to.x,pz:to.z,v:0,kx:0,kz:0});put(o,S0-88,9)});r.items.length=r.fires.length=0},
 star:r=>{const o=r.racers[1];o.star=2;go(r,60,()=>{put(r.racers[0],S0,0);put(o,S0-1,0.5)});o.star=0;put(o,S0-60,9)},
 whirl:r=>{const o=r.racers[1];o.held='bananas';put(o,S0+30,0);tap(r,o);r.items.length=0;const was=o.peels;for(let i=0;i<200&&o.peels===was;i++)go(r,1,()=>{put(r.racers[0],S0,0);put(o,S0,3.2)});o.peels=0;o.held=null;put(o,S0-60,9);go(r,45,()=>put(r.racers[0],S0,0))},
 fire:r=>{const p=r.racers[0];r.fires.push({x:p.x,y:p.y,z:p.z,s:p.s,d:0,owner:1,use:r.nextUse++,left:K.NAPALM,blast:0});go(r,100,()=>put(p,S0,0))}};
for(const [what,hit] of Object.entries(hitWith)){
 const fresh=()=>{const r=race(2);put(r.racers[0],S0,0);put(r.racers[1],S0-60,9);return r};
 let r=fresh();hit(r);A(r.L.some(q=>q[0]==='hit'&&q[1]===0),what+' hurts without a shield');
 r=fresh();raise(r,r.racers[0],'shield');hit(r);A(!r.L.some(q=>q[0]==='hit'&&q[1]===0),what+' stopped by blue');A.equal(layers(r),0,what+' ends blue');A.equal(r.racers[0].shield,0);
 r=fresh();raise(r,r.racers[0],'golden');const seen=[];for(let i=0;i<3;i++){r.racers[0].shield=8;hit(r);seen.push(layers(r));go(r,45,()=>put(r.racers[0],S0,0))}A.deepEqual(seen,[2,1,0],what+' '+seen);A(!r.L.some(q=>q[0]==='hit'&&q[1]===0));go(r,60,()=>put(r.racers[0],S0,0));hit(r);A(r.L.some(q=>q[0]==='hit'&&q[1]===0),what+' hurts after gold');
 console.log(what,'ok');}
// a cannon's four balls: three sent back, then through; kart bumps cost nothing; blue on gold adds time only; runs out by itself
{const r=race(2),[p,o]=r.racers;put(p,S0,0);put(o,S0+2,0.5);raise(r,p,'golden');go(r,120,i=>{put(p,S0,0,i%20<10?30:0);put(o,S0+2,0.5,0)});A.equal(p.guard,3,'bumps');p.guard=2;p.shield=3;p.held='shield';tap(r,p);A.equal(p.guard,2);A(p.gold&&p.shield>7);go(r,500,()=>{put(p,S0,0);put(o,S0-60,9)});A(!p.shield&&!p.guard&&!p.gold)}
// whole races with the computer driving, a shield handed out every five seconds
Driver.think=think;const only=process.argv[3];
for(const id of ['tokyo','canyon','coast','keys']){if(only&&only!==id)continue;Track.use(id);let bad=0;const what={},lost={};for(let g=0;g<2;g++){const r=mk(9,()=>'planner');r.log=new Proxy({hit:(o,w)=>{what[w]=(what[w]||0)+1;if(o.shield>0)bad++}},{get:(t,k)=>t[k]||(()=>{})});for(let t=0;t<60*60;t++){for(const o of r.racers)if(t%300===0){o.shield=8;o.guard=1+t/300%3|0;o.gold=o.guard>1}const was=r.racers.map(o=>[o.guard,o.shield,o.gold]);Race.step(r);r.racers.forEach((o,i)=>{const [g,s,gold]=was[i];if(g&&s>.05&&o.guard<g){const k=(gold?'gold':'blue')+g+'to'+o.guard;lost[k]=(lost[k]||0)+1;if(o.guard<g-1)lost.two=(lost.two||0)+1}});r.fx.length=r.events.length=0;for(const o of r.racers)if(!Number.isFinite(o.x+o.v)||o.shield>0!==o.guard>0)bad++}}A.equal(bad,0,id);console.log(id,JSON.stringify({hits:what,lost}))}
console.log('unit8 ok');
