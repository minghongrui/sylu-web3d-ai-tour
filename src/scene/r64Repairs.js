import * as THREE from 'three';
import { editBatch } from './r46Boundary.js';
import r64Flora from './r64Flora.json' with { type: 'json' };

// R64 Web3D Sync:
// - Part A: Close ALL 15 R63 reworks + R63 partials (Z13-005 hollow curb Yifan grass islands, Z02-008 B13_CourtyardPlaza warm granite + lift,
//           Z06-006/007/008 WM true portico columns (58.6,+-4.85) + WM/LibSouth shrubs + open Lib north canopy skirt,
//           Z08-008 ZXT warm granite steps/wings, Z08-010/Z23-007 cut R5_UrbanSkyline G1501-south + cobalt Z23 shed roofs + blue R61_EastInd_RoofSilver,
//           Z26-009 clean V17_EastStrip_Podium wall + glossy metallic North Axis sedans, Z10-010/Z11-009/Z11-011/Z11-018/Z12-015/Z14-011/012/017)
// - Part B: Confirmed P2/P3 Batch 3 Z15–Z22 (Dorm 10 portal/bike shed, 5YNE angled green, Z16 dorm plaza/racks/G1501 box girder/Dorm 14 AC/crimson flags,
//           Dorm 17 black calligraphy, Changqing 4-rail barrier, Z18-19 ferns/berms, Z20 food cart/lamps, Z21 N3 trees & kiosk, Z22 open bridge parapet).

