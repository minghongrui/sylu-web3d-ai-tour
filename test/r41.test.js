import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Mesh, Group, BufferAttribute } from 'three';
import { installPlaza } from '../src/scene/r41Plaza.js';

function readModel(name) {
  const b = readFileSync(new URL('../public/models/' + name + '.glb', import.meta.url));
  assert.equal(b.readUInt32LE(8), b.length);
  return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
}

const plaza = readModel('plaza_r41');
function position(node) {
  const primitive = plaza.meshes[node.mesh].primitives[0];
  return plaza.accessors[primitive.attributes.POSITION];
}

test('R41 keeps both tanks in the new display area and separates paving heights', () => {
  for (const name of ['TankCamo3Tone', 'TrackSteel']) {
    const { min, max } = position(plaza.nodes.find(n => n.name === 'R41_Batch_B04_' + name + '_0'));
    assert.ok(min[0] > -196 && max[0] < -177 && min[2] > 184 && max[2] < 202);
    assert.ok(min[0] < -194 && max[0] > -179);
  }
  const heights = ['TriangularSlab', 'RedGridBands', 'GrayInlays'].map(s =>
    position(plaza.nodes.find(n => n.name === 'R41_V8_WP_' + s)).max[1]);
  assert.ok(heights[1] - heights[0] > .004 && heights[2] - heights[1] > .004);
});

test('R41 replaces entire exhibit batches and resets only legacy paving transforms', () => {
  const root = new Group(), patch = new Group();
  const base = readModel('sylu_campus_1to1');
  for (const node of plaza.nodes) {
    const name = node.name.slice(4);
    const source = base.nodes.find(n => n.name === name);
    assert.ok(source?.mesh != null, name);
    const target = new Mesh();
    target.name = name;
    target.position.fromArray(source.translation ?? [0, 0, 0]);
    root.add(target);
    const part = new Mesh();
    part.name = node.name;
    part.geometry.setAttribute('position', new BufferAttribute(new Float32Array(3), 3));
    patch.add(part);
  }
  const last = patch.children.at(-1);
  patch.remove(last);
  const original = root.children[0].geometry;
  assert.throws(() => installPlaza(root, patch), /Incomplete/);
  assert.equal(root.children[0].geometry, original);
  patch.add(last);
  installPlaza(root, patch);
  for (const obj of root.children) {
    assert.equal(obj.geometry, patch.getObjectByName('R41_' + obj.name).geometry);
    if (obj.name.startsWith('V8_WP_')) assert.equal(obj.position.y, 0);
  }
});
