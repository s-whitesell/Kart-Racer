// OpenAI-style evolution strategy, antithetic, rank-shaped, Adam; worker threads
const {Worker,isMainThread,parentPort,workerData}=require('worker_threads');const fs=require('fs');const C=require('./common.js');const D=Driver.SIZE;
const noise=(seed)=>{const r=C.rng(seed),a=new Float32Array(D);for(let i=0;i<D;i+=2){const u=Math.sqrt(-2*Math.log(r()+1e-12)),v=6.28318530718*r();a[i]=u*Math.cos(v);if(i+1<D)a[i+1]=u*Math.sin(v)}return a};
const evalSolo=(w,ep)=>{let f=0;for(const e of ep)f+=C.solo(w,e);return f/ep.length};
// race: learner in several seats against frozen pool minds
function evalRace(w,ep,pool){let f=0;for(const e of ep){const rd=C.rng(e.seed);const seats=[e.seat,(e.seat+3)%9,(e.seat+7)%9];
 const ent=Array.from({length:9},(_,i)=>({character:i,vehicle:Math.floor(rd()*6),mind:seats.includes(i)?w:pool[Math.floor(rd()*pool.length)]}));ent.forEach(x=>x.stats=C.STATS[x.vehicle]);
 const race=Race.create(ent,rd);race.running=true;
 if(e.rolling){const base=rd()*Track.L+200;race.racers.forEach((r,i)=>{const pr=base-i*(3+rd()*3),s=pr%Track.L,p=Track.point(s,(i%3-1)*6+rd()*2),q=Track.project(p.x,p.z);Object.assign(r,{x:p.x,z:p.z,h:p.h,vh:p.h,v:42+rd()*14,idx:q.i,s:q.s,d:q.d,progress:Math.floor(pr/Track.L)*Track.L+q.s});if(rd()<.4)r.held=rd()<.5?'banana':'rocket'});race.time=5;
  for(let k=0;k<6;k++){const p=Track.point(rd()*Track.L,(rd()*2-1)*11),q=Track.project(p.x,p.z);race.items.push({id:9000+k,kind:'banana',x:p.x,z:p.z,y:p.y,h:0,vx:0,vz:0,air:0,age:9,owner:-1,life:Infinity,fly:0,idx:q.i,s:q.s,d:q.d,ox:p.x,oz:p.z,hush:0})}}
 const mine=seats.map(i=>race.racers[i]),p0=mine.map(r=>r.progress),ls=[0,0,0],ws=[0,0,0],wt=[0,0,0];let rail=0,wig=0,spins=0,stuns=0;const T=e.seconds*60;
 for(let i=0;i<T;i++){Race.step(race);for(let k=0;k<3;k++){const m=mine[k];if(Math.abs(m.d)>13.65)rail++;wig+=Math.abs(m.input.steer-ls[k]);ls[k]=m.input.steer;const a=m.spin>0,b=m.stun>0;if(a&&!ws[k])spins++;if(b&&!wt[k])stuns++;ws[k]=a;wt[k]=b}}
 let g=0;mine.forEach((m,k)=>{g+=(m.progress-p0[k])/e.seconds;for(const o of race.racers)if(!mine.includes(o))g+=.25*Math.tanh((m.progress-o.progress)/20)});
 f+=(g-C.RAIL*rail/T-C.WIG*wig/(e.seconds*20)-.3*spins-.12*stuns)/3}
 return f/ep.length}
