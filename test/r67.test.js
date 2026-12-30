import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { installR67, r67SurfaceFinish, clearR67Trees } from '../src/scene/r67Repairs.js';

function makePatch() {
  const g = new THREE.Group();
  const specs = [
    // Towers front at Bl Y=67.6 -> Three Z=-67.6
    ['R67_LibNorth_TowersLimestone', [12.5, 12.2, -65.7], [5.0, 24.4, 3.8]],
    // Oculus roof beams front at Bl Y=68.3 -> Three Z=-68.3
    ['R67_LibNorth_OculusRoofBeams', [12.5, 26.5, -57.5], [5.1, 4.1, 21.5]],
    // Recessed space truss front at Bl Y=63.4 -> Three Z=-63.4
    ['R67_LibNorth_SpaceTruss', [0, 15.5, -58.6], [21.2, 1.3, 9.6]],
    // Recessed canopy glass front at Bl Y=63.36 -> Three Z=-63.36
    ['R67_LibNorth_CanopyGlass', [0, 16.16, -58.6], [21.1, 0.1, 9.5]],
    ['R67_FixedLamps_Pole', [975, 3.9, -91.6], [0.3, 7.8, 0.3]],
    ['R67_FixedLamps_Glow', [975, 7.6, -90.1], [0.3, 0.05, 0.4]],
    ['R67_Z16_DormBrickPlaza', [1000, 0.1, -72], [78, 0.1, 20]],
    ['R67_WestRoadGap_Asphalt', [-516, 0.04, 36], [39, 0.05, 13.6]],
    ['R67_FuminBridge_Pickets', [-603, 1.2, -26], [32, 1.2, 37]],
  ];
  for (const [nm, pos, sz] of specs) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(...sz),
      new THREE.MeshStandardMaterial({ name: nm }),
    );
    m.name = nm;
    m.position.set(...pos);
    g.add(m);
  }
  return g;
}

