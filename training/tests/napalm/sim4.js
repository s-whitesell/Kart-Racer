const fs=require('fs'),vm=require('vm'),dir=process.argv[2]||require('path').join(__dirname,'../../..');
globalThis.matchMedia=()=>({matches:false});
for(const f of 'track coast-track redwood-track tokyo-plan iceland-track bayou-track canyon-track keys-track columbia-track fontana-track elements ways highway traffic race neural brain-2 planner skill tactics coach driver alert'.split(' ')) vm.runInThisContext(fs.readFileSync(dir+'/js/'+f+'.js','utf8'),f);
let seed=1;globalThis.rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2**32};
globalThis.mk=(n=9,mind=()=>'original',opt)=>{const r=Race.create(Array.from({length:n},(_,i)=>({character:i,vehicle:0,mind:mind(i),skill:1,isPlayer:!!(opt&&opt.player)&&i===0,stats:{speed:1,accel:1,handling:1,weight:1}})),rnd,opt);r.running=true;return r};
globalThis.put=(r,s,d,v=0)=>{const p=Track.point(s,d);Object.assign(r,{x:p.x,z:p.z,px:p.x,pz:p.z,y:p.y,py:p.y,h:p.h,ph:p.h,vh:p.h,v,idx:p.i,s:Track.mod(s,Track.L),d,progress:s,kx:0,kz:0})};
globalThis.straight=()=>{let b=[1e9];for(let s=0;s<Track.L;s+=5){let m=0;for(let q=0;q<130;q+=5)m+=Math.abs(Track.at(s+q).k);if(m<b[0])b=[m,s]}return b[1]};
