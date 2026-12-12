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
  chooseRoute,
  resetProcedure,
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
import { beginAction, moveAction, endAction, advanceHazards } from './twists.js';
import { stepFor, hintFor, updateAvailability, awardsFor } from './procedures.js';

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
let pending = null;
let coverUsed = false;
let incident = '';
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
ui.onRecovery(recover);
ui.onSkip(skipBeat);
ui.onRoute(route => {
  if (paused || state !== 'operate' || stepFor(active) !== 'choose') return;
  chooseRoute(active, route, difficulty);
  syncPhase();
});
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
window.addEventListener('pointercancel', onPointerUp);
window.addEventListener('resize', () => {
  if (active && (state === 'operate' || state === 'move')) {
    const framed = frameOf(active);
    view.snap(framed.cam, framed.look);
  }
});
window.addEventListener('blur', () => {
  if (state === 'operate') setPaused(true);
});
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
  flip = null;
  kieran.group.rotation.z = 0;
  kieran.group.position.y = 0.3;
  ui.setRoutes(null);
  ui.setRecovery(null);
  ui.setFinale(false);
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
  if (!running || won) return;
  paused = Boolean(next);
  if (paused) {
    onPointerUp();
    ui.setRoutes(null);
    audio.setProximity(0);
    audio.setCutSpeed(0);
    audio.setStitchSpeed(0);
    canvas.style.cursor = 'default';
  } else if (state === 'operate') {
    syncPhase();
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
  pending = null;
  coverUsed = false;
  incident = '';
  ui.setCoverUsed(false);
  ui.setRecovery(null);
  ui.setFinale(false);
  ui.setRoutes(null);
  holding = false;
  active = null;
  pointerDown = false;
  stampT = 0;
  finaleT = 0;
  dramaT = 0;
  endTimer = 0;
  flip = null;
  warned = 0;
  phaseLatched = false;
  kieran.group.rotation.z = 0;
  kieran.group.position.y = 0.3;
  kieran.setStress(0);
  hitStopT = 0;
  cavities.reset(difficulty);
  updateAvailability(cavities.list, pending, headUnlocked);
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

  if (running && state === 'operate' && active && !active.done) {
    timeUsed += dt;
    active.partTime += dt;
    if (active.stage !== 'closed' && active.id !== 'tongue') {
      addBlood(difficulty.openDrip * dt, false, 'The wound stayed open too long.');
    }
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
  }

  if (state === 'operate') {
    advanceHazards(active, dt, difficulty.twistStrength, audio);
    if (active.stage === 'open') ui.setHint(hintFor(active));
    driveTool(dt);
  } else {
    warned = 0;
    audio.setCutSpeed(0);
    audio.setStitchSpeed(0);
  }

  const faceTarget = state === 'operate' ? gaze.copy(tweezers.group.position) : null;
  kieran.setWince(state === 'operate' ? warned : 0);
  kieran.setStress(blood / BLOOD_MAX);
  kieran.update(dt, faceTarget);
  cavities.update(dt, elapsed);
  const faceUp = Math.abs(kieran.group.rotation.z) < 1.2;
  const overview = state === 'overview' || state === 'drama';
  for (const c of cavities.list) {
    c.group.visible = overview ? ((!c.locked && !c.done) || c.id === 'head') :
      c === active && ['move', 'operate', 'recovery', 'ending'].includes(state);
  }
  for (const marker of cavities.flipMarkers) {
    const cavity = cavities.list.find((item) => item.id === marker.id);
    marker.group.visible = overview && !cavity.done && !cavity.locked && faceUp;
  }
  tweezers.update(dt);
  fx.update(dt);
  const activeRun = running && !won && state !== 'chart' && state !== 'title' && state !== 'ending';
  const audProx = state === 'operate' ? warned : 0;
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
  if (paused || event.isPrimary === false) return;
  const rect = canvas.getBoundingClientRect();
  ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  if (state === 'operate') toolArmed = true;
}

function onPointerDown(event) {
  if (paused || event.button !== 0 || !event.isPrimary) return;
  if (state === 'stamp' || state === 'finale') return skipBeat();
  if (state !== 'overview' && state !== 'operate') return;
  if (state === 'operate' && stepFor(active) === 'choose') return;
  onPointerMove(event);
  pointerDown = true;
  try { canvas.setPointerCapture(event.pointerId); } catch { /* already released */ }

  if (state === 'overview') {
    const hit = pickCavity();
    if (hit) openCavity(hit);
    return;
  }

  if (state === 'operate' && active) {
    if (active.stage !== 'open') holding = true;
    else if (stepFor(active) === 'extract') tryGrab();
    else if (aimTweezers()) {
      holding = beginAction(active, toLocal(active, cursorHit, localHit), audio);
      tweezers.setPinched(holding);
    }
  }
}

