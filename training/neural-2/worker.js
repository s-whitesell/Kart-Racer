/* Rollouts for ppo.py. Reads one JSON order per line, drives its races on for T decisions each, writes float32 arrays to `out`:
   for every race  obs[T+1][9][IN+EX], act[T][9][3], rew[T][9], live[9]. Races carry on from one order to the next */
const G = require('./game.js'), { grid } = require('./race.js'), fs = require('fs'), path = require('path');
const IN = Neural.INPUTS, EX = 20, ROW = IN + EX, R = 9, { mod } = Track;
const memory = new WebAssembly.Memory({ initial: 32 }), { dense } = new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(path.join(__dirname, 'dense.wasm'))), { env: { memory, abort() {} } }).exports;
const F = new Float32Array(memory.buffer);
let layers = [];
function setWeights(file, sizes) {
  const b = fs.readFileSync(file), all = new Float32Array(b.buffer, b.byteOffset, b.length / 4); let from = 0, at = 4096; layers = [];
  for (let l = 0; l + 1 < sizes.length; l++) { const n = (sizes[l] + 1) * sizes[l + 1]; F.set(all.subarray(from, from + n), at); layers.push({ from: sizes[l], to: sizes[l + 1], at, y: 1024 + l * 512 }); from += n; at += n + 3 & ~3; }
}
function infer(x) {                                               // x at float 0
  let px = 0;
  layers.forEach((q, l) => { dense(px * 4, q.from, q.to, q.at * 4, q.y * 4); if (l < layers.length - 1) for (let o = 0; o < q.to; o++) F[q.y + o] = Math.tanh(F[q.y + o]); px = q.y; });
  return px;
}
/* Everything is decided in roll(). While copying a teacher, that is the 150cc planner with all its helpers: it says what it would do in
   this racer's place, and drives those it has been given */
Neural.think = (race, r) => {
  if (order.teach == null) return;
  const mind = r.ai.mind, keep = { ...r.input }; r.ai.mind = 'planner';
  Elements.think(race, r); if (Track.rules) Track.rules.guide(race, r); if (Track.hazard) { const v = r.v; Track.hazard.think(race, r); if (r.v < v) { r.input.brake = true; if (!r.taught) r.v = v; } }
  r.ai.mind = mind; r.label = [r.input.steer, r.input.drift ? 1 : 0, r.input.brake || !r.input.gas ? 1 : 0];
  if (!r.taught) Object.assign(r.input, { steer: keep.steer, drift: keep.drift, brake: keep.brake, gas: keep.gas });
};
const learner = { free: true };
let rd, order = {};
const gauss = () => Math.sqrt(-2 * Math.log(rd() + 1e-12)) * Math.cos(6.283185307 * rd());

