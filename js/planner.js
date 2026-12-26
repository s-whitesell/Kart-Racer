/* The planning driver, behind every rival outside n150cc. Six times a second it imagines about two seconds of driving, trying
   combinations of the same buttons a player has on a copy of the kart physics, and starts on the best one found.
   It keeps clear of rails, karts, bananas and rockets. It always does its best; skill.js makes less able drivers of it. */
{
  const { wrapAngle } = Track;
  let pts, N, L, UX, UZ, LIMS, LINE, padAt, OPEN, PX, PZ, PS, PH, LEN;      // PX to LEN: the samples' x, z, s, h and len once more, in plain lists, which is a good deal quicker
  let line, veer, firm, star = false;                                     // the line being followed, its turn away from the road, how firmly it is kept to

  // H steps ahead of T ticks each, keeping the W best; the rest weigh speed, boost, drift charge, heading, rails and traffic.
  // waste: what a drift let go before it earns a boost costs. Without it they hop into drifts all the time and drop them again at the next plan
  const P = { H: 12, W: 14, T: 10, wv: 0.45, wb: 16, wc: 10, wh: 10.4, margin: 0.3, edge: 5, rail: 30, kart: 40, kr: 4.5, snake: 0, switch: 1.41, wl: 0.086, w9: 0, block: 45, wide: 0.9, way: 0.5, keep: 0.2, waste: 16 };
  const EDGE = 1.3, DT = 1 / 60, F = 16, MAXW = 64, MAXH = 40;
  const X = 0, Z = 1, HD = 2, VH = 3, V = 4, ST = 5, BO = 6, DR = 7, CH = 8, IX = 9, S = 10, D = 11, PR = 12, PEN = 13, J = 14, WARM = 15;
  const STEER = [-1, -0.5, 0, 0.5, 1], MODES = 3, A = STEER.length * MODES;   // modes: no drift, drift + release at the small boost, at the big one
  let cur = new Float64Array(MAXW * F), nxt = new Float64Array(MAXW * A * F);
  const from = new Uint8Array(MAXH * MAXW), did = new Uint8Array(MAXH * MAXW), kin = new Uint8Array(MAXW * A), act = new Uint8Array(MAXW * A), list = new Uint16Array(MAXW * A), keys = new Float64Array(MAXW);
  /* Open ground. What is under the wheels in the field, in squares of a metre by two: as Track.ground, or 3 for a pit that can be flown over
     from its ramp. And where a course has blocks: for every sample the gaps between them, as [lo, hi, how each moves per metre, turn of each] */
  function open(N, pts) {
    const { alley, blocks, lawns, field } = Track; if (!alley && !blocks && !field) return null;
    const under = (s, d) => (field.along(s) < 1 && field.ramps.some(m => s > m.s + m.long - 1 && s < m.s + m.long + m.pit[0] + 2 && Math.abs(d - m.d) < m.wide + 1) ? 3 : Track.ground(s, d));
    const soil = field && pts.map(p => (field.along(p.s) < 1 || lawns?.some(b => Track.edge(b, p.s)) ? Uint8Array.from({ length: 128 }, (_, k) => under(p.s, k - 63.5)) : null));
    const gaps = blocks && pts.map((p, i) => {
      if (i > N - 2 || !blocks.some(b => p.s > b.up[0][0] - 3 && p.s < b.up[b.up.length - 1][0] + 3)) return null;
      const list = [], next = pts[i + 1], slope = (a, b) => (Math.abs(b - a) < 2 * p.len ? (b - a) / p.len : 0); let d = -p.half + 0.5;
      while (d < p.half) {
        const w = { ...Track.sides({ i, s: p.s, d, half: p.half }) }, m = (w.lo + w.hi) / 2, n = Track.sides({ i: i + 1, s: next.s, d: m, half: next.half });
        list.push(w.lo + EDGE, w.hi - EDGE, slope(w.lo, n.lo), slope(w.hi, n.hi), w.lt, w.ht); d = w.hi; do d += 0.5; while (d < p.half && Track.sides({ i, s: p.s, d, half: p.half }).hi <= w.hi);
      }
      return Float64Array.from(list);
    });
    return { soil, gaps, sure: field?.sure ?? 47, ...(alley ? beside(N, pts, alley, field) : {}) };
  }
  /* Alleys: their walls beside every sample, and own(path, alleyway): the line by that path through the field, with or without the alleys */
  function beside(N, pts, alley, field) {
    const back = { lo: new Float64Array(N), hi: new Float64Array(N), apart: new Uint8Array(N) };
    pts.forEach((p, i) => { const d = alley.d[i]; if (d === d) { back.lo[i] = d - alley.wide + EDGE; back.hi[i] = d + alley.wide - EDGE; back.apart[i] = alley.apart(i) ? 1 : 0; } });
    const { aims } = Track, own = (path, alleyway) => Float64Array.from(pts, p => {
      const q = alleyway && alley.span(p.s);
      return q && p.s > q.from - 70 && p.s < q.to ? Ways.middle(p.s) : aims ? aims.at(path, p.s) : field && field.along(p.s + 25) < 1.1 ? field.trail(path, p.s) : NaN;
    });
    return { back, own, ready: {} };
  }
  /* This racer's way (ways.js) as a line to keep to, with its turn away from the road and how firmly to keep to it */
  function prepare(own) {                                          // NaN where any line will do
    const line = Float64Array.from(LINE), veer = new Float64Array(N), firm = new Float64Array(N).fill(P.wl);
    for (let i = 0; i < N; i++) { const a = own[i], b = own[(i + 1) % N]; if (a === a) { line[i] = a; firm[i] = P.way; if (b === b) veer[i] = Math.atan((b - a) / pts[i].len); } }
    return { line, veer, firm };
  }
  /* What the planner knows of a course: directions of the road, its rails and its shortest line */
  const known = {};
  function study({ pts, N, pads }) {
    const UX = new Float64Array(N), UZ = new Float64Array(N), LIMS = new Float64Array(N);
    for (let i = 0; i < N; i++) { const a = pts[i], b = pts[(i + 1) % N]; UX[i] = (b.x - a.x) / a.len; UZ[i] = (b.z - a.z) / a.len; LIMS[i] = a.half - EDGE; }
    const padAt = new Array(N).fill(null);
    for (const p of pads) for (let i = 0; i < N; i++) if (Math.abs(pts[i].s - p.s) < 7) padAt[i] = { s: p.s, d: p.d, cos: Math.cos(p.turn), sin: Math.sin(p.turn), wide: (p.wide || 3.4) - 0.2, also: padAt[i] };
    // shortest line round the lap (string pulled tight between the rails), used to judge where a plan ends up
    const LINE = new Float64Array(N);
    for (const st of [16, 8, 4, 2, 1]) {
      const id = []; for (let i = 0; i < N; i += st) id.push(i);
      const m = id.length;
      for (let it = 0; it < 400; it++) for (let q = 0; q < m; q++) {
        const a = id[(q + m - 1) % m], b = id[(q + 1) % m], p = pts[id[q]], pa = pts[a], pb = pts[b], nx = Math.cos(p.h), nz = -Math.sin(p.h);
        const ax = pa.x + Math.cos(pa.h) * LINE[a], az = pa.z - Math.sin(pa.h) * LINE[a], ux = pb.x + Math.cos(pb.h) * LINE[b] - ax, uz = pb.z - Math.sin(pb.h) * LINE[b] - az;
        const D = p.half - 2; LINE[id[q]] = Math.max(-D, Math.min(D, ((ax - p.x) * uz - (az - p.z) * ux) / (nx * uz - nz * ux)));
      }
      if (st > 1) for (let q = 0; q < m; q++) { const i = id[q], b = id[(q + 1) % m], w = (b - i + N) % N; for (let k = 1; k < w; k++) LINE[(i + k) % N] = LINE[i] + (LINE[b] - LINE[i]) * k / w; }
    }
    const flat = k => Float64Array.from(pts, p => p[k]);
    return { UX, UZ, LIMS, LINE, padAt, OPEN: open(N, pts), PX: flat('x'), PZ: flat('z'), PS: flat('s'), PH: flat('h'), LEN: flat('len') };
  }
  Track.follow(t => { ({ pts, N, L } = t); ({ UX, UZ, LIMS, LINE, padAt, OPEN, PX, PZ, PS, PH, LEN } = known[t.id] ||= study(t)); });
  let near = [], blocks = [];                                      // what is around, for the plan being made
  const NONE = new Float64Array(8192), { TOP, PULL, DRAG, BOOST, BOOST_PULL, BOOST_ONE, BOOST_TWO, TURN, STIFF, GRIP, SLIDE, DRIFT_TURN, DRIFT_LEAN, DRIFT_STEER, DRIFT_MIN, DRIFT_END, DRIFT_FULL, DRIFT_LOOSE, DRIFT_ONE, DRIFT_TWO, GRASS, MUD, MUD_DRAG } = Race.K;
  const c1 = (v, a, b) => (v < a ? a : v > b ? b : v);
  const wrap = a => (a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a);
  const wantDrift = (mode, drift, charge) => mode > 0 && !(drift && charge > (mode === 1 ? DRIFT_ONE : DRIFT_TWO));

  /* advance node o of array q by `ticks` steps of dt with action a, starting t0 seconds from now. Returns whether another mode with the
     same steering could have gone differently: 1 no drift against a drift, 2 letting go at the small boost against at the big one */
  function roll(q, o, a, ticks, dt, t0, st) {
    const want = STEER[(a / MODES) | 0], mode = a % MODES, base = TOP * st.speed, pull = PULL * st.accel;
    let x = q[o], z = q[o + 1], h = q[o + 2], vh = q[o + 3], v = q[o + 4], steer = q[o + 5], bo = q[o + 6], dr = q[o + 7], ch = q[o + 8], i = q[o + 9], s = q[o + 10], d = q[o + 11], pr = q[o + 12], pen = q[o + 13], differs = 0;
    const kr = P.kr, sure = OPEN && OPEN.sure, soils = OPEN && OPEN.soil, gaps = OPEN && OPEN.gaps, back = OPEN && OPEN.back, nears = near.length, cars = blocks.length;
    for (let n = 0; n < ticks; n++) {
      const drift = wantDrift(mode, dr, ch); if (dr) differs |= ch > DRIFT_TWO ? 0 : ch > DRIFT_ONE ? 2 : 1;
      steer += c1(want - steer, -7 * dt, 7 * dt);
      let top = base, drag = DRAG; if (bo > 0) { bo -= dt; top *= BOOST; }
      let soil = soils && soils[i] ? soils[i][c1(d + 64, 0, 127) | 0] : 0; if (soil === 3) soil = v > sure ? 0 : 2; if (soil === 2 && !star) { top *= MUD; drag = MUD_DRAG; } else if (soil && bo <= 0 && !star) top *= GRASS;
      if (v > top) v = Math.max(top, v - drag * dt);
      else v = Math.min(top, v + (v < 0 ? 50 : bo > 0 ? BOOST_PULL : pull * (1.12 - v / top)) * dt);
      if (!dr && Math.abs(steer) > DRIFT_STEER && v > DRIFT_MIN) differs |= 1;
      if (!dr && drift && Math.abs(steer) > DRIFT_STEER && v > DRIFT_MIN) { dr = Math.sign(steer); ch = 0; }
      if (dr) {
        ch += dt * (steer * dr >= 0.49 ? DRIFT_FULL : DRIFT_LOOSE);
        if (!drift || v < DRIFT_END) { if (ch <= DRIFT_ONE) pen += P.waste; else if (!drift) bo = Math.max(bo, ch > DRIFT_TWO ? BOOST_TWO : BOOST_ONE); dr = 0; ch = 0; }
      }
      const grip = Math.min(1, Math.abs(v) / 12) * Math.sign(v), ease = 1 - STIFF * c1(v / 60, 0, 1);
      const turn = dr ? dr * (DRIFT_TURN + DRIFT_LEAN * steer * dr) : steer * TURN;
      h = wrap(h + turn * st.handling * ease * grip * dt);
      vh = wrap(vh + wrap(h - vh) * (dr ? SLIDE : GRIP) * dt);
      x += Math.sin(vh) * v * dt; z += Math.cos(vh) * v * dt;
      // project on the centre line, moving along from the last sample
      let f = (x - PX[i]) * UX[i] + (z - PZ[i]) * UZ[i], g = 0;
      while (f > LEN[i] && g++ < 4) { i = i + 1 < N ? i + 1 : 0; f = (x - PX[i]) * UX[i] + (z - PZ[i]) * UZ[i]; }
      while (f < 0 && g++ < 8) { const j = i ? i - 1 : N - 1, fj = (x - PX[j]) * UX[j] + (z - PZ[j]) * UZ[j]; if (fj >= LEN[j]) { f = 0; break; } i = j; f = fj; }
      const s2 = PS[i] + f; let ds = s2 - s; if (ds > L / 2) ds -= L; else if (ds < -L / 2) ds += L;
      pr += ds; s = s2; d = (x - PX[i]) * UZ[i] - (z - PZ[i]) * UX[i];
      let ad = Math.abs(d), LIM = LIMS[i], mid = 0, lean = 0;
      const gap = gaps && gaps[i];
      if (back && back.hi[i]) {                                    // room as far as the alley's walls
        if (back.apart[i]) { if (d > (LIM + back.lo[i]) / 2) { mid = (back.lo[i] + back.hi[i]) / 2; LIM = (back.hi[i] - back.lo[i]) / 2; } }
        else if (back.hi[i] > LIM) { mid = (back.hi[i] - LIM) / 2; LIM = (back.hi[i] + LIM) / 2; }
        ad = Math.abs(d - mid); lean = veer[i];
      }
      if (gap) {                                                   // between the blocks
        pen += P.keep * Math.abs(d - line[i]) * dt;                // there's no putting off getting to the right street
        let k = 0, f1 = f, lo = gap[0] + gap[2] * f1, hi = gap[1] + gap[3] * f1;
        while (k + 6 < gap.length && d > (hi + gap[k + 6] + gap[k + 8] * f1) / 2) { k += 6; lo = gap[k] + gap[k + 2] * f1; hi = gap[k + 1] + gap[k + 3] * f1; }
        mid = (lo + hi) / 2; LIM = (hi - lo) / 2; ad = Math.abs(d - mid); lean = d > mid ? gap[k + 5] : gap[k + 4];
      }
      if (ad > LIM - P.margin) {
        pen += P.edge * (ad - LIM + P.margin) * dt * 10;
        if (ad > LIM) {
          const side = Math.sign(d - mid), over = ad - LIM; x -= UZ[i] * side * over; z += UX[i] * side * over; d = mid + side * LIM;
          const ph = PH[i] + lean, into = Math.sin(vh - ph) * side;
          if (into > 0) { v *= 1 - Math.min(0.5, into * into * 0.75); vh = ph; h = wrap(h + wrap(ph - h) * 0.12); if (dr && into > 0.3) { dr = 0; ch = 0; } }
          if (v > 24) v -= 20 * dt;
          pen += P.rail * dt * 10 * (0.2 + Math.max(0, into));
          if (gap && over > 1.2) { pen += P.rail; v *= 0.4; }     // not along the wall of a block but into the front of it
        }
      }
      for (let q1 = padAt[i]; q1; q1 = q1.also) { const pd = d - q1.d, ps = s - q1.s; if (Math.abs(pd * q1.cos - ps * q1.sin) < q1.wide && Math.abs(ps * q1.cos + pd * q1.sin) < 3.5) bo = Math.max(bo, 1); }
      if (nears || cars) {
        const t = t0 + n * dt, on = pr - q0;
        for (let k = 0; k < nears; k++) {
          const e = near[k], gs = e.g + e.vs * t - on; if (gs >= kr || gs <= -kr) continue;
          const gd = e.d + e.vd * Math.min(t, 0.5) - d, r2 = gs * gs + gd * gd;
          if (r2 < kr * kr) pen += P.kart * dt * 10 * (1 - Math.sqrt(r2) / kr) * (gs > -1 ? 1 : 0.5) / (1 + t);
        }
        for (let k = 0; k < cars; k++) {                           // cars and lorries: keep right out of a box round each
          const e = blocks[k], gs = Math.abs(e.g + e.vs * t - on) - e.hl; if (gs >= 0) continue;
          const gd = Math.abs(e.d + e.vd * t - d) - e.hw;
          if (gd < 0) pen += P.block * dt * 10 * (0.4 + Math.min(1.6, -gd));
        }
      }
      if (P.snake && dr && Math.abs(pts[i].k) < 0.006) pen += P.snake * dt;
    }
    q[o] = x; q[o + 1] = z; q[o + 2] = h; q[o + 3] = vh; q[o + 4] = v; q[o + 5] = steer; q[o + 6] = bo; q[o + 7] = dr; q[o + 8] = ch; q[o + 9] = i; q[o + 10] = s; q[o + 11] = d; q[o + 12] = pr; q[o + 13] = pen;
    const ahead = (i + 6) % N, e = wrap(vh - PH[ahead] - veer[ahead]);                    // pointing where the road goes shortly
    q[o + 14] = pr - pen + P.wv * v + P.wb * Math.max(0, bo) + P.wc * ch - P.wh * e * e * 4 - (firm ? firm[i] : P.wl) * Math.abs(d - line[i]) + (ch > DRIFT_ONE ? P.w9 : 0);
    return differs;
  }
  let q0 = 0;

  /* Everything a plan depends on. follow: the line this racer keeps to; way: how a helper finds that line for itself */
  function survey(race, r, prev) {
    const near = [], blocks = []; let follow = null, way = null;
    for (const o of race.racers) if (o !== r) {
      let g = o.s - r.s; if (g > L / 2) g -= L; else if (g < -L / 2) g += L;
      if (g > -6 && g < 45) { const e = o.vh - pts[o.idx].h; near.push({ g, d: o.d, vs: o.v * Math.cos(e), vd: o.v * Math.sin(e) }); }
    }
    for (const o of race.traffic) {
      if (o.hop > 0) continue;
      let g = o.s - r.s; if (g > L / 2) g -= L; else if (g < -L / 2) g += L;
      const e = o.h - pts[o.i].h; if (g > -12 && g < 130) blocks.push({ g, d: o.d, vs: o.speed * Math.cos(e), vd: o.speed * Math.sin(e), hl: (o.cow ? o.wide : o.long) / 2 + 2.2, hw: (o.cow ? o.long : o.wide + (o.way ? Math.abs(Math.sin(e)) * (o.long - o.wide) : 0)) / 2 + 1.35 + P.wide });
    }
    if (race.fires.length || race.items.length) for (const f of Race.burning(race, r)) blocks.push({ g: f.gap, d: f.d, vs: 0, vd: 0, hl: Race.K.NAPALM_R + 1.5, hw: Race.K.NAPALM_R + 1.3 });
    // bananas ahead stand still, rockets keep their speed; own fresh ones are harmless
    if (race.items && r.safe < 1 && !(r.star > 1)) for (const it of race.items) {
      if (it.kind === 'lob') continue;                           // overhead, and gone by the time we get there
      let g = it.s - r.s; if (g > L / 2) g -= L; else if (g < -L / 2) g += L;
      if ((it.owner === r.id && it.age < 2) || g < (it.kind === 'banana' ? -2 : -45) || g > 75) continue;
      const e = it.h - pts[it.idx].h, v = it.kind === 'banana' ? 0 : Math.hypot(it.vx, it.vz);
      near.push({ g, d: it.d, vs: v * Math.cos(e), vd: v * Math.sin(e) });
    }
    if (OPEN && Ways.line(race, r, r.s) !== undefined) {
      if (!OPEN.own) { follow = r.ai.planned ||= prepare(r.ai.line); way = { own: r.ai.line }; }
      else if (r.ai.alley || Track.field || Track.aims) { const path = Track.field || Track.aims ? r.ai.way : 0; way = { path, alley: !!r.ai.alley }; follow = shared(way); }
    }
    return { from: [r.x, r.z, r.h, r.vh, r.v, r.steer, r.boost, r.drift, r.charge, r.idx, r.s, r.d, r.progress, 0, 0, 1], star: r.star > 0, st: r.stats, W: P.W, near, blocks, prev, follow, way };
  }
  const shared = ({ path, alley }) => OPEN.ready[path * 2 + (alley ? 1 : 0)] ||= prepare(OPEN.own(path, alley));
  function plan(q) {
    const { st, W, prev } = q, H = P.H;
    ({ near, blocks, star } = q); q0 = q.from[PR];
    if (q.follow) ({ line, veer, firm } = q.follow); else { line = LINE; veer = NONE; firm = null; }
    cur.set(q.from);
    let cn = 1, t = 0;
    for (let k = 0; k < H; k++) {
      const fine = k < 2, dt = fine ? DT : 2 * DT, ticks = fine ? P.T : P.T / 2;
      let m = 0, tries = 0;                                        // list: the ones worth ranking
      for (let c = 0; c < cn; c++) for (let a = 0, twin = -1, differs = 3; a < A; a++) {
        const mode = a % MODES, co = c * F, dr = cur[co + DR]; if (!mode) twin = -1;
        if (k && !dr && mode && ((a / MODES) | 0) === 2 && Math.abs(cur[co + ST]) < DRIFT_STEER) continue;     // cannot start a drift: same as no drift
        const o = m * F, warm = cur[co + WARM] && prev && k < H - 1 && prev[k + 1] === a ? 1 : 0;
        // where the last mode went, if this one could not have gone any other way. It is no use as a second choice, so it is left out, unless it is the last plan carried on
        const same = twin >= 0 && !(differs & (mode === 1 ? 1 : 2));
        if (same && !warm) continue;
        if (same) for (let j = 0; j < F; j++) nxt[o + j] = nxt[twin * F + j];
        else { for (let j = 0; j < F; j++) nxt[o + j] = cur[co + j]; differs = roll(nxt, o, a, ticks, dt, t, st); twin = m; }
        nxt[o + WARM] = warm; if (warm) nxt[o + J] += P.switch;
        kin[m] = c; act[m] = a; list[tries++] = m++;
      }
      t += ticks * dt;
      // keep the best, no near-duplicates; of equals the first
      cn = 0;
      while (tries) {
        if (cn >= W) { let q = 0; while (q < tries && !nxt[list[q] * F + WARM]) q++; if (q === tries) break; list[0] = list[q]; tries = 1; }      // full: only the last plan carried on still gets in
        let at = 0, i = list[0], top = nxt[i * F + J];
        for (let q = 1; q < tries; q++) { const v = nxt[list[q] * F + J]; if (v > top) { top = v; at = q; } }
        i = list[at]; tries--; for (let q = at; q < tries; q++) list[q] = list[q + 1];
        const o = i * F, warm = nxt[o + WARM];
        const key = (nxt[o + DR] + 1) + 3 * (Math.round(nxt[o + D] / 1.2) + 20) + 200 * (Math.round(nxt[o + HD] / 0.12) + 40) + 20000 * Math.round(nxt[o + BO] * 4 + 1) + 400000 * Math.round(nxt[o + CH] * 4);
        if (!warm) { let q = 0; while (q < cn && keys[q] !== key) q++; if (q < cn) continue; }
        for (let j = 0; j < F; j++) cur[cn * F + j] = nxt[o + j];
        keys[cn] = key; from[k * MAXW + cn] = kin[i]; did[k * MAXW + cn] = act[i]; cn++;
      }
    }
    let b = 0; for (let i = 1; i < cn; i++) if (cur[i * F + J] > cur[b * F + J]) b = i;
    const best = new Array(H); for (let k = H - 1; k >= 0; k--) { best[k] = did[k * MAXW + b]; b = from[k * MAXW + b]; }
    return best;
  }

  /* In the real game a helper on another processor core does the planning (planner-helper.js), so that no picture has to wait for it. It is asked when a
     new plan is due, and answers before the next picture or the one after. Until then the racer goes on with the next move of the plan it has.
     Without a helper, as in the tests and in training, plans are made on the spot, and the same race always goes the same way */
  const STRAIGHT = 2 * MODES, PATIENCE = 60;                         // an action: nothing to do but drive on; ticks without an answer before the helper is let go
  let helper = null, hired = false, ticket = 0;
  const asked = new Map(), told = new Float64Array(64).fill(-1); let lines = 0;
  function dismiss() { helper?.terminate(); helper = null; asked.clear(); }
  function hire() {
    if (hired) return; hired = true;
    try {
      const all = [...document.scripts].map(s => s.src), own = all.filter(s => /\/js\/[\w-]+\.js/.test(s)), file = s => s.match(/([\w-]+)\.js/)[1], end = own.findIndex(s => file(s) === 'planner'); if (end < 0) return;
      const worker = new Worker(own[end].replace('planner.js', 'planner-helper.js'));
      worker.onerror = dismiss;
      worker.onmessage = ({ data }) => {
        if (data.ready) { helper = worker; helper.postMessage({ course: Track.id }); return; }
        const r = asked.get(data.ticket); asked.delete(data.ticket);
        if (r && r.ai.ticket === data.ticket) { r.ai.plan = data.plan; r.ai.ticket = 0; }
      };
      worker.postMessage({ scripts: own.slice(0, end + 1).filter(s => !/^(neural|brain)/.test(file(s))) });
      Track.follow(t => { asked.clear(); told.fill(-1); helper?.postMessage({ course: t.id }); });
    } catch { dismiss(); }                                         // a page without the file next to it, such as the one-file version
  }
  function ask(race, r) {
    const { ai } = r, q = survey(race, r, ai.plan); q.follow = null;
    if (q.way?.own) { ai.lineNo = ai.lineOf === ai.planned ? ai.lineNo : ++lines; ai.lineOf = ai.planned; q.way = { who: r.id, own: told[r.id] === ai.lineNo ? null : q.way.own }; told[r.id] = ai.lineNo; }      // a line of its own is sent once
    ai.ticket = q.ticket = ++ticket; ai.since = ai.hn; asked.set(ticket, r); helper.postMessage(q);
  }

  function think(race, r) {
    const ai = r.ai, input = r.input;
    const n = ai.hn || 0; ai.hn = n + 1;
    if (helper && ai.ticket && n - ai.since > PATIENCE) dismiss();
    if (!helper && ai.ticket) { ai.ticket = 0; ai.plan = plan(survey(race, r, ai.plan)); }
    else if (n === 0 || (n + r.id) % P.T === 0) { if (!helper) ai.plan = plan(survey(race, r, n ? ai.plan : null)); else if (!ai.ticket) ask(race, r); }
    const a = !ai.ticket ? ai.plan[0] : ai.plan ? ai.plan[1] : STRAIGHT;
    input.gas = true; input.brake = false;
    input.steer = STEER[(a / MODES) | 0];
    input.drift = wantDrift(a % MODES, r.drift, r.charge);
  }
  globalThis.Planner = { think, plan, prepare, shared, hire, get helped() { return !!helper; }, P };
}
