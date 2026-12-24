/* The three farms of Redwood Ramble: the open ground with its paths and mud, fences exactly where karts are stopped, a barn to race through, gates that
   burst open, ramps, crops, and the machines at work. The plan is in redwood-track.js. redwood.js calls World.tools.redwoodFarms(kit) while it builds the course.
   Places are given as u, metres into the farmland, and d, metres left of the centre line. */
World.tools.redwoodFarms = ({ Track, renderer, group, near, small, bright, plain, sectorOf, panels, trees, plants, FARM, rnd, pick, claim, stripMesh, grazer, COATS }) => {
  const T = THREE, { Batch, canvas, texture, beam, lerp } = World.tools, { field, farm } = Track, { at: along, ISLES, BURST, OPEN } = farm, TAU = Math.PI * 2, CREAM = '#fff4dc', WOOD = '#9a6a42', RED = '#b8402f';
  const at = (u, d) => Track.point(along(u), d), sector = (list, u) => list[sectorOf(along(u))], stamp = (list, src, u, d, turn = 0, lift = 0, size = 1) => { const p = at(u, d); sector(list, u).stamp(src, p.x, p.y + lift, p.z, p.h + turn, size); return p; };
  const isle = kind => ISLES.find(q => q.kind === kind), slide = (line, s) => { let i = 1; while (i < line.length - 1 && line[i][0] < s) i++; const [a, p] = line[i - 1], [b, q] = line[i]; return p + (q - p) * Math.max(0, Math.min(1, (s - a) / (b - a))); };

  /* ---------- the ground: grass with paths and mud drawn into it ---------- */
  function meadow() {
    const { from, to } = field, W = 120, STEP = 4.5, rows = Math.ceil((to - from) / STEP), cols = 26, o = { pos: [], nor: [], uv: [], idx: [] };
    for (let r = 0; r <= rows; r++) {
      const s = lerp(from, to, r / rows), c = Track.at(s), cos = Math.cos(c.h), sin = Math.sin(c.h);
      for (let k = 0; k <= cols; k++) {
        const d = lerp(c.half + 0.05, -c.half - 0.05, k / cols), y = field.hill(s, d), ds = (field.hill(s + 1, d) - field.hill(s - 1, d)) / 2, dd = (field.hill(s, d + 1) - field.hill(s, d - 1)) / 2, l = Math.hypot(1, ds, dd);
        o.pos.push(c.x + cos * d, c.y + y, c.z - sin * d); o.nor.push((-sin * ds - cos * dd) / l, 1 / l, (-cos * ds + sin * dd) / l); o.uv.push((s - from) / (to - from), d / W + 0.5);
        if (r && k) { const q = r * (cols + 1) + k; o.idx.push(q - cols - 2, q - cols - 1, q - 1, q - 1, q - cols - 1, q); }
      }
    }
    // how far every spot is from the edge of a path (red) and of mud (green), so that both have crisp edges however close one looks; and broad waves of lighter grass (blue)
    const MW = 1024, MH = 192, data = new Uint8Array(MW * MH * 4), code = v => Math.max(0, Math.min(255, Math.round((v / 16 + 0.5) * 255)));
    for (let i = 0; i < MW; i++) {
      const s = lerp(from, to, (i + 0.5) / MW), paths = field.trails.map((_, k) => [field.trail(k, s), Math.hypot(1, (field.trail(k, s + 2) - field.trail(k, s - 2)) / 4)]), wide = field.broad(s);
      for (let j = 0; j < MH; j++) { const d = ((j + 0.5) / MH - 0.5) * W, q = (j * MW + i) * 4; let e = 99; for (const [m, l] of paths) e = Math.min(e, Math.abs(d - m) / l - wide); data[q] = code(e); data[q + 1] = code(field.mudEdge(s, d)); data[q + 2] = Math.round(127.5 + 127 * Math.sin((s - from) * 0.11 + 1.7 * Math.sin((d + W / 2) * 0.09))); data[q + 3] = 255; }
    }
    const mask = new T.DataTexture(data, MW, MH); mask.minFilter = mask.magFilter = T.LinearFilter; mask.needsUpdate = true;
    const dab = (g, w, h, n, a, b, list, alpha) => { for (let i = 0; i < n; i++) { const x = rnd(0, w), y = rnd(0, h), rx = rnd(a, b), ry = rnd(a, b); g.globalAlpha = alpha; g.fillStyle = pick(list); for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) if (x + ox > -b && x + ox < w + b && y + oy > -b && y + oy < h + b) { g.beginPath(); g.ellipse(x + ox, y + oy, rx, ry, 0, 0, 7); g.fill(); } } g.globalAlpha = 1; };
    const grass = texture(canvas(512, 512, (g, w, h) => { g.fillStyle = '#7dbb49'; g.fillRect(0, 0, w, h); dab(g, w, h, 60, 20, 70, ['#8cc755', '#6fae42', '#99cd5c'], 0.25); g.lineWidth = 2.5; for (let i = 0; i < 1500; i++) { const x = rnd(4, w - 4), y = rnd(14, h - 2); g.strokeStyle = pick(['#94cc58', '#67a63c', '#a8d768', '#5f9c38']); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-4, 4), y - rnd(6, 12)); g.stroke(); } dab(g, w, h, 26, 2, 3.4, ['#fffaf0', '#ffe16b'], 0.9); }), renderer, true);
    const earth = texture(canvas(512, 512, (g, w, h) => { g.fillStyle = '#b98a58'; g.fillRect(0, 0, w, h); dab(g, w, h, 70, 20, 70, ['#a87a4a', '#c99b68', '#d0a270'], 0.2); dab(g, w, h, 500, 1.5, 4, ['#8a6038', '#dcb98a', '#a5784a'], 0.45); dab(g, w, h, 30, 4, 7, ['#cbb498', '#b7a288'], 1); }), renderer, true);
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

  /* ---------- fences ---------- */
  const GAPS = [{ u: 100, d: 28, wide: 9 }];                       // where a gate stands in the fence of a paddock
  /* From corner to corner, on the outside edge of the posts; look: colour, rails [height...], how tall the posts are, metres between them */
  function fence(a, b, { c, rails, tall = 1.7, step = 3.4 }) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(long / step)), p = i => { const s = lerp(a[0], b[0], i / n), d = lerp(a[1], b[1], i / n); return { ...Track.point(s, d), s, d }; };
    for (let i = 0; i < n; i++) {
      const x = p(i), z = p(i + 1); if ([x, z].every(q => Math.abs(q.d) < 5.6 && q.s > along(78) - 1 && q.s < along(124) + 1)) continue;          // there the barn's own walls stand
      const o = near[sectorOf(x.s)], m = [(x.s + z.s) / 2, (x.d + z.d) / 2]; o.box(c, [x.x, x.y + tall / 2 - 0.1, x.z], [0.3, tall, 0.3], [0, x.h, 0]);
      if (GAPS.some(g => Math.abs(m[0] - along(g.u)) < g.wide / 2 && Math.abs(m[1] - g.d) < 1)) continue; for (const y of rails) beam(o, c, [x.x, x.y + y, x.z], [z.x, z.y + y, z.z], 0.14, 0.26, 0.05);
    }
  }
  const LOOKS = { paddock: { c: '#fffaf0', rails: [0.55, 1.0, 1.45] }, yard: { c: '#a5754a', rails: [0.6, 1.2] }, corn: { c: '#a5754a', rails: [0.6, 1.2] }, wheat: { c: '#fffaf0', rails: [0.6, 1.15] }, pumpkins: { c: '#c98a4a', rails: [0.5, 1] } };
  for (const q of ISLES) if (LOOKS[q.kind]) for (const line of [q.up, q.down]) for (let i = 0; i + 1 < line.length; i++) fence(line[i], line[i + 1], LOOKS[q.kind]);
  // a wall of field stones round the orchard
  { const q = isle('orchard'), GREY = ['#a39a88', '#8f8778', '#b3aa96', '#9a917f']; for (const line of [q.up, q.down]) for (let i = 0; i + 1 < line.length; i++) { const [a, b] = [line[i], line[i + 1]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.9)), e = line === q.up ? -1 : 1; for (let k = 0; k < n; k++) { const m = [0, 1].map(f => Track.point(lerp(a[0], b[0], (k + f) / n), lerp(a[1], b[1], (k + f) / n) + e * 0.35)), o = near[sectorOf(a[0])]; beam(o, GREY[k % 4], [m[0].x, m[0].y + 0.4, m[0].z], [m[1].x, m[1].y + 0.4, m[1].z], 0.7, 1.1, 0.02); beam(o, GREY[(k + 2) % 4], [m[0].x, m[0].y + 1.05, m[0].z], [m[1].x, m[1].y + 1.05, m[1].z], 0.55, 0.35, -0.2); } } }
  // striped boards at the points that racers meet head on
  for (const q of ISLES) { if (q.kind === 'bales') continue; const [s, d] = q.up[0], p = Track.point(s - 0.6, d), o = new Batch().box(WOOD, [0, 0.9, 0.12], [3.2, 1.8, 0.16]); near[sectorOf(s)].stamp(o, p.x, p.y, p.z, p.h); panels.add(p.x, p.y + 1.1, p.z, p.h, 3, 1.5, 'either'); }

  /* ---------- crops ---------- */
  const crops = texture(canvas(1024, 512, (g, w, h) => {
    // corn from the side: 8 m by 3.2 m, ragged at the top
    for (let i = 0; i < 260; i++) { const x = rnd(-10, 522), top = rnd(4, 46), low = i < 130; g.strokeStyle = pick(low ? ['#2f6a2a', '#3a7a30', '#296026'] : ['#4f9a3a', '#5fae42', '#458a34', '#6fba4a']); g.lineWidth = rnd(5, 9); g.beginPath(); g.moveTo(x, 256); g.lineTo(x + rnd(-6, 6), top); g.stroke(); for (let k = 0; k < 5; k++) { const y = rnd(top + 10, 240), e = pick([-1, 1]); g.lineWidth = rnd(5, 8); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + e * 18, y - 22, x + e * 34, y + 6); g.stroke(); } if (i % 4 === 0) { g.fillStyle = '#e8c25a'; g.beginPath(); g.ellipse(x, top + 6, 4, 14, 0, 0, 7); g.fill(); } if (i > 170 && i % 3 === 0) { g.fillStyle = '#ffd34a'; g.beginPath(); g.ellipse(x + 6, rnd(90, 160), 8, 18, 0.2, 0, 7); g.fill(); } }
    // wheat from the side: 8 m by 1.6 m
    for (let i = 0; i < 700; i++) { const x = rnd(-6, 518), top = 256 + rnd(4, 46), c = pick(['#d9ad48', '#e8c25a', '#c99a3a', '#f0d078']); g.strokeStyle = c; g.lineWidth = 3.4; g.beginPath(); g.moveTo(x, 512); g.lineTo(x + rnd(-8, 8), top + 12); g.stroke(); g.fillStyle = c; g.beginPath(); g.ellipse(x + rnd(-6, 6), top + 14, 4.5, 14, rnd(-0.3, 0.3), 0, 7); g.fill(); }
    // both from above, in rows
    for (const [y, dark, tones] of [[0, '#3a7a30', ['#5fae42', '#6fba4a', '#4f9a3a', '#8cc755']], [256, '#c2933a', ['#e8c25a', '#f0d078', '#d9ad48', '#e2b850']]]) { g.save(); g.beginPath(); g.rect(512, y, 512, 256); g.clip(); g.fillStyle = dark; g.fillRect(512, y, 512, 256); for (let r = 0; r < 8; r++) for (let i = 0; i < 90; i++) { g.fillStyle = pick(tones); g.beginPath(); g.ellipse(512 + rnd(0, 512), y + r * 32 + 16 + rnd(-8, 8), rnd(5, 12), rnd(4, 8), rnd(0, 3), 0, 7); g.fill(); } g.restore(); }
  }), renderer);
  {
    const o = { pos: [], nor: [], uv: [], idx: [] };
    const quad = (list, uv, n) => { const b = o.pos.length / 3; list.forEach((p, i) => { o.pos.push(p.x, p.y, p.z); o.nor.push(...n); o.uv.push(...uv[i]); }); o.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    for (const [kind, tall, lid, v0, v1] of [['corn', 3.3, 2.75, 0.503, 0.998], ['wheat', 1.55, 1.2, 0.002, 0.497]]) {
      const q = isle(kind), s0 = q.up[0][0], s1 = q.up[q.up.length - 1][0], span = s => [slide(q.up, s) - 1.1, slide(q.down, s) + 1.1], stops = []; for (let s = s0; s <= s1; s += 4) if (span(s)[0] - span(s)[1] > 1) stops.push(s);
      for (const e of [0, 1]) for (let i = 0; i + 1 < stops.length; i++) { const a = Track.point(stops[i], span(stops[i])[e]), b = Track.point(stops[i + 1], span(stops[i + 1])[e]), u = (i % 2) * 0.25, up = p => ({ ...p, y: p.y + tall }), l = Math.hypot(b.x - a.x, b.z - a.z), k = e ? -1 : 1, n = [-(b.z - a.z) / l * k * 0.6, 0.8, (b.x - a.x) / l * k * 0.6]; quad([a, b, up(b), up(a)], [[u, v0], [u + 0.25, v0], [u + 0.25, v1], [u, v1]], n); }
      for (const s of [stops[0], stops[stops.length - 1]]) { const [d0, d1] = span(s), a = Track.point(s, d0), b = Track.point(s, d1); quad([a, b, { ...b, y: b.y + tall }, { ...a, y: a.y + tall }], [[0, v0], [Math.min(0.5, (d0 - d1) / 16), v0], [Math.min(0.5, (d0 - d1) / 16), v1], [0, v1]], [0, 1, 0]); }
      for (let i = 0; i + 1 < stops.length; i++) { const c = [0, 1].map(k => span(stops[i + k])), n = Math.max(1, Math.round((c[0][0] - c[0][1]) / 8)); for (let j = 0; j < n; j++) { const f = (k, m) => { const s = stops[i + k], d = lerp(c[k][0], c[k][1], (j + m) / n), p = Track.point(s, d); return { ...p, y: p.y + lid }; }, u = 0.5 + (i % 4) * 0.125; quad([f(0, 0), f(1, 0), f(1, 1), f(0, 1)], [[u, v0], [u + 0.125, v0], [u + 0.125, v1], [u, v1]], [0, 1, 0]); } }
    }
    const skin = new T.MeshLambertMaterial({ map: crops, alphaTest: 0.5, side: T.DoubleSide }); skin.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };      // lit alike from both sides
    const m = stripMesh(q => Object.assign(q, o), skin); m.castShadow = true; m.userData.reach = 420; group.add(m);
  }
  // a scarecrow in the wheat
  stamp(near, new Batch().cyl(WOOD, [0, 1.8, 0], 0.12, 3.8, { sides: 5 }).box(WOOD, [0, 2.7, 0], [3, 0.16, 0.16]).box('#3f6fa8', [0, 2.4, 0], [1, 1.4, 0.5]).box('#3f6fa8', [0, 2.7, 0], [2.6, 0.4, 0.4]).ball('#f0d9a0', [0, 3.6, 0], 0.45, 8, 6).cyl('#8a5a34', [0, 3.95, 0], 0.85, 0.1, { sides: 9 }).cyl('#8a5a34', [0, 4.2, 0], 0.42, 0.5, { top: 0.7, sides: 8 }), 292, -11, 0.4);

  /* ---------- farm one: a dairy with a barn to drive through ---------- */
  const BARN = { from: 78, to: 124, wide: 5.5 };
  {
    const n = 10, w = BARN.wide, out = 12.4;
    for (let i = 0; i < n; i++) {
      const long = (BARN.to - BARN.from) / n, o = new Batch(), z = long + 0.12;
      for (const e of [-1, 1]) {
        o.box(i % 2 ? '#a5754a' : '#96673f', [e * (w + 0.2), 1.4, 0], [0.4, 3, z]).box(CREAM, [e * (w + 0.12), 3, 0], [0.5, 0.26, z]).box(WOOD, [e * (w + 0.25), 4.3, -long / 2], [0.5, 8.6, 0.5]);
        o.box(i % 2 ? RED : '#ad3a2b', [e * out, 2.9, 0], [0.4, 6.6, z]); if (i % 3 === 1) o.box(CREAM, [e * (out + 0.05), 3.4, 0], [0.5, 2.2, 2.4]).box('#4a5a66', [e * (out + 0.1), 3.4, 0], [0.5, 1.6, 1.8]);
        beam(o, '#6d6a72', [e * (out + 0.8), 5.7, 0], [e * 8.2, 10.4, 0], z, 0.35, 0); beam(o, '#7a7780', [e * 8.4, 10.3, 0], [0, 13.2, 0], z, 0.35, 0.1);
        beam(o, WOOD, [e * w, 6.4, -long / 2], [e * (w - 2.6), 8.6, -long / 2], 0.3, 0.3);
      }
      o.box(WOOD, [0, 8.7, -long / 2], [out * 2, 0.5, 0.45]); if (i % 3 === 1) o.box('#e6c25a', [4.6, 9.6, 0], [4.4, 1.3, 3]).box('#d0a844', [-4.8, 9.5, 0], [4, 1.1, 3]);
      const p = stamp(near, o, lerp(BARN.from, BARN.to, (i + 0.5) / n), 0); if (i % 3 === 1) for (const e of [-1, 1]) sector(bright, BARN.from).ball('#ffe9a8', [p.x + Math.cos(p.h) * e * 3, p.y + 8.1, p.z - Math.sin(p.h) * e * 3], 0.34, 7, 5);
    }
    for (const [u, turn] of [[BARN.from, 0], [BARN.to, Math.PI]]) {
      const o = new Batch(), c = new T.Color(RED); for (const e of [-1, 1]) { o.box(RED, [e * (w + 0.35 + (out - w) / 2), 3.6, 0], [out - w, 7.4, 0.4]).box(CREAM, [e * (w + 0.4), 3.9, -0.1], [0.7, 8, 0.6]).box(CREAM, [e * out, 2.9, -0.1], [0.5, 6.6, 0.6]); beam(o, CREAM, [e * (out + 0.7), 5.7, -0.25], [e * 8.2, 10.4, -0.25], 0.5, 0.6, 0.2); beam(o, CREAM, [e * 8.2, 10.4, -0.25], [0, 13.2, -0.25], 0.5, 0.6, 0.3); for (const r of [-1, 1]) o.box(CREAM, [e * 9.2, 2.6, -0.24], [0.3, 6, 0.1], [0, 0, r * 0.75]); }
      const q = o.size; for (const [x, y] of [[-out, 6], [out, 6], [8.2, 10.3], [0, 13], [-8.2, 10.3]]) o.vertex(x, Math.max(7.2, y), -0.05, 0, 0, -1, c); o.idx.push(q, q + 2, q + 1, q, q + 3, q + 2, q, q + 4, q + 3); o.box(CREAM, [0, 7.6, -0.1], [w * 2 + 2, 0.7, 0.6]);
      stamp(near, o, u, 0, turn);
    }
    const p = at(BARN.from - 0.5, 0); panels.add(p.x, p.y + 9.9, p.z, p.h, 7.4, 3.06, 'barn'); { const o = new Batch(); for (let i = 0; i < 9; i++) o.ball('#ffd23a', [(i - 4) * 1.15, 8.1, -0.5], 0.24, 6, 4); stamp(bright, o, BARN.from, 0); }
  }
  stamp(near, (b => { FARM.barn(b, 13, 16, 6.4, '#fff4dc'); return b; })(new Batch()), 102, -22, 0); for (const [u, d, r, h] of [[121, -24, 3, 15], [128, -21, 2.6, 12]]) stamp(near, (b => { FARM.silo(b, r, h); return b; })(new Batch()), u, d); stamp(near, trees.bale, 85, -24, 0.5); stamp(near, trees.bale, 86, -27.5, 2); stamp(near, trees.bale, 137, -17, 1);
  { const coats = COATS.map(grazer); for (const [u, d, h, k] of [[66, 18, 1, 0], [78, 21, 2.6, 1], [87, 16, 4, 2], [116, 22, 0.4, 0], [125, 15.5, 5, 1], [136, 17, 3, 2]]) stamp(near, coats[k], u, d, h); stamp(near, new Batch().box('#8a8a90', [0, 0.5, 0], [4, 0.9, 1.3]).box('#9fd6ee', [0, 0.92, 0], [3.7, 0.1, 1]), 112, 15, 0.3); }

  /* ---------- farm three: apples, bales, pumpkins ---------- */
  { const q = isle('orchard'); for (let s = q.up[0][0] + 9; s < q.up[3][0] - 4; s += 9.5) for (let d = -24; d <= 24; d += 8.6) if (d < slide(q.up, s) - 3.4 && d > slide(q.down, s) + 3.4) { const o = new Batch().cyl('#7a5a40', [0, 1.2, 0], 0.4, 2.8, { sides: 6, open: true }).ball('#5f9a40', [0, 4.1, 0], [3, 2.3, 3], 9, 6).ball('#76ad4a', [0.9, 5, 0.5], [2, 1.4, 2], 8, 5); for (let k = 0; k < 9; k++) { const a = k * 2.4; o.ball(k % 4 ? '#e0322a' : '#ffc43a', [Math.cos(a) * 2.75, 3.4 + (k % 3) * 0.7, Math.sin(a) * 2.75], 0.27, 5, 3); } const p = Track.point(s, d); near[sectorOf(s)].stamp(o, p.x, p.y, p.z, rnd(0, TAU), rnd(0.92, 1.1)); } }
  { const q = isle('bales'), s0 = q.up[0][0], big = new Batch(); for (const [c, r, w] of [['#e6c25a', 1.55, 2.9], ['#d0a844', 1, 2.96], ['#eed27a', 0.45, 3.02]]) big.cyl(c, [0, 1.5, 0], r, w, { sides: 14, r: [0, 0, Math.PI / 2] }); const put = (s, d, y, turn) => { const p = Track.point(s, d); near[sectorOf(s)].stamp(big, p.x, p.y + y, p.z, p.h + turn); };
    for (const [u, d, t] of [[2, -47, 1.57], [6, -43.7, 0.75], [6, -50.3, -0.75], [10, -42.2, 0], [10, -51.4, 0], [14, -43.7, -0.75], [14, -50.3, 0.75], [18, -47, 1.57], [8, -47, 0], [12, -47, 0]]) put(s0 + u, d, 0, t); for (const [u, d, t] of [[6.5, -47, 0.6], [10, -45, 0], [10, -49, 0], [13.5, -47, -0.6]]) put(s0 + u, d, 2.5, t); put(s0 + 10, -47, 5, 0.3); }
  { const q = isle('pumpkins'), gourd = r => { const o = new Batch(); for (let i = 0; i < 7; i++) { const a = i * TAU / 7; o.ball(i % 2 ? '#ff8a24' : '#f07a18', [Math.cos(a) * r * 0.42, r * 0.72, Math.sin(a) * r * 0.42], [r * 0.62, r * 0.76, r * 0.62], 7, 6); } return o.cyl('#5a7a34', [0, r * 1.55, 0], r * 0.13, r * 0.5, { top: 0.6, sides: 5, r: [0.2, 0, 0.1] }); }, kinds = [gourd(1), gourd(1.4), gourd(0.7)]; const s0 = q.up[0][0], s1 = q.up[3][0];
    for (let i = 0; i < 90; i++) { const s = rnd(s0 + 5, s1 - 4), hi = slide(q.up, s) - 1.6, lo = slide(q.down, s) + 1.6; if (hi <= lo) continue; const d = rnd(lo, hi), p = Track.point(s, d); if (Math.abs(s - s0 - 33) < 6 && Math.abs(d + 3) < 5) continue; near[sectorOf(s)].stamp(kinds[i % 3], p.x, p.y, p.z, rnd(0, TAU)); }
    const p = Track.point(s0 + 33, -3); near[sectorOf(s0)].stamp(gourd(4), p.x, p.y, p.z, 0); }

  /* ---------- ramps: planks that lie on the very ground that karts drive on, bends and slopes and all ---------- */
  for (const { s, d, long, wide, high, pit } of field.ramps) {
    const o = near[sectorOf(s)], n = 8, y0 = (u, w) => Track.point(s + Math.max(0.01, Math.min(long - 0.02, u)), d + w), deck = i => [-1, 1].map(e => y0(i * long / n, e * wide)), tones = ['#c98f58', '#b97c48'].map(c => new T.Color(c));
    const quad = (a, b, c, e, col) => { const q = o.size, u = [b.x - a.x, b.y - a.y, b.z - a.z], v = [e.x - a.x, e.y - a.y, e.z - a.z], m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m); for (const p of [a, b, c, e]) o.vertex(p.x, p.y, p.z, m[0] / l, m[1] / l, m[2] / l, col); o.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); }, down = (p, y) => ({ ...p, y }), base = u => Track.point(s - 0.5, d).y - 0.8 + (Track.at(s + u).y - Track.at(s).y);
    for (let i = 0; i < n; i++) { const [r0, l0] = deck(i), [r1, l1] = deck(i + 1), raise = p => ({ ...p, y: p.y - 0.015 }); quad(raise(r0), raise(r1), raise(l1), raise(l0), tones[i % 2]);      // the planks, a hair under the wheels
      for (const [a, b, e] of [[r0, r1, 1], [l0, l1, -1]]) { const c = new T.Color('#8a5a3a'); quad(...(e > 0 ? [b, a, down(a, base(i * long / n)), down(b, base((i + 1) * long / n))] : [a, b, down(b, base((i + 1) * long / n)), down(a, base(i * long / n))]), c); beam(o, i % 2 ? '#fffaf0' : '#e23a2e', [a.x, a.y + 0.03, a.z], [b.x, b.y + 0.03, b.z], 0.4, 0.34, 0.03); } }
    const [r, l] = deck(n); quad(l, r, down(r, base(long)), down(l, base(long)), new T.Color('#7d4a2c'));
    for (const e of [-1, 1]) { const p = y0(long, e * (wide + 0.5)), foot = Track.point(s + long + 0.5, d + e * (wide + 0.5)); o.cyl('#fffaf0', [p.x, foot.y + 3.2, p.z], 0.12, 7.4, { sides: 6 }); const f = Track.point(s + long - 0.4, d + e * (wide + 0.5) + 0.85); o.box(e > 0 ? '#ffcf3a' : '#e23a2e', [f.x, foot.y + 6.1, f.z], [1.7, 1.1, 0.08], [0, p.h, 0]); }
    for (let i = 0; i < 14; i++) { const e = i % 2 ? 1 : -1, u = s + long + (i >> 1) * pit[0] / 6, w = d + e * (pit[1] + 0.7), q = Track.point(u, w); if (field.trailEdge(u, w) > 0.6) sector(small, u - along(0)).ball(['#9a9284', '#878076', '#a39a88'][i % 3], [q.x, q.y + 0.05, q.z], [0.7, 0.35, 0.6], 6, 4); }
  }
  // tufts, clover and wild flowers: all that stands where karts drive
  { const tuft = new Batch(); for (let i = 0; i < 5; i++) { const a = i * TAU / 5; tuft.cyl(i % 2 ? '#8fca55' : '#6fae42', [Math.cos(a) * 0.22, 0.4, Math.sin(a) * 0.22], 0.11, 0.95, { top: 0.05, sides: 3, open: true, r: [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4] }); }
    const solid = (s, d) => ISLES.some(q => s > q.up[0][0] - 1 && s < q.up[q.up.length - 1][0] + 1 && d < slide(q.up, s) + 0.8 && d > slide(q.down, s) - 0.8), onRamp = (s, d) => field.ramps.some(r => s > r.s - 1 && s < r.s + r.long + 2 && Math.abs(d - r.d) < r.wide + 1);
    for (let i = 0; i < 1100; i++) { const k = i % 3 ? null : pick(field.knolls), s = k ? k[0] + rnd(-0.8, 0.8) * k[2] : rnd(field.from + 25, field.to - 25), half = Track.at(s).half - 1.5, d = k ? k[1] + rnd(-0.8, 0.8) * k[2] : rnd(-half, half); if (Math.abs(d) > half || field.trailEdge(s, d) < 0.7 || field.mudEdge(s, d) < 0.6 || solid(s, d) || onRamp(s, d)) continue; const p = Track.point(s, d); small[sectorOf(s)].stamp(i % 4 ? tuft : pick([plants.flowers[2], plants.flowers[4], plants.flowers[1]]), p.x, p.y - 0.03, p.z, rnd(0, TAU), i % 4 ? rnd(0.8, 1.5) : rnd(0.8, 1.2)); } }
  // which farm this is
  for (const [u, e, name] of [[22, 1, 'farm0'], [226, -1, 'farm1'], [560, 1, 'farm2'], [6, -1, 'paths']]) { const s = along(u), out = Track.at(s).half + 3.4, p = Track.point(s, e * out), o = new Batch(); for (const x of [-2.4, 2.4]) o.cyl(WOOD, [x, 1.6, 0.2], 0.2, 5, { sides: 6 }); o.box(WOOD, [0, 3.6, 0.12], [6.6, 3.5, 0.2]); near[sectorOf(s)].stamp(o, p.x, p.y, p.z, p.h - e * 0.3); panels.add(p.x, p.y + 3.6, p.z, p.h - e * 0.3, 6.2, 3.1, name); claim(p.x, p.z, 4); }

  /* ---------- gates: two that burst open, and those that let cows and a tractor through ---------- */
  const door = new Batch().box('#8f3226', [0.5, 0.5, 0], [1, 1, 0.05]); for (const [y, h] of [[0.03, 0.06], [0.97, 0.06], [0.5, 0.05]]) door.box(CREAM, [0.5, y, 0], [1, h, 0.09]); for (const x of [0.03, 0.97]) door.box(CREAM, [x, 0.5, 0], [0.06, 1, 0.09]); for (const y of [0.26, 0.74]) for (const e of [-1, 1]) beam(door, CREAM, [0.05, y - 0.2 * e, 0], [0.95, y + 0.2 * e, 0], 0.08, 0.05);
  const leaf = new Batch(); for (const y of [0.1, 0.36, 0.62, 0.9]) leaf.box('#fffaf0', [0.5, y, 0], [1, 0.1, 0.1]); for (const x of [0.02, 0.98]) leaf.box('#e2b04a', [x, 0.5, 0], [0.05, 1, 0.13]); beam(leaf, '#e2b04a', [0.05, 0.08, 0], [0.95, 0.88, 0], 0.1, 0.07);
  const doors = [], leaves = [], post = new Batch().cyl('#8a5a3a', [0, 1.1, 0], 0.32, 3, { sides: 7 }).ball('#fffaf0', [0, 2.7, 0], 0.36, 7, 5);
  /* Two leaves that meet in the middle, hung at a and b, each [u, d]; way: which way they swing. by(race, time) says how far they are open, 0..1 */
  const hang = (list, a, b, tall, way, by) => { const p = at(...a), q = at(...b), long = Math.hypot(q.x - p.x, q.z - p.z) / 2, turn = Math.atan2(-(q.z - p.z), q.x - p.x); for (const [o, h, e] of [[p, turn, 1], [q, turn + Math.PI, -1]]) { list.push({ x: o.x, y: o.y + (tall > 3 ? 0.05 : 0.25), z: o.z, h, long, tall, way: way * e, by }); if (list === leaves) sector(near, a[0]).stamp(post, o.x, o.y, o.z, 0); } };
  const burst = k => (race, time) => { const g = race?.burst?.[k]; if (!g || time > g.until || time < g.hit) return 0; const t = time - g.hit, left = g.until - time; return Math.min(1, t / 0.16) * (1 + 0.12 * Math.exp(-t * 3) * Math.sin(t * 16)) * Math.min(1, left / 0.7); };
  const passing = (u, d, reach, kind) => { const p = at(u, d); let open = 0, before = 0; return (race, time) => { let want = 0; for (const c of race?.traffic || []) if ((kind === 'cow' ? c.cow : c.kind === kind) && Math.hypot(c.x - p.x, c.z - p.z) < reach) want = 1; open += Math.max(-1, Math.min(1, want - open)) * Math.min(1, Math.abs(time - before) * 3); before = time; return open; }; };
  const [first, second] = BURST.map(g => g.s - along(0)); hang(doors, [first, BURST[0].hi], [first, BURST[0].lo], 5.4, 1, burst(0)); hang(leaves, [second, BURST[1].hi], [second, BURST[1].lo], 1.9, 1, burst(1));
  { const mid = (BURST[1].lo + BURST[1].hi) / 2, w = (BURST[1].hi - BURST[1].lo) / 2, o = new Batch(); for (const e of [-1, 1]) o.cyl('#8a5a3a', [e * (w + 0.1), 3.2, 0], 0.36, 7, { sides: 7 }); o.box('#8a5a3a', [0, 6.4, 0], [w * 2 + 2, 0.5, 0.5]).box(WOOD, [0, 5.1, 0.1], [6.2, 2, 0.16]); stamp(near, o, second, mid); const p = at(second, mid); panels.add(p.x, p.y + 5.1, p.z, p.h, 5.9, 1.8, 'push'); }
  hang(leaves, [95.5, 28], [104.5, 28], 1.5, 1, passing(100, 28, 7, 'cow')); { const h = Track.at(along(100)).half + 1.4; hang(leaves, [95.5, h], [104.5, h], 1.5, 1, passing(100, h, 7, 'cow')); }
  for (const u of [668, 681]) for (const e of [1, -1]) { const h = e * (Track.at(along(u)).half + 1.4); hang(leaves, [u - 4.2, h], [u + 4.2, h], 1.6, e, passing(u, h, 11, 'tractor')); }
  const meshes = [[door, doors], [leaf, leaves]].map(([b, list]) => { const o = new T.InstancedMesh(b.geometry(), Kit.toon, list.length); o.castShadow = true; o.frustumCulled = false; group.add(o); return { o, list }; });

  /* ---------- the machines, as coast.js wants its vehicles: facing +z, as big as traffic.js says ---------- */
  const wheel = (P, x, z, r, w) => P.cyl('#26242c', [x, r, z], r, r, w, [0, 0, Math.PI / 2], 14).cyl('#ffcf3a', [x + Math.sign(x) * 0.04, r, z], r * 0.55, r * 0.55, w + 0.06, [0, 0, Math.PI / 2], 10);
  const farmer = (P, y, z, hat = '#e9d3a0') => P.ball('#f2c3a0', [0, y + 0.55, z], 0.34).box('#3f6fa8', [0, y, z], [0.8, 0.8, 0.5], 0.1).cyl(hat, [0, y + 0.8, z], 0.62, 0.62, 0.08, [0, 0, 0], 10).cyl(hat, [0, y + 0.98, z], 0.26, 0.32, 0.34, [0, 0, 0], 9);
  const machines = {
    tractor: { paints: ['#d9402f', '#3f8a4a'], lamps: [1.15, 1.9, 1.9], make(P, c) { P.box(c, [0, 1.45, 1.05], [1.25, 1, 2.7], 0.2).box(c, [0, 1.35, -0.9], [2, 0.7, 1.8], 0.15).box('#3a3a42', [0, 1.5, 2.42], [1, 0.8, 0.1], 0.05).cyl('#4a4650', [0.42, 2.5, 1.5], 0.09, 0.09, 1.3, [0, 0, 0], 7).box(c, [0, 3.7, -0.8], [2.1, 0.2, 2.1], 0.08); for (const x of [-0.9, 0.9]) for (const z of [-1.7, 0.1]) P.box('#3a3a42', [x, 2.7, z], [0.1, 1.9, 0.1], 0.02); farmer(P, 2.3, -0.8); for (const e of [-1, 1]) { wheel(P, e * 1.22, -0.95, 1.15, 0.56); wheel(P, e * 0.95, 1.75, 0.66, 0.4); P.ball('#fff3b0', [e * 0.4, 1.7, 2.45], [0.18, 0.18, 0.08]).box(c, [e * 1.22, 2.36, -0.95], [0.62, 0.12, 1.7], 0.05); } } },
    trailer: { paints: ['#c98a4a'], lamps: [1.35, 1.2, -2.4], make(P, c) { P.box(c, [0, 1.1, -0.1], [2.7, 0.3, 4.6], 0.1).box(c, [0, 1.75, -2.35], [2.7, 1.2, 0.16], 0.05).box(c, [0, 1.75, 2.15], [2.7, 1.2, 0.16], 0.05).box('#3a3a42', [0, 0.85, 2.7], [0.2, 0.2, 1.4], 0.03); for (const [x, y, z] of [[-0.68, 1.75, -1.4], [0.68, 1.75, -1.4], [-0.68, 1.75, 0], [0.68, 1.75, 0], [-0.68, 1.75, 1.35], [0.68, 1.75, 1.35], [0, 2.7, -0.8], [0, 2.7, 0.7]]) P.box('#e8c55a', [x, y, z], [1.28, 0.95, 1.3], 0.16).box('#c9713a', [x, y, z], [1.32, 0.99, 0.1], 0.02); for (const e of [-1, 1]) wheel(P, e * 1.25, -0.6, 0.62, 0.4); } },
    combine: { paints: ['#3f9a4a'], lamps: [1.7, 3.2, 1.6], make(P, c) { P.box(c, [0, 2.6, -1.2], [3.2, 2.4, 5.2], 0.3).box('#ffcf3a', [0, 1.6, -1.2], [3.26, 0.4, 5.24], 0.1).box(c, [0, 4.1, -1.8], [2.8, 0.9, 3], 0.2).box('#e6c25a', [0, 4.55, -1.8], [2.4, 0.3, 2.6], 0.1).box('#8fd3e8', [0, 3.7, 1.7], [2.3, 1.9, 1.6], 0.15).box(c, [0, 4.8, 1.6], [2.6, 0.25, 2.1], 0.1); farmer(P, 3.5, 1.7); P.box('#ffcf3a', [0, 0.95, 3.1], [6.3, 1.2, 0.5], 0.1).box(c, [0, 1.5, 2.6], [1.4, 0.9, 1.4], 0.1).cyl('#c9402f', [0, 1.25, 3.85], 0.12, 0.12, 6.2, [0, 0, Math.PI / 2], 8); for (let i = 0; i < 5; i++) { const a = i * TAU / 5; P.box('#e2553f', [0, 1.25 + Math.sin(a) * 0.68, 3.85 + Math.cos(a) * 0.44], [6.1, 0.12, 0.12], 0.02); } for (const e of [-1, 1]) { wheel(P, e * 1.75, 0.6, 1.15, 0.7); wheel(P, e * 1.35, -3, 0.7, 0.45); P.box('#ffcf3a', [e * 3.1, 1.1, 3.6], [0.16, 1.4, 1.5], 0.05).ball('#fff3b0', [e * 0.9, 4.75, 2.65], [0.2, 0.16, 0.1]); } P.cyl('#4a4650', [1.2, 4.9, -3], 0.12, 0.12, 1, [0, 0, 0], 7); } },
  };

  const ground = meadow(); group.add(ground);
  const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), size = new T.Vector3(), middle = Track.point(along(farm.LONG / 2), 0);
  function update(time, race, lag, focus) {
    const now = race ? Math.max(0, race.time + lag / 60) : 0, seen = !focus || Math.hypot(focus.x - middle.x, focus.z - middle.z) < 640;
    for (const { o, list } of meshes) { o.visible = seen; if (!seen) continue; list.forEach((g, i) => { o.setMatrixAt(i, m.compose(v.set(g.x, g.y, g.z), q.setFromEuler(e.set(0, g.h - g.way * g.by(race, now) * 1.75, 0)), size.set(g.long - 0.06, g.tall, 1.6))); }); o.instanceMatrix.needsUpdate = true; }
  }
  return { machines, update };
};
