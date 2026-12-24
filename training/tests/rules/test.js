/* Rules test: node test.js [weights.json]. BEFORE=1 only times the old race.js. */
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const R = (__dirname+'/../../../js/'), load = f => vm.runInThisContext(fs.readFileSync(f, 'utf8'), { filename: f });
const { STATS, rng } = (() => { const S = [[1, 1, 1, 1], [.985, 1.1, 1.02, .9], [.99, .95, .95, 1.4], [1.04, .88, .97, 1], [1.01, 1.05, 1.1, .75], [1.03, .92, .92, .9]].map(a => ({ speed: a[0], accel: a[1], handling: a[2], weight: a[3] }));
  return { STATS: S, rng: s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; } }; })();
load(R + 'track.js'); for (const f of ['tokyo-plan', 'iceland-track', 'bayou-track', 'canyon-track', 'elements', 'ways']) load(R + f + '.js'); load(R + 'highway.js'); load(R + 'traffic.js'); Track.use('sunway'); load(process.env.BEFORE ? __dirname + '/race_before.js' : R + 'race.js'); load(R + 'driver.js'); load(R + 'original.js'); load(R + 'cruiser.js'); if (!process.env.BEFORE) load(R + 'tactics.js');
globalThis.Brain ||= JSON.parse(fs.readFileSync(process.argv[2] || __dirname+'/../../runs/clean.best.json'));
const T = Track, K = Race.K, DT = Race.DT, L = T.L;
const entries = (n, player = -1) => Array.from({ length: n }, (_, i) => ({ character: i, vehicle: i % 6, stats: STATS[i % 6], isPlayer: i === player }));
const full = (seed, opt) => {
  const race = Race.create(entries(9), rng(seed), opt); race.running = true;
  while (race.racers.some(r => r.finishTime == null) && race.time < 240) Race.step(race);
  return race;
};
function speed(opt) { for (let i = 0; i < 2; i++) full(i, opt); const t = process.hrtime.bigint(), n = 10; for (let i = 0; i < n; i++) full(100 + i, opt); return Number(process.hrtime.bigint() - t) / 1e6 / n; }
if (process.env.BEFORE) { console.log('before: ms per race', speed().toFixed(0)); process.exit(); }

// n hand-placed player-like karts (no AI): pass [s, d, v, turn]
function scene(list, opt = { items: true }, seed = 1) {
  const race = Race.create(list.map((_, i) => ({ character: i, vehicle: 0, stats: STATS[0], isPlayer: i === 0 })), rng(seed), opt);
  race.running = true;
  list.forEach(([s, d, v, turn = 0], i) => put(race.racers[i], s, d, v, turn));
  return race;
}
function put(r, s, d, v, turn = 0) { const p = T.point(s, d), q = T.project(p.x, p.z); Object.assign(r, { x: p.x, z: p.z, px: p.x, pz: p.z, h: T.wrapAngle(p.h + turn), vh: T.wrapAngle(p.h + turn), v, idx: q.i, s: q.s, d: q.d, progress: Math.floor(Math.max(0, r.progress) / L) * L + q.s }); }
const realThink = Driver.think, still = () => {};
const seconds = (race, t, f) => { for (let i = 0; i < Math.round(t / DT); i++) { f && f(i); Race.step(race); } };
const lane = d => (race, r) => {                                   // follow lane d
  const a = T.point(r.s + 8 + r.v * .3, d), e = T.wrapAngle(Math.atan2(a.x - r.x, a.z - r.z) - r.h);
  r.input.steer = Math.max(-1, Math.min(1, e * 4)); r.input.gas = true;
};
const quiet = f => { const o = globalThis.Tactics, d = Driver.think; globalThis.Tactics = null; Driver.think = still; try { f(); } finally { globalThis.Tactics = o; Driver.think = d; } };
let failed = 0;
const test = (name, f) => { try { quiet(f); console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + (e.message || e).split('\n').slice(0, 6).join('\n     ')); } };
const near = (a, b, tol, m) => assert(Math.abs(a - b) <= tol, `${m || ''} got ${a}, wanted ${b} +-${tol}`);
const give = (r, k) => { r.held = k; r.input.item = true; };

