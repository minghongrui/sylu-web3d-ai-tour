import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Mesh, BufferGeometry, Float32BufferAttribute } from 'three';
import { limitWalk, clearLakeTree, fixField, installLandmarks } from '../src/scene/r52Landmarks.js';
import {readFileSync} from 'node:fs';

test('walking bounds include east gate, C entrance and the western riverside',()=>{
  for(const [x,z] of [[1272,-225],[1271,-367],[-811,412],[1550,540]]) {
    const p={x,z}; limitWalk(p);assert.deepEqual(p,{x,z});
  }
  const p={x:2000,z:-999};limitWalk(p);assert.deepEqual(p,{x:1780,z:-650});
});
test('remove only the identified lake elm',()=>{
  const f=JSON.parse(readFileSync('public/data/campus_flora.json'));
  const expected=f.elm.length-1;clearLakeTree(f);clearLakeTree(f);
  assert.equal(f.elm.length,expected);
});
function add(root,name,points=[]){
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(points,3));
  const m=new Mesh(g);m.name=name;root.add(m);return m;
}
test('pitch sits above red base and below markings without moving perimeter lines',()=>{
  const r=new Group();
  const turf=add(r,'R46_GrassLight',[375,.074,100,375,.03,100]);
  add(r,'R46_GrassDark',[373,.074,91]);
  const lines=add(r,'Batch_B25_LineWhite_0',[375,.1016,92,330,.1016,103]);
  fixField(r);fixField(r);
  const y=turf.geometry.attributes.position.getY(0), l=lines.geometry.attributes.position;
  assert.ok(y>.11 && l.getY(0)>y+.02 && l.getY(0)<.16);
  assert.ok(l.getY(1)<.102 && turf.geometry.attributes.position.getY(1)<.04);
});
test('incomplete GLB keeps original assets and shipped model contains all replacements',()=>{
  const r=new Group(), m=add(r,'R17Web_R17_Canvas');
  installLandmarks(r,new Group());assert.equal(m.parent,r);
  const b=readFileSync('public/models/landmarks_r52.glb');
  const {nodes}=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
  const p=new Group();
  for(const n of nodes) if(n.mesh!=null) add(p,n.name);
  assert.ok(p.getObjectByName('HQ2_TailFin_2'));
  installLandmarks(r,p);assert.equal(m.parent,null);assert.equal(p.parent,r);
});
