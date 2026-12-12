import * as THREE from 'three';

const GOLD = 0xffc048, MINT = 0x62ffcd, RED = 0xf23653;
const near = (a, b, r) => Math.hypot(a.x - b.x, a.y - b.y) < r;
const clamp = n => Math.max(0, Math.min(1, n));

function mesh(group, geometry, color, x, y, z, lit = false) {
  const material = lit ? new THREE.MeshStandardMaterial({ color, roughness: 0.35 }) :
    new THREE.MeshBasicMaterial({ color });
  const obj = new THREE.Mesh(geometry, material);
  obj.position.set(x, y, z);
  group.add(obj);
  return obj;
}

function bar(group, color, x, y, width, height, z = 0.051) {
  return mesh(group, new THREE.BoxGeometry(width, height, 0.008), color, x, y, z);
}

function ring(group, color, point, radius = 0.026) {
  return mesh(group, new THREE.TorusGeometry(radius, 0.003, 6, 32), color, point.x, point.y, 0.061);
}

export function resetTwistState(c) {
  c.twistState = {
    time: 0, walls: [], grabs: 0, waveIndex: 0, loopIndex: 0, tug: 0,
    flower: { ...c.pocket }, lured: false, hiccups: 0, rebounds: 0, squeeze: 0, dwell: 0,
  };
}

function buildGate(c, root) {
  const pt = c.guide[2], next = c.guide[3];
  const base = Math.atan2(next.y - pt.y, next.x - pt.x) - Math.PI / 2;
  const width = c.def.widths[2] * c.channelScale;
  const pivot = { x: pt.x - Math.cos(base) * width, y: pt.y - Math.sin(base) * width };
  const length = width * 1.28;
  const hinge = new THREE.Group();
  hinge.position.set(pivot.x, pivot.y, 0.045);
  root.add(hinge);
  const pin = mesh(hinge, new THREE.CylinderGeometry(0.011, 0.011, 0.036, 10), GOLD, 0, 0, 0, true);
  pin.rotation.x = Math.PI / 2;
  const arm = mesh(hinge, new THREE.BoxGeometry(length, 0.012, 0.022), GOLD, length / 2, 0, 0, true);
  arm.castShadow = true;
  return { pivot, length, base, hinge, arm };
}

function buildBow(c, root) {
  const side = c.mirror ? -1 : 1;
  const points = [
    [-0.077, -0.088], [-0.04, -0.044], [0, 0],
    [-0.052, 0.057], [-0.107, 0.045], [-0.108, -0.004], [-0.054, -0.022], [0, 0],
    [0.052, 0.057], [0.107, 0.045], [0.108, -0.004], [0.054, -0.022], [0, 0],
    [0.04, -0.044], [0.077, -0.088],
  ].map(([x, y]) => new THREE.Vector3(x * side, y, 0.066));
  const ribbon = new THREE.Group();
  root.add(ribbon);
  const path = new THREE.CatmullRomCurve3(points);
  const spans = points.slice(1).map((_, i) => {
    const samples = Array.from({ length: 7 }, (_, j) => path.getPoint((i + j / 6) / (points.length - 1)));
    const curve = new THREE.CatmullRomCurve3(samples);
    return mesh(ribbon, new THREE.TubeGeometry(curve, 6, 0.009, 8), RED, 0, 0, 0, true);
  });
  const target = ring(root, GOLD, points[0], 0.017);
  target.position.z = 0.079;
  return { points, spans, target, ribbon };
}

const SPRING_START = -0.075, STOP = 0.012, BRACKET = 0.084;

function buildSpring(root) {
  const band = bar(root, GOLD, 0, SPRING_START, 0.09, 0.012, 0.065);
  bar(root, 0x95bdcf, 0, BRACKET, 0.09, 0.012, 0.065);
  for (const side of [-1, 1]) {
    bar(root, 0x243d46, side * 0.04, 0, 0.005, 0.17, 0.042);
    const block = bar(root, MINT, side * 0.044, STOP, 0.024, 0.022, 0.052);
    for (const dx of [-0.006, 0.006]) {
      bar(block, 0x16363b, dx, 0, 0.004, 0.022, 0.005).rotation.z = -0.42;
    }
  }
  const latch = bar(root, MINT, 0, STOP, 0.083, 0.013, 0.072);
  return { band, latch };
}