test('boxes on the road, clear of pads', () => {
  const race = scene([[0, 0, 0]]); assert.equal(race.boxes.length, 25);
  for (const b of race.boxes) { const p = T.project(b.x, b.z); near(p.d, b.d, .1); near(p.y, b.y, .05); for (const q of T.pads) assert(Math.abs(q.s - b.s) > 50); }
  assert.equal(Race.create(entries(9), Math.random, { items: false }).boxes.length, 0);
});
test('draft builds, raises speed, fades; none when too far, beside, or at the seam wrongly', () => {
  for (const s0 of [20, L - 30]) {
    const race = scene([[s0, 0, 45], [s0 + 9, 0, 45]]), [a, b] = race.racers, f = lane(0);
    seconds(race, 2.6, () => { f(race, a); f(race, b); b.v = Math.max(b.v, a.v); }); assert.equal(a.draftFrom, 1); assert.equal(a.draft, 1); assert.equal(b.draft, 0);
    seconds(race, 1, () => { f(race, a); f(race, b); b.v = Math.max(b.v, a.v); }); assert(a.v > 49, 'v ' + a.v);
    put(b, 800, 0, 0); seconds(race, 1.4, () => f(race, a)); assert.equal(a.draft, 1); assert(a.v > 49); seconds(race, .55, () => f(race, a)); assert.equal(a.draft, 0); assert.equal(a.draftFrom, -1);
  }
  for (const [g, d, v] of [[27, 0, 45], [9, 2.2, 45], [9, 0, 15]]) { const race = scene([[20, 0, 45], [20 + g, d, v]]); Race.step(race); assert.equal(race.racers[0].draft, 0); }
});
test('solid bump: knock, stun, drift lost, speed lost, no chain stun, control returns', () => {
  const race = scene([[20, 0, 45, .22], [20, 3.2, 45, 0]]), [a, b] = race.racers; a.drift = 1; a.input.gas = b.input.gas = a.input.drift = true;
  let max = 0, t = 0; const d0 = b.d;
  while (!b.stun && t++ < 60) Race.step(race); assert(b.stun >= .3 && a.stun >= .3, 'stun'); assert.equal(a.drift, 0); assert(a.v < 42, 'v ' + a.v); assert(Math.hypot(b.kx, b.kz) > 5 && Math.hypot(b.kx, b.kz) <= 13.01);
  assert(race.fx.some(f => f.type === 'bump')); const st = b.stun;
  seconds(race, .45); assert(b.d - d0 > .8, 'moved ' + (b.d - d0)); assert(Math.hypot(b.kx, b.kz) < 1.2);
  while (b.stun) Race.step(race);
  let again = 0; for (let i = 0; i < 50; i++) { put(a, b.s, b.d - 2.4, 45, .4); Race.step(race); again = Math.max(again, b.stun); } assert.equal(again, 0, 'chain');
});
test('light rub nudges without stun', () => {
  const race = scene([[20, 0, 45, .05], [20, 2.75, 45, 0]]), [a, b] = race.racers; a.input.gas = b.input.gas = true;
  seconds(race, .5); assert.equal(a.steady + b.steady, 0); assert(b.d > 2.8); assert(a.v > 43);
});
test('heavier kart is moved less', () => {
  const race = scene([[20, 0, 45, .22], [20, 3, 45, 0]]), [a, b] = race.racers; b.stats = STATS[2]; let k = 0, l = 0;
  seconds(race, .3, () => { k = Math.max(k, Math.hypot(a.kx, a.kz)); l = Math.max(l, Math.hypot(b.kx, b.kz)); }); assert(k > l, k + ' ' + l);
});
test('steep rail hit stuns, stays inside', () => {
  const race = scene([[20, 8, 45, .9]]), r = race.racers[0]; r.input.gas = true; let st = 0;
  seconds(race, 1, () => { st = Math.max(st, r.stun); assert(Math.abs(r.d) < 13.8); }); assert(st >= .3);
});
test('riding the rail with endless boost is slow; a glancing touch is cheap', () => {
  const run = (d, lean) => { const race = scene([[20, d, 45]]), r = race.racers[0], f = lane(d); let p; const go = t => seconds(race, t, () => { f(race, r); if (lean) r.input.steer = lean; r.boost = 1; }); go(1); p = r.progress; go(4); return (r.progress - p) / 4; };
  const rail = run(13.7, .5), road = run(0, 0); console.log('     rail', rail.toFixed(1), 'road', road.toFixed(1), 'm/s boosting'); assert(rail < 36 && road > 55);
  const race = scene([[20, 13, 45, .12]]), r = race.racers[0]; r.input.gas = true; r.boost = 1; let touched = 0;
  seconds(race, 1.2, () => { r.input.steer = r.rail ? -.5 : touched ? 0 : 0; if (r.rail) touched = 1; }); assert(touched && r.v > 40, 'v ' + r.v);
});
test('spin-out: no control, about 8 m/s, then safe 2 s, sane heading, no re-hit', () => {
  const race = scene([[20, 0, 45]]), r = race.racers[0]; race.items.push(banana(24, 0)); r.input.gas = true; r.boost = 1;
  while (!r.spin) Race.step(race); assert.equal(race.items.length, 0); assert.equal(r.boost, 0); assert(race.events.includes('spin')); assert(race.fx.some(f => f.type === 'splat') && race.fx.some(f => f.type === 'spin'));
  r.input.steer = 1; r.input.item = true; r.held = 'banana'; let t = 0, v = 0; while (r.spin > 0) { v = r.v; Race.step(race); t += DT; }
  near(t, 1.2, .04); near(v, 8.5, 1); assert.equal(r.held, 'banana'); near(r.safe, 2, .001); assert(Math.abs(T.wrapAngle(r.h - T.at(r.s).h)) < .3);
  r.input.steer = 0; race.items.push(banana(r.s + 3, r.d)); seconds(race, 1.5); assert.equal(race.items.length, 0); assert.equal(r.spin, 0); seconds(race, .6); assert.equal(r.safe, 0);
});
function banana(s, d) { const p = T.point(s, d); return { id: 99, kind: 'banana', x: p.x, y: p.y, z: p.z, h: 0, vx: 0, vz: 0, air: 0, age: 9, fly: .7, owner: 5, life: Infinity, idx: p.i, s, d, ox: p.x, oz: p.z }; }
test('boxes: pop, roll, item, respawn; full hands get nothing', () => {
  const race = scene([[262, 5, 20], [262, -5, 20]]), [a, b] = race.racers; b.held = 'rocket'; a.input.gas = b.input.gas = true; seconds(race, .25);
  assert(race.boxes[3].wait > 0 && race.boxes[1].wait > 0); assert(a.roll > 0 && b.roll === 0); assert(race.events.includes('box')); seconds(race, 1); assert(a.held); assert(race.events.includes('item')); assert.equal(b.held, 'rocket'); seconds(race, 1.6); assert.equal(race.boxes[3].wait, 0);
});
test('item acts on the press only; empty press is spent', () => {
  const race = scene([[20, 0, 0]]), r = race.racers[0]; r.input.item = true; seconds(race, .1); r.held = 'banana'; seconds(race, .1); assert.equal(race.items.length, 0);
  r.input.item = false; Race.step(race); r.input.item = true; Race.step(race); assert.equal(race.items.length, 1); r.held = 'banana'; seconds(race, .2); assert.equal(race.items.length, 1);
});
test('banana lob lands 24 m ahead at any speed, drop 4 m behind, inside the rails, then never moves', () => {
  for (const s of [1560, L - 10]) for (const v of [0, 25, 45, 60]) {
    const race = scene([[s, 0, v]]), r = race.racers[0]; give(r, 'banana'); let high = 0; Race.step(race); const it = race.items[0];
    while (it.air > 0) { r.v = v; high = Math.max(high, it.air); Race.step(race); } assert.equal(it.air, 0); let g = it.s - r.s; if (g < -L / 2) g += L; near(g, 24, 2, 'v' + v); assert(high > 2.5);
    const x = it.x; Race.step(race); assert.equal(it.x, x);
  }
  { const race = scene([[100, 0, 45]]), r = race.racers[0]; give(r, 'banana'); r.input.brake = r.input.gas = true; seconds(race, .18); assert(r.v > 41, 'speed kept ' + r.v); seconds(race, .22); near(race.items[0].s, 96, .6); seconds(race, .3); assert(r.v > 44, 'still no braking'); r.input.brake = false; Race.step(race); r.input.brake = true; seconds(race, .3); assert(r.v < 40, 'a fresh press brakes'); }
  for (let s = 0; s < L; s += 23) for (const turn of [-1, 0, 1]) { const race = scene([[s, 13 * turn, 55, turn]]); give(race.racers[0], 'banana'); seconds(race, 1); if (race.items[0]) { const q = T.project(race.items[0].x, race.items[0].z); assert(Math.abs(q.d) < 13.4, s + ' ' + q.d); } }
});
test('own banana: grace, then it bites', () => {
  const race = scene([[100, 0, 0]]), r = race.racers[0]; give(r, 'banana'); r.input.brake = true; Race.step(race); const it = race.items[0]; r.input.brake = false; seconds(race, .4);
  put(r, it.s, it.d, 0); Race.step(race); assert.equal(r.spin, 0); seconds(race, .5); assert(r.spin > 0);
});
test('banana cap 24, oldest goes', () => {
  const race = scene([[100, 0, 0]]), r = race.racers[0];
  for (let i = 0; i < 30; i++) { put(r, 100 + i * 20, 0, 0); r.safe = 9; r.input.item = false; Race.step(race); give(r, 'banana'); r.input.brake = true; Race.step(race); }
  assert.equal(race.items.length, 24); assert.equal(race.items[0].id, 6);
});
test('rocket: straight, hits ahead and behind, spins, owner event', () => {
  for (const [s, back] of [[1625, 0], [1650, 1], [L - 20, 0], [15, 1]]) {
    const race = scene([[s, 0, 45], [s + (back ? -20 : 15), 0, 40]]), [a, b] = race.racers, f = lane(0); give(a, 'rocket'); a.input.brake = !!back; a.input.gas = true; Race.step(race); assert.equal(race.items.length, 1); const h = race.items[0].h;
    let t = 0; while (race.items.length && t++ < 120) { assert.equal(race.items[0].h, h); near(Math.hypot(race.items[0].vx, race.items[0].vz), 82, .01); f(race, b); Race.step(race); } assert(b.spin > 0, 'hit ' + s + ' ' + back); assert.equal(a.spin, 0); assert(race.fx.some(x => x.type === 'boom' && x.id === 1)); assert(race.events.includes('boom'));
  }
});
test('rocket sweep: head-on at full closing speed never tunnels', () => {
  for (let k = 0; k < 40; k++) { const race = scene([[1540, 0, 0], [1575 + k * .07, (k % 5 - 2) * .5, 60, Math.PI]]); give(race.racers[0], 'rocket'); seconds(race, .5); assert(race.racers[1].spin > 0, 'k' + k); }
});
test('rocket on a safe racer explodes without a spin; owner can be hit later', () => {
  const race = scene([[1540, 0, 0], [1560, 0, 0]]), [a, b] = race.racers; b.safe = 2; give(a, 'rocket'); seconds(race, .4); assert.equal(race.items.length, 0); assert.equal(b.spin, 0);
  a.input.item = false; Race.step(race); put(b, 300, 0, 0); give(a, 'rocket'); Race.step(race); const it = race.items[0]; seconds(race, .55); put(a, it.s + 6, it.d, 0); seconds(race, .2); assert(a.spin > 0);
});
test('rocket and banana destroy each other', () => {
  for (const first of [0, 1]) { const race = scene([[1540, 0, 0]]), r = race.racers[0]; if (!first) race.items.push(banana(1560, 0)); give(r, 'rocket'); Race.step(race); if (first) race.items.push(banana(1560, 0)); race.items.push(banana(1600, 8)); seconds(race, .5); assert.equal(race.items.length, 1); assert.equal(race.items[0].d, 8); }
});
test('rockets bounce for 10 s anywhere (tightest bend too) without escaping, then fizzle', () => {
  let bounces = 0;
  for (const s of [500, 560, 580, 596, 610, 630, 1200, L - 3]) for (let q = 0; q < 24; q++) {
    const race = scene([[s, (q % 3 - 1) * 13, 0, q / 24 * 2 * Math.PI]]), r = race.racers[0]; r.safe = 0; give(r, 'rocket'); Race.step(race); r.safe = 1e9; let t = 0; const it = race.items[0];
    put(r, s + 800, 0, 0); let last = it.s;
    while (race.items.length) { Race.step(race); t += DT; const p = T.project(it.x, it.z); assert(Math.abs(p.d) < 14.5, 'd ' + p.d); near(p.y, it.y, .3); let g = Math.abs(p.s - last); if (g > L / 2) g = L - g; assert(g < 4.5, 'jump ' + g); last = p.s; if (race.fx.at(-1)?.type === 'boom') break; }
    bounces += race.fx.filter(f => f.type === 'bounce').length; if (race.fx.at(-1).type === 'fizzle') near(t, 10, .05);
  }
  assert(bounces > 200, 'b' + bounces);
});
test('windstream never speeds up the kart in front', () => {
  const go = n => { const race = scene([[130 + 12, 0, 45], [130, 0, 45]].slice(0, n), { items: false }), f = lane(0); seconds(race, 2, () => race.racers.forEach(r => f(race, r))); return race.racers; };
  const [alone] = go(1), [lead, tail] = go(2); assert.equal(lead.progress, alone.progress); assert.equal(lead.v, alone.v); assert.equal(lead.draft, 0); assert(tail.draft > .7 && tail.v > lead.v + 3, tail.v);
});
test('windstream strength is held 1.5 s, carried to the next kart, and lost in a spin', () => {
  const start = () => { const race = scene([[100, 0, 45], [120, 0, 45], [600, 0, 0]], { items: false }), f = lane(0); seconds(race, 1.25, () => race.racers.slice(0, 2).forEach(r => f(race, r))); return race; };
  let race = start(), [a, b, c] = race.racers, f = lane(0); near(a.draft, .5, .02); const had = a.draft; put(b, 900, 0, 0); seconds(race, 1.4, () => f(race, a)); assert.equal(a.draft, had);
  put(c, a.s + 20, 0, 45); seconds(race, .5, () => { f(race, a); f(race, c); }); near(a.draft, had + .2, .02); assert.equal(a.draftFrom, 2);
  race = start(); [a, b] = race.racers; put(b, 900, 0, 0); seconds(race, 1.55, () => f(race, a)); assert(a.draft < .5); seconds(race, .4, () => f(race, a)); assert.equal(a.draft, 0);
});
test('red rocket: 30 degree arc ahead, a steep one behind, lands on its mark on the road from anywhere, always blows up', () => {
  for (let s = 0; s < L; s += 23) for (const back of [0, 1]) for (const turn of [0, .5, -1.2]) {
    const race = scene([[s, (s % 3 - 1) * 9, 45, turn]]), r = race.racers[0], to = Race.aim(r, back); give(r, 'lob'); r.input.brake = !!back; r.input.gas = true; Race.step(race); const it = race.items[0];
    assert.equal(it.kind, 'lob'); near(it.to.x, to.x, 2.5); assert(Math.abs(to.d) <= K.ARC_D + .01); const far = Math.hypot(it.to.x - it.from.x, it.to.z - it.from.z); let top = 0, n = 0;
    assert(far < K.ARC_FAR + 6, 'far ' + far); if (back) near(it.high, K.BACK_HIGH, 1e-6); else if (far > 1) near(Math.atan(it.high / far), Math.PI / 6, 1e-6);
    while (race.items.length && n++ < 200) { top = Math.max(top, it.air); Race.step(race); } assert.equal(race.items.length, 0); near(it.x, it.to.x, 1e-6); near(T.project(it.x, it.z).y, it.y, .3); near(top, it.high / 4 + .3, .6);
    assert.equal(race.fx.filter(f => f.type === 'blast').length, 1);
  }
});
test('red rocket: passes over karts, spins everybody in the blast (thrower too), spares protected and far ones, clears bananas', () => {
  const race = scene([[1540, 0, 0], [1560, 0, 0], [1628, 0, 0], [1628, 6, 0], [1628, -4, 0], [1645, 0, 0]]), rs = race.racers, to = Race.aim(rs[0]);
  rs.slice(2).forEach((r, i) => put(r, to.s + (i === 3 ? 12 : 0), to.d + [0, 6, -4, 0][i], 0)); rs[4].safe = 5; race.items.push(banana(to.s + 3, to.d + 3)); give(rs[0], 'lob'); seconds(race, 1.3);
  assert.deepEqual(rs.map(r => r.spin > 0), [false, false, true, true, false, false]); assert.equal(race.items.length, 0);
  const own = scene([[1540, 0, 0]]), a = own.racers[0]; give(a, 'lob'); Race.step(own); put(a, own.items[0].s, 3, 0); own.items[0].to.x === a.x; seconds(own, 1.2); assert(a.spin > 0);
});
test('item in the finish tick; spinning over the line still counts; result complete', () => {
  const race = scene([[L - 1, 0, 60], [L - 60, 0, 30]]), [a, b] = race.racers; for (const r of [a, b]) r.progress += (Race.LAPS - 1) * L, r.laps = Race.LAPS - 1; a.spin = 1; a.input.item = true; a.held = 'rocket'; let end = false, n = 0;
  while (!end && n++ < 200) end = Race.step(race); assert(end && race.over); assert.equal(race.result.length, 2); assert.equal(race.result[0].id, 0); assert(a.finishTime > 0); assert.equal(Race.step(race), false);
  const r2 = scene([[L - .3, 0, 60]]), p = r2.racers[0]; p.progress += (Race.LAPS - 1) * L; p.laps = Race.LAPS - 1; give(p, 'banana'); assert(Race.step(r2)); assert.equal(r2.items.length, 1);
});
test('backward laps do not count, item at the seam keeps its place', () => {
  const race = scene([[20, 0, 30, Math.PI]]), r = race.racers[0]; r.progress = 20;
  seconds(race, 1.1, () => { r.wrong = 0; r.v = 30; }); assert.equal(r.laps, 0); assert(r.progress < 0); put(r, L - 30, 0, 45); r.progress = -30; r.h = r.vh = T.at(r.s).h; const f = lane(0); seconds(race, 2, () => f(race, r)); assert.equal(r.laps, 0); assert(r.progress > 20 && r.progress < L / 2);
});
test('two races share no state', () => { const a = scene([[262, 5, 20]]); a.racers[0].input.gas = true; seconds(a, .4); assert(a.boxes[3].wait > 0); assert.equal(scene([[0, 0, 0]]).boxes[3].wait, 0); });

