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
     Vehicles drive in on a ramp, join the outside lane, move over one lane at a time to a lane of their own, and come back to the outside
     lane before they leave by another ramp. All on one side of a road keep the same time, so they stay in line and never meet.
     `ways`: 1 with us and -1 towards us; `on` and `off` are where its ramps meet the outside lane, `in` and `out` the ramps, as corners
     [x, y, radius, height], farthest end first and last; `shift` is how long a change of lane takes, `count` how many vehicles there are */
  const ROADS = {
    sr14: { speed: 14, lanes: [3.4, 9.9], shift: 42, ways: {
      1: { on: 356, off: 886, count: 6, in: [[-236, 246.4, 0, 8], [-190, 257, 90, 8]], out: [[418, 246, 60, 7], [444, 189, 34, 4.2], [560, 189, 60, 4.2], [742, 204, 0, 5]] },
      [-1]: { on: 922, off: 352, count: 6, in: [[520, 452, 0, 8], [492, 330, 70, 8], [448, 286, 50, 8]], out: [[-166, 293, 17, 8], [-172, 350, 60, 8], [-166, 440, 0, 9]] },
    } },
    i205: { speed: 21, lanes: [4.6, 10.4, 16.2, 22], shift: 40, ways: {
      1: { on: 1046, off: 1392, count: 15, in: [[453, 243, 0, 8.4], [468, 214, 40, 9.2]], out: [[479, -205, 32, 5.6], [420, -205, 0, 5], [226, -205, 0, 5]] },
      [-1]: { on: 1448, off: 1046, count: 18, in: [[497, -476, 0, 5], [519, -330, 120, 5], [521, -250, 60, 5.2]], out: [[524, 228, 60, 9], [585, 300, 60, 8], [735, 330, 0, 8]] },
    } },
    i5: { speed: 21, lanes: [3.6, 10, 16.4], shift: 40, ways: {
      1: { on: 2424, off: 2742, count: 14, in: [[-118, -206, 0, 5], [-250, -206, 0, 5], [-313.6, -206, 22, 5]], out: [[-312.5, 246, 36, 8.4], [-275, 246, 0, 8], [-254, 246, 0, 8]] },
      [-1]: { on: 2752, off: 2398, count: 13, in: [[-376, 194, 0, 8.6], [-362, 190, 12, 9.4]], out: [[-346, -240, 120, 5], [-372, -330, 90, 5], [-452, -432, 0, 5]] },
    } },
  };
  const KINDS = { hatch: [5.2, 2.6], wagon: [6, 2.8], pickup: [6.4, 2.9], van: [7.2, 3.1], bus: [13, 3.8], semi: [14, 3.9], plane: [27, 4.4], tug: [3.6, 2.3], cart: [3.8, 2.4], fuel: [8.6, 3.2], follow: [5, 2.6] };
  const MIX = { sr14: ['wagon', 'pickup', 'hatch', 'van', 'wagon', 'bus', 'hatch', 'pickup'], i205: ['wagon', 'semi', 'hatch', 'van', 'pickup', 'hatch', 'bus', 'wagon'], i5: ['hatch', 'pickup', 'semi', 'wagon', 'van', 'hatch', 'bus'] };

  let me = null;
  /* ---------- timetables: where something on a round of its own is, every TICK seconds ----------
     Only the wheels at the front are led along a line; the axle behind is pulled after them, as on anything with wheels, so whatever
     turns swings round smoothly and cuts its corners a little. A cart hangs on the hitch of whatever is ahead of it. Backwards, the main wheels lead */
  const TICK = 0.1, STEP = 0.25, GRIP = 3.4;                       // seconds, metres, sideways push allowed in a bend
  const AXLES = { plane: [9, 1.6], tug: [1.05, 1.05], fuel: [2.9, 2.8], follow: [1.5, 1.5] }, HITCH = 2.45, CART = 1.1;      // front and rear axle from the middle
  /* A point every STEP metres, with the bends eased in and out */
  function draw(path, loop) {
    const raw = Track.streets(flip(path), !!loop); if (loop) raw.push(raw[0]);
    let line = [], left = 0;
    for (let i = 1; i < raw.length; i++) { const [ax, az] = raw[i - 1], [bx, bz] = raw[i], long = Math.hypot(bx - ax, bz - az); let u = left; for (; u < long; u += STEP) line.push([ax + (bx - ax) * u / long, az + (bz - az) * u / long]); left = u - long; }
    const n = line.length, W = 12, get = i => (loop ? line[mod(i, n)] : line[Math.max(0, Math.min(n - 1, i))]);
    for (let k = 0; k < 2; k++) line = line.map((p, i) => { const w = loop ? W : Math.min(W, i, n - 1 - i); let x = 0, z = 0; for (let j = -w; j <= w; j++) { const q = get(i + j); x += q[0]; z += q[1]; } return [x / (2 * w + 1), z / (2 * w + 1)]; });
    if (loop) line.push(line[0]);
    return line;
  }
  /* When each point of a line is reached: slower in bends, stood still at `stops` [metres along, seconds] */
  function clock(line, { top, accel, from = 0, to = 0, stops = [], grip = () => GRIP }) {
    const n = line.length, tops = typeof top === 'function' ? top : () => top, R = 8, rest = new Map(stops.map(([u, t]) => [Math.min(n - 1, Math.round(u / STEP)), t]));
    const v = line.map((_, i) => {
      const a = line[Math.max(0, i - R)], b = line[i], c = line[Math.min(n - 1, i + R)], bend = Math.abs(wrapAngle(Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1]))) / (R * STEP);
      return rest.has(i) ? 0 : Math.min(tops(i * STEP, n * STEP), i >= R && i < n - R && bend > 0.012 ? Math.sqrt(grip(i * STEP) / bend) : 1e9);
    });
    v[0] = Math.min(v[0], from); v[n - 1] = Math.min(v[n - 1], to);
    for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * accel * STEP));
    for (let i = n - 1; i > 0; i--) v[i - 1] = Math.min(v[i - 1], Math.sqrt(v[i] ** 2 + 2 * accel * STEP));
    const when = [0], go = [rest.get(0) || 0]; for (let i = 1; i < n; i++) { when.push(go[i - 1] + 2 * STEP / Math.max(0.3, v[i] + v[i - 1])); go.push(when[i] + (rest.get(i) || 0)); }
    return { v, when, go };
  }
  const haul = (p, q, long) => { const x = q[0] - p[0], z = q[1] - p[1], k = long / (Math.hypot(x, z) || 1); return [p[0] + x * k, p[1] + z * k]; };      // q, pulled along by p
  /* The rows for a line with its poses: poses[i] = { x, z, h } */
  function rows(table, poses, { v, when, go }, y, back, rate = 1) {
    const n = poses.length, end = go[n - 1];
    for (let t = 0, i = 0; t < end - 1e-9; t += TICK * rate) {
      while (i < n - 2 && when[i + 1] <= t) i++;
      const f = t <= go[i] ? 0 : Math.min(1, (t - go[i]) / (when[i + 1] - go[i])), a = poses[i], b = poses[i + 1], u = (i + f) * STEP, still = t < go[i] || i === n - 2 && t > when[n - 1];
      table.push({ x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, y: y(u, n * STEP), h: a.h + wrapAngle(b.h - a.h) * f, v: still ? 0 : (v[i] + (v[i + 1] - v[i]) * f) * rate * (back ? -1 : 1), back: !!back });
    }
  }
  const middle = (front, rear, ahead) => { const h = Math.atan2(front[0] - rear[0], front[1] - rear[1]); return { x: front[0] - Math.sin(h) * ahead, z: front[1] - Math.cos(h) * ahead, h }; };
  /* Closed round of a vehicle and what it pulls: the poses of each, all on the same clock */
  function convoy(path, kind, carts = 0) {
    const line = draw(path, true), [front, rear] = AXLES[kind], n = line.length, units = Array.from({ length: carts + 1 }, () => []), tail = []; let lag = 0;
    for (let k = 0; k <= carts; k++) { lag += k ? HITCH + CART : front + rear; tail.push(line[mod(-Math.round(lag / STEP), n - 1)]); lag += k ? HITCH - CART : HITCH - rear; }
    for (let turn = 0; turn < 2; turn++) for (let i = 0; i < n; i++) {
      let p = line[i];
      for (let k = 0; k <= carts; k++) { tail[k] = haul(p, tail[k], k ? HITCH + CART : front + rear); const m = middle(p, tail[k], k ? HITCH : front); if (turn) units[k].push(m); p = [m.x - Math.sin(m.h) * HITCH, m.z - Math.cos(m.h) * HITCH]; }
    }
    return { line, units };
  }
  /* A vehicle's whole way over one of the roads: in by its ramp, over to lane number `lane` and back, and out by the other ramp */
  function drive(road, way, lane) {
    const { on, off, in: into, out } = road.ways[way], { lanes, shift, speed } = road, last = lanes.length - 1, long = Math.abs(off - on), moves = last - lane, near = 12, line = [], ups = [], marks = [];
    const corner = ([x, y, r]) => [-x, y, r], put = (x, z, y) => { line.push([x, z]); ups.push(y); }, across = u => -way * lanes.reduce((d, _, k) => (k < moves ? d + (lanes[last - k - 1] - lanes[last - k]) * (smooth((u - near - k * shift) / shift) - smooth((u - long + near + (moves - k) * shift) / shift)) : d), lanes[last]);
    const main = u => { const p = me.point(on + way * u, across(u)); return [p.x, p.z, p.y]; };
    const ramp = (points, first) => {                              // from a corner list with heights to a point every STEP metres
      const raw = Track.streets(points.map(corner), false), all = []; let left = 0, total = 0;
      for (let i = 1; i < raw.length; i++) { const [ax, az] = raw[i - 1], [bx, bz] = raw[i], l = Math.hypot(bx - ax, bz - az); let u = left; for (; u < l; u += STEP) all.push([ax + (bx - ax) * u / l, az + (bz - az) * u / l]); left = u - l; total += l; }
      // the height follows the corners: where along the line each of them is nearest
      const at = points.map(([x, y]) => { let best = 1e9, k = 0; all.forEach((p, i) => { const q = (p[0] + x) ** 2 + (p[1] - y) ** 2; if (q < best) { best = q; k = i; } }); return k; }); at[0] = 0; at[at.length - 1] = all.length;
      all.forEach((p, i) => { let k = 0; while (k < at.length - 2 && i > at[k + 1]) k++; const f = (i - at[k]) / Math.max(1, at[k + 1] - at[k]); put(p[0], p[1], points[k][3] + (points[k + 1][3] - points[k][3]) * smooth(f)); });
    };
    const flat = ([x, z, y]) => [-x, z, 0, y];
    ramp([...into, flat(main(0))]); const start = line.length;
    let at = main(0); for (let u = 0, left = 0; u < long; u += 1) { const next = main(Math.min(long, u + 1)), l = Math.hypot(next[0] - at[0], next[1] - at[1]); for (; left < l; left += STEP) { const f = left / l; put(at[0] + (next[0] - at[0]) * f, at[1] + (next[1] - at[1]) * f, at[2] + (next[2] - at[2]) * f); marks[line.length] = u + f; } left -= l; at = next; }
    const end = line.length; ramp([flat(main(long)), ...out]);
    const n = line.length, W = 40, sum = [[0, 0, 0]], soft = []; for (let i = 0; i < n; i++) sum.push([sum[i][0] + line[i][0], sum[i][1] + line[i][1], sum[i][2] + ups[i]]);
    const ease = i => { const w = Math.min(W, i, n - 1 - i), a = sum[i - w], b = sum[i + w + 1]; return [0, 1, 2].map(k => (b[k] - a[k]) / (2 * w + 1)); };      // the joints between road and ramp eased out
    for (let i = 0; i < n; i++) soft.push(ease(i));
    /* Signals: left to join and to move in, right to move out and to leave, from 2.5 seconds before */
    const early = 2.5 * speed, sign = soft.map((_, i) => { if (i < start) return i > start - 45 / STEP ? 1 : 0; if (i >= end) return i < end + 40 / STEP ? -1 : 0; const u = marks[i] ?? 0, k = moves * shift; return u < 14 || moves && u < near + k ? 1 : u > long - near - k - early ? -1 : 0; });
    return { line: soft, sign, start, end };
  }
  function highway(road, way) {
    const { count } = road.ways[way], paths = road.lanes.map((_, lane) => drive(road, way, lane)), times = paths.map(({ line, start, end }) => clock(line, { top: road.speed, accel: 3, from: road.speed * 0.75, to: road.speed * 0.75, grip: u => (u < start * STEP - 4 || u > end * STEP + 4 ? 4.6 : 1e9) }));
    const n = Math.round(times[times.length - 1].go.at(-1) / TICK / count) * count;                                          // rows of every table, whichever lane
    const tables = paths.map(({ line, sign, start, end }, k) => {
      const table = [], last = line.length - 1, time = times[k], rate = time.go[last] / (n * TICK);
      const poses = line.map((p, i) => { const a = line[Math.max(0, i - 8)], b = line[Math.min(last, i + 8)]; return { x: p[0], z: p[1], h: Math.atan2(b[0] - a[0], b[1] - a[1]) }; });
      rows(table, poses, time, u => line[Math.min(last, Math.round(u / STEP))][2], false, rate); table.length = n; let hint;
      table.forEach((p, i) => {
        const q = table[Math.min(n - 1, i + 1)], o = table[Math.max(0, i - 1)], at = me.project(p.x, p.z, hint); hint = at.i; p.turn = 0; p.air = 0; p.climb = Math.atan2(q.y - o.y, Math.max(0.5, Math.hypot(q.x - o.x, q.z - o.z)));
        p.s = at.s; p.i = at.i; p.d = Math.abs(at.d) > at.half + 7 ? 999 : at.d; p.flow = p.v * Math.cos(p.h - me.pts[at.i].h);
      });
      // signals by place along the line
      let j = 0; for (const p of table) { let best = 1e9; for (let i = j; i <= Math.min(last, j + 30); i++) { const q = (line[i][0] - p.x) ** 2 + (line[i][1] - p.z) ** 2; if (q < best) { best = q; j = i; } } p.sign = sign[j]; }
      return table;
    });
    return { tables, paths };
  }
  /* The side each row signals: 1 left, -1 right, 2 both (pushed backwards), from `early` seconds of driving before a bend until it is through */
  function signals(table, early) {
    const n = table.length, bend = table.map((p, k) => (p.air > 0.5 || Math.abs(p.turn) < 0.07 ? 0 : Math.sign(p.turn)));
    table.forEach((p, k) => {
      p.sign = 0; if (p.air > 0.5) return; if (p.back) { p.sign = 2; return; }
      if (p.v > 20) return;
      for (let j = 0, left = early / TICK; left > 0 && j < 300; j++) { const q = table[(k + j) % n]; if (q.back || q.air > 0.5) return; if (bend[(k + j) % n]) { p.sign = bend[(k + j) % n]; return; } if (Math.abs(q.v) > 0.3) left--; }
    });
    return table;
  }
  /* Where on the lap every row is. Whatever is up in the air is in nobody's way: d = 999 */
  function locate(table) {
    const n = table.length; let hint;
    table.forEach((p, k) => {
      const q = table[(k + 1) % n], o = table[(k + n - 1) % n]; p.air = p.y - GROUND; p.turn = wrapAngle(q.h - o.h) / (2 * TICK); p.climb = Math.atan2(q.y - o.y, Math.max(0.5, Math.hypot(q.x - o.x, q.z - o.z)));
      if (p.air > 1) { p.s = 0; p.d = 999; p.i = 0; p.flow = 0; hint = null; return; }
      const at = me.project(p.x, p.z, hint); hint = at.i; p.s = at.s; p.d = at.d; p.i = at.i; p.flow = p.v * Math.cos(p.h - me.pts[at.i].h);
    });
    return table;
  }
  function round(car, time, out) {
    const { table } = car, n = table.length, u = mod(car.start + time / TICK, n), i = Math.floor(u), f = car.lane != null && i === n - 1 ? 0 : u - i, a = table[i], b = table[(i + 1) % n], mix = k => a[k] + (b[k] - a[k]) * f, near = f < 0.5 ? a : b;
    out.x = mix('x'); out.z = mix('z'); out.y = mix('y'); out.h = a.h + wrapAngle(b.h - a.h) * f; out.s = near.s; out.d = near.d; out.i = near.i; out.air = mix('air'); out.climb = mix('climb'); out.turn = mix('turn');
    out.sign = near.sign; out.speed = Math.abs(mix('v')); out.flow = near.flow; const v = mix('v'); out.vx = Math.sin(out.h) * v; out.vz = Math.cos(out.h) * v;
    return out;
  }

  /* ---------- the planes' round ---------- */
  const RUNWAY = { y: -238, west: -230, east: 400 }, GATES = [230, 150, 70, -10], FLEET = 8, ROUND = 240, CRUISE = 60, ARRIVE = -315, LEAVE = -347, STAND = -381;
  function flight(gate, hold) {
    const R = RUNWAY.y, taxi = 7, [ahead, behind] = AXLES.plane, base = ahead + behind, table = [], flat = () => GROUND, nose = STAND - ahead; let front, rear;
    const leg = (path, how, y = flat) => { const line = draw(path), poses = line.map(p => { rear = haul(p, rear || [p[0] - base, p[1]], base); front = p; return middle(p, rear, ahead); }); rows(table, poses, clock(line, { accel: 4.2, ...how }), y); };
    leg([[290, R], [-420, R, 130], [-420, 352, 130], [640, 352, 130], [640, R, 130], [300, R]], { to: 40, top: (u, n) => (u > n - 130 ? 44 : 50) }, (u, n) => GROUND + CRUISE * smooth((u - 215) / 330) * (1 - smooth((u - n + 470) / 468)));
    const down = draw([[300, R], [-125, R], [-160, R, 22], [-160, ARRIVE, 22], [gate, ARRIVE, 20], [gate, nose]]);
    leg([[300, R], [-125, R], [-160, R, 22], [-160, ARRIVE, 22], [gate, ARRIVE, 20], [gate, nose]], { from: 40, top: u => (u < 395 ? 44 : taxi), stops: [[(down.length - 1) * STEP, 12 + hold]] });
    const push = draw([[gate, nose + base], [gate, LEAVE, 18], [gate - 34, LEAVE]]);                                     // the main wheels lead, the nose comes after
    rows(table, push.map(p => { rear = p; front = haul(p, front, base); return middle(front, rear, ahead); }), clock(push, { top: 4, accel: 1.5, stops: [[(push.length - 1) * STEP, 2]] }), flat, true);
    leg([[-front[0], front[1]], [-front[0] + 20, LEAVE, 8], [350, LEAVE, 22], [350, R, 18], [290, R]], { top: taxi, accel: 1.8 }); for (let t = 0; t < 1.5; t += TICK) table.push({ ...table[table.length - 1], v: 0 });
    return table;
  }
  /* Rounds from different gates take the same time: whoever has less far to taxi waits longer at the gate */
  function fleet() {
    const n = Math.round(ROUND / TICK);
    return GATES.map(g => { const short = flight(g, 0).length; return signals(locate(flight(g, (n - short) * TICK).slice(0, n)), 4); });
  }
  /* Airport vehicles on closed rounds. The planes' pattern repeats every 120 seconds, and each of these rounds takes `every` seconds, a whole part of that, so
     who meets whom is the same for ever: `stops` [metres along, seconds] give way to planes and to each other, and `start` is chosen so that
     nothing ever touches; the rest of the time is spent where the round begins. Checked by training/tests/airport.js; run it again after any change here or to the planes */
  const SERVICE = [
    { kind: 'fuel', path: [[150, -299], [-25, -299, 13], [-25, -331, 13], [178, -331, 13], [178, -299, 13]], speed: 5, every: 120, count: 2, stops: [], start: 18.12 },
    { kind: 'follow', path: [[-90, -299], [-134, -299, 7.9], [-134, -315, 7.9], [-44, -315, 7.9], [-44, -299, 7.9]], speed: 8.5, every: 60, count: 2, stops: [[80, 13]], start: 50.69 },
    { kind: 'tug', path: [[250, -372], [250, -308, 11.5], [274, -308, 11.5], [274, -384, 11.5], [250, -384, 11.5]], speed: 6.4, train: 3, every: 60, count: 2, stops: [[100, 13]], start: 2.4 },
    { kind: 'tug', path: [[90, -372], [90, -318, 12], [114, -318, 12], [114, -384, 12], [90, -384, 12]], speed: 6.4, train: 3, every: 60, count: 2, stops: [[70, 15]], start: 52.23 },
  ];
  function crew({ path, kind, train, speed, stops, every }) {
    const { line, units } = convoy(path, kind, train), drive = stops => clock(line, { top: speed, accel: 2.4, stops }), n = Math.round(every / TICK), quick = drive(stops), time = drive([[0, every - quick.go[line.length - 1]], ...stops]);
    const tables = units.map(poses => { const table = []; rows(table, poses, time, () => GROUND); return signals(locate(table.slice(0, n)), 2.6); });
    for (const table of tables) table.forEach((p, i) => { p.sign = tables[0][i].sign || p.sign; });      // the whole train signals with its tug
    return tables;
  }

  const { build, streets, keyed } = Track, FIELD = [1600, 2235], along = f => keyed(f);
  const RAMPS = [1795, 2050].map(s => ({ s, d: 0, long: 14, wide: 5, high: 2.8, pit: [-3, -20] }));      // no pit behind these
  Track.add({ id: 'columbia', name: 'Columbia Cloudburst', cup: 'star', order: 15, plan() {
    let tables = null, traffic = null;
    const highways = () => (traffic ||= Object.fromEntries(Object.entries(ROADS).map(([name, road]) => [name, { 1: highway(road, 1), [-1]: highway(road, -1) }])));
    function movers(rand) {
      const list = [], add = o => { const [long, wide] = KINDS[o.kind]; list.push({ id: list.length, long, wide, toss: 0, wreck: false, hop: 0, ...o }); };
      tables ||= { planes: fleet(), service: SERVICE.map(crew) };
      for (const name in ROADS) {
        const road = ROADS[name], many = road.lanes.length; let k = 0;
        for (const way of [1, -1]) { const { count } = road.ways[way], { tables: lanes } = highways()[name][way], first = rand(); for (let i = 0; i < count; i++) { const lane = (i * (many > 2 ? many - 1 : 1) + (i / many | 0)) % many, table = lanes[lane]; add({ kind: MIX[name][k++ % MIX[name].length], put: round, table, way, lane, start: (i + first + 0.16 * (rand() - 0.5)) * table.length / count }); } }
      }
      for (let i = 0; i < FLEET; i++) { const table = tables.planes[i % GATES.length]; add({ kind: 'plane', big: true, way: 1, put: round, table, start: (i + 0.55) * table.length / FLEET, livery: i, quiet: Infinity }); }
      SERVICE.forEach((q, k) => { for (let i = 0; i < q.count; i++) tables.service[k].forEach((table, c) => add({ kind: c ? 'cart' : q.kind, way: 1, put: round, table, start: (q.start + i * q.every / q.count) / TICK })); });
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
    /* The ramps for the scenery: { name, way, out, points: [x, z, height], } from the edge of the road outwards */
    let ramps = null; me.ramps = () => (ramps ||= Object.entries(highways()).flatMap(([name, ways]) => [1, -1].flatMap(way => { const { line, start, end } = ways[way].paths.at(-1), thin = l => l.filter((_, i) => i % 12 === 0 || i === l.length - 1); return [{ name, way, out: false, points: thin(line.slice(0, start + 80).reverse()) }, { name, way, out: true, points: thin(line.slice(end - 80)) }]; })));
    me.airport = { RUNWAY, GATES, STAND, ARRIVE, LEAVE, GROUND, CROSS: [90, 114, 250, 274] };
    return me;
  } });
  globalThis.Columbia = { KINDS, ROADS, FORT, TERMINAL, PIER, CRUISE, round, ROADS, SERVICE };
}
