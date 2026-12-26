"""
Production-quality 3D character generator for all 14 GEC Thrissur ECE Student NPCs.
Reuses Sishna's exact 26-ring sculpted head topology, 1024x1024 reference-projected face PBR maps,
6 GLTF facial expression morph targets, 28-bone armature (+ ponytail/cloth bones), and WebP-packed GLBs.

Usage:
  blender --background --python scripts/build_ece_students_glb.py -- --only anusree
  blender --background --python scripts/build_ece_students_glb.py
"""
import bpy
import bmesh
import math
import os
import sys
import numpy as np
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, "/workspace/scripts")
from family_char_common import (
    add_facial_morph_targets,
    assign_weights,
    attach_armature,
    bind_to_armature,
    build_arms_and_hands,
    build_beautiful_head_sections,
    build_ears,
    build_human_armature,
    build_sandals_and_feet,
    clamp,
    create_loft_mesh,
    create_tube_along_points,
    export_character_glb,
    generate_body_skin_textures,
    generate_face_textures_from_ref,
    generate_hair_textures,
    height_to_normal_png,
    join_objects,
    make_pbr_mat,
    make_scaled_weight_fns,
    sculpt_face_features,
    smoothstep,
    value_noise_2d,
)

CROP_DIR = "/tmp/ece_refs/crops"
OUT_DIR = "/workspace/assets/models"
os.makedirs(OUT_DIR, exist_ok=True)


# ============================================================
# PROCEDURAL PBR FABRIC, DENIM, PRINT & GRAPHIC TEXTURES
# ============================================================
def gen_fabric_tex(out_albedo, out_norm, base_rgb, pattern="plain", accent_rgb=None, text_lines=None, seed=100):
    W, H = 512, 512
    n_weave = value_noise_2d(H, W, 180, 180, seed=seed) - 0.5
    n_fold = value_noise_2d(H, W, 28, 18, seed=seed + 1) - 0.5
    arr = np.zeros((H, W, 3), dtype=np.float32)
    arr[:, :, 0] = base_rgb[0] + n_weave * 8.0 + n_fold * 6.0
    arr[:, :, 1] = base_rgb[1] + n_weave * 7.5 + n_fold * 5.5
    arr[:, :, 2] = base_rgb[2] + n_weave * 7.5 + n_fold * 5.5
    h_map = 0.5 + n_weave * 0.25 + n_fold * 0.15

    u = np.linspace(0.0, 1.0, W, dtype=np.float32)[None, :]
    v = np.linspace(1.0, 0.0, H, dtype=np.float32)[:, None]

    if pattern == "ribbed":
        rib = np.sin(u * math.pi * 120.0)
        arr += rib[:, :, None] * 6.5
        h_map += rib * 0.18
    elif pattern == "denim":
        twill = np.sin((u * 140.0 + v * 140.0) * math.pi)
        fade = np.exp(-(((u - 0.5) / 0.28) ** 2)) * 12.0
        arr[:, :, 0] += twill * 5.0 + fade * 0.8
        arr[:, :, 1] += twill * 5.0 + fade * 0.9
        arr[:, :, 2] += twill * 6.0 + fade * 1.0
        h_map += twill * 0.20
    elif pattern == "plaid" and accent_rgb is not None:
        # Classic navy/brown/tan plaid check shirt (Firoz)
        sx = (np.abs(np.sin(u * math.pi * 16.0)) > 0.90).astype(np.float32)
        sy = (np.abs(np.sin(v * math.pi * 16.0)) > 0.90).astype(np.float32)
        fx = (np.abs(np.sin((u + 0.03) * math.pi * 16.0)) > 0.96).astype(np.float32)
        fy = (np.abs(np.sin((v + 0.03) * math.pi * 16.0)) > 0.96).astype(np.float32)
        check = np.clip(sx * 0.55 + sy * 0.55, 0.0, 0.85)
        fine = np.clip(fx * 0.65 + fy * 0.65, 0.0, 0.80)
        for c in range(3):
            arr[:, :, c] = arr[:, :, c] * (1.0 - check * 0.55) + accent_rgb[c] * (check * 0.55)
            arr[:, :, c] = arr[:, :, c] * (1.0 - fine * 0.45) + 185.0 * (fine * 0.45)
    elif pattern == "floral" and accent_rgb is not None:
        # Subtle Indian kurti / shawl floral motif
        rng = np.random.default_rng(seed + 77)
        img_tmp = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")
        draw = ImageDraw.Draw(img_tmp)
        for _ in range(115):
            fx = int(rng.integers(12, W - 12))
            fy = int(rng.integers(12, H - 12))
            r = int(rng.integers(4, 9))
            ac = tuple(int(clamp(c, 0, 255)) for c in accent_rgb)
            draw.ellipse([fx - r, fy - r, fx + r, fy + r], fill=ac)
            draw.ellipse([fx - r // 2, fy - r // 2, fx + r // 2, fy + r // 2], fill=(245, 238, 224))
        # Subtle bottom border trim
        draw.rectangle([0, H - 22, W, H - 12], fill=tuple(int(clamp(c * 0.78, 0, 255)) for c in accent_rgb))
        arr = np.asarray(img_tmp, dtype=np.float32)

    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")

    # Crisp chest graphic print on front of T-shirt / hoodie (front center sits around u = 0.50, v = 0.65..0.82)
    if text_lines:
        draw = ImageDraw.Draw(img)
        try:
            font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 22)
        except Exception:
            font = ImageFont.load_default()
        t_col = accent_rgb if accent_rgb is not None else (240, 240, 240)
        t_col = tuple(int(clamp(c, 0, 255)) for c in t_col)
        # Note: loft mesh has u=0.50 at front (-Y) and v=1 at top, so image y = (1-v)*H
        cx = int(W * 0.50)
        y_start = int(H * 0.24)
        for idx, line in enumerate(text_lines):
            bbox = draw.textbbox((0, 0), line, font=font)
            tw = bbox[2] - bbox[0]
            draw.text((cx - tw // 2, y_start + idx * 26), line, fill=t_col, font=font)

    img.save(out_albedo)
    height_to_normal_png(h_map, out_norm, strength=0.55)


# ============================================================
# FOOTWEAR BUILDERS (GROUNDED AT Z = 0)
# ============================================================
def build_sneakers(prefix, main_mat, sole_mat, arm_obj, s=1.0, slim=1.0):
    parts = []
    for sx, side in ((1.0, "L"), (-1.0, "R")):
        cx = sx * 0.092 * s
        sole_sec = [
            (0.000, cx, -0.044 * s, 0.048 * s * slim, 0.128 * s, 0.0, 0.0),
            (0.026 * s, cx, -0.044 * s, 0.049 * s * slim, 0.129 * s, 0.0, 0.0),
        ]
        parts.append(create_loft_mesh(f"{prefix}_sole_{side}", sole_sec, sole_mat, segs=22, subdiv=1))
        upper_sec = [
            (0.024 * s, cx, -0.042 * s, 0.046 * s * slim, 0.122 * s, 0.0, 0.0),
            (0.056 * s, cx, -0.028 * s, 0.043 * s * slim, 0.100 * s, 0.0, 0.0),
            (0.088 * s, cx, 0.004 * s, 0.039 * s * slim, 0.058 * s, 0.0, 0.0),
            (0.106 * s, cx, 0.008 * s, 0.037 * s * slim, 0.046 * s, 0.0, 0.0),
        ]
        parts.append(create_loft_mesh(f"{prefix}_shoe_{side}", upper_sec, main_mat, segs=22, subdiv=1))
    joined = join_objects(parts, f"{prefix}_sneakers")
    bind_to_armature(joined, arm_obj, lambda co: {("Foot_L" if co.x >= 0 else "Foot_R"): 1.0})
    return joined


def build_flats_or_loafers(prefix, shoe_mat, skin_mat, arm_obj, s=1.0, heeled=False):
    parts = []
    heel_h = 0.058 * s if heeled else 0.016 * s
    for sx, side in ((1.0, "L"), (-1.0, "R")):
        cx = sx * 0.088 * s
        if heeled:
            # Elegant black heeled strappy sandal (Anusree)
            heel_sec = [
                (0.000, cx, 0.046 * s, 0.012 * s, 0.014 * s, 0.0, 0.0),
                (heel_h, cx, 0.040 * s, 0.018 * s, 0.022 * s, 0.0, 0.0),
            ]
            parts.append(create_loft_mesh(f"{prefix}_heel_{side}", heel_sec, shoe_mat, segs=12, subdiv=0))
            sole_sec = [
                (0.000, cx, -0.068 * s, 0.042 * s, 0.082 * s, 0.0, 0.0),
                (0.014 * s, cx, -0.062 * s, 0.043 * s, 0.088 * s, 0.0, 0.0),
            ]
            parts.append(create_loft_mesh(f"{prefix}_fsole_{side}", sole_sec, shoe_mat, segs=18, subdiv=1))
            foot_sec = [
                (0.015 * s, cx, -0.058 * s, 0.038 * s, 0.095 * s, 0.0, 0.0),
                (0.052 * s, cx, -0.025 * s, 0.036 * s, 0.072 * s, 0.0, 0.0),
                (0.088 * s, cx, 0.008 * s, 0.033 * s, 0.042 * s, 0.0, 0.0),
                (0.125 * s, cx, 0.008 * s, 0.034 * s, 0.038 * s, 0.0, 0.0),
            ]
            parts.append(create_loft_mesh(f"{prefix}_foot_{side}", foot_sec, skin_mat, segs=18, subdiv=1))
            # Ankle strap + toe strap
            for sz, sy in ((0.096 * s, 0.006 * s), (0.032 * s, -0.090 * s)):
                bpy.ops.mesh.primitive_torus_add(
                    major_segments=16, minor_segments=8,
                    major_radius=0.038 * s, minor_radius=0.005 * s,
                    location=(cx, sy, sz),
                )
                st = bpy.context.active_object
                st.data.materials.append(shoe_mat)
                parts.append(st)
        else:
            sole_sec = [
                (0.000, cx, -0.046 * s, 0.044 * s, 0.118 * s, 0.0, 0.0),
                (heel_h, cx, -0.046 * s, 0.045 * s, 0.119 * s, 0.0, 0.0),
                (0.042 * s, cx, -0.040 * s, 0.042 * s, 0.104 * s, 0.0, 0.0),
            ]
            parts.append(create_loft_mesh(f"{prefix}_flat_{side}", sole_sec, shoe_mat, segs=20, subdiv=1))
            ankle_sec = [
                (0.038 * s, cx, 0.000, 0.034 * s, 0.046 * s, 0.0, 0.0),
                (0.105 * s, cx, 0.008 * s, 0.034 * s, 0.039 * s, 0.0, 0.0),
            ]
            parts.append(create_loft_mesh(f"{prefix}_ank_{side}", ankle_sec, skin_mat, segs=16, subdiv=1))
    joined = join_objects(parts, f"{prefix}_footwear")
    bind_to_armature(joined, arm_obj, lambda co: {("Foot_L" if co.x >= 0 else "Foot_R"): 1.0})
    return joined


# ============================================================
# 3D ACCESSORIES (SPECTACLES, BACKPACK, ID LANYARD, JEWELLERY)
# ============================================================
def build_spectacles(prefix, frame_mat, lens_mat, arm_obj, s=1.0):
    parts = []
    ey = -0.095 * s
    ez = 1.601 * s
    for sx in (1.0, -1.0):
        # Outer black rim
        bpy.ops.mesh.primitive_torus_add(
            major_segments=20, minor_segments=8,
            major_radius=0.0215 * s, minor_radius=0.0026 * s,
            location=(sx * 0.033 * s, ey, ez),
            rotation=(math.radians(90), 0, 0),
        )
        rim = bpy.context.active_object
        rim.scale = (1.12, 0.86, 1.0)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        rim.data.materials.append(frame_mat)
        parts.append(rim)

        # Subtle lens disc
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=18, radius=0.020 * s, depth=0.0015 * s,
            location=(sx * 0.033 * s, ey, ez),
            rotation=(math.radians(90), 0, 0),
        )
        lens = bpy.context.active_object
        lens.scale = (1.10, 0.84, 1.0)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        lens.data.materials.append(lens_mat)
        parts.append(lens)

        # Temple arm back to ear
        t_pts = [
            ((sx * 0.056 * s, ey, ez + 0.003 * s), 0.0024 * s, 0.0024 * s),
            ((sx * 0.074 * s, -0.038 * s, ez + 0.004 * s), 0.0024 * s, 0.0024 * s),
            ((sx * 0.075 * s, 0.014 * s, ez + 0.001 * s), 0.0024 * s, 0.0024 * s),
        ]
        parts.append(create_tube_along_points(f"{prefix}_temple_{sx}", t_pts, frame_mat, segs=6, subdiv=0))

    # Nose bridge
    b_pts = [
        ((-0.011 * s, ey - 0.002 * s, ez + 0.002 * s), 0.0022 * s, 0.0022 * s),
        ((0.0, ey - 0.005 * s, ez + 0.004 * s), 0.0022 * s, 0.0022 * s),
        ((0.011 * s, ey - 0.002 * s, ez + 0.002 * s), 0.0022 * s, 0.0022 * s),
    ]
    parts.append(create_tube_along_points(f"{prefix}_bridge", b_pts, frame_mat, segs=6, subdiv=0))

    joined = join_objects(parts, f"{prefix}_spectacles")
    bind_to_armature(joined, arm_obj, lambda _co: {"Head": 1.0})
    return joined


def build_backpack(prefix, pack_mat, arm_obj, torso_weights, s=1.0, body_w=1.0):
    parts = []
    by = 0.145 * s * body_w
    pack_sec = [
        (0.99 * s, 0.0, by + 0.01 * s, 0.135 * s, 0.075 * s, 0.012 * s, 0.0),
        (1.12 * s, 0.0, by + 0.015 * s, 0.155 * s, 0.088 * s, 0.014 * s, 0.0),
        (1.26 * s, 0.0, by + 0.008 * s, 0.148 * s, 0.080 * s, 0.010 * s, 0.0),
        (1.36 * s, 0.0, by - 0.008 * s, 0.118 * s, 0.056 * s, 0.004 * s, 0.0),
    ]
    parts.append(create_loft_mesh(f"{prefix}_pack_main", pack_sec, pack_mat, segs=20, subdiv=1))
    # Front pocket on back of pack
    pock_sec = [
        (1.01 * s, 0.0, by + 0.095 * s, 0.110 * s, 0.032 * s, 0.008 * s, 0.0),
        (1.15 * s, 0.0, by + 0.098 * s, 0.115 * s, 0.030 * s, 0.006 * s, 0.0),
        (1.18 * s, 0.0, by + 0.085 * s, 0.098 * s, 0.018 * s, 0.0, 0.0),
    ]
    parts.append(create_loft_mesh(f"{prefix}_pack_pock", pock_sec, pack_mat, segs=16, subdiv=1))
    # Two shoulder straps curving over shoulders down chest
    for sx in (1.0, -1.0):
        st_pts = [
            ((sx * 0.115 * s * body_w, by - 0.01 * s, 1.34 * s), 0.022 * s, 0.008 * s),
            ((sx * 0.125 * s * body_w, 0.01 * s, 1.40 * s), 0.022 * s, 0.008 * s),
            ((sx * 0.130 * s * body_w, -0.098 * s * body_w, 1.29 * s), 0.022 * s, 0.008 * s),
            ((sx * 0.140 * s * body_w, -0.092 * s * body_w, 1.12 * s), 0.019 * s, 0.007 * s),
            ((sx * 0.145 * s * body_w, 0.04 * s, 1.03 * s), 0.016 * s, 0.007 * s),
        ]
        parts.append(create_tube_along_points(f"{prefix}_strap_{sx}", st_pts, pack_mat, segs=8, subdiv=0))
    joined = join_objects(parts, f"{prefix}_backpack")
    bind_to_armature(joined, arm_obj, torso_weights)
    return joined


def build_id_lanyard(prefix, strap_mat, card_mat, arm_obj, torso_weights, s=1.0, body_w=1.0):
    parts = []
    cy_f = -0.106 * s * body_w
    pts = [
        ((-0.052 * s, 0.010 * s, 1.42 * s), 0.0055 * s, 0.003 * s),
        ((-0.048 * s, cy_f * 0.85, 1.32 * s), 0.0055 * s, 0.003 * s),
        ((0.0, cy_f * 1.06, 1.18 * s), 0.0055 * s, 0.003 * s),
        ((0.048 * s, cy_f * 0.85, 1.32 * s), 0.0055 * s, 0.003 * s),
        ((0.052 * s, 0.010 * s, 1.42 * s), 0.0055 * s, 0.003 * s),
    ]
    parts.append(create_tube_along_points(f"{prefix}_lanyard", pts, strap_mat, segs=6, subdiv=0))
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, cy_f * 1.08, 1.135 * s))
    card = bpy.context.active_object
    card.scale = (0.044 * s, 0.006 * s, 0.068 * s)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    card.data.materials.append(card_mat)
    parts.append(card)
    joined = join_objects(parts, f"{prefix}_id_card")
    bind_to_armature(joined, arm_obj, torso_weights)
    return joined


