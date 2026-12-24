import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group, Mesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { applyR28Cleanup, R28_Y_OFFSETS } from '../src/scene/r28Cleanup.js';
import { installR29Ground, R29_BATCHES, R29_RETIRED } from '../src/scene/r29Ground.js';

function model(name) {
  const bytes = readFileSync(new URL('../public/models/' + name + '.glb', import.meta.url));
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  return { bytes, ...JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12))) };
}

function namedMeshes(asset, names) {
  const root = new Group();
  for (const name of names) {
    assert.ok(asset.nodes.some(n => n.name === name && n.mesh != null), name);
    root.add(Object.assign(new Mesh(), { name }));
  }
  return root;
}

test('R29 replaces complete batches only after both patches validate and preserves R28 roof offsets', async () => {
  const base = model('sylu_campus_1to1');
  const batches = R29_BATCHES.map(m => 'Batch_' + m + '_0');
  const roof = Object.keys(R28_Y_OFFSETS).slice(0, 4);
  const root = namedMeshes(base, [...batches, 'Z7R1_Baitabao_RiverWater', 'Z7R1_Fumin_BikeLane', 'R5_UrbanCourtyards', ...R29_RETIRED, ...roof, 'R7_C04_CleanTreePitsAndStakes']);
  applyR28Cleanup(root);
  const { bytes } = model('roads_r40');
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  const west = model('west_r40');
  scene.add((await new GLTFLoader().parseAsync(Uint8Array.from(west.bytes).buffer, '')).scene);
  const original = root.getObjectByName(batches[0]).geometry;
  assert.throws(() => installR29Ground(root, scene, new Group()), /incomplete/);
  assert.equal(root.getObjectByName(batches[0]).geometry, original);
  for (const name of R29_RETIRED) assert.ok(root.getObjectByName(name));
  const detail = model('residence_r29');
  installR29Ground(root, scene, namedMeshes(detail, detail.nodes.map(n => n.name)));
  assert.equal(root.getObjectByName('R29Web_R29_Walk').geometry, scene.getObjectByName('R29Web_R29_Walk').geometry);
  for (const name of R29_RETIRED) assert.equal(root.getObjectByName(name), undefined);
  for (const name of roof) assert.equal(root.getObjectByName(name).position.y, R28_Y_OFFSETS[name]);
  assert.ok(root.getObjectByName('R7_C04_CleanTreePitsAndStakes'));
  for (const [i, name] of batches.entries()) {
    assert.equal(root.getObjectByName(name).geometry, scene.getObjectByName('R29Web_' + R29_BATCHES[i]).geometry);
  }
});

test('R29 exports distinct colors and physically separates stripes from the court', () => {
  const detail = model('residence_r29');
  const ranges = {};
  for (const node of detail.nodes) {
    const p = detail.meshes[node.mesh].primitives[0];
    const a = detail.accessors[p.attributes.POSITION];
    ranges[node.name] = [a.min[1], a.max[1]];
    assert.ok(detail.materials[p.material].pbrMetallicRoughness.baseColorFactor.some(c => c < 1));
  }
  const top = ranges.R29Web_R29_Plaza[1];
  const stripe = ranges.R29Web_R29_Stripe;
  assert.ok(stripe[0] > top && stripe[1] - top > 0.024);
});
