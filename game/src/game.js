// game.js - Apex Festival GP: race state, arcade physics with real drift,
// spline-following rivals, FH-style HUD, chase camera with speed FOV,
// tire-smoke / dust particles, staged screenshot scenes (?shot=...) and a
// deterministic autopilot (?auto=1) for playtesting. Exposes window.__APEX.

const Q = new URLSearchParams(location.search);
const SHOT = Q.get('shot');
const AUTO = Q.get('auto') === '1';
const TOTAL_LAPS = 3;

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
document.getElementById('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
// --- image-based lighting: a tiny procedural "sky + softboxes" room is
// PMREM-filtered into an environment map, so clearcoat paint, glass and
// chrome pick up real reflections instead of reading as flat plastic. ---
{
  const envScene = new THREE.Scene();
  const grad = new THREE.Mesh(
    new THREE.SphereGeometry(50, 16, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = h > 0.0 ? mix(vec3(0.55,0.75,1.0), vec3(0.15,0.42,0.95), pow(h,0.6)) : mix(vec3(0.45,0.38,0.28), vec3(0.6,0.58,0.5), pow(-h,0.5)); gl_FragColor = vec4(c * 0.55, 1.0); }'
    })
  );
  envScene.add(grad);
  const softMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  softMat.color.multiplyScalar(3.2);
  [[0, 18, 0, 26, 10], [-20, 10, 14, 10, 16], [20, 10, -14, 10, 16]].forEach(b => {
    const box = new THREE.Mesh(new THREE.BoxGeometry(b[3], 0.5, b[4]), softMat);
    box.position.set(b[0], b[1], b[2]);
    envScene.add(box);
  });
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(envScene, 0.06).texture;
  pmrem.dispose();
}
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 3200);
camera.position.set(-30, 4, -230);

const hemi = new THREE.HemisphereLight(0xbfdcff, 0x8a7a4a, 0.5);
scene.add(hemi);
const sunLight = new THREE.DirectionalLight(0xffe2b0, 1.05);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -80; sunLight.shadow.camera.right = 80;
sunLight.shadow.camera.top = 80; sunLight.shadow.camera.bottom = -80;
sunLight.shadow.camera.near = 10; sunLight.shadow.camera.far = 520;
sunLight.shadow.bias = -0.0006;
scene.add(sunLight, sunLight.target);

buildTrackMeshes(scene);
buildGantry(scene);
const scenery = buildScenery(scene);
const confetti = makeConfetti(scene, TRACK.pointAt(0, 0, 0));

// ---------- smoke / dust particle pool ----------
const puffTex = makeCanvas(128, 128, (g, w, h) => {
  const r = w / 2, grad = g.createRadialGradient(r, r, 4, r, r, r);
  grad.addColorStop(0, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.38)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
});
const puffs = [];
for (let i = 0; i < 120; i++) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, opacity: 0, depthWrite: false }));
  sp.visible = false;
  scene.add(sp);
  puffs.push({ sp, life: 0, max: 1, vel: new THREE.Vector3(), grow: 2 });
}
let puffIdx = 0;
function spawnPuff(pos, color, size, life, spread) {
  const p = puffs[puffIdx++ % puffs.length];
  p.sp.visible = true;
  p.sp.material.color.setHex(color);
  p.sp.position.copy(pos);
  p.sp.position.y += 0.55; // centre the billow on the wheel, not under the road
  p.sp.position.x += (Math.random() - 0.5) * spread;
  p.sp.position.z += (Math.random() - 0.5) * spread;
  p.sp.scale.setScalar(size);
  p.life = life; p.max = life; p.grow = size * 1.6;
  p.vel.set((Math.random() - 0.5) * 1.6, 1 + Math.random() * 1.4, (Math.random() - 0.5) * 1.6);
}
function updatePuffs(dt) {
  for (const p of puffs) {
    if (p.life <= 0) continue;
    p.life -= dt;
    if (p.life <= 0) { p.sp.visible = false; p.sp.material.opacity = 0; continue; }
    const t = 1 - p.life / p.max;
    p.sp.position.addScaledVector(p.vel, dt);
    p.sp.scale.setScalar(p.sp.scale.x + p.grow * dt);
    p.sp.material.opacity = 0.85 * (1 - t) * Math.min(1, t * 4 + 0.4);
  }
}

// ---------- cars & race state ----------
function makeRacer(def, isPlayer) {
  const built = makeCarMesh(def.color, isPlayer
    ? { stripe: 0xff2e88, helmet: 0xffffff, shape: 'gt', number: def.number }
    : { helmet: def.color, shape: def.shape, stripe: def.stripe, number: def.number });
  scene.add(built.group);
  return {
    name: def.name, isPlayer, mesh: built,
    pos: new THREE.Vector3(), heading: 0, vel: new THREE.Vector3(),
    totalS: 0, speed: 0, lat: 0, skill: 1, phase: Math.random() * 9,
    finished: false, finishTime: 0, lapStart: 0, lastLap: 0, bestLap: 0,
    lapsDone: 0, braking: false, drifting: false, wheelSpin: 0,
    boost: 0, boosting: false, driftScore: 0, driftChain: 0
  };
}
const player = makeRacer({ name: 'YOU', color: 0xf2f5f7, number: 7 }, true);
const rivals = RIVAL_DEFS.map((d, i) => {
  const r = makeRacer(d, false);
  r.skill = 0.88 + i * 0.014 + Math.random() * 0.01;
  return r;
});
const field = [player, ...rivals];

