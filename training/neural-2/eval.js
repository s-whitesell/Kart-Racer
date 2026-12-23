/* node eval.js minds=old,planner maps=all races=6 seed=1000 [mix=1]   mix: the minds share each field; otherwise each has fields of its own */
const G = require('./game.js'), { run } = require('./race.js'), fs = require('fs');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const mind = n => n === 'old' ? Brain : n === 'team' ? (require(process.env.BRAIN || '../../js/brain-2.js'), Neural.team(Brain2)) : ['planner', 'cruiser', 'original'].includes(n) ? n : Neural.load(JSON.parse(fs.readFileSync(n)));
if (!isMainThread) {
  const cache = {}; const get = n => cache[n] ||= mind(n);
  parentPort.on('message', ({ map, names, seed }) => { const o = run(map, names.map(get), seed); parentPort.postMessage({ rows: o.map((r, i) => ({ ...r, mind: names[i] })), ms: o.ms }); });
} else (async () => {
  const a = Object.fromEntries(process.argv.slice(2).map(x => x.split('='))), names = (a.minds || 'old').split(','), maps = !a.maps || a.maps === 'all' ? G.MAPS : a.maps.split(','), n = +a.races || 6, seed = +a.seed || 1000;
  const jobs = [];
  for (const map of maps) for (let q = 0; q < n; q++) if (a.mix) jobs.push({ map, seed: seed + q, names: Array.from({ length: 9 }, (_, i) => names[(i + q) % names.length]) }); else for (const m of names) jobs.push({ map, seed: seed + q, names: Array(9).fill(m) });
  const rows = [], cost = {};
  await Promise.all(Array.from({ length: +a.workers || 4 }, () => new Promise(done => {
    const w = new Worker(__filename); const next = () => { const j = jobs.shift(); if (!j) { w.terminate(); done(); } else { w.job = j; w.postMessage(j); } };
    w.on('message', m => { rows.push(...m.rows); if (!a.mix) (cost[w.job.names[0]] ||= []).push(m.ms); next(); }); w.on('error', e => { console.error(e); process.exit(1); }); next();
  })));
  const mean = (l, k) => l.reduce((s, r) => s + r[k], 0) / l.length, table = [];
  for (const map of [...maps, 'ALL']) for (const m of names) {
    const l = rows.filter(r => (map === 'ALL' || r.map === map) && r.mind === m), f = l.filter(r => r.time != null), wins = l.filter(r => r.place === 1), ts = wins.filter(r => r.time != null);
    table.push({ map, mind: m.split('/').pop(), n: l.length, time: +mean(f, 'time').toFixed(2), winner: ts.length ? +mean(ts, 'time').toFixed(2) : null, place: +mean(l, 'place').toFixed(2), hazard: +mean(l, 'hazard').toFixed(2), item: +mean(l, 'item').toFixed(2), rail: +mean(l, 'rail').toFixed(2), knocks: +mean(l, 'knocks').toFixed(2), boost: +mean(l, 'boost').toFixed(1), drift: +mean(l, 'drift').toFixed(1), unfinished: l.length - f.length });
  }
  for (const m in cost) console.log('ms/tick', m, (cost[m].reduce((x, y) => x + y) / cost[m].length).toFixed(3));
  console.table(table); if (a.out) fs.writeFileSync(a.out, JSON.stringify({ args: a, table, rows }));
})();
