import * as THREE from 'three';
import {
  TIP_RADIUS,
  WARN_PAD,
  GRAB_RADIUS,
  TOOL_PLANE_Z,
  CUT_REACH,
  NICK_BAND,
  STITCH_HIT_RADIUS,
  getDifficulty,
} from './config.js';
import {
  resetTwistState,
  buildChallenge,
  presentChallenge,
  extraWallSegments,
} from './twists.js';
import { procedures } from './procedures.js';

const DEFS = [
  {
    id: 'ear',
    name: 'Ear',
    ailment: 'Selective Hearing',
    diagnosis: 'Hears what he wants to hear.',
    surface: 'skin',
    points: 400,
    piece: 'earplug',
    pieceRadius: 0.02,
    position: [0.2, 0.38, 1.0],
    normal: [0.15, 1, 0],
    exit: [1, 0, 0],
    camDist: 0.58,
    pts: [[0, -0.115], [0, 0], [0, 0.105]],
    altPts: [[0, -0.115], [0.015, 0], [0, 0.105]],
    widths: [0.058, 0.054, 0.048],
    trayHalf: 0.055,
    trayDepth: 0.06,
  },
  {
    id: 'tongue',
    name: 'Tongue',
    ailment: 'Tongue-Tied',
    diagnosis: 'Talks too much about his symptoms.',
    surface: 'skin',
    points: 500,
    piece: 'bow',
    pieceRadius: 0.02,
    position: [0, 0.39, 0.86],
    normal: [0, 1, 0],
    exit: [1, 0, 0],
    camDist: 0.56,
    pts: [[0, -0.065], [0, 0.005], [0, 0.07]],
    altPts: [[0, -0.065], [-0.014, 0.005], [0, 0.07]],
    widths: [0.05, 0.046, 0.038],
    trayHalf: 0.05,
    trayDepth: 0.055,
  },
  {
    id: 'shoulder',
    name: 'Shoulder',
    ailment: 'Chip on the Shoulder',
    diagnosis: 'Mildly dramatic.',
    surface: 'hoodie',
    points: 600,
    piece: 'chip',
    pieceRadius: 0.026,
    position: [-0.28, -0.2, 0.5],
    normal: [0, -1, 0],
    exit: [-1, 0, 0],
    camDist: 0.7,
    pts: [[0, -0.085], [0.028, -0.01], [0, 0.07]],
    altPts: [[-0.018, -0.13], [0.04, -0.004], [0, 0.115]],
    widths: [0.057, 0.044, 0.042],
    trayHalf: 0.06,
    trayDepth: 0.07,
  },
  {
    id: 'back',
    name: 'Back',
    ailment: 'Kinked Spring',
    diagnosis: 'Slept on it weird.',
    surface: 'hoodie',
    points: 800,
    piece: 'spring',
    pieceRadius: 0.022,
    position: [0, -0.2, 0.12],
    normal: [0, -1, 0],
    exit: [1, 0, 0],
    camDist: 0.72,
    pts: [[0, -0.11], [0, 0], [0, 0.13]],
    widths: [0.064, 0.063, 0.058],
    trayHalf: 0.06,
    trayDepth: 0.07,
  },
  {
    id: 'stomach',
    name: 'Stomach',
    ailment: 'Drama Butterflies',
    diagnosis: 'Just hungry.',
    surface: 'hoodie',
    points: 700,
    piece: 'butterfly',
    pieceRadius: 0.026,
    position: [0.12, 0.2, 0.05],
    normal: [0, 1, 0],
    exit: [1, 0, 0],
    camDist: 0.72,
    pts: [[0, -0.132], [0, 0], [0, 0.11]],
    altPts: [[-0.018, -0.132], [0.015, 0], [0, 0.11]],
    widths: [0.075, 0.062, 0.048],
    trayHalf: 0.065,
    trayDepth: 0.07,
  },
  {
    id: 'knee',
    name: 'Knee',
    ailment: 'Creaky Hinge',
    diagnosis: 'Just needs WD-40.',
    surface: 'pants',
    points: 900,
    piece: 'gear',
    pieceRadius: 0.022,
    position: [0.16, 0.14, -0.82],
    normal: [0, 1, 0],
    exit: [1, 0, 0],
    camDist: 0.62,
    pts: [[-0.08, 0], [-0.03, 0], [0.01, 0.02], [0.03, 0.06], [0.03, 0.12]],
    altPts: [[-0.075, -0.01], [-0.022, 0.01], [0.015, 0.025], [0.028, 0.068], [0.03, 0.12]],
    widths: [0.058, 0.052, 0.05, 0.048, 0.046],
    trayHalf: 0.055,
    trayDepth: 0.06,
  },
  {
    id: 'foot',
    name: 'Foot',
    ailment: 'Phantom Stub',
    diagnosis: "Didn't even hit the furniture.",
    surface: 'pants',
    points: 1000,
    piece: 'brick',
    pieceRadius: 0.02,
    position: [-0.16, 0.04, -1.18],
    normal: [0, 1, 0],
    exit: [0, 0, -1],
    camDist: 0.74,
    pts: [[0, -0.14], [0, -0.063], [0, -0.012], [0, 0.045], [0, 0.12]],
    widths: [0.056, 0.055, 0.055, 0.054, 0.05],
    trayHalf: 0.05,
    trayDepth: 0.055,
  },
  {
    id: 'head',
    name: 'Head',
    ailment: 'The Real Problem',
    diagnosis: 'It was all in his head.',
    surface: 'skin',
    points: 1500,
    piece: 'thought',
    pieceRadius: 0.018,
    position: [0, 0.412, 1.18],
    normal: [0, 1, 0.12],
    exit: [0, 0, 1],
    camDist: 0.79,
    pts: [[0, -0.16], [0, -0.065], [0, 0], [0, 0.06], [0, 0.145]],
    widths: [0.053, 0.048, 0.048, 0.048, 0.046],
    trayHalf: 0.048,
    trayDepth: 0.05,
    locked: true,
  },
];

export function resetProcedure(c, retry = false) {
  Object.assign(c, {
    done: false, stage: c.id === 'tongue' ? 'open' : 'closed',
    cutDist: 0, cutDir: 0, stitchIndex: 0, stitchDist: 0, stitchDir: 0,
    openAmt: 0, stowed: false, returning: false, carrying: false,
    cooldown: 0, warn: 0, flash: 0, startPulse: 0, sparkAt: null,
    partHits: 0, partNicks: 0, partTime: retry ? c.partTime : 0,
    stars: 0, earnedPoints: 0, awards: [], resume: retry,
    route: retry ? c.route : null,
    pieceX: c.pocket.x, pieceY: c.pocket.y,
    prevPieceX: c.pocket.x, prevPieceY: c.pocket.y,
  });
  c.piece.visible = false;
  resetTwistState(c);
}

export function chooseRoute(c, route, difficulty) {
  const wide = route === 'wide';
  c.route = route;
  rebuildCavityGeometry(c, difficulty.channelScale * (wide ? 1.42 : 1),
    c.mirror, wide ? c.def.altPts : c.def.pts);
  resetTwistState(c);
}

