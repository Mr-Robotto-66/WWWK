import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;

  const scene = new THREE.Scene();
  const baseBg = new THREE.Color(0xc5dfd4);
  const dramaBg = new THREE.Color(0x132029);
  const background = baseBg.clone();
  scene.background = background;
  scene.fog = new THREE.Fog(0xc5dfd4, 10, 22);

  // Studio / clinical environment map for realistic stainless steel & glass reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.36;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(38, 1, 0.02, 40);

  const hemi = new THREE.HemisphereLight(0xfff8ef, 0x81af9e, 0.56);
  scene.add(hemi);

  // Overhead surgical lamp acts as the real key light
  const lampLight = new THREE.DirectionalLight(0xfff3df, 1.32);
  lampLight.position.set(2.15, 4.9, 1.25);
  lampLight.castShadow = true;
  lampLight.shadow.mapSize.set(2048, 2048);
  lampLight.shadow.camera.near = 0.4;
  lampLight.shadow.camera.far = 16;
  lampLight.shadow.camera.left = -3.0;
  lampLight.shadow.camera.right = 3.0;
  lampLight.shadow.camera.top = 3.0;
  lampLight.shadow.camera.bottom = -3.0;
  lampLight.shadow.bias = -0.00035;
  lampLight.shadow.normalBias = 0.006;
  scene.add(lampLight);
  scene.add(lampLight.target);
  lampLight.target.position.set(0, 0.15, 0.1);

  const fill = new THREE.DirectionalLight(0xd2ecff, 0.35);
  fill.position.set(-3.2, 2.5, -1.4);
  scene.add(fill);

  const rimBack = new THREE.DirectionalLight(0xffeedd, 0.48);
  rimBack.position.set(-1.5, 1.65, -3.2);
  scene.add(rimBack);

  const drama = new THREE.SpotLight(0x9ad8ff, 0, 9, 0.5, 0.48, 1.1);
  drama.position.set(0.1, 2.6, 1.35);
  drama.target.position.set(0, 0.45, 1.05);
  scene.add(drama);
  scene.add(drama.target);

  // Build the real operating room
  buildRoom(scene);
  buildTable(scene);
  buildSurgicalLamp(scene);
  buildIVStand(scene);
  const monitor = buildHeartMonitor(scene);

  // Post-processing with subtle selective bloom
  let composer = null;
  let bloomPass = null;
  try {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.16,
      0.38,
      1.15
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  } catch {
    composer = null;
  }

  const overviewPos = new THREE.Vector3();
  const overviewTarget = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();
  let overview = true;
  let anim = null;
  let shake = 0;
  let fovKick = 0;
  let dramaAmt = 0;
  let dramaGoal = 0;
  let monitorStress = 0;

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();

    // Straighten the bed in portrait and fit the tray beside Kieran. Only
    // the overview moves; operating cameras keep their exact tool framing.
    const narrow = 1 - THREE.MathUtils.smoothstep(camera.aspect, 0.78, 1.42);
    const distance = Math.max(4.3, 3.52 / Math.max(0.1, camera.aspect));
    overviewTarget.set(0.1 * narrow, 0.18, -0.145 - 0.33 * narrow);
    overviewPos.set(-0.04, 0.96, -0.34).setLength(distance).add(overviewTarget);
    overviewPos.lerp(new THREE.Vector3(-0.85, 3.75, -1.86), 1 - narrow);
    if (overview && !anim) snap(overviewPos, overviewTarget);

    renderer.setSize(w, h);
    if (composer) composer.setSize(w, h);
    if (bloomPass) bloomPass.resolution.set(w, h);
  }
  window.addEventListener('resize', resize);
  resize();

  function moveTo(pos, target, duration = 0.7) {
    overview = pos === overviewPos && target === overviewTarget;
    anim = {
      fromP: camPos.clone(),
      fromT: camTarget.clone(),
      fromQ: camera.quaternion.clone(),
      toQ: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, target, camera.up)),
      toP: overview ? overviewPos : pos.clone(),
      toT: overview ? overviewTarget : target.clone(),
      t: 0,
      duration,
    };
  }

  function snap(pos, target) {
    overview = pos === overviewPos && target === overviewTarget;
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
      // Passing directly over the bed makes lookAt flip 180° in one frame.
      camera.quaternion.slerpQuaternions(anim.fromQ, anim.toQ, s);
      const distance = THREE.MathUtils.lerp(anim.fromP.distanceTo(anim.fromT), anim.toP.distanceTo(anim.toT), s);
      camPos.set(0, 0, distance).applyQuaternion(camera.quaternion).add(camTarget);
      if (u >= 1) anim = null;
    }

    shake = Math.max(0, shake - dt * 1.9);
    fovKick = Math.max(0, fovKick - dt * 11);
    const targetFov = 38 + fovKick;
    if (Math.abs(camera.fov - targetFov) > 0.01) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }
    camera.position.copy(camPos);
    if (shake > 0) {
      camera.position.x += (Math.random() - 0.5) * shake * 0.16;
      camera.position.y += (Math.random() - 0.5) * shake * 0.1;
      camera.position.z += (Math.random() - 0.5) * shake * 0.16;
    }
    if (!anim) camera.lookAt(camTarget);

    dramaAmt += (dramaGoal - dramaAmt) * Math.min(1, dt * 2.4);
    hemi.intensity = 0.56 - dramaAmt * 0.42;
    lampLight.intensity = 1.32 - dramaAmt * 0.86;
    fill.intensity = 0.35 - dramaAmt * 0.25;
    rimBack.intensity = 0.48 - dramaAmt * 0.23;
    drama.intensity = dramaAmt * 7.2;
    background.copy(baseBg).lerp(dramaBg, dramaAmt * 0.9);
    scene.fog.color.copy(background);

    monitor.update(dt, monitorStress);
  }

  function render() {
    if (composer) composer.render();
    else renderer.render(scene, camera);
  }

  return {
    renderer,
    scene,
    camera,
    overviewPos,
    overviewTarget,
    pullBack(duration = 0.65) { moveTo(overviewPos, overviewTarget, duration); },
    moveTo,
    snap,
    isMoving: () => anim !== null,
    addShake(amount) { shake = Math.min(1.5, shake + amount); },
    punchFov(amount) { fovKick = Math.min(5, fovKick + amount); },
    setDrama(on) { dramaGoal = on ? 1 : 0; },
    setStress(s) { monitorStress = Math.max(0, Math.min(1, s)); },
    update,
    render,
  };
}

function makeTileTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const step = 128;
  for (let y = 0; y < 4; y += 1) {
    for (let x = 0; x < 4; x += 1) {
      const alt = (x + y) % 2 === 0;
      ctx.fillStyle = alt ? '#d6ebe2' : '#c6dfd5';
      ctx.fillRect(x * step, y * step, step, step);
      // Subtle tile grain
      ctx.fillStyle = alt ? 'rgba(255,255,255,0.08)' : 'rgba(20,50,42,0.03)';
      ctx.fillRect(x * step + 4, y * step + 4, step - 8, step - 8);
    }
  }
  ctx.strokeStyle = '#a7c6ba';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(512, i * step);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.anisotropy = 4;
  return tex;
}

function makeContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 16, 128, 128, 124);
  g.addColorStop(0, 'rgba(18, 36, 30, 0.36)');
  g.addColorStop(0.55, 'rgba(18, 36, 30, 0.16)');
  g.addColorStop(1, 'rgba(18, 36, 30, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

function makePlaqueTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fbf6eb';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#7c2f3b';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 488, 232);
  ctx.fillStyle = '#1f7a62';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FIELD HOSPITAL · TABLE 3', 256, 66);
  ctx.fillStyle = '#5c1f2b';
  ctx.font = '900 44px sans-serif';
  ctx.fillText('PATIENT: KIERAN', 256, 134);
  ctx.fillStyle = '#6d5c50';
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('Do not touch the metal rims.', 256, 186);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRoom(scene) {
  const floorTex = makeTileTexture();
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.58, metalness: 0.04 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.68;
  floor.receiveShadow = true;
  scene.add(floor);

  // Back operating-room wall + mint wainscot + dado rail
  const upperWallMat = new THREE.MeshStandardMaterial({ color: 0xebe6d9, roughness: 0.88 });
  const lowerWallMat = new THREE.MeshStandardMaterial({ color: 0xa7cfc0, roughness: 0.65 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xf7f1e4, roughness: 0.5 });

  const backUpper = new THREE.Mesh(new THREE.BoxGeometry(14, 3.8, 0.16), upperWallMat);
  backUpper.position.set(0, 2.3, -3.15);
  backUpper.receiveShadow = true;
  scene.add(backUpper);

  const backLower = new THREE.Mesh(new THREE.BoxGeometry(14, 1.35, 0.18), lowerWallMat);
  backLower.position.set(0, -0.02, -3.13);
  backLower.receiveShadow = true;
  scene.add(backLower);

  const dadoRail = new THREE.Mesh(new THREE.BoxGeometry(14, 0.07, 0.22), railMat);
  dadoRail.position.set(0, 0.66, -3.1);
  scene.add(dadoRail);

  // Side left wall to frame the room nicely
  const sideUpper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.8, 12), upperWallMat);
  sideUpper.position.set(-3.35, 2.3, 0.5);
  sideUpper.receiveShadow = true;
  scene.add(sideUpper);

  const sideLower = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.35, 12), lowerWallMat);
  sideLower.position.set(-3.33, -0.02, 0.5);
  sideLower.receiveShadow = true;
  scene.add(sideLower);

  // Framed wall sign
  const plaqueFrame = new THREE.Mesh(
    new RoundedBoxGeometry(1.42, 0.76, 0.05, 3, 0.015),
    new THREE.MeshStandardMaterial({ color: 0x5c1f2b, roughness: 0.5 })
  );
  plaqueFrame.position.set(-0.1, 1.48, -3.05);
  scene.add(plaqueFrame);

  const plaqueFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.32, 0.66),
    new THREE.MeshStandardMaterial({ map: makePlaqueTexture(), roughness: 0.6 })
  );
  plaqueFace.position.set(-0.1, 1.48, -3.02);
  scene.add(plaqueFace);

  // Soft floor contact shadows under table, tray, IV stand, and monitor
  const shadowTex = makeContactShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
  });
  const tableShadow = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 4.3), shadowMat);
  tableShadow.rotation.x = -Math.PI / 2;
  tableShadow.position.set(0, -0.675, 0);
  scene.add(tableShadow);

  const standShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), shadowMat);
  standShadow.rotation.x = -Math.PI / 2;
  standShadow.position.set(-1.55, -0.675, -0.85);
  scene.add(standShadow);

  const monShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), shadowMat);
  monShadow.rotation.x = -Math.PI / 2;
  monShadow.position.set(-1.62, -0.675, 0.92);
  scene.add(monShadow);
}

