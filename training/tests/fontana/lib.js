const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
/* a page with only the game files needed for the 3D course; no loop runs */
exports.open = async (dir, w = 1200, h = 675) => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', e => console.log('PAGEERROR', e.message, (e.stack || '').split('\n').slice(0, 4).join('|'))); page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
  await page.goto('file://' + __dirname + '/page.html'); await page.addScriptTag({ path: __dirname + '/../three.min.js' });
  await page.evaluate(() => { window.Sound = { addSong() {} }; });
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), files = [...html.matchAll(/src="(js\/[^"]+)"/g)].map(m => m[1]).filter(f => !/engines|audio|brain|racelog|smooth|main|cinema|orbit|points|pins|hits|alert|drift/.test(f));
  for (const f of files) await page.addScriptTag({ path: path.join(dir, f) });
  await page.evaluate(([w, h]) => { const T = THREE; window.R = new T.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true }); R.setSize(w, h); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    Track.use(window.COURSE||'fontana'); window.W = World.create(R); window.cam = new T.PerspectiveCamera(62, w / h, 0.5, 3000);
    window.race = Race.create([{ character: 0, vehicle: 0, isPlayer: false, stats: { speed: 1, accel: 1, handling: 1, weight: 1 } }], () => 0.4);
    window.shot = ({ s, d = 0, back = 7.5, up = 3.4, time = 20, turn = 0, top, fov = 62, at, look, q = 0.85, fogless }) => {
      Traffic.move(race.traffic, time); race.time = time; race.running = true; let p;
      if (at) { p = { x: -at[0], z: at[1], y: at[2] || 0 }; } else p = Track.point(s, d);
      cam.fov = fov; cam.updateProjectionMatrix();
      if (top) { cam.up.set(0, 0, 1); cam.position.set(p.x, p.y + top, p.z); cam.lookAt(p.x, p.y, p.z); cam.up.set(0, 1, 0); }
      else if (look) { cam.position.set(-look[0], look[2], look[1]); cam.lookAt(p.x, p.y + (window.UP || 2), p.z); }
      else { const h = p.h + turn; cam.position.set(p.x - Math.sin(h) * back, p.y + up, p.z - Math.cos(h) * back); cam.lookAt(p.x + Math.sin(h) * 10, p.y + 1, p.z + Math.cos(h) * 10); }
      const f = { x: p.x, y: p.y, z: p.z, h: p.h || 0 }; for (let i = 0; i < 8; i++) W.update(time, f, race, 0);
      if (fogless) { W.scene.fog.near = 5000; W.scene.fog.far = 9000; }
      R.render(W.scene, cam); return { calls: R.info.render.calls, tris: R.info.render.triangles, url: q ? document.getElementById('c').toDataURL('image/jpeg', q) : null }; };
  }, [w, h]);
  return { browser, page };
};
exports.shots = async (dir, list, out, w, h) => { const { browser, page } = await exports.open(dir, w, h); fs.mkdirSync(out, { recursive: true });
  for (const [name, o] of list) { const r = await page.evaluate(o => shot(o), o); fs.writeFileSync(`${out}/${name}.jpg`, Buffer.from(r.url.split(',')[1], 'base64')); console.log(name, r.calls, r.tris); }
  await browser.close(); };
if (require.main === module) { const [, , dir, out, json, w, h] = process.argv; exports.shots(dir, JSON.parse(json), out, +w || undefined, +h || undefined); }
