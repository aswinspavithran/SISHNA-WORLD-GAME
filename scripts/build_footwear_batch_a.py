"""
Build Footwear Collection — Batch A: Traditional Indian Footwear
(6 unique, wearable, skinned 3D footwear pairs with separate anatomically mirrored Left & Right models)
into assets/models/clothing/footwear_batch_a_traditional.glb,
and render studio-lit 3D thumbnails into assets/ui/footwear_batch_a_thumbs.png.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/footwear_batch_a_tex"
TMP_THUMBS = "/tmp/footwear_batch_a_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/footwear_batch_a_traditional.glb"
OUT_ATLAS = "/workspace/assets/ui/footwear_batch_a_thumbs.png"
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


def height_to_normal_png(height_arr, out_path, strength=1.25):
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
    rough_base=0.52,
    detail_rough=0.26,
    normal_strength=1.20,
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

    h_comb = np.clip(g_arr * 0.30 + d_arr * 0.70, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    rough = np.clip(rough_base * (1.0 - d_arr * 0.60) + detail_rough * (d_arr * 0.60) + (0.5 - g_arr) * 0.06, 0.16, 0.90)
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))

    if metal_img is not None and metal_file is not None:
        metal_img.resize((tex_size, tex_size), Image.BILINEAR).save(os.path.join(TMP_TEX, metal_file))

    return albedo_file, normal_file, rough_file, metal_file


def make_woven_grain(h, w, freq=2.8, seed=1001):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    warp = np.sin(xx * freq) * 0.5 + 0.5
    weft = np.sin(yy * (freq * 1.06)) * 0.5 + 0.5
    micro = value_noise_2d(h, w, 140, 140, seed=seed) - 0.5
    return np.clip(warp * 0.36 + weft * 0.36 + 0.28 + micro * 0.16, 0.0, 1.0)


def make_leather_grain(h, w, seed=2001):
    n1 = value_noise_2d(h, w, 32, 32, seed=seed)
    n2 = value_noise_2d(h, w, 110, 110, seed=seed + 1)
    n3 = value_noise_2d(h, w, 240, 240, seed=seed + 2)
    return np.clip(n1 * 0.28 + n2 * 0.42 + n3 * 0.30, 0.0, 1.0)


# --- Texture 1: A01 Kerala Kasavu Cream & Gold Zari Brocade Strap ---
def make_a01_kasavu_strap_tex():
    W, H = 512, 512
    grain = make_woven_grain(H, W, freq=3.0, seed=3101)
    r = 242.0 + (grain - 0.5) * 12.0
    g = 230.0 + (grain - 0.5) * 12.0
    b = 202.0 + (grain - 0.5) * 12.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 30)
    ed = ImageDraw.Draw(emb)
    met = Image.new("L", (W, H), 6)
    md = ImageDraw.Draw(met)

    gold_main = (204, 158, 56, 250)
    gold_hi = (242, 210, 110, 255)
    gold_dark = (148, 106, 28, 245)

    for y0, y1 in ((58, 86), (426, 454)):
        d.rectangle([0, y0, W, y1], fill=gold_main)
        ed.rectangle([0, y0, W, y1], fill=200)
        md.rectangle([0, y0, W, y1], fill=215)
        d.line([(0, y0), (W, y0)], fill=gold_hi, width=3)
        d.line([(0, y1), (W, y1)], fill=gold_dark, width=3)

    d.rectangle([0, 120, W, 392], fill=(214, 174, 74, 240))
    ed.rectangle([0, 120, W, 392], fill=178)
    md.rectangle([0, 120, W, 392], fill=195)

    for row_y in (164, 256, 348):
        for cx in range(16, W, 32):
            pts = [(cx, row_y - 24), (cx + 12, row_y), (cx, row_y + 24), (cx - 12, row_y)]
            d.polygon(pts, fill=gold_hi, outline=gold_dark)
            ed.polygon(pts, fill=245)
            md.polygon(pts, fill=238)
            d.ellipse([cx - 4, row_y - 4, cx + 4, row_y + 4], fill=(252, 244, 212, 255))
            ed.ellipse([cx - 4, row_y - 4, cx + 4, row_y + 4], fill=255)

    return save_pbr_maps("fw_a01_kasavu", img, emb, grain, met, rough_base=0.54, detail_rough=0.22, normal_strength=1.30)


# --- Texture 2: A02 Cream Silk with Rich Pastel Rose-Pink & Sage-Green Floral Embroidery ---
def make_a02_floral_flat_tex():
    W, H = 512, 512
    grain = make_woven_grain(H, W, freq=3.2, seed=3201)
    soft = value_noise_2d(H, W, 16, 16, seed=3202) - 0.5
    r = 228.0 + (grain - 0.5) * 11.0 + soft * 6.0
    g = 212.0 + (grain - 0.5) * 11.0 + soft * 5.0
    b = 182.0 + (grain - 0.5) * 10.0 + soft * 5.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 24)
    ed = ImageDraw.Draw(emb)
    met = Image.new("L", (W, H), 8)
    md = ImageDraw.Draw(met)

    # Bold, unmistakable pastel rose-pink & blush floral embroidery + sage leaves + gold vines
    step = 112
    for row_i, cy in enumerate(range(40, H, step)):
        off = (step // 2) if (row_i % 2 == 1) else 0
        for cx in range(off + 28, W, step):
            # Gold trailing vine
            d.arc([cx - 48, cy - 34, cx + 48, cy + 44], 15, 165, fill=(186, 144, 54, 240), width=4)
            ed.arc([cx - 48, cy - 34, cx + 48, cy + 44], 15, 165, fill=190, width=4)
            md.arc([cx - 48, cy - 34, cx + 48, cy + 44], 15, 165, fill=200, width=4)
            # Crisp sage-green leaves
            for lx, ly in ((-30, 14), (30, 16), (-22, -24), (24, -20)):
                d.ellipse([cx + lx - 14, cy + ly - 7, cx + lx + 14, cy + ly + 7], fill=(82, 122, 68, 250), outline=(56, 88, 46, 250))
                ed.ellipse([cx + lx - 14, cy + ly - 7, cx + lx + 14, cy + ly + 7], fill=215)
            # 5-petal vibrant pastel rose / blush-pink flower
            pet_col = (206, 82, 108, 252) if (row_i % 2 == 0) else (224, 118, 134, 252)
            pet_hi = (244, 168, 178, 252)
            for p in range(5):
                ang = p * (2.0 * math.pi / 5.0)
                px = cx + int(math.cos(ang) * 16)
                py = cy + int(math.sin(ang) * 16)
                d.ellipse([px - 11, py - 11, px + 11, py + 11], fill=pet_col, outline=pet_hi, width=2)
                ed.ellipse([px - 11, py - 11, px + 11, py + 11], fill=240)
            # Golden center bud
            d.ellipse([cx - 7, cy - 7, cx + 7, cy + 7], fill=(232, 184, 62, 255), outline=(176, 128, 32, 255))
            ed.ellipse([cx - 7, cy - 7, cx + 7, cy + 7], fill=255)
            md.ellipse([cx - 7, cy - 7, cx + 7, cy + 7], fill=225)
            # Smaller secondary rosebuds between main blooms
            for bx, by in ((-44, -8), (44, -8)):
                d.ellipse([cx + bx - 6, cy + by - 6, cx + bx + 6, cy + by + 6], fill=(216, 104, 122, 245))
                ed.ellipse([cx + bx - 6, cy + by - 6, cx + bx + 6, cy + by + 6], fill=225)

    return save_pbr_maps("fw_a02_floral", img, emb, grain, met, rough_base=0.56, detail_rough=0.34, normal_strength=1.35)


# --- Texture 3: A03 & A05 Deep Crimson Velvet with Ornate Gold Zari & Pearl Embroidery ---
def make_crimson_zari_tex(key="fw_a03_jutti", step=92, seed=3301):
    W, H = 512, 512
    grain = make_woven_grain(H, W, freq=3.4, seed=seed)
    soft = value_noise_2d(H, W, 14, 14, seed=seed + 1) - 0.5
    # Deep rich royal crimson velvet (never washed-out pink!)
    r = 104.0 + (grain - 0.5) * 12.0 + soft * 8.0
    g = 8.0 + (grain - 0.5) * 4.0 + soft * 2.0
    b = 14.0 + (grain - 0.5) * 4.0 + soft * 2.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 20)
    ed = ImageDraw.Draw(emb)
    met = Image.new("L", (W, H), 8)
    md = ImageDraw.Draw(met)

    gold = (212, 166, 56, 252)
    gold_hi = (248, 220, 124, 255)
    pearl = (252, 246, 232, 255)

    for row_i, cy in enumerate(range(32, H, step)):
        off = (step // 2) if (row_i % 2 == 1) else 0
        for cx in range(off + 24, W, step):
            # Ornate gold zari scroll ring
            d.arc([cx - 32, cy - 28, cx + 32, cy + 28], 0, 360, fill=gold, width=4)
            ed.arc([cx - 32, cy - 28, cx + 32, cy + 28], 0, 360, fill=220, width=4)
            md.arc([cx - 32, cy - 28, cx + 32, cy + 28], 0, 360, fill=235, width=4)
            # 6-petal gold zari flower
            for p in range(6):
                ang = p * (2.0 * math.pi / 6.0)
                px = cx + int(math.cos(ang) * 15)
                py = cy + int(math.sin(ang) * 15)
                d.ellipse([px - 7, py - 7, px + 7, py + 7], fill=gold, outline=gold_hi, width=2)
                ed.ellipse([px - 7, py - 7, px + 7, py + 7], fill=242)
                md.ellipse([px - 7, py - 7, px + 7, py + 7], fill=238)
            # Gleaming pearl center
            d.ellipse([cx - 6, cy - 6, cx + 6, cy + 6], fill=pearl, outline=gold_hi, width=2)
            ed.ellipse([cx - 6, cy - 6, cx + 6, cy + 6], fill=255)
            # Corner gold & pearl beads
            for dx, dy in ((-32, -24), (32, -24), (-32, 24), (32, 24)):
                d.ellipse([cx + dx - 4, cy + dy - 4, cx + dx + 4, cy + dy + 4], fill=gold_hi)
                ed.ellipse([cx + dx - 4, cy + dy - 4, cx + dx + 4, cy + dy + 4], fill=235)
                md.ellipse([cx + dx - 4, cy + dy - 4, cx + dx + 4, cy + dy + 4], fill=240)

    return save_pbr_maps(key, img, emb, grain, met, rough_base=0.62, detail_rough=0.22, normal_strength=1.50)


# --- Texture 4: A04 Kolhapuri Handcrafted Embossed Chestnut Leather ---
def make_a04_kolhapuri_leather_tex():
    W, H = 512, 512
    grain = make_leather_grain(H, W, seed=3401)
    r = 114.0 + (grain - 0.5) * 24.0
    g = 56.0 + (grain - 0.5) * 15.0
    b = 28.0 + (grain - 0.5) * 10.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 120)
    ed = ImageDraw.Draw(emb)

    dark_tool = (62, 28, 12, 245)
    hi_tool = (152, 84, 42, 230)
    stitch_col = (204, 154, 98, 245)

    for y_line in (44, 78, 434, 468):
        d.line([(0, y_line), (W, y_line)], fill=dark_tool, width=5)
        ed.line([(0, y_line), (W, y_line)], fill=50, width=5)
    for y_st in (26, 486):
        for x in range(6, W, 20):
            d.line([(x, y_st), (x + 11, y_st)], fill=stitch_col, width=4)
            ed.line([(x, y_st), (x + 11, y_st)], fill=235, width=4)
    for cy in (156, 256, 356):
        for cx in range(28, W, 56):
            pts = [(cx, cy - 28), (cx + 20, cy), (cx, cy + 28), (cx - 20, cy)]
            d.polygon(pts, outline=dark_tool, width=4)
            ed.polygon(pts, outline=40, width=4)
            pts_in = [(cx, cy - 15), (cx + 10, cy), (cx, cy + 15), (cx - 10, cy)]
            d.polygon(pts_in, fill=hi_tool, outline=dark_tool)
            ed.polygon(pts_in, fill=220)
            d.ellipse([cx - 5, cy - 5, cx + 5, cy + 5], fill=dark_tool)
            ed.ellipse([cx - 5, cy - 5, cx + 5, cy + 5], fill=55)

    return save_pbr_maps("fw_a04_kolhapuri", img, emb, grain, None, rough_base=0.48, detail_rough=0.38, normal_strength=1.55)


# --- Texture 5: A06 Champagne-Gold Embroidered Brocade ---
def make_a06_champagne_brocade_tex():
    W, H = 512, 512
    grain = make_woven_grain(H, W, freq=3.2, seed=3601)
    r = 212.0 + (grain - 0.5) * 14.0
    g = 186.0 + (grain - 0.5) * 14.0
    b = 136.0 + (grain - 0.5) * 12.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 30)
    ed = ImageDraw.Draw(emb)
    met = Image.new("L", (W, H), 55)
    md = ImageDraw.Draw(met)

    gold = (188, 142, 46, 250)
    gold_hi = (242, 212, 120, 255)
    crimson = (158, 32, 42, 240)
    sage = (104, 122, 68, 235)

    step = 96
    for row_i, cy in enumerate(range(32, H, step)):
        off = (step // 2) if (row_i % 2 == 1) else 0
        for cx in range(off + 24, W, step):
            d.arc([cx - 36, cy - 30, cx + 36, cy + 32], 0, 235, fill=gold, width=4)
            ed.arc([cx - 36, cy - 30, cx + 36, cy + 32], 0, 235, fill=220, width=4)
            md.arc([cx - 36, cy - 30, cx + 36, cy + 32], 0, 235, fill=230, width=4)
            for p in range(5):
                ang = p * (2.0 * math.pi / 5.0)
                px = cx + int(math.cos(ang) * 14)
                py = cy + int(math.sin(ang) * 14)
                col = crimson if (row_i % 2 == 0) else gold_hi
                d.ellipse([px - 8, py - 8, px + 8, py + 8], fill=col, outline=gold, width=2)
                ed.ellipse([px - 8, py - 8, px + 8, py + 8], fill=240)
                md.ellipse([px - 8, py - 8, px + 8, py + 8], fill=215 if col == gold_hi else 80)
            for lx, ly in ((-24, 18), (24, -14)):
                d.ellipse([cx + lx - 10, cy + ly - 5, cx + lx + 10, cy + ly + 5], fill=sage, outline=gold)
                ed.ellipse([cx + lx - 10, cy + ly - 5, cx + lx + 10, cy + ly + 5], fill=205)
            d.ellipse([cx - 6, cy - 6, cx + 6, cy + 6], fill=gold_hi)
            ed.ellipse([cx - 6, cy - 6, cx + 6, cy + 6], fill=255)
            md.ellipse([cx - 6, cy - 6, cx + 6, cy + 6], fill=242)

    return save_pbr_maps("fw_a06_champagne", img, emb, grain, met, rough_base=0.46, detail_rough=0.22, normal_strength=1.42)


# --- Texture 6: Shared Tan Leather Footbed & Embossed Outsole ---
def make_tan_leather_tex(key="fw_tan_leather", base_rgb=(176, 122, 74), stitched=True, seed=3701):
    W, H = 512, 512
    grain = make_leather_grain(H, W, seed=seed)
    r = base_rgb[0] + (grain - 0.5) * 18.0
    g = base_rgb[1] + (grain - 0.5) * 15.0
    b = base_rgb[2] + (grain - 0.5) * 12.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 120)
    ed = ImageDraw.Draw(emb)

    dark = (int(base_rgb[0] * 0.68), int(base_rgb[1] * 0.65), int(base_rgb[2] * 0.62), 210)
    for cy in range(72, H - 56, 84):
        d.arc([W // 2 - 48, cy - 32, W // 2 + 48, cy + 32], 15, 165, fill=dark, width=3)
        d.arc([W // 2 - 48, cy - 22, W // 2 + 48, cy + 42], 195, 345, fill=dark, width=3)
        ed.arc([W // 2 - 48, cy - 32, W // 2 + 48, cy + 32], 15, 165, fill=60, width=3)
        ed.arc([W // 2 - 48, cy - 22, W // 2 + 48, cy + 42], 195, 345, fill=60, width=3)
    if stitched:
        st_col = (min(255, int(base_rgb[0] * 1.25)), min(255, int(base_rgb[1] * 1.22)), min(255, int(base_rgb[2] * 1.18)), 220)
        for y in range(12, H - 12, 16):
            for x in (22, W - 22):
                d.line([(x, y), (x, y + 9)], fill=st_col, width=3)
                ed.line([(x, y), (x, y + 9)], fill=215, width=3)

    return save_pbr_maps(key, img, emb, grain, None, rough_base=0.52, detail_rough=0.44, normal_strength=1.15)


A01_KASAVU_MAPS = make_a01_kasavu_strap_tex()
A02_FLORAL_MAPS = make_a02_floral_flat_tex()
A03_CRIMSON_MAPS = make_crimson_zari_tex("fw_a03_jutti", step=92, seed=3301)
A04_KOLHA_MAPS = make_a04_kolhapuri_leather_tex()
A05_BRIDAL_MAPS = make_crimson_zari_tex("fw_a05_bridal", step=84, seed=3501)
A06_WEDGE_MAPS = make_a06_champagne_brocade_tex()
TAN_FOOTBED_MAPS = make_tan_leather_tex("fw_tan_footbed", (184, 130, 82), stitched=True, seed=3701)
DARK_SOLE_MAPS = make_tan_leather_tex("fw_dark_sole", (112, 64, 34), stitched=True, seed=3711)
CHAMP_FOOTBED_MAPS = make_tan_leather_tex("fw_champ_footbed", (212, 184, 146), stitched=False, seed=3721)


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
    roughness=0.5,
    metallic=0.0,
    maps=None,
    uv_scale=(1.0, 1.0),
    normal_strength=0.95,
    coat=0.0,
    coat_rough=0.25,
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


MAT_A01_KASAVU = make_pbr_mat("FwA01_KasavuStrap", maps=A01_KASAVU_MAPS, uv_scale=(2.0, 1.0), normal_strength=1.05, sheen=0.18)
MAT_A01_CREAM_RIM = make_pbr_mat("FwA01_CreamPiping", (0.93, 0.89, 0.80), roughness=0.48, sheen=0.12)
MAT_A02_FLORAL = make_pbr_mat("FwA02_FloralSilk", maps=A02_FLORAL_MAPS, uv_scale=(1.0, 1.0), normal_strength=1.15, sheen=0.15)
MAT_A03_CRIMSON = make_pbr_mat("FwA03_CrimsonVelvet", maps=A03_CRIMSON_MAPS, uv_scale=(1.0, 1.0), normal_strength=1.25, sheen=0.16)
MAT_A04_KOLHA_STRAP = make_pbr_mat("FwA04_KolhapuriLeather", maps=A04_KOLHA_MAPS, uv_scale=(1.8, 1.0), normal_strength=1.30, coat=0.14, coat_rough=0.38)
MAT_A04_KOLHA_BRAID = make_pbr_mat("FwA04_KolhapuriBraid", (0.30, 0.12, 0.05), roughness=0.44, coat=0.16, coat_rough=0.36)
MAT_A05_BRIDAL = make_pbr_mat("FwA05_BridalVelvet", maps=A05_BRIDAL_MAPS, uv_scale=(1.0, 1.0), normal_strength=1.30, sheen=0.18)
MAT_A05_RED_ARCH = make_pbr_mat("FwA05_CrimsonArch", (0.38, 0.03, 0.05), roughness=0.32, coat=0.30, coat_rough=0.22)
MAT_A06_WEDGE = make_pbr_mat("FwA06_ChampagneBrocade", maps=A06_WEDGE_MAPS, uv_scale=(1.0, 1.0), normal_strength=1.25, sheen=0.18)

MAT_TAN_FOOTBED = make_pbr_mat("FwA_TanFootbed", maps=TAN_FOOTBED_MAPS, uv_scale=(1.0, 1.0), normal_strength=0.85, coat=0.08, coat_rough=0.45)
MAT_TAN_PIPING = make_pbr_mat("FwA_TanPiping", (0.56, 0.34, 0.16), roughness=0.44, coat=0.12, coat_rough=0.40)
MAT_DARK_SOLE = make_pbr_mat("FwA_DarkLeatherSole", maps=DARK_SOLE_MAPS, uv_scale=(1.0, 1.0), normal_strength=0.95, coat=0.10, coat_rough=0.48)
MAT_CHAMP_FOOTBED = make_pbr_mat("FwA_ChampagneFootbed", maps=CHAMP_FOOTBED_MAPS, uv_scale=(1.0, 1.0), normal_strength=0.75)
MAT_GOLD_METAL = make_pbr_mat("FwA_GoldMetal", (0.88, 0.68, 0.22), roughness=0.20, metallic=0.92, coat=0.25, coat_rough=0.18)
MAT_PEARL = make_pbr_mat("FwA_PearlBead", (0.97, 0.94, 0.88), roughness=0.14, metallic=0.06, coat=0.82, coat_rough=0.12)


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
# 2. BUTTER-SMOOTH ANATOMICAL SHOE-LAST OUTLINE & GEOMETRY HELPERS
# ============================================================
def shoe_outline_xy(ang, sx, y_back=0.047, y_front=-0.148, width_scale=1.0, pointed=False):
    """
    Smooth anatomical shoe-last perimeter for angle `ang` in [0, 2*pi):
    - ang = 0 -> back heel center (smooth rounded arc, ZERO sharp point!)
    - ang = pi -> front toe tip (smooth rounded arc for flats/sandals, sleek almond curve for juttis/bridal!)
    - sin(ang) > 0 -> lateral (+sx) side; sin(ang) < 0 -> medial (-sx) side.
    """
    cx = sx * 0.086
    t = 0.5 - 0.5 * math.cos(ang)  # 0 at heel .. 1 at toe
    s = math.sin(ang)              # -1 medial .. +1 lateral

    # Smooth width envelope (NEVER goes to 0 at heel or toe because sin(ang) already closes the curve smoothly!)
    if t < 0.35:
        u = t / 0.35
        w_med = 0.032 + 0.002 * u
        w_lat = 0.032 + 0.003 * u
    elif t < 0.72:
        u = (t - 0.35) / 0.37
        # Slight arch waist narrowing then full ball of foot
        w_med = 0.034 - 0.002 * math.sin(u * math.pi) + 0.006 * u
        w_lat = 0.035 + 0.006 * u
    else:
        u = (t - 0.72) / 0.28
        if pointed:
            # Sleek almond/pointed bridal & jutti toe
            w_med = 0.040 * (1.0 - 0.42 * (u ** 1.15))
            w_lat = 0.041 * (1.0 - 0.42 * (u ** 1.15))
        else:
            # Smooth rounded sandal / ballet toe
            w_med = 0.040 * (1.0 - 0.14 * (u ** 1.2))
            w_lat = 0.041 * (1.0 - 0.14 * (u ** 1.2))

    # Slight extra toe-tip elongation for pointed bridal shoes
    y_eff = y_back + (y_front - y_back) * t
    if pointed and t > 0.75:
        u_tip = (t - 0.75) / 0.25
        y_eff -= 0.005 * (u_tip ** 2)

    w = (w_lat if s >= 0 else w_med) * width_scale
    arch_shift = -sx * 0.0022 * math.sin(t * math.pi)
    x = cx + arch_shift + sx * s * w
    return x, y_eff, t


def shoe_half_widths_at_y(y, y_back=0.047, y_front=-0.148):
    t = max(0.0, min(1.0, (y_back - y) / max(1e-4, y_back - y_front)))
    ang = math.acos(max(-1.0, min(1.0, 1.0 - 2.0 * t)))
    # Return lateral & medial half-widths at this Y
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
    y_back=0.047,
    y_front=-0.148,
    z_top_fn=None,
    z_bot_fn=None,
    width_scale=1.0,
    pointed=False,
    n_arc=40,
    planar_side_uv=False,
):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    cx = sx * 0.086
    if z_top_fn is None:
        z_top_fn = lambda t: 0.0020
    if z_bot_fn is None:
        z_bot_fn = lambda t: -0.0065

    outline_pts = []
    for i in range(n_arc):
        ang = 2.0 * math.pi * i / n_arc
        x, y, t = shoe_outline_xy(ang, sx, y_back, y_front, width_scale, pointed)
        outline_pts.append((x, y, t, i / n_arc))

    top_ring = []
    mid_ring = []
    bot_ring = []
    for x, y, t, u in outline_pts:
        zt = z_top_fn(t)
        zb = z_bot_fn(t)
        zm = 0.5 * (zt + zb)
        top_ring.append(bm.verts.new((x, y, zt)))
        mid_ring.append(bm.verts.new((x + (x - cx) * 0.025, y, zm)))
        bot_ring.append(bm.verts.new((x, y, zb)))

    for i in range(n_arc):
        ni = (i + 1) % n_arc
        u0, u1 = i / n_arc, (i + 1) / n_arc
        for r0, r1, v0, v1 in ((bot_ring, mid_ring, 0.0, 0.5), (mid_ring, top_ring, 0.5, 1.0)):
            f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            f.smooth = True
            f.material_index = 1
            if planar_side_uv:
                for lp in f.loops:
                    co = lp.vert.co
                    lp[uv_layer].uv = (co.y * 9.5 + (co.x - cx) * 4.0, co.z * 9.5 + 0.5)
            else:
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
        fb.material_index = 1
        for lp in fb.loops:
            vx, vy = lp.vert.co.x, lp.vert.co.y
            lp[uv_layer].uv = (0.5 + (vx - cx) / 0.10, (vy - y_front) / max(1e-4, y_back - y_front))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat_top)
    obj.data.materials.append(mat_side)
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
    planar_uv=False,
):
    """Build a thick arched 3D sandal strap whose edges tuck cleanly into the footbed (zero wing overhang!)."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    cx = sx * 0.086
    outer_grid = []
    inner_grid = []

    for iv in range(n_v + 1):
        vf = iv / n_v
        y = y_back_edge + (y_front_edge - y_back_edge) * vf
        wm, wl = shoe_half_widths_at_y(y)
        t_len = max(0.0, min(1.0, (0.047 - y) / 0.195))
        arch_shift = -sx * 0.0022 * math.sin(t_len * math.pi)
        o_row = []
        i_row = []
        for iu in range(n_u + 1):
            uf = iu / n_u
            ang = math.pi * (1.0 - uf)
            ca = math.cos(ang)  # -1 medial .. +1 lateral
            sa = math.sin(ang)  # 0 at sole edges .. 1 at arch crest
            w_side = wl if ca >= 0 else wm
            # Tuck edges slightly inward at sa=0 so strap embeds cleanly into footbed!
            x = cx + arch_shift + sx * ca * (w_side + width_pad - 0.0018 * (1.0 - sa))
            z = z_base + sa * arch_height
            nx = sx * ca * 0.60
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
            if planar_uv:
                for lp in fo.loops:
                    co = lp.vert.co
                    lp[uv_layer].uv = ((co.x - cx) * 11.0 + 0.5, co.y * 11.0 + 0.5)
            else:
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


