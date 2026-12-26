import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Mesh, BufferGeometry, Float32BufferAttribute } from 'three';
import { readFileSync } from 'node:fs';
import { hallArc,clearLanding,installSetback } from '../src/scene/r54Setback.js';

test('rear corners leave room for sidewalk, entrance stays fixed',()=>{
  assert.equal(hallArc(-405,205,3),undefined);
  for(const [x,y] of [[-436.215,204.903],[-435.916,223.297]]){
    const [a,b,h]=hallArc(x,y,11);
    assert.ok(a>-430 && Math.hypot(a+378.5,b-232.5)<52);
    assert.equal(h,11);
  }
});
test('only old lake planter plants disappear, repeat is harmless',()=>{
  const data=JSON.parse(readFileSync('public/data/campus_flora.json'));
  const n=data.ball_shrub.length,p=data.poplar.length;
  clearLanding(data);clearLanding(data);
  assert.equal(data.ball_shrub.length,n-4);
  assert.equal(data.poplar.length,p-1);
  assert.equal(data.poplar.filter(([x,,z])=>x>353.6&&x<386.4&&z< -18.5&&z> -31.5).length,0);
});
test('GLB is complete before removing old paving, court path stops outside lane',()=>{
  function add(parent,name,vertices=[]){
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(vertices,3));
    const mesh=new Mesh(g);mesh.name=name;parent.add(mesh);return mesh;
  }
  const r=new Group(),p=new Group(),old=add(r,'R51_Granite');
  for(const n of ['Batch_SYLU_Asphalt_World_0','Batch_V18_CurbGranite_0','Batch_B09_WarmGrayRearStone_0'])add(r,n);
  const walk=add(r,'Batch_B26_ConcretePad_0',[665.304,.05,-153.085,560,.05,-154]);
  installSetback(r,p);assert.equal(old.parent,r);
  const b=readFileSync('public/models/setback_r54.glb');
  for(const n of JSON.parse(b.subarray(20,20+b.readUInt32LE(12))).nodes)if(n.mesh!=null)add(p,n.name);
  installSetback(r,p);installSetback(r,p);
  assert.equal(old.parent,null);
  assert.ok(walk.geometry.attributes.position.getX(0)>667.98);
  assert.equal(walk.geometry.attributes.position.getX(1),560);
});
