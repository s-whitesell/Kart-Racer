/* Which way round a computer driver goes where there is a choice (no rendering): the streets of the town, and the paths through the field,
   over the ramps or round them. Each picks afresh every lap. Loads after track.js; on courses with a single road there is nothing to do.
   r.ai.line: that way as metres left of the centre line beside every sample of the course, NaN where any line will do */
{
  const { wrapAngle, mod } = Track, ALLEY = 0.4, EARLY = 70, NEW = 400;                     // metres before the line at which the next lap is planned
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = u => (u <= 0 ? 0 : u >= 1 ? 1 : u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u));       // a turn and an equal turn back
  let L, N, pts, at, point, alley, town, field;
  Track.follow(t => { ({ L, N, pts, at, point, alley, town, field } = t); });

  /* A lone alley off a street: its middle, between samples, and carried on straight before it starts and after it ends */
  function middle(s) {
    const q = alley.span(mod(s, L)) || alley.spans.reduce((b, a) => (Math.abs(a.to - s) < Math.abs(b.to - s) ? a : b)), u = clamp(mod(s, L), q.from + 2, q.to - 2), i = at(u).i, j = (i + 1) % N, f = (u - pts[i].s) / pts[i].len, a = alley.d[i], b = alley.d[j];
    return a !== a ? b : b !== b ? a : a + (b - a) * f;
  }
  const beside = r => !!alley && alley.d[r.idx] === alley.d[r.idx] && alley.apart(r.idx) && r.d > pts[r.idx].half;      // really in it, whatever was planned
  const nearAlley = s => { const q = alley && alley.span(s); return !!q && s > q.from - EARLY && s < q.to; };
  /* Is this racer on, or about to turn into, the alley? */
  const inAlley = r => beside(r) || !!alley && r.ai.alley && nearAlley(r.s) && r.s > alley.span(r.s).from - 20;

  function through(rand, keen = {}) {                                         // a way through town: [lane, from s, to s]
    const list = []; let here = 'start';
    while (town.next[here]) {
      const all = town.next[here].map(([to, often, a, b]) => [to, often * (keen[to] || 1), a, b]); let left = rand() * all.reduce((sum, w) => sum + w[1], 0), k = 0; while (k < all.length - 1 && (left -= all[k][1]) >= 0) k++;
      const [to, , a, b] = all[k], [d, vary] = town.lanes[to]; list.push([d + (rand() * 2 - 1) * vary, a, b, to]); here = to;
    }
    return list;
  }
  /* The second neural drivers know from experience which ways are quick, and mostly take those (neural.js) */
  const odds = r => (r.ai.mind?.free ? Neural.ROUTES[Track.id] : null);
  function path(race, r, n) {                                      // one of n paths through the field
    const list = odds(r)?.path; if (!list) return Math.floor(race.rand() * n);
    let left = race.rand() * list.reduce((sum, w) => sum + w, 0), k = 0; while (k < n - 1 && (left -= list[k]) >= 0) k++; return k;
  }
  function choose(race, r) {
    if (alley) {
      const { ai } = r, k = alley && alley.spans.length > 1 ? alley.spans.indexOf(alley.span(r.s)) : 0, lap = Math.floor(r.progress / L) * 10 + k; if (ai.chosen === lap) return;
      ai.chosen = lap; ai.alley = k >= 0 && (Track.rules?.fork ? Track.rules.fork(race, r, k, odds(r)?.alley[k]) : race.rand() < (odds(r)?.alley[k] ?? ALLEY)); ai.way = path(race, r, 3);
      return;
    }
    const { ai } = r, lap = Math.floor((r.progress + NEW) / L); if (ai.chosen === lap) return;
    ai.chosen = lap; ai.line = (ai.line || new Float64Array(N)).fill(NaN); ai.planned = null;
    if (town) { ai.streets = through(race.rand, r.held ? {} : town.keen); let i = 0; for (; pts[i].s < town.to; i++) { let d = 0; for (const [to, a, b] of ai.streets) d += (to - d) * ease((pts[i].s - a) / (b - a)); ai.line[i] = d; } }
    if (field) { const n = field.trails.length / 2; ai.way = Math.floor(race.rand() * n) + (race.rand() < 0.5 ? n : 0); pts.forEach((p, i) => { if (field.along(p.s + 25) < 1.1) ai.line[i] = field.trail(ai.way, p.s); }); }
  }
  /* Metres left of the centre line that this racer means to be at s; null where any line will do */
  function line(race, r, s) {
    if (!alley && !town && !field) return null;
    choose(race, r); s = mod(s, L);
    if (alley) return nearAlley(r.s) && (r.ai.alley || beside(r)) ? middle(s) : field && field.along(s + 25) < 1.1 ? field.trail(r.ai.way, s) : null;
    const i = at(s).i, a = r.ai.line[i], b = r.ai.line[(i + 1) % N], d = a + (b - a) * (s - pts[i].s) / pts[i].len;
    return d === d ? d : null;
  }
  const tight = r => (town ? r.s < town.to - 12 : inAlley(r));      // between walls that are close by
  const nearRamp = r => !!field && field.ramps.some(m => r.s > m.s - 75 && r.s < m.s + m.long + m.pit[0] + 10);
  /* Whether this racer's way leads over a boost strip, so that those going round a ramp aren't drawn onto it after all */
  const passes = (race, r, p) => { const d = p.aside && !alley ? line(race, r, p.s) : null; return d == null || Math.abs(d - p.d) < 4; };

  /* Along that line at the speed the tyres allow, by aiming at a point on it a little way ahead; round whatever is in the way */
  function follow(race, r) {
    const { input, stats } = r, v = Math.max(8, r.v), lead = 5 + v * 0.26, spot = s => point(s, line(race, r, s) ?? 0), goal = r.s + lead;
    let d = line(race, r, goal) ?? 0;
    if (race.traffic.length && !alley) { Traffic.dodge(race, r, d, 1.4, lead); if (r.ai.wary) d = r.ai.out; }
    const t = point(goal, d), dx = t.x - r.x, dz = t.z - r.z, err = wrapAngle(Math.atan2(dx, dz) - r.vh), yaw = 2 * v * Math.sin(err) / Math.hypot(dx, dz);
    input.steer = clamp(yaw / (1.36 * stats.handling * (1 - 0.22 * clamp(v / 60, 0, 1)) * Math.min(1, v / 12)), -1, 1);
    let bend = 0;
    for (const far of [6, 14, 24, 36]) { const a = spot(r.s + far - 5), b = spot(r.s + far), c = spot(r.s + far + 5), k = Math.abs(wrapAngle(Math.atan2(c.x - b.x, c.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z))) / Math.hypot(c.x - b.x, c.z - b.z); const top = Math.sqrt((1.08 * stats.handling / Math.max(k, 0.004)) ** 2 + 2 * 40 * Math.max(0, far - 8)); bend = Math.max(bend, r.v / top); }
    input.drift = false; input.gas = true; input.brake = bend > 1;
  }

  globalThis.Ways = { line, follow, tight, nearRamp, passes, inAlley, middle };
}
