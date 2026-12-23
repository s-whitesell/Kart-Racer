/* The six vehicles. Each build(paint, trim) returns { group, wheels, bars, exhaust }.
   Turning any `steer` or `bars` object is always rotation.y (positive = left): their parents already carry the
   tilt of the steering column or fork, so the game never needs to know the angle. */
{
  const T = THREE, PI = Math.PI, SIDES = [1, -1];
  const DARK = '#2b2d3f', STEEL = '#c9d3e2', GREY = '#6d7488', TYRE = '#26263a', WHITE = '#ffffff', GOLD = '#ffc53d', LAMP = '#fff3b0', TAIL = '#ff3b4a';

  /* ---- shapes the kit does not have ---- */
  // low-poly ball for small details
  const orb = (k, c, p, s, r) => k.add(new T.SphereGeometry(1, 12, 8), c, p, r, s);
  // tube with cheap round ends, for bars and pipes
  function pipe(k, c, points, radius, segs = 12) {
    const curve = new T.CatmullRomCurve3(points.map(q => new T.Vector3(...q)));
    k.add(new T.TubeGeometry(curve, segs, radius, 8), c);
    for (const q of [points[0], points[points.length - 1]]) k.add(new T.SphereGeometry(radius, 8, 6), c, q);
  }
  // body skin through cross-sections ordered back to front: [z, centreY, halfWidth, halfHeight, squareness (2 = ellipse)]
  function loft(k, c, sections, p, r, sides = 20) {
    const pos = [], idx = [], ring = ([z, y, w, h, e = 2.6]) => {
      for (let j = 0; j < sides; j++) {
        const a = j / sides * PI * 2, x = Math.cos(a), s = Math.sin(a);
        pos.push(w * Math.sign(x) * Math.abs(x) ** (2 / e), y + h * Math.sign(s) * Math.abs(s) ** (2 / e), z);
      }
    };
    sections.forEach(ring);
    for (let i = 0; i < sections.length - 1; i++) for (let j = 0; j < sides; j++) {
      const a = i * sides + j, b = i * sides + (j + 1) % sides;
      idx.push(a, b, a + sides, b, b + sides, a + sides);
    }
    for (const end of [0, sections.length - 1]) {
      const s = sections[end], base = pos.length / 3;
      ring(s); pos.push(0, s[1], s[0]);
      for (let j = 0; j < sides; j++) { const a = base + j, b = base + (j + 1) % sides; idx.push(base + sides, ...(end ? [a, b] : [b, a])); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return k.add(g, c, p, r);
  }
  // curved mudguard strip over a wheel; angles from straight up, positive towards the front
  function arch(k, c, p, radius, width, from, to, thick = 0.07, segs = 12) {
    const w = width / 2, corners = [[w, radius], [w, radius + thick], [-w, radius + thick], [-w, radius]], pos = [], idx = [];
    const put = ([x, rad], a) => pos.push(x, Math.cos(a) * rad, Math.sin(a) * rad);
    for (let e = 0; e < 4; e++) for (let i = 0; i <= segs; i++) {
      const a = from + (to - from) * i / segs, n = pos.length / 3;
      put(corners[e], a); put(corners[(e + 1) % 4], a);
      if (i < segs) idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
    for (const a of [from, to]) { const n = pos.length / 3; corners.forEach(q => put(q, a)); idx.push(...(a === to ? [n, n + 1, n + 2, n, n + 2, n + 3] : [n, n + 2, n + 1, n, n + 3, n + 2])); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return k.add(g, c, p);
  }
  const plainBox = (k, c, p, size, r) => k.add(new T.BoxGeometry(...size), c, p, r);

  /* Tyre, rim, contrasting spokes and hub; axle along x */
  function wheelModel(radius, width, { rim = WHITE, spoke = GREY, hub = spoke, spokes = 5, rimSize = 0.62, knobs = 0, fat = 0.4 } = {}) {
    const k = new Kit.Parts(), h = width / 2, inner = radius * rimSize, r = knobs ? radius * 0.92 : radius, soft = Math.min(h, radius * fat);
    k.lathe(TYRE, [0, 0, 0], [[inner, -h * 0.8], [inner + 0.02, -h], [r - soft * 0.6, -h], [r - soft * 0.12, -h + soft * 0.4], [r, 0], [r - soft * 0.12, h - soft * 0.4], [r - soft * 0.6, h], [inner + 0.02, h], [inner, h * 0.8]], [0, 0, PI / 2]);
    k.cyl(rim, [0, 0, 0], inner, inner, width * 0.84, [0, 0, PI / 2], 24);
    for (let i = 0; i < spokes; i++) {
      const a = i / spokes * PI * 2, d = inner * 0.5;
      plainBox(k, spoke, [0, Math.cos(a) * d, Math.sin(a) * d], [width * 0.98, inner * 0.84, inner * 0.24], [a, 0, 0]);
    }
    k.cyl(hub, [0, 0, 0], inner * 0.3, inner * 0.3, width * 1.12, [0, 0, PI / 2], 12);
    for (let i = 0; i < knobs; i++) {
      const a = i / knobs * PI * 2;
      for (const s of SIDES) {
        const b = a + (s > 0 ? PI / knobs : 0);
        plainBox(k, DARK, [s * h * 0.52, Math.cos(b) * radius * 0.93, Math.sin(b) * radius * 0.93], [h * 0.92, radius * 0.2, radius * 0.24], [b, 0, 0]);
      }
    }
    return k.build();
  }
  // Mount a wheel at p under parent; front wheels get a steer pivot
  function addWheel(parent, p, radius, width, front, look) {
    const spin = new T.Group(); spin.add(wheelModel(radius, width, look));
    let steer = null;
    if (front) { steer = new T.Group(); steer.position.set(...p); steer.add(spin); parent.add(steer); }
    else { spin.position.set(...p); parent.add(spin); }
    return { spin, steer, radius };
  }
  // four wheels: [halfTrack, z, radius, width] front and rear
  function fourWheels(group, front, rear, look) {
    return [[front, true], [rear, false]].flatMap(([[x, z, r, w], steers]) => SIDES.map(s => addWheel(group, [s * x, r, z], r, w, steers, look)));
  }
  // A pivot whose local y axis leans back by `lean`
  function leaningPivot(group, p, lean) {
    const holder = new T.Group(), pivot = new T.Group();
    holder.position.set(...p); holder.rotation.x = -lean; holder.add(pivot); group.add(holder);
    return pivot;
  }
  function steeringWheel(group, p, radius, c, hub, spokes = 3) {
    const pivot = leaningPivot(group, p, 0.85), k = new Kit.Parts();
    k.add(new T.TorusGeometry(radius, 0.05, 8, 22), c, [0, 0, 0], [PI / 2, 0, 0]);
    for (let i = 0; i < spokes; i++) { const a = i / spokes * PI * 2; plainBox(k, STEEL, [Math.sin(a) * radius / 2, 0, Math.cos(a) * radius / 2], [0.07, 0.04, radius], [0, a, 0]); }
    k.cyl(hub, [0, 0.01, 0], 0.09, 0.11, 0.09, [0, 0, 0], 12);
    pivot.add(k.build());
    return pivot;
  }
  // Bike front end: one steer pivot in the fork line holding fork legs and wheel. head = top of fork, axle = wheel centre
  function fork(group, head, axle, radius, width, look, draw) {
    const dy = head[1] - axle[1], dz = axle[2] - head[2], length = Math.hypot(dy, dz), lean = Math.atan2(dz, dy);
    const steer = leaningPivot(group, head, lean), k = new Kit.Parts(), spin = new T.Group();
    draw(k, length); steer.add(k.build());
    spin.add(wheelModel(radius, width, look)); spin.position.y = -length; steer.add(spin);
    return { spin, steer, radius };
  }

  /* ---- 1. Go-Getter: open go-kart ---- */
  function goGetter(paint, trim) {
    const group = new T.Group(), k = new Kit.Parts();
    k.box(DARK, [0, 0.34, 0.05], [1.05, 0.14, 2.7], 0.06);
    for (const z of [1.08, -1.02]) k.cyl(STEEL, [0, z > 0 ? 0.36 : 0.44, z], 0.07, 0.07, 1.7, [0, 0, PI / 2], 10);
    // nose fairing and the round bumper
    loft(k, paint, [[0.78, 0.5, 0.42, 0.14], [1.0, 0.56, 0.48, 0.2], [1.35, 0.5, 0.44, 0.19], [1.6, 0.44, 0.3, 0.12]]);
    k.cyl(WHITE, [0, 0.71, 1.27], 0.2, 0.2, 0.05, [0.3, 0, 0], 18);
    pipe(k, trim, [[0.94, 0.4, 1.5], [0.72, 0.42, 1.6], [0.3, 0.42, 1.66], [-0.3, 0.42, 1.66], [-0.72, 0.42, 1.6], [-0.94, 0.4, 1.5]], 0.14, 18);
    for (const s of SIDES) {
      loft(k, paint, [[-0.6, 0.44, 0.17, 0.17], [-0.45, 0.47, 0.23, 0.23], [0.4, 0.47, 0.23, 0.23], [0.66, 0.42, 0.14, 0.13]], [s * 0.82, 0, 0]);
      k.box(trim, [s * 1.045, 0.48, -0.05], [0.05, 0.12, 0.75], 0.02);
      plainBox(k, STEEL, [s * 0.26, 0.5, 0.72], [0.2, 0.26, 0.05], [-0.5, 0, 0]);
    }
    // bucket seat: low back, so the driver stays in view
    k.box(trim, [0, 0.5, -0.25], [0.86, 0.18, 0.72], 0.08);
    k.box(trim, [0, 0.8, -0.66], [0.86, 0.56, 0.16], 0.07, [-0.22, 0, 0]);
    pipe(k, GREY, [[0, 0.45, 0.95], [0, 0.98, 0.56]], 0.05, 2);
    // engine: finned block, air filter, belt cover, twin pipes
    k.box(GREY, [0, 0.62, -1.18], [0.74, 0.46, 0.58], 0.08);
    for (let i = 0; i < 4; i++) k.box(STEEL, [0, 0.9 + i * 0.085, -1.12], [0.5, 0.045, 0.46], 0.02);
    k.cyl(paint, [0, 1.25, -1.12], 0.17, 0.19, 0.12, [0, 0, 0], 16);
    k.cyl(GOLD, [-0.42, 0.62, -1.18], 0.19, 0.19, 0.1, [0, 0, PI / 2], 16);
    const exhaust = SIDES.map(s => {
      pipe(k, STEEL, [[s * 0.2, 0.6, -1.4], [s * 0.3, 0.6, -1.58], [s * 0.35, 0.76, -1.62], [s * 0.39, 1.24, -1.64]], 0.085);
      k.cyl(trim, [s * 0.372, 1.0, -1.632], 0.13, 0.13, 0.34, [0, 0, -s * 0.08], 14);
      k.cyl(DARK, [s * 0.395, 1.33, -1.642], 0.08, 0.08, 0.02, [0, 0, -s * 0.08], 12);
      return [s * 0.395, 1.36, -1.645];
    });
    group.add(k.build());
    return { group, wheels: fourWheels(group, [0.88, 1.08, 0.36, 0.36], [0.86, -1.02, 0.44, 0.46], { hub: trim }), bars: steeringWheel(group, [0, 1.02, 0.54], 0.33, DARK, trim), exhaust };
  }

  /* ---- 2. Bubble Tub: clawfoot bath ---- */
  function bubbleTub(paint, trim) {
    const group = new T.Group(), k = new Kit.Parts();
    // rims sweep up at the back, like a slipper bath
    const sweep = (g, zs) => {
      const a = g.attributes.position;
      for (let i = 0; i < a.count; i++) { const z = a.getZ(i) * zs, y = a.getY(i), up = Math.max(0, -z - 0.2) * Math.max(0, y - 0.5) * 0.42; a.setXYZ(i, a.getX(i), y + up, z - up * 0.35); }
      g.computeVertexNormals(); return g;
    };
    const shell = pts => new T.LatheGeometry(pts.map(q => new T.Vector2(...q)), 28);
    k.add(sweep(shell([[0.001, 0.4], [0.45, 0.42], [0.66, 0.54], [0.78, 0.8], [0.84, 1.12]]), 1.72), paint);
    k.add(sweep(shell([[0.82, 1.08], [0.92, 1.1], [0.95, 1.17], [0.91, 1.23], [0.82, 1.22], [0.76, 1.1]]), 1.66), trim);
    k.add(sweep(shell([[0.78, 1.14], [0.7, 0.8], [0.55, 0.6], [0.001, 0.56]]), 1.68), '#dff4ff');
    k.add(new T.TorusGeometry(0.8, 0.045, 6, 30), GOLD, [0, 0.82, 0], [PI / 2, 0, 0], [1, 1.71, 1]);
    // claw feet reach down to the wheels
    for (const s of SIDES) for (const z of [0.88, -0.88]) {
      pipe(k, GOLD, [[s * 0.5, 0.62, z * 0.92], [s * 0.72, 0.56, z], [s * 0.66, 0.3, z * 1.02]], 0.1, 8);
      orb(k, GOLD, [s * 0.62, 0.6, z * 0.95], [0.18, 0.16, 0.2]);
    }
    k.box('#dff4ff', [0, 0.66, -0.3], [0.8, 0.16, 0.7], 0.07);
    // foam heaped at the nose and spilling over the sides, plus loose bubbles
    const foam = [[0, 1.2, 1.12, 0.3], [0.32, 1.18, 1.0, 0.26], [-0.34, 1.2, 0.98, 0.28], [0.56, 1.18, 0.7, 0.24], [-0.58, 1.17, 0.68, 0.23], [0.74, 1.2, 0.36, 0.2], [-0.76, 1.2, 0.3, 0.2],
      [0.16, 1.4, 0.98, 0.2], [-0.18, 1.38, 1.05, 0.18], [0.82, 1.0, 0.52, 0.17], [0.88, 0.82, 0.44, 0.12], [-0.84, 1.02, 0.1, 0.15], [0.76, 1.3, -0.5, 0.17], [-0.78, 1.32, -0.62, 0.18], [-0.66, 1.4, -0.82, 0.14]];
    for (const [x, y, z, r] of foam) orb(k, WHITE, [x, y, z], r);
    for (const [x, y, z, r] of [[0.62, 1.5, 0.75, 0.12], [-0.62, 1.48, 0.82, 0.1], [-0.88, 1.36, 0.5, 0.09], [0.9, 1.42, 0.1, 0.08], [0.86, 1.52, -0.62, 0.1]]) {
      orb(k, '#8fdcff', [x, y, z], r); orb(k, WHITE, [x + r * 0.3, y + r * 0.55, z + r * 0.55], r * 0.35);
    }
    // faucet over the nose
    pipe(k, STEEL, [[0, 1.05, 1.62], [0, 1.6, 1.62], [0, 1.84, 1.44], [0, 1.76, 1.2], [0, 1.62, 1.16]], 0.1, 14);
    k.cyl(STEEL, [0, 1.6, 1.16], 0.11, 0.14, 0.12, [0, 0, 0], 12);
    k.cyl(STEEL, [0, 1.36, 1.62], 0.07, 0.07, 0.72, [0, 0, PI / 2], 10);
    for (const s of SIDES) {
      k.cyl(s > 0 ? TAIL : '#2f8cff', [s * 0.4, 1.36, 1.62], 0.07, 0.07, 0.12, [0, 0, PI / 2], 10);
      for (const a of [0, PI / 2]) k.add(new T.CapsuleGeometry(0.05, 0.26, 3, 8), GOLD, [s * 0.37, 1.36, 1.62], [a + PI / 4, 0, 0]);
    }
    pipe(k, STEEL, [[0, 1.0, 1.1], [0, 1.27, 0.56]], 0.05, 2);
    // shower pole, off to one side so it never crosses the driver's back
    pipe(k, STEEL, [[-0.56, 0.95, -1.4], [-0.72, 1.5, -1.62], [-0.78, 2.4, -1.66], [-0.72, 3.2, -1.6], [-0.5, 3.5, -1.42], [-0.3, 3.46, -1.24], [-0.24, 3.3, -1.16]], 0.055, 22);
    k.lathe(trim, [-0.24, 3.06, -1.16], [[0.001, 0], [0.3, 0], [0.31, 0.06], [0.2, 0.14], [0.08, 0.19], [0.06, 0.3]], [-0.15, 0, -0.1]);
    k.cyl(GOLD, [-0.24, 3.05, -1.16], 0.24, 0.24, 0.05, [-0.15, 0, -0.1], 18);
    k.box(GOLD, [-0.64, 1.34, -1.5], [0.2, 0.14, 0.26], 0.05);
    // waste pipes double as exhausts
    const exhaust = SIDES.map(s => {
      pipe(k, STEEL, [[s * 0.3, 0.5, -1.0], [s * 0.36, 0.42, -1.45], [s * 0.36, 0.46, -1.72]], 0.09, 8);
      k.cyl(GOLD, [s * 0.36, 0.46, -1.72], 0.13, 0.13, 0.1, [-PI / 2, 0, 0], 12);
      return [s * 0.36, 0.46, -1.8];
    });
    group.add(k.build());
    return { group, wheels: fourWheels(group, [0.78, 0.92, 0.29, 0.24], [0.78, -0.92, 0.29, 0.24], { rim: GOLD, spoke: WHITE, spokes: 4 }), bars: steeringWheel(group, [0, 1.3, 0.5], 0.33, trim, GOLD, 4), exhaust };
  }

  /* ---- 3. Mudbug: monster buggy ---- */
  function mudbug(paint, trim) {
    const group = new T.Group(), k = new Kit.Parts();
    k.box(DARK, [0, 0.82, 0], [0.7, 0.16, 2.5], 0.06);
    // stubby beetle bonnet, cockpit floor, side sills, tail
    loft(k, paint, [[0.55, 1.12, 0.52, 0.24], [0.8, 1.18, 0.56, 0.3], [1.2, 1.12, 0.54, 0.28], [1.5, 1.0, 0.44, 0.18]]);
    k.box(DARK, [0, 0.95, -0.1], [1.0, 0.14, 1.5], 0.05);
    for (const s of SIDES) {
      loft(k, paint, [[-1.0, 1.12, 0.1, 0.18], [-0.6, 1.12, 0.12, 0.24], [0.3, 1.06, 0.12, 0.18], [0.7, 1.12, 0.1, 0.2]], [s * 0.54, 0, 0]);
      // mudguards: arched strips over each wheel
      for (const z of [1.1, -1.1]) arch(k, paint, [s * 0.84, 0.7, z], 0.8, 0.6, -0.85, 0.85);
    }
    loft(k, paint, [[-1.5, 1.05, 0.38, 0.16], [-1.3, 1.1, 0.46, 0.22], [-0.8, 1.12, 0.48, 0.24]]);
    k.box(trim, [0, 1.38, 1.02], [0.3, 0.1, 0.62], 0.04, [0.12, 0, 0]);
    k.box(trim, [0, 1.1, -0.28], [0.8, 0.16, 0.66], 0.07);
    k.box(trim, [0, 1.36, -0.64], [0.8, 0.46, 0.14], 0.06, [-0.18, 0, 0]);
    // front bull bar with a light bar on top
    for (const s of SIDES) pipe(k, STEEL, [[s * 0.42, 0.75, 1.5], [s * 0.56, 1.1, 1.62], [s * 0.6, 1.5, 1.42], [s * 0.6, 1.72, 1.26]], 0.06);
    k.cyl(STEEL, [0, 1.02, 1.62], 0.06, 0.06, 1.08, [0, 0, PI / 2], 10);
    k.box(DARK, [0, 1.74, 1.24], [1.5, 0.12, 0.14], 0.05);
    for (const x of [-0.57, -0.19, 0.19, 0.57]) {
      k.cyl(DARK, [x, 1.86, 1.25], 0.17, 0.13, 0.16, [PI / 2, 0, 0], 14);
      k.cyl(LAMP, [x, 1.86, 1.34], 0.135, 0.135, 0.04, [PI / 2, 0, 0], 14);
    }
    // low hoop behind the seat
    pipe(k, trim, [[0.56, 0.95, -0.98], [0.56, 1.55, -1.0], [0.42, 1.78, -1.0], [-0.42, 1.78, -1.0], [-0.56, 1.55, -1.0], [-0.56, 0.95, -0.98]], 0.075, 22);
    // axles and coil springs
    for (const z of [1.1, -1.1]) {
      k.cyl(GREY, [0, 0.68, z], 0.09, 0.09, 1.5, [0, 0, PI / 2], 10);
      orb(k, GREY, [0, 0.68, z], 0.2);
      for (const s of SIDES) for (let i = 0; i < 4; i++) k.add(new T.TorusGeometry(0.1, 0.028, 5, 10), GOLD, [s * 0.46, 0.76 + i * 0.09, z], [PI / 2, 0, 0]);
    }
    k.box(TAIL, [0, 1.12, -1.51], [0.5, 0.1, 0.05], 0.02);
    pipe(k, GREY, [[0, 1.1, 1.0], [0, 1.6, 0.62]], 0.05, 2);
    const exhaust = SIDES.map(s => {
      pipe(k, STEEL, [[s * 0.3, 0.9, -1.2], [s * 0.36, 0.86, -1.55], [s * 0.38, 0.98, -1.72]], 0.1, 8);
      k.cyl(DARK, [s * 0.385, 1.0, -1.75], 0.12, 0.12, 0.06, [-1.1, 0, 0], 12);
      return [s * 0.385, 1.02, -1.79];
    });
    group.add(k.build());
    const at = [0.84, 1.1, 0.7, 0.54];
    return { group, wheels: fourWheels(group, at, [at[0], -at[1], at[2], at[3]], { hub: trim, spokes: 6, rimSize: 0.5, knobs: 11 }), bars: steeringWheel(group, [0, 1.62, 0.52], 0.34, DARK, trim), exhaust };
  }

  /* ---- 4. Sky Dart: formula racer ---- */
  function skyDart(paint, trim) {
    const group = new T.Group(), k = new Kit.Parts();
    loft(k, DARK, [[-1.6, 0.24, 0.35, 0.06, 5], [-1.0, 0.22, 0.75, 0.06, 5], [0.5, 0.22, 0.7, 0.06, 5], [0.9, 0.22, 0.35, 0.05, 5]]);
    // needle nose and the open cockpit's flanks
    loft(k, paint, [[0.72, 0.55, 0.42, 0.26], [1.0, 0.54, 0.38, 0.25], [1.5, 0.44, 0.27, 0.18], [1.85, 0.34, 0.16, 0.11], [2.14, 0.28, 0.06, 0.05]]);
    loft(k, trim, [[0.98, 0.74, 0.12, 0.07], [1.5, 0.58, 0.09, 0.06], [1.85, 0.41, 0.06, 0.05]]);
    orb(k, trim, [0, 0.28, 2.14], [0.08, 0.07, 0.12]);
    for (const s of SIDES) {
      loft(k, paint, [[-0.7, 0.55, 0.08, 0.24], [0, 0.52, 0.08, 0.22], [0.8, 0.54, 0.08, 0.2]], [s * 0.42, 0, 0]);
      loft(k, paint, [[-1.2, 0.36, 0.1, 0.12], [-0.7, 0.42, 0.24, 0.18], [0.1, 0.46, 0.3, 0.22], [0.36, 0.46, 0.28, 0.21]], [s * 0.72, 0, 0]);
      k.box(DARK, [s * 0.72, 0.46, 0.37], [0.44, 0.28, 0.04], 0.02);
      k.box(trim, [s * 0.74, 0.66, -0.22], [0.3, 0.05, 0.7], 0.02, [-0.06, 0, 0]);
      // wishbones
      pipe(k, GREY, [[s * 0.26, 0.42, 1.55], [s * 0.86, 0.36, 1.25]], 0.035, 2); pipe(k, GREY, [[s * 0.32, 0.42, 0.95], [s * 0.86, 0.36, 1.25]], 0.035, 2);
    }
    k.box(DARK, [0, 0.36, -0.25], [0.66, 0.14, 0.7], 0.05);
    k.box(trim, [0, 0.66, -0.62], [0.62, 0.5, 0.14], 0.06, [-0.3, 0, 0]);
    // tapering engine cover
    loft(k, paint, [[-1.75, 0.42, 0.1, 0.12], [-1.3, 0.52, 0.2, 0.22], [-0.9, 0.6, 0.32, 0.32], [-0.7, 0.58, 0.36, 0.3]]);
    k.cyl(GREY, [0, 0.46, -1.15], 0.07, 0.07, 1.6, [0, 0, PI / 2], 10);
    // front wing: two planes and end plates
    k.box(trim, [0, 0.2, 1.9], [2.1, 0.06, 0.38], 0.03);
    k.box(paint, [0, 0.31, 1.78], [2.02, 0.05, 0.2], 0.02, [-0.35, 0, 0]);
    // rear wing: carried well behind the driver, below shoulder height
    for (const s of SIDES) {
      k.box(paint, [s * 1.05, 0.3, 1.88], [0.07, 0.32, 0.5], 0.03);
      k.box(paint, [s * 0.96, 0.98, -1.68], [0.08, 0.58, 0.64], 0.035);
      k.box(DARK, [s * 0.2, 0.74, -1.68], [0.06, 0.6, 0.24], 0.025, [0.12, 0, 0]);
    }
    k.box(trim, [0, 1.06, -1.64], [1.86, 0.07, 0.46], 0.03, [0.1, 0, 0]);
    k.box(paint, [0, 1.2, -1.86], [1.86, 0.06, 0.24], 0.025, [0.5, 0, 0]);
    k.box(TAIL, [0, 0.36, -1.76], [0.16, 0.1, 0.06], 0.02);
    pipe(k, GREY, [[0, 0.58, 0.8], [0, 0.88, 0.58]], 0.045, 2);
    const exhaust = SIDES.map(s => {
      pipe(k, STEEL, [[s * 0.24, 0.5, -1.2], [s * 0.3, 0.52, -1.6], [s * 0.3, 0.55, -1.84]], 0.075, 8);
      k.cyl(DARK, [s * 0.3, 0.55, -1.86], 0.09, 0.09, 0.04, [-PI / 2, 0, 0], 12);
      return [s * 0.3, 0.55, -1.9];
    });
    group.add(k.build());
    return { group, wheels: fourWheels(group, [0.9, 1.25, 0.37, 0.34], [0.86, -1.15, 0.47, 0.48], { rim: GOLD, spoke: DARK, spokes: 6, rimSize: 0.56 }), bars: steeringWheel(group, [0, 0.9, 0.56], 0.31, DARK, trim), exhaust };
  }

  /* ---- 5. Wasp: sport bike ---- */
  function wasp(paint, trim) {
    const group = new T.Group(), k = new Kit.Parts(), look = { spoke: DARK, rim: STEEL, hub: GOLD, spokes: 5, rimSize: 0.66, fat: 0.5 };
    // beaked fairing wrapping the front, belly pan, tank
    loft(k, paint, [[0.42, 1.12, 0.24, 0.2], [0.7, 1.16, 0.34, 0.28], [1.0, 1.14, 0.3, 0.24], [1.32, 1.04, 0.17, 0.13], [1.62, 0.94, 0.03, 0.03]]);
    loft(k, '#8fe3ff', [[0.72, 1.5, 0.2, 0.05], [0.86, 1.42, 0.2, 0.12], [1.1, 1.3, 0.15, 0.09], [1.26, 1.2, 0.06, 0.04]]);
    for (const s of SIDES) {
      loft(k, LAMP, [[-0.16, 0, 0.03, 0.03, 2], [0, 0, 0.05, 0.065, 2], [0.18, 0, 0.02, 0.02, 2]], [s * 0.17, 1.06, 1.26], [0.3, -s * 0.42, 0]);
      loft(k, trim, [[-0.45, 0.62, 0.02, 0.05], [0, 0.72, 0.045, 0.2], [0.42, 0.92, 0.045, 0.2], [0.7, 1.02, 0.02, 0.06]], [s * 0.3, 0, 0.1]);
      k.box(DARK, [s * 0.34, 0.5, -0.12], [0.22, 0.06, 0.13], 0.02);
      k.box(GREY, [s * 0.2, 0.52, -0.62], [0.08, 0.14, 0.95], 0.03, [0.05, 0, 0]);
    }
    loft(k, paint, [[-0.35, 0.5, 0.16, 0.1], [0, 0.46, 0.22, 0.16], [0.4, 0.54, 0.22, 0.17], [0.66, 0.7, 0.1, 0.1]]);
    k.box(GREY, [0, 0.72, 0.05], [0.42, 0.4, 0.62], 0.1);
    loft(k, paint, [[-0.18, 1.02, 0.16, 0.12], [0.05, 1.12, 0.25, 0.2], [0.35, 1.18, 0.27, 0.2], [0.58, 1.14, 0.2, 0.14]]);
    // stinger tail sweeping up to a point
    loft(k, DARK, [[-0.6, 1.06, 0.18, 0.09], [-0.3, 1.0, 0.2, 0.09], [0.0, 1.0, 0.15, 0.08]]);
    loft(k, paint, [[-1.62, 1.66, 0.02, 0.02], [-1.3, 1.44, 0.09, 0.07], [-0.95, 1.2, 0.17, 0.12], [-0.6, 1.02, 0.22, 0.15], [-0.2, 0.9, 0.16, 0.1]]);
    loft(k, trim, [[-1.42, 1.4, 0.03, 0.02], [-1.1, 1.18, 0.1, 0.05], [-0.7, 0.92, 0.12, 0.07]]);
    k.box(TAIL, [0, 1.36, -1.36], [0.16, 0.06, 0.05], 0.02, [0.6, 0, 0]);
    const tip = [-0.33, 0.74, -1.28];
    pipe(k, STEEL, [[-0.2, 0.42, 0.2], [-0.27, 0.36, -0.3], [-0.31, 0.5, -0.7]], 0.06, 8);
    k.cyl(STEEL, [-0.32, 0.62, -0.96], 0.12, 0.09, 0.62, [-1.16, 0, 0], 14);
    k.cyl(DARK, [-0.33, 0.74, -1.25], 0.085, 0.085, 0.04, [-1.16, 0, 0], 12);
    group.add(k.build());

    const head = [0, 1.28, 0.62], front = fork(group, head, [0, 0.5, 1.08], 0.5, 0.26, look, (f, len) => {
      for (const s of SIDES) { f.cyl(GOLD, [s * 0.2, -len * 0.52, 0], 0.05, 0.05, len * 1.0, [0, 0, 0], 10); f.cyl(STEEL, [s * 0.165, -len, 0], 0.17, 0.17, 0.03, [0, 0, PI / 2], 16); }
      arch(f, paint, [0, -len, 0], 0.54, 0.27, -0.9, 0.55, 0.04);
    });
    const bars = leaningPivot(group, [0, 1.34, 0.6], 0.2), b = new Kit.Parts();
    pipe(b, DARK, [[0.42, 0.1, -0.1], [0.22, 0.06, 0], [0, 0.04, 0.02], [-0.22, 0.06, 0], [-0.42, 0.1, -0.1]], 0.05, 10);
    for (const s of SIDES) b.cyl(trim, [s * 0.38, 0.09, -0.08], 0.065, 0.065, 0.16, [0, s * 0.45, PI / 2], 10);
    bars.add(b.build());
    return { group, wheels: [front, addWheel(group, [0, 0.52, -0.98], 0.52, 0.34, false, look)], bars, exhaust: [tip] };
  }

  /* ---- 6. Long Haul: chopper ---- */
  function longHaul(paint, trim) {
    const group = new T.Group(), k = new Kit.Parts();
    const head = [0, 1.22, 0.62], axle = [0, 0.52, 1.74];
    // backbone and cradle
    pipe(k, trim, [[0, 1.16, 0.66], [0, 0.98, 0.2], [0, 0.66, -0.4], [0, 0.56, -0.95]], 0.075, 14);
    pipe(k, trim, [[0, 1.08, 0.68], [0, 0.6, 0.62], [0, 0.32, 0.4], [0, 0.32, -0.3], [0, 0.5, -0.9]], 0.065, 16);
    // teardrop tank
    loft(k, paint, [[-0.2, 0.92, 0.08, 0.06, 2], [0, 0.98, 0.2, 0.13, 2], [0.28, 1.1, 0.3, 0.2, 2], [0.5, 1.18, 0.27, 0.19, 2], [0.66, 1.22, 0.12, 0.1, 2]]);
    for (const s of SIDES) k.add(new T.SphereGeometry(1, 12, 8), trim, [s * 0.25, 1.12, 0.32], [0.35, 0, 0], [0.07, 0.08, 0.2]);
    k.cyl(GOLD, [0, 1.31, 0.32], 0.07, 0.07, 0.05, [-0.3, 0, 0], 12);
    // V-twin
    k.box(GREY, [0, 0.46, 0.08], [0.42, 0.3, 0.62], 0.1);
    for (const lean of [0.5, -0.5]) for (let i = 0; i < 4; i++) k.cyl(i === 3 ? GOLD : STEEL, [0, 0.62 + i * 0.075, 0.08 + Math.sign(lean) * (0.12 + i * 0.045)], 0.17, 0.17, 0.045, [lean, 0, 0], 14);
    k.cyl(GOLD, [0.27, 0.5, 0.05], 0.14, 0.14, 0.1, [0, 0, PI / 2], 14);
    // scooped saddle, rear mudguard, slim backrest hoop
    k.box(DARK, [0, 0.8, -0.4], [0.5, 0.13, 0.62], 0.06, [0.05, 0, 0]);
    k.box(DARK, [0, 0.92, -0.72], [0.44, 0.2, 0.13], 0.06, [-0.35, 0, 0]);
    arch(k, paint, [0, 0.54, -1.02], 0.6, 0.54, -1.75, 0.85, 0.07, 18);
    pipe(k, STEEL, [[0.3, 0.6, -1.05], [0.28, 1.3, -1.2], [0.17, 1.72, -1.34], [0, 1.84, -1.38], [-0.17, 1.72, -1.34], [-0.28, 1.3, -1.2], [-0.3, 0.6, -1.05]], 0.045, 24);
    k.box(TAIL, [0, 0.78, -1.67], [0.24, 0.13, 0.08], 0.03);
    for (const s of SIDES) k.cyl(DARK, [s * 0.36, 0.42, 0.42], 0.055, 0.055, 0.3, [0, 0, PI / 2], 10);
    // stacked fishtail exhausts, one per side
    const exhaust = SIDES.map(s => {
      pipe(k, STEEL, [[s * 0.16, 0.66, 0.3], [s * 0.36, 0.5, 0.26], [s * 0.4, 0.3, 0.02], [s * 0.41, 0.3, -0.6]], 0.075, 12);
      k.cyl(STEEL, [s * 0.42, 0.42, -1.08], 0.15, 0.09, 1.1, [-1.33, 0, 0], 14);
      k.cyl(GOLD, [s * 0.42, 0.55, -1.6], 0.17, 0.15, 0.08, [-1.33, 0, 0], 14);
      k.cyl(DARK, [s * 0.42, 0.56, -1.645], 0.12, 0.12, 0.03, [-1.33, 0, 0], 12);
      return [s * 0.42, 0.57, -1.68];
    });
    group.add(k.build());

    const front = fork(group, head, axle, 0.52, 0.2, { spoke: STEEL, rim: DARK, spokes: 8, rimSize: 0.72 }, (f, len) => {
      for (const s of SIDES) f.cyl(STEEL, [s * 0.17, -len / 2 + 0.06, 0], 0.05, 0.06, len + 0.2, [0, 0, 0], 10);
      for (const y of [0.1, -0.24]) f.box(trim, [0, y, 0], [0.46, 0.09, 0.17], 0.04);
    });
    const lamp = new Kit.Parts();
    lamp.cyl(STEEL, [0, 0, 0], 0.19, 0.1, 0.24, [PI / 2, 0, 0], 16); lamp.cyl(LAMP, [0, 0, 0.13], 0.155, 0.155, 0.04, [PI / 2, 0, 0], 16);
    const lampGroup = lamp.build(); lampGroup.position.set(0, 1.28, 0.98); group.add(lampGroup);
    // tall bars rise from the headstock, then drop back to the hands
    const bars = leaningPivot(group, [0, 1.3, 0.6], 0), b = new Kit.Parts();
    pipe(b, STEEL, [[0.47, 0.18, -0.24], [0.46, 0.32, -0.06], [0.42, 0.52, 0.06], [0.28, 0.4, 0.05], [0.16, 0.06, 0], [0, 0, 0], [-0.16, 0.06, 0], [-0.28, 0.4, 0.05], [-0.42, 0.52, 0.06], [-0.46, 0.32, -0.06], [-0.47, 0.18, -0.24]], 0.048, 40);
    for (const s of SIDES) b.cyl(trim, [s * 0.47, 0.2, -0.21], 0.07, 0.07, 0.2, [0.75, 0, 0], 10);
    bars.add(b.build());
    return { group, wheels: [front, addWheel(group, [0, 0.54, -1.02], 0.54, 0.46, false, { spoke: STEEL, rim: DARK, spokes: 8, rimSize: 0.58 })], bars, exhaust };
  }

  const pair = (x, y, z) => [[x, y, z], [-x, y, z]];
  const entry = (id, name, kind, blurb, [speed, accel, handling, weight], seat, grips, feet, build) =>
    ({ id, name, kind, blurb, stats: { speed, accel, handling, weight }, seat, grips: pair(...grips), feet: pair(...feet), build });

  globalThis.Vehicles = {
    list: [
      entry('gogetter', 'Go-Getter', 'kart', 'Good at everything. A classic for a reason.', [1, 1, 1, 1], [0, 0.6, -0.25], [0.33, 1.02, 0.52], [0.26, 0.5, 0.64], goGetter),
      entry('bubble', 'Bubble Tub', 'kart', 'Squeaky clean and first off the line.', [0.985, 1.1, 1.02, 0.9], [0, 0.78, -0.3], [0.33, 1.3, 0.48], [0.26, 0.74, 0.5], bubbleTub),
      entry('mudbug', 'Mudbug', 'kart', 'Big wheels, big bumps, hard to push around.', [0.99, 0.95, 0.95, 1.4], [0, 1.2, -0.27], [0.34, 1.62, 0.5], [0.26, 1.08, 0.5], mudbug),
      entry('dart', 'Sky Dart', 'kart', 'Slow to launch, then very hard to catch.', [1.04, 0.88, 0.97, 1], [0, 0.45, -0.22], [0.31, 0.9, 0.54], [0.22, 0.42, 0.62], skyDart),
      entry('wasp', 'Wasp', 'bike', 'Light and nimble, with a sting in its tail.', [1.01, 1.05, 1.1, 0.75], [0, 1.08, -0.3], [0.4, 1.44, 0.5], [0.35, 0.57, -0.1], wasp),
      entry('longhaul', 'Long Haul', 'bike', 'A laid-back cruiser with a mighty top speed.', [1.03, 0.92, 0.92, 0.9], [0, 0.88, -0.38], [0.47, 1.5, 0.38], [0.36, 0.5, 0.42], longHaul),
    ],
  };
}
