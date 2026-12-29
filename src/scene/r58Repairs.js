import { editBatch } from './r46Boundary.js';
import { reshape } from './r52Landmarks.js';

// R58 Web3D Sync: closes R57 rework items (#34/#40/#41/#42/#45/#166 + Z01-Z06 partials)
// and implements Wave 3 (Z07-Z09) 15 remaining P1 fixes (#65-#68, #70-#80).

// 22 South Axis ginkgo trees (#67 Z07-006, 6-tuple [x, y_ground, z, radius, height, rot], Three z = -Blender Y)
const SAXIS_GINKGO_ADD = [
  [-3.1, 0, 212.5, 2.3, 9.2, 0.0], [3.1, 0, 212.5, 2.4, 9.75, 1.7],
  [-3.1, 0, 205.5, 2.4, 9.75, 0.9], [3.1, 0, 205.5, 2.5, 10.3, 2.6],
  [-3.1, 0, 198.5, 2.5, 10.3, 1.8], [3.1, 0, 198.5, 2.3, 9.2, 3.5],
  [-3.1, 0, 191.5, 2.3, 9.2, 2.7], [3.1, 0, 191.5, 2.4, 9.75, 4.4],
  [-3.1, 0, 184.5, 2.4, 9.75, 3.6], [3.1, 0, 184.5, 2.5, 10.3, 5.3],
  [-3.1, 0, 164.0, 2.5, 10.3, 4.5], [3.1, 0, 164.0, 2.3, 9.2, 6.2],
  [-3.1, 0, 157.0, 2.3, 9.2, 5.4], [3.1, 0, 157.0, 2.4, 9.75, 0.8],
  [-3.1, 0, 150.0, 2.4, 9.75, 0.0], [3.1, 0, 150.0, 2.5, 10.3, 1.7],
  [-3.1, 0, 143.0, 2.5, 10.3, 0.9], [3.1, 0, 143.0, 2.3, 9.2, 2.6],
  [-3.1, 0, 136.0, 2.3, 9.2, 1.8], [3.1, 0, 136.0, 2.4, 9.75, 3.5],
  [-3.1, 0, 129.5, 2.4, 9.75, 2.7], [3.1, 0, 129.5, 2.5, 10.3, 4.4],
];

// 8 North Axis median ginkgo trees (#50 Z04-002)
const NAXIS_GINKGO_ADD = [
  [0.0, 0, -266.0, 2.2, 8.8, 0.4], [0.0, 0, -252.0, 2.3, 9.2, 1.8],
  [0.0, 0, -230.0, 2.1, 8.6, 2.7], [0.0, 0, -216.0, 2.3, 9.1, 0.9],
  [0.0, 0, -193.0, 2.2, 8.9, 2.1], [0.0, 0, -179.0, 2.2, 9.0, 3.3],
  [0.0, 0, -156.0, 2.2, 8.7, 1.4], [0.0, 0, -144.0, 2.3, 9.2, 2.6],
];

// 45 regular radial-grid Fan Plaza terrace trees (#78 Z09-005, exact Blender R58 coordinates)
const FAN_GRID_TREES_ADD = [
  [159.14, 0, -35.28, 2.46, 8.8, 0.0], [155.58, 0, -48.61, 2.59, 9.25, 0.7], [150.92, 0, -61.59, 2.72, 9.7, 1.4],
  [145.17, 0, -74.13, 2.46, 8.8, 2.1], [138.38, 0, -86.14, 2.59, 9.25, 2.8], [130.60, 0, -97.53, 2.72, 9.7, 3.5],
  [121.89, 0, -108.22, 2.46, 8.8, 4.2], [112.30, 0, -118.14, 2.59, 9.25, 4.9], [101.91, 0, -127.21, 2.72, 9.7, 5.6],
  [166.95, 0, -37.01, 2.59, 9.25, 1.1], [163.22, 0, -50.99, 2.72, 9.7, 1.8], [158.32, 0, -64.61, 2.46, 8.8, 2.5],
  [152.29, 0, -77.77, 2.59, 9.25, 3.2], [145.17, 0, -90.36, 2.72, 9.7, 3.9], [137.01, 0, -102.31, 2.46, 8.8, 4.6],
  [127.87, 0, -113.53, 2.59, 9.25, 5.3], [117.82, 0, -123.94, 2.72, 9.7, 6.0], [106.92, 0, -133.45, 2.46, 8.8, 0.42],
  [174.76, 0, -38.74, 2.72, 9.7, 2.2], [170.86, 0, -53.38, 2.46, 8.8, 2.9], [165.73, 0, -67.63, 2.59, 9.25, 3.6],
  [159.42, 0, -81.40, 2.72, 9.7, 4.3], [151.97, 0, -94.59, 2.46, 8.8, 5.0], [143.42, 0, -107.10, 2.59, 9.25, 5.7],
  [133.86, 0, -118.84, 2.72, 9.7, 0.12], [123.33, 0, -129.73, 2.46, 8.8, 0.82], [111.92, 0, -139.70, 2.59, 9.25, 1.52],
  [182.57, 0, -40.47, 2.46, 8.8, 3.3], [178.49, 0, -55.76, 2.59, 9.25, 4.0], [173.14, 0, -70.66, 2.72, 9.7, 4.7],
  [166.54, 0, -85.04, 2.46, 8.8, 5.4], [158.76, 0, -98.82, 2.59, 9.25, 6.1], [149.83, 0, -111.89, 2.72, 9.7, 0.52],
  [139.84, 0, -124.15, 2.46, 8.8, 1.22], [128.84, 0, -135.53, 2.59, 9.25, 1.92], [116.92, 0, -145.94, 2.72, 9.7, 2.62],
  [189.40, 0, -41.99, 2.59, 9.25, 4.4], [185.17, 0, -57.85, 2.72, 9.7, 5.1], [179.62, 0, -73.30, 2.46, 8.8, 5.8],
  [172.78, 0, -88.22, 2.59, 9.25, 0.22], [164.70, 0, -102.52, 2.72, 9.7, 0.92], [155.44, 0, -116.07, 2.46, 8.8, 1.62],
  [145.07, 0, -128.80, 2.59, 9.25, 2.32], [133.66, 0, -140.61, 2.72, 9.7, 3.02], [121.30, 0, -151.40, 2.46, 8.8, 3.72],
];

