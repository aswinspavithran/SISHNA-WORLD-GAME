"""
Production-quality 3D character generator for the 3 Special Named Jyothi Engineering College NPCs:
  1. Sneha (CSE Department) — Sishna's friend, normal-fit young Indian woman, stylish modern college outfit
     (fashionable top + jeans + sneakers + sleek layered hair + gold studs).
  2. Indrajith (Mechanical Engineering) — Aswin's classmate, young Indian man, permanent dark-rimmed spectacles,
     noticeable curly black hair, slightly dark natural Indian skin tone, modern casual shirt + jeans + sneakers.
  3. Anusree (Civil Engineering) — 100% distinct from GECT ECE Anusree! Young Indian woman, slightly heavy body
     type, churidar kameez + contrasting draped shawl (dupatta) + short ponytail + practical flats.

Reuses Sishna's sculpted 26-ring head topology, 6 GLTF facial morph targets, 28-bone humanoid armature,
and WebP-packed PBR GLBs.

Usage:
  blender --background --python scripts/build_jyothi_special_npcs_glb.py
"""
import bpy
import math
import os
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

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
    build_backpack,
    build_female_outfit,
    build_flats_or_loafers,
    build_gold_hoops_necklace,
    build_hairstyle,
    build_male_outfit,
    build_sneakers,
    build_spectacles,
    gen_fabric_tex,
)

OUT_DIR = "/workspace/assets/models"
os.makedirs(OUT_DIR, exist_ok=True)