function reset(env) {
  const w = order.maps || G.MAPS.map(() => 1); let left = rd() * w.reduce((a, b) => a + b), m = 0; while ((left -= w[m]) > 0) m++;
  env.map = G.MAPS[m]; env.m = m; Track.use(env.map);
  const minds = Array(R).fill(learner); env.live = Array(R).fill(1);
  if (rd() < (order.mixed ?? 0.15)) for (let k = 0; k < 3; k++) { const i = rd() * R | 0; minds[i] = rd() < 0.5 ? Brain : 'cruiser'; env.live[i] = 0; }
  const apart = rd() < (order.apart ?? 0);                         // practice: spread round the lap, no items, so that driving itself is what counts
  env.apart = apart; if (apart) { minds.fill(learner); env.live.fill(1); }
  const race = env.race = Race.create(grid(minds, rd), rd, { laps: 999, items: !apart && rd() < (order.items ?? 1) }), L = Track.L; race.running = true;
  env.left = 700 + rd() * 1100 | 0;                               // decisions until the next race
  if (apart || rd() < (order.rolling ?? 0.7)) {                                               // drop in somewhere on the lap, at any moment
    race.time = 5 + rd() * 200; let p = L + rd() * L; const gap = apart ? L / 9 : 3 + rd() * rd() * 25;
    Traffic.move(race.traffic, race.time, []);
    for (const r of race.racers) {
      p -= gap * (apart ? 1 : 0.4 + 1.2 * rd()); r.progress = p; r.s = mod(p, L); r.up = false; r.idx = Track.at(r.s).i;
      const way = Ways.line(race, r, r.s), half = Track.at(r.s).half; r.d = way ?? (rd() * 2 - 1) * Math.min(half - 3, 14);
      const q = Track.point(r.s, r.d); Object.assign(r, { x: q.x, z: q.z, y: q.y, px: q.x, pz: q.z, py: q.y, h: q.h + (rd() - 0.5) * 0.4, v: 25 + rd() * 30 }); r.vh = r.ph = r.h; r.idx = q.i;
      if (race.boxes.length && rd() < 0.4) r.held = ['banana', 'rocket', 'lob', 'shield', 'cannon', 'star'][rd() * 6 | 0]; if (rd() < 0.1) r.boost = rd();
    }
    for (let k = !race.boxes.length ? 0 : rd() * 14 | 0; k > 0; k--) { const s = rd() * L, half = Track.at(s).half - 2.5, q = Track.point(s, (rd() * 2 - 1) * half), p = Track.project(q.x, q.z); race.items.push({ id: 9000 + k, kind: 'banana', x: q.x, y: q.y, z: q.z, h: 0, vx: 0, vz: 0, air: 0, age: 9, owner: -1, life: Infinity, fly: 0, idx: p.i, s: p.s, d: p.d, ox: q.x, oz: q.z, hush: 0 }); }
  }
  env.mem = race.racers.map(r => ({ p: r.progress, steer: 0, spin: 0, stun: 0, roll: 0 }));
}
function see(env, buf, o) {                                       // one racer's row
  const { race } = env;
  for (const r of race.racers) {
    if (env.live[r.id]) {
      Neural.observe(race, r, buf, o); let n = o + IN; buf[n + env.m] = 1; n += 7;
      for (let k = 1; k <= 4; k++) { const a = r.s / Track.L * 2 * Math.PI * k; buf[n++] = Math.sin(a); buf[n++] = Math.cos(a); }
      buf[n++] = r.ai.alley ? 1 : 0; buf[n++] = (r.ai.way || 0) / 3; buf[n++] = r.held ? 1 : 0; buf[n++] = r.held === 'star' ? 1 : 0; buf[n++] = Math.min(1, race.racers.reduce((c, q) => c + (q.progress > r.progress), 0) / 8);
    }
    o += ROW;
  }
}
/* What a boost in hand, or one half charged, is worth in metres. Paid out as it builds and taken back as it is used, so in the end it changes no score */
const worth = r => 14 * Math.min(1.3, r.boost) + (r.charge > 1.9 ? 15 : r.charge > 0.9 ? 8 : 7 * r.charge);
/* On a clear road nobody ever gets a star or is hit, so practice hands them out: being fast, knocked round or thrown about has to be learnt too */
function surprise(race, r) {
  const k = rd(); if (r.spin > 0 || r.fly) return;
  if (k < 0.4) { r.star = 2 + rd() * 6; r.stun = 0; } else if (k < 0.65) Race.spinOut(race, r); else if (k < 0.85) { r.stun = 0.3 + rd() * 0.5; r.steady = r.stun + 1; r.yaw = (rd() - 0.5) * 3; } else r.boost = 0.3 + rd() * 0.9;
}
/* More traffic than there is: a vehicle nobody is near is moved to where this racer meets it in a second or two */
const there = {};
function meet(race, r) {
  const L = Track.L, list = race.traffic.filter(c => !c.cow && !c.put && !c.path && c.start != null && !(c.toss > 0) && race.racers.every(u => { const g = mod(c.s - u.s, L); return g > 170 && g < L - 40; })), car = list[rd() * list.length | 0]; if (!car) return;
  const was = car.start, back = (car.flow ?? car.speed) < 0;
  for (let k = 0; k < 60; k++) {
    car.start = was + rd() * (car.way ? 400 : L); Traffic.put(car, race.time, there); const g = mod(there.s - r.s, L);
    if (g > (back ? 100 : 40) && g < (back ? 220 : 110) && Math.abs(there.d) < Track.at(there.s).half && race.racers.every(u => { const q = mod(there.s - u.s, L); return u === r || q > 60 && q < L - 25; })) { Traffic.put(car, race.time); return; }
  }
  car.start = was;
}
const inWall = r => { const w = Track.sides({ i: r.idx, s: r.s, d: r.d, half: Track.at(r.s).half, up: !!r.up }); return r.d > w.hi - 1.36 || r.d < w.lo + 1.36; };
/* About to run into something? Then ask the 150cc planner, now and then, what it would do: [1, steer, drift] */
const PLAIN = IN - 26;
function advise(race, r, buf, o, to) {
  let risk = false; for (let k = 0; k < 4; k++) { const q = o + PLAIN + k * 5; if (buf[q] && buf[q + 1] < 0.57 && Math.abs(buf[q + 3]) < 1.25) risk = true; }
  if (!risk || r.spin > 0 || rd() > order.ask) return;
  const keep = { ...r.input }, { hn, plan } = r.ai; r.ai.hn = 0; Planner.think(race, r);
  buf[to] = 1; buf[to + 1] = r.input.steer; buf[to + 2] = r.input.drift ? 1 : 0; Object.assign(r.input, keep); r.ai.hn = hn; r.ai.plan = plan;
}
/* How surely it is about to run into something, going on as it is. Lining up with a lorry costs at once, steering clear of it pays that back:
   so it need not find out from the crash. After a crash nothing is paid back */
