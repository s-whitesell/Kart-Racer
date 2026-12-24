/* The television crew. Once the player's race is run it films the kart, and now and then a rival, with a new shot every few seconds.
   A race that is only watched has race.eye instead: the one racer to stay with.
   Places come from the course itself, always between its two edges, and a shot is only used if nothing solid is in the way */
{
  const { mod, wrapAngle } = Track;
  let L, at, point, project; Track.follow(t => { ({ L, at, point, project } = t); });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;

  /* Each shot: seconds, height above the road, and where to stand, relative to the kart: along the road and across it */
  const SHOTS = {
    post: { time: 9 },                                           // left standing at the roadside as they come past
    nose: { time: 5, high: 1.5, along: 7.5, across: 2.4, fov: 48, tight: true },
    wheel: { time: 4.5, high: 1.1, along: 1.6, across: 5, fov: 52, tight: true },
    tail: { time: 5, high: 1.6, along: -7, across: 1.8, fov: 58, tight: true },
    crane: { time: 6, high: 13, along: -17, across: 3, fov: 46, drop: 7 },
    above: { time: 5, high: 23, along: -9, across: 0, fov: 40 },
    round: { time: 6.5, high: 3, spin: 0.55, fov: 50 },
  };
  const ORDER = ['post', 'nose', 'post', 'crane', 'wheel', 'post', 'round', 'tail', 'above'];

  function create(camera, solids, calm) {
    const ray = new THREE.Raycaster(), from = new THREE.Vector3(), to = new THREE.Vector3(), aim = new THREE.Vector3(), spot = new THREE.Vector3();
    let shot = null, who = null, age = 0, turn = 0, side = 1, angle = 0, post = null, look = 0, bad = 0, checked = 0;

    /* How far from one place towards another the first solid thing is; Infinity if nothing is in the way */
    function hit(a, b) {
      const dist = to.subVectors(b, a).length(); if (dist < 0.5) return Infinity;
      ray.set(a, to.divideScalar(dist)); ray.near = 0.2; ray.far = dist; ray.camera = camera;
      return ray.intersectObject(solids(), true).find(h => h.object.visible && !h.object.isSprite)?.distance ?? Infinity;
    }
    const blocked = (a, b) => hit(a, b) < Infinity;
    const body = (r, a) => ({ x: r.px + (r.x - r.px) * a, y: r.py + (r.y - r.py) * a, z: r.pz + (r.z - r.pz) * a });
    /* Keep a camera over the road, inside its edges */
    function stand(x, z, high, hint) {
      const p = project(x, z, hint), w = Track.sides(p), lo = w.lo + 1.2, hi = w.hi - 1.2, q = p.d < lo || p.d > hi ? point(p.s, clamp(p.d, lo, hi)) : { x, z };
      return spot.set(q.x, p.y + high, q.z);
    }
    function place(r, b, dt) {                                   // where a moving shot stands now
      const s = SHOTS[shot], h = look, sin = Math.sin(h), cos = Math.cos(h);
      let along = s.along, across = s.across * side, high = s.high;
      if (s.spin) { angle += s.spin * side * dt; along = Math.cos(angle) * 9; across = Math.sin(angle) * 9; }
      if (s.drop) high -= s.drop * Math.min(1, age / s.time);
      return stand(b.x + sin * along + cos * across, b.z + cos * along - sin * across, high, r.idx);
    }
    function choose(race) {
      if (race.eye) return race.eye;                             // a spectator has picked somebody
      const me = race.player, others = race.racers.filter(r => r !== me && r.spin <= 0);
      if (turn % 3 !== 2 || !others.length) return me;
      const gap = r => Math.min(...race.racers.filter(o => o !== r).map(o => { const g = mod(o.s - r.s, L); return Math.min(g, L - g); }));      // the closest fight
      return others.sort((a, b) => gap(a) - gap(b))[Math.floor(Math.random() * 3)] || me;
    }
    function ready(r, b) {
      look = at(r.s).h; age = 0; bad = 0; checked = 0; post = null;
      from.set(b.x, b.y + 1.3, b.z);
      if (shot !== 'post') { angle = Math.random() * 6; return !blocked(from, place(r, b, 0)); }
      const lead = clamp(r.v * 1.7, 26, 78), p = at(r.s + lead), open = p.half > 20, w = Track.sides({ i: p.i, s: mod(r.s + lead, L), d: r.d, half: p.half }), d = open ? clamp(r.d + side * 13, w.lo + 1.5, w.hi - 1.5) : side * (p.half - 1.5), q = point(r.s + lead, d), high = 1.5 + Math.random() * 2.6;
      post = new THREE.Vector3(q.x, p.y + high, q.z); post.s = r.s + lead;
      const seen = g => { const c = open ? point(r.s + g, r.d) : at(r.s + g); from.set(c.x, c.y + 1.3, c.z); return !blocked(from, post); };
      return seen(lead * 0.55) && seen(lead - 9) && seen(lead + 10);
    }
    function cut(race, a) {
      who = choose(race); turn++;
      const last = shot;
      for (let k = 0; k < 7; k++) {
        shot = calm ? 'post' : ORDER[Math.floor(Math.random() * ORDER.length)]; side = Math.random() < 0.5 ? -1 : 1;
        if (shot === last && !calm && k < 6) continue;
        if (ready(who, body(who, a))) return;
      }
      shot = calm ? 'post' : 'tail'; ready(who, body(who, a));   // low behind the kart, over the road, is clear nearly everywhere
    }
    /* Films one frame; returns the racer in the picture */
    function update(race, a, dt) {
      if (!who || !race.racers.includes(who) || race.eye && race.eye !== who) cut(race, a);
      age += dt; checked += dt;
      let b = body(who, a), s = SHOTS[shot];
      const passed = () => mod(who.s - post.s + L / 2, L) - L / 2;
      let over = age > s.time;
      if (post) { const away = Math.hypot(b.x - post.x, b.z - post.z); over ||= away > 42 && age > 1.5 && passed() > 0 || away > 130; }
      else if (s.tight && age > 1.2) {                           // somebody is about to drive through the lens
        const c = camera.position;
        over ||= race.racers.some(r => r !== who && Math.hypot(r.x - c.x, r.z - c.z) < 1.9) || race.traffic.some(o => !(o.toss > 0) && Math.hypot(o.x - c.x, o.z - c.z) < o.long / 2 + 0.8);
      }
      if (!over && checked > 0.25) { checked = 0; from.set(b.x, b.y + 1.3, b.z); bad = blocked(from, camera.position) ? bad + 1 : 0; over = bad > 1; }
      if (over) { cut(race, a); b = body(who, a); s = SHOTS[shot]; }
      look += wrapAngle(at(who.s).h - look) * (1 - Math.exp(-4 * dt));
      camera.position.copy(post || place(who, b, dt));
      const dist = camera.position.distanceTo(aim.set(b.x, b.y + 1.1, b.z));
      camera.lookAt(aim);
      const fov = post ? clamp(2 * Math.atan(6.5 / dist) * 180 / Math.PI, 16, 62) : s.fov;
      camera.fov = innerHeight > innerWidth ? Math.min(80, fov * 1.25) : fov; camera.updateProjectionMatrix();
      return who;
    }
    return { update, hit, start() { who = null; shot = null; turn = 0; }, get shot() { return shot; }, get who() { return who; } };
  }
  globalThis.Cinema = { create, SHOTS };
}