def make_closed_upper(
    name,
    sx,
    mat_outer,
    mat_inner,
    mat_piping,
    y_back=0.047,
    y_front=-0.148,
    pointed=False,
    vamp_y=-0.068,
    collar_z_heel=0.056,
    collar_z_side=0.036,
    toe_z=0.025,
    z_sole_top=0.002,
    thick=0.0028,
    add_pearls=False,
    mat_pearl=None,
    n_arc=44,
    n_rings=10,
):
    """
    Build a sleek sculpted closed-toe shoe upper (ballet flat, jutti, or bridal pump)
    with world-proportional undistorted UV mapping, smooth rounded heel cup, sleek tapered toe dome,
    and optional continuous 3D pearl collar border!
    """
    parts = []
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    cx = sx * 0.086
    outer_rings = []
    inner_rings = []
    collar_pts = []

    for ir in range(n_rings + 1):
        vf = ir / n_rings
        o_ring = []
        i_ring = []
        for ia in range(n_arc):
            ang = 2.0 * math.pi * ia / n_arc
            x_base, y_base, t = shoe_outline_xy(ang, sx, y_back, y_front, width_scale=1.01, pointed=pointed)
            arch_shift = -sx * 0.0022 * math.sin(t * math.pi)
            dx_base = x_base - (cx + arch_shift)

            # Smooth, zero-spike cosine collar height around heel -> sides -> sleek tapered toe!
            heel_bell = 0.5 * (1.0 + math.cos(min(1.0, t / 0.36) * math.pi))  # 1 at back heel, smooth 0 at mid-side
            toe_slope = max(0.0, (t - 0.58) / 0.42)
            z_col = collar_z_side + (collar_z_heel - collar_z_side) * heel_bell - (collar_z_side - toe_z) * (toe_slope ** 1.25)

            if y_base <= vamp_y:
                # Sleek domed toe box tapering smoothly down toward toe tip
                t_vamp = min(1.0, (vamp_y - y_base) / max(1e-4, vamp_y - y_front))
                inward = (vf ** 1.40) * (0.24 + 0.72 * (t_vamp ** 0.68))
                # Dome rises over ball/vamp, tapers sleekly toward toe tip with guaranteed forefoot clearance!
                dome_lift = math.sin(vf * math.pi * 0.5) * (0.020 * (1.0 - 0.55 * t_vamp))
                x_o = cx + arch_shift + dx_base * (1.0 - inward)
                y_o = y_base + (vamp_y - y_base) * (vf ** 2.2) * 0.14
                z_o = z_sole_top + (z_col - z_sole_top) * math.sin(vf * math.pi * 0.5) + dome_lift
            else:
                # Smoothly contoured heel counter & side quarters hugging ankle/foot
                inward = (vf ** 1.55) * (0.12 if t < 0.22 else 0.08)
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
            if ir == n_rings:
                collar_pts.append((x_o, y_o, z_o, y_base <= vamp_y))
        outer_rings.append(o_ring)
        inner_rings.append(i_ring)

    def assign_planar_uv(face):
        # Undistorted world-proportional UV projection so embroidery flowers/zari are crisp everywhere!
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

    # Smooth domed toe box roof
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
            mo.z += 0.0055 * math.sin((k / max(1, max_k)) * math.pi * 0.65)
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
    parts.append(obj)

    # Raised piping & continuous pearl border around open throat collar
    throat_loop = []
    for ia in range(mid_ia + max_k, n_arc):
        throat_loop.append(collar_pts[ia][:3])
    for ia in range(0, mid_ia - max_k + 1):
        throat_loop.append(collar_pts[ia][:3])
    if max_k > 0:
        pa = Vector(collar_pts[(mid_ia - max_k) % n_arc][:3])
        pb = Vector(collar_pts[(mid_ia + max_k) % n_arc][:3])
        pm = (pa + pb) * 0.5
        pm.z += 0.0055
        throat_loop.append((pm.x, pm.y, pm.z))
        throat_loop.append(throat_loop[0])

    if len(throat_loop) >= 4:
        pipe_pts = [(p, 0.0020, 0.0020) for p in throat_loop]
        parts.append(make_tube(f"{name}_piping", pipe_pts, mat_piping, segs=8, cap=False))
        if add_pearls and mat_pearl is not None:
            for idx_p in range(0, len(throat_loop) - 1):
                px, py, pz = throat_loop[idx_p]
                bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.0022, location=(px, py, pz + 0.0016))
                bead = bpy.context.active_object
                bead.data.materials.append(mat_pearl)
                for p in bead.data.polygons:
                    p.use_smooth = True
                parts.append(bead)

    return parts