function buildFlower(c, root) {
  const flower = new THREE.Group();
  root.add(flower);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    mesh(flower, new THREE.SphereGeometry(0.009, 10, 6), 0xfff9d9,
      Math.cos(a) * 0.016, Math.sin(a) * 0.016, 0.05, true);
  }
  mesh(flower, new THREE.SphereGeometry(0.012, 10, 8), GOLD, 0, 0, 0.056);
  const jaws = [-1, 1].map(side => {
    const jaw = bar(root, RED, 0, 0.028, 0.075, 0.015);
    for (let i = -2; i <= 2; i++) bar(jaw, 0xfff3d3, i * 0.014, 0, 0.009, 0.01, 0.007);
    jaw.userData.side = side;
    return jaw;
  });
  return { flower, jaws, home: ring(root, MINT, c.pocket, 0.034) };
}

function buildTable(root) {
  const table = new THREE.Group();
  root.add(table);
  mesh(table, new THREE.BoxGeometry(0.086, 0.044, 0.013), 0x9e552d, 0, 0, 0, true);
  for (const side of [-1, 1]) {
    const x = side * 0.032;
    bar(table, 0x63361b, x, -0.026, 0.01, 0.022, -0.008);
    mesh(table, new THREE.SphereGeometry(0.008, 10, 6), 0x223043, x, -0.037, -0.008);
    bar(table, 0xefad69, 0, side * 0.018, 0.081, 0.002, 0.004);
  }
  // Even the patient's furniture has a coffee break.
  const cup = mesh(table, new THREE.CylinderGeometry(0.012, 0.009, 0.018, 16),
    0xfff6d8, -0.01, 0, 0.016, true);
  cup.rotation.x = Math.PI / 2;
  mesh(table, new THREE.CircleGeometry(0.009, 16), 0x452315, -0.01, 0, 0.0255);
  mesh(table, new THREE.TorusGeometry(0.006, 0.002, 6, 12), 0xfff6d8, 0.002, 0, 0.017);
  return table;
}

function buildStamp(root) {
  const stamp = new THREE.Group();
  root.add(stamp);
  const block = bar(stamp, 0x981b30, 0, 0, 0.118, 0.112, 0);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff4dd';
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineWidth = 7;
  ctx.strokeRect(6, 7, 244, 114);
  ctx.font = '900 58px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('DENIED', 128, 84, 222);
  const label = mesh(block, new THREE.PlaneGeometry(0.115, 0.057), 0xffffff, 0, 0, 0.006);
  label.material.map = new THREE.CanvasTexture(canvas);
  label.material.transparent = true;
  return stamp;
}

export function buildChallenge(c) {
  const root = new THREE.Group();
  c.layoutGroup.add(root);
  root.visible = false;
  const props = { root };
  if (c.id === 'knee') Object.assign(props, buildGate(c, root));
  if (c.id === 'tongue') Object.assign(props, buildBow(c, root));
  if (c.id === 'back') Object.assign(props, buildSpring(root));
  if (c.id === 'stomach') Object.assign(props, buildFlower(c, root));
  if (c.id === 'foot' || c.id === 'head') {
    props.bay = { x: c.mirror ? -0.091 : 0.091, y: -0.012 };
    props.parking = ring(root, MINT, props.bay, 0.027);
    if (c.id === 'foot') props.table = buildTable(root);
    else {
      props.stamp = buildStamp(root);
      props.stop = bar(root, RED, 0, 0.106, 0.128, 0.012);
      for (const x of [-0.045, -0.015, 0.015, 0.045]) {
        bar(props.stop, 0xfff6d8, x, 0, 0.012, 0.012, 0.005).rotation.z = 0.38;
      }
      props.shadow = new THREE.Group();
      root.add(props.shadow);
      for (let i = -3; i <= 3; i++) {
        bar(props.shadow, RED, 0, 0.01 + i * 0.017, 0.118, 0.005, 0.041);
      }
    }
  }
  if (['ear', 'head'].includes(c.id)) {
    props.home = ring(root, MINT, c.pocket, 0.029);
    props.wave = bar(root, GOLD, 0, 0, 0.12, 0.006);
    for (const i of [-1, 1]) {
      const echo = bar(props.wave, 0xfff2ab, 0, i * 0.01, 0.085, 0.002, 0);
      echo.scale.x = 0.85;
    }
  }
  return props;
}

// Fill the footprint as well as its perimeter: the stamp can land on a
// stationary piece without the piece crossing any of its four edges.
function footprint(s, x, y, w, h) {
  const rows = Math.ceil(h / 0.014);
  for (let i = 0; i <= rows; i++) {
    const row = y - h / 2 + i * h / rows;
    s.walls.push([{ x: x - w / 2, y: row }, { x: x + w / 2, y: row }]);
  }
}

