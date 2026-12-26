"""
Build Sahishna (Sishna's 15-year-old Little Sister) — realistic, rigged 3D character
(assets/models/sahishna.glb) strictly matching assets/textures/sahishna_reference_sheet.png.

Key proportions & details:
- Height: ~1.52m (slender 15yo teenage girl build — taller than a young child, shorter than Sishna)
- Hair: Thick jet-black hair with twin low ponytails tied with purple ties (rigged with
  Pony_L / Pony_R spring bones), pastel lavender hairband + small lavender hair clips
- Outfit: Pastel lavender cotton kurti (knee-length, 3/4 sleeves, subtle traditional embroidery
  around neckline & sleeve cuffs), cream/off-white slim leggings, brown flat sandals
- Accessories: Small traditional gold stud earrings
"""
import bpy
import math
import os
import sys
import numpy as np
from PIL import Image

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

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/sahishna_tex"
os.makedirs(TMP_TEX, exist_ok=True)
S = 0.88  # ~1.52m slender 15-year-old teenage girl height


def generate_lavender_kurti_textures(albedo_path, normal_path):
    """Pastel lavender/lilac cotton kurti with subtle traditional neckline embroidery."""
    W, H = 512, 512
    n_weave = value_noise_2d(H, W, 190, 190, seed=701) - 0.5
    n_soft = value_noise_2d(H, W, 42, 42, seed=702) - 0.5
    arr = np.zeros((H, W, 3), dtype=np.float32)
    arr[:, :, 0] = 198.0 + n_weave * 7.0 + n_soft * 4.5
    arr[:, :, 1] = 172.0 + n_weave * 6.5 + n_soft * 4.0
    arr[:, :, 2] = 208.0 + n_weave * 7.0 + n_soft * 4.5

    # Subtle traditional vertical front placket & neckline embroidery (u ≈ 0.5, v near top)
    u_grid = np.linspace(0.0, 1.0, W, dtype=np.float32)[None, :]
    v_grid = np.linspace(1.0, 0.0, H, dtype=np.float32)[:, None]
    placket = ((np.abs(u_grid - 0.50) < 0.055) & (v_grid > 0.62) & (v_grid < 0.96)).astype(np.float32)
    collar_ring = ((v_grid > 0.88) & (v_grid < 0.96) & (np.abs(u_grid - 0.50) < 0.16)).astype(np.float32)
    motif = 0.5 + 0.5 * np.sin(u_grid * math.pi * 80.0) * np.sin(v_grid * math.pi * 72.0)
    emb = np.clip((placket + collar_ring) * (0.45 + 0.55 * motif), 0.0, 1.0)

    arr[:, :, 0] = arr[:, :, 0] * (1.0 - emb * 0.35) + 158.0 * (emb * 0.35)
    arr[:, :, 1] = arr[:, :, 1] * (1.0 - emb * 0.35) + 124.0 * (emb * 0.35)
    arr[:, :, 2] = arr[:, :, 2] * (1.0 - emb * 0.35) + 178.0 * (emb * 0.35)

    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB").save(albedo_path)
    height_to_normal_png(0.5 + n_weave * 0.25 + emb * 0.25, normal_path, strength=0.60)


# 1. Generate PBR Textures from Sahishna's Approved Reference Sheet (exact grid-calibrated landmarks)
face_albedo = os.path.join(TMP_TEX, "face_albedo.png")
face_rough = os.path.join(TMP_TEX, "face_rough.png")
face_norm = os.path.join(TMP_TEX, "face_norm.png")
skin_rgb = generate_face_textures_from_ref(
    "/workspace/assets/textures/sahishna_reference_sheet.png",
    crop_box=(30, 408, 208, 586),
    landmarks={
        "cx_ratio": 0.495,
        "half_w_ratio": 0.2925,
        "eye_y_ratio": 0.478,
        "px_per_v_ratio": 0.816,
        "cheek_y0": 0.56,
        "cheek_y1": 0.64,
        "forehead_y0": 0.30,
        "forehead_y1": 0.36,
        "mask_top_lo": 0.64,
        "mask_top_hi": 0.71,
    },
    albedo_path=face_albedo,
    rough_path=face_rough,
    normal_path=face_norm,
    root_col_rgb=(16.0, 14.0, 15.0),
    hair_arch_top=0.815,
    seed_base=147,
    radiance_style="teen",
)

