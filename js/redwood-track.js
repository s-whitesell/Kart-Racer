/* Redwood Ramble as pure maths (no rendering): across the city of Marigold, up a winding highway through the redwoods, down a dirt road, over three
   farms and home by the covered bridge. redwood.js draws it. Loads after track.js.

   The city is a grid of square blocks with streets that meet at right angles, crossed from corner to corner: the centre line runs along the diagonal, so every
   street leans 45 degrees one way or the other. Four blocks stand on the centre line, with a crossing before, between and after them (NODES), and at every
   one racers go left or right. All ways are equally long, but those who go straight over at the crossings have fewer corners. The second block is a park.

   The farmland is one long field with fenced islands in it. Places there are given as u, metres into it, and d, metres left of the centre line.
   Fences, bales, walls and buildings are solid, plants are soft. Track.farm and Track.city have what the scenery needs to know. */
{
  const { mod, wrapAngle } = Track, DIAGONAL = Math.PI / 4, flip = list => list.map(([x, y, r]) => [-x, y, r]);
  const linear = keys => s => { let k = 1; while (k < keys.length - 1 && keys[k][0] < s) k++; const [a, p] = keys[k - 1], [b, q] = keys[k], t = Math.max(0, Math.min(1, (s - a) / (b - a))); return p + (q - p) * t; };

  /* ---------- the city ---------- */
  /* Sized for people at 150cc: a kart at full speed turns with a radius of about 40 m, and a normal line round these corners has one of about 50 */
  const BLOCK = 80, STREET = 30, STEP = (BLOCK + STREET) / Math.SQRT2, TIP = BLOCK / Math.SQRT2, CUT = 24 / Math.SQRT2, EDGE = STEP + STREET / Math.SQRT2 - 12;      // sides of a block and width of a street; from a crossing to the next corner; from the middle of a block to its corners; how much of those is cut off; where the city ends
  const NODES = [0, 1, 2, 3, 4].map(k => 95 + 2 * STEP * k), MIDS = NODES.slice(0, 4).map(s => s + STEP), PARK = 1, POOL = 10;                  // POOL: radius of the fountain
  /* A block of the grid with its middle at s, d: pointed fore and aft, with the corners at either side cut off */
  const square = (s, d) => { const side = e => [[s - TIP, d], [s - CUT, d + e * (TIP - CUT)], [s + CUT, d + e * (TIP - CUT)], [s + TIP, d]]; return { up: side(1), down: side(-1) }; };
  /* The ones at the city's edge, as far as they can be seen from the streets */
  const outer = (s, e) => { const far = EDGE + 6, w = far - STEP + TIP, near = [[s - w, e * far], [s - CUT, e * (STEP - TIP + CUT)], [s + CUT, e * (STEP - TIP + CUT)], [s + w, e * far]], flat = [near[0], near[3]]; return e > 0 ? { up: flat, down: near } : { up: near, down: flat }; };
  const grove = (s, e) => { const near = TIP - CUT - 14, a = [s - TIP + near, e * near], b = [s + TIP - near, e * near], far = [a, [s - CUT, e * (TIP - CUT)], [s + CUT, e * (TIP - CUT)], b]; return { kind: 'grove', ...(e > 0 ? { up: far, down: [a, b] } : { up: [a, b], down: far }) }; };
  const round = (kind, s, d, r) => { const side = e => [[s - r * 1.2, d], [s - r * 0.5, d + e * r * 0.92], [s + r * 0.5, d + e * r * 0.92], [s + r * 1.2, d]]; return { kind, up: side(1), down: side(-1) }; };
  const CITY = [
    ...MIDS.flatMap((s, k) => (k === PARK ? [round('fountain', s, 0, POOL), grove(s, 1), grove(s, -1)] : [{ kind: 'block', n: k, ...square(s, 0) }])),
    ...[1, 2, 3].flatMap(k => [1, -1].map(e => ({ kind: 'outer', n: k, e, ...outer(NODES[k], e) }))),
  ];
  const away = (k, u, e, side = 0) => [NODES[k] + u - e * side * 0.7, e * u + side * 0.7, e * DIAGONAL], back = (k, u, e) => [MIDS[k] + u, e * (STEP - u), -e * DIAGONAL];      // in the street leaving crossing k on side e, u metres of the lap on; and in the one that leads to the next crossing
  /* Two one-way streets with cars, each straight across the city through one crossing: which one, and to which side they go. spare: the car that is left out, as it would meet everybody at once just after the start */
  const CARS = [{ node: 1, to: 1, kinds: ['taxi', 'wagon', 'taxi', 'van'], spare: 0 }, { node: 3, to: -1, kinds: ['taxi', 'bus', 'wagon', 'taxi'], spare: 3 }], PACE = 12, OUT = 46, LANE = 8;

  /* ---------- the farms ---------- */
  const FROM = 2398, LONG = 763, B = 36, C = 108;                  // where the farmland begins, how long it is; the second and the third farm lie this much further on than the first plan had them
  const at = u => FROM + u, isle = (kind, up, down, by = 0) => ({ kind, up: up.map(([u, d]) => [at(u + by), d]), down: down.map(([u, d]) => [at(u + by), d]) });
  const FARMS = [
    isle('paddock', [[36, 10], [70, 28], [128, 28], [148, 12]], [[36, 10], [78, 5.5], [124, 5.5], [148, 12]]),
    isle('yard', [[36, -10], [78, -5.5], [124, -5.5], [152, -14]], [[36, -10], [80, -34], [130, -34], [152, -14]]),
    isle('corn', [[226, 30], [386, 30], [432, 11]], [[226, 30], [386, -13], [432, 11]], B),
    isle('wheat', [[196, -11], [242, 13], [402, -35]], [[196, -11], [242, -35], [402, -35]], B),
    isle('orchard', [[458, -2], [508, 26], [530, 26], [556, 4]], [[458, -2], [508, -28], [530, -28], [562, 4]].map(([u, d]) => [Math.min(u, 556), d]), C),
    isle('bales', [[502, -47], [509, -40.5], [515, -40.5], [522, -47]], [[502, -47], [508, -53], [516, -53], [522, -47]], C),
    isle('pumpkins', [[578, -6], [604, 8], [618, 8], [636, -3]], [[578, -6], [604, -14], [618, -14], [636, -3]], C),
  ];
  const RAMPS = [[94, -49], [270 + B, -52], [492 + C, 43]].map(([u, d]) => ({ s: at(u), d, long: 14, wide: 5, high: 2.8, pit: [20, 7] }));
  /* Gates that burst open: whoever is first through a shut one loses a little speed, and it stays open for a while. lo and hi: from post to post */
  const BURST = [{ s: at(78), lo: -5.5, hi: 5.5 }, { s: at(512 + C), lo: -40.5, hi: -28 }], OPEN = 6, COST = 0.84;
  const COWS = [[at(100), 5, 20, 68]];
  const LOOPS = [
    { kind: 'combine', speed: 5, count: 1, turn: 4.5, path: [[300, 42], [391, 42], [391, 52], [300, 52]] },
    { kind: 'tractor', trailer: true, speed: 11, count: 1, turn: 9, path: [[250, 24], [375, -14], [406, -22], [414, -40], [240, -40], [196, -24], [184, -11], [204, 6]].map(([u, d]) => [u + B, d]) },
    { kind: 'tractor', speed: 10, count: 1, turn: 6, path: [[668, -82], [668, 82], [681, 82], [681, -82]] },
  ];

  /* ---------- ways through, for computer drivers (ways.js) and for the paths in the grass ----------
     Each step of a route is a choice between ways: often: how often they are taken; keen: that much more by racers without an item, for the boxes there;
     through: [s, d] points that say between which walls it goes; keep: [from, to, lo, hi], where it has to be to meet a ramp or miss some mud */
  const side = (k, e, more = {}) => ({ often: 1, through: [[MIDS[k], e * STEP * 0.85], [NODES[k + 1], 0]], ...more });
  const lawn = e => ({ often: 0.5, through: [[MIDS[PARK] - 8, e * 15], [MIDS[PARK] + 8, e * 15], [NODES[PARK + 1], 0]] });
  const lane = (points, keep = [], more = {}) => ({ often: 1, through: points.map(([u, d]) => [at(u), d]), keep: keep.map(([a, b, lo, hi]) => [at(a), at(b), lo, hi]), ...more });
  const DAIRY = [
    lane([[36, 11], [70, 43], [128, 43], [148, 20]], [[71, 77, 31.5, 36]]), lane([[36, 0], [148, 0]]),
    lane([[36, -13], [80, -45], [130, -45], [152, -22]], [[47, 64, -29, -25], [64, 68, -35, -31], [92, 110, -51, -47]]),
  ];
  const GRAIN = [
    lane([[232, 20], [262, 46], [422, 46], [468, 30]], [[413, 419, 43, 49]]), lane([[232, 6], [262, 22], [278, 20], [422, -18], [468, -5]], [], { keen: 1.6 }),
    lane([[232, -20], [278, -44], [438, -44], [468, -25]], [[304, 322, -54, -50], [374, 398, -39.5, -38]]),
  ];
  const ORCHARD = [lane([[566, 6], [616, 42], [638, 42], [664, 14]], [[598, 616, 41, 45]]), lane([[566, -9], [616, -34], [638, -34], [664, -7]], [[635, 641, -40, -36]])];
  const PATCH = [lane([[686, 5], [712, 24], [744, 4]], [[711, 717, 17, 23]]), lane([[686, -14], [712, -28], [744, -9]], [[711, 717, -27, -22]])];
  const ROOM = 5.4;                                                 // metres from the houses
  const ROUTES = [
    { from: [58, 0], to: [776, 0], steps: [[side(0, 1), side(0, -1, { keen: 1.8 })], [side(1, 1, { keen: 1.5 }), side(1, -1, { keen: 1.5 }), lawn(1), lawn(-1)], [side(2, 1, { keen: 1.8 }), side(2, -1)], [side(3, 1), side(3, -1)]] },
    { from: [at(-14), 0], to: [at(LONG + 6), 0], steps: [DAIRY, GRAIN, ORCHARD, PATCH] },
  ];

  /* ---------- vehicles on a round of their own ----------
     The front axle is led along the line and the back one is pulled after it, as is a trailer behind that, so they swing round their corners */
  const TICK = 0.1, FINE = 0.5, AXLE = { combine: 2.6, tractor: 1.3 }, HITCH = 2.4, TRAILER = 3;
  const haul = (p, q, long) => { const x = q.x - p.x, z = q.z - p.z, k = long / (Math.hypot(x, z) || 1); return { x: p.x + x * k, z: p.z + z * k }; };
  function loop({ kind, trailer, path, turn, speed }, course) {
    const corners = path.map(([u, d]) => { const p = course.point(at(u), d); return [p.x, p.z, turn]; }), first = corners[0], last = corners[corners.length - 1];
    const raw = Track.streets([[(first[0] + last[0]) / 2, (first[1] + last[1]) / 2], ...corners]), line = [], n = raw.length; let left = 0;
    for (let i = 0; i < n; i++) { const [ax, az] = raw[i], [bx, bz] = raw[(i + 1) % n], long = Math.hypot(bx - ax, bz - az); let u = left; for (; u < long; u += FINE) line.push({ x: ax + (bx - ax) * u / long, z: az + (bz - az) * u / long }); left = u - long; }
    const m = line.length, reach = AXLE[kind], units = trailer ? [[], []] : [[]]; let rear = line[mod(-Math.round(2 * reach / FINE), m)], cart = line[mod(-Math.round((2 * reach + HITCH + TRAILER) / FINE), m)], hint = null;
    for (let round = 0; round < 2; round++) for (let i = 0; i < m; i++) {
      const p = line[i]; rear = haul(p, rear, 2 * reach); const h = Math.atan2(p.x - rear.x, p.z - rear.z), mid = { x: (p.x + rear.x) / 2, z: (p.z + rear.z) / 2, h }, hook = { x: mid.x - Math.sin(h) * HITCH, z: mid.z - Math.cos(h) * HITCH };
      cart = haul(hook, cart, TRAILER); if (!round) continue;
      units[0].push(mid); if (trailer) units[1].push({ ...cart, h: Math.atan2(hook.x - cart.x, hook.z - cart.z) });
    }
    const steps = Math.round(m * FINE / speed / TICK);
    return units.map(poses => {
      const table = Array.from({ length: steps }, (_, t) => { const p = poses[Math.floor(t / steps * m)], q = hint = course.project(p.x, p.z); return { ...p, s: q.s, d: q.d, i: q.i, y: q.y, flow: speed * Math.cos(p.h - course.pts[q.i].h) }; }), n = table.length;
      const bend = table.map((p, t) => { const a = wrapAngle(table[(t + 4) % n].h - table[mod(t - 4, n)].h); return Math.abs(a) < 0.12 ? 0 : Math.sign(a); });
      table.forEach((p, t) => { p.sign = 0; for (let k = 0; k < 22 && !p.sign; k += 2) p.sign = bend[(t + k) % n]; });      // signals two seconds ahead of a corner
      return table;
    });
  }
  function drive(car, time, out) {
    const { table } = car, n = table.length, u = mod(car.start + time / TICK, n), i = Math.floor(u), f = u - i, a = table[i], b = table[(i + 1) % n], near = f < 0.5 ? a : b;
    out.x = a.x + (b.x - a.x) * f; out.z = a.z + (b.z - a.z) * f; out.y = a.y + (b.y - a.y) * f; out.h = a.h + wrapAngle(b.h - a.h) * f;
    out.s = near.s; out.d = near.d; out.i = near.i; out.flow = near.flow; out.sign = near.sign; out.speed = car.pace; out.vx = Math.sin(out.h) * car.pace; out.vz = Math.cos(out.h) * car.pace;
    return out;
  }
  /* City cars: out of one parking garage, along their street and into another, where they stay out of sight until it's their turn again */
  const FAR = EDGE + OUT, RUN = 2 * FAR * Math.SQRT2, GAP = 24;      // metres from end to end, and out of sight
  function cross(car, time, out) {
    const { node, to } = car.street, u = Math.min(RUN, mod(car.start + PACE * time, RUN + GAP)), d = to * (u / Math.SQRT2 - FAR) - LANE / Math.SQRT2, s = NODES[node] + u / Math.SQRT2 - FAR + to * LANE / Math.SQRT2, c = course.at(s);      // in the right-hand lane
    out.s = s; out.d = d; out.i = c.i; out.x = c.x + Math.cos(c.h) * d; out.z = c.z - Math.sin(c.h) * d; out.y = c.y; out.h = c.h + to * DIAGONAL; out.speed = PACE; out.flow = PACE * Math.SQRT1_2; out.vx = Math.sin(out.h) * PACE; out.vz = Math.cos(out.h) * PACE; out.sign = 0;
    return out;
  }

  let course = null, tables = null;
  function hazards(rand) {
    const list = [], add = o => { const [long, wide] = Traffic.KINDS[o.kind]; list.push({ id: 100 + list.length, long, wide, way: 1, toss: 0, wreck: false, hop: 0, ...o }); };
    CARS.forEach(street => street.kinds.forEach((kind, i) => i !== street.spare && add({ kind, street, path: cross, start: (i + 0.25 * rand()) * (RUN + GAP) / street.kinds.length })));
    tables ||= LOOPS.map(q => loop(q, course));
    LOOPS.forEach((q, k) => { const start = rand() * tables[k][0].length; tables[k].forEach((table, n) => add({ kind: n ? 'trailer' : q.kind, path: drive, table, start, pace: q.speed, round: k })); });
    return list;
  }
  /* Seconds until a car is in the way at a crossing with cars; 0 while one is */
  function busy(race, node, time = race.time) {
    let soon = Infinity;
    for (const car of race.traffic) if (car.street?.node === node && !(car.toss > 0)) { const u = mod(car.start + PACE * time, RUN + GAP) - RUN / 2; if (u < 17) soon = Math.min(soon, Math.max(0, (-17 - u) / PACE)); }
    return soon;
  }

  /* The traffic light for those who cross a street with cars: 0 red, 1 amber, 2 green. It minds cars only, never racers: red from a little before a car gets
     to the crossing until its tail has left it */
  function light(race, node, time = race.time) {
    let state = 2;
    for (const car of race.traffic) if (car.street?.node === node && !(car.toss > 0)) { const u = mod(car.start + PACE * time, RUN + GAP) - RUN / 2, tail = 16 + car.long / 2, from = -17 - 1.8 * PACE; if (u > from && u < tail) return 0; if (u > from - 0.9 * PACE && u <= from) state = 1; }
    return state;
  }
  /* How far the door of a garage has rolled up, 0 to 1: the one that a street's cars come out of (end 0) or go into (end 1) */
  function door(race, street, end, time = race.time) {
    let open = 0;
    for (const car of race.traffic) if (car.street === street && !(car.toss > 0)) { const u = mod(car.start + PACE * time, RUN + GAP), way = end ? RUN - u : u; if (way > 0) open = Math.max(open, Math.min(1, Math.max(0, way / 11), Math.max(0, (46 - way) / 12))); }
    return open;
  }

  /* Gates that burst open. race.burst: until when each stays open, and when and how hard it was hit */
  function extra(race) {
    const gates = race.burst ||= BURST.map(() => ({ until: -1, hit: -9 }));
    for (const r of race.racers) BURST.forEach((g, k) => {
      if (Math.abs(r.s - g.s) > 1.6 || r.d < g.lo || r.d > g.hi || r.v < 1) return;
      const q = gates[k]; if (race.time < q.until) return;
      q.until = race.time + OPEN; q.hit = race.time; if (r.boost <= 0 && r.star <= 0) r.v *= COST;
      Race.fx(race, 'bump', { x: r.x + Math.sin(r.h) * 1.5, y: r.y, z: r.z + Math.cos(r.h) * 1.5 }, r.id, 0.7); if (r.isPlayer) race.events.push('bump');
    });
  }

  const PADS = [
    [40, 0], away(0, 34, 1), [NODES[1], 0], back(1, 31, 1), back(1, 31, -1), away(2, 34, -1), [NODES[3], 0], away(3, 34, 1), away(3, 34, -1), [752, 0],
    [1021, 0], [1256, 4], [1364, -5], [1601, 0], [2001, -3.5], [2216, 4], [2336, 0],
    [at(74), 34], [at(120), 34], [at(108), 0], [at(66), -33], [at(278), 36], [at(346), 35], [at(416), 46], [at(330), 4.5], [at(652), 34], [at(714), 20], [at(714), -25],
    [3176, 0], [3276, 0], [3430, 3],
  ];
  const across = d => [-9, -4.5, 0, 4.5, 9].map(x => d + x), BOXES = [
    [NODES[0] + 50, across(-50)], [NODES[1] + 38, across(38)], [NODES[1] + 54, across(-54)], [NODES[2] + 50, across(50)], [884], [1488], [2101],
    [at(180), [-34, -17, 0, 17, 34]], [at(356), [3.2, 0.2, -2.8, -5.8, -8.8]], [at(552), [30, 24, 0, -24, -30]], [3322], [3618],
  ];
  const plan = () => {
    tables = null;
    const lines = {}, line = (k, picks) => (lines[k + ':' + picks] ||= (() => { const { from, to, steps } = ROUTES[k], ways = steps.map((list, i) => list[picks[i]]); return course.taut([from, ...(k ? [] : [[NODES[0], 0]]), ...ways.flatMap(w => w.through), to], ways.flatMap(w => w.keep || []), k ? 2.4 : ROOM); })());
    course = Track.build({
      id: 'redwood', name: 'Redwood Ramble',
      dense: Track.streets(flip([
        [600.4, -375], [-220.2, -375, 60], [-275, -208, 56], [-398, -238, 48], [-446, -118, 60], [-328, -62, 50], [-345, 62, 50], [-482, 72, 50], [-505, 195, 58], [-392, 226, 55],
        [-368, 412, 38], [-245, 392, 50], [-196, 282, 50], [-78, 284, 52], [-35, 374, 50], [200, 372, 100], [447, 164, 100], [447, -200, 56], [680, -262, 44], [680, -375, 42],
      ])),
      height: Track.keyed([[0, 6], [776, 6], [926, 9], [1086, 15], [1256, 23], [1416, 27], [1586, 36], [1746, 40], [1926, 43], [2076, 42], [2216, 34], [2326, 26], [2458, 17], [2618, 13], [2778, 13], [2978, 9.5], [3118, 9], [3183, 10.5], [3237, 10.5], [3328, 7], [3500, 6]]),
      half: linear([[0, 13], [NODES[0] - 19, 14], [NODES[0], STEP - TIP], [NODES[0] + EDGE - STEP + TIP, EDGE], [NODES[4] - EDGE + STEP - TIP, EDGE], [NODES[4], STEP - TIP], [NODES[4] + 19, 14], [758, 14], [776, 12], [1906, 12], [1976, 10.5], [2336, 10.5], [FROM, 11], [at(20), 18], [at(80), 58], [at(548), 58], [at(588), 52], [at(688), 52], [at(LONG), 12], [3600, 12], [3640, 13], [3900, 13]]),
      pads: PADS, rows: BOXES.map(r => r[0]), boxes: Object.fromEntries(BOXES.filter(r => r[1])),
      zones: { town: 776, detour: 1926, forest: 2356, dirt: [1926, FROM + LONG + 14], bridge: [3180, 3228] },
      blocks: [...CITY, ...FARMS], lawns: [square(MIDS[PARK], 0)],
      field: {
        from: FROM, to: FROM + LONG, path: 5.2, sure: 38, pads: [], ramps: RAMPS,
        trails: ({ taut }) => [[0, 0, 0, 0], [0, 1, 0, 1], [0, 2, 1, 0], [1, 0, 1, 1], [1, 1, 0, 0], [1, 2, 1, 1], [2, 0, 1, 0], [2, 1, 1, 0], [2, 2, 0, 1]].map(picks => {
          const { from, to, steps } = ROUTES[1], ways = steps.map((list, i) => list[picks[i]]), { line } = taut([from, ...ways.flatMap(w => w.through), to], ways.flatMap(w => w.keep), 5.4), soft = line.map((_, i) => { let t = 0, n = 0; for (let k = -5; k <= 5; k++) if (line[i + k] !== undefined) { t += line[i + k]; n++; } return t / n; });
          return t => { const x = Math.min(soft.length - 1.001, Math.max(0, (t * LONG + 14) / 2)), i = Math.floor(x); return soft[i] + (soft[i + 1] - soft[i]) * (x - i); };
        }),
        knolls: [[at(196), 26, 15, 2.2], [at(520), 8, 16, 2.4]],
        mud: [[at(56), -36, 9, 5], [at(386), -48, 13, 7], [at(594), -45, 9, 4]],
      },
      // two-way traffic on the highway: s where a side road starts to bend, the way it leaves (+1 onwards), how sharply, and metres of straight before the dark (left: other values for the left side, here to keep its tunnel clear of the road that comes up from the city); early: moved on by this much of the gap between them, so that nobody pulls out into the pack just after the start
      traffic: { lane: 5.5, speed: 19.6, slow: 12, fast: 0, count: 6, early: 0.75, ends: [{ s: 988, way: -1, angle: 1.08, radius: 26, out: 34, left: { angle: 1.75 } }, { s: 1818, way: 1, angle: 1.08, radius: 26, out: 34 }] },
      cows: COWS, hazards, extra, untaught: true,
      routes: ROUTES.map((q, k) => ({ steps: q.steps, line: picks => line(k, picks) })),
      city: { NODES, MIDS, STEP, TIP, CUT, EDGE, BLOCK, STREET, PARK, POOL, CARS, OUT, LANE, busy, light, door }, farm: { at, FROM, LONG, B, C, ISLES: FARMS, BURST, LOOPS, OPEN },
    });
    return course;
  };
  Track.add({ id: 'redwood', name: 'Redwood Ramble', cup: 'classic', order: 0, plan });
  Track.use('redwood');
}
