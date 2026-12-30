import * as THREE from 'three';
import { editBatch } from './r46Boundary.js';
import r65Flora from './r65Flora.json' with { type: 'json' };

// Cut any triangle where AT LEAST ONE vertex falls inside `inside(bx, by, bz)`,
// optionally guarded by `allowTri(ax, bx, cx)` so long road strips extending outside the zone are never damaged.
function cutBatchAnyVert(mesh, inside, maxXGuard = Infinity) {
  if (!mesh?.isMesh || !mesh.geometry?.attributes?.position) return;
  mesh.updateMatrixWorld(true);
  const p = mesh.geometry.attributes.position;
  const pt = new THREE.Vector3();
  const mask = new Uint8Array(p.count);
  const xs = maxXGuard < Infinity ? new Float32Array(p.count) : null;
  let hits = 0;
  for (let i = 0; i < p.count; i++) {
    pt.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
    if (xs) xs[i] = pt.x;
    if (inside(pt.x, -pt.z, pt.y)) {
      mask[i] = 1;
      hits++;
    }
  }
  if (!hits) return;
  const g = mesh.geometry.clone();
  const index = g.index?.array;
  const len = index?.length ?? p.count;
  const keep = [];
  for (let i = 0; i < len; i += 3) {
    const a = index?.[i] ?? i, b = index?.[i + 1] ?? i + 1, c = index?.[i + 2] ?? i + 2;
    const hit = mask[a] || mask[b] || mask[c];
    const safe = !xs || (xs[a] <= maxXGuard && xs[b] <= maxXGuard && xs[c] <= maxXGuard);
    if (!(hit && safe)) keep.push(a, b, c);
  }
  if (!keep.length) return mesh.removeFromParent();
  g.setIndex(keep);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  mesh.geometry = g;
}

// R65 Web3D Sync:
// - Part A: Final P0 (Z19-003 any-vert curbs & asphalt triangle cut), Z26-009 ghost FONT removal & sleek dark-tire sedans,
//           Z25-007 true-wing Xuezi windows, Z05-004 B12 salmon canopy (ALL 3 mat names + campusFinish lock),
//           Z08-010/Z23-007 remaining south cobalt hall & darker grey walls, Z10-010 inlet stepping stones & clustered rocks,
//           Z11-009/013/018 clean V-tiers/dirt UV/N-S SELot cars, Z14-011 proud 2048px SBS roof, Z15-009/011/014,
//           Z16-009/010/013 (clear E-W road, true G1501 East box girder, crimson flags + Dorm14 AC/grilles),
//           Z17-012 full Changqing 4-rail, Z19-012/Z20-012/015/Z21-005/009/Z22-011.
// - Part B: Remaining P2/P3 sweep Z01-Z09 & Z23-Z26 (B08 truss rings & bronze relief, B16 west loop,
//           Z23-010 colliding Changqing pier k=17 cut, Z23-012 Changqing south markings, Z24-010/011 flora & east lawn clamp,
//           Z25-014/015 east farmland + ALL 93 G1501 cars seated -0.080m, Z26-011..014).
// - Part C: Web3D surface finish lock (campusFinish=true & low envMapIntensity on warm stones so finish.json & sky never cool them!).

