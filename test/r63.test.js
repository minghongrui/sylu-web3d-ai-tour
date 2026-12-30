import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { installR63, r63SurfaceFinish, clearR63Trees } from '../src/scene/r63Repairs.js';

function makePatch() {
  const g = new THREE.Group();
  for (const nm of [
    'R59_Yifan_NorthIslandsGrass',
    'R63_Z09_Lab13_AwningPosts',
    'R63_Z10_EastPavilion_WhiteWall',
    'R63_Z11_NEPlaza_GrayTiers',
    'R63_Z12_SharedBikes_Frames',
    'R63_Z13_Yifan_PierCapitals',
    'R63_Z14_Dining1_WestRoofFrame',
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ name: nm }));
    m.name = nm;
    g.add(m);
  }
  return g;
}

test('installR63 replaces superseded Z10-Z14 & R62 closure meshes, drops B28 picnics & dup lamps', () => {
  const root = new THREE.Group();
  for (const nm of [
    'Z4_QinhuEastPavilion', 'B23_NE_PlazaTier_0', 'SMG_SharedBikes', 'SMG_Outer_GranitePlaza',
    'Planter_SW_Curve_Shrub', 'B28_PicnicBench_804.0_-0.7', 'V11_LampPole_016', 'V11_LampHead_016',
    'B13_AC_000_Box', 'R59_Dining1_SkylightFrame',
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
    m.name = nm;
    root.add(m);
  }
  installR63(root, makePatch());
  assert.equal(root.userData.r63, true);
  assert.equal(root.getObjectByName('Z4_QinhuEastPavilion'), undefined);
  assert.equal(root.getObjectByName('SMG_SharedBikes'), undefined);
  assert.equal(root.getObjectByName('B28_PicnicBench_804.0_-0.7'), undefined);
  assert.equal(root.getObjectByName('V11_LampPole_016'), undefined);
  assert.equal(root.getObjectByName('B13_AC_000_Box'), undefined);
  assert.ok(root.getObjectByName('R63_Z09_Lab13_AwningPosts'));
  assert.ok(root.getObjectByName('R63_Z10_EastPavilion_WhiteWall'));
});

test('r63SurfaceFinish calibrates B08/B09 granite, R6_IndBlueRoof, Qinhu water, B26 keys & B28 charcoal bands', () => {
  const mRoof = new THREE.MeshStandardMaterial({ name: 'R6_IndBlueRoof', color: 0xffffff });
  r63SurfaceFinish(mRoof);
  assert.ok(mRoof.color.b > mRoof.color.r + 0.30);

  const mKey = new THREE.MeshStandardMaterial({ name: 'B26_BasketballKey', color: 0xcc3322 });
  r63SurfaceFinish(mKey);
  assert.ok(mKey.color.r < 0.16 && Math.abs(mKey.color.r - mKey.color.b) < 0.03);

  const mBand = new THREE.MeshStandardMaterial({ name: 'V15_RedArchBand', color: 0xff8888 });
  r63SurfaceFinish(mBand);
  assert.ok(mBand.color.r < 0.25);

  const mB08 = new THREE.MeshStandardMaterial({ name: 'B08_GraniteTrim', color: 0xffffff });
  r63SurfaceFinish(mB08);
  assert.ok(mB08.color.r > 0.50 && mB08.color.r < 0.62);
});

test('clearR63Trees purges Z23 farmland trees, clamps Z08 <= 14.4m, converts WM box hedges & keeps ginkgo species', () => {
  const flora = {
    elm: [
      [750.0, 0, 500.0, 5.0, 10.0, 0],   // Blender (750, -500) inside Z23 farmland -> drop!
      [111.9, 0, 54.3, 5.0, 11.0, 0],    // PH9_Tree_0363 magnolia clash -> drop!
      [180.0, 0, 200.0, 7.0, 22.0, 0],   // Z08 oversized -> clamp <= 14.4m!
    ],
    hedge: [
      [-85.0, 0, -75.0, 4.0, 1.2, 0],    // WM front box hedge -> ball_shrub!
    ],
    poplar: [],
    ginkgo: [],
  };
  clearR63Trees(flora);
  assert.ok(!flora.elm.some(([x, , z]) => x === 750.0 && z === 500.0));
  assert.ok(!flora.elm.some(([x, , z]) => Math.hypot(x - 111.9, (-z) - (-54.3)) < 5.0));
  const z08t = flora.elm.find(([x]) => x === 180.0);
  assert.ok(z08t && z08t[4] <= 14.41);
  assert.equal(flora.hedge.length, 0);
  assert.ok(flora.ball_shrub.length >= 1);
  assert.ok(flora.ginkgo.length >= 4);
});
