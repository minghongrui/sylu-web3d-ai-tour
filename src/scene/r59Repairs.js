import { editBatch } from './r46Boundary.js';
import { reshape } from './r52Landmarks.js';
import r59Flora from './r59Flora.json' with { type: 'json' };

// R59 Web3D Sync: Part 0 R58 micro-closures + ALL 32 P1 fixes across Z10–Z16
// (#84-#87, #89-#94, #96-#100, #102-#103, #105-#106, #109-#112, #115-#118, #120-#124)

const YDORM_CLEAR_BOXES = [
  [786.5, 850.0, -77.0, -15.5],
  [861.0, 924.5, -53.5, 8.0],
  [929.5, 993.0, -29.5, 32.0],
  [1003.5, 1067.0, -8.0, 53.5],
  [1080.5, 1144.0, 12.5, 74.0],
];

const DARK_B30_ROOFS = new Set(['B30_RoofSlopeTan', 'B30_RoofBitumen', 'R53_DormRoof']);
const B30_CREAM_WALLS = new Set(['B30_WallCreamWhite', 'R42_Ivory', 'B30_WallWarmBeige']);
const B30_ROSE_TRIMS = new Set(['B30_TrimRosePink', 'R42_Buff', 'B30_TrimLightBeige']);
const B30_COPING_MATS = new Set(['B30_CopingStone', 'R42_Cream']);