export function installR64(root, patch) {
  const required = [
    'R64_Z13_YifanIslands_LushGrass',
    'R64_Z23_ShedBlueRoofs',
    'R64_Z06_WM_TruePorticoCapitals',
    'R64_Z11_NEPlaza_SolidGrayTiers',
    'R64_Z14_Dining1_SBSRoof',
    'R64_Z17_Changqing_4RailBarrier',
    'R64_Z22_BaitabaoBridge_OpenParapet',
  ];
  if (root.userData.r64 || !required.every((n) => patch.getObjectByName(n)?.isMesh)) return;
  root.updateMatrixWorld(true);
  const get = (n) => root.getObjectByName(n);

  // 1. Remove superseded / obsolete meshes from base & R56–R63 patches
  const exactRemovals = [
    // Z13-005 old solid curb & buried grass
    'R59_Yifan_NorthIslandsCurb', 'R59_Yifan_NorthIslandsGrass',
    // Z06-006/008 old wrongly placed WM cols & old solid canopy skirt
    'R63_Z06_WM_ColumnBasesCapitals', 'V20_LibNorth_SpaceFrameTruss',
    // Z26-009 old EastStrip podium wall & old white cars
    'V17_EastStrip_Podium',
    // Z01-018, Z10-010, Z11-009, Z11-011, Z12-015, Z14-011/012
    'R63_Z01_EntryRedFlowers',
    'R63_Z10_Qinhu_SLGSign', 'R63_Z10_Qinhu_SLGSignBase', 'R63_Z10_Qinhu_LandscapeBoulders', 'R63_Z10_Qinhu_SteppingStones',
    'R63_Z11_NEPlaza_GrayTiers', 'R63_Z11_NEPlaza_RedTiers',
    'V24_NEApt_PrecastSepWall',
    'R63_Z12_PumpHouse_AsphaltPad',
    'R63_Z14_Dining1_WestRoofFrame',
    'R59_Dining1_TreePitCurbs', 'R59_Dining1_TreePitSoil', 'R59_Dining1_TreeStakes',
    // Z15-Z22 replaced/deleted objects
    'R42_Blue', 'R42_Shade', 'R59_Z16_5YNE_GreenRestore',
    'R46_Dorm17Name', 'Z7F_Changqing_SmoothGuardrail_White',
    'NG16_FoodCart_Base', 'NG16_FoodCart_Glass', 'NG16_FoodCart_Canopy',
    'NG16_YellowLine_East', 'NG16_YellowLine_West',
    'V17_TriLampPole_394', 'V17_TriLampArm_394', 'V17_TriLampPole_428', 'V17_TriLampArm_428',
    'V26_N4_BreakfastKiosk', 'V27_BaitapuBridge_ConcreteBollards',
  ];
  for (const nm of exactRemovals) get(nm)?.removeFromParent();

  // Remove old cars, P_LampBlue flags, and R61 Nanping poplars replaced by repair_r64.glb
  const toDrop = [];
  root.traverse((o) => {
    if (!o.name) return;
    if (
      o.name.startsWith('R62_NorthAxis_Sedan_') ||
      o.name.startsWith('R63_Z11_SELotCar_') ||
      o.name.includes('P_LampBlue') ||
      o.name.startsWith('R61_Z22_NanpingPoplar_')
    ) {
      toDrop.push(o);
    }
  });
  for (const o of toDrop) o.removeFromParent();

  // 2. Lift B13_CourtyardPlaza cleanly (+0.025m) to stop Z-fighting against Batch_B13_PlazaGrayBand_0 (#174 Z02-008!)
  const b13Court = get('B13_CourtyardPlaza');
  if (b13Court) b13Court.position.y += 0.025;

  // Lift R63_Z11_EastDirtYard cleanly above base grass (+0.04m) (#211 Z11-013!)
  const eastDirt = get('R63_Z11_EastDirtYard');
  if (eastDirt) eastDirt.position.y += 0.04;

  // 3. Targeted editBatch cuts on merged static batches & R61 skyline (Blender x = wx, y = -wz, z = wy)
  // Z08-010: Cut ALL R5_UrbanSkyline_0..3 G1501-south white boxes (X[-400,2200], Y<-145)!
  for (const nm of ['R5_UrbanSkyline_0', 'R5_UrbanSkyline_1', 'R5_UrbanSkyline_2', 'R5_UrbanSkyline_3']) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y) => x >= -400.0 && x <= 2200.0 && y <= -145.0);
    }
  }
  // Z06-008: Open any remaining merged brushed silver/truss solid side skirt on Library North Canopy (Z[14.8, 16.25])
  for (const nm of ['Batch_Mat_V20_BrushedSilver_0', 'Batch_Mat_V20_TrussDarkSteel_0']) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y, z) => x >= -13.0 && x <= 13.0 && y >= 53.0 && y <= 67.0 && z >= 14.8 && z <= 16.25);
    }
  }
  // Z20-010: Cut NG16_FoodCart if merged into V16_DarkSteel / V16_RedShopGlow
  for (const nm of ['Batch_V16_DarkSteel_0', 'Batch_V16_RedShopGlow_0']) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y) => x >= -17.0 && x <= -14.5 && y >= 366.0 && y <= 370.0);
    }
  }
  // Z22-011: Cut legacy Baitabao bridge solid bollards if merged
  const bridgeBol = get('Batch_V27_BridgeConcrete_0');
  if (bridgeBol?.isMesh) {
    editBatch(bridgeBol, (x, y, z) => x >= -373.5 && x <= -316.5 && y >= -357.2 && y <= -355.8 && z >= 0.0 && z <= 1.2);
  }
  // Z11-011: Cut ENTIRE legacy merged V24_NEApt_PrecastSepWall (X[400,540], Y[214,332]) because repair_r64.glb
  // supplies the complete rebuilt R64_Z11_PrecastSepWall_Opened with X>=497.5, Y<=233.5 wide open!
  const sepBatch = get('Batch_Mat_V22_PrecastWallGray_0');
  if (sepBatch?.isMesh) {
    editBatch(sepBatch, (x, y) => x >= 400.0 && x <= 540.0 && y >= 214.0 && y <= 332.0);
  }
  // Z23-007: Cut Z23 shed footprint out of base R6_HunnanBlueRoofIndustrialHalls so cobalt R64_Z23_ShedBlueRoofs has zero overlap
  const hunnanHalls = get('R6_HunnanBlueRoofIndustrialHalls');
  if (hunnanHalls?.isMesh) {
    editBatch(hunnanHalls, (x, y) => x >= 550.0 && x <= 1040.0 && y >= -580.0 && y <= -360.0);
  }
  // Z19-003 (P0): Ensure zero curb remnants in X[-512,-498], Y[-365,-330]
  const curbBatch = get('Batch_V18_CurbGranite_0');
  if (curbBatch?.isMesh) {
    editBatch(curbBatch, (x, y) => x >= -512.0 && x <= -498.0 && y >= -365.0 && y <= -330.0);
  }

  // 4. Configure R64 patch materials & textures cleanly
  patch.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    if (o.name === 'R64_Z16_DormBrickPlaza' || o.name === 'R64_Z14_Dining1_SBSRoof') {
      o.position.y += 0.02;
    }
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      const mn = m.name || '';
      if (m.map) {
        m.map.colorSpace = THREE.SRGBColorSpace;
        m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
        m.map.anisotropy = 8;
      }
      if (mn === 'R64_Z15_TranslucentPC') {
        m.transparent = true;
        m.opacity = 0.48;
      }
      if (mn.startsWith('R64_')) {
        m.userData.campusFinish = true;
      }
    }
  });

  root.add(patch);
  root.userData.r64 = true;
}

/**
 * R64 Web3D global surface parity upgrades (called after r63SurfaceFinish in CampusScene.js).
 */