// 90 Zhixuetang SE woodland trees (#75 Z08-006, exact Blender R58 coordinates)
const ZXT_SE_WOODLAND_ADD = [
  [216.45, 0, 248.39, 2.97, 10.59, 2.28], [256.64, 0, 245.36, 3.87, 13.82, 4.76], [235.39, 0, 196.57, 3.81, 13.62, 5.89],
  [209.10, 0, 178.36, 2.60, 9.27, 4.85], [187.26, 0, 207.95, 4.03, 14.41, 4.82], [221.79, 0, 234.16, 3.67, 13.10, 5.80],
  [253.10, 0, 263.03, 4.06, 14.49, 1.48], [245.18, 0, 191.18, 2.65, 9.45, 5.83], [260.40, 0, 207.87, 3.31, 11.82, 3.18],
  [236.94, 0, 241.72, 3.46, 12.36, 1.79], [166.71, 0, 233.99, 2.68, 9.57, 3.54], [260.06, 0, 182.04, 3.03, 10.81, 3.79],
  [196.07, 0, 200.62, 3.55, 12.67, 1.21], [152.15, 0, 205.04, 2.77, 9.91, 4.95], [209.18, 0, 167.14, 3.19, 11.39, 1.31],
  [189.66, 0, 208.61, 3.37, 12.02, 0.01], [256.61, 0, 263.76, 3.04, 10.86, 3.14], [215.71, 0, 224.48, 3.23, 11.53, 4.86],
  [219.68, 0, 253.78, 3.15, 11.25, 1.43], [255.94, 0, 188.25, 2.57, 9.19, 0.37], [190.49, 0, 223.39, 2.56, 9.14, 0.63],
  [273.34, 0, 174.96, 3.53, 12.59, 0.78], [269.61, 0, 210.29, 3.01, 10.74, 4.06], [268.46, 0, 230.12, 2.60, 9.28, 3.07],
  [256.73, 0, 206.18, 3.71, 13.25, 4.30], [242.13, 0, 167.37, 2.88, 10.28, 3.30], [205.72, 0, 161.62, 3.87, 13.81, 1.91],
  [184.34, 0, 219.79, 3.81, 13.60, 4.17], [261.86, 0, 188.91, 2.64, 9.44, 3.81], [178.15, 0, 247.52, 3.13, 11.17, 2.86],
  [233.43, 0, 191.40, 2.84, 10.16, 0.56], [263.61, 0, 222.49, 2.90, 10.36, 2.99], [175.95, 0, 169.78, 2.65, 9.46, 3.33],
  [155.26, 0, 255.42, 3.63, 12.96, 2.36], [257.71, 0, 264.40, 2.79, 9.97, 5.48], [208.41, 0, 218.81, 2.67, 9.55, 1.45],
  [206.79, 0, 178.52, 3.61, 12.91, 2.68], [159.50, 0, 235.23, 3.73, 13.33, 1.79], [167.90, 0, 175.93, 3.30, 11.77, 2.15],
  [160.67, 0, 193.65, 3.04, 10.85, 6.15], [164.87, 0, 259.82, 3.33, 11.88, 3.65], [268.34, 0, 203.09, 3.84, 13.72, 4.76],
  [271.86, 0, 161.19, 3.39, 12.10, 4.56], [261.49, 0, 193.78, 3.76, 13.42, 3.59], [218.00, 0, 210.17, 3.88, 13.84, 4.09],
  [226.85, 0, 162.91, 2.84, 10.16, 5.73], [264.67, 0, 266.56, 2.73, 9.76, 5.58], [240.76, 0, 176.87, 3.46, 12.34, 3.40],
  [247.15, 0, 238.77, 3.88, 13.87, 0.26], [196.58, 0, 178.20, 3.16, 11.30, 2.46], [158.61, 0, 183.03, 3.29, 11.76, 0.44],
  [165.79, 0, 259.17, 2.89, 10.31, 5.83], [228.97, 0, 236.63, 2.79, 9.96, 2.93], [220.84, 0, 256.33, 3.28, 11.72, 4.13],
  [150.40, 0, 164.74, 3.15, 11.26, 1.01], [263.01, 0, 236.52, 3.73, 13.31, 5.91], [144.63, 0, 260.67, 3.63, 12.98, 0.34],
  [261.61, 0, 240.71, 3.60, 12.86, 3.45], [184.67, 0, 161.64, 3.02, 10.79, 1.68], [171.24, 0, 201.91, 2.60, 9.27, 3.97],
  [155.00, 0, 246.72, 2.73, 9.76, 0.58], [183.92, 0, 230.23, 2.55, 9.12, 2.06], [246.82, 0, 197.34, 2.78, 9.93, 1.95],
  [265.95, 0, 193.52, 3.42, 12.22, 1.21], [264.63, 0, 223.28, 3.86, 13.80, 1.43], [146.17, 0, 207.93, 3.25, 11.61, 2.60],
  [222.64, 0, 177.20, 2.53, 9.02, 5.38], [268.47, 0, 205.93, 3.19, 11.39, 3.69], [257.88, 0, 263.24, 3.25, 11.59, 0.73],
  [173.08, 0, 244.52, 2.71, 9.69, 3.30], [231.58, 0, 264.92, 3.56, 12.72, 1.69], [167.36, 0, 190.33, 3.37, 12.04, 4.08],
  [251.52, 0, 216.95, 2.69, 9.59, 0.47], [241.05, 0, 184.40, 3.12, 11.15, 0.52], [170.94, 0, 234.25, 3.84, 13.72, 0.74],
  [207.86, 0, 177.30, 3.49, 12.45, 4.08], [256.61, 0, 229.73, 3.83, 13.68, 1.66], [165.52, 0, 192.75, 3.55, 12.68, 2.67],
  [234.81, 0, 258.95, 3.92, 14.01, 5.79], [182.59, 0, 254.51, 3.83, 13.67, 4.68], [142.47, 0, 257.32, 3.22, 11.50, 5.45],
  [190.53, 0, 161.66, 3.08, 10.99, 2.06], [150.00, 0, 239.39, 2.83, 10.10, 4.84], [172.86, 0, 189.77, 3.13, 11.17, 5.89],
  [227.88, 0, 173.18, 3.36, 12.00, 2.65], [270.96, 0, 220.06, 3.70, 13.22, 0.35], [168.33, 0, 250.50, 2.58, 9.20, 5.29],
  [153.53, 0, 224.39, 2.83, 10.10, 0.14], [165.07, 0, 250.70, 2.57, 9.19, 0.79], [187.00, 0, 174.02, 2.60, 9.30, 5.82],
];

