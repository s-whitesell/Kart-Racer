/* The courses as pure maths (no rendering), shared by physics, AI, minimap and scenery.
   s = distance along the centre line from the start line; d = signed distance to the LEFT of it.
   Track is the course in use. Track.use(id) switches it for everybody; files that keep their own copies of its parts
   refresh them through Track.follow(). The road may be of any width: `half` (centre line to guardrail) comes with every place.
   A course may also have a `town`, a wide stretch with blocks of houses standing in it and streets between them, and a `field`, open
   ground with dirt paths, knolls, mud and ramps. Both are measured by the same s and d as the road, so laps, places, items and the map need to know nothing about them; sides() says
   where the walls are and ground() what is under the wheels. */
{
  const HALF = 15;       // the usual half width, for which all driving and item distances are tuned
  const STEP = 2;        // spacing of samples along the centre line

  const catmull = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const wrapAngle = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const mod = (a, m) => ((a % m) + m) % m;

  /* A loose loop through all the points */
  function spline(control) {
    const dense = [], n = control.length;
    for (let i = 0; i < n; i++) for (let k = 0; k < 60; k++) {
      const p = [-1, 0, 1, 2].map(o => control[(i + o + n) % n]);
      dense.push([0, 1].map(ax => catmull(p[0][ax], p[1][ax], p[2][ax], p[3][ax], k / 60)));
    }
    return dense;
  }
  /* Straights joined by round corners: [x, z, radius]. The first point lies on a straight and is the start line. If it is not a loop the last one is the end. */
  function streets(corners, loop = true) {
    const dense = [[corners[0][0], corners[0][1]]], n = corners.length;
    for (let i = 1; i < n; i++) {
      if (!loop && i === n - 1) { dense.push(corners[i]); break; }
      const [ax, az] = corners[i - 1], [x, z, r] = corners[i], [bx, bz] = corners[(i + 1) % n];
      const la = Math.hypot(ax - x, az - z), lb = Math.hypot(bx - x, bz - z), ux = (ax - x) / la, uz = (az - z) / la, vx = (bx - x) / lb, vz = (bz - z) / lb;
      const half = Math.acos(ux * vx + uz * vz) / 2, back = r / Math.tan(half), ml = Math.hypot(ux + vx, uz + vz), far = r / Math.sin(half);
      const cx = x + (ux + vx) / ml * far, cz = z + (uz + vz) / ml * far, from = Math.atan2(z + uz * back - cz, x + ux * back - cx), sweep = wrapAngle(Math.atan2(z + vz * back - cz, x + vx * back - cx) - from);
      const steps = Math.ceil(Math.abs(sweep) * r / 0.7);
      for (let k = 0; k <= steps; k++) { const a = from + sweep * k / steps; dense.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
    }
    return dense;
  }
  /* Smooth steps through [s, value] pairs, round the lap */
  function keyed(keys) {
    return (s, L) => {
      let i = keys.length - 1; while (i >= 0 && keys[i][0] > s) i--;
      const a = keys[mod(i, keys.length)], b = keys[(i + 1) % keys.length], s0 = i < 0 ? a[0] - L : a[0], s1 = i === keys.length - 1 ? b[0] + L : b[0];
      const t = (s - s0) / (s1 - s0);
      return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t);
    };
  }

  /* The way through the back streets, given as streets() corners in the world: its middle and direction beside every sample of the road,
     and where it is a way of its own rather than part of the road's width */
  function backstreet({ path, wide }, { pts, N, project }) {
    const line = streets(path, false), d = new Float64Array(N).fill(NaN), turn = new Float64Array(N), seen = [];
    let hint = project(line[0][0], line[0][1]).i;
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1], [bx, bz] = line[i], long = Math.hypot(bx - ax, bz - az), h = Math.atan2(bx - ax, bz - az);
      for (let u = 0; u < long; u += 0.5) { const q = project(ax + (bx - ax) * u / long, az + (bz - az) * u / long, hint); hint = q.i; seen.push({ s: q.s, d: q.d, h }); }
    }
    const from = seen[0].s, to = seen[seen.length - 1].s;
    pts.forEach((p, i) => {
      if (p.s < from || p.s > to) return;
      let best = seen[0]; for (const q of seen) if (Math.abs(q.s - p.s) < Math.abs(best.s - p.s)) best = q;
      d[i] = best.d; turn[i] = wrapAngle(best.h - p.h);
    });
    return { d, turn, wide, from, to, apart: i => d[i] - wide > pts[i].half + 0.4 };
  }

  /* Several alleys as one: spans lists where each begins and ends, span(s) is the one that s lies in or comes to within `early` metres */
  function join(list, pts) {
    if (list.length === 1) { const a = list[0]; a.spans = [a]; a.span = () => a; return a; }
    const d = new Float64Array(pts.length).fill(NaN), turn = new Float64Array(pts.length), wide = list[0].wide;
    for (const a of list) a.d.forEach((v, i) => { if (v === v) { d[i] = v; turn[i] = a.turn[i]; } });
    const span = (s, early = 70) => list.find(a => s > a.from - early && s < a.to) || null;
    return { d, turn, wide, spans: list, span, from: list[0].from, to: list[list.length - 1].to, apart: i => d[i] - wide > pts[i].half + 0.4 };
  }

  function build({ dense, height, half, pads, alley: only, alleys, town, field, lift, shelf, ...rest }) {
    const lanes = alleys || (only ? [only] : []);                   // a course may have several alleys, all equally wide; lift(s, d) raises or lowers the ground there
    let total = 0;
    const cum = [0];
    for (let i = 1; i <= dense.length; i++) {
      const a = dense[i - 1], b = dense[i % dense.length];
      cum.push(total += Math.hypot(b[0] - a[0], b[1] - a[1]));
    }

    // Resample at equal spacing
    const N = Math.round(total / STEP), pts = [];
    for (let i = 0, j = 0; i < N; i++) {
      const want = (i / N) * total;
      while (cum[j + 1] < want) j++;
      const f = (want - cum[j]) / (cum[j + 1] - cum[j]), a = dense[j], b = dense[(j + 1) % dense.length];
      pts.push({ x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f });
    }
    let L = 0;
    pts.forEach((p, i) => { const q = pts[(i + 1) % N]; p.s = L; p.len = Math.hypot(q.x - p.x, q.z - p.z); L += p.len; });
    pts.forEach((p, i) => {
      const a = pts[(i - 1 + N) % N], b = pts[(i + 1) % N];
      p.h = Math.atan2(b.x - a.x, b.z - a.z);            // heading; forward = (sin h, cos h)
      p.y = height(p.s, L); p.half = half(p.s, L);
    });
    pts.forEach((p, i) => { p.k = wrapAngle(pts[(i + 3) % N].h - pts[(i - 3 + N) % N].h) / (6 * L / N); }); // + bends left

    /* Everything about the centre line at distance s */
    function at(s) {
      s = mod(s, L);
      let i = Math.min(N - 1, Math.floor(s / (L / N)));
      while (pts[i].s > s) i--;
      while (i < N - 1 && pts[i + 1].s <= s) i++;
      const a = pts[i], b = pts[(i + 1) % N], f = (s - a.s) / a.len;
      return {
        x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, y: a.y + (b.y - a.y) * f,
        h: a.h + wrapAngle(b.h - a.h) * f, k: a.k + (b.k - a.k) * f, half: a.half + (b.half - a.half) * f, i,
      };
    }
    /* World point d metres left of the centre line */
    function point(s, d) {
      const c = at(s);
      return { x: c.x + Math.cos(c.h) * d, z: c.z - Math.sin(c.h) * d, y: c.y + rise(s, d), h: c.h, half: c.half, i: c.i };
    }
    /* Nearest place on the course. With a hint only nearby road is searched, so nobody can jump to another part of the lap. */
    function project(x, z, hint) {
      let best = Infinity, out = null;
      const from = hint == null ? 0 : hint - 5, to = hint == null ? N : hint + 6;
      for (let q = from; q < to; q++) {
        const i = q < 0 ? q + N : q >= N ? q - N : q, a = pts[i], b = pts[i + 1 < N ? i + 1 : 0];
        const ux = (b.x - a.x) / a.len, uz = (b.z - a.z) / a.len;
        const f = Math.max(0, Math.min(a.len, (x - a.x) * ux + (z - a.z) * uz));
        const dx = x - a.x - ux * f, dz = z - a.z - uz * f, dist = dx * dx + dz * dz;
        if (dist < best) { best = dist; const u = f / a.len; out = { i, s: a.s + f, d: dx * uz - dz * ux, y: a.y + (b.y - a.y) * u, half: a.half + (b.half - a.half) * u }; }
      }
      out.dist = Math.sqrt(best); out.y += rise(out.s, out.d);
      return out;
    }

    /* ----- open ground: height above the centre line, and what it is made of: 0 firm, 1 grass, 2 mud ----- */
    const wide = field && mod(field.to - field.from, L), along = s => mod(s - field.from, L) / wide, STEPS = 512;
    const tables = field && field.trails.map(f => Float64Array.from({ length: STEPS + 2 }, (_, i) => (i >= STEPS ? 0 : f(i / STEPS, 1))));
    const trail = (k, s) => { const u = along(s) * STEPS; if (!(u < STEPS)) return 0; const i = Math.floor(u), t = tables[k]; return t[i] + (t[i + 1] - t[i]) * (u - i); };
    /* A ramp with a pit behind it: { s, d, long, wide, high, pit: [long, half its width] }; s is its foot */
    const ramps = (field && field.ramps) || [];
    /* A shelf: the left side of the road, `high` metres up behind a rock face, from s = from to s = to. Its foot runs out from the left rail over the
       `lead` metres before that. Only somebody thrown up there (racer.up) gets onto it; it ends in a drop back to the road */
    const foot = s => (s < shelf.from ? shelf.half + (shelf.edge - shelf.half) * Math.max(0, (s - shelf.from + shelf.lead) / shelf.lead) : shelf.edge);
    const beside = s => !!shelf && s > shelf.from - shelf.lead && s < shelf.to, above = (s, d) => !!shelf && s >= shelf.from && s < shelf.to && d > shelf.edge;
    function hill(s, d) {
      let y = 0;
      if (field.deck) y += field.deck(s, d);      // raised boardwalks
      for (const [ks, kd, r, h] of field.knolls) { const q = ((s - ks) ** 2 + (d - kd) ** 2) / (r * r); if (q < 1) y += h * (1 - q) * (1 - q); }
      return y;
    }
    function rise(s, d) {
      if (above(s, d)) return shelf.high;
      if (lift) return lift(mod(s, L), d);
      if (!field || !(along(s) < 1)) return 0;
      let y = hill(s, d);
      for (const m of ramps) { const u = (s - m.s) / m.long; if (u > 0 && u <= 1 && Math.abs(d - m.d) < m.wide) y += m.high * u; }
      return y;
    }
    /* Metres from the edge of the nearest path, and of the nearest mud; negative inside */
    const broad = s => { const u = along(s), t = Math.max(0, 1 - Math.min(u, 1 - u) * wide / 26); return field.path + 9 * t * t; };      // half as wide as the dirt road where they part and meet
    function trailEdge(s, d) { let best = Infinity; for (let k = 0; k < tables.length; k++) { const slope = (trail(k, s + 2) - trail(k, s - 2)) / 4; best = Math.min(best, Math.abs(d - trail(k, s)) / Math.hypot(1, slope)); } return best - broad(s); }
    function pitEdge(s, d) {
      let best = Infinity;
      for (const m of ramps) { const [long, half] = m.pit, x = Math.abs(s - m.s - m.long - long / 2) - long / 2 + 6, z = Math.abs(d - m.d) - half + 6; best = Math.min(best, Math.hypot(Math.max(0, x), Math.max(0, z)) + Math.min(0, Math.max(x, z)) - 6); }
      return best;
    }
    function mudEdge(s, d) { let best = pitEdge(s, d); for (const [ms, md, rs, rd] of field.mud) { const a = Math.atan2((d - md) / rd, (s - ms) / rs), q = Math.hypot((s - ms) / rs, (d - md) / rd); best = Math.min(best, (q - 1 - 0.1 * Math.sin(3 * a + ms) - 0.06 * Math.sin(5 * a)) * Math.min(rs, rd)); } return best; }
    function ground(s, d) { return !field || !(along(s) < 1) ? 0 : mudEdge(s, d) < 0 ? 2 : trailEdge(s, d) < 0 ? 0 : 1; }

    /* ----- the walls either side of a place d metres left of the centre: lo and hi, and how far each turns away from the road's direction ----- */
    const alley = lanes.length ? join(lanes.map(a => backstreet(a, { pts, N, project })), pts) : null, walls = { lo: 0, hi: 0, lt: 0, ht: 0 };
    /* A block is [from, to, lo, hi]: pointed at both ends, so that the crossings between blocks can be taken at speed. Its edges at s */
    const edge = (b, s) => { const half = (b[3] - b[2]) / 2, u = Math.min(s - b[0], b[1] - s) / half; return u <= 0 ? null : { mid: (b[2] + b[3]) / 2, half: half * Math.min(1, u), lean: u >= 1 ? 0 : s - b[0] < b[1] - s ? Math.PI / 4 : -Math.PI / 4 }; };
    const blocksBy = town && pts.map(p => town.blocks.filter(b => p.s > b[0] - 5 && p.s < b[1] + 5));
    function sides(p) {                                            // p: { i, s, d, half } as from project()
      const w = walls, q = pts[p.i];
      w.hi = p.half; w.lo = -p.half; w.lt = w.ht = 0;
      if (field || town) { const t = Math.atan((pts[(p.i + 1) % N].half - q.half) / q.len); w.ht = t; w.lt = -t; }
      if (alley && alley.d[p.i] === alley.d[p.i]) {
        const i = p.i, mid = alley.d[i], lo = mid - alley.wide, hi = mid + alley.wide;
        if (!alley.apart(i)) { if (hi > w.hi) { w.hi = hi; w.ht = alley.turn[i]; } }
        else if (p.d > (lo + p.half) / 2) { w.lo = lo; w.hi = hi; w.lt = w.ht = alley.turn[i]; }
      }
      if (beside(p.s)) {
        if (p.up ?? above(p.s, p.d)) { if (p.s >= shelf.from) w.lo = shelf.edge; }
        else { w.hi = Math.min(w.hi, foot(p.s)); if (p.s < shelf.from) w.ht = Math.atan((shelf.edge - shelf.half) / shelf.lead); }
      }
      if (town) for (const b of blocksBy[p.i]) {
        const e = edge(b, p.s); if (!e) continue;
        if (p.d > e.mid) { if (e.mid + e.half > w.lo) { w.lo = e.mid + e.half; w.lt = e.lean; } } else if (e.mid - e.half < w.hi) { w.hi = e.mid - e.half; w.ht = -e.lean; }
      }
      return w;
    }
    // where an alley, a path or a ramp has a boost strip, it lies in its middle
    const nearest = s => pts.reduce((b, p, i) => (Math.abs(p.s - s) < Math.abs(pts[b].s - s) ? i : b), 0);
    const strips = [...pads, ...lanes.flatMap(a => a.pads.map(s => [s, alley.d[nearest(s)]])), ...(town ? town.pads : []), ...(field ? field.pads.map(([k, s]) => [s, trail(k, s)]) : []), ...ramps.map(m => [m.s + 8, m.d])];
    /* Five item boxes in a row across the road; in the field they hang over the paths, in town over the streets */
    const spread = [-10, -5, 0, 5, 10], boxesAt = s => (town && town.boxes[s] ? town.boxes[s] : field && along(s) < 1 ? [trail(2, s) - 2.6, trail(2, s) + 2.6, trail(1, s), trail(0, s) - 2.6, trail(0, s) + 2.6] : spread.map(d => d * at(s).half / HALF));
    // Boost strips: where along the lap, and how far left of centre
    return { zones: {}, traffic: null, cows: null, ...rest, alley: alley || null, town: town ? { ...town, edge } : null, field: field ? { ...field, ramps, hill, trail, trailEdge, mudEdge, pitEdge, along, broad } : null, sides, ground, rise, lift: lift || null, boxesAt, shelf: shelf ? { ...shelf, foot, beside, above } : null, pts, N, L, HALF, pads: strips.map(([s, d], i) => ({ s, d, ...point(s, d), aside: i >= pads.length })), at, point, project, wrapAngle, mod };
  }

  /* ---------- the courses, in race order ---------- */
  const PLANS = {
    /* A country lap: round the plaza of a small town, up a winding two-lane highway through the redwoods, down a dirt road among
       cows and vineyards, and home. `detour` is where the highway is closed; `lanes` are the two-way traffic (highway.js), `cows` where cattle cross. */
    redwood: () => build({
      id: 'redwood', name: 'Redwood Ramble',
      dense: streets([
        [415.1, -330], [-180, -330, 60], [-262, -208, 60], [-398, -238, 55], [-446, -118, 60], [-328, -62, 50], [-345, 62, 50], [-482, 72, 50], [-505, 195, 58], [-392, 226, 55],
        [-368, 412, 38], [-245, 392, 50], [-196, 282, 50], [-78, 284, 52], [-32, 392, 50], [120, 362, 260], [292, 205, 260], [446, 172, 72], [432, 20, 90], [360, -70, 80], [400, -190, 70], [500, -220, 50], [500, -330, 45],
      ].map(([x, y, r]) => [-x, y, r])),
      height: keyed([[0, 6], [560, 6.5], [700, 9], [860, 15], [1030, 23], [1190, 27], [1360, 36], [1520, 40], [1700, 43], [1850, 42], [1990, 34], [2100, 26], [2250, 15], [2400, 11.5], [2540, 13], [2670, 10], [2744, 13.5], [2874, 11], [2984, 12], [3144, 6.5], [3244, 6]]),
      half: keyed([[0, 13], [8, 13], [70, 50], [530, 50], [594, 12], [1680, 12], [1750, 10.5], [2110, 10.5], [2184, 11], [2246, 50], [2574, 50], [2652, 12], [3244, 12], [3284, 13]]),
      pads: [[795, 0], [1030, 4], [1138, -5], [1375, 0], [1775, -3.5], [1990, 4], [2110, 0], [2746, -4], [3004, 5], [3240, 3]],
      rows: [124, 195, 215, 290, 386, 456, 660, 1262, 1875, 2420, 2704, 3114],
      zones: { town: 590, detour: 1700, forest: 2130, dirt: [1700, 2676], bridge: [2724, 2772] },
      // side roads: s where the bend starts, way it leaves (+1 onwards), how sharply, and metres of straight before the dark. `left` is where the oncoming side has its own
      traffic: { lane: 5.5, speed: 19.6, slow: 12, fast: 590, count: 13, around: [[205, 262, -21.5], [306, 363, 21.5]], over: [[597, 527, 41]], ends: [{ s: 112, way: -1, angle: Math.PI / 2, radius: 7, out: 1.5, hide: 11, left: { s: 78, angle: 0.7, radius: 22, out: 30, hide: 13 } }, { s: 1592, way: 1, angle: 1.08, radius: 26, out: 34 }] },
      cows: [[2196, 2], [2280, 3], [2422, 4], [2586, 3]],
      // blocks of houses: from, to, and how far left of the middle they begin and end. Four rows of streets, and a plaza everybody has to go round
      town: {
        to: 600,
        blocks: [[70, 141, 13, 33], [70, 141, -33, -13], [163, 226, 13, 33], [163, 226, -33, -13], [238, 330, -20, 20], [350, 421, -33, -13], [443, 506, -33, -13], [348, 502, 13, 20.5], [348, 502, 29.5, 37]],
        plaza: 4, alley: [7, 8],
        pads: [[104, 38.5], [192, 38.5], [104, -41.5], [372, 25], [428, 25], [484, 25], [408, 40.8], [392, -41.5], [472, -41.5], [408, 5]],
        boxes: { 124: [35, 38.5, 42, 45.5, 48], 195: [-44, -39, 3, 8, -1], 215: [35, 38.5, 42, 45.5, 48], 290: [24, 29, 34, 39, 44], 386: [-1, 4, 9, 40.5, 46], 456: [39, 41.25, 43.5, 45.75, 48] },
        // the street with the oncoming cars also has the most item boxes, so whoever comes along with empty hands is keener on it
        keen: { L1: 1.8, L2: 1.8, left: 1.3, O: 2 },
        // the lanes computer drivers keep to between one crossing and the next, [metres left of the middle, how much that varies], and
        // how they go on from each: [lane, how often, from s, to s]
        lanes: { start: [0, 0], R1: [-41.5, 3], M1: [5, 2.5], L1: [38.5, 2], R2: [-41.5, 3], M2: [5, 2.5], L2: [38.5, 2], right: [-36.5, 2.5], left: [30, 3], R3: [-41.5, 3], M3: [5, 2.5], A: [25, 1], O: [40, 0.6], R4: [-41.5, 3], M4: [5, 2.5], endR: [-4, 2], endM: [2, 2], endL: [-0.5, 1.2] },
        next: {
          start: [['R1', 3, -5, 81], ['M1', 3, 20, 80], ['L1', 3, -5, 81]],
          R1: [['R2', 2, 120, 180], ['M2', 1, 108, 196]], M1: [['M2', 2, 120, 180], ['R2', 1, 108, 196], ['L2', 1, 110, 194]], L1: [['L2', 2, 120, 180], ['M2', 1, 110, 194]],
          R2: [['right', 1, 205, 262]], M2: [['left', 3, 205, 262], ['right', 1, 200, 266]], L2: [['left', 1, 205, 262]],
          left: [['A', 4, 304, 347], ['O', 3, 304, 347], ['M3', 3, 304, 362]], right: [['R3', 3, 306, 350], ['M3', 1, 303, 371]],
          R3: [['R4', 2, 400, 460], ['M4', 1, 388, 476]], M3: [['M4', 3, 400, 460], ['R4', 1, 388, 476]],
          R4: [['endR', 1, 489, 569]], M4: [['endM', 1, 500, 566]], A: [['endL', 1, 499, 569]], O: [['endL', 1, 498, 572]],
        },
      },
      field: {
        from: 2190, to: 2655, path: 4.6,
        // paths from one end of the field (0) to the other (1), metres left of the middle; the racers use the first three
        // The last three go round the ramps of the first three
        trails: [
          [[0, 0], [0.15, 27], [0.30, 34], [0.52, 34], [0.68, 22], [0.84, 22], [1, 0]], [[0, 0], [0.2, 2], [0.35, 10], [0.5, -4], [0.62, 3], [0.84, 3], [1, 0]], [[0, 0], [0.15, -24], [0.32, -20], [0.48, -33], [0.72, -33], [0.86, -18], [1, 0]],
          [[0, 0], [0.15, 27], [0.28, 32], [0.38, 17], [0.45, 17], [0.56, 33], [0.68, 22], [0.84, 22], [1, 0]], [[0, 0], [0.2, 2], [0.35, 10], [0.5, -4], [0.6, 2], [0.71, -14], [0.79, -14], [0.9, 2], [1, 0]], [[0, 0], [0.15, -24], [0.32, -20], [0.46, -32], [0.58, -16], [0.65, -16], [0.76, -33], [0.86, -18], [1, 0]],
        ].map(keyed),
        ramps: [[2350, 34], [2508, 3], [2444, -33]].map(([s, d]) => ({ s, d, long: 14, wide: 5, high: 2.8, pit: [30, 11] })),
        pads: [[0, 2550], [2, 2300], [1, 2400]],
        // s, d and how far they reach: knolls with their height, mud along and across
        knolls: [[2310, -14, 17, 3.3], [2350, -4, 16, 2.9], [2392, 14, 14, 3.2], [2436, 4, 17, 3.5], [2484, 24, 16, 3.2], [2548, -26, 15, 3], [2592, 30, 15, 2.8]],
        mud: [[2300, 12, 9, 5], [2326, 20, 8, 4], [2404, -12, 11, 7], [2456, 14, 9, 5], [2478, 42, 9, 5], [2594, -26, 9, 5]],
      },
    }),
    /* A lap of a seaside town and the cliffs beyond it. `zones` names what the road runs through, `highway` is where the traffic lives. */
    coast: () => build({
      id: 'coast', name: 'Pelican Coast',
      dense: streets([
        [-400, 10], [-400, -135, 42], [-296, -128, 36], [-272, -212, 44], [-120, -206, 160], [-10, -172, 120], [110, -250, 120], [240, -205, 125], [352, -262, 88], [456, -150, 88],
        [398, -10, 125], [470, 135, 105], [388, 252, 84], [240, 222, 130], [110, 268, 130], [0, 252, 42], [-14, 104, 36], [-142, 96, 36], [-150, 232, 38], [-290, 246, 60], [-400, 300, 70], [-528, 236, 52], [-512, 118, 42], [-400, 100, 40],
      ]),
      height: keyed([[0, 5], [150, 5.5], [330, 14], [430, 22], [560, 30], [760, 36], [950, 31], [1180, 38], [1400, 31], [1600, 33], [1720, 30], [1850, 22], [2000, 11], [2130, 9], [2235, 16], [2330, 12], [2440, 6.5], [2480, 6], [2830, 6]]),
      half: keyed([[0, 13], [105, 13], [135, 11.5], [328, 11.5], [364, 20], [1750, 20], [1814, 11.5], [2440, 11.5], [2465, 11], [2830, 11], [2880, 13]]),
      pads: [[78, -5], [306, 3], [480, 9.75], [735, -9.75], [1215, 9.75], [1470, -9.75], [1690, 3.25], [1955, 5], [2195, -4], [2325, 5], [2590, -4], [2815, 4]],
      rows: [255, 610, 1000, 1390, 1920, 2350, 2700],
      zones: { tunnels: [[345, 430], [1726, 1796]], highway: [330, 1800], bridge: [1572, 1694], pier: [2442, 2828] },
      traffic: { from: 366, to: 1786, merge: 58, lanes: [-16.25, -9.75, -3.25, 3.25, 9.75, 16.25], count: 18 },
    }),
    sunway: () => build({
      id: 'sunway', name: 'Sunway Loop',
      dense: spline([
        [0, -185], [95, -186], [185, -178], [262, -140], [290, -62], [258, 12], [184, 38], [128, 84],
        [140, 150], [128, 214], [58, 246], [-36, 240], [-104, 196], [-128, 122], [-182, 72],
        [-262, 40], [-300, -34], [-274, -118], [-196, -170], [-96, -184],
      ]),
      height: (s, L) => { const u = (s / L) * 2 * Math.PI; return 9 + 4.5 * Math.sin(2 * u - 1.4) + 2.2 * Math.sin(3 * u + 0.6); },
      half: () => HALF,
      pads: [[190, 5], [430, -6], [690, 6], [905, -4], [1120, 5], [1390, -5]],
      rows: [265, 560, 830, 1240, 1570],
    }),
  };
  const courses = {}, followers = [], list = [];
  const course = id => courses[id] ||= PLANS[id]();

  /* The cups, in the order they are shown, and how many laps each of their races takes */
  const CUPS = [
    { id: 'classic', name: 'Classic Cup', color: '#1473e6', laps: 2 },
    { id: 'prototype', name: 'Prototype Cup', color: '#d9501e', laps: 1 },
    { id: 'star', name: 'Star Cup', color: '#7a2fd0', laps: 1 },
  ];

  const Track = globalThis.Track = {
    list, course, build, streets, spline, keyed,
    /* Adds a course to a cup. plan() returns build({ ... }) with the same id and name. The scenery goes in World.sets[id], any music of its own through Sound.addSong.
       order: place within the cup, smallest first */
    add({ id, name, cup = 'prototype', order = list.length, plan }) {
      if (list.some(t => t.id === id)) return;
      PLANS[id] = plan; list.push({ id, name, cup, order }); list.sort((a, b) => a.order - b.order);
    },
    /* The cups that have anything to race, each with its courses */
    cups: () => CUPS.map(c => ({ ...c, tracks: list.filter(t => t.cup === c.id) })).filter(c => c.tracks.length),
    /* Race on another course from now on */
    use(id) {
      if (Track.id === id) return Track;
      for (const k in Track) if (!always.has(k)) Track[k] = null;          // nothing of the last course may linger: each has parts of its own
      Object.assign(Track, course(id)); for (const f of followers) f(Track); return Track;
    },
    /* Calls f(Track) now and after every switch */
    follow(f) { followers.push(f); f(Track); },
  };
  const always = new Set(Object.keys(Track));
  [['redwood', 'Redwood Ramble'], ['coast', 'Pelican Coast'], ['sunway', 'Sunway Loop']].forEach(([id, name], order) => Track.add({ id, name, cup: 'classic', order, plan: PLANS[id] }));
  Track.use(list[0].id);
}
