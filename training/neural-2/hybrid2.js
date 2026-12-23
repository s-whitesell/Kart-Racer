// node hybrid.js net map n reach : the network drives; while something is about to be hit, the planner does. How much would that gain?
const G=require('./game.js'),fs=require('fs');const [,,f,map,n=4,mode='both',W=14]=process.argv;const mind=Neural.load(JSON.parse(fs.readFileSync(f)));const {run}=require('./race.js');const I=Neural.INPUTS;Planner.P.W=+W;
delete Neural.ROUTES.redwood;const D=I-26,KP=199+KART();function KART(){return 0}let used=0,all=0;const seen=new Float32Array(I);
Neural.think=(race,r)=>{const {ai}=r;all++;if(ai.tick++%3===0){seen.fill(0);Neural.observe(race,r,seen);ai.risk=0;
 if(mode!=='karts')for(let k=0;k<4;k++){const o=D+k*5;if(seen[o]&&seen[o+1]*3<+process.argv[7]&&Math.abs(seen[o+3])<+process.argv[8])ai.risk=1}
 if(mode!=='traffic')for(let k=0;k<4;k++){if(seen[199+k*3+1]>.25)ai.risk=1;for(const j of[2,4,6])if(Math.abs(seen[199+12+13+k*8+j])>.35)ai.risk=1}
 if(ai.risk)ai.hold=race.time+(+process.argv[9]);const y=Neural.infer(mind,seen);ai.y=[y[0],y[1]>0,y[2]>0]}
 if(mode!=='none'&&race.time<(ai.hold||0)){used++;if(!ai.on){ai.hn=0;ai.on=1}Planner.think(race,r);return}ai.on=0;Neural.press(r,...(ai.y||[0,false,false]))};
const rows=[];for(let q=0;q<n;q++)rows.push(...run(map,Array(9).fill(mind),5000+q));const m=k=>(rows.reduce((s,r)=>s+r[k],0)/rows.length).toFixed(2);
console.log(map,mode,'W',W,'time',m('time'),'hazard',m('hazard'),'item',m('item'),'knocks',m('knocks'),'rail',m('rail'),'boost',m('boost'),'planner drives',(used/all*100).toFixed(0)+'%')
