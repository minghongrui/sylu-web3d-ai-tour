import * as THREE from 'three';
import { reshape } from './r52Landmarks.js';
import r68Flora from './r68Flora.json' with { type: 'json' };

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
 * R68 Web3D Sync (from a6c1b70):
 * 1. Library Main (North) Entrance Door Vestibule & Open Truss Readability (151_door, 147_ground, 86_steps):
 *    - Preserves R67 forward towers (+4.28m) & 5-oculus roof beams (+4.90m) ahead of recessed canopy!
 *    - Cuts colliding old vestibule glass/grey mullions/side frames (R44_Pane/Transom/Silver/Alloy/Seam,
 *      R22Web_R17_Steel, Batch_Mat_V20_PortalDoorGlass_0, Batch_Mat_V20_RedLEDBezel_0 in Y[53.35,54.68], Z[4.18,7.08]),
 *      preserving R44_Screen, R44_Lettering LED, and grand stair handrails (Y >= 55.2).
 *    - Installs crisp 02_023 6-door stainless-framed vestibule + warm recessed backdrop + flanking framed side windows,
 *      and replaces R67_LibNorth_SpaceTruss with 100% open tubular R68_LibNorth_OpenSpaceTruss (zero white fascia bar).
 * 2. Last Dormitory Road-Blocking Lamp at (943.97, 89.58) (lamp67/153..155):
 *    - Cuts the missed R41 batched V18 pole & frosted bell head at X=943.97, Y=89.58 (before static merge!).
 * 3. Weapon Plaza (143_line, 144_junction, 137_corner, 140_south, 141_cross, 135_road):
 *    - Replaces perpendicular pads/railings/plaques/tanks with aligned E-W R68_WP_Aligned*, shifts west tank
 *      (+3.2m east to -210.8) fully onto plaza slab off grass verge, trims south corridor tongue strictly inside
 *      the triangular plaza curb (R68_WP_TrimmedCorridor), and removes crude crossed-card Z3R2_WP_TreePitTree_0..7.
 * 4. East Gate to Metro Line 10 Exit C (IMG_8658 / IMG_8659; 103_lane, 121_lane, 122_lane, 117_bus):
 *    - Moves Changqing gantry west tower & hazard pier out of bike lane X[1276,1279.94] onto median planter X=1280.84.
 *    - Shifts west-side Z7R1_Changqing_RigidLamps_* poles (Y=234,302,370,404) from X=1278.9 onto median planter X=1280.85.
 *    - Cuts orphaned R50_Ivory white trunk stumps in median soil beds (keeping Exit C canopy & opposite Z7F_Metro10 untouched!).
 */
