/* node human.js <dir> <course> <speed> <runs> [ways]: could a person drive this? One kart, a person's reactions: sees and answers 0.2 s late, ten decisions a second, a wavering aim,
   gas always down, drifts when a bend asks for it. It follows a wide, flowing line, not a perfect one. Counts walls hit, per km and by place.
   ways: for a course with a city, which side of each block, e.g. 0110 (0 left, 1 right); default: every combination */
const [, , dir, id, speed = 1, runs = 6, ways] = process.argv; require('./load')(dir); Track.use(id);
{ const { pts, N, L } = Track, C = Track.city, DT = 1 / 60, K = Race.K, cl = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = Track.wrapAngle;
let sd = 1; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, gauss = () => rnd() + rnd() + rnd() + rnd() - 2;
const MARGIN = 2.4 + 1.3;                               // metres a person likes to have beside the kart, and half a kart
const TO = C && id === 'redwood' ? C.NODES[4] + 90 : L;
function line(way) { const g = way && Track.taut([[0, 0], [C.NODES[0], 0], ...way.flatMap((e, k) => [[C.MIDS[k], (e ? -1 : 1) * C.STEP * 0.9], [C.NODES[k + 1], 0]]), [TO + 10, 0]], [], 4);
  const st = 2, n = Math.floor((TO + 5) / (L / N) / st), d = [], lo = [], hi = [], P = [];
  for (let k = 0; k < n; k++) { const i = k * st % N, p = pts[i], d0 = g ? g.line[Math.min(g.line.length - 1, Math.max(0, i))] : 0, w = Track.sides({ i, s: p.s, d: d0, half: p.half, up: undefined }), slope = Math.cos(Math.atan(Math.abs(w.ht || 0))); const m = MARGIN / Math.max(.6, Math.min(Math.cos(w.lt || 0), slope)), gap = Math.min(m, (w.hi - w.lo) / 2 - .05); lo.push(w.lo + gap); hi.push(w.hi - gap); d.push(cl(d0, lo[k], hi[k])); P.push([p.x, p.z, Math.cos(p.h), -Math.sin(p.h)]); }
  const X = k => P[k][0] + P[k][2] * d[k], Z = k => P[k][1] + P[k][3] * d[k];
  // least bending: coarse to fine
  for (const h of [16, 8, 4, 2, 1]) for (let it = 0; it < 500; it++) for (let k = 2 * h; k < n - 2 * h; k += h) { const [a, b, c, e] = [k - 2 * h, k - h, k + h, k + 2 * h]; const tx = (4 * (X(b) + X(c)) - X(a) - X(e)) / 6, tz = (4 * (Z(b) + Z(c)) - Z(a) - Z(e)) / 6; d[k] = cl(d[k] + .9 * ((tx - X(k)) * P[k][2] + (tz - Z(k)) * P[k][3]), lo[k], hi[k]); if (it === 499 && h > 1) for (let q = 1; q < h; q++) d[k - q] = cl(d[k - h] + (d[k] - d[k - h]) * (h - q) / h, lo[k - q], hi[k - q]); }
  const out = d.map((_, k) => ({ x: X(k), z: Z(k), s: pts[k * st % N].s })); let u = 0; out.forEach((p, k) => { if (k) u += Math.hypot(p.x - out[k - 1].x, p.z - out[k - 1].z); p.u = u; });
  out.forEach((p, k) => { const a = out[Math.max(0, k - 4)], b = out[Math.min(n - 1, k + 4)], t0 = Math.atan2(p.x - a.x, p.z - a.z), t1 = Math.atan2(b.x - p.x, b.z - p.z); p.k = k > 3 && k < n - 5 ? wrap(t1 - t0) / ((b.u - a.u) / 2) : 0; }); return out; }
const all = C && id === 'redwood' ? (ways ? [ways] : [...Array(16)].map((_, i) => i.toString(2).padStart(4, '0'))) : [''];
const spots = {}; let hits = 0, km = 0, hard = 0, slow = 0, time = 0, tight = []; const per = {};
for (const w of all) { const way = w && [...w].map(Number), path = line(way), long = path[path.length - 1].u; tight.push([w, Math.min(...path.map(p => Math.abs(p.k) > 1e-4 ? 1 / Math.abs(p.k) : 999)).toFixed(0)]);
  for (let run = 0; run < runs; run++) { sd = 777 + run * 97 + all.indexOf(w) * 1009;
    const race = Race.create([{ character: 0, vehicle: 0, isPlayer: true, stats: { speed: 1, accel: 1, handling: 1, weight: 1 } }], () => .4, { speed: +speed, items: false, laps: 3 }), r = race.racers[0]; race.running = true; race.traffic.length = 0; race.traffic = [];
    let k = 0, aim = 0, late = [], on = false, last = 0, vmin = 99, mine = 0; const f = path[0]; Object.assign(r, { x: f.x, z: f.z }); r.v = 0;
    for (let n = 0; n < 60 * 150 && k < path.length - 30; n++) { race.events.length = race.fx.length = 0; race.time = Math.max(race.time, 1);
      while (k < path.length - 2 && Math.hypot(path[k + 1].x - r.x, path[k + 1].z - r.z) < Math.hypot(path[k].x - r.x, path[k].z - r.z) + .01) k++;
      if (n % 6 === 0) { aim = aim * .8 + gauss() * .9;     // aims a metre or so beside the line, wavering
        const T = .2, yaw = (r.h - r.ph) / DT || 0, h = r.h + yaw * T * .8, vh = r.vh + yaw * T * .6, x = r.x + Math.sin(vh) * r.v * T, z = r.z + Math.cos(vh) * r.v * T, far = 7 + r.v * .42; let q = k; while (q < path.length - 1 && path[q].u < path[k].u + far + r.v * T) q++;
        const t = path[q], tx = t.x + Math.cos(Math.atan2(path[q].x - path[q - 1].x, path[q].z - path[q - 1].z)) * aim, tz = t.z - Math.sin(Math.atan2(path[q].x - path[q - 1].x, path[q].z - path[q - 1].z)) * aim;
        const a = wrap(Math.atan2(tx - x, tz - z) - h), need = 2 * Math.sin(a) / Math.hypot(tx - x, tz - z), ease = 1 - K.STIFF * Math.min(1, r.v / 60), max = K.TURN * ease / r.v;
        let peak = 0; for (let j = k; j < path.length && path[j].u < path[k].u + r.v * .75 + 8; j++) if (Math.abs(path[j].k) > Math.abs(peak)) peak = path[j].k;
        if (!process.env.ND && !on && Math.abs(need) > max * .85 && r.v > 24) on = true; else if (on && (Math.abs(need) < max * .35 || need * r.drift < 0 && r.drift)) on = false;
        let st = on && r.drift ? cl((Math.abs(need) * r.v / ease - K.DRIFT_TURN) / K.DRIFT_LEAN, -1, 1) * r.drift : cl(need / max, -1, 1); st = Math.round(st * 3) / 3; late.push({ n: n + (+process.env.LATE || 12), st, on }); }
      while (late.length > 1 && late[1].n <= n) late.shift(); if (late[0]?.n <= n) { r.input.steer = late[0].st; r.input.drift = late[0].on; } r.input.gas = true;
      const was = r.v, rail = r.rail; Race.step(race); if (r.rail > 0 && !(rail > 0) && n - last > 30) { hits++; mine++; last = n; const z = Math.round(r.s / 20) * 20; spots[z] = (spots[z] || 0) + 1; } if (r.v < was - 3) hard++; if (n > 300) vmin = Math.min(vmin, r.v); time += DT; }
    km += path[k].u / 1000; (per[w] ||= []).push(mine); slow += vmin; } }
console.log(id, 'x' + speed, 'walls per km', (hits / km).toFixed(2), 'hard', (hard / km).toFixed(2), 'speed', (km * 1000 / time).toFixed(1), 'tightest line radius', Math.min(...tight.map(t => +t[1])), 'median', tight.map(t => +t[1]).sort((a, b) => a - b)[tight.length >> 1], '|', Object.entries(spots).sort((a, b) => b[1] - a[1]).slice(0, 9).map(q => q.join(':')).join(' ')); if (process.env.V) console.log(Object.entries(per).map(([w, l]) => w + ' ' + (l.reduce((a, b) => a + b) / l.length).toFixed(1)).join('  ')); }
