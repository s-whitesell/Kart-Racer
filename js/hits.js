/* "x1" in yellow under the player's kart when a power-up of theirs hits a racer, "x2", "x3"… as the same one catches more. race.js does the counting */
{
  const LAST = 1.5;                                              // seconds on screen
  function create(host) {
    const el = document.createElement('div'), at = new THREE.Vector3();
    el.id = 'combo'; el.setAttribute('aria-hidden', 'true'); host.append(el);
    let left = 0;
    return {
      show(n) { if (n < 1) return; left = LAST; el.textContent = `x${n}`; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); },
      /* root: the kart as drawn. aside: a warning marker is using the space right behind it */
      update(camera, root, dt, aside) {
        if (left <= 0) return;
        left -= dt; el.classList.toggle('on', left > 0);
        at.copy(root).project(camera);
        const y = Math.min(innerHeight - 78, (0.5 - at.y / 2) * innerHeight + innerHeight * 0.05);
        el.style.left = `${(0.5 + at.x / 2) * innerWidth + (aside ? Math.min(150, innerWidth * 0.2) : 0)}px`; el.style.top = `${y}px`;
      },
      clear() { left = 0; el.classList.remove('on'); },
    };
  }
  globalThis.Hits = { create };
}
