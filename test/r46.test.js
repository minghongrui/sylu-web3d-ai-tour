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

test('east shelter, sign and shared bikes stay behind the 1276 m curb', () => {
  const root = new Group(), patch = new Group();
  for (const k of ['Limestone','Iron','Steel','Window','Infill']) add(patch,'R46_'+k);
  add(root,'Batch_SYLU_Asphalt_World_0');
  const bikes = add(root,'EG42_SharedBikes');
  bikes.position.set(1279.5,0,-252);
  const shelter = ['V15_BusStopBlue','V15_SignWhiteGlow','V15_WoodPicnic','V15_DarkSteel'].map(mat=>{
    const m = add(root,mat,mat);
    m.position.set(1280.4,1,-242);
    return m;
  });
  const other = add(root,'other','V15_BusStopBlue');
  other.geometry = shelter[0].geometry;
  installBoundary(root,patch);
  installBoundary(root,patch);
  assert.equal(bikes.position.x,1273.9);
  assert.equal(bikes.position.z,-267);
  for (const m of shelter) {
    assert.ok(m.geometry.boundingBox.max.x + m.position.x < 1276);
    assert.ok(m.geometry.boundingBox.min.x + m.position.x > 1272.6);
  }
  assert.equal(other.geometry.attributes.position.getX(0),.5);
});