/* full races */
const tot = {}, add = (k, n = 1) => tot[k] = (tot[k] || 0) + n, N = 10; let nan = 0, slowest = 0; const per = [];
for (let seed = 1; seed <= N; seed++) {
  const race = Race.create(entries(9), rng(seed)); race.running = true; const low = Array(9).fill(0), spun = Array(9).fill(0), was = race.racers.map(() => ({ stun: 0, spin: 0, held: null })), got = Array(9).fill(0);
  while (race.racers.some(r => r.finishTime == null) && race.time < 240) {
    Race.step(race);
    for (const f of race.fx.splice(0)) { add('fx ' + f.type); if (f.type === 'boom' && f.id >= 0) add('rocket hits'); if (f.type === 'splat' && f.id >= 0) add('banana hits'); }
    for (const r of race.racers) {
      const w = was[r.id]; if (r.stun > w.stun) add('stuns'); if (r.spin > w.spin) spun[r.id]++; w.stun = r.stun; w.spin = r.spin;
      if (r.held && !w.held) { add('got ' + r.held); got[r.id] = race.time; } if (!r.held && w.held) { add(`${w.held} ${r.input.back ? 'back' : 'fwd'}`); add('hold s', race.time - got[r.id]); add('uses'); } w.held = r.held;
      if (r.draft > .5) add('draft s', DT); if (Math.abs(r.d) > 13.65) add('rail s', DT); add('kart s', DT);
      if (![r.x, r.z, r.v, r.h, r.kx, r.progress].every(Number.isFinite) || Math.abs(r.d) > 13.9) nan++;
      low[r.id] = r.v < 6 ? low[r.id] + DT : 0; slowest = Math.max(slowest, low[r.id]);
    }
  }
  const t = race.racers.map(r => r.finishTime); if (t.some(x => x == null)) { failed++; console.log('FAIL seed', seed, 'somebody never finished', t); }
  add('spins', spun.reduce((a, b) => a + b)); per.push(`${Math.min(...t).toFixed(1)}-${Math.max(...t).toFixed(1)}`); tot.maxspin = Math.max(tot.maxspin || 0, ...spun);
}
console.log('\nper race, nine rivals:'); for (const k of Object.keys(tot).sort()) if (!['uses', 'maxspin', 'hold s'].includes(k)) console.log('  ' + k.padEnd(16), (tot[k] / N).toFixed(1));
console.log('  mean hold', (tot['hold s'] / tot.uses).toFixed(1), 's; most spins by one racer', tot.maxspin); console.log('  first-last finish', per.join('  ')); console.log('  longest crawl below 6 m/s', slowest.toFixed(1), 's; bad values', nan);
if (nan || slowest > 4) failed++;
console.log('ms per race: items', speed().toFixed(0), ' no items', speed({ items: false }).toFixed(0));
console.log(failed ? failed + ' FAILED' : 'all passed'); process.exit(failed ? 1 : 0);
