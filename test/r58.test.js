import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { installR58, r58SurfaceFinish, clearR58Trees } from '../src/scene/r58Repairs.js';
import { clearR57Trees } from '../src/scene/r57Repairs.js';

function boxMesh(name, matName, x0, x1, y0, y1, z0, z1) {
  const geo = new THREE.BoxGeometry(x1 - x0, z1 - z0, y1 - y0);
  geo.translate(0.5 * (x0 + x1), 0.5 * (z0 + z1), -0.5 * (y0 + y1));
  const mat = new THREE.MeshStandardMaterial({ name: matName });
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  return m;
}

test('R58 GLB is valid, <25MB, and installR58 removes superseded/fabricated objects & syncs materials', () => {
  const p = resolve('public/models/repair_r58.glb');
  assert.ok(existsSync(p), 'repair_r58.glb must exist');
  const sz = statSync(p).size;
  assert.ok(sz > 50000 && sz < 25 * 1024 * 1024, `unexpected repair_r58.glb size: ${sz}`);

  const root = new THREE.Group();
  root.add(boxMesh('R32_Roof_Z1_SW_ChillerAnnex', 'B27_WeatheredRoof', -251, -220, 68, 92, 7.59, 7.64));
  root.add(boxMesh('V20_LibEast_WoodPlaqueText', 'R17_Brass', 54.3, 54.4, -1, 1, 3.8, 4.2));
  root.add(boxMesh('R11W2_Hosp_PorchWall', 'R13_Hosp_MaroonBrick', -77, -67, -303.6, -301.8, 0, 9.6));
  root.add(boxMesh('Z3_SpiralTower_HelicalStairs', 'Z3_SpiralStairWhite', 46, 55, -126, -117, 0.25, 21.3));
  root.add(boxMesh('R5_Bk_C06_00', 'R5_Bike_Yl', 33, 34.7, -104.8, -103, 0.05, 1.09));
  root.add(boxMesh('B23_Pavilion_Roof', 'B23_QinfanMembrane', 312.6, 320.2, 83.3, 88.7, 2.85, 4.45));
  root.add(boxMesh('R8_C08_WalkwayGraniteCurb', 'V18_CurbGranite', 315.7, 325.2, 131.8, 230.7, -0.2, 0.13));
  root.add(boxMesh('Lab13_Lamp_0_Pole', 'B22_LampPoleWhite', 186.8, 187.0, 142.4, 142.6, 0.46, 4.26));
  root.add(boxMesh('Batch_Mat_V20_PinkBrickSW_0', 'Mat_V20_PinkBrickSW', -140, -120, 140, 180, 0, 0.14));
  root.add(boxMesh('Canopy_TopSlab', 'B12_CanopyBlushStone', -63, -56, 116, 120, 4.66, 4.94));
  root.add(boxMesh('Tower_GlassCylinder', 'R24_TowerGlass', 45.5, 56.1, -127, -116.3, 0.65, 20.65));
  root.add(boxMesh('Lab13_West_Body', 'B22_LabGrayBrownBrick', 176.7, 232.5, 156.1, 177.2, 0.45, 8.55));
  root.add(boxMesh('PlazaLamp_02_Pole', 'PoleMat', -168.6, -168.4, -146.7, -146.5, 0, 4.5));

  const patch = new THREE.Group();
  for (const nm of [
    'R58_T59_502_TurretSkin', 'R58_T34_008_TurretSkin',
    'R58_Z1_ChillerAnnexBrick', 'R58_Z1_CoolingTowers',
    'R58_B16_ConnectorGlass', 'R58_Lib_4F_OculusOverhang',
    'R58_SAxis_CapsuleIslands', 'R58_SG_Sign_28m',
    'R58_Hosp_Sign7Char', 'R58_ZXT_AC_BrickColonnades',
    'R58_Lab13_BlueRibbedRoofs', 'R58_FanPlaza_TerracottaPaving',
  ]) {
    patch.add(boxMesh(nm, nm + '_Mat', 0, 1, 0, 1, 0, 1));
  }

  installR58(root, patch);
  assert.equal(root.userData.r58, true);
  for (const gone of [
    'R32_Roof_Z1_SW_ChillerAnnex', 'V20_LibEast_WoodPlaqueText',
    'R11W2_Hosp_PorchWall', 'Z3_SpiralTower_HelicalStairs', 'R5_Bk_C06_00',
    'B23_Pavilion_Roof', 'R8_C08_WalkwayGraniteCurb', 'Lab13_Lamp_0_Pole',
    'Batch_Mat_V20_PinkBrickSW_0',
  ]) {
    assert.equal(root.getObjectByName(gone), undefined, `${gone} should be removed`);
  }
  assert.ok(Math.abs(root.getObjectByName('PlazaLamp_02_Pole').position.x - 5.0) < 0.01);
  assert.ok(Math.abs(root.getObjectByName('Canopy_TopSlab').material.color.r - 0.68) < 0.02);
  assert.ok(Math.abs(root.getObjectByName('Tower_GlassCylinder').material.opacity - 0.30) < 0.02);
  assert.ok(Math.abs(root.getObjectByName('Lab13_West_Body').material.color.r - 0.66) < 0.02);
  // Idempotency
  const beforeCount = root.children.length;
  installR58(root, patch);
  assert.equal(root.children.length, beforeCount);
});

