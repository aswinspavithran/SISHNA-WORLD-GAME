"""
Build Batch 21 — Sports and Activewear (6 unique, wearable, fully rigged 3D athletic outfits)
into assets/models/clothing/batch21_sports_activewear.glb,
and render studio-lit 3D thumbnails into assets/ui/sports_activewear_batch21_thumbs.png.

Six Unique Designs (matching Batch 21 reference collage):
1. 21-01 Sports T-shirt and Track Pants (sports_21_01_tshirt_trackpants):
   Navy short-sleeve crew-neck athletic performance T-shirt with crisp white curved front/back
   piping seams & chest emblem + matte jet-black tapered track pants with dual white outer
   side stripes and ribbed elastic ankle cuffs.
2. 21-02 Leggings and Athletic Top (sports_21_02_leggings_top):
   Dusty-rose/mauve racerback sports bra with wide supportive elastic underbust band & open
   shoulder-blade Y-back + matching high-waisted contour compression leggings with curved
   sculpting seams and breathable tonal mesh calf panels.
3. 21-03 Yoga Outfit (sports_21_03_yoga_outfit):
   Sage-green wrap-front surplice yoga sports bra with crisscrossed X-back straps & soft elastic
   band + matching high-waisted flared bootcut yoga pants (worn barefoot).
4. 21-04 Full Tracksuit (sports_21_04_full_tracksuit):
   Pastel lavender/periwinkle full-zip athletic track jacket with standing funnel collar,
   silver/white front zipper & puller, broad white outer sleeve stripes, ribbed cuffs & hem +
   matching lavender cuffed track pants with dual white outer side stripes.
5. 21-05 Sports Shorts and Performance Top (sports_21_05_shorts_top):
   Charcoal-black breathable micro-mesh racerback performance tank top + matching matte-black
   dolphin running shorts with curved side-notch hem outlined in crisp white contrast piping.
6. 21-06 Tennis-Inspired Sports Outfit (sports_21_06_tennis_outfit):
   Crisp white sleeveless pique-knit collared polo top with navy collar piping & button placket +
   white knife-pleated tennis skirt with twin navy waistband & hem stripes (with built-in inner
   athletic shorts) + matching white/navy terry-cloth athletic wristbands on both wrists.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch21_sports_tex"
TMP_THUMBS = "/tmp/batch21_sports_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch21_sports_activewear.glb"
OUT_ATLAS = "/workspace/assets/ui/sports_activewear_batch21_thumbs.png"
SISHNA_GLB = "/workspace/assets/models/sishna.glb"

os.makedirs(TMP_TEX, exist_ok=True)
os.makedirs(TMP_THUMBS, exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(OUT_ATLAS), exist_ok=True)


# ============================================================
# 0. PROCEDURAL PBR ATHLETIC FABRIC TEXTURE MAPS
# ============================================================
def value_noise_2d(h, w, scale_y, scale_x, seed=42):
    rng = np.random.default_rng(seed)
    gh = max(2, int(scale_y))
    gw = max(2, int(scale_x))
    grid = rng.random((gh, gw), dtype=np.float32)
    img = Image.fromarray((grid * 255).astype(np.uint8), mode="L").resize((w, h), Image.BICUBIC)
    return np.asarray(img, dtype=np.float32) / 255.0


def height_to_normal_png(height_arr, out_path, strength=1.05):
    gy, gx = np.gradient(height_arr)
    nx = -gx * strength
    ny = gy * strength
    nz = np.ones_like(height_arr)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    r = np.clip((nx / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    g = np.clip((ny / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    b = np.clip((nz / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    Image.fromarray(np.stack([r, g, b], axis=-1), mode="RGB").save(out_path)


def make_knit_weave(h, w, freq_x=5.6, freq_y=4.8, seed=21001):
    """Fine interlocking athletic jersey/spandex knit texture (matte performance fabric)."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    knit = (np.sin(xx * freq_x) * 0.5 + 0.5) * 0.55 + (np.sin(yy * freq_y + np.sin(xx * freq_x) * 0.5) * 0.5 + 0.5) * 0.45
    micro = value_noise_2d(h, w, 170, 170, seed=seed)
    return np.clip(knit * 0.58 + micro * 0.42, 0.0, 1.0)


def make_mesh_weave(h, w, pitch=8.0, seed=21011):
    """Breathable perforated athletic micro-mesh pattern."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    hx = np.sin(xx * (2.0 * math.pi / pitch))
    hy = np.sin(yy * (2.0 * math.pi / pitch) + (xx * math.pi / pitch))
    holes = np.clip(hx * hy * 0.5 + 0.5, 0.0, 1.0)
    micro = value_noise_2d(h, w, 150, 150, seed=seed)
    return np.clip(holes * 0.68 + micro * 0.32, 0.0, 1.0)


def make_pique_weave(h, w, pitch=7.0, seed=21021):
    """Classic tennis polo honeycomb pique cotton-poly knit."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    pique = (np.cos(xx * (2.0 * math.pi / pitch)) * np.cos(yy * (2.0 * math.pi / pitch)) * 0.5 + 0.5)
    micro = value_noise_2d(h, w, 160, 160, seed=seed)
    return np.clip(pique * 0.65 + micro * 0.35, 0.0, 1.0)


def save_pbr_maps(
    key,
    img,
    detail_mask_img,
    weave,
    rough_base=0.76,
    detail_rough=0.64,
    normal_strength=0.95,
    tex_size=512,
    rough_min=0.42,
    rough_max=0.95,
):
    albedo_file = f"{key}_albedo.png"
    normal_file = f"{key}_normal.png"
    rough_file = f"{key}_rough.png"
    img.save(os.path.join(TMP_TEX, albedo_file))

    d_arr = np.asarray(detail_mask_img.resize((tex_size, tex_size), Image.BILINEAR), dtype=np.float32) / 255.0
    w_arr = np.asarray(
        Image.fromarray(np.clip(weave * 255.0, 0, 255).astype(np.uint8), mode="L").resize((tex_size, tex_size), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0

    h_comb = np.clip(w_arr * 0.45 + d_arr * 0.55, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    rough = np.clip(
        rough_base * (1.0 - d_arr * 0.55) + detail_rough * (d_arr * 0.55) + (0.5 - w_arr) * 0.06,
        rough_min,
        rough_max,
    )
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))
    return albedo_file, normal_file, rough_file


def make_athletic_solid_tex(key, rgb, kind="knit", rough_base=0.76, seed=21100, rib_x=0.0):
    W, H = 512, 512
    if kind == "mesh":
        weave = make_mesh_weave(H, W, pitch=7.5, seed=seed)
    elif kind == "pique":
        weave = make_pique_weave(H, W, pitch=6.5, seed=seed)
    else:
        weave = make_knit_weave(H, W, seed=seed)
    soft = value_noise_2d(H, W, 24, 24, seed=seed + 1) - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    rib = (np.sin(xx * rib_x) * 0.5 + 0.5) if rib_x > 0.0 else np.full((H, W), 0.5, dtype=np.float32)
    r = rgb[0] + (weave - 0.5) * 7.5 + soft * 4.5 + (rib - 0.5) * (11.0 if rib_x > 0 else 0.0)
    g = rgb[1] + (weave - 0.5) * 7.5 + soft * 4.5 + (rib - 0.5) * (11.0 if rib_x > 0 else 0.0)
    b = rgb[2] + (weave - 0.5) * 7.5 + soft * 4.5 + (rib - 0.5) * (11.0 if rib_x > 0 else 0.0)
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.fromarray(np.clip(rib * 135.0 + 24.0, 0, 255).astype(np.uint8), mode="L") if rib_x > 0 else Image.new("L", (W, H), 20)
    return save_pbr_maps(key, img, emb, weave, rough_base=rough_base, detail_rough=max(0.50, rough_base - 0.08), normal_strength=1.15 if rib_x > 0 else 0.88, tex_size=512)


def make_mauve_legging_tex(key="sp21_02_mauve_leg", size=512):
    """Dusty-rose/mauve contour leggings with sculpted flatlock seam lines & tonal mesh lower calf panel."""
    W, H = size, size
    weave = make_knit_weave(H, W, seed=21201)
    mesh = make_mesh_weave(H, W, pitch=6.5, seed=21202)
    soft = value_noise_2d(H, W, 24, 24, seed=21203) - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

    # Tonal mesh calf zone near lower outer leg (v in [0.10, 0.36] -> y near bottom of image)
    calf_mask = np.clip(1.0 - np.abs((yy / H) - 0.78) / 0.14, 0.0, 1.0) * np.clip(1.0 - np.abs((xx / W) - 0.50) / 0.18, 0.0, 1.0)
    comb = weave * (1.0 - calf_mask * 0.7) + mesh * (calf_mask * 0.7)

    r = 160.0 + (comb - 0.5) * 8.0 + soft * 5.0 - calf_mask * 16.0
    g = 110.0 + (comb - 0.5) * 7.0 + soft * 4.0 - calf_mask * 12.0
    b = 126.0 + (comb - 0.5) * 7.5 + soft * 4.5 - calf_mask * 12.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.fromarray(np.clip(calf_mask * 140.0 + 20.0, 0, 255).astype(np.uint8), mode="L")
    ed = ImageDraw.Draw(emb)

    # Sculpted curved contour flatlock seams
    seam_col = (128, 82, 98, 210)
    for sx in (int(W * 0.25), int(W * 0.75)):
        d.line([(sx, 0), (sx, H)], fill=seam_col, width=2)
        ed.line([(sx, 0), (sx, H)], fill=185, width=2)
    d.arc([int(W * 0.24), int(H * 0.55), int(W * 0.76), int(H * 0.94)], start=190, end=350, fill=seam_col, width=3)
    ed.arc([int(W * 0.24), int(H * 0.55), int(W * 0.76), int(H * 0.94)], start=190, end=350, fill=200, width=3)
    return save_pbr_maps(key, img, emb, comb, rough_base=0.72, detail_rough=0.60, normal_strength=1.05, tex_size=size)


def make_tennis_skirt_tex(key="sp21_06_tennis_skirt", size=512):
    """Crisp white knife-pleated tennis skirt with twin navy-blue stripes near bottom hem."""
    W, H = size, size
    weave = make_pique_weave(H, W, pitch=6.5, seed=21601)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    pleat = np.sin(xx * (2.0 * math.pi * 22.0 / W)) * 0.5 + 0.5
    r = 244.0 + (weave - 0.5) * 6.0 + (pleat - 0.5) * 8.0
    g = 245.0 + (weave - 0.5) * 6.0 + (pleat - 0.5) * 8.0
    b = 248.0 + (weave - 0.5) * 6.0 + (pleat - 0.5) * 8.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.fromarray(np.clip(pleat * 60.0 + 20.0, 0, 255).astype(np.uint8), mode="L")
    ed = ImageDraw.Draw(emb)

    # In UV space v=0 is bottom hem -> y near H! Draw twin crisp navy stripes near hem
    navy = (22, 38, 76, 255)
    d.rectangle([0, H - 56, W, H - 44], fill=navy)
    d.rectangle([0, H - 34, W, H - 22], fill=navy)
    ed.rectangle([0, H - 56, W, H - 44], fill=170)
    ed.rectangle([0, H - 34, W, H - 22], fill=170)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.74, detail_rough=0.66, normal_strength=0.92, tex_size=size)


