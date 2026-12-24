/* Columbia Cloudburst as pure maths (no rendering): a wet lap over the Columbia River between Vancouver, Washington, and Portland, Oregon.
   Out of downtown Vancouver, east on State Route 14 (or through Fort Vancouver), south over the long concrete I-205 bridge, across the
   apron of Portland airport (or through the terminal), north over the green steel I-5 bridge, and home along the waterfront (or its boardwalk).
   Everything that moves is an entry of race.traffic with its own put(), and follows from the race clock alone. The planes fly one endless round:
   gate, runway, up over the I-5 bridge, over downtown and State Route 14, low over the I-205 bridge, down, and back to the same gate.
   Written as on the minimap: x to the right (east), y up (north); a point there is { x: -x, z: y } in the world. Loads after track.js. */
{
  const { mod, wrapAngle } = Track, smooth = t => (t = Math.max(0, Math.min(1, t)), t * t * (3 - 2 * t)), flip = list => list.map(([x, y, r]) => [-x, y, r]);
  const CORNERS = [
    [-430, 405], [-262, 405, 50], [-205, 288, 60], [-30, 262, 120], [120, 292, 190], [290, 256, 190], [400, 276, 150], [505, 250, 82],
    [490, 0, 420], [508, -222, 78], [400, -330, 90], [-215, -330, 90], [-330, -215, 85], [-330, 222, 52], [-585, 222, 44], [-585, 322, 42], [-500, 322, 40], [-500, 405, 40],
  ];
  const FORT = [[-150, 280.5], [-80, 299, 80], [-32, 330, 45], [170, 330, 45], [228, 266]], TERMINAL = [[335, -340], [272, -404, 45], [-40, -404, 45], [-105, -340]], PIER = [[-385, 218], [-425, 176, 32], [-520, 176, 32], [-560, 216]];
  const GROUND = 5;                                                // height of the airport

  /* The three roads with traffic. Lanes are metres left of the middle: the right half goes our way, the left half comes towards us.
     Vehicles join by a ramp at one end and leave by one at the other, on their own side of the road. `each`: how many to a lane */
  const ROADS = {
    sr14: { from: 325, to: 945, merge: 46, speed: 14, lanes: [-9.9, -3.4, 3.4, 9.9], each: 2 },
    i205: { from: 1002, to: 1476, merge: 48, speed: 21, lanes: [-22, -16.2, -10.4, -4.6, 4.6, 10.4, 16.2, 22], each: 3 },
    i5: { from: 2372, to: 2794, merge: 46, speed: 21, lanes: [-16.4, -10, -3.6, 3.6, 10, 16.4], each: 3 },
  };
  const KINDS = { hatch: [5.2, 2.6], wagon: [6, 2.8], pickup: [6.4, 2.9], van: [7.2, 3.1], bus: [13, 3.8], semi: [14, 3.9], plane: [27, 4.4], tug: [3.6, 2.3], cart: [3.8, 2.4], fuel: [8.6, 3.2], follow: [5, 2.6] };
  const MIX = { sr14: ['wagon', 'pickup', 'hatch', 'van', 'wagon', 'bus', 'hatch', 'pickup'], i205: ['wagon', 'semi', 'hatch', 'van', 'pickup', 'hatch', 'bus', 'wagon'], i5: ['hatch', 'pickup', 'semi', 'wagon', 'van', 'hatch', 'bus'] };

  let me = null;
  /* A place on the lap: fills in the fields everybody reads */
  function spot(out, s, d, turn, speed, flow) {
    const c = me.at(s);
    out.s = mod(s, me.L); out.d = d; out.i = c.i; out.x = c.x + Math.cos(c.h) * d; out.z = c.z - Math.sin(c.h) * d; out.y = c.y;
    out.h = c.h + turn; out.speed = speed; out.flow = flow; out.vx = Math.sin(out.h) * speed; out.vz = Math.cos(out.h) * speed;
    return out;
  }
  function ride(car, time, out) {
    const { from, to, merge } = car.road, { way, pace } = car, span = to - from, u = mod(car.start + pace * time, span), left = span - u, s = way > 0 ? from + u : to - u;
    const wall = -way * (me.at(s).half + 8), t = Math.min(1, Math.min(u, left) / merge), side = u < left ? 1 : -1, d = wall + (car.lane - wall) * smooth(t);
    const lean = t < 1 ? Math.atan(side * (car.lane - wall) * 6 * t * (1 - t) / merge) : 0;
    return spot(out, s, d, way > 0 ? lean : Math.PI - lean, pace, way * pace);
  }

  /* ---------- timetables: where something on a round of its own is, every TICK seconds ---------- */
  const TICK = 0.1;
  /* legs: { path: corners, or the same with `loop`, top: speed or f(metres along, length), y: f(metres along, length), back: moves tail first, wait: seconds stood still at its end } */
  function timetable(legs, accel) {
    const table = [];
    for (const { path, loop, top, y = () => GROUND, back, wait = 0, from = 0, to = 0 } of legs) {
      const raw = Track.streets(flip(path), !!loop), line = [], tops = typeof top === 'function' ? top : () => top; if (loop) raw.push(raw[0]);
      for (let i = 1, left = 0; i < raw.length; i++) { const [ax, az] = raw[i - 1], [bx, bz] = raw[i], long = Math.hypot(bx - ax, bz - az); let u = left; for (; u < long; u++) line.push([ax + (bx - ax) * u / long, az + (bz - az) * u / long]); left = u - long; }
      const n = line.length, v = line.map((_, i) => tops(i, n)); if (!loop) { v[0] = Math.min(v[0], from); v[n - 1] = Math.min(v[n - 1], to); }
      for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * accel));
      for (let i = n - 1; i > 0; i--) v[i - 1] = Math.min(v[i - 1], Math.sqrt(v[i] ** 2 + 2 * accel));
      const when = [0]; for (let i = 1; i < n; i++) when.push(when[i - 1] + 2 / Math.max(0.4, v[i] + v[i - 1]));
      const row = u => { const i = Math.min(n - 2, Math.floor(u)), f = u - i, a = line[Math.max(0, i - 2)], b = line[Math.min(n - 1, i + 3)]; return { x: line[i][0] + (line[i + 1][0] - line[i][0]) * f, z: line[i][1] + (line[i + 1][1] - line[i][1]) * f, y: y(u, n), h: Math.atan2(b[0] - a[0], b[1] - a[1]) + (back ? Math.PI : 0), v: (v[i] + (v[i + 1] - v[i]) * f) * (back ? -1 : 1) }; };
      for (let t = 0, i = 0; t < when[n - 1]; t += TICK) { while (i < n - 2 && when[i + 1] < t) i++; table.push(row(i + Math.min(1, (t - when[i]) / (when[i + 1] - when[i])))); }
      for (let t = 0; t < wait; t += TICK) table.push({ ...table[table.length - 1], v: 0 });
    }
    return table;
  }
  /* Where on the lap every row is. Whatever is up in the air is in nobody's way: d = 999 */
  function locate(table) {
    const n = table.length;
    table.forEach((p, k) => {
      const q = table[(k + 1) % n], o = table[(k + n - 1) % n]; p.air = p.y - GROUND; p.turn = wrapAngle(q.h - o.h) / (2 * TICK); p.climb = Math.atan2(q.y - o.y, Math.max(0.5, Math.hypot(q.x - o.x, q.z - o.z)));
      if (p.air > 1) { p.s = 0; p.d = 999; p.i = 0; p.flow = 0; return; }
      const at = me.project(p.x, p.z); p.s = at.s; p.d = at.d; p.i = at.i; p.flow = p.v * Math.cos(p.h - me.pts[at.i].h);
    });
    return table;
  }
  function round(car, time, out) {
    const { table } = car, n = table.length, u = mod(car.start + time / TICK, n), i = Math.floor(u), f = u - i, a = table[i], b = table[(i + 1) % n], mix = k => a[k] + (b[k] - a[k]) * f, near = f < 0.5 ? a : b;
    out.x = mix('x'); out.z = mix('z'); out.y = mix('y'); out.h = a.h + wrapAngle(b.h - a.h) * f; out.s = near.s; out.d = near.d; out.i = near.i; out.air = mix('air'); out.climb = mix('climb'); out.turn = mix('turn');
    out.speed = Math.abs(mix('v')); out.flow = near.flow; const v = mix('v'); out.vx = Math.sin(out.h) * v; out.vz = Math.cos(out.h) * v;
    return out;
  }

  /* ---------- the planes' round ---------- */
  const RUNWAY = { y: -238, west: -230, east: 400 }, GATES = [230, 150, 70, -10], FLEET = 8, ROUND = 216, CRUISE = 60, ARRIVE = -314, LEAVE = -346, STAND = -381;
  function flight(gate, hold) {
    const R = RUNWAY.y, taxi = 7;
    return timetable([
      { path: [[318, R], [-420, R, 130], [-420, 352, 130], [640, 352, 130], [640, R, 130], [300, R]], from: 0, to: 40, top: (u, n) => (u > n - 130 ? 44 : 50), y: (u, n) => GROUND + CRUISE * smooth((u - 215) / 330) * (1 - smooth((u - n + 470) / 468)) },
      { path: [[300, R], [-125, R], [-160, R, 20], [-160, ARRIVE, 20], [gate, ARRIVE, 18], [gate, STAND]], from: 40, top: u => (u < 395 ? 44 : taxi), wait: 12 + hold },
      { path: [[gate, STAND], [gate, LEAVE, 16], [gate - 28, LEAVE]], top: 4, back: true, wait: 2 },
      { path: [[gate - 28, LEAVE], [350, LEAVE, 20], [350, R, 16], [318, R]], top: taxi, wait: 1.5 },
    ], 4.2);
  }
  /* Rounds from different gates take the same time: whoever has less far to taxi waits longer at the gate */
  function fleet() {
    const n = Math.round(ROUND / TICK);
    return GATES.map(g => { const short = flight(g, 0).length; return locate(flight(g, (n - short) * TICK).slice(0, n)); });
  }
  /* Airport vehicles on closed rounds: a tug with baggage carts, fuel lorries, a follow-me car */
  const SERVICE = [
    { path: [[262, -384], [235, -384, 7], [235, -306, 9], [290, -306, 9], [290, -384, 7]], speed: 6.2, train: 3, count: 2 },
    { path: [[70, -384], [30, -384, 7], [30, -303, 9], [110, -303, 9], [110, -384, 7]], speed: 5.8, train: 3, count: 2 },
    { path: [[100, -323], [320, -323, 6], [320, -337, 6], [-120, -337, 6], [-120, -323, 6]], speed: 8, kind: 'fuel', count: 2 },
    { path: [[0, -300], [-135, -300, 10], [-135, -358, 10], [130, -358, 10], [130, -300, 10]], speed: 9, kind: 'follow', count: 2 },
  ];

  const { build, streets, keyed } = Track, FIELD = [1600, 2235], along = f => keyed(f);
  const RAMPS = [1795, 2050].map(s => ({ s, d: 0, long: 14, wide: 5, high: 2.8, pit: [-3, -20] }));      // no pit behind these
  Track.add({ id: 'columbia', name: 'Columbia Cloudburst', cup: 'star', order: 15, plan() {
    let tables = null;
    function movers(rand) {
      const list = [], add = o => { const [long, wide] = KINDS[o.kind]; list.push({ id: list.length, long, wide, toss: 0, wreck: false, hop: 0, ...o }); };
      tables ||= { planes: fleet(), service: SERVICE.map(q => locate(timetable([{ path: q.path, loop: true, top: q.speed }], 9))) };
      for (const name in ROADS) {
        const road = ROADS[name], span = road.to - road.from; let k = 0;
        road.lanes.forEach((lane, j) => { const way = lane < 0 ? 1 : -1, pace = road.speed * (1 - 0.05 * (j % 3)); for (let i = 0; i < road.each; i++) add({ kind: MIX[name][k++ % MIX[name].length], put: ride, road, way, lane, pace, start: (i + 0.37 * j + 0.3 * rand()) * span / road.each }); });
      }
      for (let i = 0; i < FLEET; i++) { const table = tables.planes[i % GATES.length]; add({ kind: 'plane', big: true, way: 1, put: round, table, start: (i + 0.55) * table.length / FLEET, livery: i, quiet: Infinity }); }
      SERVICE.forEach((q, k) => { const table = tables.service[k], first = rand(); for (let i = 0; i < q.count; i++) for (let c = 0; c <= (q.train || 0); c++) add({ kind: q.train ? (c ? 'cart' : 'tug') : q.kind, way: 1, put: round, table, start: (first + i / q.count) * table.length - c * 4.4 / q.speed / TICK }); });
      return list;
    }
    /* A plane cannot be blown up: whatever hits it only makes it hop */
    function extra(race) { for (const car of race.traffic) if (car.big && car.wreck) { car.wreck = false; car.toss = Math.min(car.toss, Race.K.TOSS); } }
    me = null;
    me = build({
      id: 'columbia', name: 'Columbia Cloudburst', dense: streets(flip(CORNERS)),
      height: keyed([[0, 10], [235, 10], [330, 8], [985, 8], [1200, 29], [1290, 28], [1468, GROUND], [2365, GROUND], [2610, 24], [2660, 24], [2800, 9], [3010, 9], [3120, 10]]),
      half: keyed([[0, 13], [240, 12.5], [320, 13.5], [955, 13.5], [1045, 25.5], [1435, 25.5], [1520, 14], [1600, 14], [1660, 34], [2165, 34], [2232, 14], [2300, 14], [2385, 20], [2775, 20], [2850, 13]]),
      pads: [[75, 0], [238, 0], [430, -6.6], [600, 6.6], [770, -6.6], [905, 6.6], [1092, 0], [1172, 0], [1252, 0], [1332, 0], [1465, -4], [1568, 3], [2275, 0], [2425, -6.8], [2505, 0], [2585, 6.8], [2700, 0], [2826, -4], [2930, -5], [3085, 0], [3222, -3]],
      rows: [135, 520, 850, 1212, 1540, 1752, 2005, 2545, 2885, 3165],
      zones: { town: [3010, 250], sr14: [300, 960], i205: [1062, 1428], airport: [1560, 2290], i5: [2400, 2768], waterfront: [2800, 3010] },
      alleys: [{ path: flip(FORT), wide: 5, pads: [470, 540, 600, 660] }, { path: flip(TERMINAL), wide: 5.5, pads: [1752, 1810, 1870, 1930, 1990] }, { path: flip(PIER), wide: 5, pads: [2905, 2955] }].map(a => ({ ...a, wide: 5.2 })),
      field: {
        from: FIELD[0], to: FIELD[1], path: 100, pads: [[0, 1720], [2, 1870], [0, 1960], [2, 2110]], knolls: [], mud: [], ramps: RAMPS, dust: '#cfe0ea', colors: ['#c3ccd6', '#eef2f6'],
        trails: [[[0, 0], [0.14, 23], [0.86, 23], [1, 0]], [[0, 0], [1, 0]], [[0, 0], [0.14, -23], [0.86, -23], [1, 0]]].map(along),
      },
      movers, extra, untaught: true,
    });
    me.roads = ROADS;
    me.airport = { RUNWAY, GATES, STAND, ARRIVE, LEAVE, GROUND };
    return me;
  } });
  globalThis.Columbia = { KINDS, ROADS, FORT, TERMINAL, PIER, CRUISE, round };
}
