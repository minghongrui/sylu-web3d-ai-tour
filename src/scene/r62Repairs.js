import * as THREE from 'three';
import { editBatch } from './r46Boundary.js';
import { reshape } from './r52Landmarks.js';
import r62Flora from './r62Flora.json' with { type: 'json' };

// R62 Web3D Sync:
// - Part A: P0/P1 surgical closures (#148 Z22 Nanping sidewalk pits & river trees, #156/#129/#154 R7_SE_InterchangeRampsAndToll + R50/R46 Minecraft trees + Changqing south lamps,
//           #155/#157 SW factory tree & east pad, #159/#162/#163/#164 PH9_SouthHunnan_Compounds_1 + Youpin East signs X=+24.48 + per-bldg NorthResW frames + U-arch rail & sculpted island + V18 blocky cars,
//           #44 smooth cast-steel Type-59 tanks, #86 dark wet-granite archbridge bank, #36/#57/#60/#63/#64/#78/#103/#130/#132/#147/#151/#152)
// - Part B: Confirmed P2/P3 Z01–Z09 fixes (#169/#170/#294, #173/#174/#295, #182/#183, #190/#191/#192, #194/#195/#196/#253/#297/#298, #197/#198/#199/#255/#280, #200/#201/#202/#203)
// - Part C: Web3D material parity (B21 warm taupe cladding, HQ/N3 warm cream parity, Z23 corrugated blue sheds, Weapons Museum crystal lobby glass, weathered flat roofs)