test('r58SurfaceFinish applies split-brick & B21 cladding procedural shaders cleanly', () => {
  const mHosp = new THREE.MeshStandardMaterial({ name: 'R13_Hosp_MaroonBrick' });
  const mZxt = new THREE.MeshStandardMaterial({ name: 'ZXT_WarmGraySplitBrick' });
  const mB21 = new THREE.MeshStandardMaterial({ name: 'B21_TaupeModularCladding' });
  r58SurfaceFinish(mHosp);
  r58SurfaceFinish(mZxt);
  r58SurfaceFinish(mB21);
  assert.equal(mHosp.customProgramCacheKey(), 'r58SplitBrick');
  assert.equal(mZxt.customProgramCacheKey(), 'r58SplitBrick');
  assert.equal(mB21.customProgramCacheKey(), 'r58B21Clad');
});

test('clearR58Trees clears offending trees, relocates Lab13 trees, and produces strictly valid 6-tuple flora arrays', () => {
  const flora = {
    ball_shrub: [[-221.5, 0, -10.5, 0.8, 1.0, 0], [50, 0, 50, 0.8, 1.0, 0]],
    pine: [[61.24, 0, 115.27, 2.5, 14.4, 0], [10, 0, 10, 2.5, 12.0, 0]],
    fir: [[324.27, 0, -142.79, 3.0, 19.1, 0]],
    poplar: [[204.96, 0, -133.52, 2.5, 11.0, 0]],
    elm: [[271.89, 0, -133.43, 2.5, 11.0, 0], [89.5, 0, -78.88, 2.5, 11.0, 0], [371.55, 0, -91.89, 2.5, 11.0, 0]],
    maple: [[1.02, 0, 140.12, 2.5, 10.0, 0]],
  };
  clearR57Trees(flora);
  clearR58Trees(flora);
  assert.ok(!flora.ball_shrub.some(([x, , z]) => Math.hypot(x + 221.5, z + 10.5) < 1));
  assert.ok(!flora.pine.some(([x, , z]) => Math.hypot(x - 61.24, z - 115.27) < 1));
  assert.equal(flora.fir.length, 0);
  assert.ok(Math.abs(flora.poplar[0][2] - (-127.8)) < 0.2);
  assert.ok(flora.elm.some(([x, , z]) => Math.hypot(x - 271.89, z + 126.8) < 0.5));
  assert.ok(!flora.elm.some(([x, , z]) => Math.hypot(x - 371.55, z + 91.89) < 1));
  assert.equal(flora.ginkgo.length, 20 + 22 + 8);
  assert.equal(flora.maple.length, 45);
  for (const [sp, list] of Object.entries(flora)) {
    for (const row of list) {
      assert.equal(row.length, 6, `${sp} must use 6-element tuples`);
      for (const v of row) assert.ok(Number.isFinite(v), `${sp} tuple must be finite`);
    }
  }
});
