"""
Generates 8 original Jyothi Engineering College-only rigged PBR archetype GLBs
for the Jyothi Campus-Wide NPC Population (students, faculty, and non-teaching staff):
  - jec_bg_f_churidar.glb    (Female student: churidar + shawl + neat ponytail + backpack)
  - jec_bg_f_modern.glb      (Female student: modern top + jeans + sneakers + wavy layered hair + backpack)
  - jec_bg_f_specs.glb       (Female student: casual shirt + trousers + spectacles + side ponytail + backpack)
  - jec_bg_m_casual.glb      (Male student: T-shirt + denim jeans + sneakers + short wavy hair + backpack)
  - jec_bg_m_shirt_specs.glb (Male student: collared shirt + chinos + spectacles + curly hair + backpack)
  - jec_bg_f_faculty.glb     (Female faculty: formal saree + blouse + neat bun + spectacles, mature face)
  - jec_bg_m_faculty.glb     (Male faculty: formal tucked shirt + trousers + mature hair + moustache)
  - jec_bg_staff.glb         (Non-teaching staff/lab/workshop/security/canteen: collared work shirt + trousers + ID lanyard)

Zero reuse of GECT faculty or GECT crowd models!
At runtime, JyothiCampusPopulationManager clones these via SkeletonUtils.clone() and applies
unique per-NPC skin tones, clothing colors, body proportions, and unique Indian names.

Usage:
  blender --background --python scripts/build_jyothi_crowd_glb.py
"""
import bpy
import os
import sys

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
    make_pbr_mat,
    make_scaled_weight_fns,
    sculpt_face_features,
)
from build_ece_students_glb import (
    build_backpack,
    build_female_outfit,
    build_flats_or_loafers,
    build_hairstyle,
    build_id_lanyard,
    build_male_outfit,
    build_sneakers,
    build_spectacles,
    gen_fabric_tex,
)
from build_gect_faculty_glb import (
    build_faculty_hair,
    build_male_faculty_outfit,
    build_saree_outfit,
)
from build_gect_bg_npcs_glb import gen_realistic_indian_face_tex
from build_jyothi_special_npcs_glb import build_churidar_shawl

OUT_DIR = "/workspace/assets/models"
os.makedirs(OUT_DIR, exist_ok=True)


JEC_ARCHETYPES = [
    {
        "id": "jec_bg_f_churidar", "gender": "F", "s": 0.96, "bw": 1.00, "slim": 0.96, "face_w": 1.00, "jaw_w": 0.98,
        "skin_rgb": (192, 142, 110), "hair_style": "neat_ponytail", "outfit": "kurti_churidar", "footwear": "flats",
        "top_rgb": (214, 214, 214), "bot_rgb": (208, 208, 208), "shoe_rgb": (88, 58, 44), "backpack": True, "shawl": True,
    },
    {
        "id": "jec_bg_f_modern", "gender": "F", "s": 0.97, "bw": 0.97, "slim": 0.93, "face_w": 0.98, "jaw_w": 0.96,
        "skin_rgb": (182, 132, 100), "hair_style": "butterfly_long", "outfit": "button_shirt_jeans", "footwear": "sneakers",
        "top_rgb": (216, 216, 216), "bot_rgb": (84, 112, 146), "shoe_rgb": (236, 236, 236), "backpack": True,
    },
    {
        "id": "jec_bg_f_specs", "gender": "F", "s": 0.95, "bw": 1.02, "slim": 0.98, "face_w": 1.01, "jaw_w": 0.99,
        "skin_rgb": (174, 126, 96), "hair_style": "side_ponytail", "outfit": "button_shirt_jeans", "footwear": "flats",
        "top_rgb": (212, 212, 212), "bot_rgb": (176, 176, 176), "shoe_rgb": (74, 52, 42), "backpack": True, "spectacles": True,
    },
    {
        "id": "jec_bg_m_casual", "gender": "M", "s": 1.01, "bw": 1.01, "slim": 0.98, "face_w": 1.01, "jaw_w": 1.02,
        "skin_rgb": (176, 126, 96), "hair_style": "wavy_male", "outfit": "graphic_tee", "footwear": "sneakers",
        "top_rgb": (216, 216, 216), "bot_rgb": (78, 106, 140), "shoe_rgb": (232, 232, 232), "backpack": True,
    },
    {
        "id": "jec_bg_m_shirt_specs", "gender": "M", "s": 1.02, "bw": 1.00, "slim": 0.97, "face_w": 1.00, "jaw_w": 1.01,
        "skin_rgb": (164, 116, 88), "hair_style": "curly_male", "outfit": "plaid_shirt", "footwear": "sneakers",
        "top_rgb": (214, 214, 214), "bot_rgb": (166, 158, 142), "shoe_rgb": (224, 224, 224), "backpack": True, "spectacles": True,
    },
    {
        "id": "jec_bg_f_faculty", "gender": "F", "s": 0.96, "bw": 1.05, "slim": 1.01, "face_w": 1.03, "jaw_w": 1.02,
        "skin_rgb": (184, 136, 104), "hair_style": "neat_bun", "outfit": "saree", "footwear": "flats",
        "top_rgb": (178, 178, 178), "bot_rgb": (200, 200, 200), "shoe_rgb": (76, 48, 36), "spectacles": True, "lanyard": True,
    },
    {
        "id": "jec_bg_m_faculty", "gender": "M", "s": 1.02, "bw": 1.04, "slim": 1.01, "face_w": 1.04, "jaw_w": 1.05,
        "skin_rgb": (172, 124, 94), "hair_style": "mature_male", "outfit": "tucked_shirt_rolled", "footwear": "loafers",
        "top_rgb": (214, 214, 214), "bot_rgb": (70, 74, 82), "shoe_rgb": (34, 30, 26), "has_moustache": True, "lanyard": True,
    },
    {
        "id": "jec_bg_staff", "gender": "M", "s": 1.00, "bw": 1.02, "slim": 0.99, "face_w": 1.02, "jaw_w": 1.03,
        "skin_rgb": (166, 118, 90), "hair_style": "mature_male", "outfit": "tucked_shirt_rolled", "footwear": "loafers",
        "top_rgb": (210, 210, 210), "bot_rgb": (64, 70, 78), "shoe_rgb": (32, 28, 26), "has_moustache": True, "lanyard": True,
    },
]


