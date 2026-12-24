/* The quality control against made-up machines: gpu ms at full pixels, script ms, screen Hz */
const fs = require('fs'), vm = require('vm'); vm.runInThisContext(fs.readFileSync(process.argv[2] + '/js/smooth.js', 'utf8'));
function machine(name, { fixed = 1, hidden = () => 0, fill, cpu, rules = 1, hz = 60, tells = false, top = 2, stall = {}, until = 60 * 90, blocks = false }) {
  let q = { ratio: top, shadows: true, light: false }, log = []; let i = 0; const s = Smooth.create(() => top, n => { if (JSON.stringify(n) !== JSON.stringify(q)) log.push(`${i}:${n.ratio.toFixed(2)}${n.shadows ? '' : ' noshadow'}${n.light ? ' light' : ''}${n.lean ? ' lean' : ''}`); q = n; }); s.begin();
  let sum = 0, late = 0, n = 0, debt = 0;
  for (i = 0; i < until; i++) { const f = typeof fill === 'function' ? fill(i) : fill, g = fixed + f * (q.ratio / top) ** 2 + (q.shadows ? 1 : 0), r = rules * (q.light ? 0.6 : 1), c = (typeof cpu === 'function' ? cpu(i) : cpu) + r, need = Math.max(g, c, hidden(i)) * (0.93 + 0.14 * Math.random()), v = 1000 / hz; debt = Math.max(0, debt + need - v); let ms = v; while (debt > v * 0.5) { ms += v; debt -= v; } if (stall[i]) ms = stall[i]; s.frame(ms, r * ms / v, tells && i % 12 === 0 ? g : null, c, blocks ? Math.max(3, g - 4) : c * 0.33); if (i > until / 2) { sum += ms; n++; if (ms > 20) late++; } }
  console.log(name.padEnd(34), 'late half avg', (sum / n).toFixed(1), 'late', (100 * late / n).toFixed(0) + '%', 'ends', q.ratio.toFixed(2), q.shadows ? 'shadows' : 'no shadows', q.light ? 'light' : '', '|', log.slice(0, 14).join(' ')); }
machine('fast', { fill: 4, cpu: 5 }); machine('fast, with stalls', { fill: 4, cpu: 5, stall: { 100: 750, 500: 300, 1000: 180 } });
for (const tells of [false, true]) { const t = tells ? ' (gpu tells)' : ''; machine('card a bit slow' + t, { fill: 20, cpu: 5, tells }); machine('card very slow' + t, { fill: 60, cpu: 5, tells }); machine('scripts slow' + t, { fill: 4, cpu: 22, tells }); machine('rivals slow' + t, { fill: 4, cpu: 10, rules: 12, tells }); machine('slow stretch, then fine' + t, { fill: i => i < 1200 ? 26 : 6, cpu: 5, tells }); machine('scripts slow for a stretch' + t, { fill: 4, cpu: i => i < 1200 ? 22 : 8, tells }); }
machine('hopeless', { fill: 60, fixed: 50, cpu: 12 }); machine('50 Hz screen', { fill: 4, cpu: 5, hz: 50 }); machine('144 Hz screen', { fill: 4, cpu: 5, hz: 144 }); machine('144 Hz, card 10ms', { fill: 8, cpu: 5, hz: 144 }); machine('dpr 1 card slow', { fill: 22, cpu: 5, top: 1 });

machine('card slow, three.js waits for it', { fill: 24, cpu: 5, blocks: true }); machine('scripts slow, was coarse', { fill: i => i < 900 ? 40 : 4, cpu: i => i < 900 ? 4 : 19, rules: 3 });

/* something else slows the pictures down, now more, now less, whatever their sharpness; as in a real race on Pelican Coast, 24 Dec 09:09 */
const coast = [19, 19.6, 20.1, 16.7, 16.7, 17.4, 17.4, 20.6, 23, 18.7, 18, 20.5, 20.7, 19.2, 17.8, 21.6, 20.7, 18.2, 17.6, 19.1, 19.1, 20, 17.2, 17.1, 17.1, 18.7, 18.8, 19.1, 18.1, 18.3, 18.3, 18.8, 20.3, 19.6, 18.2, 18, 16.7, 16.7, 16.7, 16.8];
for (let k = 0; k < 4; k++) machine('slow whatever the sharpness', { fill: 4, cpu: 8, hidden: i => coast[Math.floor(i / 190) % 40], until: 7300 });
machine('card slow, and more so later', { fill: i => i < 1500 ? 24 : 34, cpu: 5 });
