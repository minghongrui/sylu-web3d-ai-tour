import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Mesh, Raycaster, Vector3 } from 'three';
import parcels from '../src/scene/r45Ground.json' with {type:'json'};
import { installNorthGround } from '../src/scene/r45Ground.js';

test('R45 lawn, block and outer city surfaces have disjoint interiors', () => {
  const cells = Object.values(parcels).flat();
  for (const [i,[x,X,y,Y]] of cells.entries()) {
    assert.ok(X>x && Y>y);
    for (const [a,A,b,B] of cells.slice(i+1)) {
      assert.ok(X<=a || A<=x || Y<=b || B<=y);
    }
  }
});

test('R45 north gate has one upward surface per sample even with translated source nodes', () => {
  const root = new Group();
  const names = Object.keys(parcels);
  for (const name of names) {
    const mesh = new Mesh();
    mesh.name = name;
    mesh.position.set(475, -.015, -399.5);
    root.add(mesh);
  }
  installNorthGround(root);
  installNorthGround(root);
  root.updateMatrixWorld(true);
  for (const [x,y,expected] of [[-160,405,0],[180,401,0],[601,371,0],[999,443,0],[26,411,1],[180,480,2]]) {
    const hits = new Raycaster(new Vector3(x,3,-y),new Vector3(0,-1,0)).intersectObject(root);
    assert.equal(hits.length, 1);
    assert.equal(hits[0].object.name,names[expected]);
  }
});