const GRID = [];
for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++)
  GRID.push({ s: -9 - r * 6.8, lat: c ? 2.9 : -2.9 });
const GRID_ORDER = [rivals[3], rivals[0], rivals[5], rivals[1], player, rivals[2], rivals[4], rivals[6]];

let screen = 'menu'; // menu | count | race | finished | shot
let raceTime = 0, countT = 0, prevPlace = 8, nextLapAt = 0, lapStartTime = 0;
let lastCheckpoint = 0, finishShown = false, prevSampleS = 0;
let padCooldown = 0, lastCountStage = -1;

function placeOnGrid() {
  GRID_ORDER.forEach((car, i) => {
    const slot = GRID[i];
    const sm = TRACK.sampleAt(slot.s);
    car.pos.copy(sm.pos).addScaledVector(sm.nor, slot.lat);
    car.heading = Math.atan2(sm.tan.x, sm.tan.z);
    car.vel.set(0, 0, 0);
    car.totalS = slot.s; car.lat = slot.lat;
    car.speed = 0; car.finished = false; car.finishTime = 0;
    car.lapsDone = 0; car.lastLap = 0; car.bestLap = 0;
    syncMesh(car, 0);
  });
  raceTime = 0; prevPlace = 8; nextLapAt = 0; lapStartTime = 0;
  lastCheckpoint = 0; finishShown = false;
  player.boost = 40; player.boosting = false;
  player.driftScore = 0; player.driftChain = 0; padCooldown = 0;
  playerIdx = nearestSample(player.pos, 0);
  prevSampleS = playerIdx * TRACK.step;
}
function syncMesh(car, steerVis) {
  car.mesh.group.position.copy(car.pos);
  car.mesh.group.rotation.y = car.heading + (car.slipVis || 0);
  const spin = car.speed * 0.028;
  car.wheelSpin += spin;
  for (const w of car.mesh.wheels) {
    w.spinner.rotation.x = car.wheelSpin * 8;
    if (w.steered) w.pivot.rotation.y = steerVis || 0;
  }
  car.mesh.brakeMat.emissiveIntensity = car.braking ? 3.4 : 0.7;
  if (car.mesh.flames) {
    const on = !!car.boosting;
    car.mesh.flames.forEach(f => {
      f.visible = on;
      if (on) f.scale.set(1, 1, 0.75 + Math.random() * 0.6);
    });
  }
}

// ---------- input ----------
const keys = {};
let mouseSteer = 0, mouseDown = false;
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Enter' && (screen === 'menu')) startCountdown();
  if (e.code === 'KeyR' && screen !== 'menu') { placeOnGrid(); startCountdown(); }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('mousedown', e => { mouseDown = true; mouseMove(e); });
addEventListener('mouseup', () => { mouseDown = false; mouseSteer = 0; });
addEventListener('mousemove', mouseMove);
function mouseMove(e) {
  if (!mouseDown) return;
  mouseSteer = Math.max(-1, Math.min(1, (e.clientX / innerWidth - 0.5) * 2.2));
}
document.getElementById('startBtn').addEventListener('click', startCountdown);

function readInput() {
  let steer = 0, throttle = 0, brake = 0, drift = false, boost = false;
  if (keys.ArrowLeft || keys.KeyA) steer -= 1;
  if (keys.ArrowRight || keys.KeyD) steer += 1;
  if (mouseDown && mouseSteer) steer += mouseSteer;
  if (keys.ArrowUp || keys.KeyW) throttle = 1;
  if (keys.ArrowDown || keys.KeyS) brake = 1;
  if (keys.Space) drift = true;
  if (keys.ShiftLeft || keys.ShiftRight || keys.KeyE) boost = true;
  return { steer: Math.max(-1, Math.min(1, steer)), throttle, brake, drift, boost };
}

// ---------- HUD ----------
const el = id => document.getElementById(id);
const hud = {
  pos: el('posBig'), lap: el('lapLine'), fill: el('progFill'), wrap: el('progWrap'),
  tCur: el('tCur'), tLast: el('tLast'), tBest: el('tBest'),
  speed: el('speedNum'), arc: el('arcFill'), banner: el('banner'),
  lights: el('lights'), menu: el('menu'), results: el('results'),
  resBody: el('resBody'), resTitle: el('resTitle'), vig: el('vignette'), gear: el('gearLine'),
  toast: el('toast'), boostFill: el('boostFill'), driftLine: el('driftLine')
};
const mapCtx = el('minimap').getContext('2d');
const mapPts = [];
{
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (let i = 0; i < TRACK.N; i += 8) {
    const p = TRACK.samples[i].pos;
    mapPts.push(p);
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
  }
  var mapScale = Math.min(160 / (maxX - minX), 120 / (maxZ - minZ));
  var mapOX = 86 - (minX + maxX) / 2 * mapScale, mapOZ = 66 - (minZ + maxZ) / 2 * mapScale;
}
function fmt(t) {
  if (!t || !isFinite(t)) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}