function risk(r, buf, o) {
  let worst = 0; if (r.spin > 0 || r.safe > 0) return 0;
  for (let k = 0; k < 4; k++) { const q = o + PLAIN + k * 5; if (buf[q]) worst = Math.max(worst, Math.min(1, Math.max(0, (1.3 - Math.abs(buf[q + 3])) / 0.5)) * Math.min(1, Math.max(0, 1.15 - buf[q + 1] * 3 / 1.6))); }
  return worst;
}
function dodge(env, buf, row, to) {                               // to: where the rewards of the step that led here are; none for the first
  for (const r of env.race.racers) if (env.live[r.id]) { const m = env.mem[r.id], now = risk(r, buf, row + r.id * ROW); if (to != null && !m.hit) buf[to + r.id] -= order.rewards.dodge / 2.25 * (0.99 * now - (m.risk || 0)); m.risk = now; m.hit = false; }
}
const envs = [];
function roll(o) {
  order = o; rd ||= G.rng(o.seed); if (o.teacher) Object.assign(Planner.P, o.teacher); setWeights(o.weights, o.sizes);
  const { T, n: E, std } = o, one = (T + 1) * R * ROW + T * R * 7 + R, out = new Float32Array(E * one), stat = {};
  while (envs.length < E) { const e = {}; envs.push(e); reset(e); e.left = rd() * e.left | 0; }
  for (let e = 0; e < E; e++) {
    const env = envs[e], base = e * one, acts = base + (T + 1) * R * ROW, rews = acts + T * R * 3;
    if (env.left <= 0) reset(env); else Track.use(env.map); env.left -= T;
    const { race } = env, S = stat[env.map] ||= { n: 0, prog: 0, rail: 0, spin: 0, stun: 0, near: 0, rew: 0 };
    for (let t = 0; t < T; t++) {
      const row = base + t * R * ROW; see(env, out, row); dodge(env, out, row, t ? rews + (t - 1) * R : null);
      for (const r of race.racers) if (env.live[r.id]) {
        F.set(out.subarray(row + r.id * ROW, row + r.id * ROW + IN), 0); const y = infer(), a = acts + (t * R + r.id) * 3;
        const m = env.mem[r.id], hold = order.hold || 0; m.lean = hold * (m.lean ?? gauss()) + Math.sqrt(1 - hold * hold) * gauss();   // noise that lasts a while tries a whole swerve, not just a twitch
        const s = F[y] + std * m.lean, dr = rd() < 1 / (1 + Math.exp(-F[y + 1])) ? 1 : 0, br = rd() < 1 / (1 + Math.exp(-F[y + 2])) ? 1 : 0;
        out[a] = s; out[a + 1] = dr; out[a + 2] = br; if (order.ask) advise(race, r, out, row + r.id * ROW, rews + T * R + (t * R + r.id) * 3); Neural.press(r, s, !!dr, !!br);
        if (env.apart && rd() < (order.dense || 0)) meet(race, r);
        if (env.apart && rd() < 1 / 260) { surprise(race, r); env.mem[r.id].spin = r.spin > 0; env.mem[r.id].stun = r.stun > 0; }
        if (t % 40 === 0) r.taught = rd() < order.teach;
      }
      const rail = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (let k = 0; k < 3; k++) { Race.step(race); if (!k && order.teach != null) for (const r of race.racers) if (env.live[r.id]) out.set(r.label, acts + (t * R + r.id) * 3);
        race.racers.forEach((r, i) => { if (env.live[i] && inWall(r) && !(r.lost > 0)) rail[i]++; }); }
      race.fx.length = race.events.length = race.honks.length = 0;
      const close = race.racers.map(r => { let c = 0; if (!env.apart) for (const u of race.racers) if (u !== r && Math.abs(u.x - r.x) < 4.5 && Math.abs(u.z - r.z) < 4.5 && Math.abs(u.y - r.y) < 3) c += Math.max(0, 1 - Math.hypot(u.x - r.x, u.z - r.z) / 4.5); return c; });
      for (const r of race.racers) if (env.live[r.id]) {
        const m = env.mem[r.id], go = r.progress - m.p, spin = r.spin > 0 && !m.spin, stun = r.stun > 0 && !m.stun, box = r.roll > 0 && !m.roll;
        const w = o.rewards, wig = Math.abs(r.input.steer - m.steer); let rew = go / 2.25 - 1 - w.rail * rail[r.id] - w.spin * spin - w.stun * stun - w.near * close[r.id] + w.box * box - w.wig * wig;
        const wo = worth(r); rew += w.shape * (0.99 * wo - (m.worth ?? wo)) / 2.25; m.worth = wo; rew = Math.max(-8, Math.min(8, rew)); out[rews + t * R + r.id] = rew;
        S.n++; S.prog += go; S.rail += rail[r.id]; S.spin += spin; S.stun += stun; S.near += close[r.id]; S.rew += rew;
        m.hit = spin; m.p = r.progress; m.steer = r.input.steer; m.spin = r.spin > 0; m.stun = r.stun > 0; m.roll = r.roll > 0;
      }
    }
    see(env, out, base + T * R * ROW); dodge(env, out, base + T * R * ROW, rews + (T - 1) * R); out.set(env.live.map(q => q * (env.apart ? 1 : race.boxes.length ? 3 : 2)), rews + T * R * 4);      // what kind of race it was
  }
  fs.writeFileSync(o.out, Buffer.from(out.buffer)); return stat;
}
require('readline').createInterface({ input: process.stdin }).on('line', l => { const q = JSON.parse(l); console.log(JSON.stringify(q.info ? { IN, EX } : roll(q))); });
