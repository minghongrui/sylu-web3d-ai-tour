import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group, Mesh, MeshStandardMaterial, BufferGeometry, Float32BufferAttribute } from 'three';
import { installHallGround, clearHallProxies } from '../src/scene/r46Boundary.js';

function readGlbJson(name) {
  const b = readFileSync(new URL('../public/models/' + name + '.glb', import.meta.url));
  assert.equal(b.readUInt32LE(8), b.length);
  return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
}

test('hall_r51.glb exports skirting, annex joints and curved hedges within expected bounds', () => {
  const gltf = readGlbJson('hall_r51');
  for (const name of ['R51_Granite', 'R51_Border', 'R51_Joint', 'R51_Hedges']) {
    const node = gltf.nodes.find(n => n.name === name);
    assert.ok(node?.mesh != null, name);
    const acc = gltf.accessors[gltf.meshes[node.mesh].primitives[0].attributes.POSITION];
    assert.ok(acc.count > 0, name);
    if (name !== 'R51_Hedges') {
      // Skirting and annex apron stay east of the -436.9 curb and below 0.18 m.
      assert.ok(acc.min[0] > -437 && acc.max[0] < -424.9, name);
      assert.ok(acc.max[1] < 0.18 && acc.min[1] >= -0.041, name);
    }
  }
});

test('installHallGround trims only the 32x22m rear service slab and preserves plaza aprons', () => {
  const root = new Group(), patch = new Group();
  // Four corners of the 45-deg 32x22m R15_SciHall_BackServicePlaza slab + one SciApron triangle
  const pts = [
    -455.092, 0.105, -231.518,
    -439.537, 0.105, -247.073,
    -432.461, 0.105, -208.888,
    -416.906, 0.105, -224.443,
    // Unrelated neighbouring SciApron triangle in the same material batch
    -419.153, 0.161, -217.255,
    -409.278, 0.161, -227.178,
    -393.722, 0.161, -191.822,
  ];
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pts, 3));
  geo.setIndex([0, 1, 2, 1, 3, 2, 4, 5, 6]);
  const stone = new Mesh(geo, new MeshStandardMaterial());
  stone.name = 'Batch_R15_CircPlaza_Stone_0';
  root.add(stone);

  // Guard: missing patch meshes leaves base batch untouched
  installHallGround(root, patch);
  assert.equal(stone.geometry.index.count, 9);
  assert.ok(!root.userData.hall51);

  for (const name of ['R51_Granite', 'R51_Hedges']) {
    const m = new Mesh(new BufferGeometry(), new MeshStandardMaterial());
    m.name = name;
    patch.add(m);
  }
  installHallGround(root, patch);
  installHallGround(root, patch);

  assert.equal(root.userData.hall51, true);
  assert.equal(patch.parent, root);
  assert.deepEqual(Array.from(stone.geometry.index.array), [4, 5, 6]);
});

test('clearHallProxies removes five hedge boxes and shifts three sidewalk trees onto the lawn once', () => {
  const flora = JSON.parse(readFileSync(new URL('../public/data/campus_flora.json', import.meta.url), 'utf8'));
  const beforeHedges = flora.hedge.length;
  const keepElm = structuredClone(flora.elm.find(([x,,z]) => Math.abs(x + 426.33) < .04 && Math.abs(z + 245.96) < .04));

  clearHallProxies(flora);
  const snapshot = structuredClone(flora);
  clearHallProxies(flora);
  assert.deepEqual(flora, snapshot);

  assert.equal(beforeHedges - flora.hedge.length, 5);
  for (const [species, y] of [['maple', 241.29], ['elm', 243.82], ['maple', 254.19]]) {
    assert.equal(flora[species].find(([a,,c]) => Math.abs(a + 431.48) < .04 && Math.abs(c + y) < .04), undefined);
    const moved = flora[species].find(([a,,c]) => Math.abs(a + 427.38) < .04 && Math.abs(c + y) < .04);
    assert.ok(moved, `${species} ${y}`);
    assert.equal(moved[1], 0);
  }
  const afterKeepElm = flora.elm.find(([x,,z]) => Math.abs(x + 426.33) < .04 && Math.abs(z + 245.96) < .04);
  assert.deepEqual(afterKeepElm, keepElm);
});