export function installR65(root, patch) {
  const required = [
    'R65_Z25_Xuezi_TrueWingWindows',
    'R65_Z14_Dining1_WeatheredSBSRoof',
    'R65_Z16_DormBrickPlaza_ClearRoad',
    'R65_Z16_G1501_BoxGirderEast',
    'R65_Z17_Changqing_Full4RailBarrier',
    'R65_Z22_BaitabaoBridge_MetalRailing',
    'R65_Z26_MasterGroundC_GapFill',
  ];
  if (root.userData.r65 || !required.every((n) => patch.getObjectByName(n)?.isMesh)) return;
  root.updateMatrixWorld(true);
  const get = (n) => root.getObjectByName(n);

  // 1. Remove superseded R59–R64 & legacy objects cleanly
  const exactRemovals = [
    // Z26-009 legacy 3D text ghost objects on Youpin East wall
    'NG16_East1_LangSign', 'NG16_East1_RiceTxt', 'V17_East2F_Club', 'V17_East2F_Net',
    'V17_EShopT_0', 'V17_EShopT_1', 'V17_EShopT_2', 'V17_EShopT_3', 'V17_EShopT_4',
    // Z25-007 old floating Xuezi SE windows & single-plane mullions
    'R61_Xuezi_SouthEastWindows', 'R62_Xuezi_WindowMullions',
    // Z23-007 old lighter R64 sheds (replaced by darker R65 copies)
    'R64_Z23_ShedBlueRoofs', 'R64_Z23_ShedGreyWalls',
    // Z10-010 & Z11-009 superseded rocks, stepping stones & V-tiers
    'R64_Z10_Qinhu_SteppingStones', 'R64_Z10_Qinhu_JaggedBoulders',
    'R64_Z11_NEPlaza_SolidGrayTiers', 'R64_Z11_NEPlaza_SolidRedTiers',
    // Z11-013 old UV-stretched dirt yard
    'R63_Z11_EastDirtYard',
    // Z14-011 old low SBS roof
    'R64_Z14_Dining1_SBSRoof',
    // Z15-009/011 superseded plaque & 5YNE island/curb
    'R42_Blue', 'R59_Z16_5YNE_GreenRestore', 'R59_Z16_5YNE_Curb',
    // Z16-009/013 superseded plaza, racks & Dorm 14 AC
    'R64_Z16_DormBrickPlaza', 'R64_Z16_StainlessDryingRacks', 'R64_Z16_Dorm14_AC_Grilles',
    // Z17-012 short barrier replaced by full Y[-170,610] barrier
    'R64_Z17_Changqing_4RailBarrier',
    // Z21-005 N3 shopfront blocking wall & fence
    'V26_N3_CreamCompoundWall', 'V26_N3_CompoundIronFence',
    // Z21-009 old N4 breakfast kiosk & blue depot fence (replaced by upgraded R65 meshes)
    'V26_N4_BreakfastKiosk', 'V26_N4_BusDepotBlueFence',
    // Z22-011 old concrete bridge parapet
    'R64_Z22_BaitabaoBridge_OpenParapet',
    // Z24-011 old wide east lawn (replaced by clamped X<=1311.15 Z7F_CQ_EastLawn_Split)
    'Z7F_CQ_EastLawn_Split',
  ];
  for (const nm of exactRemovals) get(nm)?.removeFromParent();

  // Remove old boxy North Axis & SE BigLot sedans replaced by sleek dark-tire R65 Web3D sedans
  const toDrop = [];
  let movedRealSE = 0;
  root.traverse((o) => {
    if (!o.name) return;
    if (o.name.startsWith('R62_NorthAxis_Sedan_') || o.name.startsWith('R63_Z11_SELotCar_')) {
      toDrop.push(o);
    }
    // Z11-018: Move aisle-blocking PH9_RealCar_045..055 cleanly into north bay row (Bl Y=148.9 -> Three z=-148.9) matching Blender!
    if (/^PH9_RealCar_0(4[5-9]|5[0-5])_/.test(o.name)) {
      const box = new THREE.Box3().setFromObject(o);
      if (!box.isEmpty()) {
        const ctr = box.getCenter(new THREE.Vector3());
        const tx = 684.5 + movedRealSE * 5.6;
        o.position.x += (tx - ctr.x);
        o.position.z += (-148.9 - ctr.z);
        movedRealSE++;
      }
    }
    // Z25-015: Seat ALL 93 G1501 highway cars cleanly down onto Z=9.275m deck (-0.080m)
    if (o.name.startsWith('R5_G1501_Traffic_') || o.name.startsWith('R7_G1501_ModernCar_')) {
      o.position.y -= 0.080;
    }
  });
  for (const o of toDrop) o.removeFromParent();

  // Z02-008: Lift Batch_B13_PlazaGrayBand_0 (+0.028m) slightly above lifted B13_CourtyardPlaza (+0.025m) so divider bands show cleanly!
  const b13Bands = get('Batch_B13_PlazaGrayBand_0');
  if (b13Bands) b13Bands.position.y += 0.028;

  // 2. Surgical cuts on base merged batches (Blender x=wx, y=-wz, z=wy)
  // P0 Z19-003: Cut stray west curb strip cleanly; tuck Nanping Rd west asphalt stub cleanly east of Fumin St sidewalk (X=-458) so ZERO triangle pokes into grass and ZERO Nanping Rd is deleted!
  const z19Curb = get('Batch_V18_CurbGranite_0');
  if (z19Curb?.isMesh) {
    cutBatchAnyVert(z19Curb, (x, y, z) => x >= -515.0 && x <= -455.0 && y >= -360.0 && y <= -328.0 && z <= 2.5, -430.0);
  }
  for (const nm of ['Batch_SYLU_Asphalt_World_0', 'Batch_V25_DarkAsphalt_0']) {
    const o = get(nm);
    if (o?.isMesh) {
      cutBatchAnyVert(o, (x, y, z) => x >= -515.0 && x <= -455.0 && y >= -360.0 && y <= -328.0 && z <= 2.5, -430.0);
      o.updateMatrixWorld(true);
      const pos = o.geometry.attributes.position;
      const inv = new THREE.Matrix4().copy(o.matrixWorld).invert();
      const pt = new THREE.Vector3();
      let moved = false;
      for (let i = 0; i < pos.count; i++) {
        pt.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
        const by = -pt.z;
        if (pt.x >= -515.0 && pt.x < -442.0 && by >= -360.0 && by <= -326.0 && pt.y <= 1.0) {
          pt.x = -442.0;
          pt.y = -0.18;
          pt.applyMatrix4(inv);
          pos.setXYZ(i, pt.x, pt.y, pt.z);
          moved = true;
        }
      }
      if (moved) {
        pos.needsUpdate = true;
        o.geometry.computeBoundingBox();
        o.geometry.computeBoundingSphere();
      }
    }
  }
  const npLamps = get('Batch_V27_GalvSteel_0');
  if (npLamps?.isMesh) {
    cutBatchAnyVert(npLamps, (x, y) => x >= -486.0 && x <= -479.0 && y >= -342.0 && y <= -334.0);
  }

  // Z08-010: Cut remaining south white hall at X[50,600], Y[-650,-350] from R6_HunnanBlueRoofIndustrialHalls
  const hunnanHalls = get('R6_HunnanBlueRoofIndustrialHalls');
  if (hunnanHalls?.isMesh) {
    editBatch(hunnanHalls, (x, y) => x >= 50.0 && x <= 600.0 && y >= -650.0 && y <= -350.0);
  }

  // Z10-010 / Z11-009: Cut stray white shore triangle on Qinhu bank (X[366,378.5], Y[202,220])
  for (const nm of ['R33_Stone', 'R29_Walk_Campus', 'B23_LakesideWalkway', 'Batch_B23_GraniteGray_0']) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y, z) => x >= 366.0 && x <= 378.5 && y >= 202.0 && y <= 220.0 && z > -0.2);
    }
  }

  // Z15-009 & Z15-014: Cut old Dorm 10 white front poles & overlapping bike-shed steel/frame/glass
  const r42W = get('R42_White');
  if (r42W?.isMesh) {
    editBatch(r42W, (x, y, z) => x >= 993.0 && x <= 1000.2 && y >= 150.5 && y <= 153.5 && z <= 3.65);
  }
  for (const nm of ['R42_Steel', 'R42_Frame', 'R42_Glass']) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y, z) => x >= 982.0 && x <= 992.2 && y >= 139.8 && y <= 145.6 && z >= 0.05 && z <= 3.1);
    }
  }

  // Z15-011: Cut interior diagonal curb line inside 5YNE island (any-vert so full spanning strip is cut!)
  const curbBatch = get('Batch_V18_CurbGranite_0');
  if (curbBatch?.isMesh) {
    cutBatchAnyVert(curbBatch, (x, y) => x >= 1154.0 && x <= 1255.0 && y >= 58.0 && y <= 83.5);
  }

  // Z20-015: Cut merged old white L-shaped lamp poles at Y=394 & Y=428 so zero double-poles with R64 tapered lamps!
  const v17Lamp = get('Batch_V17_LampPoleWhite_0');
  if (v17Lamp?.isMesh) {
    editBatch(v17Lamp, (x, y, z) => x >= -14.0 && x <= -10.0 && ((y >= 393.0 && y <= 395.0) || (y >= 427.0 && y <= 429.0)) && z <= 9.2);
  }

  // Z23-010: Cut colliding Changqing South St G1501 pier k=17 (X[1283,1293], Y[-5,25], Z<8.5)
  const cityConc = get('Batch_MatCity_Concrete_0');
  if (cityConc?.isMesh) {
    editBatch(cityConc, (x, y, z) => x >= 1283.0 && x <= 1293.0 && y >= -5.0 && y <= 25.0 && z <= 8.5);
  }

  // Z24-011: Uncover Changqing East parking strip (cut ANY-VERT of old wide grass box X[1311.5,1320], Y[180,380] so clamped R65 strip takes over!)
  const cqGrass = get('Batch_Z7R1_RoadsideGrass_0');
  if (cqGrass?.isMesh) {
    cutBatchAnyVert(cqGrass, (x, y) => x >= 1311.5 && x <= 1320.0 && y >= 180.0 && y <= 380.0);
  }
  const cqApron = get('Batch_Z7R1_PaverApron_0');
  if (cqApron?.isMesh) {
    editBatch(cqApron, (x, y, z) => x >= 1318.5 && x <= 1326.5 && y >= 283.9 && y <= 324.1 && z <= 0.16);
  }

  // Z01-008: Cut pink brick sidewalk patch inside East Parking (X[-235,-185], Y[135,205])
  for (const nm of ['Batch_Mat_V20_PinkBrickSW_0', 'Batch_MatV3_SidewalkBrick_0']) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y) => x >= -235.0 && x <= -185.0 && y >= 135.0 && y <= 205.0);
    }
  }

  // Z26-009: Cut any merged Youpin East legacy white 3D text in X[22,26], Y[350,440], Z[2.5,7.8]
  for (const nm of ['Batch_V17_SignWhiteGlow_0', 'Batch_V16_WhiteGlow_0']) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y, z) => x >= 22.0 && x <= 26.5 && y >= 350.0 && y <= 440.0 && z >= 2.5 && z <= 8.0);
    }
  }

  // 3. Configure R65 patch materials cleanly
  patch.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    if (o.name === 'R65_Z14_Dining1_WeatheredSBSRoof' || o.name === 'R65_Z16_DormBrickPlaza_ClearRoad') {
      o.position.y += 0.02;
    }
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      if (m.map) {
        m.map.colorSpace = THREE.SRGBColorSpace;
        m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
        m.map.anisotropy = 8;
      }
      if ((m.name || '').startsWith('R65_') || (m.name || '').startsWith('R64_')) {
        m.userData.campusFinish = true;
      }
    }
  });

  root.add(patch);
  root.userData.r65 = true;
}

