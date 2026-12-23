// real UI, real keyboard
(async()=>{const {p,errors,close}=await require('./lib')({viewport:{width:640,height:540}});p.setDefaultTimeout(120000);
const shot=n=>p.screenshot({path:`./${n}.png`,timeout:90000});const log=(...a)=>console.log(...a);
await p.waitForFunction(()=>globalThis.Sunway?.screen==='menu');log('menu buttons visible',await p.$$eval('button',b=>b.filter(x=>x.offsetParent).map(x=>x.textContent)));
const pick=async(ch,ve)=>{await p.waitForFunction(()=>Sunway.screen==='mode');await p.click('#modes button:nth-child(4)');await p.waitForFunction(()=>Sunway.screen==='character');log('chars',await p.$$eval('#chartiles button',b=>b.map(x=>x.textContent)));await p.click(`#chartiles button:nth-child(${ch})`);await p.click('#charok');log('veh',await p.$$eval('#vehtiles button',b=>b.map(x=>x.textContent)));await p.click(`#vehtiles button:nth-child(${ve})`)};
const info=()=>p.evaluate(()=>({st:Sunway.screen,run:Sunway.race.running,t:Sunway.race.time,n:Sunway.race.racers.length,uniq:new Set(Sunway.race.racers.map(r=>r.character)).size,laps:Sunway.race.racers.map(r=>r.laps),prog:Math.round(Sunway.race.player?.progress),pc:Sunway.race.player?.character,pv:Sunway.race.player?.vehicle,lapTxt:lap.textContent,place:place.innerText,order:[...order.children].map(l=>l.innerText.replace(/\n/g,' ')),banner:banner.textContent}));
await p.click('#start');await pick(4,5);await p.focus('#vehok');await p.keyboard.press('Enter');await p.waitForFunction(()=>Sunway.screen==='race');
// spam Space/Enter during countdown
for(const k of['Space','Enter','Space','Enter'])await p.keyboard.press(k);log('start',JSON.stringify(await info()));await shot('1start');
await p.evaluate(()=>{const T=Track,L=T.L;let own=null,ref=null;globalThis.PT={snap(){const r=Sunway.race;if(ref!==r){ref=r;own=r.racers.map(x=>({l:0,s:x.s,t:null}))}
 r.racers.forEach((x,i)=>{const w=own[i],d=x.s-w.s;if(d<-L/2){w.l++;if(w.l===3)w.t=r.time}else if(d>L/2)w.l--;w.s=x.s});
 // grid is behind the line so crossing 1 = race start, crossing 4 = finished
 const rank=own.map((w,i)=>({i,l:w.l,p:(w.l-1)*L+w.s,done:w.l>=3,t:w.t})).sort((a,b)=>a.done&&b.done?a.t-b.t:a.done?-1:b.done?1:b.p-a.p);
 return {rank,place:rank.findIndex(x=>r.racers[x.i].isPlayer)+1,laps:own.map(w=>w.l)}}};
 (function f(){if(Sunway.race.player){const o=PT.last=PT.snap();if(Sunway.screen==='race'){const pr=(PT.hist??=[]);pr.push([Sunway.race.time,o.place,+placenum.textContent,o.laps.join(''),lap.textContent])}}requestAnimationFrame(f)})()});
const held=new Set;const set=async(k,on)=>{if(on&&!held.has(k)){held.add(k);await p.keyboard.down(k)}else if(!on&&held.has(k)){held.delete(k);await p.keyboard.up(k)}};
const done={};let lastLog=-99,lastS;
async function drive(until){while(true){const s=await p.evaluate(()=>{const r=Sunway.race,q=r.player,T=Track;if(Sunway.screen!=='race')return{scr:Sunway.screen};let lane=T.at(q.s+20).k*280;for(const g of T.pads)if(T.mod(g.s-q.s,T.L)<70)lane=g.d;const a=T.point(q.s+13+q.v*.42,lane);return{e:T.wrapAngle(Math.atan2(a.x-q.x,a.z-q.z)-q.h),k:T.at(q.s+15+q.v*.2).k,v:q.v,t:r.time,run:r.running,laps:q.laps,drift:q.drift,ch:q.charge,boost:q.boost,prog:q.progress,mine:PT.last.place,hud:+placenum.textContent,lap:lap.textContent,all:PT.last.laps.join(' '),li:[...order.children].findIndex(l=>l.className=='me')+1}});
 if(s.scr)return s.scr;await set('ArrowUp',true);await set('ArrowLeft',s.e>.05);await set('ArrowRight',s.e<-.05);await set('Space',s.drift?Math.abs(s.k)>.011:s.v>25&&Math.abs(s.k)>.018&&Math.sign(s.k)==Math.sign(s.e)&&Math.abs(s.e)>.05);
 if(s.t-lastLog>8||s.prog>Track3-25&&s.t-lastLog>.3){lastLog=s.t;log(`t=${s.t.toFixed(1)} own=${s.mine} hud=${s.hud} list=${s.li} "${s.lap}" crossings ${s.all} prog ${s.prog.toFixed(0)}`)}
 if(s.drift&&s.ch>.95&&!done.d){done.d=1;await shot('2drift')}if(s.boost>.5&&!s.drift&&!done.b){done.b=1;await shot('3boost')}if(s.laps==1&&!done.l){done.l=1;await shot('4lap3')}
 if(until&&until(s))return}}
const Track3=await p.evaluate(()=>Track.L*2);
await p.waitForFunction(()=>Sunway.race.running);
log('ended ->',await drive());
const fin=()=>p.evaluate(()=>({t:Sunway.race.time,scr:Sunway.screen,board:[...board.children].map(l=>l.innerText.replace(/\s+/g,' ')),head:resulthead.textContent,own:PT.snap().rank.map((x,i)=>[i+1,Characters.list[Sunway.race.racers[x.i].character].name,x.done?x.t.toFixed(2):Math.ceil(Track.L*2-x.p)+'m']),focus:document.activeElement.id,state:JSON.stringify(Sunway.race.racers.map(r=>[r.x,r.progress,r.laps]))}));
const a=await fin();log(JSON.stringify({...a,state:0},null,0));await p.waitForTimeout(4000);const b=await fin();log('frozen',a.t===b.t,'board same',a.board+''===b.board+'','state same',a.state===b.state);await shot('5board');
log('hist',await p.evaluate(()=>{const h=PT.hist;const bad=h.filter(x=>x[1]!==x[2]);return{frames:h.length,mismatch:bad.length,sample:bad.slice(0,4),places:[...new Set(h.map(x=>x[2]))].join()}}));
for(const k of[...held])await set(k,false);
await p.click('#again');await p.waitForTimeout(500);log('again',JSON.stringify(await info()));await p.waitForFunction(()=>Sunway.race.running);await drive(s=>s.t>6);log('again+6s',JSON.stringify(await info()));
await p.keyboard.press('Escape');await p.click('#quit');log('menu',await p.evaluate(()=>Sunway.screen+' '+Sunway.race.racers.length));
for(const k of[...held])await set(k,false);
await p.click('#start');await pick(9,2);await p.click('#vehok');await p.waitForTimeout(300);log('new',JSON.stringify(await info()));await p.waitForFunction(()=>Sunway.race.running);await drive(s=>s.t>4);log('new+4',JSON.stringify(await info()));
log('errors',errors);await close()})().catch(e=>{console.log('FAIL',e);process.exit(1)})