def build_gold_hoops_necklace(prefix, gold_mat, arm_obj, s=1.0, hoops=True, necklace=True):
    parts = []
    if hoops:
        for sx in (1.0, -1.0):
            bpy.ops.mesh.primitive_torus_add(
                major_segments=16, minor_segments=8,
                major_radius=0.013 * s, minor_radius=0.0018 * s,
                location=(sx * 0.080 * s, 0.005 * s, 1.564 * s),
                rotation=(0, math.radians(90), 0),
            )
            h = bpy.context.active_object
            h.data.materials.append(gold_mat)
            parts.append(h)
    if necklace:
        n_pts = []
        for i in range(15):
            a = -math.pi * 0.52 + (i / 14.0) * math.pi * 1.04
            nx = math.sin(a) * 0.056 * s
            ny = -math.cos(a) * 0.058 * s - 0.012 * s
            nz = 1.405 * s - math.cos(a) * 0.032 * s
            n_pts.append(((nx, ny, nz), 0.0022 * s, 0.0022 * s))
        parts.append(create_tube_along_points(f"{prefix}_neck_chain", n_pts, gold_mat, segs=6, subdiv=0))
    if parts:
        joined = join_objects(parts, f"{prefix}_jewellery")
        bind_to_armature(joined, arm_obj, lambda co: {"Head": 1.0} if co.z > 1.49 * s else {"Chest": 1.0})


