/* What can be heard of everything that moves on a course besides the racers (no sound is made here, audio.js does that).
   heard(race, me) lists the nearest few: { key, sound, x, y, z, vx, vz, dist, loud, revs, tune }. loud: 0 out of earshot .. 1 right beside,
   times how loud its kind is. sound names a recording in js/engines/traffic-*.js. A kind that is not in KINDS makes no sound. */
{
  // sound, pitch, how loud, from how far (m), top speed (m/s) for its revs
  const KINDS = {
    hatch: ['car', 1.15, 0.8, 50, 26], wagon: ['car', 1, 0.8, 50, 26], follow: ['car', 1, 0.8, 50, 14], taxi: ['car', 0.92, 0.8, 50, 20],
    pickup: ['van', 0.9, 0.9, 55, 26], van: ['van', 1, 0.9, 55, 26], camper: ['van', 0.85, 0.9, 55, 26], ices: ['van', 1.15, 0.9, 55, 26],
    bus: ['truck', 1.25, 1.1, 65, 26], truck: ['truck', 1, 1.2, 70, 26], semi: ['truck', 0.95, 1.2, 75, 26], fuel: ['truck', 1.35, 1, 60, 12],
    hay: ['tractor', 1, 1.1, 65, 22], float: ['tractor', 1.15, 0.8, 50, 18], tug: ['tractor', 1.3, 0.9, 50, 12], tractor: ['tractor', 1.05, 1.2, 70, 16], combine: ['tractor', 0.72, 1.4, 85, 7],
    tram: ['tram', 1, 1.1, 60, 18],
  };
  const MOST = 3;                                              // how many are heard at once
  const PLANE = { far: 330, taxi: 110 }, TRAIN = 150, METRO = 110, BOAT = 170;
  const clamp = v => Math.max(0, Math.min(1, v));

  function heard(race, me) {
    const list = [], my = me.y || 0;
    const add = (key, sound, o, vol, reach, revs, tune = 1) => {
      const dx = o.x - me.x, dz = o.z - me.z; if (Math.abs(dx) > reach || Math.abs(dz) > reach) return;
      const dist = Math.hypot(dx, dz, (o.y ?? my) - my); if (dist >= reach) return;
      list.push({ key, sound, x: o.x, z: o.z, dx, dz, vx: o.vx || 0, vz: o.vz || 0, dist, loud: vol * (1 - dist / reach) ** 1.8, revs, tune });
    };
    for (const car of race.traffic) {
      if (car.toss > 0) continue;
      if (car.kind === 'plane') {                              // full power to take off, less to climb and cruise, a whistle on the ground
        const flying = car.air > 1, power = flying ? 0.55 + 0.45 * clamp((car.climb || 0) * 6 + 0.3) : car.speed > 12 ? 0.9 : 0.2 + 0.03 * car.speed;
        add(car.id, 'road-jet', car, 0.5 + 1.5 * power, flying || car.speed > 12 ? PLANE.far : PLANE.taxi, power, 1);
      } else if (car.cow && car.kind === 'cart') {             // a runaway mine cart
        if (car.speed > 0) add(car.id, 'road-minecart', car, 1, 60, 0.6);
      } else if (!car.cow && KINDS[car.kind]) {
        const [sound, tune, vol, reach, top] = KINDS[car.kind];
        add(car.id, 'road-' + sound, car, vol, reach, 0.18 + 0.6 * clamp(car.speed / top), tune * (1 + (car.id % 5 - 2) * 0.02));
      }
    }
    // Trains are heard from whichever part is nearest
    if (Track.id === 'canyon') {
      const rail = Track.canyon, trains = {};
      for (const w of rail.wagons(race.time)) {
        if (w.u < 7 || w.u > rail.line.length * 2 - 40) continue;
        const p = rail.onRail(w.u), d = (p.x - me.x) ** 2 + (p.z - me.z) ** 2; if (!trains[w.train] || d < trains[w.train].d) trains[w.train] = { ...p, d };
      }
      for (const k in trains) { const p = trains[k]; add('train' + k, 'road-train', { ...p, vx: Math.sin(p.h) * rail.TRAIN.speed, vz: Math.cos(p.h) * rail.TRAIN.speed }, 1.6, TRAIN, 0.7); }
    }
    if (Track.id === 'tokyo') {
      const metro = Track.hazard, c = Track.at(Track.zones.rail), { way, head, tail } = metro.train(race.time), mine = ((me.x - c.x) * Math.cos(c.h) - (me.z - c.z) * Math.sin(c.h)) * way, d = way * Math.max(tail, Math.min(head, mine));
      if (Math.abs(d) < metro.FAR) add('metro', 'road-tram', { x: c.x + Math.cos(c.h) * d, y: c.y, z: c.z - Math.sin(c.h) * d, vx: Math.cos(c.h) * way * 27, vz: -Math.sin(c.h) * way * 27 }, 1.5, METRO, 0.9, 0.85);
    }
    if (Track.id === 'redwood') { const p = Track.city.train?.(race.time); if (p) add('train', 'road-tram', p, 1.4, METRO, 0.8, 0.85); }
    for (const [i, b] of (race.afloat || []).entries()) add('boat' + i, 'road-boat', b, 0.9, BOAT, b.revs);      // kept up to date by the course's scenery
    list.sort((a, b) => b.loud - a.loud); list.length = Math.min(list.length, MOST);
    return list;
  }
  globalThis.TrafficSound = { heard, KINDS };
}
