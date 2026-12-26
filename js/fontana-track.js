/* Inland Empire 500 as pure maths (no rendering): a lap of the lost superspeedway at Fontana, California, and of the country around it. fontana.js draws it.
   East along the banked tri-oval, round turns one and two, up the backstretch and out through the wall; up Route 66 towards Mount San Antonio (or along the
   dirt road through the orange groves), down the freeway among lorries, through the old steel mill the speedway was built on, with a leap over a river of
   steel, and home round the banking of turn four (or along pit road).
   Written as on the minimap: x to the right (east), y up (north); a point there is { x: -x, z: y } in the world. Loads after track.js, and before planner.js,
   whose worker needs it too. Everything that moves follows from the race clock alone. Track.fontana has what the scenery needs to know. */
{
  const { mod, wrapAngle, keyed } = Track, flip = list => list.map(([x, y, r]) => [-x, y, r]), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t)), DT = 1 / 60;
  const CORNERS = [
    [-30, -314], [70, -330, 500], [395, -279, 115], [395, -60, 112], [40, 35, 95], [-130, 318, 170], [-290, 400, 150], [-420, 330, 60], [-570, 440, 70], [-735, 425, 80],
    [-700, 150, 330], [-735, -170, 80], [-560, -165, 80], [-440, -20, 80], [-170, 40, 56], [-255, -278, 140],
  ];
  const WIDE = 5.2;                                                // half the width of either side way
  const GROVE = [[-55, 194], [-80, 235, 60], [-255, 300, 90], [-345, 342, 60], [-392, 345]];
  const PITS = [[3176, 0], [3236, 27, 60], [3284, 28.5, 90], [3340, 28.5, 90], [3388, 27.5, 110], [3444, 27, 60], [3489, 6]];      // as metres along the lap and left of its middle

  const height = keyed([[0, 6], [900, 6], [1070, 12], [1281, 27], [1450, 37], [1600, 35], [1772, 32], [1930, 27], [2176, 17], [2400, 8.5], [2500, 6], [3490, 6]]);
  const half = keyed([[0, 20], [330, 20], [370, 18], [860, 18], [950, 15], [1240, 14], [1330, 13], [1880, 13], [1965, 22], [2405, 22], [2500, 14], [2560, 13], [2980, 13], [3090, 14], [3200, 18], [3370, 18], [3440, 20], [3490, 20]]);
  /* How steep the banking is, as metres up per metre outwards. The inside edge of the road stays level, the wall outside goes up */
  const bank = keyed([[0, 0.17], [270, 0.17], [360, 0.3], [660, 0.3], [770, 0.07], [860, 0.07], [930, 0], [3130, 0], [3225, 0.3], [3380, 0.3], [3470, 0.17], [3490, 0.17]]);

  /* The river of steel in the mill. Nobody can miss the ramp and nobody falls in: it is as wide as the road, and even a slow kart is thrown across */
  const JUMP = { ramp: 2674, lip: 2696, far: 2722, down: 2742, high: 3.4 }, GRAVITY = 24, inGap = s => s > JUMP.lip && s < JUMP.far;

  /* The freeway. All of it goes our way. Vehicles come down it from the pass, on the outside lane, where the race joins it; move over one lane at a time
     to a lane of their own; and move back to the outside lane before the race leaves, to drive on south. All keep the same pace along the freeway, so
     they stay in line and never meet. lanes: metres left of the middle.
     Every second one comes from the left instead: out of a tunnel under the road from the groves, down a ramp, into the lane on the far left (FEEDER), and then
     over to the right a lane at a time, all the way across, to leave with the others */
  const FREEWAY = { on: 1984, off: 2408, ramp: 380, lanes: [-16.5, -9.9, -3.3, 3.3], shift: 44, speed: 21, count: 36 };
  const KINDS = { hatch: [5.2, 2.6], wagon: [6, 2.8], pickup: [6.4, 2.9], van: [7.2, 3.1], bus: [13, 3.8], semi: [14, 3.9] };
  const MIX = ['semi', 'hatch', 'semi', 'pickup', 'van', 'semi', 'wagon', 'pickup', 'semi', 'bus', 'hatch', 'semi', 'van'], LEFT = 4, EACH = [0, 2, 1, 3, 1, 2, 0, 3, 2, 1, 3, 0, 2];      // which lane those from the pass take
  /* from: inside the tunnel; beside: where the ramp has come alongside, `out` metres left of our middle; the merge takes `long` metres; `over`: where the
     first move to the right begins, and a new one every `each` metres (metres along the lap) */
  const FEEDER = { from: { x: 619, z: 432, h: Math.PI + 0.12, y: 23.4 }, hidden: 5, beside: 2050, out: 27, lane: 16.5, long: 48, over: 2130, each: 50, wide: 3.9 };
  const TICK = 0.1;

  function plan() {
    const dense = Track.streets(flip(CORNERS)), flat = Track.build({ id: 'fontana', dense, height: () => 0, half: () => 15, pads: [], rows: [] }), { L } = flat;      // a first, flat version of the lap, only to look places up
    const lap = f => s => f(mod(s, L), L), wide = lap(half), steep = lap(bank);
    const pits = PITS.map(([s, d, r]) => { const p = flat.point(s, d); return [p.x, p.z, r]; });
    function lift(s, d) {
      const w = wide(s); let y = steep(s) * clamp(w - d, 0, 2 * w);
      if (s > JUMP.ramp && s < JUMP.down) y += JUMP.high * (s < JUMP.lip ? ((s - JUMP.ramp) / (JUMP.lip - JUMP.ramp)) ** 1.4 : s <= JUMP.far ? 1 : ((JUMP.down - s) / (JUMP.down - JUMP.far)) ** 1.4);
      return y;
    }
    let me = null, tables = null;

    /* ---------- the freeway's traffic, as timetables: where one is, every TICK seconds, for each lane ---------- */
    const LONG = FREEWAY.off - FREEWAY.on, TRIP = LONG + 2 * FREEWAY.ramp;
    /* A place on the freeway, u metres along it from far up the pass, d metres left of the middle of our road: straight on where the race isn't on it */
    function mainline(u, d) {
      const { on, off, ramp } = FREEWAY, s = clamp(on + u - ramp, on, off), p = me.point(s, d), more = on + u - ramp - s;
      return { x: p.x + Math.sin(p.h) * more, z: p.z + Math.cos(p.h) * more, y: p.y - me.rise(s, d) + 0.02 * more * (more < 0 ? -1.6 : -0.4), h: p.h, s, more };
    }
    function table(lane) {
      const { ramp, lanes, shift, speed } = FREEWAY, moves = lane, first = ramp + 26, last = ramp + LONG - 22 - moves * shift, list = [];
      const across = u => { let d = lanes[0]; for (let k = 0; k < moves; k++) d += (lanes[k + 1] - lanes[k]) * (smooth((u - first - k * shift) / shift) - smooth((u - last - (moves - 1 - k) * shift) / shift)); return d; };
      for (let u = 0; u < TRIP; u += speed * TICK) {
        const p = mainline(u, across(u)), a = mainline(u - 1, across(u - 1)), b = mainline(u + 1, across(u + 1)), at = me.at(p.s), on = Math.abs(p.more) < 45;
        const h = Math.atan2(b.x - a.x, b.z - a.z), q = p.more ? me.project(p.x, p.z, at.i) : null;
        list.push({ x: p.x, z: p.z, y: p.y, h, s: q ? q.s : p.s, d: on ? (q ? q.d : across(u)) : 999, i: q ? q.i : at.i, flow: speed * Math.cos(h - at.h), climb: Math.atan2(b.y - a.y, 2),
          sign: moves && u > first - 2.4 * speed && u < first + moves * shift - 6 || !moves && u > ramp - 40 && u < ramp + 20 ? 1 : u > last - 2.4 * speed && u < ramp + LONG + 50 ? -1 : 0 });      // left to join and move in, right to move out and leave, from 2.4 seconds before
      }
      return list;
    }
    /* The ramp on the left, a point every metre from inside the tunnel to where it runs beside the freeway */
    function feeder() {
      const { from, beside, out } = FEEDER, to = mainline(beside - FREEWAY.on + FREEWAY.ramp, out), far = Math.hypot(to.x - from.x, to.z - from.z) * 1.15, list = [], fine = [];
      for (let k = 0; k <= 400; k++) { const t = k / 400, a = 2 * t ** 3 - 3 * t * t + 1, b = t ** 3 - 2 * t * t + t, c = 1 - a, e = t ** 3 - t * t; fine.push([a * from.x + b * far * Math.sin(from.h) + c * to.x + e * far * Math.sin(to.h), a * from.z + b * far * Math.cos(from.h) + c * to.z + e * far * Math.cos(to.h)]); }
      let gone = 0, next = 0; const long = fine.reduce((sum, p, k) => sum + (k ? Math.hypot(p[0] - fine[k - 1][0], p[1] - fine[k - 1][1]) : 0), 0), n = Math.round(long);
      for (let k = 1; k < fine.length; k++) { const [x0, z0] = fine[k - 1], [x1, z1] = fine[k], step = Math.hypot(x1 - x0, z1 - z0); while (next <= gone + step && list.length <= n) { const f = (next - gone) / step; list.push({ x: x0 + (x1 - x0) * f, z: z0 + (z1 - z0) * f, y: from.y + (to.y - from.y) * smooth(next / long), h: Math.atan2(x1 - x0, z1 - z0) }); next += long / n; } gone += step; }
      while (list.length <= n) list.push({ ...to }); return list;
    }
    /* The timetable of those who come down it. As far along as the others at any moment, so nobody is ever beside them */
    function joining() {
      const { on, off, ramp, lanes, shift, speed } = FREEWAY, { hidden, beside, out, lane, long, over, each } = FEEDER, path = me.fontana.ramp, start = beside - on + ramp, first = start - path.length + 1, stops = [lane, 9.9, ...[...lanes].reverse()].filter((d, i, all) => !i || d < all[i - 1]), list = [];
      const across = u => { const s = u - start + beside; let d = out + (lane - out) * smooth((s - beside) / long); for (let k = 1; k < stops.length; k++) d += (stops[k] - stops[k - 1]) * smooth((s - over - (k - 1) * each) / shift); return d; };
      const place = u => { if (u >= start) return mainline(u, across(u)); const v = clamp(u - first, 0, path.length - 1), i = Math.min(path.length - 2, Math.floor(v)), a = path[i], b = path[i + 1], f = v - i; return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, y: a.y + (b.y - a.y) * f }; };
      let hint = me.at(1840).i;
      for (let u = 0; u < TRIP; u += speed * TICK) {
        const away = u < first + hidden, p = place(Math.max(u, first + hidden)), a = place(Math.max(u, first + hidden) - 1), b = place(Math.max(u, first + hidden) + 1), s = u - start + beside, h = Math.atan2(b.x - a.x, b.z - a.z), q = me.project(p.x, p.z, s < beside ? hint : me.at(Math.min(s, off)).i);
        hint = Math.max(hint, q.i); const by = s > beside - 45 && s < off + 45;
        list.push({ x: p.x, z: p.z, y: p.y, h, s: q.s, d: by ? q.d : 999, i: q.i, flow: speed * Math.cos(h - me.at(q.s).h), climb: Math.atan2(b.y - a.y, 2), away, sign: s > beside - 2.4 * speed && s < off + 50 ? -1 : 0 });
      }
      return list;
    }
    function ride(car, time, out) {
      const { table } = car, n = table.length, u = mod(car.start + time / TICK, n), i = Math.floor(u), f = i === n - 1 ? 0 : u - i, a = table[i], b = table[(i + 1) % n], near = f < 0.5 ? a : b;
      if (a.away || b.away) { Object.assign(out, a.away ? a : b); out.x = out.z = 1e5; out.d = 999; out.speed = out.vx = out.vz = 0; return out; }      // not out of the tunnel yet
      out.x = a.x + (b.x - a.x) * f; out.z = a.z + (b.z - a.z) * f; out.y = a.y + (b.y - a.y) * f; out.h = a.h + wrapAngle(b.h - a.h) * f; out.climb = near.climb;
      out.s = near.s; out.d = near.d; out.i = near.i; out.sign = near.sign; out.flow = near.flow; out.speed = FREEWAY.speed; out.vx = Math.sin(out.h) * out.speed; out.vz = Math.cos(out.h) * out.speed;
      return out;
    }
    function movers(rand) {
      tables ||= [...FREEWAY.lanes.map((_, k) => table(k)), joining()]; const n = tables[0].length, first = rand();
      return Array.from({ length: FREEWAY.count }, (_, i) => { const k = i >> 1, left = i % 2, lane = left ? LEFT : EACH[k % EACH.length], kind = MIX[(left ? k + 5 : k) % MIX.length], [long, wide] = KINDS[kind]; return { id: i, kind, long, wide, way: 1, big: kind === 'semi' || kind === 'bus', toss: 0, wreck: false, hop: 0, put: ride, table: tables[lane], lane, start: (i + first + 0.12 * (rand() - 0.5)) * n / FREEWAY.count }; });
    }

    /* ---------- the leap over the steel ---------- */
    const rules = {
      guide() {},
      settle(race, r, p) {
        if (!r.flight && inGap(r.s)) {
          r.v = Math.max(r.v, 24); const time = Math.max(0.8, (JUMP.far - r.s + 5) / Math.abs(r.v));
          r.flight = JUMP; r.climb = GRAVITY * time / 2; r.y = r.py; r.drift = r.charge = 0; r.boost = Math.max(r.boost, time); if (r.isPlayer) race.events.push('hop');
        }
        if (!r.flight) return;
        const over = inGap(r.s); r.climb -= GRAVITY * DT; r.y = r.py + r.climb * DT;
        if (!over && r.y <= p.y) { r.flight = null; r.y = p.y; r.leap = false; r.high = 0; r.boost = Math.max(r.boost, 0.6); Race.fx(race, 'thud', r, r.id, 1); if (r.isPlayer) race.events.push('bump', 'boost'); return; }
        r.y = Math.max(p.y, r.y); r.leap = true; r.high = r.y - p.y;
      },
      step(race) { if (race.items.length) race.items = race.items.filter(it => it.kind !== 'banana' || it.air > 0 || !inGap(it.s)); },      // nothing lies on air
    };

    /* Two runs of panels one after another on the outer side of the banking, from near the wall to the middle of the third lane from the left, each exactly as
       long as the small grandstand beside it (STANDS: from, to, how many panels; metres along the lap). Both lie wholly in an even bend, 20.1 m apart along their middles. The inside and pit road are shorter, and have item boxes instead */
    const STANDS = [[3215, 3372, 9], [372, 489.8, 7]], REACH = 3.65 / 19;      // the painted lanes are 7.3 m wide where the road is 19 m either side of its middle
    const BOOSTERS = STANDS.flatMap(([from, to, count]) => Array.from({ length: count }, (_, i) => { const s = from + 3.5 + (to - from - 7) * i / (count - 1), w = wide(s), left = -REACH * w, right = 0.8 - w; return [s, (left + right) / 2, 0, (left - right) / 2]; }));

    /* Rivals who stay out of pit road: three in four head for the panels, each to a lane of its own there, and the rest take the line they like. The same beside the other stand */
    const LANES = [NaN, -6, -9.5, -13], aims = { count: LANES.length, at: (k, s) => (s > 3140 && s < 3380 || s > 340 && s < 495 ? LANES[k] : NaN) };

    me = Track.build({
      id: 'fontana', name: 'Inland Empire 500', dense, height, half, lift, movers, rules, aims, banked: true, untaught: true,
      alleys: [{ path: flip(GROVE), wide: WIDE, pads: [1330, 1440] }, { path: pits, wide: WIDE, pads: [3285, 3385] }],
      pads: [
        [60, -8], [60, 8], [235, 0], [560, -10], [735, 6], [840, -6], [1010, 0], [1120, -6], [1290, 0], [1470, -4], [1640, 4], [1835, -4],
        [1990, 13], [2100, 16.5], [2215, 16.5], [2330, 16.5], [2480, 5], [2590, 0], [2668, -7], [2668, 7], [2900, 0], [3150, 3], ...BOOSTERS,
      ],
      rows: [190, 411, 450, 800, 1175, 1545, 1880, 2160, 2560, 2850, 3267, 3320, 3335],
      boxes: { 411: [3.5, 11.5], 450: [3.5, 11.5], 3267: [3.5, 11.5], 3320: [3.5, 11.5], 3335: [27.8, 32.2] },          // on the left beside the panels, and in pit road
      zones: { front: [3440, 330], oval: [3140, 900], sixtysix: [930, 1290], groves: [1290, 1900], freeway: [FREEWAY.on, FREEWAY.off], mill: [2500, 3000] },
    });
    me.fontana = { JUMP, FREEWAY, TRIP, WIDE, bank: steep, mainline, GROVE, inGap, STANDS, FEEDER, ramp: feeder() };
    return me;
  }
  Track.add({ id: 'fontana', name: 'Inland Empire 500', cup: 'star', order: 16, plan });
  globalThis.FontanaPlan = { CORNERS };
}
