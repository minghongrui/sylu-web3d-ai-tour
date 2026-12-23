import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group, Mesh, BufferGeometry, Float32BufferAttribute } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { installDiningHall } from '../src/scene/r31Dining.js';

test('B27 curved spine and roof are absent from the pine instances', () => {
  const flora = JSON.parse(readFileSync(new URL('../public/data/campus_flora.json', import.meta.url)));
  assert.ok(flora.pine.length > 0);
  assert.equal(flora.pine.filter(([x,,z]) => x>830 && x<849 && z < -155 && z > -227).length, 0);
});

test('B27 validates before editing, preserves the portico, and moves bicycles once', async () => {
  const bytes = readFileSync(new URL('../public/models/dining_r31.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  const root = new Group();
  const add = (name, count, x, y, z) => {
    const g = new BufferGeometry();
    const vertices = [x,y,z, x+.02,y,z, x,y+.02,z,
      name.includes('DarkReveal') ? 837 : 0,8.82,-169.25, 837.1,8.82,-169.25, 837,8.89,-169.25];
    g.setAttribute('position', new Float32BufferAttribute(vertices,3));
    g.setIndex([...Array.from({length:count*3},(_,i)=>i%3),3,4,5]);
    const mesh = Object.assign(new Mesh(g),{name});
    root.add(mesh);
    return mesh;
  };
  const wall = add('Batch_V15_LightConcrete_0',12,831,3,-169.3);
  const bands = add('Batch_V15_DarkReveal_0',48,832,3,-169.3);
  add('Batch_B27_PlanterBrick_0',60,836,.4,-166);
  const roof = add('Batch_B27_WeatheredRoof_0',824,868,9.81,-187);
  add('R2_StrictRecessedInteriors',180,868,11,-177);
  const bikes = add('B27_Bikes_Row2',1,830,0,-163);
  assert.throws(()=>installDiningHall(root,scene), /DormACAndRoofHVAC/);
  assert.equal(wall.geometry.index.count,39);
  add('R7_C04_DormACAndRoofHVAC',72,850,11,-182);
  installDiningHall(root,scene);
  installDiningHall(root,scene);
  assert.equal(bikes.position.x,-7.2);
  assert.equal(bands.geometry.index.count,3);
  assert.equal(scene.getObjectByName('R31_Dining_Roof').material,roof.material);
  assert.ok(scene.getObjectByName('R31_Dining_Sign').geometry.attributes.position.count > 1000);
});
