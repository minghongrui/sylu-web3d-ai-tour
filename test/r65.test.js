import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { installR65, r65SurfaceFinish, clearR65Trees } from '../src/scene/r65Repairs.js';

function makePatch() {
  const g = new THREE.Group();
  for (const nm of [
    'R65_Z25_Xuezi_TrueWingWindows',
    'R65_Z14_Dining1_WeatheredSBSRoof',
    'R65_Z16_DormBrickPlaza_ClearRoad',
    'R65_Z16_G1501_BoxGirderEast',
    'R65_Z17_Changqing_Full4RailBarrier',
    'R65_Z22_BaitabaoBridge_MetalRailing',
    'R65_Z26_MasterGroundC_GapFill',
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ name: nm }));
    m.name = nm;
    g.add(m);
  }
  return g;
}

test('installR65 removes ghost fonts, floating Xuezi windows, blocking N3 wall, seats G1501 cars & lifts B13 bands', () => {
  const root = new THREE.Group();
  for (const nm of [
    'V17_East2F_Club', 'V17_East2F_Net', 'R61_Xuezi_SouthEastWindows',
    'V26_N3_CreamCompoundWall', 'R64_Z16_DormBrickPlaza', 'R64_Z17_Changqing_4RailBarrier',
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
    m.name = nm;
    root.add(m);
  }
  const bands = new THREE.Mesh(new THREE.BoxGeometry(10, 0.1, 10), new THREE.MeshStandardMaterial());
  bands.name = 'Batch_B13_PlazaGrayBand_0';
  root.add(bands);

  const gcar = new THREE.Mesh(new THREE.BoxGeometry(2, 1.5, 4.5), new THREE.MeshStandardMaterial());
  gcar.name = 'R5_G1501_Traffic_02';
  gcar.position.y = 9.36;
  root.add(gcar);

  installR65(root, makePatch());
  assert.equal(root.userData.r65, true);
  assert.equal(root.getObjectByName('V17_East2F_Net'), undefined);
  assert.equal(root.getObjectByName('R61_Xuezi_SouthEastWindows'), undefined);
  assert.equal(root.getObjectByName('V26_N3_CreamCompoundWall'), undefined);
  assert.ok(bands.position.y > 0.026);
  assert.ok(Math.abs(gcar.position.y - 9.28) < 0.005);
  assert.ok(root.getObjectByName('R65_Z16_G1501_BoxGirderEast'));
});

test('r65SurfaceFinish locks campusFinish=true on warm granite, WM limestone, B12 salmon canopy & ZXT steps', () => {
  for (const mn of ['R63_B13_WarmGraniteMat', 'R60_B12_CanopyBlushStone', 'R14_WM_GraniteDrum', 'ZXT_StepGranite']) {
    const mat = new THREE.MeshStandardMaterial({ name: mn, color: 0xffffff });
    r65SurfaceFinish(mat);
    assert.equal(mat.userData.campusFinish, true, `${mn} must lock campusFinish`);
    assert.ok(mat.color.r > mat.color.b + 0.15, `${mn} must be distinctly warm`);
  }
  const flag = new THREE.MeshStandardMaterial({ name: 'MatBanner_banner_blue_flag', color: 0x0044ff });
  r65SurfaceFinish(flag);
  assert.ok(flag.color.r > 0.55 && flag.color.b < 0.2);
});

test('clearR65Trees converts true WM |Y| in [12,26] & LibSouth [-70,-53] hedges, drops Z24 road tree & adds G1501 east shelterbelt', () => {
  const flora = {
    poplar: [[1372.35, 0, -315.60, 4.0, 12.0, 0]], // Z24 PH9_Tree_0547 -> drop!
    hedge: [
      [69.5, 0, -20.5, 2.0, 1.2, 0], // True WM hedge at X=69.5, Y=20.5 -> ball_shrub!
      [0.0, 0, 55.6, 2.0, 1.2, 0],   // LibSouth hedge at Y=-55.6 -> ball_shrub!
    ],
    ball_shrub: [],
  };
  clearR65Trees(flora);
  assert.ok(!flora.poplar.some(([x]) => Math.abs(x - 1372.35) < 0.1));
  assert.equal(flora.hedge.length, 0);
  assert.equal(flora.ball_shrub.length, 2);
  assert.ok(flora.poplar.length >= 40);
});