# ============================================================
# DISTINCT 3D HAIRSTYLE BUILDERS
# ============================================================
def build_hairstyle(prefix, style, hair_mat, arm_obj, s=1.0, accessory_mat=None):
    parts = []

    if style == "thattam":
        # Mubi's sculpted draped mauve/plum headscarf (covers hair, wraps chin/neck, drapes over chest & back)
        hood_sec = [
            (1.445 * s, 0.0, 0.002 * s, 0.068 * s, 0.072 * s, 0.010 * s, 0.010 * s),
            (1.488 * s, 0.0, 0.006 * s, 0.078 * s, 0.088 * s, 0.014 * s, -0.024 * s),
            (1.545 * s, 0.0, 0.016 * s, 0.088 * s, 0.102 * s, 0.018 * s, -0.055 * s),
            (1.608 * s, 0.0, 0.014 * s, 0.092 * s, 0.108 * s, 0.020 * s, -0.048 * s),
            (1.668 * s, 0.0, 0.008 * s, 0.089 * s, 0.106 * s, 0.016 * s, -0.008 * s),
            (1.714 * s, 0.0, 0.008 * s, 0.064 * s, 0.080 * s, 0.008 * s, 0.004 * s),
            (1.734 * s, 0.0, 0.008 * s, 0.024 * s, 0.030 * s, 0.0, 0.0),
        ]
        hood = create_loft_mesh(f"{prefix}_thattam_hood", hood_sec, hair_mat, cap_bottom=False, segs=36, subdiv=1)
        assign_weights(hood, lambda co: {"Head": 1.0} if co.z > 1.49 * s else {"Neck": 0.6, "Chest": 0.4})
        parts.append(hood)

        # Draped neck fold wrap + front & back cascading scarf panels
        for k in range(3):
            wrap_pts = []
            for i in range(15):
                a = -math.pi * 0.68 + (i / 14.0) * math.pi * 1.36
                wx = math.sin(a) * (0.085 + k * 0.008) * s
                wy = -math.cos(a) * (0.082 + k * 0.008) * s
                wz = (1.445 - k * 0.030) * s - math.cos(a) * 0.022 * s
                wrap_pts.append(((wx, wy, wz), 0.018 * s, 0.012 * s))
            w_o = create_tube_along_points(f"{prefix}_thattam_wrap_{k}", wrap_pts, hair_mat, segs=10, subdiv=1)
            assign_weights(w_o, lambda _co: {"Chest": 0.75, "Neck": 0.25})
            parts.append(w_o)

        # Front left-side drape & back double drape panels
        drapes = [
            ((0.068 * s, -0.095 * s, 1.40 * s), (0.075 * s, -0.118 * s, 1.24 * s), (0.072 * s, -0.114 * s, 1.05 * s)),
            ((0.055 * s, 0.088 * s, 1.42 * s), (0.072 * s, 0.112 * s, 1.22 * s), (0.075 * s, 0.110 * s, 1.02 * s)),
            ((-0.055 * s, 0.088 * s, 1.42 * s), (-0.072 * s, 0.112 * s, 1.22 * s), (-0.075 * s, 0.110 * s, 1.02 * s)),
        ]
        for idx, (p0, p1, p2) in enumerate(drapes):
            d_o = create_tube_along_points(
                f"{prefix}_thattam_drape_{idx}",
                [(p0, 0.042 * s, 0.014 * s), (p1, 0.048 * s, 0.014 * s), (p2, 0.044 * s, 0.012 * s)],
                hair_mat,
                segs=10,
                subdiv=1,
            )
            assign_weights(d_o, lambda _co: {"Chest": 0.7, "Spine": 0.3})
            parts.append(d_o)

        joined = join_objects(parts, f"{prefix}_thattam")
        attach_armature(joined, arm_obj)
        return joined

    # Base scalp volume cap for all hair styles (flush above hairline, never covers face)
    cap_sec = [
        (1.530 * s, 0.0, 0.036 * s, 0.074 * s, 0.078 * s, 0.012 * s, -0.064 * s),
        (1.590 * s, 0.0, 0.024 * s, 0.084 * s, 0.095 * s, 0.016 * s, -0.044 * s),
        (1.644 * s, 0.0, 0.012 * s, 0.088 * s, 0.103 * s, 0.015 * s, -0.014 * s),
        (1.686 * s, 0.0, 0.008 * s, 0.083 * s, 0.098 * s, 0.012 * s, 0.002 * s),
        (1.714 * s, 0.0, 0.008 * s, 0.056 * s, 0.070 * s, 0.006 * s, 0.0),
        (1.728 * s, 0.0, 0.009 * s, 0.022 * s, 0.026 * s, 0.0, 0.0),
    ]
    cap_obj = create_loft_mesh(f"{prefix}_hair_cap", cap_sec, hair_mat, cap_bottom=False, segs=32, subdiv=1)
    assign_weights(cap_obj, lambda _co: {"Head": 1.0})
    parts.append(cap_obj)

    if style == "high_ponytail":
        # Anusree: voluminous high ponytail + soft framing wisps
        for sx in (1.0, -1.0):
            for j in range(3):
                pts = [
                    ((sx * (0.014 + j * 0.014) * s, -0.064 * s + j * 0.006 * s, (1.674 - j * 0.008) * s), 0.010 * s, 0.007 * s),
                    ((sx * (0.068 + j * 0.005) * s, -0.030 * s + j * 0.005 * s, (1.630 - j * 0.014) * s), 0.009 * s, 0.007 * s),
                    ((sx * 0.072 * s, -0.014 * s, (1.555 - j * 0.015) * s), 0.006 * s, 0.005 * s),
                ]
                o = create_tube_along_points(f"{prefix}_wisp_{sx}_{j}", pts, hair_mat, segs=8, subdiv=1)
                assign_weights(o, lambda _co: {"Head": 1.0})
                parts.append(o)
        # Voluminous high ponytail cascading from crown-back
        for k in range(7):
            ang = (k / 7.0) * math.pi * 2.0
            ox = math.cos(ang) * 0.026 * s
            oy = math.sin(ang) * 0.022 * s
            pts = [
                ((ox * 0.3, 0.088 * s, 1.695 * s), 0.022 * s, 0.022 * s),
                ((ox * 0.9, 0.145 * s + oy * 0.5, 1.715 * s), 0.030 * s, 0.028 * s),
                ((ox * 1.3, 0.168 * s + oy, 1.595 * s), 0.032 * s, 0.028 * s),
                ((ox * 1.4, 0.158 * s + oy, 1.430 * s), 0.026 * s, 0.022 * s),
                ((ox * 1.2, 0.148 * s + oy * 0.8, 1.290 * s), 0.014 * s, 0.012 * s),
            ]
            po = create_tube_along_points(f"{prefix}_hpony_{k}", pts, hair_mat, segs=8, subdiv=1)
            assign_weights(po, lambda co: {"Head": 1.0 - smoothstep(1.66 * s, 1.48 * s, co.z), "HairTop": smoothstep(1.66 * s, 1.48 * s, co.z)})
            parts.append(po)

    elif style == "side_ponytail":
        # Farah: soft side bangs + side ponytail draped over left shoulder
        for sx in (1.0, -1.0):
            for j in range(3):
                pts = [
                    ((sx * (0.012 + j * 0.014) * s, -0.064 * s + j * 0.005 * s, (1.672 - j * 0.008) * s), 0.011 * s, 0.008 * s),
                    ((sx * 0.072 * s, -0.020 * s, (1.620 - j * 0.012) * s), 0.011 * s, 0.008 * s),
                    ((sx * 0.078 * s, 0.030 * s, 1.545 * s), 0.010 * s, 0.008 * s),
                ]
                o = create_tube_along_points(f"{prefix}_bang_{sx}_{j}", pts, hair_mat, segs=8, subdiv=1)
                assign_weights(o, lambda _co: {"Head": 1.0})
                parts.append(o)
        for k in range(5):
            ox = (k - 2) * 0.012 * s
            oy = (k % 2) * 0.012 * s
            pts = [
                ((0.055 * s, 0.078 * s, 1.570 * s), 0.022 * s, 0.020 * s),
                ((0.102 * s + ox, 0.048 * s + oy, 1.485 * s), 0.028 * s, 0.025 * s),
                ((0.118 * s + ox, -0.022 * s + oy, 1.385 * s), 0.026 * s, 0.022 * s),
                ((0.110 * s + ox, -0.072 * s + oy, 1.275 * s), 0.018 * s, 0.015 * s),
            ]
            po = create_tube_along_points(f"{prefix}_spony_{k}", pts, hair_mat, segs=8, subdiv=1)
            assign_weights(po, lambda co: {"Head": 1.0 - smoothstep(1.54 * s, 1.40 * s, co.z), "Chest": smoothstep(1.54 * s, 1.40 * s, co.z)})
            parts.append(po)

    elif style == "butterfly_long":
        # Aysel & Anagha: long voluminous butterfly-layered hair framing face & cascading past mid-back
        for i in range(18):
            frac = i / 17.0
            ang = math.pi * 0.16 + frac * math.pi * 1.68  # wraps sides & back, open at face
            if abs(math.sin(ang)) < 0.35 and math.cos(ang) < 0:
                continue
            ca, sa = math.cos(ang), math.sin(ang)
            r0 = 0.082 * s
            x0, y0 = sa * r0, ca * r0 + 0.012 * s
            # Slight outward butterfly wave at shoulders
            x1 = sa * (0.116 * s)
            y1 = ca * (0.112 * s) + 0.024 * s
            x2 = sa * (0.128 * s)
            y2 = ca * (0.122 * s) + 0.028 * s
            z_end = (1.16 + 0.06 * abs(sa)) * s
            pts = [
                ((x0 * 0.82, y0 * 0.82, 1.685 * s), 0.018 * s, 0.015 * s),
                ((x0 * 1.04, y0 * 1.04, 1.600 * s), 0.024 * s, 0.020 * s),
                ((x1, y1, 1.460 * s), 0.028 * s, 0.022 * s),
                ((x2, y2, 1.320 * s), 0.026 * s, 0.020 * s),
                ((x2 * 0.96, y2 * 0.96, z_end), 0.015 * s, 0.012 * s),
            ]
            st = create_tube_along_points(f"{prefix}_bfly_{i}", pts, hair_mat, segs=8, subdiv=1)
            assign_weights(st, lambda co: {"Head": 1.0 - smoothstep(1.52 * s, 1.36 * s, co.z), "Chest": smoothstep(1.52 * s, 1.36 * s, co.z)})
            parts.append(st)

    elif style == "curly_long":
        # Mariya: long voluminous curly black hair cascading past shoulders & mid-back
        for i in range(24):
            frac = i / 23.0
            ang = -math.pi * 0.72 + frac * math.pi * 1.44
            sa, ca = math.sin(ang), math.cos(ang)
            pts = []
            for step in range(7):
                t = step / 6.0
                z = (1.695 - t * 0.52) * s
                wave_x = math.sin(t * math.pi * 5.0 + i * 1.1) * 0.014 * s
                wave_y = math.cos(t * math.pi * 5.0 + i * 0.9) * 0.012 * s
                rad = (0.082 + t * 0.056) * s
                px = sa * rad + wave_x
                py = ca * rad + 0.020 * s + wave_y
                r_tube = (0.024 if step < 5 else 0.014) * s
                pts.append(((px, py, z), r_tube, r_tube * 0.88))
            st = create_tube_along_points(f"{prefix}_curl_{i}", pts, hair_mat, segs=7, subdiv=1)
            assign_weights(st, lambda co: {"Head": 1.0 - smoothstep(1.52 * s, 1.36 * s, co.z), "Chest": smoothstep(1.52 * s, 1.36 * s, co.z)})
            parts.append(st)

    elif style == "neat_ponytail":
        # Gouri & Aiswarya: neat parted crown + soft wisps + low-mid ponytail
        for sx in (1.0, -1.0):
            for j in range(3):
                pts = [
                    ((sx * (0.012 + j * 0.014) * s, -0.064 * s + j * 0.005 * s, (1.672 - j * 0.008) * s), 0.011 * s, 0.008 * s),
                    ((sx * 0.072 * s, -0.022 * s, (1.622 - j * 0.010) * s), 0.011 * s, 0.008 * s),
                    ((sx * 0.076 * s, 0.036 * s, 1.552 * s), 0.010 * s, 0.008 * s),
                ]
                o = create_tube_along_points(f"{prefix}_wisp_{sx}_{j}", pts, hair_mat, segs=8, subdiv=1)
                assign_weights(o, lambda _co: {"Head": 1.0})
                parts.append(o)
        for k in range(5):
            ox = (k - 2) * 0.013 * s
            oy = abs(k - 2) * 0.006 * s
            pts = [
                ((ox * 0.4, 0.095 * s, 1.575 * s), 0.022 * s, 0.020 * s),
                ((ox, 0.125 * s + oy, 1.480 * s), 0.026 * s, 0.022 * s),
                ((ox * 1.1, 0.126 * s + oy, 1.360 * s), 0.022 * s, 0.018 * s),
                ((ox * 0.9, 0.120 * s + oy, 1.260 * s), 0.013 * s, 0.011 * s),
            ]
            po = create_tube_along_points(f"{prefix}_npony_{k}", pts, hair_mat, segs=8, subdiv=1)
            assign_weights(po, lambda co: {"Head": 1.0 - smoothstep(1.54 * s, 1.40 * s, co.z), "Chest": smoothstep(1.54 * s, 1.40 * s, co.z)})
            parts.append(po)

    elif style == "curly_male":
        # Aravind & Amal: voluminous curly black hair built from layered curly wave clusters
        rng = np.random.default_rng(77 if prefix == "aravind" else 88)
        for i in range(34):
            theta = rng.uniform(-math.pi * 0.85, math.pi * 0.85)
            elev = rng.uniform(0.08, 1.35)
            r = 0.092 * s
            cx = math.sin(theta) * math.cos(elev) * r * 1.04
            cy = math.cos(theta) * math.cos(elev) * r * 1.12 + 0.008 * s
            cz = 1.615 * s + math.sin(elev) * 0.122 * s
            if cy < -0.068 * s and cz < 1.648 * s:
                continue
            bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=rng.uniform(0.024, 0.036) * s, location=(cx, cy, cz))
            curl = bpy.context.active_object
            curl.scale = (rng.uniform(0.85, 1.25), rng.uniform(0.85, 1.25), rng.uniform(0.75, 1.15))
            bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
            curl.data.materials.append(hair_mat)
            for p in curl.data.polygons:
                p.use_smooth = True
            assign_weights(curl, lambda co: {"Head": 0.65, "HairTop": 0.35} if co.z > 1.66 * s else {"Head": 1.0})
            parts.append(curl)

    else:
        # wavy_male (Firoz, Soorya, Joe) or normal_male (Kiran): layered swept hair ribbons
        vol = 1.12 if style == "wavy_male" else 1.00
        for i in range(18):
            frac = i / 17.0
            sx = -0.075 + frac * 0.150
            pts = [
                ((sx * s, -0.074 * s * vol, (1.662 + (1.0 - abs(sx) / 0.08) * 0.032) * s), 0.016 * s * vol, 0.012 * s * vol),
                ((sx * 1.08 * s, -0.015 * s, (1.716 + (1.0 - abs(sx) / 0.08) * 0.022) * s), 0.020 * s * vol, 0.015 * s * vol),
                ((sx * 1.05 * s, 0.062 * s, (1.696 - abs(sx) * 0.25) * s), 0.020 * s * vol, 0.015 * s * vol),
                ((sx * 0.92 * s, 0.098 * s, 1.608 * s), 0.017 * s * vol, 0.013 * s * vol),
                ((sx * 0.80 * s, 0.090 * s, 1.545 * s), 0.012 * s, 0.010 * s),
            ]
            st = create_tube_along_points(f"{prefix}_mstrand_{i}", pts, hair_mat, segs=7, subdiv=1)
            assign_weights(st, lambda co: {"Head": 0.65, "HairTop": 0.35} if co.z > 1.67 * s else {"Head": 1.0})
            parts.append(st)

    joined = join_objects(parts, f"{prefix}_hair")
    attach_armature(joined, arm_obj)
    return joined


