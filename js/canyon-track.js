/* Copperhead Canyon as pure maths (no rendering): the way round it, and its own hazards. canyon.js draws it all.
   A lap: through a roadside town on the old highway, over a level crossing used by freight trains (or under the line by the wash), through a
   copper mine with runaway carts (or by the crystal shaft), across the canyon by the bridge (or by the jump), down a slot canyon, and
   home over the flats among tumbleweeds and a dust devil. Every hazard follows from the race clock alone.
   Track.canyon has what the scenery needs to know about them. */
{
  const DT = 1 / 60, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mod = (a, m) => ((a % m) + m) % m, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const flip = list => list.map(([x, y, r]) => [-x, y, r]);        // written as on the minimap: x to the right, y up
  const CORNERS = flip([
    [0, -300], [630, -300, 72], [630, -168, 90], [680, -84, 90], [680, 36, 90], [630, 120, 90], [630, 320, 74], [452, 320, 80], [382, 374, 80], [178, 374, 80], [108, 320, 80],
    [-20, 320, 52], [-62, 232, 42], [-160, 262, 44], [-206, 160, 46], [-312, 172, 60], [-392, 40, 90], [-440, -130, 120], [-400, -300, 84],
  ]);
  const WASH = flip([[286, -290], [336, -250, 46], [494, -250, 46], [552, -290]]), SHAFT = flip([[624, -186], [624, 138]]), LEAP = flip([[476, 316], [84, 316]]);
  const RAIL = flip([[-900, -332], [372, -332, 100], [500, -120, 90], [452, 40]]);

  const CROSS = 402, TRAIN = { speed: 30, cars: 9, car: 13, count: 3, wide: 3.3 };          // where the line crosses the road; the trains
  const JUMP = { ramp: 1528, lip: 1558, far: 1602, high: 3.6, deep: 46 }, FALL = 24, AWAY = 1.05;     // the gap; gravity in the air; seconds out of the race after missing it
  const FLATS = [2400, 2730], DEVIL = { reach: 10, push: 34 }, CARTS = [805, 880, 958], CART = [3.6, 2.4], WEED = [2.6, 2.6];

  /* The railway, a sample every 2 m */
  const line = (() => {
    const raw = Track.streets(RAIL, false), out = []; let left = 0;
    for (let i = 1; i < raw.length; i++) {
      const [ax, az] = raw[i - 1], [bx, bz] = raw[i], long = Math.hypot(bx - ax, bz - az); let u = left;
      for (; u < long; u += 2) out.push({ x: ax + (bx - ax) * u / long, z: az + (bz - az) * u / long, y: 8, h: Math.atan2(bx - ax, bz - az) });
      left = u - long;
    }
    return out;
  })();
  const LONG = line.length * 2, TOTAL = LONG + 180;
  const onRail = u => { const i = clamp(Math.floor(u / 2), 0, line.length - 2), a = line[i], b = line[i + 1], f = clamp(u / 2 - i, 0, 1); return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, y: a.y, h: a.h + wrap(b.h - a.h) * f }; };
  /* The middle of every wagon at this time; the first of each train is the engine */
  function wagons(time) {
    const list = [];
    for (let k = 0; k < TRAIN.count; k++) { const head = mod(time * TRAIN.speed + (k + 0.62) * TOTAL / TRAIN.count, TOTAL); for (let i = 0; i < TRAIN.cars; i++) list.push({ u: head - (i + 0.5) * TRAIN.car, engine: i === 0, n: i, train: k }); }
    return list;
  }

  /* Tumbleweeds and mine carts are entries of race.traffic that find their own way, crossing the road like cattle do */
  function hazards(rand) {
    const list = [], T = Track.course('canyon');
    const cross = (kind, s, size, speed, pause, first, slant, soft) => {
      const c = T.at(s), far = c.half + (soft ? 9 : 7), trip = 2 * far / speed, cycle = trip + pause, side = first % 2 ? 1 : -1;
      list.push({ id: 100 + list.length, kind, cow: true, soft, long: size[0], wide: size[1], toss: 0, hop: 0, trip, cycle, path(car, time, out) {
        const t = mod(time + first * cycle, cycle), u = Math.min(1, t / trip), d = side * far * (1 - 2 * u), q = s + slant * (u - 0.5), p = T.at(q), go = t < trip ? speed : 0;
        out.s = q; out.d = d; out.i = p.i; out.x = p.x + Math.cos(p.h) * d; out.z = p.z - Math.sin(p.h) * d; out.y = p.y; out.h = p.h - side * Math.PI / 2; out.speed = go; out.flow = 0;
        out.vx = Math.sin(out.h) * go; out.vz = Math.cos(out.h) * go; out.u = u; return out;
      } });
    };
    CARTS.forEach((s, i) => { for (const half of [0, 0.5]) cross('cart', s, CART, 13, 4.6, i + half + 0.2 * rand(), 0, false); });
    [95, 215, 2420, 2465, 2500, 2550, 2590, 2640, 2690, 2780].forEach((s, i) => cross('weed', s, WEED, 6 + 3 * rand(), 2 + 3 * rand(), i + rand(), 26 * (rand() - 0.5), true));
    return list;
  }

  const devil = time => ({ s: 2565 + 118 * Math.sin(time * 0.21), d: 13 * Math.sin(time * 0.57 + 1) });

  const crossing = { u: 0 };
  const rules = {
    /* Is there a train on the road between these times? */
    blocked(from, to) {
      for (const w of wagons(from)) if (w.engine) { const nose = w.u + TRAIN.car / 2, a = (crossing.u - 13 - nose) / TRAIN.speed, b = (crossing.u + 13 + TRAIN.cars * TRAIN.car - nose) / TRAIN.speed; if (a < to - from && b > 0) return true; }
      return false;
    },
    /* Which way at a fork: 0 the wash, 1 the crystal shaft, 2 the jump */
    fork(race, r, k, odds) {
      if (k) return race.rand() < (odds ?? (k === 1 ? 0.45 : 0.5));
      const t = race.time + Math.max(0, CROSS - r.s) / Math.max(25, r.v); return rules.blocked(t - 1, t + 1.2) || race.rand() < (odds ?? 0.12);
    },
    /* A rival who has not gone round waits for the train */
    guide(race, r) {
      const gap = CROSS - 9 - r.s; if (gap < 0 || gap > 60 || r.d > Track.at(r.s).half) return;
      const t = race.time + gap / Math.max(12, r.v); if (gap < r.v * r.v / 80 + 6 && rules.blocked(t - 0.2, t + 0.7)) { r.input.brake = r.v > 3; r.input.gas = false; r.input.drift = false; }
    },
    /* In the air above the canyon */
    settle(race, r, p) {
      const over = r.d > 22 && r.s > JUMP.lip && r.s < JUMP.far;
      if (over && !r.leap) {                                       // off the end of the ramp. With a boost (or a star) it is always far enough
        const room = JUMP.far - r.s, time = Math.max(1.5, (room + 9) / Math.max(12, Math.abs(r.v))), full = r.boost > 0 || r.star > 0 || r.v > 46;
        r.leap = 1; r.rise = full ? FALL * time / 2 - JUMP.high / time : 9; r.y = r.py; r.drift = r.charge = 0;
        if (full) r.boost = Math.max(r.boost, time);
        if (r.isPlayer) race.events.push('hop');
      }
      if (!r.leap) return;
      const floor = r.s < JUMP.far ? -JUMP.deep : p.y; r.rise -= FALL * DT; r.y = r.py + r.rise * DT;
      if (r.lost) { r.v *= 0.95; r.kx = r.kz = 0; return; }
      if (r.y < Track.at(r.s).y - 1.6) { r.lost = AWAY; r.spin = r.boost = r.star = 0; if (r.isPlayer) race.events.push('spin'); }
      else if (r.s >= JUMP.far && r.y <= floor) { r.leap = 0; r.y = floor; r.boost = Math.max(r.boost, 0.6); Race.fx(race, 'thud', r, r.id, 1); if (r.isPlayer) race.events.push('bump', 'boost'); }
    },
    step(race) {
      const p = race.player;
      if (p && !p.auto && p.s > 60 && p.s < CROSS + 60) {          // a bell while the gates are down, and the engine's horn as it comes
        if (rules.blocked(race.time, race.time + 2.6) && race.time > (race.bell || 0)) { race.bell = race.time + 0.42; race.events.push('bell'); }
        if (race.time > (race.horn || 0) && wagons(race.time).some(w => w.engine && crossing.u - w.u > 60 && crossing.u - w.u < 110)) { race.horn = race.time + 8; race.events.push('train'); }
      }
      const cars = race.racers.some(r => r.s > CROSS - 40 && r.s < CROSS + 40) ? wagons(race.time).filter(w => Math.abs(w.u - crossing.u) < 45) : [], gust = devil(race.time);
      for (const r of race.racers) {
        if (r.lost > 0 && (r.lost -= DT) <= 0) {                   // set down on the far side
          const s = JUMP.far + 5, i = Track.at(s).i, d = Track.alley.d[i], q = Track.point(s, d);
          r.progress += s - r.s; Object.assign(r, { lost: 0, leap: 0, x: q.x, z: q.z, px: q.x, pz: q.z, y: q.y + 3, py: q.y + 3, vy: 0, h: q.h, ph: q.h, vh: q.h, v: 20, s, d, idx: i, safe: Race.K.SAFE, kx: 0, kz: 0, stun: 0 });
        }
        if (cars.length && r.d < 20 && Math.abs(r.s - CROSS) < 32) train(race, r, cars);
        if (r.s > FLATS[0] - 20 && r.s < FLATS[1] + 20 && r.star <= 0 && r.shield <= 0) {
          const ds = r.s - gust.s, dd = r.d - gust.d, far = Math.hypot(ds, dd);
          if (far < DEVIL.reach && far > 0.1) {                    // blown round and outwards
            const k = DEVIL.push * (1.15 - far / DEVIL.reach) * DT, h = Track.at(r.s).h, a = (dd * 0.9 + ds * 0.5) / far, b = (-ds * 0.9 + dd * 0.5) / far;
            r.kx += k * (Math.sin(h) * a * 0.4 + Math.cos(h) * b); r.kz += k * (Math.cos(h) * a * 0.4 - Math.sin(h) * b); r.h += 0.9 * DT * Math.sign(b);
            if (!r.gust && r.isPlayer) race.events.push('bump'); r.gust = 0.8;
          }
        }
        if (r.gust > 0) r.gust -= DT;
      }
    },
  };
  function train(race, r, cars) {
    let best = Infinity, u = 0; const mid = Math.round(crossing.u / 2);
    for (let i = mid - 24; i <= mid + 24; i++) { const q = (line[i].x - r.x) ** 2 + (line[i].z - r.z) ** 2; if (q < best) { best = q; u = i * 2; } }
    const p = onRail(u), dx = r.x - p.x, dz = r.z - p.z, nx = Math.cos(p.h), nz = -Math.sin(p.h), side = dx * nx + dz * nz, room = TRAIN.wide / 2 + 1.35; u += dx * Math.sin(p.h) + dz * Math.cos(p.h);
    if (Math.abs(side) > room || !cars.some(w => Math.abs(w.u - u) < TRAIN.car / 2 + 0.6)) return;
    const e = Math.sign(side) || 1, deep = room - Math.abs(side), into = -(Math.sin(r.vh) * nx + Math.cos(r.vh) * nz) * e * r.v;
    r.x += nx * e * deep; r.z += nz * e * deep;
    if (r.spin <= 0 && r.safe <= 0 && r.star <= 0 && !Race.guard(race, r, 'train')) { Race.knock(r, nx * e * 9, nz * e * 9); Race.fx(race, 'bump', r, r.id, 1); if (r.isPlayer) race.events.push('boom'); Race.spinOut(race, r); r.v = Math.min(r.v, 4); }
    else if (into > 0) r.v *= 0.8;
  }

  const NAME = 'Copperhead Canyon';
  Track.add({
    id: 'canyon', name: NAME, cup: 'prototype', order: 13,
    plan: () => {
      const c = Track.build({
        id: 'canyon', name: NAME, dense: Track.streets(CORNERS),
        height: Track.keyed([[0, 8], [640, 8], [745, 13], [1030, 22], [1240, 30], [1390, 36], [1800, 36], [1850, 35], [2010, 27], [2330, 12], [2500, 9], [2700, 8]]),
        half: Track.keyed([[0, 13], [560, 13], [620, 12], [1380, 12], [1440, 11], [1700, 11], [1800, 12], [1850, 8.5], [2310, 8.5], [2410, 22], [2700, 22], [2810, 13]]),
        pads: [[70, 0], [690, 0], [842, -4], [1125, 4], [1290, -4], [1835, 0], [2110, 0], [2250, 0], [2345, 3], [2480, 11], [2620, -11], [2850, 0], [3070, -5]],
        rows: [180, 650, 1175, 1500, 2385, 2660, 2960],
        zones: { town: [2830, 270], wash: [286, 552], mine: [735, 1040], bridge: [1546, 1614], slot: [1850, 2320], flats: FLATS },
        alleys: [{ path: WASH, wide: 5.5, pads: [380, 480] }, { path: SHAFT, wide: 5.5, pads: [790, 850, 910, 970] }, { path: LEAP, wide: 5.5, pads: [1440, 1490, 1526] }],
        lift(s, d) {
          if (d < 22) return 0;
          if (s > 320 && s < 524) return -8.5 * smooth(320, 382, s) * (1 - smooth(462, 524, s));
          if (s > JUMP.ramp && s < JUMP.far) return s <= JUMP.lip ? JUMP.high * ((s - JUMP.ramp) / (JUMP.lip - JUMP.ramp)) ** 1.5 : -JUMP.deep;
          return 0;
        },
        hazards, rules,
      });
      const at = c.at(CROSS); let best = Infinity;
      line.forEach((p, i) => { const q = (p.x - at.x) ** 2 + (p.z - at.z) ** 2; if (q < best) { best = q; crossing.u = i * 2; } });
      c.canyon = { line, onRail, wagons, crossing, devil, TRAIN, JUMP, DEVIL, CROSS, CARTS, blocked: rules.blocked };
      return c;
    },
  });
}
