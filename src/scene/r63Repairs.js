import * as THREE from 'three';
import { editBatch } from './r46Boundary.js';
import r63Flora from './r63Flora.json' with { type: 'json' };

// R63 Web3D Sync:
// - Part A: Close ALL 17 R62 non-closed items (#103 Yifan both islands lifted & emerald, #151 Z23 farmland trees purged + blue sheds,
//           #173 B13_AC_* outward facade-normal shift, #174 B13 warm 0.9m sandstone granite plaza, #164 20 North Axis sedans + cut NorthResW sky-gap + clean Youpin text,
//           #148 Taoxian St road trees removed, #294 west ginkgos shifted to X=-342 + real 'ginkgo' species + red cockscomb flower strips,
//           #170 B08/B09 granite parity, #190/#191/#192 WM column bases/capitals + trimmed curved paths + rounded WM shrubs + open Lib north canopy + plazas,
//           #197/#198/#255 ZXT warm granite steps + Z08 clamped <=14.4m + Y<-760 white boxes cut, #203 Lab13 awning vertical support posts)
//           + Critical R61 Dining 1 transform regression fixed (R59_Dining1_Skylight/SERotDrum/TreePits restored!).
// - Part B: Confirmed P2/P3 Batch 2 Z10–Z14 (#205/#207/#256/#257/#299, #208/#209/#211/#212/#300, #213/#214/#215/#258/#283, #216/#218/#260, #219–#223/#287).

