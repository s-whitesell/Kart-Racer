/* Frostfire Fjord as a place: a tin-roofed harbour under the northern lights, geysers, a glacier with a blue cave through it, a road behind
   a waterfall, a lava field below a live volcano and a black beach. Built with the tools of world.js; the rules of what moves are in elements.js.
   map(x, y) has x to the right and y up, as on the minimap. The sea is on the left. Everything that changes lives inside iceland(), so it can be built again. */
{
  const T = THREE, Track = globalThis.Track.course('iceland'), { pts, N, L, zones, shelf } = Track, TAU = Math.PI * 2;
  const { Batch, trim, tiles, fit, LAST, shape, canvas, texture, fitText, makeSun, smooth, lerp, clamp01, decal } = World.tools;
  const SECTORS = 24, HAZE = '#1f4664', CAVE = zones.cave, FALLS = zones.falls, LAVA = zones.lava, BEACH = zones.beach;
  const TIN = ['#d8433f', '#f2b632', '#2f8fc4', '#3aa56b', '#f07b3a', '#7d5bc0', '#e9edf0', '#1f6f86', '#e5679a'], ROOF = ['#8f2f35', '#33506b', '#3b4654', '#7a3b2c', '#2c5f58'], WINDOW = ['#ffd978', '#ffc65c', '#ffe7a0'];

  let seed = 31;
  const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
  const pick = list => list[Math.floor(rnd() * list.length)];
  const map = (x, y) => ({ x: -x, z: y }), inside = ([a, b], s) => s >= a && s <= b;
  const inTown = s => s > zones.town[0] || s < zones.town[1];
  const kindAt = s => inTown(s) ? 'town' : inside(CAVE, s) ? 'ice' : inside(LAVA, s) ? 'lava' : inside(BEACH, s) ? 'sand' : inside(zones.geysers, s) ? 'gravel' : 'road';
  const wave = (x, z) => 0.55 * Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.025 + 0.4) + 0.3 * Math.sin(x * 0.05 - z * 0.043) + 0.15 * Math.cos(x * 0.1 + z * 0.09);
  const bumps = (a, b) => { const q = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return q - Math.floor(q); };
  function nearest(x, z) {
    let best = Infinity, hint = 0;
    for (let i = 0; i < N; i += 6) { const p = pts[i], q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < best) { best = q; hint = i; } }
    return Track.project(x, z, hint);
  }

  /* ---------- the lie of the land ---------- */
  const SHORE = [[-900, -345], [-430, -330], [-260, -306], [-120, -288], [20, -286], [150, -286], [250, -326], [340, -326], [430, -306], [476, -250], [500, -180], [560, -120], [900, -110], [900, 170], [520, 190], [450, 215], [428, 250], [420, 300], [378, 400], [420, 450], [900, 480], [900, 900], [-900, 900]].map(([x, y]) => map(x, y));
  function shoreDistance(x, z) {                                   // + on land
    let best = Infinity, odd = false;
    for (let i = 0, j = SHORE.length - 1; i < SHORE.length; j = i++) {
      const a = SHORE[i], b = SHORE[j], ux = b.x - a.x, uz = b.z - a.z, f = clamp01(((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz));
      best = Math.min(best, (x - a.x - ux * f) ** 2 + (z - a.z - uz * f) ** 2);
      if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) odd = !odd;
    }
    return Math.sqrt(best) * (odd ? 1 : -1);
  }
  let known = null;                                                // the ground never changes, so it is worked out once
  function makeLand() {
    if (known) return known;
    const X0 = -640, Z0 = -430, CELL = 7, W = 184, H = 146, count = W * H, seen = new Float32Array(count), height = new Float32Array(count), dist = new Float32Array(count), road = new Uint8Array(count), at = new Float32Array(count);
    for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q++) {
      const x = X0 + i * CELL, z = Z0 + j * CELL, p = nearest(x, z), s = p.s, D = p.dist, room = p.half, w = wave(x, z), c = Track.at(s).y;
      let sum = 0, weight = 0;
      if (D > room + 6) for (let k = 0; k < N; k += 14) { const r = pts[k], u = 1 / ((r.x - x) ** 2 + (r.z - z) ** 2) ** 2; sum += r.y * u; weight += u; }
      let y = (D > room + 6 ? lerp(c, sum / weight, smooth(room + 6, room + 50, D)) : c) - 0.4 + w * 1.4 * smooth(room + 5, room + 25, D);
      const high = smooth(1060, 1300, s) * (1 - smooth(1900, 2080, s)), gey = smooth(700, 800, s) * (1 - smooth(1000, 1050, s));
      y += high * (10 + 12 * w) * smooth(room + 8, room + 70, D) + (30 + 14 * w) * smooth(room + 40, room + 150, D) * smooth(-40, 120, z);
      if (p.d > 0) y += gey * (7.6 * smooth(room - 1, room + 2, D) + 26 * smooth(room + 8, room + 50, D));       // the hill the shelf is cut from
      if (s > FALLS[0] - 60 && s < FALLS[1] + 40 && p.d < 0) y += 21 * smooth(room + 1, room + 12, D) * smooth(FALLS[0] - 60, FALLS[0], s) * (1 - smooth(FALLS[1], FALLS[1] + 40, s));
      { const off = s < CAVE[0] ? CAVE[0] - s : s > CAVE[1] ? s - CAVE[1] : 0, along = 1 - smooth(0, 46, off); if (along > 0) y += 20 * along * (1 - smooth(36, 90, D)) * (off ? smooth(room + 3, room + 10, D) : 1); }
      const melt = smooth(LAVA[0] - 6, LAVA[0] + 25, s) * (1 - smooth(LAVA[1] - 25, LAVA[1] + 6, s)); if (D > room + 3) y = lerp(y, c - 6 + w * 2 + 20 * smooth(room + 28, room + 80, D), melt * smooth(room + 3, room + 8, D));
      const shore = Math.max(shoreDistance(x, z), room + (inside(BEACH, s) ? 5 : 9) - D);
      y = lerp(-6 + w, Math.max(y, -6), inside(BEACH, s) ? smooth(-12, 8, shore) : smooth(-3, 7, shore + w * 2));
      seen[q] = y; dist[q] = D - room; at[q] = s; road[q] = inside(CAVE, s) ? 2 : 1;
      height[q] = y - (road[q] === 1 ? 1.2 * (1 - smooth(-1.5, 1.5, dist[q])) : 0);
    }
    const y = (x, z) => {
      const fx = Math.max(0, Math.min(W - 1.001, (x - X0) / CELL)), fz = Math.max(0, Math.min(H - 1.001, (z - Z0) / CELL)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, q = j * W + i;
      return lerp(lerp(height[q], height[q + 1], u), lerp(height[q + W], height[q + W + 1], u), v);
    };
    return known = { X0, Z0, CELL, W, H, seen, height, dist, road, at, y };
  }
  function addLand(group, land) {
    const { X0, Z0, CELL, W, H, height, seen, dist, road, at } = land, P = new Float32Array(W * H * 3), C = new Float32Array(W * H * 3), idx = [], c = new T.Color();
    const [moss, heath, snow, blue, sand, rock, ash, ochre] = ['#5f9468', '#8d8a5c', '#eaf6ff', '#8fc6ea', '#34384a', '#5c6478', '#3b3440', '#c99a62'].map(v => new T.Color(v));
    for (let q = 0; q < W * H; q++) {
      const i = q % W, j = (q - i) / W, x = X0 + i * CELL, z = Z0 + j * CELL, y = seen[q], s = at[q], w = wave(x * 1.7 + 40, z * 1.7);
      P.set([x, height[q], z], q * 3);
      const steep = Math.hypot(seen[q - (i > 0)] - seen[q + (i < W - 1)], seen[q - (j ? W : 0)] - seen[q + (j < H - 1 ? W : 0)]) / (2 * CELL);
      c.copy(moss).lerp(heath, smooth(-0.3, 0.5, w));
      c.lerp(ochre, 0.75 * smooth(690, 760, s) * (1 - smooth(1000, 1060, s)) * (1 - smooth(8, 40, dist[q])));
      c.lerp(rock, smooth(0.5, 0.95, steep)).lerp(snow, smooth(24, 31, y + w * 7) * (1 - 0.65 * smooth(0.8, 1.5, steep)));
      c.lerp(ash, smooth(LAVA[0] - 60, LAVA[0], s) * (1 - smooth(LAVA[1], LAVA[1] + 60, s)));
      c.lerp(blue, inside([CAVE[0] - 40, CAVE[1] + 40], s) ? 0.5 * smooth(0.3, 1, steep) : 0);
      c.lerp(sand, 1 - smooth(1.6, 3.4, y)); if (inside([BEACH[0] - 30, BEACH[1] + 10], s)) c.lerp(sand, 1 - smooth(14, 34, dist[q]));
      C.set([c.r, c.g, c.b], q * 3);
      if (!i || !j) continue;
      const quad = [q - W - 1, q - W, q - 1, q], low = Math.min(...quad.map(k => dist[k]));
      if (quad.every(k => dist[k] < -3 && road[k] === 1) || quad.every(k => height[k] < -4.5)) continue;
      if (low < 5 && quad.some(k => road[k] === 2) && quad.some(k => road[k] !== 2)) continue;                         // the mouths of the cave
      idx.push(quad[0], quad[2], quad[1], quad[1], quad[2], quad[3]);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })); m.receiveShadow = true; tiles(group, m, 300);
  }

  /* ---------- sky and sea ---------- */
  const NOISE = `float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;
  function addSky(group, time) {
    const sky = new T.Mesh(new T.SphereGeometry(1, 32, 20), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false, uniforms: { time },
      vertexShader: 'varying vec3 v; void main(){ v = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 v; uniform float time; ${NOISE}
        void main(){ vec3 n = normalize(v); float y = max(n.y, 0.);
          vec3 c = mix(vec3(.013, .061, .127), vec3(.012, .03, .1), smoothstep(.0, .3, y)); c = mix(c, vec3(.006, .01, .045), smoothstep(.3, .9, y));
          c += vec3(.5, .13, .02) * pow(max(dot(normalize(n.xz + 1e-4), normalize(vec2(-1., .0))), 0.), 14.) * exp(-y * 7.) * .7;       // the volcano's glow
          vec2 p = n.xz / (y + .22);
          for (int k = 0; k < 3; k++) {                            // three curtains of light, their feet winding across the sky
            float f = float(k), t = time * .05 + f * 7.;
            float bend = sin(p.x * (.9 + f * .3) + t) * .55 + sin(p.x * 2.3 - t * 1.7 + f) * .22, d = p.y - bend - (f - 1.) * 1.25;
            float body = smoothstep(-.05, .06, d) * exp(-max(d, 0.) * 2.4), rays = .5 + .7 * noise(vec2(p.x * 9. + bend * 5., time * .35 + f * 9.));
            float where = .45 + .55 * sin(p.x * .8 + t * 1.3 + f * 2.);
            c += mix(vec3(.05, .95, .45), vec3(.55, .16, .85), smoothstep(.1, 1.1, d)) * body * rays * where * smoothstep(.03, .22, y) * .62;
          }
          vec2 g = n.xz / (1. + y) * 95.; float h = hash(floor(g)); c += step(.972, h) * smoothstep(.32, .05, length(fract(g) - .5)) * smoothstep(.03, .2, y) * (.5 + .5 * sin(time * 2. + h * 900.));
          float m = dot(n, normalize(vec3(.5, .42, -.62))); c = mix(c, vec3(.9, .95, 1.), smoothstep(.9988, .9991, m)); c += vec3(.12, .17, .25) * pow(max(m, 0.), 60.);
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }));
    sky.frustumCulled = false; sky.renderOrder = LAST; group.add(sky);
  }
  function addSea(group, time) {
    const sea = new T.Mesh(new T.PlaneGeometry(3200, 3200).rotateX(-Math.PI / 2), new T.ShaderMaterial({
      uniforms: { time }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 p; uniform float time;
        void main(){ vec3 e = p - cameraPosition; float far = length(e), graze = pow(1. - max(-e.y / far, 0.), 3.), fine = 1. - smoothstep(80., 420., far);
          float a = sin(p.x * .23 + 2. * sin(p.z * .07 + time * .4) + time), b = sin(p.z * .31 + 2. * sin(p.x * .09 - time * .3) - time * .8);
          vec3 c = mix(vec3(.012, .065, .12), vec3(.02, .14, .19), .5 + .5 * a * fine);
          c += vec3(.03, .5, .3) * graze * (.22 + .3 * smoothstep(.2, 1., a * b) * fine) * (.6 + .4 * sin(p.x * .012 + p.z * .02 + time * .1));
          c += vec3(.5, .7, .8) * smoothstep(.86, .99, a * b) * fine * .3;
          c = mix(c, vec3(.013, .061, .127), smoothstep(350., 1100., far)); gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    })); sea.renderOrder = LAST - 1; group.add(sea);
  }

  /* ---------- strips along the road ---------- */
  function strip(o, s0, s1, across, lift, cols, uvAt, step = 2) {
    const stops = []; for (let s = s0; s < s1 - 0.01; s += step) stops.push(s); stops.push(s1);
    const row = cols + 1, base = o.pos.length / 3;
    stops.forEach((s, r) => {
      const c = Track.at(s), [d1, d0] = across(c, s), cos = Math.cos(c.h), sin = Math.sin(c.h);
      for (let k = 0; k <= cols; k++) {
        const f = k / cols, d = lerp(d1, d0, f), up = typeof lift === 'function' ? lift(s, d) : lift;
        o.pos.push(c.x + cos * d, c.y + up, c.z - sin * d); o.nor.push(0, 1, 0); o.uv.push(...uvAt(f, s, (s - s0) / (s1 - s0), d));
        if (r && k) { const q = base + r * row + k; o.idx.push(q - row - 1, q - row, q - 1, q - 1, q - row, q); }
      }
    });
  }
  function stripMesh(build, material) {
    const o = { pos: [], nor: [], uv: [], idx: [] }; build(o);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(o.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(o.nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(o.uv, 2)); g.setIndex(o.idx);
    const m = new T.Mesh(g, material); m.receiveShadow = true; return m;
  }
  /* A cross-section drawn along the road: section(s) gives [d, height above the road, colour] from one end to the other. Faceted, so it needs no normals */
  const tone = new T.Color();
  function extrude(sector, s0, s1, step, section, shade = 0.12) {
    let last = null;
    for (let s = s0; ; s = Math.min(s1, s + step)) {
      const c = Track.at(s), cos = Math.cos(c.h), sin = Math.sin(c.h), now = section(s, c).map(([d, y, col]) => [c.x + cos * d, c.y + y, c.z - sin * d, col]);
      if (last) { const b = sector(s - step / 2); for (let k = 0; k + 1 < now.length; k++) { if (!now[k][3]) continue; const q = b.size; tone.set(now[k][3]).multiplyScalar(1 - shade + 2 * shade * bumps(Math.round(s), k)); for (const v of [last[k], last[k + 1], now[k], now[k + 1]]) b.vertex(v[0], v[1], v[2], 0, 1, 0, tone); b.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
      last = now; if (s >= s1) break;
    }
  }

  const WIDE = { town: 25, road: 25, ice: 28, lava: 34, sand: 44, gravel: 40 };
  function surface(kind, renderer) {
    const wide = WIDE[kind], half = wide / 2;
    return texture(canvas(1024, 1024, (g, w, h) => {
      const m = w / wide, box = (d0, d1, y0, y1, c) => { g.fillStyle = c; g.fillRect((d0 + half) * m, y0 * h, (d1 - d0) * m, (y1 - y0) * h); };
      const base = { town: '#6f7a92', road: '#566080', ice: '#2f7fb8', lava: '#474050', sand: '#3a4058', gravel: '#c4966c' }[kind]; g.fillStyle = base; g.fillRect(0, 0, w, h);
      const light = { ice: 'rgba(190,240,255,.13)', sand: 'rgba(170,190,230,.10)' }[kind] || 'rgba(255,255,255,.055)', dark = kind === 'gravel' ? 'rgba(90,50,30,.13)' : 'rgba(10,10,40,.09)';
      for (let i = 0; i < 4500; i++) { g.fillStyle = i % 2 ? light : dark; const z = kind === 'ice' ? rnd(10, 70) : rnd(3, 9); g.fillRect(rnd(0, w - z), rnd(0, h - 6), z, rnd(2, 6)); }
      if (kind === 'town') {
        for (let i = 0; i < 28; i++) for (let k = 0; k < 24; k++) { g.fillStyle = `rgba(${bumps(i, k) > 0.5 ? '220,230,255' : '30,35,70'},.09)`; g.fillRect(k * w / 24 + 2 + (i % 2) * 18, i * h / 28 + 2, w / 24 - 4, h / 28 - 4); }
        for (const e of [-1, 1]) box(e * 10 - 0.14, e * 10 + 0.14, 0, 1, '#f3f7ff'); for (const y of [0.05, 0.55]) box(-0.17, 0.17, y, y + 0.22, '#ffd95a');
      } else if (kind === 'road') {
        for (const e of [-1, 1]) box(e * 11 - 0.16, e * 11 + 0.16, 0, 1, '#f3f7ff'); for (const y of [0.05, 0.55]) box(-0.19, 0.19, y, y + 0.22, '#f3f7ff');
      } else if (kind === 'ice') {
        g.lineWidth = 3; for (let i = 0; i < 26; i++) { g.strokeStyle = i % 3 ? 'rgba(200,245,255,.35)' : 'rgba(10,50,110,.35)'; g.beginPath(); let x = rnd(0, w), y = rnd(40, h - 200); g.moveTo(x, y); for (let k = 0; k < 4; k++) g.lineTo(x += rnd(-70, 70), y += rnd(10, 45)); g.stroke(); }
        for (const e of [-1, 1]) box(e * 12.6 - 0.18, e * 12.6 + 0.18, 0, 1, '#c9f4ff');
      } else if (kind === 'lava') {
        g.lineWidth = 5; for (let i = 0; i < 9; i++) { g.strokeStyle = 'rgba(255,110,30,.55)'; const e = i % 2 ? 1 : -1; g.beginPath(); let x = w / 2 + e * rnd(0.36, 0.5) * w, y = rnd(30, h - 260); g.moveTo(x, y); for (let k = 0; k < 5; k++) g.lineTo(x -= e * rnd(-12, 24), y += rnd(12, 48)); g.stroke(); }
        for (const y of [0.05, 0.55]) box(-0.2, 0.2, y, y + 0.22, '#ffd27a'); for (const e of [-1, 1]) box(e * 15.4 - 0.18, e * 15.4 + 0.18, 0, 1, '#ffb45a');
      } else if (kind === 'sand') {
        for (const d of [-12, -6.5, 6, 13]) for (const k of [-0.9, 0.9]) for (let i = 0; i < 64; i++) box(d + k - 0.28, d + k + 0.28, i / 64, i / 64 + 0.008, 'rgba(12,14,30,.35)');
        for (let i = 0; i < 220; i++) { g.fillStyle = pick(['#6b7694', '#20253a', '#8b97b5']); g.beginPath(); g.ellipse(rnd(0, w), rnd(6, h - 6), rnd(2, 5), rnd(2, 4), 0, 0, 7); g.fill(); }
      } else for (const e of [-1, 1]) for (let i = 0; i < 6; i++) box(e * 18.4 - 0.25, e * 18.4 + 0.25, i / 6, i / 6 + 0.09, '#fff1cf');
    }), renderer, true);
  }

  function addRoad(group, renderer, time) {
    const full = p => [p.half + 0.05, -p.half - 0.05], skins = {};
    const cuts = [0, zones.town[1], zones.geysers[0], zones.geysers[1], ...CAVE, ...LAVA, ...BEACH, zones.town[0], L];
    for (let k = 0; k + 1 < cuts.length; k++) if (cuts[k + 1] - cuts[k] > 1) {
      const kind = kindAt((cuts[k] + cuts[k + 1]) / 2), skin = skins[kind] ||= new T.MeshLambertMaterial({ map: surface(kind, renderer) });
      for (let s = cuts[k]; s < cuts[k + 1] - 1; s += 180) group.add(stripMesh(o => strip(o, s, Math.min(cuts[k + 1], s + 180), full, 0, 4, (f, q) => [f, q / 24]), skin));
    }
    const chequer = texture(canvas(1024, 192, (g, w, h) => { for (let i = 0; i < 20; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#ffffff' : '#1d2848'; g.fillRect(i * w / 20, j * h / 4, w / 20 + 1, h / 4 + 1); } }), renderer);
    group.add(stripMesh(o => strip(o, 0, 6, full, 0.03, 6, (f, s, t) => [f, t]), new T.MeshLambertMaterial({ map: chequer, ...decal })));
    // the high road
    group.add(stripMesh(o => strip(o, shelf.from, shelf.to, p => [p.half + 0.05, shelf.edge], shelf.high, 3, (f, s) => [f * 0.45 + 0.1, s / 24]), skins.gravel));

    const flat = 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
    group.add(stripMesh(o => Track.pads.forEach(p => strip(o, p.s - 3.5, p.s + 3.5, () => [p.d + 3.4, p.d - 3.4], 0.05 + Track.rise(p.s, p.d), 3, (f, s, t) => [f, t])), new T.ShaderMaterial({
      uniforms: { time }, transparent: true, depthWrite: false, ...decal, vertexShader: flat,
      fragmentShader: `varying vec2 v; uniform float time;
        void main(){ vec2 p = (v - .5) * vec2(6.8, 7.), q = abs(p) - vec2(2.6, 2.7); float edge = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .7, aa = fwidth(edge) + .02;
          float c = (p.y + abs(p.x) * .8 + 2.6) / 2.1, saw = abs(fract(c) - .5), w = fwidth(c) + .02, chev = smoothstep(.27 + w, .27 - w, saw) * step(abs(p.x), 2.55) * step(0., c) * step(c, 3.), beat = .5 + .5 * sin(time * 5. - floor(c) * 1.5);
          vec3 col = mix(vec3(.35, .02, .6), vec3(.65, .05, .7), v.y); col = mix(col, mix(vec3(1., .75, .15), vec3(1., 1., .75), beat), chev); col = mix(col, vec3(1., .97, .85), smoothstep(-.32 - aa, -.32 + aa, edge));
          gl_FragColor = vec4(col, 1. - smoothstep(-aa, aa, edge));
          #include <colorspace_fragment>
        }` })));
    // slippery ice: bright, glassy and outlined, so it can be read from far off
    group.add(stripMesh(o => Track.slick.forEach(([s, d, rs, rd]) => strip(o, s - rs, s + rs, () => [d + rd, d - rd], 0.04, 4, (f, q, t) => [f, t])), new T.ShaderMaterial({
      uniforms: { time }, transparent: true, depthWrite: false, ...decal, vertexShader: flat,
      fragmentShader: `varying vec2 v; uniform float time;
        void main(){ vec2 p = (v - .5) * 2.; float r = length(p) + .03 * sin(atan(p.y, p.x) * 7.), a = 1. - smoothstep(.97, 1., r); if (a < .01) discard;
          float sweep = smoothstep(.12, .0, abs(fract(v.y * .8 + v.x * .35 - time * .22) - .5)); vec3 c = mix(vec3(.30, .85, 1.), vec3(.62, .97, 1.), r * r); c = mix(c, vec3(1.), max(sweep * .75, smoothstep(.86, .9, r)));
          gl_FragColor = vec4(c, a * .88);
          #include <colorspace_fragment>
        }` })));
  }

  /* Molten rock beside the road and in the volcano: dark crust that drifts, with light between the plates */
  const molten = time => new T.ShaderMaterial({
    uniforms: { time }, side: T.DoubleSide, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 p; uniform float time; ${NOISE}
      void main(){ vec2 q = p.xz * .16 + vec2(time * .07, time * .04); float a = noise(q + 2. * noise(q * .6 - time * .05)), vein = 1. - smoothstep(.0, .2, abs(a - .5)), big = noise(p.xz * .05 - time * .06);
        vec3 c = mix(vec3(.13, .02, .02), vec3(.75, .07, .01), big); c = mix(c, vec3(1., .33, .02), vein); c = mix(c, vec3(1., .85, .3), smoothstep(.7, 1., vein) * (.4 + .6 * big));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }` });

  /* A soft round picture for steam, mist and glow */
  let puff = null;
  const soft = () => puff ||= new T.CanvasTexture(canvas(64, 64, g => { const f = g.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, 'rgba(255,255,255,1)'); f.addColorStop(0.45, 'rgba(255,255,255,.5)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 64, 64); }));
  const cloud = (group, color, opacity, add = false) => { const m = new T.Sprite(new T.SpriteMaterial({ map: soft(), color, opacity, transparent: true, depthWrite: false, fog: false, blending: add ? T.AdditiveBlending : T.NormalBlending })); m.raycast = () => {}; group.add(m); return m; };

  /* ---------- everything that stands still ---------- */
  const prism = () => shape('icegable', () => { const g = new T.CylinderGeometry(0.5774, 0.5774, 1, 3, 1).toNonIndexed().rotateX(-Math.PI / 2), p = g.attributes.position; let a = 9, b = -9; for (let i = 0; i < p.count; i++) { a = Math.min(a, p.getY(i)); b = Math.max(b, p.getY(i)); } for (let i = 0; i < p.count; i++) p.setY(i, (p.getY(i) - a) / (b - a)); g.computeVertexNormals(); g.setIndex([...Array(p.count).keys()]); return g; });
  const crag = () => shape('crag', () => { const g = new T.IcosahedronGeometry(1, 0); g.setIndex([...Array(g.attributes.position.count).keys()]); return g; });

  function addScenery(group, land, renderer, time) {
    const lists = () => Array.from({ length: SECTORS }, () => new Batch()), near = lists(), rocky = lists(), bright = lists(), far = new Batch();
    const sectorOf = s => Math.floor(Track.mod(s, L) / L * SECTORS) % SECTORS, stone = s => rocky[sectorOf(s)], solid = s => near[sectorOf(s)], shine = s => bright[sectorOf(s)];
    const spot = (s, e, out) => Track.point(s, e * (Track.at(s).half + out)), facing = (p, e) => p.h - e * Math.PI / 2;
    const taken = [], free = (x, z, r) => taken.every(t => (t[0] - x) ** 2 + (t[1] - z) ** 2 > (t[2] + r) ** 2), claim = (x, z, r) => taken.push([x, z, r]);
    const rock = (b, c, x, y, z, r, tall = 1) => b.add(crag(), c, [x, y, z], [rnd(0, 6), rnd(0, 6), rnd(0, 6)], [r * rnd(0.8, 1.2), r * tall * rnd(0.8, 1.2), r * rnd(0.8, 1.2)]);

    /* Edges of the road */
    const EDGE = {
      town: [['#e9eef5', 0.8], ['#c93f44', 0.8], 0.6], road: [['#dfe9f5', 0.7], ['#dfe9f5', 0.7], 0.5], ice: [['#7fd4f5', 0.9], ['#a8ecff', 0.9], 0.6], lava: [['#6a5b66', 0.55], ['#ff8a2a', 0.55], 0.7], sand: [['#4d556e', 0.7], ['#4d556e', 0.7], 0.9], gravel: [['#b8977a', 0.8], ['#d9bd98', 0.8], 0.8],
    };
    for (let s = 0; s < L; s += 4) {
      const [a, b, w] = EDGE[kindAt(s + 2)], [c, h] = Math.round(s / 4) % 2 ? a : b, sea = inside(BEACH, s + 2);
      for (const e of [1, -1]) {
        if (sea && e > 0) continue;
        extrude(stone, s, Math.min(L, s + 4), 4, (q, p) => [[e * p.half, -0.2, c], [e * p.half, h, c], [e * (p.half + w), h, c], [e * (p.half + w + 0.5), -1.6, null]], 0.04);
      }
    }
    // yellow marker posts with lit reflectors, as on every winter road up here
    for (let s = 612; s < 2920; s += 12) if (!inside(CAVE, s)) for (const e of [1, -1]) {
      if (inside(FALLS, s) || inside(BEACH, s) && e > 0) continue; const p = spot(s, e, 1.3); solid(s).box('#ffc928', [p.x, p.y + 0.8, p.z], [0.22, 1.9, 0.22], [0, p.h, 0]); shine(s).box(e > 0 ? '#ffffff' : '#ff9a3c', [p.x, p.y + 1.55, p.z], [0.3, 0.34, 0.3], [0, p.h, 0]);
    }

    /* The shelf: a face of basalt columns, which runs out from the rail as a rising buttress */
    const cols = ['#5f6680', '#747c98', '#4c5269', '#69718c'];
    extrude(stone, shelf.from - shelf.lead, shelf.from, 2, (s, c) => { const f = shelf.foot(s), up = Math.max(0.2, shelf.high * (s - shelf.from + shelf.lead) / shelf.lead); return [[f, -0.2, cols[Math.round(s / 2) % 4]], [f + 0.2, up, '#c79a6b'], [c.half + 1.5, up + 0.2, '#c79a6b']]; });
    extrude(stone, shelf.from, shelf.to, 2, s => [[shelf.edge, -0.2, cols[Math.round(s / 2) % 4]], [shelf.edge + (Math.round(s / 2) % 2) * 0.35, shelf.high - 0.5, cols[Math.round(s / 2 + 1) % 4]], [shelf.edge, shelf.high + 0.7, '#ffe3ae'], [shelf.edge + 0.7, shelf.high + 0.7, '#ffe3ae'], [shelf.edge + 0.7, shelf.high, null]]);
    { const b = stone(shelf.to), c = Track.at(shelf.to); const a = Track.point(shelf.to + 0.1, shelf.edge), z = Track.point(shelf.to + 0.1, c.half + 2), q = b.size; tone.set('#5f6680'); for (const p of [a, z]) for (const y of [-0.3, shelf.high]) b.vertex(p.x, c.y + y, p.z, 0, 1, 0, tone); b.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    extrude(stone, shelf.from, shelf.to, 4, (s, c) => [[c.half, shelf.high - 0.2, '#b8977a'], [c.half, shelf.high + 1, '#d9bd98'], [c.half + 1, shelf.high + 1, '#8f7a68'], [c.half + 4, shelf.high + 4 + 3 * bumps(Math.round(s), 5), null]]);
    for (let s = shelf.from + 6; s < shelf.to; s += 12) { const p = Track.point(s, shelf.edge + 0.4); shine(s).box('#ffd23a', [p.x, p.y + shelf.high * (Track.above ? 0 : 0) + 1.1, p.z], [0.4, 0.6, 0.4]); }

    /* The cave: a vault of blue facets lit from inside, with crystals along the walls */
    const vault = ['#1e6fc0', '#2a8fd8', '#48b4ee', '#7bdcff', '#b4f3ff', '#7bdcff', '#48b4ee', '#2a8fd8', '#1e6fc0'];
    extrude(shine, CAVE[0], CAVE[1], 5, (s, c) => vault.concat(null).map((v, k) => { const a = k / 9 * Math.PI, i = Math.round(s / 5), j = k % 9 ? (bumps(i, k) - 0.5) * 2 : 0, r = c.half + 1.2 + j; return [Math.cos(a) * r, k % 9 ? Math.max(0, Math.sin(a) * (11.5 + j) + 0.6) : -0.2, v]; }), 0.3);
    for (let s = CAVE[0] + 8; s < CAVE[1] - 4; s += 9) for (const e of [1, -1]) if (rnd() < 0.7) { const p = spot(s, e, rnd(-0.2, 0.5)); for (let i = 0; i < 3; i++) shine(s).cyl(pick(['#9bf0ff', '#d8fbff', '#c3a8ff', '#6fd6ff']), [p.x + rnd(-1, 1), p.y + 1, p.z + rnd(-1, 1)], rnd(0.3, 0.7), rnd(2, 5), { top: 0.05, sides: 5, r: [rnd(-0.35, 0.35), 0, rnd(-0.35, 0.35)] }); }
    for (let s = CAVE[0] + 5; s < CAVE[1]; s += 6) { const p = Track.point(s, rnd(-9, 9)), t = rnd(1.5, 3.6); shine(s).cyl(pick(['#c8f6ff', '#8fe2ff']), [p.x, p.y + 11.4 - t / 2, p.z], 0.05, t, { top: 9, sides: 5 }); }
    CAVE.forEach((s, m) => { const c = Track.at(s), out = m ? 1 : -1; for (let k = 0; k <= 12; k++) { const a = k / 12 * Math.PI, r = c.half + 5, p = Track.point(s + out * rnd(-0.5, 1.5), Math.cos(a) * r); rock(stone(s), pick(['#d9f1ff', '#a9dcf7', '#ffffff', '#8cc8ee']), p.x, c.y + Math.sin(a) * 15.5, p.z, rnd(4, 5.4)); }
      for (const e of [-1, 1]) for (let k = 0; k < 4; k++) { const p = Track.point(s + out, e * (c.half + 9 + k * 5)); rock(stone(s), pick(['#d9f1ff', '#a9dcf7', '#ffffff']), p.x, c.y + 7 + (k % 2) * 6, p.z, 8); } });
    for (let i = 0; i < 46; i++) { const s = pick([rnd(1090, 1370), rnd(1722, 1930)]), e = pick([1, -1]), p = spot(s, e, rnd(6, 34)); if (!free(p.x, p.z, 4) || nearest(p.x, p.z).dist < 19) continue; claim(p.x, p.z, 4); rock(stone(s), pick(['#c9ecff', '#8fd0f2', '#eaf8ff']), p.x, land.y(p.x, p.z) + 0.8, p.z, rnd(1.6, 4.2), 1.6); }

    /* Behind the waterfall: a wall of rock on the right, a roof over the road, the water on the left */
    extrude(stone, FALLS[0], FALLS[1], 4, (s, c) => { const i = Math.round(s / 4), j = k => bumps(i, k) * 1.5; return [[-c.half - 0.5, -0.5, '#4f5b74'], [-c.half - 1.4 - j(1), 4, '#5d6a86'], [-c.half - 0.6 - j(2), 8, '#4a566e'], [-c.half + 2, 11.2 + j(3), '#56627c'], [0, 12.4 + j(4), '#4a566e'], [c.half + 1, 12 + j(5), '#5d6a86'], [c.half + 3.4, 14 + j(6), '#5f9468'], [c.half - 4, 17.5, '#6ba377'], [-c.half, 20, '#5f9468'], [-c.half - 14, 22, null]]; });
    for (const s of FALLS) { const c = Track.at(s); for (let k = 0; k < 9; k++) { const u = k / 8, p = Track.point(s, lerp(-c.half - 5, c.half + 1, u)); rock(stone(s), pick(['#5d6a86', '#4f5b74', '#6b7894']), p.x, c.y + 15 + Math.sin(u * 3) * 1.2, p.z, 3.1); } for (let k = 0; k < 4; k++) { const p = Track.point(s, -c.half - 5.5 - k); rock(stone(s), pick(['#5d6a86', '#4f5b74']), p.x, c.y + 1 + k * 4, p.z, 4.4); } }
    for (let s = FALLS[0] + 10; s < FALLS[1]; s += 16) { const p = Track.point(s, -Track.at(s).half - 0.6); shine(s).ball('#8fffe0', [p.x, p.y + 4.6, p.z], 0.55, 8, 6); }

    /* Lava field: crooked black stacks, some still glowing in the cracks */
    for (let i = 0; i < 90; i++) { const s = rnd(LAVA[0], LAVA[1]), e = pick([1, -1]), p = spot(s, e, rnd(4.5, 24)), c = Track.at(s), q = nearest(p.x, p.z); if (q.dist < q.half + 4 || !free(p.x, p.z, 2.4)) continue; claim(p.x, p.z, 2.4); const r = rnd(1.4, 3.4); rock(stone(s), pick(['#3a3342', '#4b4152', '#2d2735']), p.x, c.y - 1 + r * 0.6, p.z, r, 1.7); if (i % 3 === 0) shine(s).add(crag(), '#ff7a1e', [p.x, c.y - 0.7, p.z], [1, i, 0], [r * 1.25, 0.7, r * 1.25]); }

    /* Town: tin houses shoulder to shoulder, and a church like a cliff of organ pipes */
    const house = (x, y, z, ry, w, d, h, s) => {
      const o = new Batch(), l = new Batch(), c = pick(TIN), r = pick(ROOF), up = rnd(2.6, 4);
      o.box('#8b93a6', [0, 0.1, 0], [w + 0.3, 1.8, d + 0.3]).box(c, [0, h / 2 + 0.9, 0], [w, h, d]).add(prism(), c, [0, h + 0.9, 0], [0, 0, 0], [w, up, d]);
      const lean = Math.atan2(up, w / 2), long = Math.hypot(up, w / 2) + 0.6; for (const e of [-1, 1]) { o.box(r, [e * (w / 4 + 0.12), h + 0.95 + up / 2, 0], [long, 0.3, d + 0.9], [0, 0, -e * lean]).box('#f4f8ff', [e * (w / 4 + 0.12), h + 1.2 + up / 2, -0.3], [long * 0.96, 0.22, d * 0.8], [0, 0, -e * lean]).box('#ffffff', [e * w / 2, h / 2 + 0.9, d / 2], [0.35, h, 0.35]); }
      for (let k = 1; k < w / 0.9; k++) o.box(tone.set(c).multiplyScalar(0.86).getStyle(), [-w / 2 + k * 0.9, h / 2 + 0.9, d / 2 + 0.02], [0.12, h, 0.08]);
      o.box('#ffffff', [0, 2.3, d / 2 + 0.05], [1.9, 3.1, 0.2]).box(pick(['#33506b', '#a63238', '#2c5f58']), [0, 2.2, d / 2 + 0.12], [1.4, 2.7, 0.2]).box('#7b4a3a', [w * 0.22, h + up + 0.9, -d * 0.2], [0.9, 2, 0.9]);
      for (const x of [-w * 0.32, w * 0.32]) for (let v = 2.7; v < h; v += 3) { o.box('#ffffff', [x, v, d / 2 + 0.05], [1.8, 1.9, 0.16]); l.box(pick(WINDOW), [x, v, d / 2 + 0.12], [1.4, 1.5, 0.12]); }
      l.box(pick(WINDOW), [0, h + 1.1 + up * 0.3, d / 2 + 0.05], [1, 1, 0.14]);
      solid(s).stamp(o, x, y, z, ry); shine(s).stamp(l, x, y, z, ry);
    };
    { const p = map(-128, -122), o = new Batch(), l = new Batch(), y = land.y(p.x, p.z);
      for (let k = 0; k < 9; k++) for (const e of k ? [-1, 1] : [1]) o.box(k % 2 ? '#dfe6f0' : '#c3cddd', [e * k * 2, (40 - 4.3 * k ** 0.92 * 1.0 - k * 0.6) / 2, k * 0.25], [2.05, 40 - 4.3 * k ** 0.92 - k * 0.6, 4]);
      o.box('#c9d3e2', [0, 7, 15], [15, 15, 26]).add(prism(), '#5b6a82', [0, 14.5, 15], [0, 0, 0], [16, 8, 27]).box('#ffd23a', [0, 42.5, 0], [0.4, 5, 0.4]).box('#ffd23a', [0, 43.4, 0], [2.2, 0.4, 0.4]);
      l.box('#ffd978', [0, 16, -2.1], [1.4, 15, 0.2]).box('#ffd978', [0, 3.4, -2.1], [3, 6, 0.2]); for (const e of [-1, 1]) for (let k = 0; k < 4; k++) l.box('#8fe8ff', [e * 7.6, 7.5, 6 + k * 6], [0.2, 6, 1.6]);
      solid(280).stamp(o, p.x, y, p.z, Math.PI * 0 + Math.PI); shine(280).stamp(l, p.x, y, p.z, Math.PI); claim(p.x, p.z, 17); claim(p.x, p.z + 16, 14); }
    for (const [a, b, sides] of [[14, 560, [-1]], [110, 560, [1]], [2935, L - 6, [-1]]]) for (const e of sides) for (let s = a; s < b;) {
      const w = rnd(8, 11.5), d = rnd(8, 10), here = s + w / 2, p = spot(here, e, 5 + d / 2), q = nearest(p.x, p.z), k = Track.at(here).k * e; s += w * (1 + Math.max(0, k) * 15) + rnd(0.8, 2.6);
      if (q.dist < q.half + 4 + d / 2 || !free(p.x, p.z, w * 0.52) || shoreDistance(p.x, p.z) < 5) continue; claim(p.x, p.z, w * 0.52); house(p.x, p.y - 0.1, p.z, facing(p, e), w, d, rnd(5.5, 9.5), here);
    }
    for (let i = 0; i < 90; i++) { const p = map(rnd(-330, 150), rnd(-235, -70)), q = nearest(p.x, p.z), back = q.dist - q.half; if (back < 22 || back > 75 || !inTown(q.s) || !free(p.x, p.z, 7)) continue; claim(p.x, p.z, 7); house(p.x, land.y(p.x, p.z) - 0.3, p.z, facing(Track.at(q.s), Math.sign(q.d)), rnd(8, 11), rnd(8, 10), rnd(5, 9), q.s); }
    // lamps and strings of lights
    for (let s = 8; s < 600; s += 17) { const e = Math.round(s / 17) % 2 ? 1 : -1, p = spot(s, e, 1.4); solid(s).cyl('#26364f', [p.x, p.y + 2.7, p.z], 0.13, 5.6, { sides: 6 }).cyl('#26364f', [p.x, p.y + 5.9, p.z], 0.6, 0.4, { top: 0.2, sides: 8 }); shine(s).ball('#ffe3a0', [p.x, p.y + 5.4, p.z], 0.45, 8, 6); }
    for (const s of [120, 140, 260, 285, 310, 395, 415, 480, 500, 520, 2945]) { const c = Track.at(s), x = c.half + 1.4; for (const e of [-1, 1]) { const p = Track.point(s, e * x); solid(s).cyl('#26364f', [p.x, p.y + 3.8, p.z], 0.14, 7.6, { sides: 6 }); } for (let i = 0; i <= 16; i++) { const u = i / 8 - 1, p = Track.point(s, u * x); shine(s).ball(['#ffe08a', '#ff7f7a', '#7fe8ff', '#9dff9a'][i % 4], [p.x, p.y + 7.4 - 1.6 * (1 - u * u), p.z], 0.27, 6, 4); } }

    /* Harbour: a quay with boats and drying racks beside the start */
    const boat = (s, d, c, k, turn) => { const p = Track.point(s, d), o = new Batch(), l = new Batch(); o.ball(c, [0, 0.5, 0], [2.4, 1.9, 7], 12, 7).box('#f4f8ff', [0, 1.7, 0], [3.6, 0.5, 10.5]).box('#c98f62', [0, 2, 0], [3, 0.2, 9.6]).box('#f4f8ff', [0, 3.5, 1.6], [2.4, 3, 3]).box(c, [0, 5.2, 1.6], [2.8, 0.4, 3.4]).cyl('#d9c4a0', [0, 6, -1.6], 0.15, 8, { sides: 6 }).cyl('#d9c4a0', [0, 7, -3.6], 0.1, 5, { sides: 5, r: [1.1, 0, 0] }); l.box('#ffd978', [0, 4, 3.15], [1.9, 1, 0.1]).ball('#ff5f5e', [0, 10.2, -1.6], 0.3, 6, 4); solid(s).stamp(o, p.x, 0, p.z, p.h + turn, k); shine(s).stamp(l, p.x, 0, p.z, p.h + turn, k); };
    [[-70, 44, '#d8433f', 1.2, 0.2], [-34, 32, '#2f8fc4', 1.1, 3.0], [-6, 40, '#f2b632', 1.35, 0.1], [22, 31, '#3aa56b', 1, 3.2], [52, 42, '#f07b3a', 1.2, -0.2], [84, 33, '#e9edf0', 1.1, 0.1], [-120, 70, '#d8433f', 1.6, 1]].forEach(b => boat(...b));
    for (let s = -40; s < 104; s += 8) { const p = spot(s + 4, 1, 5.4); solid(s).box(Math.round(s / 8) % 2 ? '#9a7458' : '#876349', [p.x, p.y - 0.35, p.z], [8.6, 0.7, 8.05], [0, p.h, 0]); for (const o of [2, 9]) { const q = spot(s, 1, o); solid(s).cyl('#5d4436', [q.x, q.y - 2.6, q.z], 0.4, 5.4, { sides: 6 }); } }
    for (let s = -30; s < 100; s += 13) { const p = spot(s, 1, 6.6); solid(s).box(pick(TIN), [p.x, p.y + 0.8, p.z], [1.6, 1.5, 1.6], [0, rnd(0, 2), 0]).cyl('#c98f62', [p.x + 2, p.y + 0.7, p.z + 0.5], 0.7, 1.4, { sides: 9 }); }
    { // the start: a gate of driftwood and antlers of ice
      const c = Track.at(1), b = solid(1); for (const e of [-1, 1]) { const p = Track.point(1, e * (c.half + 1.4)); b.cyl('#8a5f43', [p.x, p.y + 5, p.z], 0.7, 11, { top: 0.8, sides: 8 }); for (let k = 0; k < 4; k++) shine(1).cyl('#9bf0ff', [p.x, p.y + 11.4, p.z], 0.5, 4 - k * 0.6, { top: 0.05, sides: 5, r: [0, 0, (k - 1.5) * 0.5] }); }
      const banner = texture(canvas(1024, 160, (g, w, h) => { const f = g.createLinearGradient(0, 0, w, 0); f.addColorStop(0, '#ff7a2e'); f.addColorStop(0.42, '#c23a6e'); f.addColorStop(0.58, '#3b5fc9'); f.addColorStop(1, '#35d6c8'); g.fillStyle = f; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#14233b'; fitText(g, 'FROSTFIRE FJORD', w / 2, h / 2 + 6, 104, w - 60); g.strokeText('FROSTFIRE FJORD', w / 2, h / 2 + 6); g.fillStyle = '#fff'; g.fillText('FROSTFIRE FJORD', w / 2, h / 2 + 6); }), renderer);
      const m = new T.Mesh(new T.PlaneGeometry(c.half * 2 + 2, 4), new T.MeshBasicMaterial({ map: banner, side: T.DoubleSide, fog: false })); m.position.set(c.x, c.y + 9, c.z); m.rotation.y = c.h + Math.PI; group.add(m); }

    /* Yellow warning signs a little before whatever they warn of: sheep, geysers, ice, falling rock, waves */
    { const DRAW = [
        g => { g.beginPath(); g.ellipse(120, 132, 42, 28, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(166, 112, 18, 14, 0.4, 0, 7); g.fill(); for (const x of [92, 110, 132, 148]) g.fillRect(x - 5, 150, 10, 32); },
        g => { g.fillRect(114, 104, 28, 70); for (const e of [-1, 1]) { g.beginPath(); g.moveTo(128 + e * 8, 112); g.quadraticCurveTo(128 + e * 26, 56, 128 + e * 56, 116); g.lineTo(128 + e * 38, 112); g.quadraticCurveTo(128 + e * 26, 86, 128 + e * 10, 130); g.fill(); } g.beginPath(); g.ellipse(128, 180, 52, 11, 0, 0, 7); g.fill(); },
        g => { g.lineWidth = 13; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; g.beginPath(); g.moveTo(128 - Math.cos(a) * 62, 128 - Math.sin(a) * 62); g.lineTo(128 + Math.cos(a) * 62, 128 + Math.sin(a) * 62); g.stroke(); } g.lineWidth = 9; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, x = 128 + Math.cos(a) * 38, y = 128 + Math.sin(a) * 38; for (const e of [-0.7, 0.7]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a + e) * 22, y + Math.sin(a + e) * 22); g.stroke(); } } },
        g => { g.beginPath(); g.moveTo(62, 178); g.lineTo(62, 84); g.lineTo(104, 112); g.lineTo(118, 150); g.lineTo(150, 178); g.fill(); for (const [x, y, q] of [[126, 86, 15], [160, 112, 18], [174, 158, 13]]) { g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); } },
        g => { g.lineWidth = 14; for (const y of [108, 138, 168]) { g.beginPath(); for (let x = 66; x <= 190; x += 4) g[x > 66 ? 'lineTo' : 'moveTo'](x, y + 11 * Math.sin(x * 0.1)); g.stroke(); } },
      ];
      const print = new T.MeshBasicMaterial({ transparent: true, alphaTest: 0.5, color: '#f2f2ff', map: texture(canvas(256 * DRAW.length, 256, g => DRAW.forEach((draw, i) => { g.save(); g.translate(i * 256, 0); g.save(); g.translate(128, 128); g.rotate(Math.PI / 4); g.fillStyle = '#c93f44'; g.beginPath(); g.roundRect(-86, -86, 172, 172, 18); g.fill(); g.fillStyle = '#ffd23a'; g.beginPath(); g.roundRect(-72, -72, 144, 144, 10); g.fill(); g.restore(); g.fillStyle = g.strokeStyle = '#1d2333'; g.lineCap = 'round'; draw(g); g.restore(); })), renderer) });
      for (const [i, s] of [[0, 606], [0, 1068], [1, 712], [2, 1262], [2, 1352], [3, 2056], [3, 2210], [4, 2576]]) for (const e of [-1, 1]) {
        const p = spot(s, e, 2.4), geo = new T.PlaneGeometry(4.4, 4.4), uv = geo.attributes.uv; for (let k = 0; k < 4; k++) uv.setX(k, (i + uv.getX(k)) / DRAW.length);
        const m = new T.Mesh(geo, print); m.position.set(p.x - Math.sin(p.h) * 0.2, p.y + 4, p.z - Math.cos(p.h) * 0.2); m.rotation.y = p.h + Math.PI; group.add(m); solid(s).cyl('#dfe6f0', [p.x, p.y + 1.6, p.z], 0.14, 5, { sides: 6 }); claim(p.x, p.z, 1.5);
      } }

    /* Grass-roofed crofts by the sheep, sea stacks off the beach, driftwood */
    for (const [s, e, o] of [[636, 1, 14], [670, -1, 14], [1050, -1, 15]]) { const p = spot(s, e, o), b = new Batch(), l = new Batch(); for (let k = 0; k < 3; k++) { b.box('#e9edf0', [k * 6 - 6, 1.8, 0], [5, 3.8, 6]).add(prism(), '#6aa85a', [k * 6 - 6, 3, 0], [0, 0, 0], [7, 4.4, 7.4]).box('#7b4a3a', [k * 6 - 6, 1.4, 3.05], [1.3, 2.6, 0.2]); l.box('#ffd978', [k * 6 - 4.4, 2.2, 3.05], [1, 1, 0.12]); } const y = land.y(p.x, p.z); solid(s).stamp(b, p.x, y, p.z, facing(p, e)); shine(s).stamp(l, p.x, y, p.z, facing(p, e)); claim(p.x, p.z, 11); }
    for (const [x, y, r, h] of [[505, -270, 9, 44], [530, -248, 6, 30], [488, -318, 8, 36], [420, -372, 11, 52], [396, -384, 6, 28], [300, -400, 8, 34]]) { const p = map(x, y), b = rocky[sectorOf(nearest(p.x, p.z).s)]; for (let k = 0; k < 7; k++) { const a = k * 2.4, q = r * 0.62 * Math.sqrt(k / 6), t = h * (1 - 0.5 * k / 6) * rnd(0.85, 1.1); b.cyl(cols[k % 4], [p.x + Math.cos(a) * q, t / 2 - 4, p.z + Math.sin(a) * q], r * 0.5, t, { top: 0.72, sides: 6 }); } }
    for (let i = 0; i < 60; i++) { const s = rnd(BEACH[0] - 20, BEACH[1]), p = spot(s, -1, rnd(2, 26)), r = rnd(0.7, 2.6); if (!free(p.x, p.z, r)) continue; claim(p.x, p.z, r); rock(stone(s), pick(['#4b5268', '#5f6680', '#363c52']), p.x, land.y(p.x, p.z) + r * 0.3, p.z, r); }
    for (let i = 0; i < 70; i++) { const s = rnd(705, 1040), e = pick([1, 1, -1]), p = spot(s, e, rnd(5, 34)), y = land.y(p.x, p.z), r = rnd(0.8, 2.6); if (!free(p.x, p.z, r) || nearest(p.x, p.z).dist < 23) continue; claim(p.x, p.z, r); if (i % 4) rock(stone(s), pick(['#8a7468', '#6d6678', '#b98e66']), p.x, y + r * 0.3, p.z, r); else { stone(s).cyl('#f0c98a', [p.x, y + 0.2, p.z], r * 2, 1.4, { top: 0.85, sides: 9 }); shine(s).cyl('#3fc6e0', [p.x, y + 0.95, p.z], r * 1.4, 0.1, { sides: 9 }); } }
    // columns of basalt behind the beach
    for (let s = BEACH[0] + 10; s < BEACH[1] - 20; s += 3.1) for (let k = 0; k < 2; k++) { const p = spot(s, -1, 30 + k * 3.4), q = nearest(p.x, p.z); if (q.dist < q.half + 20) continue; const h = 9 + 7 * Math.sin(s * 0.045) + rnd(0, 4) + k * 5; stone(s).cyl(cols[Math.floor(rnd(0, 4))], [p.x, p.y + h / 2 - 1, p.z], 2, h, { sides: 6 }); }
    /* Tufts, stones and small birches everywhere else */
    const birch = new Batch().cyl('#e8edf2', [0, 1.8, 0], 0.2, 3.8, { top: 0.6, sides: 5 }).ball('#c9a24a', [0, 4.2, 0], [1.5, 1.8, 1.5], 8, 5).ball('#dbb75c', [0.6, 5.2, 0.3], [1, 1.1, 1], 7, 4), fir = new Batch().cyl('#6b4a3a', [0, 0.8, 0], 0.4, 1.8, { sides: 6 }); for (let k = 0; k < 4; k++) fir.cyl(k % 2 ? '#2f7a66' : '#286a5a', [0, 2.6 + k * 1.7, 0], 2.4 - k * 0.45, 2.7, { top: 0.05, sides: 8 }).cyl('#e6f4ff', [0, 3.2 + k * 1.7, 0], 1.5 - k * 0.3, 1.5, { top: 0.05, sides: 8 });
    for (let i = 0; i < 420; i++) {
      const s = rnd(0, L), k = kindAt(s); if (k === 'ice' || k === 'lava' || k === 'sand' || k === 'gravel') continue; const p = spot(s, pick([1, -1]), 3 + rnd() ** 1.5 * 45), q = nearest(p.x, p.z), y = land.y(p.x, p.z); if (q.dist < q.half + 3.5 || y < 2.4 || !free(p.x, p.z, 1.6) || inside([CAVE[0] - 12, CAVE[1] + 12], q.s) || inside(LAVA, q.s) || inside([FALLS[0] - 10, FALLS[1] + 10], q.s)) continue;
      claim(p.x, p.z, 1.4); const kind = rnd(); if (kind < 0.55) near[sectorOf(q.s)].stamp(fir, p.x, y - 0.2, p.z, rnd(0, 6), rnd(0.8, 1.5)); else if (kind < 0.75 && y < 24) near[sectorOf(q.s)].stamp(birch, p.x, y - 0.2, p.z, rnd(0, 6), rnd(0.8, 1.3)); else rock(rocky[sectorOf(q.s)], y > 25 ? '#d5eaf8' : '#66708a', p.x, y + 0.3, p.z, rnd(0.8, 2));
    }
    // mountains round the horizon
    for (const [x, y, w, h] of [[-790, -90, 190, 150], [-840, 130, 230, 230], [-700, 360, 210, 210], [-430, 560, 230, 260], [-180, 640, 240, 300], [90, 680, 250, 270], [330, 640, 220, 330], [560, 560, 200, 240], [780, 470, 210, 200], [-800, -290, 170, 110]]) {
      const p = map(x, y); far.cyl('#4c638c', [p.x, h * 0.3 - 10, p.z], w, h * 0.62, { top: 0.52, sides: 9, r: [0, x, 0] }).cyl('#d5e8fa', [p.x, h * 0.78 - 10, p.z], w * 0.53, h * 0.38, { top: 0.04, sides: 9, r: [0, x, 0] }).cyl('#5d76a0', [p.x + w * 0.6, h * 0.22, p.z + 30], w * 0.6, h * 0.5, { top: 0.1, sides: 7 });
    }

    const glow = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), stony = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide }), minor = [];
    for (const [list, skin, casts] of [[near, Kit.toon, true], [rocky, stony, false], [bright, glow, false]]) for (const b of list) if (b.size) { const m = b.mesh(skin, casts); m.receiveShadow = skin === stony; m.geometry.computeBoundingSphere(); group.add(trim(m)); minor.push([m, 520]); }
    group.add(far.mesh(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
    // molten rock beside the road
    const hot = molten(time);
    for (const e of [1, -1]) group.add(stripMesh(o => strip(o, LAVA[0] + 6, LAVA[1] - 6, p => { const a = e * (p.half + 1.3), b = e * (p.half + 27); return e > 0 ? [b, a] : [a, b]; }, -0.7, 4, (f, s) => [f, s], 4), hot));
    return { minor, hot };
  }

  /* ---------- things that move ---------- */
  function addVolcano(group, hot) {
    const at = map(650, -5), b = new Batch(), R = 26, S = 30, c = new T.Color(), P = (r, a) => { const t = r / R, y = 215 * (1 - t) ** 1.45 * (1 + 0.05 * Math.sin(a * 5 + r)) - 6, w = lerp(24, 200, t); return [at.x + Math.cos(a) * w, y, at.z + Math.sin(a) * w]; };
    const streak = (r, k) => { const v = Math.abs(((k + Math.sin(r * 0.55 + k) * 0.8) % 6) - 1.2); return v < 0.75 && r < 20 - (k % 5) * 2; }, flow = new Batch();
    for (let r = 0; r < R; r++) for (let k = 0; k < S; k++) { const on = streak(r, k), o = on ? flow : b, q = o.size, a0 = k * TAU / S, a1 = (k + 1) * TAU / S; c.set(on ? (r < 7 ? '#ffb03a' : r < 13 ? '#ff7422' : '#d83a18') : r < 3 ? '#5a3338' : ['#37324a', '#403a55', '#2f2b40'][Math.floor(bumps(r, k) * 3)]); for (const v of [P(r, a0), P(r, a1), P(r + 1, a0), P(r + 1, a1)]) o.vertex(...v, 0, 1, 0, c); o.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    group.add(b.mesh(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide, fog: false })), flow.mesh(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false })));
    const glow = [0, 1, 2].map(i => { const m = cloud(group, ['#ff5a1a', '#ff9a3a', '#6a4a66'][i], [0.75, 0.8, 0.5][i], i < 2); m.position.set(at.x + (i === 2 ? 40 : 0), 212 + i * 14 + (i === 2 ? 60 : 0), at.z); return m; });
    const n = 70, m4 = new T.Matrix4(), bits = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial({ color: '#ffb347', fog: false }), n); bits.frustumCulled = false; group.add(bits);
    return time => {
      const beat = 1 + 0.12 * Math.sin(time * 2.3) + 0.07 * Math.sin(time * 5.1); glow[0].scale.setScalar(210 * beat); glow[1].scale.setScalar(95 * beat); glow[2].scale.set(220, 130, 1);
      for (let i = 0; i < n; i++) { const u = (time * 0.32 + bumps(i, 1)) % 1, a = bumps(i, 2) * TAU, r = 12 + 75 * bumps(i, 3) * u, t = u * 3.1, k = 3.4 * (1 - u) + 0.5; bits.setMatrixAt(i, m4.makeScale(k, k, k).setPosition(at.x + Math.cos(a) * r, 208 + (52 + 44 * bumps(i, 4)) * t - 26 * t * t, at.z + Math.sin(a) * r)); }
      bits.instanceMatrix.needsUpdate = true;
    };
  }

  function addGeysers(group) {
    const WATER = `varying vec2 v; uniform float time; ${NOISE}
      void main(){ float n = noise(vec2(v.x * 14., v.y * 5. - time * 7.)), m = noise(vec2(v.x * 30., v.y * 12. - time * 11.)); vec3 c = mix(vec3(.25, .72, .9), vec3(1.), smoothstep(.3, .75, n * .6 + m * .5)); gl_FragColor = vec4(c, (.55 + .45 * n) * (1. - smoothstep(.8, 1., v.y)));
        #include <colorspace_fragment>
      }`, clock = { value: 0 }, skin = new T.ShaderMaterial({ uniforms: { time: clock }, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: WATER });
    const tube = new T.CylinderGeometry(1.5, 0.75, 1, 14, 1, true).translate(0, 0.5, 0), ring = new T.RingGeometry(Elements.REACH - 0.55, Elements.REACH, 40).rotateX(-Math.PI / 2), disc = new T.CircleGeometry(2.5, 28).rotateX(-Math.PI / 2), rim = new T.RingGeometry(2.5, 3.4, 28).rotateX(-Math.PI / 2);
    const list = Track.geysers.map(g => {
      const p = Track.point(g[0], g[1]), put = (geo, mat, up) => { const m = new T.Mesh(geo, mat); m.position.set(p.x, p.y + up, p.z); group.add(m); return m; };
      put(rim, new T.MeshBasicMaterial({ color: '#ff9f45', ...decal }), 0.05); const pool = put(disc, new T.MeshBasicMaterial({ color: '#29c5e8', ...decal }), 0.06), mark = put(ring, new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, ...decal }), 0.06), column = put(tube, skin, 0);
      return { g, p, pool, mark, column, steam: Array.from({ length: 5 }, () => cloud(group, '#e6f6ff', 0.5)) };
    });
    // wild ones, out of reach
    const wild = [[730, -30, 2], [812, -34, 0.6], [905, -36, 3.1], [965, -31, 1.4]].map(([s, d, t]) => { const p = Track.point(s, d), m = new T.Mesh(tube, skin); m.position.set(p.x, p.y, p.z); group.add(m); return { m, p, t, steam: [cloud(group, '#e6f6ff', 0.4), cloud(group, '#e6f6ff', 0.35)] }; });
    const white = new T.Color('#ffffff'), aqua = new T.Color('#29c5e8');
    return (time, race) => {
      clock.value = time; const t = race ? race.time : time;
      for (const { g, p, pool, mark, column, steam } of list) {
        const { high, boil } = Elements.vent(g, t); column.visible = high > 0.02; column.scale.set(1.25 + 0.1 * Math.sin(time * 30), 0.1 + 15 * high, 1.25 + 0.1 * Math.cos(time * 27));
        pool.material.color.copy(aqua).lerp(white, high > 0 ? 1 : boil * (0.5 + 0.5 * Math.sin(time * 28))); mark.material.opacity = high > 0 ? 1 : 0.25 + 0.75 * boil; mark.material.color.set(high > 0 ? '#8dffb0' : boil > 0 ? '#ffe45a' : '#ffffff'); mark.scale.setScalar(high > 0 ? 1 + 0.05 * Math.sin(time * 20) : 1);
        steam.forEach((m, i) => { const u = (time * 0.45 + i / 5) % 1, tall = high > 0.02 ? 15 * high : 2 + 2 * boil; m.position.set(p.x + Math.sin(i * 2 + time) * (0.6 + 2 * u), p.y + tall * (0.75 + 0.4 * u) + u * 2, p.z + Math.cos(i * 3 + time) * (0.6 + 2 * u)); m.scale.setScalar((high > 0.02 ? 5 : 2.4) * (0.5 + u)); m.material.opacity = 0.5 * (1 - u) * (high > 0.02 ? 1 : 0.5); });
      }
      for (const { m, p, t: off, steam } of wild) { const u = (time + off) % 6, h = u < 2 ? Math.sin(u / 2 * Math.PI) : 0; m.visible = h > 0.02; m.scale.set(1.1, 0.1 + 19 * h, 1.1); steam.forEach((c, i) => { const v = (time * 0.3 + i / 2) % 1; c.position.set(p.x + v * 3, p.y + 2 + 16 * h + v * 5, p.z); c.scale.setScalar(6 + 6 * v); c.material.opacity = 0.4 * (1 - v); }); }
    };
  }

  function addFalls(group, time) {
    const [a, b] = FALLS, o = { pos: [], nor: [], uv: [], idx: [] };
    for (let s = a + 3, r = 0; s <= b - 3; s += 3, r++) { const c = Track.at(s), cos = Math.cos(c.h), sin = Math.sin(c.h); for (let k = 0; k <= 6; k++) { const t = k / 6, d = c.half + 2.6 + 1.6 * Math.sqrt(t), y = lerp(c.y + 13.6, -2, t); o.pos.push(c.x + cos * d, y, c.z - sin * d); o.uv.push(s, t); if (r && k) { const q = r * 7 + k; o.idx.push(q - 8, q - 7, q - 1, q - 1, q - 7, q); } } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(o.pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(o.uv, 2)); g.setIndex(o.idx);
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { time }, side: T.DoubleSide, transparent: true, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 v; uniform float time; ${NOISE}
        void main(){ float y = v.y * 9. - time * 3.2, a = noise(vec2(v.x * 1.5, y * .55)), b = noise(vec2(v.x * 4.5, y * 1.4 + 9.)), gap = smoothstep(.28, .5, noise(vec2(v.x * .33, time * .12)) + .18 * v.y);
          vec3 c = mix(vec3(.10, .42, .62), vec3(.88, 1., 1.), smoothstep(.35, .8, a * .6 + b * .5)); c = mix(c, vec3(.25, 1., .7), .12);
          gl_FragColor = vec4(c, (.34 + .6 * smoothstep(.3, .75, a * .55 + b * .5)) * gap);
          #include <colorspace_fragment>
        }` })); group.add(m);
    const mist = Array.from({ length: 9 }, (_, i) => { const p = Track.point(lerp(a, b, (i + 0.5) / 9), Track.at(a).half + 7), c = cloud(group, '#cfeeff', 0.3); return [c, p, i]; });
    return time => mist.forEach(([c, p, i]) => { c.position.set(p.x, 3 + 3 * Math.sin(time * 0.6 + i), p.z); c.scale.setScalar(22 + 4 * Math.sin(time * 0.8 + i * 2)); });
  }

  /* The waves on the beach: water over the sand as far as Elements.shoreline says, with a lip of foam */
  function addSurf(group, time) {
    const { from, to } = Track.surf, STEP = 4, rows = Math.floor((to - from) / STEP) + 1, COLS = [0, 0.8, 2.4, 6, 14, 60], pos = new Float32Array(rows * COLS.length * 3), uv = new Float32Array(rows * COLS.length * 2), idx = [];
    const at = Array.from({ length: rows }, (_, r) => { const s = from + r * STEP, c = Track.at(s); return { s, c, cos: Math.cos(c.h), sin: Math.sin(c.h) }; });
    for (let r = 0; r < rows; r++) for (let k = 0; k < COLS.length; k++) { uv.set([at[r].s, COLS[k]], (r * COLS.length + k) * 2); if (r && k) { const q = r * COLS.length + k, w = COLS.length; idx.push(q - w - 1, q - w, q - 1, q - 1, q - w, q); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { time }, transparent: true, depthWrite: false, side: T.DoubleSide, ...decal, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 v; uniform float time; ${NOISE}
        void main(){ float n = noise(vec2(v.x * .7, v.y * .9 + time)), foam = 1. - smoothstep(.9, 2.6 + n, v.y), lace = smoothstep(.62, .75, noise(vec2(v.x * .5 + time * .2, v.y * .5 - time * .6))) * (1. - smoothstep(8., 20., v.y));
          vec3 c = mix(vec3(.05, .33, .42), vec3(.02, .13, .2), smoothstep(4., 24., v.y)); c = mix(c, vec3(.2, .8, .7), .12); c = mix(c, vec3(.92, 1., 1.), max(foam, lace * .6)); gl_FragColor = vec4(c, max(foam * .95, .72) * (1. - smoothstep(30., 58., v.y)));
          #include <colorspace_fragment>
        }` })); m.frustumCulled = false; m.renderOrder = 1; group.add(m);
    return (t, race, focus) => {
      m.visible = !focus || focus.s == null || focus.s > from - 420 && focus.s < to + 60; if (!m.visible) return;
      const clock = race ? race.time : t; let n = 0;
      for (const { s, c, cos, sin } of at) { const d0 = Elements.shoreline(s, clock); for (const w of COLS) { const d = d0 + w; pos[n++] = c.x + cos * d; pos[n++] = c.y + (d < c.half + 2 ? 0.07 : 0.07 - Math.min(1, (d - c.half - 2) / 8) * (c.y - 0.06)); pos[n++] = c.z - sin * d; } }
      g.attributes.position.needsUpdate = true;
    };
  }

  function addBombs(group, hot) {
    const list = Array.from({ length: Track.bombs.count }, () => {
      const rock = new T.Mesh(new T.IcosahedronGeometry(1.7, 0), hot), ring = new T.Mesh(new T.RingGeometry(0.8, 1, 36).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ff3b1f', transparent: true, depthWrite: false, ...decal })), disc = new T.Mesh(new T.CircleGeometry(1, 30).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ff7a1e', transparent: true, depthWrite: false, ...decal }));
      const tail = [0, 1, 2].map(i => cloud(group, ['#ffd25a', '#ff7a2a', '#a03a2a'][i], [0.9, 0.7, 0.45][i], i < 2)); group.add(rock, ring, disc); return { rock, ring, disc, tail };
    });
    return (time, race, focus) => {
      const now = Elements.bombs(race ? race.time : time), close = !focus || Math.min(...[LAVA[0], LAVA[1], (LAVA[0] + LAVA[1]) / 2].map(s => Math.hypot(Track.at(s).x - focus.x, Track.at(s).z - focus.z))) < 420;
      list.forEach(({ rock, ring, disc, tail }, i) => {
        const b = now[i], on = close && b.live; rock.visible = ring.visible = disc.visible = on; for (const t of tail) t.visible = on; if (!on) return;
        const { FALL, BURN, HOT } = Elements, u = Math.min(1, 1 + b.age / FALL), high = b.age < 0 ? (1 - u) * 95 : 0, dying = b.age > 0 ? 1 - Math.max(0, b.age / BURN - 0.7) / 0.3 : 1, side = (1 - u) * 55;
        rock.position.set(b.x - side, b.y + 0.9 + high, b.z); rock.rotation.set(time * 3 * (b.age < 0), i, time * 2 * (b.age < 0)); rock.scale.setScalar(Math.max(0.01, dying));
        ring.position.set(b.x, b.y + 0.09, b.z); ring.scale.setScalar(HOT + 0.7 + (b.age < 0 ? (1 - u) * 5 : 0)); ring.material.opacity = b.age < 0 ? 0.35 + 0.65 * u : dying;
        disc.position.set(b.x, b.y + 0.08, b.z); disc.scale.setScalar((HOT + 0.6) * (b.age < 0 ? u : 1)); disc.material.opacity = (b.age < 0 ? 0.35 * u + 0.15 * Math.sin(time * 22) * u : 0.6) * dying;
        const blast = b.age > 0 && b.age < 0.35 ? 1 - b.age / 0.35 : 0;
        tail.forEach((t, k) => { const back = high > 0 ? k * 3.4 : 0; t.position.set(b.x - side - back * 0.5, b.y + 1.2 + high + back + (high ? 0 : k * 1.3 + 0.4 * Math.sin(time * 9 + k)), b.z); t.scale.setScalar(((high ? 6 : 4.6) - k * 0.9 + blast * 12) * Math.max(0.01, dying)); });
      });
    };
  }

  /* Sheep: they cross the road and hop over whatever comes at them, like the cattle of the farm valley (highway.js) */
  function addSheep(group) {
    const make = (wool, face) => { const P = new Kit.Parts(); P.ball(wool, [0, 1.35, -0.1], [0.85, 0.78, 1.2]); for (let i = 0; i < 9; i++) { const a = i * 0.7; P.ball(wool, [Math.sin(a) * 0.6, 1.5 + 0.35 * Math.cos(a * 2), -0.1 + Math.cos(a) * 0.9], 0.45); } P.ball(face, [0, 1.75, 1.35], [0.36, 0.42, 0.55]).ball(wool, [0, 2.1, 1.15], [0.42, 0.3, 0.36]); for (const e of [-1, 1]) P.ball(face, [e * 0.46, 1.85, 1.2], [0.26, 0.1, 0.14]).ball('#ffffff', [e * 0.2, 1.88, 1.74], 0.12).ball('#1a1426', [e * 0.2, 1.88, 1.84], 0.07).ring('#c9b08a', [e * 0.44, 2.15, 1.1], 0.24, 0.08, [0, Math.PI / 2, 0], 4.4); return P.build(); };
    const body = [['#f6f2e8', '#3a3040'], ['#f6f2e8', '#f0dcc4'], ['#5a4a4a', '#2a2230']].map(c => make(...c)), leg = new Kit.Parts().cyl('#3a3040', [0, -0.4, 0], 0.13, 0.12, 0.85, [0, 0, 0], 8).build(), shown = [], where = {};
    return (race, lag, focus) => {
      const list = (race?.traffic || []).filter(c => c.cow);
      list.forEach((c, i) => {
        const o = shown[i] ||= (() => { const g = new T.Group(); g.rotation.order = 'YXZ'; g.add(body[i % 3].clone()); g.userData.legs = [[-0.4, 0.6], [0.4, 0.6], [-0.4, -0.8], [0.4, -0.8]].map(([x, z]) => { const l = leg.clone(); l.position.set(x, 0.85, z); g.add(l); return l; }); group.add(g); return g; })();
        const p = Traffic.put(c, Math.max(0, race.time + lag / 60), where), away = focus ? Math.hypot(p.x - focus.x, p.z - focus.z) : 0, u = c.hop > 0 ? 1 - c.hop / Highway.HOP : 0, high = 4 * u * (1 - u), walk = p.speed ? Math.sin(race.time * 9 + i) : 0;
        o.visible = away < 300; if (!o.visible) return; o.position.set(p.x, p.y + 6 * high + Math.abs(walk) * 0.12, p.z); o.rotation.set(-0.5 * Math.sin(u * TAU), p.h, 0.12 * Math.sin(u * 18) * high); o.scale.setScalar(1.25);
        o.userData.legs.forEach((l, k) => { l.rotation.x = high > 0 ? (k < 2 ? -1 : 1) * high : walk * 0.5 * (k === 0 || k === 3 ? 1 : -1); });
      });
      for (let i = list.length; i < shown.length; i++) shown[i].visible = false;
    };
  }

  /* Puffins on the quay and the beach rocks, some in the air, and a whale that comes up off the beach */
  function addWildlife(group) {
    const b = new Batch().ball('#1f2433', [0, 0.75, 0], [0.42, 0.6, 0.4], 8, 6).ball('#f8fbff', [0, 0.7, 0.14], [0.33, 0.5, 0.33], 8, 6).ball('#1f2433', [0, 1.42, 0], 0.34, 8, 6).ball('#f8fbff', [0, 1.4, 0.12], [0.29, 0.25, 0.26], 8, 6).cyl('#ff7a2a', [0, 1.36, 0.5], 0.17, 0.44, { top: 0.1, sides: 6, r: [Math.PI / 2, 0, 0] }).box('#ff7a2a', [0, 0.08, 0.14], [0.6, 0.12, 0.45]).ball('#1f2433', [-0.45, 0.8, 0], [0.12, 0.42, 0.26], 6, 4).ball('#1f2433', [0.45, 0.8, 0], [0.12, 0.42, 0.26], 6, 4);
    const n = 44, spots = Array.from({ length: n }, (_, i) => { const s = i < 18 ? rnd(-34, 98) : i < 34 ? rnd(BEACH[0] + 10, BEACH[1] - 10) : rnd(2890, 2960), p = i < 18 ? Track.point(s, Track.at(s).half + rnd(3, 8)) : Track.point(s, -Track.at(s).half - rnd(1.8, 6)); return { p, h: p.h + (i < 18 ? -1 : 1) * Math.PI / 2 + rnd(-0.6, 0.6), t: rnd(0, 9), k: rnd(1.1, 1.6) }; });
    const flocks = [spots.filter((_, i) => i < 18 || i > 33), spots.slice(18, 34)].map(list => { const o = new T.InstancedMesh(b.geometry(), Kit.toon, list.length); group.add(o); return [o, list]; });      // by the town, on the beach
    const w = new Batch().ball('#33506b', [0, 0, 0], [4, 3.6, 13], 14, 9).ball('#d5e8f5', [0, -1.2, 2], [3.4, 2.8, 9.5], 12, 7).box('#33506b', [0, 0.4, -14.5], [9, 0.8, 3.4], [0.2, 0, 0]).box('#33506b', [4.6, -0.8, 3], [5, 0.6, 2.4], [0, 0.4, -0.4]).box('#33506b', [-4.6, -0.8, 3], [5, 0.6, 2.4], [0, -0.4, 0.4]), whale = w.mesh(Kit.toon), pool = map(404, -345); whale.rotation.order = 'YXZ'; group.add(whale); const spray = [0, 1, 2].map(() => cloud(group, '#dff4ff', 0.6));
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), v = new T.Vector3(), one = new T.Vector3();
    return time => {
      for (const [birds, list] of flocks) { list.forEach(({ p, h, t, k }, i) => { const u = (time + t) % 5, up = u < 0.5 ? Math.sin(u * TAU) ** 2 * 0.6 : 0; birds.setMatrixAt(i, m.compose(v.set(p.x, p.y + up, p.z), q.setFromEuler(e.set(0, h + 0.4 * Math.sin(time * 0.7 + t), 0.12 * Math.sin(time * 5 + t) * (up > 0))), one.setScalar(k))); }); birds.instanceMatrix.needsUpdate = true; fit(birds, 4); }
      const u = (time % 11) / 3.4, on = u < 1; whale.visible = on; if (on) { whale.position.set(pool.x + (u - 0.5) * -46, -7 + 20 * 4 * u * (1 - u) * 0.8, pool.z); whale.rotation.set(-1.15 + 2.3 * u, -Math.PI / 2, 0.3); }
      const after = (time % 11) - 3; spray.forEach((c, i) => { c.visible = after > 0 && after < 1.6; if (c.visible) { c.position.set(pool.x - 23 + i * 7 - 7, 3 + 5 * after * (1.6 - after) * (1 + i % 2), pool.z); c.scale.setScalar(10 + 8 * after); c.material.opacity = 0.6 * (1 - after / 1.6); } });
    };
  }
  /* Water thrown up by wheels in a wave, ice dust on the slick */
  function addSpray(group) {
    const MAX = 90, m = new T.Matrix4(), none = new T.Matrix4().makeScale(0, 0, 0), o = new T.InstancedMesh(new T.OctahedronGeometry(0.34), new T.MeshBasicMaterial({ color: '#d9f7ff' }), MAX), bits = Array.from({ length: MAX }, () => ({ life: 0 })); o.frustumCulled = false; group.add(o); let next = 0, before = 0;
    return (time, race, focus) => {
      const dt = Math.min(0.1, Math.max(0, time - before)); before = time;
      if (race?.running && focus) for (const r of race.racers) if ((r.wet || r.slick) && r.v > 12 && Math.abs(r.x - focus.x) + Math.abs(r.z - focus.z) < 80) for (let k = r.wet ? 2 : 1; k--;) { const e = Math.random() < 0.5 ? 1 : -1, s = Math.sin(r.h), c = Math.cos(r.h); Object.assign(bits[next], { x: r.x - s + c * e, y: r.y + 0.2, z: r.z - c - s * e, vx: s * r.v * 0.5 + c * e * 5 * Math.random(), vy: (r.wet ? 6 : 2.5) + Math.random() * 3, vz: c * r.v * 0.5 - s * e * 5 * Math.random(), life: 0.55 }); next = (next + 1) % MAX; }
      bits.forEach((b, i) => { if (b.life <= 0) { o.setMatrixAt(i, none); return; } b.life -= dt; b.vy -= 20 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const k = Math.max(0.01, b.life * 1.8); o.setMatrixAt(i, m.makeScale(k, k, k).setPosition(b.x, b.y, b.z)); }); o.instanceMatrix.needsUpdate = true;
    };
  }

  const nearestTo = f => (f.s != null ? f : f.i != null ? pts[f.i] : pts[0]);

  function iceland(renderer) {
    seed = 31;
    const group = new T.Group(), time = { value: 0 }, { sun, follow } = makeSun(group, new T.Vector3(0.5, 0.68, -0.52).normalize(), '#cfe0ff', 2.1, '#a9e6e4', '#59608f', 1.75), land = makeLand();
    addSky(group, time); addSea(group, time); addLand(group, land); addRoad(group, renderer, time);
    const { minor, hot } = addScenery(group, land, renderer, time);
    const movers = [addVolcano(group, hot), addGeysers(group), addFalls(group, time), addSurf(group, time), addBombs(group, hot), addWildlife(group), addSpray(group)], [volcano, geysers, falls, surf, bombs, wildlife, spray] = movers, sheep = addSheep(group);
    const night = new T.Color(HAZE), ember = new T.Color('#6b2c2a'), frost = new T.Color('#4c9ccf'), warm = s => smooth(LAVA[0] - 60, LAVA[0] + 60, s) * (1 - smooth(LAVA[1] - 40, LAVA[1] + 60, s)), cold = s => smooth(CAVE[0] - 10, CAVE[0] + 20, s) * (1 - smooth(CAVE[1] - 40, CAVE[1], s)); let hue = 0, chill = 0;
    const update = (t, focus, race, lag = 0) => {
      time.value = t; volcano(t); geysers(t, race); falls(t); surf(t, race, focus); bombs(t, race, focus); wildlife(t); spray(t, race, focus); sheep(race, lag, focus); if (!focus) return;
      const { s } = nearestTo(focus); hue += (warm(s) - hue) * 0.04; chill += (cold(s) - chill) * 0.08;      // smoke over the lava, blue air in the ice
      const fog = group.parent?.fog; if (fog && group.visible) { fog.color.copy(night).lerp(ember, hue).lerp(frost, chill); fog.far = lerp(1000, 620, hue); }
      follow(focus); for (const [m, reach] of minor) { const { center: c, radius } = m.geometry.boundingSphere; m.visible = Math.hypot(c.x - focus.x, c.z - focus.z) < radius + reach; }
    };
    update(0, pts[0]);
    return { group, sun, sky: HAZE, fog: [160, 1000], update };
  }
  World.sets.iceland = iceland;

  // A cold, wide tune in A minor that warms up as it goes. Shape: see SONGS in audio.js
  globalThis.Sound?.addSong?.('iceland', section => ({ tempo: 132, parts: {
    A: section('Am F C G Am F G Am', `a4 - e5 - d5 c5 b4 c5 | a4 - - c5 f5 - e5 . | e5 - g5 - e5 d5 c5 d5 | b4 - - d5 g5 - . . |
      a5 - e5 - d5 c5 b4 c5 | a4 - c5 f5 a5 - g5 . | g5 - f#5 g5 b5 - g5 d5 | e5 - - - a4 - . .`),
    a: section('Am F C G Dm F E Am', `a5 . e5 . a5 b5 c6 b5 | a5 - f5 - c5 - f5 . | g5 . e5 . g5 a5 b5 g5 | d5 - g5 - b5 - . . |
      a5 . f5 . d5 f5 a5 . | c6 - a5 - f5 - a5 . | b5 . g#5 . e5 g#5 b5 . | a5 - - - . . . .`.replaceAll('g#5', 'ab5')),
    B: section('F G Em Am F G C E', `c6 - - a5 f5 - a5 . | b5 - - g5 d5 - g5 . | g5 - e5 - b4 - e5 . | c5 - e5 - a5 - . . |
      a5 - c6 - f6 - e6 c6 | d6 - b5 - g5 - b5 . | e6 - - d6 c6 - g5 . | ab5 - b5 - e6 - . .`),
    C: section('Am C G D Am C G E', `e5 - - - c5 - - - | g5 - - - e5 - - - | d5 - - - b4 - - - | a4 - - - f#5 - - - |
      a5 - - - e5 - - - | c6 - - - g5 - - - | b5 - - - d5 - - - | e5 - - - ab5 - - -`),
    D: section('A F#m D E A F#m D E', `a4 . c#5 e5 . c#5 e5 a5 | f#5 . e5 c#5 . a4 c#5 . | d5 . f#5 a5 . f#5 a5 d6 | b5 . ab5 e5 . . b4 . |
      c#5 . e5 a5 . e5 a5 c#6 | a5 . f#5 c#5 . f#5 a5 . | d6 . a5 f#5 . a5 f#5 d5 | e5 . ab5 b5 . e6 . .`) },
    form: [['A', 'bell', 'pad', 1], ['a', 'flute', 'chop', 2], ['B', 'reed', 'roll', 2], ['C', 'bell', 'pad', 0], ['a', 'reed', 'chop', 2], ['D', 'pluck', 'chop', 2], ['B', 'flute', 'roll', 2], ['A', 'pluck', 'chop', 2], ['D', 'bell', 'roll', 2, 2], ['C', 'flute', 'pad', 1, 2]], starts: [0, 5, 1, 4] }));
}
