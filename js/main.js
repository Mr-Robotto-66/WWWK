import * as THREE from 'three';
import { createScene } from './scene.js';
import { createKieran } from './kieran.js';
import { createCavities, probe, frameOf, toLocal } from './cavities.js';
import { createTweezers } from './tweezers.js';
import { createAudio } from './audio.js';
import { createUI, saveWin, formatClock, rankFor } from './ui.js';

const ROUND_SECONDS = 180;
const STAMP_TIME = 2.2;
const FINALE_TIME = 2.5;

const canvas = document.getElementById('c');
const view = createScene(canvas);
const kieran = createKieran();
view.scene.add(kieran.group);
const cavities = createCavities(kieran.group);
const tweezers = createTweezers();
view.scene.add(tweezers.group);
const audio = createAudio();
const ui = createUI();

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const planePoint = new THREE.Vector3();
const planeNormal = new THREE.Vector3();
const planeQuat = new THREE.Quaternion();
const cursorHit = new THREE.Vector3();
const localHit = new THREE.Vector3();
const tipWorld = new THREE.Vector3();
const tipLocal = new THREE.Vector3();
const gaze = new THREE.Vector3();
const hoverPoint = new THREE.Vector3();
const pocketWorld = new THREE.Vector3();

const confetti = [];
const confettiGeo = new THREE.BoxGeometry(0.028, 0.016, 0.01);
const confettiColors = [0xe23d3d, 0xf2c014, 0x1f7a62, 0xf7f1e4, 0x4aa3ff, 0x9a4d5c];

let state = 'title';
let strikes = 3;
let score = 0;
let timeLeft = ROUND_SECONDS;
let running = false;
let won = false;
let headUnlocked = false;
let holding = false;
let active = null;
let pointerDown = false;
let elapsed = 0;
let stampT = 0;
let finaleT = 0;
let dramaT = 0;
let endTimer = 0;
let endKind = '';
let flip = null;
let warned = 0;
let toolArmed = false;

ui.onStart(startGame);
ui.onAgain(playAgain);
ui.onZoom(zoomOut);
ui.onMute(() => ui.setMuted(audio.toggleMute()));

canvas.addEventListener('pointerdown', onPointerDown);
window.addEventListener('pointermove', onPointerMove);
window.addEventListener('pointerup', onPointerUp);
window.addEventListener('keydown', onKey);

parkTweezers();
ui.showTitle();
requestAnimationFrame(frame);

function startGame() {
  audio.unlock();
  ui.hideTitle();
  ui.setMuted(audio.isMuted());
  freshRound();
}

function playAgain() {
  ui.hideChart();
  freshRound();
}

function freshRound() {
  strikes = 3;
  score = 0;
  timeLeft = ROUND_SECONDS;
  running = true;
  won = false;
  headUnlocked = false;
  holding = false;
  active = null;
  pointerDown = false;
  stampT = 0;
  finaleT = 0;
  dramaT = 0;
  endTimer = 0;
  endKind = '';
  flip = null;
  warned = 0;
  kieran.group.rotation.z = 0;
  kieran.group.position.y = 0.3;
  cavities.reset();
  clearConfetti();
  view.setDrama(false);
  view.snap(view.overviewPos, view.overviewTarget);
  parkTweezers();
  ui.hideStamp();
  ui.hideTooltip();
  ui.setHearts(3);
  ui.setCleared(0);
  ui.setScore(0);
  ui.setTimer(ROUND_SECONDS);
  ui.setZoomVisible(false);
  ui.setHintVisible(false);
  state = 'overview';
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000);
  frame.last = now;
  elapsed += dt;

  if (running && !won && state !== 'chart' && state !== 'title' && state !== 'ending') {
    timeLeft -= dt;
    if (timeLeft <= 0) {
      timeLeft = 0;
      fail('time');
    }
  }

  updateFlip(dt);
  updateStamp(dt);
  updateFinale(dt);
  updateDrama(dt);
  updateEnding(dt);

  if (state === 'move' && !view.isMoving()) {
    state = 'operate';
    ui.setZoomVisible(true);
    ui.setHintVisible(true);
    canvas.style.cursor = 'crosshair';
  }

  if (state === 'operate') driveTweezers();
  else warned = 0;

  const faceTarget = state === 'operate' ? gaze.copy(tweezers.group.position) : null;
  kieran.setWince(state === 'operate' ? warned : 0);
  kieran.update(dt, faceTarget);
  cavities.update(dt, elapsed);
  const backCavity = cavities.list.find((cavity) => cavity.id === 'back');
  cavities.backMarker.visible = !backCavity.done && Math.abs(kieran.group.rotation.z) < 1.2;
  tweezers.update(dt);
  updateConfetti(dt);
  audio.update(dt, state === 'operate' ? warned : 0);
  audio.setProximity(state === 'operate' ? warned : 0);

  if (running) {
    const cleared = cavities.list.filter((cavity) => cavity.done).length;
    ui.setTimer(timeLeft);
    ui.setHearts(strikes);
    ui.setCleared(cleared);
    ui.setScore(score);
  }

  if (state === 'overview') updateHover();
  else {
    ui.hideTooltip();
    if (state !== 'operate') canvas.style.cursor = 'default';
  }

  view.scene.updateMatrixWorld(true);
  view.update(dt);
  view.renderer.render(view.scene, view.camera);
  requestAnimationFrame(frame);
}

