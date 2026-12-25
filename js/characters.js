/* The cast. face = [height, size] of the close-up used on the minimap; ring = its colour there and on the pick screen, when paint would not do. Each build(pose) returns one Group whose origin is the hips, facing +z.
   pose = { hands:[left,right], feet:[left,right] } in hip space, so the same racer can stand or drive anything. */
{
  const { Parts } = Kit;
  const mid = (a, b, dx = 0, dy = 0, dz = 0) => [(a[0] + b[0]) / 2 + dx, (a[1] + b[1]) / 2 + dy, (a[2] + b[2]) / 2 + dz];

  /* Arms and legs that reach whatever the pose asks for */
  function arms(P, pose, { shoulder = [0.42, 0.72, 0.02], r = 0.13, sleeve, hand, palm = 0.19 }) {
    pose.hands.forEach((h, i) => {
      const side = i ? -1 : 1, a = [shoulder[0] * side, shoulder[1], shoulder[2]];
      P.tube(sleeve, [a, mid(a, h, 0.14 * side, -0.1, -0.04), h], r, r * 0.9);
      P.ball(hand, h, palm);
    });
  }
  function legs(P, pose, { r = 0.17, color, shoe, foot = [0.2, 0.16, 0.3], hip = 0.2 }) {
    pose.feet.forEach((f, i) => {
      const side = i ? -1 : 1, a = [hip * side, 0.05, 0.02], drop = Math.abs(f[1]) > 0.55;
      P.tube(color, [a, mid(a, f, 0.05 * side, drop ? 0 : 0.16, drop ? 0.04 : 0), f], r, r * 0.85);
      P.ball(shoe, [f[0], f[1], f[2] + 0.09], foot);
    });
  }
  function eyes(P, y, z, dx, size = 0.15, white = '#ffffff', tilt = 0) {
    for (const s of [1, -1]) {
      P.ball(white, [dx * s, y, z], [size * 0.85, size * 1.15, size * 0.5], [0, 0.25 * s, tilt * s]);
      P.ball('#1b1735', [dx * s * 0.93, y - 0.01, z + size * 0.34], [size * 0.48, size * 0.7, size * 0.32]);
      P.ball('#ffffff', [dx * s * 0.93 + 0.03, y + size * 0.32, z + size * 0.62], size * 0.15);
    }
  }

  /* ---------- shared tools ---------- */
  const T = THREE, INK = '#1b1735';
  const between = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  /* Parts made in their own space (a hat, an eye), then set down together */
  function place(P, p, r, s, make) {
    const q = new Parts(); q.inked = P.inked; const m = new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s));
    make(q); for (const part of q.list) { part[2].premultiply(m); P.list.push(part); }
  }
  /* Tube through points whose thickness follows a list of radii: tails, horns, locks of hair. from/to: only that stretch of it, for a tip in another colour */
  function plume(P, color, points, radii, { segs = 12, sides = 8, from = 0, to = 1, capped = true } = {}) {
    const whole = new T.CatmullRomCurve3(points.map(q => new T.Vector3(...q)));
    const line = from > 0 || to < 1 ? new T.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => whole.getPointAt(from + (to - from) * i / 8))) : whole;
    const radius = t => { const x = t * (radii.length - 1), i = Math.min(radii.length - 2, Math.floor(x)), f = x - i, at = k => radii[Math.max(0, Math.min(radii.length - 1, k))], [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; return Math.max(0.004, b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))); };
    const make = (n, m) => {
      const g = new T.TubeGeometry(line, n, 1, m), pos = g.attributes.position, v = new T.Vector3();
      for (let i = 0; i <= n; i++) { const c = line.getPointAt(i / n), w = radius(from + (to - from) * i / n); for (let j = 0; j <= m; j++) { const k = i * (m + 1) + j; v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(w).add(c); pos.setXYZ(k, v.x, v.y, v.z); } }
      // a tip closes to a point, and its outline with it
      if (radius(to) < 0.03) { const c = line.getPointAt(1), d = line.getTangentAt(1); for (let j = 0; j <= m; j++) { const k = n * (m + 1) + j; pos.setXYZ(k, c.x, c.y, c.z); g.attributes.normal.setXYZ(k, d.x, d.y, d.z); } }
      return g;
    };
    const g = make(segs, sides); g.userData.plain = () => make(Math.ceil(segs / 2), 6); P.add(g, color);
    if (capped) for (const [t, q] of [[from, 0], [to, 1]]) if (radius(t) > 0.03) P.ball(color, line.getPointAt(q).toArray(), radius(t));
  }
  /* A lathe pushed out of round by warp(x, y, z) => [x, y, z]: curled brims, creased crowns, hems with folds */
  function shaped(profile, warp, segs = 28) {
    const make = n => {
      const g = new T.LatheGeometry(profile.map(q => new T.Vector2(...q)), n).rotateY(Math.PI), p = g.attributes.position, rows = profile.length;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, ...warp(p.getX(i), p.getY(i), p.getZ(i)));
      g.computeVertexNormals(); const N = g.attributes.normal, v = new T.Vector3(), w = new T.Vector3();
      for (let j = 0; j < rows; j++) { const k = n * rows + j; v.fromBufferAttribute(N, j).add(w.fromBufferAttribute(N, k)).normalize(); N.setXYZ(j, v.x, v.y, v.z); N.setXYZ(k, v.x, v.y, v.z); }      // no seam where it closes
      return g;
    };
    const g = make(segs); g.userData.plain = () => make(Math.ceil(segs / 2)); return g;
  }
  /* Flat star, or any outline of [x, y] points, facing +z */
  function flat(points, depth) { const g = new T.ExtrudeGeometry(new T.Shape(points.map(q => new T.Vector2(...q))), { depth, bevelEnabled: false }); return g.translate(0, 0, -depth / 2); }
  const star = (r, depth = 0.04, inner = 0.48, n = 5) => flat(Array.from({ length: n * 2 }, (_, i) => { const a = i / n * Math.PI, q = i % 2 ? r * inner : r; return [Math.sin(a) * q, Math.cos(a) * q]; }), depth);
  /* The same points, joined by a smooth closed curve */
  const smooth = (points, n = 18) => new T.CatmullRomCurve3(points.map(([x, y]) => new T.Vector3(x, y, 0)), true).getPoints(n).slice(0, -1).map(v => [v.x, v.y]);
  /* A pair of eyes with irises, and lids that say what they think of you. lid = how much is covered; gaze = where they look, -1 to 1 */
  function gaze(P, { x, y, z, w = 0.15, h = 0.18, d = 0.09, pitch = 0, yaw = 0.3, roll = 0, white = '#ffffff', iris, pupil = INK, size = 0.62, slit = 1, at = [0, 0], lid = 0, lidColor, lash, flick = 0.3, only }) {
    for (const s of only ? [only] : [1, -1]) place(P, [x * s, y, z], [pitch, yaw * s, roll * s], 1, E => {
      const gx = at[0] * w - 0.06 * w * s, gy = at[1] * h, gz = d * Math.sqrt(Math.max(0.1, 1 - (gx / w) ** 2 - (gy / h) ** 2)), k = 1 - 2 * lid;
      E.ball(white, [0, 0, 0], [w, h, d]);
      E.bare(() => {
        if (iris) E.ball(iris, [gx, gy, gz * 0.84], [w * size, h * size, d * 0.4]);
        const r = iris ? 0.58 : 1; E.ball(pupil, [gx, gy, gz * (iris ? 1 : 0.86)], [w * size * r * slit, h * size * r, d * 0.36]);
        E.ball('#ffffff', [gx + w * 0.2, gy + h * 0.24, gz * (iris ? 1.3 : 1.14)], w * 0.17);
      });
      if (!lid) {      // wide open: lashes follow the top of the eye
        const rim = a => [Math.cos(a) * w * 1.04, Math.sin(a) * h * 1.04, d * 0.35];
        if (lash) E.bare(() => plume(E, lash, [...[2.75, 2.2, 1.57, 0.95, 0.5].map(a => { const [i, j, l] = rim(a); return [i * s, j, l]; }), [w * (1.02 + flick) * s, h * (0.5 + flick), d * 0.1]], [0.01, 0.02, 0.028, 0.034, 0.03, 0.006], { segs: 14, sides: 6 }));
        return;
      }
      const q = Math.sqrt(1 - k * k), edge = a => [Math.sin(a) * q * w * 1.12, k * h * 1.06, Math.cos(a) * q * d * 1.5];
      E.bare(() => E.add(new T.SphereGeometry(1, 16, 7, 0, Math.PI * 2, 0, Math.acos(k)), lidColor, [0, 0, 0], [0, 0, 0], [w * 1.12, h * 1.12, d * 1.46]));
      if (lash) { const line = [-1.35, -0.7, 0, 0.7, 1.35].map(a => edge(a * s)); if (flick) line.push([w * (1.12 + flick) * s, k * h + h * flick, 0]); E.bare(() => plume(E, lash, line, [0.012, 0.028, 0.034, 0.034, 0.032, flick ? 0.026 : 0.012, 0.006], { segs: 12, sides: 6 })); }
    });
  }
  /* Ring round a limb at a, square to the line from a to b: cuffs, boot tops, bangles */
  function band(P, color, a, b, radius, tube = 0.045) {
    const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()));
    P.add(new T.TorusGeometry(radius, tube, 6, 14), color, a, [e.x, e.y, e.z]);
  }
  const blush = (P, color, x, y, z, w = 0.1, h = 0.06, yaw = 0.6) => P.bare(() => { for (const s of [1, -1]) P.ball(color, [x * s, y, z], [w, h, 0.03], [0, yaw * s, 0]); });
  /* Arms in sleeves with a cuff, and hands with thumbs */
  function sleeves(P, pose, { shoulder = [0.4, 0.68, 0.02], r = 0.13, sleeve, cuff, cuffed = 0.17, hand, palm = 0.17, long = 0.62, flare = 1 }) {
    pose.hands.forEach((h, i) => {
      const s = i ? -1 : 1, a = [shoulder[0] * s, shoulder[1], shoulder[2]], m = mid(a, h, 0.15 * s, -0.09, -0.04), w = between(m, h, long);
      P.tube(sleeve, [a, m, w], r, r * flare); P.tube(hand, [w, h], palm * 0.6); if (cuff) band(P, cuff, w, h, cuffed, 0.05);
      P.ball(hand, h, [palm, palm * 0.92, palm]); P.ball(hand, [h[0] - palm * 0.62 * s, h[1] + palm * 0.62, h[2] + palm * 0.25], palm * 0.45);
    });
  }
  /* Legs in boots: shaft = [colour, radius] up the shin, sole = colour */
  function booted(P, pose, { r = 0.15, color, shoe, foot = [0.19, 0.15, 0.3], hip = 0.18, shaft, sole, toe }) {
    pose.feet.forEach((f, i) => {
      const s = i ? -1 : 1, a = [hip * s, 0.05, 0.02], drop = Math.abs(f[1]) > 0.55, m = mid(a, f, 0.05 * s, drop ? 0 : 0.16, drop ? 0.04 : 0);
      P.tube(color, [a, m, f], r, r * 0.9);
      if (shaft) { const top = between(m, f, 0.42); P.tube(shaft[0], [top, f], shaft[1], shaft[1] * 0.86); if (shaft[2]) band(P, shaft[2], top, f, shaft[1] * 0.97, 0.05); }
      P.ball(shoe, [f[0], f[1], f[2] + 0.09], foot);
      if (toe) P.ball(toe, [f[0], f[1] - 0.01, f[2] + 0.09 + foot[2] * 0.62], [foot[0] * 0.82, foot[1] * 0.8, foot[2] * 0.46]);
      if (sole) P.box(sole, [f[0], f[1] - foot[1] * 0.82, f[2] + 0.09], [foot[0] * 1.75, 0.09, foot[2] * 1.85], 0.04);
    });
  }

  const list = [
    {
      id: 'guy', face: [2.2, 1.5], name: 'Guy', tag: 'Racing driver, just a guy', colors: ['#ffe11f', '#f5b800', '#1a1c2b'], paint: '#ffdc14', trim: '#1a1c2b',
      build(pose) {
        const P = new Parts(), Y = '#ffe11f', A = '#f5b800', K = '#1a1c2b', M = '#cfd6e0';
        // overalls: long legs with a padded knee, driving boots with a black sole
        booted(P, pose, { r: 0.145, color: Y, shoe: Y, foot: [0.16, 0.14, 0.29], hip: 0.17, shaft: [Y, 0.155, K], sole: K });
        pose.feet.forEach((f, i) => { const s = i ? -1 : 1, drop = Math.abs(f[1]) > 0.55, a = [0.17 * s, 0.05, 0.02], m = mid(a, f, 0.05 * s, drop ? 0 : 0.16, drop ? 0.04 : 0), e = between(m, f, 0.3), out = (q, y) => [q[0] + 0.135 * s, q[1] + y, q[2]]; P.bare(() => P.tube(K, [out(a, 0.06), out(m, 0), out(e, 0)], 0.028)); });
        P.ball(Y, [0, 0.1, 0], [0.35, 0.25, 0.29]);
        P.add(shaped([[0.31, 0], [0.33, 0.2], [0.42, 0.44], [0.41, 0.56], [0.27, 0.7], [0.02, 0.74]], (x, y, z) => [x, y, z * 0.76], 20), Y, [0, 0.14, 0]);
        // belt, zip, shoulder tabs, and one plain badge
        P.add(new T.TorusGeometry(1, 0.13, 5, 20), K, [0, 0.22, 0], [Math.PI / 2, 0, 0], [0.32, 0.26, 0.42]); P.box(M, [0, 0.22, 0.285], [0.15, 0.11, 0.05], 0);
        P.bare(() => { P.tube(K, [[0, 0.28, 0.265], [0, 0.55, 0.325], [0, 0.78, 0.25]], 0.016); P.box(M, [0, 0.7, 0.3], [0.035, 0.07, 0.03], 0, [-0.5, 0, 0]); });
        for (const s of [1, -1]) {
          P.ball(Y, [0.38 * s, 0.7, 0], [0.19, 0.17, 0.2]); P.box(K, [0.35 * s, 0.855, 0], [0.24, 0.035, 0.13], 0, [0, 0, -0.42 * s]);
        }
        P.bare(() => P.add(flat([[-0.1, 0.09], [0, 0.02], [0.1, 0.09], [0.1, -0.01], [0, -0.08], [-0.1, -0.01]].reverse(), 0.04), K, [0.2, 0.61, 0.295], [-0.05, 0.3, 0]));
        sleeves(P, pose, { shoulder: [0.4, 0.68, 0.02], sleeve: Y, hand: Y, r: 0.125, palm: 0.16, cuff: K, cuffed: 0.135 });
        pose.hands.forEach(h => P.bare(() => { for (const x of [-0.07, 0, 0.07]) P.box(K, [h[0] + x, h[1] + 0.1, h[2] + 0.11], [0.04, 0.045, 0.07], 0, [0.7, 0, 0]); }));
        P.add(new T.TorusGeometry(0.21, 0.085, 6, 16), K, [0, 0.87, 0.01], [Math.PI / 2, 0, 0]);
        // the helmet, and nobody has seen past the visor
        P.add(new T.SphereGeometry(1, 24, 16), Y, [0, 1.36, 0], [0, 0, 0], [0.5, 0.52, 0.53]);
        P.add(new T.SphereGeometry(1, 20, 10), Y, [0, 1.13, 0.14], [0.06, 0, 0], [0.43, 0.26, 0.455]);
        const wrap = (c, k, wide, top, tall) => P.add(new T.SphereGeometry(1, 18, 6, Math.PI / 2 - wide, wide * 2, top, tall), c, [0, 1.36, 0.02], [0, 0, 0], [0.5 * k, 0.52 * k, 0.53 * k]);
        wrap(K, 1.035, 1.36, 1.12, 0.72); P.bare(() => { wrap('#232a45', 1.075, 1.26, 1.2, 0.56); for (const [a, w] of [[-0.62, 0.075], [-0.42, 0.03]]) P.box('#dff1ff', [Math.sin(a) * 0.54, 1.385, 0.02 + Math.cos(a) * 0.572], [w, 0.2, 0.012], 0, [0, a, -0.45]); });
        for (const s of [1, -1]) { P.cyl(A, [0.5 * s, 1.36, 0.05], 0.1, 0.1, 0.09, [0, 0, Math.PI / 2], 12); P.bare(() => { P.cyl(K, [0.55 * s, 1.36, 0.05], 0.035, 0.035, 0.03, [0, 0, Math.PI / 2], 8); P.box(K, [0.2 * s, 1.09, 0.54], [0.13, 0.045, 0.05], 0, [0, 0.45 * s, -0.2 * s]); }); }
        P.bare(() => { P.box(K, [0, 1.09, 0.587], [0.15, 0.06, 0.04], 0); for (const x of [-0.1, 0.1]) P.add(new T.TorusGeometry(1, 0.05, 4, 24, 2.75), K, [x, 1.36, 0], [0, Math.PI / 2, -0.35], [0.52, 0.51, 0.9]); });
        P.box(K, [0, 1.74, -0.43], [0.56, 0.05, 0.26], 0, [-0.2, 0, 0]);
        return P;
      },
    },
    {
      id: 'sprocket', face: [2.2, 1.5], name: 'Sprocket', tag: 'Boxy little repair robot', colors: ['#2fd6c3', '#39424e', '#ff5a5f'], paint: '#19b8a8', trim: '#39424e',
      build(pose) {
        const P = new Parts(), M = '#2fd6c3', D = '#39424e', S = '#cfd8dc';
        legs(P, pose, { r: 0.11, color: D, shoe: M, foot: [0.21, 0.15, 0.28] });
        P.box(M, [0, 0.38, 0], [0.86, 0.72, 0.66], 0.08);
        P.box(D, [0, 0.42, 0.33], [0.5, 0.36, 0.06], 0.03);
        P.ball('#ff5a5f', [0.13, 0.46, 0.37], 0.06); P.ball('#ffd23f', [-0.03, 0.46, 0.37], 0.06); P.ball('#7dff8a', [-0.17, 0.46, 0.37], 0.05);
        P.box(D, [0, 0.42, -0.35], [0.56, 0.42, 0.1], 0.03);
        for (const y of [0.32, 0.42, 0.52]) P.box(S, [0, y, -0.41], [0.42, 0.04, 0.03], 0.01);
        arms(P, pose, { shoulder: [0.5, 0.6, 0], sleeve: D, hand: S, r: 0.095, palm: 0.17 });
        P.cyl(S, [0, 0.8, 0], 0.18, 0.2, 0.16);
        P.box(M, [0, 1.32, 0], [1.42, 0.9, 0.94], 0.1);
        P.box(D, [0, 1.32, 0.46], [1.16, 0.62, 0.08], 0.1);
        for (const s of [1, -1]) {
          P.box('#9ffcff', [0.29 * s, 1.38, 0.51], [0.2, 0.28, 0.04], 0.08);
          P.cyl(S, [0.76 * s, 1.32, 0], 0.22, 0.22, 0.14, [0, 0, Math.PI / 2], 8);
          P.cyl('#ff5a5f', [0.86 * s, 1.32, 0], 0.1, 0.13, 0.12, [0, 0, -Math.PI / 2 * s]);
        }
        P.box('#9ffcff', [0, 1.13, 0.51], [0.26, 0.05, 0.03], 0.02);
        P.cyl(S, [0, 1.96, 0], 0.035, 0.05, 0.44);
        P.ball('#ff5a5f', [0, 2.2, 0], 0.14);
        return P;
      },
    },
    {
      id: 'fitch', face: [2.2, 1.7], name: 'Fitch', tag: 'Loan shark, very reasonable rates', colors: ['#6f8ba6', '#1e6b4a', '#ffc933'], paint: '#1e6b4a', trim: '#ffc933',
      build(pose) {
        const P = new Parts(), B = '#6f8ba6', D = '#4f6a86', W = '#f7fbff', S = '#1e6b4a', L = '#2f9468', G = '#ffc933', K = '#1a2230', R = '#d92b45';
        booted(P, pose, { r: 0.17, color: S, shoe: K, foot: [0.18, 0.13, 0.32], hip: 0.19, sole: '#0c111a', toe: W });
        P.ball(S, [0, 0.1, 0], [0.45, 0.32, 0.38]);
        // double-breasted suit, big shoulders, chalk stripes
        P.ball(W, [0, 0.62, 0.1], [0.42, 0.42, 0.36]);
        P.add(new T.SphereGeometry(1, 22, 14, Math.PI * 0.6, Math.PI * 1.8), S, [0, 0.46, 0], [0, 0, 0], [0.56, 0.58, 0.45]);
        for (const s of [1, -1]) {
          P.ball(S, [0.46 * s, 0.76, 0], [0.24, 0.18, 0.25]);
          plume(P, L, [[0.2 * s, 0.98, 0.26], [0.34 * s, 0.76, 0.38], [0.22 * s, 0.48, 0.47], [0.04 * s, 0.28, 0.46]], [0.05, 0.12, 0.09, 0.012], { segs: 10, sides: 7 });
          P.ball(G, [0.13 * s, 0.17, 0.42], 0.04);
        }
        P.bare(() => { for (let i = 0; i < 11; i++) { const a = 0.95 + i * 0.438, x = Math.sin(a), z = Math.cos(a), at = (y, k) => [x * 0.56 * k, y, z * 0.45 * k]; P.tube('#8fd0ae', [at(0.1, 0.8), at(0.4, 1.005), at(0.72, 0.905)], 0.012); } });
        P.add(flat([[-0.07, 0], [0.07, 0], [0.1, -0.36], [0, -0.48], [-0.1, -0.36]], 0.07), R, [0, 0.8, 0.44], [-0.05, 0, 0]); P.ball(R, [0, 0.83, 0.43], [0.09, 0.07, 0.06]);
        P.box('#8be28f', [0.4, 0.66, 0.38], [0.2, 0.2, 0.03], 0.01, [0, 0.6, 0.12]); P.bare(() => P.ball(W, [0.415, 0.7, 0.402], [0.04, 0.04, 0.01], [0, 0.6, 0]));      // a loan, ready to go
        sleeves(P, pose, { shoulder: [0.5, 0.74, 0.02], sleeve: S, hand: B, r: 0.155, palm: 0.18, cuff: W, cuffed: 0.14 });
        pose.hands.forEach((h, i) => { for (const k of i ? [0] : [0.07, -0.07]) P.ball(G, [h[0] + k, h[1] + 0.03, h[2] + 0.16], 0.045); });
        // head: a snout like a bonnet, white below, all of the teeth and one of them gold
        P.ball(B, [0, 1.36, 0.0], [0.56, 0.5, 0.52]); P.ball(B, [0, 1.42, 0.32], [0.4, 0.17, 0.42]);
        P.ball(W, [0, 1.12, 0.1], [0.5, 0.3, 0.46]);
        P.add(new T.SphereGeometry(1, 22, 9, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#5c1230', [0, 1.3, 0.17], [0.02, 0, 0], [0.47, 0.29, 0.47]);
        P.ball(W, [0, 0.98, 0.22], [0.42, 0.13, 0.4]); P.bare(() => P.ball('#ff7a90', [0, 1.08, 0.44], [0.2, 0.05, 0.18]));
        for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.33; P.cone(i === 5 ? G : W, [Math.sin(a) * 0.45, 1.225, 0.17 + Math.cos(a) * 0.46], 0.07, 0.17, [Math.PI, 0, 0], 7); }
        for (let i = 0; i < 8; i++) { const a = (i - 3.5) * 0.35; P.cone(W, [Math.sin(a) * 0.38, 1.08, 0.18 + Math.cos(a) * 0.4], 0.05, 0.11, [0, 0, 0], 7); }
        P.bare(() => { for (const s of [1, -1]) { P.ball(K, [0.11 * s, 1.49, 0.69], [0.035, 0.022, 0.03]); for (let i = 0; i < 3; i++) P.tube(D, [[(0.553 - i * 0.012) * s, 1.42, -0.02 - i * 0.11], [(0.56 - i * 0.014) * s, 1.3, -0.04 - i * 0.11], [(0.53 - i * 0.012) * s, 1.18, -0.02 - i * 0.11]], 0.02); } });
        gaze(P, { x: 0.245, y: 1.645, z: 0.36, w: 0.135, h: 0.15, d: 0.08, yaw: 0.35, roll: -0.2, iris: '#ffd23f', size: 0.72, slit: 0.8, at: [0, -0.05], lid: 0.32, lidColor: D, lash: K, flick: 0 });
        // fins: the famous one, two at the sides and a tail through the jacket
        const fin = (h, w, t) => flat([[-w, 0], [-w * 0.72, h * 0.42], [-w * 0.2, h * 0.76], [w * 0.4, h * 0.96], [w, h], [w * 0.62, h * 0.66], [w * 0.5, h * 0.34], [w * 0.66, 0]].reverse(), t);
        P.add(fin(0.58, 0.4, 0.11), D, [0, 1.76, -0.08], [0.0, Math.PI / 2, 0]);
        plume(P, B, [[0, 0.16, -0.36], [0, 0.12, -0.62], [0, 0.3, -0.86]], [0.2, 0.14, 0.07], { segs: 8 });
        P.add(fin(0.5, 0.17, 0.09), D, [0, 0.3, -0.86], [0, Math.PI / 2, 0]); P.add(fin(0.3, 0.13, 0.09), D, [0, 0.3, -0.84], [Math.PI + 0.5, Math.PI / 2, 0]);
        return P;
      },
    },
    {
      id: 'mochi', face: [2.35, 1.85], name: 'Mochi', tag: 'Rabbit, owns the hat now', colors: ['#ff9ccb', '#2b2140', '#e8263f'], paint: '#3a2a5c', trim: '#ff7ab8', ring: '#ff7ab8',
      build(pose) {
        const P = new Parts(), F = '#ffb3d6', W = '#ffffff', H = '#ff5c9f';
        const ear = (points, r = [0.12, 0.19, 0.18, 0.01], inner = 1) => place(P, [0, 0, 0], [0, 0, 0], 1, E => { plume(E, F, points, r, { segs: 14 }); E.bare(() => plume(E, H, points.map(([x, y, z], i) => [x, y + (i === 3 ? -0.1 : 0.04), z + [0.05, 0.1, 0.1, 0.02][i]]), r.map(q => q * 0.62), { segs: 10, sides: 8, to: inner })); });
        const K = '#2b2140', V = '#5b3fa0', R = '#e8263f', G = '#ffc928';
        booted(P, pose, { r: 0.135, color: K, shoe: K, foot: [0.17, 0.14, 0.32], hip: 0.16, sole: '#140e22', toe: W });
        P.ball(K, [0, 0.12, 0], [0.38, 0.3, 0.34]);
        // white shirt, red waistcoat, tailcoat with its tails out behind
        P.ball(W, [0, 0.46, 0.03], [0.36, 0.42, 0.33]); P.ball(R, [0, 0.27, 0.05], [0.375, 0.28, 0.335]);
        P.bare(() => { for (const y of [0.4, 0.27, 0.14]) P.ball(G, [0, y, 0.385 - Math.abs(y - 0.27) * 0.12], 0.03); });
        P.add(new T.SphereGeometry(1, 22, 14, Math.PI * 0.72, Math.PI * 1.56), K, [0, 0.42, -0.01], [0, 0, 0], [0.45, 0.46, 0.41]);
        for (const s of [1, -1]) {
          plume(P, K, [[0.17 * s, 0.32, -0.26], [0.23 * s, 0.02, -0.44], [0.27 * s, -0.24, -0.56], [0.31 * s, -0.46, -0.6]], [0.17, 0.18, 0.13, 0.01], { segs: 9 });
          plume(P, V, [[0.12 * s, 0.86, 0.22], [0.27 * s, 0.68, 0.31], [0.24 * s, 0.46, 0.38], [0.15 * s, 0.24, 0.39]], [0.05, 0.09, 0.075, 0.01], { segs: 10, sides: 7 });
          place(P, [0, 0.8, 0.36], [-0.1, 0, 0], 1, Q => plume(Q, R, [[0, 0, 0], [0.1 * s, 0.015, 0], [0.24 * s, 0.03, -0.03]], [0.035, 0.08, 0.1], { segs: 6, sides: 8 }));
        }
        P.ball(R, [0, 0.8, 0.39], 0.06); P.ball(W, [0, 0.1, -0.42], 0.17);
        sleeves(P, pose, { shoulder: [0.35, 0.66, 0.02], sleeve: K, hand: W, r: 0.12, palm: 0.17, cuff: W, cuffed: 0.115 });
        P.ball(F, [0, 1.26, 0], [0.55, 0.47, 0.48]);
        for (const s of [1, -1]) { P.ball(W, [0.12 * s, 1.09, 0.41], [0.17, 0.13, 0.13]); P.bare(() => { for (const y of [1.1, 1.05]) P.ball('#d98bb0', [0.2 * s, y, 0.525], 0.012); }); }
        P.ball(H, [0, 1.185, 0.53], [0.075, 0.05, 0.05]);
        P.box(W, [0, 0.965, 0.47], [0.13, 0.13, 0.05], 0.02); P.bare(() => P.box('#d9a9c4', [0, 0.955, 0.498], [0.012, 0.09, 0.01], 0.002));
        blush(P, '#ff7fb0', 0.37, 1.12, 0.345, 0.095, 0.06, 0.75);
        P.bare(() => { for (const s of [1, -1]) plume(P, '#b3406f', [[0, 1.02, 0.52], [0.1 * s, 0.985, 0.515], [0.24 * s, 1.03, 0.47], [0.3 * s, 1.09, 0.43]], [0.008, 0.016, 0.016, 0.006], { segs: 8, sides: 6 }); });
        gaze(P, { x: 0.225, y: 1.33, z: 0.39, w: 0.14, h: 0.185, d: 0.08, yaw: 0.38, iris: '#8a3ff0', size: 0.72, lid: 0.2, lidColor: '#f58fc0', lash: INK, flick: 0.38 });
        // the hat leans on one ear and the other comes out through the lid
        place(P, [-0.1, 1.66, 0.0], [-0.12, 0, 0.16], 1, Q => {
          Q.add(shaped([[0.3, -0.03], [0.58, -0.035], [0.62, 0], [0.58, 0.035], [0.38, 0.05]], (x, y, z) => [x, y + 0.32 * x * x, z]), K);
          Q.add(shaped([[0.36, 0], [0.35, 0.2], [0.37, 0.5], [0.42, 0.66], [0.4, 0.69], [0.001, 0.69]], (x, y, z) => [x, y, z]), K);
          Q.cyl(R, [0, 0.12, 0], 0.365, 0.375, 0.16); Q.cyl(V, [0, 0.695, 0], 0.33, 0.33, 0.02); Q.add(star(0.09, 0.04), G, [0.12, 0.13, 0.36], [0, 0.32, 0]);
        });
        ear([[-0.18, 2.2, -0.02], [-0.25, 2.5, -0.02], [-0.34, 2.72, -0.04], [-0.4, 2.98, -0.06]], [0.11, 0.17, 0.16, 0.01]);
        ear([[0.36, 1.56, -0.04], [0.55, 1.82, -0.08], [0.84, 1.86, -0.1], [1.06, 1.46, -0.08]], undefined, 0.68);
        return P;
      },
    },
    {
      id: 'bruno', face: [2.3, 1.75], name: 'Bruno', tag: 'Bull, china shop owner', colors: ['#a8352b', '#e2ad66', '#2f62a8'], paint: '#b32d28', trim: '#f2c14a',
      build(pose) {
        const P = new Parts(), R = '#a8352b', D = '#3b1d1b', M = '#f0bd9a', V = '#fff0cf', G = '#ffc233', J = '#2f62a8', H = '#e2ad66', B = '#6b3d22', K = '#5a2d1a';
        booted(P, pose, { r: 0.2, color: J, shoe: B, foot: [0.2, 0.17, 0.33], hip: 0.21, shaft: [B, 0.235, H], sole: D });
        P.ball(J, [0, 0.12, 0], [0.48, 0.34, 0.4]);
        // barrel chest in an open waistcoat
        P.ball(R, [0, 0.66, -0.02], [0.68, 0.54, 0.47]);
        P.add(new T.SphereGeometry(1, 22, 14, Math.PI * 0.7, Math.PI * 1.6), B, [0, 0.66, -0.03], [0, 0, 0], [0.73, 0.56, 0.52]);
        for (const s of [1, -1]) P.ball(R, [0.64 * s, 0.82, -0.02], [0.27, 0.28, 0.28]);
        P.add(star(0.15), G, [0.4, 0.72, 0.43], [-0.05, 0.62, 0.1]);
        sleeves(P, pose, { shoulder: [0.68, 0.76, 0.02], sleeve: R, hand: H, r: 0.185, palm: 0.22, cuff: B, cuffed: 0.2, long: 0.5 });
        // the belt, and a buckle won at a rodeo
        P.add(new T.TorusGeometry(1, 0.13, 8, 30), D, [0, 0.24, 0], [Math.PI / 2, 0, 0], [0.5, 0.42, 0.75]);
        place(P, [0, 0.24, 0.49], [-0.1, 0, 0], 1, Q => {
          Q.ball(G, [0, 0, 0], [0.33, 0.25, 0.08]); Q.add(new T.TorusGeometry(1, 0.13, 8, 26), '#fff3b8', [0, 0, 0.035], [0, 0, 0], [0.27, 0.195, 0.25]);
          Q.add(star(0.14, 0.05), '#d8402f', [0, -0.005, 0.085]);
        });
        // neckerchief
        P.lathe('#fff7e6', [0, 0.9, 0.02], [[0.4, 0], [0.44, 0.07], [0.36, 0.16], [0.2, 0.2]]);
        P.add(flat([[-0.32, 0.1], [0.32, 0.1], [0, -0.3]], 0.08), '#fff7e6', [0, 0.88, 0.44], [-0.28, 0, 0]);
        for (const [x, y] of [[-0.13, 0.89], [0.13, 0.89], [0, 0.76]]) P.ball(J, [x, y, 0.505 + (0.89 - y) * 0.2], [0.04, 0.04, 0.02]);
        // head: broad muzzle, ring, one side of a grin
        P.ball(R, [0, 1.36, 0.06], [0.5, 0.46, 0.46]);
        P.ball(M, [0, 1.16, 0.38], [0.41, 0.27, 0.3]);
        for (const s of [1, -1]) {
          P.ball(D, [0.14 * s, 1.26, 0.645], [0.055, 0.042, 0.04], [0, 0, 0.5 * s]);
          place(P, [0.46 * s, 1.32, 0.02], [0, 0, -0.42 * s], 1, E => { E.ball(R, [0.2 * s, 0, 0], [0.27, 0.12, 0.1]); E.ball(M, [0.22 * s, -0.01, 0.06], [0.18, 0.07, 0.06]); });
          plume(P, V, [[0.34 * s, 1.52, -0.02], [0.72 * s, 1.5, -0.02], [1.06 * s, 1.62, 0.04], [1.17 * s, 1.92, 0.12], [1.08 * s, 2.2, 0.18]], [0.17, 0.16, 0.135, 0.085, 0.01], { segs: 16, to: 0.8, capped: false });
          plume(P, B, [[0.34 * s, 1.52, -0.02], [0.72 * s, 1.5, -0.02], [1.06 * s, 1.62, 0.04], [1.17 * s, 1.92, 0.12], [1.08 * s, 2.2, 0.18]], [0.17, 0.16, 0.135, 0.09, 0.01], { segs: 6, from: 0.79 });
          P.tube(D, [[0.29 * s, 1.6, 0.43], [0.18 * s, 1.55, 0.51], [0.08 * s, 1.49, 0.54]], 0.05, 0.04);
        }
        P.ring(G, [0, 1.235, 0.69], 0.125, 0.034, [0.12, 0, Math.PI], Math.PI);
        P.tube(D, [[-0.2, 1.0, 0.585], [0.02, 0.965, 0.625], [0.22, 1.03, 0.58], [0.29, 1.1, 0.53]], 0.022, 0.018);
        gaze(P, { x: 0.18, y: 1.42, z: 0.45, w: 0.115, h: 0.135, d: 0.07, yaw: 0.25, roll: -0.22, size: 0.66, lid: 0.16, lidColor: '#8c2822' });
        // ten-gallon hat, brim curled up at the sides
        place(P, [0, 1.66, 0.02], [-0.13, 0, 0.05], 1, Q => {
          const curl = (x, y, z) => { const r = Math.hypot(x, z), o = Math.max(0, r - 0.4); return [x * (1 - o * 0.1), y + 1.35 * o * (x / (r || 1)) ** 2 * o - 0.3 * o * (z / (r || 1)) ** 2, z * (1 + 0.1 * o)]; };
          Q.add(shaped([[0.3, -0.02], [0.6, -0.03], [0.84, -0.03], [0.88, 0], [0.84, 0.035], [0.6, 0.04], [0.4, 0.06]], curl, 32), H);
          const crease = (x, y, z) => { const t = Math.max(0, (y - 0.3) / 0.34); return [x * (1 - 0.3 * t * (z > 0 ? z / 0.35 : 0)), y - 0.17 * t * Math.exp(-((x / 0.13) ** 2)) + 0.05 * t * (z > 0 ? 1 : 0), z]; };
          Q.add(shaped([[0.44, 0], [0.43, 0.16], [0.385, 0.4], [0.34, 0.58], [0.26, 0.64], [0.16, 0.64], [0.08, 0.64], [0.001, 0.64]], crease), H);
          Q.cyl(K, [0, 0.12, 0], 0.437, 0.452, 0.13); Q.ball(G, [0, 0.12, 0.45], [0.075, 0.06, 0.03]);
        });
        return P;
      },
    },
    {
      id: 'cassi', face: [2.15, 1.75], name: 'Cassi', tag: 'Gorgon, keeps her shades on for you', colors: ['#17a67e', '#fffaf0', '#ff5a4d'], paint: '#0f8f74', trim: '#ffd24a',
      build(pose) {
        const P = new Parts(), S = '#d99a6c', J = '#17b083', L = '#b8f07a', W = '#fffaf0', G = '#ffc933', C = '#ff5a4d', D = '#0c6b55';
        legs(P, pose, { r: 0.1, color: S, shoe: G, foot: [0.14, 0.1, 0.29], hip: 0.15 });
        pose.feet.forEach((f, i) => { const a = [0.15 * (i ? -1 : 1), 0.05, 0.02]; for (const t of [0.62, 0.78]) band(P, G, between(a, f, t), f, 0.105, 0.025); });
        // pleated dress, gold at the waist, one shoulder bare
        const pleat = (x, y, z) => { const a = Math.atan2(x, z), t = Math.max(0, 0.4 - y) / 0.4, k = 1 + 0.06 * t * Math.cos(a * 11); return [x * k, y, z * k * 0.94]; };
        P.add(shaped([[0.4, -0.1], [0.55, -0.1], [0.5, 0.06], [0.3, 0.42], [0.3, 0.55], [0.33, 0.74], [0.24, 0.88], [0.01, 0.92]], pleat, 44), W);
        P.add(shaped([[0.545, -0.1], [0.565, -0.09], [0.545, -0.02], [0.52, -0.02]], pleat, 44), G);
        P.ring(G, [0, 0.43, 0], 0.295, 0.05, [Math.PI / 2, 0, 0]); P.ball(C, [0, 0.43, 0.32], [0.075, 0.075, 0.05]);
        P.tube(D, [[-0.26, 0.42, 0.18], [0, 0.66, 0.33], [0.26, 0.86, 0.12], [0.2, 0.86, -0.16], [-0.1, 0.62, -0.32]], 0.07, 0.06);
        P.ball(G, [0.27, 0.86, 0.14], 0.085);
        pose.hands.forEach((h, i) => { const s = i ? -1 : 1, a = [0.31 * s, 0.76, 0.0], m = mid(a, h, 0.14 * s, -0.08, -0.04); P.tube(S, [a, m, h], 0.095, 0.08); band(P, G, between(m, h, 0.55), h, 0.085, 0.035); band(P, G, between(a, m, 0.55), m, 0.098, 0.025); P.ball(S, h, 0.14); P.ball(S, [h[0] - 0.09 * s, h[1] + 0.09, h[2] + 0.04], 0.06); });
        P.tube(S, [[0, 0.8, 0], [0, 1.0, 0]], 0.13);
        P.ball(S, [0, 1.24, 0.02], [0.45, 0.43, 0.42]); P.ball(S, [0, 1.02, 0.11], [0.3, 0.19, 0.26]);
        // cat-eye shades, for everyone else's safety
        for (const s of [1, -1]) place(P, [0.2 * s, 1.25, 0.4], [-0.06, 0.32 * s, 0.14 * s], 1, E => {
          const lens = [[-0.17, 0.09], [0.2, 0.17], [0.19, 0.02], [0.1, -0.12], [-0.08, -0.13], [-0.17, -0.03]].map(([x, y]) => [x * s, y]); if (s < 0) lens.reverse(); const cut = (a, b) => smooth(lens.map(([x, y]) => [x * a, y * b]));
          E.add(flat(cut(1.22, 1.24), 0.07), C); E.bare(() => { E.add(flat(cut(0.93, 0.88), 0.05), '#2a1230', [0, 0, 0.022]); E.box('#ffb8c8', [-0.05, 0.03, 0.05], [0.035, 0.13, 0.01], 0.004, [0, 0, -0.6]); });
        });
        P.box(C, [0, 1.27, 0.455], [0.12, 0.045, 0.05], 0.02);
        for (const s of [1, -1]) P.tube(C, [[0.4 * s, 1.35, 0.3], [0.47 * s, 1.32, 0.05]], 0.025);
        P.bare(() => { P.ball('#b8714a', [0, 1.12, 0.445], [0.035, 0.025, 0.03]); plume(P, '#c02a46', [[-0.12, 0.985, 0.37], [0, 0.955, 0.4], [0.13, 1.0, 0.365]], [0.012, 0.042, 0.012], { segs: 8, sides: 7 }); });
        for (const s of [1, -1]) { P.ring(G, [0.45 * s, 1.0, 0.06], 0.085, 0.024, [0, 0.5 * s, 0]); }
        // the hair, which has opinions
        P.ball(J, [0, 1.42, -0.09], [0.49, 0.37, 0.42]); P.ball(J, [0, 1.16, -0.24], [0.43, 0.4, 0.26]);
        P.tube(G, [[-0.44, 1.46, 0.16], [-0.25, 1.62, 0.33], [0, 1.69, 0.38], [0.25, 1.62, 0.33], [0.44, 1.46, 0.16]], 0.042);
        const snake = (points, turn, mood) => {
          plume(P, J, points, [0.12, 0.115, 0.1, 0.085], { segs: 10, sides: 7 }); const h = points[points.length - 1];
          place(P, h, [0.12, turn, 0], 1, Q => {
            Q.ball(J, [0, 0.02, 0.06], [0.145, 0.11, 0.175]); Q.ball(L, [0, -0.03, 0.09], [0.115, 0.06, 0.14]);
            for (const s of [1, -1]) { Q.ball('#fff7c9', [0.085 * s, 0.09, 0.1], 0.052); Q.bare(() => Q.ball(INK, [0.092 * s, 0.09, 0.14], [0.016, 0.035, 0.02])); }
            if (mood) { Q.tube(C, [[0, -0.01, 0.2], [0, -0.03, 0.33]], 0.014); for (const s of [1, -1]) Q.tube(C, [[0, -0.03, 0.33], [0.035 * s, -0.045, 0.39]], 0.012); }
          });
        };
        snake([[0.05, 1.7, -0.05], [0.0, 1.95, -0.08], [0.12, 2.15, -0.04], [0.08, 2.38, 0.06]], 0.1, 1);
        snake([[0.28, 1.62, -0.05], [0.5, 1.82, -0.1], [0.46, 2.05, -0.06], [0.62, 2.2, 0.04]], 0.6);
        snake([[-0.26, 1.64, -0.05], [-0.42, 1.88, -0.1], [-0.36, 2.08, -0.08], [-0.52, 2.24, 0.02]], -0.7, 1);
        snake([[0.42, 1.4, -0.1], [0.7, 1.46, -0.14], [0.84, 1.62, -0.1], [0.94, 1.78, 0.02]], 0.9, 1);
        snake([[-0.42, 1.4, -0.1], [-0.68, 1.5, -0.14], [-0.8, 1.7, -0.1], [-0.98, 1.72, 0.02]], -0.9);
        snake([[0.4, 1.14, -0.12], [0.6, 0.98, -0.16], [0.7, 1.1, -0.1], [0.8, 1.22, 0.06]], 0.7);
        snake([[-0.4, 1.14, -0.12], [-0.58, 0.96, -0.16], [-0.72, 1.04, -0.1], [-0.8, 1.2, 0.06]], -0.5, 1);
        return P;
      },
    },
    {
      id: 'byte', face: [2.2, 1.7], name: 'Byte', tag: 'T. rex, arms sold separately', colors: ['#2f9df0', '#fff0b0', '#c9591c'], paint: '#2b8fe0', trim: '#d9641f',
      build(pose) {
        const P = new Parts(), B = '#2f9df0', D = '#1c6fc0', Y = '#fff0b0', O = '#cf5f1f', U = '#8f3a14', S = '#b9c4cf', K = '#253043', R = '#ff2d2d';
        // sturdy legs with three toes each
        pose.feet.forEach((f, i) => { const s = i ? -1 : 1, a = [0.24 * s, 0.08, 0], drop = Math.abs(f[1]) > 0.55; plume(P, B, [a, mid(a, f, 0.1 * s, drop ? 0.04 : 0.18, drop ? 0.1 : 0), f], [0.29, 0.22, 0.15], { segs: 8 }); P.ball(B, [f[0], f[1], f[2] + 0.08], [0.21, 0.13, 0.26]); for (const k of [-0.13, 0, 0.13]) P.ball(Y, [f[0] + k, f[1] - 0.05, f[2] + 0.3 - Math.abs(k) * 0.4], [0.055, 0.06, 0.09]); });
        P.ball(B, [0, 0.4, -0.02], [0.52, 0.58, 0.48]); P.ball(Y, [0, 0.36, 0.13], [0.4, 0.5, 0.39]);
        P.bare(() => { for (const y of [0.14, 0.3, 0.46, 0.62]) { const q = Math.sqrt(1 - ((y - 0.36) / 0.5) ** 2); P.tube('#f0cf6e', [-0.7, -0.35, 0, 0.35, 0.7].map(a => [Math.sin(a) * 0.4 * q, y - 0.03 * Math.cos(a * 2), 0.13 + Math.cos(a) * 0.39 * q]), 0.014); } });
        plume(P, B, [[0, 0.22, -0.3], [0.1, 0.06, -0.72], [0.4, 0.1, -1.04], [0.66, 0.36, -1.12]], [0.34, 0.24, 0.13, 0.01], { segs: 14 });
        // the upgrade: a full pair of cyborg arms, second-hand and a little rusty
        pose.hands.forEach((h, i) => {
          const s = i ? -1 : 1, a = [0.56 * s, 0.76, 0.04], m = mid(a, h, 0.33 * s, -0.07, -0.1), w = between(m, h, 0.74), up = p => [p[0], p[1] + 0.12, p[2] + 0.02];
          P.cyl(K, [0.46 * s, 0.76, 0.04], 0.2, 0.2, 0.14, [0, 0, Math.PI / 2], 14); P.ball(O, a, [0.21, 0.215, 0.215]); band(P, S, [0.6 * s, 0.76, 0.04], [s, 0.76, 0.04], 0.2, 0.035);
          P.bare(() => { for (const [y, z] of [[0.09, 0.14], [0.13, -0.08], [-0.06, 0.2]]) P.ball(U, [a[0] + 0.12 * s, a[1] + y, a[2] + z], [0.05, 0.045, 0.045]); });
          P.tube(S, [a, m], 0.085); P.tube(K, [up(a), up(m)], 0.035);
          P.cyl(K, m, 0.135, 0.135, 0.27, [0, 0, Math.PI / 2], 12); for (const k of [1, -1]) P.cyl('#ffd23f', [m[0] + 0.14 * k, m[1], m[2]], 0.07, 0.07, 0.03, [0, 0, Math.PI / 2], 6);
          plume(P, O, [between(m, w, 0.3), between(m, w, 0.62), w], [0.13, 0.18, 0.15], { segs: 6, sides: 8 }); P.tube(S, [m, w], 0.085); band(P, S, between(m, w, 0.98), h, 0.15, 0.04); P.tube(K, [w, h], 0.09);
          P.bare(() => { const t = between(m, w, 0.55); P.ball(U, [t[0] + 0.13 * s, t[1] + 0.09, t[2]], [0.075, 0.06, 0.07]); P.ball(U, [t[0] + 0.06 * s, t[1] + 0.15, t[2] + 0.06], 0.04); });
          // three steel fingers and a thumb, closed round whatever there is to hold
          P.ball(K, h, [0.13, 0.12, 0.13]);
          for (const k of [-0.09, 0, 0.09]) P.tube(O, [[h[0] + k, h[1] + 0.09, h[2] - 0.02], [h[0] + k * 1.15, h[1] + 0.09, h[2] + 0.15], [h[0] + k, h[1] - 0.05, h[2] + 0.19]], 0.05, 0.036, 5);
          P.bare(() => { for (const k of [-0.09, 0, 0.09]) P.ball(S, [h[0] + k * 1.1, h[1] + 0.125, h[2] + 0.1], 0.03); });
          P.tube(O, [[h[0] - 0.12 * s, h[1] + 0.02, h[2]], [h[0] - 0.17 * s, h[1] + 0.12, h[2] + 0.08]], 0.05, 0.04);
        });
        // enormous head, small thoughts
        P.ball(B, [0, 1.42, -0.1], [0.5, 0.5, 0.5]); P.box(B, [0, 1.4, 0.38], [0.76, 0.46, 0.76], 0.22);
        P.box('#7a1638', [0, 1.16, 0.32], [0.66, 0.14, 0.72], 0.06); P.box(Y, [0, 1.05, 0.28], [0.7, 0.2, 0.74], 0.1);
        P.bare(() => P.ball('#ff7a90', [0, 1.17, 0.5], [0.2, 0.05, 0.2]));
        for (const s of [1, -1]) {
          for (const z of [0.2, 0.36, 0.52, 0.67]) P.cone('#ffffff', [0.33 * s, 1.15, z], 0.052, 0.14, [Math.PI, 0, 0], 7);
          P.cone('#ffffff', [0.17 * s, 1.15, 0.72], 0.055, 0.15, [Math.PI, 0, 0], 7);
          P.bare(() => P.ball(K, [0.15 * s, 1.52, 0.745], [0.045, 0.035, 0.03], [0, 0, 0.4 * s]));
          P.ball(B, [0.26 * s, 1.72, 0.12], [0.19, 0.18, 0.2]);
        }
        gaze(P, { x: 0.265, y: 1.76, z: 0.26, w: 0.14, h: 0.155, d: 0.08, yaw: 0.35, pitch: -0.1, iris: '#ff8a1f', size: 0.66, slit: 0.7, at: [0, 0.02], lid: 0.14, lidColor: D, only: -1 });
        P.tube(D, [[-0.13, 1.95, 0.27], [-0.27, 1.985, 0.27], [-0.41, 1.92, 0.2]], 0.045, 0.035);
        // rangefinder bolted over the other eye: red lens, cross-hairs, a small laser on top and a strap round to the aerial
        place(P, [0.28, 1.76, 0.24], [-0.04, 0.2, 0], 1, Q => {
          const ALONG = [Math.PI / 2, 0, 0];
          Q.cyl(O, [0, 0, 0.02], 0.215, 0.235, 0.16, ALONG, 16); Q.cyl(K, [0, 0, 0.17], 0.155, 0.175, 0.2, ALONG, 16); Q.cyl(S, [0, 0, 0.29], 0.185, 0.17, 0.09, ALONG, 16);
          Q.bare(() => {
            Q.ball('#5c0d16', [0, 0, 0.315], [0.15, 0.15, 0.04]); Q.ball(R, [0, 0, 0.33], [0.12, 0.12, 0.05]); Q.ball('#ffb3a0', [-0.04, 0.05, 0.37], [0.03, 0.03, 0.015]);
            for (const [w, h] of [[0.29, 0.018], [0.018, 0.29]]) Q.box('#3a0610', [0, 0, 0.382], [w, h, 0.008], 0);
            for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; Q.ball('#ffd23f', [Math.sin(a) * 0.195, Math.cos(a) * 0.195, 0.1], 0.03); }
          });
          Q.box(O, [0.04, 0.235, 0.1], [0.14, 0.11, 0.3], 0.03); Q.cyl(K, [0.04, 0.24, 0.27], 0.04, 0.04, 0.06, ALONG, 10); Q.bare(() => Q.ball('#7dff8a', [0.04, 0.24, 0.3], 0.03));
        });
        P.tube(K, [[0.46, 1.74, 0.2], [0.51, 1.68, -0.02], [0.48, 1.62, -0.24]], 0.05); P.cyl(O, [0.49, 1.6, -0.18], 0.13, 0.15, 0.12, [0, 0, -Math.PI / 2], 12);
        P.tube(S, [[0.52, 1.66, -0.2], [0.58, 2.16, -0.3]], 0.022); P.ball(R, [0.58, 2.18, -0.305], 0.05);
        // a row of plates from brow to tail
        for (const [y, z, r, a] of [[2.0, -0.06, 0.24, -0.15], [1.86, -0.44, 0.27, -0.75], [1.5, -0.65, 0.28, -1.35], [0.98, -0.5, 0.24, -1.6], [0.66, -0.56, 0.27, -1.35], [0.36, -0.7, 0.2, -0.8]]) P.add(new T.ConeGeometry(1, 1, 8), O, [0, y, z], [a, 0, 0], [0.07, r * 1.7, r * 0.95]);
        P.bare(() => { for (const s of [1, -1]) for (const [x, y, z, w] of [[0.475, 1.55, -0.22, 0.09], [0.49, 1.35, -0.12, 0.07], [0.44, 1.32, -0.33, 0.06]]) P.ball(D, [x * s, y, z], [0.03, w, w], [0, 0.3 * s, 0]); });
        return P;
      },
    },
    {
      id: 'fizzwick', face: [2.2, 1.6], name: 'Fizzwick', tag: 'Wizard, licence pending', colors: ['#2a3fc4', '#ffc928', '#f3f6fc'], paint: '#22319b', trim: '#ffc928',
      build(pose) {
        const P = new Parts(), I = '#2a3fc4', N = '#1c2a86', G = '#ffc928', B = '#f3f6fc', W = '#d3dcee', S = '#f6b890', K = '#ec8a6b';
        booted(P, pose, { r: 0.14, color: N, shoe: G, foot: [0.17, 0.14, 0.3], hip: 0.17 });
        for (const f of pose.feet) plume(P, G, [[f[0], f[1], f[2] + 0.28], [f[0], f[1] + 0.02, f[2] + 0.45], [f[0], f[1] + 0.17, f[2] + 0.5], [f[0], f[1] + 0.22, f[2] + 0.4]], [0.11, 0.08, 0.05, 0.03], { segs: 8, sides: 7 });      // toes that curl
        // robe with folds at the hem, sash, and a moon and stars for whoever is behind
        const fold = (x, y, z) => { const a = Math.atan2(x, z), t = Math.max(0, 0.35 - y) / 0.35, k = 1 + 0.07 * t * Math.cos(a * 7); return [x * k, y, z * k]; };
        P.add(shaped([[0.3, -0.03], [0.62, -0.02], [0.64, 0.03], [0.56, 0.2], [0.44, 0.45], [0.38, 0.72], [0.27, 0.95], [0.01, 1.0]], fold, 36), I, [0, -0.14, 0]);
        P.add(shaped([[0.6, 0], [0.66, 0.0], [0.655, 0.07], [0.6, 0.08]], (x, y, z) => fold(x, y - 0.02, z), 36), G, [0, -0.14, 0]);
        P.add(new T.TorusGeometry(0.42, 0.055, 8, 26), G, [0, 0.33, 0], [Math.PI / 2, 0, 0]);
        P.tube(G, [[0.3, 0.33, 0.3], [0.36, 0.16, 0.42], [0.34, 0.0, 0.52]], 0.045, 0.05);
        P.add(star(0.17, 0.05), G, [0.1, 0.62, -0.39], [0.14, Math.PI - 0.12, 0.2]); P.add(star(0.09, 0.05), G, [-0.17, 0.4, -0.44], [0.18, Math.PI + 0.35, 0]);
        // wide sleeves, lined with gold
        pose.hands.forEach((h, i) => {
          const s = i ? -1 : 1, a = [0.3 * s, 0.68, 0.02], m = mid(a, h, 0.16 * s, -0.1, -0.02), w = between(m, h, 0.66);
          plume(P, I, [a, m, w], [0.13, 0.17, 0.22], { segs: 9, capped: false }); band(P, G, w, h, 0.215, 0.055); P.ball(N, between(m, h, 0.68), 0.19);
          P.ball(S, h, [0.16, 0.15, 0.16]); P.ball(S, [h[0] - 0.1 * s, h[1] + 0.1, h[2] + 0.04], 0.07);
        });
        // face
        P.ball(S, [0, 1.17, 0], [0.45, 0.42, 0.41]);
        for (const s of [1, -1]) { P.ball(S, [0.46 * s, 1.16, -0.02], [0.1, 0.14, 0.08], [0, 0, -0.3 * s]); }
        blush(P, K, 0.29, 1.12, 0.32, 0.1, 0.07);
        gaze(P, { x: 0.165, y: 1.27, z: 0.36, w: 0.125, h: 0.145, d: 0.07, yaw: 0.2, iris: '#39a7ff', size: 0.68, at: [0, 0.02] });
        // beard in locks, whiskers, and brows with a mind of their own
        P.ball(B, [0, 0.93, 0.18], [0.41, 0.27, 0.29]);
        for (const s of [1, -1]) {
          plume(P, B, [[0.4 * s, 1.24, 0.04], [0.44 * s, 1.0, 0.13], [0.33 * s, 0.74, 0.3], [0.2 * s, 0.5, 0.42]], [0.07, 0.13, 0.14, 0.015], { segs: 12, sides: 8 });
          plume(P, W, [[0.2 * s, 0.92, 0.35], [0.2 * s, 0.66, 0.45], [0.08 * s, 0.36, 0.52]], [0.13, 0.13, 0.012], { segs: 10, sides: 8 });
          plume(P, B, [[0.02 * s, 1.07, 0.5], [0.2 * s, 1.04, 0.5], [0.38 * s, 1.0, 0.42], [0.48 * s, 1.11, 0.36]], [0.09, 0.1, 0.065, 0.012], { segs: 12, sides: 8 });
          plume(P, B, [[0.07 * s, 1.455 + 0.015 * s, 0.45], [0.19 * s, 1.485 + 0.02 * s, 0.44], [0.36 * s, 1.44 + 0.03 * s, 0.35], [0.5 * s, 1.36 + 0.03 * s, 0.27]], [0.05, 0.075, 0.055, 0.01], { segs: 10, sides: 8 });
        }
        plume(P, B, [[0, 0.95, 0.4], [0, 0.66, 0.5], [0.03, 0.36, 0.56], [-0.05, 0.14, 0.54]], [0.17, 0.18, 0.12, 0.012], { segs: 12 });
        P.ball(K, [0, 1.17, 0.47], [0.125, 0.115, 0.13]);
        // hat: a brim that has been sat on, a crumpled crown and a tip with a bell
        place(P, [0, 1.48, -0.05], [-0.33, 0, 0.05], 1, Q => {
          const wave = (x, y, z) => { const r = Math.hypot(x, z), a = Math.atan2(x, z), o = Math.max(0, r - 0.5); return [x, y + o * (0.26 * Math.cos(a * 2 + 2.6) - 0.1 * Math.cos(a * 3)) - o * 0.05, z]; };
          Q.add(shaped([[0.3, -0.03], [0.7, -0.03], [0.96, -0.02], [1.0, 0.015], [0.96, 0.05], [0.7, 0.06], [0.45, 0.09]], wave, 36), I);
          Q.add(shaped([[0.7, -0.045], [0.94, -0.035]], wave, 36), N);
          plume(Q, I, [[0, 0.02, 0], [0.02, 0.38, -0.02], [0.07, 0.72, -0.05], [0.0, 1.02, -0.09], [-0.24, 1.2, -0.12], [-0.52, 1.12, -0.12], [-0.6, 0.94, -0.1]], [0.5, 0.42, 0.33, 0.25, 0.17, 0.1, 0.05], { segs: 24, sides: 16, capped: false });
          Q.add(shaped([[0.49, 0.06], [0.545, 0.06], [0.515, 0.23], [0.45, 0.24]], (x, y, z) => [x, y, z]), G);
          Q.ball(G, [-0.62, 0.84, -0.1], 0.115); Q.ball(N, [-0.62, 0.78, -0.02], [0.03, 0.05, 0.04]);
          Q.add(star(0.19, 0.06), G, [0.13, 0.5, 0.38], [-0.24, 0.28, -0.12]); Q.add(star(0.1, 0.06), G, [-0.17, 0.33, 0.415], [-0.24, -0.4, 0.2]);
          Q.add(star(0.17, 0.06), G, [-0.05, 0.52, -0.42], [0.2, Math.PI, 0.15]); 
        });
        return P;
      },
    },
    {
      id: 'ember', face: [2.25, 1.6], name: 'Ember', tag: 'Fox with a getaway tail', colors: ['#ff6a13', '#fff3e0', '#1f9d5b'], paint: '#ff6a13', trim: '#1f9d5b',
      build(pose) {
        const P = new Parts(), O = '#ff6a13', C = '#fff3e0', K = '#4a2413', G = '#1f9d5b', D = '#136b41', R = '#e5322d', L = '#8a5230';
        legs(P, pose, { r: 0.125, color: O, shoe: K, foot: [0.17, 0.13, 0.28] });
        pose.feet.forEach((f, i) => { const a = [0.2 * (i ? -1 : 1), 0.05, 0.02]; P.tube(K, [between(a, f, 0.72), f], 0.145, 0.13); });
        P.ball(O, [0, 0.34, 0], [0.39, 0.48, 0.35]);
        P.ball(C, [0, 0.38, 0.16], [0.26, 0.36, 0.23]);
        // belt with a pouch for whatever was just borrowed
        P.add(new T.TorusGeometry(1, 0.13, 8, 26), L, [0, 0.17, 0], [Math.PI / 2, 0, 0], [0.385, 0.35, 0.5]); P.box('#ffc233', [0, 0.17, 0.375], [0.16, 0.14, 0.05], 0.03); P.box(L, [0, 0.17, 0.4], [0.08, 0.06, 0.03], 0.01);
        P.ball(L, [0.34, 0.08, 0.2], [0.13, 0.15, 0.11]); P.ball('#ffc233', [0.36, 0.13, 0.3], 0.035);
        pose.hands.forEach((h, i) => { const s = i ? -1 : 1, a = [0.32 * s, 0.62, 0.02], m = mid(a, h, 0.14 * s, -0.1, -0.04); P.tube(O, [a, m, h], 0.11, 0.1); P.tube(K, [between(m, h, 0.5), h], 0.115, 0.125); P.ball(K, h, 0.16); P.ball(K, [h[0] - 0.1 * s, h[1] + 0.1, h[2] + 0.04], 0.07); });
        // brush of a tail, sweeping out to one side
        const tail = [[0, 0.1, -0.28], [-0.42, 0.02, -0.56], [-0.88, 0.26, -0.68], [-1.06, 0.78, -0.72], [-0.92, 1.3, -0.74], [-1.02, 1.74, -0.76]], thick = [0.1, 0.16, 0.3, 0.37, 0.3, 0.01];
        plume(P, O, tail, thick, { segs: 18, sides: 12, to: 0.72 }); plume(P, C, tail, thick.map(r => r * 1.1), { segs: 9, sides: 12, from: 0.7 });
        // scarf: two loose turns round the neck, knotted at one side, both ends hanging
        place(P, [0, 0.8, 0.01], [0.1, 0, 0.05], [1, 1, 0.95], Q => { Q.ring(G, [0, 0.0, 0], 0.32, 0.125, [Math.PI / 2, 0, 0]); Q.ring('#27b56b', [0, 0.11, 0], 0.27, 0.11, [Math.PI / 2 + 0.16, 0.1, 0]); });
        P.ball(G, [0.24, 0.76, 0.34], [0.13, 0.12, 0.11]);
        const end = ([a, b, c], turn) => {
          const strip = (p, q, w, color, round) => { const d = new T.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, -1, 0), d.clone().normalize()).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), turn))); P.box(color, mid(p, q), [w, d.length() + 0.05, round ? 0.085 : 0.095], round, [e.x, e.y, e.z]); };
          strip(a, b, 0.2, G, 0.035); strip(b, c, 0.225, G, 0.035);
          for (const t of [0.12, 0.62]) strip(between(b, c, t), between(b, c, t + 0.06), 0.236, C, 0);
        };
        end([[0.24, 0.74, 0.4], [0.29, 0.46, 0.44], [0.3, 0.16, 0.47]], 0.35);
        end([[0.16, 0.74, 0.4], [0.1, 0.54, 0.46], [0.04, 0.34, 0.47]], 0.05);
        // head: pointed cheeks, slim muzzle, a smile that has already got away with it
        P.ball(O, [0, 1.26, 0], [0.5, 0.42, 0.44]);
        for (const s of [1, -1]) {
          plume(P, C, [[0.2 * s, 1.09, 0.2], [0.42 * s, 1.08, 0.16], [0.6 * s, 1.0, 0.06], [0.74 * s, 1.06, -0.02]], [0.16, 0.18, 0.1, 0.01], { segs: 10 });
          plume(P, C, [[0.3 * s, 1.02, 0.16], [0.46 * s, 0.96, 0.14], [0.6 * s, 0.88, 0.08]], [0.13, 0.11, 0.01], { segs: 8, sides: 8 });
          place(P, [0.4 * s, 1.56, -0.04], [-0.05, 0.12 * s, -0.42 * s], [1, 1, 0.5], E => { plume(E, O, [[0, -0.1, 0], [0, 0.2, 0], [0.02 * s, 0.45, 0], [0.05 * s, 0.68, 0]], [0.24, 0.245, 0.15, 0.012], { segs: 10, sides: 12 }); plume(E, K, [[0.012 * s, 0.42, 0], [0.03 * s, 0.56, 0], [0.052 * s, 0.7, 0]], [0.17, 0.108, 0.012], { segs: 6, sides: 12 }); plume(E, C, [[0, 0.0, 0.16], [0, 0.18, 0.2], [0.02 * s, 0.38, 0.12]], [0.14, 0.14, 0.02], { segs: 8, sides: 8 }); });
        }
        P.ball(C, [0, 1.09, 0.32], [0.3, 0.19, 0.24]);
        plume(P, O, [[0, 1.3, 0.3], [0, 1.23, 0.5], [0, 1.18, 0.68], [0, 1.18, 0.8]], [0.2, 0.16, 0.11, 0.06], { segs: 10 });
        plume(P, C, [[0, 1.08, 0.36], [0, 1.08, 0.58], [0, 1.09, 0.74]], [0.19, 0.13, 0.06], { segs: 8 });
        P.ball(K, [0, 1.18, 0.85], [0.105, 0.085, 0.09]); P.bare(() => P.ball('#ffffff', [0.03, 1.225, 0.925], 0.02));
        plume(P, K, [[-0.13, 1.045, 0.615], [0.0, 0.985, 0.66], [0.15, 1.03, 0.6], [0.27, 1.13, 0.46]], [0.01, 0.018, 0.018, 0.01], { segs: 10, sides: 6 });
        gaze(P, { x: 0.215, y: 1.34, z: 0.37, w: 0.135, h: 0.155, d: 0.075, yaw: 0.35, roll: 0.16, iris: '#36b04a', size: 0.7, lid: 0.22, lidColor: '#e2560a', lash: K, flick: 0 });
        // archer's hat: long beak at the front, brim turned up behind, one red feather
        place(P, [0, 1.6, 0.02], [0.02, 0, 0.1], 1, Q => {
          const beak = (x, y, z) => { const r = Math.hypot(x, z) || 1, f = z / r, o = Math.max(0, r - 0.34) / 0.2, front = Math.max(0, f); return [x * (1 - 0.5 * front * o), y + (f < 0.35 ? (0.35 - f) * 0.24 * o : -0.05 * o * front), z * (1 + 0.95 * front ** 3 * o)]; };
          Q.add(shaped([[0.26, -0.03], [0.42, -0.04], [0.54, -0.02], [0.555, 0.01], [0.53, 0.035], [0.4, 0.04]], beak, 32), D);
          const lean = (x, y, z) => { const t = y / 0.5; return [x * (1 - 0.35 * t * t), y - 0.1 * t * (z / 0.4) * -1, z * (1 + 0.1 * t) - 0.12 * t * t]; };
          Q.add(shaped([[0.43, 0], [0.41, 0.14], [0.35, 0.3], [0.24, 0.42], [0.12, 0.475], [0.001, 0.49]], lean, 26), G);
          Q.add(new T.TorusGeometry(1, 0.1, 8, 26), L, [0, 0.07, 0], [Math.PI / 2, 0, 0], [0.42, 0.42, 0.45]);
          place(Q, [-0.4, 0.1, 0.16], [-0.3, 0.5, 0.16], [0.45, 1, 1], F => { plume(F, R, [[0, 0, 0], [0, 0.3, 0.06], [0, 0.68, 0.02], [0, 1.02, -0.2], [0, 1.2, -0.44]], [0.03, 0.14, 0.17, 0.13, 0.01], { segs: 14, sides: 8 }); F.bare(() => plume(F, '#ffb3a0', [[-0.12, 0.02, 0.0], [-0.165, 0.3, 0.05], [-0.18, 0.68, 0.0], [-0.12, 1.0, -0.2]], [0.025, 0.03, 0.03, 0.01], { segs: 10, sides: 6 })); });
        });
        return P;
      },
    },
    {
      id: 'historia', face: [2.2, 1.45], name: 'Historia', tag: 'Queen bee, expects you to move', colors: ['#ffb300', '#3a1d14', '#c2185b'], paint: '#a85f08', trim: '#ffd54a',
      build(pose) {
        const P = new Parts(), H = '#ffb300', K = '#3a1d14', R = '#c2185b', W = '#fff6e0', G = '#ffd54a', A = '#cdefff';
        legs(P, pose, { r: 0.1, color: K, shoe: R, foot: [0.16, 0.13, 0.28] });
        // striped abdomen, swelling out behind the seat and ending in the sting
        P.ball(H, [0, 0.28, -0.06], [0.45, 0.46, 0.44]);
        for (const [y, r] of [[0.08, 0.4], [0.36, 0.445]]) P.ring(K, [0, y, -0.06], r, 0.07, [Math.PI / 2, 0, 0]);
        P.ball(H, [0, 0.2, -0.5], [0.34, 0.34, 0.34]); P.ring(K, [0, 0.2, -0.56], 0.31, 0.06);
        P.cone(K, [0, 0.16, -0.94], 0.1, 0.36, [-Math.PI / 2, 0, 0]);
        // royal mantle with an ermine ruff
        P.lathe(R, [0, 0.4, -0.05], [[0.52, 0], [0.5, 0.1], [0.38, 0.32], [0.24, 0.46], [0.02, 0.5]]);
        for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; P.ball(W, [Math.sin(a) * 0.3, 0.81, Math.cos(a) * 0.28 - 0.02], 0.15); if (i % 2) P.ball(K, [Math.sin(a) * 0.41, 0.85, Math.cos(a) * 0.39 - 0.02], 0.035); }
        P.ball(G, [0, 0.72, 0.4], 0.1); P.ball('#38d6c4', [0, 0.72, 0.48], 0.055);
        arms(P, pose, { shoulder: [0.36, 0.62, 0.02], sleeve: K, hand: W, r: 0.09, palm: 0.16 });
        // wings sit just ahead of whatever is carried beside the shoulders, so a shield or cannon still shows from behind
        for (const s of [1, -1]) {
          P.ball(A, [0.56 * s, 1.24, -0.32], [0.24, 0.7, 0.045], [-0.1, -0.08 * s, -0.75 * s]);
          P.ball('#f3fcff', [0.6 * s, 1.28, -0.32], [0.13, 0.5, 0.06], [-0.1, -0.08 * s, -0.75 * s]);
          P.ball(A, [0.5 * s, 0.78, -0.34], [0.17, 0.42, 0.04], [-0.1, -0.08 * s, -1.5 * s]);
        }
        P.ball(H, [0, 1.3, 0], [0.55, 0.5, 0.5]);
        P.ball('#ffe08a', [0, 1.16, 0.2], [0.42, 0.3, 0.33]);
        eyes(P, 1.34, 0.43, 0.22, 0.18);
        for (const s of [1, -1]) {
          P.add(new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), R, [0.22 * s, 1.41, 0.43], [0.15, 0.25 * s, -0.12 * s], [0.17, 0.165, 0.12]);      // lids: not impressed
          for (const [x, y, t] of [[0.36, 1.45, -1.0], [0.4, 1.38, -1.35]]) P.cone(K, [(x + 0.03) * s, y, 0.44], 0.03, 0.17, [0.3, 0, t * s], 6);
          P.ball('#ff8a65', [0.34 * s, 1.14, 0.38], [0.09, 0.055, 0.05]);
          P.tube(K, [[0.27 * s, 1.68, 0.12], [0.44 * s, 1.98, 0.16], [0.74 * s, 2.1, 0.2]], 0.04, 0.035);
          P.ball(R, [0.78 * s, 2.1, 0.21], 0.1);
        }
        P.ball('#a3123f', [0, 1.07, 0.52], [0.09, 0.05, 0.04]);
        // crown: velvet filled to the points, so a banana or star rests on top instead of sinking in
        P.cyl(G, [0, 1.84, -0.02], 0.31, 0.27, 0.16);
        P.ball(R, [0, 1.92, -0.02], [0.24, 0.2, 0.24]);
        for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, x = Math.sin(a) * 0.29, z = Math.cos(a) * 0.29 - 0.02; P.cone(G, [x, 2.0, z], 0.095, 0.26, [0, 0, 0], 6); P.ball(i % 2 ? '#38d6c4' : W, [x, 2.14, z], 0.045); }
        P.ball(G, [0, 2.14, -0.02], 0.07);
        return P;
      },
    },
    {
      id: 'scuttle', face: [2.02, 2.0], name: 'Scuttle', tag: 'Ghost pirate, went down with the ship', colors: ['#e6f3fb', '#23263a', '#ffc233'], paint: '#2f3450', trim: '#ffc233', ring: '#dbe9ff',
      build(pose) {
        const P = new Parts(), B = '#e6f3fb', D = '#b9dcec', K = '#23263a', G = '#ffc233', R = '#d8283c';
        const C = [0, 0.94, -0.04], Q = [0.82, 0.76, 0.74];
        const skin = (x, y, out = 0) => [x, y, C[2] + Q[2] * Math.sqrt(Math.max(0, 1 - (x / Q[0]) ** 2 - ((y - C[1]) / Q[1]) ** 2)) + out];      // a point on the front of the body
        // no legs: a wisp that hangs when hovering, slips into the footwell of a kart and streams out behind a bike
        const f = mid(...pose.feet), drop = f[1] < -0.3;
        if (drop && f[2] < 0.1) P.tube(D, [[0, 0.36, -0.04], [0.02, -0.06, -0.02], [-0.12, -0.4, 0], [0.12, -0.62, 0.04], [0.32, -0.56, 0.08]], 0.44, 0.06, 20);
        else if (drop) P.tube(D, [[0, 0.36, -0.08], [0, 0.2, -0.5], [0.08, 0.26, -0.92], [-0.1, 0.46, -1.2], [0, 0.64, -1.36]], 0.4, 0.05, 20);
        else P.tube(D, [[0, 0.34, -0.04], [0, 0.12, 0.3], [0.03, f[1] + 0.12, f[2] * 0.72], [0.1, f[1] + 0.1, f[2]]], 0.38, 0.07, 18);
        P.ball(B, C, Q);
        P.tube(B, [[0, 1.0, -0.6], [0, 1.02, -0.86], [0.05, 1.22, -0.98]], 0.24, 0.05);
        // stubby arms: a hand on one grip, a hook on the other
        pose.hands.forEach((h, i) => {
          const s = i ? -1 : 1, a = [0.62 * s, 0.78, 0.16];
          P.tube(B, [a, mid(a, h, 0.16 * s, 0.0, 0), h], 0.2, 0.13);
          if (i) { P.ball(K, h, [0.17, 0.16, 0.17]); P.tube('#cfd8dc', [[h[0] - 0.05, h[1], h[2] + 0.08], [h[0] - 0.12, h[1] - 0.02, h[2] + 0.28], [h[0] - 0.2, h[1] + 0.1, h[2] + 0.4], [h[0] - 0.26, h[1] + 0.25, h[2] + 0.36], [h[0] - 0.26, h[1] + 0.3, h[2] + 0.24]], 0.055, 0.03); }
          else P.ball(B, h, [0.2, 0.18, 0.2]);
        });
        // belt round the widest part of the belly
        P.add(new THREE.TorusGeometry(1, 0.075, 8, 32), K, [0, 0.5, C[2]], [Math.PI / 2, 0, 0], [0.68, 0.62, 1]);
        P.box(G, [0, 0.5, 0.6], [0.26, 0.2, 0.08], 0.03); P.box(K, [0, 0.5, 0.64], [0.13, 0.08, 0.04], 0.01);
        // the grin
        P.add(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#4a1440', skin(0, 0.93, -0.06), [-0.12, 0, 0], [0.45, 0.27, 0.16]);
        P.ball('#ff5a7a', skin(0.06, 0.76, 0.0), [0.19, 0.08, 0.1]);
        for (const [x, w, c] of [[-0.32, 0.1, 0], [-0.16, 0.08, 0], [0, 0.08, 0], [0.16, 0.08, 1], [0.32, 0.1, 0]]) P.cone(c ? G : '#ffffff', skin(x, Math.abs(x) > 0.3 ? 0.85 : 0.88, 0.1), w, Math.abs(x) > 0.3 ? 0.26 : 0.16, [Math.PI, 0, 0], 8);
        // one gleaming eye under a scheming brow, one patch
        P.ball('#ffffff', skin(0.27, 1.22, -0.02), [0.17, 0.2, 0.09], [-0.25, 0.3, 0]);
        P.ball(R, skin(0.25, 1.2, 0.045), [0.095, 0.12, 0.05], [-0.25, 0.3, 0]); P.ball(K, skin(0.245, 1.2, 0.08), [0.045, 0.075, 0.03]); P.ball('#ffffff', skin(0.29, 1.26, 0.09), 0.028);
        P.box(K, skin(0.27, 1.41, 0.05), [0.36, 0.085, 0.09], 0.03, [-0.4, 0.3, 0.42]);
        P.ball(K, skin(-0.27, 1.21, 0.0), [0.2, 0.2, 0.07], [-0.25, -0.35, 0]);
        P.tube(K, [skin(-0.7, 1.04, 0.02), skin(-0.45, 1.14, 0.03), skin(-0.2, 1.3, 0.03), skin(0.1, 1.47, 0.03)], 0.03);
        // hat with the brim pinned up front and back, cocked to one side
        const cock = 0.1, hat = (x, y, z) => [x * Math.cos(cock) - (y - 1.6) * Math.sin(cock), 1.6 + x * Math.sin(cock) + (y - 1.6) * Math.cos(cock), z - 0.08];
        P.add(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), K, hat(0, 1.6, 0), [0, 0, cock], [0.56, 0.56, 0.46]);
        for (const s of [1, -1]) {
          P.add(new THREE.SphereGeometry(1, 24, 12), K, hat(0, 1.74, 0.38 * s), [-0.12 * s, 0, cock], [0.96, 0.33, 0.12]);
          P.tube(G, [hat(-0.94, 1.72, 0.36 * s), hat(-0.55, 1.98, 0.38 * s), hat(0, 2.09, 0.36 * s), hat(0.55, 1.98, 0.38 * s), hat(0.94, 1.72, 0.36 * s)], 0.045, 0.045, 20);
        }
        P.ball('#fff6e0', hat(0, 1.83, 0.49), [0.14, 0.125, 0.06]); P.box('#fff6e0', hat(0, 1.7, 0.51), [0.14, 0.1, 0.07], 0.03);
        for (const x of [0.055, -0.055]) P.ball(K, hat(x, 1.81, 0.55), [0.035, 0.04, 0.02]);
        P.ball(R, [0.52, 2.16, -0.1], [0.13, 0.4, 0.1], [-0.3, 0, -0.5]); P.ball('#ff6b5e', [0.7, 2.42, -0.18], [0.1, 0.22, 0.09], [-0.3, 0, -0.9]);
        return P;
      },
    },
    {
      id: 'hemlock', face: [2.12, 1.3], name: 'Hemlock', tag: 'Witch, out of potion volunteers', colors: ['#6b2a9e', '#b9e532', '#efe3ea'], paint: '#6b2a9e', trim: '#b9e532', ring: '#b4e02e',
      build(pose) {
        const P = new Parts(), V = '#6b2a9e', D = '#43186b', L = '#b9e532', S = '#efe3ea', H = '#2a2150';
        legs(P, pose, { r: 0.105, color: H, shoe: D, foot: [0.14, 0.13, 0.32], hip: 0.15 });
        P.lathe(V, [0, -0.12, 0], [[0.56, 0], [0.46, 0.2], [0.31, 0.55], [0.25, 0.85], [0.02, 0.95]]);
        P.ring(D, [0, -0.09, 0], 0.55, 0.05, [Math.PI / 2, 0, 0]);
        P.ring(D, [0, 0.36, 0], 0.34, 0.05, [Math.PI / 2, 0, 0]);
        // something green on her belt, still bubbling
        P.ball(L, [0.2, 0.22, 0.42], 0.13); P.cyl('#e8f7ff', [0.2, 0.37, 0.4], 0.045, 0.05, 0.12); P.ball('#a8693a', [0.2, 0.45, 0.4], 0.055);
        pose.hands.forEach((h, i) => { const s = i ? -1 : 1, a = [0.24 * s, 0.66, 0.02]; P.tube(V, [a, mid(a, h, 0.12 * s, -0.12, 0), mid(a, h, 0.08 * s, -0.04, 0.12).map((v, k) => v * 0.55 + h[k] * 0.45)], 0.1, 0.175); P.tube(S, [mid(a, h), h], 0.07, 0.07); P.ball(S, h, 0.15); });
        // cape collar
        P.lathe(D, [0, 0.62, -0.02], [[0.4, 0], [0.32, 0.12], [0.2, 0.24], [0.02, 0.26]]);
        // long straight hair, heavier at the back, blunt at the ends
        P.lathe(H, [0, 0.32, -0.2], [[0.02, 0], [0.5, 0.02], [0.53, 0.3], [0.47, 0.8], [0.46, 1.1], [0.02, 1.25]], [0.06, 0, 0], [1, 1, 0.62]);
        for (const s of [1, -1]) P.tube(H, [[0.46 * s, 1.42, 0.12], [0.53 * s, 1.1, 0.18], [0.5 * s, 0.74, 0.22], [0.45 * s, 0.46, 0.24]], 0.13, 0.085);
        P.tube(L, [[0.48, 1.4, 0.23], [0.55, 1.1, 0.29], [0.52, 0.74, 0.31], [0.46, 0.48, 0.31]], 0.05, 0.035);
        // pale face with a pointed chin
        P.ball(S, [0, 1.17, 0.04], [0.48, 0.42, 0.42]);
        P.ball(S, [0, 0.97, 0.13], [0.33, 0.22, 0.29]);
        blush(P, '#eab6d8', 0.3, 1.0, 0.355, 0.085, 0.045);
        P.bare(() => P.ball('#cfaecb', [0, 1.03, 0.45], [0.03, 0.022, 0.025]));
        // heavy lids over eyes the colour of whatever is in the bottle
        gaze(P, { x: 0.19, y: 1.15, z: 0.38, w: 0.15, h: 0.17, d: 0.075, yaw: 0.36, roll: 0.1, iris: '#93d10f', size: 0.8, slit: 0.6, at: [0, -0.04], lid: 0.3, lidColor: '#c3a2d6', lash: H, flick: 0.42 });
        for (const s of [1, -1]) P.tube(H, [[0.31 * s, 1.36, 0.36], [0.2 * s, 1.365 + 0.02 * s, 0.42], [0.08 * s, 1.33 + 0.02 * s, 0.445]], 0.018, 0.022);
        // the smile only reaches one side, and it has a fang
        P.bare(() => plume(P, '#5a1846', [[-0.12, 0.905, 0.41], [0.0, 0.88, 0.43], [0.11, 0.895, 0.42], [0.19, 0.96, 0.38]], [0.01, 0.024, 0.026, 0.012], { segs: 10, sides: 6 }));
        P.cone('#ffffff', [0.085, 0.862, 0.428], 0.028, 0.075, [Math.PI, 0, 0], 6);
        for (const s of [1, -1]) P.tube(H, [[0.44 * s, 1.44, -0.02], [0.49 * s, 1.1, 0.0], [0.45 * s, 0.7, 0.02], [0.4 * s, 0.48, 0.02]], 0.14, 0.1, 8);      // no daylight between front and back hair
        // fringe swept to one side, one lock out of line
        P.add(new T.SphereGeometry(1, 20, 6, 0, Math.PI * 2, 0, Math.PI / 2), H, [0, 1.34, 0.02], [0, 0, 0], [0.51, 0.17, 0.455]);
        for (const [a, b, c, w] of [[[0.36, 1.4, 0.3], [0.44, 1.32, 0.34], [0.46, 1.12, 0.28], 0.11], [[0.16, 1.41, 0.4], [-0.08, 1.38, 0.48], [-0.24, 1.27, 0.45], 0.11], [[-0.05, 1.41, 0.4], [-0.3, 1.35, 0.42], [-0.42, 1.12, 0.33], 0.12], [[0.2, 1.41, 0.38], [0.29, 1.4, 0.42], [0.32, 1.33, 0.42], 0.09]])
          plume(P, H, [a, b, c], [w * 0.8, w, 0.012], { segs: 10, sides: 8 });
        // slouching hat: a sagging brim, and a tip that has given up and hangs down one side
        P.lathe(V, [0, 1.38, -0.02], [[0.96, 0], [0.98, 0.03], [0.7, 0.13], [0.48, 0.15], [0.4, 0.45], [0.3, 0.75], [0.02, 0.86]], [-0.1, 0, -0.06]);
        P.lathe(D, [0, 1.38, -0.02], [[0.3, 0.09], [0.7, 0.06], [0.97, 0]], [-0.1, 0, -0.06]);
        P.tube(V, [[0.03, 1.95, -0.09], [0.0, 2.2, -0.12], [-0.3, 2.36, -0.16], [-0.66, 2.18, -0.18], [-0.78, 1.86, -0.18]], 0.32, 0.06, 20);
        P.lathe(L, [0, 1.38, -0.02], [[0.46, 0.15], [0.52, 0.16], [0.49, 0.31], [0.42, 0.32]], [-0.1, 0, -0.06]);
        P.ring('#ffd54a', [0.16, 1.65, 0.5], 0.1, 0.035, [-0.2, 0.3, 1.0], Math.PI * 1.35);
        P.cyl('#e8f7ff', [-0.79, 1.74, -0.18], 0.04, 0.04, 0.12); P.ball(L, [-0.79, 1.62, -0.18], 0.1);
        return P;
      },
    },
    {
      id: 'riff', face: [2.3, 1.75], name: 'Riff', tag: 'Skeleton rockstar on an afterlife tour', colors: ['#fff0cc', '#00c8f5', '#ff2e93'], paint: '#2a2633', trim: '#00c8f5', ring: '#00c8f5',
      build(pose) {
        const P = new Parts(), B = '#fff0cc', S = '#e3c99a', K = '#2a2633', D = '#15121d', C = '#00c8f5', H = '#ff2e93', M = '#cfd8dc';
        // skinny black jeans, worn through at the knees, over platform boots
        legs(P, pose, { r: 0.105, color: K, shoe: H, foot: [0.19, 0.17, 0.3], hip: 0.17 });
        pose.feet.forEach((f, i) => {
          const s = i ? -1 : 1, drop = Math.abs(f[1]) > 0.55;
          P.ball(B, mid([0.17 * s, 0.05, 0.02], f, 0.05 * s, drop ? 0.03 : 0.12, drop ? 0.08 : 0.04), 0.125);
          P.box(D, [f[0], f[1] - 0.13, f[2] + 0.09], [0.34, 0.1, 0.56], 0.04);
        });
        P.ball(K, [0, 0.08, 0], [0.32, 0.2, 0.26]);
        P.ring(D, [0, 0.2, 0], 0.27, 0.06, [Math.PI / 2, 0, 0]);
        for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; P.ball(i ? M : C, [Math.sin(a) * 0.325, 0.2, Math.cos(a) * 0.325], i ? 0.04 : 0.085); }
        // rib cage, showing through an open leather waistcoat
        P.tube(S, [[0, 0.1, -0.06], [0, 0.5, -0.08], [0, 0.95, -0.02]], 0.09);
        P.ball(D, [0, 0.55, -0.02], [0.27, 0.32, 0.2]);
        for (const [y, r] of [[0.36, 0.25], [0.51, 0.3], [0.66, 0.3]]) P.add(new THREE.TorusGeometry(r, 0.05, 8, 24), B, [0, y, 0], [Math.PI / 2 + 0.12, 0, 0], [1, 0.88, 1]);
        P.box(B, [0, 0.54, 0.29], [0.1, 0.42, 0.07], 0.03);
        P.add(new THREE.SphereGeometry(1, 20, 14, Math.PI * 0.8, Math.PI * 1.4), K, [0, 0.48, -0.02], [0, 0, 0], [0.42, 0.44, 0.37]);
        for (const s of [1, -1]) {
          P.ball(K, [0.29 * s, 0.5, 0.13], [0.14, 0.38, 0.19], [0, 0, 0.12 * s]);
          P.ball(K, [0.42 * s, 0.76, 0], [0.2, 0.15, 0.2]);
          for (const [x, y, z, t] of [[0.4, 0.94, 0.04, -0.15], [0.54, 0.88, 0.02, -0.75]]) P.cone(M, [x * s, y, z], 0.065, 0.2, [0, 0, t * s], 8);
        }
        // bare arm bones with knobbly elbows, studded cuffs and a hand for each grip
        pose.hands.forEach((h, i) => {
          const s = i ? -1 : 1, a = [0.46 * s, 0.7, 0.02], e = mid(a, h, 0.15 * s, -0.1, -0.05), w = mid(e, h).map((v, k) => v * 0.55 + h[k] * 0.45);
          P.tube(B, [a, e], 0.07); P.ball(B, e, 0.115); P.tube(B, [e, h], 0.07);
          P.ball(D, w, 0.135); P.ball(M, [w[0] + 0.1 * s, w[1] + 0.07, w[2]], 0.045); P.ball(M, [w[0], w[1] + 0.13, w[2]], 0.045);
          P.ball(B, h, [0.17, 0.14, 0.17]);
        });
        // flying V across the back, ahead of whatever is carried beside the shoulders; its strap crosses the ribs
        const lean = -0.42, on = (x, y, z) => [x * Math.cos(lean) - y * Math.sin(lean) - 0.06, x * Math.sin(lean) + y * Math.cos(lean) + 0.62, z];
        for (const s of [1, -1]) {
          P.box(H, on(0.17 * s, -0.2, -0.47), [0.25, 0.74, 0.12], 0.05, [0, 0, lean + 0.42 * s]);
          P.box('#ffffff', on(0.15 * s, -0.17, -0.54), [0.07, 0.5, 0.03], 0.01, [0, 0, lean + 0.42 * s]);
        }
        P.box(D, on(0, 0.62, -0.48), [0.11, 1.1, 0.09], 0.03, [0, 0, lean]);
        for (const y of [0.4, 0.6, 0.8, 1.0]) P.box(M, on(0, y, -0.53), [0.11, 0.025, 0.02], 0.005, [0, 0, lean]);
        P.box(H, on(0, 1.24, -0.48), [0.22, 0.3, 0.09], 0.04, [0, 0, lean]);
        for (const s of [1, -1]) for (const y of [1.17, 1.3]) P.ball(M, on(0.14 * s, y, -0.48), 0.045);
        P.tube(C, [[-0.36, 0.3, 0.2], [-0.12, 0.46, 0.35], [0.14, 0.66, 0.33], [0.36, 0.86, 0.1]], 0.045);
        // skull: broad cheekbones over a narrow jaw, all teeth
        P.ball(B, [0, 1.34, -0.02], [0.57, 0.5, 0.53]);
        for (const s of [1, -1]) P.ball(B, [0.33 * s, 1.14, 0.26], [0.19, 0.15, 0.19]);
        P.box(B, [0, 0.99, 0.2], [0.6, 0.3, 0.5], 0.12);
        P.tube(D, [[-0.25, 1.05, 0.42], [0, 0.99, 0.45], [0.25, 1.05, 0.42]], 0.115);
        for (const x of [-0.25, -0.125, 0, 0.125, 0.25]) for (const y of [1.035, 0.945]) P.box('#ffffff', [x, y + x * x, 0.55 - x * x * 0.7], [0.11, 0.08, 0.05], 0.02, [0, x, x * 1.6]);
        for (const s of [1, -1]) P.ball(D, [0.045 * s, 1.2, 0.5], [0.035, 0.065, 0.04], [0, 0, 0.35 * s]);
        // stage make-up: a star round one eye
        const star = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2 + 0.12, r = i % 2 ? 0.2 : 0.37; return new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r); }));
        P.add(new THREE.ExtrudeGeometry(star, { depth: 0.12, bevelEnabled: false }), H, [0.215, 1.39, 0.34], [-0.12, 0.42, 0]);
        for (const s of [1, -1]) {
          P.ball(D, [0.22 * s, 1.37, 0.44], [0.165, 0.185, 0.1], [-0.1, 0.35 * s, -0.12 * s]);
          P.ball(C, [0.2 * s, 1.36, 0.52], [0.075, 0.095, 0.05]); P.ball('#ffffff', [0.2 * s + 0.03, 1.4, 0.565], 0.03);
        }
        // the mohawk: a fan of flat spikes from brow to nape, blue at the roots and pink at the tips
        for (let i = 0; i < 8; i++) {
          const a = 0.66 - i * 0.32, tall = [0.56, 0.8, 0.9, 0.92, 0.86, 0.76, 0.62, 0.48][i], at = d => [0, 1.32 + Math.cos(a) * d, -0.03 + Math.sin(a) * d];
          P.add(new THREE.ConeGeometry(1, 1, 12), C, at(0.4 + tall / 2), [a, 0, 0], [0.17, tall, 0.2]);
          P.add(new THREE.ConeGeometry(1, 1, 12), H, at(0.415 + tall * 0.76), [a, 0, 0], [0.11, tall * 0.52, 0.12]);
        }
        // one earring, since there is no ear to put it on
        P.ring('#ffd54a', [-0.56, 1.1, 0.06], 0.09, 0.028, [0, Math.PI / 2, 0]);
        return P;
      },
    },
    {
      id: 'gertrud', face: [2.15, 1.6], name: 'Gertrud', tag: 'Viking grandma, knits her own chain mail', colors: ['#d8343c', '#eef1f6', '#ffc933'], paint: '#c62f38', trim: '#dfe6ef',
      build(pose) {
        const P = new Parts(), R = '#d8343c', W = '#fbf6ea', S = '#f3bf9c', H = '#e3e6ee', M = '#9fb0c2', G = '#ffc933', B = '#7a4a2c', N = '#2c4470', F = '#f2ddb8';
        booted(P, pose, { r: 0.16, color: N, shoe: B, foot: [0.19, 0.15, 0.29], hip: 0.18, shaft: [B, 0.185, F], sole: '#4a2a18' });
        P.lathe(N, [0, -0.12, 0], [[0.42, 0], [0.54, 0.0], [0.53, 0.06], [0.47, 0.3], [0.02, 0.4]]);
        // jumper in a snow pattern, the only armour that is also machine washable
        P.lathe(R, [0, 0.06, 0], [[0.45, 0], [0.55, 0.06], [0.56, 0.26], [0.5, 0.52], [0.36, 0.72], [0.02, 0.8]]);
        P.ring(W, [0, 0.12, 0], 0.51, 0.065, [Math.PI / 2, 0, 0]);
        P.bare(() => {
          for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, q = (y, r, w, h) => P.box(W, [Math.sin(a) * r, y, Math.cos(a) * r], [w, h, 0.04], 0.01, [0, a, Math.PI / 4]); q(0.36, 0.553, 0.1, 0.1); }
          for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2; P.box(W, [Math.sin(a) * 0.55, 0.235, Math.cos(a) * 0.55], [0.055, 0.055, 0.03], 0.01, [0, a, 0]); P.box(W, [Math.sin(a) * 0.527, 0.485, Math.cos(a) * 0.527], [0.055, 0.055, 0.03], 0.01, [0, a, 0]); }
        });
        sleeves(P, pose, { shoulder: [0.42, 0.66, 0.02], sleeve: R, hand: S, r: 0.15, palm: 0.165, cuff: W, cuffed: 0.15 });
        // fur collar with a brooch
        for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; P.ball(F, [Math.sin(a) * 0.36, 0.8 + 0.02 * (i % 2), Math.cos(a) * 0.33], [0.15, 0.13, 0.15]); }
        P.ball(G, [0, 0.76, 0.45], [0.1, 0.1, 0.05]); P.ball('#39c0d8', [0, 0.76, 0.49], 0.05);
        // face: round, rosy, and not to be argued with
        P.ball(S, [0, 1.24, 0], [0.5, 0.44, 0.45]); blush(P, '#ee7f78', 0.3, 1.13, 0.36, 0.11, 0.075);
        P.ball('#f0a98a', [0, 1.17, 0.46], [0.09, 0.075, 0.08]);
        gaze(P, { x: 0.185, y: 1.27, z: 0.39, w: 0.1, h: 0.125, d: 0.06, yaw: 0.35, iris: '#3f8fd0', size: 0.74, lid: 0.18, lidColor: '#e9ad8a' });
        for (const s of [1, -1]) { P.ring(G, [0.19 * s, 1.24, 0.47], 0.15, 0.022, [-0.08, 0.32 * s, 0]); P.tube(H, [[0.07 * s, 1.44, 0.44], [0.2 * s, 1.47, 0.42], [0.33 * s, 1.41, 0.34]], 0.045, 0.03); P.tube(G, [[0.33 * s, 1.26, 0.41], [0.47 * s, 1.27, 0.12]], 0.018); }
        P.ring(G, [0, 1.25, 0.505], 0.05, 0.02, [0, 0, 0.3], Math.PI * 0.8);
        P.bare(() => { plume(P, '#a83a3f', [[-0.17, 1.03, 0.405], [0, 0.985, 0.43], [0.17, 1.03, 0.405]], [0.01, 0.024, 0.01], { segs: 8, sides: 6 }); for (const s of [1, -1]) P.tube('#d99675', [[0.2 * s, 1.09, 0.42], [0.235 * s, 1.03, 0.395]], 0.012); });
        // silver hair in two plaits down the front, tied with red wool
        P.ball(H, [0, 1.3, -0.1], [0.53, 0.44, 0.44]);
        for (const s of [1, -1]) {
          const at = t => between([0.5 * s, 1.16, 0.12], [0.44 * s, 0.38, 0.5], t).map((v, k) => v + (k === 0 ? 0.13 * s * Math.sin(t * Math.PI) : k === 2 ? 0.05 * Math.sin(t * Math.PI) : 0));
          for (let i = 0; i < 6; i++) P.ball(H, at(i / 6), [0.135 - i * 0.006, 0.105, 0.12], [0, 0, (i % 2 ? 0.55 : -0.55)]);
          P.ball(R, at(0.97), [0.09, 0.055, 0.09]); plume(P, H, [at(0.98), at(1.1), at(1.24)], [0.05, 0.1, 0.01], { segs: 6, sides: 7 });
        }
        // winged helmet, slightly too big
        place(P, [0, 1.46, -0.02], [-0.1, 0, 0], 1, Q => {
          Q.add(new T.SphereGeometry(1, 22, 9, 0, Math.PI * 2, 0, Math.PI / 2), M, [0, 0, 0], [0, 0, 0], [0.56, 0.52, 0.53]);
          Q.add(new T.TorusGeometry(1, 0.12, 8, 28), G, [0, 0.03, 0], [Math.PI / 2, 0, 0], [0.555, 0.525, 0.6]);
          Q.add(new T.TorusGeometry(0.535, 0.045, 7, 20, Math.PI), G, [0, 0.02, 0], [0, Math.PI / 2, 0]); Q.ball(G, [0, 0.55, 0], 0.085);
          for (const s of [1, -1]) { Q.ball(G, [0.55 * s, 0.13, 0.02], [0.07, 0.13, 0.13]);
            for (const [a, l, w, z] of [[0.35, 0.74, 0.15, -0.02], [0.72, 0.66, 0.14, -0.06], [1.12, 0.52, 0.12, -0.1]]) plume(Q, W, [[0.56 * s, 0.13, z], [(0.56 + Math.sin(a) * l * 0.5 + 0.06) * s, 0.13 + Math.cos(a) * l * 0.45, z - 0.03], [(0.56 + Math.sin(a) * l) * s, 0.13 + Math.cos(a) * l + 0.06, z - 0.1]], [0.07, w, 0.01], { segs: 9, sides: 7 }); }
          Q.bare(() => { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + 0.26; Q.ball('#fff3b8', [Math.sin(a) * 0.61, 0.03, Math.cos(a) * 0.58], 0.028); } });
        });
        // the wool, and needles that count as weapons in four countries
        P.ball('#39c0d8', [0, 0.5, -0.62], 0.25); for (const r of [[0.4, 0.3, 0], [1.3, 0.5, 0], [0.3, 1.2, 0.4]]) P.add(new T.TorusGeometry(0.245, 0.02, 5, 16), '#1f93ad', [0, 0.5, -0.62], r);
        for (const s of [1, -1]) { P.tube(M, [[-0.2 * s, 0.24, -0.66], [0.27 * s, 0.98, -0.62]], 0.026); P.ball(G, [0.28 * s, 1.0, -0.62], 0.055); }
        return P;
      },
    },
    {
      id: 'flurry', face: [2.1, 1.9], name: 'Flurry', tag: 'Yeti, moved south for the weather', colors: ['#dcefff', '#ff4f8b', '#5f9fe8'], paint: '#ff4f8b', trim: '#ffe14d',
      build(pose) {
        const P = new Parts(), F = '#e4f2ff', D = '#b9d6f2', B = '#5f9fe8', H = '#ff4f8b', Y = '#ffe14d', T1 = '#17b7a6', K = '#23263a';
        pose.feet.forEach((f, i) => { const s = i ? -1 : 1, a = [0.24 * s, 0.05, 0.02], drop = Math.abs(f[1]) > 0.55; plume(P, F, [a, mid(a, f, 0.07 * s, drop ? 0 : 0.17, 0), f], [0.22, 0.22, 0.2], { segs: 8 }); P.ball(F, [f[0], f[1] + 0.02, f[2] + 0.08], [0.23, 0.17, 0.27]); for (const k of [-0.13, 0, 0.13]) P.ball(B, [f[0] + k, f[1] - 0.05, f[2] + 0.31 - Math.abs(k) * 0.35], [0.07, 0.065, 0.07]);
          for (const k of [-0.16, 0, 0.16]) plume(P, F, [[f[0] + k, f[1] + 0.2, f[2] + 0.08], [f[0] + k * 1.3, f[1] + 0.07, f[2] + 0.2], [f[0] + k * 1.5, f[1] - 0.03, f[2] + 0.24]], [0.08, 0.08, 0.01], { segs: 5, sides: 6 }); });
        // holiday shirt, unbuttoned over a lot of fur
        P.ball(F, [0, 0.42, 0], [0.62, 0.58, 0.52]);
        P.add(new T.SphereGeometry(1, 24, 14, Math.PI * 0.67, Math.PI * 1.66), H, [0, 0.46, -0.01], [0, 0, 0], [0.71, 0.56, 0.6]);
        for (const s of [1, -1]) P.add(flat([[0, 0.12], [0.22 * s, 0.16], [0.3 * s, -0.06], [0.08 * s, -0.2]].slice()[s > 0 ? 'reverse' : 'slice'](), 0.06), '#ff82ad', [0.12 * s, 0.88, 0.42], [-0.5, 0.3 * s, 0]);
        const flower = (x, y, z, r, a, c = Y) => place(P, [x, y, z], r, 1, Q => Q.bare(() => { Q.add(flat(Array.from({ length: 20 }, (_, i) => { const t = i / 20 * Math.PI * 2, q = 0.095 + 0.03 * Math.cos(t * 5); return [Math.sin(t + a) * q, Math.cos(t + a) * q]; }).reverse(), 0.03), c); Q.ball(c === Y ? '#ffffff' : Y, [0, 0, 0.02], [0.038, 0.038, 0.03]); }));
        const on = (a, y, i, c) => { const q = Math.sqrt(1 - ((y - 0.46) / 0.56) ** 2); flower(Math.sin(a) * 0.715 * q, y, Math.cos(a) * 0.605 * q, [-(y - 0.46) * 1.1 * Math.cos(a), a, 0], i, c); };
        [[0.85, 0.32], [1.1, 0.62], [1.65, 0.4], [2.2, 0.66], [2.45, 0.28], [3.14, 0.5], [3.8, 0.26], [3.95, 0.68], [4.6, 0.42], [5.15, 0.64], [5.45, 0.3]].forEach(([a, y], i) => on(a, y, i, i % 3 === 1 ? '#ffffff' : Y));
        pose.hands.forEach((h, i) => { const s = i ? -1 : 1, a = [0.58 * s, 0.72, 0.0], m = mid(a, h, 0.2 * s, -0.08, -0.04); plume(P, H, [a, between(a, m, 0.55), between(a, m, 1.0)], [0.23, 0.24, 0.26], { segs: 6, capped: false }); P.ball(H, a, [0.24, 0.22, 0.24]); plume(P, F, [between(a, m, 0.7), between(m, h, 0.4), h], [0.2, 0.21, 0.16], { segs: 7 });
          for (const k of [-0.6, 0.6]) { const w = between(m, h, 0.45); plume(P, F, [w, [w[0] + 0.13 * s, w[1] - 0.12 + k * 0.06, w[2] + k * 0.14], [w[0] + 0.18 * s, w[1] - 0.26, w[2] + k * 0.22]], [0.13, 0.09, 0.01], { segs: 5, sides: 6 }); }
          P.ball(B, h, [0.18, 0.165, 0.18]); P.ball(B, [h[0] - 0.12 * s, h[1] + 0.1, h[2] + 0.05], 0.08); });
        // one great dome of fur, with a blue face looking out of it
        P.ball(F, [0, 1.36, -0.03], [0.66, 0.6, 0.58]);
        for (let i = 0; i < 13; i++) { const a = (i - 6) * 0.36, x = Math.sin(a), z = Math.cos(a); if (Math.abs(a) < 0.9) continue; plume(P, F, [[x * 0.5, 1.2, z * 0.42 - 0.03], [x * 0.64, 0.98, z * 0.54 - 0.03], [x * 0.74, 0.76, z * 0.6 - 0.03]], [0.19, 0.16, 0.01], { segs: 6, sides: 7 }); }
        P.ball(B, [0, 1.28, 0.2], [0.51, 0.43, 0.41]);
        for (const [x, y, x2, y2, w] of [[0, 1.86, -0.14, 1.56, 0.16], [0.2, 1.84, 0.12, 1.58, 0.14], [-0.24, 1.8, -0.36, 1.52, 0.14], [0.38, 1.72, 0.42, 1.44, 0.13]]) plume(P, F, [[x, y, 0.22], [(x + x2) / 2 + 0.03, (y + y2) / 2 + 0.06, 0.5], [x2, y2, 0.57]], [w * 0.8, w, 0.01], { segs: 8, sides: 8 });
        for (const [x, y, z, r] of [[-0.1, 1.98, -0.04, 0.35], [0.12, 2.0, -0.08, -0.25], [0.0, 1.96, -0.22, 0.05]]) plume(P, F, [[x, y - 0.12, z], [x - r * 0.3, y + 0.1, z], [x - r, y + 0.28, z - 0.05]], [0.15, 0.11, 0.01], { segs: 6, sides: 7 });
        for (const s of [1, -1]) plume(P, Y, [[0.46 * s, 1.76, -0.04], [0.62 * s, 1.92, -0.04], [0.6 * s, 2.14, -0.02]], [0.12, 0.09, 0.01], { segs: 7, sides: 8 });
        // sunglasses on, worries off
        for (const s of [1, -1]) place(P, [0.19 * s, 1.38, 0.56], [-0.05, 0.28 * s, 0], 1, E => { E.box(K, [0, 0, 0], [0.34, 0.25, 0.09], 0.09); E.bare(() => { E.box('#ff8a3c', [0, -0.045, 0.035], [0.26, 0.09, 0.04], 0.04); E.box('#7b3ff2', [0, 0.045, 0.035], [0.26, 0.09, 0.04], 0.04); E.box('#ffffff', [-0.06, 0.02, 0.058], [0.03, 0.13, 0.01], 0.004, [0, 0, -0.6]); }); });
        P.box(K, [0, 1.42, 0.6], [0.12, 0.05, 0.05], 0.02); for (const s of [1, -1]) P.tube(K, [[0.34 * s, 1.42, 0.5], [0.52 * s, 1.42, 0.22]], 0.03);
        P.ball('#3f7fd0', [0, 1.22, 0.6], [0.1, 0.07, 0.06]);
        P.add(new T.SphereGeometry(1, 18, 7, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#3a1440', [0, 1.13, 0.49], [-0.1, 0, 0], [0.26, 0.15, 0.13]); P.bare(() => P.ball('#ff7a90', [0, 1.02, 0.57], [0.12, 0.045, 0.05]));
        for (const s of [1, -1]) P.cone('#ffffff', [0.17 * s, 1.13, 0.6], 0.05, 0.17, [0, 0, 0], 8);
        // a lei from the airport
        for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, f = Math.max(0, Math.cos(a)); P.ball([T1, Y, '#ffffff', '#ff8a3c'][i % 4], [Math.sin(a) * 0.52, 0.86 - f * 0.2, Math.cos(a) * 0.48 + f * 0.06], [0.12, 0.1, 0.12]); }
        return P;
      },
    },
    {
      id: 'rima', face: [2.2, 1.6], name: 'Rima', tag: 'Rapper, never drops a beat or a gear', colors: ['#fdfbff', '#ffc933', '#1d1a2e'], paint: '#6a2be0', trim: '#ffc933',
      build(pose) {
        const Z = { hair: '#1d1a2e', streak: '#8f3dff', tip: '#ff4fc0', jacket: '#fdfbff', panel: '#6a2be0', neon: '#ffc933', top: '#1f1b2d', pants: '#2b2540', mask: '#241d38', print: '#ff4fc0', iris: '#a85cff', lens: '#ff6fd0' };
        const P = new Parts(), S = '#f2bd98', G = '#ffc933', M = '#c3ccd8';
        // riding trousers with knee guards, over boots that glow at the sole
        booted(P, pose, { r: 0.135, color: Z.pants, shoe: Z.jacket, foot: [0.17, 0.15, 0.29], hip: 0.16, shaft: [Z.panel, 0.165, Z.neon], sole: Z.neon });
        pose.feet.forEach((f, i) => { const s = i ? -1 : 1, drop = Math.abs(f[1]) > 0.55, k = mid([0.16 * s, 0.05, 0.02], f, 0.05 * s, drop ? 0.02 : 0.17, drop ? 0.09 : 0.05); P.ball(Z.panel, k, [0.13, 0.13, 0.1]); P.bare(() => P.ball(Z.neon, [k[0], k[1] + 0.02, k[2] + 0.085], [0.06, 0.03, 0.03])); });
        P.ball(Z.pants, [0, 0.1, 0], [0.34, 0.25, 0.29]); P.ball(Z.top, [0, 0.45, 0], [0.3, 0.42, 0.27]);
        P.add(new T.TorusGeometry(1, 0.13, 5, 18), INK, [0, 0.2, 0], [Math.PI / 2, 0, 0], [0.32, 0.28, 0.42]); P.box(G, [0, 0.2, 0.31], [0.17, 0.12, 0.05], 0);
        // the microphone rides on the hip
        P.tube(INK, [[0.33, 0.0, 0.16], [0.37, 0.24, 0.2]], 0.045); P.ball(M, [0.38, 0.3, 0.21], 0.085); band(P, G, [0.373, 0.255, 0.203], [0.38, 0.3, 0.21], 0.055, 0.02);
        // cropped biker jacket: padded shoulders, stand-up collar, a level meter on the back
        P.add(new T.SphereGeometry(1, 20, 12, Math.PI * 0.68, Math.PI * 1.64), Z.jacket, [0, 0.6, -0.01], [0, 0, 0], [0.45, 0.35, 0.37]);
        P.add(new T.TorusGeometry(1, 0.13, 6, 18, Math.PI * 1.62), Z.panel, [0, 0.41, -0.01], [Math.PI / 2, 0, Math.PI * 0.69], [0.39, 0.32, 0.5]);
        P.add(shaped([[0.24, 0], [0.35, 0.02], [0.4, 0.2], [0.35, 0.21], [0.25, 0.04]], (x, y, z) => [x, y - Math.max(0, z) * 0.5, z]), Z.panel, [0, 0.8, -0.03]);
        for (const s of [1, -1]) {
          P.ball(Z.jacket, [0.42 * s, 0.77, 0], [0.22, 0.19, 0.22]); P.ball(Z.panel, [0.49 * s, 0.85, 0], [0.2, 0.125, 0.225], [0, 0, -0.55 * s]);
          P.tube(Z.neon, [[0.24 * s, 0.86, 0.27], [0.29 * s, 0.62, 0.32], [0.23 * s, 0.42, 0.33]], 0.028);
        }
        P.bare(() => [0.1, 0.2, 0.3, 0.16, 0.24].forEach((h, i) => { const x = (i - 2) * 0.115; for (let k = 0; k < Math.round(h / 0.05); k++) P.box(k > 3 ? Z.tip : Z.neon, [x, 0.47 + k * 0.058, -0.355 - 0.035 * Math.cos((0.47 + k * 0.058 - 0.6) * 4) + Math.abs(x) * 0.13], [0.085, 0.04, 0.05], 0); }));
        P.add(new T.TorusGeometry(1, 0.09, 4, 18), G, [0, 0.75, 0.05], [Math.PI / 2 + 0.5, 0, 0], [0.24, 0.28, 0.38]); P.cyl(G, [0, 0.53, 0.33], 0.125, 0.125, 0.05, [Math.PI / 2, 0, 0], 18); P.bare(() => { P.cyl(Z.tip, [0, 0.53, 0.345], 0.055, 0.055, 0.04, [Math.PI / 2, 0, 0], 12); P.cyl(INK, [0, 0.53, 0.35], 0.018, 0.018, 0.05, [Math.PI / 2, 0, 0], 8); });      // solid gold, plays at 33
        sleeves(P, pose, { shoulder: [0.42, 0.72, 0.02], sleeve: Z.jacket, hand: Z.top, r: 0.13, palm: 0.15, cuff: Z.neon, cuffed: 0.14 });
        pose.hands.forEach((h, i) => { const s = i ? -1 : 1; P.box(Z.panel, [h[0], h[1] + 0.1, h[2] + 0.08], [0.22, 0.07, 0.12], 0, [0.5, 0, 0]); P.bare(() => { const a = [0.42 * s, 0.72, 0.02], m = mid(a, h, 0.15 * s, -0.09, -0.04), t = between(a, m, 0.62); P.ball(Z.neon, [t[0] + 0.1 * s, t[1] + 0.05, t[2] + 0.02], [0.045, 0.1, 0.07], [0, 0, 0.5 * s]); }); });
        // face: sharp eyes over a mask with a grin of its own
        P.tube(S, [[0, 0.8, 0], [0, 0.98, 0]], 0.12);
        P.ball(S, [0, 1.25, 0.03], [0.47, 0.43, 0.42]); P.ball(S, [0, 1.02, 0.13], [0.3, 0.2, 0.27]);
        P.ball(Z.mask, [0, 1.055, 0.125], [0.415, 0.215, 0.375], [0.12, 0, 0]);
        for (const s of [1, -1]) P.tube(Z.mask, [[0.33 * s, 1.14, 0.3], [0.47 * s, 1.22, 0.06]], 0.028);
        P.bare(() => { const at = (a, y) => [Math.sin(a) * 0.4, y, 0.13 + Math.cos(a) * 0.375 * Math.sqrt(Math.max(0, 1 - ((y - 1.055) / 0.23) ** 2)) + 0.005]; plume(P, Z.print, Array.from({ length: 11 }, (_, i) => { const a = (i - 5) * 0.17; return at(a, 1.035 + Math.abs(a) * 0.075 + (i % 2 ? 0.045 : -0.045)); }), [0.013, 0.02, 0.02, 0.013], { segs: 20, sides: 4 }); });
        gaze(P, { x: 0.195, y: 1.285, z: 0.39, w: 0.14, h: 0.13, d: 0.07, yaw: 0.36, roll: 0.16, iris: Z.iris, size: 0.8, at: [0, -0.03], lid: 0.25, lidColor: '#e8a888', lash: INK, flick: 0.5 });
        for (const s of [1, -1]) { P.bare(() => P.tube(Z.hair, [[0.08 * s, 1.44, 0.44], [0.21 * s, 1.49, 0.41], [0.34 * s, 1.48, 0.32]], 0.022, 0.012)); P.ring(G, [0.475 * s, 1.08, 0.03], 0.07, 0.02, [0, 0.4 * s, 0]); }
        // hair pulled up hard, two long locks left out at the front
        P.ball(Z.hair, [0, 1.38, -0.07], [0.52, 0.43, 0.45]);
        for (const s of [1, -1]) {
          const lock = [[0.12 * s, 1.75, 0.2], [0.38 * s, 1.62, 0.31], [0.5 * s, 1.3, 0.26], [0.43 * s, 0.92, 0.3]], r = [0.07, 0.13, 0.095, 0.01];
          plume(P, Z.hair, lock, r); P.bare(() => plume(P, Z.streak, lock, r.map(q => q * 1.06), { segs: 6, from: 0.68, capped: false }));
        }
        plume(P, Z.hair, [[0.14, 1.74, 0.24], [-0.02, 1.68, 0.42], [-0.17, 1.52, 0.47], [-0.27, 1.4, 0.42]], [0.07, 0.12, 0.08, 0.01]);
        plume(P, Z.streak, [[0.12, 1.76, 0.24], [0.17, 1.68, 0.4], [0.27, 1.52, 0.42]], [0.05, 0.075, 0.01], { segs: 8 });
        // the ponytail, as long as the set: up, over and round to one side
        P.ball(Z.hair, [0, 1.76, -0.2], [0.2, 0.17, 0.2]); P.add(new T.TorusGeometry(0.15, 0.055, 6, 14), Z.neon, [0.02, 1.89, -0.27], [1.05, 0, 0]);
        const tail = [[0.02, 1.86, -0.26], [0.08, 2.2, -0.48], [0.36, 2.22, -0.72], [0.58, 1.72, -0.78], [0.52, 1.16, -0.7], [0.72, 0.66, -0.74], [0.98, 0.42, -0.72]], thick = [0.12, 0.24, 0.28, 0.27, 0.24, 0.18, 0.01];
        plume(P, Z.hair, tail, thick, { segs: 20, sides: 10 }); P.bare(() => { plume(P, Z.streak, tail, thick.map(r => r * 1.05), { segs: 5, sides: 10, from: 0.6, to: 0.8, capped: false }); plume(P, Z.tip, tail, thick.map(r => r * 1.07), { segs: 6, sides: 10, from: 0.79, capped: false }); });
        plume(P, Z.streak, [[0.07, 1.98, -0.24], [0.17, 2.4, -0.5], [0.52, 2.36, -0.74], [0.8, 1.8, -0.8], [0.72, 1.3, -0.74]], [0.04, 0.085, 0.09, 0.08, 0.01], { segs: 14 });
        // riding goggles, up out of the way
        place(P, [0, 1.68, 0.0], [-0.5, 0, 0], 1, Q => {
          Q.add(new T.TorusGeometry(1, 0.1, 5, 20), INK, [0, -0.02, -0.02], [Math.PI / 2, 0, 0], [0.45, 0.42, 0.55]);
          Q.box(Z.panel, [0, 0.01, 0.42], [0.62, 0.23, 0.14], 0.09); Q.bare(() => { Q.box(Z.lens, [0, 0.01, 0.47], [0.52, 0.15, 0.08], 0); for (const x of [-0.15, -0.09]) Q.box('#ffffff', [x, 0.01, 0.513], [x < -0.1 ? 0.035 : 0.015, 0.11, 0.01], 0, [0, 0, -0.5]); });
        });
        return P;
      },
    },
    {
      id: 'dezi', face: [2.25, 1.75], name: 'Dezi', tag: 'Metalhead, only has one volume', colors: ['#ff2f2f', '#ff8a1f', '#241216'], paint: '#241216', trim: '#ff5a1f', ring: '#ff5a1f',
      build(pose) {
        const Z = { hair: '#241216', a: '#ff2f2f', b: '#ff8a1f', c: '#ffd93b', tee: '#1f1418', print: '#ff8a1f', skirt: '#b81f28', trim2: '#ffd93b', left: '#ff8a1f', right: '#c4202c', boot: '#2b161a', eyes: ['#ff5a1f', '#ffb31f'] };
        const P = new Parts(), S = '#fbd6bf', M = '#c9d2de', D = '#17121f';
        const loop = (c, a, b, r, w) => { const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(...b).sub(new T.Vector3(...a)).normalize())); P.add(new T.TorusGeometry(r, w, 4, 11), c, a, [e.x, e.y, e.z]); };      // a lighter band
        // one striped stocking, one plain and laddered, both in platform boots
        pose.feet.forEach((f, i) => {
          const s = i ? -1 : 1, a = [0.16 * s, 0.05, 0.02], drop = Math.abs(f[1]) > 0.55, m = mid(a, f, 0.05 * s, drop ? 0 : 0.16, drop ? 0.04 : 0), on = t => (t < 0.5 ? between(a, m, t * 2) : between(m, f, t * 2 - 1));
          P.tube(i ? Z.right : Z.left, [a, m, f], 0.115, 0.11);
          if (!i) for (const t of [0.3, 0.45, 0.6]) { const p = on(t), q = on(t + 0.05); P.bare(() => loop(Z.hair, p, q, 0.088, 0.036)); }
          else P.bare(() => { for (const [t, x] of [[0.38, 0.05], [0.52, -0.05], [0.62, 0.04]]) { const p = on(t); P.ball(S, [p[0] + x, p[1] + (drop ? 0 : 0.075), p[2] + (drop ? 0.085 : 0.05)], [0.045, 0.03, 0.035]); } });
          P.tube(Z.boot, [on(0.76), f], 0.155, 0.15); band(P, Z.trim2, on(0.77), f, 0.15, 0.035);
          P.ball(Z.boot, [f[0], f[1], f[2] + 0.09], [0.18, 0.15, 0.29]); P.box(Z.trim2, [f[0], f[1] - 0.13, f[2] + 0.09], [0.33, 0.13, 0.54], 0.04);
          for (const z of [0.16, 0.26]) P.box(M, [f[0], f[1] + 0.135 - (z - 0.16) * 0.5, f[2] + z], [0.2, 0.035, 0.05], 0);
        });
        // torn skirt with a studded belt and a chain
        const torn = (x, y, z) => { const a = Math.atan2(x, z), t = Math.max(0, 0.2 - y) / 0.3; return [x, y + t * 0.09 * Math.sign(Math.cos(a * 8)) * Math.abs(Math.cos(a * 8)) ** 0.6, z * 0.92]; };
        P.add(shaped([[0.4, -0.1], [0.52, -0.1], [0.45, 0.06], [0.32, 0.26], [0.02, 0.3]], torn, 48), Z.skirt);
        P.add(new T.TorusGeometry(1, 0.14, 5, 20), D, [0, 0.22, 0], [Math.PI / 2, 0, 0], [0.335, 0.31, 0.42]); P.bare(() => { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; P.box(M, [Math.sin(a) * 0.38, 0.22, Math.cos(a) * 0.35], [0.055, 0.055, 0.055], 0, [0, a, 0]); } });
        P.tube(M, [[-0.3, 0.2, 0.22], [-0.3, 0.02, 0.38], [-0.08, 0.0, 0.46], [0.02, 0.2, 0.36]], 0.022);
        // band shirt, sleeves torn off
        P.ball(Z.tee, [0, 0.52, 0], [0.36, 0.38, 0.31]); for (const s of [1, -1]) { P.ball(Z.tee, [0.31 * s, 0.73, 0], [0.16, 0.14, 0.17]); for (const k of [-0.6, 0.1, 0.8]) P.cone(Z.tee, [(0.43 + 0.02 * k) * s, 0.7, k * 0.12], 0.06, 0.16, [k * 0.5, 0, -1.9 * s], 5); }
        P.bare(() => P.add(flat([[-0.05, 0.2], [0.11, 0.2], [0.03, 0.05], [0.13, 0.05], [-0.09, -0.22], [-0.01, -0.03], [-0.12, -0.03]].reverse(), 0.06), Z.print, [0, 0.53, 0.3]));
        // spiked choker
        P.add(new T.TorusGeometry(0.19, 0.055, 5, 16), D, [0, 0.89, 0.01], [Math.PI / 2, 0, 0]); for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.42; P.cone(M, [Math.sin(a) * 0.26, 0.89, 0.01 + Math.cos(a) * 0.26], 0.036, 0.13, [Math.PI / 2 * Math.cos(a), 0, -Math.PI / 2 * Math.sin(a)], 6); }
        // bare arms, one warmer, one row of bangles, and the horns: always the horns
        pose.hands.forEach((h, i) => {
          const s = i ? -1 : 1, a = [0.33 * s, 0.74, 0.02], m = mid(a, h, 0.15 * s, -0.09, -0.04);
          P.tube(S, [a, m, h], 0.09, 0.08);
          if (i) { P.tube(Z.a, [between(m, h, 0.12), between(m, h, 0.75)], 0.115, 0.12); P.bare(() => { for (const t of [0.25, 0.55]) loop(Z.hair, between(m, h, t), h, 0.092, 0.036); }); }
          else for (const [t, c] of [[0.3, Z.b], [0.48, Z.c], [0.66, D]]) loop(c, between(m, h, t), h, 0.1, 0.03);
          P.ball(S, h, [0.15, 0.135, 0.15]);
          for (const k of [0.1, -0.1]) { P.tube(S, [[h[0] + k, h[1] + 0.05, h[2] + 0.04], [h[0] + k * 1.25, h[1] + 0.27, h[2] + 0.09]], 0.045, 0.042); P.bare(() => P.ball(Z.print, [h[0] + k * 1.27, h[1] + 0.275, h[2] + 0.125], [0.032, 0.04, 0.02])); }
          P.tube(S, [[h[0] - 0.12 * s, h[1] + 0.02, h[2] + 0.1], [h[0] + 0.03 * s, h[1] + 0.05, h[2] + 0.16]], 0.045);
        });
        // a small, very loud amplifier worn as a rucksack
        P.box(D, [0, 0.52, -0.47], [0.66, 0.62, 0.26], 0.06); P.box(Z.trim2, [0, 0.76, -0.475], [0.6, 0.1, 0.27], 0); P.bare(() => { for (let i = 0; i < 5; i++) P.box(i === 4 ? '#ff3b3b' : M, [-0.2 + i * 0.1, 0.765, -0.615], [0.045, 0.045, 0.03], 0); });
        for (const s of [1, -1]) { P.add(new T.TorusGeometry(0.115, 0.028, 6, 16), M, [0.155 * s, 0.46, -0.605]); P.bare(() => { P.ball(Z.a, [0.155 * s, 0.46, -0.6], [0.1, 0.1, 0.03]); P.ball(D, [0.155 * s, 0.46, -0.625], [0.045, 0.045, 0.03]); }); P.tube(D, [[0.2 * s, 0.8, -0.34], [0.23 * s, 0.93, -0.04], [0.23 * s, 0.76, 0.27], [0.27 * s, 0.42, 0.22]], 0.045, 0.045, 7); }
        // face: all eyes and all mouth
        P.tube(S, [[0, 0.82, 0], [0, 1.0, 0]], 0.12);
        P.ball(S, [0, 1.25, 0.03], [0.48, 0.43, 0.42]); P.ball(S, [0, 1.03, 0.12], [0.33, 0.21, 0.28]);
        for (const [s, c] of [[1, Z.eyes[0]], [-1, Z.eyes[1]]]) gaze(P, { x: 0.2, y: 1.29, z: 0.385, w: 0.15, h: 0.18, d: 0.075, yaw: 0.36, iris: c, size: 0.7, lash: INK, flick: 0.45, only: s });
        blush(P, '#ff9a94', 0.33, 1.1, 0.34, 0.08, 0.05); P.bare(() => P.ball('#e9a98c', [0, 1.14, 0.45], [0.03, 0.022, 0.025]));
        P.add(new T.SphereGeometry(1, 16, 7, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#5a1030', [0, 1.075, 0.335], [-0.08, 0, 0], [0.2, 0.19, 0.115]);
        P.bare(() => { P.box('#ffffff', [0, 1.055, 0.435], [0.29, 0.045, 0.04], 0); P.ball('#ff6f8a', [0.02, 0.945, 0.405], [0.1, 0.05, 0.05]); }); P.cone('#ffffff', [0.105, 1.02, 0.43], 0.027, 0.08, [Math.PI, 0, 0], 6);
        P.add(new T.TorusGeometry(0.036, 0.013, 4, 10), M, [-0.12, 0.915, 0.4], [0, -0.3, 0]); P.bare(() => P.ball(M, [0.33, 1.47, 0.32], 0.02));
        for (const s of [1, -1]) { for (const [y, r] of [[1.2, 0.06], [1.05, 0.075]]) P.add(new T.TorusGeometry(r, 0.018, 4, 10), M, [0.485 * s, y, 0.05], [0, 0.6 * s, 0]); P.bare(() => P.tube(Z.hair, [[0.09 * s, 1.52, 0.44], [0.22 * s, 1.57, 0.41], [0.34 * s, 1.52, 0.32]], 0.024, 0.014)); }
        // hair: a long mane in every colour that was in the shop
        P.ball(Z.hair, [0, 1.4, -0.07], [0.54, 0.44, 0.46]);
        P.lathe(Z.hair, [0, 0.5, -0.24], [[0.02, 0], [0.42, 0.04], [0.5, 0.35], [0.48, 0.8], [0.02, 1.15]], [0.05, 0, 0], [1, 1, 0.5]);
        const strand = (c, points, w) => plume(P, c, points, [w * 0.7, w, w * 0.9, w * 0.6, 0.01], { segs: 7, sides: 6 });
        for (const s of [1, -1]) {
          strand(s > 0 ? Z.a : Z.b, [[0.4 * s, 1.6, 0.14], [0.54 * s, 1.3, 0.19], [0.52 * s, 0.95, 0.22], [0.6 * s, 0.66, 0.22], [0.76 * s, 0.5, 0.16]], 0.105);
          strand(Z.hair, [[0.42 * s, 1.55, 0.0], [0.58 * s, 1.2, 0.0], [0.58 * s, 0.8, 0.02], [0.7 * s, 0.48, 0.0], [0.92 * s, 0.4, -0.08]], 0.14);
          strand(s > 0 ? Z.c : Z.a, [[0.36 * s, 1.55, -0.3], [0.5 * s, 1.2, -0.38], [0.5 * s, 0.8, -0.4], [0.62 * s, 0.42, -0.42], [0.84 * s, 0.22, -0.46]], 0.12);
          strand(Z.hair, [[0.22 * s, 1.5, -0.42], [0.28 * s, 1.15, -0.5], [0.4 * s, 0.7, -0.44], [0.45 * s, 0.3, -0.46], [0.55 * s, 0.08, -0.55]], 0.14);
        }
        strand(Z.b, [[0.02, 1.7, -0.36], [0.02, 1.4, -0.53], [-0.03, 1.15, -0.58], [0.05, 0.98, -0.62], [0.0, 0.86, -0.7]], 0.12);
        // choppy fringe
        for (const [c, x, x2, y2, w] of [[Z.hair, 0.0, -0.08, 1.45, 0.1], [Z.a, 0.17, 0.12, 1.47, 0.085], [Z.hair, 0.32, 0.33, 1.42, 0.1], [Z.hair, -0.17, -0.25, 1.46, 0.09], [Z.c, -0.33, -0.4, 1.38, 0.08]]) plume(P, c, [[x * 0.8, 1.76, 0.18], [(x + x2) / 2, 1.68, 0.39], [x2, y2, 0.44 - Math.abs(x2) * 0.3]], [w * 0.8, w, 0.01], { segs: 7, sides: 7 });
        // two horns of hair, wound in stripes
        for (const s of [1, -1]) {
          const horn = [[0.27 * s, 1.68, 0.0], [0.4 * s, 1.92, 0.02], [0.44 * s, 2.18, 0.02], [0.33 * s, 2.44, 0.05]], w = [0.2, 0.185, 0.13, 0.01];
          plume(P, Z.hair, horn, w, { sides: 10, capped: false }); P.bare(() => { for (const [c, from, to] of [[Z.a, 0.3, 0.46], [Z.b, 0.6, 0.77], [Z.c, 0.76, 1]]) plume(P, c, horn, w.map(r => r * 1.07), { segs: 4, sides: 10, from, to, capped: false }); });
          P.add(new T.TorusGeometry(0.19, 0.045, 5, 14), D, [0.3 * s, 1.73, 0.0], [Math.PI / 2, 0.45 * s, 0]);
        }
        return P;
      },
    },
  ];

  const STAND = { hands: [[0.66, 0.3, 0.16], [-0.66, 0.3, 0.16]], feet: [[0.24, -0.72, 0], [-0.24, -0.72, 0]] };
  const standing = c => { const g = new THREE.Group(), b = c.build(STAND).build(); b.position.y = 0.88; g.add(b); return g; };

  const HOLD = { near: 0.96, far: 1.5, clear: 0.45, high: 1.42 };
  /* Racer sitting in a vehicle, ready for the road */
  function driving(c, v) {
    const car = v.build(c.paint, c.trim), rel = p => p.map((x, i) => x - v.seat[i]);
    const body = c.build({ hands: v.grips.map(rel), feet: v.feet.map(rel) }).build();
    body.position.set(...v.seat);
    const root = new THREE.Group(), tilt = new THREE.Group();     // tilt leans, hops and slides; root is placed on the road
    tilt.add(car.group, body); root.add(tilt);
    const view = { root, tilt, body, car, vehicle: v, character: c }, whole = Kit.whole(tilt);
    let up = null, away = false, lifted = false;
    const show = () => { body.visible = !lifted; if (up) up.visible = lifted && !away; };
    view.distant = (far, ringed) => { away = far; whole(far, ringed); show(); };      // draw it as one simple mesh
    /* The same racer holding something up in the left hand. ready() makes it ahead of the race, lift(on) puts it in place of the usual one.
       hand: where, from the hips; out past the widest part of the head, hat, horns or ears */
    view.ready = () => {
      const p = body.children[0].geometry.attributes.position; let wide = 0;
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 1 && p.getY(i) < 2.6 && Math.abs(p.getZ(i)) < 1.2) wide = Math.max(wide, p.getX(i));
      view.hand = [Math.min(HOLD.far, Math.max(HOLD.near, wide + HOLD.clear)), HOLD.high, 0.05];
      up = c.build({ hands: [view.hand, rel(v.grips[1])], feet: v.feet.map(rel) }).build({ shadow: false }); up.position.set(...v.seat); tilt.add(up); show();
    };
    view.lift = on => { if (up && on !== lifted) { lifted = on; show(); } };
    return view;
  }

  globalThis.Characters = { list, standing, driving };
}
