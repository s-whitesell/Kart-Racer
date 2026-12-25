/* The vehicles. Each build(paint, trim) returns { group, wheels, bars, exhaust }.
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
  // Mount a wheel at p under parent; front wheels get a steer pivot. look.model draws a wheel of another kind
  function addWheel(parent, p, radius, width, front, look) {
    const spin = new T.Group(); spin.add((look.model || wheelModel)(radius, width, look));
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
    spin.add((look.model || wheelModel)(radius, width, look)); spin.position.y = -length; steer.add(spin);
    return { spin, steer, radius };
  }

  /* ---- Go-Getter: open go-kart ---- */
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

  /* ---- Mudbug: monster buggy ---- */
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

  /* ---- Sky Dart: formula racer ---- */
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

  /* ---- Wasp: sport bike ---- */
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

  /* ---- Long Haul: chopper ---- */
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

  /* Flat plate cut to an outline of [x, z] points, from y up to y + h. hole: another outline to leave open */
  function plate(k, c, points, y, h, hole) {
    const flat = pts => pts.map(q => new T.Vector2(...q)), shape = new T.Shape(flat(points));
    if (hole) shape.holes.push(new T.Path(flat(hole)));
    return k.add(new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }), c, [0, y + h, 0], [PI / 2, 0, 0]);
  }
  const mirrored = half => [...half, ...half.map(([x, z]) => [-x, z]).reverse()];
  function handlebar(group, p, lean, colour, grip, half = 0.4, up = 0.1) {
    const bars = leaningPivot(group, p, lean), b = new Kit.Parts();
    pipe(b, colour, [[half + 0.02, up, -0.1], [half * 0.5, up * 0.6, 0], [0, 0.02, 0.02], [-half * 0.5, up * 0.6, 0], [-half - 0.02, up, -0.1]], 0.05, 10);
    for (const s of SIDES) b.cyl(grip, [s * half, up - 0.005, -0.09], 0.068, 0.068, 0.17, [0, s * 0.45, PI / 2], 10);
    bars.add(b.build()); return bars;
  }

  /* ---- Last Ride: coffin hot rod ---- */
  function lastRide(paint, trim) {
    const group = new T.Group(), k = new Kit.Parts(), WOOD = '#4a3040', QUILT = '#e8475f';
    const outline = g => mirrored([[0.36 - g, 1.62 - g], [0.76 - g, -0.5], [0.5 - g, -1.36 + g]]);
    plate(k, WOOD, outline(0), 0.4, 0.12);
    plate(k, paint, outline(0), 0.5, 0.42, outline(0.1));
    plate(k, trim, outline(-0.05), 0.9, 0.08, outline(0.13));
    plate(k, QUILT, outline(0.1), 0.5, 0.06);
    for (const s of SIDES) for (let i = 0; i < 4; i++) orb(k, QUILT, [s * (0.51 + i * 0.05), 0.86, 0.42 - i * 0.28], [0.1, 0.13, 0.15]);
    // the closed half of the lid, with the engine coming up through it
    plate(k, paint, mirrored([[0.41, 1.67], [0.6, 0.66]]), 0.96, 0.09);
    k.box(GREY, [0, 1.08, 1.05], [0.46, 0.18, 0.62], 0.05);
    for (const s of SIDES) { k.box(trim, [s * 0.27, 1.13, 1.05], [0.2, 0.14, 0.62], 0.05, [0, 0, -s * 0.6]); for (let i = 0; i < 3; i++) pipe(k, STEEL, [[s * 0.3, 1.1, 1.25 - i * 0.2], [s * 0.6, 1.0, 1.2 - i * 0.2], [s * 0.72, 0.75, 1.0 - i * 0.2]], 0.05, 6); }
    k.box(STEEL, [0, 1.26, 1.05], [0.32, 0.2, 0.5], 0.06);
    k.box(DARK, [0, 1.43, 1.1], [0.42, 0.2, 0.36], 0.07); k.box(TAIL, [0, 1.44, 1.285], [0.32, 0.1, 0.03], 0.01);
    // brass handles and a skull for a bonnet mascot
    for (const s of SIDES) for (const z of [0.25, -0.35]) pipe(k, GOLD, [[s * (0.63 - z * 0.19), 0.76, z + 0.17], [s * (0.75 - z * 0.19), 0.7, z + 0.1], [s * (0.75 - z * 0.19), 0.7, z - 0.1], [s * (0.67 - z * 0.19), 0.76, z - 0.17]], 0.035, 8);
    orb(k, '#fff3d8', [0, 0.8, 1.7], [0.19, 0.18, 0.17]); k.box('#fff3d8', [0, 0.63, 1.73], [0.2, 0.14, 0.18], 0.04);
    k.bare(() => { for (const s of SIDES) orb(k, DARK, [s * 0.075, 0.81, 1.83], [0.055, 0.065, 0.05]); for (const x of [-0.045, 0.045]) plainBox(k, DARK, [x, 0.62, 1.825], [0.015, 0.09, 0.01]); });
    // lanterns
    for (const s of SIDES) { k.cyl(DARK, [s * 0.5, 0.86, 1.52], 0.1, 0.12, 0.05, [0, 0, 0], 8).cyl(LAMP, [s * 0.5, 0.99, 1.52], 0.085, 0.085, 0.22, [0, 0, 0], 8).cone(DARK, [s * 0.5, 1.16, 1.52], 0.14, 0.14, [0, 0, 0], 8); }
    k.box(QUILT, [0, 0.58, -0.25], [0.84, 0.14, 0.72], 0.06);
    // headstone at the driver's back
    const stone = new T.Shape(); stone.moveTo(-0.4, 0); stone.lineTo(0.4, 0); stone.lineTo(0.4, 0.42); stone.absarc(0, 0.42, 0.4, 0, PI); stone.lineTo(-0.4, 0);
    k.add(new T.ExtrudeGeometry(stone, { depth: 0.16, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 8 }).translate(0, 0, -0.08), '#aeb6c6', [0, 0.72, -1.0], [-0.1, 0, 0]);
    k.bare(() => { const q = (x, y, w, h) => plainBox(k, DARK, [x, y, -1.15 - (y - 1.1) * 0.1], [w, h, 0.04], [-0.1, 0, 0]);
      for (const x of [0.22, -0.02, -0.12]) q(x, 1.16, 0.04, 0.24);                                        // R I P, read from behind
      q(0.15, 1.26, 0.14, 0.04); q(0.15, 1.16, 0.14, 0.04); q(0.1, 1.21, 0.04, 0.1); plainBox(k, DARK, [0.125, 1.09, -1.149], [0.045, 0.14, 0.04], [-0.1, 0, -0.5]);
      q(-0.19, 1.26, 0.14, 0.04); q(-0.19, 1.16, 0.14, 0.04); q(-0.24, 1.21, 0.04, 0.1); });
    k.cyl(STEEL, [0, 0.5, -1.05], 0.08, 0.08, 1.7, [0, 0, PI / 2], 10); k.cyl(STEEL, [0, 0.36, 1.3], 0.06, 0.06, 1.6, [0, 0, PI / 2], 10);
    // organ pipes
    const exhaust = SIDES.map(s => { [1.45, 1.2, 0.95].forEach((y, i) => { const x = s * (0.64 - i * 0.16); k.cyl(GOLD, [x, (0.55 + y) / 2, -1.42 - i * 0.03], 0.08, 0.08, y - 0.55, [-0.12, 0, 0], 10); k.cyl(DARK, [x, y + 0.01, -1.42 - i * 0.03 - (y - 0.55) * 0.06], 0.06, 0.06, 0.02, [-0.12, 0, 0], 8); }); return [s * 0.48, 1.2, -1.52]; });
    pipe(k, GREY, [[0, 0.98, 0.7], [0, 1.06, 0.55]], 0.05, 2);
    group.add(k.build());
    return { group, wheels: fourWheels(group, [0.88, 1.3, 0.36, 0.2], [0.94, -1.05, 0.56, 0.5], { rim: trim, spoke: DARK, spokes: 6, rimSize: 0.58 }), bars: steeringWheel(group, [0, 1.12, 0.54], 0.32, DARK, GOLD), exhaust };
  }

  /* ---- Switchback: open off-roader ---- */
  function switchback(paint, trim) {
    const group = new T.Group(), k = new Kit.Parts(), along = [PI / 2, 0, 0], across = [0, 0, PI / 2], CANVAS = '#c9a56a', RUBBER = '#33354a';
    // ladder frame, axles, leaf springs
    for (const s of SIDES) plainBox(k, DARK, [s * 0.36, 0.52, 0], [0.12, 0.14, 3.3]);
    for (const z of [1.14, -1.1]) {
      k.cyl(GREY, [0, 0.5, z], 0.08, 0.08, 1.6, across, 10); orb(k, GREY, [0.12, 0.5, z], 0.17);
      for (const s of SIDES) pipe(k, STEEL, [[s * 0.42, 0.56, z - 0.42], [s * 0.42, 0.44, z], [s * 0.42, 0.56, z + 0.42]], 0.035, 6);
    }
    // tub: flat sides cut low where the doors would be
    k.box(paint, [0, 0.66, -0.4], [1.3, 0.16, 2.0], 0.04);
    for (const s of SIDES) {
      plate(k, paint, [[-1.42, 0.62], [-1.42, 1.1], [-0.62, 1.1], [-0.5, 0.86], [0.3, 0.86], [0.46, 1.12], [0.66, 1.12], [0.66, 0.62]], 0, 0.1);
      const wall = k.list[k.list.length - 1]; wall[2].makeRotationY(-PI / 2).setPosition(s * 0.62 + 0.05, 0, 0);
      plainBox(k, trim, [s * 0.685, 0.72, -0.1], [0.03, 0.08, 1.02]);
      // straight-edged mudguards
      plainBox(k, paint, [s * 0.86, 1.09, 1.14], [0.52, 0.08, 0.78]); plainBox(k, paint, [s * 0.86, 0.96, 1.64], [0.52, 0.07, 0.36], [0.85, 0, 0]); plainBox(k, paint, [s * 0.84, 0.9, 0.62], [0.44, 0.07, 0.5], [-0.95, 0, 0]);
      plainBox(k, paint, [s * 0.86, 1.11, -1.1], [0.48, 0.08, 0.92]); plainBox(k, paint, [s * 0.86, 0.98, -0.5], [0.44, 0.07, 0.4], [-0.85, 0, 0]);
      plainBox(k, RUBBER, [s * 0.8, 0.56, 0.02], [0.3, 0.07, 0.86]);                                             // step
      // headlamps stand on the mudguards
      k.cyl(STEEL, [s * 0.8, 1.27, 1.36], 0.16, 0.11, 0.2, along, 16).cyl(LAMP, [s * 0.8, 1.27, 1.47], 0.13, 0.13, 0.03, along, 16); k.cyl(DARK, [s * 0.8, 1.14, 1.34], 0.04, 0.05, 0.08, [0, 0, 0], 8);
      plainBox(k, TAIL, [s * 0.86, 0.98, -1.55], [0.2, 0.12, 0.06]); plainBox(k, RUBBER, [s * 0.86, 0.76, -1.6], [0.4, 0.34, 0.03], [0.1, 0, 0]);
    }
    // flat bonnet with side latches and a compass rose
    plate(k, paint, mirrored([[0.46, 1.62], [0.56, 0.6]]), 0.62, 0.48);
    k.box(paint, [0, 1.11, 1.12], [0.78, 0.09, 1.0], 0.04);
    k.add(new T.CylinderGeometry(0.2, 0.2, 0.03, 20), trim, [0, 1.165, 1.1]);
    const rose = new T.Shape(Array.from({ length: 8 }, (_, i) => { const a = i / 8 * PI * 2, r = i % 2 ? 0.05 : i % 4 ? 0.12 : 0.18; return new T.Vector2(Math.sin(a) * r, Math.cos(a) * r); }));
    k.bare(() => k.add(new T.ExtrudeGeometry(rose, { depth: 0.02, bevelEnabled: false }), WHITE, [0, 1.182, 1.1], [-PI / 2, 0, 0]));
    for (const s of SIDES) for (const z of [0.86, 1.4]) plainBox(k, DARK, [s * (0.55 - (z - 0.6) * 0.1), 1.02, z], [0.05, 0.14, 0.07]);
    // grille of wide slats, winch bumper with a hook
    plainBox(k, trim, [0, 0.87, 1.64], [0.92, 0.42, 0.07]); for (const y of [0.76, 0.87, 0.98]) plainBox(k, DARK, [0, y, 1.675], [0.74, 0.06, 0.03]);
    k.box(STEEL, [0, 0.55, 1.84], [1.72, 0.18, 0.18], 0.05); k.cyl(DARK, [0, 0.7, 1.82], 0.09, 0.09, 0.42, across, 12); for (const s of SIDES) { k.cyl(GREY, [s * 0.24, 0.7, 1.82], 0.13, 0.13, 0.05, across, 12); plainBox(k, DARK, [s * 0.5, 0.52, 1.72], [0.12, 0.12, 0.2]); }
    k.add(new T.TorusGeometry(0.075, 0.028, 6, 12, 4.4), TAIL, [0, 0.52, 1.95], [0, PI / 2, 0.6]);
    // upright windscreen frame, snorkel up its right-hand post
    pipe(k, paint, [[0.6, 1.08, 0.68], [0.58, 1.62, 0.6], [0.5, 1.68, 0.59], [-0.5, 1.68, 0.59], [-0.58, 1.62, 0.6], [-0.6, 1.08, 0.68]], 0.045, 22);
    pipe(k, DARK, [[-0.56, 0.98, 0.94], [-0.72, 1.06, 0.8], [-0.74, 1.3, 0.68], [-0.72, 1.76, 0.6]], 0.055, 10); k.box(DARK, [-0.72, 1.82, 0.63], [0.15, 0.15, 0.17], 0.04);
    // seats, padded hoop, kit in the back
    bucket(k, CANVAS, 0.76, -0.27, 0.42);
    pipe(k, trim, [[0.6, 1.08, -0.92], [0.58, 1.6, -0.94], [0.46, 1.72, -0.94], [-0.46, 1.72, -0.94], [-0.58, 1.6, -0.94], [-0.6, 1.08, -0.92]], 0.065, 22);
    k.cyl(CANVAS, [0, 1.12, -1.2], 0.17, 0.17, 1.02, across, 14); for (const s of SIDES) k.cyl('#8f4f28', [s * 0.3, 1.12, -1.2], 0.18, 0.18, 0.06, across, 14);
    // tailgate with the spare wheel under a painted cover, fuel can beside it
    plainBox(k, paint, [0, 0.86, -1.42], [1.26, 0.48, 0.08]); k.box(STEEL, [0, 0.5, -1.62], [1.5, 0.14, 0.14], 0.05);
    k.cyl(TYRE, [-0.12, 0.98, -1.58], 0.42, 0.42, 0.24, along, 22).cyl(trim, [-0.12, 0.98, -1.71], 0.32, 0.32, 0.04, along, 20);
    k.bare(() => k.add(new T.ExtrudeGeometry(rose, { depth: 0.02, bevelEnabled: false }), WHITE, [-0.12, 0.98, -1.73], [0, PI, 0], 1.35));
    k.box(TAIL, [0.48, 0.92, -1.56], [0.26, 0.42, 0.18], 0.05); plainBox(k, DARK, [0.48, 1.16, -1.56], [0.14, 0.06, 0.07]); for (const a of [0.55, -0.55]) plainBox(k, '#b3202e', [0.48, 0.91, -1.655], [0.035, 0.36, 0.02], [0, 0, a]);
    pipe(k, GREY, [[0, 1.0, 0.8], [0, 1.22, 0.56]], 0.05, 2);
    const exhaust = SIDES.map(s => { pipe(k, STEEL, [[s * 0.52, 0.4, -0.9], [s * 0.54, 0.34, -1.3], [s * 0.54, 0.36, -1.72]], 0.075, 8); k.cyl(DARK, [s * 0.54, 0.36, -1.75], 0.09, 0.09, 0.04, along, 10); return [s * 0.54, 0.36, -1.79]; });
    group.add(k.build());
    const look = { rim: trim, spoke: DARK, hub: STEEL, spokes: 5, rimSize: 0.52, knobs: 10 };
    return { group, wheels: fourWheels(group, [0.88, 1.14, 0.5, 0.36], [0.88, -1.1, 0.5, 0.38], look), bars: steeringWheel(group, [0, 1.27, 0.53], 0.33, DARK, trim), exhaust };
  }

  /* ---- Scenic Route: full dress tourer ---- */
  function scenicRoute(paint, trim) {
    const group = new T.Group(), k = new Kit.Parts(), along = [PI / 2, 0, 0];
    // broad fairing with a tall screen, one big lamp and two spot lamps
    loft(k, paint, [[0.72, 1.24, 0.5, 0.26, 2.8], [0.9, 1.24, 0.54, 0.3, 2.8], [1.12, 1.2, 0.44, 0.27, 2.6], [1.3, 1.14, 0.24, 0.18, 2.4]]);
    plainBox(k, DARK, [0, 1.3, 0.71], [0.78, 0.3, 0.03]);
    for (const x of [-0.24, 0, 0.24]) k.cyl(x ? WHITE : LAMP, [x, 1.36, 0.69], 0.08, 0.08, 0.02, along, 12);
    loft(k, '#bfeaff', [[0.78, 1.72, 0.3, 0.05, 2.6], [0.9, 1.58, 0.38, 0.14, 2.6], [1.04, 1.44, 0.36, 0.08, 2.6]]);
    k.cyl(STEEL, [0, 1.16, 1.3], 0.18, 0.18, 0.1, along, 18); k.cyl(LAMP, [0, 1.16, 1.36], 0.15, 0.15, 0.03, along, 18);
    k.cyl(STEEL, [0, 0.92, 1.1], 0.03, 0.03, 0.72, [0, 0, PI / 2], 8);
    for (const s of SIDES) {
      k.cyl(STEEL, [s * 0.36, 0.95, 1.14], 0.1, 0.07, 0.12, along, 14); k.cyl(LAMP, [s * 0.36, 0.95, 1.21], 0.08, 0.08, 0.02, along, 12);
      plainBox(k, trim, [s * 0.5, 1.1, 0.9], [0.06, 0.07, 0.34]);
      pipe(k, STEEL, [[s * 0.46, 1.36, 0.84], [s * 0.62, 1.5, 0.82]], 0.025, 2); k.box(paint, [s * 0.66, 1.54, 0.8], [0.2, 0.14, 0.09], 0.04);
      // leg shields, crash bars, running boards
      loft(k, paint, [[0.44, 0.7, 0.07, 0.24, 3.4], [0.6, 0.72, 0.13, 0.3, 3.4], [0.74, 0.74, 0.08, 0.24, 3.4]], [s * 0.4, 0, 0], undefined, 14);
      pipe(k, STEEL, [[s * 0.16, 0.86, 0.78], [s * 0.5, 0.82, 0.8], [s * 0.6, 0.6, 0.8], [s * 0.5, 0.38, 0.76], [s * 0.16, 0.34, 0.68]], 0.04, 14);
      plainBox(k, DARK, [s * 0.38, 0.38, 0.32], [0.26, 0.06, 0.48]); plainBox(k, STEEL, [s * 0.52, 0.38, 0.32], [0.03, 0.07, 0.5]);
      // hard side cases with a trim band, a latch and a lamp strip
      loft(k, paint, [[-1.62, 0.76, 0.13, 0.2, 5], [-1.5, 0.76, 0.17, 0.25, 5], [-0.78, 0.76, 0.17, 0.25, 5], [-0.6, 0.78, 0.11, 0.18, 5]], [s * 0.48, 0, 0], undefined, 16);
      plainBox(k, trim, [s * 0.655, 0.84, -1.12], [0.02, 0.06, 0.78]); plainBox(k, STEEL, [s * 0.66, 0.92, -1.12], [0.03, 0.08, 0.14]);
      plainBox(k, TAIL, [s * 0.48, 0.8, -1.63], [0.2, 0.12, 0.05]);
      pipe(k, STEEL, [[s * 0.68, 0.52, -0.62], [s * 0.7, 0.46, -0.9], [s * 0.7, 0.46, -1.4], [s * 0.6, 0.5, -1.66]], 0.035, 12);
      // flat engine: three finned barrels a side
      plainBox(k, GREY, [s * 0.24, 0.56, 0.12], [0.22, 0.26, 0.5]);
      for (const z of [-0.05, 0.12, 0.29]) plainBox(k, STEEL, [s * 0.33, 0.57, z], [0.12, 0.28, 0.07]);
      plainBox(k, trim, [s * 0.4, 0.57, 0.12], [0.04, 0.12, 0.46]);
      // armrests and grab rail for whoever sits behind
      plainBox(k, DARK, [s * 0.36, 1.28, -1.08], [0.13, 0.08, 0.4]);
    }
    k.box(GREY, [0, 0.52, 0.1], [0.36, 0.36, 0.86], 0.08);
    pipe(k, DARK, [[0, 1.1, 0.66], [0, 0.74, 0.3], [0, 0.66, -0.4], [0, 0.56, -1.02]], 0.08, 12);
    // tank, stepped two-up saddle, rear body
    loft(k, paint, [[-0.12, 0.86, 0.17, 0.14], [0.1, 0.94, 0.27, 0.2], [0.42, 1.04, 0.3, 0.22], [0.72, 1.12, 0.24, 0.18]]);
    plainBox(k, STEEL, [0, 1.225, 0.36], [0.16, 0.05, 0.42], [-0.25, 0, 0]);
    k.box(DARK, [0, 0.84, -0.36], [0.62, 0.16, 0.64], 0.07); k.box(DARK, [0, 0.98, -0.88], [0.58, 0.2, 0.5], 0.08);
    plainBox(k, trim, [0, 0.76, -0.4], [0.64, 0.04, 0.6]);
    loft(k, paint, [[-1.6, 0.86, 0.2, 0.16, 3.4], [-1.2, 0.88, 0.3, 0.18, 3.4], [-0.6, 0.76, 0.24, 0.14, 3.4]]);
    // top box with a padded back and a rack
    loft(k, paint, [[-1.78, 1.24, 0.42, 0.17, 5], [-1.68, 1.24, 0.48, 0.21, 5], [-1.24, 1.24, 0.48, 0.21, 5], [-1.16, 1.24, 0.42, 0.17, 5]]);
    plainBox(k, trim, [0, 1.22, -1.47], [0.985, 0.05, 0.6]); k.box(DARK, [0, 1.3, -1.13], [0.5, 0.34, 0.12], 0.05);
    plainBox(k, TAIL, [0, 1.12, -1.79], [0.6, 0.08, 0.05]);
    for (const s of SIDES) pipe(k, STEEL, [[s * 0.3, 1.43, -1.25], [s * 0.3, 1.52, -1.32], [s * 0.3, 1.52, -1.62], [s * 0.3, 1.43, -1.69]], 0.025, 8);
    for (const z of [-1.35, -1.58]) plainBox(k, STEEL, [0, 1.52, z], [0.6, 0.03, 0.04]);
    pipe(k, DARK, [[-0.42, 1.3, -1.74], [-0.46, 2.05, -1.92]], 0.014, 2); orb(k, trim, [-0.46, 2.07, -1.925], 0.045);
    const exhaust = SIDES.map(s => {
      pipe(k, STEEL, [[s * 0.3, 0.44, 0.3], [s * 0.36, 0.3, 0.05], [s * 0.4, 0.28, -0.5]], 0.06, 8);
      k.cyl(STEEL, [s * 0.42, 0.29, -1.12], 0.11, 0.08, 1.24, [-PI / 2, 0, 0], 14); k.cyl(DARK, [s * 0.42, 0.29, -1.745], 0.08, 0.08, 0.02, along, 12);
      return [s * 0.42, 0.29, -1.77];
    });
    group.add(k.build());
    const look = { spoke: STEEL, rim: DARK, hub: STEEL, spokes: 9, rimSize: 0.66 };
    const front = fork(group, [0, 1.12, 0.78], [0, 0.48, 1.18], 0.48, 0.28, look, (f, len) => {
      for (const s of SIDES) { f.cyl(STEEL, [s * 0.2, -len / 2, 0], 0.055, 0.065, len, [0, 0, 0], 10); f.cyl(STEEL, [s * 0.165, -len, 0], 0.19, 0.19, 0.03, [0, 0, PI / 2], 16); }
      arch(f, paint, [0, -len, 0], 0.53, 0.36, -1.5, 0.75, 0.05, 16); arch(f, STEEL, [0, -len, 0], 0.585, 0.06, -1.4, 0.7, 0.02, 10);
    });
    return { group, wheels: [front, addWheel(group, [0, 0.5, -1.06], 0.5, 0.4, false, look)], bars: handlebar(group, [0, 1.3, 0.54], 0.1, STEEL, DARK, 0.45, 0.14), exhaust };
  }

  /* ---- Holeshot: motocross bike ---- */
  function holeshot(paint, trim) {
    const group = new T.Group(), k = new Kit.Parts(), FOUR = [[-0.045, 0.045, 0.035, 0.2, -0.5], [0, -0.03, 0.2, 0.035, 0], [0.045, 0, 0.035, 0.26, 0]];   // strokes of the number: [x, y, width, height, lean]
    // frame, engine, sump guard
    for (const s of SIDES) {
      pipe(k, STEEL, [[s * 0.06, 1.24, 0.6], [s * 0.18, 1.06, 0.2], [s * 0.18, 0.78, -0.22], [s * 0.16, 0.6, -0.3]], 0.05, 10);
      pipe(k, STEEL, [[s * 0.06, 1.12, 0.62], [s * 0.15, 0.7, 0.5], [s * 0.15, 0.46, 0.3], [s * 0.15, 0.46, -0.26]], 0.045, 10);
      pipe(k, GREY, [[s * 0.15, 1.02, -0.2], [s * 0.13, 1.16, -0.9]], 0.035, 2);
      // sharp shrouds from the radiator to the seat, side panels with a number
      k.add(new T.ExtrudeGeometry(new T.Shape([[-0.8, 1.02], [-0.42, 0.7], [-0.22, 0.86], [0.12, 1.06], [-0.05, 1.22], [-0.66, 1.3]].map(q => new T.Vector2(...q))), { depth: 0.05, bevelEnabled: false }), paint, [s * 0.25 - 0.025, 0, 0], [0, PI / 2, 0]);
      k.add(new T.ExtrudeGeometry(new T.Shape([[-0.7, 1.05], [-0.42, 0.84], [-0.34, 0.92], [-0.6, 1.14]].map(q => new T.Vector2(...q))), { depth: 0.07, bevelEnabled: false }), trim, [s * 0.25 - 0.035, 0, 0], [0, PI / 2, 0]);
      k.box(DARK, [s * 0.19, 0.98, 0.5], [0.1, 0.32, 0.1], 0.03);
      k.add(new T.ExtrudeGeometry(new T.Shape([[0.3, 0.86], [0.78, 0.94], [0.98, 1.17], [0.3, 1.1]].map(q => new T.Vector2(...q))), { depth: 0.04, bevelEnabled: false }), WHITE, [s * 0.2 - 0.02, 0, 0], [0, PI / 2, 0]);
      k.bare(() => { for (const [x, y, w, h, lean] of FOUR) plainBox(k, DARK, [s * 0.226, 1.01 + y * 0.8, -0.58 - s * x * 0.8], [0.01, h * 0.8, w * 0.8], [s * lean, 0, 0]); });
      k.box(GREY, [s * 0.3, 0.5, -0.12], [0.24, 0.06, 0.13], 0.02);
      // swinging arm
      k.box(STEEL, [s * 0.17, 0.55, -0.68], [0.07, 0.13, 0.86], 0.025, [-0.06, 0, 0]);
    }
    k.box(GREY, [0, 0.58, 0.08], [0.32, 0.3, 0.52], 0.08); k.cyl(trim, [0.18, 0.56, 0.02], 0.13, 0.13, 0.07, [0, 0, PI / 2], 14);
    for (let i = 0; i < 4; i++) plainBox(k, STEEL, [0, 0.78 + i * 0.065, 0.2 + i * 0.012], [0.28, 0.035, 0.28], [0.18, 0, 0]);
    k.box(DARK, [0, 0.42, 0.08], [0.32, 0.05, 0.62], 0.02);
    // tank under one long flat seat, tail kicked up high
    loft(k, paint, [[-0.02, 1.14, 0.13, 0.08], [0.25, 1.2, 0.18, 0.12], [0.55, 1.26, 0.13, 0.08]]); k.cyl(trim, [0, 1.335, 0.36], 0.055, 0.055, 0.05, [0.1, 0, 0], 12);
    loft(k, DARK, [[-0.98, 1.24, 0.11, 0.06, 3.4], [-0.4, 1.16, 0.15, 0.09, 3.4], [0.1, 1.2, 0.13, 0.08, 3.4], [0.32, 1.3, 0.09, 0.05, 3.4]]);
    loft(k, paint, [[-1.72, 1.5, 0.1, 0.02, 4], [-1.3, 1.32, 0.15, 0.03, 4], [-0.8, 1.14, 0.14, 0.05, 4], [-0.5, 1.06, 0.1, 0.05, 4]]);
    // rear spring
    k.cyl(STEEL, [0, 0.78, -0.42], 0.045, 0.045, 0.5, [0.45, 0, 0], 8); for (let i = 0; i < 5; i++) k.add(new T.TorusGeometry(0.085, 0.024, 5, 10), GOLD, [0, 0.64 + i * 0.066, -0.49 + i * 0.032], [PI / 2 + 0.45, 0, 0]);
    // exhaust: out of the front of the engine, round it, up under the seat
    pipe(k, GOLD, [[-0.02, 0.84, 0.34], [-0.1, 0.76, 0.5], [-0.24, 0.6, 0.42], [-0.28, 0.68, 0.05], [-0.26, 0.84, -0.4]], 0.05, 14);
    k.cyl(STEEL, [-0.27, 0.97, -0.78], 0.095, 0.085, 0.7, [-1.25, 0, 0], 14); k.cyl(DARK, [-0.27, 1.083, -1.12], 0.07, 0.07, 0.03, [-1.25, 0, 0], 12);
    group.add(k.build());
    const tyres = { spoke: STEEL, rim: trim, hub: STEEL, spokes: 10, rimSize: 0.7, knobs: 14 };
    const front = fork(group, [0, 1.36, 0.66], [0, 0.56, 1.14], 0.56, 0.2, tyres, (f, len) => {
      for (const s of SIDES) { f.cyl(GOLD, [s * 0.17, -len * 0.26, 0], 0.052, 0.052, len * 0.6, [0, 0, 0], 10); f.cyl(paint, [s * 0.17, -len * 0.76, 0.02], 0.065, 0.055, len * 0.46, [0, 0, 0], 10); }
      f.box(DARK, [0, -0.02, 0], [0.42, 0.07, 0.14], 0.03); f.box(DARK, [0, -0.24, 0], [0.42, 0.07, 0.14], 0.03);
      // number board, and the mudguard high above the wheel
      f.box(WHITE, [0, -0.06, 0.13], [0.36, 0.36, 0.05], 0.02, [0.1, 0, 0]); f.bare(() => { for (const [x, y, w, h, lean] of FOUR) plainBox(f, DARK, [x, y - 0.06, 0.16 + y * 0.1], [w, h, 0.02], [0.1, 0, lean]); });
      loft(f, paint, [[-0.5, -0.36, 0.1, 0.02, 4], [-0.1, -0.29, 0.15, 0.03, 4], [0.3, -0.27, 0.14, 0.03, 4], [0.74, -0.38, 0.05, 0.02, 4]], undefined, [0.38, 0, 0]);
    });
    const bars = leaningPivot(group, [0, 1.42, 0.6], 0.2), b = new Kit.Parts();
    pipe(b, trim, [[0.5, 0.2, -0.1], [0.3, 0.19, -0.02], [0.14, 0.02, 0.02], [-0.14, 0.02, 0.02], [-0.3, 0.19, -0.02], [-0.5, 0.2, -0.1]], 0.042, 18);
    b.cyl(trim, [0, 0.17, 0], 0.03, 0.03, 0.56, [0, 0, PI / 2], 8); b.box(paint, [0, 0.17, 0], [0.28, 0.12, 0.12], 0.04);
    for (const s of SIDES) { b.cyl(DARK, [s * 0.46, 0.2, -0.085], 0.066, 0.066, 0.18, [0, s * 0.35, PI / 2], 10); b.box(WHITE, [s * 0.45, 0.2, 0.05], [0.24, 0.16, 0.05], 0.02, [0, s * 0.3, 0]); }
    bars.add(b.build());
    return { group, wheels: [front, addWheel(group, [0, 0.54, -1.08], 0.54, 0.26, false, tyres)], bars, exhaust: [[-0.27, 1.09, -1.15]] };
  }

  /* ---- Noodle Runner: delivery scooter ---- */
  function noodleRunner(paint, trim) {
    const group = new T.Group(), k = new Kit.Parts(), NOODLE = '#ffd877', look = { rim: WHITE, spoke: paint, hub: STEEL, spokes: 4, rimSize: 0.6, fat: 0.5 };
    // step-through body: leg shield, floor, bulbous engine cover
    k.box(paint, [0, 0.84, 0.72], [0.72, 0.84, 0.12], 0.06, [-0.24, 0, 0]); k.box(WHITE, [0, 0.84, 0.66], [0.6, 0.68, 0.07], 0.03, [-0.24, 0, 0]);
    k.box(DARK, [0, 0.38, 0.14], [0.72, 0.12, 0.98], 0.05); k.box(trim, [0, 0.33, 0.14], [0.78, 0.06, 1.02], 0.03);
    loft(k, paint, [[-1.52, 0.72, 0.16, 0.12], [-1.2, 0.7, 0.34, 0.26], [-0.7, 0.68, 0.37, 0.32], [-0.25, 0.66, 0.28, 0.3], [-0.12, 0.64, 0.22, 0.26]]);
    for (const s of SIDES) { k.ball(paint, [s * 0.3, 0.6, -0.86], [0.17, 0.26, 0.46]); k.box(trim, [s * 0.46, 0.62, -0.86], [0.04, 0.06, 0.5], 0.015); }
    k.box(DARK, [0, 1.0, -0.36], [0.52, 0.16, 0.68], 0.07);
    k.box(TAIL, [0, 0.76, -1.55], [0.24, 0.12, 0.06], 0.03);
    // the order: one ramen, large
    k.box(STEEL, [0, 0.98, -1.14], [0.5, 0.05, 0.56], 0.02);
    k.lathe(TAIL, [0, 1.0, -1.18], [[0.2, 0], [0.22, 0.05], [0.2, 0.07], [0.42, 0.26], [0.5, 0.46], [0.46, 0.47], [0.4, 0.4]]);
    k.bare(() => k.add(new T.TorusGeometry(0.475, 0.025, 5, 26), WHITE, [0, 1.36, -1.18], [PI / 2, 0, 0]));
    k.cyl('#c9762c', [0, 1.41, -1.18], 0.44, 0.44, 0.03, [0, 0, 0], 20);
    for (let i = 0; i < 6; i++) { const a = i * 1.05; k.add(new T.TorusGeometry(0.17, 0.04, 5, 14), NOODLE, [Math.sin(a) * 0.17, 1.43 + (i % 2) * 0.03, -1.18 + Math.cos(a) * 0.17], [PI / 2 + 0.2, a, 0]); }
    k.ball(WHITE, [0.22, 1.47, -1.36], [0.13, 0.08, 0.1]); k.ball('#ff9d1f', [0.22, 1.525, -1.36], [0.065, 0.04, 0.055]);
    k.cyl(WHITE, [-0.2, 1.48, -1.4], 0.12, 0.12, 0.05, [-0.4, 0, 0], 12); k.bare(() => k.add(new T.TorusGeometry(0.05, 0.016, 5, 12, 5), '#ff6f9c', [-0.2, 1.51, -1.41], [PI / 2 - 0.4, 0, 0]));
    k.box('#1f5a3a', [-0.32, 1.52, -1.08], [0.05, 0.26, 0.22], 0.01, [0, 0, 0.3]);
    for (const [x, z] of [[0.36, -1.1], [0.42, -1.16]]) pipe(k, '#b5562a', [[x - 0.12, 1.42, z - 0.05], [x + 0.32, 2.16, z - 0.2]], 0.028, 2);
    // paper lantern on a hook by the shield
    pipe(k, DARK, [[-0.32, 1.1, 0.78], [-0.5, 1.16, 0.92], [-0.52, 1.08, 0.94]], 0.022, 6); k.ball(TAIL, [-0.52, 0.88, 0.94], [0.13, 0.17, 0.13]); for (const y of [1.04, 0.72]) k.cyl(DARK, [-0.52, y, 0.94], 0.07, 0.07, 0.04, [0, 0, 0], 10);
    pipe(k, STEEL, [[-0.3, 0.4, -0.6], [-0.42, 0.34, -0.9], [-0.44, 0.38, -1.2]], 0.06, 8); k.cyl(STEEL, [-0.45, 0.44, -1.42], 0.11, 0.08, 0.46, [-1.35, 0, 0], 12).cyl(DARK, [-0.45, 0.492, -1.65], 0.08, 0.08, 0.02, [-1.35, 0, 0], 10);
    group.add(k.build());
    const front = fork(group, [0, 1.18, 0.74], [0, 0.38, 1.08], 0.38, 0.24, look, (f, len) => { for (const s of SIDES) f.cyl(STEEL, [s * 0.17, -len * 0.62, 0], 0.045, 0.045, len * 0.76, [0, 0, 0], 10); arch(f, paint, [0, -len, 0], 0.42, 0.3, -1.1, 1.1, 0.06); });
    // headlamp turns with the bars
    const bars = leaningPivot(group, [0, 1.36, 0.62], 0.1), b = new Kit.Parts();
    b.box(paint, [0, 0.02, 0.06], [0.44, 0.24, 0.24], 0.09); b.cyl(STEEL, [0, 0.03, 0.2], 0.15, 0.13, 0.08, [PI / 2, 0, 0], 16).cyl(LAMP, [0, 0.03, 0.25], 0.125, 0.125, 0.04, [PI / 2, 0, 0], 16);
    pipe(b, DARK, [[0.42, 0.08, -0.08], [0.2, 0.06, 0.02], [-0.2, 0.06, 0.02], [-0.42, 0.08, -0.08]], 0.045, 8);
    for (const s of SIDES) { b.cyl(trim, [s * 0.4, 0.075, -0.07], 0.068, 0.068, 0.17, [0, s * 0.45, PI / 2], 10); b.cyl(STEEL, [s * 0.34, 0.24, 0.0], 0.018, 0.018, 0.3, [0, 0, -s * 0.35], 6).cyl(paint, [s * 0.42, 0.42, 0], 0.1, 0.1, 0.05, [PI / 2, 0, 0], 14); }
    bars.add(b.build());
    return { group, wheels: [front, addWheel(group, [0, 0.4, -1.06], 0.4, 0.3, false, look)], bars, exhaust: [[-0.45, 0.5, -1.69]] };
  }

  /* A raised number 7 in a white roundel; turn: rotation of the disc, whose face looks along +z until then */
  function roundel(k, p, turn, r = 0.2) {
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(...turn)), at = (x, y, z) => new T.Vector3(x, y, z).applyMatrix4(m).add(new T.Vector3(...p)).toArray(), flat = (w, h, d, x, y, c, lean = 0) => k.add(new T.BoxGeometry(w, h, d).rotateZ(lean), c, at(x, y, 0.035), turn);
    k.add(new T.CylinderGeometry(r, r, 0.05, 20).rotateX(PI / 2), WHITE, p, turn);
    k.bare(() => { flat(r * 0.95, r * 0.24, 0.02, 0, r * 0.5, DARK); flat(r * 0.26, r * 1.15, 0.02, r * 0.12, -r * 0.05, DARK, -0.35); });
  }
  const axles = (k, front, rear) => { for (const [y, z] of [front, rear]) k.cyl(GREY, [0, y, z], 0.07, 0.07, 1.6, [0, 0, PI / 2], 10); };
  function bucket(k, c, y, z = -0.25, tall = 0.5) { k.box(c, [0, y, z], [0.84, 0.16, 0.7], 0.07); k.box(c, [0, y + 0.1 + tall / 2, z - 0.42], [0.8, tall, 0.14], 0.06, [-0.2, 0, 0]); }

  /* ---- Frontrunner: the everyday racing kart ---- */
  function frontrunner(paint, trim) {
    const group = new T.Group(), k = new Kit.Parts();
    loft(k, DARK, [[-1.4, 0.3, 0.42, 0.08, 5], [-0.8, 0.28, 0.72, 0.09, 5], [0.6, 0.28, 0.72, 0.09, 5], [1.2, 0.28, 0.4, 0.08, 5]]);
    // rounded nose with a badge, sitting on a wide bumper
    loft(k, paint, [[0.64, 0.62, 0.44, 0.26], [0.95, 0.66, 0.52, 0.31], [1.35, 0.57, 0.5, 0.28], [1.66, 0.46, 0.38, 0.18], [1.78, 0.42, 0.24, 0.1]]);
    loft(k, trim, [[1.3, 0.28, 0.6, 0.08, 4], [1.55, 0.27, 0.98, 0.1, 4], [1.85, 0.27, 0.86, 0.09, 4], [1.95, 0.27, 0.6, 0.05, 4]]);
    roundel(k, [0, 0.83, 1.33], [-1.05, 0, 0], 0.23);
    for (const s of SIDES) {
      // side pods with an intake, a flash of the second colour, and a guard over the front wheel
      loft(k, paint, [[-0.72, 0.46, 0.14, 0.16], [-0.45, 0.5, 0.25, 0.25], [0.2, 0.5, 0.28, 0.27], [0.5, 0.48, 0.24, 0.23]], [s * 0.76, 0, 0]);
      k.box(DARK, [s * 0.76, 0.49, 0.505], [0.32, 0.28, 0.04], 0.015);
      loft(k, trim, [[-0.6, 0.45, 0.02, 0.03], [-0.2, 0.5, 0.05, 0.09], [0.42, 0.55, 0.05, 0.12]], [s * 1.005, 0, 0], undefined, 10);
      arch(k, paint, [s * 0.88, 0.38, 1.08], 0.43, 0.36, -0.95, 0.75, 0.07, 10);
      pipe(k, DARK, [[s * 0.5, 0.62, 0.98], [s * 0.86, 0.8, 1.02]], 0.05, 2);
      loft(k, LAMP, [[-0.12, 0, 0.05, 0.03, 2], [0.02, 0, 0.09, 0.06, 2], [0.12, 0, 0.04, 0.03, 2]], [s * 0.31, 0.62, 1.52], [0.5, s * 0.5, 0], 10);
    }
    // engine cover with a lip and four pipes
    loft(k, paint, [[-1.5, 0.66, 0.36, 0.18], [-1.25, 0.72, 0.46, 0.27], [-0.8, 0.7, 0.46, 0.27]]);
    k.box(trim, [0, 1.03, -1.42], [1.24, 0.07, 0.36], 0.03, [0.28, 0, 0]); for (const s of SIDES) k.box(paint, [s * 0.62, 1.02, -1.42], [0.06, 0.26, 0.44], 0.025);
    for (const x of [-0.18, 0, 0.18]) plainBox(k, DARK, [x, 0.985, -1.08], [0.1, 0.03, 0.26], [-0.02, 0, 0]);
    const exhaust = SIDES.flatMap(s => [0.17, 0.42].map(x => { pipe(k, STEEL, [[s * x, 0.56, -1.3], [s * x, 0.58, -1.55], [s * x, 0.7, -1.76]], 0.085, 6); k.cyl(DARK, [s * x, 0.715, -1.785], 0.1, 0.1, 0.05, [-1.0, 0, 0], 12); return [s * x, 0.73, -1.81]; })).filter((_, i) => i % 2);
    bucket(k, trim, 0.46); axles(k, [0.38, 1.08], [0.46, -1.05]);
    pipe(k, GREY, [[0, 0.75, 0.8], [0, 1.0, 0.56]], 0.05, 2);
    group.add(k.build());
    return { group, wheels: fourWheels(group, [0.9, 1.08, 0.38, 0.34], [0.9, -1.05, 0.46, 0.46], { rim: trim, spoke: WHITE, hub: DARK, spokes: 5, rimSize: 0.58 }), bars: steeringWheel(group, [0, 1.04, 0.54], 0.33, DARK, trim), exhaust };
  }

  /* ---- Photo Finish: endurance racecar ---- */
  function photoFinish(paint, trim) {
    const group = new T.Group(), k = new Kit.Parts();
    loft(k, DARK, [[-1.8, 0.22, 0.8, 0.05, 6], [1.7, 0.2, 0.8, 0.05, 6], [2.06, 0.2, 0.66, 0.04, 6]]);
    // low nose between tall front wings
    loft(k, paint, [[0.66, 0.56, 0.6, 0.24, 3], [1.1, 0.52, 0.62, 0.23, 3], [1.6, 0.42, 0.66, 0.16, 3], [1.98, 0.32, 0.56, 0.07, 3]]);
    loft(k, trim, [[0.68, 0.6, 0.15, 0.225], [1.1, 0.56, 0.15, 0.215], [1.6, 0.45, 0.13, 0.15], [1.96, 0.34, 0.09, 0.07]]);
    for (const s of SIDES) {
      loft(k, paint, [[0.42, 0.56, 0.1, 0.12], [0.7, 0.68, 0.2, 0.2], [1.1, 0.74, 0.22, 0.23], [1.55, 0.6, 0.22, 0.2], [1.92, 0.36, 0.16, 0.08]], [s * 0.76, 0, 0], undefined, 16);
      arch(k, paint, [s * 0.92, 0.38, 1.12], 0.42, 0.26, -1.35, 1.35, 0.07, 14);
      k.add(new T.SphereGeometry(1, 14, 8), LAMP, [s * 0.76, 0.6, 1.68], [0.7, s * 0.25, 0], [0.13, 0.1, 0.17]);
      // sill and door, then haunches over the rear wheels
      loft(k, paint, [[-0.8, 0.52, 0.2, 0.26, 3.4], [0, 0.46, 0.16, 0.24, 3.4], [0.6, 0.5, 0.18, 0.25, 3.4]], [s * 0.7, 0, 0], undefined, 16);
      roundel(k, [s * 0.865, 0.5, -0.02], [0, s * PI / 2, 0], 0.17);
      loft(k, paint, [[-1.78, 0.68, 0.14, 0.14], [-1.4, 0.78, 0.22, 0.24], [-1.0, 0.8, 0.23, 0.26], [-0.6, 0.68, 0.18, 0.2], [-0.35, 0.58, 0.08, 0.1]], [s * 0.76, 0, 0], undefined, 16);
      arch(k, paint, [s * 0.92, 0.46, -1.05], 0.5, 0.3, -1.3, 1.35, 0.07, 14);
      k.box(DARK, [s * 0.7, 0.84, -0.52], [0.2, 0.14, 0.05], 0.015, [-0.5, 0, 0]);
      for (const x of [0.42, 0.66]) k.cyl(TAIL, [s * x, 0.7, -1.82], 0.09, 0.09, 0.06, [PI / 2, 0, 0], 14);
      k.box(DARK, [s * 0.5, 1.02, -1.62], [0.06, 0.52, 0.24], 0.02, [0.12, 0, 0]);
      k.box(paint, [s * 1.0, 1.3, -1.72], [0.06, 0.34, 0.54], 0.025);
    }
    loft(k, paint, [[-1.8, 0.64, 0.6, 0.15, 3.4], [-1.2, 0.68, 0.6, 0.22, 3.4], [-0.76, 0.7, 0.56, 0.24, 3.4]]); k.box(DARK, [0, 0.66, -1.81], [1.6, 0.26, 0.04], 0.015);
    loft(k, trim, [[-1.8, 0.66, 0.15, 0.14], [-1.2, 0.71, 0.15, 0.2], [-0.8, 0.735, 0.15, 0.215]]);
    for (const x of [-0.5, -0.25, 0, 0.25, 0.5]) k.box(DARK, [x, 0.3, -1.82], [0.04, 0.24, 0.3], 0.01, [0.3, 0, 0]);
    // big wing, still under the driver's shoulders
    k.box(trim, [0, 1.3, -1.68], [2.0, 0.07, 0.42], 0.03, [0.12, 0, 0]);
    // wraparound screen
    loft(k, '#8fe3ff', [[0.88, 0.85, 0.42, 0.04], [1.0, 0.83, 0.44, 0.13], [1.25, 0.72, 0.34, 0.05]]);
    bucket(k, trim, 0.4, -0.25, 0.46); k.cyl(GREY, [0, 0.38, 1.12], 0.06, 0.06, 1.6, [0, 0, PI / 2], 8);
    pipe(k, GREY, [[0, 0.62, 0.8], [0, 0.94, 0.56]], 0.045, 2);
    const exhaust = SIDES.map(s => { k.cyl(STEEL, [s * 0.17, 0.5, -1.84], 0.1, 0.1, 0.24, [PI / 2, 0, 0], 14); k.cyl(DARK, [s * 0.17, 0.5, -1.965], 0.075, 0.075, 0.02, [PI / 2, 0, 0], 12); return [s * 0.17, 0.5, -1.98]; });
    group.add(k.build());
    return { group, wheels: fourWheels(group, [0.9, 1.12, 0.38, 0.3], [0.9, -1.05, 0.46, 0.38], { rim: GOLD, spoke: DARK, hub: GOLD, spokes: 6, rimSize: 0.68, fat: 0.25 }), bars: steeringWheel(group, [0, 0.98, 0.54], 0.31, DARK, trim), exhaust };
  }

  /* ---- Sunday Best: vintage grand prix car ---- */
  function sundayBest(paint, trim) {
    const group = new T.Group(), k = new Kit.Parts(), HIDE = '#8f4f28', along = [PI / 2, 0, 0];
    // long bonnet, open cockpit, tail drawn out to a point
    loft(k, paint, [[0.6, 0.74, 0.46, 0.3], [1.0, 0.73, 0.4, 0.3], [1.55, 0.72, 0.31, 0.29]]);
    loft(k, paint, [[-2.0, 0.66, 0.03, 0.05], [-1.7, 0.7, 0.19, 0.18], [-1.25, 0.72, 0.38, 0.28], [-0.78, 0.72, 0.48, 0.3]]);
    loft(k, paint, [[-0.9, 0.5, 0.42, 0.16], [0.7, 0.5, 0.42, 0.16]]);
    for (const s of SIDES) loft(k, paint, [[-0.85, 0.7, 0.07, 0.26], [0, 0.62, 0.08, 0.22], [0.7, 0.72, 0.07, 0.27]], [s * 0.46, 0, 0], undefined, 12);
    loft(k, trim, [[0.62, 0.77, 0.1, 0.29], [1.0, 0.76, 0.1, 0.29], [1.5, 0.745, 0.09, 0.285]]);
    loft(k, trim, [[-1.95, 0.69, 0.03, 0.045], [-1.7, 0.725, 0.07, 0.17], [-1.25, 0.75, 0.1, 0.27], [-0.85, 0.75, 0.1, 0.29]]);
    // radiator with its cap, leather straps, louvres
    loft(k, STEEL, [[1.52, 0.72, 0.34, 0.33, 3], [1.66, 0.71, 0.33, 0.32, 3]]); loft(k, DARK, [[1.6, 0.71, 0.27, 0.26, 3], [1.675, 0.71, 0.27, 0.26, 3]]);
    for (const x of [-0.16, -0.08, 0, 0.08, 0.16]) plainBox(k, STEEL, [x, 0.71, 1.685], [0.025, 0.46, 0.02]);
    k.cyl(GOLD, [0, 1.08, 1.6], 0.05, 0.07, 0.1, [0, 0, 0], 10); orb(k, GOLD, [0, 1.17, 1.6], [0.045, 0.07, 0.045]);
    for (const [z, w, h] of [[0.84, 0.435, 0.31], [1.32, 0.362, 0.308]]) k.add(new T.TorusGeometry(1, 0.05, 5, 28), HIDE, [0, 0.728, z], [0, 0, 0], [w, h, 0.8]);
    for (const s of SIDES) for (let i = 0; i < 4; i++) plainBox(k, DARK, [s * (0.405 - i * 0.012), 0.8, 0.96 + i * 0.075], [0.03, 0.15, 0.03], [0, 0, s * 0.35]);
    for (const s of SIDES) {
      k.cyl(STEEL, [s * 0.46, 0.9, 1.52], 0.17, 0.1, 0.22, along, 16).cyl(LAMP, [s * 0.46, 0.9, 1.64], 0.14, 0.14, 0.03, along, 16); pipe(k, STEEL, [[s * 0.28, 0.72, 1.5], [s * 0.46, 0.78, 1.5]], 0.035, 2);
      // cycle wings on stays, running boards
      arch(k, trim, [s * 0.84, 0.46, 1.12], 0.51, 0.26, -1.25, 0.6, 0.05, 14); arch(k, trim, [s * 0.86, 0.5, -1.02], 0.55, 0.3, -0.8, 1.2, 0.05, 14);
      pipe(k, GREY, [[s * 0.36, 0.6, 1.0], [s * 0.7, 0.92, 0.98]], 0.035, 2);
      k.box(HIDE, [s * 0.72, 0.36, 0.02], [0.3, 0.07, 0.86], 0.03);
      k.add(new T.SphereGeometry(1, 14, 6, 0, PI * 2, 0, PI / 2), '#8fe3ff', [s * 0.0, 0.98, 0.74], [0.45, 0, 0], [0.24, 0.2, 0.07]);
    }
    roundel(k, [0.36, 0.78, -1.2], [0, PI / 2 + 0.32, 0], 0.17); roundel(k, [-0.36, 0.78, -1.2], [0, -PI / 2 - 0.32, 0], 0.17);
    // six headers into one long pipe down the side
    for (let i = 0; i < 3; i++) for (const s of SIDES) pipe(k, STEEL, [[s * 0.36, 0.62, 1.22 - i * 0.18], [s * 0.54, 0.56, 1.16 - i * 0.18], [s * 0.56, 0.48, 1.0 - i * 0.18]], 0.045, 5);
    const exhaust = SIDES.map(s => { pipe(k, STEEL, [[s * 0.56, 0.48, 1.0], [s * 0.57, 0.46, 0.2], [s * 0.57, 0.46, -0.6], [s * 0.46, 0.44, -1.2], [s * 0.44, 0.44, -1.72]], 0.07, 14); k.cyl(DARK, [s * 0.44, 0.44, -1.76], 0.085, 0.085, 0.05, along, 12); return [s * 0.44, 0.44, -1.8]; });
    k.box(HIDE, [0, 0.62, -0.26], [0.82, 0.18, 0.68], 0.08); k.box(HIDE, [0, 0.96, -0.68], [0.8, 0.42, 0.15], 0.07, [-0.2, 0, 0]); axles(k, [0.46, 1.12], [0.5, -1.02]);
    pipe(k, GREY, [[0, 0.86, 0.8], [0, 1.12, 0.56]], 0.05, 2);
    group.add(k.build());
    return { group, wheels: fourWheels(group, [0.84, 1.12, 0.46, 0.19], [0.86, -1.02, 0.5, 0.22], { rim: DARK, spoke: STEEL, hub: GOLD, spokes: 10, rimSize: 0.78, fat: 0.3 }), bars: steeringWheel(group, [0, 1.16, 0.54], 0.34, HIDE, GOLD, 4), exhaust };
  }

  /* ---- Big Block: muscle car ---- */
  function bigBlock(paint, trim) {
    const group = new T.Group(), k = new Kit.Parts(), along = [PI / 2, 0, 0], sq = 5;
    loft(k, DARK, [[-1.6, 0.36, 0.6, 0.1, sq], [1.5, 0.36, 0.6, 0.1, sq]]);
    loft(k, paint, [[0.62, 0.68, 0.74, 0.25, sq], [1.2, 0.67, 0.76, 0.25, sq], [1.72, 0.64, 0.76, 0.23, sq], [1.8, 0.64, 0.72, 0.19, sq]]);
    loft(k, paint, [[-1.78, 0.7, 0.68, 0.2, sq], [-1.68, 0.7, 0.74, 0.25, sq], [-0.76, 0.7, 0.74, 0.25, sq]]);
    // face: black grille, four lamps, chrome bumper
    k.box(DARK, [0, 0.67, 1.8], [1.36, 0.27, 0.06], 0.02); for (const y of [0.6, 0.67, 0.74]) plainBox(k, GREY, [0, y, 1.835], [0.62, 0.02, 0.02]);
    for (const s of SIDES) for (const x of [0.41, 0.57]) { k.cyl(STEEL, [s * x, 0.67, 1.83], 0.085, 0.085, 0.05, along, 14).cyl(LAMP, [s * x, 0.67, 1.86], 0.065, 0.065, 0.02, along, 12); }
    k.box(STEEL, [0, 0.42, 1.84], [1.62, 0.15, 0.16], 0.06); k.box(STEEL, [0, 0.46, -1.82], [1.6, 0.15, 0.16], 0.06);
    // twin stripes over bonnet and boot, blower through the bonnet
    for (const s of SIDES) { k.box(trim, [s * 0.2, 0.918, 1.21], [0.2, 0.03, 1.14], 0.01, [0.03, 0, 0]); k.box(trim, [s * 0.2, 0.945, -1.2], [0.2, 0.03, 0.92], 0.01); }
    k.box(STEEL, [0, 1.0, 1.12], [0.42, 0.2, 0.5], 0.05); for (let i = 0; i < 4; i++) plainBox(k, GREY, [0, 1.0, 0.95 + i * 0.11], [0.45, 0.15, 0.03]);
    k.box(trim, [0, 1.18, 1.14], [0.52, 0.18, 0.46], 0.07); k.box(DARK, [0, 1.18, 1.375], [0.42, 0.1, 0.03], 0.01);
    for (const s of SIDES) {
      // doors with a crease, flared arches
      loft(k, paint, [[-0.85, 0.64, 0.11, 0.26, 4], [0, 0.58, 0.11, 0.24, 4], [0.7, 0.64, 0.11, 0.26, 4]], [s * 0.65, 0, 0], undefined, 14);
      k.box(trim, [s * 0.765, 0.6, -0.02], [0.03, 0.06, 0.92], 0.01); k.box(STEEL, [s * 0.77, 0.74, -0.24], [0.04, 0.05, 0.16], 0.015);
      arch(k, paint, [s * 0.88, 0.42, 1.18], 0.46, 0.34, -1.3, 1.3, 0.08, 12); arch(k, paint, [s * 0.92, 0.5, -1.08], 0.55, 0.46, -1.25, 1.25, 0.09, 12);
      k.box(TAIL, [s * 0.44, 0.76, -1.79], [0.42, 0.13, 0.05], 0.02); pipe(k, STEEL, [[s * 0.76, 0.92, 0.6], [s * 0.86, 1.0, 0.62]], 0.025, 2); k.box(paint, [s * 0.92, 1.04, 0.62], [0.18, 0.13, 0.09], 0.04);
    }
    k.box(DARK, [0, 0.76, -1.79], [0.36, 0.11, 0.05], 0.02); k.box(paint, [0, 1.02, -1.66], [1.46, 0.07, 0.3], 0.03, [0.35, 0, 0]);
    // chromed screen frame, bench seat
    pipe(k, STEEL, [[0.64, 0.88, 0.92], [0.56, 1.02, 0.87], [-0.56, 1.02, 0.87], [-0.64, 0.88, 0.92]], 0.035, 14);
    k.box(trim, [0, 0.52, -0.25], [1.06, 0.18, 0.7], 0.07); k.box(trim, [0, 0.86, -0.67], [1.06, 0.5, 0.16], 0.07, [-0.16, 0, 0]); axles(k, [0.42, 1.18], [0.5, -1.08]);
    pipe(k, GREY, [[0, 0.84, 0.76], [0, 1.02, 0.56]], 0.05, 2);
    const exhaust = SIDES.map(s => { pipe(k, STEEL, [[s * 0.7, 0.36, 0.72], [s * 0.82, 0.3, 0.5], [s * 0.84, 0.3, -0.3], [s * 0.96, 0.3, -0.5]], 0.075, 10); k.cyl(STEEL, [s * 0.46, 0.36, -1.84], 0.1, 0.1, 0.26, along, 14).cyl(DARK, [s * 0.46, 0.36, -1.975], 0.075, 0.075, 0.02, along, 12); return [s * 0.46, 0.36, -1.99]; });
    group.add(k.build());
    return { group, wheels: fourWheels(group, [0.88, 1.18, 0.42, 0.32], [0.92, -1.08, 0.5, 0.46], { rim: STEEL, spoke: DARK, hub: STEEL, spokes: 5, rimSize: 0.62 }), bars: steeringWheel(group, [0, 1.08, 0.54], 0.33, DARK, STEEL), exhaust };
  }

  /* Slab cut to a side view of [z, y] points, w wide, centred on x */
  const slab = (k, c, x, w, pts) => k.add(new T.ExtrudeGeometry(new T.Shape(pts.map(([z, y]) => new T.Vector2(-z, y))), { depth: w, bevelEnabled: false }), c, [x - w / 2, 0, 0], [0, PI / 2, 0]);

  /* ---- Daily Driver: family sedan with ideas ---- */
  function dailyDriver(paint, trim) {
    const group = new T.Group(), k = new Kit.Parts(), along = [PI / 2, 0, 0], sq = 4.5;
    loft(k, DARK, [[-1.72, 0.32, 0.72, 0.1, sq], [1.7, 0.32, 0.72, 0.1, sq]]);
    loft(k, paint, [[0.62, 0.7, 0.74, 0.27, sq], [1.2, 0.66, 0.77, 0.26, sq], [1.66, 0.57, 0.77, 0.23, sq], [1.84, 0.52, 0.68, 0.17, sq]]);
    loft(k, paint, [[-1.84, 0.7, 0.68, 0.23, sq], [-1.7, 0.72, 0.75, 0.29, sq], [-1.1, 0.74, 0.76, 0.29, sq], [-0.76, 0.74, 0.74, 0.27, sq]]);
    // two folds down the bonnet; a wide slim mouth between narrow swept lamps
    for (const s of SIDES) {
      slab(k, paint, s * 0.4, 0.07, [[0.7, 0.9], [0.7, 0.99], [1.3, 0.93], [1.74, 0.74], [1.7, 0.68]]);
      k.box(DARK, [s * 0.57, 0.665, 1.765], [0.4, 0.13, 0.16], 0.03, [-0.35, s * 0.2, s * 0.12]); k.box(LAMP, [s * 0.58, 0.675, 1.79], [0.33, 0.075, 0.16], 0.02, [-0.35, s * 0.2, s * 0.12]);
      plainBox(k, WHITE, [s * 0.66, 0.5, 1.82], [0.05, 0.2, 0.05]); plainBox(k, WHITE, [s * 0.59, 0.41, 1.83], [0.18, 0.04, 0.05]);
      // two doors a side, window ledge in chrome
      loft(k, paint, [[-0.85, 0.66, 0.11, 0.3, 4], [0, 0.62, 0.12, 0.28, 4], [0.7, 0.66, 0.11, 0.29, 4]], [s * 0.67, 0, 0], undefined, 14);
      k.bare(() => plainBox(k, DARK, [s * 0.789, 0.62, -0.1], [0.012, 0.46, 0.022]));
      for (const z of [0.02, -0.48]) k.box(STEEL, [s * 0.795, 0.76, z], [0.03, 0.045, 0.15], 0.012);
      k.box(trim, [s * 0.78, 0.4, 0], [0.05, 0.08, 1.2], 0.02); plainBox(k, STEEL, [s * 0.69, 0.955, -0.05], [0.07, 0.03, 1.3]);
      // fastback pillars run from the driver's shoulders to the boot
      slab(k, paint, s * 0.6, 0.12, [[-0.68, 0.94], [-0.68, 1.28], [-0.84, 1.3], [-1.62, 1.0], [-1.62, 0.94]]);
      slab(k, DARK, s * 0.6, 0.13, [[-0.76, 1.02], [-0.76, 1.2], [-0.86, 1.22], [-1.24, 1.04]]);
      arch(k, paint, [s * 0.88, 0.4, 1.16], 0.44, 0.3, -1.3, 1.3, 0.07, 12); arch(k, paint, [s * 0.88, 0.42, -1.12], 0.46, 0.34, -1.3, 1.3, 0.07, 12);
      pipe(k, DARK, [[s * 0.72, 0.94, 0.6], [s * 0.86, 1.02, 0.62]], 0.025, 2); k.box(paint, [s * 0.92, 1.06, 0.62], [0.2, 0.13, 0.1], 0.04);
      slab(k, paint, s * 0.66, 0.06, [[1.34, 0.86], [1.08, 1.27], [1.0, 1.27], [1.2, 0.86]]);
      k.box(TAIL, [s * 0.68, 0.76, -1.83], [0.1, 0.26, 0.06], 0.02);
    }
    k.box(DARK, [0, 0.6, 1.8], [1.0, 0.1, 0.1], 0.03); plainBox(k, STEEL, [0, 0.665, 1.82], [1.0, 0.02, 0.05]);
    k.box(DARK, [0, 0.4, 1.8], [1.0, 0.14, 0.1], 0.03); k.box(trim, [0, 0.27, 1.8], [1.5, 0.05, 0.24], 0.02);
    // light bar from side to side, boot lip and a far too ambitious wing
    k.box(TAIL, [0, 0.86, -1.84], [1.42, 0.07, 0.06], 0.02); k.box(DARK, [0, 0.4, -1.78], [1.3, 0.18, 0.16], 0.04);
    k.bare(() => plainBox(k, WHITE, [0, 0.66, -1.853], [0.34, 0.14, 0.02]));
    for (const s of SIDES) k.box(DARK, [s * 0.46, 1.13, -1.62], [0.05, 0.28, 0.16], 0.015, [0.15, 0, 0]);
    k.box(trim, [0, 1.29, -1.68], [1.6, 0.06, 0.34], 0.025, [0.12, 0, 0]);
     // the screen stands well ahead of the steering wheel, so neither the rim nor the hands reach it
    slab(k, '#8fe3ff', 0, 1.24, [[1.3, 0.88], [1.06, 1.25], [1.02, 1.25], [1.24, 0.88]]); pipe(k, paint, [[0.64, 1.25, 1.04], [-0.64, 1.25, 1.04]], 0.03, 1);
    bucket(k, trim, 0.5, -0.25, 0.46); pipe(k, GREY, [[0, 0.86, 0.76], [0, 1.02, 0.56]], 0.05, 2); axles(k, [0.4, 1.16], [0.42, -1.12]);
    const exhaust = SIDES.map(s => { k.cyl(STEEL, [s * 0.44, 0.36, -1.86], 0.095, 0.095, 0.2, along, 14); k.cyl(DARK, [s * 0.44, 0.36, -1.965], 0.07, 0.07, 0.02, along, 12); return [s * 0.44, 0.36, -1.98]; });
    group.add(k.build());
    return { group, wheels: fourWheels(group, [0.88, 1.16, 0.4, 0.3], [0.88, -1.12, 0.42, 0.34], { rim: DARK, spoke: STEEL, hub: STEEL, spokes: 5, rimSize: 0.7, fat: 0.25 }), bars: steeringWheel(group, [0, 1.07, 0.54], 0.32, DARK, trim), exhaust };
  }

  const pair = (x, y, z) => [[x, y, z], [-x, y, z]];
  const entry = (id, name, kind, blurb, [speed, accel, handling, weight], seat, grips, feet, build) =>
    ({ id, name, kind, blurb, stats: { speed, accel, handling, weight }, seat, grips: pair(...grips), feet: pair(...feet), build });

  globalThis.Vehicles = {
    list: [
      entry('gogetter', 'Go-Getter', 'kart', 'Good at everything. A classic for a reason.', [1, 1, 1, 1], [0, 0.6, -0.25], [0.33, 1.02, 0.52], [0.26, 0.5, 0.64], goGetter),
      entry('switchback', 'Switchback', 'kart', 'Treats the road as a suggestion.', [1.01, 1, 0.97, 1.3], [0, 0.88, -0.27], [0.33, 1.28, 0.51], [0.26, 0.82, 0.54], switchback),
      entry('mudbug', 'Mudbug', 'kart', 'Big wheels, big bumps, hard to push around.', [0.99, 0.95, 0.95, 1.4], [0, 1.2, -0.27], [0.34, 1.62, 0.5], [0.26, 1.08, 0.5], mudbug),
      entry('dart', 'Sky Dart', 'kart', 'Slow to launch, then very hard to catch.', [1.04, 0.88, 0.97, 1], [0, 0.45, -0.22], [0.31, 0.9, 0.54], [0.22, 0.42, 0.62], skyDart),
      entry('lastride', 'Last Ride', 'kart', 'Everybody gets one. This one has a V8.', [1.025, 0.96, 0.92, 1.15], [0, 0.66, -0.25], [0.33, 1.13, 0.52], [0.24, 0.66, 0.56], lastRide),
      entry('frontrunner', 'Frontrunner', 'kart', 'Everything a kart needs, and four exhausts.', [1.01, 1, 1.02, 0.95], [0, 0.6, -0.25], [0.33, 1.05, 0.52], [0.26, 0.5, 0.62], frontrunner),
      entry('photofinish', 'Photo Finish', 'kart', 'Built for 24 hours. Yours takes two minutes.', [1.035, 0.92, 0.98, 0.95], [0, 0.54, -0.24], [0.31, 0.99, 0.52], [0.24, 0.5, 0.6], photoFinish),
      entry('sundaybest', 'Sunday Best', 'kart', 'Polished every week since 1934.', [1.02, 0.95, 1, 1.1], [0, 0.74, -0.27], [0.34, 1.17, 0.52], [0.22, 0.7, 0.54], sundayBest),
      entry('bigblock', 'Big Block', 'kart', 'All engine. The steering was extra.', [1.015, 1.04, 0.92, 1.3], [0, 0.66, -0.25], [0.33, 1.09, 0.52], [0.26, 0.56, 0.58], bigBlock),
      entry('daily', 'Daily Driver', 'kart', 'Four doors, one wing, no regrets.', [1.01, 1.02, 1.01, 1.05], [0, 0.68, -0.25], [0.32, 1.08, 0.52], [0.26, 0.56, 0.58], dailyDriver),
      entry('wasp', 'Wasp', 'bike', 'Light and nimble, with a sting in its tail.', [1.01, 1.05, 1.1, 0.75], [0, 1.08, -0.3], [0.4, 1.44, 0.5], [0.35, 0.57, -0.1], wasp),
      entry('longhaul', 'Long Haul', 'bike', 'A laid-back cruiser with a mighty top speed.', [1.03, 0.92, 0.92, 0.9], [0, 0.88, -0.38], [0.47, 1.5, 0.38], [0.36, 0.5, 0.42], longHaul),
      entry('scenic', 'Scenic Route', 'bike', 'Packed for two weeks. Gone for two minutes.', [1.025, 0.94, 0.94, 1.15], [0, 0.93, -0.34], [0.45, 1.46, 0.45], [0.38, 0.48, 0.34], scenicRoute),
      entry('holeshot', 'Holeshot', 'bike', 'Prefers its corners made of dirt.', [1.005, 1.08, 1.08, 0.75], [0, 1.24, -0.3], [0.46, 1.62, 0.48], [0.32, 0.6, -0.08], holeshot),
      entry('noodle', 'Noodle Runner', 'bike', 'Thirty minutes or less. Usually less.', [0.995, 1.1, 1.08, 0.75], [0, 1.06, -0.3], [0.4, 1.43, 0.54], [0.27, 0.52, 0.42], noodleRunner),
    ],
  };
}
