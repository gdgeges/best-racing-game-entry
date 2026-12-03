// car.js - 3D race cars with real sports-car silhouettes: the body is an
// extruded side profile (low nose, shaped hood, glasshouse, deck) with a
// clearcoat paint, so the cars read as GT / roadster / rally hatch shapes
// rather than stacked boxes. Detailed wheels (tyre + spoked rim texture),
// brake-light strip that flares under braking, and nitro flame cones at the
// exhausts. Local forward is +Z; heading theta maps to (sin, 0, cos).

const RIVAL_DEFS = [
  { name: 'MARCO', color: 0xff4757, shape: 'wedge',    stripe: 0xffffff, number: 3 },
  { name: 'LUCIA', color: 0x2ed573, shape: 'roadster', stripe: 0x14181f, number: 12 },
  { name: 'DIEGO', color: 0x1e90ff, shape: 'hatch',    stripe: 0xffd23f, number: 24 },
  { name: 'SOFIA', color: 0xffa502, shape: 'fastback', stripe: 0x14181f, number: 46 },
  { name: 'MATEO', color: 0xeccc68, shape: 'retro',    stripe: 0xff4757, number: 88 },
  { name: 'VALEN', color: 0xff6b81, shape: 'retro',    stripe: 0xffffff, number: 5 },
  { name: 'RIO',   color: 0xa55eea, shape: 'fastback', stripe: 0x2eff7b, number: 21 }
];

// side profiles: [z, height] points from tail to nose along the beltline tub.
// They are fed through a Catmull-Rom spline, so the silhouette is a smooth
// curve (no straight-segment facets) before extrusion.
const TUB_PROFILES = {
  gt:       [[-2.20, 0.30], [-2.24, 0.62], [-2.05, 0.80], [-1.30, 0.88], [-0.2, 0.89], [0.60, 0.85], [1.30, 0.74], [1.95, 0.62], [2.24, 0.46], [2.28, 0.32], [2.05, 0.17], [-1.90, 0.17]],
  roadster: [[-2.20, 0.30], [-2.24, 0.66], [-2.00, 0.84], [-1.20, 0.88], [-0.2, 0.86], [0.60, 0.84], [1.30, 0.73], [1.95, 0.61], [2.24, 0.45], [2.28, 0.32], [2.05, 0.17], [-1.90, 0.17]],
  hatch:    [[-2.20, 0.30], [-2.26, 0.70], [-2.10, 0.94], [-1.40, 0.98], [-0.2, 0.94], [0.60, 0.88], [1.30, 0.75], [1.95, 0.62], [2.24, 0.46], [2.28, 0.32], [2.05, 0.17], [-1.90, 0.17]],
  // low wedge supercar: nose drops to a point, flat high rear deck
  wedge:    [[-2.20, 0.30], [-2.26, 0.60], [-2.08, 0.78], [-1.30, 0.82], [-0.2, 0.82], [0.60, 0.78], [1.30, 0.60], [1.95, 0.42], [2.26, 0.28], [2.30, 0.20], [2.02, 0.14], [-1.92, 0.14]],
  // muscular fastback: long hood, deck stays high under a sloping glass tail
  fastback: [[-2.20, 0.30], [-2.26, 0.66], [-2.06, 0.85], [-1.30, 0.91], [-0.2, 0.92], [0.60, 0.87], [1.30, 0.75], [1.95, 0.61], [2.26, 0.45], [2.30, 0.31], [2.05, 0.16], [-1.92, 0.16]],
  // boxy retro racer: tall flat beltline, upright ends, squared shoulders
  retro:    [[-2.20, 0.32], [-2.27, 0.74], [-2.16, 0.90], [-1.35, 0.94], [-0.2, 0.94], [0.60, 0.91], [1.30, 0.81], [1.95, 0.65], [2.26, 0.50], [2.30, 0.35], [2.06, 0.18], [-1.94, 0.18]]
};
// glasshouse profiles per shape (open shapes get a windshield sliver instead)
const GLASS_PROFILES = {
  gt:    [[-1.34, 0.85], [-1.10, 1.00], [-0.55, 1.11], [0.20, 1.10], [0.66, 0.94], [0.88, 0.84], [-1.05, 0.83]],
  hatch: [[-1.60, 0.90], [-1.38, 1.06], [-0.60, 1.15], [0.28, 1.12], [0.72, 0.94], [0.92, 0.84], [-1.32, 0.88]],
  // cab-forward, low and raked far down the nose
  wedge:    [[-1.45, 0.78], [-1.15, 0.90], [-0.35, 0.99], [0.35, 0.97], [0.80, 0.87], [1.02, 0.78], [-1.15, 0.76]],
  // one unbroken slope from roof peak all the way to the tail
  fastback: [[-1.98, 0.84], [-1.72, 0.99], [-0.95, 1.11], [0.05, 1.10], [0.62, 0.96], [0.90, 0.85], [-1.62, 0.83]],
  // upright, flat-topped cabin with steep screens
  retro:    [[-1.52, 0.90], [-1.44, 1.07], [-1.05, 1.17], [0.25, 1.17], [0.58, 1.05], [0.78, 0.89], [-1.22, 0.89]]
};
// number-plate placement per shape: door roundel + hood roundel (the hood
// reads in chase and cover views; a roof plate would be speared by the
// driver helmet). y/tilt follow the hood surface at that z.
const PLATE_DOOR = {
  gt: { y: 0.55, s: 0.68 }, roadster: { y: 0.55, s: 0.68 }, hatch: { y: 0.57, s: 0.68 },
  wedge: { y: 0.49, s: 0.58 }, fastback: { y: 0.55, s: 0.68 }, retro: { y: 0.56, s: 0.68 }
};
const PLATE_TOP = {
  gt: { y: 0.725, z: 1.45, s: 0.62, tilt: 0.18 }, hatch: { y: 0.735, z: 1.45, s: 0.62, tilt: 0.20 },
  fastback: { y: 0.735, z: 1.45, s: 0.62, tilt: 0.21 }, retro: { y: 0.79, z: 1.45, s: 0.62, tilt: 0.24 },
  wedge: { y: 0.545, z: 1.55, s: 0.58, tilt: 0.27 },
  roadster: { y: 0.715, z: 1.50, s: 0.62, tilt: 0.18 }
};
const HELMET_Y = { gt: 1.10, hatch: 1.10, fastback: 1.10, retro: 1.16, wedge: 0.98, roadster: 1.06 };