export function installR68(root, patch) {
  const required = [
    'R68_LibNorth_DoorFrames',
    'R68_LibNorth_DoorGlass',
    'R68_LibNorth_OpenSpaceTruss',
    'R68_WP_AlignedPads',
    'R68_WP_AlignedRailings',
    'R68_WP_AlignedTanksHull',
    'R68_WP_TrimmedCorridor',
    'R68_Changqing_GantryClearTruss',
    'R68_Changqing_GantryClearHazard',
  ];
  if (root.userData.r68 || !required.every((n) => patch.getObjectByName(n)?.isMesh)) return;
  root.updateMatrixWorld(true);

  const exactDrop = new Set([
    // Library North superseded truss & overlapping door panes
    'R67_LibNorth_SpaceTruss',
    'R44_Pane',
    'R44_Transom',
    'V20_LibNorth_DoorGlass',
    // Weapon Plaza superseded perpendicular pads, railings, plaques, tanks, protruding corridor & crossed-card trees
    'R57_WP_ExhibitsPads',
    'R60_WP_ExhibitRailings',
    'R57_WP_WarningSigns',
    'R61_WP_RefinedTanksHull',
    'R61_WP_RefinedTanksTracks',
    'R60_WP_CenterCorridor',
    'TreePit_08',
    'TreeSoil_08',
    // Changqing bike-lane-blocking gantry tower & hazard pier
    'R61_Changqing_GantryTrussAndRails',
    'R61_Changqing_ClearanceHazard',
  ]);
  for (let k = 0; k < 10; k++) exactDrop.add(`Z3R2_WP_TreePitTree_${k}`);

  const toDrop = [];
  root.traverse((o) => {
    const nm = o.name || '';
    if (nm && (exactDrop.has(nm) || nm === 'V11_LampPole_020' || nm === 'V11_LampHead_020')) {
      toDrop.push(o);
    }
  });
  for (const o of toDrop) o.removeFromParent();

  const byName = (nm) => {
    const list = [];
    root.traverse((o) => {
      if (o.isMesh && o.name === nm) list.push(o);
    });
    return list;
  };

  // R58 removed the old 018 and gold stars in Blender, but the web base
  // baked those letters into shared paint batches. Keep the R58 008 skin.
  for (const nm of ['Batch_B04_WhiteSteelPaint_0', 'Batch_B04_StarGold_0']) {
    for (const o of byName(nm)) {
      cutBatchAnyVert(o, (x, y, z) =>
        z > 2.15 && z < 2.98 && Math.hypot(x + 192.14, y + 188.47) < 1.75);
    }
  }

  // 1. Library North Door Vestibule: cut colliding old mullions/glass/frames ONLY in doorway bay
  //    (Y[53.35, 54.68], Z[4.18, 7.08] — keeps R44_Screen/Lettering Z>=7.12 & stair handrails Y>=55.2 intact!)
  for (const nm of [
    'R44_Silver',
    'R44_Alloy',
    'R44_Seam',
    'R22Web_R17_Steel',
    'Batch_Mat_V20_PortalDoorGlass_0',
    'Batch_Mat_V20_RedLEDBezel_0',
    'Batch_Mat_V20_WarmLobbyGlow_0',
    'V20_LibNorth_DoorFrameAndLEDBezel',
  ]) {
    for (const o of byName(nm)) {
      cutBatchAnyVert(o, (x, y, z) => Math.abs(x) <= 10.1 && y >= 53.35 && y <= 54.68 && z >= 4.18 && z <= 7.08);
    }
  }

  // 2. Last Dormitory Road-Blocking Lamp at X=943.97, Y=89.58 (missed by R67 X>=970 lower bound!)
  //    Tightly scoped to X[941.5, 946.5], Y[87.5, 91.2] so ZERO valid plaza/sidewalk lamps are touched!
  for (const nm of ['Batch_V18_LampFrostedGlow_0', 'Batch_V18_LampPoleCleanWhite_0']) {
    for (const o of byName(nm)) {
      cutBatchAnyVert(o, (x, y, z) => x >= 941.5 && x <= 946.5 && y >= 87.5 && y <= 91.2 && z >= -0.2 && z <= 8.0);
    }
  }

  // 3. East Gate -> Metro C: shift west-side Changqing RigidLamps at Y=234, 302, 370, 404 out of bike lane (+1.95m -> median planter X=1280.85)
  for (const nm of [
    'Z7R1_Changqing_RigidLamps_Bases',
    'Z7R1_Changqing_RigidLamps_PolesArms',
    'Z7R1_Changqing_RigidLamps_Heads',
    'Batch_Z7R1_ConcreteCurb_0',
    'Batch_Z7R1_GalvSteel_0',
    'Batch_Z7R1_LampHeadDark_0',
  ]) {
    for (const o of byName(nm)) {
      reshape(o, (x, y, z) => (
        x >= 1276.5 && x <= 1280.2 && y >= 220.0 && y <= 415.0 && z <= 10.5
          ? [x + 1.95, y, z]
          : null
      ));
    }
  }

  // 4. Cut orphaned white trunk stumps from R50_Ivory inside median soil beds (X[1280.1, 1281.5], Y[228, 415], Z<=2.0)
  //    leaving Exit C architectural fascia (X < 1276) & blue locker cap (X=1271.8) 100% untouched!
  for (const o of byName('R50_Ivory')) {
    cutBatchAnyVert(o, (x, y, z) => x >= 1280.1 && x <= 1281.5 && y >= 228.0 && y <= 415.0 && z >= 0.0 && z <= 2.0);
  }

  // 5. Configure R68 patch materials cleanly
  patch.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      if (m.map) {
        m.map.colorSpace = THREE.SRGBColorSpace;
        m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
        m.map.anisotropy = 8;
      }
      if ((m.name || '').startsWith('R68_') || (m.name || '').startsWith('R61_')) {
        m.userData.campusFinish = true;
      }
    }
  });

  root.add(patch);
  root.userData.r68 = true;
}

