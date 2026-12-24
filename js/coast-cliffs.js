/* The old cliff road of Pelican Coast, drawn: the trestle over the first cove with its two gaps, and the boulders. coast.js draws everything else and calls
   CoastCliffs.draw() at the end. Where it all is comes from coast-track.js. The trestle is a few merged meshes, the boulders one instanced mesh. */
globalThis.CoastCliffs = (() => {
  const RAILS = '#fff0d8', POSTS = '#8a5a3c', LEGS = '#7a4f40', STONE = ['#b9775f', '#c98f6c', '#a9685a'];

  function draw({ group, land, renderer, Track }) {
    const T = THREE, { GAPS, WIDE, middle } = Track.trestle, { pts, alley } = Track, { at: SLIDES, radius } = Track.boulders, { Batch, shape, canvas, texture, fitText, lerp, decal, beam } = World.tools;
    let seed = 77; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; }, pick = list => list[Math.floor(rnd() * list.length)];
    const still = [], keep = (mesh, reach) => { mesh.geometry.computeBoundingSphere(); group.add(mesh); still.push([mesh, reach]); };
    const wood = new Batch(), lit = new Batch();
    const geometry = ({ pos, uv, nor, idx }) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); if (nor) g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g; };

    /* ---------- signs on two posts ---------- */
    const SIGNS = [['OLD CLIFF ROAD', 'closed since 1962, mostly', '#8a5a3c'], ['ROCKS AHEAD', 'they have right of way', '#d9822b']], faces = { pos: [], uv: [], idx: [] };
    function board(n, s, d, w, turn, y) {
      const o = new Batch(), p = Track.point(s, d), h = p.h + turn, rx = -Math.cos(h) * w / 2, rz = Math.sin(h) * w / 2, b = faces.pos.length / 3, x = p.x - Math.sin(h) * 0.1, z = p.z - Math.cos(h) * 0.1;
      for (const e of [-1, 1]) o.cyl(POSTS, [e * w * 0.38, y / 2 - 0.6, 0.25], 0.16, y + w / 2, { sides: 6 });
      o.box('#fff6e4', [0, y, 0.1], [w + 0.3, w / 2 + 0.3, 0.16]); wood.stamp(o, p.x, p.y, p.z, h);
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { faces.pos.push(x + rx * u, p.y + y + v * w / 4, z + rz * u); faces.uv.push(n / 2 + (u > 0 ? 0.498 : 0.002), v > 0 ? 0.99 : 0.01); }
      faces.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    board(0, 488, Track.at(488).half + 5, 7, 0.1, 5);
    for (const s of [770, 1398]) board(1, s, -Track.at(s).half - 3, 6, 0.25, 4.2);
    const print = texture(canvas(1024, 256, g => {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      SIGNS.forEach(([title, line, c], i) => { const x = i * 512; g.fillStyle = '#fff6e4'; g.fillRect(x, 0, 512, 256); g.fillStyle = c; g.fillRect(x + 12, 12, 488, 232); g.fillStyle = '#ffffff'; fitText(g, title, x + 256, 98, 84, 450); g.fillStyle = '#fff3a0'; fitText(g, line, x + 256, 184, 46, 440); });
    }), renderer);
    group.add(new T.Mesh(geometry(faces), new T.MeshBasicMaterial({ map: print, color: '#f4e2dc' })));

    /* ---------- the trestle: planks, a striped edge at the gaps, rails, legs down to the sea or the rock ---------- */
    const apart = s => { const { i } = Track.at(s); return alley.d[i] === alley.d[i] && alley.apart(i); };       // with a wall on both sides
    const [span] = alley.spans, out = pts.filter(p => p.s > span.from + 2 && p.s < span.to - 2 && middle(p.s) + WIDE > p.half), runs = [];
    let from = out[0].s; for (const g of GAPS) { runs.push([from, g.lip]); from = g.far; } runs.push([from, out[out.length - 1].s]);
    function deck(list, material, lift, tile) {
      const o = { pos: [], nor: [], uv: [], idx: [] };
      for (const [s0, s1] of list) {
        const rows = Math.max(1, Math.ceil((s1 - s0) / 2)), base = o.pos.length / 3;
        for (let r = 0; r <= rows; r++) { const s = lerp(s0, s1, r / rows); for (let k = 0; k <= 2; k++) { const p = Track.point(s, middle(s) + WIDE * (1 - k)); o.pos.push(p.x, p.y + lift, p.z); o.nor.push(0, 1, 0); o.uv.push(k / 2, tile ? s / tile : r / rows); if (r && k) { const q = base + r * 3 + k; o.idx.push(q - 4, q - 3, q - 1, q - 1, q - 3, q); } } }
      }
      const m = new T.Mesh(geometry(o), material); m.receiveShadow = true; return m;
    }
    const planks = texture(canvas(512, 512, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = ['#b98a62', '#a87a55', '#c4966c', '#9f7350'][(i * 7) % 4]; g.fillRect(0, i * h / 16, w, h / 16); g.fillStyle = '#6b4438'; g.fillRect(0, i * h / 16, w, 3); for (const x of [40, w - 46]) g.fillRect(x, (i + 0.4) * h / 16, 6, 6); } }), renderer, true);
    const stripes = texture(canvas(512, 64, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#ffcf3a' : '#d8344a'; g.fillRect(i * w / 16, 0, w / 16 + 1, h); } }), renderer);
    keep(deck(runs.map(([a, b]) => [a + 0.01, b]), new T.MeshLambertMaterial({ map: planks }), 0.02, 12), 600);
    keep(deck(GAPS.flatMap(g => [[g.lip - 1.8, g.lip], [g.far + 0.01, g.far + 1.8]]), new T.MeshLambertMaterial({ map: stripes, ...decal }), 0.05), 400);
    for (const [s0, s1] of runs) for (let s = s0; s < s1 - 0.5; s += 4) {
      const end = Math.min(s1, s + 4), at = (q, d, y) => { const p = Track.point(Math.min(q, s1 - 0.01), d); return [p.x, p.y + y, p.z]; };
      for (const e of [-1, 1]) {
        if (e < 0 && !(apart(s) && apart(end))) continue;
        const a = middle(s) + e * (WIDE + 0.15), b = middle(end) + e * (WIDE + 0.15);
        beam(wood, RAILS, at(s + 0.02, a, 1), at(end, b, 1), 0.2, 0.3); beam(wood, RAILS, at(s + 0.02, a, 0.5), at(end, b, 0.5), 0.14, 0.2); wood.box(RAILS, at(s + 0.02, a, 0.45), [0.28, 1.3, 0.28]);
      }
      if (apart(s)) beam(wood, POSTS, at(s + 0.02, middle(s), -0.45), at(end, middle(end), -0.45), WIDE * 2, 0.7, 0.1);
    }
    function legs(s) {
      if (!apart(s)) return;
      const m = middle(s), y = Track.point(s, m).y; let last = null;
      for (const e of [-1, 1]) {
        const t = Track.point(s, m + e * 3.6), f = Track.point(s, m + e * 6.4), foot = Math.max(-7, land.y(f.x, f.z) - 1); if (y - foot < 3) return;
        const on = u => [lerp(t.x, f.x, u), lerp(y - 0.8, foot, u), lerp(t.z, f.z, u)]; beam(wood, LEGS, on(0), on(1), 0.7, 0.7);
        if (last) for (let k = 0; k < 3; k++) { beam(wood, LEGS, last(k / 3 + 0.02), on((k + 1) / 3), 0.3, 0.3); beam(wood, LEGS, last((k + 1) / 3), on((k + 1) / 3), 0.35, 0.35); }
        last = on;
      }
    }
    for (const [s0, s1] of runs) { const n = Math.max(1, Math.round((s1 - s0) / 13)); for (let i = 0; i <= n; i++) legs(lerp(s0 + 1, s1 - 1, i / n)); }
    for (const g of GAPS) for (const s of [g.lip - 1, g.far + 1]) for (const e of [-1, 1]) { const p = Track.point(s, middle(s) + e * (WIDE + 0.4)); wood.cyl(POSTS, [p.x, p.y + 1.4, p.z], 0.35, 3.4, { sides: 7 }); lit.ball('#ff7a4a', [p.x, p.y + 3.4, p.z], 0.45, 8, 6); }

    /* ---------- boulders, and the rubble where they come down. A boulder is as big as coast-track.js says, all the way round ---------- */
    const rock = shape('coastrock', () => {
      const g = new T.IcosahedronGeometry(1, 1), P = g.attributes.position;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + 0.07 * Math.sin(x * 7 + y * 5) + 0.05 * Math.sin(z * 9 + x * 3); P.setXYZ(i, x * k, y * k, z * k); }
      g.computeVertexNormals(); g.setIndex([...Array(P.count).keys()]); return g;
    });
    for (const s of SLIDES) for (let i = 0; i < 9; i++) { const p = Track.point(s + rnd(-4, 4), -Track.at(s).half - rnd(1.8, 7)), r = rnd(0.3, 1); wood.add(rock, pick(STONE), [p.x, Math.max(p.y, land.y(p.x, p.z)) + r * 0.3, p.z], [i, i * 2, 0], r); }
    const m4 = new T.Matrix4(), turn = new T.Quaternion(), euler = new T.Euler(0, 0, 0, 'YXZ'), one = new T.Vector3(1, 1, 1), spot = new T.Vector3(), none = new T.Matrix4().makeScale(0, 0, 0), where = {}, NEAR = 420;
    const rolling = new T.InstancedMesh(new Batch().add(rock, STONE[0], [0, 0, 0], [0, 0, 0], radius).geometry(), Kit.toon, SLIDES.length);
    SLIDES.forEach((_, i) => rolling.setColorAt(i, new T.Color(['#ffffff', '#ffe6d6', '#f3d9cf'][i % 3]))); rolling.castShadow = true; rolling.frustumCulled = false; group.add(rolling);

    { const m = wood.mesh(Kit.toon, true); m.receiveShadow = false; keep(m, 700); keep(lit.mesh(new T.MeshBasicMaterial({ vertexColors: true }), false), 500); }

    return (race, lag, focus) => {
      const f = focus || pts[0]; for (const [m, reach] of still) { const { center: c, radius: r } = m.geometry.boundingSphere; m.visible = Math.hypot(c.x - f.x, c.z - f.z) < r + reach; }
      const list = (race?.traffic || []).filter(c => c.kind === 'boulder'); let seen = false;
      SLIDES.forEach((_, i) => {
        const c = list[i], p = c && Traffic.put(c, Math.max(0, race.time + lag / 60), where), there = p && p.speed > 0 && Math.hypot(p.x - f.x, p.z - f.z) < NEAR;
        if (there) { euler.set(p.rolled, p.h, 0); m4.compose(spot.set(p.x, p.y + radius + (c.hop > 0 ? 3.4 * Math.sin(c.hop / Highway.HOP * Math.PI) : 0), p.z), turn.setFromEuler(euler), one); seen = true; }
        rolling.setMatrixAt(i, there ? m4 : none);
      });
      if (rolling.visible = seen) rolling.instanceMatrix.needsUpdate = true;
    };
  }
  return { draw };
})();
