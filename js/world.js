/* The courses as places. World.create(renderer) -> { scene, sun, update(time, focus, race, lag) }: one scene that shows whichever course Track is on.
   Each course has a builder in World.sets: (renderer) -> { group, sun, sky, fog: [near, far], update }. This file builds Sunway Loop
   (road, rails, island, toy city, sky); coast.js builds Pelican Coast with the tools at the end of this file.
   Placement is by Track (s along the lap, d left of centre; d < 0 is the infield) and seeded, so the island is always the same.
   Static props are merged into a few big meshes, cut into sectors round the lap so whatever is off-screen is skipped.
   Works with a camera far plane of about 1000 or more (fog is complete at 950). */
{
  const T = THREE, Track = globalThis.Track.course('sunway'), { pts, N, L, HALF } = Track, TAU = Math.PI * 2;
  const SECTORS = 8, SHADOW_BOX = 100, SHADOW_MAP = 2048;
  const HORIZON = '#cfeffc';
  const RAINBOW = ['#ff4f5e', '#ff9a3c', '#ffdc3a', '#4fd46b', '#3fa9ff', '#9a6bff'];
  const PASTEL = ['#ffb3c7', '#ffd59a', '#fff1a8', '#b5ecc0', '#a9dcff', '#cdbcff', '#ffc2ee', '#a8efe4', '#ffffff'];

  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp01 = t => Math.max(0, Math.min(1, t));
  const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  let seed = 7;
  const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
  const pick = list => list[Math.floor(rnd() * list.length)];

  const LAST = 50;       // renderOrder for skies and seas: after everything solid, so that they are only worked out where they show

  /* ---------- geometry collector ---------- */
  const cache = {};
  const shape = (key, make) => cache[key] || (cache[key] = make());
  const unitBox = () => shape('box', () => new T.BoxGeometry(1, 1, 1));
  const unitBall = (w = 10, h = 7) => shape(`ball${w},${h}`, () => new T.SphereGeometry(1, w, h));
  const tapered = (top, sides, open) => shape(`cyl${top},${sides},${open}`, () => new T.CylinderGeometry(top, 1, 1, sides, 1, open)); // height 1, bottom radius 1
  const saucer = sides => shape('saucer' + sides, () => new T.CircleGeometry(1, sides).rotateX(-Math.PI / 2));

  class Batch {
    constructor() { this.pos = []; this.nor = []; this.col = []; this.idx = []; }
    get size() { return this.pos.length / 3; }
    vertex(x, y, z, nx, ny, nz, c) { this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.col.push(c.r, c.g, c.b); }
    add(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
      const m = new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)),
        Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s));
      const nm = new T.Matrix3().getNormalMatrix(m), v = new T.Vector3(), n = new T.Vector3(), c = new T.Color(color);
      const base = this.size, a = geo.attributes.position, b = geo.attributes.normal;
      for (let i = 0; i < a.count; i++) {
        v.fromBufferAttribute(a, i).applyMatrix4(m); n.fromBufferAttribute(b, i).applyMatrix3(nm).normalize();
        this.vertex(v.x, v.y, v.z, n.x, n.y, n.z, c);
      }
      for (let i = 0; i < geo.index.count; i++) this.idx.push(base + geo.index.getX(i));
      return this;
    }
    box(c, p, size, r) { return this.add(unitBox(), c, p, r, size); }
    ball(c, p, radius, w, h) { return this.add(unitBall(w, h), c, p, [0, 0, 0], radius); }
    cyl(c, p, radius, height, { top = 1, sides = 10, r, open = false } = {}) { return this.add(tapered(top, sides, open), c, p, r, [radius, height, radius]); }
    /* Copy another batch in, upright, turned by ry; tint multiplies its colours */
    stamp(src, x, y, z, ry = 0, scale = 1, tint = null) {
      const base = this.size, cs = Math.cos(ry), sn = Math.sin(ry), { pos: P, nor: M, col: C } = src;
      const tr = tint ? tint.r : 1, tg = tint ? tint.g : 1, tb = tint ? tint.b : 1;
      for (let i = 0; i < P.length; i += 3) {
        this.pos.push(x + (P[i] * cs + P[i + 2] * sn) * scale, y + P[i + 1] * scale, z + (P[i + 2] * cs - P[i] * sn) * scale);
        this.nor.push(M[i] * cs + M[i + 2] * sn, M[i + 1], M[i + 2] * cs - M[i] * sn);
        this.col.push(C[i] * tr, C[i + 1] * tg, C[i + 2] * tb);
      }
      for (const i of src.idx) this.idx.push(base + i);
      return this;
    }
    geometry() {
      const g = new T.BufferGeometry();
      for (const [name, data] of [['position', this.pos], ['normal', this.nor], ['color', this.col]]) g.setAttribute(name, new T.Float32BufferAttribute(data, 3));
      g.setIndex(this.idx);
      return g;
    }
    mesh(material, cast = false) { const m = new T.Mesh(this.geometry(), material); m.castShadow = cast; return m; }
  }

  /* Works on only the part of a big mesh that is in the picture, or in the shadow's reach, without more draw calls: its triangles are put in order along
     the way it stretches, in slices of `slice` metres, and each time it is drawn from the first slice that counts to the last. Returns the mesh */
  const frusta = [], matrix = new T.Matrix4(), ball = new T.Sphere();
  function frustumOf(camera, frame) {
    let f = frusta.find(q => q.camera === camera); if (!f) { if (frusta.length > 7) frusta.shift(); frusta.push(f = { camera, frame: -1, planes: new T.Frustum() }); }
    if (f.frame !== frame) { f.frame = frame; f.planes.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); }
    return f.planes;
  }
  function trim(mesh, slice = 12) {
    const { geometry: g } = mesh, P = g.attributes.position.array, all = g.index.array, n = all.length / 3; if (n < 200) return mesh;
    if (!g.boundingBox) g.computeBoundingBox();
    // the direction it stretches in: the main axis of where its triangles are, seen from above
    const X = new Float32Array(n), Z = new Float32Array(n); let mx = 0, mz = 0, xx = 0, zz = 0, xz = 0;
    for (let t = 0; t < n; t++) { const [a, b, c] = [all[t * 3] * 3, all[t * 3 + 1] * 3, all[t * 3 + 2] * 3]; mx += X[t] = (P[a] + P[b] + P[c]) / 3; mz += Z[t] = (P[a + 2] + P[b + 2] + P[c + 2]) / 3; }
    mx /= n; mz /= n; for (let t = 0; t < n; t++) { const x = X[t] - mx, z = Z[t] - mz; xx += x * x; zz += z * z; xz += x * z; }
    const turn = Math.atan2(2 * xz, xx - zz) / 2, ux = Math.cos(turn), uz = Math.sin(turn), slices = new Map();
    for (let t = 0; t < n; t++) { const k = Math.floor(((X[t] - mx) * ux + (Z[t] - mz) * uz) / slice); if (!slices.has(k)) slices.set(k, []); slices.get(k).push(t); }
    if (slices.size < 2) return mesh;
    const index = new all.constructor(all.length), parts = [], box = new T.Box3(), v = new T.Vector3(); let at = 0;
    for (const k of [...slices.keys()].sort((a, b) => a - b)) {
      const from = at; box.makeEmpty(); for (const t of slices.get(k)) for (let q = 0; q < 3; q++) box.expandByPoint(v.fromArray(P, (index[at++] = all[t * 3 + q]) * 3));
      parts.push({ from, to: at, ball: box.getBoundingSphere(new T.Sphere()) });
    }
    g.index.array.set(index);
    const range = (camera, frame) => {
      const f = frustumOf(camera, frame), seen = p => f.intersectsSphere(ball.copy(p.ball).applyMatrix4(mesh.matrixWorld)); let a = 0, b = parts.length - 1;
      while (a <= b && !seen(parts[a])) a++; while (b > a && !seen(parts[b])) b--;
      if (a > b) g.setDrawRange(0, 0); else g.setDrawRange(parts[a].from, parts[b].to - parts[a].from);
    }, whole = () => g.setDrawRange(0, Infinity);
    mesh.onBeforeRender = (renderer, scene, camera) => range(camera, renderer.info.render.frame); mesh.onAfterRender = whole;
    mesh.onBeforeShadow = (renderer, object, camera, shadowCamera) => range(shadowCamera, renderer.info.render.frame); mesh.onAfterShadow = whole;
    return mesh;
  }

  /* A wide mesh, such as the ground, as squares of `size` metres that share its vertices. The squares are added to the group */
  function tiles(group, mesh, size) {
    const { geometry: g } = mesh, P = g.attributes.position.array, all = g.index.array, squares = new Map();
    for (let t = 0; t < all.length; t += 3) { const k = [0, 2].map(a => Math.floor((P[all[t] * 3 + a] + P[all[t + 1] * 3 + a] + P[all[t + 2] * 3 + a]) / 3 / size)).join(); if (!squares.has(k)) squares.set(k, []); squares.get(k).push(all[t], all[t + 1], all[t + 2]); }
    for (const list of squares.values()) {
      const part = new T.BufferGeometry(), box = new T.Box3(), v = new T.Vector3(); for (const name in g.attributes) part.setAttribute(name, g.attributes[name]);
      for (const i of list) box.expandByPoint(v.fromArray(P, i * 3)); part.setIndex(list); part.boundingBox = box; part.boundingSphere = box.getBoundingSphere(new T.Sphere());
      const m = new T.Mesh(part, mesh.material); m.receiveShadow = mesh.receiveShadow; group.add(m);
    }
  }

  /* Tells three.js where the instances of a mesh are now, `size` metres big each, so that it is skipped when none is in the picture */
  function fit(mesh, size) {
    const M = mesh.instanceMatrix.array, s = mesh.boundingSphere ||= new T.Sphere(); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0, n = mesh.count * 16; i < n; i += 16) if (M[i + 15] && (M[i] || M[i + 1] || M[i + 2])) { const x = M[i + 12], y = M[i + 13], z = M[i + 14]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    mesh.visible = x0 <= x1; mesh.frustumCulled = true; if (!mesh.visible) return;
    s.center.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); s.radius = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + size;
  }

  /* ---------- the lie of the land ---------- */
  const wave = (x, z) => 0.55 * Math.sin(x * 0.023 + 1.3) * Math.cos(z * 0.027 + 0.4) + 0.3 * Math.sin(x * 0.047 - z * 0.041) + 0.15 * Math.cos(x * 0.09 + z * 0.08);
  /* Track.project for anywhere on the map, quick enough to call thousands of times */
  function nearest(x, z) {
    let best = Infinity, hint = 0;
    for (let i = 0; i < N; i += 6) { const p = pts[i], q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < best) { best = q; hint = i; } }
    return Track.project(x, z, hint);
  }
  const CITY = { x: -10, z: -62 };
  const cityness = (x, z) => 1 - smooth(0.75, 1.1, Math.hypot((x - CITY.x) / 215, (z - CITY.z) / 72));

  function makeLand() {
    const X0 = -430, Z0 = -315, CELL = 5, W = 169, H = 139;
    const height = new Float32Array(W * H), seen = new Float32Array(W * H), dist = new Float32Array(W * H), flat = new Float32Array(W * H);
    for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q++) {
      const x = X0 + i * CELL, z = Z0 + j * CELL, p = nearest(x, z), D = p.dist, w = wave(x, z);
      // road height nearby, easing into an average of all the road around so there is no crease between two legs of the lap
      let sum = 0, weight = 0;
      if (D > 22) for (let k = 0; k < N; k += 12) { const r = pts[k], u = 1 / ((r.x - x) ** 2 + (r.z - z) ** 2) ** 2; sum += r.y * u; weight += u; }
      const roadY = D > 22 ? lerp(p.y, sum / weight, smooth(22, 48, D)) : p.y;
      let y = roadY - 0.35;
      if (p.d < 0) y = lerp(y, lerp(9 + w * 7, 10, cityness(x, z)), smooth(20, 78, D));
      else y = lerp(lerp(y, 5 + w * 4, smooth(22, 60, D)), -5, smooth(42, 92, D + w * 14));
      y += w * 1.6 * smooth(20, 40, D) * (y > 0 ? 1 : 0.3);
      seen[q] = y; dist[q] = D; flat[q] = p.d < 0 ? 1 : 0;
      height[q] = y - 1.1 * (1 - smooth(13.5, 16.5, D));      // tucked well under the road deck
    }
    const sample = (field, x, z) => {
      const fx = Math.max(0, Math.min(W - 1.001, (x - X0) / CELL)), fz = Math.max(0, Math.min(H - 1.001, (z - Z0) / CELL));
      const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, q = j * W + i;
      return lerp(lerp(field[q], field[q + 1], u), lerp(field[q + W], field[q + W + 1], u), v);
    };
    return { X0, Z0, CELL, W, H, height, seen, dist, infield: flat, y: (x, z) => sample(height, x, z) };
  }

  /* ---------- textures ---------- */
  function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
  function texture(c, renderer, repeat = false) {
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace; t.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
    if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
    return t;
  }
  const FONT = '"Arial Black", "Arial Rounded MT Bold", "Trebuchet MS", Arial, sans-serif';
  function fitText(g, text, x, y, size, maxWidth) {
    g.font = `900 ${size}px ${FONT}`;
    const w = g.measureText(text).width;
    if (w > maxWidth) g.font = `900 ${Math.floor(size * maxWidth / w)}px ${FONT}`;
    g.fillText(text, x, y);
  }

  /* One tile of road: 30 m across, two dash periods long */
  const ROAD_TILES = Math.round(L / 24);
  function roadTexture(renderer) {
    return texture(canvas(1024, 1024, (g, w, h) => {
      const m = w / 30, box = (d0, d1, y0, y1, c) => { g.fillStyle = c; g.fillRect((d0 + 15) * m, y0 * h, (d1 - d0) * m, (y1 - y0) * h); };
      g.fillStyle = '#929cba'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 4200; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.055)' : 'rgba(40,40,90,.055)'; g.fillRect(rnd(0, w), rnd(0, h - 5), rnd(2, 6), rnd(2, 5)); }
      for (const d of [-9.75, -3.25, 3.25, 9.75]) box(d - 1.5, d + 1.5, 0, 1, 'rgba(255,255,255,.045)');   // lanes polished by traffic
      for (const d of [-6.5, 0, 6.5]) for (const y of [0.05, 0.55]) box(d - 0.19, d + 0.19, y, y + 0.21, '#ffffff');
      for (const e of [-1, 1]) {
        box(Math.min(e * 12.75, e * 13.1), Math.max(e * 12.75, e * 13.1), 0, 1, '#ffd21f');
        for (let i = 0; i < 12; i++) box(Math.min(e * 13.6, e * 15), Math.max(e * 13.6, e * 15), i / 12, (i + 1) / 12, i % 2 ? '#ffffff' : '#f5364b');
      }
    }), renderer, true);
  }

  /* All lettering in one picture: cells[name] = [x, y, w, h] in pixels */
  const cells = {};
  function signAtlas(renderer) {
    return texture(canvas(2048, 2048, g => {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const cell = (name, x, y, w, h, draw) => { cells[name] = [x, y, w, h]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(w, h); g.restore(); };
      cell('start', 0, 0, 2048, 256, (w, h) => {
        g.fillStyle = '#2b3bd1'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 64; i++) for (let j = 0; j < 2; j++) for (const y of [0, h - 32]) { g.fillStyle = (i + j) % 2 ? '#ffffff' : '#1c2150'; g.fillRect(i * 32, y + j * 16, 32, 16); }
        g.fillStyle = '#ffe03a'; g.strokeStyle = '#151b63'; g.lineWidth = 18; g.lineJoin = 'round';
        g.font = `900 150px ${FONT}`; g.strokeText('START / FINISH', w / 2, h / 2 + 8); g.fillText('START / FINISH', w / 2, h / 2 + 8);
        for (const x of [170, w - 170]) star(g, x, h / 2, 62, '#ff5fa2');
      });
      const roads = [
        ['Breezy Bay', '2 km', 0, '#0aa860'], ['Lemonade Springs', 'EXIT 7', 0.7, '#0aa860'], ['Marshmallow Hts', 'EXIT 12', 0, '#0aa860'], ['Pogo Point', 'keep bouncing', -0.7, '#0aa860'],
        ['Tumbleton', 'pop. 9 racers', 0, '#0aa860'], ['Kite Hill', 'hold on to hats', 0.7, '#0aa860'], ['Sunway Loop', 'all lanes', 0, '#1f7be0'], ['Wobble Beach', 'EXIT 99', -0.7, '#0aa860'],
      ];
      roads.forEach(([title, sub, arrow, c], i) => cell('road' + i, (i % 4) * 512, 256 + Math.floor(i / 4) * 256, 512, 256, (w, h) => {
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
        g.fillStyle = c; g.beginPath(); g.roundRect(12, 12, w - 24, h - 24, 26); g.fill();
        g.fillStyle = '#ffffff'; fitText(g, title, w / 2, 88, 74, w - 70); g.fillStyle = '#fff3a0'; fitText(g, sub, w / 2 - 45, 180, 48, w - 200);
        g.save(); g.translate(w - 78, 178); g.rotate(arrow); g.fillStyle = '#ffffff';
        g.beginPath(); g.moveTo(0, -48); g.lineTo(38, 0); g.lineTo(14, 0); g.lineTo(14, 44); g.lineTo(-14, 44); g.lineTo(-14, 0); g.lineTo(-38, 0); g.fill(); g.restore();
      }));
      const ads = [
        ['ZOOMIES', 'the cereal that runs away', '#ff7a2f', '#ffe95c', '#fff'], ['SNAILWAY MAIL', 'it will get there. probably.', '#7a5cff', '#c9ff6b', '#fff'],
        ['SOCKFINDER 3000', 'finds one. never both.', '#12b5c9', '#ffffff', '#083a55'], ["GRAN'S JET FUEL", 'now with real raspberries', '#ff4f8b', '#fff3b0', '#fff'],
        ['NAPS-TO-GO', 'zzz in 30 minutes or less', '#2f6bff', '#a8f0ff', '#fff'], ['HONK & SONS', 'fine horns since Tuesday', '#ffd22e', '#e5304f', '#5a2a00'],
      ];
      ads.forEach(([brand, line, c, c1, c2], i) => cell('ad' + i, (i % 3) * 682, 768 + Math.floor(i / 3) * 342, 680, 340, (w, h) => {
        g.fillStyle = c; g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(255,255,255,.16)';
        for (let k = 0; k < 12; k++) { g.beginPath(); g.moveTo(w / 2, h * 0.42); g.arc(w / 2, h * 0.42, 600, k * TAU / 12, (k + 0.5) * TAU / 12); g.fill(); }
        g.fillStyle = c1; fitText(g, brand, w / 2, h * 0.42, 120, w - 70);
        g.fillStyle = c2; fitText(g, line, w / 2, h * 0.75, 46, w - 90);
        g.strokeStyle = '#ffffff'; g.lineWidth = 20; g.strokeRect(0, 0, w, h);
      }));
      for (const [name, dir, x] of [['bendLeft', -1, 0], ['bendRight', 1, 256]]) cell(name, x, 1460, 256, 256, (w, h) => {
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd21f'; g.fillRect(12, 12, w - 24, h - 24);
        g.fillStyle = '#e8274b'; g.translate(w / 2, h / 2); g.scale(dir, 1);
        g.beginPath(); g.moveTo(-62, -92); g.lineTo(4, -92); g.lineTo(76, 0); g.lineTo(4, 92); g.lineTo(-62, 92); g.lineTo(10, 0); g.fill();
      });
    }), renderer);
  }
  function star(g, x, y, r, c) {
    g.fillStyle = c; g.strokeStyle = '#fff'; g.lineWidth = 10; g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.48 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    g.closePath(); g.stroke(); g.fill();
  }

  /* Upright textured panels, in world space */
  class Panels {
    constructor() { this.pos = []; this.uv = []; this.idx = []; }
    /* Centre, heading of a driver looking straight at it, size, atlas cell */
    add(x, y, z, h, w, tall, name) {
      const [cx, cy, cw, ch] = cells[name], b = this.pos.length / 3, rx = -Math.cos(h) * w / 2, rz = Math.sin(h) * w / 2;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        this.pos.push(x + rx * u, y + v * tall / 2, z + rz * u);
        this.uv.push((cx + (u > 0 ? cw - 2 : 2)) / 2048, 1 - (cy + (v > 0 ? 2 : ch - 2)) / 2048);
      }
      this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    mesh(map) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2)); g.setIndex(this.idx);
      return new T.Mesh(g, new T.MeshBasicMaterial({ map, color: '#ffffff' }));
    }
  }

  /* ---------- road ---------- */
  /* A strip lying on the road from s0 to s1, d0 to d1; uv.x runs left to right as the driver sees it, uv.y forwards */
  function strip(out, s0, s1, d0, d1, lift, across, uvAt) {
    const stops = [s0];
    for (let i = Math.ceil(s0 / (L / N) + 1e-6); i * (L / N) < s1 - 1e-6; i++) stops.push(i * (L / N));
    stops.push(s1);
    const row = across + 1, base = out.pos.length / 3;
    stops.forEach((s, r) => {
      for (let c = 0; c <= across; c++) {
        const f = c / across, p = Track.point(s, lerp(d1, d0, f)), t = (s - s0) / (s1 - s0);
        out.pos.push(p.x, p.y + lift, p.z); out.nor.push(0, 1, 0); out.uv.push(...(uvAt ? uvAt(f, t) : [f, t]));
        if (r && c) { const q = base + r * row + c; out.idx.push(q - row - 1, q - row, q - 1, q - 1, q - row, q); }
      }
    });
  }
  function stripMesh(build, material) {
    const o = { pos: [], nor: [], uv: [], idx: [] };
    build(o);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(o.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(o.nor, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(o.uv, 2)); g.setIndex(o.idx);
    const m = new T.Mesh(g, material); m.receiveShadow = true;
    return m;
  }
  const decal = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 };

  function addRoad(scene, renderer) {
    scene.add(stripMesh(o => strip(o, 0, L, -HALF - 0.05, HALF + 0.05, 0, 4, (f, t) => [f, t * ROAD_TILES]), new T.MeshLambertMaterial({ map: roadTexture(renderer) })));
    const chequer = texture(canvas(1024, 192, (g, w, h) => {
      for (let i = 0; i < 20; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#ffffff' : '#20244a'; g.fillRect(i * w / 20, j * h / 4, w / 20 + 1, h / 4 + 1); }
    }), renderer);
    scene.add(stripMesh(o => strip(o, 0, 6, -HALF, HALF, 0.03, 6), new T.MeshLambertMaterial({ map: chequer, ...decal })));

    const pulse = { value: 0 };
    const glow = new T.ShaderMaterial({
      uniforms: { time: pulse }, transparent: true, depthWrite: false, ...decal,
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 v; uniform float time;
        void main(){
          vec2 p = (v - .5) * vec2(6.8, 7.);
          vec2 q = abs(p) - vec2(2.6, 2.7); float edge = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .7, aa = fwidth(edge) + .02;
          float c = (p.y + abs(p.x) * .8 + 2.6) / 2.1, saw = abs(fract(c) - .5), w = fwidth(c) + .02;
          float chev = smoothstep(.27 + w, .27 - w, saw) * step(abs(p.x), 2.55) * step(0., c) * step(c, 3.);
          float beat = .5 + .5 * sin(time * 5. - floor(c) * 1.5);
          vec3 col = mix(vec3(1., .03, .25), vec3(1., .2, .01), v.y);
          col = mix(col, mix(vec3(1., .55, .0), vec3(1., .95, .16), beat), chev);
          col = mix(col, vec3(1., .95, .75), smoothstep(-.32 - aa, -.32 + aa, edge));
          gl_FragColor = vec4(col, 1. - smoothstep(-aa, aa, edge));
          #include <colorspace_fragment>
        }`,
    });
    scene.add(stripMesh(o => Track.pads.forEach(p => strip(o, p.s - 3.5, p.s + 3.5, p.d - 3.4, p.d + 3.4, 0.045, 3)), glow));
    return pulse;
  }

  /* Guardrail cross-section, outwards from the road: [d, y], then the colour of the face that follows */
  const RAIL = [[15, -0.1, 'base'], [15, 0.4, 'beam'], [15, 0.95, 'beam'], [15.16, 1.14, 'beam'], [15.6, 1.14, 'beam'], [15.7, 0.3, 'base'], [16.4, -3]];
  function addRails(sector) {
    const red = new T.Color('#f5364b'), white = new T.Color('#ffffff'), base = new T.Color('#e4e9f5');
    for (let i = 0; i < N; i++) for (const side of [1, -1]) {
      const b = sector(pts[i].s), ends = [pts[i], pts[(i + 1) % N]], beam = i % 4 < 2 ? red : white;
      for (let k = 0; k + 1 < RAIL.length; k++) {
        const [d0, y0, kind] = RAIL[k], [d1, y1] = RAIL[k + 1], len = Math.hypot(d1 - d0, y1 - y0), q = b.size;
        const nd = -(y1 - y0) / len * side, ny = (d1 - d0) / len, c = kind === 'beam' ? beam : base;
        for (const p of ends) {
          const cs = Math.cos(p.h), sn = Math.sin(p.h);
          for (const [d, y] of [[d0 * side, y0], [d1 * side, y1]]) b.vertex(p.x + cs * d, p.y + y, p.z - sn * d, cs * nd, ny, -sn * nd, c);
        }
        if (side > 0) b.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); else b.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
    }
  }

  /* ---------- land, sea, sky ---------- */
  function addLand(scene, renderer, land) {
    const { X0, Z0, CELL, W, H, height, seen, dist, infield } = land, count = W * H;
    const P = new Float32Array(count * 3), M = new Float32Array(count * 3), C = new Float32Array(count * 3), U = new Float32Array(count * 2), idx = [];
    const [lush, lime, sun, sand, wet, paving] = ['#4cc93f', '#7ddd48', '#b4ec5c', '#ffe7a3', '#f1cf83', '#f6e6cf'].map(c => new T.Color(c)), c = new T.Color(), n = new T.Vector3();
    for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q++) {
      const x = X0 + i * CELL, z = Z0 + j * CELL, y = seen[q], w = wave(x * 1.7 + 40, z * 1.7);
      P.set([x, height[q], z], q * 3); U.set([x / 14, z / 14], q * 2);
      const l = seen[q - (i > 0)], r = seen[q + (i < W - 1)], a = seen[q - (j > 0 ? W : 0)], b = seen[q + (j < H - 1 ? W : 0)];
      n.set(l - r, 2 * CELL, a - b).normalize(); M.set([n.x, n.y, n.z], q * 3);
      c.copy(lush).lerp(lime, smooth(-0.5, 0.25, w)).lerp(sun, smooth(0.2, 0.75, w) * 0.8);
      if (infield[q]) c.lerp(paving, 0.85 * smooth(0.55, 0.9, cityness(x, z)) * smooth(-0.3, 0.1, wave(x * 2.3, z * 2.3 + 9)));
      else c.lerp(sand, 1 - smooth(2.2, 3.4, y + w * 0.6)).lerp(wet, 1 - smooth(0.2, 0.9, y));
      C.set([c.r, c.g, c.b], q * 3);
      if (i && j) {
        const quad = [q - W - 1, q - W, q - 1, q];
        if (quad.every(k => dist[k] < 11) || quad.every(k => height[k] < -2.5)) continue;   // under the road, or deep under water
        idx.push(quad[0], quad[2], quad[1], quad[1], quad[2], quad[3]);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(M, 3));
    g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(idx);
    const tufts = texture(canvas(256, 256, (k, w, h) => {
      k.fillStyle = '#f3f3f3'; k.fillRect(0, 0, w, h); k.lineCap = 'round';
      for (let i = 0; i < 46; i++) {
        const x = rnd(16, w - 16), y = rnd(20, h - 10); k.strokeStyle = i % 2 ? '#ffffff' : '#dfe6df'; k.lineWidth = 4;
        for (const lean of [-6, 0, 6]) { k.beginPath(); k.moveTo(x + lean * 0.4, y); k.lineTo(x + lean, y - 10); k.stroke(); }
      }
    }), renderer, true);
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, map: tufts })); m.receiveShadow = true; scene.add(m);
  }

  /* One plane; its picture is painted from the depth of the sea bed, so shallows and foam follow the coast */
  function addSea(scene, renderer, land, time) {
    const { W, H, seen, X0, Z0, CELL } = land, S = 3, w = (W - 1) * S, h = (H - 1) * S;
    const map = texture(canvas(w, h, g => {
      const img = g.createImageData(w, h), stops = [[0, [255, 255, 255]], [0.45, [225, 255, 250]], [0.8, [120, 236, 232]], [2.2, [66, 212, 238]], [4.7, [36, 160, 240]]];
      for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) {
        const i = Math.floor(x / S), j = Math.floor(y / S), u = (x % S) / S, v = (y % S) / S, q = j * W + i;
        const depth = Math.max(0, -lerp(lerp(seen[q], seen[q + 1], u), lerp(seen[q + W], seen[q + W + 1], u), v));
        let k = 1; while (k < stops.length - 1 && depth > stops[k][0]) k++;
        const [a, ca] = stops[k - 1], [b, cb] = stops[k], f = clamp01((depth - a) / (b - a));
        for (let e = 0; e < 3; e++) img.data[o + e] = lerp(ca[e], cb[e], f);
        img.data[o + 3] = 255;
      }
      g.putImageData(img, 0, 0);
    }), renderer);
    const R = 1300, g = new T.PlaneGeometry(R * 2, R * 2, 16, 16).rotateX(-Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - X0) / ((W - 1) * CELL), 1 - (p.getZ(i) - Z0) / ((H - 1) * CELL)); // beyond the picture the edge colour carries on
    const mat = new T.MeshBasicMaterial({ map });
    mat.onBeforeCompile = s => {
      s.uniforms.time = time;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 sea;').replace('#include <begin_vertex>', '#include <begin_vertex>\nsea = position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 sea; uniform float time;').replace('#include <map_fragment>', `#include <map_fragment>
        { float a = sin(sea.x * .16 + sin(sea.y * .11 + time * .5) * 1.6) * sin(sea.y * .42 + sin(sea.x * .09) * 2. + time * .7);
          diffuseColor.rgb += .16 * smoothstep(.8, .9, a) * (1. - smoothstep(.02, .5, fwidth(a))); }`);
    };
    scene.add(new T.Mesh(g, mat));
  }

  function addSky(scene, sunDir) {
    const sky = new T.Mesh(new T.SphereGeometry(1, 24, 16), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { low: { value: new T.Color(HORIZON) }, mid: { value: new T.Color('#6cc8ff') }, high: { value: new T.Color('#1f86f5') }, sun: { value: sunDir } },
      vertexShader: 'varying vec3 v; void main(){ v = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 v; uniform vec3 low, mid, high, sun;
        void main(){ vec3 n = normalize(v); float y = max(n.y, 0.), s = dot(n, sun);
          vec3 c = mix(mix(low, mid, smoothstep(.0, .22, y)), high, smoothstep(.18, .85, y));
          c = mix(c, vec3(1., .98, .82), .45 * smoothstep(.93, 1., s) + .55 * smoothstep(.9955, .9965, s));
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }));
    sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
  }

  /* ---------- things to stamp about the place ---------- */
  function makePlants() {
    const round = new Batch().cyl('#b8733f', [0, 1.2, 0], 0.5, 2.6, { top: 0.7, sides: 7, open: true })
      .ball('#3fbf4a', [0, 4.2, 0], [2.5, 2.2, 2.5], 11, 6).ball('#55d153', [0.9, 5.7, 0.4], [1.8, 1.6, 1.8], 9, 6).ball('#6fe05c', [-0.8, 6.1, -0.5], [1.5, 1.4, 1.5], 8, 5);
    const lolly = new Batch().cyl('#b8733f', [0, 1.5, 0], 0.4, 3.2, { top: 0.7, sides: 6, open: true }).ball('#6fdc50', [0, 5, 0], [2.3, 2.7, 2.3], 10, 7);
    const pine = new Batch().cyl('#a5663a', [0, 0.8, 0], 0.5, 1.8, { sides: 6, open: true });
    [['#1fa866', 2, 2.7], ['#2abb70', 4.1, 2.2], ['#3dce7d', 6.1, 1.6]].forEach(([c, y, r]) => pine.cyl(c, [0, y + 1, 0], r, 3.2, { top: 0.04, sides: 10 }));
    const palm = new Batch();
    for (let i = 0; i < 4; i++) palm.cyl(i % 2 ? '#d49a5c' : '#c08448', [0.12 * i * i, 0.8 + i * 1.6, 0], 0.42 - i * 0.04, 1.75, { top: 0.8, sides: 6, open: true, r: [0, 0, -0.08 - i * 0.07] });
    for (let i = 0; i < 7; i++) {
      const a = i * TAU / 7, c = i % 2 ? '#35c25a' : '#58d655';
      for (const [r, y, tilt, len] of [[1.1, 6.75, 0.1, 2.4], [2.9, 6.15, 0.65, 2.3]]) palm.add(unitBall(5, 3), c, [1.35 + Math.cos(a) * r, y, -Math.sin(a) * r], [0, a, -tilt], [len / 1.7, 0.16, 0.55]);
    }
    palm.ball('#9a5b30', [1.5, 6.3, 0.4], 0.36, 5, 3).ball('#9a5b30', [1, 6.3, -0.3], 0.36, 5, 3);
    const bush = new Batch().ball('#45c94c', [0, 0.6, 0], [1.5, 1.15, 1.3], 9, 5).ball('#66db55', [1.1, 0.45, 0.4], [1, 0.8, 1], 7, 4).ball('#38b84a', [-1.1, 0.4, -0.1], [0.95, 0.75, 0.95], 7, 4);
    const berries = new Batch().stamp(bush, 0, 0, 0);
    for (let i = 0; i < 9; i++) { const a = i * 2.4; berries.ball('#ff5f8f', [Math.cos(a) * 1.05, 0.85 + 0.35 * Math.sin(i * 1.7), Math.sin(a) * 0.95], 0.2, 4, 2); }
    const flowers = ['#ff5f9e', '#ffffff', '#ffd52e', '#b678ff', '#ff7d3c'].map(c => {
      const f = new Batch();
      for (let i = 0; i < 5; i++) {
        const a = i * 2.51, r = 0.45 * Math.sqrt(i) + 0.05, x = Math.cos(a) * r, z = Math.sin(a) * r, y = 0.6 + (i % 3) * 0.14;
        f.cyl('#2fa84a', [x, y / 2, z], 0.05, y, { sides: 3, open: true });
        // two crossed petal discs, tipped towards both sides of the road, and a button
        f.add(saucer(7), c, [x, y, z], [0.5, a, 0], 0.32).add(saucer(7), c, [x, y, z], [-0.5, a, 0], 0.32).add(saucer(5), c === '#ffd52e' ? '#ff9b2e' : '#ffd52e', [x, y + 0.09, z], [0, 0, 0], 0.13);
      }
      return f;
    });
    return { round, lolly, pine, palm, bush, berries, flowers };
  }

  function building(b, x, y, z, w, d, h, c) {
    const kind = rnd(), trim = pick(['#ff7f9f', '#5bb8ff', '#ffb03c', '#8b7bff', '#3ccfb4', '#ff8a5c']), glass = new T.Color(pick(['#5fb4f0', '#6cc9f2', '#7c9cf0']));
    if (kind < 0.24) {                                       // round tower with a dome or party-hat roof
      const r = Math.min(w, d) / 2;
      b.cyl(c, [x, y + h / 2 - 1, z], r, h + 2, { sides: 16 }).cyl('#ffffff', [x, y + h, z], r * 1.08, 0.7, { sides: 16 });
      if (kind < 0.12) b.ball(trim, [x, y + h + 0.2, z], [r * 0.96, r * 0.8, r * 0.96], 14, 8); else b.cyl(trim, [x, y + h + r * 0.8, z], r * 1.08, r * 1.6, { top: 0.03, sides: 16 });
      for (let f = 3; f < h - 1.5; f += 3.2) b.cyl(glass, [x, y + f, z], r + 0.06, 1.3, { sides: 16, open: true });
      return;
    }
    b.box(c, [x, y + h / 2 - 1, z], [w, h + 2, d]);
    if (kind < 0.5) { b.add(shape('roof', () => new T.CylinderGeometry(0.02, 0.7071, 1, 4).rotateY(Math.PI / 4)), trim, [x, y + h + 2, z], [0, 0, 0], [w * 1.12, 4, d * 1.12]); }
    else if (kind < 0.75) b.box('#ffffff', [x, y + h, z], [w + 0.8, 0.8, d + 0.8]).box(trim, [x, y + h + 1.6, z], [w * 0.6, 2.6, d * 0.6]).cyl('#ffffff', [x, y + h + 5, z], 0.18, 5, { sides: 5 }).ball('#ff4f5e', [x, y + h + 7.6, z], 0.55, 7, 5);
    else b.box(trim, [x, y + h + 0.2, z], [w + 0.7, 1.2, d + 0.7]);
    for (const [nx, nz, half, off] of [[0, 1, w / 2, d / 2], [0, -1, w / 2, d / 2], [1, 0, d / 2, w / 2], [-1, 0, d / 2, w / 2]]) {
      const cols = Math.max(2, Math.floor(half * 2 / 2.7)), gap = half * 2 / cols;
      for (let f = 2.2; f < h - 1.8; f += 3) for (let k = 0; k < cols; k++) {
        const u = -half + gap * (k + 0.5), q = b.size;
        for (const [a, e] of [[-0.75, -0.85], [0.75, -0.85], [0.75, 0.85], [-0.75, 0.85]])
          b.vertex(x + nx * (off + 0.07) + nz * (u + a), y + f + e, z + nz * (off + 0.07) - nx * (u + a), nx, 0, nz, glass);
        b.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      }
    }
  }

  /* ---------- everything along and around the road ---------- */
  function addScenery(scene, land, atlas) {
    const near = Array.from({ length: SECTORS }, () => new Batch()), far = Array.from({ length: SECTORS }, () => new Batch()), town = new Batch(), panels = new Panels();
    const sectorOf = s => Math.min(SECTORS - 1, Math.floor(Track.mod(s, L) / L * SECTORS)), sector = s => near[sectorOf(s)];
    const taken = [];                                        // circles already built on
    const claim = (x, z, r) => taken.push([x, z, r]);
    const free = (x, z, r) => taken.every(t => Math.hypot(t[0] - x, t[1] - z) > t[2] + r);
    const clearOfRoad = (x, z, r) => nearest(x, z).dist > 19 + r;
    /* A batch in road coordinates at s: x = metres left, y above the road, z forwards */
    const atRoad = (s, build) => { const p = Track.at(s), b = new Batch(); build(b); sector(s).stamp(b, p.x, p.y, p.z, p.h); return p; };
    const panelAt = (s, d, y, w, h, name, turn = 0) => { const p = Track.point(s, d); panels.add(p.x, p.y + y, p.z, p.h + turn, w, h, name); };
    const place = (s, d, r) => { const p = Track.point(s, d); claim(p.x, p.z, r); return p; };

    addRails(sector);

    // Start gantry
    const gate = 3;
    atRoad(gate, b => {
      for (const e of [-1, 1]) {
        for (let i = 0; i < 8; i++) b.cyl(i % 2 ? '#ffffff' : '#ff4f8b', [e * 18, -2 + i * 2.1 + 1.05, 0], 1.05, 2.1, { sides: 14, open: true });
        b.cyl('#ffd21f', [e * 18, 15.1, 0], 1.4, 0.6, { sides: 14 }).ball('#ffd21f', [e * 18, 16.4, 0], 1.35, 14, 10).cyl('#5b6cf0', [e * 18, 0, 0], 1.7, 2.4, { sides: 14 });
      }
      b.box('#2b3bd1', [0, 12.2, 0], [35, 4.1, 1.1]).box('#ffd21f', [0, 14.45, 0], [35.6, 0.5, 1.5]).box('#ffd21f', [0, 9.95, 0], [35.6, 0.5, 1.5]);
      for (let i = -5; i <= 5; i++) b.cyl('#ffffff', [i * 3, 15.8, 0], 0.09, 2.6, { sides: 5 }).box(RAINBOW[(i + 6) % 6], [i * 3 - 0.75, 16.5, 0], [1.5, 1, 0.08]);
    });
    panelAt(gate - 0.62, 0, 12.2, 32.6, 4.07, 'start');
    panelAt(gate + 0.62, 0, 12.2, 32.6, 4.07, 'start', Math.PI);
    place(gate, 18, 4); place(gate, -18, 4);

    // Grandstands full of cheerful blobs
    for (const [s, d] of [[34, 28], [62, 28], [34, -28]]) {
      const p = place(s, d, 17), b = new Batch(), e = Math.sign(d);
      for (let r = 0; r < 5; r++) {
        b.box(r % 2 ? '#ffffff' : '#5bb8ff', [e * (r * 2 - 4), -1 + r * 0.6, 0], [2, 4 + r * 1.2, 24]);
        for (let i = 0; i < 13; i++) if (rnd() < 0.86) {
          const x = e * (r * 2 - 4), y = 1.45 + r * 1.2, z = -10.8 + i * 1.8, c = pick(RAINBOW);
          b.cyl(c, [x, y, z], 0.55, 1.1, { top: 0.7, sides: 6, open: true }).ball(pick(['#ffd9b8', '#c98a5b', '#ffe07a', '#9be0ff', '#8a5a3c']), [x, y + 0.95, z], 0.5, 6, 3);
        }
      }
      b.box('#ff4f8b', [e * 1, 12, 0], [12.5, 0.5, 25.5], [0, 0, e * 0.12]);
      for (const z of [-11.5, 0, 11.5]) b.cyl('#ffffff', [e * 5.6, 5, z], 0.25, 14.4, { sides: 6 });
      sector(s).stamp(b, p.x, p.y + 0.2, p.z, p.h);
    }

    // Overhead direction signs
    [[150, 0, 1], [505, 2, 5], [805, 3, 7], [1085, 4, 2], [1345, 5, 6], [1565, 1, 6]].forEach(([s, a, c]) => {
      atRoad(s, b => {
        for (const e of [-1, 1]) b.cyl('#dfe6f2', [e * 17.6, 5, 0], 0.5, 15, { sides: 8 }).cyl('#ffb52e', [e * 17.6, 0, 0], 0.95, 2.4, { sides: 8 }).ball('#ffffff', [e * 17.6, 12.7, 0], 0.7, 8, 6);
        for (const y of [10.2, 12]) b.box('#dfe6f2', [0, y, 0.25], [35.2, 0.4, 0.4]);
        for (const x of [-7.5, 7.5]) b.box('#eef3fa', [x, 11.4, -0.1], [11.4, 5.7, 0.3]);
      });
      panelAt(s - 0.3, 7.5, 11.4, 11, 5.4, 'road' + a); panelAt(s - 0.3, -7.5, 11.4, 11, 5.4, 'road' + c);
      place(s, 17.6, 2); place(s, -17.6, 2);
    });

    // Chevron boards round the outside of sharp bends
    for (let s = 6; s < L; s += 11) {
      const { k } = Track.at(s);
      if (Math.abs(k) < 1 / 100) continue;
      const d = -Math.sign(k) * 18.2;
      if (!free(Track.point(s, d).x, Track.point(s, d).z, 2)) continue;
      const turn = Math.sign(k) * 0.35, p = place(s, d, 2.4), b = new Batch();
      for (const x of [-1.1, 1.1]) b.cyl('#ffffff', [x, 0.8, 0.2], 0.16, 4.4, { sides: 6 });
      b.box('#ffffff', [0, 3.1, 0.12], [3.4, 3.4, 0.2]);
      sector(s).stamp(b, p.x, p.y, p.z, p.h + turn);
      panels.add(p.x, p.y + 3.1, p.z, p.h + turn, 3.2, 3.2, k > 0 ? 'bendLeft' : 'bendRight');
    }

    // Rainbow arches on the hilltop
    for (let i = 0; i < 5; i++) {
      const s = 1165 + i * 21;
      atRoad(s, b => {
        RAINBOW.forEach((c, k) => b.add(shape('arc' + k, () => new T.TorusGeometry(21.6 - k * 0.8, 0.46, 6, 24, Math.PI)), c, [0, 0, 0]));
        for (const e of [-1, 1]) for (const [x, y, z, r] of [[19.8, 0.7, 0, 1.9], [21.6, 0.5, 1, 1.6], [18.6, 0.3, 1.1, 1.2], [20, 0.4, -1.7, 1.4]]) b.ball('#ffffff', [e * x, y, z], r, 9, 6);
      });
      place(s, 20, 4); place(s, -20, 4);
    }

    // Billboards
    [[112, -31], [330, 33], [655, -31], [905, -32], [1105, 32], [1430, 32]].forEach(([s, d], i) => {
      const p = place(s, d, 11), turn = Math.sign(d) * 0.3, b = new Batch(), foot = land.y(p.x, p.z) - p.y - 1;
      for (const x of [-4.5, 4.5]) b.cyl('#ffffff', [x, (foot + 5) / 2, 0.5], 0.45, 5 - foot, { sides: 8 });
      b.box('#ffffff', [0, 8.2, 0.3], [15.4, 7.9, 0.5]);
      for (const x of [-5, 0, 5]) b.box('#ffb52e', [x, 12.6, -0.4], [0.3, 1.2, 1.4]).ball('#fff6b0', [x, 13.1, -1.1], 0.4, 7, 5);
      sector(s).stamp(b, p.x, p.y, p.z, p.h + turn);
      panels.add(p.x, p.y + 8.2, p.z, p.h + turn, 14.8, 7.4, 'ad' + i);
      const front = Track.point(s - 11, d * 0.9); claim(front.x, front.z, 9);   // no trees in front
    });

    // Lamp posts
    const lamp = new Batch().cyl('#5b6cf0', [0, 0.2, 0], 0.55, 2.4, { top: 0.6, sides: 8 }).cyl('#8fa0ff', [0, 5, 0], 0.22, 10, { top: 0.7, sides: 7 })
      .cyl('#8fa0ff', [0, 9.9, 1.1], 0.16, 2.4, { sides: 6, r: [Math.PI / 2 - 0.2, 0, 0] }).ball('#fff3a8', [0, 9.9, 2.3], [0.55, 0.42, 0.75], 9, 6).ball('#5b6cf0', [0, 10.2, 2.3], [0.62, 0.3, 0.8], 9, 6);
    for (let i = 0; i < 40; i++) {
      const s = 24 + i * L / 40, e = i % 2 ? 1 : -1, p = Track.point(s, e * 17.3);
      if (free(p.x, p.z, 0.8)) { claim(p.x, p.z, 1); sector(s).stamp(lamp, p.x, p.y, p.z, p.h - e * Math.PI / 2); }
    }

    // Toy city: taller towards the middle
    for (let gx = -9; gx <= 9; gx++) for (let gz = -4; gz <= 4; gz++) {
      const x = CITY.x + gx * 19 + rnd(-3, 3), z = CITY.z + gz * 16 + rnd(-2, 2), c = cityness(x, z), w = rnd(8, 12), d = rnd(8, 11);
      const p = nearest(x, z);
      if (p.d > 0 || p.dist < 42 || c < 0.5 || rnd() < 0.1 || !free(x, z, 8)) continue;
      const mid = 1 - clamp01(Math.hypot(gx / 9, gz / 5));
      building(town, x, land.y(x, z), z, w, d, 8 + rnd(0, 7) + mid * rnd(12, 30), pick(PASTEL));
      claim(x, z, 6.5);
    }

    // Funfair on the northern green; the wheel itself is returned because it turns
    const fair = { x: 14, z: 128 };
    fair.y = land.y(fair.x, fair.z); claim(fair.x, fair.z, 24);
    for (const e of [-1, 1]) for (const lean of [-1, 1]) town.cyl('#ffffff', [fair.x + lean * 4.5, fair.y + 11, fair.z + e * 3], 0.55, 25, { sides: 8, r: [0, 0, lean * 0.38] });
    town.cyl('#ff4f8b', [fair.x, fair.y + 22, fair.z], 1.6, 8, { sides: 14, r: [Math.PI / 2, 0, 0] });
    for (const [dx, dz, c] of [[-34, -6, '#ff5f6e'], [-26, 20, '#3fa9ff'], [32, 14, '#ffb52e'], [26, -22, '#9a6bff'], [-8, -34, '#3ccf8b']]) {
      const x = fair.x + dx, z = fair.z + dz, y = land.y(x, z);
      for (let i = 0; i < 12; i++) {                         // striped tent, one wedge at a time
        const col = i % 2 ? '#ffffff' : c;
        town.add(shape('wall' + i, () => new T.CylinderGeometry(6, 6, 5, 1, 1, true, i * TAU / 12, TAU / 12)), col, [x, y + 1.5, z]);
        town.add(shape('roof' + i, () => new T.CylinderGeometry(0.1, 7, 4.5, 1, 1, true, i * TAU / 12, TAU / 12)), col, [x, y + 6.2, z]);
      }
      town.ball('#ffd21f', [x, y + 8.8, z], 0.8, 8, 6); claim(x, z, 9);
    }

    // Lighthouse on the south shore, sailing boats, islands on the horizon
    const lh = Track.point(105, 48), ly = land.y(lh.x, lh.z); claim(lh.x, lh.z, 6);
    for (let i = 0; i < 5; i++) town.cyl(i % 2 ? '#ffffff' : '#ff4f5e', [lh.x, ly + 1.5 + i * 4, lh.z], 3.2 - i * 0.32, 4, { top: 0.9, sides: 16 });
    town.cyl('#4b5bd6', [lh.x, ly + 19.8, lh.z], 2.6, 0.6, { sides: 16 }).cyl('#fff3a0', [lh.x, ly + 21.3, lh.z], 1.4, 2.6, { sides: 12 }).cyl('#ff4f5e', [lh.x, ly + 23.7, lh.z], 2.3, 2.4, { top: 0.05, sides: 16 });
    const sail = shape('sail', () => new T.CylinderGeometry(0.02, 1, 1, 3));
    for (const [x, z, c] of [[60, -330, '#ff4f8b'], [-150, -345, '#ffb52e'], [390, -120, '#3fa9ff'], [255, 190, '#ff5f6e'], [-400, 90, '#9a6bff'], [-230, 200, '#3ccf8b'], [20, 370, '#ffb52e']])
      town.ball(c, [x, 0.5, z], [6, 1.8, 2.4], 12, 8).box('#fff3dc', [x, 2, z], [8, 0.4, 3]).cyl('#a5663a', [x, 7, z], 0.2, 11, { sides: 6 }).add(sail, '#ffffff', [x + 0.3, 7.6, z], [0, 0.5, 0], [3.6, 9, 0.9]);
    for (const [a, r, w, h] of [[0.4, 640, 90, 55], [0.75, 720, 70, 38], [1.9, 700, 110, 60], [2.9, 660, 80, 46], [3.5, 740, 60, 70], [4.5, 690, 100, 48], [5.4, 650, 70, 62]])
      town.ball('#6fd08a', [Math.cos(a) * r, -4, Math.sin(a) * r], [w, h, w * 0.7], 14, 6).ball('#8fdf8c', [Math.cos(a) * r + w * 0.7, -4, Math.sin(a) * r + 20], [w * 0.6, h * 0.55, w * 0.5], 12, 6);

    // Plants. Those by the road go in the shadow-casting batches.
    const plants = makePlants(), tint = new T.Color(), warm = () => { const v = rnd(0.88, 1.1); return tint.setRGB(v * rnd(0.92, 1.15), v, v * rnd(0.8, 1)); };
    const plant = (src, s, d, r, scale, tinted = true) => {
      const p = Track.point(s, d), y = land.y(p.x, p.z), q = nearest(p.x, p.z);
      if (y < 1 || q.dist < 19 + r || !free(p.x, p.z, r)) return false;
      const paved = q.d < 0 && cityness(p.x, p.z) > 0.45 && q.dist > 40; if (paved && r > 3) return false;
      claim(p.x, p.z, r * 0.8);
      const list = q.dist < 36 ? near : far;
      list[sectorOf(q.s)].stamp(src === 'tree' ? (y < 4 && q.d > 0 ? plants.palm : pick([plants.round, plants.round, plants.lolly, plants.pine])) : src, p.x, y - 0.15, p.z, rnd(0, TAU), scale, tinted ? warm() : null);
      return true;
    };
    for (let i = 0; i < 250; i++) { const e = rnd() < 0.5 ? 1 : -1; plant('tree', rnd(0, L), e * (22 + rnd() ** 1.6 * 60), 2.4, rnd(0.85, 1.45)); }
    for (let i = 0; i < 55; i++) plant(plants.palm, rnd(0, L), rnd(38, 74), 2.2, rnd(0.9, 1.4));
    for (let i = 0; i < 180; i++) { const e = rnd() < 0.5 ? 1 : -1; plant(rnd() < 0.35 ? plants.berries : plants.bush, rnd(0, L), e * rnd(20.4, 34), 1, rnd(0.7, 1.35)); }
    for (let i = 0; i < 62; i++) {                           // flowers come in drifts of one colour
      const s = rnd(0, L), d = (rnd() < 0.5 ? 1 : -1) * rnd(20, 27), f = pick(plants.flowers);
      for (let k = 0; k < 6; k++) plant(f, s + rnd(-6, 6), d + rnd(-1.6, 1.6), 0.4, rnd(1, 1.5), false);
    }

    near.forEach(b => scene.add(b.mesh(Kit.toon, true)));
    far.concat(town).forEach(b => scene.add(b.mesh(Kit.toon)));
    scene.add(panels.mesh(atlas));
    return fair;
  }

  /* ---------- things that move ---------- */
  function addWheel(scene, fair) {
    const b = new Batch(), R = 18, CARS = 12;
    for (const z of [-1.8, 1.8]) {
      b.add(new T.TorusGeometry(R, 0.45, 6, 36), '#ff7fb0', [0, 0, z]).add(new T.TorusGeometry(R * 0.55, 0.25, 5, 30), '#ffd21f', [0, 0, z]);
      for (let i = 0; i < 6; i++) b.box('#ffffff', [0, 0, z], [R * 2, 0.35, 0.35], [0, 0, i * Math.PI / 6]);
    }
    const wheel = b.mesh(Kit.toon); wheel.position.set(fair.x, fair.y + 22, fair.z); scene.add(wheel);
    const car = new Batch().cyl('#ffffff', [0, -1.9, 0], 1.5, 1.8, { sides: 10 }).cyl('#eeeeee', [0, -0.8, 0], 0.15, 1.8, { sides: 5 }).cyl('#ffffff', [0, 0.2, 0], 1.7, 0.9, { top: 0.1, sides: 10 });
    const cars = new T.InstancedMesh(car.geometry(), Kit.toon, CARS), m = new T.Matrix4();
    for (let i = 0; i < CARS; i++) cars.setColorAt(i, new T.Color(RAINBOW[i % 6]));
    cars.frustumCulled = false; scene.add(cars);
    return time => {
      wheel.rotation.z = time * 0.15;
      for (let i = 0; i < CARS; i++) { const a = time * 0.15 + i * TAU / CARS; cars.setMatrixAt(i, m.makeTranslation(fair.x + Math.cos(a) * R, fair.y + 22 + Math.sin(a) * R, fair.z)); }
      cars.instanceMatrix.needsUpdate = true;
    };
  }

  function addClouds(scene) {
    const b = new Batch();
    for (let i = 0; i < 15; i++) {
      const a = i * TAU / 15 + rnd(-0.12, 0.12), r = i % 3 ? rnd(400, 620) : rnd(180, 330), x = Math.cos(a) * r, z = Math.sin(a) * r, y = rnd(95, 150), k = rnd(0.8, 1.5) * (i % 3 ? 1.5 : 0.9);
      for (const [u, v, w, q] of [[0, 0, 0, 13], [14, -2, 3, 10], [-14, -2, -2, 10], [6, 7, -2, 9], [-7, 5, 3, 8], [25, -4, 0, 6.5], [-25, -4, 1, 6]]) {
        const c = Math.cos(a + 1.57), s = Math.sin(a + 1.57);
        b.ball('#ffffff', [x + (u * c - w * s) * k, y + v * k, z + (u * s + w * c) * k], [q * k, q * k * 0.72, q * k], 9, 6);
      }
    }
    const clouds = new T.Mesh(b.geometry(), new T.MeshLambertMaterial({ color: '#ffffff', emissive: '#a9c6ea', emissiveIntensity: 0.85, fog: false }));
    scene.add(clouds);
    return time => { clouds.rotation.y = time * 0.004; };
  }

  function addBalloons(scene) {
    const profile = [[1.2, -7], [2.6, -5.2], [4.9, -2], [6, 1.4], [5.6, 4], [3.8, 6.3], [1.6, 7.3], [0.01, 7.5]].map(p => new T.Vector2(...p));
    const list = [['#ff4f5e', '#ffd21f', 175, -95, 62], ['#3fa9ff', '#ffffff', 95, -20, 78], ['#ff7fc0', '#ffe27a', -90, 60, 70], ['#ffb52e', '#ff5f3c', 215, 130, 58], ['#8a6bff', '#7df0d0', -215, -70, 66]].map(([c1, c2, x, z, y], n) => {
      const b = new Batch();
      for (let i = 0; i < 12; i++) b.add(shape('gore' + i, () => new T.LatheGeometry(profile, 2, i * TAU / 12, TAU / 12)), i % 2 ? c1 : c2);
      b.box('#c98a4b', [0, -10.4, 0], [2.2, 1.7, 2.2]).box('#ffffff', [0, -9.5, 0], [2.5, 0.3, 2.5]);
      for (const e of [-1, 1]) for (const f of [-1, 1]) b.cyl('#ffffff', [e, -8.2, f], 0.06, 2.8, { sides: 4 });
      const m = b.mesh(Kit.toon); m.scale.setScalar(1.35); scene.add(m);
      return { m, x, y, z, n };
    });
    return time => list.forEach(({ m, x, y, z, n }) => {
      m.position.set(x + 9 * Math.sin(time * 0.05 + n * 2), y + 2.5 * Math.sin(time * 0.35 + n * 1.7), z + 9 * Math.cos(time * 0.04 + n)); m.rotation.y = time * 0.06 + n;
    });
  }

  function makeSun(scene, dir, colour = '#fff8ea', strength = 2.3, sky = '#e6f4ff', ground = '#c9d8a8', soft = 1.2) {
    const sun = new T.DirectionalLight(colour, strength), h = SHADOW_BOX / 2, cam = sun.shadow.camera;
    sun.castShadow = true; sun.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06;
    Object.assign(cam, { left: -h, right: h, top: h, bottom: -h, near: 10, far: 230 }); cam.updateProjectionMatrix();
    scene.add(sun, sun.target, new T.HemisphereLight(sky, ground, soft));
    // Snap the box to whole shadow texels, in the light's own axes, so edges do not shimmer as it follows the player
    const look = new T.Matrix4().lookAt(dir, new T.Vector3(), new T.Vector3(0, 1, 0)), back = look.clone().invert(), p = new T.Vector3(), texel = SHADOW_BOX / SHADOW_MAP;
    return { sun, follow(f) {
      p.set(f.x, f.y, f.z).applyMatrix4(back); p.x = Math.round(p.x / texel) * texel; p.y = Math.round(p.y / texel) * texel; p.applyMatrix4(look);
      sun.target.position.copy(p); sun.position.copy(p).addScaledVector(dir, 120);
    } };
  }

  function sunway(renderer) {
    seed = 7;
    const scene = new T.Group(), dir = new T.Vector3(-0.5, 0.85, -0.38).normalize();
    const { sun, follow } = makeSun(scene, dir), land = makeLand();
    addSky(scene, dir);
    addLand(scene, renderer, land);
    const time = addRoad(scene, renderer);
    addSea(scene, renderer, land, time);
    const fair = addScenery(scene, land, signAtlas(renderer));
    const movers = [addWheel(scene, fair), addClouds(scene), addBalloons(scene)];
    const update = (t, focus) => { time.value = t; movers.forEach(move => move(t)); if (focus) follow(focus); };
    update(0, pts[0]);
    return { group: scene, sun, sky: HORIZON, fog: [170, 950], update };
  }

  /* Give the graphics card's memory back. What other things share with a course (Kit's materials) stays */
  function discard({ group }) {
    const shared = new Set(Object.values(Kit)), gone = new Set();
    const drop = o => { if (o && !shared.has(o) && !gone.has(o)) { gone.add(o); o.dispose(); } };
    group.traverse(o => {
      if (o.geometry) drop(o.geometry);
      if (o.isInstancedMesh || o.isLight) o.dispose();
      for (const m of [o.material, o.customDepthMaterial].flat()) if (m && !shared.has(m)) {
        for (const v of [...Object.values(m), ...Object.values(m.uniforms || {}).map(u => u.value)]) if (v?.isTexture) drop(v);
        drop(m);
      }
    });
  }

  /* Only the course in use exists: it is built when Track switches to it, and the one before it is thrown away */
  function create(renderer) {
    const scene = new T.Scene();
    scene.background = new T.Color(); scene.fog = new T.Fog(0, 1, 2);
    let now = null;
    globalThis.Track.follow(t => {
      const next = World.sets[t.id](renderer);
      if (now) { next.sun.castShadow = now.sun.castShadow; scene.remove(now.group); discard(now); }
      now = next; scene.add(now.group);
      scene.background.set(now.sky); scene.fog.color.set(now.sky); [scene.fog.near, scene.fog.far] = now.fog;
    });
    /* Shadows on or off. A light that starts or stops casting them has every material worked out afresh, which can hold the game up for half a second. So it
       only happens when told there is time for it (idle). Until then the light keeps an empty shadow map, which costs next to nothing and looks the same as none */
    function shade(on, idle) {
      const { sun } = now, cam = sun.shadow.camera, far = cam.userData.far ??= cam.far;
      if (idle) sun.castShadow = on;
      if (!sun.castShadow || on === sun.shadow.autoUpdate) return;
      sun.shadow.autoUpdate = on; sun.shadow.needsUpdate = true; cam.far = on ? far : cam.near + 0.01; cam.updateProjectionMatrix();
    }
    return { scene, shade, get shaded() { return now.sun.castShadow && now.sun.shadow.autoUpdate; }, get place() { return now.group; }, get sun() { return now.sun; }, update: (...args) => now.update(...args) };
  }

  globalThis.World = { create, sets: { sunway }, tools: { Batch, trim, tiles, fit, LAST, shape, unitBall, saucer, canvas, texture, fitText, makePlants, makeSun, smooth, lerp, clamp01, decal } };
}
