import * as THREE from 'three';

const TIP_RADIUS = 0.01;
const WARN_PAD = 0.02;
const GRAB_RADIUS = 0.07;

const DEFS = [
  {
    id: 'ear',
    name: 'Ear',
    ailment: 'Selective Hearing',
    diagnosis: 'Hears what he wants to hear.',
    points: 400,
    piece: 'earplug',
    pieceRadius: 0.02,
    position: [0.2, 0.3, 1.0],
    normal: [0.15, 1, 0],
    exit: [1, 0, 0],
    camDist: 0.58,
    pts: [[0, -0.07], [0, 0], [0, 0.07]],
    widths: [0.055, 0.048, 0.04],
    trayHalf: 0.055,
    trayDepth: 0.06,
  },
  {
    id: 'tongue',
    name: 'Tongue',
    ailment: 'Tongue-Tied',
    diagnosis: 'Talks too much about his symptoms.',
    points: 500,
    piece: 'bow',
    pieceRadius: 0.02,
    position: [0, 0.3, 0.86],
    normal: [0, 1, 0],
    exit: [1, 0, 0],
    camDist: 0.56,
    pts: [[0, -0.065], [0, 0.005], [0, 0.07]],
    widths: [0.05, 0.046, 0.038],
    trayHalf: 0.05,
    trayDepth: 0.055,
  },
  {
    id: 'shoulder',
    name: 'Shoulder',
    ailment: 'Chip on the Shoulder',
    diagnosis: 'Mildly dramatic.',
    points: 600,
    piece: 'chip',
    pieceRadius: 0.026,
    position: [-0.28, -0.2, 0.5],
    normal: [0, -1, 0],
    exit: [-1, 0, 0],
    camDist: 0.7,
    pts: [[0, -0.09], [0.015, -0.01], [0, 0.07]],
    widths: [0.07, 0.055, 0.042],
    trayHalf: 0.06,
    trayDepth: 0.07,
  },
  {
    id: 'back',
    name: 'Back',
    ailment: 'Kinked Spring',
    diagnosis: 'Slept on it weird.',
    points: 800,
    piece: 'spring',
    pieceRadius: 0.022,
    position: [0, -0.2, 0.12],
    normal: [0, -1, 0],
    exit: [1, 0, 0],
    camDist: 0.72,
    pts: [[0.03, -0.09], [0.035, 0], [-0.03, 0.07], [0.01, 0.13]],
    widths: [0.064, 0.056, 0.05, 0.048],
    trayHalf: 0.06,
    trayDepth: 0.07,
  },
  {
    id: 'stomach',
    name: 'Stomach',
    ailment: 'Drama Butterflies',
    diagnosis: 'Just hungry.',
    points: 700,
    piece: 'butterfly',
    pieceRadius: 0.026,
    position: [0.12, 0.2, 0.05],
    normal: [0, 1, 0],
    exit: [1, 0, 0],
    camDist: 0.72,
    pts: [[0, -0.09], [0, 0], [0, 0.08]],
    widths: [0.075, 0.062, 0.048],
    trayHalf: 0.065,
    trayDepth: 0.07,
  },
  {
    id: 'knee',
    name: 'Knee',
    ailment: 'Creaky Hinge',
    diagnosis: 'Just needs WD-40.',
    points: 900,
    piece: 'gear',
    pieceRadius: 0.022,
    position: [0.16, 0.14, -0.82],
    normal: [0, 1, 0],
    exit: [1, 0, 0],
    camDist: 0.62,
    pts: [[-0.08, 0], [-0.03, 0], [0.01, 0.02], [0.03, 0.06], [0.03, 0.12]],
    widths: [0.058, 0.052, 0.05, 0.048, 0.046],
    trayHalf: 0.055,
    trayDepth: 0.06,
  },
  {
    id: 'foot',
    name: 'Foot',
    ailment: 'Phantom Stub',
    diagnosis: "Didn't even hit the furniture.",
    points: 1000,
    piece: 'brick',
    pieceRadius: 0.02,
    position: [-0.16, -0.02, -1.18],
    normal: [0, 1, 0],
    exit: [0, 0, -1],
    camDist: 0.58,
    pts: [[0, -0.12], [0, 0], [0, 0.09]],
    widths: [0.05, 0.044, 0.042],
    trayHalf: 0.05,
    trayDepth: 0.055,
  },
  {
    id: 'head',
    name: 'Head',
    ailment: 'The Real Problem',
    diagnosis: 'It was all in his head.',
    points: 1500,
    piece: 'thought',
    pieceRadius: 0.018,
    position: [0, 0.3, 1.18],
    normal: [0, 1, 0.12],
    exit: [0, 0, 1],
    camDist: 0.52,
    pts: [[0.028, -0.09], [0.03, -0.02], [-0.02, 0.035], [0.02, 0.09]],
    widths: [0.05, 0.044, 0.04, 0.04],
    trayHalf: 0.048,
    trayDepth: 0.05,
    locked: true,
  },
];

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
    buildFlipMarker('back', [0, 0.19, -0.07]),
    buildFlipMarker('shoulder', [-0.4, 0.22, 0.58]),
  ];
  for (const marker of flipMarkers) {
    parent.add(marker.group);
    hits.push(marker.hit);
  }

  const head = list.find((cavity) => cavity.id === 'head');

  function reset() {
    rattle = 0;
    unlocking = false;
    unlockT = 0;
    for (const cavity of list) {
      cavity.done = false;
      cavity.stage = 'closed';
      cavity.cutDist = 0;
      cavity.cutDir = 0;
      cavity.stitchIndex = 0;
      cavity.stitchDist = 0;
      cavity.stitchDir = 0;
      cavity.knotArmed = true;
      cavity.openAmt = 0;
      cavity.stowed = false;
      cavity.returning = false;
      cavity.cooldown = 0;
      cavity.warn = 0;
      cavity.flash = 0;
      cavity.carrying = false;
      cavity.locked = cavity.id === 'head';
      cavity.pieceX = cavity.pocket.x;
      cavity.pieceY = cavity.pocket.y;
      cavity.piece.visible = false;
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
      if (cavity.returning && !cavity.carrying) {
        cavity.pieceX += (cavity.pocket.x - cavity.pieceX) * Math.min(1, dt * 8);
        cavity.pieceY += (cavity.pocket.y - cavity.pieceY) * Math.min(1, dt * 8);
        if (Math.hypot(cavity.pieceX - cavity.pocket.x, cavity.pieceY - cavity.pocket.y) < 0.004) {
          cavity.pieceX = cavity.pocket.x;
          cavity.pieceY = cavity.pocket.y;
          cavity.returning = false;
        }
      }
      cavity.piece.position.set(cavity.pieceX, cavity.pieceY, 0.05);
      presentCavity(cavity, dt, elapsed);
      paintRim(cavity, elapsed);
      paintSparks(cavity, elapsed);
      cavity.trayMat.emissiveIntensity = cavity.carrying ? 1.15 : 0.18;
    }

    const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(elapsed * 3));
    for (const marker of flipMarkers) {
      const cavity = list.find((item) => item.id === marker.id);
      marker.group.visible = !cavity.done;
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

export function probe(cavity, x, y, radius) {
  let minWall = Infinity;
  let spark = null;
  for (const [a, b] of cavity.walls) {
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

  const dx = x - cavity.mouth.x;
  const dy = y - cavity.mouth.y;
  const past = dx * cavity.tangent.x + dy * cavity.tangent.y;
  const lat = dx * cavity.side.x + dy * cavity.side.y;
  if (past > 0.012 && Math.abs(lat) < cavity.trayHalf) {
    return { hit: false, tray: true, warn: 0, spark };
  }

  if (pointInPoly(x, y, cavity.safe)) {
    return { hit: false, tray: false, warn, spark };
  }

  return { hit: false, tray: false, warn: 0, away: true, spark };
}

export function frameOf(cavity) {
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  cavity.group.updateWorldMatrix(true, false);
  cavity.group.getWorldPosition(pos);
  cavity.group.getWorldQuaternion(quat);
  const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(quat);
  const tangent = new THREE.Vector3(0, 1, 0).applyQuaternion(quat);
  const look = pos.clone().addScaledVector(tangent, 0.05);
  const cam = pos.clone()
    .addScaledVector(normal, cavity.camDist)
    .addScaledVector(tangent, -cavity.camDist * 0.28);
  return { cam, look, normal, pos };
}

export function toLocal(cavity, world, target) {
  target.copy(world);
  cavity.group.worldToLocal(target);
  return target;
}

const CUT_BAND = 0.03;
const CUT_REACH = 0.06;
const NICK_BAND = 0.05;

export function traceCut(cavity, x, y) {
  if (cavity.stage !== 'closed') return { nick: false, done: false };
  const meas = cavity.guideMeas;
  const sample = sampleGuide(meas, x, y);
  if (!cavity.cutDir) {
    const dir = chooseDir(meas, sample);
    if (!dir) return { nick: awayFromEnds(meas, x, y), done: false };
    cavity.cutDir = dir;
  }
  const step = advanceTrace(meas, sample, cavity.cutDir, cavity.cutDist);
  cavity.cutDist = step.next;
  const lead = pointAlong(meas, step.leadAlong);
  const fromLead = Math.hypot(x - lead.x, y - lead.y);
  return { nick: !step.done && fromLead > NICK_BAND, done: step.done };
}

export function traceStitch(cavity, x, y) {
  if (cavity.stage !== 'extracted') return { nick: false, done: cavity.stage === 'stitched', advanced: false };
  const meas = cavity.guideMeas;
  const sample = sampleGuide(meas, x, y);
  if (!cavity.stitchDir) {
    const dir = chooseDir(meas, sample);
    if (!dir) return { nick: awayFromEnds(meas, x, y), done: false, advanced: false };
    cavity.stitchDir = dir;
  }
  const step = advanceTrace(meas, sample, cavity.stitchDir, cavity.stitchDist);
  cavity.stitchDist = step.next;
  const before = cavity.stitchIndex;
  while (
    cavity.stitchIndex < cavity.knotPts.length
    && cavity.stitchDist + 0.004 >= knotDistance(cavity, cavity.stitchIndex)
  ) {
    cavity.stitchIndex += 1;
  }
  if (step.done) cavity.stitchIndex = cavity.knotPts.length;
  const lead = pointAlong(meas, step.leadAlong);
  const fromLead = Math.hypot(x - lead.x, y - lead.y);
  return { nick: !step.done && fromLead > NICK_BAND, done: step.done, advanced: cavity.stitchIndex > before };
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
  const path = buildPath(
    def.pts.map(([x, y]) => ({ x, y })),
    def.widths
  );
  const group = new THREE.Group();
  group.position.set(def.position[0], def.position[1], def.position[2]);
  alignGroup(
    group,
    new THREE.Vector3(def.normal[0], def.normal[1], def.normal[2]),
    new THREE.Vector3(def.exit[0], def.exit[1], def.exit[2])
  );

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd7dee6,
    metalness: 0.88,
    roughness: 0.24,
    emissive: 0xffe1a8,
    emissiveIntensity: 0.2,
  });

  const shape = new THREE.Shape(path.safe.map((p) => new THREE.Vector2(p.x, p.y)));
  const recess = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshStandardMaterial({ color: 0x140e10, roughness: 1, side: THREE.DoubleSide })
  );
  recess.position.z = 0.012;
  recess.visible = false;
  group.add(recess);

  const rims = [];
  for (const [a, b] of path.walls) {
    const rim = addRim(group, a, b, rimMat);
    if (rim) {
      rim.visible = false;
      rims.push(rim);
    }
  }

  const guideMeas = measureGuide(path.points);
  const coverMat = new THREE.MeshStandardMaterial({
    color: 0xe7c2a4,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const leftCover = makeHalfCover(path.points, path.left, coverMat);
  const rightCover = makeHalfCover(path.points, path.right, coverMat);
  group.add(leftCover, rightCover);

  const markMat = new THREE.MeshStandardMaterial({
    color: 0xff5a6a,
    emissive: 0xff5a6a,
    emissiveIntensity: 0.45,
    roughness: 0.4,
  });
  const slitMat = new THREE.MeshStandardMaterial({ color: 0x3a1218, roughness: 0.9 });
  const markDashes = layDashes(guideMeas, 0.02, 0.008, 0.006, 0.05, markMat, group);
  const slitBits = layDashes(guideMeas, 0.016, 0.012, 0.008, 0.042, slitMat, group);
  for (const bit of slitBits) bit.visible = false;

  const threadMat = new THREE.MeshStandardMaterial({ color: 0xf7f4ee, roughness: 0.5 });
  const thread = new THREE.Group();
  laySpans(guideMeas, 0.005, 0.004, 0.052, threadMat, thread);
  const knotPts = [];
  for (let i = 0; i < 5; i += 1) knotPts.push(pointAlong(guideMeas, guideMeas.length * (i / 4)));
  for (const knot of knotPts) {
    const tick = segmentMesh(
      { x: knot.x - path.side.x * 0.016, y: knot.y - path.side.y * 0.016 },
      { x: knot.x + path.side.x * 0.016, y: knot.y + path.side.y * 0.016 },
      0.004,
      0.004,
      0.056,
      threadMat
    );
    if (tick) thread.add(tick);
  }
  thread.visible = false;
  group.add(thread);

  const knotGroup = new THREE.Group();
  const knotMeshes = knotPts.map((knot) => {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.011, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xfff6ea, emissive: 0x000000, roughness: 0.4 })
    );
    mesh.position.set(knot.x, knot.y, 0.058);
    knotGroup.add(mesh);
    return mesh;
  });
  knotGroup.visible = false;
  group.add(knotGroup);

  const mid = pointAlong(guideMeas, guideMeas.length * 0.45);
  const well = new THREE.Mesh(
    new THREE.CircleGeometry(0.05, 18),
    new THREE.MeshBasicMaterial({ color: 0xe23d3d, transparent: true, opacity: 0.72, depthWrite: false })
  );
  well.position.set(mid.x, mid.y, 0.034);
  well.visible = false;
  group.add(well);

  const trayMat = new THREE.MeshStandardMaterial({
    color: 0xb7fff0,
    emissive: 0x46f0c8,
    emissiveIntensity: 0.18,
    metalness: 0.35,
    roughness: 0.32,
  });
  const tray = new THREE.Mesh(
    new THREE.BoxGeometry(def.trayHalf * 2, def.trayDepth, 0.02),
    trayMat
  );
  tray.position.set(
    path.mouth.x + path.tangent.x * (def.trayDepth * 0.5 + 0.008),
    path.mouth.y + path.tangent.y * (def.trayDepth * 0.5 + 0.008),
    0.02
  );
  tray.rotation.z = Math.atan2(path.tangent.y, path.tangent.x) - Math.PI / 2;
  tray.visible = false;
  group.add(tray);

  const piece = makePiece(def.piece);
  piece.scale.setScalar(Math.min(1, (def.pieceRadius / 0.026) * 1.05));
  piece.position.set(path.pocket.x, path.pocket.y, 0.05);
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
    lock.position.set(path.pocket.x, path.pocket.y, 0.078);
    group.add(lock);
    tape = makeTape(hazard);
    tape.position.z = 0.064;
    group.add(tape);
  }

  return {
    id: def.id,
    name: def.name,
    ailment: def.ailment,
    diagnosis: def.diagnosis,
    points: def.points,
    pieceRadius: def.pieceRadius,
    tipRadius: TIP_RADIUS,
    warnPad: def.id === 'head' ? 0.014 : WARN_PAD,
    grabRadius: GRAB_RADIUS,
    camDist: def.camDist,
    group,
    piece,
    pieceX: path.pocket.x,
    pieceY: path.pocket.y,
    pocket: path.pocket,
    walls: path.walls,
    safe: path.safe,
    mouth: path.mouth,
    tangent: path.tangent,
    side: path.side,
    trayHalf: def.trayHalf,
    rimMat,
    trayMat,
    tray,
    recess,
    rims,
    leftCover,
    rightCover,
    markMat,
    markDashes,
    slitBits,
    thread,
    knotGroup,
    knotMeshes,
    knotPts,
    well,
    guideMeas,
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
    carrying: false,
    locked: Boolean(def.locked),
    phase: Math.random() * Math.PI * 2,
    guide: def.pts.map(([x, y]) => ({ x, y })),
  };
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
  const open = cavity.stage === 'open' || cavity.stage === 'extracted';
  const goal = open ? 1 : 0;
  cavity.openAmt += (goal - cavity.openAmt) * Math.min(1, dt * 8);
  const slide = cavity.openAmt * 0.07;
  cavity.leftCover.position.set(cavity.side.x * slide, cavity.side.y * slide, 0.03);
  cavity.rightCover.position.set(-cavity.side.x * slide, -cavity.side.y * slide, 0.03);

  cavity.recess.visible = open;
  for (const rim of cavity.rims) rim.visible = open;
  cavity.tray.visible = open;
  cavity.piece.visible = open && !cavity.stowed;

  const cutFromEnd = cavity.cutDir === -1;
  const cutEdge = cutFromEnd ? cavity.guideMeas.length - cavity.cutDist : cavity.cutDist;
  for (const dash of cavity.markDashes) {
    const ahead = cutFromEnd
      ? dash.userData.along <= cutEdge + 0.001
      : dash.userData.along >= cutEdge - 0.001;
    dash.visible = cavity.stage === 'closed' && ahead;
  }
  for (const bit of cavity.slitBits) {
    const opened = cutFromEnd ? bit.userData.along >= cutEdge : bit.userData.along <= cutEdge;
    bit.visible = cavity.stage === 'closed' && cavity.cutDist > 0.002 && opened;
  }

  if (cavity.flash > 0 && cavity.stage === 'closed') {
    cavity.markMat.emissive.setHex(0xff2a1a);
    cavity.markMat.emissiveIntensity = 1.4 * cavity.flash;
  } else {
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3 + cavity.phase);
    cavity.markMat.emissive.setHex(cavity.locked ? 0x8a5a62 : 0xff5a6a);
    cavity.markMat.emissiveIntensity = cavity.locked ? 0.08 : 0.25 + pulse * 0.9;
  }

  cavity.well.visible = open;
  if (open) {
    const beat = 0.85 + 0.15 * Math.sin(elapsed * 6 + cavity.phase);
    cavity.well.scale.setScalar(beat * (cavity.flash > 0 ? 1.35 : 1));
  }

  cavity.knotGroup.visible = cavity.stage === 'extracted';
  if (cavity.stage === 'extracted') {
    const lastKnot = cavity.knotMeshes.length - 1;
    const fromEnd = cavity.stitchDir === -1;
    cavity.knotMeshes.forEach((mesh, i) => {
      const current = fromEnd ? i === lastKnot - cavity.stitchIndex : i === cavity.stitchIndex;
      const tied = fromEnd ? i > lastKnot - cavity.stitchIndex : i < cavity.stitchIndex;
      mesh.material.color.setHex(tied ? 0xf4efe4 : 0xfff6ea);
      mesh.material.emissive.setHex(current ? 0xffe1a8 : 0x000000);
      mesh.material.emissiveIntensity = current ? 0.7 + 0.3 * Math.sin(elapsed * 8) : 0;
      mesh.scale.setScalar(current ? 1.35 : 1);
    });
  }

  cavity.thread.visible = cavity.stage === 'stitched';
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

