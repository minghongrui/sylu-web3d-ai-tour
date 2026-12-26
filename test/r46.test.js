import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Mesh, MeshBasicMaterial, BoxGeometry } from 'three';
import { installBoundary } from '../src/scene/r46Boundary.js';

function add(root,name,material='') {
  const m = new Mesh(new BoxGeometry(),new MeshBasicMaterial());
  m.name = name;
  m.material.name = material;
  root.add(m);
  return m;
}

test('R46 removes misplaced east gate without touching other gates in the same material', () => {
  const root = new Group(), patch = new Group();
  const gate = add(root,'EG_CanopyCore');
  assert.throws(()=>installBoundary(root,patch), /Boundary missing/);
  assert.equal(gate.parent,root);
  const south = add(root,'south','B33_WarmLamp.001');
  const east = add(root,'east','B33_WarmLamp.001');
  east.geometry = south.geometry;
  east.position.set(1279,6,-269);
  add(root,'Batch_SYLU_Asphalt_World_0');
  const bikes = add(root,'EG42_SharedBikes_V18_M');
  for(const k of ['Limestone','Iron','Steel','Window','Infill']) add(patch,'R46_'+k);
  installBoundary(root,patch);
  installBoundary(root,patch);
  assert.equal(east.parent,null);
  assert.equal(gate.parent,null);
  assert.equal(south.parent,root);
  assert.equal(bikes.position.z,-15);
  assert.equal(patch.parent,root);
});
