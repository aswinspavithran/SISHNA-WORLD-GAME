"""
Production-quality 3D character generator for all 9 GEC Thrissur Named Faculty NPCs:
  1. Jayan Sir      (ECE, 50+, thin, salt-and-pepper hair & moustache, beige/tan plaid shirt, dark brown pants)
  2. Riyas Sir      (ECE, 50+, fit, salt-and-pepper hair & moustache, blue plaid shirt, khaki pants)
  3. Neethu Miss    (ECE, 38+, mauve churidar, cream floral dupatta, side ponytail, small red bindi)
  4. Latha Miss     (ECE, 50+, olive-green saree with gold/maroon border, maroon blouse, spectacles, neat bun)
  5. Deepak Sir     (ECE, 38+, fit, spectacles, full-black hair & moustache, light-blue shirt, dark trousers)
  6. Sooryan Sir    (ECE, 40+, slightly heavy, bald head, full-black beard & moustache, spectacles, black tee + open plaid shirt + jeans)
  7. Premanand Sir  (ECE, 50+, normal-fit, spectacles, moustache, olive-sage shirt, dark grey trousers)
  8. Athira Miss    (ECE, 37+, original realistic face, slightly darker natural Indian skin tone, teal churidar + cream-gold dupatta)
  9. Lalu Sir       (Mechanical Engg, 50+, normal-fit, spectacles, maroon plaid shirt, khaki pants, full-black moustache)

Reuses Sishna's 26-ring sculpted head topology, 1024x1024 reference-projected face PBR maps,
6 GLTF facial expression morph targets, 28-bone human armature, and compact WebP-packed GLBs.

Usage:
  blender --background --python scripts/build_gect_faculty_glb.py
  blender --background --python scripts/build_gect_faculty_glb.py -- --only jayan,athira
"""
import bpy
import math
import os
import sys
import numpy as np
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
from build_ece_students_glb import (
    build_flats_or_loafers,
    build_gold_hoops_necklace,
    build_sneakers,
    build_spectacles,
)

CROP_DIR = "/tmp/faculty_refs/crops"
OUT_DIR = "/workspace/assets/models"
os.makedirs(OUT_DIR, exist_ok=True)


