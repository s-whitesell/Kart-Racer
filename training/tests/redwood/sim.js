/* node sim.js <dir> <seed> <level lo> <level hi> <speed> <items 0/1> <laps>: one race on Redwood; a line of JSON */
const [, , dir, seed, lo, hi, speed, items, laps] = process.argv; require('./load')(dir); Track.use('redwood');
let q = +seed * 7919 + 13; const rnd = () => { q = (q * 16807) % 2147483647; return q / 2147483647; }; Math.random = rnd;
const st = [[1, 1, 1, 1], [1.03, .92, .95, 1.2], [.995, 1.1, 1.08, .75]];
const grid = Array.from({ length: 9 }, (_, i) => { const [a, b, c, d] = st[i % 3]; return { character: i, vehicle: i, bike: i % 3 === 2, level: +lo + (+hi - lo) * i / 8, stats: { speed: a, accel: b, handling: c, weight: d } }; });
const race = Race.create(grid, rnd, { speed: +speed, laps: +laps, items: items === '1' }); race.running = true;
const L = Track.L, C = Track.city, F = Track.farm, regions = C ? [['c0', C.NODES[0], C.NODES[1]], ['c1', C.NODES[1], C.NODES[2]], ['c2', C.NODES[2], C.NODES[3]], ['c3', C.NODES[3], C.NODES[4]], ['fA', F.at(0), F.at(190)], ['fB', F.at(190), F.at(500)], ['fC', F.at(500), F.at(675)], ['fD', F.at(675), F.at(763)]] : [];
const lanes = {}, hits = [], stuck = [], rails = {}, mem = race.racers.map(() => ({ slow: 0, in: {} })), spins = {}, zone = s => Math.floor(s / 20) * 20;
race.log = { hit: (r, what) => { const k = what + '@' + zone(r.s); spins[k] = (spins[k] || 0) + 1; }, used() {}, got() {}, bump() {}, blocked() {} };
let n = 0; for (; n < 60 * 90 * laps + 3600 && !race.racers.every(r => r.finishTime != null); n++) { Race.step(race); race.events.length = race.honks.length = race.fx.length = 0;
  for (const r of race.racers) { const m = mem[r.id]; if (r.finishTime != null) continue;
    if (r.rail > 0 && r.v > 5) { const k = zone(r.s); rails[k] = (rails[k] || 0) + 1; } if (r.v < 6 && r.spin <= 0 && race.time > 6) { if (++m.slow === 150) stuck.push([r.id, Math.round(r.s), Math.round(r.d), +race.time.toFixed(0)]); } else m.slow = 0;
    regions.forEach(([k, a, b], j) => { if (r.s >= a && r.s < b) { if (m.at !== k) { m.at = k; m.t = race.time; m.pick = r.ai.picks && (j < 4 ? r.ai.picks[0][j] : r.ai.picks[1][j - 4]); m.spun = false; } if (r.spin > 0) m.spun = true; if (r.s > b - 3 && m.t != null) { const l = lanes[k + m.pick] ||= []; if (!m.spun) l.push(+(race.time - m.t).toFixed(2)); m.t = null; } } }); } }
console.log(JSON.stringify({ seed, n, L: Math.round(L), done: race.racers.filter(r => r.finishTime != null).length, times: race.racers.map(r => r.finishTime && +r.finishTime.toFixed(1)), stuck, lanes, rails, spins }));