export function installR59(root, patch) {
  const required = [
    'R59_Hosp_2F_WinFrameRestore', 'R59_SG_GraniteBollards',
    'R59_QinYuan_SWaveHedge', 'R59_QinYuan_LanternPillars',
    'R59_Qinhu_SteppedIslands', 'R59_ArchBridge_TwinPipes',
    'R59_Z11_WalkwayPatch', 'R59_B26_VB7_GreenCourts',
    'R59_B25_TensileCanopy', 'R59_B25_WhiteMasts', 'R59_B25_WestStands_Tiers',
    'R59_B25_SouthCurveStand', 'R59_B25_FieldSandZones', 'R59_SMG_SignText',
    'R59_StadiumEast_SingleRoad', 'R59_Yifan_DetailedTruss',
    'R59_Yifan_PyramidGlass', 'R59_Yifan_FlatCourtyard', 'R59_Yifan_ParkingLines',
    'R59_Dining1_TreePitCurbs', 'R59_Dining1_SkylightGlass', 'R59_Dining1_IslandGrass',
    'R59_B28_SkylightGlass', 'R59_B30_GableWalls',
    'R59_YDorm_CircularPenthouses', 'R59_Z16_FencePickets', 'R59_Dorm14_Canopies',
  ];
  if (root.userData.r59 || !required.every((n) => patch.getObjectByName(n)?.isMesh)) return;
  root.updateMatrixWorld(true);
  const get = (n) => root.getObjectByName(n);

  // 1. Remove obsolete / superseded root objects (Part 0 + Z10-Z16)
  const exactRemovals = [
    // Part 0: low-poly bollards superseded by smooth 20x14 R59 bollards
    'R58_SG_GraniteBollards', 'R58_Z05_PlazaBollards',
    // Z10 (#84/#85)
    'R13_A07_UndividedAsphalt', 'Z2_QinYuan_MedianStonePillars', 'Z2_QinYuan_MedianPillarGlass',
    'Z2_QinYuan_MedianSoil', 'R15_Qinhu_SE_CheckerPlaza',
    'B23_Boardwalk_Lamps', 'B23_Boardwalk_LampGlow',
    // Z11 (#90)
    'B26_VolleyballAntennae', 'B26_VolleyballGreenCourts', 'B26_VolleyballWhiteLines',
    'B26_VolleyballNetPosts', 'B26_VolleyballNetMesh', 'B26_VolleyballNetTapes',
    // Z12 (#91/#96/#98)
    'B25_TensileMembraneCanopy', 'B25_RostrumSteelFrame', 'B25_RostrumCables', 'SMG_SignText_Mesh', 'SMG_SignText',
    'V24_1_South1_DarkCarriageway', 'V24_1_South1_MedianCurb', 'V24_1_South1_MedianBed',
    // Z13 (#103)
    'R30_Lawn', 'R30_Curb', 'R30_Curve', 'R30_Trim', 'R30_Inset', 'R30_Bay', 'R30_Paint',
    // Z14 (#109/#111/#112)
    'R42_Wood', 'R2_C04_PlazaTreePits', 'Z5_Dining1_PlanterCurb', 'Z5_Dining1_PlanterGrass',
    'V25_B27_PlanterQuarryCurbs', 'R11W2_B28_SkyBase_W', 'R11W2_B28_SkyBase_E',
    'R11W2_B28_SkyGlass_W', 'R11W2_B28_SkyGlass_E', 'R27_B28_Steel',
    // Z16 (#121)
    'V10_Z5_Dorm_1Y_CorePenthouse', 'V10_Z5_Dorm_1Y_CorePenthouseCap',
    'V10_Z5_Dorm_2Y_CorePenthouse', 'V10_Z5_Dorm_2Y_CorePenthouseCap',
    'V10_Z5_Dorm_3Y_CorePenthouse', 'V10_Z5_Dorm_3Y_CorePenthouseCap',
    'V10_Z5_Dorm_4Y_CorePenthouse', 'V10_Z5_Dorm_4Y_CorePenthouseCap',
    'V10_Z5_Dorm_5Y_CorePenthouse', 'V10_Z5_Dorm_5Y_CorePenthouseCap',
  ];
  for (const nm of exactRemovals) get(nm)?.removeFromParent();

  // Collect meshes before editBatch / mutation (NEVER mutate inside root.traverse)
  const allRootMeshes = [];
  const singlePrimCars = [];
  let goodCarTemplate = null;
  root.traverse((o) => {
    if (o.isMesh) {
      allRootMeshes.push(o);
      if (o.name.startsWith('PH9_RealCar_') && (!o.parent || !o.parent.name.startsWith('PH9_RealCar_'))) {
        singlePrimCars.push(o);
      }
    } else if (!goodCarTemplate && o.name.startsWith('PH9_RealCar_') && o.children.length >= 8) {
      goodCarTemplate = o;
    }
  });

  // 2. #105 Z13-007: Replace ALL 45 single-primitive ghost PH9_RealCar_* meshes campus-wide with cloned 15-prim SU7!
  let swappedCars = 0;
  if (goodCarTemplate && singlePrimCars.length > 0) {
    for (const ghost of singlePrimCars) {
      const parent = ghost.parent;
      if (!parent) continue;
      const paintMat = ghost.material;
      const clone = goodCarTemplate.clone(true);
      clone.name = ghost.name + '_Fixed';
      clone.position.copy(ghost.position);
      clone.rotation.copy(ghost.rotation);
      clone.scale.copy(ghost.scale);
      // Preserve this car's original body paint color on its paint primitive while keeping dark glass/tires/lights!
      if (paintMat && paintMat.name && paintMat.name.startsWith('PH9_CarPaint_')) {
        clone.traverse((sub) => {
          if (sub.isMesh && sub.material && sub.material.name && sub.material.name.startsWith('PH9_CarPaint_')) {
            sub.material = paintMat;
          }
        });
      }
      parent.add(clone);
      ghost.removeFromParent();
      swappedCars++;
    }
  }
  root.userData.r59SwappedCars = swappedCars;

  // 3. Targeted editBatch cuts on legacy merged batches (Blender coords x = wx, y = -wz, z = wy)
  // (a) #84 Qinyuan median lane markings
  for (const nm of ['Batch_SYLU_MARK_Mat_V20_WhiteRoadPaint_0', 'R29Web_SYLU_MARK_Mat_V20_WhiteRoadPaint']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y) => x >= 121.0 && x <= 465.0 && y >= 6.4 && y <= 11.6);
  }
  // (b) #85 Qinhu SE thick checker plaza (Z=0.47) & overlapping east stepped plaza off B23 boardwalk
  const r15Stone = get('Batch_R15_CircPlaza_Stone_0');
  if (r15Stone?.isMesh) editBatch(r15Stone, (x, y) => x >= 439.0 && x <= 466.0 && y >= 51.0 && y <= 78.0);
  const v3Gran = get('Batch_MatV3_Granite_0');
  if (v3Gran?.isMesh) editBatch(v3Gran, (x, y) => x >= 427.5 && x <= 463.8 && y >= 38.5 && y <= 85.6);

  // (c) #90 B26 Volleyball 6-court geometry (leave tennis X<660 & soccer Y<248 untouched!)
  for (const nm of ['Batch_B26_AcrylicGreen_0', 'Batch_B26_LineWhite_0', 'Batch_B26_HoopStandBlue_0', 'Batch_B26_NetDark_0']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y, z) => x >= 679.5 && x <= 762.6 && y >= 248.5 && y <= 275.5 && z > 0.048);
  }

  // (d) #92 B25 Old curved West North/South stands & East Grandstand south tall wall past Y=-139.5
  for (const nm of [
    'Batch_B25_ConcreteStand_0', 'Batch_B25_WhiteConcreteWall_0',
    'Batch_Z2_StadiumConcretePanels_0', 'Batch_B25_SteelGalv_0', 'B25_EastGrandstand_BlueDoors',
  ]) {
    const o = get(nm);
    if (!o?.isMesh) continue;
    editBatch(o, (x, y, z) => (
      (x >= 310.0 && x <= 337.0 && y >= -182.0 && y <= -8.0 && z > -0.05) ||
      (x >= 408.0 && x <= 440.0 && y >= -186.0 && y <= -139.5 && z > -0.05)
    ));
  }

  // (e) #98 Fabricated 22m dual-carriageway V24_1_South1_* in X[484.5,507.5], Y[-158,-24]
  for (const nm of ['Batch_V24_1_DarkAsphalt_0', 'Batch_V24_1_GraniteCurb_0', 'Batch_V24_1_MedianSoil_0']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y) => x >= 484.5 && x <= 507.5 && y >= -158.0 && y <= -24.0);
  }
  const blkPole = get('Batch_Mat_V20_MatteBlackPole_0');
  if (blkPole?.isMesh) editBatch(blkPole, (x, y) => x >= 493.0 && x <= 499.0 && y >= -154.0 && y <= -28.0);

  // (f) #99 Fabricated dead-end PH9_SouthHunnan_Roads strictly south of G1501 diagonal (preserving Nanping East Rd!)
  const v25Asph = get('Batch_V25_DarkAsphalt_0');
  if (v25Asph?.isMesh) {
    editBatch(v25Asph, (x, y) => (
      (x >= 452.0 && x <= 468.0 && y >= -742.0 && y <= -292.0) ||
      (x >= 260.0 && x <= 1525.0 && y >= -348.0 && y <= -332.0 && y < -402.0 + 0.317 * x)
    ));
  }

  // (g) #100 Yifan portal lintel bottom lift (Z<9.80 -> 10.12) & letter shift +0.25m
  for (const nm of ['R22Web_R22_Zinc', 'Portal_FrontStoneBeam']) {
    const o = get(nm);
    if (o?.isMesh) {
      reshape(o, (x, y, z) => (x >= 511.0 && x <= 515.0 && y >= -17.0 && y <= 23.0 && z >= 9.35 && z < 9.80 ? [x, y, 10.12] : null));
    }
  }
  const yifanLetters = get('R22Web_R22_Letter');
  if (yifanLetters?.isMesh) {
    reshape(yifanLetters, (x, y, z) => (x >= 510.5 && x <= 512.5 && y >= -5.0 && y <= 10.0 && z >= 9.5 && z <= 12.2 ? [x, y, z + 0.25] : null));
  }

  // (h) #102 Cut 18 flat louver boxes on Yifan A/B wings (X[527.5,563.5], |Y-3.12| in [23.5,40.5], Z>13.15)
  for (const nm of ['R24Web_R24_Battens', 'R24Web_R24_Aluminium', 'R24Web_R24_Seam']) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y, z) => x >= 527.5 && x <= 563.5 && Math.abs(y - 3.12) >= 23.5 && Math.abs(y - 3.12) <= 40.5 && z > 13.15);
    }
  }

  // (i) #106 Dining 1 SouthFascia_Reveal1 east of X=862.8
  const revGray = get('Batch_B27_WallRevealGray_0');
  if (revGray?.isMesh) {
    editBatch(revGray, (x, y, z) => x >= 862.6 && x <= 895.0 && y >= 169.3 && y <= 169.65 && z >= 9.7 && z <= 10.0);
  }

  // (j) #110/#112 Cut colliding Dining 1 roof skylights & old B28 skylights from R27Web & R55
  for (const nm of ['R27Web_R27_Opal', 'R27Web_R27_Steel', 'R27Web_R27_Nickel']) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y, z) => (
        (x >= 855.0 && x <= 926.0 && y >= 148.0 && y <= 215.0 && z >= 9.4 && z <= 10.5) ||
        (x >= 792.0 && x <= 862.0 && y >= 47.0 && y <= 81.0 && z >= 8.3 && z <= 12.2)
      ));
    }
  }
  for (const nm of ['R55_Light', 'R55_Metal']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y) => x < 865.0 && y < 82.0);
  }
  // (k) #111 Cut old Dining 1 flat planter curbs in X[815,841], Y[106.5,122.5]
  for (const nm of ['Batch_MatV3_CurbLight_0', 'Batch_V25_QuarryCurb_0']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y) => x >= 815.0 && x <= 841.5 && y >= 106.5 && y <= 122.5);
  }

  // (l) #121 Cut solid Y-dorm core penthouses (Z>24.1, X[810,1120], Y[-55,55])
  for (const nm of ['Batch_MatV10_YDormPenthouseWall_0', 'Batch_MatV10_YDormPenthouseRoof_0']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y, z) => x >= 810.0 && x <= 1120.0 && y >= -55.0 && y <= 55.0 && z > 24.1);
  }

  // 4. Rebind R59_Lite_* placeholder materials on patch & configure transparency/glass/sign flags
  const matLookup = {
    R59_Lite_SYLU_Asphalt_World: get('Batch_SYLU_Asphalt_World_0')?.material,
    R59_Lite_V18_CurbGranite: get('Batch_V18_CurbGranite_0')?.material,
    R59_Lite_SYLU_Master_Grass_V3: get('Batch_SYLU_Master_Grass_V3_0')?.material,
    R59_Lite_R33_Stone: get('R29Web_R33_Stone')?.material,
    R59_Lite_B25_ConcreteStand: get('Batch_B25_ConcreteStand_0')?.material,
    R59_Lite_B25_WhiteConcreteWall: get('Batch_B25_WhiteConcreteWall_0')?.material,
    R59_Lite_B25_SteelGalv: get('Batch_B25_SteelGalv_0')?.material,
    R59_Lite_B26_AcrylicGreen: get('Batch_B26_AcrylicGreen_0')?.material,
    R59_Lite_B26_LineWhite: get('Batch_B26_LineWhite_0')?.material,
    R59_Lite_B26_HoopStandBlue: get('Batch_B26_HoopStandBlue_0')?.material,
    R59_Lite_B26_NetDark: get('Batch_B26_NetDark_0')?.material,
    R59_Lite_B26_RedAccent: get('Batch_B26_RedAccent_0')?.material,
    R59_Lite_MatZ5_YWall: get('Z5_Dorm_1Y')?.material,
  };
  patch.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mn = o.material.name || '';
    if (matLookup[mn]) {
      o.material = matLookup[mn];
    } else if (mn === 'R59_SMG_SignGoldMat') {
      o.material.side = 2;
      o.material.transparent = true;
      o.material.alphaTest = 0.08;
      o.material.depthWrite = false;
      o.renderOrder = 5;
      o.material.userData.campusFinish = true;
    } else if (mn === 'R59_Yifan_SkylightGlass' || mn === 'R59_Dining1_SkylightGlass') {
      o.material.roughness = 0.08;
      o.material.metalness = 0.24;
      o.material.envMapIntensity = 1.65;
      o.material.userData.campusFinish = true;
    } else if (mn === 'R59_B25_TensileMembrane' || mn === 'R59_Dorm_RedBannerMat') {
      o.material.side = 2;
      o.material.userData.campusFinish = true;
    } else if (mn === 'R59_Lite_MatZ5_YTrim') {
      o.material.color.setRGB(0.56, 0.28, 0.28);
      o.material.roughness = 0.76;
      o.material.userData.campusFinish = true;
    } else if (mn === 'R59_Lite_Mat_Z5_Dorm_14_T') {
      o.material.color.setRGB(0.58, 0.46, 0.34);
      o.material.roughness = 0.80;
      o.material.userData.campusFinish = true;
    } else {
      o.material.userData.campusFinish = true;
    }
  });

  // 5. Sync in-place material calibrations on root (Z10 bridge stone, Z12 track/turf, Z15 B30 roofs/walls/coping, Z16 Y-dorms & Dorm14)
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      if (m.name === 'B23_GraniteGray') {
        m.color.setRGB(0.44, 0.43, 0.40);
        m.roughness = 0.82;
        m.userData.campusFinish = true;
      } else if (m.name === 'B25_TrackRedEPDM') {
        m.color.setRGB(0.36, 0.105, 0.088);
        m.roughness = 0.84;
        m.userData.campusFinish = true;
      } else if (DARK_B30_ROOFS.has(m.name)) {
        m.map = null;
        m.color.setRGB(0.045, 0.046, 0.048);
        m.roughness = 0.90;
        m.metalness = 0.0;
        m.userData.campusFinish = true;
      } else if (B30_CREAM_WALLS.has(m.name)) {
        m.map = null;
        m.color.setRGB(0.66, 0.56, 0.44);
        m.roughness = 0.84;
        m.userData.campusFinish = true;
      } else if (B30_ROSE_TRIMS.has(m.name)) {
        m.map = null;
        m.color.setRGB(0.56, 0.30, 0.28);
        m.roughness = 0.78;
        m.userData.campusFinish = true;
      } else if (B30_COPING_MATS.has(m.name)) {
        m.map = null;
        m.normalMap = null;
        m.color.setRGB(0.62, 0.59, 0.54);
        m.roughness = 0.80;
        m.userData.campusFinish = true;
      } else if (m.name === 'MatZ5_YWall') {
        m.map = null;
        m.color.setRGB(0.66, 0.64, 0.60);
        m.roughness = 0.82;
        m.userData.campusFinish = true;
      } else if (m.name === 'MatZ5_YTrim') {
        m.map = null;
        m.color.setRGB(0.56, 0.28, 0.28);
        m.roughness = 0.76;
        m.userData.campusFinish = true;
      } else if (m.name === 'MatZ5_YGlass') {
        m.color.setRGB(0.10, 0.17, 0.24);
        m.roughness = 0.08;
        m.metalness = 0.22;
        m.envMapIntensity = 1.65;
        m.userData.campusFinish = true;
      } else if (m.name === 'Mat_Z5_Dorm_14_W') {
        m.map = null;
        m.color.setRGB(0.68, 0.58, 0.45);
        m.roughness = 0.84;
        m.userData.campusFinish = true;
      } else if (m.name === 'Mat_Z5_Dorm_14_T') {
        m.map = null;
        m.color.setRGB(0.58, 0.46, 0.34);
        m.roughness = 0.80;
        m.userData.campusFinish = true;
      } else if (m.name === 'R57_WM_WoodPlaque' && m.emissive) {
        m.emissive.setRGB(0.18, 0.11, 0.05);
      }
    }
  });

  // Also ensure B30_Dorms_roof_slope_tan gets dark charcoal before mergeStaticCampus
  const b30Slope = get('B30_Dorms_roof_slope_tan');
  if (b30Slope?.isMesh && b30Slope.material) {
    const m = b30Slope.material.clone();
    m.name = 'B30_RoofSlopeTan';
    m.map = null;
    m.color.setRGB(0.045, 0.046, 0.048);
    m.roughness = 0.90;
    m.userData.campusFinish = true;
    b30Slope.material = m;
  }

  root.add(patch);
  root.userData.r59 = true;
}

