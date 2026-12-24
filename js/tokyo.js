/* Tokyo Afterglow as a place: neon streets after rain, a lantern lane, a games arcade, a level crossing, the expressway between the towers and a
   canal under cherry trees. Built with the tools of world.js and coast.js; what is on the road (train, bumpers) follows tokyo-plan.js.
   Reflections: the lit signs are drawn a second time upside down, only where wet road is what you see (stencil), so they cost a few draw calls. */
World.sets.tokyo = renderer => {
  const T = THREE, Track = globalThis.Track.course('tokyo'), { pts, N, L, zones, alley, hazard } = Track, TAU = Math.PI * 2, STREET = 6;
  const { Batch, trim, fit, LAST, shape, canvas, texture, fitText, makeSun, smooth, lerp, decal, addTraffic } = World.tools;
  const HAZE = '#231a4a', [T1, T2] = zones.towers, [A0, A1] = zones.arcade, [E0, E1] = zones.express, [C0, C1] = zones.canal, HALL = 9;
  const NEON = ['#ff3d8f', '#2fe6ff', '#ffd23f', '#a86bff', '#4dff9d', '#ff6a3d', '#ff4fd8', '#6fa8ff'];
  let seed = 23;
  const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
  const pick = list => list[Math.floor(rnd() * list.length)], col = c => new T.Color(c), inside = ([a, b], s) => s >= a && s <= b;
  const group = new T.Group(), time = { value: 0 };
  const map = (x, y) => ({ x: -x, z: y });

  /* ---------- lettering ---------- */
  const cells = {}, FONT = '"Hiragino Kaku Gothic StdN", "Hiragino Sans", "Yu Gothic UI", "Yu Gothic", Meiryo, "Noto Sans CJK JP", "Noto Sans JP", IPAGothic, sans-serif', LATIN = '"Lilita One", "Arial Black", Arial, sans-serif';
  const TALL = ['ラーメン', 'カラオケ', '居酒屋', 'すし', '喫茶店', '焼き鳥', 'ゲーム', '薬', 'たこ焼き', '銭湯', '古本', '酒場', 'うどん', '時計', '映画館', '花屋'];
  const FLAT = ['MOON NOODLE', '夜カフェ', 'ROBO CURRY', '24時間', 'カレー大王', 'NEKO DISCO', '二階です', 'おにぎり', 'LUCKY SOCKS', 'まんが堂', 'UMBRELLA BAR', '深夜食堂'];
  const print = texture(canvas(2048, 2048, g => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const cell = (name, x, y, w, h, draw) => { cells[name] = [x, y, w, h]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(w, h); g.restore(); };
    const tube = (text, x, y, c, w = 5, max = 456) => { g.shadowColor = c; g.shadowBlur = 24; g.lineWidth = w; g.strokeStyle = c; g.strokeText(text, x, y, max); g.shadowBlur = 0; g.fillStyle = '#fffaf0'; g.fillText(text, x, y, max); };
    TALL.forEach((text, i) => cell('tall' + i, i * 128, 0, 128, 512, (w, h) => {
      const c = NEON[i % 8], solid = i % 3 === 0; g.fillStyle = solid ? c : '#120c2c'; g.fillRect(0, 0, w, h);
      g.strokeStyle = solid ? '#fff6e0' : c; g.lineWidth = 8; g.strokeRect(9, 9, w - 18, h - 18);
      const n = text.length, step = Math.min(112, (h - 50) / n), size = Math.min(98, step * 0.94); g.font = `900 ${size}px ${FONT}`;
      [...text].forEach((ch, k) => { const y = h / 2 + (k - (n - 1) / 2) * step; if (solid) { g.fillStyle = i % 2 ? '#ffffff' : '#1b1036'; g.fillText(ch, w / 2, y); } else { if (ch === 'ー') { g.save(); g.translate(w / 2, y); g.rotate(Math.PI / 2); tube(ch, 0, 0, c); g.restore(); } else tube(ch, w / 2, y, c); } });
    }));
    FLAT.forEach((text, i) => cell('flat' + i, (i % 4) * 512, 512 + Math.floor(i / 4) * 128, 512, 128, (w, h) => {
      const c = NEON[(i * 3 + 1) % 8], solid = i % 2; g.fillStyle = solid ? c : '#150e33'; g.fillRect(0, 0, w, h); g.strokeStyle = solid ? '#fff6e0' : c; g.lineWidth = 7; g.strokeRect(8, 8, w - 16, h - 16);
      g.font = `900 74px ${/[a-z]/i.test(text) ? LATIN : FONT}`; if (solid) { g.fillStyle = '#1b1036'; g.fillText(text, w / 2, h / 2 + 4, w - 50); } else tube(text, w / 2, h / 2 + 4, c, 6);
    }));
    cell('start', 0, 896, 2048, 128, (w, h) => { const f = g.createLinearGradient(0, 0, w, 0); f.addColorStop(0, '#ff2f86'); f.addColorStop(0.5, '#7a35ff'); f.addColorStop(1, '#12c8f0'); g.fillStyle = f; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.font = `900 100px ${LATIN}`; g.fillText('TOKYO AFTERGLOW', w / 2, h / 2 + 6); g.font = `900 76px ${FONT}`; g.fillText('東京', 250, h / 2 + 4); g.fillText('残光', w - 250, h / 2 + 4); });
    // shop fronts: a bright room behind glass
    for (let i = 0; i < 8; i++) cell('shop' + i, (i % 4) * 512, 1024 + Math.floor(i / 4) * 256, 512, 256, (w, h) => {
      const warm = ['#ffd58a', '#d8fff4', '#ffb27a', '#ffe9c0', '#c8e8ff', '#ff9f8a', '#ffe08a', '#f5d0ff'][i], c = NEON[(i * 5) % 8];
      const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, warm); f.addColorStop(1, '#6a3d4a'); g.fillStyle = f; g.fillRect(0, 0, w, h);
      for (let r = 0; r < 3; r++) for (let k = 0; k < 26; k++) { g.fillStyle = pick(NEON.concat('#ffffff', '#fff0c0')); g.globalAlpha = 0.75; g.fillRect(20 + k * 18.5, 92 + r * 48 - rnd(0, 12), 13, 30); } g.globalAlpha = 1;
      g.fillStyle = c; g.fillRect(0, 0, w, 52); g.fillStyle = '#fffaf0'; g.font = `900 38px ${FONT}`; g.fillText(['いらっしゃい', '年中無休', '赤ちょうちん', '定食', '文房具', '焼肉', 'お弁当', '自動販売機'][i], w / 2, 28);
      g.fillStyle = '#1a1230'; for (const x of [0, 168, 338, 504]) g.fillRect(x, 52, 8, h); g.fillRect(0, h - 16, w, 16);
      if (i % 3 === 0) for (let k = 0; k < 6; k++) { g.fillStyle = '#28306e'; g.fillRect(180 + k * 26, 56, 23, 76); }
      for (let k = 0; k < 3; k++) { const x = rnd(40, w - 40); g.fillStyle = '#241536'; g.beginPath(); g.arc(x, 158, 15, 0, 7); g.fill(); g.fillRect(x - 19, 172, 38, 90); }
    });
    // the big screens
    const face = (n, back, draw) => cell('screen' + n, n * 512, 1536, 512, 512, (w, h) => { const f = g.createLinearGradient(0, 0, w, h); f.addColorStop(0, back[0]); f.addColorStop(1, back[1]); g.fillStyle = f; g.fillRect(0, 0, w, h); draw(w, h); });
    const oval = (x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
    face(0, ['#ff4f9a', '#ffb23f'], () => {                        // a fox with headphones
      g.fillStyle = '#ff8a2f'; for (const e of [-1, 1]) { g.beginPath(); g.moveTo(256 + e * 60, 170); g.lineTo(256 + e * 170, 40); g.lineTo(256 + e * 175, 230); g.fill(); }
      oval(256, 270, 172, 140, '#ff8a2f'); oval(180, 320, 88, 78, '#fff6e4'); oval(332, 320, 88, 78, '#fff6e4'); for (const e of [-1, 1]) { oval(256 + e * 78, 250, 25, 34, '#22123a'); oval(256 + e * 70, 238, 9, 11, '#ffffff'); oval(256 + e * 178, 270, 30, 56, '#2fe6ff'); }
      oval(256, 318, 26, 18, '#22123a'); g.strokeStyle = '#2fe6ff'; g.lineWidth = 22; g.beginPath(); g.arc(256, 260, 180, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); g.fillStyle = '#ffffff'; g.font = `900 66px ${FONT}`; g.fillText('今夜も夜ふかし', 256, 464, 480);
    });
    face(1, ['#1a0f5c', '#12b6e8'], () => { for (let i = 0; i < 9; i++) { g.strokeStyle = NEON[i % 8]; g.lineWidth = 12; g.beginPath(); g.arc(256, 560, 90 + i * 46, Math.PI, TAU); g.stroke(); } g.fillStyle = '#ffffff'; g.font = `900 104px ${LATIN}`; g.fillText('SOUND', 256, 116); g.fillText('SHOWER', 256, 214, 470); });
    face(2, ['#0c3b2f', '#4dff9d'], () => { oval(256, 300, 190, 120, '#fff6e4'); oval(256, 268, 180, 88, '#ffb24a'); for (let i = 0; i < 9; i++) { g.strokeStyle = '#ffe28a'; g.lineWidth = 12; g.beginPath(); g.moveTo(100 + i * 38, 250); g.bezierCurveTo(130 + i * 38, 200, 90 + i * 38, 330, 130 + i * 38, 300); g.stroke(); } oval(190, 250, 42, 32, '#ffffff'); oval(190, 250, 20, 17, '#ffb000'); oval(320, 245, 40, 34, '#ff7fae'); g.fillStyle = '#e8364a'; g.fillRect(80, 330, 352, 34); g.fillStyle = '#ffffff'; g.font = `900 84px ${FONT}`; g.fillText('月見ラーメン', 256, 92, 480); });
    face(3, ['#ff2f55', '#7a1fd0'], () => { g.fillStyle = '#fffaf0'; g.font = `900 210px ${FONT}`; g.fillText('祭', 256, 200); g.font = `900 92px ${LATIN}`; g.fillText('NIGHT RACE', 256, 390, 470); g.fillStyle = '#ffd23f'; g.fillRect(40, 450, 432, 14); });
  }), renderer);
  const windows = (() => { const t = texture(canvas(512, 512, g => {
    g.fillStyle = '#191741'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16; i++) { const row = rnd(); for (let k = 0; k < 16; k++) { const on = rnd() < 0.22 + row * 0.4; g.fillStyle = on ? pick(['#ffe2a0', '#ffd080', '#fff2cf', '#bfe6ff', '#ffc27a', '#9fd0ff']) : pick(['#24225a', '#1f1d4e', '#2a2866']); g.globalAlpha = on ? rnd(0.55, 1) : 1; g.fillRect(k * 32 + 4, i * 32 + 7, 24, 17); g.globalAlpha = 1; } }
  }), renderer, true); return t; })();

  /* ---------- flat pictures: signs and house fronts ---------- */
  class Quads {
    constructor() { this.pos = []; this.uv = []; this.col = []; this.idx = []; this.rim = []; }
    /* Centre, heading of somebody looking straight at it, size, corners in the texture, colours at foot and top */
    add(x, y, z, h, w, tall, [u0, v0, u1, v1], lo, hi = lo) {
      const b = this.pos.length / 3, rx = -Math.cos(h) * w / 2, rz = Math.sin(h) * w / 2;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = v < 0 ? lo : hi; this.pos.push(x + rx * u, y + v * tall / 2, z + rz * u); this.uv.push(u < 0 ? u0 : u1, v < 0 ? v0 : v1); this.col.push(c.r, c.g, c.b); this.rim.push(u, v); }
      this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    mesh(material) {
      const g = new T.BufferGeometry(); for (const [name, data, n] of [['position', this.pos, 3], ['uv', this.uv, 2], ['color', this.col, 3], ['rim', this.rim, 2]]) g.setAttribute(name, new T.Float32BufferAttribute(data, n)); g.setIndex(this.idx);
      return new T.Mesh(g, material);
    }
  }
  const chunks = {}, chunk = (x, z) => chunks[Math.floor(x / 170) + ',' + Math.floor(z / 170)] ||= { walls: new Quads(), neon: new Quads(), solid: new Batch(), glow: new Batch() };
  const WHITE = col('#ffffff'), uvOf = name => { const [x, y, w, h] = cells[name]; return [(x + 2) / 2048, 1 - (y + h - 2) / 2048, (x + w - 2) / 2048, 1 - (y + 2) / 2048]; };
  const sign = (x, y, z, h, w, tall, name, tint = WHITE) => chunk(x, z).neon.add(x, y, z, h, w, tall, uvOf(name), tint);
  const solidAt = (src, p, ry, y = p.y, k = 1, tint = null) => chunk(p.x, p.z).solid.stamp(src, p.x, y, p.z, ry, k, tint);
  const glowAt = (src, p, ry, y = p.y, k = 1, tint = null) => chunk(p.x, p.z).glow.stamp(src, p.x, y, p.z, ry, k, tint);

  /* How far a place is from the edge of the nearest road, whatever its height, and which that is */
  const lane = []; pts.forEach((p, i) => { lane.push([p.x, p.z, p.half, p]); if (alley.d[i] === alley.d[i]) { const q = Track.point(p.s, alley.d[i]); lane.push([q.x, q.z, alley.wide, p]); } });
  let nearRoad = null;
  const clearance = (x, z) => { let best = Infinity; for (const [px, pz, half, p] of lane) { const q = Math.hypot(px - x, pz - z) - half; if (q < best) { best = q; nearRoad = p; } } return best; };
  const claims = [], free = (x, z, r) => claims.every(([a, b, c]) => (a - x) ** 2 + (b - z) ** 2 > (r + c) ** 2), claim = (x, z, r) => claims.push([x, z, r]);

  /* ---------- the road ---------- */
  function strip(o, s0, s1, across, lift, cols, uvAt) {
    const stops = [s0], step = L / N; for (let i = Math.ceil(s0 / step + 1e-6); i * step < s1 - 1e-6; i++) stops.push(i * step); stops.push(s1);
    const base = o.pos.length / 3, row = cols + 1;
    stops.forEach((s, r) => { const c = Track.at(s), [d1, d0] = across(c, s), cos = Math.cos(c.h), sin = Math.sin(c.h); for (let k = 0; k <= cols; k++) { const f = k / cols, d = lerp(d1, d0, f); o.pos.push(c.x + cos * d, c.y + lift, c.z - sin * d); o.nor.push(0, 1, 0); o.uv.push(...uvAt(f, s, (s - s0) / (s1 - s0), d)); if (r && k) { const q = base + r * row + k; o.idx.push(q - row - 1, q - row, q - 1, q - 1, q - row, q); } } });
  }
  function stripMesh(build, material) {
    const o = { pos: [], nor: [], uv: [], idx: [] }; build(o); const g = new T.BufferGeometry();
    for (const [name, data, n] of [['position', o.pos, 3], ['normal', o.nor, 3], ['uv', o.uv, 2]]) g.setAttribute(name, new T.Float32BufferAttribute(data, n)); g.setIndex(o.idx);
    const m = new T.Mesh(g, material); m.receiveShadow = true; group.add(m); return m;
  }
  const wet = { stencilWrite: true, stencilRef: 1, stencilZPass: T.ReplaceStencilOp };
  const asphalt = kind => texture(canvas(512, 1024, (g, w, h) => {
    const wide = kind === 'express' ? 36 : 24, m = w / wide, box = (d0, d1, y0, y1, c) => { g.fillStyle = c; g.fillRect((d0 + wide / 2) * m, y0 * h, (d1 - d0) * m, (y1 - y0) * h); };
    g.fillStyle = kind === 'express' ? '#3f3c66' : '#38335c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = i % 2 ? 'rgba(180,170,255,.05)' : 'rgba(0,0,30,.12)'; g.fillRect(rnd(0, w), rnd(0, h - 4), rnd(2, 5), rnd(2, 4)); }
    // on the slopes the lights in the wet are only painted: long soft streaks
    if (kind === 'express') { g.filter = 'blur(7px)'; for (let i = 0; i < 30; i++) { const x = rnd(10, w - 10), y = rnd(30, h - 230), long = rnd(70, 200); g.globalAlpha = rnd(0.12, 0.36); g.fillStyle = pick(NEON); g.fillRect(x, y, rnd(9, 24), long); } g.filter = 'none'; g.globalAlpha = 1; }
    if (kind === 'express') { for (const d of [-11.6, -5.8, 0, 5.8, 11.6]) for (const y of [0.025, 0.275, 0.525, 0.775]) box(d - 0.18, d + 0.18, y, y + 0.11, '#e8e4ff'); for (const e of [-1, 1]) box(e * 17.2 - 0.18, e * 17.2 + 0.18, 0, 1, '#ffb23f'); }
    else { for (const y of [0.05, 0.38, 0.71]) box(-0.16, 0.16, y, y + 0.16, '#fff6e0'); for (const e of [-1, 1]) box(e * 10.6 - 0.13, e * 10.6 + 0.13, 0, 1, '#d8d2ff'); }
  }), renderer, true);
  {
    const full = p => [p.half + 0.05, -p.half - 0.05], tile = (f, s) => [f, s / 24], long = (f, s) => [f, s / 48];
    const street = new T.MeshLambertMaterial({ map: asphalt('street'), ...wet }), express = new T.MeshLambertMaterial({ map: asphalt('express') });
    for (const [a, b, skin] of [[0, E0, street], [E0, E1, express], [E1, L, street]]) for (let s = a; s < b - 1; s += 200) stripMesh(o => strip(o, s, Math.min(b, s + 200), full, 0, 4, skin === express ? long : tile), skin).renderOrder = 1;
    const chequer = texture(canvas(512, 96, (g, w, h) => { for (let i = 0; i < 20; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#fff6ff' : '#1a1238'; g.fillRect(i * w / 20, j * h / 4, w / 20 + 1, h / 4 + 1); } }), renderer);
    stripMesh(o => strip(o, 0, 6, full, 0.03, 6, (f, s, t) => [f, t]), new T.MeshLambertMaterial({ map: chequer, ...decal })).renderOrder = 1;
    // the scramble: zebra stripes round the crossing and both ways across it
    const paint = new T.MeshLambertMaterial({ color: '#f2ecff', ...decal, ...wet });
    const zebra = o => {
      const bar = (s, d, ang, long, wide) => { const c = Track.point(s, d), h = c.h + ang, b = o.pos.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const a = v * long / 2, e = u * wide / 2; o.pos.push(c.x + Math.sin(h) * a + Math.cos(h) * e, c.y + 0.035, c.z + Math.cos(h) * a - Math.sin(h) * e); o.nor.push(0, 1, 0); o.uv.push(0, 0); } o.idx.push(b, b + 2, b + 1, b, b + 3, b + 2); };
      for (const s of [41, 79]) for (let d = -11; d <= 11; d += 2) bar(s, d, 0, 5, 1);
      for (const e of [-1, 1]) { for (let s = 47; s <= 73; s += 2) bar(s, e * 16, Math.PI / 2, 5, 1); for (let k = -6; k <= 6; k++) if (Math.abs(k) > 0 || e > 0) bar(60 + k * 2, e * k * 2, -e * Math.PI / 4 + (e > 0 ? 0 : 0), 4.6, 1); }
      for (const s of [104, 440, 700, 2300, 2440, 2620]) for (let d = -9; d <= 9; d += 2) bar(s, d, 0, 3.6, 1);
    };
    stripMesh(zebra, paint).renderOrder = 1;
    // the side street that crosses here
    for (const e of [-1, 1]) { const c = Track.point(60, e * 38), m = new T.Mesh(new T.PlaneGeometry(50, 26).rotateX(-Math.PI / 2), street); m.position.set(c.x, STREET - 0.02, c.z); m.rotation.y = c.h; m.renderOrder = 1; group.add(m); }
    // lantern lane
    const cobble = texture(canvas(256, 512, (g, w, h) => { g.fillStyle = '#2c2444'; g.fillRect(0, 0, w, h); for (let j = 0; j < 32; j++) for (let i = 0; i < 9; i++) { g.fillStyle = pick(['#57486e', '#4c4066', '#655078']); g.fillRect((i + (j % 2) * 0.5) * 28.5 + 1, j * 16 + 1, 26, 14); } }), renderer, true);
    stripMesh(o => strip(o, alley.from + 1, alley.to - 1, (p, s) => { const i = Track.at(Math.min(Math.max(s, alley.from + 3), alley.to - 3)).i, d = alley.d[i]; return [d + alley.wide, d - alley.wide]; }, 0.02, 3, (f, s) => [f, s / 12]), new T.MeshLambertMaterial({ map: cobble, ...decal, ...wet })).renderOrder = 1;
    const boost = new T.ShaderMaterial({ uniforms: { time }, transparent: true, depthWrite: false, ...decal, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 v; uniform float time; void main(){ vec2 p = (v - .5) * vec2(6.8, 7.); float c = (p.y + abs(p.x) * .8 + 2.6) / 2.1 , saw = abs(fract(c - time * 1.6) - .5), edge = max(abs(p.x) - 3., abs(p.y) - 3.2), chev = smoothstep(.3, .22, saw);
        vec3 col = mix(vec3(.42, .0, .22), vec3(.02, .78, 1.), chev); float rim = smoothstep(-.35, -.2, edge); col = mix(col, vec3(1., .95, .8), rim); gl_FragColor = vec4(col, 1. - smoothstep(.0, .12, edge)); #include <colorspace_fragment>
        }`.replace(' #include', '\n#include') });
    stripMesh(o => Track.pads.forEach(p => strip(o, p.s - 3.5, p.s + 3.5, () => [p.d + 3.4, p.d - 3.4], 0.05, 3, (f, s, t) => [f, t])), boost).renderOrder = 4;
    // the arcade's floor is a pinball table
    const table = texture(canvas(512, 2048, (g, w, h) => { const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#3a0f7a'); f.addColorStop(0.5, '#0d2f8a'); f.addColorStop(1, '#6a0f6a'); g.fillStyle = f; g.fillRect(0, 0, w, h); g.lineWidth = 7;
      for (let i = 0; i < 26; i++) { g.strokeStyle = NEON[i % 8]; g.globalAlpha = 0.75; g.beginPath(); const y = i * 82; if (i % 3) g.arc(i % 2 ? 0 : w, y, 120 + (i % 4) * 24, 0, 7); else { g.moveTo(w / 2 - 90, y + 60); g.lineTo(w / 2, y); g.lineTo(w / 2 + 90, y + 60); } g.stroke(); } g.globalAlpha = 1;
      for (let i = 0; i < 60; i++) { g.fillStyle = pick(NEON); g.beginPath(); g.arc(rnd(20, w - 20), rnd(20, h - 20), 9, 0, 7); g.fill(); } }), renderer);
    stripMesh(o => strip(o, A0, A1, full, 0.03, 4, (f, s, t) => [f, t]), new T.MeshBasicMaterial({ map: table, color: '#c8c0e8', ...decal, ...wet })).renderOrder = 1;
  }
  {
    const m = new T.Mesh(new T.PlaneGeometry(2600, 2600).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: '#2b2550' })); m.position.y = STREET - 0.12; m.receiveShadow = true; group.add(m);
  }

  /* ---------- kerbs, rails and the expressway's body: cross-sections outwards from the edge ---------- */
  const SECTION = {
    street: [[0, -0.1, '#7d78c8'], [0, 0.7, '#e9e4ff'], [0.35, 0.7, '#6a64ad'], [0.35, 0.14, '#4a4378'], [5.4, 0.14, '#4a4378'], [5.4, -0.2]],
    express: [[0, -0.1, '#8a84c8'], [0, 1, '#f1ecff'], [0.4, 1, '#57509a'], [0.4, -1.6, '#322c62'], [-6, -2.6]],
    narrow: [[0, -0.1, '#7a4a52'], [0, 0.5, '#d98a6a'], [0.3, 0.5, '#5a3a55'], [0.3, 0, '#3c3158'], [1.2, 0]],
  };
  const light = { street: ['#2fe6ff', '#ff3d8f'], express: ['#ffb23f', '#ffb23f'], narrow: ['#ff7a3d', '#ff7a3d'] };
  function edge(i, kind, side, dA, dB, room = 99) {
    const a = pts[i], b = pts[(i + 1) % N], sec = SECTION[kind].map(([d, y, c]) => [Math.min(d, Math.max(0.35, room)), y, c]), o = chunk(a.x, a.z);
    const at = (p, d, y) => [p.x + Math.cos(p.h) * d, p.y + y, p.z - Math.sin(p.h) * d];
    const face = (batch, d0, y0, d1, y1, c) => { const q = batch.size, len = Math.hypot(d1 - d0, y1 - y0) || 1, nd = -(y1 - y0) / len * side, ny = (d1 - d0) / len; for (const [p, base] of [[a, dA], [b, dB]]) for (const [d, y] of [[d0, y0], [d1, y1]]) batch.vertex(...at(p, base + side * d, y), Math.cos(p.h) * nd, ny, -Math.sin(p.h) * nd, c); if (side > 0) batch.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); else batch.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); };
    for (let k = 0; k + 1 < sec.length; k++) face(o.solid, sec[k][0], sec[k][1], sec[k + 1][0], sec[k + 1][1], col(sec[k][2]));
    const top = sec[1][1]; if (kind !== 'express' || i % 4 < 3) face(o.glow, -0.05, top - 0.24, -0.05, top - 0.04, col(light[kind][side > 0 ? 0 : 1]));
  }
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N, p = pts[i], q = pts[j], s = p.s, kind = inside([E0, E1 - 40], s) ? 'express' : 'street';
    if (inside([A0 - 1, A1], s) || inside([zones.rail - 3, zones.rail + 3], s)) continue;
    const garage = inside([T1[0], T1[1] - 4], s) || inside([T2[0] + 4, T2[1]], s);
    if (!garage) edge(i, kind, -1, -p.half, -q.half);
    const da = alley.d[i], db = alley.d[j], here = da === da && db === db;
    if (!here || alley.apart(i) && alley.apart(j)) { if (!garage) edge(i, kind, 1, p.half, q.half, here ? Math.min(da - alley.wide - p.half, db - alley.wide - q.half) - 0.1 : 99); if (here) { edge(i, 'narrow', -1, da - alley.wide, db - alley.wide); edge(i, 'narrow', 1, da + alley.wide, db + alley.wide); } }
    else edge(i, da + alley.wide > p.half ? 'narrow' : 'street', 1, Math.max(p.half, da + alley.wide), Math.max(q.half, db + alley.wide));
  }

  /* ---------- buildings ---------- */
  const DARK = col('#8d86d8'), LOW = NEON.map(c => col('#b9b2ff').lerp(col(c), 0.45));
  function block(x, z, ry, w, d, y0, y1, tone = pick(LOW)) {      // four walls of lit windows and a roof
    const o = chunk(x, z), u = Math.floor(rnd(0, 16)) / 16, v = Math.floor(rnd(0, 16)) / 16, mid = Math.min(y1, y0 + 14), up = DARK.clone().multiplyScalar(rnd(0.75, 1.15));
    for (let k = 0; k < 4; k++) { const a = ry + k * Math.PI / 2, wide = k % 2 ? d : w, out = (k % 2 ? w : d) / 2, fx = x + Math.sin(a) * out, fz = z + Math.cos(a) * out, n = Math.max(1, Math.round(wide / 3)) / 16; o.walls.add(fx, (y0 + mid) / 2, fz, a + Math.PI, wide, mid - y0, [u, v, u + n, v + (mid - y0) / 48], tone, up); if (y1 > mid) o.walls.add(fx, (y1 + mid) / 2, fz, a + Math.PI, wide, y1 - mid, [u, v + (mid - y0) / 48, u + n, v + (y1 - y0) / 48], up, up); }
    o.solid.box('#2c2658', [x, y1 + 0.3, z], [w + 0.4, 0.8, d + 0.4], [0, ry, 0]); if (y1 - y0 > 30) o.glow.ball('#ff3b4a', [x, y1 + 2, z], 0.5, 6, 4), o.solid.box('#2c2658', [x, y1 + 1, z], [0.3, 2.4, 0.3]);
  }
  const crossing = Track.point(60, 0), sideStreet = (x, z) => Math.abs(z - crossing.z) < 21 && Math.abs(x - crossing.x) < 64;
  const railAt = Track.at(zones.rail), onRails = (x, z, r) => Math.abs(z - railAt.z) < r + 5 && Math.abs(x - railAt.x) < 135;
  const canalside = s => s > C0 && s < C1;
  /* Fronts along the streets */
  function front(s, e, w, depth, high, out) {
    const p = Track.point(s, e * (Track.at(s).half + out + depth / 2)), ry = p.h - e * Math.PI / 2, r = Math.min(w, depth) * 0.48;
    const corners = [-1, 1].flatMap(a => [-1, 1].map(b => [p.x + Math.cos(ry) * a * w / 2 + Math.sin(ry) * b * depth / 2, p.z - Math.sin(ry) * a * w / 2 + Math.cos(ry) * b * depth / 2]));
    if (corners.some(([x, z]) => clearance(x, z) < 4.6 || sideStreet(x, z) || onRails(x, z, 0)) || onRails(p.x, p.z, 4) || !free(p.x, p.z, r)) return false;
    claim(p.x, p.z, r); block(p.x, p.z, ry, w, depth, STREET - 0.2, STREET + high);
    const f = (a, up, y) => ({ x: p.x + Math.cos(ry) * a + Math.sin(ry) * (depth / 2 + up), y: STREET + y, z: p.z - Math.sin(ry) * a + Math.cos(ry) * (depth / 2 + up) });
    let q = f(0, 0.12, 2.1); sign(q.x, q.y, q.z, ry + Math.PI, w - 0.6, 4.2, 'shop' + Math.floor(rnd(0, 8)));
    if (rnd() < 0.8) { q = f(0, 0.5, 5.6); sign(q.x, q.y, q.z, ry + Math.PI, w * 0.8, w * 0.2, 'flat' + Math.floor(rnd(0, 12))); }
    if (high > 22 && rnd() < 0.4) { q = f(0, 0.4, high * 0.7); sign(q.x, q.y, q.z, ry + Math.PI, Math.min(w, 11), Math.min(w, 11), 'screen' + Math.floor(rnd(0, 4))); }
    for (const a of rnd() < 0.55 ? [-1, 1] : [pick([-1, 1])]) {   // the ones that stick out over the pavement, stacked
      let y = rnd(6.5, 8); for (let k = 0; k < 3 && y + 7 < high; k++) { const tall = rnd(5, 8.5), wide = tall / 4 * 1.05; q = f(a * (w / 2 - 0.8), 0.5 + wide / 2, y + tall / 2); const name = 'tall' + Math.floor(rnd(0, 16)); for (const t of [0, Math.PI]) { const h = ry + Math.PI / 2 + t; sign(q.x + Math.sin(h) * -0.08, q.y, q.z + Math.cos(h) * -0.08, h, wide, tall, name); } y += tall + 0.6; if (rnd() < 0.4) break; }
    }
    return true;
  }
  for (const [a, b] of [[4, A0 - 2], [A1 + 2, 830], [E1, L - 2]]) for (const e of [1, -1]) for (let s = a; s < b;) {
    const w = rnd(9, 15), here = s + w / 2; if (canalside(here) && e < 0) { s += w; continue; }
    const k = Track.at(here).k * e; s += front(here, e, w, rnd(10, 14), rnd(16, 44), canalside(here) ? 9 : 5.6) ? w * (1 + Math.max(0, k) * 17) + 0.4 : 3;
  }
  /* The back of lantern lane: low wooden bars */
  const lantern = new Batch().ball('#ff4a2a', [0, 0, 0], [0.55, 0.72, 0.55], 8, 6), cap = new Batch().box('#1a1030', [0, 0.72, 0], [0.5, 0.14, 0.5]).box('#1a1030', [0, -0.72, 0], [0.5, 0.14, 0.5]), torii = new Batch(), post = new Batch().cyl('#3b3566', [0, 3, 0], 0.13, 6, { sides: 6 });
  for (const e of [-1, 1]) torii.cyl('#ff4a2f', [e * 4.2, 3, 0], 0.36, 6.4, { sides: 8 }).cyl('#1a1030', [e * 4.2, 0.3, 0], 0.48, 0.8, { sides: 8 }); torii.box('#ff4a2f', [0, 5, 0], [9.2, 0.45, 0.4]).box('#ff4a2f', [0, 6.2, 0], [10.6, 0.5, 0.6]).box('#1a1030', [0, 6.6, 0], [11.4, 0.35, 0.8]).box('#ffd23f', [0, 5.6, 0], [0.9, 0.9, 0.3]);
  for (let s = alley.from + 6; s < alley.to - 6; s += 4) {
    const i = Track.at(s).i, d = alley.d[i]; if (d !== d) continue; const apart = alley.apart(i), h = pts[i].h + alley.turn[i];
    if (apart && Math.round(s / 4) % 3 === 0) { const p = Track.point(s, d); solidAt(torii, p, h, STREET); glowAt(new Batch().box('#ff7a4a', [0, 4.72, 0], [8, 0.12, 0.3]), p, h, STREET); }
    for (const e of [-1, 1]) if (apart || e > 0) { const p = Track.point(s, d + e * (alley.wide + 0.5)); const y = STREET + (e > 0 ? 3.4 : 6.6) + (Math.round(s / 4) % 2) * 0.5; glowAt(lantern, p, 0, y); solidAt(cap, p, 0, y); }
    if (Math.round(s / 4) % 2 === 0) { const w = 6.5, depth = 6, p = Track.point(s, d + alley.wide + 1 + depth / 2), ry = h - Math.PI / 2; if (clearance(p.x, p.z) > 2.4 && free(p.x, p.z, 2.6)) { claim(p.x, p.z, 3); block(p.x, p.z, ry, w, depth, STREET - 0.2, STREET + rnd(6, 10), col('#ffb08a')); const q = { x: p.x + Math.sin(ry) * (depth / 2 + 0.1), z: p.z + Math.cos(ry) * (depth / 2 + 0.1) }; sign(q.x, STREET + 1.7, q.z, ry + Math.PI, w - 0.5, 3.3, pick(['shop0', 'shop2', 'shop5', 'shop3'])); solidAt(new Batch().box('#6a3a4a', [0, 0, 0], [w + 1, 0.3, depth + 2.2]), p, ry, STREET + 4.6); } }
  }

  /* The scramble: a wall of screens at either end of the side street, and more on the corners facing the start */
  for (const e of [-1, 1]) {
    const p = Track.point(60, e * 74), ry = p.h - e * Math.PI / 2, at = (a, y, out = 9.4) => [p.x + Math.cos(ry) * a + Math.sin(ry) * out, STREET + y, p.z - Math.sin(ry) * a + Math.cos(ry) * out, ry + Math.PI]; claim(p.x, p.z, 22); block(p.x, p.z, ry, 44, 18, STREET - 0.2, STREET + 62);
    sign(...at(0, 24), 23, 23, e > 0 ? 'screen0' : 'screen2'); for (const a of [-17, 17]) { sign(...at(a, 32), 5.6, 22, 'tall' + (e > 0 ? 1 : 3)); sign(...at(a, 13), 9.6, 9.6, 'screen' + (a > 0 ? 1 : 3)); } for (const a of [-14.6, 0, 14.6]) sign(...at(a, 3.4), 14, 6.4, 'shop' + (a > 0 ? 1 : a < 0 ? 4 : 6));
    const c = Track.at(80), corner = (d, y, w, t, name) => { const q = Track.point(80.4, e * d); sign(q.x, STREET + y, q.z, c.h, w, t, name); }; corner(26, 17, 11.5, 11.5, e > 0 ? 'screen3' : 'screen1'); corner(26, 27, 11.5, 2.9, e > 0 ? 'flat10' : 'flat4'); corner(26, 8.6, 11.5, 2.9, e > 0 ? 'flat7' : 'flat9'); corner(26, 3, 11, 5.4, e > 0 ? 'shop1' : 'shop5');
    const back = new Batch().box('#2c2658', [0, 15, 1.2], [12.4, 30, 2]); solidAt(back, Track.point(80.6, e * 26), c.h, STREET);
  }

  /* The city behind: taller round the expressway */
  claim(-(-268), 118, 34);                                        // the lattice tower stands here
  for (let gx = -21; gx <= 21; gx++) for (let gy = -15; gy <= 17; gy++) {
    const x = gx * 26 + rnd(-3, 3), z = gy * 26 + 10 + rnd(-3, 3), w = rnd(15, 21), d = rnd(15, 21), c = clearance(x, z), road = nearRoad; if (c < 14.5 || c > 210 || sideStreet(x, z) || onRails(x, z, 11) || !free(x, z, 9)) continue;
    if (canalside(road.s) && c < 40 && Track.project(x, z, road.s * N / L | 0).d < 0) continue;
    claim(x, z, 10); const up = road.y > STREET + 4, near = x > 158 && x < 380 && z > 40 && z < 262, high = near ? rnd(12, 24) : up ? rnd(road.y + 4, road.y + 68) : rnd(22, 70) * (c > 60 ? 1.2 : 1); block(x, z, 0, w, d, STREET - 0.2, STREET + high);
    if (c < 46) { const dx = road.x - x, dz = road.z - z, ax = Math.abs(dx) > Math.abs(dz), a = ax ? Math.sign(dx) * Math.PI / 2 : dz > 0 ? 0 : Math.PI, wide = ax ? d : w, out = (ax ? w : d) / 2 + 0.25, y = road.y + rnd(5, 15); const n = rnd();
      if (y + 6 < STREET + high) { if (n < 0.4) sign(x + Math.sin(a) * out, y + 3, z + Math.cos(a) * out, a + Math.PI, 11, 11, 'screen' + Math.floor(rnd(0, 4))); else if (n < 0.8) sign(x + Math.sin(a) * out, y, z + Math.cos(a) * out, a + Math.PI, wide * 0.92, wide * 0.23, 'flat' + Math.floor(rnd(0, 12))); else for (const k of [-1, 0, 1]) sign(x + Math.sin(a) * out + Math.cos(a) * k * wide * 0.3, y + 2, z + Math.cos(a) * out - Math.sin(a) * k * wide * 0.3, a + Math.PI, 3, 12, 'tall' + Math.floor(rnd(0, 16))); } }
  }

  /* The two towers the expressway goes through, with garages either side where the traffic comes from */
  for (const [a, b] of [T1, T2]) {
    const c = Track.at((a + b) / 2), len = b - a, W = 31, deck = Math.max(Track.at(a).y, Track.at(b).y), ceil = deck + 10.5, top = deck + 74, p = { x: c.x, z: c.z, y: 0 }, L2 = len / 2, u = 0.25;
    const at = (d, z) => ({ x: c.x + Math.cos(c.h) * d + Math.sin(c.h) * z, z: c.z - Math.sin(c.h) * d + Math.cos(c.h) * z });
    const wall = (d, z, face, w, y0, y1, lo = pick(LOW), hi = DARK) => { const q = at(d, z); chunk(q.x, q.z).walls.add(q.x, (y0 + y1) / 2, q.z, c.h + face + Math.PI, w, y1 - y0, [u, 0, u + Math.round(w / 3) / 16, (y1 - y0) / 48], lo, hi); };
    for (const [z, f] of [[-L2, Math.PI], [L2, 0]]) { wall(0, z, f, W * 2, ceil, top); for (const e of [-1, 1]) wall(e * (W + 20) / 2, z, f, W - 20, STREET - 0.2, ceil); wall(0, z, f, 40, STREET - 0.2, Math.max(STREET, Math.min(Track.at(a).y, Track.at(b).y) - 2.6)); const q = at(0, z + (f ? -0.6 : 0.6)); sign(q.x, ceil + 2.4, q.z, c.h + f + Math.PI, 26, 1.7, 'start'); const r = at(0, z + (f ? -0.5 : 0.5)); for (const e of [-1, 0, 1]) { const g = at(e * 19, z + (f ? -0.5 : 0.5)); sign(g.x, ceil + 17, g.z, c.h + f + Math.PI, 15, 15, 'screen' + ((e + 4 + (a > 1500 ? 1 : 0)) % 4)); } }
    for (const e of [-1, 1]) wall(e * W, 0, e * Math.PI / 2, len, STREET - 0.2, top);
    const o = new Batch(), g = new Batch(); o.box('#2c2658', [0, top, 0], [W * 2, 1, len]).box('#2a2450', [0, ceil + 0.4, 0], [W * 2 - 0.5, 0.6, len - 0.4]);
    for (const e of [-1, 1]) { o.box('#544a94', [e * (W - 1.4), deck + 3, 0], [0.5, 16, len - 0.6]); for (let z = -L2 + 5; z < L2; z += 9) { g.box('#8fe8ff', [e * (W - 1.9), deck + 4.5, z], [0.2, 0.4, 5]); g.box(z % 2 ? '#ff4fd8' : '#ff4fd8', [e * 11, ceil, z], [0.5, 0.2, 6]); } g.box('#ffb23f', [e * 20.4, ceil - 0.8, -L2 - 0.3], [0.5, 1.4, 0.3]).box('#2fe6ff', [0, ceil - 0.1, e * (L2 + 0.35)], [40, 0.35, 0.3]); for (const z of [-1, 1]) g.box('#2fe6ff', [e * 20, deck + 5, z * (L2 + 0.35)], [0.35, 11, 0.3]); }
    solidAt(o, p, c.h, 0); glowAt(g, p, c.h, 0);
    // floors of the garages
    stripMesh(q => { for (const e of [-1, 1]) strip(q, a, b, k => e > 0 ? [W - 1, k.half] : [-k.half, 1 - W], -0.02, 1, (f, s) => [f, s / 24]); }, new T.MeshLambertMaterial({ color: '#4a4482' }));
    claim(c.x, c.z, 36);
  }
  /* Its legs */
  for (let s = E0 + 60; s < E1 - 40; s += 34) {
    const c = Track.at(s); if (c.y < STREET + 5 || inside(T1, s) || inside(T2, s)) continue; const under = d => { const p = Track.point(s, d); let ok = Infinity; for (const [px, pz, half, q] of lane) if (q.y < c.y - 6) ok = Math.min(ok, Math.hypot(px - p.x, pz - p.z) - half); return ok; };
    const legs = [-13, 13].filter(d => under(d) > 1.6), o = new Batch().box('#4a4488', [0, c.y - 3.2, 0], [36, 1.6, 3]); for (const d of legs) o.box('#4a4488', [d, (STREET + c.y - 3) / 2, 0], [2.4, c.y - 3 - STREET, 2.4]); solidAt(o, c, c.h, 0);
    const lamp = new Batch(), bulb = new Batch(); for (const e of [-1, 1]) { lamp.cyl('#8a84c8', [e * 18.6, 4.5, 0], 0.16, 9, { sides: 6 }).box('#8a84c8', [e * 17.2, 9, 0], [3, 0.2, 0.3]); bulb.box('#ffd28a', [e * 16.4, 8.85, 0], [1.8, 0.2, 0.6]); } solidAt(lamp, c, c.h); glowAt(bulb, c, c.h);
  }
  stripMesh(o => strip(o, E0 + 20, E1 - 45, p => [-p.half - 0.2, p.half + 0.2], -1.9, 2, (f, s) => [f, s]), new T.MeshLambertMaterial({ color: '#4a4488', side: T.DoubleSide }));

  for (let s = 1108; s < 1985; s += 9) {                           // arrows of light round the outside of its bends
    const c = Track.at(s); if (Math.abs(c.k) < 0.006) continue; const e = -Math.sign(c.k), p = Track.point(s, e * (c.half + 0.9)), g = new Batch(), o = new Batch().box('#1a1238', [0, 2.3, 0.12], [3, 2.3, 0.15]), way = Math.sign(c.k), tint = Math.round(s / 9) % 2 ? '#ff3d8f' : '#ffb23f';
    for (const v of [-1, 1]) g.box(tint, [-way * 0.05, 2.3 + v * 0.45, 0], [1.3, 0.36, 0.1], [0, 0, -v * way * 0.75]); solidAt(o, p, c.h + way * 0.35); glowAt(g, p, c.h + way * 0.35);
  }
  for (const [s, name] of [[1180, 'flat0'], [1300, 'flat9'], [1520, 'flat5'], [1690, 'flat11'], [1850, 'flat7']]) {
    const c = Track.at(s), o = new Batch(), g = new Batch(); for (const e of [-1, 1]) o.box('#8a84c8', [e * 19, 5.5, 0], [0.7, 11, 0.7]); o.box('#8a84c8', [0, 11, 0], [38.6, 0.6, 0.6]).box('#8a84c8', [0, 8.2, 0.2], [38.6, 0.3, 0.3]);
    for (let k = -3; k < 3; k++) { const x = (k + 0.5) * 5.8; g.box('#4dff9d', [x, 6.9, -0.2], [0.35, 1.3, 0.1]); for (const v of [-1, 1]) g.box('#4dff9d', [x + v * 0.34, 6.6, -0.2], [0.32, 0.95, 0.1], [0, 0, -v * 0.75]); }
    solidAt(o, c, c.h); glowAt(g, c, c.h); for (const d of [-9, 9]) { const q = Track.point(s - 0.4, d); sign(q.x, q.y + 10, q.z, c.h, 13, 3.25, name); }
  }
  for (let s = 1390; s < 1500; s += 16) { const c = Track.at(s), g = new Batch(), n = NEON[Math.round(s / 16) % 8]; for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI, R = 19.4; const b = a + Math.PI / 12; const [x0, y0, x1, y1] = [Math.cos(a) * R, Math.sin(a) * R * 0.68, Math.cos(b) * R, Math.sin(b) * R * 0.68]; g.box(n, [(x0 + x1) / 2, (y0 + y1) / 2 + 0.6, 0], [Math.hypot(x1 - x0, y1 - y0) + 0.15, 0.3, 0.3], [0, 0, Math.atan2(y1 - y0, x1 - x0)]); } glowAt(g, c, c.h); }

  /* ---------- the arcade ---------- */
  {
    const c = Track.at((A0 + A1) / 2), len = A1 - A0, L2 = len / 2, W = 24, o = new Batch(), g = new Batch(), at = (d, z) => ({ x: c.x + Math.cos(c.h) * d + Math.sin(c.h) * z, z: c.z - Math.sin(c.h) * d + Math.cos(c.h) * z });
    for (const [z, f] of [[-L2, Math.PI], [L2, 0]]) {
      const n = f ? -1 : 1; o.box('#5a2a9a', [0, HALL + 7.5, z], [W * 2, 15, 1]); for (const e of [-1, 1]) o.box('#5a2a9a', [e * (W + 13) / 2, HALL / 2, z], [W - 13, HALL, 1]);
      const say = (d, y, w, t, name) => { const q = at(d, z + n * 0.8); sign(q.x, STREET + y, q.z, c.h + f + Math.PI, w, t, name); };
      say(0, HALL + 11, 9, 9, 'screen0'); for (const e of [-1, 1]) { say(e * 11, HALL + 11, 9, 9, e > 0 ? 'screen1' : 'screen3'); say(e * 19, HALL + 5, 4.4, 17.6, 'tall6'); say(e * 18.5, 2.4, 9, 4.5, 'shop4'); }
      for (let i = 0; i < 5; i++) g.box(NEON[i], [0, HALL + 0.6 + i * 0.75, z + n * 0.7], [26 + i * 2.2, 0.32, 0.3]), [-1, 1].forEach(e => g.box(NEON[i], [e * (13.2 + i * 1.1), (HALL + 0.6 + i * 0.75) / 2, z + n * 0.7], [0.32, HALL + 0.6 + i * 0.75, 0.3]));
    }
    o.box('#26104f', [0, HALL + 0.3, 0], [27.4, 0.5, len]).box('#3a1f70', [0, HALL + 15, 0], [W * 2, 0.8, len]); for (const e of [-1, 1]) { o.box('#26104f', [e * 16.4, HALL / 2, 0], [0.4, HALL, len]).box('#4a2288', [e * W, HALL / 2 + 7, 0], [0.6, HALL + 15, len]).box('#7d5cff', [e * 12.2, 0.35, 0], [0.4, 0.7, len]); g.box(e > 0 ? '#2fe6ff' : '#ff3d8f', [e * 12, 0.62, 0], [0.16, 0.2, len]).box('#ffd23f', [e * 12.6, HALL - 0.4, 0], [0.25, 0.25, len]); }
    for (let z = -L2 + 4, i = 0; z < L2 - 2; z += 7, i++) { g.box(NEON[i % 8], [0, HALL - 0.1, z], [25, 0.25, 0.35]); for (const x of [-7, 0, 7]) g.box(NEON[(i + 3) % 8], [x, HALL - 0.1, z + 3.5], [0.3, 0.2, 6.6]); }
    for (let z = -L2 + 2.4, i = 0; z < L2 - 1.5; z += 2.7, i++) for (const e of [-1, 1]) {        // machines in a row
      const c1 = NEON[(i * 3 + (e > 0 ? 2 : 0)) % 8]; o.box(c1, [e * 14.8, 1.5, z], [1.7, 3, 2.1]).box('#1a1030', [e * 13.9, 1.1, z], [0.7, 0.3, 1.9]); g.box(NEON[(i * 5 + 1) % 8], [e * 13.92, 2.15, z], [0.1, 1, 1.6]).box('#fff3c0', [e * 13.92, 3.2, z], [0.12, 0.5, 1.9]);
      const q = at(e * 16.1, z); if (i % 4 === 1) sign(q.x, STREET + 6, q.z, c.h + e * Math.PI / 2, 4.4, 4.4, 'screen' + (i % 4 + (e > 0 ? 0 : 2)) % 4);
    }
    solidAt(o, c, c.h, STREET); glowAt(g, c, c.h, STREET); claim(c.x, c.z, 30);
  }
  const bumpers = hazard.bumpers.map((b, i) => {
    const c = NEON[(i * 3) % 8], o = new T.Group(), body = new Batch().cyl('#fff6ff', [0, 0.6, 0], 1.25, 1.2, { sides: 18 }).cyl(c, [0, 1.75, 0], 1.75, 0.8, { sides: 20 }).cyl('#ffffff', [0, 2.2, 0], 1.5, 0.2, { sides: 20 }), ring = new T.Mesh(new T.TorusGeometry(1.72, 0.17, 6, 26).rotateX(Math.PI / 2).translate(0, 1.2, 0), new T.MeshBasicMaterial({ color: c })), dome = new T.Mesh(new T.SphereGeometry(1, 14, 7, 0, TAU, 0, Math.PI / 2).translate(0, 2.25, 0), new T.MeshBasicMaterial({ color: c }));
    o.add(body.mesh(Kit.toon, true), ring, dome); group.add(o); return { o, dome, ring, c: col(c) };
  });

  /* ---------- the level crossing and its train ---------- */
  const R = zones.rail, railing = Track.at(R), arms = [], lamps = [];
  {
    const o = new Batch(), g = new Batch(), at = (d, z) => ({ x: railing.x + Math.cos(railing.h) * d + Math.sin(railing.h) * z, z: railing.z - Math.sin(railing.h) * d + Math.cos(railing.h) * z });
    o.box('#3a3358', [0, 0.0, 0], [230, 0.1, 6]); for (const z of [-0.95, 0.95]) o.box('#b9b4e0', [0, 0.06, z], [230, 0.1, 0.16]); for (let d = -112; d <= 112; d += 2) if (Math.abs(d) > 13) o.box('#4d3f4a', [d, 0.03, 0], [0.5, 0.12, 3.2]);
    for (const e of [-1, 1]) for (let d = 26; d < 110; d += 28) o.box('#6a64ad', [e * d, 4, 3], [0.35, 8, 0.35]).box('#6a64ad', [e * d, 7.4, 1.4], [0.25, 0.25, 3.4]); o.box('#1a1030', [0, 7.2, 0], [220, 0.06, 0.06]);
    for (const e of [-1, 1]) { o.box('#3b3470', [e * 112, 7, 0], [24, 14, 13]).box('#0a0618', [e * 99.9, 3, 0], [0.4, 6.4, 5.4]); g.box('#ffd23f', [e * 99.7, 6.6, 0], [0.4, 0.3, 6]); const q = at(e * 99.4, 0); sign(q.x, STREET + 9.6, q.z, railing.h + e * Math.PI / 2, 11, 2.8, 'flat3'); }
    for (const z of [-6, 6]) for (const e of [-1, 1]) { const x = e * 13.4; for (let k = 0; k < 6; k++) o.box(k % 2 ? '#1a1030' : '#ffd23f', [x, 0.45 + k * 0.9, z], [0.35, 0.9, 0.35]); for (const t of [-1, 1]) o.box('#ffd23f', [x, 5.6, z], [2.6, 0.4, 0.16], [0, 0, t * 0.7]); o.box('#1a1030', [x, 4, z], [2.4, 0.9, 0.3]);
      const arm = new Batch(); for (let k = 0; k < 6; k++) arm.box(k % 2 ? '#1a1030' : '#ffd23f', [-e * (0.6 + k * 1.05), 0, 0], [1.05, 0.22, 0.22]); const m = arm.mesh(Kit.toon, true), p = at(x, z + Math.sign(z) * 0.3); m.position.set(p.x, STREET + 1.2, p.z); m.rotation.order = 'YXZ'; m.rotation.y = railing.h; group.add(m); arms.push([m, e]);
      for (const k of [0, 1]) for (const f of [-1, 1]) { const l = new T.Mesh(shape('lamp', () => new T.CircleGeometry(0.36, 14)), new T.MeshBasicMaterial({ color: '#ff2030', side: T.DoubleSide })), q = at(x + (k ? 0.65 : -0.65), z + f * 0.2); l.position.set(q.x, STREET + 4, q.z); l.rotation.y = railing.h; group.add(l); lamps.push([l, k]); } }
    solidAt(o, railing, railing.h, STREET); glowAt(g, railing, railing.h, STREET);
  }
  const coach = new Batch().box('#e8e6ff', [0, 2.2, 0], [16.4, 3, 3.1]).box('#4dd06a', [0, 1.15, 0], [16.5, 0.6, 3.16]).box('#8a84c8', [0, 3.85, 0], [15.6, 0.4, 2.5]).box('#2a2450', [0, 0.45, 0], [15, 0.7, 2.6]), panes = new Batch(); for (let k = -3; k <= 3; k++) panes.box('#fff0b8', [k * 2.2, 2.7, 0], [1.6, 1.05, 3.2]); panes.box('#fff6d8', [0, 2.7, 0], [16.55, 0.9, 2.1]);
  const glow = new T.MeshBasicMaterial({ vertexColors: true }), coaches = Array.from({ length: hazard.CARS }, () => { const o = new T.Group(); o.add(coach.mesh(Kit.toon, true), panes.mesh(glow)); o.rotation.y = railing.h; group.add(o); return o; });

  /* ---------- the canal and its cherry trees ---------- */
  const bank = (s, out) => Track.point(s, -(Track.at(s).half + out)), petals = [];
  {
    const water = new T.MeshBasicMaterial({ color: '#1b2a78', ...wet });
    stripMesh(o => strip(o, C0 + 30, C1 - 40, p => [-p.half - 9, -p.half - 21], -0.09, 2, (f, s) => [f, s / 10]), water).renderOrder = 1;
    const tree = new Batch().cyl('#4a2f4a', [0, 2.2, 0], 0.42, 4.8, { top: 0.6, sides: 7 }).cyl('#4a2f4a', [0, 0.45, 0], 0.8, 0.9, { top: 0.48, sides: 7, open: true }).cyl('#4a2f4a', [1.1, 4.7, 0], 0.22, 3, { sides: 5, r: [0, 0, -0.8] }).cyl('#4a2f4a', [-1, 4.8, 0.3], 0.2, 2.8, { sides: 5, r: [0, 0, 0.8] });
    for (const [x, y, z, r, c] of [[0, 6.6, 0, 2.7, '#ff9fcb'], [2.3, 5.8, 0.6, 2, '#ffb7d9'], [-2.2, 5.9, -0.5, 2.1, '#ff8dc0'], [0.5, 5.9, 2, 1.9, '#ffc4e0'], [-0.4, 5.8, -2.1, 1.9, '#ffa9d2'], [0.4, 8.3, 0.2, 1.7, '#ffd0e6']]) tree.ball(c, [x, y, z], [r, r * 0.78, r], 9, 6);
    const planted = [], paper = new Batch().ball('#ffc2dc', [0, 0, 0], [0.42, 0.6, 0.42], 7, 5);
    for (let s = C0 + 24, i = 0; s < C1 - 30; s += 11, i++) {
      for (const [out, side] of [[3.6, -1], [24.5, -1], [4.2, 1]]) { const p = side < 0 ? bank(s + (out > 10 ? 5 : 0), out) : Track.point(s + 5, Track.at(s + 5).half + out); if (side > 0 && i % 2 || clearance(p.x, p.z) < 2.5) continue; solidAt(tree, p, rnd(0, TAU), STREET, rnd(0.85, 1.15)); planted.push([p, s + (side > 0 || out > 10 ? 5 : 0), side * out]); if (out < 10) claim(p.x, p.z, 1); }
      for (let k = 0; k < 3; k++) { const p = bank(s + k * 3.7, 7.6); glowAt(paper, p, 0, STREET + 3 + Math.sin(k * 2) * 0.2); } const q = bank(s, 7.6); solidAt(post, q, 0, STREET - 2.6);
    }
    /* What the trees grow in: a grass bank on either side of the water, a round bed for each tree in front of the shops, and petals on the ground.
       It has its own dice, so that nothing else in the city moves */
    let dice = 77; const any = (a, b) => { dice = (dice * 16807) % 2147483647; return a + (b - a) * dice / 2147483647; };
    const grass = texture(canvas(512, 512, (g, w, h) => {
      g.fillStyle = '#3c8560'; g.fillRect(0, 0, w, h); g.lineCap = 'round';
      for (let i = 0; i < 2600; i++) { const x = any(0, w), y = any(0, h - 16); g.strokeStyle = ['#2c6b52', '#4a9a68', '#5cae70', '#35785a'][i % 4]; g.globalAlpha = 0.6; g.lineWidth = any(2, 4); g.beginPath(); g.moveTo(x, y + 14); g.lineTo(x + any(-5, 5), y); g.stroke(); } g.globalAlpha = 1;
      for (let i = 0; i < 80; i++) { g.fillStyle = i % 3 ? '#ffb7d9' : '#ffdcec'; g.beginPath(); g.ellipse(any(8, w - 8), any(8, h - 8), 6, 4, any(0, 3), 0, 7); g.fill(); }
    }), renderer, true);
    // from the kerb side to the water side, in metres from the rail; the edges wander
    const wander = s => 0.3 * Math.sin(s * 0.9) + 0.25 * Math.sin(s * 0.37 + 2), BANKS = [[s => 2.25 + wander(s), s => 8.75, 0.08], [s => 21.25, s => 27.6 + 2 * wander(s), -0.2]];
    const bankY = ([from, to, low], s, out) => { const f = (out - from(s)) / (to(s) - from(s)); if (f <= 0 || f >= 1) return -1; const up = smooth(0, 0.16, f) * (1 - smooth(0.8, 1, f)); return lerp(f < 0.5 ? low : -0.2, 0.36 + 0.06 * Math.sin(s * 0.6 + out), up); };
    const onGrass = (s, out) => Math.max(...BANKS.map(b => bankY(b, s, out)));
    const lawn = { pos: [], uv: [], idx: [] }, S0 = C0 + 14, S1 = C1 - 34, COLS = 9;
    for (const b of BANKS) for (let s = S0, r = 0; s <= S1; s += 2, r++) {
      const base = lawn.pos.length / 3, end = smooth(0, 8, Math.min(s - S0, S1 - s)), [lo, hi] = [b[0](s), b[1](s)], mid = lo < 10 ? hi : lo;      // both ends run out in a point by the water
      for (let k = 0; k <= COLS; k++) { const f = k / COLS, out = lerp(mid, lerp(lo, hi, f), end), p = bank(s, out), y = k === 0 ? b[2] : k === COLS ? -0.2 : bankY(b, s, lerp(lo, hi, f)); lawn.pos.push(p.x, STREET + lerp(-0.2, y, end), p.z); lawn.uv.push(p.x / 5, p.z / 5);
        if (r && k) { const q = base + k, a = bank(s - 1, out); if (clearance(a.x, a.z) > 1.4) lawn.idx.push(q - COLS - 2, q - COLS - 1, q - 1, q - 1, q - COLS - 1, q); } }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(lawn.pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(lawn.uv, 2)); g.setIndex(lawn.idx); g.computeVertexNormals();
    const turf = new T.Mesh(g, new T.MeshLambertMaterial({ map: grass })); turf.receiveShadow = true; group.add(trim(turf));
    const tuft = (x, y, z) => { const o = chunk(x, z).solid, c = col(['#4a9a68', '#5cae70', '#35785a'][Math.floor(any(0, 3))]); for (let i = 0; i < 3; i++) { const a = any(0, TAU), n = o.size, w = 0.09, h = any(0.3, 0.55), lx = any(-0.16, 0.16), lz = any(-0.16, 0.16), px = x + any(-0.18, 0.18), pz = z + any(-0.18, 0.18); o.vertex(px - Math.cos(a) * w, y - 0.05, pz - Math.sin(a) * w, 0, 1, 0, c); o.vertex(px + Math.cos(a) * w, y - 0.05, pz + Math.sin(a) * w, 0, 1, 0, c); o.vertex(px + lx, y + h, pz + lz, 0, 1, 0, c); o.idx.push(n, n + 1, n + 2, n, n + 2, n + 1); } };
    for (let s = S0 + 8; s < S1 - 8; s += 1.1) for (const out of [BANKS[0][0](s) + 0.35, 8.1, 21.9]) { if (any(0, 1) < 0.3) continue; const p = bank(s, out); if (clearance(p.x, p.z) > 1.4) tuft(p.x, STREET + Math.max(0.1, onGrass(s, out)), p.z); }
    const bed = new Batch().cyl('#8d86c4', [0, 0.2, 0], 1.32, 0.42, { top: 0.95, sides: 14 }).ball('#3c8560', [0, 0.36, 0], [1.12, 0.26, 1.12], 12, 6), flake = ['#ff9fcb', '#ffb7d9', '#ffd0e6', '#e87fb2'].map(col);
    for (const [p, s, d] of planted) {
      const shop = d > 0, out = Math.abs(d); if (shop) { solidAt(bed, p, p.h, STREET + 0.1); for (let i = 0; i < 9; i++) { const a = i * 0.7, r = i % 2 ? 0.75 : 1.02; tuft(p.x + Math.cos(a) * r, STREET + 0.5, p.z + Math.sin(a) * r); } }
      for (let i = out > 10 ? 12 : 34; i--;) {                    // thickest under the crown
        const a = any(0, TAU), r = 0.6 + 4 * any(0, 1) ** 0.8, ds = Math.cos(a) * r, o = out + Math.sin(a) * r; if (o < 0.6 || out < 10 && o > 8.6 || out > 10 && o < 21.6 || shop && (o > 5.3 || r < 1.4 && r > 1)) continue;
        const q = Track.point(s + ds, Math.sign(d) * (Track.at(s + ds).half + o)), y = STREET + 0.03 + (shop ? r <= 1 ? 0.68 : 0.14 : Math.max(o < 5.4 ? 0.14 : -0.1, onGrass(s + ds, o) + 0.02)), b = chunk(q.x, q.z).glow, n = b.size, t = any(0, TAU), c = flake[i % 4]; if (clearance(q.x, q.z) < 0.5) continue;
        for (const [u, v] of [[-0.13, 0], [0, 0.09], [0.13, 0], [0, -0.09]]) b.vertex(q.x + Math.cos(t) * u - Math.sin(t) * v, y + 0.02, q.z + Math.sin(t) * u + Math.cos(t) * v, 0, 1, 0, c); b.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
      }
    }
    for (const s of [2250, 2360, 2560]) {                          // little red bridges
      const c = Track.at(s), o = new Batch(); for (let k = -6; k < 6; k++) { const u = (k + 0.5) / 6, y = 1.7 * (1 - u * u); o.box('#c8344a', [-c.half - 15 + k * 1.2 + 0.6, y, 0], [1.3, 0.3, 4], [0, 0, -u * -0.45]); for (const e of [-1, 1]) o.box('#ff5a5a', [-c.half - 15 + k * 1.2 + 0.6, y + 1, e * 1.9], [1.35, 0.18, 0.18]).box('#ff5a5a', [-c.half - 15 + k * 1.2 + 0.6, y + 0.5, e * 1.9], [0.16, 1, 0.16]); } solidAt(o, c, c.h, STREET);
    }
  }
  const PETALS = 260, petal = new T.InstancedMesh(new T.CircleGeometry(0.13, 5), new T.MeshBasicMaterial({ color: '#ffb7d9', side: T.DoubleSide }), PETALS); petal.frustumCulled = false; group.add(petal);
  for (let i = 0; i < PETALS; i++) petals.push([rnd(-22, 22), rnd(0, 9), rnd(-14, 48), rnd(0, 7)]);

  /* Three paper carp, lit from inside, swim over the road along the canal */
  const KOI = 3, BITS = 11, koi = new T.InstancedMesh(new T.SphereGeometry(1, 12, 8), new T.MeshBasicMaterial(), KOI * BITS); group.add(koi);
  for (let k = 0; k < KOI; k++) for (let j = 0; j < BITS; j++) koi.setColorAt(k * BITS + j, col(j > 8 ? '#20142e' : j > 6 ? '#ffd9b0' : (j + k) % 3 === 0 ? '#fff0d8' : ['#ff5a3a', '#ffb23f', '#ff6fae'][k]));

  /* ---------- people with umbrellas, vending machines, the start gate, the tower ---------- */
  const COATS = ['#ff5f8a', '#ffd23f', '#3fc6e9', '#9a7bff', '#ff9a4c', '#f6f0ff', '#4fd08a'], BROLLY = ['#dff4ff', '#dff4ff', '#ff6fae', '#8fe8ff', '#ffe08a'];
  const person = (p, brolly) => { const o = chunk(p.x, p.z), y = STREET + 0.14; o.solid.cyl(pick(COATS), [p.x, y + 0.7, p.z], 0.42, 1.3, { top: 0.62, sides: 6, open: true }).ball(pick(['#f2c3a0', '#e0a880', '#8a5a3c', '#ffd9b8']), [p.x, y + 1.65, p.z], 0.4, 6, 4); if (brolly) o.solid.ball(pick(BROLLY), [p.x, y + 2.35, p.z], [0.95, 0.42, 0.95], 8, 5); };
  for (let i = 0; i < 260; i++) { const e = pick([-1, 1]), wall = i < 150, p = wall ? Track.point(60 + rnd(-12, 12), e * rnd(20, 40)) : Track.point(pick([rnd(-70, 42), rnd(78, 230), rnd(260, 500), rnd(610, 790), rnd(2150, 2680)]), 0); if (wall) { person(p, rnd() < 0.7); continue; } const c = Track.at(p.i * L / N), q = Track.point(p.i * L / N, e * (c.half + rnd(1.2, 4.6))); if (!(e > 0 && inside([alley.from - 25, alley.to + 12], c.i * L / N)) && clearance(q.x, q.z) > 0.8 && free(q.x, q.z, 0.3)) person(q, rnd() < 0.5); }
  for (let i = 0; i < 46; i++) { const s = pick([rnd(100, 200), rnd(260, 500), rnd(610, 780), rnd(2150, 2850)]), e = pick([1, -1]), c = Track.at(s), p = Track.point(s, e * (c.half + 4.9)); if (clearance(p.x, p.z) < 4 || !free(p.x, p.z, 0.4) || canalside(s) && e < 0) continue; const ry = p.h - e * Math.PI / 2; solidAt(new Batch().box(pick(['#e8364a', '#3b6fff', '#f0ecff']), [0, 1.2, 0], [1.4, 2.3, 0.9]), p, ry, STREET + 0.1); glowAt(new Batch().box('#dff6ff', [0, 1.6, 0.47], [1.15, 1.1, 0.06]), p, ry, STREET + 0.1); }
  { const c = Track.at(0), o = new Batch(), g = new Batch(), x = c.half + 1.8; for (const e of [-1, 1]) { o.box('#4a4488', [e * x, 5, 0], [1.2, 10, 1.2]); g.box(e > 0 ? '#2fe6ff' : '#ff3d8f', [e * (x - 0.7), 5, -0.65], [0.2, 9, 0.2]); } o.box('#4a4488', [0, 10.4, 0], [x * 2 + 1.2, 3.4, 1]); solidAt(o, c, c.h); glowAt(g, c, c.h); for (const f of [0, Math.PI]) sign(c.x - Math.sin(c.h + f) * 0.6, c.y + 10.4, c.z - Math.cos(c.h + f) * 0.6, c.h + f, x * 2, 2.6, 'start'); }
  for (const s of [22, 118, 400, 460, 640, 760, 2330, 2700, 2810]) { const c = Track.at(s), o = new Batch(), g = new Batch(); for (let k = -5; k <= 5; k++) { const u = k / 5, y = 8.6 - 1.5 * (1 - u * u); g.ball(k % 2 ? '#ff5a3a' : '#ffd9a0', [u * (c.half + 2), y, 0], [0.5, 0.65, 0.5], 7, 5); } for (const e of [-1, 1]) o.cyl('#3b3566', [e * (c.half + 2.4), 4.6, 0], 0.16, 9.2, { sides: 6 }); solidAt(o, c, c.h); glowAt(g, c, c.h); }
  {
    const p = { ...map(-268, 118), y: STREET }, o = new Batch(), up = new T.Vector3(0, 1, 0), a = new T.Vector3(), b = new T.Vector3(), H = 150, wide = y => 24 * (1 - y / H) ** 1.7 + 1.1;
    const bar = (c, A, B, r) => { a.set(...A); b.set(...B); const mid = a.clone().add(b).multiplyScalar(0.5), q = new T.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize()), e = new T.Euler().setFromQuaternion(q); o.box(c, mid.toArray(), [r, a.distanceTo(b), r], [e.x, e.y, e.z]); };
    const C4 = [[1, 1], [1, -1], [-1, -1], [-1, 1]], ys = [0, 16, 32, 46, 60, 74, 88, 102, 118]; for (let k = 0; k + 1 < ys.length; k++) { const c = k % 2 ? '#ffe9cf' : '#ff6a2f', y0 = ys[k], y1 = ys[k + 1], w0 = wide(y0), w1 = wide(y1); C4.forEach(([x, z], i) => { const [x2, z2] = C4[(i + 1) % 4]; bar(c, [x * w0, y0, z * w0], [x * w1, y1, z * w1], 1.3); bar(c, [x * w0, y0, z * w0], [x2 * w1, y1, z2 * w1], 0.55); bar(c, [x2 * w0, y0, z2 * w0], [x * w1, y1, z * w1], 0.55); bar(c, [x * w1, y1, z * w1], [x2 * w1, y1, z2 * w1], 0.6); }); }
    o.box('#fff3d0', [0, 60, 0], [17, 4.6, 17]).box('#ff6a2f', [0, 63, 0], [18, 0.9, 18]).box('#fff3d0', [0, 103, 0], [6, 4, 6]).box('#ff6a2f', [0, 133, 0], [1.2, 32, 1.2]).ball('#ff3040', [0, 150, 0], 1.3, 8, 6); glowAt(o, p, 0.5);
  }

  /* ---------- sky, far skyline and the mountain ---------- */
  {
    const sky = new T.Mesh(new T.SphereGeometry(1, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 v; void main(){ v = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 v; float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
        void main(){ vec3 n = normalize(v); float y = max(n.y, 0.), a = atan(n.x, n.z);
          vec3 c = mix(vec3(.30, .10, .36), vec3(.075, .055, .23), smoothstep(.0, .28, y)); c = mix(c, vec3(.018, .02, .085), smoothstep(.2, .8, y));
          float cl = sin(a * 3. + y * 9.) * .5 + sin(a * 7. - y * 21.) * .3; c += vec3(.12, .04, .12) * smoothstep(.1, .9, cl) * smoothstep(.5, .05, y);
          vec2 g = vec2(a * 60., n.y * 60.); c += vec3(.8, .85, 1.) * step(.988, hash(floor(g))) * smoothstep(.35, .1, length(fract(g) - .5)) * smoothstep(.2, .5, y);
          float ridge = .16 - pow(abs(a - 1.9), .8) * .34; if (n.y < ridge) c = mix(vec3(.13, .09, .27), vec3(.55, .5, .8), smoothstep(.105, .115, n.y + .01 * sin(a * 60.)));
          vec3 m = normalize(vec3(.35, .42, .85)); float d = dot(n, m); c += vec3(.5, .45, .6) * pow(max(d, 0.), 60.) * .35; c = mix(c, vec3(1., .95, .82), smoothstep(.9982, .9985, d));
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }` })); sky.frustumCulled = false; sky.renderOrder = LAST; sky.raycast = () => {}; group.add(sky);
    const q = new Quads(), dim = col('#6f62c0'), foot = col('#c070c8'); for (let i = 0; i < 120; i++) { const a = i * TAU / 120, r = rnd(640, 720), w = rnd(28, 46), tall = rnd(30, 90) * (1 + 0.6 * Math.sin(a * 3)), u = rnd(); q.add(Math.sin(a) * r, tall / 2, 60 + Math.cos(a) * r, a, w, tall, [u, u, u + w / 40, u + tall / 40], foot, dim); }
    const far = q.mesh(new T.MeshBasicMaterial({ map: windows, vertexColors: true, fog: false })); far.raycast = () => {}; group.add(far);
  }

  /* ---------- put together ---------- */
  const facade = new T.MeshBasicMaterial({ map: windows, vertexColors: true }), lit = new T.MeshBasicMaterial({ map: print, vertexColors: true });
  const mirror = new T.ShaderMaterial({ uniforms: { time, map: { value: print } }, transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, stencilWrite: true, stencilRef: 1, stencilFunc: T.EqualStencilFunc,
    vertexShader: 'attribute vec2 rim; varying vec2 v, e; varying vec3 w; varying float up; void main(){ v = uv; e = rim; w = position; up = position.y - 6.; vec3 p = vec3(position.x, 12. - position.y, position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
    fragmentShader: `varying vec2 v, e; varying vec3 w; varying float up; uniform sampler2D map; uniform float time;
      void main(){ float far = distance(w.xz, cameraPosition.xz), ripple = sin(up * 5. + time * 1.3 + w.x * .6) * .5 + sin(up * 11. - time * 1.7 + w.z * .5) * .5;
        vec2 q = v + vec2(ripple * .0012, 0.); vec3 c = (texture2D(map, q, 3.).rgb + texture2D(map, q + vec2(0., .012), 4.).rgb + texture2D(map, q - vec2(0., .012), 4.).rgb) / 3.;
        float x = abs(e.x + ripple * .16), soft = (1. - smoothstep(.45, 1., x)) * (1. - smoothstep(.55, 1., abs(e.y))), a = soft * exp(-up * .05) * exp(-far * .010) * (.75 + .35 * ripple) * step(0., up);
        gl_FragColor = vec4(c * a * 1.35, 1.);
        #include <colorspace_fragment>
      }` });
  const parts = [];
  for (const k in chunks) { const { walls, neon, solid, glow: g } = chunks[k];
    const put = (m, reach) => { m.geometry.computeBoundingSphere(); group.add(trim(m)); parts.push([m, reach]); return m; };
    if (walls.idx.length) put(walls.mesh(facade), 600);
    if (neon.idx.length) { const m = put(neon.mesh(lit), 420), r = new T.Mesh(m.geometry, mirror); r.renderOrder = 3; r.frustumCulled = false; r.raycast = () => {}; group.add(r); parts.push([r, 130]); }
    if (solid.size) put(solid.mesh(Kit.toon, true), 420).receiveShadow = false; if (g.size) put(g.mesh(glow), 420); }

  const { sun, follow } = makeSun(group, new T.Vector3(0.3, 0.86, 0.4).normalize(), '#c9c4ff', 1.5, '#c8b8ff', '#ff8fc0', 1.25), traffic = addTraffic(group, Track, 380, { night: 1 });
  const m4 = new T.Matrix4(), quat = new T.Quaternion(), eul = new T.Euler(), one = new T.Vector3(1, 1, 1), v3 = new T.Vector3();
  const update = (t, focus, race, lag = 0) => {
    time.value = t; traffic(race, lag, focus);
    const now = race ? Math.max(0, race.time + lag / 60) : t, tr = hazard.train(now), warn = hazard.warns(now), down = smooth(3.2, 2.1, hazard.soon(now));
    coaches.forEach((o, i) => { const d = tr.way * (tr.head - hazard.LONG * (i + 0.5)); o.visible = Math.abs(d) < 108; o.position.set(railing.x + Math.cos(railing.h) * d, STREET, railing.z - Math.sin(railing.h) * d); });
    for (const [m, e] of arms) m.rotation.z = -e * (1 - down) * 1.35; for (const [l, k] of lamps) l.material.color.set(warn && Math.floor(t * 3.5) % 2 === k ? '#ff3040' : '#3a1020');
    bumpers.forEach(({ o, dome, ring, c }, i) => { const b = hazard.bumpers[i], p = Track.point(b.s, hazard.bumperAt(b, now)), hit = Math.max(0, 1 - (now - (race?.bumped?.[i] ?? -9)) * 3.5); o.position.set(p.x, p.y, p.z); o.scale.set(1 + hit * 0.25, 1 - hit * 0.12, 1 + hit * 0.25); dome.material.color.copy(c).lerp(WHITE, Math.max(hit, 0.25 + 0.25 * Math.sin(t * 6 + i))); ring.material.color.copy(c).lerp(WHITE, hit); });
    koi.visible = !focus || focus.y < STREET + 5; if (koi.visible) {
      for (let k = 0; k < KOI; k++) { const s = C0 + 60 + ((t * 7 + k * 165) % (C1 - C0 - 110)), wag = j => Math.sin(t * 2.6 - j * 0.75 + k * 2);
        for (let j = 0; j < BITS; j++) { const body = j < 7, c = Track.at(s + (body ? 5 - j * 1.55 : j < 9 ? 1.6 : 6)), side = j % 2 ? 1 : -1, d = Math.sin(t * 0.3 + k * 2) * 4 + (body ? wag(j) * j * 0.24 : j < 9 ? side * 2 : side * 0.95), r = body ? [1.1, 1.65, 1.75, 1.45, 1.05, 0.6, 0.35][j] : 0; v3.set(c.x + Math.cos(c.h) * d, STREET + 10.5 + Math.sin(t * 0.7 + k) * 0.8 + (j > 8 ? 0.5 : 0), c.z - Math.sin(c.h) * d);
          one.set(...(body ? [r * (j > 5 ? 0.35 : 0.85), j > 5 ? 1.7 : r, 1.25] : j < 9 ? [1.4, 0.12, 0.7] : [0.24, 0.28, 0.24])); koi.setMatrixAt(k * BITS + j, m4.compose(v3, quat.setFromEuler(eul.set(0, c.h + (body ? wag(j) * 0.2 : j < 9 ? side * 0.5 : 0), 0)), one)); } } one.set(1, 1, 1); koi.instanceMatrix.needsUpdate = true; fit(koi, 2); }
    if (!focus) return; follow(focus);
    for (const [m, reach] of parts) { const { center: c, radius } = m.geometry.boundingSphere; m.visible = Math.hypot(c.x - focus.x, c.z - focus.z) < radius + reach; }
    const here = Track.project(focus.x, focus.z), on = canalside(here.s) && Math.abs(focus.y - STREET) < 3; petal.visible = on;
    if (on) { const c = Track.at(here.s), sn = Math.sin(c.h), cs = Math.cos(c.h); petals.forEach(([d, y, a, n], i) => { const z = ((a - here.s + 1e4) % 62 + 62) % 62 - 12, h = ((y - t * 0.9) % 9 + 9) % 9, x = d + Math.sin(t * 0.8 + n) * 1.2; petal.setMatrixAt(i, m4.compose(v3.set(c.x + cs * x + sn * z, STREET + h, c.z - sn * x + cs * z), quat.setFromEuler(eul.set(t * 1.5 + n, n, t + n)), one)); }); petal.instanceMatrix.needsUpdate = true; }
  };
  update(0, pts[0]);
  return { group, sun, sky: HAZE, fog: [90, 640], update };
};

/* Its music: late-night city pop in E minor */
Sound.addSong?.('tokyo', section => ({ tempo: 132, parts: {
  A: section('CM7 B7 Em7 G7 CM7 B7 Em7 Em7', `e5 . g5 b5 - . a5 g5 | f#5 . eb5 b4 - . . . | g5 . b5 d6 - b5 a5 g5 | f5 - . d5 b4 - . . |
    e5 . g5 b5 - . c6 b5 | a5 . f#5 eb5 - . b5 . | g5 - . e5 - . b4 . | e5 - - - . . . .`),
  a: section('CM7 B7 Em7 G7 CM7 B7 Em7 E7', `e5 g5 . b5 . g5 e5 . | eb5 f#5 . a5 . f#5 b4 . | g5 b5 . d6 . b5 g5 . | f5 a5 . b5 . g5 d5 . |
    c6 . b5 . g5 . e5 . | b5 . a5 . f#5 . eb5 . | e5 . g5 a5 b5 - - . | . . b5 . d6 . e6 .`),
  B: section('Am7 D7 GM7 CM7 Am7 B7 Em7 E7', `c6 - . a5 . g5 a5 . | f#5 - . a5 d5 - . . | b5 - . g5 . f#5 g5 . | e5 - . g5 b4 - . . |
    c5 e5 a5 . c6 . b5 a5 | b5 . f#5 . eb5 . f#5 . | g5 - - f#5 e5 - - . | . . e5 . ab5 . b5 .`),
  C: section('CM7 D Em7 G CM7 D Em Em', `g5 - - - e5 - - - | f#5 - - - a5 - - - | b5 - - - g5 - e5 - | d5 - - - - - . . |
    e5 - g5 - c6 - - - | a5 - f#5 - d6 - - - | b5 - - - - - g5 - | e5 - - - . . . .`),
  D: section('Am7 Bm7 CM7 D7 Am7 Bm7 CM7 B7', `a5 a5 . c6 . a5 . e5 | b5 b5 . d6 . b5 . f#5 | c6 c6 . e6 . c6 . g5 | d6 . c6 . a5 . f#5 . |
    e5 . a5 . c6 b5 a5 . | f#5 . b5 . d6 c6 b5 . | g5 . c6 . e6 d6 c6 . | b5 - a5 - f#5 - eb5 -`) },
  form: [['A', 'bell', 'roll', 1], ['a', 'pluck', 'roll', 2], ['B', 'reed', 'chop', 2], ['A', 'pluck', 'roll', 2], ['C', 'bell', 'pad', 1], ['D', 'reed', 'roll', 2], ['a', 'flute', 'chop', 2], ['B', 'bell', 'roll', 2],
    ['C', 'flute', 'pad', 1, 2], ['D', 'pluck', 'roll', 2, 2], ['a', 'reed', 'roll', 2, 2], ['B', 'flute', 'chop', 2, 2]], starts: [0, 2, 5, 3] }));
