/* node pics.js <dir> <tag> <course,..>: the same race in either version; the whole screen at six moments */
const { open } = require('./lib'), fs = require('fs');
(async () => { const [dir, tag, ids] = process.argv.slice(2); const { browser, page, errors } = await open(dir); fs.mkdirSync('out/' + tag, { recursive: true });
 await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' });
 for (const id of ids.split(',')) { await page.evaluate(id => { const c = G.CUPS.find(c => c.tracks.some(t => t.id === id)); G.setCup(c); G.setMode(G.MODES[1]); 
   if (!window.made) { window.made = Race.create; } let s = 777; const own = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; Race.create = (g, r, o) => made(g, own, o);
   reseed(5); G.setTeam(); Track.use(id); reseed(6); G.startRace(c.tracks.findIndex(t => t.id === id)); G.race.player.auto = true; G.warm?.();
   const P = WebGL2RenderingContext.prototype; window.orig ||= Object.fromEntries(['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'].map(k => [k, P[k]]));
   window.t = 1000; window.n = 0; window.go = to => { for (const k in orig) P[k] = () => {}; while (n < to) { n++; if (n === to) Object.assign(P, orig); t += 1000 / 60; reseed(1000 + n); setClock(t); G.frame(1 / 60, t / 1000); } }; }, id);
   for (const [i, at] of [120, 420, 1000, 1700, 2400, 3100].entries()) { const state = await page.evaluate(at => { go(at); return [G.race.time.toFixed(2), G.race.player.x.toFixed(4), document.querySelector('#view').toDataURL('image/png')]; }, at);
     const hud = await page.screenshot(); fs.writeFileSync(`out/${tag}/${id}-${i}.png`, hud); fs.writeFileSync(`out/${tag}/${id}-${i}v.png`, Buffer.from(state[2].split(',')[1], 'base64')); if (i === 5) console.log(id, state.slice(0, 2).join(' ')); } }
 console.log(errors); await browser.close(); })();