export function createCavities(parent) {
  const list = [];
  const hits = [];
  const hazard = hazardTexture();
  let rattle = 0;
  let unlocking = false;
  let unlockT = 0;

  for (const def of DEFS) {
    const cavity = buildCavity(def, hazard);
    parent.add(cavity.group);
    list.push(cavity);
    if (def.id !== 'back' && def.id !== 'shoulder') hits.push(cavity.hit);
  }

  const flipMarkers = [
    buildFlipMarker('back', [-0.22, 0.2, -0.04]),
    buildFlipMarker('shoulder', [-0.4, 0.22, 0.58]),
  ];
  for (const marker of flipMarkers) {
    parent.add(marker.group);
    hits.push(marker.hit);
  }

  const head = list.find((cavity) => cavity.id === 'head');

  function reset(diffConfig = getDifficulty()) {
    rattle = 0;
    unlocking = false;
    unlockT = 0;
    const scale = diffConfig.channelScale || 1;
    for (const cavity of list) {
      const useAlt = cavity.id !== 'shoulder' && cavity.def.altPts && Math.random() < 0.5;
      const mirror = cavity.id !== 'knee' && Math.random() < 0.5;
      rebuildCavityGeometry(cavity, scale, mirror, useAlt ? cavity.def.altPts : null);
      resetProcedure(cavity);
      cavity.locked = cavity.id === 'head';
      if (cavity.lock) {
        cavity.lock.visible = true;
        cavity.lock.position.set(cavity.pocket.x, cavity.pocket.y, 0.078);
        cavity.lock.rotation.set(0, 0, 0);
      }
      if (cavity.tape) {
        cavity.tape.visible = true;
        cavity.tape.scale.set(1, 1, 1);
      }
    }
  }

  function update(dt, elapsed) {
    if (rattle > 0 && head.lock) {
      rattle = Math.max(0, rattle - dt);
      head.lock.rotation.z = rattle > 0 ? Math.sin((0.4 - rattle) * 55) * 0.28 : 0;
    }

    if (unlocking && head.locked) {
      unlockT += dt;
      const u = Math.min(1, unlockT / 0.9);
      head.lock.position.set(head.pocket.x + u * 0.22, head.pocket.y + u * 0.08, 0.078 + u * 0.4);
      head.lock.rotation.z = u * 2.4;
      head.tape.scale.x = Math.max(0.001, 1 - u);
      if (u >= 1) {
        head.locked = false;
        head.lock.visible = false;
        head.tape.visible = false;
        unlocking = false;
      }
    }

    for (const cavity of list) {
      cavity.cooldown = Math.max(0, cavity.cooldown - dt);
      cavity.flash = Math.max(0, cavity.flash - dt * 1.6);
      cavity.startPulse = Math.max(0, (cavity.startPulse || 0) - dt * 2.5);
      if (cavity.returning && !cavity.carrying) {
        cavity.pieceX += (cavity.pocket.x - cavity.pieceX) * Math.min(1, dt * 8);
        cavity.pieceY += (cavity.pocket.y - cavity.pieceY) * Math.min(1, dt * 8);
        if (Math.hypot(cavity.pieceX - cavity.pocket.x, cavity.pieceY - cavity.pocket.y) < 0.004) {
          cavity.pieceX = cavity.pocket.x;
          cavity.pieceY = cavity.pocket.y;
          cavity.returning = false;
        }
        cavity.prevPieceX = cavity.pieceX;
        cavity.prevPieceY = cavity.pieceY;
      }
      cavity.piece.position.set(cavity.pieceX, cavity.pieceY, TOOL_PLANE_Z);
      presentCavity(cavity, dt, elapsed);
      presentChallenge(cavity, elapsed);
      paintRim(cavity, elapsed);
      paintSparks(cavity, elapsed);
      cavity.trayMat.emissiveIntensity = cavity.carrying ? 0.85 : 0.26;
    }

    const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(elapsed * 3));
    for (const marker of flipMarkers) {
      const cavity = list.find((item) => item.id === marker.id);
      marker.group.visible = !cavity.done && !cavity.locked;
      marker.mat.emissiveIntensity = cavity.done ? 0 : 0.2 + pulse * 0.8;
    }
  }

  return {
    list,
    hits,
    flipMarkers,
    update,
    reset,
    rattleHead() { rattle = 0.4; },
    unlockHead() {
      if (!head.locked || unlocking) return;
      unlocking = true;
      unlockT = 0;
    },
    isHeadLocked() { return head.locked; },
  };
}

function inMouthCorridor(cavity, x, y, radius) {
  const dx = x - cavity.mouth.x;
  const dy = y - cavity.mouth.y;
  const past = dx * cavity.tangent.x + dy * cavity.tangent.y;
  const lat = dx * cavity.side.x + dy * cavity.side.y;
  const inTray = past > 0.012 && past < cavity.trayDepth + 0.06 && Math.abs(lat) < cavity.trayHalf;
  const inApproach = past >= -0.012 && past <= 0.016 && Math.abs(lat) < Math.max(0.01, cavity.trayHalf - radius * 0.35);
  return { inTray, inApproach };
}

export function probe(cavity, x, y, radius) {
  let minWall = Infinity;
  let spark = null;
  const allWalls = cavity.walls.concat(extraWallSegments(cavity));
  for (const [a, b] of allWalls) {
    const closest = closestOnSegment(x, y, a, b);
    const dist = Math.hypot(closest.x - x, closest.y - y);
    if (dist < minWall) {
      minWall = dist;
      spark = closest;
    }
  }

  const warn = minWall < radius + cavity.warnPad
    ? Math.min(1, (radius + cavity.warnPad - minWall) / cavity.warnPad)
    : 0;

  if (minWall < radius) return { hit: true, tray: false, warn: 1, spark };

  const mouth = inMouthCorridor(cavity, x, y, radius);
  if (mouth.inTray) return { hit: false, tray: true, warn: 0, spark };
  if (mouth.inApproach || pointInPoly(x, y, cavity.safe)) {
    return { hit: false, tray: false, warn, spark };
  }

  return { hit: true, tray: false, warn: 1, outside: true, spark };
}

export function probeSwept(cavity, x0, y0, x1, y1, radius) {
  const p0 = { x: x0, y: y0 };
  const p1 = { x: x1, y: y1 };
  let minWall = Infinity;
  let hitSpark = null;
  const allWalls = cavity.walls.concat(extraWallSegments(cavity));
  for (const [a, b] of allWalls) {
    const res = segmentToSegmentDist(p0, p1, a, b);
    if (res.dist < minWall) {
      minWall = res.dist;
      hitSpark = res.onB;
    }
  }
  if (minWall < radius) {
    return { hit: true, tray: false, warn: 1, spark: hitSpark };
  }

  const moveLen = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(moveLen / 0.015));
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const sx = x0 + (x1 - x0) * t;
    const sy = y0 + (y1 - y0) * t;
    const res = probe(cavity, sx, sy, radius);
    if (res.hit || res.tray) return res;
  }

  return probe(cavity, x1, y1, radius);
}

