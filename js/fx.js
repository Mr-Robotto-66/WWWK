import * as THREE from 'three';

const MAX_SPHERES = 240;
const MAX_CONFETTI = 120;
const CONFETTI_COLORS = [0xe23d3d, 0xf2c014, 0x1f7a62, 0xf7f1e4, 0x4aa3ff, 0x9a4d5c];

const TRAY_SLOTS = [
  [-0.12, -0.22],
  [0.10, -0.22],
  [-0.12, -0.07],
  [0.10, -0.07],
  [-0.12, 0.08],
  [0.10, 0.08],
  [-0.12, 0.23],
  [0.10, 0.23],
];

const TRAY_CENTER = new THREE.Vector3(1.18, 0.12, -0.2);
const DENT_DEPTH = 0.018;
const FLIGHT_TIME = 0.62;
const BOUNCE_TIME = 0.48;

export function createFX(scene, camera) {
  const dummy = new THREE.Object3D();
  const colorObj = new THREE.Color();
  const tmpVec = new THREE.Vector3();

  // Pool 1: spheres (blood beads, sparks, thread puffs, sparkles)
  const sphereGeo = new THREE.SphereGeometry(1, 6, 5);
  const sphereMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.35,
    metalness: 0.1,
    emissive: 0x000000,
  });
  const sphereMesh = new THREE.InstancedMesh(sphereGeo, sphereMat, MAX_SPHERES);
  sphereMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sphereMesh.frustumCulled = false;
  scene.add(sphereMesh);

  const spheres = [];
  for (let i = 0; i < MAX_SPHERES; i += 1) {
    spheres.push({
      alive: false,
      age: 0,
      life: 1,
      x: 0, y: -10, z: 0,
      vx: 0, vy: 0, vz: 0,
      gravity: 4,
      drag: 1,
      size: 0.01,
      bounce: 0.2,
      floorY: 0.08,
    });
    dummy.position.set(0, -100, 0);
    dummy.scale.setScalar(0.0001);
    dummy.updateMatrix();
    sphereMesh.setMatrixAt(i, dummy.matrix);
    sphereMesh.setColorAt(i, colorObj.setHex(0xffffff));
  }
  sphereMesh.instanceMatrix.needsUpdate = true;
  if (sphereMesh.instanceColor) sphereMesh.instanceColor.needsUpdate = true;
  let sphereCursor = 0;

  // Pool 2: confetti ribbons
  const confGeo = new THREE.BoxGeometry(0.03, 0.016, 0.005);
  const confMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
  const confMesh = new THREE.InstancedMesh(confGeo, confMat, MAX_CONFETTI);
  confMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  confMesh.frustumCulled = false;
  scene.add(confMesh);

  const confs = [];
  for (let i = 0; i < MAX_CONFETTI; i += 1) {
    confs.push({
      alive: false,
      age: 0,
      life: 5,
      x: 0, y: -10, z: 0,
      vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0,
      vrx: 0, vry: 0,
    });
    dummy.position.set(0, -100, 0);
    dummy.scale.setScalar(0.0001);
    dummy.updateMatrix();
    confMesh.setMatrixAt(i, dummy.matrix);
    confMesh.setColorAt(i, colorObj.setHex(CONFETTI_COLORS[i % CONFETTI_COLORS.length]));
  }
  confMesh.instanceMatrix.needsUpdate = true;
  if (confMesh.instanceColor) confMesh.instanceColor.needsUpdate = true;

  // Extracted pieces flying to and resting on the surgical tray
  const trayGroup = new THREE.Group();
  trayGroup.name = 'tray-trophies';
  scene.add(trayGroup);
  const tray = scene.getObjectByName('instrument-tray');
  const exhibits = new Map();

  // Red flash overlay
  const flashEl = document.createElement('div');
  flashEl.id = 'hit-flash';
  flashEl.setAttribute('aria-hidden', 'true');
  document.body.appendChild(flashEl);
  let flashAlpha = 0;

  // Floating score popup pool
  const popupHost = document.createElement('div');
  popupHost.id = 'popup-host';
  popupHost.setAttribute('aria-hidden', 'true');
  document.body.appendChild(popupHost);
  const popups = [];

  function allocSphere() {
    for (let k = 0; k < MAX_SPHERES; k += 1) {
      const idx = (sphereCursor + k) % MAX_SPHERES;
      if (!spheres[idx].alive) {
        sphereCursor = (idx + 1) % MAX_SPHERES;
        return idx;
      }
    }
    const idx = sphereCursor;
    sphereCursor = (sphereCursor + 1) % MAX_SPHERES;
    return idx;
  }

  function emitSphere(pos, vel, opts) {
    const idx = allocSphere();
    const p = spheres[idx];
    p.alive = true;
    p.age = 0;
    p.life = opts.life;
    p.x = pos.x;
    p.y = pos.y;
    p.z = pos.z;
    p.vx = vel.x;
    p.vy = vel.y;
    p.vz = vel.z;
    p.gravity = opts.gravity ?? 4.2;
    p.drag = opts.drag ?? 1.2;
    p.size = opts.size ?? 0.01;
    p.bounce = opts.bounce ?? 0.2;
    p.floorY = opts.floorY ?? 0.08;
    sphereMesh.setColorAt(idx, colorObj.setHex(opts.color));
    if (sphereMesh.instanceColor) sphereMesh.instanceColor.needsUpdate = true;
  }

  function tangentBasis(normal) {
    const n = normal.clone().normalize();
    const up = Math.abs(n.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const u = new THREE.Vector3().crossVectors(up, n).normalize();
    const v = new THREE.Vector3().crossVectors(n, u).normalize();
    return { n, u, v };
  }

  function bloodBeads(worldPos, normal, count = 10) {
    const { n, u, v } = tangentBasis(normal);
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spread = 0.25 + Math.random() * 0.6;
      const lift = 0.45 + Math.random() * 0.75;
      const vel = new THREE.Vector3()
        .addScaledVector(n, lift)
        .addScaledVector(u, Math.cos(a) * spread)
        .addScaledVector(v, Math.sin(a) * spread);
      emitSphere(worldPos, vel, {
        color: i % 3 === 0 ? 0x99111f : 0xd91e30,
        size: 0.0055 + Math.random() * 0.006,
        life: 0.48 + Math.random() * 0.35,
        gravity: 4.8,
        drag: 0.9,
        bounce: 0.15,
      });
    }
  }

  function sparks(worldPos, normal, count = 18) {
    const { n, u, v } = tangentBasis(normal);
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spread = 0.65 + Math.random() * 1.15;
      const lift = 0.65 + Math.random() * 1.1;
      const vel = new THREE.Vector3()
        .addScaledVector(n, lift)
        .addScaledVector(u, Math.cos(a) * spread)
        .addScaledVector(v, Math.sin(a) * spread);
      emitSphere(worldPos, vel, {
        color: i % 2 === 0 ? 0xffdf7a : 0xff7b22,
        size: 0.005 + Math.random() * 0.0045,
        life: 0.26 + Math.random() * 0.24,
        gravity: 3.4,
        drag: 2.2,
        bounce: 0.45,
      });
    }
  }

  function threadPuffs(worldPos, normal, count = 7) {
    const { n, u, v } = tangentBasis(normal);
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spread = 0.14 + Math.random() * 0.26;
      const lift = 0.18 + Math.random() * 0.35;
      const vel = new THREE.Vector3()
        .addScaledVector(n, lift)
        .addScaledVector(u, Math.cos(a) * spread)
        .addScaledVector(v, Math.sin(a) * spread);
      emitSphere(worldPos, vel, {
        color: i % 2 === 0 ? 0xfaf5eb : 0xe3d6c1,
        size: 0.005 + Math.random() * 0.004,
        life: 0.32 + Math.random() * 0.22,
        gravity: 0.6,
        drag: 3.2,
        bounce: 0,
      });
    }
  }

  function extractSparkles(worldPos, normal, count = 18) {
    const { n, u, v } = tangentBasis(normal);
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const spread = 0.35 + Math.random() * 0.65;
      const lift = 0.4 + Math.random() * 0.7;
      const vel = new THREE.Vector3()
        .addScaledVector(n, lift)
        .addScaledVector(u, Math.cos(a) * spread)
        .addScaledVector(v, Math.sin(a) * spread);
      emitSphere(worldPos, vel, {
        color: i % 2 === 0 ? 0x62ffd5 : 0xffe478,
        size: 0.006 + Math.random() * 0.005,
        life: 0.45 + Math.random() * 0.35,
        gravity: 1.8,
        drag: 1.8,
        bounce: 0.3,
      });
    }
  }

  function confetti(origin = new THREE.Vector3(0, 0.85, 1.05), count = MAX_CONFETTI) {
    const n = Math.min(MAX_CONFETTI, count);
    for (let i = 0; i < n; i += 1) {
      const c = confs[i];
      c.alive = true;
      c.age = 0;
      c.life = 4.5 + Math.random() * 2.5;
      c.x = origin.x + (Math.random() - 0.5) * 0.55;
      c.y = origin.y + (Math.random() - 0.5) * 0.15;
      c.z = origin.z + (Math.random() - 0.5) * 0.35;
      c.vx = (Math.random() - 0.5) * 2.1;
      c.vy = 1.5 + Math.random() * 2.0;
      c.vz = (Math.random() - 0.5) * 2.0;
      c.rx = Math.random() * Math.PI * 2;
      c.ry = Math.random() * Math.PI * 2;
      c.rz = Math.random() * Math.PI * 2;
      c.vrx = 3 + Math.random() * 5;
      c.vry = 2 + Math.random() * 4;
      confMesh.setColorAt(i, colorObj.setHex(CONFETTI_COLORS[i % CONFETTI_COLORS.length]));
    }
    if (confMesh.instanceColor) confMesh.instanceColor.needsUpdate = true;
  }

  function removeExhibit(id) {
    const exhibit = exhibits.get(id);
    if (!exhibit) return;
    if (id === 'foot' && exhibit.landed) tray?.userData.setDent(exhibit.slot, 0);
    // Geometry and materials belong to the original cavity piece.
    trayGroup.remove(exhibit.mesh);
    exhibits.delete(id);
  }

  function flyToTray(sourceMesh, startWorld, onLand, id = Symbol()) {
    removeExhibit(id);
    const occupied = new Set(Array.from(exhibits.values(), item => item.slot));
    const slot = TRAY_SLOTS.find(candidate => !occupied.has(candidate)) ?? TRAY_SLOTS[0];
    const mesh = sourceMesh.clone(true);
    mesh.visible = true;
    mesh.scale.multiplyScalar(id === 'foot' ? 1.8 : 1.35);

    // Measure the resting pose so even the upright spring touches the gauze.
    const pitch = id === 'back' ? 0 : -Math.PI / 2;
    const yaw = (Math.random() - 0.5) * 0.5;
    mesh.position.set(0, 0, 0);
    mesh.rotation.set(pitch, yaw, 0, 'YXZ');
    const height = -new THREE.Box3().setFromObject(mesh, true).min.y;
    const end = TRAY_CENTER.clone().add(new THREE.Vector3(slot[0], height, slot[1]));
    mesh.position.copy(startWorld);
    trayGroup.add(mesh);
    exhibits.set(id, {
      mesh, slot, end, pitch, yaw, height, onLand,
      start: startWorld.clone(),
      scale: mesh.scale.clone(),
      t: 0, landed: false, done: false,
    });
  }

  function updateExhibits(dt) {
    for (const [id, exhibit] of exhibits) {
      if (exhibit.done) continue;
      const { mesh, start, end, pitch, yaw } = exhibit;
      exhibit.t += dt;
      if (!exhibit.landed) {
        const u = Math.min(1, exhibit.t / FLIGHT_TIME);
        const arc = 4 * u * (1 - u);
        mesh.position.lerpVectors(start, end, THREE.MathUtils.smoothstep(u, 0, 1));
        mesh.position.y += 0.52 * arc;
        if (id === 'stomach') {
          // Flit sideways, beating the two cloned wings around their roots.
          const sway = Math.sin(u * Math.PI * 4) * arc;
          mesh.position.z += 0.14 * sway;
          mesh.position.y += 0.065 * Math.sin(u * Math.PI * 6) * arc;
          mesh.rotation.y = yaw + sway * 0.55;
          const beat = (0.45 + 0.55 * Math.sin(u * Math.PI * 12)) * arc;
          const [left, right] = mesh.children;
          if (left && right) {
            left.rotation.y = -beat;
            right.rotation.y = beat;
          }
        } else {
          mesh.rotation.y = yaw + (1 - u) * Math.PI * 2;
          mesh.rotation.x = pitch + arc * (id === 'foot' ? 0.35 : 1.25);
        }
        if (u < 1) continue;

        exhibit.landed = true;
        exhibit.done = id !== 'back';
        if (id === 'foot') {
          tray?.userData.setDent(exhibit.slot, DENT_DEPTH);
          mesh.position.y -= DENT_DEPTH;
        }
        extractSparkles(mesh.position, new THREE.Vector3(0, 1, 0), 8);
        exhibit.onLand?.();
        exhibit.onLand = null;
      }

      if (id === 'back') {
        const u = Math.min(1, (exhibit.t - FLIGHT_TIME) / BOUNCE_TIME);
        const hop = Math.abs(Math.sin(u * Math.PI * 2)) * (1 - u);
        const stretch = 1 - 0.34 * Math.cos(u * Math.PI * 4) * (1 - u);
        mesh.scale.y = exhibit.scale.y * stretch;
        mesh.position.y = TRAY_CENTER.y + exhibit.height * stretch + 0.21 * hop;
        mesh.rotation.z = hop * 0.36;
        exhibit.done = u >= 1;
      }
    }
  }

  function spawnPopup(text, worldPos, kind = 'good') {
    const el = document.createElement('div');
    el.className = `score-popup ${kind}`;
    el.textContent = text;
    popupHost.appendChild(el);
    const p = {
      el,
      world: worldPos.clone(),
      age: 0,
      life: 1.05,
    };
    popups.push(p);
    positionPopup(p);
  }

  function positionPopup(p) {
    tmpVec.copy(p.world).project(camera);
    const x = (tmpVec.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-tmpVec.y * 0.5 + 0.5) * window.innerHeight - p.age * 46;
    p.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    p.el.style.opacity = String(Math.max(0, 1 - Math.pow(p.age / p.life, 2)));
  }

  function triggerRedFlash(strength = 0.65) {
    flashAlpha = Math.max(flashAlpha, strength);
  }

  function update(dt) {
    // Update sphere particles
    let anySphere = false;
    for (let i = 0; i < MAX_SPHERES; i += 1) {
      const p = spheres[i];
      if (!p.alive) continue;
      anySphere = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.alive = false;
        dummy.position.set(0, -100, 0);
        dummy.scale.setScalar(0.0001);
        dummy.updateMatrix();
        sphereMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const damp = Math.max(0, 1 - p.drag * dt);
      p.vx *= damp;
      p.vz *= damp;
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < p.floorY && p.vy < 0) {
        p.y = p.floorY;
        p.vy *= -p.bounce;
        p.vx *= 0.6;
        p.vz *= 0.6;
      }
      const u = p.age / p.life;
      const scale = p.size * (1 - u * 0.8);
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(Math.max(0.0001, scale));
      dummy.updateMatrix();
      sphereMesh.setMatrixAt(i, dummy.matrix);
    }
    if (anySphere) sphereMesh.instanceMatrix.needsUpdate = true;

    // Update confetti
    let anyConf = false;
    for (let i = 0; i < MAX_CONFETTI; i += 1) {
      const c = confs[i];
      if (!c.alive) continue;
      anyConf = true;
      c.age += dt;
      if (c.age >= c.life) {
        c.alive = false;
        dummy.position.set(0, -100, 0);
        dummy.scale.setScalar(0.0001);
        dummy.updateMatrix();
        confMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      c.vy -= 3.1 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      c.rx += c.vrx * dt;
      c.ry += c.vry * dt;
      if (c.y < 0.08 && c.vy < 0) {
        c.y = 0.08;
        c.vy *= -0.28;
        c.vx *= 0.7;
        c.vz *= 0.7;
      }
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(c.rx, c.ry, c.rz);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      confMesh.setMatrixAt(i, dummy.matrix);
    }
    if (anyConf) confMesh.instanceMatrix.needsUpdate = true;

    updateExhibits(dt);

    // Update red flash overlay
    if (flashAlpha > 0.002) {
      flashAlpha = Math.max(0, flashAlpha - dt * 2.4);
      flashEl.style.opacity = flashAlpha.toFixed(3);
    } else if (flashEl.style.opacity !== '0') {
      flashEl.style.opacity = '0';
    }

    // Update score popups
    for (let i = popups.length - 1; i >= 0; i -= 1) {
      const p = popups[i];
      p.age += dt;
      if (p.age >= p.life) {
        p.el.remove();
        popups.splice(i, 1);
      } else {
        positionPopup(p);
      }
    }
  }

  function reset() {
    for (let i = 0; i < MAX_SPHERES; i += 1) {
      spheres[i].alive = false;
      dummy.position.set(0, -100, 0);
      dummy.scale.setScalar(0.0001);
      dummy.updateMatrix();
      sphereMesh.setMatrixAt(i, dummy.matrix);
    }
    sphereMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < MAX_CONFETTI; i += 1) {
      confs[i].alive = false;
      dummy.position.set(0, -100, 0);
      dummy.scale.setScalar(0.0001);
      dummy.updateMatrix();
      confMesh.setMatrixAt(i, dummy.matrix);
    }
    confMesh.instanceMatrix.needsUpdate = true;

    for (const id of exhibits.keys()) removeExhibit(id);
    flashAlpha = 0;
    flashEl.style.opacity = '0';
    while (popups.length > 0) {
      popups.pop().el.remove();
    }
  }

  return {
    bloodBeads,
    sparks,
    threadPuffs,
    extractSparkles,
    confetti,
    flyToTray,
    removeExhibit,
    spawnPopup,
    triggerRedFlash,
    update,
    reset,
  };
}