function onPointerMove(event) {
  const rect = canvas.getBoundingClientRect();
  ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  if (state === 'operate') toolArmed = true;
}

function onPointerDown(event) {
  if (event.button !== 0) return;
  onPointerMove(event);
  pointerDown = true;
  try { canvas.setPointerCapture(event.pointerId); } catch { /* already released */ }

  if (state === 'overview') {
    const hit = pickCavity();
    if (hit) openCavity(hit);
    return;
  }

  if (state === 'operate') tryGrab();
}

function onPointerUp() {
  pointerDown = false;
  if (holding && state === 'operate') releaseHold();
}

function onKey(event) {
  if (event.key === 'Escape') {
    event.preventDefault();
    zoomOut();
  } else if (event.key === 'Enter' && state === 'title') {
    startGame();
  } else if ((event.key === 'm' || event.key === 'M') && state !== 'title') {
    ui.setMuted(audio.toggleMute());
  }
}

function pickCavity() {
  raycaster.setFromCamera(ndc, view.camera);
  const hits = raycaster.intersectObjects(cavities.hits, false);
  if (!hits.length) return null;
  const id = hits[0].object.userData.cavityId;
  return cavities.list.find((cavity) => cavity.id === id) || null;
}

function openCavity(cavity) {
  if (cavity.done) return;
  if (cavity.locked) {
    cavities.rattleHead();
    audio.clunk();
    return;
  }
  if (cavity.id === 'back' && kieran.group.rotation.z < 1) {
    active = cavity;
    startFlip(Math.PI, () => zoomTo(cavity));
    return;
  }
  zoomTo(cavity);
}

function zoomTo(cavity) {
  active = cavity;
  toolArmed = false;
  const framed = frameOf(cavity);
  view.moveTo(framed.cam, framed.look, 0.7);
  state = 'move';
  ui.hideTooltip();
  ui.setZoomVisible(false);
  ui.setHintVisible(false);
}

function zoomOut() {
  if (state !== 'operate' && state !== 'move') return;
  releaseHold();
  ui.setZoomVisible(false);
  ui.setHintVisible(false);
  warned = 0;
  audio.setProximity(0);
  if (kieran.group.rotation.z > 1) startFlip(0, enterOverview);
  else enterOverview();
}

function enterOverview() {
  active = null;
  holding = false;
  parkTweezers();
  view.moveTo(view.overviewPos, view.overviewTarget, 0.7);
  ui.setZoomVisible(false);
  ui.setHintVisible(false);
  state = 'overview';
  const bodyDone = cavities.list.filter((cavity) => cavity.id !== 'head' && cavity.done).length;
  if (!headUnlocked && bodyDone === 7 && cavities.isHeadLocked()) startDrama();
}

