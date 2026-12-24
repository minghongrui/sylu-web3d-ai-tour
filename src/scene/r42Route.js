import { MeshStandardMaterial, Vector3 } from 'three';
import { material as pavingMaterial } from './r33Paving.js';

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
    replacement.removeFromParent();
  }
  find(root, 'R29Web_R29_Stripe').material = finish(0x838689);
  hood.material = finish(0x353b41);
  poster.material = finish(0xe8eae8);
  root.add(patch);
  root.userData.route42 = true;
}
