import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BufferGeometry, Float32BufferAttribute, Group, Mesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { installCampusRepairs } from '../src/scene/r32Campus.js';

test('R32 preserves library units, validates before mutation, and seats parking paint above asphalt', async () => {
  const bytes = readFileSync(new URL('../public/models/roads_r35.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  const root = new Group();
  function add(name, g) {
    const mesh = new Mesh(g);
    mesh.name = name;
    root.add(mesh);
    return mesh;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute([946.4,7,-120,36,24,10],3));
  g.setIndex([0,0,0,1,1,1]);
  add('R7_C04_DormACAndRoofHVAC',g);
  const caps = add('Batch_MatV7_DarkSlateRoof_0');
  caps.geometry.setIndex(Array(72).fill(0));
  const pipes = add('R5_C04_DormACDownspouts');
  const lot = add('Batch_Mat_V20_AsphaltClean_0');
  const paint = add('Batch_SYLU_MARK_B22_RoadPaint_0');
  add('Batch_R13_Hosp_DarkAsphalt_0');
  assert.throws(() => installCampusRepairs(root, scene), /triangle count/);
  assert.equal(pipes.parent,root);
  assert.equal(g.index.count,6);
  g.setIndex([...Array(3872*3).fill(0),1,1,1]);
  installCampusRepairs(root, scene);
  installCampusRepairs(root, scene);
  assert.deepEqual([...g.index.array],[1,1,1]);
  assert.equal(pipes.parent,null);
  assert.equal(caps.parent,null);
  assert.ok(root.getObjectByName('R29Web_Roof').geometry.getAttribute('uv'));
  assert.ok(paint.geometry.boundingBox.min.y > lot.geometry.boundingBox.max.y);
});

test('no false conifers or zero-width floating foliage in campus data', () => {
  const flora = JSON.parse(readFileSync(new URL('../public/data/campus_flora.json', import.meta.url)));
  for (const key of ['pine', 'elm', 'fir']) {
    assert.ok(flora[key].every(([,base,,radius]) => base <= .5 && radius >= .2));
  }
});