def join_and_skin(parts, mesh_name, ankle_blend=False):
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
        if ankle_blend and v.co.z > 0.068:
            t = max(0.0, min(1.0, (v.co.z - 0.068) / 0.036))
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
# 3. BUILD ALL 6 TRADITIONAL FOOTWEAR PAIRS (BATCH A)
# ============================================================

# --- A01: KERALA TRADITIONAL SANDALS ---
def build_a01_kerala_sandals():
    parts = []
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        cx = sx * 0.086
        parts.append(make_sole_slab(
            f"a01_sole_{sname}", sx, MAT_TAN_FOOTBED, MAT_DARK_SOLE,
            y_back=0.047, y_front=-0.148,
            z_top_fn=lambda t: 0.0022,
            z_bot_fn=lambda t: -0.0068 - (0.0025 if t < 0.28 else 0.0),
            width_scale=1.02,
        ))
        # Cream kasavu rim binding around footbed perimeter
        rim_pts = []
        n_r = 40
        for i in range(n_r + 1):
            ang = 2.0 * math.pi * (i % n_r) / n_r
            x, y, _ = shoe_outline_xy(ang, sx, 0.047, -0.148, width_scale=1.02)
            rim_pts.append(((x, y, 0.0022), 0.0020, 0.0018))
        parts.append(make_tube(f"a01_rim_{sname}", rim_pts, MAT_A01_CREAM_RIM, segs=8, cap=False))

        # Wide arched cream-and-gold kasavu embroidered instep strap
        parts.append(make_strap_band(
            f"a01_vamp_{sname}", sx, MAT_A01_KASAVU,
            y_back_edge=-0.020, y_front_edge=-0.078,
            arch_height=0.047, thickness=0.0036, z_base=0.001, width_pad=0.0,
        ))
        for y_e in (-0.020, -0.078):
            wm, wl = shoe_half_widths_at_y(y_e)
            t_len = (0.047 - y_e) / 0.195
            arch_shift = -sx * 0.0022 * math.sin(t_len * math.pi)
            p_pts = []
            for iu in range(21):
                ang = math.pi * (1.0 - iu / 20.0)
                ca, sa = math.cos(ang), math.sin(ang)
                w_s = wl if ca >= 0 else wm
                px = cx + arch_shift + sx * ca * (w_s + 0.0018 * sa)
                pz = 0.001 + sa * 0.0505
                p_pts.append(((px, y_e, pz), 0.0020, 0.0018))
            parts.append(make_tube(f"a01_pipe_{sname}_{y_e:.2f}", p_pts, MAT_A01_CREAM_RIM, segs=8, cap=True))

        # Big-toe ring loop (medial side: -sx * 0.016) + slim gold-trimmed center strap
        toe_x = cx - sx * 0.016
        toe_pts = []
        for k in range(17):
            ang = math.pi * (1.0 - k / 16.0)
            tx = toe_x + math.cos(ang) * 0.0145
            tz = 0.002 + math.sin(ang) * 0.0265
            toe_pts.append(((tx, -0.114, tz), 0.0024, 0.0020))
        parts.append(make_tube(f"a01_toering_{sname}", toe_pts, MAT_A01_CREAM_RIM, segs=8, cap=True))

        bridge_pts = [
            ((toe_x, -0.114, 0.0285), 0.0040, 0.0019),
            ((toe_x + sx * 0.004, -0.098, 0.0365), 0.0042, 0.0019),
            ((cx - sx * 0.006, -0.078, 0.0485), 0.0046, 0.0020),
        ]
        parts.append(make_tube(f"a01_bridge_{sname}", bridge_pts, MAT_GOLD_METAL, segs=8, cap=True))

    return join_and_skin(parts, "footwear_a01_kerala_sandals", ankle_blend=False)