/**
 * R65 Web3D global surface parity lock (runs LAST after r64SurfaceFinish; sets campusFinish=true so
 * finish.json / r55Palette.json NEVER overwrites our calibrated warm sandstone/limestone/canopy tones!).
 */
export function r65SurfaceFinish(m) {
  if (!m || m.userData.r65Surf) return;
  const mn = m.name || '';
  const ml = mn.toLowerCase();

  // Z02-008: Warm sandstone B13 courtyard plaza (low envMapIntensity kills blue sky cooling!)
  if (mn === 'R63_B13_WarmGraniteMat') {
    m.userData.r65Surf = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.color.setRGB(0.76, 0.65, 0.50);
    m.roughness = 0.88;
    m.envMapIntensity = 0.18;
    m.needsUpdate = true;
    return;
  }
  if (mn === 'B13_PlazaGrayBand') {
    m.userData.r65Surf = true;
    m.userData.campusFinish = true;
    m.color.setRGB(0.38, 0.35, 0.31);
    m.roughness = 0.88;
    m.envMapIntensity = 0.20;
    m.needsUpdate = true;
    return;
  }

  // Z05-004: Warm salmon-pink B12 Marxism College canopy (match ALL 3 legacy + R57/R60 material names!)
  if (ml === 'b12_canopyblushstone' || ml === 'r57_b12_canopyblushstone' || ml === 'r60_b12_canopyblushstone') {
    m.userData.r65Surf = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.color.setRGB(0.74, 0.46, 0.39);
    m.roughness = 0.78;
    m.envMapIntensity = 0.22;
    m.needsUpdate = true;
    return;
  }

  // Z06-006: Warm cream-beige limestone on Weapons Museum & Library (incl. R14_WM_GraniteDrum columns!)
  if (
    mn === 'Keep_R13_WM_CreamStone' || mn === 'R13_WM_CreamStone' || mn === 'R13_WM_WarmStoneRib' ||
    mn === 'R58_Lite_R17_Limestone' || mn === 'Mat_LibSandstone' || mn === 'Mat_V20_BeigeLimestone' ||
    mn === 'R14_WM_GraniteDrum'
  ) {
    m.userData.r65Surf = true;
    m.userData.campusFinish = true;
    m.color.setRGB(0.68, 0.58, 0.45);
    m.roughness = 0.84;
    m.envMapIntensity = 0.18;
    m.needsUpdate = true;
    return;
  }

  // Z08-008: Warm tan-granite ZXT steps & flank wing walls (locked with campusFinish=true!)
  if (mn === 'ZXT_StepGranite') {
    m.userData.r65Surf = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.color.setRGB(0.62, 0.52, 0.39);
    m.roughness = 0.88;
    m.envMapIntensity = 0.18;
    m.needsUpdate = true;
    return;
  }
  if (mn === 'ZXT_DryHungGranite') {
    m.userData.r65Surf = true;
    m.userData.campusFinish = true;
    m.color.setRGB(0.66, 0.60, 0.51);
    m.roughness = 0.84;
    m.envMapIntensity = 0.22;
    m.needsUpdate = true;
    return;
  }

  // Z16-013: Convert legacy south street blue flags to crimson cleanly without deleting lamp poles!
  if (mn === 'MatBanner_banner_blue_flag') {
    m.userData.r65Surf = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.color.setRGB(0.66, 0.11, 0.10);
    m.roughness = 0.72;
    m.needsUpdate = true;
    return;
  }

  // Z02-016 / Z05-008 / Z26-011 / Z07-015 / Z01-013 / Z01-015
  if (mn === 'B16_CoolWhitePanel') {
    m.userData.r65Surf = true;
    m.userData.campusFinish = true;
    m.color.setRGB(0.56, 0.565, 0.57);
    m.roughness = 0.74;
    m.needsUpdate = true;
    return;
  }
  if (mn === 'B11_PergolaWhite') {
    m.userData.r65Surf = true;
    m.userData.campusFinish = true;
    m.color.setRGB(0.58, 0.56, 0.53);
    m.roughness = 0.88;
    m.needsUpdate = true;
    return;
  }
  if (mn === 'V26_KinderSkyBlue') {
    m.userData.r65Surf = true;
    m.userData.campusFinish = true;
    m.color.setRGB(0.32, 0.42, 0.50);
    m.roughness = 0.80;
    m.needsUpdate = true;
    return;
  }
  if (mn === 'B08_SpandrelBronze' || mn === 'B08_SpandrelAccent') {
    m.userData.r65Surf = true;
    m.userData.campusFinish = true;
    m.color.setRGB(0.46, 0.24, 0.15);
    m.roughness = 0.36;
    m.metalness = 0.55;
    m.needsUpdate = true;
    return;
  }
  if (mn === 'B08_SpaceTrussBlack') {
    m.userData.r65Surf = true;
    m.userData.campusFinish = true;
    m.color.setRGB(0.18, 0.20, 0.22);
    m.roughness = 0.40;
    m.metalness = 0.65;
    m.envMapIntensity = 1.05;
    m.needsUpdate = true;
  }
}

