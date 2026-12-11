import * as THREE from 'three';

export const TWISTS = {
  ear: {
    kind: 'silent',
    label: 'No Warning Hum',
    hint: 'No warning hum here — watch the metal glow.',
  },
  tongue: {
    kind: 'sway',
    label: 'Wagging Channel',
    hint: 'The channel sways side to side — move with it.',
  },
  shoulder: {
    kind: 'heavy',
    label: 'Heavy Inertia',
    hint: 'Heavy inertia — guide it smoothly around corners.',
  },
  back: {
    kind: 'spring',
    label: 'Spring Overshoot',
    hint: 'Overshoots on sharp turns — ease off before bends.',
  },
  stomach: {
    kind: 'flutter',
    label: 'Speed Flutter',
    hint: 'Flutters wilder the faster you pull — go slow.',
  },
  knee: {
    kind: 'gate',
    label: 'Swinging Gate',
    hint: 'Time your pull as the hinged bar swings open.',
  },
  foot: {
    kind: 'kick',
    label: 'Reflex Kick',
    hint: 'Watch for the quiver — a reflex kick jolts the foot.',
  },
  head: {
    kind: 'balloon',
    label: 'Buoyant Drift',
    hint: 'Drifts like a balloon in the tightest channel.',
  },
};

export function initTwistState(cavity) {
  const spec = TWISTS[cavity.id] || { kind: 'none', label: '', hint: '' };
  cavity.twist = spec;
  cavity.twistState = {
    vx: 0,
    vy: 0,
    sway: 0,
    gateAngle: 0,
    gateSeg: null,
    kickTimer: 2.2,
    kickWarned: false,
    kickTelegraph: 0,
    kickJolt: 0,
    kickDir: 1,
  };
}

export function resetTwistState(cavity) {
  if (!cavity.twistState) initTwistState(cavity);
  const ts = cavity.twistState;
  ts.vx = 0;
  ts.vy = 0;
  ts.sway = 0;
  ts.gateAngle = 0;
  ts.gateSeg = null;
  ts.kickTimer = 2.4;
  ts.kickWarned = false;
  ts.kickTelegraph = 0;
  ts.kickJolt = 0;
  ts.kickDir = 1;
  if (cavity.basePos) {
    cavity.group.position.copy(cavity.basePos);
  }
}

export function buildGateVisual(cavity) {
  if (cavity.id !== 'knee') return null;
  const idx = Math.min(2, cavity.guide.length - 2);
  const pt = cavity.guide[idx];
  const next = cavity.guide[idx + 1];
  const tx = next.x - pt.x;
  const ty = next.y - pt.y;
  const tlen = Math.hypot(tx, ty) || 1;
  const nx = -ty / tlen;
  const ny = tx / tlen;
  const halfW = (cavity.def.widths[idx] || 0.048) * (cavity.channelScale || 1);

  const pivotX = pt.x + nx * halfW;
  const pivotY = pt.y + ny * halfW;
  const barLen = halfW * 1.28;
  const baseAngle = Math.atan2(-ny, -nx);

  const pivotGroup = new THREE.Group();
  pivotGroup.position.set(pivotX, pivotY, 0.045);

  const hingeMat = new THREE.MeshStandardMaterial({
    color: 0xd99b38,
    metalness: 0.78,
    roughness: 0.28,
    emissive: 0x4a2a08,
    emissiveIntensity: 0.35,
  });
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.036, 10), hingeMat);
  pin.rotation.x = Math.PI / 2;
  pivotGroup.add(pin);

  const bar = new THREE.Mesh(new THREE.BoxGeometry(barLen, 0.012, 0.022), hingeMat);
  bar.position.x = barLen * 0.5;
  bar.castShadow = true;
  pivotGroup.add(bar);

  pivotGroup.visible = false;
  cavity.layoutGroup.add(pivotGroup);

  return {
    group: pivotGroup,
    mat: hingeMat,
    pivot: { x: pivotX, y: pivotY },
    barLen,
    baseAngle,
  };
}

