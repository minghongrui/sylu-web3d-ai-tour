import * as THREE from 'three';
import r67Flora from './r67Flora.json' with { type: 'json' };

// Cut any triangle where AT LEAST ONE vertex falls inside `inside(bx, by, bz)` (Blender coords: bx=x, by=-z, bz=y).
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

/**
 * R67 Web3D Sync:
 * 1. Library Main (North) Entrance geometric reconstruction (02_017 & 02_023):
 *    - Flanking tall limestone towers (Y=67.60m) + twin continuous perforated oculus roof beams (Y=68.30m)
 *      project +4.2m..+4.9m IN FRONT OF the recessed white 3D space-frame glass canopy (Y=63.40m).
 *    - Inner portico colonnade (2 round columns/flank), ZERO diagonal tie-rods, authentic cream-stone
 *      recessed rear entrance wall with punched middle windows & upper clerestory band.
 * 2. Watertight streetlamps (98_lamp) & road-clear Dorm lamps (18_dorm_low):
 *    - Replaces ALL legacy Lamp_67..114 with watertight upward-arm R67_FixedLamps_* & removes duplicate
 *      road-blocking V11_LampPole/Head_022..036 (even numbers at Y=89.58).
 * 3. Red brick plaza (44_middle_top): polygon-trimmed cleanly clear of diagonal road & parked cars.
 * 4. 5Y NE white polygon frame (46_east_top): removes misplaced curb/sunken-grass overlay.
 * 5. Dorm 10 front (47_dorm_door): kills ALL copies of R42_Blue dot, clears orphaned bike-shed wheels,
 *    and starts left approach curb north of shed (Y>=145.2m).
 * 6. West Road ~30m gap + Baitabao River white stepped debris + Fumin Bridge alignment (79_westgate):
 *    - Removes R60_Z18_RiverRiprap & skewed R60_FuminBridge_*, restores straight bridge pickets/sidewalk
 *      & ONLY transverse Shuangxin West Rd across X[-536,-497], Y~-36.
 * 7. South Gate / Nanping East Rd asphalt (73_gate, 76_main, 32_southgate) preserved 100% untouched!
 */