body_albedo = os.path.join(TMP_TEX, "body_albedo.png")
body_rough = os.path.join(TMP_TEX, "body_rough.png")
body_norm = os.path.join(TMP_TEX, "body_norm.png")
generate_body_skin_textures(skin_rgb, body_albedo, body_rough, body_norm, seed_base=247)

hair_albedo = os.path.join(TMP_TEX, "hair_albedo.png")
hair_norm = os.path.join(TMP_TEX, "hair_norm.png")
generate_hair_textures(hair_albedo, hair_norm, base_rgb=(14, 13, 14), grey_streaks=0.0, seed=447)

kurti_albedo = os.path.join(TMP_TEX, "kurti_albedo.png")
kurti_norm = os.path.join(TMP_TEX, "kurti_norm.png")
generate_lavender_kurti_textures(kurti_albedo, kurti_norm)

# 2. Materials (Sishna-grade luminous velvety PBR skin shading!)
MAT_FACE = make_pbr_mat("Mat_SahishnaFace", face_albedo, face_rough, face_norm, roughness=0.54, subsurf=0.24, coat=0.02, coat_rough=0.58, sheen=0.14, normal_strength=0.11)
MAT_SKIN = make_pbr_mat("Mat_SahishnaSkin", body_albedo, body_rough, body_norm, roughness=0.54, subsurf=0.24, coat=0.02, coat_rough=0.58, sheen=0.14, normal_strength=0.13)
MAT_HAIR = make_pbr_mat("Mat_SahishnaHair", hair_albedo, None, hair_norm, roughness=0.38, sheen=0.18, coat=0.08, normal_strength=0.50)
MAT_KURTI = make_pbr_mat("Mat_SahishnaKurti", kurti_albedo, None, kurti_norm, roughness=0.68, sheen=0.16, normal_strength=0.36, double_sided=True)
MAT_LEGGINGS = make_pbr_mat("Mat_SahishnaLeggings", base_color=(0.91, 0.87, 0.79, 1.0), roughness=0.74, sheen=0.10)
MAT_HAIRBAND = make_pbr_mat("Mat_SahishnaHairband", base_color=(0.74, 0.62, 0.86, 1.0), roughness=0.32, coat=0.18)
MAT_HAIR_TIE = make_pbr_mat("Mat_SahishnaHairTie", base_color=(0.52, 0.36, 0.68, 1.0), roughness=0.55)
MAT_GOLD = make_pbr_mat("Mat_SahishnaGold", base_color=(0.88, 0.70, 0.24, 1.0), roughness=0.22, metallic=0.92)
MAT_SANDAL = make_pbr_mat("Mat_SahishnaSandal", base_color=(0.44, 0.26, 0.14, 1.0), roughness=0.52)

# 3. Armature (28 standard bones + Pony_L & Pony_R twin ponytail bounce bones!)
arm_obj = build_human_armature(
    "SahishnaArmature",
    h_scale=S,
    extra_bones=[
        ("Pony_L", (0.088 * S, 0.048 * S, 1.565 * S), (0.118 * S, 0.072 * S, 1.320 * S), "Head"),
        ("Pony_R", (-0.088 * S, 0.048 * S, 1.565 * S), (-0.118 * S, 0.072 * S, 1.320 * S), "Head"),
    ],
)
torso_weights, arm_weights, torso_leg_weights = make_scaled_weight_fns(S)


# 4. Youthful 15yo Head + Neck (Sishna-grade 26-ring smooth rounded teenage heart-oval!)
def sculpt_sahishna_head(x, y, z, ca, sa):
    return sculpt_face_features(x, y, z, ca, sa, s=S, feminine=True, style="teen")


