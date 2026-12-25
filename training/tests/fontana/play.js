const { open } = require('./page-lib'), fs = require('fs');
/* node play.js <dir> <out> <mode> <course> <seconds>: the real page, the player steered by the computer; pictures when something happens */
(async()=>{const [dir,out,mode='2',id='fontana',limit='110']=process.argv.slice(2);const {browser,page,errors}=await open(dir,{w:1280,h:720});fs.mkdirSync(out,{recursive:true});
await page.addStyleTag({content:'*{animation:none!important;transition:none!important}'});
await page.evaluate(([id,mode])=>{const c=G.CUPS.find(c=>c.tracks.some(t=>t.id===id));G.setCup(c);G.setMode(G.MODES[mode]);reseed(5);G.setTeam();Track.use(id);reseed(6);G.startRace(c.tracks.findIndex(t=>t.id===id));G.race.player.auto=true;
const P=WebGL2RenderingContext.prototype;window.orig=Object.fromEntries(['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'].map(k=>[k,P[k]]));window.t=1000;window.n=0;
window.one=draw=>{for(const k in orig)P[k]=draw?orig[k]:()=>{};n++;t+=1000/60;reseed(1000+n);setClock(t);G.frame(1/60,t/1000)}},[id,+mode]);
const want=['n==60','r.s<40&&G.race.time>.5','r.s>540&&r.s<700','r.s>1010&&r.s<1100','r.s>1180&&r.s<1300','r.s>2100&&r.s<2300','r.flight&&r.high>2','r.s>3230&&r.s<3300','r.finishTime!=null'];
const res=await page.evaluate(([want,limit])=>{const got=[],f=want.map(w=>new Function('r','return '+w));const done=f.map(()=>0);for(let k=0;k<limit*60&&done.includes(0);k++){const r=G.race.player;const hit=f.findIndex((q,i)=>!done[i]&&(i===0||G.race.running||i===8)&&q(r));one(false);if(hit>=0&&f[hit](r)){for(let q=0;q<2;q++)one(true);done[hit]=1;got.push([hit,r.s|0,+r.d.toFixed(1),+r.high.toFixed(1),+r.v.toFixed(0)])}else if(hit>=0)continue;if(hit>=0){got.at(-1).push(document.querySelector('#view').toDataURL('image/jpeg',.9))}}return {got,time:G.race.time}},[want,+limit]);
for(const g of res.got){fs.writeFileSync(`${out}/${id}-${g[0]}.jpg`,Buffer.from(g[5].split(',')[1],'base64'));console.log(id,g.slice(0,5).join(' '))}
fs.writeFileSync(`${out}/page.png`,await page.screenshot());console.log(res.time.toFixed(1),'errors:',errors);await browser.close()})();
