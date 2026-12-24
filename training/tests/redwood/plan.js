/* node plan.js <dir> <out.png> : the course from above, from the game's own numbers */
const { chromium } = require('playwright'); require('./load')(process.argv[2]); Track.use('redwood');
const T = Track, F = T.farm, C = T.city, S = 2.1, X0 = 640, Y0 = 500, M = p => [(-p.x + X0) * S, (Y0 - p.z) * S], P = (s, d) => M(T.point(s, d)), path = (l, close) => 'M' + l.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L') + (close ? 'Z' : '');
let o = ''; const el = (d, a) => { o += `<path d="${d}" ${a}/>`; }, txt = (x, y, t, z = 22, c = '#fff', e = '') => { o += `<text x="${x}" y="${y}" font-size="${z}" fill="${c}" text-anchor="middle" font-weight="700" paint-order="stroke" stroke="#1c2b1c" stroke-width="5" ${e}>${t}</text>`; };
const lab = (s, d, t, z) => { const [x, y] = P(s, d); txt(x, y, t, z); };
const seg = (a, b, c) => { const l = T.pts.filter(p => p.s >= a && p.s <= b); el(path([...l.map(p => P(p.s, p.half)), ...l.reverse().map(p => P(p.s, -p.half))], 1), `fill="${c}" stroke="#333" stroke-width="3"`); };
seg(0, 1700, '#77767f'); seg(1694, 2184, '#b98a58'); seg(2938, 2958, '#b98a58'); seg(2954, T.L, '#8a8890'); seg(2178, 2944, '#8cc755');
for (const k of T.field.trails.keys()) el(path(T.pts.filter(p => T.field.along(p.s) < 1).map(p => P(p.s, T.field.trail(k, p.s)))), 'fill="none" stroke="#b98a58" stroke-width="21" stroke-linecap="round"');
const fine = l => l.flatMap(([s, d], i) => i ? Array.from({ length: 10 }, (_, k) => { const [a, b] = l[i - 1], f = (k + 1) / 10; return P(a + (s - a) * f, b + (d - b) * f); }) : [P(s, d)]), poly = b => path([...fine(b.up), ...fine(b.down).reverse()], 1);
for (const b of T.lawns) el(poly(b), 'fill="#7cc04c"');
const COL = { block: '#c98a6a', outer: '#c98a6a', grove: '#3f7f3a', fountain: '#5fb8dc', paddock: '#a9d977', yard: '#c4553f', corn: '#e8c33a', wheat: '#e6cf7a', orchard: '#4b9a50', bales: '#d0a844', pumpkins: '#e8872f' };
for (const b of T.blocks) el(poly(b), `fill="${COL[b.kind]}" stroke="#4a3020" stroke-width="3"`);
for (const m of T.field.ramps) { const a = m.s, b = m.s + 14, c = b + 20; el(path([P(b, m.d - 7), P(b, m.d + 7), P(c, m.d + 7), P(c, m.d - 7)], 1), 'fill="#4a2c18"'); el(path([P(a, m.d - 5), P(a, m.d + 5), P(b, m.d + 5), P(b, m.d - 5)], 1), 'fill="#fff4dc" stroke="#e23a2e" stroke-width="3"'); }
for (const [s, d, a, b] of T.field.mud) el(path(Array.from({ length: 20 }, (_, i) => P(s + Math.cos(i * .314) * a, d + Math.sin(i * .314) * b)), 1), 'fill="#4a2c18"');
for (const p of T.pads) { const c = Math.cos(p.turn), n = Math.sin(p.turn), q = (u, v) => P(p.s + u * c - v * n, p.d + v * c + u * n); el(path([q(-3.5, -3.4), q(3.5, -3.4), q(3.5, 3.4), q(-3.5, 3.4)], 1), 'fill="#c22fc8" stroke="#fff" stroke-width="2"'); }
for (const s of T.rows) for (const d of T.boxesAt(s)) { const [x, y] = P(s, d); o += `<rect x="${x - 4}" y="${y - 4}" width="8" height="8" fill="#ffd21f" stroke="#222" stroke-width="1.5"/>`; }
for (const g of F.BURST) el(path([P(g.s, g.lo), P(g.s, g.hi)]), 'stroke="#fff" stroke-width="7"');
const car = (l, c) => el(path(l), `fill="none" stroke="${c}" stroke-width="4" stroke-dasharray="12 9"`);
for (const q of C.CARS) { const s = C.NODES[q.node]; car([-64, 64].map(d => P(s + d, q.to * d)), '#2ad'); }
for (const q of F.LOOPS) car([...q.path, q.path[0]].map(([u, d]) => P(F.at(u), d)), '#d22'); for (const [s, , a, b] of T.cows) car([P(s, a), P(s, b)], '#222');
if (process.argv[4]) { const r = require('fs'); }
{ const p = P(0, 13), q = P(0, -13); el(path([p, q]), 'stroke="#fff" stroke-width="9"'); }
const B = T.zones.bridge; el(path([P(B[0], 14), P(B[1], 14), P(B[1], -14), P(B[0], -14)], 1), 'fill="#b8402f"');
if (!process.argv[4]) { lab(0, 26, 'START', 24); lab(330, -104, 'MARIGOLD: a real street grid, left or right at every block', 30); lab(C.MIDS[0], -4, 'Flatiron'); lab(C.MIDS[1], -18, 'Park'); lab(C.MIDS[2], -4, 'L-train'); lab(C.MIDS[3], -4, 'Tower'); lab(1000, 50, 'Highway'); lab(1700, 60, 'Roadblock'); lab(2050, 50, 'Dirt road');
 lab(F.at(92), 90, '1. DAIRY', 30); lab(F.at(100), 14, 'cows'); lab(F.at(100), -24, 'milking yard'); lab(F.at(104), 0, 'barn'); lab(F.at(340), 88, '2. GRAIN', 30); lab(F.at(395), 18, 'corn'); lab(F.at(320), -16, 'wheat'); lab(F.at(590), -112, '3. ORCHARD', 30); lab(F.at(626), -2, 'apples', 20); lab(F.at(719), -5, 'pumpkins', 18); lab(2990, 75, 'Covered bridge');
 const keys = [['#c22fc8', 'boost'], ['#ffd21f', 'item boxes'], ['#fff4dc', 'jump ramp'], ['#4a2c18', 'mud'], ['#ffffff', 'gate you burst open'], ['#2ad', 'city cars (one way)'], ['#d22', 'combine and tractors'], ['#222', 'cows']]; keys.forEach(([c, t], i) => { const x = 1000 + (i % 2) * 330, y = 900 + (i >> 1) * 42; o += `<rect x="${x}" y="${y}" width="26" height="26" fill="${c}" stroke="#222"/><text x="${x + 38}" y="${y + 21}" font-size="24" fill="#fff" font-weight="600">${t}</text>`; }); }
(async () => { const b = await chromium.launch(), W = 2560, H = 1980, p = await b.newPage({ viewport: { width: W, height: H } }); await p.setContent(`<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" style="background:#4f7f3f;font-family:Arial">${o}</svg>`); await p.screenshot({ path: process.argv[3] }); await b.close(); })();
