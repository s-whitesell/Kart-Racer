const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
/* Opens the real page from a source folder with a stopped draw loop, a fixed clock and seeded chance; window.G reaches inside main.js */
exports.open = async (dir, { w = 960, h = 540, args = [], scale = 1 } = {}) => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info', '--js-flags=--expose-gc', ...args] });
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale }), errors = [];
  page.on('pageerror', e => errors.push(String(e.stack))); page.on('console', m => m.type() === 'error' && !/ERR_|Failed to load/.test(m.text()) && errors.push(m.text()));
  await page.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.pathname.endsWith('three.min.js')) return r.fulfill({ contentType: TYPES['.js'], body: fs.readFileSync(__dirname + '/package/build/three.min.js') });
    if (u.host !== 'game.test') return r.abort();
    const f = path.join(dir, u.pathname === '/' ? 'index.html' : u.pathname); if (!fs.existsSync(f)) return r.fulfill({ status: 404 });
    let body = fs.readFileSync(f, 'utf8');
    if (f.endsWith('main.js')) body = body.replace('globalThis.Sunway = {', 'globalThis.G = { get warm() { try { return warm; } catch { return null; } }, setTeam: () => { team = lineUp(0, 0); team.find(e => e.isPlayer); }, advance, renderer, world, camera, frame, pose, Race, MODES, lineUp, placeRacers, travel, toMenu, startRace, setMode: m => { mode = m; }, setCup: c => { cup = c; }, CUPS, get race() { return race; }, get views() { return views; }, setScreen: s => show(s) };\n  globalThis.Sunway = {').replace('requestAnimationFrame(loop);\n\n', '\n');
    r.fulfill({ contentType: TYPES[path.extname(f)], body });
  });
  await page.addInitScript(() => {
    let s = 12345; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; window.reseed = n => { s = n; }; window.aside = f => { const was = s; f(); s = was; };
    const real = performance.now.bind(performance); window.realNow = real; let fake = 1000; performance.now = () => fake; window.setClock = v => { fake = v; };
  });
  await page.goto('http://game.test/'); await page.waitForFunction(() => window.G || document.querySelector('#loadnote')?.textContent.includes('could not'), null, { timeout: 120000 });
  return { browser, page, errors };
};
