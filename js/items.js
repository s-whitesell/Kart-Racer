/* Power-ups and road effects: item boxes, bananas, rockets, explosions, bumps, spin-outs and windstream.
   Effects only reads race state (see race.js) and draws it; ItemHud is the held-item window.
   Everything is drawn in "immediate mode": each frame the fixed-size instanced pools are refilled from scratch. */
{
  const T = THREE, TAU = Math.PI * 2;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = k => (Math.random() - 0.5) * 2 * k, fract = x => x - Math.floor(x);
  const hash = i => fract(Math.sin(i * 127.1 + 3.7) * 43758.55);

  /* ---------- models ---------- */
  /* One flap of peel: an arched strip following [reach, height, half width] points outwards from the stem */
  function flap(path, thick, inset, drop) {
    const curve = new T.CatmullRomCurve3(path.map(([r, y, w]) => new T.Vector3(r, y, w))), SEG = 5, pos = [], idx = [];
    const c = new T.Vector3(), d = new T.Vector3();
    for (let i = 0; i <= SEG; i++) {
      curve.getPoint(i / SEG, c); curve.getTangent(i / SEG, d);
      const len = Math.hypot(d.x, d.y) || 1, nx = -d.y / len, ny = d.x / len, w = c.z * inset;       // n points out of the skin
      for (const [side, up] of [[-1, -drop], [-0.55, thick], [0.55, thick], [1, -drop]]) pos.push(c.x + nx * up, c.y + ny * up, side * w);
    }
    for (let i = 0; i < SEG; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + (j + 1) % 4; idx.push(a, b, a + 4, b, b + 4, a + 4); }
    idx.push(0, 2, 1, 0, 3, 2); const e = SEG * 4; idx.push(e, e + 1, e + 2, e, e + 2, e + 3);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  const redRocket = () => rocket('#f0252f');
  function banana() {
    const P = new Kit.Parts(), Y = '#ffd60a', C = '#fff3b8', K = '#6b4318';
    const long = [[0.02, 1.0, 0.16], [0.26, 0.97, 0.25], [0.54, 0.68, 0.31], [0.7, 0.32, 0.3], [0.92, 0.11, 0.24], [1.2, 0.17, 0.09]];
    const skin = flap(long, 0.09, 1, 0.02), pith = flap(long.map(([r, y, w]) => [r, y - 0.05, w]), 0, 0.86, 0.08);
    for (let i = 0; i < 4; i++) {
      const turn = [0, i * TAU / 4 + (i % 2 ? 0.16 : 0), 0], k = i % 2 ? 0.9 : 1.03;
      P.add(skin, Y, [0, 0, 0], turn, [k, 1, 1]).add(pith, C, [0, 0, 0], turn, [k, 1, 1]);
      const a = turn[1], r = 1.17 * k; P.add(new T.SphereGeometry(1, 5, 3), K, [Math.cos(a) * r, 0.18, -Math.sin(a) * r], turn, [0.11, 0.06, 0.08]);
    }
    P.add(new T.SphereGeometry(1, 8, 5), Y, [0, 0.98, 0], [0, 0, 0], [0.27, 0.17, 0.27]);
    P.add(new T.CylinderGeometry(0.085, 0.17, 0.36, 7), Y, [0.03, 1.2, 0], [0, 0, -0.18]);
    P.add(new T.CylinderGeometry(0.1, 0.09, 0.13, 7), K, [0.075, 1.42, 0], [0, 0, -0.18]);
    return P;
  }
  function rocket(B = '#1f6bff') {
    const P = new Kit.Parts(), W = '#ffffff', Y = '#ffd21f', G = '#3b4660', ALONG = [Math.PI / 2, 0, 0];
    const turned = (c, profile, sides = 13) => P.add(new T.LatheGeometry(profile.map(p => new T.Vector2(...p)), sides), c, [0, 0, 0], ALONG);
    turned(B, [[0.3, -0.82], [0.4, -0.62], [0.47, -0.2], [0.48, 0.12], [0.44, 0.42]]);
    turned(W, [[0.44, 0.42], [0.36, 0.72], [0.23, 0.96], [0.09, 1.1], [0.01, 1.13]]);
    turned(Y, [[0.44, 0.34], [0.5, 0.36], [0.5, 0.45], [0.43, 0.47]]);
    turned(G, [[0.01, -0.78], [0.2, -0.8], [0.32, -1.02], [0.26, -1.04], [0.14, -0.86]], 12);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2, s = new T.Shape();
      s.moveTo(-0.12, 0.3); s.lineTo(0.42, 0.3); s.quadraticCurveTo(0.1, 0.5, -0.14, 0.94); s.quadraticCurveTo(-0.3, 1.0, -0.46, 0.9); s.quadraticCurveTo(-0.36, 0.6, -0.42, 0.3);
      const fin = new T.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 2 });
      fin.translate(0, 0, -0.035).rotateY(-Math.PI / 2).translate(0, 0, -0.42);
      P.add(fin, W, [0, 0, 0], [0, 0, a]);
    }
    for (const s of [1, -1]) {                                    // portholes
      P.add(new T.CylinderGeometry(0.2, 0.2, 0.08, 12), W, [0.45 * s, 0, 0.06], [0, 0, Math.PI / 2]);
      P.add(new T.CylinderGeometry(0.13, 0.13, 0.1, 10), '#7fe3ff', [0.46 * s, 0, 0.06], [0, 0, Math.PI / 2]);
    }
    P.add(new T.CylinderGeometry(0.2, 0.2, 0.08, 12), W, [0, 0.45, 0.06]).add(new T.CylinderGeometry(0.13, 0.13, 0.1, 10), '#7fe3ff', [0, 0.46, 0.06]);
    return P;
  }
  /* The chunky slanted arrow of a motorway exit sign, both faces the same */
  function exitArrow() {
    const s = new T.Shape(), pts = [[0, 0.5], [0.5, 0.02], [0.19, 0.02], [0.19, -0.48], [-0.19, -0.48], [-0.19, 0.02], [-0.5, 0.02]];
    pts.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](...p));
    const g = new T.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 1 });
    g.translate(0, 0, -0.08).rotateZ(-Math.PI / 4);
    return new Kit.Parts().add(g, '#ffd21f');
  }
  /* Fat arrow pointing down at a landing spot */
  function pointer() {
    const s = new T.Shape(); [[0, 0], [0.95, 0.95], [0.4, 0.95], [0.4, 1.9], [-0.4, 1.9], [-0.4, 0.95], [-0.95, 0.95]].forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](...p));
    const g = new T.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -0.15);
    return new Kit.Parts().add(g, '#ff2a2a');
  }
  function cube(half, round) {
    const g = new T.BoxGeometry(2, 2, 2, 4, 4, 4), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3(), flat = half - round;
    const snap = x => Math.abs(x) > 0.9 ? Math.sign(x) * half : Math.sign(Math.round(x * 4)) * flat, inside = x => clamp(x, -flat, flat);
    for (let i = 0; i < p.count; i++) {
      v.set(snap(p.getX(i)), snap(p.getY(i)), snap(p.getZ(i))); c.set(inside(v.x), inside(v.y), inside(v.z)); v.sub(c).normalize();
      n.setXYZ(i, v.x, v.y, v.z); c.addScaledVector(v, round); p.setXYZ(i, c.x, c.y, c.z);
    }
    return g;
  }
  const geometry = parts => parts.build({ shadow: false }).children[0].geometry;

  /* ---------- materials ---------- */
  const ink = () => new T.ShaderMaterial({                        // Kit.ink for instanced meshes, a touch heavier far away
    side: T.BackSide,
    vertexShader: `attribute vec3 smoothNormal;
      void main(){ vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.);
        vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * smoothNormal);
        p.xyz += n * .032 * clamp(-p.z / 9., .7, 3.4); gl_Position = projectionMatrix * p; }`,
    fragmentShader: 'void main(){ gl_FragColor = vec4(.07, .06, .16, 1.); }',
  });
  /* A sign in a glass case: green far walls behind the arrow, clear front walls with white keylines and a moving glint */
  const glass = time => new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: false, uniforms: { time, gold: { value: 0 } },      // far walls first, then near
    vertexShader: `varying vec3 q, n, e;
      void main(){ q = position; vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.);
        n = normalize(normalMatrix * mat3(instanceMatrix) * normal); e = -p.xyz; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec3 q, n, e; uniform float time, gold;
      void main(){
        vec3 a = abs(q); vec2 f = a.x > a.y && a.x > a.z ? q.yz : a.y > a.z ? q.xz : q.xy;
        vec2 b = abs(f) - .47; float d = length(max(b, 0.)) + min(max(b.x, b.y), 0.) - .1, aa = fwidth(d) + .008;
        float line = 1. - smoothstep(.05 - aa, .05 + aa, abs(d)), outer = smoothstep(0., aa, d);
        float face = dot(normalize(n), normalize(e)), near = step(0., face); face = abs(face);
        vec3 col = mix(vec3(.0, .23, .07), vec3(.0, .5, .16), clamp(.5 + .5 * q.y, 0., 1.));
        col = mix(col, vec3(1., .5, .02) * (.6 + .4 * q.y), gold);
        float alpha = max(mix(.86, .14 + .3 * gold, near), outer);
        float glint = near * (1. - outer) * smoothstep(.09, .06, abs(fract((f.x + f.y) * .4 - time * .35) - .5));
        col = mix(col, vec3(1.), glint); alpha = max(alpha, glint * .4);
        col = mix(col, vec3(1.), line * near); alpha = max(alpha, line * near);
        float edge = outer * smoothstep(.62, .5, face) * near; col = mix(col, vec3(.006, .005, .021), edge);
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }`,
  });
  const STAR = 0, BURST = 1, RING = 2, SWIRL = 3, FLASH = 4, BLOB = 5;
  const cardSkin = new T.ShaderMaterial({                         // flat cartoon shapes, each drawn by formula so edges stay crisp
    transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6,
    vertexShader: `attribute vec4 info; varying vec2 p; varying vec3 c; varying vec4 v;
      void main(){ p = position.xy; c = instanceColor; v = info; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 p; varying vec3 c; varying vec4 v;          // v: shape, opacity, progress, seed
      const vec3 INK = vec3(.006, .005, .021);
      float spikes(vec2 p, float n, float deep, float seed){      // < 0 inside an n-pointed star of radius 1
        float a = atan(p.x, p.y) / 6.28318 * n, k = floor(a + .5), saw = abs(a - k) * 2.;
        float reach = 1. - seed * .3 * fract(sin(mod(k, n) * 71.7 + seed * 9.) * 437.5);
        float w = 3.14159 / n, x = length(p), t = saw * w; vec2 q = x * vec2(cos(t), sin(t)), tip = vec2(reach, 0.), dent = deep * vec2(cos(w), sin(w)), e = normalize(dent - tip);
        return dot(q - tip, vec2(e.y, -e.x));
      }
      void main(){
        float r = length(p), a = atan(p.y, p.x), aa = fwidth(r) + .004, alpha = 0.; vec3 col = c;
        if (v.x < 1.5) {
          float star = v.x < .5 ? 1. : 0., d = star > .5 ? spikes(p * 1.12, 5., .5, 0.) : spikes(p * 1.03, 11., .56, .9 + v.w * .1);
          float w = fwidth(d) + .004; alpha = 1. - smoothstep(-w, w, d);
          float edge = star > .5 ? -.13 : -.06;
          if (star < .5) col = mix(vec3(1., .98, .8), c, smoothstep(-.3 - w, -.3 + w, d));
          col = mix(col, INK, smoothstep(edge - w, edge + w, d));
        } else if (v.x < 2.5) {
          float thick = mix(.24, .02, v.z); alpha = smoothstep(1. - thick - aa, 1. - thick + aa, r) * (1. - smoothstep(1. - 2. * aa, 1., r));
        } else if (v.x < 3.5) {
          float s = fract((a + r * 2.2) / 6.28318 * 3. ), body = smoothstep(.0, .55, s) * (1. - smoothstep(.62, .66, s));
          float w = .15 * body, b = abs(r - .84 + .16 * s); alpha = (1. - smoothstep(w - aa, w + aa, b)) * step(.02, body);
        } else if (v.x < 4.5) { alpha = 1. - smoothstep(.72, 1., r); col = mix(vec3(1.), c, smoothstep(.3, .9, r)); }
        else alpha = 1. - smoothstep(.45, 1., r);
        gl_FragColor = vec4(col, alpha * v.y);
        #include <colorspace_fragment>
      }`,
  });
  /* Wind parting round a kart: streaks that start at a bow wave in front of the nose, hug the sides and peel off behind.
     uv.y runs from nose (0) to tail (1); info: strength, distance the air has travelled */
  const airSkin = () => new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: `attribute vec2 info; varying vec2 u; varying vec2 v;
      void main(){ u = uv; v = info; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 u; varying vec2 v;
      float h(float x){ return fract(sin(x * 91.7) * 4375.5); }
      float streaks(float lanes, float seed, float many, float fat){       // comet-shaped dashes running from nose to tail, with a slight curl
        float k = (u.x + u.y * .07 + seed * .013) * lanes, id = mod(floor(k), lanes), off = h(id + seed), run = fract(u.y * (.8 + .5 * off) - v.y * (.8 + .7 * off) + off * 7.);
        float body = smoothstep(0., .55, run) * (1. - smoothstep(.62, .7, run));
        float w = fat * body, aa = fwidth(k) + .02, across = abs(fract(k) - .5);
        return step(1. - many, h(id * 3.1 + seed + 40.)) * (1. - smoothstep(w - aa, w + aa, across)) * step(.03, body);
      }
      void main(){
        float d = v.x, thin = streaks(30., 1., .12 + .6 * d, .1 + .1 * d), fat = streaks(17., 5., max(0., d - .3) * .95, .12 + .16 * d);
        float ends = smoothstep(.0, .1, u.y) * (1. - smoothstep(.62, .98, u.y));
        float bow = (1. - smoothstep(.06, .34, u.y)) * d * d * (.22 + .1 * sin(v.y * 40.));       // air piling up at the nose, only when the stream is strong
        float a = max(thin * (.35 + .5 * d), fat * (.3 + .65 * d)) * ends;
        gl_FragColor = vec4(mix(vec3(.45, .87, 1.), vec3(1.), max(fat, thin * .55)), max(a, bow));
        #include <colorspace_fragment>
      }`,
  });

  /* Low glowing wall round a blast area: readable from a kart far away, where a flat ring would be a hairline */
  const fenceSkin = () => new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: 'attribute float glow; varying vec2 u; varying float g; void main(){ u = uv; g = glow; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 u; varying float g;
      void main(){ float up = 1. - u.y; gl_FragColor = vec4(mix(vec3(1., .03, .03), vec3(1., .75, .6), smoothstep(.86, .9, up)), g * (.12 + .75 * up * up));
        #include <colorspace_fragment>
      }`,
  });

  const paint = list => list.map(c => new T.Color(c));
  const FIRE = paint(['#fff6b0', '#ffd21f', '#ff8a14', '#ff4b2e', '#5b5f70']), SMOKE = paint(['#ffffff', '#e6ebf3', '#c3cad8']), GREY = paint(['#c9cfda', '#8d95a6']), TRAIL = paint(['#ffe7a8', '#ffffff', '#f4f7fc', '#e3eaf4', '#cfd9e8']);
  const BLUE = paint(['#1f6bff']), WHITE = paint(['#ffffff']), YELLOW = paint(['#ffd21f']), GREEN = paint(['#1fcf72']), ORANGE = paint(['#ff9a1f']), SKIN = paint(['#ffd60a']), ICE = paint(['#dff7ff', '#7fe0ff']), RED = paint(['#f0252f']), HOT = paint(['#ff2a2a']), DARK = paint(['#101a30']), RAINBOW = ['#ff3b4a', '#ff9a1f', '#ffe23a', '#3ddc6a', '#35b8ff', '#b05cff'].map(c => paint(['#ffffff', c])), SUN = [paint(['#ffffff', '#ffd21f']), paint(['#ffffff'])];

  /* The wind's outline round a kart, [distance ahead, radius] from nose to tail */
  const SHELL = [[3.5, 0.05], [3.4, 0.55], [3.0, 1.15], [2.2, 1.68], [1.0, 2.0], [-0.6, 2.1], [-2.2, 2.0], [-3.8, 1.75], [-5.6, 1.4]];
  const shellAt = z => { let i = 1; while (i < SHELL.length - 1 && SHELL[i][0] > z) i++; const [a, b] = [SHELL[i - 1], SHELL[i]]; return a[1] + (b[1] - a[1]) * clamp((z - a[0]) / (b[0] - a[0]), 0, 1); };

  function create(scene, camera) {
    const time = { value: 0 }, m = new T.Matrix4(), q = new T.Quaternion(), q2 = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), pos = new T.Vector3(), size = new T.Vector3(), tone = new T.Color(), v = new T.Vector3(), look = new T.Vector3();
    const Z = new T.Vector3(0, 0, 1), FLAT = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0));
    const pools = [];
    function pool(geo, material, max, tinted, order = 0) {
      const o = new T.InstancedMesh(geo, material, max);
      o.frustumCulled = false; o.count = 0; o.visible = false; o.renderOrder = order; o.instanceMatrix.setUsage(T.DynamicDrawUsage);
      if (tinted) { o.instanceColor = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3); o.instanceColor.setUsage(T.DynamicDrawUsage); }
      scene.add(o); pools.push(o); return o;
    }
    const put = (o, x, y, z, quat, sx, sy = sx, sz = sx, color) => {
      if (o.count >= o.instanceMatrix.count) return -1;
      m.compose(pos.set(x, y, z), quat, size.set(sx, sy, sz)); o.setMatrixAt(o.count, m);
      if (color) o.setColorAt(o.count, color);
      return o.count++;
    };
    /* Only the instances in use go to the graphics card */
    const send = (a, count) => { a.clearUpdateRanges(); if (count) { a.addUpdateRange(0, count * a.itemSize); a.needsUpdate = true; } };
    const pair = (parts, max, skin = Kit.toon) => { const g = geometry(parts), a = pool(g, skin, max); a.userData.ink = pool(g, ink(), max); return a; };
    const solid = (o, x, y, z, quat, sx, sy, sz) => { put(o, x, y, z, quat, sx, sy, sz); if (Math.hypot(x - camera.position.x, z - camera.position.z) < 58) put(o.userData.ink, x, y, z, quat, sx, sy, sz); };      // no outlines far away

    const arrows = pair(exitArrow(), 48), peels = pair(banana(), 48), rockets = pair(rocket(), 16), lobs = pair(rocket('#f0252f'), 12), pointers = pair(pointer(), 12);
    const stars = pair(Powerups.star(), 16, Powerups.rainbow(time, 0, 1)), suns = pair(Powerups.goldstar(), 64, Powerups.rainbow(time, 1, 1)), shields = { shield: pair(Powerups.shield(), 16), golden: pair(Powerups.golden(), 16) }, irons = pair(Powerups.ball(), 32), barrels = pair(Powerups.barrel(), 16), mounts = pair(Powerups.mount(), 16);
    const silos = { rocket: pair(Powerups.silo(rocket()), 16), lob: pair(Powerups.silo(redRocket()), 16) };
    const dome = new T.SphereGeometry(1, 40, 20), bubbles = pool(dome, Powerups.bubble(time), 16, false, 3), gear = new T.InstancedBufferAttribute(new Float32Array(48), 3), rainbow = Powerups.rainbow(time), radiance = Powerups.rainbow(time, 1);
    dome.setAttribute('gear', gear);
    const wall = new T.CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, 0.5, 0), fence = pool(wall, fenceSkin(), 12, false, 1), glow = new T.InstancedBufferAttribute(new Float32Array(12), 1);
    wall.setAttribute('glow', glow);
    const ring = new T.CylinderGeometry(0.97, 1, 1, 36, 1, true).translate(0, 0.5, 0), blazes = pool(ring, Powerups.flames(time), 36), disc = new T.CircleGeometry(1.07, 40).rotateX(-Math.PI / 2), puddles = pool(disc, Powerups.puddle(time), 12);
    const hot = new T.InstancedBufferAttribute(new Float32Array(72), 2), warm = new T.InstancedBufferAttribute(new Float32Array(24), 2); ring.setAttribute('blaze', hot); disc.setAttribute('blaze', warm);
    const balls = pool(new T.SphereGeometry(1, 11, 7), new T.MeshToonMaterial({ gradientMap: Kit.ramp }), 170, true);
    const chips = pool(new T.SphereGeometry(1, 6, 4), new T.MeshBasicMaterial(), 260, true);
    const cards = pool(new T.PlaneGeometry(2, 2), cardSkin, 150, true), info = new T.InstancedBufferAttribute(new Float32Array(150 * 4), 4);
    cards.geometry.setAttribute('info', info);
    const boxes = pool(cube(0.7, 0.2), glass(time), 48, false, 1);
    const shell = new T.LatheGeometry(SHELL.map(([z, r]) => new T.Vector2(r, z)), 30).rotateX(Math.PI / 2), air = pool(shell, airSkin(), 9, false, 2), flow = new T.InstancedBufferAttribute(new Float32Array(18), 2);
    shell.setAttribute('info', flow);

    const card = (kind, x, y, z, quat, s, color, alpha = 1, progress = 0, seed = 0) => { const i = put(cards, x, y, z, quat, s, s, s, color); if (i >= 0) info.setXYZW(i, kind, alpha, progress, seed); };
    const facing = turn => q2.copy(camera.quaternion).multiply(q.setFromAxisAngle(Z, turn));
    const onRoad = turn => q2.copy(FLAT).multiply(q.setFromAxisAngle(Z, turn));
    const headed = (h, pitch = 0, roll = 0) => q.setFromEuler(e.set(pitch, h, roll));

    /* ---------- particles: one fixed ring of records ---------- */
    const BITS = 300, bits = Array.from({ length: BITS }, () => ({ life: 0 }));
    let slot = 0;
    function spawn(kind, x, y, z, vx, vy, vz, life, s, colors, heavy = 0, drag = 0, shape = 0, wait = 0) {
      const b = bits[slot]; slot = (slot + 1) % BITS;
      b.kind = kind; b.x = x; b.y = y; b.z = z; b.vx = vx; b.vy = vy; b.vz = vz; b.life = b.full = life; b.size = s; b.colors = colors; b.heavy = heavy; b.drag = drag; b.shape = shape; b.wait = wait; b.seed = Math.random();
    }
    const blend = (colors, k) => { const f = k * (colors.length - 1), i = Math.min(colors.length - 1, Math.floor(f)); return tone.copy(colors[i]).lerp(colors[Math.min(colors.length - 1, i + 1)], f - i); };
    function particles(dt) {
      for (const b of bits) {
        if (b.life <= 0) continue;
        if (b.wait > 0) { b.wait -= dt; continue; }
        b.life -= dt; if (b.life <= 0) continue;
        const k = 1 - b.life / b.full, slow = Math.exp(-b.drag * dt);
        b.vx *= slow; b.vz *= slow; b.vy = b.vy * slow - b.heavy * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        const c = blend(b.colors, k);
        if (b.kind === 'ball') { const s = b.size * (k < 0.3 ? 0.5 + 0.5 * Math.sin(k / 0.3 * Math.PI / 2) : 1 - ((k - 0.3) / 0.7) ** 2.4); put(balls, b.x, b.y, b.z, headed(0), s, s, s, c); }
        else if (b.kind === 'chip') { const s = b.size * Math.min(1, (1 - k) * 2.2); put(chips, b.x, b.y, b.z, headed(b.seed * 9 + k * 11, k * 14), s, s * 0.45, s * 0.8, c); }
        else if (b.kind === 'spark') {                            // stretched along its flight
          v.set(b.vx, b.vy, b.vz); const l = v.length() || 1; q.setFromUnitVectors(Z, v.divideScalar(l)); const s = b.size * (1 - k);
          put(chips, b.x, b.y, b.z, q, s * 0.35, s * 0.35, s * (0.9 + l * 0.06), c);
        }
        else if (b.shape === STAR) card(STAR, b.x, b.y, b.z, facing(b.seed * 6 + k * 5), b.size * Math.min(1, k * 8, (1 - k) * 3), c);
        else if (b.shape === BURST) card(BURST, b.x, b.y, b.z, facing(b.seed * 6), b.size * (k < 0.35 ? 0.35 + 0.65 * Math.sin(k / 0.35 * Math.PI / 2) : 1 - ((k - 0.35) / 0.65) ** 3), c, 1, k, b.seed);
        else if (b.shape === FLASH) card(FLASH, b.x, b.y, b.z, facing(0), b.size * (0.5 + 0.5 * Math.sqrt(k)), c, (1 - k) ** 0.7);
        else card(b.shape, b.x, b.y, b.z, onRoad(k * 5), b.size * (0.12 + 0.88 * (1 - (1 - k) ** 2.6)), c, Math.min(1, (1 - k) * 2.2), k);
      }
    }
    const spray = (n, kind, x, y, z, out, up, life, s, colors, heavy, drag) => {
      const start = Math.random() * TAU;
      for (let i = 0; i < n; i++) { const a = start + i * TAU / n + rnd(0.25), f = out * (0.6 + Math.random() * 0.6); spawn(kind, x + Math.sin(a) * s, y, z + Math.cos(a) * s, Math.sin(a) * f, up * (0.45 + Math.random() * 0.8), Math.cos(a) * f, life * (0.75 + Math.random() * 0.5), s * (0.75 + Math.random() * 0.5), colors, heavy, drag); }
    };

    /* ---------- one-off moments ---------- */
    const START = {
      boom(x, y, z) {
        const c = y + 0.9;
        spawn('card', x, y + 0.09, z, 0, 0, 0, 0.5, 6.4, WHITE, 0, 0, RING);
        spawn('card', x, c + 0.3, z, 0, 0, 0, 0.38, 5, ORANGE, 0, 0, BURST);
        if (!calm) spawn('card', x, c + 0.3, z, 0, 0, 0, 0.16, 3.4, YELLOW, 0, 0, FLASH);
        spray(9, 'ball', x, c, z, 9.5, 5, 0.62, 0.95, FIRE, 0, 4.5);
        spray(5, 'ball', x, c + 0.8, z, 3.5, 9, 0.85, 1.15, FIRE, 0, 3.6);
        spray(12, 'chip', x, c, z, 9, 12, 0.95, 0.3, BLUE, 24);
        spray(5, 'chip', x, c, z, 7, 14, 0.95, 0.27, WHITE, 24);
        spray(10, 'spark', x, c, z, 20, 9, 0.38, 0.3, YELLOW, 10);
      },
      blast(x, y, z) {                                              // the red rocket: a dome of fire as wide as its reach
        const c = y + 1.2, R = Race.K.BLAST;
        spawn('card', x, y + 0.1, z, 0, 0, 0, 0.6, R * 1.08, HOT, 0, 0, RING);
        spawn('card', x, y + 0.12, z, 0, 0, 0, 0.75, R * 0.9, WHITE, 0, 0, RING, 0.06);
        spawn('card', x, c + 1.4, z, 0, 0, 0, 0.46, 7.6, HOT, 0, 0, BURST);
        if (!calm) spawn('card', x, c + 1, z, 0, 0, 0, 0.18, 5.5, YELLOW, 0, 0, FLASH);
        spray(14, 'ball', x, c, z, 17, 4, 0.66, 1.35, FIRE, 0, 4.2);
        spray(8, 'ball', x, c + 1.2, z, 6, 13, 0.95, 1.7, FIRE, 0, 3.4);
        spray(16, 'chip', x, c, z, 13, 16, 1.1, 0.36, HOT, 24);
        spray(6, 'chip', x, c, z, 9, 18, 1.1, 0.3, WHITE, 24);
        spray(12, 'spark', x, c, z, 28, 11, 0.42, 0.38, YELLOW, 10);
      },
      wreck(x, y, z) {                                              // a car or lorry going up
        const c = y + 1.6;
        spawn('card', x, c + 1.2, z, 0, 0, 0, 0.46, 8, ORANGE, 0, 0, BURST);
        if (!calm) spawn('card', x, c + 1, z, 0, 0, 0, 0.16, 5, YELLOW, 0, 0, FLASH);
        spray(12, 'ball', x, c, z, 11, 7, 0.75, 1.5, FIRE, 0, 4);
        spray(9, 'ball', x, c + 1.5, z, 4, 12, 1.25, 1.9, SMOKE, 0, 2.6);
        spray(16, 'chip', x, c, z, 13, 17, 1.2, 0.5, DARK, 24);
        spray(10, 'chip', x, c, z, 11, 19, 1.2, 0.4, WHITE, 24);
      },
      ballblast(x, y, z) {
        const c = y + 0.9, R = Race.K.BALL_BLAST;
        spawn('card', x, y + 0.1, z, 0, 0, 0, 0.45, R * 1.08, ORANGE, 0, 0, RING);
        spawn('card', x, c + 0.6, z, 0, 0, 0, 0.36, 3.7, YELLOW, 0, 0, BURST);
        if (!calm) spawn('card', x, c + 0.4, z, 0, 0, 0, 0.15, 2.6, YELLOW, 0, 0, FLASH);
        spray(9, 'ball', x, c, z, 9, 4, 0.55, 0.85, FIRE, 0, 4.4);
        spray(4, 'ball', x, c + 0.7, z, 3, 8, 0.75, 1, FIRE, 0, 3.6);
        spray(10, 'chip', x, c, z, 9, 11, 0.85, 0.28, DARK, 24);
        spray(8, 'spark', x, c, z, 18, 8, 0.36, 0.28, YELLOW, 10);
      },
      thud(x, y, z) {                                               // a cannonball bouncing
        spawn('card', x, y + 0.09, z, 0, 0, 0, 0.32, 2, WHITE, 0, 0, RING);
        spray(6, 'ball', x, y + 0.25, z, 4.5, 2, 0.45, 0.42, SMOKE, 0, 3.2);
        spray(5, 'chip', x, y + 0.2, z, 5, 7, 0.5, 0.16, GREY, 20);
      },
      shoot(x, y, z) {
        spawn('card', x, y + 1.9, z, 0, 0, 0, 0.16, 1.5, YELLOW, 0, 0, BURST);
        spray(7, 'ball', x, y + 1.9, z, 3.4, 2, 0.45, 0.42, SMOKE, 0, 3);
      },
      reflect(x, y, z) {
        spawn('card', x, y + 1.3, z, 0, 0, 0, 0.3, 2.6, ICE, 0, 0, BURST);
        spawn('card', x, y + 0.1, z, 0, 0, 0, 0.4, 4, ICE, 0, 0, RING);
        spray(12, 'spark', x, y + 1.2, z, 15, 7, 0.36, 0.28, ICE, 12);
      },
      star(x, y, z) {
        spawn('card', x, y + 0.1, z, 0, 0, 0, 0.5, 5, YELLOW, 0, 0, RING);
        for (let i = 0; i < 12; i++) { const a = i * TAU / 12; spawn('card', x, y + 1.4, z, Math.sin(a) * 8, 4 + Math.random() * 4, Math.cos(a) * 8, 0.75, 0.42, RAINBOW[i % 6], 12, 1, STAR); }
      },
      goldstar(x, y, z) {
        spawn('card', x, y + 0.1, z, 0, 0, 0, 0.6, 7, YELLOW, 0, 0, RING); spawn('card', x, y + 0.12, z, 0, 0, 0, 0.7, 5, WHITE, 0, 0, RING, 0.08);
        if (!calm) spawn('card', x, y + 1.4, z, 0, 0, 0, 0.2, 4.2, YELLOW, 0, 0, FLASH);
        for (let i = 0; i < 14; i++) { const a = i * TAU / 14; spawn('card', x, y + 1.4, z, Math.sin(a) * 10, 5 + Math.random() * 4, Math.cos(a) * 10, 0.8, 0.5, SUN[i % 2], 12, 1, STAR); }
      },
      push(x, y, z) { spawn('card', x, y + 0.1, z, 0, 0, 0, 0.36, 4, RAINBOW[slot % 6], 0, 0, RING); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; spawn('card', x, y + 1.2, z, Math.sin(a) * 7, 3, Math.cos(a) * 7, 0.45, 0.36, RAINBOW[i], 8, 1, STAR); } },
      surge(x, y, z) { spawn('card', x, y + 0.1, z, 0, 0, 0, 0.32, 3.6, YELLOW, 0, 0, RING); spray(5, 'spark', x, y + 0.6, z, 9, 6, 0.32, 0.26, YELLOW, 8); },
      shield(x, y, z) { spawn('card', x, y + 0.1, z, 0, 0, 0, 0.45, 4.4, ICE, 0, 0, RING); spray(8, 'spark', x, y + 0.6, z, 6, 9, 0.4, 0.22, ICE, 8); },
      golden(x, y, z) { spawn('card', x, y + 0.1, z, 0, 0, 0, 0.5, 4.8, YELLOW, 0, 0, RING); spray(12, 'spark', x, y + 0.6, z, 7, 10, 0.45, 0.26, YELLOW, 8); },
      ward(x, y, z) {                                               // a hit taken by the blue shield
        spawn('card', x, y + 1.3, z, 0, 0, 0, 0.28, 2.7, ICE, 0, 0, BURST);
        spawn('card', x, y + 0.1, z, 0, 0, 0, 0.4, 4.2, ICE, 0, 0, RING);
        spray(12, 'chip', x, y + 1.2, z, 10, 8, 0.6, 0.24, ICE, 18);
      },
      guard(x, y, z) {                                              // and by a layer of the golden one
        spawn('card', x, y + 1.3, z, 0, 0, 0, 0.28, 2.7, YELLOW, 0, 0, BURST);
        spawn('card', x, y + 0.1, z, 0, 0, 0, 0.4, 4.2, YELLOW, 0, 0, RING);
        spray(12, 'chip', x, y + 1.2, z, 10, 8, 0.6, 0.24, YELLOW, 18);
      },
      cannon(x, y, z) { spray(6, 'ball', x, y + 1.4, z, 3, 2, 0.4, 0.36, SMOKE, 0, 3); },
      fizzle(x, y, z) {
        spray(7, 'ball', x, y + 0.8, z, 2.6, 2.6, 0.6, 0.42, GREY, 0, 2.5);
        spray(5, 'chip', x, y + 0.8, z, 3, 5, 0.6, 0.16, BLUE, 16);
      },
      bounce(x, y, z) {
        spawn('card', x, y + 0.9, z, 0, 0, 0, 0.2, 1.1, YELLOW, 0, 0, BURST);
        spray(9, 'spark', x, y + 0.9, z, 11, 7, 0.36, 0.24, YELLOW, 18);
      },
      bump(x, y, z, power) {
        const k = 0.55 + 0.75 * power;
        spawn('card', x, y + 1.15, z, 0, 0.8, 0, 0.26 + 0.1 * power, 1.75 * k, power > 0.6 ? ORANGE : YELLOW, 0, 0, BURST);
        const n = 3 + Math.round(4 * power), a = Math.random() * TAU;
        for (let i = 0; i < n; i++) { const b = a + i * TAU / n, f = 5.5 * k; spawn('card', x, y + 1.3, z, Math.sin(b) * f, 4 + Math.random() * 3, Math.cos(b) * f, 0.6, 0.36 * k, YELLOW, 13, 1, STAR); }
        spray(5 + Math.round(6 * power), 'spark', x, y + 0.9, z, 12 * k, 6, 0.32, 0.24, WHITE, 14);
      },
      splat(x, y, z) {
        spawn('card', x, y + 0.08, z, 0, 0, 0, 0.42, 3.4, YELLOW, 0, 0, RING);
        spray(9, 'chip', x, y + 0.3, z, 6, 9, 0.75, 0.32, SKIN, 22);
        spray(6, 'ball', x, y + 0.3, z, 4, 2, 0.5, 0.45, SMOKE, 0, 3);
      },
      spin(x, y, z) { spray(8, 'ball', x, y + 0.25, z, 5.5, 1.6, 0.55, 0.5, SMOKE, 0, 3.4); },
      throw(x, y, z) { spray(5, 'ball', x, y + 1.1, z, 2.6, 1.5, 0.32, 0.3, SMOKE, 0, 3); },
      boxpop(x, y, z) {
        const c = y + 1.5;
        spawn('card', x, c, z, 0, 0, 0, 0.24, 2.1, GREEN, 0, 0, BURST);
        spray(12, 'chip', x, c, z, 7, 7, 0.7, 0.3, GREEN, 17);
        spray(6, 'chip', x, c, z, 6, 8, 0.7, 0.2, WHITE, 17);
        for (let i = 0; i < 4; i++) spawn('card', x, c, z, rnd(5), 4 + Math.random() * 3, rnd(5), 0.65, 0.34, YELLOW, 11, 0.5, STAR);
      },
    };

    /* ---------- things on the road ---------- */
    const grown = new Float32Array(64).fill(1);
    const near = (x, z, far) => { const dx = x - camera.position.x, dz = z - camera.position.z, ahead = dx * look.x + dz * look.z; return ahead > -6 && dx * dx + dz * dz < far * far; };
    function drawBoxes(list, dt, t, gold) {
      boxes.material.uniforms.gold.value = gold ? 1 : 0;
      for (let i = 0; i < Math.min(list.length, 48); i++) {
        const b = list[i];
        if (b.wait > 0) { grown[i] = 0; continue; }
        grown[i] = Math.min(1, grown[i] + dt * 2.6);
        if (!near(b.x, b.z, 260)) continue;
        const k = grown[i], s = k >= 1 ? 1 : Math.max(0.01, 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2);       // grows back with a little overshoot
        const y = b.y + 1.55 + (calm ? 0 : Math.sin(t * 2.4 + i * 0.9) * 0.16);
        card(BLOB, b.x, b.y + 0.05, b.z, onRoad(0), 1.4 * s, DARK[0], 0.42);
        put(boxes, b.x, y, b.z, headed(b.h + 0.35 + (calm ? 0 : t * 0.9 + i * 0.7), 0.1, 0.08), 1.25 * s);
        solid(gold ? suns : arrows, b.x, y, b.z, headed(Math.atan2(camera.position.x - b.x, camera.position.z - b.z) + (calm ? 0 : Math.sin(t * 1.7 + i) * 0.35)), (gold ? 0.9 : 0.98) * s);
      }
    }
    /* Items move in fixed 60 Hz steps; each keeps a smoothed copy so they glide on any screen */
    const kept = Array.from({ length: 64 }, () => ({ id: null, seen: 0 }));
    let tick = 0;
    function keep(it) {
      let spare = null;
      for (const k of kept) { if (k.id === it.id) return k; if (!spare && k.seen < tick - 1) spare = k; }
      if (!spare) return null;
      spare.id = it.id; spare.x = it.x; spare.y = it.y; spare.z = it.z; spare.pitch = 0; spare.due = 0; spare.land = it.air > 0 ? -1 : 9; return spare;
    }
    function drawItems(list, dt, t) {
      tick++;
      for (const it of list) {
        const k = keep(it); if (!k) continue;
        k.seen = tick;
        const ox = k.x, oy = k.y, oz = k.z, ease = 1 - Math.exp(-28 * dt);
        k.x += it.vx * dt; k.z += it.vz * dt; k.x += (it.x - k.x) * ease; k.z += (it.z - k.z) * ease; k.y += (it.y - k.y) * ease;
        if (Math.hypot(it.x - k.x, it.z - k.z) > 5) { k.x = it.x; k.y = it.y; k.z = it.z; }
        if (!near(k.x, k.z, 230)) continue;
        const away = Math.hypot(k.x - camera.position.x, k.z - camera.position.z);
        if (it.kind === 'lob') {
          target(it.to.x, it.to.y, it.to.z, t, it.age / it.fly, 0.95);
        }
        if (it.kind === 'banana') {
          const s = 1 + 0.4 * clamp((away - 14) / 30, 0, 1), air = Math.max(0, it.air);             // slightly larger far off, so it reads in time
          if (air > 0.02) k.land = -1; else k.land = k.land < 0 ? 0 : k.land + dt;
          const wob = k.land >= 0 && k.land < 0.45 ? Math.exp(-k.land * 7) * Math.cos(k.land * 26) * 0.4 : 0;
          card(BLOB, k.x, k.y + 0.04, k.z, onRoad(0), 1.35 * s / (1 + air * 0.25), DARK[0], 0.5);
          if (air > 0.02) { headed(it.h, it.age * 9, it.age * 2.5); v.set(0, -0.55, 0).applyQuaternion(q); solid(peels, k.x + v.x, k.y + air + 0.55 + v.y, k.z + v.z, q, s); }
          else solid(peels, k.x, k.y + 0.02, k.z, headed(it.id * 2.4), s * (1 + wob * 0.6), s * (1 - wob), s * (1 + wob * 0.6));
        } else if (it.kind === 'ball') {
          const s = 0.52 * (1 + 0.35 * clamp((away - 14) / 30, 0, 1)), y = k.y + s + it.air;
          card(BLOB, k.x, k.y + 0.04, k.z, onRoad(0), 1.1 / (1 + it.air * 0.18), DARK[0], 0.55);
          solid(irons, k.x, y, k.z, headed(it.h, it.age * 6), s);
          for (k.due = Math.min(0.12, k.due + dt); k.due >= 0.04; k.due -= 0.04) spawn('ball', k.x, y, k.z, rnd(0.5), 0.3, rnd(0.5), 0.4, 0.3, GREY, 0, 1);
        } else {
          const h = Math.hypot(it.vx, it.vz) > 1 ? Math.atan2(it.vx, it.vz) : it.h, run = Math.hypot(k.x - ox, k.z - oz), y = k.y + Math.max(0.85, it.air);
          if (it.kind === 'lob') k.pitch = -Math.atan((it.high * (1 - 2 * it.age / it.fly) + it.to.y - it.from.y) / Math.max(1, Math.hypot(it.vx, it.vz) * it.fly));
          else if (run > 0.05) k.pitch += (clamp(-Math.atan2(k.y - oy, run), -0.2, 0.2) - k.pitch) * Math.min(1, dt * 8);
          card(BLOB, k.x, k.y + 0.04, k.z, onRoad(0), 1.15, DARK[0], 0.45);
          solid(it.kind === 'lob' ? lobs : rockets, k.x, y, k.z, headed(h, k.pitch, it.age * 3), 1.12);
          const sx = Math.sin(h) * Math.cos(k.pitch), cz = Math.cos(h) * Math.cos(k.pitch), up = Math.sin(k.pitch), beat = 1 + 0.22 * Math.sin(t * 71 + it.id) + 0.1 * Math.sin(t * 113);
          headed(h, k.pitch);
          for (const [back, w, l, c] of FLAME) put(chips, k.x - sx * (back + l * beat * 0.5), y + up * back, k.z - cz * (back + l * beat * 0.5), q, w, w, l * beat, c);
          for (k.due = Math.min(0.12, k.due + dt); k.due >= 0.021; k.due -= 0.021) { const b = 2.2 + Math.random() * run; spawn('ball', k.x - sx * b, y + up * b + rnd(0.1), k.z - cz * b, it.vx * 0.12 + rnd(0.7), 0.5 + Math.random() * 0.6, it.vz * 0.12 + rnd(0.7), 0.5, 0.46 + Math.random() * 0.14, TRAIL, 0, 1); }
        }
      }
    }
    const FLAME = [[1.0, 0.24, 0.95, new T.Color('#ff7a14')], [1.02, 0.31, 0.36, new T.Color('#ffe23a')]];

    /* ---------- things about a racer ---------- */
    function drawRacer(r, view, t) {
      const p = view.root.position;
      if (r.spin > 0) {
        const fade = Math.min(1, r.spin * 4), dir = r.spinDir || 1;
        card(SWIRL, p.x, p.y + 0.12, p.z, onRoad(dir * t * 11).multiply(q.setFromEuler(e.set(dir > 0 ? Math.PI : 0, 0, 0))), 2.7, WHITE[0], 0.9 * fade);
        const top = view.crown ??= crown(view);
        for (let i = 0; i < 5; i++) { const a = dir * t * 6.5 + i * TAU / 5; card(STAR, p.x + Math.sin(a) * 1.05, p.y + top + Math.sin(a * 2 + t * 3) * 0.1, p.z + Math.cos(a) * 1.05, facing(Math.sin(t * 5 + i) * 0.3), 0.4 * fade, YELLOW[0]); }
      } else if (r.safe > 0) card(RING, p.x, p.y + 0.1, p.z, onRoad(0), 1.9, ICE[0], (0.35 + 0.35 * Math.sin(t * 14)) * Math.min(1, r.safe * 3), 0.72);
    }
    function crown(view) { const b = view.body?.children[0].geometry; if (!b) return 3; if (!b.boundingBox) b.computeBoundingBox(); return Math.min(3.5, view.body.position.y + b.boundingBox.max.y + 0.1); }

    /* What a racer carries, in plain sight: banana or star on the head, rocket silo or cannon over the right shoulder, shield
       over the left. All of it is fixed to the kart, so it leans, hops and spins along */
    const lean = new T.Quaternion(), hold = new T.Quaternion(), swing = new T.Quaternion(), turned = new T.Euler(0, 0, 0, 'YXZ'), spot = new T.Vector3(), RIGHT = -0.8;
    function headTop(view) {                                       // highest point over the middle of the head, hats included
      const b = view.body?.children[0].geometry.attributes.position; if (!b) return 2.8;
      let top = 0;
      for (let i = 0; i < b.count; i++) if (Math.abs(b.getX(i)) < 0.22 && Math.abs(b.getZ(i)) < 0.25) top = Math.max(top, b.getY(i));
      return top;
    }
    /* A point on the kart, relative to the driver's hips, and a direction on it, in the world. Results in spot and hold */
    const fixed = (view, x, y, z, turn = 0, pitch = 0) => {
      const o = view.body.position; spot.set(o.x + x, o.y + y, o.z + z).applyMatrix4(view.tilt.matrixWorld);
      return hold.copy(lean).multiply(swing.setFromEuler(turned.set(pitch, turn, 0)));
    };
    function drawHeld(r, view, dt, t) {
      const p = view.root.position;
      if (!view.body || !near(p.x, p.z, 160)) return;
      view.tilt.updateWorldMatrix(true, false); lean.setFromRotationMatrix(view.tilt.matrixWorld);
      const kind = r.held, pop = view.pop = view.had === kind ? Math.min(1, (view.pop ?? 1) + dt * 5) : 0.3, bob = calm ? 0 : Math.sin(t * 5 + r.id) * 0.05;
      view.had = kind;
      const show = (o, s) => solid(o, spot.x, spot.y, spot.z, hold, s * pop);
      if (kind === 'banana') { fixed(view, 0, (view.top ??= headTop(view)) - 0.2, 0, r.id); show(peels, 0.6); }
      else if (kind === 'bananas') { if (!r.peels) for (let i = 0; i < 3; i++) { fixed(view, 0, (view.top ??= headTop(view)) - 0.2 + i * (0.4 + bob * 0.5), 0, r.id + i * 0.8); show(peels, 0.56 - i * 0.03); } }
      else if (kind === 'star') { const kick = r.riding ? clamp(r.boost / Race.K.STAR_PUSH, 0, 1) * 0.12 : 0; if (r.riding) fixed(view, view.hand[0], view.hand[1] + 0.52 + kick, view.hand[2], calm ? 0 : t * 5); else fixed(view, 0, (view.top ??= headTop(view)) + 0.46 + bob, 0, calm ? 0 : t * 2.2); show(stars, 0.52 + kick); }
      else if (kind === 'goldstar') drawSun(r, view, show, bob, t);
      else if (shields[kind]) { fixed(view, -RIGHT, 0.95 + bob, -0.5, calm ? 0.3 : Math.sin(t * 1.8 + r.id) * 0.5); show(shields[kind], 0.52); }
      else if (silos[kind]) { fixed(view, RIGHT, 0.32, -0.5); show(silos[kind], 0.95); }
      else if (kind === 'cannon') {
        // stowed muzzle up until it is activated, then it swings down to aim; backwards while its driver aims that way
        const back = r.cannon > 0 && r.isPlayer && Race.backward(r), ease = 1 - Math.exp(-14 * dt);
        view.aim = (view.aim ?? -1.3) + ((r.cannon > 0 ? -0.14 : -1.3) - (view.aim ?? -1.3)) * ease; view.about = (view.about ?? 0) + ((back ? Math.PI : 0) - (view.about ?? 0)) * ease;
        view.kick = Math.max(0, (view.kick || 0) - dt * 5);
        fixed(view, RIGHT, 0.1, -0.5); show(mounts, 0.8);
        fixed(view, RIGHT, 0.1 + 0.8 * Powerups.PIVOT, -0.5, view.about, view.aim);
        v.set(0, 0, -0.35 * view.kick).applyQuaternion(hold); spot.add(v); show(barrels, 0.8);
      }
      if (kind !== 'cannon') view.aim = -1.3;
    }
    /* Bananas circling the driver. The rules turn them in 60 Hz steps; the picture goes round evenly and keeps to those */
    function drawWhirl(r, race, view, dt) {
      const p = view.root.position; if (!r.peels) { view.round = null; return; }
      const want = Race.turned(race, r), R = Race.K.WHIRL_R, going = r.whirl > 1.5 || calm || r.whirl * 5 % 1 > 0.35;        // blinking: nearly over
      view.round = view.round == null ? want : view.round + dt * Race.K.WHIRL_TURN; view.round += (want - view.round) * Math.min(1, dt * 10);
      if (!near(p.x, p.z, 160)) return;
      for (const n of [0, 1]) if (r.peels >> n & 1) {
        const a = view.round + n * Math.PI, x = p.x + Math.sin(a) * R, z = p.z + Math.cos(a) * R;
        card(BLOB, x, p.y + 0.04, z, onRoad(0), 0.8, DARK[0], 0.45);
        if (going) solid(peels, x, p.y + 0.3, z, headed(a * 2, 0.25), 0.62);
      }
    }
    /* The golden star is bigger, and glows: a halo that breathes behind it. While its power lasts the driver holds it up in the left hand, and it jumps at every press */
    function drawSun(r, view, show, bob, t) {
      const kick = r.radiant ? clamp(r.boost / Race.K.SHINE_PUSH, 0, 1) * 0.12 : 0, s = (r.radiant ? 0.62 : 0.8) + kick;      // smaller in the hand
      if (r.radiant) fixed(view, view.hand[0], view.hand[1] + 0.68 + kick, view.hand[2], calm ? 0 : t * 5); else fixed(view, 0, (view.top ??= headTop(view)) + 0.82 + bob, 0, calm ? 0 : t * 2.2);
      const beat = calm ? 1 : 1 + 0.1 * Math.sin(t * 6 + r.id);
      card(FLASH, spot.x, spot.y, spot.z, facing(0), 1.75 * s * beat * view.pop, YELLOW[0], r.radiant ? 0.45 : 0.62);
      show(suns, s);
    }
    /* Star power and raised shields */
    function drawPower(r, view, dt, t) {
      const p = view.root.position, on = r.star > 0 && (calm || r.star > 1.6 || r.star * 2.5 % 1 > 0.4);      // blinks as it runs out
      const skin = !on ? Kit.toon : r.radiant ? radiance : rainbow, worn = view.skin || Kit.toon;
      if (skin !== worn) { view.skin = skin; view.tilt.traverse(o => { if (o.material === worn) o.material = skin; }); }
      if (r.star > 0 && near(p.x, p.z, 120)) {
        card(FLASH, p.x, p.y + 0.12, p.z, onRoad(0), r.radiant ? 3.4 : 2.6, r.radiant ? YELLOW[0] : RAINBOW[Math.floor(t * 3) % 6][1], r.radiant ? 0.6 : 0.4);
        for (view.glitter = Math.min(0.2, (view.glitter || 0) + dt * (calm ? 0.4 : 1)); view.glitter >= 0.05; view.glitter -= 0.05)
          spawn('card', p.x + rnd(1.2), p.y + 0.4 + Math.random() * 2, p.z + rnd(1.2), Math.sin(r.vh) * r.v * 0.35, 1.2, Math.cos(r.vh) * r.v * 0.35, 0.6, 0.2 + Math.random() * 0.2, r.radiant ? SUN[slot % 2] : RAINBOW[slot % 6], 0, 1, STAR);
      }
      view.flash = Math.max(0, (view.flash || 0) - dt * 2.5);
      // six panels; the golden one loses two on opposite sides with every hit
      view.raised = clamp((view.raised || 0) + (r.shield > 0 ? dt : -dt) * 5, 0, 1);
      if (view.raised > 0) {
        const s = 2.35 * (0.6 + 0.4 * view.raised) * (1 + 0.08 * view.flash), fade = r.shield > 0 && r.shield < 1.6 ? calm ? 0.5 : 0.6 + 0.4 * Math.cos(r.shield * 16) : 1;
        if (r.shield > 0) { view.gilt = r.gold; view.pairs = Math.max(r.guard, (view.pairs || 0) - dt * 4); }
        const n = put(bubbles, p.x, p.y + 1.35, p.z, headed(0), s, s * 0.86, s); if (n >= 0) gear.setXYZ(n, view.raised * fade, view.flash, view.gilt ? 1 + view.pairs : 0);
      } else view.pairs = 0;
    }

    /* Windstream: air rushing round the follower alone. Everything grows with r.draft, the same number that adds the speed */
    const blown = new Float32Array(16);                            // how far each racer's wind has travelled, so a change of strength never makes it jump
    function drawWind(r, view, i, dt) {
      const d = clamp(r.draft, 0, 1), p = view.root.position, mine = r.isPlayer;
      blown[i] = (blown[i] + dt * (0.7 + 1.9 * d) * (calm ? 0.4 : 1)) % 1000;
      if (!near(p.x, p.z, 120)) return;
      const n = put(air, p.x, p.y + 1.15, p.z, headed(r.vh), 1 + 0.08 * d, 0.92 + 0.08 * d, 1);
      if (n >= 0) flow.setXY(n, d * (mine ? 1 : 0.75), blown[i]);
      // loose streaks further out: none at first, a rush of them at full strength
      const count = Math.round((mine ? 26 : 9) * Math.max(0, d - 0.2) * (calm ? 0.5 : 1)), sx = Math.sin(r.vh), cz = Math.cos(r.vh), thick = 0.018 + 0.036 * d;
      for (let j = 0; j < count; j++) {
        const go = fract(blown[i] * (0.8 + hash(j + i * 50) * 0.5) + hash(j + 200)), along = 3.2 - go * 9.5, a = hash(j + 90) * Math.PI * 1.16 - 0.08 * Math.PI, rim = shellAt(along) + 0.25 + 0.5 * hash(j + 31), side = Math.cos(a) * rim;
        const fade = Math.sin(Math.PI * go) ** 0.7 || 0, turn = clamp((shellAt(along + 0.6) - shellAt(along - 0.6)) / 1.2, -1, 1) * Math.cos(a);
        put(chips, p.x + sx * along + cz * side, p.y + 1.1 + Math.sin(a) * rim, p.z + cz * along - sx * side, headed(r.vh + Math.atan(turn)), thick * fade, thick * fade, (0.35 + 0.95 * d) * fade, ICE[j % 3 ? 0 : 1]);
      }
    }

    /* The burning patch a red rocket leaves: a puddle as wide as the fire reaches, with three rings of flames that die down at the end */
    function drawFires(list, dt) {
      const K = Race.K, R = K.NAPALM_R;
      for (const f of list) {
        if (!near(f.x, f.z, 260)) continue;
        const { s } = f, h = Track.at(s).h, tilt = -Math.atan2(Track.at(s + 4).y - Track.at(s - 4).y, 8), up = clamp((K.NAPALM - f.left) / 0.16, 0, 1), k = up * clamp(0.35 + f.left / 0.35, 0, 1), lie = headed(h, tilt), id = f.use * 1.7 % 40;
        const n = put(puddles, f.x, f.y + 0.12, f.z, lie, R * (0.5 + 0.5 * up), 1, R * (0.5 + 0.5 * up)); if (n >= 0) warm.setXY(n, clamp(f.left / 0.12, 0, 1), id);
        for (const [wide, high, own] of [[0.95, 1.7, 0], [0.62, 2.7, 5], [0.28, 3.4, 9]]) { const w = R * wide * up, i = put(blazes, f.x, f.y + 0.05, f.z, lie, w, high, w); if (i >= 0) hot.setXY(i, k, id + own); }
        for (f.due = Math.min(0.1, (f.due || 0) + dt); f.due >= 0.03; f.due -= 0.03) { const a = Math.random() * TAU, w = Math.sqrt(Math.random()) * R; spawn('spark', f.x + Math.sin(a) * w, f.y + 0.6, f.z + Math.cos(a) * w, rnd(1.5), 5 + Math.random() * 4, rnd(1.5), 0.55, 0.26, YELLOW, 0, 0.8); }
      }
    }

    /* Red target on the road: solid where a red rocket is about to land, faint where the player's would land if thrown now */
    const mark = { on: false, x: 0, y: 0, z: 0 };
    function target(x, y, z, t, k, alpha) {
      const R = Race.K.BLAST, away = Math.hypot(x - camera.position.x, z - camera.position.z), big = clamp(away / 38, 0.7, 2.2), hop = calm ? 0 : Math.abs(Math.sin(t * (k < 0 ? 3 : 8))) * 0.5;
      const n = put(fence, x, y, z, headed(0), R, k < 0 ? 0.9 : 1.7, R); if (n >= 0) glow.setX(n, alpha);
      if (k >= 0) card(RING, x, y + 0.11, z, onRoad(0), R * (1 - 0.86 * k), WHITE[0], alpha, 0.2);     // closes in as the rocket comes down
      solid(pointers, x, y + 1.4 + hop * big, z, headed(Math.atan2(camera.position.x - x, camera.position.z - z)), big * (k < 0 ? 0.75 : 1));
    }
    function drawAim(r, dt, t) {
      if (!r || r.auto || r.held !== 'lob' || r.roll > 0 || r.spin > 0) { mark.on = false; return; }
      const to = Race.aim(r, Race.backward(r)), k = mark.on && Math.hypot(to.x - mark.x, to.z - mark.z) < 30 ? 1 - Math.exp(-16 * dt) : 1;
      mark.on = true; mark.x += (to.x - mark.x) * k; mark.y += (to.y - mark.y) * k; mark.z += (to.z - mark.z) * k;
      target(mark.x, mark.y, mark.z, t, -1, 0.55);
    }

    function update(race, views, dt, t) {
      time.value = calm ? t * 0.3 : t;
      for (const o of pools) o.count = 0;
      camera.getWorldDirection(look); look.y = 0; look.normalize();
      { const me = race.player || race.eye; drawBoxes(race.boxes || [], dt, t, me && Race.golds(race, me)); }      // gold as seen from 7th place or lower
      drawItems(race.items || [], dt, t);
      drawFires(race.fires || [], dt);
      drawAim(race.player, dt, t);
      const ready = race.racers.length === views.length;
      for (const f of race.fx || []) if (START[f.type] && near(f.x, f.z, 140)) {
        const power = f.type === 'bump' ? clamp(f.power ?? 0.5, 0, 1) : 0;
        START[f.type](f.x, f.y, f.z, power);
      }
      if (ready) for (const f of race.fx || []) { if (f.type === 'shoot') views[f.id].kick = 1; else if (f.type === 'reflect' || f.type === 'guard' || f.type === 'ward') views[f.id].flash = 1; }
      if (ready) race.racers.forEach((r, i) => {
        if (r.spin > 0 || r.safe > 0) drawRacer(r, views[i], t);
        if (r.draft > 0.04) drawWind(r, views[i], i, dt);
        views[i].lift(r.riding);
        if (r.held) drawHeld(r, views[i], dt, t); else views[i].had = null;
        drawPower(r, views[i], dt, t); drawWhirl(r, race, views[i], dt);
      });
      particles(dt);
      for (const o of pools) {
        o.visible = o.count > 0;
        if (o.visible) { send(o.instanceMatrix, o.count); if (o.instanceColor) send(o.instanceColor, o.count); }
      }
      send(info, cards.count); send(gear, bubbles.count); send(flow, air.count); send(glow, fence.count); send(hot, blazes.count); send(warm, puddles.count);
    }
    function reset() {
      for (const b of bits) b.life = 0;
      for (const k of kept) { k.id = null; k.seen = -9; }
      tick = 0; grown.fill(1);
      for (const o of pools) { o.count = 0; o.visible = false; }
    }
    reset();
    /* icons: fresh models, e.g. for a turntable or portrait */
    return { update, reset, rainbow, icons: { get banana() { return model(banana); }, get rocket() { return model(rocket, [0, -0.75, 0]); }, get lob() { return model(redRocket, [0, -0.75, 0]); } } };
  }
  function model(make, turn = [0, 0, 0], skin) { const g = new T.Group(), b = make().build({ shadow: false }); if (skin) b.traverse(o => { if (o.material === Kit.toon) o.material = skin; }); b.rotation.set(...turn); g.add(b); return g; }

  /* ---------- held-item window ---------- */
  const NAMES = { banana: 'Banana', bananas: 'Three bananas', rocket: 'Blue rocket', lob: 'Red rocket', shield: 'Reflector shield', golden: 'Golden shield', cannon: 'Cannon', star: 'Rainbow star', goldstar: 'Golden star' }, pictures = {};
  let shown = null, panel = null, button = null, fuse = 0, badge = '';
  function stack() { const P = new Kit.Parts(); for (const [x, y, k] of [[-0.75, 0, 1], [0.75, 0, 1], [0, 1.05, 1]]) { const m = new T.Matrix4().makeScale(k, k, k).setPosition(x, y, y ? -0.2 : 0); for (const [geo, color, own] of banana().list) P.list.push([geo, color, new T.Matrix4().multiplyMatrices(m, own)]); } return P; }
  const ItemHud = {
    html: `<div class="slot"><svg class="none" viewBox="0 0 48 48" aria-hidden="true"><path d="M14 10h24v24l-8-8-14 14-8-8 14-14z"/></svg><i class="icon"></i><b class="shots" hidden></b><i class="fuse" hidden></i></div><kbd aria-hidden="true">Q</kbd>`,
    get shots() {
      return [{ kind: 'banana', object: model(banana, [0.22, 0.7, 0]), y: 0.68, height: 2.4, angle: 0 },
        { kind: 'bananas', object: model(stack, [0.22, 0, 0]), y: 1.2, height: 3.7, angle: 0 },
        { kind: 'rocket', object: model(rocket, [-0.62, 1.05, 0]), y: 0.02, height: 2.4, angle: 0 },
        { kind: 'lob', object: model(redRocket, [-0.62, 1.05, 0]), y: 0.02, height: 2.4, angle: 0 },
        { kind: 'shield', object: model(Powerups.shield, [0, -0.4, 0]), y: 0, height: 2.5, angle: 0 },
        { kind: 'golden', object: model(Powerups.golden, [0, -0.4, 0]), y: 0, height: 2.5, angle: 0 },
        { kind: 'cannon', object: model(Powerups.barrel, [-0.5, 1.0, 0]), y: 0.12, height: 2, angle: 0 },
        { kind: 'star', object: model(Powerups.star, [0, -0.35, 0], Powerups.rainbow({ value: 0 }, 0, 1)), y: 0.02, height: 2.3, angle: 0 },
        { kind: 'goldstar', object: model(Powerups.goldstar, [0, -0.35, 0], Powerups.rainbow({ value: 0 }, 1, 1)), y: 0.02, height: 2.35, angle: 0 }];
    },
    setIcons(urls) { Object.assign(pictures, urls); shown = null; },
    update(racer) {
      const rolling = racer.roll > 0, kinds = rolling && Race.odds(racer.lucky).filter(q => q[1]), kind = rolling ? kinds[Math.floor(racer.roll * 11) % kinds.length][0] : racer.held || '', state = (rolling ? 'roll ' : racer.riding && racer.pushes > 0 ? 'shine ' : 'held ') + kind;
      const { K } = Race, left = racer.riding ? racer.star / (racer.radiant ? K.SHINE : K.STAR) : racer.peels ? racer.whirl / K.WHIRL : racer.cannon / K.CANNON;
      if (panel?.isConnected && left !== fuse) {                         // a bar for the time left of whatever is in use
        const bar = panel.querySelector('.fuse');
        fuse = left; bar.hidden = !(left > 0); bar.style.width = `${Math.round(left * 100)}%`;
      }
      const count = rolling || !kind ? '' : kind === 'goldstar' ? '∞' : kind === 'star' ? racer.riding ? racer.pushes : K.STAR_BOOSTS : kind === 'bananas' ? racer.peels ? (racer.peels & 1) + (racer.peels >> 1) : 3 : racer.cannon > 0 ? racer.shots : '';
      if (panel?.isConnected && count !== badge) { const shots = panel.querySelector('.shots'); badge = count; shots.hidden = count === ''; shots.textContent = count; shots.className = `shots${count === '∞' ? ' endless' : count === 0 ? ' none-left' : ''}`; }       // how many uses are left
      if (panel?.isConnected && state === shown) return;                 // touch the page only when something changed
      panel = document.getElementById('item'); button = document.querySelector('#touch button[data-k=item]');
      if (!panel) return;
      const was = shown; shown = state;
      for (const o of [panel, button]) o?.classList.toggle('shine', state.startsWith('shine'));      // press again, and again
      const picture = kind && pictures[kind] ? `url(${pictures[kind]})` : 'none', icon = panel.querySelector('.icon');
      icon.style.backgroundImage = picture;
      panel.classList.toggle('empty', !kind); panel.classList.toggle('rolling', rolling);
      panel.classList.remove('got'); if (!rolling && kind && was !== null && !racer.riding) { void panel.offsetWidth; panel.classList.add('got'); }
      if (!rolling) panel.setAttribute('aria-label', kind ? `Held power-up: ${NAMES[kind]}` : 'Held power-up: none');
      if (button) { button.style.backgroundImage = picture; button.classList.toggle('empty', !kind || rolling); button.classList.toggle('ready', !!kind && !rolling); }
    },
  };

  globalThis.Effects = { create };
  globalThis.ItemHud = ItemHud;
}