def gen_special_indian_face_tex(
    out_albedo,
    out_rough,
    out_norm,
    skin_rgb,
    is_female=True,
    lip_rgb=(166, 86, 84),
    brow_thick=4,
    has_bindi=False,
    stubble=False,
    seed=5000,
):
    """Generates a high-detail 1024x1024 realistic painted Indian face PBR map aligned to head UVs."""
    W, H = 1024, 1024
    n1 = value_noise_2d(H, W, 96, 96, seed=seed) - 0.5
    n2 = value_noise_2d(H, W, 28, 28, seed=seed + 1) - 0.5
    n3 = value_noise_2d(H, W, 180, 180, seed=seed + 2) - 0.5
    arr = np.zeros((H, W, 3), dtype=np.float32)
    for c in range(3):
        arr[:, :, c] = skin_rgb[c] + n1 * 7.5 + n2 * 5.0 + n3 * 2.5

    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")
    draw = ImageDraw.Draw(img, "RGBA")

    cx = int(W * 0.50)
    eye_y = int((1.0 - 0.517) * H)
    brow_y = int((1.0 - 0.608) * H)
    nose_y = int((1.0 - 0.365) * H)
    mouth_y = int((1.0 - 0.222) * H)
    eye_dx = int(W * 0.068)

    # Soft forehead & jawline warm contour
    draw.ellipse([cx - 210, brow_y - 160, cx + 210, brow_y - 15], fill=(255, 236, 218, 20))
    draw.ellipse([cx - 190, mouth_y + 30, cx + 190, mouth_y + 165], fill=(55, 34, 24, 24))

    for sx in (-1, 1):
        ex = cx + sx * eye_dx
        # Warm natural cheek glow
        blush_alpha = 36 if is_female else 18
        draw.ellipse([ex - 54, eye_y + 34, ex + 54, eye_y + 108], fill=(184, 104, 88, blush_alpha))
        # Eye socket subtle depth
        draw.ellipse([ex - 36, eye_y - 20, ex + 36, eye_y + 20], fill=(64, 42, 32, 46))
        # Sclera
        draw.ellipse([ex - 26, eye_y - 12, ex + 26, eye_y + 12], fill=(240, 236, 230, 250))
        # Deep brown Indian iris + pupil + highlight
        draw.ellipse([ex - 12, eye_y - 12, ex + 12, eye_y + 12], fill=(40, 24, 16, 255))
        draw.ellipse([ex - 9, eye_y - 9, ex + 9, eye_y + 9], fill=(56, 34, 22, 230))
        draw.ellipse([ex - 5, eye_y - 5, ex + 5, eye_y + 5], fill=(12, 10, 10, 255))
        draw.ellipse([ex - 4, eye_y - 6, ex, eye_y - 2], fill=(252, 252, 255, 235))
        # Upper kajal / lash line
        lash_w = 6 if is_female else 4
        draw.arc([ex - 28, eye_y - 14, ex + 28, eye_y + 14], start=188, end=352, fill=(18, 14, 14, 245), width=lash_w)
        # Eyebrows
        bw = 38 if is_female else 44
        bh = brow_thick * 2
        draw.rounded_rectangle([ex - bw, brow_y - bh, ex + bw, brow_y + bh], radius=6, fill=(24, 18, 16, 228))

    if has_bindi:
        # Subtle small maroon/black Kerala college bindi
        draw.ellipse([cx - 5, brow_y - 8, cx + 5, brow_y + 4], fill=(112, 24, 34, 235))

    # Nose highlight & nostrils
    draw.line([(cx, eye_y + 12), (cx, nose_y)], fill=(255, 236, 218, 42), width=8)
    draw.ellipse([cx - 22, nose_y - 6, cx - 8, nose_y + 6], fill=(64, 40, 30, 130))
    draw.ellipse([cx + 8, nose_y - 6, cx + 22, nose_y + 6], fill=(64, 40, 30, 130))

    # Lips
    lr, lg, lb = lip_rgb
    draw.ellipse([cx - 42, mouth_y - 14, cx + 42, mouth_y + 16], fill=(lr, lg, lb, 195))
    draw.line([(cx - 38, mouth_y), (cx + 38, mouth_y)], fill=(max(0, lr - 65), max(0, lg - 40), max(0, lb - 40), 195), width=4)

    if stubble:
        # Light realistic young-adult stubble shadow around jaw & upper lip
        draw.rounded_rectangle([cx - 52, mouth_y - 34, cx + 52, mouth_y - 16], radius=8, fill=(26, 20, 18, 72))
        draw.arc([cx - 135, mouth_y - 20, cx + 135, mouth_y + 135], start=15, end=165, fill=(26, 20, 18, 62), width=26)

    # Hairline top band
    draw.rectangle([0, 0, W, int(H * 0.16)], fill=(22, 18, 18, 235))

    img = img.filter(ImageFilter.GaussianBlur(0.8))
    img.save(out_albedo)

    rough = np.full((H, W), 146, dtype=np.uint8)
    Image.fromarray(rough, mode="L").save(out_rough)
    h_map = 0.5 + n1 * 0.14 + n3 * 0.05
    height_to_normal_png(h_map, out_norm, strength=0.38)


