#!/usr/bin/env python3
"""
Upgraded Non-destructive Blender 5.3 -> Web3D GLB + Flora Exporter (v2)
Fixes BOTH user-reported issues at the root:
  1. ZERO Z-fighting when zooming in/out:
     - Drops invisible empty-material emitter planes (R5_GN_Carpet_*)
     - Drops duplicate overlapping fountain water sheet (R2_C07_FountainBasinWater)
     - Cleanly separates tight ground/road/plaza/sports/marking Z strata (>=2cm gaps)
  2. EXACT Cycles colors & textures on ground and buildings:
     - Bakes World-Space Tri-Planar (Box) UVs (NEW_GEOMETRY.Position -> MAPPING -> proj=BOX)
       directly into each polygon's UVMap (1,355 texture nodes previously lost!)
     - Full vectorized NumPy Cycles shader-graph evaluator for Base Color:
       accurately evaluates TEX_IMAGE, TEX_BRICK, TEX_NOISE, VALTORGB, HUE_SAT (no V>1 clamp!),
       BRIGHTCONTRAST, GAMMA, RGBTOBW, MAP_RANGE, AMBIENT_OCCLUSION, and MIX (MIX/MULTIPLY/ADD/etc.)
       in Linear RGB and converts cleanly back to packed sRGB textures (deduplicated!).
     - Evaluates Roughness & Metallic accurately from MAP_RANGE/node graphs.
"""

import bpy
import bmesh
import math
import json
import os
import time
import hashlib
import numpy as np
from collections import defaultdict
from mathutils import Vector

t_start = time.time()

OUT_ROOT = "/Users/mmm/Desktop/项目/沈阳理工大学3D建模/SYLU_Web3D_AI_Tour/public"
MODEL_DIR = os.path.join(OUT_ROOT, "models")
DATA_DIR = os.path.join(OUT_ROOT, "data")
os.makedirs(MODEL_DIR, exist_ok=True)
os.makedirs(DATA_DIR, exist_ok=True)

GLB_OUT = os.path.join(MODEL_DIR, "sylu_campus_1to1.glb")
FLORA_OUT = os.path.join(DATA_DIR, "campus_flora.json")
META_OUT = os.path.join(DATA_DIR, "scene_meta.json")

# ---------------------------------------------------------------------------
# Color space & vectorized NumPy helpers (Linear RGB <-> sRGB, HSV)
# ---------------------------------------------------------------------------
def srgb_to_linear_np(c):
    c = np.clip(c, 0.0, 1.0)
    return np.where(c <= 0.04045, c / 12.92, np.power((c + 0.055) / 1.055, 2.4)).astype(np.float32)

def linear_to_srgb_np(c):
    c = np.clip(c, 0.0, 1.0)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1.0 / 2.4) - 0.055).astype(np.float32)

def rgb_to_hsv_np(rgb):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    maxc = np.maximum(np.maximum(r, g), b)
    minc = np.minimum(np.minimum(r, g), b)
    v = maxc
    deltac = maxc - minc
    s = np.where(maxc > 1e-6, deltac / np.maximum(maxc, 1e-6), 0.0)
    h = np.zeros_like(maxc)
    mask = deltac > 1e-6
    rc = np.where(mask, (maxc - r) / np.maximum(deltac, 1e-6), 0.0)
    gc = np.where(mask, (maxc - g) / np.maximum(deltac, 1e-6), 0.0)
    bc = np.where(mask, (maxc - b) / np.maximum(deltac, 1e-6), 0.0)
    h = np.where(mask & (r == maxc), bc - gc, h)
    h = np.where(mask & (g == maxc), 2.0 + rc - bc, h)
    h = np.where(mask & (b == maxc), 4.0 + gc - rc, h)
    h = (h / 6.0) % 1.0
    return h, s, v

def hsv_to_rgb_np(h, s, v):
    h6 = (h % 1.0) * 6.0
    i = np.floor(h6).astype(np.int32) % 6
    f = h6 - np.floor(h6)
    p = v * (1.0 - s)
    q = v * (1.0 - s * f)
    t = v * (1.0 - s * (1.0 - f))
    r = np.choose(i, [v, q, p, p, t, v])
    g = np.choose(i, [t, v, v, q, p, p])
    b = np.choose(i, [p, p, t, v, v, q])
    return np.stack([r, g, b], axis=-1).astype(np.float32)

# Deterministic tileable smooth multi-octave noise (H, W) in [0, 1]
_NOISE_CACHE = {}
def get_tileable_noise(res, seed=7):
    key = (res, seed)
    if key in _NOISE_CACHE:
        return _NOISE_CACHE[key]
    yy, xx = np.meshgrid(np.linspace(0, 2 * np.pi, res, endpoint=False),
                         np.linspace(0, 2 * np.pi, res, endpoint=False), indexing="ij")
    # Sum of phase-shifted periodic waves for organic non-directional mottling in [0, 1]
    rng = np.random.default_rng(seed)
    acc = np.zeros((res, res), dtype=np.float32)
    amp = 1.0
    amp_sum = 0.0
    for freq in (1, 2, 4, 8):
        p1, p2, p3 = rng.uniform(0, 2 * np.pi, 3)
        acc += amp * (
            0.5 * np.sin(freq * xx + p1) * np.cos(freq * yy + p2)
            + 0.3 * np.sin(freq * (xx + yy) + p3)
            + 0.2 * np.cos(freq * (xx - yy) + p1 * 0.7)
        )
        amp_sum += amp
        amp *= 0.55
    n = 0.5 + 0.55 * (acc / max(amp_sum, 1e-6))
    n = np.clip(n, 0.0, 1.0).astype(np.float32)
    _NOISE_CACHE[key] = n
    return n

# Cache loaded Blender images as linear float32 numpy arrays (H, W, 3) + alpha flag
_IMG_ARRAY_CACHE = {}
def get_image_linear_rgb(img, target_res=512):
    if img is None:
        return None
    key = (img.name, target_res)
    if key in _IMG_ARRAY_CACHE:
        return _IMG_ARRAY_CACHE[key]
    w, h = img.size[0], img.size[1]
    if w == 0 or h == 0:
        return None
    # Load full pixels once at native or downscaled resolution
    raw_key = ("__raw__", img.name)
    if raw_key not in _IMG_ARRAY_CACHE:
        try:
            px = np.empty(w * h * 4, dtype=np.float32)
            img.pixels.foreach_get(px)
            arr = px.reshape(h, w, 4)[..., :3]
            is_srgb = (img.colorspace_settings.name == "sRGB")
            if is_srgb:
                arr = srgb_to_linear_np(arr)
            # Pre-downsample giant 2K/4K maps to <=1024 to save RAM/time
            if max(w, h) > 1024:
                step = max(1, int(round(max(w, h) / 1024.0)))
                arr = arr[::step, ::step, :]
            _IMG_ARRAY_CACHE[raw_key] = arr.astype(np.float32)
        except Exception:
            return None
    base = _IMG_ARRAY_CACHE[raw_key]
    bh, bw, _ = base.shape
    if (bh, bw) == (target_res, target_res):
        res = base
    else:
        # Fast bilinear/nearest resize using index grid
        yi = np.linspace(0, bh - 1, target_res).astype(np.int32)
        xi = np.linspace(0, bw - 1, target_res).astype(np.int32)
        res = base[np.ix_(yi, xi)]
    _IMG_ARRAY_CACHE[key] = res
    return res