// R58 cleared trees (Three.js [x, z] coords):
// #40 B13 front shrubs + right blocking trees, #67 SAxis blocking trees, #72 ZXT tower trees, #80 Qinhu/Qinfan trees
const R58_CLEARED_TREES_XZ = [
  [-221.5, -10.5], [-221.5, -13.0], [-221.5, -15.5], [-221.5, -18.0],
  [-214.92, 20.17], [-217.0, 18.89],
  [1.02, 140.12], [-1.01, 138.71],
  [61.24, 115.27], [59.45, 116.45], [63.40, 112.98],
  [324.27, -142.79], [371.55, -91.89], [349.21, -126.88], [342.03, -122.39],
];

const R58_BRICK_SHADERS = {
  R13_Hosp_MaroonBrick: [0.105, 0.110, 0.112],
  ZXT_WarmGraySplitBrick: [0.255, 0.215, 0.175],
  ZXT_CharcoalSplitBrickA: [0.245, 0.208, 0.172],
};

export function installR58(root, patch) {
  const required = [
    'R58_T59_502_TurretSkin', 'R58_T34_008_TurretSkin',
    'R58_Z1_ChillerAnnexBrick', 'R58_Z1_CoolingTowers',
    'R58_B16_ConnectorGlass', 'R58_Lib_4F_OculusOverhang',
    'R58_SAxis_CapsuleIslands', 'R58_SG_Sign_28m',
    'R58_Hosp_Sign7Char', 'R58_ZXT_AC_BrickColonnades',
    'R58_Lab13_BlueRibbedRoofs', 'R58_FanPlaza_TerracottaPaving',
  ];
  if (root.userData.r58 || !required.every((n) => patch.getObjectByName(n)?.isMesh)) return;
  root.updateMatrixWorld(true);
  const get = (n) => root.getObjectByName(n);

  // 1. Remove superseded R57 & obsolete root objects (Z01-Z09)
  const exactRemovals = [
    // Superseded R57 meshes replaced by upgraded R58 meshes
    'R57_B13_RedBanner', 'R57_B14_NorthParkingStripes', 'R57_B14_RoofPergolas',
    'R57_WM_CenteredWoodPlaque', 'R57_WM_EnglishSign', 'R57_WP_TitleBoulder',
    'R57_Z05_CollegeBrickPlaza', 'R57_Z1_ChillerAnnexBrick', 'R57_Z1_ChillerAnnexRoof',
    'R57_Z1_CoolingTowers', 'R57_B21_Skylight4', 'R57_B16_NewWindowsGlass',
    'R57_B16_NewWindowsFrames', 'R57_Pergola_VineCards', 'R57_NG_ExtForecourtAndIsland',
    // #166 Z02-006: Z=7.6m floating cap burying Chiller Annex & cooling towers!
    'R32_Roof_Z1_SW_ChillerAnnex', 'R32_Flashing_Z1_SW_ChillerAnnex',
    // #45 Z03-004: Wrong T-34 "018" 3D text objects
    'T34_Num018_-1', 'T34_Num018_+1', 'T34_Star_-1', 'T34_Star_+1',
    // #34 Z01-006: Duplicate B09 east annex objects
    'B09_SideAnnexBase_+1', 'B09_SideAnnexCurve_+1', 'B09_SideAnnexCap_+1', 'B09_SideAnnexWin_+1',
    // #63 Z06-003: Floating old WM text & solid CenterStone replaced by hollowed version in R58 patch
    'V20_LibEast_WoodPlaqueText', 'R14_A11_WarmInterior', 'V20_LibEast_DarkMuseumInterior',
    'Portal_East_WeaponMuseum_CenterStone', 'Portal_East_WeaponMuseum_CSJnt_0',
    'Portal_East_WeaponMuseum_CSJnt_1', 'Portal_East_WeaponMuseum_CSJnt_2',
    // #65/#66 Z07 South Axis obsolete planters
    'SAxis_Planter_2035', 'SAxis_PlanterG_2035', 'SAxis_Planter_1945', 'SAxis_PlanterG_1945',
    'SAxis_Planter_1855', 'SAxis_PlanterG_1855', 'SAxis_Planter_1765', 'SAxis_PlanterG_1765',
    // #68 Z07 South Gate old white guardrail
    'V27_South2Gate_WhiteGuardrails',
    // #70 Z07 Hospital fabricated protruding porch/canopy/old signs
    'R11W2_Hosp_PorchWall', 'R11W2_Hosp_Canopy', 'R11W2_Hosp_DoorGlass',
    'R11W2_Hosp_SignBoard', 'R11W2_Hosp_CrossH', 'R11W2_Hosp_CrossV',
    'R27_B17_Crimson', 'R27_B17_Coping', 'R27_B17_Blue',
    'R27Web_R13_Hosp_WhiteSign',
    // #72 Z08 duplicate spiral stairs
    'Z3_SpiralTower_HelicalStairs',
    // #76/#77 Z09 Lab13 old roofs & high awning/walkway replaced by corrected R58 exports
    'Lab13_Hall_Roof_-1', 'Lab13_Hall_Roof_+1', 'Lab13_Hall_RidgeCap',
    'Lab13_Annex_Roof', 'Lab13_Annex_Coping',
    'V21_Lab13_BluePolycarbAwning', 'V21_Lab13_ExteriorWalkwaySteel',
    // #80 Z09 Qinhu stray curbs & fake pavilion
    'R8_C08_WalkwayGraniteCurb', 'R85_C08_WestPathCurb',
    'B23_Pavilion_Pad', 'B23_Pavilion_Roof', 'B23_Pavilion_Bench',
  ];
  for (const nm of exactRemovals) get(nm)?.removeFromParent();

  const prefixRemovals = [];
  root.traverse((o) => {
    if (
      o.name.startsWith('R5_Bk_C06_') ||
      o.name.startsWith('B23_PavCol_') ||
      o.name.startsWith('Lab13_Lamp_')
    ) {
      prefixRemovals.push(o);
    }
  });
  for (const o of prefixRemovals) o.removeFromParent();

  // 2. Collect target meshes BEFORE calling editBatch (NEVER mutate inside root.traverse!)
  const allRootMeshes = [];
  root.traverse((o) => {
    if (o.isMesh) allRootMeshes.push(o);
  });

  // (a) #34 Z01-006: Cut ANY residual old 8.2m B09 east annex bulge across ALL root meshes (preserve R57_B09_EastAnnex*)
  //     (editBatch requires all 3 vertices inside, so include inner wall anchor X[-388.5,-377.0], Y[182.0,193.5], Z[-0.1,10.6]
  //      only for B09_SideAnnex* or curved annex vertices outside main auditorium wall!)
  for (const o of allRootMeshes) {
    if (o.name.startsWith('R57_B09_EastAnnex') || o.name.includes('Auditorium')) continue;
    editBatch(o, (x, y, z) => (
      (x >= -386.6 && x <= -377.2 && y >= 183.2 && y <= 192.2 && z > -0.1 && z < 10.8) ||
      (x >= -389.0 && x <= -377.0 && y >= 182.0 && y <= 193.5 && z >= 5.5 && z <= 10.8)
    ));
  }

  // (b) #166 Z02-006: Cut ALL old Z1_SW_ChillerAnnex & R32_Roof/Flashing_Z1_SW_ChillerAnnex geometry across ALL root meshes
  //     (in Web3D the old 7.6m Chiller box & R32 roof sit inside StaticMerge/Batch meshes in X[-252.5,-219.2], Y[67.5,92.8], Z[0.2,8.1]!)
  for (const o of allRootMeshes) {
    editBatch(o, (x, y, z) => x >= -252.5 && x <= -219.2 && y >= 67.5 && y <= 92.8 && z >= 0.15 && z <= 8.2);
  }

  // (c) #36/#56/#59: Cut V22_Phase2_NW_PinkBrickSW & B21_PlazaLightStone overlaps across Z01 parking, Z05 plaza & B21 fan plaza
  const pinkSW = get('Batch_Mat_V20_PinkBrickSW_0');
  if (pinkSW?.isMesh) {
    editBatch(pinkSW, (x, y) => (
      (x >= -266.0 && x <= -238.0 && y >= 183.0 && y <= 262.0) ||
      (x >= -166.0 && x <= -54.0 && y >= 91.0 && y <= 256.0) ||
      (x >= -146.0 && x <= -114.0 && y >= 54.0 && y <= 93.0)
    ));
  }
  const b21LS = get('Batch_B21_PlazaLightStone_0');
  if (b21LS?.isMesh) {
    editBatch(b21LS, (x, y, z) => z < 0.25 && x >= -146.0 && x <= -114.0 && y >= 54.0 && y <= 93.0);
  }

  // (c2) #63 Z06-003: Cut floating old Weapons Museum black text/bars baked into Batch_Mat_V20_MatteBlackPole_0 (X[53.4,54.6], Y[-3.5,3.5], Z[3.3,4.7])
  //      and cut solid doorway triangles in CenterStone / R17Web_R17_Limestone so R57_WM_CenteredWoodPlaque is crystal-clear behind glass!
  const blackPole = get('Batch_Mat_V20_MatteBlackPole_0');
  if (blackPole?.isMesh) {
    editBatch(blackPole, (x, y, z) => x >= 53.2 && x <= 54.8 && y >= -3.8 && y <= 3.8 && z >= 3.2 && z <= 4.8);
  }
  for (const o of allRootMeshes) {
    if (o.name.includes('Limestone') || o.name.includes('CenterStone')) {
      // Remove the entire solid 1F center-stone wall panel X[52.5,54.2], Y[-6.2,6.2], Z[0,24] where centroid falls in doorway X[52.5,54.2], Y[-5.2,5.2], Z[0,14]
      // since R58 patch supplies the cleanly bisected & hollowed Portal_East_WeaponMuseum_CenterStone!
      editBatch(o, (x, y, z) => x >= 47.5 && x <= 54.2 && y >= -6.2 && y <= 6.2 && z >= 0.0 && z <= 24.0);
    }
  }

  // (d) #64 Z06-004: Cut any residual flat old Library roof lantern boxes (Z in [24.35, 28.8]) in StaticMerge/R17Web
  for (const o of allRootMeshes) {
    if (/R17Web|StaticMerge|Lib|Lantern/i.test(o.name) && !o.name.startsWith('R57_Lib_')) {
      editBatch(o, (x, y, z) => z >= 24.35 && z <= 28.85 && (
        (Math.abs(x) >= 46.5 && Math.abs(x) <= 58.5 && Math.abs(y) >= 8.0 && Math.abs(y) <= 16.5) ||
        (Math.hypot(x, y) >= 46.5 && Math.hypot(x, y) <= 58.5 && Math.abs(x) <= 16.0 && y <= -46.5)
      ));
    }
  }

  // (e) #65/#66/#80: Cut South Axis crossing curbs + Qinhu stray curbs from Batch_V18_CurbGranite_0 & old narrow promenade
  const curbB = get('Batch_V18_CurbGranite_0');
  if (curbB?.isMesh) {
    editBatch(curbB, (x, y) => (
      (Math.abs(x) < 5.0 && y >= -246.0 && y <= -121.0) ||
      (x >= 315.0 && x <= 329.5 && y >= 131.0 && y <= 231.5)
    ));
  }
  for (const nm of ['V20_Axis_StoneTiledPromenade', 'StaticMerge_56']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y, z) => Math.abs(x) < 4.5 && y >= -274.0 && y <= -122.0 && z < 0.3);
  }

  // (f) #70 Z07-009: Cut Hospital fabricated protruding porch/canopy/door/old signs across ALL root meshes!
  //     Note: editBatch requires ALL 3 vertices of a triangle to match inside(x,y,z).
  //     PorchWall spans X[-77,-67], Y[-303.6,-301.8] (inner vertices at Y=-301.8 inside main wall!), Z[0,9.6].
  //     So allow Y <= -301.75 inside X[-77.2,-66.8] (and canopy X[-78.2,-65.8], Y[-305.5,-302.05], Z[3.4,4.2]),
  //     and R58 patch's R58_Hosp_FlushWallFill fills X[-77.5,-66.5], Y=-302.0 cleanly flush!
  for (const o of allRootMeshes) {
    if (o.name === 'V23_Hospital_South1FAwning') continue;
    editBatch(o, (x, y, z) => (
      (x >= -77.3 && x <= -66.7 && y >= -304.2 && y <= -301.75 && z >= -0.05 && z <= 9.8) ||
      (x >= -82.0 && x <= -62.5 && y >= -305.6 && y <= -302.05 && z >= 3.45 && z <= 10.9)
    ));
  }
  for (const nm of ['Batch_R13_Hosp_DarkAsphalt_0', 'R29Web_R13_Hosp_DarkAsphalt', 'R13_Hosp_DarkRoad', 'R13_Hosp_RightLaneLine', 'Batch_SYLU_MARK_R13_Hosp_RoadLine_0', 'R29Web_R13_Hosp_RoadLine']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y) => x >= -132.0 && x <= -18.0 && y > -311.45 && y <= -301.5);
  }
  for (const o of allRootMeshes) {
    if (o.name.startsWith('R27Web_')) {
      editBatch(o, (x, y) => x >= -85.0 && x <= -50.0 && y >= -305.5 && y <= -301.5);
    }
  }

  // (g) #75 Z08-006: Cut Zhixuetang SE dead-end cross-paths in lawn X[144,274], Y[-256,-164]
  const asphB = get('Batch_SYLU_Asphalt_World_0');
  if (asphB?.isMesh) {
    editBatch(asphB, (x, y) => x >= 146.0 && x <= 272.0 && y >= -254.0 && y <= -166.0);
  }
  const walkB = get('R29_Walk_Campus');
  if (walkB?.isMesh) {
    editBatch(walkB, (x, y) => x >= 142.0 && x <= 276.0 && y >= -258.0 && y <= -162.0);
  }

  // (h) #76/#77/#79 Z09: Cut merged Lab13 old lamps / blue awning / hall roofs in old bounds before adding R58 replacements
  for (const o of allRootMeshes) {
    if (/Batch_B22_Lamp|Batch_B22_CurbGranite/i.test(o.name)) {
      editBatch(o, (x, y) => x >= 184.0 && x <= 282.0 && y >= 133.5 && y <= 144.0);
    }
    if (/StaticMerge_24|StaticMerge_26|Batch_B22_LabMetalRoofWhite/i.test(o.name)) {
      editBatch(o, (x, y, z) => (
        (x >= 205.5 && x <= 236.0 && y >= 185.5 && y <= 201.8 && z >= 6.1) ||
        (x >= 193.8 && x <= 204.2 && y >= 186.8 && y <= 194.8 && z >= 4.08)
      ));
    }
    if (/Batch_Mat_V21_BluePolycarbAwning|Batch_Mat_V21_GalvanizedSteel/i.test(o.name)) {
      editBatch(o, (x, y) => x >= 177.0 && x <= 212.5 && y >= 152.0 && y <= 156.5);
    }
  }

  // 3. Geometric shifts (Blender XY):
  // (a) #44 Shift PlazaLamp_02_* +5.0m East away from "兵器广场" boulder (works regardless of mesh/batch name!)
  for (const o of allRootMeshes) {
    if (o.name.startsWith('PlazaLamp_02_')) {
      o.position.x += 5.0;
    } else if (!o.name.includes('Slab') && !o.name.includes('Curb') && !o.name.includes('Boulder')) {
      reshape(o, (x, y, z) => (x >= -170.5 && x <= -166.5 && y >= -148.5 && y <= -144.5 && z > 0.16 && z < 6.8 ? [x + 5.0, y, z] : null));
    }
  }
  // (b) #71 Push SE ring-road blocking CobraStreetlamps radially outward to r=117.5m + shift B_MagnoliaLamp_1/2 to stair cheeks
  const cobra = get('Batch_Mat_V20_MatteBlackPole_0') || get('V20_Phase1A_CobraStreetlamps');
  if (cobra?.isMesh) {
    reshape(cobra, (x, y, z) => {
      if (x >= 30 && x <= 130 && y >= -130 && y <= -30) {
        const r = Math.hypot(x, y);
        if (r >= 94.0 && r <= 114.5) {
          const dr = 117.5 - r;
          return [x + (x / r) * dr, y + (y / r) * dr, z];
        }
      }
      return null;
    });
  }
  for (const o of allRootMeshes) {
    if (o.name.startsWith('B_MagnoliaLamp_1_')) {
      o.position.x += 6.5;
      o.position.z -= 14.5; // Three z = -Blender Y
    } else if (o.name.startsWith('B_MagnoliaLamp_2_')) {
      o.position.x -= 13.5;
      o.position.z += 6.5;
    } else if (o.name === 'Batch_ZXT_WarmLampGlow_0' || o.name === 'Batch_ZXT_MagnoliaPoleWhite_0') {
      reshape(o, (x, y, z) => {
        if (Math.hypot(x - 99.8, y + 84.3) < 2.0) return [x + 6.5, y + 14.5, z];
        if (Math.hypot(x - 81.7, y + 101.8) < 2.0) return [x - 13.5, y - 6.5, z];
        return null;
      });
    }
  }

  // 4. Rebind R58_Lite_* placeholders on patch & set alpha/double-sided flags cleanly
  const matLookup = {
    R58_Lite_SYLU_Asphalt_World: get('Batch_SYLU_Asphalt_World_0')?.material,
    R58_Lite_V18_CurbGranite: get('Batch_V18_CurbGranite_0')?.material,
    R58_Lite_B13_ConcreteFascia: get('Batch_B13_ConcreteFascia_0')?.material,
    R58_Lite_B22_LabCreamPlaster: get('Lab13_Hall_Walls')?.material,
    R58_Lite_R13_Hosp_MaroonBrick: get('Batch_R13_Hosp_MaroonBrick_0')?.material || get('R11W2_Hosp_MainBody')?.material,
    R58_Lite_ZXT_WarmGraySplitBrick: get('Batch_ZXT_WarmGraySplitBrick_0')?.material || get('ZXT_V5_WarmSplitBrick')?.material,
    R58_Lite_R17_Limestone: get('Lib_Piers')?.material,
    R58_Lite_B22_ReflectGlass: get('Lab13_West_WinGlass')?.material,
  };
  patch.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mn = o.material.name || '';
    if (matLookup[mn]) {
      o.material = matLookup[mn];
    } else if (
      mn === 'R58_Pergola_BostonIvy' ||
      mn === 'R58_SG_Sign28m' ||
      mn === 'R58_SG_Sign20' ||
      mn === 'R58_Hosp_Sign7CharMat' ||
      mn === 'R57_B13_RedBannerMat'
    ) {
      o.material.side = 2; // THREE.DoubleSide
      if (mn === 'R58_Hosp_Sign7CharMat' || mn === 'R58_SG_Sign28m' || mn === 'R58_SG_Sign20') {
        o.material.transparent = true;
        o.material.alphaTest = 0.08;
        o.material.depthWrite = false;
        o.renderOrder = 5;
      } else if (mn === 'R58_Pergola_BostonIvy') {
        o.material.alphaTest = 0.35;
        o.material.transparent = false;
      }
      o.material.userData.campusFinish = true;
    } else if (mn === 'R58_ZXT_SkylightGlass' || mn === 'R58_B21_SkylightGlass' || mn === 'R58_Hosp_DoorGlass' || mn === 'R57_B16_LowEGlass') {
      o.material.roughness = 0.08;
      o.material.metalness = 0.22;
      o.material.envMapIntensity = 1.60;
      o.material.userData.campusFinish = true;
    } else if (mn === 'Mat_V21_BluePolycarbAwning' || o.name === 'V21_Lab13_BluePolycarbAwning') {
      o.material.map = null;
      o.material.color.setRGB(0.14, 0.42, 0.74);
      o.material.transparent = true;
      o.material.opacity = 0.74;
      o.material.roughness = 0.16;
      o.material.side = 2;
      o.material.userData.campusFinish = true;
    } else if (mn === 'R57_WM_WoodPlaque') {
      o.material.side = 2;
      o.material.userData.campusFinish = true;
    } else {
      o.material.userData.campusFinish = true;
    }
  });

  // 5. Sync in-place material fixes across root (B09 warm stone, R18 basalt, B12 blush canopy, South Gate gold,
  //    Hospital eave, ZXT glass tower transparency + spiral stair white, Z2 red brick, Lab13 stucco/cream, B13 emerald glass)
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      if (m.name === 'B09_WarmGrayRearStone') {
        m.map = null;
        m.color.setRGB(0.34, 0.30, 0.25);
        m.roughness = 0.78;
        m.userData.campusFinish = true;
      } else if (m.name === 'R18_Basalt') {
        m.color.setRGB(0.06, 0.062, 0.068);
        m.roughness = 0.52;
        m.userData.campusFinish = true;
      } else if (m.name === 'B12_CanopyBlushStone' || m.name === 'R57_B12_CanopyBlushStone') {
        m.map = null;
        m.color.setRGB(0.68, 0.42, 0.36);
        m.roughness = 0.55;
        m.userData.campusFinish = true;
      } else if (m.name === 'B12_DoorGlass') {
        m.color.setRGB(0.05, 0.08, 0.10);
        m.transparent = true;
        m.opacity = 0.42;
        m.roughness = 0.06;
        m.userData.campusFinish = true;
      } else if (m.name === 'Z4_B13_TealStairGlass') {
        m.color.setRGB(0.08, 0.24, 0.20);
        m.transparent = true;
        m.opacity = 0.58;
        m.roughness = 0.07;
        m.envMapIntensity = 1.65;
        m.userData.campusFinish = true;
      } else if (m.name === 'B13_GraySplitBrick') {
        m.color.setRGB(0.16, 0.132, 0.108);
        m.userData.campusFinish = true;
      } else if (m.name === 'Z7R1_YellowRetractGate' || m.name === 'Z7R1_YellowSafety') {
        m.color.setRGB(0.67, 0.33, 0.025);
        m.roughness = 0.35;
        m.metalness = 0.45;
        m.userData.campusFinish = true;
      } else if (m.name === 'Mat_V23_HospitalConcEave') {
        m.color.setRGB(0.24, 0.25, 0.26);
        m.roughness = 0.82;
        m.userData.campusFinish = true;
      } else if (m.name === 'R24_TowerGlass') {
        m.color.setRGB(0.22, 0.38, 0.42);
        m.transparent = true;
        m.opacity = 0.30;
        m.depthWrite = false;
        m.roughness = 0.07;
        m.metalness = 0.14;
        m.userData.campusFinish = true;
      } else if (m.name === 'R24_LinkGlass') {
        m.transparent = true;
        m.opacity = 0.42;
        m.depthWrite = false;
        m.userData.campusFinish = true;
      } else if (m.name === 'ZXT_WhiteSpiralStair') {
        m.color.setRGB(0.78, 0.77, 0.74);
        m.roughness = 0.55;
        m.userData.campusFinish = true;
      } else if (m.name === 'Z2_QinYuanRedBrick') {
        m.color.setRGB(0.38, 0.13, 0.08);
        m.roughness = 0.84;
        m.userData.campusFinish = true;
      } else if (m.name === 'B22_LabGrayBrownBrick') {
        m.map = null;
        m.normalMap = null;
        m.color.setRGB(0.66, 0.65, 0.60);
        m.roughness = 0.86;
        m.userData.campusFinish = true;
      } else if (m.name === 'B22_LabRedBrick') {
        m.map = null;
        m.color.setRGB(0.74, 0.72, 0.68);
        m.roughness = 0.84;
        m.userData.campusFinish = true;
      }
    }
  });

  root.add(patch);
  root.userData.r58 = true;
}

