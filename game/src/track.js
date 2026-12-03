// track.js - Apex Festival GP circuit: spline, samples, road geometry.
// The lap is one closed loop through four zones: festival start straight,
// east coast, jungle, old town, with a volcano watching over the west side.

function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  tex.anisotropy = 4;
  return tex;
}

const TRACK_POINTS = [
  [0, -200], [110, -198], [195, -168], [248, -95], [252, -10], [205, 70],
  [150, 128], [128, 198], [52, 224], [-38, 205], [-128, 158], [-188, 82],
  [-208, -8], [-178, -95], [-105, -168], [-48, -192]
];

const TRACK = (() => {
  const pts = TRACK_POINTS.map(p => new THREE.Vector3(p[0], 0, p[1]));
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.6);
  const N = 1600;
  const samples = [];
  const length = curve.getLength();
  for (let i = 0; i < N; i++) {
    const u = i / N;
    const pos = curve.getPointAt(u);
    const tan = curve.getTangentAt(u);
    tan.y = 0; tan.normalize();
    const nor = new THREE.Vector3(-tan.z, 0, tan.x);
    samples.push({ pos, tan, nor, u });
  }
  // curvature per sample -> corner speed profile (arcade lateral grip).
  // Measured over a +-5 sample window so single-sample spline jitter
  // does not invent hairpins that are not really there.
  const step = length / N;
  const speedAt = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = samples[(i - 5 + N) % N].tan, b = samples[(i + 5) % N].tan;
    const ang = Math.acos(Math.min(1, Math.max(-1, a.dot(b))));
    const k = ang / (10 * step); // 1/m
    let v = k < 0.0004 ? 64 : Math.sqrt(150 / k);
    speedAt[i] = Math.min(64, Math.max(16, v));
  }
  // smooth the profile so braking zones are gradual
  for (let pass = 0; pass < 3; pass++) {
    const prev = Float32Array.from(speedAt);
    for (let i = 0; i < N; i++) {
      let m = prev[i];
      for (let d = 1; d <= 6; d++) {
        m = Math.min(m, prev[(i + d) % N] + d * step * 0.55);
        m = Math.min(m, prev[(i - d + N) % N] + d * step * 0.9);
      }
      speedAt[i] = m;
    }
  }

  function sampleAt(s) {
    let d = s % length; if (d < 0) d += length;
    const f = d / step;
    const i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f);
    const A = samples[i], B = samples[j];
    return {
      pos: new THREE.Vector3().lerpVectors(A.pos, B.pos, t),
      tan: new THREE.Vector3().lerpVectors(A.tan, B.tan, t).normalize(),
      nor: new THREE.Vector3().lerpVectors(A.nor, B.nor, t).normalize(),
      index: i
    };
  }
  function pointAt(s, lat, y) {
    const sm = sampleAt(s);
    return sm.pos.clone().addScaledVector(sm.nor, lat).setY(y || 0);
  }
  function cornerSpeed(s) {
    let d = s % length; if (d < 0) d += length;
    return speedAt[Math.floor(d / step) % N];
  }

  // --- shortcuts: paved cut aprons across the two slowest corners ---
  // For each, find the slowest sample in a search band, take +/-50 m around
  // it, and work out which side the inside of the bend is (the chord side).
  const shortcuts = [];
  [[0.36, 0.50], [0.58, 0.75]].forEach(band => {
    let bi = -1, bv = 1e9;
    for (let i = Math.floor(band[0] * N); i < Math.floor(band[1] * N); i++) {
      if (speedAt[i] < bv) { bv = speedAt[i]; bi = i; }
    }
    const sMid = bi * step, s0 = sMid - 50, s1 = sMid + 50;
    const A = sampleAt(s0).pos, B = sampleAt(s1).pos;
    const midSm = sampleAt(sMid);
    const chordMid = A.clone().add(B).multiplyScalar(0.5);
    const side = Math.sign(chordMid.clone().sub(midSm.pos).dot(midSm.nor)) || 1;
    shortcuts.push({ s0, s1, sMid, side });
  });

  // --- boost pads: fixed spots on the racing line ---
  const boostPads = [
    { s: length * 0.185, lat: -2 }, { s: length * 0.33, lat: 2 },
    { s: length * 0.55, lat: 0 }, { s: length * 0.80, lat: -2 }
  ];

  return { curve, samples, N, length, step, halfWidth: 7.2, sampleAt, pointAt, cornerSpeed, shortcuts, boostPads };
})();

