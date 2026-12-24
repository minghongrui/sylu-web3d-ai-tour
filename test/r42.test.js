import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Mesh, BufferAttribute } from 'three';
import { dormFinish } from '../src/scene/r42Route.js';

function readModel(name) {
  const b = readFileSync(new URL('../public/models/' + name + '.glb', import.meta.url));
  assert.equal(b.readUInt32LE(8), b.length);
  return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
}


const route = readModel('route_r42');
test('R42 apron meets dorm 10 and leaves through traffic clear', () => {
  const bounds = name => {
    const node = route.nodes.find(n => n.name === name);
    return route.accessors[route.meshes[node.mesh].primitives[0].attributes.POSITION];
  };
  assert.ok(bounds('R42_Sidewalk').max[1] > .138);
  const { min, max } = bounds('R42_Approach');
  assert.ok(Math.abs(max[2] + 138.1) < .06 && min[2] < -151.4);
  assert.ok(min[0] < 993 && max[0] > 1000);
  for (const k of ['CycleBay', 'Wheel', 'Cycle']) assert.ok(bounds('R42_' + k).max[2] < -139);
  assert.equal(route.nodes.filter(n => n.name.startsWith('Swap42_')).length, 10);
});

test('R42 isolates dorm 10 faces in the transformed residence batch', () => {
  const mesh = new Mesh();
  mesh.position.set(1099, 0, -190);
  mesh.scale.set(1.1, 1, 1.02);
  mesh.geometry.setAttribute('position', new BufferAttribute(new Float32Array([
    -93,0,36, -92,0,36, -93,1,36, -93,0,80, -92,0,80, -93,1,80
  ]), 3));
  const old = mesh.material;
  dormFinish(mesh, 0xf9e9b4)();
  assert.deepEqual([...mesh.geometry.index.array], [3,4,5,0,1,2]);
  assert.equal(mesh.material[0], old);
  assert.equal(mesh.geometry.groups[1].start, 3);
});