function traffic(c, audio) {
  const s = c.twistState, p = c.challenge;
  const parked = c.carrying && near({ x: c.pieceX, y: c.pieceY }, p.bay, 0.032);
  p.parking.material.color.setHex(parked ? 0xffffff : MINT);
  p.parking.scale.setScalar(parked ? 1 : 1 + Math.sin(s.time * 6) * 0.1);
  if (p.table) {
    // A short stationary beat at each end makes the reversal predictable.
    const leg = s.time % 2.6;
    const direction = (Math.floor(s.time / 2.6) % 2 ? -1 : 1) * (c.mirror ? -1 : 1);
    const x = direction * (clamp((leg - 0.65) / 1.35) - 0.5) * 0.34;
    p.table.position.set(x, 0.056, 0.079);
    footprint(s, x, 0.048, 0.086, 0.06);
    if (Math.abs(x) < 0.06 && parked) s.parked = true;
    s.striking = Math.abs(x) < 0.125;
    s.incident = 'The coffee table claimed another toe.';
  } else {
    const phase = s.time % 4.8;
    const warning = phase >= 1.42 && phase < 2.48;
    const down = phase >= 2.48 && phase < 3.28;
    if (warning && !s.warning) audio.warning();
    if (down && !s.down) audio.stamp();
    s.warning = warning;
    s.down = down;
    // A successful dodge opens the file slot even if the player lets go.
    if (down && parked && !s.filed) {
      s.filed = true;
      audio.tick();
    }
    p.stop.visible = !s.filed;
    if (!s.filed) s.walls.push([{ x: -0.064, y: 0.106 }, { x: 0.064, y: 0.106 }]);
    p.shadow.visible = warning;
    // The preview floats beside the route. The striped shadow marks its impact.
    const lift = clamp(Math.max((2.48 - phase) / 0.22, (phase - 3.28) / 0.25));
    p.stamp.position.set(-Math.sign(p.bay.x) * lift * 0.124, 0.01, 0.09 + lift * 0.02);
    p.stamp.scale.setScalar(1 - lift * 0.4);
    p.stamp.rotation.z = lift * -0.15;
    p.stamp.visible = warning || down || (phase >= 3.28 && phase < 3.53);
    if (down) {
      footprint(s, 0, 0.01, 0.118, 0.112);
      s.striking = true;
      s.incident = 'The thought was stamped DENIED.';
    }
  }
}

function hiccup(c, audio) {
  const p = c.challenge, s = c.twistState;
  const phase = s.time % 3.55;
  const warning = phase > 1.72 && phase < 2.6;
  if (warning && !s.warning) audio.warning();
  s.warning = warning;
  const bite = clamp(Math.min((phase - 2.6) / 0.22, (3.4 - phase) / 0.22));
  if (bite > 0.92 && !s.down) audio.thud();
  s.down = bite > 0.92;
  for (const jaw of p.jaws) {
    const side = jaw.userData.side;
    const tip = side * (0.078 * (1 - bite) + (warning ? 0.006 * Math.sin(phase * 41) : 0));
    jaw.position.x = tip + side * 0.0375;
    jaw.material.color.setHex(warning ? GOLD : RED);
    s.walls.push([{ x: tip, y: 0.028 }, { x: tip + side * 0.075, y: 0.028 }]);
  }
  s.striking = bite > 0;
  s.incident = 'A hiccup caught the butterfly.';
}

// Time advances only while this procedure is controllable. The mesh and both
// collision probes use the same endpoints, including after a pause or a flip.
export function advanceHazards(c, dt, strength, audio) {
  if (c.stage !== 'open') return;
  const s = c.twistState, p = c.challenge;
  s.time += dt * (0.65 + strength * 0.35);
  s.walls = [];
  s.striking = false;
  if (c.id === 'knee') {
    const wave = 0.5 + 0.5 * Math.sin(s.time * 1.9);
    const angle = p.base + wave * Math.PI * 0.56;
    p.hinge.rotation.z = angle;
    p.arm.material.color.setHex(wave < 0.35 ? RED : GOLD);
    s.walls.push([p.pivot, {
      x: p.pivot.x + Math.cos(angle) * p.length,
      y: p.pivot.y + Math.sin(angle) * p.length,
    }]);
  }
  if (p.wave) {
    const period = c.id === 'ear' ? 3.6 : 4.8;
    s.waveIndex = Math.floor(s.time / period);
    const phase = s.time % period;
    const start = c.pocket.y + 0.039;
    const end = c.id === 'ear' ? c.mouth.y + 0.043 : 0.023;
    const y = start + (end - start) * clamp((phase - 0.45) / 1.65);
    p.wave.visible = phase < 2.1;
    p.wave.position.y = y;
    p.wave.scale.x = c.channelScale;
    if (p.wave.visible) {
      s.walls.push([{ x: -0.06 * c.channelScale, y }, { x: 0.06 * c.channelScale, y }]);
      s.striking = true;
      s.incident = c.id === 'ear' ? 'The plug overtook the sound wave.' : 'The thought outran the pulse.';
    }
  }
  if (c.id === 'tongue') s.tug = Math.max(0, s.tug - dt * 2.6);
  if (p.bay) traffic(c, audio);
  if (p.flower && s.lured) hiccup(c, audio);
  if (p.band && !s.pressing) s.squeeze = Math.max(0, s.squeeze - dt * 6);
}