def make_tennis_waistband_tex(key="sp21_06_tennis_wb", size=256):
    """Crisp white athletic waistband with twin navy horizontal stripes."""
    W, H = size, size
    weave = make_knit_weave(H, W, seed=21611)
    r = 244.0 + (weave - 0.5) * 6.0
    g = 245.0 + (weave - 0.5) * 6.0
    b = 248.0 + (weave - 0.5) * 6.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 24)
    ed = ImageDraw.Draw(emb)
    navy = (22, 38, 76, 255)
    d.rectangle([0, int(H * 0.24), W, int(H * 0.40)], fill=navy)
    d.rectangle([0, int(H * 0.58), W, int(H * 0.74)], fill=navy)
    ed.rectangle([0, int(H * 0.24), W, int(H * 0.40)], fill=165)
    ed.rectangle([0, int(H * 0.58), W, int(H * 0.74)], fill=165)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.76, detail_rough=0.68, normal_strength=0.82, tex_size=size)


def make_wristband_tex(key="sp21_06_wristband", size=256):
    """White terry-cloth athletic wristband with single crisp navy center stripe."""
    W, H = size, size
    terry = value_noise_2d(H, W, 140, 140, seed=21621)
    r = 242.0 + (terry - 0.5) * 10.0
    g = 243.0 + (terry - 0.5) * 10.0
    b = 246.0 + (terry - 0.5) * 10.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.fromarray(np.clip(terry * 145.0 + 30.0, 0, 255).astype(np.uint8), mode="L")
    d.rectangle([0, int(H * 0.40), W, int(H * 0.60)], fill=(22, 38, 76, 255))
    return save_pbr_maps(key, img, emb, terry, rough_base=0.88, detail_rough=0.82, normal_strength=1.25, tex_size=size)


# Generate all Batch 21 PBR texture sets
TEX_01_NAVY = make_athletic_solid_tex("sp21_01_navy_tee", (32, 48, 82), kind="knit", rough_base=0.76, seed=21101)
TEX_01_BLACK = make_athletic_solid_tex("sp21_01_black_track", (26, 28, 32), kind="knit", rough_base=0.78, seed=21111)
TEX_01_WHITE = make_athletic_solid_tex("sp21_01_white_stripe", (245, 246, 248), kind="knit", rough_base=0.74, seed=21121)
TEX_02_MAUVE = make_athletic_solid_tex("sp21_02_mauve_bra", (162, 112, 128), kind="knit", rough_base=0.70, seed=21200)
TEX_02_LEG = make_mauve_legging_tex()
TEX_03_SAGE = make_athletic_solid_tex("sp21_03_sage_yoga", (122, 144, 124), kind="knit", rough_base=0.78, seed=21301)
TEX_04_LAV = make_athletic_solid_tex("sp21_04_lavender", (150, 142, 200), kind="knit", rough_base=0.68, seed=21401)
TEX_04_LAV_RIB = make_athletic_solid_tex("sp21_04_lav_rib", (142, 134, 194), kind="knit", rough_base=0.78, seed=21411, rib_x=0.75)
TEX_05_TANK = make_athletic_solid_tex("sp21_05_black_tank", (32, 34, 38), kind="mesh", rough_base=0.74, seed=21501)
TEX_05_SHORTS = make_athletic_solid_tex("sp21_05_black_shorts", (24, 26, 30), kind="knit", rough_base=0.76, seed=21511)
TEX_06_POLO = make_athletic_solid_tex("sp21_06_white_polo", (245, 246, 249), kind="pique", rough_base=0.76, seed=21600)
TEX_06_SKIRT = make_tennis_skirt_tex()
TEX_06_WB = make_tennis_waistband_tex()
TEX_06_WRIST = make_wristband_tex()


def load_packed_image(filename, colorspace="sRGB"):
    path = os.path.join(TMP_TEX, filename)
    img = bpy.data.images.load(path, check_existing=True)
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    img.pack()
    return img


