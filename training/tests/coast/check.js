const fs=require('fs'),path=require('path'),vm=require('vm'),dir=path.join(__dirname,'../../..');
const html=fs.readFileSync(dir+'/index.html','utf8'),files=[...html.matchAll(/src="(js\/[^"]+)"/g)].map(m=>m[1]);
for(const f of files.slice(0,files.indexOf('js/engines/hothatch.js')))vm.runInThisContext(fs.readFileSync(path.join(dir,f),'utf8'),{filename:f});
globalThis.ids=(process.argv[2]||'coast-fair,coast-cliff,coast-hills,coast-all').split(',');
for(const id of ids){const c=Track.course(id);const I=c.ideas;let mono=[];if(c.alley)for(const a of c.alley.spans){let m=-1,n=0;c.pts.forEach((p,i)=>{if(p.s>a.from&&p.s<a.to){const d=c.alley.d[i];m=Math.max(m,d);if(c.alley.apart(i))n+=p.len}});mono.push([a.from|0,a.to|0,'max d',m.toFixed(1),'apart m',n|0])}
console.log(id,'L',c.L|0,'field',I.GROUND,'pier',c.zones.pier.map(x=>x|0),JSON.stringify(mono),'minR',Math.min(...c.pts.map(p=>1/Math.abs(p.k)))|0,'GAPS',JSON.stringify(I.GAPS.map(g=>[g.lip|0,g.far|0])),'rows',c.rows.map(x=>x|0).join());
const o=c.ideas.GROUND;}
