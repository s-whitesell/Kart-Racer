/* Key Lime Causeway as a place: a pastel harbour town, a long white bridge over turquoise water with the old railway bridge beside it, a palm beach,
   a glass tunnel on the reef, a mangrove key and a half-open drawbridge, with a city and sailboats across the water. Built with the tools of
   world.js; the course and everything that moves on it is in keys-track.js. map(x, y) has x to the right and y up, as on the minimap. Seeded. */
World.sets.keys = renderer => {
  const T = THREE, Track = globalThis.Track.course('keys'), { pts, N, L, zones, alley, field, keys } = Track, { JUMPS, HIGHWAY, DECK, DEEP, WIDE } = keys, OPEN = JUMPS[2], TAU = Math.PI * 2;
  const { Batch, trim, tiles, fit, LAST, shape, canvas, texture, fitText, makeSun, smooth, lerp, clamp01, decal, addTraffic, prism, hip } = World.tools;
  const SECTORS = 24, HAZE = '#c4ecf6', BLUE = '#1489c6', SUN = new T.Vector3(0.45, 0.8, -0.4).normalize(), GLASS = zones.glass, LINED = [[zones.tunnel[0], GLASS[0]], [GLASS[1], zones.tunnel[1]]], VAULT = 9.4;
  const PASTEL = ['#ffb3a8', '#ffe08a', '#9fe3cf', '#a9d8ff', '#ffc4dd', '#fff4dc', '#c9b8f5', '#b9ecb0', '#ffcf9c'], SHUT = ['#1f9aa8', '#e8697c', '#3f7fd0', '#f09a3e', '#3fae7a', '#8a6fd0'], ROOFS = ['#e9f1f4', '#c8d6dd', '#e97a62', '#7fc4c2', '#f5f0e4'], FUN = ['#ff5f7e', '#ffd23a', '#2fc7c0', '#ff9340', '#7a6ff0', '#ffffff'];
  let seed = 53;
  const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; }, pick = list => list[Math.floor(rnd() * list.length)], bumps = (a, b) => { const q = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return q - Math.floor(q); };
  const map = (x, y) => ({ x: -x, z: y }), inside = ([a, b], s) => s >= a && s <= b, wave = (x, z) => 0.55 * Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.025 + 0.4) + 0.3 * Math.sin(x * 0.05 - z * 0.043) + 0.15 * Math.cos(x * 0.1 + z * 0.09);
  const overSea = s => inside([424, 1108], s) || inside([3028, 3166], s), underSea = s => inside(GLASS, s), lined = s => LINED.some(r => inside(r, s)), inTown = s => s < 424 || s > 3166;
  const kindAt = s => inside(zones.beach, s) ? 'beach' : inside(zones.tunnel, s) ? 'deep' : inside([400, 1180], s) ? 'highway' : inside([2440, 2896], s) ? 'shell' : 'street';
  function nearest(x, z) {
    let best = Infinity, hint = 0;
    for (let i = 0; i < N; i += 6) { const p = pts[i], q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < best) { best = q; hint = i; } }
    return Track.project(x, z, hint);
  }
  /* The side ways: their middle at s, between samples, and the stretches where they lie outside the road */
  function mid(s) { const { i } = Track.at(s), j = (i + 1) % N, a = alley.d[i], b = alley.d[j], f = (s - pts[i].s) / pts[i].len; return a !== a ? b : b !== b ? a : a + (b - a) * f; }
  const RUNS = alley.spans.map(a => { const out = p => p.s > a.from + 2 && p.s < a.to - 2 && mid(p.s) + WIDE > p.half; return [pts.find(out).s, pts.findLast(out).s]; });
  const runAt = s => RUNS.find(r => inside(r, s)), apart = s => { const { i } = Track.at(s); return alley.d[i] === alley.d[i] && !!alley.apart(i); }, gapAt = s => JUMPS.some(j => j.alley && s > j.lip && s < j.far);
  const clear = (x, z, r) => { const q = nearest(x, z), w = alley.d[q.i]; return q.dist > q.half + r + 1.4 && !(w === w && Math.abs(q.d - w) < WIDE + r + 1.2); };

  /* ---------- the lie of the land ---------- */
  const poly = list => list.map(([x, y]) => map(x, y)), ISLES = [
    poly([[-588, -20], [-562, -84], [-520, -100], [-462, -98], [-432, -60], [-425, 25], [-335, 42], [-318, 130], [-302, 196], [-290, 262], [-330, 296], [-420, 288], [-446, 206], [-540, 192], [-592, 110]]),
    poly([[386, 226], [396, 300], [470, 296], [552, 262], [584, 196], [584, 60], [572, -40], [548, -110], [552, -190], [578, -262], [560, -330], [470, -352], [424, -346], [428, -262], [452, -200], [446, -120], [452, -60], [486, 20], [494, 110], [478, 170], [432, 196]]),
    poly([[-92, -258], [-88, -334], [-150, -346], [-250, -338], [-300, -350], [-440, -356], [-540, -326], [-560, -262], [-520, -232], [-470, -228], [-420, -196], [-412, -100], [-350, -52], [-210, -54], [-128, -96], [-138, -200]]),
  ], ISLETS = [[-140, 70, 24], [70, 80, 32], [262, 52, 20], [-30, -90, 26], [330, -70, 26], [-270, 30, 15], [180, 330, 26], [-150, 372, 22], [-640, 60, 20], [660, -60, 22], [140, -350, 20], [420, 60, 13]].map(([x, y, r]) => ({ ...map(x, y), r })), POND = { ...map(-274.5, -212), r: 31 };
  function shoreDistance(x, z) {                                   // + on land
    let out = -Infinity;
    for (const P of ISLES) {
      let best = Infinity, odd = false;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
        const a = P[i], b = P[j], ux = b.x - a.x, uz = b.z - a.z, f = clamp01(((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz)); best = Math.min(best, (x - a.x - ux * f) ** 2 + (z - a.z - uz * f) ** 2);
        if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) odd = !odd;
      }
      out = Math.max(out, Math.sqrt(best) * (odd ? 1 : -1));
    }
    for (const o of ISLETS) out = Math.max(out, o.r - Math.hypot((x - o.x) * 0.8, (z - o.z) * 1.2));
    return out;
  }
  const bluff = s => Math.max(smooth(1694, 1716, s) * (1 - smooth(1808, 1818, s)), smooth(2288, 2300, s) * (1 - smooth(2382, 2408, s)));      // the hills with the mouths of the tunnel
  function makeLand() {
    const X0 = -700, Z0 = -440, CELL = 7, W = 201, H = 124, count = W * H, seen = new Float32Array(count), height = new Float32Array(count), dist = new Float32Array(count), at = new Float32Array(count), road = new Uint8Array(count);
    for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q++) {
      const x = X0 + i * CELL, z = Z0 + j * CELL, p = nearest(x, z), s = p.s, D = p.dist, room = p.half, w = wave(x, z), c = Track.at(s).y, over = overSea(s) || underSea(s), sea = inside(zones.beach, s) && p.d > 0;
      let shore = shoreDistance(x, z) + w * 3; if (!over) shore = Math.max(shore, room + (sea ? 2.5 : 9) - D); if (sea && D > room - 4) shore = Math.min(shore, room + 3 - D);
      let y = lerp((lined(s) ? 2 : over ? 2.6 : c) - 0.35, 2.7 + 0.9 * w, smooth(room + 5, room + 40, D));
      y = lerp(y, 11.6 + 1.6 * w, bluff(s) * (1 - smooth(26, 58, D)) * (lined(s) ? 1 : smooth(room + 1, room + 9, D)));
      const deep = underSea(s) ? 1 - smooth(60, 135, D) : 0, bed = lerp(-1.4 - Math.min(7.5, 0.085 * Math.max(0, -shore)) + 0.5 * w, -17.8 + 1.7 * w, deep);
      y = lerp(bed, y, sea ? smooth(-14, 1, shore) : smooth(-6, 9, shore));
      const wet = 1 - smooth(POND.r - 8, POND.r + 4, Math.hypot(x - POND.x, z - POND.z)); y = lerp(y, -1.1, wet);
      seen[q] = y; dist[q] = D - room; at[q] = s; road[q] = lined(s) ? 2 : over ? 3 : 1;
      height[q] = y - (road[q] === 1 ? 1.3 * (1 - smooth(-2.5, 1.2, dist[q])) : 0);
    }
    const y = (x, z) => {
      const fx = Math.max(0, Math.min(W - 1.001, (x - X0) / CELL)), fz = Math.max(0, Math.min(H - 1.001, (z - Z0) / CELL)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, q = j * W + i;
      return lerp(lerp(height[q], height[q + 1], u), lerp(height[q + W], height[q + W + 1], u), v);
    };
    return { X0, Z0, CELL, W, H, seen, height, dist, road, at, y };
  }
  function addLand(group, land) {
    const { X0, Z0, CELL, W, H, height, seen, dist, road, at } = land, P = new Float32Array(W * H * 3), M = new Float32Array(W * H * 3), C = new Float32Array(W * H * 3), idx = [], c = new T.Color(), n = new T.Vector3();
    const [grass, lime, deep, sand, damp, stone, bed, weed] = ['#6cc94c', '#a5dd58', '#3fa858', '#fff0c6', '#ecd49a', '#efe4cc', '#e9dfae', '#6fae8a'].map(v => new T.Color(v));
    for (let q = 0; q < W * H; q++) {
      const i = q % W, j = (q - i) / W, x = X0 + i * CELL, z = Z0 + j * CELL, y = seen[q], s = at[q], w = wave(x * 1.7 + 40, z * 1.7);
      P.set([x, height[q], z], q * 3); n.set(seen[q - (i > 0)] - seen[q + (i < W - 1)], 2 * CELL, seen[q - (j ? W : 0)] - seen[q + (j < H - 1 ? W : 0)]).normalize(); M.set([n.x, n.y, n.z], q * 3);
      c.copy(grass).lerp(lime, smooth(-0.3, 0.5, w)).lerp(deep, inside([2440, 2990], s) ? 0.75 : 0);
      c.lerp(sand, Math.max(1 - smooth(1.9, 2.7, y + w * 0.5), inside([1190, 1700], s) ? 1 - smooth(6, 20, dist[q]) : 0)).lerp(damp, 1 - smooth(0.2, 1, y)).lerp(stone, smooth(0.86, 0.6, n.y));
      if (y < -1) c.copy(bed).lerp(weed, smooth(0.1, 0.6, w));
      C.set([c.r, c.g, c.b], q * 3);
      if (!i || !j) continue;
      const quad = [q - W - 1, q - W, q - 1, q];
      if (quad.every(k => dist[k] < -3 && road[k] === 1)) continue;
      if (quad.every(k => height[k] < -1.3) && !quad.some(k => at[k] > GLASS[0] - 60 && at[k] < GLASS[1] + 60 && dist[k] < 130)) continue;                  // sea bed is only seen from the tunnel
      if (Math.min(...quad.map(k => dist[k])) < 4 && quad.some(k => road[k] === 2) && quad.some(k => road[k] !== 2)) continue;       // the mouths of the tunnel
      idx.push(quad[0], quad[2], quad[1], quad[1], quad[2], quad[3]);
    }
    const g = new T.BufferGeometry(); for (const [name, data] of [['position', P], ['normal', M], ['color', C]]) g.setAttribute(name, new T.BufferAttribute(data, 3)); g.setIndex(idx);
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; tiles(group, m, 300);
  }

  /* ---------- sky, sea, and the sea from below ---------- */
  const NOISE = `float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float web(vec2 p, float t){ vec2 q = p; float c = 0.; for (int i = 0; i < 3; i++) { q += vec2(sin(q.y * 1.3 + t), cos(q.x * 1.1 - t * .8)) * .7; c += abs(sin(q.x + q.y * .6)); q = q * 1.35 + 2.1; } return pow(1. - c / 3., 3.); }`;
  const FLAT = 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', below = { value: 0 };
  function addSky(group) {
    const sky = new T.Mesh(new T.SphereGeometry(1, 32, 20), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false, uniforms: { below, sun: { value: SUN }, low: { value: new T.Color(HAZE) }, blue: { value: new T.Color(BLUE) } },
      vertexShader: 'varying vec3 v; void main(){ v = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 v; uniform vec3 sun, low, blue; uniform float below;
        void main(){ vec3 n = normalize(v); float y = max(n.y, 0.), s = max(dot(n, sun), 0.);
          vec3 c = mix(low, vec3(.16, .60, .96), smoothstep(.0, .2, y)); c = mix(c, vec3(.03, .27, .82), smoothstep(.15, .85, y));
          c += vec3(1., .93, .7) * (.22 * pow(s, 24.) + smoothstep(.9975, .9985, s)); gl_FragColor = vec4(mix(c, blue, below), 1.);
          #include <colorspace_fragment>
        }`,
    })); sky.frustumCulled = false; sky.renderOrder = LAST; sky.raycast = () => {}; group.add(sky);
    /* Drawn first and unseen: tells whether the camera is under water, and sets the haze for it */
    const dry = new T.Color(HAZE), wet = new T.Color(BLUE), mood = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(new Float32Array(9), 3)), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    mood.frustumCulled = false; mood.renderOrder = -100; mood.raycast = () => {}; group.add(mood);
    mood.onBeforeRender = (r, scene, camera) => { const { fog } = scene; below.value = smooth(-0.5, -6, camera.position.y); if (!fog) return; fog.color.copy(dry).lerp(wet, below.value); fog.near = lerp(260, 14, below.value); fog.far = lerp(1350, 230, below.value); };
  }
  function addSea(group, land, time) {
    const { W, H, seen, dist, road, at, X0, Z0, CELL } = land, S = 2, w = (W - 1) * S, h = (H - 1) * S;
    const bore = s => { const c = Track.at(s), up = -c.y / (VAULT + 0.3); return (c.half + 1) * Math.sqrt(Math.max(0, 1 - Math.max(0, up) ** 2)); };      // half the width of the tiled tunnel at sea level
    // red: how shallow, green: where there is no sea at all (inside the hills with the tunnel, and in its bore), blue: the glass tunnel shining through
    const bed = texture(canvas(w, h, g => {
      const img = g.createImageData(w, h), hole = new Float32Array(W * H), tube = new Float32Array(W * H); for (let q = 0; q < W * H; q++) { hole[q] = seen[q] > 3.4 && inside([1690, 2412], at[q]) ? 1 : lined(at[q]) ? clamp01(0.5 + (bore(at[q]) - Track.at(at[q]).half - dist[q]) / 12) : 0; tube[q] = road[q] === 3 && underSea(at[q]) ? clamp01(1 - dist[q] / 9) : 0; }
      for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) {
        const i = Math.floor(x / S), j = Math.floor(y / S), u = (x % S) / S, v = (y % S) / S, q = j * W + i, mix = f => lerp(lerp(f[q], f[q + 1], u), lerp(f[q + W], f[q + W + 1], u), v);
        img.data[o] = 255 * clamp01(1 + mix(seen) / 8.5); img.data[o + 1] = 255 * mix(hole); img.data[o + 2] = 255 * mix(tube); img.data[o + 3] = 255;
      }
      g.putImageData(img, 0, 0);
    }), renderer); bed.colorSpace = T.NoColorSpace; bed.generateMipmaps = false; bed.minFilter = T.LinearFilter;
    const sea = new T.Mesh(new T.PlaneGeometry(3200, 3200).rotateX(-Math.PI / 2), new T.ShaderMaterial({
      uniforms: { time, bed: { value: bed }, sun: { value: SUN }, low: { value: new T.Color(HAZE) }, box: { value: new T.Vector4(X0, Z0, (W - 1) * CELL, (H - 1) * CELL) } },
      vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 p; uniform float time; uniform sampler2D bed; uniform vec3 sun, low; uniform vec4 box; ${NOISE}
        void main(){ vec2 uv = (p.xz - box.xy) / box.zw; vec3 b = texture2D(bed, clamp(vec2(uv.x, 1. - uv.y), 0., 1.)).rgb; if (b.g > .5) discard;
          vec3 e = p - cameraPosition; float far = length(e); vec3 n = e / far; float fine = 1. - smoothstep(60., 330., far), big = noise(p.xz * .013) * .6 + noise(p.xz * .037 + 7.) * .4;
          float shoal = clamp(b.r + (big - .5) * .42 * smoothstep(.0, .3, b.r) * (1. - smoothstep(.7, .85, b.r)), 0., 1.);
          vec3 c = mix(vec3(.004, .17, .52), vec3(.0, .42, .70), smoothstep(.0, .22, shoal + big * .16)); c = mix(c, vec3(.03, .69, .77), smoothstep(.15, .5, shoal)); c = mix(c, vec3(.33, .90, .80), smoothstep(.5, .8, shoal)); c = mix(c, vec3(.85, .97, .82), smoothstep(.8, .96, shoal));
          c = mix(c, vec3(.02, .40, .46), smoothstep(.62, .72, noise(p.xz * .06 + 31.)) * smoothstep(.2, .4, shoal) * (1. - smoothstep(.6, .75, shoal)) * .55);          // sea grass
          c += vec3(.35, .75, .75) * b.b * (.35 + .1 * sin(time * 1.5 + p.x * .2));
          float net = web(p.xz * .3, time * .8); c += vec3(.5, .65, .55) * net * fine * (.12 + .5 * smoothstep(.3, .8, shoal));
          float a = sin(p.x * .21 + 1.7 * sin(p.z * .09 + time * .4) + time * .9) * sin(p.z * .33 + 1.6 * sin(p.x * .07 - time * .3) - time * .6); c += .06 * a * fine;
          float graze = pow(1. - max(-n.y, 0.), 5.); c = mix(c, mix(low, vec3(.25, .68, .95), .55), graze * .5);
          vec3 r = reflect(n, normalize(vec3(.09 * cos(p.x * .5 + time * 1.3 + 2. * sin(p.z * .23)), 1., .09 * sin(p.z * .6 - time + 2. * sin(p.x * .19))))); c += vec3(1., .97, .85) * pow(max(dot(r, sun), 0.), 180.) * (.35 + .65 * fine);
          c += vec3(.9) * step(.988, hash(floor(p.xz * .8) + floor(time * 1.6 + hash(floor(p.xz * .8)) * 9.))) * smoothstep(120., 40., far) * .35;
          float lap = b.r + .022 * sin(time * 1.1 + p.x * .12 + p.z * .1) + .012 * sin(p.x * .7 + p.z * .6); c = mix(c, vec3(1.), smoothstep(.955, .985, lap) * .8); c = mix(c, vec3(1.), smoothstep(.018, .0, abs(lap - .885)) * .5);
          gl_FragColor = vec4(mix(c, low, smoothstep(420., 1400., far)), 1.);
          #include <colorspace_fragment>
        }`,
    })); sea.renderOrder = LAST - 1; group.add(sea);
    // the surface from below, with the light dancing in it
    const roof = new T.Mesh(new T.PlaneGeometry(1500, 1500).rotateX(Math.PI / 2).translate(-150, -0.15, -240), new T.ShaderMaterial({
      uniforms: { time, blue: { value: new T.Color(BLUE) }, bed: { value: bed }, box: { value: new T.Vector4(X0, Z0, (W - 1) * CELL, (H - 1) * CELL) } }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 p; uniform float time; uniform vec3 blue; uniform sampler2D bed; uniform vec4 box; ${NOISE}
        void main(){ vec2 uv = (p.xz - box.xy) / box.zw; if (texture2D(bed, clamp(vec2(uv.x, 1. - uv.y), 0., 1.)).g > .5) discard; float far = length(p - cameraPosition), net = web(p.xz * .16, time * .9); vec3 c = mix(vec3(.10, .62, .86), vec3(.85, 1., 1.), clamp(net * 2.2, 0., 1.)); gl_FragColor = vec4(mix(c, blue, smoothstep(12., 190., far)), 1.);
          #include <colorspace_fragment>
        }`,
    })); roof.renderOrder = LAST - 1; group.add(roof);
    return focus => { roof.visible = below.value > 0 || !!focus && focus.y < 1; };
  }

  /* ---------- the road ---------- */
  /* A strip lying on the course from s0 to s1; ends(s) gives its left and right edge */
  function ribbon(parts, material, cols = 4, step = 3) {
    const pos = [], nor = [], uv = [], idx = [];
    for (const { s0, s1, ends, lift = 0, fitted = false, tile = 24 } of parts) {
      const rows = Math.max(1, Math.ceil((s1 - s0) / step)), base = pos.length / 3;
      for (let r = 0; r <= rows; r++) {
        const s = Math.min(s1, s0 + (s1 - s0) * r / rows), [a, b] = ends(s);
        for (let k = 0; k <= cols; k++) { const f = k / cols, p = Track.point(s, lerp(a, b, f)); pos.push(p.x, p.y + lift, p.z); nor.push(0, 1, 0); uv.push(f, fitted ? r / rows : s / tile); if (r && k) { const q = base + r * (cols + 1) + k; idx.push(q - cols - 2, q - cols - 1, q - 1, q - 1, q - cols - 1, q); } }
      }
    }
    const g = new T.BufferGeometry(); for (const [name, data, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(name, new T.Float32BufferAttribute(data, n)); g.setIndex(idx);
    const m = new T.Mesh(g, material); m.receiveShadow = true; return m;
  }
  const SPAN = { street: 26, highway: 40, deep: 25, shell: 24, concrete: 10.4, planks: 10.4 };
  function surface(kind) {
    const wide = SPAN[kind], half = wide / 2;
    return texture(canvas(1024, 1024, (g, w, h) => {
      const m = w / wide, box = (d0, d1, y0, y1, c) => { g.fillStyle = c; g.fillRect((d0 + half) * m, y0 * h, (d1 - d0) * m, (y1 - y0) * h); }, speck = (n, light, dark) => { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? light : dark; g.fillRect(rnd(0, w), rnd(0, h - 5), rnd(2, 6), rnd(2, 5)); } };
      if (kind === 'planks') {
        for (let i = 0; i < 40; i++) { box(-half, half, i / 40, (i + 1) / 40, ['#d9a873', '#cd9861', '#e2b582', '#c98f5a'][(i * 7) % 4]); box(-half, half, i / 40, i / 40 + 0.004, '#8d5f3c'); for (const d of [-4.6, 4.6]) box(d - 0.09, d + 0.09, (i + 0.4) / 40, (i + 0.55) / 40, '#7d5233'); }
        return;
      }
      g.fillStyle = { street: '#9aa3ae', highway: '#a3a9b4', deep: '#1c6f93', shell: '#efd9bd', concrete: '#cfc3ae' }[kind]; g.fillRect(0, 0, w, h);
      speck(kind === 'shell' ? 6000 : 4200, 'rgba(255,255,255,.10)', kind === 'shell' ? 'rgba(190,120,90,.18)' : 'rgba(30,40,70,.06)');
      if (kind === 'street' || kind === 'highway') {
        const e = kind === 'street' ? 11.4 : 19.1; for (const d of [-0.36, 0.36]) box(d - 0.14, d + 0.14, 0, 1, '#ffc928'); for (const k of [-1, 1]) box(k * e - 0.16, k * e + 0.16, 0, 1, '#ffffff');
        if (kind === 'highway') for (const d of [-10.2, 10.2]) for (const y of [0.05, 0.55]) box(d - 0.19, d + 0.19, y, y + 0.22, '#ffffff');
        for (let i = 0; i < 5; i++) { g.strokeStyle = 'rgba(60,66,84,.35)'; g.lineWidth = 4; g.beginPath(); let x = rnd(0, w), y = rnd(0, h * 0.7); g.moveTo(x, y); for (let k = 0; k < 4; k++) g.lineTo(x += rnd(-40, 40), y += rnd(20, 60)); g.stroke(); }
      } else if (kind === 'deep') {
        for (let i = 0; i < 8; i++) for (let k = 0; k < 8; k++) if ((i + k) % 2) { g.fillStyle = 'rgba(120,225,240,.10)'; g.fillRect(k * w / 8, i * h / 8, w / 8, h / 8); }
        for (const y of [0.05, 0.55]) box(-0.2, 0.2, y, y + 0.22, '#d6fbff'); for (const k of [-1, 1]) { box(k * 11.5 - 0.2, k * 11.5 + 0.2, 0, 1, '#ffe27a'); box(k * 12.1 - 0.12, k * 12.1 + 0.12, 0, 1, '#7ff3ec'); }
      } else if (kind === 'shell') {
        for (let i = 0; i < 260; i++) { g.fillStyle = pick(['#ffffff', '#ffc9b4', '#f6b89e', '#fff3dc']); g.beginPath(); g.arc(rnd(4, w - 4), rnd(6, h - 6), rnd(2, 5), 0, 7); g.fill(); }
        for (const d of [-6, 6]) for (const k of [-0.95, 0.95]) box(d + k - 0.55, d + k + 0.55, 0, 1, 'rgba(188,140,104,.20)');
      } else {
        for (let i = 0; i < 4; i++) box(-half, half, i / 4, i / 4 + 0.006, '#94876f'); for (const d of [-1.9, 1.9]) box(d - 0.13, d + 0.13, 0, 1, '#a9653f');          // the old rails, sunk in
        for (let i = 0; i < 26; i++) { g.fillStyle = pick(['rgba(150,110,70,.22)', 'rgba(110,130,100,.2)', 'rgba(255,255,255,.2)']); g.beginPath(); g.ellipse(rnd(60, w - 60), rnd(60, h - 60), rnd(14, 60), rnd(10, 40), 0, 0, 7); g.fill(); }
      }
    }), renderer, true);
  }
  /* The whole beach as one picture, in s and d: soft sand, the packed way by the surf, the boardwalk, the way over the dunes and the tide pools */
  function beachPicture(a, b) {
    return texture(canvas(2048, 1024, (g, w, h) => {
      const X = s => (s - a) / (b - a) * w, Y = d => (46 - d) / 92 * h, kx = w / (b - a), ky = h / 92, blob = (s, d, rs, rd, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(X(s), Y(d), rs * kx, rd * ky, 0, 0, 7); g.fill(); };
      const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#e6cf9c'); f.addColorStop(0.2, '#f4e0ae'); f.addColorStop(0.32, '#fdeec6'); f.addColorStop(1, '#fbe9bd'); g.fillStyle = f; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.35)' : 'rgba(200,150,80,.16)'; g.fillRect(rnd(0, w), rnd(0, h), rnd(2, 9), 2); }
      for (let i = 0; i < 70; i++) { g.strokeStyle = 'rgba(214,176,112,.35)'; g.lineWidth = 2; const x = rnd(0, w), y = rnd(0, h); g.beginPath(); for (let k = 0; k <= 12; k++) g.lineTo(x + k * 12, y + 5 * Math.sin(k * 0.9 + i)); g.stroke(); }
      const line = (k, wide, c) => { g.lineWidth = wide * ky; g.strokeStyle = c; g.lineCap = 'butt'; g.beginPath(); for (let s = a - 4; s <= b + 4; s += 3) g.lineTo(X(s), Y(field.trail(k, Math.max(zones.beach[0] + 0.1, Math.min(zones.beach[1] - 0.1, s))))); g.stroke(); }, broad = (k, extra, c) => { g.fillStyle = c; g.beginPath(); for (const e of [1, -1]) for (let i = 0; i <= 90; i++) { const s = lerp(a, b, e > 0 ? i / 90 : 1 - i / 90), q = Math.max(zones.beach[0] + 0.1, Math.min(zones.beach[1] - 0.1, s)); g.lineTo(X(s), Y(field.trail(k, q) + e * (field.broad(q) + extra))); } g.fill(); };
      for (const k of [2, 0, 1]) broad(k, 0.9, k ? '#dcb67c' : '#c9a56e'); for (const k of [2, 0]) { broad(k, 0, k ? '#e8c68d' : '#d8b67f'); g.save(); g.translate(0, 0); for (const o of [-2.4, -0.8, 0.9, 2.5]) { g.lineWidth = 5; g.strokeStyle = 'rgba(150,105,60,.28)'; g.setLineDash([9, 7]); g.beginPath(); for (let s = a; s <= b; s += 3) g.lineTo(X(s), Y(field.trail(k, Math.max(zones.beach[0] + 0.1, Math.min(zones.beach[1] - 0.1, s))) + o)); g.stroke(); } g.setLineDash([]); g.restore(); }
      broad(1, 0.2, '#a87349');                                    // planks
      for (let s = Math.ceil(a / 1.5) * 1.5; s < b; s += 1.5) { const q = Math.max(zones.beach[0] + 0.1, Math.min(zones.beach[1] - 0.1, s)), m = field.trail(1, q), r = field.broad(q); g.fillStyle = ['#dcab76', '#cf9b63', '#e4b985'][Math.round(s / 1.5) % 3]; g.fillRect(X(s), Y(m + r), 1.28 * kx, 2 * r * ky); }
      const wet = (s, d) => field.mudEdge(s, d) < 0; for (let x = 0; x < w; x += 5) for (let y = 0; y < h; y += 5) { const s = a + x / kx, d = 46 - y / ky; if (field.mudEdge(s, d) < 0.9) { const e = field.mudEdge(s, d); g.fillStyle = e > 0 ? '#c9a873' : e > -0.8 ? '#a8efe0' : e > -2 ? '#4fd3d2' : '#25b4c9'; g.fillRect(x, y, 5, 5); } }
      for (let i = 0; i < 130; i++) { const s = rnd(a, b), d = rnd(-45, 40); if (wet(s, d)) continue; blob(s, d, 0.28, 0.22, pick(['#ff9d8a', '#ffffff', '#ffd0e0', '#f7b26a'])); }
    }), renderer);
  }
  function addRoad(group, time) {
    const full = s => { const h = Track.at(s).half + 0.05; return [h, -h]; }, skins = {}, skin = k => skins[k] ||= new T.MeshLambertMaterial({ map: surface(k) });
    const cuts = [0, 400, 1180, zones.beach[0], zones.beach[1], ...zones.tunnel, 2440, 2896, OPEN.lip, OPEN.far, L];
    for (let k = 0; k + 1 < cuts.length; k++) {
      const [a, b] = [cuts[k], cuts[k + 1]], kind = kindAt((a + b) / 2); if (a === OPEN.lip) continue;
      if (kind === 'beach') { for (const [s0, s1] of [[a, (a + b) / 2], [(a + b) / 2, b]]) { const m = ribbon([{ s0, s1, ends: () => [46.05, -46.05], fitted: true }], new T.MeshLambertMaterial({ map: beachPicture(s0, s1) }), 46, 2.2), uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), 1 - uv.getX(i)); m.geometry.computeVertexNormals(); squeeze(m, s0, s1); group.add(m); } continue; }
      for (let s = a; s < b - 0.5; s += 180) group.add(ribbon([{ s0: s, s1: Math.min(b, s + 180), ends: full }], skin(kind)));
    }
    RUNS.forEach(([a, b], n) => { let from = a; for (const j of JUMPS) if (j.alley && j.lip > a && j.lip < b) { group.add(ribbon([{ s0: from, s1: j.ramp, ends: side, lift: 0.012, tile: 10 }], skin('concrete'), 2, 4), ribbon([{ s0: j.ramp, s1: j.lip, ends: side, lift: 0.012, tile: 10 }], skin('planks'), 2, 2)); from = j.far; } group.add(ribbon([{ s0: from, s1: b, ends: side, lift: 0.012, tile: 10 }], skin(n ? 'planks' : 'concrete'), 2, 3)); });
    const checks = (c, d, n) => texture(canvas(1024, 192, (g, w, h) => { for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? c : d; g.fillRect(i * w / n, j * h / 4, w / n + 1, h / 4 + 1); } }), renderer), lay = (map, more = {}) => new T.MeshLambertMaterial({ map, ...decal, ...more });
    group.add(ribbon([{ s0: 0, s1: 6, ends: full, lift: 0.03, fitted: true }], lay(checks('#ffffff', '#1d6f7a', 20)), 6));
    const warn = lay(checks('#ffd23a', '#e8485e', 14)); group.add(ribbon([...JUMPS.filter(j => j.alley).flatMap(j => [[j.lip - 1.6, j.lip], [j.far, j.far + 1.6]]).map(([s0, s1]) => ({ s0, s1, ends: side, lift: 0.05, fitted: true })), { s0: OPEN.lip - 2.4, s1: OPEN.lip, ends: full, lift: 0.04, fitted: true }, { s0: OPEN.far, s1: OPEN.far + 2.4, ends: full, lift: 0.04, fitted: true }], warn, 4));
    group.add(ribbon([150, 243, 330, 2470, 2878].flatMap(s => Array.from({ length: 11 }, (_, i) => ({ s0: s, s1: s + 3.2, ends: () => [i * 2 - 9.4, i * 2 - 10.6], lift: 0.035 }))), new T.MeshLambertMaterial({ color: '#ffffff', ...decal }), 1));
    group.add(ribbon(Track.pads.map(p => ({ s0: p.s - 3.5, s1: p.s + 3.5, ends: () => [p.d + 3.4, p.d - 3.4], lift: 0.06, fitted: true })), new T.ShaderMaterial({
      uniforms: { time }, transparent: true, depthWrite: false, ...decal, vertexShader: FLAT,
      fragmentShader: `varying vec2 v; uniform float time;
        void main(){ vec2 p = (v - .5) * vec2(6.8, 7.), q = abs(p) - vec2(2.6, 2.7); float edge = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .7, aa = fwidth(edge) + .02;
          float c = (p.y + abs(p.x) * .8 + 2.6) / 2.1, saw = abs(fract(c) - .5), w = fwidth(c) + .02, chev = smoothstep(.27 + w, .27 - w, saw) * step(abs(p.x), 2.55) * step(0., c) * step(c, 3.), beat = .5 + .5 * sin(time * 5. - floor(c) * 1.5);
          vec3 col = mix(vec3(.95, .02, .30), vec3(1., .15, .10), v.y); col = mix(col, mix(vec3(1., .62, .05), vec3(.92, 1., .25), beat), chev); col = mix(col, vec3(1., .98, .86), smoothstep(-.32 - aa, -.32 + aa, edge));
          gl_FragColor = vec4(col, 1. - smoothstep(-aa, aa, edge));
          #include <colorspace_fragment>
        }` }), 3));
    // sunlight through the water, moving over the road in the tunnel
    const light = ribbon([{ s0: GLASS[0], s1: GLASS[1], ends: full, lift: 0.03, tile: 1 }], new T.ShaderMaterial({ uniforms: { time }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, ...decal, vertexShader: FLAT, fragmentShader: `varying vec2 v; uniform float time; ${NOISE}
      void main(){ gl_FragColor = vec4(vec3(.45, .85, .8) * clamp(web(vec2(v.x * 25., v.y) * .42, time) * .75, 0., 1.), 1.); }` }), 1, 6); light.raycast = () => {}; group.add(light);
  }
  const side = s => [mid(s) + WIDE, mid(s) - WIDE];
  /* The beach narrows at both ends; its ground is pulled in to fit */
  function squeeze(m, s0, s1) {
    const P = m.geometry.attributes.position, uv = m.geometry.attributes.uv;
    for (let i = 0; i < P.count; i++) { const s = lerp(s0, s1, uv.getX(i)), d = uv.getY(i) * 92.1 - 46.05, h = Track.at(s).half + 0.05; if (Math.abs(d) <= h) continue; const q = Track.point(s, Math.sign(d) * h); P.setXYZ(i, q.x, q.y, q.z); uv.setY(i, (Math.sign(d) * h + 46.05) / 92.1); }
  }
  /* A cross-section [d, height, colour] drawn along the course; faceted, so it needs no normals. Heights are in the world */
  const tone = new T.Color();
  function extrude(sector, s0, s1, step, section, shade = 0.03) {
    let last = null;
    for (let s = s0; ; s = Math.min(s1, s + step)) {
      const c = Track.at(s), cos = Math.cos(c.h), sin = Math.sin(c.h), now = section(s, c).map(([d, y, col]) => [c.x + cos * d, y, c.z - sin * d, col]);
      if (last) { const b = sector(s - step / 2); for (let k = 0; k + 1 < now.length; k++) { if (!now[k][3]) continue; const q = b.size; tone.set(now[k][3]).multiplyScalar(1 - shade + 2 * shade * bumps(Math.round(s), k)); for (const v of [last[k], last[k + 1], now[k], now[k + 1]]) b.vertex(v[0], v[1], v[2], 0, 1, 0, tone); b.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
      last = now; if (s >= s1) break;
    }
  }

  /* ---------- lettering ---------- */
  const SHOPS = [['KEY LIME PIE CO.', '#4fae4a'], ['BAIT & CHAT', '#1f8fa8'], ['CONCH CAFE', '#f0697f'], ['FLIP FLOP SHOP', '#f09a3e'], ['CAPTAIN NOBODY', '#3f6fc0'], ['SUNBURN & SONS', '#e8574a'], ['THE LAZY PELICAN', '#7a62c8'], ['MANGO TANGO', '#e59a1f']];
  function makeSigns() {
    const cells = {}, pos = [], uv = [], idx = [], S = 2048, map = texture(canvas(S, S / 2, g => {
      g.textAlign = 'center'; g.textBaseline = 'middle'; const cell = (name, x, y, w, h, draw) => { cells[name] = [x, y, w, h]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(w, h); g.restore(); };
      const lime = (x, y, r) => { for (const [k, c] of [[1, '#3f9e3a'], [0.86, '#f4ffd8'], [0.76, '#a9dc4e']]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r * k, 0, 7); g.fill(); } g.strokeStyle = '#f4ffd8'; g.lineWidth = r * 0.09; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(x - Math.cos(a) * r * 0.76, y - Math.sin(a) * r * 0.76); g.lineTo(x + Math.cos(a) * r * 0.76, y + Math.sin(a) * r * 0.76); g.stroke(); } };
      cell('start', 0, 0, 2048, 256, (w, h) => { const f = g.createLinearGradient(0, 0, w, 0); f.addColorStop(0, '#12b5c4'); f.addColorStop(0.5, '#35d6b8'); f.addColorStop(1, '#12b5c4'); g.fillStyle = f; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, 14); g.fillRect(0, h - 14, w, 14); lime(140, h / 2, 104); lime(w - 140, h / 2, 104); g.lineJoin = 'round'; g.lineWidth = 22; g.strokeStyle = '#0d4f63'; g.fillStyle = '#fff8d8'; g.font = '900 150px "Arial Black", Arial, sans-serif'; g.strokeText('KEY LIME CAUSEWAY', w / 2, h / 2 + 8, 1500); g.fillText('KEY LIME CAUSEWAY', w / 2, h / 2 + 8, 1500); });
      SHOPS.forEach(([name, c], i) => cell('shop' + i, (i % 4) * 512, 256 + Math.floor(i / 4) * 128, 512, 128, (w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff8e4'; g.lineWidth = 9; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#fff8e4'; fitText(g, name, w / 2, h / 2 + 4, 66, w - 60); }));
      const board = (name, x, y, w, [a, b], sub, c = '#0a8a66') => cell(name, x, y, w, 256, (w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.fillRect(10, 10, w - 20, h - 20); g.fillStyle = '#fff'; if (!b) { fitText(g, a, w / 2, 100, 104, w - 70); g.fillStyle = '#ffe77a'; fitText(g, sub, w / 2, 195, 56, w - 90); return; } g.fillRect(w / 2 - 4, 30, 8, h - 60); fitText(g, a, w * 0.25, 95, 74, w / 2 - 60); fitText(g, b, w * 0.75, 95, 74, w / 2 - 60); g.fillStyle = '#ffe77a'; fitText(g, sub[0], w * 0.25, 190, 46, w / 2 - 70); fitText(g, sub[1], w * 0.75, 190, 46, w / 2 - 70); });
      board('fork0', 0, 512, 1024, ['↖ OLD BRIDGE', 'HIGHWAY ↑'], ['two spans missing', 'mind the traffic']); board('fork1', 1024, 512, 1024, ['↖ CRAB WALK', 'SHELL ROAD ↑'], ['narrow, crabs napping', 'wide, with boosts'], '#8a5a34');
      cell('beach', 0, 768, 768, 256, (w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#0f8fc0'; g.fillRect(10, 10, w - 20, h - 20); ['SURF', 'BOARDWALK', 'DUNES'].forEach((t, i) => { g.fillStyle = '#fff'; fitText(g, '↖↑↗'[i], w * (i * 2 + 1) / 6, 85, 90, 200); fitText(g, t, w * (i * 2 + 1) / 6, 180, 50, w / 3 - 30); }); });
      board('reef', 768, 768, 640, ['REEF TUNNEL'], 'please do not tap the glass', '#1277b8');
      cell('mile', 1408, 768, 200, 256, (w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#0a8a66'; g.fillRect(8, 8, w - 16, h - 16); g.fillStyle = '#fff'; fitText(g, 'MILE', w / 2, 70, 62, w - 40); fitText(g, '0', w / 2, 170, 130, w - 40); });
      cell('point', 1608, 768, 256, 256, (w, h) => { g.fillStyle = '#ffd23a'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d2c44'; fitText(g, 'THE', w / 2, 40, 38, w); fitText(g, 'SUNNIEST', w / 2, 95, 50, w - 26); fitText(g, 'POINT', w / 2, 155, 62, w - 40); fitText(g, 'bring a hat', w / 2, 215, 32, w - 40); });
      for (const [name, dir, x, y] of [['bendLeft', -1, 1864, 768], ['bendRight', 1, 1864, 896]]) cell(name, x, y, 128, 128, (w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd23a'; g.fillRect(6, 6, w - 12, h - 12); g.fillStyle = '#e8485e'; g.translate(w / 2, h / 2); g.scale(dir * 0.52, 0.52); g.beginPath(); for (const [a, b] of [[-62, -92], [4, -92], [76, 0], [4, 92], [-62, 92], [10, 0]]) g.lineTo(a, b); g.fill(); });
    }), renderer);
    return {
      add(x, y, z, h, w, tall, name) {                             // centre, heading of a driver looking straight at it, size, cell
        const [cx, cy, cw, ch] = cells[name], b = pos.length / 3, rx = -Math.cos(h) * w / 2, rz = Math.sin(h) * w / 2;
        for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + rx * u, y + v * tall / 2, z + rz * u); uv.push((cx + (u > 0 ? cw - 2 : 2)) / S, 1 - (cy + (v > 0 ? 2 : ch - 2)) / (S / 2)); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      },
      mesh() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return new T.Mesh(g, new T.MeshBasicMaterial({ map })); },
    };
  }

  /* ---------- things to stamp about the place ---------- */
  /* One palm leaf, from the trunk along +x: folded along its middle and hanging at the tip, with both faces */
  const frond = () => shape('keyfrond', () => {
    const pos = [], idx = [], K = 5, at = u => [3.7 * u - 0.5 * u * u, 1.15 * Math.sin(u * 2.3) - 2.3 * u * u * u], half = [0.12, 0.5, 0.62, 0.5, 0.3, 0.02];
    for (let k = 0; k <= K; k++) { const [x, y] = at(k / K); pos.push(x, y, 0, x + 0.25, y - 0.55 * half[k], half[k] * 1.25, x + 0.25, y - 0.55 * half[k], -half[k] * 1.25); if (k) { const a = k * 3 - 3, b = k * 3; idx.push(a, a + 1, b, b, a + 1, b + 1, a, b, a + 2, a + 2, b, b + 2); } }
    const n = pos.length / 3; for (const i of [...idx].reverse()) idx.push(i + n); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...pos, ...pos], 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  });
  function palmTree(lean, tall, leaves = 9) {
    const b = new Batch(), K = 5, x = u => lean * u * u; for (let k = 0; k < K; k++) { const u = (k + 0.5) / K, slope = Math.atan(2 * lean * u / tall); b.cyl(k % 2 ? '#d2a878' : '#c0946a', [x(u), tall * u, 0], 0.34 - 0.03 * k, tall / K * 1.08, { top: 0.88, sides: 6, open: true, r: [0, 0, -slope] }); }
    for (let i = 0; i < leaves; i++) { const a = i * TAU / leaves + (i % 2) * 0.12, s = i % 2 ? 1 : 0.86; b.add(frond(), ['#3fbf4f', '#5fd455', '#2fa84c'][i % 3], [lean, tall - 0.1 + (i % 2) * 0.22, 0], [0, a, i % 2 ? 0.16 : -0.14], [s, s, s]); }
    for (const [u, v] of [[0.35, 0.1], [-0.2, 0.32], [-0.1, -0.35]]) b.ball('#8a5a34', [lean + u, tall - 0.35, v], 0.27, 6, 4); return b;
  }
  const PALMS = [palmTree(0.6, 7.2), palmTree(1.9, 8), palmTree(3.1, 6.6), palmTree(1.2, 9.6)];
  const bush = new Batch().ball('#3fae52', [0, 0.55, 0], [1.4, 1, 1.2], 8, 5).ball('#5cc95a', [0.9, 0.45, 0.4], [0.9, 0.75, 0.9], 6, 4).ball('#349a4a', [-0.9, 0.4, -0.1], [0.9, 0.7, 0.9], 6, 4), flowers = ['#ff5f8f', '#ff9340', '#ffd23a', '#ffffff'].map(c => { const b = new Batch().stamp(bush, 0, 0, 0); for (let i = 0; i < 8; i++) { const a = i * 2.4; b.ball(c, [Math.cos(a) * 1.05, 0.8 + 0.35 * Math.sin(i * 1.7), Math.sin(a) * 0.95], 0.24, 4, 3); } return b; });
  const blade = () => shape('keyblade', () => new T.ConeGeometry(0.09, 1, 3)), oats = new Batch(); for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.12 + 0.05 * i; oats.add(blade(), i % 2 ? '#b7c95c' : '#d9c36a', [Math.cos(a) * r, 0.55, Math.sin(a) * r], [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35], [1, 1.25, 1]); }
  const mangrove = new Batch(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.2; mangrove.cyl('#9a6a4c', [Math.cos(a) * 0.95, 0.85, Math.sin(a) * 0.95], 0.1, 2.3, { sides: 4, open: true, r: [Math.sin(a) * 0.62, 0, -Math.cos(a) * -0.62] }); } mangrove.cyl('#8c5e44', [0, 2.5, 0], 0.26, 2.4, { top: 0.7, sides: 6, open: true }).ball('#2f9a52', [0, 4.6, 0], [2.6, 1.6, 2.4], 9, 5).ball('#48b85c', [1.3, 5.3, 0.6], [1.7, 1.2, 1.6], 7, 4).ball('#3aa857', [-1.3, 5.1, -0.6], [1.6, 1.2, 1.6], 7, 4);
  const crag = () => shape('crag', () => { const g = new T.IcosahedronGeometry(1, 0); g.setIndex([...Array(g.attributes.position.count).keys()]); return g; });
  /* A two-storey house with a porch, facing +z, standing on y = 0 */
  function conch(w, d, h, c, low = false) {
    const b = new Batch(), trimc = '#ffffff', shut = pick(SHUT), roof = pick(ROOFS), front = d / 2 + 2.6, floors = low ? [0.9] : [0.9, 0.9 + h / 2];
    b.box('#d9cfc0', [0, 0.2, 1.2], [w + 0.3, 1.4, d + 2.7]).box(c, [0, h / 2 + 0.9, 0], [w, h, d]).add(prism(), c, [0, h + 0.9, 0], [0, 0, 0], [w, 2.6, d]);
    const long = Math.hypot(w / 2, 2.6) + 0.7, lean = Math.atan2(2.6, w / 2); for (const e of [-1, 1]) b.box(roof, [e * (w / 4 + 0.1), h + 2.3, 0], [long, 0.24, d + 1.1], [0, 0, -e * lean]);
    b.box(roof, [0, h + 0.75, d / 2 + 1.35], [w + 0.7, 0.22, 3], [0.16, 0, 0]);
    for (const y of floors) { b.box(trimc, [0, y, front - 1.3], [w, 0.2, 2.7]).box(trimc, [0, y + 1.15, front - 0.1], [w, 0.14, 0.14]); for (let x = -w / 2 + 0.5; x < w / 2; x += 0.95) b.box(trimc, [x, y + 0.6, front - 0.1], [0.1, 1.1, 0.1]); }
    for (let i = 0; i < 4; i++) b.box(trimc, [lerp(-w / 2 + 0.15, w / 2 - 0.15, i / 3), h / 2 + 0.8, front - 0.1], [0.24, h, 0.24]);
    for (const y of floors) for (const x of [-w * 0.3, w * 0.3]) b.box('#5fb8d8', [x, y + 1.75, d / 2 + 0.03], [1.2, 1.7, 0.12]).box(shut, [x - 0.95, y + 1.75, d / 2 + 0.06], [0.55, 1.8, 0.14]).box(shut, [x + 0.95, y + 1.75, d / 2 + 0.06], [0.55, 1.8, 0.14]);
    b.box(shut, [0, 2.2, d / 2 + 0.05], [1.3, 2.5, 0.16]); for (const e of [-1, 1]) for (const z of [-d * 0.22, d * 0.22]) b.box('#5fb8d8', [e * (w / 2 + 0.02), h * 0.62, z], [0.1, 1.7, 1.2]); return b;
  }
  const sail = () => shape('keysail', () => { const g = new T.BufferGeometry(), p = [0, 0, 0, 0, 1, 0, 1, 0, 0]; g.setAttribute('position', new T.Float32BufferAttribute([...p, ...p], 3)); g.setIndex([0, 1, 2, 3, 5, 4]); g.computeVertexNormals(); return g; });
  const hull = new Batch().ball('#ffffff', [0, 0.55, 0], [6, 1.5, 1.9], 14, 7).box('#d9a873', [-0.4, 1.7, 0], [7, 0.3, 2.2]).box('#ffffff', [-1.2, 2.2, 0], [3.2, 1, 1.5]).box('#3f8fc0', [-1.2, 2.25, 0], [2.7, 0.45, 1.56]).cyl('#e8edf0', [0.6, 8, 0], 0.12, 13, { sides: 5 }).box('#e8edf0', [-1.9, 2.95, 0], [5, 0.16, 0.16]), sails = new Batch().add(sail(), '#ffffff', [0.4, 3.2, 0.02], [0, Math.PI, 0], [4.8, 10.8, 1]).add(sail(), '#ffffff', [0.8, 2.4, 0], [0, 0, 0], [4.6, 10.4, 1]);

  /* ---------- everything along and around the course ---------- */
  function addScenery(group, land, time) {
    const lists = () => Array.from({ length: SECTORS }, () => new Batch()), near = lists(), small = lists(), stone = lists(), glow = lists(), signs = makeSigns(), of = s => Math.floor(Track.mod(s, L) / L * SECTORS) % SECTORS, solid = s => near[of(s)], rocky = s => stone[of(s)], shine = s => glow[of(s)];
    const spot = (s, e, out) => Track.point(s, e * (Track.at(s).half + out)), facing = (p, e) => p.h - e * Math.PI / 2, taken = [], free = (x, z, r) => taken.every(t => (t[0] - x) ** 2 + (t[1] - z) ** 2 > (t[2] + r) ** 2), claim = (x, z, r) => taken.push([x, z, r]);
    const rock = (b, c, x, y, z, r, tall = 1) => b.add(crag(), c, [x, y, z], [rnd(0, 6), rnd(0, 6), rnd(0, 6)], [r * rnd(0.8, 1.2), r * tall * rnd(0.8, 1.2), r * rnd(0.8, 1.2)]), atRoad = (list, s, build) => { const p = Track.at(s), b = new Batch(); build(b, p.half); list(s).stamp(b, p.x, p.y, p.z, p.h); };

    /* Edges of the road */
    const doorway = s => inside([386, 418], s) || inside([1140, 1172], s), merging = s => { const r = runAt(s); return !!r && !apart(s); };
    for (let s = 0; s < L; s += 4) {
      const k = kindAt(s + 2), odd = Math.round(s / 4) % 2, end = Math.min(L, s + 4);
      if (k === 'beach' || s < OPEN.far && end > OPEN.lip) continue;
      const rise = (q, p) => p.y + Track.rise(q, 0);
      for (const e of [1, -1]) {
        if (e > 0 && merging(s + 2)) continue; let form;
        if (overSea(s + 2) || k === 'highway') { const t = doorway(s + 2) ? 0.12 : 0.85, top = odd ? '#ffffff' : '#39c5c0'; form = (q, p) => { const y = rise(q, p), h = p.half; return [[e * h, y - 0.1, '#f3f1e8'], [e * h, y + t, top], [e * (h + 0.6), y + t, '#f3f1e8'], [e * (h + 0.6), y - 1.5, null]]; }; }
        else if (k === 'deep') form = (q, p) => [[e * p.half, p.y - 0.1, '#e9fbff'], [e * p.half, p.y + 0.5, odd ? '#ffd23a' : '#2fc7c0'], [e * (p.half + 0.7), p.y + 0.5, '#d2eef4'], [e * (p.half + 0.7), p.y - 0.8, null]];
        else if (k === 'shell') form = (q, p) => [[e * p.half, p.y - 0.1, '#e7d2b4'], [e * p.half, p.y + 0.45, odd ? '#ffe9cf' : '#f5cdb4'], [e * (p.half + 0.8), p.y + 0.4, '#d9bf9c'], [e * (p.half + 1.1), p.y - 1.6, null]];
        else form = (q, p) => [[e * p.half, p.y - 0.1, '#ffffff'], [e * p.half, p.y + 0.4, odd ? '#ffffff' : '#ff9fb0'], [e * (p.half + 0.5), p.y + 0.4, '#f6ddc6'], [e * (p.half + 3.4), p.y + 0.3, '#e8cdb2'], [e * (p.half + 3.4), p.y - 1.4, null]];
        extrude(rocky, s, end, k === 'highway' ? 4 : 2, form);
      }
    }
    // the side ways: a rusty rail on the old bridge, rope and posts on the boardwalk
    RUNS.forEach(([a, b], n) => { for (let s = a; s < b - 0.5; s += 4) { const end = Math.min(b, s + 4); if (n === 0 && JUMPS.some(j => j.alley && s < j.far && end > j.lip)) continue; for (const e of [1, -1]) { if (e < 0 && !(apart(s) && apart(end))) continue; const y = q => Track.point(q, mid(q)).y;
      if (n) { extrude(rocky, s, end, 4, q => [[mid(q) + e * WIDE, y(q) - 0.7, '#b98253'], [mid(q) + e * WIDE, y(q) + 0.28, '#e2b582'], [mid(q) + e * (WIDE + 0.35), y(q) + 0.28, '#b98253'], [mid(q) + e * (WIDE + 0.35), y(q) - 0.7, null]]); const p = Track.point(s, mid(s) + e * (WIDE + 0.2)); solid(s).cyl('#a8703f', [p.x, p.y + 0.3, p.z], 0.17, 2.6, { sides: 6 }); }
      else { extrude(rocky, s, end, 4, q => [[mid(q) + e * WIDE, y(q) - 0.1, '#c9bda6'], [mid(q) + e * WIDE, y(q) + 0.5, '#ded2ba'], [mid(q) + e * (WIDE + 0.5), y(q) + 0.5, '#b8ab92'], [mid(q) + e * (WIDE + 0.5), y(q) - 1.3, null]]); extrude(rocky, s, end, 4, q => [[mid(q) + e * (WIDE + 0.2), y(q) + 1.05, '#b0613a'], [mid(q) + e * (WIDE + 0.2), y(q) + 1.25, '#c9774a'], [mid(q) + e * (WIDE + 0.4), y(q) + 1.25, null]]); if (Math.round(s / 4) % 2) { const p = Track.point(s, mid(s) + e * (WIDE + 0.25)); rocky(s).box('#a3552f', [p.x, p.y + 0.8, p.z], [0.18, 1, 0.18]); } } } } });

    /* The highway bridge: girders below, twin piers, lamps. The old bridge: concrete arches from pier to pier */
    const sea = zones.bridge; extrude(rocky, sea[0] - 4, sea[1] + 4, 6, (s, c) => { const h = c.half + 0.6, y = c.y; return [[h, y - 0.1, '#e6e3d6'], [h, y - 1.6, '#cfd3d0'], [h - 5, y - 2.9, '#b5c2c6'], [5 - h, y - 2.9, '#cfd3d0'], [-h, y - 1.6, '#e6e3d6'], [-h, y - 0.1, null]]; });
    for (let s = sea[0] + 12; s < sea[1]; s += 38) atRoad(rocky, s, (b, h) => { const y = Track.at(s).y; for (const e of [-1, 1]) b.cyl('#e9e6da', [e * (h - 7), -(y + 9) / 2 - 2.6, 0], 1.7, y + 6, { sides: 9 }); b.box('#dcdacd', [0, -3.6, 0], [h * 2 - 7, 1.7, 3.2]); });
    for (let s = 440; s < 1130; s += 34) for (const e of [1, -1]) { if (e > 0 && merging(s)) continue; const p = spot(s, e, 0.3), o = new Batch().cyl('#f3f6f6', [0, 4.6, 0], 0.17, 9, { top: 0.7, sides: 6 }).cyl('#f3f6f6', [0, 9, 1.3], 0.11, 2.8, { sides: 5, r: [Math.PI / 2 - 0.15, 0, 0] }).box('#39c5c0', [0, 9.1, 2.7], [0.5, 0.25, 1.1]); near[of(s)].stamp(o, p.x, p.y, p.z, facing(p, e)); }
    const PIER = 26, [o0, o1] = RUNS[0]; let first = o0; while (!apart(first)) first += 2; let last = o1; while (!apart(last)) last -= 2;
    const arch = (a, b) => extrude(rocky, a, b, PIER / 8, s => { const m = mid(s), y = Track.point(s, m).y, u = ((s - first) % PIER) / PIER * 2 - 1, low = lerp(-1, y - 1.9, Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 2.6))); return [[m + WIDE + 0.5, y - 0.1, '#d9ccb2'], [m + WIDE + 0.45, y - 1.3, '#c6b799'], [m + WIDE + 0.2, low, '#9c927c'], [m - WIDE - 0.2, low, '#c6b799'], [m - WIDE - 0.45, y - 1.3, '#d9ccb2'], [m - WIDE - 0.5, y - 0.1, null]]; }, 0.05);
    { let a = first; for (const j of JUMPS.filter(j => j.alley)) { arch(a, j.lip); a = j.far; } arch(a, last); }
    for (let s = first; s < last; s += PIER) { const p = Track.point(s, mid(s)); const o = new Batch(), broken = gapAt(s), t = broken ? rnd(1.5, 3) : DECK - 1.6; o.box('#cdbfa2', [0, t / 2 - 2, 0], [WIDE * 2 + 0.8, t + 4, 2.2]).box('#a99c80', [0, -0.2, 0], [WIDE * 2 + 2.2, 1.4, 3.6]); rocky(s).stamp(o, p.x, 0, p.z, p.h); if (broken) for (let i = 0; i < 4; i++) rocky(s).cyl('#a3552f', [p.x + rnd(-3, 3), t + 0.6, p.z + rnd(-1, 1)], 0.07, 2, { sides: 4, r: [rnd(-0.6, 0.6), 0, rnd(-0.6, 0.6)] }); }
    for (const j of JUMPS.filter(j => j.alley)) {
      extrude(rocky, j.ramp, j.lip, 3, s => { const m = mid(s), y = Track.point(s, m).y; return [[m + WIDE + 0.1, DECK - 0.2, '#b98253'], [m + WIDE + 0.1, y, null], [m - WIDE - 0.1, y, '#b98253'], [m - WIDE - 0.1, DECK - 0.2, null]]; });
      for (const s of [j.lip, j.far]) { const p = Track.point(s + (s === j.lip ? -0.3 : 0.3), mid(s)); for (let i = 0; i < 9; i++) rock(rocky(s), pick(['#c6b799', '#a99c80', '#d9ccb2']), p.x + Math.cos(p.h) * rnd(-5, 5), DECK - rnd(0.8, 2.6), p.z - Math.sin(p.h) * rnd(-5, 5), rnd(0.6, 1.1)); }
      for (const e of [-1, 1]) for (const [s, tall] of [[j.lip - 1, 5.5], [j.far + 1, 5.5]]) { const p = Track.point(s, mid(s) + e * (WIDE + 0.6)); solid(s).cyl('#ffffff', [p.x, p.y + tall / 2 - 1, p.z], 0.13, tall, { sides: 6 }).box(e > 0 ? '#ff5f7e' : '#ffd23a', [p.x + Math.sin(p.h) * 0.9, p.y + tall - 1.7, p.z + Math.cos(p.h) * 0.9], [0.1, 1.1, 1.8], [0, p.h, 0]); }
    }

    /* The drawbridge: two leaves standing open, towers with bells, and piers */
    { for (const [a, b] of [[OPEN.ramp, OPEN.lip], [OPEN.far, OPEN.down]]) extrude(rocky, a, b, 3, (s, c) => { const h = c.half + 0.6, y = c.y + Track.rise(s, 0); return [[h, y - 0.05, '#3f9fb0'], [h, y - 1.7, '#2f7f95'], [-h, y - 1.7, '#3f9fb0'], [-h, y - 0.05, null]]; });
      for (const s of [OPEN.lip, OPEN.far]) { const c = Track.at(s), h = c.half + 0.6, y = c.y + OPEN.high; atRoad(shine, s, b => { for (let i = 0; i < 12; i++) b.box(i % 2 ? '#ffffff' : '#e8485e', [lerp(-h, h, (i + 0.5) / 12), OPEN.high - 0.85, s === OPEN.lip ? 0.08 : -0.08], [h / 6, 1.7, 0.16]); }); }
      for (const s of [OPEN.ramp - 2, OPEN.down + 2]) atRoad(solid, s, (b, h) => { for (const e of [-1, 1]) { b.box('#fff4dc', [e * (h + 3.6), 3.4, 0], [5, 13.6, 5.4]).box('#39c5c0', [e * (h + 3.6), 5.4, 0], [5.2, 0.6, 5.6]).box('#5fb8d8', [e * (h + 3.6), 7.8, 0], [5.2, 1.8, 3.6]).box('#5fb8d8', [e * (h + 3.6), 7.8, 0], [3.4, 1.8, 5.6]).add(hip(), '#ff7f66', [e * (h + 3.6), 10.2, 0], [0, 0, 0], [6.4, 3.4, 6.8]).cyl('#ffffff', [e * (h + 3.6), 12.9, 0], 0.09, 2.6, { sides: 5 }); } });
      for (const s of [3034, OPEN.ramp - 2, OPEN.down + 2, 3164]) atRoad(rocky, s, (b, h) => b.box('#dcdacd', [0, -6.2, 0], [h * 2 + (s === 3034 || s === 3164 ? 1 : 13), 9.6, 6.6]));
      extrude(rocky, 3026, OPEN.ramp, 6, (s, c) => { const h = c.half + 0.6; return [[h, c.y - 0.1, '#e6e3d6'], [h, c.y - 1.9, '#cfd3d0'], [-h, c.y - 1.9, '#e6e3d6'], [-h, c.y - 0.1, null]]; }); extrude(rocky, OPEN.down, 3172, 6, (s, c) => { const h = c.half + 0.6; return [[h, c.y - 0.1, '#e6e3d6'], [h, c.y - 1.9, '#cfd3d0'], [-h, c.y - 1.9, '#e6e3d6'], [-h, c.y - 0.1, null]]; }); }

    /* The tunnel: striped lining, a mouth of coral rock, then hoops and glass */
    LINED.forEach(([a, b]) => { const band = ['#0f6f96', '#1593b0', '#2fc7c0', '#ffe27a', '#e9fbff', '#ffe27a', '#2fc7c0', '#1593b0', '#0f6f96']; extrude(shine, a, b, 6, (s, c) => Array.from({ length: 10 }, (_, k) => { const t = k / 9 * Math.PI, r = c.half + 1; return [Math.cos(t) * r, c.y - 0.2 + Math.sin(t) * (VAULT + 0.3), k < 9 ? tone.set(band[k]).multiplyScalar(Math.round(s / 6) % 2 ? 1 : 0.86).getStyle() : null]; })); });
    for (const [s, out] of [[zones.tunnel[0], -1], [zones.tunnel[1], 1], [GLASS[0], 1], [GLASS[1], -1]]) {
      const c = Track.at(s), wet = s === GLASS[0] || s === GLASS[1]; for (let k = 0; k <= 13; k++) { const t = k / 13 * Math.PI, r = c.half + 4.6, p = Track.point(s + out * rnd(-0.6, 0.8), Math.cos(t) * r); rock(rocky(s), pick(wet ? ['#c9b99a', '#e39a8a', '#b98fb5', '#d9c9a4'] : ['#f3e8d0', '#e3d3b4', '#f8efdc', '#ffc9b4']), p.x, c.y + Math.sin(t) * (VAULT + 3.6), p.z, rnd(3.2, 4.1)); }
      for (const e of [-1, 1]) for (let k = 0; k < 4; k++) { const p = Track.point(s - out, e * (c.half + 8 + k * 5)); rock(rocky(s), pick(wet ? ['#c9b99a', '#b9a98c'] : ['#efe0c2', '#e3d3b4']), p.x, c.y + 3 + (k % 2) * 6, p.z, 6.5); }
      if (wet) for (let k = 0; k < 9; k++) { const p = Track.point(s - out * 2, lerp(-c.half - 14, c.half + 14, k / 8)); rock(rocky(s), pick(['#c9b99a', '#b9a98c']), p.x, c.y + VAULT + 7, p.z, 4.6); }      // well above the road
    }
    // stone between the tiles and the boulders where the glass begins and ends
    for (const [a, b] of [[GLASS[0] - 0.6, GLASS[0]], [GLASS[1], GLASS[1] + 0.6]]) extrude(rocky, a, b, 0.6, (s, c) => { const u = Math.min(1, Math.abs(s - (a < GLASS[0] ? b : a)) / 0.6) * 5; return Array.from({ length: 14 }, (_, k) => { const t = k / 13 * Math.PI; return [Math.cos(t) * (c.half + 1 + u), c.y - 0.2 + Math.sin(t) * (VAULT + 0.3 + u), k < 13 ? (k % 2 ? '#c9b99a' : '#b9a98c') : null]; }); });
    octopus(); function octopus() {                                    // sits over the way in, holding on to the arch
      const c = Track.at(zones.tunnel[0]), b = new Batch(), R = c.half + 4, y0 = VAULT + 5.4; b.ball('#ff7f6e', [0, y0 + 5, 1.5], [6.4, 6, 5.6], 16, 11).ball('#ff947f', [0, y0 + 0.6, 1], [5.4, 2.8, 4.6], 14, 8); for (const e of [-1, 1]) b.ball('#ffffff', [e * 2.3, y0 + 4.6, -3.4], [1.5, 1.8, 1], 10, 8).ball('#22304a', [e * 2.1, y0 + 4.4, -4.3], [0.75, 0.95, 0.4], 8, 6).ball('#ffd0c4', [e * 4.4, y0 + 2.6, -2.4], [0.9, 0.6, 0.6], 7, 5); b.box('#a8344a', [0, y0 + 2.2, -4.3], [2, 0.35, 0.4]);
      for (let i = 0; i < 6; i++) { const e = i % 2 ? 1 : -1, n = Math.floor(i / 2); for (let k = 0; k < 11; k++) { const u = k / 10, t = Math.PI / 2 - e * (0.2 + n * 0.22 + u * (0.75 + n * 0.16)), r = R - 1.6 + 1.1 * Math.sin(k * 0.9 + i) * u, p = [Math.cos(t) * r, Math.sin(t) * (VAULT + 4.2) + 0.6 * Math.cos(k + i), -3.6 - 0.9 * Math.sin(u * 5 + n)], q = 1.35 * (1 - u * 0.72); b.ball(k % 2 ? '#ff7f6e' : '#ff8d78', p, q, 8, 6); if (k % 2) b.ball('#ffd9cf', [p[0], p[1], p[2] - q * 0.8], q * 0.4, 5, 4); } }
      solid(zones.tunnel[0]).stamp(b, c.x, c.y, c.z, c.h); }
    { const s = zones.tunnel[0] - 26, c = Track.at(s); atRoad(solid, s, (b, h) => { for (const e of [-1, 1]) b.cyl('#ffffff', [e * (h + 1.6), 4, 0], 0.3, 10, { sides: 7 }); b.box('#ffffff', [0, 9.2, 0.25], [h * 2 + 3.6, 0.4, 0.4]); }); signs.add(c.x, c.y + 8.8, c.z, c.h, 9, 3.6, 'reef'); }
    for (let s = GLASS[0] + 4, i = 0; s < GLASS[1]; s += 12, i++) extrude(shine, s, s + 0.9, 0.9, (q, c) => Array.from({ length: 13 }, (_, k) => { const t = k / 12 * Math.PI, r = c.half + 0.85; return [Math.cos(t) * r, c.y - 0.3 + Math.sin(t) * VAULT, k < 12 ? '#eafcff' : null]; }), 0);
    for (let s = GLASS[0] + 10; s < GLASS[1]; s += 12) for (const e of [-1, 1]) { const p = spot(s, e, 0.5); shine(s).box(Math.round(s / 12) % 2 ? '#fff3b0' : '#8ffff0', [p.x, p.y + 0.75, p.z], [0.35, 0.5, 2.6], [0, p.h, 0]); }
    { const o = { pos: [], nor: [], uv: [], idx: [] }, C = 16; for (let s = GLASS[0], r = 0; s <= GLASS[1]; s += 6, r++) { const c = Track.at(s), cos = Math.cos(c.h), sin = Math.sin(c.h), R = c.half + 1; for (let k = 0; k <= C; k++) { const t = k / C * Math.PI, d = Math.cos(t) * R; o.pos.push(c.x + cos * d, c.y - 0.3 + Math.sin(t) * (VAULT + 0.15), c.z - sin * d); o.nor.push(-Math.cos(t) * cos, -Math.sin(t), Math.cos(t) * sin); o.uv.push(k / C, s); if (r && k) { const q = r * (C + 1) + k; o.idx.push(q - C - 2, q - C - 1, q - 1, q - 1, q - C - 1, q); } } }
      const g = new T.BufferGeometry(); for (const [n, d, k] of [['position', o.pos, 3], ['normal', o.nor, 3], ['uv', o.uv, 2]]) g.setAttribute(n, new T.Float32BufferAttribute(d, k)); g.setIndex(o.idx);
      const glass = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { time }, side: T.DoubleSide, transparent: true, depthWrite: false, vertexShader: 'varying vec2 v; varying vec3 n, e; void main(){ v = uv; n = normal; e = position - cameraPosition; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec2 v; varying vec3 n, e; uniform float time; void main(){ float g = 1. - abs(dot(normalize(n), normalize(e))), streak = smoothstep(.035, .0, abs(v.x - .27)) + .6 * smoothstep(.02, .0, abs(v.x - .33)) + .5 * smoothstep(.03, .0, abs(v.x - .74)); streak *= .6 + .4 * sin(v.y * .11);
          gl_FragColor = vec4(mix(vec3(.45, .9, 1.), vec3(1.), streak), .03 + .20 * pow(g, 4.) + .16 * streak);
          #include <colorspace_fragment>
        }` })); glass.renderOrder = LAST + 1; group.add(glass); }
    reef(); function reef() {
      const CORAL = ['#ff7f8f', '#ff9f5a', '#ffd25a', '#c77fe8', '#ff6fb0', '#7fe0c0', '#f2f0d8', '#8f8cf0'];
      for (let i = 0; i < 300; i++) {
        const s = rnd(GLASS[0] + 8, GLASS[1] - 8), e = pick([1, -1]), out = 3.5 + 46 * rnd() ** 1.6, p = spot(s, e, out); if (nearest(p.x, p.z).dist < 16.5 || !free(p.x, p.z, 1.5)) continue; const y = land.y(p.x, p.z), b = rocky(s), c = pick(CORAL), k = rnd(0.9, 2) * (1 + out / 50), kind = rnd(); if (y > -9) continue; claim(p.x, p.z, 1.3 * k);
        if (kind < 0.3) for (let q = 0; q < 6; q++) b.cyl(c, [p.x + Math.cos(q * 1.05) * 0.5 * k, y + 1.3 * k, p.z + Math.sin(q * 1.05) * 0.5 * k], 0.24 * k, 2.8 * k * rnd(0.7, 1.2), { top: 0.55, sides: 5, r: [Math.sin(q * 1.05) * 0.45, 0, -Math.cos(q * 1.05) * 0.45] });
        else if (kind < 0.5) b.ball(c, [p.x, y + 0.5 * k, p.z], [1.5 * k, 1.2 * k, 1.5 * k], 9, 6);
        else if (kind < 0.68) b.cyl(c, [p.x, y + 1.1 * k, p.z], 0.35 * k, 2.4 * k, { sides: 6 }).cyl(c, [p.x, y + 2.3 * k, p.z], 1.1 * k, 0.7 * k, { top: 1.7, sides: 9 });
        else if (kind < 0.84) for (let q = 0; q < 5; q++) b.cyl(['#3fa86a', '#5fc07a', '#2f8f62'][q % 3], [p.x + rnd(-1, 1), y + 2.4 * k, p.z + rnd(-1, 1)], 0.2 * k, 5.4 * k * rnd(0.6, 1.1), { top: 0.15, sides: 4, r: [rnd(-0.2, 0.2), 0, rnd(-0.2, 0.2)] });
        else rock(b, pick(['#cdbf9c', '#b9b295', '#d9b8a4']), p.x, y + 0.4, p.z, 1.7 * k);
      }
      // a galleon that did not make it, its bow over the tunnel's shoulder
      const p = Track.point(2106, 34), b = new Batch(), y = land.y(p.x, p.z); for (let i = 0; i < 11; i++) { const u = i / 10 * 2 - 1, w = 5.6 * Math.sqrt(1 - Math.abs(u) ** 2.6 * 0.88); for (const e of [-1, 1]) { b.box('#7d5a40', [e * w, 2.4, u * 15], [0.6, 6.4, 0.8], [0, 0, -e * 0.22]); if (i < 10) for (const v of [0.6, 2.2, 3.8, 5.2]) if (bumps(i + e, v) > 0.22) b.box(['#94694a', '#a87a56', '#86603f'][Math.floor(bumps(i, v) * 3)], [e * (w + (v - 2) * 0.22), v, u * 15 + 1.5], [0.35, 1.5, 3.3]); } } b.box('#94694a', [0, 3.4, -8], [9.4, 0.4, 13]).box('#86603f', [0, 6, -13], [8.4, 5.4, 5]).box('#ffd25a', [0, 6.6, -15.6], [6, 1.6, 0.3]).cyl('#a87a56', [0, 9, 2], 0.5, 15, { sides: 7, r: [0.18, 0, 0.12] }).box('#efe6cf', [0.4, 11, 3.6], [8, 5.4, 0.15], [0.18, 0, 0.12]).cyl('#a87a56', [0, 6.4, 18], 0.35, 9, { sides: 6, r: [1.15, 0, 0] }).box('#ffd25a', [6.5, 0.8, 4], [1.8, 1.2, 1.2], [0, 0.5, 0.2]).ball('#ffe78a', [6.5, 1.6, 4], [0.8, 0.5, 0.6], 6, 4); rocky(2106).stamp(b, p.x, y - 0.4, p.z, p.h + 0.5);
    }

    /* The town: conch houses, shops, a lighthouse, the harbour and the start */
    const house = (p, ry, w, d, h, s, shop) => { const c = pick(PASTEL), low = !!shop, b = conch(w, d, h, c, low); solid(s).stamp(b, p.x, p.y, p.z, ry); if (shop != null) { const x = p.x + Math.sin(ry) * (d / 2 + 2.9), z = p.z + Math.cos(ry) * (d / 2 + 2.9); signs.add(x, p.y + h + 0.2, z, ry + Math.PI, Math.min(w - 0.6, 7.6), 1.9, 'shop' + shop % 8); } }; let shop = 0;
    { const p = map(-545, 30), y = land.y(p.x, p.z), b = new Batch(); claim(p.x, p.z, 8); for (let i = 0; i < 6; i++) b.cyl(i % 2 ? '#ff5f6e' : '#ffffff', [0, 2.4 + i * 4.8, 0], 4 - i * 0.36, 4.8, { top: 0.91, sides: 16 }); b.cyl('#2b4a6b', [0, 29.2, 0], 3, 0.7, { sides: 16 }).cyl('#fff3b0', [0, 31, 0], 1.6, 3, { sides: 12 }).cyl('#ff5f6e', [0, 33.7, 0], 2.5, 2.4, { top: 0.05, sides: 16 }).box('#ffffff', [5.4, 2, 0], [6, 4, 5]).add(prism(), '#ff7f66', [5.4, 4, 0], [0, Math.PI / 2, 0], [6, 2.2, 7]); solid(60).stamp(b, p.x, y, p.z, 0); }
    for (const [a, b] of [[30, 366], [3190, L - 12]]) for (let s = a, i = 0; s < b; s += 17, i++) { const e = i % 2 ? 1 : -1, p = spot(s, e, 2.3); if (free(p.x, p.z, 1)) { claim(p.x, p.z, 0.6); solid(s).stamp(PALMS[i % 3], p.x, p.y + 0.2, p.z, p.h + (e > 0 ? Math.PI : 0) + Math.PI, 0.95); } }
    for (const [a, b, sides] of [[12, 372, [-1, 1]], [3182, L - 6, [-1, 1]]]) for (const e of sides) for (let s = a; s < b;) {
      const w = rnd(8.6, 11.5), d = rnd(7, 8.5), here = s + w / 2, p = spot(here, e, 7 + d / 2), k = Track.at(here).k * e; s += w * (1 + Math.max(0, k) * 17) + rnd(2.4, 7);
      if (!clear(p.x, p.z, d / 2 + 2) || !free(p.x, p.z, w * 0.56) || inside([350, 410], here) || shoreDistance(p.x, p.z) < 3) continue; claim(p.x, p.z, w * 0.56); const store = rnd() < 0.42; p.y -= 0.25; house(p, facing(p, e), w, d, store ? 4 : rnd(6, 7.4), here, store ? shop++ : null);
    }
    for (let i = 0; i < 80; i++) { const p = map(rnd(-575, -305), rnd(-85, 280)), q = nearest(p.x, p.z), back = q.dist - q.half; if (back < 22 || back > 90 || !inTown(q.s) || !free(p.x, p.z, 7.5) || shoreDistance(p.x, p.z) < 8) continue; claim(p.x, p.z, 7); p.y = land.y(p.x, p.z) - 0.3; house(p, facing(Track.at(q.s), Math.sign(q.d)), rnd(9, 11), rnd(7, 8.5), rnd(5.6, 7.4), q.s); }
    atRoad(solid, 1.5, (b, h) => { for (const e of [-1, 1]) { b.stamp(PALMS[3], e * (h + 2), -0.6, 0.6, e > 0 ? 0 : Math.PI).cyl('#ffffff', [e * (h + 1.3), 4.6, 0], 0.42, 10.4, { sides: 9 }).ball('#a9dc4e', [e * (h + 1.3), 10.1, 0], 1, 10, 7); } b.box('#0d6f80', [0, 8.6, 0.2], [h * 2 + 2.4, 3.6, 0.3]); });
    { const c = Track.at(1.5); signs.add(c.x, c.y + 8.6, c.z, c.h, c.half * 2 + 2, 3.4, 'start'); signs.add(c.x + Math.sin(c.h) * 0.4, c.y + 8.6, c.z + Math.cos(c.h) * 0.4, c.h + Math.PI, c.half * 2 + 2, 3.4, 'start'); }
    { const p = spot(20, 1, 4.4), b = new Batch().cyl('#e8485e', [0, 1.1, 0], 2, 2.2, { sides: 18 }).cyl('#1d2c44', [0, 2.4, 0], 2, 0.5, { sides: 18 }).cyl('#ffd23a', [0, 3.6, 0], 1.95, 2, { sides: 18 }).cyl('#e8485e', [0, 5, 0], 1.95, 1, { top: 0.4, sides: 18 }).cyl('#1d2c44', [0, 5.8, 0], 0.7, 0.8, { sides: 10 }); solid(20).stamp(b, p.x, p.y, p.z, 0); signs.add(p.x - Math.sin(p.h - 0.7) * 2.1, p.y + 3, p.z - Math.cos(p.h - 0.7) * 2.1, p.h - 0.7, 2.6, 2.6, 'point'); claim(p.x, p.z, 3); }
    { const p = spot(398, -1, 2.6); signs.add(p.x, p.y + 2.6, p.z, p.h, 1.7, 2.2, 'mile'); solid(398).cyl('#dfe6e8', [p.x + Math.sin(p.h) * 0.12, p.y + 1, p.z + Math.cos(p.h) * 0.12], 0.1, 4, { sides: 5 }); }
    // boathouses that the traffic comes out of and goes into
    for (const [s, name] of [[HIGHWAY.from, 'BOATS'], [HIGHWAY.to, 'BOATS']]) for (const e of [-1, 1]) { const p = spot(s, e, 9), o = new Batch(), way = s === HIGHWAY.from ? 1 : -1; o.box('#ffffff', [0, 6.6, 0], [9.6, 0.5, 20]).box(e > 0 ? '#ffb3a8' : '#9fe3cf', [-4.6, 3, 0], [0.4, 7.4, 19.6]).box(e > 0 ? '#ffb3a8' : '#9fe3cf', [4.6, 3, 0], [0.4, 7.4, 19.6]).box('#25324a', [0, 3, -way * 9.6], [9, 7.2, 0.3]).box(e > 0 ? '#ffb3a8' : '#9fe3cf', [0, 3, -way * 9.8], [9.6, 7.4, 0.2]).add(prism(), '#7fc4c2', [0, 6.8, 0], [0, 0, 0], [11, 3.2, 21]).box('#ffffff', [0, 6.2, way * 9.9], [9.8, 1.6, 0.3]); for (const x of [-4.7, 4.7]) o.box('#ffffff', [x, 3, way * 9.9], [0.6, 6.6, 0.4]); solid(s).stamp(o, p.x, p.y - 0.2, p.z, p.h); claim(p.x, p.z, 11); signs.add(p.x + Math.sin(p.h) * way * 10.2, p.y + 8, p.z + Math.cos(p.h) * way * 10.2, p.h + (way > 0 ? Math.PI : 0), 5.6, 1.4, e > 0 ? 'shop1' : 'shop4'); }

    /* Signs at the forks, and round the outside of bends */
    const board = (s, d, name, w, turn = 0) => { const p = Track.point(s, d); signs.add(p.x, p.y + 7.4, p.z, p.h + turn, w, w / 4, name); const o = new Batch(); for (const x of [-w * 0.36, w * 0.36]) o.cyl('#ffffff', [x, 3, 0.25], 0.2, 9, { sides: 6 }); solid(s).stamp(o, p.x, p.y, p.z, p.h + turn); claim(p.x, p.z, 3); };
    { const over = (s, name, w) => { const c = Track.at(s); atRoad(solid, s, (b, h) => { for (const e of [-1, 1]) b.cyl('#f3f6f6', [e * (h + 1), 4.8, 0], 0.32, 11.6, { sides: 8 }); for (const y of [8.4, 10]) b.box('#f3f6f6', [0, y, 0.3], [h * 2 + 2.2, 0.3, 0.3]); }); signs.add(c.x, c.y + 9.2, c.z, c.h, w, w === 11 ? 3.7 : w / 4, name); }; over(424, 'fork0', 17); over(2486, 'fork1', 15); over(1222, 'beach', 11); }
    for (let s = 60; s < L - 40; s += 10) { const { k, half } = Track.at(s), t = kindAt(s); if (Math.abs(k) < 1 / 92 || t === 'deep' || t === 'beach' || overSea(s)) continue; const e = -Math.sign(k), p = Track.point(s, e * (half + 1.9)), turn = Math.sign(k) * 0.35; if (e > 0 && runAt(s) || !free(p.x, p.z, 1)) continue; signs.add(p.x, p.y + 1.9, p.z, p.h + turn, 2, 2, k > 0 ? 'bendLeft' : 'bendRight'); solid(s).cyl('#ffffff', [p.x + Math.sin(p.h) * 0.15, p.y + 0.6, p.z + Math.cos(p.h) * 0.15], 0.12, 2.6, { sides: 5 }); claim(p.x, p.z, 1); }

    /* The beach: solid palms, sea oats on the dunes, huts, umbrellas and a bar behind it, buoys in the water */
    for (const q of keys.palms) { const y = q.y; solid(q.s).stamp(PALMS[Math.floor(bumps(q.s, 1) * 4)], q.x, y - 0.2, q.z, rnd(0, 6), 1.1).cyl('#ffffff', [q.x, y + 0.3, q.z], 0.75, 0.6, { sides: 9 }); claim(q.x, q.z, 1.5); }
    for (const [ks, kd, r] of field.knolls) for (let i = 0; i < 13; i++) { const a = rnd(0, TAU), q = r * 0.75 * Math.sqrt(rnd()), s = ks + Math.cos(a) * q, d = kd + Math.sin(a) * q; if (field.trailEdge(s, d) < 1.2) continue; const p = Track.point(s, d); small[of(s)].stamp(oats, p.x, p.y, p.z, rnd(0, 6), rnd(0.9, 1.5)); }
    for (const m of field.ramps) { const a = Track.point(m.s, m.d), b = Track.point(m.s + m.long, m.d), o = rocky(m.s); extrude(rocky, m.s, m.s + m.long - 0.05, 3.4, (s, c) => { const y = c.y + Track.rise(s, m.d), base = c.y - 0.3; return [[m.d + m.wide, base, '#c98f5a'], [m.d + m.wide, y + 0.06, '#e8b67c'], [m.d - m.wide, y + 0.06, '#c98f5a'], [m.d - m.wide, base, null]]; }); atRoad(shine, m.s + m.long - 0.2, q => { for (let i = 0; i < 8; i++) q.box(i % 2 ? '#ffffff' : '#ff5f7e', [m.d + lerp(-m.wide, m.wide, (i + 0.5) / 8), m.high - 0.35, 0.1], [m.wide / 4, 0.9, 0.12]); }); }
    const back = (s, out) => spot(s, -1, out), umbrella = c => { const b = new Batch().cyl('#ffffff', [0, 1.4, 0], 0.07, 3, { sides: 5 }); for (let i = 0; i < 8; i++) b.add(shape('keyshade' + i, () => new T.CylinderGeometry(0.05, 1.9, 0.9, 1, 1, true, i * TAU / 8, TAU / 8)), i % 2 ? '#ffffff' : c, [0, 2.9, 0]); return b.box(pick(FUN), [1.5, 0.1, 0.4], [1.1, 0.12, 2.3], [0, 0.3, 0]); }, shades = FUN.slice(0, 5).map(umbrella);
    for (let i = 0; i < 46; i++) { const s = rnd(1262, 1650), p = back(s, rnd(2.4, 15)), q = nearest(p.x, p.z); if (q.dist < q.half + 2.2 || !free(p.x, p.z, 2.2) || land.y(p.x, p.z) < 0.8) continue; claim(p.x, p.z, 2.2); solid(s).stamp(pick(shades), p.x, land.y(p.x, p.z), p.z, rnd(0, 6)); }
    for (const [s, c, r] of [[1290, '#ffd23a', '#ff5f7e'], [1410, '#9fe3cf', '#ffd23a'], [1535, '#ffb3a8', '#39c5c0'], [1632, '#c9b8f5', '#ff9340']]) { const p = back(s, 7), b = new Batch(); for (const x of [-1.7, 1.7]) for (const z of [-1.7, 1.7]) b.cyl('#ffffff', [x, 1.2, z], 0.16, 3.4, { sides: 5 }); b.box('#ffffff', [0, 2.7, 0.6], [5, 0.25, 5.8]).box(c, [0, 4.2, 0], [3.7, 2.9, 3.5]).box('#5fb8d8', [0, 4.6, 1.8], [2.7, 1.2, 0.1]).add(hip(), r, [0, 5.6, 0.3], [0, 0, 0], [5.4, 1.8, 5.8]).box('#ffffff', [0, 1.2, 4.2], [1.4, 0.16, 4], [0.75, 0, 0]); if (free(p.x, p.z, 3.4)) { claim(p.x, p.z, 3.4); solid(s).stamp(b, p.x, land.y(p.x, p.z), p.z, facing(p, -1)); } }
    { const p = back(1470, 13), b = new Batch(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; b.cyl('#b98253', [Math.cos(a) * 4.4, 1.8, Math.sin(a) * 4.4], 0.18, 4, { sides: 5 }); } b.cyl('#c98f5a', [0, 0.9, 0], 3.3, 1.7, { sides: 14 }).cyl('#ffd98a', [0, 1.85, 0], 3.7, 0.24, { sides: 14 }).cyl('#d9b56a', [0, 5.4, 0], 6.2, 3.4, { top: 0.12, sides: 14 }).cyl('#c9a052', [0, 4.1, 0], 6.4, 0.8, { top: 0.93, sides: 14 }); for (let i = 0; i < 7; i++) { const a = i * 0.9; b.cyl(FUN[i % 5], [Math.cos(a) * 4.6, 0.7, Math.sin(a) * 4.6], 0.45, 1.4, { sides: 7 }); } solid(1470).stamp(b, p.x, land.y(p.x, p.z), p.z, 0); signs.add(p.x + Math.sin(p.h + Math.PI / 2) * 6, p.y + 3.7, p.z + Math.cos(p.h + Math.PI / 2) * 6, p.h - Math.PI / 2, 6, 1.5, 'shop7'); claim(p.x, p.z, 7); }
    for (let s = 1262; s < 1640; s += 11) { const p = spot(s, 1, 1.1); solid(s).ball(Math.round(s / 11) % 2 ? '#ff7a3a' : '#ffffff', [p.x, 0.5, p.z], 0.6, 8, 6); } for (let s = 1250; s < 1660; s += 7) { const p = spot(s, -1, 0.7); solid(s).cyl('#d9a873', [p.x, land.y(p.x, p.z) + 0.7, p.z], 0.13, 1.7, { sides: 5 }); }

    /* The mangrove key: thickets on arching roots, a pond with flamingos, a watchtower */
    for (let i = 0; i < 230; i++) { const s = rnd(2404, 3014), p = spot(s, pick([1, -1]), 2.8 + 42 * rnd() ** 1.5), y = land.y(p.x, p.z); if (!clear(p.x, p.z, 2.6) || !free(p.x, p.z, 2.5) || y < -0.9 || y > 6 || Math.hypot(p.x - POND.x, p.z - POND.z) < POND.r - 5) continue; claim(p.x, p.z, 2.4); (nearest(p.x, p.z).dist < 34 ? near : small)[of(s)].stamp(mangrove, p.x, Math.max(-0.5, y) - 0.2, p.z, rnd(0, 6), rnd(0.8, 1.25)); }
    { const pink = new Batch(); for (const e of [-0.14, 0.14]) pink.cyl('#ff7f9f', [e, 0.8, 0], 0.05, 1.7, { sides: 4 }); pink.ball('#ff9fb8', [0, 1.95, -0.1], [0.42, 0.42, 0.75], 8, 6).ball('#ff7f9f', [0, 2, -0.7], [0.25, 0.22, 0.4], 6, 4).cyl('#ff9fb8', [0, 2.6, 0.55], 0.1, 1.3, { sides: 5, r: [0.25, 0, 0] }).cyl('#ff9fb8', [0, 3.3, 0.55], 0.09, 0.6, { sides: 5, r: [-0.7, 0, 0] }).ball('#ffb3c6', [0, 3.45, 0.35 + 0.35], [0.17, 0.17, 0.24], 7, 5).cyl('#25324a', [0, 3.3, 1], 0.08, 0.4, { top: 0.3, sides: 5, r: [2.3, 0, 0] }); for (let i = 0; i < 17; i++) { const a = rnd(0, TAU), r = POND.r * rnd(0.3, 0.86), x = POND.x + Math.cos(a) * r, z = POND.z + Math.sin(a) * r; if (!clear(x, z, 1) || !free(x, z, 0.9)) continue; claim(x, z, 1); solid(2650).stamp(pink, x, -0.5, z, rnd(0, 6), rnd(0.95, 1.3)); } }
    { const p = spot(2612, -1, 15), y = land.y(p.x, p.z), b = new Batch(); for (const x of [-2, 2]) for (const z of [-2, 2]) b.cyl('#b98253', [x, 5, z], 0.24, 11, { sides: 6 }); b.box('#d9a873', [0, 9.8, 0], [6, 0.4, 6]).box('#ffffff', [0, 11, 2.9], [6, 0.16, 0.16]).box('#ffffff', [0, 11, -2.9], [6, 0.16, 0.16]).add(hip(), '#ff7f66', [0, 13, 0], [0, 0, 0], [7.4, 2.6, 7.4]); for (const x of [-2.6, 2.6]) for (const z of [-2.6, 2.6]) b.cyl('#ffffff', [x, 11.4, z], 0.12, 3.4, { sides: 5 }); solid(2612).stamp(b, p.x, y, p.z, p.h); claim(p.x, p.z, 4); }

    /* Palms, bushes and flowers everywhere else, and palms on the islets */
    for (let i = 0; i < 900; i++) { const s = rnd(0, L), k = kindAt(s), town = inTown(s); if (overSea(s) || k === 'deep' && !inside([1690, 1716], s)) continue; const shell = inside([2404, 3016], s), p = spot(s, pick([1, -1]), 1.6 + 40 * rnd() ** 1.7), y = land.y(p.x, p.z), tall = rnd() < (shell ? 0.16 : 0.42), r = tall ? 1.1 : 1.2; if (!clear(p.x, p.z, r) || !free(p.x, p.z, r + (tall ? 0.4 : 0)) || y < 1 || Math.hypot(p.x - POND.x, p.z - POND.z) < POND.r) continue; const q = nearest(p.x, p.z); if (inside(zones.beach, q.s) && (q.d > 0 || !tall && y < 2)) continue; claim(p.x, p.z, r); (q.dist < q.half + 26 ? near : small)[of(q.s)].stamp(tall ? pick(PALMS) : rnd() < 0.5 ? pick(flowers) : bush, p.x, y - 0.15, p.z, rnd(0, 6), rnd(0.85, 1.25)); }
    for (const o of ISLETS) for (let i = 0; i < o.r / 3.4; i++) { const a = rnd(0, TAU), r = o.r * 0.55 * Math.sqrt(rnd()), x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r, y = land.y(x, z); if (y < 0.7 || !clear(x, z, 2) || !free(x, z, 1.4)) continue; claim(x, z, 1.4); small[of(nearest(x, z).s)].stamp(i % 3 ? pick(PALMS) : bush, x, y - 0.2, z, rnd(0, 6), rnd(0.9, 1.3)); }
    // palms on the hills over the tunnel, and rocks at their feet
    for (let i = 0; i < 90; i++) { const [a, b] = pick(LINED), s = rnd(a - 8, b + 4), p = Track.point(s, rnd(-48, 48)), y = land.y(p.x, p.z), q = nearest(p.x, p.z); if (y < 6 || !free(p.x, p.z, 2.4) || !lined(q.s) && !clear(p.x, p.z, 3) || y < Track.at(q.s).y + VAULT + 1.4 && q.dist < 17) continue; claim(p.x, p.z, 2); small[of(s)].stamp(i % 3 ? pick(PALMS) : pick(flowers), p.x, y - 0.25, p.z, rnd(0, 6), rnd(0.9, 1.3)); }

    const minor = [], stony = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide, emissive: '#5a5348', emissiveIntensity: 0.5 }), light = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
    for (const [list, skin, casts, reach] of [[near, Kit.toon, true, 560], [small, Kit.toon, false, 480], [stone, stony, false, 640], [glow, light, false, 420]]) for (const b of list) if (b.size) { const m = b.mesh(skin, casts); m.receiveShadow = skin === stony; m.geometry.computeBoundingSphere(); group.add(trim(m)); minor.push([m, reach]); }
    group.add(signs.mesh()); return minor;
  }

  /* ---------- across the water ---------- */
  function addCity(group) {
    const b = new Batch(), haze = new T.Color('#a9ddf0'), c = new T.Color(), mix = (v, k) => c.set(v).lerp(haze, k).getStyle();
    const quarter = (x0, y0, x1, y1, n, tall, k) => {
      for (let i = 0; i < n; i++) {
        const u = (i + rnd(0.1, 0.9)) / n, p = map(lerp(x0, x1, u) + rnd(-20, 20), lerp(y0, y1, u) + rnd(-10, 60)), mid = Math.exp(-(((u - 0.5) * 3) ** 2)), h = (0.3 + 0.7 * mid) * tall * rnd(0.45, 1), w = rnd(15, 27), ry = rnd(-0.3, 0.3), wall = mix(pick(['#ffffff', '#ffffff', '#ffdcc0', '#ffb9c6', '#d8f4ff', '#a9f0dd', '#ffe9a8']), k), glass = mix(pick(['#3fa8e8', '#38c0dc', '#5f9ce8']), k), o = new Batch(), kind = rnd();
        if (kind < 0.25) { o.cyl(wall, [0, h / 2, 0], w * 0.52, h, { sides: 14 }); for (let y = 7; y < h - 4; y += 9) o.cyl(glass, [0, y, 0], w * 0.535, 4.4, { sides: 14, open: true }); }
        else { o.box(wall, [0, h / 2, 0], [w, h, w * 0.8]); for (let y = 7; y < h - 4; y += 9) o.box(glass, [0, y, 0], [w * 1.02, 4.4, w * 0.82]); if (kind < 0.6) o.box(wall, [0, h + 5, 0], [w * 0.62, 10, w * 0.5]).cyl(wall, [0, h + 17, 0], 0.9, 16, { top: 0.2, sides: 5 }); else if (kind < 0.8) o.box(mix('#ff8f9f', k), [0, h + 2, 0], [w * 1.05, 3, w * 0.86]); else o.box(wall, [w * 0.62, h * 0.36, 0], [w * 0.7, h * 0.72, w * 0.7]); }
        b.stamp(o, p.x, 0, p.z, ry);
      }
      for (let i = 0; i <= 26; i++) { const p = map(lerp(x0, x1, i / 26) * 1.02, lerp(y0, y1, i / 26) - 26); b.ball(mix(i % 2 ? '#5fb86a' : '#7fca78', k * 0.8), [p.x, 0, p.z], [26, rnd(4, 8), 13], 8, 4).ball(mix('#fff0c6', k * 0.7), [p.x, -1.5, p.z + 0], [32, 3, 22], 8, 4); }
    };
    quarter(-560, 690, 330, 660, 46, 175, 0.3); quarter(820, 480, 880, -60, 24, 120, 0.42);
    const m = b.mesh(new T.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: '#8fb8d8', emissiveIntensity: 0.34 })); group.add(m); m.renderOrder = 1;
  }
  function addClouds(group) {
    const b = new Batch(); for (let i = 0; i < 17; i++) { const a = i * TAU / 17 + rnd(-0.1, 0.1), r = rnd(820, 1050), y = rnd(95, 175), k = rnd(1.4, 2.6), cx = Math.cos(a + 1.57), sz = Math.sin(a + 1.57); for (const [u, v, q] of [[0, 0, 15], [18, -3, 12], [-18, -3, 12], [5, 13, 12], [-9, 9, 11], [34, -6, 8], [-34, -6, 8], [10, 24, 8]]) b.ball('#ffffff', [Math.cos(a) * r + u * cx * k, y + v * k, Math.sin(a) * r + u * sz * k], [q * k, q * k * 0.8, q * k], 9, 6); }
    const m = new T.Mesh(b.geometry(), new T.MeshLambertMaterial({ color: '#ffffff', emissive: '#9cc4ea', emissiveIntensity: 0.75, fog: false })); group.add(m); return time => { m.rotation.y = time * 0.0015; };
  }

  /* ---------- things that move ---------- */
  function addMovers(group, land) {
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), v = new T.Vector3(), one = new T.Vector3(1, 1, 1), size = new T.Vector3(), none = new T.Matrix4().makeScale(0, 0, 0), moving = [], put = {};
    const many = (b, n, reach, paint, skin = Kit.toon) => { const o = new T.InstancedMesh(b.geometry(), skin, n); if (paint) for (let i = 0; i < n; i++) o.setColorAt(i, new T.Color(paint(i))); moving.push([o, reach]); o.raycast = () => {}; group.add(o); return o; }, pose = (x, y, z, rx, ry, rz, k = 1) => m.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), size.setScalar(k));
    // sailboats out on the lagoon and the ocean: [x, y, heading, size]
    const BOATS = [[-210, 120, 0.4, 1], [-90, 10, 1.9, 1.2], [60, 150, 2.7, 0.9], [150, 20, 0.2, 1.3], [290, 130, 1.2, 1], [220, -110, 2.2, 1.1], [-150, -30, 3, 0.9], [-330, -20, 0.8, 1], [40, -130, 1.5, 1.2], [370, 30, 2.4, 0.9], [-120, 340, 0.3, 1.2], [90, 330, 2.9, 1], [260, 400, 0.6, 1.4], [-290, 370, 1.1, 1], [430, 380, 2, 1.1], [660, 160, 1.7, 1.3], [690, 40, 0.5, 1], [650, -160, 2.6, 1.2], [240, -400, 0.2, 1.2], [20, -400, 2.9, 1], [-640, -60, 1.6, 1.2], [-660, 150, 1.2, 1], [-640, -230, 0.3, 1], [-20, 450, 0.1, 1.5]].map(([x, y, h, k]) => ({ ...map(x, y), h, k }));
    const hulls = many(hull, BOATS.length + 1, 14), cloth = many(sails, BOATS.length + 1, 14, i => ['#ffffff', '#ff7f8f', '#ffffff', '#ffd23a', '#ffffff', '#5fd6d0', '#ffffff', '#ff9f5a'][i % 8]); for (const o of [hulls, cloth]) { moving.pop(); o.frustumCulled = false; }
    // a boat with a parasail, jet skis
    const tow = new Batch().ball('#ffffff', [0, 0.6, 0], [1.6, 1.1, 4.4], 10, 6).box('#ff7a3a', [0, 1.4, 0], [2.4, 0.3, 6]).box('#5fb8d8', [0, 2.1, 0.8], [1.8, 1, 0.2]).cyl('#ffffff', [0, 13, -17], 0.05, 40, { sides: 3, r: [-0.98, 0, 0] }); for (let i = 0; i < 10; i++) tow.add(shape('keychute' + i, () => new T.SphereGeometry(1, 1, 5, i * TAU / 10, TAU / 10, 0, 1.25)), FUN[i % 5], [0, 26, -35], [-0.5, 0, 0], [8, 7, 8]).add(shape('keychuteb' + i, () => { const g = new T.SphereGeometry(1, 1, 5, i * TAU / 10, TAU / 10, 0, 1.25), k = [...g.index.array].reverse(); g.setIndex(k); return g; }), FUN[i % 5], [0, 26, -35], [-0.5, 0, 0], [7.9, 6.9, 7.9]); tow.ball('#ff9f5a', [0, 23.5, -34], [0.5, 0.9, 0.5], 6, 5); const para = tow.mesh(Kit.toon); para.raycast = () => {}; group.add(para);
    const skis = many(new Batch().ball('#ffffff', [0, 0.5, 0], [0.8, 0.6, 1.9], 8, 5).ball('#ff5f7e', [0, 0.9, 0.3], [0.6, 0.5, 1.2], 7, 4).ball('#2b4a6b', [0, 1.9, -0.3], [0.4, 0.7, 0.35], 6, 5).ball('#ffd9b8', [0, 2.8, -0.2], 0.34, 6, 5).ball('#ffffff', [0, 0.1, -3.4], [1.1, 0.5, 2.6], 7, 4), 4, 5);
    // dolphins by the old bridge; the last one is there for whoever has fallen in
    const fin = new Batch().ball('#5f93b8', [0, 0, 0], [0.65, 0.72, 2.3], 10, 7).ball('#dff0f8', [0, -0.25, 0.2], [0.52, 0.55, 1.8], 8, 5).ball('#5f93b8', [0, 0, 2.3], [0.22, 0.2, 0.6], 6, 4).box('#4f82a8', [0, 0.85, -0.2], [0.12, 0.8, 0.7], [-0.5, 0, 0]).box('#4f82a8', [0, 0, -2.4], [1.7, 0.12, 0.6]), PODS = [600, 640, 780, 806, 990], dolphins = many(fin, PODS.length * 2 + 1, 4), foam = many(new Batch().ball('#ffffff', [0, 0, 0], [1, 0.35, 1], 7, 4), PODS.length * 2 + 8, 3, null, new T.MeshBasicMaterial({ color: '#f2ffff', transparent: true, opacity: 0.8 }));
    const wing = new Batch().ball('#b08a68', [0, 0, 0], [0.5, 0.45, 1.2], 8, 5).ball('#fff4dc', [0, 0.3, 1.2], [0.3, 0.35, 0.5], 6, 5).box('#ffb03c', [0, 0.15, 2.1], [0.2, 0.22, 1.5]).ball('#b08a68', [1.7, 0.15, 0], [1.8, 0.08, 0.6], 7, 3).ball('#b08a68', [-1.7, 0.15, 0], [1.8, 0.08, 0.6], 7, 3).ball('#5a4636', [3, 0.2, -0.1], [0.8, 0.07, 0.45], 6, 3).ball('#5a4636', [-3, 0.2, -0.1], [0.8, 0.07, 0.45], 6, 3), pelicans = many(wing, 12, 5);
    // under water: shoals round the glass, turtles, rays, and a whale shark that swims over it
    const FISH = 150, fish = many(new Batch().ball('#ffffff', [0, 0, 0], [0.16, 0.42, 0.62], 7, 5).add(shape('keytail', () => new T.ConeGeometry(0.5, 0.6, 4)), '#ffffff', [0, 0, -0.75], [Math.PI / 2, 0, 0], [0.25, 1, 0.9]).ball('#1d2c44', [0.13, 0.1, 0.38], 0.07, 4, 3).ball('#1d2c44', [-0.13, 0.1, 0.38], 0.07, 4, 3), FISH, 1, i => ['#ffd23a', '#ff8f3a', '#4fc3ff', '#ff6f9f', '#b6f06a'][Math.floor(i / 30)]), SHOALS = [[1850, -17, 5], [1935, 18, 6], [2040, -18, 5], [2150, 17, 7], [2240, -17, 5]];
    const shell = new Batch().ball('#5f8a4a', [0, 0.1, 0], [1.3, 0.6, 1.6], 10, 6).ball('#e9e0a8', [0, -0.15, 0], [1.15, 0.45, 1.45], 8, 5).ball('#a8b868', [0, 0.1, 1.9], [0.36, 0.34, 0.5], 7, 5); for (const x of [-1, 1]) shell.ball('#a8b868', [x * 1.8, 0, 0.8], [1.1, 0.12, 0.45], 7, 4).ball('#a8b868', [x * 1.1, 0, -1.4], [0.6, 0.1, 0.35], 6, 4); const turtles = many(shell, 5, 3), rays = many(new Batch().ball('#3a5a82', [0, 0, 0], [3.4, 0.35, 1.7], 10, 5).ball('#e4f0f6', [0, -0.12, 0], [3, 0.3, 1.5], 9, 5).cyl('#3a5a82', [0, 0, -3], 0.08, 3.6, { sides: 4, r: [Math.PI / 2, 0, 0] }), 3, 5);
    const whale = new Batch().ball('#4a7ba0', [0, 0, 0], [3, 2.5, 9.5], 16, 10).ball('#dcebf2', [0, -0.9, 0.6], [2.5, 1.9, 8], 12, 7).box('#3f6d92', [0, 3.2, -2.4], [0.4, 2.8, 2.4], [-0.6, 0, 0]).box('#3f6d92', [0, 1, -10.4], [0.4, 5.6, 2.2], [-0.4, 0, 0]).box('#3f6d92', [4, -1, 3], [4.6, 0.35, 2], [0, 0.5, -0.3]).box('#3f6d92', [-4, -1, 3], [4.6, 0.35, 2], [0, -0.5, 0.3]); for (let i = 0; i < 46; i++) { const z = 7 - (i % 12) * 1.25, a = (Math.floor(i / 12) - 1.5) * 0.55 + (i % 2) * 0.2, k = Math.sqrt(Math.max(0, 1 - (z / 9.5) ** 2)); whale.ball('#eaf6fb', [Math.sin(a) * 3 * k, Math.cos(a) * 2.5 * k, z], 0.2, 5, 3); } const giant = whale.mesh(Kit.toon); giant.rotation.order = 'YXZ'; giant.raycast = () => {}; group.add(giant);
    const bubbles = many(new Batch().ball('#dffaff', [0, 0, 0], 1, 6, 4), 40, 1, null, new T.MeshBasicMaterial({ color: '#dffaff', transparent: true, opacity: 0.6 }));
    // crabs on the course
    const herd = addCrabs(many, pose), afloat = [];
    return (t, race, lag, focus) => {
      const now = race ? Math.max(0, race.time + lag / 60) : t, wet = below.value > 0 || focus && inside([1690, 2410], focus.s ?? 0), f = focus || pts[0];
      BOATS.forEach((b, i) => { const a = t * 0.02 + i, x = b.x + Math.cos(a) * 14, z = b.z + Math.sin(a) * 14; pose(x, 0.1 + 0.18 * Math.sin(t * 1.1 + i), z, 0.03 * Math.sin(t * 0.9 + i), b.h, 0.06 * Math.sin(t * 0.8 + i * 2), b.k); hulls.setMatrixAt(i, m); cloth.setMatrixAt(i, m); });
      { const u = (now * 0.045) % 1, p = Track.point((OPEN.lip + OPEN.far) / 2, lerp(130, -110, u)); pose(p.x, 0.1, p.z, 0, p.h, 0.04 * Math.sin(t), 0.74); hulls.setMatrixAt(BOATS.length, m); cloth.setMatrixAt(BOATS.length, m); }      // through the open drawbridge
      hulls.instanceMatrix.needsUpdate = cloth.instanceMatrix.needsUpdate = true;
      { const a = t * 0.05, o = map(110, -30); para.position.set(o.x + Math.cos(a) * 95, 0.2, o.z + Math.sin(a) * 48); para.rotation.y = Math.atan2(-Math.sin(a) * 95, Math.cos(a) * 48); afloat[4] = { x: para.position.x, y: 0, z: para.position.z, vx: -Math.sin(a) * 4.75, vz: Math.cos(a) * 2.4, revs: 0.3 }; }
      if (race) race.afloat = afloat;                             // for traffic-sound.js
      for (let i = 0; i < 4; i++) { const a = t * (0.32 + i * 0.04) + i * 1.6, spin = 0.32 + i * 0.04, o = [map(-40, 150), map(-40, 150), map(640, 20), map(640, 20)][i], rx = 34 + i * 7, rz = i > 1 ? 80 : 26, wide = rx * (i > 1 ? 0.4 : 1); afloat[i] = { x: o.x + Math.cos(a) * wide, y: 0, z: o.z + Math.sin(a) * rz, vx: -Math.sin(a) * wide * spin, vz: Math.cos(a) * rz * spin, revs: 0.6 + 0.2 * Math.sin(t * 1.3 + i * 2) }; skis.setMatrixAt(i, pose(o.x + Math.cos(a) * rx * (i > 1 ? 0.4 : 1), 0.1 + 0.25 * Math.abs(Math.sin(t * 4 + i)), o.z + Math.sin(a) * rz, -0.12, Math.atan2(-Math.sin(a) * rx * (i > 1 ? 0.4 : 1), Math.cos(a) * rz), 0.2, 1.3)); }
      let k = 0; PODS.forEach((s, i) => { for (const n of [0, 1]) { const u = ((t * 0.3 + i * 0.37 + n * 0.12) % 1) / 0.42, p = Track.point(s + n * 5 + (u - 0.5) * 11, 54 + i % 2 * 6 + n * 4), on = u < 1; dolphins.setMatrixAt(k, on ? pose(p.x, -1.6 + 18 * u * (1 - u), p.z, -1.15 + 2.3 * u, p.h, 0, 1.25) : none); foam.setMatrixAt(k, u < 1.5 && (u < 0.25 || u > 0.8) ? m.makeScale(1.6 + u, 1, 1.6 + u).setPosition(p.x, 0.1, p.z) : none); k++; } });
      { const w = race?.splash, u = w ? (now - w.time) / 1.05 : 2; dolphins.setMatrixAt(k, u >= 0 && u < 1 ? pose(w.x, -2 + 34 * u * (1 - u), w.z, -1.3 + 2.6 * u, Track.at(700).h, 0, 1.7) : none); for (let i = 0; i < 8; i++) { const a = i * 0.8, r = 1 + 5 * u; foam.setMatrixAt(k + i, u >= 0 && u < 1 ? m.makeScale(1.4 * (1 - u) + 0.1, 3 * (1 - u) + 0.1, 1.4 * (1 - u) + 0.1).setPosition(w.x + Math.cos(a) * r, 0.2 + 9 * u * (1 - u), w.z + Math.sin(a) * r) : none); } }
      for (let i = 0; i < 12; i++) { const flock = Math.floor(i / 6), n = i % 6, s = Track.mod((flock ? 1700 : 430) - (n % 2 ? 1 : 0) + t * (flock ? -7 : 9), 900) + (flock ? 1000 : 300), p = Track.point(Math.min(L - 1, s - Math.ceil(n / 2) * 4.5), (flock ? 62 : -34) + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 4), flap = Math.sin(t * 5 - n * 0.7) * smooth(0, 0.6, Math.sin(t * 0.7 + flock)); pelicans.setMatrixAt(i, pose(p.x, 13 + flock * 5 + Math.sin(t * 0.6 + i) + 0.5 * flap, p.z, 0, p.h + (flock ? Math.PI : 0), 0.25 * flap, 1.15)); }
      fish.visible = turtles.visible = rays.visible = giant.visible = bubbles.visible = !!wet;
      if (wet) {
        for (let i = 0; i < FISH; i++) { const n = Math.floor(i / 30), [s, d, r] = SHOALS[n], j = i % 30, a = t * (0.35 + 0.05 * n) + j * 0.21, w = r * (0.7 + 0.5 * bumps(j, n)), c = Track.point(s, d), x = c.x + Math.cos(a) * w * 1.5 + Math.sin(c.h) * Math.sin(t * 0.13 + n) * 16, z = c.z + Math.sin(a) * w + Math.cos(c.h) * Math.sin(t * 0.13 + n) * 16; fish.setMatrixAt(i, pose(x, c.y + 4.4 + 2.6 * Math.sin(j * 1.7 + t * 0.4), z, 0, Math.atan2(-Math.sin(a) * 1.5, Math.cos(a)), 0.2 * Math.sin(t * 9 + j), 1 + 0.5 * bumps(j, 3))); }
        for (let i = 0; i < 5; i++) { const s = GLASS[0] + 30 + Track.mod(i * 97 + t * 3.4, GLASS[1] - GLASS[0] - 60), p = Track.point(s, (i % 2 ? 1 : -1) * (17 + 3 * Math.sin(t * 0.2 + i))); turtles.setMatrixAt(i, pose(p.x, p.y + 5 + 2.4 * Math.sin(t * 0.35 + i * 2), p.z, 0.12 * Math.sin(t * 0.7 + i), p.h, 0.22 * Math.sin(t * 1.6 + i), 1.2)); }
        for (let i = 0; i < 3; i++) { const s = GLASS[0] + 40 + Track.mod(i * 170 - t * 5, GLASS[1] - GLASS[0] - 80), p = Track.point(s, 14 * Math.sin(t * 0.17 + i * 2)); rays.setMatrixAt(i, pose(p.x, Math.min(-2.2, p.y + 11.6 + Math.sin(t * 0.5 + i)), p.z, 0, p.h + Math.PI, 0.3 * Math.sin(t * 1.3 + i), 1.1)); }
        { const s = GLASS[0] + 50 + Track.mod(t * 6.5 + 170, GLASS[1] - GLASS[0] - 100), p = Track.point(s, 25 + 3 * Math.sin(t * 0.2)); giant.position.set(p.x, p.y + 6 + Math.sin(t * 0.4), p.z); giant.rotation.set(0.05 * Math.sin(t * 0.5), p.h + 0.08 * Math.sin(t * 1.1), 0.05 * Math.sin(t * 0.6)); }
        for (let i = 0; i < 40; i++) { const u = (t * 0.22 + bumps(i, 9)) % 1, c = Track.point(1830 + (i % 8) * 60, (i % 2 ? 1 : -1) * (16 + 3 * bumps(i, 2))); bubbles.setMatrixAt(i, pose(c.x + 0.5 * Math.sin(t * 3 + i), lerp(c.y - 1, -1, u), c.z + bumps(i, 4) * 3, 0, 0, 0, 0.12 + 0.22 * bumps(i, 5))); }
      }
      herd(race, now, f);
      for (const [o, reach] of moving) { if (o.visible === false && !wet && (o === fish || o === turtles || o === rays || o === bubbles)) continue; o.instanceMatrix.needsUpdate = true; fit(o, reach); }
    };
  }
  /* The crabs. Each is a shell with its eyes, two sets of legs that step in turn, and two claws with a finger that snaps. They keep facing
     the race as they walk sideways, and at size 1 they fill the 3 by 2.2 m that keys-track.js says can be hit */
  function addCrabs(many, pose) {
    const RED = '#f4503a', DARK = '#d93a2c', PALE = '#ffd9b0', INK = '#241a2c', shell = new Batch().ball(RED, [0, 0.86, -0.2], [0.98, 0.5, 0.7], 14, 8).ball(PALE, [0, 0.68, -0.14], [0.86, 0.36, 0.68], 12, 6).box(INK, [0, 0.72, 0.53], [0.36, 0.07, 0.06]);
    for (const [x, z, k] of [[0, -0.35, 0.24], [0.42, -0.1, 0.15], [-0.42, -0.1, 0.15], [0.45, -0.5, 0.12], [-0.45, -0.5, 0.12]]) shell.ball('#ff8a5c', [x, 0.86 + 0.5 * Math.sqrt(1 - (x / 0.98) ** 2 - ((z + 0.2) / 0.7) ** 2) - 0.02, z], [k, 0.06, k], 7, 4);
    for (const e of [-1, 1]) { shell.cyl(RED, [e * 0.3, 1.36, 0.26], 0.08, 0.5, { sides: 6 }).ball('#ffffff', [e * 0.3, 1.68, 0.28], 0.25, 10, 7).ball(INK, [e * 0.28, 1.68, 0.47], [0.12, 0.16, 0.08], 8, 6).ball('#ffffff', [e * 0.28 + 0.04, 1.75, 0.54], 0.045, 5, 4).ball(DARK, [e * 0.31, 1.83, 0.27], [0.27, 0.12, 0.27], 8, 4, [0, 0, e * 0.25]).ball('#ff9c86', [e * 0.52, 0.82, 0.37], [0.13, 0.08, 0.06], 6, 4); }
    const bone = (b, c, x0, y0, x1, y1, z, k, top) => b.cyl(c, [(x0 + x1) / 2, (y0 + y1) / 2, z], k, Math.hypot(x1 - x0, y1 - y0), { top, sides: 5, r: [0, 0, Math.atan2(x0 - x1, y1 - y0)] });
    const legs = [new Batch(), new Batch()]; for (const e of [-1, 1]) [0.12, -0.3, -0.7].forEach((z, i) => { const b = legs[(i + (e > 0 ? 1 : 0)) % 2]; bone(b, DARK, e * 0.7, 0.72, e * 1.2, 0.98, z, 0.12, 0.9); bone(b, RED, e * 1.17, 1, e * 1.48, 0.02, z, 0.11, 0.3); });
    // a claw points along +z from the shoulder, the finger from its joint on the claw
    const claw = new Batch().ball(DARK, [0, 0, 0.12], [0.13, 0.13, 0.26], 7, 5).ball(RED, [0, 0.02, 0.5], [0.33, 0.27, 0.36], 10, 7).ball(RED, [0, -0.1, 0.86], [0.17, 0.12, 0.34], 8, 5).ball(PALE, [0, -0.1, 1.14], [0.08, 0.07, 0.1], 6, 4), finger = new Batch().ball('#ff6a4e', [0, 0.05, 0.24], [0.18, 0.13, 0.34], 8, 5).ball(PALE, [0, 0.02, 0.54], [0.08, 0.07, 0.1], 6, 4);
    const N = 11, bodies = many(shell, N, 3), steps = legs.map(b => many(b, N, 3)), claws = many(claw, 2 * N, 3), fingers = many(finger, 2 * N, 3), all = [bodies, ...steps, claws, fingers], whole = new T.Matrix4(), part = new T.Matrix4(), JOINT = new T.Matrix4(); bodies.castShadow = claws.castShadow = true;
    const set = (mesh, i, m) => mesh.setMatrixAt(i, part.multiplyMatrices(whole, m)), put = {};
    return (race, now, f) => {
      let n = 0;
      for (const o of race?.traffic || []) {
        if (o.kind !== 'crab' || n === N || Math.abs(o.x - f.x) + Math.abs(o.z - f.z) > 300) continue;
        const p = o.put(o, now, put), { trip, rest, first } = o.home, t = Track.mod(now + first, trip + rest), going = t < trip, road = Track.at(p.s).h, way = Math.sin(p.h - road) > 0 ? -1 : 1, u = o.hop > 0 ? 1 - o.hop / Highway.HOP : 0;
        let near = 0; for (const r of race.racers) near = Math.max(near, 1 - Math.hypot(r.x - p.x, r.z - p.z) / 26); const cross = clamp01(near * 3), wake = going ? 1 : smooth(trip + rest - 0.8, trip + rest, t) + 1 - smooth(trip, trip + 0.7, t), up = Math.max(cross, 0.55 * clamp01(wake));      // awake, and how high it holds its claws
        const beat = now * o.pace * 3.4 / o.size + o.id * 2, walk = going && !u ? 1 : 0, high = 4 * u * (1 - u), flat = u ? smooth(0.12, 0, u) + smooth(0.9, 1, u) : 0, breath = Math.sin(now * 2.2 + o.id);
        const low = (1 - clamp01(wake + cross)) * 0.26, y = p.y + 4.2 * high + (walk * 0.09 * Math.abs(Math.sin(beat)) - low) * o.size;
        whole.copy(pose(p.x, y, p.z, -u * TAU, road + Math.PI + walk * 0.12 * Math.sin(beat * 0.5) + u * 2 * TAU * way, -way * walk * 0.07 + walk * 0.07 * Math.sin(beat), o.size)); if (u) whole.multiply(pose(0, 0, 0, 0, 0, 0).makeScale(1 + 0.25 * flat, 1 - 0.35 * flat, 1 + 0.25 * flat));
        set(bodies, n, pose(0, 0.02 * breath, 0, 0, 0, 0));
        steps.forEach((mesh, k) => { const a = beat + k * Math.PI; set(mesh, n, u ? pose(0, 0.1, 0, 0.35 * Math.sin(now * 34 + k * 3), 0.3 * Math.cos(now * 30 + k * 3), 0) : pose(way * walk * 0.2 * Math.cos(a), low + walk * 0.2 * Math.max(0, Math.sin(a)), 0, 0, 0, 0)); });
        for (const e of [-1, 1]) {
          const i = 2 * n + (e > 0 ? 1 : 0), clack = u ? 1 : cross > 0.1 ? Math.max(0, Math.sin(now * 13 + (e > 0 ? 1.6 : 0))) : Math.max(0, Math.sin(now * 2.4 + o.id + e) * 6 - 5), lift = u ? 0.6 + 0.5 * Math.sin(now * 28 + e) : 0.95 * up + 0.12 * up * Math.sin(now * 7 + e * 1.4);
          const arm = pose(e * 0.86, 0.78, 0.02, -lift, e * (0.36 - 0.75 * (1 - Math.min(1, up * 2))), 0); set(claws, i, arm); arm.multiply(JOINT.makeRotationX(-0.12 - 0.6 * clack).setPosition(0, 0.1, 0.66)); set(fingers, i, arm);
        }
        n++;
      }
      for (const mesh of all) mesh.count = n * (mesh === claws || mesh === fingers ? 2 : 1);
    };
  }
  /* Waves on the beach, as far as Elements.shoreline says, and spray from wheels in the water */
  function addSurf(group, time) {
    const { from, to } = Track.surf, STEP = 4, rows = Math.floor((to - from) / STEP) + 1, COLS = [0, 0.7, 2.2, 6, 14, 34], pos = new Float32Array(rows * COLS.length * 3), uv = new Float32Array(rows * COLS.length * 2), idx = [], at = Array.from({ length: rows }, (_, r) => { const s = from + r * STEP, c = Track.at(s); return { s, c, cos: Math.cos(c.h), sin: Math.sin(c.h) }; });
    for (let r = 0; r < rows; r++) for (let k = 0; k < COLS.length; k++) { uv.set([at[r].s, COLS[k]], (r * COLS.length + k) * 2); if (r && k) { const q = r * COLS.length + k, w = COLS.length; idx.push(q - w - 1, q - w, q - 1, q - 1, q - w, q); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { time }, transparent: true, depthWrite: false, side: T.DoubleSide, ...decal, vertexShader: FLAT, fragmentShader: `varying vec2 v; uniform float time; ${NOISE}
      void main(){ float n = noise(vec2(v.x * .7, v.y * .9 + time)), foam = 1. - smoothstep(.7, 2.2 + n, v.y), lace = smoothstep(.6, .75, noise(vec2(v.x * .5 + time * .2, v.y * .5 - time * .6))) * (1. - smoothstep(8., 20., v.y)); vec3 c = mix(vec3(.55, .95, .86), vec3(.10, .75, .78), smoothstep(2., 20., v.y)); c = mix(c, vec3(1.), max(foam, lace * .55));
        gl_FragColor = vec4(c, max(foam * .95, .58) * (1. - smoothstep(16., 33., v.y)));
        #include <colorspace_fragment>
      }` })); m.frustumCulled = false; m.renderOrder = LAST + 1; m.raycast = () => {}; group.add(m);
    const MAX = 90, mat = new T.Matrix4(), none = new T.Matrix4().makeScale(0, 0, 0), drops = new T.InstancedMesh(new T.OctahedronGeometry(0.3), new T.MeshBasicMaterial({ color: '#e4fffb' }), MAX), bits = Array.from({ length: MAX }, () => ({ life: 0 })); drops.frustumCulled = false; drops.raycast = () => {}; group.add(drops); let next = 0, before = 0;
    return (t, race, focus) => {
      const near = !focus || focus.s == null || focus.s > from - 460 && focus.s < to + 60; m.visible = near;
      if (near) { const clock = race ? race.time : t; let n = 0; for (const { s, c, cos, sin } of at) { const d0 = Elements.shoreline(s, clock); for (const w of COLS) { const d = d0 + w, out = clamp01((d - c.half - 1) / 9); pos[n++] = c.x + cos * d; pos[n++] = lerp(c.y + 0.07, 0.08, out); pos[n++] = c.z - sin * d; } } g.attributes.position.needsUpdate = true; }
      const dt = Math.min(0.1, Math.max(0, t - before)); before = t;
      if (race?.running && focus) for (const r of race.racers) if ((r.wet || r.soil === 2 && r.high < 0.5) && r.v > 12 && Math.abs(r.x - focus.x) + Math.abs(r.z - focus.z) < 80) for (let k = 2; k--;) { const e = Math.random() < 0.5 ? 1 : -1, s = Math.sin(r.h), c = Math.cos(r.h); Object.assign(bits[next], { x: r.x - s + c * e, y: r.y + 0.2, z: r.z - c - s * e, vx: s * r.v * 0.5 + c * e * 5 * Math.random(), vy: 6 + Math.random() * 3, vz: c * r.v * 0.5 - s * e * 5 * Math.random(), life: 0.55 }); next = (next + 1) % MAX; }
      bits.forEach((b, i) => { if (b.life <= 0) { drops.setMatrixAt(i, none); return; } b.life -= dt; b.vy -= 20 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const k = Math.max(0.01, b.life * 1.8); drops.setMatrixAt(i, mat.makeScale(k, k, k).setPosition(b.x, b.y, b.z)); }); drops.instanceMatrix.needsUpdate = true; fit(drops, 1);
    };
  }

  /* ---------- all together ---------- */
  const group = new T.Group(), time = { value: 0 }, { sun, follow } = makeSun(group, SUN, '#fff6e2', 2.5, '#dff4ff', '#e6dcb4', 1.35), land = makeLand();
  addSky(group); addLand(group, land); const underside = addSea(group, land, time); addRoad(group, time);
  const minor = addScenery(group, land, time); addCity(group); const clouds = addClouds(group), move = addMovers(group, land), surf = addSurf(group, time), traffic = addTraffic(group, Track);
  const update = (t, focus, race, lag = 0) => {
    time.value = t; clouds(t); move(t, race, lag, focus); surf(t, race, focus); traffic(race, lag, focus); underside(focus); if (!focus) return; follow(focus);
    for (const [m, reach] of minor) { const { center: c, radius } = m.geometry.boundingSphere; m.visible = Math.hypot(c.x - focus.x, c.z - focus.z) < radius + reach; }
  };
  update(0, pts[0]);
  return { group, sun, sky: HAZE, fog: [260, 1350], update };
};

