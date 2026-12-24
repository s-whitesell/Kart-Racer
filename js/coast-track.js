/* The plan of Pelican Coast (no rendering); coast.js draws the place and coast-cliffs.js what the old cliff road adds to it. A lap of a seaside town and the
   cliffs beyond it. The cliff highway has two lanes each way and boulders that roll across it; over the first cove the old trestle is a way of its own (an alley,
   see track.js) with two gaps in it. `zones` names what the road runs through. Everything that moves follows from the race clock alone and is an entry of
   race.traffic with its own put(). Loads after track.js and before planner.js, whose worker needs it too. */
{
  const DT = 1 / 60, { mod } = Track, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t)), lerp = (a, b, t) => a + (b - a) * t;
  const CORNERS = [
    [-400, 10], [-400, -135, 42], [-296, -128, 36], [-272, -212, 44], [-120, -206, 160], [-10, -172, 120], [110, -250, 120], [240, -205, 125], [352, -262, 88], [456, -150, 88],
    [398, -10, 125], [470, 135, 105], [388, 252, 84], [240, 222, 130], [110, 268, 130], [0, 252, 42], [-14, 104, 36], [-142, 96, 36], [-150, 232, 38], [-290, 246, 60], [-400, 300, 70], [-528, 236, 52], [-512, 118, 42], [-400, 100, 40],
  ];
  const TRESTLE = [[-160, -209], [-60, -228, 260], [70, -243, 260], [160, -237]], WIDE = 5;         // half its width
  const GRAVITY = 24, AWAY = 1.05, SEA = -4, JUMP = 36;             // the trestle: how fast a kart falls, seconds out of the race after a fall, the water, and the speed that clears a gap at 150cc without a boost
  const LANES = [[-11.4, 1, 11.5], [-3.8, 1, 13], [3.7, -1, 12.4], [11.4, -1, 11.2]], EACH = 4, ROAD = { from: 366, to: 1786, merge: 58 };      // metres left of the middle, 1 with the race or -1 against it, m/s; vehicles in each lane; between which side tunnels
  const MIX = ['camper', 'wagon', 'truck', 'ices', 'wagon', 'bus', 'camper', 'wagon'];
  const BOULDERS = [[820, 0], [833, 2.4], [846, 4.6], [1448, 1], [1462, 3.6], [1476, 5.9]];         // where they cross, and how many seconds into their round they start
  const BOULDER = 1.75, SOLID = 1.6, ROLL = 8.5, REST = 3.4, BOUNCE = 0.75, KERB = 1.2, LEAP = 4.6;              // radius as drawn, and as karts feel it, a touch less as the rock is lumpy; m/s; seconds out of sight between two rolls; how high they bounce, clear the barrier, and jump over traffic

  function plan() {
    const height = Track.keyed([[0, 5], [150, 5.5], [330, 14], [430, 22], [560, 30], [760, 36], [950, 31], [1180, 38], [1400, 31], [1600, 33], [1720, 30], [1850, 22], [2000, 11], [2130, 9], [2235, 16], [2330, 12], [2440, 6.5], [2480, 6], [2830, 6]]);
    const dense = Track.streets(CORNERS), half = Track.keyed([[0, 13], [105, 13], [135, 11.5], [328, 11.5], [364, 15], [1750, 15], [1814, 11.5], [2440, 11.5], [2465, 11], [2830, 11], [2880, 13]]);
    // a first, flat version of the lap, only to look up where along it a place is
    const flat = Track.build({ id: 'coast', dense, height: () => 0, half: () => 13, pads: [], rows: [] }), S = (x, z) => flat.project(x, z).s;
    let me = null;

    /* ---------- the trestle: its deck runs from road level to road level, with a ramp up to each gap ---------- */
    const COVE = { from: S(-160, -209), to: S(160, -237) }, GAPS = [S(-66, -190), S(34, -200)].map(ramp => ({ ramp, lip: ramp + 20, far: ramp + 54, high: 3.2 }));
    const middle = s => { const { i } = me.at(s), j = (i + 1) % me.N, a = me.alley.d[i], b = me.alley.d[j], f = (mod(s, me.L) - me.pts[i].s) / me.pts[i].len; return a !== a ? b : b !== b ? a : a + (b - a) * f; };
    const deck = s => lerp(height(COVE.from + 25), height(COVE.to - 20), ease((s - COVE.from - 25) / (COVE.to - COVE.from - 45)));
    const gapAt = (s, d) => GAPS.find(g => s > g.lip && s < g.far && d > 21);
    function lift(s, d) {
      if (!(s > COVE.from && s < COVE.to && d > 16)) return 0;
      const road = height(s); if (gapAt(s, d)) return SEA - road;
      const g = GAPS.find(g => s > g.ramp && s <= g.lip); return (deck(s) - road) * ease((d - 16) / 4) + (g ? g.high * ((s - g.ramp) / (g.lip - g.ramp)) ** 1.5 : 0);
    }

    /* ---------- what moves ---------- */
    function spot(out, s, d, turn, speed, flow) {
      const c = me.at(s);
      out.s = mod(s, me.L); out.d = d; out.i = c.i; out.x = c.x + Math.cos(c.h) * d; out.z = c.z - Math.sin(c.h) * d; out.y = c.y;
      out.h = c.h + turn; out.speed = speed; out.flow = flow; out.vx = Math.sin(out.h) * speed; out.vz = Math.cos(out.h) * speed;
      return out;
    }
    /* Out of a side tunnel, along a lane, into the one at the other end, round again */
    const span = ROAD.to - ROAD.from, gone = (car, time) => mod(car.start + car.speed * time, span), along = (car, u) => (car.way > 0 ? ROAD.from + u : ROAD.to - u);
    function ride(car, time, out) {
      const { way, speed } = car, u = gone(car, time), left = span - u, s = along(car, u);
      const wall = Math.sign(car.lane) * (me.at(s).half + 8), t = Math.min(1, Math.min(u, left) / ROAD.merge), side = u < left ? 1 : -1, d = wall + (car.lane - wall) * ease(t), lean = t < 1 ? Math.atan(side * (car.lane - wall) * 6 * t * (1 - t) / ROAD.merge) : 0;
      return spot(out, s, d, way > 0 ? lean : Math.PI - lean, speed, way * speed);
    }
    /* Out of the hillside, over the barrier, across the road in low bounces, over the other barrier and down the cliff, then out of sight for the rest of the round.
       A boulder jumps over whatever vehicle is in its way, so that the two never go through each other. out.y is its underside */
    function roll(rock, time, out) {
      const half = me.at(rock.at).half, a = -half - 9, b = half + 15, trip = (b - a) / ROLL, u = mod(time + rock.first, trip + REST), on = u < trip, t = Math.min(1, u / trip), d = lerp(a, b, t), s = rock.at + 5 * Math.sin(rock.first * 3) * t;
      spot(out, s, on ? d : 60, Math.PI / 2, on ? ROLL : 0, 0); out.rolled = u * ROLL / BOULDER;
      if (!on) { out.y -= 60; return out; }
      const over = Math.abs(d) - half, low = over <= 0 ? Math.max(BOUNCE * Math.abs(Math.sin((d + half) / (2 * half) * 5 * Math.PI)), KERB * ease(1 + over / 3)) : KERB + (d < 0 ? over * 0.75 : over * 0.6 - over * over * 0.32);
      let up = 0; for (const car of rock.cars) { const ds = Math.abs(along(car, gone(car, time)) - s) - car.long / 2, dd = Math.abs(car.lane - d) - car.wide / 2; if (ds < 8 && dd < 8) up = Math.max(up, ease((8 - Math.hypot(Math.max(0, ds), Math.max(0, dd))) / 6)); }
      out.y += low * (1 - up) + Math.max(low, LEAP) * up; return out;
    }
    function movers(rand) {
      const list = [], add = o => list.push({ id: list.length, toss: 0, wreck: false, hop: 0, ...o });
      LANES.forEach(([lane, way, speed], j) => { for (let i = 0; i < EACH; i++) { const kind = MIX[(i * 3 + j * 2) % MIX.length], [long, wide] = Traffic.KINDS[kind]; add({ kind, long, wide, way, lane, speed, put: ride, start: (i + 0.24 * j + 0.3 * rand()) * span / EACH }); } });
      const cars = list.slice();
      for (const [at, first] of BOULDERS) add({ kind: 'boulder', cow: true, round: SOLID, long: 2 * SOLID, wide: 2 * SOLID, at, first: first + 0.4 * rand(), cars, put: roll });
      return list;
    }

    /* ---------- the gaps, as on Key Lime Causeway: slow karts fall short, and are put back on the far side ---------- */
    function gaps(race, r, p) {
      const g = !r.flight && gapAt(r.s, r.d);
      if (g) {
        const room = g.far - r.s, full = r.boost > 0 || r.star > 0 || r.v > JUMP, time = Math.max(0.9, (room + 6) / Math.max(12, Math.abs(r.v) * race.pace));      // a kart covers v * pace metres a second
        r.flight = g; r.climb = full ? GRAVITY * time / 2 - g.high / time : 5; r.y = r.py; r.drift = r.charge = 0; if (full) r.boost = Math.max(r.boost, time); if (r.isPlayer) race.events.push('hop');
      }
      if (!r.flight) return;
      const { far } = r.flight, over = r.s > far - 60 && r.s < far; r.climb -= GRAVITY * DT; r.y = r.py + r.climb * DT;
      if (r.lost > 0) { r.v *= 0.95; r.kx = r.kz = 0; r.y = Math.max(SEA, r.y); }
      else if (over && r.y < deck(r.s) - 1.6) { r.lost = AWAY; r.spin = r.boost = r.star = 0; Race.fx(race, 'thud', r, r.id, 1); if (r.isPlayer) race.events.push('spin'); }
      else if (!over && r.y <= p.y) { r.flight = null; r.y = p.y; r.boost = Math.max(r.boost, 0.6); r.leap = false; r.high = 0; Race.fx(race, 'thud', r, r.id, 1); if (r.isPlayer) race.events.push('bump', 'boost'); return; }
      r.leap = true; r.high = Math.max(0, r.y - (over ? SEA : p.y));
    }
    const rules = {
      fork: (race, r, k, odds) => race.rand() < (odds ?? 0.42),        // how many of the computer drivers take the trestle
      guide() {},
      settle: gaps,
      step(race) {
        for (const r of race.racers) if (r.lost > 0 && (r.lost -= DT) <= 0) {
          const s = r.flight.far + 5, d = middle(s), q = me.point(s, d);
          r.progress += s - r.s; Object.assign(r, { lost: 0, flight: null, climb: 0, leap: false, x: q.x, z: q.z, px: q.x, pz: q.z, y: q.y, py: q.y, vy: 0, h: q.h, ph: q.h, vh: q.h, v: 20, s, d, idx: me.at(s).i, safe: Race.K.SAFE, kx: 0, kz: 0, stun: 0 });
        }
        if (race.items.length) race.items = race.items.filter(it => it.kind !== 'banana' || it.air > 0 || !gapAt(it.s, it.d));
      },
    };

    me = Track.build({
      id: 'coast', name: 'Pelican Coast', dense, height, half, lift, movers, rules,
      untaught: true,                                                 // the trained drivers of n150cc have never seen this road
      alleys: [{ path: TRESTLE, wide: WIDE, pads: [GAPS[0].ramp - 4, GAPS[1].ramp - 4, GAPS[1].far + 14] }],
      pads: [[78, -5], [306, 3], [480, -7.5], [735, 7.5], [980, -7.5], [1240, 7.5], [1410, -7.5], [1560, 7.5], [1690, 0], [1955, 5], [2195, -4], [2325, 5], [2590, -4], [2815, 4]],
      rows: [255, 610, 1000, 1390, 1920, 2350, 2700],
      zones: { tunnels: [[345, 430], [1726, 1796]], highway: [330, 1800], bridge: [1572, 1694], pier: [2442, 2828] },
    });
    me.trestle = { COVE, GAPS, WIDE, deck, middle }; me.boulders = { at: BOULDERS.map(b => b[0]), radius: BOULDER }; me.lanes = LANES.map(l => l[0]);
    return me;
  }
  Track.add({ id: 'coast', name: 'Pelican Coast', cup: 'classic', order: 1, plan });
}
