import { Vector3 } from 'three';

// The old gate shares material batches with the southern entrances. Work
// entirely in world coordinates and leave triangles from other sites intact.
export function editBatch(mesh, inside, shift = 0, dx = 0) {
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
  if (!shift && !dx && count === p.count) return mesh.removeFromParent();
  const g = mesh.geometry.clone();
  if (shift || dx) {
    for (let i = 0; i < p.count; i++) {
      if (!mask[i]) continue;
      point.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
      point.x += dx;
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
    if (m.name === 'R11W2_B31_PlazaIslandLawn') {
      m.removeFromParent();
    } else if (m.name === 'Batch_Z3_TreePitDarkSoil_0') {
      editBatch(m, (x,y) => Math.hypot(x-1238,y-240)<4.1 ||
        (x>1215 && x<1223 && y>225 && y<245));
    } else if (m.name === 'B25_SoccerTurf') {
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
      editBatch(m, (x,y,h) => x > 1279.4 && x < 1281.4 && y > 239 && y < 245 && h < 3);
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
      editBatch(m, (x,y) => (x > 1279.4 && x < 1284 && y > 274.1 && y < 280.2) ||
        (x>1210 && x<1250 && y>215 && y<254 && (
          Math.hypot(x-1238,y-240)<4.55 || Math.hypot(x-1239,y-236)<8.3 ||
          (x>1215 && x<1223 && y>225 && y<245) ||
          (x>1223 && Math.abs(Math.hypot(x-1230,y-235)-17.5)<1.7))));
    } else if (m.name === 'Batch_SYLU_MARK_MatV3_RoadPaintWhite_0') {
      editBatch(m, (x,y) => x > 1274.59 && x < 1274.78 && y > 89 && y < 315);
      editBatch(m, (x,y) => x > 1278.8 && x < 1279 && y > 264 && y < 276, -17, 2.8);
      editBatch(m, (x,y) => x > 1276 && x < 1276.2 && y > 264 && y < 276, -17);
    }
  }
  root.add(patch);
  root.userData.boundary46 = true;
}

export function clearDormWalk(flora) {
  // Match individual R48 trees, preserving neighbouring rows and rotations.
  for (const [species,x,y,dx,dy] of [
    ['pine',1218.93,230.11,0,4.4], ['elm',1221.63,228.8,0,5.9],
    ['pine',1272.28,222.95,-16,14], ['elm',1238.91,235.74,0,0],
    ['elm',1235.66,239.06,0,0], ['elm',1218.78,239.6,0,0],
    ['poplar',1242.32,234.19,0,0],
  ]) {
    const p=flora[species]?.find(([a,,c])=>Math.abs(a-x)<.02 && Math.abs(c+y)<.02);
    if (p) { p[0]+=dx; p[1]=0; p[2]-=dy; }
  }
}

// Apply after R49 and before static batching. Only move the eastern bus row.
export function installTransit(root, patch) {
  if (root.userData.transit50 || !root.userData.boundary46) return;
  const glass = patch.getObjectByName('R50_Glass');
  if (!glass?.isMesh || !patch.getObjectByName('R50_Stone')?.isMesh) return;
  glass.material.transparent = true;
  glass.material.opacity = .29;
  glass.material.depthWrite = false;
  glass.material.side = 2;
  root.updateMatrixWorld(true);
  const meshes = [];
  root.traverse(m => { if (m.isMesh) meshes.push(m); });
  for (const m of meshes) {
    if (m.name.startsWith('V19_DepotBuses_') || m.name === 'Batch_V18_WindowDarkRecess_0') {
      editBatch(m, (x,y,h)=> x>1261 && x<1273 && y>342 && y<374 && h<3.1, 0, -6.3);
    } else if (m.name.startsWith('EG42_SharedBikes')) {
      m.position.x -= 2.72;
      m.position.z += 19;
      m.updateMatrix();
    } else if (m.name === 'R46_White') {
      editBatch(m, (x,y)=> x>1272.7 && x<1275 && y>263 && y<272, -19, -2.72);
    } else if (m.name === 'Batch_SYLU_MARK_MatV3_RoadPaintWhite_0') {
      editBatch(m, (x,y)=> x>1276 && x<1281.8 && y>247 && y<259);
      editBatch(m, (x,y)=>Math.abs(x-1275.6)<.03 && y>328 && y<336, 0, -1.75);
    } else if (m.name === 'Batch_SYLU_MARK_V27_YellowLine_0') {
      editBatch(m, (x,y)=>x>1292 && x<1293 && Math.abs(y-342)<.03, 4.5);
    }
  }
  root.add(patch);
  root.userData.transit50 = true;
}

// The stone batch also holds the circular plaza and both entrance aprons.
// Match only the four corners of the 32 × 22 m service slab, in its local axes.
export function installHallGround(root, patch) {
  if (root.userData.hall51) return;
  const stone = root.getObjectByName('Batch_R15_CircPlaza_Stone_0');
  if (!stone?.isMesh || !patch.getObjectByName('R51_Granite')?.isMesh ||
      !patch.getObjectByName('R51_Hedges')?.isMesh) return;
  root.updateMatrixWorld(true);
  editBatch(stone, (x,y,h) => {
    const u = (x+436-y+228)*Math.SQRT1_2;
    const v = (x+436+y-228)*Math.SQRT1_2;
    return h>-.04 && h<.13 && Math.abs(Math.abs(u)-16)<.05 && Math.abs(Math.abs(v)-11)<.05;
  });
  root.add(patch);
  root.userData.hall51 = true;
}

// The actual curved Blender hedges replace five bounding-box proxies, and the
// three trees planted on the northwest sidewalk move east onto the park lawn.
export function clearHallProxies(flora) {
  if (flora.hedge) {
    flora.hedge = flora.hedge.filter(([x,,z,r]) => !(
      (Math.abs(x+369.98)<.02 && Math.abs(z+212.63)<.02 && Math.abs(r-10.52)<.02) ||
      (Math.abs(Math.abs(x+382)-7.78)<.02 && Math.abs(Math.abs(z+229)-7.78)<.02 && Math.abs(r-6.38)<.02)
    ));
  }
  for (const [species, y] of [['maple', 241.29], ['elm', 243.82], ['maple', 254.19]]) {
    const p = flora[species]?.find(([a,,c]) => Math.abs(a+431.48)<.04 && Math.abs(c+y)<.04);
    if (p) { p[0] += 4.1; p[1] = 0; }
  }
}