export function presentChallenge(c, elapsed) {
  const p = c.challenge, s = c.twistState;
  p.root.visible = (c.stage === 'open' || (c.id === 'back' && c.stage === 'extracted')) && !c.locked;
  if (!p.root.visible) return;
  if (p.stop) c.tray.visible = Boolean(s.filed);
  if (p.band) {
    p.band.visible = p.latch.visible = c.stage === 'open';
    const y = SPRING_START + s.squeeze * (STOP - SPRING_START);
    p.band.position.y = y;
    p.latch.scale.x = Math.max(0.001, s.dwell / 0.32);
    c.piece.position.y = (BRACKET + y) / 2;
    c.piece.scale.y = (BRACKET - y) / 0.09;
    c.piece.position.x = 0;
  }
  if (p.flower) {
    p.flower.position.set(s.flower.x, s.flower.y, 0);
    p.flower.visible = !s.lured;
    for (const jaw of p.jaws) jaw.visible = s.lured;
    if (!s.lured) {
      c.pieceX = s.following ? s.flower.x : 0.043 * Math.sin(s.time * 2.1);
      c.pieceY = s.following ? s.flower.y : 0.044 + 0.024 * Math.cos(s.time * 3.1);
      c.piece.position.set(c.pieceX, c.pieceY, 0.077);
    }
    c.piece.scale.x = s.lured ? 0.66 : 0.72 + 0.24 * Math.sin(s.time * 14);
  }
  if (p.ribbon) {
    p.ribbon.scale.setScalar(1 - s.tug * 0.32);
    p.spans.forEach((tube, i) => {
      tube.visible = i >= s.loopIndex;
      tube.material.color.setHex(i === s.loopIndex ? GOLD : RED);
    });
    const target = p.points[s.loopIndex];
    p.target.position.set(target.x, target.y, 0.079);
    p.target.scale.setScalar(1 + 0.13 * Math.sin(elapsed * 7));
  }
}

export function beginAction(c, cursor, audio) {
  const s = c.twistState, p = c.challenge;
  if (p.band && near(cursor, p.band.position, 0.048)) {
    s.pressing = true;
    audio.grab();
    return true;
  }
  if (p.flower && near(cursor, s.flower, 0.042)) {
    audio.grab();
    return true;
  }
  if (c.id === 'tongue') {
    if (near(cursor, p.points.at(-1), 0.033) && s.loopIndex < 13) {
      s.wrongTail = true;
      s.tug = 1;
      c.partHits++;
      audio.boing();
      return false;
    }
    if (near(cursor, p.points[s.loopIndex], 0.036)) {
      audio.grab();
      return true;
    }
  }
  return false;
}

export function moveAction(c, cursor, dt, audio) {
  const s = c.twistState, p = c.challenge;
  if (p.band) {
    s.squeeze = clamp((cursor.y - SPRING_START) / (STOP - SPRING_START));
    const aligned = Math.abs(cursor.y - STOP) < 0.021 && Math.abs(cursor.x) < 0.047;
    if (aligned) s.squeeze = 1;
    s.dwell = aligned ? Math.min(0.32, s.dwell + dt) : 0;
    if (s.dwell >= 0.32) {
      s.pressing = false;
      audio.tick();
      return true;
    }
  }
  if (p.flower) {
    s.flower.x = THREE.MathUtils.clamp(cursor.x, -0.07, 0.07);
    s.flower.y = THREE.MathUtils.clamp(cursor.y, c.pocket.y - 0.02, 0.1);
    if (!s.following && near(s.flower, { x: c.pieceX, y: c.pieceY }, 0.037)) {
      s.following = true;
      audio.tick();
    }
    if (s.following && near(s.flower, c.pocket, 0.029)) {
      s.lured = true;
      s.time = 0;
      c.pieceX = c.pocket.x;
      c.pieceY = c.pocket.y;
      audio.chime();
      return true;
    }
  }
  if (c.id === 'tongue' && near(cursor, p.points[s.loopIndex], 0.032)) {
    audio.tick();
    if (s.loopIndex === p.points.length - 1) return true;
    s.loopIndex++;
  }
  return false;
}

export function endAction(c, audio) {
  const s = c.twistState;
  if (s.pressing) {
    s.pressing = false;
    s.dwell = 0;
    s.rebounds++;
    audio.boing();
  }
}

export function extraWallSegments(c) {
  return c.stage === 'open' ? c.twistState.walls : [];
}
