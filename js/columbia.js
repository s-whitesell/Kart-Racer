/* Columbia Cloudburst as a place: downtown Vancouver in the rain, State Route 14 past Fort Vancouver, the long concrete I-205 bridge over Government
   Island, Portland airport with planes coming and going, the green steel I-5 bridge with its lift towers, and the waterfront. The course and all that
   moves on it are in columbia-track.js. Placement is by Track (s along the lap, d left of the centre) or map(x, y), as on the minimap. Seeded. */
World.sets.columbia = renderer => {
  const T = THREE, Track = globalThis.Track.course('columbia'), { pts, N, L, zones, alley, field, airport } = Track, TAU = Math.PI * 2;
  const { Batch, trim, tiles, LAST, shape, canvas, texture, fitText, makeSun, smooth, lerp, decal, prism, hip } = World.tools;
  const SECTORS = 26, HAZE = '#b3c4cd', STEEL = '#5b9a78', STEEL2 = '#477f63', CONCRETE = '#c9cdd0', LAMP = '#ffe2a8', WINDOW = ['#ffd98f', '#ffe7b8', '#ffc978', '#fff1cf'], G = airport.GROUND;
  let seed = 53;
  const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
  const pick = list => list[Math.floor(rnd() * list.length)], map = (x, y) => ({ x: -x, z: y }), inside = ([a, b], s) => s >= a && s <= b, col = c => new T.Color(c);
  const group = new T.Group(), time = { value: 0 }, haze = { value: col(HAZE) }, screen = { value: 540 }, frame = new T.Vector2();
  const bridge = s => inside(zones.i205, s) || inside(zones.i5, s);
  function nearest(x, z) { let best = Infinity, hint = 0; for (let i = 0; i < N; i += 6) { const p = pts[i], q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < best) { best = q; hint = i; } } return Track.project(x, z, hint); }

  /* ---------- light and sky: low cloud drifting over, and Mount Hood faint in the east ---------- */
  const LIGHT = new T.Vector3(0.35, 0.86, -0.36).normalize(), { sun, follow } = makeSun(group, LIGHT, '#f1f4ff', 1.35, '#dfeaf2', '#7f9486', 1.95);
  {
    const sky = new T.Mesh(new T.SphereGeometry(1, 32, 20), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false, uniforms: { time, haze },
      vertexShader: 'varying vec3 v; void main(){ v = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 v; uniform float time; uniform vec3 haze;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
        float cloud(vec2 p){ return n2(p) * .52 + n2(p * 2.1 + 3.) * .28 + n2(p * 4.3 + 9.) * .2; }
        void main(){ vec3 n = normalize(v); float y = max(n.y, 0.); vec2 p = n.xz / (y + .16) * 1.5 + vec2(time * .018, time * .009);
          float c = cloud(p), under = cloud(p + vec2(.22, -.16));
          vec3 lit = vec3(.80, .86, .90), deep = vec3(.34, .43, .52), k = mix(deep, lit, smoothstep(.26, .74, c)); k += .22 * (c - under); k = mix(k, vec3(.93, .93, .88), .4 * smoothstep(.66, .82, c));
          k = mix(haze, k, smoothstep(.03, .3, y));
          float a = atan(n.x, n.z), hood = abs(a + 1.98 + .012 * sin(n.y * 90.)), peak = .150 * exp(-hood * 6.5) - .030 * hood + .0035 * sin(a * 70.) * smoothstep(.02, .1, hood); float on = smoothstep(-.002, .004, peak - n.y) * step(0., n.y);
          k = mix(k, mix(vec3(.56, .64, .71), vec3(.90, .94, .97), smoothstep(.028, .075, n.y + .014 * sin(a * 90.))), on * .6 * smoothstep(.01, .06, n.y));
          float hills = .021 + .013 * sin(a * 5. + 1.) + .007 * sin(a * 13.) + .003 * abs(sin(a * 160.)); k = mix(k, vec3(.50, .60, .64), .6 * smoothstep(.003, -.001, n.y - hills));
          gl_FragColor = vec4(k, 1.);
          #include <colorspace_fragment>
        }`,
    }));
    sky.frustumCulled = false; sky.renderOrder = LAST; sky.raycast = () => {}; group.add(sky);
  }

  /* ---------- the banks, Government Island and the river ---------- */
  const shore = (x, y) => {                                        // metres inland, negative over the water
    const w = 4 * Math.sin(x * 0.031) + 3 * Math.sin(x * 0.083 + 1), isle = (1 - Math.hypot((x - 505) / 195, (y - 6 - 0.05 * (x - 505)) / 40)) * 38;
    return Math.max(y - 196 - w, -190 - w * 0.7 - y, isle + w * 0.6);
  };
  const sideAt = alley.spans.flatMap((a, k) => pts.flatMap((p, i) => { if (i % 2 || !(a.d[i] === a.d[i])) return []; const q = Track.point(p.s, a.d[i]); return [[q.x, q.z, p.y]]; }));
  /* The ramps the traffic comes and goes by, from beside the road to where they are out of sight: { x, y, z, h, out: metres from the edge of the road } */
  const slips = Track.ramps().map(({ name, way, out, points }) => { const list = points.map(([x, z, y], i) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], q = nearest(x, z); return { x, y, z, h: Math.atan2(b[0] - a[0], b[1] - a[1]), s: q.s, out: Math.abs(q.y - y) > 3 ? 60 : q.dist - q.half }; }); return { name, way, leaving: out, list }; });
  const offSlip = (x, z, r) => !slips.some(({ list }) => list.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < (4.6 + r) ** 2));
  const land = (() => {
    const X0 = -760, Z0 = -540, CELL = 8, W = 196, H = 140, slip = new Float32Array(W * H).fill(99), slipY = new Float32Array(W * H), height = new Float32Array(W * H), dist = new Float32Array(W * H), inland = new Float32Array(W * H);
    for (const { list } of slips) for (const p of list) if (p.out > 2) for (let j = Math.max(0, Math.ceil((p.z - 20 - Z0) / CELL)); j < H && Z0 + j * CELL < p.z + 20; j++) for (let i = Math.max(0, Math.ceil((p.x - 20 - X0) / CELL)); i < W && X0 + i * CELL < p.x + 20; i++) { const q = j * W + i, away = Math.hypot(X0 + i * CELL - p.x, Z0 + j * CELL - p.z); if (away < slip[q]) { slip[q] = away; slipY[q] = p.y; } }
    for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q++) {
      const x = X0 + i * CELL, z = Z0 + j * CELL, p = nearest(x, z), D = p.dist - p.half, over = bridge(p.s), e = shore(-x, z), w = Math.sin(x * 0.05 + 1) * Math.cos(z * 0.043) + 0.5 * Math.sin(x * 0.11 - z * 0.09);
      const flat = z < -180, base = Math.abs(z) < 90 ? 3.2 + 0.5 * w : flat ? G - 0.32 : 8.4 + 0.5 * w; let y = base;
      if (!over) y = lerp(p.y - 0.35, base + (flat ? 0 : smooth(40, 170, D) * 9 * (z > 300 && x < 260 ? 1 : 0.2)), smooth(12, 46, D));
      y = lerp(-3.5, y, smooth(-7, 9, e)); if (over) y = Math.min(y, p.y - 2.2 + 1.8 * smooth(0, 6, D));
      for (const [a, b, h] of sideAt) if (Math.abs(a - x) < 16 && Math.abs(b - z) < 16) y = Math.min(y, h - 0.5 + 1.2 * smooth(9, 16, Math.hypot(a - x, b - z)));
      if (slip[q] < 20) { const h = slipY[q]; y = Math.min(y, h - 0.55 + 6 * smooth(11.5, 22, slip[q])); if (h < 9.5 && (e > -4 || h < 6) && (!over || h < p.y - 4)) y = Math.max(y, h - 0.55 - 7 * smooth(8, 20, slip[q])); }
      dist[q] = over || slip[q] < 14 && slipY[q] < p.y - 3 ? 99 : D; inland[q] = e; height[q] = y - (!over && D < 1 ? 1.1 : 0);
    }
    const y = (x, z) => { const fx = Math.max(0, Math.min(W - 1.001, (x - X0) / CELL)), fz = Math.max(0, Math.min(H - 1.001, (z - Z0) / CELL)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, q = j * W + i; return lerp(lerp(height[q], height[q + 1], u), lerp(height[q + W], height[q + W + 1], u), v); };
    const P = [], C = [], idx = [], c = new T.Color(), [grass, lush, moss, rock, pave] = ['#5f9a55', '#7cb15f', '#477a4c', '#8c8f8b', '#a9b0b2'].map(col);
    for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q++) {
      const x = X0 + i * CELL, z = Z0 + j * CELL, w = Math.sin(x * 0.13 + z * 0.07) * Math.sin(z * 0.11 - x * 0.05); P.push(x, height[q], z);
      c.copy(grass).lerp(lush, smooth(-0.3, 0.6, w)).lerp(moss, Math.abs(z) < 90 ? 0.6 : smooth(0.2, 0.9, -w) * 0.6); if (z > 214 && x > 236 && x < 640 && dist[q] < 34) c.lerp(pave, 0.75); c.lerp(rock, 1 - smooth(4, 13, inland[q])); C.push(c.r, c.g, c.b);
      if (!i || !j) continue; const k = [q - W - 1, q - W, q - 1, q]; if (k.every(n => dist[n] < -4) || k.every(n => height[n] < -2.5)) continue; idx.push(k[0], k[2], k[1], k[1], k[2], k[3]);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; tiles(group, m, 300);
    return { y };
  })();
  {
    const river = new T.Mesh(new T.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), new T.ShaderMaterial({
      uniforms: { time, haze }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 p; uniform float time; uniform vec3 haze; float h(vec2 q){ return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){ vec3 e = normalize(p - cameraPosition); float far = distance(p, cameraPosition), graze = pow(1. - max(-e.y, 0.), 4.), calm = 1. - smoothstep(90., 420., far);
          float a = sin(p.x * .11 + sin(p.z * .19 + time * .4) * 1.5 + time * .7) * sin(p.z * .33 + sin(p.x * .07) * 2. - time * .5), b = sin(p.x * .46 + time * 1.1 + sin(p.z * .5)) * sin(p.z * .62 - time * .8);
          vec3 c = mix(vec3(.05, .20, .29), vec3(.10, .32, .39), .5 + .5 * a); c = mix(c, vec3(.55, .69, .77), .06 + .5 * graze); c += .055 * calm * smoothstep(.45, .9, b) + .035 * smoothstep(.6, .95, a);
          vec2 g = p.xz * .55, id = floor(g), f = fract(g) - .5; float r = h(id), t = fract(time * 1.1 + r * 7.), ring = abs(length(f + (r - .5) * .4) - t * .4); c += .22 * smoothstep(.06, .0, ring) * (1. - t) * smoothstep(75., 20., far);
          gl_FragColor = vec4(mix(c, haze, smoothstep(220., 900., far)), 1.);
          #include <colorspace_fragment>
        }` })); river.renderOrder = LAST - 1; river.raycast = () => {}; group.add(river);
  }

  /* ---------- wet ground: the sky in it towards the horizon, puddles, and rings where drops land close by ---------- */
  function wet(material, shine = 1) {
    material.onBeforeCompile = s => {
      s.uniforms.time = time;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wetAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwetAt = (modelMatrix * vec4(position, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 wetAt; uniform float time; float wh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(wh(i), wh(i + vec2(1, 0)), f.x), mix(wh(i + vec2(0, 1)), wh(i + 1.), f.x), f.y); }`)
        .replace('#include <opaque_fragment>', `{ vec3 e = wetAt - cameraPosition; float far = length(e), graze = pow(1. - clamp(-e.y / far, 0., 1.), 3.); vec2 w = wetAt.xz;
          float pool = smoothstep(.56, .72, wn(w * vec2(.16, .13)) * .7 + wn(w * .5) * .3); float k = (.02 + .42 * graze + pool * (.12 + .26 * graze)) * ${shine.toFixed(2)};
          outgoingLight = mix(outgoingLight * (1. - .16 * pool), vec3(.55, .66, .73), clamp(k, 0., .72));
          for (int i = 0; i < 2; i++) { vec2 g = w * (i == 0 ? .8 : 1.15) + float(i) * 3.7, id = floor(g), f = fract(g) - .5; float r = wh(id + floor(time * 1.5 + wh(id) * 9.)), t = fract(time * 1.5 + wh(id) * 9.), ring = abs(length(f + (vec2(r, fract(r * 7.)) - .5) * .5) - t * .2); outgoingLight += .24 * step(.62, r) * smoothstep(.045, .0, ring) * (1. - t) * smoothstep(34., 9., far); } }
        #include <opaque_fragment>`);
    };
    return material;
  }

  /* ---------- lettering ---------- */
  const cells = {}, FONT = '"Overpass", "Arial Black", Arial, sans-serif', FUN = '"Lilita One", "Arial Black", Arial, sans-serif';
  const print = texture(canvas(2048, 2048, g => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const cell = (name, x, y, w, h, draw) => { cells[name] = [x, y, w, h]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(w, h); g.restore(); };
    const road = (name, x, y, lines, c = '#0b7a4b') => cell(name, x, y, 512, 256, (w, h) => { g.fillStyle = '#f4fff8'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.beginPath(); g.roundRect(9, 9, w - 18, h - 18, 22); g.fill(); g.fillStyle = '#ffffff'; lines.forEach(([text, size], i) => { g.font = `900 ${size}px ${FONT}`; g.fillText(text, w / 2, h * (i + 0.5) / lines.length + (lines.length > 1 ? (i ? -8 : 10) : 4), w - 50); }); });
    cell('start', 0, 0, 2048, 192, (w, h) => { const f = g.createLinearGradient(0, 0, w, 0); f.addColorStop(0, '#0d5f7a'); f.addColorStop(1, '#128a6a'); g.fillStyle = f; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd34d'; g.fillRect(0, 0, w, 12); g.fillRect(0, h - 12, w, 12); g.fillStyle = '#ffffff'; g.font = `900 124px ${FUN}`; g.fillText('COLUMBIA CLOUDBURST', w / 2, h / 2 + 6, w - 200); });
    road('sr14', 0, 192, [['14  EAST', 96], ['Camas', 78]]); road('i205', 512, 192, [['205  SOUTH', 92], ['Salem', 78]]); road('pdx', 1024, 192, [['✈  Airport', 90], ['EXIT ONLY', 58]]); road('i5', 1536, 192, [['5  NORTH', 96], ['Vancouver', 78]]);
    road('center', 0, 448, [['City Center', 84], ['Waterfront', 70]]); road('oregon', 512, 448, [['Welcome to', 60], ['OREGON', 118]], '#1f4f9a'); road('washington', 1024, 448, [['Welcome to', 60], ['WASHINGTON', 86]], '#0b7a4b'); road('fort', 1536, 448, [['Fort Vancouver', 66], ['National Historic Site', 44]], '#7a4a2a');
    cell('airport', 0, 704, 1536, 160, (w, h) => { g.fillStyle = '#143a4c'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.font = `900 92px ${FONT}`; g.fillText('PORTLAND INTERNATIONAL AIRPORT', w / 2, h / 2 + 6, w - 90); });
    for (let i = 0; i < 4; i++) cell('gate' + i, 1536 + i * 128, 704, 128, 160, (w, h) => { g.fillStyle = '#ffd34d'; g.fillRect(0, 0, w, h); g.fillStyle = '#16323c'; g.font = `900 84px ${FONT}`; g.fillText('C' + (i + 4), w / 2, h / 2 + 6); });
    // shop fronts with somebody in
    const SHOPS = [['DRIP CITY COFFEE', '#7a4a2a'], ['UMBRELLAS (NEW)', '#1f6f9a'], ['MAIN ST BOOKS', '#7a2f4a'], ['SOGGY BAGEL CO', '#b0682a'], ['RECORDS', '#4a3a8a'], ['HOPS & OTTERS', '#2f7a52'], ['PIE, OBVIOUSLY', '#b03a4a'], ['GALOSHES ETC.', '#c89a1f']];
    SHOPS.forEach(([name, c], i) => cell('shop' + i, (i % 4) * 512, 864 + Math.floor(i / 4) * 224, 512, 224, (w, h) => {
      const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#ffe9b8'); f.addColorStop(1, '#c98a58'); g.fillStyle = f; g.fillRect(0, 0, w, h); for (let k = 0; k < 60; k++) { g.fillStyle = pick(['#a8583a', '#4f8a7a', '#e8b04a', '#7a5a8a', '#fff3d8']); g.globalAlpha = 0.7; g.fillRect(16 + (k % 20) * 24, 90 + Math.floor(k / 20) * 40 - rnd(0, 8), 16, 26); } g.globalAlpha = 1;
      for (let k = 0; k < 3; k++) { const x = rnd(50, w - 50); g.fillStyle = '#5a3a3a'; g.beginPath(); g.arc(x, 140, 14, 0, 7); g.fill(); g.fillRect(x - 18, 154, 36, 70); }
      g.fillStyle = c; g.fillRect(0, 0, w, 60); g.fillStyle = '#fff8e8'; g.font = `900 42px ${FUN}`; g.fillText(name, w / 2, 32, w - 30); g.fillStyle = '#2c3440'; for (const x of [0, 166, 338, 502]) g.fillRect(x, 60, 10, h); g.fillRect(0, h - 14, w, 14);
    }));
    cell('clock', 0, 1312, 256, 256, (w, h) => { g.fillStyle = '#2c3440'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff6da'; g.beginPath(); g.arc(128, 128, 116, 0, 7); g.fill(); g.strokeStyle = '#2c3440'; g.lineCap = 'round'; for (let i = 0; i < 12; i++) { const a = i * TAU / 12; g.lineWidth = i % 3 ? 7 : 13; g.beginPath(); g.moveTo(128 + Math.cos(a) * 90, 128 + Math.sin(a) * 90); g.lineTo(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104); g.stroke(); } g.lineWidth = 14; g.beginPath(); g.moveTo(128, 128); g.lineTo(82, 100); g.moveTo(128, 128); g.lineTo(150, 44); g.stroke(); });
  }), renderer);
  const facade = kind => texture(canvas(512, 512, (g, w, h) => {   // four windows across, four floors, 13 m by 14 m
    const [wall, line, frame] = { brick: ['#e8dcd4', '#c9b8ae', '#fff4e4'], glass: ['#d3e0e6', '#aebfc9', '#eef6f9'], plain: ['#f1ece2', '#d8d0c2', '#ffffff'] }[kind]; g.fillStyle = wall; g.fillRect(0, 0, w, h);
    if (kind === 'brick') for (let j = 0; j < 64; j++) for (let i = 0; i < 17; i++) { g.fillStyle = pick([line, '#dccbc0', '#efe4dc']); g.fillRect((i - (j % 2) / 2) * 32 + 1, j * 8 + 1, 29, 5); }
    for (let j = 0; j < 4; j++) { g.fillStyle = line; g.fillRect(0, j * 128 + 116, w, kind === 'glass' ? 12 : 6); for (let i = 0; i < 4; i++) { const x = i * 128 + (kind === 'glass' ? 6 : 28), y = j * 128 + (kind === 'glass' ? 12 : 22), ww = kind === 'glass' ? 116 : 72, hh = kind === 'glass' ? 98 : 80, on = rnd() < 0.42; g.fillStyle = frame; g.fillRect(x - 5, y - 5, ww + 10, hh + 10); g.fillStyle = on ? pick(['#ffdc94', '#ffe9bb', '#ffcf80']) : pick(['#5f7f92', '#6d8ea0', '#557488']); g.fillRect(x, y, ww, hh); g.fillStyle = on ? 'rgba(160,90,40,.25)' : 'rgba(255,255,255,.16)'; g.fillRect(x, y, ww * 0.45, hh); g.fillStyle = frame; g.fillRect(x + ww / 2 - 2, y, 4, hh); } }
  }), renderer, true);

  class Quads {
    constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; }
    /* Centre, heading of somebody looking straight at it, size, corners in the texture, colour */
    add(x, y, z, h, w, tall, [u0, v0, u1, v1], c) {
      const b = this.pos.length / 3, rx = -Math.cos(h) * w / 2, rz = Math.sin(h) * w / 2;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.pos.push(x + rx * u, y + v * tall / 2, z + rz * u); this.nor.push(-Math.sin(h), 0, -Math.cos(h)); this.uv.push(u < 0 ? u0 : u1, v < 0 ? v0 : v1); this.col.push(c.r, c.g, c.b); }
      this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    mesh(material) { const g = new T.BufferGeometry(); for (const [name, data, n] of [['position', this.pos, 3], ['normal', this.nor, 3], ['uv', this.uv, 2], ['color', this.col, 3]]) g.setAttribute(name, new T.Float32BufferAttribute(data, n)); g.setIndex(this.idx); return new T.Mesh(g, material); }
  }
  const signs = new Quads(), walls = { brick: new Quads(), glass: new Quads(), plain: new Quads() }, WHITE = col('#ffffff');
  const sign = (x, y, z, h, w, tall, name) => { const [cx, cy, cw, ch] = cells[name]; signs.add(x, y, z, h, w, tall, [(cx + 2) / 2048, 1 - (cy + ch - 2) / 2048, (cx + cw - 2) / 2048, 1 - (cy + 2) / 2048], WHITE); };

  /* ---------- the road ---------- */
  const strip = (o, s0, s1, across, lift, cols, uvAt) => {
    const stops = [s0], step = L / N; for (let i = Math.ceil(s0 / step + 1e-6); i * step < s1 - 1e-6; i++) stops.push(i * step); stops.push(s1);
    const row = cols + 1, base = o.pos.length / 3;
    stops.forEach((s, r) => { const c = Track.at(s), [d1, d0] = across(c, s), cos = Math.cos(c.h), sin = Math.sin(c.h);
      for (let k = 0; k <= cols; k++) { const f = k / cols, d = lerp(d1, d0, f); o.pos.push(c.x + cos * d, c.y + lift, c.z - sin * d); o.nor.push(0, 1, 0); o.uv.push(...uvAt(f, s, (s - s0) / (s1 - s0))); if (r && k) { const q = base + r * row + k; o.idx.push(q - row - 1, q - row, q - 1, q - 1, q - row, q); } } });
  };
  function stripMesh(make, material) {
    const o = { pos: [], nor: [], uv: [], idx: [] }; make(o); const g = new T.BufferGeometry();
    for (const [name, data, n] of [['position', o.pos, 3], ['normal', o.nor, 3], ['uv', o.uv, 2]]) g.setAttribute(name, new T.Float32BufferAttribute(data, n)); g.setIndex(o.idx);
    const m = new T.Mesh(g, material); m.receiveShadow = true; group.add(m); return m;
  }
  const HALVES = { street: 13, sr14: 13.5, i205: 25.5, apron: 34, i5: 20 };
  const surface = kind => texture(canvas(1024, 1024, (g, w, h) => { // as wide as the road there, 24 m long
    const half = HALVES[kind], m = w / half / 2, box = (d0, d1, y0, y1, c) => { g.fillStyle = c; g.fillRect((half - d1) * m, y0 * h, (d1 - d0) * m, (y1 - y0) * h); };
    g.fillStyle = { street: '#56616f', sr14: '#505c6a', i205: '#78838c', apron: '#8f999f', i5: '#5a6672' }[kind]; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3600; i++) { g.fillStyle = i % 2 ? 'rgba(235,245,255,.06)' : 'rgba(20,30,50,.07)'; g.fillRect(rnd(0, w), rnd(0, h - 5), rnd(2, 6), rnd(2, 5)); }
    const dash = (d, c = '#f6fbff') => { for (const y of [0.06, 0.56]) box(d - 0.16, d + 0.16, y, y + 0.22, c); }, line = (d, c) => box(d - 0.14, d + 0.14, 0, 1, c), YELLOW = '#ffc93a';
    if (kind === 'street') { dash(0, YELLOW); for (const e of [-1, 1]) line(e * 11.6, '#eef4f8'); }
    if (kind === 'sr14') { for (const e of [-1, 1]) { line(e * 0.3, YELLOW); dash(e * 6.6); line(e * 12.9, '#f6fbff'); } }
    if (kind === 'i205') { box(-1.75, 1.75, 0, 1, '#4f9d84'); for (const e of [-1, 1]) { line(e * 1.75, '#f6fbff'); line(e * 2.15, YELLOW); for (const d of [7.5, 13.3, 19.1]) dash(e * d); line(e * 24.8, '#f6fbff'); } for (let i = 0; i < 12; i++) box(-half, half, i / 12, i / 12 + 0.0022, 'rgba(40,50,60,.35)');
      g.strokeStyle = '#f6fbff'; g.lineWidth = 5; const x = w / 2, y = h * 0.5; for (const e of [-1, 1]) { g.beginPath(); g.arc(x + e * 15, y + 14, 11, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(x - 15, y + 14); g.lineTo(x - 4, y - 12); g.lineTo(x + 11, y - 12); g.lineTo(x + 15, y + 14); g.moveTo(x - 4, y - 12); g.lineTo(x, y + 14); g.lineTo(x + 11, y - 12); g.stroke(); }
    if (kind === 'i5') { for (const e of [-1, 1]) { line(e * 0.3, YELLOW); for (const d of [6.8, 13.2]) dash(e * d); line(e * 19.4, '#f6fbff'); } for (let i = 0; i < 6; i++) box(-half, half, i / 6, i / 6 + 0.004, 'rgba(35,45,55,.5)'); }
    if (kind === 'apron') { for (let i = 0; i < 4; i++) box(-half, half, i / 4, i / 4 + 0.004, 'rgba(60,70,80,.45)'); for (let d = -half; d < half; d += 6.8) box(d - 0.05, d + 0.05, 0, 1, 'rgba(60,70,80,.4)'); for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(45,55,62,.10)'; g.beginPath(); g.ellipse(rnd(0, w), rnd(90, h - 90), rnd(8, 40), rnd(20, 80), 0, 0, 7); g.fill(); }
      for (const e of [-16, 16]) { box(e - 0.42, e + 0.42, 0, 1, '#39444c'); line(e, YELLOW); } for (const e of [-1, 1]) { line(e * 32.8, '#e8453c'); line(e * 32.2, '#f6fbff'); } }
  }), renderer, true);
  const wetSkins = {}, skin = kind => (wetSkins[kind] ||= wet(new T.MeshLambertMaterial({ map: surface(kind) })));
  {
    const full = p => [p.half + 0.05, -p.half - 0.05];
    for (const [kind, a, b] of [['street', 0, 320], ['sr14', 320, 1000], ['i205', 1000, 1478], ['street', 1478, 1622], ['apron', 1622, 2205], ['street', 2205, 2345], ['i5', 2345, 2812], ['street', 2812, L]]) for (let s = a; s < b - 1; s += 160) stripMesh(o => strip(o, s, Math.min(b, s + 160), full, 0, 8, (f, q) => [f, q / 24]), skin(kind));
    const chequer = texture(canvas(1024, 192, (g, w, h) => { for (let i = 0; i < 20; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#f6fbff' : '#17303c'; g.fillRect(i * w / 20, j * h / 4, w / 20 + 1, h / 4 + 1); } }), renderer);
    stripMesh(o => strip(o, 0, 6, full, 0.03, 6, (f, s, t) => [f, t]), wet(new T.MeshLambertMaterial({ map: chequer, ...decal }), 0.6));
    // ramps on and off the busy roads, all in one
    const lane = texture(canvas(128, 256, (g, w, h) => { g.fillStyle = '#4d5966'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = i % 2 ? 'rgba(235,245,255,.06)' : 'rgba(20,30,50,.07)'; g.fillRect(rnd(0, w), rnd(0, h - 5), rnd(1, 4), rnd(2, 5)); } g.fillStyle = '#f6fbff'; g.fillRect(w * 0.925, 0, 3, h); g.fillStyle = '#ffc93a'; g.fillRect(w * 0.055, 0, 3, h); }), renderer, true);
    stripMesh(o => slips.forEach(({ list, leaving }) => { let long = 0; const base = o.pos.length / 3; list.forEach((p, i) => { if (i) long += Math.hypot(p.x - list[i - 1].x, p.z - list[i - 1].z); for (const e of [1, -1]) { const x = p.x + Math.cos(p.h) * 4.6 * e, z = p.z - Math.sin(p.h) * 4.6 * e, q = p.out < 8 && nearest(x, z); o.pos.push(x, q ? (q.dist < q.half + 0.2 ? q.y - 0.7 : lerp(q.y - 0.05, p.y, smooth(1, 6, q.dist - q.half))) : p.y, z); o.nor.push(0, 1, 0); o.uv.push(e > 0 === leaving ? 0 : 1, long / 18); } if (i) { const q = base + i * 2; o.idx.push(q - 2, q - 1, q, q, q - 1, q + 1); } }); }), wet(new T.MeshLambertMaterial({ map: lane })));
    const glow = new T.ShaderMaterial({ uniforms: { time }, transparent: true, depthWrite: false, ...decal,
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 v; uniform float time; void main(){ vec2 p = (v - .5) * vec2(6.8, 7.), q = abs(p) - vec2(2.6, 2.7); float edge = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .7, aa = fwidth(edge) + .02;
        float c = (p.y + abs(p.x) * .8 + 2.6) / 2.1, saw = abs(fract(c) - .5), w = fwidth(c) + .02, chev = smoothstep(.27 + w, .27 - w, saw) * step(abs(p.x), 2.55) * step(0., c) * step(c, 3.), beat = .5 + .5 * sin(time * 5. - floor(c) * 1.5);
        vec3 col = mix(vec3(.85, .12, .02), vec3(1., .30, .02), v.y); col = mix(col, mix(vec3(1., .72, .1), vec3(1., .97, .55), beat), chev); col = mix(col, vec3(1., .97, .85), smoothstep(-.32 - aa, -.32 + aa, edge));
        gl_FragColor = vec4(col, 1. - smoothstep(-aa, aa, edge));
        #include <colorspace_fragment>
      }` });
    stripMesh(o => Track.pads.forEach(p => { const n = o.pos.length; strip(o, p.s - 3.5, p.s + 3.5, () => [p.d + 3.4, p.d - 3.4], Track.rise(p.s, p.d) > 0.3 ? 0.2 : 0.06, 3, (f, s, t) => [f, t]); for (let k = 0, q = n; q < o.pos.length; q += 3, k++) { const s = Math.min(p.s + 3.5, p.s - 3.5 + Math.floor(k / 4) * 7 / Math.max(1, (o.pos.length - n) / 12 - 1)); o.pos[q + 1] += Track.rise(s, p.d); } }), glow);
  }
  /* The side ways: boards through the fort and along the river, carpet through the terminal */
  const lanes = alley.spans.map(a => { const list = []; pts.forEach((p, i) => { if (a.d[i] === a.d[i]) { const q = Track.point(p.s, a.d[i]); list.push({ x: q.x, z: q.z, y: p.y, h: p.h + a.turn[i], s: p.s, i, apart: alley.apart(i) }); } }); return list; });
  const [fort, hall, pier] = lanes, wide = alley.wide, allLanes = lanes.flat();
  {
    const dirt = texture(canvas(256, 256, (g, w, h) => { g.fillStyle = '#a5835e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = pick(['#b8946b', '#8f6f4e', '#9c7b57', '#c2a27a']); g.fillRect(rnd(0, w), rnd(0, h), rnd(3, 9), rnd(2, 5)); } for (const x of [64, 192]) { g.fillStyle = 'rgba(90,66,44,.45)'; g.fillRect(x - 14, 0, 28, h); } }), renderer, true);
    const carpet = texture(canvas(512, 512, (g, w, h) => {        // teal, with the crossing runways everybody photographs their shoes on
      g.fillStyle = '#12938f'; g.fillRect(0, 0, w, h); for (let k = 0; k < 4; k++) { const x = (k % 2) * 256 + 128, y = Math.floor(k / 2) * 256 + 128; g.lineWidth = 11; g.strokeStyle = '#1d3f86'; g.beginPath(); g.moveTo(x - 104, y); g.lineTo(x + 104, y); g.moveTo(x, y - 104); g.lineTo(x, y + 104); g.stroke(); g.strokeStyle = '#7a3f9a'; g.beginPath(); g.moveTo(x - 72, y - 72); g.lineTo(x + 72, y + 72); g.stroke(); for (const [a, b, c] of [[60, -44, '#ff7a5c'], [-60, 44, '#ffc93a'], [44, 70, '#ff7a5c'], [-44, -74, '#bff3ea']]) { g.fillStyle = c; g.beginPath(); g.arc(x + a, y + b, 10, 0, 7); g.fill(); } }
    }), renderer, true);
    const boards = texture(canvas(256, 256, (g, w, h) => { for (let j = 0; j < 16; j++) { g.fillStyle = pick(['#a98a6c', '#9a7c60', '#b69878', '#8f7257']); g.fillRect(0, j * 16, w, 15); g.fillStyle = '#5b4738'; g.fillRect(0, j * 16 + 15, w, 1); } }), renderer, true);
    lanes.forEach((lane, k) => stripMesh(o => lane.forEach((p, i) => { for (const e of [1, -1]) { o.pos.push(p.x + Math.cos(p.h) * (wide + 0.1) * e, p.y + 0.02 + (p.apart ? 0.02 : -0.05), p.z - Math.sin(p.h) * (wide + 0.1) * e); o.nor.push(0, 1, 0); o.uv.push(k === 1 ? 0.5 + e * 0.5 : e > 0 ? 0 : 2, p.s / (k === 1 ? 10.6 : 5)); } if (i) { const q = i * 2; o.idx.push(q - 2, q - 1, q, q, q - 1, q + 1); } }), k === 1 ? new T.MeshLambertMaterial({ map: carpet, emissive: '#0a4f4c', emissiveIntensity: 0.5 }) : wet(new T.MeshLambertMaterial({ map: k ? boards : dirt }), k ? 0.9 : 0.45)));
  }

  /* ---------- collectors ---------- */
  const sectorOf = s => Math.floor((((s % L) + L) % L) / L * SECTORS) % SECTORS, make = () => Array.from({ length: SECTORS }, () => new Batch()), near = make(), far = make(), bright = make(), minor = make(), at = (list, s) => list[sectorOf(s)];
  const tint = new T.Color(), shade = (a, b) => tint.setScalar(rnd(a, b)), up = new T.Vector3(0, 1, 0), va = new T.Vector3(), vb = new T.Vector3();
  function bar(b, c, A, B, r, r2 = r) { va.set(...A); vb.set(...B); const mid = [0, 1, 2].map(i => (A[i] + B[i]) / 2), long = va.distanceTo(vb), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(up, vb.sub(va).normalize())); return b.box(c, mid, [r, long, r2], [e.x, e.y, e.z]); }
  const halos = [], halo = (x, y, z, r = 3, c = '#ffc56a') => halos.push({ x, y, z, r, c });
  const taken = [], free = (x, z, r) => !taken.some(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 < (q[2] + r) ** 2), claim = (x, z, r) => taken.push([x, z, r]);
  const offLane = (x, z, r) => !allLanes.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < (wide + r) ** 2);

  /* ---------- kerbs, rails, barriers: [out, up, colour] from the edge of the road outwards ---------- */
  const EDGES = {
    street: [[0, -0.1, '#8f9aa2'], [0, 0.65, '#eef2f2'], [0.5, 0.65, '#8f9aa2'], [0.5, 0.12, '#b4bcc0'], [5.2, 0.12, '#98a2a6'], [5.2, -2.5]],
    sr14: [[0, -0.1, '#7d8890'], [0, 0.35, '#e3eaee'], [0, 0.95, '#b9c4ca'], [0.35, 0.95, '#7d8890'], [0.35, -0.2, '#6f9a5c'], [4.5, -0.9]],
    i205: [[0, -0.1, '#aeb6ba'], [0.25, 0.45, '#dfe4e6'], [0.4, 1.05, '#eef1f2'], [0.8, 1.05, CONCRETE], [0.8, -0.9, '#a9b1b5'], [-6, -1.7, '#98a1a6'], [-9, -6, '#7f898f'], [-22, -6]],
    apron: [[0, -0.1, '#e8683c'], [0, 0.8, '#f8f4ec'], [0.6, 0.8, '#e8683c'], [0.6, -0.4]],
    gate: [[-0.5, 0.02, '#e8453c'], [-0.5, 0.05, '#e8453c'], [0.3, 0.05, '#e8453c'], [0.3, -0.1]],
    slip: [[0, -0.1, '#8f9aa2'], [0, 0.7, '#dfe6e8'], [0.35, 0.7, '#8f9aa2'], [0.35, -1.7]],
    flush: [[0, -0.1, '#ffc93a'], [0, 0.07, '#ffc93a'], [0.6, 0.07, '#ffc93a'], [0.6, -0.4]],
    i5: [[0, -0.1, '#7d8890'], [0, 0.95, '#8fc7a6'], [0.35, 0.95, STEEL], [0.35, -1.4, STEEL2], [-20, -1.9]],
    fort: [[0, -0.1, '#7a5a40'], [0, 1.15, '#a98058'], [0.4, 1.15, '#7a5a40'], [0.4, -0.5]],
    hall: [[0, -0.1, '#d9a566'], [0, 0.8, '#f0c88c'], [0.7, 0.8, '#b98246'], [0.7, 0]],
    pier: [[0, -0.1, '#8a6c50'], [0, 0.95, '#d2dde0'], [0.2, 0.95, '#6d7c84'], [0.2, -0.3, '#6a5544'], [0.9, -0.3, '#54463a'], [0.9, -1.2]],
  };
  const kindAt = s => inside([318, 1002], s) ? 'sr14' : inside([1002, 1478], s) ? 'i205' : inside([1600, 2235], s) ? 'apron' : inside([2360, 2800], s) ? 'i5' : 'street';
  const crossing = (p, side) => { const x = -Track.point(p.s, side * p.half).x; return side > 0 ? airport.GATES.some(g => Math.abs(g - x) < 5) || airport.CROSS.some(g => Math.abs(g - x) < 3.4) : Math.abs(x - 350) < 9 || Math.abs(x + 160) < 9; };
  const mouth = (i, side) => { if (side < 0) return false; const d = alley.d[i]; return d === d && d + wide > pts[i].half + 0.3 && d - wide < pts[i].half + 1; };
  const door = (p, side) => { const q = Track.point(p.s, side * p.half); return slips.some(({ list }) => list.some(o => o.out < 14 && Math.abs(o.y - q.y) < 3 && (o.x - q.x) ** 2 + (o.z - q.z) ** 2 < 30)); };
  const face = new T.Color();
  function edging(b, ends, off, side, form, i) {
    for (let k = 0; k + 1 < form.length; k++) {
      const [d0, y0, c] = form[k], [d1, y1] = form[k + 1], len = Math.hypot(d1 - d0, y1 - y0), nd = -(y1 - y0) / len * side, ny = (d1 - d0) / len, q = b.size; face.set(c); if (form === EDGES.apron && i % 4 < 2 && k < 2) face.set(k ? '#e8683c' : '#f8f4ec'); else if (form === EDGES.gate && i % 2) face.set('#f8f4ec'); else face.multiplyScalar(i % 4 < 2 ? 1 : 0.92);
      for (const p of ends) { const cs = Math.cos(p.h), sn = Math.sin(p.h), e = off(p); for (const [d, y] of [[(e + d0) * side, y0], [(e + d1) * side, y1]]) b.vertex(p.x + cs * d, p.y + y, p.z - sn * d, cs * nd, ny, -sn * nd, face); }
      if (side > 0) b.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); else b.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
  }
  for (let i = 0; i < N; i++) for (const side of [1, -1]) { const p = pts[i], kind = kindAt(p.s); if (mouth(i, side)) continue; let form = door(p, side) ? EDGES.gate : EDGES[kind]; const d = alley.d[i]; if (side > 0 && kind === 'street' && d === d) form = form.slice(0, 4); if (kind === 'sr14' && side > 0 && d === d) form = form.slice(0, 5); if (kind === 'apron' && crossing(p, side)) form = EDGES.flush; if (form === EDGES.sr14) { const q = Track.point(p.s, side * (p.half + 3)); if (!offSlip(q.x, q.z, 4)) form = form.slice(0, 5); } edging(at(near, p.s), [p, pts[(i + 1) % N]], q => q.half, side, form, i); }
  lanes.forEach((lane, k) => { for (let i = 1; i < lane.length; i++) if (lane[i].apart) for (const side of [1, -1]) edging(at(near, lane[i].s), [lane[i - 1], lane[i]], () => wide, side, EDGES[['fort', 'hall', 'pier'][k]], i); });

  /* The ramps' own rails, and the street bridges they disappear under */
  for (const { list, name, way, leaving } of slips) {
    let last = null; list.forEach((p, i) => { if (i % 2 && i < list.length - 1) return; if (last && last.out > 5.4 && p.out > 5.4) for (const side of [1, -1]) edging(at(far, p.s), [last, p], () => 4.6, side, EDGES.slip, i); last = p; if (i % 3 === 0 && p.out > 2) claim(p.x, p.z, 6.5); });
    let k = list.length - 1, gone = 0; const end = list[k]; while (k > 1 && gone < 14) { gone += Math.hypot(list[k].x - list[k - 1].x, list[k].z - list[k - 1].z); k--; } const p = list[k], turn = Math.atan2(end.x - p.x, end.z - p.z), o = new Batch(), W = !leaving && (name === 'i205' && way > 0 || name === 'i5' && way < 0) ? 14 : 34;      // z grows away from the road
    for (const x of [-6.2, 6.2]) o.box(CONCRETE, [x, 2.4, 8], [1.6, 8.4, 17]);  if (W > 20) for (const x of [-11.8, 11.8]) o.box(CONCRETE, [x, 3.4, 1.4], [10, 6.4, 1.2]); o.box(CONCRETE, [0, 7.3, 8], [14, 1.7, 17]).box('#1b242b', [0, 2.6, 4.5], [11, 8, 0.4]).box('#e8edf0', [0, 8.5, -0.3], [W, 0.9, 0.5]).box('#6d7a86', [0, 8.2, 8], [W, 0.3, 15]).box('#e8edf0', [0, 8.5, 16.4], [W, 0.9, 0.5]); for (let i = 0; i < 4; i++) o.ball(i % 2 ? '#5f9a55' : '#4a8450', [(i < 2 ? -1 : 1) * ((W > 20 ? 11 : 9.5) + i % 2 * 4), W > 20 ? 5.4 : 2.5, -0.4], [3, 2.6, 2.2], 7, 5);
    at(near, p.s).stamp(o, p.x, p.y, p.z, turn); claim(p.x + Math.sin(turn) * 8, p.z + Math.cos(turn) * 8, 17); const l = new Batch(); for (const x of [-3, 3]) l.box('#ffe9b0', [x, 6.3, 0.2], [1.6, 0.25, 0.3]); at(bright, p.s).stamp(l, p.x, p.y, p.z, turn);
  }

  /* ---------- lamps and signs ---------- */
  const lampAt = (s, e, gap, tall, arm, tone = STEEL2) => { const c = Track.at(s), p = Track.point(s, e * (c.half + gap)); if (mouth(c.i, e) || !offSlip(p.x, p.z, 1.2) || !offLane(p.x, p.z, 0.8)) return; const o = new Batch().cyl(tone, [0, tall / 2, 0], 0.16, tall, { top: 0.6, sides: 6 }).box(tone, [-e * arm / 2, tall, 0], [arm, 0.16, 0.18]), l = new Batch().box(LAMP, [-e * arm, tall - 0.12, 0], [1, 0.2, 0.4]); at(minor, s).stamp(o, p.x, p.y, p.z, p.h); at(bright, s).stamp(l, p.x, p.y, p.z, p.h); const q = Track.point(s, e * (c.half + gap - arm)); halo(q.x, p.y + tall - 0.2, q.z, 4.2); claim(p.x, p.z, 0.8); };
  for (let s = 1064, i = 0; s < 1440; s += 34, i++) for (const e of [-1, 1]) lampAt(s, e, 0.6, 9.5, 3, '#8d989e'); for (let s = 350; s < 960; s += 52) lampAt(s, -1, 1.2, 9, 3, '#8d989e');
  const post = new Batch().cyl('#24403f', [0, 2.3, 0], 0.12, 4.6, { sides: 6 }).cyl('#24403f', [0, 0.35, 0], 0.32, 0.7, { top: 0.5, sides: 6 }).box('#24403f', [0, 3.6, 0], [1.9, 0.09, 0.09]), globe = new Batch().ball(LAMP, [0, 4.85, 0], 0.42, 8, 6); for (const e of [-1, 1]) post.ball('#e0559a', [e * 0.95, 3.1, 0], [0.5, 0.42, 0.5], 7, 5).ball('#5fae5a', [e * 0.95, 2.8, 0], [0.45, 0.35, 0.45], 6, 4);
  for (const [a, b] of [[8, 318], [2850, L - 4]]) for (let s = a, i = 0; s < b; s += 15, i++) { const e = i % 2 ? 1 : -1, c = Track.at(s), p = Track.point(s, e * (c.half + 1.6)); if (!offLane(p.x, p.z, 1) || nearest(p.x, p.z).dist < c.half + 1.2) continue; at(minor, s).stamp(post, p.x, p.y + 0.1, p.z, p.h); at(bright, s).stamp(globe, p.x, p.y + 0.1, p.z, p.h); halo(p.x, p.y + 4.95, p.z, 3); claim(p.x, p.z, 1); }
  function gantry(s, list) {                                       // [name, metres left] over the road
    const c = Track.at(s), o = new Batch(), W = c.half + 1.6; for (const e of [-1, 1]) o.cyl('#8d989e', [e * W, 5, 0], 0.36, 11.4, { sides: 8 }); for (const y of [9.4, 10.8]) o.box('#8d989e', [0, y, 0.3], [W * 2, 0.24, 0.24]); for (let x = -W; x < W - 1; x += 2.4) bar(o, '#8d989e', [x, 9.4, 0.3], [x + 1.2, 10.8, 0.3], 0.12);
    for (const [name, d] of list) { o.box('#66727a', [d, 10.2, 0], [8.6, 4.4, 0.2]); const p = Track.point(s, d); sign(p.x - Math.sin(c.h) * 0.16, c.y + 10.2, p.z - Math.cos(c.h) * 0.16, c.h, 8.4, 4.2, name); } at(near, s).stamp(o, c.x, c.y, c.z, c.h);
  }
  gantry(306, [['sr14', -5.5]]); gantry(940, [['i205', -7.4], ['pdx', 7.4]]); gantry(1492, [['pdx', -6]]); gantry(2340, [['i5', -6.6]]);
  const board = (s, d, name, w = 9) => { const p = Track.point(s, d), o = new Batch(), y = 4.4; for (const x of [-w * 0.35, w * 0.35]) o.cyl('#8d989e', [x, y / 2 - 1, 0.25], 0.18, y + 2.4, { sides: 6 }); o.box('#66727a', [0, y + 0.8, 0.12], [w + 0.2, w / 2 + 0.2, 0.2]); at(near, s).stamp(o, p.x, p.y, p.z, p.h); sign(p.x - Math.sin(p.h) * 0.04, p.y + y + 0.8, p.z - Math.cos(p.h) * 0.04, p.h, w, w / 2, name); claim(p.x, p.z, 4); };
  board(1512, -21, 'oregon', 11); board(2836, -20, 'washington', 11); board(350, 21.5, 'fort', 9);
  { // the start
    const c = Track.at(0), o = new Batch(), x = c.half + 1.6; for (const e of [-1, 1]) o.box('#a5563f', [e * x, 5.4, 0], [1.7, 10.8, 1.7]).box('#f0e6d6', [e * x, 11, 0], [2.2, 0.6, 2.2]).box('#f0e6d6', [e * x, 0.5, 0], [2.2, 1, 2.2]); o.box('#0d4a5c', [0, 9.6, 0], [x * 2, 2.9, 0.8]); at(near, 0).stamp(o, c.x, c.y, c.z, c.h); for (const f of [0, Math.PI]) sign(c.x - Math.sin(c.h + f) * 0.46, c.y + 9.6, c.z - Math.cos(c.h + f) * 0.46, c.h + f, x * 2 - 1.8, 2.5, 'start');
  }

  /* ---------- downtown Vancouver ---------- */
  const TONES = { brick: ['#b5654c', '#a85a48', '#c07a58', '#94503f', '#c98f6a'], glass: ['#c9d9df', '#b7ccd6', '#d8dfd8', '#a9c2c4'], plain: ['#ecd9b4', '#cfdcc8', '#e6c3a4', '#b8cbd6', '#e4d3d0'] };
  function block(x, z, ry, w, d, y0, high, kind, s) {
    const c = col(pick(TONES[kind])), u = Math.floor(rnd(0, 4)) / 4, o = at(near, s);
    for (let k = 0; k < 4; k++) { const a = ry + k * Math.PI / 2, wideness = k % 2 ? d : w, out = (k % 2 ? w : d) / 2, n = Math.max(1, Math.round(wideness / 3.3)) / 4; walls[kind].add(x + Math.sin(a) * out, y0 + high / 2, z + Math.cos(a) * out, a + Math.PI, wideness, high, [u, 0, u + n, Math.round(high / 3.5) / 4], c); }
    o.box('#eef0ea', [x, y0 + high + 0.15, z], [w + 0.8, 0.7, d + 0.8], [0, ry, 0]).box('#7f8a90', [x, y0 + high + 0.55, z], [w - 0.6, 0.3, d - 0.6], [0, ry, 0]); if (high > 14) o.box('#a4adb1', [x + rnd(-2, 2), y0 + high + 1.6, z + rnd(-2, 2)], [3, 2.2, 2.6], [0, ry, 0]);
  }
  const PARK = { x: 372, z: 338, w: 74, d: 48 }, inPark = (x, z, r) => Math.abs(x - PARK.x) < PARK.w + r && Math.abs(z - PARK.z) < PARK.d + r;
  function front(s, e, w, depth, high, kind, gap = 5.4) {
    const p = Track.point(s, e * (Track.at(s).half + gap + depth / 2)), ry = p.h - e * Math.PI / 2, r = Math.min(w, depth) * 0.48, spots = [-1, 0, 1].flatMap(a => [-1, 1].map(b => [p.x + Math.cos(ry) * a * w / 2 + Math.sin(ry) * b * depth / 2, p.z - Math.sin(ry) * a * w / 2 + Math.cos(ry) * b * depth / 2]));
    if (!free(p.x, p.z, r) || inPark(p.x, p.z, 5) || spots.some(([x, z]) => { const q = nearest(x, z); return q.dist < q.half + 4.8 || !offLane(x, z, 2) || shore(-x, z) < 6; })) return false;
    claim(p.x, p.z, r); block(p.x, p.z, ry, w, depth, p.y - 0.4, high, kind, s);
    const f = (a, out, y) => [p.x + Math.cos(ry) * a + Math.sin(ry) * (depth / 2 + out), p.y + y, p.z - Math.sin(ry) * a + Math.cos(ry) * (depth / 2 + out)];
    const n = w > 13 ? 2 : 1; for (let k = 0; k < n; k++) { const a = (k - (n - 1) / 2) * w / n; sign(...f(a, 0.12, 2), ry + Math.PI, w / n - 0.8, 3.7, 'shop' + Math.floor(rnd(0, 8))); }
    const b = new Batch(), c = pick(['#d8553f', '#2f8a8a', '#e0a53a', '#3f6fa8', '#5f8f4a']); for (let i = 0; i < Math.round(w); i++) b.box(i % 2 ? '#f8f4ea' : c, [(i + 0.5) * w / Math.round(w) - w / 2, 4.15, depth / 2 + 0.85], [w / Math.round(w), 0.14, 1.9], [0.3, 0, 0]); at(near, s).stamp(b, p.x, p.y, p.z, ry); return true;
  }
  for (const [a, b, modern] of [[2850, 3014, true], [3014, L + 312, false]]) for (const e of [1, -1]) for (let s = a; s < b;) { const w = rnd(10, 17), q = (s + w / 2) % L, k = Track.at(q).k * e; const kind = modern ? pick(['glass', 'glass', 'plain']) : pick(['brick', 'brick', 'plain', 'brick', 'glass']); s += front(q, e, w, rnd(11, 15), modern ? Math.round(rnd(5, 9)) * 3.5 : Math.round(rnd(2, 5.4)) * 3.5, kind) ? w * (1 + Math.max(0, k) * 17) + 0.5 : 3; }
  for (let i = 0; i < 90; i++) { const x = rnd(210, 670), z = rnd(262, 500), q = nearest(x, z); if (q.dist < q.half + 24 || q.dist > 95 || inPark(x, z, 12) || !free(x, z, 9) || !offLane(x, z, 12) || q.s > 330 && q.s < 2700) continue; claim(x, z, 10); block(x, z, 0, rnd(14, 19), rnd(14, 19), land.y(x, z) - 1, Math.round(rnd(3, 8.5)) * 3.5, pick(['brick', 'plain', 'glass']), q.s); }
  { // Esther Short Park and its bell tower, beside the start
    const p = { x: 356, z: 366 }, y = Track.at(60).y - 0.2, o = at(near, 70), l = at(bright, 70); claim(p.x, p.z, 7);
    o.cyl('#c9beb0', [p.x, y + 0.5, p.z], 5.2, 1.4, { sides: 14 }); for (let i = 0; i < 5; i++) o.box(i % 2 ? '#a5563f' : '#b5654c', [p.x, y + 2.8 + i * 3.4, p.z], [4.6, 3.4, 4.6]); for (const e of [-1, 1]) for (const f of [-1, 1]) o.box('#eadfce', [p.x + e * 2.4, y + 9.4, p.z + f * 2.4], [0.7, 17, 0.7]).box('#3f5a5c', [p.x + e * 1.9, y + 20.6, p.z + f * 1.9], [0.4, 5, 0.4]);
    o.box('#eadfce', [p.x, y + 18.1, p.z], [6, 0.8, 6]).box('#eadfce', [p.x, y + 23.2, p.z], [5.4, 0.5, 5.4]).add(hip(), '#3f7f78', [p.x, y + 25, p.z], [0, 0, 0], [5.8, 3.4, 5.8]).ball('#ffd34d', [p.x, y + 27.4, p.z], 0.5, 7, 5).cyl('#d9a13a', [p.x, y + 20.6, p.z], 1.1, 1.7, { top: 0.55, sides: 12 }); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; sign(p.x + Math.sin(a) * 2.42, y + 15.2, p.z + Math.cos(a) * 2.42, a + Math.PI, 3.4, 3.4, 'clock'); }
    for (let i = 0; i < 9; i++) { const a = i * 0.75, h = y + 2.4 + i * 1.25, r = 3.9; o.ball('#e07f5a', [p.x + Math.cos(a) * r, h, p.z + Math.sin(a) * r], [0.85, 0.36, 0.36], 8, 5); } halo(p.x, y + 20.8, p.z, 5); l.ball(LAMP, [p.x, y + 22.4, p.z], 0.4, 6, 4);
    const g = { x: 398, z: 330 }, by = land.y(g.x, g.z); claim(g.x, g.z, 9); o.cyl('#d9d2c4', [g.x, by + 0.4, g.z], 6.4, 1.2, { sides: 8 }).cyl('#3f7f78', [g.x, by + 7, g.z], 7.6, 3, { top: 0.1, sides: 8 }); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; o.cyl('#ffffff', [g.x + Math.cos(a) * 5.6, by + 3.2, g.z + Math.sin(a) * 5.6], 0.2, 5, { sides: 6 }); } halo(g.x, by + 4.6, g.z, 6);
  }
  { // Smith Tower, the round one
    const p = map(-300, 452), y = land.y(p.x, p.z), o = at(near, 130), l = at(bright, 130); if (free(p.x, p.z, 8)) { claim(p.x, p.z, 13); o.cyl('#e3e0d6', [p.x, y + 22, p.z], 11, 46, { sides: 20 }).cyl('#b9c0c2', [p.x, y + 46, p.z], 7, 3, { sides: 16 }); for (let f = 0; f < 13; f++) { o.cyl('#9fb0b8', [p.x, y + 4 + f * 3.3, p.z], 11.12, 1.3, { sides: 20, open: true }); for (let i = 0; i < 20; i += 1) if (rnd() < 0.3) { const a = (i + 0.5) * TAU / 20; l.box(pick(WINDOW), [p.x + Math.sin(a) * 11.05, y + 4 + f * 3.3, p.z + Math.cos(a) * 11.05], [2.2, 1.3, 0.2], [0, a, 0]); } } }
  }

  /* ---------- the waterfront: boardwalk on piles, and the Grant Street Pier with its mast ---------- */
  for (let i = 4; i < pier.length; i += 4) if (shore(-pier[i].x, pier[i].z) < 8) for (const e of [-1, 1]) at(near, pier[i].s).cyl('#5b4a3e', [pier[i].x + Math.cos(pier[i].h) * 4.4 * e, pier[i].y - 6, pier[i].z - Math.sin(pier[i].h) * 4.4 * e], 0.45, 11, { sides: 6 });
  {
    const p = map(-472, 170), y = 9, s = 2930, o = at(near, s), tip = [p.x, y - 0.4, p.z - 38], M = [p.x, y + 23, p.z - 15];
    for (let i = 0; i < 9; i++) o.box(i % 2 ? '#d9dee0' : '#cdd3d6', [p.x, y - 0.55, p.z - i * 4.2 - 2], [22 * (1 - i / 9.4), 0.9, 4.2]); bar(o, '#ffffff', [p.x, y - 6, p.z - 8], M, 0.9); o.ball('#ffffff', M, 0.7, 8, 6);
    for (let i = 0; i < 6; i++) for (const e of [-1, 1]) bar(o, '#eef4f6', M, [p.x + e * (2 + i * 1.6), y, p.z - 34 + i * 6], 0.1); bar(o, '#eef4f6', M, tip, 0.12); for (let i = 0; i < 8; i++) for (const e of [-1, 1]) { const w = 11 * (1 - i / 8.6); o.box('#9fb0b8', [p.x + e * w, y + 0.55, p.z - i * 4.4 - 3], [0.12, 1.1, 0.12]); halo(p.x + e * w, y + 1.2, p.z - i * 4.4 - 3, 1.3, '#9fe8ff'); } claim(p.x, p.z - 16, 16); halo(M[0], M[1], M[2], 4, '#ffffff');
  }

  /* ---------- Fort Vancouver and the Land Bridge ---------- */
  {
    const s = 560, o = at(near, s), f = at(far, s), logs = (x0, y0, x1, y1, tall) => { const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 0.95); for (let i = 0; i <= n; i++) { const p = map(lerp(x0, x1, i / n), lerp(y0, y1, i / n)); if (!offLane(p.x, p.z, 0.5)) continue; const h = tall + 0.35 * Math.sin(i * 2.7), y = land.y(p.x, p.z); at(far, 480 + (lerp(x0, x1, i / n) + 40) * 1).cyl(['#8f6a48', '#a27a54', '#7d5c3f'][i % 3], [p.x, y + h / 2 - 0.3, p.z], 0.5, h, { sides: 5 }).cyl('#c9a478', [p.x, y + h, p.z], 0.5, 0.9, { top: 0.1, sides: 5 }); } };
    logs(-52, 392, 176, 392, 5.4); logs(-52, 343, -52, 392, 5.4); logs(176, 343, 176, 392, 5.4);
    for (const x of [-20, 146]) { const p = map(x, 330), y = Track.at(s).y, b = new Batch(); for (const e of [-1, 1]) b.cyl('#7d5c3f', [e * 6.4, 3.8, 0], 0.55, 8, { sides: 7 }); b.box('#8f6a48', [0, 7.4, 0], [14.6, 0.8, 0.9]).box('#a27a54', [0, 8.6, 0], [15, 0.35, 2.4], [0.25, 0, 0]); at(near, x < 0 ? 470 : 640).stamp(b, p.x, y, p.z, -Math.PI / 2); }
    const b = map(168, 356), by = land.y(b.x, b.z); o.cyl('#a27a54', [b.x, by + 4.4, b.z], 5, 10, { sides: 8 }).cyl('#8f6a48', [b.x, by + 11, b.z], 5.9, 3.6, { sides: 8 }).cyl('#5f5148', [b.x, by + 14.6, b.z], 6.6, 3.8, { top: 0.05, sides: 8 }).cyl('#e8e4da', [b.x, by + 20.5, b.z], 0.14, 9, { sides: 5 }).box('#d8553f', [b.x - 1.7, by + 23.6, b.z], [3.2, 1.9, 0.1]); claim(b.x, b.z, 8);
    for (const [x, y, w, d, h, c] of [[10, 368, 26, 11, 6, '#f4f1e6'], [62, 370, 20, 10, 5, '#b98f66'], [108, 368, 22, 11, 5.4, '#a27a54']]) { const p = map(x, y), g = land.y(p.x, p.z); claim(p.x, p.z, w * 0.6); f.box(c, [p.x, g + h / 2 - 0.5, p.z], [w, h + 1, d]).add(prism(), '#6b5a50', [p.x, g + h - 0.1, p.z], [0, Math.PI / 2, 0], [d * 1.2, 4.2, w * 1.06]).box('#a5563f', [p.x + w * 0.3, g + h + 3.6, p.z], [1.4, 3, 1.4]); for (let i = 0; i < 5; i++) at(bright, s).box(pick(WINDOW), [p.x + (i - 2) * w / 5.6, g + 2.8, p.z - d / 2 - 0.05], [1.5, 1.9, 0.12]); }
    // garden rows beside the way through
    for (let i = 0; i < 120; i++) { const p = map(rnd(-30, 160), rnd(344, 358)); if (free(p.x, p.z, 0.6)) at(minor, 500 + rnd(0, 130)).ball(pick(['#6fae4f', '#4f9450', '#d8b23a', '#c8505a', '#8a5fa8']), [p.x, land.y(p.x, p.z) + 0.35, p.z], [0.7, 0.5, 0.7], 6, 4); }
  }
  { // the Land Bridge: a garden path that bends over the highway
    const S = 790, c = Track.at(S), o = new Batch(), row = 26, H = 10; const place = u => [lerp(-30, 40, u), H - 9 * (2 * u - 1) ** 4 * (0.8), 10 * Math.sin(u * Math.PI) - 4];
    for (let i = 0; i < row; i++) { const [x, y, z] = place((i + 0.5) / row), [, y0] = place(i / row), [, y1] = place((i + 1) / row), t = Math.atan2(y1 - y0, 70 / row); o.box(CONCRETE, [x, y - 0.7, z], [70 / row + 0.35, 1.2, 14], [0, 0, t]).box('#6fae5a', [x, y + 0.05, z], [70 / row + 0.35, 0.5, 13.4], [0, 0, t]).box('#c9b591', [x, y + 0.32, z + Math.sin(i * 0.5)], [70 / row + 0.35, 0.12, 3.4], [0, 0, t]); for (const e of [-1, 1]) { o.box('#8f6a48', [x, y + 1.1, z + e * 6.6], [70 / row + 0.3, 0.2, 0.2], [0, 0, t]).box('#8f6a48', [x, y + 0.6, z + e * 6.6], [0.24, 1.3, 0.24]); if (i % 2) o.ball(pick(['#4f9450', '#7cb15f', '#c8a03a', '#5f9a55']), [x, y + 0.9, z + e * 4.6], [1.5, 1.2, 1.3], 7, 5); } }
    for (const x of [-19, 22]) o.box('#a9b1b5', [x, 3, 0], [2.4, 14, 13]); at(near, S).stamp(o, c.x, c.y, c.z, c.h); for (const d of [-26, 32]) { const p = Track.point(S, d); claim(p.x, p.z, 11); }
  }

  /* ---------- the I-205 bridge: tapered piers under a concrete box ---------- */
  for (let s = 1062; s < 1434; s += 46) { const c = Track.at(s), o = new Batch(), h = c.y - 5.6; if (h < 3) continue; for (const e of [-1, 1]) o.cyl('#b5bdc1', [e * 11, -5.6 - h / 2 - 1, 0], 4.2, h + 3, { top: 0.72, sides: 8 }).box('#c3cacd', [e * 11, -6.6, 0], [11, 2, 6]); at(far, s).stamp(o, c.x, c.y, c.z, c.h); }

  /* ---------- the I-5 bridge: green trusses, and a lift span between two towers ---------- */
  {
    const [S0, S1] = [2402, 2770], SPANS = 8, long = (S1 - S0) / SPANS, PANELS = 6, lift = 5;
    const where = (s, d, y) => { const p = Track.point(s, d); return [p.x, p.y + y, p.z]; };
    for (let n = 0; n < SPANS; n++) {
      const a = S0 + n * long, o = at(near, a + long / 2), W = 21.2, tall = u => (n === lift ? 13.5 : 9.6 + 5.4 * Math.sin(Math.PI * u)), q = k => a + 0.8 + (long - 1.6) * k / PANELS;
      for (const e of [-1, 1]) for (let k = 0; k < PANELS; k++) {
        const u0 = k / PANELS, u1 = (k + 1) / PANELS, y0 = k ? tall(u0) : -0.4, y1 = k < PANELS - 1 ? tall(u1) : -0.4, d = e * W; bar(o, STEEL, where(q(k), d, y0), where(q(k + 1), d, y1), 0.8); bar(o, STEEL2, where(q(k), d, -0.5), where(q(k + 1), d, -0.5), 0.8);
        if (k) { bar(o, STEEL, where(q(k), d, -0.5), where(q(k), d, y0), 0.5); if (k < PANELS / 2) bar(o, STEEL2, where(q(k), d, y0), where(q(k + 1), d, -0.4), 0.42); else if (k < PANELS - 1 + 1) bar(o, STEEL2, where(q(k), d, y0), where(q(k - 1), d, -0.4), 0.42); }
      }
      for (let k = 1; k < PANELS; k++) { const y = tall(k / PANELS); bar(o, STEEL, where(q(k), -W, y), where(q(k), W, y), 0.55); if (k < PANELS - 1) for (const e of [-1, 1]) bar(o, STEEL2, where(q(k), -e * W, y), where(q(k + 1), e * W, tall((k + 1) / PANELS)), 0.3); for (const e of [-1, 1]) if (k === 1 || k === PANELS - 1) bar(o, STEEL, where(q(k), e * W, y - 3), where(q(k), e * (W - 5), y), 0.35); }
      for (const e of [-1, 1]) { const p = where(q(3), e * (W - 1.5), tall(0.5) - 0.6); at(bright, a + long / 2).ball(LAMP, p, 0.45, 6, 4); halo(p[0], p[1], p[2], 5); }
      const c = Track.at(a), h = c.y - 1.8, b = new Batch().box('#a9b1b5', [0, -1.8 - h / 2 - 1, 0], [38, h + 3, 5]).box('#bcc4c7', [0, -2.6, 0], [44, 1.4, 6]); if (h > 3) at(far, a).stamp(b, c.x, c.y, c.z, c.h);
    }
    for (const s of [S0 + lift * long, S0 + (lift + 1) * long]) {   // the towers
      const o = at(near, s), TOP = 43, W = 21.4; for (const e of [-1, 1]) for (const f of [-1, 1]) { bar(o, STEEL, where(s + f * 2.4, e * W, -2), where(s + f * 1.8, e * W, TOP), 1); for (let y = 0; y < TOP - 6; y += 7) if (f > 0) { bar(o, STEEL2, where(s - 2.3, e * W, y), where(s + 2.3, e * W, y + 7), 0.36); bar(o, STEEL2, where(s + 2.3, e * W, y), where(s - 2.3, e * W, y + 7), 0.36); } }
      for (const y of [14.4, 28, TOP]) for (const f of [-1, 1]) bar(o, STEEL, where(s + f * 2, -W, y), where(s + f * 2, W, y), 0.9); for (const [y0, y1] of [[14.4, 28], [28, TOP]]) for (const e of [-1, 1]) bar(o, STEEL2, where(s, -e * W, y0), where(s, e * W, y1), 0.5);
      const c = Track.at(s), b = new Batch().box('#c3cacd', [0, 34, 0], [30, 5.5, 3]).box(STEEL2, [0, TOP + 1.2, 0], [W * 2 + 3, 1.8, 6]); for (const e of [-1, 1]) b.cyl('#3f5a50', [e * W, TOP + 3, 0], 2.6, 1, { sides: 16, r: [0, 0, Math.PI / 2] }); at(near, s).stamp(b, c.x, c.y, c.z, c.h); for (const e of [-1, 1]) { const p = where(s, e * W, TOP + 6); at(bright, s).ball('#ff4a3a', p, 0.7, 7, 5); halo(...p, 7, '#ff5a40'); }
    }
  }

  /* ---------- the airport ---------- */
  const { RUNWAY: R, GATES, ARRIVE, LEAVE } = airport, sAt = x => 1652 + 350 - x, FRONT = -397, BACK = -478, roofY = (x, y) => G + 12.6 + 1.7 * Math.sin(x * 0.075) + 1.1 * Math.sin(y * 0.13 + 1);
  {
    const slab = (x0, x1, y0, y1, material, lift = 0, uv = [1, 1]) => { const g = new T.PlaneGeometry(x1 - x0, y1 - y0).rotateX(-Math.PI / 2), a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * uv[0], a.getY(i) * uv[1]); const m = new T.Mesh(g, material); m.position.set(-(x0 + x1) / 2, G - 0.06 + lift, (y0 + y1) / 2); m.receiveShadow = true; group.add(m); };
    const tarmac = wet(new T.MeshLambertMaterial({ color: '#879298' })), dark = wet(new T.MeshLambertMaterial({ map: texture(canvas(2048, 128, (g, w, h) => {
      g.fillStyle = '#5b666f'; g.fillRect(0, 0, w, h); const X = m => m * w / 630; for (let i = 0; i < 700; i++) { g.fillStyle = i % 2 ? 'rgba(230,240,250,.06)' : 'rgba(10,20,30,.08)'; g.fillRect(rnd(0, w), rnd(0, h), rnd(3, 12), 2); } g.fillStyle = '#f6fbff'; g.fillRect(0, 5, w, 3); g.fillRect(0, h - 8, w, 3);
      for (let x = 70; x < 560; x += 30) g.fillRect(X(x), h / 2 - 2, X(16), 4); for (const x of [8, 598]) for (let k = 0; k < 8; k++) g.fillRect(X(x), 14 + k * 13.4, X(24), 6); for (const x of [110, 490]) for (const k of [-1, 1]) g.fillRect(X(x), h / 2 + k * 24 - 6, X(26), 12); g.font = `900 46px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [x, a, t] of [[50, Math.PI / 2, '10L'], [580, -Math.PI / 2, '28R']]) { g.save(); g.translate(X(x), h / 2); g.rotate(a); g.fillText(t, 0, 0, 100); g.restore(); }
    }), renderer) }));
    slab(R.west, R.east, R.y - 15, R.y + 15, dark, 0.04); for (const [x, w] of [[-160, 9], [350, 9]]) slab(x - w, x + w, -298, R.y - 13, tarmac, 0.01); slab(-128, 346, FRONT - 2, -363, tarmac); slab(-80, 312, BACK, FRONT, new T.MeshLambertMaterial({ color: '#d8c9b0', emissive: '#6a5a40', emissiveIntensity: 0.35 }), 0.01);
    const line = new T.MeshBasicMaterial({ color: '#ffc93a', ...decal }); for (const x of [-160, 350]) slab(x - 0.25, x + 0.25, -300, R.y, line, 0.06); for (const g of GATES) slab(g - 0.25, g + 0.25, FRONT + 4, ARRIVE - 8, line, 0.09);
    for (let x = R.west; x <= R.east; x += 30) for (const e of [-1, 1]) { const p = map(x, R.y + e * 16); at(bright, sAt(x)).ball('#fff3c8', [p.x, G + 0.5, p.z], 0.32, 6, 4); halo(p.x, G + 0.6, p.z, 1.8); } for (let y = -296; y < -256; y += 9) for (const x of [-160, 350]) for (const e of [-1, 1]) { const p = map(x + e * 9.6, y); at(bright, sAt(x)).ball('#4a8cff', [p.x, G + 0.4, p.z], 0.28, 6, 4); halo(p.x, G + 0.5, p.z, 1.8, '#4a8cff'); }
    for (let i = 1; i < 6; i++) for (const e of [-1, 0, 1]) { const p = map(R.east + i * 15, R.y + e * 5); if (nearest(p.x, p.z).dist < 17) continue; const y = land.y(p.x, p.z); at(minor, 1600).cyl('#e8683c', [p.x, y + 0.8, p.z], 0.12, 1.8, { sides: 5 }); at(bright, 1600).ball('#ffffff', [p.x, y + 1.8, p.z], 0.35, 6, 4); halo(p.x, y + 1.8, p.z, 3.4, '#ffffff'); }
  }
  {
    // the terminal: a rolling timber roof on forked columns, glass towards the planes, and the teal carpet running through
    const roof = new Batch(), nx = 60, ny = 10, X = i => -96 + 422 * i / nx, Y = j => lerp(BACK, FRONT + 7, j / ny), woods = ['#d9a566', '#c98f50', '#e3b67a'].map(col), metal = col('#dfe6e8'), sky = col('#eaf6fa');
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const light = i % 6 === 3 && j % 3 === 1, P4 = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [-X(a), roofY(X(a), Y(b)), Y(b)]); for (const [ny2, lift, c] of [[1, 0.9, light ? sky : metal], [-1, 0, light ? sky : woods[(i + j * 2) % 3]]]) { const q = roof.size; for (const [x, y, z] of P4) roof.vertex(x, y + lift, z, 0, ny2, 0, c); if (ny2 > 0) roof.idx.push(q, q + 2, q + 1, q, q + 3, q + 2); else roof.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); } }
    for (let i = 0; i < nx; i++) { const q = roof.size, a = [-X(i), roofY(X(i), FRONT + 7), FRONT + 7], b = [-X(i + 1), roofY(X(i + 1), FRONT + 7), FRONT + 7]; for (const [x, y, z] of [a, b]) for (const e of [-0.4, 1.1]) roof.vertex(x, y + e, z, 0, 0, 1, woods[0]); roof.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    const m = roof.mesh(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: '#4a3520', emissiveIntensity: 0.5 })); m.geometry.computeBoundingSphere(); group.add(trim(m));
    for (let x = -72; x <= 306; x += 27) for (const y of [-413.5, -440, -466]) { const p = map(x, y); if (!offLane(p.x, p.z, 0.9)) continue; const o = at(near, sAt(x)), h = roofY(x, y); o.cyl('#b98246', [p.x, G + 3.2, p.z], 0.7, 6.6, { top: 0.8, sides: 8 }); for (const e of [-1, 1]) for (const f of [-1, 1]) bar(o, '#c98f50', [p.x, G + 6, p.z], [p.x + e * 5, h, p.z + f * 4.5], 0.55); }
    // glass front, with a way in at either end
    const glass = new Batch(), open = x => x > 252 && x < 306 || x < -20 && x > -76; for (let x = -92; x < 322; x += 6) { const o = at(near, sAt(x)), h = roofY(x + 3, FRONT) - G; if (open(x + 3)) { continue; } o.box('#e8edee', [-x, G + h / 2, FRONT], [0.3, h, 0.4]).box('#c9d2d5', [-x - 3, G + 0.5, FRONT], [6, 1, 0.5]).box('#e8edee', [-x - 3, G + 5.4, FRONT], [6, 0.22, 0.3]); glass.box('#bfe4ea', [-x - 3, G + h / 2 + 0.5, FRONT], [5.8, h - 1, 0.08]); }
    const pane = glass.mesh(new T.MeshBasicMaterial({ color: '#cfeef2', transparent: true, opacity: 0.2, depthWrite: false })); pane.raycast = () => {}; group.add(trim(pane));
    for (const x of [279, -48]) { const o = at(near, sAt(x)), p = map(x, FRONT), h = roofY(x, FRONT); for (const e of [-1, 1]) o.box('#ffd34d', [p.x + e * 26.6, (G + h) / 2, p.z], [0.9, h - G, 0.9]); o.box('#143a4c', [p.x, h - 1.5, p.z], [54, 2.2, 0.8]); sign(p.x, h - 1.5, p.z + 0.46, Math.PI, 20, 2.05, 'airport'); }
    // inside: shops along the back, gate desks, trees in planters, people waiting
    for (let x = -14, i = 0; x < 250; x += 17, i++) { const p = map(x, -428), o = at(near, sAt(x)); o.box('#e8d2ae', [p.x, G + 3, p.z - 3.4], [16.4, 6, 6]).box('#b98246', [p.x, G + 6.1, p.z - 3], [16.8, 0.4, 7.4]); sign(p.x, G + 2.7, p.z - 0.34, Math.PI, 14.4, 4.9, 'shop' + (i * 3) % 8); halo(p.x, G + 6.8, p.z + 1, 5); }
    for (let x = -10; x < 250; x += 11) { const p = map(x, -417.5), o = at(minor, sAt(x)); if (Math.round(x / 11) % 2) { o.box('#d9a566', [p.x, G + 0.5, p.z], [4, 1, 2]).ball('#5f9a55', [p.x, G + 2, p.z], [1.7, 1.3, 1.1], 7, 5).cyl('#8a5f3c', [p.x, G + 2.8, p.z], 0.16, 3.4, { sides: 5 }).ball('#7cb15f', [p.x, G + 4.8, p.z], [1.7, 1.5, 1.5], 8, 6); } else for (let k = 0; k < 4; k++) o.cyl(pick(['#d8553f', '#3f6fa8', '#e0a53a', '#5f8f4a', '#8a5fa8']), [p.x + k * 1.3 - 2, G + 0.9, p.z], 0.42, 1.4, { top: 0.6, sides: 6 }).ball(pick(['#f0c8a4', '#8a5a3c', '#c98a62']), [p.x + k * 1.3 - 2, G + 1.95, p.z], 0.38, 6, 4); }
    at(far, 1900).box('#cbb48f', [-115, G + 6, BACK], [420, 13, 1]);
    GATES.forEach((g, i) => {                                      // jet bridges
      const o = at(near, sAt(g)), x = -g + 6.4, z = FRONT + 3.8; o.box('#dfe6e8', [x, G + 5.2, z], [3, 2.9, 8.6]).box('#6d8ea0', [x, G + 5.4, z], [3.1, 1, 7]).box('#33424a', [x - 1.8, G + 5.1, z + 4.4], [2.8, 3.2, 3.2]).cyl('#8d989e', [x, G + 1.9, z + 2.6], 0.5, 4, { sides: 8 }).box('#5b666f', [x, G + 0.4, z + 2.6], [3, 0.8, 1.6]); sign(-g - 7, G + 8.2, FRONT + 0.4, Math.PI, 3, 3.7, 'gate' + i);
    });
    { // the control tower
      const p = map(-150, -432), o = at(near, 2150), l = at(bright, 2150), y = G; claim(p.x, p.z, 12); o.box('#c3cacd', [p.x, y + 3, p.z], [18, 7, 16]).cyl('#e3e8ea', [p.x, y + 24, p.z], 4.4, 48, { top: 0.72, sides: 8 }).cyl('#4fa39a', [p.x, y + 44, p.z], 3.6, 6, { top: 1.9, sides: 8 }).cyl('#7fb0c0', [p.x, y + 49.4, p.z], 6.6, 4.8, { top: 1.14, sides: 8 }).cyl('#e3e8ea', [p.x, y + 52.6, p.z], 7.9, 1.6, { sides: 8 }).cyl('#8d989e', [p.x, y + 58, p.z], 0.2, 10, { sides: 5 }).ball('#ffffff', [p.x + 2.4, y + 54.6, p.z], 1.5, 10, 7); l.cyl('#ffe9b0', [p.x, y + 48, p.z], 6.75, 0.5, { sides: 8, open: true }).ball('#ff4a3a', [p.x, y + 63, p.z], 0.6, 6, 4); halo(p.x, y + 63, p.z, 8, '#ff5a40');
    }
    for (const [x, y, w] of [[-270, -400, 46], [420, -395, 34]]) { const p = map(x, y), o = at(far, x > 0 ? 1610 : 2230), g = land.y(p.x, p.z); claim(p.x, p.z, w * 0.7); o.box('#b9c8cd', [p.x, g + 7, p.z], [w, 15, 34]).add(prism(), '#7f979f', [p.x, g + 14.4, p.z], [0, 0, 0], [w * 1.05, 6, 35]).box('#3f6f86', [p.x, g + 6, p.z + 17.1], [w * 0.8, 11, 0.3]); }
    at(far, 1850).box('#c9c3b6', [-60, G + 11, -520], [120, 24, 40]).box('#b9c8cd', [-240, G + 15, -525], [70, 32, 34]); for (let i = 0; i < 6; i++) at(far, 1850).box('#8f9aa0', [-60, G + 3 + i * 3.8, -499.6], [116, 1.4, 0.4]);
    { const p = map(150, -278), o = at(minor, 1850); o.cyl('#f8f4ec', [p.x, G + 3, p.z], 0.14, 6.4, { sides: 6 }); for (let i = 0; i < 4; i++) o.cyl(i % 2 ? '#f8f4ec' : '#e8683c', [p.x + 0.6 + i * 0.95, G + 6 - i * 0.12, p.z], 0.62 - i * 0.09, 0.95, { top: 0.88, sides: 8, r: [0, 0, -Math.PI / 2 - 0.12] }); }
  }
  for (const r of field.ramps) {                                   // loading ramps to jump off
    const c = Track.at(r.s), o = new Batch(), w = r.wide, h = r.high, l = r.long, P = [[-w, 0, 0], [w, 0, 0], [w, h, l], [-w, h, l], [w, 0, l], [-w, 0, l]], tri = (idx, n, color) => { const q = o.size, k = col(color); for (const i of idx) o.vertex(...P[i], ...n, k); for (let i = 1; i + 1 < idx.length; i++) o.idx.push(q, q + i, q + i + 1); };
    tri([0, 3, 2, 1], [0, 0.98, -0.2], '#6f7f88'); tri([1, 2, 4], [1, 0, 0], '#ffc93a'); tri([0, 5, 3], [-1, 0, 0], '#ffc93a'); tri([5, 4, 2, 3], [0, 0, 1], '#39444c'); for (let i = 0; i < 7; i++) for (const e of [-1, 1]) o.box(i % 2 ? '#ffc93a' : '#2c3840', [e * (w - 0.18), h * (i + 0.5) / 7 + 0.06, l * (i + 0.5) / 7], [0.36, 0.14, l / 7], [-Math.atan(h / l), 0, 0]);
    at(near, r.s).stamp(o, c.x, c.y, c.z, c.h);
  }

  /* ---------- trees, boats, the far bank ---------- */
  const firs = [0, 1, 2].map(k => { const b = new Batch().cyl('#6a4a36', [0, 1.4, 0], 0.5, 3.4, { top: 0.8, sides: 5, open: true }), t = ['#2f6b4a', '#3a7a52', '#28604a'][k], n = 4; for (let i = 0; i < n; i++) b.cyl(i % 2 ? t : ['#3f8058', '#468a5c', '#377358'][k], [0, 3.6 + i * 2.5, 0], 3 - i * 0.62, 3.9, { top: 0.12, sides: 7, r: [0, i, 0] }); return b; });
  const maples = [['#6fae4f', '#8cc25f'], ['#c8803a', '#dba04a'], ['#5f9f52', '#7cb860']].map(([a, c]) => new Batch().cyl('#6a4a3a', [0, 1.6, 0], 0.32, 3.4, { top: 0.7, sides: 6, open: true }).ball(a, [0, 4.6, 0], [2.3, 1.9, 2.3], 9, 6).ball(c, [0.7, 5.8, 0.4], [1.6, 1.4, 1.6], 8, 5).ball(a, [-0.9, 5.4, -0.5], [1.4, 1.2, 1.4], 7, 5));
  const plant = (src, x, z, r, scale, gap) => { const q = nearest(x, z); if ((bridge(q.s) ? q.dist < q.half + 9 : q.dist < q.half + gap) || !free(x, z, r) || !offLane(x, z, r + 0.6) || shore(-x, z) < 3 || inRunway(x, z)) return; claim(x, z, r * 0.8); at(q.dist < q.half + 26 ? near : far, q.s).stamp(src, x, land.y(x, z) - 0.2, z, rnd(0, TAU), scale, shade(0.88, 1.1)); };
  const inRunway = (x, z) => z < -190 && z > -400 && x > -470 && x < 300;
  for (let i = 0; i < 70; i++) { const p = map(rnd(-446, -300), rnd(294, 384)); if (inPark(p.x, p.z, 0)) plant(pick(maples), p.x, p.z, 2.6, rnd(1, 1.5), 6); }
  for (const [a, b] of [[4, 310], [2852, L - 6]]) for (let s = a; s < b; s += 13) for (const e of [-1, 1]) { const c = Track.at(s), p = Track.point(s, e * (c.half + 3.6)); if (free(p.x, p.z, 0.8) && offLane(p.x, p.z, 2.4) && nearest(p.x, p.z).dist > c.half + 3) { claim(p.x, p.z, 1.2); at(near, s).stamp(pick(maples), p.x, p.y, p.z, rnd(0, 6), 0.72, shade(0.9, 1.08)); } }
  for (let i = 0; i < 300; i++) { const s = rnd(330, 985); const p = Track.point(s, 13.5 + 6 + rnd() ** 1.6 * 120); plant(pick(firs), p.x, p.z, 2.6, rnd(0.9, 1.9), 6); }
  for (let i = 0; i < 90; i++) { const s = rnd(330, 1000), p = Track.point(s, -(13.5 + rnd(6, 60))); plant(rnd() < 0.6 ? pick(maples) : pick(firs), p.x, p.z, 2.4, rnd(0.8, 1.2), 7); }
  for (let i = 0; i < 130; i++) { const p = map(rnd(320, 690), rnd(-30, 46)); plant(pick(firs), p.x, p.z, 3, rnd(1, 1.6), 9); }
  for (let i = 0; i < 260; i++) { const p = map(rnd(-560, 640), pick([rnd(-530, -440), rnd(-530, -440), rnd(-226, -200)])); if (p.z > -300 && -p.x > R.west - 20 && -p.x < R.east + 60) continue; plant(pick(firs), p.x, p.z, 3.2, rnd(1, 1.8), 9); }
  for (let i = 0; i < 150; i++) { const p = map(rnd(-720, 700), rnd(400, 560)); plant(pick(firs), p.x, p.z, 4, rnd(1.2, 2.2), 22); }
  const sail = shape('sail', () => new T.CylinderGeometry(0.02, 1, 1, 3)); for (const [x, y, c] of [[-590, 150, '#d8553f'], [-600, 128, '#3f6fa8'], [-250, 160, '#e0a53a'], [-60, 172, '#2f8a8a'], [180, 160, '#d8553f'], [250, -150, '#3f6fa8']]) { const p = map(x, y); at(far, nearest(p.x, p.z).s).ball(c, [p.x, 0.4, p.z], [4.6, 1.4, 1.8], 10, 6).box('#f6efe0', [p.x, 1.5, p.z], [6, 0.3, 2.3]).cyl('#8a6c50', [p.x, 6, p.z], 0.14, 9.6, { sides: 5 }).add(sail, '#f4f7f8', [p.x + 0.3, 6.4, p.z], [0, 0.5, 0], [2.6, 7.4, 0.5]); }

  /* ---------- into the scene ---------- */
  const glow = new T.MeshBasicMaterial({ vertexColors: true }), cull = [], keep = (m, reach) => { m.geometry.computeBoundingSphere(); group.add(trim(m)); cull.push([m, reach]); return m; };
  for (const [list, material, casts, reach] of [[near, Kit.toon, true, 430], [far, Kit.toon, false, 620], [bright, glow, false, 430], [minor, Kit.toon, false, 210]]) for (const b of list) if (b.size) keep(b.mesh(material, casts), reach);
  keep(signs.mesh(new T.MeshBasicMaterial({ map: print, vertexColors: true })), 9e9); for (const k in walls) if (walls[k].idx.length) keep(walls[k].mesh(new T.MeshLambertMaterial({ map: facade(k), vertexColors: true, emissive: '#2a2f38' })), 420);
  {
    const g = new T.BufferGeometry(), c = new T.Color(); g.setAttribute('position', new T.Float32BufferAttribute(halos.flatMap(p => [p.x, p.y, p.z]), 3)); g.setAttribute('tone', new T.Float32BufferAttribute(halos.flatMap(p => c.set(p.c).toArray()), 3)); g.setAttribute('size', new T.Float32BufferAttribute(halos.map(p => p.r), 1));
    const o = new T.Points(g, new T.ShaderMaterial({ uniforms: { screen }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'uniform float screen; attribute vec3 tone; attribute float size; varying vec3 c; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); float far = -p.z; c = tone * .62 * smoothstep(420., 120., far) * smoothstep(1.5, 9., far); gl_PointSize = min(screen * .5, size * screen * 1.3 / max(far, 1.)); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec3 c; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = pow(max(0., 1. - r), 2.4); if (a < .004) discard; gl_FragColor = vec4(c * a, 1.); }' })); o.frustumCulled = false; o.raycast = () => {}; group.add(o);
  }

  /* ---------- rain: streaks in a box that goes along with the camera; none falls inside the terminal ---------- */
  {
    const DROPS = 1500, g = new T.BufferGeometry(), P = [], E = [], idx = []; for (let i = 0; i < DROPS; i++) { const p = [rnd(0, 50), rnd(0, 26), rnd(0, 50)]; for (const e of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(...p); E.push(...e); } const q = i * 4; idx.push(q, q + 1, q + 2, q, q + 2, q + 3); }
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('corner', new T.Float32BufferAttribute(E, 2)); g.setIndex(idx);
    const o = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { time, hall: { value: new T.Vector4(-326, 96, BACK, FRONT + 7) } }, transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: `attribute vec2 corner; varying float a; uniform float time; uniform vec4 hall;
        void main(){ vec3 box = vec3(50., 26., 50.), fall = vec3(3.2, -30., 1.6); vec3 q = mod(position + fall * time - cameraPosition, box) - box * vec3(.5, .42, .5) + cameraPosition;
          vec3 dir = normalize(fall), look = q - cameraPosition; float far = length(look); vec3 side = normalize(cross(dir, look)) * (.006 + far * .0009); q += side * corner.x + dir * corner.y * .95;
          bool dry = q.x > hall.x && q.x < hall.y && q.z > hall.z && q.z < hall.w && q.y < 20.;
          a = dry ? 0. : .34 * smoothstep(1.5, 5., far) * smoothstep(25., 14., far); gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`,
      fragmentShader: 'varying float a; void main(){ if (a < .01) discard; gl_FragColor = vec4(.90, .95, 1., a); }' })); o.frustumCulled = false; o.renderOrder = LAST + 2; o.raycast = () => {}; group.add(o);
  }

  /* ---------- everything on wheels, and the planes ---------- */
  const PAINT = { hatch: ['#d8553f', '#3f8fb0', '#e8b23a', '#f1f3f2'], wagon: ['#3f7f5a', '#5a7fa8', '#c8cdd0', '#a8443c'], pickup: ['#3a5f9a', '#c8653a', '#e8e4da'], van: ['#f1f3f2', '#4f9d94', '#8a5fa8'], bus: ['#2f7fb0', '#3f9a6a'], semi: ['#c8443c', '#2f6f9a', '#3f8a5a'] };
  const LIVERY = [['#0f7f8a', '#ffc93a'], ['#c8443c', '#f8f4ec'], ['#2f4f9a', '#7fd0e8'], ['#e07a2f', '#2c3840'], ['#5f3f8a', '#ff9fc4'], ['#2f7a4a', '#d8e84a'], ['#d8a01f', '#8a2f3a'], ['#1f5f8a', '#e8683c']];
  const GLASS = '#486a7c', models = {}, plain = P => { const rounded = P.box; P.box = (c, p, size, round, r) => (round > 0.12 ? rounded.call(P, c, p, size, round, r) : P.add(new T.BoxGeometry(...size), c, p, r)); return P; };
  const SHAPES = {                                                 // each returns [half its track, front axle, rear axle, wheel radius]
    hatch(P, c) { P.box(c, [0, 0.95, 0], [2.5, 0.95, 5.1], 0.34).box(GLASS, [0, 1.75, -0.5], [2.15, 1, 3], 0.36).box(c, [0, 2.24, -0.55], [2, 0.2, 2.4], 0.1); return [0.95, 1.6, -1.6, 0.52]; },
    wagon(P, c) { P.box(c, [0, 1, 0], [2.7, 1, 5.9], 0.32).box(GLASS, [0, 1.85, -0.8], [2.35, 1, 3.9], 0.3).box(c, [0, 2.38, -0.85], [2.3, 0.2, 3.8], 0.1); for (const e of [-1, 1]) P.box('#39444c', [e * 0.9, 2.58, -0.85], [0.1, 0.12, 3.2], 0.05); P.ball('#e0a53a', [0, 2.95, -0.8], [0.42, 0.3, 2.3]); return [1.02, 1.9, -1.9, 0.56]; },
    pickup(P, c) { P.box(c, [0, 1.1, 0], [2.8, 1, 6.3], 0.26).box(GLASS, [0, 2, 0.5], [2.4, 1, 2], 0.3).box(c, [0, 2.54, 0.45], [2.4, 0.2, 1.9], 0.1).box('#39444c', [0, 1.62, -1.95], [2.3, 0.1, 2.1], 0.05).box('#a27a54', [0.2, 1.95, -2], [1.4, 0.6, 1.4], 0.1); return [1.05, 2.05, -2, 0.62]; },
    van(P, c) { P.box(c, [0, 1.9, -0.3], [3, 2.6, 6.5], 0.42).box(c, [0, 1.2, 2.9], [2.9, 1.2, 1.3], 0.36).box(GLASS, [0, 2.45, 2.75], [2.6, 0.95, 0.5], 0.14).box(GLASS, [0, 2.5, 1.4], [3.06, 0.8, 1.9], 0.1); return [1.12, 2.3, -2.2, 0.6]; },
    bus(P, c) { P.box('#f1f3f2', [0, 2.35, 0], [3.7, 3.4, 12.8], 0.42).box(c, [0, 1.35, 0], [3.76, 1.2, 12.86], 0.1).box(GLASS, [0, 2.9, 0], [3.78, 1.15, 11.4], 0.1).box(GLASS, [0, 2.7, 6.35], [3.2, 1.7, 0.2], 0.08).box('#ffc93a', [0, 3.75, 6.42], [2.4, 0.4, 0.1], 0.04).box(c, [0, 4.15, -0.5], [3, 0.4, 9], 0.14); return [1.45, 4.2, -4, 0.72]; },
    semi(P, c) { P.box('#eef1f2', [0, 2.95, -2], [3.8, 3.9, 9.8], 0.14).box(c, [0, 2.2, -2], [3.86, 0.6, 9.84], 0.08).box(c, [0, 2.1, 4.4], [3.3, 2.6, 2.5], 0.4).box(c, [0, 1.6, 6], [2.9, 1.5, 1.8], 0.34).box(GLASS, [0, 2.8, 5.55], [2.8, 0.95, 0.4], 0.1).box('#4a565e', [0, 0.9, -0.6], [2.6, 0.5, 11.6], 0.05); for (const e of [-1, 1]) P.cyl('#d6dde0', [e * 1.5, 3.4, 3.1], 0.14, 0.14, 2.8, [0, 0, 0], 8); return [1.45, 5.2, -5, 0.78]; },
    tug(P) { P.box('#ffc93a', [0, 0.95, 0], [2.2, 0.9, 3.4], 0.24).box('#39444c', [0, 1.5, -0.7], [1.6, 0.4, 1.1], 0.14).box('#39444c', [0, 2.5, -0.6], [2, 0.14, 1.9], 0.05); for (const e of [-1, 1]) P.box('#39444c', [e * 0.9, 1.95, -0.6], [0.1, 1.1, 0.1], 0.03); P.ball('#ff8a2f', [0, 2.75, -0.6], 0.24); return [0.9, 1.05, -1.05, 0.46]; },
    cart(P, c, n) { P.box('#5b7f94', [0, 0.85, 0], [2.3, 0.3, 3.5], 0.08).box('#dfe6e8', [0, 2.75, 0], [2.4, 0.16, 3.6], 0.06); for (const e of [-1, 1]) for (const f of [-1, 1]) P.box('#5b7f94', [e * 1.1, 1.8, f * 1.65], [0.12, 1.9, 0.12], 0.03); ['#c8443c', '#3f6fa8', '#5f8f4a', '#8a5fa8', '#e0a53a', '#39444c'].forEach((q, i) => P.box(q, [(i % 2) * 1 - 0.5, 1.35 + Math.floor(i / 4) * 0.65, (Math.floor(i / 2) % 2) * 1.5 - 0.75 + n * 0.1], [0.86, 0.62, 1.2], 0.13)); return [0.9, 1.1, -1.1, 0.4]; },
    fuel(P) { P.cyl('#eef1f2', [0, 2.15, -1.2], 1.35, 1.35, 5.8, [Math.PI / 2, 0, 0], 16).box('#e8683c', [0, 2.15, -1.2], [2.78, 0.4, 5.6], 0.08).box('#2f8a6a', [0, 1.8, 3], [2.8, 2.2, 2.2], 0.36).box(GLASS, [0, 2.25, 4], [2.4, 0.8, 0.3], 0.1).box('#4a565e', [0, 0.85, -0.4], [2.4, 0.4, 7.6], 0.05); P.ball('#ff8a2f', [0, 3.1, 3], 0.26); return [1.15, 2.9, -2.8, 0.62]; },
    follow(P) { P.box('#ffc93a', [0, 1, 0], [2.5, 1, 4.9], 0.32).box(GLASS, [0, 1.8, -0.2], [2.2, 0.95, 2.6], 0.3).box('#2c3840', [0, 2.75, -0.7], [2.3, 0.85, 0.3], 0.06).box('#ffd98f', [0, 2.75, -0.88], [2, 0.55, 0.1], 0.02).ball('#ff8a2f', [0, 2.45, 0.5], 0.26); for (let i = 0; i < 4; i++) P.box('#2c3840', [1.27, 1, -1.8 + i * 1.2], [0.04, 0.6, 0.6], 0.01).box('#2c3840', [-1.27, 1, -1.8 + i * 1.2], [0.04, 0.6, 0.6], 0.01); return [0.95, 1.5, -1.5, 0.52]; },
  };
  /* Turn signals: where its lamps are on one side, [out, up, ahead of the middle] */
  const LAMPED = { hatch: 1, wagon: 1, pickup: 1, van: 1, bus: 1, semi: 1, tug: 1, cart: 1, fuel: 1, follow: 1 }, BLINK = { plane: [[12.75, 4.45, -2.9], [2.3, 3.6, 8.6], [2, 4.2, -8.4]] };
  for (const k in LAMPED) { const [long, wideness] = Columbia.KINDS[k]; BLINK[k] = [1, -1].map(f => [wideness / 2 + 0.12, 1.3, f * (long / 2 - 0.2)]); }
  function vehicle(kind, c, n) {
    const P = plain(new Kit.Parts()), [track, front, rear, r] = SHAPES[kind](P, c, n), [long, wideness] = Columbia.KINDS[kind];
    for (const z of [front, rear]) for (const e of [-1, 1]) P.cyl('#262c34', [e * track, r, z], r, r, 0.5, [0, 0, Math.PI / 2], 12).cyl('#c3cacd', [e * (track + 0.24), r, z], r * 0.5, r * 0.5, 0.1, [0, 0, Math.PI / 2], 8);
    if (kind !== 'cart') for (const e of [-1, 1]) P.box('#ff3040', [e * wideness * 0.36, 1.25, -long / 2 + 0.06], [0.55, 0.36, 0.16], 0.05).ball('#fff6d0', [e * wideness * 0.34, 1.1, long / 2 - 0.08], [0.32, 0.28, 0.16]);
    if (LAMPED[kind]) for (const e of [-1, 1]) for (const f of [-1, 1]) P.add(new T.BoxGeometry(0.34, 0.3, 0.34), '#ff9a1f', [e * (wideness / 2 - 0.04), 1.3, f * (long / 2 - 0.2)]);
    return P.build();
  }
  function plane(n) {
    const [c, c2] = LIVERY[n % LIVERY.length], P = new Kit.Parts(), W = '#f6f8f8', y = 4.3;
    P.lathe(W, [0, y, 0], [[0.02, -13.4], [0.55, -12.6], [1.35, -9.6], [2.05, -5.5], [2.15, 0], [2.15, 7.5], [1.95, 10.4], [1.3, 12.5], [0.5, 13.4], [0.02, 13.55]], [Math.PI / 2, 0, 0]);
    P.box(c, [0, y - 0.45, -0.4], [4.4, 0.34, 15.4], 0.05).box(GLASS, [0, y + 0.95, 11.45], [1.9, 0.62, 1.5], 0.2); for (let i = 0; i < 14; i++) for (const e of [-1, 1]) P.add(new T.BoxGeometry(0.12, 0.62, 0.5), GLASS, [e * 2.1, y + 0.55, -5.6 + i * 1.06]);
    const wing = (span, root, tip, sweep, thick) => { const s = new T.Shape(); s.moveTo(0, root / 2); s.lineTo(span, root / 2 - sweep); s.lineTo(span, root / 2 - sweep - tip); s.lineTo(0, -root / 2); s.closePath(); return new T.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }).rotateX(Math.PI / 2); };
    const left = wing(12.6, 6, 1.9, 5.6, 0.36), right = left.clone().scale(-1, 1, 1); { const a = right.attributes.position.array, b = right.attributes.normal.array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { let q = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = q; q = b[i + 3 + k]; b[i + 3 + k] = b[i + 6 + k]; b[i + 6 + k] = q; } }
    for (const [g, e] of [[left, 1], [right, -1]]) { P.add(g, '#dbe2e4', [0, y - 0.5, 0.6], [0, 0, e * 0.05]).add(g, W, [0, y + 0.8, -10.6], [0, 0, e * 0.06], [0.42, 1, 0.42]).box(c, [e * 12.5, y + 0.8, -3.1], [0.24, 1.6, 1.5], 0.08).cyl(c, [e * 5.3, y - 1.5, 1.6], 0.98, 0.8, 3.4, [Math.PI / 2, 0, 0], 16).cyl('#39444c', [e * 5.3, y - 1.5, 3.32], 0.8, 0.8, 0.1, [Math.PI / 2, 0, 0], 16).box('#c3cacd', [e * 5.3, y - 0.7, 0.8], [0.3, 0.7, 2.4], 0.05); }
    const fin = new T.Shape(); fin.moveTo(-8.4, 0); fin.lineTo(-12.6, 5.6); fin.lineTo(-14.2, 5.6); fin.lineTo(-13, 0); fin.closePath(); const f = new T.ExtrudeGeometry(fin, { depth: 0.36, bevelEnabled: false }).rotateY(-Math.PI / 2); P.add(f, c, [0.18, y + 1.1, 0]).ball(c2, [0, y + 4.3, -11.8], [0.36, 0.95, 0.95]);
    for (const e of [-1, 1]) for (const [x, h, z] of BLINK.plane) P.add(new T.BoxGeometry(0.4, 0.4, 0.5), '#ff9a1f', [e * (x - 0.15), h, z]); const g = P.build(), Q = new Kit.Parts(); for (const [x, z] of [[0, 9], [-1.9, -1.6], [1.9, -1.6]]) { Q.cyl('#8d989e', [x, 1.5, z], 0.16, 0.16, 2.4, [0, 0, 0], 8); for (const e of [-1, 1]) Q.cyl('#262c34', [x + e * 0.34, 0.6, z], 0.6, 0.6, 0.4, [0, 0, Math.PI / 2], 12); }
    const gear = Q.build(); g.add(gear); g.userData.gear = gear; return g;
  }
  const LAMPS = 260, beam = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: texture(canvas(64, 64, g => { const c = g.createRadialGradient(32, 32, 0, 32, 32, 32); c.addColorStop(0, 'rgba(255,255,255,1)'); c.addColorStop(0.4, 'rgba(255,255,255,.42)'); c.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = c; g.fillRect(0, 0, 64, 64); }), renderer), transparent: true, opacity: 0.5, depthWrite: false, blending: T.AdditiveBlending, fog: false, ...decal }), LAMPS); beam.frustumCulled = false; beam.raycast = () => {}; group.add(beam);
  const FLASHES = 160, flashAt = new T.BufferAttribute(new Float32Array(FLASHES * 4), 4).setUsage(T.DynamicDrawUsage), flashes = (() => {       // [x, y, z, size]
    const g = new T.BufferGeometry(); g.setAttribute('position', flashAt);
    const o = new T.Points(g, new T.ShaderMaterial({ uniforms: { screen }, transparent: true, depthWrite: false,
      vertexShader: 'uniform float screen; attribute vec4 position4; void main(){ vec4 p = modelViewMatrix * vec4(position4.xyz, 1.); p.xyz *= 1. - .5 / max(1., -p.z); gl_PointSize = clamp(position4.w * screen * 1.3 / max(-p.z, 1.), 7. * screen / 540., screen * .4); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'void main(){ float r = length(gl_PointCoord - .5) * 2., a = pow(max(0., 1. - r), 2.); if (a < .004) discard; float core = smoothstep(.42, .26, r); gl_FragColor = vec4(mix(vec3(1., .42, .02), vec3(1., .74, .22), smoothstep(.24, .05, r)), max(core, a * .85)); }' }));
    g.setAttribute('position4', flashAt); o.frustumCulled = false; o.raycast = () => {}; group.add(o); return o;
  })();
  const live = [], where = {}, m4 = new T.Matrix4(), v3 = new T.Vector3(), quat = new T.Quaternion(), eul = new T.Euler(0, 0, 0, 'YXZ'), size = new T.Vector3(), WARM = col('#ffe2a0'), RED = col('#ff3028'), STROBE = col('#ffffff'), AMBER = col('#ff9a2f'); for (let i = 0; i < LAMPS; i++) beam.setColorAt(i, WHITE);
  function movers(race, lag, focus, t) {
    const list = race?.traffic || [], now = race ? Math.max(0, race.time + lag / 60) : 0; let n = 0, lit = 0;
    const beat = t % 0.72 < 0.42, flash = (car, p, up, away) => { if (!beat || !p.sign || away > 260) return; const s = Math.sin(p.h), c = Math.cos(p.h), big = car.kind === 'plane'; for (const e of [1, -1]) if (p.sign === e || p.sign === 2) { for (const [x, y, z] of BLINK[car.kind]) if (lit < FLASHES) flashAt.setXYZW(lit++, p.x + c * x * e + s * z, p.y + y + up, p.z - s * x * e + c * z, big ? 3.6 : 2.2); if (away < 120) { const out = big ? 9 : car.wide / 2 + 1; light(p.x + c * out * e, p.y + 0.12, p.z - s * out * e, p.h, big ? 9 : 3.4, big ? 8 : car.long + 1.5, AMBER); } } };
    const light = (x, y, z, h, w, long, c, pitch = 0) => { if (n >= LAMPS) return; beam.setMatrixAt(n, m4.compose(v3.set(x, y, z), quat.setFromEuler(eul.set(pitch, h, 0)), size.set(w, 1, long))); beam.setColorAt(n++, c); };
    list.forEach((car, i) => {
      if (!car.put) return; const set = PAINT[car.kind], key = car.kind === 'plane' ? 'plane' + car.livery : car.kind + (set ? car.id % set.length : car.kind === 'cart' ? car.id % 3 : '');
      let o = live[i]; if (!o || o.userData.key !== key) { if (o) group.remove(o); const src = models[key] ||= car.kind === 'plane' ? plane(car.livery) : vehicle(car.kind, set && set[car.id % set.length], car.id % 3); o = live[i] = car.kind === 'plane' ? src : src.clone(); o.userData = { ...src.userData, key, meshes: [] }; o.traverse(m => m.isMesh && o.userData.meshes.push(m)); o.rotation.order = 'YXZ'; group.add(o); }
      const p = Traffic.put(car, now, where), away = focus ? Math.hypot(p.x - focus.x, p.z - focus.z) : 0, jet = car.kind === 'plane', blown = car.toss > 0 && car.wreck ? Math.min(1, (Race.K.WRECK - car.toss) / Traffic.gone) : 0, u = car.toss > 0 && !car.wreck ? 1 - car.toss / Race.K.TOSS : 0;
      o.visible = away < (jet ? 700 : 360) && blown < 1; if (!o.visible) return; const detail = away < (jet ? 110 : 62); if (o.userData.detail !== detail) { o.userData.detail = detail; for (const m of o.userData.meshes) if (m.userData.outline) m.visible = detail; else m.castShadow = detail; }
      if (jet && p.air < 1) flash(car, p, u > 0 ? 26 * u * (1 - u) : 0, away); else if (LAMPED[car.kind] && !(car.toss > 0)) flash(car, p, 0, away);
      if (jet) {                                                   // whatever hits it on the ground makes it hop
        const hop = u > 0 ? 26 * u * (1 - u) : 0, bank = p.air > 1 ? -Math.max(-0.42, Math.min(0.42, p.turn * 1.2)) : 0, flare = p.air > 1 ? -p.climb * 0.7 - 0.05 : 0; o.position.set(p.x, p.y + hop, p.z); o.rotation.set(flare, p.h, bank + (hop ? 0.16 * Math.sin(u * 25) : 0)); o.userData.gear.visible = p.air < 26;
        const s = Math.sin(p.h), c = Math.cos(p.h); if (Math.sin(t * 5 + i * 2) > 0.75) { light(p.x - s * 1, p.y + 7.2 + hop, p.z - c * 1, p.h, 5, 5, RED); for (const e of [-1, 1]) light(p.x + c * 12.5 * e - s * 3, p.y + 4.6 + hop, p.z - s * 12.5 * e - c * 3, p.h, 4, 4, STROBE); } if (p.air < 1 && p.speed > 0.5) light(p.x + s * 22, p.y + 0.12, p.z + c * 22, p.h, 10, 22, WARM); return;
      }
      const slope = p.climb; o.position.set(p.x, p.y + 34 * u * (1 - u), p.z); o.rotation.set(-slope - u * TAU * 2, p.h, 0); if (blown > 0) { o.position.y += 40 * blown * (1 - blown * 0.8); o.rotation.set(-blown * 7, p.h + blown * 5, blown * 4); } o.scale.setScalar(1 - blown ** 3 || 0.001);
      if (away > 190 || car.toss > 0 || car.kind === 'cart') return; const s = Math.sin(p.h), c = Math.cos(p.h), tail = car.long / 2 + 2.6, nose = car.long / 2 + 5.5;
      light(p.x - s * tail, p.y + 0.1 - Math.sin(slope) * tail, p.z - c * tail, p.h, car.wide * 1.1, 6.5, RED, -slope); light(p.x + s * nose, p.y + 0.1 + Math.sin(slope) * nose, p.z + c * nose, p.h, car.wide * 1.3, 11, WARM, -slope); if ((car.kind === 'tug' || car.kind === 'fuel' || car.kind === 'follow') && Math.sin(t * 7 + i) > 0.2) light(p.x, p.y + 3.1, p.z, p.h, 5, 5, AMBER);
    });
    for (let i = list.length; i < live.length; i++) if (live[i]) live[i].visible = false;
    flashes.visible = lit > 0; flashes.geometry.setDrawRange(0, lit); if (lit) flashAt.needsUpdate = true;
    beam.count = n; beam.instanceMatrix.needsUpdate = beam.instanceColor.needsUpdate = true;
  }
  /* A tug pushing two barges up the river */
  const barge = (() => { const b = new Batch(); for (const x of [-27, 14]) b.box('#8a4a3c', [x, 1, 0], [38, 3.4, 13]).box('#a86a50', [x, 2.9, 0], [36, 0.6, 11.4]).box(x < 0 ? '#c9b06a' : '#b8a05f', [x, 3.8, 0], [33, 1.6, 9]); b.box('#2f5f7a', [42, 1.2, 0], [15, 3.4, 9]).box('#f1f3f2', [42, 5, 0], [9, 4.4, 6.6]).box('#f1f3f2', [41, 9, 0], [5.4, 3.4, 5]).box(GLASS, [41, 9.4, 0], [5.6, 1.4, 5.2]).cyl('#c8443c', [46, 8.6, 0], 0.8, 4, { sides: 8 }); const m = b.mesh(Kit.toon); group.add(m); return m; })();

  const update = (t, focus, race, lag = 0) => {
    time.value = t; screen.value = renderer.getDrawingBufferSize(frame).y; if (!focus) return; follow(focus); movers(race, lag, focus, t);
    const bx = ((t * 3.4 + 260) % 1300) - 650; barge.position.set(bx, 0.05 * Math.sin(t), 118); barge.visible = Math.abs(bx + 330) > 0;
    for (const [m, reach] of cull) { const { center: c, radius } = m.geometry.boundingSphere; m.visible = Math.hypot(c.x - focus.x, c.z - focus.z) < radius + reach; }
  };
  update(0, pts[0]);
  return { group, sun, sky: HAZE, fog: [130, 760], update };
};

/* Its music: an easy, drizzly groove in D major */
Sound.addSong?.('columbia', section => ({ tempo: 122, parts: {
  A: section('D A Bm G D A G A', `f#5 . a5 . d6 - c#6 a5 | e5 . a5 . c#6 - b5 . | d5 . f#5 . b5 - a5 f#5 | g5 - . b5 a5 - . . |
    f#5 . a5 . d6 - e6 d6 | c#6 . a5 . e5 - a5 . | b5 . a5 g5 . f#5 e5 . | e5 - - - . . . .`),
  a: section('D A Bm G D A G D', `f#5 a5 . d6 . a5 f#5 . | e5 a5 . c#6 . a5 e5 . | d5 f#5 . b5 . f#5 d5 . | b5 . a5 . g5 . b5 . |
    d6 . c#6 d6 . a5 f#5 . | e5 . a5 c#6 . b5 a5 . | g5 . b5 . a5 . e5 . | d5 - - - . . a5 .`),
  B: section('G A F#m Bm Em A D D', `b5 - . g5 . a5 b5 . | c#6 - . a5 . b5 c#6 . | a5 - . f#5 . e5 f#5 . | d5 - . f#5 b5 - . . |
    g5 . b5 . e6 . d6 b5 | c#6 . a5 . e5 . g5 . | f#5 - - e5 d5 - - . | . . a5 . b5 . c#6 .`),
  C: section('Bm G D A Bm G A A', `b5 - - - f#5 - - - | g5 - - - d5 - - - | a5 - - - f#5 - a5 - | e5 - - - - - . . |
    d6 - - - b5 - - - | b5 - a5 - g5 - - - | a5 - c#6 - e6 - - - | c#6 - - - a5 - - -`) },
  form: [['A', 'pluck', 'roll', 1], ['a', 'bell', 'roll', 2], ['B', 'reed', 'chop', 2], ['C', 'flute', 'pad', 1], ['A', 'reed', 'roll', 2], ['B', 'pluck', 'chop', 2], ['a', 'flute', 'roll', 2], ['C', 'bell', 'pad', 1, 2], ['A', 'pluck', 'roll', 2, 2], ['B', 'bell', 'chop', 2, 2]], starts: [0, 2, 4, 3] }));
