/* Models and skins for the stars, cannon and reflector shield, and for the gear racers carry. items.js places and animates them. */
{
  const T = THREE, UP = [-Math.PI / 2, 0, 0], ALONG = [Math.PI / 2, 0, 0];
  const NAVY = '#26304a', IRON = '#39435c', STEEL = '#c9d3e2', GOLD = '#ffc21a', WHITE = '#ffffff';
  const outline = pts => { const s = new T.Shape(); pts.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](...p)); return s; };
  const slab = (shape, depth, bevel, round = 2) => new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: round, curveSegments: 6 }).translate(0, 0, -depth / 2);
  const spiky = (R, r) => outline(Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, k = i % 2 ? r : R; return [Math.sin(a) * k, Math.cos(a) * k]; }));

  /* Centred on its middle, facing +z, about 2 tall. The rainbow star: its colours come from swirl() */
  const star = () => new Kit.Parts().add(slab(spiky(0.86, 0.46), 0.2, 0.16, 3), WHITE);
  /* The golden star: a fat one with a white-hot middle, in front of a second one whose points show between its own. About 2.3 tall */
  function goldstar() {
    const P = new Kit.Parts().add(slab(spiky(0.92, 0.5), 0.26, 0.17, 3), GOLD).add(slab(spiky(0.6, 0.32), 0.6, 0.05, 1), '#fff7c8');
    return P.add(slab(spiky(1.02, 0.4), 0.08, 0.05, 1).rotateZ(Math.PI / 5), '#ffe88a');
  }
  /* The held shield: a knight's shield with a chevron for every hit it takes. Same frame as the star */
  function shield(face = '#18b6e8', edge = WHITE, layers = 1) {
    const P = new Kit.Parts(), heater = k => {
      const s = new T.Shape(); s.moveTo(0, 0.95 * k); s.quadraticCurveTo(0.45 * k, 0.72 * k, 0.8 * k, 0.74 * k); s.quadraticCurveTo(0.86 * k, -0.35 * k, 0, -1 * k); s.quadraticCurveTo(-0.86 * k, -0.35 * k, -0.8 * k, 0.74 * k); s.quadraticCurveTo(-0.45 * k, 0.72 * k, 0, 0.95 * k); return s;
    };
    P.add(slab(heater(1), 0.16, 0.06), edge).add(slab(heater(0.8), 0.3, 0.03, 1), face);
    const chevron = (y, w, thick) => P.add(slab(outline([[0, y + w * 0.9], [w, y], [w, y - thick], [0, y + w * 0.9 - thick], [-w, y - thick], [-w, y]]), 0.42, 0.02, 1), WHITE);
    if (layers === 1) chevron(-0.02, 0.44, 0.3); else for (let i = 0; i < layers; i++) chevron(0.3 - 0.34 * i, i === layers - 1 ? 0.36 : 0.42, 0.17);
    return P;
  }
  const golden = () => shield(GOLD, '#fff2a0', 3);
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

  /* Raised shield: a bubble of six panels racing round the kart. gear: opacity, flash after a hit, and
     which one: 0 for the blue one, 1 to 3 for the layers of the golden one from the inside out. Its panels are stacked like steps and turn
     together: further out they are smaller. Only the first layer has the bubble itself */
  const bubble = time => new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { time },
    vertexShader: `attribute vec3 gear; varying vec3 q, n, e; varying vec3 g;
      void main(){ q = position; g = gear; vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.);
        n = normalize(normalMatrix * mat3(instanceMatrix) * normal); e = -p.xyz; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec3 q, n, e; varying vec3 g; uniform float time;
      void main(){
        float round = atan(q.x, q.z) / 6.28318 * 6. + time * 2.6, x = abs(fract(round) - .5), odd = step(.5, fract(floor(round) * .5));
        vec2 b = vec2(x * 1.05, abs(q.y - .02 - .06 * max(0., g.z - 1.))) - vec2(.36, .5) + max(0., g.z - 1.) * vec2(.105, .15);
        float d = length(max(b, 0.)) + min(max(b.x, b.y), 0.) - .1, aa = min(fwidth(q.x) + fwidth(q.z) + fwidth(q.y), .08) * .8;
        float inside = 1. - smoothstep(-aa, aa, d), line = 1. - smoothstep(.018, .018 + aa, abs(d + .025));
        float front = step(0., dot(n, e)), rim = pow(1. - abs(dot(normalize(n), normalize(e))), 3.);
        vec3 col = mix(vec3(.02, .5, 1.), vec3(.1, .85, 1.), odd);
        float gold = step(.5, g.z), outer = step(1.5, g.z);
        col = mix(col, mix(vec3(1., .42, .0), vec3(1., .72, .05), odd), gold); inside *= 1. + .5 * gold;
        
        float a = inside * mix(.12, .24, front) + line * mix(.25, .65, front) + rim * .55 * (1. - outer);
        col = mix(col, vec3(1.), clamp(line + g.y * .7, 0., 1.));
        gl_FragColor = vec4(col, min(1., a * (1. + g.y)) * g.x);
        #include <colorspace_fragment>
      }`,
  });
  /* The rainbow star's skin: six flat colours wound round its middle like a lollipop, turning, with a white eye */
  function swirl(time) {
    const m = new T.MeshToonMaterial({ vertexColors: true, gradientMap: Kit.ramp });
    m.onBeforeCompile = s => {
      s.uniforms.time = time;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 at;').replace('#include <begin_vertex>', '#include <begin_vertex>\nat = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 at; uniform float time;
          vec3 paint(float n){ return n < 1. ? vec3(1., .04, .07) : n < 2. ? vec3(1., .3, .01) : n < 3. ? vec3(1., .75, .03) : n < 4. ? vec3(.04, .72, .13) : n < 5. ? vec3(.03, .42, 1.) : vec3(.43, .1, 1.); }`)
        .replace('#include <emissivemap_fragment>', `float far = length(at.xy), lane = mod(atan(at.y, at.x) / 6.28318 * 6. + far * 3.4 - time * 2.2, 6.);
          diffuseColor.rgb = mix(vec3(1.), paint(lane), smoothstep(.13, .16, far)); totalEmissiveRadiance += diffuseColor.rgb * .35;`);
    };
    return m;
  }
  /* Star power: the kart's own colours washed over by a rainbow that runs through driver and vehicle, or for a golden star by rings of gold and white light */
  function rainbow(time, gold = 0) {
    const m = new T.MeshToonMaterial({ vertexColors: true, gradientMap: Kit.ramp });
    m.onBeforeCompile = s => {
      s.uniforms.time = time; s.uniforms.gold = { value: gold };     // one program for both, so the second costs nothing to prepare
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 at;').replace('#include <begin_vertex>', '#include <begin_vertex>\nat = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 at; uniform float time, gold;')
        .replace('#include <emissivemap_fragment>', `vec3 hue = .5 + .5 * cos(6.28318 * (at.y * .24 + at.z * .14 - time * 1.5 + vec3(0., .33, .67)));
          hue *= hue;
          float ring = atan(at.x, at.z) / 6.28318 * 2. + at.y * .55 - time * 1.7, shine = smoothstep(.35, .95, .5 + .5 * sin(ring * 6.28318));
          hue = mix(hue, mix(vec3(1., .42, .0), vec3(1., .95, .72), shine), gold);
          diffuseColor.rgb = mix(diffuseColor.rgb, hue, .75 + .1 * gold); totalEmissiveRadiance += hue * (.5 + .1 * gold);`);
    };
    return m;
  }

  /* Burning ground. Flames are walls round the patch, cut into flat tongues with a dark edge, which reads on snow as well as at night; the
     puddle's bright rim is exactly as far as the fire reaches. blaze: how high it burns (0 to 1), and a number of its own */
  const lit = 'attribute vec2 blaze; varying vec2 u, g; void main(){ u = UV; g = blaze; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }';
  const flames = time => new T.ShaderMaterial({
    side: T.DoubleSide, uniforms: { time }, vertexShader: lit.replace('UV', 'uv'),
    fragmentShader: `varying vec2 u, g; uniform float time;
      float h(float x){ return fract(sin(x * 91.7 + g.y * 13.) * 4375.5); }
      float tongue(float lanes, float shift){                      // > 0 inside
        float x = u.x * lanes + sin(u.y * 5. - time * 9. + g.y + floor(u.x * lanes) * 2.) * .16 * u.y + shift, k = mod(floor(x), lanes), beat = sin(time * (9. + 5. * h(k)) + k * 2.4);
        float tall = (.62 + .3 * h(k + 3.) + .12 * beat) * g.x; return .62 * pow(max(0., 1. - u.y / max(tall, .01)), .75) - abs(fract(x) - .5);
      }
      void main(){
        float d = max(tongue(9., 0.), tongue(9., .5) - .1); if (d < 0.) discard;
        vec3 c = d < .06 ? vec3(.13, .004, .01) : d < .2 ? vec3(.95, .05, .005) : d < .36 ? vec3(1., .28, .0) : vec3(1., .78, .12);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const puddle = time => new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8, uniforms: { time }, vertexShader: lit.replace('UV', 'position.xz'),
    fragmentShader: `varying vec2 u, g; uniform float time;
      void main(){
        float r = length(u) * 1.07, aa = fwidth(r) + .004; vec2 p = u * 4.5 + g.y;
        float n = sin(p.x * 1.7 + time * 2.6) + sin(p.y * 2.1 - time * 3.1) + sin((p.x + p.y) * 1.3 + time * 2.) + sin(length(u) * 9. - time * 6.);
        vec3 c = n > 1.1 ? vec3(1., .72, .08) : n > -.3 ? vec3(1., .25, .0) : vec3(.62, .02, .0);
        c = mix(c, vec3(1., .9, .4), smoothstep(.91 - aa, .91, r)); c = mix(c, vec3(.05, .002, .01), smoothstep(1. - aa, 1., r));
        gl_FragColor = vec4(c, (1. - smoothstep(1.07 - aa, 1.07, r)) * min(1., g.x * 3.));
        #include <colorspace_fragment>
      }`,
  });

  globalThis.Powerups = { flames, puddle, star, goldstar, swirl, shield, golden, ball, barrel, mount, silo, bubble, rainbow, PIVOT };
}
