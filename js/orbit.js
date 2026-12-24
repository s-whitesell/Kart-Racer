/* The spectator's own camera. It starts out behind the racer, where a driver's camera would be; the mouse or a finger swings it
   round them to any angle, and it keeps that angle to the racer through the bends. If something solid gets in between, it moves in closer */
{
  const { wrapAngle } = Track, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const PIVOT = 1.2, LOW = 0.06, HIGH = 1.35, NEAR = 4.5, FAR = 24;

  function create(camera, hit, calm) {
    const centre = new THREE.Vector3(), out = new THREE.Vector3(), aim = new THREE.Vector3();
    let who = null, head = 0, yaw = 0, pitch = 0, reach = 0, room = FAR, wait = 0, clear = 0, home = true;
    const tall = () => innerHeight > innerWidth;
    const rest = () => { const back = tall() ? 10.5 : 8.8, up = (tall() ? 5.4 : 4.5) - PIVOT; return { pitch: Math.atan2(up, back), reach: Math.hypot(up, back) }; };
    function behind() { home = true; yaw = wrapAngle(yaw); }
    function start() { who = null; home = true; yaw = 0; ({ pitch, reach } = rest()); room = FAR; wait = 0; camera.fov = tall() ? 74 : 62; }
    /* Movement in pixels. Once across the screen is a little more than once round the racer */
    function turn(dx, dy) { const k = 7 / Math.max(700, innerWidth); home = false; yaw -= dx * k; pitch = clamp(pitch + dy * k * 0.8, LOW, HIGH); }
    function zoom(by) { home = false; reach = clamp(reach * Math.exp(by * 0.0012), NEAR, FAR); }

    function update(r, a, dt, intro = 0) {
      if (r !== who) { who = r; head = r.vh; room = FAR; wait = 0; }
      head += wrapAngle(r.vh - head) * (1 - Math.exp(-6 * dt));
      if (home) { const to = rest(), k = 1 - Math.exp(-7 * dt); yaw -= yaw * k; pitch += (to.pitch - pitch) * k; reach += (to.reach - reach) * k; }
      const x = r.px + (r.x - r.px) * a, y = r.py + (r.y - r.py) * a, z = r.pz + (r.z - r.pz) * a, face = head + yaw, far = reach + intro * 12, high = pitch + intro * 0.12;
      centre.set(x, y + PIVOT, z);
      out.set(-Math.sin(face) * Math.cos(high), Math.sin(high), -Math.cos(face) * Math.cos(high));
      if (home) room = FAR * 2;                                  // straight behind them is always over the road, as it is for a driver
      else if ((wait -= dt) <= 0) {                              // look for walls a few times a second: in at once, out again when it has stayed clear
        wait = 0.12;
        const d = hit(centre, aim.copy(centre).addScaledVector(out, far + 0.6));
        if (d < far + 0.6) { room = Math.max(1.8, d - 0.6); clear = 0; } else if (++clear > 4) room = FAR * 2;
      }
      const now = Math.min(far, room); shown += (now - shown) * (1 - Math.exp(-(now < shown ? 22 : 3) * dt)); if (!dt || Math.abs(shown - now) > 40) shown = now;
      camera.position.copy(centre).addScaledVector(out, shown);
      const under = Track.project(camera.position.x, camera.position.z, r.idx).y + 0.5; if (camera.position.y < under) camera.position.y = under;
      const lead = 7 * Math.max(0, 1 - Math.abs(wrapAngle(yaw)) / 0.9) * Math.max(0, 1 - Math.abs(pitch - rest().pitch) / 0.7);      // straight behind it looks up the road, from the side at the racer
      camera.lookAt(x + Math.sin(head) * lead, y + 0.8 + lead * 0.045, z + Math.cos(head) * lead);
      const want = (tall() ? 74 : 62) + (calm ? 0 : r.boost > 0 ? 8 : 0);
      camera.fov += (want - camera.fov) * (1 - Math.exp(-7 * dt)); camera.updateProjectionMatrix();
      return r;
    }
    let shown = FAR;
    return { update, start, behind, turn, zoom, get turned() { return !home; }, get yaw() { return yaw; }, get room() { return room; }, get shown() { return shown; } };
  }
  globalThis.Orbit = { create };
}
