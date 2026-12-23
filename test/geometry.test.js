import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group, Mesh, BoxGeometry, BufferGeometry, Float32BufferAttribute } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { repairTerrain, installRoads } from '../src/scene/terrain.js';
import { installSouthAxis } from '../src/scene/architecture.js';

function add(root, name, geometry = new BoxGeometry()) {
  const mesh = new Mesh(geometry);
  mesh.name = name;
  root.add(mesh);
  return mesh;
}

test('south inscription leaves east gold batch in place', () => {
  const root = new Group(), detail = new Group();
  const east = add(root, 'Batch_Z7R1_CalligGold_0');
  add(root, 'Batch_Z7R1_CalligGold_1');
  add(root, 'Z3_SouthAxis_MottoStone_RedGranite');
  for (const m of ['Granite','Gilt','Chisel']) add(detail, 'R19Web_R19_' + m);
  installSouthAxis(root, detail);
  assert.deepEqual(root.children, [east, detail]);
});

test('terrain patch leaves nonmatching heights alone and ramp faces up', () => {
  const edits = JSON.parse(readFileSync(new URL('../src/scene/terrain.json', import.meta.url)));
  const root = new Group(), geometry = new BufferGeometry();
  const coords = edits.flatMap(([x,z,y]) => [x,y,z]);
  coords.push(coords[0],5,coords[2]);
  const pos = new Float32BufferAttribute(coords,3);
  geometry.setAttribute('position',pos);
  geometry.setIndex([0,1,2]);
  add(root,'Batch_B23_LushGrass_0',geometry);
  assert.equal(repairTerrain(root,edits),277);
  assert.equal(pos.getY(edits.length),5);
  assert.ok(root.getObjectByName('R20_YifanLanding').geometry.attributes.normal.getY(0) > .99);
});

test('shipped road GLB swaps all three complete layers atomically', async () => {
  const file = readFileSync(new URL('../public/models/roads_r21.glb',import.meta.url));
  const {scene} = await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer,'');
  const root = new Group();
  const road = add(root,'Batch_SYLU_Asphalt_World_0');
  const original = road.geometry;
  add(root,'Batch_V18_CurbGranite_0');
  assert.throws(() => installRoads(root,scene));
  assert.equal(road.geometry,original);
  add(root,'Batch_V25_DarkAsphalt_0');
  installRoads(root,scene);
  for (const obj of root.children) {
    assert.ok(obj.geometry.attributes.position.count > 3000);
    assert.equal(obj.geometry.attributes.position.count,obj.geometry.attributes.uv.count);
  }
});

import { excludeOldTruss } from '../src/scene/architecture.js';

test('truss removal preserves neighbouring lamp triangles and rejects partial cuts', () => {
  const mesh = new BufferGeometry();
  mesh.setAttribute('position', new Float32BufferAttribute([
    512,9.4,-2, 516,9.4,-2, 512,10,-3,
    610,9,-5, 611,9,-5, 610,11,-5
  ],3));
  mesh.setIndex([0,1,2,3,4,5]);
  assert.throws(() => excludeOldTruss(mesh));
  assert.equal(mesh.index.count,6);
  excludeOldTruss(mesh,1);
  assert.deepEqual(Array.from(mesh.index.array),[3,4,5]);
  mesh.setIndex([0,1,3]);
  assert.throws(() => excludeOldTruss(mesh,1));
  assert.equal(mesh.index.count,3);
});

import { installScienceHall, installBuildingShells } from '../src/scene/architecture.js';

test('science hall replacement retains both rooftop HVAC primitives', async () => {
  const file = readFileSync(new URL('../public/models/science_r26.glb',import.meta.url));
  const {scene} = await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer,'');
  const root = new Group(), equipment = new Group();
  equipment.name = 'R8_CampusRooftopHVACAndSkylights';
  root.add(equipment);
  add(root,'Batch_R14_SciHall_BlueCurtain_0');
  add(root,'B09_PlaqueBoard');
  const ventilation = [add(equipment,'Gray'), add(equipment,'Dark')];
  const bars = add(equipment,'Rib');
  bars.material.name = 'R8_YifanRoofRib';
  assert.throws(() => installScienceHall(root,scene));
  bars.geometry.setIndex(new Array(150).fill(0));
  installScienceHall(root,scene);
  assert.deepEqual(equipment.children,ventilation);
  assert.ok(root.getObjectByName('R26Web_R26_Script').geometry.attributes.position.count > 100);
});

test('roof patch fails without replacing any layer when glass assets are absent', () => {
  const root = new Group();
  const tower = add(root,'Batch_Z3_SpiralTowerClearGlass_0');
  assert.throws(() => installBuildingShells(root,new Group()));
  assert.equal(root.children[0],tower);
});

function modelHeader(file) {
  const bytes = readFileSync(new URL('../public/models/' + file, import.meta.url));
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  return JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
}

test('R27 matches campus material names and supplies replacement lettering', () => {
  const base = modelHeader('sylu_campus_1to1.glb');
  const detail = modelHeader('campus_r27.glb');
  const signs = JSON.parse(readFileSync(new URL('../src/scene/replaceSigns.json', import.meta.url)));
  const finishes = JSON.parse(readFileSync(new URL('../src/scene/finish.json', import.meta.url)));
  const materials = new Set(base.materials.map(m => m.name));
  for (const name of Object.keys(finishes)) assert.ok(materials.has(name), name);
  for (const name of new Set(Object.values(signs))) {
    const node = base.nodes.find(n => n.name === name);
    assert.ok(node, name);
    const mat = base.materials[base.meshes[node.mesh].primitives[0].material].name;
    const target = mat === 'R6_CanteenSignRed' ? 'R27_Crimson' : mat;
    assert.ok(detail.materials.some(m => m.name === target), target);
  }
  assert.ok(detail.extensionsUsed.includes('KHR_draco_mesh_compression'));
});

test('building fly-to points have finite coordinates and orbit clearance', () => {
  const views = JSON.parse(readFileSync(new URL('../src/scene/buildingViews.json', import.meta.url)));
  for (const [eye, target] of Object.values(views)) {
    assert.ok([...eye,...target].every(Number.isFinite));
    assert.ok(eye[1] >= 1.45);
    assert.ok(Math.hypot(...eye.map((v,i) => v - target[i])) > 4);
  }
});
