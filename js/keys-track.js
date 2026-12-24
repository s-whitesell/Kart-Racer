/* Key Lime Causeway as pure maths (no rendering): a chain of tropical islands under a noon sun. keys.js draws it.
   A lap: out of a pastel harbour town, over the long highway bridge among two-way traffic (or along the old railway bridge beside it, which has
   lost two of its spans), down a palm beach (by the surf, on the boardwalk or over the dunes), through a glass tunnel on the reef, round a
   mangrove key where big crabs cross (or by the narrow boardwalk inside the bend), and home over a drawbridge that is always half open.
   Traffic and crabs follow from the race clock alone. Track.keys has what the scenery needs to know. Loads after track.js. */
{
  const DT = 1 / 60, TAU = Math.PI * 2, mod = Track.mod, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const flip = list => list.map(([x, y, r]) => [-x, y, r]);        // written as on the minimap: x to the right, y up
  const CORNERS = flip([
    [-500, -40], [-500, 95, 48], [-372, 95, 48], [-372, 222, 58], [-60, 256, 420], [190, 214, 420], [400, 262, 190], [545, 205, 95], [548, 20, 230], [500, -130, 230],
    [522, -292, 88], [330, -300, 120], [215, -205, 120], [60, -215, 130], [-60, -300, 120], [-205, -282, 58], [-196, -128, 75], [-352, -128, 75], [-352, -300, 60], [-500, -300, 75],
  ]);
  const OLD = flip([[-262, 238], [-214, 276, 55], [-60, 294, 458], [190, 252, 382], [338, 287, 90], [398, 256]]), WALK = flip([[-199, -229], [-274.5, -68, 55], [-350, -229]]);
  const WIDE = 5.2, DECK = 6.6;                                    // half the width of either side way; how high the old bridge stands above the sea

  /* The jumps. Off an `alley` one a slow kart falls short, into the sea; nobody can miss the drawbridge, which is as wide as the road */
  const JUMPS = [{ ramp: 672, lip: 694, far: 734, high: 3.4, alley: true }, { ramp: 862, lip: 884, far: 930, high: 3.8, alley: true }, { ramp: 3052, lip: 3088, far: 3118, down: 3154, high: 5.4 }];
  const GRAVITY = 24, AWAY = 1.05, DEEP = -4, SURE = 46;           // seconds out of the race after a fall; the bottom of the gaps; the speed that is always enough
  const HIGHWAY = { from: 372, to: 1186, merge: 52, lanes: [-6, 6, -14.6, 14.6], speed: 11, count: 15 };
  const BEACH = { from: 1236, to: 1654 }, CRAB = [3, 2.2];
  let me = null;

  function spot(out, s, d, turn, speed, flow) {                    // something with a place on the lap: the fields everybody reads
    const c = me.at(s);
    out.s = mod(s, me.L); out.d = d; out.i = c.i; out.x = c.x + Math.cos(c.h) * d; out.z = c.z - Math.sin(c.h) * d; out.y = c.y + me.rise(s, d);
    out.h = c.h + turn; out.speed = speed; out.flow = flow; out.vx = Math.sin(out.h) * speed; out.vz = Math.cos(out.h) * speed;
    return out;
  }
  /* Out of a boathouse beside the road, along a lane, into the one at the other end, round again. Lanes on the left come towards the race */
  function ride(car, time, out) {
    const { from, to, merge } = HIGHWAY, span = to - from, way = car.lane > 0 ? -1 : 1, u = mod(car.start + car.speed * time, span), left = span - u, s = way > 0 ? from + u : to - u;
    const wall = Math.sign(car.lane) * (me.at(s).half + 9), t = Math.min(1, Math.min(u, left) / merge), side = u < left ? 1 : -1, d = wall + (car.lane - wall) * t * t * (3 - 2 * t);
    const lean = t < 1 ? Math.atan(side * (car.lane - wall) * 6 * t * (1 - t) / merge) : 0;
    return spot(out, s, d, way > 0 ? lean : Math.PI - lean, car.speed, way * car.speed);
  }
  /* Crabs: across the road, a rest in the bushes, and back */
  function wander(o, time, out) {
    const { s, far, trip, rest, first } = o.home, half = trip + rest, u = mod(time + first, 2 * half), leg = u < half ? 1 : -1, t = u % half, going = t < trip;
    return spot(out, s, leg * (far - 2 * far * Math.min(1, t / trip)), -leg * Math.PI / 2, going ? o.pace : 0, 0);
  }
  function movers(rand) {
    const list = [], add = o => list.push({ id: list.length, toss: 0, wreck: false, hop: 0, ...o }), { count, lanes, speed, from, to } = HIGHWAY;
    const kinds = ['wagon', 'camper', 'ices', 'bus', 'wagon', 'truck', 'camper', 'wagon'];
    for (let i = 0; i < count; i++) { const kind = kinds[(i * 3) % kinds.length], [long, wide] = Traffic.KINDS[kind], n = i % 4; add({ kind, long, wide, put: ride, lane: lanes[n], speed: speed + [0, 0.6, -1.2, 1.4][n], start: (i + 0.3 * rand()) * (to - from) / count }); }
    // big: how many times the crab in keys.js, which is CRAB long (it walks sideways) and wide with its claws; out: how far outside the road it rests
    const crab = (s, big, out, pace, rest, first) => { const far = me.at(s).half + out, trip = 2 * far / pace; add({ kind: 'crab', cow: true, size: big, long: CRAB[0] * big, wide: CRAB[1] * big, put: wander, pace, home: { s, far, trip, rest, first: first * 2 * (trip + rest) } }); };
    [[2592, 0], [2598, 0.03], [2662, 0.4], [2726, 0.7], [2731, 0.73]].forEach(([s, first]) => crab(s, 1.5, 6, 4.6, 6, first + 0.1 * rand()));
    [1300, 1348, 1402, 1466, 1520, 1572].forEach((s, i) => crab(s, 1.15, 2, 7, 1.5, (i * 0.37 + 0.1 * rand()) % 1));
    return list;
  }

  const inGap = (s, d) => JUMPS.find(j => s > j.lip && s < j.far && (!j.alley || d > 21));
  /* How far the ground is above the centre line */
  function lift(s, d) {
    if (s > BEACH.from && s < BEACH.to) {
      const f = me && me.field; if (!f) return 0; let y = f.hill(s, d);
      for (const m of f.ramps) { const u = (s - m.s) / m.long; if (u > 0 && u <= 1 && Math.abs(d - m.d) < m.wide) y += m.high * u; }
      return y;
    }
    const open = JUMPS[2]; if (s > open.ramp && s < open.down) return open.high * (s < open.lip ? ((s - open.ramp) / (open.lip - open.ramp)) ** 1.4 : s <= open.far ? 1 : ((open.down - s) / (open.down - open.far)) ** 1.4);
    if (d > 21 && s > 500 && s < 1080) {
      const road = height(s, me ? me.L : 3220); if (inGap(s, d)) return DEEP - road;
      const ramp = JUMPS.find(j => j.alley && s > j.ramp && s <= j.lip);
      return (DECK - road) * smooth(500, 560, s) * (1 - smooth(1000, 1062, s)) + (ramp ? ramp.high * ((s - ramp.ramp) / (ramp.lip - ramp.ramp)) ** 1.5 : 0);
    }
    return 0;
  }
  const height = Track.keyed([[0, 4.2], [330, 4.2], [430, 5.6], [560, 8.5], [765, 15.5], [970, 8.5], [1110, 5], [1236, 2.4], [1654, 2.2], [1688, 2], [1828, -14], [1990, -15], [2130, -13.6], [2268, -14.5], [2414, 3], [2500, 3], [2760, 2.6], [2900, 3], [3020, 4.6], [3160, 4.6], [3200, 4.2]]);

  const rules = {
    fork: (race, r, k, odds) => race.rand() < (odds ?? (k ? 0.35 : 0.4)),
    guide() {},
    /* Off the end of a ramp, through the air and down again. r.flight: the jump being flown, r.lost: seconds until a fallen kart is back */
    settle(race, r, p) {
      const jump = !r.flight && inGap(r.s, r.d);
      if (jump) {
        const room = jump.far - r.s, full = !jump.alley || r.boost > 0 || r.star > 0 || r.v > SURE; if (!jump.alley) r.v = Math.max(r.v, 24);
        const time = Math.max(jump.alley ? 1.3 : 0.8, (room + (jump.alley ? 9 : 5)) / Math.max(12, Math.abs(r.v)));
        r.flight = jump; r.climb = full ? GRAVITY * time / 2 - (jump.alley ? jump.high / time : 0) : 8.5; r.y = r.py; r.drift = r.charge = 0; if (full) r.boost = Math.max(r.boost, time);
        if (r.isPlayer) race.events.push('hop');
      }
      if (!r.flight) return;
      const { far, alley } = r.flight, over = r.s > far - 60 && r.s < far; r.climb -= GRAVITY * DT; r.y = r.py + r.climb * DT;
      if (r.lost > 0) { r.v *= 0.95; r.kx = r.kz = 0; r.y = Math.max(DEEP, r.y); }
      else if (over && alley && r.y < DECK - 1.6) { r.lost = AWAY; r.spin = r.boost = r.star = 0; race.splash = { x: r.x, z: r.z, time: race.time }; Race.fx(race, 'thud', r, r.id, 1); if (r.isPlayer) race.events.push('spin'); }
      else if (!over && r.y <= p.y) { r.flight = null; r.y = p.y; r.boost = Math.max(r.boost, 0.6); Race.fx(race, 'thud', r, r.id, 1); if (r.isPlayer) race.events.push('bump', 'boost'); return; }
      r.leap = true; r.high = Math.max(0, r.y - (over ? DEEP : p.y));
    },
    step(race) {
      for (const r of race.racers) if (r.lost > 0 && (r.lost -= DT) <= 0) {      // a dolphin has thrown them up on the far side
        const s = r.flight.far + 5, i = Track.at(s).i, d = Track.alley.d[i], q = Track.point(s, d);
        r.progress += s - r.s; Object.assign(r, { lost: 0, flight: null, climb: 0, leap: false, x: q.x, z: q.z, px: q.x, pz: q.z, y: q.y, py: q.y, vy: 0, h: q.h, ph: q.h, vh: q.h, v: 20, s, d, idx: i, safe: Race.K.SAFE, kx: 0, kz: 0, stun: 0 });
      }
      if (race.items.length) race.items = race.items.filter(it => it.kind !== 'banana' || it.air > 0 || !inGap(it.s, it.d));      // nothing lies on air
    },
  };
  /* The palms on the beach are solid */
  function extra(race) {
    for (const r of race.racers) if (r.s > BEACH.from && r.s < BEACH.to && !(r.high > 2)) for (const p of me.keys.palms) {
      const dx = r.x - p.x, dz = r.z - p.z, reach = p.r + 1.3, far = Math.hypot(dx, dz); if (far >= reach || far < 0.01) continue;
      const nx = dx / far, nz = dz / far, into = -(Math.sin(r.vh) * nx + Math.cos(r.vh) * nz) * r.v;
      r.x = p.x + nx * reach; r.z = p.z + nz * reach;
      if (into > 3) { r.v *= 1 - 0.4 * into / Math.max(1, Math.abs(r.v)); r.kx += nx * into * 0.35; r.kz += nz * into * 0.35; if (!r.bump) { r.bump = 0.3; if (r.isPlayer) race.events.push('bump'); } }
    }
  }

  const NAME = 'Key Lime Causeway';
  Track.add({
    id: 'keys', name: NAME, cup: 'star', order: 14,
    plan() {
      me = null;
      const trails = [
        [[0, 0], [0.15, 21], [0.3, 31], [0.5, 29.5], [0.7, 32], [0.86, 20], [1, 0]],                        // by the surf
        [[0, 0], [0.2, 4], [0.4, -3], [0.6, 4], [0.8, -2], [1, 0]],                                          // the boardwalk
        [[0, 0], [0.15, -20], [0.3, -31], [0.5, -26], [0.7, -31], [0.86, -19], [1, 0]],                      // over the dunes
      ].map(Track.keyed), way = (k, s) => trails[k]((s - BEACH.from) / (BEACH.to - BEACH.from), 1);
      const c = Track.build({
        id: 'keys', name: NAME, dense: Track.streets(CORNERS), height, lift, movers, extra, rules,
        half: Track.keyed([[0, 13], [90, 12.5], [330, 12.5], [408, 20], [1140, 20], [1200, 17], [1290, 46], [1600, 46], [1684, 12.5], [2420, 12.5], [2480, 12], [2900, 12], [3020, 13]]),
        pads: [[72, 0], [172, -4], [290, 4], [455, -4], [600, -10.2], [735, 0], [868, 10.2], [1010, -10.2], [1125, 0], [1218, -5], [1738, 0], [1850, -5], [1950, -6], [2070, 5], [2170, 0], [2262, -4], [2345, 0], [2452, -4], [2560, -6], [2628, -7], [2694, -7], [2775, -6], [2850, 0], [2955, -5], [3066, -8], [3066, 0], [3066, 8]],
        rows: [225, 428, 800, 1192, 1444, 1905, 2215, 2486, 2915],
        zones: { town: 372, bridge: [432, 1104], beach: [BEACH.from, BEACH.to], tunnel: [1716, 2382], glass: [1808, 2300], mangrove: [2440, 2880], causeway: [3016, 3172] },
        alleys: [{ path: OLD, wide: WIDE, pads: [560, 680, 772, 872, 972] }, { path: WALK, wide: WIDE, pads: [2650] }],
        field: {
          ...BEACH, path: 4.6, trails, dust: '#f3dfae', colors: ['#f7e3ad', '#c99a62'],
          pads: [[0, 1318], [0, 1362], [0, 1408], [0, 1456], [0, 1504], [0, 1550], [0, 1592], [1, 1360], [1, 1500]],
          ramps: [1368, 1498].map(s => ({ s, d: way(2, s), long: 14, wide: 5, high: 2.8, pit: [28, 9] })),
          knolls: [[1322, -13, 13, 2.4], [1352, -16, 13, 2.8], [1440, -13, 14, 3], [1462, -40, 13, 2.6], [1560, -14, 14, 2.8], [1420, 14, 11, 1.8], [1580, 14, 11, 1.8]],
          mud: [[1376, 13, 9, 4.5], [1512, 15, 10, 5]],
          deck(s, d) { const f = me && me.field; if (!f) return 0; const u = f.along(s), e = Math.abs(d - f.trail(1, s)) - f.path; return u > 1 || e > 0.6 ? 0 : 0.5 * smooth(0, 0.9, 0.6 - e) * smooth(0, 1, Math.min(u, 1 - u) * 14); },
        },
        surf: { from: 1268, to: 1622 },
      });
      me = c;
      const palms = [], mid = [[1290, 12], [1318, 15], [1345, 17], [1408, 15], [1448, 14], [1478, 16], [1545, 18], [1566, 13], [1305, -14], [1338, -11], [1400, -14], [1425, -15], [1470, -13], [1530, -12], [1585, -11]];
      for (const [s, d] of mid) if (c.field.trailEdge(s, d) > 3.2 && c.field.pitEdge(s, d) > 2) palms.push({ ...c.point(s, d), s, d, r: 0.6 });
      for (const p of c.pads) p.y = c.point(p.s, p.d).y;
      c.keys = { JUMPS, HIGHWAY, BEACH, DECK, DEEP, WIDE, palms, inGap };
      return c;
    },
  });
}