/** R58 world-space procedural masonry & modular cladding shaders:
 * 1) Hospital R13_Hosp_MaroonBrick (dark charcoal rough brick)
 * 2) Zhixuetang ZXT_WarmGraySplitBrick & ZXT_CharcoalSplitBrickA (warm taupe-gray split brick)
 * 3) B21_TaupeModularCladding (warm taupe modular grid cladding with clean panel seams)
 */
export function r58SurfaceFinish(m) {
  if (!m || m.userData.r58Surf) return;

  const brickRgb = R58_BRICK_SHADERS[m.name];
  if (brickRgb) {
    m.userData.r58Surf = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.color.setRGB(...brickRgb);
    m.roughness = 0.88;
    m.metalness = 0.0;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying vec3 r58WP; varying vec3 r58WN;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        'r58WP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nr58WN = normalize(mat3(modelMatrix) * objectNormal);\n#include <project_vertex>',
      );
      shader.fragmentShader = `varying vec3 r58WP; varying vec3 r58WN;
float r58H(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
` + shader.fragmentShader.replace('#include <map_fragment>', `
  float wallH = abs(r58WN.x) > abs(r58WN.z) ? r58WP.z : r58WP.x;
  vec2 buv = vec2(wallH / 0.24, r58WP.y / 0.068);
  float row = floor(buv.y);
  buv.x += mod(row, 2.0) * 0.5;
  vec2 bf = fract(buv);
  float mortar = 1.0 - smoothstep(0.05, 0.11, min(bf.x, 1.0 - bf.x)) * smoothstep(0.08, 0.16, min(bf.y, 1.0 - bf.y));
  float varB = (r58H(floor(buv)) - 0.5) * 0.22;
  float aa = 1.0 - smoothstep(0.22, 0.72, length(fwidth(buv)));
  diffuseColor.rgb *= (1.0 + aa * (varB - mortar * 0.36));
`);
    };
    m.customProgramCacheKey = () => 'r58SplitBrick';
    return;
  }

  if (m.name === 'B21_TaupeModularCladding') {
    m.userData.r58Surf = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.color.setRGB(0.26, 0.23, 0.20);
    m.roughness = 0.72;
    m.metalness = 0.04;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying vec3 r58P; varying vec3 r58N;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        'r58P = (modelMatrix * vec4(transformed, 1.0)).xyz;\nr58N = normalize(mat3(modelMatrix) * objectNormal);\n#include <project_vertex>',
      );
      shader.fragmentShader = 'varying vec3 r58P; varying vec3 r58N;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
  float uH = abs(r58N.x) > abs(r58N.z) ? r58P.z : r58P.x;
  vec2 puv = vec2(uH / 1.20, r58P.y / 0.85);
  vec2 pf = fract(puv);
  float seam = 1.0 - smoothstep(0.012, 0.028, min(pf.x, 1.0 - pf.x)) * smoothstep(0.014, 0.032, min(pf.y, 1.0 - pf.y));
  float aa = 1.0 - smoothstep(0.18, 0.55, length(fwidth(puv)));
  diffuseColor.rgb *= (1.0 - aa * seam * 0.28);
