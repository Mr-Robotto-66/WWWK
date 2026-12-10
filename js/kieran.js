import * as THREE from 'three';

const SKIN = 0xd9a57c;
const HAIR = 0x4a3428;
const BEARD = 0x7a3d32;
const HOODIE = 0x9a4d5c;
const HOODIE_DARK = 0x7a3a48;
const COLLAR = 0x241c22;
const PANTS = 0x2a3038;
const SHOE = 0x1a1a1a;
const SOLE = 0xf3efe6;
const WHITE = 0xf5f7fb;
const METAL = 0xcfd6de;

export function createKieran() {
  const group = new THREE.Group();
  group.name = 'kieran';
  group.position.y = 0.3;

  const skin = standard(SKIN, 0.58);
  const hairMat = standard(HAIR, 0.86);
  const beardMat = standard(BEARD, 0.9);
  const hoodie = standard(HOODIE, 0.72);
  const hoodieDark = standard(HOODIE_DARK, 0.75);
  const collarMat = standard(COLLAR, 0.7);
  const pants = standard(PANTS, 0.78);
  const shoeMat = standard(SHOE, 0.55);
  const soleMat = standard(SOLE, 0.6);
  const white = standard(WHITE, 0.38);
  const metal = new THREE.MeshStandardMaterial({ color: METAL, metalness: 0.9, roughness: 0.22 });
  const noseMat = new THREE.MeshStandardMaterial({
    color: 0xff4455,
    emissive: 0xff2233,
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });

  const torso = box(0.8, 0.36, 0.78, hoodie, 0, -0.02, 0.28);
  group.add(torso);

  const hip = box(0.7, 0.3, 0.44, pants, 0, -0.05, -0.28);
  group.add(hip);

  addLimb(group, hoodie, 0.1, 0.46, 0.52, 0, 0.22);
  addLimb(group, hoodie, 0.1, 0.46, -0.52, 0, 0.22);
  const handGeo = new THREE.SphereGeometry(0.09, 10, 8);
  group.add(sphereMesh(handGeo, skin, 0.52, -0.02, -0.08));
  group.add(sphereMesh(handGeo, skin, -0.52, -0.02, -0.08));

  group.add(sphereMesh(new THREE.SphereGeometry(0.13, 10, 8), hoodieDark, 0.4, 0.06, 0.58));
  group.add(sphereMesh(new THREE.SphereGeometry(0.13, 10, 8), hoodieDark, -0.4, 0.06, 0.58));

  addLimb(group, pants, 0.12, 0.4, 0.16, -0.08, -0.62);
  addLimb(group, pants, 0.12, 0.4, -0.16, -0.08, -0.62);
  group.add(sphereMesh(new THREE.SphereGeometry(0.12, 10, 8), pants, 0.16, -0.02, -0.82));
  group.add(sphereMesh(new THREE.SphereGeometry(0.12, 10, 8), pants, -0.16, -0.02, -0.82));
  addLimb(group, pants, 0.1, 0.32, 0.16, -0.1, -1.05);
  addLimb(group, pants, 0.1, 0.32, -0.16, -0.1, -1.05);

  addShoe(group, shoeMat, soleMat, white, 0.16);
  addShoe(group, shoeMat, soleMat, white, -0.16);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.028, 6, 14), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.14, 0.66);
  collar.castShadow = true;
  group.add(collar);

  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), hoodieDark);
  hood.scale.set(1.15, 0.85, 0.72);
  hood.position.set(0, 0.02, 0.78);
  hood.castShadow = true;
  group.add(hood);

  const stringGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.2, 5);
  const stringMat = standard(0xf0d5da, 0.6);
  const stringL = new THREE.Mesh(stringGeo, stringMat);
  stringL.position.set(-0.05, 0.2, 0.5);
  stringL.rotation.x = 0.4;
  group.add(stringL);
  const stringR = stringL.clone();
  stringR.position.x = 0.05;
  group.add(stringR);
  const agletGeo = new THREE.SphereGeometry(0.012, 6, 6);
  group.add(sphereMesh(agletGeo, metal, -0.05, 0.12, 0.44));
  group.add(sphereMesh(agletGeo, metal, 0.05, 0.12, 0.44));

  addLogo(group, white);

  const pillow = box(0.55, 0.08, 0.42, standard(0xf7f1e6, 0.8), 0, -0.16, 1.02);
  group.add(pillow);

  const head = new THREE.Group();
  head.position.set(0, 0.08, 1.02);
  group.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.25, 20, 14), skin);
  skull.castShadow = true;
  skull.receiveShadow = true;
  head.add(skull);

  addBuzz(head, hairMat);
  addBeard(head, beardMat);

  const earGeo = new THREE.SphereGeometry(0.055, 8, 6);
  const earL = sphereMesh(earGeo, skin, 0.24, 0.06, 0.0);
  earL.scale.set(0.45, 0.85, 0.7);
  head.add(earL);
  const earR = earL.clone();
  earR.position.x = -0.24;
  head.add(earR);

  const eyeWhiteGeo = new THREE.SphereGeometry(0.042, 12, 8);
  const pupilGeo = new THREE.SphereGeometry(0.02, 8, 6);
  const whiteMat = standard(0xf7f4ef, 0.3);
  const pupilMat = standard(0x1a120e, 0.25);

  const eyeL = new THREE.Group();
  eyeL.position.copy(onSkull(0.075, 0.02, 0.045));
  const whiteL = new THREE.Mesh(eyeWhiteGeo, whiteMat);
  eyeL.add(whiteL);
  const pupilL = new THREE.Mesh(pupilGeo, pupilMat);
  pupilL.position.set(0, 0.028, 0);
  pupilL.userData.base = pupilL.position.clone();
  eyeL.add(pupilL);
  head.add(eyeL);

  const eyeR = eyeL.clone();
  eyeR.position.copy(onSkull(-0.075, 0.02, 0.045));
  head.add(eyeR);
  const pupilR = eyeR.children[1];
  pupilR.userData.base = pupilR.position.clone();

  const browGeo = new THREE.BoxGeometry(0.09, 0.016, 0.02);
  const browMat = standard(0x3a2a22, 0.75);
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

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 8), noseMat);
  nose.position.copy(onSkull(0, -0.035, 0.055));
  nose.scale.set(0.8, 1.05, 1.1);
  head.add(nose);
  const noseRing = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.007, 6, 16), metal);
  noseRing.rotation.x = Math.PI / 2;
  noseRing.position.copy(nose.position);
  head.add(noseRing);

  addGlasses(head, metal, eyeL.position, eyeR.position);

  let buzz = 0;
  let wince = 0;
  let clock = 0;
  const localTarget = new THREE.Vector3();

  function update(dt, gazeWorld) {
    clock += dt;
    buzz = Math.max(0, buzz - dt * 1.35);
    torso.scale.y = 1 + Math.sin(clock * 1.7) * 0.012;

    const faceUp = Math.abs(group.rotation.z) < 1.15;
    if (gazeWorld && faceUp) {
      head.updateWorldMatrix(true, false);
      localTarget.copy(gazeWorld);
      head.worldToLocal(localTarget);
      const ox = THREE.MathUtils.clamp(localTarget.x * 0.12, -0.012, 0.012);
      const oz = THREE.MathUtils.clamp(localTarget.z * 0.1, -0.01, 0.01);
      shiftPupil(pupilL, ox, oz);
      shiftPupil(pupilR, ox, oz);
    } else {
      shiftPupil(pupilL, 0, 0);
      shiftPupil(pupilR, 0, 0);
    }

    const pinch = wince;
    browL.rotation.y = -0.22 - pinch * 0.7;
    browR.rotation.y = 0.22 + pinch * 0.7;
    browL.position.z = browL.userData.base.z - pinch * 0.02;
    browR.position.z = browR.userData.base.z - pinch * 0.02;
    browL.position.x = browL.userData.base.x - pinch * 0.012;
    browR.position.x = browR.userData.base.x + pinch * 0.012;

    const eyeScale = 1 + buzz * 0.48;
    eyeL.scale.setScalar(eyeScale);
    eyeR.scale.setScalar(eyeScale);
    noseMat.emissiveIntensity = 0.4 + buzz * 2.5;
  }

  return {
    group,
    update,
    triggerBuzz() { buzz = 1; },
    setWince(amount) { wince = THREE.MathUtils.clamp(amount, 0, 1); },
  };
}