export function installR67(root, patch) {
  const required = [
    'R67_LibNorth_TowersLimestone',
    'R67_LibNorth_OculusRoofBeams',
    'R67_LibNorth_SpaceTruss',
    'R67_LibNorth_CanopyGlass',
    'R67_FixedLamps_Pole',
    'R67_Z16_DormBrickPlaza',
    'R67_WestRoadGap_Asphalt',
    'R67_FuminBridge_Pickets',
  ];
  if (root.userData.r67 || !required.every((n) => patch.getObjectByName(n)?.isMesh)) return;
  root.updateMatrixWorld(true);

  // 1. Remove ALL matching superseded/legacy objects across entire tree (handles duplicate names like R42_Blue!)
  const exactDropSet = new Set([
    // Library North old backwards canopy, tie-rod truss & short oculus crowns
    'V20_LibNorth_CanopyGlass',
    'V20_LibNorth_SpaceFrameTruss',
    'R62_Z06_LibNorthSpaceTruss',
    'V20_LibNorth_Twin4OculusCrowns',
    // 5Y NE misplaced white curb frame & sunken green patch
    'R65_Z15_5YNE_MatchedCurb',
    'R65_Z15_5YNE_MatchedGreen',
    'R59_Z16_5YNE_GreenRestore',
    'R59_Z16_5YNE_Curb',
    // Old unclipped red brick plaza & drying racks
    'R65_Z16_DormBrickPlaza_ClearRoad',
    'R65_Z16_DormPlazaCurbs',
    'R65_Z16_StainlessRacks_Clear',
    // Dorm 10 floating blue dot & bin-colliding curb
    'R42_Blue',
    'R65_Z15_Dorm10_AC1F_And_Curbs',
    // River white stepped debris & skewed Fumin Bridge railings/sidewalk
    'R60_Z18_RiverRiprap',
    'R60_FuminBridge_EastSidewalkAndAbutments',
    'R60_FuminBridge_Pickets',
    'R60_FuminBridge_StoneBollards',
  ]);
  // Road-blocking duplicate V11 dorm lamps at Y=89.58 (even 022..036)
  for (const k of [22, 24, 26, 28, 30, 32, 34, 36]) {
    const suf = String(k).padStart(3, '0');
    exactDropSet.add(`V11_LampPole_${suf}`);
    exactDropSet.add(`V11_LampHead_${suf}`);
  }

  const toDrop = [];
  root.traverse((o) => {
    const nm = o.name || '';
    if (!nm) return;
    if (
      exactDropSet.has(nm) ||
      nm.startsWith('Portal_North_MainLib_') ||
      /^Lamp_\d+$/.test(nm) ||
      /^P_Lamp(Blue|Red|Plain)/.test(nm)
    ) {
      toDrop.push(o);
    }
  });
  for (const o of toDrop) o.removeFromParent();

  // 2. Surgical cuts on shared/batched legacy meshes (Blender coords: bx=x, by=-z, bz=y)
  const byName = (nm) => {
    const list = [];
    root.traverse((o) => {
      if (o.isMesh && o.name === nm) list.push(o);
    });
    return list;
  };

  // 2A. Library North old oculus crowns & shadow wells (north half only; keep South portal & side wings!)
  for (const nm of [
    'R57_Lib_NSOculusCrownsAndTerraces',
    'R62_Lib_OculusShadowWells',
    'R58_Lib_OculusDarkWells',
    'Batch_Mat_V20_BeigeLimestone_0',
  ]) {
    for (const o of byName(nm)) {
      cutBatchAnyVert(o, (x, y, z) => Math.abs(x) <= 16.0 && y >= 44.0 && y <= 72.0 && z >= 24.0 && z <= 32.0);
    }
  }

  // 2B. Library North old merged pylon cladding, joints, glass slits & dark canopy truss pieces
  for (const nm of [
    'Batch_CM_GraniteDark002_0',
    'Batch_CM_Glass002_0',
    'Batch_Mat_IronBlack002_0',
    'Batch_R17_Limestone_0',
    'Batch_Mat_LibCreamStone_0',
    'Batch_Mat_V20_TrussDarkSteel_0',
    'Batch_Mat_V20_BrushedSilver_0',
  ]) {
    for (const o of byName(nm)) {
      cutBatchAnyVert(o, (x, y, z) => Math.abs(x) <= 15.8 && y >= 47.6 && y <= 72.0 && z >= 0.05 && z <= 32.0);
    }
  }

  // 2C. Library North fake blank blue curtain wall & protruding canopy aluminium bars
  for (const nm of [
    'R17Web_R17_Window',
    'R17Web_R17_Aluminium',
    'R17Web_R17_Joint',
    'R17Web_R17_Sand',
    'R17Web_R17_Limestone',
    'R22Web_R17_Steel',
    'Batch_Mat_V21_GalvanizedSteel_0',
  ]) {
    for (const o of byName(nm)) {
      cutBatchAnyVert(
        o,
        (x, y, z) =>
          Math.abs(x) <= 15.8 &&
          ((y >= 47.6 && y <= 72.0 && z >= 8.05 && z <= 32.0) ||
            ((nm === 'R17Web_R17_Aluminium' || nm === 'Batch_Mat_V21_GalvanizedSteel_0') &&
              y >= 54.6 && y <= 72.0 && z >= 4.2 && z <= 32.0)),
      );
    }
  }

  // 2D. R44 upper canopy rods/bars (preserving ALL grand stair handrails Z <= 5.5m!) & overlapping shrubs
  for (const nm of ['R44_Silver', 'R44_Alloy']) {
    for (const o of byName(nm)) {
      cutBatchAnyVert(o, (x, y, z) => Math.abs(x) <= 16.0 && y >= 50.0 && y <= 72.0 && z >= 5.55 && z <= 25.0);
    }
  }
  for (const o of byName('R44_Stone')) {
    cutBatchAnyVert(o, (x, y, z) => Math.abs(x) <= 16.5 && y >= 47.6 && y <= 72.0 && z >= 4.4 && z <= 30.0);
  }
  for (const nm of ['R44_Leaf', 'R44_Tip']) {
    for (const o of byName(nm)) {
      cutBatchAnyVert(o, (x, y) => Math.abs(x) >= 10.10 && Math.abs(x) <= 22.5 && y >= 55.0 && y <= 72.0);
    }
  }

  // 2E. Dorm 10 front: cut orphaned black bike wheels & stray shed white chunks under left shed bay
  //     (preserving complete bikes X < 983.3 and all 4 colorful sorting trash bins X[986.1, 990.5]!)
  for (const nm of ['R42_Wheel', 'R42_Cycle', 'R42_Gold', 'R42_Teal', 'R42_Frame', 'R42_Steel', 'R42_Glass']) {
    for (const o of byName(nm)) {
      cutBatchAnyVert(o, (x, y, z) => x >= 983.30 && x <= 986.10 && y >= 140.20 && y <= 145.50 && z >= 0.01 && z <= 2.55);
    }
  }
  for (const o of byName('R42_White')) {
    cutBatchAnyVert(o, (x, y, z) => x >= 983.30 && x <= 991.50 && y >= 140.20 && y <= 145.50 && z >= 0.01 && z <= 2.55);
  }

  // 2F. Cut batched duplicate V11 grey poles & white bell heads standing inside Dorm E-W asphalt lane (Y=89.58)!
  for (const nm of ['Batch_V18_LampFrostedGlow_0', 'Batch_V18_LampPoleCleanWhite_0']) {
    for (const o of byName(nm)) {
      cutBatchAnyVert(o, (x, y, z) => x >= 970.0 && x <= 1235.0 && y >= 87.5 && y <= 90.8 && z >= -0.2 && z <= 8.0);
    }
  }

  // 3. Configure R67 patch meshes & materials
  patch.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      const mn = m.name || '';
      if (m.map) {
        m.map.colorSpace = THREE.SRGBColorSpace;
        m.map.wrapS = m.map.wrapT = mn.includes('Banner') ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
        m.map.anisotropy = 8;
      }
      if (o.name === 'R67_LibNorth_CanopyGlass' || mn === 'R67_Lib_CanopyGlass') {
        m.transparent = true;
        m.opacity = 0.44;
        m.depthWrite = false;
        m.side = THREE.DoubleSide;
        m.color.setRGB(0.42, 0.62, 0.72);
        m.roughness = 0.12;
        m.metalness = 0.10;
        m.envMapIntensity = 1.45;
        m.userData.campusFinish = true;
        m.userData.lockEnvMap = true;
        m.needsUpdate = true;
      } else if (o.name === 'R67_FixedLamps_Glow' || mn === 'R67_Lamp_LEDWhite' || mn === 'MatLamp_Glow') {
        m.color.setRGB(1.0, 0.96, 0.85);
        m.emissive = new THREE.Color(0xfff0c8);
        m.emissiveIntensity = 0.75;
        m.userData.campusFinish = true;
        m.userData.lockEnvMap = true;
      } else if (o.name === 'R67_FixedLamps_Pole' || mn === 'R67_Lamp_BlackPole') {
        m.color.setRGB(0.065, 0.070, 0.080);
        m.roughness = 0.44;
        m.metalness = 0.55;
        m.envMapIntensity = 0.45;
        m.userData.campusFinish = true;
        m.userData.lockEnvMap = true;
      } else if (o.name === 'R67_FixedLamps_BannerRed' || mn === 'MatBanner_banner_red_flag') {
        m.roughness = 0.72;
        m.metalness = 0.0;
        m.envMapIntensity = 0.22;
        m.userData.campusFinish = true;
        m.userData.lockEnvMap = true;
      } else if (o.name === 'R67_FixedLamps_BannerCrimson' || mn === 'R67_Lamp_CrimsonBanner' || mn === 'R64_Z16_CrimsonBannerMat') {
        m.color.setRGB(0.58, 0.08, 0.07);
        m.roughness = 0.72;
        m.metalness = 0.0;
        m.envMapIntensity = 0.22;
        m.userData.campusFinish = true;
        m.userData.lockEnvMap = true;
      } else if (o.name === 'R67_WestRoadGap_Yellow' || o.name === 'R67_WestRoadGap_White') {
        m.polygonOffset = true;
        m.polygonOffsetFactor = -2;
        m.polygonOffsetUnits = -4;
        m.userData.campusFinish = true;
      } else if (mn.startsWith('R67_')) {
        m.userData.campusFinish = true;
      }
    }
  });

  root.add(patch);
  root.userData.r67 = true;
}