export function installR63(root, patch) {
  const required = [
    'R59_Yifan_NorthIslandsGrass',
    'R63_Z09_Lab13_AwningPosts',
    'R63_Z10_EastPavilion_WhiteWall',
    'R63_Z11_NEPlaza_GrayTiers',
    'R63_Z12_SharedBikes_Frames',
    'R63_Z13_Yifan_PierCapitals',
    'R63_Z14_Dining1_WestRoofFrame',
  ];
  if (root.userData.r63 || !required.every((n) => patch.getObjectByName(n)?.isMesh)) return;
  root.updateMatrixWorld(true);
  const get = (n) => root.getObjectByName(n);

  // 1. Remove superseded / obsolete meshes from base & R56–R62 patches
  const exactRemovals = [
    // Re-exported updated closures
    'R59_Yifan_NorthIslandsGrass', 'R59_Yifan_NorthIslandsCurb', 'R30_Inset',
    'R60_Z20_HQNorth_RoofFrames', 'R61_NorthResW_RoofFrames', 'R60_FanPlaza_TreePits',
    'R62_Z01_GinkgoPits', 'R62_Z06_LibCurvedGardenPaths',
    'B13_PlazaWarmTile', 'B13_CourtyardPlaza',
    // Restored Dining 1 meshes (fixing R61 rotation regression!)
    'R59_Dining1_SkylightFrame', 'R59_Dining1_SkylightGlass', 'R59_Dining1_SERotDrum',
    'R59_Dining1_TreePitCurbs', 'R59_Dining1_TreePitSoil', 'R59_Dining1_TreeStakes',
    'R59_Dining1_IslandGrass', 'R59_Dining1_IslandHedge',
    // Z10–Z14 replaced/deleted objects
    'Z4_QinhuEastPavilion',
    'B23_NE_PlazaTier_0', 'B23_NE_PlazaTier_1', 'B23_NE_PlazaTier_2', 'B23_NE_PlazaTier_3', 'B23_NE_PlazaTier_4',
    'V24_NEApt_YellowLocks', 'V24_NEApt_PrecastSepWall',
    'B26_NorthEastWarmupPad', 'B26_BasketballKeys',
    'SMG_SharedBikes', 'SMG_Outer_GranitePlaza',
    'R8_StudentLife_09',
    'B28_CenterSign_WhiteFace', 'B28_CenterDir_RedBoard',
    'Planter_SW_Curve_Shrub',
    'R7_C04_CleanTreePitsAndStakes',
  ];
  for (const nm of exactRemovals) get(nm)?.removeFromParent();

  // Remove old dynamic/prefixed meshes replaced by repair_r63.glb or explicitly deleted (#173, #214, #221, #222, #283, #287)
  const toDrop = [];
  root.traverse((o) => {
    if (!o.name) return;
    if (
      o.name.startsWith('B13_AC_') ||
      o.name.startsWith('B28_Picnic') ||
      o.name.startsWith('B28_WestWing_') ||
      o.name.startsWith('B28_EastWing_') ||
      o.name.startsWith('R5_Pit_C04H_') ||
      o.name.startsWith('R62_NorthAxis_Sedan_') ||
      (o.name.startsWith('B25_FloodTower_') && (o.name.includes('Fixtures') || o.name.includes('Lenses'))) ||
      o.name.includes('SMG_GH_W_WinBack') ||
      o.name.includes('SMG_GH_E_WinBack') ||
      /^V11_Lamp(Pole|Head)_0(1[3-9]|20)$/.test(o.name)
    ) {
      toDrop.push(o);
    }
  });
  for (const o of toDrop) o.removeFromParent();

  // 2. Targeted editBatch cuts on merged static batches (Blender x = wx, y = -wz, z = wy)
  // #257 Z10-015: Cut the 6 leftover white pavilion posts + base + bench on Qinhu West Lawn (X[311.5,321.5], Y[82,90])
  const mastBatch = get('Batch_B23_MastWhiteSteel_0');
  if (mastBatch?.isMesh) {
    editBatch(mastBatch, (x, y) => x >= 311.5 && x <= 321.5 && y >= 82.0 && y <= 90.0);
  }
  for (const nm of ['Batch_B23_GraniteGray_0', 'Batch_B23_BoardwalkTimber_0']) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y, z) => x >= 311.5 && x <= 321.5 && y >= 82.0 && y <= 90.0 && z >= -0.2 && z <= 2.0);
    }
  }
  // #208 Z11-009: Cut old square B23_NE_PlazaTier from merged batches so V-shaped tiers show cleanly!
  for (const nm of ['Batch_B23_GraniteGray_0', 'Batch_B23_GraniteRedBrown_0']) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y) => x >= 368.0 && x <= 396.5 && y >= 190.0 && y <= 231.0);
    }
  }
  // #214 Z12-013: Cut jutting white SMG_Outer_GranitePlaza from Batch_V15_GateGranite_0!
  const gateGran = get('Batch_V15_GateGranite_0');
  if (gateGran?.isMesh) {
    editBatch(gateGran, (x, y) => x >= 454.0 && x <= 468.0 && y >= -194.0 && y <= -184.0);
  }
  // #287 Z14-021: Cut remaining B28 picnic table from Batch_V15_WoodPicnic_0!
  const picBatch = get('Batch_V15_WoodPicnic_0');
  if (picBatch?.isMesh) {
    editBatch(picBatch, (x, y) => x >= 780.0 && x <= 865.0 && y >= 75.0 && y <= 92.0);
  }
  // #221 Z14-013: Cut legacy overlapping B28 CenterSign / Directory faces from merged V15_SignWhiteGlow / R38_Service_*
  for (const nm of ['R38_Service_White', 'R38_Service_Red', 'R38_Service_Letters']) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y, z) => x >= 829.5 && x <= 839.5 && y >= 78.5 && y <= 81.5 && z >= 2.8 && z <= 9.6);
    }
  }

  // #255 Z08-010: Extend HunnanCity white box cuts past Y<-760 south to Y=-1600!
  for (const nm of [
    'Batch_PH9_HunnanCity_CoolGrey_0', 'Batch_PH9_HunnanCity_WarmBeige_0',
    'Batch_PH9_HunnanCity_CreamWhite_0', 'Batch_PH9_HunnanCity_Terracotta_0', 'Batch_PH9_HunnanCity_White_0',
  ]) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y) => x >= -400.0 && x <= 1650.0 && y >= -1600.0 && y <= -145.0);
    }
  }

  // #192 Z06-008: Open opaque grey side skirt blocking low-angle view of Library North Canopy white space truss!
  for (const nm of ['Batch_Mat_V20_BrushedSilver_0', 'V20_LibNorth_SpaceFrameTruss', 'Batch_Mat_V20_CanopyRim_0', 'V20_LibNorth_CanopyRim']) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y, z) => x >= -13.5 && x <= 13.5 && y >= 53.0 && y <= 67.0 && z >= 15.1 && z <= 16.05);
    }
  }

  // #211 Z11-013: Ensure old B26_NorthEastWarmupPad merged concrete slab if present doesn't Z-fight new dirt pad
  const concBatch = get('Batch_B26_ConcretePad_0');
  if (concBatch?.isMesh) {
    editBatch(concBatch, (x, y) => x >= 679.5 && x <= 763.0 && y >= 275.0 && y <= 303.5);
  }

  // 3. Configure R63 patch materials & textures cleanly
  patch.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    if (o.name === 'B13_PlazaWarmTile' || o.name === 'R63_Z06_LibPlazas' || o.name === 'R63_Z11_EastDirtYard') {
      o.position.y += 0.015;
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
      if (mn === 'R62_Yifan_IslandGrassMat') {
        m.map = null;
        m.color.setRGB(0.11, 0.25, 0.06);
        m.roughness = 0.90;
        m.needsUpdate = true;
      }
      if (mn.startsWith('R63_') || mn.startsWith('R62_')) {
        m.userData.campusFinish = true;
      }
    }
  });

  root.add(patch);
  root.userData.r63 = true;
}

