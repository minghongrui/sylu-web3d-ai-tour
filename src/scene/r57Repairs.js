import { editBatch } from './r46Boundary.js';
import { reshape } from './r52Landmarks.js';

// Global flat-roof checkerboard eradication (closes #69 Z07-008 + #43/#46/#73/#42 roofs in Web3D)
const ROOF_COLORS = {
  B08_BitumenRoof: [0.22, 0.22, 0.22],
  B09_RoofLightBeigeGray: [0.27, 0.24, 0.20],
  B10_BitumenRoof: [0.22, 0.22, 0.22],
  B11_RoofConcrete: [0.26, 0.26, 0.25],
  B12_WeatheredRoof: [0.22, 0.22, 0.22],
  B13_WeatheredBitumenRoof: [0.24, 0.24, 0.23],
  B14_WeatheredRoof: [0.25, 0.25, 0.24],
  B16_RoofMembraneDark: [0.16, 0.17, 0.17],
  B17_RoofDarkBitumen: [0.16, 0.16, 0.16],
  B17_RoofWarmGray: [0.26, 0.25, 0.23],
  B19_RoofBeigeGray: [0.25, 0.24, 0.22],
  B21_RoofWaterproofDark: [0.17, 0.18, 0.18],
  B22_LabBitumenRoof: [0.22, 0.22, 0.22],
  B27_WeatheredRoof: [0.23, 0.23, 0.22],
  B28_WeatheredRoof: [0.23, 0.23, 0.22],
  B30_RoofBitumen: [0.19, 0.19, 0.19],
  B31_RoofConcrete: [0.27, 0.27, 0.26],
  B33_RoofBitumen: [0.22, 0.22, 0.22],
  MatZ1_DarkRoof: [0.17, 0.17, 0.18],
  MatZ4_AptRoof: [0.21, 0.21, 0.21],
  MatZ5_YRoof: [0.21, 0.21, 0.21],
  ZXT_WeatheredBitumenRoof: [0.22, 0.22, 0.21],
  MergedTex_31: [0.23, 0.23, 0.22],
};

// Dark warm split-brick masonry upgrade for Z02/Z03/Z04/Z05 college halls (replaces R55 flat map=null tint)
const SPLIT_BRICK_MATS = {
  B10_WarmGraySplitBrick: [0.13, 0.115, 0.10],
  B11_GraySplitBrick: [0.135, 0.12, 0.105],
  B12_GrayBrownSplitBrick: [0.14, 0.125, 0.11],
  B13_GraySplitBrick: [0.13, 0.112, 0.098],
  B14_GraySplitBrick: [0.115, 0.118, 0.118],
  B12_RedBrickMasonry: [0.26, 0.082, 0.052],
};

// Extended grass materials missed by R55 lawnFinish (fixes smooth plastic dorm/courtyard lawns)
const EXTRA_GRASS_RE = /^(MatV7_PlanterGrass|V18_TriIslandGrass|V19_CommunityLawn|R30_Lawn|R46_GrassDark|R46_GrassLight|R19_DryGrass|Mat_V22_TurfGridStrip|grass_bermuda_01|grass_medium_01|grass_medium_02)$/;

// Trees cleared in R57 (Three.js [x, z] coords): #40 B13 courtyard, #42 Chuangyan corner, #48 Z03 road/T-junction, #56/#59/#60 Z05 plazas/parking
const R57_CLEARED_TREES_XZ = [
  [-216.0, 12.0], [-215.0, -12.0], [-201.76, 23.67],
  [-272.84, 54.10], [-272.99, 52.95],
  [-389.51, 329.94], [-375.23, 334.24], [-310.59, 337.28], [-313.36, 336.14],
  [-309.88, 337.28], [-163.52, 224.43],
  [-118.06, -90.39], [-246.07, -213.7], [-247.9, -211.24], [-242.79, -192.87],
];

