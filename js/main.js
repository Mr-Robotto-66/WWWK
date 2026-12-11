import * as THREE from 'three';
import { createScene } from './scene.js';
import { createKieran } from './kieran.js';
import {
  createCavities,
  probe,
  probeSwept,
  frameOf,
  toLocal,
  traceCut,
  traceStitch,
  cancelCut,
  finishCut,
  finishExtract,
  finishStitch,
} from './cavities.js';
import { createTweezers } from './tweezers.js';
import { createAudio } from './audio.js';
import { createUI, saveWin, formatClock, rankFor } from './ui.js';
import { createFX } from './fx.js';
import {
  BLOOD_MAX,
  PAR_SECONDS,
  TOOL_PLANE_Z,
  MAX_STEP_PER_FRAME,
  STAMP_TIME,
  FINALE_TIME,
  HIT_STOP,
  DEFAULT_DIFFICULTY,
  PART_PAR,
  getDifficulty,
} from './config.js';
import { stepPieceWithTwist, isSilentWarning } from './twists.js';

const canvas = document.getElementById('c');
const view = createScene(canvas);
const kieran = createKieran();
view.scene.add(kieran.group);
const cavities = createCavities(kieran.group);
const tweezers = createTweezers();
view.scene.add(tweezers.group);
const audio = createAudio();
const ui = createUI();
const fx = createFX(view.scene, view.camera);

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
const fxWorld = new THREE.Vector3();
const fxNormal = new THREE.Vector3();

let state = 'title';
let difficulty = getDifficulty(DEFAULT_DIFFICULTY);
let paused = false;
let blood = 0;
let score = 0;
let cleanStreak = 0;
let bestStreak = 0;
let timeUsed = 0;
let running = false;
let won = false;
let headUnlocked = false;
let holding = false;
let grabOffsetX = 0;
let grabOffsetY = 0;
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
let phaseLatched = false;
let hitStopT = 0;
let lastCutLocal = { x: 0, y: 0, valid: false };
let lastStitchLocal = { x: 0, y: 0, valid: false };

ui.onStart(startGame);
ui.onAgain(playAgain);
ui.onZoom(zoomOut);
ui.onMute(() => ui.setMuted(audio.toggleMute()));
if (ui.onDifficulty) {
  ui.onDifficulty((id) => {
    difficulty = getDifficulty(id);
    ui.paintRecords(difficulty.id);
  });
}
if (ui.onPause) ui.onPause(togglePause);
if (ui.onResume) ui.onResume(() => setPaused(false));
if (ui.onRestart) ui.onRestart(() => { setPaused(false); freshRound(); });
if (ui.onQuit) ui.onQuit(() => { setPaused(false); returnToTitle(); });
if (ui.onVolume) ui.onVolume((v) => audio.setVolume(v));
if (ui.onChartPick) ui.onChartPick((id) => {
  if (state !== 'overview' || paused) return;
  const cavity = cavities.list.find((c) => c.id === id);
  if (cavity) openCavity(cavity);
});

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

function returnToTitle() {
  running = false;
  paused = false;
  active = null;
  holding = false;
  pointerDown = false;
  audio.setProximity(0);
  audio.setCutSpeed(0);
  audio.setStitchSpeed(0);
  fx.reset();
  parkTweezers();
  ui.hideChart();
  ui.hideStamp();
  ui.hideTooltip();
  if (ui.setPaused) ui.setPaused(false);
  if (ui.setStep) ui.setStep(null);
  view.setDrama(false);
  view.snap(view.overviewPos, view.overviewTarget);
  canvas.style.cursor = 'default';
  state = 'title';
  ui.showTitle(difficulty.id);
}

function setPaused(next) {
  if (state === 'title' || state === 'chart' || state === 'ending' || state === 'finale') return;
  paused = Boolean(next);
  if (paused) {
    audio.setProximity(0);
    audio.setCutSpeed(0);
    audio.setStitchSpeed(0);
    canvas.style.cursor = 'default';
  } else if (state === 'operate') {
    canvas.style.cursor = 'none';
  }
  if (ui.setPaused) ui.setPaused(paused);
}

