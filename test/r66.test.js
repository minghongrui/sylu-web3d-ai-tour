import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { installR66, r66SurfaceFinish, clearR66Trees } from '../src/scene/r66Repairs.js';

function makePatch() {
  const g = new THREE.Group();
  for (const nm of [
    'R66_Z26_MasterGroundC_GapFill_LakeOpen',
    'R66_Z18_WLY_CleanDrive',
    'R66_Z18_RiverWestExt',
    'R66_Z06_HistoryMuseum_Sign',
    'R66_Z14_Dining1_FullSBSRoof',
    'R66_Z02_B16_RedBrownWestLoop',
    'R66_Z10_SculptedScholarRocks',
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ name: nm }));
    m.name = nm;
    g.add(m);
  }
  return g;
}

test('installR66 removes Qinhu-covering GapFill, tofu signs, cuts Z19 stray pole & WLY colliding road', () => {
  const root = new THREE.Group();
  for (const nm of [
    'R65_Z26_MasterGroundC_GapFill',
    'HM16_Sign_CN',
    'HM16_Sign_EN',
    'R65_Z11_SELot_Web3DCarsBody',
    'R64_Z10_JaggedPeakRocks',
    'NG16_FoodCart_Txt',
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
    m.name = nm;
    root.add(m);
  }

  // Z19 stray pole at Bl (-487.5, -338.6, 4.0) -> Three (-487.5, 4.0, 338.6)
  const strayPole = new THREE.Mesh(new THREE.BoxGeometry(0.4, 8.0, 0.4), new THREE.MeshStandardMaterial());
  strayPole.name = 'V27_Nanping_StreetLamps';
  strayPole.position.set(-487.5, 4.2, 338.6);
  root.add(strayPole);

  // Library South tofu mesh merged in Batch_V16_WhiteGlow_0 at Bl (0, -55.2, 7.2) -> Three (0, 7.2, 55.2)
  const tofu = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.5, 0.2), new THREE.MeshStandardMaterial());
  tofu.name = 'Batch_V16_WhiteGlow_0';
  tofu.position.set(0, 7.2, 55.2);
  root.add(tofu);

  // Colliding WLY road inside R56_West_Asphalt at Bl (-747, 171, 0.04) -> Three (-747, 0.04, -171)
  const wlyRoad = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.05, 4.0), new THREE.MeshStandardMaterial());
  wlyRoad.name = 'R56_West_Asphalt';
  wlyRoad.position.set(-747, 0.04, -171);
  root.add(wlyRoad);

  installR66(root, makePatch());
  assert.equal(root.userData.r66, true);
  assert.equal(root.getObjectByName('R65_Z26_MasterGroundC_GapFill'), undefined);
  assert.equal(root.getObjectByName('HM16_Sign_CN'), undefined);
  assert.equal(root.getObjectByName('V27_Nanping_StreetLamps'), undefined);
  assert.equal(root.getObjectByName('Batch_V16_WhiteGlow_0'), undefined);
  assert.equal(root.getObjectByName('R56_West_Asphalt'), undefined);
  assert.ok(root.getObjectByName('R66_Z26_MasterGroundC_GapFill_LakeOpen'));
  assert.ok(root.getObjectByName('R66_Z06_HistoryMuseum_Sign'));
});

test('r66SurfaceFinish upgrades R61_Lite_PH9_HunnanCity skyline towers & locks warm stone envMap', () => {
  for (const nm of ['PH9_HunnanCity_WarmBeige', 'R61_Lite_PH9_HunnanCity_CreamWhite']) {
    const sky = new THREE.MeshStandardMaterial({ name: nm, color: 0xffffff });
    r66SurfaceFinish(sky);
    assert.equal(sky.userData.r66Skyline, true);
    assert.equal(sky.userData.lockEnvMap, true);
    assert.equal(typeof sky.onBeforeCompile, 'function');
    assert.ok(sky.envMapIntensity <= 0.30);
  }

  const stone = new THREE.MeshStandardMaterial({ name: 'ZXT_StepGranite', color: 0x9e8463, envMapIntensity: 0.18 });
  r66SurfaceFinish(stone);
  assert.equal(stone.userData.lockEnvMap, true);
  assert.ok(stone.envMapIntensity <= 0.25);

  const pump = new THREE.MeshStandardMaterial({ name: 'R63_Z12_MutedSlateNavy', color: 0x4488cc });
  r66SurfaceFinish(pump);
  assert.ok(pump.color.r < 0.2 && pump.color.b < 0.2, 'pump fascia must be deep charcoal');
});

test('clearR66Trees deletes colliding Z20 shrub, moves Z16 stray pine south & adds B10 boxwood mounds', () => {
  const flora = {
    pine: [[1039.76, 0, 38.1, 2.5, 10.0, 0]], // Bl (1039.76, -38.1) -> move to (1039.76, -45.6) => Three z=45.6
    ball_shrub: [[-21.19, 0, -448.0, 1.0, 1.0, 0]], // Bl (-21.19, 448.0) -> delete!
  };
  clearR66Trees(flora);
  assert.ok(Math.abs(flora.pine[0][2] - 45.6) < 0.01);
  assert.ok(!flora.ball_shrub.some(([x, , z]) => Math.hypot(x - (-21.19), -z - 448.0) < 1.0));
  assert.ok(flora.ball_shrub.length >= 30);
});