export function installR62(root, patch) {
  const required = [
    'R61_Nanping_SouthTreePits', 'R61_WP_RefinedTanksHull',
    'R62_ArchBridge_DarkRetainingBank', 'R62_NorthAxis_IslandShrubs',
    'R61_NorthAxis_CentralArchedRailing', 'R62_Z06_LibCurvedGardenPaths',
    'R62_Z09_Lab13QinhuConnector',
  ];
  if (root.userData.r62 || !required.every((n) => patch.getObjectByName(n)?.isMesh)) return;
  root.updateMatrixWorld(true);
  const get = (n) => root.getObjectByName(n);

  // 1. Remove obsolete / superseded meshes from base & R56–R61 patches
  const exactRemovals = [
    // Mid-air chopped SE interchange ramp over Changqing South St (R6_11 catch!)
    'R7_SE_InterchangeRampsAndToll',
    // Low-poly Minecraft foliage along Changqing & bare brown poles in B31 flowerbed (#130)
    'R50_Leaf', 'R50_Leaf2', 'R50_Pine', 'R50_Bark', 'R46_Bark',
    // Duplicate forked R56 blue arch bridge rail (#132)
    'R56_West_BlueBridgeRail',
    // Superseded white Z-fighting archbridge pipe abutments (#86待返工 closure!)
    'R59_ArchBridge_PipeAbutments', 'R60_ArchBridge_PipeBankPlug',
    // Superseded boxy/faceted R61 tanks, Nanping roadway pits, Youpin signs, NorthResW frames, Z23 dirt/mud, FanPlaza pits, Yifan islands
    'R61_WP_RefinedTanksHull', 'R61_WP_RefinedTanksTracks',
    'R61_Nanping_SouthTreePits', 'R61_Nanping_SouthPitSoil',
    'R61_YoupinTiandi_AxisSigns', 'R61_NorthResW_RoofFrames',
    'R61_NorthAxis_CentralArchedRailing', 'R61_Xuezi_SouthEastWindows',
    'R61_Z23_PondMudBanks', 'R61_Z23_VillageEarth', 'R61_Z24_EastCourtyardPad',
    'R60_FanPlaza_TreePits', 'R59_Yifan_NorthIslandsGrass', 'R59_Yifan_NorthIslandsCurb',
    // Flat green North Axis rectangular slab & clipping white boxy car (#164)
    'R58_NG_OvalHedge', 'R58_NG_OvalGuardrail', 'V18_NorthGate_Sedan',
    // Remaining G1501-south white matchbox tower (#159/#162)
    'PH9_SouthHunnan_Compounds_0', 'PH9_SouthHunnan_Compounds_1', 'PH9_SouthHunnan_Compounds_2', 'PH9_SouthHunnan_Compounds_3',
    // Confirmed P2/P3 Z01–Z09 removals (#169 red flower ring, #182 dup steles, #255 cobalt pump house, #200 fake utility house)
    'R15_Fountain_FlowerRing', 'East_StFaceF', 'West_StFaceF',
    'V21_ZXT_SE_PumpHouseBlue', 'V21_Lab13_SouthUtilityHouse', 'V21_Lab13_SouthUtilityWins',
    // Re-exported updated meshes
    'Z7R1_Changqing_RigidLamps_Bases', 'Z7R1_Changqing_RigidLamps_PolesArms', 'Z7R1_Changqing_RigidLamps_Heads',
    'R19_Stone_Granite', 'R8_StudentLife_21', 'V21_Lab13_ExteriorWalkwaySteel',
    'B15_WhiteExhaustDucts', 'R56_B15_Pipes',
    'R59_QinYuan_SWaveHedge', 'R59_Dining1_IslandHedge', 'R59_SWCone_ShrubWrap', 'R60_NAxis_MedianShrubs',
  ];
  for (const nm of exactRemovals) get(nm)?.removeFromParent();

  // Remove remaining R50 Minecraft foliage nodes in transit_r50.glb, blocky V18_EastCars_*/WestCars_*, & old East Youpin white text
  const toDrop = [];
  root.traverse((o) => {
    if (!o.name) return;
    if (
      o.name === 'R50_Pine' || o.name === 'R50_Bark' || o.name === 'R46_Bark' ||
      o.name.startsWith('V18_EastCars_') || o.name.startsWith('V18_WestCars_') ||
      o.name === 'R7_SE_InterchangeRampsAndToll'
    ) {
      toDrop.push(o);
    }
  });
  for (const o of toDrop) o.removeFromParent();

  // 2. Targeted editBatch / reshape on merged static batches (Blender x = wx, y = -wz, z = wy)
  // #36 Cut pink brick walkway patch inside Z01 east parking (X[-350,-321], Y[196,214])
  for (const nm of ['Batch_Mat_V20_PinkBrickSW_0', 'Batch_MatV3_SidewalkBrick_0', 'R29Web_R29_Walk', 'Batch_R29_Walk_0']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y) => x >= -350.0 && x <= -321.0 && y >= 196.0 && y <= 214.0);
  }
  // #60 Cut stray white stripes crossing Z05 courtyard south drive into east grass (X[-295,-215], Y[10,65])
  for (const nm of ['Batch_V22_ParkingLine_0', 'Batch_V16_LineWhite_0', 'Batch_SYLU_RoadMarkWhite_0']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y) => x >= -295.0 && x <= -215.0 && y >= 10.0 && y <= 65.0);
  }
  // #150/#163/#255 Extend fake G1501-south road & HunnanCity box cuts west to X=-400 (Z08/Z22/Z26!)
  for (const nm of ['Batch_SYLU_Asphalt_World_0', 'Batch_V25_DarkAsphalt_0', 'R29Web_SYLU_Asphalt_World']) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y) => (x >= -400.0 && x <= 1550.0 && y >= -760.0 && y <= -145.0 && !(x >= -400.0 && x <= -300.0 && y >= -520.0 && y <= -300.0)));
    }
  }
  for (const nm of [
    'Batch_PH9_HunnanCity_CoolGrey_0', 'Batch_PH9_HunnanCity_WarmBeige_0',
    'Batch_PH9_HunnanCity_CreamWhite_0', 'Batch_PH9_HunnanCity_Terracotta_0', 'Batch_PH9_HunnanCity_White_0',
  ]) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y) => x >= -200.0 && x <= 1550.0 && y >= -760.0 && y <= -145.0);
  }
  // #200 Cut fake Lab13 south utility house (walls AND all 3 dark window rectangles!) from merged batches (X[177,196], Y[119,131], Z[-0.1,4.2])
  root.traverse((o) => {
    if (!o.isMesh || !o.name) return;
    if (o.name.includes('OffWhitePlaster') || o.name.includes('Glass') || o.name.includes('Win') || o.name.includes('V21_')) {
      editBatch(o, (x, y, z) => x >= 177.0 && x <= 196.0 && y >= 119.5 && y <= 130.5 && z >= -0.1 && z <= 4.2);
    }
  });
  // #253 Cut stray white/blue bus shelter on South Gate east service road (X[104,130], Y[-314,-296])
  const busBatch = get('Batch_V15_BusStopBlue_0');
  if (busBatch?.isMesh) editBatch(busBatch, (x, y) => x >= 104.0 && x <= 130.0 && y >= -314.0 && y <= -296.0);
  // #203 Clip any merged galvanized steel over Lab13 blue awning (X[177,212], Y[152.8,156.2], Z>3.68)
  const galvBatch = get('Batch_Mat_V21_GalvanizedSteel_0');
  if (galvBatch?.isMesh) editBatch(galvBatch, (x, y, z) => x >= 177.0 && x <= 212.0 && y >= 152.8 && y <= 156.2 && z > 3.68);
  // #129 Shift Changqing south lamp bases in merged batches if present
  for (const nm of ['Batch_Z7R1_LampConcrete_0', 'Batch_Z7R1_LampMetal_0']) {
    const o = get(nm);
    if (o?.isMesh) {
      reshape(o, (x, y, z) => {
        if (y >= -145 && y <= 235) {
          if (x > 1279.6 && x < 1291.0) return [x - 2.15, y, z];
          if (x >= 1291.0 && x < 1303.6) return [x + 2.05, y, z];
        }
        return null;
      });
    }
  }

  // 3. Configure R62 patch textures & materials cleanly
  patch.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    if (o.name === 'R61_Z23_VillageEarth' || o.name === 'R61_Z23_PondMudBanks') {
      o.position.y += (o.name === 'R61_Z23_PondMudBanks' ? 0.045 : 0.03);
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
      if (mn === 'R61_YoupinTiandi_SignsMat') {
        m.roughness = 0.44;
        m.metalness = 0.04;
        m.envMapIntensity = 0.35;
      }
      if (mn.startsWith('R62_') || mn.startsWith('R61_')) {
        m.userData.campusFinish = true;
      }
    }
  });

  root.add(patch);
  root.userData.r62 = true;
}

