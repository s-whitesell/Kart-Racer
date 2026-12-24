/* The models of the road traffic on every course, and where each one has its lamps. No course and no race in here: coast.js, columbia.js, bayou.js and
   redwood-farms.js ask for a vehicle with make(set, kind, paint) and get one Kit model that faces +z and is as long and wide as the race rules say.
   Bodies are side views (z, y) pulled out to the width of the vehicle, with the wheel arches cut out of them.
   lamps(set, kind) is the list that traffic-lights.js lights up. The glass of every lamp is part of the model too, unlit, so a vehicle that
   tumbles through the air or has its signal between two blinks still has its lamps.
   Whatever is added inside small(P, ...) is left out of the simple version of the model, which is drawn far away and in the shadow. */
{
  const T = THREE, PI = Math.PI, SIDES = [1, -1], HALF = [0, 0, PI / 2], NOSE = [PI / 2, 0, 0];
  const DARK = '#2b2a38', TYRE = '#26242f', CHROME = '#d5dbe2', STEEL = '#7d8391', CREAM = '#fff3dc', WHITE = '#f6f7f8', NONE = new T.BufferGeometry();
  for (const k of ['position', 'normal']) NONE.setAttribute(k, new T.Float32BufferAttribute([], 3));
  const GLASS = { road: ['#4f97b8', '#a9e2f2'], metro: ['#3d5e72', '#86aabb'], farm: ['#5aa5c4', '#b6e8f4'] };      // window, and the sky that shows in it

  /* ---------- shapes ---------- */
  /* An outline through points [z, y, how much of the corner is rounded off] */
  function outline(points, start) {
    const s = start || new T.Shape(), n = points.length;
    points.forEach(([x, y, r = 0], i) => {
      const a = points[i ? i - 1 : n - 1], b = points[(i + 1) % n], to = q => { const l = Math.hypot(q[0] - x, q[1] - y) || 1, f = Math.min(r, l * 0.48) / l; return [x + (q[0] - x) * f, y + (q[1] - y) * f]; };
      const p = r ? to(a) : [x, y]; if (i || start) s.lineTo(...p); else s.moveTo(...p); if (r) s.quadraticCurveTo(x, y, ...to(b));
    });
    return s;
  }
  /* The same outline drawn in by a distance: the flat side of a body with rounded edges. three.js can do this itself, but then divides the side into triangles
     as if it were still full size, and thin ones turn over */
  function inset(points, by) {
    const list = points.filter((p, i) => p.distanceTo(points[(i + 1) % points.length]) > 1e-4), n = list.length, turn = T.ShapeUtils.area(list) > 0 ? 1 : -1;
    return new T.Shape(list.map((p, i) => {
      const a = p.clone().sub(list[(i + n - 1) % n]).normalize(), b = list[(i + 1) % n].clone().sub(p).normalize(), x = -(a.y + b.y), y = a.x + b.x, l = Math.hypot(x, y) || 1, half = Math.max(0.35, (-a.y * x + a.x * y) / l);
      return new T.Vector2(p.x + turn * x / l * by / half, p.y + turn * y / l * by / half);
    }));
  }
  /* Pulled out to a width; edges: how far they are rounded; lean: how much each side comes in towards the top, from y0 to y1 */
  function pull(shape, wide, edge, lean, plainer) {
    const g = new T.ExtrudeGeometry(edge ? inset(shape.getPoints(plainer ? 2 : 4), edge) : shape, { depth: Math.max(0.01, wide - 2 * edge), bevelEnabled: edge > 0, bevelSize: edge, bevelThickness: edge, bevelSegments: plainer ? 1 : 2, curveSegments: plainer ? 2 : 4 });
    g.translate(0, 0, -Math.max(0.01, wide - 2 * edge) / 2).rotateY(-PI / 2); if (lean) crease(g, lean[1]);
    if (lean) slant(g, lean);
    if (!plainer) g.userData.plain = () => pull(shape, wide, edge, lean, true);
    return g;
  }
  /* Cuts every face that crosses the height y in two, so that a side can bend there */
  function crease(g, y) {
    const { position: p, normal: n } = g.attributes, P = [], N = [], a = [0, 1, 2].map(() => new T.Vector3()), v = new T.Vector3(), put = q => { P.push(q.x, q.y, q.z); N.push(v.x, v.y, v.z); };
    for (let i = 0; i < p.count; i += 3) {
      a.forEach((q, k) => q.fromBufferAttribute(p, i + k)); v.fromBufferAttribute(n, i); const up = a.map(q => q.y > y), k = up.findIndex((u, k) => u !== up[(k + 1) % 3] && u !== up[(k + 2) % 3]);
      if (k < 0 || a.some(q => Math.abs(q.y - y) < 1e-4)) { a.forEach(put); continue; }
      const [A, B, C] = [a[k], a[(k + 1) % 3], a[(k + 2) % 3]], D = A.clone().lerp(B, (y - A.y) / (B.y - A.y)), E = A.clone().lerp(C, (y - A.y) / (C.y - A.y)); [A, D, E, D, B, C, D, C, E].forEach(put);
    }
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.deleteAttribute('uv');
  }
  function slant(g, [by, y0, y1]) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), t = Math.max(0, Math.min(1.2, (p.getY(i) - y0) / (y1 - y0))); p.setX(i, x - Math.sign(x) * by * t); } return g; }
  /* The lower half of a vehicle: `top` from the front bumper over the bonnet to the back, flat below at height y, with an arch over every wheel */
  function hull(top, y, wheels, room = 0.1) {
    // how thin it gets over the wheels: rounding must not eat all of it
    const over = z => { let i = 0; while (i < top.length - 2 && top[i + 1][0] > z) i++; const [a, b] = [top[i], top[i + 1]]; return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0] || 1))); };
    const s = new T.Shape(), ends = top.map(([z, h, r], i) => [z, i && i < top.length - 1 ? h : y, r]);      // no two points of the outline may lie close together, or the rounded edge folds over
    for (const [z, r] of [...wheels].sort((a, b) => a[0] - b[0])) { const R = r + room, a = Math.asin(Math.max(-1, Math.min(1, (y - r) / R))); s.absarc(z, r, R, PI - a, a, true); }
    outline(ends, s); s.userData = { thin: Math.min(...wheels.map(([z, r]) => Math.min(over(z), over(z + r * 0.6), over(z - r * 0.6)) - 2 * r - room)) }; return s;
  }
  /* Small things that are not worth drawing from afar */
  function small(P, make) { const from = P.list.length; make(P); for (let i = from; i < P.list.length; i++) { const g = P.list[i][0]; g.userData.simple = NONE; } return P; }
  /* Balls are shared between models, so anything inside small() needs its own */
  const dot = (P, c, p, r) => P.add(new T.SphereGeometry(1, 8, 6), c, p, [0, 0, 0], r);

  const body = (P, c, shape, wide, edge = 0.12, lean) => P.add(pull(shape, wide, Math.min(edge, (shape.userData?.thin ?? 1) * 0.4), lean), c);
  /* A window in both sides of a vehicle; x: half its width there */
  function side(P, [glass, sky], x, points, lean, shine = true) {
    for (const e of SIDES) {
      const g = pull(outline(points), 0.05, 0); g.translate(e * x, 0, 0); if (lean) slant(g, lean); g.userData.plain = undefined; P.add(g, glass);
      if (!shine) continue; const ys = points.map(q => q[1]), lo = Math.min(...ys), h = Math.max(...ys) - lo, y0 = lo + h * 0.2, y1 = lo + h * 0.8;
      const across = y => { let a = 1e9, b = -1e9; points.forEach((p, i) => { const q = points[(i + 1) % points.length]; if ((p[1] - y) * (q[1] - y) <= 0 && p[1] !== q[1]) { const z = p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]); a = Math.min(a, z); b = Math.max(b, z); } }); return [a, b]; }, [a0, b0] = across(y0), [a1, b1] = across(y1), a = Math.max(a0, a1), b = Math.min(b0, b1);
      if (b - a > 0.55) small(P, () => P.bare(() => { for (const [dz, w] of [[-0.24, 0.15], [0, 0.07]]) { const z = (a + b) / 2 + dz, k = pull(outline([[z - 0.1, y0], [z - 0.1 + w, y0], [z + 0.12 + w, y1], [z + 0.12, y1]]), 0.06, 0); k.translate(e * (x + 0.004), 0, 0); if (lean) slant(k, lean); P.add(k, sky); } }));
    }
  }
  /* A pane across the front (way 1) or the back (-1), lying on the slope from [z, y] below to [z, y] above */
  function pane(P, [glass, sky], [z0, y0], [z1, y1], wide, way, shine = true) {
    const long = Math.hypot(z1 - z0, y1 - y0), a = Math.atan2(z1 - z0, y1 - y0), at = (u, out) => [z0 + (z1 - z0) * u + way * Math.cos(a) * out, y0 + (y1 - y0) * u - way * Math.sin(a) * out], [z, y] = at(0.5, 0.01);
    P.add(new T.BoxGeometry(wide, long * 0.84, 0.07), glass, [0, y, z], [a, 0, 0]);
    if (shine) small(P, () => P.bare(() => { const [zs, ys] = at(0.5, 0.02); for (const [x, w] of [[wide * 0.2, 0.2], [wide * 0.2 - 0.3, 0.08]]) P.add(new T.BoxGeometry(w, long * 0.66, 0.07), sky, [x, ys, zs], [a, 0, -0.42]); }));
  }
  /* Tyre, rim, hub and bolts, on both sides */
  function wheels(P, track, r, zs, { rim = CHROME, hub = STEEL, width = 0.46, bolts = 5, twin = false } = {}) {
    for (const z of zs) for (const e of SIDES) {
      const x = e * track, out = e * width / 2;
      P.cyl(TYRE, [x, r, z], r, r, width, HALF, 18).cyl(rim, [x + out * 0.96, r, z], r * 0.6, r * 0.64, 0.08, [0, 0, -e * PI / 2], 14);
      if (twin) P.cyl(TYRE, [x - e * (width + 0.06), r, z], r, r, width, HALF, 14);
      small(P, () => { P.cyl(hub, [x + out * 1.06, r, z], r * 0.2, r * 0.24, 0.12, [0, 0, -e * PI / 2], 10); P.bare(() => { for (let i = 0; i < bolts; i++) { const a = i * 2 * PI / bolts; P.cyl(DARK, [x + out * 1.1, r + Math.cos(a) * r * 0.42, z + Math.sin(a) * r * 0.42], r * 0.1, r * 0.1, 0.03, HALF, 6); } }); });
    }
  }
  /* A straight line across both sides: a crease, the gap of a door */
  const line = (P, c, x, y, z, h, l, thick = 0.03) => small(P, () => P.bare(() => { for (const e of SIDES) P.add(new T.BoxGeometry(thick, h, l), c, [e * x, y, z]); }));
  const handles = (P, x, y, zs, c = CHROME) => small(P, () => { for (const e of SIDES) for (const z of zs) P.add(new T.BoxGeometry(0.08, 0.08, 0.3), c, [e * x, y, z]); });
  const mirrors = (P, c, x, y, z, tall = 0.32) => small(P, () => { for (const e of SIDES) P.add(new T.BoxGeometry(0.22, 0.05, 0.07), DARK, [e * (x + 0.04), y - tall * 0.3, z]).box(c, [e * (x + 0.17), y, z], [0.16, tall, 0.22], 0.05).add(new T.BoxGeometry(0.12, tall * 0.76, 0.02), '#bfe0ec', [e * (x + 0.17), y, z - 0.115]); });
  const plate = (P, y, z, way, x = 0) => small(P, () => { P.add(new T.BoxGeometry(0.72, 0.3, 0.04), '#fdfdf6', [x, y, z]); P.bare(() => { for (let i = 0; i < 4; i++) P.add(new T.BoxGeometry(0.09, 0.14, 0.02), '#3f5f9a', [x - 0.22 + i * 0.145, y, z + way * 0.025]); }); });
  const grille = (P, y, z, w, h, bars = 4, c = CHROME, back = DARK) => { P.add(new T.BoxGeometry(w, h, 0.08), back, [0, y, z]); small(P, () => { for (let i = 0; i < bars; i++) P.add(new T.BoxGeometry(w * 0.96, h / bars * 0.42, 0.06), c, [0, y - h / 2 + h * (i + 0.5) / bars, z + 0.04]); }); };
  const wipers = (P, y, z, a, w, two = true) => small(P, () => { for (const x of two ? [-w * 0.24, w * 0.2] : [0]) P.add(new T.BoxGeometry(w * 0.36, 0.045, 0.05), DARK, [x, y, z], [a, 0, 0.14]); });
  const pipe = (P, x, y, z) => small(P, () => { P.cyl(STEEL, [x, y, z], 0.09, 0.09, 0.4, NOSE, 10).cyl(DARK, [x, y, z - 0.2], 0.06, 0.06, 0.02, NOSE, 8); });
  const flaps = (P, x, r, zs, w = 0.5) => small(P, () => { for (const e of SIDES) for (const z of zs) P.add(new T.BoxGeometry(w, r * 0.95, 0.05), DARK, [e * x, r * 0.75, z - r - 0.14]); });
  const bumper = (P, c, y, z, w, h = 0.28, d = 0.26) => P.box(c, [0, y, z], [w, h, d], 0.13);

  /* ---------- lamps ----------
     { head, tail, turn, top }: lists of [x, y, z, width, height]. No height: a round one. x other than 0 stands for one on either side. Those with z > 0 look
     ahead, the others back. top: the third red light, for the few that have one; mark: small lamps that only show that something is tall */
  const LENS = { head: '#e9eef0', tail: '#b3142a', top: '#b3142a', turn: '#d9771a', mark: '#d9771a', stop: '#b3142a' };
  function fit(P, list) {
    for (const k in list) for (const [x, y, z, w, h] of list[k]) for (const e of x ? SIDES : [1]) {
      const way = z < 0 ? -1 : 1, rim = k === 'head' ? CHROME : k === 'mark' ? DARK : '#4a4352', edge = k === 'head' ? 0.13 : 0.08;
      if (h) P.box(rim, [e * x, y, z - way * 0.1], [w + edge, h + edge, 0.2], 0.05).add(new T.BoxGeometry(w, h, 0.05), LENS[k], [e * x, y, z]);
      else P.cyl(rim, [e * x, y, z - way * 0.1], w / 2 + edge * 0.7, w / 2 + edge * 0.7, 0.22, NOSE, 16).cyl(LENS[k], [e * x, y, z], w / 2, w / 2, 0.05, NOSE, 14);
    }
    return P;
  }

  /* ---------- holiday traffic: Pelican Coast, Tokyo Afterglow, Key Lime Causeway, Redwood Ramble ---------- */
  const G = GLASS.road;
  const road = {
    /* the surfers' estate car, with wooden flanks */
    wagon: { paints: ['#3fb6c9', '#e8574a', '#7fb069'], lamps: { head: [[1.02, 1.12, 3.24, 0.52]], tail: [[1.24, 1.22, -3.25, 0.26, 0.6]], turn: [[1.24, 0.78, -3.25, 0.26, 0.2], [1.02, 0.7, 3.27, 0.34, 0.16]] }, make(P, c) {
      const lean = [0.2, 1.5, 2.5]; body(P, c, hull([[3.2, 0.5], [3.22, 1.3, 0.24], [2.9, 1.5, 0.3], [1.3, 1.6], [-3.05, 1.58, 0.16], [-3.2, 1.2, 0.2], [-3.2, 0.5]], 0.46, [[2.05, 0.6], [-2.05, 0.6]]), 2.96, 0.16);
      body(P, c, outline([[1.5, 1.5], [0.62, 2.55, 0.3], [-2.75, 2.55, 0.35], [-3.08, 1.5]]), 2.7, 0.12, lean); P.box(CREAM, [0, 2.56, -1.05], [2.16, 0.1, 3.3], 0.05);
      side(P, G, 1.35, [[1.16, 1.64], [0.5, 2.38, 0.1], [-0.34, 2.38], [-0.34, 1.64]], lean); side(P, G, 1.35, [[-0.5, 1.64], [-0.5, 2.38], [-1.5, 2.38], [-1.5, 1.64]], lean); side(P, G, 1.35, [[-1.66, 1.64], [-1.66, 2.38], [-2.6, 2.38, 0.12], [-2.78, 1.64]], lean);
      pane(P, G, [1.5, 1.5], [0.66, 2.5], 2.12, 1); pane(P, G, [-3.08, 1.5], [-2.8, 2.5], 1.95, -1); wipers(P, 1.68, 1.42, -0.7, 2.1);
      for (const e of SIDES) P.box('#b8793f', [e * 1.475, 1.12, -0.05], [0.06, 0.5, 2.7], 0.02); small(P, () => { for (const e of SIDES) { for (const [y, h, l, z] of [[1.4, 0.08, 2.8, -0.05], [0.86, 0.08, 2.8, -0.05]]) P.add(new T.BoxGeometry(0.09, h, l), '#e2b070', [e * 1.48, y, z]); for (const z of [-1.4, -0.42, 0.42, 1.3]) P.add(new T.BoxGeometry(0.09, 0.54, 0.08), '#e2b070', [e * 1.48, 1.12, z]); } });
      grille(P, 1.08, 3.2, 1.24, 0.42, 4); bumper(P, CHROME, 0.56, 3.2, 2.84); bumper(P, CHROME, 0.56, -3.18, 2.84); plate(P, 0.98, -3.22, -1); plate(P, 0.56, 3.35, 1); mirrors(P, c, 1.32, 1.76, 1); handles(P, 1.5, 1.5, [-0.3, -1.45]); pipe(P, 0.9, 0.4, -3.2);
      small(P, () => { for (const z of [0.2, -1.1, -2.4]) P.add(new T.BoxGeometry(2.1, 0.07, 0.1), STEEL, [0, 2.68, z]); }); for (const [x, q, stripe] of [[-0.52, '#ff5f6e', CREAM], [0.52, '#ffcf3a', '#3f7fd0']]) { P.ball(q, [x, 2.82, -0.95], [0.4, 0.09, 2.25]); small(P, () => P.bare(() => P.add(new T.BoxGeometry(0.09, 0.03, 3.5), stripe, [x, 2.905, -0.95]))); small(P, () => P.add(new T.BoxGeometry(0.05, 0.34, 0.4), DARK, [x, 3, -2.8], [0.4, 0, 0])); }
      P.box(DARK, [0, 0.6, 0], [2.3, 0.4, 5.6], 0.05); wheels(P, 1.22, 0.6, [2.05, -2.05], { rim: CREAM, hub: CHROME });
    } },
    /* the camper van: two colours, a V on its nose, a pop-up roof */
    camper: { paints: ['#ff8a4c', '#2fa59a', '#e0568f'], lamps: { head: [[1.08, 1.32, 3.46, 0.62]], tail: [[1.32, 1.2, -3.47, 0.28, 0.5]], turn: [[1.32, 1.6, -3.47, 0.28, 0.2], [1.12, 1.86, 3.43, 0.3, 0.16]] }, make(P, c) {
      const lean = [0.22, 1.9, 3.3], W = 3.24; body(P, c, hull([[3.36, 0.5], [3.42, 1.4, 0.3], [3.3, 1.95], [-3.4, 1.95], [-3.42, 0.5]], 0.48, [[2.2, 0.62], [-2.2, 0.62]]), W, 0.22);
      body(P, CREAM, outline([[3.34, 1.9], [3.24, 2.3], [2.7, 3.3, 0.5], [-3.1, 3.3, 0.5], [-3.4, 1.9]]), W - 0.04, 0.2, lean); P.add(new T.BoxGeometry(W + 0.05, 0.09, 6.7), CHROME, [0, 1.95, -0.02]);
      const x = 1.6; side(P, G, x, [[2.96, 2.14], [2.6, 2.94, 0.14], [1.5, 2.94, 0.1], [1.5, 2.14, 0.1]], lean); for (const z of [1.3, -0.1, -1.5]) side(P, G, x, [[z, 2.14, 0.1], [z, 2.94, 0.1], [z - 1.2, 2.94, 0.1], [z - 1.2, 2.14, 0.1]], lean);
      for (const e of SIDES) P.add(new T.BoxGeometry(1.22, 0.92, 0.07), G[0], [e * 0.65, 2.63, 3.075], [-0.49, 0, 0]); small(P, () => P.bare(() => { for (const x of [0.45, -0.85]) P.add(new T.BoxGeometry(0.16, 0.76, 0.07), G[1], [x, 2.64, 3.09], [-0.49, 0, -0.4]); })); pane(P, G, [-3.4, 1.95], [-3.24, 3.1], 2.1, -1); wipers(P, 2.22, 3.33, -0.49, 2.4);
      for (const e of SIDES) P.add(new T.BoxGeometry(0.13, 1.2, 0.06), CREAM, [e * 0.42, 1.42, 3.4], [0, 0, -e * 0.72]); P.cyl(CREAM, [0, 1.5, 3.42], 0.44, 0.44, 0.1, NOSE, 18).cyl(c, [0, 1.5, 3.45], 0.33, 0.33, 0.1, NOSE, 18); small(P, () => dot(P, '#fff', [0, 1.5, 3.5], [0.16, 0.16, 0.05]));
      bumper(P, CREAM, 0.62, 3.42, 3.1); bumper(P, CREAM, 0.62, -3.42, 3.1); plate(P, 1.12, -3.46, -1); plate(P, 0.62, 3.57, 1); mirrors(P, CREAM, 1.56, 2.3, 2.85, 0.42); handles(P, 1.62, 1.72, [1.62, 1.14]);
      line(P, DARK, 1.615, 1.3, 1.4, 1.2, 0.035); line(P, DARK, 1.615, 1.3, -0.12, 1.2, 0.035); small(P, () => P.bare(() => { for (const e of SIDES) for (let i = 0; i < 4; i++) P.add(new T.BoxGeometry(0.04, 0.05, 0.62), DARK, [e * 1.615, 1.72 - i * 0.12, -2.75]); }));
      body(P, c, outline([[1.4, 3.25], [1.2, 3.72, 0.2], [-2.2, 3.72, 0.2], [-2.4, 3.25]]), 2.2, 0.08); small(P, () => { P.box(CREAM, [0, 3.76, -0.5], [1.5, 0.08, 2.4], 0.03); P.box('#c9713a', [0.2, 3.92, -1], [1, 0.3, 0.9], 0.06).box('#3f7fd0', [-0.2, 3.9, 0.1], [0.8, 0.26, 0.8], 0.06); });
      P.box(DARK, [0, 0.62, 0], [2.4, 0.4, 6], 0.05); wheels(P, 1.32, 0.62, [2.2, -2.2], { rim: CREAM, hub: CHROME }); pipe(P, 0.8, 0.42, -3.4);
    } },
    /* the seaside coach: tall panes, luggage on the roof */
    bus: { paints: ['#ffc233', '#d8455a'], lamps: { head: [[1.4, 1.28, 6.46, 0.54], [0.82, 1.22, 6.46, 0.36]], tail: [[1.56, 1.36, -6.47, 0.36]], turn: [[1.56, 1.82, -6.47, 0.26], [1.5, 1.78, 6.44, 0.34, 0.16]], top: [[0, 3.94, -6.37, 0.7, 0.14]] }, make(P, c) {
      const lean = [0.18, 2.2, 4.1], W = 3.8; body(P, c, hull([[6.4, 0.55], [6.42, 2.2], [6.2, 3.7], [5.9, 4.15, 0.5], [-6.1, 4.15, 0.5], [-6.4, 2.4], [-6.4, 0.55]], 0.55, [[4.2, 0.74], [-4.1, 0.74]], 0.16), W, 0.24, lean);
      P.box(CREAM, [0, 1.9, 0], [W + 0.06, 0.34, 12.5], 0.03); line(P, CHROME, 1.93, 1.02, 0, 0.06, 6.3, 0.05); P.box(CREAM, [0, 4.18, -0.2], [2.9, 0.18, 10.6], 0.08);
      for (let i = 0; i < 6; i++) side(P, G, 1.89, [[3.9 - i * 1.6, 2.36, 0.12], [3.9 - i * 1.6, 3.62, 0.12], [2.46 - i * 1.6, 3.62, 0.12], [2.46 - i * 1.6, 2.36, 0.12]], lean, i % 2 === 0); side(P, G, 1.89, [[6, 2.2], [5.86, 3.62, 0.15], [5.35, 3.62, 0.1], [5.35, 2.2]], lean, false);
      pane(P, G, [6.42, 2.15], [6.2, 3.7], 3, 1); small(P, () => P.add(new T.BoxGeometry(0.08, 1.4, 0.1), c, [0, 2.92, 6.34], [-0.14, 0, 0])); wipers(P, 2.34, 6.47, -0.14, 2.8); pane(P, G, [-6.4, 2.4], [-6.14, 3.8], 2.7, -1);
      P.box(DARK, [0, 3.9, 6.04], [2.1, 0.3, 0.22], 0.05); small(P, () => P.bare(() => { for (let i = 0; i < 7; i++) if (i !== 4) P.add(new T.BoxGeometry(0.16, 0.14, 0.04), '#ffd75a', [-0.78 + i * 0.26, 3.9, 6.16]); }));
      P.add(new T.BoxGeometry(0.05, 2.7, 1.1), '#5b5568', [-1.9, 2.1, 4.95]); for (const e of [-1]) { P.add(new T.BoxGeometry(0.07, 1.2, 0.44), G[0], [e * 1.85, 2.8, 5.21]).add(new T.BoxGeometry(0.07, 1.2, 0.44), G[0], [e * 1.85, 2.8, 4.7]); }
      grille(P, 0.98, 6.43, 1, 0.24, 2); bumper(P, CREAM, 0.68, 6.44, 3.7, 0.34); bumper(P, CREAM, 0.68, -6.44, 3.7, 0.34); plate(P, 1.12, -6.44, -1); small(P, () => { for (let i = 0; i < 4; i++) P.add(new T.BoxGeometry(1.7, 0.07, 0.05), DARK, [0, 1.5 + i * 0.15, -6.42]); }); for (const e of SIDES) small(P, () => P.box(DARK, [e * 2.02, 3.1, 6.3], [0.2, 0.56, 0.12], 0.05).add(new T.BoxGeometry(0.3, 0.06, 0.06), DARK, [e * 1.9, 3.4, 6.24]));
      small(P, () => { for (const [x, z, q] of [[-0.6, 1.6, '#8a5a3c'], [0.5, 1.4, '#3f7fd0'], [0.2, -0.2, '#c9713a'], [-0.6, -0.6, '#4f9d6a']]) P.box(q, [x, 4.45, z], [0.95, 0.42, 1.2], 0.1); for (const e of SIDES) P.add(new T.BoxGeometry(0.06, 0.06, 5), CHROME, [e * 1.25, 4.5, 0.5]); for (const e of SIDES) for (const z of [-2, 0.5, 3]) P.add(new T.BoxGeometry(0.06, 0.34, 0.06), CHROME, [e * 1.25, 4.35, z]); });
      for (const z of [1.6, 0, -1.6]) line(P, DARK, 1.91, 1.15, z, 0.66, 0.03); P.box(DARK, [0, 0.72, 0], [3, 0.4, 11.6], 0.05); wheels(P, 1.6, 0.74, [4.2, -4.1], { rim: CREAM, hub: CHROME, bolts: 6 }); flaps(P, 1.6, 0.74, [-4.1]);
    } },
    /* the box lorry */
    truck: { paints: ['#3b6fd0', '#e8574a'], lamps: { head: [[1.4, 1.06, 6.68, 0.5, 0.36]], tail: [[1.5, 0.92, -6.7, 0.42, 0.24]], turn: [[1.06, 0.92, -6.7, 0.28, 0.24], [1.5, 1.44, 6.66, 0.3, 0.18]], mark: [[0.55, 3.86, 5.75, 0.2, 0.1], [0, 3.86, 5.75, 0.2, 0.1]] }, make(P, c) {
      const lean = [0.12, 1.9, 3.6]; body(P, c, hull([[6.6, 0.55], [6.62, 1.9, 0.1], [6.4, 2.1], [5.95, 3.45], [5.5, 3.72, 0.3], [3.45, 3.72, 0.1], [3.4, 0.55]], 0.62, [[4.85, 0.78]], 0.17), 3.6, 0.2, lean); body(P, c, outline([[5.4, 3.65], [4.2, 4.55, 0.5], [3.5, 4.6], [3.5, 3.65]]), 2.9, 0.16);
      side(P, G, 1.79, [[6.12, 2.2], [5.76, 3.4, 0.12], [4.5, 3.4, 0.1], [4.5, 2.2, 0.1]], lean); pane(P, G, [6.42, 2.1], [5.93, 3.5], 2.95, 1); wipers(P, 2.3, 6.45, -0.33, 2.7); mirrors(P, DARK, 1.82, 2.75, 6.1, 0.74); handles(P, 1.82, 1.94, [4.62]); line(P, DARK, 1.81, 1.95, 4.42, 2.7, 0.035); line(P, CREAM, 1.8, 1.72, 4.98, 0.12, 2.9, 0.05);
      grille(P, 1.5, 6.62, 1.9, 0.62, 5); bumper(P, CHROME, 0.72, 6.62, 3.5, 0.3); small(P, () => { for (const e of SIDES) P.add(new T.BoxGeometry(0.4, 0.1, 0.7), CHROME, [e * 1.68, 0.66, 3.78]); });
      P.box(CREAM, [0, 2.95, -1.8], [3.86, 3.8, 9.7], 0.16).box(c, [0, 2.1, -1.8], [3.92, 0.56, 9.74], 0.03); small(P, () => { for (const e of SIDES) { for (let i = 0; i < 9; i++) P.add(new T.BoxGeometry(0.04, 3.5, 0.09), '#e6d6bb', [e * 1.935, 2.95, 2.5 - i * 1.08]); P.box(c, [e * 1.95, 3.55, -1.6], [0.06, 1.1, 3.2], 0.04); P.bare(() => P.add(new T.CylinderGeometry(0.38, 0.38, 0.09, 16), CREAM, [e * 1.96, 3.55, -0.7], HALF).add(new T.BoxGeometry(0.09, 0.18, 1.5), CREAM, [e * 1.96, 3.75, -2]).add(new T.BoxGeometry(0.09, 0.14, 1.1), CREAM, [e * 1.96, 3.42, -1.8])); } for (const [y, h] of [[4.86, 0.1], [1.06, 0.12]]) P.add(new T.BoxGeometry(3.9, h, 9.75), STEEL, [0, y, -1.8]); });
      for (const e of SIDES) P.add(new T.BoxGeometry(1.8, 3.4, 0.06), '#efe0c6', [e * 0.92, 2.95, -6.66]); small(P, () => { for (const e of SIDES) { for (const x of [0.3, 1.3]) P.add(new T.BoxGeometry(0.07, 3.4, 0.07), STEEL, [e * x, 2.95, -6.71]); P.add(new T.BoxGeometry(0.42, 0.08, 0.07), DARK, [e * 0.45, 2.2, -6.74]); for (const y of [1.6, 2.9, 4.2]) P.add(new T.BoxGeometry(0.2, 0.14, 0.07), STEEL, [e * 1.76, y, -6.7]); } });
      P.box(DARK, [0, 0.92, -1.6], [2.4, 0.4, 9.6], 0.04).box(STEEL, [0, 0.92, -6.6], [3.6, 0.34, 0.16], 0.03); small(P, () => { for (const e of SIDES) P.cyl(CHROME, [e * 1.35, 0.78, 1.9], 0.36, 0.36, 1.5, NOSE, 14); }); plate(P, 0.92, -6.7, -1); for (const e of SIDES) P.box(STEEL, [e * 1.7, 0.8, -1.2], [0.08, 0.4, 3.6], 0.02);
      wheels(P, 1.6, 0.78, [4.85], { bolts: 6 }); wheels(P, 1.62, 0.78, [-4.1], { bolts: 6, twin: true }); flaps(P, 1.4, 0.78, [-4.1], 0.9);
    } },
    /* the ice cream van */
    ices: { paints: ['#ff86b3'], lamps: { head: [[1.18, 1.18, 3.84, 0.56]], tail: [[1.46, 1.16, -3.83, 0.3]], turn: [[1.46, 1.52, -3.83, 0.22], [1.2, 0.8, 3.86, 0.32, 0.16]] }, make(P, c) {
      body(P, c, hull([[3.78, 0.5], [3.8, 1.35, 0.3], [3.4, 1.7, 0.25], [2.9, 1.8], [-3.8, 1.8], [-3.8, 0.5]], 0.5, [[2.45, 0.62], [-2.4, 0.62]]), 3.4, 0.18); body(P, CREAM, outline([[3, 1.75], [2.3, 3.3], [1.9, 3.72, 0.3], [-3.6, 3.72, 0.3], [-3.76, 1.75]]), 3.34, 0.16);
      side(P, G, 1.66, [[2.62, 1.92], [2.05, 3.05, 0.1], [1.25, 3.05, 0.1], [1.25, 1.92, 0.1]]); pane(P, G, [3, 1.75], [2.32, 3.25], 2.7, 1); wipers(P, 1.98, 3, -0.42, 2.5); pane(P, G, [-3.76, 2], [-3.68, 3.2], 2, -1);
      for (const e of SIDES) { P.box('#6a4a5c', [e * 1.66, 2.72, -1.4], [0.08, 1.1, 2.9], 0.02).box(CREAM, [e * 1.78, 2.13, -1.4], [0.4, 0.1, 3], 0.03); for (let i = 0; i < 6; i++) P.add(new T.BoxGeometry(0.72, 0.06, 0.5), i % 2 ? CREAM : '#ff5f8f', [e * 1.94, 3.3, -0.15 - i * 0.5], [0, 0, -e * 0.42]); small(P, () => { for (let i = 0; i < 3; i++) { const z = -0.5 - i * 0.8; P.cone('#d9a05a', [e * 1.74, 2.42, z], 0.13, 0.42, [PI, 0, 0], 8); dot(P, ['#ff9fc4', '#8fe0c0', '#ffe08a'][i], [e * 1.74, 2.7, z], 0.17); } for (let i = 0; i < 9; i++) dot(P, ['#ff5f8f', '#5fd0c0', '#ffcf3a'][i % 3], [e * 1.7, 1.25 + 0.16 * Math.sin(i * 2.4), 1.6 - i * 0.4], [0.03, 0.1, 0.1]); }); }
      line(P, CREAM, 1.71, 1.72, 0, 0.12, 7.2, 0.05); grille(P, 1.1, 3.8, 1.3, 0.4, 3); bumper(P, CREAM, 0.58, 3.8, 3.3); bumper(P, CREAM, 0.58, -3.8, 3.3); plate(P, 1.02, -3.83, -1); mirrors(P, c, 1.68, 2.3, 2.5, 0.4); handles(P, 1.72, 1.5, [1.5]);
      P.cone('#d9a05a', [0, 4.4, -0.8], 0.72, 1.7, [PI, 0, 0]); P.ball('#ff9fc4', [0, 5.42, -0.8], 0.85).ball(CREAM, [0, 6.16, -0.8], 0.55).ball('#ff4b3e', [0, 6.76, -0.8], 0.2); small(P, () => { for (let i = 0; i < 9; i++) { const a = i * 2.4; P.add(new T.BoxGeometry(0.06, 0.22, 0.06), ['#ffcf3a', '#5fd0c0', '#8a5fd0'][i % 3], [Math.cos(a) * 0.78, 5.5 + 0.35 * Math.sin(i * 1.7), -0.8 + Math.sin(a) * 0.78], [i, 0, i * 2]); } for (let k = 0; k < 3; k++) P.ring('#b87f3c', [0, 4.25 + k * 0.3, -0.8], 0.36 + k * 0.13, 0.025, NOSE); P.cone(DARK, [0.9, 3.95, 1.6], 0.24, 0.5, [-PI / 2, 0, 0], 12); });
      P.box(DARK, [0, 0.62, 0], [2.5, 0.4, 6.8], 0.05); wheels(P, 1.42, 0.62, [2.45, -2.4], { rim: CREAM, hub: '#ff5f8f' }); pipe(P, -0.9, 0.4, -3.8);
    } },
    /* the city cab */
    taxi: { paints: ['#ffc62e'], lamps: { head: [[0.98, 1.08, 2.98, 0.6, 0.3]], tail: [[1.04, 1.18, -2.98, 0.56, 0.26]], turn: [[1.04, 0.92, -2.98, 0.56, 0.14], [0.98, 0.82, 2.99, 0.5, 0.13]], sign: [[0, 2.62, -0.18, 1, 0.24]] }, make(P, c) {
      const lean = [0.24, 1.45, 2.3]; body(P, c, hull([[2.92, 0.46], [2.96, 1.25, 0.18], [2.7, 1.38, 0.2], [1.3, 1.5], [-1.95, 1.52], [-2.8, 1.46, 0.16], [-2.94, 0.46]], 0.42, [[1.85, 0.55], [-1.85, 0.55]], 0.12), 2.76, 0.15); body(P, c, outline([[1.5, 1.42], [0.5, 2.34, 0.3], [-1.3, 2.34, 0.35], [-2.2, 1.44]]), 2.5, 0.12, lean);
      side(P, G, 1.25, [[1.1, 1.56], [0.42, 2.2, 0.1], [-0.36, 2.2], [-0.36, 1.56]], lean); side(P, G, 1.25, [[-0.5, 1.56], [-0.5, 2.2], [-1.2, 2.2, 0.12], [-1.74, 1.56]], lean); pane(P, G, [1.5, 1.42], [0.52, 2.3], 1.96, 1); pane(P, G, [-2.2, 1.44], [-1.34, 2.3], 1.9, -1); wipers(P, 1.58, 1.42, -0.84, 1.9);
      small(P, () => P.bare(() => { for (const e of SIDES) for (let i = 0; i < 18; i++) for (const k of [0, 1]) P.add(new T.BoxGeometry(0.03, 0.12, 0.17), (i + k) % 2 ? '#26242c' : CREAM, [e * 1.385, 1.18 - k * 0.12, 1.2 - i * 0.17]); })); for (const e of SIDES) P.add(new T.BoxGeometry(0.02, 0.24, 3.06), '#8a8078', [e * 1.375, 1.12, -0.25]);
      grille(P, 1.05, 2.95, 1.1, 0.32, 3); bumper(P, STEEL, 0.6, 2.94, 2.7); bumper(P, STEEL, 0.6, -2.92, 2.7); plate(P, 0.6, -3.07, -1); plate(P, 0.6, 3.09, 1); mirrors(P, c, 1.24, 1.68, 1); handles(P, 1.4, 1.38, [-0.25, -1.2], CREAM); line(P, DARK, 1.385, 1.05, -0.43, 0.8, 0.03);
      P.box(DARK, [0, 2.4, -0.3], [1.3, 0.08, 0.34], 0.02).box(CREAM, [0, 2.6, -0.3], [1.16, 0.34, 0.28], 0.06); P.box(DARK, [0, 0.55, 0], [2.1, 0.34, 5], 0.05); wheels(P, 1.14, 0.55, [1.85, -1.85], { rim: CHROME, hub: '#ffc62e' }); pipe(P, 0.8, 0.36, -2.95);
    } },
    /* the parcel van */
    van: { paints: ['#fff6e4', '#3fb6c9'], lamps: { head: [[1.12, 1.22, 3.52, 0.5, 0.4]], tail: [[1.34, 1.5, -3.5, 0.24, 0.62]], turn: [[1.34, 1.06, -3.5, 0.24, 0.2], [1.24, 0.92, 3.53, 0.3, 0.14]], top: [[0, 3.02, -3.44, 0.6, 0.12]] }, make(P, c) {
      const lean = [0.14, 1.7, 3.1], band = c === '#fff6e4' ? '#e8574a' : '#fff6e4'; body(P, c, hull([[3.46, 0.5], [3.5, 1.35, 0.25], [3.1, 1.68, 0.3], [2.75, 1.8], [2, 2.95], [1.6, 3.2, 0.35], [-3.3, 3.2, 0.25], [-3.48, 1.6], [-3.48, 0.5]], 0.46, [[2.25, 0.6], [-2.15, 0.6]]), 3.04, 0.18, lean);
      side(P, G, 1.52, [[2.42, 1.86], [1.86, 2.76, 0.1], [1.05, 2.76, 0.1], [1.05, 1.86, 0.1]], lean); pane(P, G, [2.78, 1.76], [2, 2.97], 2.4, 1); wipers(P, 1.94, 2.78, -0.57, 2.3); for (const e of SIDES) P.add(new T.BoxGeometry(0.95, 0.72, 0.06), G[0], [e * 0.58, 2.42, -3.43], [0.1, 0, 0]);
      for (const e of SIDES) { P.box(band, [e * 1.51, 1.42, -1.25], [0.05, 0.42, 4], 0.02); small(P, () => { P.box('#c98f5a', [e * 1.5, 2.35, -1.5], [0.06, 0.72, 0.86], 0.02); P.bare(() => { P.add(new T.BoxGeometry(0.09, 0.74, 0.1), CREAM, [e * 1.5, 2.35, -1.5]); for (let i = 0; i < 3; i++) P.add(new T.BoxGeometry(0.06, 0.07, 0.9 - i * 0.2), band, [e * 1.5, 2.6 - i * 0.22, -0.4 + i * 0.1]); }); }); }
      line(P, DARK, 1.525, 1.6, 0.9, 2, 0.03); line(P, STEEL, 1.525, 1.78, -1.4, 0.05, 4, 0.05); small(P, () => P.add(new T.BoxGeometry(0.04, 2.3, 0.05), DARK, [0, 1.85, -3.49])); handles(P, 1.54, 1.62, [1.12, 0.6]); grille(P, 1.16, 3.48, 1.3, 0.36, 3, STEEL); bumper(P, STEEL, 0.62, 3.46, 2.96); bumper(P, STEEL, 0.62, -3.46, 2.96); plate(P, 0.98, -3.51, -1); mirrors(P, DARK, 1.52, 2.05, 2.35, 0.44);
      P.box(DARK, [0, 0.6, 0], [2.3, 0.4, 6.2], 0.05); wheels(P, 1.24, 0.6, [2.25, -2.15]); pipe(P, 0.9, 0.38, -3.4);
    } },
    /* the farm pickup with its load of hay */
    hay: { paints: ['#4f8fc0', '#d9583f'], lamps: { head: [[1.16, 1.18, 3.62, 0.5]], tail: [[1.36, 1.02, -3.72, 0.3]], turn: [[1.0, 1.02, -3.72, 0.22], [1.16, 0.78, 3.66, 0.3, 0.16]] }, make(P, c) {
      const lean = [0.24, 1.6, 2.7]; body(P, c, hull([[3.58, 0.55], [3.6, 1.4, 0.24], [3.3, 1.62, 0.3], [2.1, 1.74], [-0.2, 1.72], [-0.2, 0.6]], 0.55, [[2.35, 0.64]]), 2.6, 0.2); body(P, c, outline([[2.2, 1.6], [1.6, 2.72, 0.35], [0.05, 2.72, 0.3], [-0.15, 1.6]]), 2.56, 0.14, lean);

      side(P, G, 1.28, [[1.8, 1.76], [1.42, 2.54, 0.1], [0.24, 2.54, 0.1], [0.14, 1.76]], lean); pane(P, G, [2.2, 1.62], [1.6, 2.7], 2, 1); wipers(P, 1.82, 2.17, -0.5, 1.9); pane(P, G, [-0.15, 1.7], [0.04, 2.66], 1.7, -1, false);
      for (const e of SIDES) P.box(c, [e * 1.36, 1.14, 2.35], [0.4, 0.3, 1.9], 0.13).box(c, [e * 1.36, 1.42, -2.3], [0.36, 0.2, 2], 0.08); P.box('#8a5a3c', [0, 1.5, -1.95], [3.1, 0.2, 3.5], 0.04); for (const e of SIDES) { for (const y of [1.76, 2.06]) P.add(new T.BoxGeometry(0.08, 0.2, 3.5), '#a87348', [e * 1.52, y, -1.95]); small(P, () => { for (const z of [-0.4, -1.4, -2.5, -3.5]) P.add(new T.BoxGeometry(0.12, 0.76, 0.12), '#6f452c', [e * 1.55, 1.82, z]); }); } P.add(new T.BoxGeometry(3.1, 0.3, 0.08), '#a87348', [0, 1.78, -3.68]);
      for (const [x, y, z] of [[-0.74, 2.2, -1.2], [0.74, 2.2, -1.2], [-0.74, 2.2, -2.8], [0.74, 2.2, -2.8], [0, 3.1, -2]]) { P.box('#e8c55a', [x, y, z], [1.38, 0.92, 1.5], 0.16); small(P, () => { for (const dz of [-0.4, 0.4]) P.add(new T.BoxGeometry(1.41, 0.95, 0.07), '#c9713a', [x, y, z + dz]); P.bare(() => { for (let i = 0; i < 5; i++) P.add(new T.BoxGeometry(0.05, 0.05, 0.4), '#f7e08a', [x - 0.5 + i * 0.25, y + 0.47, z + 0.5 * Math.sin(i * 5 + y)], [0, i * 1.3, 0.1]); }); }); }
      grille(P, 1.14, 3.58, 1.5, 0.5, 5); bumper(P, CHROME, 0.62, 3.62, 2.9); P.box(STEEL, [0, 0.98, -3.62], [2.9, 0.34, 0.12], 0.03); plate(P, 0.98, -3.7, -1); mirrors(P, c, 1.26, 1.98, 1.95, 0.4); handles(P, 1.32, 1.56, [0.2]); line(P, CREAM, 1.31, 1.3, 0.72, 0.1, 1.5, 0.05); line(P, DARK, 1.31, 1.2, 1.38, 0.9, 0.03);
      P.box(DARK, [0, 0.85, -1], [1.8, 0.4, 5.2], 0.05); wheels(P, 1.22, 0.64, [2.35, -2.3], { rim: CREAM, hub: CHROME }); flaps(P, 1.24, 0.64, [-2.3]); pipe(P, 0.7, 0.55, -3.55);
    } },
  };

  /* ---------- Columbia Cloudburst: the city's cars, buses and lorries, and what drives round the airport ---------- */
  const M = GLASS.metro;
  const rails = (P, x, y, z, l) => small(P, () => { for (const e of SIDES) P.add(new T.BoxGeometry(0.08, 0.08, l), DARK, [e * x, y, z]).add(new T.BoxGeometry(0.08, 0.14, 0.12), DARK, [e * x, y - 0.08, z + l * 0.44]).add(new T.BoxGeometry(0.08, 0.14, 0.12), DARK, [e * x, y - 0.08, z - l * 0.44]); });
  const metro = {
    hatch: { paints: ['#d8553f', '#3f8fb0', '#e8b23a', '#f1f3f2'], lamps: { head: [[0.86, 1.06, 2.54, 0.56, 0.28]], tail: [[1, 1.4, -2.55, 0.3, 0.44]], turn: [[1, 1.06, -2.56, 0.3, 0.16], [0.98, 0.76, 2.56, 0.3, 0.14]], top: [[0, 2.2, -2.18, 0.66, 0.09]] }, make(P, c) {
      const lean = [0.26, 1.4, 2.3]; body(P, c, hull([[2.5, 0.44], [2.54, 1.12, 0.22], [2.2, 1.34, 0.3], [1.35, 1.48], [-2.3, 1.62], [-2.52, 1.4, 0.12], [-2.52, 0.44]], 0.4, [[1.6, 0.54], [-1.58, 0.54]], 0.11), 2.54, 0.17); body(P, c, outline([[1.6, 1.4], [0.4, 2.32, 0.4], [-1.85, 2.3, 0.3], [-2.4, 1.55]]), 2.36, 0.13, lean);
      side(P, M, 1.18, [[1.1, 1.58], [0.34, 2.16, 0.12], [-0.42, 2.18], [-0.42, 1.58]], lean); side(P, M, 1.18, [[-0.56, 1.58], [-0.56, 2.18], [-1.6, 2.16, 0.14], [-1.86, 1.66, 0.08]], lean); pane(P, M, [1.6, 1.4], [0.42, 2.3], 1.8, 1); pane(P, M, [-2.4, 1.55], [-1.92, 2.22], 1.7, -1, false); P.box(c, [0, 2.31, -2.02], [1.8, 0.08, 0.42], 0.03); wipers(P, 1.55, 1.5, -0.92, 1.7);
      grille(P, 0.8, 2.5, 1.2, 0.22, 2, STEEL); small(P, () => P.add(new T.BoxGeometry(0.9, 0.06, 0.05), DARK, [0, 1.1, 2.54])); P.box(DARK, [0, 0.52, 2.46], [2.3, 0.2, 0.18], 0.04).box(DARK, [0, 0.56, -2.46], [2.3, 0.28, 0.18], 0.04); plate(P, 0.98, -2.54, -1); mirrors(P, c, 1.16, 1.66, 1.06); handles(P, 1.28, 1.36, [-0.24, -1.1], c); line(P, DARK, 1.275, 1, -0.5, 0.9, 0.03); line(P, DARK, 1.275, 0.56, 0, 0.14, 2, 0.05); small(P, () => P.add(new T.BoxGeometry(0.04, 0.3, 0.04), DARK, [0, 2.46, -1.5], [-0.5, 0, 0]));
      P.box(DARK, [0, 0.52, 0], [1.9, 0.3, 4.4], 0.04); wheels(P, 1.04, 0.54, [1.6, -1.58], { width: 0.42 }); pipe(P, 0.7, 0.34, -2.46);
    } },
    wagon: { paints: ['#3f7f5a', '#5a7fa8', '#c8cdd0', '#a8443c'], lamps: { head: [[0.98, 1.14, 2.94, 0.56, 0.3]], tail: [[1.18, 1.42, -2.95, 0.24, 0.6]], turn: [[1.18, 1, -2.96, 0.24, 0.16], [1.1, 0.8, 2.96, 0.3, 0.14]] }, make(P, c) {
      const lean = [0.24, 1.5, 2.4]; body(P, c, hull([[2.9, 0.5], [2.94, 1.28, 0.2], [2.7, 1.46, 0.24], [1.25, 1.58], [-2.75, 1.64], [-2.92, 1.4, 0.12], [-2.92, 0.5]], 0.46, [[1.9, 0.58], [-1.88, 0.58]]), 2.72, 0.17); body(P, c, outline([[1.45, 1.5], [0.55, 2.46, 0.3], [-2.4, 2.46, 0.3], [-2.82, 1.58]]), 2.5, 0.13, lean);
      side(P, M, 1.25, [[1.05, 1.68], [0.46, 2.3, 0.12], [-0.4, 2.3], [-0.4, 1.68]], lean); side(P, M, 1.25, [[-0.54, 1.68], [-0.54, 2.3], [-1.4, 2.3], [-1.4, 1.68]], lean); side(P, M, 1.25, [[-1.54, 1.68], [-1.54, 2.3], [-2.2, 2.3, 0.14], [-2.46, 1.68]], lean, false); pane(P, M, [1.45, 1.5], [0.57, 2.44], 1.92, 1); pane(P, M, [-2.82, 1.58], [-2.44, 2.4], 1.84, -1); wipers(P, 1.68, 1.35, -0.75, 1.8);
      grille(P, 1.12, 2.92, 1.1, 0.34, 3); P.box(DARK, [0, 0.62, 2.88], [2.6, 0.3, 0.2], 0.05).box(DARK, [0, 0.64, -2.88], [2.6, 0.34, 0.2], 0.05); for (const e of SIDES) P.add(new T.BoxGeometry(0.05, 0.2, 2.5), DARK, [e * 1.35, 0.64, 0]); plate(P, 1.12, -2.95, -1); mirrors(P, c, 1.24, 1.78, 0.96); handles(P, 1.37, 1.46, [-0.25, -1.24], DARK); line(P, DARK, 1.365, 1.1, -0.47, 0.9, 0.03);
      rails(P, 0.92, 2.62, -0.9, 3); for (const z of [0, -1.8]) P.add(new T.BoxGeometry(1.95, 0.07, 0.12), DARK, [0, 2.66, z]); P.ball('#e0a53a', [0, 2.92, -0.9], [0.42, 0.26, 2.2]); small(P, () => { P.cyl(DARK, [0, 3.03, -0.7], 0.26, 0.26, 0.2, [0, 0, 0], 12); P.bare(() => P.add(new T.BoxGeometry(0.1, 0.05, 3), CREAM, [0, 3.165, -0.9])); });
      P.box(DARK, [0, 0.58, 0], [2.1, 0.34, 5], 0.04); wheels(P, 1.14, 0.58, [1.9, -1.88], { width: 0.44 }); pipe(P, 0.8, 0.38, -2.86);
    } },
    pickup: { paints: ['#3a5f9a', '#c8653a', '#e8e4da'], lamps: { head: [[1.08, 1.28, 3.15, 0.46, 0.4]], tail: [[1.24, 1.34, -3.16, 0.24, 0.52]], turn: [[1.24, 0.96, -3.16, 0.24, 0.18], [1.16, 0.92, 3.17, 0.3, 0.16]], top: [[0, 2.62, -0.42, 0.5, 0.09]] }, make(P, c) {
      const lean = [0.24, 1.6, 2.6]; body(P, c, hull([[3.1, 0.62], [3.14, 1.52, 0.16], [2.9, 1.66, 0.2], [1.4, 1.74], [-3.12, 1.72, 0.06], [-3.14, 0.62]], 0.58, [[2.05, 0.66], [-2, 0.66]], 0.11), 2.82, 0.15); body(P, c, outline([[1.6, 1.6], [0.9, 2.64, 0.3], [-0.35, 2.64, 0.2], [-0.5, 1.6]]), 2.56, 0.13, lean);
      side(P, M, 1.28, [[1.2, 1.8], [0.8, 2.48, 0.12], [-0.22, 2.48, 0.1], [-0.3, 1.8]], lean); pane(P, M, [1.6, 1.6], [0.92, 2.62], 2, 1); pane(P, M, [-0.5, 1.72], [-0.37, 2.54], 1.7, -1, false); wipers(P, 1.8, 1.53, -0.58, 1.9);
      P.box(DARK, [0, 1.7, -1.85], [2.36, 0.12, 2.4], 0.02); small(P, () => { for (const e of SIDES) P.add(new T.BoxGeometry(0.12, 0.08, 2.5), DARK, [e * 1.32, 1.76, -1.85]); P.cyl(TYRE, [-0.7, 1.95, -1], 0.42, 0.42, 0.28, [0, 0, 0], 14).cyl(CHROME, [-0.7, 2, -1], 0.22, 0.22, 0.24, [0, 0, 0], 10); }); P.box('#a27a54', [0.4, 2.05, -1.4], [1.1, 0.66, 1.1], 0.05).box('#c49a6c', [0.1, 1.98, -2.5], [1.5, 0.5, 0.8], 0.05); small(P, () => { for (const y of [1.88, 2.2]) P.add(new T.BoxGeometry(1.14, 0.07, 1.14), '#7f5c3c', [0.4, y, -1.4]); });
      grille(P, 1.22, 3.12, 1.5, 0.54, 3); bumper(P, CHROME, 0.74, 3.1, 2.76, 0.3); bumper(P, CHROME, 0.74, -3.1, 2.76, 0.26); plate(P, 1.12, -3.17, -1); small(P, () => P.add(new T.BoxGeometry(0.5, 0.09, 0.05), DARK, [0, 1.5, -3.15])); mirrors(P, DARK, 1.27, 1.96, 1.2, 0.4); handles(P, 1.42, 1.56, [-0.1], DARK); line(P, DARK, 1.415, 1.25, -0.48, 0.9, 0.03); line(P, DARK, 1.415, 0.72, 0, 0.12, 2.2, 0.1);
      P.box(DARK, [0, 0.7, 0], [2, 0.34, 5.4], 0.04); wheels(P, 1.18, 0.66, [2.05, -2], { width: 0.48, bolts: 6 }); flaps(P, 1.18, 0.66, [-2]); pipe(P, 0.9, 0.45, -3.05);
    } },
    van: { paints: ['#f1f3f2', '#4f9d94', '#8a5fa8'], lamps: { head: [[1.16, 1.2, 3.5, 0.44, 0.46]], tail: [[1.36, 1.66, -3.52, 0.2, 0.86]], turn: [[1.36, 1.08, -3.52, 0.2, 0.2], [1.3, 0.8, 3.52, 0.3, 0.14]], top: [[0, 3.2, -3.42, 0.6, 0.1]] }, make(P, c) {
      const lean = [0.16, 1.8, 3.3], band = c === '#f1f3f2' ? '#e8683c' : '#f1f3f2'; body(P, c, hull([[3.44, 0.48], [3.48, 1.4, 0.25], [3.05, 1.74, 0.3], [2.85, 1.86], [1.95, 3.1], [1.5, 3.38, 0.4], [-3.2, 3.38, 0.25], [-3.5, 1.7], [-3.5, 0.48]], 0.44, [[2.3, 0.6], [-2.2, 0.6]]), 3.06, 0.19, lean);
      side(P, M, 1.53, [[2.45, 1.94], [1.82, 2.86, 0.12], [1.02, 2.86, 0.1], [1.02, 1.94, 0.1]], lean); pane(P, M, [2.88, 1.82], [1.95, 3.12], 2.44, 1); wipers(P, 2, 2.88, -0.62, 2.3); for (const e of SIDES) P.add(new T.BoxGeometry(0.98, 0.78, 0.06), M[0], [e * 0.6, 2.5, -3.39], [0.18, 0, 0]);
      for (const e of SIDES) { P.box(band, [e * 1.53, 1.2, -0.6], [0.04, 0.2, 3.2], 0.01); small(P, () => P.bare(() => { P.add(new T.CylinderGeometry(0.46, 0.46, 0.04, 18), band, [e * 1.49, 2.3, -1], HALF).add(new T.BoxGeometry(0.05, 0.12, 0.5), c, [e * 1.5, 2.3, -1], [0.7, 0, 0]).add(new T.BoxGeometry(0.05, 0.12, 0.5), c, [e * 1.5, 2.3, -1], [-0.7, 0, 0]); })); }
      line(P, DARK, 1.53, 1.6, 0.88, 2, 0.03); line(P, DARK, 1.53, 1.6, -2.8, 1.4, 0.03); line(P, STEEL, 1.53, 1.75, -1.2, 0.05, 3.8, 0.05); small(P, () => P.add(new T.BoxGeometry(0.04, 2.4, 0.05), DARK, [0, 1.85, -3.48], [0.09, 0, 0])); handles(P, 1.55, 1.6, [1.1, 0.6], DARK); grille(P, 1.1, 3.46, 1.4, 0.32, 2, STEEL); P.box(DARK, [0, 0.62, 3.42], [2.96, 0.34, 0.24], 0.06).box(DARK, [0, 0.62, -3.44], [2.96, 0.3, 0.24], 0.06); plate(P, 1.02, -3.52, -1); mirrors(P, DARK, 1.52, 2.12, 2.4, 0.5);
      small(P, () => { P.box(WHITE, [0, 3.44, -1.2], [1.3, 0.16, 1.1], 0.05); P.cyl(STEEL, [-0.95, 3.5, -0.9], 0.07, 0.07, 3.6, NOSE, 6); }); P.box(DARK, [0, 0.58, 0], [2.3, 0.34, 6], 0.04); wheels(P, 1.27, 0.6, [2.3, -2.2]); pipe(P, 0.9, 0.36, -3.4);
    } },
    bus: { paints: ['#2f7fb0', '#3f9a6a'], lamps: { head: [[1.44, 1.06, 6.44, 0.5, 0.34]], tail: [[1.6, 1.5, -6.46, 0.26, 0.6]], turn: [[1.6, 2.02, -6.46, 0.26, 0.26], [1.5, 0.76, 6.46, 0.46, 0.16]], top: [[0, 3.78, -6.4, 0.9, 0.12]] }, make(P, c) {
      const W = 3.74, lean = [0.1, 2, 4]; body(P, WHITE, hull([[6.36, 0.42], [6.4, 1.8], [6.24, 3.9, 0.3], [-6.3, 4.02, 0.3], [-6.4, 0.5]], 0.42, [[4.2, 0.74], [-4, 0.74]], 0.16), W, 0.2, lean); body(P, c, hull([[6.3, 0.43], [6.32, 1.5], [-2.4, 1.5], [-4.8, 4], [-6.34, 4], [-6.36, 0.5]], 0.43, [[4.2, 0.74], [-4, 0.74]], 0.16), W + 0.03, 0.1, lean);
      side(P, M, 1.88, [[6.06, 1.7], [5.96, 3.34, 0.1], [5.2, 3.34, 0.1], [5.2, 1.7, 0.1]], lean, false); for (let i = 0; i < 6; i++) side(P, M, 1.88, [[3.5 - i * 1.56, 1.96, 0.08], [3.5 - i * 1.56, 3.34, 0.08], [2.06 - i * 1.56, 3.34, 0.08], [2.06 - i * 1.56, 1.96, 0.08]], lean, i % 2 === 0);
      for (const z of [4.35, -0.95]) { P.add(new T.BoxGeometry(0.1, 2.75, 1.42), DARK, [-1.85, 1.98, z], [0, 0, -0.03]); for (const f of SIDES) P.add(new T.BoxGeometry(0.1, 2.4, 0.56), M[0], [-1.88, 2, z + f * 0.34], [0, 0, -0.03]); }
      pane(P, M, [6.4, 1.5], [6.27, 3.5], 3.3, 1); wipers(P, 1.78, 6.5, -0.07, 3); P.box(DARK, [0, 3.62, 6.26], [3.2, 0.46, 0.16], 0.03); small(P, () => P.bare(() => { for (let i = 0; i < 9; i++) if (i !== 2) P.add(new T.BoxGeometry(0.2, 0.2, 0.04), '#ffc93a', [-1.16 + i * 0.29, 3.62, 6.36]); })); P.box(DARK, [0, 3.1, -6.38], [2.6, 0.9, 0.08], 0.02); small(P, () => { for (let i = 0; i < 6; i++) P.add(new T.BoxGeometry(2.2, 0.07, 0.06), DARK, [0, 1.5 + i * 0.15, -6.41]); });
      P.box(DARK, [0, 0.62, 6.36], [3.5, 0.34, 0.2], 0.05).box(DARK, [0, 0.66, -6.4], [3.5, 0.3, 0.16], 0.05); plate(P, 1.1, -6.43, -1); P.box(WHITE, [0, 4.14, 1.6], [2.4, 0.3, 2.6], 0.1).box(WHITE, [0, 4.14, -3.6], [2.6, 0.34, 3], 0.1); small(P, () => { for (let i = 0; i < 5; i++) P.add(new T.BoxGeometry(1.8, 0.05, 0.12), STEEL, [0, 4.31, -2.6 - i * 0.45]); for (const e of SIDES) P.box(DARK, [e * 2, 2.9, 6.5], [0.2, 0.62, 0.14], 0.05).add(new T.BoxGeometry(0.32, 0.06, 0.4), DARK, [e * 1.86, 3.26, 6.36]);
        for (const e of SIDES) P.add(new T.TorusGeometry(0.4, 0.045, 5, 14), DARK, [e * 0.62, 1.2, 6.66], [0, 0.35, 0]); P.add(new T.BoxGeometry(2.1, 0.07, 0.4), STEEL, [0, 0.82, 6.6]); });
      line(P, STEEL, 1.885, 1.72, -1, 0.05, 8, 0.05); P.box(DARK, [0, 0.62, 0], [3, 0.34, 11.8], 0.04); wheels(P, 1.58, 0.74, [4.2, -4], { bolts: 6 }); flaps(P, 1.58, 0.74, [-4]);
    } },
    semi: { paints: ['#c8443c', '#2f6f9a', '#3f8a5a'], lamps: { head: [[1.2, 1.3, 6.93, 0.46, 0.4]], tail: [[1.44, 1.02, -6.96, 0.34]], turn: [[1.04, 1.02, -6.96, 0.28], [1.3, 0.88, 6.96, 0.3, 0.16]], mark: [[0.7, 4.08, 4.4, 0.2, 0.1], [0, 4.08, 4.4, 0.2, 0.1]], stop: [[1.7, 4.78, -6.95, 0.2, 0.1]] }, make(P, c) {
      const lean = [0.14, 2, 3.9]; body(P, c, hull([[6.86, 0.7], [6.88, 1.95, 0.3], [6.2, 2.25, 0.3], [5.3, 2.35], [4.75, 3.7], [4.4, 3.96, 0.25], [2.95, 3.96, 0.1], [2.95, 0.7]], 0.74, [[5.55, 0.78]], 0.17), 3.1, 0.2, lean); body(P, c, outline([[4.3, 3.9], [3.4, 4.7, 0.4], [2.95, 4.75], [2.95, 3.9]]), 2.7, 0.14); for (const e of SIDES) P.box(c, [e * 1.52, 1.42, 5.55], [0.44, 0.3, 2.2], 0.14);
      side(P, M, 1.55, [[4.95, 2.42], [4.55, 3.6, 0.12], [3.75, 3.6, 0.1], [3.75, 2.42, 0.1]], lean); pane(P, M, [5.32, 2.32], [4.74, 3.76], 2.56, 1); small(P, () => P.add(new T.BoxGeometry(0.07, 1.3, 0.1), c, [0, 3.04, 5.05], [-0.38, 0, 0])); wipers(P, 2.5, 5.35, -0.38, 2.4); P.box(DARK, [0, 3.98, 4.62], [2.7, 0.08, 0.5], 0.02);
      grille(P, 1.5, 6.88, 1.5, 0.9, 6); bumper(P, CHROME, 0.82, 6.86, 3.2, 0.36); mirrors(P, DARK, 1.56, 2.95, 4.95, 0.76); handles(P, 1.57, 2.16, [3.95]); line(P, DARK, 1.555, 2.1, 3.65, 2.4, 0.03); line(P, WHITE, 1.555, 1.82, 4, 0.1, 2, 0.05);
      for (const e of SIDES) { P.cyl(CHROME, [e * 1.42, 3.4, 2.72], 0.13, 0.13, 3.1, [0, 0, 0], 10); small(P, () => { P.cyl(DARK, [e * 1.42, 4.96, 2.72], 0.1, 0.1, 0.04, [0, 0, 0], 8).cyl(STEEL, [e * 1.42, 2.8, 2.72], 0.2, 0.2, 1.1, [0, 0, 0], 10); P.cyl(CHROME, [e * 1.32, 0.98, 3.2], 0.36, 0.36, 1.4, NOSE, 14); P.add(new T.BoxGeometry(0.4, 0.08, 0.9), CHROME, [e * 1.5, 1.42, 3.4]); }); }
      P.box('#eef1f2', [0, 3.02, -2.3], [3.74, 3.72, 9.2], 0.1).box(c, [0, 1.62, -2.3], [3.8, 0.4, 9.24], 0.02); small(P, () => { for (const e of SIDES) { for (let i = 0; i < 10; i++) P.add(new T.BoxGeometry(0.04, 3.1, 0.08), '#d6dce0', [e * 1.875, 3.3, 1.9 - i * 0.94]); P.box(c, [e * 1.89, 3.4, -2], [0.06, 1.1, 4], 0.04); P.bare(() => { P.add(new T.BoxGeometry(0.08, 0.2, 2.2), WHITE, [e * 1.9, 3.6, -2.3]).add(new T.BoxGeometry(0.08, 0.14, 1.5), WHITE, [e * 1.9, 3.25, -2.6]).add(new T.CylinderGeometry(0.32, 0.32, 0.08, 14), WHITE, [e * 1.9, 3.4, -0.6], HALF); for (let i = 0; i < 6; i++) P.add(new T.BoxGeometry(0.05, 0.1, 0.5), i % 2 ? '#ff5040' : WHITE, [e * 1.905, 1.4, 0.6 - i * 1.2]); }); } P.add(new T.BoxGeometry(3.78, 0.1, 9.25), STEEL, [0, 4.86, -2.3]); });
      for (const e of SIDES) P.add(new T.BoxGeometry(1.76, 3.3, 0.06), '#e2e7e9', [e * 0.9, 3.08, -6.9]); small(P, () => { for (const e of SIDES) { for (const x of [0.32, 1.2]) P.add(new T.BoxGeometry(0.07, 3.3, 0.06), STEEL, [e * x, 3.08, -6.95]); P.add(new T.BoxGeometry(0.4, 0.08, 0.07), DARK, [e * 0.46, 2.1, -6.97]); } });
      P.box('#4a565e', [0, 1.05, -0.6], [2.2, 0.36, 12], 0.04).box(STEEL, [0, 1.02, -6.84], [3.5, 0.3, 0.16], 0.03); plate(P, 1.02, -6.95, -1); small(P, () => { for (const e of SIDES) { P.add(new T.BoxGeometry(0.12, 0.9, 0.16), STEEL, [e * 0.8, 0.7, -0.2]); P.add(new T.BoxGeometry(0.06, 0.5, 2.6), '#c3cacd', [e * 1.72, 1.05, -1.6]); } P.add(new T.BoxGeometry(2.6, 0.12, 0.1), STEEL, [0, 0.5, -6.8]); });
      wheels(P, 1.42, 0.78, [5.55], { bolts: 6 }); wheels(P, 1.5, 0.74, [1.95, -4, -5.6], { bolts: 6 }); flaps(P, 1.4, 0.74, [-5.6], 0.8);
    } },
    tug: { lamps: { head: [[0.74, 0.98, 1.77, 0.3]], tail: [[0.84, 1.02, -1.78, 0.26, 0.18]], turn: [[0.84, 0.8, -1.78, 0.26, 0.14], [0.94, 0.7, 1.78, 0.2, 0.12]], beacon: [[0, 2.78, -0.6, 0.4]] }, make(P) {
      body(P, '#ffc93a', hull([[1.72, 0.4], [1.74, 1.2, 0.16], [1.4, 1.36, 0.16], [0.35, 1.4], [0.1, 1.02], [-0.9, 1.02], [-1, 1.4], [-1.72, 1.36, 0.1], [-1.74, 0.4]], 0.36, [[1.05, 0.46], [-1.05, 0.46]], 0.1), 2.24, 0.12); P.box(DARK, [0, 1.15, -0.42], [1.7, 0.2, 0.8], 0.08).box(DARK, [0, 1.6, -0.86], [1.7, 0.7, 0.2], 0.08, [-0.12, 0, 0]);
      P.box('#e8e4da', [0, 2.52, -0.6], [2.1, 0.12, 2.1], 0.05); for (const e of SIDES) for (const z of [0.35, -1.5]) P.add(new T.BoxGeometry(0.09, 1.2, 0.09), DARK, [e * 0.95, 1.92, z], [z > 0 ? -0.1 : 0, 0, 0]);
      small(P, () => { P.add(new T.TorusGeometry(0.27, 0.045, 6, 16), DARK, [0.4, 1.72, 0.28], [-0.7, 0, 0]).cyl(DARK, [0.4, 1.52, 0.42], 0.05, 0.05, 0.5, [-0.7, 0, 0], 6); for (let i = 0; i < 6; i++) for (const e of SIDES) P.add(new T.BoxGeometry(0.03, 0.2, 0.2), i % 2 ? '#ffc93a' : DARK, [e * 1.125, 1.16, 0.75 - i * 0.2 + 0.2]); for (let i = 0; i < 3; i++) P.add(new T.BoxGeometry(0.9, 0.05, 0.05), DARK, [0, 0.86 + i * 0.12, 1.74]); }); P.box(DARK, [0, 0.52, 1.7], [2.2, 0.24, 0.16], 0.05).box(DARK, [0, 0.52, -1.72], [2.2, 0.24, 0.14], 0.05).cyl(STEEL, [0, 0.62, -1.82], 0.08, 0.08, 0.3, [0, 0, 0], 8);
      P.cyl(DARK, [0, 2.62, -0.6], 0.2, 0.22, 0.1, [0, 0, 0], 12); dot(P, '#d9771a', [0, 2.76, -0.6], [0.19, 0.22, 0.19]); wheels(P, 0.92, 0.46, [1.05, -1.05], { width: 0.38, rim: '#ffc93a' });
    } },
    cart: { lamps: { tail: [[1, 0.86, -1.8, 0.22, 0.14]], turn: [[0.72, 0.86, -1.8, 0.2, 0.14], [1, 0.86, 1.8, 0.2, 0.14]] }, make(P, c, n) {
      P.box('#5b7f94', [0, 0.85, 0], [2.3, 0.26, 3.5], 0.08).box('#dfe6e8', [0, 2.76, 0], [2.4, 0.14, 3.6], 0.05); for (const e of SIDES) for (const f of SIDES) P.add(new T.BoxGeometry(0.11, 1.9, 0.11), '#5b7f94', [e * 1.1, 1.8, f * 1.65]); for (const e of SIDES) P.add(new T.BoxGeometry(2.2, 0.08, 0.06), '#5b7f94', [0, 1.4, e * 1.68]).add(new T.BoxGeometry(2.2, 0.08, 0.06), '#5b7f94', [0, 2.1, e * 1.68]); small(P, () => { for (const e of SIDES) { P.add(new T.BoxGeometry(0.05, 0.12, 3.3), '#ffc93a', [e * 1.17, 0.86, 0]); for (let i = 0; i < 3; i++) P.add(new T.BoxGeometry(0.05, 0.34, 0.3), ['#e8683c', '#5fd0c0', '#8a5fd0'][(i + n) % 3], [e * 1.19, 2.6, -1 + i]); } P.cyl(STEEL, [0, 0.62, 1.85], 0.05, 0.05, 0.5, NOSE, 6); });
      ['#c8443c', '#3f6fa8', '#5f8f4a', '#8a5fa8', '#e0a53a', '#39444c'].forEach((q, i) => { const p = [(i % 2) - 0.5, 1.33 + Math.floor(i / 4) * 0.65, (Math.floor(i / 2) % 2) * 1.5 - 0.75 + n * 0.1]; P.box(q, p, [0.86, 0.62, 1.2], 0.13); small(P, () => { P.add(new T.BoxGeometry(0.89, 0.64, 0.07), DARK, [p[0], p[1], p[2] - 0.3]).add(new T.BoxGeometry(0.05, 0.1, 0.36), DARK, [p[0] + Math.sign(p[0]) * 0.45, p[1], p[2] + 0.2]); }); }); wheels(P, 0.92, 0.4, [1.1, -1.1], { width: 0.3, bolts: 4 });
    } },
    fuel: { lamps: { head: [[1.02, 1.04, 4.17, 0.4, 0.34]], tail: [[1.18, 0.98, -4.2, 0.32]], turn: [[0.8, 0.98, -4.2, 0.24], [1.16, 0.72, 4.19, 0.28, 0.14]], beacon: [[0, 3.24, 2.9, 0.42]] }, make(P) {
      const c = '#2f8a6a', lean = [0.12, 1.8, 2.9]; body(P, c, hull([[4.1, 0.5], [4.12, 1.6, 0.2], [3.95, 1.75], [3.55, 2.8], [3.2, 3, 0.2], [1.95, 3, 0.1], [1.95, 0.5]], 0.52, [[2.95, 0.62]]), 2.9, 0.18, lean); side(P, M, 1.45, [[3.62, 1.86], [3.36, 2.74, 0.1], [2.4, 2.74, 0.1], [2.4, 1.86, 0.1]], lean); pane(P, M, [3.96, 1.74], [3.54, 2.84], 2.3, 1); wipers(P, 1.9, 3.98, -0.36, 2.1); grille(P, 1.3, 4.11, 1.3, 0.4, 3); bumper(P, CHROME, 0.62, 4.1, 2.84, 0.28); mirrors(P, DARK, 1.46, 2.35, 3.6, 0.5); handles(P, 1.47, 1.62, [2.6]);
      P.cyl('#eef1f2', [0, 2.1, -1.15], 1.36, 1.36, 5.6, NOSE, 22); for (const z of [1.62, -3.92]) P.cyl(CHROME, [0, 2.1, z], 1.4, 1.4, 0.12, NOSE, 22); small(P, () => { for (const z of [-0.2, -2.1]) P.cyl(STEEL, [0, 2.1, z], 1.385, 1.385, 0.08, NOSE, 22); P.box(STEEL, [0, 3.48, -1.15], [0.7, 0.08, 5], 0.02); for (const z of [0.4, -1.2, -2.8]) P.cyl(CHROME, [0, 3.6, z], 0.26, 0.26, 0.16, [0, 0, 0], 12); for (const e of SIDES) P.add(new T.BoxGeometry(0.05, 0.05, 5), STEEL, [e * 0.42, 3.72, -1.15]); for (const x of [-0.24, 0.24]) P.add(new T.BoxGeometry(0.06, 2.4, 0.06), STEEL, [x, 2.4, -4.06]); for (let i = 0; i < 6; i++) P.add(new T.BoxGeometry(0.5, 0.05, 0.05), STEEL, [0, 1.4 + i * 0.36, -4.06]); });
      P.box('#e8683c', [0, 2.1, -1.15], [2.78, 0.36, 5.3], 0.03); small(P, () => P.bare(() => { for (const e of SIDES) P.add(new T.BoxGeometry(0.05, 0.5, 0.5), '#ffc93a', [e * 1.37, 2.1, -1.15], [PI / 4, 0, 0]).add(new T.BoxGeometry(0.07, 0.26, 0.09), DARK, [e * 1.37, 2.12, -1.15]); })); P.box('#4a565e', [0, 0.86, -0.6], [2.2, 0.4, 7.2], 0.05).box(STEEL, [0, 0.98, -4.08], [2.9, 0.3, 0.16], 0.03); for (const e of SIDES) P.box(STEEL, [e * 1.22, 0.95, -0.4], [0.4, 0.5, 1.6], 0.05);
      P.cyl(DARK, [0, 3.04, 2.9], 0.22, 0.24, 0.1, [0, 0, 0], 12); dot(P, '#d9771a', [0, 3.2, 2.9], [0.2, 0.24, 0.2]); wheels(P, 1.24, 0.62, [2.95], { bolts: 6 }); wheels(P, 1.24, 0.62, [-2.7], { bolts: 6, twin: true }); flaps(P, 1.1, 0.62, [-2.7], 0.7);
    } },
    follow: { lamps: { head: [[0.86, 1.06, 2.44, 0.5, 0.28]], tail: [[1, 1.24, -2.45, 0.34, 0.26]], turn: [[1, 0.98, -2.45, 0.34, 0.14], [0.96, 0.76, 2.46, 0.3, 0.14]], beacon: [[0, 2.64, 0.5, 0.42]], sign: [[0, 2.78, -0.87, 1.9, 0.5]] }, make(P) {
      const c = '#ffc93a', lean = [0.24, 1.45, 2.35]; body(P, c, hull([[2.4, 0.46], [2.44, 1.22, 0.2], [2.15, 1.42, 0.24], [1.35, 1.52], [-2.35, 1.54, 0.12], [-2.42, 0.46]], 0.42, [[1.5, 0.54], [-1.5, 0.54]], 0.11), 2.54, 0.15); body(P, c, outline([[1.5, 1.45], [0.65, 2.36, 0.3], [-1.35, 2.36, 0.3], [-1.8, 1.45]]), 2.36, 0.12, lean);
      side(P, M, 1.18, [[1.1, 1.6], [0.56, 2.2, 0.1], [-0.3, 2.2], [-0.3, 1.6]], lean); side(P, M, 1.18, [[-0.42, 1.6], [-0.42, 2.2], [-1.26, 2.2, 0.12], [-1.5, 1.6]], lean, false); pane(P, M, [1.5, 1.45], [0.66, 2.34], 1.8, 1); pane(P, M, [-1.8, 1.5], [-1.38, 2.3], 1.76, -1); small(P, () => P.bare(() => { for (const e of SIDES) for (let i = 0; i < 14; i++) for (const k of [0, 1]) if ((i + k) % 2) P.add(new T.BoxGeometry(0.03, 0.22, 0.28), DARK, [e * 1.275, 1.16 - k * 0.22, 1.9 - i * 0.28]); }));
      P.box(DARK, [0, 2.78, -0.7], [2.2, 0.72, 0.28], 0.05); for (const e of SIDES) P.add(new T.BoxGeometry(0.1, 0.3, 0.1), DARK, [e * 0.7, 2.42, -0.7]); P.cyl(DARK, [0, 2.44, 0.5], 0.22, 0.24, 0.1, [0, 0, 0], 12); dot(P, '#d9771a', [0, 2.6, 0.5], [0.2, 0.24, 0.2]); grille(P, 1.04, 2.42, 0.9, 0.26, 2); P.box(DARK, [0, 0.56, 2.38], [2.4, 0.26, 0.18], 0.05).box(DARK, [0, 0.58, -2.38], [2.4, 0.26, 0.18], 0.05); plate(P, 1.1, -2.44, -1); mirrors(P, c, 1.17, 1.7, 1); wipers(P, 1.6, 1.42, -0.76, 1.7);
      P.box(DARK, [0, 0.52, 0], [1.9, 0.3, 4.2], 0.04); wheels(P, 1.04, 0.54, [1.5, -1.5], { width: 0.42 }); pipe(P, 0.7, 0.34, -2.36);
    } },
  };

  /* ---------- Redwood Ramble's farm machines ---------- */
  const F = GLASS.farm, lugged = (P, e, x, z, r, w) => { P.cyl(TYRE, [e * x, r, z], r, r, w, HALF, 20).cyl('#ffcf3a', [e * x + e * w * 0.48, r, z], r * 0.52, r * 0.58, 0.1, [0, 0, -e * PI / 2], 14); small(P, () => { for (let i = 0; i < 14; i++) { const a = i * PI / 7; P.add(new T.BoxGeometry(w * 0.94, 0.09, 0.14), '#1c1a24', [e * x, r + Math.cos(a) * r, z + Math.sin(a) * r], [a, 0, 0]); } P.cyl('#d9a51f', [e * x + e * w * 0.56, r, z], r * 0.16, r * 0.2, 0.12, [0, 0, -e * PI / 2], 10); }); };
  const farmer = (P, y, z, hat = '#e9d3a0') => { P.ball('#f2c3a0', [0, y + 0.55, z], 0.34).box('#3f6fa8', [0, y, z], [0.8, 0.8, 0.5], 0.1).cyl(hat, [0, y + 0.8, z], 0.62, 0.62, 0.08, [0, 0, 0], 12).cyl(hat, [0, y + 0.98, z], 0.26, 0.32, 0.34, [0, 0, 0], 10); for (const e of SIDES) P.tube('#c9503f', [[e * 0.4, y + 0.2, z], [e * 0.46, y + 0.02, z + 0.3], [e * 0.2, y + 0.12, z + 0.56]], 0.11, 0.09); };
  const farm = {
    tractor: { paints: ['#d9402f', '#3f8a4a'], lamps: { head: [[0.38, 1.72, 2.5, 0.3]], tail: [[1.24, 1.98, -1.88, 0.26, 0.2]], turn: [[1.24, 2.24, -1.86, 0.24, 0.16], [1.24, 2.5, -0.1, 0.24, 0.16]] }, make(P, c) {
      body(P, c, outline([[2.4, 1.02], [2.44, 1.9, 0.24], [1.9, 2.05, 0.2], [-0.05, 2.12, 0.1], [-0.05, 1.02]]), 1.2, 0.16); P.box(DARK, [0, 1.05, 0.6], [0.8, 0.5, 3.4], 0.08).box(c, [0, 1.4, -0.95], [1.7, 0.6, 1.7], 0.12); grille(P, 1.4, 2.42, 0.84, 0.56, 4, '#e8e2d2'); small(P, () => P.bare(() => { for (const e of SIDES) { P.add(new T.BoxGeometry(0.03, 0.12, 2), '#ffcf3a', [e * 0.61, 1.8, 1.1]); for (let i = 0; i < 4; i++) P.add(new T.BoxGeometry(0.03, 0.34, 0.08), DARK, [e * 0.61, 1.42, 1.6 - i * 0.2]); } }));
      P.cyl(DARK, [0.34, 2.5, 1.5], 0.1, 0.1, 0.9, [0, 0, 0], 8).cyl(STEEL, [0.34, 3.05, 1.5], 0.07, 0.07, 0.4, [0, 0, 0], 8); small(P, () => P.cyl(DARK, [-0.3, 2.3, 1.2], 0.14, 0.14, 0.4, [0, 0, 0], 10)); P.box(c, [0, 3.74, -0.8], [2.2, 0.16, 2.2], 0.07); small(P, () => P.box('#fff3dc', [0, 3.84, -0.8], [1.6, 0.06, 1.6], 0.02)); for (const x of [-0.92, 0.92]) for (const z of [-1.7, 0.1]) P.add(new T.BoxGeometry(0.1, 2, 0.1), DARK, [x, 2.7, z]);
      P.box(DARK, [0, 1.8, -1], [0.8, 0.2, 0.7], 0.08).box(DARK, [0, 2.2, -1.32], [0.8, 0.8, 0.16], 0.07); farmer(P, 2.3, -0.95); small(P, () => P.add(new T.TorusGeometry(0.28, 0.045, 6, 16), DARK, [0, 2.42, -0.28], [-0.8, 0, 0]).cyl(DARK, [0, 2.26, -0.1], 0.04, 0.04, 0.4, [-0.8, 0, 0], 6));
      for (const e of SIDES) { lugged(P, e, 1.22, -0.95, 1.15, 0.56); lugged(P, e, 0.95, 1.75, 0.66, 0.4); const s = new T.Shape(); s.absarc(-0.95, 1.15, 1.34, 0.45, 2.75, false); s.absarc(-0.95, 1.15, 1.24, 2.75, 0.45, true); const g = pull(s, 0.66, 0); g.translate(e * 1.24, 0, 0); g.userData.plain = undefined; P.add(g, c); } P.cyl(DARK, [0, 0.66, 1.75], 0.1, 0.1, 1.7, HALF, 8).box(STEEL, [0, 0.72, -2.1], [0.24, 0.12, 0.8], 0.03);
    } },
    trailer: { paints: ['#c98a4a'], lamps: { tail: [[1.12, 0.98, -2.5, 0.3, 0.2]], turn: [[0.78, 0.98, -2.5, 0.24, 0.2]] }, make(P, c) {
      P.box('#8f5f33', [0, 1.1, -0.1], [2.7, 0.26, 4.6], 0.08); for (const e of SIDES) for (const y of [1.5, 1.94]) P.add(new T.BoxGeometry(0.1, 0.3, 4.6), c, [e * 1.36, y, -0.1]); for (const z of [-2.35, 2.15]) for (const y of [1.5, 1.94]) P.add(new T.BoxGeometry(2.7, 0.3, 0.1), c, [0, y, z]); small(P, () => { for (const e of SIDES) for (const z of [-2.3, -0.85, 0.65, 2.1]) P.add(new T.BoxGeometry(0.12, 1.2, 0.14), '#7a4f2a', [e * 1.42, 1.62, z]); }); P.box(DARK, [0, 0.85, 2.7], [0.18, 0.18, 1.4], 0.03).box(DARK, [0, 0.98, -2.42], [2.7, 0.24, 0.1], 0.02);
      for (const [x, y, z] of [[-0.66, 1.75, -1.4], [0.66, 1.75, -1.4], [-0.66, 1.75, 0], [0.66, 1.75, 0], [-0.66, 1.75, 1.35], [0.66, 1.75, 1.35], [0, 2.7, -0.8], [0, 2.7, 0.7]]) { P.box('#e8c55a', [x, y, z], [1.26, 0.95, 1.3], 0.16); small(P, () => { for (const d of [-0.34, 0.34]) P.add(new T.BoxGeometry(1.29, 0.98, 0.07), '#c9713a', [x, y, z + d]); }); } for (const e of SIDES) lugged(P, e, 1.2, -0.6, 0.62, 0.36);
    } },
    combine: { paints: ['#3f9a4a'], lamps: { head: [[1, 5.02, 2.72, 0.3, 0.2], [0.46, 5.02, 2.72, 0.3, 0.2]], tail: [[1.34, 2.5, -4.02, 0.3, 0.4]], turn: [[1.34, 2.98, -4.02, 0.3, 0.2], [1.42, 3.0, 2.42, 0.24, 0.2]], beacon: [[1.0, 5.24, 0.9, 0.36]] }, make(P, c) {
      body(P, c, outline([[1.1, 1.6], [1.1, 3.7, 0.1], [-2.6, 3.7, 0.3], [-3.9, 3.1, 0.3], [-3.95, 1.7, 0.2]]), 3.2, 0.2); P.box('#ffcf3a', [0, 1.75, -1.3], [3.26, 0.3, 4.6], 0.05).box(c, [0, 4.05, -1.6], [2.8, 0.8, 2.6], 0.14).box('#e6c25a', [0, 4.45, -1.6], [2.4, 0.26, 2.2], 0.1); small(P, () => P.bare(() => { for (const e of SIDES) { P.add(new T.BoxGeometry(0.04, 0.16, 4.2), '#ffcf3a', [e * 1.61, 3.2, -1.2]); for (let i = 0; i < 5; i++) P.add(new T.BoxGeometry(0.04, 0.07, 1.1), DARK, [e * 1.61, 2.8 - i * 0.16, -2.9]); P.add(new T.BoxGeometry(0.04, 1.2, 0.04), DARK, [e * 1.61, 2.6, -0.5]); } }));
      body(P, F[0], outline([[2.5, 2.7], [2.6, 4.7], [1, 4.75], [1, 2.7]]), 2.4, 0.08); P.bare(() => { for (const [x, w] of [[0.5, 0.22], [0.2, 0.09]]) P.add(new T.BoxGeometry(w, 1.5, 0.05), F[1], [x, 3.75, 2.58], [0.05, 0, -0.4]); }); for (const e of SIDES) P.add(new T.BoxGeometry(0.12, 2.1, 0.12), c, [e * 1.18, 3.7, 2.5], [0.05, 0, 0]).add(new T.BoxGeometry(0.12, 2.1, 0.12), c, [e * 1.18, 3.7, 1.06]); P.box(c, [0, 4.94, 1.75], [2.7, 0.36, 2], 0.12).box(c, [0, 2.72, 1.75], [2.6, 0.3, 1.8], 0.08);
      small(P, () => { for (let i = 0; i < 4; i++) P.add(new T.BoxGeometry(0.4, 0.06, 0.4), DARK, [1.5, 1.2 + i * 0.44, 2.05]); for (const f of SIDES) P.add(new T.BoxGeometry(0.05, 2, 0.05), '#ffcf3a', [1.68, 1.9, 2.05 + f * 0.22]); for (const e of SIDES) P.box(DARK, [e * 1.62, 3.9, 2.5], [0.14, 0.5, 0.26], 0.04).add(new T.BoxGeometry(0.4, 0.05, 0.05), DARK, [e * 1.42, 4.16, 2.5]); });
      P.box('#ffcf3a', [0, 1.05, 3.05], [6.3, 1.3, 0.3], 0.08).box('#e0b02c', [0, 0.45, 3.45], [6.3, 0.16, 0.9], 0.05).box(c, [0, 1.6, 2.4], [1.4, 0.9, 1.6], 0.1).cyl('#c9402f', [0, 1.35, 3.72], 0.12, 0.12, 6.1, HALF, 8); for (let i = 0; i < 6; i++) { const a = i * PI / 3; P.add(new T.BoxGeometry(6, 0.1, 0.12), '#e2553f', [0, 1.35 + Math.sin(a) * 0.7, 3.72 + Math.cos(a) * 0.56]); small(P, () => { for (const x of [-2.9, -1, 1, 2.9]) P.add(new T.BoxGeometry(0.07, 0.7, 0.07), '#c9402f', [x, 1.35 + Math.sin(a) * 0.35, 3.72 + Math.cos(a) * 0.28], [PI / 2 - a, 0, 0]); }); } small(P, () => { for (let i = 0; i < 16; i++) P.cone(CHROME, [-2.85 + i * 0.38, 0.4, 4.06], 0.07, 0.4, NOSE, 6); });
      for (const e of SIDES) { lugged(P, e, 1.75, 0.6, 1.15, 0.7); lugged(P, e, 1.35, -3, 0.7, 0.45); const g = pull(outline([[4.2, 0.35, 0.2], [3.9, 1.7, 0.4], [2.95, 1.9, 0.1], [2.95, 0.35]]), 0.16, 0); g.translate(e * 3.1, 0, 0); g.userData.plain = undefined; P.add(g, '#ffcf3a'); }
      P.tube('#ffcf3a', [[-1.5, 3.9, -0.4], [-1.75, 4.6, -1.6], [-1.6, 4.7, -3.9]], 0.2, 0.22).cyl(DARK, [1.1, 4.7, -2.9], 0.12, 0.12, 1, [0, 0, 0], 8).cyl(DARK, [1, 5.14, 0.9], 0.2, 0.2, 0.06, [0, 0, 0], 10); dot(P, '#d9771a', [1, 5.24, 0.9], [0.16, 0.2, 0.16]);
    } },
  };

  /* ---------- Gaslight Bayou: the tram (its lit windows are bayou.js's), and the lamps of the carnival floats ---------- */
  const parade = {
    tram: { lamps: { head: [[0, 1.72, 6.27, 0.72]], tail: [[1.2, 1.3, -6.27, 0.32]] }, make(P) {
      const GREEN = '#2f7a55', GOLD = '#e0b04a', WOOD = '#8a4a2c', INK = '#2a2740'; body(P, GREEN, outline([[6, 0.85], [6.16, 1.4, 0.4], [6.16, 2.62], [-6.16, 2.62], [-6.16, 1.4, 0.4], [-6, 0.85]]), 3.1, 0.2); P.box('#ffe9c4', [0, 3.86, 0], [3.2, 0.5, 12.4], 0.14).box('#a83a3a', [0, 4.2, 0], [3, 0.3, 12], 0.12).box('#a83a3a', [0, 4.6, 0], [1.9, 0.6, 10.4], 0.16);
      for (const e of SIDES) { for (let i = 0; i < 9; i++) P.box(WOOD, [e * 1.5, 3.1, -5.6 + i * 1.4], [0.16, 1.1, 0.18], 0.04); small(P, () => { P.add(new T.BoxGeometry(0.05, 0.07, 11.6), GOLD, [e * 1.56, 2.4, 0]).add(new T.BoxGeometry(0.05, 0.07, 11.6), GOLD, [e * 1.56, 1.2, 0]); for (let i = 0; i < 9; i++) { P.add(new T.BoxGeometry(0.05, 1.14, 0.05), GOLD, [e * 1.56, 1.8, -5.6 + i * 1.4]); P.add(new T.BoxGeometry(0.06, 0.28, 0.9), '#ffd98a', [e * 0.96, 4.62, -4.5 + i * 1.12]); } P.cyl(GOLD, [e * 1.58, 1.8, 0], 0.36, 0.36, 0.05, HALF, 16); }); for (const z of [6.18, -6.18]) P.box(WOOD, [e * 0.72, 3.1, z * 0.985], [0.12, 1.1, 0.12], 0.02); }
      for (const f of SIDES) { P.box(INK, [0, 0.8, f * 6.2], [2.7, 0.24, 0.34], 0.1); small(P, () => { P.box(INK, [0, 3.88, f * 6.22], [1.7, 0.34, 0.1], 0.03); P.bare(() => { for (let i = 0; i < 6; i++) if (i !== 2) P.add(new T.BoxGeometry(0.15, 0.15, 0.04), '#ffd98a', [-0.62 + i * 0.25, 3.88, f * 6.285]); P.add(new T.BoxGeometry(2.4, 0.06, 0.04), GOLD, [0, 2.4, f * 6.17]); }); }); }
      small(P, () => { for (let i = 0; i < 5; i++) P.add(new T.BoxGeometry(2.4, 0.05, 0.05), STEEL, [0, 0.62 - i * 0.07, 6.34 + i * 0.05]); P.cyl(GOLD, [0.9, 4.3, 6], 0.16, 0.2, 0.2, [0, 0, 0], 10); }); P.box(INK, [0, 0.6, 0], [2.3, 0.5, 9.6], 0.08); for (const z of [3.4, 2, -2, -3.4]) for (const e of SIDES) P.cyl('#4a4660', [e * 1.1, 0.46, z], 0.44, 0.44, 0.2, HALF, 14); P.cyl(INK, [0, 5.4, -2.2], 0.07, 0.07, 3.6, [0.75, 0, 0], 6).cyl(INK, [0, 4.98, -0.9], 0.26, 0.32, 0.2, [0, 0, 0], 10);
    } },
    float: { lamps: { head: [[1.86, 0.86, 5.76, 0.44]], tail: [[1.9, 0.86, -5.76, 0.34]] } },
  };

  const SETS = { road, metro, farm, parade };
  /* n: which of several loads it carries (the luggage carts) */
  function make(set, kind, paint, n = 0) {
    const P = new Kit.Parts(), rounded = P.box, it = SETS[set][kind]; P.box = (c, p, size, round, r) => (round > 0.12 ? rounded.call(P, c, p, size, round, r) : P.add(new T.BoxGeometry(...size), c, p, r));      // only the big shapes need soft edges
    it.make(P, paint, n); const { sign, beacon, ...lenses } = it.lamps; fit(P, lenses); return P.build();
  }
  globalThis.TrafficModels = { make, fit, lamps: (set, kind) => SETS[set][kind].lamps, paints: (set, kind) => SETS[set][kind].paints || ['#ffffff'], kinds: set => Object.keys(SETS[set]) };
}