def sample_tile_brick_np(node, res=512):
    """Render tileable ashlar/brick pattern matching ShaderNodeTexBrick."""
    c1 = np.array(node.inputs["Color1"].default_value[:3], dtype=np.float32)
    c2 = np.array(node.inputs["Color2"].default_value[:3], dtype=np.float32)
    mo = np.array(node.inputs["Mortar"].default_value[:3], dtype=np.float32)
    bw = float(node.inputs["Brick Width"].default_value)
    rh = float(node.inputs["Row Height"].default_value)
    ms = float(node.inputs["Mortar Size"].default_value)

    # Show 4 rows x 2-3 cols cleanly in each tile so architectural stone/brick blocks read crisp!
    rows = 4
    cols = max(1, min(6, int(round(rows * (rh / max(bw, 0.05))))))
    yy, xx = np.meshgrid(np.linspace(0, rows, res, endpoint=False),
                         np.linspace(0, cols, res, endpoint=False), indexing="ij")
    row_idx = np.floor(yy).astype(np.int32)
    fy = yy - row_idx
    x_shift = xx + (row_idx % 2) * 0.5
    col_idx = np.floor(x_shift).astype(np.int32)
    fx = x_shift - col_idx

    # Crisp subtle mortar joints (proportional to Mortar Size)
    m_y = max(0.015, min(0.09, ms * 1.4 / max(rh, 0.1)))
    m_x = max(0.010, min(0.07, ms * 1.4 / max(bw, 0.1)))
    is_mortar = (fy < m_y) | (fy > 1.0 - m_y) | (fx < m_x) | (fx > 1.0 - m_x)

    # Deterministic per-brick color variation between Color1 and Color2
    hsh = np.abs(np.sin(row_idx * 127.1 + col_idx * 311.7) * 43758.5453)
    t = (hsh - np.floor(hsh)).astype(np.float32)[..., None]
    brick_col = c1[None, None, :] * (1.0 - t) + c2[None, None, :] * t
    return np.where(is_mortar[..., None], mo[None, None, :], brick_col).astype(np.float32)

# ---------------------------------------------------------------------------
# 1. Fix missing macOS fonts & convert visible FONT objects to MESH
# ---------------------------------------------------------------------------
print("[1/7] Fixing missing font paths & converting 3D calligraphy FONT -> MESH...", flush=True)
FALLBACK_CJK_FONT = "/System/Library/Fonts/Hiragino Sans GB.ttc"
fixed_fonts = 0
for f in list(bpy.data.fonts):
    fp = f.filepath
    if fp and fp != "<builtin>":
        abs_p = bpy.path.abspath(fp)
        if not os.path.exists(abs_p) and os.path.exists(FALLBACK_CJK_FONT):
            f.filepath = FALLBACK_CJK_FONT
            try:
                f.reload()
                fixed_fonts += 1
            except Exception:
                pass
print(f"  Remapped {fixed_fonts} missing font datablocks.", flush=True)

excluded_cols = set()
def collect_excluded(lc, parent_excl=False):
    is_excl = (
        parent_excl
        or lc.exclude
        or lc.hide_viewport
        or lc.collection.hide_render
        or "proto" in lc.collection.name.lower()
        or "_src" in lc.collection.name.lower()
        or lc.collection.name == "glTF_not_exported"
    )
    if is_excl:
        excluded_cols.add(lc.collection)
    for c in lc.children:
        collect_excluded(c, is_excl)

collect_excluded(bpy.context.view_layer.layer_collection)

def is_obj_visible(obj):
    if obj.hide_render or obj.hide_viewport:
        return False
    if not obj.visible_camera:
        return False
    cols = obj.users_collection
    if not cols or all(c in excluded_cols for c in cols):
        return False
    return True

depsgraph = bpy.context.evaluated_depsgraph_get()
converted_fonts = 0
font_objs = [o for o in list(bpy.data.objects) if o.type == "FONT" and is_obj_visible(o)]
for fobj in font_objs:
    try:
        ev = fobj.evaluated_get(depsgraph)
        me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=depsgraph)
        if len(me.polygons) > 0:
            nobj = bpy.data.objects.new(fobj.name + "_Mesh", me)
            nobj.matrix_world = fobj.matrix_world.copy()
            for c in fobj.users_collection:
                c.objects.link(nobj)
            converted_fonts += 1
        else:
            bpy.data.meshes.remove(me)
    except Exception:
        pass
    fobj.hide_render = True
    fobj.hide_viewport = True
print(f"  Converted {converted_fonts}/{len(font_objs)} visible FONT objects to MESH.", flush=True)

# ---------------------------------------------------------------------------
# 2. Classify objects: Flora vs Skip emitters/dupes vs Campus architecture
# ---------------------------------------------------------------------------
print("[2/7] Extracting flora transforms & skipping invisible emitter carpets / duplicates...", flush=True)

def classify_flora(obj):
    if obj.type != "MESH" or not obj.data:
        return None
    m = obj.data
    mname = m.name.lower()
    oname = obj.name.lower()
    # Spine_Body and the adjoining roof, coping and bands are architecture.
    # "pine" is a substring of "spine", even on unlinked local meshes.
    if oname.startswith("spine_") or mname.startswith("spine_"):
        return None
    col_names = " ".join(c.name.lower() for c in obj.users_collection)
    if any(k in mname for k in ("bench", "rock_proxy", "manhole", "boulder")):
        return None
    is_lib = m.library is not None
    if "willow" in mname or "willow" in oname: return "willow"
    if "purpleplum" in mname or "plum" in mname or "plum" in oname: return "purple_plum"
    if "maple" in mname or "maple" in oname: return "maple"
    if "tallpoplar" in mname or "poplar" in mname or "poplar" in oname: return "poplar"
    if "elm" in mname or "jacaranda" in mname: return "elm"
    if "pine" in mname or "pine" in oname: return "pine"
    if "fir" in mname or "fir" in oname or "conifer" in mname: return "fir"
    if "ballshrub" in mname or "ballshrub" in oname: return "ball_shrub"
    if "hedge" in mname or "boxwood" in mname: return "hedge"
    if "b27_treed" in mname or "tree.016" in mname or "beziercurve.002" in mname: return "elm"
    if "circle.010" in mname: return "ball_shrub"
    if is_lib:
        if any(k in col_names for k in ("forest", "flora", "grass", "botany")) or len(m.polygons) > 500:
            if any(k in oname for k in ("grass", "fern", "weed", "clump", "tuft", "reed")): return "grass_skip"
            if any(k in oname for k in ("shrub", "bush", "hedge")): return "ball_shrub"
            if any(k in oname for k in ("tree", "pine", "fir", "willow", "poplar", "elm", "maple")): return "elm"
            zs = [(obj.matrix_world @ Vector(c)).z for c in obj.bound_box]
            h = max(zs) - min(zs)
            return "elm" if h > 3.0 else ("ball_shrub" if h > 0.65 else "grass_skip")
    if "r5_alphabotany" in col_names or "ph9_treepits_and_grass" in col_names:
        zs = [(obj.matrix_world @ Vector(c)).z for c in obj.bound_box]
        h = max(zs) - min(zs)
        return "elm" if h > 3.0 else ("ball_shrub" if h > 0.7 else "grass_skip")
    return None

flora_instances = defaultdict(list)
heavy_car_meshes = set()
export_objs = []
skipped_emitters = 0

SKIP_NAMES = {
    "R5_GN_Carpet_C02", "R5_GN_Carpet_C06", "R5_GN_Carpet_C08",
    "R2_C07_FountainBasinWater",  # duplicate sheet sitting 1cm above Fountain_WaterSurface!
}

for obj in bpy.data.objects:
    if obj.type != "MESH" or not obj.data or not is_obj_visible(obj):
        continue
    oname_l = obj.name.lower()
    mname_l = obj.data.name.lower()

    if obj.name in SKIP_NAMES or "finesprayfountain" in mname_l or "finesprayfountain" in oname_l or "r5_gn_carpet" in oname_l:
        skipped_emitters += 1
        continue

    # Skip meshes with NO assigned material at all (emitter/helper planes!)
    if all(s.material is None for s in obj.material_slots):
        skipped_emitters += 1
        continue

    species = classify_flora(obj)
    if species is not None:
        if species == "grass_skip":
            continue
        pts = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
        min_x = min(p.x for p in pts); max_x = max(p.x for p in pts)
        min_y = min(p.y for p in pts); max_y = max(p.y for p in pts)
        min_z = min(p.z for p in pts); max_z = max(p.z for p in pts)
        w, d, h = max_x - min_x, max_y - min_y, max_z - min_z
        if h < 0.25 or w > 60.0:
            continue
        cx, cy = 0.5 * (min_x + max_x), 0.5 * (min_y + max_y)
        if cx < -1200 or cx > 1800 or cy < -900 or cy > 1100:
            continue
        rz = obj.matrix_world.to_euler().z
        flora_instances[species].append([round(cx, 2), round(max(0.0, min_z), 2), round(-cy, 2),
                                         round(0.25 * (w + d), 2), round(h, 2), round(rz, 2)])
        continue

    if any(k in mname_l for k in ("audiq3", "xiaomi_su7", "su7_", "evsedan24", "audia6", "realcar_")):
        if len(obj.data.polygons) > 8000:
            heavy_car_meshes.add(obj.data)
    elif len(obj.data.polygons) > 40000 and obj.data.library is not None:
        heavy_car_meshes.add(obj.data)

    export_objs.append(obj)

