import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Mesh, MeshStandardMaterial, BoxGeometry, Vector3 } from 'three';
import { installTransit } from '../src/scene/r46Boundary.js';

function box(root,name,x,y) {
  const mesh = new Mesh(new BoxGeometry(.2,.2,.2), new MeshStandardMaterial());
  mesh.name = name;
  mesh.position.set(x,1,-y);
  root.add(mesh);
  return mesh;
}

test('C entrance clears the entire depot row, including batched windows and wheels', () => {
  const root = new Group(), patch = new Group();
  root.userData.boundary46 = true;
  const row = ['V19_DepotBuses_Green','V19_DepotBuses_Tires','Batch_V18_WindowDarkRecess_0'].map(n=>box(root,n,1272.25,367));
  const other = box(root,'V19_DepotBuses_White',1250,391);
  const bike = box(root,'EG42_SharedBikes',1273.9,267);
  installTransit(root,patch);
  assert.equal(bike.position.x,1273.9);
  const glass = box(patch,'R50_Glass',1274,365);
  box(patch,'R50_Stone',1275,362);
  installTransit(root,patch);
  installTransit(root,patch);
  for(const m of row) {
    const center = m.geometry.boundingBox.getCenter(new Vector3()).add(m.position);
    assert.ok(Math.abs(center.x-1265.95)<.001);
  }
  assert.equal(other.geometry.boundingBox,null);
  assert.ok(bike.position.x<1272);
  assert.equal(bike.position.z,-248);
  assert.equal(glass.material.depthWrite,false);
  assert.equal(patch.parent,root);
});

test('crossing leaves a gap in the centre lines and spans the tactile strip', () => {
  const root = new Group(), patch = new Group();
  root.userData.boundary46 = true;
  box(patch,'R50_Glass',1274,365);
  box(patch,'R50_Stone',1275,362);
  const yellow = box(root,'Batch_SYLU_MARK_V27_YellowLine_0',1292.32,342.1);
  const curb = box(root,yellow.name,1281.9,342.1);
  const zebra = box(root,'Batch_SYLU_MARK_MatV3_RoadPaintWhite_0',1275.7,332);
  installTransit(root,patch);
  const world = mesh => mesh.geometry.boundingBox.clone().translate(mesh.position);
  assert.ok(Math.abs(world(yellow).min.z + 346.5)<.001);
  assert.equal(curb.geometry.boundingBox,null);
  assert.ok(Math.abs(world(zebra).min.x - 1273.85)<.001);
});
