/* node loophole.js net.json map races : does it gain anything it should not? Compares each figure with the 150cc planner */
const G = require('./game.js'), { grid } = require('./race.js'), fs = require('fs'); const [, , f, map, n] = process.argv; Track.use(map);
const inWall = r => { const w = Track.sides({ i: r.idx, s: r.s, d: r.d, half: Track.at(r.s).half, up: !!r.up }); return r.d > w.hi - 1.36 || r.d < w.lo + 1.36; };
for (const [name, mind] of [[f.split('/').slice(-2).join('/'), Neural.load(JSON.parse(fs.readFileSync(f)))], ['planner', 'planner']]) {
  const S = { t: 0, wall: 0, v: 0, wv: 0, wg: 0, gain: 0, jump: 0, back: 0, lost: 0, slow: 0, best: 0 };
  for (let q = 0; q < n; q++) {
    const rd = G.rng(7000 + q), race = Race.create(grid(Array(9).fill(mind), rd), rd, { laps: G.LAPS[map] }), was = Array(9).fill(false), hist = race.racers.map(() => []); race.running = true;
    while (race.time < 240 && race.racers.some(r => r.finishTime == null)) {
      const p = race.racers.map(r => [r.progress, r.v]); Race.step(race); race.fx.length = race.events.length = 0;
      race.racers.forEach((r, i) => { if (r.finishTime != null) return; const go = r.progress - p[i][0], on = inWall(r); S.t++; S.v += go;
        if (on) { S.wall++; S.wv += go; S.wg += r.v - p[i][1]; } S.jump = Math.max(S.jump, go * 60); if (go < -0.05) S.back++; if (r.lost > 0 && !was[i]) S.lost++; was[i] = r.lost > 0; if (r.v < 8 && race.time > 4 && !(r.spin > 0)) S.slow++;
        const h = hist[i]; h.push(r.progress); if (h.length > 180) S.best = Math.max(S.best, (r.progress - h.shift()) / 3); });
    }
  }
  const per = S.t / 60 / 60;
  console.log(map.padEnd(8), name.padEnd(18), 'm/s', (S.v / S.t * 60).toFixed(1), '| at the wall', (S.wall / S.t * 100).toFixed(1) + '% at', (S.wv / S.wall * 60).toFixed(1), 'm/s, speed gained there', (S.wg / S.wall * 60).toFixed(1), 'm/s per s | best 3 s', S.best.toFixed(1), 'largest step', S.jump.toFixed(0), 'm/s | per minute: backwards', (S.back / 60 / per).toFixed(2), 's, crawling', (S.slow / 60 / per).toFixed(2), 's, put back', (S.lost / per).toFixed(2));
}
