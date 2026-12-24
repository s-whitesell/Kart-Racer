/* Modelling kit: build a chunky cartoon model out of coloured primitives, then merge it into ONE mesh
   (vertex colours, toon shading) plus one dark outline mesh, so nine racers stay cheap to draw.
   Each geometry holds the model twice, finely and with fewer facets, and Model picks one as it is drawn: the fine one up close.
   Units are metres-ish. +z is forward, +y up, +x is the model's LEFT. Rotations are radians [x, y, z]. */
{
  const T = THREE;
  const ramp = new T.DataTexture(new Uint8Array([120, 190, 240, 255]), 4, 1, T.RedFormat);
  ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true;
  const toon = new T.MeshToonMaterial({ vertexColors: true, gradientMap: ramp });
  /* Light from the lamps of the nearest vehicles on the road, worked out in the material itself: warm in the beam ahead of one, red close behind it. traffic-lights.js
     says where they are: at [x, y, z, half its length], aim [forward x, y, z, 1 if it has headlights], power 0 for none. Without any this costs next to nothing */
  const LIT = 4, lit = { most: LIT, at: { value: Array.from({ length: LIT }, () => new T.Vector4()) }, aim: { value: Array.from({ length: LIT }, () => new T.Vector4(0, 0, 1, 0)) }, power: { value: new Array(LIT).fill(0) }, strength: { value: 1 } };
  toon.onBeforeCompile = s => {
    Object.assign(s.uniforms, { litAt: lit.at, litAim: lit.aim, litPower: lit.power, litStrength: lit.strength });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 litPlace;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
      w = instanceMatrix * w;
      #endif
      litPlace = (modelMatrix * w).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 litPlace; uniform vec4 litAt[${LIT}], litAim[${LIT}]; uniform float litPower[${LIT}], litStrength;`).replace('#include <opaque_fragment>', `
      if (litPower[0] > 0.) { vec3 face = inverseTransformDirection(normal, viewMatrix), sum = vec3(0.);
        for (int i = 0; i < ${LIT}; i++) { if (litPower[i] <= 0.) break; vec3 d = litPlace - litAt[i].xyz, f = litAim[i].xyz; float a = dot(d, f), end = litAt[i].w, u = abs(a) - end; if (u < 0. || u > 20.) continue;
          vec3 to = d - f * sign(a) * end; float far = length(to), cosine = dot(to, f) / max(far, .01), faced = clamp(.25 - .9 * dot(face, to) / max(far, .01), 0., 1.);
          sum += (a > 0. ? vec3(1., .84, .52) * litAim[i].w * smoothstep(.62, .93, cosine) * smoothstep(20., 3., far) * 1.5 : vec3(1., .05, .04) * smoothstep(7., .5, far) * 1.3) * faced * litPower[i]; }
        outgoingLight += (diffuseColor.rgb * .85 + .06) * sum * litStrength; }
      #include <opaque_fragment>`);
  };
  const ink = new T.ShaderMaterial({
    side: T.BackSide,
    uniforms: { width: { value: 0.028 } },
    vertexShader: `attribute vec3 smoothNormal; uniform float width;
      void main(){ vec4 p = vec4(position, 1.); vec3 n = smoothNormal;
        #ifdef USE_INSTANCING
        p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
        #endif
        p = modelViewMatrix * p; n = normalMatrix * n; n /= max(length(n), 1e-4);
        p.xyz += n * width * clamp(-p.z / 9., .7, 2.2); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `void main(){ gl_FragColor = vec4(.07, .06, .16, 1.); }`,
  });

  class Parts {
    constructor() { this.list = []; this.inked = true; }
    /* Whatever make adds gets no outline of its own: blushes, irises, prints on cloth */
    bare(make) { const was = this.inked; this.inked = false; make(this); this.inked = was; return this; }
    /* geometry, '#hex', position [x,y,z], rotation [x,y,z], scale number or [x,y,z] (positive only) */
    add(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
      const m = new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)),
        Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s));
      this.list.push([geo, new T.Color(color), m, this.inked]);
      return this;
    }
    ball(c, p, radius, r) {                                                    // radius: number or [rx,ry,rz]
      const big = Array.isArray(radius) ? Math.max(...radius) : radius;         // small parts get fewer facets
      return this.add(big < 0.065 ? unitBall(8, 5) : big < 0.16 ? unitBall(10, 6) : big < 0.3 ? unitBall(12, 8) : unitBall(18, 12), c, p, r, radius);
    }
    box(c, p, [w, h, d], round = 0.08, r) { return this.add(round < 0.015 ? new T.BoxGeometry(w, h, d) : roundBox(w, h, d, round), c, p, r); }   // a rounding that small never shows
    cyl(c, p, rTop, rBottom, h, r, sides = 20) { return this.add(new T.CylinderGeometry(rTop, rBottom, h, sides), c, p, r); } // axis = y
    cone(c, p, radius, h, r, sides = 20) { return this.add(new T.ConeGeometry(radius, h, sides), c, p, r); }                  // tip = +y
    ring(c, p, radius, tube, r, arc = Math.PI * 2) { return this.add(new T.TorusGeometry(radius, tube, radius < 0.2 ? 6 : 8, radius < 0.2 ? 18 : 24, arc), c, p, r); } // lies in the xy plane
    lathe(c, p, profile, r, s) { return this.add(new T.LatheGeometry(profile.map(q => new T.Vector2(...q)), 24), c, p, r, s); } // [[radius,y],...] bottom to top
    /* Smooth tube through points, rounded ends; radius may taper to r2 */
    tube(c, points, r1, r2 = r1, segs = points.length > 2 ? 10 : 2) {
      const thin = Math.max(r1, r2) < 0.05, g = taperedTube(points, r1, r2, segs, thin ? 5 : 8);      // straight and thin ones need fewer facets
      g.userData.plain = () => taperedTube(points, r1, r2, Math.ceil(segs / 2), thin ? 4 : 6);
      this.add(g, c);
      this.ball(c, points[0], r1);
      return this.ball(c, points[points.length - 1], r2);
    }
    /* One Group: merged toon mesh + outline */
    build({ outline = true, shadow = true } = {}) {
      const o = { P: [], N: [], C: [], S: [], idx: [] };
      for (const [geo, col, m, inked] of this.list) merge(o, geo, col, m, inked);
      const fine = o.idx.length;
      for (const [geo, col, m, inked] of this.list) merge(o, plain(geo), col, m, inked);
      const g = new T.BufferGeometry();
      for (const [name, data] of [['position', o.P], ['normal', o.N], ['color', o.C], ['smoothNormal', o.S]]) g.setAttribute(name, new T.Float32BufferAttribute(data, 3));
      g.setIndex(o.idx); g.setDrawRange(0, fine); g.userData.fine = fine; g.userData.all = o.idx.length;
      const group = new T.Group(), mesh = new Model(g, toon);
      mesh.castShadow = shadow; group.add(mesh);
      if (outline) { const o = new Model(g, ink); o.userData.outline = true; group.add(o); }
      return group;
    }
  }

  /* A mesh that is drawn with fewer facets once it is small on the screen, and always in the shadow map. `fine` is where the simple version starts */
  const SMALL = 1 / 18;                                    // 30 m away with the usual lens
  class Model extends T.Mesh {
    simple(on) { const { fine, all } = this.geometry.userData; if (on) this.geometry.setDrawRange(fine, all - fine); else this.geometry.setDrawRange(0, fine); }
    onBeforeRender(renderer, scene, camera) {
      const a = this.matrixWorld.elements, b = camera.matrixWorld.elements;
      this.simple(camera.projectionMatrix.elements[5] < SMALL * Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14]));
    }
    onAfterRender() { this.simple(false); }
    onBeforeShadow() { this.simple(true); }
    onAfterShadow() { this.simple(false); }
  }

  /* One more mesh for a group made of several models that move: all their simple versions together, as they stand now. It throws the shadow for the
     whole group, and takes the place of the others when far(true) says that the group is a long way off */
  class Whole extends T.Mesh {
    onBeforeRender() { this.geometry.setDrawRange(0, this.userData.far ? Infinity : 0); }
    onAfterRender() { this.geometry.setDrawRange(0, Infinity); }
  }
  function whole(group) {
    const o = { position: [], normal: [], color: [], smoothNormal: [] }, idx = [], v = new T.Vector3(), m = new T.Matrix4(), nm = new T.Matrix3(), parts = [];
    group.updateWorldMatrix(true, true); const back = group.matrixWorld.clone().invert();
    group.traverse(p => { if (p instanceof Model) parts.push(p); });
    for (const p of parts) if (!p.userData.outline) {
      const { attributes: A, index, userData: { fine, all } } = p.geometry, moved = new Map(); nm.getNormalMatrix(m.multiplyMatrices(back, p.matrixWorld)); p.castShadow = false;
      for (let t = fine; t < all; t++) {
        const i = index.getX(t); if (moved.has(i)) { idx.push(moved.get(i)); continue; }
        const n = o.position.length / 3; moved.set(i, n); idx.push(n);
        v.fromBufferAttribute(A.position, i).applyMatrix4(m); o.position.push(v.x, v.y, v.z); o.color.push(A.color.getX(i), A.color.getY(i), A.color.getZ(i));
        for (const k of ['normal', 'smoothNormal']) { v.fromBufferAttribute(A[k], i).applyMatrix3(nm).normalize(); o[k].push(v.x, v.y, v.z); }
      }
    }
    const g = new T.BufferGeometry(); for (const k in o) g.setAttribute(k, new T.Float32BufferAttribute(o[k], 3)); g.setIndex(idx);
    const mesh = new Whole(g, toon), line = new T.Mesh(g, ink); mesh.castShadow = true; line.visible = false; group.add(mesh, line);
    /* ringed: with its outline */
    return (far, ringed) => { mesh.userData.far = far; line.visible = far && ringed; for (const p of parts) p.visible = !far; };
  }

  const balls = {}, unitBall = (w, h) => (balls[w] ||= new T.SphereGeometry(1, w, h));

  /* Adds a geometry to the merged lists. smoothNormal is the average over all faces that meet in a point, for an outline without gaps; zero draws none */
  function merge(o, geo, col, m, inked) {
    const a = geo.attributes.position, b = geo.attributes.normal, n = geo.index ? geo.index.count : a.count, at = i => (geo.index ? geo.index.getX(i) : i);
    const base = o.P.length / 3, v = new T.Vector3(), nm = new T.Matrix3().getNormalMatrix(m), sums = new Map(), sum = [], { P, N, C, S, idx } = o;
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i); const key = `${Math.round(v.x * 500)},${Math.round(v.y * 500)},${Math.round(v.z * 500)}`;
      let q = sums.get(key); if (!q) sums.set(key, q = new T.Vector3()); sum.push(q);
      v.applyMatrix4(m); P.push(v.x, v.y, v.z);
      v.fromBufferAttribute(b, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z);
      C.push(col.r, col.g, col.b);
    }
    const same = (i, j) => a.getX(i) === a.getX(j) && a.getY(i) === a.getY(j) && a.getZ(i) === a.getZ(j);
    for (let t = 0; t < n; t += 3) {
      const i = at(t), j = at(t + 1), k = at(t + 2);
      for (const q of [i, j, k]) { const w = (base + q) * 3; sum[q].x += N[w]; sum[q].y += N[w + 1]; sum[q].z += N[w + 2]; }
      if (!same(i, j) && !same(j, k) && !same(k, i)) idx.push(base + i, base + j, base + k);      // rounded boxes have faces without any area
    }
    for (let i = 0; i < a.count; i++) {
      if (!inked) { S.push(0, 0, 0); continue; }
      v.copy(sum[i]); if (v.lengthSq() < 1e-6) { const w = (base + i) * 3; v.set(N[w], N[w + 1], N[w + 2]); }
      v.normalize(); S.push(v.x, v.y, v.z);
    }
  }

  /* The same shape with about half the facets each way, for the shadow and the distance. Shapes it does not know stay as they are */
  function plain(geo) {
    if (geo.userData.simple) return geo.userData.simple;
    if (geo.userData.plain) return geo.userData.plain();
    const q = geo.parameters, fewer = (n, least) => Math.min(n, Math.max(least, Math.ceil(n / 2))); let out = geo;
    const same = make => { const g = make(q), a = g.attributes.position, b = geo.attributes.position; return a.count === b.count && [0, a.count >> 1, a.count - 1].every(i => a.getX(i) === b.getX(i) && a.getY(i) === b.getY(i) && a.getZ(i) === b.getZ(i)); };      // not turned or moved since it was made
    const make = {
      SphereGeometry: k => new T.SphereGeometry(k.radius, k.widthSegments, k.heightSegments, k.phiStart, k.phiLength, k.thetaStart, k.thetaLength),
      CylinderGeometry: k => new T.CylinderGeometry(k.radiusTop, k.radiusBottom, k.height, k.radialSegments, k.heightSegments, k.openEnded, k.thetaStart, k.thetaLength),
      ConeGeometry: k => new T.ConeGeometry(k.radius, k.height, k.radialSegments, k.heightSegments, k.openEnded, k.thetaStart, k.thetaLength),
      TorusGeometry: k => new T.TorusGeometry(k.radius, k.tube, k.radialSegments, k.tubularSegments, k.arc),
      LatheGeometry: k => new T.LatheGeometry(k.points, k.segments, k.phiStart, k.phiLength),
      CapsuleGeometry: k => new T.CapsuleGeometry(k.radius, k.length, k.capSegments, k.radialSegments),
    }[geo.type];
    if (make && same(make)) out = make({ ...q, widthSegments: fewer(q.widthSegments, 6), heightSegments: geo.type === 'SphereGeometry' ? fewer(q.heightSegments, 4) : q.heightSegments, radialSegments: fewer(q.radialSegments, geo.type === 'TorusGeometry' ? 5 : 6), tubularSegments: fewer(q.tubularSegments, 8), segments: fewer(q.segments, 8), capSegments: fewer(q.capSegments, 2) });
    return (geo.userData.simple = out);
  }

  function taperedTube(points, r1, r2, segs, sides) {
    const g = new T.TubeGeometry(new T.CatmullRomCurve3(points.map(q => new T.Vector3(...q))), segs, 1, sides);
    const pos = g.attributes.position, curve = g.parameters.path, v = new T.Vector3();
    for (let i = 0; i <= segs; i++) {
      const c0 = curve.getPointAt(i / segs), rad = r1 + (r2 - r1) * (i / segs);
      for (let j = 0; j <= sides; j++) { const k = i * (sides + 1) + j; v.fromBufferAttribute(pos, k).sub(c0).multiplyScalar(rad).add(c0); pos.setXYZ(k, v.x, v.y, v.z); }
    }
    return g;
  }

  function roundBox(w, h, d, round, cuts = 5) {
    round = Math.min(round, w / 2, h / 2, d / 2);
    const g = new T.BoxGeometry(w, h, d, cuts, cuts, cuts), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3();
    // pull the first and last segment lines to the rounded edge so corners get the detail
    const snap = (x, half) => { const t = x / half, a = Math.abs(t); return a > 0.99 ? x : a > 0.5 ? Math.sign(t) * (half - round * 0.3) : Math.sign(t) * (half - round); };
    for (let i = 0; i < p.count; i++) {
      v.set(snap(p.getX(i), w / 2), snap(p.getY(i), h / 2), snap(p.getZ(i), d / 2));
      c.set(Math.max(-w / 2 + round, Math.min(w / 2 - round, v.x)), Math.max(-h / 2 + round, Math.min(h / 2 - round, v.y)), Math.max(-d / 2 + round, Math.min(d / 2 - round, v.z)));
      v.sub(c); if (v.lengthSq() < 1e-9) v.fromBufferAttribute(n, i); v.normalize();
      n.setXYZ(i, v.x, v.y, v.z); c.addScaledVector(v, round); p.setXYZ(i, c.x, c.y, c.z);
    }
    if (cuts > 3) g.userData.plain = () => (round < 0.03 ? new T.BoxGeometry(w, h, d) : roundBox(w, h, d, round, 3));
    return g;
  }

  globalThis.Kit = { Parts, ramp, toon, ink, lit, whole };
}
