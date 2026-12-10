import * as THREE from 'three';

const SHAFT = 0.17;

export function createTweezers() {
  const group = new THREE.Group();
  group.name = 'tweezers';

  const metal = new THREE.MeshStandardMaterial({
    color: 0xd7dee6,
    metalness: 0.94,
    roughness: 0.2,
  });

  const rig = new THREE.Group();
  group.add(rig);

  const leftPivot = new THREE.Group();
  const rightPivot = new THREE.Group();
  leftPivot.position.y = -SHAFT;
  rightPivot.position.y = -SHAFT;
  rig.add(leftPivot, rightPivot);

  const left = makeProng(metal);
  const right = makeProng(metal);
  leftPivot.add(left);
  rightPivot.add(right);

  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.0055, 6, 14), metal);
  loop.position.set(0, -SHAFT - 0.04, 0);
  loop.castShadow = true;
  rig.add(loop);

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 0.012), metal);
  bridge.position.set(0, -SHAFT, 0);
  rig.add(bridge);

  const scalpel = makeScalpel(metal);
  const needle = makeNeedle(metal);
  scalpel.visible = false;
  needle.visible = false;
  group.add(scalpel, needle);

  let open = 0.14;
  let goal = 0.14;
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
  }

  function tipWorld(side, target) {
    const mark = side === 'l' ? left.userData.tip : right.userData.tip;
    return mark.getWorldPosition(target);
  }

  return {
    group,
    update,
    setPinched(pinched) {
    goal = pinched ? 0.06 : 0.14;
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

function makeProng(material) {
  const prong = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.011, SHAFT * 0.92, 6), material);
  shaft.position.y = SHAFT * 0.46;
  shaft.castShadow = true;
  prong.add(shaft);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.038, 6), material);
  tip.position.y = SHAFT * 0.92 + 0.012;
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
  const handleMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.45 });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.16, 6), handleMat);
  handle.position.y = -0.11;
  handle.castShadow = true;
  tool.add(handle);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.07, 0.018), metal);
  blade.position.set(0, -0.02, 0);
  blade.castShadow = true;
  tool.add(blade);
  return tool;
}

function makeNeedle(metal) {
  const tool = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.16, 5), metal);
  shaft.position.y = -0.07;
  shaft.castShadow = true;
  tool.add(shaft);
  const eye = new THREE.Mesh(new THREE.TorusGeometry(0.01, 0.0025, 5, 8), metal);
  eye.position.y = -0.15;
  tool.add(eye);
  const thread = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0022, 0.0022, 0.09, 4),
    new THREE.MeshStandardMaterial({ color: 0xc43b4a, roughness: 0.55 })
  );
  thread.position.set(0.012, -0.1, 0);
  thread.rotation.z = 0.5;
  tool.add(thread);
  return tool;
}
