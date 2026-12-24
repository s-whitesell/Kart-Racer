/* Gaslight Bayou as a place: an old quarter of iron balconies, a streetcar avenue under mossy oaks, a foggy cemetery, a paddle steamer to drive
   through, a cypress swamp and a carnival boulevard. Dusk on the first lap, night by the end of the second. The course itself is in bayou-track.js.
   Placement is by Track (s along the lap, d left of the centre) or map(x, y), x to the right and y up as on the minimap. Seeded. */
World.sets.bayou = renderer => {
  const T = THREE, Track = globalThis.Track.course('bayou'), { pts, N, L, zones, alley, field } = Track, TAU = Math.PI * 2;
  const { Batch, trim, tiles, fit, LAST, shape, unitBall, canvas, texture, fitText, makePlants, makeSun, smooth, lerp, clamp01, decal } = World.tools, { prism, hip, arch, plane } = World.tools;
  const SECTORS = 24, WATER = 0.35, DUSK = { fog: '#c9798c', low: '#ff9a6a', mid: '#a4508f', high: '#33296b' }, NIGHT = { fog: '#28305e', low: '#4a4a8c', mid: '#232a5c', high: '#0b1030' };
  const LAMP = '#ffd98a', WINDOW = ['#ffd27a', '#ffc25e', '#ffe3a0', '#ffb04e'], CARNIVAL = ['#8a3fd1', '#22b066', '#ffc931'], WALLS = ['#e8a28a', '#f2cf8a', '#8fc7b5', '#d98aa0', '#9fb4dd', '#f0e2c8', '#c9a3d8', '#e9b56a', '#7fb0a0'], SHUTTER = ['#2f6f62', '#35518a', '#7a3550', '#3f6b3c', '#5a3f7c'], IRON = '#2a2740', SKIN = ['#8a5a3c', '#c98a62', '#f0c09a', '#6a4430', '#e0a67e'];
  let seed = 31;
  const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
  const pick = list => list[Math.floor(rnd() * list.length)], map = (x, y) => ({ x: -x, z: y }), inside = ([a, b], s) => s >= a && s <= b;
  const group = new T.Group(), time = { value: 0 }, dark = { value: 0 }, veil = { value: 0 }, haze = { value: new T.Color(DUSK.fog) };
  const kindAt = s => inside(zones.boat, s) ? 'boat' : inside(zones.cemetery, s) ? 'cemetery' : inside(zones.avenue, s) ? 'avenue' : inside(zones.swamp, s) ? 'swamp' : inside(zones.levee, s) ? 'levee' : inside(zones.parade, s) ? 'parade' : s > zones.cemetery[1] && s < zones.swamp[0] ? 'levee' : 'street';
  function nearest(x, z) { let best = Infinity, hint = 0; for (let i = 0; i < N; i += 6) { const p = pts[i], q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < best) { best = q; hint = i; } } return Track.project(x, z, hint); }
  const SKY = new T.Vector3(0.55, 0.5, 0.62).normalize(), MOON = new T.Vector3(0.35, 0.34, 0.87).normalize();

  /* ---------- light and air ---------- */
  const { sun, follow } = makeSun(group, SKY, '#ffb08a', 2.1, '#d9a8d8', '#6a5a7c', 1.5), hemi = group.children.find(o => o.isHemisphereLight);
  const skyTone = { low: { value: new T.Color() }, mid: { value: new T.Color() }, high: { value: new T.Color() } };
  {
    const sky = new T.Mesh(new T.SphereGeometry(1, 24, 16), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false, uniforms: { ...skyTone, haze, dark, veil, time, moon: { value: MOON } },
      vertexShader: 'varying vec3 v; void main(){ v = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 v; uniform vec3 low, mid, high, haze, moon; uniform float dark, time, veil;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){ vec3 n = normalize(v); float y = max(n.y, 0.);
          vec3 c = mix(haze, low, smoothstep(0., .05, y)); c = mix(c, mid, smoothstep(.04, .28, y)); c = mix(c, high, smoothstep(.2, .75, y));
          float band = sin(n.x * 5. + sin(n.z * 7.) + y * 38.) * sin(n.z * 6. - n.x * 3. + y * 21.); c = mix(c, low * 1.05, .4 * smoothstep(.25, .9, band) * smoothstep(.03, .1, y) * (1. - smoothstep(.2, .42, y)));
          vec2 g = vec2(atan(n.x, n.z) * 60., asin(clamp(n.y, -1., 1.)) * 60.), id = floor(g); vec2 f = fract(g) - .5; float r = h(id);
          c += (dark * .9 + .1) * step(.93, r) * smoothstep(.22, .02, length(f - (vec2(h(id + 3.), h(id + 7.)) - .5) * .5)) * (.6 + .4 * sin(time * 2. + r * 90.)) * smoothstep(.1, .4, y);
          float m = dot(n, moon); c += vec3(.5, .5, .62) * pow(max(m, 0.), 60.) * (.3 + .5 * dark); c = mix(c, vec3(1., .96, .84) - .1 * smoothstep(.2, .6, sin(n.x * 90.) * sin(n.y * 110.)), smoothstep(.9972, .9977, m));
          c = mix(c, haze, veil * (1. - smoothstep(.02, .5, y)));
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }));
    sky.frustumCulled = false; sky.renderOrder = LAST; group.add(sky);
  }
  /* Soft glows round lamps, fireflies: one cloud of points each */
  function glows(list, wander) {
    const g = new T.BufferGeometry(), c = new T.Color(); g.setAttribute('position', new T.Float32BufferAttribute(list.flatMap(p => [p.x, p.y, p.z]), 3)); g.setAttribute('tone', new T.Float32BufferAttribute(list.flatMap(p => c.set(p.c).toArray()), 3)); g.setAttribute('size', new T.Float32BufferAttribute(list.map(p => p.r), 1));
    const o = new T.Points(g, new T.ShaderMaterial({
      uniforms: { time, dark }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `attribute vec3 tone; attribute float size; varying vec3 c; uniform float time, dark; void main(){ vec3 q = position; float k = 1.;
        ${wander ? 'float a = q.x * 3.1 + q.z * 1.7; q += vec3(sin(time * .5 + a), .6 * sin(time * .8 + a * 2.), cos(time * .43 + a)) * 1.6; k = smoothstep(.1, .9, sin(time * 1.3 + a * 5.));' : ''}
        vec4 p = modelViewMatrix * vec4(q, 1.); float far = -p.z; c = tone * k * (.5 + .5 * dark) * smoothstep(330., 120., far) * smoothstep(1.5, 9., far); gl_PointSize = min(420., size * 760. / max(far, 1.)); gl_Position = projectionMatrix * p; }`,
      fragmentShader: 'varying vec3 c; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = pow(max(0., 1. - r), 2.4); if (a < .004) discard; gl_FragColor = vec4(c * a, 1.); }',
    })); o.frustumCulled = false; group.add(o); return o;
  }
  const halos = [], halo = (x, y, z, r = 3, c = '#ff9c3a') => halos.push({ x, y, z, r, c });

  /* ---------- the ground and the water ---------- */
  const LAGOON = map(-60, 20), channel = (x, z) => Math.min(Math.hypot((x - LAGOON.x) / 205, (z - LAGOON.z) / 112) * 112 - 112, z > 20 ? Math.abs(x - 180) - 44 : 999);        // metres from the edge, + on land
  const land = (() => {
    const X0 = -620, Z0 = -480, CELL = 8, W = 156, H = 122, height = new Float32Array(W * H), dist = new Float32Array(W * H), at = new Float32Array(W * H);
    for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q++) {
      const x = X0 + i * CELL, z = Z0 + j * CELL, p = nearest(x, z), D = p.dist - p.half, boat = inside([1096, 1262], p.s), wet = inside([1300, 1935], p.s), w = Math.sin(x * 0.05 + 1) * Math.cos(z * 0.043) + 0.5 * Math.sin(x * 0.11 - z * 0.09);
      const edge = Math.min(p.y, wet ? 1.2 : p.y); let y = edge - 0.4 + (wet ? 0 : 0.15 * w * smooth(8, 20, D));
      if (wet || p.s > 1890 && p.s < 2060) y = lerp(y, -0.25 + 0.75 * w, smooth(1, 14, D)); else y = lerp(y, 3.2 + 0.3 * w, smooth(20, 60, D));
      const c = channel(x, z); y = Math.min(y, lerp(-3, y, smooth(-4, 14, c)));
      if (z > 210 && p.s < 1345) y = Math.min(y, lerp(y, 0.2 + 0.8 * w, smooth(215, 300, z)));
      dist[q] = D; at[q] = p.s; height[q] = y - (D < 1 ? 1.4 : 0) - (boat && D < 14 ? 3 : 0);
    }
    const y = (x, z) => { const fx = Math.max(0, Math.min(W - 1.001, (x - X0) / CELL)), fz = Math.max(0, Math.min(H - 1.001, (z - Z0) / CELL)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, q = j * W + i; return lerp(lerp(height[q], height[q + 1], u), lerp(height[q + W], height[q + W + 1], u), v); };
    const P = [], C = [], idx = [], c = new T.Color(), tones = ['#4f7a4a', '#5f8a4c', '#3d5a40', '#54503a', '#7a7280'].map(k => new T.Color(k));
    for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q++) {
      const x = X0 + i * CELL, z = Z0 + j * CELL, w = Math.sin(x * 0.13 + z * 0.07) * Math.sin(z * 0.11 - x * 0.05); P.push(x, height[q], z);
      c.copy(tones[0]).lerp(tones[1], smooth(-0.3, 0.6, w)).lerp(tones[2], inside([1300, 1935], at[q]) ? 0.7 : 0); if ((at[q] < 640 || at[q] > 2060) && dist[q] < 26) c.lerp(tones[4], 0.7); c.lerp(tones[3], 1 - smooth(0.3, 1.6, height[q])); C.push(c.r, c.g, c.b);
      if (!i || !j) continue; const k = [q - W - 1, q - W, q - 1, q]; if (k.every(n => dist[n] < -4)) continue; idx.push(k[0], k[2], k[1], k[1], k[2], k[3]);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; tiles(group, m, 300);
    return { y };
  })();
  {
    const g = new T.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2).translate(0, WATER, 0), sea = new T.Mesh(g, new T.ShaderMaterial({
      uniforms: { time, dark, haze, moon: { value: MOON }, low: skyTone.low, mid: skyTone.mid },
      vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 p; uniform float time, dark; uniform vec3 haze, moon, low, mid;
        void main(){ vec3 e = normalize(p - cameraPosition); float far = distance(p, cameraPosition), graze = pow(1. - max(-e.y, 0.), 3.);
          float a = sin(p.x * .5 + sin(p.z * .33 + time * .6) * 1.7 + time * .5) * sin(p.z * .62 + sin(p.x * .21) * 2. - time * .4), calm = 1. - smoothstep(60., 260., far);
          vec3 c = mix(mix(vec3(.07, .17, .18), vec3(.02, .05, .11), dark), mix(low, mid, .45), .06 + .55 * graze); c += low * .22 * smoothstep(.72, .92, a) * calm;
          vec3 r = reflect(e, normalize(vec3(.05 * a, 1., .07 * sin(p.z * 1.3 + time)))); c += vec3(1., .9, .7) * pow(max(dot(r, moon), 0.), 90.) * (.35 + .6 * dark);
          gl_FragColor = vec4(mix(c, haze, smoothstep(90., 620., far)), 1.);
          #include <colorspace_fragment>
        }`,
    })); sea.renderOrder = LAST - 1; group.add(sea);
  }

  /* ---------- road ---------- */
  const strip = (o, s0, s1, across, lift, cols, uvAt) => {
    const stops = [s0], step = L / N; for (let i = Math.ceil(s0 / step + 1e-6); i * step < s1 - 1e-6; i++) stops.push(i * step); stops.push(s1);
    const row = cols + 1, base = o.pos.length / 3;
    stops.forEach((s, r) => { const c = Track.at(s), [d1, d0] = across(c, s), cos = Math.cos(c.h), sin = Math.sin(c.h);
      for (let k = 0; k <= cols; k++) { const f = k / cols, d = lerp(d1, d0, f); o.pos.push(c.x + cos * d, c.y + lift, c.z - sin * d); o.nor.push(0, 1, 0); o.uv.push(...uvAt(f, s, (s - s0) / (s1 - s0))); if (r && k) { const q = base + r * row + k; o.idx.push(q - row - 1, q - row, q - 1, q - 1, q - row, q); } } });
  };
  function stripMesh(build, material) {
    const o = { pos: [], nor: [], uv: [], idx: [] }; build(o); const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(o.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(o.nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(o.uv, 2)); g.setIndex(o.idx);
    const m = new T.Mesh(g, material); m.receiveShadow = true; group.add(m); return m;
  }
  const surface = kind => texture(canvas(1024, 1024, (g, w, h) => {      // 30 m across, 24 m long
    const m = w / 30, box = (d0, d1, y0, y1, c) => { g.fillStyle = c; g.fillRect((d0 + 15) * m, y0 * h, (d1 - d0) * m, (y1 - y0) * h); };
    g.fillStyle = { street: '#77708c', avenue: '#7a7488', cemetery: '#b3a99c', boat: '#a9744c', levee: '#8d7a6c', parade: '#77708c' }[kind]; g.fillRect(0, 0, w, h);
    if (kind === 'boat') { for (let i = 0; i < 40; i++) { box(-15 + i * 0.75, -15 + i * 0.75 + 0.7, 0, 1, pick(['#b98357', '#a8714a', '#c48f62', '#b27a50'])); const y = rnd(); box(-15 + i * 0.75, -14.25 + i * 0.75, y, y + 0.003, '#5f3c28'); } return; }
    if (kind === 'street' || kind === 'parade') for (let j = 0; j < 48; j++) for (let i = 0; i < 50; i++) { g.fillStyle = pick(['#7d7692', '#726b87', '#857e99', '#6c6581']); g.fillRect((i + (j % 2) / 2) * w / 50 + 1, j * h / 48 + 1, w / 50 - 2, h / 48 - 2); }
    for (let i = 0; i < 4000; i++) { g.fillStyle = i % 2 ? 'rgba(255,240,220,.07)' : 'rgba(30,20,60,.07)'; g.fillRect(rnd(0, w), rnd(0, h - 5), rnd(2, 6), rnd(2, 5)); }
    if (kind === 'cemetery') for (let i = 0; i < 1600; i++) { g.fillStyle = pick(['#d4ccc0', '#958b84', '#c4baae']); g.beginPath(); g.ellipse(rnd(0, w), rnd(6, h - 6), rnd(2, 5), rnd(2, 4), rnd(0, 3), 0, 7); g.fill(); }
    if (kind === 'avenue') { box(-2.6, 2.6, 0, 1, '#5f8a4c'); for (let i = 0; i < 900; i++) { g.fillStyle = pick(['#6f9c55', '#527a42', '#7cab5e']); g.fillRect((15 + rnd(-2.6, 2.5)) * m, rnd(0, h - 12), 3, 10); } for (let i = 0; i < 24; i++) box(-1.35, 1.35, i / 24, i / 24 + 0.014, '#6a5140'); for (const e of [-0.85, 0.85]) box(e - 0.1, e + 0.1, 0, 1, '#e8dfe4'); for (const e of [-1, 1]) box(e * 2.75 - 0.15, e * 2.75 + 0.15, 0, 1, '#ffe6b0'); }
    else if (kind !== 'cemetery') for (const y of [0.05, 0.55]) box(-0.18, 0.18, y, y + 0.22, '#ffd98a');
    if (kind === 'parade') for (let i = 0; i < 420; i++) { g.fillStyle = pick([...CARNIVAL, '#ff6fae', '#ffffff']); g.save(); g.translate(rnd(0, w), rnd(8, h - 8)); g.rotate(rnd(0, 6)); g.fillRect(-5, -3, 10, 6); g.restore(); }
  }), renderer, true);
  {
    const full = p => [p.half + 0.05, -p.half - 0.05], uv = (f, s) => [0.5 + (f - 0.5) * 2 * Track.at(s).half / 30, s / 24], skins = {};
    for (const [kind, a, b] of [['street', 0, 330], ['avenue', 330, 640], ['cemetery', 640, 1040], ['levee', 1040, 1118], ['boat', 1118, 1240], ['levee', 1240, 1345], ['levee', 1890, 2060], ['parade', 2060, L]]) for (let s = a; s < b - 1; s += 160) stripMesh(o => strip(o, s, Math.min(b, s + 160), full, 0, 6, uv), skins[kind] ||= new T.MeshLambertMaterial({ map: surface(kind) }));
    const chequer = texture(canvas(1024, 192, (g, w, h) => { for (let i = 0; i < 20; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#fff6e4' : '#3b1f5c'; g.fillRect(i * w / 20, j * h / 4, w / 20 + 1, h / 4 + 1); } }), renderer);
    stripMesh(o => strip(o, 0, 6, full, 0.03, 6, (f, s, t) => [f, t]), new T.MeshLambertMaterial({ map: chequer, ...decal }));
    // edge lines that shine a little, so the way stays clear in fog and at night
    const line = new T.MeshBasicMaterial({ color: '#ffcf7a', ...decal });
    for (let s = 0; s < L; s += 200) if (true) stripMesh(o => { for (const e of [-1, 1]) for (const [a, b] of [[s, Math.min(L, s + 200)]]) for (let q = a; q < b - 1; q += 20) { const z = Math.min(b, q + 20); if (!inside([1326, 1905], q + 10)) strip(o, q, z, c => [e * (c.half - 0.7) + 0.13, e * (c.half - 0.7) - 0.13], 0.035, 1, (f, p, t) => [f, t]); } }, line);
    // the way between the tombs
    const lane = []; pts.forEach((p, i) => { if (alley.d[i] === alley.d[i]) { const q = Track.point(p.s, alley.d[i]), h = p.h + alley.turn[i]; lane.push({ ...q, h, s: p.s, i }); } });
    if (lane.length > 1) stripMesh(o => lane.forEach((p, i) => { for (const e of [1, -1]) { o.pos.push(p.x + Math.cos(p.h) * alley.wide * e, p.y + (alley.apart(p.i) ? 0 : -0.03), p.z - Math.sin(p.h) * alley.wide * e); o.nor.push(0, 1, 0); o.uv.push(0.5 + e * 0.15, p.s / 24); } if (i) { const q = i * 2; o.idx.push(q - 2, q - 1, q, q, q - 1, q + 1); } }), skins.cemetery);
    group.userData.lane = lane;
    // boost strips: gold coins and beads instead of paint
    const glow = new T.ShaderMaterial({ uniforms: { time }, transparent: true, depthWrite: false, ...decal,
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 v; uniform float time; void main(){ vec2 p = (v - .5) * vec2(6.8, 7.), q = abs(p) - vec2(2.6, 2.7); float edge = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .7, aa = fwidth(edge) + .02;
        float c = (p.y + abs(p.x) * .8 + 2.6) / 2.1, saw = abs(fract(c) - .5), w = fwidth(c) + .02, chev = smoothstep(.27 + w, .27 - w, saw) * step(abs(p.x), 2.55) * step(0., c) * step(c, 3.), beat = .5 + .5 * sin(time * 5. - floor(c) * 1.5);
        vec3 col = mix(vec3(.22, .05, .5), vec3(.45, .12, .75), v.y); col = mix(col, mix(vec3(.1, .8, .4), vec3(1., .85, .2), beat), chev); col = mix(col, vec3(1., .85, .45), smoothstep(-.32 - aa, -.32 + aa, edge));
        gl_FragColor = vec4(col, 1. - smoothstep(-aa, aa, edge));
        #include <colorspace_fragment>
      }` });
    stripMesh(o => Track.pads.forEach(p => { const n = o.pos.length; strip(o, p.s - 3.5, p.s + 3.5, () => [p.d + 3.4, p.d - 3.4], 0.05, 3, (f, s, t) => [f, t]); const lift = Track.rise(p.s, p.d); for (let k = n + 1; k < o.pos.length; k += 3) o.pos[k] += lift; }), glow);
  }

  /* ---------- the swamp floor: boardwalks, a mud bank, dark shallows ---------- */
  {
    const { from, to } = field, W = 104, STEP = 1.6, rows = Math.ceil((to - from) / STEP), cols = 60, SHEETS = 5;
    const MW = 1024, MH = 208, data = new Uint8Array(MW * MH * 4), code = v => Math.max(0, Math.min(255, Math.round((v / 16 + 0.5) * 255)));
    for (let i = 0; i < MW; i++) {
      const s = lerp(from, to, (i + 0.5) / MW), way = [0, 1, 2].map(k => [field.trail(k, s), Math.hypot(1, (field.trail(k, s + 2) - field.trail(k, s - 2)) / 4)]);
      for (let j = 0; j < MH; j++) { const d = ((j + 0.5) / MH - 0.5) * W, q = (j * MW + i) * 4, e = way.map(([m, l]) => Math.abs(d - m) / l - field.path); let back = 99; for (const [bs, bd] of field.backs) back = Math.min(back, Math.hypot(s - bs, d - bd) - 7.6); data[q] = code(Math.min(e[0], e[2])); data[q + 1] = code(field.mudEdge(s, d)); data[q + 2] = code(Math.abs(d - way[1][0]) / way[1][1] - field.broad(s)); data[q + 3] = code(back); }
    }
    const mask = new T.DataTexture(data, MW, MH); mask.minFilter = mask.magFilter = T.LinearFilter; mask.needsUpdate = true;
    const skin = new T.MeshLambertMaterial({ map: mask });
    skin.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { time, dark, span: { value: new T.Vector2(to - from, W) } });
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        uniform vec2 span; uniform float time, dark; float hh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + 1.), f.x), f.y); }`).replace('#include <map_fragment>', `
        vec2 at = vMapUv * span; vec4 e = texture2D(map, vMapUv) * 16. - 8.; float n = vn(at * .9) - .5, fine = vn(at * 3.1) - .5;
        float a = sin(at.x * .8 + sin(at.y * .6 + time * .7) * 1.6 + time * .6) * sin(at.y * .9 + sin(at.x * .3) * 2. - time * .5);
        vec3 c = mix(vec3(.05, .13, .10), vec3(.08, .21, .14), n + .5) + vec3(.10, .10, .13) * smoothstep(.55, .98, a);           // shallows
        c = mix(c, vec3(.26, .50, .13) * (1. + fine), smoothstep(.62, .68, vn(at * .33 + 7.)) * smoothstep(1.5, 3., e.b));                       // duckweed
        float bank = smoothstep(.5, -.5, e.b + n * 1.6); c = mix(c, vec3(.45, .31, .19) * (1. + n * .4 + fine * .3) * mix(1., .72, smoothstep(1.6, .2, abs(e.b))), bank);
        float wet = smoothstep(.2, -.2, e.g + n * .6); c = mix(c, vec3(.13, .075, .05) * (1.1 + n) + vec3(.2, .16, .2) * smoothstep(.75, .95, a), wet * step(.3, e.r));
        float hide = smoothstep(.25, -.25, e.a), sc = abs(fract(at.x * .55 + .5 * step(.5, fract(at.y * .28))) - .5); c = mix(c, mix(vec3(.17, .36, .17), vec3(.27, .5, .22), smoothstep(.1, .4, sc) * .8 + n * .4), hide);
        float board = smoothstep(.12, -.12, e.r), id = floor(at.x / .62), gap = abs(fract(at.x / .62) - .5); vec3 wood = mix(vec3(.56, .36, .20), vec3(.78, .53, .30), hh(vec2(id, 3.))) * (1. + fine * .25) * mix(.45, 1., smoothstep(.5, .43, gap));
        wood = mix(wood, vec3(.95, .72, .36), smoothstep(.16, .06, abs(e.r + .55))); c = mix(c * mix(1., .55, smoothstep(1.2, .1, e.r)), wood, board);
        diffuseColor.rgb = c;`);
    };
    for (let part = 0; part < SHEETS; part++) {
      const r0 = Math.floor(rows * part / SHEETS), r1 = Math.floor(rows * (part + 1) / SHEETS);
      stripMesh(o => { for (let r = r0; r <= r1; r++) {
        const s = lerp(from, to, r / rows), c = Track.at(s), cos = Math.cos(c.h), sin = Math.sin(c.h);
        for (let k = 0; k <= cols; k++) {
          const d = lerp(c.half + 0.05, -c.half - 0.05, k / cols), y = Track.rise(s, d), ds = (Track.rise(s + 1, d) - Track.rise(s - 1, d)) / 2, dd = (Track.rise(s, d + 1) - Track.rise(s, d - 1)) / 2, l = Math.hypot(1, ds, dd);
          o.pos.push(c.x + cos * d, c.y + y, c.z - sin * d); o.nor.push((-sin * ds - cos * dd) / l, 1 / l, (-cos * ds + sin * dd) / l); o.uv.push((s - from) / (to - from), d / W + 0.5);
          if (r > r0 && k) { const q = (r - r0) * (cols + 1) + k; o.idx.push(q - cols - 2, q - cols - 1, q - 1, q - 1, q - cols - 1, q); }
        }
      } }, skin);
    }
  }

  /* ---------- collectors ---------- */
  const sectorOf = s => Math.floor((((s % L) + L) % L) / L * SECTORS) % SECTORS, make = () => Array.from({ length: SECTORS }, () => new Batch());
  const near = make(), far = make(), bright = make(), minor = make(), at = (list, s) => list[sectorOf(s)];
  const plants = makePlants(), tint = new T.Color(), shade = (a, b) => tint.setScalar(rnd(a, b));

  /* kerbs, rails and balustrades: [out, up, colour] from the edge of the road outwards */
  const EDGES = {
    street: [[0, -0.1, '#9d93a8'], [0, 0.7, '#ffe9c4'], [0.6, 0.7, '#9d93a8'], [0.6, 0.12, '#a89cae'], [5.4, 0.12, '#a89cae'], [5.4, -2.5]],
    cemetery: [[0, -0.1, '#8f5a50'], [0, 0.9, '#e4dbd0'], [0.7, 0.9, '#8f5a50'], [0.7, -1.5]],
    boat: [[0, -0.1, '#ffffff'], [0, 1.1, '#d8324a'], [0.35, 1.1, '#ffffff'], [0.35, -0.1, '#c48f62'], [4.2, -0.1]],
    levee: [[0, -0.1, '#8a5a3c'], [0, 0.85, '#c08a5c'], [0.45, 0.85, '#8a5a3c'], [0.45, -0.3, '#5f7a48'], [5, -1.6, '#4a6340'], [13, -6]],
    swamp: [[0, -0.6, '#5f4636'], [0, 0.9, '#8a6a4c'], [0.6, 0.9, '#5f4636'], [0.6, -2]],
  }; EDGES.avenue = EDGES.parade = EDGES.street;
  const mouth = (i, side) => { if (side < 0) return false; const d = alley.d[i]; return d === d && d + alley.wide > pts[i].half + 0.3 && d - alley.wide < pts[i].half + 1; };
  const sheer = new T.Color();
  function edging(b, ends, off, side, form, i) {
    for (let k = 0; k + 1 < form.length; k++) {
      const [d0, y0, face] = form[k], [d1, y1] = form[k + 1], len = Math.hypot(d1 - d0, y1 - y0), nd = -(y1 - y0) / len * side, ny = (d1 - d0) / len, c = sheer.set(face).multiplyScalar(i % 4 < 2 ? 1 : 0.86), q = b.size;
      for (const p of ends) { const cs = Math.cos(p.h), sn = Math.sin(p.h), e = off(p); for (const [d, y] of [[(e + d0) * side, y0], [(e + d1) * side, y1]]) b.vertex(p.x + cs * d, p.y + y, p.z - sn * d, cs * nd, ny, -sn * nd, c); }
      if (side > 0) b.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); else b.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
  }
  for (let i = 0; i < N; i++) for (const side of [1, -1]) { const p = pts[i], kind = kindAt(p.s); if (mouth(i, side)) continue; const slim = side > 0 && alley.apart(i) && alley.d[i] === alley.d[i]; edging(at(near, p.s), [p, pts[(i + 1) % N]], q => q.half, side, slim ? EDGES.cemetery : EDGES[kind], i); }
  const lane = group.userData.lane; for (let i = 1; i < lane.length; i++) if (alley.apart(lane[i].i)) for (const side of [1, -1]) edging(at(near, lane[i].s), [lane[i - 1], lane[i]], () => alley.wide, side, EDGES.cemetery, i);

  /* Is this spot clear of the road, the back row and whatever stands there already? */
  const taken = [], free = (x, z, r) => !taken.some(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 < (q[2] + r) ** 2), claim = (x, z, r) => taken.push([x, z, r]);
  const offLane = (x, z, r) => !lane.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < (alley.wide + r) ** 2);
  for (const r of Track.routes) for (const s of [r.from, r.to]) for (const e of [-1, 1]) { const p = Track.point(s, e * (Track.at(s).half + 8)); claim(p.x, p.z, 11); }
  const inDoorway = s => Track.routes.some(r => Math.abs(s - r.from) < 1 || inside([r.from - 10, r.from + r.merge * 0.62], s) || inside([r.to - r.merge * 0.62, r.to + 10], s));

  /* ---------- the old quarter ---------- */
  function gallery(b, lit, w, d, h, floors) {                      // a townhouse with iron galleries over the pavement, front facing +z
    const c = pick(WALLS), s = pick(SHUTTER), fh = h / floors, front = d / 2, n = Math.max(2, Math.round(w / 3.4)), out = 3.4;
    b.box(c, [0, h / 2 - 1, 0], [w, h + 2, d]).box('#fff0da', [0, h + 0.25, 0.1], [w + 0.6, 0.6, d + 0.6]).add(hip(), '#5a4a68', [0, h + 1.3, 0], [0, 0, 0], [w * 0.98, 2, d * 0.98]);
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * w / n - w / 2, y = f * fh; lit.add(plane(), pick(WINDOW), [x, y + 1.55, front + 0.04], [0, 0, 0], [1.25, 2.7, 1]); for (const e of [-1, 1]) b.box(s, [x + e * 0.98, y + 1.55, front + 0.08], [0.6, 2.8, 0.14]); b.box('#fff0da', [x, y + 1.6, front + 0.06], [0.1, 2.7, 0.06]);
    }
    for (let f = 1; f < floors + (floors < 3 ? 1 : 0); f++) {      // galleries, the top one roofed
      const y = f * fh - 0.15, roof = f === floors; b.box(roof ? '#4b6f72' : '#cbb49c', [0, y, front + out / 2], [w, 0.22, out]).box(IRON, [0, y - 0.25, front + out], [w, 0.3, 0.12]); if (roof) continue;
      b.box(IRON, [0, y + 1.15, front + out - 0.05], [w, 0.1, 0.1]).box(IRON, [0, y + 0.35, front + out - 0.05], [w, 0.06, 0.06]); const m = Math.round(w / 0.62); for (let i = 0; i <= m; i++) b.box(IRON, [i * w / m - w / 2, y + 0.65, front + out - 0.05], [i % 3 ? 0.07 : 0.18, 1, 0.05]);
      for (let i = 0; i < n; i++) if (rnd() < 0.6) b.ball(pick(['#3f9a4e', '#58b356']), [(i + 0.5) * w / n - w / 2, y + 0.75, front + out + 0.15], [0.75, 0.5, 0.45], 6, 4);
      if (rnd() < 0.75) for (let i = 0; i < n * 2; i++) b.ball(CARNIVAL[i % 3], [(i + 0.5) * w / n / 2 - w / 2, y - 0.35, front + out + 0.05], [w / n * 0.26, 0.55, 0.12], 6, 3);
    }
    for (let i = 0; i <= n; i += 1) b.box(IRON, [i * (w - 0.3) / n - w / 2 + 0.15, fh / 2, front + out - 0.15], [0.14, fh, 0.14]);
    if (rnd() < 0.4) b.box('#a8614c', [w * 0.3, h + 2, -d * 0.2], [1.1, 3.4, 1.1]);
  }
  function shotgun(b, lit, w, d, h) {                              // a narrow house on piers with a porch
    const c = pick(WALLS), s = pick(SHUTTER); h = 4.6; b.box(c, [0, 2.6, 0], [w, h, d]).box('#7a5a50', [0, 0, 0], [w, 1.4, d]).add(prism(), '#5a4a68', [0, h + 0.2, 1], [0, 0, 0], [w * 1.18, 2.8, d + 3]).add(prism(), '#fff0da', [0, h + 0.3, 1.06], [0, 0, 0], [w * 0.95, 2.2, d + 3]);
    b.box('#d8c0a4', [0, 0.65, d / 2 + 1.3], [w, 0.3, 2.6]); for (const e of [-1, 0, 1]) b.cyl('#fff6e4', [e * (w / 2 - 0.3), 2.7, d / 2 + 2.3], 0.16, 4, { sides: 6 });
    for (const x of [-w * 0.25, w * 0.25]) { lit.add(plane(), pick(WINDOW), [x, 2.4, d / 2 + 0.04], [0, 0, 0], [1.2, 2.8, 1]); for (const e of [-1, 1]) b.box(s, [x + e * 0.95, 2.4, d / 2 + 0.08], [0.55, 2.8, 0.14]); } b.box('#d8c0a4', [0, 0.2, d / 2 + 3], [1.8, 0.5, 1.2]);
  }
  function put(kind, s, side, w, d, h, gap, floors) {
    const p = Track.point(s, side * (Track.at(s).half + gap + d / 2)), r = Math.max(w, d) / 2; if (!free(p.x, p.z, r * 0.78)) return false;
    for (const [a, b] of [[0, 0], [w / 2, d / 2], [-w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]]) { const ry = p.h - side * Math.PI / 2, x = p.x + a * Math.cos(ry) + b * Math.sin(ry), z = p.z - a * Math.sin(ry) + b * Math.cos(ry), q = nearest(x, z); if (q.dist < q.half + Math.min(gap, 4) || !offLane(x, z, 2)) return false; }
    claim(p.x, p.z, r * 0.78); const o = new Batch(), l = new Batch(); kind(o, l, w, d, h, floors); const y = Math.max(land.y(p.x, p.z), p.y - 0.6) + 0.35, ry = p.h - side * Math.PI / 2; at(near, s).stamp(o, p.x, y, p.z, ry); at(bright, s).stamp(l, p.x, y, p.z, ry); return true;
  }
  for (const [a, b] of [[2070, L + 325]]) for (const side of [1, -1]) for (let s = a; s < b;) { const w = rnd(9.5, 14), f = rnd() < 0.35 ? 3 : 2; if (!inDoorway(s % L) && !(s % L > 300 && s % L < 330)) put(gallery, (s + w / 2) % L, side, w, 9, f * 4.1, 5.6, f); s += w + (rnd() < 0.15 ? 5 : 0.3); }
  for (const side of [1, -1]) for (let s = 338; s < 640;) { const w = rnd(8, 10); if (!inDoorway(s)) put(shotgun, s + w / 2, side, w, 11, 5, 10); s += w + 4; }
  // a second row of roofs behind, for depth
  for (let i = 0; i < 150; i++) { const x = rnd(-560, 440), z = rnd(-400, -120), q = nearest(x, z), r = 7; if (q.dist < q.half + 24 || q.dist > 120 || !free(x, z, 8) || !offLane(x, z, 8) || channel(x, z) < 20) continue; claim(x, z, 7); const h = rnd(5, 11), w = rnd(9, 13), o = new Batch().box(pick(WALLS), [0, h / 2 - 1, 0], [w, h + 2, 10]).add(hip(), '#5a4a68', [0, h + 1.2, 0], [0, 0, 0], [w * 1.05, 2.6, 10.6]), l = new Batch(), ry = Math.floor(rnd(0, 4)) * Math.PI / 2; for (const e of [-1, 1]) l.add(plane(), pick(WINDOW), [e * w * 0.24, h * 0.6, 5.04], [0, 0, 0], [1.4, 1.8, 1]); at(far, q.s).stamp(o, x, land.y(x, z), z, ry); at(bright, q.s).stamp(l, x, land.y(x, z), z, ry); }

  /* Gas lamps, and strings of beads and pennants over the street */
  const lampPost = new Batch().cyl(IRON, [0, 2.2, 0], 0.13, 4.4, { sides: 6 }).cyl(IRON, [0, 0.3, 0], 0.34, 0.7, { top: 0.5, sides: 6 }).cyl(IRON, [0, 5.35, 0], 0.5, 0.35, { top: 0.1, sides: 4 }), flame = new Batch().cyl(LAMP, [0, 4.8, 0], 0.24, 0.8, { top: 1.6, sides: 4 });
  const lamp = (s, side, gap = 1.6) => { const p = Track.point(s, side * (Track.at(s).half + gap)); if (!offLane(p.x, p.z, 0.6)) return; at(minor, s).stamp(lampPost, p.x, p.y + 0.1, p.z); at(bright, s).stamp(flame, p.x, p.y + 0.1, p.z); halo(p.x, p.y + 4.9, p.z, 4.6); };
  for (let s = 8; s < L; s += 27) for (const side of [1, -1]) { const k = kindAt(s); if ((k === 'street' || k === 'avenue' || k === 'parade') && !inDoorway(s)) lamp(s, side); else if (k === 'cemetery' && (s / 27 | 0) % 2 === (side > 0 ? 0 : 1)) lamp(s, side, 1.4); else if (k === 'levee' && (s / 27 | 0) % 2) lamp(s, side, 1); }
  for (let s = 2110; s < L + 316; s += 34) {
    if (s > L - 95 && s < L + 4) continue;                         // nothing hangs between the camera and the starting grid
    const q = s % L, c = Track.at(q), W = c.half + 2.6, y = 10.4, o = at(minor, q), l = at(bright, q); for (let i = 0; i <= 22; i++) { const u = i / 11 - 1, p = Track.point(q, u * W), h = y - 2.4 * (1 - u * u); if (i % 2) o.add(shape('pennant', () => new T.ConeGeometry(0.62, 1.5, 3).rotateX(Math.PI)), CARNIVAL[(i >> 1) % 3], [p.x, p.y + h - 0.7, p.z], [0, c.h, 0], [1, 1, 0.3]); else l.ball(CARNIVAL[(i >> 1) % 3], [p.x, p.y + h, p.z], 0.24, 5, 4); }
  }
  { // an iron arch over the start, and a brass band on a stand either side of it
    const c = Track.at(3), W = c.half + 1.5, o = new Batch(), l = new Batch(); for (const e of [-1, 1]) { o.cyl(IRON, [e * W, 4.2, 0], 0.32, 8.6, { sides: 8 }).cyl('#ffc931', [e * W, 8.7, 0], 0.55, 0.5, { sides: 8 }).cyl(IRON, [e * W, 0.5, 0], 0.8, 1.2, { top: 0.5, sides: 8 }); l.ball(LAMP, [e * W, 9.5, 0], 0.62, 8, 6); }
    for (let i = 0; i < 24; i++) { const f = k => { const u = k / 12 - 1; return [u * W, 8.6 + 4.2 * Math.sqrt(Math.max(0, 1 - u * u))]; }, [x0, y0] = f(i), [x1, y1] = f(i + 1), len = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0); for (const k of [0, 1.1]) o.box(IRON, [(x0 + x1) / 2, (y0 + y1) / 2 - k, 0], [len + 0.1, 0.24, 0.24], [0, 0, a]); o.box(IRON, [x0, y0 - 0.55, 0], [0.12, 1.1, 0.12]); l.ball(CARNIVAL[i % 3], [x0, y0 + 0.3, 0], 0.24, 6, 5); }
    at(near, 3).stamp(o, c.x, c.y, c.z, c.h); at(bright, 3).stamp(l, c.x, c.y, c.z, c.h); for (const e of [-1, 1]) { const p = Track.point(3, e * W); halo(p.x, p.y + 9.5, p.z, 6); }
    const sign = texture(canvas(1024, 200, (g, w, h) => { g.fillStyle = '#3b1f5c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffc931'; g.lineWidth = 14; g.strokeRect(11, 11, w - 22, h - 22); g.fillStyle = '#ffe9a8'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, 'GASLIGHT BAYOU', w / 2, h / 2 + 5, 112, w - 100); }), renderer), skin = new T.MeshBasicMaterial({ map: sign });
    for (const k of [0, 1]) { const m = new T.Mesh(new T.PlaneGeometry(13, 2.5), skin), z = k ? 0.3 : -0.3; m.position.set(c.x + Math.sin(c.h) * z, c.y + 10.4, c.z + Math.cos(c.h) * z); m.rotation.y = c.h + (k ? 0 : Math.PI); group.add(m); }
  }
  const band = [];
  for (const side of [1, -1]) {
    const s = 24, p = Track.point(s, side * (Track.at(s).half + 3)), stand = new Batch().box('#7a3fc0', [0, 0.45, 0], [11, 0.9, 3.4]).box('#ffc931', [0, 0.95, 0], [11.2, 0.14, 3.6]), h = p.h - side * Math.PI / 2; at(near, s).stamp(stand, p.x, p.y + 0.1, p.z, h);
    for (let i = 0; i < 5; i++) {
      const P = new Kit.Parts(), skin = SKIN[(i * 2 + (side > 0 ? 1 : 0)) % 5], G = '#ffc93a'; P.cyl('#2a2740', [0, 0.45, 0], 0.34, 0.36, 0.9, [0, 0, 0], 10).cyl('#ffffff', [0, 1.35, 0], 0.4, 0.44, 1, [0, 0, 0], 10).ball(skin, [0, 2.25, 0], 0.42).cyl('#2a2740', [0, 2.62, 0], 0.4, 0.42, 0.24, [0, 0, 0], 12).box('#ffc931', [0, 2.55, 0.4], [0.5, 0.06, 0.3], 0.02); for (const e of [-1, 1]) P.ball('#1a1430', [e * 0.15, 2.32, 0.38], 0.05).tube('#ffffff', [[e * 0.4, 1.7, 0], [e * 0.6, 1.4, 0.4], [e * 0.18, 1.7, 0.75]], 0.13);
      if (i === 0) P.ring(G, [0, 1.8, 0.1], 0.75, 0.16, [0.2, 0.3, 0]).cone(G, [0.45, 3.1, 0.2], 0.85, 1.1, [Math.PI, 0, 0]); else if (i === 2) P.cyl('#d8324a', [0, 1.35, 0.85], 0.8, 0.8, 0.55, [Math.PI / 2, 0, 0]).cyl('#fff6e4', [0, 1.35, 1.14], 0.74, 0.74, 0.06, [Math.PI / 2, 0, 0]); else P.cyl(G, [0, 2.08, 1.15], 0.07, 0.07, 1.4, [Math.PI / 2, 0, 0], 8).cone(G, [0, 2.08, 1.95], 0.42, 0.7, [-Math.PI / 2, 0, 0]).box(G, [0, 1.9, 1], [0.16, 0.34, 0.5], 0.05);
      const m = P.build(), x = -4 + i * 2; m.position.set(p.x + Math.cos(h) * x, p.y + 1.1, p.z - Math.sin(h) * x); m.rotation.order = 'YXZ'; m.rotation.y = h; m.userData.y = m.position.y; m.userData.h = h; group.add(m); band.push(m);
    }
    claim(p.x, p.z, 3);
  }

  /* The crowd on the pavements */
  const fans = [new Batch(), new Batch()];
  for (const [a, b, n] of [[2090, 2500, 230], [2500, L + 60, 60], [100, 300, 40]]) for (let i = 0; i < n; i++) {
    const s = rnd(a, b) % L, side = pick([1, -1]), p = Track.point(s, side * (Track.at(s).half + rnd(1.3, 2.9))); if (inDoorway(s) || s > 14 && s < 33) continue; const f = fans[i % 2], c = pick([...CARNIVAL, '#ff6fae', '#3fb6c9']), skin = pick(SKIN), k = rnd(0.85, 1.1), h = p.h - side * Math.PI / 2, o = new Batch().cyl(c, [0, 0.75, 0], 0.42, 1.3, { top: 0.55, sides: 6 }).ball(skin, [0, 1.72, 0], 0.36, 6, 5);
    for (const e of [-1, 1]) if (rnd() < 0.7) o.cyl(skin, [e * 0.42, 1.65, 0.05], 0.09, 0.9, { sides: 4, r: [0, 0, -e * 0.35] }); for (const e of [-1, 1]) o.ball('#1a1430', [e * 0.13, 1.78, 0.33], 0.06, 4, 3); if (rnd() < 0.5) o.cyl(pick(CARNIVAL), [0, 2.1, 0], 0.3, 0.45, { top: 0.1, sides: 5 }); f.stamp(o, p.x, p.y + 0.1, p.z, h, k);
  }
  const crowd = fans.map(f => { const m = trim(f.mesh(Kit.toon)); group.add(m); return m; });
  /* The halls floats and streetcars come out of */
  Track.routes.forEach((r, k) => { for (const s of [r.from, r.to]) for (const e of k ? [-1, 1] : [1]) { const c = Track.at(s), p = Track.point(s, e * (c.half + 8.5)), o = new Batch(), paint = k ? '#7a3fc0' : '#3f7a5c'; for (const x of [-3.7, 3.7]) o.box(paint, [x, 3.6, 0], [0.7, 8, 17]); o.box(paint, [0, 8, 0], [8.1, 1.6, 17]).add(prism(), '#5a4a68', [0, 8.7, 0], [0, 0, 0], [9, 2.6, 18]).box('#1a1430', [0, 3.6, (s === r.from ? -1 : 1) * r.way * (r.way > 0 ? 8 : -8) * r.way], [7, 7.6, 0.4]).box('#ffc931', [0, 7.3, 8.6], [6.4, 0.5, 0.3]).box('#ffc931', [0, 7.3, -8.6], [6.4, 0.5, 0.3]); const l = new Batch(); for (const z of [-8.75, 8.75]) { for (let i = 0; i <= 8; i++) for (const x of [-3.3, 3.3]) l.ball(CARNIVAL[i % 3], [x, 0.6 + i * 0.8, z], 0.2, 5, 4); for (let i = 1; i < 8; i++) l.ball(CARNIVAL[i % 3], [-3.3 + i * 0.83, 7.3, z], 0.2, 5, 4); l.add(shape('star5', () => { const q = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, k = i % 2 ? 0.42 : 1; q[i ? 'lineTo' : 'moveTo'](Math.sin(a) * k, Math.cos(a) * k); } return new T.ShapeGeometry(q); }), '#ffe08a', [0, 9.4, z + (z > 0 ? 0.4 : -0.4)], [0, z > 0 ? 0 : Math.PI, 0], 0.9); }
    for (const x of [-4.1, 4.1]) for (let i = 0; i < 5; i++) o.box('#ffc931', [x, 3.8, -6.4 + i * 3.2], [0.1, 6.4, 0.35]); at(bright, s).stamp(l, p.x, p.y, p.z, c.h); at(near, s).stamp(o, p.x, p.y, p.z, c.h); } });

  /* ---------- live oaks with hanging moss, and bald cypress ---------- */
  const moss = (b, x, y, z, k = 1) => { for (let i = 0; i < 3; i++) b.cyl(pick(['#8fa08a', '#7a8f7c', '#a3ae98']), [x + rnd(-0.6, 0.6) * k, y - rnd(1, 1.6) * k, z + rnd(-0.6, 0.6) * k], 0.06, rnd(2, 3.4) * k, { top: 6, sides: 4, open: true }); };
  const oaks = [0, 1].map(() => { const b = new Batch().cyl('#5d4a44', [0, 2.4, 0], 0.95, 5, { top: 0.7, sides: 7 }); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + rnd(-0.3, 0.3), r = rnd(3.4, 4.8), x = Math.cos(a) * r, z = Math.sin(a) * r; b.box('#5d4a44', [x / 2, 5.6, z / 2], [r * 1.1, 0.6, 0.6], [0, -a, 0.35]).ball(pick(['#3f7a4a', '#356b46', '#4c8a4e']), [x, rnd(7.4, 8.6), z], [rnd(2.8, 3.6), rnd(1.6, 2.1), rnd(2.8, 3.6)], 8, 5); moss(b, x * 1.15, 6.9, z * 1.15); if (i % 2) moss(b, x * 0.7, 6.8, z * 0.7); } return b.ball('#468250', [0, 9.4, 0], [3.8, 2, 3.8], 8, 5); });
  const cypress = [0, 1, 2].map(k => { const h = 17 + k * 2.5, b = new Batch().cyl('#7a6a62', [0, h / 2, 0], 0.95, h, { top: 0.4, sides: 7 }).cyl('#6a5a54', [0, 1, 0], 1.9, 3.2, { top: 0.45, sides: 7 }); for (let i = 0; i < 5; i++) { const a = i * TAU / 5; b.cyl('#6a5a54', [Math.cos(a) * 1.5, 0.3, Math.sin(a) * 1.5], 0.5, 2.6, { top: 0.2, sides: 5, r: [Math.sin(a) * -0.4, 0, Math.cos(a) * 0.4] }); } for (let i = 0; i < 7; i++) { const a = i * 2.4, y = h * 0.62 + i * h * 0.062, r = 5.2 - i * 0.45, x = Math.cos(a) * r * 0.6, z = Math.sin(a) * r * 0.6; b.ball(pick(['#4a7a5a', '#3f6b52', '#5a8a5e']), [x, y, z], [r * 0.62, 1.1, r * 0.62], 7, 4); moss(b, x * 1.35, y - 0.3, z * 1.35, 1.3); } return b; });
  const plant = (src, x, z, r, scale, clear = 2, y0) => { const q = nearest(x, z); if (q.dist < q.half + clear || !free(x, z, r) || !offLane(x, z, 1.5) || inside([1090, 1270], q.s) && q.dist < 30) return false; const y = y0 ?? land.y(x, z); claim(x, z, r); at(q.dist < q.half + 20 ? near : far, q.s).stamp(src, x, y - 0.2, z, rnd(0, TAU), scale, shade(0.85, 1.12)); return true; };
  for (const side of [1, -1]) for (let s = 336; s < 640; s += 21) if (!inDoorway(s)) { const p = Track.point(s, side * (Track.at(s).half + 6.4)); plant(oaks[(s / 21 | 0) % 2], p.x, p.z, 1.5, 1.12, 4); }
  for (let i = 0; i < 80; i++) { const s = rnd(650, 1090), p = Track.point(s, pick([1, -1]) * (Track.at(s).half + rnd(9, 60))); if (channel(p.x, p.z) > 8) plant(pick(oaks), p.x, p.z, 5, rnd(0.8, 1.2), 7); }
  // cypress: solid ones among the ways, then a wall of them either side, leaning in over the water
  Track.posts.forEach((p, i) => { at(near, p.s).stamp(cypress[i % 3], p.x, p.y - 0.2, p.z, i * 1.3, 0.95); claim(p.x, p.z, 3); });
  for (let i = 0; i < 230; i++) { const s = rnd(1290, 1945), p = Track.point(s, pick([1, -1]) * (Track.at(s).half + 3 + rnd() ** 1.7 * 85)); plant(pick(cypress), p.x, p.z, rnd(2.4, 4), rnd(0.8, 1.35), 2.6, Math.max(0, land.y(p.x, p.z))); }
  for (let i = 0; i < 170; i++) { const a = rnd(0, TAU), x = LAGOON.x + Math.cos(a) * rnd(205, 260), z = LAGOON.z + Math.sin(a) * rnd(108, 160); plant(pick([...cypress, ...oaks]), x, z, 5, rnd(0.7, 1.1), 14); }
  const reed = new Batch(); for (let i = 0; i < 9; i++) { const x = rnd(-0.9, 0.9), z = rnd(-0.9, 0.9), h = rnd(1.4, 2.6); reed.cyl('#6f8f4a', [x, h / 2, z], 0.06, h, { sides: 3 }); if (i % 2) reed.cyl('#7a4a30', [x, h, z], 0.14, 0.6, { sides: 5 }); }
  const pad = new Batch().cyl('#3f8a4a', [0, 0, 0], 0.9, 0.06, { sides: 8 }).cyl('#4f9c55', [1.4, 0, 0.6], 0.65, 0.06, { sides: 8 }).ball('#ff9ccf', [0.1, 0.25, 0], [0.3, 0.26, 0.3], 6, 4).ball('#ffe08a', [0.1, 0.42, 0], 0.12, 4, 3);
  for (let i = 0; i < 230; i++) { const s = rnd(1380, 1860), d = rnd(-38, 38); if (field.trailEdge(s, d) < 1.4 || Track.posts.some(p => Math.hypot(p.s - s, p.d - d) < 3)) continue; const p = Track.point(s, d); at(minor, s).stamp(i % 3 ? pad : reed, p.x, p.y + 0.06, p.z, rnd(0, TAU), rnd(0.8, 1.4)); }
  // piles and lanterns along the boardwalks
  for (const k of [0, 2]) for (let s = 1372, i = 0; s < 1866; s += 9, i++) for (const e of [-1, 1]) { const d = field.trail(k, s) + e * (field.path + 0.5), others = [0, 2].filter(q => q !== k); if (others.some(q => Math.abs(d - field.trail(q, s)) < field.path + 1) || Math.abs(field.trail(k, s)) < 9.5) continue; const p = Track.point(s, d); at(minor, s).cyl('#6a4a36', [p.x, Track.at(s).y + 0.5, p.z], 0.2, 2, { sides: 5 }); if ((i + (e > 0 ? 2 : 0)) % 4 === 0) { at(bright, s).ball(LAMP, [p.x, Track.at(s).y + 1.8, p.z], 0.3, 6, 4); halo(p.x, Track.at(s).y + 1.9, p.z, 3.2, k ? '#5fd08a' : '#ff9c3a'); } }

  /* ---------- the cemetery ---------- */
  const tombs = [0, 1, 2, 3].map(k => { const b = new Batch(), c = ['#efe8e0', '#dcd4d8', '#e8d8cc', '#d2d6de'][k], h = [3, 4, 2.4, 5][k], w = [2.6, 3, 3.4, 2.4][k]; b.box('#b8aeb0', [0, 0.2, 0], [w + 0.6, 0.7, 4]).box(c, [0, h / 2 + 0.3, 0], [w, h, 3.4]).box('#fbf6ee', [0, h + 0.4, 0], [w + 0.5, 0.35, 3.9]).add(prism(), c, [0, h + 0.5, 0], [0, 0, 0], [w + 0.2, 1.1, 3.6]).add(arch(), '#8a7f90', [0, 0.6, 1.73], [0, 0, 0], [w * 0.55, h * 0.72, 1]); if (k % 2) b.cyl('#fbf6ee', [0, h + 1.9, 0], 0.3, 0.9, { top: 1.6, sides: 7 }).ball('#ff9ccf', [0, h + 2.5, 0], [0.6, 0.4, 0.6], 6, 4); else b.ball('#fbf6ee', [0, h + 2, 0], 0.42, 7, 5); return b; });
  const tomb = (s, d, ry) => { const p = Track.point(s, d), q = nearest(p.x, p.z); if (q.dist < q.half + 2.9 || !free(p.x, p.z, 1.9) || !offLane(p.x, p.z, 2.4)) return; claim(p.x, p.z, 1.9); const y = Math.max(land.y(p.x, p.z), p.y - 0.8), k = Math.floor(rnd(0, 4)), g = rnd(0.9, 1.15); at(near, s).stamp(tombs[k], p.x, y, p.z, p.h + ry, g, shade(0.88, 1.05)); if (rnd() < 0.4) { const x = p.x + Math.sin(p.h + ry) * 2.3, z = p.z + Math.cos(p.h + ry) * 2.3; at(bright, s).cyl(LAMP, [x, y + 0.7, z], 0.12, 0.5, { sides: 5 }); halo(x, y + 1, z, 1.8); } };
  for (let s = 650; s < 1035; s += 4.6) for (const side of [1, -1]) for (const out of [3.6, 9.4, 15.4, 21.4, 27]) if (rnd() < (out < 10 ? 0.93 : 0.7)) tomb(s + rnd(-0.4, 0.4), side * (Track.at(s).half + out + (side > 0 && alley.d[Track.at(s).i] > 0 && out > 5 ? 3 : 0)), -side * Math.PI / 2);
  { // the gate
    const s = 668, c = Track.at(s), o = new Batch(), W = c.half + 1.2; for (const e of [-1, 1]) o.box('#e4dbd0', [e * W, 3.6, 0], [1.8, 7.4, 1.8]).ball('#fbf6ee', [e * W, 8, 0], 0.9, 8, 6); for (let i = 0; i <= 20; i++) { const u = i / 10 - 1; o.box(IRON, [u * W, 7 + 2.6 * (1 - u * u), 0], [0.14, 2.2, 0.14]); if (i) { const v = (i - 1) / 10 - 1, y0 = 8 + 2.6 * (1 - v * v), y1 = 8 + 2.6 * (1 - u * u); for (const k of [0, -1.8]) o.box(IRON, [(u + v) / 2 * W, (y0 + y1) / 2 + k, 0], [W / 10 + 0.1, 0.18, 0.18], [0, 0, Math.atan2(y1 - y0, W / 10)]); } } at(near, s).stamp(o, c.x, c.y, c.z, c.h);
  }

  /* ---------- the paddle steamer ---------- */
  const boat = Track.at(1179), wheels = [], smokeAt = [];
  {
    const o = new Batch(), l = new Batch(), W = 15.2, H = 60; const y = boat.y; // local: z along the road, x to its left, 0 at deck height
    o.box('#fff6ea', [0, -3.4, 0], [30, 6, 2 * H]).box('#c62f45', [0, -7.3, 0], [30.6, 3.6, 2 * H + 1]).box('#ffc931', [0, -0.75, 0], [30.7, 0.5, 2 * H + 0.8]);
    for (const e of [-1, 1]) {
      for (let z = -48; z <= 48; z += 8) { o.cyl('#ffffff', [e * 12.6, 4.4, z], 0.24, 8.8, { sides: 6 }); for (const k of [-1, 1]) o.box('#ffffff', [e * 12.6, 7.9, z + k * 0.9], [0.14, 0.14, 2], [k * 0.8, 0, 0]); l.ball(LAMP, [e * 11.6, 7.9, z + 4], 0.34, 6, 5); }
      o.box('#ffffff', [e * W, 10.4, 0], [0.16, 0.16, 100]).box('#ffffff', [e * W, 9.8, 0], [0.1, 0.1, 100]); for (let z = -50; z <= 50; z += 2) o.box('#ffffff', [e * W, 9.7, z], [0.14, 1.4, 0.14]);
      for (let z = -49; z <= 49; z += 3.5) l.ball(CARNIVAL[Math.abs(z / 3.5 | 0) % 3], [e * (W + 0.1), 8.7, z], 0.26, 5, 4);
      o.cyl('#c62f45', [e * 19.6, 2, 6], 9.6, 5.4, { sides: 22, r: [0, 0, Math.PI / 2], open: true });
      o.cyl('#ffffff', [e * 9.5, 20, -46], 1.5, 24, { sides: 12 }).cyl('#c62f45', [e * 9.5, 24, -46], 1.62, 1.2, { sides: 12 }).cyl('#c62f45', [e * 9.5, 27, -46], 1.62, 1.2, { sides: 12 }).cyl('#2a2740', [e * 9.5, 33, -46], 1.7, 3, { top: 1.9, sides: 12 }); smokeAt.push([e * 9.5, 35, -46]);
      for (let i = 0; i < 10; i++) { const a = i * TAU / 10; o.box('#ffc931', [e * 9.5 + Math.cos(a) * 3.1, 34.9, -46 + Math.sin(a) * 3.1], [0.5, 1.6, 0.5]); }
      for (let z = -44; z <= 40; z += 4) { l.box(pick(WINDOW), [e * 11.04, 11.4, z], [0.1, 2.2, 1.9]); if (z < 26) l.box(pick(WINDOW), [e * 8.04, 16, z], [0.1, 1.9, 1.8]); }
      for (let i = 0; i < 8; i++) l.ball(CARNIVAL[i % 3], [e * (1.2 + i * 1.9), 8.75 - 0.5 * Math.sin(i / 7 * Math.PI), -52], 0.3, 6, 5);
      l.box('#ffd27a', [e * 9.6, 11.4, -47.6], [1.6, 2.4, 0.1]); for (const x of [2, 5.6]) l.box('#ffd27a', [e * x, 16, -42.1], [2, 2.1, 0.1]);
    }
    // three white decks, each a step in from the one below, and the pilot house on top
    o.box('#f7ead8', [0, 8.95, 0], [31, 0.5, 104]).box('#ffffff', [0, 11.4, -2], [22, 4.6, 91]).box('#c62f45', [0, 13.8, -2], [26, 0.5, 96]).box('#ffffff', [0, 15.9, -8], [16, 3.9, 68]).box('#c62f45', [0, 18, -8], [19, 0.5, 72]).box('#ffffff', [0, 20.2, -30], [8, 4, 9]).add(hip(), '#c62f45', [0, 23.3, -30], [0, 0, 0], [10, 2.4, 11]).ball('#ffc931', [0, 25, -30], 0.7, 8, 6);
    l.box('#ffe3a0', [0, 20.6, -34.55], [6.4, 2, 0.1]).box('#ffe3a0', [0, 20.6, -25.45], [6.4, 2, 0.1]); for (const x of [-4.05, 4.05]) l.box('#ffe3a0', [x, 20.6, -30], [0.1, 2, 7]);
    for (const [y, w, z0, z1] of [[14.3, 12.8, -49, 45], [18.5, 9.4, -43, 27]]) for (const e of [-1, 1]) { o.box('#ffffff', [e * w, y + 0.9, (z0 + z1) / 2], [0.14, 0.14, z1 - z0]); for (let z = z0; z <= z1; z += 3) o.box('#ffffff', [e * w, y + 0.4, z], [0.12, 1, 0.12]); for (let x = -w; x <= w; x += 1.6) o.box('#ffffff', [x, y + 0.4, z0], [0.12, 1, 0.12]); o.box('#ffffff', [0, y + 0.9, z0], [w * 2, 0.14, 0.14]); }
    for (let z = -48; z <= 48; z += 8) { o.box('#c98a5c', [0, 8.45, z], [25, 0.5, 0.6]); l.ball('#ffe3a0', [0, 7.9, z + 4], 0.42, 7, 5); for (let i = 1; i < 6; i++) for (const e of [-1, 1]) l.ball(CARNIVAL[i % 3], [e * i * 2.1, 8.1 - 0.35 * Math.sin(i / 6 * Math.PI), z], 0.17, 5, 4); }
    at(near, 1179).stamp(o, boat.x, y, boat.z, boat.h); at(bright, 1179).stamp(l, boat.x, y, boat.z, boat.h);
    const world = (x, yy, z) => ({ x: boat.x + Math.cos(boat.h) * x + Math.sin(boat.h) * z, y: y + yy, z: boat.z - Math.sin(boat.h) * x + Math.cos(boat.h) * z });
    for (const e of [-1, 1]) { const p = world(e * 9.5, 12, -53); halo(p.x, p.y, p.z, 7); } for (let z = -44; z <= 52; z += 16) { const p = world(0, 7.8, z); halo(p.x, p.y, p.z, 5); }
    for (const e of [-1, 1]) for (let z = -44; z <= 52; z += 16) { const p = world(e * 11.6, 7.9, z); halo(p.x, p.y, p.z, 4.4); }
    const wheel = new Batch(); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; wheel.box('#ffc931', [0, Math.sin(a) * 4.4, Math.cos(a) * 4.4], [0.4, 0.4, 9], [-a, 0, 0]).box('#ff5f6e', [0, Math.sin(a) * 8.4, Math.cos(a) * 8.4], [4.8, 0.3, 2], [-a, 0, 0]); }
    for (const e of [-1, 1]) { const m = wheel.mesh(Kit.toon), p = world(e * 25, 0, 6); m.position.set(p.x, p.y - 1, p.z); m.rotation.order = 'YXZ'; m.rotation.y = boat.h; group.add(m); wheels.push(m); }
    for (let i = 0; i < 2; i++) { const q = smokeAt[i]; smokeAt[i] = world(...q); }
    // the name over the way in
    const sign = texture(canvas(1024, 160, (g, w, h) => { g.fillStyle = '#5a1f7c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffc931'; g.lineWidth = 12; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = '#ffe9a8'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, 'THE MUDBUG QUEEN', w / 2, h / 2 + 4, 96, w - 90); }), renderer);
    const p = world(0, 11.5, -52.6), m = new T.Mesh(new T.PlaneGeometry(16.6, 3.6), new T.MeshBasicMaterial({ map: sign })); m.position.set(p.x, p.y, p.z); m.rotation.y = boat.h + Math.PI; group.add(m);
  }

  /* Giant alligators asleep across the mud bank; the back is part of the ground, head and tail lie either side of it */
  field.backs.forEach(([s, d], k) => {
    const p = Track.point(s, d), y = Track.at(s).y, h = p.h + (k % 2 ? 1 : -1) * Math.PI / 2, o = new Batch(), G = '#3f8a45', B = '#58a854'; // head towards the side
    o.ball(G, [0, 0.4, 8.6], [2.4, 1.5, 2.6], 10, 6).ball(B, [0, 0.35, 12.2], [1.7, 0.85, 3.2], 10, 6).ball(G, [0, 0.8, 14.6], [0.9, 0.5, 0.7], 7, 5);
    for (const e of [-1, 1]) { o.ball(B, [e * 1.25, 1.9, 9.6], 0.75, 8, 6).box('#1f3a24', [e * 1.25, 1.85, 10.32], [0.9, 0.12, 0.1]).ball(G, [e * 5.8, 0.2, 4], [1.6, 0.7, 1], 7, 5).ball(G, [e * 5.8, 0.2, -4], [1.6, 0.7, 1], 7, 5); for (let i = 0; i < 4; i++) o.cyl('#fff6e4', [e * 1.45, 0.2, 10.6 + i], 0.16, 0.5, { top: 0.1, sides: 4 }); }
    for (let i = 0; i < 6; i++) o.ball(i % 2 ? G : B, [Math.sin(i * 0.5) * 1.6, 0.35, -8 - i * 1.7], [2.3 - i * 0.33, 1.2 - i * 0.16, 1.5], 8, 5); o.cyl('#7a3fc0', [0, 3, 8.4], 1.25, 2.2, { top: 0.15, sides: 8, r: [-0.5, 0, 0] }).ball('#ffc931', [0, 4, 7.7], 0.42, 6, 5).cyl('#fff6e4', [0, 2.05, 8.8], 1.4, 0.5, { sides: 9, r: [-0.3, 0, 0] });
    at(near, s).stamp(o, p.x, y, p.z, h);
  });

  /* Bonfires of stacked logs along the levees */
  const pyres = []; for (const [s, e] of [[1918, 1], [1944, -1], [1972, 1], [2000, -1], [2030, 1], [1296, -1], [1306, 1]]) { const p = Track.point(s, e * (Track.at(s).half + 9)), y = p.y - 3.2, o = new Batch(); for (let i = 0; i < 9; i++) { const a = i * TAU / 9; o.cyl(i % 2 ? '#6a4a36' : '#7d5a40', [Math.cos(a) * 1.7, 3.4, Math.sin(a) * 1.7], 0.3, 7.6, { sides: 5, r: [-Math.sin(a) * 0.42, 0, Math.cos(a) * 0.42] }); } at(near, s).stamp(o, p.x, y, p.z); pyres.push({ x: p.x, y: y + 0.6, z: p.z, i: pyres.length }); halo(p.x, y + 4, p.z, 13, '#ff7a24'); }
  const tongues = new T.InstancedMesh(new T.ConeGeometry(1, 1, 7).translate(0, 0.5, 0), new T.MeshBasicMaterial(), pyres.length * 4); tongues.frustumCulled = false; group.add(tongues); for (let i = 0; i < pyres.length * 4; i++) tongues.setColorAt(i, tint.set(['#ff6a1f', '#ff9a2e', '#ffc93f', '#fff0a8'][i % 4]));
  const burn = t => { const m = new T.Matrix4(); pyres.forEach((p, n) => { for (let k = 0; k < 4; k++) { const a = k * 2.1 + n, w = [2.3, 1.7, 1.2, 0.7][k], h = [6.4, 8, 6, 4][k] * (0.85 + 0.22 * Math.sin(t * (7 + k) + n * 2 + k)); m.makeScale(w, h, w).setPosition(p.x + Math.cos(a) * 0.35, p.y, p.z + Math.sin(a) * 0.35); tongues.setMatrixAt(n * 4 + k, m); } }); tongues.instanceMatrix.needsUpdate = true; fit(tongues, 10); };

  /* Things on the horizon */
  for (let i = 0; i < 26; i++) { const x = rnd(-300, 520), z = -rnd(480, 640), h = rnd(20, 78), w = rnd(16, 30); far[i % 3].box('#4a3f70', [x, h / 2, z], [w, h, w]); for (let k = 0; k < h / 5; k++) bright[i % 3].box(pick(WINDOW), [x + rnd(-w / 2.4, w / 2.4), rnd(4, h - 3), z + w / 2 + 0.1], [1.6, 1.8, 0.1]); }

  const glow = new T.MeshBasicMaterial({ vertexColors: true }), cull = [];
  for (const [list, skin, casts, reach] of [[near, Kit.toon, true, 430], [far, Kit.toon, false, 700], [bright, glow, false, 520], [minor, Kit.toon, false, 230]]) for (const b of list) if (b.size) { const m = b.mesh(skin, casts); m.geometry.computeBoundingSphere(); group.add(trim(m)); cull.push([m, reach]); }
  glows(halos); { const flies = []; for (let i = 0; i < 260; i++) { const s = rnd(1330, 1920), p = Track.point(s, rnd(-48, 48)); flies.push({ x: p.x, y: 1.6 + rnd(0.6, 6), z: p.z, r: 0.9, c: '#d8ff6a' }); } glows(flies, true); }

  /* Mist lying between the tombs and over the shallows */
  const veils = (() => {
    const list = []; for (let i = 0; i < 150; i++) { const wet = i % 3 === 0, s = wet ? rnd(1370, 1870) : rnd(670, 1040), side = pick([1, -1]), p = Track.point(s, wet ? rnd(-42, 42) : side * (Track.at(s).half + rnd(-3, 24))); list.push(p.x, Track.at(s).y + rnd(0.8, 2), p.z); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(list, 3));
    const o = new T.Points(g, new T.ShaderMaterial({ uniforms: { time, haze }, transparent: true, depthWrite: false,
      vertexShader: 'uniform float time; varying float a; void main(){ vec3 q = position; float k = q.x * .7 + q.z * .3; q.x += sin(time * .22 + k) * 5.; q.z += cos(time * .17 + k) * 5.; vec4 p = modelViewMatrix * vec4(q, 1.); float far = -p.z; a = smoothstep(7., 24., far) * smoothstep(130., 60., far) * (.6 + .4 * sin(time * .4 + k)); gl_PointSize = min(460., 9000. / max(far, 1.)); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform vec3 haze; varying float a; void main(){ vec2 q = (gl_PointCoord - .5) * vec2(2., 4.4); float r = 1. - length(q); if (r <= 0. || a < .01) discard; gl_FragColor = vec4(haze * 1.25 + .05, a * r * .42); \n#include <colorspace_fragment>\n}' })); o.frustumCulled = false; group.add(o); return o;
  })();

  /* ---------- things that move ---------- */
  const hulls = {}, live = [], where = {};
  function figure(P, x, y, z, c, skin, arm) { P.cyl(c, [x, y + 0.6, z], 0.3, 0.45, 1.2, [0, 0, 0], 8).ball(skin, [x, y + 1.5, z], 0.38).cone('#ffc931', [x, y + 2.05, z], 0.3, 0.6, [0, 0, 0], 6); if (arm) for (const e of [-1, 1]) P.cyl(skin, [x + e * 0.5, y + 1.4, z], 0.1, 0.1, 0.9, [0, 0, -e * 0.6], 6); }
  const FLOATS = {
    gator(P) { P.ball('#3fa050', [0, 3.4, 0], [1.7, 1.3, 3]).ball('#58c060', [0, 3.6, 3.4], [1.2, 0.7, 1.7]); for (const e of [-1, 1]) P.ball('#ffffff', [e * 0.7, 4.6, 2.2], 0.5).ball('#1a1430', [e * 0.75, 4.65, 2.62], 0.22); P.cyl('#2a1f4c', [0, 5.6, 1.4], 0.8, 0.8, 1.4, [0, 0, 0], 12).cyl('#2a1f4c', [0, 4.95, 1.4], 1.4, 1.4, 0.15, [0, 0, 0], 12); },
    jester(P) { P.ball('#ffe0bd', [0, 4.4, 0.6], [1.7, 1.9, 1.5]).ball('#ff6f7f', [0, 4.2, 2.1], 0.34); for (const [e, c] of [[-1, '#8a3fd1'], [1, '#22b066']]) P.ball('#1a1430', [e * 0.65, 4.8, 1.95], [0.22, 0.34, 0.15]).tube(c, [[e * 0.6, 5.6, 0.5], [e * 1.6, 7, 0.4], [e * 2.4, 5.9, 0.4]], 0.9, 0.2).ball('#ffc931', [e * 2.4, 5.6, 0.4], 0.36); },
    crown(P) { P.cyl('#ffc931', [0, 3.6, 0.4], 2.1, 1.9, 1.8, [0, 0, 0], 16); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; P.cone('#ffc931', [Math.cos(a) * 1.9, 5.3, 0.4 + Math.sin(a) * 1.9], 0.5, 1.9, [0, 0, 0], 6).ball(CARNIVAL[i % 2], [Math.cos(a) * 1.9, 6.3, 0.4 + Math.sin(a) * 1.9], 0.3); } P.ball('#8a3fd1', [0, 4.5, 0.4], [1.6, 1.5, 1.6]); },
    pelican(P) { P.ball('#fff6e4', [0, 3.6, -0.4], [1.5, 1.6, 2.2]).ball('#fff6e4', [0, 5.6, 1.2], 0.95).cone('#ffa53a', [0, 5.1, 3], 0.7, 3, [Math.PI / 2 + 0.2, 0, 0], 10); for (const e of [-1, 1]) P.ball('#1a1430', [e * 0.6, 5.9, 1.85], 0.2).ball('#d9cfe8', [e * 1.6, 3.9, -0.6], [0.35, 1.1, 1.9]); P.ring('#22b066', [0, 4.6, 0.9], 1, 0.2, [Math.PI / 2.4, 0, 0]); },
    moon(P) { P.ring('#ffe08a', [0, 5, 0.4], 1.7, 0.75, [0, 0, 2.2], 4.2); for (let i = 0; i < 6; i++) P.ball(['#ffffff', '#ffc931'][i % 2], [Math.cos(i) * 2, 3.4 + (i % 3) * 1.3, -2 + i * 0.7], 0.28); P.ball('#8fa8ff', [0, 2.9, 0], [2, 0.7, 3.2]); },
    gumbo(P) { P.cyl('#3a3550', [0, 3.6, 0.3], 2, 1.7, 2.4, [0, 0, 0], 16).cyl('#c46a2a', [0, 4.75, 0.3], 1.85, 1.85, 0.2, [0, 0, 0], 16).ball('#ff4b3e', [0.6, 5, 0.7], [0.5, 0.5, 0.9]).ball('#58c060', [-0.7, 4.95, 0], 0.4).ball('#ffe3a0', [0, 5, -0.6], 0.45).cyl('#d9a05a', [1, 6, -0.4], 0.14, 0.14, 3, [0.3, 0, -0.3], 6); },
  };
  function model(car) {
    const P = new Kit.Parts();
    if (car.kind === 'float') {
      const [a, b] = [['#8a3fd1', '#ffc931'], ['#22a060', '#ffc931'], ['#d8328a', '#ffc931']][car.id % 3]; P.box(a, [0, 1.15, 0], [4.5, 1.7, 11.3], 0.3).box(b, [0, 2.1, 0], [4.66, 0.3, 11.5], 0.1); for (let i = 0; i < 8; i++) for (const e of [-1, 1]) P.ball(i % 2 ? b : '#ffffff', [e * 2.25, 1.35, -4.9 + i * 1.4], [0.2, 0.55, 0.62]); for (const x of [-1.5, 0, 1.5]) P.ball(b, [x, 1.4, 5.65], [0.62, 0.55, 0.2]).ball('#ffffff', [x, 1.4, -5.65], [0.62, 0.55, 0.2]);
      FLOATS[car.theme](P); for (const x of [-1.2, 1.2]) figure(P, x, 2.2, -4.6, x > 0 ? '#22b066' : '#8a3fd1', SKIN[car.id % 5], true);
      const g = P.build(), l = new Batch(); for (let i = 0; i < 12; i++) for (const e of [-1, 1]) l.ball(CARNIVAL[i % 3], [e * 2.4, 2.35, -5.4 + i * 0.98], 0.17, 5, 4); for (let i = 0; i < 6; i++) for (const z of [-5.8, 5.8]) l.ball(CARNIVAL[i % 3], [-2 + i * 0.8, 2.35, z], 0.17, 5, 4); g.add(l.mesh(glow)); return g;
    }
    if (car.kind === 'tram') {
      P.box('#2f7a55', [0, 1.7, 0], [3.1, 1.9, 12.3], 0.25).box('#ffe9c4', [0, 3.9, 0], [3.2, 0.7, 12.4], 0.2).box('#a83a3a', [0, 4.5, 0], [2.6, 0.6, 11.6], 0.25).box('#2a2740', [0, 0.6, 0], [2.4, 0.7, 9], 0.1); for (let i = 0; i < 9; i++) for (const e of [-1, 1]) P.box('#8a4a2c', [e * 1.5, 3.1, -5.6 + i * 1.4], [0.16, 1.2, 0.2], 0.04); P.cyl('#2a2740', [0, 5.6, -2.4], 0.07, 0.07, 3.2, [0.7, 0, 0], 6);
      const g = P.build(), l = new Batch().box('#ffd98a', [0, 3.1, 0], [2.8, 1.05, 11.9]).ball('#fff3c0', [0, 2, 6.2], [0.45, 0.45, 0.15], 8, 6); g.add(l.mesh(glow)); return g;
    }
    if (car.kind === 'ghost') {
      const b = new Batch().ball('#ffffff', [0, 2.3, 0], [1.25, 1.45, 1.15], 14, 9).cyl('#eef4ff', [0, 1.25, 0], 1.55, 2, { top: 0.78, sides: 14, open: true }); for (let i = 0; i < 7; i++) { const a = i * TAU / 7; b.ball('#e4ecff', [Math.cos(a) * 1.25, 0.35, Math.sin(a) * 1.25], [0.45, 0.5, 0.45], 7, 5); }
      const m = new T.Mesh(b.geometry(), new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.86, color: '#e2ecff', fog: false })), f = new Batch(); for (const e of [-1, 1]) f.ball('#241a4a', [e * 0.42, 2.55, 1.02], [0.2, 0.32, 0.1], 8, 6).ball('#ff9ccf', [e * 0.75, 2.1, 0.88], [0.24, 0.13, 0.1], 7, 4); f.ball('#241a4a', [0, 1.98, 1.1], [0.24, 0.28, 0.1], 8, 6).cyl(CARNIVAL[car.id % 3], [0, 3.95, 0], 0.55, 1.1, { top: 0.05, sides: 7 }).ball('#ffc931', [0, 4.5, 0], 0.18, 5, 4);
      const g = new T.Group(); g.add(m, new T.Mesh(f.geometry(), glow)); return g;
    }
    // alligators: a swimmer lies low; a lurker comes up jaws first
    const G = '#4a9a4a', B = '#7cc466'; P.ball(G, [0, 0.5, 0], [0.95, 0.6, 1.9]).ball(G, [0, 0.55, 1.9], [0.7, 0.45, 0.8]); for (let i = 0; i < 4; i++) P.ball(G, [Math.sin(i) * 0.25, 0.45, -1.8 - i * 0.7], [0.6 - i * 0.12, 0.38 - i * 0.06, 0.7]).cone('#2f6b35', [0, 1.1, 0.9 - i * 0.75], 0.26, 0.5, [0, 0, 0], 5); for (const e of [-1, 1]) P.ball('#fff6c4', [e * 0.42, 1.05, 1.7], 0.28).ball('#1a1430', [e * 0.44, 1.1, 1.92], 0.13);
    P.ball(B, [0, 0.35, 3], [0.6, 0.2, 1.1]); const body = P.build(), J = new Kit.Parts().ball(G, [0, 0.12, 1.05], [0.62, 0.24, 1.15]); for (const e of [-1, 1]) { J.ball(G, [e * 0.25, 0.32, 1.95], 0.16); for (let i = 0; i < 4; i++) J.cone('#ffffff', [e * 0.45, -0.12, 0.5 + i * 0.42], 0.09, 0.28, [Math.PI, 0, 0], 5); }
    const jaw = J.build(); jaw.position.set(0, 0.5, 2); body.add(jaw); body.userData.jaw = jaw; return body;
  }
  const BUBBLES = 40, bubbles = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({ color: '#d8ffe0', transparent: true, opacity: 0.75 }), BUBBLES), m4 = new T.Matrix4(), none = new T.Matrix4().makeScale(0, 0, 0); bubbles.frustumCulled = false; group.add(bubbles);
  const BEADN = 14, beads = new T.InstancedMesh(new T.OctahedronGeometry(0.24, 1), new T.MeshBasicMaterial(), BEADN * 8), ring = new T.InstancedMesh(new T.RingGeometry(1.7, 2.5, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffd24a', transparent: true, opacity: 0.75, depthWrite: false, ...decal }), 8); for (let i = 0; i < BEADN * 8; i++) beads.setColorAt(i, tint.set(['#ffd24a', '#c07aff', '#4fe08a'][i % 3])); beads.frustumCulled = ring.frustumCulled = false; group.add(beads, ring);
  /* A tram shows one big light in front, a float its two; both have two red ones behind and one above */
  const lights = World.tools.addLights(group, 120), { head, tail } = World.tools.LIGHT, LAMPS = { tram: [[0, 2, 6.4, head], [1.2, 1.5, -6.3, tail], [-1.2, 1.5, -6.3, tail], [0, 4, -6.35, tail]], float: [[1.7, 0.95, 5.85, head], [-1.7, 0.95, 5.85, head], [1.8, 0.95, -5.85, tail], [-1.8, 0.95, -5.85, tail], [0, 2.1, -5.9, tail]] };
  function movers(race, lag, focus, t) {
    const list = race?.traffic || [], now = race ? Math.max(0, race.time + lag / 60) : 0; let nb = 0, nf = 0; lights.start();
    list.forEach((car, i) => {
      if (!car.put) return; const key = car.kind + (car.theme || '') + (car.id % 15); let o = live[i]; if (!o || o.userData.key !== key) { if (o) group.remove(o); o = live[i] = hulls[key] ||= model(car); o.userData.key = key; o.rotation.order = 'YXZ'; group.add(o); }
      const p = Traffic.put(car, now, where), lurker = car.kind === 'lurker'; if (lurker) { const q = Track.point(car.home.s, car.home.d); p.x = q.x; p.z = q.z; }
      const away = focus ? Math.hypot(p.x - focus.x, p.z - focus.z) : 0, hop = car.hop > 0 ? 1 - car.hop / Highway.HOP : 0; o.visible = away < 330; o.traverse(m => { if (m.userData.outline) m.visible = away < 60; else if (m.isMesh && m.material === Kit.toon) m.castShadow = away < 60; });
      const slope = Math.atan2(Track.at(p.s + 3).y - Track.at(p.s - 3).y, 6) * (p.flow < 0 ? -1 : 1);
      if (car.kind === 'ghost') { o.position.set(p.x, p.y + 0.35 + 0.35 * Math.sin(t * 2 + i) + hop * 4, p.z); const look = focus && away < 45 ? Math.atan2(focus.x - p.x, focus.z - p.z) : p.h; o.rotation.set(0, look + hop * 9, 0.08 * Math.sin(t * 1.7 + i)); o.scale.setScalar((1.15 + 0.6 * hop) * (hop > 0.7 ? Math.max(0.01, 1 - (hop - 0.7) / 0.3) : 1)); return; }
      if (car.kind === 'gator') { o.position.set(p.x, p.y - 0.15 + 0.08 * Math.sin(t * 3 + i) - 2.4 * Math.sin(hop * Math.PI), p.z); o.rotation.set(0, p.h + 0.18 * Math.sin(t * 4), 0); o.scale.setScalar(1.15); o.userData.jaw.rotation.x = -0.12 - 0.1 * Math.sin(t * 2); return; }
      if (lurker) {
        const b = Bayou.bite(car, now), S = Bayou.SNAP, up = car.hop > 0 ? 0 : b < 0 ? 0.3 * clamp01((b + S.warn) / 0.4) : b < 0.16 ? 0.3 + 0.7 * b / 0.16 : 1 - smooth(S.bite - 0.35, S.bite, b), y = Track.at(p.s).y;
        o.visible = away < 160 && up > 0.02; const reach = b > 0 ? 1.4 * up : 0; o.position.set(p.x + Math.sin(p.h) * reach, y - 1.9 + up * 2.4, p.z + Math.cos(p.h) * reach); o.rotation.set(-0.35 * up, p.h, 0); o.scale.setScalar(1.35); o.userData.jaw.rotation.x = b < 0 ? -0.1 : -0.95 * Math.abs(Math.cos(b * 6));
        if (b > -S.warn && b < 0.3 && away < 130) for (let k = 0; k < 7 && nb < BUBBLES; k++) { const u = (t * 1.6 + k * 0.37) % 1, a = k * 2.4; const r = 0.22 + 0.3 * u; bubbles.setMatrixAt(nb++, m4.makeScale(r, r, r).setPosition(p.x + Math.sin(p.h) * 0.4 + Math.cos(a) * 1.3, y + 0.1 + u * 1.1, p.z + Math.cos(p.h) * 0.4 + Math.sin(a) * 1.3)); } return;
      }
      const blown = car.toss > 0 && car.wreck ? Math.min(1, (Race.K.WRECK - car.toss) / Traffic.gone) : 0, u = car.toss > 0 && !car.wreck ? 1 - car.toss / Race.K.TOSS : 0; if (blown >= 1) o.visible = false;
      o.position.set(p.x, p.y + 34 * u * (1 - u) + 24 * blown * (1 - blown) + (car.kind === 'float' ? 0.06 * Math.sin(t * 5 + i) : 0), p.z); o.rotation.set(-slope - u * TAU * 2, p.h + blown * 5, car.kind === 'float' ? 0.02 * Math.sin(t * 2.5 + i) : 0); o.scale.setScalar(1 - blown ** 3 || 0.001);
      if (o.visible && !(car.toss > 0)) lights.car(LAMPS[car.kind], p, away);
      if (car.kind === 'float' && nf < 8) {
        const back = Bayou.BEADS.back, on = car.toss <= 0 && away < 220; const cx = p.x - Math.sin(p.h) * back, cz = p.z - Math.cos(p.h) * back, k = 1 + 0.12 * Math.sin(t * 6); ring.setMatrixAt(nf, on ? m4.makeScale(k, 1, k).setPosition(cx, p.y + 0.07, cz) : none);
        for (let j = 0; j < BEADN; j++) { const w = (t * 0.9 + j / BEADN) % 1, side = ((j * 7) % 5 - 2) * 0.75, z = lerp(4.8, back + ((j * 3) % 5 - 2) * 0.6, w), y = 4 + 5 * w * (1 - w) * 2 - 3.8 * w; beads.setMatrixAt(nf * BEADN + j, on ? m4.makeRotationY(t * 5 + j).setPosition(p.x - Math.sin(p.h) * z + Math.cos(p.h) * side * (0.5 + w), p.y + y, p.z - Math.cos(p.h) * z - Math.sin(p.h) * side * (0.5 + w)) : none); } nf++;
      }
    });
    lights.done(); for (let i = list.length; i < live.length; i++) if (live[i]) live[i].visible = false;
    for (; nb < BUBBLES; nb++) bubbles.setMatrixAt(nb, none); for (; nf < 8; nf++) { ring.setMatrixAt(nf, none); for (let j = 0; j < BEADN; j++) beads.setMatrixAt(nf * BEADN + j, none); }
    bubbles.instanceMatrix.needsUpdate = beads.instanceMatrix.needsUpdate = ring.instanceMatrix.needsUpdate = true;
  }
  const PUFFS = 22, smoke = new T.InstancedMesh(new T.SphereGeometry(1, 9, 7), new T.MeshLambertMaterial({ color: '#cbb8d8', transparent: true, opacity: 0.6, depthWrite: false }), PUFFS); smoke.frustumCulled = false; group.add(smoke);
  /* Fireworks over the lagoon, once it is dark */
  const SHELLS = 4, SPARKS = 90, fire = new Float32Array(SHELLS * SPARKS * 3), fireTone = new Float32Array(SHELLS * SPARKS * 3), fireGeo = new T.BufferGeometry(); fireGeo.setAttribute('position', new T.BufferAttribute(fire, 3)); fireGeo.setAttribute('color', new T.BufferAttribute(fireTone, 3));
  const fireworks = new T.Points(fireGeo, new T.PointsMaterial({ size: 7, map: texture(canvas(64, 64, g => { const c = g.createRadialGradient(32, 32, 0, 32, 32, 32); c.addColorStop(0, '#ffffff'); c.addColorStop(0.25, 'rgba(255,255,255,.8)'); c.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = c; g.fillRect(0, 0, 64, 64); }), renderer), vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); fireworks.frustumCulled = false; group.add(fireworks);
  const shellTones = [...CARNIVAL, '#ff6fae'].map(c => new T.Color(c));
  function bang(t) { for (let k = 0; k < SHELLS; k++) { const T0 = 3.4, u = (t / T0 + k / SHELLS) % 1, round = Math.floor(t / T0 + k / SHELLS), a = Math.sin(round * 12.9 + k * 78) * 43758.5, r = a - Math.floor(a), x = LAGOON.x + (r - 0.5) * 300, z = LAGOON.z + (((r * 7) % 1) - 0.5) * 150, y = 85 + ((r * 13) % 1) * 45, c = shellTones[(round + k) % 4], e = 1 - (1 - u) ** 3; for (let i = 0; i < SPARKS; i++) { const q = (k * SPARKS + i) * 3, f = i * 2.39996, cy = 1 - 2 * (i + 0.5) / SPARKS, cr = Math.sqrt(1 - cy * cy), R = 36 * e; fire[q] = x + Math.cos(f) * cr * R; fire[q + 1] = y + cy * R - 22 * u * u; fire[q + 2] = z + Math.sin(f) * cr * R; const b = (1 - u) ** 1.3 * 1.6; fireTone[q] = c.r * b; fireTone[q + 1] = c.g * b; fireTone[q + 2] = c.b * b; } } fireGeo.attributes.position.needsUpdate = fireGeo.attributes.color.needsUpdate = true; }

  const A = {}, B = {}; for (const k in DUSK) { A[k] = new T.Color(DUSK[k]); B[k] = new T.Color(NIGHT[k]); } const mist = new T.Color('#9fa3cc'), swampy = new T.Color('#4a8078'); let thick = 0, damp = 0, last = null;
  const update = (t, focus, race, lag = 0) => {
    time.value = t; if (!focus) return; follow(focus);
    const p = race?.player || race?.eye, k = p ? clamp01(p.progress / (race.laps * L) * 1.15) : 0.12; dark.value = k; veil.value = Math.max(thick * 0.95, damp * 0.8); for (const n of ['low', 'mid', 'high']) skyTone[n].value.copy(A[n]).lerp(B[n], k);
    sun.color.set('#ffb08a').lerp(tint.set('#a8b8ff'), smooth(0.2, 0.7, k)); sun.intensity = lerp(2.1, 1.35, k); if (hemi) hemi.intensity = lerp(1.6, 1.25, k);
    // fog gathers in the cemetery and the swamp
    const i = Track.project(focus.x, focus.z).s, wantA = smooth(640, 720, i) * (1 - smooth(1000, 1090, i)), wantB = smooth(1300, 1420, i) * (1 - smooth(1840, 1960, i)), jump = last === null ? 1 : Math.min(1, Math.max(0, t - last) * 1.6); last = t; thick += (wantA - thick) * jump; damp += (wantB - damp) * jump;
    haze.value.copy(A.fog).lerp(B.fog, k).lerp(tint.copy(mist).multiplyScalar(lerp(1, 0.55, k)), thick * 0.9).lerp(tint.copy(swampy).multiplyScalar(lerp(1, 0.5, k)), damp * 0.8);
    const fog = group.parent?.fog; if (fog && group.visible) { fog.color.copy(haze.value); fog.near = lerp(lerp(130, 8, thick), 26, damp); fog.far = lerp(lerp(780, 125, thick), 235, damp); }
    movers(race, lag, focus, t); crowd.forEach((m, n) => { m.position.y = 0.32 * Math.abs(Math.sin(t * 5 + n * 1.57)); }); burn(t); if (Math.hypot(focus.x - pts[12].x, focus.z - pts[12].z) < 220) band.forEach((m, n) => { m.visible = true; m.position.y = m.userData.y + 0.22 * Math.abs(Math.sin(t * 7.4 + n)); m.rotation.y = m.userData.h + 0.35 * Math.sin(t * 3.7 + n); m.rotation.x = -0.1 - 0.12 * Math.sin(t * 7.4 + n); }); else band.forEach(m => { m.visible = false; }); wheels.forEach(w => { w.rotation.x = t * 0.9; });
    for (let n = 0; n < PUFFS; n++) { const q = smokeAt[n % 2], u = (t * 0.12 + n / PUFFS) % 1, r = 1 + 4.5 * u; smoke.setMatrixAt(n, m4.makeScale(r, r, r).setPosition(q.x + 26 * u * u, q.y + 20 * u, q.z + Math.sin(n) * 2 * u)); } smoke.instanceMatrix.needsUpdate = true; fit(smoke, 1);
    veils.visible = thick + damp > 0.1; fireworks.visible = k > 0.42 && thick < 0.5; if (fireworks.visible) bang(t);
    for (const [m, reach] of cull) { const { center: c, radius } = m.geometry.boundingSphere, r = Math.min(reach, fog ? fog.far : 999); m.visible = Math.hypot(c.x - focus.x, c.z - focus.z) < radius + r; }
  };
  update(0, pts[0]);
  return { group, sun, sky: DUSK.fog, fog: [130, 780], update };
};

/* A brass band's second line in B flat. A piece has the same form as those in audio.js */
Sound.addSong?.('bayou', section => ({ tempo: 142, parts: {
  A: section('Bb Bb Eb Bb F7 F7 Bb F7', `f4 . bb4 d5 . f5 - d5 | . bb4 . d5 - . c5 bb4 | g4 . bb4 eb5 . g5 - eb5 | . d5 . bb4 - . . . |
    f4 a4 c5 eb5 . f5 - eb5 | . c5 . a4 - . g4 a4 | bb4 . d5 f5 . d5 bb4 . | c5 . a4 . f4 - . .`),
  a: section('Bb Bb7 Eb Bb G7 C7 F7 Bb', `f4 . bb4 d5 . f5 - d5 | . f5 . ab5 - . f5 d5 | eb5 . g5 bb5 . g5 - eb5 | . d5 . f5 - . d5 . |
    b4 . d5 g5 . f5 - d5 | . e5 . g5 - . e5 c5 | a4 . c5 eb5 . g5 f5 . | bb4 . bb4 . bb4 - . .`),
  B: section('Gm D7 Gm C7 Eb Bb F7 F7', `g5 - - bb5 . a5 g5 . | f#5 - - a5 . d5 . . | g5 - f5 d5 . bb4 g4 . | e5 - g5 . c5 - . . |
    eb5 . g5 . bb5 - g5 eb5 | d5 . f5 . bb5 - . . | a5 . g5 . f5 . eb5 . | c5 - d5 eb5 f5 - . .`),
  C: section('Eb F7 Bb G7 Cm F7 Bb Bb', `g5 - - - bb5 - g5 - | a5 - - - f5 - - . | f5 - d5 - bb4 - - - | b4 - d5 - g5 - - . |
    eb5 - - g5 c6 - - - | a5 - g5 - f5 - eb5 - | d5 - - - - - f5 - | bb5 - - - . . . .`),
  D: section('Bb Bb Bb7 Bb7 Eb Eb Bb F7', `. bb4 . bb4 d5 . bb4 . | f5 . . d5 . . bb4 . | . ab4 . ab4 d5 . f5 . | ab5 . . f5 . . d5 . |
    . g4 . bb4 eb5 . g5 . | bb5 . . g5 . . eb5 . | d5 . f5 . bb5 . f5 d5 | c5 . eb5 . f5 - . .`) },
form: [['A', 'reed', 'chop', 2], ['a', 'reed', 'chop', 2], ['B', 'pluck', 'roll', 2], ['a', 'flute', 'chop', 2], ['D', 'reed', 'chop', 2], ['C', 'bell', 'pad', 1], ['A', 'pluck', 'chop', 2], ['B', 'flute', 'roll', 2], ['D', 'pluck', 'roll', 2, 2], ['C', 'flute', 'pad', 1, 2], ['a', 'reed', 'chop', 2, 2]], starts: [0, 4, 2, 6] }));