// motorsport roundel: bold dark number on a white disc with a dark ring,
// drawn once per number into a canvas texture
const _numTexCache = {};
function numberPlateTexture(num) {
  if (_numTexCache[num]) return _numTexCache[num];
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.beginPath(); g.arc(128, 128, 121, 0, Math.PI * 2);
  g.fillStyle = '#f5f6f8'; g.fill();
  g.lineWidth = 13; g.strokeStyle = '#14181f'; g.stroke();
  g.beginPath(); g.arc(128, 128, 103, 0, Math.PI * 2);
  g.lineWidth = 3; g.strokeStyle = '#c3c8cf'; g.stroke();
  g.fillStyle = '#14181f';
  g.font = '900 ' + (String(num).length > 1 ? 136 : 170) + 'px Arial, Helvetica, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(num), 128, 135);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  _numTexCache[num] = tex;
  return tex;
}

function extrudeProfile(points, width, mat) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  shape.splineThru(points.slice(1).map(p => new THREE.Vector2(p[0], p[1])));
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width, bevelEnabled: true, bevelThickness: 0.10, bevelSize: 0.085,
    bevelSegments: 4, steps: 1, curveSegments: 24
  });
  geo.translate(0, 0, -width / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.y = -Math.PI / 2; // shape X -> world +Z, extrusion -> world X
  mesh.castShadow = true;
  return mesh;
}

