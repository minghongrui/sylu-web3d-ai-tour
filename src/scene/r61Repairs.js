import * as THREE from 'three';
import { editBatch } from './r46Boundary.js';
import { reshape } from './r52Landmarks.js';
import r61Flora from './r61Flora.json' with { type: 'json' };

// R61 Web3D Sync:
// - Part A: R60 Cycles visual polish (sloped-glacis Type 59 tanks, displaced pergola vines, WM plaque glow, remove floating R55_Bank)
// - Part B: ALL remaining confirmed P1 fixes across Z22–Z26 (#148-#149, #151-#152, #154/#129, #155-#157, #159-#160, #162-#164)
// - Part C: Global Web3D photorealism shader upgrades (kill SYLU_Outer_CityGround 45° Moiré, corrugated blue/silver steel roofs,
//           V27_ConcreteTile square pavers, weathered G1501 girder concrete, R50_Leaf icosphere cleanup)

const G1501_UX = 0.953139;
const G1501_UY = 0.302533;

export function installR61(root, patch) {
  const required = [
    'R61_Nanping_SouthTreePits', 'R61_G1501_BoxGirderUnderside', 'R61_G1501_PierFootingsAndCaps',
    'R61_Z23_FarmlandPatches', 'R61_Z23_RuralPonds',
    'R61_Changqing_GantryTrussAndRails', 'R61_Changqing_BlueCantileverSigns',
    'R61_EastInd_BlueRoofs', 'R61_EastInd_SilverRoofs',
    'R61_Xuezi_CommercialSigns', 'R61_YoupinTiandi_AxisSigns', 'R61_NorthAxis_CentralArchedRailing',
  ];
  if (root.userData.r61 || !required.every((n) => patch.getObjectByName(n)?.isMesh)) return;
  root.updateMatrixWorld(true);
  const get = (n) => root.getObjectByName(n);

  // 1. Remove superseded / obsolete meshes from base & earlier patches
  const exactRemovals = [
    // Superseded R60 glass overpass -> replaced by authentic 12_004/12_005 open steel-truss highway gantry!
    'R60_Changqing_OverpassDeck', 'R60_Changqing_OverpassTruss', 'R60_Changqing_OverpassGlass',
    // Superseded R60 boxy tank add-ons, R57 boxy armor hulls & tracks & pergola flat vines (R61 provides refined sloped Type-59 tanks!)
    'R60_WP_ArmorTurretDetails', 'R57_WP_ExhibitsArmor', 'R57_WP_ExhibitsTracks', 'R60_Pergola_VineClusters',
    // Superseded R60 Youpin axis signs (replaced cleanly by R61_YoupinTiandi_AxisSigns without double overlap!)
    'R60_Z20_YoupinWest_Signs', 'R60_Z20_YoupinEast_Signs',
    // Floating ATM text left over from deleted ABC Bank (caught in R5_12!)
    'R55_Bank',
    // Low-poly Minecraft icosphere trees along Changqing (caught in R5_09/R5_10!)
    'R50_Leaf', 'R50_Leaf2', 'Batch_R50_Leaf_0', 'Batch_R50_Leaf2_0',
    // Superseded legacy meshes re-exported clean by R61
    'PhaseA_G1501_BridgePiers', 'R9_REG_EastInterchangeAndFactories',
    'R2_NorthHunnan_CityRoads', 'PH9_SouthHunnan_Roads',
  ];
  for (let i = 0; i < 4; i++) {
    exactRemovals.push(`R5_UrbanSkyline_${i}`, `PH9_SouthHunnan_Compounds_${i}`);
  }
  for (const nm of exactRemovals) get(nm)?.removeFromParent();

  // Remove crude 6-face EastInd_* boxes, floating V18_WShop_ATM_*, R50_Leaf icospheres & NorthResW_*_PH penthouses
  const prefixRemovals = [];
  root.traverse((o) => {
    if (!o.name) return;
    const matNames = o.isMesh && o.material ? (Array.isArray(o.material) ? o.material : [o.material]).map((m) => m?.name || '') : [];
    if (
      o.name.startsWith('EastInd_') ||
      o.name.startsWith('V18_WShop_ATM_') ||
      o.name.startsWith('V17_WShopF_') ||
      o.name.startsWith('V17_EShopF_') ||
      o.name === 'NG16_East1_YellowFascia' ||
      o.name === 'V17_Huahao_Fascia' ||
      (o.name.startsWith('NorthResW_') && o.name.endsWith('_PH')) ||
      o.name.includes('R50_Leaf') ||
      o.name.includes('R49_Leaf') ||
      matNames.some((mn) => mn.includes('R50_Leaf') || mn.includes('R49_Leaf') || mn.includes('R46_Leaf'))
    ) {
      prefixRemovals.push(o);
    }
  });
  for (const o of prefixRemovals) o.removeFromParent();

  // 2. Targeted editBatch / reshape on merged static batches (Blender coords x = wx, y = -wz, z = wy)
  // #149 Shift PhaseA_G1501_BridgePiers X=-385 pier -15m SW in merged concrete batch (if merged)
  for (const nm of ['Batch_V27_BridgeConcrete_0', 'Batch_MatCity_Concrete_0']) {
    const o = get(nm);
    if (o?.isMesh) {
      reshape(o, (x, y, z) => (
        x >= -396.0 && x <= -372.0 && y >= -525.0 && y <= -490.0 && z < 8.6
          ? [x - 15.0 * G1501_UX, y - 15.0 * G1501_UY, z]
          : null
      ));
    }
  }

  // #156/#163 Cut fabricated curved ramp (R9), north dead-end stubs (R2), and fake G1501 south roads (strictly south of G1501 diagonal!)
  for (const nm of ['Batch_SYLU_Asphalt_World_0', 'Batch_V25_DarkAsphalt_0', 'Batch_R8_BridgeConcrete_0']) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y) => (
        (x >= 1280.0 && x <= 1425.0 && y >= -75.0 && y <= 152.0) ||
        (x > 1312.0 && y >= 450.0 && y <= 495.0) ||
        (y > 592.0 && x >= -700.0 && x <= 1420.0) ||
        (x >= 210.0 && x <= 1525.0 && y >= -742.0 && y < -402.0 + 0.317 * x)
      ));
    }
  }

  // #155/#159/#162 Cut stray high-rise matchboxes from merged batches in Z25 / EastInd / G1501 South
  for (const nm of [
    'Batch_MatCity_GrayTower_0', 'Batch_MatCity_RoofBlue_0', 'Batch_MatCity_RoofSilver_0',
    'Batch_PH9_HunnanCity_CoolGrey_0', 'Batch_PH9_HunnanCity_WarmBeige_0',
    'Batch_PH9_HunnanCity_Terracotta_0', 'Batch_PH9_HunnanCity_White_0',
  ]) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y) => (
        (x >= 1370.0 && x <= 1670.0 && y >= 140.0 && y <= 265.0) ||
        (x >= 1300.0 && x <= 1790.0 && y >= -420.0 && y <= 155.0) ||
        (x >= 450.0 && x <= 1550.0 && y >= -760.0 && y <= -145.0)
      ));
    }
  }

  // #164 Clamp NorthResW_0_0..3_4 (X[-248, 274], Y[562, 710]) down to 6F (Z <= 19.6m) & remove floating _PH penthouses!
  for (const nm of ['Batch_MatCity_CreamTower_0', 'Batch_MatCity_GrayTower_0', 'Batch_MatCity_RoofDark_0', 'Batch_MatCity_Concrete_0']) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y, z) => x >= -248.0 && x <= 274.0 && y >= 562.0 && y <= 710.0 && z > 19.7);
      reshape(o, (x, y, z) => (
        x >= -248.0 && x <= 274.0 && y >= 562.0 && y <= 710.0 && z > 19.6
          ? [x, y, 19.55]
          : null
      ));
    }
  }
  // Remove floating stray penthouse slab above North Gate east/north axis (caught in R61_14!)
  for (const nm of ['Batch_PH9_HunnanCity_CoolGrey_0', 'Batch_PH9_HunnanCity_WarmBeige_0', 'Batch_MatCity_Concrete_0', 'Batch_MatCity_RoofDark_0']) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y, z) => x >= -10.0 && x <= 70.0 && y >= 460.0 && y <= 630.0 && z > 20.5 && z < 45.0);
    }
  }

  // #157 Trim UrbanPad_EastInd south encroachment (< Y=155) & mid-courtyard bare-earth pocket (X[1528,1634], Y[314,428])
  const cityGround = get('Batch_SYLU_Outer_CityGround_0');
  if (cityGround?.isMesh) {
    editBatch(cityGround, (x, y) => (
      (x >= 1350.0 && x <= 1720.0 && y >= 115.0 && y <= 155.0) ||
      (x >= 1528.0 && x <= 1634.0 && y >= 314.0 && y <= 428.0)
    ));
  }

  // 3. Configure R61 patch materials cleanly (CRITICAL: alphaClip depthWrite=true, sRGB maps!)
  const alphaClipMats = new Set(['R60_Pergola_BostonIvyDense']);
  const signTexMats = new Set([
    'R61_GantrySignsMat', 'R61_BlueCantileverSignMat', 'R61_Xuezi_SignsMat',
    'R61_YoupinTiandi_SignsMat', 'R61_HazardYellowBlack',
  ]);
  const groundLiftNames = new Set([
    'R61_Z23_FarmlandPatches', 'R61_Z23_VillageEarth', 'R61_Z23_RuralPonds',
    'R61_Z23_PondMudBanks', 'R61_Z24_MidCourtyardBareEarth', 'R61_Z24_EastCourtyardPad',
  ]);

  patch.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    // Keep Z23/Z24 outer ground patches seated cleanly above Master_Ground (zero Z-fighting!)
    if (groundLiftNames.has(o.name)) {
      o.position.y += (o.name === 'R61_Z23_RuralPonds' ? 0.055 : 0.03);
    }
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      const mn = m.name || '';
      if (alphaClipMats.has(mn)) {
        m.side = THREE.DoubleSide;
        m.transparent = false;
        m.depthWrite = true;
        m.alphaTest = 0.28;
        m.needsUpdate = true;
        m.userData.campusFinish = true;
      } else if (signTexMats.has(mn)) {
        m.roughness = 0.44;
        m.metalness = 0.04;
        m.envMapIntensity = 0.35;
        if (m.map) {
          m.map.colorSpace = THREE.SRGBColorSpace;
          m.map.anisotropy = 8;
        }
        m.userData.campusFinish = true;
      } else if (mn === 'R61_Z23_PondWater') {
        m.color.setRGB(0.05, 0.16, 0.14);
        m.roughness = 0.08;
        m.metalness = 0.12;
        m.envMapIntensity = 1.45;
        m.userData.campusFinish = true;
      } else if (mn === 'R61_EastInd_RoofBlue' || mn === 'R61_EastInd_RoofSilver' || mn === 'R61_Z23_FarmlandMat' || mn === 'R61_Z23_VillageEarthMat' || mn === 'R61_MidCourtyardBareEarth') {
        if (m.map) {
          m.map.colorSpace = THREE.SRGBColorSpace;
          m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
          m.map.anisotropy = 8;
        }
        m.userData.campusFinish = true;
      } else if (mn.startsWith('R61_')) {
        m.userData.campusFinish = true;
      }
    }
  });

  root.add(patch);
  root.userData.r61 = true;
}

