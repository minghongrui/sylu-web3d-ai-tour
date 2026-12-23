import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group, Mesh, PlaneGeometry } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { installPaving } from '../src/scene/r33Paving.js';

test('R33 validates before swapping paths and keeps stone bands physically raised', async () => {
  const bytes = readFileSync(new URL('../public/models/roads_r38.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  // Do not reintroduce the unverified R33 woodland paths.
  for (const key of ["Walk", "Brick"]) {
    assert.equal(scene.getObjectByName("R29Web_R33_" + key), undefined);
  }
  const root = new Group();
  function add(name) {
    const mesh = new Mesh(new PlaneGeometry());
    mesh.name = name;
    root.add(mesh);
    return mesh;
  }
  const path = add('Batch_MatV7_ParkPath_0');
  const paint = add('Batch_SYLU_MARK_MatV3_RoadPaintWhite_0');
  add('Batch_SYLU_MARK_Mat_V20_WhiteRoadPaint_0');
  const original = paint.geometry;
  assert.throws(() => installPaving(root, scene), /dining plaza/);
  assert.equal(paint.geometry, original);
  assert.equal(path.parent, root);
  const plaza = add('R29Web_R29_Plaza');
  installPaving(root, scene);
  installPaving(root, scene);
  assert.equal(path.parent, null);
  assert.notEqual(paint.geometry, original);
  assert.ok(plaza.material.map);
  const bounds = key => root.getObjectByName('R29Web_R33_' + key).geometry.boundingBox;
  assert.ok(bounds('Band').min.y > bounds('Stone').max.y);
});

test('R34 keeps new plaza paving out of the woods west of Qinhu', async () => {
  const bytes = readFileSync(new URL('../public/models/roads_r38.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  for (const key of ['Stone', 'Band', 'Paint']) {
    const p = scene.getObjectByName('R29Web_R33_' + key).geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      assert.ok(x < 170 || x > 322 || z < -133 || z > -22, key + ' inside the woodland');
    }
  }
});