# ============================================================
# CLOTHING BUILDERS (FEMALE DRESS / KURTI / TOPS & MALE TEES / HOODIE / SHIRTS)
# ============================================================
def build_female_outfit(cfg, mats, arm_obj, torso_weights, arm_weights, torso_leg_weights, s, bw, slim):
    prefix = cfg["id"]
    outfit = cfg["outfit"]
    top_mat = mats["top"]
    bot_mat = mats["bottom"]
    skin_mat = mats["skin"]

    # 1. Legs / Pants / Leggings / Bare legs (for Anusree's knee-length dress)
    for sx, side in ((1.0, "L"), (-1.0, "R")):
        cx = sx * 0.090 * s * (1.0 + (bw - 1.0) * 0.55)
        if outfit == "wrap_dress":
            # Anusree: sculpted bare legs below knee-length maroon wrap dress
            leg_sec = [
                (0.085 * s, cx, 0.008 * s, 0.034 * s * slim, 0.038 * s * slim, 0.0, 0.0),
                (0.280 * s, cx, 0.010 * s, 0.048 * s * slim, 0.052 * s * slim, 0.006 * s, 0.0),
                (0.475 * s, cx, -0.002 * s, 0.048 * s * slim, 0.050 * s * slim, 0.0, 0.0),
                (0.620 * s, cx, 0.000, 0.064 * s * bw, 0.068 * s * bw, 0.006 * s, 0.0),
            ]
            leg_obj = create_loft_mesh(f"{prefix}_leg_{side}", leg_sec, skin_mat, segs=22, subdiv=1)
        elif outfit == "flared_jeans":
            # Aysel: light-blue flared/bootcut jeans
            leg_sec = [
                (0.055 * s, cx, -0.006 * s, 0.088 * s * bw, 0.094 * s * bw, 0.0, 0.0),
                (0.240 * s, cx, 0.002 * s, 0.072 * s * bw, 0.078 * s * bw, 0.0, 0.0),
                (0.470 * s, cx, 0.000, 0.060 * s * bw, 0.064 * s * bw, 0.0, 0.0),
                (0.690 * s, cx, 0.002 * s, 0.076 * s * bw, 0.080 * s * bw, 0.008 * s, 0.0),
                (0.860 * s, cx, 0.002 * s, 0.086 * s * bw, 0.088 * s * bw, 0.010 * s, 0.0),
            ]
            leg_obj = create_loft_mesh(f"{prefix}_leg_{side}", leg_sec, bot_mat, segs=22, subdiv=1)
        else:
            # Slim jeans or churidar leggings
            fl = 1.06 if "jeans" in outfit else 0.94
            leg_sec = [
                (0.060 * s, cx, 0.004 * s, 0.046 * s * slim * fl, 0.050 * s * slim * fl, 0.0, 0.0),
                (0.280 * s, cx, 0.008 * s, 0.056 * s * bw * fl, 0.060 * s * bw * fl, 0.004 * s, 0.0),
                (0.475 * s, cx, 0.000, 0.056 * s * bw * fl, 0.058 * s * bw * fl, 0.0, 0.0),
                (0.700 * s, cx, 0.002 * s, 0.078 * s * bw, 0.082 * s * bw, 0.008 * s, 0.0),
                (0.870 * s, cx, 0.002 * s, 0.088 * s * bw, 0.090 * s * bw, 0.010 * s, 0.0),
            ]
            leg_obj = create_loft_mesh(f"{prefix}_leg_{side}", leg_sec, bot_mat, segs=22, subdiv=1)
        bind_to_armature(leg_obj, arm_obj, torso_leg_weights)

    # 2. Pelvis / Waistband / Skirt / Kurti / Top
    if outfit == "wrap_dress":
        # Anusree: maroon puff-sleeve wrap dress + black waist belt
        dress_sec = [
            (0.560 * s, 0.0, 0.002 * s, 0.188 * s * bw, 0.132 * s * bw, 0.012 * s, 0.010 * s),
            (0.740 * s, 0.0, 0.002 * s, 0.178 * s * bw, 0.124 * s * bw, 0.018 * s, 0.008 * s),
            (0.900 * s, 0.0, 0.004 * s, 0.168 * s * bw, 0.118 * s * bw, 0.022 * s, 0.004 * s),
            (1.030 * s, 0.0, 0.000, 0.124 * s * bw, 0.090 * s * bw, 0.006 * s, 0.004 * s),
            (1.180 * s, 0.0, -0.004 * s, 0.152 * s * bw, 0.106 * s * bw, 0.004 * s, 0.030 * s),
            (1.310 * s, 0.0, 0.000, 0.162 * s * bw, 0.096 * s * bw, 0.004 * s, 0.012 * s),
            (1.385 * s, 0.0, 0.002 * s, 0.135 * s * bw, 0.080 * s * bw, 0.0, 0.002 * s),
        ]
        dress = create_loft_mesh(f"{prefix}_dress", dress_sec, top_mat, cap_bottom=False, segs=36, subdiv=1)
        bind_to_armature(dress, arm_obj, torso_leg_weights)

        # Black waist belt + gold buckle
        belt_sec = [
            (1.015 * s, 0.0, 0.0, 0.130 * s * bw, 0.095 * s * bw, 0.006 * s, 0.004 * s),
            (1.048 * s, 0.0, 0.0, 0.130 * s * bw, 0.095 * s * bw, 0.006 * s, 0.004 * s),
        ]
        belt = create_loft_mesh(f"{prefix}_belt", belt_sec, mats["accent"], segs=28, subdiv=0)
        bind_to_armature(belt, arm_obj, torso_weights)
        # Puff short sleeves
        for sx, side in ((1.0, "L"), (-1.0, "R")):
            sl_pts = [
                ((sx * 0.145 * s * bw, 0.002 * s, 1.370 * s), 0.068 * s, 0.066 * s),
                ((sx * 0.194 * s * bw, 0.002 * s, 1.320 * s), 0.072 * s, 0.070 * s),
                ((sx * 0.214 * s * bw, 0.004 * s, 1.235 * s), 0.052 * s, 0.052 * s),
            ]
            sl = create_tube_along_points(f"{prefix}_sleeve_{side}", sl_pts, top_mat, segs=16, subdiv=1)
            bind_to_armature(sl, arm_obj, arm_weights(side))

    elif outfit in ("kurti_jeans", "kurti_churidar"):
        # Hip bridge for pants under kurti
        hip_sec = [
            (0.820 * s, 0.0, 0.002 * s, 0.174 * s * bw, 0.114 * s * bw, 0.018 * s, 0.0),
            (0.960 * s, 0.0, 0.002 * s, 0.162 * s * bw, 0.106 * s * bw, 0.012 * s, 0.0),
        ]
        bind_to_armature(create_loft_mesh(f"{prefix}_hips", hip_sec, bot_mat, segs=26, subdiv=1), arm_obj, torso_leg_weights)

        # Long knee/mid-thigh kurti
        hem_z = 0.62 * s if outfit == "kurti_churidar" else 0.68 * s
        kurti_sec = [
            (hem_z, 0.0, 0.002 * s, 0.205 * s * bw, 0.140 * s * bw, 0.012 * s, 0.006 * s),
            (0.840 * s, 0.0, 0.002 * s, 0.184 * s * bw, 0.126 * s * bw, 0.018 * s, 0.006 * s),
            (1.020 * s, 0.0, 0.000, 0.140 * s * bw, 0.098 * s * bw, 0.008 * s, 0.006 * s),
            (1.185 * s, 0.0, -0.004 * s, 0.156 * s * bw, 0.110 * s * bw, 0.004 * s, 0.028 * s),
            (1.320 * s, 0.0, 0.000, 0.166 * s * bw, 0.098 * s * bw, 0.004 * s, 0.012 * s),
            (1.392 * s, 0.0, 0.002 * s, 0.138 * s * bw, 0.082 * s * bw, 0.0, 0.002 * s),
        ]
        bind_to_armature(create_loft_mesh(f"{prefix}_kurti", kurti_sec, top_mat, cap_bottom=False, segs=36, subdiv=1), arm_obj, torso_leg_weights)

        # 3/4 kurti sleeves
        for sx, side in ((1.0, "L"), (-1.0, "R")):
            sl_pts = [
                ((sx * 0.145 * s * bw, 0.002 * s, 1.368 * s), 0.064 * s * bw, 0.062 * s * bw),
                ((sx * 0.192 * s * bw, 0.002 * s, 1.335 * s), 0.058 * s * bw, 0.056 * s * bw),
                ((sx * 0.218 * s * bw, 0.004 * s, 1.215 * s), 0.052 * s * bw, 0.050 * s * bw),
                ((sx * 0.242 * s * bw, 0.004 * s, 1.045 * s), 0.044 * s * bw, 0.043 * s * bw),
            ]
            bind_to_armature(create_tube_along_points(f"{prefix}_sleeve_{side}", sl_pts, top_mat, segs=16, subdiv=1), arm_obj, arm_weights(side))

        # Draped shawl / dupatta if present
        if "dupatta" in mats:
            dup_mat = mats["dupatta"]
            d_parts = []
            # Draped loop across chest + over left shoulder down back
            d_pts = [
                ((0.125 * s * bw, 0.085 * s, 0.94 * s), 0.048 * s, 0.012 * s),
                ((0.125 * s * bw, 0.095 * s, 1.24 * s), 0.052 * s, 0.014 * s),
                ((0.115 * s * bw, 0.010 * s, 1.40 * s), 0.048 * s, 0.014 * s),
                ((0.095 * s * bw, -0.115 * s * bw, 1.26 * s), 0.052 * s, 0.014 * s),
                ((0.000, -0.132 * s * bw, 1.13 * s), 0.056 * s, 0.014 * s),
                ((-0.105 * s * bw, -0.112 * s * bw, 1.26 * s), 0.050 * s, 0.014 * s),
                ((-0.115 * s * bw, 0.010 * s, 1.40 * s), 0.046 * s, 0.014 * s),
                ((-0.120 * s * bw, 0.095 * s, 1.18 * s), 0.048 * s, 0.014 * s),
                ((-0.120 * s * bw, 0.090 * s, 0.88 * s), 0.044 * s, 0.012 * s),
            ]
            d_parts.append(create_tube_along_points(f"{prefix}_dupatta", d_pts, dup_mat, segs=10, subdiv=1))
            bind_to_armature(join_objects(d_parts, f"{prefix}_shawl"), arm_obj, torso_weights)

    else:
        # Modern tops: flared_jeans (Aysel), crop_top_jeans (Anagha), button_shirt_jeans (Mariya)
        hip_top = 1.015 * s if outfit == "crop_top_jeans" else 1.000 * s
        hip_sec = [
            (0.820 * s, 0.0, 0.002 * s, 0.176 * s * bw, 0.118 * s * bw, 0.020 * s, 0.004 * s),
            (0.920 * s, 0.0, 0.002 * s, 0.168 * s * bw, 0.112 * s * bw, 0.016 * s, 0.004 * s),
            (hip_top, 0.0, 0.000, 0.136 * s * bw, 0.096 * s * bw, 0.008 * s, 0.004 * s),
        ]
        bind_to_armature(create_loft_mesh(f"{prefix}_jeans_hips", hip_sec, bot_mat, segs=30, subdiv=1), arm_obj, torso_leg_weights)

        if outfit == "crop_top_jeans":
            # Subtle bare midriff strip between high-waist jeans and lilac ribbed crop top
            mid_sec = [
                (1.005 * s, 0.0, 0.0, 0.124 * s * bw, 0.088 * s * bw, 0.006 * s, 0.004 * s),
                (1.065 * s, 0.0, 0.0, 0.122 * s * bw, 0.086 * s * bw, 0.005 * s, 0.004 * s),
            ]
            bind_to_armature(create_loft_mesh(f"{prefix}_midriff", mid_sec, skin_mat, segs=24, subdiv=1), arm_obj, torso_weights)

        top_bot = 1.058 * s if outfit == "crop_top_jeans" else (0.935 * s if outfit == "button_shirt_jeans" else 0.985 * s)
        top_sec = [
            (top_bot, 0.0, 0.000, 0.145 * s * bw, 0.104 * s * bw, 0.008 * s, 0.008 * s),
            (1.100 * s, 0.0, -0.002 * s, 0.140 * s * bw, 0.102 * s * bw, 0.006 * s, 0.014 * s),
            (1.200 * s, 0.0, -0.004 * s, 0.160 * s * bw, 0.114 * s * bw, 0.004 * s, 0.032 * s),
            (1.320 * s, 0.0, 0.000, 0.168 * s * bw, 0.100 * s * bw, 0.004 * s, 0.012 * s),
            (1.390 * s, 0.0, 0.002 * s, 0.138 * s * bw, 0.082 * s * bw, 0.0, 0.002 * s),
        ]
        bind_to_armature(create_loft_mesh(f"{prefix}_top", top_sec, top_mat, cap_bottom=False, segs=36, subdiv=1), arm_obj, torso_weights)

        # Sleeves (long for Aysel, 3/4 for Anagha & Mariya)
        sl_end_z = 0.910 * s if outfit == "flared_jeans" else 1.030 * s
        for sx, side in ((1.0, "L"), (-1.0, "R")):
            sl_pts = [
                ((sx * 0.145 * s * bw, 0.002 * s, 1.368 * s), 0.064 * s * bw, 0.062 * s * bw),
                ((sx * 0.194 * s * bw, 0.002 * s, 1.335 * s), 0.058 * s * bw, 0.056 * s * bw),
                ((sx * 0.222 * s * bw, 0.004 * s, 1.185 * s), 0.050 * s * bw, 0.049 * s * bw),
                ((sx * 0.252 * s * bw, 0.003 * s, sl_end_z), 0.040 * s * bw, 0.039 * s * bw),
            ]
            bind_to_armature(create_tube_along_points(f"{prefix}_sleeve_{side}", sl_pts, top_mat, segs=16, subdiv=1), arm_obj, arm_weights(side))


