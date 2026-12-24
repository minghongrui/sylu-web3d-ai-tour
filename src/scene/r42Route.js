import { MeshStandardMaterial, Vector3 } from 'three';
import { material as pavingMaterial } from './r33Paving.js';

// Measured offsets from Blender in campus coordinates, including tyre contact.
const routeMoves = {
  R5_Bk_C02_00: [13.15, 2.2, 0.0093],
  R5_Bk_C02_01: [13.15, 2.2, 0.0158],
  R5_Bk_C02_02: [13.15, 2.2, 0.0148],
  R5_Bk_C02_03: [13.15, 2.2, 0.013],
  R5_Bk_C02_04: [13.15, 2.2, 0.0094],
  R5_Bk_C02_05: [13.15, 2.2, 0.0176],
  R5_Bk_C02_06: [13.15, 2.2, 0.0084],
  R5_Bk_C02_07: [13.15, 2.2, 0.0095],
  R5_Bk_C02_08: [13.15, 2.2, 0.0089],
  R5_Bk_C02_09: [13.15, 2.2, 0.0178],
  R5_Bk_C02_10: [13.15, 2.2, 0.0163],
  R5_Bk_C02_11: [13.15, 2.2, 0.0164],
  R5_Bk_C02_12: [13.15, 2.2, 0.0141],
  R5_Bk_C02_13: [13.15, 2.2, 0.0125],
  R8_StudentLife_05: [31, -2.1, 0.053],
  R8_StudentLife_06: [1.25, 3.3, 0.0554],
  R8_StudentLife_07: [1.6, 0, 0.0555]
};

const finish = color => new MeshStandardMaterial({ color, roughness: .84 });

// Split the shared residence batch in campus space, before the tour rescales it.
export function dormFinish(mesh, color) {
  mesh.updateMatrix();
  const geometry = mesh.geometry;
  const p = geometry.getAttribute('position');
  const index = geometry.index;
  const rest = [], entrance = [], center = new Vector3(), v = new Vector3();
  for (let i = 0; i < (index?.count ?? p.count); i += 3) {
    const a = index ? index.getX(i) : i;
    const b = index ? index.getX(i + 1) : i + 1;
    const c = index ? index.getX(i + 2) : i + 2;
    center.fromBufferAttribute(p, a).add(v.fromBufferAttribute(p, b))
      .add(v.fromBufferAttribute(p, c)).divideScalar(3).applyMatrix4(mesh.matrix);
    const local = center.x > 943 && center.x < 1049 && center.z < -148 && center.z > -177;
    (local ? entrance : rest).push(a, b, c);
  }
  if (!entrance.length) throw new Error('Missing dorm 10 faces in ' + mesh.name);
  return () => {
    geometry.clearGroups();
    geometry.setIndex(rest.concat(entrance));
    geometry.addGroup(0, rest.length, 0);
    geometry.addGroup(rest.length, entrance.length, 1);
    mesh.material = [mesh.material, finish(color)];
  };
}

export function installRoute(root, patch) {
  if (root.userData.route42) return;
  const find = (group, name) => {
    const mesh = group.getObjectByName(name);
    if (!mesh?.isMesh) throw new Error('Missing route mesh ' + name);
    return mesh;
  };
  const layers = ['Turf', 'Hedge', 'Mark', 'Rim', 'Walk', 'Stripe'].map(k => 'R29Web_R29_' + k);
  layers.push('Batch_V18_CurbGranite_0', 'Batch_MatV3_SidewalkBrick_0',
    'Batch_Mat_V20_PinkBrickSW_0', 'Batch_Mat_V22_OctLightGranite_0');
  // R43 uses world-space exports, including fixtures previously translated in glTF.
  const pavement = find(root, 'Batch_SYLU_Asphalt_World_0');
  const infill = 'R13_A07_UndividedAsphalt';
  layers.push(infill, 'Batch_Z2_QinYuanRedBrick_0',
    'Batch_SYLU_MARK_MatV3_RoadPaintWhite_0', 'Batch_SYLU_MARK_Mat_V20_WhiteRoadPaint_0');
  for (const part of ['MedianPillarGlass', 'MedianStonePillars', 'BlackStreetlamps',
    'GroundedBanners', 'RoadSignPost', 'RoadSignFaces']) layers.push('Z2_QinYuan_' + part);
  const bumps = ['SpeedBumpB', 'SpeedBumpY'].map(k => find(root, 'Z2_QinYuan_' + k));
  const moves = Object.entries(routeMoves).map(([name, delta]) => [root.getObjectByName(name), delta]);
  const swaps = layers.map(name => [find(root, name), find(patch, 'Swap42_' + name)]);
  const change = Object.entries({
    wall_cream: 0xf9e9b4, trim_rose: 0xd9bd77, canopy_red: 0xd9bd77, coping_stone: 0xfff3cd
  }).map(([key, color]) => dormFinish(find(root, 'B30_Dorms_' + key), color));
  const hood = find(root, 'V24_NorthBlvd_DisplayGreenHoods');
  const poster = find(root, 'V24_NorthBlvd_DisplayRedPosters');
  find(patch, 'R42_BrickWalk').material = pavingMaterial('RouteBrick');
  find(patch, 'R42_Sidewalk').material = pavingMaterial('Sidewalk');
  for (const apply of change) apply();
  for (const [base, replacement] of swaps) {
    base.geometry = replacement.geometry;
    if (base.name === infill || base.name.startsWith('Z2_QinYuan_')) {
      base.position.set(0, 0, 0);
      base.updateMatrix();
    }
    if (base.name === infill) base.material = pavement.material;
    replacement.removeFromParent();
  }
  for (const [mesh, [dx, dy, dz]] of moves) {
    if (!mesh) continue;
    mesh.position.x += dx;
    mesh.position.z -= dy;
    mesh.position.y += dz;
  }
  for (const bump of bumps) bump.removeFromParent();
  find(root, 'R29Web_R29_Stripe').material = finish(0x838689);
  hood.material = finish(0x353b41);
  poster.material = finish(0xe8eae8);
  root.add(patch);
  root.userData.route42 = true;
}
