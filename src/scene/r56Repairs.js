import { Vector3 } from 'three';
import { editBatch } from './r46Boundary.js';
import { reshape } from './r52Landmarks.js';

// Shared B15 deletion boxes (Blender world coords: x0, x1, y0, y1, z0, z1) matching R56/b15_fix.py
const B15_WIN_DEL_BOXES = [
  [-29.9, -28.9, -178.2, -174.8, 1.3, 16.5],
  [-39.0, -35.4, -142.3, -141.2, 1.3, 16.5],
  [-39.0, -35.4, -120.9, -119.8, 1.3, 16.5],
  [-28.6, -27.5, -132.8, -129.3, 1.3, 16.5],
  [-43.2, -31.8, -168.2, -167.0, 1.3, 16.5],
  [-61.5, -46.8, -168.2, -167.0, 1.3, 12.6],
  [-90.2, -86.6, -168.2, -167.0, 1.3, 16.5],
  [-33.5, -32.4, -237.0, -233.6, 1.3, 16.5],
  [-41.4, -38.0, -237.7, -236.6, 1.3, 16.5],
];

const inBoxes = (boxes) => (x, y, z) =>
  boxes.some(([x0, x1, y0, y1, z0, z1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1);

const inOldFuminOrFakeWest = (x, y) => {
  if (x <= -456.0 && y >= -362.0 && y <= -331.0) return true;
  if (x <= -501.0 && y <= -353.0) return true;
  if (x >= -532.5 && x <= -501.0 && y <= 461.5 && y >= -365.0) return true;
  if (x >= -533.0 && x <= -488.0 && y >= -26.0 && y <= 265.0) return true;
  return false;
};

// Polyline of real-curve Fumin South St -> Taoxian Ave (Three.js XZ = Blender X, -Y) for zero-tree road clearance
const FUMIN_CORRIDOR_XZ = [
  [-1040.9, -471.2], [-910.0, -385.0], [-791.3, -308.0], [-672.4, -234.8], [-628.0, -194.0],
  [-608.1, -155.0], [-603.5, -92.0], [-603.0, -25.0], [-601.5, 29.0], [-597.2, 79.3],
  [-565.0, 180.0], [-507.8, 277.5], [-456.7, 363.1], [-386.1, 467.1], [-356.6, 561.6], [-332.5, 650.7],
];

function distToPolylineXZ(px, pz, pts) {
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const dx = bx - ax, dz = bz - az;
    const l2 = dx * dx + dz * dz;
    const t = l2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
    const d = Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
    if (d < best) best = d;
  }
  return best;
}

// Three.js (x, z) coordinates of 41 trees cleared in R56/build.py (river corridor + new curved Fumin + Wenlanyuan pads)
const R56_CLEARED_TREES_XZ = [
  [-112.87, 552.98], [-108.69, 563.63], [-115.52, 529.42], [19.63, 657.54], [53.64, 683.08],
  [-463.9, 358.63], [-447.41, 358.41], [-482.15, 335.59], [-501.1, 317.33], [-496.41, 313.53],
  [-496.82, 301.94], [-496.82, 291.01], [-499.78, 284.88], [-497.2, 279.48], [-496.81, 268.94],
  [-535.02, 257.06], [-542.0, 227.98], [-535.08, 218.78], [-546.49, 213.48], [-535.02, 206.96],
  [-546.59, 203.53], [-545.99, 193.24], [-546.51, 183.52], [-613.54, 44.81], [-614.29, -10.51],
  [-587.42, 109.91], [-590.44, -8.35], [-568.68, 154.28], [-484.04, 297.96], [-489.54, 285.41],
  [-366.18, 525.78], [-364.2, 535.96], [-376.01, 545.54], [-375.27, 539.22], [-359.14, 522.1],
  [-380.57, 482.75], [-352.86, 536.59], [-388.04, 461.54], [-365.68, 479.72], [-392.33, 474.68],
  [-391.33, 485.63],
];

const SKYLINE_HEX = {
  WarmBeige: 0xbaac99,
  CreamWhite: 0xc6c3b9,
  Terracotta: 0xad8671,
  CoolGrey: 0x99a3ac,
};

export function installR56(root, patch) {
  const required = [
    'R56_B15_WinGlass', 'R56_B15_WinFrame', 'R56_B15_PlinthCap', 'R56_B15_StairBrick',
    'R56_River', 'R56_Bank',
    'R56_G1501_ExtDeck', 'R56_G1501_ExtConcrete', 'R56_G1501_ExtSoundWall', 'R56_G1501_ExtDashes',
    'R56_West_Asphalt', 'R56_West_BlueBridgeRail', 'R56_WLY_CreamWall', 'R56_WLY_RedBrick',
    'R5_UrbanSkyline_0', 'R5_UrbanSkyline_1', 'R5_UrbanSkyline_2', 'R5_UrbanSkyline_3',
  ];
  if (root.userData.r56 || !required.every((n) => patch.getObjectByName(n)?.isMesh)) return;
  root.updateMatrixWorld(true);
  const get = (n) => root.getObjectByName(n);

  // 1. #95 (Z12-006): Remove entire obsolete South-1 Gate pylons (both west and leftover east pylon)
  get('V27_South1Gate_GranitePylons')?.removeFromParent();

  // 2. #101 (Z13-003): Restore Yifan Pavilion beam fascia R22_Zinc to real-photo deep charcoal stone
  const yifanBeam = get('R22Web_R22_Zinc');
  if (yifanBeam?.isMesh && yifanBeam.material) {
    const m = yifanBeam.material.clone();
    m.map = null;
    m.color.setRGB(0.135, 0.122, 0.112);
    m.roughness = 0.78;
    m.metalness = 0.0;
    m.userData.campusFinish = true;
    yifanBeam.material = m;
  }

  // 3. #107 (Z14-002): Reposition Comprehensive Service Center title cleanly into upper parapet (Z=[8.47, 9.15])
  const b28Sign = get('R27Web_Z6_B28_TitleCharcoal');
  if (b28Sign?.isMesh) {
    reshape(b28Sign, (x, y, z) => {
      const t = (z - 7.964) / (8.909 - 7.964);
      return [x, y, 8.47 + t * 0.68];
    });
    if (b28Sign.material) {
      const m = b28Sign.material.clone();
      m.map = null;
      m.color.setRGB(0.045, 0.045, 0.050);
      m.roughness = 0.65;
      m.userData.campusFinish = true;
      b28Sign.material = m;
    }
  }

  // 4. #7 (Z07-003): B15 plinth height (0.65 -> 1.15m), window cuts, recessed SE penthouse removal
  reshape(get('Batch_B15_RusticatedGranite_0'), (x, y, z) => (z > 0.55 && z < 0.75 ? [x, y, 1.15] : null));
  const winHit = inBoxes(B15_WIN_DEL_BOXES);
  for (const nm of ['Batch_B15_WindowGlass_0', 'Batch_B15_WhiteWinFrame_0', 'Batch_B15_InteriorDark_0', 'Batch_B15_StoneCoping_0']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, winHit);
  }
  const sePentHit = (x, y, z) => x >= -42.4 && x <= -36.0 && y >= -231.8 && y <= -226.4 && z >= 16.8 && z <= 19.8;
  for (const nm of ['Batch_B15_CharcoalSplitBrick_0', 'Batch_B15_StoneCoping_0']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, sePentHit);
  }

  // 5. #25 (Z22-003): Replace R55 river/bank, weld cleanly along tilted Z7R1 ring plane at (-137.491, -515.638), shift G1501 pier out of river
  get('R55_River')?.removeFromParent();
  get('R55_Bank')?.removeFromParent();
  const belowWeld = (x, y) => (y + 515.638) - 0.2488 * (x + 137.491) < 0.35;
  const rw = get('Z7R1_Baitabao_RiverWater');
  if (rw?.isMesh) editBatch(rw, belowWeld);
  const rb = get('Batch_Z7R1_RoadsideGrass_0');
  if (rb?.isMesh) editBatch(rb, (x, y) => belowWeld(x, y) && x > -185 && x < -75);

  const g1501Piers = get('PhaseA_G1501_BridgePiers');
  if (g1501Piers?.isMesh) {
    reshape(g1501Piers, (x, y, z) =>
      x > -172 && x < -158 && y > -455 && y < -425 ? [x - 22.922, y - 7.114, z] : null
    );
  }

  // 6. #23 (Z19-003) + #21 (Z18-004) + #20 (Z18-001): Remove misplaced BrownTower, old straight Fumin props & fake bars
  get('Z7R1_Fumin_BrownTower_Body')?.removeFromParent();
  get('Z7R1_Fumin_BikeLane')?.removeFromParent();
  const inBrownTower = (x, y) => x >= -592.0 && x <= -553.0 && y >= -143.0 && y <= -84.0;
  for (const nm of ['Batch_Z7R1_ResWhiteWall_0', 'Batch_Z7R1_ArchGlassDark_0', 'Batch_Z7R1_WhiteGuardrail_0']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, inBrownTower);
  }

  // Clear old straight X=-519 Fumin props & concrete river bridge (preserving Huiquan y>460 & campus x>-500.5)
  const inStraightFuminProps = (x, y) => x >= -545.0 && x <= -500.5 && y >= -355.0 && y <= 459.0;
  for (const nm of [
    'Batch_Z7R1_ConcreteCurb_0', 'Batch_Z7R1_RoadsideGrass_0', 'Batch_Z7R1_WhiteGuardrail_0',
    'Batch_Z7R1_GalvSteel_0', 'Batch_Z7R1_LampHeadDark_0', 'Batch_Z7R1_CreamGranite_0',
    'Batch_Z7R1_CarBlack_0', 'Batch_Z7R1_CarSilver_0', 'Batch_Z7R1_CarWhite_0',
    'Batch_Z7R1_CarDarkBlue_0', 'Batch_Z7R1_BusWhite_0', 'Batch_Z7R1_BusBlue_0',
    'Batch_Z7R1_CarDarkGlass_0', 'Batch_Z7R1_TireRubber_0', 'Batch_Z7R1_CarHeadlight_0',
    'Batch_Z7R1_CarTaillight_0', 'Batch_SYLU_MARK_V27_YellowLine_0', 'Batch_SYLU_MARK_V27_WhiteLine_0',
  ]) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, inStraightFuminProps);
  }
  // Fake crosswalks + old sidewalks/curbs/markings cutting across BOTH new intersections
  const inShuangxinJct = (x, y) => x >= -621.0 && x <= -582.0 && y >= -44.0 && y <= -15.0;
  const inNanpingStub = (x, y) => x <= -438.0 && y >= -360.0 && y <= -330.0;

  const whitePaint = get('Batch_SYLU_MARK_MatV3_RoadPaintWhite_0');
  if (whitePaint?.isMesh) {
    editBatch(whitePaint, (x, y) =>
      inShuangxinJct(x, y) || inNanpingStub(x, y) ||
      (x <= -436.0 && y >= -360.0 && y <= -327.0) ||
      (x >= -501 && x <= -497 && y >= 327 && y <= 337)
    );
  }
  const nanpingYel = get('Batch_SYLU_MARK_V27_YellowLine_0');
  if (nanpingYel?.isMesh) editBatch(nanpingYel, (x, y) => inShuangxinJct(x, y) || inNanpingStub(x, y));

  // Cut Shuangxin x Fumin sidewalks/curbs, and clamp Nanping West long quads (X=-502..-13.86) cleanly at east curb X=-442!
  const nanpingSW = get('PhaseA_Nanping_CleanSidewalks');
  if (nanpingSW?.isMesh) {
    editBatch(nanpingSW, inShuangxinJct);
    reshape(nanpingSW, (x, y, z) => (x >= -505.0 && x < -442.0 && y >= -357.0 && y <= -333.0 ? [-442.0, y, z] : null));
  }
  const roadCurbs = get('Batch_V18_CurbGranite_0');
  if (roadCurbs?.isMesh) {
    editBatch(roadCurbs, inShuangxinJct);
    reshape(roadCurbs, (x, y, z) => (x >= -505.0 && x < -442.0 && y >= -357.0 && y <= -333.0 ? [-442.0, y, z] : null));
  }

  // Cut fake west Nanping bar, fake bare south bar, and straight X=-519 strip from L1/L2/L5 road batches
  for (const nm of ['Batch_SYLU_Asphalt_World_0', 'Batch_V25_DarkAsphalt_0', 'Batch_V18_CurbGranite_0']) {
    const o = get(nm);
    if (o?.isMesh) editBatch(o, inOldFuminOrFakeWest);
  }

  // Reposition & tangent-align V27_OuterRingCar_006..008 onto exact lane centers (+/-5.4m from centerline)
  const carPlacements = [
    ['V27_OuterRingCar_006', -523.5, 180.005, -610.78, 178.394, 0.48275],
    ['V27_OuterRingCar_007', -514.5, 224.995, -598.855, 117.154, 0.03368],
    ['V27_OuterRingCar_008', -514.5, -228.005, -542.172, -232.538, 0.55473],
  ];
  for (const [cname, ox, oy, dx, dy, yaw] of carPlacements) {
    const co = get(cname);
    if (!co) continue;
    const ca = Math.cos(yaw), sa = Math.sin(yaw);
    co.traverse((m) => {
      if (m.isMesh) {
        reshape(m, (x, y, z) => {
          const rx = x - ox, ry = y - oy;
          return [dx + rx * ca - ry * sa, dy + rx * sa + ry * ca, z];
        });
      }
    });
  }

  // 7. #136 (Z19-004): Replace R55's phase-corrupted R5_UrbanSkyline_0..3 with pristine R56 connected-component versions
  for (let i = 0; i < 4; i++) {
    get('R5_UrbanSkyline_' + i)?.removeFromParent();
  }

  // 8. Harmonize materials on R56 patch meshes so they seamlessly inherit CampusScene water, lawn, road & skyline shaders
  const existingAsphalt = get('Batch_SYLU_Asphalt_World_0')?.material;
  const existingConcrete = get('Batch_MatCity_Concrete_0')?.material;
  const existingSoundWall = get('Z5_G1501_SoundWall')?.material;

  patch.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    if (o.name === 'R56_River') {
      o.material.name = 'Z7R1_BaitabaoWater';
    } else if (o.name === 'R56_Bank') {
      o.material.name = 'Z7R1_RoadsideGrass';
    } else if ((o.name === 'R56_G1501_ExtDeck' || o.name === 'R56_West_Asphalt') && existingAsphalt) {
      o.material = existingAsphalt;
    } else if (o.name === 'R56_G1501_ExtConcrete' && existingConcrete) {
      o.material = existingConcrete;
    } else if (o.name === 'R56_G1501_ExtSoundWall' && existingSoundWall) {
      o.material = existingSoundWall;
    } else if (o.material.name.startsWith('PH9_HunnanCity_')) {
      o.material.map = null;
      o.material.emissive?.setHex(0);
      o.material.color.setHex(SKYLINE_HEX[o.material.name.split('_').pop()] ?? 0xb2b2ab);
      o.material.metalness = 0;
      o.material.roughness = 0.91;
      o.material.userData.campusFinish = true;
    }
  });

  root.add(patch);
  root.userData.r56 = true;
}

