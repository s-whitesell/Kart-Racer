/* Which way round a computer driver goes where there is a choice (no rendering): alleys, the paths through a field, over the ramps or round them, and a course's
   own `routes`: each a list of steps with a few ways to choose from, and line(picks), the way through them all. Beside alleys a course can have `aims`: places on
   the open road worth driving for, { count, at(k, s) } in metres left of the middle, NaN where the k-th has nothing to say; each driver goes for one of them. Each driver picks afresh every lap. Loads after track.js; on courses with a single road there is nothing to do.
   r.ai.line: that way as metres left of the centre line beside every sample of the course, NaN where any line will do */
{
  const { mod } = Track, ALLEY = 0.4, EARLY = 70, NEW = 250;                     // metres before the line at which the next lap is planned
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  let L, N, pts, at, alley, blocks, routes, field, aims;
  Track.follow(t => { ({ L, N, pts, at, alley, blocks, routes, field, aims } = t); });

  /* A lone alley off a street: its middle, between samples, and carried on straight before it starts and after it ends */
  function middle(s) {
    const q = alley.span(mod(s, L)) || alley.spans.reduce((b, a) => (Math.abs(a.to - s) < Math.abs(b.to - s) ? a : b)), u = clamp(mod(s, L), q.from + 2, q.to - 2), i = at(u).i, j = (i + 1) % N, f = (u - pts[i].s) / pts[i].len, a = alley.d[i], b = alley.d[j];
    return a !== a ? b : b !== b ? a : a + (b - a) * f;
  }
  const beside = r => !!alley && alley.d[r.idx] === alley.d[r.idx] && alley.apart(r.idx) && r.d > pts[r.idx].half;      // really in it, whatever was planned
  const nearAlley = s => { const q = alley && alley.span(s); return !!q && s > q.from - EARLY && s < q.to; };
  /* Is this racer on, or about to turn into, the alley? */
  const inAlley = r => beside(r) || !!alley && r.ai.alley && nearAlley(r.s) && r.s > alley.span(r.s).from - 20;

  /* One of a step's ways. Those with item boxes attract racers with empty hands */
  function pick(rand, ways, empty) {
    const odds = ways.map(w => w.often * (empty ? w.keen || 1 : 1)); let left = rand() * odds.reduce((sum, w) => sum + w, 0), k = 0; while (k < odds.length - 1 && (left -= odds[k]) >= 0) k++; return k;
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
      ai.chosen = lap; ai.alley = k >= 0 && (Track.rules?.fork ? Track.rules.fork(race, r, k, odds(r)?.alley[k]) : race.rand() < (odds(r)?.alley[k] ?? ALLEY)); ai.way = path(race, r, aims ? aims.count : 3);
      return;
    }
    const { ai } = r, lap = Math.floor((r.progress + NEW) / L); if (ai.chosen === lap) return;
    ai.chosen = lap; ai.line = (ai.line || new Float64Array(N)).fill(NaN); ai.planned = null;
    ai.picks = routes.map(route => { const picks = route.steps.map(ways => pick(race.rand, ways, !r.held)), { from, line } = route.line(picks); ai.line.set(line, from); return picks; });
  }
  /* Metres left of the centre line that this racer means to be at s; null where any line will do */
  function line(race, r, s) {
    if (!alley && !routes && !field) return null;
    choose(race, r); s = mod(s, L);
    if (alley) {
      if (nearAlley(r.s) && (r.ai.alley || beside(r))) return middle(s);
      if (aims) { const d = aims.at(r.ai.way, s); return d === d ? d : null; }
      return field && field.along(s + 25) < 1.1 ? field.trail(r.ai.way, s) : null;
    }
    const i = at(s).i, a = r.ai.line[i], b = r.ai.line[(i + 1) % N], d = a + (b - a) * (s - pts[i].s) / pts[i].len;
    return d === d ? d : null;
  }
  const tight = r => (blocks ? blocks.some(b => r.s > b.up[0][0] - 12 && r.s < b.up[b.up.length - 1][0]) : inAlley(r));      // between walls that are close by
  const nearRamp = r => !!field && field.ramps.some(m => r.s > m.s - 75 && r.s < m.s + m.long + m.pit[0] + 10);
  globalThis.Ways = { line, tight, nearRamp, inAlley, middle };
}