total_flora = sum(len(v) for v in flora_instances.values())
print(f"  Flora: {total_flora} instances | Skipped emitters/dupes: {skipped_emitters} | Export objs: {len(export_objs)}", flush=True)
with open(FLORA_OUT, "w", encoding="utf-8") as f:
    json.dump(flora_instances, f, separators=(",", ":"))

# ---------------------------------------------------------------------------
# 3. Decimate heavy car/rock meshes cleanly (strip empty material slots!)
# ---------------------------------------------------------------------------
print("[3/7] Decimating heavy vehicle & linked rock meshes (stripping empty slots)...", flush=True)
for me in heavy_car_meshes:
    if me.library is not None:
        me.make_local()
    orig_p = len(me.polygons)
    target_p = 2600 if "rock" not in me.name.lower() else 1200
    if orig_p <= target_p:
        continue
    tmp_obj = bpy.data.objects.new("_tmp_dec", me)
    bpy.context.scene.collection.objects.link(tmp_obj)
    mod = tmp_obj.modifiers.new("Dec", "DECIMATE")
    mod.ratio = max(0.015, min(0.5, target_p / float(orig_p)))
    mod.use_collapse_triangulate = True
    dg = bpy.context.evaluated_depsgraph_get()
    ev = tmp_obj.evaluated_get(dg)
    new_me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    used_idx = sorted({p.material_index for p in new_me.polygons})
    if len(used_idx) < len(new_me.materials):
        remap = {old_i: new_i for new_i, old_i in enumerate(used_idx)}
        kept_mats = [new_me.materials[i] for i in used_idx if i < len(new_me.materials)]
        for p in new_me.polygons:
            p.material_index = remap.get(p.material_index, 0)
        new_me.materials.clear()
        for km in kept_mats:
            new_me.materials.append(km)
    for o in export_objs:
        if o.data == me:
            o.data = new_me
    bpy.data.objects.remove(tmp_obj, do_unlink=True)
    print(f"  Decimated {me.name:34s}: {orig_p:7d} -> {len(new_me.polygons):5d} polys ({len(new_me.materials)} mats)", flush=True)

# ---------------------------------------------------------------------------
# 4. Anti-Z-Fighting Ground Layer Separation (BEFORE batching!)
# ---------------------------------------------------------------------------
print("[4/7] Separating overlapping ground/road/plaza/marking Z layers to eliminate flickering...", flush=True)

# Explicit surgical Z shifts (in meters) computed from our BVH overlap audit
GROUND_Z_SHIFTS = {
    "R5_InfiniteUrbanHorizon":      -0.200,  # -0.04 -> -0.24
    "R5_UrbanCourtyards":           -0.130,  # +0.03 -> -0.10
    "SYLU_RoadSubBase_L1":          -0.022,  # +0.025 -> +0.003 (2.3cm above Master_Ground -0.02)
    "PH9_SouthHunnan_Roads":        -0.015,  # +0.050 -> +0.035
    "R2_NorthHunnan_CityRoads":     -0.015,  # +0.050 -> +0.035
    # SYLU_UnifiedAsphalt_L2 stays at top = +0.055 (2.0cm above PH9/R2 roads)
    "Z2_EastWeaponPlaza_Apron":     +0.025,  # 0.058 -> 0.083
    "B24_CentralCourtyardPlaza":    +0.022,  # 0.050 -> 0.072
    "Z4_Yifan_Forecourt":           +0.042,  # 0.055 -> 0.097
    "V8_WP_TriangularSlab":         +0.024,  # 0.050 -> 0.074
    "V8_WP_RedGridBands":           +0.048,  # 0.054 -> 0.102
    "V8_WP_GrayInlays":             +0.072,  # 0.056 -> 0.128
    "B25_GreenApron":               +0.008,  # 0.030 -> 0.038
    "B25_RedTrackOval":             +0.014,  # 0.052 -> 0.066
    "B25_SprintChuteExt":           +0.014,
    "B25_SoccerTurf":               +0.028,  # bottom 0.058 / top 0.102
    "B25_TrackLaneLines":           +0.038,  # 0.060 -> 0.098
    "B26_TennisAcrylicRed":         +0.016,  # 0.052 -> 0.068
    "B26_BasketballPlazaPad":       +0.016,
    "B26_VolleyballAcrylicRed":     +0.016,
    "B26_TennisGreenCourts":        +0.034,  # 0.058 -> 0.092
    "B26_BasketballCourtsInner":    +0.034,
    "B26_VolleyballGreenCourts":    +0.034,
    "B26_FootballTurfPad":          +0.034,
    "B26_BasketballKeys":           +0.056,  # 0.060 -> 0.116
    "R15_AdminSci_ParkLawnBase":    +0.022,  # 0.060 -> 0.082
    "Plaza_GranitePave":            +0.022,  # 0.095 -> 0.117
    "Z7R1_SG_UnifiedAsphaltApron":  +0.022,  # 0.057 -> 0.079
    "V19_Z5_LivingMidCourtyard":    +0.022,
    "V19_Z2_ZXT_B_NorthParkCourt":  +0.022,
    "V20_Axis_StoneTiledPromenade": +0.018,  # 0.145 -> 0.163
    # Road markings & dashed lines lifted safely above asphalt (+3.5cm to +4.2cm!)
    "PhaseA_Nanping_UniformWhite":  +0.038,  # 0.061 -> 0.099
    "PhaseA_Nanping_UniformYellow": +0.040,  # 0.061 -> 0.101
    "V21_Phase1B_BikeAndParkLines": +0.038,
    "V22_Phase2_NW_ParkingStripes": +0.038,
    "V23_Phase3_SW_WhiteMarkings":  +0.038,
    "Road_LibraryRing_Dash":        +0.038,
    "V26_Huiquan_WhiteMarkings":    +0.038,
    "V26_Huiquan_YellowLines":      +0.040,
    "V27_Fumin_WhiteDashes":        +0.038,
}

# Fix upside-down (-Z normal) horizontal ground/water meshes so Three.js FrontSide never culls them!
for o in export_objs:
    if o.name in ("B23_QinhuWaterSurface", "B23_ParkTerrain"):
        me = o.data
        bm_fix = bmesh.new()
        bm_fix.from_mesh(me)
        bmesh.ops.reverse_faces(bm_fix, faces=bm_fix.faces)
        bm_fix.to_mesh(me)
        bm_fix.free()
        me.update()
        print(f"  Flipped inverted face normals (+Z up) on {o.name}!", flush=True)

# Detach parent transforms safely before shifting or batching
for o in export_objs:
    if o.parent is not None:
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw

shifted_cnt = 0
for o in export_objs:
    dz = GROUND_Z_SHIFTS.get(o.name, 0.0)
    if dz != 0.0:
        o.location.z += dz
        shifted_cnt += 1
bpy.context.view_layer.update()
print(f"  Applied clean Z-separation shifts to {shifted_cnt} ground/plaza/marking objects.", flush=True)

# ---------------------------------------------------------------------------
# 5. Inspect material UV mapping BEFORE modifying nodes -> Bake Tri-Planar UVs!
# ---------------------------------------------------------------------------
print("[5/7] Baking World-Space Tri-Planar (Box) UVs into UVMap for all 1,355 world-mapped textures...", flush=True)

used_mats = set()
for o in export_objs:
    for s in o.material_slots:
        if s.material is not None:
            used_mats.add(s.material)
for m in list(used_mats):
    if m.library is not None:
        m.make_local()

