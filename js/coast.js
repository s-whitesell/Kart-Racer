/* Pelican Coast as a place: a seaside town, its pier and boardwalk, and a cliff highway above a sunset sea. Built with the tools of world.js.
   Placement is by Track (s along the lap, d left of centre; the sea is on the left all the way round) or by map position:
   map(x, y) has x to the right and y up, as on the minimap. Seeded, so the town is always the same. */
{
  const T = THREE, Track = globalThis.Track.course('coast'), { pts, N, L, zones } = Track, TAU = Math.PI * 2;
  const { Batch, shape, unitBall, canvas, texture, fitText, makePlants, makeSun, smooth, lerp, clamp01, decal } = World.tools;
  const SECTORS = 22, PIER = zones.pier, BRIDGE = zones.bridge, HAZE = '#f3a58c';
  const SUN = new T.Vector3(0.93, 0.105, -0.35).normalize();       // low over the sea in the west
  const LAMP = '#ffe9a8', WINDOW = ['#ffe08a', '#ffd06a', '#fff0b8', '#ffc65c'];
  const PAINT = ['#ff9f8a', '#ffd38c', '#8fd6c9', '#9cc7f2', '#f7b7cf', '#fff0cf', '#c5b3f0', '#b9dd9a', '#ffb870', '#7fc4d8'], STUCCO = ['#fff1da', '#ffe3c2', '#ffd9c4', '#fbeee6'], TRIM = ['#ffffff', '#2f7f8f', '#e8574a', '#4b5fa8', '#2c9c7c', '#f2a93b'];

  let seed = 11;
  const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
  const pick = list => list[Math.floor(rnd() * list.length)];
  const map = (x, y) => ({ x: -x, z: y });
  const inside = ([a, b], s) => s >= a && s <= b;
  const tunnelAt = s => zones.tunnels.some(t => inside(t, s));
  const { alley, trestle, boulders, lanes: LANES } = Track, HW = Track.at(900).half;      // half the highway's width
  const mouth = i => alley.d[i] === alley.d[i] && !alley.apart(i) && alley.d[i] + alley.wide > pts[i].half;      // where the trestle leaves the road there is no wall
  const kindAt = s => inside(PIER, s) ? 'pier' : inside(zones.highway, s) ? 'highway' : 'street';

  /* ---------- the lie of the land ---------- */
  const SHORE = [[352, 540], [342, 420], [332, 330], [324, 262], [344, 200], [384, 152], [434, 118], [444, 98], [462, 60], [466, -60], [456, -150], [420, -196], [372, -214], [330, -235], [270, -252], [180, -240], [100, -210], [0, -176], [-110, -236],
    [-240, -210], [-350, -248], [-440, -150], [-392, -10], [-456, 130], [-388, 238], [-306, 222], [-286, 196], [-246, 148], [-206, 176], [-182, 216], [-152, 262], [-128, 322], [-96, 430], [-90, 540]].map(([x, y]) => map(x, y));
  function shoreDistance(x, z) {                                   // + on land
    let best = Infinity, odd = false;
    for (let i = 0, j = SHORE.length - 1; i < SHORE.length; j = i++) {
      const a = SHORE[i], b = SHORE[j], ux = b.x - a.x, uz = b.z - a.z, f = clamp01(((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz));
      best = Math.min(best, (x - a.x - ux * f) ** 2 + (z - a.z - uz * f) ** 2);
      if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) odd = !odd;
    }
    return Math.sqrt(best) * (odd ? 1 : -1);
  }
  function nearest(x, z) {
    let best = Infinity, hint = 0;
    for (let i = 0; i < N; i += 6) { const p = pts[i], q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < best) { best = q; hint = i; } }
    return Track.project(x, z, hint);
  }
  const wave = (x, z) => 0.55 * Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.025 + 0.4) + 0.3 * Math.sin(x * 0.05 - z * 0.043) + 0.15 * Math.cos(x * 0.1 + z * 0.09);
  const townness = x => smooth(20, -70, x);                        // 1 east of the hills

  function makeLand() {
    const X0 = -600, Z0 = -420, CELL = 6, W = 208, H = 162, count = W * H;
    const height = new Float32Array(count), seen = new Float32Array(count), dist = new Float32Array(count), road = new Uint8Array(count), rock = new Float32Array(count);
    for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q++) {
      const x = X0 + i * CELL, z = Z0 + j * CELL, p = nearest(x, z), D = p.dist, w = wave(x, z), over = inside(PIER, p.s) || inside(BRIDGE, p.s), room = p.half;
      let sum = 0, weight = 0;
      if (D > room + 6) for (let k = 0; k < N; k += 14) { const r = pts[k], u = 1 / ((r.x - x) ** 2 + (r.z - z) ** 2) ** 2; sum += r.y * u; weight += u; }
      const flat = D > room + 6 ? lerp(p.y, sum / weight, smooth(room + 6, room + 40, D)) : p.y;
      let shore = shoreDistance(x, z); if (!over) shore = Math.max(shore, room + 9 - D);
      const t = townness(x), beach = smooth(-300, -360, x), wild = (1 - t) * smooth(room + 4, room + 70, D);
      let y = flat - 0.35 + w * 1.2 * smooth(room + 5, room + 25, D);
      if (kindAt(p.s) === 'highway' && p.d < 0) y += 8 * smooth(room + 3, room + 20, D);                // the hillside is cut away for the road
      y += wild * (13 + 11 * w) + 26 * smooth(300, 460, z) * smooth(room + 30, room + 120, D);
      // hills the tunnels go through
      for (const [a, b] of zones.tunnels) {
        const off = p.s < a ? a - p.s : p.s > b ? p.s - b : 0, along = 1 - smooth(0, 46, off);
        if (along > 0) y += 19 * along * (1 - smooth(34, 84, D)) * (off ? smooth(room + 3, room + 9, D) : 1);
      }
      // well below the trestle
      const m = alley.d[p.i]; if (m === m && p.d > p.half && p.d < m + alley.wide + 5) { const { COVE, deck } = trestle, road = Track.at(p.s).y, lane = road + Track.rise(p.s, m); y = Math.min(y, inside([COVE.from, COVE.to], p.s) ? deck(p.s) - 4 : (p.d > m - alley.wide - 4 ? lane - 0.4 : Math.min(road, lane)) - 2.2); }
      const sea = -7 + w, on = beach > 0.5 ? smooth(-24, 24, shore) : smooth(-3, 7, shore + w * 2);
      y = lerp(sea, Math.max(y, sea), on);
      seen[q] = y; dist[q] = D - room; rock[q] = (1 - beach) * (1 - smooth(6, 15, shore + w * 3)) * (over ? 0.8 : 1);
      road[q] = tunnelAt(p.s) ? 2 : over ? 0 : 1;
      height[q] = y - (road[q] === 1 ? 1.1 * (1 - smooth(-1.5, 1.5, dist[q])) : 0);          // tucked well under the road deck
    }
    const y = (x, z) => {
      const fx = Math.max(0, Math.min(W - 1.001, (x - X0) / CELL)), fz = Math.max(0, Math.min(H - 1.001, (z - Z0) / CELL)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, q = j * W + i;
      return lerp(lerp(height[q], height[q + 1], u), lerp(height[q + W], height[q + W + 1], u), v);
    };
    return { X0, Z0, CELL, W, H, height, seen, dist, road, rock, y };
  }

  function addLand(group, land) {
    const { X0, Z0, CELL, W, H, height, seen, dist, road, rock } = land, count = W * H;
    const P = new Float32Array(count * 3), M = new Float32Array(count * 3), C = new Float32Array(count * 3), idx = [];
    const [grass, gold, dry, sand, wet, stone, dark, paving] = ['#7fae4c', '#d9b458', '#b9a24c', '#ffd9a0', '#d3a27c', '#c98f6c', '#8a5a58', '#cdb8b0'].map(c => new T.Color(c)), c = new T.Color(), n = new T.Vector3();
    for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q++) {
      const x = X0 + i * CELL, z = Z0 + j * CELL, y = seen[q], w = wave(x * 1.7 + 40, z * 1.7), t = townness(x);
      P.set([x, height[q], z], q * 3);
      n.set(seen[q - (i > 0)] - seen[q + (i < W - 1)], 2 * CELL, seen[q - (j > 0 ? W : 0)] - seen[q + (j < H - 1 ? W : 0)]).normalize(); M.set([n.x, n.y, n.z], q * 3);
      c.copy(grass).lerp(gold, smooth(-0.35, 0.35, w) * (0.85 - 0.45 * t)).lerp(dry, smooth(0.4, 0.8, w) * 0.6);
      c.lerp(paving, 0.9 * t * (1 - smooth(16, 26, dist[q])));
      c.lerp(sand, 1 - smooth(2.4, 4, y)).lerp(wet, 1 - smooth(0.1, 0.8, y));
      c.lerp(stone, Math.max(smooth(0.9, 0.72, n.y), rock[q])).lerp(dark, rock[q] * smooth(-0.1, 0.5, Math.sin(y * 0.8 + w * 3)) * 0.5);
      C.set([c.r, c.g, c.b], q * 3);
      if (!i || !j) continue;
      const quad = [q - W - 1, q - W, q - 1, q], low = Math.min(...quad.map(k => dist[k]));
      if (quad.every(k => dist[k] < -3 && road[k]) || quad.every(k => height[k] < -4.5)) continue;                    // under the road or deep under water
      if (low < 5 && quad.some(k => road[k] === 2) && quad.some(k => road[k] !== 2)) continue;                         // the portals stand here
      idx.push(quad[0], quad[2], quad[1], quad[1], quad[2], quad[3]);
    }
    const g = new T.BufferGeometry();
    for (const [name, data] of [['position', P], ['normal', M], ['color', C]]) g.setAttribute(name, new T.BufferAttribute(data, 3));
    g.setIndex(idx);
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; group.add(m);
  }

  /* The rock face below the highway: a skirt hung from the outer edge of the road, in layers */
  function addCliffs(sector) {
    const BANDS = ['#8fae52', '#d9a878', '#bf7f62', '#d49a72', '#a9685a', '#c78a68', '#7d5058'].map(c => new T.Color(c)), ROWS = 9;
    const start = pts.findIndex(p => p.s > 262), row = i => {
      const p = pts[i], out = [], n = wave(p.x * 2.2, p.z * 2.2), n2 = Math.sin(p.s * 0.11) * 0.6 + Math.sin(p.s * 0.29 + 1) * 0.4;
      for (let k = 0; k <= ROWS; k++) {
        const f = Math.max(0, k - 1) / (ROWS - 1), jag = k > 1 ? Math.sin(p.s * 0.37 + k * 2.1) * 0.9 + n2 * 1.8 : 0;
        const d = p.half + (k === 0 ? 1.2 : 4.6 + n * 1.6 + f * 11 + jag + (k % 2 ? 0.9 : 0)), m = alley.d[i],
          under = m === m && Math.abs(d - m) < alley.wide + 1.6 ? p.y + Track.rise(p.s, m) - 0.9 : 99, y = Math.min(under, k === 0 ? p.y - 0.5 : lerp(p.y - 0.5, -8, f ** 0.9));      // it dips under the trestle
        out.push([p.x + Math.cos(p.h) * d, y, p.z - Math.sin(p.h) * d]);
      }
      return out;
    };
    const a = new T.Vector3(), b = new T.Vector3(), nn = new T.Vector3();
    let last = null;
    for (let i = start; i < N && pts[i].s < 1744; i += 2) {
      const s = pts[i].s, now = inside([BRIDGE[0] + 2, BRIDGE[1] - 2], s) ? null : row(i);
      if (now && last) for (let k = 0; k < ROWS; k++) {
        const o = sector(s), A = last[k], B = now[k], D = last[k + 1], E = now[k + 1], q = o.size, c = BANDS[k === 0 ? 0 : 1 + (k * 5 + (Math.sin(s * 0.045 + k * 1.7) > 0.55 ? 1 : 0)) % 6];
        nn.crossVectors(a.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]), b.set(D[0] - A[0], D[1] - A[1], D[2] - A[2])).normalize(); if (nn.y < 0) nn.negate();
        for (const v of [A, B, D, E]) o.vertex(v[0], v[1], v[2], nn.x, nn.y, nn.z, c);
        o.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
      last = now;
    }
  }

  /* ---------- sky and sea share the same sunset ---------- */
  const DUSK = `
    vec3 horizon(vec3 n, vec3 sun){ float a = .5 + .5 * dot(normalize(n.xz + 1e-5), normalize(sun.xz)); return mix(vec3(.80, .33, .36), vec3(1., .47, .13), a * a * a); }`;
  function addSky(group) {
    const sky = new T.Mesh(new T.SphereGeometry(1, 24, 16), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN } },
      vertexShader: 'varying vec3 v; void main(){ v = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 v; uniform vec3 sun; ${DUSK}
        void main(){ vec3 n = normalize(v); float y = max(n.y, 0.), s = dot(n, sun);
          vec3 c = mix(horizon(n, sun), vec3(.86, .26, .38), smoothstep(.03, .22, y));
          c = mix(c, vec3(.33, .16, .47), smoothstep(.16, .46, y)); c = mix(c, vec3(.075, .09, .33), smoothstep(.4, .95, y));
          c += vec3(.55, .26, .05) * pow(max(s, 0.), 14.) + vec3(.4, .2, .04) * pow(max(s, 0.), 90.);
          float stripes = smoothstep(.0, .012, abs(fract(y * 26.) - .5) - .16 - .5 * smoothstep(.0, .11, y));      // the sun sinks into bands of haze
          c = mix(c, mix(vec3(1., .42, .12), vec3(1., .93, .55), smoothstep(.03, .19, y)), smoothstep(.9925, .9932, s) * mix(1., stripes, 1. - smoothstep(.06, .1, y)));
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }));
    sky.frustumCulled = false; sky.renderOrder = -1; group.add(sky);
  }

  function addSea(group, renderer, land, time) {
    const { W, H, seen, X0, Z0, CELL } = land, S = 2, w = (W - 1) * S, h = (H - 1) * S;
    // red: how close to the shore, for shallows and foam
    const bed = texture(canvas(w, h, g => {
      const img = g.createImageData(w, h);
      for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) {
        const i = Math.floor(x / S), j = Math.floor(y / S), u = (x % S) / S, v = (y % S) / S, q = j * W + i;
        const depth = -lerp(lerp(seen[q], seen[q + 1], u), lerp(seen[q + W], seen[q + W + 1], u), v);
        img.data[o] = 255 * clamp01(1 - depth / 7); img.data[o + 3] = 255;
      }
      g.putImageData(img, 0, 0);
    }), renderer);
    bed.colorSpace = T.NoColorSpace;
    const m = new T.Mesh(new T.PlaneGeometry(3200, 3200).rotateX(-Math.PI / 2), new T.ShaderMaterial({
      uniforms: { time, bed: { value: bed }, sun: { value: SUN }, box: { value: new T.Vector4(X0, Z0, (W - 1) * CELL, (H - 1) * CELL) } },
      vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 p; uniform float time; uniform sampler2D bed; uniform vec3 sun; uniform vec4 box; ${DUSK}
        void main(){
          vec3 e = p - cameraPosition; float far = length(e); vec3 n = e / far;
          vec2 uv = (p.xz - box.xy) / box.zw; float near = texture2D(bed, clamp(vec2(uv.x, 1. - uv.y), 0., 1.)).r;
          vec2 g = vec2(dot(p.xz, normalize(sun.xz)), dot(p.xz, normalize(vec2(-sun.z, sun.x))));       // swell rolls in from the sun
          float swell = sin(g.x * .42 + sin(g.y * .06 + time * .4) * 1.8 + time * 1.1) * (.6 + .4 * sin(g.y * .11 + sin(g.x * .05) * 2. + time * .3));
          float fine = 1. - smoothstep(.05, .7, fwidth(g.x * .42));
          vec3 c = mix(vec3(.035, .13, .30), vec3(.06, .36, .42), smoothstep(.15, .85, near));
          float graze = pow(1. - max(-n.y, 0.), 4.);
          c = mix(c, horizon(n, sun) * vec3(.92, .8, .95), .08 + .66 * graze);
          c += vec3(.16, .1, .12) * smoothstep(.45, .95, swell) * fine * .7;
          // the road of light the sun lays on the water, broken up by the waves
          float a = max(dot(normalize(n.xz), normalize(sun.xz)), 0.), lane = pow(a, 60.) + .45 * pow(a, 700.);
          float chop = .5 + .5 * sin(p.x * .55 + 2.5 * sin(p.z * .21 + time) + time * 1.3) * sin(p.z * .7 + 2. * sin(p.x * .17 - time * .7));
          c += vec3(1., .55, .2) * lane * mix(.75, smoothstep(.4, .75, chop) * 1.5, fine) * (.4 + .6 * graze);
          float lap = near + .035 * sin(time * 1.1 + p.x * .12 + p.z * .1) + .02 * sin(p.x * .7 + p.z * .6);
          c = mix(c, vec3(1., .86, .78), smoothstep(.84, .87, lap) * (1. - smoothstep(.9, .97, lap)) * .5); c = mix(c, vec3(.80, .50, .42), smoothstep(.92, .98, lap) * .6);
          c = mix(c, vec3(1., .84, .76), smoothstep(.02, .0, abs(lap - .72)) * .5);
          c = mix(c, horizon(n, sun), smoothstep(500., 1400., far));
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }));
    group.add(m);
  }

  function addClouds(group) {
    const b = new Batch();
    for (let i = 0; i < 26; i++) {
      const a = i * TAU / 26 + rnd(-0.1, 0.1), r = rnd(620, 900), y = rnd(90, 330), k = rnd(0.7, 1.6), c = Math.cos(a + 1.57), s = Math.sin(a + 1.57);
      const low = 1 - smooth(90, 330, y), tone = new T.Color('#b46a9c').lerp(new T.Color('#ffb38a'), 0.35 + 0.6 * low);
      for (let j = 0; j < 5; j++) { const u = (j - 2) * 34 + rnd(-8, 8); b.ball(tone, [Math.cos(a) * r + u * c * k, y + rnd(-4, 4), Math.sin(a) * r + u * s * k], [30 * k, rnd(3, 7) * k, 30 * k], 10, 5); }
    }
    const m = new T.Mesh(b.geometry(), new T.MeshBasicMaterial({ vertexColors: true, fog: false })); group.add(m);
    return time => { m.rotation.y = time * 0.002; };
  }

  /* ---------- lettering ---------- */
  const cells = {};
  const SHOPS = [['SALTY SPOON', '#2f7f8f'], ['TIDEPOOL TOYS', '#e8574a'], ['WAX & WAVES', '#4b5fa8'], ['THE FOG HORN', '#3d4a6b'], ['PELICAN POST', '#d9822b'], ['TAFFY TOWN', '#e0568f'], ['SEA BISCUITS', '#2c9c7c'], ['KELP & CO', '#4d8a3a'],
    ['SUNSET CINEMA', '#b8324f'], ['GULL BURGER', '#e8574a'], ['DRIFTWOOD CAFE', '#8a5a3c'], ['OTTER SPACE', '#5a4fb0'], ['BAIT EXPECTATIONS', '#2f7f8f'], ['CLAM JAM', '#c2446e'], ['LOST SANDALS', '#d9822b'], ['SAND WITCHES', '#6a4a9c']];
  function atlas(renderer) {
    const FONT = '"Arial Black", "Arial Rounded MT Bold", "Trebuchet MS", Arial, sans-serif';
    return texture(canvas(2048, 2048, g => {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const cell = (name, x, y, w, h, draw) => { cells[name] = [x, y, w, h]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(w, h); g.restore(); };
      cell('start', 0, 0, 2048, 256, (w, h) => {
        const f = g.createLinearGradient(0, 0, w, 0); f.addColorStop(0, '#ff5f6e'); f.addColorStop(0.5, '#ff9a3c'); f.addColorStop(1, '#ff5f6e'); g.fillStyle = f; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 64; i++) for (let j = 0; j < 2; j++) for (const y of [0, h - 32]) { g.fillStyle = (i + j) % 2 ? '#ffffff' : '#263a63'; g.fillRect(i * 32, y + j * 16, 32, 16); }
        g.font = `900 140px ${FONT}`; g.lineJoin = 'round'; g.lineWidth = 20; g.strokeStyle = '#263a63'; g.fillStyle = '#fff6d8'; g.strokeText('PELICAN COAST', w / 2, h / 2 + 8); g.fillText('PELICAN COAST', w / 2, h / 2 + 8);
      });
      SHOPS.forEach(([name, c], i) => cell('shop' + i, (i % 4) * 512, 256 + Math.floor(i / 4) * 128, 512, 128, (w, h) => {
        g.fillStyle = c; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff3d6'; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#fff3d6'; fitText(g, name, w / 2, h / 2 + 4, 66, w - 60);
      }));
      const roads = [['Lookout Tunnel', 'lights on, elbows in', '#0f8a5f'], ['Cliff Highway', 'slow traffic, all lanes', '#0f8a5f'], ['Driftwood Cove', 'EXIT 3', '#0f8a5f'], ['Old Town', 'please honk nicely', '#8a5a3c'], ['Barnacle Pier', 'mind the seagulls', '#1f6fb8'], ['Scenic Route 1½', 'keep looking left', '#8a5a3c'], ['Fog Point', 'usually over there', '#0f8a5f'], ['Boardwalk', 'taffy ahead', '#1f6fb8']];
      roads.forEach(([title, sub, c], i) => cell('road' + i, (i % 4) * 512, 768 + Math.floor(i / 4) * 256, 512, 256, (w, h) => {
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.beginPath(); g.roundRect(12, 12, w - 24, h - 24, 26); g.fill();
        g.fillStyle = '#ffffff'; fitText(g, title, w / 2, 96, 74, w - 70); g.fillStyle = '#fff3a0'; fitText(g, sub, w / 2, 182, 44, w - 70);
      }));
      const ads = [['PELICAN AIR', 'we carry it in our mouths', '#1f8fb8', '#fff3b0'], ['SEA-LION SNORE CO.', 'loud since 1904', '#5a4fb0', '#ffd21f'], ['SANDY’S SOCKS', 'free beach in every pair', '#e8574a', '#fff3d6'], ['FOGGY DAYS', 'sunscreen, just in case', '#2c9c7c', '#ffffff'], ['OTTERLY', 'hold hands while napping', '#d9822b', '#fff6d8'], ['TIDE TIMES', 'in. then out. every day!', '#3b4fa0', '#a8f0ff']];
      ads.forEach(([brand, line, c, c1], i) => cell('ad' + i, (i % 3) * 682, 1280 + Math.floor(i / 3) * 342, 680, 340, (w, h) => {
        g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.13)';
        for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(0, h * (0.62 + k * 0.1)); for (let x = 0; x <= w; x += 20) g.lineTo(x, h * (0.62 + k * 0.1) + 12 * Math.sin(x * 0.02 + k * 1.4)); g.lineTo(w, h); g.lineTo(0, h); g.fill(); }
        g.fillStyle = c1; fitText(g, brand, w / 2, h * 0.38, 110, w - 70); g.fillStyle = '#ffffff'; fitText(g, line, w / 2, h * 0.72, 46, w - 90); g.strokeStyle = '#ffffff'; g.lineWidth = 18; g.strokeRect(0, 0, w, h);
      }));
      for (const [name, dir, x] of [['bendLeft', -1, 1540], ['bendRight', 1, 1796]]) cell(name, x, 1964, 84, 84, (w, h) => {
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffcf3a'; g.fillRect(4, 4, w - 8, h - 8); g.fillStyle = '#d8344a'; g.translate(w / 2, h / 2); g.scale(dir * 0.33, 0.33);
        g.beginPath(); g.moveTo(-62, -92); g.lineTo(4, -92); g.lineTo(76, 0); g.lineTo(4, 92); g.lineTo(-62, 92); g.lineTo(10, 0); g.fill();
      });
    }), renderer);
  }
  class Panels {
    constructor() { this.pos = []; this.uv = []; this.idx = []; }
    /* Centre, heading of a driver looking straight at it, size, atlas cell */
    add(x, y, z, h, w, tall, name) {
      const [cx, cy, cw, ch] = cells[name], b = this.pos.length / 3, rx = -Math.cos(h) * w / 2, rz = Math.sin(h) * w / 2;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.pos.push(x + rx * u, y + v * tall / 2, z + rz * u); this.uv.push((cx + (u > 0 ? cw - 2 : 2)) / 2048, 1 - (cy + (v > 0 ? 2 : ch - 2)) / 2048); }
      this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    mesh(texture) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2)); g.setIndex(this.idx);
      return new T.Mesh(g, new T.MeshBasicMaterial({ map: texture, color: '#f4e2dc' }));
    }
  }

  /* ---------- the road ---------- */
  function surface(kind, renderer) {
    const wide = { street: 23, highway: HW * 2, pier: 22 }[kind];      // metres shown across one tile, which is 24 m long
    return texture(canvas(1024, 1024, (g, w, h) => {
      const m = w / wide, half = wide / 2, box = (d0, d1, y0, y1, c) => { g.fillStyle = c; g.fillRect((d0 + half) * m, y0 * h, (d1 - d0) * m, (y1 - y0) * h); };
      if (kind === 'pier') {
        const TONES = ['#c98f62', '#d49b6c', '#be8458', '#dba678', '#c68b5f'];
        for (let i = 0; i < 24; i++) {
          box(-half, half, i / 24, (i + 1) / 24, TONES[(i * 7) % 5]);
          for (let k = 0; k < 14; k++) { g.fillStyle = 'rgba(90,45,30,.13)'; g.fillRect(rnd(0, w), (i + rnd(0.15, 0.85)) / 24 * h, rnd(60, 260), 2); }
          box(-half, half, i / 24, i / 24 + 0.0045, '#7a4a38');
          for (const d of [-half + 1.2, -3.6, 3.6, half - 1.2]) { box(d - 0.09, d + 0.09, (i + 0.4) / 24, (i + 0.4) / 24 + 0.007, '#6b4438'); }
        }
        for (const e of [-1, 1]) box(e * 9.6 - 0.16, e * 9.6 + 0.16, 0, 1, '#fff0d2');
        return;
      }
      g.fillStyle = kind === 'street' ? '#94879c' : '#837a96'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 4200; i++) { g.fillStyle = i % 2 ? 'rgba(255,240,230,.05)' : 'rgba(40,20,70,.06)'; g.fillRect(rnd(0, w), rnd(0, h - 5), rnd(2, 6), rnd(2, 5)); }
      if (kind === 'street') {
        for (const d of [-0.32, 0.32]) box(d - 0.13, d + 0.13, 0, 1, '#ffc640');
        for (const e of [-1, 1]) {
          box(e * 7.6 - 0.12, e * 7.6 + 0.12, 0, 1, '#fff6e4');
          // cobbled gutters
          for (let i = 0; i < 24; i++) for (let k = 0; k < 4; k++) { const d = e * (8.2 + k * 0.85) - (e < 0 ? 0.8 : 0); box(d, d + 0.78, (i + (k % 2) * 0.5) / 24, (i + (k % 2) * 0.5 + 0.9) / 24, ['#c9a59a', '#d8b5a4', '#bb958f'][(i * 5 + k * 3) % 3]); }
        }
      } else {
        for (const d of LANES) box(d - 1.6, d + 1.6, 0, 1, 'rgba(255,240,230,.05)');
        for (const d of [-7.55, 7.55]) for (const y of [0.05, 0.55]) box(d - 0.2, d + 0.2, y, y + 0.22, '#fff6e4');
        for (const d of [-0.4, 0.4]) box(d - 0.16, d + 0.16, 0, 1, '#ffc640');
        for (const e of [-1, 1]) box(e * (HW - 0.8) - 0.18, e * (HW - 0.8) + 0.18, 0, 1, '#ffc640');
      }
    }), renderer, true);
  }
  /* A strip lying on the road from s0 to s1; across(p) gives its left and right edge there */
  function strip(o, s0, s1, across, lift, cols, uvAt) {
    const stops = [s0], step = L / N;
    for (let i = Math.ceil(s0 / step + 1e-6); i * step < s1 - 1e-6; i++) stops.push(i * step);
    stops.push(s1);
    const row = cols + 1, base = o.pos.length / 3;
    stops.forEach((s, r) => {
      const c = Track.at(s), [d1, d0] = across(c), cos = Math.cos(c.h), sin = Math.sin(c.h);
      for (let k = 0; k <= cols; k++) {
        const f = k / cols, d = lerp(d1, d0, f);
        o.pos.push(c.x + cos * d, c.y + lift + Track.rise(s, d), c.z - sin * d); o.nor.push(0, 1, 0); o.uv.push(...uvAt(f, s, (s - s0) / (s1 - s0)));
        if (r && k) { const q = base + r * row + k; o.idx.push(q - row - 1, q - row, q - 1, q - 1, q - row, q); }
      }
    });
  }
  function stripMesh(build, material) {
    const o = { pos: [], nor: [], uv: [], idx: [] }; build(o);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(o.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(o.nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(o.uv, 2)); g.setIndex(o.idx);
    const m = new T.Mesh(g, material); m.receiveShadow = true; return m;
  }

  function addRoad(group, renderer) {
    const full = p => [p.half + 0.05, -p.half - 0.05], tile = (f, s) => [f, s / 24], [h0, h1] = zones.highway;
    const parts = { street: [[0, h0], [h1, PIER[0]], [PIER[1], L]], highway: [[h0, h1]], pier: [PIER] };
    for (const kind in parts) for (const [a, b] of parts[kind]) for (let s = a; s < b - 1; s += 200)                // in lengths, so what is off-screen is skipped
      group.add(stripMesh(o => strip(o, s, Math.min(b, s + 200), full, 0, 4, tile), parts[kind].skin ||= new T.MeshLambertMaterial({ map: surface(kind, renderer) })));
    const chequer = texture(canvas(1024, 192, (g, w, h) => { for (let i = 0; i < 20; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#fff6e4' : '#2a2748'; g.fillRect(i * w / 20, j * h / 4, w / 20 + 1, h / 4 + 1); } }), renderer);
    group.add(stripMesh(o => strip(o, 0, 6, full, 0.03, 6, (f, s, t) => [f, t]), new T.MeshLambertMaterial({ map: chequer, ...decal })));
    // zebra crossings in town, and a steel joint wherever the surface changes
    const white = new T.MeshLambertMaterial({ color: '#fff1e0', ...decal }), steel = new T.MeshLambertMaterial({ color: '#5d5670', ...decal });
    group.add(stripMesh(o => { for (const s of [176, 246, 1902, 1990, 2056, 2104, 2186, 2300, 2414]) for (let d = -9; d <= 9; d += 2) strip(o, s, s + 3.4, () => [d + 0.55, d - 0.55], 0.035, 1, (f, q, t) => [f, t]); }, white));
    group.add(stripMesh(o => { for (const s of [h0, h1, ...PIER, ...BRIDGE]) strip(o, s - 0.5, s + 0.5, full, 0.035, 4, (f, q, t) => [f, t]); }, steel));

    const pulse = { value: 0 };
    const glow = new T.ShaderMaterial({
      uniforms: { time: pulse }, transparent: true, depthWrite: false, ...decal,
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 v; uniform float time;
        void main(){
          vec2 p = (v - .5) * vec2(6.8, 7.), q = abs(p) - vec2(2.6, 2.7); float edge = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .7, aa = fwidth(edge) + .02;
          float c = (p.y + abs(p.x) * .8 + 2.6) / 2.1, saw = abs(fract(c) - .5), w = fwidth(c) + .02;
          float chev = smoothstep(.27 + w, .27 - w, saw) * step(abs(p.x), 2.55) * step(0., c) * step(c, 3.), beat = .5 + .5 * sin(time * 5. - floor(c) * 1.5);
          vec3 col = mix(vec3(.0, .25, .75), vec3(.0, .55, .85), v.y);
          col = mix(col, mix(vec3(.2, .9, 1.), vec3(.95, 1., .8), beat), chev);
          col = mix(col, vec3(1., .97, .85), smoothstep(-.32 - aa, -.32 + aa, edge));
          gl_FragColor = vec4(col, 1. - smoothstep(-aa, aa, edge));
          #include <colorspace_fragment>
        }`,
    });
    group.add(stripMesh(o => Track.pads.forEach(p => strip(o, p.s - 3.5, p.s + 3.5, () => [p.d + 3.4, p.d - 3.4], 0.045, 3, (f, s, t) => [f, t])), glow));
    return pulse;
  }

  /* Edges of the road, as cross-sections outwards from the rail line: [out, up, face colour]; colours come in pairs that alternate along the road */
  const EDGES = {
    street: [[0, -0.1, 'a'], [0, 0.75, 'top'], [0.75, 0.75, 'a'], [0.75, 0.12, 'walk'], [5.2, 0.12, 'walk'], [5.2, -2.5]],                 // low wall and pavement
    parapet: [[0, -0.1, 'base'], [0, 0.35, 'a'], [0, 1, 'top'], [0.5, 1, 'a'], [0.5, -0.4, 'base'], [1.3, -0.6]],
    rockside: [[0, -0.1, 'base'], [0, 1.05, 'top'], [0.8, 1.05, 'base'], [0.8, 0, 'base'], [2.6, -1.5]],
    pier: [[0, -0.1, 'wood'], [0, 0.32, 'wood'], [0.4, 0.32, 'wood'], [0.4, 0, 'deck'], [1.7, 0, 'deck'], [1.7, -1.1, 'deck'], [0, -1.1]],
    lining: [[0, -0.1, 'base'], [0, 1.2, 'stripe'], [0, 1.7, 'tile'], [0.3, 6, 'tile'], [0.1, 6.6]],
  };
  const TINT = { base: ['#b9a7ad', '#b9a7ad'], a: ['#ff7d5e', '#fff0d8'], top: ['#fff6e4', '#fff6e4'], walk: ['#e2c6b4', '#d8baaa'], wood: ['#fff0d8', '#fff0d8'], deck: ['#a56a48', '#b57850'], stripe: ['#ffcf3a', '#2a2748'], tile: ['#e9d9d2', '#dccac8'] };
  for (const k in TINT) TINT[k] = TINT[k].map(c => new T.Color(c));
  function addEdges(sector) {
    for (let i = 0; i < N; i++) for (const side of [1, -1]) {
      if (side > 0 && mouth(i)) continue;
      const p0 = pts[i], ends = [p0, pts[(i + 1) % N]], s = p0.s, kind = tunnelAt(s) ? 'lining' : inside(PIER, s) ? 'pier' : inside(BRIDGE, s) ? 'parapet' : kindAt(s) === 'highway' ? (side > 0 ? 'parapet' : 'rockside') : 'street';
      const b = sector(s), shape = EDGES[kind], two = i % 4 < 2 ? 0 : 1;
      for (let k = 0; k + 1 < shape.length; k++) {
        const [d0, y0, face] = shape[k], [d1, y1] = shape[k + 1], len = Math.hypot(d1 - d0, y1 - y0), nd = -(y1 - y0) / len * side, ny = (d1 - d0) / len, c = TINT[face][two], q = b.size;
        for (const p of ends) { const cs = Math.cos(p.h), sn = Math.sin(p.h); for (const [d, y] of [[(p.half + d0) * side, y0], [(p.half + d1) * side, y1]]) b.vertex(p.x + cs * d, p.y + y, p.z - sn * d, cs * nd, ny, -sn * nd, c); }
        if (side > 0) b.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); else b.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
    }
  }

  /* ---------- buildings, drawn facing +z with the ground at 0 ---------- */
  const plane = () => shape('plane', () => new T.PlaneGeometry(1, 1));
  const prism = () => shape('prism', () => {                       // a gable roof: ridge along z, 1 x 1 x 1, standing on y = 0
    const g = new T.CylinderGeometry(0.5774, 0.5774, 1, 3, 1).toNonIndexed().rotateX(-Math.PI / 2), p = g.attributes.position;
    let y0 = 9, y1 = -9; for (let i = 0; i < p.count; i++) { y0 = Math.min(y0, p.getY(i)); y1 = Math.max(y1, p.getY(i)); }
    for (let i = 0; i < p.count; i++) p.setY(i, (p.getY(i) - y0) / (y1 - y0));
    g.computeVertexNormals(); g.setIndex([...Array(p.count).keys()]); return g;
  });
  const arch = () => shape('archway', () => { const s = new T.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0.5, 0.6); s.absarc(0, 0.6, 0.5, 0, Math.PI); s.lineTo(-0.5, 0); return new T.ShapeGeometry(s, 8); });
  const hip = () => shape('hip', () => new T.CylinderGeometry(0.25, 0.7071, 1, 4).rotateY(Math.PI / 4));

  /* b takes the solid parts, lit the bright ones; returns where a sign could hang: [height, width] */
  const BUILD = {
    house(b, lit, w, d, h) {                                       // a painted lady: gable, bay window, porch
      const c = pick(PAINT), t = pick(TRIM), roof = pick(['#7a5a7e', '#5f6f8f', '#8f5a55']);
      b.box(c, [0, h / 2 - 1, 0], [w, h + 2, d]).add(prism(), roof, [0, h - 0.1, 0], [0, 0, 0], [w * 1.16, w * 0.62, d * 1.1]).add(prism(), c, [0, h, 0.06], [0, 0, 0], [w * 0.98, w * 0.52, d * 1.1]);
      b.box('#ffffff', [0, h, d / 2 + 0.1], [w + 0.7, 0.35, 0.5]).box('#ffffff', [0, 3.5, d / 2 + 0.1], [w + 0.3, 0.3, 0.3]);
      const x = w * 0.22; b.box(t, [-x, h / 2 - 0.6, d / 2 + 0.7], [w * 0.36, h - 1, 1.5]).add(hip(), roof, [-x, h - 0.5, d / 2 + 0.6], [0, 0, 0], [w * 0.44, 1.3, 2]);
      for (let y = 1.9; y < h - 1.5; y += 3.2) { lit.add(plane(), pick(WINDOW), [-x, y, d / 2 + 1.47], [0, 0, 0], [w * 0.24, 1.8, 1]); if (y > 3) lit.add(plane(), pick(WINDOW), [x, y, d / 2 + 0.03], [0, 0, 0], [1.4, 1.8, 1]); }
      b.box(t, [x, 1.2, d / 2 + 0.05], [1.5, 2.8, 0.2]).box('#ffffff', [x, 3, d / 2 + 1], [3, 0.25, 2.2]).box('#e9d9cc', [x, -0.2, d / 2 + 1.1], [2.6, 0.8, 2]); for (const e of [-1, 1]) b.cyl('#ffffff', [x + e * 1.3, 1.5, d / 2 + 1.9], 0.12, 3, { sides: 5 });
      lit.ball(LAMP, [0, h + w * 0.24, d * 0.55 + 0.02], [0.8, 0.8, 0.12], 10, 6);
      return null;
    },
    shop(b, lit, w, d, h) {                                        // flat front, striped awning, sign
      const c = pick(PAINT), t = pick(TRIM);
      b.box(c, [0, h / 2 - 1, 0], [w, h + 2, d]).box('#fff6e4', [0, h + 0.2, 0.1], [w + 0.7, 0.8, d + 0.7]).box(t, [0, h + 1, d / 2 - 0.2], [w * 0.6, 1.3, 0.8]);
      lit.add(plane(), pick(WINDOW), [-w * 0.12, 1.5, d / 2 + 0.04], [0, 0, 0], [w * 0.62, 2.3, 1]); b.box(t, [w * 0.34, 1.2, d / 2 + 0.05], [1.5, 2.8, 0.2]).box(t, [0, 0.1, d / 2 + 0.08], [w, 0.6, 0.2]);
      const n = Math.round(w / 1.2), a = w / n; for (let i = 0; i < n; i++) b.box(i % 2 ? '#fff6e4' : t, [-w / 2 + a * (i + 0.5), 3.1, d / 2 + 0.95], [a, 0.14, 2.1], [0.42, 0, 0]);
      const cols = Math.max(2, Math.floor(w / 3)); for (let y = 6.6; y < h - 1; y += 3.1) for (let i = 0; i < cols; i++) { const x = (i + 0.5) * w / cols - w / 2; b.box('#fff6e4', [x, y - 1.15, d / 2 + 0.15], [1.9, 0.25, 0.5]); lit.add(plane(), pick(WINDOW), [x, y, d / 2 + 0.03], [0, 0, 0], [1.5, 1.9, 1]); }
      return [4.55, Math.min(w * 0.86, 8.4)];
    },
    casa(b, lit, w, d, h) {                                        // white walls, clay tiles, arches
      const c = pick(STUCCO), clay = '#cf6a45';
      b.box(c, [0, h / 2 - 1, 0], [w, h + 2, d]).add(hip(), clay, [0, h + 1.1, 0], [0, 0, 0], [w * 1.14, 2.4, d * 1.14]).box('#b5563a', [0, h, 0], [w * 1.12, 0.35, d * 1.12]);
      const n = Math.max(2, Math.floor(w / 3.4)); for (let i = 0; i < n; i++) { const x = (i + 0.5) * w / n - w / 2; lit.add(arch(), pick(WINDOW), [x, 0, d / 2 + 0.04], [0, 0, 0], [1.9, 2.7, 1]); if (h > 6.5) { lit.add(arch(), pick(WINDOW), [x, 4.6, d / 2 + 0.04], [0, 0, 0], [1.3, 1.8, 1]); b.box('#7a4a38', [x, 4.45, d / 2 + 0.4], [2, 0.2, 0.9]); b.ball('#ff5f8f', [x, 4.75, d / 2 + 0.6], [0.85, 0.35, 0.35], 6, 4); } }
      if (rnd() < 0.4) { b.box(c, [w * 0.28, h + 2.5, 0], [3.2, 5, 3.2]).add(hip(), clay, [w * 0.28, h + 5.7, 0], [0, 0, 0], [4, 1.6, 4]); lit.add(arch(), LAMP, [w * 0.28, h + 2.6, 1.63], [0, 0, 0], [1.3, 1.6, 1]); }
      return null;
    },
    shack(b, lit, w, d, h) {                                       // beach hut with surfboards against the wall
      const c = pick(PAINT); h = 4.4;
      for (let i = 0; i < 6; i++) b.box(i % 2 ? '#fff6e4' : c, [(i + 0.5) * w / 6 - w / 2, h / 2 - 1, 0], [w / 6, h + 2, d]);
      b.add(prism(), '#b5563a', [0, h - 0.1, 0], [0, 0, 0], [w * 1.2, 3, d * 1.2]); lit.add(plane(), LAMP, [-w * 0.1, 1.9, d / 2 + 0.05], [0, 0, 0], [w * 0.5, 1.6, 1]); b.box('#fff6e4', [-w * 0.1, 0.95, d / 2 + 0.4], [w * 0.56, 0.2, 0.9]);
      [['#ff5f6e', 0.36], ['#3fb6c9', 0.45]].forEach(([k, x]) => b.ball(k, [w * x, 1.7, d / 2 + 0.55], [0.42, 1.9, 0.12], 8, 6));
      return [3.6, w * 0.7];
    },
  };

  /* A straight beam from a to b, [x, y, z] each */
  const aim = new T.Matrix4(), turnTo = new T.Euler(), from = new T.Vector3(), to = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  function beam(o, color, a, b, wide, tall, extra = 0) {
    from.set(...a); to.set(...b); turnTo.setFromRotationMatrix(aim.lookAt(to, from, UP));
    o.box(color, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [wide, tall, from.distanceTo(to) + extra], [turnTo.x, turnTo.y, turnTo.z]);
  }

  /* ---------- everything along and around the road ---------- */
  function addScenery(group, land, renderer) {
    const batches = () => Array.from({ length: SECTORS }, () => new Batch()), near = batches(), far = batches(), bright = batches(), plain = batches(), small = batches(), sparkle = batches(), panels = new Panels(), print = atlas(renderer);
    const sectorOf = s => Math.min(SECTORS - 1, Math.floor(Track.mod(s, L) / L * SECTORS)), sector = s => near[sectorOf(s)], shine = s => bright[sectorOf(s)];
    const taken = [], claim = (x, z, r) => taken.push([x, z, r]), free = (x, z, r) => taken.every(t => (t[0] - x) ** 2 + (t[1] - z) ** 2 > (t[2] + r) ** 2);
    const atRoad = (s, build, turn = 0, minor = false) => { const p = Track.at(s), b = new Batch(), l = new Batch(); build(b, l, p.half); (minor ? detail : sector)(s).stamp(b, p.x, p.y, p.z, p.h + turn); (minor ? twinkle : shine)(s).stamp(l, p.x, p.y, p.z, p.h + turn); return p; };
    const detail = s => small[sectorOf(s)], twinkle = s => sparkle[sectorOf(s)];       // small things, not drawn far away
    const spot = (s, e, out) => Track.point(s, e * (Track.at(s).half + out));       // so far outside the rail on side e
    const facing = (p, e) => p.h - e * Math.PI / 2;                                 // turned towards the road from side e

    for (const a of alley.spans) for (let s = a.from; s < a.to; s += 5) { const q = Track.point(s, trestle.middle(s)); claim(q.x, q.z, 8); }
    addEdges(s => plain[sectorOf(s)]); addCliffs(s => plain[sectorOf(s)]);

    /* Start gate between two giant surfboards */
    atRoad(3, (b, lit, half) => {
      const x = half + 1.9;
      for (const e of [-1, 1]) {
        b.ball(e > 0 ? '#ff6f61' : '#2fb0b8', [e * x, 7.6, 0], [1.75, 9.6, 0.5], 18, 14).ball('#fff6e4', [e * x, 7.6, -0.12], [1.1, 8.6, 0.46], 16, 12).box(e > 0 ? '#ffcf3a' : '#ff9a3c', [e * x, 7.6, -0.3], [0.3, 13, 0.62]).cyl('#8a5a3c', [e * x, 0, 0], 2, 1.6, { sides: 12 });
        for (let i = 0; i < 7; i++) lit.ball(LAMP, [e * (x - 3 - i * 1.9), 15.1, 0], 0.32, 7, 5);
      }
      b.box('#263a63', [0, 12.2, 0], [half * 2 + 3.8, 4, 1]).box('#ffcf3a', [0, 14.4, 0], [half * 2 + 3.4, 0.45, 1.3]).box('#ffcf3a', [0, 10, 0], [half * 2 + 3.4, 0.45, 1.3]);
    });
    { const p = Track.point(2.4, 0), q = Track.point(3.6, 0), w = Track.at(3).half * 2 + 1; panels.add(p.x, p.y + 12.2, p.z, p.h, w, w / 8, 'start'); panels.add(q.x, q.y + 12.2, q.z, q.h + Math.PI, w, w / 8, 'start'); }
    for (const e of [-1, 1]) { const p = spot(3, e, 2); claim(p.x, p.z, 3); }

    /* Tunnels: portals of rough stone, a rounded roof and rows of lights. Beside the lining, dark doorways that the highway traffic uses */
    zones.tunnels.forEach(([a, b], n) => {
      for (let i = pts.findIndex(p => p.s >= a), end = pts.findIndex(p => p.s >= b); i < end; i++) {
        const o = sector(pts[i].s), l = shine(pts[i].s), SIDES = 10, c = [new T.Color('#c9b2b4'), new T.Color('#bda4ab')][(i >> 1) % 2];
        for (let k = 0; k < SIDES; k++) {
          const q = o.size;
          for (const p of [pts[i], pts[i + 1]]) for (const j of [k, k + 1]) { const t = Math.PI * j / SIDES, d = Math.cos(t) * (p.half + 0.1), y = 6.6 + Math.sin(t) * 4.2, cs = Math.cos(p.h), sn = Math.sin(p.h); o.vertex(p.x + cs * d, p.y + y, p.z - sn * d, -cs * Math.cos(t), -Math.sin(t), sn * Math.cos(t), c); }
          o.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
        }
        if (i % 5 === 0) for (const d of [-0.5, 0.5]) { const p = Track.point(pts[i].s, d * pts[i].half); l.box('#ffedb0', [p.x, p.y + 10, p.z], [0.7, 0.25, 3.2], [0, p.h, 0]); }
      }
      [[a, 0], [b, Math.PI]].forEach(([s, turn], m) => {
        atRoad(s, (o, l, half) => {
          const w = 13, top = 13.5;
          for (const e of [-1, 1]) for (let y = 0; y < 5; y++) o.box(['#c08f78', '#ad7c6c', '#cf9f84'][(y + (e > 0 ? 1 : 0)) % 3], [e * (half + w / 2 + (y % 2) * 0.3), -1.2 + y * 3.4 + 1.2, -1], [w, 3.4, 7]);
          for (let i = -7; i <= 7; i++) o.box(i % 2 ? '#e2b698' : '#fff0d8', [i * (half * 2 + 2) / 15, top - 0.6 - Math.abs(i) * 0.24, -4.2], [(half * 2 + 2) / 15 + 0.1, 4.6, 1.8]);
          for (let k = 0; k < 10; k++) {                          // stone between the rounded roof and the lintel
            const u = k / 10 * 2 - 1, v = u + 0.2, x0 = u * (half + 1), x1 = v * (half + 1), roof = t => 6 + 4.3 * Math.sqrt(Math.max(0, 1 - (t * (half + 1) / (half - 0.5)) ** 2)), q = o.size, c = new T.Color(k % 2 ? '#b98a78' : '#c99a86');
            for (const [x, yy] of [[x0, roof(Math.max(-1, u))], [x1, roof(Math.min(1, v))], [x0, 17], [x1, 17]]) o.vertex(x, yy, 0.15, 0, 0, -1, c);
            o.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3, q, q + 1, q + 2, q + 1, q + 3, q + 2);
          }
          o.box('#ad7c6c', [0, top + 3.6, -1], [half * 2 + w * 2 + 1, 4.4, 7]).box('#7fa04c', [0, top + 6, -1], [half * 2 + w * 2 + 2.4, 1, 8.4]);
          for (const x of [-half - 5, half + 5]) o.ball('#6f9a48', [x, top + 6.8, -1], [5, 2.2, 3.6], 9, 5);
        }, turn);
        for (const e of [-1, 1]) { const p = spot(s, e, 7); claim(p.x, p.z, 9); }
        if (!m) { const p = Track.at(s); panels.add(p.x - Math.sin(p.h) * 5.3, p.y + 17.3, p.z - Math.cos(p.h) * 5.3, p.h, 11, 5.5, n ? 'road3' : 'road0'); }
      });
      const t = n ? [Track.zones.tunnels[1][0] + 22, 40] : [Track.zones.tunnels[0][0] + 22, 34];
      for (const e of [-1, 1]) for (let i = 0; i < 4; i++) {           // the side roads: black, with a lit frame
        const s = t[0] + (i + 0.5) * t[1] / 4, p = Track.at(s), l = shine(s), d = e * (p.half - 0.12), x = p.x + Math.cos(p.h) * d, z = p.z - Math.sin(p.h) * d;
        const o = new Batch().box('#1d1730', [0, 2.9, 0], [0.12, 6, t[1] / 4 + 0.6]).box('#ffb43a', [-e * 0.1, 6, 0], [0.16, 0.4, t[1] / 4 + 0.6]); l.stamp(o, x, p.y, z, p.h);
      }
    });

    /* The bridge over Driftwood Cove: two ribs, uprights and a deck beam */
    {
      const [a, b] = BRIDGE, steps = 26, mid = Track.at((a + b) / 2);
      for (const e of [-1, 1]) {
        let last = null;
        for (let i = 0; i <= steps; i++) {
          const u = i / steps * 2 - 1, p = Track.point(lerp(a, b, i / steps), e * (mid.half - 2)), y = lerp(p.y - 3.2, -7, u * u), now = [p.x, y, p.z], o = sector((a + b) / 2);
          if (last) beam(o, '#e9d3c4', last, now, 2.6, 2.6, 0.8);
          if (i % 2 === 0) o.box('#f2dfd0', [p.x, (p.y - 1 + y) / 2, p.z], [1.3, p.y - 1 - y, 1.3], [0, p.h, 0]);
          last = now;
        }
      }
      for (let i = pts.findIndex(p => p.s > a - 6); pts[i].s < b + 6; i++) {        // sides of the deck
        const o = sector(pts[i].s), c = new T.Color('#d9bfb2'); for (const e of [-1, 1]) {
          const q = o.size; for (const p of [pts[i], pts[i + 1]]) { const d = e * (p.half + 1.3), cs = Math.cos(p.h), sn = Math.sin(p.h); for (const y of [-0.6, -3]) o.vertex(p.x + cs * d, p.y + y, p.z - sn * d, cs * e, 0, -sn * e, c); }
          if (e > 0) o.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); else o.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
        }
      }
    }

    /* The pier: piles, railings, lamps, huts on platforms of their own */
    for (let s = PIER[0] + 6; s < PIER[1] - 3; s += 4) {
      const n = Math.round((s - PIER[0]) / 4);
      atRoad(s, (b, l, half) => {
        for (const e of [-1, 1]) {
          b.box('#fff0d8', [e * (half + 0.55), 0.75, 0], [0.24, 1.5, 0.24]); for (const y of [0.85, 1.4]) b.box('#fff6e4', [e * (half + 0.55), y, 2], [0.12, 0.16, 4.1]);
          if (n % 3 === 0) b.cyl('#7a4f40', [e * (half - 1), -7, 0], 0.55, 13, { sides: 7 }).box('#6b4438', [0, -2, 0], [half * 2, 0.7, 0.5]);
          if (n % 6 === (e > 0 ? 1 : 4)) { b.cyl('#2f7f8f', [e * (half + 1.1), 3, 0], 0.14, 6, { sides: 6 }).cyl('#2f7f8f', [e * (half + 1.1), 6.1, 0], 0.6, 0.35, { top: 0.4, sides: 8 }); l.ball(LAMP, [e * (half + 1.1), 5.65, 0], 0.45, 8, 6); }
        }
      });
    }
    [[2498, 1], [2560, 1], [2668, 1], [2712, 1], [2775, 1], [2532, -1], [2622, -1], [2746, -1]].forEach(([s, e], i) => {
      const p = spot(s, e, 7.4), y = p.y, b = sector(s), l = shine(s), ry = facing(p, e), o = new Batch(), lit = new Batch();
      o.box('#a56a48', [0, -0.5, 0.4], [15, 1, 12.4]); for (const x of [-6, 6]) for (const z of [-4, 4]) o.cyl('#7a4f40', [x, -7, z], 0.5, 13, { sides: 6 });
      const hang = BUILD[i % 3 === 1 ? 'shop' : 'shack'](o, lit, 9.5, 7, 6.4); b.stamp(o, p.x, y, p.z, ry); l.stamp(lit, p.x, y, p.z, ry); claim(p.x, p.z, 8);
      panels.add(p.x + Math.sin(ry) * 4.35, y + hang[0], p.z + Math.cos(ry) * 4.35, ry + Math.PI, hang[1], hang[1] / 4, 'shop' + (i * 5 + 1) % 16);
    });

    /* Boardwalk along the start straight: a wooden coaster and a big wheel (their cars are added later, because they move) */
    const deck = { s0: 2872 - L, s1: 104, d0: 14.5, d1: 47 };
    for (let s = deck.s0; s < deck.s1; s += 8) atRoad(s + 4, (b, l, half) => {
      b.box(Math.round(s / 8) % 2 ? '#c98f62' : '#bf8458', [(deck.d1 + half + 1) / 2, -0.35, 0], [deck.d1 - half - 1, 0.9, 8.05]).box('#fff0d8', [deck.d1 - 0.3, 0.9, 0], [0.2, 0.2, 8]).box('#fff0d8', [deck.d1 - 0.3, 0.6, 0], [0.25, 1.3, 0.25]);
      for (const x of [22, 34, 46]) b.cyl('#7a4f40', [x, -4.6, 0], 0.5, 9, { sides: 6 });
    });
    const base = Track.at(8), ride = [];
    for (const [u, y, v] of [[-48, 4, 23], [-30, 4, 21], [-12, 17, 21], [4, 23, 21], [18, 12, 21], [30, 5, 21.5], [42, 11, 24], [50, 15, 31], [46, 12, 39], [32, 7, 42], [18, 15, 42], [4, 10, 42], [-10, 5, 42], [-26, 13, 42], [-42, 9, 41], [-52, 6, 33]])
      ride.push(new T.Vector3(base.x + Math.sin(base.h) * u + Math.cos(base.h) * v, base.y + y + 1, base.z + Math.cos(base.h) * u - Math.sin(base.h) * v));
    const rail = new T.CatmullRomCurve3(ride, true, 'centripetal');
    {
      const o = near[0], q = near[SECTORS - 1], M = 150, side = new T.Vector3(), at = i => rail.getPointAt((i % M) / M), up = new T.Vector3(0, 1, 0);
      for (let i = 0; i < M; i++) {
        const a = at(i), b = at(i + 1), dir = b.clone().sub(a), h = Math.atan2(dir.x, dir.z), out = i % 2 ? o : q;
        side.crossVectors(up, dir).normalize();
        for (const e of [-1, 1]) beam(o, '#ff5f6e', [a.x + side.x * e * 0.8, a.y, a.z + side.z * e * 0.8], [b.x + side.x * e * 0.8, b.y, b.z + side.z * e * 0.8], 0.26, 0.26, 0.15);
        out.box('#fff6e4', [a.x, a.y - 0.25, a.z], [2.4, 0.2, 0.4], [0, h, 0]);
        if (i % 3 === 0) {                                         // white lattice down to the deck
          const foot = base.y + 0.1, tall = a.y - 0.3 - foot;
          for (const e of [-1, 1]) o.box('#fff0dc', [a.x + side.x * e * 1.1, foot + tall / 2, a.z + side.z * e * 1.1], [0.28, tall, 0.28], [0, h, 0]);
          for (let y = foot + 3; y < a.y - 1; y += 3.5) o.box('#fff0dc', [a.x, y, a.z], [2.4, 0.2, 0.2], [0, h, 0]);
          const c = at(i + 3), low = Math.min(a.y, c.y) - 0.5; for (let y = foot + 1.5; y < low - 2; y += 5) beam(o, '#f2dcc8', [a.x, y, a.z], [c.x, y + 3.2, c.z], 0.16, 0.16);
        }
      }
    }
    const wheel = (() => { const p = Track.point(88, 35); for (const e of [-1, 1]) for (const lean of [-1, 1]) { const o = new Batch().cyl('#fff6e4', [e * 2.6, 9.6, lean * 3.6], 0.45, 21, { sides: 7, r: [lean * -0.34, 0, 0] }); near[0].stamp(o, p.x, p.y, p.z, p.h); } return { x: p.x, y: p.y + 19.5, z: p.z, h: p.h }; })();
    [[-22, 17.5], [100, 18]].forEach(([s, d], i) => { const p = Track.point(s, d + 1.5), o = new Batch(), lit = new Batch(), ry = facing(p, 1), hang = BUILD.shack(o, lit, 7, 4.5); sector(s).stamp(o, p.x, p.y + 0.1, p.z, ry); shine(s).stamp(lit, p.x, p.y + 0.1, p.z, ry); panels.add(p.x + Math.sin(ry) * 2.8, p.y + hang[0], p.z + Math.cos(ry) * 2.8, ry + Math.PI, 5, 1.25, i ? 'shop5' : 'shop13'); });

    /* Landmarks: the town clock at the foot of Main Street, a mission with a bell wall, the lighthouse on Fog Point */
    const landmark = (x, y, r, ry, build, level) => { const p = map(x, y), o = new Batch(), lit = new Batch(), up = level ?? land.y(p.x, p.z); build(o, lit); const q = sectorOf(nearest(p.x, p.z).s); near[q].stamp(o, p.x, up, p.z, ry); bright[q].stamp(lit, p.x, up, p.z, ry); claim(p.x, p.z, r); };
    landmark(8, 66, 9, 0, (b, l) => {
      b.box('#d8b5a4', [0, 0, 0], [13, 1.2, 13]).box('#c9604a', [0, 7, 0], [5.4, 15, 5.4]).box('#fff0d8', [0, 14.6, 0], [6.4, 0.9, 6.4]).box('#d8705a', [0, 17.6, 0], [5, 5.4, 5]).box('#fff0d8', [0, 20.5, 0], [6, 0.7, 6]).add(hip(), '#2f7f8f', [0, 23, 0], [0, 0, 0], [6.4, 4.6, 6.4]).ball('#ffcf3a', [0, 25.9, 0], 0.6, 8, 6);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, sx = Math.sin(a), cz = Math.cos(a); l.add(shape('dial', () => new T.CircleGeometry(1, 24)), '#fff3c4', [sx * 2.56, 17.7, cz * 2.56], [0, a, 0], 2); l.box('#2a2748', [sx * 2.66, 18.3, cz * 2.66], [0.24, 1.5, 0.08], [0, a, 0]).box('#2a2748', [sx * 2.66 + cz * 0.45, 17.7, cz * 2.66 - sx * 0.45], [1.1, 0.24, 0.08], [0, a, 0]); l.add(arch(), LAMP, [sx * 2.76, 1.2, cz * 2.76], [0, a, 0], [2, 3.4, 1]); }
    });
    landmark(118, 292, 17, Math.PI, (b, l) => {
      b.box('#fff1da', [0, 6, 0], [24, 14, 16]).add(prism(), '#cf6a45', [0, 13, -1], [0, 0, 0], [26, 6.5, 17]).box('#fff1da', [0, 9.5, 8.4], [15, 20, 1.6]).ball('#fff1da', [0, 19.4, 8.4], [5, 4.6, 0.8], 16, 10).box('#cf6a45', [0, 19.6, 8.4], [15.6, 0.5, 2.1]);
      for (const e of [-1, 1]) { b.box('#fff1da', [e * 10.4, 10, 7], [6, 22, 6]).add(hip(), '#cf6a45', [e * 10.4, 22.4, 7], [0, 0, 0], [7, 2.6, 7]); l.add(arch(), '#ffc65c', [e * 10.4, 15.6, 10.05], [0, 0, 0], [2.6, 3.4, 1]); b.ball('#d9a13a', [e * 10.4, 17, 10.3], [0.7, 0.8, 0.4], 8, 6); }
      l.add(arch(), '#ffd06a', [0, 0.5, 9.25], [0, 0, 0], [4.2, 5.6, 1]).add(shape('dial', () => new T.CircleGeometry(1, 24)), '#ff9f8a', [0, 13.6, 9.25], [0, 0, 0], 1.7).box('#8a5a3c', [0, 24.8, 8.4], [0.35, 2.8, 0.35]).box('#8a5a3c', [0, 25.2, 8.4], [1.7, 0.35, 0.35]);
    });
    landmark(-512, -232, 12, 0, (b, l) => {
      b.ball('#b9775f', [0, -4, 0], [22, 20, 18], 12, 7).ball('#a9685a', [13, -10, 7], [17, 17, 14], 10, 6).ball('#c98f6c', [-14, -9, -6], [14, 15, 13], 10, 6).ball('#8fae52', [0, 12, 0], [14, 5, 11], 12, 5).cyl('#fff1da', [-8, 17.5, 3], 0.1, 0.1);
      for (let i = 0; i < 5; i++) b.cyl(i % 2 ? '#ff5f5e' : '#fff6e4', [0, 18.4 + i * 4, 0], 3.1 - i * 0.28, 4, { top: 0.91, sides: 16 });
      b.cyl('#3d4a6b', [0, 36.7, 0], 2.5, 0.6, { sides: 16 }).cyl('#e8574a', [0, 40.6, 0], 2.2, 2.2, { top: 0.05, sides: 16 }).box('#fff1da', [-7, 17, 2], [6, 5, 5]).add(prism(), '#cf6a45', [-7, 19.4, 2], [0, 0, 0], [7, 2.8, 6]);
      l.cyl('#fff3b0', [0, 38.3, 0], 1.6, 2.8, { sides: 12 }).add(plane(), LAMP, [-7, 17, 4.55], [0, 0, 0], [1.6, 1.8, 1]);
    }, 0);
    /* Rocks in the surf; one has been worn through into an arch */
    const stack = (x, y, r, h) => { const p = map(x, y), q = sectorOf(nearest(p.x, p.z).s), b = far[q]; for (let i = 0; i < 4; i++) b.cyl(['#8a5a58', '#b9775f', '#a9685a', '#c98f6c'][i], [p.x + rnd(-1, 1), -3 + (i + 0.5) * h / 4, p.z + rnd(-1, 1)], r * (1 - i * 0.14), h / 4 + 0.5, { top: 0.86, sides: 7, r: [0, i + x, 0] }); b.ball('#8fae52', [p.x, h - 3, p.z], [r * 0.52, 1.4, r * 0.52], 8, 4); };
    for (const [x, y, r, h] of [[40, -282, 9, 24], [-28, -300, 6, 15], [-200, -330, 10, 27], [-330, -345, 8, 20], [-560, -120, 9, 26], [-540, -60, 6, 14], [-486, 20, 8, 22], [-560, 150, 10, 30], [-540, 230, 6, 16], [-330, 330, 9, 25], [-215, 300, 7, 18]]) stack(x, y, r, h);
    { const p = map(-118, -318), b = far[sectorOf(620)]; for (const e of [-1, 1]) for (let i = 0; i < 3; i++) b.cyl(['#8a5a58', '#b9775f', '#c98f6c'][i], [p.x + e * (17 - i * 1.3), 1 + i * 7, p.z], 7.5 - i * 0.8, 8, { top: 0.88, sides: 8 }); b.ball('#b9775f', [p.x, 24, p.z], [25, 6.5, 9], 14, 7).ball('#8fae52', [p.x, 28.4, p.z], [19, 3, 7], 12, 5); }

    /* Streets: house fronts shoulder to shoulder behind the pavement, less regular further back */
    let shopNo = 0;
    const building = (x, y, z, ry, w, d, h, kind, s) => {
      const o = new Batch(), lit = new Batch(), hang = BUILD[kind](o, lit, w, d, h); near[sectorOf(s)].stamp(o, x, y, z, ry); shine(s).stamp(lit, x, y, z, ry);
      if (hang) panels.add(x + Math.sin(ry) * (d / 2 + 0.3), y + hang[0], z + Math.cos(ry) * (d / 2 + 0.3), ry + Math.PI, hang[1], hang[1] / 4, 'shop' + shopNo++ % 16);
    };
    const [r0, r1] = [1812, PIER[0] - 8];
    for (const [a, b, sides] of [[8, 326, [-1]], [118, 312, [1]], [r0, r1, [1, -1]], [2850, L - 4, [-1]]]) for (const e of sides) {
      for (let s = a; s < b;) {
        const w = rnd(9, 13.5), d = rnd(8, 11), here = s + w / 2, p = spot(here, e, 6.4 + d / 2), q = nearest(p.x, p.z), k = Track.at(here).k * e;
        s += w * (1 + Math.max(0, k) * 16) + rnd(0.3, 1.2);        // fronts close up on the inside of a bend
        if (q.dist < q.half + 5.2 + d / 2 || zones.tunnels.some(([a, b]) => q.s > a - 26 && q.s < b + 22) || !free(p.x, p.z, w * 0.5) || shoreDistance(p.x, p.z) < 6) continue;
        claim(p.x, p.z, w * 0.5); building(p.x, p.y + 0.1, p.z, facing(p, e), w, d, rnd(7.5, 13.5), pick(['house', 'shop', 'shop', 'casa', 'house']), here);
      }
    }
    for (let gx = 0; gx < 27; gx++) for (let gy = 0; gy < 38; gy++) {
      const p = map(-20 + gx * 17 + rnd(-3, 3), -190 + gy * 16 + rnd(-3, 3)), q = nearest(p.x, p.z), back = q.dist - q.half;
      if (back < 25 || back > 95 || shoreDistance(p.x, p.z) < 14 || rnd() < 0.2 || Math.abs(land.y(p.x + 5, p.z) - land.y(p.x - 5, p.z)) + Math.abs(land.y(p.x, p.z + 5) - land.y(p.x, p.z - 5)) > 4 || zones.tunnels.some(([a, b]) => q.s > a - 30 && q.s < b + 30) || !free(p.x, p.z, 7.5) || kindAt(q.s) === 'highway' && p.x > -40) continue;
      claim(p.x, p.z, 7); const c = Track.at(q.s), o = new Batch(), lit = new Batch(), ry = facing(c, Math.sign(q.d)), kind = pick(['house', 'casa', 'casa', 'house']); BUILD[kind](o, lit, rnd(9, 12), rnd(8, 11), rnd(6.5, 12));
      far[sectorOf(q.s)].stamp(o, p.x, land.y(p.x, p.z) + 0.3, p.z, ry); shine(q.s).stamp(lit, p.x, land.y(p.x, p.z) + 0.3, p.z, ry);
    }

    /* Strings of bulbs across the streets, lamps on the pavement, awnings of palm along the front */
    const string = (s, tall = 7.4) => atRoad(s, (b, l, half) => {
      const x = half + 1.6; for (const e of [-1, 1]) b.cyl('#3d4a6b', [e * x, tall / 2, 0], 0.14, tall, { sides: 6 }).ball('#ffcf3a', [e * x, tall + 0.1, 0], 0.28, 6, 4);
      for (let i = 0; i <= 14; i++) { const u = i / 7 - 1, y = tall - 1.7 * (1 - u * u); if (i < 14) { const v = (i + 1) / 7 - 1, y2 = tall - 1.7 * (1 - v * v); b.box('#3d3350', [(u + v) / 2 * x, (y + y2) / 2 + 0.2, 0], [x / 7 + 0.05, 0.07, 0.07], [0, 0, Math.atan2(y2 - y, x / 7)]); } l.ball(['#ffe08a', '#ff9f7a', '#ffe08a', '#8fe0d8'][i % 4], [u * x, y, 0], 0.27, 6, 4); }
    }, 0, true);
    for (const s of [170, 186, 212, 1916, 1932, 1948, 1964, 1980, 2060, 2078, 2096, 2180, 2200, 2220, 2310, 2330, 2350, 2370, 2390, 2412]) string(s);
    const lamp = new Batch().cyl('#2f4a5f', [0, 2.6, 0], 0.13, 5.4, { sides: 6 }).cyl('#2f4a5f', [0, 0.3, 0], 0.32, 0.8, { sides: 8 }).cyl('#2f4a5f', [0, 5.95, 0], 0.62, 0.35, { top: 0.3, sides: 8 }), bulb = new Batch().ball(LAMP, [0, 5.5, 0], [0.42, 0.5, 0.42], 8, 6);
    for (let s = 14; s < L; s += 15) { const e = Math.round(s / 15) % 2 ? 1 : -1; if (kindAt(s) !== 'street') continue; const p = spot(s, e, 1.5); if (free(p.x, p.z, 0.5)) { detail(s).stamp(lamp, p.x, p.y + 0.1, p.z, 0); twinkle(s).stamp(bulb, p.x, p.y + 0.1, p.z, 0); claim(p.x, p.z, 0.8); } }

    /* Highway signs, tall lights, chevrons round the sharper bends, billboards */
    [[545, 1, 6], [905, 5, 6], [1140, 5, 2], [1545, 2, 3]].forEach(([s, a, c]) => {
      atRoad(s, (b, l, half) => { for (const e of [-1, 1]) b.cyl('#e9d9d2', [e * (half + 1.6), 5, 0], 0.45, 15, { sides: 8 }); for (const y of [10.2, 12]) b.box('#e9d9d2', [0, y, 0.25], [half * 2 + 3.2, 0.4, 0.4]); for (const x of [-9.75, 9.75]) b.box('#fff6e4', [x, 11.4, -0.1], [11.4, 5.7, 0.3]); });
      for (const [d, n] of [[9.75, a], [-9.75, c]]) { const p = Track.point(s - 0.3, d); panels.add(p.x, p.y + 11.4, p.z, p.h, 11, 5.4, 'road' + n); }
    });
    for (const [s, n] of [[2424, 4], [2866, 7]]) { const p = spot(s, -1, 3.4); panels.add(p.x, p.y + 4, p.z, p.h + 0.25, 5.6, 2.8, 'road' + n); const o = new Batch(); for (const x of [-2.2, 2.2]) o.cyl('#fff6e4', [x, 2, 0.2], 0.14, 4.4, { sides: 6 }); o.box('#fff6e4', [0, 4, 0.12], [5.9, 3.1, 0.16]); sector(s).stamp(o, p.x, p.y, p.z, p.h + 0.25); claim(p.x, p.z, 3); }
    for (let s = 90; s < L; s += 10) {
      const { k, half } = Track.at(s); if (Math.abs(k) < 1 / 95 || tunnelAt(s) || tunnelAt(s + 8)) continue;
      const e = -Math.sign(k), p = Track.point(s, e * (half + 1.7)), turn = Math.sign(k) * 0.35, b = new Batch(); if (!free(p.x, p.z, 1)) continue; claim(p.x, p.z, 1.6);
      for (const x of [-0.9, 0.9]) b.cyl('#fff6e4', [x, 0.8, 0.2], 0.13, 3.6, { sides: 6 }); b.box('#fff6e4', [0, 2.7, 0.12], [2.7, 2.7, 0.18]); sector(s).stamp(b, p.x, p.y, p.z, p.h + turn); panels.add(p.x, p.y + 2.7, p.z, p.h + turn, 2.55, 2.55, k > 0 ? 'bendLeft' : 'bendRight');
    }
    [[520, -1], [725, -1], [1090, -1], [1290, -1], [1430, -1], [1512, -1]].forEach(([s, e], i) => {
      const p = spot(s, e, 13), turn = e * 0.35, foot = land.y(p.x, p.z), y = Math.max(p.y + 9, foot + 6), b = new Batch(); for (const x of [-4.5, 4.5]) b.cyl('#e9d9d2', [x, (foot - y) / 2, 0.5], 0.4, y - foot + 2, { sides: 7 }); b.box('#fff6e4', [0, 0, 0.3], [14.6, 7.5, 0.5]);
      sector(s).stamp(b, p.x, y, p.z, p.h + turn); panels.add(p.x, y, p.z, p.h + turn, 14, 7, 'ad' + i); claim(p.x, p.z, 8); const q = spot(s - 12, e, 10); claim(q.x, q.z, 8);
    });

    /* People: on the promenade, outside the shops, along the pier */
    const person = (x, y, z, s) => { const b = detail(s), c = pick(['#ff5f6e', '#ffcf3a', '#3fb6c9', '#7d6bd6', '#ff9a3c', '#fff6e4', '#4fb06a']); b.cyl(c, [x, y + 0.7, z], 0.42, 1.3, { top: 0.62, sides: 6, open: true }).ball(pick(['#f2c3a0', '#c98a5b', '#8a5a3c', '#ffd9b8']), [x, y + 1.7, z], 0.42, 6, 4); };
    for (let i = 0; i < 230; i++) {
      const s = i < 90 ? rnd(-60, 100) : pick([rnd(120, 320), rnd(1850, 2430), rnd(1850, 2430), rnd(2850, L)]), e = i < 60 ? 1 : pick([1, -1]), out = i < 60 ? rnd(1.8, 4) : rnd(1.6, 4.4), p = spot(s, e, out);
      if (free(p.x, p.z, 0.4)) person(p.x, p.y + 0.12, p.z, s);
    }

    /* Plants: palms by the sea, redwoods and cypresses on the hills, ice plant and poppies on the verges */
    const plants = makePlants(), tint = new T.Color(), warm = () => { const v = rnd(0.82, 1.05); return tint.setRGB(v * rnd(0.95, 1.15), v * 0.95, v * rnd(0.72, 0.92)); };
    const redwood = new Batch().cyl('#8f4f3a', [0, 3, 0], 0.7, 7, { top: 0.7, sides: 7, open: true }); for (let i = 0; i < 5; i++) redwood.cyl(i % 2 ? '#2f7d55' : '#276b4c', [0, 5.6 + i * 2.7, 0], 3.1 - i * 0.5, 4, { top: 0.05, sides: 9 });
    const cypress = new Batch(); for (let i = 0; i < 3; i++) cypress.cyl('#7a5a50', [i * 0.55, 0.9 + i * 1.6, 0], 0.42 - i * 0.08, 1.9, { sides: 6, open: true, r: [0, 0, -0.32] }); cypress.ball('#3b7a4a', [2.6, 5.4, 0], [3.6, 0.95, 2.4], 11, 5).ball('#4b8d50', [3.9, 6.3, 0.4], [2.8, 0.8, 1.9], 10, 5).ball('#33694a', [0.9, 4.7, -0.5], [1.9, 0.7, 1.5], 9, 5);
    const ice = new Batch().ball('#5f9a4c', [0, 0.1, 0], [1.9, 0.5, 1.5], 9, 4); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = Math.sqrt(i / 11) * 1.6; ice.ball(i % 3 ? '#ff4fa3' : '#ff86c0', [Math.cos(a) * r, 0.55 - r * 0.16, Math.sin(a) * r * 0.8], [0.25, 0.14, 0.25], 5, 3); }
    const plant = (src, p, r, scale, tinted = true, turn = rnd(0, TAU), clear = 2) => {
      const q = nearest(p.x, p.z), y = land.y(p.x, p.z), over = inside(PIER, q.s) || inside(BRIDGE, q.s); if (q.dist < q.half + clear + r || y < 1.4 || over && q.dist < 60 || !free(p.x, p.z, r) || tunnelAt(q.s) && q.dist < q.half + 14 || Math.abs(land.y(p.x + 4, p.z) - land.y(p.x - 4, p.z)) + Math.abs(land.y(p.x, p.z + 4) - land.y(p.x, p.z - 4)) > 7) return;
      claim(p.x, p.z, r * 0.8); (src === plants.bush || src === plants.berries ? small : q.dist < q.half + 18 ? near : far)[sectorOf(q.s)].stamp(src, p.x, y - 0.2, p.z, turn, scale, tinted ? warm() : null);
    };
    for (let s = -84; s < 112; s += 14) { const p = spot(s, 1, 3); if (free(p.x, p.z, 0.8)) { claim(p.x, p.z, 1); sector(s).stamp(plants.palm, p.x, p.y, p.z, rnd(0, TAU), rnd(1.15, 1.45), warm()); } }
    for (let i = 0; i < 40; i++) plant(plants.palm, spot(pick([rnd(100, 330), rnd(1830, 2430), rnd(-90, 0)]), pick([1, -1]), rnd(5.6, 26)), 1.4, rnd(0.9, 1.3));
    for (let i = 0; i < 280; i++) plant(redwood, map(rnd(-470, 70), rnd(-240, 300)), 3, rnd(0.8, 1.6), true, 0, 16);
    for (let i = 0; i < 130; i++) plant(redwood, map(rnd(-120, 350), rnd(320, 530)), 3, rnd(0.9, 1.7), true, 0, 16);
    for (let i = 0; i < 46; i++) plant(cypress, spot(rnd(440, 1720), rnd() < 0.3 ? 1 : -1, rnd(3.5, 20)), 1.2, rnd(0.8, 1.25), true, rnd(-0.5, 0.5) + Math.PI, 1.4);
    for (let i = 0; i < 120; i++) plant(rnd() < 0.5 ? plants.lolly : plants.round, map(rnd(-20, 420), rnd(-220, 420)), 2.4, rnd(0.7, 1.1), true, undefined, 6);
    // the cliff-top verge is part of the rock skirt, so what grows there stands level with the road
    for (let i = 0; i < 230; i++) { const s = rnd(436, 1718), left = rnd() < 0.62, p = left ? spot(s, 1, rnd(1.9, 4)) : spot(s, -1, rnd(3, 7)); if (inside([BRIDGE[0] - 6, BRIDGE[1] + 6], s) || !free(p.x, p.z, 1)) continue; claim(p.x, p.z, 0.9); detail(s).stamp(left || rnd() < 0.5 ? ice : plants.flowers[rnd() < 0.7 ? 4 : 2], p.x, left ? p.y - 0.55 : land.y(p.x, p.z), p.z, rnd(0, TAU), rnd(0.8, 1.4)); }
    for (let i = 0; i < 150; i++) plant(rnd() < 0.4 ? plants.berries : plants.bush, spot(rnd(0, L), pick([1, -1]), rnd(5, 24)), 1.1, rnd(0.7, 1.3));

    /* Hills on the horizon, boats at anchor and under sail */
    for (const [x, y, w, h] of [[-60, 620, 170, 90], [120, 660, 210, 120], [330, 640, 180, 80], [480, 700, 160, 60], [640, 690, 170, 46], [-190, 700, 150, 52]]) { const p = map(x, y); far[0].ball('#6d5a86', [p.x, -6, p.z], [w, h, w * 0.6], 18, 8); }
    const sail = shape('sail', () => new T.CylinderGeometry(0.02, 1, 1, 3));
    for (const [x, y, c, big] of [[455, 190, '#ff5f6e', 0], [420, 175, '#3fb6c9', 0], [470, 160, '#ffcf3a', 0], [570, 290, '#ff9a3c', 1], [610, 60, '#fff6e4', 1], [560, -150, '#3fb6c9', 1], [200, -400, '#ff5f6e', 1], [-60, -430, '#fff6e4', 1], [-430, -400, '#ffcf3a', 1], [-660, -90, '#ff5f6e', 1], [-640, 180, '#3fb6c9', 1], [-420, 420, '#fff6e4', 1]]) {
      const p = map(x, y), k = big ? 1.5 : 1, b = far[sectorOf(nearest(p.x, p.z).s)], o = new Batch().ball(c, [0, 0.4, 0], [5, 1.5, 1.9], 12, 7).box('#fff3dc', [0, 1.6, 0], [6.4, 0.35, 2.3]).cyl('#8a5a3c', [0, 5.4, 0], 0.15, 8.6, { sides: 5 });
      if (big) o.add(sail, '#fff0dc', [0.3, 6.2, 0], [0, 0.5, 0], [3, 7.6, 0.8]); else o.box('#fff6e4', [-1.4, 2.6, 0], [2.4, 1.9, 1.7]); b.stamp(o, p.x, 0, p.z, rnd(0, TAU), k);
    }

    const glow = new T.MeshBasicMaterial({ vertexColors: true }), matt = new T.MeshLambertMaterial({ vertexColors: true });
    const minor = [];
    for (const [list, skin, casts] of [[near, Kit.toon, true], [far, Kit.toon, false], [bright, glow, false], [plain, matt, false], [small, Kit.toon, true], [sparkle, glow, false]]) for (const b of list) if (b.size) {
      const m = b.mesh(skin, casts); m.receiveShadow = skin === matt; group.add(m);
      if (list === small || list === sparkle) { m.geometry.computeBoundingSphere(); minor.push([m, 240]); } else if (list === near || list === bright) { m.geometry.computeBoundingSphere(); minor.push([m, 480]); }
    }
    group.add(panels.mesh(print));
    return { rail, wheel, glow, minor };
  }

  /* ---------- things that move ---------- */
  function addRides(group, { rail, wheel, glow }) {
    const b = new Batch(), l = new Batch(), R = 15, CARS = 10, COLORS = ['#ff5f6e', '#ffcf3a', '#3fb6c9', '#ff9a3c', '#7d6bd6'];
    for (const x of [-1.5, 1.5]) { b.add(shape('hoop', () => new T.TorusGeometry(R, 0.35, 6, 36).rotateY(Math.PI / 2)), '#fff6e4', [x, 0, 0]).add(shape('hub', () => new T.TorusGeometry(R * 0.5, 0.22, 5, 28).rotateY(Math.PI / 2)), '#ff5f6e', [x, 0, 0]); for (let i = 0; i < 5; i++) b.box('#fff0d8', [x, 0, 0], [0.28, 0.28, R * 2], [i * Math.PI / 5, 0, 0]); }
    b.cyl('#ff5f6e', [0, 0, 0], 1.2, 6, { sides: 12, r: [0, 0, Math.PI / 2] });
    for (let i = 0; i < 30; i++) { const a = i * TAU / 30; l.ball(i % 2 ? '#ffe08a' : '#ff9f7a', [-1.95, Math.sin(a) * R, Math.cos(a) * R], 0.34, 5, 4); }
    const big = new T.Group(); big.add(b.mesh(Kit.toon), l.mesh(glow)); big.rotation.order = 'YXZ'; big.position.set(wheel.x, wheel.y, wheel.z); big.rotation.y = wheel.h; group.add(big);
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), one = new T.Vector3(1, 1, 1), p = new T.Vector3(), t = new T.Vector3();
    const instanced = (batch, n, tone) => { const o = new T.InstancedMesh(batch.geometry(), Kit.toon, n); for (let i = 0; i < n; i++) o.setColorAt(i, new T.Color(tone(i))); o.frustumCulled = false; group.add(o); return o; };
    const cabins = instanced(new Batch().cyl('#ffffff', [0, -1.8, 0], 1.3, 1.6, { sides: 9 }).cyl('#eeeeee', [0, -0.8, 0], 0.12, 1.7, { sides: 5 }).cyl('#ffffff', [0, 0, 0], 1.5, 0.8, { top: 0.1, sides: 9 }), CARS, i => COLORS[i % 5]);
    const train = instanced(new Batch().box('#ffffff', [0, 0.65, 0], [1.9, 0.9, 2.9]).ball('#fff0d8', [-0.45, 1.6, 0.2], 0.42, 7, 5).ball('#fff0d8', [0.45, 1.6, 0.2], 0.42, 7, 5), 5, i => i ? '#ffcf3a' : '#3fb6c9'), long = rail.getLength();
    // a pelican squadron along the cliffs: body, and a pair of wings that beat
    const BIRDS = 9, bodies = instanced(new Batch().ball('#fff0e0', [0, 0, 0], [0.55, 0.5, 1.4], 8, 5).ball('#fff0e0', [0, 0.35, 1.5], [0.35, 0.35, 0.5], 7, 5).add(shape('bill', () => new T.ConeGeometry(0.2, 1.7, 6).rotateX(Math.PI / 2)), '#ffa53a', [0, 0.2, 2.6]), BIRDS, () => '#ffffff');
    const wings = instanced(new Batch().add(unitBall(8, 4), '#e6d3cf', [1.7, 0, 0], [0, 0, 0], [1.8, 0.09, 0.62]).add(unitBall(6, 4), '#6a5068', [3.2, 0, -0.1], [0, 0, 0], [0.8, 0.07, 0.42]), BIRDS * 2, () => '#ffffff');
    let ride = 0, before = 0;
    return time => {
      const dt = Math.min(0.1, Math.max(0, time - before)); before = time;
      big.rotation.x = time * 0.16;
      const sin = Math.sin(wheel.h), cos = Math.cos(wheel.h);
      for (let i = 0; i < CARS; i++) { const a = -time * 0.16 + i * TAU / CARS, r = Math.cos(a) * R; cabins.setMatrixAt(i, m.makeTranslation(wheel.x + sin * r, wheel.y + Math.sin(a) * R, wheel.z + cos * r)); }
      rail.getPointAt((ride / long) % 1, p); ride += dt * Math.sqrt(Math.max(12, 2 * 7 * (wheel.y + 8 - p.y)));      // quick in the dips, slow over the tops
      for (let i = 0; i < 5; i++) { const u = (((ride - i * 3.3) / long) % 1 + 1) % 1; rail.getPointAt(u, p); rail.getTangentAt(u, t); train.setMatrixAt(i, m.compose(p, q.setFromEuler(e.set(-Math.atan2(t.y, Math.hypot(t.x, t.z)), Math.atan2(t.x, t.z), 0)), one)); }
      for (let i = 0; i < BIRDS; i++) {
        const k = i % 3, s = 480 + ((time * 13 + Math.floor(i / 3) * 430) % 1220), row = Math.floor((k + 1) / 2), c = Track.at(s - row * 5), d = 34 + (k === 1 ? 5 : k === 2 ? -5 : 0) + 5 * Math.sin(time * 0.2 + i);
        p.set(c.x + Math.cos(c.h) * d, c.y + 5 + 2.5 * Math.sin(time * 0.35 + Math.floor(i / 3) * 2), c.z - Math.sin(c.h) * d); bodies.setMatrixAt(i, m.compose(p, q.setFromEuler(e.set(0, c.h, 0)), one));
        const beat = Math.sin(time * 5 + i * 0.8) * 0.45 * (0.35 + 0.65 * Math.max(0, Math.sin(time * 0.6 + i * 0.5)));
        for (const w of [0, 1]) wings.setMatrixAt(i * 2 + w, m.compose(p, q.setFromEuler(e.set(0, c.h + w * Math.PI, 0.12 + beat)), one));
      }
      for (const o of [cabins, train, bodies, wings]) o.instanceMatrix.needsUpdate = true;
    };
  }

  /* The highway's vehicles, in the same chunky style as the karts. Models face +z and match the sizes in traffic.js */
  const MODELS = {
    wagon(P, c) { P.box(c, [0, 0.95, 0], [3, 1, 6.5], 0.3).box('#c98f62', [0, 1.05, -0.6], [3.08, 0.5, 4.6], 0.1).box('#8fd3e8', [0, 1.85, -0.7], [2.55, 1.1, 4.2], 0.3).box(c, [0, 2.45, -0.7], [2.7, 0.28, 4.4], 0.12); P.ball('#ff5f6e', [-0.5, 2.85, -0.6], [0.4, 0.12, 2.3]).ball('#ffcf3a', [0.5, 2.85, -0.8], [0.4, 0.12, 2.3]); return [1, 2.1, -2.2, 0.62]; },
    camper(P, c) { P.box('#fff6e4', [0, 2.3, -0.1], [3.2, 1.9, 6.8], 0.5).box(c, [0, 1.15, 0], [3.35, 1.5, 6.95], 0.4).box('#8fd3e8', [0, 2.5, 3.2], [2.7, 0.95, 0.35], 0.1).box('#8fd3e8', [0, 2.45, -3.45], [2.2, 0.8, 0.3], 0.1).box('#8fd3e8', [0, 2.5, -0.2], [3.3, 0.75, 4.6], 0.1).box(c, [0, 3.4, -0.4], [2.4, 0.4, 3.6], 0.18); P.ball('#fff6e4', [0, 1.5, 3.46], [0.55, 0.55, 0.12]); return [1.15, 2.2, -2.2, 0.62]; },
    bus(P, c) { P.box(c, [0, 2.4, 0], [3.8, 3.5, 12.9], 0.45).box('#fff6e4', [0, 1.7, 0], [3.88, 0.5, 12.95], 0.1).box('#8fd3e8', [0, 3.1, 0], [3.9, 1.1, 11.4], 0.1).box('#8fd3e8', [0, 2.9, -6.35], [2.8, 1.2, 0.3], 0.1).box('#8fd3e8', [0, 2.7, 6.4], [3.2, 1.7, 0.3], 0.1).box('#fff6e4', [0, 4.25, 0], [3.2, 0.4, 10], 0.15); return [1.45, 4.2, -4.2, 0.72]; },
    truck(P, c) { P.box('#fff0d8', [0, 2.85, -1.8], [3.95, 4.1, 9.7], 0.2).box(c, [0, 3, -1.8], [4.02, 0.9, 9.76], 0.1).box(c, [0, 2, 4.9], [3.6, 2.8, 3.4], 0.4).box('#8fd3e8', [0, 2.7, 6.5], [2.9, 1, 0.3], 0.1).box('#5d5670', [0, 0.9, -0.5], [3.2, 0.6, 12], 0.1).box('#d9c4b4', [0, 2.9, -6.7], [3.5, 3.5, 0.12], 0.05).box('#5d5670', [0, 2.9, -6.78], [0.14, 3.5, 0.08], 0.03); return [1.5, 4.8, -4.8, 0.78]; },
    ices(P, c) { P.box('#fff6e4', [0, 2.3, -0.7], [3.4, 2.9, 6.1], 0.3).box(c, [0, 1.3, 0], [3.5, 1, 7.7], 0.25).box('#fff6e4', [0, 1.9, 2.9], [3, 1.6, 1.8], 0.4).box('#8fd3e8', [0, 2.3, 3.7], [2.5, 0.8, 0.3], 0.1); P.cone('#d9a05a', [0, 4.3, -0.8], 0.7, 1.7, [Math.PI, 0, 0]).ball('#ff9fc4', [0, 5.35, -0.8], 0.85).ball('#fff6e4', [0, 6.1, -0.8], 0.55).ball('#ff4b3e', [0, 6.7, -0.8], 0.2); return [1.2, 2.4, -2.4, 0.62]; },
    taxi(P, c) { P.box(c, [0, 0.95, 0], [2.8, 0.95, 6], 0.3).box(c, [0, 1.75, -0.3], [2.4, 0.9, 3.1], 0.3).box('#5f8fa8', [0, 1.72, -0.3], [2.46, 0.6, 2.6], 0.1).box('#fff6e4', [0, 2.35, -0.3], [1.3, 0.36, 0.5], 0.08); for (let i = 0; i < 6; i++) P.box(i % 2 ? '#26242c' : '#fff6e4', [0, 1.12, -2 + i * 0.7], [2.86, 0.24, 0.7], 0.02); return [1.05, 1.9, -1.9, 0.56]; },
    van(P, c) { P.box(c, [0, 1.9, -0.6], [3, 2.6, 5.8], 0.3).box(c, [0, 1.3, 2.6], [2.9, 1.3, 1.8], 0.3).box('#8fd3e8', [0, 2.35, 2.3], [2.6, 0.9, 0.5], 0.1).box('#e8574a', [0, 1.7, -0.8], [3.06, 0.6, 5], 0.05); return [1.1, 2.2, -2.2, 0.6]; },
    hay(P, c) { P.box(c, [0, 1.15, 0], [3.1, 1, 7.4], 0.3).box(c, [0, 1.9, 0.9], [2.8, 1.6, 2.3], 0.4).box('#8fd3e8', [0, 2.15, 1.95], [2.4, 0.8, 0.35], 0.1).box('#8fd3e8', [0, 2.15, 0.9], [2.86, 0.7, 1.5], 0.1).box('#8a5a3c', [0, 1.75, -2], [3.15, 0.35, 3.3], 0.1); for (const [x, y, z] of [[-0.72, 2.4, -1.2], [0.72, 2.4, -1.2], [-0.72, 2.4, -2.8], [0.72, 2.4, -2.8], [0, 3.35, -2]]) P.box('#e8c55a', [x, y, z], [1.36, 0.95, 1.5], 0.18).box('#c9713a', [x, y, z], [1.4, 0.99, 0.12], 0.02); return [1.1, 2.3, -2.3, 0.64]; },
  };
  /* Headlights, taillights and turn signals of a map's whole traffic as one set of glowing points, so all of them are a single thing to draw.
     A bright core and a halo laid over the picture instead of added to it, so they show in daylight too, and they never get smaller than a few
     pixels until they are out of range. A light only shows from the side it shines to. lights.fit(model, long, wide) says where a vehicle has
     them: two in front, two behind, and one high up at the back that shows over the karts
     in between; tall ones have two up in front as well. Each picture: start(), a car() for every
     vehicle, or lamp() for a single light, then done() */
  const LIGHT = { head: 0, tail: 1, turn: 2 };
  function addLights(group, most = 420) {
    const RANGE = 300, place = new T.BufferAttribute(new Float32Array(most * 4), 4).setUsage(T.DynamicDrawUsage), aim = new T.BufferAttribute(new Float32Array(most * 3), 3).setUsage(T.DynamicDrawUsage), g = new T.BufferGeometry(), screen = { value: 540 }, size = new T.Vector2();
    g.setAttribute('position', place); g.setAttribute('place', place); g.setAttribute('aim', aim);      // [x, y, z, size], [forward x, forward z, which light]
    const o = new T.Points(g, new T.ShaderMaterial({ uniforms: { screen }, transparent: true, depthWrite: false,
      vertexShader: `uniform float screen; attribute vec4 place; attribute vec3 aim; varying vec3 core, glow;
        void main(){ vec4 p = modelViewMatrix * vec4(place.xyz, 1.); float far = max(1., -p.z); vec2 look = normalize(cameraPosition.xz - place.xz);
          float seen = aim.z > 1.5 ? 1. : smoothstep(-.05, .35, dot(look, aim.xy)); seen *= smoothstep(${RANGE}., ${RANGE - 60}., far);
          core = aim.z < .5 ? vec3(1., .98, .84) : aim.z < 1.5 ? vec3(1., .10, .13) : vec3(1., .74, .22); glow = aim.z < .5 ? vec3(1., .80, .28) : aim.z < 1.5 ? vec3(1., .0, .04) : vec3(1., .42, .02);
          p.xyz *= 1. - .5 / far; gl_PointSize = seen * clamp(place.w * screen * 1.3 / far, (aim.z > 1.5 ? 8. : 5.5) * screen / 540., screen * .3); gl_Position = seen < .02 ? vec4(0., 0., 2., 1.) : projectionMatrix * p; }`,
      fragmentShader: 'varying vec3 core, glow; void main(){ float r = length(gl_PointCoord - .5) * 2., a = pow(max(0., 1. - r), 2.) * .85, c = smoothstep(.44, .30, r); if (a < .01) discard; gl_FragColor = vec4(mix(glow, core, smoothstep(.40, .12, r)), max(a, c)); }' }));
    o.frustumCulled = false; o.raycast = () => {}; o.onBeforeRender = renderer => { screen.value = renderer.getDrawingBufferSize(size).y; }; group.add(o); let n = 0;
    const lamp = (x, y, z, size, fx, fz, kind) => { if (n < most) { place.setXYZW(n, x, y, z, size); aim.setXYZ(n++, fx, fz, kind); } };
    return {
      fit(model, long, wide, towed = false) {
        const all = []; for (const m of model.children) if (m.isMesh && !m.userData.outline) { const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i)) < wide * 0.55) all.push([a.getY(i), a.getZ(i)]); }
        const side = wide * 0.41, high = e => { const end = all.filter(q => q[1] * e > long * 0.25), top = Math.max(1.9, end.reduce((t, q) => Math.max(t, q[0]), 0) - 0.35); return [top, e * (end.reduce((z, q) => (Math.abs(q[0] - top) < 0.7 ? Math.max(z, q[1] * e) : z), 0) || long / 2) + e * 0.08]; };
        const spots = [1, -1].flatMap(e => [[e * side, 1.3, long / 2 + 0.05, LIGHT.head], [e * side, 1.35, -long / 2 - 0.08, LIGHT.tail]]), front = high(1);
        spots.push([0, ...high(-1), LIGHT.tail]); if (front[0] > 2.6) for (const e of [1, -1]) spots.push([e * side * 0.8, ...front, LIGHT.head]);
        return towed ? spots.filter(q => q[3] === LIGHT.tail) : spots;      // whatever is pulled along has none in front
      },
      start() { n = 0; },
      /* turning: 1 left, -1 right, 2 both, while that signal is lit: it takes the place of the taillight beside it */
      car(spots, p, far, turning = 0) {
        if (far > RANGE) return; const s = Math.sin(p.h), c = Math.cos(p.h);
        for (const [x, y, z, kind] of spots) { if (kind === LIGHT.tail && x && turning && (turning === 2 || x * turning > 0)) continue; const e = kind === LIGHT.head ? 1 : -1; lamp(p.x + c * x + s * z, p.y + y, p.z - s * x + c * z, e > 0 ? (y > 2 ? 1.7 : 3) : x ? 2.2 : 1.7, e * s, e * c, kind); }
      },
      lamp, done() { o.visible = n > 0; g.setDrawRange(0, n); if (n) place.needsUpdate = aim.needsUpdate = true; },
    };
  }
  /* more: a course's own vehicles, { kind: { paints, lamps: [out, up, forward] of its turn signals, make(parts, paint) draws all of it, wheels too } } */
  function addTraffic(group, course = Track, reach = 420, more = {}) {
    const PAINTS = { hay: ['#4f8fc0', '#d9583f'], wagon: ['#3fb6c9', '#e8574a', '#7fb069'], camper: ['#ff8a4c', '#2fa59a', '#e0568f'], bus: ['#ffc233', '#d8455a'], truck: ['#3b6fd0', '#e8574a'], ices: ['#ff86b3'], taxi: ['#ffc62e'], van: ['#fff6e4', '#3fb6c9'] }, blink = new T.MeshBasicMaterial({ color: '#ffa21f' });
    const models = {}, shown = [], where = {}, lights = addLights(group), lamps = {};
    for (const kind in { ...MODELS, ...more }) models[kind] = (more[kind]?.paints || PAINTS[kind]).map(c => {
      const P = new Kit.Parts(), rounded = P.box; P.box = (c, p, size, round, r) => round > 0.12 ? rounded.call(P, c, p, size, round, r) : P.add(new T.BoxGeometry(...size), c, p, r);     // only the big shapes need soft edges
      if (more[kind]) { more[kind].make(P, c); return P.build(); }
      const [track, front, rear, r] = MODELS[kind](P, c), [long, wide] = Traffic.KINDS[kind];
      for (const z of [front, rear]) for (const e of [-1, 1]) P.cyl('#2a2748', [e * track, r, z], r, r, 0.6, [0, 0, Math.PI / 2], 14).cyl('#fff0d8', [e * (track + 0.28), r, z], r * 0.5, r * 0.5, 0.12, [0, 0, Math.PI / 2], 10);
      P.box('#b9a7ad', [0, 0.72, -long / 2 + 0.1], [wide * 0.92, 0.36, 0.4], 0.1).box('#b9a7ad', [0, 0.72, long / 2 - 0.1], [wide * 0.92, 0.36, 0.4], 0.1);
      for (const e of [-1, 1]) P.box('#ff2a3c', [e * wide * 0.37, 1.35, -long / 2 + 0.02], [0.55, 0.5, 0.2], 0.08).ball('#fff3b0', [e * wide * 0.35, 1.3, long / 2 - 0.05], [0.34, 0.34, 0.16]);
      return P.build();
    });
    return (race, lag, focus) => {
      const list = (race?.traffic || []).filter(car => !car.cow);
      lights.start();
      list.forEach((car, i) => {
        let o = shown[i];
        if (!o || o.userData.kind !== car.kind) { if (o) group.remove(o); const set = models[car.kind]; o = shown[i] = set[i % set.length].clone(); o.userData.kind = car.kind; o.rotation.order = 'YXZ'; group.add(o); if (more[car.kind]) { const [x, y, z] = more[car.kind].lamps; o.userData.lamps = [1, -1].map(e => { const m = new T.Mesh(unitBall(7, 5), blink); m.position.set(e * x, y, z); m.scale.setScalar(0.24); m.visible = false; m.userData.lamp = e; o.add(m); return m; }); } }
        const p = Traffic.put(car, Math.max(0, race.time + lag / 60), where), blown = car.toss > 0 && car.wreck ? Math.min(1, (Race.K.WRECK - car.toss) / Traffic.gone) : 0, u = car.toss > 0 && !car.wreck ? 1 - car.toss / Race.K.TOSS : 0, slope = Math.atan2(course.at(p.s + 3).y - course.at(p.s - 3).y, 6) * (p.flow < 0 ? -1 : 1);
        const away = focus ? Math.hypot(p.x - focus.x, p.z - focus.z) : 0;
        o.visible = away < reach && blown < 1; for (const m of o.children) if (m.userData.outline) m.visible = away < 75; else if (m.userData.lamp) m.visible = away < 160 && p.sign === m.userData.lamp && race.time * 1.5 % 1 < 0.55; else m.castShadow = away < 70;
        if (o.visible && !(car.toss > 0) ) lights.car(lamps[car.kind] ||= lights.fit(models[car.kind][0], car.long, car.wide, car.kind === 'trailer'), p, away, p.sign && race.time * 1.5 % 1 < 0.55 ? p.sign : 0);
        o.position.set(p.x, p.y + 34 * u * (1 - u), p.z); o.rotation.set(-slope - u * TAU * 2, p.h, 0);      // sent flying by a star rider: up, over and back in lane
        // blown up: thrown off the road on the spot, tumbling, shrinking to nothing
        if (blown > 0 && o.userData.from) { const f = o.userData.from; o.position.set(f.x, f.y + 46 * blown * (1 - blown * 0.8), f.z); o.rotation.set(-blown * 7, f.h + blown * 5, blown * 4); }
        else if (!blown) { const f = o.userData.from ||= {}; f.x = p.x; f.y = p.y; f.z = p.z; f.h = p.h; }
        o.scale.setScalar(1 - blown ** 3);
      });
      for (let i = list.length; i < shown.length; i++) shown[i].visible = false; lights.done();
    };
  }

  function coast(renderer) {
    seed = 11;
    const group = new T.Group(), light = new T.Vector3(0.74, 0.56, -0.38).normalize();         // from the sun's side, but higher, so the road is not all shadow
    const { sun, follow } = makeSun(group, light, '#ffc48c', 2.7, '#ffc9c4', '#9a7f9c', 1.35), land = makeLand();
    addSky(group); addLand(group, land);
    const time = addRoad(group, renderer); addSea(group, renderer, land, time);
    const place = addScenery(group, land, renderer), rides = addRides(group, place), traffic = addTraffic(group), cliffs = CoastCliffs.draw({ group, land, renderer, Track }), clouds = addClouds(group);
    const update = (t, focus, race, lag = 0) => {
      time.value = t; rides(t); clouds(t); traffic(race, lag, focus); cliffs(race, lag, focus); if (!focus) return;
      follow(focus);
      for (const [m, reach] of place.minor) { const { center: c, radius } = m.geometry.boundingSphere; m.visible = Math.hypot(c.x - focus.x, c.z - focus.z) < radius + reach; }
    };
    update(0, pts[0]);
    return { group, sun, sky: HAZE, fog: [220, 1150], update };
  }
  World.sets.coast = coast;
  Object.assign(World.tools, { BUILD, addTraffic, addLights, LIGHT, prism, hip, arch, plane, beam });      // redwood.js builds with these too
}
