import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { installR68, r68SurfaceFinish, clearR68Trees } from '../src/scene/r68Repairs.js';

function makePatch() {
  const g = new THREE.Group();
  const names = [
    'R68_LibNorth_DoorFrames',
    'R68_LibNorth_DoorGlass',
    'R68_LibNorth_OpenSpaceTruss',
    'R68_WP_AlignedPads',
    'R68_WP_AlignedRailings',
    'R68_WP_AlignedTanksHull',
    'R68_WP_TrimmedCorridor',
    'R68_Changqing_GantryClearTruss',
    'R68_Changqing_GantryClearHazard',
  ];
  for (const nm of names) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ name: nm }));
    m.name = nm;
    g.add(m);
  }
  return g;
}

test('installR68 cleans Library door, cuts X=943.97 lamp, aligns Weapon Plaza & clears Changqing bike lane while preserving opposite Metro10', () => {
  const root = new THREE.Group();

  // Superseded meshes that must be removed
  for (const nm of [
    'R67_LibNorth_SpaceTruss',
    'R44_Pane',
    'R44_Transom',
    'R57_WP_ExhibitsPads',
    'R60_WP_ExhibitRailings',
    'R60_WP_CenterCorridor',
    'R61_Changqing_GantryTrussAndRails',
    'R61_Changqing_ClearanceHazard',
    'Z3R2_WP_TreePitTree_0',
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
    m.name = nm;
    root.add(m);
  }

  // Last road-blocking V18 lamp at Bl (943.97, 89.58) -> Three (943.97, 3.2, -89.58)
  const lampPole = new THREE.Mesh(new THREE.BoxGeometry(0.2, 6.4, 0.2), new THREE.MeshStandardMaterial());
  lampPole.name = 'Batch_V18_LampPoleCleanWhite_0';
  lampPole.position.set(943.97, 3.2, -89.58);
  root.add(lampPole);
  const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.6, 0.4), new THREE.MeshStandardMaterial());
  lampHead.name = 'Batch_V18_LampFrostedGlow_0';
  lampHead.position.set(943.97, 6.5, -89.58);
  root.add(lampHead);

  // Opposite-side Metro10 at (1315, 304) MUST remain completely untouched
  const metroOpp = new THREE.Mesh(new THREE.BoxGeometry(8, 5, 16), new THREE.MeshStandardMaterial());
  metroOpp.name = 'Z7F_Metro10_SweepingArchRoof';
  metroOpp.position.set(1315, 2.5, -304);
  root.add(metroOpp);

  // West-side Changqing RigidLamp in bike lane at Bl (1278.9, 234.0) -> shifted +1.95m to X=1280.85
  const rigidLamp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 9.0, 0.4), new THREE.MeshStandardMaterial());
  rigidLamp.name = 'Z7R1_Changqing_RigidLamps_Bases';
  rigidLamp.position.set(1278.9, 0.2, -234.0);
  root.add(rigidLamp);

  // R50_Ivory orphaned trunk stump at Bl (1280.73, 240, 0.8) -> cut; Exit C fascia at Bl (1271, 355, 4.5) -> kept!
  const ivoryStump = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.1, 0.2), new THREE.MeshStandardMaterial());
  ivoryStump.name = 'R50_Ivory';
  ivoryStump.position.set(1280.73, 0.8, -240.0);
  root.add(ivoryStump);

  // Library grand stair handrail at Y=58.0 (Z=2.5) MUST SURVIVE while doorway silver at Y=54.3 (Z=5.0) is cut
  const stairRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.0, 4.0), new THREE.MeshStandardMaterial());
  stairRail.name = 'R44_Silver';
  stairRail.position.set(3.0, 2.5, -58.0);
  root.add(stairRail);
  const doorBar = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.2, 0.1), new THREE.MeshStandardMaterial());
  doorBar.name = 'R44_Silver';
  doorBar.position.set(0.0, 5.0, -54.3);
  root.add(doorBar);

  installR68(root, makePatch());
  assert.equal(root.userData.r68, true);
  assert.equal(root.getObjectByName('Batch_V18_LampPoleCleanWhite_0'), undefined);
  assert.equal(root.getObjectByName('Batch_V18_LampFrostedGlow_0'), undefined);
  assert.equal(root.getObjectByName('R60_WP_CenterCorridor'), undefined);
  assert.equal(root.getObjectByName('R61_Changqing_ClearanceHazard'), undefined);
  assert.equal(root.getObjectByName('Z3R2_WP_TreePitTree_0'), undefined);
  assert.equal(root.getObjectByName('R50_Ivory'), undefined);
  assert.ok(root.getObjectByName('Z7F_Metro10_SweepingArchRoof'), 'Opposite Metro10 preserved');
  assert.equal(stairRail.parent, root, 'Stair handrail preserved');
  assert.equal(doorBar.parent, null, 'Doorway colliding bar cut');

  // Verify rigidLamp vertices shifted +1.95m into median planter X~1280.85
  const box = new THREE.Box3().setFromObject(rigidLamp);
  const cx = 0.5 * (box.min.x + box.max.x);
  assert.ok(Math.abs(cx - 1280.85) < 0.05, `Expected rigid lamp shifted to ~1280.85, got ${cx}`);
});

