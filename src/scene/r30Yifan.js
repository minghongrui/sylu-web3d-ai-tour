// Coordinate limits include the quantization error of the campus Draco mesh.
// Keep the remaining geometry in each shared batch, including the south median.
const cuts = [
  ['Batch_Mat_V20_AsphaltClean_0', 513.5, 683.8, -73.3, 67, 12],
  ['Batch_V24_1_DarkAsphalt_0', 539.4, 617.7, -82, 28.5, 12],
  ['Batch_V24_1_GraniteCurb_0', 585.7, 594.3, -6.3, 24.3, 12],
  ['Batch_V24_1_MedianSoil_0', 586, 594, -6, 24, 12],
  ['R2_StrictRecessedInteriors', 569.8, 588.2, -20.2, 16.2, 8],
];

export function installYifanCourt(root, patch) {
  for (const key of ['Court','Curve','Trim','Lawn','Curb','Bay','Joint','Paint','Inset','Nosing']) {
    if (!patch.getObjectByName('R30_' + key)?.isMesh) throw new Error('Missing Yifan layer ' + key);
  }
  const changes = [];
  for (const [name, left, right, near, far, expected] of cuts) {
    let removed = 0;
    root.getObjectByName(name)?.traverse(mesh => {
      if (!mesh.isMesh) return;
      const g = mesh.geometry;
      const p = g.getAttribute('position');
      const within = i => p.getX(i) >= left && p.getX(i) <= right &&
        p.getZ(i) >= near && p.getZ(i) <= far;
      const keep = [];
      const indices = g.index.array;
      for (let i = 0; i < indices.length; i += 3) {
        const a = indices[i], b = indices[i+1], c = indices[i+2];
        if (within(a) && within(b) && within(c)) removed++;
        else keep.push(a, b, c);
      }
      if (keep.length !== indices.length) changes.push([g, keep]);
    });
    if (removed !== expected) throw new Error('Unexpected Yifan geometry ' + name + ' ' + removed);
  }
  const landing = root.getObjectByName('R20_YifanLanding')?.geometry;
  if (!landing) throw new Error('Missing Yifan landing');
  for (const [geometry, indices] of changes) geometry.setIndex(indices);
  const pos = landing.getAttribute('position');
  for (let i = 0; i < pos.count; i++) if (pos.getX(i) > 513) pos.setY(i, .099);
  pos.needsUpdate = true;
  landing.computeVertexNormals();
  const glass = root.getObjectByName('R24Web_R24_YifanGlass')?.material;
  if (glass) {
    glass.color.setRGB(.041, .095, .109);
    glass.roughness = .099;
    glass.metalness = .15;
  }
  root.add(patch);
  root.userData.yifanCourt = true;
}

export function moveYifanShrubs(flora) {
  const locations = [[584,35],[583,13],[577,11],[594,-18],[595,-24]];
  for (const shrub of flora.ball_shrub ?? []) {
    if (shrub[0] !== 589.79) continue;
    const target = locations[[20,14.5,9,3.5,-2].indexOf(shrub[2])];
    if (target) shrub.splice(0, 3, target[0], .129, target[1]);
  }
}
