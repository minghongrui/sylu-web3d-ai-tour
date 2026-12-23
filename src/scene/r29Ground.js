import { MeshStandardMaterial } from 'three';

// These source batches include objects outside the edited districts. Swap
// complete world-space batches, preserving their other lots and sidewalks.
export const R29_BATCHES = [
  'V15_FenceStone', 'Z7R1_ConcreteCurb', 'Z7R1_CreamGranite', 'Z7R1_GalvSteel',
  'Z7R1_LampHeadDark', 'Z7R1_RoadsideGrass', 'Z7R1_WroughtIronBlack',
  'SYLU_Asphalt_World', 'V18_CurbGranite', 'V25_DarkAsphalt',
  'MatV3_SidewalkBrick', 'V18_LightGraniteTile', 'Mat_V20_PinkBrickSW',
  'B21_PlazaLightStone', 'Mat_V20_CurbGranite', 'Mat_V22_OctLightGranite',
];
export const R29_RETIRED = [
  'Batch_V25_PinkSidewalk_0', 'V25_Phase5_SidewalkInlays',
  'Batch_R13_B27_PinkGreyPlaza_0', 'Batch_B27_PlazaPinkStripe_0',
  'Batch_MatV11_BikeCluster_0', 'V22_B10_ForecourtPlanterSoil',
  'R2_C04_PlazaTreePits', 'Batch_MatV11_TrimmedHedge_0',
];

export function installR29Ground(root, roads, detail) {
  const swaps = R29_BATCHES.map(name => {
    const base = root.getObjectByName('Batch_' + name + '_0');
    const mesh = roads.getObjectByName('R29Web_' + name);
    if (!base?.isMesh || !mesh?.isMesh || !mesh.geometry.getAttribute('uv')) {
      throw new Error('R29 road mismatch ' + name);
    }
    return [base, mesh.geometry];
  });
  for (const name of ['Z7R1_Baitabao_RiverWater', 'Z7R1_Fumin_BikeLane', 'R5_UrbanCourtyards']) {
    const base = root.getObjectByName(name);
    const patch = roads.getObjectByName('R29Web_' + name);
    if (!base?.isMesh || !patch?.isMesh) throw new Error('West boundary mismatch ' + name);
    swaps.push([base, patch.geometry]);
  }
  // R28 removed the entire grey plaza batch. Only the two planter rims return.
  const rims = roads.getObjectByName('R29Web_B21_PlazaMidGray');
  if (!rims?.isMesh) throw new Error('R29 missing planter rims');
  for (const name of ['Walk', 'Turf', 'Plaza', 'Stripe', 'Mark', 'Hedge', 'Rim',
    'Cap', 'Enamel', 'Louvers', 'Steel', 'Rose']) {
    if (!detail.getObjectByName('R29Web_R29_' + name)?.isMesh) {
      throw new Error('R29 incomplete detail layer ' + name);
    }
  }
  // The original residence pack still contains sidewalks for the removed rear road.
  const walk = roads.getObjectByName('R29Web_R29_Walk');
  if (!walk?.isMesh) throw new Error('R36 missing sidewalk replacement');
  detail.getObjectByName('R29Web_R29_Walk').geometry = walk.geometry;
  for (const [base, geometry] of swaps) base.geometry = geometry;
  for (const name of R29_RETIRED) root.getObjectByName(name)?.removeFromParent();
  rims.material = new MeshStandardMaterial({color: 0xa49e97, roughness: .82});
  root.add(rims, detail);
  root.userData.r29Ground = true;
}