function onPointerUp(event) {
  if (event?.isPrimary === false) return;
  // Touch devices can coalesce the last move into pointerup. Test that final
  // position before dropping the piece or releasing the thread.
  if (event?.type === 'pointerup' && holding && !paused && state === 'operate') {
    onPointerMove(event);
    driveTool(0);
  }
  pointerDown = false;
  phaseLatched = false;
  if (holding) releaseHold();
}

function onKey(event) {
  if (!paused && ['stamp', 'finale'].includes(state) && ['Escape', 'Enter', ' '].includes(event.key)) {
    event.preventDefault();
    if (!event.repeat) skipBeat();
    return;
  }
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
  for (const { object } of raycaster.intersectObjects(cavities.hits, false)) {
    const c = cavities.list.find(item => item.id === object.userData.cavityId);
    if (c && !c.done && !c.locked) return c;
  }
  return null;
}

function openCavity(cavity) {
  if (paused || state !== 'overview' || cavity.done || cavity.locked) return;
  pending = cavity;
  updateAvailability(cavities.list, pending, headUnlocked);
  ui.updatePatientChart(cavities.list, cavity.id);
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
  if (paused || (state !== 'operate' && state !== 'move')) return;
  onPointerUp();
  ui.setRoutes(null);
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
  updateAvailability(cavities.list, pending, headUnlocked);
  ui.updatePatientChart(cavities.list, null);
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
  const s = active.twistState;
  s.grabs++;
  s.firstWave ??= s.waveIndex;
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
  } else if (active?.stage === 'open') {
    endAction(active, audio);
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
  holdToolAt(active.pieceX, active.pieceY);
}

function syncPhase() {
  phaseLatched = pointerDown;
  toolArmed = false;
  lastCutLocal.valid = lastStitchLocal.valid = false;
  if (!active) {
    tweezers.setTool('tweezers');
    if (ui.setStep) ui.setStep(null);
    return;
  }
  const step = stepFor(active);
  ui.updatePatientChart(cavities.list, active.id);
  ui.setRoutes(step === 'choose' ? active : null);
  ui.setStep(step, active);
  ui.setHint(hintFor(active));
  canvas.style.cursor = step === 'choose' ? 'default' : 'none';
  tweezers.setTool(({ cut: 'scalpel', stitch: 'needle' })[step] || 'tweezers');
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
  const step = stepFor(active);
  if (step === 'choose') return parkTweezers();
  if (active.stage === 'closed') {
    audio.setStitchSpeed(0);
    driveCut(dt);
  } else if (active.stage === 'extracted') {
    audio.setCutSpeed(0);
    driveStitch(dt);
  } else {
    audio.setCutSpeed(0);
    audio.setStitchSpeed(0);
    if (step === 'extract') driveTweezers();
    else {
      if (!toolArmed) {
        const p = active.challenge, s = active.twistState;
        const start = p.points?.[s.loopIndex] ?? p.band?.position ?? s.flower;
        return holdToolAt(start.x, start.y);
      }
      if (!aimTweezers() || !holding || phaseLatched) return;
      if (!moveAction(active, toLocal(active, cursorHit, localHit), dt, audio)) return;
      holding = false;
      tweezers.setPinched(false);
      if (step === 'untie') return onStitched();
      if (step === 'compress') finishExtract(active);
      syncPhase();
    }
  }
}

function driveCut(dt) {
  if (!toolArmed) {
    const start = active.cutDir ? active.cutFrontMarker.position : active.guide[0];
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
    advanceHazards(active, 0, difficulty.twistStrength, audio);
    audio.snip();
    cavityWorldPoint(active, active.pocket.x, active.pocket.y);
    fx.bloodBeads(fxWorld, fxNormal, 8);
    syncPhase();
  }
}

