/* node prof2.js <dir> <course,..> [W]: player race, player driven by the planner; script time, GL calls */
const { open } = require('./lib');
(async () => { const [dir, ids, top] = process.argv.slice(2);
 const { browser, page, errors } = await open(dir), cdp = await page.context().newCDPSession(page); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
 for (const id of ids.split(',')) {
  await page.evaluate(id => { const c = G.CUPS.find(c => c.tracks.some(t => t.id === id)); G.setCup(c); G.setMode(G.MODES[1]); Track.use(id); reseed(5); G.setTeam(); G.startRace(c.tracks.findIndex(t => t.id === id));
    const me = G.race.player; me.auto = true; const was = Race.step; 
    window.gl = {}; const P = WebGL2RenderingContext.prototype; window.orig ||= Object.fromEntries(Object.getOwnPropertyNames(P).filter(k => typeof Object.getOwnPropertyDescriptor(P, k).value === 'function').map(k => [k, P[k]]));
    let t = 1000; window.step = n => { for (let i = 0; i < n; i++) { t += 1000 / 60; setClock(t); G.frame(1 / 60, t / 1000); } };
    Object.assign(P, orig); step(5); for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) P[k] = () => {}; step(300); }, id);
  await cdp.send('Profiler.start');
  const N = 900, ms = await page.evaluate(n => { const a = realNow(), l = []; for (let i = 0; i < n; i++) { const b = realNow(); step(1); l.push(realNow() - b); } l.sort((x, y) => x - y); return [(realNow() - a) / n, l[n >> 1], l[n * .95 | 0], l[n * .99 | 0], G.race.time]; }, N), own = {}, tot = {};
  const { profile } = await cdp.send('Profiler.stop'), at = new Map(profile.nodes.map(n => [n.id, n])), par = {}; profile.nodes.forEach(n => (n.children || []).forEach(c => par[c] = n.id));
  const key = f => `${f.functionName || '?'} ${f.url.split('/').pop()}:${f.lineNumber + 1}`;
  profile.samples.forEach((s, i) => { const d = profile.timeDeltas[i] / 1000, k = key(at.get(s).callFrame); own[k] = (own[k] || 0) + d; const seen = new Set(); for (let q = s; q; q = par[q]) seen.add(key(at.get(q).callFrame)); for (const k of seen) tot[k] = (tot[k] || 0) + d; });
  const calls = await page.evaluate(() => { const P = WebGL2RenderingContext.prototype, c = {}, b = {}; const cur = {}; for (const k in orig) P[k] = function (...a) { c[k] = (c[k] || 0) + 1; if (/buffer(Sub)?Data|tex(Sub)?Image/.test(k)) { const d = a.find(x => x && x.byteLength); b[k] = (b[k] || 0) + (d ? d.byteLength : 0); } return /^draw/.test(k) ? undefined : orig[k].apply(this, a); }; step(60); Object.assign(P, orig); const f = o => Object.entries(o).map(([k, v]) => [k, Math.round(v / 60)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 14).map(x => x.join(' ')).join(', '); return [f(c), f(b)]; });
  console.log(`\n== ${id} avg/p50/p95/p99 ms, race time`, ms.map(v => v.toFixed(2)).join(' ')); console.log('GL', calls.join('\n  bytes '));
  const show = (o, n) => { for (const [k, v] of Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n)) console.log('  ', (v / N).toFixed(3), k); };
  console.log(' own'); show(own, +top || 16); console.log(' total'); show(tot, 2 * (+top || 16)); }
 console.log(errors); await browser.close(); })();
