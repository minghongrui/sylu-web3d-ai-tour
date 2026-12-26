import { BufferGeometry, Float32BufferAttribute } from 'three';
import parcels from './r45Ground.json' with { type: 'json' };

// R44's Draco batches flattened three thin overlapping boxes into competing
// sheets. Use the disjoint top faces from Blender, in the campus root frame.
export function installNorthGround(root) {
  if (root.userData.northGround45) return;
  const entries = Object.entries(parcels).map(([name, cells]) => [root.getObjectByName(name), cells]);
  if (entries.some(([mesh]) => !mesh?.isMesh)) {
    console.warn('North ground batch missing, retaining original surfaces.');
    return;
  }
  for (const [mesh, cells] of entries) {
    const points = [], uv = [], indices = [];
    for (const [x0, x1, y0, y1] of cells) {
      const i = points.length / 3;
      for (const [x, y] of [[x0,y0], [x1,y0], [x1,y1], [x0,y1]]) {
        // The web base is lower than in Blender. Leave clearance for road subgrade.
        points.push(x, -0.065, -y);
        uv.push(x / 12, y / 12);
      }
      indices.push(i, i+1, i+2, i, i+2, i+3);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    mesh.geometry = geometry;
    root.add(mesh);
    mesh.position.set(0, 0, 0);
    mesh.quaternion.identity();
    mesh.scale.setScalar(1);
    mesh.updateMatrix();
  }
  root.userData.northGround45 = true;
}