function makeCarMesh(paintColor, opts) {
  opts = opts || {};
  const shapeName = opts.shape || 'gt';
  const car = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({
    color: paintColor, metalness: 0.15, roughness: 0.24,
    clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.15
  });
  const darkTrim = new THREE.MeshStandardMaterial({ color: 0x14181f, roughness: 0.5, metalness: 0.45, envMapIntensity: 0.7 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x0d1826, metalness: 0.4, roughness: 0.05, clearcoat: 1, envMapIntensity: 1.5
  });

  function box(w, h, d, mat, x, y, z, rx, rz) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (rz) m.rotation.z = rz;
    m.castShadow = true;
    car.add(m);
    return m;
  }

  // --- body tub: smooth extruded silhouette, rounded by a deep bevel ---
  car.add(extrudeProfile(TUB_PROFILES[shapeName], 1.52, paint));

  // livery stripe over the tub
  if (opts.stripe !== undefined) {
    const stripeMat = new THREE.MeshPhysicalMaterial({
      color: opts.stripe, metalness: 0.2, roughness: 0.3, clearcoat: 1
    });
    const prof = TUB_PROFILES[shapeName];
    const topY = Math.max(...prof.slice(2, 8).map(p => p[1])) + 0.045;
    box(0.6, 0.045, 3.1, stripeMat, 0, topY, -0.35);
  }

  // --- glasshouse / open cockpit ---
  if (GLASS_PROFILES[shapeName]) {
    car.add(extrudeProfile(GLASS_PROFILES[shapeName], 1.10, glass));
  } else {
    // roadster: low windshield + roll hoop + seat backs
    const shield = box(1.3, 0.34, 0.06, glass, 0, 1.0, 0.62, -0.42);
    shield.castShadow = false;
    box(1.2, 0.09, 0.09, darkTrim, 0, 1.06, -0.78);
    box(0.09, 0.3, 0.09, darkTrim, -0.55, 0.92, -0.78);
    box(0.09, 0.3, 0.09, darkTrim, 0.55, 0.92, -0.78);
    box(0.44, 0.34, 0.16, darkTrim, -0.36, 0.92, -0.42);
    box(0.44, 0.34, 0.16, darkTrim, 0.36, 0.92, -0.42);
  }
  // driver helmet, poking into the chase-view silhouette
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 18, 14),
    new THREE.MeshPhysicalMaterial({ color: opts.helmet || 0xffd23f, roughness: 0.22, clearcoat: 1 })
  );
  helmet.position.set(0, HELMET_Y[shapeName] || 1.10, -0.30);
  helmet.castShadow = true;
  car.add(helmet);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x0a0e14, roughness: 0.15, metalness: 0.8 }));
  visor.position.set(0, helmet.position.y + 0.05, -0.30 + 0.22);
  car.add(visor);

  // --- aero + trim ---
  box(1.98, 0.09, 0.55, darkTrim, 0, 0.15, 2.16);                 // front splitter
  box(1.5, 0.16, 0.1, darkTrim, 0, 0.42, 2.24);                  // front intake
  box(0.13, 0.22, 2.3, darkTrim, -0.94, 0.28, 0.05);             // side skirts
  box(0.13, 0.22, 2.3, darkTrim, 0.94, 0.28, 0.05);
  [-1, 1].forEach(sgn => { // mirrors on thin stalks
    box(0.05, 0.05, 0.22, darkTrim, sgn * 0.92, 0.98, 0.66);
    const mir = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), paint);
    mir.scale.set(1.25, 0.62, 0.8);
    mir.position.set(sgn * 1.04, 1.0, 0.62);
    mir.castShadow = true;
    car.add(mir);
  });
  box(1.7, 0.2, 0.12, darkTrim, 0, 0.30, -2.26);                 // rear diffuser
  [-0.5, 0, 0.5].forEach(x => box(0.05, 0.18, 0.3, darkTrim, x, 0.30, -2.24));
  if (shapeName === 'gt' || shapeName === 'wedge') {
    const wy = shapeName === 'gt' ? 1.06 : 0.94;                 // rear wing
    box(1.94, 0.07, 0.52, darkTrim, 0, wy, -2.06);
    box(0.08, 0.34, 0.34, darkTrim, -0.62, wy - 0.20, -2.06);
    box(0.08, 0.34, 0.34, darkTrim, 0.62, wy - 0.20, -2.06);
    box(0.07, 0.42, 0.56, paint, -0.99, wy, -2.06);              // endplates
    box(0.07, 0.42, 0.56, paint, 0.99, wy, -2.06);
  } else if (shapeName === 'hatch') {
    box(1.84, 0.08, 0.52, darkTrim, 0, 1.24, -2.0, 0.22);        // big rally wing
    box(0.09, 0.26, 0.22, darkTrim, -0.6, 1.08, -2.02);
    box(0.09, 0.26, 0.22, darkTrim, 0.6, 1.08, -2.02);
  } else if (shapeName === 'retro') {
    box(1.78, 0.09, 0.42, darkTrim, 0, 1.02, -2.1, 0.10);        // slab spoiler
    box(0.09, 0.20, 0.24, darkTrim, -0.6, 0.93, -2.08);
    box(0.09, 0.20, 0.24, darkTrim, 0.6, 0.93, -2.08);
  } else if (shapeName === 'fastback') {
    box(1.6, 0.06, 0.34, paint, 0, 0.97, -2.1, 0.30);            // lip spoiler
  } else {
    box(1.6, 0.06, 0.3, paint, 0, 0.93, -2.12, 0.35);            // ducktail
  }

  // headlights: chrome bucket + glossy lens, modelled as squashed spheres
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd7dde5, roughness: 0.12, metalness: 1.0, envMapIntensity: 1.4 });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0xdff2ff, metalness: 0.1, roughness: 0.06, clearcoat: 1, envMapIntensity: 1.6,
    emissive: 0xcfe6ff, emissiveIntensity: 0.55
  });
  [-0.56, 0.56].forEach(x => {
    const bucket = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), chromeMat);
    bucket.scale.set(1.5, 0.62, 0.55);
    bucket.position.set(x, 0.60, 2.24);
    car.add(bucket);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), lensMat);
    lens.scale.set(1.5, 0.58, 0.5);
    lens.position.set(x, 0.60, 2.30);
    car.add(lens);
  });
  // full-width rear light bar with a red lens
  const tailMat = new THREE.MeshPhysicalMaterial({
    color: 0x7a0d12, metalness: 0.2, roughness: 0.12, clearcoat: 1, envMapIntensity: 1.2,
    emissive: 0xff1a1a, emissiveIntensity: 0.7
  });
  const brake = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.11, 0.07), tailMat);
  brake.position.set(0, 0.68, -2.30);
  brake.castShadow = true;
  car.add(brake);
  const brakeMat = tailMat;
  // exhausts (cylinders) + nitro flames (hidden until boost)
  const exhaustMat = new THREE.MeshStandardMaterial({ color: 0x9aa4ae, roughness: 0.3, metalness: 0.9 });
  const flames = [];
  [-0.35, 0.35].forEach(x => {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.24, 10), exhaustMat);
    ex.rotation.x = Math.PI / 2;
    ex.position.set(x, 0.32, -2.30);
    car.add(ex);
    const flame = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.17, 1.15, 10),
      new THREE.MeshBasicMaterial({ color: 0xff7b1c, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
    outer.rotation.x = -Math.PI / 2; // cone apex toward -Z (backwards)
    outer.position.z = -0.55;
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.7, 8),
      new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    inner.rotation.x = -Math.PI / 2;
    inner.position.z = -0.33;
    flame.add(outer, inner);
    flame.position.set(x, 0.32, -2.38);
    flame.visible = false;
    car.add(flame);
    flames.push(flame);
  });

  // --- wheels: rounded tyre, brake disc + caliper, 3D five-spoke rim ---
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.94 });
  const rimMetal = new THREE.MeshStandardMaterial({ color: 0x99a3ad, roughness: 0.3, metalness: 0.95, envMapIntensity: 1.1 });
  const discMat = new THREE.MeshStandardMaterial({ color: 0x8b939c, roughness: 0.38, metalness: 0.9 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xd8232a, roughness: 0.4, metalness: 0.3 });
  const wheels = [];
  function wheel(x, z, steered) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.42, z);
    const spinner = new THREE.Group();
    // tyre: torus gives a rounded shoulder instead of a hard cylinder edge
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.135, 12, 28), tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    spinner.add(tire);
    const out = x > 0 ? 1 : -1;
    // brake disc + caliper (disc spins, caliper stays visual only at this size)
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.05, 20), discMat);
    disc.rotation.z = Math.PI / 2;
    spinner.add(disc);
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.12), caliperMat);
    caliper.position.set(out * 0.02, 0.10, -0.15);
    spinner.add(caliper);
    // rim barrel + five tapered spokes + hub, on the outer face
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.16, 20, 1, true), rimMetal);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.x = out * 0.06;
    spinner.add(barrel);
    // dark well behind the spokes + a rim lip, so the wheel reads as a wheel
    const well = new THREE.Mesh(new THREE.CircleGeometry(0.245, 20),
      new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.9 }));
    well.position.x = out * 0.10;
    well.rotation.y = out > 0 ? Math.PI / 2 : -Math.PI / 2;
    spinner.add(well);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.028, 8, 24), rimMetal);
    lip.rotation.y = Math.PI / 2;
    lip.position.x = out * 0.145;
    spinner.add(lip);
    for (let i = 0; i < 5; i++) {
      const spokePivot = new THREE.Group();
      spokePivot.rotation.x = i / 5 * Math.PI * 2;
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.20, 0.055), rimMetal);
      sp.position.set(out * 0.145, 0.105, 0); // spoke runs hub -> rim, not across
      spokePivot.add(sp);
      spinner.add(spokePivot);
    }
    const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 12), rimMetal);
    hubCap.rotation.z = Math.PI / 2;
    hubCap.position.x = out * 0.15;
    spinner.add(hubCap);
    pivot.add(spinner);
    car.add(pivot);
    const w = { pivot, spinner, steered };
    wheels.push(w);
    return w;
  }
  // dark arch liners + painted fender flares over each wheel
  [[-0.88, 1.42], [0.88, 1.42], [-0.88, -1.45], [0.88, -1.45]].forEach(p => {
    box(0.30, 0.60, 1.04, darkTrim, p[0], 0.44, p[1]);
    const flare = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.085, 10, 22, Math.PI), paint);
    flare.rotation.y = Math.PI / 2;
    flare.rotation.x = 0;
    flare.position.set(p[0] + (p[0] > 0 ? 0.10 : -0.10), 0.42, p[1]);
    flare.scale.set(1, 1, 0.55);
    flare.castShadow = true;
    car.add(flare);
  });
  const fl = wheel(-0.88, 1.42, true), fr = wheel(0.88, 1.42, true);
  const rl = wheel(-0.88, -1.45, false), rr = wheel(0.88, -1.45, false);

  // --- racing number roundels: both doors + hood top ---
  if (opts.number !== undefined && opts.number !== null) {
    const plateMat = new THREE.MeshStandardMaterial({
      map: numberPlateTexture(opts.number), transparent: true,
      roughness: 0.35, metalness: 0.05, envMapIntensity: 0.9,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
    const door = PLATE_DOOR[shapeName] || { y: 0.55, s: 0.68 };
    [-1, 1].forEach(sgn => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(door.s, door.s), plateMat);
      p.position.set(sgn * 0.875, door.y, -0.15);
      p.lookAt(sgn * 3, door.y, -0.15); // face straight out, digits unmirrored
      car.add(p);
    });
    const top = PLATE_TOP[shapeName];
    if (top) {
      const tp = new THREE.Mesh(new THREE.PlaneGeometry(top.s, top.s), plateMat);
      tp.rotation.x = -Math.PI / 2 + (top.tilt || 0); // texture head toward the tail: reads upright from the chase cam
      tp.position.set(0, top.y, top.z);
      car.add(tp);
    }
  }

  return { group: car, wheels, fl, fr, rl, rr, brakeMat, paint, flames };
}
