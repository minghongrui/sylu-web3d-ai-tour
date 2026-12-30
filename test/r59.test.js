import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { installR59, r59SurfaceFinish, clearR59Trees } from '../src/scene/r59Repairs.js';

function boxMesh(name, matName, x0, x1, y0, y1, z0, z1) {
  const geo = new THREE.BoxGeometry(x1 - x0, z1 - z0, y1 - y0);
  geo.translate(0.5 * (x0 + x1), 0.5 * (z0 + z1), -0.5 * (y0 + y1));
  const mat = new THREE.MeshStandardMaterial({ name: matName });
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  return m;
}

test('R59 GLB is valid, <25MB, and installR59 syncs Z10-Z16 repairs + ghost car swaps', () => {
  const p = resolve('public/models/repair_r59.glb');
  assert.ok(existsSync(p), 'repair_r59.glb must exist');
  const sz = statSync(p).size;
  assert.ok(sz > 50000 && sz < 25 * 1024 * 1024, `unexpected repair_r59.glb size: ${sz}`);

  const root = new THREE.Group();
  root.add(boxMesh('R13_A07_UndividedAsphalt', 'SYLU_Asphalt_World', 124, 420, 8, 12, 0, 0.05));
  root.add(boxMesh('R15_Qinhu_SE_CheckerPlaza', 'R15_CircPlaza_Stone', 440, 465, 52, 77, 0.03, 0.47));
  root.add(boxMesh('B25_TensileMembraneCanopy', 'B25_TensileMembrane', 309, 324, -106, -84, 8.7, 14.5));
  root.add(boxMesh('SMG_SignText_Mesh', 'B33_GoldSign', 467, 469, -178, -177, 0.7, 1.1));
  root.add(boxMesh('R30_Lawn', 'R30_Lawn', 563, 631, -54, 64, 0, 0.14));
  root.add(boxMesh('R42_Wood', 'R42_Wood', 801, 836, 114, 151, 0.14, 0.56));
  root.add(boxMesh('Z5_Dining1_PlanterCurb', 'MatV3_CurbLight', 816, 840, 107, 122, 0.25, 0.25));
  root.add(boxMesh('B30_Dorms_roof_slope_tan', 'B30_RoofSlopeTan', 947, 1163, 100, 283, 19.9, 20.7));
  root.add(boxMesh('Z5_Dorm_14', 'Mat_Z5_Dorm_14_W', 871, 959, 60, 80, 0, 22.2));

  // Mock 15-prim good car template & 1-prim ghost car (#105 Z13-007)
  const goodCar = new THREE.Group();
  goodCar.name = 'PH9_RealCar_001_evsedan24';
  for (let i = 0; i < 10; i++) {
    goodCar.add(boxMesh(`sub_${i}`, i === 0 ? 'PH9_CarPaint_GunmetalGry' : `part_${i}`, 0, 1, 0, 1, 0, 1));
  }
  root.add(goodCar);
  const ghostCar = boxMesh('PH9_RealCar_051_suv90', 'PH9_CarPaint_PearlWhite', 712, 714, 143, 145, 0.1, 1.6);
  root.add(ghostCar);

  const patch = new THREE.Group();
  for (const nm of [
    'R59_Hosp_2F_WinFrameRestore', 'R59_SG_GraniteBollards',
    'R59_QinYuan_SWaveHedge', 'R59_QinYuan_LanternPillars',
    'R59_Qinhu_SteppedIslands', 'R59_ArchBridge_TwinPipes',
    'R59_Z11_WalkwayPatch', 'R59_B26_VB7_GreenCourts',
    'R59_B25_TensileCanopy', 'R59_B25_WhiteMasts', 'R59_B25_WestStands_Tiers',
    'R59_B25_SouthCurveStand', 'R59_B25_FieldSandZones', 'R59_SMG_SignText',
    'R59_StadiumEast_SingleRoad', 'R59_Yifan_DetailedTruss',
    'R59_Yifan_PyramidGlass', 'R59_Yifan_FlatCourtyard', 'R59_Yifan_ParkingLines',
    'R59_Dining1_TreePitCurbs', 'R59_Dining1_SkylightGlass', 'R59_Dining1_IslandGrass',
    'R59_B28_SkylightGlass', 'R59_B30_GableWalls',
    'R59_YDorm_CircularPenthouses', 'R59_Z16_FencePickets', 'R59_Dorm14_Canopies',
  ]) {
    patch.add(boxMesh(nm, nm + '_Mat', 0, 1, 0, 1, 0, 1));
  }

  installR59(root, patch);
  assert.equal(root.userData.r59, true);
  assert.equal(root.userData.r59SwappedCars, 1);
  assert.equal(root.getObjectByName('PH9_RealCar_051_suv90'), undefined);
  assert.ok(root.getObjectByName('PH9_RealCar_051_suv90_Fixed'));
  for (const gone of ['R13_A07_UndividedAsphalt', 'R15_Qinhu_SE_CheckerPlaza', 'SMG_SignText_Mesh', 'R30_Lawn', 'R42_Wood']) {
    assert.equal(root.getObjectByName(gone), undefined, `${gone} should be removed`);
  }
  assert.ok(root.getObjectByName('B30_Dorms_roof_slope_tan').material.color.r < 0.06);
  assert.ok(root.getObjectByName('Z5_Dorm_14').material.color.r > 0.65);

  // Idempotency
  const beforeCount = root.children.length;
  installR59(root, patch);
  assert.equal(root.children.length, beforeCount);
});