def build_male_outfit(cfg, mats, arm_obj, torso_weights, arm_weights, torso_leg_weights, s, bw, slim):
    prefix = cfg["id"]
    outfit = cfg["outfit"]
    top_mat = mats["top"]
    bot_mat = mats["bottom"]

    # 1. Jeans / Chinos / Cargo Pants
    for sx, side in ((1.0, "L"), (-1.0, "R")):
        cx = sx * 0.095 * s * (1.0 + (bw - 1.0) * 0.45)
        cargo_w = 1.12 if outfit == "hoodie_cargo" else 1.00
        leg_sec = [
            (0.065 * s, cx, 0.000, 0.066 * s * slim * cargo_w, 0.072 * s * slim * cargo_w, 0.0, 0.0),
            (0.280 * s, cx, 0.004 * s, 0.072 * s * bw * cargo_w, 0.076 * s * bw * cargo_w, 0.0, 0.0),
            (0.480 * s, cx, 0.000, 0.076 * s * bw * cargo_w, 0.080 * s * bw * cargo_w, 0.0, 0.0),
            (0.710 * s, cx, 0.002 * s, 0.088 * s * bw * cargo_w, 0.092 * s * bw * cargo_w, 0.008 * s, 0.0),
            (0.890 * s, cx, 0.002 * s, 0.095 * s * bw, 0.098 * s * bw, 0.010 * s, 0.0),
        ]
        bind_to_armature(create_loft_mesh(f"{prefix}_pant_{side}", leg_sec, bot_mat, segs=22, subdiv=1), arm_obj, torso_leg_weights)

    hip_sec = [
        (0.840 * s, 0.0, 0.002 * s, 0.184 * s * bw, 0.122 * s * bw, 0.014 * s, 0.006 * s),
        (0.985 * s, 0.0, 0.000, 0.178 * s * bw, 0.118 * s * bw, 0.010 * s, 0.008 * s),
    ]
    bind_to_armature(create_loft_mesh(f"{prefix}_hips", hip_sec, bot_mat, segs=28, subdiv=1), arm_obj, torso_leg_weights)

    # 2. Top: T-Shirt / Oversized Tee / Hoodie / Plaid Button-Down Shirt
    belly_bulge = 0.026 * s if bw > 1.08 else 0.008 * s
    top_bot = 0.895 * s if outfit in ("oversized_tee", "hoodie_cargo") else 0.925 * s
    top_sec = [
        (top_bot, 0.0, 0.000, 0.186 * s * bw, 0.126 * s * bw, 0.010 * s, belly_bulge),
        (1.060 * s, 0.0, 0.000, 0.184 * s * bw, 0.128 * s * bw, 0.010 * s, belly_bulge * 1.15),
        (1.220 * s, 0.0, 0.000, 0.194 * s * bw, 0.124 * s * bw, 0.008 * s, 0.016 * s),
        (1.345 * s, 0.0, 0.002 * s, 0.200 * s * bw, 0.112 * s * bw, 0.006 * s, 0.008 * s),
        (1.405 * s, 0.0, 0.002 * s, 0.156 * s * bw, 0.092 * s * bw, 0.0, 0.002 * s),
    ]
    bind_to_armature(create_loft_mesh(f"{prefix}_top", top_sec, top_mat, cap_bottom=False, segs=36, subdiv=1), arm_obj, torso_weights)

    # Hoodie hood resting behind neck (Amal)
    if outfit == "hoodie_cargo":
        hood_sec = [
            (1.370 * s, 0.0, 0.068 * s, 0.118 * s, 0.072 * s, 0.020 * s, 0.0),
            (1.430 * s, 0.0, 0.072 * s, 0.108 * s, 0.066 * s, 0.018 * s, 0.0),
            (1.470 * s, 0.0, 0.064 * s, 0.088 * s, 0.052 * s, 0.012 * s, 0.0),
        ]
        bind_to_armature(create_loft_mesh(f"{prefix}_hood", hood_sec, top_mat, segs=20, subdiv=1), arm_obj, torso_weights)

    # Collar for Firoz's plaid shirt
    if outfit == "plaid_shirt":
        col_sec = [
            (1.395 * s, 0.0, 0.004 * s, 0.072 * s, 0.068 * s, 0.0, 0.0),
            (1.448 * s, 0.0, 0.008 * s, 0.070 * s, 0.064 * s, 0.0, 0.0),
        ]
        bind_to_armature(create_loft_mesh(f"{prefix}_collar", col_sec, top_mat, cap_bottom=False, cap_top=False, segs=22, subdiv=0), arm_obj, torso_weights)

    # Sleeves (full-length for hoodie, rolled 3/4 for plaid shirt, short for T-shirts)
    sl_end = 0.900 * s if outfit == "hoodie_cargo" else (1.035 * s if outfit == "plaid_shirt" else 1.185 * s)
    sl_r = 0.068 if outfit in ("hoodie_cargo", "oversized_tee") else 0.058
    for sx, side in ((1.0, "L"), (-1.0, "R")):
        sl_pts = [
            ((sx * 0.155 * s * bw, 0.002 * s, 1.375 * s), sl_r * 1.15 * s * bw, sl_r * 1.12 * s * bw),
            ((sx * 0.205 * s * bw, 0.003 * s, 1.320 * s), sl_r * s * bw, sl_r * s * bw),
            ((sx * 0.232 * s * bw, 0.004 * s, (1.320 * s + sl_end) * 0.5), sl_r * 0.88 * s * bw, sl_r * 0.88 * s * bw),
            ((sx * 0.250 * s * bw, 0.003 * s, sl_end), sl_r * 0.78 * s * bw, sl_r * 0.78 * s * bw),
        ]
        bind_to_armature(create_tube_along_points(f"{prefix}_sleeve_{side}", sl_pts, top_mat, segs=16, subdiv=1), arm_obj, arm_weights(side))


