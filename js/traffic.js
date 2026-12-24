/* Slow cars, campers, buses and lorries that share the highway with the race (no rendering). Only courses with a `traffic` plan have any.
   They keep to their lanes at a steady speed: out of a side tunnel at one end of the highway, into another at the far end, round again.
   Where each one is follows from the race clock alone. race.traffic = [{ id, kind, long, wide, speed, lane, s, d, x, y, z, h, vx, vz, toss, wreck }];
   toss counts down while a vehicle is off the road: sent flying by a star rider, or blown up (wreck) */
{
  const { mod } = Track;
  let plan, L, at;
  Track.follow(t => { L = t.L; at = t.at; plan = t.traffic; });

  const KINDS = { wagon: [6.6, 3.1], camper: [7, 3.4], bus: [13, 3.9], truck: [13.5, 4], ices: [7.8, 3.5], hay: [7.6, 3.3], taxi: [6, 2.8], van: [7.2, 3.1], tractor: [5, 3], trailer: [5, 3], combine: [8.6, 6.4], cow: [3.2, 1.7] };     // length, width
  const ORDER = ['camper', 'truck', 'wagon', 'bus', 'ices', 'wagon', 'truck', 'camper', 'wagon', 'bus'], PACE = [10.6, 9.4, 10, 9, 10.3, 9.7];
  const smooth = t => t * t * (3 - 2 * t), slope = t => 6 * t * (1 - t);

  /* Two-way traffic and cattle are the business of highway.js */
  const other = () => (plan && plan.ends) || Track.cows || Track.hazards || Track.movers;      // movers: a course's own hazards, each with its own put()
  function create(rand) {
    if (Track.movers) { const list = Track.movers(rand); move(list, 0); return list; }
    if (other()) { const list = Highway.create(rand); move(list, 0); return list; }
    if (!plan) return [];
    const { from, to, lanes, count } = plan, span = to - from;
    const list = Array.from({ length: count }, (_, i) => {
      const n = (i * 5 + Math.floor(i / 6)) % lanes.length, kind = ORDER[i % ORDER.length], [long, wide] = KINDS[kind];
      return { id: i, kind, long, wide, speed: PACE[n], toss: 0, wreck: false, lane: lanes[n], start: (i + 0.35 * rand()) * span / count };
    });
    move(list, 0);
    return list;
  }

  function put(car, time, out = car) {
    if (car.put) return car.put(car, time, out);
    if (car.way || car.cow) return Highway.put(car, time, out);
    const { from, to, merge } = plan, u = mod(car.start + car.speed * time, to - from), left = to - from - u, s = from + u, c = at(s);
    const wall = Math.sign(car.lane) * (c.half + 7), t = Math.min(1, Math.min(u, left) / merge), way = u < left ? 1 : -1;     // 0 inside the side tunnel, 1 in lane
    const d = wall + (car.lane - wall) * smooth(t), h = c.h + (t < 1 ? Math.atan(way * (car.lane - wall) * slope(t) / merge) : 0);
    out.s = s; out.d = d; out.y = c.y; out.i = c.i;
    out.x = c.x + Math.cos(c.h) * d; out.z = c.z - Math.sin(c.h) * d; out.h = h;
    out.vx = Math.sin(h) * car.speed; out.vz = Math.cos(h) * car.speed;
    return out;
  }
  const gone = 1.3;                                               // seconds until the last bits of a wreck have vanished
  function move(list, time, racers = []) {
    for (const car of list) {
      put(car, time);
      if (car.hop > 0) car.hop = Math.max(0, car.hop - 1 / 60);
      if (car.toss <= 0) continue;
      const left = car.toss - 1 / 60;
      // a replacement drives in only when nobody is around to have it appear in front of them
      if (left <= 0 && car.wreck && racers.some(r => { const g = mod(car.s - r.s, L); return g < (car.flow < 0 ? 260 : 130) || g > L - 25; })) continue;
      car.toss = Math.max(0, left); if (!car.toss) car.wreck = false;
    }
  }
  /* Round things that roll (car.round: their radius; car.y: their underside) are met where they are, high or low. o is a circle, or with body = [r, half] a kart:
     a line along its nose, as far as `half` either way, with r around it. How far apart they are, negative when they overlap, and which way is out */
  const TALL = 1.5, OUT = { gap: 0, nx: 0, nz: 0 };                // how high a kart reaches
  function apart(car, o, radius, body) {
    const up = car.y - (o.y ?? car.y); if (up > TALL || up < -2 * car.round) return null;
    let dx = o.x - car.x, dz = o.z - car.z; if (Math.abs(dx) > 12 || Math.abs(dz) > 12) return null;
    if (body) { const sin = Math.sin(o.h), cos = Math.cos(o.h), t = Math.max(-body[1], Math.min(body[1], -dx * sin - dz * cos)); dx += sin * t; dz += cos * t; radius = body[0]; }
    const far = Math.hypot(dx, dz) || 1e-6; OUT.gap = far - radius - car.round; OUT.nx = dx / far; OUT.nz = dz / far; return OUT;
  }
  /* Vehicles with any part inside a circle */
  function within(race, o, radius) {
    return race.traffic.filter(car => {
      if (car.toss > 0 || car.hop > 0 || Math.abs((o.y ?? car.y) - car.y) > 5) return false;
      const dx = o.x - car.x, dz = o.z - car.z, cos = Math.cos(car.h), sin = Math.sin(car.h);
      if (car.round) return Math.hypot(dx, dz) - car.round < radius;
      return Math.hypot(Math.max(0, Math.abs(dx * sin + dz * cos) - car.long / 2), Math.max(0, Math.abs(dx * cos - dz * sin) - car.wide / 2)) < radius;
    });
  }

  /* The vehicle that something round at o.x, o.z overlaps, or null: which way is out (nx, nz), how deep it is in,
     and on which side (+1 left, -1 right) there is room to get past */
  function touching(race, o, radius, body) {
    for (const car of race.traffic) {
      if (car.round) {
        const p = car.toss > 0 || car.hop > 0 ? null : apart(car, o, radius, body); if (!p || p.gap >= 0) continue;
        return { car, nx: p.nx, nz: p.nz, deep: -p.gap, side: 1 };
      }
      const dx = o.x - car.x, dz = o.z - car.z;
      const far = car.big ? car.long : 10; if (Math.abs(dx) > far || Math.abs(dz) > far || Math.abs((o.y ?? car.y) - car.y) > 5 || car.toss > 0 || car.hop > 0) continue;
      const cos = Math.cos(car.h), sin = Math.sin(car.h), a = dx * sin + dz * cos, b = dx * cos - dz * sin;       // ahead of, and left of, its middle
      const hl = car.long / 2, hw = car.wide / 2, ca = Math.max(-hl, Math.min(hl, a)), cb = Math.max(-hw, Math.min(hw, b));
      let na = a - ca, nb = b - cb, dist = Math.hypot(na, nb), deep = radius - dist;
      if (deep <= 0) continue;
      if (dist < 1e-6) {                                           // right inside: out by the nearest face
        const ea = hl - Math.abs(a), eb = hw - Math.abs(b);
        if (ea < eb) { na = Math.sign(a) || -1; nb = 0; deep = radius + ea; } else { na = 0; nb = Math.sign(b) || 1; deep = radius + eb; }
        dist = 1;
      }
      na /= dist; nb /= dist;
      let side = b < 0 ? -1 : 1;
      const room = at(car.s).half - 1.3 - 2 * radius - hw; if (side * car.d * (Math.cos(car.h - at(car.s).h) < 0 ? -1 : 1) > room) side = -side;      // its left is the road's right if it is oncoming
      return { car, nx: na * sin + nb * cos, nz: na * cos - nb * sin, deep, side };
    }
    return null;
  }

  /* Drivers lean on the horn when the player is right in front of their bonnet, or has run into them. How close is too close grows
     with how fast the two are closing, so it works for oncoming traffic too. Each one calms down for longer after every go, and they
     take turns. Whoever plays the sound empties race.honks: [{ car, hit }]. It never touches the race itself */
  const HONK = { gap: 4, time: 1.1, meet: 0.45, side: 1.6, calm: 5, more: 3, turns: 1.3 };
  function honk(race, car, hit) {
    if (race.honks.length > 3 || race.time < (car.quiet || 0) || !hit && race.time < (race.hush || 0)) return;
    car.honked = Math.min(4, (car.honked || 0) + 1); car.quiet = race.time + HONK.calm + HONK.more * (car.honked - 1);
    race.hush = race.time + HONK.turns; race.honks.push({ car, hit });
  }
  function horns(race) {
    const p = race.player; if (!p || race.time < (race.hush || 0)) return;
    for (const car of race.traffic) {
      const dx = p.x - car.x, dz = p.z - car.z;
      if (car.toss > 0 || car.cow || Math.abs(dx) > 60 || Math.abs(dz) > 60) continue;
      const cos = Math.cos(car.h), sin = Math.sin(car.h), front = dx * sin + dz * cos - car.long / 2, side = Math.abs(dx * cos - dz * sin) - car.wide / 2;
      const meet = car.speed - p.v * Math.cos(p.vh - car.h);
      if (front > 0 && side < HONK.side && front < HONK.gap + Math.max(car.speed * HONK.time, meet * HONK.meet)) { honk(race, car, false); return; }
    }
  }

  globalThis.Traffic = { create, honk, horns, move, put, touching, within, gone, KINDS };
}
