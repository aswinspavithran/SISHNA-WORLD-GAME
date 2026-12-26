"""
Generates 6 lightweight, rigged, anatomically realistic Indian college archetype GLBs
for the GECT Campus-Wide NPC Population Expansion (students & background staff):
  - gect_bg_f_kurti.glb   (Female student: kurti + leggings + backpack + neat ponytail)
  - gect_bg_f_casual.glb  (Female student: casual top + jeans + sneakers + long wavy hair)
  - gect_bg_f_saree.glb   (Female staff/faculty: saree + blouse + neat bun)
  - gect_bg_m_shirt.glb   (Male student: casual button shirt + chinos + backpack + swept hair)
  - gect_bg_m_tee.glb     (Male student: T-shirt + denim jeans + sneakers + curly hair)
  - gect_bg_m_staff.glb   (Male staff/technician/security: tucked collared shirt + trousers + belt)

At runtime, GectCampusCrowdManager clones these via SkeletonUtils.clone() and applies
per-NPC skin tone, clothing color, hair tint, body scale, and unique Indian name!

Usage:
  blender --background --python scripts/build_gect_bg_npcs_glb.py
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
    bind_to_armature,
    build_arms_and_hands,
    build_beautiful_head_sections,
    build_ears,
    build_human_armature,
    create_loft_mesh,
    export_character_glb,
    generate_body_skin_textures,
    generate_hair_textures,
    height_to_normal_png,
    make_pbr_mat,
    make_scaled_weight_fns,
    sculpt_face_features,
    value_noise_2d,
)
from build_ece_students_glb import (
    build_backpack,
    build_flats_or_loafers,
    build_hairstyle,
    build_male_outfit,
    build_female_outfit,
    build_sneakers,
    gen_fabric_tex,
)
from build_gect_faculty_glb import (
    build_faculty_hair,
    build_male_faculty_outfit,
    build_saree_outfit,
)

OUT_DIR = "/workspace/assets/models"
os.makedirs(OUT_DIR, exist_ok=True)


def gen_realistic_indian_face_tex(out_albedo, out_rough, out_norm, skin_rgb, is_female=True, has_moustache=False, seed=3000):
    """Generates a clean, realistic 512x512 painted Indian face PBR map (no flat untextured heads)."""
    W, H = 512, 512
    n1 = value_noise_2d(H, W, 64, 64, seed=seed) - 0.5
    n2 = value_noise_2d(H, W, 16, 16, seed=seed + 1) - 0.5
    arr = np.zeros((H, W, 3), dtype=np.float32)
    for c in range(3):
        arr[:, :, c] = skin_rgb[c] + n1 * 7.0 + n2 * 5.0
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")
    draw = ImageDraw.Draw(img, "RGBA")

    # UV layout matches build_beautiful_head_sections: u=0.50 is front center, v=0.517 is eye_z, v=0.222 is mouth_z
    cx = int(W * 0.50)
    eye_y = int((1.0 - 0.517) * H)
    brow_y = int((1.0 - 0.608) * H)
    nose_y = int((1.0 - 0.365) * H)
    mouth_y = int((1.0 - 0.222) * H)
    eye_dx = int(W * 0.068)

    # Subtle warm cheek blush & under-eye soft shading
    for sx in (-1, 1):
        ex = cx + sx * eye_dx
        draw.ellipse([ex - 26, eye_y + 18, ex + 26, eye_y + 54], fill=(182, 108, 92, 32))
        # Eye socket subtle shading
        draw.ellipse([ex - 18, eye_y - 10, ex + 18, eye_y + 10], fill=(70, 48, 38, 42))
        # Sclera
        draw.ellipse([ex - 13, eye_y - 6, ex + 13, eye_y + 6], fill=(238, 234, 228, 245))
        # Dark brown Indian iris & pupil
        draw.ellipse([ex - 6, eye_y - 6, ex + 6, eye_y + 6], fill=(42, 26, 18, 255))
        draw.ellipse([ex - 3, eye_y - 3, ex + 3, eye_y + 3], fill=(12, 10, 10, 255))
        # Catchlight
        draw.ellipse([ex - 2, eye_y - 3, ex, eye_y - 1], fill=(250, 250, 255, 220))
        # Upper lash line
        draw.arc([ex - 14, eye_y - 7, ex + 14, eye_y + 7], start=190, end=350, fill=(22, 16, 14, 235), width=3)
        # Eyebrow
        bw = 20 if not is_female else 18
        bh = 5 if not is_female else 4
        draw.rounded_rectangle([ex - bw, brow_y - bh, ex + bw, brow_y + bh], radius=3, fill=(28, 22, 20, 220))

    # Nose bridge & nostrils
    draw.line([(cx, eye_y + 6), (cx, nose_y)], fill=(255, 232, 214, 38), width=4)
    draw.ellipse([cx - 11, nose_y - 3, cx - 4, nose_y + 3], fill=(72, 46, 36, 120))
    draw.ellipse([cx + 4, nose_y - 3, cx + 11, nose_y + 3], fill=(72, 46, 36, 120))

    # Natural lips
    lip_col = (162, 86, 82, 185) if is_female else (142, 86, 78, 160)
    draw.ellipse([cx - 21, mouth_y - 7, cx + 21, mouth_y + 8], fill=lip_col)
    draw.line([(cx - 19, mouth_y), (cx + 19, mouth_y)], fill=(96, 48, 46, 180), width=2)

    if has_moustache:
        draw.rounded_rectangle([cx - 24, mouth_y - 17, cx + 24, mouth_y - 8], radius=4, fill=(32, 26, 24, 215))

    # Subtle hairline shading at top
    draw.rectangle([0, 0, W, int(H * 0.16)], fill=(24, 20, 20, 230))

    img = img.filter(ImageFilter.GaussianBlur(0.6))
    img.save(out_albedo)

    rough = np.full((H, W), 148, dtype=np.uint8)
    Image.fromarray(rough, mode="L").save(out_rough)
    h_map = 0.5 + n1 * 0.12
    height_to_normal_png(h_map, out_norm, strength=0.35)


ARCHETYPES = [
    {
        "id": "gect_bg_f_kurti", "gender": "F", "s": 0.96, "bw": 0.99, "slim": 0.95, "face_w": 1.00, "jaw_w": 0.98,
        "skin_rgb": (196, 146, 114), "hair_style": "neat_ponytail", "outfit": "kurti_churidar", "footwear": "flats",
        "top_rgb": (212, 212, 212), "bot_rgb": (210, 210, 210), "shoe_rgb": (96, 66, 48), "backpack": True,
    },
    {
        "id": "gect_bg_f_casual", "gender": "F", "s": 0.97, "bw": 0.98, "slim": 0.94, "face_w": 0.99, "jaw_w": 0.97,
        "skin_rgb": (184, 134, 102), "hair_style": "butterfly_long", "outfit": "button_shirt_jeans", "footwear": "sneakers",
        "top_rgb": (214, 214, 214), "bot_rgb": (82, 110, 144), "shoe_rgb": (232, 232, 232), "backpack": True,
    },
    {
        "id": "gect_bg_f_saree", "gender": "F", "s": 0.96, "bw": 1.04, "slim": 1.00, "face_w": 1.02, "jaw_w": 1.01,
        "skin_rgb": (188, 138, 106), "hair_style": "neat_bun", "outfit": "saree", "footwear": "flats",
        "top_rgb": (172, 172, 172), "bot_rgb": (196, 196, 196), "shoe_rgb": (82, 54, 38),
    },
    {
        "id": "gect_bg_m_shirt", "gender": "M", "s": 1.02, "bw": 1.00, "slim": 0.98, "face_w": 1.01, "jaw_w": 1.02,
        "skin_rgb": (182, 132, 102), "hair_style": "wavy_male", "outfit": "plaid_shirt", "footwear": "sneakers",
        "top_rgb": (212, 212, 212), "bot_rgb": (162, 152, 136), "shoe_rgb": (228, 228, 228), "backpack": True,
    },
    {
        "id": "gect_bg_m_tee", "gender": "M", "s": 1.01, "bw": 1.03, "slim": 1.00, "face_w": 1.03, "jaw_w": 1.03,
        "skin_rgb": (172, 122, 92), "hair_style": "curly_male", "outfit": "graphic_tee", "footwear": "sneakers",
        "top_rgb": (214, 214, 214), "bot_rgb": (74, 102, 138), "shoe_rgb": (232, 232, 232), "backpack": True,
    },
    {
        "id": "gect_bg_m_staff", "gender": "M", "s": 1.02, "bw": 1.02, "slim": 0.99, "face_w": 1.03, "jaw_w": 1.04,
        "skin_rgb": (178, 128, 98), "hair_style": "mature_male", "outfit": "tucked_shirt_rolled", "footwear": "loafers",
        "top_rgb": (212, 212, 212), "bot_rgb": (74, 78, 86), "shoe_rgb": (36, 32, 28), "has_moustache": True,
    },
]


def build_archetype(cfg, idx):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    aid = cfg["id"]
    s, bw, slim = cfg["s"], cfg["bw"], cfg["slim"]
    is_f = cfg["gender"] == "F"
    tmp_dir = f"/tmp/bg_npc_{aid}"
    os.makedirs(tmp_dir, exist_ok=True)

    face_a = os.path.join(tmp_dir, "face_a.png")
    face_r = os.path.join(tmp_dir, "face_r.png")
    face_n = os.path.join(tmp_dir, "face_n.png")
    gen_realistic_indian_face_tex(face_a, face_r, face_n, cfg["skin_rgb"], is_female=is_f, has_moustache=bool(cfg.get("has_moustache")), seed=3100 + idx * 31)

    body_a = os.path.join(tmp_dir, "body_a.png")
    body_r = os.path.join(tmp_dir, "body_r.png")
    body_n = os.path.join(tmp_dir, "body_n.png")
    generate_body_skin_textures(cfg["skin_rgb"], body_a, body_r, body_n, seed_base=3300 + idx * 17)

    hair_a = os.path.join(tmp_dir, "hair_a.png")
    hair_n = os.path.join(tmp_dir, "hair_n.png")
    generate_hair_textures(hair_a, hair_n, base_rgb=(20, 18, 18), seed=3500 + idx)

    top_a = os.path.join(tmp_dir, "top_a.png")
    top_n = os.path.join(tmp_dir, "top_n.png")
    gen_fabric_tex(top_a, top_n, cfg["top_rgb"], pattern="plain", seed=3700 + idx)

    bot_a = os.path.join(tmp_dir, "bot_a.png")
    bot_n = os.path.join(tmp_dir, "bot_n.png")
    gen_fabric_tex(bot_a, bot_n, cfg["bot_rgb"], pattern="denim" if "jeans" in cfg["outfit"] or cfg["outfit"] == "graphic_tee" else "plain", seed=3900 + idx)

    # Light-neutral clothing textures so runtime THREE.Color tinting produces crisp diverse colors!
    mat_face = make_pbr_mat("Mat_BgFace", face_a, face_r, face_n, roughness=0.56, subsurf=0.22, normal_strength=0.12)
    mat_skin = make_pbr_mat("Mat_BgSkin", body_a, body_r, body_n, roughness=0.56, subsurf=0.22, normal_strength=0.12)
    mat_hair = make_pbr_mat("Mat_BgHair", hair_a, None, hair_n, roughness=0.40, sheen=0.16, normal_strength=0.42, double_sided=True)
    mat_top = make_pbr_mat("Mat_BgTop", top_a, None, top_n, roughness=0.72, sheen=0.14, normal_strength=0.35, double_sided=True)
    mat_bot = make_pbr_mat("Mat_BgBottom", bot_a, None, bot_n, roughness=0.76, sheen=0.10, normal_strength=0.35, double_sided=True)
    sr = cfg["shoe_rgb"]
    mat_shoe = make_pbr_mat("Mat_BgShoe", base_color=(sr[0] / 255.0, sr[1] / 255.0, sr[2] / 255.0, 1.0), roughness=0.48)
    mat_sole = make_pbr_mat("Mat_BgSole", base_color=(0.90, 0.90, 0.89, 1.0), roughness=0.65)
    mat_accent = make_pbr_mat("Mat_BgAccent", base_color=(0.12, 0.12, 0.14, 1.0), roughness=0.40)

    mats = {"skin": mat_skin, "top": mat_top, "bottom": mat_bot, "shoe": mat_shoe, "sole": mat_sole, "accent": mat_accent}

    arm_obj = build_human_armature(f"{aid}_Armature", h_scale=s)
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
    # Slightly lighter segs=36, subdiv=0 for smooth crowd performance while preserving Sishna-grade silhouette
    head_obj = create_loft_mesh(
        f"{aid}_head",
        head_sections,
        mat_face,
        cap_bottom=False,
        segs=36,
        subdiv=0,
        sculpt_fn=sculpt_fn,
        uv_v_mode="z",
        z_uv_min=1.484 * s,
        z_uv_max=1.710 * s,
    )
    add_facial_morph_targets(head_obj, eye_z=1.6008 * s, mouth_z=1.5343 * s, brow_z=1.6224 * s, scale=s)
    bind_to_armature(head_obj, arm_obj, torso_weights)

    build_ears(aid, mat_skin, arm_obj, s=s)
    build_arms_and_hands(aid, mat_skin, arm_obj, arm_weights, s=s, slim=slim)

    if cfg["footwear"] == "sneakers":
        ground_obj = build_sneakers(aid, mat_shoe, mat_sole, arm_obj, s=s, slim=slim)
    else:
        ground_obj = build_flats_or_loafers(aid, mat_shoe, mat_skin, arm_obj, s=s, heeled=False)

    if cfg["hair_style"] in ("neat_bun", "mature_male"):
        build_faculty_hair(aid, cfg["hair_style"], mat_hair, arm_obj, s=s)
    else:
        build_hairstyle(aid, cfg["hair_style"], mat_hair, arm_obj, s=s)

    if cfg["outfit"] == "saree":
        build_saree_outfit(cfg, mats, arm_obj, torso_weights, arm_weights, torso_leg_weights, s, bw)
    elif cfg["outfit"] == "tucked_shirt_rolled":
        build_male_faculty_outfit(cfg, mats, arm_obj, torso_weights, arm_weights, torso_leg_weights, s, bw, slim)
    elif is_f:
        build_female_outfit(cfg, mats, arm_obj, torso_weights, arm_weights, torso_leg_weights, s, bw, slim)
    else:
        build_male_outfit(cfg, mats, arm_obj, torso_weights, arm_weights, torso_leg_weights, s, bw, slim)

    if cfg.get("backpack"):
        mat_pack = make_pbr_mat("Mat_BgPack", base_color=(0.14, 0.16, 0.20, 1.0), roughness=0.72)
        build_backpack(aid, mat_pack, arm_obj, torso_weights, s=s, body_w=bw)

    out_path = os.path.join(OUT_DIR, f"{aid}.glb")
    export_character_glb(arm_obj, ground_obj, out_path)


if __name__ == "__main__":
    for idx, cfg in enumerate(ARCHETYPES):
        build_archetype(cfg, idx)