export function r64SurfaceFinish(m) {
  if (!m || m.userData.r64Surf) return;
  const mn = m.name || '';
  const ml = mn.toLowerCase();

  // Z02-008: Strong warm sandstone beige tint on B13_CourtyardPlaza & warm gray-brown bands
  if (mn === 'R63_B13_WarmGraniteMat') {
    m.userData.r64Surf = true;
    m.color.setRGB(1.0, 0.91, 0.77); // counteracts cool blue Web3D sky ambient so granite reads distinctly warm!
    m.roughness = 0.84;
    m.needsUpdate = true;
    return;
  }
  if (mn === 'B13_PlazaGrayBand') {
    m.userData.r64Surf = true;
    m.color.setRGB(0.36, 0.34, 0.31);
    m.roughness = 0.86;
    m.needsUpdate = true;
    return;
  }

  // Z06-006: Full Web3D material parity for Library & Weapons Museum warm cream-beige limestone
  if (
    mn === 'Keep_R13_WM_CreamStone' || mn === 'R13_WM_CreamStone' || mn === 'R13_WM_WarmStoneRib' ||
    mn === 'R58_Lite_R17_Limestone' || mn === 'Mat_LibSandstone' || mn === 'Mat_V20_BeigeLimestone'
  ) {
    m.userData.r64Surf = true;
    m.color.setRGB(0.56, 0.51, 0.44);
    m.roughness = 0.82;
    m.needsUpdate = true;
    return;
  }

  // Z08-008: Kill blown-out white ZXT_StepGranite & wing walls in Web3D (warm tan-granite parity with Cycles!)
  if (mn === 'ZXT_StepGranite') {
    m.userData.r64Surf = true;
    m.map = null;
    m.color.setRGB(0.36, 0.31, 0.25);
    m.roughness = 0.88;
    m.needsUpdate = true;
    return;
  }

  // Z08-010: Recolor R61_EastInd_RoofSilver to weathered steel-blue/slate so no bright white industrial boxes appear!
  if (mn === 'R61_EastInd_RoofSilver') {
    m.userData.r64Surf = true;
    m.color.setRGB(0.30, 0.40, 0.54);
    m.roughness = 0.52;
    m.metalness = 0.32;
    m.needsUpdate = true;
    return;
  }

  // Z05-004: Ensure B12 Marxism College canopy blush stone reads warm pale salmon-pink
  if (ml === 'b12_canopyblushstone') {
    m.userData.r64Surf = true;
    m.map = null;
    m.color.setRGB(0.66, 0.46, 0.41);
    m.roughness = 0.78;
    m.needsUpdate = true;
    return;
  }

  // Z26-009: Clean charcoal matte on V17_PodiumCharcoal
  if (mn === 'V17_PodiumCharcoal') {
    m.userData.r64Surf = true;
    m.map = null;
    m.color.setRGB(0.18, 0.19, 0.21);
    m.roughness = 0.82;
    m.needsUpdate = true;
  }
}

export function clearR64Trees(flora) {
  if (!flora || typeof flora !== 'object') return;

  // 1. Expanded Z23 farmland purge box (X[500,1140], Y[-660,-210]) removes ALL remaining stragglers!
  const delBoxes = Array.isArray(r64Flora.delete_boxes_blender) ? r64Flora.delete_boxes_blender : [];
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

  // 2. Point deletions (Nanping road poplars, Z18-19 ferns, old N3 curb trees)
  const delPts = Array.isArray(r64Flora.delete_pts_blender) ? r64Flora.delete_pts_blender : [];
  if (delPts.length) {
    for (const key of Object.keys(flora)) {
      const arr = flora[key];
      if (!Array.isArray(arr)) continue;
      flora[key] = arr.filter((entry) => {
        if (!Array.isArray(entry) || entry.length < 6) return false;
        const [x, , z] = entry;
        const by = -z;
        return !delPts.some(([dx, dy, rad]) => Math.hypot(x - dx, by - dy) <= (rad || 3.5));
      });
    }
  }

  // 3. Z06-007: Convert TRUE Weapons Museum front box hedges (X[54,72], Y[-16,16]) & Library South (X[-22,22], Y[-70,-56]) -> ball_shrub!
  if (Array.isArray(flora.hedge)) {
    if (!Array.isArray(flora.ball_shrub)) flora.ball_shrub = [];
    const kept = [];
    for (const entry of flora.hedge) {
      if (!Array.isArray(entry) || entry.length < 6) continue;
      const [x, y, z] = entry;
      const by = -z;
      const isWM = (x >= 54 && x <= 72 && by >= -16 && by <= 16);
      const isLibS = (x >= -22 && x <= 22 && by >= -70 && by <= -56);
      if (isWM || isLibS) {
        flora.ball_shrub.push([x, y, z, 1.45, 1.15, entry[5]]);
      } else {
        kept.push(entry);
      }
    }
    flora.hedge = kept;
  }

  // 4. Z14-017: Trim B30 edge tree crowns inside trim_boxes_blender ([x0,x1,y0,y1,maxR])
  const trims = Array.isArray(r64Flora.trim_boxes_blender) ? r64Flora.trim_boxes_blender : [];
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
            return [x, y, z, +maxR.toFixed(2), +(h * 0.85).toFixed(2), rot];
          }
        }
        return entry;
      });
    }
  }

  // 5. Add shifted N3 trees cleanly
  const adds = Array.isArray(r64Flora.add_trees_blender) ? r64Flora.add_trees_blender : [];
  for (let i = 0; i < adds.length; i++) {
    const t = adds[i];
    const sp = t.type || 'elm';
    if (!Array.isArray(flora[sp])) flora[sp] = [];
    const tx = +t.x;
    const tz = -t.y;
    const th = +t.h || 9.5;
    const tr = +(th * 0.34).toFixed(2);
    const row = [tx, 0, tz, tr, th, +((i * 1.47) % 6.28).toFixed(2)];
    if (!flora[sp].some(([x, , z]) => Math.hypot(x - tx, z - tz) < 1.0)) {
      flora[sp].push(row);
    }
  }
}
