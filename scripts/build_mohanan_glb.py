"""
Build Mohanan (Sishna's Father) — realistic, rigged 3D character (assets/models/mohanan.glb)
strictly matching assets/textures/mohanan_reference_sheet.png.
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

TMP_TEX = "/tmp/mohanan_tex"
os.makedirs(TMP_TEX, exist_ok=True)
S = 0.995  # ~1.72m mature Malayali father height


def generate_blue_shirt_textures(albedo_path, normal_path):
    """Light blue chambray cotton button-down shirt matching Mohanan's reference sheet."""
    W, H = 512, 512
    n_weave = value_noise_2d(H, W, 200, 200, seed=601) - 0.5
    n_slub = value_noise_2d(H, W, 36, 180, seed=602) - 0.5
    arr = np.zeros((H, W, 3), dtype=np.float32)
    arr[:, :, 0] = 158.0 + n_weave * 9.0 + n_slub * 5.0
    arr[:, :, 1] = 184.0 + n_weave * 9.0 + n_slub * 5.0
    arr[:, :, 2] = 212.0 + n_weave * 8.0 + n_slub * 4.5
    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB").save(albedo_path)
    height_to_normal_png(0.5 + n_weave * 0.35 + n_slub * 0.15, normal_path, strength=0.55)


def generate_mundu_textures(albedo_path, normal_path):
    """Cream Kerala mundu with crisp bottom & vertical gold kasavu border."""
    W, H = 512, 512
    n_weave = value_noise_2d(H, W, 190, 190, seed=611) - 0.5
    arr = np.zeros((H, W, 3), dtype=np.float32)
    arr[:, :, 0] = 242.0 + n_weave * 5.5
    arr[:, :, 1] = 236.0 + n_weave * 5.0
    arr[:, :, 2] = 220.0 + n_weave * 4.5

    y_grid = np.linspace(1.0, 0.0, H, dtype=np.float32)[:, None]
    x_grid = np.linspace(0.0, 1.0, W, dtype=np.float32)[None, :]
    # Bottom gold kasavu border + vertical front-right overlap border (matches reference!)
    bot_band = ((y_grid > 0.025) & (y_grid < 0.075)).astype(np.float32)
    vert_band = ((x_grid > 0.415) & (x_grid < 0.448)).astype(np.float32)
    gold_mask = np.clip(bot_band + vert_band, 0.0, 1.0)

    arr[:, :, 0] = arr[:, :, 0] * (1.0 - gold_mask) + 206.0 * gold_mask
    arr[:, :, 1] = arr[:, :, 1] * (1.0 - gold_mask) + 168.0 * gold_mask
    arr[:, :, 2] = arr[:, :, 2] * (1.0 - gold_mask) + 78.0 * gold_mask

    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB").save(albedo_path)
    height_to_normal_png(0.5 + n_weave * 0.3 + gold_mask * 0.15, normal_path, strength=0.5)


# 1. Generate PBR Textures from Mohanan's Approved Reference Sheet (exact grid-calibrated landmarks)
face_albedo = os.path.join(TMP_TEX, "face_albedo.png")
face_rough = os.path.join(TMP_TEX, "face_rough.png")
face_norm = os.path.join(TMP_TEX, "face_norm.png")
skin_rgb = generate_face_textures_from_ref(
    "/workspace/assets/textures/mohanan_reference_sheet.png",
    crop_box=(818, 190, 1052, 436),
    landmarks={
        "cx_ratio": 0.482,
        "half_w_ratio": 0.298,
        "eye_y_ratio": 0.480,
        "px_per_v_ratio": 0.867,
        "cheek_y0": 0.55,
        "cheek_y1": 0.62,
        "forehead_y0": 0.26,
        "forehead_y1": 0.34,
        "mask_top_lo": 0.67,
        "mask_top_hi": 0.75,
    },
    albedo_path=face_albedo,
    rough_path=face_rough,
    normal_path=face_norm,
    root_col_rgb=(28.0, 26.0, 25.0),
    hair_arch_top=0.820,
    seed_base=129,
    radiance_style="father",
)

body_albedo = os.path.join(TMP_TEX, "body_albedo.png")
body_rough = os.path.join(TMP_TEX, "body_rough.png")
body_norm = os.path.join(TMP_TEX, "body_norm.png")
generate_body_skin_textures(skin_rgb, body_albedo, body_rough, body_norm, seed_base=229)

hair_albedo = os.path.join(TMP_TEX, "hair_albedo.png")
hair_norm = os.path.join(TMP_TEX, "hair_norm.png")
generate_hair_textures(hair_albedo, hair_norm, base_rgb=(24, 22, 22), grey_streaks=0.22, seed=429)

