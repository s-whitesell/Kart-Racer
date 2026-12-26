/* Race rules and driving: fixed 60 Hz steps, no rendering, so it can be tested (and rivals trained) on its own. */
{
  const { HALF, wrapAngle, mod } = Track;
  let L, pads, at, point, project, sides, field;
  const LAPS = 2, DT = 1 / 60, RADIUS = 1.35, EDGE = 1.3;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* Tuning (metres, seconds, m/s), exported as Race.K */
  const K = {
    // driving. The planning driver (planner.js) imagines its next seconds with these same numbers, so change them here and nowhere else
    TOP: 45, PULL: 25, DRAG: 16, BOOST: 1.32, BOOST_PULL: 60, BOOST_LAUNCH: 130, BOOST_ONE: 0.65, BOOST_TWO: 1.25,      // top speed and pull at 150cc, how fast extra speed fades; a boost: times top speed, its pull, its pull out of reverse, seconds for a small and a big one
    TURN: 1.36, STIFF: 0.22, GRIP: 11, SLIDE: 5, DRIFT_TURN: 0.95, DRIFT_LEAN: 0.62, DRIFT_STEER: 0.25, DRIFT_MIN: 20, DRIFT_END: 16,       // steering, how much of it goes at speed, how fast the kart follows its nose without and with a drift; a drift: its turn, what steering adds, and what it takes to start and to keep
    DRAFT_NEAR: 2.5, DRAFT_FAR: 26, DRAFT_SIDE: 1.9, DRAFT_ANGLE: 0.4, DRAFT_MIN: 22, DRAFT_UP: 2.5, DRAFT_HOLD: 1.5, DRAFT_DOWN: 0.4, DRAFT_TOP: 0.12, DRAFT_PULL: 0.8,
    KNOCK: 1.15, KNOCK_MAX: 13, KNOCK_FADE: 6, SOLID: 6.5, STUN_MIN: 0.3, STUN_MAX: 0.8, STUN_REST: 0.9, STUN_STEER: 0.35, STUN_YAW: 0.55,
    DRIFT_FULL: 1, DRIFT_LOOSE: 0.4, DRIFT_ONE: 0.9, DRIFT_TWO: 1.9,   // charge per second steering at least halfway in, or less; needed for the small and the big boost
    RAIL_GRACE: 0.2, RAIL_TOP: 34, RAIL_STEEP: 0.5,
    SPIN: 1.2, SPIN_SPEED: 8, SAFE: 2,
    ROWS: [], LANES: [-10, -5, 0, 5, 10], BOX_R: 1.9, BOX_WAIT: 2.5, ROLL: 0.9,
    GRASS: 0.9, MUD: 0.5, GRASS_DRAG: 16, MUD_DRAG: 55, FALLING: 45, AIR_STEER: 0.25,             // top speed off the paths and in mud, and how fast it falls to that. Boosts and stars shrug off grass, only stars mud
    WRECK: 4, FIRE: 0.3, NAPALM: 1.25, NAPALM_R: 5.5, NAPALM_IN: 0.9,                                           // a vehicle that was blown up is gone for this long; how long a red rocket's blast can still catch somebody;
                                                                   // the burning patch it leaves: seconds from the blast, radius, and how far a kart's middle may be outside it and still be in it
    TOSS: 2,                                                       // how long a vehicle hit by a star rider is off the road
    LOB: 0.7, LOB_AHEAD: 24, LOB_HIGH: 3, DROP: 0.3, DROP_BACK: 4, BANANA_R: 2.1, BANANA_BIKE: 1.7, FALL: 2, FALL_R: 1.5, FALL_BIKE: 1, BANANA_D: 13, BANANA_CAP: 24, LOW: 0.8, OWN_GRACE: 0.5, LOB_GRACE: 1.6,
    ROCKET: 82, ROCKET_R: 1.8, ROCKET_D: 14.3, ROCKET_LIFE: 10, ROCKET_START: 2.5,
    ARC: Math.PI / 6, ARC_FAR: 88, ARC_BACK: 14, ARC_NEAR: 20, ARC_SPEED: 80, ARC_BACK_SPEED: 40, BACK_DELAY: 0.45, BACK_HIGH: 34, ARC_D: 11.5, BLAST: 7.5,
    STAR: 7.5, STAR_TOP: 1.16, STAR_PULL: 1.8, STAR_KNOCK: 9, STAR_PLACE: 7, STAR_ODDS: [0, 0, 0, 0.3, 0.6, 1], STAR_BOOSTS: 3, STAR_PUSH: 0.8, STAR_REST: 0.15,      // boosts to a rainbow star, seconds each (pressed early they add up), the least between two presses. STAR_ODDS: how likely a rainbow star is in each place, next to 1 for anything else
    SHINE: 7.5, SHINE_TOP: 1.22, SHINE_BOOST: 1.38, SHINE_PUSH: 0.5, SHINE_REST: 0.15,             // the golden star: seconds, times top speed, the same during a boost, how long each press boosts, the least between two presses
    BUNCH_PLACE: 4, WHIRL: 10, WHIRL_R: 2.8, WHIRL_TURN: 5.2, WHIRL_REST: 0.2, PEEL_R: 0.5,       // from this place back bananas come in threes. Once one is thrown the others circle the driver: seconds, radius, radians a second, the least between two throws, and how big each is to run into
    SHIELD: 8, SHIELD_R: 2.7, GOLD_PLACE: 4, GUARD: [1, 3], GUARD_REST: 0.6, GUARD_SLIDE: 16, RETURN_FLY: 0.9, RETURN_ROOM: 11,
    SHOTS: 4, CANNON: 10, RELOAD: 0.2, CANNON_PLACE: 4,            // the window opens on the first press; every press after that fires
    BALL_AHEAD: 34, BALL_BACK: 40, BALL_SIDE: 0.75, BALL_AIR: 1.8, BALL_R: 1.7, BALL_BIKE: 1.2, BALL_LOW: 2.7, BALL_BLAST: 3.2, BALL_KEEP: 0.92,
    BODY_KART: [1.1, 0.75], BODY_BIKE: [0.9, 0.85],                // how vehicles meet each other: half as wide as the first number, with round ends centred this far ahead of and behind the middle
    SHARE_MIN: 0.2, HIT: 0.35, HIT_REST: 0.9,                      // a solid hit: the least of it anybody takes, the speed it costs, and how long before the same two pay again
    THUMP: 0.3, THUMP_MORE: 3,                                     // the same two show and sound a bump at most this often, unless the next blow is this much harder
    LONG: 0.6,                                                     // bananas and cannonballs meet a vehicle that is longer than it is wide: this far ahead of and behind its middle
    HOPS: [[0.65, 1.2], [0.55, 1.7], [0.42, 1]],                   // a cannonball's three arcs: seconds, height. The first stays low enough to hit all the way
  };
  /* What a box can hold for somebody in this place, with weights. 'lob' is the red rocket */
  /* From STAR_PLACE back every box is a gold one, and there is only ever a golden star in those */
  const golds = (race, r) => standings(race).indexOf(r) + 1 >= K.STAR_PLACE;
  const odds = place => place >= K.STAR_PLACE ? [['goldstar', 1]] : [['banana', place < K.BUNCH_PLACE ? 1 : 0], ['bananas', place >= K.BUNCH_PLACE ? 1 : 0], ['rocket', 1], ['lob', 1], ['star', K.STAR_ODDS[place - 1]], ['shield', place < K.GOLD_PLACE ? 1 : 0], ['golden', place >= K.GOLD_PLACE ? 1 : 0], ['cannon', place >= K.CANNON_PLACE ? 1 : 0]];
  function draw(race, r) {
    const list = odds(r.lucky);
    let left = race.rand() * list.reduce((sum, [, w]) => sum + w, 0);
    for (const [kind, w] of list) if (w && (left -= w) < 0) return kind;
    return 'banana';
  }
  let BOXES, FIRST;                                                // FIRST: where in BOXES each row begins, and at last where they end
  Track.follow(t => {
    ({ L, pads, at, point, project, sides, field } = t);
    K.ROWS = t.rows;
    FIRST = [0]; for (const s of K.ROWS) FIRST.push(FIRST[FIRST.length - 1] + t.boxesAt(s).length);
    BOXES = K.ROWS.flatMap(s => t.boxesAt(s).map(d => { const p = point(s, d); return { s, d, x: p.x, y: p.y, z: p.z, h: p.h, wait: 0 }; }));
  });

  /* Is the next item going out behind? A person says so with the brake, or by looking back; a rival with input.back */
  const backward = r => (driven(r) ? r.input.back : r.input.brake || r.input.back);
  const driven = r => !r.isPlayer || !!r.auto;                    // steered by the computer

  /* Things for the renderer to show. Capped, because simulations never drain the list. */
  function fx(race, type, o, id, power) {
    if (race.fx.length >= 64) race.fx.shift();
    race.fx.push({ type, x: o.x, y: o.y, z: o.z, id, power });
  }

  /* entries: [{character, vehicle, bike, stats:{speed,accel,handling,weight}, isPlayer, mind, level}] in grid order */
  function create(entries, rand = Math.random, { items = true, speed = 1, laps = LAPS } = {}) {      // speed: the class's multiplier, the same for every racer
    const racers = entries.map((e, i) => {
      const back = 9 + Math.floor(i / 3) * 7.5 + (i % 3) * 2, p = point(-back, 7 - (i % 3) * 7);
      const pr = project(p.x, p.z);
      const r = {
        ...e, stats: { ...e.stats, speed: e.stats.speed * speed, accel: e.stats.accel * speed }, id: i, x: p.x, z: p.z, y: pr.y, h: p.h, vh: p.h, v: 0, idx: pr.i, s: pr.s, d: pr.d,
        vy: 0, high: 0, leap: false, progress: pr.s - L,        // signed distance raced; negative until the start line is crossed
        laps: 0, finishTime: null, steer: 0, boost: 0, rear: false, drift: 0, charge: 0, hop: 0, bump: 0, thumps: [], paid: [], wrong: 0, help: false,
        draft: 0, draftFrom: -1, draftHold: 0, kx: 0, kz: 0, stun: 0, steady: 0, yaw: 0, rail: 0,
        spin: 0, spinDir: 1, safe: 0, held: null, roll: 0, lucky: 1, star: 0, radiant: false, riding: false, pushes: 0, peels: 0, whirl: 0, whirlUse: 0, use: 0, starUse: 0, shield: 0, gold: false, guard: 0, met: new Map(), grace: 0, shots: 0, cannon: 0, reload: 0, pressed: false, braking: false, aiming: false,
        input: { steer: 0, gas: false, brake: false, drift: false, item: false, back: false },
        ai: { mind: e.mind, level: e.level ?? 1, tick: i },       // mind: a neural network, or nothing for the planning driver; level: skill.js
      };
      r.px = r.x; r.pz = r.z; r.py = r.y; r.ph = r.h;
      return r;
    });
    return {
      racers, laps, pace: speed, time: 0, running: false, over: false, result: null, player: racers.find(r => r.isPlayer), rand, events: [],
      traffic: Traffic.create(rand), boxes: items ? BOXES.map(b => ({ ...b })) : [], items: [], fires: [], honks: [], nextItem: 0, nextUse: 1, caught: {}, combo: 0, fx: [],
    };
  }

  /* Live order: finishers by finishing time, then everyone else by total distance raced (laps included). */
  function standings(race) {
    return [...race.racers].sort((a, b) =>
      a.finishTime != null && b.finishTime != null ? a.finishTime - b.finishTime
        : a.finishTime != null ? -1 : b.finishTime != null ? 1 : b.progress - a.progress);
  }

  /* Windstream: tucked in behind a fast kart that is going the same way. Strength builds slowly; out of the stream it is kept for a
     moment, so it can be carried over to the next kart, and only then fades */
  function draft(race, r) {
    let from = -1, near = K.DRAFT_FAR;
    if (r.v > K.DRAFT_MIN && r.spin <= 0) for (const o of race.racers) {
      let g = o.s - r.s; if (g < -L / 2) g += L;
      if (g < K.DRAFT_NEAR || g > near || o.v <= K.DRAFT_MIN || Math.abs(o.d - r.d) >= K.DRAFT_SIDE || Math.abs(wrapAngle(o.vh - r.vh)) >= K.DRAFT_ANGLE) continue;
      near = g; from = o.id;
    }
    r.draftFrom = from;
    if (from >= 0) { r.draft = Math.min(1, r.draft + DT / K.DRAFT_UP); r.draftHold = K.DRAFT_HOLD; }
    else if (r.draftHold > 0) r.draftHold -= DT;
    else r.draft = Math.max(0, r.draft - DT / K.DRAFT_DOWN);
  }

  /* A jolt that costs steering for a moment; never again until the kart has had time to recover */
  function stun(r, time, yaw) {
    if (r.steady > 0 || r.safe > 0 || r.spin > 0 || r.star > 0) return;
    r.stun = clamp(time, K.STUN_MIN, K.STUN_MAX); r.steady = r.stun + K.STUN_REST; r.yaw = yaw;
  }
  function knock(r, x, z, share = 0.5) {                            // share: how much of a hit is theirs; the most it can shove them goes by that
    r.kx += x; r.kz += z;
    const k = Math.hypot(r.kx, r.kz);
    const most = K.KNOCK_MAX * 2 * share;
    if (k > most) { r.kx *= most / k; r.kz *= most / k; }
  }
  const open = r => !r.fly && r.spin <= 0 && r.safe <= 0 && r.star <= 0;     // can be spun out right now
  /* by, use: whose power-up it was, and which go with it. The player's own hits are counted per go: race.combo is how many racers
     this one has caught so far, told by the events 'hit1', 'hit2'… (only the highest of a tick) */
  function credit(race, r, by, use) {
    if (by === r.id || !race.racers[by]?.isPlayer) return;
    const list = race.caught[use] ??= []; if (!list.includes(r.id)) list.push(r.id);
    race.combo = list.length;
    race.events = race.events.filter(e => !e.startsWith('hit')); race.events.push(`hit${race.combo}`);
  }
  /* what: what did it, for the race log */
  function spinOut(race, r, by = -1, use = 0, what = 'hazard') {
    if (!open(r) || guard(race, r, `${what} ${by} ${use}`)) return;
    race.log?.hit(r, what, by, use);
    credit(race, r, by, use);
    r.spin = K.SPIN; r.spinDir = race.rand() < 0.5 ? -1 : 1;
    r.rear = false; r.drift = r.charge = r.boost = r.stun = r.draft = r.draftHold = 0;
    fx(race, 'spin', r, r.id, 1);
    if (r.isPlayer) race.events.push('spin');
  }

  /* A shield stops anything that would spin its racer out, and every hit costs a layer: the blue one has one, the golden one three. The last takes the
     shield with it, and leaves a moment in which nothing hurts. Staying in touch with the same thing is one hit, however long it lasts. Bumps between
     karts cost nothing, and do not move whoever has a shield up */
  const steady = r => r.shield > 0 && r.star <= 0, bare = r => open(r) && r.shield <= 0 && r.grace <= 0;
  function spend(r) {
    if (--r.guard > 0) return;
    r.shield = r.guard = 0; r.gold = false; r.grace = K.GUARD_REST;
  }
  /* from: what it was hit by, anything that stays the same while the hit lasts. True if the racer is protected */
  function guard(race, r, from) {
    const same = race.time - r.met.get(from) < K.GUARD_REST;       // not for anything it has not met
    if (r.shield <= 0 && r.grace <= 0 && !same) return false;
    r.met.set(from, race.time);
    if (same || r.shield <= 0) return true;
    fx(race, r.gold ? 'guard' : 'ward', r, r.id, 1);
    if (r.isPlayer) race.events.push('guard');
    spend(r);
    return true;
  }

  /* No control while spinning: the kart slides on along the road. Its heading stays drivable; only the renderer twirls it. */
  function slide(r) {
    const off = wrapAngle(at(r.s).h - r.h);
    r.steer -= clamp(r.steer, -7 * DT, 7 * DT);
    if (Math.abs(off) < 1.5) r.h = wrapAngle(r.h + off * 3 * DT);
    r.vh = wrapAngle(r.vh + wrapAngle(r.h - r.vh) * 6 * DT);
    if (r.v > K.SPIN_SPEED) r.v += (K.SPIN_SPEED - r.v) * 3.5 * DT; else if (r.v < 0) r.v = Math.min(0, r.v + 30 * DT);
    r.hop = Math.max(0, r.hop - DT); r.bump = Math.max(0, r.bump - DT);
    r.spin -= DT;
    if (r.spin <= 0) { r.spin = 0; r.safe = K.SAFE; }
  }

  function move(r) {
    r.x += (Math.sin(r.vh) * r.v + r.kx) * DT;
    r.z += (Math.cos(r.vh) * r.v + r.kz) * DT;
    if (r.kx || r.kz) {
      r.kx -= r.kx * K.KNOCK_FADE * DT; r.kz -= r.kz * K.KNOCK_FADE * DT;
      if (Math.abs(r.kx) + Math.abs(r.kz) < 0.05) r.kx = r.kz = 0;
    }
  }

  function drive(race, r) {
    const { stats, input } = r;
    r.px = r.x; r.pz = r.z; r.py = r.y; r.ph = r.h;
    if (r.spin > 0) { slide(r); move(r); return; }
    r.stun = Math.max(0, r.stun - DT); r.steady = Math.max(0, r.steady - DT); r.safe = Math.max(0, r.safe - DT);
    r.steer += clamp(input.steer - r.steer, -7 * DT, 7 * DT);
    // A person aims backwards by holding the brake: with an item in hand and the gas still down it does not slow the kart, until it is let go
    if (!input.brake || !input.gas || driven(r)) r.aiming = false;
    else if (!r.braking && r.held && !r.riding) r.aiming = true;
    r.braking = input.brake;
    const brake = input.brake && !r.aiming;

    let top = K.TOP * stats.speed;       // the same rule for everyone, person or rival, in every class
    if (r.boost > 0) { r.boost -= DT; top *= r.radiant ? K.SHINE_BOOST : K.BOOST; } else if (r.star > 0) top *= r.radiant ? K.SHINE_TOP : K.STAR_TOP;       // a boost is faster still; the two do not add up
    top *= 1 + K.DRAFT_TOP * r.draft;
    let drag = K.DRAG;
    r.soil = field && !r.leap ? Track.ground(r.s, r.d) : 0;
    if (r.soil && r.star <= 0) { if (r.soil === 2) { top *= K.MUD; drag = K.MUD_DRAG; if (r.isPlayer && !r.muddy && r.v > 18) race.events.push('mud'); } else if (r.boost <= 0) { top *= K.GRASS; drag = K.GRASS_DRAG; } }
    r.muddy = r.soil === 2;
    if (r.wet && r.star <= 0 && r.boost <= 0) { top *= 0.74; drag = 36; }                      // axle-deep in a wave (elements.js)
    const pull = K.PULL * stats.accel * (1 + K.DRAFT_PULL * r.draft) * (r.star > 0 ? K.STAR_PULL : 1);
    if (r.rear && (driven(r) || r.boost <= 0 || input.gas && !input.brake)) r.rear = false;
    if (r.rear) r.v = Math.max(-top, r.v - K.BOOST_LAUNCH * DT);                                  // launched backwards, for whoever reversed over a strip the way it points
    else if (brake && r.boost <= 0) r.v += (r.v > 0 ? -46 : r.v > -13 ? -16 : r.v < -14 ? 24 : 0) * DT;
    else if (r.v > top) r.v = Math.max(top, r.v - drag * DT);
    else if (input.gas || r.boost > 0) r.v = Math.min(top, r.v + (r.v < 0 ? (r.boost > 0 ? K.BOOST_LAUNCH : 50) : (r.boost > 0 ? K.BOOST_PULL : pull * (1.12 - r.v / top))) * DT);
    else r.v -= Math.sign(r.v) * Math.min(Math.abs(r.v), 9 * DT);

    // Drift: hold while turning, release for a boost
    if (!r.drift && input.drift && r.stun <= 0 && Math.abs(r.steer) > K.DRIFT_STEER && r.v > K.DRIFT_MIN) { r.drift = Math.sign(r.steer); r.charge = 0; r.hop = 0.28; if (r.isPlayer) race.events.push('hop'); }
    if (r.drift) {
      r.charge += DT * (r.steer * r.drift >= 0.49 ? K.DRIFT_FULL : K.DRIFT_LOOSE) * (r.slick ? 2 : 1);      // ice charges a drift twice as fast
      if (!input.drift || r.v < K.DRIFT_END) {
        if (input.drift === false && r.charge > K.DRIFT_ONE) { r.boost = Math.max(r.boost, r.charge > K.DRIFT_TWO ? K.BOOST_TWO : K.BOOST_ONE); if (r.isPlayer) race.events.push('boost'); }
        r.drift = 0; r.charge = 0;
      }
    }
    r.hop = Math.max(0, r.hop - DT); r.bump = Math.max(0, r.bump - DT);

    const grip = clamp(Math.abs(r.v) / 12, 0, 1) * Math.sign(r.v), ease = 1 - K.STIFF * clamp((r.v < -14 ? -r.v : r.v) / 60, 0, 1);
    const turn = r.drift ? r.drift * (K.DRIFT_TURN + K.DRIFT_LEAN * r.steer * r.drift) : r.steer * K.TURN;
    r.h = wrapAngle(r.h + (turn * stats.handling * ease * (r.stun > 0 ? K.STUN_STEER : 1) * (r.leap ? K.AIR_STEER : 1) + (r.stun > 0 ? r.yaw : 0)) * grip * DT);
    r.vh = wrapAngle(r.vh + wrapAngle(r.h - r.vh) * (r.drift ? K.SLIDE : K.GRIP) * (r.slick ? 0.3 : 1) * DT);
    move(r);
  }

  /* Where two vehicles are closest, going by their outlines: the way from a to b, and how deep they are into each other.
     Each is a line along its nose with a radius around it. Null if they do not touch */
  const contact = { nx: 0, nz: 0, over: 0, x: 0, z: 0 };
  function touch(a, b) {
    const [ra, la] = a.bike ? K.BODY_BIKE : K.BODY_KART, [rb, lb] = b.bike ? K.BODY_BIKE : K.BODY_KART;
    const dx = b.x - a.x, dz = b.z - a.z, room = ra + rb;
    if (dx * dx + dz * dz >= (room + la + lb) ** 2) return null;
    const ax = Math.sin(a.h), az = Math.cos(a.h), bx = Math.sin(b.h), bz = Math.cos(b.h);
    const dot = ax * bx + az * bz, along = dx * ax + dz * az, back = dx * bx + dz * bz, flat = 1 - dot * dot;
    // t and u: the closest spots on the two lines. Side by side there are many, and the middle of the stretch they share is taken
    let t = flat > 1e-4 ? clamp((along - back * dot) / flat, -la, la) : clamp((Math.max(-la, along - lb) + Math.min(la, along + lb)) / 2, -la, la);
    const u = clamp(t * dot - back, -lb, lb);
    t = clamp(along + u * dot, -la, la);
    let nx = dx + bx * u - ax * t, nz = dz + bz * u - az * t, dist = Math.hypot(nx, nz);
    const over = room - dist;
    if (over <= 0) return null;
    if (dist < 1e-3) { nx = dx; nz = dz; dist = Math.hypot(dx, dz) || 0.01; }      // right through each other: apart by their middles
    contact.nx = nx /= dist; contact.nz = nz /= dist; contact.over = over;
    contact.x = a.x + ax * t + nx * ra; contact.z = a.z + az * t + nz * ra;
    return contact;
  }

  /* How hard a vehicle hits: its weight, and its speed squared. Of a bump, each takes the share that the other one brings,
     so two alike are hit alike, and the heavier or faster one passes more of it on */
  const force = r => r.stats.weight * Math.max(10, Math.abs(r.v)) ** 2;
  const share = (a, b) => clamp(force(b) / (force(a) + force(b)), K.SHARE_MIN, 1 - K.SHARE_MIN);

  function collide(race) {
    const rs = race.racers;
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
      const a = rs[i], b = rs[j];
      if (Math.abs(a.y - b.y) > 3 || !touch(a, b)) continue;     // one road may pass over another
      const { nx, nz, over, x, z } = contact, bowled = (a.star > 0) !== (b.star > 0), wa = bowled ? (a.star > 0 ? 0 : 1) : share(a, b);
      const ga = steady(a), gb = steady(b), sep = bowled || ga === gb ? wa : ga ? 0 : 1;        // a shield is not pushed aside
      a.x -= nx * over * sep; a.z -= nz * over * sep; b.x += nx * over * (1 - sep); b.z += nz * over * (1 - sep);
      if (bowled) {                                                // a star rider is not even slowed down
        const o = a.star > 0 ? b : a, way = o === b ? 1 : -1;
        if (open(o) && !guard(race, o, a === o ? b : a)) {
          knock(o, nx * way * K.STAR_KNOCK, nz * way * K.STAR_KNOCK); spinOut(race, o, a === o ? b.id : a.id, (a === o ? b : a).starUse, (a === o ? b : a).radiant ? 'goldstar' : 'star');
          fx(race, 'bump', { x, y: a.y, z }, o.id, 1);
          if (a.isPlayer || b.isPlayer) race.events.push('bump');
        }
        continue;
      }
      const sa = Math.sin(a.vh), ca = Math.cos(a.vh), sb = Math.sin(b.vh), cb = Math.cos(b.vh);
      const pa = (sa * a.v + a.kx) * nx + (ca * a.v + a.kz) * nz, pb = (sb * b.v + b.kx) * nx + (cb * b.v + b.kz) * nz;
      const closing = Math.min(25, pa - pb);
      if (closing <= 0) continue;
      race.log?.bump(a, b, closing, wa);
      const wb = 1 - wa, solid = closing > K.SOLID, kick = closing * K.KNOCK * 2;
      const na = sa * nx + ca * nz, nb = sb * nx + cb * nz, pass = solid && na * nb > 0 ? 0 : 0.6;      // in line they also pass speed on, except in a solid hit from behind, which would pay off for the one in front
      if (!ga) { a.v -= closing * wa * pass * na * Math.abs(nb); knock(a, -nx * kick * wa, -nz * kick * wa, wa); }
      if (!gb) { b.v += closing * wb * pass * nb * Math.abs(na); knock(b, nx * kick * wb, nz * kick * wb, wb); }
      if (solid) {
        if (!(race.time - a.paid[b.id] < K.HIT_REST)) {            // both pay for it in speed
          a.paid[b.id] = race.time;
          for (const [r, part] of [[a, wa], [b, wb]]) if (r.v > 10 && r.safe <= 0 && !steady(r)) r.v = Math.max(10, r.v - closing * K.HIT * 2 * part);
        }
        const time = K.STUN_MIN + (closing - K.SOLID) * 0.045;
        if (!ga) a.drift = a.charge = 0;
        if (!gb) b.drift = b.charge = 0;
        // each kart's nose is pushed away from the blow
        if (!ga) stun(a, time * 2 * wa, -Math.sign(nx * ca - nz * sa) * K.STUN_YAW);
        if (!gb) stun(b, time * 2 * wb, Math.sign(nx * cb - nz * sb) * K.STUN_YAW);
      }
      const last = a.thumps[b.id];
      if (closing > 2.5 && (!last || race.time - last.time > K.THUMP || closing > last.closing + K.THUMP_MORE)) {
        a.thumps[b.id] = { time: race.time, closing };
        fx(race, 'bump', { x, y: a.y, z }, a.isPlayer ? a.id : b.isPlayer ? b.id : a.id, Math.min(1, closing / 14));
        if (a.isPlayer || b.isPlayer) race.events.push('bump');
      }
      a.bump = b.bump = 0.3;
    }
  }

  /* Some boost strips lie at an angle to the road */
  const onPad = ({ turn, wide = 3.4 }, s, d) => (turn ? Math.abs(d * Math.cos(turn) - s * Math.sin(turn)) < wide && Math.abs(s * Math.cos(turn) + d * Math.sin(turn)) < 3.5 : Math.abs(d) < wide && Math.abs(s) < 3.5);

  function settle(race, r) {
    let p = project(r.x, r.z, r.idx); p.up = !!r.up;
    const wall = sides(p), hi = wall.hi - EDGE, lo = wall.lo + EDGE;
    if (p.d > hi || p.d < lo) {                                  // guardrail
      const side = p.d > hi ? 1 : -1, w = point(p.s, side > 0 ? hi : lo); w.h += side > 0 ? wall.ht : wall.lt;
      const along = wrapAngle(r.vh - w.h), into = Math.sin(along) * side * Math.sign(r.v || 1);
      const nx = Math.cos(w.h) * side, nz = -Math.sin(w.h) * side, out = r.kx * nx + r.kz * nz;   // n points out of the road
      r.x = w.x; r.z = w.z;
      if (out > 0) { r.kx -= nx * out * 1.4; r.kz -= nz * out * 1.4; }
      const steep = into > K.RAIL_STEEP && Math.abs(r.v) > 20 && !r.help && r.spin <= 0;
      if (steep) {                                               // head-first into the rail: thrown back and dazed
        const hit = into * Math.abs(r.v);
        knock(r, -nx * hit * 0.2, -nz * hit * 0.2);
        stun(r, K.STUN_MIN + (hit - 10) * 0.012, 0);
        if (!r.bump) fx(race, 'bump', r, r.id, Math.min(1, hit / 40));
      }
      if (r.help) r.v *= 0.97;
      else if (into > 0) {
        if (r.isPlayer && into > 0.22 && Math.abs(r.v) > 12 && !r.bump) { race.events.push('bump'); r.bump = 0.3; }
        r.v *= 1 - Math.min(0.5, into * into * 0.75);
        const flat = Math.cos(along) >= 0 ? w.h : w.h + Math.PI;
        r.vh = flat;
        r.h = wrapAngle(r.h + wrapAngle(flat - r.h) * 0.12);
      }
      if (Math.abs(r.v) > 24) r.v -= 20 * DT * Math.sign(r.v);
      // Leaning on the rail (not just brushing it) kills a boost and holds the speed right down
      r.rail = Math.min(K.RAIL_GRACE * 2, r.rail + DT);
      if (r.rail > K.RAIL_GRACE) { r.boost = 0; if (r.v > K.RAIL_TOP) r.v = Math.max(K.RAIL_TOP, r.v - 90 * DT); }
      if (r.drift && (into > 0.3 || r.rail > K.RAIL_GRACE)) { r.drift = 0; r.charge = 0; }
      p = project(r.x, r.z, p.i);
      if (Track.shelf && !r.up && p.y - r.y > 3) p.y -= Track.shelf.high;
    } else r.rail = Math.max(0, r.rail - DT * 0.5);
    /* Lap counting: progress is the signed distance actually covered along the course. Reversing over
       the line takes distance away, so it has to be driven again before a lap can count. */
    const before = r.progress, raw = p.s - mod(before, L);
    const step = raw > L / 2 ? raw - L : raw < -L / 2 ? raw + L : raw;
    r.progress = before + step;
    r.idx = p.i; r.s = p.s; r.d = p.d;
    /* Taken fast, a knoll throws the kart up a little, which is only for show. Off the end of a ramp it really flies: r.high is how far its wheels
       are off the ground, and until it is down again it can hardly be steered and nothing down there touches it */
    if (field && field.along(p.s) < 1) {
      for (const m of field.ramps) { const lip = m.s + m.long; if (step > 0 && step < 3 && p.s > lip && p.s - step <= lip && Math.abs(p.d - m.d) < m.wide && Math.abs(r.v) > 8) { r.vy = r.v * Math.cos(r.vh - at(p.s).h) * m.high / m.long; r.y = p.y + m.high; r.leap = true; if (r.isPlayer) race.events.push('hop'); } }
      if (!r.leap) r.vy = (p.y - r.y) / DT > r.vy - K.FALLING * DT ? Math.min(12, (p.y - r.y) / DT) : r.vy - K.FALLING * DT; else r.vy -= K.FALLING * DT;
      r.y = Math.max(p.y, r.y + r.vy * DT); if (!r.leap && r.y - p.y > 2) { r.y = p.y + 2; r.vy = Math.min(r.vy, 0); }
      if (r.leap && r.y <= p.y) { r.leap = false; fx(race, 'thud', r, r.id, 1); }
      r.high = r.y - p.y;
    } else { r.high = 0; r.leap = false; if (!Elements.air(r, p)) { r.y = p.y; r.vy = 0; } }
    if (Track.rules) Track.rules.settle(race, r, p);
    const laps = clamp(Math.floor(r.progress / L), 0, race.laps);
    if (laps > r.laps) {
      r.laps = laps;
      if (r.isPlayer) race.events.push('lap');
      if (laps === race.laps && r.finishTime == null) r.finishTime = race.time + DT * clamp((race.laps * L - before) / step, 0, 1);
    }
    if (r.spin <= 0) for (const q of pads) if (Math.abs(p.s - q.s) < 5 && onPad(q, p.s - q.s, p.d - q.d)) {
      if (r.boost < 0.9 && r.isPlayer) race.events.push('boost');
      r.boost = Math.max(r.boost, 1);
      r.rear = r.v < 0 && Math.cos(r.h - at(p.s).h - (q.turn || 0)) < 0;      // a strip launches along its arrows, also a kart that reverses onto it
    }
    // A rival facing backwards for a while slows down and swings round. A person only gets the message and may drive where they like
    if (r.wrong > 1.2 && driven(r)) r.help = true;
    if (r.help) {
      const back = wrapAngle(at(r.s).h - r.h);
      if (Math.abs(back) < 0.5 || r.v < 0) r.help = false;
      else { r.h = wrapAngle(r.h + Math.sign(back) * 3 * DT); if (r.v > 14) r.v -= 60 * DT; }
    }
    r.wrong = r.v > 4 && Math.cos(r.vh - at(r.s).h) < -0.25 ? r.wrong + DT : 0;
  }

  /* Floating boxes: anyone can pop one, but only empty hands get something out of it */
  function pickup(race, r) {
    if (r.roll > 0 && (r.roll -= DT) <= 0) {
      r.roll = 0; r.held = draw(race, r); race.log?.got(r);
      if (r.isPlayer) race.events.push('item');
    }
    for (let k = 0; k < K.ROWS.length; k++) {
      if (Math.abs(r.s - K.ROWS[k]) > 6) continue;
      for (let n = FIRST[k]; n < FIRST[k + 1]; n++) {
        const b = race.boxes[n], dx = b.x - r.x, dz = b.z - r.z;
        if (b.wait > 0 || dx * dx + dz * dz > K.BOX_R * K.BOX_R) continue;
        b.wait = K.BOX_WAIT;
        fx(race, 'boxpop', b, r.id, 1);
        if (!r.held && r.roll <= 0) { r.roll = K.ROLL; r.lucky = standings(race).indexOf(r) + 1; if (r.isPlayer) race.events.push('box'); }
      }
      return;
    }
  }

  /* The item button acts on the press. backward() decides which way. */
  /* Where a red rocket thrown now would come down: straight along the nose (or tail), at the farthest spot in range that is
     still on the road. In a bend it can cut the corner; facing the rail it drops beside it. Behind, it always goes the full distance. */
  function aim(r, back) {
    const way = back ? -1 : 1, sin = Math.sin(r.h) * way, cos = Math.cos(r.h) * way, far = back ? K.ARC_BACK : K.ARC_FAR;
    let hint = r.idx, land = null;
    for (let t = K.ROCKET_START; t <= far; t += 3.5) {
      const x = r.x + sin * t, z = r.z + cos * t, p = project(x, z, hint);
      hint = p.i;
      const w = sides(p), in_ = HALF - K.ARC_D; if (back || p.d <= w.hi - in_ && p.d >= w.lo + in_ || t < K.ARC_NEAR) land = p;
    }
    const w = sides(land), d = clamp(land.d, w.lo + HALF - K.ARC_D, w.hi - HALF + K.ARC_D), q = point(land.s, d);
    return { x: q.x, z: q.z, y: land.y, s: land.s, d, idx: land.i };
  }
  const airtime = (far, back) => Math.max(0.3, far / (back ? K.ARC_BACK_SPEED : K.ARC_SPEED)) + (back ? K.BACK_DELAY : 0);
  /* The red rocket: up at 30 degrees, over karts and rails, down on its landing spot. Nothing touches it on the way.
     Thrown behind, it climbs steeply and takes that much longer to come down. */
  function lob(race, r, back) {
    const to = aim(r, back), way = back ? -1 : 1, x = r.x + Math.sin(r.h) * K.ROCKET_START * way, z = r.z + Math.cos(r.h) * K.ROCKET_START * way;
    const far = Math.hypot(to.x - x, to.z - z), fly = airtime(far, back);
    return {
      id: race.nextItem++, use: race.nextUse++, kind: 'lob', x, z, y: r.y, h: Math.atan2(to.x - x, to.z - z), vx: (to.x - x) / fly, vz: (to.z - z) / fly, air: 0.6, age: 0, owner: r.id,
      life: Infinity, fly, idx: to.idx, s: to.s, d: to.d, ox: x, oz: z, hush: 0, from: { x, y: r.y, z, s: r.s, d: r.d }, to, high: back ? K.BACK_HIGH : far * Math.tan(K.ARC),       // s, d: where it will land
    };
  }
  /* Everyone inside the blast spins, the thrower of a red rocket included; bananas there are blown away */
  function blast(race, it) {
    const ball = it.kind === 'ball', reach = ball ? K.BALL_BLAST : K.BLAST, p = race.player;
    fx(race, ball ? 'ballblast' : 'blast', it, -1, 1);
    if (p && Math.abs(p.x - it.x) + Math.abs(p.z - it.z) < 110) race.events.push('boom');
    race.items = race.items.filter(o => o !== it);
    const fire = { x: it.x, y: it.y, z: it.z, s: it.s, d: it.d, reach, ball, owner: it.owner, use: it.use, blast: K.FIRE, left: K.NAPALM };
    scorch(race, fire);
    if (ball) return;
    race.fires.push(fire);
    if (p && Math.abs(p.x - it.x) + Math.abs(p.z - it.z) < 90) race.events.push('burn');
  }
  function runFires(race) {
    for (const f of race.fires) {
      f.left -= DT;
      if (f.blast > 0) { f.blast -= DT; scorch(race, f); }
      for (const r of race.racers) if (r.high < 1.2 && Math.abs(r.y - f.y) < 4 && Math.hypot(r.x - f.x, r.z - f.z) < K.NAPALM_R + K.NAPALM_IN) spinOut(race, r, f.owner, f.use, 'lob');
    }
    race.fires = race.fires.filter(f => f.left > 0);
  }
  /* For the drivers: burning patches, and those of red rockets still in the air, that r would find burning when it gets there.
     gap: metres to the middle, in: seconds until its edge. Nothing if it is protected for long enough */
  function burning(race, r) {
    const list = [], v = Math.max(12, r.v), look = (o, from, to) => {
      const g = mod(o.s - r.s, L), gap = g > L / 2 ? g - L : g, start = Math.max(0, gap - K.NAPALM_R - K.NAPALM_IN) / v, end = (gap + K.NAPALM_R + K.NAPALM_IN) / v;
      if (end < Math.max(0, from) || start > to + 0.15 || Math.max(r.star, r.safe) > Math.min(end, to)) return;
      list.push({ gap, s: o.s, d: o.d, in: start });
    };
    for (const f of race.fires) look(f, 0, f.left);
    for (const it of race.items) if (it.kind === 'lob') look(it, it.fly - it.age, it.fly - it.age + K.NAPALM);
    return list;
  }
  /* Whatever is inside the blast now. A kart is caught as soon as any part of it is in the circle */
  function scorch(race, it) {
    const { ball, reach } = it;
    for (const r of race.racers) {
      const dx = r.x - it.x, dz = r.z - it.z, dist = Math.hypot(dx, dz) || 0.01, own = r.id === it.owner;
      if (Math.abs(r.y - it.y) > 6 || dist > reach + RADIUS || own && ball) continue;
      if (bare(r)) knock(r, dx / dist * 6, dz / dist * 6);
      spinOut(race, r, it.owner, it.use, ball ? 'ball' : 'lob');
    }
    if (race.traffic.length) for (const car of Traffic.within(race, it, reach)) wreck(race, car);
    race.items = race.items.filter(o => {
      if (o.kind !== 'banana' || o.air > K.LOW || Math.hypot(o.x - it.x, o.z - it.z) > reach) return true;
      fx(race, 'splat', o, -1, 1);
      return false;
    });
  }
  function wreck(race, car) {
    if (car.cow) { startle(race, car); return; }
    car.toss = K.WRECK; car.wreck = true;
    fx(race, 'wreck', car, -1, 1);
    const p = race.player;
    if (p && Math.abs(p.x - car.x) + Math.abs(p.z - car.z) < 110) race.events.push('boom');
  }
  /* Nothing ever harms a cow. It jumps, high enough for anything to pass underneath, and walks on */
  function startle(race, cow) {
    cow.hop = Highway.HOP; if (cow.kind !== 'cow') return;
    const p = race.player;
    if (p && Math.abs(p.x - cow.x) + Math.abs(p.z - cow.z) < 90) race.events.push(cow.voice || 'moo');
  }
  /* Something that explodes where it comes down: anybody with a shield inside the blast sends it back instead */
  function land(race, it) {
    const reach = (it.kind === 'ball' ? K.BALL_BLAST : K.BLAST) + RADIUS;
    const guard = race.racers.find(r => r.shield > 0 && r.id !== it.owner && Math.hypot(r.x - it.x, r.z - it.z) <= reach);
    if (guard) reflect(race, it, guard); else blast(race, it);
  }
  function runLobs(race) {
    for (const it of race.items.filter(o => o.kind === 'lob')) {
      const { from, to } = it, u = Math.min(1, (it.age += DT) / it.fly);
      it.x = from.x + (to.x - from.x) * u; it.z = from.z + (to.z - from.z) * u; it.y = from.y + (to.y - from.y) * u;
      it.air = 0.6 * (1 - u) + it.high * u * (1 - u);
      if (u === 1) land(race, it);
    }
  }

  /* A shield turns a projectile round. From then on it counts as thrown by whoever holds the shield */
  function reflect(race, it, r) {
    const thrower = race.racers[it.owner], by = it.owner;
    fx(race, 'reflect', { x: (r.x + it.x) / 2, y: r.y, z: (r.z + it.z) / 2 }, r.id, 1);
    if (r.isPlayer || thrower.isPlayer) race.events.push('reflect');
    spend(r);
    it.owner = r.id; it.use = race.nextUse++; race.log?.blocked(r, it.kind, by, it.use); it.age = 0; it.ox = it.x; it.oz = it.z;
    if (it.kind === 'lob') { lobBack(it, r, thrower); return; }
    it.h = wrapAngle(it.h + Math.PI);
    let speed = K.ROCKET;
    if (it.kind === 'ball') { speed = Math.max(K.BALL_BACK, Math.hypot(it.vx, it.vz), r.v * Math.cos(it.h - r.vh) + K.BALL_AHEAD); hop(it, 0, it.air); }     // three new hops, and always faster than the kart
    else it.life = Math.max(it.life, 2.5);
    it.vx = Math.sin(it.h) * speed; it.vz = Math.cos(it.h) * speed;
  }
  /* A red rocket flies back towards the spot it was thrown from: onto its thrower if they are still on that side, never onto the shield */
  function lobBack(it, r, thrower) {
    const gap = s => { const g = mod(s - r.s, L); return g > L / 2 ? g - L : g; }, fly = K.RETURN_FLY, own = r.v * fly;
    const side = gap(it.from.s) < 0 ? -1 : 1, chase = gap(thrower.s) + thrower.v * fly, hunted = chase * side > 0 && Math.abs(chase) < K.ARC_FAR;
    let g = hunted ? chase : gap(it.from.s);
    g = clamp(g, -K.ARC_FAR, K.ARC_FAR);
    if ((g - own) * side < K.RETURN_ROOM) g = own + side * K.RETURN_ROOM;
    const c = at(r.s + g), want = hunted ? thrower.d : it.from.d, w = sides({ i: c.i, s: mod(r.s + g, L), d: want, half: c.half }), in_ = HALF - K.ARC_D, d = clamp(want, w.lo + in_, w.hi - in_), q = point(r.s + g, d), s = mod(r.s + g, L), { x, y, z } = it, far = Math.hypot(q.x - x, q.z - z);
    Object.assign(it, {
      from: { x, y, z, s: it.s, d: it.d }, to: { x: q.x, y: q.y, z: q.z, s, d, idx: q.i }, s, d, idx: q.i, fly, high: Math.max(6, far * Math.tan(K.ARC)),
      h: Math.atan2(q.x - x, q.z - z), vx: (q.x - x) / fly, vz: (q.z - z) / fly, air: 0.6,
    });
  }

  /* Cannonballs: an arc out of the barrel and two bounces; the third time they touch the road they explode */
  function hop(it, n, lift) { it.hop = n; it.t = 0; it.lift = lift; [it.fly, it.high] = K.HOPS[n]; }
  function fire(race, r, back) {
    const way = back ? -1 : 1, sin = Math.sin(r.h), cos = Math.cos(r.h), h = back ? wrapAngle(r.h + Math.PI) : r.h;
    const speed = back ? K.BALL_BACK : Math.max(0, r.v) + K.BALL_AHEAD, x = r.x + sin * 1.6 * way - cos * K.BALL_SIDE, z = r.z + cos * 1.6 * way + sin * K.BALL_SIDE;
    const it = { id: race.nextItem++, use: r.use, kind: 'ball', x, y: r.y, z, h, vx: Math.sin(h) * speed, vz: Math.cos(h) * speed, air: K.BALL_AIR, age: 0, owner: r.id, life: Infinity, idx: r.idx, s: 0, d: 0, ox: x, oz: z, hush: 0 };
    hop(it, 0, K.BALL_AIR); place(it, K.ROCKET_D);
    race.items.push(it);
    fx(race, 'shoot', { x, y: r.y, z }, r.id, 1);
    if (r.isPlayer) race.events.push('shoot');
  }
  function runBalls(race) {
    for (const it of race.items.filter(o => o.kind === 'ball')) {
      it.age += DT; it.hush -= DT; it.ox = it.x; it.oz = it.z;
      it.x += it.vx * DT; it.z += it.vz * DT;
      ricochet(race, it);
      const u = Math.min(1, (it.t += DT) / it.fly);
      it.air = it.lift * (1 - u) + 4 * it.high * u * (1 - u);
      const hit = it.air < K.BALL_LOW && touched(race, it, K.BALL_R, true, K.BALL_BIKE);
      if (hit) { if (hit.shield > 0) reflect(race, it, hit); else blast(race, it); continue; }
      if (it.air < 2.6 && race.traffic.length && Traffic.touching(race, it, 0.6)) { blast(race, it); continue; }
      if (u < 1) continue;
      if (it.hop + 1 === K.HOPS.length) { land(race, it); continue; }
      hop(it, it.hop + 1, 0); it.vx *= K.BALL_KEEP; it.vz *= K.BALL_KEEP;
      fx(race, 'thud', it, -1, 1);
    }
  }

  /* Star, shield and cannon run out by themselves, spinning or not */
  function timers(r) {
    r.star = Math.max(0, r.star - DT); r.shield = Math.max(0, r.shield - DT); r.grace = Math.max(0, r.grace - DT); r.reload = Math.max(0, r.reload - DT);
    if (r.riding && r.star <= 0) { r.riding = r.radiant = false; r.pushes = 0; r.held = null; }      // run out, or fallen off the road
    if (r.shield <= 0) { r.gold = false; r.guard = 0; }
    if (r.cannon > 0 && (r.cannon -= DT) <= 0) { r.cannon = r.shots = 0; r.held = null; }
    if (r.whirl > 0) r.whirl -= DT;
  }
  /* Items worked by the racer rather than thrown. True if the press has been dealt with */
  function activate(race, r, back) {
    const kind = r.held;
    if (kind === 'cannon' && r.cannon > 0) {
      if (r.reload > 0) return true;
      fire(race, r, back); r.reload = K.RELOAD;
      if (--r.shots <= 0) { r.cannon = r.shots = 0; r.held = null; }
    } else if (r.riding) {                                         // a star stays in hand while it lasts, and a press is a boost: always with a golden one, three times with a rainbow one
      if (r.reload > 0 || r.pushes <= 0) return true;
      r.pushes--;
      if (r.radiant) { r.boost = Math.max(r.boost, K.SHINE_PUSH); r.reload = K.SHINE_REST; } else { r.boost = Math.max(r.boost, 0) + K.STAR_PUSH; r.reload = K.STAR_REST; }
      fx(race, r.radiant ? 'surge' : 'push', r, r.id, 1); if (r.isPlayer) race.events.push('surge');
    } else {
      if (kind === 'cannon') { r.cannon = K.CANNON; r.shots = K.SHOTS; r.reload = K.RELOAD; r.use = race.nextUse++; }
      else if (kind === 'star') { r.star = K.STAR; r.riding = true; r.pushes = K.STAR_BOOSTS; r.reload = K.STAR_REST; r.starUse = race.nextUse++; r.stun = 0; }
      else if (kind === 'goldstar') { r.star = K.SHINE; r.riding = r.radiant = true; r.pushes = Infinity; r.boost = Math.max(r.boost, K.SHINE_PUSH); r.reload = K.SHINE_REST; r.starUse = race.nextUse++; r.stun = 0; }
      else if (kind === 'golden') { r.shield = K.SHIELD; r.gold = true; r.guard = K.GUARD[1]; r.met.clear(); r.held = null; }
      else if (kind === 'shield') { r.shield = K.SHIELD; r.guard = Math.max(r.guard, K.GUARD[0]); r.met.clear(); r.held = null; }      // on top of a golden shield it only gives that more time
      else return false;
      race.log?.used(r, kind, kind === 'star' || kind === 'goldstar' ? r.starUse : kind === 'cannon' ? r.use : 0);
      fx(race, kind, r, r.id, 1);
      if (r.isPlayer) race.events.push(kind);
    }
    if (kind === 'cannon' && !r.braking && r.input.brake) r.braking = r.aiming = true;     // aiming backwards is not braking
    return true;
  }

  /* Bananas circling a driver. peels: which of the two are left, one bit each */
  const turned = (race, r) => race.time * K.WHIRL_TURN + r.id * 0.9;
  function peelAt(race, r, n, ago = 0) { const a = turned(race, r) - ago * K.WHIRL_TURN + n * Math.PI; return { x: (ago ? r.px : r.x) + Math.sin(a) * K.WHIRL_R, z: (ago ? r.pz : r.z) + Math.cos(a) * K.WHIRL_R }; }
  function drop(race, r, n, at) {                                  // one is gone
    r.peels &= ~(1 << n); if (at) fx(race, 'splat', { ...at, y: r.y }, r.id, 1);
    if (!r.peels) { r.whirl = 0; r.held = null; }
  }
  /* Is a peel, moving through this tick, against the outline of o? */
  function brushes(it, o) {
    const [wide, long] = o.bike ? K.BODY_BIKE : K.BODY_KART, x = it.x - o.x, z = it.z - o.z, sin = Math.sin(o.h), cos = Math.cos(o.h), t = clamp(x * sin + z * cos, -long, long);
    return Math.hypot(x - sin * t, z - cos * t) < wide + K.PEEL_R;
  }
  /* What the circling ones run into: shots and bananas are destroyed, drivers spin, and the peel is used up. Runs before the shots do, so a peel in the way stops one */
  function whirl(race) {
    for (const r of race.racers) {
      if (!r.peels) continue;
      if (r.whirl <= 0) { for (const n of [0, 1]) if (r.peels >> n & 1) drop(race, r, n, peelAt(race, r, n)); continue; }
      for (const n of [0, 1]) {
        if (!(r.peels >> n & 1)) continue;
        const now = peelAt(race, r, n), was = peelAt(race, r, n, DT), it = { x: now.x, z: now.z, ox: was.x, oz: was.z };
        const shot = race.items.find(o => Math.abs(o.x - it.x) < 5 && Math.abs(o.z - it.z) < 5 && Math.abs(o.y - r.y) < 2.5 && o.air < SHOT_LOW[o.kind] && !(o.owner === r.id && o.age < K.LOB_GRACE)
          && passed(it, o.ox, o.oz, o.x, o.z) < (K.PEEL_R + SHOT_R[o.kind]) ** 2);
        if (shot) {
          race.items.splice(race.items.indexOf(shot), 1); race.log?.blocked(r, shot.kind, shot.owner, 0);
          if (shot.kind === 'banana') fx(race, 'splat', shot, -1, 1); else boom(race, shot, r.id);
          drop(race, r, n, now); continue;
        }
        for (const o of race.racers) {
          if (o === r || Math.abs(o.x - now.x) > 6 || Math.abs(o.z - now.z) > 6 || Math.abs(o.y - r.y) > 2.5) continue;
          const other = [0, 1].find(m => { if (!(o.peels >> m & 1)) return false; const q = peelAt(race, o, m); return Math.hypot(q.x - now.x, q.z - now.z) < 2 * K.PEEL_R; });
          if (other !== undefined) { drop(race, o, other, now); drop(race, r, n, now); break; }
          if (o.spin > 0 || o.safe > 0 || o.fly || !brushes(it, o)) continue;       // nothing is wasted on somebody who is spinning already
          drop(race, r, n, now); spinOut(race, o, r.id, r.whirlUse, 'whirl');
          break;
        }
      }
    }
  }
  const SHOT_R = { rocket: 0.5, ball: 0.52, lob: 0.5, banana: 0.6 }, SHOT_LOW = { rocket: 9, ball: 1.4, lob: 1.4, banana: K.LOW };       // how big shots are, and how low they have to be

  function useItem(race, r) {
    const press = r.input.item && !r.pressed;
    r.pressed = r.input.item;
    if (!press || !r.held || r.spin > 0) return;
    const bunch = r.held === 'bananas'; if (bunch && r.reload > 0) return;
    const kind = bunch ? 'banana' : r.held, back = backward(r), rocket = kind === 'rocket', way = back ? -1 : 1;
    if (activate(race, r, back)) return;
    if (kind === 'lob') { race.items.push(lob(race, r, back)); thrown(race, r); return; }
    const sin = Math.sin(r.h), cos = Math.cos(r.h), ahead = (rocket ? K.ROCKET_START : 1.8) * way;
    const it = {
      id: race.nextItem++, use: race.nextUse++, kind, x: r.x + sin * ahead, y: r.y, z: r.z + cos * ahead, h: back ? wrapAngle(r.h + Math.PI) : r.h, vx: 0, vz: 0,
      air: rocket ? 0.6 : 1, age: 0, owner: r.id, life: rocket ? K.ROCKET_LIFE : Infinity, fly: 0, idx: r.idx, s: 0, d: 0, ox: 0, oz: 0, hush: 0,
    };
    // Rockets have one speed over the ground; a banana leaves with the kart's speed added, so it always lands well ahead
    let speed = K.ROCKET;
    if (!rocket) { it.fly = back ? K.DROP : K.LOB; speed = back ? (K.DROP_BACK - 1.8) / K.DROP : Math.max(0, r.v) + (K.LOB_AHEAD - 1.8) / K.LOB; }
    it.vx = Math.sin(it.h) * speed; it.vz = Math.cos(it.h) * speed;
    place(it, rocket ? K.ROCKET_D : K.BANANA_D);
    it.ox = it.x; it.oz = it.z;
    if (!rocket) {
      let n = 0, old = -1;
      for (let k = race.items.length - 1; k >= 0; k--) if (race.items[k].kind === 'banana') { n++; old = k; }
      if (n >= K.BANANA_CAP) race.items.splice(old, 1);
    }
    race.items.push(it);
    thrown(race, r);
  }
  function thrown(race, r) {
    race.log?.used(r, r.held, race.items[race.items.length - 1].use);
    if (r.held === 'bananas') {
      r.reload = K.WHIRL_REST;
      if (!r.peels) { r.peels = 3; r.whirl = K.WHIRL; r.whirlUse = race.nextUse++; }
      else { const it = race.items[race.items.length - 1], far = n => { const p = peelAt(race, r, n); return Math.hypot(p.x - it.x, p.z - it.z); }; drop(race, r, r.peels === 3 ? far(0) < far(1) ? 0 : 1 : r.peels - 1); }      // the one nearer to where it goes
    } else r.held = null;
    if (!r.braking && r.input.brake) r.braking = r.aiming = true;
    fx(race, 'throw', race.items[race.items.length - 1], r.id, 1);
    if (r.isPlayer) race.events.push('throw');
  }

  /* A boulder does not jump aside or stop for anybody but a rainbow rider: whoever it meets is pushed out of its way, and spins */
  function boulder(race, r, { car, nx, nz, deep }) {
    if (r.star > 0) { startle(race, car); fx(race, 'bump', r, r.id, 1); if (r.isPlayer) race.events.push('bump'); return; }
    r.x += nx * deep; r.z += nz * deep;
    if (!open(r) || guard(race, r, car)) return;
    knock(r, nx * 5 + car.vx * 0.6, nz * 5 + car.vz * 0.6);
    fx(race, 'bump', { x: r.x - nx * RADIUS, y: r.y, z: r.z - nz * RADIUS }, r.id, 1);
    if (r.isPlayer) race.events.push('bump');
    spinOut(race, r, -1, 0, 'boulder'); r.v = Math.min(r.v, 22);
  }

  /* Driving into a car or lorry on the highway: a spin, and a shove off to the side so nobody ends up stuck behind it.
     The spinning and the just recovered are only nudged along its side */
  function crash(race, r) {
    const t = Traffic.touching(race, r, RADIUS, r.bike ? K.BODY_BIKE : K.BODY_KART); if (!t) return;
    if (t.car.round) { boulder(race, r, t); return; }
    if (t.car.cow) {                                               // the kart spins on underneath
      if (r.high > 1.2) return;                                    // clean over it
      startle(race, t.car);
      if (t.car.soft) { r.v *= r.star > 0 || r.boost > 0 ? 0.95 : 0.75; fx(race, 'bump', r, r.id, 0.5); if (r.isPlayer) race.events.push('bump'); return; }
      if (!open(r) || guard(race, r, t.car)) return;
      fx(race, 'bump', { x: r.x - t.nx * RADIUS, y: r.y, z: r.z - t.nz * RADIUS }, r.id, 1);
      if (r.isPlayer) race.events.push('bump');
      spinOut(race, r, -1, 0, 'cow'); r.v = Math.min(r.v, 22);
      return;
    }
    if (r.isPlayer) Traffic.honk(race, t.car, true);
    if (r.star > 0) { t.car.toss = K.TOSS; t.car.wreck = false; fx(race, 'bump', r, r.id, 1); if (r.isPlayer) race.events.push('bump'); return; }      // rainbow riders send it flying
    const { car, nx, nz, deep, side } = t, cos = Math.cos(car.h), sin = Math.sin(car.h);
    r.x += nx * deep; r.z += nz * deep;
    if (r.spin <= 0 && r.safe <= 0 && guard(race, r, car)) { r.x += cos * side * K.GUARD_SLIDE * DT; r.z -= sin * side * K.GUARD_SLIDE * DT; return; }      // glances off along its side at full speed
    const into = -((Math.sin(r.vh) * r.v + r.kx - car.vx) * nx + (Math.cos(r.vh) * r.v + r.kz - car.vz) * nz);
    if (r.spin <= 0 && r.safe <= 0) {
      knock(r, nx * 5 + cos * side * 7, nz * 5 - sin * side * 7);
      fx(race, 'bump', { x: r.x - nx * RADIUS, y: r.y, z: r.z - nz * RADIUS }, r.id, 1);
      if (r.isPlayer) race.events.push('bump');
      spinOut(race, r, -1, 0, 'traffic');
      if (into > 0) r.v = Math.min(r.v, 12);
    } else {
      r.x += cos * side * 5 * DT; r.z -= sin * side * 5 * DT;
      if (into > 0 && r.v > 12) r.v = Math.max(12, r.v - 90 * DT);
    }
  }

  /* Put an item on the road where it is now. Beyond the limit it is set back on it; returns the side it touched, or 0.
     Limits are given for a road of the usual width, and move with the rails where it is narrower or wider. */
  function place(it, usual) {
    const p = project(it.x, it.z, it.idx), wall = sides(p), hi = wall.hi - (HALF - usual), lo = wall.lo + (HALF - usual), side = p.d > hi ? 1 : p.d < lo ? -1 : 0;
    it.idx = p.i; it.s = p.s; it.d = p.d; it.y = p.y;
    it.turn = side > 0 ? wall.ht : wall.lt;
    if (side) { it.d = side > 0 ? hi : lo; const w = point(p.s, it.d); it.x = w.x; it.z = w.z; }
    return side;
  }
  /* Closest the two came during this tick, squared */
  function passed(it, ax, az, bx, bz) {
    const x = it.ox - ax, z = it.oz - az, ux = it.x - bx - x, uz = it.z - bz - z, u = ux * ux + uz * uz;
    const f = u > 0 ? clamp(-(x * ux + z * uz) / u, 0, 1) : 0, cx = x + ux * f, cz = z + uz * f;
    return cx * cx + cz * cz;
  }
  /* The first racer this item ran into during the tick. A raised shield is wider than the kart. `bike` is the reach on the slim
     vehicles; items that have one also follow the length of the vehicle, a rocket goes by its middle alone */
  function touched(race, it, R, mine, bike) {
    let hit = null, best = 1;
    for (const r of race.racers) {
      if (mine && r.id === it.owner || r.leap && r.high > 1.2 && it.kind === 'banana') continue;
      if (Math.abs(r.x - it.x) > 6 || Math.abs(r.z - it.z) > 6 || Math.abs(r.y - it.y) > 5) continue;
      const guard = it.kind !== 'banana' && r.shield > 0, wide = guard ? K.SHIELD_R : r.bike && bike || R;
      let near = passed(it, r.px, r.pz, r.x, r.z);
      if (bike && !guard) for (const end of [K.LONG, -K.LONG]) {
        const a = Math.sin(r.h) * end, b = Math.cos(r.h) * end;
        near = Math.min(near, passed(it, r.px + a, r.pz + b, r.x + a, r.z + b));
      }
      const q = near / (wide * wide);
      if (q < best) { best = q; hit = r; }
    }
    return hit;
  }
  /* Keep it on the road: rockets and cannonballs glance off the guardrails */
  function ricochet(race, it) {
    const side = place(it, K.ROCKET_D);
    if (!side) return;
    const c = at(it.s).h + it.turn, along = wrapAngle(it.h - c), speed = Math.hypot(it.vx, it.vz);
    if (Math.sin(along) * side <= 0) return;
    it.h = wrapAngle(c - along); it.vx = Math.sin(it.h) * speed; it.vz = Math.cos(it.h) * speed;
    if (it.hush <= 0) { fx(race, 'bounce', it, -1, Math.abs(Math.sin(along))); it.hush = 0.12; }
  }
  function boom(race, it, id) {
    fx(race, 'boom', it, id, 1);
    const p = race.player;
    if (p && (p.id === id || p.id === it.owner || Math.abs(p.x - it.x) + Math.abs(p.z - it.z) < 60)) race.events.push('boom');
  }

  function runItems(race) {
    const { items } = race;
    for (let k = 0; k < items.length; k++) {
      const it = items[k], rocket = it.kind === 'rocket';
      if (it.kind === 'lob' || it.kind === 'ball') continue;
      it.age += DT; it.ox = it.x; it.oz = it.z;
      if (rocket) {
        it.life -= DT; it.hush -= DT;
        if (it.life <= 0) { fx(race, 'fizzle', it, -1, 1); items.splice(k--, 1); continue; }
        it.x += it.vx * DT; it.z += it.vz * DT;
        ricochet(race, it);
      } else if (it.air > 0) {                          // in the air; after landing it never moves again
        const u = Math.min(1, it.age / it.fly);
        it.x += it.vx * DT; it.z += it.vz * DT;
        place(it, K.BANANA_D);
        it.air = 1 - u + (it.fly === K.LOB ? 4 * K.LOB_HIGH * u * (1 - u) : 0);
        if (u === 1) it.vx = it.vz = 0;
        if (it.air > K.FALL) continue;
      }
      const R = rocket ? K.ROCKET_R : K.BANANA_R, mine = it.age < it.fly + (it.fly === K.LOB ? K.LOB_GRACE : K.OWN_GRACE);     // time to drive past your own lob
      const falling = !rocket && it.air > K.LOW;                    // a banana still coming down reaches less far than one on the road
      const hit = falling ? touched(race, it, K.FALL_R, mine, K.FALL_BIKE) : touched(race, it, R, mine, rocket ? 0 : K.BANANA_BIKE);
      if (hit && rocket && hit.shield > 0) { reflect(race, it, hit); continue; }
      if (hit) {
        items.splice(k--, 1);
        if (rocket) { if (bare(hit)) knock(hit, it.vx * 0.07, it.vz * 0.07); boom(race, it, hit.id); } else fx(race, 'splat', it, hit.id, 1);
        spinOut(race, hit, it.owner, it.use, it.kind);
        continue;
      }
      const car = rocket && race.traffic.length && Traffic.touching(race, it, 0.6)?.car;
      if (car) { boom(race, it, -1); wreck(race, car); items.splice(k--, 1); continue; }
      if (rocket) for (let j = 0; j < items.length; j++) {
        const o = items[j];
        if (o.kind !== 'banana' || o.air > K.LOW || passed(it, o.x, o.z, o.x, o.z) > R * R) continue;
        boom(race, it, -1); fx(race, 'splat', o, -1, 1);
        items.splice(Math.max(j, k), 1); items.splice(Math.min(j, k), 1);
        k -= j < k ? 2 : 1;
        break;
      }
    }
  }

  /* The scoreboard as things stand */
  const board = race => standings(race).map((r, i) => ({
    place: i + 1, id: r.id, character: r.character, vehicle: r.vehicle, isPlayer: !!r.isPlayer, type: r.type,
    time: r.finishTime, lap: Math.min(race.laps, r.laps + 1), toGo: Math.max(0, race.laps * L - r.progress),
  }));

  /* One 60 Hz tick. Returns true on the tick in which the player finishes. */
  function step(race) {
    if (!race.running || race.over) return false;
    const { racers, boxes } = race;
    if (race.coach && !race.player.auto) Coach.step(race);
    if (racers.length > 1) for (const r of racers) draft(race, r);
    for (const r of racers) {
      if (driven(r)) Driver.think(race, r);
      Elements.feel(race, r);
      timers(r);
      useItem(race, r);
      drive(race, r);
    }
    collide(race);
    if (race.traffic.length) { Traffic.move(race.traffic, race.time + DT, racers); for (const r of racers) crash(race, r); Traffic.horns(race); }
    Track.extra?.(race);                                         // a course's own rules
    if (Track.hazard) Track.hazard.step(race, { knock, spinOut, guard, open, fx, stun });       // whatever else a course has on the road
    for (const r of racers) settle(race, r);
    if (Track.rules) Track.rules.step(race);
    Elements.run(race, spinOut);
    whirl(race);
    if (race.items.length) { runItems(race); runLobs(race); runBalls(race); }
    if (race.fires.length) runFires(race);
    if (boxes.length) {
      for (const b of boxes) if (b.wait > 0) b.wait = Math.max(0, b.wait - DT);
      for (const r of racers) pickup(race, r);
    }
    race.time += DT;
    if (race.player && race.player.finishTime != null && !race.result) {
      race.over = true; race.running = false;
      race.result = board(race);
      return true;
    }
    return false;
  }

  /* After the player's race is run: the computer takes their wheel and everybody drives on. race.result stays as it was */
  function goOn(race, mind, level = 1) {
    const p = race.player;
    Object.assign(p, { auto: true, aiming: false, input: { steer: 0, gas: true, brake: false, drift: false, item: false, back: false } });
    p.ai.mind = mind; p.ai.level = level; race.over = false; race.running = true;
  }

  globalThis.Race = { create, goOn, step, airtime, standings, board, aim, backward, burning, odds, golds, turned, guard, spinOut, knock, fx, LAPS, DT, K };
}