let bannerTimer = 0;
function showBanner(main, sub, secs) {
  hud.banner.innerHTML = main + (sub ? '<small>' + sub + '</small>' : '');
  hud.banner.style.opacity = 1;
  bannerTimer = secs || 2.2;
}
let toastTimer = 0;
function showToast(main, sub, secs) {
  hud.toast.innerHTML = main + (sub ? '<small>' + sub + '</small>' : '');
  hud.toast.style.opacity = 1;
  toastTimer = secs || 1.6;
}
function placeOf(car) {
  const sorted = [...field].sort((a, b) =>
    (a.finished && b.finished) ? a.finishTime - b.finishTime :
    a.finished ? -1 : b.finished ? 1 : b.totalS - a.totalS);
  return sorted.indexOf(car) + 1;
}
function updateHUD() {
  const place = placeOf(player);
  hud.pos.innerHTML = 'P' + place + '<small> / 8</small>';
  const lap = Math.min(TOTAL_LAPS, Math.floor(Math.max(0, player.totalS) / TRACK.length) + 1);
  hud.lap.innerHTML = 'LAP <span>' + (player.finished ? TOTAL_LAPS : lap) + ' / ' + TOTAL_LAPS + '</span>';
  const prog = Math.max(0, Math.min(1, player.totalS / (TRACK.length * TOTAL_LAPS)));
  hud.fill.style.width = (prog * 100).toFixed(1) + '%';
  hud.wrap.querySelectorAll('.progDot').forEach(d => d.remove());
  rivals.forEach(r => {
    const d = document.createElement('div');
    d.className = 'progDot';
    d.style.left = (Math.max(0, Math.min(1, r.totalS / (TRACK.length * TOTAL_LAPS))) * 100) + '%';
    hud.wrap.appendChild(d);
  });
  const kmh = Math.round(player.speed * 3.6);
  hud.speed.textContent = kmh;
  hud.arc.style.strokeDashoffset = 245 - 245 * Math.min(1, kmh / 230);
  hud.gear.textContent = player.drifting ? 'DRIFT!' : (player.offTrack ? 'OFF TRACK' : 'APEX FESTIVAL GP');
  hud.boostFill.style.width = Math.round(player.boost) + '%';
  hud.boostFill.style.background = player.boosting ? 'linear-gradient(90deg,#ff9f43,#ffd23f)' : '';
  hud.driftLine.textContent = player.driftChain > 25 ? '+' + Math.round(player.driftChain) + ' DRIFT' :
    (player.driftScore > 0 ? 'DRIFT SCORE ' + Math.round(player.driftScore) : '');
  hud.tCur.textContent = fmt(screen === 'race' || screen === 'finished' ? raceTime - lapStartTime : 0);
  hud.tLast.textContent = fmt(player.lastLap);
  hud.tBest.textContent = fmt(player.bestLap);
  // minimap
  mapCtx.clearRect(0, 0, 172, 132);
  mapCtx.strokeStyle = 'rgba(255,255,255,0.85)'; mapCtx.lineWidth = 3;
  mapCtx.beginPath();
  mapPts.forEach((p, i) => {
    const x = p.x * mapScale + mapOX, y = p.z * mapScale + mapOZ;
    i ? mapCtx.lineTo(x, y) : mapCtx.moveTo(x, y);
  });
  mapCtx.closePath(); mapCtx.stroke();
  const dot = (car, col, r) => {
    mapCtx.fillStyle = col;
    mapCtx.beginPath();
    mapCtx.arc(car.pos.x * mapScale + mapOX, car.pos.z * mapScale + mapOZ, r, 0, 7);
    mapCtx.fill();
  };
  rivals.forEach(r => dot(r, '#ffffff', 3));
  dot(player, '#ffd23f', 4.5);
}