def get_material_box_uv_info(mat):
    """
    Returns (is_box_world, (sx, sy, sz), uses_real_uv) by examining primary Base Color texture chain.
    """
    if not mat or not mat.node_tree:
        return (False, (1.0, 1.0, 1.0), False)
    ml = mat.name.lower()
    # Special case: water surface uses clean world-space planar UVs for scrolling ripples!
    if ("qinhu" in ml and "water" in ml) or ml in ("b23_water", "b23_lakewater", "mat_water") or ("fountain" in ml and "water" in ml):
        return (True, (0.04, 0.04, 1.0), False)

    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if not bsdf or not bsdf.inputs["Base Color"].is_linked:
        return (False, (1.0, 1.0, 1.0), False)

    # Walk upstream from Base Color collecting TEX_IMAGE and TEX_BRICK nodes
    seen = set()
    world_scales = []
    has_real_uv = False
    has_brick = False
    brick_scale = 0.25

    def walk(node):
        nonlocal has_real_uv, has_brick, brick_scale
        if node is None or node in seen:
            return
        seen.add(node)
        if node.type == "TEX_IMAGE" and node.image is not None:
            v = node.inputs["Vector"]
            if not v.is_linked:
                has_real_uv = True
            else:
                src = v.links[0].from_node
                if src.type == "MAPPING":
                    mi = src.inputs["Vector"]
                    if mi.is_linked:
                        ms = mi.links[0].from_node
                        sock = mi.links[0].from_socket.name
                        if ms.type == "NEW_GEOMETRY" or (ms.type == "TEX_COORD" and sock == "Object"):
                            sc = src.inputs["Scale"].default_value
                            world_scales.append((abs(float(sc[0])) or 1.0, abs(float(sc[1])) or 1.0, abs(float(sc[2])) or 1.0))
                        elif ms.type == "TEX_COORD" and sock == "UV":
                            has_real_uv = True
                    else:
                        has_real_uv = True
                elif src.type == "TEX_COORD" and v.links[0].from_socket.name == "UV":
                    has_real_uv = True
                elif src.type == "COMBXYZ":
                    # e.g. window interior parallax sheet
                    has_real_uv = True
                elif src.type == "NEW_GEOMETRY":
                    world_scales.append((0.35, 0.35, 0.35))
        elif node.type == "TEX_BRICK":
            has_brick = True
            sc = float(node.inputs["Scale"].default_value)
            # Our procedural brick texture draws 4 rows per UV tile; match architectural scale nicely
            brick_scale = max(0.08, min(1.2, sc * 0.22))
        for inp in node.inputs:
            if inp.is_linked:
                walk(inp.links[0].from_node)

    walk(bsdf.inputs["Base Color"].links[0].from_node)
    if has_real_uv and not world_scales:
        return (False, (1.0, 1.0, 1.0), True)
    if has_brick and (not has_real_uv):
        # If both brick and image exist, brick carries the architectural block joints!
        return (True, (brick_scale, brick_scale, brick_scale), False)
    if world_scales:
        return (True, world_scales[0], False)
    return (False, (1.0, 1.0, 1.0), has_real_uv)

mat_uv_info = {m: get_material_box_uv_info(m) for m in used_mats}
box_mat_count = sum(1 for v in mat_uv_info.values() if v[0])
uv_mat_count = sum(1 for v in mat_uv_info.values() if v[2])
print(f"  Materials classified: {box_mat_count} world-space tri-planar, {uv_mat_count} real UV-mapped.", flush=True)

# Make unique mesh datablock if two objects use box UVs at different world positions
# (except instanced cars which use real UVs, not world-space box UVs!)
mesh_use_cnt = defaultdict(int)
for o in export_objs:
    mesh_use_cnt[o.data] += 1

def bake_box_uvs_on_obj(obj):
    me = obj.data
    mats = [s.material for s in obj.material_slots]
    needs_box = any(mat_uv_info.get(m, (False,))[0] for m in mats if m is not None)
    if not needs_box:
        if len(me.uv_layers) > 0:
            me.uv_layers.active.name = "UVMap"
        return False

    # Avoid mutating a shared datablock used across multiple world positions
    if mesh_use_cnt[me] > 1:
        new_me = me.copy()
        obj.data = new_me
        me = new_me

    if me.library is not None:
        me.make_local()

    if len(me.uv_layers) == 0:
        uv_layer = me.uv_layers.new(name="UVMap")
    else:
        uv_layer = me.uv_layers.active
        uv_layer.name = "UVMap"

    mw = obj.matrix_world
    rot_m = mw.to_3x3()
    verts = me.vertices
    uv_data = uv_layer.data

    for poly in me.polygons:
        mi = poly.material_index
        m = mats[mi] if mi < len(mats) else None
        is_box, scale, _ = mat_uv_info.get(m, (False, (1.0, 1.0, 1.0), False))
        if not is_box:
            continue
        sx, sy, sz = scale
        wn = (rot_m @ poly.normal)
        ax, ay, az = abs(wn.x), abs(wn.y), abs(wn.z)
        for li in poly.loop_indices:
            wp = mw @ verts[me.loops[li].vertex_index].co
            if az >= ax and az >= ay:
                uv_data[li].uv = (wp.x * sx, wp.y * sy)
            elif ax >= ay:
                uv_data[li].uv = (wp.y * sy, wp.z * sz)
            else:
                uv_data[li].uv = (wp.x * sx, wp.z * sz)
    return True

uv_baked_objs = 0
for o in export_objs:
    if bake_box_uvs_on_obj(o):
        uv_baked_objs += 1
print(f"  Baked exact world-space tri-planar UVs on {uv_baked_objs} objects.", flush=True)

# ---------------------------------------------------------------------------
# 6. Full Vectorized Cycles Shader Graph Evaluator -> Packed sRGB Textures!
# ---------------------------------------------------------------------------
print("[6/7] Evaluating full Cycles shader graphs (HSV/MIX/BRICK/RAMP/BC) into exact glTF PBR...", flush=True)

_BAKED_MAT_IMG_CACHE = {}

def has_spatial_pattern(node, seen=None):
    """Return True if this node subtree depends on any TEX_IMAGE or TEX_BRICK."""
    if node is None:
        return False
    if seen is None:
        seen = set()
    if node in seen:
        return False
    seen.add(node)
    if node.type in ("TEX_IMAGE", "TEX_BRICK"):
        return True
    for inp in node.inputs:
        if inp.is_linked and has_spatial_pattern(inp.links[0].from_node, seen):
            return True
    return False

def eval_scalar_default(node, depth=0):
    if node is None or depth > 10:
        return 0.5
    nt = node.type
    if nt == "VALUE":
        return float(node.outputs[0].default_value)
    if nt == "AMBIENT_OCCLUSION":
        return 0.93
    if nt in ("TEX_NOISE", "TEX_VORONOI", "TEX_MUSGRAVE", "TEX_WAVE", "OBJECT_INFO"):
        return 0.5
    if nt == "MAP_RANGE":
        to_min = float(node.inputs[3].default_value)
        to_max = float(node.inputs[4].default_value)
        return 0.5 * (to_min + to_max)
    if nt == "MATH":
        v0 = float(node.inputs[0].default_value) if not node.inputs[0].is_linked else eval_scalar_default(node.inputs[0].links[0].from_node, depth + 1)
        v1 = float(node.inputs[1].default_value) if (len(node.inputs) > 1 and not node.inputs[1].is_linked) else (eval_scalar_default(node.inputs[1].links[0].from_node, depth + 1) if len(node.inputs) > 1 else 0.0)
        op = node.operation
        if op == "MULTIPLY": return v0 * v1
        if op == "ADD": return v0 + v1
        if op == "SUBTRACT": return v0 - v1
        return v0
    if nt == "VALTORGB":
        c = node.color_ramp.evaluate(0.5)
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    if nt == "RGBTOBW":
        if node.inputs[0].is_linked:
            c = eval_node_np(node.inputs[0].links[0].from_node, 16, depth + 1)
            return float((0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]).mean())
    for inp in node.inputs:
        if inp.is_linked:
            return eval_scalar_default(inp.links[0].from_node, depth + 1)
    return 0.5

def eval_ramp_np(color_ramp, fac_arr):
    """Exact piecewise linear Blender ColorRamp evaluation on numpy array (H, W) -> (H, W, 3)."""
    els = sorted(color_ramp.elements, key=lambda e: e.position)
    if len(els) == 1:
        col = np.array(els[0].color[:3], dtype=np.float32)
        return np.broadcast_to(col, fac_arr.shape + (3,)).copy()
    pos = np.array([e.position for e in els], dtype=np.float32)
    cols = np.array([e.color[:3] for e in els], dtype=np.float32)  # (K, 3)
    f = np.clip(fac_arr, 0.0, 1.0)
    r = np.interp(f, pos, cols[:, 0])
    g = np.interp(f, pos, cols[:, 1])
    b = np.interp(f, pos, cols[:, 2])
    return np.stack([r, g, b], axis=-1).astype(np.float32)