test('r68SurfaceFinish locks brushed stainless, clear door glass & matte tank armor', () => {
  const ss = new THREE.MeshStandardMaterial({ name: 'R68_LibDoor_StainlessFrame', color: 0xffffff });
  r68SurfaceFinish(ss);
  assert.equal(ss.userData.lockEnvMap, true);
  assert.ok(ss.metalness >= 0.7);

  const olive = new THREE.MeshStandardMaterial({ name: 'R68_WP_TankOlive', color: 0xffffff });
  r68SurfaceFinish(olive);
  assert.ok(olive.color.g > olive.color.r && olive.color.g > olive.color.b);
});

test('clearR68Trees relocates 7 Weapon Plaza ginkgos & restores East Gate -> Metro C trees and shrubs', () => {
  const flora = {
    ginkgo: [
      [-198, 0, 198, 2.2, 8.8, 0], // Bl (-198, -198) -> (-190, -178) => Three z=178
      [-208, 0, 188, 2.2, 9.0, 0], // Bl (-208, -188) -> (-202, -172) => Three z=172
      [-208, 0, 198, 2.1, 8.4, 0], // Bl (-208, -198) -> (-206, -158) => Three z=158
      [-190, 0, 204, 2.3, 9.3, 0], // Bl (-190, -204) -> (-186, -194) => Three z=194
      [-184, 0, 162, 2.3, 9.2, 1.1],
      [-198, 0, 176, 2.4, 9.4, 0.4],
      [-166, 0, 206, 2.1, 8.6, 3.2],
      [-185, 0, 162, 2, 8, 0],
    ],
    elm: [[-184, 0, 162, 2, 8, 0]],
    ball_shrub: [],
  };
  clearR68Trees(flora);
  assert.deepEqual(flora.ginkgo.map(([x, , z]) => [x, z]), [
    [-190, 178],
    [-202, 172],
    [-206, 158],
    [-186, 194],
    [-188, 158], [-195, 174], [-169, 203], [-185, 162],
  ]);
  assert.deepEqual(flora.elm[0], [-184, 0, 162, 2, 8, 0]);
  const first = structuredClone(flora.ginkgo);
  clearR68Trees(flora);
  assert.deepEqual(flora.ginkgo, first);
  assert.ok(flora.elm.some(([x, , z]) => Math.abs(x - 1280.8) < 0.2 && Math.abs(-z - 294.5) < 1.0));
  assert.ok(flora.ball_shrub.length >= 90);
});

test('remove baked T34 markings only within turret, keeping unrelated paint and 008', () => {
  const root = new THREE.Group();
  for (const name of ['Batch_B04_WhiteSteelPaint_0', 'Batch_B04_StarGold_0', 'R58_T34_008_TurretSkin']) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([
      -191.1,2.5,188.5, -191.2,2.7,188.5, -191.2,2.6,188.4,
      -192,1,188, -192,1.1,188, -192,1,188.1,
      -180,2.5,186, -180,2.6,186, -180,2.5,186.1,
    ],3));
    const obj = new THREE.Mesh(geometry);
    obj.name = name;
    root.add(obj);
  }
  installR68(root, makePatch());
  for (const name of ['Batch_B04_WhiteSteelPaint_0', 'Batch_B04_StarGold_0']) {
    assert.deepEqual([...root.getObjectByName(name).geometry.index.array], [3,4,5,6,7,8]);
  }
  assert.equal(root.getObjectByName('R58_T34_008_TurretSkin').geometry.index, null);
});
