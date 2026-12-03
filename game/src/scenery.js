// scenery.js - the festival world around the circuit: gradient sky with a
// glaring sun, drifting clouds, the east-coast sea, dunes, jungle, a pastel
// old town, a volcano on the horizon, grandstand with a colourful crowd,
// tents, flags, floodlights and hot-air balloons. Returns an update(dt)
// that keeps balloons bobbing, clouds drifting and flags waving.

function buildScenery(scene) {
  const world = new THREE.Group();
  const movers = { clouds: [], balloons: [], flags: [] };

  // --- sky dome: vertical gradient shader ---
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1600, 24, 14),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color(0x1f6fe0) },
        mid: { value: new THREE.Color(0x63b8ff) },
        low: { value: new THREE.Color(0xd9f2ff) }
      },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 low; varying vec3 vP;' +
        'void main(){ float h = normalize(vP).y; vec3 c = h > 0.18 ? mix(mid, top, smoothstep(0.18, 0.75, h)) : mix(low, mid, smoothstep(-0.06, 0.18, h));' +
        ' gl_FragColor = vec4(c, 1.0); }'
    })
  );
  world.add(sky);
  scene.fog = new THREE.Fog(0xcfe6f7, 300, 1600);

  // --- sun glare sprite + key light comes from game.js ---
  const sunTex = makeCanvas(256, 256, (g, w, h) => {
    const r = w / 2;
    const grad = g.createRadialGradient(r, r, 8, r, r, r);
    grad.addColorStop(0, 'rgba(255,252,230,1)');
    grad.addColorStop(0.25, 'rgba(255,236,170,0.85)');
    grad.addColorStop(1, 'rgba(255,236,170,0)');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
  });
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  sun.position.set(620, 520, -880);
  sun.scale.setScalar(620);
  world.add(sun);

  // --- clouds: soft flattened clusters ---
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 15; i++) {
    const cl = new THREE.Group();
    const puffs = 3 + Math.floor(Math.random() * 3);
    for (let j = 0; j < puffs; j++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(14 + Math.random() * 16, 10, 8), cloudMat);
      s.position.set(j * 16 - puffs * 8 + Math.random() * 6, Math.random() * 4, Math.random() * 10 - 5);
      s.scale.y = 0.42;
      cl.add(s);
    }
    const ang = Math.random() * Math.PI * 2, rad = 380 + Math.random() * 620;
    cl.position.set(Math.cos(ang) * rad, 150 + Math.random() * 130, Math.sin(ang) * rad);
    world.add(cl);
    movers.clouds.push({ g: cl, v: 1.2 + Math.random() * 1.6 });
  }

  // --- ground: textured grass (canvas noise, tiled) so it is not one flat colour ---
  const grassTex = makeCanvas(256, 256, (g, w, h) => {
    g.fillStyle = '#477c2a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) {
      const shades = ['rgba(30,80,20,0.25)', 'rgba(120,180,70,0.20)', 'rgba(90,150,50,0.22)', 'rgba(60,110,35,0.25)'];
      g.fillStyle = shades[i % 4];
      g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 5, 2 + Math.random() * 3);
    }
  });
  grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
  grassTex.repeat.set(46, 46);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(1500, 48),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05;
  ground.receiveShadow = true;
  world.add(ground);
  const patchCols = [0x2f6120, 0x3a7029, 0x447c2e, 0x2a5c1d];
  for (let i = 0; i < 22; i++) {
    const p = new THREE.Mesh(new THREE.CircleGeometry(18 + Math.random() * 34, 18),
      new THREE.MeshStandardMaterial({ color: patchCols[i % 4], roughness: 1 }));
    p.rotation.x = -Math.PI / 2;
    const ang = Math.random() * Math.PI * 2, rad = 90 + Math.random() * 620;
    p.position.set(Math.cos(ang) * rad, 0.005 + i * 0.0007, Math.sin(ang) * rad);
    p.receiveShadow = true;
    world.add(p);
  }
  // sand patches only on the coast side
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(new THREE.CircleGeometry(30 + Math.random() * 42, 18),
      new THREE.MeshStandardMaterial({ color: 0xd9c07a, roughness: 1 }));
    p.rotation.x = -Math.PI / 2;
    p.position.set(255 + Math.random() * 130, 0.012 + i * 0.0007, -300 + Math.random() * 480);
    p.receiveShadow = true;
    world.add(p);
  }

  // --- the sea, east of the coast section, plus its beach ---
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(620, 1150),
    new THREE.MeshPhongMaterial({ color: 0x1595c4, shininess: 160, specular: 0xbfefff }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(640, 0.06, -30);
  world.add(sea);
  const beach = new THREE.Mesh(new THREE.PlaneGeometry(120, 1150),
    new THREE.MeshStandardMaterial({ color: 0xe6cd8d, roughness: 1 }));
  beach.rotation.x = -Math.PI / 2;
  beach.position.set(345, 0.03, -30);
  beach.receiveShadow = true;
  world.add(beach);
  // dunes between beach and track
  const duneMat = new THREE.MeshStandardMaterial({ color: 0xdfc384, roughness: 1, flatShading: true });
  for (let i = 0; i < 9; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(16 + Math.random() * 22, 10, 7), duneMat);
    d.scale.y = 0.30;
    d.position.set(300 + Math.random() * 40, 0, -260 + i * 62 + Math.random() * 22);
    d.castShadow = true;
    world.add(d);
  }

  // --- volcano + mountain ring: jittered cones with rock-to-snow vertex colours ---
  function craggyPeak(r, h, seg, colLow, colHigh, snowAt, seed) {
    const geo = new THREE.ConeGeometry(r, h, seg, 7);
    const posA = geo.attributes.position;
    const cols = [];
    const cL = new THREE.Color(colLow), cH = new THREE.Color(colHigh), cS = new THREE.Color(0xf2f6fa), cG = new THREE.Color(0x51683c);
    const v = new THREE.Vector3();
    for (let i = 0; i < posA.count; i++) {
      v.fromBufferAttribute(posA, i);
      const ang = Math.atan2(v.z, v.x);
      const f0 = THREE.MathUtils.clamp((v.y + h / 2) / h, 0, 1);
      const n = Math.sin(ang * 3 + seed) * 0.5 + Math.sin(ang * 7 + seed * 2.7) * 0.3 + Math.sin(ang * 13 + seed * 5.1) * 0.2
        + Math.sin(ang * 23 + seed * 9.3 + f0 * 6.0) * 0.22 + Math.sin(f0 * 17 + seed * 3.0) * 0.18;
      const rad = Math.hypot(v.x, v.z);
      if (rad > 1) { const k = 1 + n * 0.30 * (1 - f0 * 0.45); v.x *= k; v.z *= k; v.y += n * h * 0.035; }
      posA.setXYZ(i, v.x, v.y, v.z);
      const f = THREE.MathUtils.clamp((v.y + h / 2) / h, 0, 1);
      let c;
      if (f > snowAt) c = cS.clone().lerp(cH, THREE.MathUtils.clamp((1 - f) / (1 - snowAt), 0, 1) * 0.35);
      else if (f < 0.22) c = cG.clone().lerp(cL, f / 0.22);
      else c = cL.clone().lerp(cH, (f - 0.22) / (snowAt - 0.22));
      // darken crevices by noise so the rock reads modelled, not airbrushed
      const shade = 0.82 + 0.18 * (0.5 + 0.5 * Math.sin(ang * 23 + seed * 9.3 + f0 * 6.0));
      cols.push(c.r * shade, c.g * shade, c.b * shade);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, fog: false }));
  }
  const volcano = craggyPeak(215, 305, 30, 0x5f4630, 0x8a6c4c, 0.78, 2.3);
  volcano.position.set(-480, 148, 400);
  world.add(volcano);
  const smokeTex = makeCanvas(128, 128, (g, w, h) => {
    const r = w / 2, grad = g.createRadialGradient(r, r, 4, r, r, r);
    grad.addColorStop(0, 'rgba(240,240,240,0.75)');
    grad.addColorStop(1, 'rgba(240,240,240,0)');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
  });
  for (let i = 0; i < 3; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0.5, depthWrite: false }));
    sp.position.set(-480 + i * 22 - 20, 330 + i * 26, 400 + i * 8);
    sp.scale.setScalar(60 + i * 30);
    world.add(sp);
  }
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * Math.PI * 2 + 0.35;
    if (Math.cos(ang) > 0.55) continue; // keep the sea horizon open
    const mh = 105 + Math.random() * 95;
    const m = craggyPeak(200 + Math.random() * 170, mh, 26, 0x35424f, 0x5b7189, 0.78, i * 1.7 + 1);
    m.position.set(Math.cos(ang) * 950, mh / 2 - 8, Math.sin(ang) * 950);
    m.rotation.y = Math.random() * 3;
    world.add(m);
    const m2 = craggyPeak(130 + Math.random() * 90, mh * 0.62, 24, 0x35424f, 0x5b7189, 0.84, i * 2.9 + 4);
    m2.position.set(Math.cos(ang) * 950 + 120, mh * 0.31 - 8, Math.sin(ang) * 950 + 60);
    world.add(m2);
  }

  // --- trees: instanced trunks + canopies, dense in the jungle zone ---
  const trunkGeo = new THREE.CylinderGeometry(0.20, 0.36, 1.9, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6d4a2f, roughness: 1 });
  const canGeo = new THREE.IcosahedronGeometry(1.9, 1);
  const canMat = new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true });
  const treeSpots = [];
  function scatter(u0, u1, count, latMin, latMax) {
    for (let i = 0; i < count; i++) {
      const u = u0 + Math.random() * (u1 - u0);
      const sm = TRACK.sampleAt(u * TRACK.length);
      const side = Math.random() > 0.5 ? 1 : -1;
      const lat = side * (latMin + Math.random() * (latMax - latMin));
      treeSpots.push({ p: sm.pos.clone().addScaledVector(sm.nor, lat), palm: u > 0.10 && u < 0.30, s: 0.8 + Math.random() * 0.9 });
    }
  }
  scatter(0.30, 0.55, 150, 13, 46);   // jungle
  scatter(0.10, 0.30, 46, 14, 34);    // coast palms
  scatter(0.55, 1.00, 60, 15, 52);    // the rest, sparse
  scatter(0.00, 0.10, 18, 16, 40);
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpots.length);
  const canopies = new THREE.InstancedMesh(canGeo, canMat, treeSpots.length);
  const canopies2 = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.25, 1), canMat, treeSpots.length);
  const canopies3 = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.95, 1), canMat, treeSpots.length);
  const dummy = new THREE.Object3D();
  const greens = [new THREE.Color(0x2e8b3a), new THREE.Color(0x3fa34d), new THREE.Color(0x57a639), new THREE.Color(0x1f7a4d), new THREE.Color(0xd98e32)];
  treeSpots.forEach((t, i) => {
    dummy.position.copy(t.p).setY(0.9 * t.s);
    dummy.scale.setScalar(t.s);
    dummy.rotation.set(t.palm ? 0.16 : 0, Math.random() * 3, t.palm ? 0.1 : 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.y = (1.8 + 1.5) * t.s;
    dummy.scale.set(t.s * (t.palm ? 1.25 : 1), t.s * (t.palm ? 0.55 : 1.05), t.s * (t.palm ? 1.25 : 1));
    dummy.updateMatrix();
    canopies.setMatrixAt(i, dummy.matrix);
    canopies.setColorAt(i, greens[i % greens.length]);
    // second, offset blob so the canopy reads layered, not a single ball
    dummy.position.x += 0.8 * t.s; dummy.position.y += 0.9 * t.s; dummy.position.z += 0.4 * t.s;
    dummy.scale.setScalar(t.s * (t.palm ? 1.1 : 0.9));
    dummy.updateMatrix();
    canopies2.setMatrixAt(i, dummy.matrix);
    canopies2.setColorAt(i, greens[(i + 2) % greens.length]);
    // third, higher crown blob: a tree silhouette, not a lollipop
    dummy.position.x -= 1.3 * t.s; dummy.position.y += 0.8 * t.s; dummy.position.z -= 0.7 * t.s;
    dummy.scale.set(t.s * 0.85, t.s * (t.palm ? 0.5 : 0.95), t.s * 0.85);
    dummy.updateMatrix();
    canopies3.setMatrixAt(i, dummy.matrix);
    canopies3.setColorAt(i, greens[(i + 1) % greens.length]);
  });
  trunks.castShadow = canopies.castShadow = canopies2.castShadow = canopies3.castShadow = true;
  world.add(trunks, canopies, canopies2, canopies3);

  // --- old town: pastel houses outside the town sector ---
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x8a4b38, roughness: 0.9 });
  const houseCols = [0xffd9a0, 0xffb3ba, 0xbaffc9, 0xbae1ff, 0xffffba, 0xe3baff, 0xffc48f];
  for (let i = 0; i < 18; i++) {
    const u = 0.56 + Math.random() * 0.17;
    const sm = TRACK.sampleAt(u * TRACK.length);
    const lat = -(19 + Math.random() * 30);
    const p = sm.pos.clone().addScaledVector(sm.nor, lat);
    const w = 8 + Math.random() * 7, hgt = 5 + Math.random() * 6, d = 7 + Math.random() * 5;
    const house = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d),
      new THREE.MeshStandardMaterial({ color: houseCols[i % houseCols.length], roughness: 0.85 }));
    house.position.set(p.x, hgt / 2, p.z);
    house.rotation.y = Math.atan2(sm.tan.x, sm.tan.z);
    house.castShadow = house.receiveShadow = true;
    world.add(house);
    // gabled roof: a triangular prism with an overhang, not a flat slab
    const tri = new THREE.Shape();
    tri.moveTo(-(w / 2 + 0.8), 0); tri.lineTo(w / 2 + 0.8, 0); tri.lineTo(0, 2.1); tri.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(tri, { depth: d + 1.2, bevelEnabled: false });
    roofGeo.translate(0, 0, -(d + 1.2) / 2);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(p.x, hgt, p.z);
    roof.rotation.y = house.rotation.y + Math.PI / 2;
    roof.castShadow = true;
    world.add(roof);
    // lit windows on the track-facing side
    const winMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffdf8a, emissiveIntensity: 0.5, roughness: 0.4 });
    const fwd = new THREE.Vector3(Math.sin(house.rotation.y), 0, Math.cos(house.rotation.y));
    [-w / 4, w / 4].forEach(off => {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.4), winMat);
      const side = new THREE.Vector3(fwd.z, 0, -fwd.x);
      win.position.set(p.x + side.x * off + fwd.x * (d / 2 + 0.03), hgt * 0.55, p.z + side.z * off + fwd.z * (d / 2 + 0.03));
      win.rotation.y = house.rotation.y;
      world.add(win);
    });
  }

  // --- festival zone near the start: grandstand, tents, floodlights, flags ---
  const fest = TRACK.sampleAt(TRACK.length * 0.015);
  const gsPos = fest.pos.clone().addScaledVector(fest.nor, -30);
  const gsYaw = Math.atan2(fest.tan.x, fest.tan.z);
  const stand = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xe8ecf2, roughness: 0.6 });
  const seatCols = [0xff2e88, 0x00c2ff, 0xffd23f, 0x2ed573, 0xff7f50];
  for (let r = 0; r < 5; r++) {
    const row = new THREE.Mesh(new THREE.BoxGeometry(64, 1.1, 2.6), frameMat);
    row.position.set(0, 1 + r * 1.15, -r * 2.6);
    row.castShadow = row.receiveShadow = true;
    stand.add(row);
    // coloured seat band + backrest strip so the rows read as seating
    const seat = new THREE.Mesh(new THREE.BoxGeometry(63, 0.32, 0.9),
      new THREE.MeshStandardMaterial({ color: seatCols[r % seatCols.length], roughness: 0.7 }));
    seat.position.set(0, 1.72 + r * 1.15, -r * 2.6 - 0.55);
    stand.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(63, 0.55, 0.14),
      new THREE.MeshStandardMaterial({ color: seatCols[r % seatCols.length], roughness: 0.7 }));
    back.position.set(0, 2.05 + r * 1.15, -r * 2.6 - 1.05);
    stand.add(back);
  }
  // safety railing along the top row and the front edge
  const railMat = new THREE.MeshStandardMaterial({ color: 0xb9c3cd, roughness: 0.3, metalness: 0.9 });
  [0.0, -12.6].forEach(z => {
    const yBase = z === 0 ? 1.55 : 6.3;
    [0.5, 1.0].forEach(dy => {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 64, 6), railMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, yBase + dy, z + 0.9);
      stand.add(bar);
    });
    for (let x = -31; x <= 31; x += 6.2) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.0, 6), railMat);
      post.position.set(x, yBase + 0.5, z + 0.9);
      stand.add(post);
    }
  });
  // side stairs: stepped blocks at both ends
  [-34.5, 34.5].forEach(x => {
    for (let sIdx = 0; sIdx < 6; sIdx++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.55, 1.6), frameMat);
      step.position.set(x, 0.3 + sIdx * 0.95, -sIdx * 2.1 + 1.5);
      step.castShadow = true;
      stand.add(step);
    }
  });
  const crowdGeo = new THREE.BoxGeometry(0.85, 1.05, 0.6);
  const crowd = new THREE.InstancedMesh(crowdGeo, new THREE.MeshStandardMaterial({ roughness: 0.9 }), 420);
  const crowdCols = [0xff4757, 0x00c2ff, 0xffd23f, 0x2ed573, 0xff6b81, 0xffffff, 0xffa502, 0xa55eea].map(c => new THREE.Color(c));
  let ci = 0;
  for (let r = 0; r < 5; r++) {
    for (let x = -30; x <= 30; x += 1.45) {
      if (Math.random() < 0.18) continue;
      dummy.position.set(x + Math.random() * 0.4, 1.9 + r * 1.15, -r * 2.6);
      dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(0.9 + Math.random() * 0.25);
      dummy.updateMatrix();
      crowd.setMatrixAt(ci, dummy.matrix);
      crowd.setColorAt(ci, crowdCols[ci % crowdCols.length]);
      ci++;
    }
  }
  crowd.count = ci;
  stand.add(crowd);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(68, 0.5, 17),
    new THREE.MeshStandardMaterial({ color: 0xff2e88, roughness: 0.55 }));
  roof.position.set(0, 10.5, -5);
  roof.castShadow = true;
  stand.add(roof);
  [-30, -10, 10, 30].forEach(x => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 10.5, 8), frameMat);
    pole.position.set(x, 5.2, -11);
    stand.add(pole);
  });
  stand.position.copy(gsPos);
  stand.rotation.y = gsYaw - Math.PI / 2; // width along the track, rows stepping away from it
  world.add(stand);

  // tents in the infield, each signed for a racing club
  const tentCols = [0xff2e88, 0x00c2ff, 0xffd23f, 0x2ed573, 0xff7f50];
  const clubNames = ['APEX RACING CLUB', 'COAST RIDERS', 'JUNGLE GP CLUB', 'VOLCANO MOTORS', 'FESTIVAL ACES', 'APEX RACING CLUB', 'COAST RIDERS', 'JUNGLE GP CLUB', 'VOLCANO MOTORS', 'FESTIVAL ACES', 'APEX RACING CLUB'];
  for (let i = 0; i < 11; i++) {
    const u = 0.012 + Math.random() * 0.075;
    const sm = TRACK.sampleAt(u * TRACK.length);
    const p = sm.pos.clone().addScaledVector(sm.nor, 36 + Math.random() * 22);
    const tent = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 2.2, 10),
      new THREE.MeshStandardMaterial({ color: 0xf6f2e8, roughness: 0.9 }));
    wall.position.y = 1.1; wall.castShadow = true;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(4.1, 2.6, 20),
      new THREE.MeshStandardMaterial({ color: tentCols[i % tentCols.length], roughness: 0.7 }));
    cone.position.y = 3.5; cone.castShadow = true;
    tent.add(wall, cone);
    const signTex = makeCanvas(512, 80, (g, w, h) => {
      g.fillStyle = '#10131a'; g.fillRect(0, 0, w, h);
      g.font = '800 44px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#ffd23f';
      g.fillText(clubNames[i], w / 2, h / 2 + 2);
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.0),
      new THREE.MeshStandardMaterial({ map: signTex, side: THREE.DoubleSide, roughness: 0.7 }));
    sign.position.set(3.45, 2.4, 0);
    sign.rotation.y = Math.PI / 2; // face the track (local +X maps to -nor)
    tent.add(sign);
    tent.position.copy(p);
    tent.rotation.y = Math.atan2(sm.tan.x, sm.tan.z);
    world.add(tent);
  }

  // floodlights at the festival end
  for (let i = 0; i < 4; i++) {
    const u = 0.01 + i * 0.025;
    const sm = TRACK.sampleAt(u * TRACK.length);
    const side = i % 2 ? 1 : -1;
    const p = sm.pos.clone().addScaledVector(sm.nor, side * 15);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 15, 8),
      new THREE.MeshStandardMaterial({ color: 0x39434f, roughness: 0.5, metalness: 0.6 }));
    pole.position.set(p.x, 7.5, p.z);
    pole.castShadow = true;
    world.add(pole);
    const head = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 0.4),
      new THREE.MeshStandardMaterial({ color: 0x222a33, emissive: 0xfff2c0, emissiveIntensity: 0.9 }));
    head.position.set(p.x, 15.2, p.z);
    head.lookAt(0, 0, 0);
    world.add(head);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, color: 0xfff2c0, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.position.set(p.x, 15.2, p.z);
    glow.scale.setScalar(13);
    world.add(glow);
  }

  // flags along the start straight
  const flagCols = [0xff2e88, 0x00c2ff, 0xffd23f, 0x2ed573, 0xff7f50, 0xa55eea];
  for (let i = 0; i < 12; i++) {
    const u = 0.002 + i * 0.008;
    const sm = TRACK.sampleAt(u * TRACK.length);
    const side = i % 2 ? 1 : -1;
    const p = sm.pos.clone().addScaledVector(sm.nor, side * 12.5);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 6.4, 6),
      new THREE.MeshStandardMaterial({ color: 0xd7dde5, roughness: 0.4, metalness: 0.7 }));
    pole.position.set(p.x, 3.2, p.z);
    world.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.25),
      new THREE.MeshStandardMaterial({ color: flagCols[i % flagCols.length], side: THREE.DoubleSide, roughness: 0.8 }));
    flag.position.set(p.x + side * 1.0, 5.6, p.z);
    world.add(flag);
    movers.flags.push({ m: flag, ph: i * 0.7 });
  }

  // --- hot-air balloons ---
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Group();
    const hueCols = [[0xff4757, 0xffd23f], [0x00c2ff, 0xffffff], [0xff2e88, 0xffa502], [0x2ed573, 0xeccc68], [0xa55eea, 0xff6b81], [0xff7f50, 0x00c2ff]][i];
    const stripeTex = makeCanvas(128, 128, (g, w, h) => {
      for (let x = 0; x < 8; x++) {
        g.fillStyle = x % 2 ? '#' + hueCols[0].toString(16).padStart(6, '0') : '#' + hueCols[1].toString(16).padStart(6, '0');
        g.fillRect(x * w / 8, 0, w / 8, h);
      }
    });
    const env = new THREE.Mesh(new THREE.SphereGeometry(7.5, 18, 14),
      new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.55 }));
    env.scale.y = 1.15;
    b.add(env);
    const basket = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, 1.7),
      new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 1 }));
    basket.position.y = -10.4;
    b.add(basket);
    const spots = [[190, 96, -330], [-260, 120, -190], [330, 84, 190], [-90, 108, 330], [60, 130, -60], [-420, 96, 90]];
    b.position.set(spots[i][0], spots[i][1], spots[i][2]);
    world.add(b);
    movers.balloons.push({ g: b, y0: spots[i][1], ph: i * 1.1 });
  }

  // rocks near the volcano sector
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8d8578, roughness: 1, flatShading: true });
  for (let i = 0; i < 22; i++) {
    const u = 0.74 + Math.random() * 0.24;
    const sm = TRACK.sampleAt(u * TRACK.length);
    const side = Math.random() > 0.5 ? 1 : -1;
    const p = sm.pos.clone().addScaledVector(sm.nor, side * (14 + Math.random() * 30));
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8 + Math.random() * 1.8, 0), rockMat);
    r.position.set(p.x, 0.6, p.z);
    r.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    r.castShadow = true;
    world.add(r);
  }

  // ================= VENUE: pit lane, TV tower, fuel station, people =================
  movers.people = [];
  function signTexture(text, bg, fg, sub) {
    return makeCanvas(512, 128, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.font = '800 ' + (sub ? 52 : 64) + 'px Arial';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = fg;
      g.fillText(text, w / 2, sub ? 42 : h / 2 + 2);
      if (sub) { g.font = '700 34px Arial'; g.fillText(sub, w / 2, 94); }
    });
  }
  function signBoard(text, bg, fg, wdt, hgt, sub) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(wdt, hgt),
      new THREE.MeshStandardMaterial({ map: signTexture(text, bg, fg, sub), side: THREE.DoubleSide, roughness: 0.65 }));
    m.castShadow = true;
    return m;
  }
  function place(obj, s, lat, y, faceTrack) {
    const sm = TRACK.sampleAt(s);
    obj.position.copy(sm.pos).addScaledVector(sm.nor, lat).setY(y || 0);
    if (faceTrack !== false) obj.rotation.y = Math.atan2(sm.tan.x, sm.tan.z);
    return obj;
  }
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x39434f, roughness: 0.5, metalness: 0.6 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 0.6 });

  // --- animated people: cheerleaders, pit crew, trackside fans ---
  const skinTones = [0xf2c79b, 0xc98d5e, 0x8a5a33, 0xffe0bd];
  function makePerson(torsoCol, opt) {
    opt = opt || {};
    const g = new THREE.Group();
    const pants = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 0.52, 10),
      new THREE.MeshStandardMaterial({ color: opt.pants || 0x232a33, roughness: 0.9 }));
    pants.position.y = 0.26;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.27, 0.62, 12),
      new THREE.MeshStandardMaterial({ color: torsoCol, roughness: 0.85 }));
    torso.position.y = 0.83; torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 12),
      new THREE.MeshStandardMaterial({ color: skinTones[Math.floor(Math.random() * 4)], roughness: 0.7 }));
    head.position.y = 1.30;
    g.add(pants, torso, head);
    if (opt.cap) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.36),
        new THREE.MeshStandardMaterial({ color: torsoCol, roughness: 0.8 }));
      cap.position.y = 1.44;
      g.add(cap);
    }
    const armMat = new THREE.MeshStandardMaterial({ color: torsoCol, roughness: 0.85 });
    function arm(side) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.32, 1.08, 0);
      const a = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.56, 8), armMat);
      a.position.y = -0.24;
      pivot.add(a);
      if (opt.pom) {
        const pom = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6),
          new THREE.MeshStandardMaterial({ color: opt.pom, roughness: 1 }));
        pom.position.y = -0.55;
        pivot.add(pom);
      }
      g.add(pivot);
      return pivot;
    }
    const armL = arm(-1), armR = arm(1);
    world.add(g);
    movers.people.push({ g, armL, armR, mode: opt.mode || 'fan', ph: Math.random() * 6.28 });
    return g;
  }
  // cheerleaders flanking the start line, pom-poms up
  const cheerCols = [0xff2e88, 0x00c2ff, 0xffd23f, 0x2ed573];
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1;
    const p = makePerson(cheerCols[i % 4], { mode: 'cheer', pom: 0xffffff, pants: 0xf5f5f2 });
    place(p, -10 + Math.floor(i / 2) * 7, side * 11.0, 0);
    p.rotation.y += side > 0 ? Math.PI : 0;
  }
  // trackside fans on the coast and at the jungle hairpin
  [[0.17, -12.6], [0.20, -12.6], [0.23, -12.6], [0.42, 12.6], [0.44, 12.6], [0.62, -12.6]].forEach((spot, i) => {
    const p = makePerson(cheerCols[(i + 1) % 4], { mode: 'fan' });
    place(p, spot[0] * TRACK.length, spot[1], 0);
  });

  // --- pit lane along the start straight (infield side) ---
  const pitTeamCols = [0xff2e88, 0x00c2ff, 0xffd23f, 0x2ed573, 0xff7f50, 0xa55eea];
  const pitTeamNames = ['APEX', 'COAST', 'JUNGLE', 'VOLCANO', 'FESTIVAL', 'ACES'];
  // pit wall between track and lane
  for (let s = -78; s <= 26; s += 8) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.0, 8.2), whiteMat);
    seg.castShadow = seg.receiveShadow = true;
    place(seg, s, 11.9, 0.5);
    world.add(seg);
  }
  const pitSign = signBoard('PIT LANE', '#10131a', '#ffd23f', 9, 2.2, 'PITS OPEN');
  place(pitSign, -82, 15, 3.4);
  pitSign.rotation.y += Math.PI; // face the approaching drivers
  world.add(pitSign);
  [-86, -78].forEach(s => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.4, 8), steelMat);
    place(post, s, 15, 1.7);
    world.add(post);
  });
  // painted pit boxes on the lane surface
  const boxTex = makeCanvas(128, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 8;
    g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = 'rgba(255,210,63,0.9)';
    g.fillRect(4, 4, w - 8, 14);
  });
  for (let i = 0; i < 6; i++) {
    const s = -64 + i * 15;
    const paintBox = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 10.5),
      new THREE.MeshStandardMaterial({ map: boxTex, transparent: true, roughness: 0.9 }));
    paintBox.rotation.x = -Math.PI / 2;
    const smB = TRACK.sampleAt(s);
    paintBox.position.copy(smB.pos).addScaledVector(smB.nor, 15.2).setY(0.035);
    paintBox.rotation.z = -Math.atan2(smB.tan.x, smB.tan.z);
    world.add(paintBox);
    // stall canopy + fascia sign
    const stall = new THREE.Group();
    const roofM = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.25, 6.5),
      new THREE.MeshStandardMaterial({ color: pitTeamCols[i], roughness: 0.55 }));
    roofM.position.y = 3.3; roofM.castShadow = true;
    stall.add(roofM);
    [[-4.4, -2.9], [4.4, -2.9], [-4.4, 2.9], [4.4, 2.9]].forEach(c => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.3, 6), steelMat);
      post.position.set(c[0], 1.65, c[1]);
      stall.add(post);
    });
    const fascia = signBoard(pitTeamNames[i], '#10131a', '#ffffff', 6.2, 1.0, null);
    fascia.position.set(4.85, 2.75, 0);
    fascia.rotation.y = Math.PI / 2; // long side faces the track
    stall.add(fascia);
    // tool cabinet with drawer fronts
    const cabTex = makeCanvas(128, 128, (g, w, h) => {
      g.fillStyle = '#c22727'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,0.75)';
      for (let y = 14; y < h - 8; y += 22) g.fillRect(12, y, w - 24, 5);
      g.fillStyle = '#10131a'; g.fillRect(0, 0, w, 10);
    });
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.7, 0.6),
      new THREE.MeshStandardMaterial({ map: cabTex, roughness: 0.5 }));
    cab.position.set(-3.4, 0.85, 2.4); cab.castShadow = true;
    stall.add(cab);
    // tyre stacks: dark tori, one with a white wall ring
    for (let k = 0; k < 2; k++) {
      for (let j = 0; j < 3; j++) {
        const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.155, 8, 18),
          new THREE.MeshStandardMaterial({ color: j === 2 && k === 0 ? 0xd8d8d8 : 0x17191d, roughness: 0.95 }));
        tyre.rotation.x = Math.PI / 2;
        tyre.position.set(3.6 - k * 1.1, 0.17 + j * 0.31, 2.2);
        tyre.castShadow = true;
        stall.add(tyre);
      }
    }
    // fuel rig drum + hose reel
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 12),
      new THREE.MeshStandardMaterial({ color: 0x2b6cb0, roughness: 0.5, metalness: 0.4 }));
    drum.position.set(1.8, 0.55, 2.6);
    stall.add(drum);
    place(stall, s, 22.5, 0);
    world.add(stall);
    // two crew per stall, team colours + caps
    const c1 = makePerson(pitTeamCols[i], { mode: 'crew', cap: true });
    place(c1, s - 2.2, 19.6, 0);
    const c2 = makePerson(pitTeamCols[i], { mode: 'crew', cap: true });
    place(c2, s + 2.6, 20.8, 0);
    c2.rotation.y += 2.4;
  }

  // --- TV broadcast tower opposite the grandstand ---
  const tower = new THREE.Group();
  [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]].forEach(c => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 13, 8), steelMat);
    leg.position.set(c[0], 6.5, c[1]); leg.castShadow = true;
    tower.add(leg);
  });
  [3.2, 6.4, 9.6].forEach(y => {
    const ring = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.18, 3.7), steelMat);
    ring.position.y = y;
    tower.add(ring);
  });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.3, 5.4), steelMat);
  deck.position.y = 13.1; deck.castShadow = true;
  tower.add(deck);
  // cross braces between the legs + a railing ring on the deck
  [[-1.6, -1.6, 1.6, 1.6], [1.6, -1.6, -1.6, 1.6]].forEach(b => {
    const len = Math.hypot(b[2] - b[0], b[3] - b[1]);
    const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 13.6, 6), steelMat);
    brace.position.set((b[0] + b[2]) / 2, 6.5, (b[1] + b[3]) / 2);
    brace.rotation.z = Math.atan2(b[2] - b[0], 13) * 0.35;
    brace.rotation.y = Math.atan2(b[3] - b[1], b[2] - b[0]);
    tower.add(brace);
  });
  [[-2.6, -2.6, 5.2, 0], [2.6, -2.6, 0, 5.2], [2.6, 2.6, -5.2, 0], [-2.6, 2.6, 0, -5.2]].forEach(r => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(r[2]) || 0.07, 0.07, Math.abs(r[3]) || 0.07), steelMat);
    bar.position.set(r[0] + r[2] / 2, 14.05, r[1] + r[3] / 2);
    tower.add(bar);
    const bar2 = bar.clone(); bar2.position.y = 13.6;
    tower.add(bar2);
  });
  const booth = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.5, 3.4),
    new THREE.MeshStandardMaterial({ color: 0xe8ecf2, roughness: 0.5 }));
  booth.position.set(0, 14.5, 0.4); booth.castShadow = true;
  tower.add(booth);
  const boothGlass = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 3.0),
    new THREE.MeshPhysicalMaterial({ color: 0x101c2c, metalness: 0.9, roughness: 0.1 }));
  boothGlass.position.set(-2.32, 14.7, 0.4);
  tower.add(boothGlass);
  const tvSign = signBoard('TV', '#c22727', '#ffffff', 3.2, 1.0, 'LIVE');
  tvSign.position.set(-2.36, 16.2, 0.4);
  tvSign.rotation.y = -Math.PI / 2; // face the track
  tower.add(tvSign);
  // camera on a tripod on the deck + a small crane arm
  const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.4, 1.1), steelMat);
  camBody.position.set(-1.7, 14.3, -1.9);
  const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.5, 10), steelMat);
  camLens.rotation.x = Math.PI / 2;
  camLens.position.set(-1.7, 14.3, -2.6);
  const tripod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.3, 1.0, 6), steelMat);
  tripod.position.set(-1.7, 13.7, -1.9);
  tower.add(camBody, camLens, tripod);
  const craneBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, 1.1), steelMat);
  craneBase.position.set(2.0, 13.9, 1.6);
  const craneArm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 8.5), steelMat);
  craneArm.position.set(2.0, 16.4, -1.6);
  craneArm.rotation.x = 0.42;
  const craneCam = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.7), steelMat);
  craneCam.position.set(2.0, 18.1, -5.2);
  tower.add(craneBase, craneArm, craneCam);
  place(tower, 42, -20, 0);
  world.add(tower);

  // --- gas station by the pit exit ---
  const fuel = new THREE.Group();
  const slab = new THREE.Mesh(new THREE.BoxGeometry(17, 0.12, 12),
    new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.95 }));
  slab.position.y = 0.06; slab.receiveShadow = true;
  fuel.add(slab);
  const canTex = signTexture('APEX FUEL', '#c22727', '#ffffff', null);
  [[-5.8, -3.8], [5.8, -3.8], [-5.8, 3.8], [5.8, 3.8]].forEach(c => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 4.6, 8), whiteMat);
    col.position.set(c[0], 2.3, c[1]);
    fuel.add(col);
  });
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(14, 0.5, 9.5),
    new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 0.5 }));
  canopy.position.y = 4.85; canopy.castShadow = true;
  fuel.add(canopy);
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(14.1, 0.85, 9.6),
    new THREE.MeshStandardMaterial({ map: canTex, roughness: 0.5 }));
  fascia.position.y = 4.35;
  fuel.add(fascia);
  const pumpScreen = makeCanvas(64, 96, (g, w, h) => {
    g.fillStyle = '#f5f5f2'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#12303e'; g.fillRect(10, 12, w - 20, 30);
    g.fillStyle = '#c22727'; g.fillRect(10, 56, w - 20, 12);
  });
  [-3.6, 0, 3.6].forEach(x => {
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.35, 0.55),
      new THREE.MeshStandardMaterial({ map: pumpScreen, roughness: 0.5 }));
    pump.position.set(x, 0.68, 0);
    pump.castShadow = true;
    fuel.add(pump);
    const island = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 1.1), whiteMat);
    island.position.set(x, 0.07, 0);
    fuel.add(island);
  });
  const shop = new THREE.Mesh(new THREE.BoxGeometry(7.5, 3.1, 4.6),
    new THREE.MeshStandardMaterial({ color: 0xffe1a8, roughness: 0.8 }));
  shop.position.set(0, 1.55, 8.6); shop.castShadow = true;
  fuel.add(shop);
  const shopGlass = new THREE.Mesh(new THREE.BoxGeometry(6.6, 1.7, 0.1),
    new THREE.MeshPhysicalMaterial({ color: 0x101c2c, metalness: 0.9, roughness: 0.12 }));
  shopGlass.position.set(0, 1.35, 6.28);
  fuel.add(shopGlass);
  const shopSign = signBoard('FUEL MART', '#10131a', '#7bed9f', 6.4, 0.95, null);
  shopSign.position.set(3.78, 2.85, 8.6);
  shopSign.rotation.y = Math.PI / 2; // face the track
  fuel.add(shopSign);
  const totem = signBoard('APEX FUEL', '#c22727', '#ffffff', 2.6, 3.4, 'RACE 1.89');
  totem.position.set(9.6, 2.6, -4.5);
  totem.rotation.y = Math.PI; // face the approaching drivers
  fuel.add(totem);
  const totemPost = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.2, 8), steelMat);
  totemPost.position.set(9.6, 0.6, -4.5);
  fuel.add(totemPost);
  place(fuel, 62, 25, 0);
  world.add(fuel);

  // --- sponsor boards on the start straight + coast ---
  const boardDefs = [
    ['APEX', '#00c2ff', '#ffffff'], ['NITRO+', '#10131a', '#2eff7b'],
    ['FESTIVAL GP', '#ff2e88', '#ffffff'], ['TURBO', '#ffd23f', '#10131a'],
    ['GRIPMAX', '#2ed573', '#ffffff']
  ];
  let bIdx = 0;
  for (let s = -104; s <= 108; s += 26.5) {
    if (Math.abs(s) < 14) continue;
    const side = (bIdx % 2) ? 1 : -1;
    const def = boardDefs[bIdx % boardDefs.length];
    const bd = signBoard(def[0], def[1], def[2], 5.6, 1.7, null);
    place(bd, s, side * 12.3, 1.55);
    bd.rotation.y += Math.PI; // face the approaching drivers
    world.add(bd);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.2, 6), steelMat);
    place(post, s, side * 12.3, 0.6);
    world.add(post);
    bIdx++;
  }
  // tyre stacks guarding the gravel traps
  [0.16, 0.34, 0.47, 0.62, 0.83].forEach(u => {
    const sm = TRACK.sampleAt(u * TRACK.length);
    const side = u === 0.34 || u === 0.83 ? -1 : 1;
    [-6, 6].forEach(off => {
      const p = sm.pos.clone().addScaledVector(sm.nor, side * 12.4).addScaledVector(sm.tan, off);
      for (let j = 0; j < 3; j++) {
        const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.17, 8, 18),
          new THREE.MeshStandardMaterial({ color: j === 1 ? 0xc22727 : 0x17191d, roughness: 0.95 }));
        tyre.rotation.x = Math.PI / 2;
        tyre.position.set(p.x, 0.18 + j * 0.33, p.z);
        tyre.castShadow = true;
        world.add(tyre);
      }
    });
  });

  scene.add(world);

  return {
    update(dt, t) {
      movers.clouds.forEach(c => { c.g.position.x += c.v * dt; if (c.g.position.x > 1200) c.g.position.x = -1200; });
      movers.balloons.forEach(b => { b.g.position.y = b.y0 + Math.sin(t * 0.35 + b.ph) * 3.2; b.g.rotation.y = t * 0.03 + b.ph; });
      movers.flags.forEach(f => { f.m.rotation.y = Math.sin(t * 2.4 + f.ph) * 0.42; });
      (movers.people || []).forEach(p => {
        const w = Math.sin(t * (p.mode === 'cheer' ? 5.2 : 2.6) + p.ph);
        if (p.mode === 'cheer') {
          p.armL.rotation.z = -2.35 + w * 0.38;
          p.armR.rotation.z = 2.35 - w * 0.38;
          p.g.position.y = Math.abs(Math.sin(t * 5.2 + p.ph)) * 0.09;
        } else if (p.mode === 'crew') {
          p.armL.rotation.z = -0.2 + w * 0.14;
          p.armR.rotation.z = 0.2 - w * 0.14;
          p.g.position.y = Math.abs(Math.sin(t * 2.6 + p.ph)) * 0.03;
        } else {
          p.armL.rotation.z = -2.5 + w * 0.45;
          p.armR.rotation.z = 0.25 - w * 0.12;
          p.g.position.y = Math.abs(Math.sin(t * 3.4 + p.ph)) * 0.05;
        }
      });
    }
  };
}

