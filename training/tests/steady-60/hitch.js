/* node hitch.js <dir> <course,..>: a whole race; how many programs, buffers and textures are made while racing, and the slowest frames */
const { open } = require('./lib');
(async () => { const [dir, ids] = process.argv.slice(2); const { browser, page, errors } = await open(dir);
 for (const id of ids.split(',')) console.log(id.padEnd(9), await page.evaluate(id => { const c = G.CUPS.find(c => c.tracks.some(t => t.id === id)); G.setCup(c); G.setMode(G.MODES[1]); 
  const b = realNow(); reseed(5); G.setTeam(); Track.use(id); const built = realNow() - b; G.startRace(c.tracks.findIndex(t => t.id === id)); if (G.race.player) G.race.player.auto = true; const w = realNow(); G.warm?.(); const warm = realNow() - w;
  const P = WebGL2RenderingContext.prototype; window.orig ||= Object.fromEntries(['linkProgram', 'createBuffer', 'createTexture', 'texStorage2D', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'getProgramParameter', 'getProgramInfoLog'].map(k => [k, P[k]])); Object.assign(P, orig);
  let t = 1000; const step = () => { t += 1000 / 60; setClock(t); G.frame(1 / 60, t / 1000); };
  const n = {}; for (const k in orig) P[k] = /^draw/.test(k) ? () => {} : function (...a) { n[k] = (n[k] || 0) + 1; return orig[k].apply(this, a); };
  const l = []; let i = 0; while (G.race.player.finishTime == null && i < 9000 && document.body.dataset.screen === 'race') { const a = realNow(), k = JSON.stringify(n); step(); l.push([realNow() - a, i, JSON.stringify(n) !== k]); i++; }
  Object.assign(P, orig); const avg = l.reduce((a, x) => a + x[0], 0) / l.length; l.sort((a, b) => b[0] - a[0]);
  return `frames ${i} build ${built.toFixed(0)} warm ${warm.toFixed(0)} avg ${avg.toFixed(2)} p99 ${l[l.length * .01 | 0][0].toFixed(1)} over8ms ${l.filter(x => x[0] > 8).length} made ${JSON.stringify(n)} worst ${l.slice(0, 7).map(x => x[0].toFixed(0) + '@' + x[1] + (x[2] ? '*' : '')).join(' ')}`; }, id));
 console.log(errors); await browser.close(); })();
