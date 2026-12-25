require('./sim.js');Track.use('sunway');const A=require('assert'),K=Race.K,S=(r,n)=>{for(let i=0;i<n;i++)Race.step(r)};
// odds
for(let p=1;p<=9;p++){const o=Object.fromEntries(Race.odds(p));A.equal(o.cannon>0,p>=4&&p<7);A.equal(o.golden>0,p>=4&&p<7);A.equal(o.shield>0,p<4);A.equal(o.star>0,p>=4&&p<7);A.equal(o.goldstar>0,p>=7);if(p>=7)A.deepEqual(Object.keys(o),['goldstar'])}
function put(r,s,d,v=0){const p=Track.point(s,d);Object.assign(r,{x:p.x,z:p.z,px:p.x,pz:p.z,y:p.y,h:p.h,vh:p.h,v,idx:p.i,s,d,progress:s})}
// two player-ish racers steered by hand: stub think
const T=Driver.think,U=Tactics.useItem;Driver.think=()=>{};Tactics.useItem=()=>{};
function duo(gap,v=0,d2=0){const r=mk(2,undefined,{items:false});put(r.racers[0],1630,0,v);put(r.racers[1],1630+gap,d2,v);r.racers.forEach(x=>x.input.gas=v>0);return r}
const press=(r,o,back)=>{o.input.item=true;o.input.back=!!back;Race.step(r);o.input.item=false;Race.step(r)};
{const r=duo(30);const [a,b]=r.racers;b.shield=5;a.held='rocket';press(r,a);S(r,150);A.equal(b.spin+b.safe,0);A(a.spin>0||a.safe>0,'rocket reflected to thrower')}
{const r=duo(30);const [a,b]=r.racers;a.held='rocket';press(r,a);S(r,60);A(b.spin>0)}
{const r=duo(30);const [a,b]=r.racers;b.star=5;a.held='rocket';press(r,a);S(r,60);A.equal(b.spin,0)}
{const r=duo(88);const [a,b]=r.racers;b.shield=8;a.held='lob';const to=Race.aim(a,false);put(b,to.s,to.d);press(r,a);S(r,65);const it=r.items[0];A(it&&it.owner===1,'lob back');S(r,70);A.equal(b.spin+b.safe,0);A(a.spin>0||a.safe>0,'lob hits thrower')}
{const r=duo(200);const [a]=r.racers;a.held='cannon';press(r,a);A.equal(a.cannon>9.9,true);A.equal(r.items.length,0);S(r,20);let n=0;const seen=new Set();let thuds=0,bl=0;
 for(let i=0;i<7;i++){press(r,a);S(r,20);r.items.forEach(o=>seen.add(o.id));r.fx.forEach(f=>{thuds+=f.type==='thud';bl+=f.type==='ballblast'});r.fx.length=0}
 A.equal(seen.size,4);A.equal(a.held,null);for(let i=0;i<150;i++){Race.step(r);r.fx.forEach(f=>{thuds+=f.type==='thud';bl+=f.type==='ballblast'});r.fx.length=0}A.equal(thuds,8);A.equal(bl,4);A.equal(r.items.length,0);A.equal(a.spin,0)}
{const r=duo(200);const [a]=r.racers;a.held='cannon';press(r,a);S(r,20);press(r,a);S(r,10*60);A.equal(a.held,null);A.equal(a.shots,0)}
let hits=0;for(let g=4;g<60;g++){const r=duo(g);const [a,b]=r.racers;a.held='cannon';press(r,a);S(r,20);press(r,a);let h=0;for(let i=0;i<130;i++){Race.step(r);h|=b.spin>0;}hits+=h;}console.log('ball hits at stationary gaps 4..59:',hits)
let hv=0,lst=[];for(let g=4;g<80;g+=2){const r=duo(g,40);const [a,b]=r.racers;a.held='cannon';press(r,a);S(r,14);press(r,a);let h=0;for(let i=0;i<130;i++){Race.step(r);h|=b.spin>0;}hv+=h;if(h)lst.push(g)}console.log('moving hits at gaps',lst.join())
{let ok=0,back=0;for(let g=4;g<60;g+=1){const r=duo(g);const [a,b]=r.racers;b.shield=8;a.held='cannon';press(r,a);S(r,20);press(r,a);let h=0;for(let i=0;i<260;i++){Race.step(r);h|=a.spin>0;A.equal(b.spin,0)}back+=h}console.log('reflected balls hitting thrower',back)}
// star ram
{const r=duo(12,20);const [a,b]=r.racers;b.v=10;b.input.gas=false;a.star=7;const v0=a.v;S(r,60);A(b.spin>0||b.safe>0);A.equal(a.spin,0);A(a.v>v0)}
{const r=duo(6);r.items.push({id:99,kind:'banana',x:0,z:0,y:0,h:0,vx:0,vz:0,air:0,age:9,owner:1,life:Infinity,fly:.7,idx:0});const [a]=r.racers;Object.assign(r.items[0],{x:a.x,z:a.z,idx:a.idx,ox:a.x,oz:a.z});a.star=3;Race.step(r);A.equal(a.spin,0);A.equal(r.items.length,0)}
{const r=duo(100);const [a]=r.racers;const go=n=>{let m=0;for(let i=0;i<n;i++){a.input.gas=true;const t=Track.point(a.s+22,0);a.input.steer=Math.max(-1,Math.min(1,Track.wrapAngle(Math.atan2(t.x-a.x,t.z-a.z)-a.h)*3));Race.step(r);if(a.boost<=0)m=Math.max(m,a.v)}return m};go(300);a.boost=0;const v=go(60);a.held='star';press(r,a);const w=go(200);console.log('top',v.toFixed(1),'star',w.toFixed(1));A(w>v*1.1)}
Driver.think=T;Tactics.useItem=U;
console.log('unit ok')