if(!isMainThread){let pool=[];parentPort.on('message',m=>{if(m.pool){pool=m.pool;return}const {theta,sigma,seeds,eps,mode}=m;C.solo.bonus=m.bonus||0;const fn=mode==='race'?w=>evalRace(w,eps,pool):w=>evalSolo(w,eps);const w=new Float32Array(D);parentPort.postMessage(seeds.map(s=>{const e=noise(s);for(let i=0;i<D;i++)w[i]=theta[i]+sigma*e[i];const a=fn(w);for(let i=0;i<D;i++)w[i]=theta[i]-sigma*e[i];return[s,a,fn(w)]}))})}
else{module.exports={noise,evalRace};if(require.main===module)main()}
function grow(w){const H=Driver.HIDDEN,I=Driver.INPUTS,O=Driver.OUT;const old=(w.length-H*O-O)/H-1;if(old===I)return Float32Array.from(w);const t=new Float32Array(D);for(let h=0;h<H;h++)for(let i=0;i<=old;i++)t[h*(I+1)+i]=w[h*(old+1)+i];for(let i=0;i<H*O+O;i++)t[H*(I+1)+i]=w[H*(old+1)+i];return t}
async function main(){const a=Object.fromEntries(process.argv.slice(2).map(x=>x.split('=')));const mode=a.mode||'solo',half=+a.half||64,workers=+a.workers||4,out=a.out,minutes=+a.min||5,sigma0=+a.sigma||.05,lr0=+a.lr||.02,seedBase=+a.seed||1;
 let theta=new Float32Array(D);if(a.init)theta=grow(JSON.parse(fs.readFileSync(a.init)));else{const n=noise(seedBase);for(let i=0;i<D;i++)theta[i]=n[i]*.15}
 const m=new Float32Array(D),v=new Float32Array(D);const ws=Array.from({length:workers},()=>new Worker(__filename));ws.forEach(w=>w.setMaxListeners(0));
 if(mode==='race'){const pool=(a.pool||a.init).split(',').map(f=>Float32Array.from(JSON.parse(fs.readFileSync(f))));ws.forEach(w=>w.postMessage({pool}))}
 const t0=Date.now();let g=0,best=1e9;const rd=C.rng(seedBase*7919);const log=s=>{fs.appendFileSync(out+'.log',s+'\n')};
 while((Date.now()-t0)/60000<minutes){g++;const frac=(Date.now()-t0)/60000/minutes,lr=lr0*(1-.8*frac),sigma=sigma0*(1-.5*frac);
  const secs=+a.secs||(g<60?12:g<200?25:45);const eps=mode==='race'?Array.from({length:+a.eps||2},(_,i)=>({seed:rd()*1e9|0,seat:rd()*9|0,seconds:secs,rolling:rd()<.6})):[0,1,2].map(i=>({veh:a.veh?+a.veh:(g*3+i*2+(rd()*2|0))%6,seconds:secs,rolling:i<2||g<60,seed:rd()*1e9|0}));
  const seeds=Array.from({length:half},()=>rd()*2e9|0);const res=(await Promise.all(ws.map((w,k)=>new Promise(r=>{w.once('message',r);w.postMessage({theta,sigma,seeds:seeds.filter((_,i)=>i%workers===k),eps,mode,bonus:(+a.bonus||0)*Math.max(0,1-frac*1.4)})})))).flat();
  const all=res.flatMap((r,i)=>[[r[1],i,1],[r[2],i,-1]]).sort((x,y)=>x[0]-y[0]);const wgt=new Float32Array(res.length);all.forEach((x,k)=>wgt[x[1]]+=x[2]*(k/(all.length-1)-.5));
  const grad=new Float32Array(D);res.forEach((r,i)=>{const e=noise(r[0]),c=wgt[i];for(let j=0;j<D;j++)grad[j]+=c*e[j]});
  for(let j=0;j<D;j++){const gr=grad[j]/half-.0005*theta[j];m[j]=.9*m[j]+.1*gr;v[j]=.99*v[j]+.01*gr*gr;theta[j]+=lr*(m[j]/(1-.9**g))/(Math.sqrt(v[j]/(1-.99**g))+1e-6)}
  if(g%(+a.every||20)===0){let line=`g${g} ${((Date.now()-t0)/60000).toFixed(1)}m fit ${(all[all.length>>1][0]).toFixed(2)}/${all[all.length-1][0].toFixed(2)}`;const ts=(a.veh?[+a.veh]:[0,1,2,3,4,5]).map(k=>C.trial(theta,k).t);let mean=ts.reduce((x,y)=>x+y)/ts.length;line+=' trials '+ts.map(t=>t.toFixed(1)).join(' ')+' mean '+mean.toFixed(2);const save=f=>fs.writeFileSync(f,JSON.stringify([...theta].map(x=>+x.toFixed(4))));if(mode==='race'){const pool=[a.init,...(a.pool||'').split(',').filter(Boolean)].map(f=>grow(JSON.parse(fs.readFileSync(f))));const hold=Array.from({length:6},(_,i)=>({seed:777+i*13,seat:i*2%9,seconds:45,rolling:i%2===1}));mean=-evalRace(theta,hold,pool);line=line+' holdout '+(-mean).toFixed(2)}
 if(mean<best){best=mean;save(out+'.best.json')}save(out+'.json');log(line)}}
 log('done gens '+g+' best '+best);process.exit(0)}
