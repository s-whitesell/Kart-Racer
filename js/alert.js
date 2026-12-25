/* Warning for whatever has been fired at the player from behind, and for star riders catching up: which ones matter (no rendering), and the marker behind the kart */
{
  const ARC = Math.PI / 12, SOON = 2.6, STAR = 3;                         // the marker keeps within 15 degrees either side of straight back; seconds ahead that count, for shots and for star riders
  const { mod } = Track, wrap = Track.wrapAngle;
  let L; Track.follow(t => { L = t.L; });
  const ahead = (s, from) => { const g = mod(s - from, L); return g > L / 2 ? g - L : g; };

  /* Shots and star riders coming from behind that could reach the player: [{ id, kind, time, angle }], soonest first. time: seconds until it is there;
     angle: where it comes from, measured from straight behind, positive to the left. seen: ids already warned about, which are let go less easily */
  function threats(race, me, seen = new Set()) {
    const list = [];
    if (!me || me.star > 0 || race.over) return list;
    const sin = Math.sin(me.vh), cos = Math.cos(me.vh), vx = sin * me.v, vz = cos * me.v, K = Race.K;
    const add = (it, time, x, z) => { const dx = x - me.x, dz = z - me.z, back = -(dx * sin + dz * cos), left = dx * cos - dz * sin; list.push({ id: it.id, kind: it.kind, time, angle: Math.atan2(left, Math.max(0.1, back)) }); };
    for (const it of race.items) {
      if (it.kind === 'banana' || it.owner === me.id) continue;
      const slack = seen.has(it.id) ? 1.6 : 1;
      if (it.kind === 'lob') {                                   // judged by where it lands
        const time = it.fly - it.age; if (ahead(it.from.s, me.s) > 0 || time <= 0) continue;
        const x = me.x + vx * time, z = me.z + vz * time, gap = ahead(it.to.s, me.s) - me.v * time, straight = Math.hypot(it.to.x - x, it.to.z - z);
        if (Math.min(straight, Math.hypot(gap, it.to.d - me.d)) < (K.BLAST + 3.5) * slack) add(it, time, it.from.x, it.from.z);
        continue;
      }
      const dx = it.x - me.x, dz = it.z - me.z, dist = Math.hypot(dx, dz);
      if (dx * sin + dz * cos > 0 || dist > 150) continue;        // already alongside, or gone past
      const wx = it.vx - vx, wz = it.vz - vz, closing = -(dx * wx + dz * wz) / (dist || 1); if (closing < 2) continue;
      const time = -(dx * wx + dz * wz) / (wx * wx + wz * wz), miss = Math.hypot(dx + wx * time, dz + wz * time);
      let left = it.life;
      if (it.kind === 'ball') { left = it.fly - it.t; for (let n = it.hop + 1; n < K.HOPS.length; n++) left += K.HOPS[n][0]; }
      if (time > SOON * slack || time > left + 0.15 || miss > (it.kind === 'ball' ? 5 : 4) * slack && dist > 16) continue;
      add(it, time, it.x, it.z);
    }
    for (const o of race.racers) {                               // a star rider steers, so anywhere near this lane counts
      if (o === me || !(o.star > 0)) continue;
      const id = 'star' + o.id, known = seen.has(id), gap = -ahead(o.s, me.s), closing = o.v * Math.cos(wrap(o.vh - me.vh)) - me.v, dx = o.x - me.x, dz = o.z - me.z;
      if (gap <= 0 || dx * sin + dz * cos > 0 || Math.abs(o.y - me.y) > 5 || Math.hypot(dx, dz) > gap + 20 || Math.abs(o.d - me.d) > (known ? 11 : 8)) continue;
      const time = Math.max(0, gap - 2.7) / Math.max(1, closing);
      if (closing < (known ? -2 : 0.5) || time > (known ? STAR + 0.8 : STAR) && gap > (known ? 14 : 10) || time > o.star && gap > 6) continue;
      add({ id, kind: o.radiant ? 'goldstar' : 'star' }, Math.min(time, STAR), o.x, o.z);
    }
    return list.sort((a, b) => a.time - b.time);
  }

  const RIM = { rocket: '#2f7bff', lob: '#ff3b30', ball: '#2b3040', star: '#b43cff', goldstar: '#ffa800' }, RAINBOW = ['#ff3b4a', '#ff9a1f', '#3ddc6a', '#35b8ff', '#b43cff'];
  function sign(color, rainbow) {                                         // a road-sign triangle with the colour of what is coming
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), tri = () => { g.beginPath(); g.moveTo(64, 18); g.lineTo(114, 106); g.lineTo(14, 106); g.closePath(); };
    if (rainbow) { color = g.createLinearGradient(14, 0, 114, 0); RAINBOW.forEach((c, i) => color.addColorStop(i / 4, c)); }
    g.lineJoin = 'round'; tri(); g.lineWidth = 26; g.strokeStyle = '#ffffff'; g.stroke(); g.lineWidth = 17; g.strokeStyle = color; g.stroke(); g.fillStyle = '#ffd21f'; g.fill();
    g.strokeStyle = g.fillStyle = '#14233b'; g.lineCap = 'round'; g.lineWidth = 13; g.beginPath(); g.moveTo(64, 50); g.lineTo(64, 74); g.stroke(); g.beginPath(); g.arc(64, 94, 7.5, 0, 7); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  /* A golden star rider gets a sign like no other: the star itself, big, over turning rays of light */
  const picture = draw => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.lineJoin = g.lineCap = 'round'; draw(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const starSign = () => picture(g => {
    const gold = g.createLinearGradient(0, 14, 0, 116); [[0, '#fff6b0'], [0.45, '#ffd21f'], [1, '#ff9d00']].forEach(s => gold.addColorStop(...s));
    g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? 28 : 50; g.lineTo(64 + Math.sin(a) * r, 67 - Math.cos(a) * r); } g.closePath();
    for (const [w, color] of [[24, '#14233b'], [13, '#ffffff']]) { g.lineWidth = w; g.strokeStyle = color; g.stroke(); }
    g.fillStyle = gold; g.fill(); g.strokeStyle = g.fillStyle = '#14233b'; g.lineWidth = 12; g.beginPath(); g.moveTo(64, 45); g.lineTo(64, 68); g.stroke(); g.beginPath(); g.arc(64, 87, 7, 0, 7); g.fill();
  });
  const rays = () => picture(g => {
    const light = g.createRadialGradient(64, 64, 16, 64, 64, 64); [[0, 'rgba(255,240,150,1)'], [0.6, 'rgba(255,200,40,.85)'], [1, 'rgba(255,170,0,0)']].forEach(s => light.addColorStop(...s));
    g.fillStyle = light; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; g.beginPath(); g.moveTo(64, 64); g.arc(64, 64, 64, a - 0.17, a + 0.17); g.fill(); }
    g.globalAlpha = 0.35; g.fillRect(0, 0, 128, 128);
  });
  function create(scene) {
    const look = { depthTest: false, depthWrite: false, transparent: true, fog: false, toneMapped: false }, signs = {};
    for (const k in RIM) signs[k] = k === 'goldstar' ? starSign() : sign(RIM[k], k === 'star');
    const shine = rays();
    // a cursor-like dart, so that it is plain which end is the point
    const dart = g => { const s = new THREE.Shape(); s.moveTo(0, 1.45 + g * 3); s.lineTo(0.72 + g * 1.3, -0.6 - g * 1.4); s.lineTo(0, -0.12 - g); s.lineTo(-0.72 - g * 1.3, -0.6 - g * 1.4); s.closePath(); return new THREE.ShapeGeometry(s).rotateX(Math.PI / 2); };
    const inner = dart(0), outer = dart(0.1), marks = [0, 1].map(() => {
      const root = new THREE.Group(), face = new THREE.Sprite(new THREE.SpriteMaterial({ ...look, map: signs.rocket })), arrow = new THREE.Group(), halo = new THREE.Sprite(new THREE.SpriteMaterial({ ...look, map: shine }));
      const edge = new THREE.Mesh(outer, new THREE.MeshBasicMaterial({ ...look, color: '#ffffff', side: 2 })), fill = new THREE.Mesh(inner, new THREE.MeshBasicMaterial({ ...look, color: RIM.rocket, side: 2 }));
      edge.renderOrder = 60; fill.renderOrder = 61; face.renderOrder = 62; halo.renderOrder = 59; arrow.add(edge, fill); root.add(halo, arrow, face); root.visible = false; scene.add(root);
      return { root, face, halo, arrow, fill, id: null, angle: 0, age: 0 };
    });
    const seen = new Set();
    /* at: where the kart is drawn. Returns how pressing the nearest shot is, 0 to 1, or null */
    function update(race, me, at, dt, t, show, calm) {
      const list = show ? threats(race, me, seen) : [];
      seen.clear(); for (const q of list) seen.add(q.id);
      const turn = q => Math.max(-ARC, Math.min(ARC, q.angle * 1.8)), first = list[0], second = list.find(q => q !== first && Math.abs(turn(q) - turn(first)) > ARC * 0.9);
      [first, second].forEach((q, i) => {
        const m = marks[i];
        if (!q) { m.root.visible = false; m.id = null; return; }
        if (m.id !== q.id) { m.id = q.id; m.age = 0; m.angle = turn(q); m.point = q.angle; m.face.material.map = signs[q.kind]; m.fill.material.color.set(RIM[q.kind]); m.halo.visible = q.kind === 'goldstar'; }
        m.age += dt; const k = 1 - Math.exp(-12 * dt); m.angle += (turn(q) - m.angle) * k; m.point += (q.angle - m.point) * k;
        const close = Math.max(0, 1 - q.time / SOON), back = me.vh + Math.PI, pop = Math.min(1, m.age / 0.12), beat = calm ? 0 : 0.09 * Math.sin(t * (11 + 14 * close));
        const a = back + m.angle * -1, r = 2.3;
        m.root.visible = true; m.root.position.set(at.x + Math.sin(a) * r, at.y, at.z + Math.cos(a) * r);
        const size = (m.halo.visible ? 1.6 : 1.15) * pop * (1 + 0.2 * close + beat);
        m.face.position.y = m.halo.position.y = m.halo.visible ? 1.35 : 1.15; m.face.scale.setScalar(size); m.halo.scale.setScalar(size * 1.5); m.halo.material.rotation = calm ? 0 : t * 1.4;
        m.arrow.position.y = 0.4; m.arrow.rotation.y = back - Math.max(-1, Math.min(1, m.point)); m.arrow.scale.setScalar(0.72 * pop);
        m.arrow.children.forEach(o => { o.position.z = 0.55; });
      });
      return first ? Math.max(0, 1 - first.time / SOON) : null;
    }
    return { update, blind() { for (const m of marks) m.root.visible = false; }, hide() { for (const m of marks) { m.root.visible = false; m.id = null; } seen.clear(); } };
  }
  globalThis.Alert = { threats, create, ARC };
}
