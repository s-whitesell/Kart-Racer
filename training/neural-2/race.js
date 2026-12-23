/* Runs whole races and measures them. field: one mind per seat (9). Returns one record per racer */
const G = require('./game.js');
function grid(minds, rd) {
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const garage = shuffle([0, 1, 2, 3, 4, 5, ...shuffle([0, 1, 2, 3, 4, 5]).slice(0, 3)]);
  return minds.map((mind, i) => ({ character: i, mind, vehicle: garage[i % 9], bike: G.RIDES[garage[i % 9]].bike, stats: G.RIDES[garage[i % 9]].stats }));
}
function run(map, minds, seed, { limit = 260, laps = G.LAPS[map] } = {}) {
  Track.use(map);
  const rd = G.rng(seed), race = Race.create(grid(minds, rd), rd, { laps }); race.running = true;
  const out = race.racers.map(r => ({ map, seat: r.id, vehicle: r.vehicle, time: null, spins: 0, hazard: 0, item: 0, rail: 0, knocks: 0, boost: 0, drift: 0, stuck: 0 })), was = race.racers.map(() => 0), hit = race.racers.map(() => 0);
  let ticks = 0; const t0 = performance.now();
  while (race.time < limit && race.racers.some(r => r.finishTime == null)) {
    const near = race.items.length + race.fires.length ? race.racers.map(r => [...race.items, ...race.fires].some(o => Math.hypot(o.x - r.x, o.z - r.z) < (o.reach || (o.kind === 'lob' ? 8 : 4)) + 3)) : null;
    Race.step(race); race.fx.length = 0; race.events.length = 0; race.honks.length = 0; ticks++;
    race.racers.forEach((r, i) => {
      if (r.finishTime != null) { out[i].time ??= r.finishTime; return; }
      const o = out[i];
      if ((r.spin > 0 || r.lost > 0) && !was[i]) { o.spins++; if (near && near[i] && !(r.lost > 0)) o.item++; else o.hazard++; }
      was[i] = r.spin > 0 || r.lost > 0;
      if (r.stun > 0 && !hit[i]) o.knocks++; hit[i] = r.stun > 0;
      const w = Track.sides({ i: r.idx, s: r.s, d: r.d, half: Track.at(r.s).half, up: !!r.up });
      if (r.d > w.hi - 1.36 || r.d < w.lo + 1.36) o.rail += 1 / 60;
      if (r.boost > 0) o.boost += 1 / 60; if (r.drift) o.drift += 1 / 60; if (r.v < 5 && race.time > 4) o.stuck += 1 / 60;
    });
  }
  out.ms = (performance.now() - t0) / ticks; out.race = race;
  const order = Race.standings(race); out.forEach(o => { o.place = order.findIndex(r => r.id === o.seat) + 1; });
  return out;
}
module.exports = { run, grid };