function addRim(group, a, b, material) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  if (length < 0.0001) return;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(length, 0.022, 0.03), material);
  mesh.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, 0.032);
  mesh.rotation.z = Math.atan2(dy, dx);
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

function buildPath(points, widths) {
  const left = [];
  const right = [];
  for (let i = 0; i < points.length; i += 1) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const w = widths[i];
    left.push({ x: points[i].x - ty * w, y: points[i].y + tx * w });
    right.push({ x: points[i].x + ty * w, y: points[i].y - tx * w });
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

function chooseDir(meas, sample) {
  const nearStart = sample.dist <= CUT_BAND && sample.along <= CUT_REACH;
  const nearEnd = sample.dist <= CUT_BAND && sample.along >= meas.length - CUT_REACH;
  if (!nearStart && !nearEnd) return 0;
  if (nearStart && nearEnd) return sample.along <= meas.length * 0.5 ? 1 : -1;
  return nearEnd ? -1 : 1;
}

function awayFromEnds(meas, x, y) {
  const start = pointAlong(meas, 0);
  const end = pointAlong(meas, meas.length);
  const fromEnds = Math.min(
    Math.hypot(x - start.x, y - start.y),
    Math.hypot(x - end.x, y - end.y)
  );
  return fromEnds > NICK_BAND;
}

function advanceTrace(meas, sample, dir, covered) {
  const progressed = dir === 1 ? sample.along : meas.length - sample.along;
  let next = covered;
  if (
    sample.dist <= CUT_BAND
    && progressed >= covered - 0.012
    && progressed <= covered + CUT_REACH
  ) {
    next = Math.max(covered, progressed);
  }
  const finishAlong = dir === 1 ? meas.length : 0;
  if (
    sample.dist <= CUT_BAND
    && Math.abs(sample.along - finishAlong) <= 0.014
    && next >= meas.length - 0.05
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
