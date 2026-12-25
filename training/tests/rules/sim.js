const fs=require('fs'),vm=require('vm'),dir=process.argv[2]||__dirname+'/../../..';
globalThis.matchMedia=()=>({matches:false});
for(const f of ['track','coast-track','redwood-track','tokyo-plan','iceland-track','bayou-track','canyon-track','keys-track','columbia-track','fontana-track','elements','ways','highway','traffic','race','planner','skill','tactics','coach','driver']) vm.runInThisContext(fs.readFileSync(dir+'/js/'+f+'.js','utf8'),f);
let seed=1;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2**32};
globalThis.rnd=rnd; globalThis.mk=(n=9,level=i=>[.3,.65,1][i%3],opt)=>{const r=Race.create(Array.from({length:n},(_,i)=>({character:i,vehicle:0,level:level(i),stats:{speed:1,accel:1,handling:1,weight:1}})),rnd,opt);r.running=true;return r};