function shiftPupil(pupil, ox, oz) {
  const base = pupil.userData.base;
  pupil.position.set(base.x + ox, base.y, base.z + oz);
}

function standard(color, roughness) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
}

function box(w, h, d, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function sphereMesh(geo, material, x, y, z) {
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
}

function addLimb(group, material, radius, length, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 4, 8), material);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  group.add(mesh);
}

function addShoe(group, shoeMat, soleMat, laceMat, x) {
  const shoe = box(0.18, 0.1, 0.32, shoeMat, x, -0.12, -1.28);
  group.add(shoe);
  const sole = box(0.19, 0.035, 0.34, soleMat, x, -0.18, -1.28);
  group.add(sole);
  const stripe = box(0.12, 0.016, 0.02, laceMat, x, -0.08, -1.16);
  stripe.rotation.x = 0.4;
  group.add(stripe);
}

function onSkull(x, z, lift) {
  const radius = 0.25;
  const y = Math.sqrt(Math.max(0.0004, radius * radius - x * x - z * z));
  return new THREE.Vector3(x, y + lift, z);
}

function addBuzz(head, material) {
  for (let i = 0; i < 16; i += 1) {
    const angle = (i / 16) * Math.PI * 2;
    const x = Math.cos(angle) * 0.11;
    const z = 0.1 + Math.sin(angle) * 0.05;
    if (z < 0.06) continue;
    const nub = new THREE.Mesh(new THREE.IcosahedronGeometry(0.055, 0), material);
    nub.position.copy(onSkull(x, z, 0.01));
    nub.scale.set(1, 0.38, 1);
    nub.castShadow = true;
    head.add(nub);
  }
}