def make_garment_mat(
    name,
    base_color=(1.0, 1.0, 1.0),
    roughness=0.76,
    metallic=0.0,
    sheen=0.20,
    tex_tuple=None,
    uv_scale=(1.0, 1.0),
    normal_strength=0.45,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = False
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if sheen > 0.0 and "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = sheen

    if tex_tuple is not None:
        albedo_file, normal_file, rough_file = tex_tuple
        tc = nt.nodes.new("ShaderNodeTexCoord")
        mapping = nt.nodes.new("ShaderNodeMapping")
        mapping.inputs["Scale"].default_value = (uv_scale[0], uv_scale[1], 1.0)
        nt.links.new(tc.outputs["UV"], mapping.inputs["Vector"])

        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = load_packed_image(albedo_file, "sRGB")
        nt.links.new(mapping.outputs["Vector"], tn.inputs["Vector"])
        nt.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])

        rn = nt.nodes.new("ShaderNodeTexImage")
        rn.image = load_packed_image(rough_file, "Non-Color")
        nt.links.new(mapping.outputs["Vector"], rn.inputs["Vector"])
        nt.links.new(rn.outputs["Color"], bsdf.inputs["Roughness"])

        nn = nt.nodes.new("ShaderNodeTexImage")
        nn.image = load_packed_image(normal_file, "Non-Color")
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = normal_strength
        nt.links.new(mapping.outputs["Vector"], nn.inputs["Vector"])
        nt.links.new(nn.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


# Batch 21 Athletic PBR Materials
MAT_01_NAVY = make_garment_mat("Mat_Sports21_01_NavyTee", roughness=0.76, sheen=0.18, tex_tuple=TEX_01_NAVY, uv_scale=(2.4, 2.0), normal_strength=0.45)
MAT_01_BLACK = make_garment_mat("Mat_Sports21_01_BlackTrack", roughness=0.78, sheen=0.16, tex_tuple=TEX_01_BLACK, uv_scale=(2.2, 2.8), normal_strength=0.44)
MAT_WHITE_TRIM = make_garment_mat("Mat_Sports21_WhiteTrim", roughness=0.72, sheen=0.18, tex_tuple=TEX_01_WHITE, uv_scale=(1.6, 2.0), normal_strength=0.30)
MAT_02_MAUVE_BRA = make_garment_mat("Mat_Sports21_02_MauveBra", roughness=0.70, sheen=0.24, tex_tuple=TEX_02_MAUVE, uv_scale=(2.2, 1.4), normal_strength=0.42)
MAT_02_MAUVE_LEG = make_garment_mat("Mat_Sports21_02_MauveLeg", roughness=0.70, sheen=0.24, tex_tuple=TEX_02_LEG, uv_scale=(1.0, 1.0), normal_strength=0.52)
MAT_03_SAGE = make_garment_mat("Mat_Sports21_03_SageYoga", roughness=0.78, sheen=0.22, tex_tuple=TEX_03_SAGE, uv_scale=(2.2, 2.4), normal_strength=0.46)
MAT_04_LAV = make_garment_mat("Mat_Sports21_04_LavTrack", roughness=0.68, sheen=0.28, tex_tuple=TEX_04_LAV, uv_scale=(2.2, 2.2), normal_strength=0.44)
MAT_04_LAV_RIB = make_garment_mat("Mat_Sports21_04_LavRib", roughness=0.78, sheen=0.18, tex_tuple=TEX_04_LAV_RIB, uv_scale=(2.6, 1.4), normal_strength=0.56)
MAT_04_ZIP = make_garment_mat("Mat_Sports21_04_SilverZip", base_color=(0.82, 0.84, 0.88), roughness=0.28, metallic=0.86, sheen=0.0)
MAT_05_TANK = make_garment_mat("Mat_Sports21_05_BlackMesh", roughness=0.74, sheen=0.18, tex_tuple=TEX_05_TANK, uv_scale=(2.8, 2.2), normal_strength=0.54)
MAT_05_SHORTS = make_garment_mat("Mat_Sports21_05_BlackShorts", roughness=0.76, sheen=0.16, tex_tuple=TEX_05_SHORTS, uv_scale=(2.0, 1.6), normal_strength=0.44)
MAT_06_POLO = make_garment_mat("Mat_Sports21_06_WhitePolo", roughness=0.76, sheen=0.20, tex_tuple=TEX_06_POLO, uv_scale=(2.6, 2.0), normal_strength=0.50)
MAT_06_SKIRT = make_garment_mat("Mat_Sports21_06_TennisSkirt", roughness=0.74, sheen=0.22, tex_tuple=TEX_06_SKIRT, uv_scale=(2.0, 1.0), normal_strength=0.48)
MAT_06_WB = make_garment_mat("Mat_Sports21_06_TennisWB", roughness=0.76, sheen=0.18, tex_tuple=TEX_06_WB, uv_scale=(2.0, 1.0), normal_strength=0.38)
MAT_06_NAVY_TRIM = make_garment_mat("Mat_Sports21_06_NavyTrim", base_color=(0.08, 0.14, 0.28), roughness=0.72, sheen=0.18)
MAT_06_WRIST = make_garment_mat("Mat_Sports21_06_Wristband", roughness=0.88, sheen=0.26, tex_tuple=TEX_06_WRIST, uv_scale=(2.0, 1.0), normal_strength=0.62)


# ============================================================
# 1. EXACT 33-BONE SISHNA RIG
# ============================================================
arm_data = bpy.data.armatures.new("SishnaRig")
arm_obj = bpy.data.objects.new("SishnaRig", arm_data)
bpy.context.collection.objects.link(arm_obj)
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.object.mode_set(mode='EDIT')

BONES_DEF = [
    ("Hips", None, (0, 0, 0.89), (0, 0, 0.98)),
    ("Spine", "Hips", (0, 0, 0.98), (0, 0, 1.13)),
    ("Chest", "Spine", (0, 0, 1.13), (0, 0, 1.35)),
    ("Neck", "Chest", (0, 0, 1.35), (0, 0, 1.44)),
    ("Head", "Neck", (0, 0, 1.44), (0, 0, 1.66)),
    ("HairBack", "Head", (0, 0.075, 1.52), (0, 0.095, 1.34)),
    ("HairBack_Mid", "HairBack", (0, 0.095, 1.34), (0, 0.115, 1.16)),
    ("HairBack_Tip", "HairBack_Mid", (0, 0.115, 1.16), (0, 0.125, 0.97)),
    ("HairFront_L", "Head", (0.088, -0.015, 1.50), (0.118, -0.055, 1.18)),
    ("HairFront_R", "Head", (-0.088, -0.015, 1.50), (-0.118, -0.055, 1.18)),
    ("Eyelid_L", "Head", (0.032, -0.078, 1.563), (0.032, -0.098, 1.563)),
    ("Eyelid_R", "Head", (-0.032, -0.078, 1.563), (-0.032, -0.098, 1.563)),
    ("Shoulder_L", "Chest", (0.04, 0, 1.33), (0.158, 0, 1.33)),
    ("UpperArm_L", "Shoulder_L", (0.158, 0, 1.33), (0.206, 0.004, 1.07)),
    ("Forearm_L", "UpperArm_L", (0.206, 0.004, 1.07), (0.244, -0.010, 0.83)),
    ("Hand_L", "Forearm_L", (0.244, -0.010, 0.83), (0.256, -0.014, 0.745)),
    ("Fingers_L", "Hand_L", (0.256, -0.014, 0.745), (0.246, -0.018, 0.685)),
    ("Shoulder_R", "Chest", (-0.04, 0, 1.33), (-0.158, 0, 1.33)),
    ("UpperArm_R", "Shoulder_R", (-0.158, 0, 1.33), (-0.206, 0.004, 1.07)),
    ("Forearm_R", "UpperArm_R", (-0.206, 0.004, 1.07), (-0.244, -0.010, 0.83)),
    ("Hand_R", "Forearm_R", (-0.244, -0.010, 0.83), (-0.256, -0.014, 0.745)),
    ("Fingers_R", "Hand_R", (-0.256, -0.014, 0.745), (-0.246, -0.018, 0.685)),
    ("Thigh_L", "Hips", (0.088, 0, 0.87), (0.086, -0.004, 0.46)),
    ("Shin_L", "Thigh_L", (0.086, -0.004, 0.46), (0.086, 0.010, 0.08)),
    ("Foot_L", "Shin_L", (0.086, 0.010, 0.08), (0.086, -0.110, 0.02)),
    ("Thigh_R", "Hips", (-0.088, 0, 0.87), (-0.086, -0.004, 0.46)),
    ("Shin_R", "Thigh_R", (-0.086, -0.004, 0.46), (-0.086, 0.010, 0.08)),
    ("Foot_R", "Shin_R", (-0.086, 0.010, 0.08), (-0.086, -0.110, 0.02)),
    ("Skirt_Front", "Hips", (0, -0.115, 0.86), (0, -0.185, 0.16)),
    ("Skirt_Back", "Hips", (0, 0.125, 0.86), (0, 0.195, 0.16)),
    ("Skirt_L", "Hips", (0.145, 0, 0.86), (0.225, 0, 0.16)),
    ("Skirt_R", "Hips", (-0.145, 0, 0.86), (-0.225, 0, 0.16)),
    ("Pallu_Trail", "Chest", (0.105, 0.095, 1.26), (0.100, 0.155, 0.76)),
]

eb = arm_data.edit_bones
bone_map = {}
for name, parent, head, tail in BONES_DEF:
    b = eb.new(name)
    b.head = Vector(head)
    b.tail = Vector(tail)
    if parent:
        b.parent = bone_map[parent]
    bone_map[name] = b
bpy.ops.object.mode_set(mode='OBJECT')


# ============================================================
# 2. GEOMETRY & SKINNING HELPERS
# ============================================================
def smoothstep(edge0, edge1, x):
    if edge0 > edge1:
        t = max(0.0, min(1.0, (edge0 - x) / max(1e-6, edge0 - edge1)))
    else:
        t = max(0.0, min(1.0, (x - edge0) / max(1e-6, edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def bust_offset(x, z, sa, amp=0.046):
    if sa >= -0.06:
        return 0.0
    dy = 0.0
    for sx in (1.0, -1.0):
        dx = (x - sx * 0.065) / 0.072
        dz = (z - 1.196) / 0.076
        d2 = dx * dx + dz * dz
        if d2 < 1.0:
            dy -= ((1.0 - d2) ** 1.85) * amp
    return dy


def create_loft_mesh(name, sections, mat, segs=72, subdiv=1, sculpt_fn=None, solidify=0.0):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    rings = []
    uv_layer = bm.loops.layers.uv.new("UVMap")

    z_min = min(s[0] for s in sections)
    z_max = max(s[0] for s in sections)
    n_sec = len(sections)

    for si, sec in enumerate(sections):
        z, cx, cy, rx, ry = sec[:5]
        back_b = sec[5] if len(sec) > 5 else 0.0
        front_b = sec[6] if len(sec) > 6 else 0.0
        v_norm = si / max(1, n_sec - 1)
        ring = []
        for i in range(segs):
            u = i / segs
            ang = math.pi * 0.5 + 2.0 * math.pi * u
            ca, sa = math.cos(ang), math.sin(ang)
            x = cx + rx * ca
            y = cy + ry * sa
            if sa < 0.0:
                front_w = (-sa) ** 1.6 * (0.68 + 0.32 * (1.0 - ca * ca))
                y -= front_b * front_w
            else:
                y += back_b * (sa ** 1.4)
            if sculpt_fn is not None:
                x, y, z_mod = sculpt_fn(x, y, z, ca, sa, ang, v_norm)
            else:
                z_mod = z
            ring.append(bm.verts.new((x, y, z_mod)))
        rings.append(ring)

    for si in range(n_sec - 1):
        r0, r1 = rings[si], rings[si + 1]
        z0 = sections[si][0]
        z1 = sections[si + 1][0]
        v0 = (z0 - z_min) / max(1e-5, z_max - z_min)
        v1 = (z1 - z_min) / max(1e-5, z_max - z_min)
        for i in range(segs):
            ni = (i + 1) % segs
            f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            f.smooth = True
            u0 = i / segs
            u1 = (i + 1) / segs
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    if solidify > 0.0:
        smod = obj.modifiers.new("Solidify", 'SOLIDIFY')
        smod.thickness = solidify
        smod.offset = 1.0
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=smod.name)
    if subdiv > 0:
        mod = obj.modifiers.new("Subsurf", 'SUBSURF')
        mod.levels = subdiv
        mod.render_levels = subdiv
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj


def create_tube_along_points(name, points_radii, mat, segs=12, cap_start=False, cap_end=False, subdiv=1):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rings = []
    n_pts = len(points_radii)
    for idx, (pt, rx, ry) in enumerate(points_radii):
        p = Vector(pt)
        if idx == 0:
            tangent = (Vector(points_radii[1][0]) - p).normalized()
        elif idx == n_pts - 1:
            tangent = (p - Vector(points_radii[-2][0])).normalized()
        else:
            tangent = (Vector(points_radii[idx + 1][0]) - Vector(points_radii[idx - 1][0])).normalized()
        ref = Vector((0, 1, 0)) if abs(tangent.y) < 0.9 else Vector((1, 0, 0))
        side = tangent.cross(ref).normalized()
        up = side.cross(tangent).normalized()
        ring = []
        for i in range(segs):
            ang = 2.0 * math.pi * i / segs
            pos = p + side * (math.cos(ang) * rx) + up * (math.sin(ang) * ry)
            ring.append(bm.verts.new(pos))
        rings.append(ring)

    for si in range(n_pts - 1):
        r0, r1 = rings[si], rings[si + 1]
        v0 = 1.0 - si / max(1, n_pts - 1)
        v1 = 1.0 - (si + 1) / max(1, n_pts - 1)
        for i in range(segs):
            ni = (i + 1) % segs
            f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (i / segs, v0)
            f.loops[1][uv_layer].uv = ((i + 1) / segs, v0)
            f.loops[2][uv_layer].uv = ((i + 1) / segs, v1)
            f.loops[3][uv_layer].uv = (i / segs, v1)

    if cap_start:
        bm.faces.new(list(reversed(rings[0]))).smooth = True
    if cap_end:
        bm.faces.new(rings[-1]).smooth = True

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    if subdiv > 0:
        mod = obj.modifiers.new("Subsurf", 'SUBSURF')
        mod.levels = subdiv
        mod.render_levels = subdiv
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj


def assign_weights(obj, weight_fn):
    groups = {}
    for v in obj.data.vertices:
        wdict = weight_fn(v.co.x, v.co.y, v.co.z)
        total = sum(wdict.values())
        if total <= 1e-6:
            wdict = {"Spine": 1.0}
            total = 1.0
        for bname, w in wdict.items():
            if w <= 1e-5:
                continue
            vg = groups.get(bname)
            if vg is None:
                vg = obj.vertex_groups.get(bname) or obj.vertex_groups.new(name=bname)
                groups[bname] = vg
            vg.add([v.index], w / total, 'REPLACE')


def torso_weights(x, y, z):
    if z > 1.35:
        t = smoothstep(1.35, 1.42, z)
        return {"Chest": 1.0 - t * 0.55, "Neck": t * 0.55}
    if z > 1.13:
        t = smoothstep(1.13, 1.24, z)
        w = {"Chest": t, "Spine": 1.0 - t}
        if abs(x) > 0.125 and z > 1.22:
            sh = smoothstep(0.125, 0.165, abs(x)) * smoothstep(1.22, 1.32, z) * 0.45
            bname = "Shoulder_L" if x >= 0 else "Shoulder_R"
            w = {"Chest": w["Chest"] * (1.0 - sh), "Spine": w["Spine"] * (1.0 - sh), bname: sh}
        return w
    if z > 0.96:
        t = smoothstep(0.96, 1.13, z)
        return {"Spine": t, "Hips": 1.0 - t}
    return {"Hips": 1.0}


def make_arm_weights(sx):
    sh = "Shoulder_L" if sx > 0 else "Shoulder_R"
    ua = "UpperArm_L" if sx > 0 else "UpperArm_R"
    fa = "Forearm_L" if sx > 0 else "Forearm_R"

    def fn(x, y, z):
        if z > 1.26:
            t = smoothstep(1.26, 1.34, z)
            return {ua: 1.0 - t * 0.65, sh: t * 0.45, "Chest": t * 0.20}
        if z > 1.07:
            t = smoothstep(1.07, 1.16, z)
            return {ua: 0.20 + 0.80 * t, fa: 0.80 * (1.0 - t)}
        return {fa: 1.0}

    return fn


def make_leg_weights(sx):
    th = "Thigh_L" if sx > 0 else "Thigh_R"
    sh = "Shin_L" if sx > 0 else "Shin_R"

    def fn(x, y, z):
        if z > 0.84:
            t = smoothstep(0.84, 0.93, z)
            return {"Hips": t, th: 1.0 - t}
        if z > 0.44:
            t = smoothstep(0.44, 0.54, z)
            return {th: t, sh: 1.0 - t}
        return {sh: 1.0}

    return fn


def pelvis_and_legs_weights(x, y, z):
    if z > 0.86:
        t = smoothstep(0.86, 0.96, z)
        return {"Hips": 0.35 + 0.65 * t, "Spine": 0.12 * smoothstep(0.94, 1.01, z), ("Thigh_L" if x >= 0 else "Thigh_R"): 0.65 * (1.0 - t)}
    sx = 1.0 if x >= 0 else -1.0
    th = "Thigh_L" if sx > 0 else "Thigh_R"
    sh = "Shin_L" if sx > 0 else "Shin_R"
    if z > 0.45:
        t = smoothstep(0.45, 0.55, z)
        return {th: t, sh: 1.0 - t}
    return {sh: 1.0}


def tennis_skirt_weights(x, y, z):
    if z > 0.88:
        t = smoothstep(0.88, 0.96, z)
        return {"Hips": 0.45 + 0.55 * t, "Skirt_Front": 0.25 * (1.0 - t) if y < 0 else 0.0, "Skirt_Back": 0.25 * (1.0 - t) if y >= 0 else 0.0}
    w_hip = smoothstep(0.68, 0.89, z)
    w_sk = 1.0 - w_hip
    ang = math.atan2(y, x)
    sf = max(0.0, -math.sin(ang)) ** 1.3
    sb = max(0.0, math.sin(ang)) ** 1.3
    sl = max(0.0, math.cos(ang)) ** 1.3
    sr = max(0.0, -math.cos(ang)) ** 1.3
    s_tot = sf + sb + sl + sr + 1e-6
    return {
        "Hips": w_hip,
        "Skirt_Front": w_sk * sf / s_tot,
        "Skirt_Back": w_sk * sb / s_tot,
        "Skirt_L": w_sk * sl / s_tot,
        "Skirt_R": w_sk * sr / s_tot,
    }


def join_objects(objs, final_name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    res = bpy.context.view_layer.objects.active
    res.name = final_name
    res.data.name = final_name + "_Mesh"
    return res


def attach_armature(obj):
    obj.parent = arm_obj
    mod = obj.modifiers.new("Armature", 'ARMATURE')
    mod.object = arm_obj


def add_chest_logo(parts, name, x_pos=0.056, y_pos=-0.106, z_pos=1.248, mat=MAT_WHITE_TRIM):
    """Small subtle triangular athletic emblem on left chest matching reference collage."""
    tri = create_tube_along_points(
        f"{name}_logo",
        [
            ((x_pos - 0.006, y_pos, z_pos - 0.004), 0.0018, 0.0014),
            ((x_pos, y_pos - 0.001, z_pos + 0.006), 0.0018, 0.0014),
            ((x_pos + 0.006, y_pos, z_pos - 0.004), 0.0018, 0.0014),
            ((x_pos - 0.006, y_pos, z_pos - 0.004), 0.0018, 0.0014),
        ],
        mat, segs=6, cap_start=True, cap_end=True, subdiv=0,
    )
    assign_weights(tri, torso_weights)
    parts.append(tri)


def build_arm_sleeve(name, sx, z_end, mat, rad_scale=1.0, cuff_mat=None, white_stripe_mat=None):
    """Builds a sculpted sleeve with rounded shoulder cap following UpperArm/Forearm bone axis."""
    parts = []
    def arm_pt(z):
        if z >= 1.07:
            t = (1.33 - z) / (1.33 - 1.07)
            x = sx * (0.146 + (0.206 - 0.146) * t)
            y = 0.0 + 0.004 * t
        else:
            t = (1.07 - z) / (1.07 - 0.83)
            x = sx * (0.206 + (0.244 - 0.206) * t)
            y = 0.004 + (-0.010 - 0.004) * t
        return (x, y, z)

    # Start smoothly inside torso deltoid slope so sleeve joins torso seamlessly without a flat step!
    pts = [
        ((sx * 0.118, 0.001, 1.344), 0.036 * rad_scale, 0.044 * rad_scale),
        ((sx * 0.142, 0.001, 1.332), 0.052 * rad_scale, 0.052 * rad_scale),
    ]
    n_s = 12 if z_end < 1.0 else 7
    for i in range(n_s):
        t = i / (n_s - 1)
        zc = 1.318 - t * (1.318 - z_end)
        if zc > 1.24:
            r = (0.055 - 0.004 * smoothstep(1.318, 1.24, zc)) * rad_scale
        elif zc > 1.05:
            r = (0.051 - 0.007 * smoothstep(1.24, 1.05, zc)) * rad_scale
        else:
            r = (0.044 - 0.008 * smoothstep(1.05, 0.82, zc)) * rad_scale
        pts.append((arm_pt(zc), r, r * 0.96))

    sl = create_tube_along_points(f"{name}_sl_{'L' if sx > 0 else 'R'}", pts, mat, segs=24, cap_start=True, subdiv=1)
    assign_weights(sl, make_arm_weights(sx))
    parts.append(sl)

    if cuff_mat is not None:
        cpts = [
            (arm_pt(z_end + 0.042), 0.039 * rad_scale, 0.038 * rad_scale),
            (arm_pt(z_end + 0.020), 0.035 * rad_scale, 0.034 * rad_scale),
            (arm_pt(z_end - 0.002), 0.033 * rad_scale, 0.032 * rad_scale),
        ]
        cf = create_tube_along_points(f"{name}_cuff_{'L' if sx > 0 else 'R'}", cpts, cuff_mat, segs=20, subdiv=1)
        assign_weights(cf, make_arm_weights(sx))
        parts.append(cf)

    if white_stripe_mat is not None:
        # Broad crisp white outer racing stripe along outer face of sleeve
        spts = []
        for i in range(10):
            t = i / 9.0
            zc = 1.312 - t * (1.312 - (z_end + 0.045))
            ax, ay, az = arm_pt(zc)
            r_off = (0.052 - 0.012 * t) * rad_scale
            spts.append(((ax + sx * (r_off + 0.002), ay, az), 0.014, 0.0032))
        st = create_tube_along_points(f"{name}_stripe_{'L' if sx > 0 else 'R'}", spts, white_stripe_mat, segs=8, cap_start=True, cap_end=True, subdiv=0)
        assign_weights(st, make_arm_weights(sx))
        parts.append(st)

    return parts


def build_pants_pair(
    name,
    mat,
    z_waist=0.945,
    z_hem=0.115,
    fit="tapered",
    cuff_mat=None,
    dual_white_stripes=False,
    flare_amp=0.0,
):
    """Builds realistic two-leg athletic pants with smooth curved pelvis-to-thigh transition."""
    parts = []
    is_tight = (fit == "leggings" or fit == "yoga_flare")
    # 1. Pelvis + Waistband shell (z = 0.785 .. z_waist) with subtle arch so thighs blend seamlessly!
    ease = 0.004 if is_tight else 0.012
    pelvis_sec = [
        (0.790, 0.0, 0.005, 0.160 + ease, 0.101 + ease, 0.024, 0.004),
        (0.842, 0.0, 0.004, 0.162 + ease, 0.104 + ease, 0.030, 0.007),
        (0.895, 0.0, 0.002, 0.148 + ease * 0.7, 0.096 + ease * 0.7, 0.022, 0.008),
        (z_waist - 0.042, 0.0, 0.0, 0.132 + ease * 0.5, 0.088 + ease * 0.5, 0.012, 0.006),
        (z_waist, 0.0, 0.0, 0.128 + ease * 0.4, 0.085 + ease * 0.4, 0.010, 0.005),
    ]

    def sculpt_pelvis(x, y, z, ca, sa, ang, vn):
        # Taper the bottom pelvis edge slightly inward & curve up over outer thighs so no sharp horizontal step appears!
        if z < 0.835:
            low = smoothstep(0.835, 0.790, z)
            outer = (abs(ca) ** 1.5)
            z += 0.028 * outer * low
            x *= (1.0 - 0.03 * low)
            y *= (1.0 - 0.04 * low)
        return (x, y, z)

    pelvis = create_loft_mesh(f"{name}_pelvis", pelvis_sec, mat, segs=64, subdiv=1, sculpt_fn=sculpt_pelvis, solidify=0.0018)
    assign_weights(pelvis, pelvis_and_legs_weights)
    parts.append(pelvis)

    # Elastic waistband rib/band highlight
    wb_sec = [
        (z_waist - 0.046, 0.0, 0.0, 0.134 + ease * 0.5, 0.090 + ease * 0.5, 0.012, 0.006),
        (z_waist + 0.003, 0.0, 0.0, 0.130 + ease * 0.4, 0.087 + ease * 0.4, 0.010, 0.005),
    ]
    wb = create_loft_mesh(f"{name}_waistband", wb_sec, cuff_mat if cuff_mat else mat, segs=56, subdiv=1, solidify=0.0022)
    assign_weights(wb, pelvis_and_legs_weights)
    parts.append(wb)

    # 2. Separate sculpted Left & Right legs (z = z_hem .. 0.865) overlapping cleanly into pelvis!
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        leg_sec = []
        n_l = 16
        for i in range(n_l):
            t = i / (n_l - 1)  # 0 at hem, 1 at upper hip
            zc = z_hem + t * (0.865 - z_hem)
            cx = sx * (0.086 + 0.002 * smoothstep(0.46, 0.865, zc))
            cy = 0.010 * smoothstep(0.46, 0.08, zc) - 0.004 * smoothstep(0.08, 0.46, zc) * smoothstep(0.865, 0.46, zc)

            if fit == "leggings":
                if zc > 0.46:
                    k = smoothstep(0.46, 0.865, zc)
                    rx = 0.056 + 0.029 * k
                    ry = 0.058 + 0.036 * k
                else:
                    k = smoothstep(z_hem, 0.46, zc)
                    calf = math.sin(smoothstep(0.14, 0.44, zc) * math.pi) * 0.009
                    rx = 0.040 + 0.016 * k + calf * 0.65
                    ry = 0.042 + 0.016 * k + calf
            elif fit == "yoga_flare":
                if zc > 0.46:
                    k = smoothstep(0.46, 0.865, zc)
                    rx = 0.057 + 0.029 * k
                    ry = 0.059 + 0.036 * k
                else:
                    fl = smoothstep(0.46, z_hem, zc) ** 1.35
                    rx = 0.056 + flare_amp * fl
                    ry = 0.058 + (flare_amp + 0.008) * fl
            else:
                if zc > 0.46:
                    k = smoothstep(0.46, 0.865, zc)
                    rx = 0.070 + 0.026 * k
                    ry = 0.072 + 0.033 * k
                else:
                    k = smoothstep(z_hem, 0.46, zc)
                    rx = 0.047 + 0.023 * k
                    ry = 0.049 + 0.023 * k
            leg_sec.append((zc, cx, cy, rx, ry, 0.012 * smoothstep(0.68, 0.865, zc), 0.004))

        def sculpt_flare(x, y, z, ca, sa, ang, vn):
            if flare_amp > 0.0 and z < 0.44:
                ft = smoothstep(0.44, z_hem, z)
                wave = math.sin(ang * 5.0 + sx * 0.5) * 0.007 * ft
                return (x + ca * wave, y + sa * wave, z)
            return (x, y, z)

        leg = create_loft_mesh(f"{name}_leg_{tag}", leg_sec, mat, segs=40, subdiv=1, sculpt_fn=sculpt_flare, solidify=0.0018)
        assign_weights(leg, make_leg_weights(sx))
        parts.append(leg)

        # Elastic ribbed ankle cuffs for track pants
        if fit == "tapered":
            cuff_sec = [
                (z_hem - 0.022, sx * 0.086, 0.009, 0.041, 0.043, 0.0, 0.0),
                (z_hem + 0.016, sx * 0.086, 0.008, 0.045, 0.047, 0.0, 0.0),
            ]
            cf = create_loft_mesh(f"{name}_anklecuff_{tag}", cuff_sec, cuff_mat if cuff_mat else mat, segs=32, subdiv=1, solidify=0.0026)
            assign_weights(cf, make_leg_weights(sx))
            parts.append(cf)

        # Dual crisp white vertical side stripes along outer leg seam!
        if dual_white_stripes:
            for y_off, st_tag in ((-0.0085, "F"), (0.0085, "B")):
                spts = []
                for i in range(14):
                    t = i / 13.0
                    zc = (z_waist - 0.02) - t * ((z_waist - 0.02) - (z_hem + 0.018))
                    if zc > 0.80:
                        px = sx * (0.146 + 0.024 * smoothstep(z_waist, 0.80, zc))
                        py = y_off
                    elif zc > 0.46:
                        k = smoothstep(0.46, 0.80, zc)
                        px = sx * (0.158 + 0.022 * k)
                        py = y_off
                    else:
                        k = smoothstep(z_hem, 0.46, zc)
                        px = sx * (0.135 + 0.023 * k)
                        py = 0.008 * (1.0 - k) + y_off
                    spts.append(((px, py, zc), 0.0046, 0.0022))
                st = create_tube_along_points(f"{name}_stripe_{tag}_{st_tag}", spts, MAT_WHITE_TRIM, segs=6, cap_start=True, cap_end=True, subdiv=0)
                assign_weights(st, make_leg_weights(sx))
                parts.append(st)

    return parts


# ============================================================
# 3. BUILD ALL 6 BATCH 21 SPORTS & ACTIVEWEAR OUTFITS
# ============================================================

# ------------------------------------------------------------
# OUTFIT 21-01: Sports T-shirt and Track Pants
# ------------------------------------------------------------
def build_21_01_tshirt_trackpants():
    name = "sports_21_01_tshirt_trackpants"
    parts = []

    # 1. Fitted Navy Short-Sleeve Athletic Crew-Neck T-shirt (z = 0.895..1.355)
    tee_sec = [
        (0.895, 0.0, 0.002, 0.160, 0.104, 0.018, 0.010),
        (0.960, 0.0, 0.001, 0.144, 0.095, 0.012, 0.008),
        (1.035, 0.0, 0.0,   0.136, 0.090, 0.010, 0.008),
        (1.115, 0.0, 0.0,   0.146, 0.096, 0.010, 0.012),
        (1.195, 0.0, 0.0,   0.158, 0.102, 0.010, 0.016),
        (1.275, 0.0, 0.0,   0.162, 0.096, 0.008, 0.008),
        (1.335, 0.0, 0.002, 0.148, 0.078, 0.004, 0.004),
        (1.356, 0.0, 0.004, 0.076, 0.068, 0.002, 0.002),
    ]

    def sculpt_tee(x, y, z, ca, sa, ang, vn):
        y += bust_offset(x, z, sa, amp=0.044)
        # Clean crew-neck curve in front
        if z > 1.320 and sa < 0.0:
            z -= 0.028 * ((-sa) ** 1.4) * smoothstep(1.320, 1.356, z)
        return (x, y, z)

    tee = create_loft_mesh(f"{name}_tee", tee_sec, MAT_01_NAVY, segs=72, subdiv=1, sculpt_fn=sculpt_tee, solidify=0.0024)
    assign_weights(tee, torso_weights)
    parts.append(tee)

    # Ribbed crew-neck collar band
    col_sec = [
        (1.336, 0.0, 0.003, 0.082, 0.074, 0.002, 0.002),
        (1.358, 0.0, 0.004, 0.074, 0.066, 0.002, 0.002),
    ]
    collar = create_loft_mesh(
        f"{name}_collar", col_sec, MAT_01_NAVY, segs=48, subdiv=1,
        sculpt_fn=lambda x, y, z, ca, sa, ang, vn: (x, y, z - 0.026 * (max(0.0, -sa) ** 1.4)),
        solidify=0.0028,
    )
    assign_weights(collar, torso_weights)
    parts.append(collar)

    # Short athletic sleeves (shoulder down to mid-bicep z=1.185)
    for sx in (1.0, -1.0):
        parts.extend(build_arm_sleeve(name, sx, 1.185, MAT_01_NAVY, rad_scale=1.08))

    # Crisp white athletic raglan/princess piping lines (front & back, matching reference 21-01!)
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        # Front curved piping from shoulder down princess seam to hem
        f_pts = [
            ((sx * 0.132, -0.048, 1.322), 0.0024, 0.0020),
            ((sx * 0.146, -0.068, 1.245), 0.0024, 0.0020),
            ((sx * 0.136, -0.074, 1.155), 0.0024, 0.0020),
            ((sx * 0.126, -0.064, 1.045), 0.0024, 0.0020),
            ((sx * 0.142, -0.068, 0.905), 0.0024, 0.0020),
        ]
        fp = create_tube_along_points(f"{name}_fpipe_{tag}", f_pts, MAT_WHITE_TRIM, segs=6, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(fp, torso_weights)
        parts.append(fp)

        # Back curved piping from shoulder over shoulder blade
        b_pts = [
            ((sx * 0.132, 0.056, 1.320), 0.0024, 0.0020),
            ((sx * 0.150, 0.074, 1.245), 0.0024, 0.0020),
            ((sx * 0.138, 0.072, 1.150), 0.0024, 0.0020),
            ((sx * 0.128, 0.066, 1.045), 0.0024, 0.0020),
            ((sx * 0.142, 0.072, 0.905), 0.0024, 0.0020),
        ]
        bp = create_tube_along_points(f"{name}_bpipe_{tag}", b_pts, MAT_WHITE_TRIM, segs=6, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(bp, torso_weights)
        parts.append(bp)

    add_chest_logo(parts, name, x_pos=0.060, y_pos=-0.118, z_pos=1.242, mat=MAT_WHITE_TRIM)

    # 2. Matte Black Tapered Track Pants with Dual White Outer Stripes & Elastic Ankle Cuffs
    parts.extend(
        build_pants_pair(
            f"{name}_pants",
            MAT_01_BLACK,
            z_waist=0.935,
            z_hem=0.118,
            fit="tapered",
            cuff_mat=MAT_01_BLACK,
            dual_white_stripes=True,
        )
    )

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# OUTFIT 21-02: Leggings and Athletic Top (Mauve Racerback + High-Waisted Contour Leggings)
# ------------------------------------------------------------
def build_21_02_leggings_top():
    name = "sports_21_02_leggings_top"
    parts = []

    # 1. Mauve/Dusty-Rose Racerback Sports Bra (z = 1.072..1.350)
    bra_sec = [
        (1.072, 0.0, 0.0, 0.132, 0.088, 0.008, 0.006),
        (1.112, 0.0, 0.0, 0.135, 0.090, 0.008, 0.010),
        (1.168, 0.0, 0.0, 0.148, 0.096, 0.008, 0.016),
        (1.225, 0.0, 0.0, 0.148, 0.094, 0.008, 0.012),
        (1.270, 0.0, 0.0, 0.138, 0.086, 0.006, 0.005),
    ]

    def sculpt_bra(x, y, z, ca, sa, ang, vn):
        y += bust_offset(x, z, sa, amp=0.048)
        # Scoop front neckline & athletic racerback dip on upper back
        if z > 1.21:
            t = smoothstep(1.21, 1.270, z)
            if sa < 0.0:
                # Front scoop neckline dips in center
                center = max(0.0, 1.0 - abs(x) / 0.095)
                z -= 0.032 * center * t
            else:
                # Back racerback narrows toward center spine (cutouts over shoulder blades!)
                blade = smoothstep(0.035, 0.105, abs(x)) * smoothstep(0.145, 0.105, abs(x))
                z -= 0.055 * blade * t
        return (x, y, z)

    bra = create_loft_mesh(f"{name}_bra", bra_sec, MAT_02_MAUVE_BRA, segs=72, subdiv=1, sculpt_fn=sculpt_bra, solidify=0.0024)
    assign_weights(bra, torso_weights)
    parts.append(bra)

    # Wide supportive elastic underbust band
    ub_sec = [
        (1.070, 0.0, 0.0, 0.134, 0.090, 0.008, 0.006),
        (1.114, 0.0, 0.0, 0.136, 0.092, 0.008, 0.008),
    ]
    ub = create_loft_mesh(f"{name}_underbust", ub_sec, MAT_02_MAUVE_BRA, segs=56, subdiv=1, solidify=0.0028)
    assign_weights(ub, torso_weights)
    parts.append(ub)

    # Sculpted Y-shaped Racerback Straps (front shoulder -> over trapezius -> converge at center back spine!)
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        spts = [
            ((sx * 0.084, -0.098, 1.235), 0.017, 0.0045),
            ((sx * 0.088, -0.068, 1.312), 0.017, 0.0045),
            ((sx * 0.082,  0.002, 1.352), 0.017, 0.0045),
            ((sx * 0.062,  0.064, 1.310), 0.016, 0.0045),
            ((sx * 0.028,  0.092, 1.242), 0.018, 0.0045),
            ((sx * 0.016,  0.096, 1.175), 0.022, 0.0045),
        ]
        st = create_tube_along_points(f"{name}_racerstrap_{tag}", spts, MAT_02_MAUVE_BRA, segs=12, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(st, torso_weights)
        parts.append(st)

    add_chest_logo(parts, name, x_pos=0.056, y_pos=-0.126, z_pos=1.202, mat=MAT_WHITE_TRIM)

    # 2. High-Waisted Mauve Contour Compression Leggings (z = 0.105..0.985)
    parts.extend(
        build_pants_pair(
            f"{name}_leggings",
            MAT_02_MAUVE_LEG,
            z_waist=0.985,
            z_hem=0.105,
            fit="leggings",
            cuff_mat=MAT_02_MAUVE_BRA,
            dual_white_stripes=False,
        )
    )

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# OUTFIT 21-03: Yoga Outfit (Sage Wrap-Front Cross-Back Bra + Flared Yoga Pants)
# ------------------------------------------------------------
def build_21_03_yoga_outfit():
    name = "sports_21_03_yoga_outfit"
    parts = []

    # 1. Sage-Green Wrap-Front Surplice Yoga Sports Bra (z = 1.072..1.350)
    bra_sec = [
        (1.072, 0.0, 0.0, 0.132, 0.088, 0.008, 0.006),
        (1.112, 0.0, 0.0, 0.135, 0.090, 0.008, 0.010),
        (1.168, 0.0, 0.0, 0.148, 0.096, 0.008, 0.016),
        (1.225, 0.0, 0.0, 0.146, 0.094, 0.008, 0.011),
        (1.262, 0.0, 0.0, 0.136, 0.086, 0.006, 0.004),
    ]

    def sculpt_yoga_bra(x, y, z, ca, sa, ang, vn):
        y += bust_offset(x, z, sa, amp=0.047)
        if z > 1.155:
            t = smoothstep(1.155, 1.262, z)
            if sa < 0.0:
                # Deep surplice V-neck dip at center chest
                v_dip = max(0.0, 1.0 - abs(x) / 0.088)
                z -= 0.072 * v_dip * t
            else:
                # Low open yoga back band so the X-cross straps shine clearly!
                z -= 0.095 * (sa ** 1.1) * t
        return (x, y, z)

    bra = create_loft_mesh(f"{name}_bra", bra_sec, MAT_03_SAGE, segs=72, subdiv=1, sculpt_fn=sculpt_yoga_bra, solidify=0.0024)
    assign_weights(bra, torso_weights)
    parts.append(bra)

    # Soft wide elastic underbust band
    ub_sec = [
        (1.070, 0.0, 0.0, 0.134, 0.090, 0.008, 0.006),
        (1.116, 0.0, 0.0, 0.136, 0.092, 0.008, 0.008),
    ]
    ub = create_loft_mesh(f"{name}_underbust", ub_sec, MAT_03_SAGE, segs=56, subdiv=1, solidify=0.0028)
    assign_weights(ub, torso_weights)
    parts.append(ub)

    # Overlapping surplice wrap-front V-fold bands across chest
    for sx, tag, y_bump in ((1.0, "L", -0.002), (-1.0, "R", -0.0045)):
        wpts = [
            ((sx * 0.084, -0.082 + y_bump, 1.275), 0.022, 0.0045),
            ((sx * 0.056, -0.128 + y_bump, 1.205), 0.024, 0.0045),
            ((sx * 0.006, -0.118 + y_bump, 1.148), 0.024, 0.0045),
            ((-sx * 0.042, -0.098 + y_bump, 1.116), 0.020, 0.0045),
        ]
        wp = create_tube_along_points(f"{name}_wrap_{tag}", wpts, MAT_03_SAGE, segs=10, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(wp, torso_weights)
        parts.append(wp)

    # Signature Crisscross X-Back Yoga Straps (left shoulder -> right back band & right shoulder -> left back band!)
    for sx, tag, y_off in ((1.0, "L", 0.0), (-1.0, "R", 0.0045)):
        xpts = [
            ((sx * 0.084, -0.072, 1.298), 0.015, 0.004),
            ((sx * 0.082,  0.004, 1.350), 0.015, 0.004),
            ((sx * 0.068,  0.068, 1.312), 0.015, 0.004),
            ((sx * 0.012,  0.098 + y_off, 1.228), 0.015, 0.004),
            ((-sx * 0.048, 0.096 + y_off, 1.162), 0.015, 0.004),
            ((-sx * 0.092, 0.082 + y_off, 1.106), 0.015, 0.004),
        ]
        xs = create_tube_along_points(f"{name}_xstrap_{tag}", xpts, MAT_03_SAGE, segs=10, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(xs, torso_weights)
        parts.append(xs)

    # 2. High-Waisted Flared Bootcut Yoga Pants (floor-skimming hem z=0.018, barefoot!)
    parts.extend(
        build_pants_pair(
            f"{name}_yogapants",
            MAT_03_SAGE,
            z_waist=0.990,
            z_hem=0.018,
            fit="yoga_flare",
            cuff_mat=MAT_03_SAGE,
            dual_white_stripes=False,
            flare_amp=0.056,
        )
    )

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# OUTFIT 21-04: Full Tracksuit (Lavender Zip-Up Jacket + Cuffed Track Pants)
# ------------------------------------------------------------
def build_21_04_full_tracksuit():
    name = "sports_21_04_full_tracksuit"
    parts = []

    # 1. Lavender Zip-Up Athletic Track Jacket (layered clearly over pants waistband, z = 0.895..1.358)
    jk_sec = [
        (0.895, 0.0, 0.002, 0.168, 0.114, 0.020, 0.012),
        (0.945, 0.0, 0.001, 0.160, 0.108, 0.016, 0.012),
        (1.035, 0.0, 0.0,   0.152, 0.104, 0.014, 0.012),
        (1.125, 0.0, 0.0,   0.162, 0.110, 0.014, 0.015),
        (1.205, 0.0, 0.0,   0.172, 0.114, 0.014, 0.018),
        (1.285, 0.0, 0.0,   0.174, 0.106, 0.012, 0.010),
        (1.342, 0.0, 0.002, 0.154, 0.086, 0.006, 0.006),
        (1.358, 0.0, 0.004, 0.080, 0.072, 0.004, 0.004),
    ]

    def sculpt_jacket(x, y, z, ca, sa, ang, vn):
        y += bust_offset(x, z, sa, amp=0.036)
        return (x, y, z)

    jacket = create_loft_mesh(f"{name}_jacket", jk_sec, MAT_04_LAV, segs=72, subdiv=1, sculpt_fn=sculpt_jacket, solidify=0.0032)
    assign_weights(jacket, torso_weights)
    parts.append(jacket)

    # Standing athletic funnel/mock zip collar (z = 1.348..1.404)
    col_sec = [
        (1.348, 0.0, 0.004, 0.082, 0.074, 0.004, 0.004),
        (1.378, 0.0, 0.004, 0.078, 0.072, 0.003, 0.003),
        (1.404, 0.0, 0.004, 0.076, 0.070, 0.002, 0.002),
    ]
    collar = create_loft_mesh(f"{name}_collar", col_sec, MAT_04_LAV_RIB, segs=48, subdiv=1, solidify=0.0036)
    assign_weights(collar, torso_weights)
    parts.append(collar)

    # Ribbed elastic jacket bottom hem band (z = 0.892..0.938)
    hem_sec = [
        (0.892, 0.0, 0.002, 0.166, 0.114, 0.020, 0.012),
        (0.938, 0.0, 0.001, 0.163, 0.112, 0.018, 0.012),
    ]
    jhem = create_loft_mesh(f"{name}_jacket_hem", hem_sec, MAT_04_LAV_RIB, segs=56, subdiv=1, solidify=0.0034)
    assign_weights(jhem, torso_weights)
    parts.append(jhem)

    # Full-length Center-Front Zipper Track + Metallic Puller Tab
    zpts = [
        ((0.0, -0.128, 0.896), 0.0042, 0.0028),
        ((0.0, -0.120, 1.035), 0.0042, 0.0028),
        ((0.0, -0.136, 1.195), 0.0042, 0.0028),
        ((0.0, -0.118, 1.300), 0.0042, 0.0028),
        ((0.0, -0.076, 1.396), 0.0042, 0.0028),
    ]
    zip_track = create_tube_along_points(f"{name}_zipper", zpts, MAT_04_ZIP, segs=8, cap_start=True, cap_end=True, subdiv=0)
    assign_weights(zip_track, torso_weights)
    parts.append(zip_track)

    puller = create_tube_along_points(
        f"{name}_zip_puller",
        [((0.0, -0.082, 1.388), 0.0045, 0.0025), ((0.0, -0.086, 1.364), 0.0055, 0.0025)],
        MAT_04_ZIP, segs=8, cap_start=True, cap_end=True, subdiv=0,
    )
    assign_weights(puller, torso_weights)
    parts.append(puller)

    # Long sleeves with ribbed cuffs & broad white outer racing stripes!
    for sx in (1.0, -1.0):
        parts.extend(
            build_arm_sleeve(
                name, sx, 0.832, MAT_04_LAV, rad_scale=1.18,
                cuff_mat=MAT_04_LAV_RIB, white_stripe_mat=MAT_WHITE_TRIM,
            )
        )

    add_chest_logo(parts, name, x_pos=0.064, y_pos=-0.128, z_pos=1.245, mat=MAT_WHITE_TRIM)

    # 2. Matching Lavender Cuffed Track Pants with Dual White Outer Stripes
    parts.extend(
        build_pants_pair(
            f"{name}_pants",
            MAT_04_LAV,
            z_waist=0.925,
            z_hem=0.118,
            fit="tapered",
            cuff_mat=MAT_04_LAV_RIB,
            dual_white_stripes=True,
        )
    )

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# OUTFIT 21-05: Sports Shorts and Performance Top (Black Racerback Tank + Dolphin Shorts)
# ------------------------------------------------------------
def build_21_05_shorts_top():
    name = "sports_21_05_shorts_top"
    parts = []

    # 1. Charcoal-Black Breathable Racerback Performance Tank Top (z = 0.912..1.352)
    tank_sec = [
        (0.912, 0.0, 0.002, 0.156, 0.102, 0.016, 0.008),
        (0.980, 0.0, 0.001, 0.140, 0.092, 0.010, 0.008),
        (1.060, 0.0, 0.0,   0.136, 0.090, 0.008, 0.008),
        (1.140, 0.0, 0.0,   0.146, 0.096, 0.008, 0.014),
        (1.210, 0.0, 0.0,   0.152, 0.098, 0.008, 0.014),
        (1.268, 0.0, 0.0,   0.142, 0.088, 0.006, 0.006),
    ]

    def sculpt_tank(x, y, z, ca, sa, ang, vn):
        y += bust_offset(x, z, sa, amp=0.044)
        if z > 1.205:
            t = smoothstep(1.205, 1.268, z)
            if sa < 0.0:
                # Scoop athletic front neckline
                center = max(0.0, 1.0 - abs(x) / 0.092)
                z -= 0.040 * center * t
            else:
                # Deep racerback shoulder-blade cutouts
                blade = smoothstep(0.032, 0.105, abs(x)) * smoothstep(0.148, 0.105, abs(x))
                z -= 0.068 * blade * t
        return (x, y, z)

    tank = create_loft_mesh(f"{name}_tank", tank_sec, MAT_05_TANK, segs=72, subdiv=1, sculpt_fn=sculpt_tank, solidify=0.0022)
    assign_weights(tank, torso_weights)
    parts.append(tank)

    # Sculpted Racerback Straps converging cleanly at upper center spine
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        spts = [
            ((sx * 0.084, -0.095, 1.238), 0.016, 0.0042),
            ((sx * 0.088, -0.064, 1.312), 0.016, 0.0042),
            ((sx * 0.082,  0.002, 1.352), 0.016, 0.0042),
            ((sx * 0.060,  0.064, 1.312), 0.016, 0.0042),
            ((sx * 0.026,  0.092, 1.242), 0.018, 0.0042),
            ((sx * 0.014,  0.096, 1.185), 0.022, 0.0042),
        ]
        st = create_tube_along_points(f"{name}_racerstrap_{tag}", spts, MAT_05_TANK, segs=12, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(st, torso_weights)
        parts.append(st)

    add_chest_logo(parts, name, x_pos=0.056, y_pos=-0.122, z_pos=1.232, mat=MAT_WHITE_TRIM)

    # 2. Matte-Black Dolphin Running Shorts with Curved Side-Notch White Contrast Piping! (z = 0.680..0.946)
    pelvis_sec = [
        (0.775, 0.0, 0.006, 0.172, 0.114, 0.030, 0.008),
        (0.840, 0.0, 0.004, 0.168, 0.112, 0.034, 0.008),
        (0.900, 0.0, 0.002, 0.150, 0.100, 0.020, 0.008),
        (0.946, 0.0, 0.0,   0.136, 0.090, 0.012, 0.006),
    ]
    pelvis = create_loft_mesh(f"{name}_shorts_pelvis", pelvis_sec, MAT_05_SHORTS, segs=64, subdiv=1, solidify=0.0022)
    assign_weights(pelvis, pelvis_and_legs_weights)
    parts.append(pelvis)

    # Separate left & right dolphin short legs with curved outer side-notch & crisp white piping hem!
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        sh_sec = [
            (0.682, sx * 0.092, 0.002, 0.088, 0.094, 0.010, 0.006),
            (0.725, sx * 0.091, 0.003, 0.087, 0.093, 0.012, 0.006),
            (0.775, sx * 0.090, 0.004, 0.086, 0.092, 0.014, 0.006),
            (0.835, sx * 0.088, 0.004, 0.086, 0.092, 0.014, 0.006),
        ]

        def sculpt_dolphin(x, y, z, ca, sa, ang, vn):
            # Dolphin notch rises smoothly on the outer lateral edge (sx * ca > 0)
            if z < 0.765:
                outer = max(0.0, sx * ca) ** 2.0
                low = smoothstep(0.765, 0.682, z)
                z += 0.044 * outer * low
            return (x, y, z)

        sleg = create_loft_mesh(f"{name}_shortleg_{tag}", sh_sec, MAT_05_SHORTS, segs=44, subdiv=1, sculpt_fn=sculpt_dolphin, solidify=0.0022)
        assign_weights(sleg, make_leg_weights(sx))
        parts.append(sleg)

        # Crisp white contrast piping outlining the entire curved dolphin hem + side notch!
        p_pts = []
        n_p = 36
        for i in range(n_p + 1):
            ang = 2.0 * math.pi * (i / n_p)
            ca, sa = math.cos(ang), math.sin(ang)
            outer = max(0.0, sx * ca) ** 2.0
            px = sx * 0.092 + 0.090 * ca
            py = 0.002 + 0.096 * sa + (0.010 * (sa ** 1.4) if sa > 0 else -0.006 * ((-sa) ** 1.6))
            pz = 0.682 + 0.044 * outer
            p_pts.append(((px, py, pz), 0.0034, 0.0030))
        piping = create_tube_along_points(f"{name}_hem_pipe_{tag}", p_pts, MAT_WHITE_TRIM, segs=8, subdiv=0)
        assign_weights(piping, make_leg_weights(sx))
        parts.append(piping)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# OUTFIT 21-06: Tennis-Inspired Sports Outfit (White Collared Polo + Pleated Tennis Skirt + Wristbands)
# ------------------------------------------------------------
def build_21_06_tennis_outfit():
    name = "sports_21_06_tennis_outfit"
    parts = []

    # 1. Crisp White Sleeveless Collared Tennis Polo Top (z = 0.945..1.356)
    polo_sec = [
        (0.945, 0.0, 0.001, 0.136, 0.090, 0.010, 0.006),
        (1.020, 0.0, 0.0,   0.134, 0.089, 0.010, 0.008),
        (1.105, 0.0, 0.0,   0.144, 0.095, 0.010, 0.012),
        (1.195, 0.0, 0.0,   0.156, 0.100, 0.010, 0.016),
        (1.275, 0.0, 0.0,   0.146, 0.090, 0.008, 0.008),
        (1.335, 0.0, 0.002, 0.124, 0.074, 0.004, 0.004),
        (1.356, 0.0, 0.004, 0.078, 0.068, 0.002, 0.002),
    ]

    def sculpt_polo(x, y, z, ca, sa, ang, vn):
        y += bust_offset(x, z, sa, amp=0.044)
        # Subtle V-placket notch at front collar
        if z > 1.300 and sa < -0.5:
            notch = max(0.0, 1.0 - abs(x) / 0.024)
            z -= 0.052 * notch * smoothstep(1.300, 1.356, z)
        return (x, y, z)

    polo = create_loft_mesh(f"{name}_polo", polo_sec, MAT_06_POLO, segs=72, subdiv=1, sculpt_fn=sculpt_polo, solidify=0.0024)
    assign_weights(polo, torso_weights)
    parts.append(polo)

    # Structured Fold-Over Polo Collar (z = 1.342..1.398) + Fine Navy Collar Edge Piping!
    col_sec = [
        (1.350, 0.0, 0.004, 0.098, 0.088, 0.006, 0.006),  # folded outer collar lip
        (1.378, 0.0, 0.004, 0.084, 0.076, 0.004, 0.004),  # collar fold crest
        (1.396, 0.0, 0.004, 0.076, 0.068, 0.002, 0.002),  # inner neck stand
    ]

    def sculpt_collar(x, y, z, ca, sa, ang, vn):
        if sa < -0.35:
            # Open front V collar points
            v_open = max(0.0, 1.0 - abs(x) / 0.026)
            z -= 0.036 * v_open
        return (x, y, z)

    collar = create_loft_mesh(f"{name}_collar", col_sec, MAT_06_POLO, segs=56, subdiv=1, sculpt_fn=sculpt_collar, solidify=0.0030)
    assign_weights(collar, torso_weights)
    parts.append(collar)

    # Navy piping along outer collar edge
    cp_pts = []
    for i in range(28):
        ang = -math.pi * 0.42 + (1.84 * math.pi) * (i / 27.0)
        ca, sa = math.cos(ang), math.sin(ang)
        px = 0.100 * ca
        py = 0.004 + 0.090 * sa
        pz = 1.348 - (0.016 * max(0.0, -sa))
        cp_pts.append(((px, py, pz), 0.0022, 0.0020))
    cpipe = create_tube_along_points(f"{name}_collar_navy_pipe", cp_pts, MAT_06_NAVY_TRIM, segs=6, cap_start=True, cap_end=True, subdiv=0)
    assign_weights(cpipe, torso_weights)
    parts.append(cpipe)

    # Front placket trim + small navy athletic chest emblem
    placket = create_tube_along_points(
        f"{name}_placket",
        [((0.0, -0.092, 1.326), 0.009, 0.0026), ((0.0, -0.114, 1.258), 0.009, 0.0026)],
        MAT_06_POLO, segs=8, cap_start=True, cap_end=True, subdiv=0,
    )
    assign_weights(placket, torso_weights)
    parts.append(placket)
    add_chest_logo(parts, name, x_pos=0.058, y_pos=-0.122, z_pos=1.242, mat=MAT_06_NAVY_TRIM)

    # 2. Twin-Stripe Fitted Tennis Waistband (z = 0.922..0.976)
    wb_sec = [
        (0.922, 0.0, 0.002, 0.146, 0.098, 0.016, 0.008),
        (0.976, 0.0, 0.0,   0.138, 0.092, 0.012, 0.006),
    ]
    wb = create_loft_mesh(f"{name}_waistband", wb_sec, MAT_06_WB, segs=64, subdiv=1, solidify=0.0028)
    assign_weights(wb, pelvis_and_legs_weights)
    parts.append(wb)

    # 3. Crisp White Knife-Pleated Tennis Skirt with Twin Navy Hem Stripes (z = 0.560..0.928)
    sk_sec = []
    n_sk = 12
    for si in range(n_sk):
        t = si / (n_sk - 1)  # 0 at hem (0.560), 1 at waist (0.928)
        zc = 0.560 + t * (0.928 - 0.560)
        fl = (1.0 - t) ** 1.05
        rx = 0.146 + 0.148 * fl
        ry = 0.098 + 0.136 * fl
        sk_sec.append((zc, 0.0, 0.008 * fl, rx, ry, 0.026 * smoothstep(0.66, 0.88, zc) + 0.008, 0.008))

    def sculpt_tennis_pleats(x, y, z, ca, sa, ang, vn):
        st = smoothstep(0.920, 0.560, z)
        # Crisp 22-pleat tennis knife-pleat sawtooth-sine profile!
        pleat = (math.sin(ang * 22.0) * 0.72 + math.sin(ang * 44.0) * 0.28) * 0.0155 * (st ** 0.92)
        r_len = max(1e-5, math.hypot(x, y))
        return (x + (x / r_len) * pleat, y + (y / r_len) * pleat, z)

    skirt = create_loft_mesh(f"{name}_skirt", sk_sec, MAT_06_SKIRT, segs=132, subdiv=1, sculpt_fn=sculpt_tennis_pleats, solidify=0.0022)
    assign_weights(skirt, tennis_skirt_weights)
    parts.append(skirt)

    # Built-in white inner athletic compression shorts under tennis skirt (zero see-through during jumps/dance!)
    inner_sec = [
        (0.735, 0.0, 0.004, 0.156, 0.102, 0.024, 0.006),
        (0.840, 0.0, 0.003, 0.156, 0.102, 0.028, 0.006),
        (0.925, 0.0, 0.001, 0.140, 0.092, 0.014, 0.006),
    ]
    inner = create_loft_mesh(f"{name}_inner_shorts", inner_sec, MAT_06_POLO, segs=40, subdiv=0, solidify=0.0018)
    assign_weights(inner, pelvis_and_legs_weights)
    parts.append(inner)

    # 4. Matching White Terry-Cloth Athletic Wristbands with Navy Center Stripe on Both Wrists!
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        # Wrist sits along Forearm bone near z = 0.845..0.898
        wpts = [
            ((sx * 0.233, -0.006, 0.896), 0.033, 0.031),
            ((sx * 0.238, -0.008, 0.870), 0.032, 0.030),
            ((sx * 0.242, -0.010, 0.844), 0.031, 0.029),
        ]
        wb_arm = create_tube_along_points(f"{name}_wristband_{tag}", wpts, MAT_06_WRIST, segs=20, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(wb_arm, make_arm_weights(sx))
        parts.append(wb_arm)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# Build & export all 6 Batch 21 Sports & Activewear Outfits
o21_1 = build_21_01_tshirt_trackpants()
o21_2 = build_21_02_leggings_top()
o21_3 = build_21_03_yoga_outfit()
o21_4 = build_21_04_full_tracksuit()
o21_5 = build_21_05_shorts_top()
o21_6 = build_21_06_tennis_outfit()

bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format='GLB',
    export_lights=False,
    export_cameras=False,
    export_skins=True,
    export_def_bones=True,
    export_image_format='WEBP',
    export_image_quality=88,
)
print(f"Exported Batch 21 Sports & Activewear GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 4. RENDER STUDIO 3D THUMBNAIL ATLAS (3x2)
# ============================================================
OUTFIT_LIST = [
    ("sports_21_01_tshirt_trackpants", True),
    ("sports_21_02_leggings_top", True),
    ("sports_21_03_yoga_outfit", False),  # Barefoot yoga!
    ("sports_21_04_full_tracksuit", True),
    ("sports_21_05_shorts_top", True),
    ("sports_21_06_tennis_outfit", True),
]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 16
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.05
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 2
scene.cycles.transparent_max_bounces = 6
scene.cycles.use_denoising = False

TILE_W, TILE_H = 240, 320
scene.render.resolution_x = TILE_W
scene.render.resolution_y = TILE_H
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.exposure = -0.15

world = bpy.data.worlds.new("Batch21ThumbWorld")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.78, 0.76, 0.74, 1.0)
bg.inputs["Strength"].default_value = 0.72


def add_area(name, loc, rot_deg, energy, size, color):
    ld = bpy.data.lights.new(name, type='AREA')
    ld.energy = energy
    ld.size = size
    ld.color = color
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    lo.rotation_euler = Euler([math.radians(a) for a in rot_deg], 'XYZ')
    scene.collection.objects.link(lo)


add_area("Key", (2.1, -2.0, 2.2), (56, 0, 44), 118, 1.5, (1.0, 0.98, 0.95))
add_area("Fill", (-2.2, -1.6, 1.3), (72, 0, -52), 56, 2.2, (0.90, 0.94, 1.0))
add_area("Rim", (-0.4, 2.2, 1.8), (-60, 0, 180), 82, 1.8, (1.0, 0.94, 0.84))

cam_d = bpy.data.cameras.new("ThumbCam")
cam_d.lens = 52
cam_o = bpy.data.objects.new("ThumbCam", cam_d)
scene.collection.objects.link(cam_o)
scene.camera = cam_o
cam_o.location = Vector((0.24, -3.10, 0.90))
cam_o.rotation_euler = (Vector((0.0, 0.0, 0.84)) - cam_o.location).to_track_quat('-Z', 'Y').to_euler()

bpy.ops.import_scene.gltf(filepath=SISHNA_GLB)
keep_sishna = {
    "sishna_body", "sishna_eyes", "sishna_eyelashes", "sishna_eyelid_L", "sishna_eyelid_R",
    "hair_royal_bun",
}
sneaker_objs = []
for o in list(bpy.data.objects):
    if o.type == 'MESH':
        is_sneaker = o.name == "shoes_white_sneakers" or o.name.startswith("shoes_white_sneakers.")
        if is_sneaker:
            sneaker_objs.append(o)
        is_keep = any(o.name == k or o.name.startswith(k + ".") for k in keep_sishna) or is_sneaker
        o.hide_render = not is_keep
        o.hide_viewport = not is_keep

bpy.ops.import_scene.gltf(filepath=OUT_GLB)

outfit_objs = {}
for o in list(bpy.data.objects):
    if o.type == 'MESH':
        base_name = o.name.split(".")[0]
        if base_name.startswith("sports_21_"):
            outfit_objs[base_name] = o
            o.hide_render = True
            o.hide_viewport = True


def make_studio_card(fg_path):
    bg_card = Image.new("RGBA", (TILE_W, TILE_H), (26, 22, 46, 255))
    d = ImageDraw.Draw(bg_card)
    for y in range(TILE_H):
        t = y / TILE_H
        d.line([(0, y), (TILE_W, y)], fill=(int(42 * (1 - t) + 18 * t), int(32 * (1 - t) + 14 * t), int(68 * (1 - t) + 32 * t), 255))
    halo = Image.new("RGBA", (TILE_W, TILE_H), (0, 0, 0, 0))
    ImageDraw.Draw(halo).ellipse([24, 18, TILE_W - 24, TILE_H - 26], fill=(242, 196, 100, 56))
    bg_card.alpha_composite(halo.filter(ImageFilter.GaussianBlur(28)))
    bg_card.alpha_composite(Image.open(fg_path).convert("RGBA"))
    return bg_card


COLS, ROWS = 3, 2
atlas = Image.new("RGBA", (COLS * TILE_W, ROWS * TILE_H), (0, 0, 0, 0))
for idx, (sname, show_shoes) in enumerate(OUTFIT_LIST):
    for k, obj in outfit_objs.items():
        obj.hide_render = (k != sname)
        obj.hide_viewport = (k != sname)
    for so in sneaker_objs:
        so.hide_render = not show_shoes
        so.hide_viewport = not show_shoes
    out_tile = os.path.join(TMP_THUMBS, f"{sname}.png")
    scene.render.filepath = out_tile
    bpy.ops.render.render(write_still=True)
    atlas.paste(make_studio_card(out_tile), ((idx % COLS) * TILE_W, (idx // COLS) * TILE_H))

atlas.save(OUT_ATLAS)
print(f"Saved Batch 21 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")
