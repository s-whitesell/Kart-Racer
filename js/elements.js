/* Forces of nature on courses that have them (no rendering): geysers that throw karts onto the high road, ice, waves over the beach, and lava
   bombs. Everything follows from the race clock, so what is seen and what is felt always agree. Adds to a racer: up (on, or on the way to,
   the shelf), fly (the throw), slick (on ice), wet (in a wave). race.js calls feel, air, think and run; iceland.js draws it all. */
{
  const { mod, wrapAngle } = Track, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
  let L, at, point, shelf, geysers, slicks, surf, rain;
  Track.follow(t => { ({ L, at, point, shelf } = t); geysers = t.geysers || []; slicks = t.slick || []; surf = t.surf; rain = t.bombs; });

  const ROUND = 4.5, BLOW = 1.7, WARN = 1.1, REACH = 4.2;           // a geyser's round, how long it blows, how long it bubbles first; and how far it reaches
  /* 0..1 how high the column stands, and how hard the pool bubbles before it */
  function vent([, , start], time) {
    const u = mod(time - start, ROUND);
    return { high: u < BLOW ? smooth(u / 0.18) * (1 - smooth((u - BLOW + 0.35) / 0.35)) : 0, boil: u > ROUND - WARN ? (u - ROUND + WARN) / WARN : 0, on: u < BLOW - 0.12 };
  }

  const slickAt = (s, d) => slicks.some(([a, b, rs, rd]) => ((s - a) / rs) ** 2 + ((d - b) / rd) ** 2 < 1);

  /* How far left of the centre the edge of the water is now. Waves run up the beach one after another, each a little different */
  const SWELL = 7.5;
  function shoreline(s, time) {
    const { half } = at(s), t = (time + s * 0.012) / SWELL, n = Math.floor(t), u = t - n, strong = 0.72 + 0.28 * Math.sin(n * 2.4), ends = smooth((s - surf.from) / 25) * smooth((surf.to - s) / 25);
    const run = u < 0.35 ? smooth(u / 0.35) : 1 - smooth((u - 0.35) / 0.5);
    return half + 2 - ends * (3 + (17 + 1.2 * Math.sin(s * 0.13) + 0.8 * Math.sin(s * 0.31 + time)) * strong * run);
  }
  const wetAt = (s, d, time) => !!surf && s > surf.from && s < surf.to && d > shoreline(s, time) + 0.8;

  /* Lava bombs: each of `count` takes a new spot every round. age < 0 is still falling, 0..BURN is a burning rock on the road */
  const FALL = 2.1, BURN = 1.5, REST = 1.6, SPAN = FALL + BURN + REST, HOT = 2.7;
  const chance = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const spots = [];
  function bombs(time) {
    if (!rain) return [];
    for (let k = 0; k < rain.count; k++) {
      const t = time / SPAN + k / rain.count + 7, n = Math.floor(t), o = spots[k] ||= {};
      if (o.n !== n || o.of !== rain) {
        const span = (rain.to - rain.from) / rain.count, s = rain.from + (k + 0.1 + 0.8 * chance(n * 17 + k)) * span, d = (chance(n * 31 + k * 7) * 2 - 1) * (at(s).half - 3.5);
        Object.assign(o, point(s, d), { s, d, n, of: rain });
      }
      o.age = (t - n) * SPAN - FALL; o.live = o.age < BURN; o.hot = o.age >= 0 && o.age < BURN;
    }
    return spots;
  }

  /* What is under the wheels, before this tick's driving */
  function feel(race, r) {
    r.slick = slicks.length > 0 && r.star <= 0 && slickAt(r.s, r.d); r.wet = wetAt(r.s, r.d, race.time);
    if (r.wet && r.star <= 0) { const h = at(r.s).h; r.kx -= Math.cos(h) * 0.28; r.kz += Math.sin(h) * 0.28; }      // washed up the beach, never out to sea
  }

  /* Height of a racer who is not simply on the road. True if it has been dealt with */
  function air(r, p) {
    if (!shelf) return false;
    if (r.fly) {
      const f = r.fly, u = clamp((p.s - f.s) / (shelf.from + 14 - f.s), 0, 1), base = p.y - Track.rise(p.s, p.d);
      r.y = f.y + (base + shelf.high - f.y) * u + 26 * u * (1 - u); r.vy = 0;
      if (u >= 1) { r.fly = null; r.boost = Math.max(r.boost, 0.8); }
      return true;
    }
    if (r.up && p.s >= shelf.to) r.up = false;
    if (!r.up && p.s >= shelf.to && p.s < shelf.to + 120) {
      r.vy = (r.vy || 0) - 30 / 60; r.y += r.vy / 60; if (r.y <= p.y) { r.y = p.y; r.vy = 0; }
      return true;
    }
    return false;
  }

  /* After everybody has moved: who is caught by what */
  function run(race, spinOut) {
    if (shelf) for (const r of race.racers) {
      if (r.fly) {                                                 // carried: over the ledge, facing along the road
        const c = at(r.s), to = clamp(r.d, shelf.edge + 4, shelf.half - 4), h = wrapAngle(c.h + Math.atan((to - r.d) / 16) - r.vh);
        r.vh = wrapAngle(r.vh + h * 0.14); r.h = wrapAngle(r.h + wrapAngle(r.vh - r.h) * 0.14); r.v = Math.max(r.v, 42); r.drift = r.charge = r.kx = r.kz = 0; r.wrong = 0;
        continue;
      }
      if (r.up || r.s < geysers[0][0] - 9 || r.s > shelf.from - 10) continue;
      for (const g of geysers) if (Math.abs(r.s - g[0]) < REACH && Math.abs(r.d - g[1]) < REACH && (r.s - g[0]) ** 2 + (r.d - g[1]) ** 2 < REACH * REACH && vent(g, race.time).on && r.v > 8) {
        r.up = true; r.fly = { s: r.s, y: r.y }; r.spin = r.stun = 0;
        if (r.isPlayer) race.events.push('boost', 'star');
        break;
      }
    }
    if (rain) for (const b of bombs(race.time)) {
      if (b.age >= 0 && b.age < 1 / 60 && race.player && Math.hypot(race.player.x - b.x, race.player.z - b.z) < 60) race.events.push('boom');
      if (b.hot) for (const r of race.racers) if (Math.abs(r.x - b.x) < 5 && Math.abs(r.z - b.z) < 5 && Math.hypot(r.x - b.x, r.z - b.z) < HOT + 0.6) spinOut(race, r);
    }
  }

  /* ---------- the computer drivers ---------- */
  /* Steer along lane(s) at the speed the tyres allow */
  function follow(r, lane) {
    const { input, stats } = r, v = Math.max(8, r.v), s = r.s + 6 + v * 0.3, t = point(s, lane), dx = t.x - r.x, dz = t.z - r.z, err = wrapAngle(Math.atan2(dx, dz) - r.vh);
    input.steer = clamp(2 * v * Math.sin(err) / Math.hypot(dx, dz) / (1.36 * stats.handling * (1 - 0.22 * clamp(v / 60, 0, 1)) * Math.min(1, v / 12)), -1, 1);
    input.gas = true; input.drift = false; input.brake = false;
  }
  function guide(race, r) {
    if (!shelf || r.s < geysers[0][0] - 48 || r.s > shelf.to + 6) return false;
    const { ai } = r, lap = Math.floor(r.progress / L);
    if (ai.round !== lap) {                                        // which geyser will be blowing as we get there? Not everybody dares
      ai.round = lap; ai.vent = null; ai.low = -4 - (r.id * 5 % 9);
      if (race.rand() < 0.8) for (const g of geysers) { const t = race.time + (g[0] - r.s) / Math.max(30, r.v); if (vent(g, t - 0.12).on && vent(g, t + 0.12).on && (!ai.vent || Math.abs(g[1] - r.d) < Math.abs(ai.vent[1] - r.d))) ai.vent = g; }
    }
    const lane = r.up ? 9 + (r.id % 4) * 2.4 : ai.vent && r.s < ai.vent[0] + 2 ? ai.vent[1] : ai.low;
    follow(r, lane);
    return true;
  }
  /* Something hot is coming down, or lies, where we are about to be: go round it */
  function wary(race, r) {
    if (!rain || r.s < rain.from - 60 || r.s > rain.to || r.star > 1 || r.spin > 0) return;
    for (const b of bombs(race.time)) {
      const g = b.s - r.s; if (g < -1 || g > 48 || !b.live) continue;
      const t = b.age + g / Math.max(15, r.v); if (t < -0.35 || t > BURN + 0.1 || Math.abs(b.d - r.d) > 4.6) continue;
      const room = at(b.s).half - 2.5; let side = r.d >= b.d ? 1 : -1; if (side * b.d + 5 > room) side = -side;
      follow(r, b.d + side * 5.4); return;
    }
  }
  /* ai.out: on this course, a lane for Highway.careful to hold when it meets sheep before dodge() has chosen one */
  function think(race, r) { if (shelf) r.ai.out = r.d; if (!guide(race, r)) { Driver.think(race, r); wary(race, r); } }

  globalThis.Elements = { vent, slickAt, shoreline, wetAt, bombs, feel, air, run, think, ROUND, REACH, FALL, BURN, HOT };
}
