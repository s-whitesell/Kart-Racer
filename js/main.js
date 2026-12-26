/* Screens, rendering, input and the race loop. Rules live in race.js, looks in world/characters/vehicles. */
{
  const $ = id => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cast = Characters.list, rides = Vehicles.list;
  const ORD = n => (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
  const clockText = (t, digits = 2) => { t = Math.floor(t * 10 ** digits + 1e-6) / 10 ** digits; return `${Math.floor(t / 60)}:${(t % 60).toFixed(digits).padStart(digits + 3, '0')}`; };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { $('loadnote').textContent = 'This game needs WebGL, which this browser has turned off or does not support.'; throw e; }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0, 0);
  renderer.debug.checkShaderErrors = false;                    // asking after each one makes the browser wait for it

  const world = World.create(renderer);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 1500);
  let quality = Math.min(devicePixelRatio || 1, 2);
  const gpu = (() => { const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); })();      // for the race log
  function resize() {
    renderer.setPixelRatio(quality);
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    mapWide = 0; drawMap();
  }

  const effects = Effects.create(world.scene, camera), drifts = Drift.create(world.scene, camera, calm), alert = Alert.create(world.scene), hits = Hits.create($('hud')), cinema = Cinema.create(camera, () => world.place, calm), orbit = Orbit.create(camera, cinema.hit, calm);

  /* ---------- pick-screen turntable and portraits ---------- */
  const stage = new THREE.Scene(), stageCam = new THREE.PerspectiveCamera(28, 1, 0.1, 60), turntable = new THREE.Group();
  {
    stage.add(new THREE.HemisphereLight(0xffffff, 0xa8b4d8, 1.7));
    const key = new THREE.DirectionalLight(0xffffff, 2.1); key.position.set(-3, 6, 5); stage.add(key, turntable);
    const p = new Kit.Parts();
    p.cyl('#14233b', [0, -0.16, 0], 2.55, 2.65, 0.22, [0, 0, 0], 48);
    p.cyl('#5d6b80', [0, -0.05, 0], 2.4, 2.4, 0.1, [0, 0, 0], 48);
    p.box('#ffffff', [0, 0.002, 1.55], [0.2, 0.02, 1.1], 0.01); p.box('#ffffff', [0, 0.002, -1.55], [0.2, 0.02, 1.1], 0.01);
    stage.userData.base = p.build({ outline: false, shadow: false });
  }
  const free = o => o && o.traverse(m => { if (m.isMesh) m.geometry.dispose(); });
  function setStage(object, isVehicle) {
    turntable.children.filter(c => c !== stage.userData.base).forEach(c => { turntable.remove(c); free(c); });
    turntable.add(stage.userData.base, object); turntable.rotation.y = -0.45;     // start facing the player, then turn
    stage.userData.view = isVehicle ? { y: 1.55, h: 6.4 } : { y: 1.6, h: 4.7 };
  }
  const shots = document.createElement('canvas'); shots.width = shots.height = 220;
  function portrait(object, y, height, angle) {
    const s = new THREE.Scene(); s.add(...stage.children.filter(c => c.isLight).map(l => l.clone()), object);
    const cam = new THREE.PerspectiveCamera(22, 1, 0.1, 60), d = height / 2 / Math.tan(11 * Math.PI / 180);
    cam.position.set(Math.sin(angle) * d, y + 0.09 * d, Math.cos(angle) * d); cam.lookAt(0, y, 0);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, 220, 220); renderer.clear(); renderer.render(s, cam);
    const g = shots.getContext('2d'); g.clearRect(0, 0, 220, 220); g.drawImage(renderer.domElement, 0, 0);
    free(object);
    return shots.toDataURL('image/png');
  }
  function photoSession(jobs) {
    renderer.setPixelRatio(1); renderer.setSize(220, 220, false);
    const out = jobs.map(j => portrait(...j));
    resize();
    return out;
  }
  let faces = [], mugs = [];

  /* ---------- game state ---------- */
  let screen = 'loading', race = null, views = [], chosen = 0, ride = 0, clock = 0, spare = 0, count = 0, camHead = 0, shown = {}, encore = 0, shake = 0, boardAt = 0, hintTimer, spectating = false, before = 'race';
  const eye = () => race.player || race.eye;                   // whose race is being shown
  const show = name => { screen = name; document.body.dataset.screen = name; mapWide = 0; };

  function placeRacers(grid) {
    views.forEach(v => { world.scene.remove(v.root); free(v.root); });
    race = Race.create(grid, Math.random, { speed: mode.speed, laps: cup.laps });
    if (race.player) { const { skill, seen } = recall(); race.coach = Coach.create(race, { skill, seen, ranges: grid.map(e => e.range) }); }
    views = race.racers.map(r => {
      const v = Characters.driving(cast[r.character], rides[r.vehicle]); v.ready();
      v.flames = v.car.exhaust.map(p => {
        const f = new THREE.Mesh(flameShape, flameSkin); f.position.set(...p); v.car.group.add(f); return f;
      });
      v.lean = 0; v.slide = 0; v.root.rotation.order = 'YXZ';
      world.scene.add(v.root);
      return v;
    });
    views.forEach((v, i) => pose(v, race.racers[i], 1, 0));
    clearPuffs(); effects.reset(); drifts.reset(); hits.clear(); shake = 0; tapped = false;
  }
  const flameShape = new THREE.ConeGeometry(0.17, 0.95, 10).rotateX(-Math.PI / 2).translate(0, 0, -0.45);
  const flameSkin = new THREE.MeshBasicMaterial({ color: '#ffb020' });

  /* The four classes. Speed multiplies everyone's pace, the player's included. Rivals are the same driver in all of them but n150cc (mind),
     and never have a slower or faster kart than the player could. What differs is how well they drive, from 0 to 1 (skill.js):
     levels are the lowest and highest in the field, the others evenly between; in Rivals mode (coach.js) every rival has a range
     of levels of its own instead: the `pack` weakest share the first range, and the others the second */
  const NEURAL = '<svg class="neural" viewBox="0 0 48 40" aria-hidden="true"><path d="M8 10 24 5M8 10l16 15M8 10l16 25M8 30 24 5M8 30l16-15M8 30l16 5M8 10l16 5M8 30l16-5M24 5l16 15M24 15l16 5M24 25l16-5M24 35l16-15"/><circle cx="8" cy="10" r="4.5"/><circle cx="8" cy="30" r="4.5"/><circle cx="24" cy="5" r="4"/><circle cx="24" cy="15" r="4"/><circle cx="24" cy="25" r="4"/><circle cx="24" cy="35" r="4"/><circle cx="40" cy="20" r="5"/></svg>';
  const MODES = [
    { name: '50cc', speed: 0.8, levels: [0.25, 0.6], range: [[0.35, 0.5], [0.45, 0.7]], pack: 5, color: '#1fa864', note: 'Relaxed rivals, gentle speed' },
    { name: '100cc', speed: 0.9, levels: [0.45, 0.8], range: [[0.5, 0.7], [0.65, 0.85]], pack: 5, color: '#1473e6', note: 'Steady rivals, brisk speed' },
    { name: '150cc', speed: 1, levels: [0.7, 1], range: [[0.65, 0.85], [0.8, 1]], pack: 5, color: '#d4243a', note: 'Full speed, strong rivals' },
    { name: 'n150cc', speed: 1, mind: Neural.team(Brain2), levels: [1, 1], range: [[0.65, 0.85], [0.8, 1]], pack: 5, icon: NEURAL, color: '#7a2fd0', note: 'Full speed, neural network rivals' },
  ];
  let mode = MODES[0];
  /* Rivals mode, which is always on. What the coach makes of the player is kept for each class by itself, from race to race and between visits */
  const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage may be off */ } } };
  let meter = false;
  const kept = {}, levelKey = () => `sunway-judged-${mode.name}`;       // kept: for this visit, should storage be off
  function recall() {
    const [skill, seen] = (kept[mode.name] || store.get(levelKey()) || '').split(',').map(parseFloat);
    return skill >= -0.1 && skill <= 1.05 && seen >= 0 ? { skill, seen } : { skill: (mode.range[0][0] + mode.range[1][1]) / 2, seen: 0 };
  }
  const keep = ({ skill, seen }) => store.set(levelKey(), kept[mode.name] = `${skill.toFixed(3)},${seen}`);
  const outOf100 = v => Math.round(Math.max(0, Math.min(1, v)) * 100);
  /* Shift and L: everybody from the highest level down, with their place in the race and how far ahead of the player they are. The player
     is last for as long as they have no level. A number moves once the level is most of a point away from it, and equal
     ones keep their order, so that two close drivers do not keep changing places. A spectator sees it instead of the standings, measured from
     the racer they follow */
  let ranked = [];
  function levels(order) {
    const on = meter && (screen === 'race' || screen === 'watch'), from = eye(); $('levels').hidden = !on; if (!on) return;
    if (ranked[0]?.race !== race) ranked = order.map(r => ({ race, r, points: null }));
    for (const row of ranked) { const v = row.r === race.player ? race.coach?.skill : row.r.ai.level; if (v != null && !(Math.abs(v * 100 - row.points) < 0.8 && row.points != null)) row.points = outOf100(v); }
    ranked.sort((a, b) => (b.points ?? -1) - (a.points ?? -1));
    $('levels').innerHTML = ranked.map(({ r, points }) => { const mine = r === from, place = order.indexOf(r) + 1, far = Math.round(r.progress - from.progress); return `<li class="${mine ? 'me' : ''}"><em>${place}${ORD(place)}</em><img src="${faces[r.character]}" alt=""><i><u style="width:${points ?? 0}%"></u></i><b>${points ?? ''}</b><span>${r === race.player ? 'you' : `${far > 0 ? '+' : ''}${far} m`}</span></li>`; }).join('');
  }
  /* A cup is one race on each of its tracks, in order. Tracks still without scenery wait outside */
  const CUPS = Track.cups().map(c => ({ ...c, tracks: c.tracks.filter(t => World.sets[t.id]) })).filter(c => c.tracks.length);
  let cup = CUPS[0], leg = 0, single = false;                  // single: one race on one track of the cup, without points

  /* Nine different characters: the player's pick plus eight rivals drawn from the rest of the cast (nine for the menu).
     The field stays at nine however large the cast: item odds depend on places */
  const FIELD = 9;
  let team = [], sheets = [];                                  // the same nine drive the whole cup; sheets keeps each race's finishing order
  function regroup() { const me = team.find(e => e.isPlayer), grid = shuffle(team.filter(e => e !== me)); if (me) grid.splice(7, 0, me); return grid; }
  function lineUp(player = -1, vehicle) {
    const rivals = shuffle(cast.map((_, i) => i).filter(i => i !== player)).slice(0, player < 0 ? FIELD : FIELD - 1);
    const garage = shuffle(rides.map((_, i) => i));
    const [lo, hi] = mode.levels, ranges = Coach.groups(mode.range, rivals.length, mode.pack), rank = shuffle(rivals.map((_, i) => i));      // a spread of good and less good drivers, who stay that good for the whole cup
    const grid = rivals.map((c, i) => ({ character: c, mind: mode.mind, level: lo + (hi - lo) * rank[i] / (rivals.length - 1), range: ranges[rank[i]], vehicle: garage[i], bike: rides[garage[i]].kind === 'bike', stats: rides[garage[i]].stats }));
    if (player >= 0) grid.splice(7, 0, { character: player, vehicle, bike: rides[vehicle].kind === 'bike', stats: rides[vehicle].stats, isPlayer: true });
    return grid;
  }

  function toMenu() {
    encore = crossed = 0; document.body.toggleAttribute('data-cheer', false); watching(false); clearTimeout(tally); spectate(false);
    Sound.engine(null); Sound.music(false);
    placeRacers(lineUp());                                  // on whichever track was raced last
    show('menu');
  }
  /* A track that is not standing yet takes a moment to build: put the sign up, let it be drawn, then build */
  function travel(id, then) {
    if (Track.id === id) return then();
    $('loadnote').textContent = `Next stop: ${Track.list.find(t => t.id === id).name}`; show('loading');
    requestAnimationFrame(() => setTimeout(() => { Track.use(id); then(); }, 30));
  }

  function startRace(at = 0) {
    encore = 0; watching(false); clearTimeout(tally); Sound.music(false);
    leg = at; travel(cup.tracks[leg].id, lights);
  }
  function lights() {
    crossed = 0;
    placeRacers(spectating ? lineUp() : regroup());
    race.log = Racelog.create(race, { class: mode.name, classSpeed: mode.speed, classLevels: mode.levels, classRange: mode.range, classPack: mode.pack, rivalsMode: !!race.coach, cup: cup.id, leg: leg + 1, single, replay: sheets.length > (single ? 0 : leg), vehicle: rides[ride].name, character: cast[chosen].id },
      () => ({ width: innerWidth, height: innerHeight, screenRatio: devicePixelRatio, pixelRatio: +quality.toFixed(2), shadows: world.shaded, planner: Planner.P.W, helper: Planner.helped, touch: touchy.matches, gpu }));
    if (spectating) { race.eye = race.racers[0]; cinema.start(); orbit.start(); }
    const p = eye();
    count = calm ? 3.2 : 3.9; clock = performance.now(); spare = 0; camHead = p.h; shown = {}; keys.clear();
    $('order').innerHTML = race.racers.map(() => '<li><b></b><img alt=""><span></span><em></em></li>').join('');
    clearTimeout(hintTimer); $('keys').classList.remove('gone'); banner('');
    show(spectating ? 'watch' : 'race'); cold = true;
    document.activeElement?.blur?.();
    Sound.music(true, Track.id);
    hud(true);
  }

  /* Over the line: FINISHED! and the jingle, once a race. The scoreboard gives them a moment (drift) */
  const CHEER = 2.2; let crossed = 0;                          // when the player crossed the line, by performance.now(); 0: not yet
  function cheer() {
    if (crossed) return;
    crossed = performance.now(); Sound.music(false); Sound.play('finish'); encore = Sound.JINGLE; banner('FINISHED!');
  }
  function finish() {
    Racelog.save(race.log); race.log = null;
    const rows = race.result, me = rows.find(r => r.isPlayer) || rows.find(r => r.id === race.eye.id);
    Sound.engine(null); if (spectating) { Sound.music(false); Sound.play('finish'); encore = Sound.JINGLE; } else if (me.time != null) cheer();      // somebody may have run out of time
    if (!spectating) sheets = [...sheets.slice(0, leg), rows.map(r => r.character)];      // a replay counts instead of the first try
    raceBoard = () => {
      $('resulthead').textContent = spectating ? `${cast[rows[0].character].name} wins!` : me.place === 1 ? 'You won the race!' : `You finished ${me.place}${ORD(me.place)}`;
      $('resultnote').textContent = spectating ? `${mode.name}: ${Track.name}` : `${mode.name}, ${single ? 'single race' : `${cup.name}, race ${leg + 1} of ${cup.tracks.length}`}: ${Track.name}. Positions as you crossed the line`;
      $('next').textContent = scored() ? 'Cup standings' : !single && leg + 1 < cup.tracks.length ? 'Next race' : 'Choose a track';
      $('board').innerHTML = rows.map(r => `<li class="${r === me ? 'me ' : ''}${scored() ? 'scored' : ''}"><b>${r.place}${ORD(r.place)}</b><img src="${faces[r.character]}" alt="">
        <span><strong>${cast[r.character].name}${r.isPlayer ? ' (you)' : ''}</strong><small>${rides[r.vehicle].name}</small></span>
        <span>${r.time != null ? clockText(r.time) : `${race.laps > 1 ? `Lap ${r.lap}, ` : ''}${Math.ceil(r.toGo)} m left`}</span>${scored() ? `<b class="gain">+${Points.worth(r.place)}</b>` : ''}</li>`).join('');
    };
    if (race.coach) keep(race.coach);
    $('watch').hidden = spectating; $('tabs').hidden = !scored(); $('again').textContent = single ? 'Race again' : 'Replay';
    confetti = 90; if (race.player) { Race.goOn(race, mode.mind, race.coach ? Math.max(0, Math.min(1, race.coach.skill)) : mode.levels[1]); cinema.start(); }
    hud(true); show('result'); document.body.toggleAttribute('data-cheer', true); if (performance.now() - crossed > CHEER * 1000) reveal();
  }
  function reveal() {
    document.body.toggleAttribute('data-cheer', false); banner('');
    board('race'); if (scored()) tally = setTimeout(() => board('cup'), 4000);
    $('resulthead').focus({ preventScroll: true });       // not the button: a held drift key would press it
  }

  /* The scoreboard has two sides: this race, then the cup, where the points just won are counted into the totals */
  let raceBoard, tally = 0, side = 'race';
  const scored = () => !spectating && !single;                 // a race that counts for a cup
  function board(which) {
    clearTimeout(tally); side = which; boardAt = performance.now();
    $('tabrace').setAttribute('aria-pressed', which === 'race'); $('tabcup').setAttribute('aria-pressed', which === 'cup');
    if (which === 'race') return raceBoard();
    const now = Points.standings(sheets), then = sheets.length > 1 ? Points.standings(sheets.slice(0, -1)) : now, me = now.find(r => r.character === chosen), done = sheets.length === cup.tracks.length;
    const words = done ? me.place === 1 ? `You win the ${cup.name}!` : `${me.place}${ORD(me.place)} in the ${cup.name}` : `${cup.name} standings`;
    $('resulthead').innerHTML = (done && me.place <= 3 ? TROPHY.replace('trophy', `trophy ${['gold', 'silver', 'bronze'][me.place - 1]}`) : '') + words;
    $('resultnote').textContent = done ? me.place === 1 ? `Final standings after ${sheets.length} races` : `${cast[now[0].character].name} wins the cup. Final standings after ${sheets.length} races` : `After race ${sheets.length} of ${cup.tracks.length}. Next: ${cup.tracks[leg + 1].name}`;
    $('next').textContent = done ? 'Choose a cup' : 'Next race';
    if (done && me.place === 1) confetti = 180;
    const row = (r, place, total) => `<li data-c="${r.character}" class="scored ${r === me ? 'me' : ''}"><b>${place}${ORD(place)}</b><img src="${faces[r.character]}" alt=""><span><strong>${cast[r.character].name}${r === me ? ' (you)' : ''}</strong></span><b class="gain">+${r.gain}</b><span class="total">${total}</span></li>`;
    const settle = () => {                                       // into the new order, each row sliding from where it was
      const was = {}; for (const li of $('board').children) was[li.dataset.c] = li.offsetTop;
      $('board').innerHTML = now.map(r => row(r, r.place, r.total)).join('');
      if (!calm) for (const li of $('board').children) { const by = (was[li.dataset.c] ?? li.offsetTop) - li.offsetTop; if (by) li.animate([{ transform: `translateY(${by}px)` }, { transform: 'none' }], { duration: 450, easing: 'ease-in-out' }); }
    };
    if (calm) return settle();
    const order = then.map(r => now.find(n => n.character === r.character)), from = performance.now();
    $('board').innerHTML = order.map((r, i) => row(r, i + 1, r.total - r.gain)).join('');
    (function count() {                                          // everybody's points tick up together
      const k = Math.floor((performance.now() - from - 600) / 60);
      if (k >= Points.TABLE[0]) return settle();
      if (k > 0) [...$('board').children].forEach((li, i) => { li.lastChild.textContent = order[i].total - order[i].gain + Math.min(k, order[i].gain); });
      tally = setTimeout(count, 60);
    })();
  }

  /* Spectating: nine of the class's rivals, at their fixed levels. The camera stays with one of them, turned by the mouse, or the race cameras film them */
  let cine = false;
  function cinematic(on) { cine = on; document.body.toggleAttribute('data-cine', on); $('cine').setAttribute('aria-pressed', on); if (on) cinema.start(); else orbit.start(); }
  function spectate(on) { spectating = on; document.body.toggleAttribute('data-spectate', on); $('resume').textContent = on ? 'Keep watching' : 'Keep racing'; }
  function follow(r) { if (!r || r === race.eye) return; race.eye = r; Sound.play('click'); hud(true); }
  const neighbour = by => { const order = Race.standings(race), n = order.length; return order[(order.indexOf(race.eye) + by + n) % n]; };      // the next one up or down the order
  function watchRace(dt) {
    if (count > 0) return countdown(dt);
    spare += dt;
    while (spare >= Race.DT) { spare -= Race.DT; Race.step(race); }
    race.events.length = race.honks.length = 0;
    const done = race.racers.filter(r => r.finishTime != null);
    if (done.length === race.racers.length || done.length && race.time > Math.min(...done.map(r => r.finishTime)) + 40) { race.result = Race.board(race); finish(); }      // nobody waits for ever for the last one
    return spare / Race.DT;
  }

  /* The race goes on behind the scoreboard. The board keeps the places the player finished with; put away, it makes room for the live order */
  function watching(on) {
    document.body.toggleAttribute('data-watch', on); $('watch').textContent = on ? 'Scoreboard' : 'Watch race'; $('watch').setAttribute('aria-pressed', on);
    if (on) hud(true);
  }
  function drift(dt) {
    if (document.body.hasAttribute('data-cheer') && performance.now() - crossed > CHEER * 1000) reveal();
    spare += dt;
    while (spare >= Race.DT) { spare -= Race.DT; Race.step(race); }
    race.events.length = race.honks.length = 0;                  // nobody is driving: no horns or bumps in the player's ear
    return spare / Race.DT;
  }
  /* Slide the picture into the part of the screen the scoreboard leaves free */
  function frameUp(on) {
    const box = on && !document.body.hasAttribute('data-watch') ? document.querySelector('#result .card').getBoundingClientRect() : null, free = box ? box.left : 0;
    if (free > 200) camera.setViewOffset(innerWidth, innerHeight, (innerWidth - free) / 2, 0, innerWidth, innerHeight); else if (camera.view?.enabled) camera.clearViewOffset();
  }

  /* ---------- drawing racers ---------- */
  const ease_ = dt => 1 - Math.exp(-12 * dt);
  function pose(v, r, a, dt) {
    const x = r.px + (r.x - r.px) * a, z = r.pz + (r.z - r.pz) * a, y = r.py + (r.y - r.py) * a, h = r.ph + Track.wrapAngle(r.h - r.ph) * a;
    const here = Track.at(r.s), there = Track.at(r.s + 2), rise = Math.atan2(there.y - here.y, 2) * Math.cos(h - here.h);
    if (Track.field || Track.lift) { const nose = Track.rise(r.s + Math.cos(h - here.h), r.d + Math.sin(h - here.h)) - Track.rise(r.s - Math.cos(h - here.h), r.d - Math.sin(h - here.h)), flying = r.vy > 1 || y > Track.rise(r.s, r.d) + here.y + 0.2; v.pitch = (v.pitch || 0) + ((flying ? 0.04 : Math.atan(nose / 2)) - (v.pitch || 0)) * ease_(dt); } else v.pitch = 0;
    const bike = v.vehicle.kind === 'bike', ease = 1 - Math.exp(-9 * dt), quick = Math.min(1, Math.abs(r.v) / 25);
    v.lean += ((bike ? -0.5 : 0.1) * (r.drift ? r.drift * 1.1 : r.steer) * quick - v.lean) * ease;
    v.slide += (r.drift * 0.42 - v.slide) * ease;
    v.root.position.set(x, y, z);
    if (Track.banked) { const c = Math.cos(h - here.h), s = Math.sin(h - here.h), side = r.spin > 0 || r.leap ? 0 : Track.rise(r.s - s, r.d + c) - Track.rise(r.s + s, r.d - c); v.bank = (v.bank || 0) + (Math.atan(side / 2) - (v.bank || 0)) * ease_(dt); } else v.bank = 0;      // leaning with a banked road
    v.root.rotation.set(-rise - v.pitch, h, v.bank);
    // Spin-outs whirl the kart twice and ease to a stop; a solid bump makes it wobble
    const left = r.spin / Race.K.SPIN, whirl = r.spin > 0 ? r.spinDir * 4 * Math.PI * (1 - left * left) : 0, daze = r.stun > 0 ? Math.sin(race.time * 38) * Math.min(1, r.stun * 3) : 0;
    v.tilt.rotation.set(r.boost > 0 ? -0.05 : 0, v.slide + whirl + daze * 0.13, v.lean + daze * 0.16);
    v.tilt.position.y = Math.sin((r.hop / 0.28) * Math.PI) * 0.55 + (race.running ? Math.sin(race.time * 31 + r.id) * 0.012 : 0);
    for (const w of v.car.wheels) { w.spin.rotation.x += (r.v * dt) / w.radius; if (w.steer) w.steer.rotation.y = r.steer * 0.38; }
    if (v.car.bars) v.car.bars.rotation.y = r.steer * 0.22;
    for (const f of v.flames) { f.visible = r.boost > 0; if (f.visible) f.scale.setScalar(0.8 + Math.random() * 0.6); }
    const away = camera.position.distanceTo(v.root.position), far = away > 70 ? 2 : away * 1.66 > 31 * camera.projectionMatrix.elements[5] ? 1 : 0;      // one simple mesh from where its parts are drawn simply anyway (Kit), from 70 m without its outline
    if (far !== v.far) { v.far = far; v.distant(far > 0, far < 2); }
  }

  /* Sparks, dust and confetti share one pool */
  const POOL = 220, bits = [], hidden = new THREE.Matrix4().makeScale(0, 0, 0), m4 = new THREE.Matrix4(), tint = new THREE.Color();
  const sparks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial(), POOL);
  sparks.frustumCulled = false; for (let i = 0; i < POOL; i++) { sparks.setMatrixAt(i, hidden); sparks.setColorAt(i, tint); }
  world.scene.add(sparks);
  let slot = 0, confetti = 0;
  function spit(x, y, z, vx, vy, vz, life, size, color, heavy = 14) {
    bits[slot] = { x, y, z, vx, vy, vz, life, full: life, size, heavy }; sparks.setColorAt(slot, tint.set(color)); sparks.instanceColor.needsUpdate = true;
    slot = (slot + 1) % POOL;
  }
  function particles(dt) {
    const rnd = k => (Math.random() - 0.5) * k;
    if (race.running && Track.field) for (const r of race.racers) if (r.soil && r.v > 12 && Math.random() < dt * (r.soil === 2 ? 60 : 16) && Math.abs(r.x - eye().x) + Math.abs(r.z - eye().z) < 90)
      spit(r.x - Math.sin(r.h) * 1.4 + rnd(1.8), r.y + 0.3, r.z - Math.cos(r.h) * 1.4 + rnd(1.8), Math.sin(r.vh) * r.v * 0.35 + rnd(5), 3 + Math.random() * 4, Math.cos(r.vh) * r.v * 0.35 + rnd(5), 0.7, r.soil === 2 ? 1.9 : 1, r.soil === 2 ? (Track.surf ? '#7fe6dc' : '#5a3a20') : Track.field.dust || '#7dbb49');
    if (race.running) for (const [i, r] of race.racers.entries()) if (r.boost > 0 && r.isPlayer && !drifts.paying(i)) {      // a boost that no drift earned; drift.js draws the others
      const c = '#ffb020', b = -1.3, side = Math.random() < 0.5 ? 0.9 : -0.9;
      const h = r.h + r.drift * 0.4, sx = Math.sin(h), cz = Math.cos(h);
      spit(r.x + sx * b + cz * side, r.y + 0.2, r.z + cz * b - sx * side, -sx * 4 + rnd(5), 2 + Math.random() * 3, -cz * 4 + rnd(5), 0.4, 1, c);
    }
    if (screen === 'result' && confetti > 0 && !calm) for (let i = 0; i < 2; i++, confetti--) {
      const p = eye(); spit(p.x + rnd(9), p.y + 7 + rnd(2), p.z + rnd(9), rnd(3), 0, rnd(3), 3, 1.3, ['#ff4b3e', '#ffd21f', '#35c8ff', '#ff7ab8', '#7ddc4a'][slot % 5], 2);
    }
    let flying = false;
    bits.forEach((b, i) => {
      if (!b) return;
      b.life -= dt;
      flying = true;
      if (b.life <= 0) { bits[i] = null; sparks.setMatrixAt(i, hidden); return; }
      b.vy -= b.heavy * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      m4.makeRotationY(b.life * 9).scale(tmp.setScalar(b.size * Math.min(1, (b.life / b.full) * 2))).setPosition(b.x, b.y, b.z);
      sparks.setMatrixAt(i, m4);
    });
    if (sparks.visible = flying) sparks.instanceMatrix.needsUpdate = true;
  }
  const tmp = new THREE.Vector3();

  /* Exhaust: soft puffs from the pipes while on the gas. Thick when gaining speed, light wisps once at
     top speed, none when braking, coasting or boosting (boosts have their own flames). */
  const PUFFS = 150, puffs = [];
  const smoke = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), new THREE.MeshToonMaterial({ color: '#f2f4f8', gradientMap: Kit.ramp, transparent: true, opacity: 0.8, depthWrite: false }), PUFFS);
  smoke.frustumCulled = false;
  world.scene.add(smoke);
  let puffSlot = 0;
  function clearPuffs() { puffs.length = smoke.count = 0; }
  function exhaust(dt) {
    if (race.running && dt > 0) race.racers.forEach((r, i) => {
      const v = views[i], gain = (r.v - (v.speed ?? r.v)) / dt;
      v.speed = r.v; v.push = (v.push || 0) + (gain - (v.push || 0)) * Math.min(1, dt * 10);
      if (!r.input.gas || r.input.brake || r.boost > 0 || r.spin > 0 || v.root.position.distanceTo(camera.position) > 90) { v.due = 0; return; }
      const hard = Math.min(1, Math.max(0, v.push / 14)), every = 0.11 - 0.05 * hard;
      for (v.due = Math.min(0.2, (v.due || 0) + dt); v.due >= every; v.due -= every) {
        const pipes = v.car.exhaust, pipe = pipes[(v.pipe = (v.pipe || 0) + 1) % pipes.length];
        v.car.group.localToWorld(tmp.set(...pipe));
        // carried along with the vehicle, so puffs trail from the pipe instead of flying at the camera
        const keep = r.v - 3 - 3 * hard, side = () => (Math.random() - 0.5) * 0.9;
        puffs[puffSlot] = { x: tmp.x, y: tmp.y, z: tmp.z, vx: Math.sin(r.vh) * keep + side(), vy: 0.7 + Math.random() * 0.5, vz: Math.cos(r.vh) * keep + side(), age: 0, life: 0.45 + 0.13 * hard, size: 0.2 + 0.11 * hard + Math.random() * 0.04 };
        puffSlot = (puffSlot + 1) % PUFFS;
      }
    });
    let n = 0; puffs.forEach((b, i) => {
      if (!b) return;
      b.age += dt;
      if (b.age >= b.life) { puffs[i] = null; return; }
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      const q = b.age / b.life, size = b.size * (q < 0.55 ? 0.45 + q : 1 - ((q - 0.55) / 0.45) ** 2);      // swell, then shrink away
      smoke.setMatrixAt(n++, m4.makeScale(size, size, size).setPosition(b.x, b.y, b.z));
    });
    smoke.count = n; smoke.visible = n > 0; smoke.instanceMatrix.clearUpdateRanges(); if (n) { smoke.instanceMatrix.addUpdateRange(0, n * 16); smoke.instanceMatrix.needsUpdate = true; }
  }
  clearPuffs();

  /* ---------- cameras ---------- */
  function chase(a, dt) {
    const r = race.player, x = r.px + (r.x - r.px) * a, z = r.pz + (r.z - r.pz) * a, y = r.py + (r.y - r.py) * a;
    camHead += Track.wrapAngle(r.vh - camHead) * (1 - Math.exp(-6 * dt));
    const rear = keys.has('behind') && count <= 0, face = camHead + (rear ? Math.PI : 0);       // look behind: a clean cut to the front of the kart, facing back
    const intro = Math.max(0, count - 3) / 0.9, tall = innerHeight > innerWidth;
    const back = (tall ? 10.5 : 8.8) + intro * 10, up = (tall ? 5.4 : 4.5) + intro * 7;
    camera.position.set(x - Math.sin(face) * back, y + up, z - Math.cos(face) * back);
    if (shake > 0.01 && !calm) { camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; }
    shake *= Math.exp(-7 * dt);
    camera.lookAt(x + Math.sin(face) * 7, y + 1.7, z + Math.cos(face) * 7);
    const want = (tall ? 74 : 62) + (calm ? 0 : (r.boost > 0 ? 12 : 0) + r.draft * 5);
    camera.fov += (want - camera.fov) * (1 - Math.exp(-7 * dt)); camera.updateProjectionMatrix();
  }
  /* ---------- heads-up display ---------- */
  const mapCv = $('map');
  let mapFit = null, mapAt = 0;
  Track.follow(() => { mapFit = null; });
  /* The track itself is painted once, whenever the course or the size changes, and copied under the racers after that */
  const ground = document.createElement('canvas');
  function paintGround(g, w, h, k) {
    g.setTransform(k, 0, 0, k, 0, 0);
    g.beginPath(); Track.pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...mapFit(p))); g.closePath(); g.lineJoin = 'round';
    g.lineWidth = 12; g.strokeStyle = '#14233b'; g.stroke(); g.lineWidth = 6.5; g.strokeStyle = '#ffffff'; g.stroke();
    const broad = Track.pts.filter(p => p.half > Track.HALF + 2);              // a highway shows as a wider road
    if (broad.length && !Track.field) for (const [wide, color] of [[15, '#14233b'], [9.5, '#ffffff']]) { g.beginPath(); broad.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...mapFit(p))); g.lineWidth = wide; g.strokeStyle = color; g.stroke(); }
    if (Track.zones.dirt) { const [a, b] = Track.zones.dirt; g.beginPath(); Track.pts.filter(p => p.s >= a && p.s <= b).forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...mapFit(p))); g.lineWidth = 6.5; g.strokeStyle = '#d9a066'; g.stroke(); }      // a dirt road
    if (Track.field || Track.blocks || Track.alley) {                              // open ground with its paths, and the back streets
      const path = (list, close) => { g.beginPath(); list.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...mapFit(p))); if (close) g.closePath(); }, { field, blocks, city, alley } = Track;
      if (field) {
        const run = Track.pts.filter(p => field.along(p.s) < 1), rim = e => run.map(p => Track.point(p.s, e * p.half)); path([...rim(1), ...rim(-1).reverse()], true); g.lineWidth = 5.5; g.strokeStyle = '#14233b'; g.stroke(); g.fillStyle = field.colors?.[0] || '#8ccb55'; g.fill();
        for (const k of field.trails.keys()) { path(run.map(p => Track.point(p.s, field.trail(k, p.s)))); g.lineWidth = 2.6; g.strokeStyle = field.colors?.[1] || '#a8733a'; g.stroke(); }
      }
      if (alley) for (const span of alley.spans) { path(Track.pts.flatMap((p, i) => p.s < span.from || p.s > span.to ? [] : (alley.d[i] === alley.d[i] ? [Track.point(p.s, Math.max(alley.d[i], alley.d[i] * 1.7 - 5))] : []))); g.lineWidth = 6; g.strokeStyle = '#14233b'; g.stroke(); g.lineWidth = 2.6; g.strokeStyle = '#ffd21f'; g.stroke(); path(Track.pts.filter(p => p.s > span.from - 8 && p.s < span.to + 8)); g.lineWidth = 6.5; g.strokeStyle = '#ffffff'; g.stroke(); }
      if (city) {                                            // a grid of streets
        const run = Track.pts.filter(p => p.s < Track.zones.town), rim = e => run.map(p => Track.point(p.s, e * p.half)); path([...rim(1), ...rim(-1).reverse()], true); g.lineWidth = 5.5; g.strokeStyle = '#14233b'; g.stroke(); g.fillStyle = '#ffffff'; g.fill();
      }
      if (blocks) {                                          // houses, parks and paddocks that the race goes round
        const inside = ({ up, down }) => [...up, ...[...down].reverse()].map(([s, d]) => Track.point(s, Math.max(-Track.at(s).half, Math.min(Track.at(s).half, d))));
        for (const b of Track.lawns || []) { path(inside(b), true); g.fillStyle = '#8ccb55'; g.fill(); }
        for (const b of blocks) if (b.kind !== 'grove' && b.kind !== 'fountain') { path(inside(b), true); g.fillStyle = b.up[0][0] < Track.zones.town ? '#5b6f8f' : '#4f8f3c'; g.fill(); }
      }
    }
  }
  /* A racer's face in its ring, painted once for each size: cutting nine round pictures out sixty times a second is slow */
  let coins = {}, mapWide = 0;
  function coin(who, size, k, mine) {
    const name = `${who},${size},${k},${mine}`, draw = () => {
      const c = document.createElement('canvas'), half = Math.ceil((size + 3) * k); c.width = c.height = half * 2;
      const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, half, half);
      g.save(); g.beginPath(); g.arc(0, 0, size, 0, 7); g.fillStyle = pale(tileColor(cast[who])); g.fill(); g.clip(); g.drawImage(mugs[who], -size, -size, size * 2, size * 2); g.restore();
      g.beginPath(); g.arc(0, 0, size, 0, 7); g.lineWidth = 4.5; g.strokeStyle = '#14233b'; g.stroke();
      g.lineWidth = 2.5; g.strokeStyle = tileColor(cast[who]); if (mine) g.strokeStyle = '#ffd21f'; g.stroke();
      return c;
    };
    return coins[name] || (mugs[who].complete ? coins[name] = draw() : draw());
  }
  function drawMap() {
    // The track, plus every racer as a round close-up of their face. Player largest, on top, with a heading pointer.
    const w = (mapWide ||= mapCv.clientWidth) || 190, h = w / 1.15, k = Math.min(devicePixelRatio || 1, 2), g = mapCv.getContext('2d');
    if (mapCv.width !== Math.round(w * k)) { mapCv.width = Math.round(w * k); mapCv.height = Math.round(h * k); mapFit = null; }
    if (!mapFit) {
      const xs = Track.pts.map(p => p.x), zs = Track.pts.map(p => p.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
      const s = Math.min((w - 44) / (x1 - x0), (h - 44) / (z1 - z0));
      mapFit = p => [w / 2 - (p.x - (x0 + x1) / 2) * s, h / 2 - (p.z - (z0 + z1) / 2) * s];   // seen from above, start straight at the bottom
      mapFit.scale = s; ground.width = mapCv.width; ground.height = mapCv.height; paintGround(ground.getContext('2d'), w, h, k);
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, mapCv.width, mapCv.height); g.drawImage(ground, 0, 0); g.setTransform(k, 0, 0, k, 0, 0); g.lineJoin = 'round';
    const mine = race && eye(); if (!mine || !mugs.length) return;

    const small = Math.max(8, w * 0.043), big = small * 1.25, now = performance.now(), pins = Pins.layout(race.racers, mapFit, mapFit.scale, r => r === mine ? big : small, Math.min(0.1, (now - mapAt) / 1000)); mapAt = now;
    for (const p of pins) { p.sx = Math.max(p.size + 2, Math.min(w - p.size - 2, p.x)); p.sy = Math.max(p.size + 2, Math.min(h - p.size - 2, p.y)); }
    pins.reverse().sort((a, b) => (a.r === mine) - (b.r === mine));             // leaders over followers, the player over everybody
    for (const { r, sx, sy, size } of pins) {
      if (r === mine) {
        const [hx, hy] = mapFit({ x: r.x + Math.sin(r.h) * 30, z: r.z + Math.cos(r.h) * 30 }), [x, y] = mapFit(r);
        g.save(); g.translate(sx, sy); g.rotate(Math.atan2(hy - y, hx - x)); g.beginPath(); g.moveTo(size + 8, 0); g.lineTo(size - 1, 7); g.lineTo(size - 1, -7); g.closePath();
        g.fillStyle = '#ff4b3e'; g.lineWidth = 2; g.strokeStyle = '#14233b'; g.fill(); g.stroke(); g.restore();
      }
      const c = coin(r.character, size, k * 2, r === mine), wide = c.width / k / 2;      // twice as fine, so that it stays crisp between two pixels
      g.drawImage(c, sx - wide / 2, sy - wide / 2, wide, wide);
    }
  }
  let bannerTimer;
  function banner(text, ms = 0, warn = false) {
    const b = $('banner'); clearTimeout(bannerTimer);
    if (b.textContent !== text) { b.textContent = text; b.className = warn ? 'warn' : ''; void b.offsetWidth; if (text && !warn) b.classList.add('show'); }
    if (ms) bannerTimer = setTimeout(() => { b.textContent = ''; }, ms);
  }
  let hudAt = 0, turn = 0;                                       // the minimap and the engine sounds take turns: every other picture is plenty for either
  const drawLap = p => { $('lap').textContent = `Lap ${Math.min(race.laps, p.laps + 1)}/${race.laps}`; };
  function hud(force) {
    const p = eye(), order = Race.standings(race), place = order.indexOf(p) + 1;
    if (place !== shown.place) {
      $('placenum').textContent = place; $('placeord').textContent = ORD(place);
      const el = $('place'); el.className = place === 1 ? 'first' : ''; if (shown.place && place < shown.place) { void el.offsetWidth; el.classList.add('up'); }
      shown.place = place;
    }
    const time = clockText(race.time, 1), pace = Math.round(Math.abs(p.v) * 3.2 * (unit === 'mi/h' ? 0.6214 : 1));      // the page is only touched when a number changes
    if (time !== shown.time) $('clock').textContent = shown.time = time; if (pace !== shown.pace) $('kmh').textContent = shown.pace = pace;
    if (force || turn) drawMap();
    const now = performance.now();
    if (!force && now - hudAt < 200) return;
    hudAt = now; levels(order); if (screen === 'race') return drawLap(p);
    if (spectating) {
      const c = cast[p.character]; $('starplace').textContent = place + ORD(place); $('starname').textContent = c.name; $('starride').textContent = rides[p.vehicle].name;
      if ($('starface').dataset.of !== c.name) { $('starface').src = faces[p.character]; $('starface').dataset.of = c.name; }
    }
    drawLap(p);
    [...$('order').children].forEach((li, i) => {
      const r = order[i], c = cast[r.character], key = `${r.id},${r.laps},${r.finishTime != null},${r === p}`;
      if (li.dataset.key === key) return;
      li.dataset.key = key; li.className = r === p ? 'me' : '';
      const [n, img, name, lap] = li.children;
      n.textContent = i + 1; img.src = faces[r.character]; name.textContent = c.name; lap.textContent = r.finishTime != null ? clockText(r.finishTime, 1) : `Lap ${Math.min(race.laps, r.laps + 1)}`;
    });
  }

  /* ---------- input ---------- */
  let tapped = false, tapBack = false;
  const tapItem = () => { tapped = true; tapBack = keys.has('down') || keys.has('behind'); };       // remember the direction too, in case both are let go at once
  // A quick item press waits here for the next physics step
  const keys = new Set(), MAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'drift', KeyQ: 'item', KeyC: 'item', KeyE: 'behind', ShiftLeft: 'drift', ShiftRight: 'drift' };
  const touchy = matchMedia('(pointer: coarse)');
  addEventListener('keydown', e => {
    if (MAP[e.code] && (screen === 'race' || screen === 'paused')) keys.add(MAP[e.code]);     // keep tracking while paused
    if (MAP[e.code] === 'item' && screen === 'race' && !e.repeat) tapItem();
    if (screen === 'race' && MAP[e.code]) e.preventDefault();
    else if (screen === 'watch' && /^(up|down|left|right)$/.test(MAP[e.code])) { e.preventDefault(); if (!e.repeat) follow(neighbour(/up|left/.test(MAP[e.code]) ? -1 : 1)); }
    else if (e.code === 'Escape' || e.code === 'KeyP') { if (screen === 'race' || screen === 'watch') pause(); else if (screen === 'paused') resume(); }
    else if (e.code === 'KeyL' && e.shiftKey && (screen === 'race' || screen === 'watch')) { if (!e.repeat) { meter = !meter; hud(true); } }
    else if (e.code === 'KeyC' && screen === 'watch' && !e.repeat) cinematic(!cine);
    else if (e.code === 'KeyM' && (screen === 'race' || screen === 'watch' || screen === 'paused')) mute();
    else if ((screen === 'mode' || screen === 'cup') && e.code.startsWith('Arrow')) {
      const all = [...$(screen + 's').querySelectorAll('button')], to = all.indexOf(document.activeElement) + (/Left|Up/.test(e.code) ? -1 : 1);
      all[Math.max(0, Math.min(all.length - 1, to))].focus(); e.preventDefault();
    }
    else if ((screen === 'character' || screen === 'vehicle') && e.code.startsWith('Arrow')) {
      const veh = screen === 'vehicle', host = $(veh ? 'vehtiles' : 'chartiles'), n = host.children.length, wide = getComputedStyle(host).gridTemplateColumns.split(' ').length, by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -wide, ArrowDown: wide }[e.code], to = (veh ? ride : chosen) + by;
      if (to >= 0 && to < n) { (veh ? pickRide : pickCharacter)(to); host.children[to].focus(); }
      e.preventDefault();
    }
  });
  addEventListener('keyup', e => { if (MAP[e.code]) keys.delete(MAP[e.code]); });
  addEventListener('blur', () => { keys.clear(); if (screen === 'race') pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && (screen === 'race' || screen === 'watch')) pause(); else if (screen === 'result') Sound.music(!document.hidden && encore <= 0); });
  addEventListener('contextmenu', e => { if (screen === 'race') e.preventDefault(); });
  document.querySelectorAll('#touch button').forEach(b => {
    const off = () => (/left|right/.test(b.dataset.k) ? [...b.parentElement.children] : [b]).forEach(o => { keys.delete(o.dataset.k); o.classList.remove('on'); });
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); keys.add(b.dataset.k); b.classList.add('on'); if (b.dataset.k === 'item') tapItem(); });
    b.addEventListener('pointermove', e => {                    // a thumb can slide between the two steering buttons
      const pair = { left: 'right', right: 'left' }[b.dataset.k];
      if (!pair || !b.hasPointerCapture(e.pointerId)) return;
      const box = b.parentElement.getBoundingClientRect(), now = e.clientX < box.left + box.width / 2 ? 'left' : 'right';
      keys.delete(now === 'left' ? 'right' : 'left'); keys.add(now);
      b.parentElement.querySelectorAll('button').forEach(o => o.classList.toggle('on', o.dataset.k === now));
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, off);
  });
  /* A spectator turns the camera by just moving the mouse, or by dragging a finger, and zooms with the wheel */
  let finger = null, still = 0;
  const roaming = () => screen === 'watch' && !cine, view = $('view');
  addEventListener('pointermove', e => {
    if (!roaming() || e.target !== view) { still = 0; return; }
    if (e.pointerType === 'mouse') { if ((still += Math.abs(e.movementX) + Math.abs(e.movementY)) > 10) orbit.turn(e.movementX, e.movementY); }      // a nudge of the table does not count
    else if (finger?.id === e.pointerId) { orbit.turn((e.clientX - finger.x) * 1.6, (e.clientY - finger.y) * 1.6); finger.x = e.clientX; finger.y = e.clientY; }
  });
  view.addEventListener('pointerdown', e => { if (roaming() && e.pointerType !== 'mouse') { finger = { id: e.pointerId, x: e.clientX, y: e.clientY }; view.setPointerCapture(e.pointerId); } });
  view.addEventListener('dblclick', () => { if (roaming()) orbit.behind(); still = 0; });
  view.addEventListener('wheel', e => { if (roaming()) { orbit.zoom(e.deltaMode ? e.deltaY * 30 : e.deltaY); e.preventDefault(); } }, { passive: false });
  /* Many keyboards cannot report Q, or E, while W and S are both down: it never reaches the browser. C and the mouse get through */
  view.addEventListener('pointerdown', e => { if (screen === 'race' && e.pointerType === 'mouse' && e.button === 0) tapItem(); });
  function readInput() {
    const i = race.player.input;
    i.steer = (keys.has('left') ? 1 : 0) - (keys.has('right') ? 1 : 0);
    i.brake = keys.has('down');
    i.gas = keys.has('up') || touchy.matches;               // touch drivers accelerate automatically
    i.item = tapped;
    i.back = keys.has('behind') || (tapped && tapBack);     // throw behind, without braking
    i.drift = keys.has('drift');
  }

  /* Speed in km/h or mi/h, kept between visits */
  let unit = store.get('sunway-unit') === 'mi/h' ? 'mi/h' : 'km/h';
  function units(to = unit) {
    unit = to; $('unit').textContent = unit; for (const b of $('units').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.unit === unit);
    if (race?.player && 'pace' in shown) hud();
  }
  /* What is being raced, for the pause menu */
  function where() {
    const lines = [`${spectating ? 'Watching ' : ''}${mode.name}`, ...(single ? ['Single race', Track.name] : [cup.name, `${spectating ? 'Track' : 'Race'} ${leg + 1} of ${cup.tracks.length}: ${Track.name}`])];
    $('where').replaceChildren(...lines.map((text, i) => Object.assign(document.createElement(i < 2 ? 'b' : 'span'), { textContent: text })));
  }
  function pause() { if (screen !== 'race' && screen !== 'watch') return; before = screen; race.log?.paused(); document.querySelectorAll('#touch .on').forEach(b => { b.classList.remove('on'); keys.delete(b.dataset.k); }); Sound.engine(null); Sound.music(false); where(); show('paused'); $('resume').focus(); }
  function resume() { clock = performance.now(); smooth.rest(); show(before); document.activeElement?.blur?.(); Sound.music(true); }
  const ICONS = {
    on: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l6 5V4L7 9zM16 8a5 5 0 0 1 0 8M18 5a9 9 0 0 1 0 14" stroke="#14233b" stroke-width="2"/></svg>',
    off: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l6 5V4L7 9z"/><path d="M16 9l6 6m0-6l-6 6" stroke="#14233b" stroke-width="2.5"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
  };
  function muteIcon() { $('mute').innerHTML = Sound.muted ? ICONS.off : ICONS.on; $('mute').setAttribute('aria-label', Sound.muted ? 'Turn sound on' : 'Mute sound'); }
  function mute() { Sound.toggle(); muteIcon(); $('mute').blur(); }

  /* ---------- pick screens ---------- */
  function tiles(host, items, onPick) {
    host.innerHTML = items.map(i => `<button aria-pressed="false" style="--c:${i.color}"><img src="${i.src}" alt=""><span>${i.name}</span></button>`).join('');
    [...host.children].forEach((b, i) => { b.onclick = () => { Sound.play('click'); onPick(i); }; });
  }
  const press = (host, n) => [...host.children].forEach((b, i) => b.setAttribute('aria-pressed', i === n));
  const tileColor = c => c.ring || c.paint;
  const pale = c => '#' + new THREE.Color(c).lerp(new THREE.Color('#ffffff'), 0.62).getHexString();
  function pickCharacter(i) {
    chosen = i; press($('chartiles'), i); setStage(Characters.standing(cast[i]), false);
    $('charname').textContent = cast[i].name; $('chartag').textContent = cast[i].tag; $('charok').textContent = `Race as ${cast[i].name}`;
  }
  function pickRide(i) {
    ride = i; const v = rides[i]; press($('vehtiles'), i); setStage(Characters.driving(cast[chosen], v).root, true);
    $('vehname').textContent = v.name; $('vehtag').textContent = v.blurb;
    const bar = (name, x, lo, hi) => `<dt>${name}</dt><dd><i style="width:${Math.round(18 + 82 * (x - lo) / (hi - lo))}%"></i></dd>`;
    $('stats').innerHTML = bar('Top speed', v.stats.speed, 0.985, 1.04) + bar('Acceleration', v.stats.accel, 0.88, 1.1) + bar('Handling', v.stats.handling, 0.92, 1.1) + bar('Weight', v.stats.weight, 0.75, 1.4);
  }
  const EYE = '<svg class="neural" viewBox="0 0 48 40" aria-hidden="true"><path d="M3 20C10 9 17 5 24 5s14 4 21 15C38 31 31 35 24 35S10 31 3 20z"/><circle cx="24" cy="20" r="8" fill="#7a2fd0"/></svg>';
  /* Every class can be driven or just watched */
  $('modes').innerHTML = MODES.map(m => `<div style="--c:${m.color}"><button class="drive"><b>${m.icon || ''}${m.name}</b><span>${m.note}</span></button><button class="spectate" aria-label="Spectate ${m.name}">${EYE}Spectate</button></div>`).join('');
  [...$('modes').children].forEach((box, i) => [...box.children].forEach((b, watch) => { b.onclick = () => { spectate(!!watch); mode = MODES[i]; Sound.play('click'); toCups(); }; }));
  function toModes() { show('mode'); $('modes').children[MODES.indexOf(mode)].children[+spectating].focus(); }
  /* Each cup shows its tracks, drawn as on the minimap */
  function outline(id) {
    const { pts } = Track.course(id), xs = pts.map(p => -p.x), ys = pts.map(p => -p.z), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y, k = 84 / Math.max(w, h);
    const d = pts.map((_, i) => `${((xs[i] - x - w / 2) * k + 50).toFixed(1)} ${((ys[i] - y - h / 2) * k + 50).toFixed(1)}`).filter((_, i) => i % 4 === 0).join('L');
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M${d}Z"/><path d="M${d}Z"/></svg>`;
  }
  const TROPHY = '<svg class="trophy" viewBox="0 0 48 48" aria-hidden="true"><path d="M13 9H5c0 9 4 14 11 15M35 9h8c0 9-4 14-11 15" fill="none"/><path d="M12 5h24v12c0 8-5 13-12 13S12 25 12 17zM21 29h6v7h-6zM14 36h20v7H14z"/></svg>';
  /* A driver picks a whole cup or any one track of it, a spectator one track */
  const outlines = {};
  function toCups() {
    $('cuphead').textContent = spectating ? `Watch ${mode.name}: choose a track` : 'Choose a cup or one track';
    $('cups').innerHTML = CUPS.map(c => `<div class="sign" style="--c:${c.color}">${spectating ? `<b>${CupIcons[c.id] || TROPHY}${c.name}</b>` : `<button class="whole"><b>${CupIcons[c.id] || TROPHY}${c.name}</b><span>Race all ${c.tracks.length}</span></button>`}
      <span class="stops">${c.tracks.map(t => `<button>${outlines[t.id] ||= outline(t.id)}${t.name}</button>`).join('')}</span></div>`).join('');
    [...$('cups').children].forEach((sign, i) => {
      const pick = (alone, then) => () => { cup = CUPS[i]; single = alone; Sound.play('click'); then(); };
      if (!spectating) sign.querySelector('.whole').onclick = pick(false, toCharacters);
      sign.querySelectorAll('.stops button').forEach((b, k) => { b.onclick = spectating ? pick(false, () => startRace(k)) : pick(true, () => { leg = k; toCharacters(); }); });
    });
    show('cup');
    const sign = $('cups').children[CUPS.indexOf(cup)]; (spectating || single ? sign.querySelectorAll('.stops button')[Math.min(leg, cup.tracks.length - 1)] : sign.querySelector('.whole')).focus();
  }
  function toCharacters() { show('character'); pickCharacter(chosen); }
  function toVehicles() {
    const c = cast[chosen];
    const pics = photoSession(rides.map(v => [v.build(c.paint, c.trim).group, 1.05, 3.8, 0.75]));
    tiles($('vehtiles'), rides.map((v, i) => ({ name: v.name, src: pics[i], color: pale(c.paint === '#f1f5fa' ? c.trim : c.paint) })), pickRide);
    show('vehicle'); pickRide(ride);
  }

  $('start').onclick = () => { Sound.init(); Sound.play('click'); toModes(); };
  $('modeback').onclick = () => show('menu');
  $('cupback').onclick = toModes;
  $('charback').onclick = toCups;
  $('charok').onclick = () => { Sound.play('click'); toVehicles(); };
  $('vehback').onclick = toCharacters;
  $('vehok').onclick = () => { team = lineUp(chosen, ride); sheets = []; startRace(single ? leg : 0); };
  $('next').onclick = () => { if (performance.now() - boardAt < 700) return; if (scored() && side === 'race') { watching(false); board('cup'); } else if (!single && leg + 1 < cup.tracks.length) startRace(leg + 1); else { const on = spectating; toMenu(); spectate(on); toCups(); } };
  $('again').onclick = () => { if (performance.now() - boardAt > 700) startRace(leg); };
  $('watch').onclick = () => { if (performance.now() - boardAt > 700) watching(!document.body.hasAttribute('data-watch')); };
  $('tabrace').onclick = () => board('race'); $('tabcup').onclick = () => board('cup');
  $('cine').innerHTML = EYE.replace(' class="neural"', ' fill="#fff" stroke="#14233b" stroke-width="4"'); $('cine').onclick = () => { cinematic(!cine); Sound.play('click'); $('cine').blur(); };
  $('tomenu').onclick = toMenu;
  $('quit').onclick = toMenu;
  $('resume').onclick = resume;
  $('pause').onclick = pause; for (const b of $('units').querySelectorAll('button')) b.onclick = () => { units(b.dataset.unit); store.set('sunway-unit', unit); Sound.play('click'); };
  units();
  $('mute').onclick = mute;
  $('ahead').onclick = () => { follow(neighbour(-1)); $('ahead').blur(); };
  $('behind').onclick = () => { follow(neighbour(1)); $('behind').blur(); };
  $('order').onclick = e => { const n = [...$('order').children].indexOf(e.target.closest('li')); if (screen === 'watch' && n >= 0) follow(Race.standings(race)[n]); };
  $('levels').onpointerdown = e => { const row = ranked[[...$('levels').children].indexOf(e.target.closest('li'))]; if (screen === 'watch' && row) follow(row.r); };      // not a click: the rows are made anew too often for one
  $('pause').innerHTML = ICONS.pause; muteIcon();

  /* ---------- main loop ---------- */
  function countdown(dt) {
    const last = Math.ceil(count); count -= dt; const now = Math.ceil(count);
    if (count <= 0) { race.running = true; banner('GO!', 900); Sound.play('go'); hintTimer = setTimeout(() => $('keys').classList.add('gone'), 7000); }
    else if (now <= 3 && (now !== last || $('banner').textContent === '')) { banner(String(now)); Sound.play('count'); }
    return 1;
  }
  function advance(dt) {
    if (count > 0) return countdown(dt);
    readInput();
    spare += dt;
    while (spare >= Race.DT) { spare -= Race.DT; const over = Race.step(race); race.log?.step(); if (over) { race.events.length = 0; finish(); return 1; } tapped = race.player.input.item = false; }
    for (const h of race.honks.splice(0)) Sound.horn(h, race.player, keys.has('behind'));
    const home = race.player.laps >= race.laps; if (home) cheer();      // the race goes on until everybody is home
    for (const e of race.events.splice(0)) {
      if (e === 'lap' && home) continue;                       // the last crossing starts no new lap
      if (e.startsWith('hit')) hits.show(race.combo);
      Sound.play(e);
      shake = Math.max(shake, { bump: 0.35, spin: 0.7, boom: 0.6 }[e] || 0);
      if (e === 'lap') banner(race.player.laps === race.laps - 1 ? 'FINAL LAP' : `LAP ${race.player.laps + 1}`, 1600);
    }
    if (race.player.wrong > 0.7) banner('WRONG WAY', 0, true); else if ($('banner').textContent === 'WRONG WAY') banner('');
    return spare / Race.DT;
  }

  let raced = 0, drawn = 0;                                      // of the last picture: ms spent on the race, and in three.js
  function frame(dt, t) {
    let a = 1; const from = performance.now(); turn ^= 1;
    if ((screen === 'race' || screen === 'result') && encore > 0 && (encore -= dt) <= 0) Sound.music(true);      // after the jingle
    if (screen === 'race') a = advance(dt); else if (screen === 'watch') a = watchRace(dt); else if (screen === 'result') a = drift(dt);
    raced = performance.now() - from; drawn = 0;
    if (screen === 'character' || screen === 'vehicle') {
      const box = $(screen === 'character' ? 'charstage' : 'vehstage').getBoundingClientRect(), v = stage.userData.view;
      if (!calm) turntable.rotation.y += dt * 0.55;
      renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.clear();
      renderer.setViewport(box.left, innerHeight - box.bottom, box.width, box.height);
      stageCam.aspect = box.width / box.height; stageCam.updateProjectionMatrix();
      const d = Math.max(v.h, 5.4 / stageCam.aspect) / 2 / Math.tan(14 * Math.PI / 180);
      stageCam.position.set(0, v.y + d * 0.2, d); stageCam.lookAt(0, v.y - 0.25, 0);
      renderer.render(stage, stageCam);
      return;
    }
    renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
    const live = screen === 'race' || screen === 'watch' || screen === 'result' ? dt : 0;
    frameUp(screen === 'result');
    let focus = race.player; const filmed = spectating && (screen === 'watch' || screen === 'paused');
    if (screen === 'menu') {
      focus = Track.point(-14, 0);
      const sway = calm ? 0 : Math.sin(t * 0.25) * 0.3, back = innerWidth > innerHeight ? 17 : 27;
      camera.position.set(focus.x + Math.sin(focus.h + sway) * back, focus.y + 4.2, focus.z + Math.cos(focus.h + sway) * back);
      camera.lookAt(focus.x, focus.y + (innerWidth > innerHeight ? 2.6 : 3), focus.z);
      if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
    } else if (screen === 'result' || filmed && cine) focus = cinema.update(race, a, live);
    else if (filmed) focus = orbit.update(race.eye, a, live, Math.max(0, count - 3) / 0.9);
    else if (screen === 'race') chase(a, dt);
    views.forEach((v, i) => pose(v, race.racers[i], a, live));
    if (screen !== 'paused') { drifts.update(race, views, live); particles(dt); exhaust(dt); }
    world.update(t, focus, race, a - 1);
    if (screen === 'race' && race.player) { const i = race.racers.indexOf(race.player); const alarm = alert.update(race, race.player, views[i].root.position, dt, t, race.running, calm); Sound.alarm(alarm); hits.update(camera, views[i].root.position, dt, alarm != null && !keys.has('behind')); if (keys.has('behind')) alert.blind(); }      // looking back shows the shot itself
    else if (screen !== 'paused') alert.hide();
    if (screen !== 'paused') { effects.update(race, views, live, t); race.fx.length = 0; }
    const ready = performance.now();
    card.start(); renderer.render(world.scene, camera); card.stop(); drawn = performance.now() - ready;
    if (screen === 'result' && document.body.hasAttribute('data-watch')) hud();
    if (screen === 'watch') { hud(); if (!turn) Sound.engine(race.eye, race); }
    if (screen === 'race') { hud(); ItemHud.update(race.player); if (!turn) Sound.engine(race.player, race, keys.has('behind') && count <= 0); }
  }

  /* Keep it smooth: smooth.js decides how good a picture this machine can keep up with */
  const card = Smooth.GpuClock(renderer.getContext()), branches = Planner.P.W;
  let idle = false;                                              // nobody is waiting for the next picture
  const smooth = Smooth.create(() => Math.min(devicePixelRatio || 1, 2), ({ ratio, shadows, light }) => {
    if (ratio !== quality) { quality = ratio; resize(); }
    world.shade(shadows, idle);
    Planner.P.W = light || touchy.matches ? 8 : branches;
    race.log?.changed();
  });
  if (touchy.matches) Planner.P.W = 8;
  /* Before the countdown, everything on the course is drawn once, whether in view or not. The browser prepares a material, a texture or a model the first time
     it is drawn, and in the middle of a race that would show as a jerk */
  let cold = false;
  function warm() {
    cold = false; idle = true; smooth.begin(); idle = false;
    world.update(clock / 1000, eye(), race, 0);                  // some courses only make their traffic when it is first needed
    const was = [], skins = [];
    world.scene.traverse(o => {
      if (o.isLight || o.isScene) return;
      was.push([o, o.visible, o.frustumCulled, o.count]); o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh && !o.count) o.count = 1;
    });
    views[0].tilt.traverse(o => { if (o.material === Kit.toon) { skins.push(o); o.material = effects.rainbow; } });
    renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.render(world.scene, camera);
    for (const o of skins) o.material = Kit.toon;
    for (const [o, visible, culled, count] of was) { o.visible = visible; o.frustumCulled = culled; if (o.isInstancedMesh) o.count = count; }
    clock = performance.now();
  }
  function loop(now) {
    requestAnimationFrame(loop);
    const racing = screen === 'race' || screen === 'watch';
    if (cold && racing) { warm(); now = clock; }
    Planner.hire();
    const ms = now - clock; clock = now;
    const log = race.log, from = performance.now();
    frame(Math.min(0.1, Math.max(0, ms / 1000)), now / 1000);
    const gpu = card.read();
    const busy = performance.now() - from;
    if (log && screen === 'race') log.frame(ms, busy, raced, drawn, gpu);
    if (racing || screen === 'result') smooth.frame(ms, raced, gpu, busy, drawn); else smooth.rest();
  }

  faces = photoSession(cast.map(c => [Characters.standing(c), 2.1, 3.0, 0.45]));
  mugs = photoSession(cast.map(c => [Characters.standing(c), c.face[0], c.face[1], 0.22])).map(src => Object.assign(new Image(), { src }));
  {
    $('item').innerHTML = ItemHud.html;
    const shots = ItemHud.shots, urls = photoSession(shots.map(s => [s.object, s.y, s.height, s.angle]));
    ItemHud.setIcons(Object.fromEntries(shots.map((s, i) => [s.kind, urls[i]])));
  }
  tiles($('chartiles'), cast.map((c, i) => ({ name: c.name, src: faces[i], color: pale(tileColor(c)) })), pickCharacter);
  addEventListener('resize', resize);
  resize(); toMenu();
  Session.start(() => screen);
  Racelog.start(MODES.map(({ name, speed, levels, range, pack }) => ({ name, speed, levels, range, pack })));
  requestAnimationFrame(loop);

  globalThis.Sunway = { get race() { return race; }, get screen() { return screen; } };     // for the console and tests
}
