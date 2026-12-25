import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Color, Group, Mesh, MeshStandardMaterial } from 'three';
import { mergeStaticCampus } from '../src/scene/staticCampus.js';

test('mergeStaticCampus collapses flat opaque meshes with vertex colors while protecting dynamic and excluded parts', () => {
  const root = new Group();
  const group = new Group();
  group.position.set(10, 0, -5);
  root.add(group);

  // Two distinct flat opaque colors sharing PBR roughness/metalness -> merge into 1 vertex-colored mesh
  const red = new Mesh(new BoxGeometry(2, 2, 2), new MeshStandardMaterial({ color: 0xcc2222, roughness: 0.7, metalness: 0.1 }));
  red.position.set(0, 1, 0);
  const blue = new Mesh(new BoxGeometry(2, 2, 2), new MeshStandardMaterial({ color: 0x2244cc, roughness: 0.7, metalness: 0.1 }));
  blue.position.set(6, 1, 0);
  // Mirrored mesh should preserve outward winding
  const mirrored = new Mesh(new BoxGeometry(2, 2, 2), new MeshStandardMaterial({ color: 0x22aa44, roughness: 0.7, metalness: 0.1 }));
  mirrored.position.set(12, 1, 0);
  mirrored.scale.x = -1;

  // Dynamic night window material -> must keep exact material reference
  const winMat = new MeshStandardMaterial({ color: 0x334455, roughness: 0.1, metalness: 0.8 });
  const winA = new Mesh(new BoxGeometry(1, 1, 1), winMat);
  const winB = new Mesh(new BoxGeometry(1, 1, 1), winMat);
  winB.position.set(3, 0, 0);

  // Excluded welcome mesh (hidden) & transparent mesh & custom shader hook -> untouched
  const welcome = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ color: 0xffaa00 }));
  welcome.visible = false;
  const glass = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ color: 0x99ccff, transparent: true, opacity: 0.5 }));
  const customMat = new MeshStandardMaterial({ color: 0xdddddd });
  customMat.onBeforeCompile = () => {};
  const colonnade = new Mesh(new BoxGeometry(1, 1, 1), customMat);

  // Partial drawRange mesh (half of box triangles dropped)
  const partialGeo = new BoxGeometry(2, 2, 2);
  partialGeo.setDrawRange(0, 18); // 6 triangles instead of 12
  const partial = new Mesh(partialGeo, new MeshStandardMaterial({ color: 0x888888, roughness: 0.7, metalness: 0.1 }));
  partial.position.set(18, 1, 0);

  group.add(red, blue, mirrored, winA, winB, welcome, glass, colonnade, partial);

  const stats = mergeStaticCampus(root, {
    excludeMeshes: new Set([welcome]),
    dynamicMaterials: new Set([winMat]),
  });

  assert.equal(stats.mergedGroups, 2);
  assert.equal(stats.savedDraws, 4); // 4 flat -> 1 (-3), 2 win -> 1 (-1)

  // Protected meshes remain untouched
  assert.equal(welcome.parent, group);
  assert.equal(glass.parent, group);
  assert.equal(colonnade.parent, group);

  // Dynamic window merged mesh keeps exact winMat reference
  const mergedMeshes = root.children.filter(c => c.isMesh);
  assert.equal(mergedMeshes.length, 2);
  const mergedWin = mergedMeshes.find(m => m.material === winMat);
  assert.ok(mergedWin);

  // Flat merged mesh has vertex colors and exact triangle count (12 + 12 + 12 + 6 = 42 tris = 126 indices)
  const mergedFlat = mergedMeshes.find(m => m.material.vertexColors);
  assert.ok(mergedFlat);
  assert.equal(mergedFlat.geometry.index.count, 126);
  const cAttr = mergedFlat.geometry.getAttribute('color');
  const expectedRed = new Color(0xcc2222);
  assert.ok(Math.abs(cAttr.getX(0) - expectedRed.r) < 1e-4);
});
