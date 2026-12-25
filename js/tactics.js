/* When a computer-driven racer uses its item. It judges only what can be seen from the kart (who is near, how fast,
   how the road runs) and treats every other racer alike. Presses the same button as the player: input.item,
   with input.back for a backward throw. */
{
  const { HALF, wrapAngle } = Track;
  let pts, L, project, point, at, sides;
  Track.follow(t => { ({ pts, L, project, point, at, sides } = t); });
  const LOOK = 9, CAST = 1 / 30, REACH = 1.9;                      // ticks between looks; rocket forecast step and length (s)
  const gapTo = (r, o) => { const g = o.s - r.s; return g > L / 2 ? g - L : g < -L / 2 ? g + L : g; };
  const near = { ahead: 0, behind: 0 };
  const proof = (o, t) => o.star > t || o.shield > t;             // rainbow or behind a shield, t seconds from now: nothing thrown will hurt them

  /* Forecast a rocket: bounce it along the road against everybody holding speed and lane.
     Returns how good the shot looks, 0..1; 0 if it would come back at the thrower first. */
  function cast(race, r, back) {
    const K = Race.K, way = back ? -1 : 1;
    let h = back ? r.h + Math.PI : r.h, x = r.x + Math.sin(r.h) * K.ROCKET_START * way, z = r.z + Math.cos(r.h) * K.ROCKET_START * way;
    let idx = r.idx, vx = Math.sin(h) * K.ROCKET * CAST, vz = Math.cos(h) * K.ROCKET * CAST;
    for (let t = 0; t < REACH; t += CAST) {
      const p = project(x, z, idx); idx = p.i;
      const wall = sides(p), hi = wall.hi - HALF + K.ROCKET_D, lo = wall.lo + HALF - K.ROCKET_D, side = p.d > hi ? 1 : p.d < lo ? -1 : 0;
      if (side) {
        const c = at(p.s).h + (side > 0 ? wall.ht : wall.lt), along = wrapAngle(h - c), w = point(p.s, side > 0 ? hi : lo);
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
        if (o === r || o.spin > 0 || o.safe > t || proof(o, t)) return 0;      // wasted on somebody who cannot be hit, or sent straight back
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
      if (o === r || o.spin > 0 || o.safe > 0.5 || o.star > 0.5) continue;
      const g = gapTo(r, o);
      if (g < -3 && g > -22 && o.v > 15 && Math.abs(o.d - r.d) < 2) plan = -1;
      // Lob: it should come down just in front of them
      const lead = far - g - o.v * K.LOB;
      if (g > 6 && lead > 0 && lead < 14 && Math.abs(land) < pts[r.idx].half - 2 && Math.abs(land - o.d) < 2) return 1;
    }
    return plan;
  }

  /* Lob a red rocket when somebody would be inside the blast as it lands */
  function lobPlan(race, r) {
    const K = Race.K, tail = near.behind < 60;
    for (const back of tail ? [false, true] : [false]) {
      const to = Race.aim(r, back), time = Race.airtime(Math.hypot(to.x - r.x, to.z - r.z), back), at = gapTo(r, to), room = K.BLAST - 2;
      if (Math.abs(at - r.v * time) < K.BLAST + 2) continue;       // too close to where we will be ourselves
      const caught = o => Math.hypot(gapTo(r, o) + o.v * time - at, o.d - to.d);
      if (race.racers.some(o => o !== r && o.shield > time && caught(o) < K.BLAST)) continue;      // it would come back
      for (const o of race.racers) if (o !== r && o.spin <= 0 && o.safe <= time && !proof(o, time) && caught(o) < room) return back ? -1 : 1;
    }
    return 0;
  }

  /* Follow a cannonball fired now through its hops, everybody holding speed and lane. True if it would catch somebody */
  function shot(race, r, back) {
    const K = Race.K, way = back ? -1 : 1, h = back ? r.h + Math.PI : r.h;
    let v = back ? K.BALL_BACK : Math.max(0, r.v) + K.BALL_AHEAD, x = r.x, z = r.z, idx = r.idx, t = 0;
    for (let n = 0; n < K.HOPS.length; n++, v *= K.BALL_KEEP) {
      const [fly, high] = K.HOPS[n], last = n === K.HOPS.length - 1;
      for (let u = CAST; u < fly + CAST; u += CAST) {
        t += CAST; x += Math.sin(h) * v * CAST; z += Math.cos(h) * v * CAST;
        const p = project(x, z, idx), f = Math.min(1, u / fly), down = last && f === 1; idx = p.i;
        const wall = sides(p); if (p.d > wall.hi - HALF + K.ROCKET_D || p.d < wall.lo + HALF - K.ROCKET_D) return false;              // off the rail: too hard to judge
        if (!down && (n ? 0 : K.BALL_AIR * (1 - f)) + 4 * high * f * (1 - f) > K.BALL_LOW) continue;       // still overhead
        for (const o of race.racers) {
          if (o === r) continue;
          const g = gapTo(r, o) + o.v * t - gapTo(r, p);
          if (Math.hypot(g, o.d - p.d) < (down ? K.BALL_BLAST + 0.55 : o.bike ? K.BALL_BIKE : K.BALL_R)) return !(o.spin > 0 || o.safe > t || proof(o, t));
        }
      }
    }
    return false;
  }
  /* Get the cannon out with somebody in range, then fire whenever a ball looks like hitting; the last ones go off in hope */
  function cannonPlan(race, r) {
    if (!r.cannon) return near.ahead < 65 || near.behind < 30 ? 1 : 0;
    if (near.ahead < 90 && shot(race, r, false)) return 1;
    if (near.behind < 60 && shot(race, r, true)) return -1;
    return r.cannon < r.shots * 0.7 ? (near.ahead < near.behind * 2 ? 1 : -1) : 0;
  }
  /* Something on its way here that would spin this racer out? */
  function threat(race, r) {
    const K = Race.K;
    for (const it of race.items) {
      if (it.owner === r.id || it.kind === 'banana') continue;
      if (it.kind === 'lob') { const left = it.fly - it.age; if (Math.hypot(gapTo(r, it) - r.v * left, it.d - r.d) < K.BLAST + 3) return true; continue; }
      const g = gapTo(r, it), closing = (Math.hypot(it.vx, it.vz) * Math.cos(it.h - at(it.s).h) - r.v) * -Math.sign(g);
      if (closing > 0 && Math.abs(g) < closing * 1.6 && Math.abs(it.d - r.d) < 6) return true;
    }
    return false;
  }
  /* Raise a shield, blue or golden, against something in the air, a star rider bearing down or bananas circling somebody close, or when somebody
     close behind is seen carrying a weapon */
  function shieldPlan(race, r) {
    if (threat(race, r)) return 1;
    for (const o of race.racers) if (o !== r && (o.star > 0.5 || o.peels)) {
      const g = gapTo(r, o), side = Math.abs(o.d - r.d);
      if (o.star > 0.5 ? g < 0 && g > -30 && o.v > r.v && side < 5 : Math.abs(g) < 8 && side < 7) return 1;
    }
    for (const o of race.racers) if (o !== r && (o.held === 'rocket' || o.held === 'lob' || o.held === 'cannon')) { const g = gapTo(r, o); if (g < -4 && g > -40) return 1; }
    return 0;
  }
  /* A star is speed: use it at once, but not on top of a boost or in the safe moment after a spin-out */
  function starPlan(race, r) { return r.boost > 0 || r.safe > 0.5 || r.v < 15 ? 0 : 1; }
  /* A rainbow one has three boosts and a golden one no end of them: press again as each fades, wherever the road ahead is straight enough to use it */
  function shinePlan(race, r) {
    if (!r.riding) return starPlan(race, r);
    if (r.pushes <= 0 || r.boost > 0.12 || r.drift) return 0;
    let bend = 0; for (let i = 0, n = Math.round(r.v * 0.8 / 2); i <= n; i += 3) bend = Math.max(bend, Math.abs(pts[(r.idx + i) % pts.length].k));
    return bend < (r.radiant || r.star < 2.5 ? 0.02 : 0.01) ? 1 : 0;
  }
  /* Three bananas: the first goes like a single one, and early if something is coming, because the other two then guard the kart. Those are thrown at a good chance, or as time runs out */
  function bunchPlan(race, r) { return bananaPlan(race, r) || (r.peels ? r.whirl < 1.6 ? -1 : 0 : threat(race, r) ? -1 : 0); }
  const PLANS = { rocket: rocketPlan, lob: lobPlan, banana: bananaPlan, cannon: cannonPlan, shield: shieldPlan, golden: shieldPlan, bananas: bunchPlan, star: shinePlan, goldstar: shinePlan };

  function useItem(race, r) {
    const { ai, input } = r;
    input.item = input.back = false;
    if (!r.held) { ai.got = null; return; }
    if (ai.got == null) {
      ai.got = race.time; ai.spotted = null; ai.look = r.id % LOOK;
      ai.react ??= 0.3 + 0.9 * race.rand();                        // how quick this racer is on the button at its best (skill.js)
      ai.patience = 6 + 3 * race.rand();
    }
    if (r.spin > 0 || ai.look++ % LOOK) return;
    near.ahead = near.behind = Infinity;
    for (const o of race.racers) if (o !== r) { const g = gapTo(r, o); if (g > 0) near.ahead = Math.min(near.ahead, g); else near.behind = Math.min(near.behind, -g); }
    const held = race.time - ai.got, late = held > ai.patience;
    const shine = r.riding, out = shine || r.peels > 0 || r.held === 'cannon' && r.cannon > 0;      // aiming already: no hoarding to stop, and quicker on the button
    let plan = PLANS[r.held](race, r, held / ai.patience);
    if (!plan && late && !out) plan = r.held === 'banana' || r.held === 'bananas' ? -1 : near.ahead < near.behind * 2 ? 1 : -1;   // stop hoarding
    if (!plan) { ai.spotted = null; return; }
    ai.spotted ??= race.time;
    if ((out || !late) && race.time - ai.spotted < ai.react * Skill.button(r) * (shine ? 0.1 : out || r.held === 'shield' || r.held === 'golden' ? 0.5 : 1)) return;        // it has to stay a good idea for as long as it takes to react
    input.item = true; input.back = plan < 0; ai.spotted = null;
  }

  globalThis.Tactics = { useItem, cast };
}
