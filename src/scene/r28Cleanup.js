/**
 * R28 全校建筑独立地面清理与屋顶/广场深度冲突（Z-fighting）修复
 * - 彻底移除各单栋建筑建模时自带的突兀矩形地面/垫板，保留全校统一草坪、道路、人行道、水系与核心广场
 * - 为共面屋顶与广场条纹施加精确厘米级高度分离（兼容 logarithmicDepthBuffer）
 */

export const R28_REMOVED_NODES = [
  'R13_A10_SouthPavedPlaza',
  'Batch_B21_PlazaMidGray_0',
  'Z1_SunkenPlaza_Base',
  'Z1R2_B10_B11_Apron',
  'B11_EastEntryPlaza',
  'V11_Yifan_PerimeterPlaza',
  'SYLU_FangZhen_FanPlaza',
  'Z3_CornerPlaza_Paving',
  'R12_CZ5_Plaza',
  'R13_A16_ApproachPath',
  'Z4_B16_CleanEntranceWalks',
  'V18_B28_CommercialPromenade',
  'Batch_Z6_B31_CourtyardGranite_0',
  'Batch_Z1R2_ConfuciusPlazaPaver2K_0',
  'Batch_MatV11_WalkwayStone_0',
  'PH_Apron',
  'SUB_Apron',
  'EG_Pad',
  'R13_A34_YardApron',
  'V7_Z5_NorthActivityClearing',
  'V19_N4_BusDepotPad',
  'Z7R1_SG_UnifiedAsphaltApron',
];

// 仅移除多材质组合节点中的地面垫板材质，保留建筑/凉亭主体
export const R28_REMOVED_MATERIALS = [
  'MatZ4_PavApron',
];

export const R28_Y_OFFSETS = {
  // 1. 屋顶共面闪烁修复（消除与下层结构共面导致的 Z-fighting）
  Batch_B21_RoofWaterproofDark_0: 0.04,   // 新二食堂 B21 (Y=9.17m 三层共面)
  B09_UnifiedRoofDeck: 0.04,              // 科学会堂 B09 (Y=11.30m 共面)
  Batch_B20_InnerFlatRoof_0: 0.03,        // 利合宾馆 B20 (Y=24.45m 共面)
  Batch_B22_LabBitumenRoof_0: 0.05,       // 13号实验室 B22 (Y=8.67~8.70m 冲突)

  // 2. 广场条纹共面修复
  Batch_B27_PlazaPinkStripe_0: 0.015,     // 一食堂广场粉色条纹 (Y=0.15m 共面)

  // 3. 移除铺装后的小品贴地微调
  Z3_CornerPlaza_Stools: -0.14,
};

export const R28_BATCH_BOX_CUTS = [
  // 理学院 (B10) 门前合并在 Batch_Mat_V20_PinkBrickSW_0 中的大片独立铺装广场（28 个三角面）
  { name: 'Batch_Mat_V20_PinkBrickSW_0', minX: -145, maxX: -10, minZ: -286, maxZ: -203 },
];

function cutTrianglesInBox(mesh, { minX, maxX, minZ, maxZ }) {
  const geo = mesh?.geometry;
  if (!geo?.index) return 0;
  const pos = geo.getAttribute('position');
  const idx = geo.index.array;
  const kept = [];
  let removedTris = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3;
    const cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
    if (cx >= minX && cx <= maxX && cz >= minZ && cz <= maxZ) {
      removedTris++;
      continue;
    }
    kept.push(a, b, c);
  }
  if (removedTris > 0) geo.setIndex(kept);
  return removedTris;
}

export function applyR28Cleanup(root) {
  let removed = 0;
  let adjusted = 0;
  let cutTris = 0;
  const removedMats = new Set(R28_REMOVED_MATERIALS);

  for (const name of R28_REMOVED_NODES) {
    const obj = root.getObjectByName(name);
    if (obj) {
      obj.removeFromParent();
      removed++;
    }
  }

  for (const cut of R28_BATCH_BOX_CUTS) {
    const mesh = root.getObjectByName(cut.name);
    if (mesh?.isMesh) cutTris += cutTrianglesInBox(mesh, cut);
  }

  const toRemove = [];
  root.traverse((obj) => {
    if (obj.isMesh && obj.material && !Array.isArray(obj.material) && removedMats.has(obj.material.name)) {
      toRemove.push(obj);
      return;
    }
    if (!obj.name) return;
    const dy = R28_Y_OFFSETS[obj.name];
    if (typeof dy === 'number' && dy !== 0) {
      obj.position.y += dy;
      adjusted++;
    }
  });

  for (const obj of toRemove) {
    obj.removeFromParent();
    removed++;
  }

  return { removed, adjusted, cutTris };
}
