// Loads the game headless. GAME=folder with the js files
const fs = require('fs'), vm = require('vm'), path = require('path');
const DIR = (process.env.GAME || path.join(__dirname, '../../js')) + '/';
const FILES = ['track', 'coast-track', 'redwood-track', 'tokyo-plan', 'iceland-track', 'bayou-track', 'canyon-track','keys-track','columbia-track','fontana-track','elements', 'ways', 'highway', 'traffic', 'race', 'neural', 'planner', 'skill', 'tactics', 'coach', 'driver'];
for (const f of FILES) if (fs.existsSync(DIR + f + '.js')) vm.runInThisContext(fs.readFileSync(DIR + f + '.js', 'utf8'), { filename: f + '.js' });
const src = fs.readFileSync(DIR + 'vehicles.js', 'utf8');
const RIDES = [];
{ // the real garage: stats and whether it is a bike
  const re = /entry\('(\w+)', '[^']+', '(kart|bike)', '[^']*', \[([^\]]+)\]/g; let m;
  while ((m = re.exec(src))) { const [speed, accel, handling, weight] = m[3].split(',').map(Number); RIDES.push({ id: m[1], bike: m[2] === 'bike', stats: { speed, accel, handling, weight } }); }
}
const MAPS = ['redwood', 'coast', 'sunway', 'tokyo', 'iceland', 'bayou', 'canyon'];
const LAPS = { redwood: 2, coast: 2, sunway: 2, tokyo: 1, iceland: 1, bayou: 1, canyon: 1 };
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
module.exports = { RIDES, MAPS, LAPS, rng, DIR };
