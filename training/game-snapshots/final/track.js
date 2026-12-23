/* Sunway Loop: the course as pure maths (no rendering), shared by physics, AI, minimap and scenery.
   s = distance along the centre line from the start line; d = signed distance to the LEFT of it. */
{
  const CONTROL = [
    [0, -185], [95, -186], [185, -178], [262, -140], [290, -62], [258, 12], [184, 38], [128, 84],
    [140, 150], [128, 214], [58, 246], [-36, 240], [-104, 196], [-128, 122], [-182, 72],
    [-262, 40], [-300, -34], [-274, -118], [-196, -170], [-96, -184],
  ];
  const HALF = 15;       // centre line to guardrail
  const STEP = 2;        // spacing of samples along the centre line

  const catmull = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const wrapAngle = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

  const dense = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) for (let k = 0; k < 60; k++) {
    const p = [-1, 0, 1, 2].map(o => CONTROL[(i + o + n) % n]);
    dense.push([0, 1].map(ax => catmull(p[0][ax], p[1][ax], p[2][ax], p[3][ax], k / 60)));
  }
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
    const u = (p.s / L) * 2 * Math.PI;
    p.y = 9 + 4.5 * Math.sin(2 * u - 1.4) + 2.2 * Math.sin(3 * u + 0.6);
  });
  pts.forEach((p, i) => { p.k = wrapAngle(pts[(i + 3) % N].h - pts[(i - 3 + N) % N].h) / (6 * L / N); }); // + bends left

  const mod = (a, m) => ((a % m) + m) % m;

  /* Everything about the centre line at distance s */
  function at(s) {
    s = mod(s, L);
    let i = Math.min(N - 1, Math.floor(s / (L / N)));
    while (pts[i].s > s) i--;
    while (i < N - 1 && pts[i + 1].s <= s) i++;
    const a = pts[i], b = pts[(i + 1) % N], f = (s - a.s) / a.len;
    return {
      x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, y: a.y + (b.y - a.y) * f,
      h: a.h + wrapAngle(b.h - a.h) * f, k: a.k + (b.k - a.k) * f, i,
    };
  }
  /* World point d metres left of the centre line */
  function point(s, d) {
    const c = at(s);
    return { x: c.x + Math.cos(c.h) * d, z: c.z - Math.sin(c.h) * d, y: c.y, h: c.h, i: c.i };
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
      if (dist < best) { best = dist; out = { i, s: a.s + f, d: dx * uz - dz * ux, y: a.y + (b.y - a.y) * (f / a.len) }; }
    }
    out.dist = Math.sqrt(best);
    return out;
  }

  // Boost strips: where along the lap, and how far left of centre
  const pads = [[190, 5], [430, -6], [690, 6], [905, -4], [1120, 5], [1390, -5]].map(([s, d]) => ({ s, d, ...point(s, d) }));

  globalThis.Track = { pts, N, L, HALF, pads, at, point, project, wrapAngle, mod };
}
