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
