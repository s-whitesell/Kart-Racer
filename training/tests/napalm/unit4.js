require('./sim4.js');const A=require('assert'),K=Race.K;const D=Driver.think;Driver.think=()=>{};Track.use('sunway');const S0=straight();
const race=n=>{const r=Race.create(Array.from({length:n},(_,i)=>({character:i,vehicle:0,mind:'planner',isPlayer:i===0,stats:{speed:1,accel:1,handling:1,weight:1}})),rnd,{items:false});r.running=true;return r};
const light=(r,o,s,d,owner=0)=>{const p=Track.point(s,d);r.items.push({id:90,use:90,kind:'lob',owner,x:p.x,y:p.y,z:p.z,s,d,age:.99,fly:1,high:3,vx:0,vz:0,h:0,from:{x:p.x,y:p.y,z:p.z,s,d},to:{x:p.x,y:p.y,z:p.z,s,d,idx:p.i},ox:p.x,oz:p.z,idx:p.i,hush:0,life:Infinity})};
const go=(r,n,f)=>{for(let i=0;i<n;i++){Race.step(r);f&&f(i)}};
{const r=race(2),[p,a]=r.racers;put(p,S0+200,0);put(a,S0+100,0);light(r,p,S0,0);let first=0,last=0;go(r,120,i=>{if(r.fires.length){first||=i+1;last=i+1}});console.log('burns',((last-first+1)/60).toFixed(2),'s')}
const enter=(t,set)=>{const r=race(2),[p,a]=r.racers;put(p,S0+200,0);put(a,S0+100,0);light(r,p,S0,0,1);go(r,t);put(p,S0,0);set&&set(p);go(r,3);return p.spin>0};
A(enter(40));A(enter(70));A(!enter(82));A(!enter(40,p=>p.star=3));A(!enter(40,p=>p.shield=3));A(!enter(40,p=>{p.shield=3;p.gold=true;p.guard=2}));A(!enter(40,p=>p.safe=1));
A(!enter(40,p=>put(p,S0,7)));A(enter(40,p=>put(p,S0,6)));
{const r=race(2),[p,a]=r.racers;put(p,S0+200,0);put(a,S0+3,0);light(r,p,S0,0);let n=0,was=0;const ev=[];go(r,260,()=>{if(a.spin>0&&!was)n++;was=a.spin>0;ev.push(...r.events.splice(0))});A.equal(n,1);A.equal(ev.filter(e=>e==='hit1').length,1)}
{const r=race(2),[p]=r.racers;put(p,S0,0);put(r.racers[1],S0+200,0);light(r,p,S0,0,0);go(r,70);A(p.spin>0,'own')}
console.log('unit4 ok');
