/* node delay.js <dir> <courses>: do rivals drive as well when plans come back 1, 2 or 4 ticks late? Runs the real helper file on this thread. Finishing times and time on the rails, four races each */
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
if (process.argv[2] === '--one') {
  const [, , , dir, id] = process.argv, files = [...fs.readFileSync(path.join(dir, 'index.html'), 'utf8').matchAll(/src="(js\/[^"]+)"/g)].map(m => m[1]), box = []; let tick = 0, lag = 0, toPage;
  globalThis.document = { scripts: files.map(f => ({ src: 'http://x/' + f })) };
  globalThis.importScripts = () => {}; globalThis.postMessage = d => box.push([tick + lag, structuredClone(d)]);
  globalThis.Worker = class { constructor() { globalThis.fakeWorker = this; } postMessage(q) { globalThis.onmessage({ data: structuredClone(q) }); } terminate() { globalThis.gone = true; } };
  for (const f of [...files.slice(0, files.indexOf('js/audio.js')), 'js/planner-helper.js']) vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f });
  const out = {};
  if (process.env.PW) Planner.P.W = +process.env.PW; for (const D of (process.env.LATE || '0,1,2,4').split(',').map(Number)) { lag = D; if (D === 1) { Planner.hire(); }
    let sum = 0, rail = 0, spins = 0, count = 0;
    for (const seed of [41, 97, 1234, 5555]) { Track.use(id); while (box.length) globalThis.fakeWorker.onmessage({ data: box.shift()[1] }); let s = seed; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; Math.random = rnd;
      const st = [[1, 1, 1, 1], [1.02, .9, .95, 1.2], [.99, 1.1, 1.1, .8]], race = Race.create(Array.from({ length: 9 }, (_, i) => ({ character: i, vehicle: i % 6, bike: i % 3 === 2, level: 1, stats: { speed: st[i % 3][0], accel: st[i % 3][1], handling: st[i % 3][2], weight: st[i % 3][3] } })), rnd, { speed: 1, laps: 1 }); race.running = true; const was = {};
      for (let n = 0; n < 9000 && !race.racers.every(r => r.finishTime != null); n++) { tick++; while (box.length && box[0][0] < tick) globalThis.fakeWorker.onmessage({ data: box.shift()[1] }); Race.step(race); for (const r of race.racers) if (r.finishTime == null) { if (r.rail > 0) rail++; if (r.spin > 0 && !was[r.id]) spins++; was[r.id] = r.spin > 0; } race.events.length = race.honks.length = race.fx.length = 0; }
      for (const r of race.racers) { sum += r.finishTime ?? 150; count++; } }
    out[D] = `${(sum / count).toFixed(2)}s rail ${(rail / 60 / count).toFixed(2)}s spins ${(spins / count).toFixed(2)}`; if (D && !Planner.helped) out[D] += ' NO HELPER'; }
  console.log(id.padEnd(9), Object.entries(out).map(([d, v]) => `${d === '0' ? 'at once' : d + ' late'}: ${v}`).join(' | ')); process.exit();
}
const q = process.argv[3].split(','), go = () => q.length ? new Promise(ok => cp.execFile(process.execPath, [__filename, '--one', process.argv[2], q.shift()], (e, o, err) => { console.log(o.trim() || err.slice(0, 500)); ok(); })).then(go) : 0; [0, 1, 2, 3].forEach(go);