shirt_albedo = os.path.join(TMP_TEX, "shirt_albedo.png")
shirt_norm = os.path.join(TMP_TEX, "shirt_norm.png")
generate_blue_shirt_textures(shirt_albedo, shirt_norm)

mundu_albedo = os.path.join(TMP_TEX, "mundu_albedo.png")
mundu_norm = os.path.join(TMP_TEX, "mundu_norm.png")
generate_mundu_textures(mundu_albedo, mundu_norm)

# 2. Materials (Sishna-grade velvety PBR skin shading)
MAT_FACE = make_pbr_mat("Mat_MohananFace", face_albedo, face_rough, face_norm, roughness=0.56, subsurf=0.18, coat=0.02, coat_rough=0.60, sheen=0.12, normal_strength=0.14)
MAT_SKIN = make_pbr_mat("Mat_MohananSkin", body_albedo, body_rough, body_norm, roughness=0.56, subsurf=0.18, coat=0.02, coat_rough=0.60, sheen=0.12, normal_strength=0.15)
MAT_HAIR = make_pbr_mat("Mat_MohananHair", hair_albedo, None, hair_norm, roughness=0.48, sheen=0.14, normal_strength=0.60)
MAT_SHIRT = make_pbr_mat("Mat_MohananShirt", shirt_albedo, None, shirt_norm, roughness=0.72, sheen=0.12, normal_strength=0.35, double_sided=True)
MAT_MUNDU = make_pbr_mat("Mat_MohananMundu", mundu_albedo, None, mundu_norm, roughness=0.68, sheen=0.16, normal_strength=0.35, double_sided=True)
MAT_BUTTON = make_pbr_mat("Mat_MohananButton", base_color=(0.92, 0.93, 0.96, 1.0), roughness=0.30)
MAT_GOLD = make_pbr_mat("Mat_MohananGold", base_color=(0.86, 0.68, 0.24, 1.0), roughness=0.24, metallic=0.92)
MAT_WATCH = make_pbr_mat("Mat_MohananWatch", base_color=(0.09, 0.09, 0.11, 1.0), roughness=0.34, metallic=0.35)
MAT_SANDAL = make_pbr_mat("Mat_MohananSandal", base_color=(0.24, 0.14, 0.08, 1.0), roughness=0.58)

# 3. Armature
arm_obj = build_human_armature("MohananArmature", h_scale=S)
torso_weights, arm_weights, torso_leg_weights = make_scaled_weight_fns(S)


# 4. Head + Neck (Sishna-grade 26-ring smooth masculine head + crisp photo-projected moustache!)
def sculpt_mohanan_head(x, y, z, ca, sa):
    x, y, z = sculpt_face_features(x, y, z, ca, sa, s=S, feminine=False, style="father")
    # Subtle handsome masculine jaw definition & gentle upper-lip moustache fullness
    if 1.505 * S < z < 1.552 * S and abs(ca) > 0.50 and sa < 0.25:
        t_j = math.sin(smoothstep(1.505 * S, 1.552 * S, z) * math.pi)
        x *= 1.0 + t_j * 0.032
    if sa < -0.25 and abs(x) < 0.027 * S:
        dm = ((x / (0.025 * S)) ** 2) + (((z - 1.545 * S) / (0.007 * S)) ** 2)
        if dm < 1.0:
            y -= ((1.0 - dm) ** 1.6) * 0.0022 * S
    return (x, y, z)


head_sections = build_beautiful_head_sections(
    S,
    lower_sections=[
        (1.360 * S, 0.0, 0.000, 0.160 * S, 0.088 * S, 0.0, 0.004 * S),
        (1.410 * S, 0.0, 0.002 * S, 0.084 * S, 0.062 * S, 0.0, 0.0),
        (1.445 * S, 0.0, 0.001 * S, 0.056 * S, 0.055 * S, 0.0, 0.0),
        (1.472 * S, 0.0, -0.002 * S, 0.052 * S, 0.055 * S, 0.0, 0.001 * S),
    ],
    face_w=1.08,
    jaw_w=1.12,
)
head_obj = create_loft_mesh(
    "mohanan_head",
    head_sections,
    MAT_FACE,
    cap_bottom=False,
    segs=72,
    subdiv=1,
    sculpt_fn=sculpt_mohanan_head,
    uv_v_mode="z",
    z_uv_min=1.484 * S,
    z_uv_max=1.710 * S,
)
add_facial_morph_targets(head_obj, eye_z=1.6008 * S, mouth_z=1.5343 * S, brow_z=1.6224 * S, scale=S)
bind_to_armature(head_obj, arm_obj, torso_weights)

