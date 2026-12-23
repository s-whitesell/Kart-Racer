/* Race rules and driving: fixed 60 Hz steps, no rendering, so it can be tested on its own. */
{
  const { L, HALF, pads, at, point, project, wrapAngle, mod } = Track;
  const LAPS = 3, DT = 1 / 60, RADIUS = 1.35, LIMIT = HALF - 1.3;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* entries: [{character, vehicle, stats:{speed,accel,handling,weight}, isPlayer}] in grid order */
  function create(entries, rand = Math.random) {
    const racers = entries.map((e, i) => {
      const back = 9 + Math.floor(i / 3) * 7.5 + (i % 3) * 2, p = point(-back, 7 - (i % 3) * 7);
      const pr = project(p.x, p.z);
      const r = {
        ...e, id: i, x: p.x, z: p.z, y: pr.y, h: p.h, vh: p.h, v: 0, idx: pr.i, s: pr.s, d: pr.d,
        progress: pr.s - L,        // signed distance raced; negative until the start line is crossed
        laps: 0, finishTime: null, steer: 0, boost: 0, drift: 0, charge: 0, hop: 0, bump: 0, wrong: 0, help: false,
        input: { steer: 0, gas: false, brake: false, drift: false },
        ai: { lane: pr.d, next: 0, skill: 0.78 + 0.17 * (((i * 5) % 9) / 8) + 0.01 * rand(), react: rand() * 0.35, hold: 0 },
      };
      r.px = r.x; r.pz = r.z; r.py = r.y; r.ph = r.h;
      return r;
    });
    return { racers, time: 0, running: false, over: false, result: null, player: racers.find(r => r.isPlayer), rand, events: [] };
  }

  /* Live order: finishers by finishing time, then everyone else by total distance raced (laps included). */
  function standings(race) {
    return [...race.racers].sort((a, b) =>
      a.finishTime != null && b.finishTime != null ? a.finishTime - b.finishTime
        : a.finishTime != null ? -1 : b.finishTime != null ? 1 : b.progress - a.progress);
  }

  function think(race, r) {
    const { ai, input } = r, lead = 13 + r.v * 0.42, ahead = at(r.s + lead);
    if (race.time > ai.next) { ai.next = race.time + 1.5 + race.rand() * 3; ai.lane = (race.rand() * 2 - 1) * 8.5; }
    let lane = clamp(ai.lane * 0.65 + ahead.k * 320, -10, 10);   // cut towards the inside of bends
    for (const p of pads) {                                      // aim for boost strips that are nearly in line
      const gap = mod(p.s - r.s, L);
      if (gap < 70 && Math.abs(p.d - r.d) < 5 + r.id % 3) lane = p.d;
    }
    for (const o of race.racers) if (o !== r) {                  // pull out around slower traffic
      const gap = o.progress - r.progress;
      if (Math.abs(gap) < 400 && gap > 0 && gap < 11 && Math.abs(o.d - r.d) < 2.8 && o.v < r.v + 2) lane = o.d + (r.d >= o.d ? 4 : -4);
    }
    const t = point(r.s + lead, clamp(lane, -11, 11));
    const err = wrapAngle(Math.atan2(t.x - r.x, t.z - r.z) - r.h);
    const bend = at(r.s + 6 + r.v * 0.3).k;
    input.steer = clamp(err * 3.2, -1, 1);
    input.drift = r.drift ? Math.abs(bend) > 0.011 && Math.abs(r.d) < 12 : Math.abs(bend) > 0.018 && Math.sign(bend) === Math.sign(err) && r.v > 25;
    input.gas = race.time > ai.react;
    const safe = 1.35 / Math.max(0.004, Math.abs(bend));
    input.brake = r.v > safe * 1.15;
  }

  function drive(race, r) {
    const { stats, input } = r;
    r.px = r.x; r.pz = r.z; r.py = r.y; r.ph = r.h;
    r.steer += clamp(input.steer - r.steer, -7 * DT, 7 * DT);

    let top = 45 * stats.speed;
    if (!r.isPlayer) {
      const gap = race.player ? clamp((race.player.progress - r.progress) / 130, -1, 1) : 0;
      top *= r.ai.skill * (1 + gap * (gap > 0 ? 0.08 : 0.2));   // rivals behind push harder, rivals far ahead ease off
    }
    if (r.boost > 0) { r.boost -= DT; top *= 1.32; }
    const pull = 25 * stats.accel;
    if (input.brake && r.boost <= 0) r.v += (r.v > 0 ? -46 : r.v > -13 ? -16 : 0) * DT;
    else if (r.v > top) r.v = Math.max(top, r.v - 16 * DT);
    else if (input.gas || r.boost > 0) r.v = Math.min(top, r.v + (r.v < 0 ? 50 : (r.boost > 0 ? 60 : pull * (1.12 - r.v / top))) * DT);
    else r.v -= Math.sign(r.v) * Math.min(Math.abs(r.v), 9 * DT);

    // Drift: hold while turning, release for a boost
    if (!r.drift && input.drift && Math.abs(r.steer) > 0.25 && r.v > 20) { r.drift = Math.sign(r.steer); r.charge = 0; r.hop = 0.28; if (r.isPlayer) race.events.push('hop'); }
    if (r.drift) {
      r.charge += DT * (0.75 + 0.5 * Math.max(0, r.steer * r.drift));
      if (!input.drift || r.v < 16) {
        if (input.drift === false && r.charge > 0.9) { r.boost = Math.max(r.boost, r.charge > 2 ? 1.25 : 0.65); if (r.isPlayer) race.events.push('boost'); }
        r.drift = 0; r.charge = 0;
      }
    }
    r.hop = Math.max(0, r.hop - DT); r.bump = Math.max(0, r.bump - DT);

    const grip = clamp(Math.abs(r.v) / 12, 0, 1) * Math.sign(r.v), ease = 1 - 0.22 * clamp(r.v / 60, 0, 1);
    const turn = r.drift ? r.drift * (0.95 + 0.62 * r.steer * r.drift) : r.steer * 1.36;
    r.h = wrapAngle(r.h + turn * stats.handling * ease * grip * DT);
    r.vh = wrapAngle(r.vh + wrapAngle(r.h - r.vh) * (r.drift ? 5 : 11) * DT);
    r.x += Math.sin(r.vh) * r.v * DT;
    r.z += Math.cos(r.vh) * r.v * DT;
  }

  function collide(race) {
    const rs = race.racers;
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
      const a = rs[i], b = rs[j], dx = b.x - a.x, dz = b.z - a.z, dist = Math.hypot(dx, dz) || 0.01, over = 2 * RADIUS - dist;
      if (over <= 0) continue;
      const nx = dx / dist, nz = dz / dist, wa = b.stats.weight / (a.stats.weight + b.stats.weight);
      a.x -= nx * over * wa; a.z -= nz * over * wa; b.x += nx * over * (1 - wa); b.z += nz * over * (1 - wa);
      const closing = (Math.sin(a.vh) * a.v - Math.sin(b.vh) * b.v) * nx + (Math.cos(a.vh) * a.v - Math.cos(b.vh) * b.v) * nz;
      if (closing > 0) {
        const fa = Math.sin(a.vh) * nx + Math.cos(a.vh) * nz, fb = Math.sin(b.vh) * nx + Math.cos(b.vh) * nz;
        a.v -= closing * wa * 0.6 * fa; b.v += closing * (1 - wa) * 0.6 * fb;
        if ((a.isPlayer || b.isPlayer) && closing > 4 && !a.bump && !b.bump) race.events.push('bump');
        a.bump = b.bump = 0.3;
      }
    }
  }

  function settle(race, r) {
    let p = project(r.x, r.z, r.idx);
    if (Math.abs(p.d) > LIMIT) {                                 // guardrail
      const side = Math.sign(p.d), w = point(p.s, side * LIMIT);
      const along = wrapAngle(r.vh - w.h), into = Math.sin(along) * side * Math.sign(r.v || 1);
      r.x = w.x; r.z = w.z;
      if (r.help) r.v *= 0.97;
      else if (into > 0) {
        if (r.isPlayer && into > 0.22 && Math.abs(r.v) > 12 && !r.bump) { race.events.push('bump'); r.bump = 0.3; }
        r.v *= 1 - Math.min(0.5, into * into * 0.75);
        const flat = Math.cos(along) >= 0 ? w.h : w.h + Math.PI;
        r.vh = flat;
        r.h = wrapAngle(r.h + wrapAngle(flat - r.h) * 0.12);
      }
      if (Math.abs(r.v) > 24) r.v -= 20 * DT;
      if (r.drift && into > 0.3) { r.drift = 0; r.charge = 0; }
      p = project(r.x, r.z, p.i);
    }
    /* Lap counting: progress is the signed distance actually covered along the course. Reversing over
       the line takes distance away, so it has to be driven again before a lap can count. */
    const before = r.progress, raw = p.s - mod(before, L);
    const step = raw > L / 2 ? raw - L : raw < -L / 2 ? raw + L : raw;
    r.progress = before + step;
    r.idx = p.i; r.s = p.s; r.d = p.d; r.y = p.y;
    const laps = clamp(Math.floor(r.progress / L), 0, LAPS);
    if (laps > r.laps) {
      r.laps = laps;
      if (r.isPlayer) race.events.push('lap');
      if (laps === LAPS && r.finishTime == null) r.finishTime = race.time + DT * clamp((LAPS * L - before) / step, 0, 1);
    }
    for (const q of pads) if (Math.abs(p.d - q.d) < 3.4 && Math.abs(p.s - q.s) < 3.5) {
      if (r.boost < 0.9 && r.isPlayer) race.events.push('boost');
      r.boost = Math.max(r.boost, 1);
    }
    // Facing backwards for a while: slow down and swing the kart round, so nobody is pinned to the rail the wrong way
    if (r.wrong > 1.2) r.help = true;
    if (r.help) {
      const back = wrapAngle(at(r.s).h - r.h);
      if (Math.abs(back) < 0.5 || r.v < 0) r.help = false;
      else { r.h = wrapAngle(r.h + Math.sign(back) * 3 * DT); if (r.v > 14) r.v -= 60 * DT; }
    }
    r.wrong = r.v > 4 && Math.cos(r.vh - at(r.s).h) < -0.25 ? r.wrong + DT : 0;
  }

  /* One 60 Hz tick. Returns true on the tick in which the player finishes. */
  function step(race) {
    if (!race.running || race.over) return false;
    for (const r of race.racers) { if (!r.isPlayer || r.auto) think(race, r); drive(race, r); }
    collide(race);
    for (const r of race.racers) settle(race, r);
    race.time += DT;
    if (race.player && race.player.finishTime != null) {
      race.over = true; race.running = false;
      race.result = standings(race).map((r, i) => ({
        place: i + 1, id: r.id, character: r.character, vehicle: r.vehicle, isPlayer: !!r.isPlayer,
        time: r.finishTime, lap: Math.min(LAPS, r.laps + 1), toGo: Math.max(0, LAPS * L - r.progress),
      }));
      return true;
    }
    return false;
  }

  globalThis.Race = { create, step, standings, LAPS, DT };
}
