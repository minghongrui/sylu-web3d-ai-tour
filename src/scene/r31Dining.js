// R30 campus GLB batches share the entrance slab material with the lintel.
// The last two entries target multi-material objects, not single-material batches.
const cuts = [
  ['Batch_V15_LightConcrete_0', 12, [829.7,838.3,-169.7,-168.9]],
  ['Batch_V15_DarkReveal_0', 48, [829.7,838.3,-169.7,-168.9]],
  ['Batch_B27_PlanterBrick_0', 60, [834.8,839.3,-167.6,-165.3]],
  ['Batch_B27_WeatheredRoof_0', 824, [839,931,-237,-149,9]],
  ['R2_StrictRecessedInteriors', 180, [835,896,-191,-176,10]],
  ['R7_C04_DormACAndRoofHVAC', 72, [835,896,-191,-176,10]],
];
const obsolete = [
  'Batch_V15_Canteen_Green1F_0', 'Batch_V15_SignLetterRed_0',
  'Batch_V15_SignLetterSilver_0', 'Batch_V25_BrushedSilver_0',
  'Batch_Z6_CateringSignDarkCharcoal_0', 'B27_Medallion_Gold',
];

export function installDiningHall(root, patch) {
  if (root.userData.diningHall31) return;
  for (const key of ['Porcelain','Roof','Band','Coping','Sign','Granite','Ink','Leaf']) {
    if (!patch.getObjectByName('R31_Dining_' + key)?.isMesh) {
      throw new Error('Missing dining layer ' + key);
    }
  }
  const edits = [];
  for (const [name, expected, [left,right,near,far,minY = -Infinity]] of cuts) {
    let removed = 0;
    root.getObjectByName(name)?.traverse(mesh => {
      if (!mesh.isMesh) return;
      const g = mesh.geometry;
      const p = g.getAttribute('position');
      const inside = i => p.getX(i) >= left && p.getX(i) <= right &&
        p.getZ(i) >= near && p.getZ(i) <= far && p.getY(i) > minY &&
        // Keep the portico reveal end cap in the same box.
        (name !== 'Batch_V15_DarkReveal_0' || Math.abs(p.getY(i) - 8.85) > .2);
      const keep = [], indices = g.index.array;
      for (let i = 0; i < indices.length; i += 3) {
        const a = indices[i], b = indices[i+1], c = indices[i+2];
        if (inside(a) && inside(b) && inside(c)) removed++;
        else keep.push(a,b,c);
      }
      if (keep.length !== indices.length) edits.push([g, keep]);
    });
    if (removed !== expected) throw new Error('Dining batch mismatch ' + name + ' ' + removed);
  }
  const roof = patch.getObjectByName('R31_Dining_Roof');
  if (!roof.geometry.getAttribute('uv')) throw new Error('Missing dining roof UVs');
  roof.material = root.getObjectByName('Batch_B27_WeatheredRoof_0').material;
  for (const [g, keep] of edits) g.setIndex(keep);
  for (const name of obsolete) root.getObjectByName(name)?.removeFromParent();
  const bikes = root.getObjectByName('B27_Bikes_Row2');
  if (bikes) {
    bikes.position.x -= 7.2;
    bikes.position.z += 15.6;
    bikes.position.y += .137;
  }
  root.add(patch);
  root.userData.diningHall31 = true;
}
