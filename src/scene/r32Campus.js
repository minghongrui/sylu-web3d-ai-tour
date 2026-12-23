import { MeshStandardMaterial } from 'three';

// Run after R30 and R31, whose triangle counts refer to the original batches.
// The R32 road export retains the R29 batch naming convention.
export function installCampusRepairs(root, patch) {
  if (root.userData.campusRepairs32) return;
  const layer = key => {
    const mesh = patch.getObjectByName('R29Web_' + key);
    if (!mesh?.geometry?.getAttribute('uv')) throw new Error('Missing R32 layer ' + key);
    return mesh;
  };
  const swaps = ['Mat_V20_AsphaltClean', 'R13_Hosp_DarkAsphalt', 'SYLU_MARK_B22_RoadPaint'].map(key => {
    const base = root.getObjectByName('Batch_' + key + '_0');
    if (!base?.isMesh) throw new Error('Missing campus batch ' + key);
    return [base, layer(key).geometry];
  });
  const roof = layer('Roof'), flashing = layer('Flashing');
  // The legacy V7 batch contains exactly two full-width sheets over rooftop equipment.
  const oldCaps = root.getObjectByName('Batch_MatV7_DarkSlateRoof_0');
  if (oldCaps && oldCaps.geometry?.index?.count !== 72) {
    throw new Error('Unexpected west wing roof geometry');
  }
  const edits = [];
  let removed = 0;
  // R7 also contains library HVAC at x = ±36. Keep these and their materials.
  root.getObjectByName('R7_C04_DormACAndRoofHVAC')?.traverse(mesh => {
    if (!mesh.isMesh) return;
    const g = mesh.geometry, p = g.getAttribute('position');
    const inRow = i => p.getX(i) > 946 && p.getX(i) < 947 &&
      p.getZ(i) > -157 && p.getZ(i) < -95;
    const keep = [], index = g.index.array;
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i], b = index[i + 1], c = index[i + 2];
      if (inRow(a) && inRow(b) && inRow(c)) removed++;
      else keep.push(a, b, c);
    }
    edits.push([g, keep]);
  });
  if (removed !== 3872) throw new Error('Unexpected dorm AC triangle count ' + removed);
  for (const [g, keep] of edits) g.setIndex(keep);
  for (const [mesh, geometry] of swaps) mesh.geometry = geometry;
  root.getObjectByName('R5_C04_DormACDownspouts')?.removeFromParent();
  roof.material = root.getObjectByName('Batch_B27_WeatheredRoof_0')?.material ??
    new MeshStandardMaterial({ color: 0x666462, roughness: .86 });
  flashing.material = new MeshStandardMaterial({ color: 0x999da1, roughness: .45, metalness: .32 });
  oldCaps?.removeFromParent();
  root.add(roof, flashing);
  root.userData.campusRepairs32 = true;
}
