import * as THREE from 'three';
import { editBatch } from './r46Boundary.js';
import { reshape } from './r52Landmarks.js';
import r60Flora from './r60Flora.json' with { type: 'json' };

// R60 Web3D Sync:
// - Part 0: Complete closure of R58 rework/partial items + R59 verifier micro-closures + P0 #23 + P2 #181
// - Part 1: ALL confirmed P1 fixes across Z17–Z21 (#125-#132, #134, #137, #139-#144, #146-#147)

const Z17_DUP_EAST_TREES = [
  [1304.19, 161.82],
  [1304.19, 177.73],
  [1304.19, 195.35],
  [1304.19, 226.23],
];

const Z19_ENCROACH_TREES = [
  [-535.0, -199.3],
  [-534.44, -268.53],
  [-546.12, -253.71],
  [-547.0, -163.9],
  [-546.55, -262.89],
  [-547.68, -172.86],
  [-496.87, -259.39],
];

export function installR60(root, patch) {
  const required = [
    'R60_Pergola_VineClusters', 'R60_WP_ExhibitRailings', 'R60_B21_TerraceMullions',
    'R60_Z05_CourtyardSouthDrive', 'R60_SG_GraniteBollards', 'R60_ZXT_B_ArcSkylightGlass',
    'R60_FanPlaza_TreePits', 'R60_EastGate_GlassCanopy', 'R60_EastGate_CurvedPlaza',
    'R60_Changqing_OverpassDeck', 'R60_Petro_CanopyAndOffice', 'R60_FuminBridge_Pickets',
    'R60_Z20_Langtoushan_Body', 'R60_Z20_HQNorth_18Signs',
    'R60_Z21_PodiumShopSigns', 'R60_Z21_HuiquanStreetSigns',
  ];
  if (root.userData.r60 || !required.every((n) => patch.getObjectByName(n)?.isMesh)) return;
  root.updateMatrixWorld(true);
  const get = (n) => root.getObjectByName(n);

  // 1. Remove obsolete / superseded objects from base & earlier patches
  const exactRemovals = [
    // Part 0 R58/R59 superseded meshes
    'R58_Pergola_VineClusters', 'R58_Pergola_GraniteBenches',
    'R58_WP_ExhibitRailings', 'R58_WP_ArmorTurretDetails', 'R58_WP_CenterCorridor',
    'R58_B21_TerraceMullions', 'R58_B21_FanPlazaSouthLink',
    'R58_Z05_CourtyardSouthDrive', 'R58_Z05_CourtyardDriveCurbs',
    'R57_WM_EnglishSign', 'R58_Lib_OculusDarkWells',
    'R59_SG_GraniteBollards', 'R58_SG_GraniteBollards',
    'R58_ZXT_B_ArcSkylightGlass', 'R58_ZXT_B_ArcSkylightFrame',
    'R58_ZXT_CWestCarsBody', 'R58_ZXT_CWestCarsCabin',
    'R59_Hosp_2F_WinFrameRestore', 'R59_ArchBridge_PipeAbutments',
    'R59_B25_WestTealApron', 'R59_Yifan_NorthIslandsGrass', 'R65_C07_FineSprayFountain',
    'V11_LampPole_008', 'V11_LampPole_009', 'V11_LampPole_010', 'V11_LampPole_011',
    'V11_LampHead_008', 'V11_LampHead_009', 'V11_LampHead_010', 'V11_LampHead_011',
    'Canopy_FrontFascia', 'Canopy_SideFascia_+1', 'Canopy_SideFascia_-1',
    // Z17
    'NorthPavilion_Body', 'NorthPavilion_Fascia', 'NorthPavilion_Roof',
    'B31_Dorm17_BrickRedPanels', 'R46_Pine48', 'R46_Leaf',
    // Z18
    'V27_PetroChina_Columns',
    // Z20
    'R57_NG_EastPavilionCols', 'R57_NG_EastPavilionRoof',
    'V17_ABC_Body', 'V17_ABC_FasciaE', 'V17_ABC_FasciaN', 'V17_ABC_GlassE', 'V17_ABC_LowFascia',
    'V17_WestPodium_Base', 'V17_Huahao_Fascia',
    'V17_WShopF_0', 'V17_WShopF_1', 'V17_WShopF_2',
    'V17_EShopF_0', 'V17_EShopF_1', 'V17_EShopF_2', 'V17_EShopF_3', 'V17_EShopF_4',
    'NG16_East1_YellowFascia', 'NG16_EastClub_1FFascia', 'NG16_EastClub_YoutaiBox',
    'Z7R1_HQ_NorthRes_Grey', 'Z7R1_HQ_NorthRes_White', 'Z7R1_HQ_NorthRes_Beige',
    'R7_C04_CleanTreePitsAndStakes',
  ];
  for (let i = 0; i < 18; i++) exactRemovals.push(`Z7R1_HQ_NShopSign_${i}`);
  for (let i = 0; i < 8; i++) exactRemovals.push(`R5_Pit_C04H_${i}`);
  for (const nm of exactRemovals) get(nm)?.removeFromParent();

  // Remove legacy boxy Z4_Park_Courts1/2 / Z4_Park_Yifan cars colliding with SU7s (#105) + find good SU7 template (#75)
  const toRemovePrefix = [];
  let goodCarTemplate = null;
  root.traverse((o) => {
    if (o.name.startsWith('Z4_Park_Courts1_') || o.name.startsWith('Z4_Park_Courts2_') || o.name.startsWith('Z4_Park_Yifan_')) {
      toRemovePrefix.push(o);
    }
    if (!goodCarTemplate && !o.isMesh && o.name.startsWith('PH9_RealCar_') && o.children.length >= 8) {
      goodCarTemplate = o;
    }
  });
  for (const o of toRemovePrefix) o.removeFromParent();

  // #75 Z08-006: Place 10 sleek multi-material SU7 sedans in ZXT C-West parking bay (matching Blender)
  let cwestSedans = 0;
  if (goodCarTemplate) {
    const box = new THREE.Box3().setFromObject(goodCarTemplate);
    const ctr = box.getCenter(new THREE.Vector3());
    const minY = box.min.y;
    const cwestYs = [-238.5, -234.3, -230.1, -225.9, -221.7, -217.5, -213.3, -209.1, -204.9, -200.7];
    for (let i = 0; i < cwestYs.length; i++) {
      const cy = cwestYs[i];
      const clone = goodCarTemplate.clone(true);
      clone.name = `R60_ZXT_CWestSedan_${String(i).padStart(2, '0')}`;
      // Rotate 90° around Y so sedans sit perpendicular inside the E-W white parking bays!
      clone.rotation.set(0, Math.PI * 0.5, 0);
      clone.position.set(0, 0, 0);
      clone.updateMatrixWorld(true);
      const rbox = new THREE.Box3().setFromObject(clone);
      const rctr = rbox.getCenter(new THREE.Vector3());
      clone.position.set(27.15 - rctr.x, 0.06 - rbox.min.y, -cy - rctr.z);
      root.add(clone);
      cwestSedans++;
    }
  }
  root.userData.r60CWestSedans = cwestSedans;

  // 2. Targeted editBatch / reshape on legacy merged batches (Blender coords x = wx, y = -wz, z = wy)
  // #23 P0 polish curb clamp
  const curbGran = get('Batch_V18_CurbGranite_0');
  if (curbGran?.isMesh) editBatch(curbGran, (x, y) => x >= -512.5 && x <= -498.0 && y >= -365.0 && y <= -330.0);

  // #36 Z01 East Parking pink strips, curved road curbs & old stripes
  for (const nm of [
    'Batch_MatV3_SidewalkBrick_0', 'R29Web_R29_Walk', 'R29Web_R33_Stone',
    'Batch_Mat_V20_PinkBrickSW_0', 'Batch_Mat_V20_WhiteRoadPaint_0',
    'Path_NW_Quad_EW', 'V22_Phase2_NW_ParkingStripes', 'V22_Phase2_NW_PinkBrickSW',
  ]) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y) => x >= -266.0 && x <= -212.0 && y >= 188.0 && y <= 254.0);
  }
  if (curbGran?.isMesh) editBatch(curbGran, (x, y) => x >= -266.0 && x <= -238.0 && y >= 196.0 && y <= 250.0);

  // #47 Trim B14 overhanging parking stripes (x < -215.2)
  const b14Stripes = get('R57_B14_NorthParkingStripes');
  if (b14Stripes?.isMesh) editBatch(b14Stripes, (x) => x < -215.2);

  // #56 Cut diagonal pink path R29_Walk over B21 Fan Plaza + open south curb gap
  const r29Walk = get('R29Web_R29_Walk');
  if (r29Walk?.isMesh) {
    editBatch(r29Walk, (x, y) => (
      (x >= -148.0 && x <= -112.0 && y >= 52.0 && y <= 96.0) ||
      (x >= -70.0 && x <= -42.0 && y >= 94.0 && y <= 126.0)
    ));
  }
  const b21Curb = get('R57_B21_SE_FanPlazaCurb');
  if (b21Curb?.isMesh) editBatch(b21Curb, (x, y) => x >= -138.0 && x <= -122.0 && y >= 58.0 && y <= 65.0);

  // #57 Cut old white B12 Canopy fascia from merged stone batches so R60 blush fascia renders cleanly
  for (const nm of ['Batch_B12_StoneCopingLight_0', 'Batch_B12_CanopyBlushStone_0', 'Batch_R57_B12_CanopyBlushStone_0']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y, z) => x >= -63.5 && x <= -56.1 && y >= 115.4 && y <= 121.0 && z >= 4.08 && z <= 5.02);
  }

  // #71/#78 Cut stray ZXT & Fan Plaza lamps
  for (const nm of [
    'Batch_Mat_V20_MatteBlackPole_0', 'Batch_Mat_V21_GalvPole_0', 'Batch_Mat_V21_LampLens_0',
    'V20_Phase1A_CobraStreetlamps', 'V21_Phase1B_GalvStreetlamps', 'V21_Phase1B_GalvLampLenses',
  ]) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y) => (
        (x >= 25.0 && x <= 78.0 && y >= -146.0 && y <= -94.0) ||
        (x >= 80.0 && x <= 145.0 && y >= -165.0 && y <= -104.0) ||
        (x >= 68.0 && x <= 192.0 && y >= 18.0 && y <= 160.0)
      ));
    }
  }

  // #77 Lab13 stray stair remnant
  for (const nm of ['V21_Lab13_ExteriorWalkwaySteel', 'Batch_Mat_V21_GalvanizedSteel_0']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y, z) => x >= 177.0 && x <= 212.0 && y >= 153.0 && y <= 156.2 && z < 3.55);
  }

  // #125/#126 Cut old B31 NorthPavilion & old BrickRedPanels from merged batches (R60 provides lowered pavilion + alternating panels)
  for (const nm of ['Batch_B31_PodiumDarkStone_0', 'Batch_B31_WarmWhiteBand_0', 'Batch_B31_RoofConcrete_0']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y, z) => x >= 1256.5 && x <= 1272.3 && y >= 206.3 && y <= 217.2 && z < 6.5);
  }
  const b31RedBatch = get('Batch_B31_TerracottaBrick_0');
  if (b31RedBatch?.isMesh) {
    editBatch(b31RedBatch, (x, y, z) => x >= 1205.5 && x <= 1271.5 && y >= 132.0 && y <= 218.8 && z >= 5.3);
  }

  // #127/#128 East Gate opaque roof & old narrow courtyard pavers/grass
  const r46White = get('R46_White');
  if (r46White?.isMesh) editBatch(r46White, (x, y, z) => x >= 1269.8 && x <= 1275.2 && y >= 221.5 && y <= 229.0 && z > 2.75);
  for (const nm of ['R46_Paver49', 'R46_Trim49', 'R29Web_R29_Turf', 'Batch_Z6_B31_CourtyardGranite_0']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y) => x >= 1206.0 && x <= 1269.5 && y >= 218.5 && y <= 263.0);
  }

  // #129 Shift Changqing South St west-side streetlamps -2.30m west onto sidewalk
  for (const nm of [
    'Batch_Z7R1_ConcreteCurb_0', 'Batch_Z7R1_GalvSteel_0', 'Batch_Z7R1_LampHeadDark_0',
    'Z7R1_Changqing_RigidLamps_Bases', 'Z7R1_Changqing_RigidLamps_PolesArms', 'Z7R1_Changqing_RigidLamps_Heads',
  ]) {
    const o = get(nm);
    if (o?.isMesh) {
      reshape(o, (x, y, z) => (x >= 1280.0 && x <= 1285.5 && y >= -142.0 && y <= 576.0 ? [x - 2.30, y, z] : null));
    }
  }

  // #131 Cut misplaced PetroChina office inside campus west wall
  for (const nm of ['V27_WestWallAndPetroOffice', 'Batch_V27_WestWallWhite_0']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y) => x >= -501.0 && x <= -471.0 && y >= 228.0 && y <= 262.0);
  }

  // #137 Cut fabricated R5_UrbanSkyline high-rises in Z19 west corridor
  for (let k = 0; k < 4; k++) {
    const o = get(`R5_UrbanSkyline_${k}`);
    if (o?.isMesh) editBatch(o, (x, y) => x >= -945.0 && x <= -545.0 && y >= -368.0 && y <= -92.0);
  }

  // #140-#144 Cut obsolete Z20 blank glowing fascia blocks, 96m blank west podium, repeated 6-sign loop & old HQ North res
  for (const nm of [
    'Batch_V17_GlowOrange_0', 'Batch_V17_GlowRed_0', 'Batch_V17_GlowYellow_0', 'Batch_V17_GlowWhite_0',
    'Batch_V16_RedShopGlow_0', 'Batch_V16_YellowShopGlow_0', 'Batch_V16_WhiteGlow_0',
    'Batch_V17_ABC_LightTeal_0', 'Batch_V17_ABC_BankTeal_0', 'Batch_V17_Huahao_DarkGreen_0',
    'Batch_Z7R1_Tx_Shop_0_0', 'Batch_Z7R1_Tx_Shop_1_0', 'Batch_Z7R1_Tx_Shop_2_0',
    'Batch_Z7R1_Tx_Shop_3_0', 'Batch_Z7R1_Tx_Shop_4_0', 'Batch_Z7R1_Tx_Shop_5_0',
  ]) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y) => x >= -100.0 && x <= 78.0 && y >= 344.0 && y <= 502.0);
  }
  const v17Pod = get('Batch_V17_PodiumCharcoal_0');
  if (v17Pod?.isMesh) editBatch(v17Pod, (x, y) => x >= -48.0 && x <= -24.0 && y >= 349.0 && y <= 448.0);
  for (const nm of ['Batch_Z7R1_CQCommConcrete_0', 'Batch_Z7R1_ResWhiteWall_0', 'Batch_Z7R1_ResBeigeWall_0']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y) => x >= -97.0 && x <= 73.0 && y >= 497.0 && y <= 512.0);
  }
  // Clamp oversized Z20 background MatCity towers & floating penthouses down to 6F (Z <= 19.55m)
  for (const nm of ['Batch_MatCity_CreamTower_0', 'Batch_MatCity_RoofDark_0', 'Batch_Z7R1_RoofConcrete_0']) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y, z) => x >= -105.0 && x <= 80.0 && y >= 485.0 && y <= 525.0 && z > 19.6);
      reshape(o, (x, y, z) => (x >= -165.0 && x <= 165.0 && y >= 520.0 && y <= 665.0 && z > 19.6 ? [x, y, 19.55] : null));
    }
  }

  // #146 Cut buried 1F-2F glass/mull/balc inside Z21 RingCity podiums
  for (const nm of [
    'V19_RingCity_glass', 'V19_RingCity_mull', 'V19_RingCity_balc',
    'Batch_V18_WindowDarkRecess_0', 'Batch_V18_DarkAluMullion_0', 'Batch_V18_BalconySlabWhite_0',
  ]) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, (x, y, z) => x >= 235.0 && x <= 1345.0 && y >= 325.0 && y <= 450.0 && z < 6.25);
  }

  // 3. Configure R60 patch materials (CRITICAL: depthWrite=true + needsUpdate=true on alphaClipMats!)
  const alphaClipMats = new Set([
    'R60_Pergola_BostonIvyDense', 'R60_Z20_LangtoushanRoofSign', 'R60_Z20_LangtoushanCircleSign',
  ]);
  const transGlassMats = new Set([
    'R60_EastGate_CanopyGlass', 'R60_Changqing_OverpassGlass', 'R60_Z20_ClearCanopy',
  ]);
  const signAtlasMats = new Set([
    'R60_Z20_YoupinWestShops', 'R60_Z20_YoupinEastShops', 'R60_Z20_HQNorth18Shops',
    'R60_Z21_N2N3Shops', 'R60_CitySign_HuiquanBlue', 'R60_CitySign_WenyuanGreen',
  ]);

  patch.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (let i = 0; i < mats.length; i++) {
      const m = mats[i];
      if (!m) continue;
      const mn = m.name || '';
      if (mn === 'R60_Lite_MasterGrass') {
        // Keep dedicated lush grass material (DO NOT bind SYLU_Master_Grass_V3 which drops child.position.y -= 0.31!)
        m.color.setRGB(0.15, 0.34, 0.11);
        m.roughness = 0.90;
        m.userData.campusFinish = true;
      } else if (alphaClipMats.has(mn)) {
        m.side = THREE.DoubleSide;
        m.transparent = false;
        m.depthWrite = true;
        m.alphaTest = 0.28;
        m.needsUpdate = true;
        m.userData.campusFinish = true;
      } else if (transGlassMats.has(mn)) {
        m.side = THREE.DoubleSide;
        m.transparent = true;
        m.opacity = 0.40;
        m.roughness = 0.12;
        m.metalness = 0.08;
        m.envMapIntensity = 1.5;
        m.depthWrite = false;
        m.userData.campusFinish = true;
      } else if (signAtlasMats.has(mn)) {
        m.roughness = 0.52;
        m.metalness = 0.02;
        m.envMapIntensity = 0.35;
        if (m.emissiveIntensity) m.emissiveIntensity = 0.06;
        if (m.map) {
          m.map.colorSpace = THREE.SRGBColorSpace;
          m.map.anisotropy = 8;
        }
        m.userData.campusFinish = true;
      } else if (mn === 'R60_WP_BrushedStainless') {
        m.color.setRGB(0.46, 0.48, 0.51);
        m.metalness = 0.88;
        m.roughness = 0.28;
        m.envMapIntensity = 1.25;
        m.userData.campusFinish = true;
      } else if (mn === 'R60_EastGate_LawnLampGlow') {
        m.emissive = new THREE.Color(0xffe0a8);
        m.emissiveIntensity = 0.65;
        m.userData.campusFinish = true;
      } else if (mn === 'R60_B12_CanopyBlushStone' || mn === 'B31_TerracottaBrick' || mn === 'B31_PodiumDarkStone') {
        m.userData.campusFinish = true;
      }
    }
  });

  root.add(patch);
  root.userData.r60 = true;
}

