import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

test('museum entrance preserves the arc, lawns and open approach in the shipped road mesh', async () => {
  const bytes = readFileSync(new URL('../public/models/roads_r40.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  scene.updateMatrixWorld(true);
  const hit = (name, x, z) => {
    const ray = new Raycaster(new Vector3(x, 5, z), new Vector3(0, -1, 0));
    return ray.intersectObject(scene.getObjectByName('R29Web_' + name)).length > 0;
  };
  for (const side of [-1, 1]) {
    assert.ok(hit('R33_Stone', 60, side * 16));
    assert.ok(!hit('SYLU_Asphalt_World', 60, side * 16));
    assert.ok(!hit('SYLU_Asphalt_World', 82, side * 16));
    assert.ok(!hit('MatV3_SidewalkBrick', -91.5, side * 19));
  }
  assert.ok(hit('SYLU_Asphalt_World', 82, 0));
  assert.ok(hit('SYLU_Asphalt_World', 98, 0));
});
