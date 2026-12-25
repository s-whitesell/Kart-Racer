/* Rivals mode: judges how well the player is driving and moves the rivals' levels to suit (skill.js turns a level into driving). No rendering.
   It never touches a kart, and without a race.coach it does nothing: levels then stay what the class gave them.

   Every rival has a range of levels of its own, from the weakest driver's to the strongest's, and never leaves it. One number, coach.high, says how
   high in their ranges they all are just now, 0 to 1. So the field rises and eases as one, and a better driver is always a better driver.
   Two things move it: the player's judged level, measured against the class (its lowest level to its highest), and, a little, the race itself: a
   player well clear of every rival gets a stronger field, and one well behind the middle of it an easier one.

   Judging: the course is cut into stretches of about 160 m. Whenever the player has finished one, their time for it is compared with the time each
   rival took for the same stretch at the level that rival was driving at. Somebody exactly as quick as a rival at level 0.6 is a 0.6. So nothing
   here has to know the course, the class or the kind of driver.
   Being hit by something says little about driving: such a stretch counts less if it is the player's, and not at all if it is a rival's. One ridden on a star counts for nobody. And dawdling (off the gas, or braking, where the road is straight)
   never lowers the judgement: it takes real difficulty with the bends to get easier rivals. A run of stretches that all say the same moves it faster than one alone.
   Only the player is judged. Rivals already answer to one another through the places they mean to be in; were they judged too, nothing would hold the levels in place.

   race.coach = Coach.create(race, { skill, seen, ranges }) before the start; Race.step does the rest. ranges: for every racer in grid order the lowest
   and highest level it may have (nothing for the player). Coach.between(range, n) gives n of them, weakest driver first.
   coach.skill and coach.seen (how many stretches it rests on) afterwards are what to begin the next race with. */
{
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const C = {
    STRETCH: 160, WAIT: 7,                                         // metres; how many seconds a stretch waits for rivals further back to finish it too
    LOST: 0.2,                                                     // how much better than the best of them a player is taken to be who has left most rivals that far behind
    SPAN: 0.34,                                                    // how much slower level 0 is than level 1, as a share of its pace. Being a little off only makes the judge a little hasty or slow
    UP: 0.1, DOWN: 0.09, HIT: 0.35, DROP: 0.35,                    // share of a new judgement that is taken over once the player is known; if hit; how far below the best so far it may fall
    QUICK: 3,                                                      // a player nobody has seen before is judged much faster at first: the first stretch counts 1/QUICK, the next 1/(QUICK + 1) and so on
    FORM: 0.1, SOON: 2,                                            // a change of form: from the third stretch in a row that is this much better, or worse, than expected, each counts this much more than the last
    RATE: 0.12,                                                    // how much coach.high may change per second
    BEND: 0.35, FAR: [30, 180], FREE: 0.8,                         // how much of it the race itself may add or take away; from how many metres clear or behind, and all of it at how many; when in the race that stops
  };

  /* n ranges, weakest driver first: range holds the weakest one's and the strongest one's, the others lie evenly between */
  const between = ([weak, strong], n) => Array.from({ length: n }, (_, i) => [0, 1].map(k => weak[k] + (strong[k] - weak[k]) * i / (n - 1)));

  function create(race, { skill, seen = 0, ranges }) {
    const n = Math.round(Track.L / C.STRETCH), rivals = race.racers.filter(r => !r.isPlayer);
    const coach = { ranges, low: Math.min(...rivals.map(r => ranges[r.id][0])), top: Math.max(...rivals.map(r => ranges[r.id][1])), high: 0, skill, best: skill, n, long: Track.L / n, waiting: [], marks: race.racers.map(() => ({ next: 1, since: null, hit: false, star: false, slack: 0, times: [] })), seen, form: 0 };
    coach.high = goal(race, coach); settle(race, coach);
    return coach;
  }
  function settle(race, { ranges, high }) { for (const r of race.racers) if (!r.isPlayer) { const [lo, hi] = ranges[r.id]; r.ai.level = lo + (hi - lo) * high; } }

  /* How high in their ranges the rivals should be heading */
  function goal(race, coach) {
    const p = race.player, ahead = race.racers.filter(r => r !== p).map(r => r.progress - p.progress).sort((a, b) => b - a), far = m => clamp((m - C.FAR[0]) / (C.FAR[1] - C.FAR[0]), 0, 1);
    const free = clamp((1 - p.progress / (race.laps * Track.L)) / (1 - C.FREE), 0, 1);           // over the last fifth nobody eases off or finds more because of where the player is
    return clamp((coach.skill - coach.low) / (coach.top - coach.low) + C.BEND * free * (far(-ahead[0]) - far(ahead[ahead.length >> 1])), 0, 1);
  }

  /* The player's finished stretch against everybody else's */
  function judge(race, coach, { k, time, hit, star, slack }) {
    if (star) return;
    const says = [];
    for (const r of race.racers) if (!r.isPlayer) { const t = coach.marks[r.id].times[k]; if (t && !t.hit && !t.star) says.push(1 - (1 - (1 - C.SPAN * (1 - t.level)) * t.time / time) / C.SPAN); }
    const behind = race.racers.filter(r => !r.isPlayer && !coach.marks[r.id].times[k]);
    if (says.length < 3) {                                         // hardly anybody to compare with. Because the player has left them all behind? Then they are better than those are
      if (behind.length < 5) return;
      says.length = 0; says.push(Math.max(...behind.map(r => r.ai.level)) + C.LOST);
    }
    says.sort((a, b) => a - b);
    const m = says.length >> 1, view = clamp(says.length % 2 ? says[m] : (says[m - 1] + says[m]) / 2, -0.3, 1.3), up = view > coach.skill;
    if (!up && slack) return;
    const off = view - coach.skill;
    coach.form = hit || Math.abs(off) < C.FORM ? 0 : Math.sign(off) === Math.sign(coach.form) ? coach.form + Math.sign(off) : Math.sign(off);
    const share = Math.max((up ? C.UP : C.DOWN) * (1 + (C.SOON - 1) * Math.max(0, Math.abs(coach.form) - 2)), 1 / (C.QUICK + coach.seen));
    coach.skill = clamp(coach.skill + off * Math.min(0.35, share) * (hit ? C.HIT : 1), Math.max(-0.1, coach.best - C.DROP), 1.05);
    coach.seen++;
    if (coach.seen > 8) coach.best = Math.max(coach.best, coach.skill);       // the first few stretches can flatter
  }

  function step(race) {
    const { coach } = race;
    for (const r of race.racers) {
      const m = coach.marks[r.id];
      if (r.spin > 0 || r.lost > 0) m.hit = true; if (r.star > 0) m.star = true;
      if (r.isPlayer && r.spin <= 0 && r.stun <= 0 && !r.lost && Math.abs(r.v) < 44 * race.pace && (!r.input.gas || r.input.brake && !r.aiming) && straight(r)) m.slack += Race.DT;
      if (r.progress < m.next * coach.long) continue;
      const k = m.next++, long = m.since == null ? 0 : race.time - m.since;
      if (long > 0) { const e = { k, time: long, hit: m.hit, star: m.star, level: r.ai.level }; if (r.isPlayer) coach.waiting.push({ ...e, slack: m.slack > long * 0.12, at: race.time }); else m.times[k] = e; }
      m.since = race.time; m.hit = m.star = false; m.slack = 0;
    }
    while (coach.waiting.length) {
      const w = coach.waiting[0];
      if (race.time < w.at + C.WAIT && race.racers.some(r => !r.isPlayer && !coach.marks[r.id].times[w.k])) break;
      judge(race, coach, coach.waiting.shift());
    }
    const most = C.RATE * Race.DT;
    coach.high += clamp(goal(race, coach) - coach.high, -most, most); settle(race, coach);
  }
  const straight = r => { for (let s = 0; s <= 36; s += 6) if (Math.abs(Track.at(r.s + s).k) > 0.006) return false; return true; };

  globalThis.Coach = { create, step, between, C };
}