function buildTrackMeshes(scene) {
  const { samples, N, step } = TRACK;
  const group = new THREE.Group();

  // --- asphalt ribbon with painted edge lines + centre dashes ---
  const asphaltTex = makeCanvas(256, 256, (g, w, h) => {
    g.fillStyle = '#33373d'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4200; i++) {
      g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.17)';
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    // polished dark tyre-wear bands where the racing line runs
    [0.27, 0.73].forEach(fx => {
      const grad = g.createLinearGradient(w * fx - 26, 0, w * fx + 26, 0);
      grad.addColorStop(0, 'rgba(10,10,12,0)');
      grad.addColorStop(0.5, 'rgba(10,10,12,0.34)');
      grad.addColorStop(1, 'rgba(10,10,12,0)');
      g.fillStyle = grad; g.fillRect(w * fx - 26, 0, 52, h);
    });
    // faint repair seams across the surface
    g.fillStyle = 'rgba(0,0,0,0.20)';
    g.fillRect(0, 40, w, 3); g.fillRect(0, 190, w, 3);
    g.fillStyle = '#e8e8e6'; g.fillRect(0, 0, 7, h); g.fillRect(w - 7, 0, 7, h);
    g.fillStyle = 'rgba(255,210,63,0.85)'; g.fillRect(w / 2 - 3, 20, 6, 90);
  });
  asphaltTex.wrapS = asphaltTex.wrapT = THREE.RepeatWrapping;

  function ribbon(inner, outer, y, tex, vScale) {
    const verts = [], uvs = [], idx = [];
    const stride = 2;
    let dist = 0;
    for (let i = 0; i <= N; i += stride) {
      const sm = samples[i % N];
      const L = sm.pos.clone().addScaledVector(sm.nor, inner);
      const R = sm.pos.clone().addScaledVector(sm.nor, outer);
      verts.push(L.x, y, L.z, R.x, y, R.z);
      uvs.push(0, dist / vScale, 1, dist / vScale);
      dist += step * stride;
      if (i > 0) {
        const a = (i / stride - 1) * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.94, metalness: 0 }));
    mesh.receiveShadow = true;
    return mesh;
  }
  group.add(ribbon(-TRACK.halfWidth, TRACK.halfWidth, 0.02, asphaltTex, 14));

  // --- red/white kerbs ---
  const kerbTex = makeCanvas(128, 128, (g, w, h) => {
    g.fillStyle = '#d8342c'; g.fillRect(0, 0, w, h / 2);
    g.fillStyle = '#f2f2ee'; g.fillRect(0, h / 2, w, h / 2);
  });
  kerbTex.wrapS = kerbTex.wrapT = THREE.RepeatWrapping;
  const kerbMat = new THREE.MeshStandardMaterial({ map: kerbTex, roughness: 0.85 });
  const kGeoL = ribbon(-9.0, -TRACK.halfWidth, 0.035, kerbTex, 7).geometry;
  const kGeoR = ribbon(TRACK.halfWidth, 9.0, 0.035, kerbTex, 7).geometry;
  group.add(new THREE.Mesh(kGeoL, kerbMat), new THREE.Mesh(kGeoR, kerbMat));

  // --- gravel traps on the big corner outsides ---
  const gravelMat = new THREE.MeshStandardMaterial({ color: 0xcbb27f, roughness: 1 });
  [0.16, 0.34, 0.47, 0.62, 0.83].forEach(u => {
    const sm = TRACK.sampleAt(u * TRACK.length);
    const side = u === 0.34 || u === 0.83 ? -1 : 1;
    const p = sm.pos.clone().addScaledVector(sm.nor, side * 17);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(13 + Math.random() * 6, 20), gravelMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(p.x, 0.015, p.z);
    disc.receiveShadow = true;
    group.add(disc);
  });

  // --- barriers: instanced blocks, festival colours ---
  const bGeo = new THREE.BoxGeometry(2.4, 0.85, 0.45);
  const bMat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
  const spacing = 7.4;
  const count = Math.floor(TRACK.length / spacing) * 2;
  const barriers = new THREE.InstancedMesh(bGeo, bMat, count);
  const dummy = new THREE.Object3D();
  const palette = [new THREE.Color(0xf4f4f4), new THREE.Color(0xff4757), new THREE.Color(0x00c2ff), new THREE.Color(0xffd23f)];
  let bi = 0;
  for (let side = -1; side <= 1; side += 2) {
    for (let s = 0; s < TRACK.length; s += spacing) {
      const sm = TRACK.sampleAt(s);
      const p = sm.pos.clone().addScaledVector(sm.nor, side * 10.6);
      dummy.position.set(p.x, 0.43, p.z);
      dummy.rotation.set(0, Math.atan2(sm.tan.x, sm.tan.z), 0);
      dummy.updateMatrix();
      barriers.setMatrixAt(bi, dummy.matrix);
      barriers.setColorAt(bi, palette[Math.floor(s / spacing) % 4]);
      bi++;
    }
  }
  barriers.count = bi;
  barriers.castShadow = true;
  group.add(barriers);

  // --- finish line chequers on the road ---
  const finTex = makeCanvas(128, 128, (g, w, h) => {
    const n = 8, s = w / n;
    for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) {
      g.fillStyle = (x + y) % 2 ? '#111318' : '#f5f5f2';
      g.fillRect(x * s, y * s, s, s);
    }
  });
  const fin = new THREE.Mesh(
    new THREE.PlaneGeometry(TRACK.halfWidth * 2, 3.4),
    new THREE.MeshStandardMaterial({ map: finTex, roughness: 0.8 })
  );
  fin.rotation.x = -Math.PI / 2;
  const finGroup = new THREE.Group();
  finGroup.add(fin);
  finGroup.position.copy(TRACK.pointAt(0, 0, 0.045));
  finGroup.rotation.y = Math.atan2(TRACK.samples[0].tan.x, TRACK.samples[0].tan.z);
  group.add(finGroup);

  // --- painted start-grid slots ---
  const slotTex = makeCanvas(128, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(245,245,242,0.95)'; g.lineWidth = 9;
    g.strokeRect(5, 5, w - 10, h - 10);
  });
  const slotMat = new THREE.MeshStandardMaterial({ map: slotTex, transparent: true, roughness: 0.8 });
  for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) {
    const s = -9 - r * 6.8, lat = c ? 2.9 : -2.9;
    const slot = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 5.6), slotMat);
    slot.rotation.x = -Math.PI / 2;
    const sm = TRACK.sampleAt(s);
    slot.position.copy(sm.pos).addScaledVector(sm.nor, lat).setY(0.04);
    slot.rotation.z = -Math.atan2(sm.tan.x, sm.tan.z);
    group.add(slot);
  }

  // --- boost pads: glowing cyan chevron plates on the racing line ---
  const padTex = makeCanvas(128, 128, (g, w, h) => {
    g.fillStyle = '#062a38'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#37e0ff'; g.lineWidth = 10;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#37e0ff';
    [0.22, 0.52, 0.82].forEach(fy => {
      g.beginPath();
      g.moveTo(w * 0.25, h * fy); g.lineTo(w * 0.5, h * fy - 16); g.lineTo(w * 0.75, h * fy);
      g.lineTo(w * 0.75, h * fy + 11); g.lineTo(w * 0.5, h * fy - 5); g.lineTo(w * 0.25, h * fy + 11);
      g.closePath(); g.fill();
    });
  });
  const padMat = new THREE.MeshStandardMaterial({
    map: padTex, emissive: 0x1899bb, emissiveIntensity: 0.85, emissiveMap: padTex, roughness: 0.4
  });
  TRACK.boostPads.forEach(p => {
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 9), padMat);
    pad.rotation.x = -Math.PI / 2;
    const sm = TRACK.sampleAt(p.s);
    pad.position.copy(sm.pos).addScaledVector(sm.nor, p.lat).setY(0.045);
    pad.rotation.z = -Math.atan2(sm.tan.x, sm.tan.z);
    group.add(pad);
  });

  // --- shortcut aprons: paved cut surfaces across the two hairpins ---
  const cutTex = makeCanvas(256, 256, (g, w, h) => {
    g.fillStyle = '#4a4238'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i++) {
      g.fillStyle = Math.random() > 0.5 ? 'rgba(255,240,200,0.07)' : 'rgba(0,0,0,0.15)';
      g.fillRect(Math.random() * w, Math.random() * h, 3, 3);
    }
  });
  cutTex.wrapS = cutTex.wrapT = THREE.RepeatWrapping;
  const cutMat = new THREE.MeshStandardMaterial({ map: cutTex, roughness: 1 });
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xff7f2a, roughness: 0.7 });
  const coneWhite = new THREE.MeshStandardMaterial({ color: 0xf5f5f2, roughness: 0.7 });
  TRACK.shortcuts.forEach(sc => {
    const A = TRACK.sampleAt(sc.s0).pos, B = TRACK.sampleAt(sc.s1).pos;
    const verts = [], uvs = [], idx = [];
    const M = 14;
    for (let k = 0; k <= M; k++) {
      const f = k / M;
      const arc = TRACK.pointAt(sc.s0 + (sc.s1 - sc.s0) * f, sc.side * 1.2, 0.03);
      const chord = A.clone().lerp(B, f);
      const sm = TRACK.sampleAt(sc.s0 + (sc.s1 - sc.s0) * f);
      chord.addScaledVector(sm.nor, sc.side * 1.2);
      chord.y = 0.03;
      verts.push(arc.x, arc.y, arc.z, chord.x, chord.y, chord.z);
      uvs.push(0, f * 4, 1, f * 4);
      if (k > 0) { const a = (k - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const apron = new THREE.Mesh(geo, cutMat);
    apron.receiveShadow = true;
    group.add(apron);
    // cones along the chord edge + chevron boards at both ends
    for (let k = 1; k < M; k += 2) {
      const f = k / M;
      const p = A.clone().lerp(B, f);
      const sm = TRACK.sampleAt(sc.s0 + (sc.s1 - sc.s0) * f);
      p.addScaledVector(sm.nor, sc.side * 1.6);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.85, 10), coneMat);
      cone.position.set(p.x, 0.43, p.z);
      cone.castShadow = true;
      group.add(cone);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.26, 0.2, 10), coneWhite);
      band.position.set(p.x, 0.5, p.z);
      group.add(band);
    }
    [sc.s0 + 4, sc.s1 - 4].forEach((s, bi2) => {
      const boardTex = makeCanvas(256, 128, (g, w, h) => {
        g.fillStyle = '#10131a'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#ffd23f';
        for (let i = 0; i < 3; i++) {
          const x = 30 + i * 62;
          g.beginPath();
          g.moveTo(x, 24); g.lineTo(x + 38, 64); g.lineTo(x, 104); g.lineTo(x, 78); g.lineTo(x + 16, 64); g.lineTo(x, 50);
          g.closePath(); g.fill();
        }
        g.font = '800 30px Arial'; g.textAlign = 'center';
        g.fillText('SHORTCUT', w / 2, 122);
      });
      const board = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.3),
        new THREE.MeshStandardMaterial({ map: boardTex, side: THREE.DoubleSide, roughness: 0.7 }));
      const sm = TRACK.sampleAt(s);
      const p = sm.pos.clone().addScaledVector(sm.nor, sc.side * 12.6);
      board.position.set(p.x, 1.7, p.z);
      board.rotation.y = Math.atan2(sm.tan.x, sm.tan.z) + Math.PI; // face the approaching driver
      group.add(board);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.6, 6),
        new THREE.MeshStandardMaterial({ color: 0x39434f, roughness: 0.6 }));
      post.position.set(p.x, 0.8, p.z);
      group.add(post);
    });
  });

  scene.add(group);
  return group;
}

