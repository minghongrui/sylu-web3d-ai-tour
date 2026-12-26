import { Vector3 } from 'three';

// The old gate shares material batches with the southern entrances. Work
// entirely in world coordinates and leave triangles from other sites intact.
function editBatch(mesh, inside, shift = 0, dx = 0, dz = 0) {
  const p = mesh.geometry.attributes.position;
  const point = new Vector3(), inverse = mesh.matrixWorld.clone().invert();
  const mask = new Uint8Array(p.count);
  let count = 0;
  for (let i = 0; i < p.count; i++) {
    point.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
    if (!inside(point.x, -point.z, point.y)) continue;
    mask[i] = 1;
    count++;
  }
  if (!count) return;
  if (!shift && !dx && !dz && count === p.count) return mesh.removeFromParent();
  const g = mesh.geometry.clone();
  if (shift || dx || dz) {
    for (let i = 0; i < p.count; i++) {
      if (!mask[i]) continue;
      point.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
      point.x += dx;
      point.y += dz;
      point.z -= shift;
      point.applyMatrix4(inverse);
      g.attributes.position.setXYZ(i, point.x, point.y, point.z);
    }
  } else {
    const keep = [], index = g.index?.array;
    for (let i = 0; i < (index?.length ?? p.count); i += 3) {
      const a = index?.[i] ?? i, b = index?.[i+1] ?? i+1, c = index?.[i+2] ?? i+2;
      if (!(mask[a] && mask[b] && mask[c])) keep.push(a,b,c);
    }
    if (!keep.length) return mesh.removeFromParent();
    g.setIndex(keep);
  }
  g.computeBoundingSphere();
  g.computeBoundingBox();
  mesh.geometry = g;
}

export function installBoundary(root, patch) {
  if (root.userData.boundary46) return;
  for (const name of ['R46_Limestone','R46_Iron','R46_Steel','R46_Window']) {
    if (!patch.getObjectByName(name)?.isMesh) throw new Error('Boundary missing ' + name);
  }
  const infill = patch.getObjectByName('R46_Infill');
  const road = root.getObjectByName('Batch_SYLU_Asphalt_World_0');
  if (!infill?.isMesh || !road?.isMesh) throw new Error('East road surface missing');
  infill.material = road.material;
  root.updateMatrixWorld(true);
  const meshes = [];
  root.traverse(o => { if (o.isMesh) meshes.push(o); });
  for (const m of meshes) {
    const mat = m.material.name || '';
    if (m.name === 'B25_SoccerTurf') {
      m.removeFromParent();
    } else if (m.name === 'B26_FootballTurfPad') {
      // Restore Blender grade; the old web offset buried all six sets of lines.
      m.position.y = .047;
      m.updateMatrix();
    } else if (m.name.startsWith('EG42_SharedBikes')) {
      m.position.x -= 5.6;
      m.position.z -= 15;
      m.updateMatrix();
    } else if (['V15_BusStopBlue','V15_SignWhiteGlow','V15_WoodPicnic','V15_DarkSteel'].includes(mat)) {
      // Only the east shelter within these shared material batches.
      editBatch(m, (x,y,h) => x > 1279.4 && x < 1281.4 && y > 239 && y < 245 && h < 3, 0, -6.37, .036);
    } else if (m.name.startsWith('EG_') || ['V25_EastPerimeterWallCaps',
      'V22_Phase2_NorthPrecastWall','V24_NEApt_CreamNorthWall'].includes(m.name)) {
      m.removeFromParent();
    } else if (mat.startsWith('B33_') || mat === 'Z7R1_CalligGold') {
      editBatch(m, (x,y) => x > 1275 && x < 1285 && y > 255 && y < 284);
    } else if (['MatV3_FenceIron','MatV3_Granite'].includes(mat)) {
      editBatch(m, (x,y) => y > 337.8 && y < 338.8 || x > 1278 && x < 1280 && y > 288 && y < 325);
    } else if (['V15_FenceStone','Z7R1_WroughtIronBlack'].includes(mat)) {
      editBatch(m, (x,y) => x > 1278 && x < 1280 && y > 68 && y < 255);
    } else if (mat === 'V25_EastWallTan') {
      editBatch(m, (x,y) => x >= 1193 && y > 63 && (x > 1273.7 || y > 329));
    } else if (m.name === 'Batch_SYLU_MARK_V27_YellowLine_0') {
      editBatch(m, (x,y) => Math.abs(x-1281.9) < .13 &&
        (Math.abs(y-260) < .01 || Math.abs(y-280) < .01), -17);
    } else if (m.name === 'Batch_V18_CurbGranite_0') {
      editBatch(m, (x,y) => x > 1279.4 && x < 1284 && y > 274.1 && y < 280.2);
    } else if (m.name === 'Batch_SYLU_MARK_MatV3_RoadPaintWhite_0') {
      editBatch(m, (x,y) => x > 1274.59 && x < 1274.78 && y > 89 && y < 315);
      editBatch(m, (x,y) => x > 1278.8 && x < 1279 && y > 264 && y < 276, -17, 2.8);
      editBatch(m, (x,y) => x > 1276 && x < 1276.2 && y > 264 && y < 276, -17);
    }
  }
  root.add(patch);
  root.userData.boundary46 = true;
}