/** R59 world-space procedural surface upgrades (runs after r57/r58SurfaceFinish):
 * 1) #93 B25 Artificial Soccer Turf override on R46_GrassLight/Dark (removes natural yellow campus grass noise!)
 * 2) #94 B25_ConcreteStand world-space tread/riser contrast + 0.42m horizontal step shadow seams
 * 3) #102 R24_BrightRoof standing-seam ribbed silver-gray metal roof shader (Zone C/D/E/F)
 * 4) #116 R42_Dining & R42_Band 0.4m square concrete paver seams + per-tile shade variation
 * 5) #85 B23_BoardwalkTimber weathered plank seam shader
 * 6) #118 B30 dark charcoal roofs (ensures override after r57SurfaceFinish!)
 */
export function r59SurfaceFinish(m) {
  if (!m || m.userData.r59Surf) return;

  // #118 Dark charcoal B30 roofs (override r57's 0.19 light gray!)
  if (DARK_B30_ROOFS.has(m.name)) {
    m.userData.r59Surf = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.color.setRGB(0.045, 0.046, 0.048);
    m.roughness = 0.90;
    m.metalness = 0.0;
    return;
  }

  // #93 Dedicated uniform deep-green artificial soccer turf (overrides r57 yellow campus lawn!)
  if (m.name === 'R46_GrassLight' || m.name === 'R46_GrassDark' || m.name === 'B25_ArtificialSoccerTurf') {
    m.userData.r59Surf = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.color.setRGB(0.032, 0.088, 0.028);
    m.roughness = 0.90;
    m.metalness = 0.0;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying vec2 r59TurfXZ;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        'r59TurfXZ = (modelMatrix * vec4(transformed, 1.0)).xz;\n#include <project_vertex>',
      );
      shader.fragmentShader = 'varying vec2 r59TurfXZ;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
  float band = 0.5 + 0.5 * sin(r59TurfXZ.y * 0.52);
  diffuseColor.rgb *= (0.94 + band * 0.10);
`);
    };
    m.customProgramCacheKey = () => 'r59SoccerTurf';
    return;
  }

  // #94 B25_ConcreteStand tread vs riser contrast + horizontal 0.42m step shadow seams
  if (m.name === 'B25_ConcreteStand') {
    m.userData.r59Surf = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.color.setRGB(0.46, 0.45, 0.43);
    m.roughness = 0.86;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying vec3 r59StP; varying vec3 r59StN;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        'r59StP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nr59StN = normalize(mat3(modelMatrix) * objectNormal);\n#include <project_vertex>',
      );
      shader.fragmentShader = 'varying vec3 r59StP; varying vec3 r59StN;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
  float isTread = smoothstep(0.35, 0.65, abs(r59StN.y));
  float stepPhase = fract(r59StP.y / 0.42);
  float seam = 1.0 - smoothstep(0.0, 0.12, stepPhase);
  float tone = mix(0.56, 1.02, isTread) * (1.0 - seam * 0.24);
  diffuseColor.rgb *= tone;
`);
    };
    m.customProgramCacheKey = () => 'r59StadiumStand';
    return;
  }

  // #102 R24_BrightRoof standing-seam silver-gray ribbed metal shader (kept crisp at aerial distance!)
  if (m.name === 'R24_BrightRoof') {
    m.userData.r59Surf = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.color.setRGB(0.52, 0.54, 0.57);
    m.metalness = 0.48;
    m.roughness = 0.36;
    m.envMapIntensity = 1.15;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying vec3 r59RfP;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        'r59RfP = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#include <project_vertex>',
      );
      shader.fragmentShader = 'varying vec3 r59RfP;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
  float rib = fract(r59RfP.z / 0.55);
  float seam = 1.0 - smoothstep(0.0, 0.14, rib) * smoothstep(0.0, 0.14, 1.0 - rib);
  float aa = 1.0 - smoothstep(0.35, 1.25, fwidth(r59RfP.z / 0.55));
  diffuseColor.rgb *= (1.0 - aa * seam * 0.28);