/**
 * R61 Web3D global surface upgrades (called after r60SurfaceFinish in CampusScene.js).
 */
export function r61SurfaceFinish(m) {
  if (!m || m.userData.r61Surf) return;

  // #157 Z24-009 + #162 Z26-007: KILL 45° diagonal Moiré on SYLU_Outer_CityGround & V19_CommunityGround!
  if (m.name === 'SYLU_Outer_CityGround' || m.name === 'V19_CommunityGround') {
    m.userData.r61Surf = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.normalMap = null;
    m.roughnessMap = null;
    m.color.setRGB(0.32, 0.32, 0.31);
    m.roughness = 0.93;
    m.metalness = 0.0;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying vec3 r61CgP;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        'r61CgP = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#include <project_vertex>',
      );
      shader.fragmentShader = 'varying vec3 r61CgP;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
  float n1 = sin(r61CgP.x * 0.047 + cos(r61CgP.z * 0.053)) * 0.5 + 0.5;
  float n2 = fract(sin(dot(floor(r61CgP.xz * 0.35), vec2(12.9898, 78.233))) * 43758.5453);
  diffuseColor.rgb *= (0.86 + 0.16 * n1 + 0.08 * n2);
`);
    };
    m.customProgramCacheKey = () => 'r61OuterCityGroundNoMoire';
    m.needsUpdate = true;
    return;
  }

  // #148 Z22-006: Square paver joints on Nanping South sidewalk (V27_ConcreteTile)
  if (m.name === 'V27_ConcreteTile') {
    m.userData.r61Surf = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.color.setRGB(0.46, 0.45, 0.43);
    m.roughness = 0.86;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying vec3 r61SwP;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        'r61SwP = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#include <project_vertex>',
      );
      shader.fragmentShader = 'varying vec3 r61SwP;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
  vec2 tile = fract(r61SwP.xz / 0.50);
  float seam = 1.0 - smoothstep(0.02, 0.06, min(tile.x, 1.0 - tile.x)) * smoothstep(0.02, 0.06, min(tile.y, 1.0 - tile.y));
  float aa = 1.0 - smoothstep(0.22, 0.70, max(fwidth(r61SwP.x / 0.50), fwidth(r61SwP.z / 0.50)));
  float tv = 0.92 + 0.14 * fract(sin(dot(floor(r61SwP.xz / 0.50), vec2(23.14, 91.73))) * 43758.5);
  diffuseColor.rgb = mix(diffuseColor.rgb * tv, vec3(0.22, 0.22, 0.21), aa * seam * 0.65);
`);
    };
    m.customProgramCacheKey = () => 'r61NanpingSquarePaver';
    m.needsUpdate = true;
    return;
  }

  // #155/#162 Corrugated steel industrial roofs (kill identical gray concrete texture!)
  if (m.name === 'MatCity_RoofBlue' || m.name === 'R6_IndBlueRoof') {
    m.userData.r61Surf = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.color.setRGB(0.18, 0.31, 0.50);
    m.roughness = 0.46;
    m.metalness = 0.32;
    m.needsUpdate = true;
    return;
  }
  if (m.name === 'MatCity_RoofSilver') {
    m.userData.r61Surf = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.color.setRGB(0.62, 0.65, 0.68);
    m.roughness = 0.40;
    m.metalness = 0.44;
    m.needsUpdate = true;
    return;
  }
  if (m.name === 'MatCity_RoofDark') {
    m.userData.r61Surf = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.color.setRGB(0.15, 0.155, 0.16);
    m.roughness = 0.88;
    m.needsUpdate = true;
    return;
  }

  // #63 Weapons Museum wood plaque emission boost
  if (m.name === 'R57_WM_WoodPlaque' && m.emissive) {
    m.userData.r61Surf = true;
    m.emissiveIntensity = 0.92;
  }
}

export function clearR61Trees(flora) {
  if (!flora || typeof flora !== 'object') return;
  const delBoxes = Array.isArray(r61Flora.delete_boxes_blender) ? r61Flora.delete_boxes_blender : [];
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

  // Idempotent 6-tuple insertion from r61Flora.json (Z22 triangle/Nanping + Z26 G1501 south belt)
  const adds = Array.isArray(r61Flora.add) ? r61Flora.add : [];
  for (const item of adds) {
    const sp = item.type || 'poplar';
    if (!Array.isArray(flora[sp])) flora[sp] = [];
    const row = [item.x, 0, item.z, item.r, item.h, item.rot];
    if (!flora[sp].some(([x, , z]) => Math.hypot(x - row[0], z - row[2]) < 1.2)) {
      flora[sp].push(row);
    }
  }
}