build_ears("mohanan", MAT_SKIN, arm_obj, s=S)
build_arms_and_hands("mohanan", MAT_SKIN, arm_obj, arm_weights, s=S, slim=1.06)
sandals_obj = build_sandals_and_feet("mohanan", MAT_SKIN, MAT_SANDAL, None, arm_obj, s=S, gold_bead=False)

# 5. Hair: Short wavy mature dark hair with subtle grey streaks at temples
hair_parts = []
cap_sec = [
    (1.542 * S, 0.0, 0.036 * S, 0.074 * S, 0.078 * S, 0.010 * S, -0.068 * S),
    (1.610 * S, 0.0, 0.024 * S, 0.088 * S, 0.098 * S, 0.015 * S, -0.035 * S),
    (1.652 * S, 0.0, 0.014 * S, 0.093 * S, 0.105 * S, 0.015 * S, -0.010 * S),
    (1.688 * S, 0.0, 0.008 * S, 0.088 * S, 0.102 * S, 0.013 * S, 0.004 * S),
    (1.714 * S, 0.0, 0.008 * S, 0.062 * S, 0.076 * S, 0.007 * S, 0.0),
    (1.728 * S, 0.0, 0.009 * S, 0.022 * S, 0.028 * S, 0.0, 0.0),
]
hair_parts.append(create_loft_mesh("mohanan_hair_cap", cap_sec, MAT_HAIR, cap_bottom=False, segs=36, subdiv=1))

for i in range(10):
    frac = (i / 9.0) * 2.0 - 1.0
    x0 = frac * 0.062 * S
    pts = [
        ((x0, -0.070 * S + abs(frac) * 0.026 * S, (1.656 - abs(frac) * 0.010) * S), 0.012 * S, 0.009 * S),
        ((x0 * 0.96 + 0.005 * S, -0.018 * S, (1.708 - abs(frac) * 0.008) * S), 0.014 * S, 0.010 * S),
        ((x0 * 0.92 + 0.004 * S, 0.056 * S, (1.682 - abs(frac) * 0.010) * S), 0.012 * S, 0.009 * S),
    ]
    hair_parts.append(create_tube_along_points(f"mohanan_hair_top_{i}", pts, MAT_HAIR, segs=8, subdiv=1))

mohanan_hair = join_objects(hair_parts, "mohanan_hair")
bind_to_armature(mohanan_hair, arm_obj, lambda co: {"Head": 0.85, "HairTop": 0.15} if co.z > 1.65 * S else {"Head": 1.0})

# 6. Light Blue Short-Sleeve Collared Button-Down Shirt (mature dad build)
shirt_sec = [
    (0.845 * S, 0.0, 0.002 * S, 0.214 * S, 0.150 * S, 0.022 * S, 0.022 * S),
    (0.950 * S, 0.0, 0.000, 0.210 * S, 0.148 * S, 0.016 * S, 0.026 * S),
    (1.060 * S, 0.0, -0.002 * S, 0.204 * S, 0.142 * S, 0.010 * S, 0.022 * S),
    (1.180 * S, 0.0, -0.004 * S, 0.208 * S, 0.138 * S, 0.008 * S, 0.018 * S),
    (1.300 * S, 0.0, -0.003 * S, 0.216 * S, 0.128 * S, 0.006 * S, 0.014 * S),
    (1.375 * S, 0.0, 0.000, 0.220 * S, 0.106 * S, 0.004 * S, 0.008 * S),
    (1.425 * S, 0.0, 0.002 * S, 0.098 * S, 0.072 * S, 0.002 * S, 0.002 * S),
]
shirt_body = create_loft_mesh("mohanan_shirt_body", shirt_sec, MAT_SHIRT, cap_bottom=False, cap_top=False, segs=44, subdiv=1)
assign_weights(shirt_body, torso_weights)
shirt_parts = [shirt_body]

# Collar lapels
for sx in (1.0, -1.0):
    flap_pts = [
        ((sx * 0.012 * S, 0.072 * S, 1.452 * S), 0.014 * S, 0.010 * S),
        ((sx * 0.060 * S, 0.044 * S, 1.445 * S), 0.015 * S, 0.011 * S),
        ((sx * 0.078 * S, -0.006 * S, 1.430 * S), 0.016 * S, 0.011 * S),
        ((sx * 0.062 * S, -0.066 * S, 1.400 * S), 0.015 * S, 0.010 * S),
        ((sx * 0.034 * S, -0.094 * S, 1.372 * S), 0.010 * S, 0.006 * S),
    ]
    flap = create_tube_along_points(f"mohanan_collar_{sx}", flap_pts, MAT_SHIRT, segs=10, subdiv=1)
    assign_weights(flap, torso_weights)
    shirt_parts.append(flap)