`);
    };
    m.customProgramCacheKey = () => 'r59StandingSeam';
    return;
  }
  if (m.name === 'R24_Felt') {
    m.userData.r59Surf = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.color.setRGB(0.14, 0.15, 0.16);
    m.roughness = 0.88;
    return;
  }

  // #116 Dining Plaza 0.4m square paver seams on R42_Dining & R42_Band (or R33_Dining)
  if (m.name === 'R42_Dining' || m.name === 'R42_Band' || m.name === 'R33_Dining') {
    m.userData.r59Surf = true;
    m.userData.campusFinish = true;
    m.map = null;
    if (m.name === 'R42_Band') m.color.setRGB(0.39, 0.22, 0.17);
    else m.color.setRGB(0.61, 0.54, 0.44);
    m.roughness = 0.85;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying vec2 r59DpXZ;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        'r59DpXZ = (modelMatrix * vec4(transformed, 1.0)).xz;\n#include <project_vertex>',
      );
      shader.fragmentShader = `varying vec2 r59DpXZ;
float r59H(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
` + shader.fragmentShader.replace('#include <map_fragment>', `
  vec2 tuv = r59DpXZ / 0.40;
  vec2 tf = fract(tuv);
  float seam = 1.0 - smoothstep(0.03, 0.08, min(tf.x, 1.0 - tf.x)) * smoothstep(0.03, 0.08, min(tf.y, 1.0 - tf.y));
  float tv = (r59H(floor(tuv)) - 0.5) * 0.14;
  float aa = 1.0 - smoothstep(0.20, 0.65, length(fwidth(tuv)));
  diffuseColor.rgb *= (1.0 + aa * (tv - seam * 0.26));
`);
    };
    m.customProgramCacheKey = () => 'r59DiningPaver04';
    return;
  }

  // #85 B23_BoardwalkTimber crisp plank seams
  if (m.name === 'B23_BoardwalkTimber') {
    m.userData.r59Surf = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.color.setRGB(0.36, 0.23, 0.13);
    m.roughness = 0.80;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying vec2 r59BwXZ;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        'r59BwXZ = (modelMatrix * vec4(transformed, 1.0)).xz;\n#include <project_vertex>',
      );
      shader.fragmentShader = 'varying vec2 r59BwXZ;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
  float pv = (r59BwXZ.x + r59BwXZ.y) / 0.18;
  float pf = fract(pv);
  float gap = 1.0 - smoothstep(0.04, 0.10, min(pf, 1.0 - pf));
  float aa = 1.0 - smoothstep(0.18, 0.60, fwidth(pv));
  diffuseColor.rgb *= (1.0 - aa * gap * 0.45);
`);
    };
    m.customProgramCacheKey = () => 'r59BoardwalkTimber';
  }
}