// ---------- race flow ----------
function startCountdown() {
  if (screen === 'count') return;
  hud.menu.style.display = 'none';
  hud.results.style.display = 'none';
  screen = 'count'; countT = 0; lastCountStage = -1;
  hud.lights.style.display = 'block';
  [0, 1, 2].forEach(i => el('lamp' + i).className = 'lamp');
}
function startRace() {
  screen = 'race'; raceTime = 0; lapStartTime = 0;
  hud.lights.style.display = 'none';
  showBanner('GO!', 'APEX FESTIVAL GP', 1.6);
}
function finishPlayer() {
  player.finished = true;
  player.finishTime = raceTime;
  confetti.burst();
  showBanner('FINISH - P' + placeOf(player), 'TOTAL ' + fmt(raceTime), 4);
  setTimeout(showResults, 1400);
}
function showResults() {
  if (finishShown) return;
  finishShown = true;
  if (screen !== 'shot') screen = 'finished';
  const sorted = [...field].sort((a, b) =>
    (a.finished && b.finished) ? a.finishTime - b.finishTime :
    a.finished ? -1 : b.finished ? 1 : b.totalS - a.totalS);
  hud.resTitle.textContent = 'FINISH - YOU P' + (sorted.indexOf(player) + 1);
  hud.resBody.innerHTML = sorted.map((c, i) => {
    const gap = i === 0 ? '' : (c.finished ? '+' + (c.finishTime - sorted[0].finishTime).toFixed(1) :
      '+' + Math.max(0, (sorted[0].totalS - c.totalS) / 22).toFixed(1));
    return '<tr' + (c.isPlayer ? ' class="me"' : '') + '><td>P' + (i + 1) + '</td><td>' + c.name +
      '</td><td>' + (c.finished ? fmt(c.finishTime) : 'running') + '</td><td>' + fmt(c.bestLap) +
      '</td><td>' + gap + '</td></tr>';
  }).join('');
  hud.results.style.display = 'block';
}

