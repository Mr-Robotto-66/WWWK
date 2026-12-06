import * as THREE from 'three';

const OVERVIEW_POS = new THREE.Vector3(0.95, 3.25, 1.9);
const OVERVIEW_TARGET = new THREE.Vector3(0, 0.18, 0.02);

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const background = new THREE.Color(0xd7eee6);
  scene.background = background;
  scene.fog = new THREE.Fog(0xd7eee6, 7, 14);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.02, 40);

  const hemi = new THREE.HemisphereLight(0xfff7ee, 0x6eae98, 0.78);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff3e2, 1.3);
  sun.position.set(3.4, 6.8, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 0.4;
  sun.shadow.camera.far = 18;
  sun.shadow.camera.left = -3.2;
  sun.shadow.camera.right = 3.2;
  sun.shadow.camera.top = 3.2;
  sun.shadow.camera.bottom = -3.2;
  sun.shadow.bias = -0.00035;
  scene.add(sun);
  scene.add(sun.target);
  sun.target.position.set(0, 0.2, 0.1);

  const fill = new THREE.DirectionalLight(0xd7ecff, 0.28);
  fill.position.set(-3.2, 2.4, -1.6);
  scene.add(fill);

  const drama = new THREE.SpotLight(0x9ad8ff, 0, 9, 0.5, 0.45, 1.1);
  drama.position.set(0.1, 2.6, 1.35);
  drama.target.position.set(0, 0.45, 1.05);
  scene.add(drama);
  scene.add(drama.target);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(9, 48),
    new THREE.MeshStandardMaterial({ color: 0xc5ddd3, roughness: 1 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.58;
  floor.receiveShadow = true;
  scene.add(floor);

  buildTable(scene);

  const camPos = OVERVIEW_POS.clone();
  const camTarget = OVERVIEW_TARGET.clone();
  let anim = null;
  let shake = 0;
  let dramaAmt = 0;
  let dramaGoal = 0;

  camera.position.copy(camPos);
  camera.lookAt(camTarget);

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', resize);
  resize();

  function moveTo(pos, target, duration = 0.7) {
    anim = {
      fromP: camPos.clone(),
      fromT: camTarget.clone(),
      toP: pos.clone(),
      toT: target.clone(),
      t: 0,
      duration,
    };
  }

  function snap(pos, target) {
    camPos.copy(pos);
    camTarget.copy(target);
    anim = null;
    camera.position.copy(camPos);
    camera.lookAt(camTarget);
  }

  function update(dt) {
    if (anim) {
      anim.t += dt;
      const u = Math.min(1, anim.t / anim.duration);
      const s = u * u * (3 - 2 * u);
      camPos.lerpVectors(anim.fromP, anim.toP, s);
      camTarget.lerpVectors(anim.fromT, anim.toT, s);
      if (u >= 1) anim = null;
    }

    shake = Math.max(0, shake - dt * 1.7);
    camera.position.copy(camPos);
    if (shake > 0) {
      camera.position.x += (Math.random() - 0.5) * shake * 0.16;
      camera.position.y += (Math.random() - 0.5) * shake * 0.1;
      camera.position.z += (Math.random() - 0.5) * shake * 0.16;
    }
    camera.lookAt(camTarget);

    dramaAmt += (dramaGoal - dramaAmt) * Math.min(1, dt * 2.4);
    hemi.intensity = 0.78 - dramaAmt * 0.5;
    sun.intensity = 1.3 - dramaAmt * 0.75;
    fill.intensity = 0.28 - dramaAmt * 0.2;
    drama.intensity = dramaAmt * 7;
    background.setHex(0xd7eee6).lerp(new THREE.Color(0x17242c), dramaAmt * 0.88);
    scene.fog.color.copy(background);
  }

  return {
    renderer,
    scene,
    camera,
    overviewPos: OVERVIEW_POS,
    overviewTarget: OVERVIEW_TARGET,
    moveTo,
    snap,
    isMoving: () => anim !== null,
    addShake(amount) { shake = Math.min(1.5, shake + amount); },
    setDrama(on) { dramaGoal = on ? 1 : 0; },
    update,
  };
}

function buildTable(scene) {
  const mint = new THREE.MeshStandardMaterial({ color: 0x9ed8c8, roughness: 0.52 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.68 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xfbf6ec, roughness: 0.45 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0xe6d8c2, roughness: 0.58 });

  const top = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 3.4), mint);
  top.position.y = 0;
  top.receiveShadow = true;
  top.castShadow = true;
  scene.add(top);

  const lip = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.028, 3.46), trim);
  lip.position.y = 0.062;
  lip.receiveShadow = true;
  scene.add(lip);

  const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.32, 3.18), cream);
  skirt.position.y = -0.2;
  skirt.castShadow = true;
  skirt.receiveShadow = true;
  scene.add(skirt);

  const legGeo = new THREE.CylinderGeometry(0.055, 0.07, 0.46, 8);
  for (const [x, z] of [[-0.72, -1.38], [0.72, -1.38], [-0.72, 1.38], [0.72, 1.38]]) {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(x, -0.5, z);
    leg.castShadow = true;
    scene.add(leg);
  }

  const metal = new THREE.MeshStandardMaterial({ color: 0xd5dee6, metalness: 0.78, roughness: 0.24 });
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 0.7), metal);
  tray.position.set(1.18, 0.09, -0.2);
  tray.castShadow = true;
  tray.receiveShadow = true;
  scene.add(tray);

  const trayWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.74), metal);
  trayWall.position.set(1.18, 0.11, -0.2);
  scene.add(trayWall);
}
