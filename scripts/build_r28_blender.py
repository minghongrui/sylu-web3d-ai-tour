"""
R28 Blender 母版同步脚本
用法（在终端运行）：
  /opt/homebrew/bin/blender -b "/Users/mmm/Desktop/项目/沈阳理工大学3D建模/SYLU_3D_Workspace/SYLU_Photoreal_R27_Master.blend" --python "/Users/mmm/Desktop/项目/沈阳理工大学3D建模/SYLU_Web3D_AI_Tour/scripts/build_r28_blender.py"

功能：
  1. 隐藏/移除覆盖图书馆南侧环路的遗留 R13_A10_SouthPavedPlaza 大平板
  2. 按与 Web3D (src/scene/r28Cleanup.js) 一致的 Z 轴偏移，消除屋顶与广场条纹共面闪烁，并压低高出沥青路面的早期矩形铺装/垫板
  3. 另存为 SYLU_Photoreal_R28_Master.blend
"""

import bpy
from pathlib import Path

REMOVED_OBJECTS = [
    "R13_A10_SouthPavedPlaza",
]

# Blender Z-up 偏移（与 Web3D Y-up 数值一致，单位：米）
Z_OFFSETS_BY_OBJ_OR_MAT = {
    # 屋顶共面闪烁修复
    "B21_RoofWaterproofDark": 0.04,
    "B09_UnifiedRoofDeck": 0.04,
    "B20_InnerFlatRoof": 0.03,
    "B22_LabBitumenRoof": 0.05,
    # 广场条纹共面修复
    "B27_PlazaPinkStripe": 0.015,
    # 压低高出沥青路面的早期矩形铺装/垫板
    "V11_Yifan_PerimeterPlaza": -0.095,
    "Z1R2_B10_B11_Apron": -0.095,
    "SYLU_FangZhen_FanPlaza": -0.095,
    "Z1R2_ConfuciusPlazaPaver2K": -0.095,
    "MatV11_WalkwayStone": -0.095,
    "B08_PlazaPave": -0.09,
    "Z4_B16_CleanEntranceWalks": -0.085,
    "Z4_QinhuEastPavilion": -0.08,
    "V18_B28_CommercialPromenade": -0.095,
    "PH_Apron": -0.095,
    "SUB_Apron": -0.095,
    "R13_A16_ApproachPath": -0.075,
    "Z3_CornerPlaza_Paving": -0.105,
    "Z3_CornerPlaza_Stools": -0.105,
}

removed_count = 0
adjusted_count = 0

for name in REMOVED_OBJECTS:
    obj = bpy.data.objects.get(name)
    if obj:
        obj.hide_viewport = True
        obj.hide_render = True
        removed_count += 1

for obj in bpy.data.objects:
    if obj.type != "MESH" or obj.hide_render:
        continue
    mat_name = obj.active_material.name if obj.active_material else ""
    dz = Z_OFFSETS_BY_OBJ_OR_MAT.get(obj.name)
    if dz is None and mat_name:
        dz = Z_OFFSETS_BY_OBJ_OR_MAT.get(mat_name)
    if dz:
        obj.location.z += dz
        adjusted_count += 1

src_path = Path(bpy.data.filepath)
out_path = src_path.with_name("SYLU_Photoreal_R28_Master.blend")
bpy.ops.wm.save_as_mainfile(filepath=str(out_path))
print(f"[R28] Done: hid {removed_count} legacy slabs, adjusted {adjusted_count} objects -> {out_path}")
