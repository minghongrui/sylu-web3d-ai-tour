import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { BoxGeometry, Group, Matrix4, Mesh, MeshStandardMaterial } from 'three';
import { LANDMARKS, MINIMAP_BOUNDS } from '../src/data/landmarks.js';
import { askAgent, detectSpatialActions } from '../src/ai/agentEngine.js';
import { batchStaticCampus } from '../src/scene/staticCampus.js';

test('all ten stops have a preview, a map position and a working spoken name', () => {
  const { minX, maxX, minZ, maxZ } = MINIMAP_BOUNDS;
  assert.equal(new Set(LANDMARKS.map(l => l.id)).size, 10);
  for (const [i, lm] of LANDMARKS.entries()) {
    assert.equal(lm.order, i + 1);
    assert.ok(existsSync(new URL('../public/' + lm.preview.replace(/^\.?\//, ''), import.meta.url)));
    const [x,,z] = lm.anchor;
    assert.ok(x > minX && x < maxX && z > minZ && z < maxZ);
    const actions = detectSpatialActions('带我去' + lm.shortName);
    assert.equal(actions.find(a => a.type === 'flyTo')?.landmarkId, lm.id);
  }
});

test('compound commands, synonyms and reading a card without moving', async () => {
  const actions = detectSpatialActions('切换到黄昏带我看琴湖和艺帆馆');
  assert.equal(actions[0].value, 'sunset');
  assert.equal(actions[1].landmarkId, 'qinhu_qinfan');
  assert.equal(detectSpatialActions('带我去南大门')[0].landmarkId, 'south_gate_motto');
  assert.equal(detectSpatialActions('开启全校自动思政巡礼')[0].type, 'startTour');
  const result = await askAgent('介绍一下志学堂', 'zhixuetang', { navigate: false });
  assert.match(result.replyText, /志学堂/);
  assert.deepEqual(result.actions, []);
});

test('batching keeps world positions and excludes mirrored, distant and transparent parts', () => {
  const root = new Group();
  root.position.set(20, 0, 30);
  const group = new Group();
  group.position.set(12, 0, 7);
  group.rotation.y = 0.2;
  root.add(group);
  const geo = new BoxGeometry();
  const mat = new MeshStandardMaterial();
  for (let i = 0; i < 6; i++) {
    const part = new Mesh(geo, mat);
    part.position.x = i;
    group.add(part);
  }
  group.children[3].scale.x = -1;
  group.children[4].position.x = 500;
  group.children[5].material = new MeshStandardMaterial({ transparent: true });
  root.updateMatrixWorld();
  const originals = group.children.slice(0, 3).map(m => m.matrixWorld.clone());
  assert.equal(batchStaticCampus(root), 2);
  assert.equal(group.children.length, 3);
  const batch = root.children.find(m => m.isInstancedMesh);
  assert.equal(batch.count, 3);
  originals.forEach((matrix, i) => {
    const local = new Matrix4();
    batch.getMatrixAt(i, local);
    const world = local.premultiply(batch.matrixWorld);
    assert.ok(world.elements.every((v, k) => Math.abs(v - matrix.elements[k]) < 1e-5));
  });
});

import { readFileSync } from 'node:fs';
import { installArchitecture } from '../src/scene/architecture.js';

test('R17 replaces full batches and keeps street furniture sharing the old dome material', () => {
  const campus = new Group();
  const detail = new Group();
  const city = new Mesh(new BoxGeometry());
  city.name = 'Batch_V18_DarkAluMullion_0';
  city.geometry.translate(0, 25, 0);
  const index = city.geometry.index.array;
  const positions = city.geometry.getAttribute('position');
  positions.setX(index[0], 100);
  const former = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
  former.material.name = 'R13_LibRoof_DomeGlass';
  campus.add(city, former);
  for (const name of ['R17Web_R17_Canvas', 'R17Web_R17_RoofGlass']) {
    const mesh = new Mesh(new BoxGeometry());
    mesh.name = name;
    detail.add(mesh);
  }
  assert.throws(() => installArchitecture(campus, detail, ['missing']));
  assert.equal(former.parent, campus);
  const { retired, removedTriangles } = installArchitecture(campus, detail, [former.material.name]);
  assert.equal(retired, 1);
  assert.equal(former.parent, null);
  assert.equal(detail.parent, campus);
  assert.ok(removedTriangles > 0 && removedTriangles < 12);
  assert.equal(city.geometry.drawRange.count, 36 - removedTriangles * 3);
});

test('R17 GLB and original material manifest match both files on disk', () => {
  function glb(filename) {
    const data = readFileSync(new URL('../public/models/' + filename, import.meta.url));
    assert.equal(data.toString('utf8', 0, 4), 'glTF');
    assert.equal(data.readUInt32LE(8), data.length);
    return JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)));
  }
  const campus = glb('sylu_campus_1to1.glb');
  const patch = glb('architecture_r17.glb');
  const replace = JSON.parse(readFileSync(new URL('../src/scene/architecture.json', import.meta.url)));
  for (const name of replace) assert.ok(campus.materials.some(m => m.name === name), name);
  for (const name of ['Canvas', 'RoofGlass', 'Gold', 'Vermilion', 'Beam', 'Terracotta']) {
    assert.ok(patch.nodes.some(n => n.name === 'R17Web_R17_' + name), name);
  }
});

test('north gate separates its permanent geometry and four welcome materials', () => {
  const data = readFileSync(new URL('../public/models/gate_r18.glb', import.meta.url));
  assert.equal(data.readUInt32LE(8), data.length);
  const gltf = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)));
  const names = gltf.meshes.flatMap(m => m.primitives.map(p => gltf.materials[p.material].name));
  assert.deepEqual(names.filter(n => n.startsWith('R18_Festival')).sort(), [
    'R18_FestivalHem', 'R18_FestivalRed', 'R18_FestivalRope', 'R18_FestivalWhite',
  ]);
  assert.ok(names.includes('R18_Basalt') && names.includes('R18_ReflectGlass'));
});
