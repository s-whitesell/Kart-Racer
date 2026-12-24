/* What is hit against what is drawn, in the real page. For every vehicle with its driver, and a boulder coming from each of 24 directions: how near its middle can
   come before the drawn shapes touch, and before the game counts a hit. metres; positive = the hit comes before they touch. node boulder.js <folder> [old] */
const { open } = require('./lib');
(async()=>{const old=process.argv[3]==='old',id=old?'coast-cliff':'coast';const {browser,page,errors}=await open(process.argv[2],{w:320,h:180});
const r=await page.evaluate(([id,old])=>{const c=G.CUPS.find(c=>c.tracks.some(t=>t.id===id));G.setCup(c);G.setMode(G.MODES[2]);reseed(5);G.setTeam();Track.use(id);G.startRace(c.tracks.findIndex(t=>t.id===id));
 const T=THREE,race=G.race,car=race.traffic.find(o=>o.kind==='boulder');let rock;G.world.scene.traverse(o=>{if(o.isInstancedMesh&&o.count===6&&!rock)rock=o});
 const R=[],P=rock.geometry.attributes.position;for(let i=0;i<P.count;i++)R.push(new T.Vector3(P.getX(i),P.getY(i),P.getZ(i)));const len=R.map(v=>v.length());const rad=len.reduce((a,b)=>a+b)/len.length;
 const out=[];const body=(r)=>r.bike?Race.K.BODY_BIKE:Race.K.BODY_KART;
 for(let k=0;k<race.racers.length;k++){const v=G.views[k],q=race.racers[k];v.root.position.set(0,0,0);v.root.rotation.set(0,0,0);v.tilt.rotation.set(0,0,0);v.tilt.position.set(0,0,0);v.root.updateMatrixWorld(true);
  const pts=[],p=new T.Vector3();v.root.traverse(o=>{if(!o.isMesh||!o.visible||o.userData.outline||v.flames===o||/shadow|flame/i.test(o.name))return;for(let a=o;a;a=a.parent)if(!a.visible||a===v.flames||a===v.distant)return;const A=o.geometry.attributes.position,I=o.geometry.index;const at=i=>p.fromBufferAttribute(A,i).applyMatrix4(o.matrixWorld).clone();const n=I?I.count:A.count;for(let i=0;i<n;i+=3){const a=at(I?I.getX(i):i),b=at(I?I.getX(i+1):i+1),c=at(I?I.getX(i+2):i+2);pts.push(a,b,c,a.clone().add(b).add(c).divideScalar(3))}});
  const diffs=[];for(let a=0;a<24;a++){const th=a*Math.PI/12,ux=Math.sin(th),uz=Math.cos(th);
   // the farthest along this direction at which any drawn point is inside a ball standing on the road
   let draw=0;for(const w of pts){const along=w.x*ux+w.z*uz,side=w.x*uz-w.z*ux,h=w.y-rad,m=rad*rad-side*side-h*h;if(m>0)draw=Math.max(draw,along+Math.sqrt(m))}
   let hit=0;for(let d=6;d>0;d-=.01){const o={...car,x:ux*d,z:uz*d,y:0,h:Math.PI/2+th,toss:0,hop:0,s:900,d:0};if(Traffic.touching({traffic:[o]},{x:0,z:0,y:0,h:0},1.35,old?undefined:body(q))){hit=d;break}}
   diffs.push(+(hit-draw).toFixed(2))}
  out.push([k,q.bike?'bike':'kart',v.vehicle?.name||q.vehicle,'front',diffs[0],'side',diffs[6],'back',diffs[12],'least',Math.min(...diffs),'most',Math.max(...diffs),'mean',+(diffs.reduce((a,b)=>a+b)/24).toFixed(2)].join(' '))}
 return {rock:[Math.min(...len),rad,Math.max(...len)].map(x=>+x.toFixed(2)),out}},[id,old]);
console.log('rock drawn radius least/mean/most',r.rock.join(' '));console.log(r.out.join('\n'),errors);await browser.close()})();