export function r68SurfaceFinish(m) {
  if (!m || m.userData.r68Surf) return;
  const mn = m.name || '';
  if (!mn.startsWith('R68_')) return;
  m.userData.r68Surf = true;
  m.userData.campusFinish = true;
  m.userData.lockEnvMap = true;

  if (mn === 'R68_LibDoor_StainlessFrame') {
    m.color.setRGB(0.68, 0.70, 0.74);
    m.roughness = 0.28;
    m.metalness = 0.78;
    m.envMapIntensity = 0.85;
  } else if (mn === 'R68_LibDoor_ClearDarkGlass') {
    m.color.setRGB(0.05, 0.09, 0.14);
    m.roughness = 0.10;
    m.metalness = 0.20;
    m.envMapIntensity = 1.25;
  } else if (mn === 'R68_LibDoor_WarmInterior') {
    m.color.setRGB(0.32, 0.27, 0.20);
    m.roughness = 0.82;
    m.envMapIntensity = 0.18;
  } else if (mn === 'R68_Lib_SpaceFrameSteel') {
    m.color.setRGB(0.75, 0.77, 0.80);
    m.roughness = 0.34;
    m.metalness = 0.30;
    m.envMapIntensity = 0.55;
  } else if (mn === 'R68_WP_BrushedStainless') {
    m.color.setRGB(0.54, 0.56, 0.59);
    m.roughness = 0.26;
    m.metalness = 0.86;
    m.envMapIntensity = 1.15;
  } else if (mn === 'R68_WP_TankOlive') {
    m.color.setRGB(0.17, 0.21, 0.13);
    m.roughness = 0.60;
    m.metalness = 0.20;
    m.envMapIntensity = 0.30;
  } else if (mn === 'R68_WP_TankTracks') {
    m.color.setRGB(0.09, 0.09, 0.085);
    m.roughness = 0.72;
    m.metalness = 0.52;
    m.envMapIntensity = 0.35;
  } else if (mn === 'R68_WP_ConcretePad' || mn === 'R68_WP_CorridorPaving') {
    m.roughness = 0.84;
    m.envMapIntensity = 0.22;
  } else {
    m.envMapIntensity = 0.26;
  }
  m.needsUpdate = true;
}

export function clearR68Trees(flora) {
  if (!flora || typeof flora !== 'object') return;

  // The seven R57 grid points are exact. Leave adjacent plants and other species alone.
  if (Array.isArray(flora.ginkgo)) {
    for (const tree of flora.ginkgo) {
      if (!Array.isArray(tree) || tree.length < 6) continue;
      const move = r68Flora.move_pts_blender.find(({ from }) =>
        tree[0] === from[0] && tree[2] === -from[1]);
      if (move) {
        tree[0] = move.to[0];
        tree[2] = -move.to[1];
      }
    }
  }

  // 2. Add living trees for Weapon Plaza tree pits & Changqing East Gate -> Metro C median + campus strip!
  const adds = Array.isArray(r68Flora.add_trees_blender) ? r68Flora.add_trees_blender : [];
  for (const t of adds) {
    const sp = t.type || 'elm';
    if (!Array.isArray(flora[sp])) flora[sp] = [];
    const tx = +t.x;
    const tz = -t.y;
    if (!flora[sp].some(([x, , z]) => Math.hypot(x - tx, z - tz) < 1.2)) {
      flora[sp].push([tx, 0, tz, +t.r || 2.2, +t.h || 7.6, +t.rot || 0]);
    }
  }

  // 3. Add rounded evergreen shrubs & living median hedges along East Gate -> Metro C (IMG_8658 48s & IMG_8659 25.7s/43s/48s!)
  const shrubs = Array.isArray(r68Flora.add_shrubs_blender) ? r68Flora.add_shrubs_blender : [];
  if (shrubs.length) {
    if (!Array.isArray(flora.ball_shrub)) flora.ball_shrub = [];
    for (let i = 0; i < shrubs.length; i++) {
      const [sx, sy, sr, sh] = shrubs[i];
      const tz = -sy;
      if (!flora.ball_shrub.some(([x, , z]) => Math.hypot(x - sx, z - tz) < 0.8)) {
        flora.ball_shrub.push([sx, 0.16, tz, sr, sh, +((i * 1.37) % 6.28).toFixed(2)]);
      }
    }
  }
}
