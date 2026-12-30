import * as THREE from 'three';
import { editBatch } from './r46Boundary.js';
import r66Flora from './r66Flora.json' with { type: 'json' };

// Cut any triangle where AT LEAST ONE vertex falls inside `inside(bx, by, bz)` (Blender coords).
function cutBatchAnyVert(mesh, inside) {
  if (!mesh?.isMesh || !mesh.geometry?.attributes?.position) return false;
  mesh.updateMatrixWorld(true);
  const p = mesh.geometry.attributes.position;
  const pt = new THREE.Vector3();
  const mask = new Uint8Array(p.count);
  let hits = 0;
  for (let i = 0; i < p.count; i++) {
    pt.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
    if (inside(pt.x, -pt.z, pt.y)) {
      mask[i] = 1;
      hits++;
    }
  }
  if (!hits) return false;
  const g = mesh.geometry.clone();
  const index = g.index?.array;
  const len = index?.length ?? p.count;
  const keep = [];
  for (let i = 0; i < len; i += 3) {
    const a = index?.[i] ?? i, b = index?.[i + 1] ?? i + 1, c = index?.[i + 2] ?? i + 2;
    if (!(mask[a] || mask[b] || mask[c])) keep.push(a, b, c);
  }
  if (!keep.length) {
    mesh.removeFromParent();
    return true;
  }
  g.setIndex(keep);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  mesh.geometry = g;
  return true;
}