/**
 * R63 Web3D global surface parity upgrades (called after r62SurfaceFinish in CampusScene.js).
 */
export function r63SurfaceFinish(m) {
  if (!m || m.userData.r63Surf) return;
  const mn = m.name || '';
  const ml = mn.toLowerCase();

  // #170 Z01-015: B08/B09 warm gray granite trim & portico columns + clearer B08 portico glass
  if (ml === 'b08_granitetrim' || ml === 'b08_porticocolumn' || ml === 'b09_piergranite') {
    m.userData.r63Surf = true;
    m.color.setRGB(0.56, 0.54, 0.50);
    m.roughness = 0.80;
    m.needsUpdate = true;
    return;
  }
  if (ml.includes('b08') && ml.includes('glass')) {
    m.userData.r63Surf = true;
    m.transparent = true;
    m.opacity = 0.42;
    m.roughness = 0.08;
    m.color.setRGB(0.24, 0.34, 0.40);
    m.needsUpdate = true;
    return;
  }

  // #174 Z02-008: Warm 0.9m sandstone granite plaza fallback parity
  if (mn === 'B13_PlazaWarmTile') {
    m.userData.r63Surf = true;
    m.color.setRGB(0.64, 0.58, 0.49);
    m.roughness = 0.82;
    m.needsUpdate = true;
    return;
  }

  // #190 Z06-006 & #216 Z13-008: Warm beige-taupe granite on Library/WM/Yifan limestone + softened R22_Joint
  if (mn === 'R22_Limestone' || mn === 'R17_Limestone' || ml.includes('libcreamstone') || ml === 'wm_stonewall') {
    m.userData.r63Surf = true;
    m.color.setRGB(0.53, 0.48, 0.42);
    m.roughness = 0.80;
    m.needsUpdate = true;
    return;
  }
  if (mn === 'R22_Joint') {
    m.userData.r63Surf = true;
    m.color.setRGB(0.34, 0.31, 0.27);
    m.roughness = 0.88;
    m.needsUpdate = true;
    return;
  }

  // #197 Z08-008: Zhixuetang warm granite steps & dry-hung stone parity across all static/merged names
  if (ml.startsWith('zxt_') && (ml.includes('step') || ml.includes('stair') || ml.includes('granite') || ml.includes('plinth'))) {
    m.userData.r63Surf = true;
    m.color.setRGB(0.51, 0.47, 0.41);
    m.roughness = 0.84;
    m.needsUpdate = true;
    return;
  }

  // #151 Z23-007 & #255 Z08-010: Recolor Hunnan & Z23 industrial shed roofs cobalt blue (kills white sheds!)
  if (mn === 'R6_IndBlueRoof' || mn === 'Mat_V24_ShedBlueCorrugRoof' || mn === 'V25_ShedWhite') {
    m.userData.r63Surf = true;
    m.map = null;
    m.color.setRGB(0.14, 0.30, 0.56);
    m.roughness = 0.46;
    m.metalness = 0.28;
    m.needsUpdate = true;
    return;
  }
  if (mn === 'R6_IndGreyWall') {
    m.userData.r63Surf = true;
    m.color.setRGB(0.56, 0.57, 0.58);
    m.roughness = 0.82;
    m.needsUpdate = true;
    return;
  }

  // #207 Z10-013: Deeper authentic olive-green Qinhu water
  if (mn === 'PH9_QinhuRippledWater') {
    m.userData.r63Surf = true;
    m.color.setRGB(0.032, 0.062, 0.028);
    m.roughness = 0.08;
    m.needsUpdate = true;
    return;
  }

  // #300 Z11-018: Charcoal asphalt B26_BasketballKey (removes false red blocks!)
  if (mn === 'B26_BasketballKey') {
    m.userData.r63Surf = true;
    m.color.setRGB(0.12, 0.125, 0.13);
    m.roughness = 0.88;
    m.needsUpdate = true;
    return;
  }

  // #214 Z12-013: Guardhouse low-roughness translucent dark teal reflective glass
  if (mn === 'B33_ArchGlass') {
    m.userData.r63Surf = true;
    m.transparent = true;
    m.opacity = 0.45;
    m.roughness = 0.06;
    m.color.setRGB(0.14, 0.22, 0.24);
    m.needsUpdate = true;
    return;
  }

  // #222 Z14-014: B28 charcoal concrete waist bands + smooth weathered concrete + clear reflective shop glass
  if (mn === 'V15_RedArchBand') {
    m.userData.r63Surf = true;
    m.color.setRGB(0.20, 0.20, 0.21);
    m.roughness = 0.85;
    m.needsUpdate = true;
    return;
  }
  if (mn === 'V15_SilverRibCladding' || mn === 'B28_WallUpperGray') {
    m.userData.r63Surf = true;
    m.map = null;
    m.color.setRGB(0.52, 0.52, 0.51);
    m.roughness = 0.86;
    m.needsUpdate = true;
    return;
  }
  if (mn === 'B28_ShopGlass' || mn === 'V15_ShopGlass') {
    m.userData.r63Surf = true;
    m.transparent = true;
    m.opacity = 0.38;
    m.roughness = 0.06;
    m.color.setRGB(0.14, 0.18, 0.22);
    m.needsUpdate = true;
    return;
  }

  // #103 Z13-005: Guarantee emerald turf on Yifan north-entry grass islands
  if (mn === 'R62_Yifan_IslandGrassMat') {
    m.userData.r63Surf = true;
    m.map = null;
    m.color.setRGB(0.11, 0.25, 0.06);
    m.roughness = 0.90;
    m.needsUpdate = true;
  }
}

