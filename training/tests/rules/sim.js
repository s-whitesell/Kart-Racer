const fs=require('fs'),vm=require('vm'),dir=process.argv[2]||__dirname+'/../../..';
globalThis.matchMedia=()=>({matches:false});
for(const f of ['track','tokyo-plan','iceland-track','bayou-track','canyon-track','elements','ways','highway','traffic','race','driver','brain','brain-early','original','planner','tactics']) vm.runInThisContext(fs.readFileSync(dir+'/js/'+f+'.js','utf8'),f);
let seed=1;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2**32};
globalThis.rnd=rnd; globalThis.mk=(n=9,mind=i=>['original',EarlyBrain,Brain][i%3],opt)=>{const r=Race.create(Array.from({length:n},(_,i)=>({character:i,vehicle:0,mind:mind(i),skill:1,stats:{speed:1,accel:1,handling:1,weight:1}})),rnd,opt);r.running=true;return r};
