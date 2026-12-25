/* Notes in the game's own database that the game is open, so that a new version can be held back until it is closed: claude.ai reloads an open page
   as soon as a new version goes live, and a page cannot refuse.

   open/<browser>: { since, seen, screen }, written every minute while the page is open and somebody has touched it in the last half hour, and taken
   away when it is closed. A note that has not been renewed for three minutes is left over from a page that is gone: that is how a crash, a sleeping
   computer or a page forgotten in a tab reads. Holds nothing about the player. Outside claude.ai it does nothing. */
{
  const EVERY = 60e3, IDLE = 30 * 60e3, KEY = 'sunway-browser';
  /* screen(): what the page is showing */
  async function start(screen) {
    if (typeof globalThis.claude?.use !== 'function') return;
    let id = Math.random().toString(36).slice(2, 10), touched = Date.now(), there = false, busy = false, ref;
    try { id = localStorage.getItem(KEY) || id; localStorage.setItem(KEY, id); } catch { /* storage may be off: a new name each visit */ }
    for (const e of ['keydown', 'pointerdown', 'pointermove', 'touchstart']) addEventListener(e, () => { touched = Date.now(); }, { passive: true });
    try { ref = (await globalThis.claude.use('db'))?.doc(`open/${id}`); } catch { /* as if there were none */ }
    if (!ref) return;
    const since = new Date().toISOString();
    async function note() {
      if (busy || Date.now() - touched > IDLE) return;
      busy = true;
      try { await ref.set({ since, seen: new Date().toISOString(), screen: screen() }); there = true; } catch { /* the next one may get through */ } finally { busy = false; }
    }
    note(); setInterval(note, EVERY);
    addEventListener('pagehide', () => { if (there) ref.delete().catch(() => { /* it goes stale by itself */ }); });
  }
  globalThis.Session = { start };
}
