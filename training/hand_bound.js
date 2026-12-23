const C=require('./common.js');const{pts,N,L}=Track,D=13.7;
// shortest closed path: coordinate descent on lateral offsets, coarse to fine
const d=new Float64Array(N);const P=(i,e)=>{const p=pts[i];return[p.x+Math.cos(p.h)*e,p.z-Math.sin(p.h)*e]};
for(const st of[32,16,8,4,2,1])for(let it=0;it<3000;it++){const id=[];for(let i=0;i<N;i+=st)id.push(i);let m=0;id.forEach((i,q)=>{const a=id[(q-1+id.length)%id.length],b=id[(q+1)%id.length],A=P(a,d[a]),B=P(b,d[b]),p=pts[i],nx=Math.cos(p.h),nz=-Math.sin(p.h),ux=B[0]-A[0],uz=B[1]-A[1];
const den=nx*uz-nz*ux;let e=((A[0]-p.x)*uz-(A[1]-p.z)*ux)/den;e=Math.max(-D,Math.min(D,e));m=Math.max(m,Math.abs(e-d[i]));d[i]=e});
if(st>1&&(m<1e-4||it===2999)){id.forEach((i,q)=>{const b=id[(q+1)%id.length],w=(b-i+N)%N;for(let k=1;k<w;k++)d[(i+k)%N]=d[i]+(d[b]-d[i])*k/w});break}if(m<1e-6)break}
let len=0;for(let i=0;i<N;i++){const A=P(i,d[i]),B=P((i+1)%N,d[(i+1)%N]);len+=Math.hypot(A[0]-B[0],A[1]-B[1])}
console.log('L',L.toFixed(1),'short lap',len.toFixed(1));
C.STATS.forEach((s,v)=>{const top=45*s.speed,bt=top*1.32;let x=0,t=0,vv=0,ch=0;while(vv<bt){const b=ch>.9;vv=Math.min(b?bt:top,vv+(b?60:25*s.accel*(1.12-vv/top))/60);if(vv>20&&!b)ch+=1.25/60;x+=vv/60;t+=1/60}const loss=t-x/bt;
console.log(v,'v',bt.toFixed(1),'launch loss',loss.toFixed(2),'bound slot0(9m)',((3*len+9)/bt+loss).toFixed(2),'bound 26m',((3*len+26)/bt+loss).toFixed(2))})