# ============================================================
# FACULTY FABRIC, SAREE, PLAID & SALT-AND-PEPPER HAIR TEXTURES
# ============================================================
def gen_faculty_fabric_tex(
    out_albedo,
    out_norm,
    base_rgb,
    pattern="plain",
    accent_rgb=None,
    border_rgb=None,
    text_lines=None,
    seed=200,
):
    W, H = 512, 512
    n_weave = value_noise_2d(H, W, 180, 180, seed=seed) - 0.5
    n_fold = value_noise_2d(H, W, 28, 18, seed=seed + 1) - 0.5
    arr = np.zeros((H, W, 3), dtype=np.float32)
    arr[:, :, 0] = base_rgb[0] + n_weave * 7.5 + n_fold * 6.0
    arr[:, :, 1] = base_rgb[1] + n_weave * 7.0 + n_fold * 5.5
    arr[:, :, 2] = base_rgb[2] + n_weave * 7.0 + n_fold * 5.5
    h_map = 0.5 + n_weave * 0.25 + n_fold * 0.16

    u = np.linspace(0.0, 1.0, W, dtype=np.float32)[None, :]
    v = np.linspace(1.0, 0.0, H, dtype=np.float32)[:, None]

    if pattern == "denim":
        twill = np.sin((u * 140.0 + v * 140.0) * math.pi)
        fade = np.exp(-(((u - 0.5) / 0.28) ** 2)) * 12.0
        arr[:, :, 0] += twill * 5.0 + fade * 0.8
        arr[:, :, 1] += twill * 5.0 + fade * 0.9
        arr[:, :, 2] += twill * 6.0 + fade * 1.0
        h_map += twill * 0.20
    elif pattern == "plaid" and accent_rgb is not None:
        sx = (np.abs(np.sin(u * math.pi * 18.0)) > 0.88).astype(np.float32)
        sy = (np.abs(np.sin(v * math.pi * 18.0)) > 0.88).astype(np.float32)
        fx = (np.abs(np.sin((u + 0.028) * math.pi * 18.0)) > 0.95).astype(np.float32)
        fy = (np.abs(np.sin((v + 0.028) * math.pi * 18.0)) > 0.95).astype(np.float32)
        check = np.clip(sx * 0.52 + sy * 0.52, 0.0, 0.82)
        fine = np.clip(fx * 0.58 + fy * 0.58, 0.0, 0.72)
        b_col = border_rgb if border_rgb is not None else (210, 204, 194)
        for c in range(3):
            arr[:, :, c] = arr[:, :, c] * (1.0 - check * 0.52) + accent_rgb[c] * (check * 0.52)
            arr[:, :, c] = arr[:, :, c] * (1.0 - fine * 0.36) + b_col[c] * (fine * 0.36)
    elif pattern == "saree_gold":
        # Rich olive-green silk-cotton saree with subtle gold zari motifs and maroon-gold border
        rng = np.random.default_rng(seed + 41)
        img_tmp = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")
        draw = ImageDraw.Draw(img_tmp)
        gold = accent_rgb if accent_rgb is not None else (188, 150, 74)
        maroon = border_rgb if border_rgb is not None else (112, 42, 44)
        # Subtle woven gold butta dots
        for _ in range(95):
            fx = int(rng.integers(14, W - 14))
            fy = int(rng.integers(14, H - 72))
            draw.ellipse([fx - 3, fy - 3, fx + 3, fy + 3], fill=gold)
        # Bottom zari & maroon border band
        draw.rectangle([0, H - 62, W, H - 48], fill=gold)
        draw.rectangle([0, H - 48, W, H - 16], fill=maroon)
        draw.rectangle([0, H - 16, W, H - 4], fill=gold)
        for bx in range(8, W, 24):
            draw.polygon([(bx, H - 44), (bx + 8, H - 32), (bx, H - 20), (bx - 8, H - 32)], fill=gold)
        arr = np.asarray(img_tmp, dtype=np.float32)
    elif pattern == "floral" and accent_rgb is not None:
        rng = np.random.default_rng(seed + 77)
        img_tmp = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")
        draw = ImageDraw.Draw(img_tmp)
        for _ in range(110):
            fx = int(rng.integers(12, W - 12))
            fy = int(rng.integers(12, H - 12))
            r = int(rng.integers(4, 8))
            draw.ellipse([fx - r, fy - r, fx + r, fy + r], fill=accent_rgb)
            draw.ellipse([fx - r // 2, fy - r // 2, fx + r // 2, fy + r // 2], fill=(246, 238, 224))
        draw.rectangle([0, H - 20, W, H - 10], fill=accent_rgb)
        arr = np.asarray(img_tmp, dtype=np.float32)

    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")

    if text_lines:
        draw = ImageDraw.Draw(img)
        try:
            font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 19)
        except Exception:
            font = ImageFont.load_default()
        t_col = accent_rgb if accent_rgb is not None else (238, 238, 238)
        cx = int(W * 0.50)
        y_start = int(H * 0.26)
        # Subtle ECG/signal waveform above text for Sooryan Sir's tee
        pts = [
            (cx - 46, y_start - 14), (cx - 24, y_start - 14),
            (cx - 16, y_start - 26), (cx - 8, y_start - 4),
            (cx, y_start - 30), (cx + 10, y_start - 8),
            (cx + 22, y_start - 14), (cx + 46, y_start - 14),
        ]
        draw.line(pts, fill=t_col, width=2)
        for idx, line in enumerate(text_lines):
            bbox = draw.textbbox((0, 0), line, font=font)
            tw = bbox[2] - bbox[0]
            draw.text((cx - tw // 2, y_start + idx * 23), line, fill=t_col, font=font)

    img.save(out_albedo)
    height_to_normal_png(h_map, out_norm, strength=0.55)


def gen_faculty_hair_tex(out_albedo, out_norm, grey_ratio=0.0, seed=600):
    generate_hair_textures(out_albedo, out_norm, base_rgb=(18, 16, 16), seed=seed)
    if grey_ratio > 0.01:
        im = Image.open(out_albedo).convert("RGB")
        arr = np.asarray(im, dtype=np.float32)
        H, W, _ = arr.shape
        rng = np.random.default_rng(seed + 19)
        # Fine vertical salt-and-pepper strand streaks
        streaks = rng.random((1, W)) < grey_ratio
        streak_mask = np.repeat(streaks.astype(np.float32), H, axis=0)
        # Soften slightly
        noise = value_noise_2d(H, W, 64, 12, seed=seed + 31)
        grey_mix = np.clip(streak_mask * (0.55 + 0.45 * noise), 0.0, 0.85)
        silver = np.array([175.0, 174.0, 172.0], dtype=np.float32)
        for c in range(3):
            arr[:, :, c] = arr[:, :, c] * (1.0 - grey_mix) + silver[c] * grey_mix
        Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB").save(out_albedo)


# ============================================================
# 3D FACIAL HAIR (MOUSTACHE & FULL BEARD)
# ============================================================
def build_facial_hair(prefix, mode, hair_mat, arm_obj, s=1.0, face_w=1.0):
    parts = []
    if mode in ("moustache", "full_beard"):
        # Natural sculpted Indian moustache hugging upper lip (y ~ -0.095*s, z ~ 1.548*s)
        m_pts = [
            ((-0.032 * s * face_w, -0.086 * s, 1.542 * s), 0.0045 * s, 0.004 * s),
            ((-0.018 * s * face_w, -0.098 * s, 1.549 * s), 0.0072 * s, 0.0055 * s),
            ((0.0,                 -0.102 * s, 1.551 * s), 0.0070 * s, 0.0055 * s),
            ((0.018 * s * face_w,  -0.098 * s, 1.549 * s), 0.0072 * s, 0.0055 * s),
            ((0.032 * s * face_w,  -0.086 * s, 1.542 * s), 0.0045 * s, 0.004 * s),
        ]
        parts.append(create_tube_along_points(f"{prefix}_moustache", m_pts, hair_mat, segs=10, subdiv=1))

    if mode == "full_beard":
        # Sooryan Sir's thick, neatly groomed full black beard along jaw, cheeks & chin
        beard_arcs = [
            (1.500, 0.072, 0.098, 0.015),
            (1.522, 0.078, 0.096, 0.015),
            (1.548, 0.080, 0.088, 0.011),
        ]
        for idx, (zf, rx, ry, rtube) in enumerate(beard_arcs):
            pts = []
            for i in range(13):
                a = -math.pi * 0.44 + (i / 12.0) * math.pi * 0.88
                bx = math.sin(a) * rx * s * face_w
                by = -math.cos(a) * ry * s
                bz = zf * s - math.cos(a) * 0.012 * s
                pts.append(((bx, by, bz), rtube * s, rtube * 0.85 * s))
            parts.append(create_tube_along_points(f"{prefix}_beard_{idx}", pts, hair_mat, segs=8, subdiv=1))
        # Chin fullness volume
        chin_pts = [
            ((-0.028 * s * face_w, -0.082 * s, 1.494 * s), 0.014 * s, 0.013 * s),
            ((0.0,                 -0.096 * s, 1.484 * s), 0.018 * s, 0.016 * s),
            ((0.028 * s * face_w,  -0.082 * s, 1.494 * s), 0.014 * s, 0.013 * s),
        ]
        parts.append(create_tube_along_points(f"{prefix}_beard_chin", chin_pts, hair_mat, segs=8, subdiv=1))

    if parts:
        joined = join_objects(parts, f"{prefix}_facial_hair")
        bind_to_armature(joined, arm_obj, lambda _co: {"Head": 1.0})
        return joined
    return None


# ============================================================
# FACULTY HAIRSTYLES (MATURE MALE, BALD, BUN, SIDE PONYTAIL, NEAT LOW PONY)
# ============================================================
def build_faculty_hair(prefix, style, hair_mat, arm_obj, s=1.0):
    if style == "bald":
        return None  # Sooryan Sir has a clean bald head!

    parts = []
    # Base scalp volume cap (flush above hairline, never covers face)
    cap_sec = [
        (1.532 * s, 0.0, 0.036 * s, 0.074 * s, 0.078 * s, 0.012 * s, -0.064 * s),
        (1.592 * s, 0.0, 0.024 * s, 0.084 * s, 0.095 * s, 0.016 * s, -0.044 * s),
        (1.646 * s, 0.0, 0.012 * s, 0.088 * s, 0.103 * s, 0.015 * s, -0.014 * s),
        (1.688 * s, 0.0, 0.008 * s, 0.083 * s, 0.098 * s, 0.012 * s, 0.002 * s),
        (1.716 * s, 0.0, 0.008 * s, 0.056 * s, 0.070 * s, 0.006 * s, 0.0),
        (1.730 * s, 0.0, 0.009 * s, 0.022 * s, 0.026 * s, 0.0, 0.0),
    ]
    cap_obj = create_loft_mesh(f"{prefix}_hair_cap", cap_sec, hair_mat, cap_bottom=False, segs=32, subdiv=1)
    assign_weights(cap_obj, lambda _co: {"Head": 1.0})
    parts.append(cap_obj)

    if style == "neat_bun":
        # Latha Miss: parted mature hair swept into a neat low bun at back of head
        for sx in (1.0, -1.0):
            for j in range(3):
                pts = [
                    ((sx * (0.014 + j * 0.014) * s, -0.064 * s + j * 0.006 * s, (1.674 - j * 0.008) * s), 0.011 * s, 0.008 * s),
                    ((sx * 0.074 * s, -0.018 * s, (1.622 - j * 0.012) * s), 0.012 * s, 0.008 * s),
                    ((sx * 0.076 * s, 0.042 * s, 1.566 * s), 0.011 * s, 0.009 * s),
                ]
                o = create_tube_along_points(f"{prefix}_bunwisp_{sx}_{j}", pts, hair_mat, segs=8, subdiv=1)
                assign_weights(o, lambda _co: {"Head": 1.0})
                parts.append(o)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.050 * s, location=(0.0, 0.112 * s, 1.590 * s))
        bun = bpy.context.active_object
        bun.scale = (1.06, 0.86, 1.02)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        bun.data.materials.append(hair_mat)
        for p in bun.data.polygons:
            p.use_smooth = True
        assign_weights(bun, lambda _co: {"Head": 1.0})
        parts.append(bun)

    elif style == "side_ponytail":
        # Neethu Miss: soft parted waves + side ponytail draped over left shoulder
        for sx in (1.0, -1.0):
            for j in range(3):
                pts = [
                    ((sx * (0.012 + j * 0.014) * s, -0.064 * s + j * 0.005 * s, (1.672 - j * 0.008) * s), 0.011 * s, 0.008 * s),
                    ((sx * 0.074 * s, -0.020 * s, (1.620 - j * 0.012) * s), 0.011 * s, 0.008 * s),
                    ((sx * 0.078 * s, 0.030 * s, 1.545 * s), 0.010 * s, 0.008 * s),
                ]
                o = create_tube_along_points(f"{prefix}_swisp_{sx}_{j}", pts, hair_mat, segs=8, subdiv=1)
                assign_weights(o, lambda _co: {"Head": 1.0})
                parts.append(o)
        for k in range(5):
            ox = (k - 2) * 0.012 * s
            oy = (k % 2) * 0.012 * s
            pts = [
                ((0.055 * s, 0.078 * s, 1.570 * s), 0.022 * s, 0.020 * s),
                ((0.104 * s + ox, 0.048 * s + oy, 1.485 * s), 0.028 * s, 0.025 * s),
                ((0.120 * s + ox, -0.022 * s + oy, 1.385 * s), 0.026 * s, 0.022 * s),
                ((0.112 * s + ox, -0.072 * s + oy, 1.275 * s), 0.018 * s, 0.015 * s),
            ]
            po = create_tube_along_points(f"{prefix}_spony_{k}", pts, hair_mat, segs=8, subdiv=1)
            assign_weights(po, lambda co: {"Head": 1.0 - smoothstep(1.54 * s, 1.40 * s, co.z), "Chest": smoothstep(1.54 * s, 1.40 * s, co.z)})
            parts.append(po)

    elif style == "neat_low_pony":
        # Athira Miss: natural parted hair tied back in a soft low ponytail
        for sx in (1.0, -1.0):
            for j in range(3):
                pts = [
                    ((sx * (0.012 + j * 0.014) * s, -0.064 * s + j * 0.005 * s, (1.672 - j * 0.008) * s), 0.011 * s, 0.008 * s),
                    ((sx * 0.073 * s, -0.022 * s, (1.622 - j * 0.010) * s), 0.011 * s, 0.008 * s),
                    ((sx * 0.076 * s, 0.036 * s, 1.552 * s), 0.010 * s, 0.008 * s),
                ]
                o = create_tube_along_points(f"{prefix}_lwisp_{sx}_{j}", pts, hair_mat, segs=8, subdiv=1)
                assign_weights(o, lambda _co: {"Head": 1.0})
                parts.append(o)
        for k in range(5):
            ox = (k - 2) * 0.013 * s
            oy = abs(k - 2) * 0.006 * s
            pts = [
                ((ox * 0.4, 0.095 * s, 1.568 * s), 0.022 * s, 0.020 * s),
                ((ox, 0.124 * s + oy, 1.472 * s), 0.025 * s, 0.021 * s),
                ((ox * 1.1, 0.125 * s + oy, 1.355 * s), 0.021 * s, 0.017 * s),
                ((ox * 0.9, 0.118 * s + oy, 1.255 * s), 0.012 * s, 0.010 * s),
            ]
            po = create_tube_along_points(f"{prefix}_lpony_{k}", pts, hair_mat, segs=8, subdiv=1)
            assign_weights(po, lambda co: {"Head": 1.0 - smoothstep(1.54 * s, 1.40 * s, co.z), "Chest": smoothstep(1.54 * s, 1.40 * s, co.z)})
            parts.append(po)

    else:
        # Mature male side-parted swept hair (Jayan, Riyas, Deepak, Premanand, Lalu)
        vol = 1.06 if style == "full_male" else 0.96
        for i in range(18):
            frac = i / 17.0
            sx = -0.075 + frac * 0.150
            pts = [
                ((sx * s, -0.072 * s * vol, (1.664 + (1.0 - abs(sx) / 0.08) * 0.030) * s), 0.015 * s * vol, 0.011 * s * vol),
                ((sx * 1.07 * s, -0.015 * s, (1.714 + (1.0 - abs(sx) / 0.08) * 0.020) * s), 0.019 * s * vol, 0.014 * s * vol),
                ((sx * 1.04 * s, 0.062 * s, (1.694 - abs(sx) * 0.25) * s), 0.019 * s * vol, 0.014 * s * vol),
                ((sx * 0.92 * s, 0.098 * s, 1.608 * s), 0.016 * s * vol, 0.012 * s * vol),
                ((sx * 0.80 * s, 0.090 * s, 1.548 * s), 0.011 * s, 0.009 * s),
            ]
            st = create_tube_along_points(f"{prefix}_mstrand_{i}", pts, hair_mat, segs=7, subdiv=1)
            assign_weights(st, lambda co: {"Head": 0.68, "HairTop": 0.32} if co.z > 1.67 * s else {"Head": 1.0})
            parts.append(st)

    joined = join_objects(parts, f"{prefix}_hair")
    attach_armature(joined, arm_obj)
    return joined


# ============================================================
# FACULTY CLOTHING BUILDERS (SAREE, CHURIDAR, TUCKED SHIRT, OPEN PLAID + TEE)
# ============================================================
def build_saree_outfit(cfg, mats, arm_obj, torso_weights, arm_weights, torso_leg_weights, s, bw):
    prefix = cfg["id"]
    saree_mat = mats["bottom"]
    blouse_mat = mats["top"]
    skin_mat = mats["skin"]

    # Draped floor-length saree skirt with subtle front pleat flare
    skirt_sec = [
        (0.055 * s, 0.0, 0.004 * s, 0.205 * s * bw, 0.150 * s * bw, 0.014 * s, 0.018 * s),
        (0.280 * s, 0.0, 0.004 * s, 0.194 * s * bw, 0.140 * s * bw, 0.014 * s, 0.014 * s),
        (0.550 * s, 0.0, 0.002 * s, 0.190 * s * bw, 0.136 * s * bw, 0.016 * s, 0.010 * s),
        (0.820 * s, 0.0, 0.002 * s, 0.196 * s * bw, 0.138 * s * bw, 0.022 * s, 0.008 * s),
        (1.010 * s, 0.0, 0.000,     0.156 * s * bw, 0.112 * s * bw, 0.010 * s, 0.006 * s),
    ]
    bind_to_armature(create_loft_mesh(f"{prefix}_saree_skirt", skirt_sec, saree_mat, cap_bottom=False, segs=38, subdiv=1), arm_obj, torso_leg_weights)

    # Subtle modest waist midriff strip between saree waist & blouse
    mid_sec = [
        (1.000 * s, 0.0, 0.0, 0.146 * s * bw, 0.104 * s * bw, 0.008 * s, 0.006 * s),
        (1.080 * s, 0.0, 0.0, 0.146 * s * bw, 0.104 * s * bw, 0.008 * s, 0.008 * s),
    ]
    bind_to_armature(create_loft_mesh(f"{prefix}_midriff", mid_sec, skin_mat, segs=24, subdiv=1), arm_obj, torso_weights)

    # Fitted maroon saree blouse + short sleeves
    blouse_sec = [
        (1.065 * s, 0.0, 0.000,     0.154 * s * bw, 0.110 * s * bw, 0.006 * s, 0.014 * s),
        (1.195 * s, 0.0, -0.004 * s, 0.172 * s * bw, 0.122 * s * bw, 0.004 * s, 0.034 * s),
        (1.320 * s, 0.0, 0.000,     0.174 * s * bw, 0.104 * s * bw, 0.004 * s, 0.012 * s),
        (1.390 * s, 0.0, 0.002 * s, 0.144 * s * bw, 0.086 * s * bw, 0.0, 0.002 * s),
    ]
    bind_to_armature(create_loft_mesh(f"{prefix}_blouse", blouse_sec, blouse_mat, cap_bottom=False, segs=36, subdiv=1), arm_obj, torso_weights)

    for sx, side in ((1.0, "L"), (-1.0, "R")):
        sl_pts = [
            ((sx * 0.150 * s * bw, 0.002 * s, 1.368 * s), 0.064 * s * bw, 0.062 * s * bw),
            ((sx * 0.198 * s * bw, 0.002 * s, 1.325 * s), 0.056 * s * bw, 0.054 * s * bw),
            ((sx * 0.218 * s * bw, 0.004 * s, 1.225 * s), 0.048 * s * bw, 0.046 * s * bw),
        ]
        bind_to_armature(create_tube_along_points(f"{prefix}_bsleeve_{side}", sl_pts, blouse_mat, segs=16, subdiv=1), arm_obj, arm_weights(side))

    # Diagonal saree pallu draped from right hip across chest over left shoulder down back
    pallu_pts = [
        ((-0.145 * s * bw, -0.092 * s * bw, 0.99 * s), 0.072 * s, 0.016 * s),
        ((-0.055 * s * bw, -0.132 * s * bw, 1.12 * s), 0.082 * s, 0.016 * s),
        ((0.045 * s * bw,  -0.134 * s * bw, 1.25 * s), 0.078 * s, 0.016 * s),
        ((0.118 * s * bw,  -0.065 * s * bw, 1.38 * s), 0.068 * s, 0.016 * s),
        ((0.122 * s * bw,   0.045 * s * bw, 1.39 * s), 0.064 * s, 0.016 * s),
        ((0.115 * s * bw,   0.112 * s * bw, 1.18 * s), 0.068 * s, 0.016 * s),
        ((0.110 * s * bw,   0.114 * s * bw, 0.82 * s), 0.062 * s, 0.014 * s),
        ((0.105 * s * bw,   0.108 * s * bw, 0.56 * s), 0.054 * s, 0.012 * s),
    ]
    bind_to_armature(create_tube_along_points(f"{prefix}_pallu", pallu_pts, saree_mat, segs=12, subdiv=1), arm_obj, torso_weights)


def build_churidar_outfit(cfg, mats, arm_obj, torso_weights, arm_weights, torso_leg_weights, s, bw, slim):
    prefix = cfg["id"]
    top_mat = mats["top"]
    bot_mat = mats["bottom"]

    # Churidar bottom leggings
    for sx, side in ((1.0, "L"), (-1.0, "R")):
        cx = sx * 0.090 * s * (1.0 + (bw - 1.0) * 0.55)
        leg_sec = [
            (0.058 * s, cx, 0.004 * s, 0.045 * s * slim, 0.049 * s * slim, 0.0, 0.0),
            (0.280 * s, cx, 0.008 * s, 0.055 * s * bw,   0.059 * s * bw,   0.004 * s, 0.0),
            (0.475 * s, cx, 0.000,     0.056 * s * bw,   0.058 * s * bw,   0.0, 0.0),
            (0.700 * s, cx, 0.002 * s, 0.078 * s * bw,   0.082 * s * bw,   0.008 * s, 0.0),
            (0.870 * s, cx, 0.002 * s, 0.088 * s * bw,   0.090 * s * bw,   0.010 * s, 0.0),
        ]
        bind_to_armature(create_loft_mesh(f"{prefix}_leg_{side}", leg_sec, bot_mat, segs=22, subdiv=1), arm_obj, torso_leg_weights)

    hip_sec = [
        (0.820 * s, 0.0, 0.002 * s, 0.174 * s * bw, 0.116 * s * bw, 0.018 * s, 0.0),
        (0.960 * s, 0.0, 0.002 * s, 0.162 * s * bw, 0.108 * s * bw, 0.012 * s, 0.0),
    ]
    bind_to_armature(create_loft_mesh(f"{prefix}_hips", hip_sec, bot_mat, segs=26, subdiv=1), arm_obj, torso_leg_weights)

    # Modest knee-length churidar kameez
    kurti_sec = [
        (0.560 * s, 0.0, 0.002 * s, 0.205 * s * bw, 0.142 * s * bw, 0.012 * s, 0.006 * s),
        (0.820 * s, 0.0, 0.002 * s, 0.186 * s * bw, 0.128 * s * bw, 0.018 * s, 0.006 * s),
        (1.020 * s, 0.0, 0.000,     0.142 * s * bw, 0.100 * s * bw, 0.008 * s, 0.006 * s),
        (1.185 * s, 0.0, -0.004 * s, 0.158 * s * bw, 0.112 * s * bw, 0.004 * s, 0.028 * s),
        (1.320 * s, 0.0, 0.000,     0.168 * s * bw, 0.100 * s * bw, 0.004 * s, 0.012 * s),
        (1.392 * s, 0.0, 0.002 * s, 0.140 * s * bw, 0.084 * s * bw, 0.0, 0.002 * s),
    ]
    bind_to_armature(create_loft_mesh(f"{prefix}_kurti", kurti_sec, top_mat, cap_bottom=False, segs=36, subdiv=1), arm_obj, torso_leg_weights)

    for sx, side in ((1.0, "L"), (-1.0, "R")):
        sl_pts = [
            ((sx * 0.145 * s * bw, 0.002 * s, 1.368 * s), 0.064 * s * bw, 0.062 * s * bw),
            ((sx * 0.192 * s * bw, 0.002 * s, 1.335 * s), 0.058 * s * bw, 0.056 * s * bw),
            ((sx * 0.218 * s * bw, 0.004 * s, 1.215 * s), 0.052 * s * bw, 0.050 * s * bw),
            ((sx * 0.242 * s * bw, 0.004 * s, 1.045 * s), 0.044 * s * bw, 0.043 * s * bw),
        ]
        bind_to_armature(create_tube_along_points(f"{prefix}_sleeve_{side}", sl_pts, top_mat, segs=16, subdiv=1), arm_obj, arm_weights(side))

    if "dupatta" in mats:
        dup_mat = mats["dupatta"]
        d_pts = [
            ((0.125 * s * bw, 0.088 * s, 0.88 * s), 0.050 * s, 0.013 * s),
            ((0.125 * s * bw, 0.098 * s, 1.24 * s), 0.054 * s, 0.014 * s),
            ((0.115 * s * bw, 0.010 * s, 1.40 * s), 0.050 * s, 0.014 * s),
            ((0.095 * s * bw, -0.118 * s * bw, 1.26 * s), 0.054 * s, 0.014 * s),
            ((0.000,          -0.136 * s * bw, 1.13 * s), 0.058 * s, 0.014 * s),
            ((-0.105 * s * bw, -0.115 * s * bw, 1.26 * s), 0.052 * s, 0.014 * s),
            ((-0.115 * s * bw, 0.010 * s, 1.40 * s), 0.048 * s, 0.014 * s),
            ((-0.120 * s * bw, 0.098 * s, 1.18 * s), 0.050 * s, 0.014 * s),
            ((-0.120 * s * bw, 0.092 * s, 0.84 * s), 0.046 * s, 0.013 * s),
        ]
        bind_to_armature(create_tube_along_points(f"{prefix}_dupatta", d_pts, dup_mat, segs=10, subdiv=1), arm_obj, torso_weights)


def build_male_faculty_outfit(cfg, mats, arm_obj, torso_weights, arm_weights, torso_leg_weights, s, bw, slim):
    prefix = cfg["id"]
    outfit = cfg["outfit"]
    top_mat = mats["top"]
    bot_mat = mats["bottom"]

    # 1. Trousers / Jeans
    for sx, side in ((1.0, "L"), (-1.0, "R")):
        cx = sx * 0.095 * s * (1.0 + (bw - 1.0) * 0.45)
        leg_sec = [
            (0.062 * s, cx, 0.000,     0.064 * s * slim, 0.070 * s * slim, 0.0, 0.0),
            (0.280 * s, cx, 0.004 * s, 0.070 * s * bw,   0.075 * s * bw,   0.0, 0.0),
            (0.480 * s, cx, 0.000,     0.074 * s * bw,   0.078 * s * bw,   0.0, 0.0),
            (0.710 * s, cx, 0.002 * s, 0.088 * s * bw,   0.092 * s * bw,   0.008 * s, 0.0),
            (0.895 * s, cx, 0.002 * s, 0.095 * s * bw,   0.098 * s * bw,   0.010 * s, 0.0),
        ]
        bind_to_armature(create_loft_mesh(f"{prefix}_pant_{side}", leg_sec, bot_mat, segs=22, subdiv=1), arm_obj, torso_leg_weights)

    hip_sec = [
        (0.845 * s, 0.0, 0.002 * s, 0.184 * s * bw, 0.122 * s * bw, 0.014 * s, 0.006 * s),
        (0.995 * s, 0.0, 0.000,     0.178 * s * bw, 0.120 * s * bw, 0.010 * s, 0.010 * s),
    ]
    bind_to_armature(create_loft_mesh(f"{prefix}_hips", hip_sec, bot_mat, segs=28, subdiv=1), arm_obj, torso_leg_weights)

    if outfit == "open_plaid_tee":
        # Sooryan Sir: Black graphic T-shirt underneath + open plaid overshirt + jeans
        tee_mat = mats["inner_tee"]
        belly = 0.032 * s
        tee_sec = [
            (0.900 * s, 0.0, 0.000,     0.184 * s * bw, 0.128 * s * bw, 0.010 * s, belly),
            (1.060 * s, 0.0, 0.000,     0.184 * s * bw, 0.130 * s * bw, 0.010 * s, belly * 1.15),
            (1.220 * s, 0.0, 0.000,     0.192 * s * bw, 0.124 * s * bw, 0.008 * s, 0.018 * s),
            (1.345 * s, 0.0, 0.002 * s, 0.198 * s * bw, 0.112 * s * bw, 0.006 * s, 0.008 * s),
            (1.405 * s, 0.0, 0.002 * s, 0.156 * s * bw, 0.092 * s * bw, 0.0, 0.002 * s),
        ]
        bind_to_armature(create_loft_mesh(f"{prefix}_inner_tee", tee_sec, tee_mat, cap_bottom=False, segs=36, subdiv=1), arm_obj, torso_weights)

        # Open plaid overshirt panels (left & right front lapels + full back shell)
        for sx, side in ((1.0, "L"), (-1.0, "R")):
            panel_pts = [
                ((sx * 0.125 * s * bw, -0.025 * s, 1.385 * s), 0.072 * s * bw, 0.085 * s * bw),
                ((sx * 0.140 * s * bw, -0.030 * s, 1.220 * s), 0.078 * s * bw, 0.095 * s * bw),
                ((sx * 0.142 * s * bw, -0.028 * s, 1.045 * s), 0.080 * s * bw, 0.098 * s * bw),
                ((sx * 0.145 * s * bw, -0.020 * s, 0.895 * s), 0.078 * s * bw, 0.092 * s * bw),
            ]
            bind_to_armature(create_tube_along_points(f"{prefix}_os_panel_{side}", panel_pts, top_mat, segs=12, subdiv=1), arm_obj, torso_weights)

        # Back panel of open overshirt
        back_sec = [
            (0.890 * s, 0.0, 0.042 * s * bw, 0.192 * s * bw, 0.092 * s * bw, 0.012 * s, 0.0),
            (1.120 * s, 0.0, 0.040 * s * bw, 0.196 * s * bw, 0.094 * s * bw, 0.010 * s, 0.0),
            (1.345 * s, 0.0, 0.030 * s * bw, 0.204 * s * bw, 0.092 * s * bw, 0.006 * s, 0.0),
        ]
        bind_to_armature(create_loft_mesh(f"{prefix}_os_back", back_sec, top_mat, cap_bottom=False, segs=24, subdiv=1), arm_obj, torso_weights)

        # Rolled 3/4 plaid sleeves
        for sx, side in ((1.0, "L"), (-1.0, "R")):
            sl_pts = [
                ((sx * 0.158 * s * bw, 0.002 * s, 1.375 * s), 0.070 * s * bw, 0.068 * s * bw),
                ((sx * 0.208 * s * bw, 0.003 * s, 1.320 * s), 0.062 * s * bw, 0.060 * s * bw),
                ((sx * 0.236 * s * bw, 0.004 * s, 1.180 * s), 0.055 * s * bw, 0.054 * s * bw),
                ((sx * 0.252 * s * bw, 0.003 * s, 1.035 * s), 0.048 * s * bw, 0.047 * s * bw),
            ]
            bind_to_armature(create_tube_along_points(f"{prefix}_sleeve_{side}", sl_pts, top_mat, segs=16, subdiv=1), arm_obj, arm_weights(side))
    else:
        # Tucked-in teacher shirt + leather belt + collar + rolled/full sleeves
        belly = 0.016 * s if bw > 1.02 else 0.006 * s
        shirt_sec = [
            (0.965 * s, 0.0, 0.000,     0.180 * s * bw, 0.122 * s * bw, 0.010 * s, belly),
            (1.080 * s, 0.0, 0.000,     0.184 * s * bw, 0.126 * s * bw, 0.010 * s, belly * 1.1),
            (1.225 * s, 0.0, 0.000,     0.194 * s * bw, 0.124 * s * bw, 0.008 * s, 0.014 * s),
            (1.345 * s, 0.0, 0.002 * s, 0.200 * s * bw, 0.112 * s * bw, 0.006 * s, 0.008 * s),
            (1.405 * s, 0.0, 0.002 * s, 0.156 * s * bw, 0.092 * s * bw, 0.0, 0.002 * s),
        ]
        bind_to_armature(create_loft_mesh(f"{prefix}_shirt", shirt_sec, top_mat, cap_bottom=False, segs=36, subdiv=1), arm_obj, torso_weights)

        # Shirt collar
        col_sec = [
            (1.396 * s, 0.0, 0.004 * s, 0.072 * s, 0.068 * s, 0.0, 0.0),
            (1.450 * s, 0.0, 0.008 * s, 0.070 * s, 0.064 * s, 0.0, 0.0),
        ]
        bind_to_armature(create_loft_mesh(f"{prefix}_collar", col_sec, top_mat, cap_bottom=False, cap_top=False, segs=22, subdiv=0), arm_obj, torso_weights)

        # Waist belt
        belt_sec = [
            (0.965 * s, 0.0, 0.0, 0.184 * s * bw, 0.125 * s * bw, 0.010 * s, belly),
            (1.002 * s, 0.0, 0.0, 0.184 * s * bw, 0.125 * s * bw, 0.010 * s, belly),
        ]
        bind_to_armature(create_loft_mesh(f"{prefix}_belt", belt_sec, mats["accent"], segs=28, subdiv=0), arm_obj, torso_weights)

        # Sleeves (rolled 3/4 for Riyas/Deepak/Lalu/Premanand, full-length for Jayan)
        sl_end = 0.905 * s if outfit == "tucked_shirt_full" else 1.035 * s
        for sx, side in ((1.0, "L"), (-1.0, "R")):
            sl_pts = [
                ((sx * 0.155 * s * bw, 0.002 * s, 1.375 * s), 0.062 * s * bw, 0.060 * s * bw),
                ((sx * 0.205 * s * bw, 0.003 * s, 1.320 * s), 0.056 * s * bw, 0.054 * s * bw),
                ((sx * 0.232 * s * bw, 0.004 * s, (1.320 * s + sl_end) * 0.5), 0.049 * s * bw, 0.048 * s * bw),
                ((sx * 0.250 * s * bw, 0.003 * s, sl_end), 0.042 * s * bw, 0.042 * s * bw),
            ]
            bind_to_armature(create_tube_along_points(f"{prefix}_sleeve_{side}", sl_pts, top_mat, segs=16, subdiv=1), arm_obj, arm_weights(side))


# ============================================================
# AUTHORITATIVE 9 NAMED FACULTY SPECIFICATIONS
# ============================================================
FACULTY = [
    {
        "id": "jayan", "gender": "M", "s": 1.01, "bw": 0.88, "slim": 0.85, "face_w": 0.96, "jaw_w": 0.94,
        "radiance": "father", "hair_style": "mature_male", "hair_grey": 0.42, "facial_hair": "moustache",
        "outfit": "tucked_shirt_full", "footwear": "loafers",
        "top_rgb": (196, 174, 146), "top_pat": "plaid", "top_accent": (128, 102, 78), "top_border": (222, 208, 186),
        "bot_rgb": (62, 50, 44), "bot_pat": "plain", "shoe_rgb": (48, 34, 26), "belt_rgb": (44, 30, 22),
        "landmarks": {"cx_ratio": 0.480, "half_w_ratio": 0.360, "eye_y_ratio": 0.340, "px_per_v_ratio": 0.710, "cheek_y0": 0.42, "cheek_y1": 0.48, "forehead_y0": 0.19, "forehead_y1": 0.25},
    },
    {
        "id": "riyas", "gender": "M", "s": 1.02, "bw": 0.99, "slim": 0.96, "face_w": 1.02, "jaw_w": 1.02,
        "radiance": "father", "hair_style": "mature_male", "hair_grey": 0.36, "facial_hair": "moustache",
        "outfit": "tucked_shirt_rolled", "footwear": "loafers",
        "top_rgb": (64, 86, 118), "top_pat": "plaid", "top_accent": (38, 52, 76), "top_border": (172, 184, 200),
        "bot_rgb": (182, 166, 138), "bot_pat": "plain", "shoe_rgb": (78, 52, 34), "belt_rgb": (76, 48, 30),
        "landmarks": {"cx_ratio": 0.500, "half_w_ratio": 0.360, "eye_y_ratio": 0.370, "px_per_v_ratio": 0.710, "cheek_y0": 0.45, "cheek_y1": 0.51, "forehead_y0": 0.21, "forehead_y1": 0.27},
    },
    {
        "id": "neethu", "gender": "F", "s": 0.97, "bw": 1.00, "slim": 0.95, "face_w": 1.00, "jaw_w": 0.98,
        "radiance": "mother", "hair_style": "side_ponytail", "hair_grey": 0.0, "facial_hair": None,
        "outfit": "churidar", "footwear": "flats",
        "top_rgb": (132, 92, 110), "top_pat": "plain",
        "dupatta_rgb": (228, 214, 198), "dupatta_pat": "floral", "dupatta_accent": (146, 98, 108),
        "bot_rgb": (122, 84, 102), "bot_pat": "plain", "shoe_rgb": (96, 62, 42), "necklace": True,
        "landmarks": {"cx_ratio": 0.485, "half_w_ratio": 0.310, "eye_y_ratio": 0.305, "px_per_v_ratio": 0.690, "cheek_y0": 0.38, "cheek_y1": 0.44, "forehead_y0": 0.17, "forehead_y1": 0.22},
    },
    {
        "id": "latha", "gender": "F", "s": 0.96, "bw": 1.06, "slim": 1.02, "face_w": 1.04, "jaw_w": 1.03,
        "radiance": "mother", "hair_style": "neat_bun", "hair_grey": 0.14, "facial_hair": None,
        "outfit": "saree", "footwear": "flats", "spectacles": True, "necklace": True,
        "top_rgb": (108, 38, 42), "top_pat": "plain",  # Maroon saree blouse
        "bot_rgb": (78, 92, 66), "bot_pat": "saree_gold", "bot_accent": (190, 152, 74), "bot_border": (112, 40, 42),
        "shoe_rgb": (76, 50, 34),
        "landmarks": {"cx_ratio": 0.500, "half_w_ratio": 0.340, "eye_y_ratio": 0.340, "px_per_v_ratio": 0.700, "cheek_y0": 0.42, "cheek_y1": 0.48, "forehead_y0": 0.20, "forehead_y1": 0.26},
    },
    {
        "id": "deepak", "gender": "M", "s": 1.03, "bw": 1.00, "slim": 0.97, "face_w": 1.01, "jaw_w": 1.01,
        "radiance": "father", "hair_style": "full_male", "hair_grey": 0.0, "facial_hair": "moustache",
        "outfit": "tucked_shirt_rolled", "footwear": "loafers", "spectacles": True,
        "top_rgb": (156, 174, 198), "top_pat": "plain",
        "bot_rgb": (48, 52, 58), "bot_pat": "plain", "shoe_rgb": (24, 24, 26), "belt_rgb": (28, 26, 26),
        "landmarks": {"cx_ratio": 0.500, "half_w_ratio": 0.340, "eye_y_ratio": 0.350, "px_per_v_ratio": 0.700, "cheek_y0": 0.43, "cheek_y1": 0.49, "forehead_y0": 0.21, "forehead_y1": 0.27},
    },
    {
        "id": "sooryan", "gender": "M", "s": 1.02, "bw": 1.18, "slim": 1.12, "face_w": 1.11, "jaw_w": 1.12,
        "radiance": "father", "hair_style": "bald", "hair_grey": 0.0, "facial_hair": "full_beard",
        "outfit": "open_plaid_tee", "footwear": "sneakers", "spectacles": True,
        "top_rgb": (52, 66, 92), "top_pat": "plaid", "top_accent": (32, 40, 56), "top_border": (146, 156, 170),
        "inner_tee_rgb": (26, 28, 32), "text_lines": ["GOOD", "CIRCUITS", "BRIGHTER", "TOMORROWS"],
        "bot_rgb": (64, 88, 122), "bot_pat": "denim", "shoe_rgb": (32, 34, 38),
        "landmarks": {"cx_ratio": 0.500, "half_w_ratio": 0.340, "eye_y_ratio": 0.280, "px_per_v_ratio": 0.690, "cheek_y0": 0.36, "cheek_y1": 0.42, "forehead_y0": 0.14, "forehead_y1": 0.20},
    },
    {
        "id": "premanand", "gender": "M", "s": 1.02, "bw": 1.03, "slim": 1.00, "face_w": 1.03, "jaw_w": 1.04,
        "radiance": "father", "hair_style": "mature_male", "hair_grey": 0.16, "facial_hair": "moustache",
        "outfit": "tucked_shirt_rolled", "footwear": "loafers", "spectacles": True,
        "top_rgb": (152, 160, 134), "top_pat": "plain",
        "bot_rgb": (54, 56, 60), "bot_pat": "plain", "shoe_rgb": (24, 24, 26), "belt_rgb": (26, 26, 28),
        "landmarks": {"cx_ratio": 0.480, "half_w_ratio": 0.380, "eye_y_ratio": 0.295, "px_per_v_ratio": 0.700, "cheek_y0": 0.37, "cheek_y1": 0.43, "forehead_y0": 0.15, "forehead_y1": 0.21},
    },
    {
        # ATHIRA MISS: Original realistic face, slightly darker natural Indian skin tone, distinct face geometry!
        "id": "athira", "gender": "F", "s": 0.97, "bw": 1.01, "slim": 0.97, "face_w": 1.03, "jaw_w": 1.02,
        "radiance": "mother", "hair_style": "neat_low_pony", "hair_grey": 0.0, "facial_hair": None,
        "outfit": "churidar", "footwear": "flats", "necklace": True,
        "top_rgb": (38, 112, 132), "top_pat": "plain",
        "dupatta_rgb": (224, 208, 178), "dupatta_pat": "floral", "dupatta_accent": (176, 138, 86),
        "bot_rgb": (220, 206, 180), "bot_pat": "plain", "shoe_rgb": (88, 56, 36),
        "landmarks": {"cx_ratio": 0.500, "half_w_ratio": 0.240, "eye_y_ratio": 0.405, "px_per_v_ratio": 0.640, "cheek_y0": 0.48, "cheek_y1": 0.54, "forehead_y0": 0.26, "forehead_y1": 0.32},
    },
    {
        "id": "lalu", "gender": "M", "s": 1.02, "bw": 1.04, "slim": 1.01, "face_w": 1.04, "jaw_w": 1.05,
        "radiance": "father", "hair_style": "full_male", "hair_grey": 0.04, "facial_hair": "moustache",
        "outfit": "tucked_shirt_rolled", "footwear": "loafers", "spectacles": True,
        "top_rgb": (118, 48, 56), "top_pat": "plaid", "top_accent": (72, 28, 34), "top_border": (178, 134, 136),
        "bot_rgb": (186, 170, 142), "bot_pat": "plain", "shoe_rgb": (40, 30, 24), "belt_rgb": (32, 26, 22),
        "landmarks": {"cx_ratio": 0.520, "half_w_ratio": 0.380, "eye_y_ratio": 0.315, "px_per_v_ratio": 0.700, "cheek_y0": 0.39, "cheek_y1": 0.45, "forehead_y0": 0.17, "forehead_y1": 0.23},
    },
]


def build_faculty_glb(cfg, idx):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    fid = cfg["id"]
    s = cfg["s"]
    bw = cfg["bw"]
    slim = cfg["slim"]
    is_f = cfg["gender"] == "F"
    tmp_dir = f"/tmp/faculty_tex_{fid}"
    os.makedirs(tmp_dir, exist_ok=True)

    # 1. Face & Body Skin PBR maps from approved faculty reference portrait
    crop_path = os.path.join(CROP_DIR, f"{fid}.png")
    crop_im = Image.open(crop_path)
    cw, ch = crop_im.size

    face_albedo = os.path.join(tmp_dir, "face_albedo.png")
    face_rough = os.path.join(tmp_dir, "face_rough.png")
    face_norm = os.path.join(tmp_dir, "face_norm.png")
    # For bald Sooryan Sir, push hair_arch_top to 1.0 so the entire scalp stays natural skin!
    hair_arch = 1.05 if cfg["hair_style"] == "bald" else 0.810
    skin_rgb = generate_face_textures_from_ref(
        crop_path,
        crop_box=(0, 0, cw, ch),
        landmarks=cfg["landmarks"],
        albedo_path=face_albedo,
        rough_path=face_rough,
        normal_path=face_norm,
        root_col_rgb=(26.0, 24.0, 24.0),
        hair_arch_top=hair_arch,
        seed_base=1100 + idx * 19,
        radiance_style=cfg["radiance"],
    )

    body_albedo = os.path.join(tmp_dir, "body_albedo.png")
    body_rough = os.path.join(tmp_dir, "body_rough.png")
    body_norm = os.path.join(tmp_dir, "body_norm.png")
    generate_body_skin_textures(skin_rgb, body_albedo, body_rough, body_norm, seed_base=1300 + idx * 13)

    hair_albedo = os.path.join(tmp_dir, "hair_albedo.png")
    hair_norm = os.path.join(tmp_dir, "hair_norm.png")
    gen_faculty_hair_tex(hair_albedo, hair_norm, grey_ratio=cfg.get("hair_grey", 0.0), seed=1500 + idx)

    top_albedo = os.path.join(tmp_dir, "top_albedo.png")
    top_norm = os.path.join(tmp_dir, "top_norm.png")
    gen_faculty_fabric_tex(
        top_albedo, top_norm, cfg["top_rgb"],
        pattern=cfg.get("top_pat", "plain"),
        accent_rgb=cfg.get("top_accent"),
        border_rgb=cfg.get("top_border"),
        seed=1700 + idx * 7,
    )

    bot_albedo = os.path.join(tmp_dir, "bot_albedo.png")
    bot_norm = os.path.join(tmp_dir, "bot_norm.png")
    gen_faculty_fabric_tex(
        bot_albedo, bot_norm, cfg["bot_rgb"],
        pattern=cfg.get("bot_pat", "plain"),
        accent_rgb=cfg.get("bot_accent"),
        border_rgb=cfg.get("bot_border"),
        seed=1900 + idx * 7,
    )

    # 2. PBR Materials (matching Sishna's realistic skin & fabric shading standard)
    mat_face = make_pbr_mat("Mat_StudentFace", face_albedo, face_rough, face_norm, roughness=0.55, subsurf=0.24, coat=0.02, coat_rough=0.58, sheen=0.14, normal_strength=0.12)
    mat_skin = make_pbr_mat("Mat_StudentSkin", body_albedo, body_rough, body_norm, roughness=0.55, subsurf=0.24, coat=0.02, coat_rough=0.58, sheen=0.14, normal_strength=0.13)
    mat_hair = make_pbr_mat("Mat_StudentHair", hair_albedo, None, hair_norm, roughness=0.40, sheen=0.18, coat=0.07, normal_strength=0.48, double_sided=True)
    mat_top = make_pbr_mat("Mat_StudentTop", top_albedo, None, top_norm, roughness=0.72, sheen=0.14, normal_strength=0.38, double_sided=True)
    mat_bot = make_pbr_mat("Mat_StudentBottom", bot_albedo, None, bot_norm, roughness=0.74, sheen=0.14, normal_strength=0.36, double_sided=True)

    sr = cfg["shoe_rgb"]
    mat_shoe = make_pbr_mat("Mat_StudentShoe", base_color=(sr[0] / 255.0, sr[1] / 255.0, sr[2] / 255.0, 1.0), roughness=0.42)
    mat_sole = make_pbr_mat("Mat_StudentSole", base_color=(0.90, 0.90, 0.89, 1.0), roughness=0.65)
    br = cfg.get("belt_rgb", (28, 26, 26))
    mat_accent = make_pbr_mat("Mat_StudentAccent", base_color=(br[0] / 255.0, br[1] / 255.0, br[2] / 255.0, 1.0), roughness=0.38)

    mats = {"skin": mat_skin, "top": mat_top, "bottom": mat_bot, "shoe": mat_shoe, "sole": mat_sole, "accent": mat_accent}

    if "dupatta_rgb" in cfg:
        dup_a = os.path.join(tmp_dir, "dup_albedo.png")
        dup_n = os.path.join(tmp_dir, "dup_norm.png")
        gen_faculty_fabric_tex(dup_a, dup_n, cfg["dupatta_rgb"], pattern=cfg.get("dupatta_pat", "plain"), accent_rgb=cfg.get("dupatta_accent"), seed=2100 + idx)
        mats["dupatta"] = make_pbr_mat("Mat_StudentDupatta", dup_a, None, dup_n, roughness=0.70, sheen=0.18, normal_strength=0.32, double_sided=True)

    if "inner_tee_rgb" in cfg:
        tee_a = os.path.join(tmp_dir, "tee_albedo.png")
        tee_n = os.path.join(tmp_dir, "tee_norm.png")
        gen_faculty_fabric_tex(tee_a, tee_n, cfg["inner_tee_rgb"], pattern="plain", accent_rgb=(235, 236, 238), text_lines=cfg.get("text_lines"), seed=2200 + idx)
        mats["inner_tee"] = make_pbr_mat("Mat_FacultyInnerTee", tee_a, None, tee_n, roughness=0.76, sheen=0.10, normal_strength=0.32, double_sided=True)

    # 3. 28-Bone Standard Human Armature
    arm_obj = build_human_armature(f"Faculty_{fid}_Armature", h_scale=s)
    torso_weights, arm_weights, torso_leg_weights = make_scaled_weight_fns(s)

    # 4. Sculpted 26-Ring Head + 6 GLTF Facial Expression Morph Targets
    def sculpt_fn(x, y, z, ca, sa):
        return sculpt_face_features(x, y, z, ca, sa, s=s, feminine=is_f, style=cfg["radiance"])

    head_sections = build_beautiful_head_sections(
        s,
        lower_sections=[
            (1.360 * s, 0.0, 0.000, 0.128 * s * bw, 0.078 * s * bw, 0.0, 0.002 * s),
            (1.410 * s, 0.0, 0.001 * s, 0.060 * s * bw, 0.054 * s * bw, 0.0, 0.0),
            (1.448 * s, 0.0, 0.000, 0.049 * s * bw, 0.049 * s * bw, 0.0, 0.0),
            (1.472 * s, 0.0, -0.002 * s, 0.047 * s * bw, 0.052 * s * bw, 0.0, 0.001 * s),
        ],
        face_w=cfg["face_w"],
        jaw_w=cfg["jaw_w"],
    )
    head_obj = create_loft_mesh(
        f"{fid}_head",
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

    build_ears(fid, mat_skin, arm_obj, s=s)
    build_arms_and_hands(fid, mat_skin, arm_obj, arm_weights, s=s, slim=slim)

    # 5. Footwear (grounded cleanly at z = 0)
    if cfg["footwear"] == "sneakers":
        ground_obj = build_sneakers(fid, mat_shoe, mat_sole, arm_obj, s=s, slim=slim)
    else:
        ground_obj = build_flats_or_loafers(fid, mat_shoe, mat_skin, arm_obj, s=s, heeled=False)

    # 6. Hair & Facial Hair
    build_faculty_hair(fid, cfg["hair_style"], mat_hair, arm_obj, s=s)
    if cfg.get("facial_hair"):
        build_facial_hair(fid, cfg["facial_hair"], mat_hair, arm_obj, s=s, face_w=cfg["face_w"])

    # 7. Clothing
    if cfg["outfit"] == "saree":
        build_saree_outfit(cfg, mats, arm_obj, torso_weights, arm_weights, torso_leg_weights, s, bw)
    elif cfg["outfit"] == "churidar":
        build_churidar_outfit(cfg, mats, arm_obj, torso_weights, arm_weights, torso_leg_weights, s, bw, slim)
    else:
        build_male_faculty_outfit(cfg, mats, arm_obj, torso_weights, arm_weights, torso_leg_weights, s, bw, slim)

    # 8. Accessories (Spectacles, Gold Necklace)
    if cfg.get("spectacles"):
        mat_frame = make_pbr_mat("Mat_SpecFrame", base_color=(0.06, 0.06, 0.07, 1.0), roughness=0.24, metallic=0.25)
        mat_lens = make_pbr_mat("Mat_SpecLens", base_color=(0.82, 0.88, 0.94, 0.22), roughness=0.05, coat=0.6)
        mat_lens.blend_method = 'BLEND'
        build_spectacles(fid, mat_frame, mat_lens, arm_obj, s=s)

    if cfg.get("necklace"):
        mat_gold = make_pbr_mat("Mat_StudentGold", base_color=(0.90, 0.72, 0.24, 1.0), roughness=0.20, metallic=0.92)
        build_gold_hoops_necklace(fid, mat_gold, arm_obj, s=s, hoops=False, necklace=True)

    # 9. Export compact WebP-packed GLB grounded at z = 0
    out_path = os.path.join(OUT_DIR, f"faculty_{fid}.glb")
    export_character_glb(arm_obj, ground_obj, out_path)


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    only_ids = None
    if "--only" in args:
        i = args.index("--only")
        if i + 1 < len(args):
            only_ids = set(args[i + 1].split(","))

    for idx, cfg in enumerate(FACULTY):
        if only_ids and cfg["id"] not in only_ids:
            continue
        build_faculty_glb(cfg, idx)


if __name__ == "__main__":
    main()
