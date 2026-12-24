import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Mesh, Group, BufferAttribute } from 'three';
import { dormFinish, installRoute } from '../src/scene/r42Route.js';

function readModel(name) {
  const b = readFileSync(new URL('../public/models/' + name + '.glb', import.meta.url));
  assert.equal(b.readUInt32LE(8), b.length);
  return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
}


const route = readModel('route_r43');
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
  assert.equal(route.nodes.filter(n => n.name.startsWith('Swap42_')).length, 20);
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

test('R43 avenue infill stops at the junction and matches asphalt height', () => {
  const bounds = key => {
    const n = route.nodes.find(node => node.name === key);
    return route.accessors[route.meshes[n.mesh].primitives[0].attributes.POSITION];
  };
  const { min, max } = bounds('Swap42_R13_A07_UndividedAsphalt');
  assert.ok(min[0] > 124 && max[0] <= 420.01);
  assert.ok(min[2] >= -12.05 && max[2] <= -7.95);
  assert.ok(Math.abs(max[1] - .055) < .0001);
  assert.ok(bounds('R42_Yellow').max[0] <= 762.01);
  assert.ok(bounds('Swap42_Z2_QinYuan_BlackStreetlamps').min[0] > 126);
});

test('R43 moves multi-material bike groups once and retires both old bump meshes', () => {
  const root = new Group(), patch = new Group();
  function add(parent, name, obj = new Mesh()) {
    obj.name = name;
    parent.add(obj);
    return obj;
  }
  for (const { name } of route.nodes) {
    add(patch, name);
    if (name.startsWith('Swap42_')) add(root, name.slice(7));
  }
  for (const key of ['wall_cream', 'trim_rose', 'canopy_red', 'coping_stone']) {
    add(root, 'B30_Dorms_' + key).geometry.setAttribute('position', new BufferAttribute(
      new Float32Array([995,0,-154, 996,0,-154, 995,1,-154]), 3));
  }
  for (const name of ['Batch_SYLU_Asphalt_World_0', 'V24_NorthBlvd_DisplayGreenHoods',
    'V24_NorthBlvd_DisplayRedPosters', 'Z2_QinYuan_SpeedBumpB', 'Z2_QinYuan_SpeedBumpY']) add(root, name);
  const bike = add(root, 'R5_Bk_C02_00', new Group());
  bike.position.set(118.835, .15, 1.807);
  installRoute(root, patch);
  installRoute(root, patch);
  assert.ok(Math.abs(bike.position.x - 131.985) < .001 && bike.position.z < 0);
  for (const key of ['B', 'Y']) assert.equal(root.getObjectByName('Z2_QinYuan_SpeedBump' + key), undefined);
});