function startFlip(target, done) {
  state = 'flip';
  flip = {
    from: kieran.group.rotation.z,
    to: target,
    t: 0,
    dur: 0.85,
    done,
  };
  view.moveTo(new THREE.Vector3(2.35, 1.9, 0.35), new THREE.Vector3(0, 0.35, 0.15), 0.85);
  ui.setZoomVisible(false);
  ui.setHintVisible(false);
}

function updateFlip(dt) {
  if (state !== 'flip' || !flip) return;
  flip.t += dt;
  const u = Math.min(1, flip.t / flip.dur);
  const s = u * u * (3 - 2 * u);
  kieran.group.rotation.z = flip.from + (flip.to - flip.from) * s;
  kieran.group.position.y = 0.3 + Math.sin(Math.PI * s) * 0.32;
  if (u < 1) return;
  kieran.group.rotation.z = flip.to;
  kieran.group.position.y = 0.3;
  const done = flip.done;
  flip = null;
  done();
}

function tryGrab() {
  if (!active || active.done || active.locked || active.cooldown > 0 || active.returning) return;
  aimTweezers();
  const local = toLocal(active, cursorHit, localHit);
  if (Math.hypot(local.x - active.pieceX, local.y - active.pieceY) > active.grabRadius) return;
  if (probe(active, local.x, local.y, active.pieceRadius).hit) return;
  holding = true;
  active.carrying = true;
  tweezers.setPinched(true);
  audio.grab();
}

function releaseHold() {
  if (!holding) {
    tweezers.setPinched(false);
    return;
  }
  holding = false;
  tweezers.setPinched(false);
  if (active && !active.done) {
    active.carrying = false;
    active.returning = true;
  }
}

function holdTweezersAtPocket() {
  active.group.updateWorldMatrix(true, false);
  active.group.getWorldQuaternion(planeQuat);
  planeNormal.set(0, 0, 1).applyQuaternion(planeQuat);
  pocketWorld.set(active.pocket.x, active.pocket.y, 0.05);
  active.group.localToWorld(pocketWorld);
  tweezers.group.position.copy(pocketWorld).addScaledVector(planeNormal, 0.05);
  tweezers.group.quaternion.copy(planeQuat);
  gaze.copy(tweezers.group.position);
}

function aimTweezers() {
  if (!active) return false;
  view.scene.updateMatrixWorld(true);
  active.group.updateWorldMatrix(true, false);
  active.group.getWorldPosition(planePoint);
  active.group.getWorldQuaternion(planeQuat);
  planeNormal.set(0, 0, 1).applyQuaternion(planeQuat);
  raycaster.setFromCamera(ndc, view.camera);
  const denom = planeNormal.dot(raycaster.ray.direction);
  if (Math.abs(denom) <= 1e-5) return false;
  const origin = raycaster.ray.origin;
  const t = planePoint.clone().sub(origin).dot(planeNormal) / denom;
  if (t <= 0) return false;
  cursorHit.copy(origin).addScaledVector(raycaster.ray.direction, t);
  tweezers.group.position.copy(cursorHit).addScaledVector(planeNormal, 0.05);
  tweezers.group.quaternion.copy(planeQuat);
  return true;
}

function driveTweezers() {
  if (!active) return;
  if (!toolArmed) {
    holdTweezersAtPocket();
    warned = 0;
    active.warn = 0;
    return;
  }
  aimTweezers();
  view.scene.updateMatrixWorld(true);
  gaze.copy(tweezers.group.position);

  if (holding) {
    const local = toLocal(active, cursorHit, localHit);
    active.pieceX = local.x;
    active.pieceY = local.y;
  }

  if (active.cooldown > 0 || active.done) {
    warned = 0;
    active.warn = 0;
    return;
  }

  // Tips track the cursor even when nothing is pinched. A sidewall only
  // buzzes while the left button is held and an item is being dragged.
  const draggingItem = pointerDown && holding;
  const samples = [];
  if (draggingItem) {
    samples.push(probe(active, active.pieceX, active.pieceY, active.pieceRadius));
    samples.push(sampleTip('l'), sampleTip('r'));
  }

  const hit = samples.find((sample) => sample && sample.hit);
  const pieceSample = draggingItem ? samples[0] : null;
  if (hit) {
    onBuzz(hit.spark);
    return;
  }
  if (pieceSample && pieceSample.tray) {
    onExtract();
    return;
  }

  warned = samples.reduce((max, sample) => Math.max(max, sample ? sample.warn : 0), 0);
  active.warn = warned;
  const sparkSource = samples.find((sample) => sample && sample.spark);
  active.sparkAt = warned > 0.5 && sparkSource ? sparkSource.spark : null;
}