`);
    };
    m.customProgramCacheKey = () => 'r58B21Clad';
  }
}

export function clearR58Trees(flora) {
  if (!flora || typeof flora !== 'object') return;
  for (const key of Object.keys(flora)) {
    const arr = flora[key];
    if (!Array.isArray(arr)) continue;
    flora[key] = arr.filter((entry) => {
      if (!Array.isArray(entry) || entry.length < 6) return false;
      const [x, , z] = entry;
      // #60 B21 west service courtyard trees
      if (x >= -230.0 && x <= -184.0 && z >= -90.0 && z <= -63.0) return false;
      // #78 Fan Plaza stray trees inside hard paving & north grid area (Three z = -Blender Y)
      const by = -z;
      const rr = Math.hypot(x, by);
      const angD = Math.atan2(by, x) * (180 / Math.PI);
      if (rr >= 114.0 && rr <= 197.0 && angD >= 8.0 && angD <= 56.0) return false;
      // #80 Any tree within 19.5m of Qinfan Pavilion center Three (345.0, -144.0)
      if (Math.hypot(x - 345.0, z + 144.0) < 19.5) return false;
      // Exact cleared tree/shrub coords (#40/#67/#72/#80)
      return !R58_CLEARED_TREES_XZ.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 2.2);
    });
    // #79 Relocate 2 encroaching trees out of Lab13 forecourt asphalt onto south grass
    for (const entry of flora[key]) {
      if (Math.hypot(entry[0] - 204.96, entry[2] + 133.52) < 2.5) entry[2] = -127.8;
      if (Math.hypot(entry[0] - 271.89, entry[2] + 133.43) < 2.5) entry[2] = -126.8;
    }
  }

  // Helper for idempotent 6-tuple insertion
  const addUnique = (species, rows) => {
    if (!Array.isArray(flora[species])) flora[species] = [];
    for (const row of rows) {
      if (!flora[species].some(([x, , z]) => Math.hypot(x - row[0], z - row[2]) < 1.5)) {
        flora[species].push([...row]);
      }
    }
  };

  addUnique('ginkgo', SAXIS_GINKGO_ADD);
  addUnique('ginkgo', NAXIS_GINKGO_ADD);
  addUnique('maple', FAN_GRID_TREES_ADD);
  addUnique('elm', ZXT_SE_WOODLAND_ADD);
}
