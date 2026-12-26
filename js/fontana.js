/* Inland Empire 500 as a place: the lost superspeedway at Fontana on a clear winter afternoon, with Mount San Antonio and the whole range white behind it;
   Route 66 with its neon and its giant orange, the groves under the mountains, the freeway with its warehouses, and the steel mill that stood there first.
   The course and everything that moves on it are in fontana-track.js, the shape of the mountains in fontana-range.js. Placement is by Track (s along the lap,
   d left of the centre) or map(x, y), as on the minimap: x east, y north. Seeded. */
World.sets.fontana = renderer => {
  const T = THREE, Track = globalThis.Track.course('fontana'), { pts, N, L, zones, alley, fontana } = Track, { JUMP, FREEWAY, FEEDER, TRIP, WIDE, mainline, ramp } = fontana, TAU = Math.PI * 2;
  const { Batch, trim, tiles, fit, LAST, shape, canvas, texture, makeSun, smooth, lerp, clamp01, decal, prism, hip } = World.tools;
  const SECTORS = 22, HAZE = '#f6d9bf', CONCRETE = '#d9d2c6', STEEL = '#8b5a45', RUST = '#a4553a', GLOW = '#ff8a2a';
  let seed = 66;
  const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; }, pick = list => list[Math.floor(rnd() * list.length)];
  const map = (x, y) => ({ x: -x, z: y }), inside = ([a, b], s) => s >= a && s <= b, col = c => new T.Color(c), group = new T.Group(), time = { value: 0 };
  function nearest(x, z) { let best = Infinity, hint = 0; for (let i = 0; i < N; i += 6) { const p = pts[i], q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < best) { best = q; hint = i; } } return Track.project(x, z, hint); }
  const kindAt = s => inside([3085, L], s) || s < 925 ? 'oval' : inside([1300, 1935], s) ? 'grove' : inside([1935, 2455], s) ? 'freeway' : inside([2455, 3085], s) ? 'mill' : 'street';
  /* The side ways, sample by sample */
  const lanes = alley.spans.map(a => { const list = []; pts.forEach((p, i) => { if (a.d[i] === a.d[i]) { const q = Track.point(p.s, a.d[i]); list.push({ x: q.x, z: q.z, y: q.y, h: p.h + a.turn[i], s: p.s, d: a.d[i], i, apart: alley.apart(i) }); } }); return list; }), [grove, pits] = lanes, allLanes = lanes.flat();
  const laneDist = (x, z) => { let best = 1e9, y = 0, joins = false; for (const p of allLanes) { const q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < best) { best = q; y = p.y; joins = !p.apart; } } return [Math.sqrt(best), y, joins]; };

  /* ---------- the freeway beyond the race: ours up to the pass and away to the south, and the other carriageway beside it ---------- */
  const FAR = 330, OURS = [-23, -10], OTHER = [-49, -31], road66 = [];
  for (let u = -FAR; u <= TRIP + FAR; u += 10) { const p = mainline(u, 0); road66.push({ ...p, u, free: u < FREEWAY.ramp - 34 || u > TRIP - FREEWAY.ramp + 34 }); }
  /* How far outside the freeway's roadways a place is, and how high they are there */
  function wayDist(x, z) {
    let best = 1e9, out = null; for (const p of road66) { const q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < best) { best = q; out = p; } }
    const d = (x - out.x) * Math.cos(out.h) - (z - out.z) * Math.sin(out.h), a = (x - out.x) * Math.sin(out.h) + (z - out.z) * Math.cos(out.h);
    return [Math.max(Math.abs(d - (OTHER[0] + (out.free ? OURS[1] : OTHER[1])) / 2) - ((out.free ? OURS[1] : OTHER[1]) - OTHER[0]) / 2, Math.abs(a) - 8), out.y];
  }
  /* The ramp that comes in from the left: how far a place is from its middle, how high it is there, and how far along */
  function rampDist(x, z) { let best = 1e9, k = 0; for (let i = 0; i < ramp.length; i += 2) { const p = ramp[i], q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < best) { best = q; k = i; } } return [Math.sqrt(best), ramp[k].y, k]; }
  const PORTAL = ramp.findIndex(p => { const q = Track.project(p.x, p.z, Track.at(1830).i); return q.d > q.half + 3; }), TAPER = FEEDER.beside + FEEDER.long + 14;

  /* ---------- light and sky: a clear afternoon after rain, the sun in the south-west ---------- */
  const LIGHT = new T.Vector3(0.62, 0.66, -0.5).normalize(), { sun, follow } = makeSun(group, LIGHT, '#ffdcae', 2.5, '#dcecff', '#c79f86', 1.25);
  {
    const sky = new T.Mesh(new T.SphereGeometry(1, 32, 20), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false, uniforms: { time, sun: { value: new T.Vector3(0.74, 0.42, -0.6).normalize() }, haze: { value: col(HAZE) } },
      vertexShader: 'varying vec3 v; void main(){ v = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 v; uniform float time; uniform vec3 sun, haze;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
        void main(){ vec3 n = normalize(v); float y = max(n.y, 0.), s = max(dot(n, sun), 0.);
          vec3 c = mix(haze, vec3(.45, .74, .93), smoothstep(.0, .26, y)); c = mix(c, vec3(.10, .40, .80), smoothstep(.2, .85, y));
          vec2 p = n.xz / (y + .12); float wisp = n2(vec2(p.x * .9 + p.y * .5 + time * .006, p.y * 3.2)) * .6 + n2(vec2(p.x * 2.4 + time * .01, p.y * 7.)) * .4;
          c = mix(c, mix(vec3(1., .80, .70), vec3(1., .96, .92), y * 2.), smoothstep(.56, .86, wisp) * smoothstep(.08, .3, y) * .75);
          c += vec3(1., .72, .38) * (.30 * pow(s, 9.) + .35 * pow(s, 60.)) + vec3(1., .95, .8) * smoothstep(.9968, .998, s);
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }));
    sky.frustumCulled = false; sky.renderOrder = LAST; sky.raycast = () => {}; group.add(sky);
  }

  /* ---------- the mountains ----------
     All of the horizon as it really lies round the speedway, drawn from the farthest ridge to the nearest behind everything else, `TALL` times as high as it is.
     One thing is not true: from Fontana, Cucamonga Peak and Ontario Peak hide nearly all of Mount San Antonio (Mount Baldy), which is behind them. Here the ridge
     between those two stands lower, and Baldy higher, so that it can be seen for what it is, the highest of them all */
  {
    const { cols, ranges, step, ground, data } = FontanaRange, raw = Uint8Array.from(atob(data), c => c.charCodeAt(0)), rows = ranges.length, TALL = 2.35, BALDY = [-31.2, 26];
    const P = new Float32Array(rows * cols * 3), H = new Float32Array(rows * cols * 2), M = new Float32Array(rows * cols * 3), real = new Float32Array(rows * cols * 3), n = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3();
    for (let k = 0, q = 0; k < rows; k++) for (let c = 0; c < cols; c++, q++) {
      const r = ranges[k], way = c * TAU / cols, deg = (c * 360 / cols + 180) % 360 - 180, m = raw[q] * step, off = (deg - BALDY[0]) / 8;
      let high = m - ground; high *= 1 + 0.5 * Math.exp(-(off ** 4) - ((r - BALDY[1]) / 4.5) ** 2); if (r < 21.5) high *= 1 - 0.42 * Math.exp(-(((deg + 32) / 6) ** 4));
      const far = 620 + 640 * (r - ranges[0]) / (ranges[rows - 1] - ranges[0]), y = far * TALL * (high / (r * 1000) - 0.0000675 * r);
      P.set([-Math.sin(way) * far, y, Math.cos(way) * far], q * 3); H.set([m + (high + ground - m) * 0.5, r], q * 2); real.set([-Math.sin(way) * r, high / 1000 * 1.7, Math.cos(way) * r], q * 3);
    }
    for (let k = 0, q = 0; k < rows; k++) for (let c = 0; c < cols; c++, q++) { const at = (k, c) => (Math.max(0, Math.min(rows - 1, k)) * cols + (c + cols) % cols) * 3; a.fromArray(real, at(k + 1, c)).sub(b.fromArray(real, at(k - 1, c))); n.fromArray(real, at(k, c + 1)).sub(b.fromArray(real, at(k, c - 1))); n.cross(a).normalize(); if (n.y < 0) n.negate(); M.set([n.x, n.y, n.z], q * 3); }
    const skin = new T.ShaderMaterial({ fog: false, depthWrite: false, side: T.DoubleSide, uniforms: { sun: { value: new T.Vector3(0.78, 0.42, -0.46).normalize() }, haze: { value: col(HAZE) } },
      vertexShader: 'attribute vec2 rise; varying vec3 n; varying vec2 m; varying vec3 q; void main(){ n = normal; m = rise; q = position; vec3 w = position + cameraPosition * vec3(.93, .97, .93); gl_Position = (projectionMatrix * viewMatrix * vec4(w, 1.)).xyww; }',
      fragmentShader: `varying vec3 n, q; varying vec2 m; uniform vec3 sun, haze;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
        void main(){ float way = atan(q.x, q.z) * 120.; vec2 g = vec2(way + m.x * .0016, m.x * .0035 + m.y);
          float rib = n2(g * vec2(1., .55)) - .5, fine = n2(g * vec2(3.1, 1.7) + 7.) - .5; vec3 k = normalize(n + vec3(rib * 1.05 + fine * .6, 0., fine * .35 - rib * .3));
          float lit = dot(k, sun), day = smoothstep(.12, .22, lit) * .55 + smoothstep(.42, .54, lit) * .45;
          vec3 brush = mix(vec3(.36, .27, .42), vec3(.86, .63, .38), day), rock = mix(vec3(.31, .28, .52), vec3(.93, .66, .52), day), snow = mix(vec3(.50, .58, .90), vec3(1., .965, .91), day);
          vec3 c = mix(brush, rock, smoothstep(900., 1700., m.x + rib * 500.)); float line = m.x + rib * 620. + fine * 420. + k.y * 260.; c = mix(c, snow, smoothstep(2080., 2220., line));
          float air = clamp(.10 + (m.y - 12.) * .0105 + .42 * smoothstep(1500., 350., m.x), .0, .82); c = mix(c, mix(vec3(.72, .68, .86), haze, smoothstep(1400., 500., m.x)), air);
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }` });
    const attributes = { position: new T.BufferAttribute(P, 3), normal: new T.BufferAttribute(M, 3), rise: new T.BufferAttribute(H, 2) }, PARTS = 12, each = cols / PARTS;
    for (let part = 0; part < PARTS; part++) {                    // what is behind the camera is left out
      const idx = [], g = new T.BufferGeometry(); for (const name in attributes) g.setAttribute(name, attributes[name]);
      for (let k = rows - 1; k > 0; k--) for (let c = part * each; c < (part + 1) * each; c++) { const d = (c + 1) % cols, q = [(k - 1) * cols + c, (k - 1) * cols + d, k * cols + c, k * cols + d]; if (q.some(v => P[v * 3 + 1] > 2)) idx.push(q[0], q[2], q[1], q[1], q[2], q[3]); }
      if (!idx.length) continue; g.setIndex(idx); const mesh = new T.Mesh(g, skin), mid = (part + 0.5) / PARTS * TAU, dir = new T.Vector3(-Math.sin(mid), 0, Math.cos(mid)), look = new T.Vector3(), all = idx.length;
      mesh.frustumCulled = false; mesh.renderOrder = LAST + 1; mesh.raycast = () => {}; mesh.onBeforeRender = (r, scene, camera) => { camera.getWorldDirection(look); const flat = Math.hypot(look.x, look.z), wide = Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.max(1, camera.aspect)) + 0.45; g.setDrawRange(0, flat > 0.6 && (look.x * dir.x + look.z * dir.z) / flat < Math.cos(Math.min(3.1, wide)) ? 0 : all); }; group.add(mesh);
    }
  }

  /* ---------- the lie of the land ---------- */
  const wave = (x, z) => 0.55 * Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.025 + 0.4) + 0.3 * Math.sin(x * 0.05 - z * 0.043) + 0.15 * Math.cos(x * 0.1 + z * 0.09);
  const land = (() => {
    const X0 = -720, Z0 = -640, CELL = 8, W = 232, H = 192, n = W * H, height = new Float32Array(n), seen = new Float32Array(n), dist = new Float32Array(n), at = new Float32Array(n), dirt = new Float32Array(n);
    for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q++) {
      const x = X0 + i * CELL, z = Z0 + j * CELL, p = nearest(x, z), D = p.dist - p.half, w = wave(x, z), oval = kindAt(p.s) === 'oval', [ld, ly, joins] = laneDist(x, z), [fd, fy] = wayDist(x, z), out = Math.max(0, z - 60);
      let y = 5.4 + 27 * smooth(60, 430, z) + 0.16 * Math.max(0, z - 430) + w * (0.5 + 2.2 * smooth(120, 520, out)) + Math.max(0, z - 560) * 0.12 * (1 + w);
      // the ground comes up to the road; outside the banking it falls away steeply behind the wall
      y = lerp(p.y - 0.4, y, smooth(oval ? 6 : 5, oval ? (p.d < 0 ? 26 : 12) : 46, D)); if (ld < 60) y = lerp(ly - 0.35, y, smooth(WIDE + 2, WIDE + 22, ld)); if (fd < 60) y = lerp(fy - 0.4, y, smooth(3, 40, fd) * 1);
      if (D < 3) y = p.y - 0.4; if (p.s > JUMP.lip - 6 && p.s < JUMP.far + 6 && D < 9) y = p.y - 6;
      const [rd, ry] = rampDist(x, z); if (rd < 40) y = lerp(ry - 0.4, y, smooth(FEEDER.wide + 2, FEEDER.wide + 13, rd));
      const tuck = Math.max(1 - smooth(0, 3, rd - FEEDER.wide), 1 - smooth(-3, 1.5, D), 1 - smooth(-3, 1.5, ld - WIDE), 1 - smooth(-2, 3, fd)); seen[q] = y; height[q] = y - 1.5 * tuck - (joins && ld < WIDE + 7 ? 1.2 : 0); dist[q] = Math.min(D, ld - WIDE, fd); at[q] = p.s; dirt[q] = D;
    }
    const y = (x, z) => { const fx = Math.max(0, Math.min(W - 1.001, (x - X0) / CELL)), fz = Math.max(0, Math.min(H - 1.001, (z - Z0) / CELL)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, q = j * W + i; return lerp(lerp(height[q], height[q + 1], u), lerp(height[q + W], height[q + W + 1], u), v); };
    return { X0, Z0, CELL, W, H, height, seen, dist, at, dirt, y };
  })();
  const INFIELD = (x, z) => { const X = -x, q = nearest(x, z); return X > -120 && kindAt(q.s) === 'oval' && q.d > 0 && q.dist < 175; }, WORKS = (x, z) => -x > -640 && -x < -170 && z > -290 && z < 95 && nearest(x, z).s > 2455 && nearest(x, z).s < 3130;
  {
    const { X0, Z0, CELL, W, H, height, seen, dist, at } = land, P = new Float32Array(W * H * 3), M = new Float32Array(W * H * 3), C = new Float32Array(W * H * 3), idx = [], c = new T.Color(), n = new T.Vector3();
    const [gold, sage, green, lawn, lime, soil, ash, sand, poppy] = ['#dcb768', '#a9a45a', '#7fae4a', '#5fae46', '#86c653', '#b98a5c', '#8c7468', '#e6cfa0', '#ff9a2e'].map(col);
    for (let q = 0; q < W * H; q++) {
      const i = q % W, j = (q - i) / W, x = X0 + i * CELL, z = Z0 + j * CELL, w = wave(x * 1.7 + 40, z * 1.7), s = at[q], kind = kindAt(s);
      P.set([x, height[q], z], q * 3); n.set(seen[q - (i > 0)] - seen[q + (i < W - 1)], 2 * CELL, seen[q - (j ? W : 0)] - seen[q + (j < H - 1 ? W : 0)]).normalize(); M.set([n.x, n.y, n.z], q * 3);
      c.copy(gold).lerp(sage, smooth(-0.3, 0.5, w)).lerp(green, 0.45 * smooth(0.1, 0.6, wave(x * 0.9, z * 0.9 + 70)));
      if (INFIELD(x, z)) c.copy(lawn).lerp(lime, (Math.floor((x + z * 0.35) / 24) & 1) * 0.6); else if (WORKS(x, z)) c.copy(ash).lerp(soil, smooth(-0.2, 0.6, w)); else if (kind === 'grove' && dist[q] < 150) c.copy(soil).lerp(green, 0.35 + 0.3 * w); else if (kind === 'freeway') c.lerp(sand, 0.5);
      if (z > 440 && kind !== 'oval') c.lerp(poppy, 0.75 * smooth(0.15, 0.5, wave(x * 2.3 + 9, z * 2.1)));      // California poppies on the foothills
      C.set([c.r, c.g, c.b], q * 3); if (!i || !j) continue;
      const quad = [q - W - 1, q - W, q - 1, q]; if (quad.every(k => land.dirt[k] < -4)) continue; idx.push(quad[0], quad[2], quad[1], quad[1], quad[2], quad[3]);
    }
    const g = new T.BufferGeometry(); for (const [name, data] of [['position', P], ['normal', M], ['color', C]]) g.setAttribute(name, new T.BufferAttribute(data, 3)); g.setIndex(idx);
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; tiles(group, m, 300);
    const X1 = X0 + (W - 1) * CELL, Z1 = Z0 + (H - 1) * CELL, rim = [[-1700, -1700, 1700, Z0], [-1700, Z0, X0, Z1], [X1, Z0, 1700, Z1]], flat = new T.BufferGeometry(), pos = [], ix = [];
    for (const [x0, z0, x1, z1] of rim) { const b = pos.length / 3; pos.push(x0, 3, z0, x1, 3, z0, x1, 3, z1, x0, 3, z1); ix.push(b, b + 2, b + 1, b, b + 3, b + 2); } flat.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); flat.setIndex(ix); flat.computeVertexNormals(); group.add(new T.Mesh(flat, new T.MeshLambertMaterial({ color: '#cdb06e' })));
  }

  /* ---------- lettering ---------- */
  const cells = {}, FONT = '"Overpass", "Arial Black", Arial, sans-serif', FUN = '"Lilita One", "Arial Black", Arial, sans-serif';
  const print = texture(canvas(2048, 2048, g => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const cell = (name, x, y, w, h, draw) => { cells[name] = [x, y, w, h]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(w, h); g.restore(); };
    const fill = (c, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); }, say = (text, x, y, size, c, wide, font = FUN) => { g.font = `900 ${size}px ${font}`; g.fillStyle = c; g.fillText(text, x, y, wide); };
    const check = (x, y, w, h, n) => { for (let i = 0; i < w / n; i++) for (let j = 0; j < h / n; j++) { g.fillStyle = (i + j) % 2 ? '#ffffff' : '#1b1b28'; g.fillRect(x + i * n, y + j * n, n, n); } };
    cell('start', 0, 0, 2048, 224, (w, h) => { const f = g.createLinearGradient(0, 0, w, 0); f.addColorStop(0, '#c8202f'); f.addColorStop(0.5, '#ef5a24'); f.addColorStop(1, '#f7a823'); g.fillStyle = f; g.fillRect(0, 0, w, h); check(0, 0, 200, h, 28); check(w - 196, 0, 200, h, 28); g.lineJoin = 'round'; g.lineWidth = 20; g.strokeStyle = '#54101c'; g.font = `900 150px ${FUN}`; g.strokeText('INLAND EMPIRE 500', w / 2, h / 2 + 8, w - 460); say('INLAND EMPIRE 500', w / 2, h / 2 + 8, 150, '#ffffff', w - 460); });
    const green = (name, x, lines) => cell(name, x, 224, 512, 256, (w, h) => { fill('#f4fff8', w, h); g.fillStyle = '#0b7a4b'; g.beginPath(); g.roundRect(9, 9, w - 18, h - 18, 22); g.fill(); lines.forEach(([t, size], i) => say(t, w / 2, h * (i + 0.5) / lines.length + (i ? -8 : 10), size, '#ffffff', w - 50, FONT)); });
    green('i15', 0, [['15  SOUTH', 92], ['San Diego', 78]]); green('i10', 512, [['10  WEST', 92], ['Los Angeles', 78]]); green('millrd', 1024, [['Steel Mill Rd', 78], ['EXIT ONLY ↙', 62]]); green('pass', 1536, [['Cajon Pass', 84], ['chains, maybe', 56]]);
    cell('shield', 0, 480, 256, 256, (w, h) => { fill('#2a2433', w, h); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(128, 14); g.bezierCurveTo(160, 40, 200, 34, 226, 22); g.bezierCurveTo(250, 80, 244, 180, 128, 244); g.bezierCurveTo(12, 180, 6, 80, 30, 22); g.bezierCurveTo(56, 34, 96, 40, 128, 14); g.fill(); say('ROUTE', 128, 74, 40, '#1b1b28', 170, FONT); g.fillRect(28, 96, 200, 7); say('66', 128, 160, 118, '#1b1b28', 170, FONT); });
    cell('board', 256, 480, 512, 256, (w, h) => { fill('#14131f', w, h); say('LAP  1', w / 2, 56, 58, '#ffb13a', w, FONT); [['1', '#ff5f4a'], ['5', '#ffd23a'], ['9', '#6be07a']].forEach(([t, c], i) => say('P' + (i + 1) + '  ' + '●'.repeat(5 - i), w / 2, 120 + i * 48, 40, c, w - 60, FONT)); });
    cell('turn4', 768, 480, 512, 128, (w, h) => { fill('#ffffff', w, h); check(0, 0, 96, h, 16); say('TURN 4', w / 2 + 40, h / 2 + 4, 92, '#c8202f', w - 130); });
    cell('closed', 1280, 480, 512, 128, (w, h) => { fill('#ff9a2e', w, h); say('TURN 3 CLOSED', w / 2, h / 2 + 4, 66, '#2a2433', w - 40, FONT); });
    cell('detour', 768, 608, 512, 128, (w, h) => { fill('#ff9a2e', w, h); say('DETOUR  66  ➜', w / 2, h / 2 + 4, 72, '#2a2433', w - 40, FONT); });
    cell('leap', 0, 1932, 682, 116, (w, h) => { fill('#2a2433', w, h); say('LEAP THE STEEL', w / 2, 46, 70, '#ffb13a', w - 40); say('▲  flat out, no brakes  ▲', w / 2, 92, 34, '#ffffff', w - 40, FONT); });
    cell('groverd', 700, 1932, 340, 116, (w, h) => { fill('#fff3d8', w, h); g.fillStyle = '#c8502a'; g.fillRect(8, 8, w - 16, h - 16); say('← GROVE RD', w / 2, 60, 56, '#fff3d8', w - 40); });
    cell('pitrd', 1050, 1932, 340, 116, (w, h) => { fill('#ffffff', w, h); g.fillStyle = '#1f58b8'; g.fillRect(8, 8, w - 16, h - 16); say('← PIT ROAD', w / 2, 60, 56, '#ffffff', w - 40); });
    cell('merge', 1792, 480, 256, 128, (w, h) => { fill('#1b1b28', w, h); g.fillStyle = '#ffc31f'; g.fillRect(6, 6, w - 12, h - 12); say('TRAFFIC', w / 2, 40, 44, '#1b1b28', w - 30, FONT); say('MERGES  ↘', w / 2, 90, 44, '#1b1b28', w - 30, FONT); });
    cell('works', 1280, 608, 768, 128, (w, h) => { fill('#3a2a2c', w, h); say('INLAND STEEL WORKS · EST. 1942', w / 2, h / 2 + 4, 62, '#ffb46a', w - 50, FONT); });
    // hand-painted signs along Route 66
    const neon = [['BIG ORANGE', 'ice cold juice', '#ff8a1f', '#fff3d0'], ['PALM & PINE', 'MOTEL · POOL', '#0f8f9a', '#ffe27a'], ["DOT'S DINER", 'open since breakfast', '#d92f4a', '#fff6e0'], ['LAST GAS', "'til the next gas", '#2f58b8', '#ffd23a'], ['BALDY BOWL', '12 lanes · pie', '#7a3fb0', '#ffe9a0'], ['LOWRIDER CLUB', 'slow is smooth', '#b01f5a', '#ffe27a'], ['TACOS 24H', 'and at noon', '#1f8f4a', '#fff3b0'], ['MUFFLER KING', 'shhh', '#35354a', '#ffb13a']];
    neon.forEach(([a, b, c, d], i) => cell('neon' + i, (i % 4) * 512, 736 + Math.floor(i / 4) * 256, 512, 256, (w, h) => { fill('#fff8ea', w, h); g.fillStyle = c; g.beginPath(); g.roundRect(12, 12, w - 24, h - 24, 40); g.fill(); g.strokeStyle = d; g.lineWidth = 7; g.beginPath(); g.roundRect(26, 26, w - 52, h - 52, 30); g.stroke(); say(a, w / 2, 106, 92, d, w - 84); say(b, w / 2, 186, 46, '#ffffff', w - 100); }));
    // billboards; the first is an orange crate label
    cell('ad0', 0, 1248, 683, 342, (w, h) => { const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#2f7fd0'); f.addColorStop(0.6, '#ffd9a0'); g.fillStyle = f; g.fillRect(0, 0, w, h); g.fillStyle = '#7a6fb0'; g.beginPath(); g.moveTo(0, 230); g.lineTo(140, 120); g.lineTo(230, 170); g.lineTo(350, 50); g.lineTo(470, 160); g.lineTo(560, 110); g.lineTo(w, 220); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(350, 50); g.lineTo(292, 104); g.lineTo(330, 96); g.lineTo(356, 118); g.lineTo(382, 92); g.lineTo(412, 106); g.fill(); g.fillStyle = '#2f8f3f'; g.fillRect(0, 226, w, h); for (let i = 0; i < 5; i++) { g.fillStyle = '#ff8a1f'; g.beginPath(); g.arc(90 + i * 126, 276, 52, 0, 7); g.fill(); g.fillStyle = '#ffc06a'; g.beginPath(); g.arc(74 + i * 126, 258, 14, 0, 7); g.fill(); } g.lineWidth = 16; g.lineJoin = 'round'; g.strokeStyle = '#7a1f2a'; g.font = `900 104px ${FUN}`; g.strokeText('BALDY BRAND', w / 2, 172, w - 50); say('BALDY BRAND', w / 2, 172, 104, '#ffe27a', w - 50); });
    [['BOXES! BOXES! BOXES!', 'your warehouse is lonely', '#1f6fd0', '#ffffff'], ['SPLIT-LANE LAWYERS', 'we merge so you can', '#ffd23a', '#c8202f'], ['SANTA ANA WIGS', 'they stay on. mostly.', '#e8488a', '#fff3d0'], ['MOLTEN MOCHA', 'coffee at 2,800 degrees', '#5a2f22', '#ffb13a'], ['JERKY, FINALLY', 'next exit, forever', '#c8502a', '#ffe9b0']].forEach(([a, b, c, d], i) => cell('ad' + (i + 1), ((i + 1) % 3) * 683, 1248 + Math.floor((i + 1) / 3) * 342, 682, 342, (w, h) => { fill(c, w, h); g.fillStyle = 'rgba(255,255,255,.12)'; for (let k = 0; k < 7; k++) { g.beginPath(); g.moveTo(k * 130 - 80, h); g.lineTo(k * 130, 0); g.lineTo(k * 130 + 50, 0); g.lineTo(k * 130 - 30, h); g.fill(); } say(a, w / 2, 140, 108, d, w - 60); say(b, w / 2, 250, 50, '#ffffff', w - 90, FONT); g.strokeStyle = '#ffffff'; g.lineWidth = 16; g.strokeRect(0, 0, w, h); }));
  }), renderer);
  class Quads {
    constructor() { this.pos = []; this.uv = []; this.idx = []; }
    /* Centre, heading of somebody looking straight at it, size, corners in the texture */
    add(x, y, z, h, w, tall, [u0, v0, u1, v1]) { const b = this.pos.length / 3, rx = -Math.cos(h) * w / 2, rz = Math.sin(h) * w / 2; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.pos.push(x + rx * u, y + v * tall / 2, z + rz * u); this.uv.push(u < 0 ? u0 : u1, v < 0 ? v0 : v1); } this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    mesh(material) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2)); g.setIndex(this.idx); g.computeVertexNormals(); return new T.Mesh(g, material); }
  }
  const signs = new Quads(), sign = (x, y, z, h, w, tall, name) => { const [cx, cy, cw, ch] = cells[name]; signs.add(x, y, z, h, w, tall, [(cx + 2) / 2048, 1 - (cy + ch - 2) / 2048, (cx + cw - 2) / 2048, 1 - (cy + 2) / 2048]); };

  /* ---------- the road ---------- */
  /* Where the left edge of the ramp is once it runs beside the freeway: it closes in until there is only the freeway */
  const rampEdge = s => lerp(FEEDER.out + FEEDER.wide, Track.at(s).half + 0.2, smooth(FEEDER.beside + 8, TAPER, s));
  /* A strip along the lap; across(c, s) gives its left and right edge, up(s, d) how much it is raised */
  const strip = (o, s0, s1, across, lift, cols, uvAt, step = L / N) => {
    const stops = [s0]; for (let i = Math.ceil(s0 / step + 1e-6); i * step < s1 - 1e-6; i++) stops.push(i * step); stops.push(s1); const row = cols + 1, base = o.pos.length / 3;
    stops.forEach((s, r) => { const c = Track.at(s), [d1, d0] = across(c, s), cos = Math.cos(c.h), sin = Math.sin(c.h), t = fontana.bank(s);
      for (let k = 0; k <= cols; k++) { const f = k / cols, d = lerp(d1, d0, f), y = c.y + Track.rise(s, d) + lift; o.pos.push(c.x + cos * d, y, c.z - sin * d); o.nor.push(cos * t, 1, -sin * t); o.uv.push(...uvAt(f, s, (s - s0) / (s1 - s0))); if (r && k) { const q = base + r * row + k; o.idx.push(q - row - 1, q - row, q - 1, q - 1, q - row, q); } } });
  };
  function stripMesh(make, material, shadow = true) {
    const o = { pos: [], nor: [], uv: [], idx: [] }; make(o); const g = new T.BufferGeometry(); for (const [name, data, n] of [['position', o.pos, 3], ['normal', o.nor, 3], ['uv', o.uv, 2]]) g.setAttribute(name, new T.Float32BufferAttribute(data, n)); g.setIndex(o.idx); g.normalizeNormals();
    const m = new T.Mesh(g, material); m.receiveShadow = shadow; group.add(m); return m;
  }
  const HALVES = { oval: 19, street: 14.3, grove: 13, freeway: 22, mill: 13.3 };
  const surface = kind => texture(canvas(1024, 1024, (g, w, h) => {      // as wide as the road there, 24 m long
    const half = HALVES[kind], m = w / half / 2, box = (d0, d1, y0, y1, c) => { g.fillStyle = c; g.fillRect((half - d1) * m, y0 * h, (d1 - d0) * m, (y1 - y0) * h); };
    g.fillStyle = { oval: '#918c95', street: '#8f8a94', grove: '#9a9296', freeway: '#c6beb5', mill: '#85777a' }[kind]; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4200; i++) { g.fillStyle = i % 2 ? 'rgba(255,240,220,.07)' : 'rgba(30,20,40,.07)'; g.fillRect(rnd(0, w), rnd(0, h - 6), rnd(2, 6), rnd(2, 6)); }
    const line = (d, c, wide = 0.17) => box(d - wide, d + wide, 0, 1, c), dash = (d, c = '#fffdf6') => { for (const y of [0.05, 0.55]) box(d - 0.18, d + 0.18, y, y + 0.22, c); }, WHITE = '#fffdf6', YELLOW = '#ffc31f';
    if (kind === 'oval') {                                         // old asphalt: seams between the paving lanes, dark grooves where everybody ran, tar on the cracks
      for (const d of [-11, -3.5, 4.5, 11.5]) { const f = g.createLinearGradient((half - d - 3) * m, 0, (half - d + 3) * m, 0); f.addColorStop(0, 'rgba(34,26,40,0)'); f.addColorStop(0.5, 'rgba(34,26,40,.26)'); f.addColorStop(1, 'rgba(34,26,40,0)'); g.fillStyle = f; g.fillRect((half - d - 3) * m, 0, 6 * m, h); }
      for (const d of [-14.6, -7.3, 0, 7.3]) line(d, '#6a6570', 0.07); for (let i = 0; i < 4; i++) { g.strokeStyle = 'rgba(60,52,66,.4)'; g.lineWidth = 4; g.beginPath(); let x = rnd(80, w - 80), y = rnd(0, h * 0.7); g.moveTo(x, y); for (let k = 0; k < 4; k++) g.lineTo(x += rnd(-14, 14), y += rnd(20, 60)); g.stroke(); }
      line(half - 1.5, WHITE, 0.22); line(half - 2.1, YELLOW, 0.2); line(-half + 1.1, WHITE, 0.2);
    }
    if (kind === 'street' || kind === 'grove') { line(0.34, YELLOW); line(-0.34, YELLOW); for (const e of [-1, 1]) line(e * (half - 1.3), WHITE); if (kind === 'street') for (const e of [-1, 1]) dash(e * 6.7); }
    if (kind === 'freeway') { for (const d of [-13.2, -6.6, 0, 6.6, 13.2]) dash(d); line(half - 1, YELLOW, 0.22); line(-half + 1, WHITE, 0.22); for (let i = 0; i < 6; i++) box(-half, half, i / 6, i / 6 + 0.004, 'rgba(80,70,70,.45)'); for (const d of [-16.5, -9.9, -3.3, 3.3, 9.9, 16.5]) box(d - 1.2, d + 1.2, 0, 1, 'rgba(70,60,60,.10)'); }
    if (kind === 'mill') { for (let i = 0; i < 4; i++) for (let d = -half; d < half; d += half / 2) { box(d, d + half / 2, i / 4, i / 4 + 0.006, '#453c40'); box(d - 0.05, d + 0.05, 0, 1, '#453c40'); if ((i + Math.round(d)) % 3 === 0) box(d + 0.3, d + half / 2 - 0.3, i / 4 + 0.02, i / 4 + 0.23, 'rgba(190,90,50,.13)'); } for (const e of [-1, 1]) for (let i = 0; i < 12; i++) box(Math.min(e * (half - 1.1), e * half), Math.max(e * (half - 1.1), e * half), i / 12, (i + 1) / 12, i % 2 ? '#ffc31f' : '#2a2433'); }
  }), renderer, true);
  {
    const skins = {}, skin = kind => (skins[kind] ||= new T.MeshLambertMaterial({ map: surface(kind) })), full = p => [p.half + 0.05, -p.half - 0.05];
    for (const [kind, a, b] of [['oval', 0, 925], ['street', 925, 1300], ['grove', 1300, 1935], ['freeway', 1935, 2455], ['mill', 2455, JUMP.lip], ['mill', JUMP.far, 3085], ['oval', 3085, L]]) for (let s = a; s < b - 1; s += 180) stripMesh(o => strip(o, s, Math.min(b, s + 180), full, 0, 8, (f, q) => [f, q / 24]), skin(kind));
    const chequer = texture(canvas(1024, 192, (g, w, h) => { for (let i = 0; i < 24; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#ffffff' : '#1b1b28'; g.fillRect(i * w / 24, j * h / 4, w / 24 + 1, h / 4 + 1); } }), renderer);
    stripMesh(o => strip(o, 0, 6, full, 0.03, 6, (f, s, t) => [f, t]), new T.MeshLambertMaterial({ map: chequer, ...decal }));
    { // the ramp: yellow and black from wall to wall, arrows up the middle, and a hot edge
      const ramp = texture(canvas(1024, 768, (g, w, h) => { g.fillStyle = '#ffc31f'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a2433'; for (let k = -12; k < 24; k += 2) { g.beginPath(); g.moveTo(k * 64, h); g.lineTo(k * 64 + 64, h); g.lineTo(k * 64 + 64 + h, 0); g.lineTo(k * 64 + h, 0); g.fill(); } g.fillStyle = '#5a4a50'; g.fillRect(190, 0, w - 380, h); for (const x of [340, 684]) for (let k = 0; k < 3; k++) { const y = 90 + k * 230; g.fillStyle = k ? '#ffc31f' : '#ff7a1f'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 120, y + 110); g.lineTo(x + 120, y + 180); g.lineTo(x, y + 70); g.lineTo(x - 120, y + 180); g.lineTo(x - 120, y + 110); g.fill(); } g.fillStyle = '#fff3c0'; g.fillRect(0, 0, w, 30); }), renderer);
      stripMesh(o => strip(o, JUMP.ramp, JUMP.lip, full, 0.03, 8, (f, s, t) => [f, t], 2), new T.MeshLambertMaterial({ map: ramp, emissive: '#ffffff', emissiveMap: ramp, emissiveIntensity: 0.25, ...decal }));
      const land = texture(canvas(1024, 64, (g, w, h) => { for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? '#ffc31f' : '#2a2433'; g.fillRect(i * w / 24, 0, w / 24 + 1, h); } }), renderer); stripMesh(o => strip(o, JUMP.far, JUMP.far + 2.4, full, 0.03, 8, (f, s, t) => [f, t]), new T.MeshLambertMaterial({ map: land, ...decal }));
    }
    { // the shield painted on the road
      const [x, y, w, h] = cells.shield, uv = (f, t) => [(x + 16 + f * (w - 32)) / 2048, 1 - (y + h - 14 - t * (h - 28)) / 2048], mask = texture(canvas(256, 256, g => { g.drawImage(print.image, x, y, w, h, 0, 0, 256, 256); const d = g.getImageData(0, 0, 256, 256); for (let i = 0; i < d.data.length; i += 4) d.data[i + 3] = d.data[i] > 150 ? 235 : 0; g.putImageData(d, 0, 0); }), renderer);
      stripMesh(o => { for (const s of [985, 1100, 1215]) strip(o, s, s + 13, () => [4.6 + 3.6, 4.6 - 3.6], 0.03, 2, (f, q, t) => [f, t]); }, new T.MeshLambertMaterial({ map: mask, transparent: true, ...decal }));
    }
    const strips = wide => new T.ShaderMaterial({ uniforms: { time, wide: { value: wide } }, transparent: true, depthWrite: false, ...decal, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 v; uniform float time, wide; void main(){ vec2 p = (v - .5) * vec2(wide * 2., 7.), q = abs(p) - vec2(wide - .8, 2.7); float edge = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .7, aa = fwidth(edge) + .02, each = (wide - .6) * 2. / floor((wide - .6) / 2.7); p.x = mod(p.x + wide - .6, each) - each / 2.;      // arrows side by side
        float c = (p.y + abs(p.x) * .8 + 2.6) / 2.1, saw = abs(fract(c) - .5), w = fwidth(c) + .02, chev = smoothstep(.27 + w, .27 - w, saw) * step(abs(p.x), 2.55) * step(0., c) * step(c, 3.), beat = .5 + .5 * sin(time * 5. - floor(c) * 1.5);
        vec3 col = mix(vec3(.78, .02, .16), vec3(.95, .10, .02), v.y); col = mix(col, mix(vec3(1., .62, .05), vec3(1., .95, .4), beat), chev); col = mix(col, vec3(1., .97, .85), smoothstep(-.32 - aa, -.32 + aa, edge)); gl_FragColor = vec4(col, 1. - smoothstep(-aa, aa, edge));
        #include <colorspace_fragment>
      }` });
    for (const broad of [false, true]) { const list = Track.pads.filter(p => p.wide > 3.4 === broad); stripMesh(o => list.forEach(p => strip(o, p.s - 3.5, p.s + 3.5, () => [p.d + p.wide, p.d - p.wide], 0.06, broad ? 6 : 3, (f, s, t) => [f, t])), strips(broad ? list[0].wide : 3.4), false); }
    // the dirt road through the groves, and pit road
    const dirt = texture(canvas(256, 256, (g, w, h) => { g.fillStyle = '#cf9f68'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = pick(['#dcb07a', '#bd8b56', '#c69660', '#e6bf8c']); g.fillRect(rnd(0, w), rnd(0, h), rnd(3, 9), rnd(2, 5)); } for (const x of [64, 192]) { g.fillStyle = 'rgba(130,84,50,.4)'; g.fillRect(x - 16, 0, 32, h); } }), renderer, true);
    const pit = texture(canvas(256, 256, (g, w, h) => { g.fillStyle = '#c9c4be'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.12)' : 'rgba(60,50,60,.1)'; g.fillRect(rnd(0, w), rnd(0, h), rnd(3, 8), rnd(2, 5)); } g.fillStyle = '#fffdf6'; g.fillRect(8, 0, 6, h); g.fillRect(w - 14, 0, 6, h); g.fillStyle = 'rgba(60,50,60,.4)'; g.fillRect(0, 0, w, 3); }), renderer, true);
    lanes.forEach((lane, k) => stripMesh(o => lane.forEach((p, i) => { for (const e of [1, -1]) { let x = p.x + Math.cos(p.h) * (WIDE + 0.1) * e, z = p.z - Math.sin(p.h) * (WIDE + 0.1) * e; const q = Track.project(x, z, p.i), on = !p.apart && (e < 0 || q.d < q.half - 0.3); let y = p.apart ? p.y + 0.02 : q.y; if (on) { const c = Track.point(q.s, q.half - 0.3); x = c.x; z = c.z; y = c.y - 0.06; } o.pos.push(x, y, z); o.nor.push(0, 1, 0); o.uv.push(e > 0 ? 0 : 1, p.s / 10); } if (i) { const q = i * 2; o.idx.push(q - 2, q - 1, q, q, q - 1, q + 1); } }), new T.MeshLambertMaterial({ map: k ? pit : dirt })));
    // the freeway where the race isn't
    const slab = texture(canvas(256, 512, (g, w, h) => { g.fillStyle = '#b3aca4'; g.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { g.fillStyle = i % 2 ? 'rgba(255,240,220,.08)' : 'rgba(30,20,40,.07)'; g.fillRect(rnd(0, w), rnd(0, h), 4, 5); } g.fillStyle = '#fffdf6'; g.fillRect(8, 0, 4, h); g.fillRect(w - 12, 0, 4, h); for (const y of [0.05, 0.55]) g.fillRect(w / 2 - 2, y * h, 4, 0.22 * h); g.fillStyle = 'rgba(80,70,70,.4)'; for (let i = 0; i < 6; i++) g.fillRect(0, i * h / 6, w, 2); }), renderer, true);
    stripMesh(o => { for (const [[a, b], list] of [[OTHER, road66], [OURS, road66.filter(p => p.u < FREEWAY.ramp + 6)], [OURS, road66.filter(p => p.u > TRIP - FREEWAY.ramp - 6)]]) { const base = o.pos.length / 3; list.forEach((p, i) => { for (const d of [b, a]) { const x = p.x + Math.cos(p.h) * d, z = p.z - Math.sin(p.h) * d, q = nearest(x, z), under = a === OURS[0] ? 1 - smooth(q.half - 1, q.half + 4, q.dist) : 0; o.pos.push(x, lerp(p.y, q.y - 0.35, under), z); o.nor.push(0, 1, 0); o.uv.push(d === b ? 0 : 1, p.u / 24); } if (i) { const q = base + i * 2; o.idx.push(q - 2, q - 1, q, q, q - 1, q + 1); } }); }       const base = o.pos.length / 3; let rows = 0; const row = (a, b, v) => { for (const [p, u] of [[a, 0], [b, 1]]) { o.pos.push(p.x, p.y, p.z); o.nor.push(0, 1, 0); o.uv.push(u, v / 24); } if (rows++) { const q = base + rows * 2 - 2; o.idx.push(q - 2, q - 1, q, q, q - 1, q + 1); } };      // the ramp
      ramp.forEach((p, i) => { if (i % 3 === 0 && i < ramp.length - 2) { const P = d => ({ x: p.x + Math.cos(p.h) * d, y: p.y, z: p.z - Math.sin(p.h) * d }); row(P(FEEDER.wide), P(-FEEDER.wide), i); } });
      for (let s = FEEDER.beside; s <= TAPER; s += 4) { const c = Track.at(s), P = d => { const p = Track.point(s, d); return { x: p.x, y: c.y - 0.03, z: p.z }; }; row(P(rampEdge(s)), P(s > FEEDER.beside ? c.half - 0.6 : FEEDER.out - FEEDER.wide), s - FEEDER.beside + ramp.length); }
    }, new T.MeshLambertMaterial({ map: slab }));
  }

  /* ---------- collectors ---------- */
  const sectorOf = s => Math.floor(Track.mod(s, L) / L * SECTORS) % SECTORS, make = () => Array.from({ length: SECTORS }, () => new Batch()), near = make(), far = make(), bright = make(), minor = make(), at = (list, s) => list[sectorOf(s)];
  const tint = new T.Color(), shade = (a, b) => tint.setScalar(rnd(a, b)), up = new T.Vector3(0, 1, 0), va = new T.Vector3(), vb = new T.Vector3();
  function bar(b, c, A, B, r, r2 = r) { va.set(...A); vb.set(...B); const mid = [0, 1, 2].map(i => (A[i] + B[i]) / 2), long = va.distanceTo(vb), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(up, vb.sub(va).normalize())); return b.box(c, mid, [r, long, r2], [e.x, e.y, e.z]); }
  const taken = [], free = (x, z, r) => !taken.some(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 < (q[2] + r) ** 2), claim = (x, z, r) => taken.push([x, z, r]);
  /* Clear of the lap, the side ways and the freeway by `gap` metres, for something r metres round */
  const clear = (x, z, r, gap = 3) => { const q = nearest(x, z); return q.dist > q.half + r + gap && !(q.d > 0 && inside([FEEDER.beside - 4, TAPER + 4], q.s) && q.d < rampEdge(Math.max(q.s, FEEDER.beside)) + r + 1.4) && laneDist(x, z)[0] > WIDE + r + 1.4 && wayDist(x, z)[0] > r + 1.5 && rampDist(x, z)[0] > FEEDER.wide + r + 1.4; };
  const local = (list, s, d, make, turn = 0) => { const p = Track.point(s, d), b = new Batch(); make(b); at(list, s).stamp(b, p.x, p.y, p.z, p.h + turn); return p; };

  /* ---------- walls, kerbs, rails: [out, up, colour] from the edge of the road outwards ---------- */
  const EDGES = {
    wall: [[0, -0.1, '#f7f3ea'], [0, 0.75, '#c8202f'], [0, 1.05, '#f7f3ea'], [0.6, 1.05, '#cfc8bc'], [0.6, -0.6, '#c9b070'], [3, -1.6]], inner: [[0, -0.1, '#f7f3ea'], [0, 0.5, '#ffffff'], [0.45, 0.5, '#d9d2c6'], [0.45, -0.6]],
    street: [[0, -0.1, '#a89c92'], [0, 0.6, '#efe6d8'], [0.5, 0.6, '#a89c92'], [0.5, 0.12, '#d9cbb8'], [4.4, 0.12, '#b8aa98'], [4.4, -1.4]], grove: [[0, -0.1, '#ffffff'], [0, 0.8, '#ffffff'], [0.3, 0.8, '#d8cfc4'], [0.3, -1]],
    freeway: [[0, -0.1, '#c9c1b6'], [0.3, 0.35, '#e6ded2'], [0.42, 1.05, '#f2ebe0'], [0.75, 1.05, '#c9c1b6'], [0.95, -0.8]], mill: [[0, -0.1, '#2a2433'], [0, 0.95, '#ffc31f'], [0.4, 0.95, '#4a3f44'], [0.4, -0.9]],
    lane: [[0, -0.1, '#f2e7d4'], [0, 0.75, '#ffffff'], [0.3, 0.75, '#cdbfa8'], [0.3, -1]], flush: [[-0.6, 0.02, '#ff8a1f'], [-0.6, 0.05, '#ff8a1f'], [0.1, 0.05, '#ff8a1f'], [0.1, -0.3]],
  };
  const face = new T.Color(), mouth = (i, side) => { if (side < 0) return false; const d = alley.d[i]; return d === d && d + WIDE > pts[i].half + 0.3 && d - WIDE < pts[i].half + 1; };
  /* Where the freeway's own lanes run into ours or out of it, there is only a painted line and cones */
  const door = (p, side) => { if (side > 0) return inside([FEEDER.beside + 6, TAPER - 5], p.s); if (!inside([1900, 2480], p.s)) return false; const q = Track.point(p.s, -p.half); return road66.some(o => { if (!(o.u < FREEWAY.ramp + 4 || o.u > TRIP - FREEWAY.ramp - 4)) return false; const a = (q.x - o.x) * Math.sin(o.h) + (q.z - o.z) * Math.cos(o.h), d = (q.x - o.x) * Math.cos(o.h) - (q.z - o.z) * Math.sin(o.h); return Math.abs(a) < 6 && d > OURS[0] + 0.6 && d < OURS[1] - 0.6; }); };
  /* Whether traffic comes over a place at the edge of the road, on its way in or out: no cone there */
  const driven = (s, d) => { const q = Track.point(s, d); return d > 0 ? s < TAPER - 9 : road66.some(o => { const m = mainline(o.u, FREEWAY.lanes[0]), a = (q.x - m.x) * Math.sin(m.h) + (q.z - m.z) * Math.cos(m.h), b = (q.x - m.x) * Math.cos(m.h) - (q.z - m.z) * Math.sin(m.h); return Math.abs(a) < 6 && Math.abs(b) < 2.7; }); };
  function edging(b, ends, off, side, form, i) {
    for (let k = 0; k + 1 < form.length; k++) {
      const [d0, y0, c] = form[k], [d1, y1] = form[k + 1], len = Math.hypot(d1 - d0, y1 - y0), nd = -(y1 - y0) / len * side, ny = (d1 - d0) / len, q = b.size; face.set(c);
      if (form === EDGES.wall && k === 1) face.set(['#c8202f', '#ffc31f', '#1f58b8'][Math.floor(i / 12) % 3]); else if (form === EDGES.inner && k === 0) face.set(i % 8 < 4 ? '#f7f3ea' : '#1f58b8'); else if (form === EDGES.mill && k === 0 && i % 4 > 1) face.set('#ffc31f'); else if (form === EDGES.flush && i % 2) face.set('#ffffff'); else face.multiplyScalar(i % 4 < 2 ? 1 : 0.93);
      for (const p of ends) { const cs = Math.cos(p.h), sn = Math.sin(p.h), e = off(p); for (const [d, y] of [[(e + d0) * side, y0], [(e + d1) * side, y1]]) b.vertex(p.x + cs * d, p.y + (p.d === undefined ? Track.rise(p.s, e * side) : 0) + y, p.z - sn * d, cs * nd, ny, -sn * nd, face); }
      if (side > 0) b.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); else b.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
  }
  for (let i = 0; i < N; i++) for (const side of [1, -1]) { const p = pts[i], kind = kindAt(p.s); if (mouth(i, side) || p.s > JUMP.lip - 2 && p.s < JUMP.far) continue; const d = alley.d[i]; let form = door(p, side) ? EDGES.flush : kind === 'oval' ? (side < 0 ? EDGES.wall : EDGES.inner) : EDGES[kind]; if (form === EDGES.street && side > 0 && d === d) form = form.slice(0, 4); edging(at(near, p.s), [p, pts[(i + 1) % N]], q => q.half, side, form, i); if (form === EDGES.flush && i % 3 === 0 && !driven(p.s, side * (p.half + 0.4))) local(near, p.s, side * (p.half + 0.4), b => b.cyl('#ff6a1f', [0, 0.45, 0], 0.32, 0.95, { top: 0.15, sides: 7 }).cyl('#ffffff', [0, 0.5, 0], 0.25, 0.22, { top: 0.8, sides: 7 })); }
  for (const lane of lanes) for (let i = 1; i < lane.length; i++) if (lane[i].apart) for (const side of [1, -1]) edging(at(near, lane[i].s), [lane[i - 1], lane[i]], () => WIDE, side, EDGES.lane, i);
  { // the ramp from the left: its walls, and the tunnel under the road from the groves that it comes out of
    const edge = (p, d, h = p.h) => ({ x: p.x + Math.cos(p.h) * d, z: p.z - Math.sin(p.h) * d, y: p.y, h, s: Track.project(p.x, p.z, Track.at(2000).i).s, d: 0 }), W = FEEDER.wide, open = ramp.slice(PORTAL).filter((_, i, all) => i % 4 === 0 || i === all.length - 1);
    const left = open.map(p => edge(p, W)), right = open.map(p => edge(p, -W)); for (let s = FEEDER.beside + 4; s <= TAPER; s += 4) { const c = Track.at(s), p = Track.point(s, rampEdge(s)); left.push({ x: p.x, z: p.z, y: c.y, h: c.h, s, d: 0 }); }
    for (const [list, side] of [[left, 1], [right, -1]]) for (let i = 1; i < list.length; i++) edging(at(near, FEEDER.beside), [list[i - 1], list[i]], () => 0, side, EDGES.lane, i);
    const f = ramp[PORTAL], over = Track.project(f.x, f.z, Track.at(1830).i), top = Track.at(over.s).y + 0.1 - f.y, H = 6, o = new Batch(), wing = 12;
    for (const e of [-1, 1]) o.box('#d9cbb8', [e * (W + 0.5 + wing / 2), top / 2 - 1.5, -0.4], [wing, top + 3, 1]).box('#4a4452', [e * (W + 0.25), H / 2, -7.4], [0.5, H + 1, 13.4]);
    o.box('#d9cbb8', [0, (H + top) / 2, -0.4], [W * 2 + 1, top - H, 1]).box('#efe6d8', [0, top, -0.3], [W * 2 + 1 + wing * 2, 0.5, 1.5]).box('#ffc31f', [0, H + 0.2, 0.14], [W * 2 + 1, 0.4, 0.12]).box('#3a3542', [0, H + 0.2, -7.4], [W * 2 + 1, 0.4, 13.2]).box('#1d1a26', [0, H / 2, -13.8], [W * 2 + 1, H + 1, 0.4]);
    at(near, FEEDER.beside).stamp(o, f.x, f.y, f.z, f.h);
  }

  /* ---------- things that are there many times: one mesh each for every stretch of the lap ---------- */
  const many = {}, spread = (name, x, y, z, turn, scale, tone) => ((many[name] ||= Array.from({ length: SECTORS }, () => []))[sectorOf(nearest(x, z).s)].push([x, y, z, turn, scale, tone]));
  const palm = (() => { const b = new Batch().cyl('#a08468', [0, 7, 0], 0.42, 15, { top: 0.55, sides: 6, open: true }).cyl('#b8905c', [0, 13.6, 0], 0.62, 1.9, { top: 1.3, sides: 6, open: true }), leaf = shape('fanleaf', () => { const g = new T.BufferGeometry(), P = [0, 0, 0, 1.5, 0.75, 0.62, 1.7, 0.95, 0, 1.5, 0.75, -0.62, 3.1, -0.3, 0]; g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex([0, 1, 2, 0, 2, 3, 2, 1, 4, 2, 4, 3, 0, 2, 1, 0, 3, 2, 2, 4, 1, 2, 3, 4]); g.setAttribute('normal', new T.Float32BufferAttribute(new Array(5).fill([0, 1, 0]).flat(), 3)); return g; }); for (let i = 0; i < 11; i++) b.add(leaf, ['#4f9a48', '#6db352', '#3f8444'][i % 3], [0, 14.4 + (i % 3) * 0.3, 0], [0, i * TAU / 11, (i % 3 - 1) * 0.42], 1); return b; })();
  const orange = (() => { const b = new Batch().cyl('#7a5a40', [0, 0.7, 0], 0.26, 1.6, { sides: 5, open: true }).ball('#3f8f3f', [0, 2.35, 0], [1.75, 1.6, 1.75], 8, 5).ball('#56a647', [0.35, 3, 0.3], [1.15, 0.95, 1.15], 6, 3); for (let i = 0; i < 7; i++) { const a = i * 2.4, y = 1.7 + (i % 4) * 0.5, r = Math.sqrt(Math.max(0.2, 1 - ((y - 2.35) / 1.6) ** 2)) * 1.72; b.add(shape('fruit', () => new T.SphereGeometry(1, 4, 3)), '#ff8f1f', [Math.cos(a) * r, y, Math.sin(a) * r], [0, 0, 0], 0.24); } return b; })();
  /* What stands for a tree a long way off */
  const orangeFar = new Batch().ball('#46953f', [0, 2.2, 0], [1.75, 1.8, 1.75], 6, 4); for (let i = 0; i < 4; i++) { const a = i * 1.9; orangeFar.box('#ff8f1f', [Math.cos(a) * 1.6, 1.8 + (i % 3) * 0.5, Math.sin(a) * 1.6], [0.36, 0.36, 0.36]); }
  const palmFar = new Batch().cyl('#a08468', [0, 7, 0], 0.42, 15, { top: 0.55, sides: 4, open: true }); for (let i = 0; i < 3; i++) palmFar.box('#559c49', [0, 14.4 + i * 0.12, 0], [6, 0.14, 1.5], [0, i * Math.PI / 3, i % 2 ? 0.12 : -0.12]);
  const vine = new Batch().box('#8a6a48', [0, 0.6, 0], [0.12, 1.2, 0.12]).ball('#7a9a3a', [0, 1.15, 0], [0.42, 0.42, 1.25], 6, 4).ball('#b8842f', [0.1, 1.35, 0.5], [0.34, 0.3, 0.55], 5, 3);
  const bush = new Batch().ball('#9aa85a', [0, 0.45, 0], [1.1, 0.75, 1], 6, 4).ball('#b9b96a', [0.6, 0.35, 0.4], [0.65, 0.5, 0.6], 5, 3), cypress = new Batch().cyl('#2f6b45', [0, 3.6, 0], 0.95, 7.2, { top: 0.12, sides: 6 }).cyl('#3f7f50', [0, 1.6, 0], 1.05, 2.6, { top: 0.8, sides: 6 });
  const rv = new Batch().box('#ffffff', [0, 1.7, 0], [2.6, 2.4, 6.6]).box('#ffffff', [0, 2.3, 3], [2.6, 1.2, 1.6]).box('#5f7f92', [0, 2, 3.82], [2.2, 0.7, 0.1]).box('#d8d2c8', [0, 1, 0], [2.66, 0.5, 6.62]).box('#5f7f92', [1.32, 2.1, -0.6], [0.06, 0.7, 2.6]).box('#5f7f92', [-1.32, 2.1, -0.6], [0.06, 0.7, 2.6]).box('#e8e2d8', [0, 3.05, -1], [1.2, 0.35, 1.6]); for (const x of [-1.2, 1.2]) for (const z of [-2, 2.2]) rv.cyl('#2a2433', [x, 0.45, z], 0.45, 0.3, { sides: 8, r: [0, 0, Math.PI / 2] });
  const stock = new Batch().box('#ffffff', [0, 0.72, 0], [2.1, 0.62, 5]).box('#ffffff', [0, 0.6, 2.4], [2, 0.42, 0.5]).box('#3a4458', [0, 1.28, -0.35], [1.7, 0.56, 2.2]).box('#ffffff', [0, 1.6, -0.4], [1.5, 0.14, 1.5]).box('#ffffff', [0, 1.3, -2.35], [2.1, 0.34, 0.1]).box('#2a2433', [0, 0.42, 0], [2.12, 0.16, 4.6]); for (const x of [-1, 1]) for (const z of [-1.5, 1.6]) stock.cyl('#2a2433', [x, 0.42, z], 0.42, 0.26, { sides: 9, r: [0, 0, Math.PI / 2] });
  const house = new Batch().box('#ffffff', [0, 1.9, 0], [11, 4.6, 8]).add(hip(), '#c8603f', [0, 5.2, 0], [0, 0, 0], [13, 2.2, 10]).box('#ffffff', [3.4, 1.6, 4.6], [5, 3.8, 3]).add(hip(), '#c8603f', [3.4, 4.2, 4.6], [0, 0, 0], [6, 1.5, 4.6]).box('#a88a6a', [3.4, 1.3, 6.14], [3.6, 2.4, 0.1]).box('#5f7f92', [-2.6, 2.1, 4.04], [2.4, 1.5, 0.1]);
  const houseFar = new Batch().box('#ffffff', [0, 1.9, 0], [11, 4.6, 8]).add(hip(), '#c8603f', [0, 5.2, 0], [0, 0, 0], [13, 2.2, 10]);
  const MODELS = { palm: [palm, 150, true, palmFar, 470], orange: [orange, 45, true, orangeFar, 300], vine: [vine, 170, false], bush: [bush, 170, false], cypress: [cypress, 330, true], rv: [rv, 260, true], stock: [stock, 200, true], house: [house, 170, false, houseFar, 520] };
  const plant = (name, x, z, r, scale, gap = 3, tone = null, turn = rnd(0, TAU)) => { if (!clear(x, z, r, gap) || !free(x, z, r)) return false; claim(x, z, r); spread(name, x, land.y(x, z) - 0.15, z, turn, scale, tone); return true; };

  /* ---------- the speedway ---------- */
  const PEOPLE = ['#ff5f4a', '#ffd23a', '#3f8fe0', '#ffffff', '#6bc86a', '#ff9ac0', '#8a6fe0', '#ff9a3a', '#2a2433'];
  const crowd = texture(canvas(512, 512, (g, w, h) => {            // ten rows of eighteen, a few seats empty
    g.scale(1.55, 1.6); w = h = 512 / 1.55; g.fillStyle = '#8fa8dc'; g.fillRect(0, 0, w, h); for (let j = 0; j < 10; j++) { const y = j * 32; g.fillStyle = '#c9d6f4'; g.fillRect(0, y, w, 5); for (let i = 0; i < 18; i++) if (rnd() < 0.88) { const x = i * w / 18 + rnd(1, 4); g.fillStyle = pick(PEOPLE); g.beginPath(); g.roundRect(x, y + 13, 14, 17, 5); g.fill(); g.fillStyle = pick(['#ffd9b0', '#d99a68', '#8a5a3c', '#f4bd8a']); g.beginPath(); g.arc(x + 7, y + 9, 5.6, 0, 7); g.fill(); if (rnd() < 0.3) { g.fillStyle = pick(PEOPLE); g.fillRect(x + 1.5, y + 2, 11, 4); } } }
  }), renderer, true);
  /* A stand along the outside of the lap from s0 to s1: rows going up from behind the fence, a row of suites on top */
  const stands = { pos: [], nor: [], uv: [], idx: [] };
  function stand(s0, s1, deep, tall, suites) {
    const n = Math.ceil((s1 - s0) / 8), base = stands.pos.length / 3, spots = [];
    for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n, c = Track.at(s), d0 = -c.half - 7.5, d1 = d0 - deep, y0 = c.y + Track.rise(s, -c.half) + 1.6, cs = Math.cos(c.h), sn = Math.sin(c.h), P = (d, y) => [c.x + cs * d, y, c.z - sn * d]; spots.push({ s, c, P, d0, d1, y0, y1: y0 + tall, h: c.h });
      const long = Math.hypot(deep, tall); for (const [d, y, v] of [[d0, y0, 0], [d1, y0 + tall, long / 16]]) { stands.pos.push(...P(d, y)); stands.nor.push(cs * tall / long, deep / long, -sn * tall / long); stands.uv.push(s / 17, v); } if (i) { const q = base + i * 2; stands.idx.push(q - 2, q, q - 1, q - 1, q, q + 1); } claim(...(p => [p[0], p[2]])(P((d0 + d1) / 2, 0)), deep / 2 + 6); }
    const quad = (o, a, b, c, d, color) => { const k = col(color), n = new T.Vector3().crossVectors(new T.Vector3(...d).sub(va.set(...a)), new T.Vector3(...b).sub(va)).normalize(), q = o.size; for (const p of [a, b, c, d]) o.vertex(...p, n.x, n.y, n.z, k); o.idx.push(q, q + 2, q + 1, q, q + 3, q + 2); };
    for (let i = 1; i < spots.length; i++) {
      const a = spots[i - 1], b = spots[i], o = at(far, b.s); quad(o, a.P(a.d0, a.y0 - 9), b.P(b.d0, b.y0 - 9), b.P(b.d0, b.y0), a.P(a.d0, a.y0), '#1f58b8'); quad(o, b.P(b.d1, 0), a.P(a.d1, 0), a.P(a.d1, a.y1), b.P(b.d1, b.y1), '#e6dccb');
      if (suites) { const m = 3.4, D = 9; quad(o, a.P(a.d1, a.y1), b.P(b.d1, b.y1), b.P(b.d1, b.y1 + 1), a.P(a.d1, a.y1 + 1), '#ffffff'); quad(o, a.P(a.d1, a.y1 + 1), b.P(b.d1, b.y1 + 1), b.P(b.d1 + 0.6, b.y1 + 1 + m), a.P(a.d1 + 0.6, a.y1 + 1 + m), i % 2 ? '#3f6f96' : '#5a8fb4'); quad(o, a.P(a.d1 + 3, a.y1 + 1 + m), b.P(b.d1 + 3, b.y1 + 1 + m), b.P(b.d1 + 3, b.y1 + 2.2 + m), a.P(a.d1 + 3, a.y1 + 2.2 + m), '#c8202f'); quad(o, a.P(a.d1 + 3, a.y1 + 2.2 + m), b.P(b.d1 + 3, b.y1 + 2.2 + m), b.P(b.d1 - D, b.y1 + 2.2 + m), a.P(a.d1 - D, a.y1 + 2.2 + m), '#f4eee2'); quad(o, a.P(a.d1 - D, a.y1 + 1 + m), b.P(b.d1 - D, b.y1 + 1 + m), b.P(b.d1 + 3, b.y1 + 1 + m), a.P(a.d1 + 3, a.y1 + 1 + m), '#b8ab98'); }
      if (i % 4 === 2) { const f = b.P(b.d1 - 1, b.y1 + (suites ? 6 : 0)), c = pick(['#c8202f', '#ffc31f', '#1f58b8', '#ffffff', '#2f9a5a']); at(minor, b.s).cyl('#f4eee2', [f[0], f[1] + 3, f[2]], 0.1, 6, { sides: 4 }); for (let k = 0; k < 3; k++) at(minor, b.s).box(c, [f[0] - 0.7 - k * 0.8, f[1] + 5.2 + 0.18 * Math.sin(k * 1.7), f[2] + 0.12 * k], [0.8, 1.2, 0.06]); }
    }
    for (const e of [spots[0], spots.at(-1)]) { const f = e === spots[0], o = at(far, e.s), a = e.P(e.d0, 0), b = e.P(e.d1, 0), c = e.P(e.d1, e.y1), d = e.P(e.d0, e.y0); if (f) quad(o, b, a, d, c, '#d8ccb8'); else quad(o, a, b, c, d, '#d8ccb8'); }
  }
  stand(3400, L, 34, 22, true); stand(0, 316, 34, 22, true); for (const [from, to] of fontana.STANDS) stand(from, to, 20, 12, false);
  { const g = new T.BufferGeometry(); for (const [name, data, n] of [['position', stands.pos, 3], ['normal', stands.nor, 3], ['uv', stands.uv, 2]]) g.setAttribute(name, new T.Float32BufferAttribute(data, n)); g.setIndex(stands.idx); const m = new T.Mesh(g, new T.MeshLambertMaterial({ map: crowd, side: T.DoubleSide, emissive: '#ffffff', emissiveMap: crowd, emissiveIntensity: 0.42 })); group.add(m); }
  { // the catch fence on top of the outside wall, bent in over the road at the top
    const mesh = texture(canvas(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(240,244,250,.8)'; g.lineWidth = 2; for (let k = -4; k < 8; k++) { g.beginPath(); g.moveTo(k * 32, 0); g.lineTo(k * 32 + 128, 128); g.moveTo(k * 32 + 128, 0); g.lineTo(k * 32, 128); g.stroke(); } g.fillStyle = 'rgba(244,246,250,.95)'; for (const y of [2, 62]) g.fillRect(0, y, w, 4); }), renderer, true);
    const runs = [[3130, L], [0, 905]], o = { pos: [], nor: [], uv: [], idx: [] }, HIGH = [[0.3, 1.05], [0.3, 4.4], [-0.9, 5.7]];
    for (const [a, b] of runs) for (let s = a, i = 0; s <= b; s += 6, i++) { const c = Track.at(s), y = c.y + Track.rise(s, -c.half), cs = Math.cos(c.h), sn = Math.sin(c.h), at3 = ([out, up]) => [c.x - cs * (c.half + out), y + up, c.z + sn * (c.half + out)]; HIGH.forEach((q, k) => { o.pos.push(...at3(q)); o.nor.push(cs, 0.3, -sn); o.uv.push(s / 2.6, k * 1.4); }); if (i) { const q = o.pos.length / 3 - 6; for (const k of [0, 1]) o.idx.push(q + k, q + k + 3, q + k + 1, q + k + 1, q + k + 3, q + k + 4); } const m = at(minor, s); bar(m, '#eef0f4', at3([0.45, 0.8]), at3([0.45, 4.4]), 0.16); bar(m, '#eef0f4', at3([0.45, 4.4]), at3([-0.8, 5.75]), 0.14); }
    const g = new T.BufferGeometry(); for (const [name, data, n] of [['position', o.pos, 3], ['normal', o.nor, 3], ['uv', o.uv, 2]]) g.setAttribute(name, new T.Float32BufferAttribute(data, n)); g.setIndex(o.idx); const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: mesh, transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false })); m.raycast = () => {}; group.add(m);
  }
  { // the start: a gantry over the tri-oval
    const c = Track.at(3), top = c.y + Track.rise(3, -c.half) + 12.5, o = new Batch(), W = c.half + 2.2; for (const e of [-1, 1]) { const foot = c.y + Track.rise(3, e * c.half) - 1; for (const z of [-0.9, 0.9]) o.box('#c8202f', [e * W, (foot + top) / 2 - c.y, z], [0.7, top - foot, 0.5]); for (let y = foot + 2; y < top - 3; y += 3) o.box('#ffffff', [e * W, y - c.y, 0], [0.4, 0.3, 1.8]); }
    o.box('#7a1420', [0, top - c.y - 1.6, 0], [W * 2 + 1.4, 4.2, 1.9]).box('#ffc31f', [0, top - c.y + 0.6, 0], [W * 2 + 1.8, 0.4, 2.2]).box('#ffc31f', [0, top - c.y - 3.8, 0], [W * 2 + 1.8, 0.4, 2.2]); for (let i = -7; i <= 7; i++) o.cyl('#ffffff', [i * 3, top - c.y + 2.2, 0], 0.09, 3, { sides: 5 }).box(['#c8202f', '#ffffff', '#1f58b8', '#ffc31f'][(i + 8) % 4], [i * 3 - 0.8, top - c.y + 3, 0], [1.6, 1.1, 0.08]);
    at(near, 3).stamp(o, c.x, c.y, c.z, c.h); for (const f of [0, Math.PI]) sign(c.x - Math.sin(c.h + f) * 1, top - 1.6, c.z - Math.cos(c.h + f) * 1, c.h + f, W * 2, 3.7, 'start');
  }
  { // the old mill's water tower, which stood in the middle of the speedway as its scoreboard
    const p = map(150, -165), y = land.y(p.x, p.z), o = new Batch(); claim(p.x, p.z, 16); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; bar(o, '#e6dccb', [Math.cos(a) * 8.5, 0, Math.sin(a) * 8.5], [Math.cos(a) * 5.4, 27, Math.sin(a) * 5.4], 0.7); for (const h of [8, 17]) { const r = lerp(8.5, 5.4, h / 27), b = a + TAU / 6; bar(o, '#cfc4b2', [Math.cos(a) * r, h, Math.sin(a) * r], [Math.cos(b) * r, h, Math.sin(b) * r], 0.35); } }
    o.cyl('#cfc4b2', [0, 14, 0], 1.1, 28, { sides: 8 }).cyl('#f4eee2', [0, 32.5, 0], 9, 11, { sides: 20 }).cyl('#c8202f', [0, 30.2, 0], 9.12, 1.6, { sides: 20 }).cyl('#1f58b8', [0, 35, 0], 9.12, 1.6, { sides: 20 }).cyl('#d8ccb8', [0, 26, 0], 5, 2.4, { top: 1.75, sides: 20 }).cyl('#c8202f', [0, 40.6, 0], 9.8, 5.2, { top: 0.05, sides: 20 }).ball('#ffc31f', [0, 43.8, 0], 0.9, 8, 6);
    at(far, 0).stamp(o, p.x, y, p.z, 0); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.2; at(far, 0).box('#2a2433', [p.x + Math.sin(a) * 9.4, y + 18, p.z + Math.cos(a) * 9.4], [13, 7, 0.6], [0, a, 0]); sign(p.x + Math.sin(a) * 9.8, y + 18, p.z + Math.cos(a) * 9.8, a + Math.PI, 12.4, 6.2, 'board'); }
  }
  // pit road: the wall, the stalls with a car, tyres and a sign on a pole, and the trucks behind
  for (let i = 0, last = -99; i < pits.length; i++) { const p = pits[i]; if (!p.apart || p.s < 3262 || p.s > 3440 || p.s - last < 13) continue; last = p.s; const k = i % 9, cs = Math.cos(p.h), sn = Math.sin(p.h), X = d => p.x + cs * d, Z = d => p.z - sn * d, tone = pick(PEOPLE), x = X(WIDE + 4), z = Z(WIDE + 4); if (nearest(x, z).dist < Track.at(p.s).half + 8) continue;
    spread('stock', x, p.y, z, p.h + 0.12, 1, col(tone)); claim(x, z, 3); const o = at(near, p.s); for (const e of [-1, 1]) for (let y = 0; y < 3; y++) o.cyl('#2a2433', [X(WIDE + 1.5) + Math.sin(p.h) * e * 3.4, p.y + 0.3 + y * 0.42, Z(WIDE + 1.5) + Math.cos(p.h) * e * 3.4], 0.5, 0.4, { sides: 9 });
    const T0 = [X(WIDE + 18), Z(WIDE + 18)]; if (clear(T0[0], T0[1], 7, 4) && free(T0[0], T0[1], 5)) { claim(T0[0], T0[1], 6); const b = new Batch().box(tone, [0, 2.6, -1.5], [3.1, 3.6, 12]).box('#ffffff', [0, 3.6, -1.5], [3.16, 0.7, 12.05]).box(tone, [0, 1.9, 6.6], [2.8, 2.8, 2.8]).box('#3a4458', [0, 2.4, 8.02], [2.4, 1, 0.1]); for (const e of [-1, 1]) for (const w of [-5.5, -4.2, 5.6, 7.4]) b.cyl('#2a2433', [e * 1.3, 0.55, w], 0.55, 0.4, { sides: 8, r: [0, 0, Math.PI / 2] }); at(far, p.s).stamp(b, T0[0], land.y(...T0), T0[1], p.h + Math.PI / 2); } }
  for (let i = 0; i < 260; i++) { const p = map(rnd(-90, 400), rnd(-262, -30)); if (INFIELD(p.x, p.z)) plant(rnd() < 0.8 ? 'rv' : 'palm', p.x, p.z, 4.4, 1, 7, col(pick(['#ffffff', '#ffe9c4', '#ffd0b0', '#cfe6ff', '#ffe27a', '#ffb0a0'])), Math.round(rnd(0, 4)) * Math.PI / 2 + 0.16); }
  for (const s of [40, 150, 262, 380, 470, 560, 650, 760, 860, 3150, 3260, 3350, 3440]) { const c = Track.at(s), d = c.half + 4.5; if (alley.d[c.i] === alley.d[c.i]) continue; const p = Track.point(s, d); claim(p.x, p.z, 2.5); const o = new Batch().cyl('#e6dccb', [0, 13, 0], 0.5, 27, { top: 0.5, sides: 7 }).box('#5a6070', [0, 27, 0], [0.8, 3.4, 7]); at(far, s).stamp(o, p.x, land.y(p.x, p.z), p.z, p.h); const l = new Batch(); for (let y = 0; y < 3; y++) for (let k = 0; k < 6; k++) l.box('#fff6da', [-0.45, 26 + y, -2.75 + k * 1.1], [0.1, 0.7, 0.8]); at(bright, s).stamp(l, p.x, land.y(p.x, p.z), p.z, p.h); }

  /* ---------- signs over and beside the road ---------- */
  function board(s, d, name, w = 14, lift = 5.5, ratio = 2, turn = 0) { const p = Track.point(s, d), y0 = land.y(p.x, p.z), y = p.y + lift, tall = w / ratio, h = p.h + turn; if (!clear(p.x, p.z, w * 0.4, 0.5)) return; claim(p.x, p.z, w / 2 + 1); const o = new Batch(); for (const x of [-w * 0.32, w * 0.32]) o.cyl('#8a7a6c', [x, (y0 - p.y + lift) / 2, 0.6], 0.36, lift + p.y - y0 + 1, { sides: 7 }); o.box('#5a4a44', [0, lift + tall / 2, 0.4], [w + 0.5, tall + 0.5, 0.4]).box('#8a7a6c', [0, lift - 0.4, -0.4], [w, 0.16, 1]); at(near, s).stamp(o, p.x, p.y, p.z, h); sign(p.x - Math.sin(h) * 0.02, y + tall / 2, p.z - Math.cos(h) * 0.02, h, w, tall, name); }
  function gantry(s, list, tone = '#a8a29a') { const c = Track.at(s), o = new Batch(), W = c.half + 1.8; for (const e of [-1, 1]) o.cyl(tone, [e * W, 5, 0], 0.4, 12, { sides: 8 }); for (const y of [9.6, 11]) o.box(tone, [0, y, 0.3], [W * 2, 0.26, 0.26]); for (let x = -W; x < W - 1; x += 2.6) bar(o, tone, [x, 9.6, 0.3], [x + 1.3, 11, 0.3], 0.13); for (const [name, d] of list) { o.box('#5f6a64', [d, 10.3, 0], [9.6, 4.9, 0.2]); const p = Track.point(s, d); sign(p.x - Math.sin(c.h) * 0.16, c.y + 10.3, p.z - Math.cos(c.h) * 0.16, c.h, 9.4, 4.7, name); } at(near, s).stamp(o, c.x, c.y, c.z, c.h); }
  gantry(1948, [['i15', -7], ['i10', 7]]); gantry(2185, [['i15', -10], ['millrd', 10]]); gantry(2392, [['millrd', 9], ['i10', -11]]); gantry(1262, [['pass', 0]]);
  board(708, -31, 'ad1', 17, 8, 2, -0.2); board(800, -31, 'ad4', 17, 8, 2, -0.2); board(1378, -24, 'ad0', 16, 5, 2, -0.15); board(1690, -23, 'ad5', 14, 5, 2, -0.15); board(2150, 34, 'ad2', 17, 7, 2, 0.2); board(2006, 27.4, 'merge', 7, 3.4, 2, 0.12); board(2300, 34, 'ad3', 17, 7, 2, 0.2); board(2990, -24, 'ad4', 14, 5, 2, -0.2);
  // where the side ways part from the road, a sign stands in the fork
  for (const [lane, name] of [[grove, 'groverd'], [pits, 'pitrd']]) { const f = lane.find(p => p.apart && p.d - WIDE > Track.at(p.s).half + 3.2); if (!f) continue; const d = (f.d - WIDE + Track.at(f.s).half) / 2, p = Track.point(f.s, d), o = new Batch().cyl('#8a7a6c', [0, 3.2, 0.25], 0.2, 8.6, { sides: 6 }).box('#5a4a44', [0, 8.1, 0.25], [8.2, 2.9, 0.25]); at(near, f.s).stamp(o, p.x, p.y, p.z, p.h); sign(p.x, p.y + 8.1, p.z, p.h, 8, 2.7, name); claim(p.x, p.z, 4); }
  { // out through the wall: an arch of old timber and neon over the gap, and what is left of turn three behind barriers
    const c = Track.at(925), o = new Batch(), W = c.half + 2.4; for (const e of [-1, 1]) o.box('#c8202f', [e * W, 6, 0], [2.2, 13, 2.2]).box('#fff3d8', [e * W, 12.8, 0], [2.8, 0.7, 2.8]).ball('#ff8a1f', [e * W, 14.6, 0], 1.6, 12, 8).cyl('#3f8f3f', [e * W, 16.3, 0], 0.5, 0.5, { top: 0.2, sides: 5 }); o.box('#2a2433', [0, 11, 0], [W * 2, 4, 0.9]); at(near, 925).stamp(o, c.x, c.y, c.z, c.h); sign(c.x - Math.sin(c.h) * 0.5, c.y + 11, c.z - Math.cos(c.h) * 0.5, c.h, 15, 3.75, 'detour'); for (const e of [-1, 1]) { const q = Track.point(925, e * 11.5); sign(q.x - Math.sin(c.h) * 0.5, c.y + 11, q.z - Math.cos(c.h) * 0.5, c.h, 3.8, 3.8, 'shield'); }
    const b = Track.point(975, 24); if (clear(b.x, b.z, 5, 2)) { const o = new Batch(); for (const x of [-4, 4]) o.box('#8a7a6c', [x, 1.5, 0.3], [0.3, 4, 0.3]); at(near, 960).stamp(o, b.x, b.y, b.z, c.h); sign(b.x, b.y + 3, b.z, c.h, 10, 2.5, 'closed'); claim(b.x, b.z, 5); }
    const f = Track.at(3112), g = new Batch(), V = f.half + 1.8; for (const e of [-1, 1]) g.box('#1f58b8', [e * V, 5, 0], [1.6, 11, 1.6]); g.box('#1f58b8', [0, 10.6, 0], [V * 2 + 2, 3.6, 1]); at(near, 3112).stamp(g, f.x, f.y, f.z, f.h); sign(f.x - Math.sin(f.h) * 0.55, f.y + 10.6, f.z - Math.cos(f.h) * 0.55, f.h, 13, 3.25, 'turn4');
  }

  /* ---------- Route 66 ---------- */
  const PASTEL = ['#ffe0b8', '#f9b8a0', '#bfe6dc', '#ffd27a', '#f4a8a0', '#fff1d8', '#a8d8e6'];
  const oranges = { x: 0, z: 0 };
  function shop(s, e, w, deep, tall, name, k) {
    const c = Track.at(s), d = e * (c.half + 5.4 + deep / 2 + 3), p = Track.point(s, d), turn = p.h - e * Math.PI / 2; const corners = [-1, 1].flatMap(a => [-1, 1].map(b => [p.x + Math.cos(turn) * a * w / 2 + Math.sin(turn) * b * deep / 2, p.z - Math.sin(turn) * a * w / 2 + Math.cos(turn) * b * deep / 2]));
    if (corners.some(([x, z]) => !clear(x, z, 0.5, 5)) || !free(p.x, p.z, w * 0.45)) return; claim(p.x, p.z, Math.max(w, deep) * 0.56); const o = new Batch(), wall = PASTEL[k % PASTEL.length], trimming = pick(['#c8202f', '#0f8f9a', '#ff8a1f', '#7a3fb0']), F = deep / 2;
    o.box(wall, [0, tall / 2 - 1, 0], [w, tall + 2, deep]).box(trimming, [0, tall + 0.1, 0], [w + 0.8, 0.6, deep + 0.8]).box(trimming, [0, 3.3, F + 1.3], [w, 0.3, 2.8]).box('#4f7f96', [0, 1.6, F + 0.06], [w - 2.4, 2.4, 0.12]).box('#ffffff', [w * 0.2, 1.4, F + 0.14], [0.2, 2.8, 0.1]).box('#ffffff', [-w * 0.2, 1.4, F + 0.14], [0.2, 2.8, 0.1]); for (const x of [-w / 2 + 0.5, w / 2 - 0.5]) o.cyl('#ffffff', [x, 1.6, F + 2.4], 0.12, 3.4, { sides: 6 });
    at(near, s).stamp(o, p.x, p.y, p.z, turn);
    // its sign stands by the road, across the way people come
    const q = Track.point(s - w / 2 + 1, e * (c.half + 2.9)), b = new Batch(); b.cyl('#ffffff', [0, 4, 0.3], 0.26, 8.4, { sides: 7 }).box(trimming, [0, 9.4, 0.3], [7.2, 3.8, 0.4]); for (let i = 0; i < 3; i++) b.add(shape('arrowhead', () => new T.CylinderGeometry(0.02, 0.7, 1, 4)), '#ffc31f', [e * (3.9 + i * 0.05), 11.4 - i * 1.2, 0.3], [0, 0, e * 0.5], 1); at(near, s).stamp(b, q.x, q.y, q.z, q.h); claim(q.x, q.z, 1.6); for (const f of [0, Math.PI]) sign(q.x + (f ? 1 : 0) * Math.sin(q.h) * 0.6 - (f ? 0 : 1) * -Math.sin(q.h) * 0.06, q.y + 9.4, q.z + (f ? 1 : 0) * Math.cos(q.h) * 0.6 - (f ? 0 : 1) * -Math.cos(q.h) * 0.06, q.h + f, 6.8, 3.4, name);
  }
  { // the giant orange, with a window to sell juice from
    const s = 1062, c = Track.at(s), p = Track.point(s, -(c.half + 15)), o = new Batch(); claim(p.x, p.z, 12); o.ball('#ff8a1f', [0, 6.4, 0], [8, 7.4, 8], 22, 14).ball('#ffa63f', [2.2, 9.4, 3], [4.6, 3.6, 4], 14, 8).cyl('#7a5a40', [0, 14, 0], 0.6, 1.8, { sides: 6 }).ball('#3f8f3f', [2.2, 14.6, 0], [2.6, 0.4, 1.2], 8, 5).ball('#56a647', [-1.8, 14.3, 0.8], [2, 0.35, 1], 8, 5).box('#fff3d8', [0, 2.7, 7], [6, 2.6, 2]).box('#4a3038', [0, 2.8, 8.03], [4.8, 1.7, 0.1]).box('#ffffff', [0, 1.7, 8.5], [6, 0.25, 1.2]); for (let i = 0; i < 8; i++) o.box(i % 2 ? '#ffffff' : '#ff8a1f', [-3.5 + i, 4.5, 8.7], [1, 0.16, 2.4], [0.3, 0, 0]);
    at(near, s).stamp(o, p.x, p.y, p.z, p.h + Math.PI / 2); const q = Track.point(s - 12, -(c.half + 4)), b = new Batch().cyl('#ffffff', [0, 5, 0.3], 0.3, 11, { sides: 7 }).box('#c8502a', [0, 11.4, 0.3], [9.6, 5, 0.4]); at(near, s).stamp(b, q.x, q.y, q.z, q.h); sign(q.x + Math.sin(q.h) * 0.06, q.y + 11.4, q.z + Math.cos(q.h) * 0.06, q.h, 9.2, 4.6, 'neon0'); claim(q.x, q.z, 2);
  }
  { // the filling station
    const s = 1010, c = Track.at(s), p = Track.point(s, c.half + 17), o = new Batch(); if (clear(p.x, p.z, 9, 3)) { claim(p.x, p.z, 13); o.box('#ffffff', [0, 5.4, 2], [15, 0.9, 11]).box('#2f58b8', [0, 5.4, 2], [15.2, 0.4, 11.2]); for (const x of [-5, 5]) o.cyl('#ffffff', [x, 2.5, 2], 0.3, 5.4, { sides: 8 }).box('#ffd23a', [x, 1, 2], [1.1, 2, 0.8]).box('#c8202f', [x, 2.3, 2], [1.1, 0.5, 0.8]); o.box('#ffe0b8', [0, 2, -7], [14, 5, 6]).box('#2f58b8', [0, 4.6, -7], [14.6, 0.6, 6.6]).box('#4f7f96', [0, 1.7, -3.95], [11, 2.2, 0.1]); at(near, s).stamp(o, p.x, p.y, p.z, p.h - Math.PI / 2); const q = Track.point(s - 11, c.half + 3.4), b = new Batch().cyl('#ffffff', [0, 5, 0.3], 0.26, 10.4, { sides: 7 }); at(near, s).stamp(b, q.x, q.y, q.z, q.h); sign(q.x + Math.sin(q.h) * 0.02, q.y + 10.6, q.z + Math.cos(q.h) * 0.02, q.h, 7, 3.5, 'neon3'); }
  }
  [[1105, -1, 26, 'neon1'], [1048, 1, 20, 'neon2'], [1090, 1, 22, 'neon4'], [1150, -1, 20, 'neon5'], [1185, -1, 18, 'neon6'], [1225, -1, 22, 'neon7'], [1235, 1, 18, 'neon2']].forEach(([s, e, w, name], i) => shop(s, e, w, 11, i % 3 ? 5 : 7.5, name, i));
  for (let s = 955; s < 1296; s += 17) for (const e of [-1, 1]) { const c = Track.at(s), p = Track.point(s, e * (c.half + 2.6)); if (clear(p.x, p.z, 0.5, 1.4) && free(p.x, p.z, 1)) { claim(p.x, p.z, 1); spread('palm', p.x, p.y, p.z, rnd(0, TAU), rnd(0.85, 1.15), null); } }

  /* ---------- the railway on its viaduct, behind the backstretch, with the speedway's own station ---------- */
  const RAIL = { y: 28, z: 152, from: -900, to: 960 };
  { const S = x => nearest(-x, RAIL.z).s; for (let x = RAIL.from; x < RAIL.to; x += 24) { const s = S(x + 12), o = at(far, s); o.box('#d8ccb8', [-x - 12, RAIL.y - 0.8, RAIL.z], [24.1, 1.5, 7]).box('#b8ab98', [-x - 12, RAIL.y - 2.2, RAIL.z], [24.1, 1.5, 4]).box('#efe6d8', [-x - 12, RAIL.y + 0.4, RAIL.z - 3.3], [24.1, 0.9, 0.3]).box('#efe6d8', [-x - 12, RAIL.y + 0.4, RAIL.z + 3.3], [24.1, 0.9, 0.3]); const g = land.y(-x, RAIL.z); if (clear(-x, RAIL.z, 1.6, 1)) { o.cyl('#cbbfac', [-x, (RAIL.y - 3 + g) / 2, RAIL.z], 1.5, RAIL.y - 2 - g + 1.5, { sides: 8 }).box('#cbbfac', [-x, RAIL.y - 3.2, RAIL.z], [2.6, 1.2, 6.4]); claim(-x, RAIL.z, 3); } }
    const o = new Batch(); for (const e of [-1, 1]) o.box('#efe6d8', [0, 0.6, e * 6.2], [90, 0.8, 5]).box('#c8603f', [0, 6, e * 6.6], [70, 0.5, 5.4], [e * 0.1, 0, 0]); for (let x = -32; x <= 32; x += 8) for (const e of [-1, 1]) o.cyl('#ffffff', [x, 3.2, e * 6.6], 0.18, 5.4, { sides: 6 }); for (let x = -40; x <= 40; x += 16) for (const e of [-1, 1]) o.cyl('#cbbfac', [x, -9, e * 6], 0.9, 19, { sides: 6 }); at(far, 700).stamp(o, -230, RAIL.y, RAIL.z, 0); claim(-230, RAIL.z, 14); claim(-200, RAIL.z, 14); claim(-260, RAIL.z, 14); }
  const train = (() => { const b = new Batch(); for (let i = 0; i < 6; i++) { const x = i * 21, loco = !i; b.box(loco ? '#1f58b8' : '#f4f4f0', [x, 2.7, 0], [20, 3.8, 3.2]).box(loco ? '#f4f4f0' : '#1f58b8', [x, 1.6, 0], [20.05, 0.8, 3.26]).box('#3a4458', [x, 0.5, 0], [17, 0.8, 2.4]); if (loco) b.box('#3a4458', [x - 10.03, 3.5, 0], [0.1, 1.2, 2.6]).box('#ffc31f', [x - 10.03, 1.6, 0], [0.12, 0.7, 3]); else for (const y of [2.5, 3.8]) b.box('#4f7f96', [x, y, 0], [17, 0.7, 3.3]); } const m = b.mesh(Kit.toon); m.frustumCulled = false; group.add(m); return m; })();

  /* ---------- the groves ---------- */
  for (let i = 0; i < 46; i++) for (let j = 0; j < 40; j++) {      // in rows square to the dirt road
    const a = 2.71, u = (i - 23) * 8.6, v = (j - 14) * 7.2, X = -230 + u * Math.cos(a) - v * Math.sin(a), Y = 320 + u * Math.sin(a) + v * Math.cos(a), p = map(X, Y), q = nearest(p.x, p.z); if (!inside([1190, 1880], q.s) || q.dist > 105 || Y < 165) continue; plant('orange', p.x + rnd(-0.4, 0.4), p.z + rnd(-0.4, 0.4), 1.9, rnd(0.9, 1.2), 2.2, shade(0.9, 1.1).clone()); }
  for (let i = 0; i < 24; i++) for (let j = 0; j < 30; j++) { const X = -690 + i * 5.5, Y = 330 - j * 3.4 + i * 0.8, p = map(X, Y), q = nearest(p.x, p.z); if (q.dist < q.half + 3 || Y < 235 || X > -575) continue; if (clear(p.x, p.z, 1, 2)) spread('vine', p.x, land.y(p.x, p.z) - 0.1, p.z, 0.15, 1.25, shade(0.88, 1.12).clone()); }
  const fans = [];
  for (const [X, Y] of [[-170, 268], [-300, 292], [-470, 350], [-600, 398], [-240, 440]]) { const p = map(X, Y); if (!clear(p.x, p.z, 1.5, 3)) continue; claim(p.x, p.z, 2.4); const y = land.y(p.x, p.z), s = nearest(p.x, p.z).s; at(far, s).cyl('#f4f4f0', [p.x, y + 6, p.z], 0.34, 12.5, { top: 0.6, sides: 7 }).box('#c8202f', [p.x, y + 12.3, p.z], [0.8, 0.8, 1.6]); fans.push([p.x, y + 12.3, p.z]); }      // wind machines, against the frost
  { const p = map(-215, 226), y = land.y(p.x, p.z), s = 1330; if (clear(p.x, p.z, 11, 1)) { claim(p.x, p.z, 17); const o = new Batch().box('#c8502a', [0, 4, 0], [28, 9, 14]).add(prism(), '#8a94a0', [0, 8.4, 0], [0, Math.PI / 2, 0], [16, 4.6, 30]).box('#fff3d8', [0, 1.6, 7.1], [9, 5, 0.2]); at(far, s).stamp(o, p.x, y, p.z, 2.7); } }      // the packing house
  const crate = new Batch().box('#d9a566', [0, 0.45, 0], [1.6, 0.9, 1.1]).box('#c08a4c', [0, 0.45, 0.56], [1.5, 0.3, 0.04]); for (let i = 0; i < 6; i++) crate.ball('#ff8f1f', [-0.5 + (i % 3) * 0.5, 0.95, -0.25 + Math.floor(i / 3) * 0.5], 0.27, 6, 4);
  for (let i = 8; i < grove.length; i += 9) { const p = grove[i], e = i % 2 ? 1 : -1, x = p.x + Math.cos(p.h) * (WIDE + 1.6) * e, z = p.z - Math.sin(p.h) * (WIDE + 1.6) * e, q = nearest(x, z); if (p.apart && q.dist > q.half + 2) { at(near, p.s).stamp(crate, x, p.y - 0.1, z, p.h + rnd(-0.4, 0.4)); if (i % 2) at(near, p.s).stamp(crate, x, p.y + 0.8, z, p.h + rnd(-0.4, 0.4)); claim(x, z, 1.4); } }

  /* ---------- the freeway: warehouses, lorries at the doors, palms ---------- */
  function warehouse(X, Y, w, d, turn = 0, tone = '#f4efe6', stripe = '#1f8fa8') {
    const p = map(X, Y), y = land.y(p.x, p.z), s = nearest(p.x, p.z).s, cs = Math.cos(turn), sn = Math.sin(turn), spots = []; for (let a = -1; a <= 1; a += 0.25) for (let b = -1; b <= 1; b += 0.5) spots.push([p.x + cs * a * w / 2 + sn * b * d / 2, p.z - sn * a * w / 2 + cs * b * d / 2]); if (spots.some(([x, z]) => !clear(x, z, 1, 9) || !free(x, z, 0.5))) return; for (const [x, z] of spots) claim(x, z, 8);
    const o = new Batch().box(tone, [0, 4, 0], [w, 17, d]).box(stripe, [0, 10.4, 0], [w + 0.3, 1.4, d + 0.3]).box('#d8d2c6', [0, 12.6, 0], [w - 1, 0.5, d - 1]); for (let x = -w / 2 + 6; x < w / 2 - 4; x += 6.5) for (const e of [-1, 1]) { o.box('#8a94a0', [x, 2, e * (d / 2 + 0.06)], [3.4, 3.8, 0.12]).box('#2a2433', [x, 0.4, e * (d / 2 + 0.3)], [3.8, 0.5, 0.5]); if (rnd() < 0.45) { const c = pick(['#ffffff', '#c8202f', '#1f58b8', '#ffc31f', '#2f9a5a']); o.box(c, [x, 2.5, e * (d / 2 + 6)], [3, 3.2, 11]); for (const k of [3, 9.6]) o.box('#2a2433', [x, 0.5, e * (d / 2 + k)], [2.9, 0.9, 2]); } } for (let i = 0; i < 6; i++) o.box('#b8c0c4', [rnd(-w * 0.4, w * 0.4), 13.4, rnd(-d * 0.35, d * 0.35)], [3, 1.6, 2.4]); at(far, s).stamp(o, p.x, y, p.z, turn);
  }
  for (const [X, Y, w, d, t, c] of [[-630, 215, 44, 62, 0.1, '#1f8fa8'], [-622, 120, 44, 74, 0, '#c8502a'], [-630, 20, 48, 70, -0.08, '#2f58b8'], [-640, -70, 52, 50, -0.1, '#2f9a5a'], [-815, 260, 60, 90, 0.12, '#c8202f'], [-808, 130, 58, 90, 0, '#ffb13a'], [-822, 0, 60, 90, -0.1, '#1f8fa8'], [-835, -130, 60, 90, -0.1, '#7a3fb0'], [-530, 150, 70, 46, 0, '#ffb13a'], [-530, 70, 70, 46, 0, '#1f8fa8'], [-430, 160, 74, 50, 0, '#2f58b8'], [-850, -290, 64, 100, -0.1, '#c8502a'], [-660, -330, 70, 60, 0, '#2f58b8'], [-520, -340, 80, 56, 0, '#1f8fa8'], [-400, -350, 80, 56, 0, '#c8202f']]) warehouse(X, Y, w, d, t, pick(['#f7f1e6', '#efe8dc', '#fbf6ee']), c);
  for (let s = 1965; s < 2440; s += 26) { const p = Track.point(s, Track.at(s).half + 5); if (clear(p.x, p.z, 0.6, 3)) plant('palm', p.x, p.z, 1, rnd(1, 1.3), 3); }
  for (const p of road66) if (p.u % 40 === 0) for (const d of [OTHER[0] - 5, p.free ? OURS[1] + 6 : null]) if (d !== null) { const x = p.x + Math.cos(p.h) * d, z = p.z - Math.sin(p.h) * d; plant('palm', x, z, 1, rnd(1, 1.35), 5); }

  /* ---------- the steel mill ---------- */
  const halos = [], halo = (x, y, z, r, c = GLOW) => halos.push([x, y, z, r, col(c)]), smokes = [], HALL = [2648, 2768];
  { // the hall over the river of steel: columns, a saw-tooth roof with gaps where the light comes in, a travelling crane
    const W = 16.6, TALL = 19; for (let s = HALL[0], i = 0; s <= HALL[1]; s += 12, i++) { local(near, s, 0, b => { for (const e of [-1, 1]) { b.box(STEEL, [e * W, TALL / 2 - 1, 0], [1, TALL + 2, 1.4]).box('#ffc31f', [e * W, 1, 0], [1.1, 2.4, 1.5]); bar(b, RUST, [e * W, TALL, 0], [0, TALL + 5, 0], 0.7); bar(b, RUST, [e * W, TALL - 4, 0], [e * (W - 6), TALL + 0.6, 0], 0.4); } b.box(RUST, [0, TALL, 0], [W * 2, 0.6, 0.6]); for (let x = -12; x <= 12; x += 6) bar(b, RUST, [x, TALL, 0], [x * 0.8, TALL + 5 - Math.abs(x) * 0.24, 0], 0.3); });
      if (s < HALL[1]) { const m = s + 6; local(far, m, 0, b => { for (const e of [-1, 1]) { b.box(i % 2 ? '#9a5a44' : '#a8654a', [e * (W + 0.7), 12.5, 0], [0.3, 13.5, 12.9]).box('#7a4636', [e * (W + 0.6), 3, 0], [0.3, 7, 12.9]); if (i % 3 !== 1) bar(b, i % 2 ? '#7a5a54' : '#8a6a60', [e * (W + 0.8), TALL + 0.3, 0], [e * 1.5, TALL + 5.6, 0], 0.3, 12.1); } }); local(bright, m, 0, b => { for (const e of [-1, 1]) for (const z of [-3, 3]) b.box(rnd() < 0.7 ? '#ffb45a' : '#ff8a3a', [e * (W + 0.45), 11.5, z], [0.1, 5, 3.6]); }); } }
    const s = (JUMP.lip + JUMP.far) / 2; local(near, s, 0, b => { b.box('#ffc31f', [0, 16.4, 0], [32, 1.6, 2.6]).box('#2a2433', [0, 15.4, 0], [6, 1.2, 4]); for (const x of [-1.6, 1.6]) b.cyl('#5a5058', [x, 13.6, 0], 0.12, 3.4, { sides: 5 }); });
  }
  function ladle(s, d, y, tip) { const p = Track.point(s, d), o = new Batch().cyl('#5a4a4c', [0, 0, 0], 2.4, 4.4, { top: 1.25, sides: 14 }).cyl('#8a5a45', [0, 1.4, 0], 3, 0.5, { sides: 14 }).cyl('#8a5a45', [0, -1, 0], 2.75, 0.4, { sides: 14 }), l = new Batch().cyl('#ffd23a', [0, 2.23, 0], 2.7, 0.1, { sides: 14 }); const base = Track.at(s).y; for (const [q, list] of [[o, near], [l, bright]]) at(list, s).stamp(q, p.x, base + y, p.z, p.h); halo(p.x, base + y + 2.4, p.z, 9); if (tip) { at(bright, s).box('#ffb02a', [p.x, base + y - 4, p.z], [0.7, 7, 0.7]); } }
  ladle((JUMP.lip + JUMP.far) / 2, 0, 12.4);
  { // the faces of the two banks above it, the sign over the ramp, and steel pouring in on both sides
    for (const [s, e] of [[JUMP.lip, 1], [JUMP.far, -1]]) local(near, s, 0, b => { b.box('#8a4a34', [0, -2, -e * 0.3], [27, 3.8, 0.6]).box('#ffc31f', [0, -0.22, -e * 0.25], [27, 0.3, 0.6]); for (let x = -12; x <= 12; x += 4) b.box('#5a4a4c', [x, -2, e * 0.05], [0.6, 3.2, 0.5]); });
    for (const e of [-1, 1]) for (const s of [2703, 2715]) { local(near, s, 0, b => b.box('#5a4a4c', [e * 15.4, 9.2, 0], [2.6, 0.8, 2.6])); local(bright, s, 0, b => b.box('#ffb02a', [e * 14.7, 2.9, 0], [0.9, 12.4, 1.6]).box('#ffe27a', [e * 14.45, 2.9, 0], [0.5, 12.4, 0.7]).box('#ffd23a', [e * 15.3, 9.7, 0], [2, 0.2, 1.8])); const p = Track.point(s, e * 14); halo(p.x, Track.at(s).y + 5, p.z, 9); }
    const c = Track.at(2660); local(near, 2660, 0, b => b.box('#2a2433', [0, 13.6, 0.3], [18, 3.4, 0.5]).box('#ffc31f', [0, 13.6, 0.34], [18.6, 4, 0.3]).box('#5a5058', [-6, 17.6, 0.3], [0.2, 4, 0.2]).box('#5a5058', [6, 17.6, 0.3], [0.2, 4, 0.2])); sign(c.x + Math.sin(c.h) * 0.03, c.y + 13.6, c.z + Math.cos(c.h) * 0.03, c.h, 17.6, 3, 'leap');
  }
  { // furnaces beside the hall, stoves and chimneys: the skyline of the works
    const furnace = (X, Y, k) => { const p = map(X, Y), y = land.y(p.x, p.z), s = nearest(p.x, p.z).s, o = new Batch(); if (!clear(p.x, p.z, 9, 4)) return; claim(p.x, p.z, 13); o.cyl('#7a4636', [0, 6, 0], 7.5, 14, { top: 0.86, sides: 16 }).cyl('#8a5a45', [0, 20, 0], 6.4, 15, { top: 0.62, sides: 16 }).cyl('#5a4a4c', [0, 30, 0], 4.2, 6, { top: 0.9, sides: 12 }); for (const h of [12, 20, 27]) o.cyl('#ffc31f', [0, h, 0], 8.2 - h * 0.12, 0.3, { sides: 16 }); for (const [x, h] of [[-3, 0], [3, 0]]) bar(o, '#a4553a', [x, 32, 0], [x * 0.3, 42, 0], 1.1); bar(o, '#a4553a', [0, 41, 0], [15, 26, 3], 1.7); bar(o, '#6a5650', [-4, 31, 2], [-25, 2, 9], 2.2, 1.6);
      for (let i = 0; i < 3; i++) o.cyl('#a8654a', [13 + i * 8, 12, 4], 3, 26, { sides: 12 }).ball('#c07a58', [13 + i * 8, 25, 4], [3, 2.6, 3], 12, 6).cyl('#6a4a44', [13 + i * 8, 18, 4], 3.1, 0.6, { sides: 12 }); at(far, s).stamp(o, p.x, y, p.z, k); const l = new Batch(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; l.box('#ffb02a', [Math.sin(a) * 7.4, 3.4, Math.cos(a) * 7.4], [1.5, 1.5, 0.3], [0, a, 0]); } at(bright, s).stamp(l, p.x, y, p.z, k); halo(p.x, y + 35, p.z, 16); };
    furnace(-395, -128, 0.4); furnace(-520, -80, 2.6); furnace(-330, 72, -0.4);
    for (const [X, Y, h] of [[-440, -150, 46], [-425, -165, 52], [-352, -110, 48], [-300, -60, 44], [-565, -95, 50], [-560, -60, 45], [-370, 88, 47], [-250, 95, 42]]) { const p = map(X, Y); if (!clear(p.x, p.z, 3, 4) || !free(p.x, p.z, 3)) continue; claim(p.x, p.z, 4); const y = land.y(p.x, p.z), o = at(far, nearest(p.x, p.z).s); o.cyl('#b8654a', [p.x, y + h / 2, p.z], 2.6, h + 2, { top: 0.66, sides: 12 }); for (const k of [0.8, 0.9]) o.cyl('#ffffff', [p.x, y + h * k, p.z], 2.6 * (1 - 0.34 * k) + 0.06, h * 0.05, { sides: 12 }); smokes.push([p.x, y + h + 2, p.z]); }
    for (const s of [2545, 2606, 2796, 2868, 2935]) local(near, s, 0, b => { const c = Track.at(s), W = c.half + 2.4, y = 9.5 + (s % 3); for (const e of [-1, 1]) for (const z of [-1.4, 1.4]) b.box('#6a4a44', [e * W, y / 2 - 1, z], [0.6, y + 2, 0.6]); for (const [z, h, r, t] of [[-1.3, 0.7, 0.75, '#a4553a'], [0.4, 0.9, 1, '#8a949c'], [1.7, 0.4, 0.45, '#ffc31f']]) b.cyl(t, [0, y + h, z], r, W * 2 + 26, { sides: 10, r: [0, 0, Math.PI / 2] }); });      // pipes over the road
    const c = Track.at(2490), o = new Batch(), W = c.half + 2; for (const e of [-1, 1]) o.box('#7a4636', [e * W, 5, 0], [2, 11, 2]); o.box('#3a2a2c', [0, 10.6, 0], [W * 2 + 2, 3.4, 1]); at(near, 2490).stamp(o, c.x, c.y, c.z, c.h); sign(c.x - Math.sin(c.h) * 0.55, c.y + 10.6, c.z - Math.cos(c.h) * 0.55, c.h, 17, 2.83, 'works');
    for (let i = 0; i < 26; i++) { const s = rnd(2500, 3040), e = rnd() < 0.5 ? 1 : -1, p = Track.point(s, e * (Track.at(s).half + rnd(5, 26))); if (inside([2640, 2776], s) || !clear(p.x, p.z, 3, 2) || !free(p.x, p.z, 3)) continue; claim(p.x, p.z, 3.4); const y = land.y(p.x, p.z), b = at(near, s); if (i % 3 === 0) b.cyl('#5f5250', [p.x, y + 1.6, p.z], 4.4, 3.8, { top: 0.1, sides: 9 }); else if (i % 3 === 1) for (let k = 0; k < 3; k++) for (let j = 0; j < 3 - k; j++) b.cyl('#c0745a', [p.x + (j - (2 - k) / 2) * 1.7, y + 0.8 + k * 1.45, p.z], 0.82, 5, { sides: 10, r: [Math.PI / 2, 0, 0] }); else b.box('#8a94a0', [p.x, y + 1, p.z], [5, 2, 2.6]).box('#ff9a3a', [p.x, y + 2.1, p.z], [4.6, 0.3, 2.2]); }
  }
  // the river of steel, from wall to wall under the leap
  const melt = new T.ShaderMaterial({ uniforms: { time }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 p; uniform float time; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
      void main(){ vec2 q = p.xz * .32; float a = n2(q + vec2(time * .5, time * .2)), b = n2(q * 2.3 - vec2(time * .7, 0.) + a * 2.), c = smoothstep(.30, .62, a * .6 + b * .4); gl_FragColor = vec4(mix(vec3(.62, .06, .01), mix(vec3(1., .33, .02), vec3(1., .86, .32), smoothstep(.4, 1., c)), c), 1.);
        #include <colorspace_fragment>
      }` });
  { const o = { pos: [], nor: [], uv: [], idx: [] }, g = new T.BufferGeometry(), pos = [], idx = []; for (let k = 0; k <= 6; k++) { const s = lerp(JUMP.lip + 0.3, JUMP.far - 0.3, k / 6), c = Track.at(s); for (const d of [16, -16]) pos.push(c.x + Math.cos(c.h) * d, c.y + 0.5, c.z - Math.sin(c.h) * d); if (k) { const q = k * 2; idx.push(q - 2, q - 1, q, q, q - 1, q + 1); } } g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); group.add(new T.Mesh(g, melt));
    for (const [s, d] of [[2700, -10], [2709, 0], [2718, 10], [2700, 9], [2718, -9]]) { const p = Track.point(s, d); halo(p.x, Track.at(s).y + 1.6, p.z, 8); } }

  /* ---------- houses, palms, cypresses and scrub ---------- */
  for (let i = 0; i < 26; i++) for (let j = 0; j < 9; j++) { const X = -480 + i * 24 + (j % 2) * 5, Y = 90 + j * 26, p = map(X, Y); if (Math.abs(Y - RAIL.z) < 16) continue; const q = nearest(p.x, p.z); if (INFIELD(p.x, p.z) || q.dist < q.half + 34 || q.dist > 230) continue; plant('house', p.x, p.z, 8, rnd(0.95, 1.15), 20, col(pick(['#ffe6c8', '#ffd2b0', '#fff4e2', '#f4c8a8', '#ffe9b8'])), (j % 2) * Math.PI); }
  for (let i = 0; i < 60; i++) { const p = map(rnd(80, 640), rnd(60, 330)); if (Math.abs(p.z - RAIL.z) > 18) plant('house', p.x, p.z, 8, rnd(0.95, 1.15), 34, col(pick(['#ffe6c8', '#ffd2b0', '#fff4e2'])), Math.round(rnd(0, 3)) * Math.PI / 2); }
  for (let i = 0; i < 420; i++) { const p = map(rnd(-860, 640), rnd(-520, 620)); if (Math.abs(p.z - RAIL.z) < 9 || INFIELD(p.x, p.z)) continue; plant(rnd() < 0.62 ? 'palm' : 'cypress', p.x, p.z, 2, rnd(0.8, 1.35), 6); }
  for (let i = 0; i < 700; i++) { const s = rnd(900, 3120), e = rnd() < 0.5 ? 1 : -1, p = Track.point(s, e * (Track.at(s).half + 4 + rnd() ** 1.5 * 60)); plant('bush', p.x, p.z, 1.1, rnd(0.6, 1.5), 1.6, shade(0.85, 1.15).clone()); }

  /* ---------- into the scene ---------- */
  const glow = new T.MeshBasicMaterial({ vertexColors: true }), cull = [], keep = (m, reach) => { m.geometry.computeBoundingSphere(); group.add(trim(m)); cull.push([m, reach]); return m; };
  for (const [list, material, casts, reach] of [[near, Kit.toon, true, 430], [far, Kit.toon, false, 900], [bright, glow, false, 430], [minor, Kit.toon, false, 230]]) for (const b of list) if (b.size) keep(b.mesh(material, casts), reach);
  keep(signs.mesh(new T.MeshBasicMaterial({ map: print })), 9e9);
  const m4 = new T.Matrix4(), v3 = new T.Vector3(), quat = new T.Quaternion(), eul = new T.Euler(0, 0, 0, 'YXZ'), size = new T.Vector3(), WHITE = col('#ffffff');
  for (const name in many) {
    const [batch, reach, casts, simple, far] = MODELS[name];
    /* Those between `from` and `to` metres away, stretch by stretch */
    const stand = (batch, from, to, casts) => { const g = batch.geometry(); for (const list of many[name]) if (list.length) {
      const o = new T.InstancedMesh(g, Kit.toon, list.length); list.forEach(([x, y, z, turn, scale, tone], i) => { o.setMatrixAt(i, m4.compose(v3.set(x, y, z), quat.setFromEuler(eul.set(0, turn, 0)), size.setScalar(scale))); o.setColorAt(i, tone || WHITE); });
      fit(o, 16); o.castShadow = casts; group.add(o); cull.push([o, to, from, o.boundingSphere]);
    } };
    stand(batch, -1, reach, casts); if (simple) stand(simple, reach, far, false);
  }
  { // glow round everything that is hot
    const g = new T.BufferGeometry(), screen = { value: 540 }, frame = new T.Vector2(); g.setAttribute('position', new T.Float32BufferAttribute(halos.flatMap(h => h.slice(0, 3)), 3)); g.setAttribute('tone', new T.Float32BufferAttribute(halos.flatMap(h => h[4].toArray()), 3)); g.setAttribute('size', new T.Float32BufferAttribute(halos.map(h => h[3]), 1));
    const o = new T.Points(g, new T.ShaderMaterial({ uniforms: { screen, time }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'uniform float screen, time; attribute vec3 tone; attribute float size; varying vec3 c; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); float far = -p.z; c = tone * (.42 + .06 * sin(time * 9. + position.x)) * smoothstep(420., 120., far) * smoothstep(2., 12., far); gl_PointSize = min(screen * .6, size * screen * 1.3 / max(far, 1.)); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec3 c; void main(){ float r = length(gl_PointCoord - .5) * 2., a = pow(max(0., 1. - r), 2.2); if (a < .004) discard; gl_FragColor = vec4(c * a, 1.); }' })); o.frustumCulled = false; o.raycast = () => {}; o.onBeforeRender = r => { screen.value = r.getDrawingBufferSize(frame).y; }; group.add(o);
  }
  // sparks that rain from the ladle, all worked out by the graphics card
  { const n = 150, P = [], K = []; const c = Track.point((JUMP.lip + JUMP.far) / 2, 0), y = Track.at(JUMP.lip).y + 11; for (let i = 0; i < n; i++) { P.push(c.x, y, c.z); K.push(rnd(-1, 1), rnd(0, 1), rnd(-1, 1), rnd(0, 1)); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('kick', new T.Float32BufferAttribute(K, 4));
    const o = new T.Points(g, new T.ShaderMaterial({ uniforms: { time }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute vec4 kick; uniform float time; varying float a; void main(){ float t = fract(time * .55 + kick.w) * 1.8; vec3 p = position + vec3(kick.x * 7. * t, 3.5 * kick.y * t - 5.2 * t * t, kick.z * 7. * t); a = 1. - t / 1.8; vec4 q = modelViewMatrix * vec4(p, 1.); gl_PointSize = clamp(170. / -q.z, 1.5, 9.) * a; gl_Position = projectionMatrix * q; }', fragmentShader: 'varying float a; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; gl_FragColor = vec4(mix(vec3(1., .3, .02), vec3(1., .9, .5), a) * (1. - r * .5), 1.); }' })); o.frustumCulled = false; o.raycast = () => {}; group.add(o); }
  const PUFFS = 5, smoke = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshLambertMaterial({ color: '#f4e4dc', emissive: '#a89aa8', emissiveIntensity: 0.55 }), Math.max(1, smokes.length * PUFFS)); smoke.frustumCulled = false; group.add(smoke);
  const blades = (() => { const b = new Batch().box('#f4f4f0', [0, 0, 0], [6.4, 0.5, 0.14], [0.3, 0, 0]).cyl('#c8202f', [0, 0, 0], 0.4, 0.5, { sides: 8, r: [Math.PI / 2, 0, 0] }), o = new T.InstancedMesh(b.geometry(), Kit.toon, Math.max(1, fans.length)); o.frustumCulled = false; group.add(o); return o; })();
  /* The other carriageway: simple cars that only have to be there, `gone` metres along */
  const OTHERS = 26, others = [0, 1].map(k => { const b = k ? new Batch().box('#ffffff', [0, 2.3, -1.6], [2.9, 3.2, 10]).box('#ffffff', [0, 1.8, 5.4], [2.7, 2.6, 2.6]).box('#3a4458', [0, 2.4, 6.72], [2.3, 0.9, 0.1]).box('#2a2433', [0, 0.45, 0], [2.7, 0.8, 11]) : new Batch().box('#ffffff', [0, 0.8, 0], [2.2, 0.8, 5]).box('#3a4458', [0, 1.45, -0.3], [1.9, 0.7, 2.7]).box('#ffffff', [0, 1.84, -0.3], [1.8, 0.12, 2.2]).box('#2a2433', [0, 0.35, 0], [2.1, 0.5, 4.2]), o = new T.InstancedMesh(b.geometry(), Kit.toon, OTHERS); for (let i = 0; i < OTHERS; i++) o.setColorAt(i, col(pick(['#ffffff', '#c8202f', '#1f58b8', '#ffc31f', '#2f9a5a', '#d8d2c8', '#4a4458']))); o.frustumCulled = false; group.add(o); return o; });
  const blimp = (() => { const b = new Batch().ball('#f4f4f0', [0, 0, 0], [6.4, 6.4, 19], 18, 12).ball('#c8202f', [0, -0.05, 0], [6.5, 2.4, 19.1], 18, 6).ball('#ffc31f', [0, 0, 16.4], [2.9, 2.9, 3.3], 12, 8).box('#3a4458', [0, -7.2, 2], [2.4, 1.8, 6]); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; b.box('#1f58b8', [Math.sin(a) * 5, Math.cos(a) * 5, -15.6], [i % 2 ? 6 : 0.4, i % 2 ? 0.4 : 6, 5]); } const m = b.mesh(Kit.toon); group.add(m); return m; })();

  /* ---------- the freeway's traffic, with its lamps ---------- */
  const lights = TrafficLights.create(group, { night: 0.1, course: Track }), models = {}, live = [], where = {}, next = {};
  function movers(race, lag, focus, t) {
    const list = race?.traffic || [], now = race ? Math.max(0, race.time + lag / 60) : 0, beat = t % 0.72 < 0.42; lights.start();
    list.forEach((car, i) => {
      const set = TrafficModels.paints('metro', car.kind), key = car.kind + car.id % set.length; let o = live[i];
      if (!o || o.userData.key !== key) { if (o) group.remove(o); const src = models[key] ||= TrafficModels.make('metro', car.kind, set[car.id % set.length], car.id % 3); o = live[i] = src.clone(); o.userData = { key, meshes: [] }; o.traverse(m => m.isMesh && o.userData.meshes.push(m)); o.rotation.order = 'YXZ'; group.add(o); }
      const p = Traffic.put(car, now, where), away = focus ? Math.hypot(p.x - focus.x, p.z - focus.z) : 0, blown = car.toss > 0 && car.wreck ? Math.min(1, (Race.K.WRECK - car.toss) / Traffic.gone) : 0, u = car.toss > 0 && !car.wreck ? 1 - car.toss / Race.K.TOSS : 0;
      o.visible = away < 340 && blown < 1; if (!o.visible) return; const detail = away < 62; if (o.userData.detail !== detail) { o.userData.detail = detail; for (const m of o.userData.meshes) if (m.userData.outline) m.visible = detail; else m.castShadow = detail; }
      if (!(car.toss > 0)) lights.car(car.kind, TrafficModels.lamps('metro', car.kind), car.long, car.wide, p, away, p.climb, beat ? p.sign : 0, t, d => Traffic.put(car, Math.max(0, now + d / p.speed), next).y - p.y);
      o.position.set(p.x, p.y + 34 * u * (1 - u) + 40 * blown * (1 - blown * 0.8), p.z); if (blown > 0) o.rotation.set(-blown * 7, p.h + blown * 5, blown * 4); else o.rotation.set(-p.climb - u * TAU * 2, p.h, 0); o.scale.setScalar(1 - blown ** 3 || 0.001);
    });
    for (let i = list.length; i < live.length; i++) if (live[i]) live[i].visible = false; lights.done();
  }

  const update = (t, focus, race, lag = 0) => {
    time.value = t; if (!focus) return; follow(focus); movers(race, lag, focus, t);
    const run = RAIL.to - RAIL.from + 260; train.position.set(-(RAIL.from - 130 + (t * 24 + 700) % run), RAIL.y, RAIL.z);
    smokes.forEach(([x, y, z], k) => { for (let i = 0; i < PUFFS; i++) { const u = (t * 0.09 + i / PUFFS + k * 0.37) % 1; smoke.setMatrixAt(k * PUFFS + i, m4.compose(v3.set(x + 22 * u * u + 2 * Math.sin(k + i * 2), y + 30 * u, z + 8 * u), quat.identity(), size.setScalar((2.2 + 7 * u) * Math.min(1, u * 8) * (1 - u ** 4)))); } }); smoke.instanceMatrix.needsUpdate = true;
    fans.forEach(([x, y, z], k) => blades.setMatrixAt(k, m4.compose(v3.set(x + Math.sin(t * 0.2 + k) * 1.1, y, z + Math.cos(t * 0.2 + k) * 1.1), quat.setFromEuler(eul.set(0, t * 0.2 + k, t * 6 + k)), size.setScalar(1)))); blades.instanceMatrix.needsUpdate = true;
    const all = TRIP + 2 * FAR - 20, count = [0, 0]; for (let i = 0; i < OTHERS; i++) { const k = i % 3 ? 0 : 1, u = TRIP + FAR - 10 - (i * all / OTHERS + t * 22) % all, d = i % 2 ? -36 : -44, j = (u + FAR) / 10, a = road66[Math.floor(j)], b = road66[Math.min(road66.length - 1, Math.floor(j) + 1)], f = j % 1, x = lerp(a.x, b.x, f) + Math.cos(a.h) * d, z = lerp(a.z, b.z, f) - Math.sin(a.h) * d; if (Math.hypot(x - focus.x, z - focus.z) > 420) continue; others[k].setMatrixAt(count[k]++, m4.compose(v3.set(x, lerp(a.y, b.y, f), z), quat.setFromEuler(eul.set(0, a.h + Math.PI, 0)), size.setScalar(1))); } others.forEach((o, k) => { o.count = count[k]; o.visible = count[k] > 0; o.instanceMatrix.needsUpdate = true; });
    const a = t * 0.035; blimp.position.set(-160 + 230 * Math.cos(a), 92 + 3 * Math.sin(t * 0.3), -160 + 130 * Math.sin(a)); blimp.rotation.y = Math.atan2(-230 * Math.sin(a), 130 * Math.cos(a));
    for (const [m, reach, from = -1, ball = m.geometry.boundingSphere] of cull) { const away = Math.hypot(ball.center.x - focus.x, ball.center.z - focus.z) - ball.radius; m.visible = away < reach && (from < 0 || away >= from); }
  };
  update(0, pts[0]);
  return { group, sun, sky: HAZE, fog: [280, 1500], update };
};

/* Its music: a surf-rock charge in E minor, and a sunny ride in G to go with it */
Sound.addSong?.('fontana', section => ({ tempo: 152, parts: {
  A: section('Em Em D D C C B B', `e5 . e5 g5 . f#5 e5 . | b5 . a5 g5 . f#5 e5 . | d5 . d5 f#5 . e5 d5 . | a5 . g5 f#5 . e5 d5 . |
    c5 . c5 e5 . d5 c5 . | g5 . f#5 e5 . d5 c5 . | b4 . d#5 . f#5 . a5 . | b5 - - . a5 f#5 d#5 .`),
  a: section('Em Em D D C C B Em', `e5 . e5 g5 . b5 e6 . | d6 . b5 g5 . f#5 e5 . | d5 . d5 f#5 . a5 d6 . | c6 . a5 f#5 . e5 d5 . |
    c5 . e5 g5 . c6 b5 . | a5 . g5 e5 . g5 a5 . | b5 . a5 f#5 . d#5 f#5 . | e5 - - . e5 e5 . .`),
  B: section('G D Em C G D C D', `b5 - . d6 . b5 g5 . | a5 - . d6 . a5 f#5 . | g5 - . b5 . g5 e5 . | e5 g5 . c6 - . b5 a5 |
    b5 - . d6 . e6 d6 . | a5 . d6 . f#5 . a5 . | g5 . e5 . c6 . b5 . | a5 - - . f#5 a5 d6 .`),
  C: section('C G D Em C G D D', `e5 - - - g5 - - - | d5 - - - b5 - - - | a5 - - - f#5 - - - | g5 - - - e5 - - - |
    c6 - - - b5 - a5 - | b5 - - - d6 - - - | a5 - - - d6 - - - | f#5 - - - . . . .`),
  D: section('Em G D A Em G D B', `e5 e5 . e5 g5 . a5 . | b5 b5 . b5 d6 . b5 . | a5 a5 . a5 f#5 . d5 . | e5 . a5 . c#6 . a5 . |
    e5 e5 . e5 g5 . a5 . | b5 . d6 . g6 . d6 . | f#6 . d6 . a5 . f#5 . | d#5 . f#5 . a5 . b5 .`) },
  form: [['A', 'pluck', 'chop', 1], ['a', 'pluck', 'roll', 2], ['B', 'reed', 'chop', 2], ['D', 'pluck', 'roll', 2], ['C', 'bell', 'pad', 1], ['a', 'reed', 'roll', 2], ['B', 'flute', 'chop', 2], ['D', 'reed', 'chop', 2, 2], ['C', 'flute', 'pad', 1, 2], ['a', 'pluck', 'roll', 2, 2]], starts: [0, 2, 3, 6] }));
