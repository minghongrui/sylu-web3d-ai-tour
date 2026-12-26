import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Mesh, BufferGeometry, Float32BufferAttribute } from 'three';
import { readFileSync } from 'node:fs';
import { clearAxis,installRepairs } from '../src/scene/r53Repairs.js';

function mesh(parent,name,vertices=[]){
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
  const object=new Mesh(geometry);
  object.name=name;
  parent.add(object);
  return object;
}
function patch(){
  const file=readFileSync('public/models/repairs_r53.glb');
  const {nodes}=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)).toString());
  const group=new Group();
  for(const n of nodes) if(n.mesh!=null) mesh(group,n.name);
  return group;
}
test('missing patch leaves the scene intact, delivered patch only installs once',()=>{
  const r=new Group(),p=patch();
  const old=mesh(r,'V18_HorizonInd_BlueRoof');
  const bench=mesh(r,'PH9_Bench_03',[506,.1,-18.25]);
  installRepairs(r,new Group());
  assert.equal(old.parent,r);
  installRepairs(r,p);
  installRepairs(r,p);
  assert.equal(old.parent,null);
  assert.equal(p.parent,r);
  assert.ok(Math.abs(bench.geometry.attributes.position.getX(0)-511.9)<.001);
});
test('crossing pole moves with its arm and the opposite lamp stays put',()=>{
  const r=new Group();
  const lamp=mesh(r,'Batch_Mat_V20_MatteBlackPole_0',[-4.3,0,300.4,-2,7,300.5,12,0,300.4]);
  installRepairs(r,patch());
  const pos=lamp.geometry.attributes.position;
  assert.ok(Math.abs(pos.getX(0)+11.9)<.001);
  assert.ok(Math.abs(pos.getX(1)+9.6)<.001);
  assert.equal(pos.getX(2),12);
});
test('preserve asphalt outside the former plaza spur',()=>{
  const r=new Group();
  const road=mesh(r,'Batch_SYLU_Asphalt_World_0',[60,0,-136,61,0,-136,60,0,-137,61,0,-139,62,0,-139,61,0,-151]);
  installRepairs(r,patch());
  assert.equal(road.geometry.index.count,3);
});
test('shift only two trees blocking plaza access',()=>{
  const f={elm:[[40.55,0,-128.21],[40,0,-128]],poplar:[[29.03,0,-119.67]]};
  clearAxis(f);clearAxis(f);
  assert.deepEqual(f.elm,[[46.55,0,-128.21],[40,0,-128]]);
  assert.equal(f.poplar[0][0],23.03);
});
