/* The city of Marigold in Redwood Ramble: square blocks crossed from corner to corner (the plan is in redwood-track.js), with a park, an elevated
   railway, taxis, and barriers where a side street is closed. redwood.js calls World.tools.redwoodCity(kit) while it builds the course.

   Everything here is placed by s and d, metres along the lap and left of the centre line, which is straight all the way through.
   Houses are plain prisms with a picture of windows on them, all in one mesh: a street of towers costs less to draw than one of the old cottages. */
World.tools.redwoodCity = ({ Track, renderer, group, near, small, bright, plain, sectorOf, panels, trees, plants, rnd, pick, claim, person }) => {
  const T = THREE, { Batch, canvas, texture, fitText, decal } = World.tools, { NODES, MIDS, STEP, TIP, EDGE, PARK, CARS } = Track.city, R2 = Math.SQRT2, TAU = Math.PI * 2, FONT = '"Arial Black", "Arial Rounded MT Bold", "Trebuchet MS", Arial, sans-serif';
  const O = Track.at(NODES[2]), SIN = Math.sin(O.h), COS = Math.cos(O.h), Y = O.y, PORTAL = 93;            // PORTAL: how far from the centre line the side streets go into a building
  const at = (s, d) => ({ x: O.x + SIN * (s - NODES[2]) + COS * d, z: O.z + COS * (s - NODES[2]) - SIN * d }), sector = (list, s) => list[sectorOf(list === plain ? NODES[2] : s)];      // pavements and kerbs are few and flat: all in one piece
  const stamp = (list, src, s, d, turn = 0, lift = 0, size = 1) => { const p = at(s, d); sector(list, s).stamp(src, p.x, Y + lift, p.z, O.h + turn, size); };
  /* Local axes of the grid: a and b run along the streets, away from the middle of a block at s, d */
  const grid = (s, d) => (a, b) => [s + (a + b) / R2, d + (a - b) / R2];

  /* ---------- pictures: windows, shops, signs ---------- */
  const cells = {}, SIZE = 2048;
  const atlas = texture(canvas(SIZE, SIZE, g => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const cell = (name, x, y, w, h, draw) => { cells[name] = [x, y, w, h]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(w, h); g.restore(); };
    const pane = (x, y, w, h, cool = ['#58809a', '#6a94ab', '#4d7189'], lit = 0.24) => { const on = rnd() < lit, f = g.createLinearGradient(0, y, 0, y + h); f.addColorStop(0, on ? '#fff0b8' : '#a9d2e2'); f.addColorStop(1, on ? '#f0b45c' : pick(cool)); g.fillStyle = f; g.fillRect(x, y, w, h); };
    // eight kinds of front: four windows across, four floors
    const FRONTS = [
      ['#b4553f', (x, y) => { g.fillStyle = '#f3dfc0'; g.fillRect(x + 28, y + 20, 72, 86); g.fillRect(x + 22, y + 102, 84, 9); pane(x + 35, y + 28, 58, 74); g.fillStyle = '#f3dfc0'; g.fillRect(x + 61, y + 28, 6, 74); g.fillRect(x + 35, y + 60, 58, 5); }, 'brick'],
      ['#e7cfa2', (x, y) => { g.fillStyle = '#c9a878'; g.beginPath(); g.arc(x + 64, y + 48, 34, Math.PI, 0); g.fill(); g.fillRect(x + 30, y + 48, 68, 58); pane(x + 37, y + 48, 54, 52); g.beginPath(); g.fillStyle = '#a9d2e2'; g.arc(x + 64, y + 49, 27, Math.PI, 0); g.fill(); g.fillStyle = '#fff4dc'; g.fillRect(x + 24, y + 104, 80, 10); g.fillRect(x + 61, y + 24, 5, 76); }],
      ['#3f8f96', (x, y) => { pane(x + 4, y + 6, 58, 92, ['#3f8fa4', '#57a9b8', '#348094'], 0.12); pane(x + 66, y + 6, 58, 92, ['#3f8fa4', '#57a9b8', '#348094'], 0.12); g.fillStyle = '#2f7480'; g.fillRect(x, y + 102, 128, 22); g.fillStyle = '#d6f0f0'; g.fillRect(x, y + 98, 128, 4); }],
      ['#f0e2c8', (x, y) => { g.fillStyle = '#d2bd9a'; g.fillRect(x + 10, y + 22, 108, 80); pane(x + 16, y + 30, 96, 72); g.fillStyle = '#f0e2c8'; g.fillRect(x + 46, y + 30, 5, 72); g.fillRect(x + 78, y + 30, 5, 72); g.fillStyle = '#cdb38a'; g.fillRect(x, y + 118, 128, 8); }],
      ['#8c4a3a', (x, y) => { g.fillStyle = '#5a332c'; g.fillRect(x + 12, y + 14, 104, 96); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) pane(x + 17 + i * 25, y + 19 + j * 23, 21, 19, undefined, 0.16); g.fillStyle = '#e2c08e'; g.fillRect(x + 6, y + 110, 116, 8); }, 'brick'],
      ['#d9835a', (x, y) => { g.fillStyle = '#f6d9a8'; g.fillRect(x, y, 20, 128); g.fillRect(x + 108, y, 20, 128); pane(x + 34, y + 14, 60, 76); g.fillStyle = '#2f7f7a'; g.fillRect(x + 28, y + 92, 72, 26); g.fillStyle = '#ffd98a'; g.beginPath(); g.moveTo(x + 40, y + 114); g.lineTo(x + 64, y + 96); g.lineTo(x + 88, y + 114); g.fill(); g.fillStyle = '#f6d9a8'; g.fillRect(x + 61, y + 14, 6, 76); }],
      ['#f2b77a', (x, y) => { pane(x + 42, y + 20, 44, 74); g.fillStyle = '#fff4dc'; g.fillRect(x + 61, y + 20, 5, 74); g.fillRect(x + 36, y + 94, 56, 6); g.fillStyle = '#2f7f6a'; g.fillRect(x + 20, y + 18, 20, 78); g.fillRect(x + 88, y + 18, 20, 78); g.fillStyle = '#5fa044'; g.fillRect(x + 36, y + 100, 56, 10); g.fillStyle = '#ff6f7a'; for (let i = 0; i < 6; i++) g.fillRect(x + 38 + i * 9, y + 97 + (i % 2) * 4, 6, 6); }],
      ['#33465f', (x, y) => { pane(x + 3, y + 4, 122, 86, ['#3a5f86', '#4a7299', '#2f5275'], 0.14); g.fillStyle = '#33465f'; g.fillRect(x + 40, y, 4, 128); g.fillRect(x + 84, y, 4, 128); g.fillStyle = '#7d93ad'; g.fillRect(x, y + 90, 128, 5); }],
    ];
    FRONTS.forEach(([wall, draw, brick], k) => cell('front' + k, (k % 4) * 512, (k >> 2) * 512, 512, 512, (w, h) => {
      g.fillStyle = wall; g.fillRect(0, 0, w, h); if (brick) for (let j = 0; j < 64; j++) for (let i = 0; i < 18; i++) { g.fillStyle = pick(['rgba(255,220,190,.10)', 'rgba(60,15,10,.12)', 'rgba(0,0,0,0)']); g.fillRect((i - (j % 2) / 2) * 30 + 1, j * 8 + 1, 27, 6); }
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) draw(i * 128, j * 128);
    }));
    // shops at street level, eleven metres by five
    const SHOPS = [['GRAPE EXPECTATIONS', '#7a3b6b'], ['THE BIG CHEESE', '#d9912b'], ['BREAD ZEPPELIN', '#b8566b'], ['PLAZA BOOKS', '#35597f'], ['SLOW ROASTERS', '#5a3d2c'], ['TURNIP THE BEET', '#3f8a5c'], ['THE MOOVIES', '#a8344f'], ['HONEY DO', '#e0962a']];
    SHOPS.forEach(([name, c], k) => cell('shop' + k, (k % 4) * 512, 1024 + (k >> 2) * 220, 512, 220, (w, h) => {
      g.fillStyle = '#f3e2c4'; g.fillRect(0, 0, w, h); const f = g.createLinearGradient(0, 60, 0, h); f.addColorStop(0, '#ffe9b0'); f.addColorStop(1, '#d9965a'); g.fillStyle = f; g.fillRect(20, 62, w - 40, h - 74);
      for (let i = 0; i < 54; i++) { g.fillStyle = pick(['#c2563f', '#3f8f86', '#ffcf5a', '#7a5a8a', '#fff6e0', '#6a9a48']); g.fillRect(28 + (i % 18) * 26, 116 + Math.floor(i / 18) * 32 - rnd(0, 8), 18, 22); }
      g.fillStyle = c; g.fillRect(8, 4, w - 16, 54); g.fillStyle = '#fff6e0'; fitText(g, name, w / 2, 33, 42, w - 60); g.fillStyle = c; for (const x of [12, 164, 224, 340, 488]) g.fillRect(x, 58, 12, h); g.fillRect(176, 62, 50, 14); g.fillStyle = 'rgba(40,25,20,.35)'; g.fillRect(177, 76, 47, h); g.fillStyle = '#4a3a34'; g.fillRect(0, h - 10, w, 10);
    }));
    cell('marquee', 0, 1470, 1024, 200, (w, h) => { g.fillStyle = '#8a1f3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff6da'; g.fillRect(40, 34, w - 80, h - 68); g.fillStyle = '#ffd23a'; for (let i = 0; i < 40; i++) for (const y of [17, h - 17]) { g.beginPath(); g.arc(14 + i * 25.6, y, 7, 0, 7); g.fill(); } g.fillStyle = '#1f1f2a'; fitText(g, 'TONIGHT: LORD OF THE WINGS', w / 2, 76, 52, w - 130); fitText(g, 'SEASON 9 · THE GOOSE RETURNS', w / 2, 128, 42, w - 130); });
    const blade = (name, x, text, c, ink = '#fff6da') => cell(name, x, 1470, 128, 512, (w, h) => { g.fillStyle = ink; g.fillRect(0, 0, w, h); g.fillStyle = c; g.fillRect(8, 8, w - 16, h - 16); g.fillStyle = ink; [...text].forEach((q, i) => { const step = (h - 40) / text.length; g.font = `900 ${Math.min(74, step * 0.92)}px ${FONT}`; g.fillText(q, w / 2, 20 + step * (i + 0.5) + 4); }); });
    blade('rialto', 1024, 'RIALTO', '#c22f4a', '#ffe08a'); blade('hotel', 1152, 'HOTEL', '#1f5f7a'); blade('jazz', 1280, 'JAZZ', '#5a3a8a', '#ffd23a'); blade('pizza', 1408, 'PIZZA', '#d9482f'); blade('diner', 1536, 'DINER', '#2f8a7a'); blade('bank', 1664, 'BANK', '#8a6a2a');
    cell('chevron', 0, 1680, 512, 128, (w, h) => { g.fillStyle = '#fffaf0'; g.fillRect(0, 0, w, h); g.fillStyle = '#e02f2a'; for (let i = -1; i < 5; i++) { g.beginPath(); for (const [x, y] of [[0, 0], [54, 0], [104, 64], [54, 128], [0, 128], [50, 64]]) g.lineTo(i * 102.4 + x + 12, y); g.fill(); } });
    cell('awning', 0, 1820, 256, 64, (w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#9a9a9a'; g.fillRect(i * 32, 0, 32, h); } });
    cell('blank', 300, 1820, 64, 64, (w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); });
    cell('tunnel', 400, 1820, 64, 64, (w, h) => { g.fillStyle = '#17141c'; g.fillRect(0, 0, w, h); });
    cell('stop', 520, 1690, 128, 128, (w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#d92a2a'; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.fillRect(26, 53, 76, 22); });
    cell('works', 660, 1690, 360, 128, (w, h) => { g.fillStyle = '#17724a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#ffffff'; fitText(g, 'MARIGOLD PARK', w / 2, 44, 40, w - 40); g.fillStyle = '#ffe08a'; fitText(g, 'please drift on the grass', w / 2, 92, 28, w - 40); });
  }), renderer);

  /* Walls with a picture on them. Corners of a plan are [s, d] */
  class Walls {
    constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; }
    /* Four corners in the order the picture has them: bottom left, bottom right, top right, top left; part of the picture as fractions of its cell */
    quad(p, name, tint = '#ffffff', [u0, v0, u1, v1] = [0, 0, 1, 1]) {
      const [cx, cy, cw, ch] = cells[name], c = new T.Color(tint), b = this.pos.length / 3, e = [0, 1, 2].map(i => p[1][i] - p[0][i]), f = [0, 1, 2].map(i => p[3][i] - p[0][i]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n) || 1, pad = 1.5;
      p.forEach((q, i) => { this.pos.push(...q); this.nor.push(n[0] / l, n[1] / l, n[2] / l); this.col.push(c.r, c.g, c.b); const u = i === 1 || i === 2 ? u1 : u0, v = i > 1 ? v1 : v0; this.uv.push((cx + pad + u * (cw - 2 * pad)) / SIZE, 1 - (cy + pad + (1 - v) * (ch - 2 * pad)) / SIZE); });
      this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    /* Upright, from corner a to corner b as seen from outside */
    face(a, b, y0, y1, name, tint, part) { const p = at(...a), q = at(...b); this.quad([[p.x, Y + y0, p.z], [q.x, Y + y0, q.z], [q.x, Y + y1, q.z], [p.x, Y + y1, p.z]], name, tint, part); }
    flat(ring, y, tint, name = 'blank') { const c = new T.Color(tint), b = this.pos.length / 3, [cx, cy, cw, ch] = cells[name]; for (const q of ring) { const p = at(...q); this.pos.push(p.x, Y + y, p.z); this.nor.push(0, 1, 0); this.col.push(c.r, c.g, c.b); this.uv.push((cx + cw / 2) / SIZE, 1 - (cy + ch / 2) / SIZE); } for (let i = 1; i + 1 < ring.length; i++) this.idx.push(b, b + i, b + i + 1); }
    /* Windows over a whole wall: floors of 3.6 m, bays of about 3.4 m, never cut through */
    windows(a, b, y0, y1, kind, tint) {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]), bays = Math.max(1, Math.round(long / 3.4)), floors = Math.max(1, Math.round((y1 - y0) / 3.6)), mix = f => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      for (let i = 0; i < bays; i += 4) for (let j = 0; j < floors; j += 4) { const m = Math.min(4, bays - i), n = Math.min(4, floors - j); this.face(mix(i / bays), mix((i + m) / bays), y0 + (y1 - y0) * j / floors, y0 + (y1 - y0) * (j + n) / floors, 'front' + kind, tint, [0, 0, m / 4, n / 4]); }
    }
    mesh(material) { const g = new T.BufferGeometry(); for (const [name, data, n] of [['position', this.pos, 3], ['normal', this.nor, 3], ['uv', this.uv, 2], ['color', this.col, 3]]) g.setAttribute(name, new T.Float32BufferAttribute(data, n)); g.setIndex(this.idx); return new T.Mesh(g, material); }
  }
  /* The corners of a plan in the order that its walls are seen from outside */
  const area = ring => ring.reduce((t, [s, d], i) => { const [q, e] = ring[(i + 1) % ring.length]; return t + s * e - q * d; }, 0), around = ring => (area(ring) > 0 ? ring : [...ring].reverse());
  const grown = (ring, by) => ring.map((p, i) => { const a = ring[(i + ring.length - 1) % ring.length], b = ring[(i + 1) % ring.length], n = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; }, u = n(a, p), v = n(p, b), k = by / (1 + u[0] * v[0] + u[1] * v[1]); return [p[0] + (u[0] + v[0]) * k, p[1] + (u[1] + v[1]) * k]; });

  const walls = new Walls(), roofs = ['#8a7f86', '#9a8a80', '#7d8a8c', '#a5785f'], TINTS = ['#ffffff', '#fff2e2', '#ffe9dc', '#f0f6ff', '#ffe2c8', '#eaffef'];
  const ledge = (ring, y, out, tall, tint) => { const a = grown(ring, 0.02), b = grown(ring, out); ring.forEach((_, i) => { const j = (i + 1) % ring.length, lift = (q, h) => { const p = at(...q); return [p.x, Y + h, p.z]; }; walls.quad([lift(a[i], y), lift(a[j], y), lift(b[j], y + 0.5), lift(b[i], y + 0.5)], 'blank', tint); walls.face(b[i], b[j], y + 0.5, y + tall, 'blank', tint); }); walls.flat(b, y + tall, tint); };
  /* A house: shops below, windows above, a ledge, and higher parts that stand back. low: for each wall how high its neighbour hides it; shop: walls with shops */
  let shopNo = 0;
  function house(ring, tall, { kind = Math.floor(rnd(0, 8)), low = [], shop = [], trim = pick(['#fff4dc', '#f0dcb4', '#d9c9b8', '#e8b48a']), tint = pick(TINTS), step = rnd() < 0.4 && tall > 26, blade = null } = {}) {
    const n = ring.length, body = step ? tall * rnd(0.6, 0.75) : tall;
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % n], hidden = low[i] || 0, long = Math.hypot(b[0] - a[0], b[1] - a[1]); if (hidden >= body) return;
      if (shop[i]) {
        const many = Math.max(1, Math.round(long / 11)), mix = f => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], nx = (b[1] - a[1]) / long, nd = -(b[0] - a[0]) / long;
        for (let k = 0; k < many; k++) {
          const p = mix(k / many), q = mix((k + 1) / many); walls.face(p, q, 0, 5, 'shop' + (shopNo += Math.floor(rnd(1, 8))) % 8, '#ffffff', long / many < 7 ? [0, 0, 0.45, 1] : undefined);
          const c = pick(['#ff7a5a', '#ffd04a', '#5fd0b0', '#6fb4ff', '#ff9ac0']), u = mix((k + 0.06) / many), v = mix((k + 0.94) / many), out = q => [q[0] + nx * 1.7, q[1] + nd * 1.7], lift = (q, h) => { const w = at(...q); return [w.x, Y + h, w.z]; };
          if (rnd() < 0.7) walls.quad([lift(out(u), 2.9), lift(out(v), 2.9), lift(v, 3.75), lift(u, 3.75)], 'awning', c, [0, 0, 1, 1]);
        }
        walls.windows(a, b, Math.max(5, hidden), body, kind, tint);
      } else walls.windows(a, b, hidden, body, kind, tint);
    });
    ledge(ring, body - 0.3, 0.7, 1.5, trim); if (shop.some(Boolean)) ring.forEach((a, i) => { if (!shop[i]) return; const b = ring[(i + 1) % n], out = grown(ring, 0.3); walls.face(out[i], out[(i + 1) % n], 4.7, 5.3, 'blank', trim); });
    const mid = ring.reduce((t, p) => [t[0] + p[0] / n, t[1] + p[1] / n], [0, 0]), shrink = f => ring.map(p => [mid[0] + (p[0] - mid[0]) * f, mid[1] + (p[1] - mid[1]) * f]);
    if (step) { const top = shrink(0.68); top.forEach((a, i) => walls.windows(a, top[(i + 1) % n], body + 1, tall, kind, tint)); ledge(top, tall - 0.3, 0.6, 1.3, trim); }
    walls.flat(shrink(step ? 0.66 : 0.96), (step ? tall + 1.01 : body + 1.21), pick(roofs));
    return mid;
  }
  const tank = new Batch(); for (const x of [-1, 1]) for (const z of [-1, 1]) tank.cyl('#6a5044', [x * 1.2, 1.5, z * 1.2], 0.14, 3.2, { sides: 4, open: true }); tank.cyl('#a8704a', [0, 4.6, 0], 1.9, 3.4, { sides: 10 }).cyl('#6d5a5a', [0, 7, 0], 2.15, 1.5, { top: 0.06, sides: 10 });
  const cooler = new Batch().box('#c9c4bb', [0, 0.9, 0], [3.2, 1.8, 2.4]).box('#8a8a90', [0, 1.9, 0], [2.4, 0.25, 1.8]).cyl('#b5b0a8', [3, 0.8, 1], 0.5, 1.7, { sides: 7 });

  /* ---------- blocks: a low wall round the pavement exactly where karts are stopped, houses inside ---------- */
  const KERB = [[0, -0.1], [0, 0.6], [0.55, 0.6], [0.55, 0.15]], color = c => new T.Color(c), BRICK = [color('#c26a50'), color('#fff4dc')], CAP = [color('#fff4dc'), color('#e9d3b0')], WALK = [color('#e6d6bd'), color('#dbc8aa')], WARN = [color('#ffc62e'), color('#2b2a33')];
  /* Along the outside of a plan from corner to corner; nose: striped yellow and black from here on for so many metres */
  function kerb(a, b, nose = () => false) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(long / 2.6)), us = (b[0] - a[0]) / long, ud = (b[1] - a[1]) / long, ins = -ud, ind = us;         // inwards is to the left of the way round
    for (let i = 0; i < n; i++) {
      const p = [a[0] + us * long * i / n, a[1] + ud * long * i / n], q = [a[0] + us * long * (i + 1) / n, a[1] + ud * long * (i + 1) / n], o = sector(plain, p[0]), warn = nose((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      for (let k = 0; k + 1 < KERB.length; k++) {
        const [d0, y0] = KERB[k], [d1, y1] = KERB[k + 1], l = Math.hypot(d1 - d0, y1 - y0), nd = -(y1 - y0) / l, ny = (d1 - d0) / l, base = o.size, c = (warn ? WARN : k === 1 ? CAP : BRICK)[k === 1 && !warn ? 0 : i % 2];
        for (const e of [p, q]) for (const [w, y] of [[d0, y0], [d1, y1]]) { const v = at(e[0] + ins * w, e[1] + ind * w), nx = SIN * ins * nd + COS * ind * nd, nz = COS * ins * nd - SIN * ind * nd; o.vertex(v.x, Y + y, v.z, nx, ny, nz, c); }
        o.idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      }
    }
  }
  const paving = (ring, lift = 0.14, c = WALK[0]) => { const o = sector(plain, ring[0][0]), b = o.size; for (const q of ring) { const p = at(...q); o.vertex(p.x, Y + lift, p.z, 0, 1, 0, c); } for (let i = 1; i + 1 < ring.length; i++) o.idx.push(b, b + i, b + i + 1); };
  /* Houses round a block of the grid. lots: which of its nine places are built on; a from the back left to the front right, as grid() has it */
  const ROOM = 26.6, LOT = ROOM * 2 / 3;
  function fill(s, d, heights, { skip = () => false, shops = true, kinds = null } = {}) {
    const g = grid(s, d), tall = (i, j) => (i < 0 || j < 0 || i > 2 || j > 2 || i === 1 && j === 1 || skip(i, j) ? 0 : heights[i * 3 + j]);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const h = tall(i, j); if (!h) continue; const a0 = -ROOM + i * LOT, a1 = a0 + LOT, b0 = -ROOM + j * LOT, b1 = b0 + LOT, cut = 3.4;
      // walls in the order round: towards -b, +a, +b, -a; a corner of the block is cut off
      const list = [], put = (a, b, corner, before) => { if (!corner) list.push([a, b]); else list.push(...before); };
      put(a0, b0, i === 0 && j === 0, [[a0, b0 + cut], [a0 + cut, b0]]); put(a1, b0, i === 2 && j === 0, [[a1 - cut, b0], [a1, b0 + cut]]); put(a1, b1, i === 2 && j === 2, [[a1, b1 - cut], [a1 - cut, b1]]); put(a0, b1, i === 0 && j === 2, [[a0 + cut, b1], [a0, b1 - cut]]);
      let ring = list.map(q => g(...q)); const same = area(ring) > 0; if (!same) ring.reverse(); const pts = same ? list : [...list].reverse();
      const low = [], shop = []; pts.forEach((p, k) => { const q = pts[(k + 1) % pts.length], ma = (p[0] + q[0]) / 2, mb = (p[1] + q[1]) / 2, straight = Math.abs(p[0] - q[0]) < 0.01 || Math.abs(p[1] - q[1]) < 0.01, ni = straight && Math.abs(p[0] - q[0]) < 0.01 ? (ma > (a0 + a1) / 2 ? 1 : -1) : 0, nj = straight && !ni ? (mb > (b0 + b1) / 2 ? 1 : -1) : 0; const out = i + ni < 0 || i + ni > 2 || j + nj < 0 || j + nj > 2 || !straight; low[k] = out ? 0 : i + ni === 1 && j + nj === 1 ? 14 : tall(i + ni, j + nj); shop[k] = shops && out; });
      const mid = house(ring, h, { low, shop, ...(kinds ? { kind: pick(kinds) } : null) }); if (h < 34 && rnd() < 0.7) stamp(near, rnd() < 0.55 ? tank : cooler, mid[0], mid[1], rnd(0, TAU), h + 1.2);
    }
  }
  const high = (lo, hi) => Array.from({ length: 9 }, () => rnd(lo, hi)), ringOf = b => around([...b.up, ...[...b.down].reverse().slice(1, -1)]);
  // pavements and low walls: the blocks on the centre line and what juts out from the city's edge
  const corner = (s, d) => MIDS.some(m => Math.abs(d) < 5 && Math.abs(Math.abs(s - m) - TIP) < 5);
  for (const b of Track.blocks) if (b.kind === 'block') { const ring = ringOf(b); paving(ring); ring.forEach((p, i) => kerb(p, ring[(i + 1) % ring.length], corner)); }
  for (const k of [0, 1, 2, 3, 4]) for (const e of [1, -1]) {
    const s = NODES[k], d = e * STEP, g = grid(s, d), H = 30; paving(around([g(-H, -H), g(H, -H), g(H, H), g(-H, H)].map((p, i) => p)));
    const cut = 4, inner = [s, e * (STEP - TIP)], c0 = [s - cut, inner[1] + e * cut], c1 = [s + cut, inner[1] + e * cut], back = [s - TIP, d], fore = [s + TIP, d], edges = k > 0 && k < 4 ? [[back, c0], [c0, c1], [c1, fore]] : k ? [[back, inner]] : [[inner, fore]];
    for (const [a, b] of edges) kerb(...(e > 0 ? [a, b] : [b, a]));
  }
  for (const s of MIDS) for (const e of [1, -1]) { const g = grid(s, e * 2 * STEP); paving(around([g(-30, -30), g(30, -30), g(30, 30), g(-30, 30)])); }

  /* ---------- houses ---------- */
  // block 0: the Flatiron at the first crossing, the tallest thing in view from the start
  {
    const g = grid(MIDS[0], 0), r = -ROOM, w = 17.7, ring = around([[r + w, r], [r + 5, r], [r + 2, r + 0.9], [r + 0.9, r + 2], [r, r + 5], [r, r + w], [r + w * 0.6, r + w], [r + w, r + w * 0.6]].map(q => g(...q)));
    house(ring, 58, { kind: 1, tint: '#fff4e2', trim: '#fff4dc', step: false, shop: ring.map(() => true) }); fill(MIDS[0], 0, [0, 26, 30, 24, 0, 22, 34, 24, 38], { skip: (i, j) => !i && !j });
    ledge(ring, 40, 0.8, 1.2, '#f0dcb4'); ledge(ring, 12, 0.6, 1, '#f0dcb4'); stamp(near, new Batch().cyl('#fff4dc', [0, 4, 0], 0.16, 8, { sides: 5 }).box('#ff7a3a', [1.8, 6.8, 0], [3.4, 2, 0.1]), MIDS[0] - TIP + 9, 0, 0, 59);
  }
  fill(MIDS[2], 0, [26, 22, 34, 28, 0, 24, 30, 27, 20]); fill(MIDS[3], 0, [18, 24, 28, 24, 0, 30, 28, 32, 40]);
  // the edge of the city, and what can be seen of the blocks beyond it
  NODES.forEach((s, k) => { for (const e of [1, -1]) fill(s, e * STEP, high(k ? 20 : 14, k === 4 ? 30 : 40), { skip: (i, j) => k === 4 && e > 0 && i === 1 + e && j === 1 - e }); });
  MIDS.forEach(s => { for (const e of [1, -1]) fill(s, e * 2 * STEP, high(16, 34), { shops: true, skip: (i, j) => (e > 0 ? i - j > 0 : j - i > 0) }); });
  { const g = grid(NODES[4], STEP), ring = r => around([[-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => g(ROOM - LOT / 2 + a, -ROOM + LOT / 2 + b)));     // the tallest tower, at the last crossing
    for (const [r, y0, y1, kind] of [[8.8, 0, 40, 7], [7.2, 41, 66, 7], [5, 67, 82, 2]]) { const q = ring(r); q.forEach((a, i) => walls.windows(a, q[(i + 1) % 4], y0, y1, kind, '#f0f6ff')); ledge(q, y1 - 0.4, 0.6, 1.6, '#ffe6b0'); }
    stamp(near, new Batch().cyl('#ffcf5a', [0, 4, 0], 3.4, 9, { top: 0.06, sides: 4 }).cyl('#ffcf5a', [0, 13, 0], 0.18, 12, { sides: 5 }), ...g(ROOM - LOT / 2, -ROOM + LOT / 2), Math.PI / 4, 83); }
  // the streets in and out: shoulder to shoulder, lower towards the edge of town
  const row = (from, to, lo, hi) => { for (const e of [1, -1]) for (let s = from; s < to - 6;) { const w = Math.min(to - s, rnd(11, 17)), deep = 14, d0 = e * 18.6, d1 = e * (18.6 + deep), t = (s - from) / (to - from), ring = around([[s, d0], [s + w, d0], [s + w, d1], [s, d1]]), front = ring.map((p, i) => Math.abs(p[1]) < 19 && Math.abs(ring[(i + 1) % 4][1]) < 19); house(ring, lo + (hi - lo) * t + rnd(-3, 3), { shop: front, step: false }); const p = at(s + w / 2, e * 26); claim(p.x, p.z, 9); s += w; } };
  row(-26, 76, 12, 24); row(568, 594, 22, 13);
  for (const s of [...NODES, ...MIDS]) for (const e of [1, -1]) for (const d of [56, 90, 118]) { const p = at(s, e * d); claim(p.x, p.z, 30); }

  /* ---------- where the side streets end: under a house ---------- */
  const arms = MIDS.flatMap((m, k) => [1, -1].flatMap(e => [1, -1].map(way => ({ m, k, e, way })))), rail = { from: -1 };
  const LINE = 2;                                                  // the crossing that the railway goes over
  for (const { m, k, e, way } of arms) {
    const far = PORTAL - STEP, c = [m + way * far, e * PORTAL], u = [way / R2, e / R2], v = [u[1] * -1, u[0]], spot = (t, w) => [c[0] + u[0] * t + v[0] * w, c[1] + u[1] * t + v[1] * w], trains = way === (e > 0 ? 1 : -1) && (e > 0 ? k === LINE : k === LINE - 1);
    const a = spot(0, 14), b = spot(0, -14), flip = area([a, b, spot(20, -14)]) > 0, order = (p, q) => (flip ? [p, q] : [q, p]), kind = Math.floor(rnd(0, 8)), tint = pick(TINTS), top = rnd(18, 26), arch = trains ? 8.4 : 7;
    walls.windows(...order(a, b), trains ? 15.4 : 7, top, kind, tint); walls.face(...order(spot(0.01, 9.5), spot(0.01, -9.5)), 0, 7, 'tunnel'); for (const w of [11.75, -11.75]) walls.face(...order(spot(0, w + 2.25), spot(0, w - 2.25)), 0, 7, 'blank', '#d9c3a0');
    if (trains) { walls.face(...order(a, b), 7, 9, 'blank', '#d9c3a0'); walls.face(...order(spot(0, 5), spot(0, -5)), 9, 15.4, 'tunnel'); for (const w of [9.5, -9.5]) walls.face(...order(spot(0, w + 4.5), spot(0, w - 4.5)), 9, 15.4, 'blank', '#d9c3a0'); }
    walls.face(...order(spot(-0.3, 10), spot(-0.3, -10)), 6.6, 7.6, 'blank', '#fff4dc'); const shell = around([a, b, spot(16, -14), spot(16, 14)]); walls.flat(shell, top, pick(roofs));
    shell.forEach((p, i) => { const q = shell[(i + 1) % 4]; if (Math.max(p[1] * e, q[1] * e) > e * c[1] + 8) walls.windows(p, q, 0, top, kind, tint); });
  }
  const facades = walls.mesh(new T.MeshLambertMaterial({ map: atlas, vertexColors: true, emissive: '#ffffff', emissiveMap: atlas, emissiveIntensity: 0.13, side: T.DoubleSide })); facades.castShadow = true; facades.receiveShadow = true;

  /* ---------- on the road: ground beyond the barriers, crossings, arrows ---------- */
  const asphalt = o => { for (const e of [1, -1]) { const b = o.pos.length / 3; for (const [s, d] of [[NODES[0] - 45, EDGE - 45], [NODES[4] + 45, EDGE - 45], [NODES[4] + 45, 125], [NODES[0] - 45, 125]]) { const p = at(s, e * d); o.pos.push(p.x, Y - 0.05, p.z); o.nor.push(0, 1, 0); o.uv.push(d / 24, s / 24); } o.idx.push(...(e > 0 ? [b, b + 1, b + 2, b, b + 2, b + 3] : [b, b + 2, b + 1, b, b + 3, b + 2])); } };
  const paint = new Batch(), WHITE = color('#fff8e8'), GOLD = color('#ffc640');
  const patch = (list, c = WHITE) => { const b = paint.size, ring = around(list); for (const q of ring) { const p = at(...q); paint.vertex(p.x, Y + 0.035, p.z, 0, 1, 0, c); } for (let i = 1; i + 1 < ring.length; i++) paint.idx.push(b, b + i, b + i + 1); };
  /* In a street through s, d in direction (us, ud): t metres on, w to the left */
  const street = (s, d, us, ud) => (t, w) => [s + us * t - ud * w, d + ud * t + us * w], bar = (f, t0, t1, w, wide, c) => patch([f(t0, w - wide / 2), f(t1, w - wide / 2), f(t1, w + wide / 2), f(t0, w + wide / 2)], c);
  const zebra = (f, t) => { for (let k = -4; k <= 4; k++) bar(f, t - 1.6, t + 1.6, k * 2.05, 1.1); }, head = (f, t, w, size) => patch([f(t, w - size), f(t + size * 1.5, w), f(t, w + size)]);
  /* A big arrow, two metres wide: straight on, or round a corner to the left (+1) or the right (-1) */
  const arrow = (f, t, w, turn, long = 9) => { if (!turn) { bar(f, t, t + long - 3.2, w, 0.9); head(f, t + long - 3.4, w, 1.9); return; } bar(f, t, t + long - 2, w, 0.9); patch([f(t + long - 2.9, w), f(t + long - 2, w), f(t + long - 2, w + turn * 3), f(t + long - 2.9, w + turn * 3)]); patch([f(t + long - 4.4, w + turn * 2.8), f(t + long - 0.5, w + turn * 2.8), f(t + long - 2.45, w + turn * 5.6)]); };
  NODES.forEach((s, k) => { for (const e of [1, -1]) for (const way of [1, -1]) {
    if (k === 0 && way < 0 || k === 4 && way > 0) continue; const f = street(s, 0, way / R2, e / R2); zebra(f, 13.5); if (way < 0) bar(f, 16.2, 17, 0, 18.6);
    for (let t = 20; t < 60; t += 7) bar(f, t, t + 3.4, 0, 0.3);
    if (way < 0) { const q = street(s, 0, 1 / R2, -e / R2); for (const w of [-4.8, 4.8]) if (k < 4 && w * e > 0) arrow(q, -31, w, e); else arrow(q, -31, w, k < 4 ? 0 : e); }      // over the crossing, or round to the same side again; at the last one everybody turns
  } });
  for (const s of MIDS) for (const e of [1, -1]) { const q = street(s, e * STEP, 1 / R2, e / R2), o = street(s, e * STEP, 1 / R2, -e / R2); zebra(q, -13.5); zebra(o, 13.5); for (const w of [-4.8, 4.8]) arrow(q, -31, w, -e); }
  { const f = street(NODES[0], 0, 1, 0); for (const e of [1, -1]) arrow(f, -30, e * 5, e, 12); for (let s = 14; s < 60; s += 7) bar(street(0, 0, 1, 0), s, s + 3.4, 0, 0.3); zebra(f, -13); bar(f, -17, -16, 0, 24); const o = street(NODES[4], 0, 1, 0); zebra(o, 13); for (const d of [-0.3, 0.3]) bar(street(0, 0, 1, 0), 568, 604, d, 0.24, GOLD); arrow(o, 24, 5, 0); arrow(o, 24, -5, 0); }
  const lines = paint.mesh(new T.MeshLambertMaterial({ vertexColors: true, ...decal })); lines.receiveShadow = true;

  /* ---------- barriers across the side streets, with red arrows that point the way the race turns ---------- */
  const signs = new Walls(), crowd = [];
  const stop = (a, b, e) => {                                      // a to b forwards along the lap; e: the side of the road it's on
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), out = [-(b[1] - a[1]) / l * e, (b[0] - a[0]) / l * e], push = (p, w) => [p[0] + out[0] * w, p[1] + out[1] * w], part = [0, 0, l / 9, 1], many = Math.max(1, Math.round(l / 9));
    for (let i = 0; i < many; i++) { const mix = f => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], p = mix(i / many), q = mix((i + 1) / many); if (e > 0) signs.face(q, p, -0.1, 1.9, 'chevron', '#ffffff', [1, 0, 0, 1]); else signs.face(p, q, -0.1, 1.9, 'chevron'); signs.face(...(e > 0 ? [push(p, 0.5), push(q, 0.5)] : [push(q, 0.5), push(p, 0.5)]), -0.1, 1.9, 'blank', '#e8dcc8'); }
    signs.flat(around([a, b, push(b, 0.5), push(a, 0.5)]), 1.9, '#ffd23a');
  };
  const booms = [], cut = 7.43, posts = new Batch().box('#fffaf0', [0, 0.6, 0], [0.9, 1.9, 0.9]).box('#e23a2e', [0, 1.62, 0], [1, 0.25, 1]);
  for (const [k, m] of MIDS.entries()) for (const e of [1, -1]) {
    const back = STEP - TIP, p = [[m - back, e * STEP], [m - back + cut, e * EDGE], [m + back - cut, e * EDGE], [m + back, e * STEP]];
    // cars come in through the middle piece, and leave through the one across their street
    const into = CARS.some(c => c.node === k + 1 && c.to === -e), away = CARS.some(c => c.node === k && c.to === e), car = CARS.find(c => into ? c.node === k + 1 : c.node === k);
    for (let i = 0; i < 3; i++) if (into && i === 1 || away && i === 2) { booms.push({ a: p[i], b: p[i + 1], street: car, out: i === 2 }); for (const q of [p[i], p[i + 1]]) stamp(near, posts, q[0], q[1] + e * 0.45, 0); } else stop(p[i], p[i + 1], e);
    for (let i = 0; i < 9; i++) crowd.push([m + rnd(-9, 9), e * (EDGE + rnd(1.6, 4)), into || away]);
  }
  const boards = signs.mesh(new T.MeshLambertMaterial({ map: atlas, vertexColors: true, side: T.DoubleSide, emissive: '#ffffff', emissiveMap: atlas, emissiveIntensity: 0.2 })); boards.receiveShadow = true; boards.castShadow = true;
  for (const [s, d, cars] of crowd) if (!cars) { const p = at(s, d); person(p.x, Y, p.z, s, null); }
  const cab = c => { const b = new Batch().box(c, [0, 0.95, 0], [2.7, 0.9, 6]).box(c, [0, 1.7, -0.3], [2.4, 0.9, 3.2]).box('#6f9ab0', [0, 1.72, -0.3], [2.46, 0.6, 2.7]).box('#fffbe8', [0, 2.35, -0.3], [1.2, 0.35, 0.5]); for (const e of [-1, 1]) for (const z of [-1.9, 1.9]) b.cyl('#26242c', [e * 1.15, 0.5, z], 0.5, 0.5, { sides: 9, r: [0, 0, Math.PI / 2] }); return b; }, CABS = ['#ffc62e', '#4f9fb8', '#e8574a', '#fff0d8'].map(cab);
  for (const { m, k, e, way } of arms) if (!CARS.some(c => c.node === (way > 0 ? k : k + 1) && c.to === (way > 0 ? e : -e))) for (const [t, w] of [[24, 7.4], [33, -7.4], [42, 7.4]]) stamp(near, pick(CABS), m + way * t / R2 - e / R2 * w, e * STEP + e * t / R2 + way / R2 * w, Math.atan2(e, way));      // parked in the streets that are closed

  /* ---------- the park: grass one can drive on either side of a fountain, trees in the corners ---------- */
  {
    const m = MIDS[PARK], lawn = around([[m - TIP, 0], [m - 5.66, TIP - 5.66], [m + 5.66, TIP - 5.66], [m + TIP, 0], [m + 5.66, 5.66 - TIP], [m - 5.66, 5.66 - TIP]]), green = (ring, c, lift) => paving(around(ring), lift, color(c));
    green(lawn, '#fff4dc', 0.02); green(lawn.map(([s, d]) => [m + (s - m) * 0.965, d * 0.965]), '#7fc04b', 0.035);
    for (let i = -5; i < 5; i += 2) { const w = 3.6, x = i * 7.3, h = Math.max(0, TIP * 0.95 - Math.abs(x) - 1), g = Math.max(0, TIP * 0.95 - Math.abs(x + 7.3) - 1); green([[m + x, -h], [m + x + 7.3, -g], [m + x + 7.3, g], [m + x, h]], '#8bcb55', 0.045); }      // mown in stripes
    for (const e of [1, -1]) { const list = [[-TIP + 6, 0], [-20, e * 7.4], [-6, e * 9.5], [6, e * 9.5], [20, e * 7.4], [TIP - 6, 0]]; for (let i = 0; i + 1 < list.length; i++) { const [a, b] = [list[i], list[i + 1]]; green([[m + a[0], a[1] - 2.6], [m + b[0], b[1] - 2.6], [m + b[0], b[1] + 2.6], [m + a[0], a[1] + 2.6]], '#e2c691', 0.055); } }
    const b = new Batch(), l = new Batch();                         // the fountain: 5 m across, as wide as what stops a kart
    b.cyl('#d6bd92', [0, 0.4, 0], 4.9, 1.5, { sides: 20 }).cyl('#fff4dc', [0, 1.15, 0], 5.05, 0.25, { sides: 20 }).cyl('#e6d2ac', [0, 2.2, 0], 0.8, 3, { sides: 8 }).cyl('#e6d2ac', [0, 3.6, 0], 1.3, 0.7, { top: 2, sides: 14 }).cyl('#d6bd92', [0, 4.9, 0], 0.4, 2.2, { sides: 8 }).ball('#ffcf3a', [0, 6.3, 0], 0.6, 8, 6);
    l.cyl('#a8dcec', [0, 1.2, 0], 4.5, 0.2, { sides: 20 }).cyl('#c8ecf4', [0, 3.96, 0], 2.4, 0.1, { sides: 14 }); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; l.cyl('#d8f2f8', [Math.cos(a) * 2.6, 2.6, Math.sin(a) * 2.6], 0.14, 2.8, { sides: 4, open: true }); }
    stamp(near, b, m, 0); stamp(bright, l, m, 0);
    for (const q of Track.blocks) if (q.kind === 'grove') {
      const ring = ringOf(q), e = Math.sign(q.up[1][1] + q.down[1][1]); ring.forEach((p, i) => kerb(p, ring[(i + 1) % ring.length])); paving(ring, 0.3, color('#6fae42'));
      for (const [s, d, k] of [[-9, 21, 0], [9, 21, 1], [0, 28, 2], [0, 20, 3], [-3, 33, 1], [5, 32, 0]]) { const w = TIP - 5.66 - Math.abs(d); if (Math.abs(s) > w + 5) continue; stamp(near, [plants.round, trees.oak, plants.lolly, trees.cypress][k], m + s, e * d, rnd(0, TAU), 0.2, k === 1 ? 0.7 : 0.9); }
      const p = at(m, e * 16.5); for (const w of [-2.2, 2.2]) sector(near, m).cyl('#7a5a40', [p.x + SIN * w, Y + 1, p.z + COS * w], 0.12, 2, { sides: 5 });
    }
    for (const e of [1, -1]) for (const s of [-24, 24]) stamp(near, plants.flowers?.[2] || plants.bush, m + s, e * 14, 0, 0.05, 1.6);
  }

  /* ---------- the elevated railway: over one of the streets, on steel legs in the pavement ---------- */
  const DECK = 9.4, line = (t, w = 0) => [NODES[LINE] + (t - w) / R2, (t + w) / R2], REACH = PORTAL * R2, TRAIN = { cars: 4, long: 13.4, speed: 15, every: 26 };
  {
    const steel = '#4f7f78', dark = '#3c625e', beamTo = (t0, t1, w, y, tall, wide, c) => { const m = line((t0 + t1) / 2, w), o = new Batch().box(c, [0, 0, 0], [wide, tall, t1 - t0]); stamp(near, o, m[0], m[1], Math.PI / 4, y); };
    for (let t = -REACH; t < REACH - 1; t += REACH / 9) { for (const w of [-3.4, 3.4]) beamTo(t, t + REACH / 9, w, DECK - 0.7, 1.4, 0.4, steel); for (const w of [-0.9, 0.9]) beamTo(t, t + REACH / 9, w, DECK + 0.12, 0.2, 0.2, '#c9b8a8'); beamTo(t, t + REACH / 9, 0, DECK - 0.1, 0.2, 5.4, '#7a5a48'); for (const w of [-4.1, 4.1]) beamTo(t, t + REACH / 9, w, DECK + 0.9, 0.12, 0.12, dark); }
    for (const t of [-112, -98, -64, -48, -32, -16, 16, 32, 48, 64, 98, 112]) { const m = line(t), o = new Batch(); const open = t === -16 || t === -32; for (const e of open ? [-1] : [-1, 1]) o.box(steel, [e * 12, 4.1, 0], [0.7, 8.4, 0.7]).box(dark, [e * 12, 0.4, 0], [1.2, 1, 1.2]).box(steel, [e * 9.9, 7.4, 0], [4.6, 0.5, 0.5], [0, 0, e * -0.55]); o.box(steel, [open ? -4 : 0, 8.2, 0], [open ? 17 : 25, 0.8, 0.8]);          // no legs on the lawn, where karts drive
      stamp(near, o, m[0], m[1], Math.PI / 4); }
  }
  const coach = new Batch().box('#d8dde0', [0, 1.9, 0], [2.9, 2.9, 13]).box('#e8574a', [0, 1.05, 0], [2.96, 0.6, 13.04]).box('#33465f', [0, 2.4, 0], [2.98, 1, 11.6]).box('#b9c0c6', [0, 3.5, 0], [2.4, 0.4, 12]).box('#33465f', [0, 2.3, 0], [2, 1.2, 13.1]).box('#3a3a44', [0, 0.35, 0], [2.2, 0.5, 11]);
  const train = new T.InstancedMesh(coach.geometry(), Kit.toon, TRAIN.cars); train.frustumCulled = false; train.castShadow = true;
  /* Where the train is: metres from the middle of its line for the first coach, and which way it goes; null while there is none */
  const LONG = TRAIN.cars * TRAIN.long, trip = (REACH * 2 + LONG) / TRAIN.speed;
  const trainAt = time => { const u = Track.mod(time, TRAIN.every), way = Math.floor(time / TRAIN.every) % 2 ? -1 : 1; return u < trip ? { way, head: way * (u * TRAIN.speed - REACH) } : null; };

  /* ---------- lights over the crossings that cars go through ---------- */
  const signals = [];
  for (const { node } of CARS) for (const e of [1, -1]) {           // for those who come from the left and from the right
    const f = street(NODES[node], 0, 1 / R2, -e / R2), c = f(-12.5, 0), b = new Batch(), turn = -e * Math.PI / 4; for (const w of [-1]) b.cyl('#3f4a50', [w * 11.4, 4, 0], 0.2, 8.2, { sides: 6 }).box('#3f4a50', [w * 5.6, 7.9, 0], [11.8, 0.24, 0.24]); b.box('#23262c', [0, 6.6, 0], [1.7, 4.4, 0.7]).box('#ffd23a', [0, 6.6, 0.1], [2.1, 4.8, 0.4]);
    stamp(near, b, c[0], c[1], turn); for (const k of [0, 1, 2]) { const p = f(-12.95, 0); stamp(near, new Batch().ball(['#5a2420', '#5a4a20', '#1f4a2c'][k], [0, 0, 0], [0.56, 0.56, 0.16], 9, 6), p[0], p[1], turn, 7.95 - k * 1.35); }
    signals.push({ node, p: at(...f(-13.05, 0)), y: Y + 7.95 });
  }
  /* ---------- signs, lamps, planters, people ---------- */
  const blade = (s, d, turn, name, y, w, tall) => { const p = at(s, d), h = O.h + turn; for (const back of [0, Math.PI]) signs2.push([p, h + back, name, y, w, tall]); }, signs2 = [];
  blade(MIDS[3] - TIP + 6.7, 0, 0, 'rialto', 17, 4, 16);
  for (const [s, d, turn, name, y] of [[MIDS[0] - 12, 24.5, 0.6, 'pizza', 10], [MIDS[0] - 12, -24.5, -0.6, 'hotel', 11], [MIDS[2] - 13, 23, 0.6, 'jazz', 10], [MIDS[2] - 13, -23, -0.6, 'diner', 10], [NODES[1] + 13, 33, -0.6, 'bank', 11], [NODES[1] + 13, -33, 0.6, 'jazz', 11], [NODES[3] + 13, 33, -0.6, 'hotel', 12], [NODES[3] + 13, -33, 0.6, 'pizza', 11]]) blade(s, d, turn, name, y, 1.9, 7.6);
  const hang = new Walls(), sheet = (p, h, name, y, w, tall) => { const r = [-Math.cos(h) * w / 2, Math.sin(h) * w / 2]; hang.quad([[p.x - r[0], Y + y - tall / 2, p.z - r[1]], [p.x + r[0], Y + y - tall / 2, p.z + r[1]], [p.x + r[0], Y + y + tall / 2, p.z + r[1]], [p.x - r[0], Y + y + tall / 2, p.z - r[1]]], name); };
  for (const [p, h, ...q] of signs2) sheet({ x: p.x - Math.sin(h) * 0.16, z: p.z - Math.cos(h) * 0.16 }, h, ...q);
  { const s = MIDS[3] - TIP + 5.4, p = at(s, 0); stamp(near, new Batch().box('#8a1f3a', [0, 6.4, 1.2], [13, 3, 2.4]).box('#ffd23a', [0, 4.8, 1.2], [13.4, 0.3, 2.8]).box('#c22f4a', [0, 17, 1.35], [4.3, 16.4, 0.24]), s, 0); sheet({ x: p.x - SIN * 0.05, z: p.z - COS * 0.05 }, O.h, 'marquee', 6.4, 12.8, 2.8); }
  for (const e of [1, -1]) { const s = MIDS[PARK] - 17, d = e * 25, p = at(s, d), h = O.h + e * 0.4; stamp(near, new Batch().box('#5a4a3a', [0, 1.7, 0.1], [5.3, 2.1, 0.16]).box('#5a4a3a', [-2, 0.5, 0.2], [0.2, 1.4, 0.2]).box('#5a4a3a', [2, 0.5, 0.2], [0.2, 1.4, 0.2]), s, d, e * 0.4); sheet({ x: p.x - Math.sin(h) * 0.02, z: p.z - Math.cos(h) * 0.02 }, h, 'works', 1.7, 5, 1.8); }
  for (const [k, s] of NODES.entries()) if (k && k < 4) for (const e of [1, -1]) {      // no entry, beside the arms that the others come out of
    const f = street(s, 0, -1 / R2, e / R2), c = f(18, -e * 11.2), p = at(...c), h = O.h + e * Math.PI / 4 + Math.PI; stamp(near, new Batch().cyl('#8a8a90', [0, 1.6, 0], 0.09, 3.2, { sides: 5 }).box('#8a8a90', [0, 3.2, 0], [1.5, 1.5, 0.1]), c[0], c[1], h - O.h); sheet({ x: p.x - Math.sin(h) * 0.08, z: p.z - Math.cos(h) * 0.08 }, h, 'stop', 3.2, 1.5, 1.5);
  }
  for (const [k, m] of MIDS.entries()) if (k !== PARK) {           // where the street parts, an arrow either way, low enough to see over
    const p = at(m - TIP + 2.6, 0); stamp(near, new Batch().box('#3a3a44', [0, 0.9, 0.12], [3.4, 1.8, 0.16]), m - TIP + 2.6, 0); panels.add(p.x, Y + 1.1, p.z, O.h, 3.2, 1.6, 'either');
  }
  const signsMesh = hang.mesh(new T.MeshBasicMaterial({ map: atlas, color: '#f6f0e2' }));
  const lamp = new Batch().cyl('#33524c', [0, 2.8, 0], 0.13, 5.6, { sides: 5 }).cyl('#33524c', [0, 0.3, 0], 0.3, 0.8, { sides: 6 }).ball('#fff3c8', [0, 5.7, 0], 0.46, 7, 5), pot = new Batch().cyl('#c9764a', [0, 0.45, 0], 0.7, 0.9, { top: 1.15, sides: 8 }).ball('#5f9a3a', [0, 1.05, 0], [0.8, 0.5, 0.8], 7, 4).ball('#ff6f7a', [0.3, 1.45, 0.1], 0.24, 5, 3).ball('#ffd04a', [-0.3, 1.4, -0.15], 0.24, 5, 3), hydrant = new Batch().cyl('#e23a2e', [0, 0.45, 0], 0.24, 0.9, { sides: 7 }).ball('#e23a2e', [0, 0.95, 0], 0.26, 7, 4).box('#ffd23a', [0, 0.62, 0], [0.76, 0.2, 0.2]);
  const along = (a, b, from = 9) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); let i = Math.floor(rnd(0, 3)); for (let u = from; u < l - 6; u += 6.5) { const f = u / l, n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], p = [a[0] + (b[0] - a[0]) * f + n[0] * 1.5, a[1] + (b[1] - a[1]) * f + n[1] * 1.5]; stamp(small, [lamp, pot, hydrant, pot][i++ % 4], p[0], p[1], 0, 0.12, 1); for (let k = 0; k < 2; k++) { const q = at(p[0] + (b[0] - a[0]) / l * rnd(1.4, 5) + n[0] * rnd(-0.3, 0.9), p[1] + (b[1] - a[1]) / l * rnd(1.4, 5) + n[1] * rnd(-0.3, 0.9)); person(q.x, Y + 0.14, q.z, p[0], null); } } };
  for (const b of Track.blocks) if (b.kind === 'block') { const ring = ringOf(b); ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 20) along(p, q, 15); }); }
  for (const [k, s] of NODES.entries()) for (const e of [1, -1]) for (const way of [1, -1]) { if (k === 0 && way < 0 || k === 4 && way > 0) continue; const a = [s, e * (STEP - TIP)], b = [s + way * TIP, e * STEP]; along(...(e * way > 0 ? [a, b] : [b, a])); }

  /* ---------- what moves: the train, the booms, the lights ---------- */
  const arm = new Batch(); for (let i = 0; i < 8; i++) arm.box(i % 2 ? '#fffaf0' : '#e23a2e', [0, 0, (i + 0.5) / 8], [0.24, 0.46, 1 / 8]);
  const boom = new T.InstancedMesh(arm.geometry(), Kit.toon, booms.length * 2), glow = new T.InstancedMesh(new T.SphereGeometry(0.62, 10, 7), new T.MeshBasicMaterial(), signals.length); boom.frustumCulled = glow.frustumCulled = false; boom.castShadow = true;
  const RED = color('#ff3b30'), AMBER = color('#ffc62e'), GREEN = color('#46e06a'), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), v = new T.Vector3(), one = new T.Vector3(1, 1, 1), size = new T.Vector3();
  const ends = booms.flatMap(({ a, b, street, out }) => { const p = at(...a), r = at(...b), long = Math.hypot(r.x - p.x, r.z - p.z) / 2, turn = Math.atan2(r.x - p.x, r.z - p.z), mid = { x: (p.x + r.x) / 2, z: (p.z + r.z) / 2 }; return [[p, turn], [r, turn + Math.PI]].map(([o, h]) => ({ ...o, h, long, mid, street, up: 0 })); });
  const parts = [lines, boards, signsMesh, train, boom, glow]; group.add(facades, ...parts);
  let before = 0;
  function update(time, race, lag, focus) {
    const now = race ? Math.max(0, race.time + lag / 60) : time, c = at(NODES[2], 0), seen = !focus || Math.hypot(focus.x - c.x, focus.z - c.z) < 460; for (const o of parts) o.visible = seen; if (!seen) return;
    const dt = Math.min(0.1, Math.max(0, time - before)); before = time;
    const t = trainAt(now); train.visible = !!t;
    if (t) { for (let i = 0; i < TRAIN.cars; i++) { const u = t.head - t.way * (i + 0.5) * TRAIN.long, p = at(...line(Math.max(-REACH - 10, Math.min(REACH + 10, u)))); train.setMatrixAt(i, m.compose(v.set(p.x, Y + DECK + 0.2, p.z), q.setFromEuler(e.set(0, O.h + Math.PI / 4, 0)), Math.abs(u) > REACH + 9 ? size.setScalar(0.001) : one)); } train.instanceMatrix.needsUpdate = true; }
    ends.forEach((o, i) => { let open = 0; for (const car of race?.traffic || []) if (car.street === o.street && !(car.toss > 0) && Math.hypot(car.x - o.mid.x, car.z - o.mid.z) < 30) open = 1; o.up += Math.max(-dt * 1.6, Math.min(dt * 2.4, open - o.up)); boom.setMatrixAt(i, m.compose(v.set(o.x, Y + 1.15, o.z), q.setFromEuler(e.set(-o.up * 1.4, o.h, 0)), size.set(1, 1, o.long - 0.1))); }); boom.instanceMatrix.needsUpdate = true;
    signals.forEach((o, i) => { const wait = race?.traffic?.length ? Track.city.busy(race, o.node, now) : 9, k = wait < 1.1 ? 0 : wait < 2.2 ? 1 : 2; glow.setMatrixAt(i, m.makeTranslation(o.p.x, o.y - k * 1.35, o.p.z)); glow.setColorAt(i, [RED, AMBER, GREEN][k]); }); glow.instanceMatrix.needsUpdate = true; glow.instanceColor.needsUpdate = true;
  }
  Object.assign(Track.city, { train: time => { const t = trainAt(time); if (!t) return null; const p = at(...line(Math.max(-REACH, Math.min(REACH, t.head - t.way * LONG / 2)))), h = O.h + Math.PI / 4 + (t.way < 0 ? Math.PI : 0); return { ...p, y: Y + DECK, vx: Math.sin(h) * TRAIN.speed, vz: Math.cos(h) * TRAIN.speed }; } });
  return { facades, asphalt, update };
};