export function frameOf(cavity) {
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  cavity.group.updateWorldMatrix(true, false);
  cavity.group.getWorldPosition(pos);
  cavity.group.getWorldQuaternion(quat);
  const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(quat);
  const tangent = new THREE.Vector3(0, 1, 0).applyQuaternion(quat);
  // Leave a finger's margin outside both bow loops and the mirrored parking bays.
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const distance = Math.max(cavity.camDist, 0.46 / aspect, window.innerHeight < 650 ? 0.88 : 0);
  const look = pos.clone()
    .addScaledVector(normal, TOOL_PLANE_Z)
    .addScaledVector(tangent, -0.008);
  const cam = pos.clone()
    .addScaledVector(normal, distance + TOOL_PLANE_Z)
    .addScaledVector(tangent, -distance * 0.24);
  return { cam, look, normal, pos };
}

export function toLocal(cavity, world, target) {
  target.copy(world);
  cavity.group.worldToLocal(target);
  return target;
}

export function traceCut(cavity, x, y, cutBand = 0.032) {
  if (cavity.stage !== 'closed') return { nick: false, done: false, advanced: false };
  const meas = cavity.guideMeas;
  const sample = sampleGuide(meas, x, y);
  if (!cavity.cutDir) {
    const dir = chooseDir(meas, sample, cutBand);
    if (!dir) {
      cavity.startPulse = 1;
      return { nick: false, done: false, advanced: false, offStart: true };
    }
    cavity.cutDir = dir;
  }
  const before = cavity.cutDist;
  const step = advanceTrace(meas, sample, cavity.cutDir, cavity.cutDist, cutBand);
  cavity.cutDist = step.next;
  const lead = pointAlong(meas, step.leadAlong);
  const fromLead = Math.hypot(x - lead.x, y - lead.y);
  return {
    nick: !step.done && fromLead > NICK_BAND,
    done: step.done,
    advanced: cavity.cutDist > before + 0.001,
    lead,
  };
}

export function traceStitch(cavity, x, y) {
  if (cavity.stage !== 'extracted') {
    return { nick: false, done: cavity.stage === 'stitched', advanced: false };
  }
  const pts = cavity.knotPts;
  const total = pts.length;
  if (!cavity.stitchDir) {
    const d0 = Math.hypot(x - pts[0].x, y - pts[0].y);
    const dLast = Math.hypot(x - pts[total - 1].x, y - pts[total - 1].y);
    if (d0 <= STITCH_HIT_RADIUS && d0 <= dLast) {
      cavity.stitchDir = 1;
      cavity.stitchIndex = 1;
      return { nick: false, done: false, advanced: true, pt: pts[0] };
    }
    if (dLast <= STITCH_HIT_RADIUS) {
      cavity.stitchDir = -1;
      cavity.stitchIndex = 1;
      return { nick: false, done: false, advanced: true, pt: pts[total - 1] };
    }
    return { nick: false, done: false, advanced: false };
  }

  const targetIdx = cavity.stitchDir === -1 ? (total - 1 - cavity.stitchIndex) : cavity.stitchIndex;
  const target = pts[Math.max(0, Math.min(total - 1, targetIdx))];
  const dist = Math.hypot(x - target.x, y - target.y);
  if (dist <= STITCH_HIT_RADIUS) {
    cavity.stitchIndex += 1;
    const done = cavity.stitchIndex >= total;
    return { nick: false, done, advanced: true, pt: target };
  }
  // Missing a zigzag stitch dot costs time (blood drip), never a nick!
  return { nick: false, done: false, advanced: false };
}

export function cancelCut(cavity) {
  if (!cavity || cavity.stage !== 'closed') return;
  cavity.cutDist = 0;
  cavity.cutDir = 0;
}

export function finishCut(cavity) {
  cavity.stage = 'open';
  cavity.cutDist = cavity.guideMeas.length;
}

export function finishExtract(cavity) {
  cavity.stage = 'extracted';
  cavity.stitchIndex = 0;
  cavity.stitchDist = 0;
  cavity.stitchDir = 0;
  cavity.knotArmed = true;
}

export function finishStitch(cavity) {
  cavity.stage = 'stitched';
  cavity.done = true;
  cavity.stitchIndex = cavity.knotPts.length;
}

function buildCavity(def, hazard) {
  const group = new THREE.Group();
  group.position.set(def.position[0], def.position[1], def.position[2]);
  alignGroup(
    group,
    new THREE.Vector3(def.normal[0], def.normal[1], def.normal[2]),
    new THREE.Vector3(def.exit[0], def.exit[1], def.exit[2])
  );

  const layoutGroup = new THREE.Group();
  group.add(layoutGroup);

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.94,
    roughness: 0.16,
    emissive: 0xffe1a8,
    emissiveIntensity: 0.18,
  });

  const surfacePalette = {
    skin: { color: 0xdba67e, roughness: 0.58, mark: 0xff5a6a, markEmissive: 0xff465a },
    hoodie: { color: 0x9a4d5c, roughness: 0.82, mark: 0xfff0cc, markEmissive: 0xffb84d },
    pants: { color: 0x2b313a, roughness: 0.82, mark: 0xff7888, markEmissive: 0xff5268 },
  };
  const surf = surfacePalette[def.surface || 'skin'];

  const coverMat = new THREE.MeshStandardMaterial({
    color: surf.color,
    roughness: surf.roughness,
    metalness: 0.01,
    side: THREE.DoubleSide,
  });

  const markMat = new THREE.MeshStandardMaterial({
    color: surf.mark,
    emissive: surf.markEmissive,
    emissiveIntensity: 0.55,
    roughness: 0.35,
  });
  markMat.userData = { baseEmissive: surf.markEmissive };

  const trayMat = new THREE.MeshStandardMaterial({
    color: 0x5fd9b0,
    emissive: 0x22b587,
    emissiveIntensity: 0.26,
    metalness: 0.28,
    roughness: 0.34,
  });

  const startRingMat = new THREE.MeshStandardMaterial({
    color: 0xffe59a,
    emissive: 0xffa834,
    emissiveIntensity: 0.9,
    roughness: 0.3,
  });

  const cutFrontMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: 0xff4b5c,
    emissiveIntensity: 1.25,
    roughness: 0.25,
  });

  const piece = makePiece(def.piece);
  piece.scale.setScalar(Math.min(1, (def.pieceRadius / 0.026) * 1.05));
  piece.visible = false;
  group.add(piece);

  const hit = new THREE.Mesh(
    new THREE.CircleGeometry(0.15, 20),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hit.position.z = 0.02;
  hit.userData.cavityId = def.id;
  group.add(hit);

  const sparks = [];
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffc56a });
  for (let i = 0; i < 5; i += 1) {
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.008, 5, 4), sparkMat);
    spark.visible = false;
    group.add(spark);
    sparks.push(spark);
  }

  let lock = null;
  let tape = null;
  if (def.locked) {
    lock = makeLock();
    group.add(lock);
    tape = makeTape(hazard);
    tape.position.z = 0.064;
    group.add(tape);
  }

  const cavity = {
    def,
    proc: procedures[def.id],
    id: def.id,
    name: def.name,
    ailment: def.ailment,
    diagnosis: def.diagnosis,
    surface: def.surface || 'skin',
    points: def.points,
    pieceRadius: def.pieceRadius,
    tipRadius: TIP_RADIUS,
    warnPad: def.id === 'head' ? 0.015 : WARN_PAD,
    grabRadius: GRAB_RADIUS,
    camDist: def.camDist,
    trayHalf: def.trayHalf,
    trayDepth: def.trayDepth,
    group,
    basePos: group.position.clone(),
    layoutGroup,
    piece,
    pieceX: 0,
    pieceY: 0,
    prevPieceX: 0,
    prevPieceY: 0,
    rimMat,
    coverMat,
    markMat,
    trayMat,
    startRingMat,
    cutFrontMat,
    hit,
    sparks,
    sparkAt: null,
    lock,
    tape,
    done: false,
    stage: 'closed',
    cutDist: 0,
    cutDir: 0,
    stitchIndex: 0,
    stitchDist: 0,
    stitchDir: 0,
    knotArmed: true,
    openAmt: 0,
    stowed: false,
    returning: false,
    cooldown: 0,
    warn: 0,
    flash: 0,
    startPulse: 0,
    carrying: false,
    locked: Boolean(def.locked),
    partHits: 0,
    partNicks: 0,
    partTime: 0,
    stars: 0,
    channelScale: 1,
    phase: Math.random() * Math.PI * 2,
  };

  rebuildCavityGeometry(cavity, 1, false);
  resetProcedure(cavity);
  return cavity;
}