def build_jec_archetype(cfg, idx):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    aid = cfg["id"]
    s, bw, slim = cfg["s"], cfg["bw"], cfg["slim"]
    is_f = cfg["gender"] == "F"
    tmp_dir = f"/tmp/jec_bg_{aid}"
    os.makedirs(tmp_dir, exist_ok=True)

    face_a = os.path.join(tmp_dir, "face_a.png")
    face_r = os.path.join(tmp_dir, "face_r.png")
    face_n = os.path.join(tmp_dir, "face_n.png")
    gen_realistic_indian_face_tex(
        face_a, face_r, face_n, cfg["skin_rgb"],
        is_female=is_f, has_moustache=bool(cfg.get("has_moustache")), seed=7100 + idx * 37
    )

    body_a = os.path.join(tmp_dir, "body_a.png")
    body_r = os.path.join(tmp_dir, "body_r.png")
    body_n = os.path.join(tmp_dir, "body_n.png")
    generate_body_skin_textures(cfg["skin_rgb"], body_a, body_r, body_n, seed_base=7300 + idx * 19)

    hair_a = os.path.join(tmp_dir, "hair_a.png")
    hair_n = os.path.join(tmp_dir, "hair_n.png")
    generate_hair_textures(hair_a, hair_n, base_rgb=(20, 18, 18), seed=7500 + idx * 13)

    top_a = os.path.join(tmp_dir, "top_a.png")
    top_n = os.path.join(tmp_dir, "top_n.png")
    gen_fabric_tex(top_a, top_n, cfg["top_rgb"], pattern="plain", seed=7700 + idx)

    bot_a = os.path.join(tmp_dir, "bot_a.png")
    bot_n = os.path.join(tmp_dir, "bot_n.png")
    gen_fabric_tex(
        bot_a, bot_n, cfg["bot_rgb"],
        pattern="denim" if "jeans" in cfg["outfit"] or cfg["outfit"] == "graphic_tee" else "plain",
        seed=7900 + idx,
    )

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

    if cfg.get("shawl"):
        mat_shawl = make_pbr_mat("Mat_BgShawl", top_a, None, top_n, roughness=0.70, sheen=0.18, normal_strength=0.35, double_sided=True)
        build_churidar_shawl(aid, mat_shawl, arm_obj, torso_weights, s=s, bw=bw)

    if cfg.get("spectacles"):
        mat_frame = make_pbr_mat("Mat_BgSpecFrame", base_color=(0.07, 0.06, 0.06, 1.0), roughness=0.25, metallic=0.3)
        mat_lens = make_pbr_mat("Mat_BgSpecLens", base_color=(0.82, 0.90, 0.98, 0.22), roughness=0.06, metallic=0.1)
        mat_lens.blend_method = "BLEND"
        build_spectacles(aid, mat_frame, mat_lens, arm_obj, s=s)

    if cfg.get("lanyard"):
        mat_strap = make_pbr_mat("Mat_BgLanyard", base_color=(0.14, 0.24, 0.48, 1.0), roughness=0.65)
        mat_card = make_pbr_mat("Mat_BgCard", base_color=(0.94, 0.94, 0.92, 1.0), roughness=0.35)
        build_id_lanyard(aid, mat_strap, mat_card, arm_obj, torso_weights, s=s, body_w=bw)

    if cfg.get("backpack"):
        mat_pack = make_pbr_mat("Mat_BgPack", base_color=(0.15, 0.16, 0.20, 1.0), roughness=0.72)
        build_backpack(aid, mat_pack, arm_obj, torso_weights, s=s, body_w=bw)

    out_path = os.path.join(OUT_DIR, f"{aid}.glb")
    export_character_glb(arm_obj, ground_obj, out_path)
    print(f"[JEC Crowd] Exported {out_path}")


if __name__ == "__main__":
    for idx, cfg in enumerate(JEC_ARCHETYPES):
        build_jec_archetype(cfg, idx)