// Start/finish gantry: truss towers, banner, festival flags.
function buildGantry(scene) {
  const g = new THREE.Group();
  const sm = TRACK.sampleAt(0);
  const origin = sm.pos.clone();
  const yaw = Math.atan2(sm.tan.x, sm.tan.z);
  const steel = new THREE.MeshStandardMaterial({ color: 0x2b3440, roughness: 0.45, metalness: 0.7 });
  const accent = new THREE.MeshStandardMaterial({ color: 0xff2e88, roughness: 0.5 });

  [-1, 1].forEach(side => {
    const tower = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 8.6, 1.1), steel);
    base.position.y = 4.3; base.castShadow = true;
    tower.add(base);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.3, 3.2, 0.3), accent);
    panel.position.set(0, 5.6, side * 0.4);
    tower.add(panel);
    tower.position.copy(origin).addScaledVector(sm.nor, side * (TRACK.halfWidth + 2.2));
    g.add(tower);
  });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(TRACK.halfWidth * 2 + 5.4, 1.0, 1.0), steel);
  beam.castShadow = true;
  const beamGroup = new THREE.Group();
  beamGroup.position.copy(origin);
  beamGroup.rotation.y = yaw;
  beam.position.set(0, 8.4, 0);
  beamGroup.add(beam);

  const bannerTex = makeCanvas(1024, 160, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#00c2ff'); grad.addColorStop(0.5, '#ff2e88'); grad.addColorStop(1, '#ffd23f');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    for (let x = 0; x < w; x += 32) { ctx.fillRect(x, 0, 16, 14); ctx.fillRect(x + 16, h - 14, 16, 14); }
    ctx.font = 'italic 800 84px Arial';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeText('HORIZON FESTIVAL', w / 2, h / 2 + 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('HORIZON FESTIVAL', w / 2, h / 2 + 4);
  });
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(TRACK.halfWidth * 2 + 4.6, 2.3),
    new THREE.MeshStandardMaterial({ map: bannerTex, side: THREE.DoubleSide, roughness: 0.7 })
  );
  banner.position.set(0, 6.9, 0);
  banner.rotation.y = Math.PI; // textured face toward the grid, so the name reads correctly
  beamGroup.add(banner);
  scene.add(beamGroup);
  scene.add(g);
  return g;
}
