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
      list.push({ id: list.length, kind, long, wide, way: e, lane: e * plan.lane, start: (i + 0.3 * rand()) * cycle / many(e), toss: 0, wreck: false });
    }
    herds.forEach(([s, count]) => {
      const [long, wide] = Traffic.KINDS.cow, far = at(s).half + BACK, trip = 2 * far / WALK, rest = 9 + 7 * rand(), first = rand() * 2 * (trip + rest);
      for (let i = 0; i < count; i++) list.push({ id: list.length, kind: 'cow', cow: true, long, wide, herd: { s: s + (i % 2 ? 2.6 : -1.4), far, trip, rest, first: first - i * (1.5 + rand()) }, toss: 0, hop: 0 });
    });
    if (Track.hazards) list.push(...Track.hazards(rand));          // a course's own: anything with a path(car, time, out)
    return list;
  }

  function put(car, time, out = car) {
    if (car.path) return car.path(car, time, out);
    if (car.put) return car.put(car, time, out);
    if (car.cow) {
      const { s, far, trip, rest, first } = car.herd, half = trip + rest, u = mod(first + time, 2 * half), leg = u < half ? 1 : -1, t = u % half, going = t < trip, c = at(s);
      const d = leg * (far - 2 * far * Math.min(1, t / trip)), turned = going ? 0 : smooth(Math.min(1, (t - trip) / 2.5));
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

  /* For simple drivers. Leaves word in r.ai: wary, if the lane had to be changed, and soon, the seconds until the first meeting. Several things may be coming at different moments, from both ends, so each lane is judged by following
     the kart's drift into it and looking how much room there is at the moment of meeting each of them. The lane wanted wins if it is safe.
     Steering for a point `lead` metres ahead cuts bends by `cut`, which is allowed for. */
  const then = {}, near = [];
  function dodge(race, r, lane, seconds, lead) {
    near.length = 0; r.ai.wary = false; r.ai.soon = Infinity; r.ai.out ??= lane;
    if (Ways.inAlley(r)) return lane;                              // nothing on wheels gets in there
    const ahead = at(r.s + lead * 0.6), w = Track.sides({ i: ahead.i, s: mod(r.s + lead * 0.6, L), d: r.d, half: ahead.half }), low = w.lo + 1.9, edge = w.hi - 1.9, from = r.d + Math.sin(r.vh - at(r.s).h) * r.v * 0.12, cut = clamp(ahead.k * lead * (lead / 2 - r.v * 0.27), -3, 3);
    for (const car of race.traffic) {
      let g = car.s - r.s; if (g > L / 2) g -= L; else if (g < -L / 2) g += L;
      const closing = r.v - car.flow, long = car.cow ? car.wide : car.long, wide = car.cow ? car.long : car.wide;
      if (car.toss > 0 || car.hop > 0 || g < -long / 2 - 2 || g > Math.max(0, closing) * (seconds + 0.3) + 10 + long / 2) continue;
      const t0 = Math.max(0, g - long / 2 - 1.5) / Math.max(8, closing), t1 = Math.max(0, g + long / 2 + 1.5) / Math.max(8, closing);
      if (g > 0 && !(car.put && Math.abs(put(car, race.time + t0, then).d) > edge + 4)) r.ai.soon = Math.min(r.ai.soon, t0);
      for (const t of [t0, t1]) {
        put(car, race.time + t, then);
        const reach = car.cow ? wide / 2 : wide / 2 + Math.abs(Math.sin(then.h - pts[then.i].h)) * (long - wide) / 2;      // a lorry turning in sticks out
        if (then.d < edge + reach + 3 && then.d > low - reach - 3) near.push(t, then.d, reach + 1.35);
      }
    }
    if (!near.length) return lane;
    const danger = c => {
      let sum = 0;
      for (let k = 0; k < near.length; k += 3) {
        const t = near[k], room = Math.abs(c + (from - c) * Math.exp(-t / 0.45) - near[k + 1]) - near[k + 2];
        if (room < 1.2) sum += (1.2 - room) * 14 / (0.35 + t);
      }
      return sum;
    };
    const wish = r.ai.out = lane + cut;
    if (wish <= edge + 0.6 && wish >= low - 0.6 && danger(wish) === 0) return lane;
    r.ai.wary = true;
    let best = Infinity, out = wish;
    for (let c = low; c <= edge; c += 0.6) { const cost = danger(c) + Math.abs(c - wish) * 0.5 + Math.abs(c - from) * 0.8; if (cost < best) { best = cost; out = c; } }
    r.ai.out = out;
    return out - cut + clamp((out - r.d) * 0.4, -1.4, 1.4);
  }

  /* Threading through two-way traffic: straight for the lane dodge() chose, no sliding about, and into tight bends no faster than the tyres can follow */
  function careful(r) {
    const { input, stats } = r, c = at(r.s + r.v * 0.08), v = Math.max(8, r.v), aside = clamp((r.ai.out - r.d) * 2.4, -14, 14);
    const yaw = r.v * c.k / (1 - c.k * r.d) + 6 * (wrapAngle(at(r.s).h - r.vh) + Math.asin(clamp(aside / v, -0.8, 0.8)));
    input.steer = clamp(yaw / (1.36 * stats.handling * (1 - 0.22 * clamp(r.v / 60, 0, 1)) * Math.min(1, v / 12)), -1, 1);
    const k = Math.max(Math.abs(c.k), Math.abs(at(r.s + 8 + r.v * 0.5).k), 0.004);
    input.drift = false; input.brake = r.v > 1.02 * stats.handling / k;
  }

  globalThis.Highway = { create, careful, put, dodge, gate, get slips() { return slips; }, line: id => known[id], HOP };
}