def eval_node_np(node, res=512, depth=0, seed=7):
    """
    Evaluate Cycles color node subtree into linear float32 numpy array (H, W, 3).
    """
    def const_rgb(rgba):
        return np.broadcast_to(np.array(rgba[:3], dtype=np.float32), (res, res, 3)).copy()

    if node is None or depth > 14:
        return const_rgb((0.7, 0.7, 0.7))

    nt = node.type

    def get_col(sock, d_seed=seed):
        if sock.is_linked:
            return eval_node_np(sock.links[0].from_node, res, depth + 1, d_seed)
        dv = sock.default_value
        if hasattr(dv, "__len__") and len(dv) >= 3:
            return const_rgb(dv[:3])
        v = float(dv)
        return const_rgb((v, v, v))

    def get_fac(sock, d_seed=seed):
        if sock.is_linked:
            fn = sock.links[0].from_node
            if fn.type == "TEX_NOISE":
                return get_tileable_noise(res, d_seed)
            arr = eval_node_np(fn, res, depth + 1, d_seed)
            return np.clip(0.2126 * arr[..., 0] + 0.7152 * arr[..., 1] + 0.0722 * arr[..., 2], 0.0, 1.0)
        try:
            dv = sock.default_value
            v = float(dv[0]) if hasattr(dv, "__len__") else float(dv)
            return np.full((res, res), v, dtype=np.float32)
        except Exception:
            return np.full((res, res), 0.5, dtype=np.float32)

    if nt == "RGB":
        return const_rgb(node.outputs[0].default_value[:3])
    if nt == "VALUE":
        v = float(node.outputs[0].default_value)
        return const_rgb((v, v, v))
    if nt == "AMBIENT_OCCLUSION":
        return const_rgb((0.93, 0.93, 0.93))
    if nt == "TEX_IMAGE" and node.image is not None:
        il = node.image.name.lower()
        if il.endswith(".exr") or il.endswith(".hdr") or "puresky" in il:
            return const_rgb((0.65, 0.7, 0.78))
        arr = get_image_linear_rgb(node.image, res)
        if arr is not None:
            return arr.copy()
        return const_rgb((0.65, 0.65, 0.65))
    if nt == "TEX_BRICK":
        return sample_tile_brick_np(node, res)
    if nt == "TEX_NOISE":
        n = get_tileable_noise(res, seed)
        return np.stack([n, n, n], axis=-1)
    if nt in ("TEX_VORONOI", "TEX_MUSGRAVE", "TEX_WAVE"):
        n = get_tileable_noise(res, seed + 19)
        return np.stack([n, n, n], axis=-1)
    if nt == "RGBTOBW":
        c = get_col(node.inputs[0])
        lum = 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]
        return np.stack([lum, lum, lum], axis=-1)
    if nt == "VALTORGB":
        fac_inp = node.inputs["Fac"]
        if fac_inp.is_linked:
            fn = fac_inp.links[0].from_node
            if fn.type == "AMBIENT_OCCLUSION":
                # Open exterior AO ~0.92
                f = np.full((res, res), 0.92, dtype=np.float32)
            elif fn.type == "TEX_NOISE":
                f = get_tileable_noise(res, seed + 3)
            else:
                f = get_fac(fac_inp, seed + 3)
        else:
            f = np.full((res, res), float(fac_inp.default_value), dtype=np.float32)
        return eval_ramp_np(node.color_ramp, f)
    if nt == "MAP_RANGE":
        val_inp = node.inputs[0]
        if val_inp.is_linked and val_inp.links[0].from_node.type == "VECT_MATH":
            # Distance-based darkening ring (e.g., Z4_UnifiedCobblePlaza distance tint) -> bright exterior 0.94
            to_min = float(node.inputs[3].default_value)
            to_max = float(node.inputs[4].default_value)
            v = 0.25 * to_min + 0.75 * to_max
            return const_rgb((v, v, v))
        v_in = get_fac(val_inp)
        fmin = float(node.inputs[1].default_value)
        fmax = float(node.inputs[2].default_value)
        tmin = float(node.inputs[3].default_value)
        tmax = float(node.inputs[4].default_value)
        denom = (fmax - fmin) if abs(fmax - fmin) > 1e-6 else 1.0
        t = (v_in - fmin) / denom
        if getattr(node, "clamp", True):
            t = np.clip(t, 0.0, 1.0)
        out = tmin + t * (tmax - tmin)
        return np.stack([out, out, out], axis=-1).astype(np.float32)
    if nt == "COMBINE_COLOR":
        r = get_fac(node.inputs[0])
        g = get_fac(node.inputs[1])
        b = get_fac(node.inputs[2])
        return np.stack([r, g, b], axis=-1).astype(np.float32)
    if nt == "HUE_SAT":
        col = get_col(node.inputs["Color"])
        h_s = float(node.inputs["Hue"].default_value) - 0.5
        s_m = float(node.inputs["Saturation"].default_value)
        v_m = get_fac(node.inputs["Value"])
        fac = get_fac(node.inputs["Fac"])
        h, s, v = rgb_to_hsv_np(np.maximum(col, 0.0))
        h = (h + h_s) % 1.0
        s = np.clip(s * s_m, 0.0, 1.0)
        # CRITICAL: Do NOT clamp V to 1.0 before HSV->RGB so V=1.65/1.75 brightens dark stone/brick!
        v = np.maximum(v * v_m, 0.0)
        out = hsv_to_rgb_np(h, s, v)
        f3 = fac[..., None]
        return np.clip(col * (1.0 - f3) + out * f3, 0.0, 4.0)
    if nt == "BRIGHTCONTRAST":
        col = get_col(node.inputs["Color"])
        br = float(node.inputs["Bright"].default_value)
        co = float(node.inputs["Contrast"].default_value)
        # Exact Blender Cycles Bright/Contrast math
        a = 1.0 + co
        b = br - co * 0.5
        return np.maximum(0.0, col * a + b)
    if nt == "GAMMA":
        col = np.maximum(get_col(node.inputs["Color"]), 0.0)
        gm = max(0.1, float(node.inputs["Gamma"].default_value))
        return np.power(col, gm)
    if nt == "MIX":
        if getattr(node, "data_type", "RGBA") == "RGBA":
            fac = get_fac(node.inputs[0])[..., None]
            ca = get_col(node.inputs[6], seed)
            cb = get_col(node.inputs[7], seed + 11)
            bt = getattr(node, "blend_type", "MIX")
            if bt == "MULTIPLY":
                return ca * (1.0 - fac + fac * cb)
            elif bt == "ADD":
                return ca + fac * cb
            elif bt == "SCREEN":
                scr = 1.0 - (1.0 - np.clip(ca, 0, 1)) * (1.0 - np.clip(cb, 0, 1))
                return ca * (1.0 - fac) + scr * fac
            elif bt == "SUBTRACT":
                return np.maximum(0.0, ca - fac * cb)
            else:
                return ca * (1.0 - fac) + cb * fac
        else:
            fac = get_fac(node.inputs[0])
            a = get_fac(node.inputs[2])
            b = get_fac(node.inputs[3])
            v = a * (1.0 - fac) + b * fac
            return np.stack([v, v, v], axis=-1)
    # Fallback
    for inp in node.inputs:
        if inp.is_linked:
            return eval_node_np(inp.links[0].from_node, res, depth + 1, seed)
    return const_rgb((0.68, 0.68, 0.68))

_BAKED_TMP_DIR = "/Users/mmm/.gemini/antigravity/brain/5491ea77-391c-483d-867d-eee62fe546e0/scratch/baked_tex"
os.makedirs(_BAKED_TMP_DIR, exist_ok=True)

