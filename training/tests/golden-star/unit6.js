require('./sim6.js');const A=require('assert'),K=Race.K;Driver.think=()=>{};Track.use('sunway');const S0=straight();
const race=n=>{const r=Race.create(Array.from({length:n},(_,i)=>({character:i,vehicle:0,mind:'planner',isPlayer:i===0,stats:{speed:1,accel:1,handling:1,weight:1}})),rnd,{items:false});r.running=true;return r};
const go=(r,n,f)=>{for(let i=0;i<n;i++){f&&f(i);Race.step(r)}};
// odds
const share=p=>{const o=Race.odds(p),s=o.reduce((a,[,w])=>a+w,0);return Object.fromEntries(o.filter(q=>q[1]).map(([k,w])=>[k,+(w/s).toFixed(3)]))};
for(let p=1;p<=9;p++)A(Object.values(share(p)).every(Number.isFinite));
for(const p of [1,2,3])A(!share(p).star&&!share(p).goldstar);A(share(4).star<share(5).star&&share(5).star<share(6).star);for(const p of [7,8,9])A.deepEqual(share(p),{goldstar:1});
console.log('rainbow star share 4th/5th/6th',share(4).star,share(5).star,share(6).star);
// how far one star, golden or not, spammed or not, carries on the straight
const top=(kind,spam)=>{const r=race(1),[p]=r.racers;put(p,S0,0,45);p.input.gas=true;p.held=kind;let v=0,ev=[];go(r,60,i=>{p.input.item=!!kind&&(i===0||spam&&i%6<3);v=Math.max(v,p.v)});return +v.toFixed(1)};
const none=top(null),star=top('star'),gold=top('goldstar'),spam=top('goldstar',1);console.log({none,star,gold,spam});A(none<star&&star<gold&&gold<=spam);
// stays in hand, ends after SHINE, then the hand is empty; tapping at any speed works
{const r=race(1),[p]=r.racers;put(p,S0,0,45);p.held='goldstar';let n=0,ev=[];const used=[];r.log=new Proxy({used:(o,k)=>used.push(k)},{get:(t,k)=>t[k]||(()=>{})});go(r,60*10,i=>{put(p,S0,0,45);p.input.item=i%8<4;if(p.star>0){n++;A.equal(p.held,'goldstar');A(p.radiant)}ev.push(...r.events.splice(0))});
 A(Math.abs(n/60-K.SHINE)<.05,n);A.equal(p.held,null);A(!p.radiant);A.deepEqual(used,['goldstar']);console.log('surges',ev.filter(e=>e==='surge').length);A(ev.filter(e=>e==='surge').length>25)}
// ramming is logged by its own name; a fall that zeroes the star empties the hand
{const r=race(2),[p,a]=r.racers,hits=[];r.log=new Proxy({hit:(o,w)=>hits.push(w)},{get:(t,k)=>t[k]||(()=>{})});put(p,S0,0,50);put(a,S0+6,0,10);p.held='goldstar';p.input.item=p.input.gas=true;go(r,60);A(a.spin>0);A(!p.spin);A.deepEqual(hits,['goldstar']);p.star=0;Race.step(r);A.equal(p.held,null);A(!p.radiant)}
{const r=race(2),[p,a]=r.racers,hits=[];r.log=new Proxy({hit:(o,w)=>hits.push(w)},{get:(t,k)=>t[k]||(()=>{})});put(p,S0,0,50);put(a,S0+6,0,10);p.held='star';p.input.item=p.input.gas=true;go(r,60);A.deepEqual(hits,['star']);A.equal(p.held,null)}
// braking works with an active golden star between boosts
{const r=race(1),[p]=r.racers;put(p,S0,0,45);p.held='goldstar';p.input.item=true;Race.step(r);p.input.item=false;p.input.gas=true;go(r,40);p.input.brake=true;const v=p.v;go(r,30);A(p.v<v-10,'brake')}
console.log('unit6 ok');
