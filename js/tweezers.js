import * as THREE from 'three';

const SHAFT = 0.19;
const TILT_X = -0.58; // Ergonomic ~33° surgical grip tilt, tip stays locked at (0, 0, 0)

export function createTweezers() {
  const group = new THREE.Group();
  group.name = 'tweezers';

  // Angled holder so handles rise naturally off Kieran while contact tip sits strictly at (0,0,0)
  const holder = new THREE.Group();
  holder.rotation.x = TILT_X;
  group.add(holder);

  const metal = new THREE.MeshStandardMaterial({
    color: 0xe1e8f0,
    metalness: 0.96,
    roughness: 0.16,
  });

  const gripMetal = new THREE.MeshStandardMaterial({
    color: 0xc2ccd6,
    metalness: 0.85,
    roughness: 0.32,
  });

  const rig = new THREE.Group();
  holder.add(rig);

  const leftPivot = new THREE.Group();
  const rightPivot = new THREE.Group();
  leftPivot.position.y = -SHAFT;
  rightPivot.position.y = -SHAFT;
  rig.add(leftPivot, rightPivot);

  const left = makeProng(metal, gripMetal);
  const right = makeProng(metal, gripMetal);
  leftPivot.add(left);
  rightPivot.add(right);

  // Spring hinge arch + ergonomic finger ring at top of forceps
  const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.026, 10), metal);
  bridge.rotation.z = Math.PI / 2;
  bridge.position.set(0, -SHAFT - 0.004, 0);
  rig.add(bridge);

  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0055, 8, 20), metal);
  loop.position.set(0, -SHAFT - 0.035, 0);
  loop.castShadow = true;
  rig.add(loop);

  const scalpel = makeScalpel(metal);
  const needle = makeNeedle(metal);
  scalpel.visible = false;
  needle.visible = false;
  holder.add(scalpel, needle);

  let open = 0.125;
  let goal = 0.125;
  let shakeT = 0;
  const tipA = new THREE.Vector3();
  const tipB = new THREE.Vector3();

  function applyOpen() {
    left.rotation.z = open;
    right.rotation.z = -open;
    rig.position.y = SHAFT - Math.cos(open) * SHAFT;
  }
  applyOpen();

  function update(dt) {
    open += (goal - open) * Math.min(1, dt * 16);
    applyOpen();
    if (shakeT > 0) {
      shakeT = Math.max(0, shakeT - dt);
      const amp = (shakeT / 0.18) * 0.012;
      rig.position.x = Math.sin(shakeT * 95) * amp;
    } else {
      rig.position.x = 0;
    }
  }

  function tipWorld(side, target) {
    const mark = side === 'l' ? left.userData.tip : right.userData.tip;
    return mark.getWorldPosition(target);
  }

  return {
    group,
    update,
    jiggle() { shakeT = 0.18; },
    setPinched(pinched) {
      goal = pinched ? 0.052 : 0.125;
      if (pinched) {
        open = goal;
        applyOpen();
      }
    },
    tipWorld,
    midpoint(target) {
      tipWorld('l', tipA);
      tipWorld('r', tipB);
      return target.copy(tipA).add(tipB).multiplyScalar(0.5);
    },
    setTool(next) {
      rig.visible = next === 'tweezers';
      scalpel.visible = next === 'scalpel';
      needle.visible = next === 'needle';
    },
  };
}

function makeProng(metal, gripMetal) {
  const prong = new THREE.Group();

  // Tapered brushed surgical stainless shaft
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0095, SHAFT * 0.86, 10), metal);
  shaft.position.y = SHAFT * 0.43;
  shaft.scale.set(0.85, 1, 1.35);
  shaft.castShadow = true;
  prong.add(shaft);

  // Knurled grip band along middle of prong
  for (let i = 0; i < 4; i += 1) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.005, 0.018), gripMetal);
    rib.position.set(0, SHAFT * 0.24 + i * 0.012, 0);
    prong.add(rib);
  }

  // Fine precision forceps tip ending right at y = SHAFT
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.005, 0.036, 10), metal);
  tip.position.y = SHAFT * 0.86 + 0.013;
  tip.castShadow = true;
  prong.add(tip);

  const mark = new THREE.Object3D();
  mark.position.y = SHAFT;
  prong.add(mark);
  prong.userData.tip = mark;
  return prong;
}

function makeScalpel(metal) {
  const tool = new THREE.Group();

  // Contoured anodized surgical teal handle with cream grip insert
  const tealHandle = new THREE.MeshStandardMaterial({ color: 0x1f7a62, roughness: 0.36, metalness: 0.28 });
  const creamGrip = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.55 });

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.165, 12), tealHandle);
  handle.position.y = -0.145;
  handle.scale.set(0.75, 1, 1.25);
  handle.castShadow = true;
  tool.add(handle);

  for (let i = 0; i < 4; i += 1) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.0122, 0.0122, 0.005, 12), creamGrip);
    ring.position.y = -0.095 - i * 0.014;
    ring.scale.set(0.78, 1, 1.28);
    tool.add(ring);
  }

  // Tapered stainless bolster
  const bolster = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.01, 0.032, 10), metal);
  bolster.position.y = -0.06;
  bolster.castShadow = true;
  tool.add(bolster);

  // Curved #10 surgical scalpel blade whose cutting tip touches (0, 0, 0)
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.003, -0.052);
  bladeShape.lineTo(0.005, -0.052);
  bladeShape.quadraticCurveTo(0.013, -0.022, 0, 0);
  bladeShape.lineTo(-0.003, -0.052);
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.0032,
    bevelEnabled: true,
    bevelThickness: 0.0008,
    bevelSize: 0.0008,
    bevelSegments: 2,
  });
  bladeGeo.translate(0, 0, -0.0016);
  const blade = new THREE.Mesh(bladeGeo, metal);
  blade.rotation.y = Math.PI / 2;
  blade.castShadow = true;
  tool.add(blade);

  return tool;
}

function makeNeedle(metal) {
  const tool = new THREE.Group();

  // Sleek needle-driver clamp shaft + curved suture needle ending at (0, 0, 0)
  const driverMat = new THREE.MeshStandardMaterial({ color: 0xcfd8e2, metalness: 0.9, roughness: 0.22 });
  const driver = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.0085, 0.14, 10), driverMat);
  driver.position.y = -0.145;
  driver.castShadow = true;
  tool.add(driver);

  const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0035, 8, 16), driverMat);
  eyeRing.position.set(0, -0.222, 0);
  tool.add(eyeRing);

  // Curved surgical suture needle whose sharp tip touches (0, 0, 0)
  const needleCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.014, -0.036, 0.006),
    new THREE.Vector3(0, -0.082, 0)
  );
  const needleMesh = new THREE.Mesh(new THREE.TubeGeometry(needleCurve, 16, 0.0032, 8, false), metal);
  needleMesh.castShadow = true;
  tool.add(needleMesh);

  // Vivid crimson trailing suture thread
  const threadCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.082, 0),
    new THREE.Vector3(0.022, -0.105, 0.012),
    new THREE.Vector3(0.036, -0.142, 0.004),
    new THREE.Vector3(0.018, -0.175, -0.006),
  ]);
  const thread = new THREE.Mesh(
    new THREE.TubeGeometry(threadCurve, 18, 0.0022, 6, false),
    new THREE.MeshStandardMaterial({ color: 0xd93648, roughness: 0.55 })
  );
  tool.add(thread);

  return tool;
}