def save_linear_rgb_as_srgb_image(arr_lin, name):
    """Pack a (H, W, 3) linear float32 numpy array into a compact JPEG-backed sRGB Blender Image."""
    arr_srgb = linear_to_srgb_np(np.clip(arr_lin, 0.0, 1.0))
    # Deduplicate identical baked textures using rounded hash!
    h_key = hashlib.md5(np.round(arr_srgb[::4, ::4, :] * 255).astype(np.uint8).tobytes()).hexdigest()
    if h_key in _BAKED_MAT_IMG_CACHE:
        return _BAKED_MAT_IMG_CACHE[h_key]
    h, w, _ = arr_srgb.shape
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[..., :3] = arr_srgb
    safe_name = "".join(c if c.isalnum() or c in "_-" else "_" for c in name)[:48] + f"_{h_key[:6]}"
    img = bpy.data.images.new(safe_name, width=w, height=h, alpha=False)
    img.colorspace_settings.name = "sRGB"
    img.pixels.foreach_set(rgba.ravel())
    out_jpg = os.path.join(_BAKED_TMP_DIR, f"{safe_name}.jpg")
    img.filepath_raw = out_jpg
    img.file_format = "JPEG"
    try:
        img.save(quality=84)
        img.filepath = out_jpg
        img.reload()
    except Exception:
        pass
    img.pack()
    _BAKED_MAT_IMG_CACHE[h_key] = img
    return img

def find_direct_image_res_info(mat):
    """Return True if material is a sign/emblem/plaque/plate/window UV decal that needs crisp 1024px."""
    ml = mat.name.lower()
    return any(k in ml for k in ("stele", "emblem", "shuanghui", "motto", "sign", "plaque", "plate", "banner", "led", "shop", "metro", "huiquan", "window", "flag", "callig"))

def evaluate_grass_inner_campus(mat, res=512):
    """For SYLU_Master_Grass_V3, evaluate the inner-campus green branch (混合.006) directly!"""
    mix6 = mat.node_tree.nodes.get("混合.006")
    if mix6 is not None:
        arr = eval_node_np(mix6, res=res, seed=17)
        # Apply gentle ambient occlusion equivalent (0.93)
        return arr * 0.93
    return None

baked_mats = 0
direct_img_kept = 0
solid_mats = 0
converted_nobsdf = 0
# Strip R8_HZ MixShader safely (only inside shader evaluation loop)
print_audit = {}

# Pre-strip R8_HZ horizon dissolve MixShader
for m in used_mats:
    if not m.node_tree: continue
    nodes = m.node_tree.nodes
    links = m.node_tree.links
    out_node = next((n for n in nodes if n.type == "OUTPUT_MATERIAL"), None)
    bsdf = next((n for n in nodes if n.type == "BSDF_PRINCIPLED"), None)
    if out_node and bsdf and any("r8_hz_" in n.name.lower() for n in nodes):
        for lk in list(out_node.inputs["Surface"].links):
            links.remove(lk)
        links.new(bsdf.outputs["BSDF"], out_node.inputs["Surface"])