function togglePause() {
  setPaused(!paused);
}

function freshRound() {
  paused = false;
  blood = 0;
  score = 0;
  cleanStreak = 0;
  bestStreak = 0;
  timeUsed = 0;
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
  phaseLatched = false;
  kieran.group.rotation.z = 0;
  kieran.group.position.y = 0.3;
  kieran.setStress(0);
  hitStopT = 0;
  cavities.reset(difficulty);
  fx.reset();
  view.setDrama(false);
  view.snap(view.overviewPos, view.overviewTarget);
  parkTweezers();
  ui.hideStamp();
  ui.hideTooltip();
  if (ui.setPaused) ui.setPaused(false);
  if (ui.setStep) ui.setStep(null);
  if (ui.setStreak) ui.setStreak(0);
  if (ui.updatePatientChart) ui.updatePatientChart(cavities.list, null);
  ui.setBlood(0);
  ui.setCleared(0);
  ui.setScore(0);
  ui.setTimer(0);
  ui.setZoomVisible(false);
  ui.setHintVisible(false);
  state = 'overview';
}

function frame(now) {
  const rawDt = Math.min(0.05, (now - (frame.last || now)) / 1000);
  frame.last = now;

  if (paused) {
    view.render();
    requestAnimationFrame(frame);
    return;
  }

  if (hitStopT > 0) {
    hitStopT = Math.max(0, hitStopT - rawDt);
    fx.update(rawDt * 0.25);
    view.scene.updateMatrixWorld(true);
    view.render();
    requestAnimationFrame(frame);
    return;
  }

  const dt = rawDt;
  elapsed += dt;

  if (running && !won && state !== 'chart' && state !== 'title' && state !== 'ending') {
    timeUsed += dt;
    if (state === 'operate' && active && !active.done) {
      active.partTime += dt;
    }
    const openWounds = cavities.list.filter((cavity) => (
      cavity.stage === 'open' || cavity.stage === 'extracted'
    )).length;
    if (openWounds > 0) addBlood(openWounds * difficulty.openDrip * dt, false);
  }

  updateFlip(dt);
  updateStamp(dt);
  updateFinale(dt);
  updateDrama(dt);
  updateEnding(dt);

  if (state === 'move' && !view.isMoving()) {
    state = 'operate';
    syncPhase();
    ui.setZoomVisible(true);
    ui.setHintVisible(true);
    canvas.style.cursor = 'none';
  }

  if (state === 'operate') driveTool(dt);
  else {
    warned = 0;
    audio.setCutSpeed(0);
    audio.setStitchSpeed(0);
  }

  const faceTarget = state === 'operate' ? gaze.copy(tweezers.group.position) : null;
  kieran.setWince(state === 'operate' ? warned : 0);
  kieran.setStress(blood / BLOOD_MAX);
  kieran.update(dt, faceTarget);
  cavities.update(dt, elapsed, difficulty.twistStrength, {
    onKickWarn: () => audio.kickWarn(),
    onKickThump: () => {
      audio.kickThump();
      view.addShake(0.42);
    },
  });
  const faceUp = Math.abs(kieran.group.rotation.z) < 1.2;
  for (const marker of cavities.flipMarkers) {
    const cavity = cavities.list.find((item) => item.id === marker.id);
    marker.group.visible = !cavity.done && faceUp;
  }
  tweezers.update(dt);
  fx.update(dt);
  const activeRun = running && !won && state !== 'chart' && state !== 'title' && state !== 'ending';
  const muteProx = isSilentWarning(active);
  const audProx = state === 'operate' && !muteProx ? warned : 0;
  audio.update(dt, audProx, blood, activeRun);
  audio.setProximity(audProx);

  if (running) {
    const cleared = cavities.list.filter((cavity) => cavity.done).length;
    ui.setTimer(timeUsed);
    ui.setBlood(blood);
    ui.setCleared(cleared);
    ui.setScore(score);
  }

  if (state === 'overview') updateHover();
  else {
    ui.hideTooltip();
    if (state !== 'operate') canvas.style.cursor = 'default';
  }

  view.setStress(blood / BLOOD_MAX);
  view.scene.updateMatrixWorld(true);
  view.update(dt);
  view.render();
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

  if (state === 'operate' && active) {
    if (active.stage === 'open') tryGrab();
    else holding = true;
  }
}