/**
 * R60 world-space PBR overrides (called after r59SurfaceFinish in CampusScene.js).
 */
export function r60SurfaceFinish(m) {
  if (!m || m.userData.r60Surf) return;

  // #181 Brushed stainless steel for Weapon Plaza exhibit railings (stops white aliasing)
  if (m.name === 'B04_StainlessSteel' || m.name === 'R58_WP_StainlessRail') {
    m.userData.r60Surf = true;
    m.userData.campusFinish = true;
    m.color.setRGB(0.46, 0.48, 0.51);
    m.metalness = 0.88;
    m.roughness = 0.28;
    m.envMapIntensity = 1.25;
    return;
  }

  // #55 B21 warm taupe modular cladding
  if (m.name === 'B21_TaupeModularCladding') {
    m.userData.r60Surf = true;
    m.userData.campusFinish = true;
    m.color.setRGB(0.34, 0.28, 0.22);
    m.roughness = 0.72;
    return;
  }

  // #63 Weapon Museum plaque subtle interior boost
  if (m.name === 'R57_WM_WoodPlaque') {
    m.userData.r60Surf = true;
    m.userData.campusFinish = true;
    if (m.emissive) {
      m.emissive.setRGB(0.38, 0.28, 0.16);
      m.emissiveIntensity = 0.55;
    }
    return;
  }

  // #68 South Gate 2.8m / 20 round signs — stop daytime bloom/overexposure
  if (m.name === 'R58_SG_Sign28m' || m.name === 'R58_SG_Sign20') {
    m.userData.r60Surf = true;
    m.userData.campusFinish = true;
    m.color.setRGB(0.72, 0.72, 0.72);
    m.roughness = 0.72;
    m.metalness = 0.0;
    m.envMapIntensity = 0.16;
    if (m.emissive) m.emissiveIntensity = 0.0;
    return;
  }

  // #57 B12 Masonry rich split-brick world-space shader
  if (m.name === 'R17_Terracotta') {
    m.userData.r60Surf = true;
    m.userData.campusFinish = true;
    m.color.setRGB(0.42, 0.20, 0.15);
    m.roughness = 0.84;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying vec3 r60BrP;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        'r60BrP = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#include <project_vertex>',
      );
      shader.fragmentShader = 'varying vec3 r60BrP;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
  float course = floor(r60BrP.y / 0.075);
  float fy = fract(r60BrP.y / 0.075);
  float fx = fract((r60BrP.x + r60BrP.z) / 0.24 + 0.5 * mod(course, 2.0));
  float mortar = 1.0 - smoothstep(0.06, 0.14, fy) * smoothstep(0.04, 0.10, fx);
  float aa = 1.0 - smoothstep(0.25, 0.80, fwidth(r60BrP.y / 0.075));
  float varc = 0.90 + 0.20 * fract(sin(course * 12.9898 + floor((r60BrP.x + r60BrP.z) / 0.24) * 78.233) * 43758.5453);
  diffuseColor.rgb = mix(diffuseColor.rgb * varc, vec3(0.42, 0.39, 0.35), aa * mortar * 0.45);
`);
    };
    m.customProgramCacheKey = () => 'r60B12SplitBrick';
    return;
  }

  // #126 B31 Dorm 17: Smooth low-contrast charcoal stone podium (NO checkerboard!), smooth terracotta, mullioned glass
  if (m.name === 'B31_PodiumDarkStone') {
    m.userData.r60Surf = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.normalMap = null;
    m.color.setRGB(0.14, 0.15, 0.16);
    m.roughness = 0.64;
    m.metalness = 0.04;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying vec3 r60B31P;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        'r60B31P = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#include <project_vertex>',
      );
      shader.fragmentShader = 'varying vec3 r60B31P;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
  vec2 jt = fract(vec2((r60B31P.x + r60B31P.z) / 1.20, r60B31P.y / 0.60));
  float seam = 1.0 - smoothstep(0.015, 0.04, jt.x) * smoothstep(0.02, 0.05, jt.y);
  float aa = 1.0 - smoothstep(0.20, 0.70, fwidth(r60B31P.y / 0.60));
  diffuseColor.rgb *= (1.0 - aa * seam * 0.28);
`);
    };
    m.customProgramCacheKey = () => 'r60B31PodiumStone';
    return;
  }
  if (m.name === 'B31_TerracottaBrick' && !m.map) {
    m.userData.r60Surf = true;
    m.userData.campusFinish = true;
    m.color.setRGB(0.56, 0.27, 0.17);
    m.roughness = 0.64;
    return;
  }
  if (m.name === 'B31_WindowGlass') {
    m.userData.r60Surf = true;
    m.userData.campusFinish = true;
    m.color.setRGB(0.09, 0.13, 0.17);
    m.roughness = 0.08;
    m.metalness = 0.18;
    m.envMapIntensity = 1.55;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying vec3 r60B31G;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        'r60B31G = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#include <project_vertex>',
      );
      shader.fragmentShader = 'varying vec3 r60B31G;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
  float sashX = fract((r60B31G.x + r60B31G.z) / 0.85);
  float sashY = fract(r60B31G.y / 1.45);
  float bar = 1.0 - smoothstep(0.02, 0.055, min(sashX, 1.0 - sashX)) * smoothstep(0.02, 0.06, min(sashY, 1.0 - sashY));
  float room = 0.72 + 0.56 * fract(sin(floor((r60B31G.x + r60B31G.z) / 2.4) * 31.7 + floor(r60B31G.y / 3.3) * 17.3) * 43758.5);
  float aa = 1.0 - smoothstep(0.25, 0.75, fwidth(r60B31G.y / 1.45));
  diffuseColor.rgb = mix(diffuseColor.rgb * room, vec3(0.14, 0.15, 0.16), aa * bar * 0.65);
