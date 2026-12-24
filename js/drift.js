/* What a drift looks like: ink-outlined cartoon sparks, drawn flat like the item effects. Looks only; the rules of drifting are in race.js.

   A wing of flame at each rear wheel, bolts and stars flying off it, and a jagged streak on the road. All of it grows with the charge: small and white,
   then blue (small boost), then orange and red (big boost), with a pop each time the charge steps up. Letting go in time sets off a burst, and the
   streaks and flames stay in that colour while the boost lasts. Rivals show the same with less of it.
   Everything is drawn in two calls: all the shapes, and all the streaks.

   sparks = Drift.create(scene, camera, calm)
   sparks.update(race, views, dt)     after the racers have been posed
   sparks.paying(i)                   racer i is on a boost that a drift earned
   sparks.reset()                     a new race */
{
  const T = THREE, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = k => (Math.random() - 0.5) * k;
  const WING = 0, STAR = 1, BOLT = 2, BURST = 3;
  /* For each charge: height of the wing in metres, bolts and stars a second, their size, width of the streak */
  const LOOK = [{ wing: 1.5, rate: 12, bit: 0.26, streak: 0.17 }, { wing: 2.5, rate: 18, bit: 0.4, streak: 0.31 }, { wing: 3.7, rate: 26, bit: 0.55, streak: 0.48 }];
  /* Four flat tones for each charge, from the heart of the flame outwards */
  const TONES = [['#ffffff', '#ffffff', '#dbe7ff', '#9db4e6'], ['#ffffff', '#a5f4ff', '#1fb6ff', '#1550f0'], ['#ffffff', '#fff04a', '#ff9410', '#f5301a']];
  const tones = { value: TONES.flat().map(c => new T.Color(c)) };
  const INK = 'const vec3 INK = vec3(.006, .005, .021); uniform vec3 tones[12];';

  const shapeSkin = () => new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { tones }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    vertexShader: `attribute vec4 info, more; varying vec2 p; varying vec4 v, w;
      void main(){ p = position.xy; v = info; w = more; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 p; varying vec4 v, w; ${INK}       // v: shape, charge, seed, outline; w: hole, bend
      const vec2 BOLT[6] = vec2[6](vec2(.42, .97), vec2(-.74, -.2), vec2(-.16, -.16), vec2(-.42, -.97), vec2(.74, .2), vec2(.16, .16));
      float hash(float x){ return fract(sin(x * 71.7 + v.z * 9.13) * 437.5); }
      float spike(vec2 q, float reach, float dent, float half_){      // q: along and across one spike. < 0 inside
        vec2 tip = vec2(reach, 0.), low = dent * vec2(cos(half_), sin(half_)), e = normalize(low - tip); return dot(q - tip, vec2(e.y, -e.x)); }
      void main(){
        float d, heat = 0.;
        if (v.x < .5) {                                              // the wing: three fat tongues out of one root, swept over by the wind
          vec2 q = vec2(p.x, (p.y + .86) / 1.8); q.x += w.y * q.y * q.y;
          float a = atan(q.x, q.y), k = clamp(floor(a / .56 + .5), -1., 1.), t = abs(a - k * .56), r = length(q);
          float reach = (1. - .2 * abs(k)) * (.8 + .2 * hash(k + 3.));
          d = max(spike(r * vec2(cos(t), sin(t)), reach, .5, .28), -q.y - .06); heat = .1 * (1. - r);
        } else if (v.x < 1.5) {                                      // a four-pointed glint
          float a = atan(p.x, p.y) / TAU * 4., t = abs(a - floor(a + .5)) * TAU / 4.; d = spike(length(p) * vec2(cos(t), sin(t)), .97, .36, TAU / 8.);
        } else if (v.x < 2.5) {
          d = 9.; float s = 1.;
          for (int i = 0, j = 5; i < 6; j = i, i++) {
            vec2 e = BOLT[j] - BOLT[i], q = p - BOLT[i], b = q - e * clamp(dot(q, e) / dot(e, e), 0., 1.); d = min(d, dot(b, b));
            bvec3 c = bvec3(p.y >= BOLT[i].y, p.y < BOLT[j].y, e.x * q.y > e.y * q.x); if (all(c) || all(not(c))) s = -s;
          }
          d = s * sqrt(d);
        } else {                                                     // a burst that opens from the middle, so that the road shows through at once
          float a = atan(p.x, p.y) / TAU * 14., k = floor(a + .5), t = abs(a - k) * TAU / 14., r = length(p), reach = .97 - .3 * hash(mod(k, 14.));
          d = spike(r * vec2(cos(t), sin(t)), reach, .58, TAU / 28.);
          float jag = w.x * (1. + .16 * (abs(fract(a * .5) - .5) * 4. - 1.)); d = max(d, jag - r);
        }
        float aa = fwidth(d) + .003, line = max(v.w, aa * 1.2), in_ = -d - line + heat; int n = int(v.y + .5) * 4;
        float alpha = 1. - smoothstep(-aa, aa, d); if (alpha < .01) discard;
        vec3 col = tones[n + 3];
        col = mix(col, tones[n + 2], smoothstep(-aa, aa, in_ - .045)); col = mix(col, tones[n + 1], smoothstep(-aa, aa, in_ - .115)); col = mix(col, tones[n], smoothstep(-aa, aa, in_ - .19));
        gl_FragColor = vec4(mix(INK, col, smoothstep(-aa, aa, -d - line)), alpha);
        #include <colorspace_fragment>
      }`.replaceAll('TAU', '6.28318'),
  });
  const streakSkin = () => new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { tones }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6,
    vertexShader: 'attribute vec4 info; varying vec4 v; void main(){ v = info; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec4 v; ${INK}                          // v: across, metres along, charge, half width in metres
      void main(){
        float x = v.x * v.w, saw = fract(v.y * .62 + (v.x > 0. ? .5 : 0.)), edge = v.w * (.5 + .5 * saw), d = abs(x) - edge, aa = fwidth(x) + .004; int n = int(v.z + .5) * 4;
        float alpha = 1. - smoothstep(-aa, aa, d); if (alpha < .01) discard;
        vec3 col = mix(tones[n + 2], tones[n + 1], smoothstep(-aa, aa, v.w * .34 - abs(x))); col = mix(col, tones[n], smoothstep(-aa, aa, v.w * .16 - abs(x)));
        gl_FragColor = vec4(mix(INK, col, smoothstep(-aa, aa, -d - min(.055, v.w * .2))), alpha);
        #include <colorspace_fragment>
      }`,
  });

  function create(scene, camera, calm) {
    const MAX = 260, geo = new T.PlaneGeometry(2, 2), shapes = new T.InstancedMesh(geo, shapeSkin(), MAX);
    const info = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), more = new T.InstancedBufferAttribute(new Float32Array(MAX * 2), 2);
    geo.setAttribute('info', info); geo.setAttribute('more', more);
    shapes.frustumCulled = false; shapes.count = 0; shapes.visible = false; shapes.renderOrder = 2;
    /* Streaks: a strip of points for each rear wheel of each racer, laid down as the wheel goes */
    const RACERS = 9, POINTS = 26, LAST = 0.42, strips = Array.from({ length: RACERS * 2 }, () => ({ points: [], far: 0 }));
    const VERTS = RACERS * 2 * POINTS * 2, ribbon = new T.BufferGeometry(), at = new T.BufferAttribute(new Float32Array(VERTS * 3), 3), tag = new T.BufferAttribute(new Float32Array(VERTS * 4), 4), index = new T.BufferAttribute(new Uint16Array(VERTS * 3), 1);
    ribbon.setAttribute('position', at); ribbon.setAttribute('info', tag); ribbon.setIndex(index); ribbon.setDrawRange(0, 0);
    const streaks = new T.Mesh(ribbon, streakSkin()); streaks.frustumCulled = false; streaks.visible = false; streaks.renderOrder = 1;
    for (const a of [shapes.instanceMatrix, info, more, at, tag, index]) a.setUsage(T.DynamicDrawUsage);
    scene.add(streaks, shapes);
    const send = (a, count) => { a.clearUpdateRanges(); a.addUpdateRange(0, count * a.itemSize); a.needsUpdate = true; };

    const m = new T.Matrix4(), q = new T.Quaternion(), turn = new T.Quaternion(), pos = new T.Vector3(), size = new T.Vector3(), side = new T.Vector3(), up = new T.Vector3(), out = new T.Vector3(), eye = new T.Vector3(), spot = new T.Vector3();
    const Z = new T.Vector3(0, 0, 1), FLAT = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2);
    function put(kind, charge, seed, line, hole = 0, bend = 0) {     // the shape whose place is in m
      const n = shapes.count; if (n >= MAX) return;
      shapes.setMatrixAt(n, m); info.setXYZW(n, kind, charge, seed, line / size.x); more.setXY(n, hole, bend); shapes.count++;
    }
    /* Turned to the camera, with its long side along `up` */
    function along(x, y, z, wide, long, root) {
      up.normalize(); eye.set(camera.position.x - x, camera.position.y - y, camera.position.z - z); side.crossVectors(up, eye);
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize(); out.crossVectors(side, up);
      m.makeBasis(side, up, out); size.set(wide, long, 1); m.scale(size); m.setPosition(x + up.x * long * root, y + up.y * long * root, z + up.z * long * root);
    }

    /* ---------- what flies off ---------- */
    const bits = Array.from({ length: 150 }, () => ({ life: 0 })); let slot = 0;
    function fly(kind, charge, x, y, z, vx, vy, vz, life, s) {
      const b = bits[slot]; slot = (slot + 1) % bits.length;
      b.kind = kind; b.charge = charge; b.x = x; b.y = y; b.z = z; b.vx = vx; b.vy = vy; b.vz = vz; b.life = b.full = life; b.size = s; b.seed = Math.random() * 6; b.on = null;
      return b;
    }
    /* Bursts travel with their racer: flat on the road, or upright behind the kart */
    function burst(charge, view, back, y, life, s, flat, wheel) { const b = fly(BURST, charge, 0, y, 0, 0, 0, 0, life, s); b.on = view; b.back = back; b.flat = flat; b.wheel = wheel; }
    function drawBits(dt) {
      for (const b of bits) {
        if (b.life <= 0 || (b.life -= dt) <= 0) continue;
        const k = 1 - b.life / b.full;
        if (b.kind === BURST) {
          const o = b.on.root, h = o.rotation.y, wide = b.size * (0.35 + 0.65 * (1 - (1 - k) ** 3));
          if (b.wheel) pos.copy(b.wheel); else pos.set(o.position.x - Math.sin(h) * b.back, o.position.y, o.position.z - Math.cos(h) * b.back);
          pos.y += b.y; q.copy(b.flat ? FLAT : camera.quaternion).multiply(turn.setFromAxisAngle(Z, b.seed)); m.compose(pos, q, size.set(wide, wide, wide));
          put(BURST, b.charge, b.seed, 0.075, clamp((k - 0.06) / 0.94, 0, 1) ** 0.6 * 1.05);
          continue;
        }
        b.vy -= 17 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        const s = b.size * Math.min(1, 0.5 + k * 5, (1 - k) * 2.6);
        if ((b.x - camera.position.x) ** 2 + (b.y - camera.position.y) ** 2 + (b.z - camera.position.z) ** 2 < 30) continue;      // never in the player's face
        if (b.kind === STAR) { m.compose(pos.set(b.x, b.y, b.z), q.copy(camera.quaternion).multiply(turn.setFromAxisAngle(Z, b.seed + (calm ? 0 : k * 3))), size.set(s, s, s)); put(STAR, b.charge, 0, 0.09 * s); }
        else { up.set(b.ux, b.uy, b.uz); along(b.x, b.y, b.z, s * 0.8, s * 1.25, 0); put(BOLT, b.charge, 0, 0.09 * size.x); }
      }
    }
    function toss(charge, x, y, z, vx, vy, vz, life, s) {
      return fly(Math.random() < 0.4 ? STAR : BOLT, charge, x, y, z, vx, vy, vz, life * (0.8 + Math.random() * 0.4), s * (0.75 + Math.random() * 0.5));
    }

    /* ---------- racers ---------- */
    const state = Array.from({ length: RACERS }, () => ({ drift: 0, charge: 0, level: 0, pay: 0, due: 0, grow: 0, old: 0, wheels: [new T.Vector3(), new T.Vector3()] }));
    const levelOf = charge => (charge > Race.K.DRIFT_TWO ? 2 : charge > Race.K.DRIFT_ONE ? 1 : 0);
    /* Where the rear wheels meet the road. A bike has one; its sparks come off both sides of it */
    function rear(view) {
      if (view.rear) return view.rear;
      const w = view.car.wheels.filter(w => !w.steer).map(w => w.spin.position), x = Math.max(0.2, ...w.map(p => p.x)), z = Math.min(...w.map(p => p.z));
      return (view.rear = { x, z });
    }
    function racer(r, view, i, dt, tick) {
      const s = state[i], p = view.root.position, mine = r.isPlayer, away = Math.hypot(p.x - camera.position.x, p.z - camera.position.z), K = Race.K;
      if (s.drift && !r.drift && !r.input.drift && r.spin <= 0 && r.stun <= 0 && s.charge > K.DRIFT_ONE && r.boost > 0) { s.level = levelOf(s.charge); s.pay = r.boost; s.fresh = true; }
      const before = s.drift ? levelOf(s.charge) : -1; s.drift = r.drift; s.charge = r.charge;
      s.pay = r.boost > 0 && r.spin <= 0 && !r.drift ? s.pay - dt : 0;
      if (r.drift) s.level = levelOf(r.charge);
      const on = r.drift || s.pay > 0, a = strips[i * 2], b = strips[i * 2 + 1];
      if (!on || away > 90) { s.due = s.grow = 0; a.open = b.open = false; s.fresh = false; return; }

      const { x, z } = rear(view), ground = Track.rise(r.s, r.d) + Track.at(r.s).y, air = r.vy > 1 || p.y > ground + 0.25 || view.tilt.position.y > 0.2;
      const slide = view.tilt.rotation.y, c = Math.cos(slide), n = Math.sin(slide), h = r.h, fx = Math.sin(h), fz = Math.cos(h), look = LOOK[s.level], big = mine ? 1 : 0.8;
      for (const k of [0, 1]) { const wx = k ? -x : x; view.root.localToWorld(s.wheels[k].set(wx * c + z * n, 0.05, z * c - wx * n)); }
      s.grow = air ? 0 : Math.min(1, s.grow + dt * 9);

      const step = r.drift && before >= 0 && s.level > before;
      if (step) { s.grow = 1.45; if (away < 60) for (const w of s.wheels) burst(s.level, view, 0, 0.45, 0.3, (s.level === 2 ? 1.7 : 1.25) * big, false, w); }
      if (s.grow > 1) s.grow = Math.max(1, s.grow - dt * 2.6);
      if (s.fresh) {                                                 // the payoff
        s.fresh = false; const two = s.level === 2;
        if (away < 60) burst(s.level, view, -0.6, 1.1, two ? 0.36 : 0.28, (two ? 3.1 : 2.3) * big, false);      // stands behind the kart as the player sees it, so that the driver stays in view
        burst(s.level, view, 1.2, 0.1, two ? 0.46 : 0.38, (two ? 5.2 : 3.7) * big, true);
        for (let j = 0, count = Math.round((two ? 12 : 8) * (mine ? 1 : 0.4) * (calm ? 0.5 : 1)); j < count; j++) {
          const t = j / count * TAU, f = (two ? 11 : 8) * (0.7 + Math.random() * 0.5), sx = Math.cos(t) * f, u = Math.abs(Math.sin(t)) * f * 0.7;
          shoot(s.level, p.x - fx * 1.4 + fz * Math.cos(t) * 1.2, p.y + 0.5, p.z - fz * 1.4 - fx * Math.cos(t) * 1.2, fz * sx, 2 + u, -fx * sx, r, look.bit * 1.25 * big, 0.55);
        }
      }

      /* the wings: the outer wheel's is the taller one, and on a boost both stream backwards */
      const outer = r.drift > 0 ? 1 : 0, last = s.pay > 0 ? clamp(s.pay * 4, 0, 1) : 1;
      if (!air) for (const k of [0, 1]) {
        const w = s.wheels[k], away_ = k ? -1 : 1, lead = !r.drift || k === outer, tall = look.wing * (lead ? 1 : 0.68) * s.grow * last * big * (s.pay > 0 ? 0.85 : 1);
        const wide = r.drift ? (lead ? 1.05 : 0.75) : 0.45, back = r.drift ? 0.5 : 1;
        up.set(fz * away_ * wide - fx * back, 0.8, -fx * away_ * wide - fz * back);
        along(w.x, w.y, w.z, tall * 0.62, tall * 0.6, 0.82);
        put(WING, s.level, (tick * 1.7 + k * 5 + i * 3) % 23, 0.045, 0, 0.2 * away_ * (side.x * fz - side.z * fx > 0 ? 1 : -1));
        s.due += dt * look.rate * (lead ? 0.65 : 0.35) * (mine ? 1 : away < 45 ? 0.35 : 0) * (calm ? 0.4 : 1);
        for (; s.due >= 1; s.due--) { const f = 3 + 4 * Math.random() + 2 * s.level; shoot(s.level, w.x, w.y + 0.25, w.z, up.x * f, 3 + Math.random() * 4 + s.level, up.z * f, r, look.bit * big, 0.42); }
      }

      for (const [k, strip] of [a, b].entries()) {                   // the streaks
        if (air) { strip.open = false; continue; }
        const w = s.wheels[k], head = strip.points[0], width = look.streak * (r.drift && k !== outer ? 0.7 : 1) * (x < 0.4 ? 0.8 : 1) * big;
        const gone = head ? Math.hypot(w.x - head.x, w.z - head.z) : 0;
        if (!strip.open || gone > 6) { strip.points.unshift({ x: w.x, y: w.y, z: w.z, sx: fz, sz: -fx, far: strip.far, level: s.level, width: 0, life: 0 }); strip.open = true; }      // width 0: a gap to the one before
        else if (gone > 1) strip.points.unshift({ x: w.x, y: w.y, z: w.z, sx: (w.z - head.z) / gone, sz: -(w.x - head.x) / gone, far: strip.far += gone, level: s.level, width, life: LAST });
        if (strip.points.length > POINTS - 1) strip.points.length = POINTS - 1;
        strip.tip = { x: w.x, y: w.y, z: w.z, width, level: s.level };
      }
    }
    function shoot(charge, x, y, z, vx, vy, vz, r, s, life) {        // carried along by most of the racer's speed, or they would be behind the camera at once
      const b = toss(charge, x, y, z, vx + Math.sin(r.vh) * r.v * 0.8 + rnd(2), vy, vz + Math.cos(r.vh) * r.v * 0.8 + rnd(2), life, s); b.ux = vx; b.uy = vy; b.uz = vz;
    }

    function drawStreaks(dt) {
      let v = 0, n = 0;
      const pair = (o, sx, sz, far, width, level) => { for (const e of [1, -1]) { at.setXYZ(v, o.x + sx * width * e, o.y, o.z + sz * width * e); tag.setXYZW(v, e, far, level, width); v++; } };
      const join = () => { index.array.set([v - 4, v - 3, v - 2, v - 2, v - 3, v - 1], n); n += 6; };
      for (const strip of strips) {
        const list = strip.points; if (!list.length) { strip.tip = null; continue; }
        for (const o of list) o.life -= dt;
        while (list.length && list.at(-1).life <= 0 && !(strip.open && list.length === 1)) list.pop();
        let linked = false; const { tip } = strip, head = list[0];
        if (strip.open && tip && head) { const l = Math.hypot(tip.x - head.x, tip.z - head.z); if (l > 0.02) { pair(tip, (tip.z - head.z) / l, -(tip.x - head.x) / l, strip.far + l, tip.width, tip.level); linked = true; } }
        for (const o of list) {
          const first = !o.width, w = first ? 0.02 : o.width * Math.sqrt(clamp(o.life / LAST, 0, 1));
          pair(o, o.sx, o.sz, o.far, w, o.level); if (linked) join(); linked = !first;
        }
      }
      ribbon.setDrawRange(0, n); streaks.visible = n > 0;
      if (n) { send(at, v); send(tag, v); send(index, n); }
    }

    let clock = 0;
    return {
      update(race, views, dt) {
        clock += dt; shapes.count = 0;
        const tick = Math.floor(clock * (calm ? 5 : 15));            // the flames change shape fifteen times a second, like drawn animation
        if (race.running && views.length === race.racers.length) race.racers.forEach((r, i) => { if (i < RACERS) racer(r, views[i], i, dt, tick); });
        drawStreaks(dt); drawBits(dt);
        if (shapes.visible = shapes.count > 0) { send(shapes.instanceMatrix, shapes.count); send(info, shapes.count); send(more, shapes.count); }
      },
      paying: i => state[i]?.pay > 0,
      reset() {
        for (const b of bits) b.life = 0;
        for (const s of strips) { s.points.length = 0; s.open = false; s.tip = null; }
        for (const s of state) { s.drift = s.charge = s.pay = s.due = s.grow = s.level = 0; s.fresh = false; }
      },
    };
  }

  globalThis.Drift = { create };
}
