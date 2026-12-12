import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const SKIN = 0xdba67e;
const SKIN_SHADE = 0xc99068;
const HAIR = 0x452f23;
const BEARD = 0x6f362c;
const HOODIE = 0x9a4d5c;
const HOODIE_DARK = 0x7a3a48;
const HOODIE_CUFF = 0x682e3b;
const COLLAR = 0x241c22;
const PANTS = 0x2b313a;
const SHOE = 0x1e2024;
const SOLE = 0xf4f0e6;
const WHITE = 0xf5f7fb;
const METAL = 0xd8dfe8;

function makeFabricTexture(baseHex, grainAlpha = 0.08) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const v = ((x * 7 + y * 13) % 11) / 11;
      ctx.fillStyle = v > 0.5
        ? `rgba(255,255,255,${(grainAlpha * v).toFixed(3)})`
        : `rgba(18,12,16,${(grainAlpha * (1 - v)).toFixed(3)})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

export function createKieran() {
  const group = new THREE.Group();
  group.name = 'kieran';
  group.position.y = 0.3;

  const hoodieTex = makeFabricTexture('#9a4d5c', 0.08);
  const pantsTex = makeFabricTexture('#2b313a', 0.06);

  const skin = new THREE.MeshPhysicalMaterial({
    color: SKIN,
    roughness: 0.56,
    metalness: 0.01,
    sheen: 0.25,
    sheenColor: new THREE.Color(0xffc9ae),
    sheenRoughness: 0.75,
  });
  const skinShade = standard(SKIN_SHADE, 0.62);
  const hairMat = standard(HAIR, 0.88);
  const beardMat = standard(BEARD, 0.92);
  const hoodie = new THREE.MeshPhysicalMaterial({
    map: hoodieTex,
    roughness: 0.84,
    metalness: 0.0,
    sheen: 0.18,
    sheenColor: new THREE.Color(0x8a3a4a),
    sheenRoughness: 0.85,
  });
  const hoodieDark = standard(HOODIE_DARK, 0.8);
  const cuffMat = standard(HOODIE_CUFF, 0.85);
  const collarMat = standard(COLLAR, 0.72);
  const pants = new THREE.MeshStandardMaterial({ map: pantsTex, roughness: 0.82, metalness: 0.02 });
  const shoeMat = standard(SHOE, 0.48);
  const soleMat = standard(SOLE, 0.55);
  const white = standard(WHITE, 0.38);
  const metal = new THREE.MeshStandardMaterial({ color: METAL, metalness: 0.94, roughness: 0.16 });
  const noseMat = new THREE.MeshStandardMaterial({
    color: 0xff3b4d,
    emissive: 0xff1e30,
    emissiveIntensity: 0.48,
    roughness: 0.24,
    metalness: 0.08,
  });

  // Rounded plush hoodie torso
  const torso = roundedBox(0.82, 0.38, 0.8, 0.085, hoodie, 0, -0.02, 0.28);
  group.add(torso);

  // Ribbed hoodie waist hem
  const hem = roundedBox(0.8, 0.36, 0.08, 0.03, cuffMat, 0, -0.02, -0.09);
  group.add(hem);

  // Kangaroo front pocket seam on lower hoodie (offset slightly left so Stomach cavity stays clean)
  const pocket = roundedBox(0.32, 0.04, 0.19, 0.015, hoodieDark, -0.17, 0.155, 0.05);
  group.add(pocket);

  // Rounded hips / trousers waist
  const hip = roundedBox(0.72, 0.32, 0.46, 0.075, pants, 0, -0.05, -0.28);
  group.add(hip);

  // Sleeves, ribbed cuffs, shoulders, and real hands (palm + fingers + thumb)
  addLimb(group, hoodie, 0.105, 0.44, 0.52, 0, 0.24);
  addLimb(group, hoodie, 0.105, 0.44, -0.52, 0, 0.24);
  const cuffGeo = new THREE.CylinderGeometry(0.088, 0.094, 0.07, 14);
  cuffGeo.rotateX(Math.PI / 2);
  for (const sx of [-0.52, 0.52]) {
    const cuff = new THREE.Mesh(cuffGeo, cuffMat);
    cuff.position.set(sx, -0.01, 0.0);
    cuff.castShadow = true;
    group.add(cuff);
  }
  addHand(group, skin, 0.52, -0.02, -0.08, 1);
  addHand(group, skin, -0.52, -0.02, -0.08, -1);

  group.add(sphereMesh(new THREE.SphereGeometry(0.135, 14, 12), hoodieDark, 0.4, 0.05, 0.57));
  group.add(sphereMesh(new THREE.SphereGeometry(0.135, 14, 12), hoodieDark, -0.4, 0.05, 0.57));

  // Legs & knees
  addLimb(group, pants, 0.122, 0.4, 0.16, -0.08, -0.62);
  addLimb(group, pants, 0.122, 0.4, -0.16, -0.08, -0.62);
  group.add(sphereMesh(new THREE.SphereGeometry(0.122, 14, 12), pants, 0.16, -0.02, -0.82));
  group.add(sphereMesh(new THREE.SphereGeometry(0.122, 14, 12), pants, -0.16, -0.02, -0.82));
  addLimb(group, pants, 0.104, 0.32, 0.16, -0.1, -1.05);
  addLimb(group, pants, 0.104, 0.32, -0.16, -0.1, -1.05);

  // Rounded sneakers with rubber toe caps, soles, and laces
  addShoe(group, shoeMat, soleMat, white, 0.16);
  addShoe(group, shoeMat, soleMat, white, -0.16);

  // Neck, collar & fuller draped hood
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.16, 14), skinShade);
  neck.rotation.x = Math.PI / 2;
  neck.position.set(0, 0.04, 0.72);
  group.add(neck);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.024, 10, 20), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.095, 0.68);
  collar.castShadow = true;
  group.add(collar);

  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), hoodieDark);
  hood.scale.set(1.22, 0.78, 0.84);
  hood.position.set(0, -0.02, 0.79);
  hood.castShadow = true;
  group.add(hood);

  // Drawstrings & metallic aglets
  const stringGeo = new THREE.CylinderGeometry(0.0075, 0.0075, 0.21, 8);
  const stringMat = standard(0xf2dce0, 0.65);
  const stringL = new THREE.Mesh(stringGeo, stringMat);
  stringL.position.set(-0.052, 0.205, 0.51);
  stringL.rotation.x = 0.42;
  group.add(stringL);
  const stringR = stringL.clone();
  stringR.position.x = 0.052;
  group.add(stringR);
  const agletGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 0.026, 8);
  const agL = new THREE.Mesh(agletGeo, metal);
  agL.position.set(-0.052, 0.13, 0.43);
  agL.rotation.x = 0.42;
  group.add(agL);
  const agR = agL.clone();
  agR.position.x = 0.052;
  group.add(agR);

  addLogo(group, white);

  // Soft plush hospital pillow under head
  const pillow = roundedBox(0.62, 0.11, 0.46, 0.045, standard(0xf9f4ea, 0.85), 0, -0.16, 1.02);
  group.add(pillow);

  const head = new THREE.Group();
  head.position.set(0, 0.08, 1.02);
  group.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.25, 28, 20), skin);
  skull.castShadow = true;
  skull.receiveShadow = true;
  head.add(skull);

  // Soft warm cheeks
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xe69884, roughness: 0.72, transparent: true, opacity: 0.45 });
  const cheekGeo = new THREE.SphereGeometry(0.048, 12, 8);
  const cheekL = new THREE.Mesh(cheekGeo, cheekMat);
  cheekL.position.copy(onSkull(0.115, -0.035, -0.01));
  cheekL.scale.set(1.0, 0.45, 0.85);
  const cheekR = cheekL.clone();
  cheekR.position.copy(onSkull(-0.115, -0.035, -0.01));
  head.add(cheekL, cheekR);

  addBuzz(head, hairMat);
  addBeard(head, beardMat);

  // Ears with subtle inner depression
  const earGeo = new THREE.SphereGeometry(0.056, 12, 10);
  const earInnerGeo = new THREE.SphereGeometry(0.03, 10, 8);
  for (const sx of [-1, 1]) {
    const ear = sphereMesh(earGeo, skin, sx * 0.242, 0.055, 0.0);
    ear.scale.set(0.45, 0.86, 0.72);
    head.add(ear);
    const inner = sphereMesh(earInnerGeo, skinShade, sx * 0.248, 0.06, 0.0);
    inner.scale.set(0.35, 0.68, 0.55);
    head.add(inner);
  }

  const eyeWhiteGeo = new THREE.SphereGeometry(0.042, 16, 12);
  const pupilGeo = new THREE.SphereGeometry(0.02, 12, 8);
  const glintGeo = new THREE.SphereGeometry(0.006, 8, 6);
  const whiteMat = standard(0xf9f7f2, 0.22);
  const pupilMat = standard(0x16100d, 0.18);
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const eyeL = new THREE.Group();
  eyeL.position.copy(onSkull(0.075, 0.02, 0.042));
  eyeL.add(new THREE.Mesh(eyeWhiteGeo, whiteMat));
  const pupilL = new THREE.Mesh(pupilGeo, pupilMat);
  pupilL.position.set(0, 0.028, 0);
  pupilL.userData.base = pupilL.position.clone();
  const glintL = new THREE.Mesh(glintGeo, glintMat);
  glintL.position.set(0.007, 0.015, 0.007);
  pupilL.add(glintL);
  eyeL.add(pupilL);
  head.add(eyeL);

  const eyeR = eyeL.clone();
  eyeR.position.copy(onSkull(-0.075, 0.02, 0.042));
  head.add(eyeR);
  const pupilR = eyeR.children[1];
  pupilR.userData.base = pupilR.position.clone();

  const browGeo = new RoundedBoxGeometry(0.092, 0.018, 0.022, 2, 0.006);
  const browMat = standard(0x3a2820, 0.78);
  const browL = new THREE.Mesh(browGeo, browMat);
  browL.position.copy(onSkull(0.08, 0.09, 0.03));
  browL.rotation.y = -0.3;
  browL.userData.base = browL.position.clone();
  head.add(browL);
  const browR = browL.clone();
  browR.position.copy(onSkull(-0.08, 0.09, 0.03));
  browR.rotation.y = 0.3;
  browR.userData.base = browR.position.clone();
  head.add(browR);

  // Classic glowing Operation red buzzer nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.043, 16, 12), noseMat);
  nose.position.copy(onSkull(0, -0.035, 0.055));
  nose.scale.set(0.84, 1.06, 1.12);
  head.add(nose);
  const noseRing = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.0075, 8, 22), metal);
  noseRing.rotation.x = Math.PI / 2;
  noseRing.position.copy(nose.position);
  head.add(noseRing);

  addGlasses(head, metal, eyeL.position, eyeR.position);

  // Eyelids for blinking
  const lidMat = standard(SKIN, 0.56);
  const lidGeo = new THREE.SphereGeometry(0.044, 12, 8);
  const lidL = new THREE.Mesh(lidGeo, lidMat);
  lidL.scale.set(1.04, 0.01, 1.04);
  lidL.position.set(0, 0.008, 0);
  lidL.visible = false;
  eyeL.add(lidL);
  const lidR = new THREE.Mesh(lidGeo, lidMat);
  lidR.scale.set(1.04, 0.01, 1.04);
  lidR.position.set(0, 0.008, 0);
  lidR.visible = false;
  eyeR.add(lidR);

  // Mouth expressions (neutral, grimace, yelp, relieved)
  const mouthGroup = new THREE.Group();
  mouthGroup.position.copy(onSkull(0, -0.105, 0.04));
  head.add(mouthGroup);

  const mouthDark = standard(0x3a131a, 0.6);
  const toothMat = standard(0xf9f6ef, 0.3);

  const mouthNeutral = new THREE.Mesh(new RoundedBoxGeometry(0.056, 0.01, 0.012, 2, 0.003), mouthDark);
  mouthGroup.add(mouthNeutral);

  const mouthGrimace = new THREE.Group();
  const grimBg = new THREE.Mesh(new RoundedBoxGeometry(0.082, 0.016, 0.022, 2, 0.004), mouthDark);
  const grimTeeth = new THREE.Mesh(new RoundedBoxGeometry(0.072, 0.018, 0.015, 2, 0.003), toothMat);
  grimTeeth.position.y = 0.003;
  mouthGrimace.add(grimBg, grimTeeth);
  mouthGrimace.visible = false;
  mouthGroup.add(mouthGrimace);

  const mouthYelp = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.024, 0.024, 14), mouthDark);
  mouthYelp.scale.set(0.95, 1, 1.25);
  mouthYelp.visible = false;
  mouthGroup.add(mouthYelp);

  const mouthRelieved = new THREE.Group();
  const smileArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.036, 0.007, 8, 16, Math.PI),
    mouthDark
  );
  smileArc.rotation.x = Math.PI / 2;
  smileArc.rotation.z = Math.PI;
  smileArc.position.z = 0.015;
  const smileTeeth = new THREE.Mesh(new RoundedBoxGeometry(0.056, 0.014, 0.014, 2, 0.003), toothMat);
  smileTeeth.position.set(0, 0.003, -0.006);
  mouthRelieved.add(smileArc, smileTeeth);
  mouthRelieved.visible = false;
  mouthGroup.add(mouthRelieved);

  // Sweat droplets on forehead/temples
  const sweatMat = new THREE.MeshStandardMaterial({
    color: 0x9ce3ff,
    emissive: 0x2c88b8,
    emissiveIntensity: 0.25,
    roughness: 0.12,
    metalness: 0.15,
    transparent: true,
    opacity: 0.88,
  });
  const sweatDrops = [];
  const sweatSeeds = [
    { x: 0.14, z: 0.11, phase: 0.0 },
    { x: -0.13, z: 0.12, phase: 0.35 },
    { x: 0.17, z: 0.04, phase: 0.7 },
    { x: -0.16, z: 0.05, phase: 1.1 },
  ];
  for (const seed of sweatSeeds) {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), sweatMat);
    drop.scale.set(0.8, 0.8, 1.35);
    drop.visible = false;
    drop.userData = seed;
    head.add(drop);
    sweatDrops.push(drop);
  }

  let buzz = 0;
  let wince = 0;
  let relief = 0;
  let stress = 0;
  let clock = 0;
  let blinkTimer = 2.6;
  let blinkDur = 0;
  let jolt = 0;
  const localTarget = new THREE.Vector3();

  function update(dt, gazeWorld) {
    clock += dt;
    buzz = Math.max(0, buzz - dt * 1.35);
    jolt = Math.max(0, jolt - dt * 4.2);

    const breatheSpeed = 1.7 + stress * 2.2;
    const breatheAmp = 0.012 + stress * 0.008;
    torso.scale.y = 1 + Math.sin(clock * breatheSpeed) * breatheAmp;

    if (jolt > 0) {
      const hop = Math.sin(jolt * Math.PI) * 0.065;
      const twitch = Math.sin(jolt * 42) * 0.03 * jolt;
      group.position.x = twitch;
      head.rotation.z = twitch * 2.2;
      if (Math.abs(group.rotation.z) < 0.1 || Math.abs(group.rotation.z - Math.PI) < 0.1) {
        group.position.y = 0.3 + hop;
      }
    } else {
      group.position.x = 0;
      head.rotation.z = 0;
    }

    const faceUp = Math.abs(group.rotation.z) < 1.15;
    // Smile first, then glance toward the overview camera with one brow
    // raised. Wait for the flip back so the reaction isn't spent face down.
    if (faceUp) relief = Math.max(0, relief - dt * 0.75);
    const glance = faceUp && !gazeWorld && !buzz
      ? THREE.MathUtils.smoothstep(relief, 0.46, 0.61) *
        (1 - THREE.MathUtils.smoothstep(relief, 0.98, 1.1))
      : 0;
    if (gazeWorld && faceUp) {
      head.updateWorldMatrix(true, false);
      localTarget.copy(gazeWorld);
      head.worldToLocal(localTarget);
      const ox = THREE.MathUtils.clamp(localTarget.x * 0.12, -0.012, 0.012);
      const oz = THREE.MathUtils.clamp(localTarget.z * 0.1, -0.01, 0.01);
      shiftPupil(pupilL, ox, oz);
      shiftPupil(pupilR, ox, oz);
    } else {
      shiftPupil(pupilL, 0.017 * glance, 0.006 * glance);
      shiftPupil(pupilR, 0.017 * glance, 0.006 * glance);
    }

    blinkTimer -= dt;
    if (blinkTimer <= 0 && buzz < 0.1 && !glance) {
      blinkDur = 0.14;
      blinkTimer = 2.6 + Math.random() * 2.8;
    }
    if (blinkDur > 0) {
      blinkDur = Math.max(0, blinkDur - dt);
      const closed = Math.sin((blinkDur / 0.14) * Math.PI);
      lidL.visible = closed > 0.05;
      lidR.visible = closed > 0.05;
      lidL.scale.y = Math.max(0.01, closed * 1.05);
      lidR.scale.y = Math.max(0.01, closed * 1.05);
    } else {
      lidL.visible = false;
      lidR.visible = false;
    }

    const pinch = Math.max(wince, buzz * 0.85);
    browL.rotation.y = -0.22 - pinch * 0.7 + relief * 0.25 - glance * 0.32;
    browR.rotation.y = 0.22 + pinch * 0.7 - relief * 0.25;
    browL.position.z = browL.userData.base.z - pinch * 0.02 + relief * 0.012 + glance * 0.014;
    browR.position.z = browR.userData.base.z - pinch * 0.02 + relief * 0.012 - glance * 0.016;
    browL.position.x = browL.userData.base.x - pinch * 0.012;
    browR.position.x = browR.userData.base.x + pinch * 0.012;

    const showYelp = buzz > 0.18;
    const deadpan = glance > 0.35;
    const showRelieved = !showYelp && !deadpan && relief > 0.08;
    const showGrimace = !showYelp && !showRelieved && !deadpan && (wince > 0.28 || stress > 0.55);
    mouthYelp.visible = showYelp;
    mouthRelieved.visible = showRelieved;
    mouthGrimace.visible = showGrimace;
    mouthNeutral.visible = !showYelp && !showRelieved && !showGrimace;
    if (showYelp) {
      const s = 0.75 + buzz * 0.5;
      mouthYelp.scale.set(0.95 * s, 1, 1.25 * s);
    }

    const sweatCount = stress > 0.2 ? Math.min(sweatDrops.length, Math.ceil((stress - 0.15) * 5)) : 0;
    for (let i = 0; i < sweatDrops.length; i += 1) {
      const drop = sweatDrops[i];
      if (i >= sweatCount || !faceUp) {
        drop.visible = false;
        continue;
      }
      drop.visible = true;
      const rate = 0.45 + stress * 0.9;
      const u = (clock * rate + drop.userData.phase) % 1;
      const sx = drop.userData.x + Math.sign(drop.userData.x) * u * 0.035;
      const sz = drop.userData.z - u * 0.025;
      drop.position.copy(onSkull(sx, sz, 0.014));
      drop.scale.set(0.75 * (1 - u * 0.3), 0.75 * (1 - u * 0.3), 1.3 * (1 - u * 0.2));
    }

    const eyeScale = 1 + buzz * 0.48;
    eyeL.scale.set(eyeScale, eyeScale, eyeScale - glance * 0.24);
    eyeR.scale.copy(eyeL.scale);
    noseMat.emissiveIntensity = 0.45 + buzz * 2.9;
  }

  return {
    group,
    update,
    triggerBuzz() { buzz = 1; jolt = 1; },
    triggerNick() { buzz = Math.max(buzz, 0.45); jolt = Math.max(jolt, 0.45); },
    triggerRelief() { relief = 1.6; },
    setWince(amount) { wince = THREE.MathUtils.clamp(amount, 0, 1); },
    setStress(amount) { stress = THREE.MathUtils.clamp(amount, 0, 1); },
  };
}

function shiftPupil(pupil, ox, oz) {
  const base = pupil.userData.base;
  pupil.position.set(base.x + ox, base.y, base.z + oz);
}

function standard(color, roughness) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
}

function roundedBox(w, h, d, radius, material, x, y, z) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, radius), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function sphereMesh(geo, material, x, y, z) {
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addLimb(group, material, radius, length, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 6, 12), material);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
}

function addHand(group, skinMat, x, y, z, side) {
  const hand = new THREE.Group();
  hand.position.set(x, y, z);
  const palm = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.055, 0.11, 3, 0.022), skinMat);
  palm.castShadow = true;
  hand.add(palm);

  const fingerGeo = new THREE.CapsuleGeometry(0.015, 0.048, 4, 8);
  fingerGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 4; i += 1) {
    const f = new THREE.Mesh(fingerGeo, skinMat);
    f.position.set(-0.036 + i * 0.024, -0.004, -0.068);
    f.castShadow = true;
    hand.add(f);
  }
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.036, 4, 8), skinMat);
  thumb.rotation.set(Math.PI / 2, 0, side * 0.55);
  thumb.position.set(-side * 0.058, 0.0, -0.012);
  thumb.castShadow = true;
  hand.add(thumb);
  group.add(hand);
}

function addShoe(group, shoeMat, soleMat, laceMat, x) {
  const shoe = roundedBox(0.185, 0.105, 0.33, 0.038, shoeMat, x, -0.115, -1.28);
  group.add(shoe);
  const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), soleMat);
  toeCap.scale.set(1.02, 0.58, 0.92);
  toeCap.position.set(x, -0.125, -1.39);
  group.add(toeCap);
  const sole = roundedBox(0.195, 0.038, 0.35, 0.015, soleMat, x, -0.18, -1.28);
  group.add(sole);
  for (let i = 0; i < 3; i += 1) {
    const lace = roundedBox(0.115, 0.012, 0.018, 0.004, laceMat, x, -0.066, -1.16 - i * 0.042);
    lace.rotation.x = 0.2;
    group.add(lace);
  }
}

function onSkull(x, z, lift) {
  const radius = 0.25;
  const y = Math.sqrt(Math.max(0.0004, radius * radius - x * x - z * z));
  return new THREE.Vector3(x, y + lift, z);
}

function addBuzz(head, material) {
  // Fuller layered hair cap & textured tufts sitting cleanly behind the forehead hairline
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.254, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.36),
    material
  );
  cap.rotation.x = 1.32;
  cap.position.set(0, -0.008, 0.012);
  cap.castShadow = true;
  head.add(cap);

  for (let i = 0; i < 18; i += 1) {
    const angle = (i / 18) * Math.PI * 2;
    const x = Math.cos(angle) * 0.125;
    const z = 0.115 + Math.sin(angle) * 0.05;
    if (z < 0.075) continue;
    const nub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.046, 0), material);
    nub.position.copy(onSkull(x, z, 0.01));
    nub.scale.set(1.02, 0.4, 1.02);
    nub.rotation.set(i * 0.5, i * 0.8, 0);
    nub.castShadow = true;
    head.add(nub);
  }
}

function addBeard(head, material) {
  const spots = [
    [0, -0.175, 0.072],
    [0.088, -0.155, 0.066],
    [-0.088, -0.155, 0.066],
    [0.148, -0.105, 0.058],
    [-0.148, -0.105, 0.058],
    [0.172, -0.042, 0.042],
    [-0.172, -0.042, 0.042],
    [0.045, -0.072, 0.032],
    [-0.045, -0.072, 0.032],
  ];
  for (const [x, z, size] of spots) {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(size, 0), material);
    puff.position.copy(onSkull(x, z, 0.014));
    puff.scale.y = 0.68;
    puff.castShadow = true;
    head.add(puff);
  }
}

function addLogo(group, material) {
  const logo = new THREE.Group();
  logo.position.set(0, 0.175, 0.4);
  logo.rotation.y = Math.PI;
  const bar = (w, h, d, x, y, z) => {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.003), material);
    mesh.position.set(x, y, z);
    logo.add(mesh);
    return mesh;
  };
  bar(0.02, 0.012, 0.12, -0.1, 0, 0);
  bar(0.02, 0.012, 0.12, -0.02, 0, 0);
  const diag = bar(0.02, 0.012, 0.13, -0.06, 0, 0);
  diag.rotation.y = 0.62;
  bar(0.02, 0.012, 0.12, 0.03, 0, 0);
  bar(0.055, 0.012, 0.02, 0.055, 0, 0.05);
  bar(0.048, 0.012, 0.02, 0.052, 0, 0);
  bar(0.055, 0.012, 0.02, 0.055, 0, -0.05);
  bar(0.02, 0.012, 0.042, 0.082, 0, 0.026);
  bar(0.02, 0.012, 0.042, 0.082, 0, -0.026);
  group.add(logo);
}

class LoopCurve extends THREE.Curve {
  constructor(rx, ry) {
    super();
    this.rx = rx;
    this.ry = ry;
  }

  getPoint(t, target = new THREE.Vector3()) {
    const a = t * Math.PI * 2;
    return target.set(Math.cos(a) * this.rx, Math.sin(a) * this.ry, 0);
  }
}

function addGlasses(head, material, leftEye, rightEye) {
  const geo = new THREE.TubeGeometry(new LoopCurve(0.058, 0.041), 28, 0.0055, 8, true);
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xeaf6ff,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.13,
  });
  const lensDiscGeo = new THREE.CircleGeometry(0.054, 20);
  lensDiscGeo.scale(1, 0.72, 1);

  for (const eyePos of [leftEye, rightEye]) {
    const frame = new THREE.Mesh(geo, material);
    frame.rotation.x = Math.PI / 2;
    frame.position.set(eyePos.x, eyePos.y + 0.032, eyePos.z);
    head.add(frame);

    const glass = new THREE.Mesh(lensDiscGeo, glassMat);
    glass.rotation.x = -Math.PI / 2;
    glass.position.set(eyePos.x, eyePos.y + 0.032, eyePos.z);
    head.add(glass);
  }

  const y = leftEye.y + 0.035;
  const z = leftEye.z;
  rod(head, material, new THREE.Vector3(-0.02, y, z + 0.012), new THREE.Vector3(0.02, y, z + 0.012), 0.0038);
  rod(head, material, new THREE.Vector3(-0.02, y, z - 0.01), new THREE.Vector3(0.02, y, z - 0.01), 0.0038);
  rod(head, material, new THREE.Vector3(0.13, y, z), new THREE.Vector3(0.24, 0.08, z - 0.02), 0.0042);
  rod(head, material, new THREE.Vector3(-0.13, y, z), new THREE.Vector3(-0.24, 0.08, z - 0.02), 0.0042);
}

function rod(parent, material, from, to, radius) {
  const dir = new THREE.Vector3().subVectors(to, from);
  const length = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 8), material);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  parent.add(mesh);
}
