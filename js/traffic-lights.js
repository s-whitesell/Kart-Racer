/* The lamps of the road traffic, and the light they throw. For every vehicle, three things are drawn, each for all vehicles at once:
   lenses   the glass of the lamps: bright with a hot spot when you look into them, coloured glass from the side
   glare    the shine around a lamp. It belongs to the eye, not to the vehicle: strong in the beam, gone beside it
   pools    light on the road ahead and behind, following its slope, and at dusk or by night the beams in the air
   The nearest vehicles also light up whatever is made of Kit.toon: karts, drivers, other traffic, much of the scenery (see `lit` in kit.js).
   None of it is a light of three.js, which every material would have to work out for every pixel.

   const lights = TrafficLights.create(group, { night, course }): night, a number or { value }, 0 in sunshine to 1 in the dark.
   Each picture: start(), a car() for every vehicle and lamp() for a single light, then done(focus).
   The lamps of a vehicle are described in traffic-models.js. */
{
  const T = THREE, HEAD = 0, TAIL = 1, TURN = 2, MARK = 3, SIGN = 4, REACH = { glare: 320, lens: 110, pool: 210, beam: 150 };
  const KIND = { head: HEAD, tail: TAIL, top: TAIL, stop: TAIL, turn: TURN, mark: MARK, beacon: TURN, sign: SIGN }, SIZE = { head: 3.4, tail: 2.5, top: 1.7, stop: 0.9, turn: 3, mark: 0.9, beacon: 2.6, sign: 0 };
  /* How bright a lamp is for somebody who sees it under an angle; f is its cosine. Headlights have a narrow beam in a wide one, taillights are made to be seen from
     the whole of behind, signals from the side too */
  const AIM = `float aimed(float f, float kind){ float w = max(f, 0.);
      return kind < .5 ? .2 * w + .4 * pow(w, 4.) + .4 * pow(w, 20.) : kind < 1.5 ? .55 * w + .45 * pow(w, 3.) : kind < 2.5 ? .45 + .55 * abs(f) : .3 * step(0., f) + .7 * w; }
    vec3 hot(float kind){ return kind < .5 ? vec3(1., .97, .84) : kind < 1.5 ? vec3(1., .36, .28) : kind < 2.5 ? vec3(1., .70, .16) : vec3(1., .82, .42); }
    vec3 shine(float kind){ return kind < .5 ? vec3(1., .84, .48) : kind < 1.5 ? vec3(1., .03, .05) : vec3(1., .46, .03); }`;
  const mixed = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };      // colours are already multiplied by how much they cover, so light can add and cover at the same time

  function create(group, { night = 0, course = Track, most = 480 } = {}) {
    const dark = typeof night === 'object' ? night : { value: night }, screen = { value: 540 }, size = new T.Vector2();
    const list = (n, k) => new T.InstancedBufferAttribute(new Float32Array(n * k), k).setUsage(T.DynamicDrawUsage), still = o => { o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.raycast = () => {}; group.add(o); return o; };
    const instanced = (base, attributes) => { const g = new T.InstancedBufferGeometry(); g.setIndex(base.index); g.setAttribute('position', base.attributes.position); for (const k in attributes) g.setAttribute(k, attributes[k]); g.instanceCount = 0; return g; };
    const send = (a, n) => { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; };

    /* ---------- lenses: a shallow dome, round or nearly square ---------- */
    const lensAt = list(most, 4), lensAim = list(most, 4), lensSize = list(most, 3), dome = new T.SphereGeometry(1, 12, 4, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);
    const lens = still(new T.Mesh(instanced(dome, { at: lensAt, aim: lensAim, size: lensSize }), new T.ShaderMaterial({
      vertexShader: `attribute vec4 at, aim; attribute vec3 size; varying vec2 q, look; varying float kind, power; ${AIM}
        void main(){ vec3 f = vec3(aim.x * aim.w, aim.z, aim.y * aim.w), r = vec3(aim.y, 0., -aim.x), u = cross(f, r); vec2 p = position.xy; float l = length(p);
          if (size.z > .5 && l > 0.) { vec2 d = abs(p / l); p *= 1. / pow(pow(d.x, 7.) + pow(d.y, 7.), 1. / 7.); } q = p;
          vec3 w = at.xyz + r * p.x * size.x + u * p.y * size.y + f * (.02 + position.z * .3 * min(size.x, size.y)), e = normalize(cameraPosition - w); look = vec2(dot(e, r), dot(e, u)); kind = at.w;
          power = aimed(dot(e, f), kind); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `varying vec2 q, look; varying float kind, power; ${AIM}
        void main(){ vec3 glass = kind < .5 ? vec3(.80, .85, .88) : kind < 1.5 ? vec3(.70, .05, .09) : kind < 2.5 ? vec3(.86, .42, .06) : vec3(.95, .66, .26);
          float r = max(length(q * .9), max(abs(q.x), abs(q.y)) * .9), bulb = length(q - look * vec2(1.1, .9));                 // the bulb behind the glass moves away as you walk round it
          float ribs = .93 + .07 * sin(q.x * 16.), glow = power * smoothstep(1.7, .1, bulb);
          vec3 c = mix(glass * ribs, shine(kind), clamp(power * 1.5, 0., 1.) * .75); c = mix(c, hot(kind), clamp(glow * 1.9, 0., 1.)); c = mix(c, vec3(1.), clamp(glow * 2.2 - (kind < .5 ? .55 : 1.35), 0., 1.) * .9);
          gl_FragColor = vec4(c * mix(1., .74, smoothstep(.78, 1., r) * (1. - .7 * power)), 1.); }` })));

    /* ---------- glare ---------- */
    const glareAt = list(most, 4), glareAim = list(most, 4), g = new T.BufferGeometry(), points = a => new T.BufferAttribute(a.array, a.itemSize).setUsage(T.DynamicDrawUsage), P = points(glareAt), A = points(glareAim);
    g.setAttribute('position', P); g.setAttribute('at', P); g.setAttribute('aim', A);                  // [x, y, z, size], [forward x, y, z, kind]
    const glare = still(new T.Points(g, new T.ShaderMaterial({ uniforms: { screen, dark }, ...mixed,
      vertexShader: `uniform float screen, dark; attribute vec4 at, aim; varying vec3 tone, core; varying float power, star, fine; ${AIM}
        void main(){ vec3 e = cameraPosition - at.xyz; float far = length(e), kind = aim.w, any = step(dot(aim.xyz, aim.xyz), .01), f = mix(dot(e / far, aim.xyz), 1., any); power = aimed(f, kind) * smoothstep(${REACH.glare}., ${REACH.glare - 70}., far);
          tone = shine(kind); core = hot(kind); star = kind < .5 ? smoothstep(.45, .95, power) : 0.; vec4 p = viewMatrix * vec4(at.xyz, 1.); float deep = max(1., -p.z); p.xyz *= 1. - min(.5, deep * .1) / deep;
          float natural = at.w * (.45 + .75 * power) * (.85 + .3 * dark) * screen * 1.3 / deep, least = (kind > 1.5 && kind < 2.5 ? 19. : 16.) * screen / 540. * min(1., at.w / 2.); fine = smoothstep(least * 2.5, least, natural);
          gl_PointSize = clamp(natural, least, screen * .42); gl_Position = power < .02 ? vec4(0., 0., 2., 1.) : projectionMatrix * p; }`,
      /* no edge anywhere: the light only thins out. Seen small, the middle stays bright, so a lamp far away is still a point of light */
      fragmentShader: `uniform float dark; varying vec3 tone, core; varying float power, star, fine;
        void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = length(q), edge = max(0., 1. - r), near = exp(-r * r * mix(22., 7., fine)), halo = exp(-r * 2.6) * edge, ray = star * edge * edge * (.030 / (abs(q.y) + .035) * exp(-abs(q.x) * 2.2) + .014 / (abs(q.x) + .03) * exp(-abs(q.y) * 5.));
          float body = power * near * mix(.85, 1.25, fine) + power * halo * .72 + ray * .5; if (body < .006) discard;
          vec3 c = mix(tone, core, clamp(near * 1.3, 0., 1.)); float a = clamp(body, 0., 1.); gl_FragColor = vec4(c * a, a * mix(.92, .35, dark)); }` })));
    glare.onBeforeRender = renderer => { screen.value = renderer.getDrawingBufferSize(size).y; }; glare.renderOrder = 60;

    /* ---------- pools on the road and beams in the air: strips of six pieces ---------- */
    const strips = 360, poolAt = list(strips, 4), poolDir = list(strips, 4), poolBend = list(strips, 4), poolLight = list(strips, 4), strip = new T.PlaneGeometry(1, 1, 1, 6).translate(0, 0.5, 0);
    const pools = still(new T.Mesh(instanced(strip, { at: poolAt, dir: poolDir, bend: poolBend, light: poolLight }), new T.ShaderMaterial({ uniforms: { dark }, ...mixed, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12,
      /* at: where it starts, and its shape (0 headlights, 1 round, 2 in the air). dir: the way it goes, its length and width. bend: height a third, two thirds and all of the way along */
      vertexShader: `attribute vec4 at, dir, bend, light; varying vec2 q; varying vec4 tone; varying float shape;
        void main(){ float t = position.y; shape = at.w; q = vec2(position.x * 2., t); tone = light; vec3 f = vec3(dir.x, 0., dir.y), r = vec3(dir.y, 0., -dir.x), w = at.xyz + f * t * dir.z;
          w.y += t < .34 ? bend.x * t * 3. : t < .67 ? mix(bend.x, bend.y, t * 3. - 1.) : mix(bend.y, bend.z, t * 3. - 2.);
          if (shape > 1.5) { vec3 e = cameraPosition - w, side = normalize(cross(f, e)); w += side * position.x * dir.w * mix(.16, 1., t); tone *= smoothstep(.12, .6, length(cross(f, normalize(e)))); } else { w += r * position.x * dir.w; if (shape < .5) { w.y += .26 * t; w += normalize(cameraPosition - w) * .7 * t; } }      // the far end is held a little off the road, which may bend up under it
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `uniform float dark; varying vec2 q; varying vec4 tone; varying float shape;
        void main(){ float a; if (shape < .5) { float wide = mix(.24, .62, q.y), x = abs(q.x), lobe = exp(-pow((x - mix(.36, .24, q.y)) / wide, 2.) * 1.8); a = lobe * smoothstep(0., .16, q.y) * pow(1. - q.y, 1.25) * 1.5 * smoothstep(1., .72, x); }
          else if (shape < 1.5) { vec2 p = vec2(q.x, q.y * 2. - 1.); a = pow(max(0., 1. - length(p)), 1.5); }
          else a = pow(max(0., 1. - abs(q.x)), 1.4) * pow(1. - q.y, 1.6);
          a *= tone.a; if (a < .004) discard; gl_FragColor = vec4(tone.rgb * a, a * mix(.45, .08, dark)); }` })));
    pools.renderOrder = 2;

    let nl = 0, ng = 0, np = 0, nb = 0; const beams = Array.from({ length: Kit.lit.most }, () => ({ far: 1e9, a: new T.Vector4(), b: new T.Vector4() }));
    const lamp = (x, y, z, big, fx, fy, fz, kind) => { if (ng < most) { P.setXYZW(ng, x, y, z, big); A.setXYZW(ng++, fx, fy, fz, kind); } };
    function pool(shape, x, y, z, fx, fz, long, wide, h1, h2, h3, r, gr, b, a) { if (np >= strips) return; poolAt.setXYZW(np, x, y, z, shape); poolDir.setXYZW(np, fx, fz, long, wide); poolBend.setXYZW(np, h1, h2, h3, 0); poolLight.setXYZW(np++, r, gr, b, a); }
    /* A lamp list from traffic-models.js as rows of numbers, with both of every pair */
    const rows = {}, unfold = (key, lamps) => (rows[key] ||= Object.entries(lamps).flatMap(([k, all]) => all.flatMap(([x, y, z, w, h]) => (x ? [1, -1] : [1]).map(e => ({ x: e * x, y, z, w: w / 2, h: (h || w) / 2, boxy: h ? 1 : 0, kind: KIND[k], size: SIZE[k] * Math.min(1.25, Math.max(0.72, Math.sqrt(w * (h || w)) / 0.42)), side: e, name: k, way: k === 'beacon' ? 0 : z < 0 ? -1 : 1 })))));

    return {
      start() { nl = ng = np = nb = 0; for (const b of beams) b.far = 1e9; },
      /* p: where it is (x, y, z, h, s); slope: uphill is positive; turning: 1 left, -1 right, 2 both, while that signal is lit; time: for beacons; rise: how much
         higher its way is so many metres ahead, where that is not the road of the course */
      car(key, lamps, long, wide, p, away, slope, turning, time, rise) {
        if (away > REACH.glare) return; const s = Math.sin(p.h), c = Math.cos(p.h), cs = Math.cos(slope), ss = Math.sin(slope), set = unfold(key, lamps), k = dark.value; let heads = 0, tails = 0;
        for (const q of set) {
          if (q.kind === TURN && q.way && !(turning && (turning === 2 || q.side === turning))) continue; if (q.name === 'beacon' && Math.sin(time * 7 + long * 3) < 0.1) continue;
          const y = p.y + q.y * cs + q.z * ss, z = q.z * cs - q.y * ss, x = p.x + c * q.x + s * z, zz = p.z - s * q.x + c * z, w = q.way || 1; if (q.kind === HEAD) heads++; if (q.kind === TAIL && q.name === 'tail') tails++;
          if (q.way && away < REACH.lens && nl < most) { lensAt.setXYZW(nl, x, y, zz, q.kind); lensAim.setXYZW(nl, w * s, w * c, w * ss, cs); lensSize.setXYZ(nl++, q.w, q.h, q.boxy); }
          const hush = q.kind === TAIL && turning && (turning === 2 || q.side === turning) && q.x ? 0.45 : 1;                // a red light beside a lit signal steps back
          if (q.size) lamp(x + w * s * 0.06, y, zz + w * c * 0.06, q.size * hush, q.way * s * cs, q.way * ss, q.way * c * cs, q.kind);
        }
        if (away > REACH.pool) return; const fade = Math.min(1, (REACH.pool - away) / 50), here = rise || p.s == null ? null : course.at(p.s), along = here ? Math.cos(p.h - here.h) : 0;
        const high = d => (here ? course.at(p.s + along * d).y - here.y : rise && away < 130 ? rise(d) : d * slope), nose = long / 2 + 0.3, up = p.y + 0.07;
        if (heads) {
          const l = 15, y0 = high(nose), a = (0.42 + 0.34 * k) * fade; pool(0, p.x + s * nose, up + y0, p.z + c * nose, s, c, l, wide * 1.9 + 1.4, high(nose + l / 3) - y0, high(nose + l * 2 / 3) - y0, high(nose + l) - y0, 1, 0.88, 0.58, a);
          if (k > 0.25 && away < REACH.beam) { let i = 0; for (const q of set) if (q.kind === HEAD && i++ < 4) { const z = q.z + 0.1, l = 9.5, d = slope * l - 0.5; pool(2, p.x + c * q.x + s * z, p.y + q.y + slope * q.z, p.z - s * q.x + c * z, s, c, l, 2.9, d / 3, d * 2 / 3, d, 1, 0.9, 0.64, 0.42 * k * fade * (heads > 2 ? 0.7 : 1)); } }
        }
        if (tails) { const l = 6.4, back = -long / 2 + 1.1, y0 = high(back); pool(1, p.x + s * back, up + y0, p.z + c * back, -s, -c, l, wide * 1.6 + 1, high(back - l / 3) - y0, high(back - l * 2 / 3) - y0, high(back - l) - y0, 1, 0.08, 0.06, (0.5 + 0.2 * k) * fade); }
        if (turning && away < 130) for (const e of [1, -1]) if (turning === 2 || turning === e) { const l = long + 3, o = e * (wide / 2 + 0.5), b = -l / 2, y0 = high(b); pool(1, p.x + c * o + s * b, up + y0 + 0.02, p.z - s * o + c * b, s, c, l, 5, high(b + l / 3) - y0, high(b + l * 2 / 3) - y0, high(b + l) - y0, 1, 0.55, 0.08, 0.62 * fade); }
        // among the nearest: these also light up what is around them. The list stays sorted
        const far = away - (heads ? 0 : -20); if (away < 70 && far < beams[beams.length - 1].far) { const b = beams.pop(); let i = beams.length; while (i && beams[i - 1].far > far) i--; beams.splice(i, 0, b); b.far = far; b.a.set(p.x, p.y + (key === 'farm/combine' ? 3 : 1), p.z, long / 2); b.b.set(s * cs, ss, c * cs, heads ? 1 : 0); }
      },
      /* A single light that stands by itself: [forward x, z], or 0, 0 for one that shines all round. kind: 'head', 'tail', 'turn' */
      lamp(x, y, z, big, fx, fz, kind) { lamp(x, y, z, big, fx, 0, fz, KIND[kind]); },
      done() {
        lens.visible = nl > 0; lens.geometry.instanceCount = nl; if (nl) for (const a of [lensAt, lensAim, lensSize]) send(a, nl);
        glare.visible = ng > 0; g.setDrawRange(0, ng); if (ng) for (const a of [P, A]) send(a, ng);
        pools.visible = np > 0; pools.geometry.instanceCount = np; if (np) for (const a of [poolAt, poolDir, poolBend, poolLight]) send(a, np);
        let n = 0; for (const b of beams) if (b.far < 1e9) { Kit.lit.at.value[n].copy(b.a); Kit.lit.aim.value[n].copy(b.b); Kit.lit.power.value[n++] = Math.min(1, (70 - Math.max(0, b.far)) / 20); } for (; n < Kit.lit.most; n++) Kit.lit.power.value[n] = 0;
        Kit.lit.strength.value = 0.7 + 1.1 * dark.value;
      },
    };
  }
  globalThis.TrafficLights = { create };
}
