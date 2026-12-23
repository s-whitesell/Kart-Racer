/* When a computer-driven racer uses its item. It judges only what can be seen from the kart (who is near, how fast,
   how the road runs) and treats every other racer alike. Presses the same button as the player: input.item,
   with input.back for a backward throw. */
{
  const { pts, N, L, HALF, project, point, at, wrapAngle } = Track;
  const LOOK = 9, CAST = 1 / 30, REACH = 1.9;                      // ticks between looks; rocket forecast step and length (s)
  const gapTo = (r, o) => { const g = o.s - r.s; return g > L / 2 ? g - L : g < -L / 2 ? g + L : g; };
  const near = { ahead: 0, behind: 0 };

  /* Forecast a rocket: bounce it along the road against everybody holding speed and lane.
     Returns how good the shot looks, 0..1; 0 if it would come back at the thrower first. */
  function cast(race, r, back) {
    const K = Race.K, way = back ? -1 : 1;
    let h = back ? r.h + Math.PI : r.h, x = r.x + Math.sin(r.h) * K.ROCKET_START * way, z = r.z + Math.cos(r.h) * K.ROCKET_START * way;
    let idx = r.idx, vx = Math.sin(h) * K.ROCKET * CAST, vz = Math.cos(h) * K.ROCKET * CAST;
    for (let t = 0; t < REACH; t += CAST) {
      const p = project(x, z, idx); idx = p.i;
      const side = p.d > K.ROCKET_D ? 1 : p.d < -K.ROCKET_D ? -1 : 0;
      if (side) {
        const c = at(p.s).h, along = wrapAngle(h - c), w = point(p.s, side * K.ROCKET_D);
        x = w.x; z = w.z;
        if (Math.sin(along) * side > 0) { h = c - along; vx = Math.sin(h) * K.ROCKET * CAST; vz = Math.cos(h) * K.ROCKET * CAST; }
      }
      const squeeze = 1 - pts[idx].k * p.d;                        // metres on this lane per metre of centre line
      for (const o of race.racers) {
        if (o === r && t < K.OWN_GRACE) continue;
        let g = o.s + o.v * t / (1 - pts[o.idx].k * o.d) - p.s; if (g > L / 2) g -= L; else if (g < -L / 2) g += L;
        if (Math.abs(g * squeeze) > 2) continue;
        const miss = Math.abs(o.d - p.d);
        if (miss > 2.2) continue;
        if (o === r || o.spin > 0 || o.safe > t) return 0;         // wasted on somebody who cannot be hit
        return (1 - 0.3 * t) * (miss < 1.2 ? 1 : 1 - (miss - 1.2) * 0.7);
      }
      x += vx; z += vz;
    }
    return 0;
  }

  /* +1 throw forwards, -1 throw backwards, 0 wait. "keen" grows from 0 to 1 the longer the item has been held. */
  function rocketPlan(race, r, keen) {
    const need = 0.72 - 0.3 * keen;
    const front = near.ahead < 75 ? cast(race, r, false) : 0, rear = near.behind < 40 ? cast(race, r, true) : 0;
    if (front >= need && front >= rear) return 1;
    return rear >= need + 0.08 ? -1 : 0;
  }
  function bananaPlan(race, r) {
    const K = Race.K, k = pts[r.idx].k, err = wrapAngle(r.h - pts[r.idx].h);
    const far = r.v * K.LOB + K.LOB_AHEAD, land = r.d + Math.sin(err) * far - k * far * far / 2;
    // On the narrow inside of a bend there is little room to go round it
    let plan = Math.abs(k) > 0.012 && r.d * Math.sign(k) > 4 && near.behind < 60 ? -1 : 0;
    for (const o of race.racers) {
      if (o === r || o.spin > 0 || o.safe > 0.5) continue;
      const g = gapTo(r, o);
      if (g < -3 && g > -22 && o.v > 15 && Math.abs(o.d - r.d) < 2) plan = -1;
      // Lob: it should come down just in front of them
      const lead = far - g - o.v * K.LOB;
      if (g > 6 && lead > 0 && lead < 14 && Math.abs(land) < HALF - 2 && Math.abs(land - o.d) < 2) return 1;
    }
    return plan;
  }

  function useItem(race, r) {
    const { ai, input } = r;
    input.item = input.back = false;
    if (!r.held) { ai.got = null; return; }
    if (ai.got == null) {
      ai.got = race.time; ai.spotted = null; ai.look = r.id % LOOK;
      ai.react ??= 0.3 + 0.9 * race.rand();                        // how quick this racer is on the button
      ai.patience = 6 + 3 * race.rand();
    }
    if (r.spin > 0 || ai.look++ % LOOK) return;
    near.ahead = near.behind = Infinity;
    for (const o of race.racers) if (o !== r) { const g = gapTo(r, o); if (g > 0) near.ahead = Math.min(near.ahead, g); else near.behind = Math.min(near.behind, -g); }
    const held = race.time - ai.got, late = held > ai.patience;
    let plan = r.held === 'rocket' ? rocketPlan(race, r, held / ai.patience) : bananaPlan(race, r);
    if (!plan && late) plan = r.held === 'banana' ? -1 : near.ahead < near.behind * 2 ? 1 : -1;   // stop hoarding
    if (!plan) { ai.spotted = null; return; }
    ai.spotted ??= race.time;
    if (!late && race.time - ai.spotted < ai.react) return;        // it has to stay a good idea for as long as it takes to react
    input.item = true; input.back = plan < 0;
  }

  globalThis.Tactics = { useItem, cast };
}