function buildTable(scene) {
  const padMat = new THREE.MeshStandardMaterial({ color: 0x7bc2ae, roughness: 0.58, metalness: 0.04 });
  const sheetMat = new THREE.MeshStandardMaterial({ color: 0xf2e9d7, roughness: 0.92 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xd8e0e8, metalness: 0.88, roughness: 0.22 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x56636e, metalness: 0.7, roughness: 0.35 });

  // Cushioned mint surgical mattress
  const pad = new THREE.Mesh(new RoundedBoxGeometry(1.9, 0.14, 3.4, 4, 0.045), padMat);
  pad.position.y = 0.0;
  pad.receiveShadow = true;
  pad.castShadow = true;
  scene.add(pad);

  // Crisp stitched hospital paper/linen sheet draped across the top
  const sheet = new THREE.Mesh(new RoundedBoxGeometry(1.82, 0.025, 3.28, 3, 0.01), sheetMat);
  sheet.position.y = 0.068;
  sheet.receiveShadow = true;
  scene.add(sheet);

  const seam = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(
      [[-0.85, -1.58], [0.85, -1.58], [0.85, 1.58], [-0.85, 1.58], [-0.85, -1.58]]
        .map(([x, z]) => new THREE.Vector3(x, 0.081, z))
    ),
    new THREE.LineDashedMaterial({ color: 0x9a5661, dashSize: 0.024, gapSize: 0.015 })
  );
  seam.computeLineDistances();
  scene.add(seam);

  // Stainless steel side rails along both edges of the bed
  const railGeo = new THREE.CylinderGeometry(0.016, 0.016, 3.1, 10);
  railGeo.rotateX(Math.PI / 2);
  for (const sx of [-1.0, 1.0]) {
    const rail = new THREE.Mesh(railGeo, steelMat);
    rail.position.set(sx, 0.02, 0);
    rail.castShadow = true;
    scene.add(rail);
    for (const sz of [-1.15, 0, 1.15]) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.03), steelMat);
      bracket.position.set(sx * 0.96, 0.02, sz);
      scene.add(bracket);
    }
  }

  // Table chassis apron
  const skirt = new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.24, 3.12, 3, 0.03), new THREE.MeshStandardMaterial({ color: 0xe9dfd0, roughness: 0.62 }));
  skirt.position.y = -0.17;
  skirt.castShadow = true;
  skirt.receiveShadow = true;
  scene.add(skirt);

  // Stainless steel legs with caster wheels
  const legGeo = new THREE.CylinderGeometry(0.048, 0.055, 0.44, 12);
  const wheelGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.032, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const [x, z] of [[-0.7, -1.32], [0.7, -1.32], [-0.7, 1.32], [0.7, 1.32]]) {
    const leg = new THREE.Mesh(legGeo, steelMat);
    leg.position.set(x, -0.44, z);
    leg.castShadow = true;
    scene.add(leg);
    const wheel = new THREE.Mesh(wheelGeo, darkMetal);
    wheel.position.set(x, -0.635, z);
    scene.add(wheel);
  }

  // Properly modelled recessed stainless steel instrument tray on a Mayo stand arm
  const trayGroup = new THREE.Group();
  trayGroup.name = 'instrument-tray';
  trayGroup.position.set(1.18, 0.1, -0.2);
  scene.add(trayGroup);

  // Matching grid spacing lets the folded gauze follow the bent metal.
  const trayFloor = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.024, 0.74, 50, 1, 74), steelMat);
  trayFloor.receiveShadow = true;
  trayFloor.castShadow = true;
  trayGroup.add(trayFloor);

  // Raised beveled lip walls around the tray
  const lipH = 0.036;
  const lipThick = 0.022;
  const lipL = new THREE.Mesh(new RoundedBoxGeometry(lipThick, lipH, 0.76, 2, 0.006), steelMat);
  lipL.position.set(-0.245, 0.015, 0);
  const lipR = lipL.clone();
  lipR.position.x = 0.245;
  const lipF = new THREE.Mesh(new RoundedBoxGeometry(0.51, lipH, lipThick, 2, 0.006), steelMat);
  lipF.position.set(0, 0.015, 0.365);
  const lipB = lipF.clone();
  lipB.position.z = -0.365;
  trayGroup.add(lipL, lipR, lipF, lipB);

  // Folded surgical gauze cloth inside the tray
  const gauze = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.008, 0.64, 42, 1, 64),
    new THREE.MeshStandardMaterial({ color: 0xe6f3ee, roughness: 0.9, vertexColors: true })
  );
  gauze.position.y = 0.016;
  gauze.receiveShadow = true;
  trayGroup.add(gauze);

  const shade = new THREE.BufferAttribute(new Float32Array(gauze.geometry.attributes.position.count * 3).fill(1), 3);
  gauze.geometry.setAttribute('color', shade);
  const layers = [trayFloor, gauze].map(({ geometry }) => ({
    geometry,
    rest: geometry.attributes.position.clone(),
  }));
  trayGroup.userData.setDent = ([x, z], depth) => {
    for (const { geometry, rest } of layers) {
      const { position, color } = geometry.attributes;
      for (let i = 0; i < rest.count; i += 1) {
        const r = Math.hypot((rest.getX(i) - x) / 0.085, (rest.getZ(i) - z) / 0.07);
        if (r > 1) continue;
        const bowl = 1 - THREE.MathUtils.smoothstep(r, 0.48, 0.84);
        const lip = Math.max(0, 1 - Math.abs(r - 0.84) / 0.16);
        position.setY(i, rest.getY(i) + depth * (0.28 * lip - bowl));
        if (color) {
          const light = depth ? 1 - 0.45 * bowl : 1;
          color.setXYZ(i, light, light, light);
        }
      }
      position.needsUpdate = true;
      if (color) color.needsUpdate = true;
      geometry.computeVertexNormals();
    }
  };

  // Mayo stand support pole under the tray
  const mayoPole = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.76, 12), steelMat);
  mayoPole.position.set(1.18, -0.29, -0.2);
  mayoPole.castShadow = true;
  scene.add(mayoPole);
  const mayoBase = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.03, 0.42, 2, 0.01), darkMetal);
  mayoBase.position.set(1.18, -0.66, -0.2);
  scene.add(mayoBase);
}