/* A sunny steel-drum tune in C major. Shape: see SONGS in audio.js */
globalThis.Sound?.addSong?.('keys', section => ({ tempo: 126, parts: {
  A: section('C F G C Am F G C', `g5 . . e5 . g5 a5 . | a5 . f5 . c5 . f5 . | g5 . . d5 . g5 b5 . | c6 - . g5 . e5 . . |
    a5 . . e5 . a5 c6 . | c6 . a5 . f5 . a5 . | b5 . g5 . d5 . f5 . | e5 - . c5 . . . .`),
  a: section('C F G C F C G C', `e5 g5 . c6 . g5 e5 . | f5 a5 . c6 . a5 f5 . | d5 g5 . b5 . g5 d5 . | e5 - g5 . c6 - . . |
    a5 . c6 a5 . f5 a5 . | g5 . c6 g5 . e5 g5 . | f5 . d5 f5 . g5 b5 . | c6 - - . . . . .`),
  B: section('F G Em Am F G C C7', `a5 - c6 . f5 - a5 . | b5 - d6 . g5 - b5 . | b5 . g5 . e5 - g5 . | c6 - . a5 . e5 . . |
    a5 . a5 c6 . a5 f5 . | b5 . b5 d6 . b5 g5 . | e6 - . c6 . g5 . e5 | g5 - bb5 - . . . .`),
  C: section('Am F C G Am F G G', `e5 - - - c6 - - - | a5 - - - f5 - - - | g5 - - - e5 - - - | d5 - - - g5 - - - |
    a5 - - - e6 - - - | c6 - - - a5 - - - | b5 - - - d6 - - - | g5 - - - - - . .`),
  D: section('C G Am Em F C Dm G', `c6 . b5 a5 . g5 e5 . | d6 . b5 g5 . d5 g5 . | c6 . a5 e5 . a5 c6 . | b5 . g5 e5 . b4 e5 . |
    a5 . f5 c5 . f5 a5 . | g5 . e5 c5 . e5 g5 . | f5 a5 . d6 . a5 f5 . | g5 . b5 . d6 - . .`) },
  form: [['A', 'bell', 'chop', 1], ['a', 'bell', 'chop', 2], ['B', 'pluck', 'roll', 2], ['A', 'flute', 'chop', 2], ['C', 'flute', 'pad', 0], ['D', 'bell', 'chop', 2], ['B', 'reed', 'roll', 2], ['a', 'pluck', 'chop', 2], ['C', 'bell', 'pad', 1, 2], ['D', 'pluck', 'roll', 2, 2]], starts: [0, 5, 2, 3] }));
