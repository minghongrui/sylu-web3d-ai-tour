import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Mesh, MeshStandardMaterial, ShaderLib } from 'three';
import { readFileSync } from 'node:fs';
import { installR55, clearRoadTrees, localPins, lawnFinish } from '../src/scene/r55Repairs.js';

test('R55 replaces skyline only with a complete patch and keeps portico lights',()=>{
  const root=new Group(),patch=new Group();
  function add(parent,name){
    const m=new Mesh(undefined,new MeshStandardMaterial());
    m.name=name;parent.add(m);return m;
  }
  for(const c of ['WarmBeige','CreamWhite','Terracotta','CoolGrey'])add(root,'Batch_PH9_HunnanCity_'+c+'_0');
  const plane=add(root,'Batch_J5_WM_Wings'),led=add(root,'J5_WM_PorticoLED');
  const b=readFileSync('public/models/repair_r55.glb');
  assert.equal(b.readUInt32LE(8),b.length);
  for(const n of JSON.parse(b.subarray(20,20+b.readUInt32LE(12))).nodes)if(n.mesh!=null)add(patch,n.name);
  const bank=patch.getObjectByName('R55_Bank');
  patch.remove(bank);installR55(root,patch);
  assert.equal(plane.parent,root);
  patch.add(bank);installR55(root,patch);installR55(root,patch);
  assert.equal(plane.parent,null);assert.equal(led.parent,root);
  assert.equal(patch.parent,root);assert.equal(root.children.length,2);
});
test('tree removal preserves nearby specimens and pins have distinct IDs',()=>{
  const data={poplar:[[871.04,0,-246.02],[871.14,0,-246.02]]};
  clearRoadTrees(data);clearRoadTrees(data);
  assert.deepEqual(data.poplar,[[871.14,0,-246.02]]);
  assert.equal(new Set(localPins.map(p=>p.id)).size,localPins.length);
});
test('grass shader uses world coordinates and leaves unrelated finishes alone',()=>{
  const m=new MeshStandardMaterial();
  lawnFinish(m);assert.equal(m.userData.lawn55,undefined);
  m.name='SYLU_Master_Grass_V3';lawnFinish(m);
  const shader={...ShaderLib.standard};m.onBeforeCompile(shader);
  assert.match(shader.vertexShader,/grassXZ=\(modelMatrix/);
  assert.match(shader.fragmentShader,/float variation=/);
});