export function updateTwistEnvironment(cavity, dt, elapsed, strength, callbacks = {}) {
  const ts = cavity.twistState;
  if (!ts) return;
  const isOpen = cavity.stage === 'open';
  const kind = cavity.twist.kind;

  // 1) Sway (Tongue): gently wag the channel sideways
  if (kind === 'sway' && cavity.basePos) {
    const targetSway = isOpen ? Math.sin(elapsed * (1.85 + strength * 0.45)) * 0.026 * strength : 0;
    ts.sway += (targetSway - ts.sway) * Math.min(1, dt * 8);
    const axis = new THREE.Vector3(1, 0, 0).applyQuaternion(cavity.group.quaternion);
    cavity.group.position.copy(cavity.basePos).addScaledVector(axis, ts.sway);
  }

  // 2) Gate (Knee): hinged bar swinging open and closed
  if (kind === 'gate' && cavity.gate) {
    cavity.gate.group.visible = isOpen;
    if (isOpen) {
      const speed = 1.45 + strength * 0.45;
      const wave = 0.5 + 0.5 * Math.sin(elapsed * speed);
      const swing = wave * (Math.PI * 0.56);
      const angle = cavity.gate.baseAngle + swing;
      ts.gateAngle = angle;
      cavity.gate.group.rotation.z = angle;
      const tipX = cavity.gate.pivot.x + Math.cos(angle) * cavity.gate.barLen;
      const tipY = cavity.gate.pivot.y + Math.sin(angle) * cavity.gate.barLen;
      ts.gateSeg = [cavity.gate.pivot, { x: tipX, y: tipY }];
      const closing = wave < 0.35;
      cavity.gate.mat.emissive.setHex(closing ? 0xff4c24 : 0x55340a);
      cavity.gate.mat.emissiveIntensity = closing ? 0.9 : 0.3;
    } else {
      ts.gateSeg = null;
    }
  }

  // 3) Kick (Foot): periodic telegraphed reflex kick
  if (kind === 'kick' && cavity.basePos) {
    if (isOpen && cavity.carrying) {
      ts.kickTimer -= dt;
      if (ts.kickTimer <= 0.72 && !ts.kickWarned) {
        ts.kickWarned = true;
        if (callbacks.onKickWarn) callbacks.onKickWarn();
      }
      if (ts.kickTimer <= 0.72 && ts.kickTimer > 0) {
        ts.kickTelegraph = 1 - ts.kickTimer / 0.72;
        const quiver = Math.sin(elapsed * 55) * 0.004 * ts.kickTelegraph;
        const axis = new THREE.Vector3(1, 0, 0).applyQuaternion(cavity.group.quaternion);
        cavity.group.position.copy(cavity.basePos).addScaledVector(axis, quiver);
      } else if (ts.kickTimer <= 0) {
        ts.kickJolt = 1;
        ts.kickDir = Math.random() < 0.5 ? -1 : 1;
        ts.kickTimer = Math.max(2.0, 3.4 - strength * 0.6);
        ts.kickWarned = false;
        ts.kickTelegraph = 0;
        if (callbacks.onKickThump) callbacks.onKickThump();
      }
    } else {
      ts.kickTelegraph = 0;
      ts.kickWarned = false;
      ts.kickTimer = Math.max(ts.kickTimer, 1.4);
    }

    if (ts.kickJolt > 0) {
      ts.kickJolt = Math.max(0, ts.kickJolt - dt * 5.5);
      const offset = Math.sin(ts.kickJolt * Math.PI) * 0.022 * strength * ts.kickDir;
      const axis = new THREE.Vector3(1, 0, 0).applyQuaternion(cavity.group.quaternion);
      cavity.group.position.copy(cavity.basePos).addScaledVector(axis, offset);
    } else if (ts.kickTelegraph === 0) {
      cavity.group.position.copy(cavity.basePos);
    }
  }
}

export function stepPieceWithTwist(cavity, targetX, targetY, dt, elapsed, strength, maxStep) {
  const kind = cavity.twist ? cavity.twist.kind : 'none';
  const ts = cavity.twistState;
  const px = cavity.pieceX;
  const py = cavity.pieceY;
  let nx = targetX;
  let ny = targetY;

  if (kind === 'heavy') {
    // Smooth sluggish inertia — lags behind tweezers
    const responsiveness = Math.max(3.6, 8.2 - strength * 2.6);
    const alpha = 1 - Math.exp(-responsiveness * dt);
    nx = px + (targetX - px) * alpha;
    ny = py + (targetY - py) * alpha;
  } else if (kind === 'spring' && ts) {
    // Under-damped spring — overshoots on sudden direction changes
    const stiffness = 135;
    const damping = Math.max(7.2, 13.5 - strength * 3.6);
    const ax = (targetX - px) * stiffness - ts.vx * damping;
    const ay = (targetY - py) * stiffness - ts.vy * damping;
    ts.vx += ax * dt;
    ts.vy += ay * dt;
    nx = px + ts.vx * dt;
    ny = py + ts.vy * dt;
  } else if (kind === 'flutter') {
    // Flutters perpendicular to movement; wilder the faster you move
    const vx = (targetX - px) / Math.max(0.008, dt);
    const vy = (targetY - py) / Math.max(0.008, dt);
    const speed = Math.hypot(vx, vy);
    const intensity = Math.min(1, speed / 0.65) * 0.01 * strength;
    const jitterX = Math.sin(elapsed * 29) * intensity + Math.cos(elapsed * 19) * intensity * 0.35;
    const jitterY = Math.cos(elapsed * 23) * intensity * 0.45;
    nx = targetX + jitterX;
    ny = targetY + jitterY;
  } else if (kind === 'balloon') {
    // Gentle buoyant drift
    const drift = 0.048 * strength;
    const bx = Math.sin(elapsed * 2.1 + cavity.phase) * drift * dt;
    const by = (0.45 + 0.55 * Math.cos(elapsed * 1.55)) * drift * 0.65 * dt;
    nx = px + (targetX - px) * Math.min(1, dt * 11) + bx;
    ny = py + (targetY - py) * Math.min(1, dt * 11) + by;
  }

  // Cap single-frame displacement so nothing can tunnel through a wall
  const dx = nx - px;
  const dy = ny - py;
  const dist = Math.hypot(dx, dy);
  if (dist > maxStep) {
    const r = maxStep / dist;
    nx = px + dx * r;
    ny = py + dy * r;
  }

  return { x: nx, y: ny };
}

export function isSilentWarning(cavity) {
  return Boolean(cavity && cavity.twist && cavity.twist.kind === 'silent');
}

export function extraWallSegments(cavity) {
  if (cavity && cavity.twistState && cavity.twistState.gateSeg) {
    return [cavity.twistState.gateSeg];
  }
  return [];
}