function driveStitch(dt) {
  const idx = active.stitchDir === -1 ? active.knotPts.length - 1 - active.stitchIndex : active.stitchIndex;
  const knot = active.knotPts[idx];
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

  const prevX = active.pieceX;
  const prevY = active.pieceY;
  if (holding) {
    const local = toLocal(active, cursorHit, localHit);
    const desiredX = local.x + grabOffsetX;
    const desiredY = local.y + grabOffsetY;
    const dx = desiredX - prevX, dy = desiredY - prevY;
    const fraction = Math.min(1, MAX_STEP_PER_FRAME / (Math.hypot(dx, dy) || 1));
    active.pieceX += dx * fraction;
    active.pieceY += dy * fraction;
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
  fx.spawnPopup(`+${difficulty.nickBlood}% LOSS`, fxWorld, 'bad');
  addBlood(difficulty.nickBlood, true, 'The scalpel strayed from the line.');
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
  const s = active.twistState;
  if (active.id === 'head' && s.down) s.rejected = true;
  if (active.id === 'stomach' && s.striking) s.hiccups++;
  fx.spawnPopup(`+${difficulty.metalBlood}% LOSS`, fxWorld, 'bad');
  addBlood(difficulty.metalBlood, true, s.striking ? s.incident : 'The tweezers or exhibit touched metal.');
}

function addBlood(amount, flash, reason) {
  if (!running || blood >= BLOOD_MAX) return;
  blood = Math.min(BLOOD_MAX, blood + amount);
  ui.setBlood(blood);
  if (flash) ui.flashBlood();
  if (blood >= BLOOD_MAX) {
    incident = `${active.name}: ${reason}`;
    fail();
  }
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
  fx.flyToTray(cavity.piece, fxWorld, () => cavity.id === 'foot' ? audio.thud() : audio.clink(), cavity.id);
  fx.spawnPopup('EXTRACTED!', fxWorld, 'good');
  cavity.stowed = true;
  finishExtract(cavity);
  audio.snip();
  if (!cavity.proc.steps.includes('stitch')) return onStitched();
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

  pending = null;
  onPointerUp();
  const par = (PART_PAR[cavity.id] || 18) * difficulty.parMult;
  cavity.awards = awardsFor(cavity, par);
  cavity.stars = cavity.awards.filter(Boolean).length;
  const clean = cavity.awards[0];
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

  parkTweezers();
  view.pullBack();
  audio.stamp();
  ui.showStamp(cavity, { stars: cavity.stars, streak: cleanStreak, streakMult, pts });
  ui.setZoomVisible(false);
  ui.setHintVisible(false);
  if (ui.setStep) ui.setStep(null);
  if (ui.setStreak) ui.setStreak(cleanStreak);
  ui.setScore(score);
  ui.setCleared(cavities.list.filter((item) => item.done).length);
  if (cavity.id === 'head') won = true;
  state = 'stamp';
  stampT = 0;
}

function skipBeat() {
  if (paused) return;
  if (state === 'stamp') updateStamp(STAMP_TIME);
  else if (state === 'finale') updateFinale(FINALE_TIME);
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
  ui.hideStamp();
  ui.setFinale(true);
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
  ui.setFinale(false);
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
    updateAvailability(cavities.list, null, true);
    ui.updatePatientChart(cavities.list, null);
    view.setDrama(false);
    state = 'overview';
  }
}

function recover(retry) {
  if (state !== 'recovery') return;
  ui.setRecovery(null);
  if (!retry) {
    state = 'ending';
    return;
  }
  coverUsed = true;
  cleanStreak = 0;
  blood = BLOOD_MAX / 2;
  ui.setBlood(blood);
  ui.setCoverUsed(true);
  ui.setStreak(0);
  fx.removeExhibit(active.id);
  resetProcedure(active, true);
  running = true;
  hitStopT = 0;
  zoomTo(active);
}

function fail() {
  if (won || state === 'chart' || state === 'ending') return;
  running = false;
  flip = null;
  onPointerUp();
  tweezers.setPinched(false);
  warned = 0;
  audio.setProximity(0);
  audio.buzz();
  endTimer = 0;
  state = coverUsed ? 'ending' : 'recovery';
  ui.setStep(null);
  ui.setRoutes(null);
  if (!coverUsed) ui.setRecovery(active, incident);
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
  const timeBonus = Math.max(0, Math.round((PAR_SECONDS - timeUsed / difficulty.parMult) * 50));
  const vial = Math.round(Math.max(0, BLOOD_MAX - blood) * 50);
  const totalStars = cavities.list.reduce((sum, c) => sum + (c.stars || 0), 0);
  const starBonus = totalStars * 150;
  const total = score + timeBonus + vial + starBonus;
  const rank = rankFor(total, coverUsed);
  saveWin(difficulty.id, total, timeUsed * 1000, totalStars);
  ui.paintRecords(difficulty.id);
  return {
    won: true,
    difficulty: difficulty.label,
    headline: 'Fit to disagree.',
    sub: 'Both opinions are in Kieran’s handwriting.' + (coverUsed ? ' Cover-up filed. Grade capped at A.' : ''),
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
    headline: 'Incident report',
    sub: `${incident} ${coverUsed ? 'Emergency cover already used.' : 'Cover-up declined.'}`,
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
    finding: cavity.proc.finding,
    objection: cavity.proc.objection,
    objective: cavity.proc.objective,
    awards: cavity.awards,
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
  const label = `${cavity.resume ? 'Resume: ' : ''}${cavity.name} — ${cavity.ailment}`;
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
    step: active && !active.done ? stepFor(active) : null,
    coverUsed,
    holding,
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