export function clearR65Trees(flora) {
  if (!flora || typeof flora !== 'object') return;

  // 1. Expanded Z23 farmland purge box (X[1080,1225], Y[-660,-215])
  const delBoxes = Array.isArray(r65Flora.delete_boxes_blender) ? r65Flora.delete_boxes_blender : [];
  if (delBoxes.length) {
    for (const key of Object.keys(flora)) {
      const arr = flora[key];
      if (!Array.isArray(arr)) continue;
      flora[key] = arr.filter((entry) => {
        if (!Array.isArray(entry) || entry.length < 6) return false;
        const [x, , z] = entry;
        const by = -z;
        return !delBoxes.some(([x0, x1, y0, y1]) => x >= x0 && x <= x1 && by >= y0 && by <= y1);
      });
    }
  }

  // 2. Point deletions (Z24 road/hall trees & concrete shrubs, Z20 Huiquan conflict trees)
  const delPts = Array.isArray(r65Flora.delete_pts_blender) ? r65Flora.delete_pts_blender : [];
  if (delPts.length) {
    for (const key of Object.keys(flora)) {
      const arr = flora[key];
      if (!Array.isArray(arr)) continue;
      flora[key] = arr.filter((entry) => {
        if (!Array.isArray(entry) || entry.length < 6) return false;
        const [x, , z] = entry;
        const by = -z;
        return !delPts.some(([dx, dy, rad]) => Math.hypot(x - dx, by - dy) <= (rad || 3.0));
      });
    }
  }

  // 3. Z06-007 (REWORK): Convert ALL 10 true WM hedges (X[54,76], |Y|[12,26]) & ALL 12 LibSouth (Y[-70,-53]) -> ball_shrub!
  if (Array.isArray(flora.hedge)) {
    if (!Array.isArray(flora.ball_shrub)) flora.ball_shrub = [];
    const kept = [];
    for (const entry of flora.hedge) {
      if (!Array.isArray(entry) || entry.length < 6) continue;
      const [x, y, z] = entry;
      const by = -z;
      const isWM = (x >= 54 && x <= 76 && Math.abs(by) >= 12 && Math.abs(by) <= 26);
      const isLibS = (x >= -24 && x <= 24 && by >= -70 && by <= -53);
      if (isWM || isLibS) {
        flora.ball_shrub.push([x, y, z, 1.50, 1.18, entry[5]]);
      } else {
        kept.push(entry);
      }
    }
    flora.hedge = kept;
  }

  // 4. Trim boxes (Z09-009 Lab13 east-to-Qinhu walkway trees)
  const trims = Array.isArray(r65Flora.trim_boxes_blender) ? r65Flora.trim_boxes_blender : [];
  if (trims.length) {
    for (const key of Object.keys(flora)) {
      const arr = flora[key];
      if (!Array.isArray(arr)) continue;
      flora[key] = arr.map((entry) => {
        if (!Array.isArray(entry) || entry.length < 6) return entry;
        const [x, y, z, r, h, rot] = entry;
        const by = -z;
        for (const [x0, x1, y0, y1, maxR] of trims) {
          if (x >= x0 && x <= x1 && by >= y0 && by <= y1 && r > maxR) {
            return [x, y, z, +maxR.toFixed(2), +(h * 0.88).toFixed(2), rot];
          }
        }
        return entry;
      });
    }
  }

  // 5. Add G1501 east shelterbelt within 09_002 (Z26-013)
  const adds = Array.isArray(r65Flora.add_trees_blender) ? r65Flora.add_trees_blender : [];
  for (let i = 0; i < adds.length; i++) {
    const t = adds[i];
    const sp = t.type || 'poplar';
    if (!Array.isArray(flora[sp])) flora[sp] = [];
    const tx = +t.x;
    const tz = -t.y;
    const th = +t.h || 11.5;
    const tr = +(th * 0.30).toFixed(2);
    const row = [tx, 0, tz, tr, th, +((i * 1.63) % 6.28).toFixed(2)];
    if (!flora[sp].some(([x, , z]) => Math.hypot(x - tx, z - tz) < 2.0)) {
      flora[sp].push(row);
    }
  }
}