// New Weapon Plaza ginkgo grid trees (#47 Z03-006, 20 young ginkgos flanking the 6.8m central axis, 6-tuple [x,y,z,r,h,rot])
const WP_GINKGO_ADD = [
  [-184, 0, 152, 2.2, 8.8, 0.2], [-184, 0, 162, 2.3, 9.2, 1.1], [-184, 0, 172, 2.1, 8.5, 2.3], [-184, 0, 182, 2.2, 9.0, 0.7],
  [-198, 0, 156, 2.3, 9.1, 1.9], [-198, 0, 166, 2.1, 8.6, 3.1], [-198, 0, 176, 2.4, 9.4, 0.4], [-198, 0, 198, 2.2, 8.8, 2.8],
  [-158, 0, 148, 2.1, 8.5, 1.5], [-158, 0, 156, 2.2, 9.0, 2.7], [-158, 0, 202, 2.2, 8.8, 0.9], [-150, 0, 152, 2.3, 9.2, 3.5],
  [-176, 0, 152, 2.2, 8.7, 2.1], [-176, 0, 162, 2.3, 9.1, 0.3], [-176, 0, 172, 2.1, 8.6, 1.7], [-176, 0, 204, 2.2, 8.9, 2.9],
  [-208, 0, 188, 2.2, 9.0, 1.2], [-208, 0, 198, 2.1, 8.4, 2.4], [-190, 0, 204, 2.3, 9.3, 0.8], [-166, 0, 206, 2.1, 8.6, 3.2],
];

// Central avenue median shrubs (#50 Z04-002, strictly avoiding Shuanghui stele & crosswalk gaps, 6-tuple [x,y,z,r,h,rot])
const NAXIS_MEDIAN_SHRUBS_ADD = [
  [0.0, 0, -266, 0.95, 0.95, 0.2], [0.0, 0, -258, 0.95, 0.95, 1.1], [0.0, 0, -250, 0.95, 0.95, 2.0],
  [0.0, 0, -230, 0.95, 0.95, 0.5], [0.0, 0, -222, 0.95, 0.95, 1.7], [0.0, 0, -214, 0.95, 0.95, 2.8],
  [0.0, 0, -193, 0.95, 0.95, 0.9], [0.0, 0, -185, 0.95, 0.95, 2.2], [0.0, 0, -177, 0.95, 0.95, 3.1],
  [0.0, 0, -156, 0.95, 0.95, 1.4], [0.0, 0, -148, 0.95, 0.95, 2.6],
];