// Confetti that rains gently around a point (the start arch), with an
// occasional burst when burst() is called.
function makeConfetti(scene, center) {
  const COUNT = 800;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(COUNT * 3);
  const col = new Float32Array(COUNT * 3);
  const palette = [[1, 0.18, 0.53], [0, 0.76, 1], [1, 0.82, 0.25], [0.18, 0.85, 0.45], [1, 0.5, 0.3], [0.65, 0.36, 0.92]];
  const parts = [];
  for (let i = 0; i < COUNT; i++) {
    parts.push({
      x: center.x + (Math.random() - 0.5) * 30, y: Math.random() * 16 + 1, z: center.z + (Math.random() - 0.5) * 10,
      vy: 0.6 + Math.random() * 1.1, sway: Math.random() * 6.28, spin: 1 + Math.random() * 3
    });
    const c = palette[i % palette.length];
    col.set(c, i * 3);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dotTex = makeCanvas(64, 64, (g, w, h) => {
    const grad = g.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
  });
  const mat = new THREE.PointsMaterial({ size: 0.34, map: dotTex, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false });
  const points = new THREE.Points(geo, mat);
  scene.add(points);
  let burstT = 0;
  return {
    burst() { burstT = 1.6; },
    update(dt, t) {
      if (burstT > 0) burstT -= dt;
      const spread = burstT > 0 ? 46 : 30;
      for (let i = 0; i < COUNT; i++) {
        const p = parts[i];
        p.y -= p.vy * dt * (burstT > 0 ? 0.55 : 1);
        p.x += Math.sin(t * p.spin + p.sway) * dt * 1.4;
        if (p.y < 0.2) {
          p.y = 13 + Math.random() * 5;
          p.x = center.x + (Math.random() - 0.5) * spread;
          p.z = center.z + (Math.random() - 0.5) * 12;
        }
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
      }
      geo.attributes.position.needsUpdate = true;
    }
  };
}
