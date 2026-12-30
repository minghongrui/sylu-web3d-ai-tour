import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { installR61, r61SurfaceFinish, clearR61Trees } from '../src/scene/r61Repairs.js';
import { LANDMARKS } from '../src/data/landmarks.js';

function boxMesh(name, matName, x0, x1, y0, y1, z0, z1) {
  const geo = new THREE.BoxGeometry(x1 - x0, z1 - z0, y1 - y0);
  geo.translate(0.5 * (x0 + x1), 0.5 * (z0 + z1), -0.5 * (y0 + y1));
  const mat = new THREE.MeshStandardMaterial({ name: matName });
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  return m;
}

test('R61 GLB exists, is lean (<12MB), and installR61 syncs Z22-Z26 + R60 polish cleanly', () => {
  const p = resolve('public/models/repair_r61.glb');
  assert.ok(existsSync(p), 'repair_r61.glb must exist');
  const sz = statSync(p).size;
  assert.ok(sz > 80000 && sz < 12 * 1024 * 1024, `unexpected repair_r61.glb size: ${sz}`);

  const root = new THREE.Group();
  root.add(boxMesh('R60_Changqing_OverpassDeck', 'R60_Op', 1278, 1310, 244, 250, 5, 8));
  root.add(boxMesh('R55_Bank', 'R55_B', -30, -25, 410, 415, 4, 6));
  root.add(boxMesh('R50_Leaf', 'R50_Leaf', 1278, 1282, 230, 260, 0, 8));
  root.add(boxMesh('EastInd_0_0', 'MatCity_GrayTower', 1372, 1450, 228, 256, 0, 10.5));
  root.add(boxMesh('R9_REG_EastInterchangeAndFactories', 'SYLU_Asphalt_World', 1285, 1410, -60, 140, 0, 2));

  const patch = new THREE.Group();
  for (const nm of [
    'R61_Nanping_SouthTreePits', 'R61_G1501_BoxGirderUnderside', 'R61_G1501_PierFootingsAndCaps',
    'R61_Z23_FarmlandPatches', 'R61_Z23_RuralPonds',
    'R61_Changqing_GantryTrussAndRails', 'R61_Changqing_BlueCantileverSigns',
    'R61_EastInd_BlueRoofs', 'R61_EastInd_SilverRoofs',
    'R61_Xuezi_CommercialSigns', 'R61_YoupinTiandi_AxisSigns', 'R61_NorthAxis_CentralArchedRailing',
  ]) {
    patch.add(boxMesh(nm, nm + '_Mat', 0, 1, 0, 1, 0, 1));
  }

  installR61(root, patch);
  assert.equal(root.userData.r61, true);
  for (const gone of ['R60_Changqing_OverpassDeck', 'R55_Bank', 'R50_Leaf', 'EastInd_0_0', 'R9_REG_EastInterchangeAndFactories']) {
    assert.equal(root.getObjectByName(gone), undefined, `${gone} should be removed`);
  }

  // Idempotency
  const cnt = root.children.length;
  installR61(root, patch);
  assert.equal(root.children.length, cnt);
});

test('r61SurfaceFinish kills SYLU_Outer_CityGround 45-deg Moire and upgrades V27_ConcreteTile & corrugated roofs', () => {
  const mCg = new THREE.MeshStandardMaterial({ name: 'SYLU_Outer_CityGround', map: new THREE.Texture() });
  const mSw = new THREE.MeshStandardMaterial({ name: 'V27_ConcreteTile' });
  const mRb = new THREE.MeshStandardMaterial({ name: 'MatCity_RoofBlue', map: new THREE.Texture() });
  const mRs = new THREE.MeshStandardMaterial({ name: 'MatCity_RoofSilver', map: new THREE.Texture() });
  for (const m of [mCg, mSw, mRb, mRs]) r61SurfaceFinish(m);
  assert.equal(mCg.map, null);
  assert.equal(mCg.customProgramCacheKey(), 'r61OuterCityGroundNoMoire');
  assert.equal(mSw.customProgramCacheKey(), 'r61NanpingSquarePaver');
  assert.ok(mRb.color.b > mRb.color.r * 1.8, 'MatCity_RoofBlue should be steel blue');
  assert.ok(mRs.metalness >= 0.40);
});

test('clearR61Trees clears Z23/Z25 colliding trees and appends Z22/Z26 shelterbelt', () => {
  const flora = {
    elm: [[650, 0, 420, 4, 10, 0], [1374, 0, 2, 4, 10, 0], [0, 0, 0, 4, 10, 0]],
    poplar: [],
  };
  clearR61Trees(flora);
  assert.ok(flora.elm.some(([x, , z]) => x === 0 && z === 0), 'unaffected tree preserved');
  assert.ok(!flora.elm.some(([x, , z]) => x === 1374 && z === 2), 'Z25 sightline blocker removed');
  assert.ok(flora.poplar.length >= 40, 'Z22/Z26 shelterbelt poplars added');
});

test('#165 Z26-010 LANDMARKS anchor heights hug building roofs/plazas instead of floating mid-air', () => {
  const byId = Object.fromEntries(LANDMARKS.map((l) => [l.id, l]));
  assert.ok(byId.zhixuetang.anchor[1] <= 24);
  assert.ok(byId.library_museum.anchor[1] <= 26);
  assert.ok(byId.yifan_hall.anchor[1] <= 24);
  assert.ok(byId.south_gate_motto.anchor[1] <= 6);
});
