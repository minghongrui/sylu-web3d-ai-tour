import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardMaterial, ShaderLib } from 'three';
import { readFileSync } from 'node:fs';
import { installR56, b15Finish, clearR56Trees } from '../src/scene/r56Repairs.js';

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

test('R56 GLB is valid, <100MB, and installR56 is complete and idempotent', () => {
  const b = readFileSync('public/models/repair_r56.glb');
  assert.equal(b.readUInt32LE(8), b.length);
  assert.ok(b.length < 100 * 1024 * 1024);
  const gltf = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));

  const root = new Group();
  const patch = new Group();
  for (const n of gltf.nodes) {
    if (n.mesh != null) {
      const m = new Mesh(new BufferGeometry(), new MeshStandardMaterial());
      m.name = n.name;
      m.material.name = n.name.startsWith('R5_UrbanSkyline') ? 'PH9_HunnanCity_WarmBeige' : n.name;
      patch.add(m);
    }
  }

  const pylons = makeQuadMesh('V27_South1Gate_GranitePylons', 'V27_ChampagneStone', [[494,0,-180],[495,0,-180],[495,4,-180],[494,4,-180]]);
  const brown = makeQuadMesh('Z7R1_Fumin_BrownTower_Body', 'Z7R1_FuminBrownTower', [[-590,0,100],[-560,0,100],[-560,50,100],[-590,50,100]]);
  const oldRiver = makeQuadMesh('R55_River', 'Z7R1_BaitabaoWater', [[0,0,600],[10,0,600],[10,0,610],[0,0,610]]);
  const oldBank = makeQuadMesh('R55_Bank', 'R55_Bank', [[0,0,600],[10,0,600],[10,0,610],[0,0,610]]);
  const yifan = makeQuadMesh('R22Web_R22_Zinc', 'R22_Zinc', [[511,9,0],[513,9,0],[513,12,0],[511,12,0]]);
  const sign = makeQuadMesh('R27Web_Z6_B28_TitleCharcoal', 'Z6_B28_TitleCharcoal', [[813,7.964,-76],[819,7.964,-76],[819,8.909,-76],[813,8.909,-76]]);
  const oldSky = makeQuadMesh('R5_UrbanSkyline_1', 'PH9_HunnanCity_WarmBeige', [[0,0,0],[1,0,0],[1,1,0],[0,1,0]]);
  root.add(pylons, brown, oldRiver, oldBank, yifan, sign, oldSky);

  // Incomplete patch should abort cleanly without removing root objects
  const riverObj = patch.getObjectByName('R56_River');
  patch.remove(riverObj);
  installR56(root, patch);
  assert.equal(pylons.parent, root);
  assert.equal(root.userData.r56, undefined);

  // Complete patch installs cleanly and is idempotent
  patch.add(riverObj);
  installR56(root, patch);
  installR56(root, patch);
  assert.equal(root.userData.r56, true);
  assert.equal(pylons.parent, null);
  assert.equal(brown.parent, null);
  assert.equal(oldRiver.parent, null);
  assert.equal(oldBank.parent, null);
  assert.equal(oldSky.parent, null);
  assert.ok(yifan.material.color.r < 0.15);
  assert.equal(yifan.material.userData.campusFinish, true);
  assert.ok(sign.geometry.boundingBox.min.y > 8.45);
  assert.ok(sign.geometry.boundingBox.max.y < 9.18);
  assert.equal(patch.getObjectByName('R56_River').material.name, 'Z7R1_BaitabaoWater');
  assert.equal(patch.getObjectByName('R56_Bank').material.name, 'Z7R1_RoadsideGrass');
});

test('b15Finish applies world-space masonry, granite, and roof shaders and blocks finish.json overwrite', () => {
  for (const name of ['B15_CharcoalSplitBrick', 'B15_SlateSplitBrick', 'B15_RusticatedGranite', 'B15_WeatheredRoof', 'B15_SWLabRoof']) {
    const m = new MeshStandardMaterial();
    m.name = name;
    b15Finish(m);
    assert.equal(m.userData.b15R56, true);
    assert.equal(m.userData.campusFinish, true);
    const shader = { ...ShaderLib.standard };
    m.onBeforeCompile(shader);
    assert.match(shader.vertexShader, /modelMatrix/);
  }
  const other = new MeshStandardMaterial();
  other.name = 'UnrelatedMat';
  b15Finish(other);
  assert.equal(other.userData.b15R56, undefined);
});

test('clearR56Trees removes corridor conflicts and preserves distant specimens', () => {
  const data = {
    poplar: [[-112.87, 0, 552.98], [-112.87, 0, 560.0]],
    elm: [[53.64, 0, 683.08], [100.0, 0, 100.0]],
  };
  clearR56Trees(data);
  clearR56Trees(data);
  assert.deepEqual(data.poplar, [[-112.87, 0, 560.0]]);
  assert.deepEqual(data.elm, [[100.0, 0, 100.0]]);
});