function disposeLayout(c) {
  const shared = new Set([c.rimMat, c.coverMat, c.markMat, c.startRingMat, c.cutFrontMat, c.trayMat]);
  const materials = new Set();
  c.layoutGroup.traverse(obj => {
    obj.geometry?.dispose();
    if (obj.material && !shared.has(obj.material)) materials.add(obj.material);
  });
  for (const mat of materials) {
    if (mat.map && mat.map !== cachedFleshTex) mat.map.dispose();
    mat.dispose();
  }
  c.layoutGroup.clear();
}

function normalAlong(meas, dist) {
  const eps = 0.008;
  const a = pointAlong(meas, Math.max(0, dist - eps));
  const b = pointAlong(meas, Math.min(meas.length, dist + eps));
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: -dy / len, y: dx / len };
}

function rebuildCavityGeometry(cavity, channelScale = 1, mirror = false, ptsOverride = null) {
  const def = cavity.def;
  cavity.channelScale = channelScale;
  cavity.mirror = mirror;
  const rawPts = (ptsOverride || def.pts).map(([x, y]) => ({ x: mirror ? -x : x, y }));
  const scaledWidths = def.widths.map((w) => w * channelScale);
  const baySide = ['head', 'foot'].includes(def.id) ? (mirror ? -1 : 1) : 0;
  const path = buildPath(rawPts, scaledWidths, baySide);

  disposeLayout(cavity);
  const lg = cavity.layoutGroup;

  const shape = new THREE.Shape(path.safe.map((p) => new THREE.Vector2(p.x, p.y)));
  const recess = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshStandardMaterial({
      map: fleshTexture(),
      color: 0xd65468,
      roughness: 0.42,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  recess.position.z = 0.012;
  recess.visible = false;
  lg.add(recess);

  const rims = [];
  for (const [a, b] of path.walls) {
    const rim = addRim(lg, a, b, cavity.rimMat);
    if (rim) {
      rim.visible = false;
      rims.push(rim);
    }
  }

  const guideMeas = measureGuide(path.points);
  const leftCover = makeHalfCover(path.points, path.left, cavity.coverMat);
  const rightCover = makeHalfCover(path.points, path.right, cavity.coverMat);
  lg.add(leftCover, rightCover);

  const slitMat = new THREE.MeshStandardMaterial({ color: 0x3a1218, roughness: 0.9 });
  const markDashes = layDashes(guideMeas, 0.02, 0.008, 0.006, TOOL_PLANE_Z, cavity.markMat, lg);
  const slitBits = layDashes(guideMeas, 0.014, 0.013, 0.008, TOOL_PLANE_Z - 0.01, slitMat, lg);
  for (const bit of slitBits) bit.visible = false;

  // Start-end glowing rings and active cut-front beacon
  const startA = pointAlong(guideMeas, 0);
  const startB = pointAlong(guideMeas, guideMeas.length);
  const ringGeo = new THREE.TorusGeometry(0.017, 0.0036, 8, 20);
  const startMarkerA = new THREE.Mesh(ringGeo, cavity.startRingMat);
  startMarkerA.position.set(startA.x, startA.y, TOOL_PLANE_Z + 0.004);
  const startMarkerB = new THREE.Mesh(ringGeo.clone(), cavity.startRingMat);
  startMarkerB.position.set(startB.x, startB.y, TOOL_PLANE_Z + 0.004);
  lg.add(startMarkerA, startMarkerB);

  const cutFrontMarker = new THREE.Group();
  const frontCore = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 10, 8), cavity.cutFrontMat);
  const frontHalo = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.003, 8, 20), cavity.cutFrontMat);
  cutFrontMarker.add(frontCore, frontHalo);
  cutFrontMarker.position.set(startA.x, startA.y, TOOL_PLANE_Z + 0.005);
  cutFrontMarker.visible = false;
  lg.add(cutFrontMarker);

  const stitchCount = def.id === 'back' ? 4 : def.id === 'knee' ? 6 : 5;
  const zigOffset = Math.min(0.026, (def.widths[1] || 0.045) * 0.44 * channelScale);
  const knotPts = [];
  for (let i = 0; i < stitchCount; i += 1) {
    const t = i / (stitchCount - 1);
    const d = def.id === 'back' ? 0.122 + 0.072 * t : guideMeas.length * t;
    const base = pointAlong(guideMeas, d);
    const n = normalAlong(guideMeas, d);
    const sign = i % 2 === 0 ? 1 : -1;
    knotPts.push({ x: base.x + n.x * zigOffset * sign, y: base.y + n.y * zigOffset * sign });
  }

  // Final stitched suture visual (crisscross)
  const threadMat = new THREE.MeshStandardMaterial({ color: 0xf7f4ee, roughness: 0.48 });
  const thread = new THREE.Group();
  laySpans(guideMeas, 0.004, 0.0035, TOOL_PLANE_Z - 0.002, new THREE.MeshStandardMaterial({ color: 0x5c232d, roughness: 0.85 }), thread);
  for (let i = 1; i < knotPts.length; i += 1) {
    const seg = segmentMesh(knotPts[i - 1], knotPts[i], 0.0048, 0.0045, TOOL_PLANE_Z + 0.003, threadMat);
    if (seg) thread.add(seg);
  }
  thread.visible = false;
  lg.add(thread);

  // Interactive zigzag dots + live progressive crisscross thread segments
  const knotGroup = new THREE.Group();
  const knotMeshes = knotPts.map((knot) => {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.012, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfff6ea, emissive: 0x000000, roughness: 0.35 })
    );
    mesh.position.set(knot.x, knot.y, TOOL_PLANE_Z + 0.004);
    knotGroup.add(mesh);
    return mesh;
  });

  const liveThreadMat = new THREE.MeshStandardMaterial({ color: 0xfefaf2, emissive: 0xffe6b3, emissiveIntensity: 0.3, roughness: 0.4 });
  const guideLinkMat = new THREE.MeshStandardMaterial({ color: 0xffe394, emissive: 0xffb338, emissiveIntensity: 0.65, transparent: true, opacity: 0.72, roughness: 0.4 });
  const stitchLines = [];
  const stitchGuides = [];
  for (let i = 0; i < knotPts.length - 1; i += 1) {
    const line = segmentMesh(knotPts[i], knotPts[i + 1], 0.0052, 0.0045, TOOL_PLANE_Z + 0.003, liveThreadMat);
    if (line) {
      line.visible = false;
      knotGroup.add(line);
      stitchLines.push(line);
    }
    const guide = segmentMesh(knotPts[i], knotPts[i + 1], 0.003, 0.0025, TOOL_PLANE_Z + 0.002, guideLinkMat);
    if (guide) {
      guide.visible = false;
      knotGroup.add(guide);
      stitchGuides.push(guide);
    }
  }
  knotGroup.visible = false;
  lg.add(knotGroup);

  const mid = pointAlong(guideMeas, guideMeas.length * 0.45);
  const well = new THREE.Mesh(
    new THREE.CircleGeometry(0.05 * Math.min(1.15, channelScale), 18),
    new THREE.MeshBasicMaterial({ color: 0xe23d3d, transparent: true, opacity: 0.72, depthWrite: false })
  );
  well.position.set(mid.x, mid.y, 0.034);
  well.visible = false;
  lg.add(well);

  const scaledTrayHalf = def.trayHalf * Math.max(0.95, channelScale);
  const tray = new THREE.Mesh(
    new THREE.BoxGeometry(scaledTrayHalf * 2, def.trayDepth, 0.02),
    cavity.trayMat
  );
  tray.position.set(
    path.mouth.x + path.tangent.x * (def.trayDepth * 0.5 + 0.008),
    path.mouth.y + path.tangent.y * (def.trayDepth * 0.5 + 0.008),
    0.02
  );
  tray.rotation.z = Math.atan2(path.tangent.y, path.tangent.x) - Math.PI / 2;
  tray.visible = false;
  lg.add(tray);

  cavity.pocket = path.pocket;
  cavity.walls = path.walls;
  cavity.safe = path.safe;
  cavity.mouth = path.mouth;
  cavity.tangent = path.tangent;
  cavity.side = path.side;
  cavity.trayHalf = scaledTrayHalf;
  cavity.tray = tray;
  cavity.recess = recess;
  cavity.rims = rims;
  cavity.leftCover = leftCover;
  cavity.rightCover = rightCover;
  cavity.markDashes = markDashes;
  cavity.slitBits = slitBits;
  cavity.startMarkerA = startMarkerA;
  cavity.startMarkerB = startMarkerB;
  cavity.cutFrontMarker = cutFrontMarker;
  cavity.thread = thread;
  cavity.knotGroup = knotGroup;
  cavity.knotMeshes = knotMeshes;
  cavity.knotPts = knotPts;
  cavity.stitchLines = stitchLines;
  cavity.stitchGuides = stitchGuides;
  cavity.well = well;
  cavity.guideMeas = guideMeas;
  cavity.guide = path.points;
  cavity.challenge = buildChallenge(cavity);
  cavity.pieceX = path.pocket.x;
  cavity.pieceY = path.pocket.y;
  cavity.prevPieceX = path.pocket.x;
  cavity.prevPieceY = path.pocket.y;
  cavity.piece.position.set(path.pocket.x, path.pocket.y, TOOL_PLANE_Z);
  if (cavity.lock) cavity.lock.position.set(path.pocket.x, path.pocket.y, 0.078);
}

