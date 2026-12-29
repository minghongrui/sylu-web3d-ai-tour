import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardMaterial, ShaderLib } from 'three';
import { readFileSync } from 'node:fs';
import { installR57, r57SurfaceFinish, clearR57Trees } from '../src/scene/r57Repairs.js';

function makeQuadMesh(name, matName, pts) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pts.flat()), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new MeshStandardMaterial();
  m.name = matName;
  const mesh = new Mesh(g, m);
  mesh.name = name;
  return mesh;
}

test('R57 GLB is valid, <100MB, and installR57 is complete and idempotent', () => {
  const b = readFileSync('public/models/repair_r57.glb');
  assert.equal(b.readUInt32LE(8), b.length);
  assert.ok(b.length < 100 * 1024 * 1024);
  const gltf = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));

  const root = new Group();
  const patch = new Group();
  for (const n of gltf.nodes) {
    if (n.mesh != null) {
      const m = new Mesh(new BufferGeometry(), new MeshStandardMaterial());
      m.name = n.name;
      m.material.name = n.name;
      patch.add(m);
    }
  }

  const halo = makeQuadMesh('R11W2_B10_HaloRing_0', 'R11W2_B10_HaloSilver', [[-80,20,-260],[-70,20,-260],[-70,20,-270],[-80,20,-270]]);
  const haloBatch = makeQuadMesh('Batch_R11W2_B10_HaloSilver_0', 'R11W2_B10_HaloSilver', [[-80,19.7,-260],[-70,19.7,-260],[-70,19.7,-270],[-80,19.7,-270]]);
  const nickel = makeQuadMesh('R27_B21_Nickel', 'R27_Nickel', [[-170,13.4,-100],[-140,13.4,-100],[-140,13.4,-90],[-170,13.4,-90]]);
  const wings = makeQuadMesh('Z3R2_J6_SweptWings', 'B04_J6_SilverAlum', [[-175,6,190],[-170,6,190],[-170,7,195],[-175,7,195]]);
  const ac = makeQuadMesh('B12_AC_SE_0_Box', 'B12_AC', [[-60,2,-110],[-59,2,-110],[-59,3,-110],[-60,3,-110]]);
  const lan = makeQuadMesh('Portal_South_History_LanternGl_10.4', 'CM_Glass.002', [[10,25,50],[15,25,50],[15,28,50],[10,28,50]]);
  const ng = makeQuadMesh('NG_MonTrap', 'Mat_V20_NGChampagneStone', [[-5,1,-329],[5,1,-329],[5,2,-329],[-5,2,-329]]);
  root.add(halo, haloBatch, nickel, wings, ac, lan, ng);

  // Incomplete patch aborts safely
  const saucer = patch.getObjectByName('R57_Lib_DomeSaucerCanopy');
  patch.remove(saucer);
  installR57(root, patch);
  assert.equal(halo.parent, root);
  assert.equal(root.userData.r57, undefined);

  // Complete patch installs cleanly and is idempotent
  patch.add(saucer);
  installR57(root, patch);
  installR57(root, patch);
  assert.equal(root.userData.r57, true);
  assert.equal(halo.parent, null);
  assert.equal(nickel.parent, null);
  assert.equal(wings.parent, null);
  assert.equal(ac.parent, null);
  assert.equal(lan.parent, null);
  assert.ok(ng.material.color.r > 0.20 && ng.material.color.b < 0.08);
});

test('r57SurfaceFinish fixes roof checkerboards, split bricks, and extra lawns', () => {
  for (const name of ['B13_WeatheredBitumenRoof', 'B14_WeatheredRoof', 'MergedTex_31', 'B10_WarmGraySplitBrick', 'B12_RedBrickMasonry', 'R30_Lawn', 'V19_CommunityLawn']) {
    const m = new MeshStandardMaterial();
    m.name = name;
    r57SurfaceFinish(m);
    assert.equal(m.userData.r57Surf, true);
    assert.equal(m.userData.campusFinish, true);
    const shader = { ...ShaderLib.standard };
    m.onBeforeCompile(shader);
    assert.match(shader.vertexShader, /modelMatrix/);
  }
});

test('clearR57Trees removes floating pergola shrubs & blocking trees and adds ginkgos/median shrubs idempotently', () => {
  const data = {
    ball_shrub: [[-380, 3.8, -225, 0.8, 1.0, 0], [50, 0.0, 50, 0.8, 1.0, 0]],
    poplar: [[-272.84, 0, 54.10, 2.2, 10, 0], [100, 0, 100, 2.2, 10, 0]],
    maple: [[200, 0, 200, 2.0, 8, 0]],
  };
  clearR57Trees(data);
  const countAfter1 = { shrub: data.ball_shrub.length, ginkgo: data.ginkgo.length };
  clearR57Trees(data);
  assert.equal(data.ball_shrub.length, countAfter1.shrub);
  assert.equal(data.ginkgo.length, countAfter1.ginkgo);
  assert.deepEqual(data.poplar, [[100, 0, 100, 2.2, 10, 0]]);
  assert.ok(data.ginkgo.length === 20);
  assert.ok(data.ball_shrub.length === 12);
});