function addBeard(head, material) {
  const spots = [
    [0, -0.17, 0.07],
    [0.09, -0.15, 0.065],
    [-0.09, -0.15, 0.065],
    [0.15, -0.1, 0.055],
    [-0.15, -0.1, 0.055],
    [0.17, -0.04, 0.04],
    [-0.17, -0.04, 0.04],
    [0.045, -0.07, 0.03],
    [-0.045, -0.07, 0.03],
  ];
  for (const [x, z, size] of spots) {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 0), material);
    puff.position.copy(onSkull(x, z, 0.015));
    puff.scale.y = 0.7;
    puff.castShadow = true;
    head.add(puff);
  }
}

function addLogo(group, material) {
  const logo = new THREE.Group();
  logo.position.set(0, 0.175, 0.4);
  logo.rotation.y = Math.PI;
  const bar = (w, h, d, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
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
  const geo = new THREE.TubeGeometry(new LoopCurve(0.058, 0.04), 24, 0.0055, 5, true);
  const lensL = new THREE.Mesh(geo, material);
  lensL.rotation.x = Math.PI / 2;
  lensL.position.set(leftEye.x, leftEye.y + 0.03, leftEye.z);
  head.add(lensL);
  const lensR = new THREE.Mesh(geo, material);
  lensR.rotation.x = Math.PI / 2;
  lensR.position.set(rightEye.x, rightEye.y + 0.03, rightEye.z);
  head.add(lensR);

  const y = leftEye.y + 0.035;
  const z = leftEye.z;
  rod(head, material, new THREE.Vector3(-0.02, y, z + 0.012), new THREE.Vector3(0.02, y, z + 0.012), 0.0035);
  rod(head, material, new THREE.Vector3(-0.02, y, z - 0.01), new THREE.Vector3(0.02, y, z - 0.01), 0.0035);
  rod(head, material, new THREE.Vector3(0.13, y, z), new THREE.Vector3(0.24, 0.08, z - 0.02), 0.004);
  rod(head, material, new THREE.Vector3(-0.13, y, z), new THREE.Vector3(-0.24, 0.08, z - 0.02), 0.004);
}

function rod(parent, material, from, to, radius) {
  const dir = new THREE.Vector3().subVectors(to, from);
  const length = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 5), material);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  parent.add(mesh);
}