# ============================================================
# AUTHORITATIVE 14 ECE STUDENT SPECIFICATIONS
# ============================================================
STUDENTS = [
    # --- 8 FEMALE STUDENTS ---
    {
        "id": "anusree", "gender": "F", "s": 0.98, "bw": 0.99, "slim": 0.94, "face_w": 1.00, "jaw_w": 0.98,
        "radiance": "teen", "hair_style": "high_ponytail", "outfit": "wrap_dress", "footwear": "heels",
        "top_rgb": (118, 22, 36), "top_pat": "plain", "bot_rgb": (118, 22, 36), "bot_pat": "plain",
        "shoe_rgb": (24, 24, 26), "accent_rgb": (22, 22, 24),
        "hoops": True, "necklace": True, "red_lips": True,
        "landmarks": {"cx_ratio": 0.515, "half_w_ratio": 0.285, "eye_y_ratio": 0.510, "px_per_v_ratio": 0.714, "cheek_y0": 0.58, "cheek_y1": 0.65, "forehead_y0": 0.34, "forehead_y1": 0.40},
    },
    {
        "id": "mubi", "gender": "F", "s": 0.95, "bw": 1.00, "slim": 0.96, "face_w": 1.01, "jaw_w": 1.00,
        "radiance": "teen", "hair_style": "thattam", "thattam_rgb": (122, 92, 106), "outfit": "kurti_jeans", "footwear": "flats",
        "top_rgb": (196, 174, 158), "top_pat": "floral", "top_accent": (146, 108, 102),
        "bot_rgb": (54, 86, 128), "bot_pat": "denim", "shoe_rgb": (208, 186, 158),
        "landmarks": {"cx_ratio": 0.500, "half_w_ratio": 0.275, "eye_y_ratio": 0.375, "px_per_v_ratio": 0.748, "cheek_y0": 0.45, "cheek_y1": 0.52, "forehead_y0": 0.24, "forehead_y1": 0.30},
    },
    {
        "id": "farah", "gender": "F", "s": 0.96, "bw": 1.00, "slim": 0.96, "face_w": 1.00, "jaw_w": 0.99,
        "radiance": "teen", "hair_style": "side_ponytail", "outfit": "kurti_jeans", "footwear": "flats",
        "top_rgb": (136, 150, 124), "top_pat": "plain", "dupatta_rgb": (222, 202, 176), "dupatta_pat": "floral", "dupatta_accent": (182, 124, 106),
        "bot_rgb": (56, 88, 126), "bot_pat": "denim", "shoe_rgb": (172, 134, 96), "necklace": True,
        "landmarks": {"cx_ratio": 0.490, "half_w_ratio": 0.275, "eye_y_ratio": 0.405, "px_per_v_ratio": 0.714, "cheek_y0": 0.48, "cheek_y1": 0.55, "forehead_y0": 0.25, "forehead_y1": 0.31},
    },
    {
        "id": "aysel", "gender": "F", "s": 0.98, "bw": 1.00, "slim": 0.95, "face_w": 1.00, "jaw_w": 0.98,
        "radiance": "teen", "hair_style": "butterfly_long", "outfit": "flared_jeans", "footwear": "sneakers",
        "top_rgb": (36, 48, 76), "top_pat": "ribbed", "bot_rgb": (130, 158, 188), "bot_pat": "denim",
        "shoe_rgb": (236, 236, 234), "necklace": True,
        "landmarks": {"cx_ratio": 0.460, "half_w_ratio": 0.275, "eye_y_ratio": 0.425, "px_per_v_ratio": 0.731, "cheek_y0": 0.50, "cheek_y1": 0.57, "forehead_y0": 0.26, "forehead_y1": 0.32},
    },
    {
        "id": "mariya", "gender": "F", "s": 0.96, "bw": 1.15, "slim": 1.09, "face_w": 1.08, "jaw_w": 1.07,
        "radiance": "mother", "hair_style": "curly_long", "outfit": "button_shirt_jeans", "footwear": "sneakers",
        "top_rgb": (166, 102, 108), "top_pat": "plain", "bot_rgb": (46, 68, 98), "bot_pat": "denim",
        "shoe_rgb": (214, 202, 182), "lanyard": True,
        "landmarks": {"cx_ratio": 0.530, "half_w_ratio": 0.275, "eye_y_ratio": 0.345, "px_per_v_ratio": 0.612, "cheek_y0": 0.42, "cheek_y1": 0.48, "forehead_y0": 0.22, "forehead_y1": 0.27},
    },
    {
        "id": "gouri", "gender": "F", "s": 0.96, "bw": 0.99, "slim": 0.94, "face_w": 1.00, "jaw_w": 0.99,
        "radiance": "teen", "hair_style": "neat_ponytail", "outfit": "kurti_churidar", "footwear": "sandals",
        "top_rgb": (152, 166, 140), "top_pat": "plain", "dupatta_rgb": (158, 172, 144), "dupatta_pat": "plain",
        "bot_rgb": (232, 224, 206), "bot_pat": "plain", "shoe_rgb": (118, 70, 40), "lanyard": True,
        "landmarks": {"cx_ratio": 0.485, "half_w_ratio": 0.305, "eye_y_ratio": 0.380, "px_per_v_ratio": 0.731, "cheek_y0": 0.46, "cheek_y1": 0.53, "forehead_y0": 0.24, "forehead_y1": 0.30},
    },
    {
        "id": "anagha", "gender": "F", "s": 0.99, "bw": 0.91, "slim": 0.87, "face_w": 0.98, "jaw_w": 0.95,
        "radiance": "teen", "hair_style": "butterfly_long", "outfit": "crop_top_jeans", "footwear": "sneakers",
        "top_rgb": (162, 134, 176), "top_pat": "ribbed", "bot_rgb": (48, 50, 56), "bot_pat": "denim",
        "shoe_rgb": (236, 236, 234), "hoops": True, "necklace": True,
        "landmarks": {"cx_ratio": 0.515, "half_w_ratio": 0.295, "eye_y_ratio": 0.420, "px_per_v_ratio": 0.680, "cheek_y0": 0.50, "cheek_y1": 0.56, "forehead_y0": 0.26, "forehead_y1": 0.32},
    },
    {
        "id": "aiswarya", "gender": "F", "s": 0.96, "bw": 0.99, "slim": 0.95, "face_w": 1.00, "jaw_w": 0.99,
        "radiance": "teen", "hair_style": "neat_ponytail", "outfit": "kurti_churidar", "footwear": "flats",
        "top_rgb": (106, 148, 184), "top_pat": "floral", "top_accent": (232, 236, 240),
        "dupatta_rgb": (240, 238, 232), "dupatta_pat": "plain",
        "bot_rgb": (234, 228, 214), "bot_pat": "plain", "shoe_rgb": (122, 74, 42), "lanyard": True,
        "landmarks": {"cx_ratio": 0.475, "half_w_ratio": 0.305, "eye_y_ratio": 0.440, "px_per_v_ratio": 0.714, "cheek_y0": 0.52, "cheek_y1": 0.59, "forehead_y0": 0.28, "forehead_y1": 0.34},
    },
    # --- 6 MALE STUDENTS ---
    {
        "id": "aravind", "gender": "M", "s": 1.02, "bw": 1.00, "slim": 0.98, "face_w": 1.02, "jaw_w": 1.02,
        "radiance": "father", "hair_style": "curly_male", "outfit": "graphic_tee", "footwear": "sneakers",
        "top_rgb": (36, 48, 72), "top_pat": "plain", "top_accent": (235, 238, 242),
        "text_lines": ["Better", "Engineers", "Brighter", "Tomorrows"],
        "bot_rgb": (78, 114, 158), "bot_pat": "denim", "shoe_rgb": (236, 236, 236), "backpack": True,
        "landmarks": {"cx_ratio": 0.490, "half_w_ratio": 0.315, "eye_y_ratio": 0.470, "px_per_v_ratio": 0.663, "cheek_y0": 0.55, "cheek_y1": 0.61, "forehead_y0": 0.34, "forehead_y1": 0.39},
    },
    {
        "id": "amal", "gender": "M", "s": 1.01, "bw": 1.16, "slim": 1.12, "face_w": 1.10, "jaw_w": 1.10,
        "radiance": "father", "hair_style": "curly_male", "outfit": "hoodie_cargo", "footwear": "sneakers",
        "top_rgb": (48, 76, 56), "top_pat": "plain", "top_accent": (236, 224, 186),
        "text_lines": ["GOOD", "THINGS", "TAKE TIME"],
        "bot_rgb": (54, 56, 62), "bot_pat": "plain", "shoe_rgb": (236, 236, 234), "backpack": True,
        "landmarks": {"cx_ratio": 0.510, "half_w_ratio": 0.315, "eye_y_ratio": 0.455, "px_per_v_ratio": 0.646, "cheek_y0": 0.53, "cheek_y1": 0.60, "forehead_y0": 0.33, "forehead_y1": 0.38},
    },
    {
        "id": "firoz", "gender": "M", "s": 1.03, "bw": 1.01, "slim": 1.00, "face_w": 1.02, "jaw_w": 1.04,
        "radiance": "father", "hair_style": "wavy_male", "outfit": "plaid_shirt", "footwear": "sneakers",
        "top_rgb": (38, 52, 74), "top_pat": "plaid", "top_accent": (118, 86, 62),
        "bot_rgb": (176, 158, 130), "bot_pat": "plain", "shoe_rgb": (232, 232, 232), "beard": True,
        "landmarks": {"cx_ratio": 0.490, "half_w_ratio": 0.310, "eye_y_ratio": 0.495, "px_per_v_ratio": 0.697, "cheek_y0": 0.57, "cheek_y1": 0.63, "forehead_y0": 0.36, "forehead_y1": 0.41},
    },
    {
        "id": "kiran", "gender": "M", "s": 1.00, "bw": 1.17, "slim": 1.12, "face_w": 1.11, "jaw_w": 1.10,
        "radiance": "father", "hair_style": "normal_male", "outfit": "oversized_tee", "footwear": "sneakers",
        "top_rgb": (222, 206, 178), "top_pat": "plain", "top_accent": (58, 52, 46),
        "text_lines": ["Small Steps", "Big Changes"],
        "bot_rgb": (74, 108, 148), "bot_pat": "denim", "shoe_rgb": (236, 236, 234),
        "spectacles": True, "backpack": True, "orange_lips": True,
        "landmarks": {"cx_ratio": 0.515, "half_w_ratio": 0.330, "eye_y_ratio": 0.490, "px_per_v_ratio": 0.731, "cheek_y0": 0.57, "cheek_y1": 0.64, "forehead_y0": 0.34, "forehead_y1": 0.40},
    },
    {
        "id": "soorya", "gender": "M", "s": 1.02, "bw": 1.00, "slim": 0.98, "face_w": 1.01, "jaw_w": 1.02,
        "radiance": "father", "hair_style": "wavy_male", "outfit": "graphic_tee", "footwear": "sneakers",
        "top_rgb": (176, 44, 42), "top_pat": "plain", "top_accent": (244, 240, 234),
        "text_lines": ["BETTER", "THINGS", "AHEAD"],
        "bot_rgb": (42, 64, 96), "bot_pat": "denim", "shoe_rgb": (236, 236, 236),
        "landmarks": {"cx_ratio": 0.485, "half_w_ratio": 0.315, "eye_y_ratio": 0.455, "px_per_v_ratio": 0.748, "cheek_y0": 0.54, "cheek_y1": 0.61, "forehead_y0": 0.31, "forehead_y1": 0.37},
    },
    {
        "id": "joe", "gender": "M", "s": 1.01, "bw": 0.90, "slim": 0.86, "face_w": 0.98, "jaw_w": 0.96,
        "radiance": "father", "hair_style": "wavy_male", "outfit": "graphic_tee", "footwear": "sneakers",
        "top_rgb": (74, 96, 126), "top_pat": "plain", "top_accent": (240, 242, 246),
        "text_lines": ["Good Ideas", "Better", "Engineers"],
        "bot_rgb": (118, 148, 182), "bot_pat": "denim", "shoe_rgb": (236, 236, 236), "spectacles": True,
        "landmarks": {"cx_ratio": 0.490, "half_w_ratio": 0.310, "eye_y_ratio": 0.430, "px_per_v_ratio": 0.714, "cheek_y0": 0.51, "cheek_y1": 0.58, "forehead_y0": 0.29, "forehead_y1": 0.35},
    },
]


