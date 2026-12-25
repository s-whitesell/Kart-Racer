const fs=require('fs'),vm=require('vm'),A=require('assert');const S=(__dirname+'/../../../js/');for(const f of ['track','coast-track','redwood-track','tokyo-plan','iceland-track','bayou-track','canyon-track','keys-track','columbia-track','fontana-track','elements','ways','highway','traffic','race','planner','skill','tactics','coach','driver'])vm.runInThisContext(fs.readFileSync(S+f+'.js','utf8'),{filename:f});
const K=Race.K,st={speed:1,accel:1,handling:1,weight:1};Track.use('coast');const mk=n=>{const r=Race.create(Array.from({length:n},(_,i)=>({character:i,vehicle:0,stats:st,isPlayer:i===0,level:.4})),()=>.4,{items:false});r.running=true;r.racers.forEach(x=>{if(x.id)x.auto=true});return r};
Driver.think=()=>{};Tactics.useItem=()=>{};
const put=(r,s,d,v=0)=>{const p=Track.point(s,d),j=Track.project(p.x,p.z);Object.assign(r,{x:p.x,z:p.z,px:p.x,pz:p.z,y:j.y,h:p.h,vh:p.h,v,idx:j.i,s:j.s,d:j.d,progress:s})};
const press=(r,back)=>{const a=r.racers[0];a.input.item=true;a.input.back=!!back;Race.step(r);a.input.item=false};
// a rocket flies straight, so take whoever is on the straightest stretch
const bend=s=>Math.max(...[-30,-20,-10,0,10,20].map(q=>Math.abs(Track.pts[Track.at(s+q).i].k)));
const car=r=>r.traffic.filter(c=>c.toss<=0&&!c.round&&Math.abs(c.d)<14).sort((a,b)=>bend(a.s)-bend(b.s))[0];
// blue
{const r=mk(1),a=r.racers[0],c=car(r);put(a,c.s-30,c.d);a.held='rocket';press(r);for(let i=0;i<60&&!c.toss;i++)Race.step(r);A(c.toss>0&&c.wreck);A.equal(r.items.length,0);console.log('blue wrecks',c.kind,r.fx.map(f=>f.type).join());
 put(a,c.s-60,0);for(let i=0;i<60*8;i++){put(a,c.s-60,0);Race.step(r)}A(c.toss>0,'waits while someone near');put(a,c.s-600,0);for(let i=0;i<5;i++)Race.step(r);A.equal(c.toss,0);A(!c.wreck)}
// red, front and back
for(const back of [0,1]){const r=mk(1),a=r.racers[0],c=car(r);put(a,back?c.s+16.5:c.s-88,c.d);a.held='lob';press(r,back);const it=r.items[0];if(!back){const w=Traffic.put(c,r.time+it.fly,{});it.to={...it.to,x:w.x,z:w.z}}for(let i=0;i<90;i++)Race.step(r);console.log('red',back?'back':'fwd','wreck',c.wreck,'landed vs car',Math.hypot(it.to.x-c.x,it.to.z-c.z).toFixed(1),'fires',r.fires.length)}
// edge of kart + lingering
Track.use('sunway');{for(const [off,want] of [[8.7,1],[9.1,0]]){const r=mk(2),[a,b]=r.racers;put(a,1630-1688,0);put(a,1540,0);put(b,1540+88+off,0);const to=Race.aim(a,false);put(b,to.s+off,to.d);a.held='lob';press(r);for(let i=0;i<70;i++)Race.step(r);A.equal(b.spin+b.safe>0,!!want,'off '+off)}
 for(const [delay,want] of [[.2,1],[.4,1],[1.1,1],[1.4,0]]){const r=mk(2),[a,b]=r.racers;put(a,1540,0);put(b,1300,0);const to=Race.aim(a,false);a.held='lob';press(r);while(!r.fires.length)Race.step(r);for(let i=0;i<delay*60;i++)Race.step(r);put(b,to.s,to.d);Race.step(r);A.equal(b.spin>0,!!want,'delay '+delay)}
 // near rail, tail towards it
 for(const d of [-13,0,13])for(const t of [-.8,0,.8]){const r=mk(1),a=r.racers[0];put(a,1540,d,30);a.h=a.vh=Track.wrapAngle(a.h+t);const to=Race.aim(a,true);A(1540-to.s>7,'back '+(1540-to.s))}
 // W+S with item does not brake; without does
 {const r=mk(1),a=r.racers[0];put(a,100,0,45);Object.assign(a.input,{gas:true,brake:true});a.held='banana';for(let i=0;i<60;i++)Race.step(r);A(a.v>44);a.input.item=true;Race.step(r);a.input.item=false;for(let i=0;i<20;i++)Race.step(r);A(a.v>44&&!a.held);a.input.brake=false;Race.step(r);a.input.brake=true;for(let i=0;i<20;i++)Race.step(r);A(a.v<35)}}
console.log('ok')