export function clearR59Trees(flora) {
  if (!flora || typeof flora !== 'object') return;
  for (const key of Object.keys(flora)) {
    const arr = flora[key];
    if (!Array.isArray(arr)) continue;
    flora[key] = arr.filter((entry) => {
      if (!Array.isArray(entry) || entry.length < 6) return false;
      const [x, , z] = entry;
      const by = -z;
      // #84 Qinyuan stray 27 hedges (Bl X[360,460], Y[5.5,9.0])
      if (key === 'hedge' && x >= 360.0 && x <= 460.0 && by >= 5.5 && by <= 9.0) return false;
      // #89 Clear short sparse old B26 buffer trees right along the new 5 poplar windbreak bands
      if ((key === 'elm' || key === 'maple') && (
        (x >= 552.0 && x <= 562.0 && by >= 140.0 && by <= 308.0) ||
        (x >= 554.0 && x <= 662.0 && by >= 140.0 && by <= 149.0)
      )) return false;
      // #98 Clear fabricated V24_1_South1 median trees/shrubs (Bl X[489,503], Y[-155,-26])
      if (x >= 489.0 && x <= 503.0 && by >= -155.0 && by <= -26.0) return false;
      // #103 Clear Yifan peanut-island moved shrubs (Bl X[565,610], Y[-30,38])
      if ((key === 'ball_shrub' || key === 'hedge') && x >= 565.0 && x <= 610.0 && by >= -30.0 && by <= 38.0) return false;
      // #111 Clear sparse Dining 1 planter shrubs (Bl X[815,841.5], Y[106.5,122.5])
      if ((key === 'ball_shrub' || key === 'hedge') && x >= 815.0 && x <= 841.5 && by >= 106.5 && by <= 122.5) return false;
      // #120 Clear Z15 mechanical straight-line road-invading trees (Bl X[945,1225], Y~249, Y~200, Y~258)
      if (key !== 'ball_shrub' && key !== 'hedge' && x >= 945.0 && x <= 1225.0 && (
        (by >= 247.5 && by <= 250.5) || (by >= 198.0 && by <= 201.0) || (by >= 256.5 && by <= 259.5)
      )) return false;
      // #123 Clear trees colliding with Z5_Dorm_1Y..5Y footprints
      if (key !== 'ball_shrub' && key !== 'hedge' && YDORM_CLEAR_BOXES.some(
        ([x0, x1, y0, y1]) => x >= x0 && x <= x1 && by >= y0 && by <= y1,
      )) return false;
      return true;
    });
  }

  // Idempotent 6-tuple insertion from r59Flora.json (exact Blender R59 coordinates!)
  for (const [species, rows] of Object.entries(r59Flora)) {
    if (!Array.isArray(flora[species])) flora[species] = [];
    for (const row of rows) {
      if (!flora[species].some(([x, , z]) => Math.hypot(x - row[0], z - row[2]) < 1.2)) {
        flora[species].push([...row]);
      }
    }
  }
}
