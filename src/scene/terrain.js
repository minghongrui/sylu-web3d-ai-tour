import { BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial } from 'three';

// The original park and the two bridge embankments share one Draco mesh.
// Match the edited Blender vertices in Y-up coordinates to retain its UVs.
export function repairTerrain(root, edits) {
  const park = root.getObjectByName('Batch_B23_LushGrass_0');
  const position = park.geometry.getAttribute('position');
  const key = (x, z) => Math.round(x) + ',' + Math.round(z);
  const points = new Map(edits.map(p => [key(p[0], p[1]), p]));
  const indices = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i);
    const p = points.get(key(x, z));
    if (p && Math.abs(x - p[0]) < .04 && Math.abs(z - p[1]) < .04 &&
        Math.abs(position.getY(i) - p[2]) < .04) indices.push(i);
  }
  if (indices.length !== edits.length) throw new Error('Park model mismatch: ' + indices.length);
  for (const i of indices) position.setY(i, .002);
  position.needsUpdate = true;
  park.geometry.computeVertexNormals();

  // Match the exported forecourt's +22 mm vertical offset at the east edge.
  const corners = [];
  for (const [x, height] of [[510.18,.165],[513.618,.072]]) {
    for (const z of [8.78,-15.02]) corners.push(x, height, z);
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(corners, 3));
  shape.setIndex([0,2,3,0,3,1]);
  shape.computeVertexNormals();
  const landing = new Mesh(shape, new MeshStandardMaterial({ color: 0x777674, roughness: .83 }));
  landing.name = 'R20_YifanLanding';
  root.add(landing);
  return indices.length;
}

// Validate all three batches before swapping geometry. Each replacement also
// includes the unrelated lots, overpass and paths sharing its original material.
export function installRoads(root, patch) {
  const batches = ['SYLU_Asphalt_World', 'V18_CurbGranite', 'V25_DarkAsphalt'];
  const swaps = batches.map(name => {
    const base = root.getObjectByName('Batch_' + name + '_0');
    const next = patch.getObjectByName('R21_' + name);
    if (!base?.isMesh || !next?.isMesh || !next.geometry.getAttribute('uv')) {
      throw new Error('Road layer mismatch: ' + name);
    }
    return [base, next.geometry];
  });
  for (const [base, geometry] of swaps) base.geometry = geometry;
}