`);
    };
    m.customProgramCacheKey = () => 'r60B31WindowGlass';
    return;
  }

  // #144 Warm cream 6F Huiquan North residential walls
  if (m.name === 'Z7R1_ResWhiteWall') {
    m.userData.r60Surf = true;
    m.userData.campusFinish = true;
    m.color.setRGB(0.76, 0.72, 0.63);
    m.roughness = 0.78;
    return;
  }

  // #146 Z21 RingCity glass glare fix + warm stone podium/tower calibration
  if (m.name === 'V18_WindowDarkRecess') {
    m.userData.r60Surf = true;
    m.userData.campusFinish = true;
    m.color.setRGB(0.07, 0.09, 0.12);
    m.roughness = 0.34;
    m.metalness = 0.10;
    m.envMapIntensity = 0.60;
    return;
  }
  if (m.name === 'V19_N3_CreamTower') {
    m.userData.r60Surf = true;
    m.userData.campusFinish = true;
    m.color.setRGB(0.72, 0.66, 0.55);
    m.roughness = 0.78;
    return;
  }
  if (m.name === 'V19_N3_BrownPodium') {
    m.userData.r60Surf = true;
    m.userData.campusFinish = true;
    m.color.setRGB(0.26, 0.20, 0.16);
    m.roughness = 0.76;
  }
}

export function clearR60Trees(flora) {
  if (!flora || typeof flora !== 'object') return;
  for (const key of Object.keys(flora)) {
    const arr = flora[key];
    if (!Array.isArray(arr)) continue;
    flora[key] = arr.filter((entry) => {
      if (!Array.isArray(entry) || entry.length < 6) return false;
      const [x, , z] = entry;
      const by = -z;
      // #60 Z05 Courtyard South Drive clearance
      if (x >= -218.0 && x <= -191.0 && by >= 47.0 && by <= 74.0) return false;
      // #72 ZXT glass tower foreground sprouts / shrubs clearance
      if ((key === 'ball_shrub' || key === 'hedge') && x >= 30.0 && x <= 74.0 && by >= -145.0 && by <= -104.0) return false;
      // #130 Remove 4 duplicate colliding Changqing east-belt trees
      if (Z17_DUP_EAST_TREES.some(([tx, ty]) => Math.hypot(x - tx, by - ty) < 2.5)) return false;
      // #131 PetroChina gas station & spur road clearance
      if (x >= -672.0 && x <= -622.0 && by >= 190.0 && by <= 320.0) return false;
      // #139 Crown-encroaching Fumin bike-lane & G1501 edge trees
      if (Z19_ENCROACH_TREES.some(([tx, ty]) => Math.hypot(x - tx, by - ty) < 4.5)) return false;
      return true;
    });
  }

  // #122 Z16-005: Shift R59 G1501 north poplar windbreak (originally planted on 2-lane south perimeter road)
  // perpendicular south by (+4.2m X, -13.8m Bl Y => +13.8m Three Z) into the south buffer green belt!
  if (Array.isArray(flora.poplar)) {
    for (const row of flora.poplar) {
      const [x, , z] = row;
      const by = -z;
      // South perimeter band: line from (784,-82) to (1274,66)
      if (x >= 780.0 && x <= 1280.0 && by >= -145.0 && by <= 55.0) {
        const yFence = -82.0 + ((x - 784.0) / 490.0) * 148.0;
        const offS = yFence - by;
        if (offS >= 14.0 && offS <= 48.0) {
          row[0] = Number((x + 4.2).toFixed(2));
          row[2] = Number((-(by - 13.8)).toFixed(2));
        }
      }
    }
  }

  // Idempotent 6-tuple insertion from r60Flora.json (exact Blender R60 coordinates!)
  const spMap = { z17_pines: 'pine', z18_willows: 'willow' };
  for (const [srcKey, dstSp] of Object.entries(spMap)) {
    const rows = r60Flora[srcKey];
    if (!Array.isArray(rows)) continue;
    if (!Array.isArray(flora[dstSp])) flora[dstSp] = [];
    for (const row of rows) {
      if (!flora[dstSp].some(([x, , z]) => Math.hypot(x - row[0], z - row[2]) < 1.2)) {
        flora[dstSp].push([...row]);
      }
    }
  }
}