// ---------- physics ----------
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
function nearestSample(pos, hint) {
  let best = hint, bd = Infinity;
  for (let d = -40; d <= 110; d++) {
    const i = (hint + d + TRACK.N) % TRACK.N;
    const p = TRACK.samples[i].pos;
    const dd = (p.x - pos.x) * (p.x - pos.x) + (p.z - pos.z) * (p.z - pos.z);
    if (dd < bd) { bd = dd; best = i; }
  }
  return best;
}
let playerIdx = 0;
function stepPlayer(dt, input) {
  const sm = TRACK.samples[playerIdx];
  const fwd = _v.set(Math.sin(player.heading), 0, Math.cos(player.heading));
  const right = _v2.set(-fwd.z, 0, fwd.x);
  let vF = player.vel.dot(fwd), vR = player.vel.dot(right);

  const latNow = (player.pos.x - sm.pos.x) * sm.nor.x + (player.pos.z - sm.pos.z) * sm.nor.z;
  // shortcut aprons count as paved surface inside their zone
  const sHere = playerIdx * TRACK.step;
  let onCut = false;
  for (const sc of TRACK.shortcuts) {
    if (sHere > sc.s0 + 4 && sHere < sc.s1 - 4 && latNow * sc.side > TRACK.halfWidth && latNow * sc.side < 11.0) onCut = true;
  }
  player.offTrack = Math.abs(latNow) > TRACK.halfWidth + 0.5 && !onCut;

  // nitro: SHIFT/E burns the meter for thrust, flames and a top-speed raise
  player.boosting = !!(input.boost && player.boost > 0.5 && vF > 4 && !player.offTrack);
  if (player.boosting) {
    player.boost = Math.max(0, player.boost - 34 * dt);
    vF += 26 * dt;
  }
  const topSpeed = player.offTrack ? 26 : (player.boosting ? 80 : 63);

  if (input.throttle) vF += 15.5 * dt;
  player.braking = false;
  if (input.brake) {
    if (vF > 0.6) { vF -= 26 * dt; player.braking = true; }
    else vF = Math.max(-9, vF - 9 * dt);
  }
  vF -= vF * 0.28 * dt + Math.sign(vF) * Math.min(Math.abs(vF), 0.4 * dt);
  vF = Math.min(vF, topSpeed);

  const speedNow = Math.hypot(vF, vR);
  const steerAuthority = 0.58 / (1 + speedNow * 0.058);
  const wantDrift = input.drift && speedNow > 11 && vF > 6;
  const hardSteer = Math.abs(input.steer) > 0.85 && speedNow > 30;
  player.drifting = wantDrift || hardSteer;
  const yawRate = input.steer * steerAuthority * Math.min(1, speedNow / 6 + 0.25) * (vF < 0 ? -1 : 1);
  player.heading -= yawRate * dt * 1.9;
  const grip = player.drifting ? 1.5 : 8.5;
  vR *= Math.exp(-grip * dt);
  if (player.drifting) vR += -yawRate * vF * dt * 2.2;

  const nf = _v.set(Math.sin(player.heading), 0, Math.cos(player.heading)).clone();
  const nr = new THREE.Vector3(-nf.z, 0, nf.x);
  player.vel.copy(nf).multiplyScalar(vF).addScaledVector(nr, vR);
  player.pos.addScaledVector(player.vel, dt);
  player.speed = player.vel.length();
  player.slipVis = THREE.MathUtils.clamp(-vR * 0.02, -0.5, 0.5) + (player.drifting ? -input.steer * 0.18 : 0);

  // drift economy: sliding fills the nitro meter and banks drift score
  if (player.drifting && player.speed > 10 && screen === 'race') {
    player.boost = Math.min(100, player.boost + 26 * dt);
    player.driftChain += player.speed * dt * 2.4;
  } else if (player.driftChain > 0) {
    if (player.driftChain > 60 && screen === 'race') {
      player.driftScore += Math.round(player.driftChain);
      showToast('+' + Math.round(player.driftChain) + ' DRIFT', 'STYLE POINTS BANKED', 1.4);
    }
    player.driftChain = 0;
  }
  // boost pads: drive over one for a surge + nitro refill
  if (padCooldown > 0) padCooldown -= dt;
  else if (screen === 'race' && !player.offTrack) {
    const sMod = ((player.totalS % TRACK.length) + TRACK.length) % TRACK.length;
    for (const pad of TRACK.boostPads) {
      let dsP = Math.abs(sMod - pad.s);
      if (dsP > TRACK.length / 2) dsP = TRACK.length - dsP;
      if (dsP < 4.5 && Math.abs(player.lat - pad.lat) < 3.4) {
        player.vel.addScaledVector(nf, 12);
        if (player.vel.length() > 80) player.vel.setLength(80);
        player.boost = Math.min(100, player.boost + 30);
        showToast('BOOST PAD!', '+30 NITRO', 1.3);
        padCooldown = 3;
        break;
      }
    }
  }

  // barriers: keep the car inside the walls
  const idx2 = nearestSample(player.pos, playerIdx);
  const sm2 = TRACK.samples[idx2];
  const lat2 = (player.pos.x - sm2.pos.x) * sm2.nor.x + (player.pos.z - sm2.pos.z) * sm2.nor.z;
  if (Math.abs(lat2) > 11.2) {
    player.pos.addScaledVector(sm2.nor, (Math.sign(lat2) * 11.2 - lat2));
    player.vel.multiplyScalar(0.55);
  }
  // progress unwrap (baseline prevSampleS is set on the grid / on staging)
  const sNow = idx2 * TRACK.step;
  let ds = sNow - prevSampleS;
  if (ds < -TRACK.length / 2) ds += TRACK.length;
  if (ds > TRACK.length / 2) ds -= TRACK.length;
  prevSampleS = sNow;
  if (screen === 'race') {
    player.totalS += ds;
    checkLapCrossing();
    const quarter = Math.floor((player.totalS % TRACK.length) / (TRACK.length / 4));
    if (quarter !== lastCheckpoint && player.totalS > 10 && !player.finished) {
      lastCheckpoint = quarter;
      if (quarter !== 0) showBanner('CHECKPOINT', 'KEEP PUSHING', 1.5);
    }
  }
  playerIdx = idx2;
  player.lat = lat2;
  syncMesh(player, input.steer * 0.42);

  // contact with rivals: soft push-apart
  for (const r of rivals) {
    const d = player.pos.distanceTo(r.pos);
    if (d < 2.5 && d > 0.01) {
      const push = _v.copy(player.pos).sub(r.pos).normalize().multiplyScalar((2.5 - d) * 0.5);
      player.pos.add(push);
      player.vel.multiplyScalar(0.92);
    }
  }
  // particles: drift smoke / off-track dust
  if ((player.drifting && player.speed > 8) || (player.offTrack && player.speed > 9)) {
    const back = _v.copy(player.pos).addScaledVector(nf, -1.9);
    const col = player.offTrack ? 0xd9bd85 : 0xf4f4f4;
    spawnPuff(back, col, 1.1 + Math.random(), 0.85, 1.4);
    spawnPuff(back, col, 0.8 + Math.random(), 0.7, 1.8);
  }
  if (player.braking && player.speed > 14 && Math.random() < 0.4) {
    const back = _v.copy(player.pos).addScaledVector(nf, -1.7);
    spawnPuff(back, 0xe8e8e8, 0.7, 0.5, 1.2);
  }
}
function checkLapCrossing() {
  while (player.totalS >= nextLapAt) {
    if (nextLapAt > 0) {
      const lapTime = raceTime - lapStartTime;
      player.lastLap = lapTime;
      const isBest = !player.bestLap || lapTime < player.bestLap;
      if (isBest) player.bestLap = lapTime;
      player.lapsDone++;
      if (player.lapsDone >= TOTAL_LAPS) { if (!player.finished) finishPlayer(); return; }
      showBanner(player.lapsDone === TOTAL_LAPS - 1 ? 'FINAL LAP' : 'LAP ' + (player.lapsDone + 1), 'BEST ' + fmt(player.bestLap), 2);
      if (isBest && lapTime > 20) showToast('BEST LAP!', fmt(lapTime), 1.8);
    }
    lapStartTime = raceTime;
    nextLapAt += TRACK.length;
  }
}
function stepRival(r, dt) {
  if (r.finished) { r.speed = Math.max(0, r.speed - 8 * dt); }
  else {
    let target = Math.min(
      TRACK.cornerSpeed(r.totalS + 6), TRACK.cornerSpeed(r.totalS + 22),
      TRACK.cornerSpeed(r.totalS + 44)) * r.skill;
    const diff = player.totalS - r.totalS;
    target *= 1 + THREE.MathUtils.clamp(diff * 0.00055, -0.05, 0.09);
    r.braking = target < r.speed - 1;
    r.speed += THREE.MathUtils.clamp(target - r.speed, -22 * dt, 10.5 * dt);
    r.totalS += r.speed * dt;
    if (r.totalS >= TRACK.length * TOTAL_LAPS + r.gridS) {
      r.finished = true; r.finishTime = raceTime;
    }
    // lap bookkeeping for the results table
    const lapNow = Math.floor(Math.max(0, r.totalS - r.gridS) / TRACK.length);
    if (lapNow > r.lapsDone) {
      const lt = raceTime - r.lapStart;
      r.lastLap = lt;
      if (!r.bestLap || lt < r.bestLap) r.bestLap = lt;
      r.lapsDone = lapNow; r.lapStart = raceTime;
    }
  }
  const sm = TRACK.sampleAt(r.totalS);
  const wander = Math.sin(r.totalS * 0.004 + r.phase) * 1.3;
  let lat = r.baseLat + wander;
  // simple avoidance: do not sit inside the player
  if (!r.finished && Math.abs(r.totalS - player.totalS) < 7 && Math.abs(lat - player.lat) < 2) lat += (lat >= player.lat ? 2.2 : -2.2);
  lat = THREE.MathUtils.clamp(lat, -4.8, 4.8);
  r.lat += (lat - r.lat) * Math.min(1, dt * 2.5);
  r.pos.copy(sm.pos).addScaledVector(sm.nor, r.lat);
  const targetHeading = Math.atan2(sm.tan.x, sm.tan.z);
  let dh = targetHeading - r.heading;
  while (dh > Math.PI) dh -= Math.PI * 2;
  while (dh < -Math.PI) dh += Math.PI * 2;
  r.heading += dh * Math.min(1, dt * 5);
  syncMesh(r, THREE.MathUtils.clamp(dh * 2, -0.4, 0.4));
}
// grid bookkeeping: remember each car's grid offset so race distance is fair
GRID_ORDER.forEach((car, i) => { car.gridS = GRID[i].s; car.baseLat = GRID[i].lat; });
player.gridS = GRID[GRID_ORDER.indexOf(player)].s;
player.baseLat = GRID[GRID_ORDER.indexOf(player)].lat;
rivals.forEach(r => { r.lapStart = 0; });

