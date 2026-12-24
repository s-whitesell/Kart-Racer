/* All sound is synthesised: engine, effects and a small original tune. */
{
  let ctx, master, band, engine, timer;
  let muted = false;
  try { muted = localStorage.getItem('sunway-muted') === '1'; } catch {}

  function init() {
    if (ctx) { ctx.resume?.(); return; }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
    band = ctx.createBiquadFilter(); band.type = 'lowpass'; band.frequency.value = 3800; band.Q.value = 0.3; band.connect(master);      // the music, with the edge taken off
    const buf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const gain = (to, v = 0) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    const hiss = (type, freq, q) => {               // a band of noise with its own volume
      const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = gain(master);
      n.buffer = buf; n.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; n.connect(f); f.connect(g); n.start(0, Math.random() * 3);
      return { f: f.frequency, g: g.gain };
    };
    // The motor: two soft voices a hair apart, through a putter that is only there at low revs
    const out = gain(master), putt = gain(out, 1), f = ctx.createBiquadFilter(), beatDepth = gain(putt.gain), beatOsc = ctx.createOscillator();
    f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = 300; f.connect(putt); beatOsc.type = 'sine'; beatOsc.frequency.value = 9; beatOsc.connect(beatDepth); beatOsc.start();
    const waves = MOTORS.map(m => ctx.createPeriodicWave(new Float32Array(m.wave.length + 1), new Float32Array([0, ...m.wave])));
    const voices = [0, 1].map(() => { const o = ctx.createOscillator(); o.setPeriodicWave(waves[0]); o.frequency.value = 50; o.connect(f); o.start(); return o; });
    // Other racers: one soft voice each for the few that are nearest, placed left or right
    const others = Array.from({ length: NEAR }, () => {
      const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = gain(master), pan = ctx.createStereoPanner?.();
      o.frequency.value = 60; lp.type = 'lowpass'; lp.Q.value = 0.3; o.connect(lp);
      if (pan) { lp.connect(pan); pan.connect(g); } else lp.connect(g);
      o.start(); return { o, f: lp.frequency, g: g.gain, pan: pan?.pan, id: -1, free: 0 };
    });
    engine = { buf, voices, waves, others, motor: 0, states: new Map(), passing: hiss('bandpass', 300, 0.6), f: f.frequency, g: out.gain, putter: beatDepth.gain, puttRate: beatOsc.frequency,
      wind: hiss('bandpass', 1100, 0.8), road: hiss('lowpass', 420, 0.3), skid: hiss('bandpass', 900, 2.2), jet: hiss('bandpass', 600, 0.7),
      t: 0, gear: 0, shift: 0, revs: 0, load: 0, settled: 0, wander: 0, aim: 0, pops: [] };
  }
  function tone(freq, at, len, type = 'square', vol = 0.12, slide = 0, to = master) {
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, at);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, at + len);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g); g.connect(to); o.start(at); o.stop(at + len + 0.02);
  }
  /* One motor per vehicle, in garage order: its overtones, idle pitch, how far it climbs, how open it sounds, how much it putters
     at low revs, how fast, and how far apart its two voices sit */
  const MOTORS = [
    { wave: [1, 0.55, 0.42, 0.2, 0.16, 0.08, 0.06, 0.03], hz: 50, climb: 1.35, open: 1, putt: 0.45, rate: 8, apart: 1.006 },          // Go-Getter: the all-rounder
    { wave: [1, 0.12, 0.45, 0.05, 0.2, 0.02], hz: 68, climb: 1.1, open: 0.8, putt: 0.7, rate: 11, apart: 1.012 },                       // Bubble Tub: round and bubbly
    { wave: [0.7, 1, 0.35, 0.5, 0.15, 0.2, 0.05, 0.1], hz: 36, climb: 1.2, open: 0.8, putt: 0.6, rate: 6, apart: 1.009 },              // Mudbug: a deep growl
    { wave: [1, 0.7, 0.3, 0.35, 0.1, 0.05], hz: 60, climb: 1.75, open: 1.1, putt: 0.2, rate: 12, apart: 1.003 },                       // Sky Dart: smooth, and climbs the highest
    { wave: [0.8, 0.45, 0.6, 0.3, 0.32, 0.2, 0.16, 0.1], hz: 76, climb: 1.4, open: 1.15, putt: 0.3, rate: 14, apart: 1.015 },          // Wasp: a buzz
    { wave: [0.6, 1, 0.6, 0.3, 0.3, 0.12, 0.1, 0.05], hz: 32, climb: 1.05, open: 0.9, putt: 0.85, rate: 5, apart: 1.004 },             // Long Haul: a slow, loping V-twin
  ];
  const NEAR = 4, EARSHOT = 42;                                // how many rivals can be heard at once, and from how far
  const fresh = () => ({ gear: 0, shift: 0, revs: 0 });
  /* Gear and revs for a racer; e keeps them from frame to frame */
  function rev(e, r, dt, wobble) {
    const speed = Math.min(1.35, Math.abs(r.v) / (TOP * r.stats.speed)), gas = r.input.gas || r.boost > 0, was = e.gear;
    while (e.gear < GEARS.length - 1 && speed > GEARS[e.gear]) e.gear++;
    while (e.gear > 0 && speed < GEARS[e.gear - 1] - 0.06) e.gear--;
    e.changed = e.gear !== was;
    if (e.changed) e.shift = e.gear > was ? 0.16 : 0;
    e.shift = Math.max(0, e.shift - dt);
    const low = e.gear ? GEARS[e.gear - 1] : 0, high = GEARS[e.gear];
    let revs = speed < 0.03 ? (gas ? 0.45 : 0) : (e.gear ? 0.42 : 0.12) + (e.gear ? 0.5 : 0.8) * Math.min(1.2, Math.max(-0.1, (speed - low) / (high - low)));
    if (r.boost > 0) revs += 0.22;
    if (r.drift) revs += 0.1 + 0.05 * Math.sin(wobble * 7);
    e.goal = gas ? revs : revs * 0.86; e.off = Math.abs(e.goal - e.revs);
    e.revs += (e.goal - e.revs) * Math.min(1, dt * 8);
    return speed;
  }
  /* The field around the player. Together they never get louder than a fixed share, however many are close */
  function field(me, race, dt, t, behind) {
    const e = engine, right = behind ? 1 : -1, cos = Math.cos(me.h) * right, sin = -Math.sin(me.h) * right, near = [];
    const place = o => { const dx = o.x - me.x, dz = o.z - me.z, dist = Math.hypot(dx, dz); return { dist, pan: (dx * cos + dz * sin) / (dist + 5), dx, dz }; };
    for (const r of race.racers) {
      if (r === me) continue;
      let st = e.states.get(r.id); if (!st) e.states.set(r.id, st = fresh());
      rev(st, r, dt, t + r.id);
      const at = place(r); if (at.dist < EARSHOT) near.push({ r, st, ...at, loud: (1 - at.dist / EARSHOT) ** 1.6 });
    }
    near.sort((a, b) => a.dist - b.dist); near.length = Math.min(near.length, NEAR);
    const share = 0.07 / Math.max(1.5, near.reduce((n, q) => n + q.loud, 0));
    for (const slot of e.others) {
      const q = near.find(n => n.r.id === slot.id);
      if (q) { q.taken = true; sing(slot, q); }
      else if (slot.id >= 0) { slot.id = -1; slot.free = t + 0.25; slot.g.setTargetAtTime(0, t, 0.05); }
    }
    for (const q of near) if (!q.taken) {
      const slot = e.others.find(o => o.id < 0 && o.free <= t); if (!slot) break;
      slot.id = q.r.id; slot.o.setPeriodicWave(e.waves[q.r.vehicle]); sing(slot, q);
    }
    function sing(slot, q) {
      const m = MOTORS[q.r.vehicle], out = o => o.v * (Math.sin(o.vh) * q.dx + Math.cos(o.vh) * q.dz) / (q.dist + 1), away = out(q.r) - out(me);       // coming closer sounds higher, leaving lower
      slot.o.frequency.setTargetAtTime(m.hz * (1 + m.climb * q.st.revs) * (1 - Math.max(-30, Math.min(30, away)) / 200) * (1 + (q.r.id - 4) * 0.004), t, 0.04);
      slot.f.setTargetAtTime((220 + 420 * q.st.revs) * m.open * (0.6 + 0.4 * q.loud), t, 0.08);
      slot.g.setTargetAtTime(share * q.loud * (q.st.shift ? 0.4 : 1), t, 0.08);
      slot.pan?.setTargetAtTime(q.pan * 0.8, t, 0.06);
    }
    // Road traffic is just air: a soft rush as one goes by, deeper for a big one
    let best = 0, big = 0;
    for (const car of race.traffic) if (!(car.toss > 0)) { const d = Math.hypot(car.x - me.x, car.z - me.z); if (d < 22 && 1 - d / 22 > best) { best = 1 - d / 22; big = car.long; } }
    const rush = Math.min(1, Math.abs(me.v) / 40);
    e.passing.g.setTargetAtTime(0.1 * best * best * rush, t, 0.06); if (best) e.passing.f.setTargetAtTime(big > 10 ? 260 : 480, t, 0.05);
  }
  const TOP = 45, GEARS = [0.2, 0.4, 0.62, 0.84, 1.35];      // the kart's own top speed, and the share of it where each gear ends
  function pop(t) {                                            // a soft burble from the exhaust when the gas is let go
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = engine.buf; f.type = 'lowpass'; f.frequency.value = 260 + Math.random() * 260;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.1 + Math.random() * 0.08, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    n.connect(f); f.connect(g); g.connect(master); n.start(t, Math.random() * 3); n.stop(t + 0.08);
  }
  const midi = n => 440 * 2 ** ((n - 69) / 12);

  /* Original pieces, one for each track. A piece is a set of eight-bar sections and an order to play them in, long enough that
     a race hears little of it twice; every return comes with another lead, backing or key. Melody: eighth notes, '-' holds, '.' rests. */
  const N = { c: 0, 'c#': 1, db: 1, d: 2, eb: 3, e: 4, f: 5, 'f#': 6, g: 7, ab: 8, a: 9, 'a#': 10, bb: 10, b: 11 };
  const TYPES = { '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 10], M7: [4, 7, 11], m7: [3, 7, 10] };
  const chord = name => { const [, root, type] = /^([A-G][b#]?)(.*)$/.exec(name), n = N[root.toLowerCase()]; return { bass: 36 + n + (n < 4 ? 12 : 0), notes: TYPES[type].map(i => 60 + (n + i) % 12) }; };
  const section = (chords, tune) => {
    const steps = tune.trim().split(/[\s|]+/), notes = [];
    steps.forEach((w, i) => { if (w === '.' || w === '-') return; let len = 1; while (steps[i + len] === '-') len++; notes[i] = { n: 12 + N[w.slice(0, -1)] + 12 * w.slice(-1), len }; });
    return { chords: chords.split(' ').map(chord), notes };
  };
  const SONGS = {
    // Redwood: a front-porch stomp in G
    redwood: { tempo: 138, parts: {
      A: section('G G C G Em C D7 D7', `d5 . g5 b5 . a5 g5 . | b5 - a5 g5 . e5 d5 . | e5 . g5 c6 . b5 g5 . | d5 - - . b4 . d5 . |
        e5 . g5 b5 . a5 g5 . | e5 - g5 c6 - g5 e5 . | f#5 . a5 c6 . a5 f#5 . | a5 b5 a5 f#5 d5 - . .`),
      a: section('G G C G Em C D7 G', `d5 . g5 b5 . a5 g5 . | b5 - a5 g5 . e5 d5 . | e5 . g5 c6 . b5 g5 . | d5 - - . b4 . d5 . |
        e5 . g5 b5 . d6 b5 . | c6 - b5 a5 . g5 e5 . | f#5 . a5 d6 . c6 a5 . | g5 - - - . . . .`),
      B: section('Em C G D7 Em C D7 D7', `b5 - b5 g5 . e5 g5 . | c6 - c6 g5 . e5 . . | b5 - a5 g5 . d5 g5 . | a5 - - f#5 - - . . |
        g5 a5 b5 e6 - d6 b5 . | c6 - b5 a5 . g5 . . | f#5 g5 a5 c6 . a5 . f#5 | d5 - e5 f#5 a5 - . .`),
      C: section('C G Am7 G C G Am7 D7', `e5 - - g5 c6 - - - | b5 - - g5 d5 - - - | c6 - - a5 e5 - - - | d5 - - - - - . . |
        e5 - - g5 c6 - e6 - | d6 - - b5 g5 - - - | a5 - c6 - b5 - a5 - | f#5 - - - d5 - - -`),
      D: section('G F C G G F D7 G', `g5 . g5 . b5 g5 . d5 | f5 . a5 . c6 a5 . . | e5 . g5 . c6 g5 . e5 | d5 . b4 d5 g5 - . . |
        g5 . b5 . d6 b5 . g5 | c6 . a5 . f5 a5 . . | a5 . f#5 . d5 f#5 a5 c6 | b5 . g5 . g5 - . .`) },
      form: [['A', 'pluck', 'chop', 1], ['a', 'pluck', 'chop', 2], ['B', 'reed', 'roll', 2], ['a', 'flute', 'chop', 2], ['C', 'bell', 'pad', 0], ['D', 'pluck', 'chop', 2], ['A', 'reed', 'roll', 2], ['B', 'pluck', 'chop', 2],
        ['C', 'flute', 'pad', 1, 2], ['a', 'pluck', 'chop', 2, 2], ['D', 'reed', 'roll', 2, 2], ['a', 'bell', 'chop', 2, 2]], starts: [0, 5, 2, 6] },
    // Coast: an easy evening groove in D
    coast: { tempo: 124, parts: {
      A: section('GM7 A7 F#m7 Bm7 Em7 A7 DM7 D', `b4 . d5 f#5 - . e5 d5 | e5 - . c#5 a4 - . . | a4 . c#5 e5 - . d5 c#5 | d5 - - b4 f#4 - . . |
        g4 . b4 d5 - e5 . g5 | f#5 . e5 c#5 - . a4 . | d5 - . f#5 a5 - - - | . . a5 . f#5 e5 d5 .`),
      a: section('GM7 A7 F#m7 Bm7 Em7 A7 DM7 D7', `b4 . d5 f#5 - . e5 d5 | e5 - . c#5 a4 - . . | a4 . c#5 e5 - . a5 g5 | f#5 - - d5 b4 - . . |
        g5 . f#5 e5 - d5 . b4 | c#5 . e5 a5 - . g5 . | f#5 - - d5 - - . . | . . . . . . . .`),
      B: section('Bm7 Em7 A7 DM7 GM7 F#7 Bm Bm', `f#5 - f#5 . d5 . b4 . | g5 - g5 . e5 . b4 . | a5 - g5 e5 - c#5 . . | f#5 - - - . . a4 b4 |
        d5 . b4 d5 - . g5 . | f#5 . e5 c#5 - a#4 . . | b4 - - d5 - - f#5 - | b5 - - - . . . .`),
      C: section('GM7 DM7 Em7 DM7 GM7 D Em7 A7', `b5 - - - a5 - - - | f#5 - - - - - . . | g5 - - - f#5 - - - | d5 - - - - - . . |
        b4 - d5 - g5 - - - | a5 - f#5 - d5 - - - | e5 - g5 - b5 - - - | c#6 - - - a5 - - -`),
      D: section('BbM7 C7 Am7 Dm7 BbM7 C7 D D7', `d5 . f5 a5 - g5 f5 . | g5 - e5 . c5 - . . | e5 . g5 c6 - b5 g5 . | a5 - - f5 d5 - . . |
        bb5 . a5 f5 - d5 . f5 | g5 . a5 bb5 - g5 . . | a5 - - f#5 - - d5 - | a5 - - - . . . .`),
      E: section('Em7 A7 Em7 A7 F#m7 Bm7 Em7 A7', `. . . . b5 a5 g5 . | e5 . . . . . . . | . . . . g5 . a5 g5 | c#5 . . . . . . . |
        . . . . e5 f#5 a5 . | b5 . a5 f#5 . . . . | . . g5 . b5 . g5 . | a5 a5 . a5 . . . .`) },
      // [section, lead, backing, drums, key change]
      form: [['A', 'reed', 'chop', 1], ['a', 'reed', 'chop', 2], ['B', 'bell', 'roll', 2], ['a', 'flute', 'chop', 2], ['C', 'bell', 'pad', 0], ['D', 'reed', 'chop', 2], ['E', 'pluck', 'roll', 1],
        ['A', 'flute', 'roll', 2], ['B', 'reed', 'chop', 2], ['D', 'flute', 'roll', 2], ['C', 'flute', 'pad', 1, 2], ['a', 'reed', 'chop', 2, 2], ['E', 'bell', 'chop', 2, 2]], starts: [0, 5, 2, 7] },
    // Sunway: quick and sunny in F. A is the tune the game started with
    sunway: { tempo: 150, parts: {
      A: section('F Bb Gm C F Dm Bb C', `f5 . a5 c6 . a5 f5 . | bb5 . a5 g5 . f5 d5 . | g5 . bb5 d6 . bb5 g5 . | c6 b5 c6 . g5 . e5 . |
        f5 . a5 c6 . f6 d6 c6 | a5 . f5 . d5 f5 a5 . | bb5 . d6 bb5 . g5 f5 . | g5 a5 bb5 c6 . e6 c6 .`),
      a: section('F Bb Gm C F Dm Bb C', `f5 . a5 c6 . a5 f5 . | bb5 . a5 g5 . f5 d5 . | g5 . bb5 d6 . bb5 g5 . | c6 b5 c6 . g5 . e5 . |
        a5 . c6 . a5 . f5 . | d5 . f5 a5 . f5 d5 . | d5 . f5 . bb5 a5 g5 . | g5 . e5 g5 c6 - . .`),
      B: section('Dm Bb F C Dm Bb C C7', `a5 . a5 . g5 f5 . d5 | f5 . f5 . d5 . bb4 . | c5 . f5 . a5 . c6 . | g5 - - e5 - - . . |
        a5 . a5 . c6 a5 . f5 | d5 . f5 . bb5 . d6 . | c6 . bb5 . g5 . e5 . | c5 d5 e5 g5 c6 - . .`),
      C: section('Bb F Gm Dm Eb Bb C C7', `d5 - f5 - bb5 - - - | a5 - f5 - c5 - - - | bb4 - d5 - g5 - - - | f5 - - e5 d5 - - - |
        eb5 - g5 - bb5 - - - | d6 - bb5 - f5 - - - | e5 . g5 . c6 . bb5 . | g5 - - - . . . .`),
      D: section('F F7 Bb Bbm F D7 Gm C7', `. c5 f5 . a5 . g5 f5 | . c5 eb5 . f5 . a5 . | . d5 f5 . bb5 . a5 f5 | . db5 f5 . bb5 . ab5 . |
        a5 . . c6 . . a5 . | f#5 . a5 . c6 . d6 . | bb5 . g5 . d5 . g5 . | e5 . g5 . c5 . . .`) },
      form: [['A', 'reed', 'chop', 1], ['a', 'reed', 'chop', 2], ['B', 'pluck', 'roll', 2], ['C', 'flute', 'pad', 1], ['D', 'reed', 'chop', 2], ['a', 'bell', 'roll', 2], ['B', 'reed', 'chop', 2],
        ['C', 'bell', 'pad', 0, 2], ['A', 'flute', 'chop', 2, 2], ['D', 'pluck', 'roll', 2, 2], ['B', 'flute', 'chop', 2, 2]], starts: [0, 4, 2, 6] },
  };
  const LEADS = { reed: ['square', 0.026, 0.9], flute: ['triangle', 0.085, 1], pluck: ['sawtooth', 0.03, 0.5], bell: ['sine', 0.08, 1.7] };
  let song = SONGS.sunway, beat = 0, next = 0, races = 0;

  function drum(at, freq, len, vol, type = 'highpass') {
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = engine.buf; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    n.connect(f); f.connect(g); g.connect(band); n.start(at, Math.random() * 3); n.stop(at + len + 0.01);
  }
  const note = (n, at, len, type, vol, slide) => tone(midi(n), at, len, type, vol, slide, band);
  function schedule() {
    if (!ctx) return;
    const eighth = 60 / song.tempo / 2;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
    while (next < ctx.currentTime + 0.3) {
      const [name, lead, backing, drums, key = 0] = song.form[Math.floor(beat / 64) % song.form.length], part = song.parts[name], i = beat % 64, bar = i >> 3, q = i % 8, { bass, notes } = part.chords[bar], t = next;
      const fill = bar === 7 && q > 3;                         // the last half bar leads into the next section
      // bass
      if (backing === 'pad') { if (q === 0 || q === 6) note(bass + key, t, eighth * (q ? 1.8 : 5), 'triangle', 0.16); }
      else if (backing === 'roll') { if (q !== 3 && q !== 5) note(bass + key + [0, 0, 7, 0, 12, 0, 7, 10][q === 7 && fill ? 2 : q === 7 ? 4 : q], t, eighth * 0.95, 'triangle', 0.15); }
      else if ([0, 3, 4, 6].includes(q)) note(bass + key + [0, 0, 0, 0, 7, 0, 12][q], t, eighth * 1.3, 'triangle', 0.17);
      // chords
      if (backing === 'pad') { if (q === 0) for (const n of notes) note(n + key, t, eighth * 7.6, 'triangle', 0.028); note(notes[[0, 1, 2, 1][q % 4]] + 12 + key, t, eighth * 1.6, 'sine', 0.026); }
      else if (backing === 'roll') { if (q === 0 || q === 3 || q === 6) for (const n of notes) note(n + key, t, eighth * 1.4, 'triangle', 0.028); }
      else if (q % 2) for (const n of notes) note(n + key, t, eighth * 0.6, 'triangle', bar % 4 === 3 && q === 7 ? 0.02 : 0.032);
      // drums
      if (drums) {
        if (q === 0 || q === 4 || (drums > 1 && q === 5 && bar % 2)) tone(120, t, 0.13, 'sine', 0.2, 0.4, band);
        if (drums > 1 && (q === 2 || q === 6 || (fill && q > 5))) drum(t, 1400, 0.12, 0.07);
        drum(t, 6500, q % 2 ? 0.05 : 0.03, q % 2 ? 0.035 : 0.02);
      }
      const m = part.notes[i];
      if (m) {
        const [type, vol, hold] = LEADS[lead], len = eighth * (m.len + 0.15) * hold;
        note(m.n + key, t, len, type, vol);
        if (lead === 'bell') note(m.n + key + 12, t, len * 0.5, 'sine', vol * 0.25);
        if (Math.floor(beat / 64) % song.form.length > 6 && m.len > 1) { const under = notes.map(n => n + key + 12).filter(n => n < m.n + key - 2).pop(); if (under) note(under, t, len, 'triangle', 0.03); }     // later on, a second voice below
      }
      next += eighth; beat++;
    }
  }

  /* Horns, by size: the notes sounded together, how long one press lasts, and how reedy it is */
  const HORNS = {
    hay: { notes: [330, 415], press: 0.15, open: 1300 },
    wagon: { notes: [440, 554], press: 0.13, open: 1900 }, camper: { notes: [349, 415], press: 0.17, open: 1500 }, ices: { notes: [587, 740], press: 0.1, open: 2600 },
    bus: { notes: [262, 330], press: 0.26, open: 1200 }, truck: { notes: [148, 186, 222], open: 4200, air: true },
  };
  const PRESSES = [[1], [0.7, 0.9], [1.5], [0.6, 0.6, 1.2]];      // one toot, two quick ones, a longer one, an impatient three
  /* A lorry's roof trumpets: compressed air that takes a moment to get them up to pitch, driven hard so they rasp, a sag as the valve
     shuts, and an echo off the hills. Blasts are given as lengths in seconds */
  const BLASTS = [[0.75], [0.28, 0.85], [1.25], [0.3, 0.3, 1.1]];
  let bite;
  function airhorn(notes, tune, vol, open, out, at, blasts) {
    if (!bite) { bite = new Float32Array(513); for (let i = 0; i < 513; i++) { const x = i / 256 - 1; bite[i] = Math.tanh(3.2 * x + 0.35) - Math.tanh(0.35); } }
    const total = blasts.reduce((a, b) => a + b + 0.13, 0.7), mix = ctx.createGain(), drive = ctx.createWaveShaper(), top = ctx.createBiquadFilter(), cut = ctx.createBiquadFilter(), echo = ctx.createDelay(0.5), wet = ctx.createGain();
    drive.curve = bite; top.type = 'lowpass'; top.frequency.value = open; top.Q.value = 0.5; cut.type = 'highpass'; cut.frequency.value = 130;
    mix.connect(drive); echo.delayTime.value = 0.17; wet.gain.value = 0.22; top.connect(cut); cut.connect(out); cut.connect(echo); echo.connect(wet); wet.connect(out);
    for (const [freq, q, gain] of [[480, 1.3, 1.3], [1150, 1.6, 1.9], [2300, 1.8, 1.5], [200, 0.8, 0.22]]) {      // the bells of the horns
      const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = gain * vol; drive.connect(f); f.connect(g); g.connect(top);
    }
    const hush = ctx.createBufferSource(), hf = ctx.createBiquadFilter(), hg = ctx.createGain(); hush.buffer = engine.buf; hush.loop = true; hf.type = 'bandpass'; hf.frequency.value = 2600; hf.Q.value = 0.6; hg.gain.value = 0;
    hush.connect(hf); hf.connect(hg); hg.connect(top); hush.start(at, Math.random() * 3); hush.stop(at + total);
    const pipes = notes.flatMap((n, i) => [0.9965, 1.0035].map(k => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = n * tune * k; g.gain.value = 0; o.connect(g); g.connect(mix); o.start(at); o.stop(at + total);
      return { f: o.frequency, g: g.gain, hz: n * tune * k, late: i * 0.018 };
    }));
    for (const len of blasts) {
      for (const p of pipes) {
        const on = at + p.late;
        p.f.setValueAtTime(p.hz * 0.9, on); p.f.exponentialRampToValueAtTime(p.hz, on + 0.09); p.f.setValueAtTime(p.hz, at + len); p.f.exponentialRampToValueAtTime(p.hz * 0.93, at + len + 0.12);
        p.g.setValueAtTime(0, on); p.g.linearRampToValueAtTime(0.13, on + 0.035); p.g.linearRampToValueAtTime(0.17, on + 0.14); p.g.setValueAtTime(0.17, at + len); p.g.linearRampToValueAtTime(0, at + len + 0.12);
      }
      hg.gain.setValueAtTime(0, at); hg.gain.linearRampToValueAtTime(vol * 0.35, at + 0.02); hg.gain.linearRampToValueAtTime(vol * 0.08, at + 0.16); hg.gain.setValueAtTime(vol * 0.08, at + len); hg.gain.linearRampToValueAtTime(vol * 0.2, at + len + 0.05); hg.gain.linearRampToValueAtTime(0, at + len + 0.2);
      at += len + 0.16;
    }
  }
  function horn({ car, hit }, me, behind) {
    if (!ctx) return;
    if (car.kind === 'tram') { const t = ctx.currentTime, v = 0.16 / (1 + Math.hypot(car.x - me.x, car.z - me.z) / 28); for (const w of [0, 0.22]) { tone(1320, t + w, 0.4, 'sine', v, 0.99); tone(2637, t + w, 0.25, 'triangle', v * 0.5, 0.99); } return; }      // a streetcar rings its bell
    const h = HORNS[car.kind] || HORNS[car.long > 10 ? 'truck' : car.long > 7.2 ? 'camper' : 'wagon'], dx = car.x - me.x, dz = car.z - me.z, dist = Math.hypot(dx, dz) || 1, right = behind ? 1 : -1;
    const meet = Math.max(-60, Math.min(60, ((Math.sin(me.vh) * me.v - car.vx) * dx + (Math.cos(me.vh) * me.v - car.vz) * dz) / dist));
    const tune = (1 + ((car.id * 7) % 5 - 2) * 0.022) * (1 + meet / 340), vol = 0.085 * (hit ? 1.15 : 1) / (1 + dist / 28);
    const f = ctx.createBiquadFilter(), pan = ctx.createStereoPanner?.(); f.type = 'lowpass'; f.frequency.value = h.open / (1 + dist / 60); f.Q.value = 0.7;
    if (pan) { pan.pan.value = 0.8 * right * (dx * Math.cos(me.h) - dz * Math.sin(me.h)) / (dist + 5); f.connect(pan); pan.connect(master); } else f.connect(master);
    let at = ctx.currentTime + 0.06 + Math.random() * (hit ? 0.08 : 0.2);
    if (h.air) { f.frequency.value = 20000; airhorn(h.notes, tune, vol * 1.7, h.open / (1 + dist / 45), f, at, BLASTS[hit ? 2 + Math.floor(Math.random() * 2) : Math.floor(Math.random() * 3)]); return; }
    for (const p of PRESSES[hit ? 2 + Math.floor(Math.random() * 2) : Math.floor(Math.random() * 3)]) {
      const len = h.press * p;
      for (const n of h.notes) for (const [type, part] of [['sawtooth', 0.7], ['square', 0.4]]) {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
        o.frequency.setValueAtTime(n * tune * 0.97, at); o.frequency.linearRampToValueAtTime(n * tune, at + 0.03);
        g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol * part, at + 0.015); g.gain.setValueAtTime(vol * part, at + len); g.gain.linearRampToValueAtTime(0, at + len + 0.04);
        o.connect(g); g.connect(f); o.start(at); o.stop(at + len + 0.05);
      }
      at += len + 0.09;
    }
  }

  let alarmAt = 0;
  globalThis.Sound = {
    /* Something is coming up from behind: a soft double blip, quicker the closer it gets (near 0..1); null = nothing */
    alarm(near) {
      if (!ctx || near == null) return;
      const t = ctx.currentTime; if (t < alarmAt && alarmAt - t < 1) return;
      alarmAt = t + 0.52 - 0.32 * near;
      tone(1175, t, 0.07, 'triangle', 0.13); tone(1568, t + 0.065, 0.09, 'triangle', 0.13);
    },
    horn,
    init,
    /* A course's own music: make(section) returns the same as an entry of SONGS */
    addSong(id, make) { SONGS[id] = make(section); },
    get muted() { return muted; },
    toggle() {
      init(); muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      try { localStorage.setItem('sunway-muted', muted ? '1' : '0'); } catch {}
    },
    /* track names the piece and starts it, at another section each race; without it the music goes on where it was paused */
    music(on, track) {
      clearInterval(timer); timer = null;
      if (track) { song = SONGS[track] || SONGS.sunway; beat = song.starts[(races++ >> 1) % song.starts.length] * 64; }
      if (on && ctx) { next = 0; timer = setInterval(schedule, 100); schedule(); }
    },
    /* The player's kart, once a frame; null = off. Revs climb through five gears, pulling is brighter than coasting, and
       holding one speed lets the motor sink under the road and the music, so it is loudest when something is happening. */
    engine(r, race, behind = false) {
      const e = engine; if (!e) return;
      const t = ctx.currentTime, to = (param, v, ease) => param.setTargetAtTime(v, t, ease);
      if (!r) { for (const g of [e.g, e.wind.g, e.road.g, e.skid.g, e.jet.g, e.passing.g, ...e.others.map(o => o.g)]) to(g, 0, 0.06); e.pops = []; return; }
      const dt = Math.min(0.1, Math.max(0, t - e.t)); e.t = t;
      const m = MOTORS[r.vehicle] || MOTORS[0], boosting = r.boost > 0, gas = r.input.gas || boosting, drifting = !!r.drift;
      if (e.motor !== r.vehicle) { e.motor = r.vehicle; for (const o of e.voices) o.setPeriodicWave(e.waves[r.vehicle] || e.waves[0]); }
      const last = e.revs, speed = rev(e, r, dt, t);
      if (e.changed) e.settled = 0;
      if (race) field(r, race, dt, t, behind);

      if ((e.aim -= dt) <= 0) { e.aim = 0.3 + Math.random() * 0.9; e.wanderTo = (Math.random() - 0.5) * 0.07; }      // never quite the same note twice
      e.wander += ((e.wanderTo || 0) - e.wander) * Math.min(1, dt * 3);
      const lifted = !gas && e.load > 0.7 && last > 0.5;
      e.load += ((gas && !e.shift ? 1 : 0) - e.load) * Math.min(1, dt * (gas ? 9 : 6));
      if (lifted && !e.pops.length && t > (e.quiet || 0)) { let at = t + 0.12; e.quiet = t + 1.5; for (let n = 1 + Math.floor(Math.random() * 4); n--; at += 0.06 + Math.random() * 0.14) e.pops.push(at); }
      while (e.pops.length && e.pops[0] <= t) { e.pops.shift(); if (!gas) pop(t); }

      const steady = gas && !boosting && !drifting && e.off < 0.05;
      e.settled = steady ? Math.min(1, e.settled + dt / 2.5) : Math.max(0, e.settled - dt * 3);
      const calm = 1 - 0.68 * e.settled, now = Math.max(0, e.revs + e.wander);

      const hz = m.hz * (1 + m.climb * now);
      e.voices.forEach((o, i) => to(o.frequency, hz * (i ? m.apart : 1), 0.03));
      to(e.f, 190 + (260 + 620 * now) * m.open * (0.3 + 0.7 * e.load) * (0.55 + 0.45 * calm), 0.05);
      to(e.g, (0.032 + 0.034 * e.load) * calm * (e.shift ? 0.45 : 1), 0.04);
      to(e.putter, m.putt * Math.max(0, 1 - now * 1.9), 0.1); to(e.puttRate, m.rate * (1 + 1.8 * now), 0.1);
      to(e.road.g, 0.035 * Math.min(1, speed) ** 1.5, 0.15); to(e.road.f, 260 + 340 * speed + 900 * Math.abs(e.wander), 0.3);
      to(e.skid.g, drifting ? 0.05 + 0.02 * Math.sin(t * 11) : 0, drifting ? 0.05 : 0.09); to(e.skid.f, 780 + 260 * Math.min(2, r.charge) + 90 * Math.sin(t * 5), 0.08);
      to(e.jet.g, boosting ? 0.1 : 0, boosting ? 0.04 : 0.25); to(e.jet.f, boosting ? 1500 : 450, boosting ? 0.25 : 0.4);
      to(e.wind.g, r.draft * 0.22, 0.08); to(e.wind.f, 700 + 1300 * r.draft, 0.1);
    },
    play(name) {
      if (!ctx) return;
      const t = ctx.currentTime;
      if (name === 'count') tone(440, t, 0.25, 'square', 0.14);
      else if (name === 'go') tone(880, t, 0.6, 'square', 0.16);
      else if (name === 'click') tone(660, t, 0.08, 'triangle', 0.2, 1.5);
      else if (name === 'hop') tone(300, t, 0.12, 'triangle', 0.18, 1.8);
      else if (name === 'boost') tone(160, t, 0.5, 'sawtooth', 0.12, 5);
      else if (name === 'bump') tone(130, t, 0.16, 'square', 0.16, 0.4);
      else if (name === 'lap') [72, 76, 79, 84].forEach((n, i) => tone(midi(n), t + i * 0.08, 0.18, 'square', 0.1));
      else if (name === 'box') [0, 1, 2, 3, 4, 5].forEach(i => tone(midi(76 + (i % 3) * 4), t + i * 0.14, 0.09, 'square', 0.07));
      else if (name === 'item') { tone(midi(84), t, 0.1, 'square', 0.1); tone(midi(91), t + 0.09, 0.2, 'square', 0.1); }
      else if (name === 'throw') tone(240, t, 0.22, 'sawtooth', 0.12, 3);
      else if (name === 'star') [72, 76, 79, 84, 88, 84, 88, 91, 96].forEach((n, i) => tone(midi(n), t + i * 0.075, 0.15, 'square', 0.1));
      else if (name === 'shield') { tone(420, t, 0.35, 'triangle', 0.2, 2.2); tone(840, t + 0.08, 0.35, 'sine', 0.12, 1.5); }
      else if (name === 'golden') { tone(420, t, 0.35, 'triangle', 0.2, 2.2); [84, 88, 91].forEach((n, i) => tone(midi(n), t + 0.08 + i * 0.07, 0.3, 'triangle', 0.14)); }
      else if (name === 'guard') { tone(620, t, 0.4, 'triangle', 0.22, 0.85); tone(1650, t, 0.25, 'sine', 0.12, 0.9); tone(150, t, 0.14, 'square', 0.14, 0.5); }
      else if (name === 'reflect') { tone(1500, t, 0.3, 'triangle', 0.2, 0.6); tone(2250, t, 0.22, 'sine', 0.12, 0.7); }
      else if (name === 'cannon') { tone(180, t, 0.09, 'square', 0.13); tone(240, t + 0.12, 0.12, 'square', 0.13); }
      else if (name === 'shoot') { tone(170, t, 0.28, 'sawtooth', 0.2, 0.3); tone(90, t, 0.22, 'square', 0.18, 0.5); }
      else if (name.startsWith('hit')) {                           // a bright two-note chime, higher for every further racer caught
        const up = Math.min(5, +name.slice(3)) * 3, n = 81 + up;
        tone(midi(n), t, 0.09, 'square', 0.13); tone(midi(n + 7), t + 0.07, 0.32, 'square', 0.13); tone(midi(n + 19), t + 0.07, 0.4, 'sine', 0.16);
      }
      else if (name === 'spin') tone(900, t, 0.8, 'triangle', 0.2, 0.25);
      else if (name === 'boom') {
        const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        n.buffer = engine.buf; f.type = 'lowpass'; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(90, t + 0.5);
        g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
        n.connect(f); f.connect(g); g.connect(master); n.start(t); n.stop(t + 0.65); tone(110, t, 0.35, 'square', 0.16, 0.35);
      }
      else if (name === 'mud') { tone(150, t, 0.16, 'sine', 0.3, 0.4); tone(95, t + 0.07, 0.22, 'triangle', 0.22, 0.5); }
      else if (name === 'moo' && Track.id === 'iceland') for (let k = 0; k < 6; k++) tone(k % 2 ? 415 : 470, t + k * 0.07, 0.09, 'sawtooth', 0.09, 0.94);      // sheep
      else if (name === 'moo') for (const [type, vol, part] of [['sawtooth', 0.1, 1], ['triangle', 0.16, 1.01]]) { tone(196 * part, t, 0.22, type, vol, 0.78); tone(152 * part, t + 0.16, 0.75, type, vol, 0.82); }
      else if (name === 'bell') tone(1318, t, 0.3, 'triangle', 0.05);
      else if (name === 'train') for (const f of [311, 370, 440, 523]) { tone(f, t, 0.3, 'sawtooth', 0.035); tone(f, t + 0.42, 1.1, 'sawtooth', 0.04, 0.97); }
      else if (name === 'boo') { tone(330, t, 0.75, 'sine', 0.22, 1.7); tone(335, t + 0.05, 0.75, 'triangle', 0.1, 1.72); }        // a ghost
      else if (name === 'snap') { tone(120, t, 0.16, 'sawtooth', 0.14, 0.6); tone(900, t + 0.12, 0.05, 'square', 0.16, 0.4); tone(620, t + 0.2, 0.05, 'square', 0.1, 0.4); }      // jaws
      else if (name === 'finish') [65, 69, 72, 77, 72, 77, 81].forEach((n, i) => tone(midi(n), t + i * 0.13, 0.32, 'square', 0.11));
    },
  };
}
