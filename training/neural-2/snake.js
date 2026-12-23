// how fast is drifting left and right down a straight, by hand? steer s, release at charge c
for(const s of [.5,.7,1])for(const c of [.92,1.92])for(const pre of [0,.1,.2,.3]){let x=0,z=0,h=0,vh=0,v=45,st=0,bo=0,dr=0,ch=0,side=1,wait=0,mx=0;const DT=1/60,T=40;let h0=-(.95+.62*s)*.8*c/2;h=vh=h0;let b=0;
for(let t=0;t<T;t+=DT){let want=side*s,dd=true;if(dr&&ch>c){dd=false;side=-side;wait=pre}if(wait>0){wait-=DT;dd=false}want=side*s;st+=Math.max(-7*DT,Math.min(7*DT,want-st));let top=45;if(bo>0){bo-=DT;top*=1.32;b++}if(v>top)v=Math.max(top,v-16*DT);else v=Math.min(top,v+(bo>0?60:25*(1.12-v/top))*DT);
if(!dr&&dd&&Math.abs(st)>.25&&Math.sign(st)===side){dr=Math.sign(st);ch=0}if(dr){ch+=DT*(st*dr>=.49?1:.4);if(!dd){if(ch>.9)bo=Math.max(bo,ch>1.9?1.25:.65);dr=0;ch=0}}
const ease=1-.22*Math.min(1,v/60);h+=(dr?dr*(.95+.62*st*dr):st*1.36)*ease*DT;let e=h-vh;vh+=e*(dr?5:11)*DT;x+=Math.sin(vh)*v*DT;z+=Math.cos(vh)*v*DT;mx=Math.max(mx,Math.abs(vh))}
console.log('steer',s,'charge',c,'gap',pre,'path speed',(z/T).toFixed(1),'sideways',(x/T).toFixed(1),'boost',(b*DT/T*100).toFixed(0)+'%','max angle',mx.toFixed(2),'resultant',(Math.hypot(x,z)/T).toFixed(1))}