# --- A02: INDIAN EMBROIDERED FLATS ---
def build_a02_embroidered_flats():
    parts = []
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        parts.append(make_sole_slab(
            f"a02_sole_{sname}", sx, MAT_TAN_FOOTBED, MAT_DARK_SOLE,
            y_back=0.047, y_front=-0.148,
            z_top_fn=lambda t: 0.0022,
            z_bot_fn=lambda t: -0.0062 - (0.0028 if t < 0.26 else 0.0),
            width_scale=1.01,
        ))
        parts.extend(make_closed_upper(
            f"a02_upper_{sname}", sx,
            mat_outer=MAT_A02_FLORAL,
            mat_inner=MAT_TAN_FOOTBED,
            mat_piping=MAT_TAN_PIPING,
            y_back=0.046, y_front=-0.147,
            pointed=False,
            vamp_y=-0.072,
            collar_z_heel=0.056,
            collar_z_side=0.036,
            toe_z=0.030,
            add_pearls=False,
        ))
    return join_and_skin(parts, "footwear_a02_embroidered_flats", ankle_blend=False)


# --- A03: TRADITIONAL JUTTIS ---
def build_a03_traditional_juttis():
    parts = []
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        parts.append(make_sole_slab(
            f"a03_sole_{sname}", sx, MAT_TAN_FOOTBED, MAT_DARK_SOLE,
            y_back=0.047, y_front=-0.150,
            z_top_fn=lambda t: 0.0022,
            z_bot_fn=lambda t: -0.0058 - (0.0018 if t < 0.25 else 0.0),
            width_scale=1.01,
            pointed=True,
        ))
        parts.extend(make_closed_upper(
            f"a03_upper_{sname}", sx,
            mat_outer=MAT_A03_CRIMSON,
            mat_inner=MAT_TAN_FOOTBED,
            mat_piping=MAT_TAN_PIPING,
            y_back=0.046, y_front=-0.149,
            pointed=True,
            vamp_y=-0.068,
            collar_z_heel=0.058,
            collar_z_side=0.037,
            toe_z=0.030,
            add_pearls=True,
            mat_pearl=MAT_PEARL,
        ))
    return join_and_skin(parts, "footwear_a03_traditional_juttis", ankle_blend=False)


