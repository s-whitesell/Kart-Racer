// node boost.js <dir> <class> <level> <from> <races>: lap times, the last turn (s 3180 to the line) by line taken, spins there and on the freeway
const load=require('./load.js');load(process.argv[2]);const [,,,sp,lv,a,n]=process.argv.map(Number);Track.use('fontana');const secs={pit:[],inside:[],panels:[]},times=[];let hits=0,laps=0;const on=[];
for(let q=a;q<a+n;q++){let x=4321+q*977;const rand=()=>(x=(x*16807)%2147483647)/2147483647;const E=Array.from({length:9},(_,i)=>({character:i,vehicle:i,bike:i%3===1,isPlayer:false,stats:{speed:1,accel:1,handling:1,weight:1},level:lv}));
const race=Race.create(E,rand,{speed:sp,laps:3});race.running=true;const st=E.map(()=>null),was=E.map(()=>0);
while(race.racers.some(r=>r.finishTime==null)&&race.time<360){Race.step(race);race.racers.forEach((r,i)=>{if(r.finishTime!=null&&!st[i])return;
if(r.stun>0&&was[i]<=0&&r.s>1960&&r.s<2440&&race.traffic.some(c=>Math.hypot(c.x-r.x,c.z-r.z)<c.long/2+3.5))hits++;was[i]=r.stun;
if(r.s>3180&&!st[i])st[i]={t:race.time,out:0,n:0,pit:0,stun:0};const w=st[i];if(w){if(r.s>3230&&r.s<3430){w.n++;if(r.d<-.5)w.out++;if(r.d>21)w.pit++}if(r.stun>0)w.stun=1;if(r.s<500){if(!w.stun&&w.n>60)secs[w.pit>5?'pit':w.out/w.n>.5?'panels':'inside'].push(race.time-w.t);on.push(w.out/w.n);st[i]=null}}});race.fx.length=race.events.length=0;if(race.honks)race.honks.length=0}
times.push(...race.racers.map(r=>r.finishTime||999));laps+=27}
const m=l=>l.length?(l.reduce((a,b)=>a+b)/l.length).toFixed(2):'-';console.log(process.argv[2],'class',sp,'races of 3 laps: mean',m(times),'best',Math.min(...times).toFixed(1),'worst',Math.max(...times).toFixed(1),'| last turn, unhit:',Object.entries(secs).map(([k,l])=>k+' x'+l.length+' '+m(l)+'s').join(', '),'| traffic hits',hits,'in',laps,'laps');
