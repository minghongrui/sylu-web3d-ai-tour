// R40 uses full material batches so off-campus balconies and hospital markings survive.
export function installPerimeter(root, patch) {
  if (root.userData.perimeter40) return;
  const building = root.getObjectByName('Z1_NorthGate_EastBldg');
  if (!building) throw new Error('North gate block missing');
  const replacements = [
    ['V27_WhiteLine', 'Batch_SYLU_MARK_V27_WhiteLine_0'],
    ['V27_YellowLine', 'Batch_SYLU_MARK_V27_YellowLine_0'],
    ['R13_Hosp_RoadLine', 'Batch_SYLU_MARK_R13_Hosp_RoadLine_0'],
    ['Z7R1_WhiteGuardrail', 'Batch_Z7R1_WhiteGuardrail_0'],
    ['PhaseA_Nanping_CleanSidewalks', 'PhaseA_Nanping_CleanSidewalks'],
  ].map(([key, name]) => {
    const target = root.getObjectByName(name);
    const geometry = patch.getObjectByName('R29Web_' + key)?.geometry;
    if (!target?.isMesh || !geometry?.getAttribute('position')) throw new Error('Perimeter mismatch ' + key);
    return [target, geometry];
  });
  for (const [target, geometry] of replacements) target.geometry = geometry;
  // Blender -Y maps to +Z in Three.
  building.position.z += 9.75;
  root.userData.perimeter40 = true;
}
