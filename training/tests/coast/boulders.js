/* node boulders.js: boulders in motion. 1 their path is smooth, never inside a vehicle; 2 karts driven past them at every speed, angle and place, alone: a spin exactly when the two touch */
process.argv[2]='coast';eval(require('fs').readFileSync(__dirname+'/check.js','utf8').split('globalThis.ids')[0]);Track.use('coast');
let s=7;const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647};Math.random=rnd;const one=[{character:0,vehicle:0,bike:false,level:.9,stats:{speed:1,accel:1,handling:1,weight:1}}];
{ const race=Race.create(one,rnd,{speed:1,laps:1}),B=race.traffic.filter(c=>c.round),V=race.traffic.filter(c=>!c.round);let jump=0,inside=0,near=0,low=9,seen=0;
 const last=B.map(()=>null),TALL={truck:4.4,bus:4.3,camper:4,ices:4.6,wagon:3};
 for(let k=0;k<60*600;k++){const t=k/60;V.forEach(v=>Traffic.put(v,t));B.forEach((b,i)=>{Traffic.put(b,t);const p=Track.at(b.s),up=b.y-p.y,on=b.speed>0&&up>-20;if(on&&last[i])jump=Math.max(jump,Math.abs(up-last[i][0]));last[i]=on?[up]:null;if(!on||Math.abs(b.d)>p.half)return;seen++;
  for(const v of V){const dx=b.x-v.x,dz=b.z-v.z,sn=Math.sin(v.h),cs=Math.cos(v.h),g=Math.hypot(Math.max(0,Math.abs(dx*sn+dz*cs)-v.long/2),Math.max(0,Math.abs(dx*cs-dz*sn)-v.wide/2));if(g<1.6){near++;low=Math.min(low,up)}}})}
 console.log('10 min of rolling: biggest step in height per tick',jump.toFixed(2),'m; ticks above a vehicle',near,'of',seen,'; lowest underside while over one',low.toFixed(2),'m'); }
{ const res={hit:0,touchNoHit:0,hitNoTouch:0,clear:0,under:0,deepAfter:0,stuck:0,maxTicks:0},gaps=[];
 for(let n=0;n<6000;n++){const bike=n%3===2,race=Race.create([{...one[0],bike}],rnd,{speed:1,laps:1});race.running=true;race.boxes=[];const r=race.racers[0],bs=race.traffic.filter(c=>c.round),b=bs[n%6];race.traffic=race.traffic.filter(c=>c.round);
  for(const q of bs)q.cars=[];                       // no jumping over traffic here: the boulder alone
  const half=Track.at(b.at).half,tc=((9+half+rnd()*0)/8.5);const dHit=-half+1.5+rnd()*(2*half-3),u=(dHit+half+9)/8.5,trip=(2*half+24)/8.5+3.4;let t0=((u-b.first)%trip+trip)%trip+trip;const v=8+rnd()*55,back=1.0,ang=(rnd()-.5)*1.2;
  const sB=b.at+5*Math.sin(b.first*3)*Math.min(1,u*8.5/(2*half+24)),off=0,side=(rnd()-.5)*14;race.time=t0-back;const c=Track.at(sB),tx=c.x+Math.cos(c.h)*(dHit+side)+Math.sin(c.h)*off,tz=c.z-Math.sin(c.h)*(dHit+side)+Math.cos(c.h)*off;
  const h=c.h+ang;r.h=r.ph=r.vh=h;r.v=v;r.x=r.px=tx-Math.sin(h)*v*back;r.z=r.pz=tz-Math.cos(h)*v*back;const q=Track.project(r.x,r.z);if(Math.abs(q.d)>half-1.5)continue;Object.assign(r,{idx:q.i,s:q.s,d:q.d,y:q.y,py:q.y});r.progress=q.s;r.input={steer:0,gas:true,brake:false,drift:false};r.auto=false;r.isPlayer=true;Traffic.move(race.traffic,race.time);
  let hit=false,least=9,ticks=0;const [w,l]=bike?Race.K.BODY_BIKE:Race.K.BODY_KART;for(let k=0;k<100;k++){r.v=hit?r.v:v;Race.step(race);race.events.length=race.fx.length=0;
   let g=9;for(const o of bs){const up=o.y-r.y;if(up>1.5||up<-3.2)continue;const dx=o.x-r.x,dz=o.z-r.z,m=Math.max(-l,Math.min(l,dx*Math.sin(r.h)+dz*Math.cos(r.h)));g=Math.min(g,Math.hypot(dx-Math.sin(r.h)*m,dz-Math.cos(r.h)*m)-w-1.6)}
   if(!hit)least=Math.min(least,g);if(hit&&g<-.3)ticks++;if(r.spin>0&&!hit){hit=true}}
  res.maxTicks=Math.max(res.maxTicks,ticks);if(ticks>4){res.long=(res.long||0)+1;if(res.long<4)console.log('long',ticks,'v',v|0,'d',r.d.toFixed(1),'boulder d',dHit.toFixed(1))}if(!hit&&least<-.01)console.log('missed',least.toFixed(2),'v',v|0,'dHit',dHit.toFixed(1),'side',side.toFixed(1),'safe',r.safe);if(hit){res.hit++;if(least>.6)res.hitNoTouch++}else if(least<-.01)res.touchNoHit++;else res.clear++;}
 console.log('karts driven past:',JSON.stringify(res)); }
