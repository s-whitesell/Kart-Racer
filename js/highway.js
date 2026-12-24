/* Two-way traffic and crossing cattle for courses that have them (no rendering); traffic.js hands over to this file there.
   Vehicles come out of a side road at one end, keep to their lane, and leave by a side road at the other end. The rails run on across the
   mouths of the side roads, so karts cannot follow. Where everything is depends on the race clock alone, looked up in a timetable for each way.
   In race.traffic these entries also have flow: speed along the lap, negative when oncoming, and cows have cow: true and hop, seconds left in the air. */
{
  const { mod, wrapAngle } = Track;
  let L, pts, at, point, plan, herds, lines, slips;
  const TICK = 1 / 20, HIDE = 16, ACCEL = 3.5, GAP = 2.5;            // timetable step; how far into the dark a side road goes; seconds out of sight before going round again
  const HOP = 1.1, WALK = 3, BACK = 6;                              // a startled cow's jump; walking speed; how far outside the rails cows wait
  const smooth = t => t * t * (3 - 2 * t), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  /* How far left of the middle the lane is. `around`: where the outbound one swings aside for a block in its way;
     `over`: where the oncoming one does */
  const laneAt = (s, e) => e * plan.lane + ((e < 0 ? plan.around : plan.over) || []).reduce((sum, [a, b, by]) => sum + by * smooth(clamp((s - a) / (b - a), 0, 1)), 0);
  /* A side road, from the lane outwards: a bend, then straight on into the dark. e is the side of the road it is on, way the direction it leaves in */
  function slip(end, e) {
    const { s, way, angle, radius, out, hide = HIDE } = { ...end, ...(e > 0 ? end.left : null) };
    const list = [], c = at(s), lane = laneAt(s, e), bend = radius * angle, long = bend + out + hide;
    for (let u = 0; u <= long; u += 1) {
      const a = Math.min(u, bend) / radius, r = Math.max(0, u - bend), ds = way * (Math.sin(a) * radius + Math.cos(a) * r), d = lane + e * ((1 - Math.cos(a)) * radius + Math.sin(a) * r);
      const cs = Math.cos(c.h), sn = Math.sin(c.h);
      list.push({ x: c.x + sn * ds + cs * d, z: c.z + cs * ds - sn * d, y: at(s + ds).y, s: s + ds, d, u });
    }
    const gate = list.findIndex(p => { const c = at(p.s), w = Track.sides({ i: c.i, s: p.s, d: lane, half: c.half }); return p.d > w.hi || p.d < w.lo; }), door = list[Math.floor(bend + out)], next = list[Math.floor(bend + out) + 1];
    return { list, gate: list[gate], door: { ...door, h: Math.atan2(next.x - door.x, next.z - door.z) }, e, way, s, town: s < plan.fast };
  }

  /* The whole way of one direction as a timetable: where one is, every TICK seconds */
  function line(e) {
    const [a, b] = plan.ends.map(q => slip(q, e)), road = [];
    for (let s = a.s + 1; s < b.s; s += 1) { const d = laneAt(s, e), p = point(s, d); road.push({ x: p.x, z: p.z, y: p.y, s, d, on: true }); }
    let way = [...[...a.list].reverse(), ...road, ...b.list];
    const top = way.map(p => (!p.on && Math.abs(p.d) > plan.lane + 0.5 ? (p.s < plan.fast ? plan.slow * 0.75 : plan.slow * 1.1) : p.s < plan.fast ? plan.slow : plan.speed));
    if (e > 0) { way.reverse(); top.reverse(); }
    const step = way.map((p, i) => (i ? Math.hypot(p.x - way[i - 1].x, p.z - way[i - 1].z) : 0));
    for (let i = 1; i < way.length; i++) top[i] = Math.min(top[i], Math.sqrt(top[i - 1] ** 2 + 2 * ACCEL * step[i]));
    for (let i = way.length - 1; i > 0; i--) top[i - 1] = Math.min(top[i - 1], Math.sqrt(top[i] ** 2 + 2 * ACCEL * step[i]));
    const when = [0]; for (let i = 1; i < way.length; i++) when.push(when[i - 1] + step[i] * 2 / (top[i] + top[i - 1]));
    const total = when[when.length - 1], table = [];
    for (let t = 0, i = 0; t < total; t += TICK) {
      while (i < when.length - 2 && when[i + 1] < t) i++;
      const f = clamp((t - when[i]) / (when[i + 1] - when[i]), 0, 1), p = way[i], q = way[i + 1], mix = k => p[k] + (q[k] - p[k]) * f;
      table.push({ x: mix('x'), z: mix('z'), y: mix('y'), s: mix('s'), d: mix('d'), v: top[i] + (top[i + 1] - top[i]) * f });
    }
    table.forEach((p, i) => { const q = table[Math.min(i + 3, table.length - 1)], o = table[Math.max(i - 3, 0)]; p.h = Math.atan2(q.x - o.x, q.z - o.z); p.i = at(p.s).i; });
    // when somebody passes the gates at either end
    const cross = g => TICK * table.reduce((best, p, i) => (Math.hypot(p.x - g.x, p.z - g.z) < Math.hypot(table[best].x - g.x, table[best].z - g.z) ? i : best), 0);
    a.time = cross(a.gate); b.time = cross(b.gate);
    return { table, total, slips: [a, b] };
  }

  const known = {};
  Track.follow(t => {
    ({ L, pts, at, point } = t); herds = t.cows || []; plan = t.traffic?.ends ? t.traffic : null;
    lines = plan && (known[t.id] ||= { '-1': line(-1), 1: line(1) }); slips = lines ? [...lines[-1].slips, ...lines[1].slips] : [];
  });

  const ORDER = ['wagon', 'hay', 'camper', 'truck', 'wagon', 'ices', 'hay', 'bus', 'camper', 'wagon', 'truck'];
  const many = e => Math.round(plan.count * lines[e].total / Math.max(lines[-1].total, lines[1].total));       // equally far apart either way
  function create(rand) {
    const list = [];
    if (plan) for (const e of [-1, 1]) for (let i = 0; i < many(e); i++) {
      const kind = ORDER[(i * 3 + (e > 0 ? 5 : 0)) % ORDER.length], [long, wide] = Traffic.KINDS[kind], cycle = lines[e].total + GAP;
      list.push({ id: list.length, kind, long, wide, way: e, lane: e * plan.lane, start: (i + (plan.early || 0) + 0.3 * rand()) * cycle / many(e), toss: 0, wreck: false });
    }
    herds.forEach(([s, count, lo = -at(s).half - BACK, hi = at(s).half + BACK]) => {          // from side to side of the road, or between two places on it
      const [long, wide] = Traffic.KINDS.cow, far = (hi - lo) / 2, mid = (hi + lo) / 2, trip = 2 * far / WALK, rest = 9 + 7 * rand(), first = rand() * 2 * (trip + rest);
      for (let i = 0; i < count; i++) list.push({ id: list.length, kind: 'cow', cow: true, long, wide, herd: { s: s + (i % 2 ? 2.6 : -1.4), mid, far, trip, rest, first: first - i * (1.5 + rand()) }, toss: 0, hop: 0 });
    });
    if (Track.hazards) list.push(...Track.hazards(rand));          // a course's own: anything with a path(car, time, out)
    return list;
  }

  function put(car, time, out = car) {
    if (car.path) return car.path(car, time, out);
    if (car.put) return car.put(car, time, out);
    if (car.cow) {
      const { s, mid, far, trip, rest, first } = car.herd, half = trip + rest, u = mod(first + time, 2 * half), leg = u < half ? 1 : -1, t = u % half, going = t < trip, c = at(s);
      const d = mid + leg * (far - 2 * far * Math.min(1, t / trip)), turned = going ? 0 : smooth(Math.min(1, (t - trip) / 2.5));
      out.s = s; out.d = d; out.i = c.i; out.x = c.x + Math.cos(c.h) * d; out.z = c.z - Math.sin(c.h) * d; out.y = c.y + Track.rise(s, d);
      out.h = c.h - leg * Math.PI / 2 + turned * Math.PI; out.speed = going ? WALK : 0; out.flow = 0;
      out.vx = Math.sin(out.h) * out.speed; out.vz = Math.cos(out.h) * out.speed;
      return out;
    }
    const { table, total } = lines[car.way], u = Math.min(mod(car.start + time, total + GAP) / TICK, table.length - 1.001), i = Math.floor(u), f = u - i, a = table[i], b = table[i + 1];
    out.x = a.x + (b.x - a.x) * f; out.z = a.z + (b.z - a.z) * f; out.y = a.y + (b.y - a.y) * f; out.s = mod(a.s + (b.s - a.s) * f, L); out.d = a.d + (b.d - a.d) * f; out.i = a.i;
    out.h = a.h + wrapAngle(b.h - a.h) * f; out.speed = a.v + (b.v - a.v) * f; out.flow = -car.way * out.speed;
    out.vx = Math.sin(out.h) * out.speed; out.vz = Math.cos(out.h) * out.speed;
    return out;
  }

  /* How far open the gate of a side road is, 0..1: up in good time for whoever is coming through */
  function gate(q, race, time) {
    let open = 0;
    for (const car of race.traffic) if (car.way === q.e) { const { total } = lines[q.e], u = mod(car.start + time, total + GAP) - q.time; open = Math.max(open, u < 0 ? smooth(clamp((u + 2.2) / 1, 0, 1)) : 1 - smooth(clamp((u - 0.8) / 1, 0, 1))); }
    return open;
  }

  globalThis.Highway = { create, put, gate, get slips() { return slips; }, line: id => known[id], HOP };
}
