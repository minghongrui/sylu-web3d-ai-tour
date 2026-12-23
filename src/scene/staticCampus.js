import { InstancedMesh, Matrix4 } from 'three';

// Identical opaque parts (cars, lamps, benches) share a draw call within
// each neighbourhood. Small cells retain frustum culling on a ground tour.
export function batchStaticCampus(root) {
  root.updateMatrixWorld(true);
  const inverse = new Matrix4().copy(root.matrixWorld).invert();
  const groups = new Map();
  root.traverse((mesh) => {
    if (!mesh.isMesh || mesh.children.length || mesh.isSkinnedMesh || mesh.isInstancedMesh ||
        mesh.morphTargetInfluences || Array.isArray(mesh.material) || mesh.material.transparent ||
        mesh.matrixWorld.determinant() <= 0) return;
    const p = mesh.matrixWorld.elements;
    const key = [mesh.geometry.id, mesh.material.id, mesh.castShadow, mesh.receiveShadow,
      Math.floor(p[12] / 240), Math.floor(p[14] / 240)].join('/');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(mesh);
  });

  const local = new Matrix4();
  let saved = 0;
  for (const meshes of groups.values()) {
    if (meshes.length < 3) continue;
    const first = meshes[0];
    const batch = new InstancedMesh(first.geometry, first.material, meshes.length);
    batch.name = first.name;
    batch.castShadow = first.castShadow;
    batch.receiveShadow = first.receiveShadow;
    meshes.forEach((mesh, i) => {
      batch.setMatrixAt(i, local.multiplyMatrices(inverse, mesh.matrixWorld));
      mesh.removeFromParent();
    });
    root.add(batch);
    saved += meshes.length - 1;
  }
  root.updateMatrixWorld(true);
  root.traverse((node) => {
    node.matrixAutoUpdate = false;
    node.matrixWorldAutoUpdate = false;
  });
  return saved;
}