// ---------- autopilot ----------
function autopilot() {
  // aim at the centreline ahead (from the nearest-sample index, not the
  // lagging progress counter) and lean back to the middle when wide
  const look = 8 + player.speed * 0.42 + Math.abs(player.lat) * 1.6;
  const ahead = TRACK.sampleAt(playerIdx * TRACK.step + look);
  const toT = _v.copy(ahead.pos).sub(player.pos);
  const want = Math.atan2(toT.x, toT.z);
  let dh = want - player.heading;
  while (dh > Math.PI) dh -= Math.PI * 2;
  while (dh < -Math.PI) dh += Math.PI * 2;
  const steer = THREE.MathUtils.clamp(-dh * 1.5, -1, 1);
  const cs = Math.min(TRACK.cornerSpeed(player.totalS + 10),
    TRACK.cornerSpeed(player.totalS + 30),
    TRACK.cornerSpeed(player.totalS + 55)) * 0.96;
  return {
    steer,
    throttle: player.speed < cs - 0.5 ? 1 : 0,
    brake: player.speed > cs + 1.5 ? 1 : 0,
    drift: false,
    boost: player.boost > 55 && cs > 55 && Math.abs(dh) < 0.1
  };
}

// ---------- camera ----------
const camPos = new THREE.Vector3(-24, 3.4, -226);
let camMode = 'chase', camFixed = null, camLook = null;
function updateCamera(dt, t) {
  if (camMode === 'fixed' && camFixed) {
    camera.position.lerp(camFixed, 0.5);
    camera.position.y += Math.sin(t * 0.6) * 0.05;
    camera.lookAt(camLook);
    return;
  }
  const fwd = _v.set(Math.sin(player.heading), 0, Math.cos(player.heading));
  const back = 9.4 + player.speed * 0.055;
  const desired = _v2.copy(player.pos).addScaledVector(fwd, -back);
  desired.y = 3.3 + player.speed * 0.008;
  camPos.lerp(desired, 1 - Math.exp(-5.2 * dt));
  camera.position.copy(camPos);
  if (player.speed > 40) {
    camera.position.x += (Math.random() - 0.5) * 0.05;
    camera.position.y += (Math.random() - 0.5) * 0.04;
  }
  const look = desired.copy(player.pos).addScaledVector(fwd, 8);
  look.y = 1.15;
  camera.lookAt(look);
  const targetFov = 62 + Math.min(1, player.speed / 63) * 13 + (player.drifting ? 4 : 0) + (player.boosting ? 8 : 0);
  if (Math.abs(camera.fov - targetFov) > 0.1) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 4);
    camera.updateProjectionMatrix();
  }
  hud.vig.style.opacity = Math.min(0.85, Math.max(0, (player.speed - 26) / 44));
}

