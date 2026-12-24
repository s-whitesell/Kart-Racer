/* node training/tests/airport.js [chance] : follows everything that moves on Columbia Cloudburst through one whole pattern of the airport (120 s,
   after which it repeats; the highways' rounds are shorter) and lists whatever overlaps: planes, vehicles, road traffic, the ramps, the jet bridges and the kerbs of the way through the terminal */
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['track', 'columbia-track']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../../js', f + '.js'), 'utf8'), f);
Track.use('columbia');
const PATTERN = 120, TICK = 0.1, ROOM = 0.3;                      // seconds, seconds, metres to spare round every vehicle
const box = (w, a, b) => [[-w, a], [w, a], [w, b], [-w, b]], wing = (span, ...z) => [1, -1].map(e => [[0, z[0]], [e * span, z[1]], [e * span, z[2]], [0, z[3]]]);
const PLANE = [box(2.2, -13.5, 13.5), ...wing(12.7, 3.6, -2, -3.9, -2.4), ...wing(5.3, -9.3, -11.7, -12.6, -12.5)];
const outline = (car, p, room) => {
  const [long, wide] = Columbia.KINDS[car.kind], c = Math.cos(p.h), s = Math.sin(p.h);
  return (car.big ? PLANE : [box(wide / 2 + room, -long / 2 - room, long / 2 + room)]).map(shape => shape.map(([a, b]) => [p.x + c * a + s * b, p.z - s * a + c * b]));
};
const apart = (A, B) => [A, B].some(P => P.some((a, i) => {
  const b = P[(i + 1) % P.length], span = Q => { const all = Q.map(q => q[0] * (b[1] - a[1]) + q[1] * (a[0] - b[0])); return [Math.min(...all), Math.max(...all)]; }, [a0, a1] = span(A), [b0, b1] = span(B);
  return a1 < b0 || b1 < a0;
}));
const hit = (A, B) => A.some(a => B.some(b => !apart(a, b)));
const block = (x, y, w, l) => [[-x - w, y - l], [-x + w, y - l], [-x + w, y + l], [-x - w, y + l]];
const { alley, field, airport } = Track, fixed = [];               // [name, shapes, low enough for wings to pass over]
field.ramps.forEach(r => { const p = Track.point(r.s + r.long / 2, r.d); fixed.push(['ramp', [block(-p.x, p.z, r.long / 2 + 0.4, r.wide + 0.3)], true]); });
airport.GATES.forEach(g => fixed.push(['jet bridge', [block(g - 6.4, -393.5, 1.6, 4.5), block(g - 4.6, -388.6, 1.5, 1.6)]]));
fixed.push(['terminal way', Track.pts.flatMap((p, i) => { if (i % 2 || !(alley.d[i] === alley.d[i]) || p.s < 1660 || p.s > 2110 || !alley.apart(i)) return []; const q = Track.point(p.s, alley.d[i]); return [block(-q.x, q.z, 6, 1)]; })]);
const seed = +process.argv[2] || 0, cars = Track.movers((n => () => (seed ? (n = (n * 16807) % 2147483647) / 2147483647 : 0.5))(seed * 7919)).filter(c => c.table), found = {}, note = (a, b, t, p) => { const o = found[`${a} / ${b}`] ||= { from: t, x: -p.x, y: p.z, ticks: 0 }; o.ticks++; }, name = c => c.kind + ' ' + c.id;
for (let k = 0; k < PATTERN / TICK; k++) {
  const t = k * TICK, at = cars.map(c => c.put(c, t, {})), shapes = cars.map((c, i) => (at[i].air > 3 ? null : outline(c, at[i], ROOM)));
  cars.forEach((a, i) => {
    if (!shapes[i]) return;
    for (let j = i + 1; j < cars.length; j++) {
      if (!shapes[j] || Math.abs(at[i].y - at[j].y) > 4.5 || Math.hypot(at[i].x - at[j].x, at[i].z - at[j].z) > 28.5) continue;
      const hitched = cars[j].kind === 'cart' && cars[j].id === a.id + 1;       // these two only need not to touch
      if (hitched ? hit(outline(a, at[i], 0.05), outline(cars[j], at[j], 0.05)) : hit(shapes[i], shapes[j])) note(name(a), name(cars[j]), t, at[i]);
    }
    for (const [what, list, low] of fixed) if (hit(low && a.big ? shapes[i].slice(0, 1) : shapes[i], list)) note(name(a), what, t, at[i]);
  });
}
const all = Object.entries(found); for (const [who, o] of all) console.log(`${who}: ${(o.ticks * TICK).toFixed(1)} s from ${o.from.toFixed(1)} s, near x ${o.x.toFixed(0)}, y ${o.y.toFixed(0)}`);
console.log(all.length ? `${all.length} overlaps` : `Nothing overlaps: ${cars.length} planes and vehicles, ${PATTERN} s`); process.exitCode = all.length ? 1 : 0;