function buildFlipMarker(id, position) {
  const group = new THREE.Group();
  group.position.set(position[0], position[1], position[2]);
  alignGroup(group, new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0));
  const mat = new THREE.MeshStandardMaterial({
    color: 0xf0c14a,
    emissive: 0xffb703,
    emissiveIntensity: 0.6,
    roughness: 0.4,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 20), mat);
  ring.position.z = 0.012;
  group.add(ring);
  const horiz = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.016, 0.012), mat);
  horiz.position.z = 0.02;
  group.add(horiz);
  const vert = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.07, 0.012), mat);
  vert.position.z = 0.02;
  group.add(vert);
  const hit = new THREE.Mesh(
    new THREE.CircleGeometry(0.12, 18),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hit.position.z = 0.03;
  hit.userData.cavityId = id;
  group.add(hit);
  return { id, group, hit, mat };
}

function paintRim(cavity, elapsed) {
  if (cavity.flash > 0) {
    cavity.rimMat.emissive.setHex(0xff2a1a);
    cavity.rimMat.emissiveIntensity = 1.5 * cavity.flash;
    return;
  }
  if (cavity.done || cavity.locked) {
    cavity.rimMat.emissive.setHex(0x000000);
    cavity.rimMat.emissiveIntensity = 0;
    return;
  }
  if (cavity.warn > 0.04) {
    cavity.rimMat.emissive.setHex(0xff7a18);
    cavity.rimMat.emissiveIntensity = 0.25 + cavity.warn * 1.45;
    return;
  }
  const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3 + cavity.phase);
  cavity.rimMat.emissive.setHex(0xffe1a8);
  cavity.rimMat.emissiveIntensity = 0.12 + pulse * 0.5;
}