# --- A04: KOLHAPURI-STYLE SANDALS ---
def build_a04_kolhapuri_sandals():
    parts = []
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        cx = sx * 0.086
        parts.append(make_sole_slab(
            f"a04_sole_{sname}", sx, MAT_A04_KOLHA_STRAP, MAT_DARK_SOLE,
            y_back=0.048, y_front=-0.149,
            z_top_fn=lambda t: 0.0024,
            z_bot_fn=lambda t: -0.0072 - (0.0036 if t < 0.28 else 0.0),
            width_scale=1.03,
        ))
        parts.append(make_strap_band(
            f"a04_instep_{sname}", sx, MAT_A04_KOLHA_STRAP,
            y_back_edge=-0.016, y_front_edge=-0.072,
            arch_height=0.048, thickness=0.0042, z_base=0.001, width_pad=0.0,
        ))
        toe_x = cx - sx * 0.016
        toe_pts = []
        for k in range(17):
            ang = math.pi * (1.0 - k / 16.0)
            tx = toe_x + math.cos(ang) * 0.0155
            tz = 0.002 + math.sin(ang) * 0.0275
            toe_pts.append(((tx, -0.114, tz), 0.0034, 0.0026))
        parts.append(make_tube(f"a04_toering_{sname}", toe_pts, MAT_A04_KOLHA_STRAP, segs=10, cap=True))

        # 3D Braided leather central bridge cord
        for strand in (-1, 1):
            b_pts = []
            for k in range(13):
                u = k / 12.0
                by = -0.114 + u * 0.098
                bx = toe_x * (1.0 - u) + (cx - sx * 0.002) * u + math.sin(u * math.pi * 6.0) * 0.0026 * strand
                bz = 0.029 * (1.0 - u) + 0.0535 * u + math.cos(u * math.pi * 6.0) * 0.0015 * strand
                b_pts.append(((bx, by, bz), 0.0028, 0.0024))
            parts.append(make_tube(f"a04_braid_{sname}_{strand}", b_pts, MAT_A04_KOLHA_BRAID, segs=8, cap=True))

        for ky, kz in ((-0.018, 0.055), (-0.072, 0.048)):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.0046, location=(cx - sx * 0.004, ky, kz))
            knot = bpy.context.active_object
            knot.scale = (1.15, 0.85, 0.72)
            bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
            knot.data.materials.append(MAT_A04_KOLHA_BRAID)
            for p in knot.data.polygons:
                p.use_smooth = True
            parts.append(knot)

    return join_and_skin(parts, "footwear_a04_kolhapuri_sandals", ankle_blend=False)


