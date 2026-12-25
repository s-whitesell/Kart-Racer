/* Engine sounds. Each engine is a set of short seamless loops, recorded at five revs, pulling and coasting.
   A voice plays its loops in step and blends the two nearest, so an engine is only ever a few loops playing at a changing speed.

   A vehicle names its engine with `engine: 'rotary'` in js/vehicles.js, or gets one in OF below. The engine's own file, js/engines/<id>.js,
   has to be in index.html.

   The steam engine, the electric motor and the sounds in traffic-own.js are our own. The other recordings come from Firing Order (three of them,
   the big block, the straight-eight and the tractor, from engines we described to it), https://github.com/Meenic/firing-order
   Copyright (c) 2026 Meenic. MIT License:
   Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the
   "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish,
   distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to
   the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions
   of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
   WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS
   BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
   CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE. */
{
  const OF = {
    gogetter: 'hothatch', fullsteam: 'steam', mudbug: 'muscle', dart: 'grandprix', lastride: 'supercharged',
    wasp: 'superbike', longhaul: 'vtwin', afterglow: 'electric', noodle: 'twostroke',
    frontrunner: 'rotary', photofinish: 'flatplane', sundaybest: 'straighteight', bigblock: 'bigblock',
  };
  const banks = {};                                            // decoded recordings, by engine

  /* The recordings of an engine, or null while they are still being unpacked */
  function bank(ctx, id) {
    if (id in banks) return banks[id];
    banks[id] = null;
    const { data, ...info } = EngineSounds[id], raw = Uint8Array.from(atob(data), c => c.charCodeAt(0));
    ctx.decodeAudioData(raw.buffer, buffer => {
      const loops = info.loops.map(([pull, rpm, start, length]) => ({ pull, rpm, start, length }));
      const easy = info.cruise && { pull: 2, rpm: info.cruise[0], start: info.cruise[1], length: info.cruise[2] };
      banks[id] = { ...info, buffer, loops, easy };
    }, () => console.warn('Engine sound could not be unpacked: ' + id));
    return null;
  }

  class Voice {
    /* Rivals and traffic are heard through others and from further off, so two loops do */
    constructor(ctx, bank, out, rival = false) {
      this.bank = bank;
      const on = bank.loops.filter(l => l.pull), off = bank.loops.filter(l => !l.pull), easy = bank.easy, t = ctx.currentTime + 0.01;
      this.sides = (rival ? [easy ? [easy, on[3]] : on.length > 3 ? [on[1], on[3]] : on] : easy ? [off, on, [easy]] : [off, on]).map(side => side.map(l => {
        const s = ctx.createBufferSource(), g = ctx.createGain();
        s.buffer = bank.buffer; s.loop = true; s.loopStart = l.start; s.loopEnd = l.start + l.length; g.gain.value = 0;
        s.connect(g); g.connect(out); s.start(t, l.start);     // all at once: every loop begins at the same crank angle
        return { s, rate: s.playbackRate, gain: g.gain, rpm: l.rpm, was: 0 };
      }));
    }
    /* revs: 0 idle .. 1 redline; pull: 0 coasting .. 1 on the gas; easy: how much of it is the long, calm loop for holding a speed */
    set(revs, pull, t, tune = 1, easy = 0) {
      const { idle, redline } = this.bank, rpm = idle + (redline - idle) * Math.max(0, Math.min(1.1, revs));
      /* The speed goes in small steps, and only when it changes by more than anyone can hear. Firefox works out a new filter for every loop whenever its
         speed moves at all, and with a glide (setTargetAtTime) that is hundreds of times a second: more work than the race itself. All loops step together, so they stay in step */
      const turns = rpm * tune, was = this.turns || turns, steps = this.turns && Math.abs(turns / was - 1) < 0.002 ? 0 : Math.abs(turns / was - 1) < 0.015 ? 1 : 2, gap = Math.min(0.02, Math.max(0, t - (this.at ?? t)) / 2); this.at = t;
      if (steps) { this.turns = turns; for (const l of this.sides.flat()) { if (steps > 1) l.rate.setValueAtTime(Math.sqrt(was * turns) / l.rpm, t); l.rate.setValueAtTime(turns / l.rpm, steps > 1 ? t + gap : t); } }
      this.sides.forEach((side, n) => {
        const rest = this.sides.length > 2 ? Math.cos(easy * Math.PI / 2) : 1, share = this.sides.length < 2 ? 1 : n > 1 ? Math.sin(easy * Math.PI / 2) : rest * Math.sin((n ? pull : 1 - pull) * Math.PI / 2);
        if (side.length < 2) { const [l] = side; if (Math.abs(share - l.was) > 0.004 || (share === 0 && l.was)) l.gain.setTargetAtTime(l.was = share, t, 0.05); return; }
        let k = 0; while (k < side.length - 2 && rpm > side[k + 1].rpm) k++;
        const mix = Math.max(0, Math.min(1, Math.log(rpm / side[k].rpm) / Math.log(side[k + 1].rpm / side[k].rpm)));
        side.forEach((l, i) => {
          const v = share * (i === k ? Math.cos(mix * Math.PI / 2) : i === k + 1 ? Math.sin(mix * Math.PI / 2) : 0);
          if (Math.abs(v - l.was) > 0.004 || (v === 0 && l.was)) l.gain.setTargetAtTime(l.was = v, t, 0.03);
        });
      });
    }
    stop(t) { for (const l of this.sides.flat()) l.s.stop(t); }
  }

  globalThis.Engines = {
    bank, Voice,
    /* The engine of a vehicle, by its place in the garage */
    of(vehicle) { const v = Vehicles.list[vehicle] || {}, id = v.engine || OF[v.id]; return globalThis.EngineSounds?.[id] ? id : 'hothatch'; },
    /* What is known of an engine before its recordings are unpacked. cruise: the revs it settles at, 0 idle .. 1 redline; smooth: an electric motor */
    traits(id) { const e = EngineSounds[id]; return e.traits ||= { smooth: !!e.smooth, level: e.level || 1, cruise: e.cruise ? (e.cruise[0] - e.idle) / (e.redline - e.idle) : null }; },
  };
}
