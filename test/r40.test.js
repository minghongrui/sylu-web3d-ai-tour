import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group, Mesh } from 'three';
import { installPerimeter } from '../src/scene/r40Perimeter.js';

function read(name) {
  const bytes = readFileSync(new URL('../public/models/' + name + '.glb', import.meta.url));
  assert.equal(bytes.length, bytes.readUInt32LE(8));
  return JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
}

test('R40 validates all road batches before moving north block exactly once', () => {
  const root = new Group(), patch = new Group();
  const base = read('sylu_campus_1to1'), edge = read('edge_r40');
  for (const {name} of base.nodes) root.add(Object.assign(new Mesh(), {name}));
  const block = root.getObjectByName('Z1_NorthGate_EastBldg');
  assert.throws(() => installPerimeter(root, patch), /mismatch/);
  assert.equal(block.position.z, 0);
  for (const {name,mesh} of edge.nodes) {
    if (mesh == null) continue;
    const primitive = edge.meshes[mesh].primitives[0];
    const pos = edge.accessors[primitive.attributes.POSITION];
    assert.ok(pos.count > 0);
    if (name.endsWith('R13_Hosp_RoadLine')) assert.ok(pos.max[0] < 0);
    const obj = new Mesh();
    obj.name = name;
    obj.geometry.setAttribute('position', pos);
    patch.add(obj);
  }
  installPerimeter(root, patch);
  installPerimeter(root, patch);
  assert.equal(block.position.z, 9.75);
  const roads = read('roads_r40');
  const hospital = roads.nodes.find(n => n.name === 'R29Web_R13_Hosp_DarkAsphalt');
  const p = roads.meshes[hospital.mesh].primitives[0];
  assert.ok(roads.accessors[p.attributes.POSITION].max[0] < 0);
});