export function clearR56Trees(flora) {
  for (const key of Object.keys(flora)) {
    const arr = flora[key];
    if (!Array.isArray(arr)) continue;
    flora[key] = arr.filter(([x, , z]) => {
      if (R56_CLEARED_TREES_XZ.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 2.5)) return false;
      if (x < -290 && z > -500 && z < 680 && distToPolylineXZ(x, z, FUMIN_CORRIDOR_XZ) < 16.5) return false;
      return true;
    });
  }
}

/**
 * Procedural world-space architectural shaders for Materials College (B15):
 * - B15_CharcoalSplitBrick / B15_SlateSplitBrick: crisp 0.24m x 0.058m running-bond charcoal split-brick masonry
 * - B15_RusticatedGranite: coarse 0.55m x 0.28m staggered blue-grey mushroom granite ashlar (replaces brown pavers)
 * - B15_StepGranite / B15_StoneCoping: clean matte light blue-grey granite (replaces brown pavers)
 * - B15_WeatheredRoof / B15_SWLabRoof: seamless dual-scale weathered bitumen (eliminates 45-deg checkerboard)
 * Marks m.userData.campusFinish = true so finish.json never overwrites calibrated tones.
 */
export function b15Finish(m) {
  if (!m || !m.name || m.userData.b15R56) return;
  const n = m.name;

  if (n === 'B15_CharcoalSplitBrick' || n === 'B15_SlateSplitBrick') {
    m.userData.b15R56 = true;
    m.userData.campusFinish = true;
    m.map = null;
    const isChar = n === 'B15_CharcoalSplitBrick';
    m.color.setRGB(isChar ? 0.102 : 0.082, isChar ? 0.107 : 0.087, isChar ? 0.112 : 0.093);
    m.roughness = isChar ? 0.88 : 0.90;
    m.metalness = 0.0;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 b15WPos;\nvarying vec3 b15WNorm;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          'vec4 b15wp = modelMatrix * vec4(transformed, 1.0);\nb15WPos = b15wp.xyz;\nb15WNorm = normalize(mat3(modelMatrix) * objectNormal);\n#include <project_vertex>'
        );
      shader.fragmentShader =
        `varying vec3 b15WPos;
varying vec3 b15WNorm;
float b15Hash(vec2 p){
  vec3 a = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  a += dot(a, a.yzx + 33.33);
  return fract((a.x + a.y) * a.z);
}
` +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
  float useZ = step(abs(b15WNorm.z), abs(b15WNorm.x));
  float uWall = mix(b15WPos.x, b15WPos.z, useZ);
  float vWall = b15WPos.y;
  float row = floor(vWall / 0.062);
  float stagger = mod(row, 2.0) * 0.125;
  float col = floor((uWall + stagger) / 0.25);
  vec2 cell = vec2(fract((uWall + stagger) / 0.25), fract(vWall / 0.062));
  float fw = length(fwidth(vec2(uWall, vWall)));
  float detailFade = 1.0 - smoothstep(0.012, 0.065, fw);
  float aaX = max(0.04, fw * 2.2);
  float aaY = max(0.08, fw * 5.5);
  float mX = smoothstep(0.04, 0.04 + aaX, cell.x) * smoothstep(0.04, 0.04 + aaX, 1.0 - cell.x);
  float mY = smoothstep(0.11, 0.11 + aaY, cell.y) * smoothstep(0.11, 0.11 + aaY, 1.0 - cell.y);
  float mortar = mX * mY;
  float brickVar = (b15Hash(vec2(col, row)) - 0.5) * 0.36 * detailFade;
  float macroWeather = (b15Hash(floor(b15WPos.xz * 0.18 + floor(b15WPos.y * 0.25))) - 0.5) * 0.10;
  float shade = mix(0.46, 1.0 + brickVar, mix(0.84, mortar, detailFade)) + macroWeather;
  diffuseColor.rgb *= clamp(shade, 0.40, 1.32);`
        );
    };
    m.customProgramCacheKey = () => 'b15Brick56_' + (isChar ? 'c' : 's');
    m.needsUpdate = true;
    return;
  }

  if (n === 'B15_RusticatedGranite') {
    m.userData.b15R56 = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.color.setRGB(0.185, 0.196, 0.208);
    m.roughness = 0.84;
    m.metalness = 0.0;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 b15GPos;\nvarying vec3 b15GNorm;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          'vec4 b15gp = modelMatrix * vec4(transformed, 1.0);\nb15GPos = b15gp.xyz;\nb15GNorm = normalize(mat3(modelMatrix) * objectNormal);\n#include <project_vertex>'
        );
      shader.fragmentShader =
        `varying vec3 b15GPos;
varying vec3 b15GNorm;
float b15GHash(vec2 p){
  vec3 a = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  a += dot(a, a.yzx + 33.33);
  return fract((a.x + a.y) * a.z);
}
` +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
  float useZ = step(abs(b15GNorm.z), abs(b15GNorm.x));
  float u = mix(b15GPos.x, b15GPos.z, useZ);
  float v = b15GPos.y;
  float row = floor(v / 0.285);
  float col = floor((u + mod(row, 2.0) * 0.28) / 0.56);
  vec2 cell = vec2(fract((u + mod(row, 2.0) * 0.28) / 0.56), fract(v / 0.285));
  float joint = smoothstep(0.0, 0.045, cell.x) * smoothstep(0.0, 0.045, 1.0 - cell.x) *
                smoothstep(0.0, 0.08, cell.y) * smoothstep(0.0, 0.08, 1.0 - cell.y);
  float cushion = 0.88 + 0.24 * sin(cell.x * 3.14159) * sin(cell.y * 3.14159);
  float blockVar = (b15GHash(vec2(col, row)) - 0.5) * 0.30;
  float grain = (b15GHash(floor(vec2(u, v) * 28.0)) - 0.5) * 0.14;
  diffuseColor.rgb *= mix(0.32, (cushion + blockVar + grain), joint);`
        );
    };
    m.customProgramCacheKey = () => 'b15Granite56';
    m.needsUpdate = true;
    return;
  }

  if (n === 'B15_StepGranite' || n === 'B15_StoneCoping') {
    m.userData.b15R56 = true;
    m.userData.campusFinish = true;
    m.map = null;
    m.color.setRGB(0.29, 0.302, 0.315);
    m.roughness = 0.70;
    m.metalness = 0.0;
    m.needsUpdate = true;
    return;
  }

  if (n === 'B15_WeatheredRoof' || n === 'B15_SWLabRoof') {
    m.userData.b15R56 = true;
    m.userData.campusFinish = true;
    m.map = null;
    const isSw = n === 'B15_SWLabRoof';
    m.color.setRGB(isSw ? 0.10 : 0.092, isSw ? 0.106 : 0.095, isSw ? 0.115 : 0.100);
    m.roughness = isSw ? 0.84 : 0.90;
    m.metalness = 0.0;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec2 b15RXZ;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          'b15RXZ = (modelMatrix * vec4(transformed, 1.0)).xz;\n#include <project_vertex>'
        );
      shader.fragmentShader =
        `varying vec2 b15RXZ;
float b15RHash(vec2 p){
  vec3 a = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  a += dot(a, a.yzx + 33.33);
  return fract((a.x + a.y) * a.z);
}
float b15RNoise(vec2 p){
  vec2 a = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(b15RHash(a), b15RHash(a + vec2(1.0, 0.0)), f.x),
             mix(b15RHash(a + vec2(0.0, 1.0)), b15RHash(a + 1.0), f.x), f.y);
}
` +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
  float m1 = (b15RNoise(b15RXZ * 0.08) - 0.5) * 0.55;
  float m2 = (b15RNoise(b15RXZ * 0.35) - 0.5) * 0.28;
  float m3 = (b15RNoise(b15RXZ * 2.4) - 0.5) * 0.14;
  diffuseColor.rgb *= clamp(1.0 + m1 + m2 + m3, 0.55, 1.65);`
        );
    };
    m.customProgramCacheKey = () => 'b15Roof56_' + (isSw ? 'sw' : 'main');
    m.needsUpdate = true;
  }
}