/**
 * R62 Web3D global surface parity upgrades (called after r61SurfaceFinish in CampusScene.js).
 */
export function r62SurfaceFinish(m) {
  if (!m || m.userData.r62Surf) return;
  const mn = m.name || '';
  const ml = mn.toLowerCase();

  // #55 Z05-002: Sync Web3D B21 exterior panels to Cycles warm taupe-gray cladding!
  if (ml === 'b21_panelgray' || ml === 'b21_wallgray' || ml === 'b21_cladding') {
    m.userData.r62Surf = true;
    m.color.setRGB(0.42, 0.38, 0.33);
    m.roughness = 0.78;
    m.needsUpdate = true;
    return;
  }

  // #57 Z05-004: Sync B12 Marxism College canopy front fascia to true pale salmon-pink!
  if (ml.includes('b12') && (ml.includes('canopy') || ml.includes('fascia') || ml.includes('portico'))) {
    m.userData.r62Surf = true;
    m.color.setRGB(0.64, 0.45, 0.41);
    m.roughness = 0.76;
    m.needsUpdate = true;
    return;
  }

  // #63 Z06-003: Clear Weapons Museum lobby glass haze so interior glowing wood plaque reads crisply!
  if (ml.includes('wm_') && ml.includes('glass')) {
    m.userData.r62Surf = true;
    m.transparent = true;
    m.opacity = 0.24;
    m.roughness = 0.08;
    m.color.setRGB(0.18, 0.24, 0.28);
    m.needsUpdate = true;
    return;
  }

  // #144 & #146 Z20-Z21: Sync R60_Lite_HQCream & V19_N3_CreamTower cold-white to Cycles warm cream!
  if (mn === 'R60_Lite_HQCream' || mn === 'V19_N3_CreamTower' || mn === 'Mat_LibCreamStone' || mn === 'Keep_Mat_LibCreamStone') {
    m.userData.r62Surf = true;
    m.color.setRGB(0.62, 0.56, 0.47);
    m.roughness = 0.80;
    m.needsUpdate = true;
    return;
  }

  // #152 Z23-008: Sync Z23 industrial shed blue corrugated roofs in Web3D (kills pure white box look in R61_07!)
  if (mn === 'Mat_V24_ShedBlueCorrugRoof') {
    m.userData.r62Surf = true;
    m.map = null;
    m.color.setRGB(0.16, 0.32, 0.56);
    m.roughness = 0.46;
    m.metalness = 0.30;
    m.needsUpdate = true;
    return;
  }

  // #170 B08/B09 warm granite & #295 B16 neutral light gray-white
  if (ml === 'b08_dryhunggranite' || ml === 'b09_dryhunggraygranite') {
    m.userData.r62Surf = true;
    m.color.setRGB(0.56, 0.54, 0.50);
    m.needsUpdate = true;
    return;
  }
  if (ml === 'b16_coolwhitepanel') {
    m.userData.r62Surf = true;
    m.color.setRGB(0.52, 0.525, 0.525);
    m.needsUpdate = true;
    return;
  }

  // #197 Z08-008: Warm granite steps on Zhixuetang (kills harsh bright cold white banding!)
  if (mn === 'ZXT_StepGranite') {
    m.userData.r62Surf = true;
    m.color.setRGB(0.50, 0.46, 0.40);
    m.roughness = 0.86;
    m.needsUpdate = true;
    return;
  }

  // #195 Z07-015: Translucent light cyan-gray South Gate 2F glass
  if (mn === 'Z7R1_ArchGlassDark') {
    m.userData.r62Surf = true;
    m.color.setRGB(0.28, 0.38, 0.42);
    m.roughness = 0.14;
    m.needsUpdate = true;
    return;
  }

  // #103 Z13-005: Yifan north-entry grass islands vibrant emerald turf (Cycles procedural grass exports default white in glTF)
  if (mn === 'R62_Yifan_IslandGrassMat') {
    m.userData.r62Surf = true;
    m.color.setRGB(0.11, 0.25, 0.06);
    m.roughness = 0.92;
    m.needsUpdate = true;
    return;
  }

  // #118/Photorealism: Sync B30_RoofSlopeTan dark weathered bitumen in Web3D
  if (mn === 'B30_RoofSlopeTan' || mn === 'B30_RoofBitumen') {
    m.userData.r62Surf = true;
    m.color.setRGB(0.14, 0.145, 0.15);
    m.roughness = 0.88;
    m.needsUpdate = true;
  }
}