export function installR57(root, patch) {
  const required = [
    'R57_B13_RedBanner', 'R57_Lib_DomeSaucerCanopy', 'R57_Lib_ButterflyWings',
    'R57_Lib_NSOculusCrownsAndTerraces', 'R57_Z05_CollegeBrickPlaza', 'R57_B21_SE_FanPlaza',
    'R57_WP_TitleBoulder', 'R57_J6_DecalPlates', 'R57_Z1_CoolingTowers',
    'R57_NAxis_MedianHedges', 'R57_WM_PorticoLedFace', 'R57_WM_CenteredWoodPlaque',
  ];
  if (root.userData.r57 || !required.every((n) => patch.getObjectByName(n)?.isMesh)) return;
  root.updateMatrixWorld(true);
  const get = (n) => root.getObjectByName(n);

  // 1. Remove obsolete/duplicated root objects superseded by R57 (Z01-Z06 + B15 plaque bars)
  const exactRemovals = [
    'V22_OctPlaza_FountainWater', 'R2_C07_FountainBasinWater', 'V22_OctPlaza_StoneFountain',
    'Z4_B13_EntrancePlanterCurbs', 'Z4_B13_EntrancePlanterSoil', 'R12_B13_RedBannerCloth',
    'R12_B13_RedBannerText_Mesh', 'Z1_SW_ChillerAnnex', 'Z3R2_J6_SweptWings', 'T34_DriverHatch',
    'CW_NorthGate_In', 'R11W2_B10_HaloRing_0', 'R11W2_B10_HaloRing_1', 'R11W2_B10_HaloRing_2',
    'R27_B21_Nickel', 'R27_B12_Blue', 'R12_B12_FlushWalkway', 'R12_B12_WalkCurbL', 'R12_B12_WalkCurbR',
    'Portal_East_WeaponMuseum_IntPlaque', 'R17_B03_Museum_Maroon', 'R17_B03_Museum_Entry',
    'R17_B03_Museum_Brass', 'R17_B03_Museum_Spandrel', 'J5_WM_PorticoLedBox', 'J5_WM_PorticoLedFace',
    'R14_A11_WoodenPlaque', 'V22_NW_ParkedCar_03', 'V22_NW_ParkedCar_04', 'V22_NW_ParkedCar_05',
  ];
  for (const nm of exactRemovals) get(nm)?.removeFromParent();

  const prefixRemovals = [];
  root.traverse((o) => {
    if (
      o.name.startsWith('Perg_East_Col_') || o.name.startsWith('Perg_East_Base_') ||
      o.name.startsWith('Perg_West_Col_') || o.name.startsWith('Perg_West_Base_') ||
      o.name.startsWith('R15_SE_PergVine_') || o.name.startsWith('R15_NW_PergVine_') ||
      o.name.startsWith('R15_NE_PergVine_') || o.name.startsWith('R13_A29_RightShrub_') ||
      o.name.startsWith('B12_AC_SE_') || o.name.startsWith('R12_Engr_Plaque_') ||
      o.name.startsWith('Portal_East_WeaponMuseum_Lantern') ||
      o.name.startsWith('Portal_West_Lantern') ||
      o.name.startsWith('Portal_South_History_Lantern')
    ) {
      prefixRemovals.push(o);
    }
  });
  for (const o of prefixRemovals) o.removeFromParent();

  // 2. Cut merged-batch duplicate triangles in Web3D where legacy items were baked into StaticMerge / Batch meshes:
  //    (a) #49 North Gate duplicate crosswalks (Blender X[-12.5,12.5], Y[275,320])
  for (const nm of [
    'Batch_SYLU_MARK_Mat_V20_WhiteRoadPaint_0', 'Batch_SYLU_MARK_Z7R1_RoadPaintWhite_0',
    'Batch_SYLU_MARK_MatV3_RoadPaintWhite_0', 'R29Web_R33_Paint',
  ]) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y) => x >= -12.5 && x <= 12.5 && y >= 275.0 && y <= 320.0);
  }
  //    (b) #54 Floating R27_B21_Nickel ring in StaticMerge_50 / R27Web_R27_Nickel (Blender Z in [13.35,13.50], R > 18m around (-154.09,98.36))
  for (const nm of ['R27Web_R27_Nickel', 'StaticMerge_50']) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y, z) => z >= 13.34 && z <= 13.52 && Math.hypot(x + 154.09, y - 98.36) > 18.0 && Math.hypot(x + 154.09, y - 98.36) < 28.0);
    }
  }
  //    (c) #52 R11W2_B10_HaloRing_0..2 if baked into a batch (Blender X[-89,-64], Y[252,277], Z[19.4,20.1])
  //    Collect targets BEFORE calling editBatch (which may call removeFromParent inside traverse!)
  const haloMeshes = [];
  root.traverse((o) => {
    if (o.isMesh && (o.material?.name === 'R11W2_B10_HaloSilver' || o.name.includes('R11W2_B10_Halo'))) {
      haloMeshes.push(o);
    }
  });
  for (const o of haloMeshes) {
    editBatch(o, (x, y, z) => x >= -89.0 && x <= -64.0 && y >= 252.0 && y <= 277.5 && z >= 19.3 && z <= 20.2);
  }
  //    (d) #43 B13 high roof white boxes (Z > 21.25 around B13 Blender X[-256,-165], Y[-46,43])
  for (const nm of ['Batch_B13_GraySplitBrick_0', 'Batch_B13_StoneCoping_0']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y, z) => x >= -256 && x <= -165 && y >= -46 && y <= 43 && z > 21.25);
  }
  //    (e) R56 minor memo: leftover PeriLamp_SouthW vertices inside Fumin/Nanping intersection (X < -442)
  const lamp = get('PeriLamp_SouthW');
  if (lamp?.isMesh) editBatch(lamp, (x) => x < -442.0);
  //    (f) #34 Lower B09 east annex in batched meshes (Blender X[-386,-378], Y[183.5,191.5], Z > 5.8)
  for (const nm of ['Batch_B09_WarmGrayRearStone_0', 'Batch_B09_CrownSilverPanel_0', 'Batch_B09_ArchGlassGreen_0']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y, z) => x >= -386.2 && x <= -377.8 && y >= 183.5 && y <= 191.6 && z > 0.2);
  }
  //    (g) #63 Remove opaque museum green glass/brass overlays & legacy LED if batched under R17Web_R17_*
  for (const nm of ['R17Web_R17_Entry', 'R17Web_R17_Brass', 'R17Web_R17_Maroon', 'R17Web_R17_Spandrel']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y, z) => x >= 53.6 && x <= 54.6 && y >= -5.2 && y <= 5.2 && z >= 0.2 && z <= 5.3);
  }
  get('Z2_WeaponMuseum_LEDBezel')?.removeFromParent();
  get('Z2_WeaponMuseum_LEDFace')?.removeFromParent();
  //    (g2) #57 Remove the 4 batched B12 SE facade AC units & legacy skewed walkway curbs (Blender X[-64,-51], Y[91,115])
  const b12AcBoxes = [
    [-77.4, -75.9, 109.5, 110.8, 4.8, 5.9],
    [-73.3, -71.8, 111.8, 113.1, 8.7, 9.8],
    [-48.9, -47.4, 125.0, 126.4, 4.8, 5.9],
    [-44.8, -43.2, 127.3, 128.6, 8.7, 9.8],
  ];
  const inB12Ac = (x, y, z) => b12AcBoxes.some(([x0, x1, y0, y1, z0, z1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1);
  const acBatches = [];
  root.traverse((o) => {
    if (o.isMesh && /AC|Bracket|Fan|Steel|White|Gray/i.test(o.name) && o.name.startsWith('Batch_')) {
      acBatches.push(o);
    }
  });
  for (const o of acBatches) editBatch(o, inB12Ac);
  const curbB = get('Batch_V18_CurbGranite_0');
  if (curbB?.isMesh) editBatch(curbB, (x, y, z) => x >= -64.0 && x <= -51.0 && y >= 91.5 && y <= 115.0 && z < 0.25);
  //    (g3) #59 Hide isolated legacy concrete/brick patch under R57_Z05_CollegeBrickPlaza
  const z05Pl = patch.getObjectByName('R57_Z05_CollegeBrickPlaza');
  if (z05Pl?.isMesh) z05Pl.position.y += 0.04;
  //    (g4) #63 Replace legacy B15 placeholder black bars if batched into Batch_R12_PlaqueEngrave_0
  const plEngr = get('Batch_R12_PlaqueEngrave_0');
  if (plEngr?.isMesh) editBatch(plEngr, (x, y) => x >= -46.0 && x <= -45.0 && y >= -161.0 && y <= -147.0);
  //    (g5) #63 Force clear glass transparency on Weapons Museum door (even if merged under Batch_Mat_V20_WeaponMuseumClearGlass_0)
  for (const nm of ['Portal_East_WeaponMuseum_DoorGl', 'Batch_Mat_V20_WeaponMuseumClearGlass_0']) {
    const dg = get(nm);
    if (dg?.isMesh && dg.material) {
      const m = dg.material.clone();
      m.map = null;
      m.color.setRGB(0.14, 0.20, 0.18);
      m.transparent = true;
      m.opacity = 0.28;
      m.depthWrite = false;
      m.roughness = 0.06;
      m.userData.campusFinish = true;
      dg.material = m;
    }
  }
  //    (h) #64 Remove flat E/W & wrong South lantern boxes from StaticMerge if present (Z in [24.3, 28.7])
  for (const nm of ['R17Web_Mat_LibCreamStone', 'R17Web_CM_Glass002', 'R17Web_Mat_WarmLight002']) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y, z) => z >= 24.35 && z <= 28.75 && (
        (Math.abs(x) >= 46.8 && Math.abs(x) <= 58.0 && Math.abs(y) >= 8.5 && Math.abs(y) <= 16.0) ||
        (y <= -46.8 && y >= -58.0 && Math.abs(x) <= 16.0)
      ));
    }
  }

  // 3. Harmonize key Web3D materials & replace R57_Lite_* placeholders on patch meshes
  const existingAsphalt = get('Batch_SYLU_Asphalt_World_0')?.material;
  const existingCurb = get('Batch_V18_CurbGranite_0')?.material;
  const existingConcrete = get('Batch_B13_ConcreteFascia_0')?.material;

  patch.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mn = o.material.name || '';
    if (mn === 'R57_Lite_SYLU_Asphalt_World' && existingAsphalt) {
      o.material = existingAsphalt;
    } else if (mn === 'R57_Lite_V18_CurbGranite' && existingCurb) {
      o.material = existingCurb;
    } else if (mn === 'R57_Lite_B13_ConcreteFascia' && existingConcrete) {
      o.material = existingConcrete;
    } else if (mn === 'R57_B13_RedBannerMat' || mn === 'R57_PergVineCards' || mn === 'R57_J6_Decal20127') {
      o.material.side = 2; // THREE.DoubleSide
      if (mn === 'R57_PergVineCards' || mn === 'R57_J6_Decal20127') {
        o.material.alphaTest = 0.4;
        o.material.transparent = false;
      }
      o.material.userData.campusFinish = true;
    } else if (mn === 'R57_Lib_LanternGlass' || mn === 'R57_B16_LowEGlass' || mn === 'Z4_B13_TealStairGlass' || mn === 'R57_B09_AnnexDarkGlass') {
      o.material.roughness = 0.08;
      o.material.metalness = 0.22;
      o.material.envMapIntensity = 1.65;
      o.material.userData.campusFinish = true;
    } else {
      o.material.userData.campusFinish = true;
    }
  });

  // 4. Refine existing root materials in-place (North Gate granite, Yifan beam, B12 blush canopy, B21 dark entry glass, Weapons Museum clear door, J-6 silver)
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      if (m.name === 'Mat_V20_NGChampagneStone') {
        m.color.setRGB(0.215, 0.095, 0.072);
        m.roughness = 0.28;
        m.userData.campusFinish = true;
      } else if (m.name === 'Mat_Granite_PinkPolished') {
        m.color.setRGB(0.115, 0.048, 0.038);
        m.roughness = 0.26;
        m.userData.campusFinish = true;
      } else if (m.name === 'YF_PortalBeamDarkGray' || m.name === 'R22_Zinc') {
        m.map = null;
        m.color.setRGB(0.105, 0.098, 0.092);
        m.roughness = 0.76;
        m.metalness = 0.0;
        m.userData.campusFinish = true;
      } else if (m.name === 'V16_MaroonPodium') {
        m.color.setRGB(0.145, 0.068, 0.058);
        m.userData.campusFinish = true;
      } else if (m.name === 'V17_ABC_BankTeal') {
        m.color.setRGB(0.24, 0.23, 0.21);
        m.userData.campusFinish = true;
      } else if (m.name === 'V17_ABC_LightTeal') {
        m.color.setRGB(0.04, 0.14, 0.12);
        m.userData.campusFinish = true;
      } else if (m.name === 'B11_WhitePergola') {
        m.color.setRGB(0.64, 0.61, 0.56);
        m.userData.campusFinish = true;
      } else if (m.name === 'B21_CurtainGlass') {
        m.color.setRGB(0.025, 0.038, 0.046);
        m.transparent = true;
        m.opacity = 0.62;
        m.roughness = 0.07;
        m.envMapIntensity = 1.65;
        m.userData.campusFinish = true;
      } else if (m.name === 'Mat_V20_WeaponMuseumClearGlass') {
        m.color.setRGB(0.14, 0.20, 0.18);
        m.transparent = true;
        m.opacity = 0.36;
        m.roughness = 0.06;
        m.userData.campusFinish = true;
      } else if (m.name === 'B04_J6_SilverAlum') {
        m.color.setRGB(0.76, 0.79, 0.82);
        m.metalness = 0.72;
        m.roughness = 0.30;
        m.envMapIntensity = 1.3;
        m.userData.campusFinish = true;
      } else if (m.name === 'R13_Marx_WarmCreamStone' && o.name.startsWith('Canopy_')) {
        m.color.setRGB(0.68, 0.42, 0.36);
        m.roughness = 0.55;
        m.userData.campusFinish = true;
      }
    }
  });

  // Also reshape Weapon Plaza slab slightly up so new granite perimeter curb frames it cleanly
  const wpSlab = get('V8_WP_TriangularSlab');
  if (wpSlab?.isMesh) {
    reshape(wpSlab, (x, y, z) => (z > 0.05 ? [x, y, 0.15] : null));
  }

  root.add(patch);
  root.userData.r57 = true;
}

