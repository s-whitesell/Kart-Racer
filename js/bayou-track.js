/* Gaslight Bayou as pure maths (no rendering): the lap, its two choices of way, and what moves on it. bayou.js draws it.
   A lap: an old quarter at dusk, a streetcar avenue, a foggy cemetery (road, or the back row between the tombs), a paddle steamer moored
   across the channel, a cypress swamp (two boardwalks, or the mud between them), and home down the carnival boulevard among the floats. */
{
  const TAU = Math.PI * 2, mod = Track.mod, smooth = t => (t = Math.max(0, Math.min(1, t)), t * t * (3 - 2 * t));
  const DECK = 0.55, BEADS = { back: 11.5, r: 2.6 };
  const SNAP = { cycle: 5.2, warn: 1.1, bite: 1.3 };               // seconds: the round, bubbles before, jaws out
  let me = null;

  /* Something with a place on the lap: fills in the fields everybody reads */
  function spot(out, s, d, turn, speed, flow) {
    const c = me.at(s);
    out.s = mod(s, me.L); out.d = d; out.i = c.i; out.x = c.x + Math.cos(c.h) * d; out.z = c.z - Math.sin(c.h) * d; out.y = c.y + me.rise(s, d);
    out.h = c.h + turn; out.speed = speed; out.flow = flow; out.vx = Math.sin(out.h) * speed; out.vz = Math.cos(out.h) * speed;
    return out;
  }
  /* Floats and streetcars: out of a doorway beside the road, along a lane, into another doorway, round again. way -1 comes towards the race */
  function ride(car, time, out) {
    const { from, to, merge, way, speed } = car.route, span = to - from, u = mod(car.start + speed * time, span), left = span - u, s = way > 0 ? from + u : to - u;
    const wall = car.door * (me.at(s).half + 8), t = Math.min(1, Math.min(u, left) / merge), side = u < left ? 1 : -1, d = wall + (car.lane - wall) * smooth(t);
    const lean = t < 1 ? Math.atan(side * (car.lane - wall) * 6 * t * (1 - t) / merge) : 0;
    return spot(out, s, d, way > 0 ? lean : Math.PI - lean, speed, way * speed);
  }
  function haunt(g, time, out) {                                   // a ghost drifts from side to side in slow loops
    const a = time * g.pace + g.phase, d = Math.sin(a) * g.wide_, v = Math.cos(a) * g.wide_ * g.pace;
    return spot(out, g.home + 5 * Math.sin(a * 2), d, v > 0 ? Math.PI / 2 : -Math.PI / 2, Math.abs(v), 0);
  }
  function swim(g, time, out) {                                    // an alligator crossing the open water
    const { s, far } = g.home, v = 3.4, half = 2 * far / v, u = mod(time + g.phase, 2 * half), leg = u < half ? 1 : -1, t = (u % half) / half;
    return spot(out, s + 3 * Math.sin(t * 9), leg * (far - 2 * far * t), leg > 0 ? -Math.PI / 2 : Math.PI / 2, v, 0);
  }
  /* A lurking alligator: nothing, then bubbles, then jaws. Only the jaws are in anybody's way, so until then it counts as far off */
  const bite = (g, time) => mod(time + g.phase, SNAP.cycle) - (SNAP.cycle - SNAP.bite);      // seconds since the jaws came out; negative before
  function lurk(g, time, out) {
    const { s, d, turn } = g.home; spot(out, s, d, turn, 0, 0);
    if (bite(g, time) < 0) { out.x += 5000; out.d = 999; }
    return out;
  }

  const { build, streets, keyed } = Track;
  const AVENUE = { from: 325, to: 628, merge: 46, way: -1, speed: 10.5, count: 3, lane: 0 }, PARADE = { from: 2078, to: 2482, merge: 46, way: 1, speed: 9, count: 8 };
  const GHOSTS = [728, 764, 800, 872, 908, 944], SWIMMERS = [1452, 1668, 1800], LURKERS = [[0, 1512, 1], [0, 1648, -1], [0, 1760, 1], [2, 1470, -1], [2, 1590, 1], [2, 1725, -1]];       // lurkers: which boardwalk, where, and on which side of it
  const CORNERS = [[190, -300], [0, -300, 36], [0, -196, 34], [-400, -196, 60], [-400, 20, 90], [-352, 100, 70], [-352, 190, 60], [-20, 190, 130], [130, 285, 140], [325, 250, 140], [430, 95, 120], [425, -30, 90], [475, -110, 70], [475, -300, 58]];
  const HEIGHT = [[0, 4], [640, 4], [760, 4.6], [1040, 4.6], [1078, 5], [1118, 9], [1240, 9], [1300, 3.4], [1350, 1.2], [1890, 1.2], [1965, 6.5], [2050, 6.5], [2120, 4]];
  const HALF = [[0, 13], [60, 13], [300, 12], [365, 14.5], [612, 14.5], [665, 11.5], [1060, 11.5], [1110, 11], [1245, 11], [1330, 12], [1390, 40], [1846, 40], [1902, 12], [2030, 12], [2095, 15.5], [2490, 15.5], [2525, 13]];
  const PADS = [[96, 0], [262, 4], [405, -9.5], [500, 9.5], [592, -9.5], [695, 0], [890, 4], [1062, 0], [1262, 0], [1950, -4], [2052, 3], [2290, 11], [2410, -11]], ROWS = [205, 455, 842, 1180, 1412, 1925, 2230];
  const ZONES = { quarter: 330, avenue: [330, 640], cemetery: [664, 1040], boat: [1118, 1240], swamp: [1345, 1890], levee: [1890, 2060], parade: [2060, 2556] };
  const FIELD = {
    from: 1345, to: 1890, path: 4.4, spray: '#8fc4b4',
    pads: [[0, 1455], [0, 1565], [0, 1700], [0, 1800], [2, 1530], [2, 1665], [1, 1520], [1, 1632], [1, 1752]],
    mud: [[1462, 9, 13, 5], [1575, 7, 13, 5.5], [1560, -14, 10, 4], [1650, -11, 12, 5], [1690, 9, 12, 5], [1782, -10, 13, 5], [1800, 9, 10, 4]],
  };
  const TRAILS = [[[0, 0], [0.14, 17], [0.3, 27], [0.45, 16], [0.6, 28], [0.8, 18], [1, 0]], [[0, 0], [0.2, -3], [0.35, 4], [0.5, -5], [0.66, 4], [0.82, -3], [1, 0]], [[0, 0], [0.14, -17], [0.32, -28], [0.5, -16], [0.66, -28], [0.84, -16], [1, 0]]];
  const BACKS = [1494, 1604, 1724];                                // where a giant alligator sleeps across the middle way: its back is a ramp
  const ALLEY = { path: [[325, -203], [423, -203, 44], [423, -70, 60], [405, 2]], wide: 4.3, pads: [712, 738, 764, 790] };

  Track.add({ id: 'bayou', name: 'Gaslight Bayou', cup: 'prototype', order: 12, plan() {
    const A = AVENUE, P = PARADE, paths = TRAILS.map(keyed), way = (k, s) => paths[k]((s - FIELD.from) / (FIELD.to - FIELD.from), 1);
    function movers(rand) {
      const list = [], add = o => list.push({ id: list.length, toss: 0, wreck: false, hop: 0, ...o });
      const floats = ['gator', 'jester', 'crown', 'pelican', 'moon', 'gumbo'], lanes = [-9, 0, 9, -4.5, 5, 9.5, -9.5];
      for (let i = 0; i < P.count; i++) add({ kind: 'float', theme: floats[i % floats.length], long: 11.5, wide: 4.6, put: ride, route: P, lane: lanes[i % lanes.length], door: i % 2 ? 1 : -1, start: (i + 0.25 * rand()) * (P.to - P.from) / P.count });
      for (let i = 0; i < A.count; i++) add({ kind: 'tram', long: 12.5, wide: 3.3, put: ride, route: A, lane: A.lane, door: 1, start: (i + 0.2 * rand()) * (A.to - A.from) / A.count });
      GHOSTS.forEach((home, i) => add({ kind: 'ghost', cow: true, voice: 'boo', long: 2, wide: 2, put: haunt, home, pace: 0.42 + 0.1 * (i % 3), phase: rand() * TAU, wide_: 8.6 }));
      SWIMMERS.forEach(s => add({ kind: 'gator', cow: true, voice: 'snap', long: 6.4, wide: 1.7, put: swim, home: { s, far: 11 }, phase: rand() * 60 }));
      LURKERS.forEach(([k, s, e], i) => add({ kind: 'lurker', cow: true, voice: 'snap', long: 4, wide: 3, put: lurk, home: { s, d: way(k, s) + e * 3, turn: -e * Math.PI / 2 }, phase: i * 1.9 + rand() }));
      return list;
    }
    /* Beads thrown from the back of every float are a boost for whoever dares to follow that close. Cypress trunks are solid */
    function extra(race) {
      for (const car of race.traffic) if (car.kind === 'float' && !(car.toss > 0)) {
        const x = car.x - Math.sin(car.h) * BEADS.back, z = car.z - Math.cos(car.h) * BEADS.back;
        for (const r of race.racers) if (r.spin <= 0 && r.boost < 0.4 && (r.x - x) ** 2 + (r.z - z) ** 2 < BEADS.r ** 2) { r.boost = 0.9; if (r.isPlayer) race.events.push('boost'); }
      }
      for (const r of race.racers) if (me.field.along(r.s) < 1) for (const p of me.posts) {
        const dx = r.x - p.x, dz = r.z - p.z, reach = p.r + 1.35, far = Math.hypot(dx, dz);
        if (far >= reach || far < 0.01) continue;
        const nx = dx / far, nz = dz / far, into = -(Math.sin(r.vh) * nx + Math.cos(r.vh) * nz) * r.v;
        r.x = p.x + nx * reach; r.z = p.z + nz * reach;
        if (into > 3) { r.v *= 1 - 0.4 * into / Math.max(1, Math.abs(r.v)); r.kx += nx * into * 0.35; r.kz += nz * into * 0.35; if (!r.bump) { r.bump = 0.3; if (r.isPlayer) race.events.push('bump'); } }
      }
    }
    me = null;
    me = build({
      id: 'bayou', name: 'Gaslight Bayou',
      dense: streets(CORNERS.map(([x, y, r]) => [-x, y, r])),
      height: keyed(HEIGHT), half: keyed(HALF), pads: PADS, rows: ROWS, zones: ZONES, movers, extra,
      alley: ALLEY, field: {
        ...FIELD, trails: paths, knolls: BACKS.map(s => [s, way(1, s), 9.5, 2.5]), backs: BACKS.map(s => [s, way(1, s)]),
        // boardwalks stand a little above the mud
        deck(s, d) { const f = me ? me.field : null; if (!f) return 0; const u = f.along(s); if (u > 1) return 0; let y = 0; for (const k of [0, 2]) { const e = Math.abs(d - f.trail(k, s)) - f.path; if (e < 0.6) y = Math.max(y, DECK * smooth((0.6 - e) / 0.9)); } return y * smooth(Math.min(u, 1 - u) * 14); },
      },
    });
    // cypress trunks wherever there is room between the ways
    me.posts = []; let n = 0;
    for (let s = 1408; s < 1836; s += 13) for (const d of [-22 + (n % 3) * 3, -9 - (n % 2) * 2, 10 + (n % 3) * 1.5, 21 - (n % 2) * 3]) { n += 5; const r = 1.05 + (n % 4) * 0.12; if (me.field.trailEdge(s, d) > r + 1.9 && !me.posts.some(p => Math.hypot(p.s - s, p.d - d) < 15) && !BACKS.some(b => Math.hypot(b - s, d - way(1, b)) < 13)) me.posts.push({ ...me.point(s, d), s, d, r }); }
    me.routes = [A, P];
    return me;
  } });

  globalThis.Bayou = { SNAP, BEADS, DECK, bite };
}
