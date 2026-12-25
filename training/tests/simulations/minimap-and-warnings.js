const fs=require('fs'),vm=require('vm'),A=require('assert');const S=(__dirname+'/../../../js/');for(const f of ['track','coast-track','redwood-track','tokyo-plan','iceland-track','bayou-track','canyon-track','keys-track','columbia-track','fontana-track','elements','ways','highway','traffic','race','planner','skill','tactics','coach','driver','alert','pins'])vm.runInThisContext(fs.readFileSync(S+f+'.js','utf8'),{filename:f});
const st={speed:1,accel:1,handling:1,weight:1};
const mk=(n,seed=7)=>{const r=Race.create(Array.from({length:n},(_,i)=>({character:i,vehicle:0,stats:st,isPlayer:i===4||n===2&&i===0,level:.6})),(s=>()=>(s=s*16807%2147483647)/2147483647)(seed));r.running=true;return r};
for(const id of ['coast','sunway']){Track.use(id);
 const xs=Track.pts.map(p=>p.x),zs=Track.pts.map(p=>p.z),W=300,H=W/1.15,sc=Math.min((W-44)/(Math.max(...xs)-Math.min(...xs)),(H-44)/(Math.max(...zs)-Math.min(...zs))),fit=p=>[-p.x*sc,-p.z*sc];
 // threats: every spin of the player by a shot from behind: was it warned about, how long before? And how many warnings came to nothing
 let hits=0,warned=0,lead=[],warnings=0,hitw=0,beepS=0,T=0;
 let worstOverlap=0,frames=0,moved=0,maxStep=0,wrong=0;
 for(let seed=1;seed<=8;seed++){const r=mk(9,seed),me=r.racers[4];me.auto=true;const seen=new Set(),log=new Map();let prev=null;
  while(r.time<200){const before=me.spin,shots=r.items.filter(i=>i.kind!=='banana'&&i.owner!==me.id).map(i=>[i.id,i,Track.mod(i.kind==='lob'?i.from.s-me.s:i.s-me.s,Track.L)>Track.L/2]);
   if(Race.step(r))break;T+=1/60;
   const q=Alert.threats(r,me,seen);seen.clear();for(const t of q){seen.add(t.id);if(!log.has(t.id)){log.set(t.id,r.time);warnings++}}if(q.length)beepS+=1/60;
   if(me.spin>before+.5){const gone=shots.filter(([i,o])=>!r.items.includes(o)&&Math.hypot(o.x-me.x,o.z-me.z)<10);for(const [i,o,beh] of gone)if(beh){hits++;if(log.has(i)){warned++;lead.push(r.time-log.get(i))}}}
   {const row=Pins.layout(r.racers,fit,sc,x=>x.isPlayer?16.1:12.9,1/60);frames++;let o=0;for(let i=0;i<9;i++)for(let j=i+1;j<9;j++){const a=row[i],b=row[j],d=Math.hypot(a.x-b.x,a.y-b.y);o=Math.max(o,1-d/(a.size+b.size))}if(r.time>3){for(const t of [.15,.25,.4])if(o>t)(globalThis.O??={})[id+t]=(O[id+t]||0)+1;const st=row.map(q=>q.r.id).join();if(globalThis.PR&&PR!==st)globalThis.SW=(globalThis.SW||0)+1;globalThis.PR=st}
    if(row.some(q=>!isFinite(q.x)))throw 'nan';const st=Race.standings(r).map(x=>x.id).join();if(r.time>5&&row.map(q=>q.r.id).join()!==st)wrong++;
    if(prev)for(const q of row){const p=prev.get(q.r.id);if(p&&Math.hypot(q.x-p[0],q.y-p[1])>20&&(globalThis.Z=(globalThis.Z||0)+1)<4){const m=q.r;console.log('JUMP',id,r.time.toFixed(2),m.id,m.s,'u',q.u,q.to,'xy',q.x,q.y,'fit',fit(m),'L',Track.L)}if(p)maxStep=Math.max(maxStep,Math.hypot(q.x-p[0],q.y-p[1]))}prev=new Map(row.map(q=>[q.r.id,[q.x,q.y]]))}}}
 lead.sort((a,b)=>a-b);console.log(id,{hits,warned,leadMedian:lead[lead.length>>1],leadMin:lead[0],warnings,perRace:warnings/8,warnedSecondsPerRace:beepS/8,frames,overlapFrames:worstOverlap,notInPlaceOrder:wrong,maxStepPx:maxStep.toFixed(1)});}

console.log(O,'order changes',SW)