/** World-space procedural shaders for R57:
 * 1) roofFinish: eradicates bitumen checkerboard on ALL 23 roof materials + MergedTex_31
 * 2) splitBrickFinish: replaces flat monochrome R55 wall tints with crisp world-space split-brick courses (B10-B14)
 * 3) extraLawnFinish: adds continuous world-space organic turf noise to the 11 lawn materials missed by R55
 */
export function r57SurfaceFinish(m) {
  if (!m || m.userData.r57Surf) return;

  // 1. Global roof checkerboard eradication
  const roofRgb = ROOF_COLORS[m.name] || (/bitumen|weatheredroof|roofconcrete|roofmembrane/i.test(m.name) ? [0.22, 0.22, 0.22] : null);
  if (roofRgb && !m.userData.b15R56) {
    m.userData.r57Surf = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.normalMap = null;
    m.color.setRGB(...roofRgb);
    m.roughness = 0.89;
    m.metalness = 0.0;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying vec2 r57RoofXZ;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        'r57RoofXZ = (modelMatrix * vec4(transformed, 1.0)).xz;\n#include <project_vertex>',
      );
      shader.fragmentShader = `varying vec2 r57RoofXZ;
float r57H(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float r57N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(r57H(i),r57H(i+vec2(1.,0.)),f.x),mix(r57H(i+vec2(0.,1.)),r57H(i+1.),f.x),f.y);}
` + shader.fragmentShader.replace('#include <map_fragment>', `
  float rMac = (r57N(r57RoofXZ * 0.085) - 0.5) * 0.24 + (r57N(r57RoofXZ * 0.42) - 0.5) * 0.10;
  float rSeam = smoothstep(0.95, 0.99, abs(sin(r57RoofXZ.x * 1.35))) * 0.07;
  diffuseColor.rgb *= (1.0 + rMac - rSeam);
`);
    };
    m.customProgramCacheKey = () => 'r57Roof';
    return;
  }

  // 2. College split-brick courses (world-space anti-moiré)
  const brickRgb = SPLIT_BRICK_MATS[m.name];
  if (brickRgb) {
    m.userData.r57Surf = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.color.setRGB(...brickRgb);
    m.roughness = 0.86;
    m.metalness = 0.0;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying vec3 r57WP; varying vec3 r57WN;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        'r57WP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nr57WN = normalize(mat3(modelMatrix) * objectNormal);\n#include <project_vertex>',
      );
      shader.fragmentShader = `varying vec3 r57WP; varying vec3 r57WN;
float r57BH(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
` + shader.fragmentShader.replace('#include <map_fragment>', `
  float wallH = abs(r57WN.x) > abs(r57WN.z) ? r57WP.z : r57WP.x;
  vec2 buv = vec2(wallH / 0.28, r57WP.y / 0.095);
  float row = floor(buv.y);
  buv.x += mod(row, 2.0) * 0.5;
  vec2 bf = fract(buv);
  float mortar = 1.0 - smoothstep(0.05, 0.10, min(bf.x, 1.0 - bf.x)) * smoothstep(0.08, 0.15, min(bf.y, 1.0 - bf.y));
  float varB = (r57BH(floor(buv)) - 0.5) * 0.22;
  float aa = 1.0 - smoothstep(0.20, 0.70, length(fwidth(buv)));
  diffuseColor.rgb *= (1.0 + aa * (varB - mortar * 0.34));
`);
    };
    m.customProgramCacheKey = () => 'r57SplitBrick';
    return;
  }

  // 3. Extra grass materials missed by R55 lawnFinish
  if (EXTRA_GRASS_RE.test(m.name) && !m.userData.lawn55) {
    m.userData.r57Surf = true;
    m.userData.lawn55 = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.color.setRGB(0.094, 0.150, 0.030);
    m.roughness = 0.92;
    m.metalness = 0.0;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying vec2 r57GrassXZ;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        'r57GrassXZ = (modelMatrix * vec4(transformed, 1.0)).xz;\n#include <project_vertex>',
      );
      shader.fragmentShader = `varying vec2 r57GrassXZ;
float r57GH(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float r57GN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(r57GH(i),r57GH(i+vec2(1.,0.)),f.x),mix(r57GH(i+vec2(0.,1.)),r57GH(i+1.),f.x),f.y);}
` + shader.fragmentShader.replace('#include <map_fragment>', `
  float gVar = (r57GN(r57GrassXZ * 0.11) - 0.5) * 0.38 + (r57GN(r57GrassXZ * 0.72) - 0.5) * 0.22;
  float gFine = 1.0 - smoothstep(0.04, 0.25, length(fwidth(r57GrassXZ)));
  diffuseColor.rgb *= (1.0 + gVar + gFine * (r57GN(r57GrassXZ * 6.5) - 0.5) * 0.28);
`);
    };
    m.customProgramCacheKey = () => 'r57ExtraLawn';
  }
}