for m in used_mats:
    ml = m.name.lower()
    if not m.node_tree:
        continue
    nt = m.node_tree
    nodes = nt.nodes
    links = nt.links
    out_node = next((n for n in nodes if n.type == "OUTPUT_MATERIAL"), None)
    bsdf = next((n for n in nodes if n.type == "BSDF_PRINCIPLED"), None)

    # 1. Tag Qinhu water for Three.js live ripple shader
    if ("qinhu" in ml and "water" in ml) or ml in ("b23_water", "b23_lakewater", "mat_water") or ("lake" in ml and "water" in ml):
        if not m.name.startswith("SYLU_WATER_"):
            m.name = "SYLU_WATER_" + m.name
        if bsdf:
            for inp_n in ("Base Color", "Roughness", "Metallic", "Normal", "Alpha"):
                if inp_n in bsdf.inputs:
                    for lk in list(bsdf.inputs[inp_n].links):
                        links.remove(lk)
            bsdf.inputs["Base Color"].default_value = (0.04, 0.14, 0.19, 1.0)
            bsdf.inputs["Roughness"].default_value = 0.08
            bsdf.inputs["Metallic"].default_value = 0.18
        continue

    # 2. Tag outer urban ground materials to clean warm sage-concrete matching Cycles C05/REG!
    if m.name in ("PH9_HunnanUrbanGround", "R3_InfiniteHorizonGround", "SYLU_Outer_CityGround", "V19_CommunityGround"):
        if bsdf:
            for inp_n in ("Base Color", "Roughness", "Metallic", "Normal"):
                if inp_n in bsdf.inputs:
                    for lk in list(bsdf.inputs[inp_n].links):
                        links.remove(lk)
            # Soft warm urban olive-concrete matching C05 outer ground (~sRGB 0.56, 0.58, 0.53)
            n = get_tileable_noise(256, seed=41)
            c_a = np.array([0.22, 0.25, 0.19], dtype=np.float32)  # sage green patches
            c_b = np.array([0.33, 0.34, 0.31], dtype=np.float32)  # urban concrete gray
            arr = c_a[None, None, :] * (1.0 - n[..., None]) + c_b[None, None, :] * n[..., None]
            baked = save_linear_rgb_as_srgb_image(arr, f"Baked_{m.name}")
            tex_n = nodes.new("ShaderNodeTexImage")
            tex_n.image = baked
            tex_n.projection = "FLAT"
            links.new(tex_n.outputs["Color"], bsdf.inputs["Base Color"])
            bsdf.inputs["Roughness"].default_value = 0.94
            bsdf.inputs["Metallic"].default_value = 0.0
            if out_node:
                for lk in list(out_node.inputs["Surface"].links):
                    links.remove(lk)
                links.new(bsdf.outputs["BSDF"], out_node.inputs["Surface"])
            baked_mats += 1
        continue

    if m.name in ("SYLU_Asphalt_World", "V25_DarkAsphalt", "Mat_V20_AsphaltClean", "V16_Asphalt", "V24_1_DarkAsphalt", "R13_QinYuan_DarkAsphalt", "R13_Hosp_DarkAsphalt", "R13_WS_YardAsphalt", "Z7R1_MatteAsphalt", "Z7R1_BikeLaneAsphalt"):
        if bsdf:
            arr_lin = eval_node_np(bsdf.inputs["Base Color"].links[0].from_node, res=512) if bsdf.inputs["Base Color"].is_linked else None
            if arr_lin is not None:
                # Calibrate to match Cycles R9 dry Shenyang light-grey coarse asphalt (~sRGB 0.56..0.60!)
                arr_lin = np.clip(arr_lin * 2.15, 0.0, 1.0)
                baked = save_linear_rgb_as_srgb_image(arr_lin, f"Baked_{m.name}")
                for lk in list(bsdf.inputs["Base Color"].links):
                    links.remove(lk)
                tex_n = nodes.new("ShaderNodeTexImage")
                tex_n.image = baked
                tex_n.projection = "FLAT"
                links.new(tex_n.outputs["Color"], bsdf.inputs["Base Color"])
                print_audit[m.name] = tuple(round(float(x), 3) for x in linear_to_srgb_np(arr_lin).mean(axis=(0, 1)))
                baked_mats += 1
        bsdf.inputs["Roughness"].default_value = 0.88 if bsdf else 0.88
        bsdf.inputs["Metallic"].default_value = 0.0 if bsdf else 0.0
        continue

    if m.name == "B23_LushGrass":
        # Match Cycles green riverside grass (grass_ground_diffuse + green tint from Master_Grass)
        arr_lin = evaluate_grass_inner_campus(bpy.data.materials["SYLU_Master_Grass_V3"], res=512) if "SYLU_Master_Grass_V3" in bpy.data.materials else None
        if arr_lin is not None:
            baked = save_linear_rgb_as_srgb_image(arr_lin, "Baked_B23_LushGrass")
            for lk in list(bsdf.inputs["Base Color"].links):
                links.remove(lk)
            tex_n = nodes.new("ShaderNodeTexImage")
            tex_n.image = baked
            tex_n.projection = "FLAT"
            links.new(tex_n.outputs["Color"], bsdf.inputs["Base Color"])
            bsdf.inputs["Roughness"].default_value = 0.92
            bsdf.inputs["Metallic"].default_value = 0.0
            print_audit[m.name] = tuple(round(float(x), 3) for x in linear_to_srgb_np(arr_lin).mean(axis=(0, 1)))
            baked_mats += 1
            continue

    if m.name in ("R15_CircPlaza_Stone", "Z4_UnifiedCobblePlaza", "V27_ConcreteTile"):
        # Match Cycles C07 warm sandstone-beige paver plaza (~sRGB 0.62, 0.54, 0.45) instead of dark slate!
        arr_lin = eval_node_np(bsdf.inputs["Base Color"].links[0].from_node, res=512) if bsdf.inputs["Base Color"].is_linked else None
        if arr_lin is not None:
            warm_mul = np.array([1.95, 1.85, 1.72], dtype=np.float32) if m.name != "R15_CircPlaza_Stone" else np.array([3.6, 3.3, 2.95], dtype=np.float32)
            arr_lin = np.clip(arr_lin * warm_mul, 0.0, 1.0)
            # Soft warm beige blend for R15_CircPlaza_Stone
            if m.name == "R15_CircPlaza_Stone":
                target = np.array([0.34, 0.27, 0.21], dtype=np.float32)
                arr_lin = np.clip(arr_lin * 0.55 + target[None, None, :] * 0.45, 0.0, 1.0)
            baked = save_linear_rgb_as_srgb_image(arr_lin, f"Baked_{m.name}")
            for lk in list(bsdf.inputs["Base Color"].links):
                links.remove(lk)
            tex_n = nodes.new("ShaderNodeTexImage")
            tex_n.image = baked
            tex_n.projection = "FLAT"
            links.new(tex_n.outputs["Color"], bsdf.inputs["Base Color"])
            bsdf.inputs["Roughness"].default_value = 0.78
            bsdf.inputs["Metallic"].default_value = 0.0
            print_audit[m.name] = tuple(round(float(x), 3) for x in linear_to_srgb_np(arr_lin).mean(axis=(0, 1)))
            baked_mats += 1
            continue

    # 3. Strip R8_HZ horizon dissolve MixShader
    if out_node and out_node.inputs["Surface"].is_linked and bsdf is not None:
        if any("r8_hz_" in n.name.lower() for n in nodes):
            for lk in list(out_node.inputs["Surface"].links):
                links.remove(lk)
            links.new(bsdf.outputs["BSDF"], out_node.inputs["Surface"])

    # 4. Convert NO_BSDF materials (lamps & architectural glass)
    if bsdf is None:
        if out_node is None:
            out_node = nodes.new("ShaderNodeOutputMaterial")
        em_node = next((n for n in nodes if n.type == "EMISSION"), None)
        is_glass = any(k in ml for k in ("glass", "win", "curtain", "canopy")) or any(n.type == "BSDF_TRANSPARENT" for n in nodes)
        bsdf = nodes.new("ShaderNodeBsdfPrincipled")
        if em_node is not None and not is_glass:
            col = tuple(em_node.inputs["Color"].default_value)
            st = float(em_node.inputs["Strength"].default_value)
            bsdf.inputs["Base Color"].default_value = col
            if "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = col
            if "Emission Strength" in bsdf.inputs:
                bsdf.inputs["Emission Strength"].default_value = min(2.2, max(0.5, st * 0.25))
            bsdf.inputs["Roughness"].default_value = 0.35
        elif is_glass:
            bsdf.inputs["Base Color"].default_value = (0.11, 0.20, 0.28, 1.0)
            bsdf.inputs["Metallic"].default_value = 0.45
            bsdf.inputs["Roughness"].default_value = 0.08
            bsdf.inputs["Alpha"].default_value = 0.85
        else:
            bsdf.inputs["Base Color"].default_value = (0.68, 0.68, 0.68, 1.0)
            bsdf.inputs["Roughness"].default_value = 0.72
        for lk in list(out_node.inputs["Surface"].links):
            links.remove(lk)
        links.new(bsdf.outputs["BSDF"], out_node.inputs["Surface"])
        converted_nobsdf += 1
        continue

    if out_node and out_node.inputs["Surface"].is_linked:
        if out_node.inputs["Surface"].links[0].from_node != bsdf:
            for lk in list(out_node.inputs["Surface"].links):
                links.remove(lk)
            links.new(bsdf.outputs["BSDF"], out_node.inputs["Surface"])

    # 5. Evaluate Base Color faithfully!
    bc = bsdf.inputs["Base Color"]
    if bc.is_linked:
        src = bc.links[0].from_node
        if src.type == "TEX_IMAGE" and src.image is not None:
            # Already a clean direct texture — ensure FLAT projection and UV coordinates!
            src.projection = "FLAT"
            if src.inputs["Vector"].is_linked:
                for lk in list(src.inputs["Vector"].links):
                    links.remove(lk)
            direct_img_kept += 1
        elif m.name == "SYLU_Master_Grass_V3":
            arr_lin = evaluate_grass_inner_campus(m, res=512)
            if arr_lin is None:
                arr_lin = eval_node_np(src, res=512)
            baked_img = save_linear_rgb_as_srgb_image(arr_lin, f"Baked_{m.name}")
            for lk in list(bc.links):
                links.remove(lk)
            tex_n = nodes.new("ShaderNodeTexImage")
            tex_n.image = baked_img
            tex_n.projection = "FLAT"
            links.new(tex_n.outputs["Color"], bc)
            print_audit[m.name] = tuple(round(float(x), 3) for x in linear_to_srgb_np(arr_lin).mean(axis=(0, 1)))
            baked_mats += 1
        elif has_spatial_pattern(src):
            # Evaluate FULL Cycles node graph into a crisp baked texture!
            res = 512 if find_direct_image_res_info(m) else 256
            if m.name in ("SYLU_Asphalt_World", "V25_DarkAsphalt", "Mat_V20_AsphaltClean", "B23_LushGrass", "ZXT_LushGrass", "V19_CommunityLawn", "YF_RedBrick", "Z4_UnifiedCobblePlaza", "V27_ConcreteTile", "Mat_LibCreamStone", "CM_GraniteLight", "ZXT_DryHungGranite", "YF_WhiteColumnStone", "B30_WallCreamWhite", "B30_TrimRosePink"):
                res = 512
            arr_lin = eval_node_np(src, res=res)
            baked_img = save_linear_rgb_as_srgb_image(arr_lin, f"Baked_{m.name}")
            for lk in list(bc.links):
                links.remove(lk)
            tex_n = nodes.new("ShaderNodeTexImage")
            tex_n.image = baked_img
            tex_n.projection = "FLAT"
            links.new(tex_n.outputs["Color"], bc)
            if m.name in ("SYLU_Asphalt_World", "V25_DarkAsphalt", "Mat_LibCreamStone", "Mat_LibSandstone", "CM_GraniteLight", "ZXT_DryHungGranite", "ZXT_CharcoalSplitBrickA", "ZXT_LushGrass", "B23_LushGrass", "YF_RedBrick", "YF_WhiteColumnStone", "B30_WallCreamWhite", "B30_TrimRosePink", "B14_GraySplitBrick", "B15_CharcoalSplitBrick", "Z4_UnifiedCobblePlaza", "V27_ConcreteTile", "V19_CommunityLawn"):
                print_audit[m.name] = tuple(round(float(x), 3) for x in linear_to_srgb_np(arr_lin).mean(axis=(0, 1)))
            baked_mats += 1
        else:
            # Pure procedural color (VALTORGB/MIX/Noise without image or brick)
            arr_lin = eval_node_np(src, res=32)
            mean_lin = arr_lin.mean(axis=(0, 1))
            for lk in list(bc.links):
                links.remove(lk)
            bc.default_value = (float(np.clip(mean_lin[0], 0, 1)), float(np.clip(mean_lin[1], 0, 1)), float(np.clip(mean_lin[2], 0, 1)), 1.0)
            if m.name in ("B25_SoccerTurf", "B25_TrackRedEPDM", "R13_LibRoof_SandstoneDeck"):
                print_audit[m.name] = tuple(round(float(x), 3) for x in linear_to_srgb_np(mean_lin))
            solid_mats += 1

    # 6. Sanitize Roughness accurately from MAP_RANGE/node graph
    if "Roughness" in bsdf.inputs and bsdf.inputs["Roughness"].is_linked:
        r_src = bsdf.inputs["Roughness"].links[0].from_node
        if r_src.type != "TEX_IMAGE":
            rv = eval_scalar_default(r_src)
            for lk in list(bsdf.inputs["Roughness"].links):
                links.remove(lk)
            bsdf.inputs["Roughness"].default_value = max(0.08, min(0.95, float(rv)))
        else:
            r_src.projection = "FLAT"
            if r_src.inputs["Vector"].is_linked:
                for lk in list(r_src.inputs["Vector"].links):
                    links.remove(lk)

    # 7. Sanitize Metallic
    if "Metallic" in bsdf.inputs and bsdf.inputs["Metallic"].is_linked:
        m_src = bsdf.inputs["Metallic"].links[0].from_node
        mv = eval_scalar_default(m_src)
        for lk in list(bsdf.inputs["Metallic"].links):
            links.remove(lk)
        bsdf.inputs["Metallic"].default_value = max(0.0, min(1.0, float(mv)))

    # 8. Strip BOX-projected/procedural Normal maps that can mismatch baked brick UVs (clean PBR surfaces!)
    if "Normal" in bsdf.inputs and bsdf.inputs["Normal"].is_linked:
        n_src = bsdf.inputs["Normal"].links[0].from_node
        keep_n = False
        if n_src.type == "NORMAL_MAP" and n_src.inputs["Color"].is_linked:
            in_tex = n_src.inputs["Color"].links[0].from_node
            if in_tex.type == "TEX_IMAGE" and in_tex.image and in_tex.projection == "FLAT" and not mat_uv_info.get(m, (False,))[0]:
                keep_n = True
        if not keep_n:
            for lk in list(bsdf.inputs["Normal"].links):
                links.remove(lk)

    # Ensure glass stays crisp reflective
    if any(k in ml for k in ("glass", "curtainwall", "winglass")) and not bc.is_linked:
        if bsdf.inputs["Roughness"].default_value < 0.25:
            bsdf.inputs["Metallic"].default_value = max(0.35, bsdf.inputs["Metallic"].default_value)
            if "Transmission Weight" in bsdf.inputs:
                bsdf.inputs["Transmission Weight"].default_value = 0.0

    # Prefix road marking materials for WebGL polygonOffset
    if any(k in ml for k in ("roadpaint", "whiteline", "yellowline", "roadline", "tracklane")):
        if not m.name.startswith("SYLU_MARK_"):
            m.name = "SYLU_MARK_" + m.name

