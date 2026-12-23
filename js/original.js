/* The game's first rivals, kept as easier company. A handful of fixed rules: aim at a point ahead, wander between lanes, cut towards
   the inside, fetch boost strips, pull out to pass. As in the first version they drive below full speed, a little faster
   when the player is ahead of them and slower when the player is behind. They do not dodge bananas or rockets. */
{
  const { wrapAngle, mod } = Track;
  let L, at, point, pads;
  Track.follow(t => { ({ L, at, point, pads } = t); });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function think(race, r) {
    const { ai, input } = r;
    if (ai.next == null) { ai.next = 0; ai.lane = r.d; ai.start = race.rand() * 0.35; ai.skill = r.skill ?? 0.9; }
    if (race.time > ai.next) { ai.next = race.time + 1.5 + race.rand() * 3; ai.lane = (race.rand() * 2 - 1) * 8.5; }
    const lead = 13 + r.v * 0.42, ahead = at(r.s + lead), wide = (ahead.half - 1.3) / 13.7;     // 1 on a road of the usual width
    let lane = clamp(ai.lane * 0.65 + ahead.k * 320, -10, 10) * wide;
    const way = Ways.line(race, r, r.s + lead);                    // a path through the field, or the way through town
    if (way != null) lane = way + ai.lane * 0.2;
    for (const p of pads) { const gap = mod(p.s - r.s, L); if (gap < 70 && Math.abs(p.d - r.d) < 5 + r.id % 3 && Ways.passes(race, r, p)) lane = p.d; }
    for (const o of race.racers) if (o !== r) {
      const gap = o.progress - r.progress;
      if (gap > 0 && gap < 11 && Math.abs(o.d - r.d) < 2.8 && o.v < r.v + 2) lane = o.d + (r.d >= o.d ? 4 : -4);
    }
    lane = Traffic.dodge(race, r, lane, 2, lead);
    const t = point(r.s + lead, clamp(lane, -11 * wide, 11 * wide)), err = wrapAngle(Math.atan2(t.x - r.x, t.z - r.z) - r.h), bend = at(r.s + 6 + r.v * 0.3).k;
    input.steer = clamp(err * 3.2, -1, 1);
    input.drift = r.drift ? Math.abs(bend) > 0.011 && Math.abs(r.d) < 12 : Math.abs(bend) > 0.018 && Math.sign(bend) === Math.sign(err) && r.v > 25;
    input.gas = race.time > ai.start;
    input.brake = r.v > 1.35 / Math.max(0.004, Math.abs(bend)) * 1.15;
    if (way != null && Ways.tight(r)) Ways.follow(race, r); else if (ai.wary) Highway.careful(r);

    const p = race.player, gap = p ? clamp((p.progress - r.progress) / 130, -1, 1) : 0;
    ai.pace = ai.skill * (1 + gap * (gap > 0 ? 0.08 : 0.2));
  }

  globalThis.Original = { think };
}