head_sections = build_beautiful_head_sections(
    S,
    lower_sections=[
        (1.360 * S, 0.0, 0.000, 0.118 * S, 0.072 * S, 0.0, 0.002 * S),
        (1.410 * S, 0.0, 0.001 * S, 0.056 * S, 0.050 * S, 0.0, 0.0),
        (1.448 * S, 0.0, 0.000, 0.044 * S, 0.045 * S, 0.0, 0.0),
        (1.472 * S, 0.0, -0.002 * S, 0.042 * S, 0.048 * S, 0.0, 0.001 * S),
    ],
    face_w=1.03,
    jaw_w=1.02,
)
head_obj = create_loft_mesh(
    "sahishna_head",
    head_sections,
    MAT_FACE,
    cap_bottom=False,
    segs=72,
    subdiv=1,
    sculpt_fn=sculpt_sahishna_head,
    uv_v_mode="z",
    z_uv_min=1.484 * S,
    z_uv_max=1.710 * S,
)
add_facial_morph_targets(head_obj, eye_z=1.6008 * S, mouth_z=1.5343 * S, brow_z=1.6224 * S, scale=S)
bind_to_armature(head_obj, arm_obj, torso_weights)

build_ears("sahishna", MAT_SKIN, arm_obj, s=S)
build_arms_and_hands("sahishna", MAT_SKIN, arm_obj, arm_weights, s=S, slim=0.80)
sandals_obj = build_sandals_and_feet("sahishna", MAT_SKIN, MAT_SANDAL, None, arm_obj, s=S, gold_bead=False)

# 5. Thick Jet-Black Hair + Twin Low Ponytails + Pastel Lavender Hairband & Hair Ties
hair_parts = []
cap_sec = [
    (1.525 * S, 0.0, 0.036 * S, 0.074 * S, 0.078 * S, 0.012 * S, -0.064 * S),
    (1.585 * S, 0.0, 0.024 * S, 0.084 * S, 0.095 * S, 0.015 * S, -0.044 * S),
    (1.640 * S, 0.0, 0.012 * S, 0.087 * S, 0.102 * S, 0.014 * S, -0.014 * S),
    (1.682 * S, 0.0, 0.008 * S, 0.082 * S, 0.098 * S, 0.012 * S, 0.002 * S),
    (1.710 * S, 0.0, 0.008 * S, 0.056 * S, 0.070 * S, 0.006 * S, 0.0),
    (1.724 * S, 0.0, 0.009 * S, 0.020 * S, 0.026 * S, 0.0, 0.0),
]
cap_obj = create_loft_mesh("sahishna_hair_cap", cap_sec, MAT_HAIR, cap_bottom=False, segs=36, subdiv=1)
assign_weights(cap_obj, lambda _co: {"Head": 1.0})
hair_parts.append(cap_obj)

# Lush jet-black side-swept forehead bangs & temple framing strands (flush against hairline)
for sx in (1.0, -1.0):
    for j in range(4):
        pts = [
            ((sx * (0.008 + j * 0.011) * S, -0.062 * S + j * 0.005 * S, (1.670 - j * 0.008) * S), 0.011 * S, 0.008 * S),
            ((sx * (0.062 + j * 0.004) * S, -0.032 * S + j * 0.005 * S, (1.638 - j * 0.012) * S), 0.012 * S, 0.009 * S),
            ((sx * 0.078 * S, 0.018 * S, (1.584 - j * 0.010) * S), 0.012 * S, 0.009 * S),
            ((sx * 0.080 * S, 0.044 * S, 1.554 * S), 0.012 * S, 0.009 * S),
        ]
        s_o = create_tube_along_points(f"sahishna_bang_{sx}_{j}", pts, MAT_HAIR, segs=8, subdiv=1)
        assign_weights(s_o, lambda _co: {"Head": 1.0})
        hair_parts.append(s_o)