# --- A05: TRADITIONAL BRIDAL FOOTWEAR ---
def build_a05_bridal_heels():
    parts = []
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        cx = sx * 0.086
        parts.append(make_sole_slab(
            f"a05_sole_{sname}", sx, MAT_TAN_FOOTBED, MAT_A05_RED_ARCH,
            y_back=0.044, y_front=-0.152,
            z_top_fn=lambda t: 0.0022,
            z_bot_fn=lambda t: -0.0058,
            width_scale=1.00,
            pointed=True,
        ))
        parts.extend(make_closed_upper(
            f"a05_upper_{sname}", sx,
            mat_outer=MAT_A05_BRIDAL,
            mat_inner=MAT_TAN_FOOTBED,
            mat_piping=MAT_GOLD_METAL,
            y_back=0.043, y_front=-0.151,
            pointed=True,
            vamp_y=-0.068,
            collar_z_heel=0.088,  # Smooth cosine-rounded enclosed heel cup rising cleanly to pearl ankle strap!
            collar_z_side=0.034,
            toe_z=0.030,
            add_pearls=True,
            mat_pearl=MAT_PEARL,
        ))
        # Sculpted curved antique-gold bridal heel
        heel_pts = [
            ((cx, 0.020,  0.000), 0.0170, 0.0190),
            ((cx, 0.022, -0.012), 0.0125, 0.0135),
            ((cx, 0.024, -0.024), 0.0090, 0.0100),
            ((cx, 0.026, -0.034), 0.0080, 0.0090),
        ]
        parts.append(make_tube(f"a05_heel_{sname}", heel_pts, MAT_GOLD_METAL, segs=16, cap=True))
        tip_pts = [
            ((cx, 0.026, -0.033), 0.0082, 0.0092),
            ((cx, 0.0265, -0.036), 0.0080, 0.0090),
        ]
        parts.append(make_tube(f"a05_heeltip_{sname}", tip_pts, MAT_DARK_SOLE, segs=12, cap=True))

        # Luxurious 3-row 3D Pearl & Gold-Bead Ankle Strap
        ankle_r = 0.0320
        for row_idx, az in enumerate((0.091, 0.098, 0.105)):
            band_pts = []
            for k in range(25):
                ang = 2.0 * math.pi * k / 24.0
                ax = cx + math.cos(ang) * ankle_r
                ay = 0.010 + math.sin(ang) * (ankle_r + 0.002)
                band_pts.append(((ax, ay, az), 0.0015, 0.0015))
            parts.append(make_tube(f"a05_ankband_{sname}_{row_idx}", band_pts, MAT_GOLD_METAL, segs=6, cap=False))
            n_beads = 20
            for bi in range(n_beads):
                ang = 2.0 * math.pi * (bi + (0.5 if row_idx == 1 else 0.0)) / n_beads
                bx = cx + math.cos(ang) * (ankle_r + 0.0018)
                by = 0.010 + math.sin(ang) * (ankle_r + 0.0036)
                bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.0025, location=(bx, by, az))
                b = bpy.context.active_object
                b.data.materials.append(MAT_PEARL if (bi % 3 != 0 or row_idx == 1) else MAT_GOLD_METAL)
                for p in b.data.polygons:
                    p.use_smooth = True
                parts.append(b)

    return join_and_skin(parts, "footwear_a05_bridal_heels", ankle_blend=True)


