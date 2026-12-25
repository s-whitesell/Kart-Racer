/* How well a rival drives (no rendering). It sits between the driver and the pedals and knows nothing about how the driver works: it lets it
   decide, then plays the part of a more or less able pair of hands. Called by driver.js.

   A level (r.ai.level) runs from 0 to 1. At 1, or without one, the driver has its way entirely. Lower down it
     - is slower off the line,                                              - leaves out some drifts, or lets go at the small boost,
     - lifts for bends that could be taken flatter,                         - is late back on the gas, and now and then turns in late and runs wide,
     - weaves a little, and overlooks some bananas and item boxes,          - is slower on the item button (button(), used by tactics.js).
   What it never does is change a vehicle: top speed, acceleration, grip and item odds are the same at every level, and on a straight
   everybody is flat out. Most of this is decided once per bend, so a change of level shows from the next bend on, not in the middle of one. */
{
  const { mod } = Track, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t;
  let L, N, pts, bends, sharp;
  /* Every bend of the course has a number; sharp is how tight the road gets within the next few metres */
  const known = {};
  Track.follow(t => {
    ({ L, N, pts } = t);
    ({ bends, sharp } = known[t.id] ||= (() => {
      const bends = new Int16Array(N).fill(-1), sharp = new Float64Array(N); let n = -1;
      for (let i = 0; i < N; i++) {
        let k = 0; for (let j = -2; j <= 2; j++) k += pts[mod(i + j, N)].k / 5;
        sharp[i] = Math.abs(k);
        if (Math.abs(k) > 0.007) { const side = Math.sign(k), last = i && bends[i - 1] >= 0 && Math.sign(pts[i - 1].k) === side; if (!last) n++; bends[i] = n; }
      }
      return { bends, sharp };
    })());
  });

  const S = {                                                      // [at level 0, at level 1], or [at level 0, at EASY, at level 1]
    start: [0.6, 0], skip: [1, 0], small: [0.8, 0], nerve: [0.27, 0.62, 1.2], late: [0.8, 0.15, 0], slip: [0.18, 0], weave: [0.4, 0], blind: [0.85, 0], miss: [0.7, 0], button: [3.5, 1],
    EASY: 0.25, POW: 1.2,                                          // below EASY are the learners, who lift much more. The rest keep their foot down like anybody, and lose their time in drifts, boosts and lines
    CRAWL: 24, STAMP: 28,                                          // at 150cc: nobody slows for a bend below the first, or brakes for one below the second
  };
  const at = (key, q) => {
    const [a, b, c] = S[key];
    return c === undefined ? mix(a, b, q ** S.POW) : q < S.EASY ? mix(a, b, q / S.EASY) : mix(b, c, ((q - S.EASY) / (1 - S.EASY)) ** S.POW);
  };
  /* How long a lap takes a driver of some level, next to one at level 1 (measured over many races), and the other way round. The coach judges by it */
  const PACE = [[0, 1.28], [0.25, 1.125], [0.45, 1.06], [1, 0.99]];
  const between = (v, i, o) => { let k = 1; while (k < PACE.length - 1 && (v - PACE[k][i]) * (PACE[k][i] - PACE[k - 1][i]) > 0) k++; const a = PACE[k - 1], b = PACE[k]; return a[o] + (b[o] - a[o]) * (v - a[i]) / (b[i] - a[i]); };
  const pace = level => between(level, 0, 1), level = pace => between(pace, 1, 0);
  const chance = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  /* In a slower class the same bend asks less of a driver. So that a level costs the same share of a lap in every class, cornering is
     scaled to the class's pace, less and less towards level 1, which has nothing to lose */
  const scaled = (pace, q) => pace + (1 - pace) * q ** 4;

  // each driver has dice of their own, so that the hands of one never change what happens to the rest
  const dice = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  /* What this driver has noticed: the race, less the bananas and boxes overlooked. The same ones stay overlooked */
  function seen(race, r, q) {
    const view = r.ai.view ||= Object.create(race), blind = at('blind', q), miss = at('miss', q);
    view.items = race.items.length ? race.items.filter(it => it.kind !== 'banana' || chance(it.id, r.id) >= blind) : race.items;
    const lap = Math.floor(r.progress / L);
    view.boxes = r.held || !race.boxes.length ? race.boxes : chance(Math.floor(r.s / 200) + lap * 40, r.id + 9) >= miss ? race.boxes : [];
    return view;
  }

  function play(race, r, drive) {
    const { ai, input } = r, q = ai.level ?? 1;
    if (q >= 1) { ai.meant = null; drive(race, r); return; }
    const h = ai.hands ||= { bend: -2, skip: false, small: false, slip: 0, gas: 0, nerve: 1, phase: r.id * 2.3, die: dice(Math.floor(race.rand() * 2 ** 31)) };
    h.start ??= at('start', q) * h.die();
    if (ai.meant) Object.assign(input, ai.meant);                  // drivers that think less often than 60 times a second leave their last decision standing
    drive(seen(race, r, q), r);
    const meant = ai.meant ||= {}; meant.steer = input.steer; meant.gas = input.gas; meant.drift = input.drift; meant.brake = input.brake;

    if (race.time < h.start) input.gas = false;
    const i = r.idx, soon = Math.round(clamp(r.v * 0.35, 4, 18) / 2), next = bends[(i + soon) % N], tricky = Ways.line(race, r, r.s) != null && (Ways.tight(r) || Ways.nearRamp(r)) || r.fly || r.leap || r.up;
    if (next >= 0 && next !== h.bend) {                            // coming up to a bend: how will this one go?
      const rnd = h.die; h.bend = next;
      h.skip = rnd() < at('skip', q); h.small = rnd() < at('small', q); h.nerve = at('nerve', q) * scaled(race.pace, q) * (0.92 + 0.16 * rnd());
      h.slip = !tricky && rnd() < at('slip', q) ? 0.25 + 0.2 * rnd() : 0;
    }
    if (tricky) return;                                            // narrow alleys, ramps and flights are hard enough without
    // drifts left out, or let go early. One that is under way is seen through
    if (h.skip && !r.drift) input.drift = false;
    else if (h.small && r.drift && r.charge > Race.K.DRIFT_ONE) input.drift = false;
    // turning in late
    if (h.slip > 0 && bends[i] === h.bend) { h.slip -= Race.DT; input.steer *= 0.15; input.drift = r.drift ? input.drift : false; }
    // lifting: as fast as the tyres (or the nerves) allow through what is coming
    let k = 0; for (let j = 0, to = Math.round(clamp(r.v * 0.55, 8, 30) / 2); j <= to; j += 2) k = Math.max(k, sharp[(i + j) % N]);
    const top = 1.12 * r.stats.handling * h.nerve / Math.max(k, 0.001) * (r.drift ? 1.35 : 1), crawl = S.CRAWL * race.pace;
    if (r.v > Math.max(crawl, top) && r.boost <= 0) { h.gas = at('late', q); input.gas = false; if (r.v > top * 1.25 && r.v > S.STAMP * race.pace && !r.drift) input.brake = true; }
    else if (h.gas > 0 && sharp[i] > 0.005) { h.gas -= Race.DT; if (r.v > crawl) input.gas = false; } else h.gas = 0;
    input.steer = clamp(input.steer + at('weave', q) * Math.sin(race.time * 1.7 + h.phase) * Math.sin(race.time * 0.6 + h.phase * 2), -1, 1);
  }

  /* How many times longer than at its best this driver takes to react with an item */
  const button = r => at('button', r.ai.level ?? 1);

  globalThis.Skill = { play, button, pace, level, S };
}
