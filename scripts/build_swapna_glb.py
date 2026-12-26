"""
Build Swapna (Sishna's Mother) — realistic, rigged 3D character (assets/models/swapna.glb)
strictly matching assets/textures/swapna_reference_sheet.png.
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

TMP_TEX = "/tmp/swapna_tex"
os.makedirs(TMP_TEX, exist_ok=True)
S = 0.93  # ~1.60m middle-aged Malayali woman height


def generate_kasavu_saree_textures(albedo_path, normal_path):
    """Cream Kerala kasavu handloom cotton-silk with ornate woven gold border at bottom/top."""
    W, H = 512, 512
    n_weave = value_noise_2d(H, W, 180, 180, seed=501) - 0.5
    n_slub = value_noise_2d(H, W, 40, 220, seed=502) - 0.5

    arr = np.zeros((H, W, 3), dtype=np.float32)
    arr[:, :, 0] = 238.0 + n_weave * 6.0 + n_slub * 4.5
    arr[:, :, 1] = 229.0 + n_weave * 5.5 + n_slub * 4.0
    arr[:, :, 2] = 207.0 + n_weave * 5.0 + n_slub * 3.5

    # Bottom kasavu gold zari border (v in [0.02..0.14] -> bottom of image y in [H*0.86..H*0.98])
    y_grid = np.linspace(1.0, 0.0, H, dtype=np.float32)[:, None]
    x_grid = np.linspace(0.0, 1.0, W, dtype=np.float32)[None, :]
    zari_band = ((y_grid > 0.03) & (y_grid < 0.135)).astype(np.float32)
    thin_line = (((y_grid > 0.148) & (y_grid < 0.158)) | ((y_grid > 0.015) & (y_grid < 0.022))).astype(np.float32)
    motif = 0.5 + 0.5 * np.sin(x_grid * math.pi * 48.0) * np.sin(y_grid * math.pi * 64.0)
    gold_mask = np.clip(zari_band + thin_line, 0.0, 1.0)

    gold_r = 208.0 + motif * 28.0 + n_weave * 8.0
    gold_g = 172.0 + motif * 24.0 + n_weave * 6.0
    gold_b = 84.0 + motif * 16.0 + n_weave * 4.0

    arr[:, :, 0] = arr[:, :, 0] * (1.0 - gold_mask) + gold_r * gold_mask
    arr[:, :, 1] = arr[:, :, 1] * (1.0 - gold_mask) + gold_g * gold_mask
    arr[:, :, 2] = arr[:, :, 2] * (1.0 - gold_mask) + gold_b * gold_mask

    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB").save(albedo_path)
    h_map = 0.5 + n_weave * 0.25 + gold_mask * (0.18 + motif * 0.14)
    height_to_normal_png(h_map, normal_path, strength=0.65)


def generate_kasavu_pallu_textures(albedo_path, normal_path):
    """Cream Kerala saree pallu with woven gold border along both long edges."""
    W, H = 512, 512
    n_weave = value_noise_2d(H, W, 160, 160, seed=511) - 0.5
    arr = np.zeros((H, W, 3), dtype=np.float32)
    arr[:, :, 0] = 239.0 + n_weave * 6.0
    arr[:, :, 1] = 230.0 + n_weave * 5.5
    arr[:, :, 2] = 209.0 + n_weave * 5.0

    x_grid = np.linspace(0.0, 1.0, W, dtype=np.float32)[None, :]
    y_grid = np.linspace(1.0, 0.0, H, dtype=np.float32)[:, None]
    edge_band = ((x_grid < 0.15) | (x_grid > 0.85) | (y_grid < 0.09) | (y_grid > 0.91)).astype(np.float32)
    motif = 0.5 + 0.5 * np.sin(y_grid * math.pi * 44.0) * np.sin(x_grid * math.pi * 32.0)

    arr[:, :, 0] = arr[:, :, 0] * (1.0 - edge_band) + (210.0 + motif * 26.0) * edge_band
    arr[:, :, 1] = arr[:, :, 1] * (1.0 - edge_band) + (174.0 + motif * 22.0) * edge_band
    arr[:, :, 2] = arr[:, :, 2] * (1.0 - edge_band) + (86.0 + motif * 16.0) * edge_band
    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB").save(albedo_path)
    height_to_normal_png(0.5 + n_weave * 0.25 + edge_band * 0.2, normal_path, strength=0.6)


# 1. Generate PBR Textures from Swapna's Approved Reference Sheet (exact grid-calibrated landmarks)
face_albedo = os.path.join(TMP_TEX, "face_albedo.png")
face_rough = os.path.join(TMP_TEX, "face_rough.png")
face_norm = os.path.join(TMP_TEX, "face_norm.png")
skin_rgb = generate_face_textures_from_ref(
    "/workspace/assets/textures/swapna_reference_sheet.png",
    crop_box=(846, 154, 1074, 428),
    landmarks={
        "cx_ratio": 0.500,
        "half_w_ratio": 0.315,
        "eye_y_ratio": 0.425,
        "px_per_v_ratio": 0.765,
        "cheek_y0": 0.50,
        "cheek_y1": 0.57,
        "forehead_y0": 0.20,
        "forehead_y1": 0.26,
        "mask_top_lo": 0.67,
        "mask_top_hi": 0.75,
    },
    albedo_path=face_albedo,
    rough_path=face_rough,
    normal_path=face_norm,
    root_col_rgb=(26.0, 23.0, 22.0),
    hair_arch_top=0.820,
    seed_base=113,
    radiance_style="mother",
)

body_albedo = os.path.join(TMP_TEX, "body_albedo.png")
body_rough = os.path.join(TMP_TEX, "body_rough.png")
body_norm = os.path.join(TMP_TEX, "body_norm.png")
generate_body_skin_textures(skin_rgb, body_albedo, body_rough, body_norm, seed_base=213)

hair_albedo = os.path.join(TMP_TEX, "hair_albedo.png")
hair_norm = os.path.join(TMP_TEX, "hair_norm.png")
generate_hair_textures(hair_albedo, hair_norm, base_rgb=(22, 19, 19), grey_streaks=0.14, seed=413)

saree_albedo = os.path.join(TMP_TEX, "saree_albedo.png")
saree_norm = os.path.join(TMP_TEX, "saree_norm.png")
generate_kasavu_saree_textures(saree_albedo, saree_norm)

pallu_albedo = os.path.join(TMP_TEX, "pallu_albedo.png")
pallu_norm = os.path.join(TMP_TEX, "pallu_norm.png")
generate_kasavu_pallu_textures(pallu_albedo, pallu_norm)

# 2. Materials (Sishna-grade velvety PBR skin shading)
MAT_FACE = make_pbr_mat("Mat_SwapnaFace", face_albedo, face_rough, face_norm, roughness=0.55, subsurf=0.22, coat=0.02, coat_rough=0.58, sheen=0.14, normal_strength=0.12)
MAT_SKIN = make_pbr_mat("Mat_SwapnaSkin", body_albedo, body_rough, body_norm, roughness=0.55, subsurf=0.22, coat=0.02, coat_rough=0.58, sheen=0.14, normal_strength=0.14)
MAT_HAIR = make_pbr_mat("Mat_SwapnaHair", hair_albedo, None, hair_norm, roughness=0.44, sheen=0.16, coat=0.06, normal_strength=0.55)
MAT_SAREE = make_pbr_mat("Mat_SwapnaSaree", saree_albedo, None, saree_norm, roughness=0.64, sheen=0.28, normal_strength=0.38, double_sided=True)
MAT_PALLU = make_pbr_mat("Mat_SwapnaPallu", pallu_albedo, None, pallu_norm, roughness=0.62, sheen=0.30, normal_strength=0.38, double_sided=True)
MAT_GOLD = make_pbr_mat("Mat_SwapnaGold", base_color=(0.86, 0.67, 0.22, 1.0), roughness=0.24, metallic=0.92)
MAT_SANDAL = make_pbr_mat("Mat_SwapnaSandal", base_color=(0.34, 0.19, 0.10, 1.0), roughness=0.55, metallic=0.04)

# 3. Armature (28 standard bones + Pallu cloth sway bone)
arm_obj = build_human_armature(
    "SwapnaArmature",
    h_scale=S,
    extra_bones=[("Pallu", (0.10 * S, 0.10 * S, 1.32 * S), (0.14 * S, 0.14 * S, 0.68 * S), "Chest")],
)
torso_weights, arm_weights, torso_leg_weights = make_scaled_weight_fns(S)


# 4. Head + Neck + Upper Chest (Sishna-grade 26-ring smooth oval feminine head!)
def sculpt_swapna_head(x, y, z, ca, sa):
    return sculpt_face_features(x, y, z, ca, sa, s=S, feminine=True, style="mother")


head_sections = build_beautiful_head_sections(
    S,
    lower_sections=[
        (1.220 * S, 0.0, -0.002 * S, 0.150 * S, 0.108 * S, 0.002 * S, 0.018 * S),
        (1.310 * S, 0.0, -0.002 * S, 0.156 * S, 0.098 * S, 0.002 * S, 0.010 * S),
        (1.375 * S, 0.0, 0.000, 0.140 * S, 0.076 * S, 0.0, 0.004 * S),
        (1.415 * S, 0.0, 0.001 * S, 0.068 * S, 0.054 * S, 0.0, 0.0),
        (1.448 * S, 0.0, 0.000, 0.045 * S, 0.046 * S, 0.0, 0.0),
        (1.472 * S, 0.0, -0.002 * S, 0.043 * S, 0.049 * S, 0.0, 0.001 * S),
    ],
    face_w=1.04,
    jaw_w=1.05,
)
head_obj = create_loft_mesh(
    "swapna_head",
    head_sections,
    MAT_FACE,
    cap_bottom=False,
    segs=72,
    subdiv=1,
    sculpt_fn=sculpt_swapna_head,
    uv_v_mode="z",
    z_uv_min=1.484 * S,
    z_uv_max=1.710 * S,
)
add_facial_morph_targets(head_obj, eye_z=1.6008 * S, mouth_z=1.5343 * S, brow_z=1.6224 * S, scale=S)
bind_to_armature(head_obj, arm_obj, torso_weights)

build_ears("swapna", MAT_SKIN, arm_obj, s=S)
build_arms_and_hands("swapna", MAT_SKIN, arm_obj, arm_weights, s=S, slim=0.92)
sandals_obj = build_sandals_and_feet("swapna", MAT_SKIN, MAT_SANDAL, MAT_GOLD, arm_obj, s=S, gold_bead=True)

# 5. Hair: Center-parted dark-grey-streaked hair pulled neatly into a low nape bun
hair_parts = []
cap_sec = [
    (1.525 * S, 0.0, 0.036 * S, 0.072 * S, 0.076 * S, 0.012 * S, -0.065 * S),
    (1.585 * S, 0.0, 0.024 * S, 0.082 * S, 0.094 * S, 0.015 * S, -0.045 * S),
    (1.640 * S, 0.0, 0.012 * S, 0.085 * S, 0.100 * S, 0.014 * S, -0.014 * S),
    (1.682 * S, 0.0, 0.008 * S, 0.080 * S, 0.096 * S, 0.012 * S, 0.002 * S),
    (1.710 * S, 0.0, 0.008 * S, 0.054 * S, 0.068 * S, 0.006 * S, 0.0),
    (1.724 * S, 0.0, 0.009 * S, 0.020 * S, 0.026 * S, 0.0, 0.0),
]
hair_parts.append(create_loft_mesh("swapna_hair_cap", cap_sec, MAT_HAIR, cap_bottom=False, segs=36, subdiv=1))

# Side swept strands framing forehead softly (tucked flush along hairline & temples)
for sx in (1.0, -1.0):
    for j in range(4):
        pts = [
            ((sx * (0.008 + j * 0.012) * S, -0.062 * S + j * 0.005 * S, (1.666 - j * 0.008) * S), 0.011 * S, 0.008 * S),
            ((sx * (0.062 + j * 0.004) * S, -0.030 * S + j * 0.005 * S, (1.638 - j * 0.012) * S), 0.012 * S, 0.009 * S),
            ((sx * 0.075 * S, 0.020 * S, (1.588 - j * 0.012) * S), 0.012 * S, 0.009 * S),
            ((sx * 0.034 * S, 0.094 * S, (1.552 - j * 0.006) * S), 0.011 * S, 0.009 * S),
        ]
        hair_parts.append(create_tube_along_points(f"swapna_hair_sw_{sx}_{j}", pts, MAT_HAIR, segs=8, subdiv=1))

# Low traditional Kerala hair bun at the nape
bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=1.0, location=(0.0, 0.120 * S, 1.552 * S))
bun = bpy.context.active_object
bun.scale = (0.062 * S, 0.048 * S, 0.054 * S)
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
bun.data.materials.append(MAT_HAIR)
for p in bun.data.polygons:
    p.use_smooth = True
hair_parts.append(bun)

swapna_hair = join_objects(hair_parts, "swapna_hair")
bind_to_armature(swapna_hair, arm_obj, lambda co: {"Head": 0.85, "HairTop": 0.15} if co.z > 1.64 * S else {"Head": 1.0})

# 6. Traditional Kerala Kasavu Saree + Fitted Short-Sleeve Cream Blouse
# 6A. Blouse (covering torso from waist to shoulders with open U neckline)
blouse_sec = [
    (1.060 * S, 0.0, 0.000, 0.156 * S, 0.106 * S, 0.006 * S, 0.010 * S),
    (1.150 * S, 0.0, -0.004 * S, 0.168 * S, 0.118 * S, 0.005 * S, 0.028 * S),
    (1.235 * S, 0.0, -0.006 * S, 0.178 * S, 0.122 * S, 0.004 * S, 0.030 * S),
    (1.315 * S, 0.0, -0.003 * S, 0.184 * S, 0.110 * S, 0.004 * S, 0.016 * S),
    (1.372 * S, 0.0, 0.000, 0.182 * S, 0.092 * S, 0.003 * S, 0.008 * S),
]
blouse_body = create_loft_mesh("swapna_blouse_body", blouse_sec, MAT_PALLU, cap_bottom=False, cap_top=False, segs=40, subdiv=1)
assign_weights(blouse_body, torso_weights)
blouse_parts = [blouse_body]

# Short sleeves with gold kasavu border at the hem
for sx, side in ((1.0, "L"), (-1.0, "R")):
    aw = arm_weights(side)
    slv_pts = [
        ((sx * 0.128 * S, 0.002 * S, 1.368 * S), 0.064 * S, 0.062 * S),
        ((sx * 0.180 * S, 0.002 * S, 1.348 * S), 0.058 * S, 0.056 * S),
        ((sx * 0.214 * S, 0.004 * S, 1.242 * S), 0.050 * S, 0.050 * S),
        ((sx * 0.226 * S, 0.005 * S, 1.175 * S), 0.048 * S, 0.048 * S),
    ]
    slv = create_tube_along_points(f"swapna_slv_{side}", slv_pts, MAT_SAREE, cap_end=False, segs=18, subdiv=1)
    assign_weights(slv, aw)
    blouse_parts.append(slv)

swapna_blouse = join_objects(blouse_parts, "swapna_blouse")
attach_armature(swapna_blouse, arm_obj)


# 6B. Saree Skirt with natural vertical front pleats & lower gold kasavu border
def sculpt_saree_pleats(x, y, z, ca, sa):
    # Subtle front center pleats (y < 0, |x| < 0.12)
    t_skirt = smoothstep(1.06 * S, 0.08 * S, z)
    ang = math.atan2(y, x)
    pleat = math.sin(ang * 10.0) * 0.006 * t_skirt
    if sa < -0.5 and abs(x) < 0.10 * S:
        pleat += math.sin(x * 130.0) * 0.009 * t_skirt
    return (x * (1.0 + pleat), y * (1.0 + pleat), z)


saree_skirt_sec = [
    (0.068 * S, 0.0, 0.002 * S, 0.195 * S, 0.150 * S, 0.014 * S, 0.012 * S),
    (0.240 * S, 0.0, 0.002 * S, 0.190 * S, 0.144 * S, 0.014 * S, 0.010 * S),
    (0.460 * S, 0.0, 0.002 * S, 0.186 * S, 0.138 * S, 0.016 * S, 0.010 * S),
    (0.700 * S, 0.0, 0.003 * S, 0.196 * S, 0.142 * S, 0.024 * S, 0.012 * S),
    (0.880 * S, 0.0, 0.003 * S, 0.204 * S, 0.140 * S, 0.026 * S, 0.012 * S),
    (1.020 * S, 0.0, 0.000, 0.172 * S, 0.118 * S, 0.010 * S, 0.012 * S),
    (1.090 * S, 0.0, -0.002 * S, 0.164 * S, 0.114 * S, 0.006 * S, 0.012 * S),
]
saree_skirt = create_loft_mesh(
    "swapna_saree_skirt",
    saree_skirt_sec,
    MAT_SAREE,
    cap_bottom=False,
    cap_top=False,
    segs=48,
    subdiv=1,
    sculpt_fn=sculpt_saree_pleats,
)
bind_to_armature(saree_skirt, arm_obj, torso_leg_weights)

# 6C. Diagonal Saree Pallu draping from right hip across torso, over left shoulder, down back
pallu_pts = [
    ((-0.178 * S, -0.020 * S, 0.940 * S), 0.072 * S, 0.014 * S),
    ((-0.105 * S, -0.128 * S, 1.045 * S), 0.078 * S, 0.014 * S),
    ((0.010 * S, -0.148 * S, 1.185 * S), 0.082 * S, 0.014 * S),
    ((0.105 * S, -0.118 * S, 1.320 * S), 0.074 * S, 0.013 * S),
    ((0.124 * S, 0.005 * S, 1.388 * S), 0.068 * S, 0.013 * S),  # Over left shoulder
    ((0.115 * S, 0.118 * S, 1.240 * S), 0.076 * S, 0.014 * S),
    ((0.102 * S, 0.146 * S, 0.980 * S), 0.082 * S, 0.014 * S),
    ((0.095 * S, 0.152 * S, 0.680 * S), 0.086 * S, 0.014 * S),
    ((0.092 * S, 0.148 * S, 0.420 * S), 0.088 * S, 0.013 * S),
]
saree_pallu = create_tube_along_points("swapna_saree_pallu", pallu_pts, MAT_PALLU, segs=16, subdiv=1)


def pallu_weights(co):
    if co.y > 0.06 * S and co.z < 1.22 * S:
        t = smoothstep(1.22 * S, 0.80 * S, co.z)
        return {"Chest": 1.0 - t * 0.7, "Pallu": t * 0.7}
    return torso_weights(co)


bind_to_armature(saree_pallu, arm_obj, pallu_weights)

# 7. Jewellery: Gold stud earrings, delicate gold chain, 3 gold bangles per wrist
jewel_parts = []
# Gold stud earrings
for sx in (1.0, -1.0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.0075 * S, location=(sx * 0.078 * S, 0.004 * S, 1.572 * S))
    ear_stud = bpy.context.active_object
    ear_stud.data.materials.append(MAT_GOLD)
    assign_weights(ear_stud, lambda _co: {"Head": 1.0})
    jewel_parts.append(ear_stud)

# Delicate gold necklace chain around neck
chain_pts = []
for i in range(17):
    a = -math.pi * 0.85 + (i / 16.0) * math.pi * 1.70
    cx = math.sin(a) * 0.072 * S
    cy = -math.cos(a) * 0.078 * S + 0.005 * S
    cz = 1.382 * S - max(0.0, math.cos(a)) * 0.056 * S
    chain_pts.append(((cx, cy, cz), 0.0032 * S, 0.0032 * S))
chain_obj = create_tube_along_points("swapna_chain", chain_pts, MAT_GOLD, cap_start=False, cap_end=False, segs=8, subdiv=0)
assign_weights(chain_obj, torso_weights)
jewel_parts.append(chain_obj)

# 3 thin gold bangles on each wrist
for sx, side in ((1.0, "L"), (-1.0, "R")):
    aw = arm_weights(side)
    for bi in range(3):
        bz = (0.892 + bi * 0.011) * S
        bpy.ops.mesh.primitive_torus_add(
            major_segments=20, minor_segments=8, major_radius=0.030 * S, minor_radius=0.0028 * S,
            location=(sx * 0.256 * S, 0.001 * S, bz)
        )
        bng = bpy.context.active_object
        bng.data.materials.append(MAT_GOLD)
        assign_weights(bng, aw)
        jewel_parts.append(bng)

swapna_jewels = join_objects(jewel_parts, "swapna_jewellery")
attach_armature(swapna_jewels, arm_obj)

export_character_glb(arm_obj, sandals_obj, "/workspace/assets/models/swapna.glb")