# --- A06: ETHNIC WEDGE SANDALS ---
def build_a06_ethnic_wedges():
    parts = []
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        cx = sx * 0.086

        def wedge_bot_z(t):
            if t < 0.14:
                return -0.036
            elif t < 0.72:
                u = (t - 0.14) / 0.58
                return -0.036 * (1.0 - u) + (-0.0085) * u
            else:
                return -0.0085

        parts.append(make_sole_slab(
            f"a06_wedge_{sname}", sx, MAT_CHAMP_FOOTBED, MAT_A06_WEDGE,
            y_back=0.045, y_front=-0.148,
            z_top_fn=lambda t: 0.0022,
            z_bot_fn=wedge_bot_z,
            width_scale=1.01,
            pointed=False,
            planar_side_uv=True,
        ))
        parts.append(make_sole_slab(
            f"a06_outsole_{sname}", sx, MAT_DARK_SOLE, MAT_DARK_SOLE,
            y_back=0.044, y_front=-0.148,
            z_top_fn=wedge_bot_z,
            z_bot_fn=lambda t: wedge_bot_z(t) - 0.0032,
            width_scale=1.00,
            pointed=False,
        ))

        # Sleek flush-tucked embroidered peep-toe front vamp strap
        parts.append(make_strap_band(
            f"a06_vamp_{sname}", sx, MAT_A06_WEDGE,
            y_back_edge=-0.056, y_front_edge=-0.114,
            arch_height=0.036, thickness=0.0036, z_base=0.001, width_pad=-0.001, planar_uv=True,
        ))
        for y_e in (-0.056, -0.114):
            wm, wl = shoe_half_widths_at_y(y_e)
            t_len = (0.047 - y_e) / 0.195
            arch_shift = -sx * 0.0022 * math.sin(t_len * math.pi)
            p_pts = []
            for iu in range(21):
                ang = math.pi * (1.0 - iu / 20.0)
                ca, sa = math.cos(ang), math.sin(ang)
                w_s = wl if ca >= 0 else wm
                p_pts.append(((cx + arch_shift + sx * ca * (w_s - 0.0012), y_e, 0.001 + sa * 0.039), 0.0017, 0.0017))
            parts.append(make_tube(f"a06_vpipe_{sname}_{y_e:.2f}", p_pts, MAT_GOLD_METAL, segs=8, cap=True))

        # Sleek sculpted curved diagonal slingback / heel-counter straps hugging the ankle
        for side_s in (-1.0, 1.0):
            hc_pts = [
                ((cx + sx * side_s * 0.030, 0.014, 0.003), 0.0052, 0.0024),
                ((cx + sx * side_s * 0.031, 0.024, 0.034), 0.0052, 0.0024),
                ((cx + sx * side_s * 0.031, 0.026, 0.068), 0.0050, 0.0024),
                ((cx + sx * side_s * 0.031, 0.014, 0.095), 0.0048, 0.0024),
            ]
            parts.append(make_tube(f"a06_heelpost_{sname}_{side_s}", hc_pts, MAT_A06_WEDGE, segs=10, cap=True))
        # Curved back heel bridge hugging Achilles tendon cleanly
        back_bridge = []
        for k in range(13):
            ang = math.radians(-70 + k * (140.0 / 12.0))
            bx = cx + math.sin(ang) * 0.0315
            by = 0.012 + math.cos(ang) * 0.0315
            back_bridge.append(((bx, by, 0.056), 0.0026, 0.0090))
        parts.append(make_tube(f"a06_heelcup_{sname}", back_bridge, MAT_A06_WEDGE, segs=10, cap=True))

        # Champagne-gold embroidered ankle strap + 3D metallic gold buckle on LATERAL (+sx) side
        ankle_r = 0.0320
        az = 0.095
        strap_pts = []
        for k in range(25):
            ang = 2.0 * math.pi * k / 24.0
            ax = cx + math.cos(ang) * ankle_r
            ay = 0.010 + math.sin(ang) * (ankle_r + 0.0022)
            strap_pts.append(((ax, ay, az), 0.0022, 0.0058))
        parts.append(make_tube(f"a06_ankstrap_{sname}", strap_pts, MAT_A06_WEDGE, segs=8, cap=False))

        bx = cx + sx * (ankle_r + 0.0025)
        by = 0.006
        bpy.ops.mesh.primitive_torus_add(
            major_radius=0.0065, minor_radius=0.0014,
            location=(bx, by, az),
            rotation=(0.0, math.radians(90), 0.0),
        )
        buckle = bpy.context.active_object
        buckle.scale = (1.0, 1.15, 0.85)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        buckle.data.materials.append(MAT_GOLD_METAL)
        parts.append(buckle)

    return join_and_skin(parts, "footwear_a06_ethnic_wedges", ankle_blend=True)


