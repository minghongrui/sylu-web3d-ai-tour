import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group, Mesh, BoxGeometry } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { installYifanCourt, moveYifanShrubs } from '../src/scene/r30Yifan.js';

test('Yifan patch validates all batches before trimming, retains unrelated triangles and joins entry', async () => {
  const bytes = readFileSync(new URL('../public/models/yifan_r30.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  const root = new Group();
  const add = (name, x, count) => {
    const g = new BoxGeometry(1,1,1).translate(x,0,0);
    const indices = Array.from({ length: count*3 }, (_,i) => i % 18);
    for (const i of [21,22,23]) g.getAttribute('position').setX(i, 0);
    g.setIndex([...indices,21,22,23]);
    const mesh = Object.assign(new Mesh(g), { name });
    root.add(mesh);
    return g;
  };
  const batches = ['Mat_V20_AsphaltClean','V24_1_DarkAsphalt','V24_1_GraniteCurb','V24_1_MedianSoil']
    .map(key => add('Batch_' + key + '_0', 590, 12));
  assert.throws(() => installYifanCourt(root, scene), /Unexpected Yifan/);
  assert.equal(batches[0].index.count, 39);
  batches.push(add('R2_StrictRecessedInteriors', 578, 8));
  const entry = add('R20_YifanLanding', 514, 2);
  installYifanCourt(root, scene);
  for (const g of batches) assert.equal(g.index.count, 3);
  const top = scene.getObjectByName('R30_Court').geometry.boundingBox.max.y;
  assert.ok(Math.abs(top-entry.getAttribute('position').getY(0)) < 1e-6);
});

test('move only the five old Yifan planter shrubs', () => {
  const f = JSON.parse(readFileSync(new URL('../public/data/campus_flora.json', import.meta.url)));
  const old = structuredClone(f.ball_shrub);
  moveYifanShrubs(f);
  assert.equal(f.ball_shrub.filter(([x],i) => x !== old[i][0]).length, 5);
});