function presentCavity(cavity, dt, elapsed) {
  const open = cavity.id !== 'tongue' && (cavity.stage === 'open' || cavity.stage === 'extracted');
  const cutProgress = cavity.stage === 'closed'
    ? Math.min(1, cavity.cutDist / Math.max(0.0001, cavity.guideMeas.length))
    : 0;
  const stitchTotal = Math.max(1, (cavity.knotPts && cavity.knotPts.length) || 5);
  const stitchProgress = cavity.stage === 'extracted'
    ? Math.min(1, cavity.stitchIndex / stitchTotal)
    : 0;
  let goal = 0;
  if (cavity.stage === 'open' && open) goal = 1;
  else if (cavity.stage === 'extracted') goal = Math.max(0.06, 1 - stitchProgress * 0.94);
  else if (cavity.stage === 'closed') goal = cutProgress * 0.28;
  cavity.openAmt += (goal - cavity.openAmt) * Math.min(1, dt * 10);
  const slide = cavity.openAmt * (cavity.challenge.bay ? 0.15 : 0.078 * cavity.channelScale);
  const reveal = Math.max(0, 1 - cavity.openAmt * 1.12);
  cavity.leftCover.visible = cavity.rightCover.visible = cavity.id !== 'tongue' && reveal > 0;
  cavity.leftCover.scale.x = cavity.rightCover.scale.x = reveal;
  cavity.leftCover.position.set(cavity.side.x * slide, cavity.side.y * slide, 0.03);
  cavity.rightCover.position.set(-cavity.side.x * slide, -cavity.side.y * slide, 0.03);

  cavity.recess.visible = open || (cavity.stage === 'closed' && cavity.cutDist > 0.002);
  for (const rim of cavity.rims) rim.visible = open;
  cavity.tray.visible = open && cavity.stage === 'open' && cavity.id !== 'back';
  cavity.piece.visible = open && !cavity.stowed;

  const cutFromEnd = cavity.cutDir === -1;
  const cutEdge = cutFromEnd ? cavity.guideMeas.length - cavity.cutDist : cavity.cutDist;
  for (const dash of cavity.markDashes) {
    const ahead = cutFromEnd
      ? dash.userData.along <= cutEdge + 0.001
      : dash.userData.along >= cutEdge - 0.001;
    dash.visible = cavity.stage === 'closed' && !cavity.locked && ahead;
  }
  for (const bit of cavity.slitBits) {
    const opened = cutFromEnd ? bit.userData.along >= cutEdge : bit.userData.along <= cutEdge;
    bit.visible = cavity.stage === 'closed' && cavity.cutDist > 0.002 && opened;
  }

  // Start rings and active cut-front marker
  const showStarts = cavity.stage === 'closed' && !cavity.locked && cavity.cutDir === 0;
  cavity.startMarkerA.visible = showStarts;
  cavity.startMarkerB.visible = showStarts;
  if (showStarts) {
    const sPulse = 1 + 0.16 * Math.sin(elapsed * 5 + cavity.phase) + (cavity.startPulse || 0) * 0.35;
    cavity.startMarkerA.scale.setScalar(sPulse);
    cavity.startMarkerB.scale.setScalar(sPulse);
    cavity.startRingMat.emissiveIntensity = 0.75 + 0.45 * Math.sin(elapsed * 5) + (cavity.startPulse || 0) * 0.9;
  }

  const showFront = cavity.stage === 'closed' && !cavity.locked && cavity.cutDir !== 0;
  cavity.cutFrontMarker.visible = showFront;
  if (showFront) {
    const leadPt = pointAlong(cavity.guideMeas, cutEdge);
    cavity.cutFrontMarker.position.set(leadPt.x, leadPt.y, TOOL_PLANE_Z + 0.005);
    const fPulse = 1 + 0.18 * Math.sin(elapsed * 9);
    cavity.cutFrontMarker.scale.setScalar(fPulse);
  }

  if (cavity.flash > 0 && cavity.stage === 'closed') {
    cavity.markMat.emissive.setHex(0xff2a1a);
    cavity.markMat.emissiveIntensity = 1.4 * cavity.flash;
  } else {
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3 + cavity.phase);
    const baseHex = (cavity.markMat.userData && cavity.markMat.userData.baseEmissive) || 0xff5a6a;
    cavity.markMat.emissive.setHex(cavity.locked ? 0x8a5a62 : baseHex);
    cavity.markMat.emissiveIntensity = cavity.locked ? 0.08 : 0.35 + pulse * 0.85;
  }

  cavity.well.visible = open && !cavity.challenge.bay;
  if (open) {
    const beat = 0.85 + 0.15 * Math.sin(elapsed * 6 + cavity.phase);
    cavity.well.scale.setScalar(beat * (cavity.flash > 0 ? 1.35 : 1));
  }

  cavity.knotGroup.visible = cavity.stage === 'extracted';
  if (cavity.stage === 'extracted') {
    const lastKnot = cavity.knotMeshes.length - 1;
    const fromEnd = cavity.stitchDir === -1;
    const noDir = cavity.stitchDir === 0;
    cavity.knotMeshes.forEach((mesh, i) => {
      let current = false;
      let tied = false;
      if (noDir) {
        current = i === 0 || i === lastKnot;
      } else {
        current = fromEnd ? i === lastKnot - cavity.stitchIndex : i === cavity.stitchIndex;
        tied = fromEnd ? i > lastKnot - cavity.stitchIndex : i < cavity.stitchIndex;
      }
      mesh.material.color.setHex(tied ? 0x67e8c0 : (current ? 0xfff8dc : 0xd8cec0));
      mesh.material.emissive.setHex(current ? 0xffb338 : (tied ? 0x1a7a5c : 0x000000));
      mesh.material.emissiveIntensity = current ? 0.95 + 0.45 * Math.sin(elapsed * 8) : (tied ? 0.35 : 0);
      mesh.scale.setScalar(current ? 1.45 + 0.14 * Math.sin(elapsed * 8) : (tied ? 0.88 : 0.95));
    });

    // Show completed crisscross suture segments + subtle guide to next dot
    const lineCount = cavity.stitchLines.length;
    for (let i = 0; i < lineCount; i += 1) {
      let doneSeg = false;
      let nextSeg = false;
      if (!noDir) {
        if (!fromEnd) {
          doneSeg = i < cavity.stitchIndex - 1;
          nextSeg = i === cavity.stitchIndex - 1;
        } else {
          const rev = lineCount - 1 - i;
          doneSeg = rev < cavity.stitchIndex - 1;
          nextSeg = rev === cavity.stitchIndex - 1;
        }
      }
      cavity.stitchLines[i].visible = doneSeg;
      cavity.stitchGuides[i].visible = nextSeg;
    }
  }

  cavity.thread.visible = cavity.stage === 'stitched' && cavity.proc.steps.includes('stitch');
}

function paintSparks(cavity, elapsed) {
  const hot = cavity.warn > 0.62 && !cavity.done;
  for (let i = 0; i < cavity.sparks.length; i += 1) {
    const spark = cavity.sparks[i];
    spark.visible = hot && Boolean(cavity.sparkAt);
    if (!spark.visible || !cavity.sparkAt) continue;
    const a = elapsed * 9 + (i / cavity.sparks.length) * Math.PI * 2;
    spark.position.set(
      cavity.sparkAt.x + Math.cos(a) * 0.02,
      cavity.sparkAt.y + Math.sin(a) * 0.02,
      0.045
    );
  }
}

let cachedFleshTex = null;
function fleshTexture() {
  if (cachedFleshTex) return cachedFleshTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 72);
  g.addColorStop(0, '#c04458');
  g.addColorStop(0.55, '#8c2234');
  g.addColorStop(1, '#4c101b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  // Subtle organic striated tissue fibres
  ctx.strokeStyle = 'rgba(255, 190, 200, 0.14)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i += 1) {
    ctx.beginPath();
    ctx.moveTo(0, i * 10);
    ctx.bezierCurveTo(40, i * 10 + 5, 88, i * 10 - 5, 128, i * 10 + 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  cachedFleshTex = tex;
  return tex;
}

function addRim(group, a, b, material) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  if (length < 0.0001) return;
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.0115, length, 5, 10), material);
  mesh.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, 0.033);
  mesh.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
  mesh.scale.set(1, 1, 1.35);
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}

