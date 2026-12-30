import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { installR64, r64SurfaceFinish, clearR64Trees } from '../src/scene/r64Repairs.js';

function makePatch() {
  const g = new THREE.Group();
  for (const nm of [
    'R64_Z13_YifanIslands_LushGrass',
    'R64_Z23_ShedBlueRoofs',
    'R64_Z06_WM_TruePorticoCapitals',
    'R64_Z11_NEPlaza_SolidGrayTiers',
    'R64_Z14_Dining1_SBSRoof',
    'R64_Z17_Changqing_4RailBarrier',
    'R64_Z22_BaitabaoBridge_OpenParapet',
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ name: nm }));
    m.name = nm;
    g.add(m);
  }
  return g;
}

test('installR64 replaces R63 reworks + Z15-Z22 objects, lifts B13_CourtyardPlaza & installs patch', () => {
  const root = new THREE.Group();
  for (const nm of [
    'R59_Yifan_NorthIslandsCurb', 'R63_Z06_WM_ColumnBasesCapitals', 'V17_EastStrip_Podium',
    'V24_NEApt_PrecastSepWall', 'Z7F_Changqing_SmoothGuardrail_White', 'NG16_FoodCart_Base',
    'V27_BaitapuBridge_ConcreteBollards', 'R61_Z22_NanpingPoplar_004',
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
    m.name = nm;
    root.add(m);
  }
  const court = new THREE.Mesh(new THREE.BoxGeometry(10, 0.1, 10), new THREE.MeshStandardMaterial());
  court.name = 'B13_CourtyardPlaza';
  root.add(court);

  installR64(root, makePatch());
  assert.equal(root.userData.r64, true);
  assert.equal(root.getObjectByName('R59_Yifan_NorthIslandsCurb'), undefined);
  assert.equal(root.getObjectByName('NG16_FoodCart_Base'), undefined);
  assert.equal(root.getObjectByName('R61_Z22_NanpingPoplar_004'), undefined);
  assert.ok(court.position.y > 0.02);
  assert.ok(root.getObjectByName('R64_Z23_ShedBlueRoofs'));
  assert.ok(root.getObjectByName('R64_Z14_Dining1_SBSRoof'));
});

test('r64SurfaceFinish calibrates B13 warm granite, WM limestone, ZXT steps, EastInd silver roof & V17 podium', () => {
  const mZxt = new THREE.MeshStandardMaterial({ name: 'ZXT_StepGranite', color: 0xffffff });
  r64SurfaceFinish(mZxt);
  assert.ok(mZxt.color.r < 0.52 && mZxt.color.r > mZxt.color.b);

  const mInd = new THREE.MeshStandardMaterial({ name: 'R61_EastInd_RoofSilver', color: 0xffffff });
  r64SurfaceFinish(mInd);
  assert.ok(mInd.color.b > mInd.color.r + 0.18);

  const mWm = new THREE.MeshStandardMaterial({ name: 'Keep_R13_WM_CreamStone', color: 0xffffff });
  r64SurfaceFinish(mWm);
  assert.ok(mWm.color.r > 0.50 && mWm.color.r < 0.62);
});

test('clearR64Trees purges expanded Z23 farmland, converts true WM/LibSouth box hedges & trims B30 edge trees', () => {
  const flora = {
    elm: [
      [1090.0, 0, 260.0, 5.0, 10.0, 0],  // Blender (1090, -260) inside expanded Z23 box -> drop!
      [960.0, 0, -180.0, 8.2, 14.0, 0],  // B30 edge tree -> trim r <= 4.4!
    ],
    hedge: [
      [62.0, 0, 0.0, 3.0, 1.2, 0],       // True WM front X=62, Y=0 -> ball_shrub!
    ],
    ball_shrub: [],
  };
  clearR64Trees(flora);
  assert.ok(!flora.elm.some(([x]) => x === 1090.0));
  const b30 = flora.elm.find(([x]) => x === 960.0);
  assert.ok(b30 && b30[3] <= 4.41);
  assert.equal(flora.hedge.length, 0);
  assert.ok(flora.ball_shrub.length >= 1);
});
