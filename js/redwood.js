/* Redwood Ramble as a place: the plaza town of Marigold, a highway through old redwoods with its roadworks, and a valley of cows, vines and barns
   on a clear morning. Built with the tools of world.js and coast.js, by the same rules: placement by Track (s along the lap, d left of centre)
   or by map(x, y), x to the right and y up as on the minimap. Seeded, so it is always the same. */
{
  const T = THREE, Track = globalThis.Track.course('redwood'), { pts, N, L, zones, town, field } = Track, TAU = Math.PI * 2;
  const { Batch, shape, unitBall, saucer, canvas, texture, fitText, makePlants, makeSun, smooth, lerp, clamp01, decal, BUILD, addTraffic, prism, hip, arch, plane, beam } = World.tools;
  const SECTORS = 26, { bridge: BRIDGE, dirt: DIRT } = zones, HAZE = '#f1e7c8', HERDS = Track.cows.map(c => c[0]);
  const SUN = new T.Vector3(-0.62, 0.62, 0.48).normalize();
  const LAMP = '#ffe9a8', RED = '#b8402f', CREAM = '#fff4dc', WOOD = '#9a6a42';

  let seed = 23;
  const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
  const pick = list => list[Math.floor(rnd() * list.length)];
  const map = (x, y) => ({ x: -x, z: y });
  const inside = ([a, b], s) => s >= a && s <= b;
  const kindAt = s => (s < zones.town || s > 3214 ? 'street' : s < DIRT[0] ? 'highway' : s < DIRT[1] ? 'dirt' : 'country');
  const gapAt = (s, pad = 0) => HERDS.some(h => Math.abs(s - h) < 5.5 + pad);          // where the cattle cross there is no fence

  /* ---------- the lie of the land ---------- */
  function nearest(x, z) {
    let best = Infinity, hint = 0;
    for (let i = 0; i < N; i += 6) { const p = pts[i], q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < best) { best = q; hint = i; } }
    return Track.project(x, z, hint);
  }
  const wave = (x, z) => 0.55 * Math.sin(x * 0.021 + 0.7) * Math.cos(z * 0.023 + 1.4) + 0.3 * Math.sin(x * 0.05 - z * 0.043) + 0.15 * Math.cos(x * 0.1 + z * 0.09);
  const woods = (x, z) => { const edge = -190 + (z + 322) * 0.225; return smooth(edge + 38, edge - 30, -x + 14 * Math.sin(z * 0.03)); };       // 1 in the forest, 0 in the valley
  const townness = (x, z) => smooth(-138, -178, z) * smooth(-212, -170, -x) * smooth(580, 540, -x) * smooth(-470, -430, z);
  /* The creek comes out of a pond, runs under the covered bridge and away to the east */
  const POND = { ...map(322, 62), r: 30 }, CREEK = [[322, 62], [372, 82], [410, 92], [438, 90], [478, 98], [530, 82], [620, 110]].map(([x, y]) => map(x, y)), WATER = 5;
  function water(x, z) {                                          // metres from the water's edge
    let best = Math.hypot(x - POND.x, z - POND.z) - POND.r;
    for (let i = 1; i < CREEK.length; i++) {
      const a = CREEK[i - 1], b = CREEK[i], ux = b.x - a.x, uz = b.z - a.z, f = clamp01(((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz));
      best = Math.min(best, Math.hypot(x - a.x - ux * f, z - a.z - uz * f) - 7);
    }
    return best;
  }
  const slips = (l => [...l[-1].slips, ...l[1].slips])(Highway.line('redwood'));
  const inBlock = q => q.town && q.e < 0;                          // one leads into a block of the town, the others off the edge of the course
  const slipAt = (x, z) => { let best = Infinity, y = 0; for (const q of slips) for (let i = 0; i < q.list.length; i += 3) { const p = q.list[i], e = (p.x - x) ** 2 + (p.z - z) ** 2; if (e < best) { best = e; y = p.y; } } return { D: Math.sqrt(best), y }; };
  /* The old highway runs straight on behind the roadblock */
  const END = Track.at(1674), ahead = (u, d = 0) => ({ x: END.x + Math.sin(END.h) * u + Math.cos(END.h) * d, z: END.z + Math.cos(END.h) * u - Math.sin(END.h) * d, y: END.y });
  const closedAt = (x, z) => { const dx = x - END.x, dz = z - END.z, u = dx * Math.sin(END.h) + dz * Math.cos(END.h), d = dx * Math.cos(END.h) - dz * Math.sin(END.h); return Math.hypot(Math.max(0, -u, u - 120), Math.max(0, Math.abs(d) - 13)); };

  function makeLand() {
    const X0 = -712, Z0 = -496, CELL = 6.5, W = 207, H = 164, count = W * H;
    const height = new Float32Array(count), seen = new Float32Array(count), dist = new Float32Array(count), road = new Uint8Array(count), wet = new Float32Array(count);
    for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q++) {
      const x = X0 + i * CELL, z = Z0 + j * CELL, p = nearest(x, z), D = p.dist, w = wave(x, z), over = inside([BRIDGE[0] + 4, BRIDGE[1] - 4], p.s), room = p.half, F = woods(x, z), t = townness(x, z);
      let sum = 0, weight = 0;
      if (D > room + 6) for (let k = 0; k < N; k += 16) { const r = pts[k], u = 1 / ((r.x - x) ** 2 + (r.z - z) ** 2) ** 2; sum += r.y * u; weight += u; }
      let y = D > room + 6 ? lerp(p.y, sum / weight, smooth(room + 6, room + 46, D)) : p.y;
      y += -0.35 + w * lerp(2.6, 0.5, t) * smooth(room + 6, room + 34, D);
      if (kindAt(p.s) === 'highway' || F > 0.4 && p.s < 2100) y += F * (p.d < 0 ? 6.5 : -5) * Math.sin(p.s * 0.0062 + 0.4) * smooth(room + 4, room + 26, D);      // cut into the hillside, now on one side, now on the other
      y += F * (16 + 13 * w) * smooth(room + 14, room + 90, D);
      // golden hills all round the valley
      const rim = Math.max(smooth(565, 680, -x), smooth(425, 560, z), smooth(-425, -496, z) * 0.6);
      y += (1 - F * 0.6) * rim * (44 + 20 * w);
      const s = slipAt(x, z), c = closedAt(x, z);
      if (s.D < 24) y = lerp(y, s.y - 0.35, 1 - smooth(8, 24, s.D));
      if (c < 26 && D > room + 2) y = lerp(y, END.y - 0.35 + (z > 0 ? smooth(60, 120, Math.hypot(x - END.x, z - END.z)) * 2 : 0), 1 - smooth(4, 26, c));
      const brook = water(x, z); wet[q] = brook;
      if (brook < 26) y = Math.min(y, lerp(WATER - 2.2, y, smooth(-6, over ? 17 : 24, brook)));
      const deck = over && D < room + 4;
      seen[q] = y; dist[q] = D - room; road[q] = deck ? 0 : 1;
      height[q] = y - (deck ? 1.5 : 1.2 * Math.max(1 - smooth(-1.5, 2, dist[q]), 1 - smooth(4, 8, s.D), c < 1 && D > room ? 1 : 0));
    }
    const y = (x, z) => {
      const fx = Math.max(0, Math.min(W - 1.001, (x - X0) / CELL)), fz = Math.max(0, Math.min(H - 1.001, (z - Z0) / CELL)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, q = j * W + i;
      return lerp(lerp(height[q], height[q + 1], u), lerp(height[q + W], height[q + W + 1], u), v);
    };
    return { X0, Z0, CELL, W, H, height, seen, dist, road, wet, y };
  }

  function addLand(group, land) {
    const { X0, Z0, CELL, W, H, height, seen, dist, road, wet } = land, count = W * H;
    const P = new Float32Array(count * 3), M = new Float32Array(count * 3), C = new Float32Array(count * 3), TILE = 42, tiles = new Map();       // in squares, so that what is behind the camera isn't drawn
    const [grass, lush, clover, gold, straw, duff, moss, fern, paving, bank, mud] = ['#7fc04b', '#5fae45', '#a6d160', '#e0c46a', '#cfae55', '#8c6544', '#6f8b3c', '#5c7f3a', '#d9c9a8', '#c2a878', '#7a6a4c'].map(c => new T.Color(c)), c = new T.Color(), e = new T.Color(), n = new T.Vector3();
    for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q++) {
      const x = X0 + i * CELL, z = Z0 + j * CELL, y = seen[q], w = wave(x * 1.7 + 40, z * 1.7), fine = Math.sin(x * 0.31 + z * 0.17) * Math.sin(z * 0.27 - x * 0.11), F = woods(x, z), t = townness(x, z);
      P.set([x, height[q], z], q * 3);
      n.set(seen[q - (i > 0)] - seen[q + (i < W - 1)], 2 * CELL, seen[q - (j > 0 ? W : 0)] - seen[q + (j < H - 1 ? W : 0)]).normalize(); M.set([n.x, n.y, n.z], q * 3);
      c.copy(grass).lerp(lush, smooth(-0.1, -0.5, w)).lerp(clover, smooth(0.1, 0.6, w) * 0.9).lerp(gold, smooth(17, 34, y) * 0.95).lerp(straw, smooth(30, 60, y + w * 14) * 0.6);
      e.copy(duff).lerp(moss, smooth(-0.3, 0.5, w + fine * 0.5)).lerp(fern, smooth(0.3, 0.9, fine) * 0.7); c.lerp(e, F);
      c.lerp(paving, 0.85 * t * (1 - smooth(14, 26, dist[q])));
      c.lerp(bank, 1 - smooth(2, 9, wet[q])).lerp(mud, 1 - smooth(-3, 1, wet[q]));
      const k = 1 + fine * 0.05; C.set([c.r * k, c.g * k, c.b * k], q * 3);
      if (!i || !j) continue;
      const quad = [q - W - 1, q - W, q - 1, q];
      if (quad.every(k => dist[k] < -3 && road[k])) continue;      // under the road
      const key = Math.floor(i / TILE) * 100 + Math.floor(j / TILE); (tiles.get(key) || tiles.set(key, []).get(key)).push(quad[0], quad[2], quad[1], quad[1], quad[2], quad[3]);
    }
    const skin = new T.MeshLambertMaterial({ vertexColors: true }), shared = [['position', P], ['normal', M], ['color', C]].map(([name, data]) => [name, new T.BufferAttribute(data, 3)]);
    for (const idx of tiles.values()) {
      const g = new T.BufferGeometry(), box = new T.Box3(), v = new T.Vector3(); for (const [name, data] of shared) g.setAttribute(name, data); g.setIndex(idx);
      for (const q of idx) box.expandByPoint(v.fromArray(P, q * 3)); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new T.Sphere());
      const m = new T.Mesh(g, skin); m.receiveShadow = true; group.add(m);
    }
  }

  function addWater(group, time) {
    const o = { pos: [], idx: [] }, add = (x, z) => { o.pos.push(x, WATER, z); return o.pos.length / 3 - 1; };
    const mid = add(POND.x, POND.z); for (let i = 0; i <= 28; i++) { const a = i * TAU / 28, q = add(POND.x + Math.cos(a) * (POND.r + 9), POND.z + Math.sin(a) * (POND.r + 9)); if (i) o.idx.push(mid, q, q - 1); }
    const line = new T.CatmullRomCurve3(CREEK.map(p => new T.Vector3(p.x, 0, p.z))).getSpacedPoints(50);
    line.forEach((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(50, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z), nx = (b.z - a.z) / l * 14, nz = -(b.x - a.x) / l * 14, q = add(p.x + nx, p.z + nz); add(p.x - nx, p.z - nz); if (i) o.idx.push(q - 2, q, q - 1, q - 1, q, q + 1); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(o.pos, 3)); g.setIndex(o.idx);
    group.add(new T.Mesh(g, new T.ShaderMaterial({
      uniforms: { time }, side: T.DoubleSide,
      vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 p; uniform float time;
        void main(){ vec3 e = normalize(p - cameraPosition); float graze = pow(1. - max(-e.y, 0.), 3.);
          vec3 c = mix(vec3(.05, .27, .33), vec3(.45, .68, .80), .15 + .75 * graze);
          float a = sin(p.x * .5 + sin(p.z * .33 + time * .6) * 1.7 + time * .5) * sin(p.z * .62 + sin(p.x * .21) * 2. - time * .4);
          c += .18 * smoothstep(.72, .9, a) * (1. - smoothstep(.05, .6, fwidth(a)));
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    })));
  }

  function addSky(group) {
    const sky = new T.Mesh(new T.SphereGeometry(1, 24, 16), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, low: { value: new T.Color(HAZE) }, warm: { value: new T.Color('#ffe6b0') }, mid: { value: new T.Color('#9fd6ee') }, high: { value: new T.Color('#3b8fdc') } },
      vertexShader: 'varying vec3 v; void main(){ v = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 v; uniform vec3 sun, low, warm, mid, high;
        void main(){ vec3 n = normalize(v); float y = max(n.y, 0.), s = max(dot(n, sun), 0.), a = .5 + .5 * dot(normalize(n.xz + 1e-5), normalize(sun.xz));
          vec3 c = mix(mix(low, warm, a * a * .6 * smoothstep(0., .06, y)), mid, smoothstep(.03, .26, y)); c = mix(c, high, smoothstep(.2, .85, y));
          c += vec3(.30, .22, .10) * pow(s, 10.) + vec3(.4, .3, .15) * pow(s, 120.); c = mix(c, vec3(1., .98, .86), smoothstep(.9965, .9972, s));
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }));
    sky.frustumCulled = false; sky.renderOrder = -1; group.add(sky);
    const b = new Batch();
    for (let i = 0; i < 20; i++) {
      const a = i * TAU / 20 + rnd(-0.1, 0.1), r = rnd(560, 860), y = rnd(130, 330), k = rnd(0.8, 1.7), c = Math.cos(a + 1.57), s = Math.sin(a + 1.57);
      for (const [u, v, q] of [[0, 0, 15], [17, -3, 11], [-17, -3, 12], [6, 8, 10], [-9, 6, 9], [32, -5, 7], [-32, -5, 7]]) b.ball('#ffffff', [Math.cos(a) * r + u * c * k, y + v * k * 0.8, Math.sin(a) * r + u * s * k], [q * k, q * k * 0.6, q * k], 9, 6);
    }
    const clouds = new T.Mesh(b.geometry(), new T.MeshLambertMaterial({ color: '#fffaf0', emissive: '#c9d2dc', emissiveIntensity: 0.75, fog: false })); group.add(clouds);
    return time => { clouds.rotation.y = time * 0.003; };
  }

  /* ---------- lettering ---------- */
  const cells = {};
  const SHOPS = [['GRAPE EXPECTATIONS', '#7a3b6b'], ['THE BIG CHEESE', '#d9912b'], ['FIG & PIG', '#b8566b'], ['MUDDY BOOTS', '#7a5536'], ['CORK & FORK', '#3f6b4c'], ['PLAZA BOOKS', '#35597f'], ['TURNIP THE BEET', '#a8344f'], ['SLOW ROASTERS', '#5a3d2c'],
    ['JAM SESSION', '#c2446e'], ['BREAD ZEPPELIN', '#c98a2f'], ['OLIVE OR NOTHING', '#66752f'], ['THE MOOVIES', '#8a2f3f'], ['PETAL PUSHERS', '#d06a94'], ['HOE DOWN TOOLS', '#4c6b8a'], ['HONEY DO', '#d9a02b'], ['WOOLLY GOOD', '#4f8a86']];
  function atlas(renderer) {
    const FONT = '"Arial Black", "Arial Rounded MT Bold", "Trebuchet MS", Arial, sans-serif';
    return texture(canvas(2048, 2048, g => {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const cell = (name, x, y, w, h, draw) => { cells[name] = [x, y, w, h]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(w, h); g.restore(); };
      const planks = (w, h, c, n = 5) => { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? 'rgba(255,230,180,.08)' : 'rgba(40,15,5,.1)'; g.fillRect(0, i * h / n, w, h / n - 3); } };
      cell('start', 0, 0, 2048, 256, (w, h) => {
        planks(w, h, '#7d4a2c', 4); g.strokeStyle = '#f7dfa8'; g.lineWidth = 12; g.strokeRect(16, 16, w - 32, h - 32);
        g.font = `900 142px ${FONT}`; g.lineJoin = 'round'; g.lineWidth = 22; g.strokeStyle = '#3a1f12'; g.fillStyle = '#ffe9a8'; g.strokeText('REDWOOD RAMBLE', w / 2, h / 2 + 8); g.fillText('REDWOOD RAMBLE', w / 2, h / 2 + 8);
        for (const x of [190, w - 190]) for (const [dy, r] of [[50, 74], [8, 58], [-34, 42]]) { g.fillStyle = '#4f8f4a'; g.beginPath(); g.moveTo(x - r, h / 2 + dy + 22); g.lineTo(x, h / 2 + dy - 52); g.lineTo(x + r, h / 2 + dy + 22); g.fill(); }
      });
      SHOPS.forEach(([name, c], i) => cell('shop' + i, (i % 4) * 512, 256 + Math.floor(i / 4) * 128, 512, 128, (w, h) => {
        g.fillStyle = c; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff3d6'; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#fff3d6'; fitText(g, name, w / 2, h / 2 + 4, 62, w - 60);
      }));
      const GREEN = '#17724a', BROWN = '#7a5030';
      const roads = [['Redwood Hwy 12½', 'curves for days', GREEN], ['Tall Trees Grove', 'look up. not now!', BROWN], ['Clover Valley', 'moo at your own risk', GREEN], ['Marigold', 'welcome back!', '#35597f'], null, ['Grandmother Tree', 'please drive through', BROWN], ['Creek Bridge', 'troll on holiday', BROWN], ['Farm Stand', 'eggs, honey, gossip', RED]];
      roads.forEach((road, i) => road && (([title, sub, c]) => cell('road' + i, (i % 4) * 512, 768 + Math.floor(i / 4) * 256, 512, 256, (w, h) => {
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.beginPath(); g.roundRect(12, 12, w - 24, h - 24, 26); g.fill();
        g.fillStyle = '#ffffff'; fitText(g, title, w / 2, 96, 74, w - 70); g.fillStyle = '#fff3a0'; fitText(g, sub, w / 2, 182, 44, w - 70);
      }))(road));
      const ads = [['BUTTER DAYS', 'spread the word', '#f2c23e', '#7a3f1c', '#5a2f14'], ['PASTURE BEDTIME', 'warm milk. every night.', '#3f5fa0', '#fff3b0', '#ffffff'], ['UDDERLY GOOD', 'ice cream, straight from a friend', '#e8788f', '#fff6e0', '#ffffff']];
      ads.forEach(([brand, line, c, c1, c2], i) => cell('ad' + i, i * 682, 1280, 680, 340, (w, h) => {
        g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.2)'; for (const [x, y, r, q] of [[60, 60, 90, 60], [610, 40, 100, 50], [30, 300, 80, 70], [640, 310, 110, 60], [340, 350, 120, 40]]) { g.beginPath(); g.ellipse(x, y, r, q, x * 0.01, 0, 7); g.fill(); }
        g.fillStyle = c1; fitText(g, brand, w / 2, h * 0.42, 110, w - 90); g.fillStyle = c2; fitText(g, line, w / 2, h * 0.74, 44, w - 100); g.strokeStyle = '#ffffff'; g.lineWidth = 18; g.strokeRect(0, 0, w, h);
      }));
      [['CIDER ST', '#a8433a'], ['MAIN ST', '#35597f'], ['VINE ST', '#6a3f7a']].forEach(([t, c], i) => cell('street' + i, (i % 2) * 256, 1024 + (i >> 1) * 128, 256, 128, (w, h) => { g.fillStyle = '#fff3d6'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.fillRect(7, 7, w - 14, h - 14); g.fillStyle = '#fff3d6'; fitText(g, t, w / 2, i ? h / 2 + 4 : h * 0.33, 58, w - 36); if (i) return;
        g.fillStyle = '#ffcf3a'; g.fillRect(14, h * 0.58, w - 28, h * 0.32); g.fillStyle = '#1f1f26'; fitText(g, 'ONCOMING CARS', w / 2, h * 0.75, 30, w - 44); }));
      cell('either', 256, 1152, 256, 128, (w, h) => { g.fillStyle = '#1f1f26'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffcf3a'; g.fillRect(6, 6, w - 12, h - 12); g.fillStyle = '#1f1f26'; for (const e of [-1, 1]) { g.beginPath(); for (const [x, y] of [[14, -14], [58, -14], [58, -42], [108, 0], [58, 42], [58, 14], [14, 14]]) g.lineTo(w / 2 + e * x, h / 2 + y); g.fill(); } });
      const plate = (name, x, y, w, c, ink, lines) => cell(name, x, y, w, 212, (w, h) => { g.fillStyle = ink; g.fillRect(0, 0, w, h); g.fillStyle = c; g.fillRect(10, 10, w - 20, h - 20); g.fillStyle = ink; lines.forEach((t, i) => fitText(g, t, w / 2, h * (i + 1) / (lines.length + 1) + (lines.length > 1 ? (i ? 14 : -10) : 4), lines.length > 1 ? 76 : 96, w - 60)); });
      plate('closed', 0, 1622, 512, '#ffffff', '#1f1f26', ['ROAD CLOSED', 'gone fishing']);
      plate('local', 512, 1622, 512, '#ffffff', '#1f1f26', ['LOCAL TRAFFIC', 'ONLY']);
      plate('alley', 1290, 1836, 370, '#fff3d6', '#8a2f3f', ['BUTTER ALLEY', 'narrow but quick']);
      plate('paths', 1668, 1836, 372, '#7a5030', '#fff3a0', ['PICK A PATH', 'or make one']);
      plate('parking', 1024, 1622, 512, '#35597f', '#fff3d6', ['PLAZA GARAGE']);
      cell('detour', 1536, 1622, 512, 212, (w, h) => { g.fillStyle = '#1f1f26'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff8a1f'; g.fillRect(10, 10, w - 20, h - 20); g.fillStyle = '#1f1f26'; fitText(g, 'DETOUR', w / 2, 62, 78, w - 60); g.beginPath(); for (const [x, y] of [[70, 134], [330, 134], [330, 100], [440, 152], [330, 204], [330, 170], [70, 170]]) g.lineTo(x, y); g.fill(); });
      for (const [name, dir, x] of [['bendLeft', -1, 0], ['bendRight', 1, 212]]) cell(name, x, 1836, 212, 212, (w, h) => {
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffcf3a'; g.fillRect(9, 9, w - 18, h - 18); g.fillStyle = '#2a2430'; g.translate(w / 2, h / 2); g.scale(dir * 0.84, 0.84);
        g.beginPath(); g.moveTo(-62, -92); g.lineTo(4, -92); g.lineTo(76, 0); g.lineTo(4, 92); g.lineTo(-62, 92); g.lineTo(10, 0); g.fill();
      });
      // diamonds hang by a corner, so what is on them is drawn turned
      const diamond = (name, x, c, draw) => cell(name, x, 1836, 212, 212, (w, h) => { g.fillStyle = '#1f1f26'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.fillRect(8, 8, w - 16, h - 16); g.translate(w / 2, h / 2); g.rotate(Math.PI / 4); g.fillStyle = '#1f1f26'; draw(); });
      diamond('cow', 424, '#ffcf3a', () => {
        g.beginPath(); g.ellipse(-6, -4, 62, 32, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(68, -24, 25, 17, 0.5, 0, 7); g.fill(); for (const x of [-52, -32, 24, 42]) g.fillRect(x, 10, 13, 56);
        g.lineWidth = 7; g.strokeStyle = '#1f1f26'; g.beginPath(); g.moveTo(-64, -18); g.quadraticCurveTo(-88, 0, -80, 36); g.stroke(); g.beginPath(); g.moveTo(58, -38); g.lineTo(54, -60); g.moveTo(74, -38); g.lineTo(84, -58); g.stroke(); g.beginPath(); g.arc(4, 32, 15, 0, 7); g.fill();
      });
      diamond('work', 636, '#ff8a1f', () => { fitText(g, 'ROAD', 0, -34, 58, 150); fitText(g, 'WORK', 0, 30, 58, 150); });
      diamond('dirt', 848, '#ff8a1f', () => { fitText(g, 'PAVEMENT', 0, -26, 44, 190); fitText(g, 'ENDS', 0, 30, 54, 130); });
      diamond('slow', 1060, '#ff8a1f', () => { fitText(g, 'DETOUR', 0, -26, 46, 180); fitText(g, 'AHEAD', 0, 28, 46, 150); });
    }), renderer);
  }
  class Panels {
    constructor() { this.pos = []; this.uv = []; this.idx = []; }
    /* Centre, heading of a driver looking straight at it, size, atlas cell, roll */
    add(x, y, z, h, w, tall, name, roll = 0) {
      const [cx, cy, cw, ch] = cells[name], b = this.pos.length / 3, cos = Math.cos(roll), sin = Math.sin(roll);
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const a = u * w / 2 * cos - v * tall / 2 * sin, e = u * w / 2 * sin + v * tall / 2 * cos; this.pos.push(x - Math.cos(h) * a, y + e, z + Math.sin(h) * a); this.uv.push((cx + (u > 0 ? cw - 2 : 2)) / 2048, 1 - (cy + (v > 0 ? 2 : ch - 2)) / 2048); }
      this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    mesh(texture) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2)); g.setIndex(this.idx);
      return new T.Mesh(g, new T.MeshBasicMaterial({ map: texture, color: '#f6f0e2' }));
    }
  }

  /* ---------- the road ---------- */
  function surface(kind, renderer) {
    const wide = { town: 24, street: 24, highway: 24, dirt: 21, country: 24 }[kind];      // metres shown across one tile, which is 24 m long
    return texture(canvas(1024, 1024, (g, w, h) => {
      const m = w / wide, half = wide / 2, box = (d0, d1, y0, y1, c) => { g.fillStyle = c; g.fillRect((d0 + half) * m, y0 * h, (d1 - d0) * m, (y1 - y0) * h); };
      g.fillStyle = { town: '#9a96a0', street: '#9a96a0', highway: '#77767f', dirt: '#b98a58', country: '#a3a0a2' }[kind]; g.fillRect(0, 0, w, h);
      if (kind === 'dirt') {
        // pressed smooth by wheels, with a crown of loose earth and tufts of grass; drawn twice at the seam so that tiles meet
        const smear = (d, wd, c, a) => { for (let i = 0; i < 90; i++) { const x = (d + half + rnd(-wd, wd) * rnd()) * m, y = rnd(0, h), l = rnd(60, 260), t = rnd(8, 34); g.globalAlpha = a * rnd(0.4, 1); g.fillStyle = c; for (const o of [0, -h]) { g.beginPath(); g.ellipse(x, y + o, t, l, rnd(-0.02, 0.02), 0, 7); g.fill(); } } g.globalAlpha = 1; };
        smear(0, 10, '#a87a4a', 0.16); smear(0, 10, '#c99b68', 0.16); for (const d of [-6.2, -2.6, 2.6, 6.2]) smear(d, 1.1, '#d8b07c', 0.22); smear(0, 1.1, '#9c7044', 0.25); for (const e of [-1, 1]) smear(e * 10, 1.1, '#8f6a3e', 0.35);
        for (let i = 0; i < 2600; i++) { const s = rnd(2, 6); g.fillStyle = pick(['rgba(90,55,28,.28)', 'rgba(240,210,165,.3)', 'rgba(110,75,45,.25)']); g.fillRect(rnd(0, w), rnd(0, h - 6), s, s * 0.8); }
        for (let i = 0; i < 90; i++) { const s = rnd(5, 10), x = rnd(0, w), y = rnd(12, h - 12); g.fillStyle = 'rgba(70,42,22,.4)'; g.beginPath(); g.ellipse(x + 2, y + 3, s, s * 0.7, 0, 0, 7); g.fill(); g.fillStyle = pick(['#cbb498', '#b7a288', '#d6c3a8']); g.beginPath(); g.ellipse(x, y, s, s * 0.7, 0, 0, 7); g.fill(); }
        for (let i = 0; i < 520; i++) { const e = i % 5 ? pick([-1, 1]) : 0, x = (e ? e * (half - Math.abs(rnd(-1, 1) * rnd()) * 1.6) + half : half + rnd(-0.6, 0.6)) * m, y = rnd(14, h - 14); g.strokeStyle = pick(['#7fa544', '#93b552', '#6c9038']); g.lineWidth = 3; for (const l of [-6, 0, 6]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y - rnd(8, 15)); g.stroke(); } }
        return;
      }
      for (let i = 0; i < 4200; i++) { g.fillStyle = i % 2 ? 'rgba(255,248,230,.055)' : 'rgba(30,25,45,.06)'; g.fillRect(rnd(0, w), rnd(0, h - 5), rnd(2, 6), rnd(2, 5)); }
      if (kind === 'town') { for (const [x, y, a, b] of [[4, 0.2, 5, 0.12], [13, 0.62, 3.4, 0.2], [18, 0.1, 4.2, 0.09], [8, 0.8, 2.6, 0.13]]) box(x - half, x + a - half, y, y + b, 'rgba(40,35,60,.07)'); return; }       // here and there a patch
      for (const d of [-5.5, 5.5]) for (const o of [-1.1, 1.1]) box(d + o - 0.55, d + o + 0.55, 0, 1, 'rgba(30,25,45,.07)');      // tyre tracks in either lane
      if (kind === 'country') { for (const y of [0.05, 0.55]) box(-0.16, 0.16, y, y + 0.24, '#ffd042'); }
      else for (const d of [-0.32, 0.32]) box(d - 0.13, d + 0.13, 0, 1, '#ffc640');
      if (kind === 'street') for (const e of [-1, 1]) {
        box(e * 9 - 0.12, e * 9 + 0.12, 0, 1, '#fffaf0');         // brick gutters
        for (let i = 0; i < 32; i++) for (let k = 0; k < 4; k++) { const d = e * (9.5 + k * 0.62) - (e < 0 ? 0.56 : 0); box(d, d + 0.56, (i + (k % 2) * 0.5) / 32, (i + (k % 2) * 0.5 + 0.9) / 32, ['#c8785e', '#d38b6c', '#b96c56'][(i * 5 + k * 3) % 3]); }
      } else for (const e of [-1, 1]) {
        box(e * 10.2 - 0.14, e * 10.2 + 0.14, 0, 1, '#fffaf0');
        for (let i = 0; i < 260; i++) { g.fillStyle = kind === 'highway' ? pick(['rgba(140,84,48,.5)', 'rgba(110,70,40,.45)', 'rgba(170,110,60,.4)']) : pick(['rgba(205,180,120,.5)', 'rgba(150,170,90,.4)']); const x = (e * (half - Math.abs(rnd(-1, 1) * rnd()) * 1.7) + half) * m; g.save(); g.translate(x, rnd(8, h - 8)); g.rotate(rnd(0, 6)); g.fillRect(-7, -1.5, 14, 3); g.restore(); }      // needles and straw on the shoulder
      }
    }), renderer, true);
  }
  function strip(o, s0, s1, across, lift, cols, uvAt) {
    const stops = [s0], step = L / N;
    for (let i = Math.ceil(s0 / step + 1e-6); i * step < s1 - 1e-6; i++) stops.push(i * step);
    stops.push(s1);
    const row = cols + 1, base = o.pos.length / 3;
    stops.forEach((s, r) => {
      const c = Track.at(s), [d1, d0] = across(c), cos = Math.cos(c.h), sin = Math.sin(c.h);
      for (let k = 0; k <= cols; k++) {
        const f = k / cols, d = lerp(d1, d0, f);
        o.pos.push(c.x + cos * d, c.y + lift, c.z - sin * d); o.nor.push(0, 1, 0); o.uv.push(...uvAt(f, s, (s - s0) / (s1 - s0)));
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
  /* A ribbon along any list of { x, y, z }, `half` metres to either side */
  function ribbon(o, list, half, lift, tile = 24) {
    let run = 0; const base = o.pos.length / 3;
    list.forEach((p, i) => {
      const a = list[Math.max(0, i - 1)], b = list[Math.min(list.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z), rx = (b.z - a.z) / l, rz = -(b.x - a.x) / l;
      if (i) run += Math.hypot(p.x - list[i - 1].x, p.z - list[i - 1].z);
      for (const e of [1, -1]) { o.pos.push(p.x + rx * half * e, p.y + lift, p.z + rz * half * e); o.nor.push(0, 1, 0); o.uv.push(e > 0 ? 0 : 1, run / tile); }
      if (i) { const q = base + i * 2; o.idx.push(q - 2, q - 1, q, q, q - 1, q + 1); }
    });
  }

  function addRoad(group, renderer) {
    const full = p => [p.half + 0.05, -p.half - 0.05], tile = (f, s) => [f, s / 24], skins = {};
    for (const [kind, a, b] of [['town', 0, zones.town], ['highway', zones.town, DIRT[0]], ['dirt', DIRT[0], field.from], ['dirt', field.to, DIRT[1]], ['country', DIRT[1], 3214], ['street', 3214, L]]) {
      const skin = skins[kind] ||= new T.MeshLambertMaterial({ map: surface(kind, renderer) });
      for (let s = a; s < b - 1; s += 200) group.add(stripMesh(o => strip(o, s, Math.min(b, s + 200), full, 0, 4, kind === 'town' ? (f, s) => [(0.5 - f) * Track.at(s).half / 12, s / 24] : tile), skin));
    }
    const chequer = texture(canvas(1024, 192, (g, w, h) => { for (let i = 0; i < 20; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#fffaf0' : '#3a2a26'; g.fillRect(i * w / 20, j * h / 4, w / 20 + 1, h / 4 + 1); } }), renderer);
    group.add(stripMesh(o => strip(o, 0, 6, full, 0.03, 6, (f, s, t) => [f, t]), new T.MeshLambertMaterial({ map: chequer, ...decal })));
    // zebra crossings at the ends of the blocks, and the lines of the three streets
    const bar = (o, s0, s1, d, wide) => strip(o, s0, s1, () => [d + wide / 2, d - wide / 2], 0.035, 1, (f, q, t) => [f, t]);
    group.add(stripMesh(o => {
      for (const [s, d, n] of [[144, 0, 5], [157, SIDE, 3], [157, -SIDE, 3], [229, 0, 5], [334, -SIDE, 3], [342, 0, 5], [426, -SIDE, 3], [508, 0, 5], [508, SIDE + 2, 2], [3244, 0, 5]]) for (let k = -n; k <= n; k++) bar(o, s, s + 3.4, d + k * 2, 1.1);
      for (const [a, b] of town.blocks.slice(1, 4).concat([[350, 502]])) for (let s = a + 4; s < b - 4; s += 7) bar(o, s, s + 3.2, -SIDE, 0.26);
    }, new T.MeshLambertMaterial({ color: '#fff8e8', ...decal })));
    group.add(stripMesh(o => { for (const [a, b] of [[8, 62], [76, 136], [168, 222], [352, 500], [520, zones.town]]) for (const d of [-0.32, 0.32]) bar(o, a, b, d, 0.26); for (const [a, b] of [[74, 520]]) for (const d of [-0.24, 0.24]) bar(o, a, b, LEFT + d, 0.22); }, new T.MeshLambertMaterial({ color: '#ffc640', ...decal })));
    // arrows in the lane of the oncoming cars, pointing the way they go
    group.add(stripMesh(o => {
      for (let s = 92; s < 520; s += 38) {
        bar(o, s, s + 3, ONCOMING, 0.7);
        const base = o.pos.length / 3; for (const [u, d] of [[0.1, 1.5], [0.1, -1.5], [-3, 0]]) { const p = Track.point(s + u, ONCOMING + d); o.pos.push(p.x, p.y + 0.035, p.z); o.nor.push(0, 1, 0); o.uv.push(0, 0); } o.idx.push(base, base + 1, base + 2, base, base + 2, base + 1);
      }
    }, new T.MeshLambertMaterial({ color: '#fff8e8', ...decal })));
    // dirt spilling over the end of the asphalt, both ways
    const spill = texture(canvas(512, 256, (g, w, h) => { for (let i = 0; i < 900; i++) { const y = h * (1 - rnd() ** 2.1); g.globalAlpha = 0.55; g.fillStyle = pick(['#b98a58', '#c4966a', '#ab7d4c']); g.beginPath(); g.ellipse(rnd(0, w), h - y, rnd(6, 24), rnd(6, 22), 0, 0, 7); g.fill(); } }), renderer);
    group.add(stripMesh(o => { strip(o, DIRT[0] - 15, DIRT[0] + 1, full, 0.03, 4, (f, s, t) => [f, t]); strip(o, DIRT[1] - 1, DIRT[1] + 15, full, 0.03, 4, (f, s, t) => [f, 1 - t]); strip(o, field.from - 14, field.from + 1, full, 0.03, 4, (f, s, t) => [f, t]); strip(o, field.to - 1, field.to + 13, full, 0.03, 4, (f, s, t) => [f, 1 - t]); }, new T.MeshLambertMaterial({ map: spill, transparent: true, depthWrite: false, ...decal })));
    // worn trails where the herds cross
    const worn = texture(canvas(256, 128, (g, w, h) => { for (let i = 0; i < 420; i++) { g.globalAlpha = 0.16; g.fillStyle = pick(['#6b4526', '#7a5230']); g.beginPath(); g.ellipse(rnd(0, w), h / 2 + rnd(-0.36, 0.36) * h * rnd(0.3, 1), rnd(5, 16), rnd(3, 8), 0, 0, 7); g.fill(); } }), renderer);
    group.add(stripMesh(o => { for (const s of HERDS) if (s < field.from + 20) strip(o, s - 6, s + 6, p => [p.half, -p.half], 0.03, 4, (f, q, t) => [f, t]); }, new T.MeshLambertMaterial({ map: worn, transparent: true, depthWrite: false, ...decal })));
    group.add(meadow(renderer), backLane(renderer));
    // side roads, and the stretch of highway behind the roadblock
    const grey = new T.MeshLambertMaterial({ color: '#7d7b84' }), earth = new T.MeshLambertMaterial({ color: '#8d7350' });
    for (const q of slips.filter(q => !inBlock(q))) { const list = q.list.filter(p => Math.abs(p.d) > Track.at(p.s).half - 5); group.add(stripMesh(o => ribbon(o, list, 4.6, -0.03), grey), stripMesh(o => ribbon(o, list, 8, -0.28), earth)); }
    const old = []; for (let u = 6; u <= 122; u += 4) old.push(ahead(u));
    group.add(stripMesh(o => ribbon(o, old, 12, -0.06), skins.highway), stripMesh(o => ribbon(o, old, 17, -0.3), earth));

    const pulse = { value: 0 };
    const glow = new T.ShaderMaterial({
      uniforms: { time: pulse }, transparent: true, depthWrite: false, ...decal,
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 v; uniform float time;
        void main(){
          vec2 p = (v - .5) * vec2(6.8, 7.), q = abs(p) - vec2(2.6, 2.7); float edge = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .7, aa = fwidth(edge) + .02;
          float c = (p.y + abs(p.x) * .8 + 2.6) / 2.1, saw = abs(fract(c) - .5), w = fwidth(c) + .02;
          float chev = smoothstep(.27 + w, .27 - w, saw) * step(abs(p.x), 2.55) * step(0., c) * step(c, 3.), beat = .5 + .5 * sin(time * 5. - floor(c) * 1.5);
          vec3 col = mix(vec3(.45, .06, .55), vec3(.75, .12, .45), v.y);
          col = mix(col, mix(vec3(1., .62, .1), vec3(1., .95, .45), beat), chev);
          col = mix(col, vec3(1., .97, .85), smoothstep(-.32 - aa, -.32 + aa, edge));
          gl_FragColor = vec4(col, 1. - smoothstep(-aa, aa, edge));
          #include <colorspace_fragment>
        }`,
    });
    group.add(stripMesh(o => Track.pads.forEach(p => {
      if (!p.aside) { strip(o, p.s - 3.5, p.s + 3.5, () => [p.d + 3.4, p.d - 3.4], 0.045, 3, (f, s, t) => [f, t]); return; }
      const turn = p.s < field.from ? 0 : Math.atan((pathNear(p, 3) - pathNear(p, -3)) / 6), base = o.pos.length / 3;      // lying along the path
      for (let j = 0; j <= 3; j++) for (let i = 0; i <= 3; i++) { const u = (j / 3 - 0.5) * 7, v = (0.5 - i / 3) * 6.8, q = Track.point(p.s + u * Math.cos(turn) - v * Math.sin(turn), p.d + v * Math.cos(turn) + u * Math.sin(turn)); o.pos.push(q.x, q.y + 0.06, q.z); o.nor.push(0, 1, 0); o.uv.push(i / 3, j / 3); if (i && j) { const q = base + j * 4 + i; o.idx.push(q - 5, q - 4, q - 1, q - 1, q - 4, q); } }
    }), glow));
    return pulse;
  }

  const pathNear = (p, u) => field.trail(field.trails.reduce((b, _, k) => (Math.abs(field.trail(k, p.s) - p.d) < Math.abs(field.trail(b, p.s) - p.d) ? k : b), 0), p.s + u);

  /* ---------- the field: grass with paths and mud drawn into it ---------- */
  function meadow(renderer) {
    const { from, to } = field, W = 104, STEP = 4.5, rows = Math.ceil((to - from) / STEP), cols = 24, o = { pos: [], nor: [], uv: [], idx: [] };
    for (let r = 0; r <= rows; r++) {
      const s = lerp(from, to, r / rows), c = Track.at(s), cos = Math.cos(c.h), sin = Math.sin(c.h);
      for (let k = 0; k <= cols; k++) {
        const d = lerp(c.half + 0.05, -c.half - 0.05, k / cols), y = field.hill(s, d), ds = (field.hill(s + 1, d) - field.hill(s - 1, d)) / 2, dd = (field.hill(s, d + 1) - field.hill(s, d - 1)) / 2, l = Math.hypot(1, ds, dd);
        o.pos.push(c.x + cos * d, c.y + y, c.z - sin * d); o.nor.push((-sin * ds - cos * dd) / l, 1 / l, (-cos * ds + sin * dd) / l); o.uv.push((s - from) / (to - from), d / W + 0.5);
        if (r && k) { const q = r * (cols + 1) + k; o.idx.push(q - cols - 2, q - cols - 1, q - 1, q - 1, q - cols - 1, q); }
      }
    }
    // how far every spot is from the edge of a path (red) and of mud (green), so that both have crisp edges however close one looks; and broad waves of lighter grass (blue)
    const MW = 768, MH = 192, data = new Uint8Array(MW * MH * 4), code = v => Math.max(0, Math.min(255, Math.round((v / 16 + 0.5) * 255)));
    for (let i = 0; i < MW; i++) {
      const s = lerp(from, to, (i + 0.5) / MW), paths = field.trails.map((_, k) => [field.trail(k, s), Math.hypot(1, (field.trail(k, s + 2) - field.trail(k, s - 2)) / 4)]);
      for (let j = 0; j < MH; j++) { const d = ((j + 0.5) / MH - 0.5) * W, q = (j * MW + i) * 4; let e = 99; for (const [m, l] of paths) e = Math.min(e, Math.abs(d - m) / l - field.broad(s)); data[q] = code(e); data[q + 1] = code(field.mudEdge(s, d)); data[q + 2] = Math.round(127.5 + 127 * Math.sin((s - from) * 0.11 + 1.7 * Math.sin((d + W / 2) * 0.09))); data[q + 3] = 255; }
    }
    const mask = new T.DataTexture(data, MW, MH); mask.minFilter = mask.magFilter = T.LinearFilter; mask.needsUpdate = true;
    const dab = (g, w, h, n, a, b, list, alpha) => { for (let i = 0; i < n; i++) { const x = rnd(0, w), y = rnd(0, h), rx = rnd(a, b), ry = rnd(a, b); g.globalAlpha = alpha; g.fillStyle = pick(list); for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) if (x + ox > -b && x + ox < w + b && y + oy > -b && y + oy < h + b) { g.beginPath(); g.ellipse(x + ox, y + oy, rx, ry, 0, 0, 7); g.fill(); } } g.globalAlpha = 1; };
    const grass = texture(canvas(512, 512, (g, w, h) => { g.fillStyle = '#7dbb49'; g.fillRect(0, 0, w, h); dab(g, w, h, 60, 20, 70, ['#8cc755', '#6fae42', '#99cd5c'], 0.25); g.lineWidth = 2.5; for (let i = 0; i < 1500; i++) { const x = rnd(4, w - 4), y = rnd(14, h - 2); g.strokeStyle = pick(['#94cc58', '#67a63c', '#a8d768', '#5f9c38']); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-4, 4), y - rnd(6, 12)); g.stroke(); } dab(g, w, h, 26, 2, 3.4, ['#fffaf0', '#ffe16b'], 0.9); }), renderer, true);
    const earth = texture(canvas(512, 512, (g, w, h) => { g.fillStyle = '#b98a58'; g.fillRect(0, 0, w, h); dab(g, w, h, 70, 20, 70, ['#a87a4a', '#c99b68', '#d0a270'], 0.2); dab(g, w, h, 500, 1.5, 4, ['#8a6038', '#dcb98a', '#a5784a'], 0.45); dab(g, w, h, 30, 4, 7, ['#cbb498', '#b7a288'], 1); }), renderer, true);
    grass.wrapS = grass.wrapT = earth.wrapS = earth.wrapT = T.RepeatWrapping;
    const skin = new T.MeshLambertMaterial({ map: grass });
    skin.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { mask: { value: mask }, earth: { value: earth }, span: { value: new T.Vector2(to - from, W) } });
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D mask, earth; uniform vec2 span;').replace('#include <map_fragment>', `
        vec2 at = vMapUv * span; vec3 plan = texture2D(mask, vMapUv).rgb; vec2 edge = plan.rg * 16. - 8.; vec3 green = texture2D(map, at / 9.).rgb, soil = texture2D(earth, at / 11.).rgb;
        float n = (green.g - .45) * 2.4, path = smoothstep(.3, -.3, edge.r + n), rim = smoothstep(2.2, .2, abs(edge.r)), wet = smoothstep(.2, -.2, edge.g + n * .3), deep = smoothstep(-.2, -1.6, edge.g);
        vec3 c = mix(green * (.91 + .18 * plan.b), soil * mix(1., .84, rim), path);
        if (wet > 0.) { vec3 mud = mix(vec3(.17, .095, .045), vec3(.085, .05, .03), deep) * (.7 + soil.r); mud += vec3(.20, .23, .26) * smoothstep(.62, .7, .5 + .5 * sin(at.x * 1.3 + sin(at.y * 1.7) * 1.4) * sin(at.y * .9 + at.x * .3)) * deep;
        c = mix(c * mix(1., .72, smoothstep(1.1, .1, edge.g)), mud, wet); }
        diffuseColor.rgb *= c;`);
    };
    return stripMesh(q => Object.assign(q, o), skin);
  }

  /* ---------- the town: three streets, with Butter Alley between two of them ---------- */
  const SIDE = 41.5, ONCOMING = 46.5, LEFT = 43.6, [WEST, EAST] = town.alley.map(k => town.blocks[k]), ALLEY = { from: WEST[0], to: WEST[1], d: (WEST[3] + EAST[2]) / 2, wide: (EAST[2] - WEST[3]) / 2 };
  function backLane(renderer) {
    const cobbles = texture(canvas(512, 512, (g, w, h) => { g.fillStyle = '#8a6f64'; g.fillRect(0, 0, w, h); for (let y = 0; y < 16; y++) for (let x = 0; x < 12; x++) { g.fillStyle = pick(['#c08a72', '#b57c66', '#cb9880', '#a9735f', '#bb9484']); g.beginPath(); g.roundRect(((x + (y % 2) * 0.5) % 12) * w / 12 + 2, y * h / 16 + 2, w / 12 - 4, h / 16 - 4, 6); g.fill(); } g.fillStyle = 'rgba(70,45,45,.22)'; g.fillRect(w * 0.46, 0, w * 0.08, h); }), renderer, true);
    return stripMesh(o => strip(o, ALLEY.from + 1, ALLEY.to - 1, () => [ALLEY.d + ALLEY.wide, ALLEY.d - ALLEY.wide], 0.02, 1, (f, s) => [f, s / 9]), new T.MeshLambertMaterial({ map: cobbles, ...decal }));
  }

  /* Edges of the road, as cross-sections outwards from the rail line: [out, up, face colour]; colours come in pairs that alternate along the road */
  const EDGES = {
    street: [[0, -0.1, 'brick'], [0, 0.7, 'top'], [0.7, 0.7, 'brick'], [0.7, 0.12, 'walk'], [5.4, 0.12, 'walk'], [5.4, -2.5]],
    timber: [[0, -0.1, 'needles'], [0.1, 0.42, 'bark'], [0, 0.42, 'bark'], [0, 0.98, 'cut'], [0.42, 0.98, 'bark'], [0.42, 0, 'needles'], [2.4, 0, 'needles'], [6, -1.7]],
    log: [[0, -0.1, 'bark'], [0.08, 0.42, 'bark'], [0.42, 0.68, 'mossy'], [0.85, 0.42, 'bark'], [0.95, 0, 'needles'], [2.6, 0, 'needles'], [6, -1.7]],
    verge: [[0, -0.06, 'soil'], [0.35, 0.3, 'grass'], [2.6, 0.12, 'grass'], [6, -1.5]],
    kerb: [[0, -0.1, 'white'], [0, 0.42, 'white'], [0.45, 0.42, 'grass'], [2.6, 0.1, 'grass'], [6, -1.5]],
    deck: [[0, -0.1, 'cut'], [0, 0.5, 'cut'], [0.4, 0.5, 'cut'], [0.4, -0.5, 'cut'], [1.4, -0.5]],
    open: [[0, -0.02, 'path'], [6, -0.12, 'path'], [9, -1.2]],
    mouth: [[0, -0.08, 'grey'], [0.4, -0.08]],
    block: [[0, -0.1, 'brick'], [0, 0.7, 'top'], [0.6, 0.7, 'brick'], [0.6, 0.12, 'walk']],
  };
  const TINT = { brick: ['#c26a50', '#ce7a5c'], top: ['#fff4dc', '#fff4dc'], walk: ['#e6d3b4', '#dcc7a6'], bark: ['#8a5a3a', '#7d5034'], cut: ['#c9935c', '#d6a36a'], mossy: ['#7f9a48', '#8aa850'], needles: ['#94663f', '#8a6a42'], soil: ['#a07448', '#a87c50'], grass: ['#86c04e', '#7ab548'], white: ['#fff8ea', '#fff8ea'], path: ['#a8794a', '#b08253'], grey: ['#7d7b84', '#7d7b84'] };
  for (const k in TINT) TINT[k] = TINT[k].map(c => new T.Color(c));
  const mouthAt = (s, side) => slips.find(q => q.e === side && !inBlock(q) && Math.abs(s - q.gate.s) < 10);
  function edgeKind(s, side) {
    if (mouthAt(s, side)) return 'mouth';
    if (inside([BRIDGE[0] - 1, BRIDGE[1] + 1], s)) return 'deck';
    const kind = kindAt(s);
    return kind === 'street' ? 'street' : kind === 'highway' ? 'timber' : kind === 'country' ? 'kerb' : gapAt(s) ? 'open' : s < zones.forest ? 'log' : 'verge';
  }
  /* The blocks of the town: a kerb all round and paving inside, open where cars go in and out */
  function addBlocks(sector) {
    town.blocks.forEach((block, n) => {
      const [from, to] = block, wide = (block[3] - block[2]) / 2, stops = [from, from + wide]; for (let s = from + wide + 6; s < to - wide - 3; s += 6) stops.push(s); stops.push(to - wide, to);
      const side = (s, e) => { const o = town.edge(block, s); return o ? o.mid + e * o.half : (block[2] + block[3]) / 2; };
      for (let i = 0; i + 1 < stops.length; i++) {
        const a = stops[i], c = stops[i + 1], b = sector(a), form = EDGES.block, two = i % 2, gate = slips.find(q => inBlock(q) && n === 1 && q.gate.s > a - 5 && q.gate.s < c + 5);
        const floor = b.size, inner = e => [a, c].map(s => { const d = side(s, e), m = (block[2] + block[3]) / 2; return Track.point(s, d - e * Math.min(0.6, Math.abs(d - m))); });
        const [l0, l1] = inner(1), [r0, r1] = inner(-1); for (const p of [l0, r0, l1, r1]) b.vertex(p.x, p.y + 0.12, p.z, 0, 1, 0, TINT.walk[two]); b.idx.push(floor, floor + 1, floor + 2, floor + 1, floor + 3, floor + 2);
        for (const e of [1, -1]) {
          if (gate && e > 0) continue;
          const p = [a, c].map(s => Track.point(s, side(s, e))), l = Math.hypot(p[1].x - p[0].x, p[1].z - p[0].z), ux = (p[1].x - p[0].x) / l, uz = (p[1].z - p[0].z) / l, nx = -uz * e, nz = ux * e;       // n points into the block
          for (let k = 0; k + 1 < form.length; k++) {
            const [d0, y0, face] = form[k], [d1, y1] = form[k + 1], len = Math.hypot(d1 - d0, y1 - y0), nd = -(y1 - y0) / len, ny = (d1 - d0) / len, c = TINT[face][two], q = b.size;
            for (const o of p) for (const [d, y] of [[d0, y0], [d1, y1]]) b.vertex(o.x + nx * d, o.y + y, o.z + nz * d, nx * nd, ny, nz * nd, c);
            if (e < 0) b.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); else b.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
          }
        }
      }
    });
  }
  function addEdges(sector) {
    for (let i = 0; i < N; i++) for (const side of [1, -1]) {
      const p0 = pts[i], ends = [p0, pts[(i + 1) % N]], s = p0.s, b = sector(s), form = EDGES[edgeKind(s, side)], two = i % 4 < 2 ? 0 : 1;
      for (let k = 0; k + 1 < form.length; k++) {
        const [d0, y0, face] = form[k], [d1, y1] = form[k + 1], len = Math.hypot(d1 - d0, y1 - y0), nd = -(y1 - y0) / len * side, ny = (d1 - d0) / len, c = TINT[face][two], q = b.size;
        for (const p of ends) { const cs = Math.cos(p.h), sn = Math.sin(p.h); for (const [d, y] of [[(p.half + d0) * side, y0], [(p.half + d1) * side, y1]]) b.vertex(p.x + cs * d, p.y + y, p.z - sn * d, cs * nd, ny, -sn * nd, c); }
        if (side > 0) b.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); else b.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
    }
  }

  /* ---------- models that are used more than once ---------- */
  const COATS = [['#fffaf0', '#2f2a30'], ['#fffaf0', '#8a5230'], ['#c98a55', '#fff0d8']];
  /* Plain ones for the fields, head down in the grass */
  function grazer([base, spots]) {
    const b = new Batch().ball(base, [0, 1.5, 0], [0.8, 0.72, 1.5], 9, 6).ball(base, [0, 1.62, -0.7], [0.74, 0.66, 0.8], 8, 5);
    for (const [x, y, z, w, t, l] of [[0.58, 1.75, 0.45, 0.28, 0.42, 0.5], [-0.58, 1.55, -0.4, 0.3, 0.46, 0.6], [0.5, 1.5, -0.9, 0.3, 0.4, 0.42], [0.05, 2.08, 0.1, 0.45, 0.2, 0.5]]) b.ball(spots, [x, y, z], [w, t, l], 7, 5);
    b.cyl(base, [0, 1.15, 1.5], 0.4, 1.1, { top: 0.8, sides: 7, r: [2.2, 0, 0] }).ball(base, [0, 0.62, 1.95], [0.36, 0.42, 0.4], 7, 5).ball('#f7a8a0', [0, 0.26, 2.1], [0.3, 0.2, 0.26], 6, 4).ball('#f7a8a0', [0, 0.86, -0.75], [0.4, 0.26, 0.4], 6, 4);
    for (const e of [-1, 1]) { b.ball(spots, [e * 0.5, 0.95, 1.8], [0.26, 0.1, 0.15], 5, 3); for (const z of [-1, 0.85]) b.cyl(base, [e * 0.45, 0.5, z], 0.16, 1.1, { sides: 6, open: true }).cyl('#4a3a34', [e * 0.45, 0.1, z], 0.19, 0.24, { sides: 6 }); }
    return b.cyl(base, [0, 1.35, -1.5], 0.06, 1.1, { sides: 4, open: true });
  }
  /* One of those that walk, facing +z, 3.2 m long; its legs are separate so that they can swing */
  function cow([base, spots]) {
    const P = new Kit.Parts(), head = [0, 2.15, 1.75], tilt = 0.15;
    P.box(base, [0, 1.5, 0], [1.45, 1.3, 2.6], 0.5);
    for (const [x, y, z, r] of [[0.62, 1.75, 0.55, 0.5], [-0.6, 1.5, -0.5, 0.58], [0.5, 1.35, -0.85, 0.42], [-0.45, 1.95, 0.75, 0.36], [0.1, 2.08, -0.2, 0.42]]) P.ball(spots, [x, y, z], [Math.abs(x) > 0.3 ? 0.18 : r, Math.abs(x) > 0.3 ? r * 0.8 : 0.12, r]);
    P.tube(base, [[0, 1.8, 1], [0, 2.1, 1.5]], 0.42, 0.34, 6);
    const c = Math.cos(tilt), s = Math.sin(tilt), at = (x, y, z) => [head[0] + x, head[1] + y * c - z * s, head[2] + y * s + z * c];
    P.box(base, at(0, 0, 0), [0.72, 0.72, 0.85], 0.28, [tilt, 0, 0]).box('#f7a8a0', at(0, -0.16, 0.5), [0.66, 0.46, 0.45], 0.2, [tilt, 0, 0]);
    for (const e of [-1, 1]) P.ball('#5a2a2e', at(e * 0.15, -0.1, 0.72), 0.06).ball('#ffffff', at(e * 0.24, 0.18, 0.36), 0.14).ball('#1c1a22', at(e * 0.25, 0.18, 0.45), 0.085).ball(spots, at(e * 0.52, 0.16, -0.08), [0.28, 0.12, 0.16], [0, 0, e * 0.35]).cone('#f3dfae', at(e * 0.24, 0.5, -0.05), 0.1, 0.32, [0, 0, e * -0.45], 8);
    P.ball('#f7a8a0', [0, 0.92, -0.75], [0.42, 0.28, 0.42]).tube(base, [[0, 1.95, -1.25], [0, 1.6, -1.55], [0, 0.95, -1.5]], 0.07, 0.05, 6).ball(spots, [0, 0.85, -1.5], [0.12, 0.22, 0.12]);
    return P.ball('#ffcf3a', [0, 1.45, 1.75], 0.17).box('#c23b3b', [0, 1.66, 1.62], [0.72, 0.1, 0.5], 0.04, [0.5, 0, 0]);
  }

  function makeTrees() {
    const BARK = ['#a55a3c', '#96503a', '#b0644a'], LEAF = ['#2f7a48', '#3a8a4c', '#276a42', '#4b9a50'];
    /* Old growth, about 50 m tall: a flared, ridged trunk and drooping branches that only start high up */
    const giants = [0, 1, 2].map(v => {
      const b = new Batch(), tall = 46 + v * 6, r = 1.7 + v * 0.35;
      b.cyl(BARK[v], [0, tall * 0.42, 0], r, tall * 0.9, { top: 0.28, sides: 9, open: true }).cyl(BARK[(v + 1) % 3], [0, 1.4, 0], r * 1.55, 4.6, { top: 0.58, sides: 9, open: true });
      for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + v; b.cyl('#7d4030', [Math.cos(a) * r * 0.9, 6, Math.sin(a) * r * 0.9], 0.22, 15, { top: 0.5, sides: 4, open: true, r: [Math.sin(a) * -0.03, 0, Math.cos(a) * 0.03] }); }
      const n = 6; for (let i = 0; i < n; i++) { const f = i / (n - 1); b.cyl(LEAF[(i + v) % 4], [0, lerp(tall * 0.4, tall * 0.98, f), 0], lerp(6.2, 2.1, f), lerp(9.5, 7.5, f), { top: 0.06, sides: 8, r: [0, i * 0.7, 0] }); }
      for (let i = 0; i < 4; i++) { const a = i * 1.9 + v, y = tall * (0.24 + i * 0.035); b.add(unitBall(6, 4), LEAF[(i + 1) % 4], [Math.cos(a) * (r + 1.6), y, Math.sin(a) * (r + 1.6)], [0, -a, -0.3], [2.4, 0.5, 1.1]); }
      return b;
    });
    const far = [0, 1].map(v => { const b = new Batch().cyl(BARK[v], [0, 12, 0], 1.6, 26, { top: 0.6, sides: 5, open: true }); for (let i = 0; i < 3; i++) b.cyl(LEAF[(i + v) % 4], [0, 18 + i * 11.5, 0], 6.4 - i * 1.5, 16, { top: 0.05, sides: 6, open: i > 0, r: [0, i, 0] }); return b; });
    const remote = [0, 1].map(v => { const b = new Batch().cyl(BARK[v], [0, 9, 0], 1.6, 20, { top: 0.7, sides: 4, open: true }); for (let i = 0; i < 2; i++) b.cyl(LEAF[(i * 2 + v) % 4], [0, 21 + i * 15, 0], 6.6 - i * 2, 23, { top: 0.04, sides: 6, open: true, r: [0, i, 0] }); return b; });
    const young = new Batch().cyl(BARK[0], [0, 1.2, 0], 0.4, 3, { sides: 6, open: true }); for (let i = 0; i < 4; i++) young.cyl(LEAF[i % 4], [0, 3 + i * 2.3, 0], 2.7 - i * 0.55, 3.6, { top: 0.05, sides: 8, r: [0, i, 0] });
    const fern = new Batch(); for (let i = 0; i < 7; i++) { const a = i * TAU / 7; fern.add(unitBall(5, 3), i % 2 ? '#5fa044' : '#74b54e', [Math.cos(a) * 0.75, 0.55, -Math.sin(a) * 0.75], [0, a, 0.42], [0.95, 0.07, 0.24]); }
    const oak = new Batch().cyl('#7a5a40', [0, 1.6, 0], 0.75, 4, { top: 0.6, sides: 7, open: true }).cyl('#7a5a40', [1, 3.6, 0.2], 0.4, 3, { sides: 5, open: true, r: [0, 0, -0.6] }).cyl('#7a5a40', [-1, 3.6, -0.2], 0.4, 3, { sides: 5, open: true, r: [0, 0, 0.6] })
      .ball('#5f9440', [0, 6.2, 0], [3.9, 2.4, 3.7], 10, 6).ball('#76a94a', [2.4, 5.6, 0.8], [2.5, 1.7, 2.4], 9, 5).ball('#548a3c', [-2.5, 5.7, -0.5], [2.5, 1.8, 2.5], 9, 5).ball('#86b854', [0.3, 7.7, -0.4], [2.4, 1.4, 2.3], 9, 5);
    const poplar = new Batch().cyl('#8a6a4a', [0, 1, 0], 0.35, 2.6, { sides: 6, open: true }).ball('#7fb04a', [0, 7, 0], [1.5, 5.8, 1.5], 9, 8).ball('#96c356', [0.3, 9, 0.2], [1.1, 3.6, 1.1], 8, 6);
    const cypress = new Batch().cyl('#7a5a40', [0, 0.6, 0], 0.3, 1.6, { sides: 6, open: true }).ball('#3f7a48', [0, 5.6, 0], [1.05, 5.2, 1.05], 9, 8);
    const bale = new Batch().cyl('#e6c25a', [0, 1.15, 0], 1.2, 1.7, { sides: 14, r: [0, 0, Math.PI / 2] }).cyl('#d0a844', [0, 1.15, 0], 0.75, 1.76, { sides: 12, r: [0, 0, Math.PI / 2] }).cyl('#eed27a', [0, 1.15, 0], 0.35, 1.82, { sides: 10, r: [0, 0, Math.PI / 2] });
    const stump = new Batch().cyl('#96503a', [0, 0.7, 0], 1.7, 2.2, { top: 0.78, sides: 10 }).cyl('#dba873', [0, 1.82, 0], 1.28, 0.08, { sides: 10 }).cyl('#c08a58', [0, 1.88, 0], 0.7, 0.05, { sides: 10 });
    const rock = new Batch().ball('#9a9284', [0, 0.4, 0], [1.6, 1.1, 1.3], 7, 4).ball('#878076', [1.1, 0.2, 0.5], [0.9, 0.7, 0.9], 6, 4).ball('#7f9a48', [-0.2, 1.15, 0], [1, 0.4, 0.8], 7, 3);
    const sunflower = new Batch().cyl('#5f9a3c', [0, 1, 0], 0.07, 2.1, { sides: 4, open: true }).add(saucer(9), '#ffcb2e', [0, 2.1, 0.06], [1.25, 0, 0], 0.55).add(saucer(7), '#6b4020', [0, 2.12, 0.1], [1.25, 0, 0], 0.27).add(unitBall(5, 3), '#6faa44', [0.3, 1.1, 0], [0, 0, 0.4], [0.35, 0.05, 0.18]);
    const cone = new Batch().box('#ff7a1f', [0, 0.06, 0], [0.8, 0.12, 0.8]).cyl('#ff7a1f', [0, 0.65, 0], 0.32, 1.15, { top: 0.2, sides: 10 }).cyl('#ffffff', [0, 0.7, 0], 0.255, 0.28, { top: 0.72, sides: 10 });
    const barrel = new Batch(); for (let i = 0; i < 5; i++) barrel.cyl(i % 2 ? '#ffffff' : '#ff7a1f', [0, 0.18 + i * 0.32, 0], 0.55 - i * 0.015, 0.32, { sides: 12 });
    return { giants, far, remote, young, fern, oak, poplar, cypress, bale, stump, rock, sunflower, cone, barrel };
  }

  /* Farm and town buildings beyond those of the coast, drawn facing +z with the ground at 0 */
  const gambrel = () => shape('gambrel', () => { const s = new T.Shape(); for (const [x, y] of [[-0.5, 0], [0.5, 0], [0.36, 0.55], [0, 0.85], [-0.36, 0.55]]) s.lineTo(x, y); const g = new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5); if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); return g; });
  const FARM = {
    barn(b, w = 15, d = 20, h = 7, c = RED) {
      b.box(c, [0, h / 2 - 1, 0], [w, h + 2, d]).add(gambrel(), '#6d6a72', [0, h - 0.1, 0], [0, 0, 0], [w * 1.12, w * 0.62, d * 1.06]).add(gambrel(), c, [0, h - 0.1, 0], [0, 0, 0], [w * 0.98, w * 0.54, d * 1.08]);
      for (const e of [-1, 1]) {
        const z = e * d * 0.5; b.box(CREAM, [0, 2.6, z], [6.6, 5.6, 0.3]).box(c, [0, 2.6, z + e * 0.1], [6, 5, 0.3]).box(CREAM, [0, 2.6, z + e * 0.2], [0.3, 5, 0.3]); for (const x of [-1.5, 1.5]) for (const r of [-1.04, 1.04]) b.box(CREAM, [x, 2.6, z + e * 0.2], [0.26, 5.6, 0.2], [0, 0, r * 0.53]);
        b.box(CREAM, [0, h + w * 0.2, z * 1.075], [2.8, 2.8, 0.3]).box('#3a2a2c', [0, h + w * 0.2, z * 1.075 + e * 0.1], [2.2, 2.2, 0.3]); for (const x of [-w / 2, w / 2]) b.box(CREAM, [x, h / 2 - 0.5, z], [0.5, h + 1, 0.5]);
      }
      for (let z = -d / 2 + 3; z < d / 2; z += 4) for (const e of [-1, 1]) b.box(CREAM, [e * w / 2, 3.4, z], [0.2, 1.8, 1.8]).box('#4a5a66', [e * (w / 2 + 0.06), 3.4, z], [0.2, 1.3, 1.3]);
      b.box(CREAM, [0, h + w * 0.54 + 0.6, 0], [2, 2, 2]).add(hip(), '#6d6a72', [0, h + w * 0.54 + 2.1, 0], [0, 0, 0], [3, 1.4, 3]).cyl('#c9a13a', [0, h + w * 0.54 + 3.7, 0], 0.07, 2.2, { sides: 4 }).box('#c9a13a', [0.1, h + w * 0.54 + 4.5, 0], [1.5, 0.5, 0.08]);
    },
    silo(b, r = 3, h = 14) { b.cyl('#d9d6cf', [0, h / 2 - 1, 0], r, h + 2, { sides: 14 }).ball('#b9b6b2', [0, h, 0], [r, r * 0.8, r], 14, 6); for (let y = 2; y < h; y += 2.4) b.cyl('#b3aea4', [0, y, 0], r + 0.07, 0.25, { sides: 14, open: true }); },
    farmhouse(b, lit) {
      b.box('#fffaf0', [0, 3, 0], [11, 8, 9]).add(prism(), '#6f8a86', [0, 6.9, 0], [0, 0, 0], [12.4, 5, 10.4]).add(prism(), '#fffaf0', [0, 7, 0.1], [0, 0, 0], [10.8, 4.2, 10.3]).box('#a5563f', [3.4, 10.5, -1], [1.2, 4, 1.2]);
      b.box('#d9c2a0', [0, 0.1, 6], [12, 0.7, 3.4]).box('#6f8a86', [0, 3.6, 6], [12.6, 0.3, 3.8]); for (let i = 0; i < 5; i++) b.box('#fffaf0', [-5.6 + i * 2.8, 1.9, 7.5], [0.24, 3.4, 0.24]);
      b.box(RED, [0, 1.6, 4.55], [1.5, 2.9, 0.2]); for (const x of [-3.4, 3.4]) for (const y of [1.8, 5.1]) { b.box('#6f8a86', [x, y, 4.5], [2.6, 2, 0.14]); lit.add(plane(), LAMP, [x, y, 4.62], [0, 0, 0], [1.4, 1.7, 1]); }
    },
    tower(b) { for (const x of [-1, 1]) for (const z of [-1, 1]) b.cyl(WOOD, [x * 2, 4.5, z * 2], 0.22, 11, { sides: 5, r: [z * -0.09, 0, x * 0.09] }); b.box(WOOD, [0, 9.8, 0], [5, 0.4, 5]).cyl('#b07a4c', [0, 12.2, 0], 2.4, 4.6, { sides: 14 }).cyl('#6d6a72', [0, 15.4, 0], 2.8, 2, { top: 0.05, sides: 14 }); for (const y of [10.8, 13.4]) b.cyl('#5b4a40', [0, y, 0], 2.46, 0.2, { sides: 14, open: true }); },
    tractor(b, c = '#3f8a4a') { b.box(c, [0, 1.5, 1], [1.3, 1.1, 2.8]).box(c, [0, 1.4, -0.9], [2, 0.7, 1.8]).box('#8fd3e8', [0, 2.7, -0.8], [1.7, 1.5, 1.6]).box(c, [0, 3.55, -0.8], [2, 0.25, 2]).cyl('#4a4650', [0.4, 2.6, 1.7], 0.1, 1.4, { sides: 6 }); for (const e of [-1, 1]) b.cyl('#2a2830', [e * 1.25, 1.15, -0.9], 1.15, 0.55, { sides: 14, r: [0, 0, Math.PI / 2] }).cyl('#ffcf3a', [e * 1.3, 1.15, -0.9], 0.6, 0.6, { sides: 10, r: [0, 0, Math.PI / 2] }).cyl('#2a2830', [e * 0.85, 0.65, 1.9], 0.65, 0.4, { sides: 12, r: [0, 0, Math.PI / 2] }).cyl('#ffcf3a', [e * 0.9, 0.65, 1.9], 0.32, 0.44, { sides: 8, r: [0, 0, Math.PI / 2] }); },
  };
  const TOWN = {
    brick(b, lit, w, d, h) {                                       // brick, arched windows, a heavy cornice
      const c = pick(['#b5604a', '#c27a58', '#a4584e', '#cf9468']);
      b.box(c, [0, h / 2 - 1, 0], [w, h + 2, d]).box(CREAM, [0, h + 0.1, 0.15], [w + 0.8, 0.9, d + 0.8]).box(c, [0, h + 1, 0], [w, 1.2, d]).box(CREAM, [0, h + 1.7, 0], [w + 0.3, 0.3, d + 0.3]).box(CREAM, [0, 3.9, d / 2 + 0.1], [w + 0.2, 0.35, 0.4]);
      const n = Math.max(2, Math.floor(w / 3)); for (let i = 0; i < n; i++) { const x = (i + 0.5) * w / n - w / 2; lit.add(arch(), LAMP, [x, 0.1, d / 2 + 0.05], [0, 0, 0], [2, 3, 1]); if (h > 7) { b.add(arch(), CREAM, [x, 4.8, d / 2 + 0.03], [0, 0, 0], [2, 2.5, 1]); lit.add(arch(), LAMP, [x, 5, d / 2 + 0.06], [0, 0, 0], [1.4, 1.9, 1]); } }
      return [3.95 + 0.9, Math.min(w * 0.8, 7.6)];
    },
    front(b, lit, w, d, h) {                                       // a wooden false front with a porch, as in a western
      const c = pick(['#e0b060', '#7fa9a0', '#d98a6a', '#c9cfa0', '#e9d3a8']), t = pick(['#8a4a34', '#4f6b5a', '#5a4a6a']); h = Math.min(h, 8.5);
      b.box(c, [0, h / 2 - 1.5, -0.4], [w, h + 1, d - 0.8]).box(c, [0, h / 2 - 0.4, d / 2 - 0.2], [w, h + 1.4, 0.5]).box(c, [0, h + 0.9, d / 2 - 0.2], [w * 0.55, 1.6, 0.5]).box(t, [0, h + 1.8, d / 2 - 0.2], [w * 0.62, 0.35, 0.8]); for (const e of [-1, 1]) b.box(t, [e * w * 0.39, h + 0.4, d / 2 - 0.2], [w * 0.24, 0.35, 0.8]);
      b.box(t, [0, 3.2, d / 2 + 1.2], [w + 0.2, 0.22, 2.7], [0.1, 0, 0]).box('#b98a5c', [0, 0.05, d / 2 + 1.2], [w, 0.4, 2.6]); for (const e of [-1, 0, 1]) b.box(t, [e * w * 0.47, 1.6, d / 2 + 2.3], [0.22, 3.1, 0.22]);
      b.box(t, [0, 1.3, d / 2 + 0.08], [1.7, 2.7, 0.15]); for (const e of [-1, 1]) { lit.add(plane(), LAMP, [e * w * 0.3, 1.6, d / 2 + 0.08], [0, 0, 0], [w * 0.24, 1.8, 1]); b.box(t, [e * w * 0.3, 6.6 > h ? h - 0.8 : 6.7, d / 2 + 0.02], [1.9, 0.2, 0.3]); }
      return [4.9, Math.min(w * 0.85, 8)];
    },
  };

  /* A mesh cut into pieces no longer than `size` metres that share its vertices, so that only those in the picture, or in the shadow's reach, are worked on */
  function pieces(mesh, size) {
    const { geometry: g } = mesh, P = g.attributes.position.array, all = g.index.array, out = [];
    const cut = (list, deep) => {                                  // list: where each triangle starts
      const box = new T.Box3(), v = new T.Vector3(); for (const t of list) for (let k = 0; k < 3; k++) box.expandByPoint(v.fromArray(P, all[t + k] * 3));
      const wide = box.max.x - box.min.x, long = box.max.z - box.min.z, axis = wide > long ? 0 : 2;
      if (deep && list.length > 600 && Math.max(wide, long) > size) {
        const mid = t => P[all[t] * 3 + axis] + P[all[t + 1] * 3 + axis] + P[all[t + 2] * 3 + axis], order = list.map(mid).sort((a, b) => a - b), half = order[order.length >> 1], a = list.filter(t => mid(t) < half), b = list.filter(t => mid(t) >= half);
        if (a.length && b.length) { cut(a, deep - 1); cut(b, deep - 1); return; }
      }
      const part = new T.BufferGeometry(); for (const name in g.attributes) part.setAttribute(name, g.attributes[name]); part.setIndex(list.flatMap(t => [all[t], all[t + 1], all[t + 2]])); part.boundingBox = box; part.boundingSphere = box.getBoundingSphere(new T.Sphere());
      const m = new T.Mesh(part, mesh.material); m.castShadow = mesh.castShadow; out.push(m);
    };
    cut(Array.from({ length: all.length / 3 }, (_, i) => i * 3), 1); return out;
  }

  /* ---------- everything along and around the road ---------- */
  function addScenery(group, land, renderer) {
    const batches = () => Array.from({ length: SECTORS }, () => new Batch()), near = batches(), far = batches(), bright = batches(), plain = batches(), small = batches(), panels = new Panels(), print = atlas(renderer), trees = makeTrees(), plants = makePlants();
    const sectorOf = s => Math.min(SECTORS - 1, Math.floor(Track.mod(s, L) / L * SECTORS)), sector = s => near[sectorOf(s)], shine = s => bright[sectorOf(s)], detail = s => small[sectorOf(s)];
    // what is built on already, in squares of 24 m so that asking is quick
    const taken = new Map(), claim = (x, z, r) => { for (let i = Math.floor((x - r) / 24); i <= Math.floor((x + r) / 24); i++) for (let j = Math.floor((z - r) / 24); j <= Math.floor((z + r) / 24); j++) { const k = i * 1000 + j; (taken.get(k) || taken.set(k, []).get(k)).push(x, z, r); } };
    const free = (x, z, r) => { for (let i = Math.floor((x - r) / 24); i <= Math.floor((x + r) / 24); i++) for (let j = Math.floor((z - r) / 24); j <= Math.floor((z + r) / 24); j++) { const l = taken.get(i * 1000 + j); if (l) for (let k = 0; k < l.length; k += 3) if ((l[k] - x) ** 2 + (l[k + 1] - z) ** 2 < (l[k + 2] + r) ** 2) return false; } return true; };
    const atRoad = (s, build, turn = 0, list = near) => { const p = Track.at(s), b = new Batch(), l = new Batch(); build(b, l, p.half); list[sectorOf(s)].stamp(b, p.x, p.y, p.z, p.h + turn); shine(s).stamp(l, p.x, p.y, p.z, p.h + turn); return p; };
    const spot = (s, e, out) => Track.point(s, e * (Track.at(s).half + out)), facing = (p, e) => p.h - e * Math.PI / 2;
    const put = (list, src, x, z, ry, scale = 1, tint = null, lift = 0) => list[sectorOf(nearest(x, z).s)].stamp(src, x, land.y(x, z) + lift, z, ry, scale, tint);
    /* A thing at a place on the map, with room kept round it */
    const build = (x, y, r, ry, make, level) => { const p = map(x, y), o = new Batch(), l = new Batch(), up = level ?? land.y(p.x, p.z), q = sectorOf(nearest(p.x, p.z).s); make(o, l); near[q].stamp(o, p.x, up, p.z, ry); bright[q].stamp(l, p.x, up, p.z, ry); claim(p.x, p.z, r); return { ...p, y: up }; };

    addEdges(s => plain[sectorOf(s)]); addBlocks(s => plain[sectorOf(s)]);
    for (const q of slips) { for (let i = 0; i < q.list.length; i += 4) claim(q.list[i].x, q.list[i].z, 7); }
    for (let u = 0; u < 120; u += 8) for (const d of [-9, 0, 9]) { const p = ahead(u, d); claim(p.x, p.z, 8); }
    for (const s of HERDS) for (const e of [-1, 1]) for (const out of [4, 10]) { const p = spot(s, e, out); claim(p.x, p.z, 6); }

    /* Start gate: a carved beam between two redwood trunks */
    atRoad(3, (b, lit, half) => {
      for (const e of [-1, 1]) { b.cyl('#96503a', [e * (half + 2), 7, 0], 1.45, 16, { top: 0.82, sides: 12 }).cyl('#a55a3c', [e * (half + 2), 0.6, 0], 2, 2.6, { top: 0.72, sides: 12 }).cyl('#dba873', [e * (half + 2), 15.05, 0], 1.2, 0.12, { sides: 12 }).ball('#74b54e', [e * (half + 2), 0.3, -1.6], [1.6, 0.9, 0.9], 8, 4); for (let i = 0; i < 5; i++) lit.ball(LAMP, [e * (half - 1.5 - i * 2.2), 9.6 - 0.25 * Math.sin(i * 1.2), -0.9], 0.3, 7, 5); }
      b.box('#7d4a2c', [0, 12.2, 0], [half * 2 + 3, 4, 1]).cyl('#96503a', [0, 14.6, 0], 0.55, half * 2 + 7, { sides: 9, r: [0, 0, Math.PI / 2] }).cyl('#96503a', [0, 9.95, 0], 0.4, half * 2 + 5, { sides: 9, r: [0, 0, Math.PI / 2] });
    });
    { const w = Track.at(3).half * 2 + 1, p = Track.point(2.4, 0), q = Track.point(3.6, 0); panels.add(p.x, p.y + 12.2, p.z, p.h, w, w / 8, 'start'); panels.add(q.x, q.y + 12.2, q.z, q.h + Math.PI, w, w / 8, 'start'); }
    for (const e of [-1, 1]) { const p = spot(3, e, 2); claim(p.x, p.z, 3); }

    /* ----- the plaza: town hall, fountain, bandstand, market ----- */
    const PY = Track.at(280).y + 0.12, plaza = town.blocks[town.plaza], onPlaza = (s, d, r, turn, make) => { const p = Track.point(s, d); return build(-p.x, p.z, r, p.h + turn, make, PY); };
    onPlaza(298, 0, 15, Math.PI, (b, l) => {                             // town hall of pale stone, with a clock on every side
      b.box('#e6d2ac', [0, 4, 0], [24, 10, 15]).box('#d6bd92', [0, 0, 0], [26, 1.6, 17]).box(CREAM, [0, 9.2, 0], [25.2, 0.7, 16.2]).add(hip(), '#c4694a', [0, 10.7, 0], [0, 0, 0], [25, 2.6, 16]).box('#e6d2ac', [0, 13, 0], [7, 7, 7]).box(CREAM, [0, 16.6, 0], [8, 0.6, 8]).add(hip(), '#c4694a', [0, 18.4, 0], [0, 0, 0], [8, 3.4, 8]).cyl(CREAM, [0, 22, 0], 0.12, 5, { sides: 5 }).box('#4f8f4a', [1.2, 23.6, 0], [2.4, 1.4, 0.1]);
      for (const f of [0, Math.PI]) for (const x of [-9, -5, 5, 9]) { const c = Math.cos(f), z = 7.55 * c; b.add(arch(), CREAM, [x, 1, z], [0, f, 0], [2.8, 4.6, 1]); l.add(arch(), LAMP, [x, 1.3, z + 0.04 * c], [0, f, 0], [2.1, 3.9, 1]).add(arch(), LAMP, [x, 6.4, z + 0.04 * c], [0, f, 0], [1.5, 2, 1]); }
      for (const f of [0, Math.PI]) { const c = Math.cos(f); b.box(CREAM, [0, 5.4, 8.6 * c], [7, 0.7, 3]).add(prism(), CREAM, [0, 5.7, 8.6 * c], [0, 0, 0], [7.4, 2.2, 3]); for (const x of [-3, -1, 1, 3]) b.cyl(CREAM, [x, 3, 9.6 * c], 0.3, 4.6, { sides: 8 }); b.add(arch(), '#7a4a30', [0, 0.8, 7.6 * c], [0, f, 0], [2.6, 3.8, 1]); }
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, sx = Math.sin(a), cz = Math.cos(a); l.add(shape('dial', () => new T.CircleGeometry(1, 24)), '#fffbe8', [sx * 3.56, 13.6, cz * 3.56], [0, a, 0], 2.1); b.box('#2a2430', [sx * 3.66, 14.2, cz * 3.66], [0.26, 1.6, 0.08], [0, a, 0]).box('#2a2430', [sx * 3.66 + cz * 0.5, 13.6, cz * 3.66 - sx * 0.5], [1.2, 0.26, 0.08], [0, a, 0]); }
    });
    onPlaza(267, 0, 9, 0, (b, l) => {                             // fountain with ducks
      b.cyl('#d6bd92', [0, 0.4, 0], 7.5, 1.4, { sides: 22 }).cyl('#e6d2ac', [0, 1.1, 0], 7.7, 0.25, { sides: 22 }).cyl('#d6bd92', [0, 2, 0], 0.8, 3, { sides: 10 }).cyl('#e6d2ac', [0, 3.4, 0], 1.3, 0.7, { top: 2, sides: 14 }).cyl('#d6bd92', [0, 4.6, 0], 0.4, 2, { sides: 8 }).ball('#ffcf3a', [0, 5.9, 0], 0.55, 8, 6);
      l.cyl('#a8dcec', [0, 1.16, 0], 6.8, 0.2, { sides: 22 }).cyl('#c8ecf4', [0, 3.76, 0], 2.4, 0.1, { sides: 14 }); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; l.cyl('#d8f2f8', [Math.cos(a) * 2.6, 2.5, Math.sin(a) * 2.6], 0.14, 2.6, { sides: 4, open: true }); }
      for (const [x, z, a] of [[3.8, 2, 1], [-4, 1.4, 2.4], [-1.6, -4.4, 0.3]]) b.stamp(new Batch().ball('#fffaf0', [0, 0.25, 0], [0.42, 0.34, 0.65], 8, 5).ball('#fffaf0', [0, 0.8, 0.45], 0.27, 7, 5).box('#ff9a2e', [0, 0.76, 0.76], [0.22, 0.1, 0.26]), x, 1.25, z, a);
    });
    onPlaza(318, 0, 6, 0, b => { b.cyl('#d9c2a0', [0, 0.4, 0], 5, 1.2, { sides: 8 }); for (let i = 0; i < 8; i++) { const a = (i + 0.5) * TAU / 8; b.cyl('#fffaf0', [Math.cos(a) * 4.4, 2.8, Math.sin(a) * 4.4], 0.16, 4, { sides: 6 }).box('#fffaf0', [Math.cos(a + TAU / 16) * 4.1, 1.6, Math.sin(a + TAU / 16) * 4.1], [3, 0.16, 0.12], [0, -a - TAU / 16 + Math.PI / 2, 0]); } b.cyl('#5f8f86', [0, 5.9, 0], 5.6, 2.4, { top: 0.15, sides: 8 }).ball('#ffcf3a', [0, 7.4, 0], 0.5, 8, 5); });
    const FRUIT = ['#ff5f4e', '#ffb52e', '#8ac24a', '#a04f9a', '#ffd94a'];
    for (const [s, d] of [[266, 14.5], [274, 14.5], [282, 15.5], [266, -14.5], [274, -14.5], [282, -15.5], [312, 14.5], [312, -14.5]]) onPlaza(s, d, 3.2, Math.sign(d) * Math.PI / 2, b => {
      const c = pick(['#e0563f', '#3f8f86', '#d9912b', '#4f7fb0']); for (let i = 0; i < 6; i++) b.box(i % 2 ? '#fffaf0' : c, [-2.1 + i * 0.84, 3, 0], [0.84, 0.16, 3.4], [0.22, 0, 0]); for (const e of [-1, 1]) for (const z of [-1.4, 1.4]) b.cyl('#fffaf0', [e * 2.4, 1.4, z], 0.08, 3.2, { sides: 5 });
      b.box(WOOD, [0, 0.7, 0.6], [4.4, 1.1, 1.3]); for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) b.ball(FRUIT[i], [-1.7 + i * 0.85, 1.42, 0.2 + k * 0.4], 0.28, 6, 4);
    });

    /* Streets: shoulder to shoulder round the plaza, looser towards the edge of town */
    let shopNo = 0;
    const building = (x, y, z, ry, w, d, h, kind, s) => {
      const o = new Batch(), lit = new Batch(), hang = (TOWN[kind] || BUILD[kind])(o, lit, w, d, h); near[sectorOf(s)].stamp(o, x, y, z, ry); shine(s).stamp(lit, x, y, z, ry);
      if (hang) panels.add(x + Math.sin(ry) * (d / 2 + 0.45), y + hang[0], z + Math.cos(ry) * (d / 2 + 0.45), ry + Math.PI, hang[1], hang[1] / 4, 'shop' + shopNo++ % 16);
    };
    // the garages that the town's traffic comes out of and goes into
    slips.filter(q => q.town).forEach(({ door: p }) => {
      const o = new Batch(), lit = new Batch(), ry = p.h + Math.PI;
      o.box('#c98f62', [0, 4.6, -9], [17, 12, 18]).box(CREAM, [0, 10.7, -9], [18, 0.8, 19]).box('#e6d2ac', [0, 6.8, 0.25], [17, 1, 0.8]); for (const e of [-1, 1]) o.box('#e6d2ac', [e * 5.6, 3, 0.25], [1.2, 7, 0.8]); for (let i = -3; i <= 3; i++) lit.add(plane(), LAMP, [i * 2.2, 8.9, 0.04], [0, 0, 0], [1.3, 1.4, 1]);
      const s = Track.project(p.x, p.z, Track.at(78).i).s; near[sectorOf(s)].stamp(o, p.x, p.y, p.z, ry); shine(s).stamp(lit, p.x, p.y, p.z, ry); plain[sectorOf(s)].stamp(new Batch().box('#15131a', [0, 3, 0.12], [10, 6.4, 0.1]), p.x, p.y, p.z, ry);
      panels.add(p.x + Math.sin(ry) * 0.75, p.y + 7.9, p.z + Math.cos(ry) * 0.75, ry + Math.PI, 8.4, 1.6 * 2.17 * 0.6, 'parking'); for (const u of [3, 9, 15]) claim(p.x - Math.sin(ry) * u, p.z - Math.cos(ry) * u, 9.5);
    });
    const KINDS = ['shop', 'brick', 'front', 'brick', 'shop', 'front', 'casa', 'house'];
    for (const [a, b, sides, kinds] of [[8, 582, [-1, 1], KINDS], [3170, L - 8, [-1, 1], ['house', 'casa', 'house', 'front', 'shop']]]) for (const e of sides) for (let s = a; s < b;) {
      const w = rnd(9.5, 14), d = rnd(8.5, 11), here = s + w / 2, p = spot(here, e, 6.6 + d / 2), q = nearest(p.x, p.z), k = Track.at(here).k * e;
      s += w * (1 + Math.max(0, k) * 17) + rnd(0.3, 1.1);
      if (q.dist < q.half + 5.4 + d / 2 || !free(p.x, p.z, w * 0.5)) continue;
      claim(p.x, p.z, w * 0.52); building(p.x, p.y + 0.1, p.z, facing(p, e), w, d, rnd(7.5, 12), pick(kinds), here);
    }
    // the blocks: two rows back to back, or a single one where the block is narrow; trees and pots in the points
    const spare = [];                                              // corners and pavements where people can stand
    town.blocks.forEach((block, n) => {
      const [from, to, lo, hi] = block, wide = hi - lo, thin = wide < 12; for (const e of [-1, 1]) for (let s = from + wide / 2; s < to - wide / 2; s += 5) spare.push([s, e > 0 ? hi - 1.2 : lo + 1.2]);
      if (n === town.plaza) return;
      const a = from + wide * 0.47, b = to - wide * 0.47, many = Math.round((b - a) / 11.6), w = (b - a) / many;
      for (const e of thin ? [n === town.alley[0] ? -1 : 1] : [-1, 1]) for (let i = 0; i < many; i++) {
        const s = a + (i + 0.5) * w, d = thin ? wide - 3 : wide / 2 - 2.6, c = (lo + hi) / 2 + (thin ? 0 : e * d / 2), p = Track.point(s, c); if (!free(p.x, p.z, 3)) continue;
        claim(p.x, p.z, d * 0.45); building(p.x, p.y + 0.1, p.z, p.h + e * Math.PI / 2, w - 0.25, d, rnd(7.5, thin ? 9.5 : 12.5), pick(thin ? ['brick', 'casa', 'shop', 'brick'] : KINDS), s);
      }
      for (const [s, way] of [[from, 1], [to, -1]]) {
        const m = (lo + hi) / 2, p = Track.point(s + way * wide * (thin ? 0.42 : 0.24), m); if (free(p.x, p.z, 1.2)) { claim(p.x, p.z, 1.6); sector(s).stamp(trees.cypress, p.x, p.y, p.z, s, thin ? 0.7 : 0.95); }
      }
    });
    // at the point of every block an arrow either way, and over the start of each street its name
    for (const [n, [from, , lo, hi]] of town.blocks.entries()) { if (n === town.alley[1]) continue; const p = Track.point(from + 2.2, (lo + hi) / 2), o = new Batch(); for (const x of [-1.5, 1.5]) o.cyl(WOOD, [x, 1.1, 0.2], 0.12, 2.6, { sides: 6 }); o.box(WOOD, [0, 2.2, 0.12], [4.6, 2.4, 0.16]); sector(from).stamp(o, p.x, p.y, p.z, p.h); panels.add(p.x, p.y + 2.2, p.z, p.h, 4.4, 2.2, 'either'); }
    const across = (s, d, half, make, list = near) => { const p = Track.point(s, d), o = new Batch(), l = new Batch(); make(o, l, half + 0.9); list[sectorOf(s)].stamp(o, p.x, p.y, p.z, p.h); shine(s).stamp(l, p.x, p.y, p.z, p.h); return p; };
    for (const [k, d, half] of [[0, SIDE, 8.5], [1, 0, 13], [2, -SIDE, 8.5]]) {
      const p = across(83, d, half, (b, l, x) => { for (const e of [-1, 1]) b.cyl('#4f6b5a', [e * x, 3.6, 0], 0.2, 7.4, { sides: 7 }).ball('#ffcf3a', [e * x, 7.5, 0], 0.4, 7, 5); b.box('#4f6b5a', [0, 7, 0], [x * 2, 0.22, 0.22]).box('#4f6b5a', [0, 5.6, 0.12], [7.4, 3.8, 0.2]); });
      panels.add(p.x, p.y + 5.6, p.z, p.h, 7, 3.5, 'street' + k);
    }
    for (let gx = 0; gx < 42; gx++) for (let gy = 0; gy < 13; gy++) {
      const p = map(-165 + gx * 17 + rnd(-3, 3), -450 + gy * 17 + rnd(-3, 3)), q = nearest(p.x, p.z), back = q.dist - q.half;
      if (back < 27 || back > 75 || townness(p.x, p.z) < 0.7 || rnd() < 0.25 || !free(p.x, p.z, 7.5)) continue;
      claim(p.x, p.z, 7); const o = new Batch(), lit = new Batch(), ry = facing(Track.at(q.s), Math.sign(q.d)); BUILD[pick(['house', 'casa', 'house'])](o, lit, rnd(9, 12), rnd(8, 11), rnd(6.5, 10));
      far[sectorOf(q.s)].stamp(o, p.x, land.y(p.x, p.z) + 0.3, p.z, ry); shine(q.s).stamp(lit, p.x, land.y(p.x, p.z) + 0.3, p.z, ry);
    }
    // Butter Alley: an arch to go in by, lights overhead, pots along the walls
    for (let s = ALLEY.from + 16; s < ALLEY.to - 8; s += 14) across(s, ALLEY.d, ALLEY.wide, (o, l, x) => { for (const e of [-1, 1]) o.cyl('#4f6b5a', [e * x, 3.2, 0], 0.1, 6.6, { sides: 5 }); for (let i = 0; i < 7; i++) { const u = (i + 0.5) / 7 * 2 - 1; l.ball(['#ffe9a8', '#ffb86b', '#ff9ab0'][i % 3], [u * x, 6.4 - 0.8 * (1 - u * u), 0], 0.26, 6, 4); } o.box('#5a4a50', [0, 5.95, 0], [x * 2, 0.05, 0.05]); }, small);
    for (let s = ALLEY.from + 9; s < ALLEY.to - 6; s += 7) for (const e of [-1, 1]) { const p = Track.point(s + e * 2, ALLEY.d + e * (ALLEY.wide + 0.85)); detail(s).cyl('#c26a50', [p.x, p.y + 0.5, p.z], 0.42, 0.8, { top: 1.2, sides: 7 }).ball('#5f9a3a', [p.x, p.y + 1.2, p.z], [0.7, 0.6, 0.7], 7, 4).ball(pick(['#ff6f9a', '#ffcf3a', '#ff8a4a']), [p.x, p.y + 1.65, p.z], 0.28, 5, 3); }
    {
      const p = across(ALLEY.from + 5.5, ALLEY.d, ALLEY.wide, (o, l, x) => {
        for (const e of [-1, 1]) o.box('#a4584e', [e * x, 3, 0], [1.2, 6.4, 1.2]).box(CREAM, [e * x, 6.3, 0], [1.6, 0.4, 1.6]); o.box('#a4584e', [0, 7.6, 0], [x * 2 + 1.2, 2.8, 0.9]).box(CREAM, [0, 9.1, 0], [x * 2 + 1.8, 0.35, 1.3]);
        for (let i = 0; i < 9; i++) l.ball('#ffd23a', [(i - 4) * 1.2, 9.5, 0], 0.26, 6, 4);
      });
      panels.add(p.x - Math.sin(p.h) * 0.5, p.y + 7.6, p.z - Math.cos(p.h) * 0.5, p.h, 4.6, 2.6, 'alley');
    }
    // bunting across the streets, lamps with flower baskets, wine barrels, people
    for (const [s, d, half] of [[100, 0, 13], [128, 0, 13], [180, 0, 13], [212, 0, 13], [372, 0, 13], [400, 0, 13], [462, 0, 13], [488, 0, 13], [120, SIDE, 8.5], [200, SIDE, 8.5], [120, -SIDE, 8.5], [200, -SIDE, 8.5], [380, -SIDE, 8.5], [470, -SIDE, 8.5], [390, 43.5, 6.5], [470, 43.5, 6.5], [3259, 0, 12.5], [3284, 0, 13]]) across(s, d, half, (b, l, x) => {
      const tall = 8.2; for (const e of [-1, 1]) b.cyl('#4f6b5a', [e * x, tall / 2, 0], 0.14, tall, { sides: 6 }).ball('#ffcf3a', [e * x, tall + 0.1, 0], 0.3, 6, 4);
      const n = 18; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * 2 - 1, y = tall - 1.6 * (1 - u * u); b.box('#5a4a50', [u * x, y + 0.02, 0], [2 * x / n + 0.05, 0.06, 0.06], [0, 0, Math.atan2(3.2 * u, x)]).add(shape('flag', () => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0, -1, 0, -0.5, 0, 0, 0.5, 0, 0, 0, -1, 0], 3)); g.setAttribute('normal', new T.Float32BufferAttribute([0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setIndex([0, 1, 2, 4, 3, 5]); return g; }), ['#ff5f4e', '#ffcf3a', '#4f9fb8', '#fffaf0', '#7ab548'][i % 5], [u * x, y, 0], [0, 0, 0], [0.9, 1.1, 1]); }
    }, small);
    const lamp = new Batch().cyl('#3f5a50', [0, 2.6, 0], 0.13, 5.4, { sides: 6 }).cyl('#3f5a50', [0, 0.3, 0], 0.32, 0.8, { sides: 8 }).ball('#fff3c8', [0, 5.5, 0], [0.42, 0.5, 0.42], 8, 6).cyl('#3f5a50', [0, 5.95, 0], 0.62, 0.35, { top: 0.3, sides: 8 }); for (const e of [-1, 1]) lamp.ball('#74b54e', [e * 0.75, 3.7, 0], [0.5, 0.36, 0.5], 7, 4).ball('#ff6f9a', [e * 0.85, 3.95, 0.2], 0.22, 5, 3).ball('#ffcf3a', [e * 0.6, 3.95, -0.2], 0.2, 5, 3).ball('#ff6f9a', [e * 0.7, 3.8, -0.38], 0.2, 5, 3);
    const cask = new Batch().cyl('#a86a3c', [0, 0.65, 0], 0.55, 1.3, { sides: 10 }); for (const y of [0.2, 1.1]) cask.cyl('#5b4a40', [0, y, 0], 0.58, 0.14, { sides: 10, open: true }); cask.ball('#74b54e', [0, 1.4, 0], [0.6, 0.35, 0.6], 7, 4).ball('#ff8a4a', [0.2, 1.65, 0.1], 0.2, 5, 3).ball('#ff8a4a', [-0.25, 1.6, -0.1], 0.2, 5, 3);
    for (let s = 14; s < L; s += 14) { if (kindAt(s) !== 'street') continue; const e = Math.round(s / 14) % 2 ? 1 : -1; for (const [src, side, at] of [[lamp, e, s], [cask, -e, s + 5]]) { const p = spot(at, side, 1.7); if (mouthAt(at, side) || mouthAt(at + 5, side) || mouthAt(at - 5, side) || !free(p.x, p.z, 0.5)) continue; detail(at).stamp(src, p.x, p.y + 0.1, p.z, 0); claim(p.x, p.z, 0.8); } }
    const person = (x, y, z, s, hat) => { const b = detail(s), c = pick(['#e0563f', '#ffcf3a', '#4f9fb8', '#7d6bd6', '#ff9a3c', '#fff6e4', '#4fb06a', '#3f5f9a']); b.cyl(c, [x, y + 0.7, z], 0.42, 1.3, { top: 0.62, sides: 6, open: true }).ball(pick(['#f2c3a0', '#c98a5b', '#8a5a3c', '#ffd9b8']), [x, y + 1.7, z], 0.42, 6, 4); if (hat) b.cyl(hat, [x, y + 2, z], 0.7, 0.1, { sides: 9 }).cyl(hat, [x, y + 2.2, z], 0.36, 0.4, { top: 0.8, sides: 8 }); };
    for (let i = 0; i < 190; i++) { const s = pick([rnd(-70, 60), rnd(95, 560), rnd(95, 560)]), e = pick([1, -1]), p = spot(s, e, rnd(1.8, 4.6)); if (!mouthAt(s, e) && free(p.x, p.z, 0.4)) person(p.x, p.y + 0.12, p.z, s, i % 4 ? null : pick(['#e9d3a0', '#a5703f'])); }
    for (let i = 0; i < 150; i++) { const [s, d] = i < 90 ? pick(spare) : [rnd(plaza[0] + 14, plaza[1] - 14), rnd(-17, 17)], p = Track.point(s + rnd(-2, 2), d + rnd(-0.5, 0.5)); if (free(p.x, p.z, 0.5)) person(p.x, p.y + 0.12, p.z, s, i % 3 ? null : '#e9d3a0'); }
    spare.forEach(([s, d], i) => { if (i % 3 !== 1 || inside([ALLEY.from, ALLEY.to], s) && Math.abs(d - ALLEY.d) < 7) return; const p = Track.point(s, d); if (free(p.x, p.z, 0.5)) detail(s).stamp(i % 2 ? lamp : cask, p.x, p.y + 0.1, p.z, 0); });

    /* ----- the highway: signs, a fallen giant across the road, roadworks ----- */
    const board = (s, e, name, w = 5.8, tall = 2.9, up = 4, out = 3.6, turn = 0.25, post = WOOD) => { const p = spot(s, e, out), o = new Batch(), foot = land.y(p.x, p.z) - p.y; for (const x of [-w * 0.38, w * 0.38]) o.cyl(post, [x, (up + foot) / 2 - 0.4, 0.2], 0.2, up - foot + 1, { sides: 7 }); o.box(post, [0, up, 0.14], [w + 0.4, tall + 0.4, 0.2]); sector(s).stamp(o, p.x, p.y, p.z, p.h - e * turn); panels.add(p.x, p.y + up, p.z, p.h - e * turn, w, tall, name); claim(p.x, p.z, w * 0.55); const q = spot(s - 9, e, out); claim(q.x, q.z, 3); };
    const diamond = (s, e, name, size = 2.7) => { const p = spot(s, e, 2.2), o = new Batch().cyl('#8a8a90', [0, 1.5, 0.15], 0.1, 5, { sides: 6 }).box('#5a5a60', [0, 3.5, 0.08], [size + 0.15, size + 0.15, 0.1], [0, 0, Math.PI / 4]); sector(s).stamp(o, p.x, p.y, p.z, p.h - e * 0.2); panels.add(p.x, p.y + 3.5, p.z, p.h - e * 0.2, size, size, name, Math.PI / 4); claim(p.x, p.z, 2); const q = spot(s - 7, e, 2.2); claim(q.x, q.z, 2.5); };
    atRoad(620, (b, l, half) => { for (const e of [-1, 1]) b.cyl('#96503a', [e * (half + 2), 5, 0], 0.5, 15, { sides: 8 }); for (const y of [10, 12.2]) b.cyl('#a55a3c', [0, y, 0.3], 0.28, half * 2 + 6, { sides: 7, r: [0, 0, Math.PI / 2] }); for (const x of [-6, 6]) b.box(CREAM, [x, 11.2, -0.1], [10.4, 5.3, 0.3]); });
    for (const [d, n] of [[6, 1], [-6, 0]]) { const p = Track.point(619.7, d); panels.add(p.x, p.y + 11.2, p.z, p.h, 10, 5, 'road' + n); }
    diamond(1420, -1, 'work'); diamond(1500, -1, 'slow'); diamond(1640, -1, 'dirt'); diamond(1420, 1, 'work');
    {
      const s = 1138, p = Track.at(s), y = p.y + 11.2, o = new Batch(), long = 74;
      o.cyl('#96503a', [0, 0, 0], 3.4, long, { top: 0.72, sides: 14, r: [0, 0, Math.PI / 2 - 0.05] }); for (let i = 0; i < 9; i++) { const a = i * TAU / 9; o.cyl(i % 2 ? '#7d4030' : '#ab6248', [0, Math.sin(a) * 2.75, Math.cos(a) * 2.75], 0.5, long * 0.98, { top: 0.8, sides: 4, r: [0, 0, Math.PI / 2 - 0.05] }); }
      for (let i = 0; i < 17; i++) { const x = -30 + i * 3.8; o.ball(i % 3 ? '#7f9a48' : '#6f8b3c', [x, 2.9 - x * 0.05 * 0.3, rnd(-1, 1)], [rnd(2, 3.4), 0.55, 1.7], 7, 4); if (i % 2) o.stamp(trees.fern, x + 1, 3.1, rnd(-1, 1), i, rnd(1, 1.6)); }
      o.cyl('#7d4030', [-long / 2 - 0.5, 1, 0], 5.6, 1.6, { sides: 11, r: [0, 0, Math.PI / 2] }); for (let i = 0; i < 11; i++) { const a = i * TAU / 11; o.cyl('#8a4a34', [-long / 2 - 1, 1 + Math.sin(a) * 6, Math.cos(a) * 6], 0.6, 6, { top: 0.15, sides: 5, r: [Math.PI / 2 - a, 0, 0] }); }
      sector(s).stamp(o, p.x, y, p.z, p.h + 0.22);
      for (const e of [-1, 1]) { const q = Track.point(s - e * 5, e * (p.half + 9)), r = new Batch(); for (let i = 0; i < 4; i++) r.ball(['#9a9284', '#878076', '#8f8a7c', '#7f9a48'][i], [rnd(-2, 2), i * 2.6, rnd(-2, 2)], [7.5 - i * 1.1, 3.6, 6.5 - i], 9, 5); sector(s).stamp(r, q.x, land.y(q.x, q.z) - 1, q.z, 0, 1); claim(q.x, q.z, 8); const m = Track.point(s - e * 6, e * 30); claim(m.x, m.z, 7); }
    }
    // side roads in the hillside, with their stone mouths
    slips.filter(q => !q.town).forEach(({ door: p, list, s: from }) => {
      const o = new Batch(), ry = p.h + Math.PI, q = sectorOf(from);
      for (const e of [-1, 1]) for (let i = 0; i < 4; i++) o.box(['#a39a88', '#8f8778', '#b3aa96'][(i + (e > 0 ? 1 : 0)) % 3], [e * (7.6 + (i % 2) * 0.5), i * 2.3, -1], [6, 2.3, 5]); for (let i = -4; i <= 4; i++) o.box(i % 2 ? '#b3aa96' : '#9a917f', [i * 1.25, 7.6 - Math.abs(i) * 0.22, 0.6], [1.3, 2.1, 1.8], [0, 0, i * -0.08]);
      o.box('#8f8778', [0, 9.4, -1.5], [22, 1.6, 6]).ball('#6f8b3c', [0, 6, -14], [19, 9, 14], 14, 7).ball('#7f9a48', [-9, 8, -7], [8, 4.5, 6], 9, 5).ball('#66823a', [9, 7.6, -8], [9, 5, 7], 9, 5); for (const x of [-7, 0, 7]) o.stamp(trees.young, x, 11, -9 - Math.abs(x) * 0.4, x, 1.1); for (let i = 0; i < 9; i++) o.stamp(trees.fern, -11 + i * 2.8, 10.1, -1 + rnd(-1, 1), i, 1.3);
      near[q].stamp(o, p.x, p.y, p.z, ry); plain[q].stamp(new Batch().box('#121015', [0, 3.2, 0.1], [10.6, 7, 0.1]), p.x, p.y, p.z, ry); claim(p.x - Math.sin(ry) * 12, p.z - Math.cos(ry) * 12, 15);
      const m = list[Math.floor(list.length * 0.5)]; for (const f of [0.42, 0.55, 0.68]) for (const e of [-1, 1]) { const i = Math.floor(list.length * f), a = list[i], b = list[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z); near[q].stamp(trees.barrel, a.x + (b.z - a.z) / l * 5.6 * e, a.y - 0.1, a.z - (b.x - a.x) / l * 5.6 * e, 0); }
    });
    for (const q of slips.filter(q => !inBlock(q))) {              // a plate beside every gate
      const wide = 12, p = Track.point(q.gate.s - wide, q.e * (Track.at(q.gate.s).half + 1.7)), o = new Batch().cyl('#8a8a90', [0, 1.2, 0.15], 0.1, 3.6, { sides: 6 }).box('#5a5a60', [0, 2.7, 0.08], [2.9, 1.3, 0.08]); sector(q.gate.s).stamp(o, p.x, p.y, p.z, p.h); panels.add(p.x, p.y + 2.7, p.z, p.h, 2.8, 1.16, 'local'); claim(p.x, p.z, 1.5);
    }
    // the roadblock: barricades right across, a closed sign, a big yellow tipper, a digger on its heap
    const flash = [];
    {
      const q = sectorOf(1690), stampAt = (build, u, d, turn = 0) => { const p = ahead(u, d), o = new Batch(), l = new Batch(); build(o, l); near[q].stamp(o, p.x, p.y, p.z, END.h + turn); bright[q].stamp(l, p.x, p.y, p.z, END.h + turn); return p; };
      const barricade = b => { for (const y of [0.75, 1.45, 2.15]) for (let i = 0; i < 7; i++) b.box(i % 2 ? '#ffffff' : '#ff7a1f', [-2.1 + i * 0.7, y, -0.1], [0.72, 0.46, 0.14]); for (const x of [-1.8, 1.8]) b.box('#d9d6cf', [x, 1.2, 0.05], [0.16, 2.5, 0.16]).box('#d9d6cf', [x, 0.08, 0], [0.2, 0.16, 1.8]); };
      const wall = 35; for (const d of [-13, -7.8, -2.6, 2.6, 7.8, 13]) { stampAt(barricade, wall + Math.abs(d) * -0.12, d, d * 0.012); for (const x of [-1.8, 1.8]) { const p = ahead(wall + Math.abs(d) * -0.12, d + x); flash.push([p.x, p.y + 2.65, p.z, (d + x) * 0.3]); } }
      for (let d = -14; d <= 14; d += 2.8) stampAt(b => b.stamp(trees.cone, 0, 0, 0), wall - 3.4 - Math.abs(d) * 0.1, d);
      const sign = (name, u, d, up, w, tall, turn = 0) => { const p = stampAt(b => { for (const x of [-w * 0.36, w * 0.36]) b.box('#d9d6cf', [x, up / 2, 0.2], [0.24, up + 1, 0.24]); b.box('#3a3a42', [0, up, 0.12], [w + 0.3, tall + 0.3, 0.14]); }, u, d, turn); panels.add(p.x, p.y + up, p.z, END.h + turn, w, tall, name); };
      sign('closed', wall + 1, 9.6, 5.2, 8.2, 3.4, 0.1); sign('detour', wall + 1, -9.6, 5.2, 8.2, 3.4, -0.1);
      stampAt((b, l) => {                                          // tipper lorry, side on, half as big again as anything in the traffic
        const Y = '#ffb81f'; b.box('#3a3a42', [0, 2, 0], [4.6, 0.9, 15]).box(Y, [0, 4.2, 5.3], [5.2, 4.2, 4.2]).box(Y, [0, 2.6, 8], [4.8, 2.2, 1.6]).box('#8fd3e8', [0, 5, 7.42], [4.2, 1.7, 0.1]).box('#8fd3e8', [0, 5, 5.7], [5.26, 1.5, 2.2]).box('#e5a010', [0, 6.6, 5.3], [5.4, 0.4, 4.6]);
        b.box(Y, [0, 5, -2.9], [5.8, 3.4, 10.4], [-0.09, 0, 0]).box('#e5a010', [0, 6.75, -2.75], [6.2, 0.4, 10.8], [-0.09, 0, 0]).box(Y, [0, 7.4, 4.4], [6, 0.4, 5.6], [-0.09, 0, 0]); for (let i = -2; i <= 2; i++) b.box('#e5a010', [0, 5, -2.9 + i * 2.3], [6.05, 3.2, 0.4], [-0.09, 0, 0]);
        b.ball('#8a6340', [0, 6.9, -3], [2.6, 1.9, 4.6], 10, 6).ball('#a37a50', [0.6, 7.6, -1.6], [1.6, 1.3, 2.2], 9, 5); for (const z of [5.4, -2.6, -6.2]) for (const e of [-1, 1]) b.cyl('#26242c', [e * 2.5, 1.5, z], 1.5, 1.2, { sides: 16, r: [0, 0, Math.PI / 2] }).cyl(Y, [e * 2.6, 1.5, z], 0.75, 1.3, { sides: 10, r: [0, 0, Math.PI / 2] });
        for (const e of [-1, 1]) l.ball('#fff3b0', [e * 1.8, 2.6, 8.85], [0.4, 0.4, 0.15], 8, 5);
      }, wall + 13, 1.5, 1.95);
      stampAt(b => {                                               // digger
        const Y = '#ff9a1f'; for (const e of [-1, 1]) b.box('#33313a', [e * 1.7, 0.7, 0], [1, 1.4, 5.4]).box('#4a4850', [e * 1.7, 0.7, 0], [1.1, 0.8, 4.4]); b.box(Y, [0, 2.4, -0.6], [3.6, 1.8, 4.4]).box(Y, [-0.8, 4, 0.5], [1.8, 2, 2]).box('#8fd3e8', [-0.8, 4.1, 0.6], [1.86, 1.4, 1.9]);
        beam(b, Y, [0.6, 2.8, 1.2], [0.6, 7.8, 5.2], 0.7, 1, 0.3); beam(b, '#e58310', [0.6, 7.8, 5.2], [0.6, 3.6, 8.6], 0.6, 0.8, 0.3); b.box('#5a5862', [0.6, 2.8, 8.7], [1.7, 1.5, 1.3], [0.5, 0, 0]);
      }, wall + 22, -8.5, 2.4);
      stampAt(b => b.ball('#8a6340', [0, 0, 0], [6.5, 3.6, 5.5], 12, 7).ball('#a37a50', [4, 0, 2], [4, 2.4, 3.6], 10, 6).ball('#7a5636', [-4, -0.2, 1], [3.6, 2.2, 3.6], 9, 5), wall + 30, -3);
      for (const [u, d] of [[wall - 1, -16], [wall - 6, 15.6], [wall + 5, 11], [wall + 4, -12], [wall + 9, 13]]) stampAt(b => b.stamp(trees.barrel, 0, 0, 0, 0, 1.15), u, d);
      for (const [u, d] of [[wall + 5, -4], [wall + 6, -2.4], [wall + 4.5, 9.5], [wall + 16, 10.5]]) { const p = ahead(u, d), b = detail(1690); b.cyl('#ff7a1f', [p.x, p.y + 0.75, p.z], 0.46, 1.4, { top: 0.62, sides: 7, open: true }).box('#fff36a', [p.x, p.y + 0.8, p.z], [0.8, 0.16, 0.8]).ball('#e2b48c', [p.x, p.y + 1.75, p.z], 0.42, 7, 5).ball('#ffd21f', [p.x, p.y + 1.98, p.z], [0.48, 0.34, 0.48], 8, 5); }
      for (let u = 55; u < 118; u += 9) for (const e of [-1, 1]) stampAt(b => b.stamp(trees.cone, 0, 0, 0), u, e * 8);
    }

    /* ----- Grandmother Tree: the dirt road goes straight through it ----- */
    {
      const s = 2101, p = Track.at(s), o = new Batch(), RA = 72, RB = 26, W = p.half + 1.9, TOP = 11.5, open = x => (Math.abs(x) < W ? TOP * Math.sqrt(1 - (x / W) ** 2 * 0.62) : -9), tall = 74;
      const tones = ['#a55a3c', '#8f4c36', '#b56a4c', '#9a5239'].map(c => new T.Color(c)), hide = y => 1 + 0.75 * Math.exp(-y / 7);
      const V = (i, j) => { const a = i / RA * TAU, f = j / RB, y = -4 + (tall + 4) * f ** 1.35, ridge = 1 + 0.045 * Math.sin(i * 2.4) + 0.03 * Math.sin(i * 0.9 + j * 0.35), taper = lerp(1, 0.34, f ** 0.9) * ridge; return [Math.cos(a) * (W + 1.5) * 1.02 * hide(Math.max(0, y)) ** 0.75 * taper, y, Math.sin(a) * 9.5 * hide(Math.max(0, y)) * taper]; };
      const na = new T.Vector3(), nb = new T.Vector3(), nn = new T.Vector3();
      for (let j = 0; j < RB; j++) for (let i = 0; i < RA; i++) {
        const A = V(i, j), B = V(i + 1, j), C = V(i, j + 1), D = V(i + 1, j + 1), x = (A[0] + D[0]) / 2, y = (A[1] + D[1]) / 2; if (y < open(x) - 0.2) continue;
        nn.crossVectors(na.set(C[0] - A[0], C[1] - A[1], C[2] - A[2]), nb.set(B[0] - A[0], B[1] - A[1], B[2] - A[2])).normalize(); const q = o.size, c = tones[(i * 7 + (i >> 2)) % 4]; for (const v of [A, B, C, D]) o.vertex(v[0], v[1], v[2], nn.x, nn.y, nn.z, c); o.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
      }
      const DEEP = 17, arcs = 16, rim = i => { const x = -Math.cos(i / arcs * Math.PI) * W, y = Math.max(-0.5, i % arcs ? open(x * 0.999) : -0.5); return [x, y]; };      // the way through: smooth old wood, and a thick lip of bark at either end
      for (let i = 0; i < arcs; i++) {
        const [x0, y0] = rim(i), [x1, y1] = rim(i + 1), l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (y1 - y0) / l, ny = -(x1 - x0) / l, c = new T.Color(i % 2 ? '#7a4230' : '#6b392b'); let q = o.size;
        for (const z of [-DEEP, DEEP]) for (const [x, y] of [[x0, y0], [x1, y1]]) o.vertex(x, y, z, nx, ny, 0, c); o.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2, q, q + 2, q + 1, q + 1, q + 2, q + 3);
        for (const z of [-DEEP, DEEP]) beam(o, i % 2 ? '#b56a4c' : '#a55a3c', [x0 * 1.04, y0 + 0.5, z], [x1 * 1.04, y1 + 0.5, z], 3.4, 2.6, 1);
      }
      for (const e of [-1, 1]) for (const z of [-1, 1]) { o.ball('#8f4c36', [e * (W + 5), 0, z * 11], [5, 6.5, 6], 9, 6).ball('#7f9a48', [e * (W + 6), 3.4, z * 13], [3.4, 1.4, 3], 8, 4); for (let i = 0; i < 3; i++) o.stamp(trees.fern, e * (W + 3 + i * 2.5), 0.4, z * (17.5 + i), i, 1.7); }
      const LEAF = ['#2f7a48', '#3a8a4c', '#276a42', '#4b9a50']; for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 34 + i * 1.75, r = lerp(12, 5, i / 26); o.add(unitBall(7, 5), LEAF[i % 4], [Math.cos(a) * r * 0.75, y, Math.sin(a) * r * 0.75], [0, -a, -0.22], [r * 0.85, 2.4, r * 0.55]); } o.cyl(LEAF[1], [0, tall + 8, 0], 6, 16, { top: 0.05, sides: 9 });
      sector(s).stamp(o, p.x, p.y, p.z, p.h); for (const e of [-1, 1]) { const q = Track.point(s, e * 24); claim(q.x, q.z, 15); }
      board(2052, 1, 'road5'); board(2150, -1, 'road2');
    }

    /* ----- the forest ----- */
    const tint = new T.Color(), shade = () => { const v = rnd(0.82, 1.08); return tint.setRGB(v * rnd(0.94, 1.12), v, v * rnd(0.82, 1)); };
    const plant = (src, p, r, scale, { clear = 2, list = null, tinted = true, turn = rnd(0, TAU), wood = null, sink = 0.2 } = {}) => {
      const q = nearest(p.x, p.z), F = woods(p.x, p.z); if (q.dist < q.half + clear + r || wood === true && F < 0.55 || wood === false && F > 0.35 || !free(p.x, p.z, r) || water(p.x, p.z) < r + 2) return false;
      claim(p.x, p.z, r * 0.85); (list || (q.dist < q.half + 22 ? near : far))[sectorOf(q.s)].stamp(src, p.x, land.y(p.x, p.z) - sink, p.z, turn, scale, tinted ? shade() : null); return true;
    };
    for (let i = 0; i < 1500; i++) { const e = pick([-1, 1]), out = 5 + rnd() ** 1.7 * 60, s = rnd(596, 2140); plant(out < 34 ? pick(trees.giants) : pick(trees.far), spot(s, e, out), 2.7, rnd(0.78, 1.25), { clear: 3.4, wood: true, sink: 0.6 }); }
    for (let i = 0; i < 1500; i++) plant(pick(trees.remote), map(rnd(-600, -40), rnd(-420, 540)), 4.2, rnd(0.85, 1.4), { clear: 26, wood: true, sink: 0.8 });
    for (let i = 0; i < 170; i++) plant(trees.young, spot(rnd(600, 2160), pick([-1, 1]), rnd(4, 30)), 1.9, rnd(0.6, 1.15), { clear: 2.4, wood: true });
    for (let i = 0; i < 1500; i++) plant(trees.fern, spot(rnd(575, 2130), pick([-1, 1]), 2.2 + rnd() ** 1.8 * 20), 0.75, rnd(0.9, 1.9), { clear: 1.4, list: small, sink: 0 });
    for (let i = 0; i < 70; i++) plant(pick([trees.stump, trees.rock, trees.rock]), spot(rnd(590, 2130), pick([-1, 1]), rnd(4, 24)), 2, rnd(0.6, 1.2), { clear: 2, wood: true });
    for (let i = 0; i < 26; i++) { const p = spot(rnd(620, 2060), pick([-1, 1]), rnd(12, 30)); if (free(p.x, p.z, 5) && nearest(p.x, p.z).dist > 24) { const o = new Batch().cyl('#8f4c36', [0, 1, 0], 1.3, 15, { top: 0.7, sides: 8, r: [0, 0, Math.PI / 2] }).ball('#7f9a48', [0, 2.1, 0], [5, 0.5, 0.9], 8, 4); claim(p.x, p.z, 4); put(near, o, p.x, p.z, rnd(0, TAU)); } }

    /* ----- the valley ----- */
    // wooden fences along the dirt road, white ones on the way home; both open for the herds
    for (let i = 0; i < N; i += 2) {
      const s = pts[i].s, kind = kindAt(s), dirt = kind === 'dirt' && s > zones.forest + 22; if (!dirt && kind !== 'country' || gapAt(s, 1.5) || inside([BRIDGE[0] - 4, BRIDGE[1] + 2], s)) continue;
      const a = pts[i], c = pts[(i + 2) % N], b = sector(s), skin = dirt ? '#a5754a' : '#fffaf0', out = dirt ? 1.5 : 1.3;
      for (const e of [-1, 1]) { const p = Track.point(a.s, e * (a.half + out)), q = Track.point(c.s, e * (c.half + out)); if (i % 4 === 0) b.box(skin, [p.x, p.y + 0.75, p.z], [0.26, 1.7, 0.26], [0, p.h, 0]); if (!gapAt(c.s, 1.5)) for (const y of dirt ? [0.75, 1.3] : [0.65, 1.05, 1.45]) beam(b, skin, [p.x, p.y + y + (dirt ? Math.sin(i * 1.7 + y) * 0.05 : 0), p.z], [q.x, q.y + y + (dirt ? Math.sin(i * 1.7 + 3.4 + y) * 0.05 : 0), q.z], 0.12, 0.2, 0.05); }
    }
    for (const s of HERDS) { for (const e of [-1, 1]) for (const z of [-7.4, 7.4]) { const p = spot(s + z, e, 1.5); sector(s).cyl('#8a5a3a', [p.x, p.y + 1.1, p.z], 0.3, 3, { sides: 7 }).ball('#fffaf0', [p.x, p.y + 2.7, p.z], 0.34, 7, 5); } diamond(s - 42, -1, 'cow'); diamond(s - 42, 1, 'cow'); }
    // in the field only what a kart can drive through: tufts, clover and wild flowers, thickest on the knolls
    {
      const tuft = new Batch(); for (let i = 0; i < 5; i++) { const a = i * TAU / 5; tuft.cyl(i % 2 ? '#8fca55' : '#6fae42', [Math.cos(a) * 0.22, 0.4, Math.sin(a) * 0.22], 0.11, 0.95, { top: 0.05, sides: 3, open: true, r: [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4] }); }
      for (let i = 0; i < 800; i++) { const k = i % 3 ? null : pick(field.knolls), s = k ? k[0] + rnd(-0.8, 0.8) * k[2] : rnd(field.from + 25, field.to - 25), half = Track.at(s).half - 1.5, d = k ? k[1] + rnd(-0.8, 0.8) * k[2] : rnd(-half, half); if (Math.abs(d) > half || field.trailEdge(s, d) < 0.7 || field.mudEdge(s, d) < 0.6) continue; const p = Track.point(s, d); detail(s).stamp(i % 4 ? tuft : pick([plants.flowers[2], plants.flowers[4], plants.flowers[1]]), p.x, p.y - 0.03, p.z, rnd(0, TAU), i % 4 ? rnd(0.8, 1.5) : rnd(0.8, 1.2)); }
      board(2236, 1, 'paths', 6.4, 3.66, 4.2, 2.5);
      // the ramps: planks on a wedge of earth, with flags, a striped lip and arrows on the way up
      for (const { s, d, long, wide, high, pit } of field.ramps) {
        const p = Track.point(s, d), b = new Batch(), n = 9, tilt = Math.atan(high / long), step = long / n, y = u => Track.rise(s + Math.max(0.01, u), d) - Track.rise(s, d);
        for (let i = 0; i < n; i++) b.box(i % 2 ? '#c98f58' : '#b97c48', [0, y((i + 0.5) * step) - 0.16, (i + 0.5) * step], [wide * 2, 0.24, step + 0.06], [-tilt, 0, 0]);
        for (const e of [-1, 1]) for (let i = 0; i < n; i++) { const z = (i + 0.5) * step; b.box(i % 2 ? '#fffaf0' : '#e23a2e', [e * (wide + 0.12), y(z) + 0.02, z], [0.36, 0.34, step + 0.06], [-tilt, 0, 0]).box('#8a5a3a', [e * (wide - 0.1), y(z) / 2 - 0.5, z], [0.3, y(z) + 0.8, step]); }
        b.box('#7d4a2c', [0, high / 2 - 0.6, long - 0.15], [wide * 2, high + 0.8, 0.3]);
        for (const e of [-1, 1]) b.cyl('#fffaf0', [e * (wide + 0.5), high / 2 + 1.6, long - 0.4], 0.11, high + 4.4, { sides: 6 }).box(e > 0 ? '#ffcf3a' : '#e23a2e', [e * (wide + 0.5) + 0.85, high + 3.2, long - 0.4], [1.6, 1, 0.08]);
        sector(s).stamp(b, p.x, p.y, p.z, p.h);
        for (let i = 0; i < 16; i++) { const e = i % 2 ? 1 : -1, q = Track.point(s + long + (i >> 1) * pit[0] / 7, d + e * (pit[1] + 0.9)); if (field.trailEdge(s + long + (i >> 1) * pit[0] / 7, d + e * (pit[1] + 0.9)) > 0.6) sector(s).ball(['#9a9284', '#878076', '#a39a88'][i % 3], [q.x, q.y + 0.1, q.z], [0.8, 0.5, 0.7], 7, 4); }
      }
    }
    // the covered bridge
    {
      const [a, b] = BRIDGE, n = 12;
      for (let i = 0; i < n; i++) atRoad(lerp(a, b, (i + 0.5) / n), (o, l, half) => {
        const d = (b - a) / n + 0.15, x = half + 1.2;
        for (const e of [-1, 1]) { o.box(i % 2 ? RED : '#ad3a2b', [e * x, 1.6, 0], [0.5, 4.4, d]).box(RED, [e * x, 7.6, 0], [0.5, 2, d]).box(CREAM, [e * (x - 0.3), 3.9, 0], [0.3, 0.3, d]).box(WOOD, [e * (x - 0.3), 5.2, -d / 2], [0.4, 7.6, 0.4]).box('#6d6a72', [e * x * 0.5, 10.7, 0], [x * 1.14, 0.45, d + 0.05], [0, 0, e * -0.36]); beam(o, WOOD, [e * (x - 0.4), 0.6, -d / 2], [e * (x - 0.4), 7.4, d / 2], 0.28, 0.4); }
        o.box(WOOD, [0, 8.7, -d / 2], [x * 2, 0.5, 0.4]).box('#8a5a3a', [0, -1, 0], [x * 2 + 0.6, 1.3, d]); if (i % 3 === 1) for (const e of [-1, 1]) l.ball(LAMP, [e * 6, 8.1, 0], 0.34, 7, 5);
      });
      for (const [s, turn] of [[a, 0], [b, Math.PI]]) atRoad(s, (o, l, half) => { const x = half + 1.6, g = new T.Color(RED), q = o.size; for (const [u, y] of [[-x, 8.2], [x, 8.2], [0, 13]]) o.vertex(u, y, -0.3, 0, 0, -1, g); o.idx.push(q, q + 2, q + 1); for (const e of [-1, 1]) { o.box(CREAM, [e * x, 4, -0.3], [1, 9, 1]); beam(o, CREAM, [e * (x + 0.7), 8.1, -0.5], [0, 13.1, -0.5], 0.5, 0.7, 0.3); } o.box(CREAM, [0, 8.3, -0.4], [x * 2, 0.6, 0.7]); }, turn);
      const p = Track.at(a - 1); panels.add(p.x, p.y + 10, p.z, p.h, 5.6, 2.8, 'road6');
      for (const s of [a - 1, b + 1]) for (const e of [-1, 1]) { const p = spot(s, e, 4); claim(p.x, p.z, 6); }
      for (let i = 0; i < 4; i++) for (const e of [-1, 1]) { const p = Track.point(lerp(a + 7, b - 7, i / 3), e * 10); sector(a).cyl('#a39a88', [p.x, p.y - 5.5, p.z], 1.1, 9, { sides: 8 }); }
    }
    // farmsteads
    const farm = [];
    build(130, 228, 15, 1.35, (b, l) => FARM.barn(b)); build(113, 244, 4, 0, b => FARM.silo(b)); build(106, 236, 4, 0, b => FARM.silo(b, 2.6, 11)); build(152, 212, 4, 2.2, b => FARM.tractor(b));
    build(250, 58, 15, Math.PI, (b, l) => FARM.barn(b, 16, 22, 7.5, '#a3432f')); build(272, 50, 4, 0, b => FARM.silo(b, 3.2, 16)); build(222, 44, 9, Math.PI, FARM.farmhouse); build(236, 30, 4, 0, b => FARM.tower(b)); build(288, 74, 3.5, 1, b => FARM.tractor(b, '#d9583f'));
    build(6, 335, 9, -1.4, FARM.farmhouse); build(-14, 348, 5, 0, b => FARM.tower(b)); build(52, 292, 13, 0.6, (b, l) => FARM.barn(b, 13, 17, 6, '#6f8a86'));
    build(482, -10, 15, 1.7, (b, l) => FARM.barn(b, 15, 22, 7, '#fff4dc')); build(498, 10, 4, 0, b => FARM.silo(b)); build(500, -40, 9, 1.5, FARM.farmhouse); build(330, -150, 13, -0.4, (b, l) => FARM.barn(b)); build(312, -146, 4, 0, b => FARM.silo(b, 2.8, 12));
    const mill = build(180, 196, 6, 0, b => { for (const x of [-1, 1]) for (const z of [-1, 1]) b.cyl('#d9d6cf', [x * 1.7, 8, z * 1.7], 0.16, 17, { sides: 4, r: [z * -0.13, 0, x * 0.13] }); for (const y of [4, 8, 12]) { const w = 5.2 - y * 0.26; for (const e of [-1, 1]) b.box('#d9d6cf', [0, y, e * w / 2], [w, 0.14, 0.14]).box('#d9d6cf', [e * w / 2, y, 0], [0.14, 0.14, w]); } b.box('#8a8a90', [0, 16.6, 0], [0.7, 0.7, 1.4]).box(RED, [0, 16.8, -2.4], [0.1, 1.6, 2.2]).box('#8a8a90', [0, 16.7, -1.2], [0.14, 0.14, 2]); });
    // a stand by the road, letter boxes, billboards
    { const p = spot(2694, 1, 8), o = new Batch(), ry = facing(p, 1); o.box(WOOD, [0, 0.9, 1.6], [7, 1.4, 1]).box('#e6d2ac', [0, 1.8, -1], [7.4, 4.4, 3]).box('#4a3a34', [0, 2.6, 0.55], [6, 2, 0.2]); for (let i = 0; i < 8; i++) o.box(i % 2 ? '#fffaf0' : RED, [-3.5 + i, 4.2, 0.9], [1, 0.2, 5], [0.2, 0, 0]); for (let i = 0; i < 9; i++) o.ball(FRUIT[i % 5], [-2.8 + i * 0.7, 1.85, 1.6], 0.34, 7, 5); sector(2694).stamp(o, p.x, land.y(p.x, p.z), p.z, ry); claim(p.x, p.z, 6); board(2674, 1, 'road7', 4.6, 2.3, 3.4); }
    for (const [s, e, n] of [[2280, 1, 0], [2500, -1, 1], [2824, 1, 2], [2630, 1, 2], [2984, -1, 0]]) { const p = spot(s, e, 11), turn = -e * 0.35, foot = land.y(p.x, p.z), y = Math.max(p.y, foot) + 6.2, b = new Batch(); for (const x of [-4, 4]) b.cyl(WOOD, [x, (foot - y) / 2, 0.5], 0.36, y - foot + 2, { sides: 7 }); b.box(CREAM, [0, 0, 0.3], [12.6, 6.5, 0.5]); sector(s).stamp(b, p.x, y, p.z, p.h + turn); panels.add(p.x, y, p.z, p.h + turn, 12, 6, 'ad' + n); claim(p.x, p.z, 7); const q = spot(s - 12, e, 9); claim(q.x, q.z, 8); }
    board(3102, -1, 'road3', 7, 3.5, 4.6); board(598, 1, 'road0', 5.6, 2.8, 4, 4);
    // vineyards: rows that follow the slope, posts at the ends
    const VINES = [[70, -40, 150, 110, 0.12], [210, -90, 110, 130, -0.25], [-70, -90, 90, 130, 0.5], [40, 40, 110, 70, 0.1], [205, 330, 70, 90, 0.3], [370, 300, 120, 110, -0.6], [520, 180, 90, 150, 0.2], [30, 470, 220, 70, 0.05], [250, 440, 170, 80, -0.12], [300, 160, 50, 40, 0.5], [500, -180, 90, 170, 0.1], [310, -30, 60, 80, 0.4]];
    for (const [cx, cy, w, h, turn] of VINES) for (let v = -h / 2; v <= h / 2; v += 5.2) {
      const c = Math.cos(turn), s = Math.sin(turn); let run = 0;
      for (let u = -w / 2; u < w / 2; u += 7) {
        const p = map(cx + u * c - v * s, cy + u * s + v * c), q = nearest(p.x, p.z); if (q.dist < q.half + 11 || !free(p.x, p.z, 2.4) || water(p.x, p.z) < 6 || woods(p.x, p.z) > 0.3 || townness(p.x, p.z) > 0.3) { run = 0; continue; }
        const e = map(cx + (u + 7) * c - v * s, cy + (u + 7) * s + v * c), ya = land.y(p.x, p.z), yb = land.y(e.x, e.z), b = (q.dist < 60 ? near : far)[sectorOf(q.s)], tone = pick(['#5f9a3a', '#6faa42', '#558c36', '#7fb04a']);
        beam(b, tone, [p.x, ya + 1.45, p.z], [e.x, yb + 1.45, e.z], 1.25, 1.1, 0.1); beam(b, pick(['#86bb50', '#74a944']), [p.x, ya + 1.95, p.z], [e.x, yb + 1.95, e.z], 0.8, 0.5, 0); if (!run++) b.box('#8a6a4a', [p.x, ya + 0.8, p.z], [0.24, 2.6, 0.24]); if (q.dist < 60) { b.box('#7a5a40', [(p.x + e.x) / 2, (ya + yb) / 2 + 0.4, (p.z + e.z) / 2], [0.22, 1.3, 0.22]); for (const f of [0.25, 0.7]) b.ball('#6a3f8a', [lerp(p.x, e.x, f), lerp(ya, yb, f) + 0.95, lerp(p.z, e.z, f)], [0.4, 0.42, 0.4], 5, 3); }
        claim(p.x, p.z, 1.2);
      }
    }
    // the grazing herd
    const herd = []; for (let i = 0; i < 900 && herd.length < 64; i++) { const p = i < 500 ? spot(rnd(2180, 2680), pick([-1, 1]), rnd(5, 34)) : map(rnd(-20, 470), rnd(-150, 420)), q = nearest(p.x, p.z); if (q.dist < q.half + 5 || !free(p.x, p.z, 2.4) || woods(p.x, p.z) > 0.2 || water(p.x, p.z) < 5 || townness(p.x, p.z) > 0.1) continue; claim(p.x, p.z, 2.6); herd.push({ x: p.x, y: land.y(p.x, p.z), z: p.z, h: rnd(0, TAU), size: rnd(0.9, 1.12), coat: i % 3 }); }
    { const coats = COATS.map(grazer); for (const o of herd) near[sectorOf(nearest(o.x, o.z).s)].stamp(coats[o.coat], o.x, o.y, o.z, o.h, o.size); }
    // hay, sunflowers, oaks, poplars, flowers
    for (let i = 0; i < 70; i++) plant(trees.bale, i < 40 ? spot(rnd(2180, 2684), pick([-1, 1]), rnd(6, 40)) : map(rnd(0, 480), rnd(-140, 420)), 1.8, rnd(0.9, 1.15), { wood: false, sink: 0.05 });
    for (const [s, e] of [[2250, -1], [2600, 1], [2914, 1]]) for (let i = 0; i < 70; i++) { const p = spot(s + rnd(-16, 16), e, rnd(3.4, 14)); plant(trees.sunflower, p, 0.5, rnd(0.9, 1.35), { clear: 2.6, list: small, turn: p.h + Math.PI + rnd(-0.5, 0.5), sink: 0, tinted: false }); }
    for (let s = 2690; s < 3164; s += 13) for (const e of [-1, 1]) if (!inside([BRIDGE[0] - 12, BRIDGE[1] + 10], s)) plant(s < 2854 ? trees.poplar : trees.cypress, spot(s, e, 5.4), 1.3, rnd(0.95, 1.2), { clear: 2.6 });
    for (let i = 0; i < 150; i++) plant(trees.oak, i < 50 ? spot(rnd(2170, 3124), pick([-1, 1]), rnd(9, 45)) : map(rnd(-60, 570), rnd(-450, 545)), 4, rnd(0.8, 1.4), { clear: 4, wood: false });
    for (let i = 0; i < 60; i++) { const p = Track.point(rnd(plaza[0] + 9, plaza[1] - 9), rnd(-16, 16)), b = town.edge(plaza, Track.project(p.x, p.z, Track.at(284).i).s); if (!free(p.x, p.z, 2.4) || Track.project(p.x, p.z, Track.at(284).i).d > b.half - 3 || Track.project(p.x, p.z, Track.at(284).i).d < 3 - b.half) continue; claim(p.x, p.z, 2.4); near[sectorOf(284)].stamp(pick([plants.round, plants.lolly, trees.oak]), p.x, PY, p.z, rnd(0, TAU), rnd(0.6, 0.85)); }
    for (let i = 0; i < 70; i++) plant(pick([trees.oak, plants.round, trees.cypress]), map(rnd(-170, 540), rnd(-450, -190)), 2.6, rnd(0.7, 1.05), { clear: 9 });
    for (let i = 0; i < 260; i++) plant(pick([plants.bush, plants.bush, plants.berries]), spot(rnd(2160, 3164), pick([-1, 1]), rnd(3.4, 26)), 1.1, rnd(0.6, 1.1), { list: small, wood: false });
    for (let i = 0; i < 150; i++) { const s = pick([rnd(2180, 3164), rnd(2180, 3164), rnd(590, 640)]), e = pick([-1, 1]), out = rnd(2.4, 16), f = pick([plants.flowers[2], plants.flowers[4], plants.flowers[4], plants.flowers[1], plants.flowers[3]]); for (let k = 0; k < 6; k++) plant(f, spot(s + rnd(-5, 5), e, out + rnd(-1, 2.4)), 0.4, rnd(1, 1.6), { clear: 1.6, list: small, tinted: false, sink: 0.05 }); }
    for (let i = 0; i < 40; i++) { const a = rnd(0, TAU), p = { x: POND.x + Math.cos(a) * (POND.r + rnd(3, 7)), z: POND.z + Math.sin(a) * (POND.r + rnd(3, 7)) }; put(small, new Batch().cyl('#6f9a44', [0, 0.9, 0], 0.09, 2.2, { sides: 4, open: true }).cyl('#7a4a2c', [0, 2, 0], 0.17, 0.8, { sides: 6 }), p.x, p.z, 0, rnd(0.8, 1.3)); }

    /* Chevrons round the sharper bends */
    for (let s = zones.town; s < L; s += 11) {
      const { k, half } = Track.at(s); if (Math.abs(k) < 1 / 72 || s < zones.town) continue;
      const e = -Math.sign(k), p = Track.point(s, e * (half + 2.1)), turn = Math.sign(k) * 0.35, b = new Batch(); if (gapAt(s, 5) || !free(p.x, p.z, 0.8) && s > 1674 && s < 1750) continue; claim(p.x, p.z, 1.4);
      for (const x of [-0.9, 0.9]) b.cyl(WOOD, [x, 0.8, 0.2], 0.13, 3.6, { sides: 6 }); b.box(WOOD, [0, 2.6, 0.12], [2.6, 2.6, 0.18]); sector(s).stamp(b, p.x, p.y, p.z, p.h + turn); panels.add(p.x, p.y + 2.6, p.z, p.h + turn, 2.4, 2.4, k > 0 ? 'bendLeft' : 'bendRight');
    }
    // hills beyond the edge of the map
    for (const [x, y, w, h, c] of [[-760, 250, 220, 150, '#5f8a5a'], [-780, -60, 230, 130, '#6b9460'], [-560, 720, 260, 150, '#5f8a5a'], [-240, 790, 240, 110, '#83a468'], [80, 800, 260, 100, '#c9b86a'], [400, 760, 250, 110, '#bfb468'], [760, 560, 220, 95, '#cdb96c'], [820, 200, 210, 105, '#c4b568'], [810, -160, 200, 90, '#cdb96c'], [600, -620, 260, 90, '#bcb56c'], [200, -720, 260, 80, '#a9b46a'], [-220, -700, 250, 110, '#8fa866'], [-640, -480, 240, 130, '#6f945c']]) { const p = map(x, y); far[sectorOf(nearest(p.x, p.z).s)].ball(c, [p.x, -8, p.z], [w, h, w * 0.7], 18, 8); }

    const glass = new T.MeshLambertMaterial({ vertexColors: true, color: '#ffffff', emissive: '#6a5a34', emissiveIntensity: 0.5 }), matt = new T.MeshLambertMaterial({ vertexColors: true }), minor = [];
    for (const [list, skin, casts, reach] of [[near, Kit.toon, true, 430], [far, Kit.toon, false, 640], [bright, glass, false, 360], [plain, matt, false, 700], [small, Kit.toon, true, 130]]) for (const b of list) if (b.size) {
for (const m of list === near ? pieces(b.mesh(skin, casts), 70) : [b.mesh(skin, casts)]) { m.receiveShadow = skin === matt; group.add(m); if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); minor.push([m, reach, list === far ? 330 : reach * 0.75]); }
    }
    group.add(panels.mesh(print));
    return { minor, mill, flash };
  }

  /* ---------- things that move ---------- */
  /* Shafts of morning light between the trees */
  function addBeams(group) {
    const P = [], U = [], I = [], side = new T.Vector3(), up = SUN.clone();
    for (let i = 0; i < 90; i++) {
      const s = rnd(640, 1990), p = Track.point(s, rnd(-26, 26)), w = rnd(1.2, 3.6), tall = 46, b = P.length / 3; side.set(Math.cos(p.h + 0.3), 0, -Math.sin(p.h + 0.3)).multiplyScalar(w);
      for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(p.x + side.x * u + up.x * tall * v, p.y - 1 + up.y * tall * v, p.z + side.z * u + up.z * tall * v); U.push(u, v); }
      I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I);
    group.add(new T.Mesh(g, new T.ShaderMaterial({
      side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'varying vec2 v; varying float far; void main(){ v = uv; vec4 q = modelViewMatrix * vec4(position, 1.); far = -q.z; gl_Position = projectionMatrix * q; }',
      fragmentShader: 'varying vec2 v; varying float far; void main(){ float a = (1. - v.x * v.x) * smoothstep(0., .1, v.y) * smoothstep(1., .35, v.y) * smoothstep(6., 24., far) * smoothstep(260., 120., far); gl_FragColor = vec4(vec3(1., .86, .52) * a * .17, 1.); }',
    })));
  }

  function addMovers(group, { mill, flash }) {
    const m = new T.Matrix4();
    const wheel = new Batch(); for (let i = 0; i < 14; i++) { const a = i * TAU / 14; wheel.box(i % 7 ? '#f2efe8' : RED, [Math.cos(a) * 2.1, Math.sin(a) * 2.1, 0], [2.6, 0.62, 0.1], [0.4, 0, a]); } wheel.cyl('#8a8a90', [0, 0, 0], 0.4, 0.5, { sides: 8, r: [Math.PI / 2, 0, 0] });
    const vane = wheel.mesh(Kit.toon); vane.position.set(mill.x, mill.y + 16.6, mill.z + 0.95); group.add(vane);
    // warning lamps on the roadblock
    const lamps = new T.InstancedMesh(new T.SphereGeometry(0.34, 8, 6), new T.MeshBasicMaterial(), flash.length), on = new T.Color('#ffd23a'), off = new T.Color('#a8501a');
    flash.forEach(([x, y, z], i) => { lamps.setMatrixAt(i, m.makeTranslation(x, y, z)); lamps.setColorAt(i, off); }); lamps.frustumCulled = false; group.add(lamps);
    // balloons over the valley
    const profile = [[1.2, -7], [2.6, -5.2], [4.9, -2], [6, 1.4], [5.6, 4], [3.8, 6.3], [1.6, 7.3], [0.01, 7.5]].map(p => new T.Vector2(...p));
    const balloons = [['#e0563f', '#ffcf3a', 330, 330, 66], ['#4f9fb8', '#fffaf0', 160, -30, 82], ['#7ab548', '#fff0a8', 500, 60, 74], ['#ff9a3c', '#a83f6a', 40, 420, 92], ['#7d6bd6', '#ffd0dc', 260, -180, 104]].map(([c1, c2, x, y, up], n) => {
      const b = new Batch(); for (let i = 0; i < 12; i++) b.add(shape('gore' + i, () => new T.LatheGeometry(profile, 2, i * TAU / 12, TAU / 12)), i % 2 ? c1 : c2); b.box('#a5703f', [0, -10.4, 0], [2.2, 1.7, 2.2]).box(CREAM, [0, -9.5, 0], [2.5, 0.3, 2.5]); for (const i of [-1, 1]) for (const f of [-1, 1]) b.cyl('#fffaf0', [i, -8.2, f], 0.06, 2.8, { sides: 4 });
      const o = b.mesh(Kit.toon), p = map(x, y); o.scale.setScalar(1.5); group.add(o); return { o, ...p, up, n };
    });
    return time => {
      vane.rotation.z = -time * 1.3;
      flash.forEach((f, i) => lamps.setColorAt(i, Math.sin(time * 7 + i * Math.PI) > 0 ? on : off)); lamps.instanceColor.needsUpdate = true;
      for (const { o, x, z, up, n } of balloons) { o.position.set(x + 12 * Math.sin(time * 0.05 + n * 2), up + 3 * Math.sin(time * 0.3 + n * 1.7), z + 12 * Math.cos(time * 0.04 + n)); o.rotation.y = time * 0.05 + n; }
    };
  }

  /* The boom gates across the side roads. They go up for the traffic only */
  function addGates(group) {
    const gates = slips.map(q => {
      const reach = inBlock(q) ? 7 : 10, ends = [-1, 1].map(way => { const at = q.gate.s + way * reach; return Track.point(at, inBlock(q) ? q.gate.d + q.e * 0.2 : q.e * (Track.at(at).half + 0.25)); }), long = Math.hypot(ends[1].x - ends[0].x, ends[1].z - ends[0].z) / 2, turn = Math.atan2(ends[1].x - ends[0].x, ends[1].z - ends[0].z);
      const arms = [-1, 1].map((way, k) => {
        const p = ends[k], b = new Batch(), n = 8, part = (long - 0.1) / n; for (let i = 0; i < n; i++) b.box(i % 2 ? '#fffaf0' : '#e23a2e', [0, 0, (i + 0.5) * part], [0.22, 0.42, part]); b.box('#e23a2e', [0, 0.42, 1.2], [0.5, 0.36, 0.5]).box('#5a5a60', [0, 0, -0.6], [0.6, 0.8, 1]);
        const post = new Batch().box('#fffaf0', [0, 0.5, 0], [0.8, 1.7, 0.8]).box('#e23a2e', [0, 1.45, 0], [0.9, 0.25, 0.9]).mesh(Kit.toon); post.position.set(p.x, p.y, p.z); post.rotation.y = turn;
        const arm = b.mesh(Kit.toon, true); arm.position.set(p.x, p.y + 1.15, p.z); arm.rotation.order = 'YXZ'; arm.rotation.y = turn + (way > 0 ? Math.PI : 0); group.add(post, arm); return arm;
      });
      return { q, arms };
    });
    return (race, lag) => { for (const { q, arms } of gates) { const open = race?.traffic?.length ? Highway.gate(q, race, Math.max(0, race.time + lag / 60)) : 0; for (const a of arms) a.rotation.x = -open * 1.35; } };
  }

  /* Cattle on their way across. Legs swing in pairs; a startled one leaps with all four out. Bodies and legs are drawn a whole coat at a time, with
     an outline round those close by */
  function addCattle(group) {
    const MANY = 16, NEAR = 45, FAR = 330, HIPS = [[-0.48, 0.9], [0.48, 0.9], [-0.48, -0.95], [0.48, -0.95]], m = new T.Matrix4(), l = new T.Matrix4(), e = new T.Euler(0, 0, 0, 'YXZ'), at = new T.Vector3(), q = new T.Quaternion(), size = new T.Vector3(1.12, 1.12, 1.12), where = {};
    const herd = (model, many) => { const [skin, ink] = model.children, [far, close, line] = [skin, skin, ink].map((o, i) => { const r = new T.InstancedMesh(o.geometry, o.material, many); r.castShadow = i === 1; r.frustumCulled = false; r.count = 0; group.add(r); return r; }); return { far, close, line }; };
    const kinds = COATS.map(([base], i) => ({ body: herd(cow(COATS[i]).build(), MANY), legs: herd(new Kit.Parts().cyl(base, [0, -0.5, 0], 0.17, 0.15, 1.1, [0, 0, 0], 8).cyl('#4a3a34', [0, -0.95, 0], 0.19, 0.2, 0.26, [0, 0, 0], 8).build(), MANY * 4) })), all = kinds.flatMap(k => [k.body, k.legs]).flatMap(h => [h.far, h.close, h.line]);
    const add = (h, close) => { if (close) { h.close.setMatrixAt(h.close.count++, m); h.line.setMatrixAt(h.line.count++, m); } else h.far.setMatrixAt(h.far.count++, m); };
    return (race, lag, focus) => {
      for (const o of all) o.count = 0;
      let i = 0;
      for (const c of race?.traffic || []) {
        if (!c.cow) continue;
        const kind = kinds[i % 3], n = i++, p = Traffic.put(c, Math.max(0, race.time + lag / 60), where), away = focus ? Math.hypot(p.x - focus.x, p.z - focus.z) : 0; if (away > FAR || kind.body.close.count + kind.body.far.count >= MANY) continue;
        const u = c.hop > 0 ? 1 - c.hop / Highway.HOP : 0, high = 4 * u * (1 - u), walk = p.speed ? Math.sin(race.time * 7 + n) : 0;
        const whole = new T.Matrix4().compose(at.set(p.x, p.y + 6.2 * high + Math.abs(walk) * 0.06, p.z), q.setFromEuler(e.set(-0.5 * Math.sin(u * TAU), p.h, 0.12 * Math.sin(u * 18) * high)), size);
        m.copy(whole); add(kind.body, away < NEAR);
        HIPS.forEach(([x, z], k) => { m.multiplyMatrices(whole, l.makeRotationX(high > 0 ? (k < 2 ? -1 : 1) * high : walk * 0.5 * (k === 0 || k === 3 ? 1 : -1)).setPosition(x, 1.05, z)); add(kind.legs, away < NEAR); });
      }
      for (const o of all) { o.visible = o.count > 0; if (o.visible) o.instanceMatrix.needsUpdate = true; }
    };
  }

  /* Dust behind everybody on the dirt road */
  function addDust(group) {
    const MAX = 140, m = new T.Matrix4(), o = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshLambertMaterial({ color: '#d2ab7c', transparent: true, opacity: 0.42, depthWrite: false }), MAX), puffs = Array.from({ length: MAX }, () => ({ life: 0 }));
    o.frustumCulled = false; group.add(o); let next = 0, before = 0, due = 0;
    return (time, race, focus) => {
      const dt = Math.min(0.1, Math.max(0, time - before)); before = time; due += dt; const go = due > 0.05; if (go) due = 0;
      if (go && race?.running && focus) for (const r of race.racers) if (r.v > 14 && inside(DIRT, r.s) && !r.soil && Math.abs(r.x - focus.x) + Math.abs(r.z - focus.z) < 110) { const e = Math.random() < 0.5 ? 0.8 : -0.8, s = Math.sin(r.h), c = Math.cos(r.h); Object.assign(puffs[next], { x: r.x - s * 1.5 + c * e, y: r.y + 0.25, z: r.z - c * 1.5 - s * e, vx: s * r.v * 0.25 + (Math.random() - 0.5) * 2, vz: c * r.v * 0.25 + (Math.random() - 0.5) * 2, life: 1, size: (r.drift ? 1.25 : 0.8) * (0.8 + Math.random() * 0.4) }); next = (next + 1) % MAX; }
      let n = 0; for (const p of puffs) { if (p.life <= 0) continue; p.life -= dt * 1.3; p.x += p.vx * dt; p.z += p.vz * dt; p.y += dt * 1.1; const u = Math.max(0, p.life), k = p.size * (1.5 - u) * Math.min(1, u * 3); o.setMatrixAt(n++, m.makeScale(k, k * 0.8, k).setPosition(p.x, p.y, p.z)); }
      o.count = n; o.visible = n > 0; if (n) o.instanceMatrix.needsUpdate = true;
    };
  }

  function redwood(renderer) {
    seed = 23;
    const group = new T.Group(), { sun, follow } = makeSun(group, SUN, '#ffe7b8', 2.5, '#dcecff', '#94905a', 1.25), land = makeLand();
    const clouds = addSky(group); addLand(group, land);
    const time = addRoad(group, renderer); addWater(group, time);
    const place = addScenery(group, land, renderer), move = addMovers(group, place), gates = addGates(group), cattle = addCattle(group), dust = addDust(group), traffic = addTraffic(group, Track, 300); addBeams(group);
    const open = new T.Color(HAZE), deep = new T.Color('#c9cf9c'); let wood = 0;
    const update = (t, focus, race, lag = 0) => {
      time.value = t; clouds(t); move(t); traffic(race, lag, focus); gates(race, lag); cattle(race, lag, focus); dust(t, race, focus); if (!focus) return;
      follow(focus);
      // thinner air in the valley, green haze under the trees
      wood += (woods(focus.x, focus.z) - wood) * 0.05; const fog = group.parent?.fog; if (fog && group.visible) { fog.color.copy(open).lerp(deep, wood); fog.near = lerp(190, 60, wood); fog.far = lerp(1150, 620, wood); }
      for (const [m, clear, dense] of place.minor) { const reach = lerp(clear, dense, wood); const { center: c, radius } = m.geometry.boundingSphere; m.visible = Math.hypot(c.x - focus.x, c.z - focus.z) < radius + reach; }
    };
    update(0, pts[0]);
    return { group, sun, sky: HAZE, fog: [190, 1150], update };
  }
  World.sets.redwood = redwood;
}
