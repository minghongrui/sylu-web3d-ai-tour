/**
 * R28 全校地面层级清理与屋顶/广场深度冲突（Z-fighting）修复
 * - 移除遗留的巨型矩形占位板，避免吞没道路与绿地
 * - 统一压低早期高出沥青路面的大块矩形广场/垫板至 Y≈0.04m，保证道路与人行道始终在上层
 * - 为共面屋顶与广场条纹施加精确厘米级高度分离（兼容 logarithmicDepthBuffer）
 */

export const R28_REMOVED_NODES = [
  'R13_A10_SouthPavedPlaza',
];

export const R28_Y_OFFSETS = {
  // 1. 屋顶共面闪烁修复（消除与下层结构共面导致的 Z-fighting）
  Batch_B21_RoofWaterproofDark_0: 0.04,   // 新二食堂 B21 (Y=9.17m 三层共面)
  B09_UnifiedRoofDeck: 0.04,              // 科学会堂 B09 (Y=11.30m 共面)
  Batch_B20_InnerFlatRoof_0: 0.03,        // 利合宾馆 B20 (Y=24.45m 共面)
  Batch_B22_LabBitumenRoof_0: 0.05,       // 13号实验室 B22 (Y=8.67~8.70m 冲突)

  // 2. 广场条纹共面修复
  Batch_B27_PlazaPinkStripe_0: 0.015,     // 一食堂广场粉色条纹 (Y=0.15m 共面)

  // 3. 压低高出沥青路面 (0.05~0.10m) 的早期矩形铺装/垫板，防止切穿或盖住道路
  V11_Yifan_PerimeterPlaza: -0.095,
  Z1R2_B10_B11_Apron: -0.095,
  SYLU_FangZhen_FanPlaza: -0.095,
  Batch_Z1R2_ConfuciusPlazaPaver2K_0: -0.095,
  Batch_MatV11_WalkwayStone_0: -0.095,
  Batch_B08_PlazaPave_0: -0.09,
  Z4_B16_CleanEntranceWalks: -0.085,
  Z4_QinhuEastPavilion: -0.08,
  V18_B28_CommercialPromenade: -0.095,
  PH_Apron: -0.095,
  SUB_Apron: -0.095,
  R13_A16_ApproachPath: -0.075,
  Z3_CornerPlaza_Paving: -0.105,
  Z3_CornerPlaza_Stools: -0.105,          // 同步下移石凳使其紧贴铺装
};

export function applyR28Cleanup(root) {
  let removed = 0;
  let adjusted = 0;

  for (const name of R28_REMOVED_NODES) {
    const obj = root.getObjectByName(name);
    if (obj) {
      obj.removeFromParent();
      removed++;
    }
  }

  root.traverse((obj) => {
    if (!obj.name) return;
    const dy = R28_Y_OFFSETS[obj.name];
    if (typeof dy === 'number' && dy !== 0) {
      obj.position.y += dy;
      adjusted++;
    }
  });

  return { removed, adjusted };
}