// World-space triplanar architectural high-rise shader for distant Hunnan skyline towers.
// Eliminates pure-white silhouette blocks with zero UV requirements and keeps towers out of flat white merges!
function applySkylineFacadeShader(m) {
  if (m.userData.r66Skyline) return;
  m.userData.r66Skyline = true;
  m.userData.campusFinish = true;
  m.userData.lockEnvMap = true;
  m.roughness = 0.86;
  m.metalness = 0.0;
  m.envMapIntensity = 0.24;
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 r66SkyWPos;\nvarying vec3 r66SkyWNrm;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      'r66SkyWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nr66SkyWNrm = normalize(mat3(modelMatrix) * objectNormal);\n#include <project_vertex>',
    );
    shader.fragmentShader = 'varying vec3 r66SkyWPos;\nvarying vec3 r66SkyWNrm;\n' + shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
{
  vec3 nAbs = abs(normalize(r66SkyWNrm));
  float isRoof = step(0.68, nAbs.y);
  vec2 blk = floor(r66SkyWPos.xz / 34.0);
  float h1 = fract(sin(dot(blk, vec2(127.1, 311.7))) * 43758.5453);
  float h2 = fract(sin(dot(blk, vec2(269.5, 183.3))) * 43758.5453);
  vec3 palA = vec3(0.34, 0.29, 0.24);
  vec3 palB = vec3(0.31, 0.23, 0.19);
  vec3 palC = vec3(0.25, 0.27, 0.30);
  vec3 palD = vec3(0.39, 0.36, 0.32);
  vec3 wallBase = mix(mix(palA, palB, step(0.35, h1)), mix(palC, palD, step(0.50, h2)), step(0.55, h1));
  wallBase = mix(wallBase, diffuseColor.rgb * 0.48, 0.28);

  float uCoord = (nAbs.x > nAbs.z) ? r66SkyWPos.z : r66SkyWPos.x;
  float fl = fract(r66SkyWPos.y / 3.2);
  float bay = fract(uCoord / 2.6);
  float winY = step(0.24, fl) * (1.0 - step(0.78, fl));
  float winX = step(0.18, bay) * (1.0 - step(0.82, bay));
  float inWin = winY * winX * step(5.8, r66SkyWPos.y);
  vec2 wCell = vec2(floor(uCoord / 2.6), floor(r66SkyWPos.y / 3.2));
  float wh = fract(sin(dot(wCell + blk * 7.0, vec2(12.9898, 78.233))) * 43758.5453);
  vec3 winCol = mix(vec3(0.08, 0.12, 0.17), vec3(0.17, 0.22, 0.28), wh);

  float isPodium = 1.0 - step(5.8, r66SkyWPos.y);
  float spandrelShade = mix(0.86, 1.0, smoothstep(0.0, 0.18, fl));
  vec3 facadeCol = mix(wallBase * spandrelShade, wallBase * 0.62, isPodium);
  facadeCol = mix(facadeCol, winCol, inWin * 0.90);
  vec3 roofCol = vec3(0.20, 0.22, 0.24) * (0.85 + 0.25 * h2);
  diffuseColor.rgb = mix(facadeCol, roofCol, isRoof);
}
`,
    );
  };
  m.customProgramCacheKey = () => 'r66HunnanSkylineFacadeV1';
  m.needsUpdate = true;
}

// R66 Web3D Sync:
// - Qinhu Lake uncovered (R66_Z26_MasterGroundC_GapFill_LakeOpen replaces R65_Z26_MasterGroundC_GapFill + raised stepping stones).
// - P0 Z18-004: Cuts colliding wly_internal_1 from R56_West_Asphalt, installs clear R66_Z18_WLY_CleanDrive,
//   R66_Z18_WLY_WalkLink, R66_Z18_RiverWestExt, and WLY_T1..T4 gable windows.
// - P0 Z19-003: Vaporizes remaining stray lamp pole (-487.46,-338.6) & concrete block (-477.02,-330.18) in grass verge.
// - Library South '□ □ □' tofu sign cut from Batch_V16_WhiteGlow_0 & replaced with crisp R66_Z06_HistoryMuseum_Sign!
// - Distant pure-white skyline towers upgraded with procedural urban high-rise window facades!
// - G2-G4 closures synced: B08 UV bronze relief panels, raised B16 red-brown loop, Library South/WM 3D boxwoods,
//   B12 coplanar cream-stone cut, Dining 1 full SBS roof & SW planter mounds, Dorm 14 shifted AC, Z23/Z08 deep cobalt sheds,
//   real PH9_RealCar clones in SE BigLot, Z15 5YNE east trim, Z07 B15 stainless duct hoods, Z10 sculpted scholar rocks.
export function installR66(root, patch) {
  const required = [
    'R66_Z26_MasterGroundC_GapFill_LakeOpen',
    'R66_Z18_WLY_CleanDrive',
    'R66_Z18_RiverWestExt',
    'R66_Z06_HistoryMuseum_Sign',
    'R66_Z14_Dining1_FullSBSRoof',
    'R66_Z02_B16_RedBrownWestLoop',
    'R66_Z10_SculptedScholarRocks',
  ];
  if (root.userData.r66 || !required.every((n) => patch.getObjectByName(n)?.isMesh)) return;
  root.updateMatrixWorld(true);
  const get = (n) => root.getObjectByName(n);

  // 1. Remove superseded R64/R65 & legacy objects cleanly
  const exactRemovals = [
    'R65_Z26_MasterGroundC_GapFill',
    'HM16_Sign_CN',
    'HM16_Sign_EN',
    'R65_Z02_B16_RedBrownWestLoop',
    'R65_Z14_Dining1_WeatheredSBSRoof',
    'R64_Z10_JaggedPeakRocks',
    'Z5_Dining1_PlanterGrass',
    'Planter_SW_Curve_Shrub',
    'R65_Z11_SELot_Web3DCarsBody',
    'R65_Z11_SELot_Web3DCarsGlass',
    'R65_Z11_SELot_Web3DCarsTires',
    'R64_Z23_ShedBlueRoofs',
    'R64_Z23_ShedGreyWalls',
    'R65_Z08_SouthHall_CobaltRoof',
    'R65_Z08_SouthHall_GreyWalls',
    'R65_Z16_Dorm14_AC_Clean',
    'R65_Z16_DormBrickPlaza_ClearRoad',
    'R65_Z15_5YNE_MatchedCurb',
    'R65_Z15_5YNE_MatchedGreen',
    'R65_Z10_Qinhu_InletSteppingStones',
    'Hedge_NW_Strip_Bush',
    'Hedge_PlazaMid_Bush',
    'NG16_FoodCart_Txt',
  ];
  for (const nm of exactRemovals) get(nm)?.removeFromParent();

  // 2. Surgical cuts on base & prior patch meshes (Blender coords: bx=x, by=-z, bz=y)
  // 2A. Library South '□ □ □' tofu font merged into Batch_V16_WhiteGlow_0
  const whiteGlow = get('Batch_V16_WhiteGlow_0');
  if (whiteGlow?.isMesh) {
    editBatch(whiteGlow, (x, y, z) => x >= -6.2 && x <= 6.2 && y >= -57.2 && y <= -53.2 && z >= 5.2 && z <= 9.4);
  }

  // 2B. P0 Z18-004: Cut colliding wly_internal_1 from R56_West_Asphalt (keeping Fumin St & wly_frontage intact!)
  const westAsph = get('R56_West_Asphalt');
  if (westAsph?.isMesh) {
    editBatch(
      westAsph,
      (x, y) => x >= -952.0 && x <= -616.0 && y >= 136.0 && y <= 298.0 && y < -0.62 * (x + 620.0) + 160.0,
    );
  }

  // 2C. P0 Z19-003: Cut ALL remaining stray poles, lamp heads, base caps & concrete blocks in Z19 grass verge
  // (skipping long Nanping East Rd asphalt & sidewalk batches so Nanping Rd is 100% preserved!)
  const z19SkipPrefix = [
    'R56_West_', 'SYLU_Master_Grass', 'R3_Infinite', 'Master_Ground', 'R66_',
    'Batch_SYLU_Asphalt_World', 'Batch_V25_DarkAsphalt', 'PhaseA_Nanping_CleanSidewalks',
  ];
  const z19Targets = [];
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    if (z19SkipPrefix.some((p) => (o.name || '').startsWith(p))) return;
    o.geometry.computeBoundingBox();
    const bb = o.geometry.boundingBox?.clone()?.applyMatrix4(o.matrixWorld);
    if (!bb) return;
    // Bl X[-518,-470], Bl Y[-355,-324] -> Three x[-518,-470], z[324,355]
    if (bb.max.x >= -518 && bb.min.x <= -470 && bb.max.z >= 324 && bb.min.z <= 355 && bb.max.y >= 0.01) {
      z19Targets.push(o);
    }
  });
  for (const o of z19Targets) {
    cutBatchAnyVert(o, (x, y, z) => x >= -518.0 && x <= -455.0 && y >= -355.0 && y <= -324.0 && z >= 0.01 && z <= 14.0);
  }

  // 2D. Z05-004: Remove coplanar cream stone slab covering B12 Marxism College front salmon canopy
  const b12Cream = get('Batch_R13_Marx_WarmCreamStone_0');
  if (b12Cream?.isMesh) {
    cutBatchAnyVert(b12Cream, (x, y, z) => x >= -64.0 && x <= -55.8 && y >= 115.0 && y <= 121.8 && z >= 4.05 && z <= 5.20);
  }

  // 2D-bis. Multi-zone sweep catches:
  // (1) Remove entire floating R62_Rooftop_VentsAndDrains (floating sky cubes above both Dorm 14/15 AND Zhixuetang!)
  get('R62_Rooftop_VentsAndDrains')?.removeFromParent();
  // (2) S04 floating white parking ticks on grass east of Yifan Hall
  const yifanLines = get('R59_Yifan_ParkingLines');
  if (yifanLines?.isMesh) {
    cutBatchAnyVert(yifanLines, (x, y) => x >= 650.0 && x <= 780.0 && y >= 20.0 && y <= 120.0);
  }
  // (3) S07 overlapping G1501 highway cars (R7_G1501_ModernCar_35 & any R7 car within 6.5m of R5 car)
  const r5CarPts = [];
  const r7Cars = [];
  root.traverse((o) => {
    if (!o.name) return;
    if (o.name.startsWith('R5_G1501_Traffic_')) {
      const b = new THREE.Box3().setFromObject(o);
      if (!b.isEmpty()) {
        const c = b.getCenter(new THREE.Vector3());
        r5CarPts.push([c.x, -c.z]);
      }
    } else if (o.name.startsWith('R7_G1501_ModernCar_')) {
      r7Cars.push(o);
    }
  });
  for (const car of r7Cars) {
    const b = new THREE.Box3().setFromObject(car);
    if (b.isEmpty()) continue;
    const c = b.getCenter(new THREE.Vector3());
    if (car.name === 'R7_G1501_ModernCar_35' || r5CarPts.some(([rx, ry]) => Math.hypot(c.x - rx, -c.z - ry) < 6.5)) {
      car.removeFromParent();
    }
  }

  // 2E. Z06-009: Cut colliding E/W Library floral lamps
  for (const nm of ['V20_LibRing_FloralLampPosts', 'V20_LibRing_FloralLampGlobes']) {
    const o = get(nm);
    if (o?.isMesh) {
      editBatch(o, (x, y, z) => ((x >= -72.0 && x <= -54.0) || (x >= 56.0 && x <= 76.0)) && y >= -24.0 && y <= 18.0 && z <= 12.0);
    }
  }

  // 2F. Z19-005 & Z20-011/Z21-010: Cut stray west skyline boxes & V19 south wall overhang
  root.traverse((o) => {
    if (!o.isMesh || !o.name) return;
    if (o.name.startsWith('Batch_PH9_HunnanCity_') || o.name.startsWith('R5_UrbanSkyline')) {
      editBatch(o, (x, y) => x >= -1100.0 && x <= -525.0 && y >= -500.0 && y <= -60.0);
    } else if (o.name.startsWith('V19_RingCity_')) {
      editBatch(o, (x, y) => x >= 60.0 && x <= 1210.0 && y >= 315.0 && y <= 329.5);
    }
  });

  // 3. Z11-016/Z11-018: Populate SE BigLot south row with real detailed PH9_RealCar_* clones (replacing blocky boxes!)
  const carTemplates = [];
  root.traverse((o) => {
    if (carTemplates.length < 6 && /^PH9_RealCar_0(1[0-9]|2[0-5])_/.test(o.name || '')) {
      carTemplates.push(o);
    }
  });
  if (carTemplates.length > 0) {
    const seGroup = new THREE.Group();
    seGroup.name = 'R66_Z11_SELot_RealCarClones';
    const slots = [
      [684.5, 118.5], [690.5, 118.5], [696.5, 118.5], [708.5, 118.5],
      [714.5, 118.5], [720.5, 118.5], [732.5, 118.5], [738.5, 118.5],
    ];
    for (let i = 0; i < slots.length; i++) {
      const tpl = carTemplates[i % carTemplates.length];
      const box = new THREE.Box3().setFromObject(tpl);
      if (box.isEmpty()) continue;
      const ctr = box.getCenter(new THREE.Vector3());
      const clone = tpl.clone(true);
      clone.name = `R66_Z11_SELot_RealCar_${i}`;
      const [tx, ty] = slots[i];
      clone.position.x += (tx - ctr.x);
      clone.position.z += (-ty - ctr.z);
      clone.position.y += (0.04 - box.min.y);
      seGroup.add(clone);
    }
    root.add(seGroup);
  }

  // 4. Configure R66 patch meshes & materials
  patch.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    if (o.name === 'R66_Z14_Dining1_FullSBSRoof') {
      o.position.y += 0.015;
    }
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      if (m.map) {
        m.map.colorSpace = THREE.SRGBColorSpace;
        m.map.wrapS = m.map.wrapT = (o.name === 'R66_Z06_HistoryMuseum_Sign' || o.name === 'R66_Z01_B08_BronzeReliefPanels')
          ? THREE.ClampToEdgeWrapping
          : THREE.RepeatWrapping;
        m.map.anisotropy = 8;
      }
      if (o.name === 'R66_Z06_HistoryMuseum_Sign') {
        m.userData.campusFinish = true;
        m.userData.lockEnvMap = true;
        m.envMapIntensity = 0.25;
        m.roughness = 0.45;
      } else if ((m.name || '').startsWith('R66_') || (m.name || '').startsWith('R65_') || (m.name || '').startsWith('R64_')) {
        m.userData.campusFinish = true;
      }
    }
  });

  root.add(patch);
  root.userData.r66 = true;
}

/**
 * R66 Web3D surface finish lock & distant skyline shader upgrade.
 * Runs AFTER r65SurfaceFinish and sets `lockEnvMap = true` so CampusScene never overrides
 * low calibrated envMapIntensity back to 0.78!
 */
export function r66SurfaceFinish(m) {
  if (!m || m.userData.r66Surf) return;
  const mn = m.name || '';
  const ml = mn.toLowerCase();

  // 1. Distant pure-white skyline towers (incl. R61_Lite_PH9_HunnanCity_*!) -> procedural Shenyang high-rise facades!
  if (ml.includes('ph9_hunnancity_') || mn === 'MatCity_WhiteTower') {
    m.userData.r66Surf = true;
    applySkylineFacadeShader(m);
    return;
  }

  // 2. Wenlanyuan residential tower walls & gable glass
  if (mn === 'R56_WLY_CreamWall' || mn === 'R56_WLY_WarmTan') {
    m.userData.r66Surf = true;
    m.userData.campusFinish = true;
    m.userData.lockEnvMap = true;
    if (mn === 'R56_WLY_CreamWall') m.color.setRGB(0.62, 0.56, 0.47);
    else m.color.setRGB(0.50, 0.42, 0.34);
    m.roughness = 0.86;
    m.envMapIntensity = 0.22;
    m.needsUpdate = true;
    return;
  }
  if (mn === 'R56_WLY_Glass') {
    m.userData.r66Surf = true;
    m.userData.campusFinish = true;
    m.userData.lockEnvMap = true;
    m.color.setRGB(0.05, 0.10, 0.15);
    m.roughness = 0.14;
    m.metalness = 0.22;
    m.envMapIntensity = 0.65;
    m.needsUpdate = true;
    return;
  }

  // 3. B12 Marxism College canopy authentic linear salmon-terracotta stone (sRGB ~180,118,102!)
  if (ml === 'b12_canopyblushstone' || ml === 'r57_b12_canopyblushstone' || ml === 'r60_b12_canopyblushstone') {
    m.userData.r66Surf = true;
    m.userData.campusFinish = true;
    m.userData.lockEnvMap = true;
    m.map = null;
    m.color.setRGB(0.44, 0.18, 0.13);
    m.roughness = 0.80;
    m.envMapIntensity = 0.18;
    m.needsUpdate = true;
    return;
  }

  // 3B. Lock low envMapIntensity on ALL calibrated warm stones / sandstone (fixing CampusScene.js:1127!)
  const warmLocked = new Set([
    'R63_B13_WarmGraniteMat',
    'B13_PlazaGrayBand',
    'Keep_R13_WM_CreamStone',
    'R13_WM_CreamStone',
    'R13_WM_WarmStoneRib',
    'R58_Lite_R17_Limestone',
    'Mat_LibSandstone',
    'Mat_V20_BeigeLimestone',
    'R14_WM_GraniteDrum',
    'ZXT_StepGranite',
    'ZXT_DryHungGranite',
    'B16_CoolWhitePanel',
    'R65_Dining1_SBSRoofMat',
  ]);
  if (warmLocked.has(mn)) {
    m.userData.r66Surf = true;
    m.userData.campusFinish = true;
    m.userData.lockEnvMap = true;
    if (mn === 'R65_Dining1_SBSRoofMat') {
      m.roughness = 0.88;
      m.envMapIntensity = 0.20;
    } else if (!m.envMapIntensity || m.envMapIntensity > 0.30) {
      m.envMapIntensity = 0.20;
    }
    m.needsUpdate = true;
    return;
  }

  // 4. B08 & B09 warm granite tones (Z01-015)
  if (mn === 'B08_DryHungGranite' || mn === 'B08_PorticoColumn' || mn === 'B09_DryHungGrayGranite' || mn === 'B09_PierGranite') {
    m.userData.r66Surf = true;
    m.userData.campusFinish = true;
    m.userData.lockEnvMap = true;
    m.envMapIntensity = 0.22;
    m.roughness = 0.84;
    m.needsUpdate = true;
    return;
  }

  // 5. Z12-015: Deep charcoal pump house fascia (replacing sky-blue cast)
  if (mn === 'R63_Z12_MutedSlateNavy') {
    m.userData.r66Surf = true;
    m.userData.campusFinish = true;
    m.userData.lockEnvMap = true;
    m.color.setRGB(0.14, 0.145, 0.155);
    m.roughness = 0.78;
    m.envMapIntensity = 0.22;
    m.needsUpdate = true;
    return;
  }

  // 6. Z16-012 / Z23-007 / Z08-010: Deep cobalt roofs & dark charcoal walls
  if (mn === 'R64_Z23_CorrugCobaltRoof' || mn === 'R65_Z08_SouthHallCobalt') {
    m.userData.r66Surf = true;
    m.userData.campusFinish = true;
    m.userData.lockEnvMap = true;
    m.color.setRGB(0.05, 0.14, 0.38);
    m.roughness = 0.72;
    m.envMapIntensity = 0.24;
    m.needsUpdate = true;
    return;
  }
  if (mn === 'R64_Z23_MatteGreyWall' || mn === 'R65_Z08_SouthHallWall') {
    m.userData.r66Surf = true;
    m.userData.campusFinish = true;
    m.userData.lockEnvMap = true;
    m.color.setRGB(0.16, 0.17, 0.18);
    m.roughness = 0.82;
    m.envMapIntensity = 0.20;
    m.needsUpdate = true;
    return;
  }

  // 7. Z06-009: Dark gunmetal Library floral lamps matching Z2 dark lamps
  if (mn === 'Mat_V20_FloralWhiteLamp') {
    m.userData.r66Surf = true;
    m.userData.campusFinish = true;
    m.userData.lockEnvMap = true;
    m.color.setRGB(0.16, 0.165, 0.175);
    m.metalness = 0.65;
    m.roughness = 0.38;
    m.envMapIntensity = 0.45;
    m.needsUpdate = true;
    return;
  }

  // 8. Calibrate linear colors & lock envMap on newly exported R66 rock/shrub/redbrown/granite materials
  if (ml.startsWith('r66_')) {
    m.userData.r66Surf = true;
    m.userData.campusFinish = true;
    m.userData.lockEnvMap = true;
    if (mn === 'R66_DenseShrubGreen') {
      m.color.setRGB(0.05, 0.13, 0.03);
      m.roughness = 0.88;
      m.envMapIntensity = 0.18;
    } else if (mn === 'R66_LimestoneScholarRock') {
      m.color.setRGB(0.15, 0.145, 0.135);
      m.roughness = 0.88;
      m.envMapIntensity = 0.18;
    } else if (mn === 'R66_RedBrownPermeable') {
      m.color.setRGB(0.26, 0.095, 0.075);
      m.roughness = 0.86;
      m.envMapIntensity = 0.18;
    } else {
      m.envMapIntensity = ml.includes('steel') ? 0.95 : 0.22;
    }
    m.needsUpdate = true;
  }
}

export function clearR66Trees(flora) {
  if (!flora || typeof flora !== 'object') return;

  // 1. Delete colliding Z20 Huiquan shrub points
  const delPts = Array.isArray(r66Flora.delete_pts_blender) ? r66Flora.delete_pts_blender : [];
  if (delPts.length) {
    for (const key of Object.keys(flora)) {
      const arr = flora[key];
      if (!Array.isArray(arr)) continue;
      flora[key] = arr.filter((entry) => {
        if (!Array.isArray(entry) || entry.length < 6) return false;
        const [x, , z] = entry;
        const by = -z;
        return !delPts.some(([dx, dy]) => Math.hypot(x - dx, by - dy) <= 2.2);
      });
    }
  }

  // 2. Move stray Z16 pine & Z20 Huiquan elm cleanly to new coordinates
  const movePts = Array.isArray(r66Flora.move_pts_blender) ? r66Flora.move_pts_blender : [];
  if (movePts.length) {
    for (const key of Object.keys(flora)) {
      const arr = flora[key];
      if (!Array.isArray(arr)) continue;
      for (const entry of arr) {
        if (!Array.isArray(entry) || entry.length < 6) continue;
        const bx = entry[0], by = -entry[2];
        for (const mv of movePts) {
          if (Math.hypot(bx - mv.from[0], by - mv.from[1]) <= 2.8) {
            entry[0] = mv.to[0];
            entry[2] = -mv.to[1];
            break;
          }
        }
      }
    }
  }

  // 3. Z04-009: Add rounded B10 NW boxwood mounds (replacing cube hedges)
  const mounds = Array.isArray(r66Flora.add_mounds_blender) ? r66Flora.add_mounds_blender : [];
  if (mounds.length) {
    if (!Array.isArray(flora.ball_shrub)) flora.ball_shrub = [];
    for (let i = 0; i < mounds.length; i++) {
      const [mx, my] = mounds[i];
      const tz = -my;
      if (!flora.ball_shrub.some(([x, , z]) => Math.hypot(x - mx, z - tz) < 0.8)) {
        flora.ball_shrub.push([mx, 0, tz, 1.05, 0.92, +((i * 1.17) % 6.28).toFixed(2)]);
      }
    }
  }
}
