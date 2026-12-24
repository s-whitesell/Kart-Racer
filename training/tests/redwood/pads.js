/* node pads.js <dir> <course..>: is every boost strip the topmost thing at its place? */
const { open } = require('./lib');
(async () => { const [dir, ...ids] = process.argv.slice(2); await Promise.all(ids.map(async id => { const { browser, page } = await open(dir, 64, 64);
 const r = await page.evaluate(id => { Track.use(id);  W.scene.updateMatrixWorld(true); const T = THREE, ray = new T.Raycaster(), out = [], ms = [];
  W.scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.userData.outline && o.geometry.attributes.position) ms.push(o); });
  const isPad = m => m.material.isShaderMaterial && /chev/.test(m.material.fragmentShader); const P = ms.filter(isPad); if (!P.length) return 'no pad mesh found';
  for (const p of Track.pads) { let bad = 0, n = 0, worst = 0, who = '';
    for (const u of [-3, -1, 1, 3]) for (const v of [-2.8, 0, 2.8]) { const q = Track.point(p.s + u, p.d + v); ray.set(new T.Vector3(q.x, q.y + 2.2, q.z), new T.Vector3(0, -1, 0)); ray.far = 5; const hits = ray.intersectObjects(ms, false); const pad = hits.find(h => isPad(h.object)), top = hits.find(h => !isPad(h.object) && h.point.y > (pad ? pad.point.y : q.y) + 0.0); n++; if (!pad || top) { bad++; if (top && pad) worst = Math.max(worst, top.point.y - pad.point.y); if (!pad) who += '-'; } }
    if (bad) out.push(`s${Math.round(p.s)} d${p.d.toFixed(1)}: ${bad}/${n} covered, by up to ${worst.toFixed(2)} m ${who}`); }
  return `${Track.pads.length} pads; ` + (out.length ? '\n   ' + out.join('\n   ') : 'all on top'); }, id);
 console.log(id, r); await browser.close(); })); })();
