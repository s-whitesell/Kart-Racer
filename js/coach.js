/* Rivals mode: judges how well the player is driving and moves every rival's level to suit (skill.js turns a level into driving). No rendering.
   It never touches a kart, and without a race.coach it does nothing: levels then stay what the class gave them.

   Judging: the course is cut into stretches of about 160 m. Whenever the player has finished one, their time for it is compared with the time each
   rival took for the same stretch at the level that rival was driving at. Somebody exactly as quick as a rival at level 0.6 is a 0.6. So nothing
   here has to know the course, the class or the kind of driver.
   Being hit by something, or riding a star, says little about driving: such a stretch counts less if it is the player's, and not at all if it is a rival's. And dawdling (off the gas, or braking, where the road is straight)
   never lowers the judgement: it takes real difficulty with the bends to get easier rivals. A run of stretches that all say the same moves it faster than one alone.
   Only the player is judged. Rivals already answer to one another through the places they mean to be in; were they judged too, nothing would hold the levels in place.

   race.coach = Coach.create(race, { skill, seen, range }) before the start; Race.step does the rest. range: the lowest and highest level a rival may have.
   coach.skill and coach.seen (how many stretches it rests on) afterwards are what to begin the next race with. */
{
  const { mod } = Track, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const C = {
    STRETCH: 160, WAIT: 7,                                         // metres; how many seconds a stretch waits for rivals further back to finish it too
    LOST: 0.2,                                                     // how much better than the best of them a player is taken to be who has left most rivals that far behind
    SPAN: 0.34,                                                    // how much slower level 0 is than level 1, as a share of its pace. Being a little off only makes the judge a little hasty or slow
    UP: 0.1, DOWN: 0.09, HIT: 0.35, DROP: 0.35,                    // share of a new judgement that is taken over once the player is known; if hit; how far below the best so far it may fall
    QUICK: 3,                                                      // a player nobody has seen before is judged much faster at first: the first stretch counts 1/QUICK, the next 1/(QUICK + 1) and so on
    TILT: 0.35, EVEN: 0.76,                                        // beginners get slightly easier company than their own level and experts slightly harder: by this share of the distance from this level
    FORM: 0.1, SOON: 2,                                            // a change of form: from the third stretch in a row that is this much better, or worse, than expected, each counts this much more than the last
    RATE: 0.035, SWIFT: 0.09, SIGHT: [60, 160],                    // how much a rival's level may change per second: close to the player, and (from so many metres away to so many) out of sight
    CLOSE: 0.2, FAR: 150, FREE: 0.8, MORE: 0.15,                   // how far a level may be bent towards its place in the story, the metres off it for that, when that stops; and how much further it may be bent at twice that distance
  };
  /* The eight parts there are to play. How much better than the player each is, and metres ahead of the player that each means to be at the start and by the end */
  const CAST = [0.024, 0, -0.024, -0.048, -0.072, -0.09, -0.114, -0.144];
  const STORY = [[90, 6], [70, -4], [50, -10], [35, -18], [15, -32], [0, -50], [-20, -80], [-30, -110]];

  function create(race, { skill, seen = 0, range = [0, 1] }) {
    const n = Math.round(Track.L / C.STRETCH);
    const coach = { range, skill, best: skill, n, long: Track.L / n, waiting: [], marks: race.racers.map(() => ({ next: 1, since: null, hit: false, slack: 0, times: [] })), part: {}, seen, form: 0 };
    race.racers.filter(r => !r.isPlayer).forEach((r, i) => { coach.part[r.id] = i % CAST.length; r.ai.level = goal(race, coach, r); });
    return coach;
  }

  /* The level this rival should be heading for */
  function goal(race, coach, r) {
    const k = coach.part[r.id], about = coach.skill + C.TILT * (coach.skill - C.EVEN), p = race.player;
    const done = clamp(p.progress / (race.laps * Track.L), 0, 1), [a, b] = STORY[k], want = a + (b - a) * Math.min(1, done / C.FREE);
    const free = clamp((1 - done) / (1 - C.FREE), 0, 1);           // over the last fifth it is let go: nobody eases off or finds more because of where the player is
    const off = (want - (r.progress - p.progress)) / C.FAR, bend = C.CLOSE * clamp(off, -1, 1) + C.MORE * (clamp(off, -2, 2) - clamp(off, -1, 1));
    return clamp(about + CAST[k] + bend * free, ...coach.range);
  }

  /* The player's finished stretch against everybody else's */
  function judge(race, coach, { k, time, hit, slack }) {
    const says = [];
    for (const r of race.racers) if (!r.isPlayer) { const t = coach.marks[r.id].times[k]; if (t && !t.hit) says.push(1 - (1 - (1 - C.SPAN * (1 - t.level)) * t.time / time) / C.SPAN); }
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
    const { coach } = race, p = race.player;
    for (const r of race.racers) {
      const m = coach.marks[r.id];
      if (r.spin > 0 || r.lost > 0 || r.star > 0) m.hit = true;
      if (r.isPlayer && r.spin <= 0 && r.stun <= 0 && !r.lost && Math.abs(r.v) < 44 * race.pace && (!r.input.gas || r.input.brake && !r.aiming) && straight(r)) m.slack += Race.DT;
      if (r.progress < m.next * coach.long) continue;
      const k = m.next++, long = m.since == null ? 0 : race.time - m.since;
      if (long > 0) { const e = { k, time: long, hit: m.hit, level: r.ai.level }; if (r.isPlayer) coach.waiting.push({ ...e, slack: m.slack > long * 0.12, at: race.time }); else m.times[k] = e; }
      m.since = race.time; m.hit = false; m.slack = 0;
    }
    while (coach.waiting.length) {
      const w = coach.waiting[0];
      if (race.time < w.at + C.WAIT && race.racers.some(r => !r.isPlayer && !coach.marks[r.id].times[w.k])) break;
      judge(race, coach, coach.waiting.shift());
    }
    for (const r of race.racers) if (r !== p) {
      const away = clamp((Math.abs(r.progress - p.progress) - C.SIGHT[0]) / (C.SIGHT[1] - C.SIGHT[0]), 0, 1), most = (C.RATE + (C.SWIFT - C.RATE) * away) * Race.DT;
      r.ai.level += clamp(goal(race, coach, r) - r.ai.level, -most, most);
    }
  }
  const straight = r => { for (let s = 0; s <= 36; s += 6) if (Math.abs(Track.at(r.s + s).k) > 0.006) return false; return true; };

  globalThis.Coach = { create, step, C };
}
