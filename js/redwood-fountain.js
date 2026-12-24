/* The Marigold Fountain, in the middle of the city park of Redwood Ramble: three bowls on carved stems in a mosaic basin, four golden geese, a ring of
   golden karts that never stops racing, and a marigold on top with a plume of water that comes and goes.
   World.tools.redwoodFountain(plants) gives { still, size, group, update }: `still` is a Batch with everything that doesn't move, for redwood-city.js to put into its
   own mesh, and `group` holds the rest, four draw calls: water that lies, water that falls, drops, and the karts. All water moves in the shaders.

   Local axes: y up, z the way the race goes; it's drawn eight units wide and then made as big as Track.city.POOL says (size). The basin is exactly the outline
   that stops karts: a hexagon with its points fore and aft. */
World.tools.redwoodFountain = (plants = {}) => {
  const T = THREE, { Batch } = World.tools, POOL = 8, SIZE = Track.city.POOL / POOL, TAU = Math.PI * 2, still = new Batch(), group = new T.Group(), color = c => new T.Color(c);
  const STONE = '#f1dfbf', PALE = '#fff6e2', SHADE = '#d9bd90', GOLD = '#ffc93c', DEEP = '#e89a22', TEAL = '#1f8f96', AQUA = '#4fc3c7', CORAL = '#ef6a4c', LEVEL = 1.2;       // LEVEL: of the water in the basin
  const HEX = [[1.2, 0], [0.5, 0.92], [-0.5, 0.92], [-1.2, 0], [-0.5, -0.92], [0.5, -0.92]].map(([z, x]) => [x * POOL, z * POOL]), hex = f => HEX.map(([x, z]) => [x * f, z * f]);

  /* ---------- shapes ---------- */
  /* Upright walls round a plan, and flat rings between two plans */
  const wall = (ring, y0, y1, c, inside = false) => ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length], l = Math.hypot(bx - ax, bz - az), e = inside ? 1 : -1, nx = (bz - az) / l * e, nz = -(bx - ax) / l * e, b = still.size, q = color(c), out = nx * ax + nz * az > 0 !== inside ? 1 : -1;
    for (const [x, y, z] of [[ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]]) still.vertex(x, y, z, nx * out, 0, nz * out, q);
    still.idx.push(...(inside ? [b, b + 2, b + 1, b, b + 3, b + 2] : [b, b + 1, b + 2, b, b + 2, b + 3]));
  });
  const rim = (outer, inner, y, c) => outer.forEach((p, i) => { const j = (i + 1) % outer.length, b = still.size, q = color(c); for (const [x, z] of [p, outer[j], inner[j], inner[i]]) still.vertex(x, y, z, 0, 1, 0, q); still.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); });
  /* A turned shape from a list of [radius, height, colour], fluted like a shell: `lobes` round it, each `deep` of the radius */
  const turned = (list, { n = 32, lobes = 0, deep = 0, y = 0 } = {}) => {
    const at = (r, a) => r * (1 - deep * (lobes ? 1 - Math.abs(Math.cos(a * lobes / 2)) : 0));
    for (let k = 0; k + 1 < list.length; k++) {
      const [r0, y0, c0] = list[k], [r1, y1] = list[k + 1], l = Math.hypot(r1 - r0, y1 - y0) || 1, out = (y1 - y0) / l, up = -(r1 - r0) / l, base = still.size, tone = color(c0);
      for (let i = 0; i <= n; i++) { const a = i / n * TAU, s = Math.sin(a), c = Math.cos(a), flute = lobes ? 0.35 * Math.sin(a * lobes / 2) * Math.sign(Math.cos(a * lobes / 2)) * out : 0; for (const [r, h] of [[at(r0, a), y0], [at(r1, a), y1]]) still.vertex(s * r, y + h, c * r, s * out + c * flute, up, c * out - s * flute, tone); }
      for (let i = 0; i < n; i++) { const b = base + i * 2; still.idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    }
  };

  /* ---------- the basin: a step, a wall with a mosaic, posts at the corners ---------- */
  wall(hex(1), -0.1, 0.32, SHADE); rim(hex(1), hex(0.93), 0.32, PALE); wall(hex(0.93), 0.32, 1.3, STONE); wall(hex(0.965), 1.3, 1.6, PALE); rim(hex(0.965), hex(0.84), 1.6, PALE); wall(hex(0.84), 0.4, 1.6, AQUA, true);
  HEX.forEach(([ax, az], i) => {
    const [bx, bz] = HEX[(i + 1) % 6], long = Math.hypot(bx - ax, bz - az) * 0.93, turn = Math.atan2(bx - ax, bz - az), many = Math.floor((long - 2.2) / 0.62), nx = -Math.cos(turn), nz = Math.sin(turn), sign = nx * (ax + bx) + nz * (az + bz) > 0 ? 1 : -1;
    for (let k = 0; k < many; k++) { const f = 0.5 + (k - (many - 1) / 2) * 0.62 / long, x = (ax + (bx - ax) * f) * 0.93 + nx * sign * 0.02, z = (az + (bz - az) * f) * 0.93 + nz * sign * 0.02; still.box([TEAL, GOLD, CORAL, GOLD][k % 4], [x, 0.82, z], [0.1, 0.44, 0.44], [0, turn, 0, 'YXZ']).box(k % 2 ? AQUA : PALE, [x, 0.82, z], [0.14, 0.2, 0.2], [0, turn, 0]); }
    still.box(TEAL, [(ax + bx) / 2 * 0.93, 0.47, (az + bz) / 2 * 0.93], [0.08, 0.14, long - 1.7], [0, turn, 0]).box(TEAL, [(ax + bx) / 2 * 0.93, 1.17, (az + bz) / 2 * 0.93], [0.08, 0.14, long - 1.7], [0, turn, 0]);
    const px = ax * 0.9, pz = az * 0.9; still.cyl(STONE, [px, 0.95, pz], 0.78, 1.5, { sides: 8 }).cyl(PALE, [px, 1.78, pz], 0.95, 0.26, { sides: 8 }).cyl(PALE, [px, 0.42, pz], 0.92, 0.24, { sides: 8 });
  });

  /* A golden goose with its wings up, about to take off; it looks along +z */
  const goose = new Batch(), tube = (o, c, a, b, r, top = 1) => { const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize())); return o.cyl(c, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r, d.length(), { top, sides: 7, r: [e.x, e.y, e.z], open: true }); };
  goose.ball(GOLD, [0, 1, 0], [0.5, 0.52, 0.86], 10, 7).ball(DEEP, [0, 1.12, -0.86], [0.3, 0.16, 0.42], 7, 5); tube(goose, GOLD, [0, 1.15, 0.55], [0, 1.85, 0.92], 0.25, 0.72); tube(goose, GOLD, [0, 1.8, 0.9], [0, 2.4, 0.78], 0.19, 0.85); goose.ball(GOLD, [0, 2.5, 0.88], [0.22, 0.22, 0.32], 8, 6); tube(goose, DEEP, [0, 2.48, 1.1], [0, 2.56, 1.52], 0.13, 0.45);
  for (const e of [-1, 1]) {
    tube(goose, DEEP, [e * 0.2, 0, -0.05], [e * 0.2, 0.62, 0], 0.09).box(DEEP, [e * 0.2, 0.05, 0.12], [0.3, 0.1, 0.5]).ball('#4a2c18', [e * 0.18, 2.56, 1], 0.05, 5, 4);
    for (let k = 0; k < 5; k++) { const a = 0.35 + k * 0.27, l = 1.75 - k * 0.17; goose.add(new T.SphereGeometry(1, 7, 5), k % 2 ? DEEP : GOLD, [e * (0.42 + Math.cos(a) * l * 0.48), 1.2 + Math.sin(a) * l * 0.55, -0.05 - k * 0.13], [0.25, 0, e * (a - Math.PI / 2)], [0.17, l * 0.56, 0.09]); }        // feathers, spread like a hand
  }
  const jets = [], spout = (x, y, z, vx, vy, vz, more = {}) => jets.push({ x, y, z, vx, vy, vz, life: 1, many: 22, size: 0.1, dance: 0.05, ...more });
  for (const i of [1, 2, 4, 5]) {
    const x = HEX[i][0] * 0.9, z = HEX[i][1] * 0.9, turn = Math.atan2(Math.sign(x) - x, Math.sign(z) * 6 - z), s = Math.sin(turn), c = Math.cos(turn); still.stamp(goose, x, 1.9, z, turn, 1.12);
    const size = 1.12, bx = x + s * 1.55 * size, bz = z + c * 1.55 * size, by = 1.9 + 2.58 * size; spout(bx, by, bz, s * 2.9, 2.2, c * 2.9, { life: 1.15, many: 26, size: 0.11 });
  }
  /* The posts towards the racers carry urns full of marigolds */
  for (const i of [0, 3]) {
    const x = HEX[i][0] * 0.9, z = HEX[i][1] * 0.9; still.cyl(GOLD, [x, 2.05, z], 0.3, 0.3, { sides: 8 }).cyl(TEAL, [x, 2.55, z], 0.42, 0.75, { top: 1.75, sides: 10 }).cyl(GOLD, [x, 2.97, z], 0.82, 0.14, { sides: 10 });
    for (let k = 0; k < 10; k++) { const a = k * 2.4, r = 0.13 * Math.sqrt(k) * 1.7; still.ball(['#ff9a1f', '#ffcf3a', '#ff7a2a'][k % 3], [x + Math.sin(a) * r, 3.32 - r * 0.42, z + Math.cos(a) * r], [0.24, 0.2, 0.24], 7, 4); }
    for (let k = 0; k < 7; k++) { const a = k * TAU / 7; still.ball('#4f9a3f', [x + Math.sin(a) * 0.76, 2.98, z + Math.cos(a) * 0.76], [0.26, 0.14, 0.26], 5, 3); }
  }

  /* ---------- the middle: stems and shell-shaped bowls ---------- */
  const R1 = 3.7, Y1 = 3.75, R2 = 2.35, Y2 = 6.75, R3 = 1.3, Y3 = 9.1;       // the bowls: their radius and the height of their rim
  const bowl = (r, y, lobes) => { const h = r * 0.34; turned([[0.18 * r, -h * 1.2, GOLD], [0.32 * r, -h, STONE], [0.72 * r, -h * 0.62, STONE], [0.95 * r, -h * 0.12, PALE], [1.03 * r, 0, GOLD], [1.02 * r, 0.12, GOLD], [0.93 * r, 0.12, PALE], [0.86 * r, -0.14, AQUA], [0.6 * r, -h * 0.5, AQUA]], { n: lobes * 4, lobes, deep: 0.07, y }); };
  turned([[2.1, 0.5, STONE], [2.1, 1.35, GOLD], [2.2, 1.45, PALE], [1.75, 1.7, STONE], [1.2, 2.05, STONE], [0.95, 2.5, PALE]], { n: 32, lobes: 8, deep: 0.1 }); bowl(R1, Y1, 12);
  turned([[1.25, 3.45, STONE], [1.2, 4, GOLD], [0.95, 4.12, STONE], [0.55, 4.6, STONE], [0.62, 5.1, TEAL], [0.72, 5.4, TEAL], [0.5, 5.75, GOLD], [0.62, 5.95, PALE]], { n: 24, lobes: 6, deep: 0.08 }); bowl(R2, Y2, 10);
  turned([[0.8, 6.5, STONE], [0.62, 6.95, GOLD], [0.38, 7.2, STONE], [0.46, 7.8, CORAL], [0.5, 8.05, CORAL], [0.32, 8.35, GOLD], [0.4, 8.65, PALE]], { n: 20, lobes: 5, deep: 0.08 }); bowl(R3, Y3, 8);
  for (let k = 0; k < 8; k++) { const a = (k + 0.5) * TAU / 8, s = Math.sin(a), c = Math.cos(a); still.add(new T.TorusGeometry(0.62, 0.15, 6, 12, Math.PI * 1.25), k % 2 ? GOLD : PALE, [s * 1.62, 2.2, c * 1.62], [0, a - Math.PI / 2, 0], [1, 1.15, 1]).ball(k % 2 ? CORAL : TEAL, [s * 2.12, 1.05, c * 2.12], [0.2, 0.26, 0.2], 6, 5); }      // scrolls that carry the lowest bowl
  for (let k = 0; k < 10; k++) { const a = k * TAU / 10; still.ball(GOLD, [Math.sin(a) * R2 * 0.985, Y2 + 0.2, Math.cos(a) * R2 * 0.985], 0.13, 6, 4); }
  // the marigold: two rounds of petals and a dome of small ones, on a green cup
  still.cyl('#4f9a3f', [0, 9.4, 0], 0.22, 0.9, { sides: 7 }).cyl('#5fae45', [0, 9.95, 0], 0.3, 0.5, { top: 2.3, sides: 10 });
  for (const [n, r, y, tilt, size, c] of [[12, 0.86, 10.2, 0.25, [0.27, 0.09, 0.5], '#ff8f1f'], [10, 0.6, 10.4, 0.6, [0.25, 0.09, 0.42], '#ffb52e'], [7, 0.34, 10.58, 1, [0.2, 0.08, 0.3], '#ffd24a']]) for (let k = 0; k < n; k++) { const a = (k + (n % 2) / 2) * TAU / n, g = new T.SphereGeometry(1, 8, 5).scale(...size).rotateX(-tilt).rotateY(a); still.add(g, c, [Math.sin(a) * r, y, Math.cos(a) * r]); }
  still.ball(DEEP, [0, 10.62, 0], [0.2, 0.16, 0.2], 7, 5);

  /* ---------- the golden karts that race round between the first two bowls ---------- */
  const racers = new Batch(), kart = new Batch().box(GOLD, [0, 0.24, 0], [0.5, 0.2, 1.1]).box(DEEP, [0, 0.4, -0.38], [0.44, 0.26, 0.3]).box(GOLD, [0, 0.62, -0.5], [0.62, 0.05, 0.2]).ball(GOLD, [0, 0.62, -0.08], [0.17, 0.22, 0.17], 7, 5).ball(PALE, [0, 0.92, -0.06], 0.17, 8, 6).box(DEEP, [0, 0.34, 0.5], [0.6, 0.07, 0.18]);
  for (const x of [-0.32, 0.32]) for (const z of [-0.36, 0.36]) kart.cyl('#8a5a1c', [x, 0.17, z], 0.17, 0.15, { sides: 8, r: [0, 0, Math.PI / 2] });
  const LAPS = [CORAL, TEAL, '#8a5fc0', '#4fa04a', '#e0567f', '#3f7fc0'];
  for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + (k % 2 ? 0.12 : 0), r = 1.95 + (k % 2) * 0.22; racers.stamp(kart, Math.sin(a) * r, 0, Math.cos(a) * r, a + Math.PI / 2, 0.95).box(LAPS[k], [Math.sin(a + 0) * r, 0.36, Math.cos(a) * r], [0.5, 0.08, 0.66], [0, a + Math.PI / 2, 0]); }
  racers.add(new T.TorusGeometry(2.05, 0.09, 5, 36).rotateX(Math.PI / 2), PALE, [0, 0.02, 0]); for (let k = 0; k < 6; k++) { const a = (k + 0.5) * TAU / 6; racers.cyl(DEEP, [Math.sin(a) * 1.45, 0.02, Math.cos(a) * 1.45], 0.05, 1.25, { sides: 5, r: [Math.PI / 2, 0, -a] }); }
  const ring = racers.mesh(Kit.toon, true); ring.position.y = Y1 + 0.42;

  /* ---------- water ---------- */
  const time = { value: 0 }, near = { value: 1 };
  /* Lying in the basin and the bowls: v is the place in metres, w how far from the foam where water falls in, and the size of the pool */
  const pool = new T.BufferGeometry(); { const P = [], K = [], I = []; const flat = (ring, y, fall, top) => { const b = P.length / 3; P.push(0, y, 0); K.push(fall, top); for (const [x, z] of ring) { P.push(x, y, z); K.push(fall, top); } for (let i = 0; i < ring.length; i++) I.push(b, b + 1 + i, b + 1 + (i + 1) % ring.length); }, round = r => Array.from({ length: 24 }, (_, i) => [Math.sin(i / 24 * TAU) * r, Math.cos(i / 24 * TAU) * r]);
    flat(hex(0.845), LEVEL, R1 * 1.08, 0); flat(round(R1 * 0.88), Y1 + 0.02, R2 * 1.1, 1); flat(round(R2 * 0.88), Y2 + 0.02, R3 * 1.12, 1); flat(round(R3 * 0.88), Y3 + 0.02, 0.3, 1);
    pool.setAttribute('position', new T.Float32BufferAttribute(P, 3)); pool.setAttribute('kind', new T.Float32BufferAttribute(K, 2)); I.reverse(); pool.setIndex(I); }
  const NOISE = 'float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.5); } float soft(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }';
  const lying = new T.Mesh(pool, new T.ShaderMaterial({ uniforms: { time }, side: T.DoubleSide,
    vertexShader: 'attribute vec2 kind; varying vec2 p, k; varying vec3 eye; void main(){ p = position.xz; k = kind; vec4 w = modelMatrix * vec4(position, 1.); eye = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float time; varying vec2 p, k; varying vec3 eye; ${NOISE}
      void main(){
        float r = length(p), a = atan(p.x, p.y), far = abs(r - k.x), from = exp(-far * .55);
        float wave = sin(far * 5.5 - time * 7.) * from + .5 * sin(dot(p, vec2(2.1, 1.3)) + time * 1.7) * .5 + .35 * sin(dot(p, vec2(-1.7, 2.6)) - time * 1.3);
        float net = abs(sin(p.x * 2.3 + sin(p.y * 1.9 + time * .9) * 1.2) + sin(p.y * 2.7 + sin(p.x * 1.6 - time * .8) * 1.3));       // light on the bottom
        vec3 c = mix(vec3(.10, .52, .62), vec3(.34, .80, .82), .5 + .35 * wave);
        c += vec3(.5, .62, .5) * pow(max(0., 1. - net * .9), 4.) * .7;
        vec2 cell = floor(p * 3.); vec2 inside = fract(p * 3.) - .5; float coin = step(.88, hash(cell)) * step(length(inside + (hash(cell + 3.) - .5) * .5), .2) * (1. - k.y); c = mix(c, vec3(1., .80, .32) * (.75 + .25 * sin(time * 2. + hash(cell) * 40.)), coin * .8);       // wishes
        vec3 lamp = .5 + .5 * cos(vec3(0., 2.1, 4.2) + time * .35 + a); c += lamp * .20 * exp(-abs(r - 2.6) * .8) * (1. - k.y);        // lamps under water that change colour
        float sky = pow(1. - clamp(normalize(eye).y, 0., 1.), 3.); c = mix(c, vec3(.86, .95, .97), sky * (.42 + .3 * wave));
        float foam = smoothstep(.55, .0, far + soft(vec2(a * 9., time * 3.)) * .35 - .12); c = mix(c, vec3(.97, 1., 1.), foam * .9);
        float glint = step(.985, soft(p * 7. + time * vec2(.9, -.7))); c += glint * .5;
        gl_FragColor = vec4(c, 1.);
      }` }));
  /* Falling over the rims: a thin curtain with threads in it, one strand under every lobe of the bowl */
  const curtain = new T.BufferGeometry(); { const P = [], K = [], I = []; for (const [r, y, down, lobes] of [[R1, Y1, LEVEL, 12], [R2, Y2, Y1, 10], [R3, Y3, Y2, 8]]) { const n = lobes * 4, rows = 5, b = P.length / 3; for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) { const f = j / rows, a = i / n * TAU, out = r * (1.03 - 0.07 * (1 - Math.abs(Math.cos(a * lobes / 2)))) + 0.42 * f; P.push(Math.sin(a) * out, y + 0.13 - (y + 0.13 - down) * f * f, Math.cos(a) * out); K.push(i / n * lobes, f, (y - down)); } for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const q = b + j * (n + 1) + i; I.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } }
    curtain.setAttribute('position', new T.Float32BufferAttribute(P, 3)); curtain.setAttribute('kind', new T.Float32BufferAttribute(K, 3)); curtain.setIndex(I); }
  const falling = new T.Mesh(curtain, new T.ShaderMaterial({ uniforms: { time }, transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: 'attribute vec3 kind; uniform float time; varying vec3 k; void main(){ k = kind; vec3 p = position; p.xz *= 1. + .02 * sin(kind.x * 6.28 + time * 5.) * kind.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
    fragmentShader: `uniform float time; varying vec3 k; ${NOISE}
      void main(){
        float strand = pow(abs(cos(k.x * 3.14159)), 1.6), run = sqrt(k.y + .02) * k.z;       // it gathers where the rim is lowest and falls faster and faster
        float thread = soft(vec2(k.x * 9., run * 1.6 - time * 4.5)) * .6 + soft(vec2(k.x * 23., run * 3. - time * 7.)) * .5;
        float a = (.16 + .62 * strand) * smoothstep(.18, .85, thread + strand * .3) * mix(1., .72, k.y); a = max(a, .85 * smoothstep(.07, .0, k.y));
        gl_FragColor = vec4(mix(vec3(.70, .90, .95), vec3(1.), smoothstep(.4, .95, thread)), a);
      }` }));
  /* Drops: every one flies its own arc over and over, drawn as a streak along the way it goes. jet: how much its force comes and goes, and when */
  for (let i = 0; i < 14; i++) { const a = (i + 0.5) / 14 * TAU, r = 5.15, s = Math.sin(a), c = Math.cos(a); spout(s * r, LEVEL, c * r, -s * 1.75, 8.1, -c * 1.75, { life: 1.32, many: 20, size: 0.09, dance: 0.13, when: i % 2 * Math.PI }); }
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU, s = Math.sin(a), c = Math.cos(a); spout(s * 0.75, Y3 + 0.1, c * 0.75, s * 2.3, 2.6, c * 2.3, { life: 1.05, many: 12, size: 0.075, dance: 0.1, when: 1 }); }
  spout(0, 10.75, 0, 0, 10.2, 0, { life: 2.05, many: 120, size: 0.13, dance: 0.2, wide: 0.85, when: 2 });
  jets.push({ mist: 1, many: 34 });
  let sd = 7; const rnd = (a = 0, b = 1) => { sd = (sd * 16807) % 2147483647; return a + (b - a) * sd / 2147483647; }, A = [], B = [], C = [];
  for (const j of jets) for (let i = 0; i < j.many; i++) {
    if (j.mist) { const a = rnd(0, TAU), r = R1 * 1.08 + rnd(-0.3, 0.3); A.push(Math.sin(a) * r, LEVEL + 0.1, Math.cos(a) * r, rnd()); B.push(Math.sin(a) * 0.35, 0.7, Math.cos(a) * 0.35, 1.8); C.push(rnd(0.5, 0.95), 0, 0, 1); continue; }
    const w = j.wide || 0.12; A.push(j.x, j.y, j.z, (i + rnd(0, 0.8)) / j.many); B.push(j.vx + rnd(-w, w), j.vy * rnd(0.97, 1.02), j.vz + rnd(-w, w), j.life); C.push(j.size * rnd(0.7, 1.25), j.dance, j.when || 0, 0);
  }
  const quad = new T.InstancedBufferGeometry(); quad.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]); quad.instanceCount = A.length / 4;
  for (const [name, data] of [['from', A], ['fly', B], ['look', C]]) quad.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(data), 4));
  const drops = new T.Mesh(quad, new T.ShaderMaterial({ uniforms: { time, near }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 from, fly, look; uniform float time; varying vec2 p; varying float a;
      void main(){
        float t = fract(time / fly.w + from.w) * fly.w, u = t / fly.w, k = 1. + look.y * (sin(time * .9 + look.z) * .7 + sin(time * 2.3 + look.z * 2.) * .3 - .5); p = position.xy;
        vec3 v = fly.xyz * (look.w > .5 ? 1. : k), g = vec3(0., look.w > .5 ? 0. : -9.8, 0.), q = from.xyz + v * t + g * t * t * .5; vec4 e = modelViewMatrix * vec4(q, 1.); vec3 s = mat3(modelViewMatrix) * (v + g * t);
        float speed = length(s.xy); vec2 along = speed > .01 ? s.xy / speed : vec2(0., 1.), side = vec2(along.y, -along.x);
        if (look.w > .5) { e.xy += position.xy * look.x * (.5 + u); a = .20 * sin(u * 3.1416); }
        else { e.xy += side * position.x * look.x * (1. + u * .5) + along * position.y * (look.x + speed * .032); a = .85 * smoothstep(0., .06, u) * smoothstep(1., .8, u) * smoothstep(${(LEVEL - 0.15).toFixed(2)}, ${(LEVEL + 0.1).toFixed(2)}, q.y); }
        gl_Position = projectionMatrix * e;
      }`,
    fragmentShader: 'uniform float near; varying vec2 p; varying float a; void main(){ float r = dot(p, p); if (r > 1.) discard; gl_FragColor = vec4(mix(vec3(.80, .94, .98), vec3(1.), 1. - r), a * near * (1. - r * r)); }' }));
  drops.frustumCulled = false; for (const o of [falling, drops]) o.renderOrder = 3;
  group.add(lying, falling, drops, ring);
  /* now: seconds; far: metres from the camera's kart */
  const update = (now, far) => { time.value = now % 3600; ring.rotation.y = now * 0.9; near.value = Math.max(0, Math.min(1, (330 - far) / 60)); drops.visible = far < 330; ring.castShadow = far < 120; };
  group.scale.setScalar(SIZE);
  return { still, size: SIZE, group, update };
};