/**
 * R67 surface finish lock: keeps warm Library limestone, space-frame white steel,
 * dark streetlamp poles & red-brick dorm plaza calibrated cleanly under Web3D sky lighting.
 */
export function r67SurfaceFinish(m) {
  if (!m || m.userData.r67Surf) return;
  const mn = m.name || '';
  if (!mn.startsWith('R67_') && mn !== 'MatLamp_BlackPole') return;
  m.userData.r67Surf = true;
  m.userData.campusFinish = true;
  m.userData.lockEnvMap = true;

  if (mn === 'R67_Lib_WarmLimestone') {
    m.color.setRGB(0.68, 0.59, 0.47);
    m.roughness = 0.84;
    m.metalness = 0.0;
    m.envMapIntensity = 0.18;
  } else if (mn === 'R67_Lib_GranitePlinth') {
    m.color.setRGB(0.36, 0.34, 0.31);
    m.roughness = 0.80;
    m.envMapIntensity = 0.20;
  } else if (mn === 'R67_Lib_StoneJointDark') {
    m.color.setRGB(0.24, 0.22, 0.20);
    m.roughness = 0.88;
    m.envMapIntensity = 0.16;
  } else if (mn === 'R67_Lib_ArchGlass') {
    m.color.setRGB(0.08, 0.15, 0.21);
    m.roughness = 0.12;
    m.metalness = 0.22;
    m.envMapIntensity = 1.15;
  } else if (mn === 'R67_Lib_AluMullion') {
    m.color.setRGB(0.72, 0.72, 0.70);
    m.roughness = 0.38;
    m.metalness = 0.35;
    m.envMapIntensity = 0.55;
  } else if (mn === 'R67_Lib_RoofCoping') {
    m.color.setRGB(0.58, 0.56, 0.52);
    m.roughness = 0.76;
    m.envMapIntensity = 0.22;
  } else if (mn === 'R67_Lib_SpaceFrameWhite') {
    m.color.setRGB(0.84, 0.85, 0.86);
    m.roughness = 0.34;
    m.metalness = 0.20;
    m.envMapIntensity = 0.45;
  } else if (mn === 'R67_Lamp_BlackPole' || mn === 'MatLamp_BlackPole') {
    m.color.setRGB(0.065, 0.070, 0.080);
    m.roughness = 0.44;
    m.metalness = 0.55;
    m.envMapIntensity = 0.45;
  } else if (mn === 'R67_Z16_RedBrickPlaza') {
    m.roughness = 0.85;
    m.envMapIntensity = 0.20;
  } else if (mn !== 'R67_Lib_CanopyGlass') {
    m.envMapIntensity = 0.24;
  }
  m.needsUpdate = true;
}

