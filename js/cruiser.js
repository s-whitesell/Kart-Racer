/* The 100cc rivals: hand-written like the original ones (original.js), but better drivers. They follow a smooth line through the
   bends, drift the ones worth drifting and let go once the boost is ready, fetch boost strips, overtake, and steer round bananas.
   They react instead of planning ahead (planner.js), so they still run wide, miss chances and get caught out in traffic. */
{
  const { wrapAngle, mod } = Track;
  let at, point;
  Track.follow(t => { ({ at, point } = t); });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function think(race, r) {
    const { ai, input } = r, K = Race.K;
    if (ai.next == null) { ai.next = 0; ai.side = 0; ai.dodge = 0; ai.start = race.rand() * 0.3; ai.pace = r.skill ?? 1; }
    if (race.time > ai.next) { ai.next = race.time + 2 + race.rand() * 3; ai.side = (race.rand() * 2 - 1) * 3.5; }       // everyone keeps to a slightly different line
    const L = Track.L, lead = 11 + r.v * 0.36, bend = at(r.s + 6 + r.v * 0.3).k, far = at(r.s + 14 + r.v * 0.75).k;
    const edge = (at(r.s + lead).half ?? Track.HALF) - 4;            // narrow town streets, wide highway
    let lane = clamp((bend + far) * 420 + ai.side, 1 - edge, edge - 1);
    const way = Ways.line(race, r, r.s + lead);                    // a path through the field, or the way through town
    if (way != null) lane = way + ai.side * 0.5;
    for (const p of Track.pads) { const gap = mod(p.s - r.s, L); if (gap < 80 && Math.abs(p.d - r.d) < 9 && Ways.passes(race, r, p)) lane = p.d; }
    if (!r.held && r.roll <= 0) {                                  // empty hands: line up with the nearest box
      let near = 55, to = null;
      for (const b of race.boxes) { const gap = mod(b.s - r.s, L), off = Math.abs(b.d - r.d); if (gap < near + 1 && b.wait <= 0 && off < 5 && (gap < near - 1 || off < Math.abs(to - r.d))) { near = gap; to = b.d; } }
      if (to != null) lane = to;
    }
    for (const o of race.racers) if (o !== r) {
      const gap = o.progress - r.progress;
      if (gap > 0 && gap < 12 && Math.abs(o.d - r.d) < 2.8 && o.v < r.v + 1) lane = o.d + (r.d >= o.d ? 3.6 : -3.6);
    }
    for (const it of race.items) if (it.kind === 'banana' && r.safe < 0.6 && r.star < 0.6) {
      const gap = mod(it.s - r.s, L), off = r.d - it.d;
      if (gap < 34 && Math.abs(off) < 2.6 && !(it.owner === r.id && it.age < 2)) lane = it.d + (off >= 0 ? 4 : -4);
    }
    if (globalThis.Traffic) lane = Traffic.dodge(race, r, lane, 2, lead);
    const t = point(r.s + lead, clamp(lane, -edge, edge)), err = wrapAngle(Math.atan2(t.x - r.x, t.z - r.z) - r.h);
    input.steer = clamp(err * 3.4, -1, 1);
    const same = Math.sign(bend) === Math.sign(err);
    if (r.drift) input.drift = Math.abs(r.d) < edge + 1 && Math.sign(bend) === r.drift && !(r.charge > K.DRIFT_TWO) && (Math.abs(bend) > 0.006 || (r.charge > 0.5 && r.charge <= K.DRIFT_ONE));
    else input.drift = Math.abs(bend) > 0.0085 && same && r.v > 24;
    input.gas = race.time > ai.start;
    input.brake = !r.drift && r.v > 1.5 / Math.max(0.004, Math.abs(bend)) * 1.15;
    if (way != null && Ways.tight(r)) Ways.follow(race, r); else if (ai.wary) Highway.careful(r);
  }

  globalThis.Cruiser = { think };
}