// ---------- staged scenes for screenshots ----------
function stageCarAt(car, s, lat, speed) {
  const sm = TRACK.sampleAt(s);
  car.pos.copy(sm.pos).addScaledVector(sm.nor, lat);
  car.heading = Math.atan2(sm.tan.x, sm.tan.z);
  car.totalS = s; car.lat = lat; car.speed = speed;
  car.vel.set(Math.sin(car.heading) * speed, 0, Math.cos(car.heading) * speed);
  syncMesh(car, 0);
}
function setCam(x, y, z, look) {
  camMode = 'fixed';
  camFixed = new THREE.Vector3(x, y, z);
  camLook = look;
  camera.position.copy(camFixed);
  camera.lookAt(look);
}
function stageShot(name) {
  screen = 'shot';
  hud.menu.style.display = 'none';
  placeOnGrid();
  const L = TRACK.length;
  if (name === 'cover') {
    // grid under the arch: player mid-grid, low camera behind the pack
    const p = player.pos;
    setCam(p.x - 10, 2.4, p.z - 8, new THREE.Vector3(p.x + 14, 1.3, p.z + 2));
    showBanner('', '', 0); hud.banner.style.opacity = 0;
  } else if (name === 'coast') {
    stageCarAt(player, L * 0.175, -1.5, 57);
    stageCarAt(rivals[1], L * 0.175 + 30, 2.2, 55);
    stageCarAt(rivals[4], L * 0.175 - 20, -3.4, 52);
    player.totalS = L * 1.175; // lap 2
    // camera on the inland side, looking across the car to the sea
    const look = TRACK.pointAt(L * 0.175, -1.5, 0.8);
    const camP = TRACK.pointAt(L * 0.175 + 10, 11.5, 3.4);
    setCam(camP.x, camP.y, camP.z, look);
    player.boost = 80;
    hud.speed.textContent = '206';
    hud.arc.style.strokeDashoffset = 245 - 245 * 0.9;
  } else if (name === 'drift') {
    // tightest jungle corner: search min corner speed in the jungle band
    let bs = L * 0.4, bv = 1e9;
    for (let s = L * 0.36; s < L * 0.5; s += 4) if (TRACK.cornerSpeed(s) < bv) { bv = TRACK.cornerSpeed(s); bs = s; }
    stageCarAt(player, bs, 1.8, 24);
    player.heading += 0.38;               // counter-steered slide
    player.slipVis = 0.30;
    player.drifting = true; player.braking = true;
    syncMesh(player, -0.4);
    stageCarAt(rivals[0], bs - 26, -2.4, 22);
    stageCarAt(rivals[2], bs + 34, 3.0, 26);
    player.totalS = L * 1.0 + bs;
    // pre-warm a smoke cloud at the rear wheels so the drift reads instantly
    {
      const back = player.pos.clone().addScaledVector(new THREE.Vector3(Math.sin(player.heading), 0, Math.cos(player.heading)), -1.9);
      for (let i = 0; i < 16; i++) {
        spawnPuff(back, i % 3 ? 0xf4f4f4 : 0xdedede, 1.8 + Math.random() * 1.6, 0.5 + Math.random() * 0.9, 2.6);
        const p = puffs[(puffIdx - 1 + puffs.length) % puffs.length];
        p.life *= 0.4 + Math.random() * 0.6; // stagger ages so the cloud is mid-billow
      }
    }
    const camP = TRACK.pointAt(bs - 6, 9.5, 2.4);
    const look = TRACK.pointAt(bs + 2, 0, 0.9);
    setCam(camP.x, camP.y, camP.z, look);
    player.boost = 55; player.driftScore = 1250;
    hud.speed.textContent = '88';
    hud.arc.style.strokeDashoffset = 245 - 245 * 0.38;
  } else if (name === 'finish') {
    stageCarAt(player, -3, 0.8, 41);
    stageCarAt(rivals[3], 14, -2.2, 44);
    stageCarAt(rivals[0], 30, 2.6, 45);
    stageCarAt(rivals[5], -16, -3.0, 39);
    const L3 = TRACK.length * TOTAL_LAPS;
    player.totalS = L3 + 3;
    rivals[3].totalS = L3 + 14; rivals[0].totalS = L3 + 30;
    rivals[5].totalS = L3 - 16; rivals[1].totalS = L3 - 52;
    rivals[2].totalS = L3 - 74; rivals[4].totalS = L3 - 96; rivals[6].totalS = L3 - 120;
    player.finished = true; player.finishTime = 218.4;
    player.bestLap = 69.8; player.lastLap = 71.2;
    rivals[3].finished = true; rivals[3].finishTime = 214.9; rivals[3].bestLap = 68.9;
    rivals[0].finished = true; rivals[0].finishTime = 216.7; rivals[0].bestLap = 69.5;
    field.forEach(c => { if (!c.bestLap) c.bestLap = 72 + Math.random() * 4; });
    confetti.burst();
    const camP = TRACK.pointAt(-14, 6.4, 2.8);
    const look = TRACK.pointAt(8, 0, 1.1);
    setCam(camP.x, camP.y, camP.z, look);
    showResults();
    updateHUD();
    player.boost = 35; hud.boostFill.style.width = '35%';
    hud.tCur.textContent = '3:38.4'; hud.tLast.textContent = '1:11.2'; hud.tBest.textContent = '1:09.8';
    hud.speed.textContent = '148';
  }
  if (name !== 'finish') updateHUD();
  if (name === 'coast' || name === 'drift') {
    hud.lap.innerHTML = 'LAP <span>2 / 3</span>';
    hud.pos.innerHTML = name === 'coast' ? 'P3<small> / 8</small>' : 'P4<small> / 8</small>';
    hud.speed.textContent = name === 'coast' ? '206' : '88';
    if (name === 'coast') {
      hud.tCur.textContent = '0:38.4'; hud.tLast.textContent = '1:11.9'; hud.tBest.textContent = '1:08.6';
    } else {
      hud.tCur.textContent = '0:41.2'; hud.tLast.textContent = '1:12.4'; hud.tBest.textContent = '1:09.8';
    }
  }
}