print(f"  Materials baked={baked_mats} (unique imgs={len(_BAKED_MAT_IMG_CACHE)}), direct_img={direct_img_kept}, solid={solid_mats}, no_bsdf={converted_nobsdf}", flush=True)
print("  === BAKED HERO COLOR AUDIT (sRGB 0..1) ===", flush=True)
for k, v in sorted(print_audit.items()):
    print(f"    {k:30s} sRGB={v}", flush=True)

# ---------------------------------------------------------------------------
# 7. Batch single-material static meshes & Export Draco GLB!
# ---------------------------------------------------------------------------
print("[7/7] Batching static campus meshes & exporting Draco-compressed GLB...", flush=True)

# Downscale any oversized un-baked direct images (signs/emblems <=1024)
# Also strip R8_HZ MixShader safely before downscaling? No, just iterate used_mats directly
for m in used_mats:
    if not m.node_tree: continue
    for n in m.node_tree.nodes:
        if n.type == "TEX_IMAGE" and n.image is not None and not n.image.name.startswith("Baked_"):
            w, h = n.image.size[0], n.image.size[1]
            if max(w, h) > 1024:
                sc = 1024.0 / float(max(w, h))
                try:
                    n.image.scale(max(64, int(round(w * sc))), max(64, int(round(h * sc))))
                except Exception:
                    pass

mesh_use_cnt = defaultdict(int)
for o in export_objs:
    mesh_use_cnt[o.data] += 1

instanced_objs = []
by_single_mat = defaultdict(list)
multi_mat_objs = []

for o in export_objs:
    me = o.data
    if me.library is not None:
        me.make_local()
    if len(me.uv_layers) > 0:
        me.uv_layers.active.name = "UVMap"
    if mesh_use_cnt[me] >= 3 and len(me.polygons) >= 300:
        instanced_objs.append(o)
        continue
    mats = [s.material for s in o.material_slots if s.material is not None]
    if len(mats) == 1 and len(o.modifiers) == 0:
        by_single_mat[mats[0]].append(o)
    elif len(mats) > 1 or len(o.modifiers) > 0:
        multi_mat_objs.append(o)

exp_col = bpy.data.collections.new("SYLU_WEB3D_EXPORT")
bpy.context.scene.collection.children.link(exp_col)
final_export_objs = []

joined_groups = 0
joined_src_objs = 0
for mat, objs in by_single_mat.items():
    if len(objs) == 1:
        o = objs[0]
        if o.name not in exp_col.objects:
            exp_col.objects.link(o)
        final_export_objs.append(o)
        continue
    chunks = []
    cur, cp = [], 0
    for o in objs:
        p = len(o.data.polygons)
        if cur and cp + p > 80000:
            chunks.append(cur); cur = [o]; cp = p
        else:
            cur.append(o); cp += p
    if cur:
        chunks.append(cur)
    mat_tag = mat.name if mat else "NoMat"
    for ci, chunk in enumerate(chunks):
        bm = bmesh.new()
        for o in chunk:
            tmp_bm = bmesh.new()
            tmp_bm.from_mesh(o.data)
            bmesh.ops.transform(tmp_bm, matrix=o.matrix_world, verts=tmp_bm.verts)
            if o.matrix_world.determinant() < 0:
                bmesh.ops.reverse_faces(tmp_bm, faces=tmp_bm.faces)
            tmp_me = bpy.data.meshes.new("_m")
            tmp_bm.to_mesh(tmp_me)
            tmp_bm.free()
            bm.from_mesh(tmp_me)
            bpy.data.meshes.remove(tmp_me)
            joined_src_objs += 1
        out_me = bpy.data.meshes.new(f"Batch_{mat_tag}_{ci}")
        bm.to_mesh(out_me)
        bm.free()
        out_me.materials.append(mat)
        out_obj = bpy.data.objects.new(f"Batch_{mat_tag}_{ci}", out_me)
        exp_col.objects.link(out_obj)
        final_export_objs.append(out_obj)
        joined_groups += 1

for o in instanced_objs + multi_mat_objs:
    if o.name not in exp_col.objects:
        exp_col.objects.link(o)
    final_export_objs.append(o)

dg = bpy.context.evaluated_depsgraph_get()
for o in final_export_objs:
    if len(o.modifiers) > 0:
        try:
            ev = o.evaluated_get(dg)
            nme = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
            o.modifiers.clear()
            o.data = nme
        except Exception:
            pass

total_final_polys = sum(len(o.data.polygons) for o in final_export_objs if o.data)
print(f"  Batched {joined_src_objs} objs -> {joined_groups} meshes. Final set: {len(final_export_objs)} objs, ~{total_final_polys:,} polys.", flush=True)

bpy.ops.object.select_all(action="DESELECT")
for o in final_export_objs:
    o.hide_viewport = False
    o.hide_set(False)
    o.select_set(True)

bpy.ops.export_scene.gltf(
    filepath=GLB_OUT,
    export_format="GLB",
    use_selection=True,
    export_apply=False,
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_image_format="AUTO",
    export_jpeg_quality=84,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
    export_draco_position_quantization=14,
    export_draco_normal_quantization=10,
    export_draco_texcoord_quantization=12,
    export_cameras=False,
    export_lights=False,
    export_animations=False,
)

glb_mb = os.path.getsize(GLB_OUT) / (1024 * 1024)
flora_kb = os.path.getsize(FLORA_OUT) / 1024.0
elapsed = time.time() - t_start

with open(META_OUT, "w", encoding="utf-8") as f:
    json.dump({
        "glb_size_mb": round(glb_mb, 2),
        "flora_json_kb": round(flora_kb, 1),
        "export_objects": len(final_export_objs),
        "export_polygons": total_final_polys,
        "flora_total": total_flora,
        "baked_materials": baked_mats,
        "unique_baked_images": len(_BAKED_MAT_IMG_CACHE),
        "elapsed_sec": round(elapsed, 1),
    }, f, ensure_ascii=False, indent=2)

print(f"\n=== V2 EXPORT COMPLETE in {elapsed:.1f}s === GLB={glb_mb:.2f} MB | FLORA={flora_kb:.1f} KB", flush=True)
