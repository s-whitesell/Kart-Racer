/* Copperhead Canyon as a place: a roadside town on the old highway, a freight line, a copper mine full of blue-green crystals, a river canyon
   with a bridge and a jump, a striped slot canyon and the dust flats. Built with the tools of world.js; the maths is in canyon-track.js.
   Everything is made afresh by each call, so the course can be built, thrown away and built again. */
{
  const T = THREE, Track = globalThis.Track.course('canyon'), { pts, N, L, zones, alley, canyon } = Track, { JUMP } = canyon, TAU = Math.PI * 2;
  const { Batch, trim, fit, LAST, shape, canvas, texture, fitText, makeSun, smooth, lerp, clamp01, decal } = World.tools;
  const SECTORS = 24, HAZE = '#f6c79a', WIDE = alley.wide, SUN = new T.Vector3(0.8, 0.36, -0.42).normalize();
  const STRATA = ['#b5492f', '#d9713f', '#c4553a', '#eda063', '#a63f2e', '#dd7d49', '#f3c08a', '#c05236', '#e58f58'].map(c => new T.Color(c));
  const strata = y => STRATA[((Math.floor(y / 2.6) % 9) + 9) % 9], inside = ([a, b], s) => (a <= b ? s >= a && s <= b : s >= a || s <= b);
  const map = (x, y) => ({ x: -x, z: y }), tunnel = s => inside(zones.mine, s), airy = s => s > JUMP.lip && s < JUMP.far;
  const wave = (x, z) => 0.5 * Math.sin(x * 0.024 + 1.1) * Math.cos(z * 0.021 + 0.6) + 0.3 * Math.sin(x * 0.053 - z * 0.047) + 0.2 * Math.cos(x * 0.11 + z * 0.097);

  /* The alley's middle at s, between samples */
  function mid(s) { const i = Track.at(s).i, j = (i + 1) % N, a = alley.d[i], b = alley.d[j], f = (s - pts[i].s) / pts[i].len; return a !== a ? b : b !== b ? a : a + (b - a) * f; }
  const edgeLeft = i => (alley.d[i] === alley.d[i] && !alley.apart(i) ? Math.max(pts[i].half, alley.d[i] + WIDE) : pts[i].half);
  const beside = i => alley.d[i] === alley.d[i] && alley.apart(i);
  const SIDEWAY = pts.flatMap((p, i) => (beside(i) && !(p.s > JUMP.lip - 3 && p.s < JUMP.far + 3) ? [{ ...Track.point(p.s, alley.d[i]), s: p.s }] : []));

  function nearest(x, z) {
    let best = Infinity, hint = 0;
    for (let i = 0; i < N; i += 6) { const p = pts[i], q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < best) { best = q; hint = i; } }
    return Track.project(x, z, hint);
  }
  /* The river canyon runs north to south between the two crossings: metres from its middle, and half its width there */
  function gorge(x, z) {
    const X = -x, off = Math.abs(z - 345), cx = 275 + 46 * Math.sin((z - 345) * 0.013) * smooth(36, 110, off), w = 21 + 16 * smooth(50, 220, z - 345) - 10 * smooth(180, 330, 345 - z);
    return { far: Math.abs(X - cx) + 4 * wave(x * 2, z * 2) * smooth(36, 60, off), wide: w, deep: smooth(-20, 60, z), cx };
  }
  const BUTTES = [[300, -120, 70, 62], [120, -90, 90, 44], [-60, -40, 74, 70], [-210, -80, 60, 46], [100, 120, 86, 50], [445, 66, 74, 46], [-90, 90, 70, 38], [-560, -40, 80, 74], [-600, 240, 110, 60], [-420, 330, 110, 66], [-130, 440, 130, 58], [60, 520, 90, 76], [500, 520, 130, 64], [780, 380, 110, 80], [810, 60, 90, 66], [800, -220, 100, 58], [560, -470, 110, 50], [230, -490, 90, 70], [-140, -500, 120, 48], [-560, -420, 110, 66], [500, 190, 60, 34], [-280, -190, 50, 34]].map(([x, y, r, h]) => ({ ...map(x, y), r, h }));

  function makeLand() {
    const X0 = -900, Z0 = -620, CELL = 6, W = 288, H = 220, count = W * H, line = canyon.line.filter((_, i) => i % 5 === 0 && i * 2 < canyon.line.length * 2 - 46);
    const height = new Float32Array(count), seen = new Float32Array(count), dist = new Float32Array(count), kind = new Uint8Array(count);
    for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q++) {
      const x = X0 + i * CELL, z = Z0 + j * CELL, p = nearest(x, z), w = wave(x, z), over = inside(zones.bridge, p.s);
      let best = Infinity, side = null; for (let k = 0; k < SIDEWAY.length; k++) { const a = SIDEWAY[k], u = (a.x - x) ** 2 + (a.z - z) ** 2; if (u < best) { best = u; side = a; } }
      let rail = Infinity; for (const a of line) rail = Math.min(rail, (a.x - x) ** 2 + (a.z - z) ** 2); rail = Math.sqrt(rail) - 3.5;
      const er = p.dist - p.half, ea = Math.sqrt(best) - WIDE, e = Math.min(er, ea), py = Track.at(p.s).y, mine = tunnel(p.s) && Math.min(er, ea) < 95, s = p.s;
      const wr = 1 / Math.max(0.5, er) ** 2, wa = 1 / Math.max(0.5, ea) ** 2, wt = ea < 16 ? 0 : 1 / Math.max(0.5, rail) ** 2;
      let y = (py * wr + side.y * wa + 7.4 * wt) / (wr + wa + wt), room = Math.min(e, ea < 16 ? e : rail);
      if (e > 60) y = lerp(y, 12, smooth(60, 200, e) * 0.6);
      y += -0.35 + w * 2.4 * smooth(4, 34, room);
      let rock = 0;
      for (const b of BUTTES) { const d = Math.hypot(x - b.x, z - b.z) * (1 + 0.16 * wave(x * 2.3 + b.r, z * 2.3)); if (d < b.r) rock = Math.max(rock, b.h * (0.24 * smooth(b.r, b.r * 0.86, d) + 0.5 * smooth(b.r * 0.8, b.r * 0.66, d) + 0.26 * smooth(b.r * 0.5, b.r * 0.4, d))); }
      y += rock * smooth(7, 24, room);
      { const [a, b] = zones.mine, off = s < a ? a - s : s > b ? s - b : 0, along = 1 - smooth(0, 40, off); if (along > 0) y += 26 * along * (1 - smooth(46, 105, e)) * (off ? smooth(3, 9, e) : 1) * (1 + 0.2 * w); }
      { const [a, b] = zones.slot, along = smooth(a - 6, a + 34, s) * (1 - smooth(b - 40, b + 4, s)); if (along > 0) y += (25 + 4 * w) * along * smooth(8, 12, er) * (1 - 0.75 * smooth(60, 130, er)); }
      const g = gorge(x, z), cut = g.deep * (1 - smooth(g.wide - 1, g.wide + 8, g.far)); y = lerp(y, Math.min(y, -13 + w), Math.max(cut * 0.94, g.deep * 0.4 * (1 - smooth(g.wide + 5, g.wide + 16, g.far)) * smooth(6, 14, e)));
      if (cut > 0.9) y = -13 + w;
      const mined = mine && (s > zones.mine[0] + 3 && s < zones.mine[1] - 3);
      seen[q] = y; dist[q] = cut > 0.15 ? 30 : e; kind[q] = mined ? 2 : over || cut > 0.02 ? 0 : 1;
      height[q] = y - (kind[q] === 1 ? 1.1 * (1 - smooth(-1.5, 1.5, e)) : 0);
    }
    const y = (x, z) => {
      const fx = Math.max(0, Math.min(W - 1.001, (x - X0) / CELL)), fz = Math.max(0, Math.min(H - 1.001, (z - Z0) / CELL)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, q = j * W + i;
      return lerp(lerp(height[q], height[q + 1], u), lerp(height[q + W], height[q + W + 1], u), v);
    };
    return { X0, Z0, CELL, W, H, height, seen, dist, kind, y };
  }

  /* Level layers of rock on every steep face, sharper than the grid they lie on. flow: they wander, and the vertex colours only shade them */
  function rockSkin(flow) {
    const skin = new T.MeshLambertMaterial({ vertexColors: true, side: flow ? T.DoubleSide : T.FrontSide });
    skin.onBeforeCompile = p => {
      p.uniforms.strata = { value: STRATA.map(c => new T.Vector3(c.r, c.g, c.b)) };
      p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 rockAt; varying float level;').replace('#include <begin_vertex>', '#include <begin_vertex>\nrockAt = position; level = normal.y;');
      p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 rockAt; varying float level; uniform vec3 strata[9];\nvec3 layer(float h){ int i = int(mod(floor(h), 9.)); return strata[i]; }')
        .replace('#include <color_fragment>', `${flow ? '' : '#include <color_fragment>'}
          float h = ${flow ? 'rockAt.y / 1.5 + 1.9 * sin(rockAt.x * .05 + rockAt.z * .037) + .9 * sin(rockAt.x * .11 - rockAt.z * .13 + rockAt.y * .22)' : 'rockAt.y / 2.7 + .5 * sin(rockAt.x * .045 + rockAt.z * .03) + .16 * sin(rockAt.x * .21 - rockAt.z * .17)'}, f = fract(h), aa = min(.5, fwidth(h));
          vec3 rock = mix(layer(h), layer(h + 1.), smoothstep(1. - max(${flow ? '.45' : '.12'}, aa), 1., f)); rock *= .9 + .12 * sin(h * 23.) * (1. - smoothstep(.02, .12, aa));
          ${flow ? 'diffuseColor.rgb = rock * vColor;' : 'diffuseColor.rgb = mix(diffuseColor.rgb, rock, smoothstep(.93, .8, level));'}`);
    };
    skin.customProgramCacheKey = () => 'canyon rock' + !!flow;
    return skin;
  }

  function addLand(group, land) {
    const { X0, Z0, CELL, W, H, height, seen, dist, kind } = land, count = W * H, P = new Float32Array(count * 3), M = new Float32Array(count * 3), C = new Float32Array(count * 3);
    const [sand, rust, pale, sage] = ['#e2925a', '#cf7043', '#f0b77e', '#a99a5c'].map(c => new T.Color(c)), c = new T.Color(), n = new T.Vector3(), chunks = {};
    for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q++) {
      const x = X0 + i * CELL, z = Z0 + j * CELL, y = seen[q], w = wave(x * 1.7 + 40, z * 1.7);
      P.set([x, height[q], z], q * 3); n.set(seen[q - (i > 0)] - seen[q + (i < W - 1)], 2 * CELL, seen[q - (j > 0 ? W : 0)] - seen[q + (j < H - 1 ? W : 0)]).normalize(); M.set([n.x, n.y, n.z], q * 3);
      c.copy(sand).lerp(rust, smooth(-0.1, 0.6, w)).lerp(pale, smooth(0.1, 0.6, -w) * 0.8).lerp(sage, smooth(0.3, 0.7, Math.sin(x * 0.07) * Math.cos(z * 0.06 + w)) * 0.35);
      c.lerp(strata(y + w * 1.5), smooth(0.93, 0.74, n.y)); C.set([c.r, c.g, c.b], q * 3);
      if (!i || !j) continue;
      const quad = [q - W - 1, q - W, q - 1, q], low = Math.min(...quad.map(k => dist[k]));
      if (quad.every(k => dist[k] < -3 && kind[k] === 1) || low < 5 && quad.some(k => kind[k] === 2) && quad.some(k => kind[k] !== 2)) continue;
      (chunks[Math.floor(i / 58) + ',' + Math.floor(j / 55)] ||= []).push(quad[0], quad[2], quad[1], quad[1], quad[2], quad[3]);
    }
    const skin = rockSkin();
    for (const k in chunks) {                                      // in squares, so what is off-screen is skipped
      const back = new Map(), idx = chunks[k].map(v => { if (!back.has(v)) back.set(v, back.size); return back.get(v); }), g = new T.BufferGeometry(), list = [...back.keys()];
      for (const [name, data] of [['position', P], ['normal', M], ['color', C]]) g.setAttribute(name, new T.Float32BufferAttribute(list.flatMap(v => [data[v * 3], data[v * 3 + 1], data[v * 3 + 2]]), 3));
      g.setIndex(idx); const m = new T.Mesh(g, skin); m.receiveShadow = true; group.add(m);
    }
  }

  function addSky(group) {
    const sky = new T.Mesh(new T.SphereGeometry(1, 24, 16), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN } },
      vertexShader: 'varying vec3 v; void main(){ v = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 v; uniform vec3 sun;
        void main(){ vec3 n = normalize(v); float y = max(n.y, 0.), s = max(dot(n, sun), 0.);
          vec3 c = mix(vec3(.93, .57, .32), vec3(.95, .72, .48), smoothstep(0., .1, y)); c = mix(c, vec3(.36, .68, .78), smoothstep(.07, .34, y)); c = mix(c, vec3(.08, .33, .62), smoothstep(.3, .95, y));
          float streak = sin(n.x * 9. + sin(n.z * 7.) * 1.4 + y * 30.) * sin(n.z * 13. - y * 44. + n.x * 5.); c = mix(c, vec3(1., .82, .66), smoothstep(.45, .95, streak) * smoothstep(.1, .2, y) * smoothstep(.62, .3, y) * .55);
          c += vec3(.5, .3, .1) * pow(s, 10.) + vec3(1., .8, .5) * smoothstep(.9975, .9985, s);
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }));
    sky.frustumCulled = false; sky.renderOrder = LAST; group.add(sky);
  }

  /* ---------- lettering ---------- */
  const SHOPS = [['ROADRUNNER POSTCARDS', '#2f7f8f'], ['CACTUS JUICE BAR', '#3f8f4f'], ['ROCKS & MORE ROCKS', '#b5492f'], ['LAST HATS', '#8a5a3c'], ['GILA GROCERY', '#d9822b'], ['PRICKLY’S BARBER', '#c2446e'], ['GOLD PAN PIZZA', '#c4553a'], ['BOOT HOSPITAL', '#4b5fa8']];
  function makeSigns(renderer) {
    const cells = {}, pos = [], uv = [], idx = [];
    const map = texture(canvas(2048, 2048, g => {
      g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 2048); g.textAlign = 'center'; g.textBaseline = 'middle';
      const cell = (name, x, y, w, h, draw) => { cells[name] = [x, y, w, h]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(w, h); g.restore(); };
      const neon = (text, x, y, size, max, c) => { g.shadowColor = c; g.shadowBlur = 30; g.fillStyle = c; fitText(g, text, x, y, size, max); fitText(g, text, x, y, size, max); g.shadowBlur = 0; g.fillStyle = '#fffbe8'; g.globalAlpha = 0.55; fitText(g, text, x, y, size, max); g.globalAlpha = 1; };
      cell('start', 0, 0, 2048, 256, (w, h) => {
        g.fillStyle = '#1d6f78'; g.fillRect(0, 0, w, h); g.fillStyle = '#e9803f'; g.fillRect(0, h * 0.72, w, h);
        for (let i = 0; i < 64; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#fff3dc' : '#3a1f1c'; g.fillRect(i * 32, j * 16, 32, 16); }
        g.lineJoin = 'round'; g.lineWidth = 22; g.strokeStyle = '#3a1f1c'; g.font = '900 140px "Arial Black", Arial, sans-serif'; g.strokeText('COPPERHEAD CANYON', w / 2, 150, 1900); g.fillStyle = '#ffe2a0'; g.fillText('COPPERHEAD CANYON', w / 2, 150, 1900);
      });
      SHOPS.forEach(([name, c], i) => cell('shop' + i, (i % 4) * 512, 256 + Math.floor(i / 4) * 128, 512, 128, (w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffe9c4'; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#ffe9c4'; fitText(g, name, w / 2, h / 2 + 4, 64, w - 60); }));
      cell('motel', 0, 512, 512, 768, (w, h) => { g.fillStyle = '#24305c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ff5f8a'; g.lineWidth = 12; g.shadowColor = '#ff5f8a'; g.shadowBlur = 24; g.strokeRect(20, 20, w - 40, h - 40); [...'MOTEL'].forEach((k, i) => neon(k, w / 2, 90 + i * 112, 120, 300, '#ffcf5a')); neon('VACANCY', w / 2, 680, 70, 400, '#5af0d0'); });
      cell('diner', 512, 512, 1024, 256, (w, h) => { g.fillStyle = '#7c1f2c'; g.fillRect(0, 0, w, h); neon('THE HOT PLATE', w / 2, 100, 130, w - 80, '#ff8a5c'); neon('PIE  ·  COFFEE  ·  MORE PIE', w / 2, 205, 54, w - 120, '#7df0e0'); });
      cell('gas', 512, 768, 512, 256, (w, h) => { g.fillStyle = '#fff3dc'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8453a'; g.fillRect(0, h * 0.62, w, h); g.fillStyle = '#1d6f78'; fitText(g, 'THIRSTY’S GAS', w / 2, 82, 84, w - 40); g.fillStyle = '#fff3dc'; fitText(g, 'next pump: far', w / 2, 210, 50, w - 60); });
      cell('mine', 1024, 768, 1024, 256, (w, h) => { g.fillStyle = '#6b4429'; g.fillRect(0, 0, w, h); for (let i = 1; i < 4; i++) { g.fillStyle = '#573520'; g.fillRect(0, i * 64, w, 5); } g.fillStyle = '#ffe2a0'; fitText(g, 'OLD PENNY MINE', w / 2, 95, 130, w - 80); g.fillStyle = '#7fe0cf'; fitText(g, 'carts have right of way', w / 2, 200, 62, w - 100); });
      const fork = (name, x, y, left, right, sub) => cell(name, x, y, 1024, 256, (w, h) => { g.fillStyle = '#fff6e4'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b7a5a'; g.fillRect(10, 10, w - 20, h - 20); g.fillStyle = '#fff6e4'; g.fillRect(w / 2 - 4, 30, 8, h - 60); fitText(g, '↖ ' + left, w * 0.25, 95, 74, w / 2 - 60); fitText(g, right + ' ↑', w * 0.75, 95, 74, w / 2 - 60); g.fillStyle = '#ffe07a'; fitText(g, sub[0], w * 0.25, 190, 46, w / 2 - 70); fitText(g, sub[1], w * 0.75, 190, 46, w / 2 - 70); });
      fork('fork0', 0, 1280, 'DRY WASH', 'CROSSING', ['longer, no trains', 'look for the train']); fork('fork1', 1024, 1280, 'CRYSTAL SHAFT', 'MAIN TUNNEL', ['narrow and quick', 'runaway carts']); fork('fork2', 0, 1536, 'THE BIG JUMP', 'BRIDGE', ['hit the boosts!', 'safe and scenic']);
      const ads = [['DUSTY’S SOAP', 'you will need it', '#2f7f8f'], ['WORLD’S OKAYEST CAVE', 'only 312 miles', '#8a3f6b'], ['SHADE', 'coming soon', '#d9822b']];
      ads.forEach(([a, b, c], i) => cell('ad' + i, i * 682, 1792, 680, 256, (w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.arc(w * 0.8, h, 190, 0, 7); g.fill(); g.fillStyle = '#ffe9c4'; fitText(g, a, w / 2, 100, 92, w - 60); fitText(g, b, w / 2, 195, 48, w - 90); g.strokeStyle = '#fff6e4'; g.lineWidth = 14; g.strokeRect(0, 0, w, h); }));
      for (const [name, dir, x] of [['bendLeft', -1, 1100], ['bendRight', 1, 1300]]) cell(name, x, 1560, 180, 180, (w, h) => { g.fillStyle = '#ffcf3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#7a2a20'; g.translate(w / 2, h / 2); g.scale(dir * 0.75, 0.75); g.beginPath(); for (const [a, b] of [[-62, -92], [4, -92], [76, 0], [4, 92], [-62, 92], [10, 0]]) g.lineTo(a, b); g.fill(); });
      cell('cross', 1500, 1560, 256, 180, (w, h) => { g.fillStyle = '#fff6e4'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8453a'; fitText(g, 'RAIL', w / 2, 55, 70, w - 30); fitText(g, 'CROSSING', w / 2, 125, 60, w - 24); });
    }), renderer);
    return {
      add(x, y, z, h, w, tall, name) {                             // centre, heading of a driver looking straight at it, size, cell
        const [cx, cy, cw, ch] = cells[name], b = pos.length / 3, rx = -Math.cos(h) * w / 2, rz = Math.sin(h) * w / 2;
        for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + rx * u, y + v * tall / 2, z + rz * u); uv.push((cx + (u > 0 ? cw - 2 : 2)) / 2048, 1 - (cy + (v > 0 ? 2 : ch - 2)) / 2048); }
        idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      },
      mesh() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return new T.Mesh(g, new T.MeshBasicMaterial({ map, color: '#fff4e6' })); },
    };
  }

  /* ---------- the road ---------- */
  function surface(kind, renderer, rnd) {
    return texture(canvas(512, 1024, (g, w, h) => {
      const base = { tar: '#8d7a78', dirt: '#c98352', mine: '#7a5344', planks: '#b9824f' }[kind]; g.fillStyle = base; g.fillRect(0, 0, w, h);
      if (kind === 'planks') { for (let i = 0; i < 24; i++) { g.fillStyle = ['#c08a56', '#ad7644', '#c99560'][i % 3]; g.fillRect(0, i * h / 24, w, h / 24 - 4); g.fillStyle = '#7a4c2c'; g.fillRect(0, (i + 1) * h / 24 - 4, w, 4); } return; }
      for (let i = 0; i < 2600; i++) { g.fillStyle = i % 2 ? 'rgba(255,225,190,.09)' : 'rgba(70,25,20,.09)'; g.fillRect(rnd(0, w), rnd(0, h - 6), rnd(2, 7), rnd(2, 6)); }
      if (kind === 'tar') {
        for (let i = 0; i < 9; i++) { g.strokeStyle = 'rgba(60,35,40,.35)'; g.lineWidth = 3; g.beginPath(); let x = rnd(30, w - 30), y = rnd(0, h * 0.7); g.moveTo(x, y); for (let k = 0; k < 6; k++) g.lineTo(x += rnd(-26, 26), y += rnd(10, 40)); g.stroke(); }
        for (const x of [0.485, 0.515]) { g.fillStyle = '#ffc640'; g.fillRect((x - 0.005) * w, 0, 0.01 * w, h); } for (const x of [0.06, 0.94]) { g.fillStyle = '#fff1dc'; g.fillRect((x - 0.006) * w, 0, 0.012 * w, h); }
        for (const x of [0, 0.965]) { g.fillStyle = 'rgba(214,130,80,.8)'; g.fillRect(x * w, 0, 0.035 * w, h); }
      } else for (const x of [0.2, 0.34, 0.62, 0.78]) { const f = g.createLinearGradient(x * w - 26, 0, x * w + 26, 0), c = kind === 'mine' ? '50,25,25' : '140,70,40'; f.addColorStop(0, `rgba(${c},0)`); f.addColorStop(0.5, `rgba(${c},.36)`); f.addColorStop(1, `rgba(${c},0)`); g.fillStyle = f; g.fillRect(x * w - 26, 0, 52, h); }
    }), renderer, true);
  }
  /* Ribbon through s0..s1; ends(s) gives [left d, right d], heights from the ground there unless level says the road's */
  function ribbon(list, material, cols = 1) {
    const pos = [], nor = [], uv = [], idx = [];
    for (const { s0, s1, ends, lift = 0, tile = 24, fit } of list) {
      const stops = [s0], step = L / N; for (let i = Math.ceil(s0 / step + 1e-6); i * step < s1 - 1e-6; i++) stops.push(i * step); stops.push(s1);
      const base = pos.length / 3, row = cols + 1;
      stops.forEach((s, r) => {
        const [d1, d0] = ends(s), y = Track.point(s, (d1 + d0) / 2).y + lift, c = Track.at(s);
        for (let k = 0; k <= cols; k++) { const f = k / cols, d = lerp(d1, d0, f); pos.push(c.x + Math.cos(c.h) * d, y, c.z - Math.sin(c.h) * d); nor.push(0, 1, 0); uv.push(f, fit ? (s - s0) / (s1 - s0) : s / tile); if (r && k) { const q = base + r * row + k; idx.push(q - row - 1, q - row, q - 1, q - 1, q - row, q); } }
      });
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new T.Mesh(g, material); m.receiveShadow = true; return m;
  }
  const sideEnds = s => { const d = mid(s); return [d + WIDE, Math.max(d - WIDE, Track.at(s).half - 0.1)]; };
  /* The parts of the alleys that lie outside the road */
  const sideRuns = () => alley.spans.flatMap(a => { const first = pts.find(p => p.s > a.from && mid(p.s) + WIDE > p.half).s + 0.01, last = pts.findLast(p => p.s < a.to && mid(p.s) + WIDE > p.half).s - 0.01; return first < JUMP.lip && last > JUMP.far ? [[first, JUMP.ramp - 60], [JUMP.ramp - 60, JUMP.lip], [JUMP.far, last]] : [[first, last]]; });

  function addRoad(group, renderer, rnd) {
    const skins = {}; for (const k of ['tar', 'dirt', 'mine', 'planks']) skins[k] = new T.MeshLambertMaterial({ map: surface(k, renderer, rnd) });
    const full = s => { const h = Track.at(s).half + 0.05; return [h, -h]; };
    for (const [kind, a, b] of [['tar', 0, 735], ['mine', 735, 1040], ['tar', 1040, 1838], ['dirt', 1838, 2800], ['tar', 2800, L]]) for (let s = a; s < b - 1; s += 200) group.add(ribbon([{ s0: s, s1: Math.min(b, s + 200), ends: full }], skins[kind], 4));
    for (const [a, b] of sideRuns()) group.add(ribbon([{ s0: a, s1: b, ends: sideEnds, lift: 0.01, tile: 14 }], skins[tunnel((a + b) / 2) ? 'mine' : b === JUMP.lip ? 'planks' : 'dirt'], 2));
    const chequer = texture(canvas(1024, 192, (g, w, h) => { for (let i = 0; i < 20; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#fff6e4' : '#3a1f1c'; g.fillRect(i * w / 20, j * h / 4, w / 20 + 1, h / 4 + 1); } }), renderer);
    group.add(ribbon([{ s0: 0, s1: 6, ends: full, lift: 0.03, fit: true }], new T.MeshLambertMaterial({ map: chequer, ...decal }), 4));
    const stripe = new T.MeshLambertMaterial({ color: '#ffcf3a', ...decal });
    group.add(ribbon([384, 388].map(s => ({ s0: s, s1: s + 1.3, ends: full, lift: 0.035 })), new T.MeshLambertMaterial({ color: '#fff1e0', ...decal })));
    group.add(ribbon([{ s0: JUMP.lip - 1.5, s1: JUMP.lip, ends: s => [mid(s) + WIDE, mid(s) - WIDE], lift: 0.05 }, { s0: JUMP.far, s1: JUMP.far + 1.5, ends: s => [mid(s) + WIDE, mid(s) - WIDE], lift: 0.05 }], stripe));

    const pulse = { value: 0 };
    group.add(ribbon(Track.pads.map(p => ({ s0: p.s - 3.5, s1: p.s + 3.5, ends: () => [p.d + 3.4, p.d - 3.4], lift: 0.05, fit: true })), new T.ShaderMaterial({
      uniforms: { time: pulse }, transparent: true, depthWrite: false, ...decal,
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 v; uniform float time;
        void main(){
          vec2 p = (v - .5) * vec2(6.8, 7.), q = abs(p) - vec2(2.6, 2.7); float edge = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .7, aa = fwidth(edge) + .02;
          float c = (p.y + abs(p.x) * .8 + 2.6) / 2.1, saw = abs(fract(c) - .5), w = fwidth(c) + .02;
          float chev = smoothstep(.27 + w, .27 - w, saw) * step(abs(p.x), 2.55) * step(0., c) * step(c, 3.), beat = .5 + .5 * sin(time * 5. - floor(c) * 1.5);
          vec3 col = mix(vec3(.0, .25, .75), vec3(.0, .55, .85), v.y); col = mix(col, mix(vec3(.2, .9, 1.), vec3(.95, 1., .8), beat), chev);
          col = mix(col, vec3(1., .97, .85), smoothstep(-.32 - aa, -.32 + aa, edge)); gl_FragColor = vec4(col, 1. - smoothstep(-aa, aa, edge));
          #include <colorspace_fragment>
        }`,
    }), 3));
    return pulse;
  }

  /* A wall or kerb drawn as a cross-section [out, up, colour] pushed along one side; line(i) gives where it stands: { s, d } */
  function extrude(o, a, b, side, section, tone) {
    const pa = Track.point(a.s, a.d), pb = Track.point(b.s, b.d); pa.y = a.y; pb.y = b.y;
    for (let k = 0; k + 1 < section.length; k++) {
      const [d0, y0, face] = section[k], [d1, y1] = section[k + 1], len = Math.hypot(d1 - d0, y1 - y0), nd = -(y1 - y0) / len * side, ny = (d1 - d0) / len, c = tone(face, k, a.s), q = o.size;
      for (const p of [pa, pb]) { const cs = Math.cos(p.h), sn = Math.sin(p.h); for (const [d, y] of [[d0 * side, y0], [d1 * side, y1]]) o.vertex(p.x + cs * d, p.y + y, p.z - sn * d, cs * nd, ny, -sn * nd, c); }
      if (side > 0) o.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); else o.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
  }

  /* ---------- everything along and around the road ---------- */
  function addScenery(group, land, renderer, rnd) {
    const pick = list => list[Math.floor(rnd() * list.length)], batches = () => Array.from({ length: SECTORS }, () => new Batch()), near = batches(), far = batches(), bright = batches(), plain = batches(), dim = batches(), walls = batches(), small = batches(), signs = makeSigns(renderer);
    const of = s => Math.min(SECTORS - 1, Math.floor(Track.mod(s, L) / L * SECTORS)), taken = [], claim = (x, z, r) => taken.push([x, z, r]), free = (x, z, r) => taken.every(t => (t[0] - x) ** 2 + (t[1] - z) ** 2 > (t[2] + r) ** 2);
    const place = (list, s, src, p, ry = p.h, scale = 1) => list[of(s)].stamp(src, p.x, p.y, p.z, ry, scale);
    const spot = (s, e, out) => { const c = Track.at(s), d = e * (c.half + out); return { x: c.x + Math.cos(c.h) * d, z: c.z - Math.sin(c.h) * d, y: c.y, h: c.h, d }; };
    const TONE = Object.fromEntries(Object.entries({ base: '#c4744a', top: '#eab083', post: '#fff1dc', red: '#d8453a', wood: '#8a5a38', wood2: '#a06c42', steel: '#c8553a', steel2: '#a84430' }).map(([k, c]) => [k, new T.Color(c)]));

    /* Edges: a low bank of red stone, painted kerb in town, steel on the bridge, timber along the jump */
    const BANK = [[0, -0.2, 'base'], [0.1, 0.75, 'top'], [0.9, 0.75, 'base'], [1.7, -1]], KERB = [[0, -0.1, 'kerb'], [0, 0.6, 'post'], [0.6, 0.6, 'kerb'], [0.6, 0.12, 'top'], [4.8, 0.12, 'base'], [4.9, -1.5]], STEEL = [[0, -0.1, 'steel'], [0, 1.1, 'post'], [0.4, 1.1, 'steel2'], [0.4, -1.8, 'steel2'], [-0.4, -1.8]], TIMBER = [[0, -0.1, 'wood'], [0, 0.8, 'wood2'], [0.45, 0.8, 'wood'], [0.45, -1.2]];
    const tone = (face, k, s) => (face === 'kerb' ? (Math.floor(s / 4) % 2 ? TONE.red : TONE.post) : TONE[face]);
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N, a = pts[i], b = pts[j], s = a.s, o = plain[of(s)]; if (tunnel(s) && tunnel(b.s)) continue;
      const crossing = Math.abs(s - canyon.CROSS) < 7, kind = inside(zones.town, s) ? KERB : inside(zones.bridge, s) ? STEEL : BANK, slot = inside([1862, 2308], s);
      if (!crossing && !slot) for (const e of [1, -1]) { const da = e > 0 ? edgeLeft(i) : -a.half, db = e > 0 ? edgeLeft(j) : -b.half; if (e > 0 && beside(i) !== beside(j)) continue; extrude(o, { s, d: da, y: a.y }, { s: b.s || L, d: db, y: b.y }, e, kind, tone); }
      if (beside(i) && beside(j) && !(b.s > JUMP.lip && s < JUMP.far)) for (const e of [1, -1]) { const wood = s > JUMP.ramp - 60 && s < JUMP.lip, A = alley.d[i], B = alley.d[j]; extrude(o, { s, d: A + e * WIDE, y: Track.point(s, A).y }, { s: b.s, d: B + e * WIDE, y: Track.point(b.s, B).y }, e, wood ? TIMBER : BANK, tone); }
    }

    /* The slot canyon: walls that lean together overhead, in flowing stripes */
    {
      const [a, b] = zones.slot, ROWS = 22, c = new T.Color(), va = new T.Vector3(), vb = new T.Vector3(), nn = new T.Vector3();
      for (const e of [1, -1]) {
        let last = null;
        for (let i = 0; i < N; i++) {
          const p = pts[i], s = p.s; if (s < a - 12 || s > b + 12) continue;
          const tall = 27 * smooth(a - 12, a + 30, s) * (1 - smooth(b - 36, b + 12, s)) + 0.5, now = [];
          for (let k = 0; k <= ROWS; k++) {
            const f = k / (ROWS - 1), belly = Math.sin(f * 7 + s * 0.045 + e) * 1.5 + Math.sin(f * 12 - s * 0.08) * 0.6, lean = k === ROWS ? -16 : 3.1 * Math.sin(Math.min(1, f * 1.1) * Math.PI * 0.5) * smooth(4, 20, tall);
            const d = e * (p.half + 0.3 + (k ? 1.7 + belly * smooth(0, 0.25, f) - lean : 0)), y = p.y - 0.3 + Math.min(1, f) * tall; now.push([p.x + Math.cos(p.h) * d, y, p.z - Math.sin(p.h) * d]);
          }
          if (last) for (let k = 0; k < ROWS; k++) {
            const A = last[k], B = now[k], D = last[k + 1], E = now[k + 1], o = walls[of(s)], q = o.size, f = k / ROWS;
            nn.crossVectors(va.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]), vb.set(D[0] - A[0], D[1] - A[1], D[2] - A[2])).normalize(); if ((nn.x * Math.cos(p.h) - nn.z * Math.sin(p.h)) * e > 0) nn.negate(); if (k === ROWS - 1) nn.set(0, 1, 0);
            [[A, k], [B, k], [D, k + 1], [E, k + 1]].forEach(([v, h]) => { c.setScalar(0.85 + 0.75 * (h / ROWS) ** 1.5); o.vertex(v[0], v[1], v[2], nn.x, nn.y, nn.z, c); });
            if (e < 0) o.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); else o.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
          }
          last = now;
        }
      }
      for (const s of [1960, 2070, 2205]) {                        // boulders caught between the walls
        const p = Track.at(s), o = new Batch(); o.ball('#c4553a', [0, 0, 0], [p.half + 3, 3, 4], 10, 7).ball('#e58f58', [-3, 1.8, 0.5], [5, 2, 3.2], 9, 6); near[of(s)].stamp(o, p.x, p.y + 17 + rnd(0, 4), p.z, p.h);
      }
    }

    /* The mine: linings for both ways, timber sets with lanterns, crystals, and a great timbered mouth at either end */
    const LAMPS = [], dark = new T.Color('#4a2c2c'), warm = new T.Color('#c9793f'), cool = new T.Color('#1fa39a');
    {
      const lining = (get, ya, crystal) => {
        for (let i = 0; i < N; i++) {
          const j = i + 1, s = pts[i].s; if (!(s > zones.mine[0] - 2 && pts[j]?.s < zones.mine[1] + 3) || !get(i) || !get(j)) continue;
          const A = get(i), B = get(j), o = dim[of(s)], c = new T.Color();
          const ring = ([hi, lo], p) => { const out = [], m = (hi + lo) / 2, w = (hi - lo) / 2; for (let k = 0; k <= 12; k++) { const t = k / 12 * Math.PI, d = m + Math.cos(t) * (w + 0.35) * (1 + 0.04 * Math.sin(k * 5 + p.s)), y = k === 0 || k === 12 ? -1.2 : 2.2 + Math.sin(t) * (Math.min(7.5, 3 + w * 0.55) + 0.5 * Math.sin(p.s * 0.6 + k * 2)); out.push([p.x + Math.cos(p.h) * d, p.y + y, p.z - Math.sin(p.h) * d]); } return out; };
          const ra = ring(A, pts[i]), rb = ring(B, pts[j]), glow = 0.5 + 0.5 * Math.cos((s - 5) / 14 * TAU);
          for (let k = 0; k < 12; k++) { const q = o.size; c.copy(dark).lerp(crystal ? cool : warm, (0.12 + 0.55 * glow) * (0.65 + 0.35 * Math.sin(k * 2.3 + Math.floor(s / 4)))); if (k > 3 && k < 9) c.multiplyScalar(0.75); for (const v of [ra[k], ra[k + 1], rb[k], rb[k + 1]]) o.vertex(v[0], v[1], v[2], 0, -1, 0, c); o.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2, q, q + 2, q + 1, q + 1, q + 2, q + 3); }
        }
      };
      lining(i => [edgeLeft(i), -pts[i].half], 0, false); lining(i => (beside(i) ? [alley.d[i] + WIDE, alley.d[i] - WIDE] : null), 0, true);
      const frame = (s, lo, hi, tall, lamp) => { const p = Track.at(s), o = new Batch(), l = new Batch(), m = (lo + hi) / 2, w = hi - lo; for (const d of [lo + 0.1, hi - 0.1]) o.box('#6b4429', [d, tall / 2, 0], [0.6, tall, 0.7]); o.box('#7d5233', [m, tall, 0], [w + 1, 0.7, 0.8]); for (const [d, e] of [[lo + 1.2, 1], [hi - 1.2, -1]]) o.box('#6b4429', [d, tall - 1, 0], [0.4, 2.8, 0.5], [0, 0, -e * 0.8]); l.ball(lamp, [m, tall - 1, 0], [0.42, 0.55, 0.42], 8, 6); near[of(s)].stamp(o, p.x, p.y, p.z, p.h); bright[of(s)].stamp(l, p.x, p.y, p.z, p.h); };
      const crystals = (s, d, n, size) => { const c = Track.point(s, d), o = new Batch(); for (let i = 0; i < n; i++) { const a = i * TAU / n + rnd(0, 0.6), t = i ? rnd(0.25, 0.6) : 0, h = (i ? rnd(1.6, 2.6) : 3.8) * size, ax = Math.cos(a), az = Math.sin(a), col = pick(['#2fd8c0', '#36b6ff', '#5af0a8', '#1f8fe0']), up = new T.Color(col).lerp(new T.Color('#ffffff'), 0.45).getStyle(), rot = [az * t, 0, -ax * t], w = (i ? 0.38 : 0.55) * size, x = ax * (i ? 0.7 : 0) * size + ax * Math.sin(t) * h / 2, z = az * (i ? 0.7 : 0) * size + az * Math.sin(t) * h / 2, y = Math.cos(t) * h / 2; o.cyl(col, [x, y, z], w, h, { top: 0.85, sides: 5, r: rot }).cyl(up, [x + ax * Math.sin(t) * (h / 2 + w * 0.8), y + Math.cos(t) * (h / 2 + w * 0.8), z + az * Math.sin(t) * (h / 2 + w * 0.8)], w * 0.85, w * 1.6, { top: 0.02, sides: 5, r: rot }); } bright[of(s)].stamp(o, c.x, Track.at(s).y - 0.3, c.z, c.h); };
      for (let s = 749; s < 1030; s += 14) { const i = Track.at(s).i; frame(s, -pts[i].half, edgeLeft(i), 7.6, '#ffd27a'); if (beside(i)) { frame(s, alley.d[i] - WIDE, alley.d[i] + WIDE, 5.8, '#8ff7ea'); for (const e of [-1, 1]) if (rnd() < 0.8) crystals(s + 6, alley.d[i] + e * (WIDE + 0.1), 5, rnd(0.6, 1)); } if (rnd() < 0.35) crystals(s + 7, -pts[i].half, 5, 1); }
      // noses of rock where the two ways part and meet
      for (const [s, way] of [[pts[pts.findIndex((p, i) => p.s > 712 && beside(i))].s, 1], [pts[pts.findIndex((p, i) => p.s > 1000 && !beside(i)) - 1].s, -1]]) { const p = Track.point(s + way * 1.5, Track.at(s).half + 1), o = new Batch(); o.ball('#7a4434', [0, 2.5, 0], [1.4, 7, 3.4], 9, 7).box('#ffcf3a', [0, 1.4, -way * 3.1], [1.8, 1.6, 0.3]); near[of(s)].stamp(o, p.x, p.y, p.z, p.h); }
      for (const [s, way] of [[zones.mine[0], -1], [zones.mine[1], 1]]) {
        const i = Track.at(s).i, p = pts[i], hi = edgeLeft(i) + 0.4, lo = -p.half - 0.4, m = (hi + lo) / 2, w = hi - lo, o = new Batch(), f = way * 0.6;
        for (const [d, wide] of [[hi + 9, 18], [lo - 9, 18]]) for (let k = 0; k < 8; k++) o.box(STRATA[(k * 4 + 1) % 9].getStyle(), [d + rnd(-0.4, 0.4), k * 3.4 + 1, f * -1 + rnd(-0.5, 0.5)], [wide, 3.5, 5 + rnd(0, 1.5)]);
        for (let k = 0; k < 5; k++) o.box(STRATA[(k * 4 + 5) % 9].getStyle(), [m, 11.8 + k * 3.4, rnd(-0.5, 0.5)], [w + 2, 3.5, 5 + rnd(0, 1.5)]);
        for (const d of [hi - 0.4, lo + 0.4]) o.box('#7d5233', [d, 5, way * 3], [1.5, 10.6, 1.5]); o.box('#8f6038', [m, 10.4, way * 3], [w + 4, 1.7, 1.7]);
        near[of(s)].stamp(o, p.x, p.y, p.z, p.h); LAMPS.push(s);
      }
      const p = Track.point(zones.mine[0] - 4.2, 2.5); signs.add(p.x, Track.at(731).y + 13.4, p.z, p.h, 18, 4.5, 'mine');
      // rails and holes for the carts
      for (const s of canyon.CARTS) { const c = Track.at(s), o = new Batch(), l = new Batch(); for (const e of [-1, 1]) { o.box('#b9a7a0', [0, 0.06, e * 0.8], [c.half * 2 + 4, 0.12, 0.18]); o.ball('#1c1114', [e * (c.half + 0.2), 1.4, 0], [0.7, 2.7, 2.6], 10, 8); l.ball('#ff5a3a', [e * (c.half - 0.4), 4.9, 0], 0.45, 8, 6); o.box('#7d5233', [e * (c.half - 0.2), 4.2, 0], [0.5, 0.6, 5.6]); } for (let d = -c.half; d < c.half; d += 1.6) o.box('#5a3a28', [d, 0.03, 0], [0.5, 0.07, 2.6]); near[of(s)].stamp(o, c.x, c.y, c.z, c.h); bright[of(s)].stamp(l, c.x, c.y, c.z, c.h); }
    }

    /* The bridge: steel arches above and below. The jump: a timber ramp on stilts, and flags */
    {
      const [a, b] = zones.bridge, m = Track.at((a + b) / 2), long = b - a + 6, o = new Batch();
      for (const e of [-1, 1]) for (let k = 0; k < 12; k++) { const u = k / 12, v = (k + 1) / 12, z0 = (u - 0.5) * long, z1 = (v - 0.5) * long, h = t => 13 * Math.sin(t * Math.PI), dy = h(v) - h(u), len = Math.hypot(z1 - z0, dy); o.box('#d85a3c', [e * 12, (h(u) + h(v)) / 2, (z0 + z1) / 2], [0.9, 1.1, len + 0.4], [-Math.atan2(dy, z1 - z0), 0, 0]); if (k) o.box('#b84a34', [e * 12, h(u) / 2, z0], [0.3, h(u), 0.3]); o.box('#a84430', [e * 10, -2 - 11 * (1 - 4 * (u - 0.5) ** 2) / 2 - 2, z0], [0.6, 11 * (1 - 4 * (u - 0.5) ** 2) + 2, 0.6]); }
      for (const z of [-0.18, 0.18]) o.box('#d85a3c', [0, 11.6, z * long], [24, 0.8, 0.8]); near[of(a)].stamp(o, m.x, m.y, m.z, m.h);
      const r = new Batch(), c = Track.point(JUMP.lip, mid(JUMP.lip));
      for (let k = 0; k < 7; k++) { const z = -k * 5 - 1, top = 3.6 * Math.max(0, 1 + z / 30) ** 1.5 - 3.6; for (const e of [-1, 1]) r.box('#7d5233', [e * 5, top - 8, z], [0.7, 15, 0.7]); r.box('#6b4429', [0, top - 1.2, z], [11, 0.6, 0.6]); }
      for (const e of [-1, 1]) { r.box('#7d5233', [e * 7, 5, -2], [0.4, 9, 0.4]); r.box(e > 0 ? '#ffcf3a' : '#2fb0a8', [e * 8.4, 8.6, -2], [2.6, 1.6, 0.12]); } near[of(JUMP.lip)].stamp(r, c.x, c.y, c.z, c.h);
      const f = new Batch(), g = Track.point(JUMP.far, mid(JUMP.far)); for (let k = 0; k < 4; k++) for (const e of [-1, 1]) f.box('#7d5233', [e * 5, -9, 1 + k * 4], [0.8, 17.6, 0.8]); f.box('#6b4429', [0, -0.8, 0.6], [11.6, 1.2, 0.8]); near[of(JUMP.far)].stamp(f, g.x, g.y, g.z, g.h);
    }

    /* The river far below, and a few sandbars */
    { const w = new Batch(), c = new T.Color('#2f9e9a'); let last = null; for (let z = 30; z < 690; z += 10) { const g = gorge(0, z), now = [-(g.cx) - g.wide * 0.5, -(g.cx) + g.wide * 0.5, z]; if (last) { const q = w.size; for (const [x, y] of [[last[0], last[2]], [last[1], last[2]], [now[0], z], [now[1], z]]) w.vertex(x, -11.6, y, 0, 1, 0, c); w.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } last = now; } group.add(w.mesh(new T.MeshLambertMaterial({ vertexColors: true, emissive: '#0f4a4a' }))); }

    /* The railway, its crossing, and the trestle over the wash */
    const flash = [], arms = [];
    {
      const { line, crossing } = canyon, end = line.length - 24;
      for (let i = 0; i < end; i++) {
        const p = line[i], o = plain[of(nearest(p.x, p.z).s)], b = new Batch(), at = Math.abs(i * 2 - crossing.u) < 17; if (!at) b.box('#6b4a3a', [0, -0.25, 0], [3.1, 0.24, 0.6]); for (const e of [-1, 1]) b.box('#c9b8b0', [e * 0.95, at ? 0.02 : 0, 0], [0.16, at ? 0.12 : 0.3, 2.1]); if (at) b.box('#8a6a5a', [0, -0.02, 0], [3.4, 0.1, 2.05]);
        const low = land.y(p.x, p.z); if (low < 6 && !at) { b.box('#7d5233', [0, -0.75, 0], [3.4, 0.7, 2.1]); if (i % 4 === 0) for (const e of [-1, 1]) if (Math.abs(nearestSide(p.x, p.z)) > WIDE + 1) b.box('#6b4429', [e * 1.4, (low - 8) / 2 - 0.6, 0], [0.5, 8 - low + 1, 0.5]); }
        o.stamp(b, p.x, p.y, p.z, p.h);
      }
      const q = line[end], port = new Batch(); port.box('#140c0e', [0, 3.4, 0], [6, 7, 0.6]); for (const e of [-1, 1]) port.box('#8f6038', [e * 3.4, 3.6, -0.6], [0.9, 7.6, 0.9]); port.box('#8f6038', [0, 7.4, -0.6], [8.4, 1, 1]); for (const [x, y, z, r] of [[-9, 3, 3, 7], [9, 3, 3, 7], [0, 14, 6, 9], [-6, 11, 5, 6], [7, 11, 5, 6]]) port.ball('#c4553a', [x, y, z], r, 8, 6); near[of(nearest(q.x, q.z).s)].stamp(port, q.x, q.y, q.z, q.h);
      for (const [s, e, face] of [[388, -1, 0], [416, 1, Math.PI]]) {
        const p = spot(s, e, 2.2), o = new Batch(); o.cyl('#fff1dc', [0, 3, 0], 0.18, 6, { sides: 7 }).box('#fff1dc', [0, 5.6, -0.1], [3, 0.45, 0.12], [0, 0, 0.6]).box('#fff1dc', [0, 5.6, -0.12], [3, 0.45, 0.12], [0, 0, -0.6]).box('#3a1f1c', [0, 4, -0.1], [2.6, 0.9, 0.2]); near[of(s)].stamp(o, p.x, p.y, p.z, p.h + face); claim(p.x, p.z, 3);
        const cs = Math.cos(p.h + face), sn = Math.sin(p.h + face); for (const k of [-0.8, 0.8]) flash.push([p.x + cs * k - sn * 0.3, p.y + 4, p.z - sn * k - cs * 0.3]);
        const arm = new Batch(); for (let k = 0; k < 7; k++) arm.box(k % 2 ? '#fff1dc' : '#d8453a', [0, 0, 0.8 + k * 1.6], [0.28, 0.4, 1.6]); const m = arm.mesh(Kit.toon, true), a = spot(s, e, 1.2); m.position.set(a.x, a.y + 1.3, a.z); m.rotation.order = 'YXZ'; m.rotation.y = a.h - e * Math.PI / 2; group.add(m); arms.push(m);
      }
    }
    function nearestSide(x, z) { let b = Infinity; for (const a of SIDEWAY) b = Math.min(b, Math.hypot(a.x - x, a.z - z)); return b; }

    /* Overhead: the start gate and the signs at the forks */
    const gantry = (s, name, w, tall, up) => { const p = Track.at(s), o = new Batch(), half = Math.max(p.half, w / 2 - 1) + 1.6; for (const e of [-1, 1]) o.cyl('#8f6038', [e * half, (up + tall) / 2, 0], 0.5, up + tall, { sides: 8 }).ball('#d8453a', [e * half, up + tall + 0.4, 0], 0.8, 8, 6); o.box('#7d5233', [0, up + tall / 2, 0.25], [half * 2, tall + 0.6, 0.35]); near[of(s)].stamp(o, p.x, p.y, p.z, p.h); signs.add(p.x - Math.sin(p.h) * 0.1, p.y + up + tall / 2, p.z - Math.cos(p.h) * 0.1, p.h, w, tall, name); };
    gantry(3, 'start', 26, 3.4, 8.2); gantry(246, 'fork0', 20, 5, 7.4); gantry(676, 'fork1', 20, 5, 7.4); gantry(1322, 'fork2', 20, 5, 7.4);

    /* The town of adobe fronts, a chrome diner, a motel and a petrol station */
    const lamp = '#ffe2a0', doors = ['#2f9e9a', '#d8453a', '#e9a23f', '#7a4a8a'];
    const shop = (w, d, h, c) => { const o = new Batch(), l = new Batch(); o.box(c, [0, h / 2, 0], [w, h, d]).box('#fff1dc', [0, h + 0.2, 0], [w + 0.5, 0.5, d + 0.5]).box(pick(doors), [0, 3.1, d / 2 + 1], [w * 0.92, 0.25, 2.4], [0.22, 0, 0]); for (let x = -w / 2 + 1; x < w / 2; x += 1.6) o.cyl('#7d5233', [x, h - 0.8, d / 2 + 0.3], 0.16, 1, { sides: 5, r: [Math.PI / 2, 0, 0] }); l.box(lamp, [-w * 0.2, 1.7, d / 2 + 0.03], [w * 0.4, 1.7, 0.1]); o.box(pick(doors), [w * 0.25, 1.4, d / 2 + 0.05], [1.4, 2.7, 0.14]); return [o, l]; };
    const ADOBE = ['#e9a878', '#f3cfa0', '#d98a62', '#f0dcc0', '#c97a58', '#eebf8a'];
    let n = 0;
    const setDown = (s, e, out, o, l, r) => { const p = spot(s, e, out), ry = p.h - e * Math.PI / 2; near[of(s)].stamp(o, p.x, p.y + 0.1, p.z, ry); bright[of(s)].stamp(l, p.x, p.y + 0.1, p.z, ry); claim(p.x, p.z, r); return { ...p, ry }; };
    // the diner
    { const o = new Batch(), l = new Batch(); o.box('#e4e0dc', [0, 1.9, 0], [22, 3.6, 8]).cyl('#e4e0dc', [-11, 1.9, 0], 4, 3.6, { sides: 16 }).cyl('#e4e0dc', [11, 1.9, 0], 4, 3.6, { sides: 16 }).box('#d8453a', [0, 3.9, 0], [23, 0.6, 9]).box('#d8453a', [0, 0.9, 4.05], [22, 0.5, 0.2]).box('#2fa8a0', [0, 0.4, 4.05], [22, 0.4, 0.2]).box('#7d2430', [0, 5.6, -0.6], [17, 3.6, 0.4]); for (let x = -9; x <= 9; x += 3) l.box('#ffe9a8', [x, 2.2, 4.03], [2.4, 1.5, 0.1]); const p = setDown(44, 1, 12, o, l, 15), q = Track.point(44, Track.at(44).half + 12.2); signs.add(q.x + Math.cos(p.h) * -0.2, p.y + 5.7, q.z, p.ry + Math.PI, 16, 3.4, 'diner'); }
    // the motel: a long row of doors and a sign to be seen from the hills
    { const o = new Batch(), l = new Batch(); o.box('#7fd0c4', [0, 2, 0], [36, 4, 7]).box('#fff1dc', [0, 4.3, 0.8], [38, 0.5, 9.4]); for (let x = -15; x <= 15; x += 5) { o.box('#e9606a', [x, 1.5, 3.55], [1.5, 2.8, 0.12]); l.box('#ffd98a', [x + 2.2, 1.9, 3.55], [1.9, 1.3, 0.1]); o.cyl('#fff1dc', [x - 1.4, 2.1, 5], 0.14, 4.2, { sides: 6 }); } setDown(110, 1, 12, o, l, 19); const s = 78, p = spot(s, 1, 4.6), b = new Batch(); for (const x of [-1.6, 1.6]) b.cyl('#3a4a7a', [x, 5, 0.3], 0.25, 11, { sides: 7 }); b.box('#fff1dc', [0, 12.5, 0.35], [6.2, 9.4, 0.5]); near[of(s)].stamp(b, p.x, p.y, p.z, p.h + 0.12); signs.add(p.x, p.y + 12.5, p.z, p.h + 0.12, 5.8, 8.9, 'motel'); claim(p.x, p.z, 3); }
    // the petrol station
    { const o = new Batch(), l = new Batch(); o.box('#fff1dc', [0, 5.6, 0], [15, 0.9, 9]).box('#d8453a', [0, 5.6, 0], [15.2, 0.4, 9.2]); for (const x of [-5, 5]) o.cyl('#fff1dc', [x, 2.8, 0], 0.35, 5.6, { sides: 8 }); for (const x of [-3, 0, 3]) { o.box('#d8453a', [x, 1.2, 1], [1, 2.3, 0.8]).ball('#fff6e4', [x, 2.8, 1], 0.55, 8, 6); } l.box('#fff3c4', [0, 5.1, 0], [12, 0.12, 6]); const p = setDown(162, 1, 9.5, o, l, 9), q = spot(150, 1, 4.6); const b = new Batch().cyl('#fff1dc', [0, 4, 0.3], 0.25, 8.4, { sides: 7 }).box('#fff1dc', [0, 8.4, 0.25], [6.4, 3.4, 0.3]); near[of(150)].stamp(b, q.x, q.y, q.z, q.h); signs.add(q.x, q.y + 8.4, q.z, q.h, 6, 3, 'gas'); }
    for (const [a, b, e] of [[2850, L - 6, 1], [2850, L - 6, -1], [8, 240, -1], [185, 240, 1]]) for (let s = a; s < b;) {
      const w = rnd(9, 14), h = rnd(4.6, 7.8), d = e > 0 ? rnd(7, 10) : 7, here = s + w / 2; s += w + rnd(0.6, 4); const p = spot(here, e, 5.6 + d / 2); if (!free(p.x, p.z, w * 0.5)) continue;
      const [o, l] = shop(w, d, h, pick(ADOBE)), q = setDown(here, e, 5.6 + d / 2, o, l, w * 0.5), f = spot(here, e, 5.45); signs.add(f.x, f.y + h - 0.9, f.z, q.ry + Math.PI, Math.min(8, w * 0.8), 1.7, 'shop' + n++ % 8);
    }
    // water tower
    { const p = spot(2990, 1, 34), o = new Batch(); for (const x of [-3, 3]) for (const z of [-3, 3]) o.box('#7d5233', [x, 6, z], [0.6, 13, 0.6], [z * 0.02, 0, -x * 0.02]); o.cyl('#c98f5c', [0, 15.4, 0], 4.6, 7, { sides: 16 }).cyl('#a8432f', [0, 20.4, 0], 5.2, 3, { top: 0.05, sides: 16 }).cyl('#6b4429', [0, 13.6, 0], 4.72, 0.4, { sides: 16 }).cyl('#6b4429', [0, 17, 0], 4.72, 0.4, { sides: 16 }); near[of(2990)].stamp(o, p.x, land.y(p.x, p.z), p.z); claim(p.x, p.z, 6); }
    // headframe over the mine
    { const p = map(655, -40), o = new Batch(), y = land.y(p.x, p.z); for (const x of [-4, 4]) for (const z of [-4, 4]) o.box('#6b4429', [x * 0.7, 9, z * 0.7], [0.8, 19, 0.8], [-z * 0.03, 0, x * 0.03]); for (const h of [5, 11, 17]) o.box('#7d5233', [0, h, 0], [8, 0.6, 8]); o.add(shape('sheave', () => new T.TorusGeometry(2.4, 0.35, 6, 18)), '#d8453a', [0, 20.5, 0]); far[of(880)].stamp(o, p.x, y - 1, p.z, 0.4, 1.2); }

    /* Billboards, chevrons */
    [[2760, -1], [1235, -1], [600, 1]].forEach(([s, e], i) => { const p = spot(s, e, 11), y = land.y(p.x, p.z), o = new Batch(); for (const x of [-4.5, 4.5]) o.box('#7d5233', [x, 4, 0.4], [0.6, 10, 0.6]); o.box('#fff1dc', [0, 8, 0.3], [14.6, 5.8, 0.4]); near[of(s)].stamp(o, p.x, y, p.z, p.h + e * 0.3); signs.add(p.x, y + 8, p.z, p.h + e * 0.3, 14, 5.2, 'ad' + i); claim(p.x, p.z, 8); });
    for (let s = 560; s < 2820; s += 11) { const { k, half } = Track.at(s); if (Math.abs(k) < 1 / 95 || tunnel(s) || inside([1840, 2322], s) || s > 715 && s < 1060) continue; const e = -Math.sign(k); if (e > 0 && alley.d[Track.at(s).i] === alley.d[Track.at(s).i]) continue; const p = Track.point(s, e * (half + 2.4)), turn = Math.sign(k) * 0.35, b = new Batch(); for (const x of [-0.8, 0.8]) b.cyl('#fff1dc', [x, 0.8, 0.2], 0.13, 3.6, { sides: 6 }); b.box('#fff1dc', [0, 2.6, 0.12], [2.6, 2.6, 0.18]); near[of(s)].stamp(b, p.x, p.y, p.z, p.h + turn); signs.add(p.x, p.y + 2.6, p.z, p.h + turn, 2.4, 2.4, k > 0 ? 'bendLeft' : 'bendRight'); claim(p.x, p.z, 1.4); }

    /* What grows here */
    const G = '#4f8f4a', G2 = '#5fa052';
    const saguaro = [0, 1, 2].map(v => { const o = new Batch().cyl(G, [0, 3.6, 0], 0.75, 7.2, { top: 0.88, sides: 9 }).ball(G2, [0, 7.2, 0], [0.67, 0.75, 0.67], 9, 5); for (const [e, y, up] of [[1, 3.2, 2.8], [-1, 4.3, 2.1], [1, 5, 1.3]].slice(0, v + 1)) o.cyl(G, [e * 1.1, y, 0], 0.42, 1.7, { sides: 7, r: [0, 0, Math.PI / 2] }).ball(G, [e * 1.9, y, 0], 0.5, 7, 5).cyl(G, [e * 1.9, y + up / 2, 0], 0.48, up, { top: 0.9, sides: 8 }).ball('#ffd6e0', [e * 1.9, y + up, 0], [0.45, 0.4, 0.45], 7, 4); o.ball('#ffe2ea', [0, 7.8, 0], [0.4, 0.25, 0.4], 6, 4); return o; });
    const barrel = new Batch().ball('#6a9a48', [0, 0.7, 0], [0.9, 1, 0.9], 9, 6); for (let i = 0; i < 5; i++) barrel.ball('#ff7a4a', [Math.cos(i * 1.26) * 0.35, 1.65, Math.sin(i * 1.26) * 0.35], 0.2, 5, 3);
    const agave = new Batch(); for (let i = 0; i < 9; i++) { const a = i * TAU / 9; agave.cyl(i % 2 ? '#7fae94' : '#6a9c86', [Math.cos(a) * 0.6, 0.6, Math.sin(a) * 0.6], 0.22, 1.7, { top: 0.05, sides: 4, r: [Math.sin(a) * 0.75, 0, -Math.cos(a) * 0.75] }); }
    const sage = new Batch().ball('#a3a372', [0, 0.45, 0], [1.1, 0.75, 1], 7, 5).ball('#b8b482', [0.6, 0.6, 0.4], [0.7, 0.6, 0.7], 6, 4), paddle = new Batch(); for (const [x, y, r, t] of [[0, 0.8, 0.8, 0], [0.8, 1.8, 0.65, 0.5], [-0.75, 1.9, 0.6, -0.5], [0.1, 2.3, 0.6, 0.1]]) paddle.add(World.tools.unitBall(9, 6), '#5c9c58', [x, y, 0], [0, t, -t * 0.6], [r, r * 1.2, 0.22]).ball('#ff4f7a', [x, y + r * 1.2, 0], 0.17, 5, 3);
    const rocks = [0, 1].map(v => { const o = new Batch(); for (let i = 0; i < 4 + v; i++) { const r = rnd(0.7, 1.7); o.ball(STRATA[(i * 3 + v) % 9].getStyle(), [rnd(-1.6, 1.6), r * 0.4, rnd(-1.6, 1.6)], [r, r * rnd(0.6, 1), r * rnd(0.7, 1.1)], 6, 4); } return o; });
    const plant = (src, p, r, scale, list = small, clear = 2.4) => { const q = nearest(p.x, p.z), y = land.y(p.x, p.z); if (q.dist < q.half + clear + r || nearestSide(p.x, p.z) < WIDE + 2.4 + r || y < -5 || !free(p.x, p.z, r)) return; if (Math.abs(land.y(p.x + 3, p.z) - land.y(p.x - 3, p.z)) + Math.abs(land.y(p.x, p.z + 3) - land.y(p.x, p.z - 3)) > 5 || tunnel(q.s) && q.dist < 26 || canyon.line.some((a, i) => i % 3 === 0 && (a.x - p.x) ** 2 + (a.z - p.z) ** 2 < (3.4 + r) ** 2)) return; claim(p.x, p.z, r); list[of(q.s)].stamp(src, p.x, y - 0.15, p.z, rnd(0, TAU), scale); };
    const anywhere = out => spot(pick([rnd(0, 730), rnd(1050, 1840), rnd(2330, 2860), rnd(2330, 2860)]), pick([1, -1]), rnd(3, out));
    for (let i = 0; i < 260; i++) plant(pick(saguaro), anywhere(70), 1.6, rnd(0.8, 1.5), near);
    for (let i = 0; i < 200; i++) plant(pick(saguaro), map(rnd(-620, 760), rnd(-440, 560)), 1.6, rnd(0.9, 1.7), far, 12);
    for (let i = 0; i < 900; i++) plant(pick([sage, sage, sage, barrel, agave, paddle, rocks[0], rocks[1]]), anywhere(34), 1, rnd(0.7, 1.5));
    for (let i = 0; i < 60; i++) plant(rocks[i % 2], anywhere(50), 3, rnd(1.8, 3.4), near);
    // far-off mesas
    const mesas = new Batch();
    for (let i = 0; i < 18; i++) { const a = i * TAU / 18 + rnd(-0.1, 0.1), r = rnd(960, 1180), x = Math.cos(a) * r - 60, z = Math.sin(a) * r + 30, w = rnd(70, 150), h = rnd(60, 130); const o = mesas; for (let k = 0; k < 4; k++) o.cyl(STRATA[(k * 2 + i) % 9].clone().lerp(new T.Color('#e8a583'), 0.45).getStyle(), [x, h * (k + 0.5) / 4 - 4, z], w * (1.3 - k * 0.14), h / 4 + 1, { top: 0.94, sides: 9 }); }

    const glow = new T.MeshBasicMaterial({ vertexColors: true }), matt = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), minor = [];
    for (const [list, skin, casts, reach] of [[near, Kit.toon, true, 430], [far, Kit.toon, false, 700], [bright, glow, false, 420], [plain, matt, true, 700], [dim, glow, true, 260], [walls, rockSkin(true), true, 500], [small, Kit.toon, true, 150]]) for (const b of list) if (b.size) { const m = b.mesh(skin, casts); m.receiveShadow = skin === matt; group.add(trim(m)); m.geometry.computeBoundingSphere(); minor.push([m, reach]); }
    group.add(signs.mesh(), mesas.mesh(Kit.toon));
    return { minor, flash, arms };
  }

  /* ---------- things that move ---------- */
  function addMovers(group, { flash, arms }) {
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), v = new T.Vector3(), one = new T.Vector3(1, 1, 1), none = new T.Matrix4().makeScale(0, 0, 0), put = {}, { TRAIN } = canyon;
    const many = (batch, n, skin = Kit.toon, tone) => { const o = new T.InstancedMesh(batch.geometry(), skin, n); if (tone) for (let i = 0; i < n; i++) o.setColorAt(i, new T.Color(tone(i))); o.frustumCulled = false; o.castShadow = skin === Kit.toon; group.add(o); return o; };
    const wheels = o => { for (const z of [-4.3, -2.6, 2.6, 4.3]) for (const x of [-1, 1]) o.cyl('#3a2a2c', [x * 1.05, 0.6, z], 0.62, 0.35, { sides: 10, r: [0, 0, Math.PI / 2] }); return o.box('#4a3436', [0, 1.05, 0], [2.7, 0.5, 12.2]); };
    const engine = many(wheels(new Batch()).box('#d8453a', [0, 2.6, -1], [2.9, 2.8, 9.6]).box('#ffcf3a', [0, 2, -0.6], [3.06, 0.6, 10.8]).box('#d8453a', [0, 3.5, 3.6], [3.1, 4.4, 2.8]).box('#bfeef2', [0, 4.6, 5.02], [2.5, 1.2, 0.1]).box('#bfeef2', [0, 4.6, 3.6], [3.2, 1.1, 1.6]).box('#ffcf3a', [0, 1.6, 5.7], [2.9, 1.7, 1.6]).box('#fff1dc', [0, 5.8, 3.6], [3.3, 0.3, 3]).cyl('#3a2a2c', [0, 4.6, -2], 0.5, 1.4, { sides: 8 }).ball('#fffbe0', [0, 3.3, 6.2], [0.6, 0.6, 0.3], 10, 6), TRAIN.count);
    const wagon = many(wheels(new Batch()).box('#ffffff', [0, 2.7, 0], [3.1, 2.7, 11.8]).box('#dddddd', [0, 4.1, 0], [3.3, 0.35, 12]).box('#c9773f', [0, 4.3, 0], [2.6, 0.7, 11]).box('#cfcfcf', [0, 2.7, 3], [3.2, 2.6, 0.3]).box('#cfcfcf', [0, 2.7, -3], [3.2, 2.6, 0.3]), TRAIN.count * TRAIN.cars, Kit.toon, i => ['#2f9e9a', '#c4553a', '#e9a23f', '#4b5fa8', '#a86a42'][(i * 3) % 5]);
    const smoke = many(new Batch().ball('#ffffff', [0, 0, 0], 1, 8, 6), TRAIN.count * 7, new T.MeshLambertMaterial({ color: '#e9d6cc', transparent: true, opacity: 0.6, depthWrite: false }));
    const cart = many(new Batch().box('#6b4a42', [0, 1.35, 0], [2.2, 1.4, 3.2]).box('#c9793f', [0, 2.1, 0], [2.4, 0.25, 3.4]).ball('#35d6c4', [-0.4, 2.3, 0.5], [0.8, 0.6, 0.8], 6, 4).ball('#d9713f', [0.5, 2.3, -0.5], [0.8, 0.7, 0.9], 6, 4).ball('#3ab0ff', [0.2, 2.5, 0.9], 0.5, 5, 4).cyl('#2c2022', [1, 0.5, 1], 0.5, 0.3, { sides: 9, r: [0, 0, Math.PI / 2] }).cyl('#2c2022', [-1, 0.5, 1], 0.5, 0.3, { sides: 9, r: [0, 0, Math.PI / 2] }).cyl('#2c2022', [1, 0.5, -1], 0.5, 0.3, { sides: 9, r: [0, 0, Math.PI / 2] }).cyl('#2c2022', [-1, 0.5, -1], 0.5, 0.3, { sides: 9, r: [0, 0, Math.PI / 2] }).ball('#ffe9a8', [0, 1.5, 1.7], [0.4, 0.4, 0.2], 8, 5), 8);
    const twig = new Batch(); for (let i = 0; i < 9; i++) twig.add(shape('twig', () => new T.TorusGeometry(1.15, 0.075, 4, 14)), ['#a8743f', '#c4935a', '#8f5f34'][i % 3], [(i % 3 - 1) * 0.16, (i % 2) * 0.12, 0], [i * 0.7, i * 1.1, i * 0.4], 1 - (i % 4) * 0.13); const weed = many(twig, 12);
    const PUFFS = 130, devil = many(new Batch().ball('#ffffff', [0, 0, 0], [1, 0.55, 1], 8, 5), PUFFS, new T.MeshLambertMaterial({ color: '#dca070', transparent: true, opacity: 0.5, depthWrite: false }));
    const lamps = new T.InstancedMesh(new T.SphereGeometry(0.4, 9, 7), new T.MeshBasicMaterial(), flash.length), on = new T.Color('#ff3020'), off = new T.Color('#4a1a1a'); flash.forEach((p, i) => { lamps.setMatrixAt(i, m.makeTranslation(...p)); lamps.setColorAt(i, off); }); lamps.frustumCulled = false; group.add(lamps);
    // two hawks circling over the canyon
    const bird = many(new Batch().ball('#5a3428', [0, 0, 0], [0.4, 0.35, 1.3], 7, 4).ball('#7a4a34', [2, 0.25, 0], [2.2, 0.08, 0.6], 8, 3).ball('#7a4a34', [-2, 0.25, 0], [2.2, 0.08, 0.6], 8, 3), 4); let shut = 0;
    const moving = [[engine, 9], [wagon, 9], [smoke, 1], [cart, 4], [weed, 2], [devil, 1], [bird, 5]];
    return (t, race, lag, focus) => {
      const now = race ? Math.max(0, race.time + lag / 60) : t, fx = focus || pts[0];
      canyon.wagons(now).forEach((w, i) => {
        const seen = w.u > 7 && w.u < canyon.line.length * 2 - 40, p = canyon.onRail(w.u), o = w.engine ? engine : wagon, k = w.engine ? w.train : i; if (seen) m.compose(v.set(p.x, p.y + 0.1, p.z), q.setFromEuler(e.set(0, p.h, 0)), one); o.setMatrixAt(k, seen ? m : none); if (w.engine) wagon.setMatrixAt(i, none);
        if (w.engine) for (let j = 0; j < 7; j++) { const u = (now * 1.6 + j / 7) % 1, r = canyon.onRail(w.u - 2 - u * 20), z = (0.6 + u * 2.4) * (1 - u * u); smoke.setMatrixAt(w.train * 7 + j, seen ? m.makeScale(z, z, z).setPosition(r.x, r.y + 5.6 + u * 7, r.z) : none); }
      });
      const closed = canyon.blocked(now, now + 2.6); shut += ((closed ? 1 : 0) - shut) * 0.07; arms.forEach(a => { a.rotation.x = -(1 - shut) * 1.4; }); flash.forEach((_, i) => lamps.setColorAt(i, closed && (Math.sin(now * 9) > 0) === (i % 2 > 0) ? on : off)); lamps.instanceColor.needsUpdate = true;
      let c = 0, w = 0;
      for (const o of race?.traffic || []) {
        if (!o.path || Math.abs(o.x - fx.x) + Math.abs(o.z - fx.z) > 420) continue;
        const p = o.path(o, now, put), u = o.hop > 0 ? 1 - o.hop / Highway.HOP : 0, high = 24 * u * (1 - u), size = 1;
        if (o.kind === 'cart') { if (p.speed) cart.setMatrixAt(c++, m.compose(v.set(p.x, p.y + high, p.z), q.setFromEuler(e.set(u * 6, p.h, Math.sin(now * 23) * 0.04)), one)); }
        else if (p.speed) weed.setMatrixAt(w++, m.compose(v.set(p.x, p.y + 1.2 + high + Math.abs(Math.sin(now * 3 + o.id)) * 0.7, p.z), q.setFromEuler(e.set(now * p.speed / 1.2, p.h, 0)), one));
      }
      cart.count = c; weed.count = w;
      const g = canyon.devil(now), p = Track.point(g.s, g.d);
      for (let i = 0; i < PUFFS; i++) { const f = ((i / PUFFS + t * 0.09) % 1), j = Math.abs(Math.sin(i * 78.23) * 437.58) % 1, a = j * 40 + t * (6 + 3 * j), r = (1.2 + 6.5 * f ** 1.3) * (0.7 + 0.5 * j), k = (0.9 + f * 2.6) * (1 - f ** 6) * Math.min(1, f * 12), sway = Math.sin(t * 0.9 + f * 4) * f * 3; devil.setMatrixAt(i, m.makeScale(k, k, k).setPosition(p.x + Math.cos(a) * r + sway, p.y + f * 25, p.z + Math.sin(a) * r)); }
      for (let i = 0; i < 4; i++) { const a = t * 0.25 + i * 1.7, o = map(275, 345); bird.setMatrixAt(i, m.compose(v.set(o.x + Math.cos(a) * (34 + i * 9), 62 + i * 4, o.z + Math.sin(a) * (34 + i * 9)), q.setFromEuler(e.set(0, -a, 0.35)), one)); }
      for (const [o, size] of moving) { o.instanceMatrix.needsUpdate = true; fit(o, size); }
    };
  }

  /* Dust behind everybody off the tarmac */
  function addDust(group) {
    const MAX = 130, m = new T.Matrix4(), o = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshLambertMaterial({ color: '#e0a070', transparent: true, opacity: 0.42, depthWrite: false }), MAX), puffs = Array.from({ length: MAX }, () => ({ life: 0 })), none = new T.Matrix4().makeScale(0, 0, 0);
    o.frustumCulled = false; group.add(o); let next = 0, before = 0, due = 0;
    return (time, race, focus) => {
      const dt = Math.min(0.1, Math.max(0, time - before)); before = time; due += dt; const go = due > 0.05; if (go) due = 0;
      if (go && race?.running && focus) for (const r of race.racers) if (r.v > 14 && !r.leap && (r.s > 1838 && r.s < 2800 || tunnel(r.s) || r.d > 18) && Math.abs(r.x - focus.x) + Math.abs(r.z - focus.z) < 110) { const e = Math.random() < 0.5 ? 0.8 : -0.8, s = Math.sin(r.h), c = Math.cos(r.h); Object.assign(puffs[next], { x: r.x - s * 1.5 + c * e, y: r.y + 0.25, z: r.z - c * 1.5 - s * e, vx: s * r.v * 0.25 + (Math.random() - 0.5) * 2, vz: c * r.v * 0.25 + (Math.random() - 0.5) * 2, life: 1, size: (r.drift ? 1.25 : 0.8) * (0.8 + Math.random() * 0.4) }); next = (next + 1) % MAX; }
      puffs.forEach((p, i) => { if (p.life <= 0) { o.setMatrixAt(i, none); return; } p.life -= dt * 1.3; p.x += p.vx * dt; p.z += p.vz * dt; p.y += dt * 1.1; const u = Math.max(0, p.life), k = p.size * (1.5 - u) * Math.min(1, u * 3); o.setMatrixAt(i, m.makeScale(k, k * 0.8, k).setPosition(p.x, p.y, p.z)); });
      o.instanceMatrix.needsUpdate = true; fit(o, 1);
    };
  }

  /* A dusty ride in E minor */
  Sound.addSong?.('canyon', section => ({ tempo: 134, parts: {
    A: section('Em Em G D Em Em C D', `e5 . e5 g5 . a5 b5 . | a5 g5 e5 . d5 e5 - . | g5 . g5 b5 . d6 b5 . | a5 - f#5 . d5 - . . |
      e5 . e5 g5 . a5 b5 . | d6 b5 a5 . g5 a5 - . | g5 . e5 c5 . e5 g5 . | f#5 - a5 - d5 - . .`),
    a: section('Em Em G D C D Em Em', `e5 . e5 g5 . a5 b5 . | a5 g5 e5 . d5 e5 - . | g5 . b5 d6 . b5 g5 . | a5 - f#5 . d5 - . . |
      c5 . e5 g5 . e5 c5 . | d5 . f#5 a5 . f#5 d5 . | e5 - - - b4 . d5 . | e5 - - - . . . .`),
    B: section('C G D Em C G D D', `e5 - g5 . c6 - b5 . | b5 - a5 g5 d5 - . . | f#5 - a5 . d6 - c6 . | b5 - g5 . e5 - . . |
      e5 - g5 . c6 - d6 . | b5 - d6 b5 g5 - . . | a5 b5 a5 f#5 d5 . f#5 . | a5 - - - . . . .`),
    C: section('Em D C D Em D C D', `b5 - - - e6 - - - | d6 - - - a5 - - - | g5 - - - c6 - - - | a5 - - - f#5 - - - |
      g5 - - - b5 - - - | a5 - - - d6 - - - | c6 - b5 - g5 - e5 - | f#5 - - - d5 - - -`),
    D: section('Am Em Am Em C G D D7', `a5 . c6 . a5 . e5 . | g5 . b5 . g5 . e5 . | a5 a5 c6 . e6 c6 a5 . | b5 - g5 . e5 - . . |
      c6 . g5 . e5 . g5 . | b5 . g5 . d5 . g5 . | f#5 g5 a5 b5 c6 . a5 . | f#5 - d5 - . . . .`) },
    form: [['A', 'pluck', 'chop', 1], ['a', 'pluck', 'chop', 2], ['B', 'reed', 'roll', 2], ['a', 'flute', 'chop', 2], ['C', 'bell', 'pad', 0], ['D', 'pluck', 'chop', 2], ['A', 'reed', 'roll', 2], ['B', 'flute', 'chop', 2], ['C', 'flute', 'pad', 1, 2], ['a', 'pluck', 'roll', 2, 2], ['D', 'reed', 'chop', 2, 2]], starts: [0, 5, 2, 6] }));

  World.sets.canyon = renderer => {
    let seed = 41; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
    const group = new T.Group(), { sun, follow } = makeSun(group, SUN.clone().setY(0.62).normalize(), '#ffd9a0', 2.7, '#ffe6d0', '#b8714e', 1.3), land = makeLand();
    addSky(group); addLand(group, land);
    const time = addRoad(group, renderer, rnd), place = addScenery(group, land, renderer, rnd), move = addMovers(group, place), dust = addDust(group);
    const update = (t, focus, race, lag = 0) => {
      time.value = t; move(t, race, lag, focus); dust(t, race, focus); if (!focus) return; follow(focus);
      for (const [m, reach] of place.minor) { const { center: c, radius } = m.geometry.boundingSphere; m.visible = Math.hypot(c.x - focus.x, c.z - focus.z) < radius + reach; }
    };
    update(0, pts[0]);
    return { group, sun, sky: HAZE, fog: [240, 1250], update };
  };
}