def build_student_glb(cfg, idx):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sid = cfg["id"]
    s = cfg["s"]
    bw = cfg["bw"]
    slim = cfg["slim"]
    is_f = cfg["gender"] == "F"
    tmp_dir = f"/tmp/ece_tex_{sid}"
    os.makedirs(tmp_dir, exist_ok=True)

    # 1. Generate Sishna-grade face & body skin PBR maps directly from approved reference crop
    crop_path = os.path.join(CROP_DIR, f"{sid}.png")
    crop_im = Image.open(crop_path)
    cw, ch = crop_im.size

    face_albedo = os.path.join(tmp_dir, "face_albedo.png")
    face_rough = os.path.join(tmp_dir, "face_rough.png")
    face_norm = os.path.join(tmp_dir, "face_norm.png")
    skin_rgb = generate_face_textures_from_ref(
        crop_path,
        crop_box=(0, 0, cw, ch),
        landmarks=cfg["landmarks"],
        albedo_path=face_albedo,
        rough_path=face_rough,
        normal_path=face_norm,
        root_col_rgb=(18.0, 15.0, 15.0),
        hair_arch_top=0.810,
        seed_base=300 + idx * 17,
        radiance_style=cfg["radiance"],
    )

    # Subtle character-accurate lip tone polish (Anusree red lipstick, Kiran orange-toned lips)
    if cfg.get("red_lips") or cfg.get("orange_lips"):
        im = Image.open(face_albedo).convert("RGB")
        W, H = im.size
        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        cx, cy = int(0.50 * W), int((1.0 - 0.222) * H)
        ru, rv = int(0.036 * W), int(0.015 * H)
        col = (188, 22, 34, 95) if cfg.get("red_lips") else (218, 124, 72, 72)
        d.ellipse([cx - ru, cy - rv, cx + ru, cy + rv], fill=col)
        layer = layer.filter(ImageFilter.GaussianBlur(7))
        im.paste(layer, (0, 0), layer)
        im.save(face_albedo)

    body_albedo = os.path.join(tmp_dir, "body_albedo.png")
    body_rough = os.path.join(tmp_dir, "body_rough.png")
    body_norm = os.path.join(tmp_dir, "body_norm.png")
    generate_body_skin_textures(skin_rgb, body_albedo, body_rough, body_norm, seed_base=500 + idx * 13)

    hair_albedo = os.path.join(tmp_dir, "hair_albedo.png")
    hair_norm = os.path.join(tmp_dir, "hair_norm.png")
    if cfg["hair_style"] == "thattam":
        gen_fabric_tex(hair_albedo, hair_norm, cfg["thattam_rgb"], pattern="plain", seed=600 + idx)
    else:
        generate_hair_textures(hair_albedo, hair_norm, base_rgb=(16, 14, 14), seed=600 + idx)

    top_albedo = os.path.join(tmp_dir, "top_albedo.png")
    top_norm = os.path.join(tmp_dir, "top_norm.png")
    gen_fabric_tex(
        top_albedo, top_norm, cfg["top_rgb"],
        pattern=cfg.get("top_pat", "plain"),
        accent_rgb=cfg.get("top_accent"),
        text_lines=cfg.get("text_lines"),
        seed=700 + idx * 7,
    )

    bot_albedo = os.path.join(tmp_dir, "bot_albedo.png")
    bot_norm = os.path.join(tmp_dir, "bot_norm.png")
    gen_fabric_tex(bot_albedo, bot_norm, cfg["bot_rgb"], pattern=cfg.get("bot_pat", "plain"), seed=800 + idx * 7)

    # 2. PBR Materials (matching Sishna & Aswin's exact naming & skin shading standard)
    mat_face = make_pbr_mat("Mat_StudentFace", face_albedo, face_rough, face_norm, roughness=0.55, subsurf=0.24, coat=0.02, coat_rough=0.58, sheen=0.14, normal_strength=0.11)
    mat_skin = make_pbr_mat("Mat_StudentSkin", body_albedo, body_rough, body_norm, roughness=0.55, subsurf=0.24, coat=0.02, coat_rough=0.58, sheen=0.14, normal_strength=0.13)
    mat_hair = make_pbr_mat(
        "Mat_StudentHair", hair_albedo, None, hair_norm,
        roughness=0.72 if cfg["hair_style"] == "thattam" else 0.38,
        sheen=0.18, coat=0.0 if cfg["hair_style"] == "thattam" else 0.08, normal_strength=0.48, double_sided=True,
    )
    mat_top = make_pbr_mat("Mat_StudentTop", top_albedo, None, top_norm, roughness=0.72, sheen=0.14, normal_strength=0.38, double_sided=True)
    mat_bot = make_pbr_mat("Mat_StudentBottom", bot_albedo, None, bot_norm, roughness=0.76, sheen=0.10, normal_strength=0.36, double_sided=True)

    sr = cfg["shoe_rgb"]
    mat_shoe = make_pbr_mat("Mat_StudentShoe", base_color=(sr[0] / 255.0, sr[1] / 255.0, sr[2] / 255.0, 1.0), roughness=0.48)
    mat_sole = make_pbr_mat("Mat_StudentSole", base_color=(0.90, 0.90, 0.89, 1.0), roughness=0.65)
    mat_accent = make_pbr_mat("Mat_StudentAccent", base_color=(0.10, 0.10, 0.11, 1.0), roughness=0.40)

    mats = {"skin": mat_skin, "top": mat_top, "bottom": mat_bot, "shoe": mat_shoe, "sole": mat_sole, "accent": mat_accent}

    if "dupatta_rgb" in cfg:
        dup_a = os.path.join(tmp_dir, "dup_albedo.png")
        dup_n = os.path.join(tmp_dir, "dup_norm.png")
        gen_fabric_tex(dup_a, dup_n, cfg["dupatta_rgb"], pattern=cfg.get("dupatta_pat", "plain"), accent_rgb=cfg.get("dupatta_accent"), seed=900 + idx)
        mats["dupatta"] = make_pbr_mat("Mat_StudentDupatta", dup_a, None, dup_n, roughness=0.70, sheen=0.18, normal_strength=0.32, double_sided=True)

    # 3. 28-Bone Standard Human Armature
    arm_obj = build_human_armature(f"Ece_{sid}_Armature", h_scale=s)
    torso_weights, arm_weights, torso_leg_weights = make_scaled_weight_fns(s)

    # 4. Sishna-Grade 26-Ring Sculpted Head + 6 GLTF Facial Expression Morph Targets
    def sculpt_fn(x, y, z, ca, sa):
        return sculpt_face_features(x, y, z, ca, sa, s=s, feminine=is_f, style=cfg["radiance"])

    head_sections = build_beautiful_head_sections(
        s,
        lower_sections=[
            (1.360 * s, 0.0, 0.000, 0.125 * s * bw, 0.076 * s * bw, 0.0, 0.002 * s),
            (1.410 * s, 0.0, 0.001 * s, 0.058 * s * bw, 0.052 * s * bw, 0.0, 0.0),
            (1.448 * s, 0.0, 0.000, 0.047 * s * bw, 0.047 * s * bw, 0.0, 0.0),
            (1.472 * s, 0.0, -0.002 * s, 0.045 * s * bw, 0.050 * s * bw, 0.0, 0.001 * s),
        ],
        face_w=cfg["face_w"],
        jaw_w=cfg["jaw_w"],
    )
    head_obj = create_loft_mesh(
        f"{sid}_head",
        head_sections,
        mat_face,
        cap_bottom=False,
        segs=64,
        subdiv=1,
        sculpt_fn=sculpt_fn,
        uv_v_mode="z",
        z_uv_min=1.484 * s,
        z_uv_max=1.710 * s,
    )
    add_facial_morph_targets(head_obj, eye_z=1.6008 * s, mouth_z=1.5343 * s, brow_z=1.6224 * s, scale=s)
    bind_to_armature(head_obj, arm_obj, torso_weights)

    if cfg["hair_style"] != "thattam":
        build_ears(sid, mat_skin, arm_obj, s=s)
    build_arms_and_hands(sid, mat_skin, arm_obj, arm_weights, s=s, slim=slim)

    # 5. Footwear (grounded cleanly at z = 0)
    fw = cfg["footwear"]
    if fw == "sneakers":
        ground_obj = build_sneakers(sid, mat_shoe, mat_sole, arm_obj, s=s, slim=slim)
    elif fw == "sandals":
        ground_obj = build_sandals_and_feet(sid, mat_skin, mat_shoe, None, arm_obj, s=s, gold_bead=False)
    elif fw == "heels":
        ground_obj = build_flats_or_loafers(sid, mat_shoe, mat_skin, arm_obj, s=s, heeled=True)
    else:
        ground_obj = build_flats_or_loafers(sid, mat_shoe, mat_skin, arm_obj, s=s, heeled=False)

    # 6. Hair / Thattam
    build_hairstyle(sid, cfg["hair_style"], mat_hair, arm_obj, s=s)

    # 7. Clothing
    if is_f:
        build_female_outfit(cfg, mats, arm_obj, torso_weights, arm_weights, torso_leg_weights, s, bw, slim)
    else:
        build_male_outfit(cfg, mats, arm_obj, torso_weights, arm_weights, torso_leg_weights, s, bw, slim)

    # 8. Accessories (Spectacles, Backpack, College ID Lanyard, Gold Jewellery)
    if cfg.get("spectacles"):
        mat_frame = make_pbr_mat("Mat_SpecFrame", base_color=(0.06, 0.06, 0.07, 1.0), roughness=0.25, metallic=0.2)
        mat_lens = make_pbr_mat("Mat_SpecLens", base_color=(0.82, 0.88, 0.94, 0.22), roughness=0.05, coat=0.6)
        mat_lens.blend_method = 'BLEND'
        build_spectacles(sid, mat_frame, mat_lens, arm_obj, s=s)

    if cfg.get("backpack"):
        mat_pack = make_pbr_mat("Mat_Backpack", base_color=(0.09, 0.10, 0.12, 1.0), roughness=0.72)
        build_backpack(sid, mat_pack, arm_obj, torso_weights, s=s, body_w=bw)

    if cfg.get("lanyard"):
        mat_lan = make_pbr_mat("Mat_Lanyard", base_color=(0.14, 0.30, 0.56, 1.0), roughness=0.60)
        mat_card = make_pbr_mat("Mat_IdCard", base_color=(0.94, 0.94, 0.96, 1.0), roughness=0.30)
        build_id_lanyard(sid, mat_lan, mat_card, arm_obj, torso_weights, s=s, body_w=bw)

    if cfg.get("hoops") or cfg.get("necklace"):
        mat_gold = make_pbr_mat("Mat_StudentGold", base_color=(0.90, 0.72, 0.24, 1.0), roughness=0.20, metallic=0.92)
        build_gold_hoops_necklace(sid, mat_gold, arm_obj, s=s, hoops=bool(cfg.get("hoops")), necklace=bool(cfg.get("necklace")))

    # 9. Export compact WebP-packed GLB grounded at z = 0
    out_path = os.path.join(OUT_DIR, f"ece_{sid}.glb")
    export_character_glb(arm_obj, ground_obj, out_path)


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    only_ids = None
    if "--only" in args:
        i = args.index("--only")
        if i + 1 < len(args):
            only_ids = set(args[i + 1].split(","))

    for idx, cfg in enumerate(STUDENTS):
        if only_ids and cfg["id"] not in only_ids:
            continue
        build_student_glb(cfg, idx)


if __name__ == "__main__":
    main()