test('r59SurfaceFinish configures soccer turf, stadium steps, standing-seam metal, dining pavers, and dark B30 roofs', () => {
  const mTurf = new THREE.MeshStandardMaterial({ name: 'R46_GrassLight' });
  const mStand = new THREE.MeshStandardMaterial({ name: 'B25_ConcreteStand' });
  const mRoof = new THREE.MeshStandardMaterial({ name: 'R24_BrightRoof' });
  const mDin = new THREE.MeshStandardMaterial({ name: 'R42_Dining' });
  const mB30 = new THREE.MeshStandardMaterial({ name: 'B30_RoofBitumen' });
  for (const m of [mTurf, mStand, mRoof, mDin, mB30]) r59SurfaceFinish(m);
  assert.equal(mTurf.customProgramCacheKey(), 'r59SoccerTurf');
  assert.equal(mStand.customProgramCacheKey(), 'r59StadiumStand');
  assert.equal(mRoof.customProgramCacheKey(), 'r59StandingSeam');
  assert.equal(mDin.customProgramCacheKey(), 'r59DiningPaver04');
  assert.ok(mB30.color.r < 0.06);
});

test('clearR59Trees clears Z10/Z12/Z14/Z15/Z16 offending flora and appends valid 6-tuple R59 flora', () => {
  const flora = {
    hedge: [[400, 0, -7.2, 1.0, 0.8, 0], [10, 0, 10, 1.0, 0.8, 0]],
    ball_shrub: [[825, 0, -115, 0.9, 0.9, 0], [585, 0, -10, 0.9, 0.9, 0]],
    elm: [[1000, 0, -249.1, 4.0, 10.0, 0], [923.8, 0, 22.4, 5.0, 11.0, 0], [50, 0, 50, 4.0, 10.0, 0]],
    poplar: [],
    maple: [],
    ginkgo: [],
    pine: [],
  };
  clearR59Trees(flora);
  assert.equal(flora.hedge.length, 1);
  assert.equal(flora.ball_shrub.length, 0);
  assert.ok(!flora.elm.some(([x, , z]) => Math.hypot(x - 1000, z + 249.1) < 1));
  assert.ok(!flora.elm.some(([x, , z]) => Math.hypot(x - 923.8, z - 22.4) < 1));
  assert.ok(flora.poplar.length >= 300, `expected >=300 R59 poplars, got ${flora.poplar.length}`);
  for (const [sp, list] of Object.entries(flora)) {
    for (const row of list) {
      assert.equal(row.length, 6, `${sp} must use 6-element tuples`);
      for (const v of row) assert.ok(Number.isFinite(v), `${sp} tuple must be finite`);
    }
  }
});