def build_short_ponytail(prefix, hair_mat, tie_mat, arm_obj, s=1.0):
    """Builds Anusree's signature neat short ponytail (completely distinct from GECT Anusree's high long ponytail)."""
    parts = []
    # Smooth scalp cap
    cap_sec = [
        (1.530 * s, 0.0, 0.036 * s, 0.076 * s, 0.080 * s, 0.012 * s, -0.064 * s),
        (1.590 * s, 0.0, 0.024 * s, 0.086 * s, 0.097 * s, 0.016 * s, -0.044 * s),
        (1.644 * s, 0.0, 0.012 * s, 0.090 * s, 0.105 * s, 0.015 * s, -0.014 * s),
        (1.686 * s, 0.0, 0.008 * s, 0.085 * s, 0.100 * s, 0.012 * s, 0.002 * s),
        (1.714 * s, 0.0, 0.008 * s, 0.058 * s, 0.072 * s, 0.006 * s, 0.0),
        (1.728 * s, 0.0, 0.009 * s, 0.022 * s, 0.026 * s, 0.0, 0.0),
    ]
    cap_obj = create_loft_mesh(f"{prefix}_hair_cap", cap_sec, hair_mat, cap_bottom=False, segs=32, subdiv=1)
    assign_weights(cap_obj, lambda _co: {"Head": 1.0})
    parts.append(cap_obj)

    # Soft center-parted front wisps tucked behind ears
    for sx in (1.0, -1.0):
        for j in range(3):
            pts = [
                ((sx * (0.012 + j * 0.015) * s, -0.066 * s + j * 0.006 * s, (1.672 - j * 0.008) * s), 0.011 * s, 0.008 * s),
                ((sx * 0.076 * s, -0.020 * s, (1.622 - j * 0.010) * s), 0.011 * s, 0.008 * s),
                ((sx * 0.080 * s, 0.038 * s, 1.562 * s), 0.010 * s, 0.008 * s),
            ]
            o = create_tube_along_points(f"{prefix}_wisp_{sx}_{j}", pts, hair_mat, segs=8, subdiv=1)
            assign_weights(o, lambda _co: {"Head": 1.0})
            parts.append(o)

    # Matching fabric hair tie at mid-back of head
    bpy.ops.mesh.primitive_torus_add(
        major_segments=18,
        minor_segments=8,
        major_radius=0.026 * s,
        minor_radius=0.008 * s,
        location=(0.0, 0.104 * s, 1.585 * s),
        rotation=(math.radians(78), 0, 0),
    )
    tie = bpy.context.active_object
    tie.data.materials.append(tie_mat)
    assign_weights(tie, lambda _co: {"Head": 1.0})
    parts.append(tie)

    # Short compact ponytail ending around upper nape/shoulders (distinctly short!)
    for k in range(6):
        ang = (k / 6.0) * math.pi * 2.0
        ox = math.cos(ang) * 0.018 * s
        oy = math.sin(ang) * 0.015 * s
        pts = [
            ((ox * 0.3, 0.104 * s, 1.585 * s), 0.020 * s, 0.018 * s),
            ((ox * 0.9, 0.132 * s + oy * 0.5, 1.545 * s), 0.026 * s, 0.022 * s),
            ((ox * 1.1, 0.136 * s + oy * 0.8, 1.475 * s), 0.022 * s, 0.018 * s),
            ((ox * 0.8, 0.128 * s + oy * 0.6, 1.425 * s), 0.012 * s, 0.010 * s),
        ]
        po = create_tube_along_points(f"{prefix}_shortpony_{k}", pts, hair_mat, segs=8, subdiv=1)
        assign_weights(po, lambda co: {"Head": 0.85, "Neck": 0.15} if co.z > 1.50 * s else {"Head": 0.55, "Neck": 0.45})
        parts.append(po)

    joined = join_objects(parts, f"{prefix}_short_ponytail")
    attach_armature(joined, arm_obj)
    return joined


def build_churidar_shawl(prefix, shawl_mat, arm_obj, torso_weights, s=1.0, bw=1.14):
    """Builds a realistic draped Indian churidar shawl (dupatta) across the chest and over both shoulders."""
    parts = []
    cy_f = -0.118 * s * bw
    cy_b = 0.114 * s * bw
    # Central U-draped pleated front shawl sweep across chest
    for k in range(3):
        z_off = k * 0.032 * s
        pts = []
        for i in range(15):
            t = i / 14.0
            a = -1.0 + t * 2.0
            sx = a * 0.152 * s * bw
            sy = cy_f - (1.0 - a * a) * 0.028 * s - k * 0.005 * s
            sz = (1.375 - (1.0 - a * a) * 0.185) * s - z_off
            pts.append(((sx, sy, sz), 0.034 * s, 0.012 * s))
        o = create_tube_along_points(f"{prefix}_shawl_front_{k}", pts, shawl_mat, segs=10, subdiv=1)
        parts.append(o)

    # Left & Right shoulder drapes cascading down the back
    for sx_dir, side in ((1.0, "L"), (-1.0, "R")):
        pts = [
            ((sx_dir * 0.148 * s * bw, cy_f * 0.72, 1.365 * s), 0.038 * s, 0.012 * s),
            ((sx_dir * 0.144 * s * bw, 0.005 * s, 1.408 * s), 0.042 * s, 0.013 * s),
            ((sx_dir * 0.138 * s * bw, cy_b * 0.96, 1.310 * s), 0.044 * s, 0.013 * s),
            ((sx_dir * 0.132 * s * bw, cy_b * 1.05, 1.120 * s), 0.048 * s, 0.013 * s),
            ((sx_dir * 0.125 * s * bw, cy_b * 1.02, 0.940 * s), 0.042 * s, 0.012 * s),
        ]
        o = create_tube_along_points(f"{prefix}_shawl_back_{side}", pts, shawl_mat, segs=10, subdiv=1)
        parts.append(o)

    joined = join_objects(parts, f"{prefix}_churidar_shawl")
    bind_to_armature(joined, arm_obj, torso_weights)
    return joined