# Twin low shoulder-length ponytails (left & right, rigged to Pony_L / Pony_R!)
for sx, side in ((1.0, "L"), (-1.0, "R")):
    pony_bone = f"Pony_{side}"
    for k in range(3):
        off_x = sx * (k - 1) * 0.014 * S
        off_y = (k - 1) * 0.010 * S
        pts = [
            ((sx * 0.082 * S, 0.044 * S, 1.558 * S), 0.020 * S, 0.020 * S),
            ((sx * 0.106 * S + off_x, 0.056 * S + off_y, 1.484 * S), 0.027 * S, 0.025 * S),
            ((sx * 0.116 * S + off_x * 1.2, 0.062 * S + off_y * 1.2, 1.395 * S), 0.028 * S, 0.024 * S),
            ((sx * 0.120 * S + off_x * 1.4, 0.064 * S + off_y * 1.4, 1.315 * S), 0.020 * S, 0.018 * S),
            ((sx * 0.118 * S + off_x * 1.3, 0.062 * S + off_y * 1.3, 1.260 * S), 0.009 * S, 0.008 * S),
        ]
        po = create_tube_along_points(f"sahishna_pony_{side}_{k}", pts, MAT_HAIR, segs=10, subdiv=1)

        def make_pony_w(pb=pony_bone):
            def _pw(co):
                t = smoothstep(1.558 * S, 1.415 * S, co.z)
                return {"Head": 1.0 - t, pb: t}
            return _pw

        assign_weights(po, make_pony_w())
        hair_parts.append(po)

sahishna_hair = join_objects(hair_parts, "sahishna_hair")
attach_armature(sahishna_hair, arm_obj)

# Hair accessories: Pastel lavender hairband, purple hair ties, hair clips, small gold stud earrings
acc_parts = []
# Lavender hairband arching smoothly over crown
hb_pts = []
for i in range(19):
    a = -math.pi * 0.46 + (i / 18.0) * math.pi * 0.92
    hx = math.sin(a) * 0.086 * S
    hy = -0.032 * S + (1.0 - math.cos(a)) * 0.038 * S
    hz = 1.602 * S + math.cos(a) * 0.123 * S
    hb_pts.append(((hx, hy, hz), 0.0082 * S, 0.0044 * S))
hb = create_tube_along_points("sahishna_hairband", hb_pts, MAT_HAIRBAND, segs=10, subdiv=1)
assign_weights(hb, lambda _co: {"Head": 1.0})
acc_parts.append(hb)

# Purple hair ties around each ponytail base + small lavender hair clips + gold studs
for sx in (1.0, -1.0):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=16, minor_segments=8, major_radius=0.025 * S, minor_radius=0.0055 * S,
        location=(sx * 0.088 * S, 0.048 * S, 1.560 * S), rotation=(math.radians(65), sx * math.radians(22), 0)
    )
    tie = bpy.context.active_object
    tie.data.materials.append(MAT_HAIR_TIE)
    assign_weights(tie, lambda _co: {"Head": 1.0})
    acc_parts.append(tie)

    # Small lavender hair clip behind temple
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(sx * 0.086 * S, 0.004 * S, 1.635 * S))
    clip = bpy.context.active_object
    clip.scale = (0.004 * S, 0.024 * S, 0.008 * S)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    clip.data.materials.append(MAT_HAIRBAND)
    assign_weights(clip, lambda _co: {"Head": 1.0})
    acc_parts.append(clip)

    # Small traditional gold stud earring
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.0062 * S, location=(sx * 0.078 * S, 0.004 * S, 1.572 * S))
    stud = bpy.context.active_object
    stud.data.materials.append(MAT_GOLD)
    assign_weights(stud, lambda _co: {"Head": 1.0})
    acc_parts.append(stud)

sahishna_acc = join_objects(acc_parts, "sahishna_accessories")
attach_armature(sahishna_acc, arm_obj)