// ---------- main loop ----------
placeOnGrid();
if (SHOT) stageShot(SHOT);
else if (AUTO) { hud.menu.style.display = 'none'; startRace(); }

const clock = new THREE.Clock();
// Simulation is substepped at <= 1/30 s so game time tracks real time even
// when a slow GPU renders at a handful of frames per second.
function stepSim(h) {
  if (screen === 'count') {
    countT += h;
    [0, 1, 2].forEach(i => {
      if (countT > 0.5 + i * 0.6) el('lamp' + i).className = 'lamp on';
    });
    const stage = Math.floor((countT - 0.5) / 0.6);
    if (stage !== lastCountStage && stage >= 0 && stage <= 2) {
      lastCountStage = stage;
      showBanner(String(3 - stage), stage === 0 ? 'GET READY' : '', 0.55);
    }
    if (countT > 2.35) startRace();
    return;
  }
  if (screen === 'race' || screen === 'finished') {
    raceTime += h;
    const input = AUTO ? autopilot() : readInput();
    if (!player.finished) stepPlayer(h, input);
    else { player.speed = Math.max(0, player.speed - 10 * h); syncMesh(player, 0); }
    rivals.forEach(r => stepRival(r, h));
    const place = placeOf(player);
    if (place < prevPlace && screen === 'race') showBanner('POSITION GAINED', 'P' + place, 1.6);
    if (place > prevPlace && screen === 'race' && raceTime > 5) showToast('P' + place, 'POSITION LOST', 1.4);
    prevPlace = place;
  }
}
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(1.0, clock.getDelta());
  const t = clock.elapsedTime;

  let remaining = dt;
  while (remaining > 0.0001) {
    const h = Math.min(1 / 30, remaining);
    stepSim(h);
    remaining -= h;
  }
  if (screen === 'race' || screen === 'finished') updateHUD();
  if (screen === 'shot') {
    // keep the staged frame alive: smoke at the drift car, confetti at finish
    if (SHOT === 'drift') {
      const back = _v.copy(player.pos).addScaledVector(new THREE.Vector3(Math.sin(player.heading), 0, Math.cos(player.heading)), -1.9);
      spawnPuff(back, 0xf4f4f4, 2.2 + Math.random(), 1.1, 1.8);
      spawnPuff(back, 0xe8e8e8, 1.8 + Math.random(), 1.0, 2.4);
      spawnPuff(back, 0xffffff, 1.4 + Math.random(), 0.9, 1.4);
    }
    if (SHOT === 'finish' && Math.random() < 0.06) confetti.burst();
    field.forEach(c => syncMesh(c, c === player && SHOT === 'drift' ? -0.4 : 0));
  }
  if (bannerTimer > 0) { bannerTimer -= dt; if (bannerTimer <= 0) hud.banner.style.opacity = 0; }
  if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) hud.toast.style.opacity = 0; }

  scenery.update(dt, t);
  confetti.update(dt, t);
  updatePuffs(dt);
  // sun + shadow box follows the player
  sunLight.position.set(player.pos.x + 150, 175, player.pos.z - 110);
  sunLight.target.position.copy(player.pos);
  if (screen !== 'shot') updateCamera(dt, t);
  else { camera.position.y = camFixed.y + Math.sin(t * 0.6) * 0.06; camera.lookAt(camLook); }

  window.__APEX = {
    screen, raceTime: Math.round(raceTime * 10) / 10,
    player: {
      speed: Math.round(player.speed * 3.6), lap: Math.min(TOTAL_LAPS, Math.floor(Math.max(0, player.totalS) / TRACK.length) + 1),
      place: placeOf(player), total: Math.round(player.totalS), finished: player.finished,
      bestLap: Math.round(player.bestLap * 10) / 10,
      x: Math.round(player.pos.x), z: Math.round(player.pos.z),
      heading: Math.round(player.heading * 57.3), lat: Math.round(player.lat * 10) / 10
    },
    cars: field.map(c => ({ name: c.name, total: Math.round(c.totalS), finished: c.finished }))
  };
  renderer.render(scene, camera);
}
frame();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