export function clearR62Trees(flora) {
  if (!flora || typeof flora !== 'object') return;

  // 1. Purge old R61 Z22 trees (roadway pits + river-channel trees) before adding corrected R62 Z22 trees!
  if (r62Flora.clear_r61_z22) {
    for (const key of Object.keys(flora)) {
      const arr = flora[key];
      if (!Array.isArray(arr)) continue;
      flora[key] = arr.filter((entry) => {
        if (!Array.isArray(entry) || entry.length < 6) return false;
        const [x, , z] = entry;
        const by = -z;
        // Remove Z22 triangle & Nanping pit strip where R61 spawned trees (X[-420,420], Y[-490,-315])
        if (x >= -420 && x <= 420 && by >= -490 && by <= -315) return false;
        return true;
      });
    }
  }

  // 2. Delete point clearances from r62Flora.json (SW factory tree, Changqing yellow-line, B15 giant fir, N3 tree, Z23 farmland trees, etc.)
  const delPts = Array.isArray(r62Flora.delete_pts_blender) ? r62Flora.delete_pts_blender : [];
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

  // 3. #198 Z08-009: Clamp oversized Z08 trees (X[15,340], Y[-390,5]) to max height <= 14.8m + remove magnolia lamp clash!
  const maxH = r62Flora.clamp_z08_max_h || 14.8;
  for (const key of Object.keys(flora)) {
    const arr = flora[key];
    if (!Array.isArray(arr)) continue;
    flora[key] = arr
      .filter((entry) => {
        if (!Array.isArray(entry) || entry.length < 6) return false;
        const [x, , z] = entry;
        const by = -z;
        // Remove magnolia lamp clashing tree near (111.5, -62.6)
        if (Math.hypot(x - 111.5, by - (-62.6)) < 6.0) return false;
        return true;
      })
      .map((entry) => {
        const [x, y, z, r, h, rot] = entry;
        const by = -z;
        if (x >= 15 && x <= 340 && by >= -390 && by <= 5 && h > maxH) {
          const fac = maxH / h;
          return [x, y, z, +(r * fac).toFixed(2), +maxH.toFixed(2), rot];
        }
        // #201 Z09-009: Trim oversized blocking corridor crowns (X[148,335], Y[95,165]) to r <= 5.5m
        if (x >= 148 && x <= 335 && by >= 95 && by <= 165 && r > 6.0) {
          const fac = 5.4 / r;
          return [x, y, z, 5.4, +(h * Math.min(1.0, fac * 1.15)).toFixed(2), rot];
        }
        return entry;
      });
  }

  // 4. Add verified R62 trees (Nanping sidewalk pits + dry Z22 triangle forest + Z01 ginkgos + North Axis island trees!)
  const adds = Array.isArray(r62Flora.add_trees_blender) ? r62Flora.add_trees_blender : [];
  for (let i = 0; i < adds.length; i++) {
    const t = adds[i];
    const sp = t.type === 'ginkgo' ? 'maple' : (t.type || 'elm');
    if (!Array.isArray(flora[sp])) flora[sp] = [];
    const tx = +t.x;
    const tz = -t.y;
    const th = +t.h || 9.0;
    const tr = +(th * 0.34).toFixed(2);
    const row = [tx, 0, tz, tr, th, +((i * 1.37) % 6.28).toFixed(2)];
    if (!flora[sp].some(([x, , z]) => Math.hypot(x - tx, z - tz) < 1.0)) {
      flora[sp].push(row);
    }
  }
}