function alignGroup(group, normal, exitHint) {
  const z = normal.clone().normalize();
  const y = exitHint.clone();
  y.addScaledVector(z, -y.dot(z));
  if (y.lengthSq() < 1e-6) y.set(0, 0, 1).addScaledVector(z, -z.z);
  y.normalize();
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

function buildPath(points, widths, baySide) {
  const left = [];
  const right = [];
  const n = points.length;
  for (let i = 0; i < n; i += 1) {
    const w = widths[i];
    let nx = 0;
    let ny = 1;
    let miter = w;

    if (i === 0) {
      const dx = points[1].x - points[0].x;
      const dy = points[1].y - points[0].y;
      const len = Math.hypot(dx, dy) || 1;
      nx = -dy / len;
      ny = dx / len;
    } else if (i === n - 1) {
      const dx = points[i].x - points[i - 1].x;
      const dy = points[i].y - points[i - 1].y;
      const len = Math.hypot(dx, dy) || 1;
      nx = -dy / len;
      ny = dx / len;
    } else {
      const d1x = points[i].x - points[i - 1].x;
      const d1y = points[i].y - points[i - 1].y;
      const l1 = Math.hypot(d1x, d1y) || 1;
      const n1x = -d1y / l1;
      const n1y = d1x / l1;

      const d2x = points[i + 1].x - points[i].x;
      const d2y = points[i + 1].y - points[i].y;
      const l2 = Math.hypot(d2x, d2y) || 1;
      const n2x = -d2y / l2;
      const n2y = d2x / l2;

      const mx = n1x + n2x;
      const my = n1y + n2y;
      const ml = Math.hypot(mx, my);
      if (ml < 1e-4) {
        nx = n1x;
        ny = n1y;
      } else {
        nx = mx / ml;
        ny = my / ml;
        const dot = Math.max(0.5, nx * n1x + ny * n1y);
        miter = Math.min(w * 2, w / dot);
      }
    }

    // A real side pocket: cover, rim and collision polygon all use the same recess.
    const bay = i > 0 && i < n - 1 ? 0.078 : 0;
    left.push({ x: points[i].x + nx * miter - (baySide < 0 ? bay : 0), y: points[i].y + ny * miter });
    right.push({ x: points[i].x - nx * miter + (baySide > 0 ? bay : 0), y: points[i].y - ny * miter });
  }

  const safe = left.concat(right.slice().reverse());
  const walls = [[left[0], right[0]]];
  for (let i = 0; i < left.length - 1; i += 1) {
    walls.push([left[i], left[i + 1]], [right[i], right[i + 1]]);
  }

  const mouthA = left[left.length - 1];
  const mouthB = right[right.length - 1];
  const mouth = { x: (mouthA.x + mouthB.x) / 2, y: (mouthA.y + mouthB.y) / 2 };
  const end = points[points.length - 1];
  const before = points[points.length - 2];
  let tx = end.x - before.x;
  let ty = end.y - before.y;
  const mag = Math.hypot(tx, ty) || 1;
  tx /= mag;
  ty /= mag;

  const p0 = points[0];
  const p1 = points[1];
  let ix = p1.x - p0.x;
  let iy = p1.y - p0.y;
  const insetLen = Math.hypot(ix, iy) || 1;
  ix /= insetLen;
  iy /= insetLen;
  const inset = widths[0] * 0.78;
  const pocket = { x: p0.x + ix * inset, y: p0.y + iy * inset };

  return {
    safe,
    walls,
    mouth,
    tangent: { x: tx, y: ty },
    side: { x: -ty, y: tx },
    pocket,
    left,
    right,
    points,
  };
}

function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const a = poly[i];
    const b = poly[j];
    const intersect = (a.y > y) !== (b.y > y)
      && x < ((b.x - a.x) * (y - a.y)) / ((b.y - a.y) || 1e-8) + a.x;
    if (intersect) inside = !inside;
  }
  return inside;
}

function knotDistance(cavity, index) {
  if (index <= 0) return Math.min(0.01, cavity.guideMeas.length * 0.2);
  const last = cavity.knotPts.length - 1;
  return cavity.guideMeas.length * (index / last);
}

function chooseDir(meas, sample, cutBand) {
  const nearStart = sample.dist <= cutBand && sample.along <= CUT_REACH;
  const nearEnd = sample.dist <= cutBand && sample.along >= meas.length - CUT_REACH;
  if (!nearStart && !nearEnd) return 0;
  if (nearStart && nearEnd) return sample.along <= meas.length * 0.5 ? 1 : -1;
  return nearEnd ? -1 : 1;
}

function advanceTrace(meas, sample, dir, covered, cutBand) {
  const progressed = dir === 1 ? sample.along : meas.length - sample.along;
  let next = covered;
  if (
    sample.dist <= cutBand
    && progressed >= covered - 0.014
    && progressed <= covered + CUT_REACH
  ) {
    next = Math.max(covered, progressed);
  }
  const finishAlong = dir === 1 ? meas.length : 0;
  if (
    sample.dist <= cutBand
    && Math.abs(sample.along - finishAlong) <= 0.016
    && next >= meas.length - 0.055
  ) {
    next = meas.length;
  }
  const done = next >= meas.length - 0.004;
  if (done) next = meas.length;
  const leadAlong = dir === 1 ? next : meas.length - next;
  return { next, done, leadAlong };
}

function measureGuide(points) {
  const cum = [0];
  for (let i = 1; i < points.length; i += 1) {
    cum.push(cum[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  }
  return { points, cum, length: cum[cum.length - 1] || 0.0001 };
}

function pointAlong(meas, dist) {
  const d = Math.max(0, Math.min(meas.length, dist));
  for (let i = 1; i < meas.cum.length; i += 1) {
    if (meas.cum[i] >= d - 1e-6) {
      const span = meas.cum[i] - meas.cum[i - 1];
      const u = span > 0 ? (d - meas.cum[i - 1]) / span : 0;
      const a = meas.points[i - 1];
      const b = meas.points[i];
      return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
    }
  }
  const last = meas.points[meas.points.length - 1];
  return { x: last.x, y: last.y };
}

function sampleGuide(meas, x, y) {
  let best = Infinity;
  let along = 0;
  for (let i = 1; i < meas.points.length; i += 1) {
    const a = meas.points[i - 1];
    const b = meas.points[i];
    const closest = closestOnSegment(x, y, a, b);
    const dist = Math.hypot(closest.x - x, closest.y - y);
    if (dist < best) {
      best = dist;
      const seg = Math.hypot(b.x - a.x, b.y - a.y);
      const t = seg > 0 ? Math.hypot(closest.x - a.x, closest.y - a.y) / seg : 0;
      along = meas.cum[i - 1] + t * (meas.cum[i] - meas.cum[i - 1]);
    }
  }
  return { dist: best, along };
}

function makeHalfCover(center, edge, material) {
  const pts = center.concat(edge.slice().reverse());
  const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, p.y)));
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
  mesh.position.z = 0.03;
  return mesh;
}

function layDashes(meas, spacing, width, depth, z, material, parent) {
  const meshes = [];
  for (let d = 0; d < meas.length - 0.004; d += spacing) {
    const a = pointAlong(meas, d);
    const b = pointAlong(meas, Math.min(meas.length, d + spacing * 0.55));
    const mesh = segmentMesh(a, b, width, depth, z, material);
    if (!mesh) continue;
    mesh.userData.along = d + spacing * 0.25;
    parent.add(mesh);
    meshes.push(mesh);
  }
  return meshes;
}

function laySpans(meas, width, depth, z, material, parent) {
  for (let i = 1; i < meas.points.length; i += 1) {
    const mesh = segmentMesh(meas.points[i - 1], meas.points[i], width, depth, z, material);
    if (mesh) parent.add(mesh);
  }
}

function segmentMesh(a, b, width, depth, z, material) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  if (length < 0.0001) return null;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(length, width, depth), material);
  mesh.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, z);
  mesh.rotation.z = Math.atan2(dy, dx);
  return mesh;
}

function closestOnSegment(px, py, a, b) {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const denom = abx * abx + aby * aby;
  let t = denom > 0 ? ((px - a.x) * abx + (py - a.y) * aby) / denom : 0;
  t = Math.max(0, Math.min(1, t));
  return { x: a.x + abx * t, y: a.y + aby * t };
}

