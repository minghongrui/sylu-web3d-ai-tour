import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

function bytes(asset) {
  return Uint8Array.from(readFileSync(new URL('../public/models/' + asset + '_r38.glb', import.meta.url)));
}

async function meshAt(asset) {
  const { scene } = await new GLTFLoader().parseAsync(bytes(asset).buffer, '');
  scene.updateMatrixWorld(true);
  return (name, x, y) => {
    const mesh = scene.getObjectByName('R29Web_' + name);
    const ray = new Raycaster(new Vector3(x, 7, -y), new Vector3(0, -1, 0));
    return ray.intersectObject(mesh).length > 0;
  };
}

test('Zhixuetang access meets the west stadium road, leaving the transformer clear', async () => {
  const hit = await meshAt('roads');
  for (const [x,y] of [[166.2,-157],[166.2,-221],[289.7,-181],[166.2,-169.5],[664,127]]) {
    assert.ok(hit('SYLU_Asphalt_World', x, y));
    assert.ok(!hit('V18_CurbGranite', x, y));
  }
  for (let x=91; x<=290; x+=1) assert.ok(hit('SYLU_Asphalt_World',x,-169.5));
  assert.ok(!hit('SYLU_Asphalt_World',171.8,-162));
  for (const mesh of ['MatV3_SidewalkBrick','Mat_V20_PinkBrickSW']) assert.ok(!hit(mesh,664,127));
});

test('west river follows the bend and clears the campus buildings', async () => {
  const hit = await meshAt('west');
  const water = 'Z7R1_Baitabao_RiverWater';
  for (const [x,y] of [[-557,20],[-439,31],[-391,-65],[-390,-216],[-346,-345]]) {
    assert.ok(hit(water,x,y), x + ',' + y);
    assert.ok(!hit('V15_FenceStone',x,y));
  }
  assert.ok(!hit(water,-560,-238));
  assert.ok(!hit(water,-340,-80));
  assert.ok(!hit('V15_FenceStone',-501.3,-180));
});

test('service center carries the emblem, entrance glazing and separate sign mesh', () => {
  const glb = Buffer.from(bytes('service'));
  const doc = JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
  for (const key of ['Seal','Glass','Letters','Red','Metal']) {
    assert.ok(doc.nodes.some(n => n.name === 'R38_Service_' + key && n.mesh != null), key);
  }
  assert.ok(doc.images.some(i => i.bufferView != null));
});
