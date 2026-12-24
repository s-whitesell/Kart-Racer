/* Models and skins for the star, cannon and reflector shield, and for the gear racers carry. items.js places and animates them. */
{
  const T = THREE, UP = [-Math.PI / 2, 0, 0], ALONG = [Math.PI / 2, 0, 0];
  const NAVY = '#26304a', IRON = '#39435c', STEEL = '#c9d3e2', GOLD = '#ffc21a', WHITE = '#ffffff';
  const outline = pts => { const s = new T.Shape(); pts.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](...p)); return s; };
  const slab = (shape, depth, bevel, round = 2) => new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: round, curveSegments: 6 }).translate(0, 0, -depth / 2);
  const spiky = (R, r) => outline(Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, k = i % 2 ? r : R; return [Math.sin(a) * k, Math.cos(a) * k]; }));

  /* Centred on its middle, facing +z, about 2 tall */
  function star() {
    const P = new Kit.Parts();
    P.add(slab(spiky(0.86, 0.46), 0.2, 0.16, 3), GOLD);
    return P.add(slab(spiky(0.56, 0.29), 0.5, 0.05, 1), '#fff2a0');
  }
  /* The held shield: a knight's shield with a chevron. Same frame as the star */
  function shield(face = '#18b6e8', edge = WHITE) {
    const P = new Kit.Parts(), heater = k => {
      const s = new T.Shape(); s.moveTo(0, 0.95 * k); s.quadraticCurveTo(0.45 * k, 0.72 * k, 0.8 * k, 0.74 * k); s.quadraticCurveTo(0.86 * k, -0.35 * k, 0, -1 * k); s.quadraticCurveTo(-0.86 * k, -0.35 * k, -0.8 * k, 0.74 * k); s.quadraticCurveTo(-0.45 * k, 0.72 * k, 0, 0.95 * k); return s;
    };
    P.add(slab(heater(1), 0.16, 0.06), edge).add(slab(heater(0.8), 0.3, 0.03, 1), face);
    return P.add(slab(outline([[0, 0.38], [0.44, -0.02], [0.44, -0.32], [0, 0.08], [-0.44, -0.32], [-0.44, -0.02]]), 0.42, 0.02, 1), WHITE);
  }
  const golden = () => shield(GOLD, '#fff2a0');
  const ball = () => new Kit.Parts().ball('#2a3042', [0, 0, 0], 1).ball('#8f9bb8', [0.34, 0.62, 0.52], [0.24, 0.17, 0.2]);

  /* Barrel along +z, turning about its origin */
  function barrel() {
    const P = new Kit.Parts();
    P.lathe(IRON, [0, 0, 0], [[0.01, -0.62], [0.2, -0.58], [0.33, -0.38], [0.34, -0.1], [0.27, 0.55], [0.27, 0.78], [0.35, 0.82], [0.35, 1.0], [0.24, 1.02], [0.22, 0.6], [0.01, 0.55]], ALONG);
    P.lathe(GOLD, [0, 0, 0], [[0.33, -0.2], [0.38, -0.17], [0.38, -0.04], [0.33, -0.01]], ALONG).lathe(GOLD, [0, 0, 0], [[0.28, 0.42], [0.32, 0.45], [0.32, 0.55], [0.27, 0.58]], ALONG);
    return P.ball(GOLD, [0, 0, -0.7], 0.12).cyl(STEEL, [0, 0, 0], 0.09, 0.09, 0.86, [0, 0, Math.PI / 2], 10);
  }
  /* What the barrel sits on: 0 is where it is bolted to the kart, the axle is at PIVOT */
  const PIVOT = 1.0;
  function mount() {
    const P = new Kit.Parts().cyl(NAVY, [0, 0.26, 0], 0.13, 0.2, 0.62, [0, 0, 0], 12).box(NAVY, [0, 0.58, 0], [0.86, 0.12, 0.34], 0.05).box(NAVY, [0.5, 0.1, 0], [0.9, 0.14, 0.2], 0.05);
    for (const s of [1, -1]) P.box(NAVY, [0.38 * s, 0.82, 0], [0.1, 0.5, 0.26], 0.04);
    return P;
  }
  /* A launch tube standing on the kart with a rocket's nose showing. `rocket` is the full model: its fins stay inside */
  function silo(rocket) {
    const P = new Kit.Parts(), place = new T.Matrix4().compose(new T.Vector3(0, 1.12, 0), new T.Quaternion().setFromEuler(new T.Euler(...UP)), new T.Vector3(0.62, 0.62, 0.62));
    for (const [geo, color, m] of rocket.list) P.list.push([geo, color, new T.Matrix4().multiplyMatrices(place, m)]);
    P.lathe(STEEL, [0, 0, 0], [[0.01, 0], [0.36, 0.01], [0.41, 0.08], [0.41, 1.02], [0.34, 1.02], [0.33, 0.5]]);
    P.lathe(GOLD, [0, 0, 0], [[0.4, 0.82], [0.45, 0.84], [0.45, 1.04], [0.34, 1.05]]);
    P.box(NAVY, [0.5, 0.29, 0], [0.8, 0.14, 0.2], 0.05);            // arm to the kart
    return P.lathe(NAVY, [0, 0, 0], [[0.4, 0.2], [0.44, 0.22], [0.44, 0.38], [0.4, 0.4]]);
  }

  /* Raised shield: a bubble of six panels racing round the kart. gear: opacity, flash after a reflection, and
     gold: 0 for the blue one, 1 for golden, 0.5 for golden with one bump taken, when every other panel has faded */
  const bubble = time => new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { time },
    vertexShader: `attribute vec3 gear; varying vec3 q, n, e; varying vec3 g;
      void main(){ q = position; g = gear; vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.);
        n = normalize(normalMatrix * mat3(instanceMatrix) * normal); e = -p.xyz; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec3 q, n, e; varying vec3 g; uniform float time;
      void main(){
        float round = atan(q.x, q.z) / 6.28318 * 6. + time * 2.6, x = abs(fract(round) - .5), odd = step(.5, fract(floor(round) * .5));
        vec2 b = vec2(x * 1.05, abs(q.y - .02)) - vec2(.36, .5);
        float d = length(max(b, 0.)) + min(max(b.x, b.y), 0.) - .1, aa = min(fwidth(q.x) + fwidth(q.z) + fwidth(q.y), .08) * .8;
        float inside = 1. - smoothstep(-aa, aa, d), line = 1. - smoothstep(.018, .018 + aa, abs(d + .025));
        float front = step(0., dot(n, e)), rim = pow(1. - abs(dot(normalize(n), normalize(e))), 3.);
        vec3 col = mix(vec3(.02, .5, 1.), vec3(.1, .85, 1.), odd);
        float gold = step(.1, g.z), worn = gold * step(g.z, .9) * odd;
        col = mix(col, mix(vec3(1., .42, .0), vec3(1., .72, .05), odd), gold); inside *= 1. + .5 * gold;
        inside *= 1. - .9 * worn; line *= 1. - .8 * worn;
        float a = inside * mix(.12, .24, front) + line * mix(.25, .65, front) + rim * .55;
        col = mix(col, vec3(1.), clamp(line + g.y * .7, 0., 1.));
        gl_FragColor = vec4(col, min(1., a * (1. + g.y)) * g.x);
        #include <colorspace_fragment>
      }`,
  });
  /* Star power: the kart's own colours washed over by a rainbow that runs through driver and vehicle */
  function rainbow(time) {
    const m = new T.MeshToonMaterial({ vertexColors: true, gradientMap: Kit.ramp });
    m.onBeforeCompile = s => {
      s.uniforms.time = time;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 at;').replace('#include <begin_vertex>', '#include <begin_vertex>\nat = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 at; uniform float time;')
        .replace('#include <emissivemap_fragment>', `vec3 hue = .5 + .5 * cos(6.28318 * (at.y * .24 + at.z * .14 - time * 1.5 + vec3(0., .33, .67)));
          hue *= hue; diffuseColor.rgb = mix(diffuseColor.rgb, hue, .75); totalEmissiveRadiance += hue * .5;`);
    };
    return m;
  }

  globalThis.Powerups = { star, shield, golden, ball, barrel, mount, silo, bubble, rainbow, PIVOT };
}