export function clearR67Trees(flora) {
  if (!flora || typeof flora !== 'object') return;

  // 1. Shift 3 misplaced in-water Baitabao River willows south onto dry bank
  const moves = Array.isArray(r67Flora.move_pts_blender) ? r67Flora.move_pts_blender : [];
  if (moves.length) {
    for (const key of Object.keys(flora)) {
      const arr = flora[key];
      if (!Array.isArray(arr)) continue;
      for (const entry of arr) {
        if (!Array.isArray(entry) || entry.length < 6) continue;
        const bx = entry[0], by = -entry[2];
        for (const mv of moves) {
          if (Math.hypot(bx - mv.from[0], by - mv.from[1]) <= 2.5) {
            entry[0] = mv.to[0];
            entry[2] = -mv.to[1];
            break;
          }
        }
      }
    }
  }

  // 2. Trim oversized overhanging elm crowns bordering the restored West Road gap
  const trims = Array.isArray(r67Flora.trim_pts_blender) ? r67Flora.trim_pts_blender : [];
  if (trims.length) {
    for (const key of Object.keys(flora)) {
      const arr = flora[key];
      if (!Array.isArray(arr)) continue;
      for (const entry of arr) {
        if (!Array.isArray(entry) || entry.length < 6) continue;
        const bx = entry[0], by = -entry[2];
        for (const [tx, ty, maxR] of trims) {
          if (Math.hypot(bx - tx, by - ty) <= 2.8 && entry[3] > maxR) {
            entry[3] = maxR;
            break;
          }
        }
      }
    }
  }
}