function buildSurgicalLamp(scene) {
  const lamp = new THREE.Group();
  lamp.position.set(1.55, 2.75, -1.3);
  lamp.rotation.set(0.28, -0.15, -0.18);
  scene.add(lamp);

  const housingMat = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.35, metalness: 0.15 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xd6dfe8, metalness: 0.9, roughness: 0.18 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff3d4,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  // Ceiling boom arm
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 1.3, 12), steelMat);
  arm.position.set(0, 0.68, 0);
  lamp.add(arm);

  // Sleek domed surgical head
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 0.14, 24), housingMat);
  lamp.add(dome);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.022, 10, 28), steelMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -0.065;
  lamp.add(rim);

  // Center sterile grab handle + ring of warm surgical lenses
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.16, 10), new THREE.MeshStandardMaterial({ color: 0x1f7a62, roughness: 0.45 }));
  handle.position.y = -0.14;
  lamp.add(handle);

  const lensGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.02, 14);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const lens = new THREE.Mesh(lensGeo, bulbMat);
    lens.position.set(Math.cos(a) * 0.22, -0.065, Math.sin(a) * 0.22);
    lamp.add(lens);
  }
}

function buildIVStand(scene) {
  const stand = new THREE.Group();
  stand.position.set(-1.55, -0.68, -0.85);
  scene.add(stand);

  const steel = new THREE.MeshStandardMaterial({ color: 0xd9e1e8, metalness: 0.9, roughness: 0.18 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x3b444c, roughness: 0.5 });

  // 5-spoke rolling base
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.07, 12), dark);
  hub.position.y = 0.05;
  stand.add(hub);
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.024, 0.03), steel);
    spoke.position.set(Math.cos(a) * 0.14, 0.045, Math.sin(a) * 0.14);
    spoke.rotation.y = -a;
    stand.add(spoke);
  }

  // Tall chrome pole
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 2.25, 10), steel);
  pole.position.y = 1.16;
  pole.castShadow = true;
  stand.add(pole);

  // Curved top hook bar
  const cross = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.018, 0.018), steel);
  cross.position.y = 2.26;
  stand.add(cross);

  // Translucent saline IV bag
  const bagMat = new THREE.MeshPhysicalMaterial({
    color: 0xdff6ff,
    roughness: 0.18,
    transmission: 0.55,
    transparent: true,
    opacity: 0.85,
  });
  const bag = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.26, 0.065, 3, 0.02), bagMat);
  bag.position.set(0.13, 2.06, 0);
  bag.castShadow = true;
  stand.add(bag);

  // Fluid inside bag
  const fluid = new THREE.Mesh(
    new RoundedBoxGeometry(0.135, 0.16, 0.048, 2, 0.015),
    new THREE.MeshStandardMaterial({ color: 0x8fdcff, transparent: true, opacity: 0.65, roughness: 0.2 })
  );
  fluid.position.set(0.13, 2.02, 0);
  stand.add(fluid);

  // Label stripe on IV bag
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.11, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xfbf6eb, roughness: 0.7 })
  );
  label.position.set(0.13, 2.09, 0.034);
  stand.add(label);

  // Hanging drip chamber + coiled IV line
  const drip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.08, 8), bagMat);
  drip.position.set(0.13, 1.88, 0);
  stand.add(drip);

  const tubeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.13, 1.84, 0),
    new THREE.Vector3(0.22, 1.35, 0.14),
    new THREE.Vector3(0.45, 0.96, 0.45),
    new THREE.Vector3(0.85, 0.88, 0.68),
  ]);
  const tube = new THREE.Mesh(
    new THREE.TubeGeometry(tubeCurve, 20, 0.008, 6, false),
    new THREE.MeshStandardMaterial({ color: 0xd4eef5, transparent: true, opacity: 0.72, roughness: 0.3 })
  );
  stand.add(tube);
}

