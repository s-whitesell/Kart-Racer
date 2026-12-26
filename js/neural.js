/* The second neural driver: a network for each course, trained there with everything it has on the road. It presses the same
   buttons as a player (steer, brake, drift), twenty times a second, and does all the driving itself. No extra speed, no catch-up.
   What it is told is what can be seen from the kart: its own state, how the road and its walls run on ahead, boost strips, item boxes, karts,
   whatever is in the way in each lane by the time it gets there, and the ground. ways.js picks its route, tactics.js uses its items.
   A mind is made by load() from the numbers in brain-2.js. Loads after race.js. */
{
  const { wrapAngle, mod } = Track, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const EVERY = 3, OUT = 3;                                        // ticks between decisions; steer, drift, brake
  const LOOK = [2, 5, 8, 12, 16, 21, 27, 34, 42, 52];              // samples of the road ahead, 2 m each
  const LANES = [-14, -10, -7, -5, -3.2, -1.6, 0, 1.6, 3.2, 5, 7, 10, 14];     // metres left of the kart in which danger is looked for
  const FAR = [8, 18, 32, 50], ACROSS = [-9, -4.5, 0, 4.5, 9];      // where the ground is looked at: metres ahead, metres left
  const PADS = 3, KARTS = 4, NEAREST = 4, SOON = 3;                 // boost strips, karts and dangers noticed; seconds ahead that count
  const BOX = 4;                                                   // metres to the side a box may be to be worth it
  const INPUTS = 36 + LOOK.length * 5 + PADS * 3 + LANES.length + NEAREST * 4 + 4 + KARTS * 5 + 4 + 5 + 12 + FAR.length * ACROSS.length + 2 * ACROSS.length + KARTS * 3 + LANES.length + KARTS * 8 + NEAREST * 5 + 6;

  /* How often to go which way, from timing them all: alleys by their number, and paths through the field by weight */
  const ROUTES = {
    canyon: { alley: [0.7, 0.85, 0.9] }, tokyo: { alley: [0.25] },
    bayou: { alley: [0.1], path: [1.5, 0.5, 5] },
  };

  let pts, N, L, pads, field, shelf, soil, at, sides;
  const soils = {};
  Track.follow(t => {
    ({ pts, N, L, pads, field, shelf, at, sides } = t);
    soil = field && (soils[t.id] ||= pts.map(p => (field.along(p.s) < 1 ? Float32Array.from({ length: 128 }, (_, k) => [0, 0.3, 1][Track.ground(p.s, k - 63.5)]) : null)));
  });
  /* How fast somebody is turning, seen from the road */
  const yaw = o => (o.spin > 0 ? 0 : o.drift ? o.drift * (0.95 + 0.62 * o.steer * o.drift) : o.steer * 1.36) * o.stats.handling * (1 - 0.22 * clamp(o.v / 60, 0, 1)) - o.v * pts[o.idx].k;
  const gapTo = (r, s) => { const g = s - r.s; return g > L / 2 ? g - L : g < -L / 2 ? g + L : g; };

  /* ----- what is in the way: called with seconds until we meet, metres left of the centre then, half its width, and how bad it is ----- */
  const then = {}, lanes = new Float64Array(LANES.length), worst = Array.from({ length: NEAREST }, () => ({ w: 0, t: 0, off: 0, half: 0, bad: 0 }));
  const HORIZON = [0.7, 1.4, 2.4], shut = HORIZON.map(() => new Uint8Array(57));      // lanes half a metre apart, 14 m either way, that are shut within so many seconds
  let own = 0;                                                     // our own d
  function danger(t, d, half, bad) {
    if (t > SOON) return;
    const w = 1 / (1 + 1.5 * Math.max(0, t)), off = d - own, reach = half + 1.6;
    for (let i = 0; i < LANES.length; i++) { const hit = w * bad * clamp(1 + reach - Math.abs(LANES[i] - off), 0, 1); if (hit > lanes[i]) lanes[i] = hit; }
    if (bad > 0.5) for (let h = 0; h < HORIZON.length; h++) if (t < HORIZON[h]) for (let i = Math.max(0, Math.ceil((off - reach + 14) * 2)), e = Math.min(56, Math.floor((off + reach + 14) * 2)); i <= e; i++) shut[h][i] = 1;
    if (Math.abs(off) > 16 + half) return;
    let k = NEAREST; while (k > 0 && worst[k - 1].w < w) k--;
    if (k === NEAREST) return;
    const o = worst.pop(); o.w = w; o.t = Math.max(0, t); o.off = off; o.half = half; o.bad = bad; worst.splice(k, 0, o);
  }
  function look(race, r) {
    own = r.d; lanes.fill(0); for (const o of worst) o.w = 0; for (const q of shut) q.fill(0);
    const v = Math.max(10, r.v), proof = Math.max(r.safe, r.star);   // nothing can hurt us for this long
    const add = (t, d, half, bad) => { if (t >= proof - 0.1) danger(t, d, half, bad); };
    for (const car of race.traffic) {
      if (car.toss > 0 || car.hop > 0) continue;
      const g = gapTo(r, car.s), closing = v - (car.flow ?? car.speed), long = car.cow ? car.wide : car.long;
      if (g < -long / 2 - 2 || g > 190 || closing < 1 && g > long / 2 + 4) continue;
      const t = Math.max(0, g - long / 2 - 1.4) / Math.max(4, closing); if (t > SOON) continue;
      Traffic.put(car, race.time + t, then);
      if (Math.abs(then.d) > 200) continue;                        // out of sight
      const lean = Math.abs(Math.sin(then.h - pts[then.i].h));
      const clear = (g + long / 2 + 2) / Math.max(0.5, closing);     // one we are stuck against is still there when we can be hurt again
      if (clear >= proof - 0.1) danger(t, then.d, car.cow ? car.long / 2 : (car.wide + lean * (car.long - car.wide)) / 2, car.soft ? 0.4 : 1);
    }
    for (const it of race.items) {
      if (it.kind === 'lob') { const t = it.fly - it.age, g = gapTo(r, it.s) - v * t; if (Math.abs(g) < 12 && !(r.shield > t)) add(t, it.d, Race.K.BLAST - Math.max(0, Math.abs(g) - 4) * 0.5, 1); continue; }
      if (it.kind === 'banana' ? it.owner === r.id && it.age < 2 : it.owner === r.id && it.age < 0.5 || r.shield > 0) continue;
      const g = gapTo(r, it.s); if (g < -1 || g > 150) continue;
      const closing = it.kind === 'banana' ? v : v - Math.hypot(it.vx, it.vz) * Math.cos(it.h - pts[it.idx].h); if (closing < 1) continue;
      add(g / closing, it.d, 0.9, 1);
    }
    if (race.fires.length || race.items.length) for (const f of Race.burning(race, r)) add(f.in, f.d, Race.K.NAPALM_R, 1);
    if (Track.bombs) for (const b of Elements.bombs(race.time)) {
      const g = gapTo(r, b.s); if (g < -3 || g > 150) continue;
      const t = Math.max(0, g) / v, age = b.age + t; if (age > -0.15 && age < Elements.BURN + 0.15) add(t, b.d, Elements.HOT, 1);
    }
    if (Track.hazard) for (const b of Track.hazard.bumpers) { const g = gapTo(r, b.s); if (g > -2 && g < 150) add(Math.max(0, g) / v, Track.hazard.bumperAt(b, race.time + Math.max(0, g) / v), b.r, 0.6); }
    if (Track.posts) for (const p of Track.posts) { const g = gapTo(r, p.s); if (g > -2 && g < 130 && Math.abs(p.d - own) < 20) danger(Math.max(0, g) / v, p.d, p.r, 0.7); }
    if (Track.canyon) { const e = Track.canyon.devil(race.time), g = gapTo(r, e.s); if (g > -8 && g < 150) { const t = Math.max(0, g) / v; add(t, Track.canyon.devil(race.time + t).d, 6, 0.4); } }
  }

  /* A crossing where trains run: how far on it is, and whether a train is on it so many seconds from now */
  function crossing(race, r) {
    if (Track.hazard) return { gap: Track.hazard.train && 808 - 3 - r.s, on: t => Track.hazard.blocks(race.time + t, 2) };
    if (Track.canyon) return { gap: Ways.inAlley(r) || r.ai.alley && r.s < Track.canyon.CROSS ? -1 : Track.canyon.CROSS - 4 - r.s, on: t => Track.canyon.blocked(race.time + t, race.time + t + 0.1) };
    return null;
  }

  const spot = { i: 0, s: 0, d: 0, half: 0, up: false }, near = [];
  /* Fills x from index n on with what this racer sees */
  function observe(race, r, x, n = 0) {
    const end = n + INPUTS, here = pts[r.idx], K = Race.K, st = r.stats, v = Math.max(10, r.v);
    const way = Ways.line(race, r, r.s);                           // the route's place across the road, null where there is no choice
    const walls = (i, d) => { const p = pts[i]; spot.i = i; spot.s = p.s; spot.d = d; spot.half = p.half; spot.up = !!r.up; return sides(spot); };
    let w = walls(r.idx, r.d); const left = w.hi - r.d, right = r.d - w.lo;
    // the kart
    x[n++] = clamp(left / 12, 0, 2.5); x[n++] = clamp(right / 12, 0, 2.5); x[n++] = clamp(1 - (left - 1.3) / 4, 0, 1); x[n++] = clamp(1 - (right - 1.3) / 4, 0, 1);
    const err = wrapAngle(r.h - here.h); x[n++] = Math.sin(err); x[n++] = Math.cos(err); x[n++] = Math.sin(r.vh - r.h) * 3; x[n++] = Math.sin(r.vh - here.h) * r.v / 15;
    x[n++] = (r.v - 45) / 15; x[n++] = r.steer; x[n++] = r.drift; x[n++] = r.drift ? 1 : 0; x[n++] = r.charge / 2; x[n++] = r.charge > K.DRIFT_ONE ? r.drift : 0; x[n++] = r.charge > K.DRIFT_TWO ? r.drift : 0; x[n++] = r.charge > K.DRIFT_ONE ? 1 : 0;
    x[n++] = clamp(r.boost, 0, 1.5); x[n++] = r.boost > 0 ? 1 : 0; x[n++] = r.star > 0 ? Math.min(1, r.star / 2) : 0; x[n++] = r.shield > 0 ? 1 : 0; x[n++] = r.draft; x[n++] = r.stun > 0 ? 1 : 0; x[n++] = r.spin > 0 ? 1 : 0; x[n++] = r.safe > 0 ? 1 : 0;
    x[n++] = (r.kx * Math.cos(here.h) - r.kz * Math.sin(here.h)) / 8; x[n++] = r.slick ? 1 : 0; x[n++] = r.soil ? r.soil / 2 : 0; x[n++] = r.wet ? 1 : 0; x[n++] = r.leap || r.fly || r.high > 0.3 ? 1 : 0; x[n++] = r.up ? 1 : 0;
    x[n++] = (st.speed - 1) * 25; x[n++] = (st.accel - 1) * 8; x[n++] = (st.handling - 1) * 8; x[n++] = st.weight - 1; x[n++] = Math.max(0, 1 - race.time / 3); x[n++] = clamp(r.rail * 3, 0, 1);
    // the road ahead: where it turns, its walls beside our route, and the route
    for (const k of LOOK) {
      const i = (r.idx + k) % N, p = pts[i], to = way == null && !field ? null : Ways.line(race, r, p.s), d = to ?? clamp(r.d, 2 - p.half, p.half - 2); w = walls(i, d);
      x[n++] = wrapAngle(p.h - r.vh) * 1.5; x[n++] = clamp((w.hi - r.d) / 15, -2, 3); x[n++] = clamp((r.d - w.lo) / 15, -2, 3); x[n++] = to == null ? 0 : 1; x[n++] = to == null ? 0 : clamp((to - r.d) / 8, -3, 3);
    }
    // the next boost strips within reach; so are the beads behind a carnival float, which moves
    near.length = 0;
    const strip = (g, d, s) => { if (g < -3 || g > 160) return; const to = way == null && !field ? null : Ways.line(race, r, s); if (Math.abs(d - (to ?? r.d)) > (to == null ? 16 : 6)) return; near.push([g, d]); };
    for (const p of pads) if (!(shelf && shelf.above(p.s, p.d) !== !!r.up && p.s > shelf.from && p.s < shelf.to)) strip(gapTo(r, p.s), p.wide > 3.4 ? clamp(r.d, p.d - p.wide + 3.4, p.d + p.wide - 3.4) : p.d, p.s);      // of a wide one, the part straight ahead or nearest
    if (globalThis.Bayou && Track.movers) for (const car of race.traffic) if (car.kind === 'float' && !(car.toss > 0)) { const g = gapTo(r, car.s - Bayou.BEADS.back); if (g > -2 && g < 90 && v > car.flow + 3) strip(g * v / (v - car.flow), car.d, car.s); }
    near.sort((a, b) => a[0] - b[0]);
    for (let k = 0; k < PADS; k++) { const q = near[k]; if (q) { const c = 1 - Math.max(0, q[0]) / 160; x[n++] = c; x[n++] = clamp((q[1] - r.d) / 8, -2, 2) * c; x[n++] = clamp((q[1] - r.d) / 4, -2, 2) * Math.max(0, 1 - Math.max(0, q[0]) / 40); } else { x[n++] = 0; x[n++] = 0; x[n++] = 0; } }
    // dangers, by lane and one by one
    look(race, r);
    const threats = worst, soon = (r.idx + 8) % N, edge = pts[soon].half - 2, rim = walls(soon, clamp(r.d, -edge, edge)), room = [rim.lo - r.d + 1.6, rim.hi - r.d - 1.6];
    for (let i = 0; i < LANES.length; i++) x[n++] = lanes[i];
    for (const o of worst) { x[n++] = o.w; x[n++] = clamp(o.off / 6, -2.5, 2.5) * o.w; x[n++] = o.w && clamp(1 - Math.abs(o.off) / (o.half + 2.5), 0, 1) * o.w * (o.off < 0 ? -1 : 1); x[n++] = o.w * o.bad * o.half / 2; }
    n += 4;                                                        // free
    // the nearest karts
    near.length = 0;
    for (const o of race.racers) if (o !== r) { const g = gapTo(r, o.s); if (g > -14 && g < 34 && Math.abs(o.y - r.y) < 4) near.push([Math.abs(g), g, o]); }
    near.sort((p, q) => p[0] - q[0]); const pack = near.slice(0, KARTS);
    for (let k = 0; k < KARTS; k++) {
      const q = near[k]; if (!q) { for (let j = 0; j < 5; j++) x[n++] = 0; continue; }
      const [, g, o] = q, c = 1 - Math.abs(g) / 34, side = o.d - r.d; x[n++] = c * (g < 0 ? -1 : 1); x[n++] = clamp(side / 4, -2.5, 2.5) * c; x[n++] = Math.max(0, 1 - Math.abs(side) / 4) * Math.max(0, 1 - Math.abs(g) / 14) * (side < 0 ? -1 : 1); x[n++] = (o.v - r.v) / 15 * c; x[n++] = o.star > 0 ? c : 0;
    }
    // item boxes nearly in front, only for empty hands: going out of the way for one costs more than it brings
    let g1 = 80, d1 = 0, g2 = 80, d2 = 0;
    if (!r.held && r.roll <= 0) for (const box of race.boxes) {
      const g = gapTo(r, box.s); if (g < 0 || g > 80 || box.wait > g / v || Math.abs(box.d - r.d) > BOX) continue;
      const c = g + Math.abs(box.d - r.d) * 0.5, side = box.d - r.d; if (c < g1) { g2 = g1; d2 = d1; g1 = c; d1 = side; } else if (c < g2) { g2 = c; d2 = side; }
    }
    x[n++] = 1 - g1 / 80; x[n++] = clamp(d1 / 4, -2, 2) * (1 - g1 / 80); x[n++] = 1 - g2 / 80; x[n++] = clamp(d2 / 4, -2, 2) * (1 - g2 / 80);
    // a railway crossing, and geysers: on or off as we get there
    const rail = crossing(race, r);
    if (rail && rail.gap > 0 && rail.gap < 130) { const t = rail.gap / v; x[n++] = 1 - rail.gap / 130; for (const u of [-0.3, 0.05, 0.4, 0.9]) x[n++] = rail.on(Math.max(0, t + u)) ? 1 : 0; } else n += 5;
    for (let k = 0; k < 3; k++) {
      const q = shelf && !r.up && Track.geysers ? Track.geysers[k] : null, g = q ? q[0] - r.s : -1; if (!q || g < -2 || g > 130) { n += 4; continue; }
      const c = 1 - Math.max(0, g) / 130, t = race.time + Math.max(0, g) / v, u = mod(t - q[2], Elements.ROUND) / Elements.ROUND * 2 * Math.PI; x[n++] = clamp((q[1] - r.d) / 8, -2.5, 2.5) * c; x[n++] = Elements.vent(q, t).on ? c : 0; x[n++] = Math.sin(u) * c; x[n++] = Math.cos(u) * c;
    }
    // the ground: soft or wet, and icy
    const sea = Track.surf, icy = Track.slick;
    if (soil && (field.along(r.s) < 1 || field.along(r.s + 50) < 1) || sea && r.s > sea.from - 50 && r.s < sea.to) for (const f of FAR) {
      const i = (r.idx + (f >> 1)) % N; for (const e of ACROSS) { const d = r.d + e; x[n++] = soil ? (soil[i] ? soil[i][clamp(d + 64, 0, 127) | 0] : 0) : Elements.wetAt(pts[i].s, d, race.time + f / v) ? 1 : 0; }
    } else n += FAR.length * ACROSS.length;
    if (icy) for (const f of [6, 22]) for (const e of ACROSS) x[n++] = Elements.slickAt(r.s + f, r.d + e) ? 1 : 0; else n += 2 * ACROSS.length;
    // are we about to touch one of those karts, and on which side? And in which lanes we would run into somebody slower
    const along = r.v * Math.cos(r.vh - here.h), aside = r.v * Math.sin(r.vh - here.h); lanes.fill(0);
    for (let k = 0; k < KARTS; k++) {
      const q = pack[k]; if (!q) { n += 3; continue; }
      const [, g, o] = q, turn = o.vh - pts[o.idx].h, vg = o.v * Math.cos(turn) - along, across = o.v * Math.sin(turn), vs = across - aside, side = o.d - r.d;
      const t = clamp(-(g * vg + side * vs) / (vg * vg + vs * vs + 0.01), 0, 1.5), miss = Math.hypot(g + vg * t, side + vs * t), close = clamp(1.8 - miss / 2.7, 0, 1) * (1 - t / 1.5);
      x[n++] = clamp(vs / 8, -2.5, 2.5) * (1 - Math.abs(g) / 34); x[n++] = close; x[n++] = close * clamp(side + vs * t, -1, 1);
      if (g > 0.5 && vg < 0) { const meet = Math.max(0, g - 2.7) / -vg; if (meet < 2) for (let i = 0; i < LANES.length; i++) { const hit = clamp(3.9 - Math.abs(LANES[i] - side - across * Math.min(meet, 0.6)), 0, 1) / (1 + 1.5 * meet); if (hit > lanes[i]) lanes[i] = hit; } }
    }
    for (let i = 0; i < LANES.length; i++) x[n++] = lanes[i];
    // somebody drifting comes round in a curve: where they will be, seen from us, if we both turn on as we do now
    const bend = yaw(r) / 2;
    for (let k = 0; k < KARTS; k++) {
      const q = pack[k]; if (!q) { n += 8; continue; }
      const [, g, o] = q, c = 1 - Math.abs(g) / 34, turn = o.vh - pts[o.idx].h, vg = o.v * Math.cos(turn), vs = o.v * Math.sin(turn), by = yaw(o) / 2; x[n++] = o.drift * c; x[n++] = o.spin > 0 ? c : 0;
      for (const t of [0.25, 0.5, 0.8]) {
        const dg = g + (vg - along) * t - (vs * by - aside * bend) * t * t, ds = o.d - r.d + (vs - aside) * t + (vg * by - along * bend) * t * t, near = clamp(2 - Math.hypot(dg, ds) / 2.7, 0, 1);
        x[n++] = near * (ds < 0 ? -1 : 1); x[n++] = clamp(ds / 4, -2, 2) * clamp(1.5 - Math.abs(dg) / 6, 0, 1);
      }
    }
    // the dangers once more, plainly: when, how far to the side, and by how much we miss if we go on like this
    for (const o of threats) {
      if (!o.w) { n += 5; continue; }
      const miss = clamp((o.off - clamp(aside, -20, 20) * Math.min(o.t, 1.2)) / (o.half + 1.6), -3, 3); x[n++] = 1; x[n++] = o.t / SOON; x[n++] = clamp(o.off / 5, -2.5, 2.5); x[n++] = miss; x[n++] = Math.max(0, 1 - Math.abs(miss)) * (miss < 0 ? -1 : 1);
    }
    // and how far to the nearest open lane, on the left and on the right
    for (const q of shut) for (const e of [1, -1]) { let k = 0; while (k <= 28 && (q[28 + e * k] || (e > 0 ? k / 2 > room[1] : -k / 2 < room[0]) && k)) k++; x[n++] = Math.min(k, 28) / 12; }
    if (n !== end) throw new Error('neural.js: ' + (n - end + INPUTS) + ' inputs, not ' + INPUTS);
  }

  /* ----- the network: layers of weights, each unit's bias first, tanh between them ----- */
  /* From the text in brain-2.js: for every input of a layer two bytes for its scale, then its weights, one byte each */
  function load({ sizes, data }) {
    const raw = Uint8Array.from(atob(data), c => c.charCodeAt(0)), num = new Int8Array(raw.buffer), layers = []; let k = 0;
    for (let l = 0; l + 1 < sizes.length; l++) {
      const from = sizes[l], to = sizes[l + 1], W = new Float32Array((from + 1) * to);
      for (let i = 0; i <= from; i++) { const scale = 2 ** ((num[k + 1] * 256 + raw[k]) / 256) / 127; k += 2; for (let o = 0; o < to; o++) W[i * to + o] = num[k++] * scale; }
      layers.push({ from, to, W, out: new Float32Array(to) });
    }
    return { free: true, layers };                                 // free: no hand-written helper touches its wheel
  }
  /* Several of them as one mind: a specialist for each course by its id, and `any` for all others */
  function team(files) { const nets = {}, get = id => nets[id] ||= load(files[id]); return { free: true, get layers() { return get(files[Track.id] ? Track.id : 'any').layers; } }; }
  function infer(mind, x) {
    const { layers } = mind;
    for (let l = 0; l < layers.length; l++) {
      const { from, to, W, out } = layers[l], last = l === layers.length - 1;
      for (let o = 0; o < to; o++) out[o] = W[o];
      for (let i = 0; i < from; i++) { const v = x[i]; if (v === 0) continue; const at = (i + 1) * to; for (let o = 0; o < to; o++) out[o] += W[at + o] * v; }
      if (!last) for (let o = 0; o < to; o++) out[o] = Math.tanh(out[o]);
      x = out;
    }
    return x;
  }

  const seen = new Float32Array(INPUTS);
  function press(r, steer, drift, brake) {
    const { input } = r; input.steer = clamp(steer, -1, 1); input.drift = drift; input.brake = brake && r.v > 2; input.gas = !input.brake;
  }
  function think(race, r) {
    if (r.ai.tick++ % EVERY) return;
    seen.fill(0); observe(race, r, seen); const y = infer(r.ai.mind, seen);
    press(r, y[0], y[1] > 0, y[2] > 0);
  }

  globalThis.Neural = { think, observe, infer, load, team, press, ROUTES, INPUTS, OUT, EVERY };
}