fw_1 = build_a01_kerala_sandals()
fw_2 = build_a02_embroidered_flats()
fw_3 = build_a03_traditional_juttis()
fw_4 = build_a04_kolhapuri_sandals()
fw_5 = build_a05_bridal_heels()
fw_6 = build_a06_ethnic_wedges()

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
print(f"Exported Footwear Batch A GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 4. RENDER STUDIO 3D THUMBNAIL ATLAS (3x2) + MULTI-ANGLE CHECK SHEETS
# ============================================================
FOOTWEAR_LIST = [
    "footwear_a01_kerala_sandals",
    "footwear_a02_embroidered_flats",
    "footwear_a03_traditional_juttis",
    "footwear_a04_kolhapuri_sandals",
    "footwear_a05_bridal_heels",
    "footwear_a06_ethnic_wedges",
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
scene.view_settings.exposure = -0.10

world = bpy.data.worlds.new("FootwearThumbWorld")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.76, 0.74, 0.72, 1.0)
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


add_area("Key", (1.2, -1.3, 1.1), (52, 0, 42), 90, 1.1, (1.0, 0.98, 0.94))
add_area("Fill", (-1.4, -1.1, 0.9), (66, 0, -48), 48, 1.6, (0.94, 0.96, 1.0))
add_area("Rim", (-0.2, 1.5, 1.1), (-56, 0, 180), 70, 1.2, (1.0, 0.94, 0.84))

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
        if base.startswith("footwear_a"):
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
    ImageDraw.Draw(halo).ellipse([20, 64, TILE_W - 20, TILE_H - 18], fill=(242, 196, 100, 62))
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


# 1. Official 3x2 Studio 3/4 Front Thumbnail Atlas (both shoes framed cleanly!)
render_contact_sheet((0.26, -0.74, 0.28), (0.0, -0.04, 0.045), "front", OUT_ATLAS)
# 2. Side-View inspection contact sheet
render_contact_sheet((0.68, -0.06, 0.12), (0.0, -0.04, 0.03), "side", "/tmp/footwear_a_side_check.png")
# 3. Back-View inspection contact sheet
render_contact_sheet((-0.14, 0.68, 0.22), (0.0, 0.00, 0.045), "back", "/tmp/footwear_a_back_check.png")