function segmentsIntersect(a, b, c, d) {
  const ccw = (p1, p2, p3) => (p3.y - p1.y) * (p2.x - p1.x) - (p2.y - p1.y) * (p3.x - p1.x);
  const d1 = ccw(a, b, c);
  const d2 = ccw(a, b, d);
  const d3 = ccw(c, d, a);
  const d4 = ccw(c, d, b);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0))
    && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

function segmentToSegmentDist(a, b, c, d) {
  if (segmentsIntersect(a, b, c, d)) {
    const mid = closestOnSegment((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, c, d);
    return { dist: 0, onB: mid };
  }
  const c1 = closestOnSegment(a.x, a.y, c, d);
  let best = Math.hypot(a.x - c1.x, a.y - c1.y);
  let onB = c1;

  const c2 = closestOnSegment(b.x, b.y, c, d);
  const d2 = Math.hypot(b.x - c2.x, b.y - c2.y);
  if (d2 < best) { best = d2; onB = c2; }

  const c3 = closestOnSegment(c.x, c.y, a, b);
  const d3 = Math.hypot(c.x - c3.x, c.y - c3.y);
  if (d3 < best) { best = d3; onB = c; }

  const c4 = closestOnSegment(d.x, d.y, a, b);
  const d4 = Math.hypot(d.x - c4.x, d.y - c4.y);
  if (d4 < best) { best = d4; onB = d; }

  return { dist: best, onB };
}

function hazardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f2c014';
  ctx.fillRect(0, 0, 64, 64);
  ctx.save();
  ctx.translate(32, 32);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#1a1a1a';
  for (let i = -4; i <= 4; i += 1) ctx.fillRect(-80, i * 16 - 4, 160, 8);
  ctx.restore();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeLock() {
  const group = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xe0b04a, metalness: 0.72, roughness: 0.32 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.055, 0.028), gold);
  body.castShadow = true;
  group.add(body);
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 6, 12, Math.PI), gold);
  shackle.position.y = 0.02;
  shackle.rotation.z = Math.PI;
  group.add(shackle);
  return group;
}

function makeTape(hazard) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: hazard, roughness: 0.6 });
  const a = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.028, 0.006), mat);
  a.rotation.z = 0.45;
  group.add(a);
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.028, 0.006), mat);
  b.rotation.z = -0.45;
  group.add(b);
  return group;
}

function makePiece(kind) {
  const group = new THREE.Group();
  if (kind === 'earplug') addEarplug(group);
  else if (kind === 'bow') addBow(group);
  else if (kind === 'chip') addChip(group);
  else if (kind === 'spring') addSpring(group);
  else if (kind === 'butterfly') addButterfly(group);
  else if (kind === 'gear') addGear(group);
  else if (kind === 'brick') addBrick(group);
  else addThought(group);
  group.traverse((obj) => {
    if (obj.isMesh) obj.castShadow = true;
  });
  return group;
}

function addEarplug(group) {
  const foam = new THREE.MeshStandardMaterial({ color: 0xf0a8c4, roughness: 0.86 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.05, 8), foam);
  group.add(body);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), foam);
  cap.position.y = 0.02;
  group.add(cap);
}

function addBow(group) {
  const red = new THREE.MeshStandardMaterial({ color: 0xd0122a, roughness: 0.42 });
  const loopGeo = new THREE.TorusGeometry(0.02, 0.006, 6, 10);
  const left = new THREE.Mesh(loopGeo, red);
  left.position.x = -0.018;
  left.scale.x = 1.25;
  group.add(left);
  const right = new THREE.Mesh(loopGeo, red);
  right.position.x = 0.018;
  right.scale.x = 1.25;
  group.add(right);
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), red);
  group.add(knot);
  const tailGeo = new THREE.BoxGeometry(0.01, 0.036, 0.006);
  const tailL = new THREE.Mesh(tailGeo, red);
  tailL.position.set(-0.012, -0.03, 0);
  tailL.rotation.z = 0.45;
  group.add(tailL);
  const tailR = new THREE.Mesh(tailGeo, red);
  tailR.position.set(0.012, -0.03, 0);
  tailR.rotation.z = -0.45;
  group.add(tailR);
}

function addChip(group) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 0.012, 3),
    new THREE.MeshStandardMaterial({ color: 0xe6c27a, roughness: 0.68 })
  );
  mesh.rotation.x = Math.PI / 2;
  group.add(mesh);
}

function addSpring(group) {
  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(new HelixCurve(), 56, 0.0045, 5, false),
    new THREE.MeshStandardMaterial({ color: 0xdfe4ec, metalness: 0.92, roughness: 0.22 })
  );
  group.add(mesh);
}

function addButterfly(group) {
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0xff7eb6,
    emissive: 0x5a2040,
    emissiveIntensity: 0.2,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0,
    0.05, 0.012, 0.01,
    0.012, 0.05, 0,
    0, 0, 0,
    0.045, -0.02, 0.008,
    0.01, -0.04, 0,
  ], 3));
  wingGeo.computeVertexNormals();
  const wing = new THREE.Mesh(wingGeo, wingMat);
  group.add(wing);
  const other = new THREE.Mesh(wingGeo, wingMat);
  other.scale.x = -1;
  group.add(other);
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.006, 0.04, 3, 5),
    new THREE.MeshStandardMaterial({ color: 0x2a241c, roughness: 0.6 })
  );
  group.add(body);
}

function addGear(group) {
  const rust = new THREE.MeshStandardMaterial({ color: 0xb85c2a, roughness: 0.5, metalness: 0.45 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 10), rust);
  disc.rotation.x = Math.PI / 2;
  group.add(disc);
  for (let i = 0; i < 8; i += 1) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.014, 0.012), rust);
    const angle = (i / 8) * Math.PI * 2;
    tooth.position.set(Math.cos(angle) * 0.03, Math.sin(angle) * 0.03, 0);
    tooth.rotation.z = angle;
    group.add(tooth);
  }
}

function addBrick(group) {
  const red = new THREE.MeshStandardMaterial({ color: 0xe10600, roughness: 0.34 });
  const brick = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.03, 0.02), red);
  group.add(brick);
  for (const [x, y] of [[-0.012, -0.007], [0.012, -0.007], [-0.012, 0.007], [0.012, 0.007]]) {
    const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.008, 8), red);
    stud.rotation.x = Math.PI / 2;
    stud.position.set(x, y, 0.012);
    group.add(stud);
  }
}

function addThought(group) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xf7fffe,
    emissive: 0x9af6ef,
    emissiveIntensity: 0.85,
    roughness: 0.22,
    transparent: true,
    opacity: 0.92,
  });
  for (const [x, y, z, r] of [[0, 0.008, 0, 0.026], [0.02, -0.01, 0.004, 0.018], [-0.018, -0.008, 0.003, 0.016], [0.004, 0.02, 0.006, 0.014]]) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), mat);
    puff.position.set(x, y, z);
    group.add(puff);
  }
}

class HelixCurve extends THREE.Curve {
  getPoint(t, target = new THREE.Vector3()) {
    const angle = t * Math.PI * 2 * 5;
    return target.set(Math.cos(angle) * 0.02, (t - 0.5) * 0.09, Math.sin(angle) * 0.02);
  }
}