SPECIAL_CHARS = [
    {
        "id": "jec_sneha",
        "gender": "F",
        "s": 0.97,
        "bw": 0.98,
        "slim": 0.94,
        "face_w": 0.98,
        "jaw_w": 0.96,
        "skin_rgb": (198, 148, 118),
        "lip_rgb": (176, 86, 88),
        "brow_thick": 4,
        "has_bindi": False,
        "stubble": False,
        "hair_style": "butterfly_long",
        "hair_rgb": (22, 18, 18),
        "outfit": "button_shirt_jeans",
        "top_rgb": (64, 134, 128),       # Stylish modern sage-teal top
        "top_pattern": "plain",
        "bot_rgb": (48, 70, 102),        # Dark indigo slim jeans
        "bot_pattern": "denim",
        "footwear": "sneakers",
        "shoe_rgb": (238, 238, 240),
        "spectacles": False,
        "backpack": True,
        "pack_rgb": (0.16, 0.14, 0.22),
        "jewellery": True,
        "shawl": False,
    },
    {
        "id": "jec_indrajith",
        "gender": "M",
        "s": 1.03,
        "bw": 1.01,
        "slim": 0.98,
        "face_w": 1.02,
        "jaw_w": 1.03,
        "skin_rgb": (146, 102, 74),      # Slightly dark natural Indian skin tone
        "lip_rgb": (122, 74, 66),
        "brow_thick": 5,
        "has_bindi": False,
        "stubble": True,
        "hair_style": "curly_male",      # Permanent noticeable curly black hair
        "hair_rgb": (16, 15, 16),
        "outfit": "plaid_shirt",
        "top_rgb": (74, 96, 72),         # Modern casual olive-green shirt
        "top_accent": (42, 56, 46),
        "top_pattern": "plaid",
        "bot_rgb": (46, 54, 68),         # Dark charcoal jeans/trousers
        "bot_pattern": "denim",
        "footwear": "sneakers",
        "shoe_rgb": (228, 228, 226),
        "spectacles": True,              # Permanent spectacles!
        "backpack": True,
        "pack_rgb": (0.12, 0.14, 0.18),
        "jewellery": False,
        "shawl": False,
    },
    {
        "id": "jec_anusree",
        "gender": "F",
        "s": 0.96,
        "bw": 1.14,                      # Slightly heavy body type (completely distinct from GECT Anusree!)
        "slim": 1.10,
        "face_w": 1.07,
        "jaw_w": 1.06,
        "skin_rgb": (180, 132, 100),
        "lip_rgb": (158, 84, 80),
        "brow_thick": 4,
        "has_bindi": True,
        "stubble": False,
        "hair_style": "short_ponytail",  # Short ponytail!
        "hair_rgb": (18, 16, 16),
        "outfit": "kurti_churidar",
        "top_rgb": (198, 146, 54),       # Warm mustard-gold churidar kameez
        "top_accent": (132, 34, 52),     # Contrasting maroon motif
        "top_pattern": "floral",
        "bot_rgb": (124, 30, 48),        # Deep maroon churidar leggings
        "bot_pattern": "plain",
        "shawl_rgb": (136, 32, 54),      # Contrasting draped maroon shawl (dupatta)
        "footwear": "flats",
        "shoe_rgb": (82, 48, 38),
        "spectacles": False,
        "backpack": True,
        "pack_rgb": (0.24, 0.15, 0.16),
        "jewellery": True,
        "shawl": True,
    },
]


