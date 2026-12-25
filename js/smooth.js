/* Keeps the game at 60 pictures a second, giving up as little as it can. Nothing here draws; main.js passes the times in and carries out what comes back.

   Two things can be too slow, and they need different cures. If it is the graphics card, a coarser picture helps, and as a last step no shadows. If it is
   the scripts, that would only cost looks, so the picture stays, and the rivals plan with fewer branches instead if it is their planning that takes long.
   A graphics card that tells its time (GpuClock) answers which of the two it is. For the others a step down is a trial: if the pictures do not come
   any faster for it, the step is taken back and not tried again in this race. After a while without trouble the picture gets better again.

   A trial can also pass by luck, when a hard stretch of road ends just then. So once the picture is two steps down and still late, it has to have become clearly
   faster since the first step. If not, the sharp picture is tried again, and stays for the rest of the race unless it proves slower.

   A better picture is only peeked at: if it plainly makes the pictures come slower, it is gone again in well under a second, not after the two windows a trial takes.

   Where the scripts plainly take most of the time, and not in handing pictures to the card, no step down is tried at all: an old laptop that has got hot is like that.

   smooth = Smooth.create(top, change)      top(): the sharpest pixel ratio worth having. change({ ratio, shadows, light }): do it, now
   smooth.begin()                           a race starts, everything is loaded
   smooth.rest()                            what comes next does not count: a pause, a loading screen
   smooth.frame(ms, rules, gpu, busy, draw) after every picture. ms: since the last one; rules: of that, for racing and rivals; gpu: the card's time, now and then;
                                            busy: all of the scripts' time; draw: of that, in three.js */
{
  const S = { WINDOW: 60, SETTLE: 25, SLOW: 19, FINE: 17.9, HELPS: 0.94, WORTH: 0.85, PEEK: 8, SAMPLE: 15, WORSE: 1.3, WAIT: 8, FLOOR: 0.75, STEP: 0.8, RULES: 5, BUSY: 0.55, CARD: 7, ROOM: 12 };
  const middle = list => [...list].sort((a, b) => a - b)[list.length >> 1];

  function create(top, change) {
    /* How far down: 0 is the best picture, each step has STEP times the pixels each way, the last one has no shadows */
    const ratios = () => { const list = [top()]; while (list.at(-1) * S.STEP > S.FLOOR) list.push(list.at(-1) * S.STEP); if (list.at(-1) > S.FLOOR) list.push(S.FLOOR); return list; };
    let down = 0, light = false, skip = S.SETTLE, times = [], rules = [], gpu = [], works = [], draws = [], bad = 0, good = 0, wait = S.WAIT, trial = null, futile = false, proven = false, first = null, thinking = 0;      // first: where the steps down began, and how slow it was there
    const now = () => { const list = ratios(), last = list.length; return { ratio: list[Math.min(down, last - 1)], shadows: down < last, light }; };
    const fresh = () => { times = []; rules = []; works = []; draws = []; gpu = []; bad = good = 0; skip = S.SETTLE; };
    function go(to) { down = Math.max(0, Math.min(ratios().length, to)); fresh(); change(now()); }

    /* The end of a try at a better picture. It costs more than the driver should see: longer until the next one, or none in this race */
    function worse({ from, back }) { trial = null; if (back) proven = true; else wait *= 2; go(from); }
    const peek = next => { trial = next; go(next.back ? first.at : down - 1); skip = S.PEEK; };
    function judge() {
      const kept = times.sort((a, b) => a - b).slice(0, -2), ms = kept.reduce((a, b) => a + b, 0) / kept.length; thinking = rules.reduce((a, b) => a + b, 0) / times.reduce((a, b) => a + b, 0) * 1000 / 60;      // a hiccup or two says nothing. thinking: per sixtieth of a second, since a late picture has more racing to catch up on
      const sum = list => list.reduce((a, b) => a + b, 0), work = sum(works), scripts = work > S.BUSY * sum(times) && sum(draws) < work / 2;      // a card that cannot keep up makes three.js wait, which shows in draws
      times = []; rules = []; works = []; draws = []; const card = gpu.length > 2 ? middle(gpu) : null; gpu = gpu.slice(-6);
      if (trial) {
        trial.after.push(ms); if (trial.after.length < 2) return;
        const { from, before, after, up, back } = trial, was = Math.min(...after); trial = null;
        if (back) { if (was * S.WORTH > before) worse({ from, back }); else { futile = true; first = null; } return; }
        if (up) { if (was > S.SLOW) worse({ from }); else if (!down) first = null; return; }
        if (was > before * S.HELPS) { futile = true; go(from); }
        return;
      }
      if (ms > S.SLOW) { bad++; good = 0; } else { bad = 0; good = ms < S.FINE ? good + 1 : 0; }
      if (bad > 1) {
        if (thinking > S.RULES && !light) { light = true; go(down); }
        else if (first && !proven && down - first.at > 1 && ms > first.ms * S.WORTH) peek({ from: down, before: ms, after: [], back: true });
        else if (down < ratios().length && !futile && !scripts && !(card != null && card < S.CARD)) { first ||= { at: down, ms }; trial = { from: down, before: ms, after: [] }; go(down + (ms > 30 ? 2 : 1)); }
      } else if (good >= wait && down > 0 && !(card != null && card / S.STEP ** 2 > S.ROOM)) peek({ from: down, before: ms, after: [], up: true });
    }
    return {
      begin() { trial = first = null; futile = proven = false; wait = S.WAIT; if (thinking < S.RULES / 3) light = false; fresh(); change(now()); },
      rest() { times = []; rules = []; works = []; draws = []; skip = S.SETTLE; },
      frame(ms, racing, card, busy = racing, draw = 0) {
        if (card != null && skip <= 0) gpu.push(card);
        if (ms > 400) return;                                      // the page was somewhere else
        if (skip > 0) { skip--; return; }
        times.push(ms); rules.push(racing); works.push(busy); draws.push(draw); 
        if (trial && (trial.up || trial.back) && !trial.after.length && times.length % S.SAMPLE === 0 && times.length < S.WINDOW) {
          const kept = [...times].sort((a, b) => a - b).slice(0, -2); if (kept.reduce((a, b) => a + b, 0) / kept.length > trial.before * (times.length > S.SAMPLE ? 1 / S.WORTH : S.WORSE)) { worse(trial); return; }
        }
        if (times.length >= S.WINDOW) judge();
      },
      get now() { return now(); },
    };
  }

  /* How long the graphics card works on a picture, in ms, where the browser tells. Asked for one picture in twelve, and the answer comes some pictures later */
  function GpuClock(gl) {
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); let n = 0, open = null, waiting = null;
    return {
      start() { if (!ext || waiting || n++ % 12) return; open = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, open); },
      stop() { if (!open) return; gl.endQuery(ext.TIME_ELAPSED_EXT); waiting = open; open = null; },
      read() {
        if (!waiting || !gl.getQueryParameter(waiting, gl.QUERY_RESULT_AVAILABLE)) return null;
        const ms = gl.getQueryParameter(waiting, gl.QUERY_RESULT) / 1e6, broken = gl.getParameter(ext.GPU_DISJOINT_EXT); gl.deleteQuery(waiting); waiting = null;
        return broken || !(ms > 0) ? null : ms;
      },
    };
  }

  globalThis.Smooth = { create, GpuClock, S };
}
