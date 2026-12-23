// node avg.js out in1 in2 ... : the mean of several snapshots, in the game's 8-bit format
const G=require('./game.js'),fs=require('fs');const [,,out,...ins]=process.argv,nets=ins.map(f=>JSON.parse(fs.readFileSync(f))),L=nets.map(n=>Neural.load(n).layers),b=[];
L[0].forEach((q,l)=>{const W=q.W.map((_,i)=>L.reduce((s,n)=>s+n[l].W[i],0)/L.length);for(let i=0;i<=q.from;i++){const row=W.subarray(i*q.to,(i+1)*q.to),e=Math.ceil(Math.log2(Math.max(...row.map(Math.abs))+1e-9)*256),x=Buffer.alloc(2+q.to);x.writeInt16LE(e);row.forEach((v,o)=>x.writeInt8(Math.max(-127,Math.min(127,Math.round(v/(2**(e/256)/127)))),2+o));b.push(x)}});
fs.writeFileSync(out,JSON.stringify({sizes:nets[0].sizes,data:Buffer.concat(b).toString('base64')}));