def build_special_character(cfg, idx):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    cid = cfg["id"]
    s, bw, slim = cfg["s"], cfg["bw"], cfg["slim"]
    is_f = cfg["gender"] == "F"
    tmp_dir = f"/tmp/jec_special_{cid}"
    os.makedirs(tmp_dir, exist_ok=True)

    face_a = os.path.join(tmp_dir, "face_a.png")
    face_r = os.path.join(tmp_dir, "face_r.png")
    face_n = os.path.join(tmp_dir, "face_n.png")
    gen_special_indian_face_tex(
        face_a,
        face_r,
        face_n,
        cfg["skin_rgb"],
        is_female=is_f,
        lip_rgb=cfg["lip_rgb"],
        brow_thick=cfg["brow_thick"],
        has_bindi=cfg["has_bindi"],
        stubble=cfg["stubble"],
        seed=5200 + idx * 43,
    )

    body_a = os.path.join(tmp_dir, "body_a.png")
    body_r = os.path.join(tmp_dir, "body_r.png")
    body_n = os.path.join(tmp_dir, "body_n.png")
    generate_body_skin_textures(cfg["skin_rgb"], body_a, body_r, body_n, seed_base=5400 + idx * 29)

    hair_a = os.path.join(tmp_dir, "hair_a.png")
    hair_n = os.path.join(tmp_dir, "hair_n.png")
    generate_hair_textures(hair_a, hair_n, base_rgb=cfg["hair_rgb"], seed=5600 + idx * 17)

    top_a = os.path.join(tmp_dir, "top_a.png")
    top_n = os.path.join(tmp_dir, "top_n.png")
    gen_fabric_tex(
        top_a,
        top_n,
        cfg["top_rgb"],
        pattern=cfg["top_pattern"],
        accent_rgb=cfg.get("top_accent"),
        seed=5800 + idx * 19,
    )

    bot_a = os.path.join(tmp_dir, "bot_a.png")
    bot_n = os.path.join(tmp_dir, "bot_n.png")
    gen_fabric_tex(bot_a, bot_n, cfg["bot_rgb"], pattern=cfg["bot_pattern"], seed=6000 + idx * 23)

    mat_face = make_pbr_mat("Mat_StudentFace", face_a, face_r, face_n, roughness=0.54, subsurf=0.26, normal_strength=0.14)
    mat_skin = make_pbr_mat("Mat_StudentSkin", body_a, body_r, body_n, roughness=0.54, subsurf=0.26, normal_strength=0.14)
    mat_hair = make_pbr_mat("Mat_StudentHair", hair_a, None, hair_n, roughness=0.38, sheen=0.18, normal_strength=0.45, double_sided=True)
    mat_top = make_pbr_mat("Mat_StudentTop", top_a, None, top_n, roughness=0.72, sheen=0.14, normal_strength=0.38, double_sided=True)
    mat_bot = make_pbr_mat("Mat_StudentBottom", bot_a, None, bot_n, roughness=0.76, sheen=0.10, normal_strength=0.38, double_sided=True)
    sr = cfg["shoe_rgb"]
    mat_shoe = make_pbr_mat("Mat_StudentShoe", base_color=(sr[0] / 255.0, sr[1] / 255.0, sr[2] / 255.0, 1.0), roughness=0.46)
    mat_sole = make_pbr_mat("Mat_StudentSole", base_color=(0.92, 0.92, 0.90, 1.0), roughness=0.64)
    mat_accent = make_pbr_mat("Mat_StudentAccent", base_color=(0.12, 0.12, 0.14, 1.0), roughness=0.38)

    mats = {
        "skin": mat_skin,
        "top": mat_top,
        "bottom": mat_bot,
        "shoe": mat_shoe,
        "sole": mat_sole,
        "accent": mat_accent,
    }

    arm_obj = build_human_armature(f"{cid}_Armature", h_scale=s)
    torso_weights, arm_weights, torso_leg_weights = make_scaled_weight_fns(s)

    def sculpt_fn(x, y, z, ca, sa):
        return sculpt_face_features(x, y, z, ca, sa, s=s, feminine=is_f, style="teen" if is_f else "father")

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
        f"{cid}_head",
        head_sections,
        mat_face,
        cap_bottom=False,
        segs=48,
        subdiv=1,
        sculpt_fn=sculpt_fn,
        uv_v_mode="z",
        z_uv_min=1.484 * s,
        z_uv_max=1.710 * s,
    )
    add_facial_morph_targets(head_obj, eye_z=1.6008 * s, mouth_z=1.5343 * s, brow_z=1.6224 * s, scale=s)
    bind_to_armature(head_obj, arm_obj, torso_weights)

    build_ears(cid, mat_skin, arm_obj, s=s)
    build_arms_and_hands(cid, mat_skin, arm_obj, arm_weights, s=s, slim=slim)

    if cfg["footwear"] == "sneakers":
        ground_obj = build_sneakers(cid, mat_shoe, mat_sole, arm_obj, s=s, slim=slim)
    else:
        ground_obj = build_flats_or_loafers(cid, mat_shoe, mat_skin, arm_obj, s=s, heeled=False)

    if cfg["hair_style"] == "short_ponytail":
        sh_rgb = cfg.get("shawl_rgb", (136, 32, 54))
        mat_tie = make_pbr_mat(
            "Mat_HairTie",
            base_color=(sh_rgb[0] / 255.0, sh_rgb[1] / 255.0, sh_rgb[2] / 255.0, 1.0),
            roughness=0.55,
        )
        build_short_ponytail(cid, mat_hair, mat_tie, arm_obj, s=s)
    else:
        build_hairstyle(cid, cfg["hair_style"], mat_hair, arm_obj, s=s)

    if is_f:
        build_female_outfit(cfg, mats, arm_obj, torso_weights, arm_weights, torso_leg_weights, s, bw, slim)
    else:
        build_male_outfit(cfg, mats, arm_obj, torso_weights, arm_weights, torso_leg_weights, s, bw, slim)

    if cfg.get("shawl"):
        shawl_a = os.path.join(tmp_dir, "shawl_a.png")
        shawl_n = os.path.join(tmp_dir, "shawl_n.png")
        gen_fabric_tex(shawl_a, shawl_n, cfg["shawl_rgb"], pattern="plain", seed=6200 + idx)
        mat_shawl = make_pbr_mat(
            "Mat_StudentShawl",
            shawl_a,
            None,
            shawl_n,
            roughness=0.68,
            sheen=0.22,
            normal_strength=0.35,
            double_sided=True,
        )
        build_churidar_shawl(cid, mat_shawl, arm_obj, torso_weights, s=s, bw=bw)

    if cfg.get("spectacles"):
        mat_frame = make_pbr_mat("Mat_SpecFrame", base_color=(0.06, 0.05, 0.05, 1.0), roughness=0.24, metallic=0.35)
        mat_lens = make_pbr_mat("Mat_SpecLens", base_color=(0.82, 0.90, 0.98, 0.24), roughness=0.06, metallic=0.1)
        mat_lens.blend_method = "BLEND"
        build_spectacles(cid, mat_frame, mat_lens, arm_obj, s=s)

    if cfg.get("jewellery"):
        mat_gold = make_pbr_mat("Mat_Gold", base_color=(0.88, 0.72, 0.30, 1.0), roughness=0.22, metallic=0.88)
        build_gold_hoops_necklace(cid, mat_gold, arm_obj, s=s, hoops=True, necklace=True)

    if cfg.get("backpack"):
        pr = cfg["pack_rgb"]
        mat_pack = make_pbr_mat("Mat_Backpack", base_color=(pr[0], pr[1], pr[2], 1.0), roughness=0.72)
        build_backpack(cid, mat_pack, arm_obj, torso_weights, s=s, body_w=bw)

    out_path = os.path.join(OUT_DIR, f"{cid}.glb")
    export_character_glb(arm_obj, ground_obj, out_path)
    print(f"[JEC Special] Exported {out_path}")


if __name__ == "__main__":
    for idx, cfg in enumerate(SPECIAL_CHARS):
        build_special_character(cfg, idx)
