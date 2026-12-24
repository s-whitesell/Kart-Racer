/* node simn.js <dirA> <dirB> [courses] [laps]: whole races in plain node, no page: every racer at every step must be the same; and time per step */
const fs = require('fs'), path = require('path'), vm = require('vm');
function load(dir) {
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), files = [...html.matchAll(/src="(js\/[^"]+)"/g)].map(m => m[1]);
  for (const f of files.slice(0, files.indexOf('js/audio.js'))) vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f });
}
const run = (dir, id, mode, W, seed) => vm.runInThisContext(`(([id, mode, W, seed]) => { Track.use(id); Planner.P.W = W; let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; const math = Math.random; Math.random = rnd;
  const [speed, lo, hi, mind] = [[.8,.15,.5],[.9,.45,.8],[1,1,1],[1,1,1,Neural.team(Brain2)]][mode], st = [[1.0,1,1,1],[1.02,.9,.95,1.2],[.99,1.1,1.1,.8]];
  const grid = Array.from({ length: 9 }, (_, i) => { const [a, b, c, d] = st[i % 3]; return { character: i, vehicle: i % 6, bike: i % 3 === 2, mind, level: lo + (hi - lo) * i / 8, stats: { speed: a, accel: b, handling: c, weight: d } }; });
  const race = Race.create(grid, rnd, { speed, laps: 1 }); race.running = true; let h = 0, n = 0; const f = new Float64Array(1), u = new Uint32Array(f.buffer), hs = [], t0 = performance.now();
  for (; n < 60 * 150 && !race.racers.every(r => r.finishTime != null); n++) { Race.step(race); for (const r of race.racers) for (const v of [r.x, r.y, r.z, r.v, r.h, r.s, r.steer]) { f[0] = v; h = Math.imul(h ^ u[0], 16777619) ^ u[1]; } race.events.length = race.honks.length = race.fx.length = 0; hs.push(h); }
  Math.random = math; return { hs, n, ms: (performance.now() - t0) / n, done: race.racers.filter(r => r.finishTime != null).length }; })(${JSON.stringify([id, mode, W, seed])})`);
const cp = require('child_process');
if (process.argv[2] === '--one') { const [, , , dir, id, cfg] = process.argv; load(dir); console.log(JSON.stringify(cfg.split(',').map(c => { const [m, W] = c.split(':').map(Number); return run(dir, id, m, W, 41); }))); }
else (async () => { const [A, B, ids = 'keys,columbia,tokyo,iceland,bayou,canyon,sunway,coast,redwood', cfg = '0:14,1:14,1:8,2:14'] = process.argv.slice(2); let bad = 0; const q = ids.split(',');
  const one = (d, id) => new Promise((ok, no) => cp.execFile(process.execPath, [__filename, '--one', d, id, cfg], { maxBuffer: 1e9 }, (e, out) => e ? no(e) : ok(JSON.parse(out))));
  await Promise.all([0, 1].map(async () => { while (q.length) { const id = q.shift(), [a, b] = await Promise.all([one(A, id), one(B, id)]);
    cfg.split(',').forEach((c, i) => { const at = a[i].hs.findIndex((h, k) => h !== b[i].hs[k]), ok = at < 0 && a[i].n === b[i].n; if (!ok) bad++; console.log(id.padEnd(9), 'mode:W', c, ok ? 'SAME' : 'DIFF at step ' + at, a[i].n, 'steps,', a[i].done, 'home', a[i].ms.toFixed(3), '->', b[i].ms.toFixed(3), 'ms/step'); }); } }));
  console.log(bad ? bad + ' DIFFERENT' : 'all the same'); })();
