/* Tokyo Afterglow as pure maths (no rendering): a night lap after rain. Up the avenue over the great scramble crossing, past the lantern lane,
   straight through a games arcade that is one big pinball table, over a level crossing, up onto the expressway that passes through two
   skyscrapers and over the avenue, and home along the canal under the cherry trees. Loads after track.js and before race.js.
   Track.hazard holds what only this course has: the train and the pinball bumpers. Both follow from the race clock alone. */
{
  const map = ([x, y, r]) => [-x, y, r], TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const RAIL = 808, ARCADE = [512, 598];

  /* ----- the train: across the road every PERIOD seconds, from alternate sides ----- */
  const PERIOD = 13, SPEED = 27, CARS = 4, LONG = 17, WIDE = 3.2, FAR = 125, WARN = 3.2, HALF = 13.5;
  const cut = (time) => { const t = time + 4, n = Math.floor(t / PERIOD); return { way: n % 2 ? -1 : 1, head: -FAR + (t - n * PERIOD) * SPEED }; };
  /* way: +1 runs towards the left of the road. head: metres past the middle of the road, negative before it */
  const train = time => { const { way, head } = cut(time); return { way, head, tail: head - CARS * LONG }; };
  const soon = time => { const { head, tail } = train(time); return head < -HALF ? (-HALF - head) / SPEED : tail < HALF ? 0 : Infinity; };      // seconds until it blocks the road
  const warns = time => soon(time) < WARN;
  const blocks = (time, room = 0) => { const { head, tail } = train(time); return head > -HALF - room && tail < HALF + room; };

  /* ----- bumpers: they slide from side to side and throw karts off, without hurting them ----- */
  const BUMPERS = [[532, -5, 2, 0], [532, 5, 2, 0.5], [550, 0, 6, 0.25], [567, -6, 2.5, 0.6], [567, 6, 2.5, 0.1], [584, 0, 5, 0.75]].map(([s, d, sway, turn], id) => ({ id, s, d, sway, turn, r: 1.7 }));
  const bumperAt = (b, time) => b.d + b.sway * Math.sin(time * 0.9 + b.turn * TAU);
  const REACH = 1.35;

  function step(race, { knock, spinOut, open, fx }) {
    const time = race.time, lit = race.bumped ||= BUMPERS.map(() => -9), me = race.player;
    if (me && Math.abs(me.s - RAIL) < 130 && (warns(time) || blocks(time)) && Math.floor(time * 2.4) !== Math.floor((time - 1 / 60) * 2.4)) race.events.push('count');      // the crossing's bell
    for (const r of race.racers) {
      if (Math.abs(r.s - RAIL) < 8) {
        const off = r.s - RAIL, t = train(time), d = r.d * t.way;
        if (Math.abs(off) < WIDE / 2 + REACH && d < t.head + 1 && d > t.tail - 1) {
          const c = Track.at(r.s), side = off < 0 ? -1 : 1, move = side * (WIDE / 2 + REACH + 0.1) - off;
          r.x += Math.sin(c.h) * move; r.z += Math.cos(c.h) * move;
          if (open(r)) {
            knock(r, Math.sin(c.h) * side * 9 + Math.cos(c.h) * t.way * 5, Math.cos(c.h) * side * 9 - Math.sin(c.h) * t.way * 5);
            fx(race, 'bump', r, r.id, 1); if (r.isPlayer) race.events.push('bump');
            spinOut(race, r); r.v = 0;
          } else r.v = side > 0 ? r.v : Math.min(r.v, 0);
        }
      } else if (r.s > ARCADE[0] && r.s < ARCADE[1]) for (const b of BUMPERS) {
        if (Math.abs(r.s - b.s) > 5) continue;
        const p = Track.point(b.s, bumperAt(b, time)), dx = r.x - p.x, dz = r.z - p.z, dist = Math.hypot(dx, dz) || 0.01, deep = b.r + REACH - dist;
        if (deep <= 0) continue;
        const nx = dx / dist, nz = dz / dist; r.x += nx * deep; r.z += nz * deep;
        if (time - lit[b.id] < 0.12) continue;
        lit[b.id] = time; knock(r, nx * 12, nz * 12); r.v *= 0.86;
        fx(race, 'bump', r, r.id, 0.8); if (r.isPlayer) race.events.push('bump', 'hop');
      }
    }
  }
  /* The neural drivers learned on one wide road and misjudge these narrow streets. Where one is about to run into the rail, and only then,
     its hands are guided back towards the middle */
  const AHEAD = 0.5, ROOM = 2.6;
  function guide(r) {
    if (typeof r.ai.mind === 'string' || r.v < 8 || r.spin > 0 || Ways.inAlley(r)) return;
    const { input, stats } = r, c = Track.at(r.s), v = r.v, way = Track.wrapAngle(r.vh - c.h), ease = stats.handling * (1 - 0.22 * clamp(v / 60, 0, 1));
    const yaw = (r.drift ? r.drift * (0.95 + 0.62 * r.steer * r.drift) : r.steer * 1.36) * ease, k = Track.at(r.s + v * AHEAD * 0.6).k;
    const then = r.d + Math.sin(way) * v * AHEAD + 0.5 * v * (yaw - k * v) * AHEAD * AHEAD, edge = c.half - ROOM;
    if (Math.abs(then) < edge && Math.abs(r.d) < edge + 0.4) return;
    const side = Math.sign(Math.abs(then) < edge ? r.d : then), aim = side * (edge - 3), turn = v * k + 5 * (Track.wrapAngle(c.h - r.vh) + Math.asin(clamp((aim - r.d) * 1.8 / v, -0.5, 0.5)));
    input.steer = clamp(turn / (1.36 * ease), -1, 1);
    if (r.drift && Math.abs(turn - yaw) > 0.35) input.drift = false; else if (!r.drift) input.drift = false;
    input.brake = v * Math.abs(k) > 1.36 * ease * 1.02;
  }
  /* Rivals stop for the train and steer round the bumpers */
  function think(race, r) {
    guide(r);
    const { input } = r, gap = RAIL - r.s;
    if (gap > 1 && gap < 95 && r.star <= 0) {
      const t = gap / Math.max(9, r.v), stop = [t - 0.25, t, t + 0.35].some(u => blocks(race.time + u, 2)) || gap < 16 && soon(race.time) < 0.9;
      if (stop) { const top = Math.sqrt(2 * 34 * Math.max(0, gap - 9)); if (r.v > top) { input.gas = false; if (r.v > 1) r.v = Math.max(0, r.v - 46 / 60); } input.drift = false; }
    }
    if (r.s > ARCADE[0] - 16 && r.s < ARCADE[1]) for (const b of BUMPERS) {
      const g = b.s - r.s; if (g < 1 || g > 20) continue;
      const off = r.d - bumperAt(b, race.time + g / Math.max(10, r.v)); if (Math.abs(off) > 3.6) continue;
      const way = Math.abs(r.d) > 7 ? -Math.sign(r.d) : Math.sign(off) || 1; input.steer = clamp(input.steer * 0.3 + way * 0.55, -1, 1); input.drift = false; break;
    }
  }

  const { streets, keyed } = Track;
  Track.add({ id: 'tokyo', name: 'Tokyo Afterglow', cup: 'prototype', order: 10, plan: () => Track.build({
    id: 'tokyo', name: 'Tokyo Afterglow',
    dense: streets([
      [0, -60], [0, 200, 32], [235, 200, 45], [235, 20, 42], [372, 20, 42], [372, -170, 48], [118, -170, 82], [112, 74, 78], [-150, 74, 78], [-165, 272, 78], [-372, 262, 80], [-385, -20, 110], [-310, -240, 60], [0, -240, 45],
    ].map(map)),
    height: keyed([[0, 6], [828, 6], [1020, 19], [1300, 19], [1480, 27], [1780, 27], [2130, 6], [2700, 6]]),
    half: keyed([[0, 14], [60, 14], [120, 12], [915, 12], [1010, 18], [2066, 18], [2130, 12], [2640, 12], [2690, 14]]),
    pads: [[84, 0], [412, 0], [630, -4], [838, 0], [985, 3], [1215, 8.7], [1330, -8.7], [1490, 2.9], [1660, -8.7], [1860, 8.7], [1950, -2.9], [2175, 3], [2350, -4], [2545, 4], [2860, 0]],
    rows: [150, 430, 1130, 1570, 2220, 2600],
    zones: { arcade: ARCADE, rail: RAIL, express: [828, 2130], towers: [[1022, 1092], [1994, 2064]], canal: [2120, 2700] },
    alley: { path: [[7, 140], [7, 223, 44], [-53, 223, 60], [-125, 205]], wide: 4.5, pads: [288, 308, 328, 348] },
    traffic: { from: 1030, to: 2056, merge: 50, lanes: [-14.5, -8.7, -2.9, 2.9, 8.7, 14.5], count: 13 },
    hazard: { step, think, train, soon, warns, blocks, bumpers: BUMPERS, bumperAt, CARS, LONG, WIDE, FAR },
  }) });
}
