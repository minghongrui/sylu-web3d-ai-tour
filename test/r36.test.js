import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

test('no extra asphalt or curbs behind Y dorms 1–5, retaining front access and exterior street', async () => {
  const bytes = readFileSync(new URL('../public/models/roads_r36.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  scene.updateMatrixWorld(true);
  const asphalt = 'SYLU_Asphalt_World';
  const hit = (name, x, y) => {
    const ray = new Raycaster(new Vector3(x, 2, -y), new Vector3(0, -1, 0));
    return ray.intersectObject(scene.getObjectByName('R29Web_' + name)).length > 0;
  };
  for (const x of [800, 845, 923, 995, 1073, 1141]) {
    const edge = .31127 * (x - 790) - 63;
    for (const name of [asphalt, 'V25_DarkAsphalt', 'V18_CurbGranite', 'R29_Walk']) {
      for (let d = 4; d <= 23; d++) assert.equal(hit(name, x, edge - d), false, name + ' at ' + x);
    }
    assert.ok(hit(asphalt, x, edge - 39));
  }
  assert.ok(hit(asphalt, 850, 2));
  assert.ok(hit(asphalt, 774, -54));
});