# White shirt buttons
for bz, by in ((1.335, -0.146), (1.245, -0.158), (1.155, -0.162), (1.065, -0.164), (0.975, -0.166), (0.895, -0.164)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.0052 * S, depth=0.0036 * S, location=(0.0, by * S, bz * S), rotation=(math.radians(90), 0, 0))
    btn = bpy.context.active_object
    btn.data.materials.append(MAT_BUTTON)
    assign_weights(btn, torso_weights)
    shirt_parts.append(btn)

# Left chest pocket
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.094 * S, -0.144 * S, 1.242 * S))
pkt = bpy.context.active_object
pkt.scale = (0.072 * S, 0.007 * S, 0.082 * S)
pkt.rotation_euler = (math.radians(-4), 0, math.radians(-16))
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
pkt.data.materials.append(MAT_SHIRT)
assign_weights(pkt, torso_weights)
shirt_parts.append(pkt)

# Short sleeves ending above elbow (z ≈ 1.15)
for sx, side in ((1.0, "L"), (-1.0, "R")):
    aw = arm_weights(side)
    slv_pts = [
        ((sx * 0.136 * S, 0.002 * S, 1.375 * S), 0.076 * S, 0.074 * S),
        ((sx * 0.192 * S, 0.002 * S, 1.360 * S), 0.072 * S, 0.070 * S),
        ((sx * 0.222 * S, 0.004 * S, 1.250 * S), 0.064 * S, 0.064 * S),
        ((sx * 0.236 * S, 0.005 * S, 1.155 * S), 0.060 * S, 0.060 * S),
    ]
    slv = create_tube_along_points(f"mohanan_slv_{side}", slv_pts, MAT_SHIRT, cap_end=False, segs=18, subdiv=1)
    assign_weights(slv, aw)
    shirt_parts.append(slv)

mohanan_shirt = join_objects(shirt_parts, "mohanan_shirt")
attach_armature(mohanan_shirt, arm_obj)

# 7. Traditional Cream & Gold-Bordered Kerala Mundu (ankle-length wrapped dhoti)
mundu_sec = [
    (0.075 * S, 0.0, 0.002 * S, 0.205 * S, 0.152 * S, 0.012 * S, 0.012 * S),
    (0.280 * S, 0.0, 0.002 * S, 0.200 * S, 0.148 * S, 0.014 * S, 0.012 * S),
    (0.520 * S, 0.0, 0.002 * S, 0.198 * S, 0.145 * S, 0.016 * S, 0.012 * S),
    (0.760 * S, 0.0, 0.002 * S, 0.202 * S, 0.146 * S, 0.018 * S, 0.016 * S),
    (0.920 * S, 0.0, 0.002 * S, 0.196 * S, 0.140 * S, 0.016 * S, 0.018 * S),
]
mohanan_mundu = create_loft_mesh("mohanan_mundu", mundu_sec, MAT_MUNDU, cap_bottom=False, cap_top=False, segs=44, subdiv=1)
bind_to_armature(mohanan_mundu, arm_obj, torso_leg_weights)

# 8. Accessories: Wristwatch on left wrist + gold ring on right hand
acc_parts = []
# Watch strap + dark dial on left wrist
bpy.ops.mesh.primitive_torus_add(major_segments=20, minor_segments=8, major_radius=0.032 * S, minor_radius=0.005 * S, location=(0.256 * S, 0.001 * S, 0.892 * S))
strap = bpy.context.active_object
strap.data.materials.append(MAT_WATCH)
assign_weights(strap, arm_weights("L"))
acc_parts.append(strap)

bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.018 * S, depth=0.008 * S, location=(0.286 * S, -0.004 * S, 0.892 * S), rotation=(0, math.radians(90), 0))
dial = bpy.context.active_object
dial.data.materials.append(MAT_WATCH)
assign_weights(dial, arm_weights("L"))
acc_parts.append(dial)

# Plain gold ring on right hand
bpy.ops.mesh.primitive_torus_add(major_segments=14, minor_segments=6, major_radius=0.0085 * S, minor_radius=0.0022 * S, location=(-0.264 * S, -0.004 * S, 0.758 * S))
ring = bpy.context.active_object
ring.data.materials.append(MAT_GOLD)
assign_weights(ring, arm_weights("R"))
acc_parts.append(ring)

mohanan_acc = join_objects(acc_parts, "mohanan_accessories")
attach_armature(mohanan_acc, arm_obj)

export_character_glb(arm_obj, sandals_obj, "/workspace/assets/models/mohanan.glb")
