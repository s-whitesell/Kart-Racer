/* Race rules and driving: fixed 60 Hz steps, no rendering, so it can be tested (and rivals trained) on its own. */
{
  const { L, HALF, pads, at, point, project, wrapAngle, mod } = Track;
  const LAPS = 3, DT = 1 / 60, RADIUS = 1.35, LIMIT = HALF - 1.3;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* Tuning (metres, seconds, m/s), exported as Race.K */
  const K = {
    DRAFT_NEAR: 2.5, DRAFT_FAR: 17, DRAFT_SIDE: 1.9, DRAFT_ANGLE: 0.4, DRAFT_MIN: 22, DRAFT_UP: 0.6, DRAFT_DOWN: 0.25, DRAFT_TOP: 0.12, DRAFT_PULL: 0.8,
    KNOCK: 1.15, KNOCK_MAX: 13, KNOCK_FADE: 6, SOLID: 6.5, STUN_MIN: 0.3, STUN_MAX: 0.8, STUN_REST: 0.9, STUN_STEER: 0.35, STUN_YAW: 0.55,
    RAIL_GRACE: 0.2, RAIL_TOP: 34, RAIL_STEEP: 0.5,
    SPIN: 1.2, SPIN_SPEED: 8, SAFE: 2,
    ROWS: [265, 560, 830, 1240, 1570], LANES: [-10, -5, 0, 5, 10], BOX_R: 1.9, BOX_WAIT: 2.5, ROLL: 0.9, BRAKE_GRACE: 0.2,
    LOB: 0.7, LOB_AHEAD: 24, LOB_HIGH: 3, DROP: 0.3, DROP_BACK: 4, BANANA_R: 1.7, BANANA_D: 13, BANANA_CAP: 24, LOW: 0.8, OWN_GRACE: 0.5, LOB_GRACE: 1.6,
    ROCKET: 82, ROCKET_R: 1.8, ROCKET_D: 14.3, ROCKET_LIFE: 6, ROCKET_START: 2.5,
  };
  const BOXES = K.ROWS.flatMap(s => K.LANES.map(d => { const p = point(s, d); return { s, d, x: p.x, y: p.y, z: p.z, h: p.h, wait: 0 }; }));

  const driven = r => !r.isPlayer || !!r.auto;                    // steered by the computer

  /* Things for the renderer to show. Capped, because simulations never drain the list. */
  function fx(race, type, o, id, power) {
    if (race.fx.length >= 64) race.fx.shift();
    race.fx.push({ type, x: o.x, y: o.y, z: o.z, id, power });
  }

  /* entries: [{character, vehicle, stats:{speed,accel,handling,weight}, isPlayer}] in grid order */
  function create(entries, rand = Math.random, { items = true } = {}) {
    const racers = entries.map((e, i) => {
      const back = 9 + Math.floor(i / 3) * 7.5 + (i % 3) * 2, p = point(-back, 7 - (i % 3) * 7);
      const pr = project(p.x, p.z);
      const r = {
        ...e, id: i, x: p.x, z: p.z, y: pr.y, h: p.h, vh: p.h, v: 0, idx: pr.i, s: pr.s, d: pr.d,
        progress: pr.s - L,        // signed distance raced; negative until the start line is crossed
        laps: 0, finishTime: null, steer: 0, boost: 0, drift: 0, charge: 0, hop: 0, bump: 0, wrong: 0, help: false,
        draft: 0, draftFrom: -1, kx: 0, kz: 0, stun: 0, steady: 0, yaw: 0, rail: 0,
        spin: 0, spinDir: 1, safe: 0, held: null, roll: 0, pressed: false, braking: false, grace: 0,
        input: { steer: 0, gas: false, brake: false, drift: false, item: false, back: false },
        ai: { mind: e.mind, tick: i },
      };
      r.px = r.x; r.pz = r.z; r.py = r.y; r.ph = r.h;
      return r;
    });
    return {
      racers, time: 0, running: false, over: false, result: null, player: racers.find(r => r.isPlayer), rand, events: [],
      boxes: items ? BOXES.map(b => ({ ...b })) : [], items: [], nextItem: 0, fx: [],
    };
  }

  /* Live order: finishers by finishing time, then everyone else by total distance raced (laps included). */
  function standings(race) {
    return [...race.racers].sort((a, b) =>
      a.finishTime != null && b.finishTime != null ? a.finishTime - b.finishTime
        : a.finishTime != null ? -1 : b.finishTime != null ? 1 : b.progress - a.progress);
  }

  /* Windstream: tucked in behind a fast kart that is going the same way */
  function draft(race, r) {
    let from = -1, near = K.DRAFT_FAR;
    if (r.v > K.DRAFT_MIN && r.spin <= 0) for (const o of race.racers) {
      let g = o.s - r.s; if (g < -L / 2) g += L;
      if (g < K.DRAFT_NEAR || g > near || o.v <= K.DRAFT_MIN || Math.abs(o.d - r.d) >= K.DRAFT_SIDE || Math.abs(wrapAngle(o.vh - r.vh)) >= K.DRAFT_ANGLE) continue;
      near = g; from = o.id;
    }
    r.draftFrom = from;
    r.draft = from < 0 ? Math.max(0, r.draft - DT / K.DRAFT_DOWN) : Math.min(1, r.draft + DT / K.DRAFT_UP);
  }

  /* A jolt that costs steering for a moment; never again until the kart has had time to recover */
  function stun(r, time, yaw) {
    if (r.steady > 0 || r.safe > 0 || r.spin > 0) return;
    r.stun = clamp(time, K.STUN_MIN, K.STUN_MAX); r.steady = r.stun + K.STUN_REST; r.yaw = yaw;
  }
  function knock(r, x, z) {
    r.kx += x; r.kz += z;
    const k = Math.hypot(r.kx, r.kz);
    if (k > K.KNOCK_MAX) { r.kx *= K.KNOCK_MAX / k; r.kz *= K.KNOCK_MAX / k; }
  }
  function spinOut(race, r) {
    if (r.safe > 0 || r.spin > 0) return;
    r.spin = K.SPIN; r.spinDir = race.rand() < 0.5 ? -1 : 1;
    r.drift = r.charge = r.boost = r.stun = r.draft = 0;
    fx(race, 'spin', r, r.id, 1);
    if (r.isPlayer) race.events.push('spin');
  }

  /* No control while spinning: the kart slides on along the road. Its heading stays drivable; only the renderer twirls it. */
  function slide(r) {
    const off = wrapAngle(at(r.s).h - r.h);
    r.steer -= clamp(r.steer, -7 * DT, 7 * DT);
    if (Math.abs(off) < 1.5) r.h = wrapAngle(r.h + off * 3 * DT);
    r.vh = wrapAngle(r.vh + wrapAngle(r.h - r.vh) * 6 * DT);
    if (r.v > K.SPIN_SPEED) r.v += (K.SPIN_SPEED - r.v) * 3.5 * DT; else if (r.v < 0) r.v = Math.min(0, r.v + 30 * DT);
    r.hop = Math.max(0, r.hop - DT); r.bump = Math.max(0, r.bump - DT);
    r.spin -= DT;
    if (r.spin <= 0) { r.spin = 0; r.safe = K.SAFE; }
  }

  function move(r) {
    r.x += (Math.sin(r.vh) * r.v + r.kx) * DT;
    r.z += (Math.cos(r.vh) * r.v + r.kz) * DT;
    if (r.kx || r.kz) {
      r.kx -= r.kx * K.KNOCK_FADE * DT; r.kz -= r.kz * K.KNOCK_FADE * DT;
      if (Math.abs(r.kx) + Math.abs(r.kz) < 0.05) r.kx = r.kz = 0;
    }
  }

  function drive(race, r) {
    const { stats, input } = r;
    r.px = r.x; r.pz = r.z; r.py = r.y; r.ph = r.h;
    if (r.spin > 0) { slide(r); move(r); return; }
    r.stun = Math.max(0, r.stun - DT); r.steady = Math.max(0, r.steady - DT); r.safe = Math.max(0, r.safe - DT);
    r.steer += clamp(input.steer - r.steer, -7 * DT, 7 * DT);
    // A person throws backwards by holding the brake: with an item in hand and gas still down, braking bites only after a moment
    if (input.brake && !r.braking && !driven(r)) r.grace = r.held && input.gas ? K.BRAKE_GRACE : 0;
    else if (r.grace > 0) r.grace = input.gas ? r.grace - DT : 0;
    r.braking = input.brake;
    const brake = input.brake && r.grace <= 0;

    let top = 45 * stats.speed;          // the same for everyone: rivals get no hidden speed or catch-up
    if (r.boost > 0) { r.boost -= DT; top *= 1.32; }
    top *= 1 + K.DRAFT_TOP * r.draft;
    const pull = 25 * stats.accel * (1 + K.DRAFT_PULL * r.draft);
    if (brake && r.boost <= 0) r.v += (r.v > 0 ? -46 : r.v > -13 ? -16 : 0) * DT;
    else if (r.v > top) r.v = Math.max(top, r.v - 16 * DT);
    else if (input.gas || r.boost > 0) r.v = Math.min(top, r.v + (r.v < 0 ? 50 : (r.boost > 0 ? 60 : pull * (1.12 - r.v / top))) * DT);
    else r.v -= Math.sign(r.v) * Math.min(Math.abs(r.v), 9 * DT);

    // Drift: hold while turning, release for a boost
    if (!r.drift && input.drift && r.stun <= 0 && Math.abs(r.steer) > 0.25 && r.v > 20) { r.drift = Math.sign(r.steer); r.charge = 0; r.hop = 0.28; if (r.isPlayer) race.events.push('hop'); }
    if (r.drift) {
      r.charge += DT * (0.75 + 0.5 * Math.max(0, r.steer * r.drift));
      if (!input.drift || r.v < 16) {
        if (input.drift === false && r.charge > 0.9) { r.boost = Math.max(r.boost, r.charge > 2 ? 1.25 : 0.65); if (r.isPlayer) race.events.push('boost'); }
        r.drift = 0; r.charge = 0;
      }
    }
    r.hop = Math.max(0, r.hop - DT); r.bump = Math.max(0, r.bump - DT);

    const grip = clamp(Math.abs(r.v) / 12, 0, 1) * Math.sign(r.v), ease = 1 - 0.22 * clamp(r.v / 60, 0, 1);
    const turn = r.drift ? r.drift * (0.95 + 0.62 * r.steer * r.drift) : r.steer * 1.36;
    r.h = wrapAngle(r.h + (turn * stats.handling * ease * (r.stun > 0 ? K.STUN_STEER : 1) + (r.stun > 0 ? r.yaw : 0)) * grip * DT);
    r.vh = wrapAngle(r.vh + wrapAngle(r.h - r.vh) * (r.drift ? 5 : 11) * DT);
    move(r);
  }

  function collide(race) {
    const rs = race.racers;
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
      const a = rs[i], b = rs[j], dx = b.x - a.x, dz = b.z - a.z, dist = Math.hypot(dx, dz) || 0.01, over = 2 * RADIUS - dist;
      if (over <= 0) continue;
      const nx = dx / dist, nz = dz / dist, wa = b.stats.weight / (a.stats.weight + b.stats.weight);
      a.x -= nx * over * wa; a.z -= nz * over * wa; b.x += nx * over * (1 - wa); b.z += nz * over * (1 - wa);
      const sa = Math.sin(a.vh), ca = Math.cos(a.vh), sb = Math.sin(b.vh), cb = Math.cos(b.vh);
      const pa = (sa * a.v + a.kx) * nx + (ca * a.v + a.kz) * nz, pb = (sb * b.v + b.kx) * nx + (cb * b.v + b.kz) * nz;
      const closing = Math.min(25, pa - pb);
      if (closing <= 0) continue;
      const wb = 1 - wa, solid = closing > K.SOLID, kick = closing * K.KNOCK * 2;
      a.v -= closing * wa * 0.6 * (sa * nx + ca * nz); b.v += closing * wb * 0.6 * (sb * nx + cb * nz);
      knock(a, -nx * kick * wa, -nz * kick * wa); knock(b, nx * kick * wb, nz * kick * wb);
      if (solid) {
        const hitter = pa + pb > 0 ? a : b;                        // whoever drove into it pays extra
        if (hitter.v > 10) hitter.v = Math.max(10, hitter.v - closing * 0.35);
        const time = K.STUN_MIN + (closing - K.SOLID) * 0.045;
        a.drift = a.charge = b.drift = b.charge = 0;
        // each kart's nose is pushed away from the blow
        stun(a, time * 2 * wa, -Math.sign(nx * ca - nz * sa) * K.STUN_YAW); stun(b, time * 2 * wb, Math.sign(nx * cb - nz * sb) * K.STUN_YAW);
      }
      if (closing > 2.5 && !a.bump && !b.bump) {
        fx(race, 'bump', { x: a.x + nx * RADIUS, y: a.y, z: a.z + nz * RADIUS }, a.isPlayer ? a.id : b.isPlayer ? b.id : a.id, Math.min(1, closing / 14));
        if (a.isPlayer || b.isPlayer) race.events.push('bump');
      }
      a.bump = b.bump = 0.3;
    }
  }

  function settle(race, r) {
    let p = project(r.x, r.z, r.idx);
    if (Math.abs(p.d) > LIMIT) {                                 // guardrail
      const side = Math.sign(p.d), w = point(p.s, side * LIMIT);
      const along = wrapAngle(r.vh - w.h), into = Math.sin(along) * side * Math.sign(r.v || 1);
      const nx = Math.cos(w.h) * side, nz = -Math.sin(w.h) * side, out = r.kx * nx + r.kz * nz;   // n points out of the road
      r.x = w.x; r.z = w.z;
      if (out > 0) { r.kx -= nx * out * 1.4; r.kz -= nz * out * 1.4; }
      const steep = into > K.RAIL_STEEP && Math.abs(r.v) > 20 && !r.help && r.spin <= 0;
      if (steep) {                                               // head-first into the rail: thrown back and dazed
        const hit = into * Math.abs(r.v);
        knock(r, -nx * hit * 0.2, -nz * hit * 0.2);
        stun(r, K.STUN_MIN + (hit - 10) * 0.012, 0);
        if (!r.bump) fx(race, 'bump', r, r.id, Math.min(1, hit / 40));
      }
      if (r.help) r.v *= 0.97;
      else if (into > 0) {
        if (r.isPlayer && into > 0.22 && Math.abs(r.v) > 12 && !r.bump) { race.events.push('bump'); r.bump = 0.3; }
        r.v *= 1 - Math.min(0.5, into * into * 0.75);
        const flat = Math.cos(along) >= 0 ? w.h : w.h + Math.PI;
        r.vh = flat;
        r.h = wrapAngle(r.h + wrapAngle(flat - r.h) * 0.12);
      }
      if (Math.abs(r.v) > 24) r.v -= 20 * DT * Math.sign(r.v);
      // Leaning on the rail (not just brushing it) kills a boost and holds the speed right down
      r.rail = Math.min(K.RAIL_GRACE * 2, r.rail + DT);
      if (r.rail > K.RAIL_GRACE) { r.boost = 0; if (r.v > K.RAIL_TOP) r.v = Math.max(K.RAIL_TOP, r.v - 90 * DT); }
      if (r.drift && (into > 0.3 || r.rail > K.RAIL_GRACE)) { r.drift = 0; r.charge = 0; }
      p = project(r.x, r.z, p.i);
    } else r.rail = Math.max(0, r.rail - DT * 0.5);
    /* Lap counting: progress is the signed distance actually covered along the course. Reversing over
       the line takes distance away, so it has to be driven again before a lap can count. */
    const before = r.progress, raw = p.s - mod(before, L);
    const step = raw > L / 2 ? raw - L : raw < -L / 2 ? raw + L : raw;
    r.progress = before + step;
    r.idx = p.i; r.s = p.s; r.d = p.d; r.y = p.y;
    const laps = clamp(Math.floor(r.progress / L), 0, LAPS);
    if (laps > r.laps) {
      r.laps = laps;
      if (r.isPlayer) race.events.push('lap');
      if (laps === LAPS && r.finishTime == null) r.finishTime = race.time + DT * clamp((LAPS * L - before) / step, 0, 1);
    }
    if (r.spin <= 0) for (const q of pads) if (Math.abs(p.d - q.d) < 3.4 && Math.abs(p.s - q.s) < 3.5) {
      if (r.boost < 0.9 && r.isPlayer) race.events.push('boost');
      r.boost = Math.max(r.boost, 1);
    }
    // Facing backwards for a while: slow down and swing the kart round, so nobody is pinned to the rail the wrong way
    if (r.wrong > 1.2) r.help = true;
    if (r.help) {
      const back = wrapAngle(at(r.s).h - r.h);
      if (Math.abs(back) < 0.5 || r.v < 0) r.help = false;
      else { r.h = wrapAngle(r.h + Math.sign(back) * 3 * DT); if (r.v > 14) r.v -= 60 * DT; }
    }
    r.wrong = r.v > 4 && Math.cos(r.vh - at(r.s).h) < -0.25 ? r.wrong + DT : 0;
  }

  /* Floating boxes: anyone can pop one, but only empty hands get something out of it */
  function pickup(race, r) {
    if (r.roll > 0 && (r.roll -= DT) <= 0) {
      r.roll = 0; r.held = race.rand() < 0.5 ? 'banana' : 'rocket';
      if (r.isPlayer) race.events.push('item');
    }
    for (let k = 0; k < K.ROWS.length; k++) {
      if (Math.abs(r.s - K.ROWS[k]) > 6) continue;
      for (let n = k * K.LANES.length, e = n + K.LANES.length; n < e; n++) {
        const b = race.boxes[n], dx = b.x - r.x, dz = b.z - r.z;
        if (b.wait > 0 || dx * dx + dz * dz > K.BOX_R * K.BOX_R) continue;
        b.wait = K.BOX_WAIT;
        fx(race, 'boxpop', b, r.id, 1);
        if (!r.held && r.roll <= 0) { r.roll = K.ROLL; if (r.isPlayer) race.events.push('box'); }
      }
      return;
    }
  }

  /* The item button acts on the press. A person throws backwards by holding the brake, a rival says so with input.back. */
  function useItem(race, r) {
    const press = r.input.item && !r.pressed;
    r.pressed = r.input.item;
    if (!press || !r.held || r.spin > 0) return;
    const kind = r.held, back = driven(r) ? r.input.back : r.input.brake, rocket = kind === 'rocket', way = back ? -1 : 1;
    const sin = Math.sin(r.h), cos = Math.cos(r.h), ahead = (rocket ? K.ROCKET_START : 1.8) * way;
    const it = {
      id: race.nextItem++, kind, x: r.x + sin * ahead, y: r.y, z: r.z + cos * ahead, h: back ? wrapAngle(r.h + Math.PI) : r.h, vx: 0, vz: 0,
      air: rocket ? 0.6 : 1, age: 0, owner: r.id, life: rocket ? K.ROCKET_LIFE : Infinity, fly: 0, idx: r.idx, s: 0, d: 0, ox: 0, oz: 0, hush: 0,
    };
    // Rockets have one speed over the ground; a banana leaves with the kart's speed added, so it always lands well ahead
    let speed = K.ROCKET;
    if (!rocket) { it.fly = back ? K.DROP : K.LOB; speed = back ? (K.DROP_BACK - 1.8) / K.DROP : Math.max(0, r.v) + (K.LOB_AHEAD - 1.8) / K.LOB; }
    it.vx = Math.sin(it.h) * speed; it.vz = Math.cos(it.h) * speed;
    place(it, rocket ? K.ROCKET_D : K.BANANA_D);
    it.ox = it.x; it.oz = it.z;
    if (!rocket) {
      let n = 0, old = -1;
      for (let k = race.items.length - 1; k >= 0; k--) if (race.items[k].kind === 'banana') { n++; old = k; }
      if (n >= K.BANANA_CAP) race.items.splice(old, 1);
    }
    race.items.push(it);
    r.held = null;
    if (!r.braking && r.input.brake && r.input.gas && !driven(r)) { r.braking = true; r.grace = K.BRAKE_GRACE; }
    fx(race, 'throw', it, r.id, 1);
    if (r.isPlayer) race.events.push('throw');
  }

  /* Put an item on the road where it is now. Beyond the limit it is set back on it; returns the side it touched, or 0. */
  function place(it, limit) {
    const p = project(it.x, it.z, it.idx), side = p.d > limit ? 1 : p.d < -limit ? -1 : 0;
    it.idx = p.i; it.s = p.s; it.d = p.d; it.y = p.y;
    if (side) { const w = point(p.s, side * limit); it.x = w.x; it.z = w.z; it.d = side * limit; }
    return side;
  }
  /* Closest the two came during this tick, squared */
  function passed(it, ax, az, bx, bz) {
    const x = it.ox - ax, z = it.oz - az, ux = it.x - bx - x, uz = it.z - bz - z, u = ux * ux + uz * uz;
    const f = u > 0 ? clamp(-(x * ux + z * uz) / u, 0, 1) : 0, cx = x + ux * f, cz = z + uz * f;
    return cx * cx + cz * cz;
  }
  function boom(race, it, id) {
    fx(race, 'boom', it, id, 1);
    const p = race.player;
    if (p && (p.id === id || p.id === it.owner || Math.abs(p.x - it.x) + Math.abs(p.z - it.z) < 60)) race.events.push('boom');
  }

  function runItems(race) {
    const { items, racers } = race;
    for (let k = 0; k < items.length; k++) {
      const it = items[k], rocket = it.kind === 'rocket';
      it.age += DT; it.ox = it.x; it.oz = it.z;
      if (rocket) {
        it.life -= DT; it.hush -= DT;
        if (it.life <= 0) { fx(race, 'fizzle', it, -1, 1); items.splice(k--, 1); continue; }
        it.x += it.vx * DT; it.z += it.vz * DT;
        const side = place(it, K.ROCKET_D);
        if (side) {
          const c = at(it.s).h, along = wrapAngle(it.h - c);
          if (Math.sin(along) * side > 0) {
            it.h = wrapAngle(c - along); it.vx = Math.sin(it.h) * K.ROCKET; it.vz = Math.cos(it.h) * K.ROCKET;
            if (it.hush <= 0) { fx(race, 'bounce', it, -1, Math.abs(Math.sin(along))); it.hush = 0.12; }
          }
        }
      } else if (it.air > 0) {                          // in the air; after landing it never moves again
        const u = Math.min(1, it.age / it.fly);
        it.x += it.vx * DT; it.z += it.vz * DT;
        place(it, K.BANANA_D);
        it.air = 1 - u + (it.fly === K.LOB ? 4 * K.LOB_HIGH * u * (1 - u) : 0);
        if (u === 1) it.vx = it.vz = 0;
        if (it.air > K.LOW) continue;
      }
      const R = rocket ? K.ROCKET_R : K.BANANA_R, mine = it.age < it.fly + (it.fly === K.LOB ? K.LOB_GRACE : K.OWN_GRACE);     // time to drive past your own lob
      let hit = null, best = R * R;
      for (const r of racers) {
        if (mine && r.id === it.owner) continue;
        if (Math.abs(r.x - it.x) > 6 || Math.abs(r.z - it.z) > 6) continue;
        const q = passed(it, r.px, r.pz, r.x, r.z);
        if (q < best) { best = q; hit = r; }
      }
      if (hit) {
        items.splice(k--, 1);
        if (rocket) { if (hit.spin <= 0 && hit.safe <= 0) knock(hit, it.vx * 0.07, it.vz * 0.07); boom(race, it, hit.id); } else fx(race, 'splat', it, hit.id, 1);
        spinOut(race, hit);
        continue;
      }
      if (rocket) for (let j = 0; j < items.length; j++) {
        const o = items[j];
        if (o.kind !== 'banana' || o.air > K.LOW || passed(it, o.x, o.z, o.x, o.z) > R * R) continue;
        boom(race, it, -1); fx(race, 'splat', o, -1, 1);
        items.splice(Math.max(j, k), 1); items.splice(Math.min(j, k), 1);
        k -= j < k ? 2 : 1;
        break;
      }
    }
  }

  /* One 60 Hz tick. Returns true on the tick in which the player finishes. */
  function step(race) {
    if (!race.running || race.over) return false;
    const { racers, boxes } = race, tactics = globalThis.Tactics;
    if (racers.length > 1) for (const r of racers) draft(race, r);
    for (const r of racers) {
      if (driven(r)) {
        Driver.think(race, r);
        if (r.v < 12) r.input.brake = false;                       // rivals never need reverse: after a crash they just get going again
        if (tactics) tactics.useItem(race, r);
      }
      useItem(race, r);
      drive(race, r);
    }
    collide(race);
    for (const r of racers) settle(race, r);
    if (race.items.length) runItems(race);
    if (boxes.length) {
      for (const b of boxes) if (b.wait > 0) b.wait = Math.max(0, b.wait - DT);
      for (const r of racers) pickup(race, r);
    }
    race.time += DT;
    if (race.player && race.player.finishTime != null) {
      race.over = true; race.running = false;
      race.result = standings(race).map((r, i) => ({
        place: i + 1, id: r.id, character: r.character, vehicle: r.vehicle, isPlayer: !!r.isPlayer,
        time: r.finishTime, lap: Math.min(LAPS, r.laps + 1), toGo: Math.max(0, LAPS * L - r.progress),
      }));
      return true;
    }
    return false;
  }

  globalThis.Race = { create, step, standings, LAPS, DT, K };
}
