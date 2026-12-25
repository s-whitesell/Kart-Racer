/* Writes down every race the player drives to the end, so that the game can be judged from real races later. Nothing here changes a race.

   It only works on the game's claude.ai page, where window.claude offers a database. Anywhere else (the standalone file, a local copy)
   create() returns nothing, and race.log?.… everywhere else in the code does nothing. A race that was quit or restarted is never saved.

   log = Racelog.create(race, about, display)     before the start; race.js calls got, used, hit, blocked and bump, main.js the rest
   Racelog.save(log)                              at the finish: puts the race in a small outbox in the browser, then in the database.
   What could not be sent waits in the outbox for the next race or visit.

   races/<time>-<random>: one race each. builds/<code>: the tuning numbers of each version of the game that was raced.
   Every field is explained in the note that comes with the logs. When a field changes its meaning, raise FORMAT and say so there. */
{
  const FORMAT = 3, STRETCH = 150, OUTBOX = 'sunway-racelog', KEEP = 20;      // metres between two marks on the course; races kept in the browser while they cannot be sent
  const STATES = ['boost', 'drift', 'draft', 'star', 'shield', 'spin', 'stun', 'rail', 'offroad', 'air'];
  const AGAIN = 1, AFTER = 1, LIGHT = 2.5, SLOWEST = 200;           // a new bump of the same two: seconds since they last touched; when the speeds after it are taken; softer ones are left out; ms, the longest frame told apart
  const host = () => typeof globalThis.claude?.use === 'function' ? globalThis.claude : null;
  const cut = (v, digits = 2) => (v == null ? null : +v.toFixed(digits));
  const placeOf = (race, r) => Race.standings(race).indexOf(r) + 1;

  function create(race, about, display) {
    if (!host() || !race.player) return null;
    const me = race.player, n = Math.round(Track.L / STRETCH), long = Track.L / n, marks = n * race.laps;
    const splits = race.racers.map(() => []), levels = race.racers.map(() => []), last = race.racers.map(r => r.progress);
    const spent = race.racers.map(() => STATES.map(() => 0)), boosts = race.racers.map(() => [0, 0]), before = race.racers.map(() => ({ drift: 0, charge: 0 }));
    const got = [], used = [], hits = [], blocked = [], bumps = [], open = [], touching = {}, trace = { place: [], speed: [], behindLead: [] };
    const own = { offGas: 0, brake: 0, wrongWay: 0 }, frames = new Uint32Array(SLOWEST + 1), work = new Uint32Array(SLOWEST + 1), rules = new Uint32Array(SLOWEST + 1), draw = new Uint32Array(SLOWEST + 1), card = new Uint32Array(SLOWEST + 1), changes = [], stretches = Array.from({ length: marks }, () => [0, 0, 0]);
    let second = 0, pauses = 0, rivalBumps = 0, worst = 0;
    const from = race.racers.map(r => r.ai.level), looked = display(), judgedAt = race.coach && { skill: race.coach.skill, seen: race.coach.seen };

    const log = {
      /* after every tick */
      step() {
        const { time, racers } = race, DT = Race.DT;
        for (const r of racers) {
          const i = r.id, s = spent[i], was = before[i];
          for (let k = splits[i].length; k < marks && r.progress >= (k + 1) * long; k++) {
            splits[i].push(cut(time - DT + DT * Math.min(1, Math.max(0, ((k + 1) * long - last[i]) / (r.progress - last[i] || 1)))));
            if (race.coach) levels[i].push(Math.round((r === me ? race.coach.skill : r.ai.level) * 100));
          }
          last[i] = r.progress;
          if (r.boost > 0) s[0] += DT; if (r.drift) s[1] += DT; if (r.draft > 0) s[2] += DT; if (r.star > 0) s[3] += DT; if (r.shield > 0) s[4] += DT;
          if (r.spin > 0) s[5] += DT; if (r.stun > 0) s[6] += DT; if (r.rail > Race.K.RAIL_GRACE) s[7] += DT; if (r.soil) s[8] += DT; if (r.leap || r.fly) s[9] += DT;
          if (was.drift && !r.drift && !r.input.drift && r.spin <= 0 && r.stun <= 0 && was.charge > Race.K.DRIFT_ONE) boosts[i][was.charge > Race.K.DRIFT_TWO ? 1 : 0]++;
          was.drift = r.drift; was.charge = r.charge;
        }
        if (!me.input.gas) own.offGas += DT; if (me.input.brake && !me.aiming) own.brake += DT; if (me.wrong > 0) own.wrongWay += DT;
        if (time >= second) {
          second++;
          const order = Race.standings(race);
          trace.place.push(order.indexOf(me) + 1); trace.speed.push(cut(me.v, 1)); trace.behindLead.push(Math.round(order[0].progress - me.progress));
        }
        while (open.length && time >= open[0].due) settle(open.shift());
      },
      got(r) { got.push([cut(race.time), r.id, r.held, r.lucky]); },
      used(r, kind, use) { used.push([cut(race.time), r.id, kind, placeOf(race, r), Race.backward(r) ? 1 : 0, use]); },
      hit(r, what, by, use) { hits.push([cut(race.time), r.id, what, by, use, placeOf(race, r), cut(r.v, 1)]); },
      blocked(r, kind, by, use) { blocked.push([cut(race.time), r.id, kind, by, use]); },
      /* a and b are running into each other. share: how much of it a takes */
      bump(a, b, closing, share) {
        const key = a.id * 100 + b.id, seen = touching[key], fresh = !seen || race.time - seen.at > AGAIN;
        const t = fresh ? touching[key] = { row: null, counted: false } : seen; t.at = race.time;
        if (closing <= LIGHT) return;
        if (a !== me && b !== me) { if (!t.counted) { t.counted = true; rivalBumps++; } return; }
        const o = a === me ? b : a, mine = a === me ? share : 1 - share;
        if (t.row) { t.row[2] = Math.max(t.row[2], cut(closing, 1)); return; }
        let ahead = o.progress - me.progress; ahead -= Math.round(ahead / Track.L) * Track.L;
        bumps.push(t.row = [cut(race.time), o.id, cut(closing, 1), cut(mine), cut(ahead, 1), cut(me.v, 1), null, cut(o.v, 1), null, placeOf(race, me), null]);
        open.push({ row: t.row, o, due: race.time + AFTER });
      },
      /* after every picture. ms: since the last one; busy: how long the game itself worked on it; of that, racing: rules and rivals, drawing: three.js; gpu: the graphics card's own time, when known */
      frame(ms, busy, racing, drawing, gpu) {
        if (!race.running) return;
        rules[Math.min(SLOWEST, Math.round(racing))]++; draw[Math.min(SLOWEST, Math.round(drawing))]++; if (gpu != null) card[Math.min(SLOWEST, Math.round(gpu))]++;
        frames[Math.min(SLOWEST, Math.max(0, Math.round(ms)))]++; work[Math.min(SLOWEST, Math.round(busy))]++; worst = Math.max(worst, ms);
        const s = stretches[Math.min(marks - 1, splits[me.id].length)]; s[0]++; s[1] += ms; s[2] = Math.max(s[2], ms);
      },
      paused() { pauses++; },
      /* the picture was made coarser or finer, or the rivals think more or less (smooth.js) */
      changed() { const d = display(), last = changes.at(-1)?.slice(1).join() ?? [looked.pixelRatio, looked.shadows, looked.planner].join(); if ([d.pixelRatio, d.shadows, d.planner].join() !== last) changes.push([cut(race.time), d.pixelRatio, d.shadows, d.planner]); },
      /* everything as one document */
      finish() {
        while (open.length) settle(open.shift());
        const rows = race.result, mine = rows.find(r => r.isPlayer), lap = i => Array.from({ length: race.laps }, (_, k) => { const end = k + 1 === race.laps ? race.racers[i].finishTime : splits[i][(k + 1) * n - 1]; return end == null ? null : cut(end - (k ? splits[i][k * n - 1] : 0)); });
        return {
          format: FORMAT, at: new Date().toISOString(), build, ...about, track: Track.id, trackName: Track.name, lapLength: Math.round(Track.L), laps: race.laps, place: mine.place, time: cut(mine.time), lapTimes: lap(me.id), player: me.id,
          judged: race.coach ? { from: cut(judgedAt.skill, 3), to: cut(race.coach.skill, 3), stretchesBefore: judgedAt.seen, stretchesAfter: race.coach.seen } : null,
          packUp: race.coach ? race.coach.turns.map(([t, up]) => [cut(t), up ? 1 : 0]) : null,
          leadUp: race.coach ? race.coach.leads.map(([t, more]) => [cut(t), Math.round(more * 100)]) : null,
          racers: race.racers.map(r => {
            const row = rows.find(q => q.id === r.id);
            return { id: r.id, character: Characters.list[r.character].id, vehicle: Vehicles.list[r.vehicle].name, level: r === me ? null : [cut(from[r.id], 3), cut(r.ai.level, 3)], range: race.coach && r !== me ? race.coach.ranges[r.id].map(v => cut(v, 3)) : null, place: row.place, time: cut(row.time), toGo: Math.round(row.toGo), lapTimes: lap(r.id), seconds: spent[r.id].map(v => cut(v, 1)), driftBoosts: boosts[r.id] };
          }),
          states: STATES, markEvery: cut(long, 1), splits, levels: race.coach ? levels : null, trace, controls: { offGas: cut(own.offGas, 1), brake: cut(own.brake, 1), wrongWay: cut(own.wrongWay, 1) },
          items: { got, used, hits, blocked }, bumps, rivalBumps, pauses,
          smooth: { ...spread(frames), worst: Math.round(worst), over25: over(frames, 25), over50: over(frames, 50), work: spread(work), rules: spread(rules), draw: spread(draw), gpu: over(card, -1) ? spread(card) : null, changes, stretches: stretches.map(([count, sum, most]) => (count ? [cut(sum / count, 1), Math.round(most)] : null)), start: looked, end: display() },
        };
      },
    };
    function settle({ row, o }) { row[6] = cut(me.v, 1); row[8] = cut(o.v, 1); row[10] = placeOf(race, me); }
    return log;
  }
  const over = (bins, ms) => bins.reduce((sum, count, k) => sum + (k > ms ? count : 0), 0);
  function spread(bins) {
    const count = over(bins, -1), at = share => { let left = count * share; for (let k = 0; k < bins.length; k++) if ((left -= bins[k]) <= 0) return k; return SLOWEST; };
    return { frames: count, average: cut(bins.reduce((sum, c, k) => sum + c * k, 0) / (count || 1), 1), p50: at(0.5), p95: at(0.95), p99: at(0.99) };
  }

  /* ---------- which version of the game this is ---------- */
  /* Taken from the scripts themselves, so nobody has to remember a version number. code changes with any script, rules only with
     something that can change how a race goes */
  const RULES = /^(track|tokyo-plan|iceland-track|bayou-track|canyon-track|keys-track|columbia-track|fontana-track|elements|ways|highway|traffic|race|neural|brain-2|planner|skill|tactics|coach|driver|points)\.js$/;
  let build = null, tuning = null;
  const hex = async data => [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map(b => b.toString(16).padStart(2, '0')).join('');
  async function identify(classes) {
    const files = {}, own = [...document.scripts].map(s => s.getAttribute('src')).filter(s => s?.startsWith('js/'));
    for (const src of own) { const answer = await fetch(src); if (!answer.ok) throw Error(src); files[src.slice(3).replace('/', '-')] = (await hex(await answer.arrayBuffer())).slice(0, 12); }
    const { ROWS, ...drive } = Race.K, { W, ...plan } = Planner.P, numbers = { race: drive, skill: Skill.S, coach: Coach.C, planner: plan, classes, vehicles: Object.fromEntries(Vehicles.list.map(v => [v.name, v.stats])) };
    const text = s => hex(new TextEncoder().encode(s)), list = keep => Object.keys(files).filter(keep).sort().map(f => `${f} ${files[f]}`).join('\n');
    const code = (await text(list(() => true))).slice(0, 12), rules = (await text(list(f => RULES.test(f)) + JSON.stringify([classes, numbers.vehicles]))).slice(0, 12);
    build = { code, rules }; tuning = { format: FORMAT, at: new Date().toISOString(), code, rules, files, numbers: JSON.parse(JSON.stringify(numbers)) };
  }

  /* ---------- sending ---------- */
  let waiting = null, busy = false;                               // waiting: [name, race] for each race still to be sent
  const outbox = () => { if (!waiting) { try { waiting = JSON.parse(localStorage.getItem(OUTBOX)) || []; } catch { waiting = []; } } return waiting; };
  const store = () => { try { if (waiting.length) localStorage.setItem(OUTBOX, JSON.stringify(waiting)); else localStorage.removeItem(OUTBOX); } catch { /* storage may be off or full: it is still in memory */ } };
  async function put(ref, data) {
    try { await ref.set(data); } catch (e) {
      if (e?.code === 'invalid_argument') throw e;
      await new Promise(done => setTimeout(done, 2000 + Math.random() * 3000)); await ref.set(data);
    }
  }
  async function send() {
    if (busy || !host()) return;
    busy = true;
    try {
      const db = await host().use('db'); if (!db) return;
      if (tuning) { const ref = db.doc(`builds/${tuning.code}`), known = await ref.get(); if (!known.exists) await put(ref, tuning); tuning = null; }
      while (outbox().length) {
        const [name, doc] = waiting[0];
        try { await put(db.doc(`races/${name}`), doc); } catch (e) { if (e?.code !== 'invalid_argument') throw e; }      // somebody who may not write here: let it go
        waiting = waiting.filter(w => w[0] !== name); store();
      }
    } catch (e) { console.warn('Race log not sent yet:', e?.code || e); } finally { busy = false; }
  }
  function save(log) {
    if (!log) return;
    try {
      const doc = log.finish();
      outbox().push([`${doc.at.slice(0, 19).replace(/[-:]/g, '')}-${Math.random().toString(36).slice(2, 6)}`, doc]); waiting = waiting.slice(-KEEP); store();
      setTimeout(send, 1500);                                      // once the scoreboard is up
    } catch (e) { console.warn('Race log failed:', e); }
  }
  /* While the menu is up: find out the version, and send what an earlier visit could not */
  function start(classes) { if (host()) setTimeout(() => identify(classes).catch(() => { /* logged without a version */ }).then(() => outbox().length && send()), 3000); }

  globalThis.Racelog = { create, save, start };
}
