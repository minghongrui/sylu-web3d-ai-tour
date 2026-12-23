"""
R28 Blender 母版同步脚本（完整删除各单栋建筑独立地面板 + 消除屋顶闪烁）
用法（在终端运行）：
  /opt/homebrew/bin/blender -b "/Users/mmm/Desktop/项目/沈阳理工大学3D建模/SYLU_3D_Workspace/SYLU_Photoreal_R27_Master.blend" --python "/Users/mmm/Desktop/项目/沈阳理工大学3D建模/SYLU_Web3D_AI_Tour/scripts/build_r28_blender.py"
"""

import bpy
from pathlib import Path

REMOVED_NAMES_OR_MATS = {
    "R13_A10_SouthPavedPlaza",
    "B21_PlazaMidGray",
    "Z1_SunkenPlaza_Base",
    "Z1R2_B10_B11_Apron",
    "B11_EastEntryPlaza",
    "V11_Yifan_PerimeterPlaza",
    "SYLU_FangZhen_FanPlaza",
    "Z3_CornerPlaza_Paving",
    "R12_CZ5_Plaza",
    "R13_A16_ApproachPath",
    "Z4_B16_CleanEntranceWalks",
    "V18_B28_CommercialPromenade",
    "Z6_B31_CourtyardGranite",
    "Z1R2_ConfuciusPlazaPaver2K",
    "MatV11_WalkwayStone",
    "PH_Apron",
    "SUB_Apron",
    "EG_Pad",
    "R13_A34_YardApron",
    "V7_Z5_NorthActivityClearing",
    "V19_N4_BusDepotPad",
    "Z7R1_SG_UnifiedAsphaltApron",
    "MatZ4_PavApron",
}

Z_OFFSETS_BY_OBJ_OR_MAT = {
    "B21_RoofWaterproofDark": 0.04,
    "B09_UnifiedRoofDeck": 0.04,
    "B20_InnerFlatRoof": 0.03,
    "B22_LabBitumenRoof": 0.05,
    "B27_PlazaPinkStripe": 0.015,
    "Z3_CornerPlaza_Stools": -0.14,
}

removed_count = 0
adjusted_count = 0

for obj in bpy.data.objects:
    if obj.type != "MESH" or obj.hide_render:
        continue
    mat_name = obj.active_material.name if obj.active_material else ""
    if obj.name in REMOVED_NAMES_OR_MATS or mat_name in REMOVED_NAMES_OR_MATS:
        obj.hide_viewport = True
        obj.hide_render = True
        removed_count += 1
        continue
    dz = Z_OFFSETS_BY_OBJ_OR_MAT.get(obj.name)
    if dz is None and mat_name:
        dz = Z_OFFSETS_BY_OBJ_OR_MAT.get(mat_name)
    if dz:
        obj.location.z += dz
        adjusted_count += 1

src_path = Path(bpy.data.filepath)
out_path = src_path.with_name("SYLU_Photoreal_R28_Master.blend")
bpy.ops.wm.save_as_mainfile(filepath=str(out_path))
print(f"[R28] Done: hid {removed_count} per-building ground slabs, adjusted {adjusted_count} objects -> {out_path}")