export function clearR63Trees(flora) {
  if (!flora || typeof flora !== 'object') return;

  // 1. Delete rectangular clearance zones from r63Flora.json (#151 Z23 farmland purge: 48 trees!)
  const delBoxes = Array.isArray(r63Flora.delete_boxes_blender) ? r63Flora.delete_boxes_blender : [];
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

  // 2. Delete point clearances (Taoxian St road trees, old west ginkgos, PH9_Tree_0363, stadium encroaching elms!)
  const delPts = Array.isArray(r63Flora.delete_pts_blender) ? r63Flora.delete_pts_blender : [];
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

  // 3. #198 Z08-009: Stricter Z08 height clamp <= 14.4m + delete PH9_Tree_0363 at (111.9, -54.3)
  const maxH = r63Flora.clamp_z08_max_h || 14.4;
  for (const key of Object.keys(flora)) {
    const arr = flora[key];
    if (!Array.isArray(arr)) continue;
    flora[key] = arr
      .filter((entry) => {
        if (!Array.isArray(entry) || entry.length < 6) return false;
        const [x, , z] = entry;
        const by = -z;
        if (Math.hypot(x - 111.9, by - (-54.3)) < 6.5) return false;
        return true;
      })
      .map((entry) => {
        const [x, y, z, r, h, rot] = entry;
        const by = -z;
        if (x >= 15 && x <= 340 && by >= -390 && by <= 35 && h > maxH) {
          const fac = maxH / h;
          return [x, y, z, +(r * fac).toFixed(2), +maxH.toFixed(2), rot];
        }
        return entry;
      });
  }

  // 4. #191 Z06-007: Replace blocky Weapons Museum front box hedges with rounded ball_shrubs!
  if (Array.isArray(flora.hedge)) {
    if (!Array.isArray(flora.ball_shrub)) flora.ball_shrub = [];
    const kept = [];
    for (const entry of flora.hedge) {
      if (!Array.isArray(entry) || entry.length < 6) continue;
      const [x, y, z] = entry;
      const by = -z;
      if (x >= -104 && x <= -66 && by >= 68 && by <= 84) {
        flora.ball_shrub.push([x, y, z, 1.45, 1.15, entry[5]]);
      } else {
        kept.push(entry);
      }
    }
    flora.hedge = kept;
  }

  // 5. Add verified R63 trees preserving TRUE species ('ginkgo' stays 'ginkgo' — NOT 'maple'! #294 & #260!)
  const adds = Array.isArray(r63Flora.add_trees_blender) ? r63Flora.add_trees_blender : [];
  for (let i = 0; i < adds.length; i++) {
    const t = adds[i];
    const sp = t.type || 'elm';
    if (!Array.isArray(flora[sp])) flora[sp] = [];
    const tx = +t.x;
    const tz = -t.y;
    const th = +t.h || 9.5;
    const tr = +(th * 0.34).toFixed(2);
    const row = [tx, 0, tz, tr, th, +((i * 1.41) % 6.28).toFixed(2)];
    if (!flora[sp].some(([x, , z]) => Math.hypot(x - tx, z - tz) < 1.0)) {
      flora[sp].push(row);
    }
  }
}
