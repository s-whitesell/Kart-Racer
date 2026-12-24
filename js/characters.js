/* The cast. face = [height, size] of the close-up used on the minimap; ring = its colour there and on the pick screen, when paint would not do. Each build(pose) returns one Group whose origin is the hips, facing +z.
   pose = { hands:[left,right], feet:[left,right] } in hip space, so the same racer can stand or drive anything. */
{
  const { Parts } = Kit;
  const mid = (a, b, dx = 0, dy = 0, dz = 0) => [(a[0] + b[0]) / 2 + dx, (a[1] + b[1]) / 2 + dy, (a[2] + b[2]) / 2 + dz];

  /* Arms and legs that reach whatever the pose asks for */
  function arms(P, pose, { shoulder = [0.42, 0.72, 0.02], r = 0.13, sleeve, hand, palm = 0.19 }) {
    pose.hands.forEach((h, i) => {
      const side = i ? -1 : 1, a = [shoulder[0] * side, shoulder[1], shoulder[2]];
      P.tube(sleeve, [a, mid(a, h, 0.14 * side, -0.1, -0.04), h], r, r * 0.9);
      P.ball(hand, h, palm);
    });
  }
  function legs(P, pose, { r = 0.17, color, shoe, foot = [0.2, 0.16, 0.3], hip = 0.2 }) {
    pose.feet.forEach((f, i) => {
      const side = i ? -1 : 1, a = [hip * side, 0.05, 0.02], drop = Math.abs(f[1]) > 0.55;
      P.tube(color, [a, mid(a, f, 0.05 * side, drop ? 0 : 0.16, drop ? 0.04 : 0), f], r, r * 0.85);
      P.ball(shoe, [f[0], f[1], f[2] + 0.09], foot);
    });
  }
  function eyes(P, y, z, dx, size = 0.15, white = '#ffffff', tilt = 0) {
    for (const s of [1, -1]) {
      P.ball(white, [dx * s, y, z], [size * 0.85, size * 1.15, size * 0.5], [0, 0.25 * s, tilt * s]);
      P.ball('#1b1735', [dx * s * 0.93, y - 0.01, z + size * 0.34], [size * 0.48, size * 0.7, size * 0.32]);
      P.ball('#ffffff', [dx * s * 0.93 + 0.03, y + size * 0.32, z + size * 0.62], size * 0.15);
    }
  }

  const list = [
    {
      id: 'puddles', face: [2.2, 1.35], name: 'Puddles', tag: 'Duck in a propeller beanie', colors: ['#ffd21f', '#ff7a1a', '#e8323c'], paint: '#ffcf1a', trim: '#e8323c',
      build(pose) {
        const P = new Parts(), Y = '#ffd21f', O = '#ff7a1a', R = '#e8323c';
        legs(P, pose, { r: 0.1, color: O, shoe: O, foot: [0.24, 0.09, 0.32] });
        P.ball(Y, [0, 0.36, 0], [0.52, 0.52, 0.5]);
        P.cone(Y, [0, 0.4, -0.58], 0.26, 0.6, [-0.9, 0, 0]);
        P.ball('#fff1a8', [0, 0.32, 0.2], [0.38, 0.4, 0.36]);
        arms(P, pose, { sleeve: Y, hand: Y, r: 0.14, palm: [0.2, 0.15, 0.2] });
        P.ball(Y, [0, 1.25, 0], [0.56, 0.54, 0.54]);
        P.ball(O, [0, 1.14, 0.62], [0.42, 0.1, 0.36]);
        P.ball('#e85d0c', [0, 1.04, 0.56], [0.32, 0.08, 0.28]);
        eyes(P, 1.38, 0.46, 0.21, 0.16);
        P.add(new THREE.SphereGeometry(0.58, 20, 10, 0, Math.PI * 2, 0, 1.15), R, [0, 1.36, -0.03]);
        P.ring('#ffffff', [0, 1.6, -0.03], 0.53, 0.055, [Math.PI / 2, 0, 0]);
        P.cyl('#ffffff', [0, 2.06, -0.03], 0.045, 0.045, 0.3);
        P.ball('#2f8bff', [0.42, 2.2, -0.03], [0.44, 0.045, 0.14], [0.3, 0, 0]);
        P.ball(Y, [-0.42, 2.2, -0.03], [0.44, 0.045, 0.14], [-0.3, 0, 0]);
        P.ball(R, [0, 2.21, -0.03], 0.1);
        return P;
      },
    },
    {
      id: 'sprocket', face: [2.2, 1.5], name: 'Sprocket', tag: 'Boxy little repair robot', colors: ['#2fd6c3', '#39424e', '#ff5a5f'], paint: '#19b8a8', trim: '#39424e',
      build(pose) {
        const P = new Parts(), M = '#2fd6c3', D = '#39424e', S = '#cfd8dc';
        legs(P, pose, { r: 0.11, color: D, shoe: M, foot: [0.21, 0.15, 0.28] });
        P.box(M, [0, 0.38, 0], [0.86, 0.72, 0.66], 0.08);
        P.box(D, [0, 0.42, 0.33], [0.5, 0.36, 0.06], 0.03);
        P.ball('#ff5a5f', [0.13, 0.46, 0.37], 0.06); P.ball('#ffd23f', [-0.03, 0.46, 0.37], 0.06); P.ball('#7dff8a', [-0.17, 0.46, 0.37], 0.05);
        P.box(D, [0, 0.42, -0.35], [0.56, 0.42, 0.1], 0.03);
        for (const y of [0.32, 0.42, 0.52]) P.box(S, [0, y, -0.41], [0.42, 0.04, 0.03], 0.01);
        arms(P, pose, { shoulder: [0.5, 0.6, 0], sleeve: D, hand: S, r: 0.095, palm: 0.17 });
        P.cyl(S, [0, 0.8, 0], 0.18, 0.2, 0.16);
        P.box(M, [0, 1.32, 0], [1.42, 0.9, 0.94], 0.1);
        P.box(D, [0, 1.32, 0.46], [1.16, 0.62, 0.08], 0.1);
        for (const s of [1, -1]) {
          P.box('#9ffcff', [0.29 * s, 1.38, 0.51], [0.2, 0.28, 0.04], 0.08);
          P.cyl(S, [0.76 * s, 1.32, 0], 0.22, 0.22, 0.14, [0, 0, Math.PI / 2], 8);
          P.cyl('#ff5a5f', [0.86 * s, 1.32, 0], 0.1, 0.13, 0.12, [0, 0, -Math.PI / 2 * s]);
        }
        P.box('#9ffcff', [0, 1.13, 0.51], [0.26, 0.05, 0.03], 0.02);
        P.cyl(S, [0, 1.96, 0], 0.035, 0.05, 0.44);
        P.ball('#ff5a5f', [0, 2.2, 0], 0.14);
        return P;
      },
    },
    {
      id: 'needles', face: [2.2, 1.2], name: 'Needles', tag: 'Cactus with a prize-winning bloom', colors: ['#35a83a', '#ff4fa0', '#c9ee6a'], paint: '#3fb63a', trim: '#ff4fa0',
      build(pose) {
        const P = new Parts(), G = '#35a83a', K = '#268230', C = '#c9ee6a';
        legs(P, pose, { r: 0.15, color: G, shoe: '#c8663a', foot: [0.21, 0.16, 0.28] });
        P.add(new THREE.CapsuleGeometry(0.48, 1.18, 10, 20), G, [0, 0.94, 0]);
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + 0.314, x = Math.sin(a) * 0.475, z = Math.cos(a) * 0.475;
          P.add(new THREE.CapsuleGeometry(0.035, 1.1, 4, 6), K, [x, 0.94, z]);
          for (const y of [0.55, 1.0, 1.45]) if (z < 0.2) P.cone(C, [x * 1.1, y, z * 1.1], 0.035, 0.15, [Math.cos(a) * Math.PI / 2, 0, -Math.sin(a) * Math.PI / 2], 6);
        }
        // the raised cactus arms (its driving arms are separate)
        P.tube(G, [[0.4, 0.98, -0.05], [0.88, 0.98, -0.05], [0.95, 1.3, -0.05], [0.95, 1.72, -0.05]], 0.19, 0.18);
        P.tube(G, [[-0.4, 0.72, -0.05], [-0.84, 0.72, -0.05], [-0.9, 1.0, -0.05], [-0.9, 1.28, -0.05]], 0.18, 0.17);
        arms(P, pose, { shoulder: [0.4, 0.56, 0.1], sleeve: G, hand: C, r: 0.11, palm: 0.16 });
        eyes(P, 1.38, 0.42, 0.18, 0.15);
        P.ball('#ff9ac6', [0.3, 1.16, 0.38], [0.09, 0.06, 0.05]); P.ball('#ff9ac6', [-0.3, 1.16, 0.38], [0.09, 0.06, 0.05]);
        P.ring('#1c5a26', [0, 1.2, 0.46], 0.09, 0.025, [0.1, 0, Math.PI], Math.PI);
        for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; P.ball('#ff4fa0', [Math.sin(a) * 0.22, 2.06, Math.cos(a) * 0.22], [0.2, 0.09, 0.2], [Math.cos(a) * -0.5, 0, Math.sin(a) * 0.5]); }
        P.ball('#ffe14d', [0, 2.12, 0], 0.14);
        return P;
      },
    },
    {
      id: 'mochi', face: [2.12, 1.25], name: 'Mochi', tag: 'Rabbit who never brakes', colors: ['#ff9ccb', '#ffffff', '#ff3f8e'], paint: '#ff7ab8', trim: '#ffffff',
      build(pose) {
        const P = new Parts(), F = '#ffc4e0', W = '#ffffff', H = '#ff3f8e';
        legs(P, pose, { r: 0.15, color: F, shoe: W, foot: [0.2, 0.15, 0.36] });
        P.ball(H, [0, 0.36, 0], [0.42, 0.5, 0.38]);
        P.ball(W, [0, 0.18, -0.46], 0.22);
        P.ring(W, [0, 0.76, 0], 0.26, 0.1, [Math.PI / 2, 0, 0]);
        arms(P, pose, { shoulder: [0.34, 0.66, 0.02], sleeve: H, hand: W, r: 0.115, palm: 0.17 });
        P.ball(F, [0, 1.22, 0], [0.54, 0.48, 0.5]);
        P.ball(W, [0, 1.08, 0.36], [0.27, 0.19, 0.2]);
        P.ball(H, [0, 1.17, 0.55], [0.08, 0.055, 0.05]);
        P.box(W, [0, 0.96, 0.52], [0.13, 0.13, 0.04], 0.02);
        eyes(P, 1.32, 0.42, 0.23, 0.15);
        // one ear up, one flopped over
        P.ball(F, [0.24, 2.12, -0.05], [0.17, 0.66, 0.1], [0, 0, -0.1]);
        P.ball(H, [0.245, 2.12, 0.03], [0.09, 0.5, 0.05], [0, 0, -0.1]);
        P.ball(F, [-0.27, 1.94, -0.05], [0.17, 0.5, 0.1], [0, 0, 0.18]);
        P.ball(F, [-0.56, 2.24, -0.02], [0.16, 0.36, 0.1], [0, 0, 1.25]);
        P.ball(H, [-0.275, 1.92, 0.03], [0.09, 0.4, 0.05], [0, 0, 0.18]);
        return P;
      },
    },
    {
      id: 'bruno', face: [2.1, 1.3], name: 'Bruno', tag: 'Bull, china shop owner', colors: ['#8e1f2b', '#fff0cf', '#2a1a1c'], paint: '#c0222f', trim: '#fff0cf',
      build(pose) {
        const P = new Parts(), R = '#8e1f2b', D = '#2a1a1c', V = '#fff0cf', G = '#ffc233';
        legs(P, pose, { r: 0.2, color: D, shoe: D, foot: [0.24, 0.18, 0.28] });
        P.ball(D, [0, 0.22, 0], [0.5, 0.36, 0.42]);
        P.ball(R, [0, 0.72, -0.05], [0.86, 0.52, 0.5]);
        for (const s of [1, -1]) P.ball(R, [0.72 * s, 0.86, -0.02], [0.32, 0.33, 0.32]);
        arms(P, pose, { shoulder: [0.76, 0.76, 0.02], sleeve: R, hand: D, r: 0.2, palm: 0.23 });
        P.ball(R, [0, 1.22, 0.12], [0.44, 0.42, 0.44]);
        P.ball('#d98f7c', [0, 1.06, 0.48], [0.32, 0.22, 0.22]);
        P.ball(D, [0.11, 1.1, 0.67], 0.045); P.ball(D, [-0.11, 1.1, 0.67], 0.045);
        P.ring(G, [0, 0.96, 0.69], 0.1, 0.03);
        eyes(P, 1.32, 0.48, 0.17, 0.12);
        for (const s of [1, -1]) {
          P.box(D, [0.18 * s, 1.47, 0.52], [0.24, 0.07, 0.08], 0.03, [0, 0, 0.35 * s]);
          P.tube(V, [[0.3 * s, 1.44, 0.08], [0.72 * s, 1.44, 0.08], [1.02 * s, 1.62, 0.1], [1.08 * s, 1.98, 0.14]], 0.17, 0.035);
          P.ball(R, [0.5 * s, 1.22, 0.06], [0.2, 0.09, 0.1], [0, 0, -0.35 * s]);
        }
        P.ball(D, [0, 1.62, 0.06], [0.2, 0.13, 0.22]);
        return P;
      },
    },
    {
      id: 'inka', face: [2.12, 1.3], name: 'Inka', tag: 'Octopus, eight hands on the wheel', colors: ['#a54bff', '#d9b8ff', '#ffe14d'], paint: '#a54bff', trim: '#ffe14d',
      build(pose) {
        const P = new Parts(), V = '#a54bff', L = '#d9b8ff', Y = '#ffe14d';
        const reach = (pts, r = 0.17) => P.tube(V, pts, r, 0.07, 18);
        // four free tentacles fan out and curl; four more reach the grips and pedals
        for (const s of [1, -1]) {
          reach([[0.25 * s, 0.3, -0.1], [0.72 * s, 0.22, -0.18], [1.06 * s, 0.48, -0.2], [1.02 * s, 0.82, -0.2], [0.82 * s, 0.76, -0.2]]);
          reach([[0.2 * s, 0.2, -0.2], [0.5 * s, 0.0, -0.5], [0.88 * s, 0.02, -0.62], [1.02 * s, 0.24, -0.62], [0.88 * s, 0.34, -0.6]], 0.15);
          for (const [x, y, z] of [[0.74, 0.09, -0.12], [0.98, 0.28, -0.12], [1.13, 0.52, -0.14]]) P.ball(L, [x * s, y, z], 0.07);
        }
        pose.hands.forEach((h, i) => { const s = i ? -1 : 1, a = [0.26 * s, 0.42, 0.12]; P.tube(V, [a, mid(a, h, 0.22 * s, -0.14, 0), h], 0.16, 0.11); P.ball(L, h, 0.14); });
        pose.feet.forEach((f, i) => { const s = i ? -1 : 1, a = [0.18 * s, 0.1, 0.05]; P.tube(V, [a, mid(a, f, 0.12 * s, Math.abs(f[1]) > 0.55 ? 0 : 0.12, 0), f], 0.17, 0.1); P.ball(L, [f[0], f[1], f[2] + 0.05], [0.13, 0.1, 0.18]); });
        P.ball(V, [0, 0.42, 0], [0.46, 0.36, 0.42]);
        P.ball(V, [0, 1.0, 0.02], [0.52, 0.46, 0.5]);
        P.ball(V, [0, 1.62, -0.22], [0.74, 0.76, 0.76], [-0.35, 0, 0]);
        for (const [x, y, z, r] of [[0.4, 2.05, 0.12, 0.13], [0.2, 2.26, 0.0, 0.09], [-0.46, 1.86, 0.26, 0.1], [-0.3, 1.9, -0.86, 0.15], [0.34, 1.62, -0.92, 0.11], [0.05, 2.22, -0.6, 0.12]]) P.ball(L, [x, y, z], r);
        eyes(P, 1.18, 0.44, 0.25, 0.2, Y);
        P.ball('#5a2399', [0, 0.88, 0.5], [0.1, 0.08, 0.05]);
        return P;
      },
    },
    {
      id: 'orbit', face: [2.32, 1.55], name: 'Orbit', tag: 'Astronaut on shore leave', colors: ['#f4f7fb', '#1d2433', '#3aa0ff'], paint: '#f1f5fa', trim: '#2f8bff',
      build(pose) {
        const P = new Parts(), W = '#f4f7fb', K = '#1d2433', B = '#3aa0ff', S = '#b9c4d2';
        legs(P, pose, { r: 0.2, color: W, shoe: B, foot: [0.24, 0.18, 0.3] });
        P.ball(W, [0, 0.4, 0], [0.5, 0.5, 0.42]);
        P.ring(B, [0, 0.2, 0], 0.46, 0.06, [Math.PI / 2, 0, 0]);
        P.box(S, [0, 0.5, 0.4], [0.36, 0.24, 0.1], 0.04); P.ball('#ff5a5f', [0.08, 0.5, 0.46], 0.045); P.ball('#7dff8a', [-0.07, 0.5, 0.46], 0.045);
        // life-support pack: twin tanks and a mission flag
        P.box(S, [0, 0.5, -0.5], [0.8, 0.8, 0.3], 0.1);
        for (const s of [1, -1]) {
          P.add(new THREE.CapsuleGeometry(0.2, 0.62, 8, 16), W, [0.52 * s, 0.56, -0.62]);
          P.ring(B, [0.52 * s, 0.7, -0.62], 0.2, 0.035, [Math.PI / 2, 0, 0]);
          P.cone(K, [0.52 * s, 0.0, -0.62], 0.19, 0.26);
        }
        P.cyl(S, [0.72, 1.6, -0.62], 0.03, 0.03, 1.7);
        P.box(B, [1.03, 2.22, -0.62], [0.6, 0.42, 0.05], 0.02);
        P.ball(W, [1.03, 2.22, -0.62], [0.13, 0.13, 0.05]);
        arms(P, pose, { sleeve: W, hand: B, r: 0.17, palm: 0.2 });
        P.ring(S, [0, 0.86, 0], 0.4, 0.09, [Math.PI / 2, 0, 0]);
        P.ball(W, [0, 1.44, 0], 0.68);
        P.ball(K, [0, 1.44, 0.2], [0.55, 0.48, 0.54]);
        P.ball('#5a6b8c', [0.24, 1.62, 0.67], [0.13, 0.09, 0.04], [-0.3, 0.4, -0.5]);
        for (const s of [1, -1]) P.ball('#8fe9ff', [0.19 * s, 1.42, 0.71], [0.07, 0.11, 0.05]);
        for (const s of [1, -1]) P.cyl(B, [0.67 * s, 1.44, -0.02], 0.2, 0.2, 0.16, [0, 0, Math.PI / 2]);
        return P;
      },
    },
    {
      id: 'fizzwick', face: [2.12, 1.25], name: 'Fizzwick', tag: 'Wizard, licence pending', colors: ['#22319b', '#ffc928', '#e9edf5'], paint: '#22319b', trim: '#ffc928',
      build(pose) {
        const P = new Parts(), I = '#22319b', G = '#ffc928', B = '#e9edf5', S = '#f2b48c';
        legs(P, pose, { r: 0.15, color: '#1f2a7d', shoe: G, foot: [0.18, 0.14, 0.34] });
        P.lathe(I, [0, -0.12, 0], [[0.62, 0], [0.55, 0.2], [0.42, 0.6], [0.28, 0.95], [0.02, 1.02]]);
        P.ring(G, [0, -0.08, 0], 0.61, 0.05, [Math.PI / 2, 0, 0]);
        pose.hands.forEach((h, i) => { const s = i ? -1 : 1, a = [0.28 * s, 0.7, 0.02]; P.tube(I, [a, mid(a, h, 0.16 * s, -0.12, 0), mid(a, h, 0.1 * s, -0.04, 0.12).map((v, k) => v * 0.4 + h[k] * 0.6)], 0.12, 0.23); P.ball(S, h, 0.16); });
        P.ball(S, [0, 1.12, 0], [0.42, 0.4, 0.4]);
        P.ball('#e8956b', [0, 1.1, 0.44], [0.12, 0.11, 0.13]);
        eyes(P, 1.24, 0.35, 0.16, 0.11);
        for (const s of [1, -1]) { P.ball(B, [0.18 * s, 1.38, 0.36], [0.16, 0.055, 0.07], [0, 0, -0.25 * s]); P.ball(B, [0.15 * s, 0.99, 0.42], [0.2, 0.09, 0.1], [0, 0, 0.35 * s * -1]); }
        P.lathe(B, [0, 0.12, 0.3], [[0.01, 0], [0.12, 0.12], [0.27, 0.42], [0.36, 0.7], [0.3, 0.92], [0.02, 0.98]], [-0.16, 0, 0], [1, 1, 0.6]);
        // hat: brim wider than the shoulders, crooked tip
        P.cyl(I, [0, 1.48, -0.02], 0.98, 1.02, 0.08, [-0.06, 0, 0.05], 28);
        P.lathe(I, [0, 1.48, -0.02], [[0.52, 0], [0.42, 0.34], [0.3, 0.72], [0.22, 0.95], [0.02, 1.02]]);
        P.tube(I, [[0, 2.38, -0.02], [-0.06, 2.62, -0.04], [-0.32, 2.74, -0.06], [-0.56, 2.58, -0.06]], 0.23, 0.05);
        P.cyl(G, [0, 1.6, -0.02], 0.475, 0.525, 0.16);
        P.ball(G, [-0.6, 2.5, -0.06], 0.11);
        for (const [x, y, z] of [[0.2, 2.0, 0.27], [-0.2, 1.88, -0.35], [0.12, 2.2, -0.28], [-0.33, 1.95, 0.16]]) P.ball(G, [x, y, z], 0.075);
        return P;
      },
    },
    {
      id: 'ember', face: [2.1, 1.3], name: 'Ember', tag: 'Fox with a getaway tail', colors: ['#ff6a13', '#fff3e0', '#4a2413'], paint: '#ff6a13', trim: '#fff3e0',
      build(pose) {
        const P = new Parts(), O = '#ff6a13', C = '#fff3e0', K = '#4a2413', G = '#1f8f6b';
        legs(P, pose, { r: 0.13, color: O, shoe: K, foot: [0.17, 0.13, 0.28] });
        P.ball(O, [0, 0.36, 0], [0.38, 0.5, 0.36]);
        P.ball(C, [0, 0.34, 0.17], [0.25, 0.38, 0.24]);
        arms(P, pose, { shoulder: [0.32, 0.64, 0.02], sleeve: O, hand: K, r: 0.105, palm: 0.16 });
        // brush of a tail, sweeping out to one side
        P.tube(O, [[0, 0.12, -0.3], [-0.5, 0.08, -0.62], [-0.92, 0.42, -0.72]], 0.13, 0.3);
        P.ball(O, [-1.02, 0.86, -0.72], [0.36, 0.6, 0.34], [0, 0, 0.1]);
        P.ball(C, [-1.04, 1.34, -0.72], [0.26, 0.36, 0.25], [0, 0, -0.1]);
        P.cone(C, [-0.99, 1.68, -0.72], 0.17, 0.4, [0, 0, -0.2]);
        P.ring(G, [0, 0.8, 0], 0.27, 0.1, [Math.PI / 2, 0, 0]);
        P.ball(O, [0, 1.2, 0], [0.52, 0.44, 0.46]);
        for (const s of [1, -1]) {
          P.cone(C, [0.5 * s, 1.04, 0.1], 0.2, 0.48, [0, 0, -2.0 * s]);
          P.cone(O, [0.38 * s, 1.78, -0.04], 0.29, 0.78, [0, 0, -0.3 * s], 4);
          P.cone(K, [0.46 * s, 2.03, -0.04], 0.14, 0.38, [0, 0, -0.3 * s], 4);
        }
        P.ball(C, [0, 1.04, 0.3], [0.34, 0.2, 0.24]);
        P.cone(O, [0, 1.12, 0.62], 0.2, 0.56, [Math.PI / 2, 0, 0]);
        P.ball(K, [0, 1.13, 0.9], 0.085);
        eyes(P, 1.3, 0.38, 0.21, 0.14, '#ffffff', 0.25);
        return P;
      },
    },
    {
      id: 'historia', face: [2.2, 1.45], name: 'Historia', tag: 'Queen bee, expects you to move', colors: ['#ffb300', '#3a1d14', '#c2185b'], paint: '#a85f08', trim: '#ffd54a',
      build(pose) {
        const P = new Parts(), H = '#ffb300', K = '#3a1d14', R = '#c2185b', W = '#fff6e0', G = '#ffd54a', A = '#cdefff';
        legs(P, pose, { r: 0.1, color: K, shoe: R, foot: [0.16, 0.13, 0.28] });
        // striped abdomen, swelling out behind the seat and ending in the sting
        P.ball(H, [0, 0.28, -0.06], [0.45, 0.46, 0.44]);
        for (const [y, r] of [[0.08, 0.4], [0.36, 0.445]]) P.ring(K, [0, y, -0.06], r, 0.07, [Math.PI / 2, 0, 0]);
        P.ball(H, [0, 0.2, -0.5], [0.34, 0.34, 0.34]); P.ring(K, [0, 0.2, -0.56], 0.31, 0.06);
        P.cone(K, [0, 0.16, -0.94], 0.1, 0.36, [-Math.PI / 2, 0, 0]);
        // royal mantle with an ermine ruff
        P.lathe(R, [0, 0.4, -0.05], [[0.52, 0], [0.5, 0.1], [0.38, 0.32], [0.24, 0.46], [0.02, 0.5]]);
        for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; P.ball(W, [Math.sin(a) * 0.3, 0.81, Math.cos(a) * 0.28 - 0.02], 0.15); if (i % 2) P.ball(K, [Math.sin(a) * 0.41, 0.85, Math.cos(a) * 0.39 - 0.02], 0.035); }
        P.ball(G, [0, 0.72, 0.4], 0.1); P.ball('#38d6c4', [0, 0.72, 0.48], 0.055);
        arms(P, pose, { shoulder: [0.36, 0.62, 0.02], sleeve: K, hand: W, r: 0.09, palm: 0.16 });
        // wings sit just ahead of whatever is carried beside the shoulders, so a shield or cannon still shows from behind
        for (const s of [1, -1]) {
          P.ball(A, [0.56 * s, 1.24, -0.32], [0.24, 0.7, 0.045], [-0.1, -0.08 * s, -0.75 * s]);
          P.ball('#f3fcff', [0.6 * s, 1.28, -0.32], [0.13, 0.5, 0.06], [-0.1, -0.08 * s, -0.75 * s]);
          P.ball(A, [0.5 * s, 0.78, -0.34], [0.17, 0.42, 0.04], [-0.1, -0.08 * s, -1.5 * s]);
        }
        P.ball(H, [0, 1.3, 0], [0.55, 0.5, 0.5]);
        P.ball('#ffe08a', [0, 1.16, 0.2], [0.42, 0.3, 0.33]);
        eyes(P, 1.34, 0.43, 0.22, 0.18);
        for (const s of [1, -1]) {
          P.add(new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), R, [0.22 * s, 1.41, 0.43], [0.15, 0.25 * s, -0.12 * s], [0.17, 0.165, 0.12]);      // lids: not impressed
          for (const [x, y, t] of [[0.36, 1.45, -1.0], [0.4, 1.38, -1.35]]) P.cone(K, [(x + 0.03) * s, y, 0.44], 0.03, 0.17, [0.3, 0, t * s], 6);
          P.ball('#ff8a65', [0.34 * s, 1.14, 0.38], [0.09, 0.055, 0.05]);
          P.tube(K, [[0.27 * s, 1.68, 0.12], [0.44 * s, 1.98, 0.16], [0.74 * s, 2.1, 0.2]], 0.04, 0.035);
          P.ball(R, [0.78 * s, 2.1, 0.21], 0.1);
        }
        P.ball('#a3123f', [0, 1.07, 0.52], [0.09, 0.05, 0.04]);
        // crown: velvet filled to the points, so a banana or star rests on top instead of sinking in
        P.cyl(G, [0, 1.84, -0.02], 0.31, 0.27, 0.16);
        P.ball(R, [0, 1.92, -0.02], [0.24, 0.2, 0.24]);
        for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, x = Math.sin(a) * 0.29, z = Math.cos(a) * 0.29 - 0.02; P.cone(G, [x, 2.0, z], 0.095, 0.26, [0, 0, 0], 6); P.ball(i % 2 ? '#38d6c4' : W, [x, 2.14, z], 0.045); }
        P.ball(G, [0, 2.14, -0.02], 0.07);
        return P;
      },
    },
    {
      id: 'scuttle', face: [2.02, 2.0], name: 'Scuttle', tag: 'Ghost pirate, went down with the ship', colors: ['#e6f3fb', '#23263a', '#ffc233'], paint: '#2f3450', trim: '#ffc233', ring: '#dbe9ff',
      build(pose) {
        const P = new Parts(), B = '#e6f3fb', D = '#b9dcec', K = '#23263a', G = '#ffc233', R = '#d8283c';
        const C = [0, 0.94, -0.04], Q = [0.82, 0.76, 0.74];
        const skin = (x, y, out = 0) => [x, y, C[2] + Q[2] * Math.sqrt(Math.max(0, 1 - (x / Q[0]) ** 2 - ((y - C[1]) / Q[1]) ** 2)) + out];      // a point on the front of the body
        // no legs: a wisp that hangs when hovering, slips into the footwell of a kart and streams out behind a bike
        const f = mid(...pose.feet), drop = f[1] < -0.3;
        if (drop && f[2] < 0.1) P.tube(D, [[0, 0.36, -0.04], [0.02, -0.06, -0.02], [-0.12, -0.4, 0], [0.12, -0.62, 0.04], [0.32, -0.56, 0.08]], 0.44, 0.06, 20);
        else if (drop) P.tube(D, [[0, 0.36, -0.08], [0, 0.2, -0.5], [0.08, 0.26, -0.92], [-0.1, 0.46, -1.2], [0, 0.64, -1.36]], 0.4, 0.05, 20);
        else P.tube(D, [[0, 0.34, -0.04], [0, 0.12, 0.3], [0.03, f[1] + 0.12, f[2] * 0.72], [0.1, f[1] + 0.1, f[2]]], 0.38, 0.07, 18);
        P.ball(B, C, Q);
        P.tube(B, [[0, 1.0, -0.6], [0, 1.02, -0.86], [0.05, 1.22, -0.98]], 0.24, 0.05);
        // stubby arms: a hand on one grip, a hook on the other
        pose.hands.forEach((h, i) => {
          const s = i ? -1 : 1, a = [0.62 * s, 0.78, 0.16];
          P.tube(B, [a, mid(a, h, 0.16 * s, 0.0, 0), h], 0.2, 0.13);
          if (i) { P.ball(K, h, [0.17, 0.16, 0.17]); P.tube('#cfd8dc', [[h[0] - 0.05, h[1], h[2] + 0.08], [h[0] - 0.12, h[1] - 0.02, h[2] + 0.28], [h[0] - 0.2, h[1] + 0.1, h[2] + 0.4], [h[0] - 0.26, h[1] + 0.25, h[2] + 0.36], [h[0] - 0.26, h[1] + 0.3, h[2] + 0.24]], 0.055, 0.03); }
          else P.ball(B, h, [0.2, 0.18, 0.2]);
        });
        // belt round the widest part of the belly
        P.add(new THREE.TorusGeometry(1, 0.075, 8, 32), K, [0, 0.5, C[2]], [Math.PI / 2, 0, 0], [0.68, 0.62, 1]);
        P.box(G, [0, 0.5, 0.6], [0.26, 0.2, 0.08], 0.03); P.box(K, [0, 0.5, 0.64], [0.13, 0.08, 0.04], 0.01);
        // the grin
        P.add(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#4a1440', skin(0, 0.93, -0.06), [-0.12, 0, 0], [0.45, 0.27, 0.16]);
        P.ball('#ff5a7a', skin(0.06, 0.76, 0.0), [0.19, 0.08, 0.1]);
        for (const [x, w, c] of [[-0.32, 0.1, 0], [-0.16, 0.08, 0], [0, 0.08, 0], [0.16, 0.08, 1], [0.32, 0.1, 0]]) P.cone(c ? G : '#ffffff', skin(x, Math.abs(x) > 0.3 ? 0.85 : 0.88, 0.1), w, Math.abs(x) > 0.3 ? 0.26 : 0.16, [Math.PI, 0, 0], 8);
        // one gleaming eye under a scheming brow, one patch
        P.ball('#ffffff', skin(0.27, 1.22, -0.02), [0.17, 0.2, 0.09], [-0.25, 0.3, 0]);
        P.ball(R, skin(0.25, 1.2, 0.045), [0.095, 0.12, 0.05], [-0.25, 0.3, 0]); P.ball(K, skin(0.245, 1.2, 0.08), [0.045, 0.075, 0.03]); P.ball('#ffffff', skin(0.29, 1.26, 0.09), 0.028);
        P.box(K, skin(0.27, 1.41, 0.05), [0.36, 0.085, 0.09], 0.03, [-0.4, 0.3, 0.42]);
        P.ball(K, skin(-0.27, 1.21, 0.0), [0.2, 0.2, 0.07], [-0.25, -0.35, 0]);
        P.tube(K, [skin(-0.7, 1.04, 0.02), skin(-0.45, 1.14, 0.03), skin(-0.2, 1.3, 0.03), skin(0.1, 1.47, 0.03)], 0.03);
        // hat with the brim pinned up front and back, cocked to one side
        const cock = 0.1, hat = (x, y, z) => [x * Math.cos(cock) - (y - 1.6) * Math.sin(cock), 1.6 + x * Math.sin(cock) + (y - 1.6) * Math.cos(cock), z - 0.08];
        P.add(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), K, hat(0, 1.6, 0), [0, 0, cock], [0.56, 0.56, 0.46]);
        for (const s of [1, -1]) {
          P.add(new THREE.SphereGeometry(1, 24, 12), K, hat(0, 1.74, 0.38 * s), [-0.12 * s, 0, cock], [0.96, 0.33, 0.12]);
          P.tube(G, [hat(-0.94, 1.72, 0.36 * s), hat(-0.55, 1.98, 0.38 * s), hat(0, 2.09, 0.36 * s), hat(0.55, 1.98, 0.38 * s), hat(0.94, 1.72, 0.36 * s)], 0.045, 0.045, 20);
        }
        P.ball('#fff6e0', hat(0, 1.83, 0.49), [0.14, 0.125, 0.06]); P.box('#fff6e0', hat(0, 1.7, 0.51), [0.14, 0.1, 0.07], 0.03);
        for (const x of [0.055, -0.055]) P.ball(K, hat(x, 1.81, 0.55), [0.035, 0.04, 0.02]);
        P.ball(R, [0.52, 2.16, -0.1], [0.13, 0.4, 0.1], [-0.3, 0, -0.5]); P.ball('#ff6b5e', [0.7, 2.42, -0.18], [0.1, 0.22, 0.09], [-0.3, 0, -0.9]);
        return P;
      },
    },
    {
      id: 'hemlock', face: [2.12, 1.3], name: 'Hemlock', tag: 'Witch, out of potion volunteers', colors: ['#6b2a9e', '#b9e532', '#efe3ea'], paint: '#6b2a9e', trim: '#b9e532', ring: '#b4e02e',
      build(pose) {
        const P = new Parts(), V = '#6b2a9e', D = '#43186b', L = '#b9e532', S = '#efe3ea', H = '#2a2150';
        legs(P, pose, { r: 0.105, color: H, shoe: D, foot: [0.14, 0.13, 0.32], hip: 0.15 });
        P.lathe(V, [0, -0.12, 0], [[0.56, 0], [0.46, 0.2], [0.31, 0.55], [0.25, 0.85], [0.02, 0.95]]);
        P.ring(D, [0, -0.09, 0], 0.55, 0.05, [Math.PI / 2, 0, 0]);
        P.ring(D, [0, 0.36, 0], 0.34, 0.05, [Math.PI / 2, 0, 0]);
        // something green on her belt, still bubbling
        P.ball(L, [0.2, 0.22, 0.42], 0.13); P.cyl('#e8f7ff', [0.2, 0.37, 0.4], 0.045, 0.05, 0.12); P.ball('#a8693a', [0.2, 0.45, 0.4], 0.055);
        pose.hands.forEach((h, i) => { const s = i ? -1 : 1, a = [0.24 * s, 0.66, 0.02]; P.tube(V, [a, mid(a, h, 0.12 * s, -0.12, 0), mid(a, h, 0.08 * s, -0.04, 0.12).map((v, k) => v * 0.55 + h[k] * 0.45)], 0.1, 0.175); P.tube(S, [mid(a, h), h], 0.07, 0.07); P.ball(S, h, 0.15); });
        // cape collar
        P.lathe(D, [0, 0.62, -0.02], [[0.4, 0], [0.32, 0.12], [0.2, 0.24], [0.02, 0.26]]);
        // long straight hair, heavier at the back, blunt at the ends
        P.lathe(H, [0, 0.32, -0.2], [[0.02, 0], [0.5, 0.02], [0.53, 0.3], [0.47, 0.8], [0.46, 1.1], [0.02, 1.25]], [0.06, 0, 0], [1, 1, 0.62]);
        for (const s of [1, -1]) P.tube(H, [[0.46 * s, 1.42, 0.12], [0.53 * s, 1.1, 0.18], [0.5 * s, 0.74, 0.22], [0.45 * s, 0.46, 0.24]], 0.13, 0.085);
        P.tube(L, [[0.48, 1.4, 0.23], [0.55, 1.1, 0.29], [0.52, 0.74, 0.31], [0.46, 0.48, 0.31]], 0.05, 0.035);
        P.ball(S, [0, 1.14, 0.04], [0.49, 0.45, 0.43]);
        for (const s of [1, -1]) {
          P.ball('#ffffff', [0.2 * s, 1.17, 0.4], [0.155, 0.155, 0.08], [0, 0.35 * s, 0]);
          P.ball('#7fb51a', [0.19 * s, 1.13, 0.465], [0.08, 0.09, 0.03], [0, 0.2 * s, 0]); P.ball('#1b1735', [0.19 * s, 1.13, 0.488], [0.036, 0.06, 0.025]);
          P.add(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#a883b8', [0.2 * s, 1.165, 0.4], [0.1, 0.35 * s, 0], [0.175, 0.17, 0.135]);      // lids at half mast
          P.box(H, [0.2 * s, 1.165, 0.505], [0.32, 0.035, 0.05], 0.015, [0, 0.35 * s, 0]);
        }
        // the smile only reaches one side, and it has a fang
        P.tube('#4a1440', [[-0.13, 0.9, 0.41], [0.03, 0.89, 0.43], [0.17, 0.94, 0.41]], 0.022);
        P.cone('#ffffff', [0.09, 0.865, 0.435], 0.036, 0.09, [Math.PI, 0, 0], 6);
        // fringe cut on the slant
        P.add(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), H, [0, 1.35, 0.04], [0.1, 0, 0.1], [0.52, 0.3, 0.47]);
        // slouching hat: a sagging brim, and a tip that has given up and hangs down one side
        P.lathe(V, [0, 1.38, -0.02], [[0.96, 0], [0.98, 0.03], [0.7, 0.13], [0.48, 0.15], [0.4, 0.45], [0.3, 0.75], [0.02, 0.86]], [-0.1, 0, -0.06]);
        P.lathe(D, [0, 1.38, -0.02], [[0.3, 0.09], [0.7, 0.06], [0.97, 0]], [-0.1, 0, -0.06]);
        P.tube(V, [[0.03, 1.95, -0.09], [0.0, 2.2, -0.12], [-0.3, 2.36, -0.16], [-0.66, 2.18, -0.18], [-0.78, 1.86, -0.18]], 0.32, 0.06, 20);
        P.lathe(L, [0, 1.38, -0.02], [[0.46, 0.15], [0.52, 0.16], [0.49, 0.31], [0.42, 0.32]], [-0.1, 0, -0.06]);
        P.ring('#ffd54a', [0.16, 1.65, 0.5], 0.1, 0.035, [-0.2, 0.3, 1.0], Math.PI * 1.35);
        P.cyl('#e8f7ff', [-0.79, 1.74, -0.18], 0.04, 0.04, 0.12); P.ball(L, [-0.79, 1.62, -0.18], 0.1);
        return P;
      },
    },
    {
      id: 'riff', face: [2.3, 1.75], name: 'Riff', tag: 'Skeleton rockstar on an afterlife tour', colors: ['#fff0cc', '#00c8f5', '#ff2e93'], paint: '#2a2633', trim: '#00c8f5', ring: '#00c8f5',
      build(pose) {
        const P = new Parts(), B = '#fff0cc', S = '#e3c99a', K = '#2a2633', D = '#15121d', C = '#00c8f5', H = '#ff2e93', M = '#cfd8dc';
        // skinny black jeans, worn through at the knees, over platform boots
        legs(P, pose, { r: 0.105, color: K, shoe: H, foot: [0.19, 0.17, 0.3], hip: 0.17 });
        pose.feet.forEach((f, i) => {
          const s = i ? -1 : 1, drop = Math.abs(f[1]) > 0.55;
          P.ball(B, mid([0.17 * s, 0.05, 0.02], f, 0.05 * s, drop ? 0.03 : 0.12, drop ? 0.08 : 0.04), 0.125);
          P.box(D, [f[0], f[1] - 0.13, f[2] + 0.09], [0.34, 0.1, 0.56], 0.04);
        });
        P.ball(K, [0, 0.08, 0], [0.32, 0.2, 0.26]);
        P.ring(D, [0, 0.2, 0], 0.27, 0.06, [Math.PI / 2, 0, 0]);
        for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; P.ball(i ? M : C, [Math.sin(a) * 0.325, 0.2, Math.cos(a) * 0.325], i ? 0.04 : 0.085); }
        // rib cage, showing through an open leather waistcoat
        P.tube(S, [[0, 0.1, -0.06], [0, 0.5, -0.08], [0, 0.95, -0.02]], 0.09);
        P.ball(D, [0, 0.55, -0.02], [0.27, 0.32, 0.2]);
        for (const [y, r] of [[0.36, 0.25], [0.51, 0.3], [0.66, 0.3]]) P.add(new THREE.TorusGeometry(r, 0.05, 8, 24), B, [0, y, 0], [Math.PI / 2 + 0.12, 0, 0], [1, 0.88, 1]);
        P.box(B, [0, 0.54, 0.29], [0.1, 0.42, 0.07], 0.03);
        P.add(new THREE.SphereGeometry(1, 20, 14, Math.PI * 0.8, Math.PI * 1.4), K, [0, 0.48, -0.02], [0, 0, 0], [0.42, 0.44, 0.37]);
        for (const s of [1, -1]) {
          P.ball(K, [0.29 * s, 0.5, 0.13], [0.14, 0.38, 0.19], [0, 0, 0.12 * s]);
          P.ball(K, [0.42 * s, 0.76, 0], [0.2, 0.15, 0.2]);
          for (const [x, y, z, t] of [[0.4, 0.94, 0.04, -0.15], [0.54, 0.88, 0.02, -0.75]]) P.cone(M, [x * s, y, z], 0.065, 0.2, [0, 0, t * s], 8);
        }
        // bare arm bones with knobbly elbows, studded cuffs and a hand for each grip
        pose.hands.forEach((h, i) => {
          const s = i ? -1 : 1, a = [0.46 * s, 0.7, 0.02], e = mid(a, h, 0.15 * s, -0.1, -0.05), w = mid(e, h).map((v, k) => v * 0.55 + h[k] * 0.45);
          P.tube(B, [a, e], 0.07); P.ball(B, e, 0.115); P.tube(B, [e, h], 0.07);
          P.ball(D, w, 0.135); P.ball(M, [w[0] + 0.1 * s, w[1] + 0.07, w[2]], 0.045); P.ball(M, [w[0], w[1] + 0.13, w[2]], 0.045);
          P.ball(B, h, [0.17, 0.14, 0.17]);
        });
        // flying V across the back, ahead of whatever is carried beside the shoulders; its strap crosses the ribs
        const lean = -0.42, on = (x, y, z) => [x * Math.cos(lean) - y * Math.sin(lean) - 0.06, x * Math.sin(lean) + y * Math.cos(lean) + 0.62, z];
        for (const s of [1, -1]) {
          P.box(H, on(0.17 * s, -0.2, -0.47), [0.25, 0.74, 0.12], 0.05, [0, 0, lean + 0.42 * s]);
          P.box('#ffffff', on(0.15 * s, -0.17, -0.54), [0.07, 0.5, 0.03], 0.01, [0, 0, lean + 0.42 * s]);
        }
        P.box(D, on(0, 0.62, -0.48), [0.11, 1.1, 0.09], 0.03, [0, 0, lean]);
        for (const y of [0.4, 0.6, 0.8, 1.0]) P.box(M, on(0, y, -0.53), [0.11, 0.025, 0.02], 0.005, [0, 0, lean]);
        P.box(H, on(0, 1.24, -0.48), [0.22, 0.3, 0.09], 0.04, [0, 0, lean]);
        for (const s of [1, -1]) for (const y of [1.17, 1.3]) P.ball(M, on(0.14 * s, y, -0.48), 0.045);
        P.tube(C, [[-0.36, 0.3, 0.2], [-0.12, 0.46, 0.35], [0.14, 0.66, 0.33], [0.36, 0.86, 0.1]], 0.045);
        // skull: broad cheekbones over a narrow jaw, all teeth
        P.ball(B, [0, 1.34, -0.02], [0.57, 0.5, 0.53]);
        for (const s of [1, -1]) P.ball(B, [0.33 * s, 1.14, 0.26], [0.19, 0.15, 0.19]);
        P.box(B, [0, 0.99, 0.2], [0.6, 0.3, 0.5], 0.12);
        P.tube(D, [[-0.25, 1.05, 0.42], [0, 0.99, 0.45], [0.25, 1.05, 0.42]], 0.115);
        for (const x of [-0.25, -0.125, 0, 0.125, 0.25]) for (const y of [1.035, 0.945]) P.box('#ffffff', [x, y + x * x, 0.55 - x * x * 0.7], [0.11, 0.08, 0.05], 0.02, [0, x, x * 1.6]);
        for (const s of [1, -1]) P.ball(D, [0.045 * s, 1.2, 0.5], [0.035, 0.065, 0.04], [0, 0, 0.35 * s]);
        // stage make-up: a star round one eye
        const star = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2 + 0.12, r = i % 2 ? 0.2 : 0.37; return new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r); }));
        P.add(new THREE.ExtrudeGeometry(star, { depth: 0.12, bevelEnabled: false }), H, [0.215, 1.39, 0.34], [-0.12, 0.42, 0]);
        for (const s of [1, -1]) {
          P.ball(D, [0.22 * s, 1.37, 0.44], [0.165, 0.185, 0.1], [-0.1, 0.35 * s, -0.12 * s]);
          P.ball(C, [0.2 * s, 1.36, 0.52], [0.075, 0.095, 0.05]); P.ball('#ffffff', [0.2 * s + 0.03, 1.4, 0.565], 0.03);
        }
        // the mohawk: a fan of flat spikes from brow to nape, blue at the roots and pink at the tips
        for (let i = 0; i < 8; i++) {
          const a = 0.66 - i * 0.32, tall = [0.56, 0.8, 0.9, 0.92, 0.86, 0.76, 0.62, 0.48][i], at = d => [0, 1.32 + Math.cos(a) * d, -0.03 + Math.sin(a) * d];
          P.add(new THREE.ConeGeometry(1, 1, 12), C, at(0.4 + tall / 2), [a, 0, 0], [0.17, tall, 0.2]);
          P.add(new THREE.ConeGeometry(1, 1, 12), H, at(0.415 + tall * 0.76), [a, 0, 0], [0.11, tall * 0.52, 0.12]);
        }
        // one earring, since there is no ear to put it on
        P.ring('#ffd54a', [-0.56, 1.1, 0.06], 0.09, 0.028, [0, Math.PI / 2, 0]);
        return P;
      },
    },
  ];

  const STAND = { hands: [[0.66, 0.3, 0.16], [-0.66, 0.3, 0.16]], feet: [[0.24, -0.72, 0], [-0.24, -0.72, 0]] };
  const standing = c => { const g = new THREE.Group(), b = c.build(STAND).build(); b.position.y = 0.88; g.add(b); return g; };

  /* Racer sitting in a vehicle, ready for the road */
  function driving(c, v) {
    const car = v.build(c.paint, c.trim), rel = p => p.map((x, i) => x - v.seat[i]);
    const body = c.build({ hands: v.grips.map(rel), feet: v.feet.map(rel) }).build();
    body.position.set(...v.seat);
    const root = new THREE.Group(), tilt = new THREE.Group();     // tilt leans, hops and slides; root is placed on the road
    tilt.add(car.group, body); root.add(tilt);
    return { root, tilt, body, car, vehicle: v, character: c, distant: Kit.whole(tilt) };      // distant(far, ringed): draw it as one simple mesh
  }

  globalThis.Characters = { list, standing, driving };
}
