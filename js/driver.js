/* What a rival does, sixty times a second. Every rival in every class comes through here, in this order:

     level     how good a driver it is, 0 to 1: r.ai.level. Fixed for the race, or moved by the coach (coach.js)
     route     which way round, where there is a choice (ways.js, asked by the driver)
     drive     steering, drifting and braking (planner.js; in n150cc a neural network, neural.js)
     skill     what a driver of that level makes of it (skill.js)
     course    what every driver has to do at a level crossing, a geyser and so on, whatever its level
     items     when to use what it holds (tactics.js)

   All of it only presses the buttons a player has. Nothing here changes a vehicle: classes differ in how fast everybody's karts are and in the levels. */
{
  function think(race, r) {
    const { ai, input } = r;
    if (ai.mind?.free && !Track.untaught) Skill.play(race, r, Neural.think);          // the networks learned the courses' own dangers along with the rest; no network knows an untaught course, so there the planner drives
    else {
      const led = Elements.guide(race, r);
      if (!led) Skill.play(race, r, Planner.think);
      if (r.v < 12) input.brake = false;                           // rivals never need reverse: after a crash they just get going again
      if (!led) Elements.wary(race, r);
      if (Track.rules) Track.rules.guide(race, r);
      if (Track.hazard) Track.hazard.think(race, r);
    }
    Tactics.useItem(race, r);
  }

  globalThis.Driver = { think };
}
