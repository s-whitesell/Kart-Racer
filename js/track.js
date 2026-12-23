/* The courses as pure maths (no rendering), shared by physics, AI, minimap and scenery.
   s = distance along the centre line from the start line; d = signed distance to the LEFT of it.
   Track is the course in use. Track.use(id) switches it for everybody; files that keep their own copies of its parts
   refresh them through Track.follow(). The road may be of any width: `half` (centre line to guardrail) comes with every place. */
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
  /* Straights joined by round corners: [x, z, radius]. The first point lies on a straight and is the start line. */
  function streets(corners) {
    const dense = [[corners[0][0], corners[0][1]]], n = corners.length;
    for (let i = 1; i < n; i++) {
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

  function build({ dense, height, half, pads, ...rest }) {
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
      return { x: c.x + Math.cos(c.h) * d, z: c.z - Math.sin(c.h) * d, y: c.y, h: c.h, half: c.half, i: c.i };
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
      out.dist = Math.sqrt(best);
      return out;
    }

    // Boost strips: where along the lap, and how far left of centre
    return { zones: {}, traffic: null, cows: null, ...rest, pts, N, L, HALF, pads: pads.map(([s, d]) => ({ s, d, ...point(s, d) })), at, point, project, wrapAngle, mod };
  }

  /* ---------- the courses, in race order ---------- */
  const PLANS = {
    /* A country lap: round the plaza of a small town, up a winding two-lane highway through the redwoods, down a dirt road among
       cows and vineyards, and home. `detour` is where the highway is closed; `lanes` are the two-way traffic (highway.js), `cows` where cattle cross. */
    redwood: () => build({
      id: 'redwood', name: 'Redwood Ramble',
      dense: streets([
        [250, -330], [105, -330, 30], [105, -215, 30], [-35, -215, 30], [-35, -322, 32], [-180, -322, 60], [-262, -208, 60], [-398, -238, 55], [-446, -118, 60], [-328, -62, 50], [-345, 62, 50], [-482, 72, 50], [-505, 195, 58], [-392, 226, 55],
        [-368, 412, 38], [-245, 392, 50], [-196, 282, 50], [-78, 284, 52], [-32, 392, 50], [92, 402, 60], [150, 290, 58], [62, 190, 52], [112, 86, 55], [240, 108, 60], [326, 214, 58], [446, 172, 72], [432, 20, 90], [338, -66, 80], [402, -186, 90], [384, -330, 45],
      ].map(([x, y, r]) => [-x, y, r])),
      height: keyed([[0, 6], [560, 6.5], [700, 9], [860, 15], [1030, 23], [1190, 27], [1360, 36], [1520, 40], [1700, 43], [1850, 42], [1990, 34], [2100, 26], [2260, 16], [2400, 11.5], [2510, 14], [2640, 10], [2790, 13], [2930, 10], [3060, 13.5], [3190, 11], [3300, 12], [3460, 6.5], [3560, 6]]),
      half: keyed([[0, 13], [90, 13], [120, 12], [1680, 12], [1750, 10.5], [2110, 10.5], [2180, 11], [2920, 11], [2960, 12], [3560, 12], [3600, 13]]),
      pads: [[36, 0], [300, 4], [530, -5], [795, 0], [1030, 4], [1138, -5], [1375, 0], [1775, -3.5], [1990, 4], [2110, 0], [2360, 4], [2515, -4], [2742, 4], [3062, -4], [3320, 5], [3590, 4]],
      rows: [190, 660, 1262, 1875, 2455, 2920, 3430],
      zones: { town: 566, detour: 1700, forest: 2130, dirt: [1700, 2925], bridge: [3040, 3088] },
      // side roads: s where the bend starts, way it leaves (+1 onwards), how sharply, and metres of straight before the dark
      traffic: { lane: 5.5, speed: 19.6, slow: 12, fast: 566, count: 13, ends: [{ s: 78, way: -1, angle: Math.PI / 2, radius: 13, out: 16 }, { s: 1592, way: 1, angle: 1.08, radius: 26, out: 34 }] },
      cows: [[2212, 2], [2332, 3], [2565, 2], [2692, 3], [2805, 2]],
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
  const courses = {}, followers = [];
  const course = id => courses[id] ||= PLANS[id]();

  const Track = globalThis.Track = {
    list: Object.keys(PLANS).map(id => ({ id, name: course(id).name })), course,
    /* Race on another course from now on */
    use(id) { if (Track.id !== id) { Object.assign(Track, course(id)); for (const f of followers) f(Track); } return Track; },
    /* Calls f(Track) now and after every switch */
    follow(f) { followers.push(f); f(Track); },
  };
  Track.use(Track.list[0].id);
}