test('installR67 enforces Library towers ahead of recessed canopy, removes legacy lamps/5YNE/R42_Blue/riprap & preserves South Gate', () => {
  const root = new THREE.Group();

  // Add legacy objects including DUPLICATE R42_Blue copies!
  for (const nm of [
    'V20_LibNorth_CanopyGlass',
    'V20_LibNorth_SpaceFrameTruss',
    'R62_Z06_LibNorthSpaceTruss',
    'Portal_North_MainLib_Pylon_10.4',
    'R65_Z15_5YNE_MatchedCurb',
    'R65_Z15_5YNE_MatchedGreen',
    'R65_Z16_DormBrickPlaza_ClearRoad',
    'R42_Blue',
    'R42_Blue',
    'R65_Z15_Dorm10_AC1F_And_Curbs',
    'R60_Z18_RiverRiprap',
    'R60_FuminBridge_Pickets',
    'Lamp_97',
    'Lamp_106',
    'V11_LampPole_022',
    'V11_LampHead_022',
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
    m.name = nm;
    root.add(m);
  }

  // Keep South Gate asphalt intact (Bl Y=-240 -> Three Z=240)
  const sgAsphalt = new THREE.Mesh(new THREE.BoxGeometry(20, 0.05, 40), new THREE.MeshStandardMaterial());
  sgAsphalt.name = 'Batch_SYLU_Asphalt_World_0';
  sgAsphalt.position.set(0, 0.04, 240);
  root.add(sgAsphalt);

  // Orphaned wheel in Dorm 10 left shed bay Bl (984.5, 142.0, 0.6) -> Three (984.5, 0.6, -142.0)
  const orphanWheel = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.6, 0.4), new THREE.MeshStandardMaterial());
  orphanWheel.name = 'R42_Wheel';
  orphanWheel.position.set(984.5, 0.6, -142.0);
  root.add(orphanWheel);

  // Intact bike outside shed bay Bl (981.0, 142.0, 0.6) -> MUST SURVIVE!
  const intactBike = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.6, 0.4), new THREE.MeshStandardMaterial());
  intactBike.name = 'R42_Cycle';
  intactBike.position.set(981.0, 0.6, -142.0);
  root.add(intactBike);

  // R44_Silver stair handrail (Z=2.5m -> MUST SURVIVE) vs upper canopy rod (Z=15.5m -> MUST BE CUT)
  const stairRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.0, 4.0), new THREE.MeshStandardMaterial());
  stairRail.name = 'R44_Silver';
  stairRail.position.set(3.0, 2.5, -62.0);
  root.add(stairRail);
  const canopyRod = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 4.0), new THREE.MeshStandardMaterial());
  canopyRod.name = 'R44_Silver';
  canopyRod.position.set(3.0, 15.5, -62.0);
  root.add(canopyRod);

  // Batched V11 duplicate asphalt pole & frosted bell head at Bl (976.06, 89.58, 3.2) -> Three (976.06, 3.2, -89.58)
  const v11Pole = new THREE.Mesh(new THREE.BoxGeometry(0.2, 6.4, 0.2), new THREE.MeshStandardMaterial());
  v11Pole.name = 'Batch_V18_LampPoleCleanWhite_0';
  v11Pole.position.set(976.06, 3.2, -89.58);
  root.add(v11Pole);
  const v11Head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.6, 0.4), new THREE.MeshStandardMaterial());
  v11Head.name = 'Batch_V18_LampFrostedGlow_0';
  v11Head.position.set(976.06, 6.5, -89.58);
  root.add(v11Head);

  installR67(root, makePatch());
  assert.equal(root.userData.r67, true);
  assert.equal(root.getObjectByName('Batch_V18_LampPoleCleanWhite_0'), undefined, 'Batched asphalt V11 pole cut');
  assert.equal(root.getObjectByName('Batch_V18_LampFrostedGlow_0'), undefined, 'Batched asphalt V11 frosted head cut');

  // Verify ALL duplicates removed
  const remainingBlues = [];
  root.traverse((o) => { if (o.name === 'R42_Blue') remainingBlues.push(o); });
  assert.equal(remainingBlues.length, 0);

  for (const dropped of [
    'V20_LibNorth_CanopyGlass', 'V20_LibNorth_SpaceFrameTruss', 'R62_Z06_LibNorthSpaceTruss',
    'Portal_North_MainLib_Pylon_10.4', 'R65_Z15_5YNE_MatchedCurb', 'R65_Z15_5YNE_MatchedGreen',
    'R65_Z16_DormBrickPlaza_ClearRoad', 'R60_Z18_RiverRiprap', 'R60_FuminBridge_Pickets',
    'Lamp_97', 'Lamp_106', 'V11_LampPole_022', 'V11_LampHead_022', 'R42_Wheel',
  ]) {
    assert.equal(root.getObjectByName(dropped), undefined, `${dropped} should be removed`);
  }

  // Verify preserved items
  assert.ok(root.getObjectByName('Batch_SYLU_Asphalt_World_0'), 'South Gate asphalt preserved');
  assert.ok(root.getObjectByName('R42_Cycle'), 'Intact bicycle outside shed preserved');
  assert.equal(stairRail.parent, root, 'Grand stair handrail Z<=5.5m preserved');
  assert.equal(canopyRod.parent, null, 'Old upper canopy rod Z>5.5m cut');

  // Verify Library North depth geometry: Towers stand well IN FRONT OF recessed canopy!
  const towerBox = new THREE.Box3().setFromObject(root.getObjectByName('R67_LibNorth_TowersLimestone'));
  const canopyBox = new THREE.Box3().setFromObject(root.getObjectByName('R67_LibNorth_SpaceTruss'));
  const towerMaxBlY = -towerBox.min.z;
  const canopyMaxBlY = -canopyBox.min.z;
  assert.ok(towerMaxBlY > canopyMaxBlY + 3.5, `Tower front (${towerMaxBlY}) must exceed canopy (${canopyMaxBlY}) by >3.5m`);
});

test('r67SurfaceFinish locks warm Library limestone & dark lamp pole finishes', () => {
  const stone = new THREE.MeshStandardMaterial({ name: 'R67_Lib_WarmLimestone', color: 0xffffff });
  r67SurfaceFinish(stone);
  assert.equal(stone.userData.lockEnvMap, true);
  assert.ok(stone.envMapIntensity <= 0.22);
  assert.ok(stone.color.r > stone.color.b, 'Limestone must stay warm beige');

  const pole = new THREE.MeshStandardMaterial({ name: 'MatLamp_BlackPole', color: 0xffffff });
  r67SurfaceFinish(pole);
  assert.ok(pole.color.r < 0.15 && pole.metalness >= 0.5);
});

test('clearR67Trees shifts 3 in-water Baitabao willows south & trims West Road gap edge elms', () => {
  const flora = {
    willow: [[-550.0, 0, -12.72, 4.2, 11.0, 0.5]],
    elm: [[-534.7, 0, 47.98, 14.26, 16.39, 1.0]],
  };
  clearR67Trees(flora);
  // Shifted Bl Y from 12.72 to 3.72 => Three Z = -3.72
  assert.ok(Math.abs(flora.willow[0][2] - (-3.72)) < 0.05);
  assert.ok(flora.elm[0][3] <= 5.2);
});
