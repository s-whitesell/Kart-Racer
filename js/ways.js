/* Which way round a computer driver goes where there is a choice (no rendering): the street or the alley in town, and one of the paths
   through the field. Each picks afresh every lap. Loads after track.js; on courses with a single road there is nothing to do.
   r.ai.way: the path through the field; r.ai.alley: whether to take the alley this lap */
{
  const { wrapAngle, mod } = Track;
  const ALLEY = 0.4, EARLY = 70, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  let L, N, pts, at, point, alley, field;
  Track.follow(t => { ({ L, N, pts, at, point, alley, field } = t); });

  /* Between samples, and carried on straight before the alley starts and after it ends */
  function middle(s) {
    const u = clamp(mod(s, L), alley.from + 2, alley.to - 2), i = at(u).i, j = (i + 1) % N, f = (u - pts[i].s) / pts[i].len, a = alley.d[i], b = alley.d[j];
    return a !== a ? b : b !== b ? a : a + (b - a) * f;
  }
  const beside = r => !!alley && alley.d[r.idx] === alley.d[r.idx] && alley.apart(r.idx) && r.d > pts[r.idx].half;      // really in it, whatever was planned
  const nearAlley = s => alley && s > alley.from - EARLY && s < alley.to;

  function choose(race, r) {
    const { ai } = r, lap = Math.floor(r.progress / L); if (ai.chosen === lap) return;
    ai.chosen = lap; ai.alley = race.rand() < ALLEY; ai.way = Math.floor(race.rand() * 3);
  }
  /* Is this racer on, or about to turn into, the alley? */
  const inAlley = r => beside(r) || !!alley && r.ai.alley && nearAlley(r.s) && r.s > alley.from - 20;
  /* Metres left of the centre line that this racer means to be at s; null where any line will do */
  function line(race, r, s) {
    if (!alley && !field) return null;
    choose(race, r); s = mod(s, L);
    if (alley && nearAlley(r.s) && (r.ai.alley || beside(r))) return middle(s);
    if (field && field.along(s + 25) < 1.1) return field.trail(r.ai.way, s);
    return null;
  }

  /* Along that line at the speed the tyres allow, by aiming at a point on it a little way ahead */
  function follow(race, r) {
    const { input, stats } = r, v = Math.max(8, r.v), lead = 5 + v * 0.26, spot = s => point(s, line(race, r, s) ?? 0), t = spot(r.s + lead), dx = t.x - r.x, dz = t.z - r.z;
    const err = wrapAngle(Math.atan2(dx, dz) - r.vh), yaw = 2 * v * Math.sin(err) / Math.hypot(dx, dz);
    input.steer = clamp(yaw / (1.36 * stats.handling * (1 - 0.22 * clamp(v / 60, 0, 1)) * Math.min(1, v / 12)), -1, 1);
    let bend = 0;
    for (const far of [6, 14, 24, 36]) { const a = spot(r.s + far - 5), b = spot(r.s + far), c = spot(r.s + far + 5), k = Math.abs(wrapAngle(Math.atan2(c.x - b.x, c.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z))) / Math.hypot(c.x - b.x, c.z - b.z); const top = Math.sqrt((1.08 * stats.handling / Math.max(k, 0.004)) ** 2 + 2 * 40 * Math.max(0, far - 8)); bend = Math.max(bend, r.v / top); }
    input.drift = false; input.gas = true; input.brake = bend > 1;
  }

  globalThis.Ways = { line, follow, inAlley, middle };
}