export function clearR57Trees(flora) {
  if (!flora || typeof flora !== 'object') return;
  for (const key of Object.keys(flora)) {
    const arr = flora[key];
    if (!Array.isArray(arr)) continue;
    flora[key] = arr.filter((entry) => {
      const [x, y, z] = entry;
      // #38 Z01-010: Remove all 30 floating pergola ball_shrubs above Admin Plaza
      if (key === 'ball_shrub' && x >= -415 && x <= -350 && z >= -260 && z <= -195 && y > 1.0) {
        return false;
      }
      // #40/#42/#48/#56/#60 exact cleared trees
      return !R57_CLEARED_TREES_XZ.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 2.2);
    });
  }
  // #47 Z03-006: Add 20 young ginkgo trees in Weapon Plaza grid (6-tuple idempotent check)
  if (!Array.isArray(flora.ginkgo)) flora.ginkgo = [];
  for (const row of WP_GINKGO_ADD) {
    if (!flora.ginkgo.some(([x, , z]) => Math.hypot(x - row[0], z - row[2]) < 1.5)) {
      flora.ginkgo.push([...row]);
    }
  }
  // #50 Z04-002: Add 11 trimmed median shrubs along central North Gate avenue (6-tuple idempotent check)
  if (Array.isArray(flora.ball_shrub)) {
    for (const row of NAXIS_MEDIAN_SHRUBS_ADD) {
      if (!flora.ball_shrub.some(([x, , z]) => Math.hypot(x - row[0], z - row[2]) < 1.5)) {
        flora.ball_shrub.push([...row]);
      }
    }
  }
}