# 6. Pastel Lavender Cotton Kurti (slender teenage proportions, knee-length, 3/4 sleeves)
kurti_sec = [
    (0.510 * S, 0.0, 0.002 * S, 0.188 * S, 0.132 * S, 0.012 * S, 0.010 * S),  # Knee-length hem
    (0.720 * S, 0.0, 0.002 * S, 0.172 * S, 0.120 * S, 0.014 * S, 0.008 * S),
    (0.900 * S, 0.0, 0.002 * S, 0.160 * S, 0.108 * S, 0.014 * S, 0.008 * S),
    (1.045 * S, 0.0, 0.000, 0.136 * S, 0.094 * S, 0.006 * S, 0.008 * S),      # Slender teen waist
    (1.180 * S, 0.0, -0.003 * S, 0.146 * S, 0.100 * S, 0.004 * S, 0.014 * S),
    (1.300 * S, 0.0, -0.002 * S, 0.156 * S, 0.096 * S, 0.004 * S, 0.010 * S),
    (1.372 * S, 0.0, 0.000, 0.162 * S, 0.082 * S, 0.002 * S, 0.006 * S),
    (1.406 * S, 0.0, 0.001 * S, 0.088 * S, 0.064 * S, 0.001 * S, 0.002 * S),
]
kurti_body = create_loft_mesh("sahishna_kurti_body", kurti_sec, MAT_KURTI, cap_bottom=False, cap_top=False, segs=44, subdiv=1)
assign_weights(kurti_body, torso_leg_weights)
kurti_parts = [kurti_body]

# 3/4 Length Lavender Kurti Sleeves (ending at mid-forearm z ≈ 1.00 * S)
for sx, side in ((1.0, "L"), (-1.0, "R")):
    aw = arm_weights(side)
    slv_pts = [
        ((sx * 0.120 * S, 0.002 * S, 1.368 * S), 0.056 * S, 0.054 * S),
        ((sx * 0.174 * S, 0.002 * S, 1.350 * S), 0.050 * S, 0.048 * S),
        ((sx * 0.210 * S, 0.004 * S, 1.220 * S), 0.044 * S, 0.044 * S),
        ((sx * 0.232 * S, 0.005 * S, 1.110 * S), 0.040 * S, 0.040 * S),
        ((sx * 0.246 * S, 0.003 * S, 1.005 * S), 0.038 * S, 0.038 * S),
    ]
    slv = create_tube_along_points(f"sahishna_slv_{side}", slv_pts, MAT_KURTI, cap_end=False, segs=18, subdiv=1)
    assign_weights(slv, aw)
    kurti_parts.append(slv)

sahishna_kurti = join_objects(kurti_parts, "sahishna_kurti")
attach_armature(sahishna_kurti, arm_obj)

# 7. Cream / Off-White Slim Leggings
leg_parts = []
for sx, side in ((1.0, "L"), (-1.0, "R")):
    l_pts = [
        ((sx * 0.088 * S, 0.002 * S, 0.880 * S), 0.070 * S, 0.072 * S),
        ((sx * 0.088 * S, 0.000, 0.650 * S), 0.058 * S, 0.060 * S),
        ((sx * 0.088 * S, -0.004 * S, 0.475 * S), 0.048 * S, 0.050 * S),
        ((sx * 0.088 * S, 0.006 * S, 0.300 * S), 0.044 * S, 0.046 * S),
        ((sx * 0.088 * S, 0.008 * S, 0.110 * S), 0.037 * S, 0.039 * S),
    ]
    leg_parts.append(create_tube_along_points(f"sahishna_leg_{side}", l_pts, MAT_LEGGINGS, cap_start=False, cap_end=False, segs=18, subdiv=1))

sahishna_leggings = join_objects(leg_parts, "sahishna_leggings")
bind_to_armature(sahishna_leggings, arm_obj, torso_leg_weights)

export_character_glb(arm_obj, sandals_obj, "/workspace/assets/models/sahishna.glb")