function sampleTip(side) {
  tweezers.tipWorld(side, tipWorld);
  toLocal(active, tipWorld, tipLocal);
  return probe(active, tipLocal.x, tipLocal.y, active.tipRadius);
}

function onBuzz(spark) {
  if (!active || active.cooldown > 0 || strikes <= 0) return;
  strikes -= 1;
  active.cooldown = 1;
  active.flash = 1;
  active.sparkAt = spark || active.sparkAt;
  active.carrying = false;
  holding = false;
  tweezers.setPinched(false);
  active.returning = true;
  warned = 0;
  active.warn = 0;
  audio.setProximity(0);
  audio.buzz();
  kieran.triggerBuzz();
  view.addShake(1);
  ui.flashHearts();
  ui.setHearts(strikes);
  if (strikes <= 0) fail('malpractice');
}

function onExtract() {
  if (!active || active.done) return;
  const cavity = active;
  cavity.done = true;
  cavity.carrying = false;
  cavity.pieceX = cavity.mouth.x + cavity.tangent.x * 0.07;
  cavity.pieceY = cavity.mouth.y + cavity.tangent.y * 0.07;
  holding = false;
  tweezers.setPinched(false);
  warned = 0;
  cavity.warn = 0;
  score += cavity.points;
  audio.setProximity(0);
  audio.chime();
  ui.showStamp(cavity);
  ui.setZoomVisible(false);
  ui.setHintVisible(false);
  ui.setScore(score);
  ui.setCleared(cavities.list.filter((item) => item.done).length);
  if (cavity.id === 'head') won = true;
  state = 'stamp';
  stampT = 0;
}

function updateStamp(dt) {
  if (state !== 'stamp') return;
  stampT += dt;
  if (stampT < STAMP_TIME) return;
  const cavity = active;
  if (cavity && cavity.id === 'head') {
    beginFinale();
    return;
  }
  ui.hideStamp();
  if (cavity) cavity.stowed = true;
  if (kieran.group.rotation.z > 1) startFlip(0, enterOverview);
  else enterOverview();
}

function beginFinale() {
  state = 'finale';
  finaleT = 0;
  if (active) active.stowed = true;
  audio.fanfare();
  spawnConfetti();
  view.setDrama(false);
}

function updateFinale(dt) {
  if (state !== 'finale') return;
  finaleT += dt;
  if (finaleT < FINALE_TIME) return;
  ui.hideStamp();
  showChart(winPayload());
}

function startDrama() {
  state = 'drama';
  dramaT = 0;
  view.setDrama(true);
  audio.unlockChord();
}

function updateDrama(dt) {
  if (state !== 'drama') return;
  dramaT += dt;
  if (dramaT > 0.4) cavities.unlockHead();
  if (dramaT > 2.4) {
    headUnlocked = true;
    view.setDrama(false);
    state = 'overview';
  }
}

function fail(kind) {
  if (won || state === 'chart' || state === 'ending') return;
  running = false;
  flip = null;
  holding = false;
  tweezers.setPinched(false);
  warned = 0;
  audio.setProximity(0);
  if (kind === 'time') audio.buzz();
  endKind = kind;
  endTimer = 0;
  state = 'ending';
  ui.setZoomVisible(false);
  ui.setHintVisible(false);
}

function updateEnding(dt) {
  if (state !== 'ending') return;
  endTimer += dt;
  if (endTimer < 0.85) return;
  running = false;
  showChart(endKind === 'time' ? timePayload() : malpracticePayload());
}

function showChart(payload) {
  state = 'chart';
  running = false;
  ui.hideStamp();
  ui.hideTooltip();
  ui.setZoomVisible(false);
  ui.setHintVisible(false);
  ui.showChart(payload);
}

