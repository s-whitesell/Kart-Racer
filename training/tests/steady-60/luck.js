/* node luck.js <dir>: 300 races each on made-up machines whose speed wanders. Average sharpness, time per picture and changes a race */
const fs = require('fs'), vm = require('vm'); vm.runInThisContext(fs.readFileSync(process.argv[2] + '/js/smooth.js', 'utf8'));
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
function races(name, fill, other) { let R = 0, M = 0, C = 0, low = 0, F = 0;
  for (let k = 0; k < 300; k++) { let q = { ratio: 2, shadows: true }, w = 0, debt = 0; const s = Smooth.create(() => 2, n => { if (n.ratio !== q.ratio || n.shadows !== q.shadows) C++; q = n; }); s.begin();
    for (let i = 0; i < 7300; i++) { if (i % 60 === 0) w = 0.8 * w + (rnd() - 0.5) * 5; const need = Math.max(8, other + w, 1 + fill * (1 + w / 20) * (q.ratio / 2) ** 2 + (q.shadows ? 1 : 0)) * (0.9 + 0.2 * rnd()), v = 1000 / 60; debt = Math.max(0, debt + need - v); let ms = v; while (debt > v / 2) { ms += v; debt -= v; } s.frame(ms, 0.6, null, 8, 5); R += q.ratio; M += ms; F++; if (q.ratio < 1) low++; } }
  console.log(name.padEnd(42), 'sharpness', (R / F).toFixed(2), 'below 1:', (100 * low / F).toFixed(0) + '%', 'ms', (M / F).toFixed(1), 'changes', (C / 300).toFixed(1)); }
for (const o of [16, 18, 20, 24]) races(`something else takes about ${o} ms`, 4, o);
for (const f of [18, 24, 34, 50]) races(`the card takes ${f} ms at full sharpness`, f, 6);
races('both: card 22, something else 18', 22, 18);
