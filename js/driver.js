/* The rivals' brain: a small neural network that sees roughly what a player sees (road ahead, own kart,
   boost strips, nearby karts, bananas, rockets, item boxes) and presses the same controls: steer, brake, drift. No extra speed, no catch-up.
   The weights in brain.js were trained offline on simulated races with this exact code and physics. */
{
  const { wrapAngle } = Track;
  let pts, N, L, pads;
  Track.follow(t => { ({ pts, N, L, pads } = t); });
  const LOOK = [4, 9, 15, 22, 31, 41, 53, 68], NEAR = 4;          // road samples ahead (2 m each); karts noticed
  const BASE = 24 + LOOK.length, INPUTS = BASE + NEAR * 4 + 16, HIDDEN = 48, OUT = 3, EVERY = 3;
  const SIZE = INPUTS * HIDDEN + HIDDEN + HIDDEN * OUT + OUT;
  const obs = new Float64Array(INPUTS), hid = new Float64Array(HIDDEN), out = new Float64Array(OUT);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  function observe(race, r) {
    // It learned on roads of one kind. In the field its path is shown to it as such a road, with the open ground either side left out
    const path = Track.field ? Ways.line(race, r, r.s) : null, open = path != null, turn = (s, d) => Math.atan((Ways.line(race, r, s + 4) - d) / 4);
    const veer = open ? turn(r.s, path) : 0, off = open ? path : 0, half = open ? 9 : pts[r.idx].half;
    const here = pts[r.idx], err = wrapAngle(r.h - here.h - veer), st = r.stats;
    let n = 0;
    obs[n++] = (r.d - off) / (half - 1.3); obs[n++] = Math.sin(err); obs[n++] = Math.cos(err); obs[n++] = Math.sin(r.vh - r.h) * 3;
    obs[n++] = (r.v - 45) / 15; obs[n++] = r.steer; obs[n++] = r.drift; obs[n++] = r.drift ? 1 : 0;
    obs[n++] = r.charge / 2; obs[n++] = r.charge > Race.K.DRIFT_ONE ? 1 : 0; obs[n++] = r.charge > Race.K.DRIFT_TWO ? 1 : 0;
    obs[n++] = clamp(r.boost, 0, 1.3); obs[n++] = r.boost > 0 ? 1 : 0;
    for (const k of LOOK) { const p = pts[(r.idx + k) % N]; let bend = p.h - here.h - veer; if (open) { const d = Ways.line(race, r, p.s); bend += d == null ? 0 : turn(p.s, d); } obs[n++] = wrapAngle(bend) * 1.5; }
    let a = null, b = null, ga = 1e9, gb = 1e9;                    // next two boost strips
    for (const p of pads) { if (p.aside && Math.abs(p.d - r.d) > 9) continue; let g = p.s - r.s - 3; if (g < 0) g += L; if (g < ga) { b = a; gb = ga; a = p; ga = g; } else if (g < gb) { b = p; gb = g; } }
    const na = Math.max(0, 1 - ga / 150), nb = Math.max(0, 1 - gb / 400);
    obs[n++] = na; obs[n++] = ((a.d - r.d) / 8) * na; obs[n++] = nb; obs[n++] = ((b.d - off) / 6) * nb; obs[n++] = Math.max(0, 1 - ga / 40) * (a.d - r.d) / 4;
    obs[n++] = (st.speed - 1) * 25; obs[n++] = (st.accel - 1) * 8; obs[n++] = (st.handling - 1) * 8; obs[n++] = st.weight - 1;
    obs[n++] = Math.max(0, 1 - race.time / 3); obs[n++] = r.bump > 0 ? 1 : 0;
    // nearest karts, closest first
    const seen = race.racers.length > 1 ? race.racers.filter(o => o !== r && Math.abs(gapTo(r, o)) < 30).sort((p, q) => Math.abs(gapTo(r, p)) - Math.abs(gapTo(r, q))) : [];
    for (let i = 0; i < NEAR; i++) {
      const o = seen[i], g = o ? gapTo(r, o) : 0, w = o ? 1 - Math.abs(g) / 30 : 0;
      obs[n++] = w * Math.sign(g); obs[n++] = o ? clamp((o.d - r.d) / 4, -2.5, 2.5) * w : 0; obs[n++] = o ? Math.max(0, 1 - Math.abs(o.d - r.d) / 4) * Math.max(0, 1 - Math.abs(g) / 14) * Math.sign(o.d - r.d || 1) : 0; obs[n++] = o ? ((o.v - r.v) / 15) * w : 0;
    }
    // own state under pressure
    obs[n++] = r.draft; obs[n++] = r.stun > 0 ? 1 : 0; obs[n++] = (r.kx * Math.cos(here.h) - r.kz * Math.sin(here.h)) / 8;
    // the three nearest things on the road ahead that would spin us out, then the nearest rocket coming from behind
    const at0 = n; while (n < at0 + 11) obs[n++] = 0;
    let rear = 40;
    const threat = (g, side) => {
      const w = 1 - g / 60;
      let k = 0; while (k < 3 && obs[at0 + k * 3] >= w) k++;
      if (k === 3) return;
      for (let j = 8; j >= k * 3 + 3; j--) obs[at0 + j] = obs[at0 + j - 3];
      obs[at0 + k * 3] = w; obs[at0 + k * 3 + 1] = clamp(side / 4, -2, 2) * w; obs[at0 + k * 3 + 2] = Math.max(0, 1 - Math.abs(side) / 3) * w * (side < 0 ? -1 : 1);
    };
    for (const it of race.items) {
      if (it.kind === 'lob' || it.kind === 'ball') continue;       // red rockets and cannonballs: nobody is trained on them yet
      const g = gapTo(r, it), own = it.owner === r.id && it.age < 2;
      if (own || g > 60 || g < -40 || r.safe > 1.2 || r.star > 1.2) continue;
      if (g < 0) { if (it.kind === 'rocket' && -g < rear) { rear = -g; obs[at0 + 9] = 1 + g / 40; obs[at0 + 10] = clamp((it.d - r.d) / 4, -2, 2) * (1 + g / 40); } continue; }
      threat(g, it.d - r.d);
    }
    // It has never met traffic, so a vehicle is shown to it as what it knows: a banana, as far off in time and as hard to get round
    if (r.safe < 1.2 && !(r.star > 1.2)) for (const car of race.traffic) {
      const g = (gapTo(r, car) - (car.cow ? car.wide : car.long) / 2 - 1) * r.v / Math.max(8, r.v - (car.flow ?? car.speed));
      if (g > -car.long && g < 60) threat(Math.max(0, g), (car.d - r.d) * 3 / ((car.cow ? car.long : car.wide) / 2 + 2.4));
    }
    // nearest live item box in the next row, only while empty-handed
    let bg = 80, bd = 0;
    if (race.boxes.length && !r.held && r.roll <= 0) for (const b of race.boxes) {
      const g = gapTo(r, b); if (g < 0 || b.wait > g / 50) continue;
      if (g < bg - 1 || (g < bg + 1 && Math.abs(b.d - r.d) < Math.abs(bd))) { bg = g; bd = b.d - r.d; }
    }
    obs[n++] = 1 - bg / 80; obs[n++] = clamp(bd / 4, -2, 2) * (1 - bg / 80);
    return obs;
  }
  const gapTo = (r, o) => { const g = o.s - r.s; return g > L / 2 ? g - L : g < -L / 2 ? g + L : g; };

  function infer(w, x) {
    let k = 0;
    for (let h = 0; h < HIDDEN; h++) { let s = w[k++]; for (let i = 0; i < INPUTS; i++) s += w[k++] * x[i]; hid[h] = Math.tanh(s); }
    for (let o = 0; o < OUT; o++) { let s = w[k++]; for (let h = 0; h < HIDDEN; h++) s += w[k++] * hid[h]; out[o] = s; }
    return out;
  }

  /* The network was trained without traffic, so going round a vehicle right ahead is a hand-written reflex; it has the wheel the rest of the time */
  function swerve(race, r) {
    const drifting = Math.sin(r.vh - pts[r.idx].h) * r.v, bound = clamp(r.d + drifting * 0.45, 2 - pts[r.idx].half, pts[r.idx].half - 2), lane = Traffic.dodge(race, r, bound, 2.1, 0);
    if (lane === bound && !(r.ai.soon < 0.8) || r.star > 1) return false;      // eye to eye with something in two-way traffic it keeps the wheel until past
    if (r.ai.soon != null) { Highway.careful(r); return true; }
    const t = Track.point(r.s + 9 + r.v * 0.28, lane);
    r.input.steer = clamp(wrapAngle(Math.atan2(t.x - r.x, t.z - r.z) - r.h) * 3.4, -1, 1); r.input.drift = r.input.brake = false;
    return true;
  }

  function think(race, r) {
    const { ai, input } = r;
    if (ai.mind === 'original') { Original.think(race, r); return; }
    if (ai.mind === 'cruiser') { Cruiser.think(race, r); return; }
    if (ai.mind === 'planner') { Planner.think(race, r); return; }
    input.gas = true;
    if (Ways.line(race, r, r.s) != null && (Ways.tight(r) || Ways.nearRamp(r))) { Ways.follow(race, r); return; }   // tighter than anything it has met
    if (race.traffic.length && swerve(race, r)) return;
    if (ai.tick++ % EVERY) return;                                 // 20 decisions a second
    const y = infer(ai.mind || globalThis.Brain, observe(race, r));
    input.steer = clamp(y[0], -1, 1);
    input.drift = y[1] > 0;
    input.brake = y[2] > 1;
  }

  globalThis.Driver = { think, observe, infer, INPUTS, HIDDEN, OUT, SIZE, BASE };
}
