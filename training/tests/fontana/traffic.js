const load=require('./load.js');load(process.argv[2]);Track.use('fontana');
const E=[{character:0,vehicle:0,isPlayer:false,stats:{speed:1,accel:1,handling:1,weight:1}}];const race=Race.create(E,()=>0.4),F=race.traffic;let over=0,min=99,nosig=0,moves=0,pop=0,jump=0,off=0,sig=0;const last=F.map(()=>null),hist=F.map(()=>[]);
const o=F.map(()=>({}));
for(let t=0;t<200;t+=0.1){F.forEach((c,i)=>{Traffic.put(c,t,o[i]);const p=o[i],q=last[i];if(q&&p.x<9e4&&q.x<9e4){const m=Math.hypot(p.x-q.x,p.z-q.z);if(m>20)pop++,p.away=Math.min(...Track.pts.map(k=>Math.hypot(k.x-p.x,k.z-p.z))),(global.popAt||=[]).push(Math.round(p.away));else{const dx=p.x-q.x,dz=p.z-q.z,side=dx*Math.cos(q.h)-dz*Math.sin(q.h);const dh=Math.atan2(Math.sin(p.h-q.h),Math.cos(p.h-q.h));if(Math.abs(dh)>0.12)jump++;}}
 if(p.sign)sig++;last[i]={x:p.x,z:p.z,h:p.h}});
 for(let i=0;i<F.length;i++)for(let j=i+1;j<F.length;j++){const a=o[i],b=o[j];if(a.x>9e4||b.x>9e4)continue;const dx=b.x-a.x,dz=b.z-a.z,al=Math.abs(dx*Math.sin(a.h)+dz*Math.cos(a.h)),la=Math.abs(dx*Math.cos(a.h)-dz*Math.sin(a.h));if(la<(F[i].wide+F[j].wide)/2&&Math.abs(a.y-b.y)<4){const g=al-(F[i].long+F[j].long)/2;min=Math.min(min,g);if(g<0)over++}}}
console.log({count:F.length,over,gap:min.toFixed(1),pop,popAt:Math.min(...(global.popAt||[0])),jump,sig});
