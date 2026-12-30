import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { installR60, r60SurfaceFinish, clearR60Trees } from '../src/scene/r60Repairs.js';

function boxMesh(name, matName, x0, x1, y0, y1, z0, z1) {
  const geo = new THREE.BoxGeometry(x1 - x0, z1 - z0, y1 - y0);
  geo.translate(0.5 * (x0 + x1), 0.5 * (z0 + z1), -0.5 * (y0 + y1));
  const mat = new THREE.MeshStandardMaterial({ name: matName });
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  return m;
}

test('R60 GLB exists, is lean (<10MB), and installR60 syncs Part 0 + Z17-Z21 repairs', () => {
  const p = resolve('public/models/repair_r60.glb');
  assert.ok(existsSync(p), 'repair_r60.glb must exist');
  const sz = statSync(p).size;
  assert.ok(sz > 100000 && sz < 10 * 1024 * 1024, `unexpected repair_r60.glb size: ${sz}`);

  const root = new THREE.Group();
  root.add(boxMesh('R58_Pergola_VineClusters', 'R58_Pergola_BostonIvy', -410, -354, 202, 256, 2.35, 3.65));
  root.add(boxMesh('R58_WP_ExhibitRailings', 'R58_WP_StainlessRail', -202, -159, -184, -155, 0.15, 0.96));
  root.add(boxMesh('R58_B21_TerraceMullions', 'R58_B21_TerraceDarkFrame', -132, -126, 79.4, 79.6, 4.9, 8.9));
  root.add(boxMesh('V27_PetroChina_Columns', 'V27_GalvSteel', -494, -485, 237, 252, 0, 5.6));
  root.add(boxMesh('V17_ABC_Body', 'V17_ABC_BankTeal', -41, -26, 416, 438, 0, 8.8));
  root.add(boxMesh('R46_Pine48', 'R46_Pine48', 1226, 1274, 146, 246, 0, 8.9));
  root.add(boxMesh('Z4_Park_Courts1_C7', 'Z4_Car', 710, 714, 145, 149, 0, 1.5));

  // Mock 10-child SU7 template for #75 C-West sedan placement
  const goodCar = new THREE.Group();
  goodCar.name = 'PH9_RealCar_001_evsedan24';
  for (let i = 0; i < 10; i++) goodCar.add(boxMesh(`c_${i}`, `m_${i}`, 0, 2, 0, 4, 0, 1.5));
  root.add(goodCar);

  const patch = new THREE.Group();
  for (const nm of [
    'R60_Pergola_VineClusters', 'R60_WP_ExhibitRailings', 'R60_B21_TerraceMullions',
    'R60_Z05_CourtyardSouthDrive', 'R60_SG_GraniteBollards', 'R60_ZXT_B_ArcSkylightGlass',
    'R60_FanPlaza_TreePits', 'R60_EastGate_GlassCanopy', 'R60_EastGate_CurvedPlaza',
    'R60_Changqing_OverpassDeck', 'R60_Petro_CanopyAndOffice', 'R60_FuminBridge_Pickets',
    'R60_Z20_Langtoushan_Body', 'R60_Z20_HQNorth_18Signs',
    'R60_Z21_PodiumShopSigns', 'R60_Z21_HuiquanStreetSigns',
  ]) {
    patch.add(boxMesh(nm, nm + '_Mat', 0, 1, 0, 1, 0, 1));
  }

  installR60(root, patch);
  assert.equal(root.userData.r60, true);
  assert.equal(root.userData.r60CWestSedans, 10);
  for (const gone of ['R58_Pergola_VineClusters', 'R58_WP_ExhibitRailings', 'R58_B21_TerraceMullions', 'V27_PetroChina_Columns', 'V17_ABC_Body', 'R46_Pine48', 'Z4_Park_Courts1_C7']) {
    assert.equal(root.getObjectByName(gone), undefined, `${gone} should be removed`);
  }
  assert.ok(root.getObjectByName('R60_ZXT_CWestSedan_09'));

  // Idempotency
  const cnt = root.children.length;
  installR60(root, patch);
  assert.equal(root.children.length, cnt);
});

test('r60SurfaceFinish calibrates brushed stainless, B31 podium/glass, SG signs, and V18 window glare', () => {
  const mSS = new THREE.MeshStandardMaterial({ name: 'B04_StainlessSteel' });
  const mB31Pod = new THREE.MeshStandardMaterial({ name: 'B31_PodiumDarkStone' });
  const mB31G = new THREE.MeshStandardMaterial({ name: 'B31_WindowGlass' });
  const mSG = new THREE.MeshStandardMaterial({ name: 'R58_SG_Sign28m' });
  const mV18 = new THREE.MeshStandardMaterial({ name: 'V18_WindowDarkRecess' });
  for (const m of [mSS, mB31Pod, mB31G, mSG, mV18]) r60SurfaceFinish(m);
  assert.ok(mSS.metalness >= 0.85);
  assert.equal(mB31Pod.customProgramCacheKey(), 'r60B31PodiumStone');
  assert.equal(mB31G.customProgramCacheKey(), 'r60B31WindowGlass');
  assert.ok(mSG.envMapIntensity < 0.3);
  assert.ok(mV18.roughness >= 0.30 && mV18.envMapIntensity <= 0.65);
});

test('clearR60Trees clears Z05 drive, ZXT sprouts, Z17 duplicate east trees, Z19 encroaching trees and appends R60 flora', () => {
  const flora = {
    elm: [[-205, 0, -60, 4, 10, 0], [1304.19, 0, -161.82, 9, 14, 0], [-534.44, 0, 268.53, 11, 14, 0], [50, 0, 50, 4, 10, 0]],
    ball_shrub: [[50, 0, 120, 0.8, 0.8, 0]],
    pine: [],
    willow: [],
  };
  clearR60Trees(flora);
  assert.equal(flora.elm.length, 1);
  assert.equal(flora.ball_shrub.length, 0);
  assert.ok(flora.pine.length >= 9);
  assert.ok(flora.willow.length >= 20);
  for (const list of [flora.pine, flora.willow]) {
    for (const row of list) {
      assert.equal(row.length, 6);
      for (const v of row) assert.ok(Number.isFinite(v));
    }
  }
});