function buildHeartMonitor(scene) {
  const cart = new THREE.Group();
  cart.position.set(-1.6, -0.68, 0.92);
  cart.rotation.y = 0.65;
  scene.add(cart);

  const cream = new THREE.MeshStandardMaterial({ color: 0xeee5d5, roughness: 0.55 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xd5dee6, metalness: 0.85, roughness: 0.25 });
  const bezelMat = new THREE.MeshStandardMaterial({ color: 0x2e3740, roughness: 0.45, metalness: 0.25 });

  // Rolling cart body
  const base = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.05, 0.46, 2, 0.015), steel);
  base.position.y = 0.06;
  cart.add(base);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, 0.95, 12), steel);
  post.position.y = 0.54;
  post.castShadow = true;
  cart.add(post);
  const shelf = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.04, 0.42, 3, 0.012), cream);
  shelf.position.y = 1.02;
  shelf.castShadow = true;
  shelf.receiveShadow = true;
  cart.add(shelf);

  // Monitor housing angled slightly upward toward camera
  const unit = new THREE.Group();
  unit.position.set(0, 1.24, 0);
  unit.rotation.x = -0.35;
  cart.add(unit);

  const shell = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.38, 0.24, 3, 0.03), cream);
  shell.castShadow = true;
  unit.add(shell);

  const bezel = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.31, 0.03, 2, 0.012), bezelMat);
  bezel.position.set(0, 0.01, 0.115);
  unit.add(bezel);

  // Live scrolling ECG canvas
  const ecgCanvas = document.createElement('canvas');
  ecgCanvas.width = 256;
  ecgCanvas.height = 160;
  const ctx = ecgCanvas.getContext('2d');
  const screenTex = new THREE.CanvasTexture(ecgCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;

  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissive: 0xffffff,
    emissiveMap: screenTex,
    emissiveIntensity: 0.95,
    roughness: 0.18,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.25), screenMat);
  screen.position.set(0, 0.01, 0.132);
  unit.add(screen);

  // Status LEDs
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0x4cff9f,
    emissive: 0x30ff88,
    emissiveIntensity: 1.4,
  });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), ledMat);
  led.position.set(0.19, -0.155, 0.125);
  unit.add(led);

  let phase = 0;
  let drawAccum = 0;

  function ecgSample(t) {
    const p = ((t % 1) + 1) % 1;
    if (p > 0.14 && p < 0.22) return Math.sin(((p - 0.14) / 0.08) * Math.PI) * 0.16;
    if (p >= 0.28 && p < 0.31) return -0.18;
    if (p >= 0.31 && p < 0.35) return 0.95;
    if (p >= 0.35 && p < 0.39) return -0.35;
    if (p >= 0.46 && p < 0.62) return Math.sin(((p - 0.46) / 0.16) * Math.PI) * 0.28;
    return 0;
  }

  function redraw(stress) {
    const bpm = Math.round(64 + stress * 82);
    const traceColor = stress > 0.72 ? '#ff4a4a' : (stress > 0.42 ? '#ffd24c' : '#4effa1');
    ctx.fillStyle = '#091a16';
    ctx.fillRect(0, 0, 256, 160);

    // Subtle clinical grid
    ctx.strokeStyle = 'rgba(78, 255, 161, 0.11)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 256; x += 24) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 160); ctx.stroke();
    }
    for (let y = 0; y < 160; y += 24) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
    }

    // BPM header
    ctx.fillStyle = traceColor;
    ctx.font = 'bold 22px monospace';
    ctx.fillText(`HR ${bpm}`, 12, 28);
    ctx.fillStyle = 'rgba(200, 255, 230, 0.65)';
    ctx.font = '14px monospace';
    ctx.fillText('SpO2 98%', 165, 26);

    // Waveform
    ctx.strokeStyle = traceColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x < 256; x += 3) {
      const u = phase + (x / 256) * 2.1;
      const v = ecgSample(u);
      const y = 104 - v * 52;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    screenTex.needsUpdate = true;
    ledMat.color.set(traceColor);
    ledMat.emissive.set(traceColor);
  }

  redraw(0);

  return {
    update(dt, stress) {
      const speed = 0.85 + stress * 1.15;
      phase += dt * speed;
      drawAccum += dt;
      if (drawAccum >= 0.05) {
        drawAccum = 0;
        redraw(stress);
      }
    },
  };
}