function clocks() {
  const remaining = Math.ceil(Math.max(0, timeLeft));
  return { remaining, used: ROUND_SECONDS - remaining };
}

function winPayload() {
  const { remaining, used } = clocks();
  const timeBonus = remaining * 100;
  const steady = strikes * 2000;
  const total = score + timeBonus + steady;
  const rank = rankFor(total);
  saveWin(total, used * 1000);
  ui.paintRecords();
  return {
    headline: 'PATIENT CURED!',
    sub: 'Official Diagnosis: It Was All In His Head.',
    rows: chartRows(),
    stats: [
      ['Time used', formatClock(used)],
      ['Time left', formatClock(remaining)],
      ['Buzzes', String(3 - strikes)],
      ['Base score', String(score)],
      ['Time bonus', String(timeBonus)],
      ['Steady hands', String(steady)],
      ['Total', String(total)],
    ],
    rank: `${rank.grade}-Rank: ${rank.title}`,
  };
}

function malpracticePayload() {
  return {
    headline: 'MALPRACTICE!',
    sub: 'Kieran is heading straight to WebMD.',
    rows: chartRows(),
    stats: lossStats(),
    rank: 'Rank withheld. The buzzer had notes.',
  };
}

function timePayload() {
  return {
    headline: "TIME'S UP!",
    sub: 'Kieran googled his symptoms himself.',
    rows: chartRows(),
    stats: lossStats(),
    rank: 'Rank withheld. The waiting room won.',
  };
}

function lossStats() {
  const { used } = clocks();
  return [
    ['Time used', formatClock(used)],
    ['Buzzes', String(3 - strikes)],
    ['Base score', String(score)],
    ['Time bonus', '0'],
    ['Steady hands', '0'],
    ['Total', String(score)],
  ];
}

function chartRows() {
  return cavities.list.map((cavity) => ({
    name: cavity.name,
    ailment: cavity.ailment,
    points: cavity.points,
    done: cavity.done,
  }));
}

function parkTweezers() {
  tweezers.group.position.set(1.18, 0.16, -0.2);
  tweezers.group.rotation.set(-Math.PI / 2, 0, 0.45);
  tweezers.setPinched(false);
}

function updateHover() {
  const cavity = pickCavity();
  if (!cavity || cavity.done) {
    ui.hideTooltip();
    canvas.style.cursor = 'default';
    return;
  }
  canvas.style.cursor = 'pointer';
  const target = cavity.id === 'back' ? cavities.backMarker : cavity.group;
  target.getWorldPosition(hoverPoint);
  hoverPoint.project(view.camera);
  const x = (hoverPoint.x * 0.5 + 0.5) * window.innerWidth;
  const y = (-hoverPoint.y * 0.5 + 0.5) * window.innerHeight;
  const label = cavity.locked ? 'Head — Locked' : cavity.name;
  ui.showTooltip(label, x, y);
}

function spawnConfetti() {
  clearConfetti();
  for (let i = 0; i < 90; i += 1) {
    const mesh = new THREE.Mesh(
      confettiGeo,
      new THREE.MeshStandardMaterial({ color: confettiColors[i % confettiColors.length], roughness: 0.45 })
    );
    mesh.position.set((Math.random() - 0.5) * 0.5, 0.85, 1.05);
    mesh.userData.velocity = new THREE.Vector3(
      (Math.random() - 0.5) * 1.8,
      1.4 + Math.random() * 1.8,
      (Math.random() - 0.5) * 1.8
    );
    view.scene.add(mesh);
    confetti.push(mesh);
  }
}

function updateConfetti(dt) {
  for (const mesh of confetti) {
    mesh.userData.velocity.y -= dt * 3.1;
    mesh.position.addScaledVector(mesh.userData.velocity, dt);
    mesh.rotation.x += dt * 4;
    mesh.rotation.y += dt * 2.5;
    if (mesh.position.y < 0.02 && mesh.userData.velocity.y < 0) {
      mesh.userData.velocity.y *= -0.32;
      mesh.position.y = 0.02;
    }
  }
}

function clearConfetti() {
  for (const mesh of confetti) {
    view.scene.remove(mesh);
    mesh.material.dispose();
  }
  confetti.length = 0;
}