function onPointerUp() {
  pointerDown = false;
  if (holding) releaseHold();
}

function onKey(event) {
  if (event.key === 'p' || event.key === 'P') {
    if (state !== 'title' && state !== 'chart') togglePause();
    return;
  }
  if (event.key === 'Escape') {
    event.preventDefault();
    if (paused) setPaused(false);
    else if (state === 'operate' || state === 'move') zoomOut();
    else if (state === 'overview') togglePause();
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
  const flipsOver = cavities.flipMarkers.some((marker) => marker.id === cavity.id);
  if (flipsOver && kieran.group.rotation.z < 1) {
    active = cavity;
    startFlip(Math.PI, () => zoomTo(cavity));
    return;
  }
  if (!flipsOver && kieran.group.rotation.z > 1) {
    active = cavity;
    startFlip(0, () => zoomTo(cavity));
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
  if (active && active.stage === 'closed') cancelCut(active);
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
  if (ui.setStep) ui.setStep(null);
  if (ui.updatePatientChart) ui.updatePatientChart(cavities.list, null);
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
  if (!active || active.stage !== 'open' || active.cooldown > 0 || active.returning) return;
  if (!aimTweezers()) return;
  const local = toLocal(active, cursorHit, localHit);
  const distToPiece = Math.hypot(local.x - active.pieceX, local.y - active.pieceY);
  const pieceProbe = probe(active, active.pieceX, active.pieceY, active.pieceRadius);
  const cursorProbe = probe(active, local.x, local.y, active.tipRadius);
  if (distToPiece > active.grabRadius || pieceProbe.hit || cursorProbe.outside) {
    tweezers.jiggle();
    audio.clunk();
    return;
  }
  holding = true;
  grabOffsetX = active.pieceX - local.x;
  grabOffsetY = active.pieceY - local.y;
  active.prevPieceX = active.pieceX;
  active.prevPieceY = active.pieceY;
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
  if (active && active.carrying) {
    active.carrying = false;
    active.returning = true;
  }
}

function holdToolAt(x, y) {
  active.group.updateWorldMatrix(true, false);
  active.group.getWorldQuaternion(planeQuat);
  pocketWorld.set(x, y, TOOL_PLANE_Z);
  active.group.localToWorld(pocketWorld);
  tweezers.group.position.copy(pocketWorld);
  tweezers.group.quaternion.copy(planeQuat);
  gaze.copy(tweezers.group.position);
}

function holdTweezersAtPocket() {
  holdToolAt(active.pocket.x, active.pocket.y);
}

function syncPhase() {
  phaseLatched = pointerDown;
  if (!active) {
    tweezers.setTool('tweezers');
    if (ui.setStep) ui.setStep(null);
    return;
  }
  if (ui.updatePatientChart) ui.updatePatientChart(cavities.list, active.id);
  if (active.stage === 'closed') {
    tweezers.setTool('scalpel');
    if (ui.setStep) ui.setStep('cut', active);
    ui.setHint('Hold at either glowing ring and follow the line. Esc backs out.');
  } else if (active.stage === 'extracted') {
    tweezers.setTool('needle');
    if (ui.setStep) ui.setStep('stitch', active);
    ui.setHint('Zigzag across the glowing dots to close the wound.');
  } else {
    tweezers.setTool('tweezers');
    if (ui.setStep) ui.setStep('extract', active);
    const twistNote = active.twist && active.twist.hint ? ` ${active.twist.hint}` : '';
    ui.setHint(`Hold to grab and ease into the tray.${twistNote}`);
  }
}

function cavityWorldPoint(cavity, lx, ly, outPos = fxWorld, outNorm = fxNormal) {
  cavity.group.updateWorldMatrix(true, false);
  cavity.group.getWorldQuaternion(planeQuat);
  outNorm.set(0, 0, 1).applyQuaternion(planeQuat);
  outPos.set(lx, ly, TOOL_PLANE_Z);
  cavity.group.localToWorld(outPos);
  return outPos;
}

function driveTool(dt) {
  if (!active) return;
  if (active.stage === 'closed') {
    audio.setStitchSpeed(0);
    driveCut(dt);
  } else if (active.stage === 'extracted') {
    audio.setCutSpeed(0);
    driveStitch(dt);
  } else {
    audio.setCutSpeed(0);
    audio.setStitchSpeed(0);
    driveTweezers(dt);
  }
}

function driveCut(dt) {
  if (!toolArmed) {
    const start = active.guide[0];
    holdToolAt(start.x, start.y);
    warned = 0;
    audio.setCutSpeed(0);
    lastCutLocal.valid = false;
    return;
  }
  if (!aimTweezers()) return;
  if (phaseLatched) {
    if (!pointerDown) phaseLatched = false;
    audio.setCutSpeed(0);
    return;
  }
  if (!pointerDown) {
    audio.setCutSpeed(0);
    lastCutLocal.valid = false;
    return;
  }
  const local = toLocal(active, cursorHit, localHit);
  const speed = lastCutLocal.valid
    ? Math.hypot(local.x - lastCutLocal.x, local.y - lastCutLocal.y) / Math.max(0.008, dt)
    : 0;
  lastCutLocal.x = local.x;
  lastCutLocal.y = local.y;
  lastCutLocal.valid = true;

  const result = traceCut(active, local.x, local.y, difficulty.cutBand);
  audio.setCutSpeed(active.cutDir ? Math.min(1, speed * 1.6) : 0);
  if (result.advanced && Math.random() < 0.35 && result.lead) {
    cavityWorldPoint(active, result.lead.x, result.lead.y);
    fx.bloodBeads(fxWorld, fxNormal, 2);
  }
  if (result.nick) onNick();
  if (result.done) {
    holding = false;
    audio.setCutSpeed(0);
    finishCut(active);
    audio.snip();
    cavityWorldPoint(active, active.pocket.x, active.pocket.y);
    fx.bloodBeads(fxWorld, fxNormal, 8);
    syncPhase();
  }
}

function driveStitch(dt) {
  const knot = active.knotPts[Math.min(active.stitchIndex, active.knotPts.length - 1)];
  if (!toolArmed) {
    holdToolAt(knot.x, knot.y);
    warned = 0;
    audio.setStitchSpeed(0);
    lastStitchLocal.valid = false;
    return;
  }
  if (!aimTweezers()) return;
  if (phaseLatched) {
    if (!pointerDown) phaseLatched = false;
    audio.setStitchSpeed(0);
    return;
  }
  if (!pointerDown) {
    audio.setStitchSpeed(0);
    lastStitchLocal.valid = false;
    return;
  }
  const local = toLocal(active, cursorHit, localHit);
  const speed = lastStitchLocal.valid
    ? Math.hypot(local.x - lastStitchLocal.x, local.y - lastStitchLocal.y) / Math.max(0.008, dt)
    : 0;
  lastStitchLocal.x = local.x;
  lastStitchLocal.y = local.y;
  lastStitchLocal.valid = true;
  audio.setStitchSpeed(Math.min(1, speed * 1.5));

  const result = traceStitch(active, local.x, local.y);
  if (result.advanced) {
    audio.tick();
    const p = result.pt || local;
    cavityWorldPoint(active, p.x, p.y);
    fx.threadPuffs(fxWorld, fxNormal, 7);
  }
  if (result.done) {
    audio.setStitchSpeed(0);
    onStitched();
  }
}

function aimTweezers() {
  if (!active) return false;
  view.scene.updateMatrixWorld(true);
  active.group.updateWorldMatrix(true, false);
  active.group.getWorldPosition(planePoint);
  active.group.getWorldQuaternion(planeQuat);
  planeNormal.set(0, 0, 1).applyQuaternion(planeQuat);
  planePoint.addScaledVector(planeNormal, TOOL_PLANE_Z);
  raycaster.setFromCamera(ndc, view.camera);
  const denom = planeNormal.dot(raycaster.ray.direction);
  if (Math.abs(denom) <= 1e-5) return false;
  const origin = raycaster.ray.origin;
  const t = planePoint.clone().sub(origin).dot(planeNormal) / denom;
  if (t <= 0) return false;
  cursorHit.copy(origin).addScaledVector(raycaster.ray.direction, t);
  tweezers.group.position.copy(cursorHit);
  tweezers.group.quaternion.copy(planeQuat);
  return true;
}

function driveTweezers(dt) {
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

  const prevX = active.pieceX;
  const prevY = active.pieceY;
  if (holding) {
    const local = toLocal(active, cursorHit, localHit);
    const desiredX = local.x + grabOffsetX;
    const desiredY = local.y + grabOffsetY;
    const next = stepPieceWithTwist(
      active,
      desiredX,
      desiredY,
      dt,
      elapsed,
      difficulty.twistStrength,
      MAX_STEP_PER_FRAME
    );
    active.pieceX = next.x;
    active.pieceY = next.y;
  }

  if (active.cooldown > 0 || active.done) {
    warned = 0;
    active.warn = 0;
    return;
  }

  const draggingItem = pointerDown && holding;
  const samples = [];
  if (draggingItem) {
    samples.push(probeSwept(active, prevX, prevY, active.pieceX, active.pieceY, active.pieceRadius));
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

  active.prevPieceX = active.pieceX;
  active.prevPieceY = active.pieceY;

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

function onNick() {
  if (!active || active.cooldown > 0 || blood >= BLOOD_MAX) return;
  active.cooldown = 0.4;
  active.flash = 1;
  active.partNicks += 1;
  audio.nick();
  kieran.triggerNick();
  view.addShake(0.35);
  fx.triggerRedFlash(0.28);
  cavityWorldPoint(active, localHit.x, localHit.y);
  fx.bloodBeads(fxWorld, fxNormal, 11);
  fx.spawnPopup(`NICK -${difficulty.nickBlood}`, fxWorld, 'bad');
  addBlood(difficulty.nickBlood, true);
}

function onBuzz(spark) {
  if (!active || active.cooldown > 0 || blood >= BLOOD_MAX) return;
  active.cooldown = 1;
  active.flash = 1;
  active.partHits += 1;
  active.sparkAt = spark || active.sparkAt;
  active.carrying = false;
  holding = false;
  tweezers.setPinched(false);
  active.returning = true;
  warned = 0;
  active.warn = 0;
  audio.setProximity(0);
  audio.buzz();
  audio.yelp();
  kieran.triggerBuzz();
  hitStopT = HIT_STOP;
  view.addShake(1.05);
  view.punchFov(2.8);
  fx.triggerRedFlash(0.72);
  const hitPt = spark || { x: active.pieceX, y: active.pieceY };
  cavityWorldPoint(active, hitPt.x, hitPt.y);
  fx.sparks(fxWorld, fxNormal, 22);
  fx.bloodBeads(fxWorld, fxNormal, 14);
  fx.spawnPopup(`BUZZ! -${difficulty.metalBlood}`, fxWorld, 'bad');
  addBlood(difficulty.metalBlood, true);
}

function addBlood(amount, flash) {
  if (!running || blood >= BLOOD_MAX) return;
  blood = Math.min(BLOOD_MAX, blood + amount);
  ui.setBlood(blood);
  if (flash) ui.flashBlood();
  if (blood >= BLOOD_MAX) fail('blood');
}

function onExtract() {
  if (!active || active.stage !== 'open') return;
  const cavity = active;
  cavity.carrying = false;
  cavity.pieceX = cavity.mouth.x + cavity.tangent.x * 0.07;
  cavity.pieceY = cavity.mouth.y + cavity.tangent.y * 0.07;
  holding = false;
  tweezers.setPinched(false);
  warned = 0;
  cavity.warn = 0;
  audio.setProximity(0);
  cavityWorldPoint(cavity, cavity.pieceX, cavity.pieceY);
  fx.extractSparkles(fxWorld, fxNormal, 20);
  fx.flyToTray(cavity.piece, fxWorld, () => audio.clink());
  fx.spawnPopup('EXTRACTED!', fxWorld, 'good');
  cavity.stowed = true;
  finishExtract(cavity);
  audio.snip();
  syncPhase();
}

function onStitched() {
  if (!active || active.stage === 'stitched') return;
  const cavity = active;
  finishStitch(cavity);
  holding = false;
  tweezers.setPinched(false);
  warned = 0;
  cavity.warn = 0;

  // Evaluate 3 stars: no wall hits, no nicks, under par time
  const par = (PART_PAR[cavity.id] || 18) * difficulty.parMult;
  const starHits = cavity.partHits === 0 ? 1 : 0;
  const starNicks = cavity.partNicks === 0 ? 1 : 0;
  const starPar = cavity.partTime <= par ? 1 : 0;
  cavity.stars = starHits + starNicks + starPar;
  const clean = cavity.partHits === 0 && cavity.partNicks === 0;
  if (clean) {
    cleanStreak += 1;
    bestStreak = Math.max(bestStreak, cleanStreak);
  } else {
    cleanStreak = 0;
  }
  const streakMult = 1 + Math.min(3, Math.max(0, cleanStreak - 1)) * 0.25;
  const pts = Math.round(cavity.points * difficulty.scoreMult * streakMult);
  cavity.earnedPoints = pts;
  score += pts;

  audio.setProximity(0);
  audio.chime();
  kieran.triggerRelief();
  cavityWorldPoint(cavity, cavity.pocket.x, cavity.pocket.y);
  fx.threadPuffs(fxWorld, fxNormal, 12);
  fx.extractSparkles(fxWorld, fxNormal, 16);
  const label = cleanStreak >= 2 ? `+${pts} (x${streakMult.toFixed(2).replace(/\.00$/, '')})` : `+${pts}`;
  fx.spawnPopup(label, fxWorld, 'gold');

  ui.showStamp(cavity, { stars: cavity.stars, streak: cleanStreak, streakMult, pts });
  ui.setZoomVisible(false);
  ui.setHintVisible(false);
  if (ui.setStep) ui.setStep(null);
  if (ui.setStreak) ui.setStreak(cleanStreak);
  if (ui.updatePatientChart) ui.updatePatientChart(cavities.list, null);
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
  kieran.triggerRelief();
  audio.fanfare();
  fx.confetti(new THREE.Vector3(0, 0.85, 1.05), 120);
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
  audio.buzz();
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
  showChart(bleedPayload());
}

function showChart(payload) {
  state = 'chart';
  running = false;
  ui.hideStamp();
  ui.hideTooltip();
  ui.setZoomVisible(false);
  ui.setHintVisible(false);
  if (ui.setStep) ui.setStep(null);
  ui.showChart(payload);
}

function winPayload() {
  const timeBonus = Math.max(0, Math.round((PAR_SECONDS - timeUsed) * 100));
  const vial = Math.round(Math.max(0, BLOOD_MAX - blood) * 50);
  const totalStars = cavities.list.reduce((sum, c) => sum + (c.stars || 0), 0);
  const starBonus = totalStars * 150;
  const total = score + timeBonus + vial + starBonus;
  const rank = rankFor(total);
  saveWin(difficulty.id, total, timeUsed * 1000, totalStars);
  ui.paintRecords(difficulty.id);
  return {
    won: true,
    difficulty: difficulty.label,
    headline: 'PATIENT CURED!',
    sub: 'Official Diagnosis: It Was All In His Head.',
    rows: chartRows(),
    stats: [
      ['Difficulty', difficulty.label],
      ['Time used', formatClock(timeUsed)],
      ['Blood lost', `${Math.round(blood)}%`],
      ['Stars earned', `${totalStars}/24`],
      ['Best streak', bestStreak >= 2 ? `${bestStreak} clean` : '—'],
      ['Base score', String(score)],
      ['Time bonus', String(timeBonus)],
      ['Vial bonus', String(vial)],
      ['Star bonus', String(starBonus)],
      ['Total', String(total)],
    ],
    total,
    rankGrade: rank.grade,
    rank: `${rank.grade}-Rank: ${rank.title}`,
  };
}

function bleedPayload() {
  const totalStars = cavities.list.reduce((sum, c) => sum + (c.stars || 0), 0);
  return {
    won: false,
    difficulty: difficulty.label,
    headline: 'BLED OUT!',
    sub: 'Kieran is heading straight to WebMD.',
    rows: chartRows(),
    stats: [
      ['Difficulty', difficulty.label],
      ['Time used', formatClock(timeUsed)],
      ['Blood lost', `${Math.round(blood)}%`],
      ['Stars earned', `${totalStars}/24`],
      ['Base score', String(score)],
      ['Time bonus', '0'],
      ['Vial bonus', '0'],
      ['Total', String(score)],
    ],
    total: score,
    rankGrade: 'F',
    rank: 'Rank withheld. The chart ran red.',
  };
}

function chartRows() {
  return cavities.list.map((cavity) => ({
    id: cavity.id,
    name: cavity.name,
    ailment: cavity.ailment,
    points: cavity.earnedPoints || cavity.points,
    done: cavity.done,
    stars: cavity.stars || 0,
  }));
}

function parkTweezers() {
  tweezers.setTool('tweezers');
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
  const marker = cavities.flipMarkers.find((item) => item.id === cavity.id);
  const target = marker ? marker.group : cavity.group;
  target.getWorldPosition(hoverPoint);
  hoverPoint.project(view.camera);
  const x = (hoverPoint.x * 0.5 + 0.5) * window.innerWidth;
  const y = (-hoverPoint.y * 0.5 + 0.5) * window.innerHeight;
  let label = cavity.name;
  if (cavity.locked) label = 'Head — Locked';
  else if (cavity.stage === 'open' || cavity.stage === 'extracted') label = `${cavity.name} — Open`;
  ui.showTooltip(label, x, y);
}

window.__wwwk = {
  getState: () => ({
    state,
    paused,
    difficulty: difficulty.id,
    blood,
    score,
    cleanStreak,
    timeUsed,
    activeId: active ? active.id : null,
    activeStage: active ? active.stage : null,
  }),
  setDifficulty: (id) => {
    difficulty = getDifficulty(id);
    ui.paintRecords(difficulty.id);
  },
  cavities: () => cavities.list,
  probe,
  probeSwept,
  fx,
  kieran,
  openCavityById: (id) => {
    const c = cavities.list.find((item) => item.id === id);
    if (c) openCavity(c);
  },
  toolScreenPos: () => {
    const p = tweezers.group.position.clone().project(view.camera);
    return {
      x: (p.x * 0.5 + 0.5) * window.innerWidth,
      y: (-p.y * 0.5 + 0.5) * window.innerHeight,
    };
  },
  localToScreen: (cavity, lx, ly) => {
    const v = new THREE.Vector3(lx, ly, TOOL_PLANE_Z);
    cavity.group.localToWorld(v);
    v.project(view.camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
    };
  },
};
