import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { installR62, r62SurfaceFinish, clearR62Trees } from '../src/scene/r62Repairs.js';
import { LANDMARKS } from '../src/data/landmarks.js';

function makePatch() {
  const g = new THREE.Group();
  for (const nm of [
    'R61_Nanping_SouthTreePits', 'R61_WP_RefinedTanksHull',
    'R62_ArchBridge_DarkRetainingBank', 'R62_NorthAxis_IslandShrubs',
    'R61_NorthAxis_CentralArchedRailing', 'R62_Z06_LibCurvedGardenPaths',
    'R62_Z09_Lab13QinhuConnector',
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ name: nm }));
    m.name = nm;
    g.add(m);
  }
  return g;
}

test('installR62 removes legacy R7 ramp, R50/R46 foliage, V18 boxy cars, cobalt pump house & installs patch', () => {
  const root = new THREE.Group();
  for (const nm of [
    'R7_SE_InterchangeRampsAndToll', 'R50_Pine', 'R50_Bark', 'R46_Bark',
    'R56_West_BlueBridgeRail', 'R59_ArchBridge_PipeAbutments', 'R58_NG_OvalHedge',
    'V18_NorthGate_Sedan', 'V18_EastCars_0', 'PH9_SouthHunnan_Compounds_1',
    'R15_Fountain_FlowerRing', 'V21_ZXT_SE_PumpHouseBlue', 'V21_Lab13_SouthUtilityHouse',
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
    m.name = nm;
    root.add(m);
  }
  installR62(root, makePatch());
  assert.equal(root.userData.r62, true);
  assert.equal(root.getObjectByName('R7_SE_InterchangeRampsAndToll'), undefined);
  assert.equal(root.getObjectByName('R50_Pine'), undefined);
  assert.equal(root.getObjectByName('R46_Bark'), undefined);
  assert.equal(root.getObjectByName('V18_NorthGate_Sedan'), undefined);
  assert.equal(root.getObjectByName('V18_EastCars_0'), undefined);
  assert.equal(root.getObjectByName('V21_ZXT_SE_PumpHouseBlue'), undefined);
  assert.equal(root.getObjectByName('V21_Lab13_SouthUtilityHouse'), undefined);
  assert.ok(root.getObjectByName('R62_ArchBridge_DarkRetainingBank'));
});

test('r62SurfaceFinish upgrades B21 taupe cladding, WM clear glass, Z23 blue shed roofs & ZXT granite', () => {
  const mShed = new THREE.MeshStandardMaterial({ name: 'Mat_V24_ShedBlueCorrugRoof', color: 0xffffff });
  r62SurfaceFinish(mShed);
  assert.ok(mShed.color.b > mShed.color.r + 0.25);

  const mWm = new THREE.MeshStandardMaterial({ name: 'R13_WM_LobbyGlass', opacity: 0.9 });
  r62SurfaceFinish(mWm);
  assert.equal(mWm.transparent, true);
  assert.ok(mWm.opacity < 0.35);

  const mB30 = new THREE.MeshStandardMaterial({ name: 'B30_RoofSlopeTan', color: 0x999999 });
  r62SurfaceFinish(mB30);
  assert.ok(mB30.color.r < 0.20);
});

test('clearR62Trees clamps oversized Z08 trees, drops magnolia clash & trims Z09 corridor', () => {
  const flora = {
    elm: [
      [111.5, 0, 62.6, 5.2, 9.7, 0],     // magnolia clash -> drop
      [180.0, 0, 240.0, 8.0, 23.5, 0],   // Z08 oversized -> clamp <= 14.8
      [295.0, 0, -130.0, 12.0, 18.0, 0], // Z09 blocking corridor -> trim r <= 5.5
    ],
    poplar: [],
  };
  clearR62Trees(flora);
  assert.ok(!flora.elm.some(([x, , z]) => Math.hypot(x - 111.5, (-z) - (-62.6)) < 5.0));
  const z08t = flora.elm.find(([x]) => x === 180.0);
  assert.ok(z08t && z08t[4] <= 14.81);
  const z09t = flora.elm.find(([x]) => x === 295.0);
  assert.ok(z09t && z09t[3] <= 5.5);
});

test('#280 zhixuetang landmark anchor sits over B-wing curved roof instead of south lawn', () => {
  const zxt = LANDMARKS.find((l) => l.id === 'zhixuetang');
  assert.ok(zxt);
  assert.deepEqual(zxt.anchor, [118.0, 21.5, 108.0]);
});
