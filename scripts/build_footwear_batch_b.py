"""
Build Footwear Collection — Batch B: Modern & Western Footwear
(6 unique, wearable, skinned 3D footwear pairs with separate anatomically mirrored Left & Right models)
into assets/models/clothing/footwear_batch_b_modern.glb,
and render studio-lit 3D thumbnails into assets/ui/footwear_batch_b_thumbs.png.

Designs (matching reference collage):
  B01: Casual Sneakers   — Crisp white leather low-tops with blush-pink heel tabs, white laces & white cupsole
  B02: Running Shoes     — Charcoal knit/mesh athletic sneakers with pink-and-white EVA midsole & pink side swoosh
  B03: Ballet Flats      — Soft blush-pink leather ballerina flats with delicate front bow & tan rubber sole
  B04: High Heels        — Glossy blush-nude pointed-toe patent stiletto pumps with slender high heel & tan outsole
  B05: Block Heels       — Warm tan/camel open-toe block-heel sandals with front strap, buckled ankle strap & stacked block heel
  B06: Ankle Boots       — Sleek black leather ankle boots with metallic side zipper, rounded toe, lugged outsole & block heel
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/footwear_batch_b_tex"
TMP_THUMBS = "/tmp/footwear_batch_b_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/footwear_batch_b_modern.glb"
OUT_ATLAS = "/workspace/assets/ui/footwear_batch_b_thumbs.png"
SISHNA_GLB = "/workspace/assets/models/sishna.glb"

os.makedirs(TMP_TEX, exist_ok=True)
os.makedirs(TMP_THUMBS, exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(OUT_ATLAS), exist_ok=True)


# ============================================================
# 0. PROCEDURAL HIGH-RES PBR TEXTURE GENERATORS
# ============================================================
def value_noise_2d(h, w, scale_y, scale_x, seed=42):
    rng = np.random.default_rng(seed)
    gh = max(2, int(scale_y))
    gw = max(2, int(scale_x))
    grid = rng.random((gh, gw), dtype=np.float32)
    img = Image.fromarray((grid * 255).astype(np.uint8), mode="L").resize((w, h), Image.BICUBIC)
    return np.asarray(img, dtype=np.float32) / 255.0


def height_to_normal_png(height_arr, out_path, strength=1.20):
    gy, gx = np.gradient(height_arr)
    nx = -gx * strength
    ny = gy * strength
    nz = np.ones_like(height_arr)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    r = np.clip((nx / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    g = np.clip((ny / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    b = np.clip((nz / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    Image.fromarray(np.stack([r, g, b], axis=-1), mode="RGB").save(out_path)


def save_pbr_maps(
    key,
    img,
    detail_img,
    base_grain,
    metal_img=None,
    rough_base=0.45,
    detail_rough=0.35,
    normal_strength=1.10,
    tex_size=512,
):
    albedo_file = f"{key}_albedo.png"
    normal_file = f"{key}_normal.png"
    rough_file = f"{key}_rough.png"
    metal_file = f"{key}_metal.png" if metal_img is not None else None

    img.resize((tex_size, tex_size), Image.LANCZOS).save(os.path.join(TMP_TEX, albedo_file))
    d_arr = np.asarray(detail_img.resize((tex_size, tex_size), Image.BILINEAR), dtype=np.float32) / 255.0
    g_arr = np.asarray(
        Image.fromarray(np.clip(base_grain * 255.0, 0, 255).astype(np.uint8), mode="L").resize((tex_size, tex_size), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0

    h_comb = np.clip(g_arr * 0.35 + d_arr * 0.65, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    rough = np.clip(rough_base * (1.0 - d_arr * 0.45) + detail_rough * (d_arr * 0.45) + (0.5 - g_arr) * 0.06, 0.08, 0.92)
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))

    if metal_img is not None and metal_file is not None:
        metal_img.resize((tex_size, tex_size), Image.BILINEAR).save(os.path.join(TMP_TEX, metal_file))

    return albedo_file, normal_file, rough_file, metal_file


def make_leather_grain(h, w, seed=4001):
    n1 = value_noise_2d(h, w, 28, 28, seed=seed)
    n2 = value_noise_2d(h, w, 96, 96, seed=seed + 1)
    n3 = value_noise_2d(h, w, 220, 220, seed=seed + 2)
    return np.clip(n1 * 0.25 + n2 * 0.43 + n3 * 0.32, 0.0, 1.0)


# --- Texture 1: B01 Crisp White Sneaker Leather with Subtle Stitched Seams ---
def make_b01_white_leather_tex():
    W, H = 512, 512
    grain = make_leather_grain(H, W, seed=4101)
    r = 242.0 + (grain - 0.5) * 7.0
    g = 241.0 + (grain - 0.5) * 7.0
    b = 239.0 + (grain - 0.5) * 7.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 128)
    ed = ImageDraw.Draw(emb)

    seam_col = (212, 210, 208, 220)
    st_col = (252, 252, 252, 240)
    for y_line in (136, 368):
        d.line([(0, y_line), (W, y_line)], fill=seam_col, width=2)
        ed.line([(0, y_line), (W, y_line)], fill=82, width=2)
        for x in range(8, W, 18):
            d.line([(x, y_line - 6), (x + 9, y_line - 6)], fill=st_col, width=2)
            ed.line([(x, y_line - 6), (x + 9, y_line - 6)], fill=195, width=2)

    return save_pbr_maps("fw_b01_white_leather", img, emb, grain, None, rough_base=0.38, detail_rough=0.46, normal_strength=0.75)


# --- Texture 2: B01 White Rubber Cupsole with Circular Pivot Tread ---
def make_b01_white_sole_tex():
    W, H = 512, 512
    grain = value_noise_2d(H, W, 160, 160, seed=4121)
    r = 236.0 + (grain - 0.5) * 6.0
    g = 236.0 + (grain - 0.5) * 6.0
    b = 234.0 + (grain - 0.5) * 6.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 140)
    ed = ImageDraw.Draw(emb)

    groove = (210, 210, 208, 220)
    cx, cy = W // 2, int(H * 0.68)
    for rad in range(28, 150, 24):
        d.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], outline=groove, width=4)
        ed.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], outline=64, width=4)
    for y in range(28, int(H * 0.46), 24):
        d.line([(48, y), (W - 48, y)], fill=groove, width=4)
        ed.line([(48, y), (W - 48, y)], fill=64, width=4)

    return save_pbr_maps("fw_b01_white_sole", img, emb, grain, None, rough_base=0.62, detail_rough=0.70, normal_strength=1.15)


# --- Texture 3: B02 Deep Charcoal-Black Breathable Athletic Knit Mesh ---
def make_b02_charcoal_mesh_tex():
    W, H = 512, 512
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u1 = np.sin(xx * 0.62 + yy * 0.36)
    u2 = np.sin(xx * 0.62 - yy * 0.36)
    u3 = np.sin(yy * 0.72)
    weave = np.clip((u1 * u2 * 0.5 + 0.5) * 0.65 + (u3 * 0.5 + 0.5) * 0.35, 0.0, 1.0)
    micro = value_noise_2d(H, W, 180, 180, seed=4201) - 0.5
    grain = np.clip(weave * 0.78 + 0.22 + micro * 0.14, 0.0, 1.0)

    # Rich deep charcoal-black athletic mesh (matching reference!)
    r = 18.0 + grain * 24.0
    g = 17.0 + grain * 23.0
    b = 21.0 + grain * 26.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.fromarray(np.clip(grain * 255.0, 0, 255).astype(np.uint8), mode="L")
    return save_pbr_maps("fw_b02_charcoal_mesh", img, emb, grain, None, rough_base=0.82, detail_rough=0.70, normal_strength=1.60)


# --- Texture 4: B02 Black Athletic Rubber Outsole with Pink Flex Stripes ---
def make_b02_running_tread_tex():
    W, H = 512, 512
    grain = value_noise_2d(H, W, 160, 160, seed=4231)
    r = 18.0 + (grain - 0.5) * 6.0
    g = 18.0 + (grain - 0.5) * 6.0
    b = 20.0 + (grain - 0.5) * 6.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 165)
    ed = ImageDraw.Draw(emb)

    pink = (228, 62, 118, 245)
    dark = (10, 10, 12, 255)
    for y in (96, 184, 272, 360, 432):
        d.rectangle([32, y - 5, W - 32, y + 5], fill=pink if y in (184, 360) else dark)
        ed.rectangle([32, y - 5, W - 32, y + 5], fill=45)
    d.rectangle([W // 2 - 7, 48, W // 2 + 7, H - 48], fill=pink)
    ed.rectangle([W // 2 - 7, 48, W // 2 + 7, H - 48], fill=50)

    return save_pbr_maps("fw_b02_tread", img, emb, grain, None, rough_base=0.74, detail_rough=0.82, normal_strength=1.40)


# --- Texture 5: B03 Soft Blush-Pink Smooth Satin Calfskin Leather ---
def make_b03_blush_leather_tex():
    W, H = 512, 512
    grain = make_leather_grain(H, W, seed=4301)
    r = 228.0 + (grain - 0.5) * 10.0
    g = 166.0 + (grain - 0.5) * 9.0
    b = 152.0 + (grain - 0.5) * 8.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 128)
    return save_pbr_maps("fw_b03_blush_leather", img, emb, grain, None, rough_base=0.34, detail_rough=0.34, normal_strength=0.65)


# --- Texture 6: B05 Warm Camel-Tan Smooth Leather ---
def make_b05_tan_leather_tex():
    W, H = 512, 512
    grain = make_leather_grain(H, W, seed=4501)
    r = 186.0 + (grain - 0.5) * 15.0
    g = 124.0 + (grain - 0.5) * 12.0
    b = 72.0 + (grain - 0.5) * 9.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 128)
    ed = ImageDraw.Draw(emb)
    st_col = (214, 156, 98, 225)
    for y_st in (28, H - 28):
        for x in range(8, W, 18):
            d.line([(x, y_st), (x + 10, y_st)], fill=st_col, width=3)
            ed.line([(x, y_st), (x + 10, y_st)], fill=210, width=3)
    return save_pbr_maps("fw_b05_tan_leather", img, emb, grain, None, rough_base=0.38, detail_rough=0.36, normal_strength=0.95)


# --- Texture 7: B06 Sleek Jet-Black Smooth Calfskin Leather ---
def make_b06_black_leather_tex():
    W, H = 512, 512
    grain = make_leather_grain(H, W, seed=4601)
    crease = value_noise_2d(H, W, 18, 8, seed=4609)
    comb = np.clip(grain * 0.72 + crease * 0.28, 0.0, 1.0)
    r = 12.0 + comb * 11.0
    g = 12.0 + comb * 11.0
    b = 14.0 + comb * 12.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.fromarray(np.clip(comb * 255.0, 0, 255).astype(np.uint8), mode="L")
    return save_pbr_maps("fw_b06_black_leather", img, emb, comb, None, rough_base=0.28, detail_rough=0.34, normal_strength=0.90)


# --- Texture 8: B06 Black Lugged Rubber Outsole ---
def make_b06_lug_sole_tex():
    W, H = 512, 512
    grain = value_noise_2d(H, W, 150, 150, seed=4641)
    r = 12.0 + (grain - 0.5) * 5.0
    g = 12.0 + (grain - 0.5) * 5.0
    b = 13.0 + (grain - 0.5) * 5.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 80)
    ed = ImageDraw.Draw(emb)
    for cy in range(36, H - 24, 48):
        for cx in range(44, W - 24, 68):
            ed.rectangle([cx - 24, cy - 14, cx + 24, cy + 14], fill=225)
    return save_pbr_maps("fw_b06_lug_sole", img, emb, grain, None, rough_base=0.72, detail_rough=0.78, normal_strength=1.45)


# --- Texture 9: Shared Tan Outsole ---
def make_tan_outsole_tex():
    W, H = 512, 512
    grain = make_leather_grain(H, W, seed=4701)
    r = 158.0 + (grain - 0.5) * 14.0
    g = 112.0 + (grain - 0.5) * 11.0
    b = 74.0 + (grain - 0.5) * 9.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 128)
    ed = ImageDraw.Draw(emb)
    for y in range(16, H, 16):
        ed.line([(20, y), (W - 20, y)], fill=82, width=3)
    return save_pbr_maps("fw_b_tan_outsole", img, emb, grain, None, rough_base=0.58, detail_rough=0.64, normal_strength=1.10)


B01_LEATHER_MAPS = make_b01_white_leather_tex()
B01_SOLE_MAPS = make_b01_white_sole_tex()
B02_MESH_MAPS = make_b02_charcoal_mesh_tex()
B02_TREAD_MAPS = make_b02_running_tread_tex()
B03_BLUSH_MAPS = make_b03_blush_leather_tex()
B05_TAN_MAPS = make_b05_tan_leather_tex()
B06_BLACK_MAPS = make_b06_black_leather_tex()
B06_LUG_MAPS = make_b06_lug_sole_tex()
TAN_OUTSOLE_MAPS = make_tan_outsole_tex()


def load_packed_image(filename, colorspace="sRGB"):
    path = os.path.join(TMP_TEX, filename)
    img = bpy.data.images.load(path, check_existing=True)
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    img.pack()
    return img


def make_pbr_mat(
    name,
    base_color=(1.0, 1.0, 1.0),
    roughness=0.45,
    metallic=0.0,
    maps=None,
    uv_scale=(1.0, 1.0),
    normal_strength=0.95,
    coat=0.0,
    coat_rough=0.22,
    sheen=0.0,
    double_sided=True,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if coat > 0.0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
        if "Coat Roughness" in bsdf.inputs:
            bsdf.inputs["Coat Roughness"].default_value = coat_rough
    if sheen > 0.0 and "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = sheen

    if maps is not None:
        albedo_f, normal_f, rough_f, metal_f = maps
        tc = nt.nodes.new("ShaderNodeTexCoord")
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (uv_scale[0], uv_scale[1], 1.0)
        nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])

        if albedo_f:
            tn = nt.nodes.new("ShaderNodeTexImage")
            tn.image = load_packed_image(albedo_f, "sRGB")
            nt.links.new(mp.outputs["Vector"], tn.inputs["Vector"])
            nt.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])
        if rough_f:
            rn = nt.nodes.new("ShaderNodeTexImage")
            rn.image = load_packed_image(rough_f, "Non-Color")
            nt.links.new(mp.outputs["Vector"], rn.inputs["Vector"])
            nt.links.new(rn.outputs["Color"], bsdf.inputs["Roughness"])
        if metal_f:
            mn = nt.nodes.new("ShaderNodeTexImage")
            mn.image = load_packed_image(metal_f, "Non-Color")
            nt.links.new(mp.outputs["Vector"], mn.inputs["Vector"])
            nt.links.new(mn.outputs["Color"], bsdf.inputs["Metallic"])
        if normal_f:
            nn = nt.nodes.new("ShaderNodeTexImage")
            nn.image = load_packed_image(normal_f, "Non-Color")
            nm = nt.nodes.new("ShaderNodeNormalMap")
            nm.inputs["Strength"].default_value = normal_strength
            nt.links.new(mp.outputs["Vector"], nn.inputs["Vector"])
            nt.links.new(nn.outputs["Color"], nm.inputs["Color"])
            nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


# Materials for Batch B
MAT_B01_WHITE = make_pbr_mat("FwB01_WhiteLeather", maps=B01_LEATHER_MAPS, uv_scale=(1.2, 1.2), normal_strength=0.75, coat=0.12, coat_rough=0.32)
MAT_B01_BLUSH_TAB = make_pbr_mat("FwB01_BlushHeelTab", (0.83, 0.56, 0.54), roughness=0.40, coat=0.14, coat_rough=0.34)
MAT_B01_SOLE = make_pbr_mat("FwB01_WhiteSole", maps=B01_SOLE_MAPS, uv_scale=(1.0, 1.0), normal_strength=1.05)
MAT_B01_LACE = make_pbr_mat("FwB01_WhiteLace", (0.95, 0.95, 0.94), roughness=0.76, sheen=0.22)
MAT_B01_LINING = make_pbr_mat("FwB01_Lining", (0.88, 0.87, 0.86), roughness=0.82, sheen=0.18)

MAT_B02_MESH = make_pbr_mat("FwB02_CharcoalMesh", maps=B02_MESH_MAPS, uv_scale=(2.2, 2.2), normal_strength=1.40, sheen=0.20)
MAT_B02_OVERLAY = make_pbr_mat("FwB02_DarkOverlay", (0.06, 0.06, 0.075), roughness=0.50, coat=0.08, coat_rough=0.44)
MAT_B02_PINK = make_pbr_mat("FwB02_HotPinkAccent", (0.90, 0.16, 0.42), roughness=0.32, coat=0.20, coat_rough=0.26)
MAT_B02_EVA = make_pbr_mat("FwB02_WhiteEVA", (0.94, 0.94, 0.95), roughness=0.56)
MAT_B02_TREAD = make_pbr_mat("FwB02_BlackTread", maps=B02_TREAD_MAPS, uv_scale=(1.0, 1.0), normal_strength=1.25)
MAT_B02_LACE = make_pbr_mat("FwB02_DarkLace", (0.07, 0.07, 0.09), roughness=0.78, sheen=0.20)

MAT_B03_BLUSH = make_pbr_mat("FwB03_BlushLeather", maps=B03_BLUSH_MAPS, uv_scale=(1.0, 1.0), normal_strength=0.65, coat=0.20, coat_rough=0.28)
MAT_B03_BOW = make_pbr_mat("FwB03_BlushBow", (0.86, 0.56, 0.50), roughness=0.32, coat=0.22, coat_rough=0.26)
MAT_B03_LINING = make_pbr_mat("FwB03_BlushLining", (0.76, 0.54, 0.44), roughness=0.50)

MAT_B04_PATENT = make_pbr_mat("FwB04_PatentBlushNude", (0.83, 0.56, 0.46), roughness=0.09, coat=0.96, coat_rough=0.05)
MAT_B04_LINING = make_pbr_mat("FwB04_NudeLining", (0.74, 0.52, 0.42), roughness=0.46)
MAT_B04_TIP = make_pbr_mat("FwB04_HeelTip", (0.10, 0.09, 0.09), roughness=0.68)

MAT_B05_TAN = make_pbr_mat("FwB05_TanLeather", maps=B05_TAN_MAPS, uv_scale=(1.4, 1.0), normal_strength=0.90, coat=0.16, coat_rough=0.34)
MAT_B05_FOOTBED = make_pbr_mat("FwB05_TanFootbed", (0.70, 0.44, 0.24), roughness=0.48, coat=0.10, coat_rough=0.42)
MAT_B05_HEEL = make_pbr_mat("FwB05_TanBlockHeel", maps=B05_TAN_MAPS, uv_scale=(1.2, 1.2), normal_strength=0.85, coat=0.14, coat_rough=0.36)

MAT_B06_BLACK = make_pbr_mat("FwB06_BlackLeather", maps=B06_BLACK_MAPS, uv_scale=(1.4, 1.4), normal_strength=0.90, coat=0.30, coat_rough=0.20)
MAT_B06_LINING = make_pbr_mat("FwB06_BlackLining", (0.04, 0.04, 0.05), roughness=0.72)
MAT_B06_LUG = make_pbr_mat("FwB06_BlackLugSole", maps=B06_LUG_MAPS, uv_scale=(1.0, 1.0), normal_strength=1.35)
MAT_B06_ZIPPER = make_pbr_mat("FwB06_ZipperMetal", (0.68, 0.70, 0.74), roughness=0.20, metallic=0.94, coat=0.22, coat_rough=0.14)

MAT_TAN_OUTSOLE = make_pbr_mat("FwB_TanOutsole", maps=TAN_OUTSOLE_MAPS, uv_scale=(1.0, 1.0), normal_strength=1.05)
MAT_GOLD_HW = make_pbr_mat("FwB_GoldHardware", (0.88, 0.68, 0.22), roughness=0.18, metallic=0.92, coat=0.25, coat_rough=0.15)


# ============================================================
# 1. IMPORT SISHNA'S EXACT 33-BONE ARMATURE
# ============================================================
bpy.ops.import_scene.gltf(filepath=SISHNA_GLB)
arm_obj = None
for o in list(bpy.data.objects):
    if o.type == 'ARMATURE':
        arm_obj = o
    else:
        bpy.data.objects.remove(o, do_unlink=True)
assert arm_obj is not None, "SishnaRig armature not found in sishna.glb!"
arm_obj.name = "SishnaRig"


# ============================================================
# 2. ANATOMICAL SHOE-LAST & 3D GEOMETRY BUILDERS
# ============================================================
def shoe_outline_xy(ang, sx, y_back=0.047, y_front=-0.148, width_scale=1.0, pointed=False, sneaker=False):
    cx = sx * 0.086
    t = 0.5 - 0.5 * math.cos(ang)  # 0 at heel .. 1 at toe
    s = math.sin(ang)              # -1 medial .. +1 lateral

    if t < 0.35:
        u = t / 0.35
        w_med = (0.034 if sneaker else 0.0315) + 0.002 * u
        w_lat = (0.034 if sneaker else 0.0315) + 0.003 * u
    elif t < 0.72:
        u = (t - 0.35) / 0.37
        w_med = (0.036 if sneaker else 0.0335) - 0.002 * math.sin(u * math.pi) + 0.006 * u
        w_lat = (0.037 if sneaker else 0.0345) + 0.006 * u
    else:
        u = (t - 0.72) / 0.28
        if pointed:
            w_med = 0.039 * (1.0 - 0.56 * (u ** 1.10))
            w_lat = 0.040 * (1.0 - 0.56 * (u ** 1.10))
        elif sneaker:
            w_med = 0.042 * (1.0 - 0.14 * (u ** 1.25))
            w_lat = 0.043 * (1.0 - 0.14 * (u ** 1.25))
        else:
            w_med = 0.039 * (1.0 - 0.16 * (u ** 1.2))
            w_lat = 0.040 * (1.0 - 0.16 * (u ** 1.2))

    y_eff = y_back + (y_front - y_back) * t
    if pointed and t > 0.70:
        u_tip = (t - 0.70) / 0.30
        y_eff -= 0.012 * (u_tip ** 1.75)

    w = (w_lat if s >= 0 else w_med) * width_scale
    arch_shift = -sx * 0.0022 * math.sin(t * math.pi)
    x = cx + arch_shift + sx * s * w
    return x, y_eff, t


def shoe_half_widths_at_y(y, y_back=0.047, y_front=-0.148):
    t = max(0.0, min(1.0, (y_back - y) / max(1e-4, y_back - y_front)))
    ang = math.acos(max(-1.0, min(1.0, 1.0 - 2.0 * t)))
    if t < 0.35:
        w = 0.032 + 0.0025 * (t / 0.35)
        return (w * math.sin(ang), w * math.sin(ang))
    elif t < 0.72:
        u = (t - 0.35) / 0.37
        wm = (0.034 - 0.002 * math.sin(u * math.pi) + 0.006 * u) * math.sin(ang)
        wl = (0.035 + 0.006 * u) * math.sin(ang)
        return (wm, wl)
    else:
        u = (t - 0.72) / 0.28
        wm = 0.040 * (1.0 - 0.14 * (u ** 1.2)) * math.sin(ang)
        wl = 0.041 * (1.0 - 0.14 * (u ** 1.2)) * math.sin(ang)
        return (wm, wl)


def make_sole_slab(
    name,
    sx,
    mat_top,
    mat_side,
    mat_bot=None,
    y_back=0.047,
    y_front=-0.148,
    z_top_fn=None,
    z_bot_fn=None,
    width_scale=1.0,
    pointed=False,
    sneaker=False,
    bulge=0.020,
    n_arc=48,
):
    if mat_bot is None:
        mat_bot = mat_side
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    cx = sx * 0.086
    if z_top_fn is None:
        z_top_fn = lambda t: 0.0022
    if z_bot_fn is None:
        z_bot_fn = lambda t: -0.0065

    outline_pts = []
    for i in range(n_arc):
        ang = 2.0 * math.pi * i / n_arc
        x, y, t = shoe_outline_xy(ang, sx, y_back, y_front, width_scale, pointed=pointed, sneaker=sneaker)
        outline_pts.append((x, y, t, i / n_arc))

    top_ring, mid_ring, bot_ring = [], [], []
    for x, y, t, u in outline_pts:
        zt = z_top_fn(t)
        zb = z_bot_fn(t)
        zm = 0.5 * (zt + zb)
        top_ring.append(bm.verts.new((x, y, zt)))
        mid_ring.append(bm.verts.new((x + (x - cx) * bulge, y, zm)))
        bot_ring.append(bm.verts.new((x, y, zb)))

    for i in range(n_arc):
        ni = (i + 1) % n_arc
        u0, u1 = i / n_arc, (i + 1) / n_arc
        for r0, r1, v0, v1 in ((bot_ring, mid_ring, 0.0, 0.5), (mid_ring, top_ring, 0.5, 1.0)):
            f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            f.smooth = True
            f.material_index = 1
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)

    top_center_v = bm.verts.new((cx, 0.5 * (y_back + y_front), z_top_fn(0.5)))
    bot_center_v = bm.verts.new((cx, 0.5 * (y_back + y_front), z_bot_fn(0.5)))
    for i in range(n_arc):
        ni = (i + 1) % n_arc
        ft = bm.faces.new((top_ring[i], top_ring[ni], top_center_v))
        ft.smooth = True
        ft.material_index = 0
        for lp in ft.loops:
            vx, vy = lp.vert.co.x, lp.vert.co.y
            lp[uv_layer].uv = (0.5 + (vx - cx) / 0.10, (vy - y_front) / max(1e-4, y_back - y_front))

        fb = bm.faces.new((bot_ring[ni], bot_ring[i], bot_center_v))
        fb.smooth = True
        fb.material_index = 2
        for lp in fb.loops:
            vx, vy = lp.vert.co.x, lp.vert.co.y
            lp[uv_layer].uv = (0.5 + (vx - cx) / 0.10, (vy - y_front) / max(1e-4, y_back - y_front))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat_top)
    obj.data.materials.append(mat_side)
    obj.data.materials.append(mat_bot)
    return obj


def make_tube(name, pts_radii, mat, segs=12, cap=True):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rings = []
    n = len(pts_radii)
    for idx, (pt, rx, ry) in enumerate(pts_radii):
        p = Vector(pt)
        if idx == 0:
            tan = (Vector(pts_radii[1][0]) - p).normalized()
        elif idx == n - 1:
            tan = (p - Vector(pts_radii[-2][0])).normalized()
        else:
            tan = (Vector(pts_radii[idx + 1][0]) - Vector(pts_radii[idx - 1][0])).normalized()
        ref = Vector((0, 0, 1)) if abs(tan.z) < 0.85 else Vector((1, 0, 0))
        side = tan.cross(ref).normalized()
        up = side.cross(tan).normalized()
        ring = []
        for i in range(segs):
            ang = 2.0 * math.pi * i / segs
            ring.append(bm.verts.new(p + side * (math.cos(ang) * rx) + up * (math.sin(ang) * ry)))
        rings.append(ring)

    for si in range(n - 1):
        v0, v1 = si / max(1, n - 1), (si + 1) / max(1, n - 1)
        for i in range(segs):
            ni = (i + 1) % segs
            f = bm.faces.new((rings[si][i], rings[si][ni], rings[si + 1][ni], rings[si + 1][i]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (i / segs, v0)
            f.loops[1][uv_layer].uv = ((i + 1) / segs, v0)
            f.loops[2][uv_layer].uv = ((i + 1) / segs, v1)
            f.loops[3][uv_layer].uv = (i / segs, v1)
    if cap:
        bm.faces.new(list(reversed(rings[0]))).smooth = True
        bm.faces.new(rings[-1]).smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def make_strap_band(
    name,
    sx,
    mat,
    y_back_edge,
    y_front_edge,
    arch_height,
    thickness=0.0036,
    z_base=0.001,
    width_pad=0.0,
    n_u=24,
    n_v=6,
):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    cx = sx * 0.086
    outer_grid, inner_grid = [], []
    for iv in range(n_v + 1):
        vf = iv / n_v
        y = y_back_edge + (y_front_edge - y_back_edge) * vf
        wm, wl = shoe_half_widths_at_y(y)
        t_len = max(0.0, min(1.0, (0.047 - y) / 0.195))
        arch_shift = -sx * 0.0022 * math.sin(t_len * math.pi)
        o_row, i_row = [], []
        for iu in range(n_u + 1):
            uf = iu / n_u
            ang = math.pi * (1.0 - uf)
            ca, sa = math.cos(ang), math.sin(ang)
            w_side = wl if ca >= 0 else wm
            x = cx + arch_shift + sx * ca * (w_side + width_pad - 0.0014 * (1.0 - sa))
            z = z_base + (sa ** 0.78) * arch_height
            nx = sx * ca * 0.55
            nz = sa * 0.95 + 0.05
            nl = math.sqrt(nx * nx + nz * nz) + 1e-6
            nx /= nl
            nz /= nl
            o_row.append(bm.verts.new((x + nx * thickness, y, z + nz * thickness)))
            i_row.append(bm.verts.new((x, y, z)))
        outer_grid.append(o_row)
        inner_grid.append(i_row)

    for iv in range(n_v):
        v0, v1 = iv / n_v, (iv + 1) / n_v
        for iu in range(n_u):
            u0, u1 = iu / n_u, (iu + 1) / n_u
            fo = bm.faces.new((outer_grid[iv][iu], outer_grid[iv][iu + 1], outer_grid[iv + 1][iu + 1], outer_grid[iv + 1][iu]))
            fo.smooth = True
            fo.loops[0][uv_layer].uv = (u0, v0)
            fo.loops[1][uv_layer].uv = (u1, v0)
            fo.loops[2][uv_layer].uv = (u1, v1)
            fo.loops[3][uv_layer].uv = (u0, v1)

            fi = bm.faces.new((inner_grid[iv][iu + 1], inner_grid[iv][iu], inner_grid[iv + 1][iu], inner_grid[iv + 1][iu + 1]))
            fi.smooth = True
            fi.loops[0][uv_layer].uv = (u1, v0)
            fi.loops[1][uv_layer].uv = (u0, v0)
            fi.loops[2][uv_layer].uv = (u0, v1)
            fi.loops[3][uv_layer].uv = (u1, v1)

    for iu in range(n_u):
        bm.faces.new((inner_grid[0][iu], inner_grid[0][iu + 1], outer_grid[0][iu + 1], outer_grid[0][iu])).smooth = True
        bm.faces.new((outer_grid[n_v][iu], outer_grid[n_v][iu + 1], inner_grid[n_v][iu + 1], inner_grid[n_v][iu])).smooth = True

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def make_closed_upper(
    name,
    sx,
    mat_outer,
    mat_inner,
    mat_piping,
    mat_heel_patch=None,
    heel_patch_z_range=(0.042, 0.072),
    heel_patch_t_max=0.14,
    y_back=0.047,
    y_front=-0.148,
    pointed=False,
    sneaker=False,
    width_scale=1.01,
    vamp_y=-0.072,
    collar_z_heel=0.056,
    collar_z_side=0.036,
    collar_z_instep=None,
    toe_z=0.022,
    dome_amp=0.011,
    z_sole_top=0.002,
    thick=0.0030,
    add_piping=True,
    n_arc=48,
    n_rings=12,
):
    parts = []
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    cx = sx * 0.086
    outer_rings, inner_rings, collar_pts = [], [], []
    ring_meta = []  # store (t, z_o) for flush heel-patch material assignment

    for ir in range(n_rings + 1):
        vf = ir / n_rings
        o_ring, i_ring, m_ring = [], [], []
        for ia in range(n_arc):
            ang = 2.0 * math.pi * ia / n_arc
            x_base, y_base, t = shoe_outline_xy(ang, sx, y_back, y_front, width_scale=width_scale, pointed=pointed, sneaker=sneaker)
            arch_shift = -sx * 0.0022 * math.sin(t * math.pi)
            dx_base = x_base - (cx + arch_shift)

            heel_bell = 0.5 * (1.0 + math.cos(min(1.0, t / 0.34) * math.pi))
            toe_slope = max(0.0, (t - 0.54) / 0.46)
            z_col = collar_z_side + (collar_z_heel - collar_z_side) * heel_bell - (collar_z_side - toe_z) * (toe_slope ** 1.15)

            if collar_z_instep is not None and 0.26 <= t <= 0.68:
                u_in = (t - 0.26) / 0.42
                instep_bell = math.sin(u_in * math.pi)
                z_col += (collar_z_instep - collar_z_side) * instep_bell

            if y_base <= vamp_y:
                t_vamp = min(1.0, (vamp_y - y_base) / max(1e-4, vamp_y - y_front))
                inward = (vf ** 1.45) * (0.20 + 0.72 * (t_vamp ** 0.72))
                dome_lift = math.sin(vf * math.pi * 0.5) * (dome_amp * (1.0 - 0.58 * t_vamp))
                x_o = cx + arch_shift + dx_base * (1.0 - inward)
                y_o = y_base + (vamp_y - y_base) * (vf ** 2.2) * 0.14
                z_o = z_sole_top + (z_col - z_sole_top) * math.sin(vf * math.pi * 0.5) + dome_lift
            else:
                inward = (vf ** 1.50) * (0.14 if t < 0.22 else 0.10)
                x_o = cx + arch_shift + dx_base * (1.0 - inward)
                y_o = y_base - (0.004 * vf * heel_bell)
                z_o = z_sole_top + (z_col - z_sole_top) * vf

            dx_c = x_o - (cx + arch_shift)
            dy_c = y_o - (0.5 * (y_back + y_front))
            d_len = math.sqrt(dx_c * dx_c + dy_c * dy_c) + 1e-6
            x_i = x_o - (dx_c / d_len) * thick
            y_i = y_o - (dy_c / d_len) * (thick * 0.65)
            z_i = max(z_sole_top, z_o - (thick * 0.65 if y_base <= vamp_y and vf > 0.6 else 0.0))

            o_ring.append(bm.verts.new((x_o, y_o, z_o)))
            i_ring.append(bm.verts.new((x_i, y_i, z_i)))
            m_ring.append((t, z_o))
            if ir == n_rings:
                collar_pts.append((x_o, y_o, z_o, y_base <= vamp_y))
        outer_rings.append(o_ring)
        inner_rings.append(i_ring)
        ring_meta.append(m_ring)

    def assign_planar_uv(face):
        n = face.normal
        for lp in face.loops:
            co = lp.vert.co
            if abs(n.z) > 0.60:
                lp[uv_layer].uv = ((co.x - cx) * 10.5 + 0.5, co.y * 10.5 + 0.5)
            elif abs(n.x) > abs(n.y):
                lp[uv_layer].uv = (co.y * 10.5 + 0.5, co.z * 10.5 + 0.2)
            else:
                lp[uv_layer].uv = ((co.x - cx) * 10.5 + 0.5, co.z * 10.5 + 0.2)

    for ir in range(n_rings):
        for ia in range(n_arc):
            nia = (ia + 1) % n_arc
            fo = bm.faces.new((outer_rings[ir][ia], outer_rings[ir][nia], outer_rings[ir + 1][nia], outer_rings[ir + 1][ia]))
            fo.smooth = True
            t_avg = 0.5 * (ring_meta[ir][ia][0] + ring_meta[ir][nia][0])
            z_avg = 0.5 * (ring_meta[ir][ia][1] + ring_meta[ir + 1][ia][1])
            if (
                mat_heel_patch is not None
                and t_avg <= heel_patch_t_max
                and heel_patch_z_range[0] <= z_avg <= heel_patch_z_range[1]
            ):
                fo.material_index = 3
            else:
                fo.material_index = 0

            fi = bm.faces.new((inner_rings[ir][nia], inner_rings[ir][ia], inner_rings[ir + 1][ia], inner_rings[ir + 1][nia]))
            fi.smooth = True
            fi.material_index = 1

    top_o = outer_rings[n_rings]
    top_i = inner_rings[n_rings]
    for ia in range(n_arc):
        nia = (ia + 1) % n_arc
        fr = bm.faces.new((top_o[ia], top_o[nia], top_i[nia], top_i[ia]))
        fr.smooth = True
        fr.material_index = 2

    # Smooth low-profile domed toe box roof
    mid_ia = n_arc // 2
    max_k = 0
    for k in range(1, n_arc // 2):
        if collar_pts[(mid_ia - k) % n_arc][3] and collar_pts[(mid_ia + k) % n_arc][3]:
            max_k = k
        else:
            break
    if max_k >= 2:
        roof_o = [top_o[mid_ia]]
        roof_i = [top_i[mid_ia]]
        for k in range(1, max_k + 1):
            a = (mid_ia - k) % n_arc
            b = (mid_ia + k) % n_arc
            mo = (top_o[a].co + top_o[b].co) * 0.5
            mo.z += 0.0045 * math.sin((k / max(1, max_k)) * math.pi * 0.65)
            mi = Vector((mo.x, mo.y, mo.z - thick))
            roof_o.append(bm.verts.new(mo))
            roof_i.append(bm.verts.new(mi))
        for k in range(1, max_k + 1):
            a0 = (mid_ia - (k - 1)) % n_arc
            a1 = (mid_ia - k) % n_arc
            b0 = (mid_ia + (k - 1)) % n_arc
            b1 = (mid_ia + k) % n_arc
            for quad, m_idx in (
                ((top_o[a0], roof_o[k - 1], roof_o[k], top_o[a1]), 0),
                ((roof_o[k - 1], top_o[b0], top_o[b1], roof_o[k]), 0),
                ((roof_i[k - 1], top_i[a0], top_i[a1], roof_i[k]), 1),
                ((top_i[b0], roof_i[k - 1], roof_i[k], top_i[b1]), 1),
            ):
                uniq = []
                for v in quad:
                    if v not in uniq:
                        uniq.append(v)
                if len(uniq) >= 3:
                    f = bm.faces.new(uniq)
                    f.smooth = True
                    f.material_index = m_idx

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    for f in bm.faces:
        assign_planar_uv(f)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat_outer)
    obj.data.materials.append(mat_inner)
    obj.data.materials.append(mat_piping)
    if mat_heel_patch is not None:
        obj.data.materials.append(mat_heel_patch)
    parts.append(obj)

    if add_piping:
        throat_loop = []
        for ia in range(mid_ia + max_k, n_arc):
            throat_loop.append(collar_pts[ia][:3])
        for ia in range(0, mid_ia - max_k + 1):
            throat_loop.append(collar_pts[ia][:3])
        if max_k > 0:
            pa = Vector(collar_pts[(mid_ia - max_k) % n_arc][:3])
            pb = Vector(collar_pts[(mid_ia + max_k) % n_arc][:3])
            pm = (pa + pb) * 0.5
            pm.z += 0.0045
            throat_loop.append((pm.x, pm.y, pm.z))
            throat_loop.append(throat_loop[0])
        if len(throat_loop) >= 4:
            pipe_pts = [(p, 0.0020, 0.0020) for p in throat_loop]
            parts.append(make_tube(f"{name}_piping", pipe_pts, mat_piping, segs=8, cap=False))

    return parts


def add_sneaker_tongue_and_laces(
    parts,
    prefix,
    sx,
    mat_tongue,
    mat_tongue_trim,
    mat_lace,
    mat_eyestay,
    n_pairs=6,
    y_start=-0.098,
    y_end=-0.022,
    z_start=0.036,
    z_end=0.068,
    half_w_start=0.017,
    half_w_end=0.024,
):
    cx = sx * 0.086
    # Sculpted curved padded tongue sitting cleanly above the instep
    tongue_pts = []
    for k in range(10):
        u = k / 9.0
        ty = y_start + (y_end - y_start) * u + (0.010 if u > 0.72 else 0.0) * ((u - 0.72) / 0.28 if u > 0.72 else 0.0)
        tz = z_start - 0.002 + (z_end - z_start + 0.014) * u
        rx = 0.020 + 0.003 * math.sin(u * math.pi)
        ry = 0.0052
        tongue_pts.append(((cx, ty, tz), rx, ry))
    parts.append(make_tube(f"{prefix}_tongue", tongue_pts, mat_tongue, segs=12, cap=True))

    # Top tongue accent trim / label bar
    top_y = y_end + 0.009
    top_z = z_end + 0.014
    trim_pts = [
        ((cx - 0.014, top_y, top_z), 0.0030, 0.0026),
        ((cx, top_y + 0.001, top_z + 0.002), 0.0032, 0.0028),
        ((cx + 0.014, top_y, top_z), 0.0030, 0.0026),
    ]
    parts.append(make_tube(f"{prefix}_tongue_trim", trim_pts, mat_tongue_trim, segs=8, cap=True))

    # Raised eyestay flanking strips
    for side in (-1.0, 1.0):
        es_pts = []
        for k in range(8):
            u = k / 7.0
            ey = y_start + (y_end - y_start) * u
            ez = z_start + (z_end - z_start) * u + 0.002
            ex = cx + side * (half_w_start + (half_w_end - half_w_start) * u + 0.0025)
            es_pts.append(((ex, ey, ez), 0.0036, 0.0024))
        parts.append(make_tube(f"{prefix}_eyestay_{side}", es_pts, mat_eyestay, segs=8, cap=True))

    # Criss-crossing 3D flat laces clearly visible ON TOP of tongue!
    for i in range(n_pairs):
        u0 = i / max(1, n_pairs - 1)
        u1 = min(1.0, (i + 0.78) / max(1, n_pairs - 1))
        y0 = y_start + (y_end - y_start) * u0
        y1 = y_start + (y_end - y_start) * u1
        z0 = z_start + (z_end - z_start) * u0 + 0.0055
        z1 = z_start + (z_end - z_start) * u1 + 0.0055
        w0 = half_w_start + (half_w_end - half_w_start) * u0
        w1 = half_w_start + (half_w_end - half_w_start) * u1

        if i < n_pairs - 1:
            for s_dir in (-1.0, 1.0):
                p0 = (cx + s_dir * w0, y0, z0)
                pm = (cx, 0.5 * (y0 + y1), 0.5 * (z0 + z1) + 0.0032)
                p1 = (cx - s_dir * w1, y1, z1)
                parts.append(make_tube(f"{prefix}_lace_{i}_{s_dir}", [(p0, 0.0030, 0.0015), (pm, 0.0030, 0.0015), (p1, 0.0030, 0.0015)], mat_lace, segs=6, cap=True))
        else:
            p0 = (cx - w0, y0, z0)
            pm = (cx, y0, z0 + 0.0028)
            p1 = (cx + w0, y0, z0)
            parts.append(make_tube(f"{prefix}_lacetop", [(p0, 0.0030, 0.0015), (pm, 0.0030, 0.0015), (p1, 0.0030, 0.0015)], mat_lace, segs=6, cap=True))
            for side in (-1.0, 1.0):
                loop_pts = [
                    ((cx, y0, z0 + 0.0035), 0.0022, 0.0013),
                    ((cx + side * 0.013, y0 - 0.004, z0 + 0.008), 0.0024, 0.0013),
                    ((cx + side * 0.019, y0 + 0.002, z0 + 0.005), 0.0024, 0.0013),
                    ((cx + side * 0.008, y0 + 0.005, z0 + 0.0025), 0.0022, 0.0013),
                    ((cx, y0, z0 + 0.0035), 0.0022, 0.0013),
                ]
                parts.append(make_tube(f"{prefix}_bow_{side}", loop_pts, mat_lace, segs=6, cap=False))


def join_and_skin(parts, mesh_name, ankle_blend=False, blend_z0=0.068, blend_z1=0.118):
    for o in parts:
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = mesh_name

    vg_cache = {}
    for v in obj.data.vertices:
        side = "L" if v.co.x >= 0 else "R"
        if ankle_blend and v.co.z > blend_z0:
            t = max(0.0, min(1.0, (v.co.z - blend_z0) / max(1e-4, blend_z1 - blend_z0)))
            t = t * t * (3.0 - 2.0 * t)
            weights = {f"Foot_{side}": 1.0 - t, f"Shin_{side}": t}
        else:
            weights = {f"Foot_{side}": 1.0}
        for bname, w in weights.items():
            if w <= 1e-4:
                continue
            if bname not in vg_cache:
                vg_cache[bname] = obj.vertex_groups.new(name=bname)
            vg_cache[bname].add([v.index], w, 'REPLACE')

    obj.parent = arm_obj
    mod = obj.modifiers.new("Armature", 'ARMATURE')
    mod.object = arm_obj
    return obj


# ============================================================
# 3. BUILD ALL 6 MODERN & WESTERN FOOTWEAR PAIRS (BATCH B)
# ============================================================

# --- B01: CASUAL SNEAKERS (Crisp White Leather + Flush Blush-Pink Heel Tab + White Cupsole & Laces) ---
def build_b01_casual_sneakers():
    parts = []
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        # Sculpted flat white rubber cupsole
        parts.append(make_sole_slab(
            f"b01_sole_{sname}", sx, MAT_B01_LINING, MAT_B01_SOLE, MAT_B01_SOLE,
            y_back=0.050, y_front=-0.151,
            z_top_fn=lambda t: 0.0040,
            z_bot_fn=lambda t: -0.0165 + (0.0025 * max(0.0, (t - 0.82) / 0.18)),
            width_scale=1.05,
            sneaker=True,
            bulge=0.016,
        ))
        welt_pts = []
        for i in range(49):
            ang = 2.0 * math.pi * (i % 48) / 48
            wx, wy, _ = shoe_outline_xy(ang, sx, 0.050, -0.151, width_scale=1.055, sneaker=True)
            welt_pts.append(((wx, wy, 0.0035), 0.0018, 0.0015))
        parts.append(make_tube(f"b01_welt_{sname}", welt_pts, MAT_B01_SOLE, segs=6, cap=False))

        # Sleek low-top white leather sneaker upper with FLUSH blush-pink heel counter tab
        parts.extend(make_closed_upper(
            f"b01_upper_{sname}", sx,
            mat_outer=MAT_B01_WHITE,
            mat_inner=MAT_B01_LINING,
            mat_piping=MAT_B01_LINING,
            mat_heel_patch=MAT_B01_BLUSH_TAB,
            heel_patch_z_range=(0.036, 0.072),
            heel_patch_t_max=0.14,
            y_back=0.048, y_front=-0.149,
            sneaker=True,
            width_scale=1.02,
            vamp_y=-0.094,
            collar_z_heel=0.068,
            collar_z_side=0.046,
            collar_z_instep=0.068,
            toe_z=0.031,
            dome_amp=0.017,
            z_sole_top=0.0032,
            thick=0.0034,
            add_piping=True,
        ))

        # Padded white tongue + blush-pink top accent + 6-pair crisp white criss-cross laces
        add_sneaker_tongue_and_laces(
            parts, f"b01_{sname}", sx,
            mat_tongue=MAT_B01_WHITE,
            mat_tongue_trim=MAT_B01_BLUSH_TAB,
            mat_lace=MAT_B01_LACE,
            mat_eyestay=MAT_B01_WHITE,
            n_pairs=6,
            y_start=-0.094, y_end=-0.022,
            z_start=0.049, z_end=0.074,
            half_w_start=0.019, half_w_end=0.025,
        )

    return join_and_skin(parts, "footwear_b01_casual_sneakers", ankle_blend=False)


# --- B02: RUNNING SHOES (Deep Charcoal Mesh + Pink/White EVA Midsole + Dynamic Pink Swoosh) ---
def build_b02_running_shoes():
    parts = []
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        cx = sx * 0.086

        def eva_bot_z(t):
            if t < 0.35:
                return -0.0205
            elif t < 0.80:
                u = (t - 0.35) / 0.45
                return -0.0205 * (1.0 - u) + (-0.0115) * u
            else:
                u = (t - 0.80) / 0.20
                return -0.0115 + 0.0045 * (u ** 1.4)

        parts.append(make_sole_slab(
            f"b02_eva_{sname}", sx, MAT_B02_OVERLAY, MAT_B02_EVA, MAT_B02_EVA,
            y_back=0.052, y_front=-0.153,
            z_top_fn=lambda t: 0.0038,
            z_bot_fn=eva_bot_z,
            width_scale=1.06,
            sneaker=True,
            bulge=0.038,
        ))
        parts.append(make_sole_slab(
            f"b02_tread_{sname}", sx, MAT_B02_TREAD, MAT_B02_TREAD, MAT_B02_TREAD,
            y_back=0.050, y_front=-0.151,
            z_top_fn=eva_bot_z,
            z_bot_fn=lambda t: eva_bot_z(t) - 0.0036,
            width_scale=1.03,
            sneaker=True,
            bulge=0.015,
        ))

        # Sculpted Rose-Pink Athletic Midsole Accent Insert
        for side_s in (-1.0, 1.0):
            pk_pts = []
            for k in range(12):
                u = k / 11.0
                ang = (0.04 + u * 0.54) * math.pi * side_s
                if ang < 0:
                    ang += 2.0 * math.pi
                px, py, t = shoe_outline_xy(ang, sx, 0.052, -0.153, width_scale=1.078, sneaker=True)
                zb = eva_bot_z(t)
                pz = zb + 0.0062 + 0.0030 * math.sin(u * math.pi)
                pk_pts.append(((px, py, pz), 0.0022, 0.0040 * (0.65 + 0.35 * math.sin(u * math.pi))))
            parts.append(make_tube(f"b02_evapink_{sname}_{side_s}", pk_pts, MAT_B02_PINK, segs=8, cap=True))

        # Deep Charcoal Breathable Knit/Mesh Athletic Upper with flush dark heel stabilizer
        parts.extend(make_closed_upper(
            f"b02_upper_{sname}", sx,
            mat_outer=MAT_B02_MESH,
            mat_inner=MAT_B02_OVERLAY,
            mat_piping=MAT_B02_PINK,
            mat_heel_patch=MAT_B02_OVERLAY,
            heel_patch_z_range=(0.004, 0.038),
            heel_patch_t_max=0.20,
            y_back=0.048, y_front=-0.150,
            sneaker=True,
            width_scale=1.02,
            vamp_y=-0.094,
            collar_z_heel=0.070,
            collar_z_side=0.044,
            collar_z_instep=0.068,
            toe_z=0.030,
            dome_amp=0.017,
            z_sole_top=0.0032,
            thick=0.0034,
            add_piping=True,
        ))

        # Flush Dark Charcoal Synthetic Toe Bumper
        toe_pts = []
        for k in range(15):
            ang = math.pi * (0.78 + 0.44 * (k / 14.0))
            tx, ty, _ = shoe_outline_xy(ang, sx, 0.048, -0.150, width_scale=1.026, sneaker=True)
            toe_pts.append(((tx, ty, 0.0095), 0.0024, 0.0055))
        parts.append(make_tube(f"b02_toecap_{sname}", toe_pts, MAT_B02_OVERLAY, segs=8, cap=True))

        # Signature Rose-Pink Dynamic Side Swoosh / Wing Accent on both flanks
        for side_s in (1.0, -1.0):
            sw_pts = []
            coords = [
                (-0.088, 0.022, 0.0022),
                (-0.064, 0.016, 0.0038),
                (-0.036, 0.018, 0.0048),
                (-0.008, 0.027, 0.0042),
                ( 0.018, 0.041, 0.0030),
                ( 0.033, 0.050, 0.0018),
            ]
            for py, pz, r_sw in coords:
                wm, wl = shoe_half_widths_at_y(py, 0.048, -0.150)
                w_s = (wl if side_s > 0 else wm) * 1.07
                t_l = max(0.0, min(1.0, (0.048 - py) / 0.198))
                arch_shift = -sx * 0.0022 * math.sin(t_l * math.pi)
                px = cx + arch_shift + sx * side_s * (w_s - 0.0025 * (pz / 0.055))
                sw_pts.append(((px, py, pz), 0.0020, r_sw))
            parts.append(make_tube(f"b02_swoosh_{sname}_{side_s}", sw_pts, MAT_B02_PINK, segs=8, cap=True))

        # Dark charcoal mesh tongue + hot-pink badge + dark criss-cross laces
        add_sneaker_tongue_and_laces(
            parts, f"b02_{sname}", sx,
            mat_tongue=MAT_B02_MESH,
            mat_tongue_trim=MAT_B02_PINK,
            mat_lace=MAT_B02_LACE,
            mat_eyestay=MAT_B02_OVERLAY,
            n_pairs=5,
            y_start=-0.092, y_end=-0.022,
            z_start=0.049, z_end=0.074,
            half_w_start=0.019, half_w_end=0.025,
        )

    return join_and_skin(parts, "footwear_b02_running_shoes", ankle_blend=False)


# --- B03: BALLET FLATS (Soft Blush-Pink Leather + Prominent Delicate Front Bow + Tan Sole) ---
def build_b03_ballet_flats():
    parts = []
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        cx = sx * 0.086
        parts.append(make_sole_slab(
            f"b03_sole_{sname}", sx, MAT_B03_LINING, MAT_TAN_OUTSOLE, MAT_TAN_OUTSOLE,
            y_back=0.047, y_front=-0.148,
            z_top_fn=lambda t: 0.0022,
            z_bot_fn=lambda t: -0.0062 - (0.0030 if t < 0.26 else 0.0),
            width_scale=1.01,
        ))
        parts.extend(make_closed_upper(
            f"b03_upper_{sname}", sx,
            mat_outer=MAT_B03_BLUSH,
            mat_inner=MAT_B03_LINING,
            mat_piping=MAT_B03_BLUSH,
            y_back=0.046, y_front=-0.147,
            pointed=False,
            vamp_y=-0.078,
            collar_z_heel=0.052,
            collar_z_side=0.030,
            toe_z=0.021,
            dome_amp=0.011,
            add_piping=True,
        ))

        # Delicate 3D Blush-Pink Leather Bow perched prominently ON TOP of the front vamp throat + gold aglets
        bow_y = -0.082
        bow_z = 0.0415
        knot_pts = [
            ((cx, bow_y - 0.0045, bow_z - 0.0005), 0.0042, 0.0032),
            ((cx, bow_y + 0.0045, bow_z + 0.0012), 0.0042, 0.0032),
        ]
        parts.append(make_tube(f"b03_knot_{sname}", knot_pts, MAT_B03_BOW, segs=8, cap=True))

        for side in (-1.0, 1.0):
            loop_pts = [
                ((cx, bow_y, bow_z + 0.001), 0.0030, 0.0016),
                ((cx + side * 0.012, bow_y - 0.003, bow_z + 0.0055), 0.0042, 0.0016),
                ((cx + side * 0.021, bow_y + 0.002, bow_z + 0.0022), 0.0042, 0.0016),
                ((cx + side * 0.010, bow_y + 0.005, bow_z - 0.0010), 0.0034, 0.0015),
                ((cx, bow_y, bow_z + 0.001), 0.0030, 0.0016),
            ]
            parts.append(make_tube(f"b03_bowloop_{sname}_{side}", loop_pts, MAT_B03_BOW, segs=8, cap=False))

            tail_pts = [
                ((cx + side * 0.002, bow_y - 0.002, bow_z + 0.0005), 0.0028, 0.0014),
                ((cx + side * 0.010, bow_y - 0.012, bow_z - 0.0022), 0.0028, 0.0014),
                ((cx + side * 0.016, bow_y - 0.021, bow_z - 0.0055), 0.0026, 0.0013),
            ]
            parts.append(make_tube(f"b03_bowtail_{sname}_{side}", tail_pts, MAT_B03_BOW, segs=8, cap=True))

            ag_pts = [
                ((cx + side * 0.0155, bow_y - 0.0205, bow_z - 0.0053), 0.0028, 0.0015),
                ((cx + side * 0.0185, bow_y - 0.0240, bow_z - 0.0066), 0.0025, 0.0014),
            ]
            parts.append(make_tube(f"b03_aglet_{sname}_{side}", ag_pts, MAT_GOLD_HW, segs=8, cap=True))

    return join_and_skin(parts, "footwear_b03_ballet_flats", ankle_blend=False)


# --- B04: HIGH HEELS (Glossy Blush-Nude Pointed-Toe Patent Stiletto Pumps) ---
def build_b04_high_heels():
    parts = []
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        cx = sx * 0.086
        parts.append(make_sole_slab(
            f"b04_sole_{sname}", sx, MAT_B04_LINING, MAT_B04_PATENT, MAT_TAN_OUTSOLE,
            y_back=0.044, y_front=-0.156,
            z_top_fn=lambda t: 0.0020,
            z_bot_fn=lambda t: -0.0055,
            width_scale=0.99,
            pointed=True,
            bulge=0.010,
        ))
        parts.extend(make_closed_upper(
            f"b04_upper_{sname}", sx,
            mat_outer=MAT_B04_PATENT,
            mat_inner=MAT_B04_LINING,
            mat_piping=MAT_B04_PATENT,
            y_back=0.043, y_front=-0.155,
            pointed=True,
            width_scale=1.00,
            vamp_y=-0.082,
            collar_z_heel=0.066,
            collar_z_side=0.026,
            toe_z=0.019,
            dome_amp=0.009,
            thick=0.0025,
            add_piping=True,
        ))
        # Tall, slender, graceful curved glossy patent stiletto heel
        heel_pts = [
            ((cx, 0.021,  0.000), 0.0155, 0.0175),
            ((cx, 0.025, -0.012), 0.0098, 0.0108),
            ((cx, 0.028, -0.026), 0.0062, 0.0068),
            ((cx, 0.031, -0.042), 0.0046, 0.0050),
            ((cx, 0.032, -0.053), 0.0042, 0.0045),
        ]
        parts.append(make_tube(f"b04_stiletto_{sname}", heel_pts, MAT_B04_PATENT, segs=16, cap=True))
        tip_pts = [
            ((cx, 0.0320, -0.0525), 0.0044, 0.0047),
            ((cx, 0.0323, -0.0560), 0.0042, 0.0045),
        ]
        parts.append(make_tube(f"b04_heeltip_{sname}", tip_pts, MAT_B04_TIP, segs=12, cap=True))

    return join_and_skin(parts, "footwear_b04_high_heels", ankle_blend=False)


# --- B05: BLOCK HEELS (Warm Tan Open-Toe Sandals with Front Strap, Buckled Ankle Strap & Block Heel) ---
def build_b05_block_heels():
    parts = []
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        cx = sx * 0.086
        parts.append(make_sole_slab(
            f"b05_sole_{sname}", sx, MAT_B05_FOOTBED, MAT_B05_TAN, MAT_TAN_OUTSOLE,
            y_back=0.045, y_front=-0.148,
            z_top_fn=lambda t: 0.0022,
            z_bot_fn=lambda t: -0.0065,
            width_scale=1.01,
            pointed=False,
        ))
        # Tall Sturdy Tan Leather-Wrapped Chunky Block Heel
        block_pts = [
            ((cx, 0.023,  0.000), 0.0235, 0.0225),
            ((cx, 0.024, -0.015), 0.0220, 0.0212),
            ((cx, 0.025, -0.032), 0.0208, 0.0200),
            ((cx, 0.026, -0.044), 0.0202, 0.0195),
        ]
        parts.append(make_tube(f"b05_blockheel_{sname}", block_pts, MAT_B05_HEEL, segs=20, cap=True))
        pad_pts = [
            ((cx, 0.026, -0.0435), 0.0203, 0.0196),
            ((cx, 0.026, -0.0480), 0.0200, 0.0193),
        ]
        parts.append(make_tube(f"b05_heelpad_{sname}", pad_pts, MAT_TAN_OUTSOLE, segs=16, cap=True))

        # Clean wide horizontal open-toe front strap clearing Sishna's forefoot cleanly!
        parts.append(make_strap_band(
            f"b05_toestrap_{sname}", sx, MAT_B05_TAN,
            y_back_edge=-0.068, y_front_edge=-0.108,
            arch_height=0.044, thickness=0.0036, z_base=0.001, width_pad=0.0005,
        ))

        # Contoured closed tan leather back heel counter cup curving smoothly into Achilles
        mesh = bpy.data.meshes.new(f"b05_heelcup_{sname}")
        hc_obj = bpy.data.objects.new(f"b05_heelcup_{sname}", mesh)
        bpy.context.collection.objects.link(hc_obj)
        bm = bmesh.new()
        uv_l = bm.loops.layers.uv.new("UVMap")
        n_u, n_v = 20, 10
        grid = []
        for iv in range(n_v + 1):
            vf = iv / n_v
            pz = 0.002 + vf * 0.092
            ang_span = 156.0 - vf * 68.0
            rx = 0.0332 * (1.0 - 0.06 * vf)
            ry = 0.0350 * (1.0 - 0.12 * vf)
            cy_c = 0.0115 - 0.0010 * vf
            row = []
            for iu in range(n_u + 1):
                uf = iu / n_u
                ang = math.radians(-ang_span * 0.5 + uf * ang_span)
                px = cx + math.sin(ang) * rx
                py = cy_c + math.cos(ang) * ry
                row.append(bm.verts.new((px, py, pz)))
            grid.append(row)
        for iv in range(n_v):
            for iu in range(n_u):
                f = bm.faces.new((grid[iv][iu], grid[iv][iu + 1], grid[iv + 1][iu + 1], grid[iv + 1][iu]))
                f.smooth = True
                f.loops[0][uv_l].uv = (iu / n_u, iv / n_v)
                f.loops[1][uv_l].uv = ((iu + 1) / n_u, iv / n_v)
                f.loops[2][uv_l].uv = ((iu + 1) / n_u, (iv + 1) / n_v)
                f.loops[3][uv_l].uv = (iu / n_u, (iv + 1) / n_v)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(mesh)
        bm.free()
        hc_obj.data.materials.append(MAT_B05_TAN)
        sol = hc_obj.modifiers.new("Solidify", 'SOLIDIFY')
        sol.thickness = 0.0026
        sol.offset = 0.5
        bpy.ops.object.select_all(action='DESELECT')
        hc_obj.select_set(True)
        bpy.context.view_layer.objects.active = hc_obj
        bpy.ops.object.modifier_apply(modifier="Solidify")
        parts.append(hc_obj)

        # Slender Tan Leather Ankle Strap + Gold Metallic Buckle
        az = 0.095
        rx_a, ry_a = 0.0315, 0.0335
        strap_pts = []
        for k in range(25):
            ang = 2.0 * math.pi * k / 24.0
            ax = cx + math.cos(ang) * rx_a
            ay = 0.0107 + math.sin(ang) * ry_a
            strap_pts.append(((ax, ay, az), 0.0022, 0.0062))
        parts.append(make_tube(f"b05_ankstrap_{sname}", strap_pts, MAT_B05_TAN, segs=8, cap=False))

        bx = cx + sx * (rx_a + 0.0025)
        by = 0.008
        bpy.ops.mesh.primitive_torus_add(
            major_radius=0.0068, minor_radius=0.0014,
            location=(bx, by, az),
            rotation=(0.0, math.radians(90), 0.0),
        )
        buckle = bpy.context.active_object
        buckle.scale = (1.0, 1.12, 0.92)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        buckle.data.materials.append(MAT_GOLD_HW)
        parts.append(buckle)

        pin_pts = [
            ((bx + sx * 0.0008, by - 0.005, az), 0.0009, 0.0009),
            ((bx + sx * 0.0008, by + 0.005, az), 0.0009, 0.0009),
        ]
        parts.append(make_tube(f"b05_bpin_{sname}", pin_pts, MAT_GOLD_HW, segs=6, cap=True))

    return join_and_skin(parts, "footwear_b05_block_heels", ankle_blend=True, blend_z0=0.068, blend_z1=0.106)


# --- B06: ANKLE BOOTS (Seamless One-Piece Sculpted Black Leather Boot + Metallic Side Zipper + Chunky Block Heel) ---
def build_b06_ankle_boots():
    parts = []
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        cx = sx * 0.086
        # Thick black lugged rubber outsole
        parts.append(make_sole_slab(
            f"b06_sole_{sname}", sx, MAT_B06_LINING, MAT_B06_LUG, MAT_B06_LUG,
            y_back=0.048, y_front=-0.151,
            z_top_fn=lambda t: 0.0025,
            z_bot_fn=lambda t: -0.0110,
            width_scale=1.04,
            pointed=False,
            bulge=0.018,
        ))
        # Tall Chunky Black Block Heel
        heel_pts = [
            ((cx, 0.023,  0.000), 0.0255, 0.0245),
            ((cx, 0.024, -0.015), 0.0242, 0.0232),
            ((cx, 0.025, -0.032), 0.0230, 0.0220),
            ((cx, 0.025, -0.048), 0.0222, 0.0212),
        ]
        parts.append(make_tube(f"b06_blockheel_{sname}", heel_pts, MAT_B06_LUG, segs=20, cap=True))

        # SEAMLESS ONE-PIECE SCULPTED BLACK LEATHER ANKLE BOOT SHELL
        # Smoothly lofts from the foot sole perimeter (z=0.002) -> curved toe dome & instep -> fitted ankle shaft (z=0.175)
        mesh = bpy.data.meshes.new(f"b06_boot_{sname}")
        boot_obj = bpy.data.objects.new(f"b06_boot_{sname}", mesh)
        bpy.context.collection.objects.link(boot_obj)
        bm = bmesh.new()
        uv_l = bm.loops.layers.uv.new("UVMap")

        n_arc = 48
        n_rings = 24
        z_bot = 0.0020
        z_top = 0.175
        thick = 0.0032

        outer_rings, inner_rings = [], []

        for ir in range(n_rings + 1):
            vf = ir / n_rings  # 0 at sole .. 1 at top collar
            # Non-linear height distribution for extra resolution around the vamp-to-ankle bend
            if vf <= 0.45:
                u = vf / 0.45
                pz = z_bot + 0.068 * (u ** 1.15)
            else:
                u = (vf - 0.45) / 0.55
                pz = 0.070 + (z_top - 0.070) * u

            # Blend weight from foot-last shape (0) to ankle/calf cylinder (1)
            # Keep full foot-last coverage up to z=0.048 so Sishna's foot top never pokes through
            # even under heel pitch, walk, and dance animations!
            s_blend = max(0.0, min(1.0, (pz - 0.048) / 0.056))
            s_blend = s_blend * s_blend * (3.0 - 2.0 * s_blend)

            # Calf/ankle cylinder dimensions at height pz
            u_shaft = max(0.0, min(1.0, (pz - 0.065) / (z_top - 0.065)))
            rx_cyl = 0.0365 + 0.0072 * u_shaft
            ry_cyl = 0.0390 + 0.0062 * u_shaft
            cy_cyl = 0.0102 - 0.0012 * u_shaft

            o_row, i_row = [], []
            for ia in range(n_arc):
                ang = 2.0 * math.pi * ia / n_arc
                xf, yf, t_len = shoe_outline_xy(ang, sx, y_back=0.047, y_front=-0.151, width_scale=1.05, pointed=False)
                xc = cx + sx * math.sin(ang) * rx_cyl
                yc = cy_cyl + math.cos(ang) * ry_cyl

                local_blend = s_blend
                if t_len > 0.50:
                    toe_pull = max(0.0, min(1.0, (pz - 0.044) / 0.048))
                    toe_pull = toe_pull * toe_pull * (3.0 - 2.0 * toe_pull)
                    local_blend = max(s_blend, toe_pull * 0.90)

                px = xf * (1.0 - local_blend) + xc * local_blend
                py = yf * (1.0 - local_blend) + yc * local_blend

                # Subtle curved collar dip on sides at top
                z_mod = pz - (0.003 * abs(math.sin(ang)) * (u_shaft ** 3))

                # Inward offset for inner lining wall
                dx_c = px - cx
                dy_c = py - cy_cyl
                dl = math.sqrt(dx_c * dx_c + dy_c * dy_c) + 1e-6
                px_i = px - (dx_c / dl) * thick
                py_i = py - (dy_c / dl) * thick

                o_row.append(bm.verts.new((px, py, z_mod)))
                i_row.append(bm.verts.new((px_i, py_i, z_mod)))

            outer_rings.append(o_row)
            inner_rings.append(i_row)

        for ir in range(n_rings):
            v0, v1 = ir / n_rings, (ir + 1) / n_rings
            for ia in range(n_arc):
                nia = (ia + 1) % n_arc
                u0, u1 = ia / n_arc, (ia + 1) / n_arc
                fo = bm.faces.new((outer_rings[ir][ia], outer_rings[ir][nia], outer_rings[ir + 1][nia], outer_rings[ir + 1][ia]))
                fo.smooth = True
                fo.material_index = 0
                fo.loops[0][uv_l].uv = (u0 * 1.8, v0 * 1.6)
                fo.loops[1][uv_l].uv = (u1 * 1.8, v0 * 1.6)
                fo.loops[2][uv_l].uv = (u1 * 1.8, v1 * 1.6)
                fo.loops[3][uv_l].uv = (u0 * 1.8, v1 * 1.6)

                fi = bm.faces.new((inner_rings[ir][nia], inner_rings[ir][ia], inner_rings[ir + 1][ia], inner_rings[ir + 1][nia]))
                fi.smooth = True
                fi.material_index = 1

        # Top collar rim
        for ia in range(n_arc):
            nia = (ia + 1) % n_arc
            fr = bm.faces.new((outer_rings[n_rings][ia], outer_rings[n_rings][nia], inner_rings[n_rings][nia], inner_rings[n_rings][ia]))
            fr.smooth = True
            fr.material_index = 0

        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(mesh)
        bm.free()
        boot_obj.data.materials.append(MAT_B06_BLACK)
        boot_obj.data.materials.append(MAT_B06_LINING)
        parts.append(boot_obj)

        # Signature Metallic Side Zipper Rail + Slider + Dangling Pull Tab on lateral (+sx) side
        zip_pts = []
        for k in range(12):
            u = k / 11.0
            pz = 0.020 + u * 0.148
            u_shaft = max(0.0, min(1.0, (pz - 0.065) / (z_top - 0.065)))
            rx_cyl = 0.0365 + 0.0072 * u_shaft
            zx = cx + sx * (rx_cyl + 0.0014)
            zy = 0.006 - 0.001 * u
            zip_pts.append(((zx, zy, pz), 0.0017, 0.0026))
        parts.append(make_tube(f"b06_ziprail_{sname}", zip_pts, MAT_B06_ZIPPER, segs=8, cap=True))

        top_x = cx + sx * 0.0452
        top_y = 0.005
        top_z = 0.162
        slider_pts = [
            ((top_x, top_y, top_z + 0.004), 0.0028, 0.0036),
            ((top_x, top_y, top_z - 0.005), 0.0028, 0.0036),
        ]
        parts.append(make_tube(f"b06_zipslider_{sname}", slider_pts, MAT_B06_ZIPPER, segs=8, cap=True))
        pull_pts = [
            ((top_x + sx * 0.0020, top_y, top_z - 0.004), 0.0014, 0.0026),
            ((top_x + sx * 0.0034, top_y, top_z - 0.018), 0.0012, 0.0034),
            ((top_x + sx * 0.0030, top_y, top_z - 0.023), 0.0010, 0.0024),
        ]
        parts.append(make_tube(f"b06_zippull_{sname}", pull_pts, MAT_B06_ZIPPER, segs=8, cap=True))

    return join_and_skin(parts, "footwear_b06_ankle_boots", ankle_blend=True, blend_z0=0.082, blend_z1=0.135)


fw_1 = build_b01_casual_sneakers()
fw_2 = build_b02_running_shoes()
fw_3 = build_b03_ballet_flats()
fw_4 = build_b04_high_heels()
fw_5 = build_b05_block_heels()
fw_6 = build_b06_ankle_boots()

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
print(f"Exported Footwear Batch B GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 4. RENDER STUDIO 3D THUMBNAIL ATLAS (3x2) + MULTI-ANGLE CHECK SHEETS
# ============================================================
FOOTWEAR_LIST = [
    "footwear_b01_casual_sneakers",
    "footwear_b02_running_shoes",
    "footwear_b03_ballet_flats",
    "footwear_b04_high_heels",
    "footwear_b05_block_heels",
    "footwear_b06_ankle_boots",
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
scene.cycles.use_denoising = False

TILE_W, TILE_H = 240, 320
scene.render.resolution_x = TILE_W
scene.render.resolution_y = TILE_H
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.exposure = -0.08

world = bpy.data.worlds.new("FootwearBatchBThumbWorld")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.76, 0.74, 0.73, 1.0)
bg.inputs["Strength"].default_value = 0.74


def add_area(name, loc, rot_deg, energy, size, color):
    ld = bpy.data.lights.new(name, type='AREA')
    ld.energy = energy
    ld.size = size
    ld.color = color
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    lo.rotation_euler = Euler([math.radians(a) for a in rot_deg], 'XYZ')
    scene.collection.objects.link(lo)


add_area("Key", (1.2, -1.3, 1.1), (52, 0, 42), 95, 1.1, (1.0, 0.98, 0.95))
add_area("Fill", (-1.4, -1.1, 0.9), (66, 0, -48), 52, 1.6, (0.94, 0.96, 1.0))
add_area("Rim", (-0.2, 1.5, 1.1), (-56, 0, 180), 82, 1.2, (1.0, 0.95, 0.88))

cam_d = bpy.data.cameras.new("ThumbCam")
cam_d.lens = 68
cam_o = bpy.data.objects.new("ThumbCam", cam_d)
scene.collection.objects.link(cam_o)
scene.camera = cam_o

bpy.ops.import_scene.gltf(filepath=SISHNA_GLB)
for o in list(bpy.data.objects):
    if o.type == 'MESH':
        is_body = o.name == "sishna_body" or o.name.startswith("sishna_body.")
        o.hide_render = not is_body
        o.hide_viewport = not is_body

bpy.ops.import_scene.gltf(filepath=OUT_GLB)
fw_objs = {}
for o in list(bpy.data.objects):
    if o.type == 'MESH':
        base = o.name.split(".")[0]
        if base.startswith("footwear_b"):
            fw_objs[base] = o
            o.hide_render = True
            o.hide_viewport = True


def make_studio_card(fg_path):
    bg_card = Image.new("RGBA", (TILE_W, TILE_H), (26, 22, 46, 255))
    d = ImageDraw.Draw(bg_card)
    for y in range(TILE_H):
        t = y / TILE_H
        d.line([(0, y), (TILE_W, y)], fill=(int(44 * (1 - t) + 18 * t), int(34 * (1 - t) + 14 * t), int(70 * (1 - t) + 32 * t), 255))
    halo = Image.new("RGBA", (TILE_W, TILE_H), (0, 0, 0, 0))
    ImageDraw.Draw(halo).ellipse([20, 64, TILE_W - 20, TILE_H - 18], fill=(242, 196, 100, 66))
    bg_card.alpha_composite(halo.filter(ImageFilter.GaussianBlur(26)))
    bg_card.alpha_composite(Image.open(fg_path).convert("RGBA"))
    return bg_card


def render_contact_sheet(cam_loc, target, suffix, out_path):
    cam_o.location = Vector(cam_loc)
    cam_o.rotation_euler = (Vector(target) - cam_o.location).to_track_quat('-Z', 'Y').to_euler()
    COLS, ROWS = 3, 2
    sheet = Image.new("RGBA", (COLS * TILE_W, ROWS * TILE_H), (0, 0, 0, 0))
    for idx, sname in enumerate(FOOTWEAR_LIST):
        for k, obj in fw_objs.items():
            obj.hide_render = (k != sname)
            obj.hide_viewport = (k != sname)
        out_tile = os.path.join(TMP_THUMBS, f"{sname}_{suffix}.png")
        scene.render.filepath = out_tile
        bpy.ops.render.render(write_still=True)
        sheet.paste(make_studio_card(out_tile), ((idx % COLS) * TILE_W, (idx // COLS) * TILE_H))
    sheet.save(out_path)
    print(f"Saved {suffix} sheet -> {out_path} ({sheet.size})")


# 1. Official 3x2 Studio 3/4 Front Thumbnail Atlas
render_contact_sheet((0.28, -0.76, 0.28), (0.0, -0.04, 0.055), "front", OUT_ATLAS)
# 2. Side-View inspection contact sheet
render_contact_sheet((0.70, -0.06, 0.14), (0.0, -0.04, 0.045), "side", "/tmp/footwear_b_side_check.png")
# 3. Back-View inspection contact sheet
render_contact_sheet((-0.14, 0.70, 0.22), (0.0, 0.00, 0.055), "back", "/tmp/footwear_b_back_check.png")
