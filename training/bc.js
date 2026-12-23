// DAgger: the network drives, the hand-written searcher says what it would have done, repeat. arg: seed out
const C=require('./common.js'),hand=require('./hand.js'),fs=require('fs');const I=Driver.INPUTS,H=Driver.HIDDEN,O=Driver.OUT,D=Driver.SIZE;
const seed=+process.argv[2]||1,out=process.argv[3]||'bc',secs=+process.argv[4]||75;const rd=C.rng(seed);const gauss=()=>Math.sqrt(-2*Math.log(rd()+1e-12))*Math.cos(6.283*rd());
const init=process.argv[5];let w=new Float32Array(D);{let k=0;for(let h=0;h<H;h++){for(let i=0;i<=I;i++)w[k++]=gauss()*.25}for(let i=0;i<O*(H+1);i++)w[k++]=gauss()*.1}
if(init)w=Float32Array.from(JSON.parse(fs.readFileSync(init)));const X=[],Y=[];const m=new Float32Array(D),v=new Float32Array(D);let step=0;
const old=Driver.think;let beta=1;
Driver.think=(race,r)=>{if(r.mute)return old(race,r); // teacher plans on the live state; whoever is in charge drives
 const save={...r.input};hand.think(race,r);const t={...r.input};
 if(r.ai.tick%3===0){X.push(Float32Array.from(Driver.observe(race,r)));Y.push([t.steer,t.drift?1:0])}
 if(r.useTeacher){r.ai.tick++;return}Object.assign(r.input,save);old(race,r)};
function drive(veh,seconds,roll){const race=Race.create([{character:0,vehicle:veh,stats:C.STATS[veh],mind:w}],Math.random,{items:false});race.running=true;const r=race.racers[0];if(roll){const s=rd()*Track.L,d=(rd()*2-1)*11,p=Track.point(s,d);Object.assign(r,{x:p.x,z:p.z,h:p.h+(rd()-.5)*.5,v:35+rd()*25,idx:p.i,s,d,progress:s});r.vh=r.h}
 for(let i=0;i<seconds*60;i++){if(i%90===0)r.useTeacher=rd()<beta;Race.step(race)}}
function pack(seconds){const race=Race.create(Array.from({length:9},(_,i)=>{const v=rd()*6|0;return{character:i,vehicle:v,stats:C.STATS[v],mind:w}}),rd);race.running=true;const base=rd()*Track.L+200,start=rd()<.25;
 race.racers.forEach((r,i)=>{r.mute=i%3!==0;if(start)return;const pr=base-i*(3+rd()*3),s=pr%Track.L,p=Track.point(s,(i%3-1)*6+rd()*2),q=Track.project(p.x,p.z);Object.assign(r,{x:p.x,z:p.z,h:p.h,vh:p.h,v:42+rd()*14,idx:q.i,s:q.s,d:q.d,progress:Math.floor(pr/Track.L)*Track.L+q.s})});
 if(!start){race.time=5;for(let k=0;k<8;k++){const p=Track.point(base+rd()*seconds*55,(rd()*2-1)*11),q=Track.project(p.x,p.z);race.items.push({id:9000+k,kind:'banana',x:p.x,z:p.z,y:p.y,h:0,vx:0,vz:0,air:0,age:9,owner:-1,life:Infinity,fly:0,idx:q.i,s:q.s,d:q.d,ox:p.x,oz:p.z,hush:0})}}
 for(let i=0;i<seconds*60;i++){if(i%90===0)race.racers.forEach(r=>r.useTeacher=rd()<beta);Race.step(race)}}
function train(iters,lr){const B=128,g=new Float32Array(D),hh=new Float32Array(H);let loss=0;for(let it=0;it<iters;it++){g.fill(0);for(let b=0;b<B;b++){const j=rd()*X.length|0,x=X[j],y=Y[j];let k=0;for(let h=0;h<H;h++){let s=w[k++];for(let i=0;i<I;i++)s+=w[k++]*x[i];hh[h]=Math.tanh(s)}
  const oo=[0,0];for(let o=0;o<2;o++){let s=w[k++];for(let h=0;h<H;h++)s+=w[k++]*hh[h];oo[o]=s}
  const p=1/(1+Math.exp(-oo[1]*2)),e=[(oo[0]-y[0])*2*(Math.abs(oo[0])>1&&oo[0]*y[0]>0&&Math.abs(y[0])===1?0:1),(p-y[1])*1.2];loss+=(oo[0]-y[0])**2+Math.abs(p-y[1]);
  const base=H*(I+1);for(let o=0;o<2;o++){g[base+o*(H+1)]+=e[o];for(let h=0;h<H;h++)g[base+o*(H+1)+1+h]+=e[o]*hh[h]}
  for(let h=0;h<H;h++){const d=(e[0]*w[base+1+h]+e[1]*w[base+H+2+h])*(1-hh[h]*hh[h]);const q=h*(I+1);g[q]+=d;for(let i=0;i<I;i++)g[q+1+i]+=d*x[i]}}
  step++;const a=lr*Math.sqrt(1-.999**step)/(1-.9**step);for(let i=0;i<D;i++){const q=g[i]/B;m[i]=.9*m[i]+.1*q;v[i]=.999*v[i]+.001*q*q;w[i]-=a*m[i]/(Math.sqrt(v[i])+1e-7)}}return loss/iters/B}
const t0=Date.now();let n=0,best=1e9;if(!init)w[D-(H+1)]=-2;
while((Date.now()-t0)/1000<secs){if(init){beta=.25;drive(n%6,8,true);pack(9);pack(9)}else{beta=Math.max(0,1-n*.34);for(let k=0;k<6;k++)drive(k,n?9:20,n%3!==2)}const L=train(init?(n<4?150*(n+1):700):n?900:2500,init?.0008:n<8?.003:.0012);n++;
 const th=Driver.think;Driver.think=old;const ts=[0,2,3,5].map(k=>C.trial(w,k).t);Driver.think=th;const mean=ts.reduce((a,b)=>a+b)/4;console.log(n,X.length,'loss',L.toFixed(3),ts.map(t=>t.toFixed(1)).join(' '),((Date.now()-t0)/1000).toFixed(0)+'s');fs.writeFileSync(out+'.last.json',JSON.stringify([...w].map(x=>+x.toFixed(4))));if(mean<best){best=mean;fs.writeFileSync(out+'.json',JSON.stringify([...w].map(x=>+x.toFixed(4))))}}
console.log('best',best)
