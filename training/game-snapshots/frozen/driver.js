/* The rivals' brain: a small neural network that sees roughly what a player sees (road ahead, own kart,
   boost strips, nearby karts) and presses the same controls: steer, brake, drift. No extra speed, no catch-up.
   The weights in brain.js were trained offline on simulated races with this exact code and physics. */
{
  const { pts, N, L, pads, wrapAngle } = Track;
  const LOOK = [4, 9, 15, 22, 31, 41, 53, 68], NEAR = 4;          // road samples ahead (2 m each); karts noticed
  const INPUTS = 24 + LOOK.length + NEAR * 4, HIDDEN = 32, OUT = 3, EVERY = 3;
  const SIZE = INPUTS * HIDDEN + HIDDEN + HIDDEN * OUT + OUT;
  const obs = new Float64Array(INPUTS), hid = new Float64Array(HIDDEN), out = new Float64Array(OUT);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  function observe(race, r) {
    const here = pts[r.idx], err = wrapAngle(r.h - here.h), st = r.stats;
    let n = 0;
    obs[n++] = r.d / 13.7; obs[n++] = Math.sin(err); obs[n++] = Math.cos(err); obs[n++] = Math.sin(r.vh - r.h) * 3;
    obs[n++] = (r.v - 45) / 15; obs[n++] = r.steer; obs[n++] = r.drift; obs[n++] = r.drift ? 1 : 0;
    obs[n++] = r.charge / 2; obs[n++] = r.charge > 0.9 ? 1 : 0; obs[n++] = r.charge > 2 ? 1 : 0;
    obs[n++] = clamp(r.boost, 0, 1.3); obs[n++] = r.boost > 0 ? 1 : 0;
    for (const k of LOOK) obs[n++] = wrapAngle(pts[(r.idx + k) % N].h - here.h) * 1.5;
    let a = null, b = null, ga = 1e9, gb = 1e9;                    // next two boost strips
    for (const p of pads) { let g = p.s - r.s - 3; if (g < 0) g += L; if (g < ga) { b = a; gb = ga; a = p; ga = g; } else if (g < gb) { b = p; gb = g; } }
    const na = Math.max(0, 1 - ga / 150), nb = Math.max(0, 1 - gb / 400);
    obs[n++] = na; obs[n++] = ((a.d - r.d) / 8) * na; obs[n++] = nb; obs[n++] = (b.d / 6) * nb; obs[n++] = Math.max(0, 1 - ga / 40) * (a.d - r.d) / 4;
    obs[n++] = (st.speed - 1) * 25; obs[n++] = (st.accel - 1) * 8; obs[n++] = (st.handling - 1) * 8; obs[n++] = st.weight - 1;
    obs[n++] = Math.max(0, 1 - race.time / 3); obs[n++] = r.bump > 0 ? 1 : 0;
    // nearest karts, closest first
    const seen = race.racers.length > 1 ? race.racers.filter(o => o !== r && Math.abs(gapTo(r, o)) < 30).sort((p, q) => Math.abs(gapTo(r, p)) - Math.abs(gapTo(r, q))) : [];
    for (let i = 0; i < NEAR; i++) {
      const o = seen[i], g = o ? gapTo(r, o) : 0, w = o ? 1 - Math.abs(g) / 30 : 0;
      obs[n++] = w * Math.sign(g); obs[n++] = o ? clamp((o.d - r.d) / 4, -2.5, 2.5) * w : 0; obs[n++] = o ? Math.max(0, 1 - Math.abs(o.d - r.d) / 4) * Math.max(0, 1 - Math.abs(g) / 14) * Math.sign(o.d - r.d || 1) : 0; obs[n++] = o ? ((o.v - r.v) / 15) * w : 0;
    }
    return obs;
  }
  const gapTo = (r, o) => { const g = o.s - r.s; return g > L / 2 ? g - L : g < -L / 2 ? g + L : g; };

  function infer(w, x) {
    let k = 0;
    for (let h = 0; h < HIDDEN; h++) { let s = w[k++]; for (let i = 0; i < INPUTS; i++) s += w[k++] * x[i]; hid[h] = Math.tanh(s); }
    for (let o = 0; o < OUT; o++) { let s = w[k++]; for (let h = 0; h < HIDDEN; h++) s += w[k++] * hid[h]; out[o] = s; }
    return out;
  }

  function think(race, r) {
    const { ai, input } = r;
    input.gas = true;
    if (ai.tick++ % EVERY) return;                                 // 20 decisions a second
    const y = infer(ai.mind || globalThis.Brain, observe(race, r));
    input.steer = clamp(y[0], -1, 1);
    input.drift = y[1] > 0;
    input.brake = y[2] > 1;
  }

  globalThis.Driver = { think, observe, infer, INPUTS, HIDDEN, OUT, SIZE };
}
