/* Modelling kit: build a chunky cartoon model out of coloured primitives, then merge it into ONE mesh
   (vertex colours, toon shading) plus one dark outline mesh, so nine racers stay cheap to draw.
   Units are metres-ish. +z is forward, +y up, +x is the model's LEFT. Rotations are radians [x, y, z]. */
{
  const T = THREE;
  const ramp = new T.DataTexture(new Uint8Array([120, 190, 240, 255]), 4, 1, T.RedFormat);
  ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true;
  const toon = new T.MeshToonMaterial({ vertexColors: true, gradientMap: ramp });
  const ink = new T.ShaderMaterial({
    side: T.BackSide,
    uniforms: { width: { value: 0.028 } },
    vertexShader: `attribute vec3 smoothNormal; uniform float width;
      void main(){ vec4 p = vec4(position, 1.); vec3 n = smoothNormal;
        #ifdef USE_INSTANCING
        p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
        #endif
        p = modelViewMatrix * p; n = normalize(normalMatrix * n);
        p.xyz += n * width * clamp(-p.z / 9., .7, 2.2); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `void main(){ gl_FragColor = vec4(.07, .06, .16, 1.); }`,
  });

  class Parts {
    constructor() { this.list = []; }
    /* geometry, '#hex', position [x,y,z], rotation [x,y,z], scale number or [x,y,z] (positive only) */
    add(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
      const m = new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)),
        Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s));
      this.list.push([geo, new T.Color(color), m]);
      return this;
    }
    ball(c, p, radius, r) {                                                    // radius: number or [rx,ry,rz]
      const big = Array.isArray(radius) ? Math.max(...radius) : radius;         // small parts get fewer facets
      return this.add(big < 0.13 ? new T.SphereGeometry(1, 10, 7) : big < 0.27 ? new T.SphereGeometry(1, 14, 10) : new T.SphereGeometry(1, 20, 14), c, p, r, radius);
    }
    box(c, p, [w, h, d], round = 0.08, r) { return this.add(roundBox(w, h, d, round), c, p, r); }
    cyl(c, p, rTop, rBottom, h, r, sides = 20) { return this.add(new T.CylinderGeometry(rTop, rBottom, h, sides), c, p, r); } // axis = y
    cone(c, p, radius, h, r, sides = 20) { return this.add(new T.ConeGeometry(radius, h, sides), c, p, r); }                  // tip = +y
    ring(c, p, radius, tube, r, arc = Math.PI * 2) { return this.add(new T.TorusGeometry(radius, tube, 10, 28, arc), c, p, r); } // lies in the xy plane
    lathe(c, p, profile, r, s) { return this.add(new T.LatheGeometry(profile.map(q => new T.Vector2(...q)), 24), c, p, r, s); } // [[radius,y],...] bottom to top
    /* Smooth tube through points, rounded ends; radius may taper to r2 */
    tube(c, points, r1, r2 = r1, segs = 14) {
      const g = new T.TubeGeometry(new T.CatmullRomCurve3(points.map(q => new T.Vector3(...q))), segs, 1, 10);
      const pos = g.attributes.position, curve = g.parameters.path, v = new T.Vector3();
      for (let i = 0; i <= segs; i++) {
        const c0 = curve.getPointAt(i / segs), rad = r1 + (r2 - r1) * (i / segs);
        for (let j = 0; j <= 10; j++) { const k = i * 11 + j; v.fromBufferAttribute(pos, k).sub(c0).multiplyScalar(rad).add(c0); pos.setXYZ(k, v.x, v.y, v.z); }
      }
      this.add(g, c);
      this.ball(c, points[0], r1);
      return this.ball(c, points[points.length - 1], r2);
    }
    /* One Group: merged toon mesh + outline */
    build({ outline = true, shadow = true } = {}) {
      const P = [], N = [], C = [], S = [], v = new T.Vector3(), nm = new T.Matrix3();
      for (const [geo, col, m] of this.list) {
        const g = geo.index ? geo.toNonIndexed() : geo, a = g.attributes.position, b = g.attributes.normal;
        const sums = new Map(), keys = [], start = N.length;
        nm.getNormalMatrix(m);
        for (let i = 0; i < a.count; i++) {
          v.fromBufferAttribute(a, i); const key = `${Math.round(v.x * 500)},${Math.round(v.y * 500)},${Math.round(v.z * 500)}`;
          v.applyMatrix4(m); P.push(v.x, v.y, v.z);
          v.fromBufferAttribute(b, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z);
          C.push(col.r, col.g, col.b); keys.push(key);
          const q = sums.get(key); if (q) q.add(v); else sums.set(key, v.clone());
        }
        keys.forEach((k, i) => { const q = sums.get(k); if (q.lengthSq() < 1e-6) q.set(N[start + i * 3], N[start + i * 3 + 1], N[start + i * 3 + 2]); q.normalize(); S.push(q.x, q.y, q.z); });
      }
      const g = new T.BufferGeometry();
      for (const [name, data] of [['position', P], ['normal', N], ['color', C], ['smoothNormal', S]]) g.setAttribute(name, new T.Float32BufferAttribute(data, 3));
      const group = new T.Group(), mesh = new T.Mesh(g, toon);
      mesh.castShadow = shadow; group.add(mesh);
      if (outline) { const o = new T.Mesh(g, ink); o.userData.outline = true; group.add(o); }
      return group;
    }
  }

  function roundBox(w, h, d, round) {
    round = Math.min(round, w / 2, h / 2, d / 2);
    const g = new T.BoxGeometry(w, h, d, 6, 6, 6), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3();
    // pull the first and last segment lines to the rounded edge so corners get the detail
    const snap = (x, half) => { const t = x / half, a = Math.abs(t); return a > 0.99 ? x : a > 0.6 ? Math.sign(t) * (half - round * 0.3) : a > 0.3 ? Math.sign(t) * (half - round) : 0; };
    for (let i = 0; i < p.count; i++) {
      v.set(snap(p.getX(i), w / 2), snap(p.getY(i), h / 2), snap(p.getZ(i), d / 2));
      c.set(Math.max(-w / 2 + round, Math.min(w / 2 - round, v.x)), Math.max(-h / 2 + round, Math.min(h / 2 - round, v.y)), Math.max(-d / 2 + round, Math.min(d / 2 - round, v.z)));
      v.sub(c); if (v.lengthSq() < 1e-9) v.fromBufferAttribute(n, i); v.normalize();
      n.setXYZ(i, v.x, v.y, v.z); c.addScaledVector(v, round); p.setXYZ(i, c.x, c.y, c.z);
    }
    return g;
  }

  globalThis.Kit = { Parts, ramp, toon, ink };
}
