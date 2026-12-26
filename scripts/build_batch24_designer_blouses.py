"""
Build Batch 24 — Designer & Special Blouses (6 unique, wearable, fully rigged 3D blouses
plus a shared cream Kerala drape reference skirt for standalone preview/wear)
into assets/models/clothing/batch24_designer_blouses.glb,
and render studio-lit 3D thumbnails into assets/ui/designer_blouses_batch24_thumbs.png.

Six Unique Designs (matching Batch 24 reference collage):
1. 24-01 Corset-Inspired Saree Blouse (blouse_24_01_corset):
   Deep crimson/burgundy silk-satin corset-style blouse with structured sweetheart bust,
   vertical gold boning/piping seams, wide shoulder straps, pointed V-hem at front,
   and straight open-upper-back band with vertical hook-and-eye closure.
2. 24-02 Cape-Sleeve Blouse (blouse_24_02_cape_sleeve):
   Blush pink floral-embroidered lace sweetheart-neck bodice with sheer floral-embroidered
   tulle cape sleeves draping over the shoulders and upper arms, and a tall triangular
   open-back keyhole with a top nape button and lower horizontal hook-and-eye waist band.
3. 24-03 Peplum Blouse (blouse_24_03_peplum):
   Deep forest green brocade/embroidered silk blouse with rich gold floral motifs,
   structured square-sweetheart front neckline, fitted 3/4 sleeves, flared wavy peplum
   waist ruffle with metallic gold border trim, and deep U-scoop back.
4. 24-04 Jacket-Style Blouse (blouse_24_04_jacket_style):
   Deep navy blue sleeveless inner blouse layered under an open-front gold-brocade
   mandarin-collar tailored sleeveless jacket with gold piping and a crisp inverted-V
   vented peplum back.
5. 24-05 Structured Long-Sleeve Blouse (blouse_24_05_structured_long_sleeve):
   Warm cream/ivory silk-satin high-neck blouse with sculptural asymmetrical diagonal
   front pleats/draping, puff-shoulder long bishop sleeves with tailored buttoned cuffs,
   and a full vertical row of 16 fabric-covered buttons down the center back.
6. 24-06 Contemporary Asymmetrical Blouse (blouse_24_06_asymmetrical):
   Deep plum/wine matte crepe one-shoulder asymmetrical blouse with dramatic cascading
   double-layered vertical ruffles sweeping over the left shoulder/chest below the hem,
   and a single wide diagonal strap across the open back with gold hook-and-eye closure.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch24_blouses_tex"
TMP_THUMBS = "/tmp/batch24_blouses_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch24_designer_blouses.glb"
OUT_ATLAS = "/workspace/assets/ui/designer_blouses_batch24_thumbs.png"
SISHNA_GLB = "/workspace/assets/models/sishna.glb"

os.makedirs(TMP_TEX, exist_ok=True)
os.makedirs(TMP_THUMBS, exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(OUT_ATLAS), exist_ok=True)


# ============================================================
# 0. PROCEDURAL HIGH-RES DESIGNER FABRIC PBR TEXTURES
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


def make_silk_weave(h, w, slub_amp=0.18, freq=2.4, seed=24001):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    warp = np.sin(xx * freq) * 0.5 + 0.5
    weft = np.sin(yy * (freq * 1.05)) * 0.5 + 0.5
    slub_h = value_noise_2d(h, w, 190, 20, seed=seed) - 0.5
    slub_v = value_noise_2d(h, w, 20, 190, seed=seed + 1) - 0.5
    micro = value_noise_2d(h, w, 128, 128, seed=seed + 2) - 0.5
    weave = warp * 0.34 + weft * 0.34 + (slub_h * 0.65 + slub_v * 0.35) * slub_amp + micro * 0.14
    return np.clip(weave, 0.0, 1.0)


def save_pbr_maps(
    key,
    img,
    detail_img,
    weave,
    metal_img=None,
    rough_base=0.52,
    detail_rough=0.26,
    normal_strength=1.0,
    tex_size=512,
):
    albedo_file = f"{key}_albedo.png"
    normal_file = f"{key}_normal.png"
    rough_file = f"{key}_rough.png"
    metal_file = f"{key}_metal.png" if metal_img is not None else None

    img.resize((tex_size, tex_size), Image.LANCZOS).save(os.path.join(TMP_TEX, albedo_file))
    d_arr = np.asarray(detail_img.resize((tex_size, tex_size), Image.BILINEAR), dtype=np.float32) / 255.0
    w_arr = np.asarray(
        Image.fromarray(np.clip(weave * 255.0, 0, 255).astype(np.uint8), mode="L").resize((tex_size, tex_size), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0

    h_comb = np.clip(w_arr * 0.42 + d_arr * 0.58, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    rough = np.clip(rough_base * (1.0 - d_arr * 0.65) + detail_rough * (d_arr * 0.65) + (0.5 - w_arr) * 0.06, 0.16, 0.92)
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))

    if metal_img is not None and metal_file is not None:
        metal_img.resize((tex_size, tex_size), Image.BILINEAR).save(os.path.join(TMP_TEX, metal_file))

    return albedo_file, normal_file, rough_file, metal_file


def draw_floral_sprig(d, md, ed, cx, cy, scale=1.0, gold=(204, 158, 56), hi=(244, 212, 118), metal_val=210, alpha_col=235):
    """Ornate embroidered gold botanical floral sprig with petals, stem, and leaves."""
    r_pet = max(2, int(6 * scale))
    r_dist = max(3, int(9 * scale))
    # 5 petals around center
    for p in range(5):
        ang = p * (2.0 * math.pi / 5.0) - math.pi * 0.5
        px = cx + int(math.cos(ang) * r_dist)
        py = cy + int(math.sin(ang) * r_dist)
        d.ellipse([px - r_pet, py - r_pet, px + r_pet, py + r_pet], fill=(*gold, alpha_col), outline=(*hi, alpha_col))
        if md is not None:
            md.ellipse([px - r_pet, py - r_pet, px + r_pet, py + r_pet], fill=metal_val)
        ed.ellipse([px - r_pet, py - r_pet, px + r_pet, py + r_pet], fill=225)
    # Center bud
    rc = max(2, int(4 * scale))
    d.ellipse([cx - rc, cy - rc, cx + rc, cy + rc], fill=(*hi, alpha_col))
    ed.ellipse([cx - rc, cy - rc, cx + rc, cy + rc], fill=245)
    # Stem & twin leaves below
    stem_len = int(20 * scale)
    d.line([(cx, cy + rc), (cx, cy + stem_len)], fill=(*gold, alpha_col), width=max(1, int(2 * scale)))
    if md is not None:
        md.line([(cx, cy + rc), (cx, cy + stem_len)], fill=metal_val, width=max(1, int(2 * scale)))
    ed.line([(cx, cy + rc), (cx, cy + stem_len)], fill=210, width=max(1, int(2 * scale)))
    for sx in (-1, 1):
        lx = cx + sx * int(10 * scale)
        ly = cy + int(13 * scale)
        pts = [(cx, cy + int(14 * scale)), (lx, ly - int(4 * scale)), (lx + sx * int(5 * scale), ly + int(2 * scale)), (cx + sx * int(2 * scale), ly + int(4 * scale))]
        d.polygon(pts, fill=(*gold, alpha_col))
        if md is not None:
            md.polygon(pts, fill=metal_val)
        ed.polygon(pts, fill=215)


# 01: Deep Crimson / Burgundy Lustrous Silk-Satin
def make_01_crimson_satin_tex():
    W, H = 512, 512
    weave = make_silk_weave(H, W, slub_amp=0.14, freq=3.2, seed=24101)
    soft = value_noise_2d(H, W, 14, 14, seed=24102) - 0.5
    r = 114.0 + (weave - 0.5) * 14.0 + soft * 9.0
    g = 17.0 + (weave - 0.5) * 5.0 + soft * 3.0
    b = 22.0 + (weave - 0.5) * 5.0 + soft * 3.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 26)
    return save_pbr_maps("b24_01_crimson_satin", img, emb, weave, rough_base=0.35, detail_rough=0.28, normal_strength=0.72)


# 02a: Blush Pink Embroidered Floral Lace/Silk Bodice
def make_02_blush_lace_tex():
    W, H = 512, 512
    weave = make_silk_weave(H, W, slub_amp=0.18, freq=2.8, seed=24201)
    soft = value_noise_2d(H, W, 16, 16, seed=24202) - 0.5
    r = 222.0 + (weave - 0.5) * 10.0 + soft * 6.0
    g = 174.0 + (weave - 0.5) * 9.0 + soft * 5.0
    b = 170.0 + (weave - 0.5) * 9.0 + soft * 5.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 24)
    ed = ImageDraw.Draw(emb)

    # Delicate ivory-blush floral lace embroidery over the bodice
    step = 64
    for row_i, cy in enumerate(range(20, H, step)):
        off = (step // 2) if (row_i % 2 == 1) else 0
        for cx in range(off + 16, W, step):
            draw_floral_sprig(
                d, None, ed, cx % W, cy % H, scale=1.05,
                gold=(246, 232, 228), hi=(255, 248, 246), alpha_col=215,
            )
            # Fine lace connecting vine
            d.arc([cx - 24, cy - 18, cx + 24, cy + 26], 20, 160, fill=(244, 224, 220, 160), width=2)
            ed.arc([cx - 24, cy - 18, cx + 24, cy + 26], 20, 160, fill=180, width=2)

    return save_pbr_maps("b24_02_blush_lace", img, emb, weave, rough_base=0.52, detail_rough=0.40, normal_strength=1.18)


# 02b: Sheer Blush Pink Floral-Embroidered Net/Tulle (TRUE RGBA ALPHA!)
def make_02_sheer_cape_tex():
    W, H = 512, 512
    weave = make_silk_weave(H, W, slub_amp=0.10, freq=4.5, seed=24251)
    # Base sheer blush tulle net (translucent alpha ~ 68/255)
    img = Image.new("RGBA", (W, H), (228, 184, 180, 68))
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 20)
    ed = ImageDraw.Draw(emb)

    # Subtle diagonal tulle mesh diamond grid
    for k in range(-H, W + H, 14):
        d.line([(k, 0), (k + H, H)], fill=(236, 198, 194, 88), width=1)
        d.line([(k, H), (k + H, 0)], fill=(236, 198, 194, 88), width=1)

    # Crisp opaque/semi-opaque ivory-white embroidered floral motifs across the sheer cape
    step = 76
    for row_i, cy in enumerate(range(24, H, step)):
        off = (step // 2) if (row_i % 2 == 1) else 0
        for cx in range(off + 18, W, step):
            draw_floral_sprig(
                d, None, ed, cx % W, cy % H, scale=1.22,
                gold=(248, 236, 232), hi=(255, 250, 248), alpha_col=238,
            )
            # Scattered embroidered micro-dots / pearls on net
            for dx, dy in ((-22, -16), (24, -12), (-18, 22), (20, 18)):
                d.ellipse([cx + dx - 2, cy + dy - 2, cx + dx + 2, cy + dy + 2], fill=(252, 244, 240, 220))
                ed.ellipse([cx + dx - 2, cy + dy - 2, cx + dx + 2, cy + dy + 2], fill=215)

    albedo_file = "b24_02_sheer_cape_albedo.png"
    normal_file = "b24_02_sheer_cape_normal.png"
    rough_file = "b24_02_sheer_cape_rough.png"
    img.save(os.path.join(TMP_TEX, albedo_file))
    d_arr = np.asarray(emb, dtype=np.float32) / 255.0
    height_to_normal_png(np.clip(weave * 0.30 + d_arr * 0.70, 0.0, 1.0), os.path.join(TMP_TEX, normal_file), strength=1.15)
    rough = np.clip(0.56 * (1.0 - d_arr * 0.45) + 0.36 * (d_arr * 0.45), 0.25, 0.85)
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))
    return albedo_file, normal_file, rough_file, None


# 03: Deep Forest Green Gold-Floral Brocade Silk
def make_03_forest_brocade_tex():
    W, H = 512, 512
    weave = make_silk_weave(H, W, slub_amp=0.18, freq=2.6, seed=24301)
    soft = value_noise_2d(H, W, 16, 16, seed=24302) - 0.5
    r = 16.0 + (weave - 0.5) * 8.0 + soft * 4.0
    g = 52.0 + (weave - 0.5) * 11.0 + soft * 5.0
    b = 34.0 + (weave - 0.5) * 9.0 + soft * 4.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    metal = Image.new("L", (W, H), 12)
    md = ImageDraw.Draw(metal)
    emb = Image.new("L", (W, H), 24)
    ed = ImageDraw.Draw(emb)

    # Rich woven gold botanical floral & leafy motifs (matching Batch 24-03 reference)
    step = 68
    for row_i, cy in enumerate(range(22, H, step)):
        off = (step // 2) if (row_i % 2 == 1) else 0
        for cx in range(off + 16, W, step):
            draw_floral_sprig(
                d, md, ed, cx % W, cy % H, scale=1.18,
                gold=(200, 154, 48), hi=(244, 212, 114), metal_val=215, alpha_col=240,
            )
            # Delicate gold vine tendrils between motifs
            d.arc([cx - 26, cy - 22, cx + 26, cy + 28], 200, 340, fill=(186, 142, 44, 175), width=2)
            md.arc([cx - 26, cy - 22, cx + 26, cy + 28], 200, 340, fill=190, width=2)
            ed.arc([cx - 26, cy - 22, cx + 26, cy + 28], 200, 340, fill=190, width=2)

    return save_pbr_maps("b24_03_forest_brocade", img, emb, weave, metal_img=metal, rough_base=0.46, detail_rough=0.22, normal_strength=1.18)


# 04a: Deep Navy Inner Raw Silk
def make_04_navy_inner_tex():
    W, H = 512, 512
    weave = make_silk_weave(H, W, slub_amp=0.26, freq=2.4, seed=24401)
    soft = value_noise_2d(H, W, 16, 16, seed=24402) - 0.5
    r = 16.0 + (weave - 0.5) * 8.0 + soft * 4.0
    g = 28.0 + (weave - 0.5) * 10.0 + soft * 4.0
    b = 58.0 + (weave - 0.5) * 12.0 + soft * 5.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 26)
    return save_pbr_maps("b24_04_navy_inner", img, emb, weave, rough_base=0.54, detail_rough=0.46, normal_strength=0.92)


# 04b: Ornate Deep Navy & Dense Gold Baroque Brocade Jacket
def make_04_navy_gold_brocade_tex():
    W, H = 512, 512
    weave = make_silk_weave(H, W, slub_amp=0.16, freq=2.8, seed=24451)
    soft = value_noise_2d(H, W, 14, 14, seed=24452) - 0.5
    r = 15.0 + (weave - 0.5) * 7.0 + soft * 4.0
    g = 25.0 + (weave - 0.5) * 9.0 + soft * 4.0
    b = 52.0 + (weave - 0.5) * 11.0 + soft * 5.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    metal = Image.new("L", (W, H), 16)
    md = ImageDraw.Draw(metal)
    emb = Image.new("L", (W, H), 26)
    ed = ImageDraw.Draw(emb)

    # Dense royal baroque gold damask medallions & scrolling vines (matching Batch 24-04 reference)
    step = 56
    for row_i, cy in enumerate(range(18, H, step)):
        off = (step // 2) if (row_i % 2 == 1) else 0
        for cx in range(off + 14, W, step):
            # Ornate ogee diamond frame
            pts = [(cx, cy - 22), (cx + 18, cy), (cx, cy + 22), (cx - 18, cy)]
            d.polygon(pts, outline=(212, 166, 60, 235), width=2)
            md.polygon(pts, outline=215, width=2)
            ed.polygon(pts, outline=220, width=2)
            draw_floral_sprig(
                d, md, ed, cx % W, (cy - 4) % H, scale=0.92,
                gold=(212, 168, 62), hi=(248, 218, 124), metal_val=222, alpha_col=245,
            )

    return save_pbr_maps("b24_04_navy_gold_brocade", img, emb, weave, metal_img=metal, rough_base=0.44, detail_rough=0.22, normal_strength=1.22)


# 05: Warm Cream / Ivory Lustrous Silk-Satin
def make_05_ivory_satin_tex():
    W, H = 512, 512
    weave = make_silk_weave(H, W, slub_amp=0.14, freq=3.0, seed=24501)
    soft = value_noise_2d(H, W, 16, 16, seed=24502) - 0.5
    r = 236.0 + (weave - 0.5) * 9.0 + soft * 6.0
    g = 225.0 + (weave - 0.5) * 9.0 + soft * 6.0
    b = 205.0 + (weave - 0.5) * 8.0 + soft * 5.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 24)
    return save_pbr_maps("b24_05_ivory_satin", img, emb, weave, rough_base=0.34, detail_rough=0.26, normal_strength=0.72)


# 06: Deep Plum / Rich Wine Matte Silk-Crepe
def make_06_plum_crepe_tex():
    W, H = 512, 512
    weave = make_silk_weave(H, W, slub_amp=0.24, freq=3.6, seed=24601)
    soft = value_noise_2d(H, W, 18, 18, seed=24602) - 0.5
    r = 88.0 + (weave - 0.5) * 11.0 + soft * 6.0
    g = 28.0 + (weave - 0.5) * 7.0 + soft * 4.0
    b = 62.0 + (weave - 0.5) * 9.0 + soft * 5.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 28)
    return save_pbr_maps("b24_06_plum_crepe", img, emb, weave, rough_base=0.52, detail_rough=0.44, normal_strength=0.92)


# Shared Cream Kerala Drape Skirt texture (matching Batch 23 & reference collage)
def make_ref_cream_skirt_tex():
    W, H = 512, 512
    weave = make_silk_weave(H, W, slub_amp=0.28, freq=2.0, seed=24991)
    soft = value_noise_2d(H, W, 16, 16, seed=24992) - 0.5
    r = 240.0 + (weave - 0.5) * 10.0 + soft * 6.0
    g = 232.0 + (weave - 0.5) * 10.0 + soft * 6.0
    b = 212.0 + (weave - 0.5) * 9.0 + soft * 5.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    metal = Image.new("L", (W, H), 0)
    md = ImageDraw.Draw(metal)
    emb = Image.new("L", (W, H), 24)
    ed = ImageDraw.Draw(emb)

    d.rectangle([0, H - 46, W, H - 8], fill=(204, 158, 52, 250))
    md.rectangle([0, H - 46, W, H - 8], fill=212)
    ed.rectangle([0, H - 46, W, H - 8], fill=180)
    d.rectangle([0, H - 52, W, H - 48], fill=(204, 158, 52, 220))
    md.rectangle([0, H - 52, W, H - 48], fill=190)
    d.rectangle([0, 6, W, 14], fill=(214, 174, 72, 185))
    md.rectangle([0, 6, W, 14], fill=170)

    return save_pbr_maps("b24_ref_skirt", img, emb, weave, metal_img=metal, rough_base=0.66, detail_rough=0.24, normal_strength=0.90)


TEX_01_CRIMSON = make_01_crimson_satin_tex()
TEX_02_BLUSH = make_02_blush_lace_tex()
TEX_02_CAPE = make_02_sheer_cape_tex()
TEX_03_FOREST = make_03_forest_brocade_tex()
TEX_04_NAVY_INNER = make_04_navy_inner_tex()
TEX_04_NAVY_GOLD = make_04_navy_gold_brocade_tex()
TEX_05_IVORY = make_05_ivory_satin_tex()
TEX_06_PLUM = make_06_plum_crepe_tex()
TEX_REF_SKIRT = make_ref_cream_skirt_tex()


def load_packed_image(filename, colorspace="sRGB"):
    path = os.path.join(TMP_TEX, filename)
    img = bpy.data.images.load(path, check_existing=True)
    img.colorspace_settings.name = colorspace
    img.pack()
    return img


def make_blouse_mat(
    name,
    base_color=(1.0, 1.0, 1.0),
    roughness=0.50,
    metallic=0.0,
    sheen=0.40,
    alpha=1.0,
    tex_tuple=None,
    uv_scale=(1.0, 1.0),
    normal_strength=0.45,
    use_tex_alpha=False,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = False
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
    if alpha < 0.99 or use_tex_alpha:
        mat.blend_method = 'BLEND'
    if sheen > 0.0 and "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = sheen

    if tex_tuple is not None:
        albedo_file, normal_file, rough_file, metal_file = tex_tuple
        tc = nt.nodes.new("ShaderNodeTexCoord")
        mapping = nt.nodes.new("ShaderNodeMapping")
        mapping.inputs["Scale"].default_value = (uv_scale[0], uv_scale[1], 1.0)
        nt.links.new(tc.outputs["UV"], mapping.inputs["Vector"])

        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = load_packed_image(albedo_file, "sRGB")
        nt.links.new(mapping.outputs["Vector"], tn.inputs["Vector"])
        nt.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])
        if use_tex_alpha and "Alpha" in bsdf.inputs:
            nt.links.new(tn.outputs["Alpha"], bsdf.inputs["Alpha"])

        rn = nt.nodes.new("ShaderNodeTexImage")
        rn.image = load_packed_image(rough_file, "Non-Color")
        nt.links.new(mapping.outputs["Vector"], rn.inputs["Vector"])
        nt.links.new(rn.outputs["Color"], bsdf.inputs["Roughness"])

        if metal_file is not None:
            mn = nt.nodes.new("ShaderNodeTexImage")
            mn.image = load_packed_image(metal_file, "Non-Color")
            nt.links.new(mapping.outputs["Vector"], mn.inputs["Vector"])
            nt.links.new(mn.outputs["Color"], bsdf.inputs["Metallic"])

        nn = nt.nodes.new("ShaderNodeTexImage")
        nn.image = load_packed_image(normal_file, "Non-Color")
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = normal_strength
        nt.links.new(mapping.outputs["Vector"], nn.inputs["Vector"])
        nt.links.new(nn.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


# Materials for Batch 24 Designer Blouses
MAT_GOLD_PIPING = make_blouse_mat("Mat_Blouse24_GoldPiping", base_color=(0.84, 0.65, 0.24), roughness=0.22, metallic=0.86, sheen=0.25)
MAT_GOLD_HOOK = make_blouse_mat("Mat_Blouse24_GoldHook", base_color=(0.86, 0.68, 0.28), roughness=0.20, metallic=0.90, sheen=0.20)

MAT_01_CRIMSON = make_blouse_mat("Mat_Blouse24_01_CrimsonSatin", roughness=0.35, sheen=0.62, tex_tuple=TEX_01_CRIMSON, uv_scale=(2.2, 1.8), normal_strength=0.36)

MAT_02_BLUSH = make_blouse_mat("Mat_Blouse24_02_BlushLace", roughness=0.52, sheen=0.45, tex_tuple=TEX_02_BLUSH, uv_scale=(2.4, 1.8), normal_strength=0.58)
MAT_02_SHEER_CAPE = make_blouse_mat("Mat_Blouse24_02_SheerFloralNet", roughness=0.48, sheen=0.55, tex_tuple=TEX_02_CAPE, uv_scale=(2.2, 1.8), normal_strength=0.55, use_tex_alpha=True)
MAT_02_PEARL = make_blouse_mat("Mat_Blouse24_02_BlushPearl", base_color=(0.95, 0.88, 0.86), roughness=0.20, metallic=0.10, sheen=0.30)

MAT_03_FOREST = make_blouse_mat("Mat_Blouse24_03_ForestBrocade", roughness=0.46, sheen=0.52, tex_tuple=TEX_03_FOREST, uv_scale=(2.4, 2.0), normal_strength=0.58)
MAT_03_FOREST_SL = make_blouse_mat("Mat_Blouse24_03_ForestSleeve", roughness=0.46, sheen=0.52, tex_tuple=TEX_03_FOREST, uv_scale=(1.3, 2.0), normal_strength=0.56)

MAT_04_NAVY_INNER = make_blouse_mat("Mat_Blouse24_04_NavyInner", roughness=0.54, sheen=0.40, tex_tuple=TEX_04_NAVY_INNER, uv_scale=(2.0, 1.6), normal_strength=0.44)
MAT_04_JACKET = make_blouse_mat("Mat_Blouse24_04_NavyGoldBrocade", roughness=0.44, sheen=0.56, tex_tuple=TEX_04_NAVY_GOLD, uv_scale=(2.6, 2.2), normal_strength=0.60)

MAT_05_IVORY = make_blouse_mat("Mat_Blouse24_05_IvorySatin", roughness=0.34, sheen=0.64, tex_tuple=TEX_05_IVORY, uv_scale=(2.2, 1.8), normal_strength=0.34)
MAT_05_BTN = make_blouse_mat("Mat_Blouse24_05_IvoryButton", base_color=(0.91, 0.87, 0.79), roughness=0.32, metallic=0.04, sheen=0.55)

MAT_06_PLUM = make_blouse_mat("Mat_Blouse24_06_PlumCrepe", roughness=0.52, sheen=0.48, tex_tuple=TEX_06_PLUM, uv_scale=(2.2, 1.8), normal_strength=0.46)

MAT_REF_SKIRT = make_blouse_mat("Mat_Blouse24_RefCreamSkirt", roughness=0.66, sheen=0.28, tex_tuple=TEX_REF_SKIRT, uv_scale=(2.4, 1.0), normal_strength=0.44)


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
# 2. GEOMETRY, CUTOUT, TRIM & SKINNING HELPERS
# ============================================================
def smoothstep(edge0, edge1, x):
    if edge0 > edge1:
        t = max(0.0, min(1.0, (edge0 - x) / max(1e-6, edge0 - edge1)))
    else:
        t = max(0.0, min(1.0, (x - edge0) / max(1e-6, edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def bust_offset(x, z, sa, amp=0.0415):
    if sa >= -0.08:
        return 0.0
    dy = 0.0
    for sx in (1.0, -1.0):
        dx = (x - sx * 0.064) / 0.067
        dz = (z - 1.195) / 0.070
        d2 = dx * dx + dz * dz
        if d2 < 1.0:
            dy -= ((1.0 - d2) ** 1.85) * amp
    return dy


def eval_blouse_surface(z, ang, bust_amp=0.0392, rad_pad=0.0):
    """Evaluate exact (x, y) on Sishna's tailored torso surface at height z and angle ang (pi/2 = back, 3pi/2 = front)."""
    rings = [
        (0.955,  0.000, 0.150, 0.102, 0.015, 0.008),
        (1.004, -0.004, 0.132, 0.091, 0.005, 0.007),
        (1.060, -0.005, 0.128, 0.088, 0.003, 0.008),
        (1.080, -0.005, 0.130, 0.090, 0.003, 0.009),
        (1.130, -0.005, 0.139, 0.098, 0.004, 0.011),
        (1.195, -0.007, 0.151, 0.105, 0.004, 0.014),
        (1.268, -0.004, 0.155, 0.096, 0.004, 0.010),
        (1.324, -0.001, 0.148, 0.079, 0.003, 0.005),
        (1.352,  0.001, 0.118, 0.066, 0.003, 0.003),
        (1.380,  0.003, 0.062, 0.058, 0.002, 0.002),
        (1.410,  0.004, 0.056, 0.054, 0.002, 0.002),
    ]
    if z <= rings[0][0]:
        _, cy, rx, ry, bb, fb = rings[0]
    elif z >= rings[-1][0]:
        _, cy, rx, ry, bb, fb = rings[-1]
    else:
        for i in range(len(rings) - 1):
            z0 = rings[i][0]
            z1 = rings[i + 1][0]
            if z0 <= z <= z1:
                t = (z - z0) / max(1e-6, z1 - z0)
                cy = rings[i][1] * (1 - t) + rings[i + 1][1] * t
                rx = rings[i][2] * (1 - t) + rings[i + 1][2] * t
                ry = rings[i][3] * (1 - t) + rings[i + 1][3] * t
                bb = rings[i][4] * (1 - t) + rings[i + 1][4] * t
                fb = rings[i][5] * (1 - t) + rings[i + 1][5] * t
                break

    ca, sa = math.cos(ang), math.sin(ang)
    x = (rx + rad_pad) * ca
    y = cy + (ry + rad_pad) * sa
    if sa < 0.0:
        front_w = (-sa) ** 1.6 * (0.68 + 0.32 * (1.0 - ca * ca))
        y -= fb * front_w
    else:
        y += bb * (sa ** 1.4)
    y += bust_offset(x, z, sa, amp=bust_amp)
    return x, y


def eval_arm_center(sx, z):
    """Exact arm centerline following UpperArm (1.33->1.07) and Forearm (1.07->0.83)."""
    if z >= 1.07:
        t = (1.33 - z) / (1.33 - 1.07)
        x = sx * (0.154 + (0.206 - 0.154) * t)
        y = 0.001 + 0.003 * t
    else:
        t = (1.07 - z) / (1.07 - 0.83)
        x = sx * (0.206 + (0.244 - 0.206) * t)
        y = 0.004 + (-0.010 - 0.004) * t
    return (x, y, z)


def eval_arm_rad(z):
    """Smooth anatomical arm radius from shoulder down to wrist."""
    if z >= 1.07:
        t = max(0.0, min(1.0, (1.30 - z) / 0.23))
        return 0.0475 - 0.0082 * t
    else:
        t = max(0.0, min(1.0, (1.07 - z) / 0.24))
        return 0.0393 - 0.0115 * t


def create_blouse_bodice(
    name,
    mat,
    z_bot=1.076,
    z_top=1.352,
    segs=92,
    nz=26,
    sculpt_fn=None,
    cutout_fn=None,
    solidify=0.0022,
    subdiv=0,
    rad_pad=0.0,
    bust_amp=0.0392,
):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    rings = []
    for iz in range(nz):
        tv = iz / (nz - 1)
        zc = z_bot + tv * (z_top - z_bot)
        ring = []
        for i in range(segs):
            u = i / segs
            ang = math.pi * 0.5 + 2.0 * math.pi * u
            ca, sa = math.cos(ang), math.sin(ang)
            x, y = eval_blouse_surface(zc, ang, bust_amp=bust_amp, rad_pad=rad_pad)
            z_mod = zc
            if sculpt_fn is not None:
                x, y, z_mod = sculpt_fn(x, y, zc, ca, sa, ang, tv)
            ring.append(bm.verts.new((x, y, z_mod)))
        rings.append(ring)

    for iz in range(nz - 1):
        r0, r1 = rings[iz], rings[iz + 1]
        v0 = iz / (nz - 1)
        v1 = (iz + 1) / (nz - 1)
        for i in range(segs):
            ni = (i + 1) % segs
            v_quad = (r0[i], r0[ni], r1[ni], r1[i])
            if cutout_fn is not None:
                cx = sum(v.co.x for v in v_quad) * 0.25
                cy = sum(v.co.y for v in v_quad) * 0.25
                cz = sum(v.co.z for v in v_quad) * 0.25
                if cutout_fn(cx, cy, cz):
                    continue
            f = bm.faces.new(v_quad)
            f.smooth = True
            u0 = i / segs
            u1 = (i + 1) / segs
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)

    unused = [v for v in bm.verts if not v.link_faces]
    if unused:
        bmesh.ops.delete(bm, geom=unused, context='VERTS')

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)

    if solidify > 0.0:
        smod = obj.modifiers.new("Solidify", 'SOLIDIFY')
        smod.thickness = solidify
        smod.offset = -0.35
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


def create_ribbon_strip(name, center_pts, width, mat, solidify=0.0024, subdiv=0):
    """Creates a flat fabric strap/ribbon following a 3D path with automatic surface-normal orientation."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    n = len(center_pts)
    rows = []
    for i, (pt, side_vec) in enumerate(center_pts):
        p = Vector(pt)
        sv = Vector(side_vec).normalized()
        vL = bm.verts.new(p - sv * (width * 0.5))
        vM = bm.verts.new(p)
        vR = bm.verts.new(p + sv * (width * 0.5))
        rows.append((vL, vM, vR))
    for i in range(n - 1):
        v0 = i / max(1, n - 1)
        v1 = (i + 1) / max(1, n - 1)
        for j in range(2):
            f = bm.faces.new((rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (j * 0.5, v0)
            f.loops[1][uv_layer].uv = ((j + 1) * 0.5, v0)
            f.loops[2][uv_layer].uv = ((j + 1) * 0.5, v1)
            f.loops[3][uv_layer].uv = (j * 0.5, v1)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    if solidify > 0.0:
        smod = obj.modifiers.new("Solidify", 'SOLIDIFY')
        smod.thickness = solidify
        smod.offset = 0.0
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=smod.name)
    if subdiv > 0:
        mod = obj.modifiers.new("Subsurf", 'SUBSURF')
        mod.levels = subdiv
        mod.render_levels = subdiv
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj


def create_button(name, pos, radius, mat, scale_y=0.52):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=radius)
    for v in bm.verts:
        v.co.y *= scale_y
        v.co += Vector(pos)
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def build_hook_and_eye_row(name, z_bot, z_top, count, mat_placket, mat_hook, rad_pad=0.0024):
    """Vertical center-back hook-and-eye closure placket + metallic fasteners."""
    parts = []
    cb_pts = []
    for i in range(7):
        zc = z_bot + (i / 6.0) * (z_top - z_bot)
        xb, yb = eval_blouse_surface(zc, math.pi * 0.5, rad_pad=rad_pad)
        cb_pts.append(((xb, yb, zc), 0.0046, 0.0018))
    parts.append(create_tube_along_points(f"{name}_placket", cb_pts, mat_placket, segs=8, cap_start=True, cap_end=True, subdiv=0))
    for i in range(count):
        t = (i + 0.5) / count
        zc = z_bot + t * (z_top - z_bot)
        xb, yb = eval_blouse_surface(zc, math.pi * 0.5, rad_pad=rad_pad + 0.0016)
        parts.append(create_button(f"{name}_hook_{i}", (xb, yb, zc), 0.0022, mat_hook, scale_y=0.45))
    return parts


def assign_weights(obj, weight_fn):
    groups = {}
    for v in obj.data.vertices:
        wdict = weight_fn(v.co.x, v.co.y, v.co.z)
        total = sum(wdict.values())
        if total <= 1e-6:
            wdict = {"Chest": 1.0}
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
        return {"Chest": 1.0 - t * 0.58, "Neck": t * 0.58}
    if z > 1.13:
        t = smoothstep(1.13, 1.24, z)
        w = {"Chest": t, "Spine": 1.0 - t}
        if abs(x) > 0.125 and z > 1.22:
            sh = smoothstep(0.125, 0.165, abs(x)) * smoothstep(1.22, 1.32, z) * 0.42
            bname = "Shoulder_L" if x >= 0 else "Shoulder_R"
            w = {"Chest": w["Chest"] * (1.0 - sh), "Spine": w["Spine"] * (1.0 - sh), bname: sh}
        return w
    if z > 0.96:
        t = smoothstep(0.96, 1.13, z)
        return {"Spine": t, "Hips": 1.0 - t}
    return {"Hips": 1.0}


def peplum_weights(x, y, z):
    """Blend waist peplum smoothly from Spine/Hips into Skirt physics bones so it sways gracefully."""
    if z >= 1.075:
        return torso_weights(x, y, z)
    ang = math.atan2(y, x)
    w_front = max(0.0, -math.sin(ang)) ** 1.4
    w_back = max(0.0, math.sin(ang)) ** 1.4
    w_l = max(0.0, math.cos(ang)) ** 1.4
    w_r = max(0.0, -math.cos(ang)) ** 1.4
    s_tot = max(1e-5, w_front + w_back + w_l + w_r)
    phys = smoothstep(1.075, 0.960, z) * 0.36
    base = 1.0 - phys
    t_sp = smoothstep(0.960, 1.075, z)
    return {
        "Spine": base * t_sp,
        "Hips": base * (1.0 - t_sp),
        "Skirt_Front": phys * w_front / s_tot,
        "Skirt_Back": phys * w_back / s_tot,
        "Skirt_L": phys * w_l / s_tot,
        "Skirt_R": phys * w_r / s_tot,
    }


def make_arm_weights(sx):
    sh = "Shoulder_L" if sx > 0 else "Shoulder_R"
    ua = "UpperArm_L" if sx > 0 else "UpperArm_R"
    fa = "Forearm_L" if sx > 0 else "Forearm_R"
    ha = "Hand_L" if sx > 0 else "Hand_R"

    def fn(x, y, z):
        ax = abs(x)
        if z > 1.23 and ax < 0.184:
            t = smoothstep(0.118, 0.184, ax)
            sh_w = math.sin(t * math.pi) * 0.34
            chest_w = max(0.0, (1.0 - t) * (1.0 - sh_w * 0.5))
            arm_w = max(0.0, t * (1.0 - sh_w * 0.5))
            return {"Chest": chest_w, sh: sh_w, ua: arm_w}
        elif z > 1.125:
            return {ua: 1.0}
        elif z > 0.875:
            t = smoothstep(1.125, 1.015, z)
            return {ua: 1.0 - t, fa: t}
        else:
            t = smoothstep(0.875, 0.825, z)
            return {fa: 1.0 - t * 0.35, ha: t * 0.35}

    return fn


def make_cape_weights(sx):
    """Smooth cape-sleeve weighting so sheer cape follows shoulder/arm lift with airy drape."""
    sh = "Shoulder_L" if sx > 0 else "Shoulder_R"
    ua = "UpperArm_L" if sx > 0 else "UpperArm_R"

    def fn(x, y, z):
        ax = abs(x)
        t_arm = smoothstep(0.115, 0.215, ax)
        t_drop = smoothstep(1.34, 1.10, z)
        w_ua = t_arm * (0.55 + 0.25 * t_drop)
        w_sh = t_arm * 0.22
        w_ch = max(0.05, 1.0 - w_ua - w_sh)
        return {"Chest": w_ch, sh: w_sh, ua: w_ua}

    return fn


def skirt_weights(x, y, z):
    if z >= 0.92:
        return torso_weights(x, y, z)
    w_left = smoothstep(-0.05, 0.05, x)
    w_right = 1.0 - w_left
    ang = math.atan2(y, x)
    w_front = max(0.0, -math.sin(ang)) ** 1.4
    w_back = max(0.0, math.sin(ang)) ** 1.4
    w_l = max(0.0, math.cos(ang)) ** 1.4
    w_r = max(0.0, -math.cos(ang)) ** 1.4
    s_tot = max(1e-5, w_front + w_back + w_l + w_r)
    phys_t = smoothstep(0.88, 0.24, z) * 0.42
    if z > 0.76:
        t = smoothstep(0.92, 0.76, z) * 0.85
        leg_s = t * (1.0 - phys_t)
        hip_s = (1.0 - t) * (1.0 - phys_t)
        return {
            "Hips": hip_s,
            "Thigh_L": leg_s * w_left,
            "Thigh_R": leg_s * w_right,
            "Skirt_Front": phys_t * w_front / s_tot,
            "Skirt_Back": phys_t * w_back / s_tot,
            "Skirt_L": phys_t * w_l / s_tot,
            "Skirt_R": phys_t * w_r / s_tot,
        }
    elif z > 0.46:
        leg_s = 0.90 * (1.0 - phys_t)
        hip_s = 0.10 * (1.0 - phys_t)
        return {
            "Hips": hip_s,
            "Thigh_L": leg_s * w_left,
            "Thigh_R": leg_s * w_right,
            "Skirt_Front": phys_t * w_front / s_tot,
            "Skirt_Back": phys_t * w_back / s_tot,
            "Skirt_L": phys_t * w_l / s_tot,
            "Skirt_R": phys_t * w_r / s_tot,
        }
    else:
        shin_t = smoothstep(0.46, 0.18, z)
        rem = 1.0 - phys_t
        return {
            "Hips": rem * 0.08,
            "Thigh_L": rem * 0.92 * (1.0 - 0.50 * shin_t) * w_left,
            "Thigh_R": rem * 0.92 * (1.0 - 0.50 * shin_t) * w_right,
            "Shin_L": rem * 0.92 * (0.50 * shin_t) * w_left,
            "Shin_R": rem * 0.92 * (0.50 * shin_t) * w_right,
            "Skirt_Front": phys_t * w_front / s_tot,
            "Skirt_Back": phys_t * w_back / s_tot,
            "Skirt_L": phys_t * w_l / s_tot,
            "Skirt_R": phys_t * w_r / s_tot,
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


# ============================================================
# 3. SIX UNIQUE BATCH 24 DESIGNER & SPECIAL BLOUSE BUILDERS
# ============================================================

# ------------------------------------------------------------
# 24-01: CORSET-INSPIRED SAREE BLOUSE
# ------------------------------------------------------------
def build_24_01_corset():
    name = "blouse_24_01_corset"
    parts = []

    def corset_top_z(ca, sa, x):
        # Front: sculpted sweetheart bustline peaking over bust cups & dipping cleanly at center notch
        if sa < 0.0:
            w_f = smoothstep(0.0, -0.45, sa)
            # Bust peak at |x| ~ 0.068, dip at x=0, curving gently down toward underarms
            cup_peak = 0.022 * math.exp(-((abs(x) - 0.068) / 0.042) ** 2)
            center_dip = 0.036 * math.exp(-((x / 0.028) ** 2))
            z_front = 1.268 + cup_peak - center_dip
            z_side = 1.244
            return z_side * (1.0 - w_f) + z_front * w_f
        else:
            # Straight open-upper-back horizontal band at z ~ 1.202, rising smoothly to underarms
            w_b = smoothstep(0.0, 0.50, sa)
            return 1.244 * (1.0 - w_b) + 1.202 * w_b

    def corset_bot_z(ca, sa, x):
        # Front pointed corset V-hem dipping to z=1.036 at center front; straight horizontal z=1.084 across sides & back
        if sa < -0.10:
            w_f = smoothstep(-0.10, -0.75, sa)
            v_tip = max(0.0, 1.0 - abs(x) / 0.115) ** 1.15
            return 1.084 - 0.048 * v_tip * w_f
        return 1.084

    def sculpt_01(x, y, z, ca, sa, ang, tv):
        zt = corset_top_z(ca, sa, x)
        zb = corset_bot_z(ca, sa, x)
        z_new = zb + tv * (zt - zb)
        # Re-evaluate surface at exact z_new so bust & waist contour are 100% skin-hugging
        xn, yn = eval_blouse_surface(z_new, ang, bust_amp=0.0415, rad_pad=0.0012)
        return (xn, yn, z_new)

    body = create_blouse_bodice(
        name + "_body", MAT_01_CRIMSON, z_bot=1.084, z_top=1.280, segs=96, nz=24,
        sculpt_fn=sculpt_01, solidify=0.0024,
    )
    assign_weights(body, torso_weights)
    parts.append(body)

    # Gold piping along sweetheart top edge & pointed V-hem
    top_pts = []
    bot_pts = []
    segs_p = 88
    for i in range(segs_p + 1):
        ang = math.pi * 0.5 + 2.0 * math.pi * (i % segs_p) / segs_p
        ca, sa = math.cos(ang), math.sin(ang)
        x0, _ = eval_blouse_surface(1.22, ang, bust_amp=0.0415, rad_pad=0.0026)
        zt = corset_top_z(ca, sa, x0)
        zb = corset_bot_z(ca, sa, x0)
        xt, yt = eval_blouse_surface(zt, ang, bust_amp=0.0415, rad_pad=0.0028)
        xb, yb = eval_blouse_surface(zb, ang, bust_amp=0.0415, rad_pad=0.0028)
        top_pts.append(((xt, yt, zt), 0.0024, 0.0024))
        bot_pts.append(((xb, yb, zb), 0.0022, 0.0022))
    top_pip = create_tube_along_points(name + "_toppip", top_pts, MAT_GOLD_PIPING, segs=8, subdiv=0)
    bot_pip = create_tube_along_points(name + "_botpip", bot_pts, MAT_GOLD_PIPING, segs=8, subdiv=0)
    assign_weights(top_pip, torso_weights)
    assign_weights(bot_pip, torso_weights)
    parts.extend([top_pip, bot_pip])

    # Vertical gold corset boning channels (5 on front, 4 on back)
    boning_angles = [
        math.pi * 1.5,            # Center front
        math.pi * 1.5 - 0.38,     # Front right princess
        math.pi * 1.5 + 0.38,     # Front left princess
        math.pi * 1.5 - 0.78,     # Front right side
        math.pi * 1.5 + 0.78,     # Front left side
        math.pi * 0.5 - 0.42,     # Back right
        math.pi * 0.5 + 0.42,     # Back left
        math.pi * 0.5 - 0.85,     # Back right side
        math.pi * 0.5 + 0.85,     # Back left side
    ]
    for bi, bang in enumerate(boning_angles):
        ca, sa = math.cos(bang), math.sin(bang)
        x0, _ = eval_blouse_surface(1.20, bang, bust_amp=0.0415, rad_pad=0.0026)
        zt = corset_top_z(ca, sa, x0)
        zb = corset_bot_z(ca, sa, x0)
        b_pts = []
        for k in range(12):
            tv = k / 11.0
            zc = zb + tv * (zt - zb)
            xb, yb = eval_blouse_surface(zc, bang, bust_amp=0.0415, rad_pad=0.0028)
            b_pts.append(((xb, yb, zc), 0.0019, 0.0019))
        bn = create_tube_along_points(name + f"_bone_{bi}", b_pts, MAT_GOLD_PIPING, segs=6, cap_start=True, cap_end=True, subdiv=0)
        assign_weights(bn, torso_weights)
        parts.append(bn)

    # Wide tailored crimson shoulder straps arching cleanly over both shoulders (zero skin clipping!)
    for sx, stag in ((1.0, "L"), (-1.0, "R")):
        strap_pts = []
        path_spec = [
            (sx * 0.088, -0.098, 1.274),
            (sx * 0.092, -0.088, 1.304),
            (sx * 0.098, -0.068, 1.338),
            (sx * 0.102, -0.036, 1.365),
            (sx * 0.104,  0.000, 1.374),
            (sx * 0.102,  0.036, 1.362),
            (sx * 0.098,  0.064, 1.336),
            (sx * 0.094,  0.082, 1.302),
            (sx * 0.090,  0.092, 1.266),
            (sx * 0.086,  0.096, 1.230),
            (sx * 0.084,  0.096, 1.198),
        ]
        for pt in path_spec:
            strap_pts.append((pt, (1.0, 0.0, 0.0)))
        strap = create_ribbon_strip(name + f"_strap_{stag}", strap_pts, width=0.020, mat=MAT_01_CRIMSON, solidify=0.0030, subdiv=1)
        assign_weights(strap, torso_weights)
        parts.append(strap)

    # Center-back vertical hook-and-eye closure placket + 7 gold fasteners
    he_parts = build_hook_and_eye_row(name + "_back", 1.086, 1.200, 7, MAT_01_CRIMSON, MAT_GOLD_HOOK, rad_pad=0.0026)
    for hp in he_parts:
        assign_weights(hp, torso_weights)
        parts.append(hp)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 24-02: CAPE-SLEEVE BLOUSE (BLUSH LACE + SHEER FLORAL CAPE & KEYHOLE BACK)
# ------------------------------------------------------------
def build_24_02_cape_sleeve():
    name = "blouse_24_02_cape_sleeve"
    parts = []

    # 1. Opaque blush-pink embroidered sweetheart bodice (front sweetheart + lower back waist band)
    def opaque_top_z(ca, sa, x):
        if sa < 0.0:
            w_f = smoothstep(0.0, -0.45, sa)
            cup_peak = 0.016 * math.exp(-((abs(x) - 0.062) / 0.042) ** 2)
            center_dip = 0.026 * math.exp(-((x / 0.025) ** 2))
            z_front = 1.266 + cup_peak - center_dip
            z_side = 1.230
            return z_side * (1.0 - w_f) + z_front * w_f
        else:
            # Drops down to opaque horizontal waist band at z ~ 1.132 across the back
            w_b = smoothstep(0.0, 0.42, sa)
            return 1.230 * (1.0 - w_b) + 1.134 * w_b

    def sculpt_02_opaque(x, y, z, ca, sa, ang, tv):
        zt = opaque_top_z(ca, sa, x)
        zb = 1.076
        z_new = zb + tv * (zt - zb)
        xn, yn = eval_blouse_surface(z_new, ang, bust_amp=0.0398, rad_pad=0.0008)
        return (xn, yn, z_new)

    bodice = create_blouse_bodice(
        name + "_bodice", MAT_02_BLUSH, z_bot=1.076, z_top=1.275, segs=92, nz=22,
        sculpt_fn=sculpt_02_opaque, solidify=0.0022,
    )
    assign_weights(bodice, torso_weights)
    parts.append(bodice)

    # Center-back hook-and-eye closure on the lower blush waist band
    he_parts = build_hook_and_eye_row(name + "_back", 1.078, 1.132, 3, MAT_02_BLUSH, MAT_GOLD_HOOK, rad_pad=0.0022)
    for hp in he_parts:
        assign_weights(hp, torso_weights)
        parts.append(hp)

    # 2. Sheer floral-embroidered illusion back & shoulder yoke with TALL TRIANGULAR KEYHOLE CUTOUT!
    def cutout_02_sheer(cx, cy, cz):
        # Remove front chest area (keep sheer yoke only on shoulders/upper chest edges & full back)
        if cy < -0.020:
            # Keep only thin sheer shoulder straps in front (|x| > 0.088 and cz > 1.235)
            if abs(cx) < 0.088 or cz < 1.230:
                return True
        # Tall dramatic triangular open-back keyhole (y > 0.02, z = 1.135 .. 1.340)
        if cy > 0.020 and 1.135 <= cz <= 1.342:
            tz = (cz - 1.135) / (1.342 - 1.135)  # 0 at wide base, 1 at top apex
            half_w = 0.068 * (1.0 - tz)
            if abs(cx) < half_w:
                return True
        return False

    sheer_yoke = create_blouse_bodice(
        name + "_sheer_yoke", MAT_02_SHEER_CAPE, z_bot=1.132, z_top=1.352, segs=96, nz=26,
        sculpt_fn=None, cutout_fn=cutout_02_sheer, solidify=0.0008, rad_pad=0.0024,
    )
    assign_weights(sheer_yoke, torso_weights)
    parts.append(sheer_yoke)

    # Delicate blush pearl button at the top nape apex of the triangular keyhole
    _, yb_nape = eval_blouse_surface(1.346, math.pi * 0.5, rad_pad=0.0040)
    nape_btn = create_button(name + "_nape_btn", (0.0, yb_nape, 1.346), 0.0046, MAT_02_PEARL)
    assign_weights(nape_btn, torso_weights)
    parts.append(nape_btn)

    # 3. Flowing Sheer Floral-Embroidered Split Cape Sleeves (draping smoothly over shoulders & upper arms)
    for sx, stag in ((1.0, "L"), (-1.0, "R")):
        mesh = bpy.data.meshes.new(f"{name}_cape_{stag}")
        obj = bpy.data.objects.new(f"{name}_cape_{stag}", mesh)
        bpy.context.collection.objects.link(obj)
        bm = bmesh.new()
        uv_layer = bm.loops.layers.uv.new("UVMap")

        n_u = 24  # wrap angle from front-shoulder around outer arm to back-shoulder
        n_v = 18  # vertical drape from shoulder top (v=0) down to flowing hem (v=1)
        grid = []
        for iv in range(n_v):
            tv = iv / (n_v - 1)
            row = []
            for iu in range(n_u):
                tu = iu / (n_u - 1)
                # Angle around outer arm: -0.45*pi (front-inner) -> 0 (outer deltoid) -> +0.58*pi (back-inner)
                theta = -0.42 * math.pi + tu * (1.02 * math.pi)
                # Hem dips slightly lower in the back & outer arm, shorter at front slit (matching reference!)
                hem_z = 1.072 - 0.042 * math.sin(tu * math.pi) - 0.025 * tu
                z_top = 1.368 - 0.014 * (1.0 - math.sin(tu * math.pi))
                zc = z_top * (1.0 - tv) + hem_z * tv

                # Follow shoulder & upper arm outward, draping softly downward like sheer embroidered tulle
                ax_c, ay_c, _ = eval_arm_center(sx, max(1.07, zc))
                sh_x = sx * (0.104 * (1.0 - tv) + abs(ax_c) * tv)
                # Soft bell drape hugging deltoid then gently flaring without sticking out stiffly
                base_r = 0.056 + 0.036 * (tv ** 1.15)
                wave = 0.010 * (tv ** 1.35) * math.sin(tu * 5.0 * math.pi + 0.4)
                r = base_r + wave

                # Map theta onto outward X and front/back Y
                px = sh_x + sx * math.cos(theta) * r * (0.68 + 0.30 * tv)
                py = ay_c + math.sin(theta) * r * (0.94 + 0.24 * tv)

                # Ensure inner edge never clips into torso
                if sx * px < 0.095:
                    px = sx * 0.095
                row.append(bm.verts.new((px, py, zc)))
            grid.append(row)

        for iv in range(n_v - 1):
            for iu in range(n_u - 1):
                if sx > 0:
                    quad = (grid[iv][iu], grid[iv][iu + 1], grid[iv + 1][iu + 1], grid[iv + 1][iu])
                else:
                    quad = (grid[iv][iu], grid[iv + 1][iu], grid[iv + 1][iu + 1], grid[iv][iu + 1])
                f = bm.faces.new(quad)
                f.smooth = True
                f.loops[0][uv_layer].uv = (iu / (n_u - 1), 1.0 - iv / (n_v - 1))
                f.loops[1][uv_layer].uv = ((iu + 1) / (n_u - 1), 1.0 - iv / (n_v - 1))
                f.loops[2][uv_layer].uv = ((iu + 1) / (n_u - 1), 1.0 - (iv + 1) / (n_v - 1))
                f.loops[3][uv_layer].uv = (iu / (n_u - 1), 1.0 - (iv + 1) / (n_v - 1))

        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(mesh)
        bm.free()
        obj.data.materials.append(MAT_02_SHEER_CAPE)
        assign_weights(obj, make_cape_weights(sx))
        parts.append(obj)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 24-03: PEPLUM BLOUSE (FOREST GREEN BROCADE + FLARED PEPLUM + 3/4 SLEEVES)
# ------------------------------------------------------------
def build_24_03_peplum():
    name = "blouse_24_03_peplum"
    parts = []

    def sculpt_03(x, y, z, ca, sa, ang, tv):
        if z > 1.220:
            t_top = smoothstep(1.220, 1.352, z)
            # Structured wide square-to-soft-sweetheart front neckline
            if sa < -0.16 and abs(x) < 0.098:
                u_x = abs(x) / 0.098
                sq = max(0.0, 1.0 - (u_x ** 3.6))
                sw_dip = 0.012 * math.exp(-((x / 0.024) ** 2))
                w_f = smoothstep(-0.16, -0.64, sa)
                z -= (0.088 * sq + sw_dip) * w_f * t_top
            # Deep wide rounded U-scoop back
            elif sa > 0.16 and abs(x) < 0.098:
                w_b = smoothstep(0.098, 0.008, abs(x)) * smoothstep(0.16, 0.65, sa)
                z -= 0.148 * w_b * t_top
        return (x, y, z)

    body = create_blouse_bodice(
        name + "_body", MAT_03_FOREST, z_bot=1.078, z_top=1.352, segs=92, nz=24,
        sculpt_fn=sculpt_03, solidify=0.0022,
    )
    assign_weights(body, torso_weights)
    parts.append(body)

    # Flared wavy 3D Peplum waist ruffle (z=1.082 down to z=0.962) with 10 lively organic wave-folds
    pep_mesh = bpy.data.meshes.new(name + "_peplum")
    pep_obj = bpy.data.objects.new(name + "_peplum", pep_mesh)
    bpy.context.collection.objects.link(pep_obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    segs_p = 112
    nz_p = 14
    rings = []
    hem_pts = []
    for iz in range(nz_p):
        tv = iz / (nz_p - 1)  # 0 at waist (1.082), 1 at flared hem (0.962)
        zc = 1.082 - tv * (1.082 - 0.962)
        ring = []
        for i in range(segs_p):
            u = i / segs_p
            ang = math.pi * 0.5 + 2.0 * math.pi * u
            ca, sa = math.cos(ang), math.sin(ang)
            xb, yb = eval_blouse_surface(zc, ang, bust_amp=0.0, rad_pad=0.003)
            # Outward flare + crisp sinusoidal peplum flounce waves
            flare = 0.048 * (tv ** 1.25)
            wave = 0.017 * (tv ** 1.35) * math.sin(10.0 * ang + 0.35)
            # Subtle vertical hem undulation matching the flounce waves
            z_wave = 0.008 * (tv ** 1.4) * math.cos(10.0 * ang + 0.35)
            r_add = flare + wave
            px = xb + ca * r_add
            py = yb + sa * r_add
            pz = zc + z_wave
            ring.append(bm.verts.new((px, py, pz)))
            if iz == nz_p - 1:
                hem_pts.append(((px, py, pz), 0.0030, 0.0030))
        rings.append(ring)

    for iz in range(nz_p - 1):
        r0, r1 = rings[iz], rings[iz + 1]
        v0 = 1.0 - iz / (nz_p - 1)
        v1 = 1.0 - (iz + 1) / (nz_p - 1)
        for i in range(segs_p):
            ni = (i + 1) % segs_p
            f = bm.faces.new((r0[i], r1[i], r1[ni], r0[ni]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (i / segs_p, v0)
            f.loops[1][uv_layer].uv = (i / segs_p, v1)
            f.loops[2][uv_layer].uv = ((i + 1) / segs_p, v1)
            f.loops[3][uv_layer].uv = ((i + 1) / segs_p, v0)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(pep_mesh)
    bm.free()
    pep_obj.data.materials.append(MAT_03_FOREST)
    smod = pep_obj.modifiers.new("Solidify", 'SOLIDIFY')
    smod.thickness = 0.0022
    smod.offset = 0.0
    bpy.context.view_layer.objects.active = pep_obj
    bpy.ops.object.modifier_apply(modifier=smod.name)
    assign_weights(pep_obj, peplum_weights)
    parts.append(pep_obj)

    # Metallic gold border piping following every single wave of the peplum hem!
    hem_pts.append(hem_pts[0])
    pep_pip = create_tube_along_points(name + "_pep_gold", hem_pts, MAT_GOLD_PIPING, segs=8, subdiv=0)
    assign_weights(pep_pip, peplum_weights)
    parts.append(pep_pip)

    # Subtle waist seam piping
    w_pts = []
    for i in range(65):
        ang = math.pi * 0.5 + 2.0 * math.pi * (i % 64) / 64
        xw, yw = eval_blouse_surface(1.082, ang, bust_amp=0.0, rad_pad=0.0036)
        w_pts.append(((xw, yw, 1.082), 0.0020, 0.0020))
    w_pip = create_tube_along_points(name + "_waist_pip", w_pts, MAT_GOLD_PIPING, segs=6, subdiv=0)
    assign_weights(w_pip, torso_weights)
    parts.append(w_pip)

    # Fitted 3/4-length sleeves extending to mid-forearm (z = 1.005) with gold cuff piping
    for sx, stag in ((1.0, "L"), (-1.0, "R")):
        aw = make_arm_weights(sx)
        slv_pts = [
            ((sx * 0.112, 0.001, 1.334), 0.0405, 0.0415),
            ((sx * 0.142, 0.002, 1.324), 0.0495, 0.0485),
            ((sx * 0.160, 0.002, 1.300), 0.0480, 0.0470),
        ]
        n_slv = 9
        for i in range(1, n_slv):
            t = i / (n_slv - 1)
            zc = 1.300 - t * (1.300 - 1.005)
            r = eval_arm_rad(zc) + 0.0015
            slv_pts.append((eval_arm_center(sx, zc), r, r * 0.98))
        slv = create_tube_along_points(f"{name}_slv_{stag}", slv_pts, MAT_03_FOREST_SL, segs=22, subdiv=1)
        assign_weights(slv, aw)
        parts.append(slv)

        r_c = eval_arm_rad(1.005) + 0.0028
        c_pts = [
            (eval_arm_center(sx, 1.012), r_c, r_c * 0.98),
            (eval_arm_center(sx, 1.003), r_c, r_c * 0.98),
        ]
        cuff = create_tube_along_points(f"{name}_cuff_{stag}", c_pts, MAT_GOLD_PIPING, segs=22, subdiv=0)
        assign_weights(cuff, aw)
        parts.append(cuff)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 24-04: JACKET-STYLE BLOUSE (NAVY INNER BLOUSE + OPEN GOLD-BROCADE MANDARIN JACKET)
# ------------------------------------------------------------
def build_24_04_jacket_style():
    name = "blouse_24_04_jacket_style"
    parts = []

    # 1. Inner sleeveless deep navy cropped blouse (clean straight square front neckline)
    def sculpt_04_inner(x, y, z, ca, sa, ang, tv):
        if z > 1.240:
            t_top = smoothstep(1.240, 1.345, z)
            if sa < -0.10 and abs(x) < 0.092:
                u_x = abs(x) / 0.092
                sq = max(0.0, 1.0 - (u_x ** 4.0))
                w_f = smoothstep(-0.10, -0.55, sa)
                z -= 0.072 * sq * w_f * t_top
        return (x, y, z)

    inner = create_blouse_bodice(
        name + "_inner", MAT_04_NAVY_INNER, z_bot=1.080, z_top=1.344, segs=72, nz=18,
        sculpt_fn=sculpt_04_inner, solidify=0.0018, rad_pad=0.0004,
    )
    assign_weights(inner, torso_weights)
    parts.append(inner)

    # 2. Outer open-front navy-and-gold brocade tailored sleeveless jacket with mandarin collar & vented back!
    def cutout_04_jacket(cx, cy, cz):
        # Open front cutaway revealing the navy inner blouse and midriff
        if cy < -0.025:
            # Slightly narrower at bust (0.032), curving gently wider below waist (0.048)
            t_low = smoothstep(1.16, 0.96, cz)
            half_gap = 0.033 + 0.017 * t_low
            if abs(cx) < half_gap:
                return True
        # Inverted-V center-back vent/split at the peplum hem (z=0.960 .. 1.036)
        if cy > 0.035 and cz < 1.036:
            t_v = max(0.0, (1.036 - cz) / (1.036 - 0.960))
            if abs(cx) < 0.026 * t_v:
                return True
        return False

    def sculpt_04_jacket(x, y, z, ca, sa, ang, tv):
        # Slight structured peplum flare below natural waist (z < 1.08) so jacket sits cleanly over skirt
        if z < 1.085:
            t_fl = smoothstep(1.085, 0.960, z)
            flare = 0.024 * (t_fl ** 1.15)
            x += ca * flare
            y += sa * flare
        return (x, y, z)

    jacket = create_blouse_bodice(
        name + "_jacket", MAT_04_JACKET, z_bot=0.960, z_top=1.356, segs=104, nz=32,
        sculpt_fn=sculpt_04_jacket, cutout_fn=cutout_04_jacket, solidify=0.0032, rad_pad=0.0095,
    )
    assign_weights(jacket, peplum_weights)
    parts.append(jacket)

    # Standing Mandarin Collar (open at center front throat)
    def cutout_04_collar(cx, cy, cz):
        if cy < -0.015 and abs(cx) < 0.026:
            return True
        return False

    collar = create_blouse_bodice(
        name + "_collar", MAT_04_JACKET, z_bot=1.350, z_top=1.396, segs=68, nz=6,
        cutout_fn=cutout_04_collar, solidify=0.0030, rad_pad=0.0072,
    )
    assign_weights(collar, torso_weights)
    parts.append(collar)

    # Crisp metallic gold piping along left & right open-front edges (from collar top all the way to jacket hem!)
    for sx, stag in ((1.0, "L"), (-1.0, "R")):
        fe_pts = []
        for i in range(20):
            t = i / 19.0
            zc = 0.960 + t * (1.396 - 0.960)
            t_low = smoothstep(1.16, 0.96, zc)
            xc = sx * (0.026 if zc > 1.352 else (0.033 + 0.017 * t_low))
            r_pad = 0.0085 if zc > 1.352 else 0.0112
            ang = math.pi * 1.5 + sx * math.atan2(abs(xc), 0.105)
            _, yf = eval_blouse_surface(zc, ang, bust_amp=0.0392, rad_pad=r_pad)
            if zc < 1.085:
                t_fl = smoothstep(1.085, 0.960, zc)
                yf -= 0.024 * (t_fl ** 1.15)
            fe_pts.append(((xc, yf, zc), 0.0026, 0.0026))
        fe = create_tube_along_points(f"{name}_frontpip_{stag}", fe_pts, MAT_GOLD_PIPING, segs=6, cap_start=True, cap_end=True, subdiv=0)
        assign_weights(fe, peplum_weights)
        parts.append(fe)

    # Gold piping along jacket lower hem (skipping front opening and back vent)
    for sx, stag in ((1.0, "L"), (-1.0, "R")):
        hm_pts = []
        for i in range(22):
            t = i / 21.0
            # Sweep from front edge around side to back vent edge
            if sx > 0:
                ang = (math.pi * 1.5 + 0.36) + t * (math.pi - 0.56)
            else:
                ang = (math.pi * 1.5 - 0.36) - t * (math.pi - 0.56)
            ca, sa = math.cos(ang), math.sin(ang)
            xh, yh = eval_blouse_surface(0.960, ang, bust_amp=0.0, rad_pad=0.0112)
            xh += ca * 0.024
            yh += sa * 0.024
            hm_pts.append(((xh, yh, 0.960), 0.0026, 0.0026))
        hm = create_tube_along_points(f"{name}_hempip_{stag}", hm_pts, MAT_GOLD_PIPING, segs=6, cap_start=True, cap_end=True, subdiv=0)
        assign_weights(hm, peplum_weights)
        parts.append(hm)

    # Gold piping outlining the inverted-V back vent
    vent_pts = []
    for k in range(11):
        t = k / 10.0  # 0=left hem, 0.5=apex, 1.0=right hem
        if t <= 0.5:
            u = t * 2.0
            zc = 0.960 + u * (1.036 - 0.960)
            xc = 0.026 * (1.0 - u)
        else:
            u = (t - 0.5) * 2.0
            zc = 1.036 - u * (1.036 - 0.960)
            xc = -0.026 * u
        ang = math.pi * 0.5 - math.atan2(xc, 0.115)
        _, yb = eval_blouse_surface(zc, ang, bust_amp=0.0, rad_pad=0.0115)
        t_fl = smoothstep(1.085, 0.960, zc)
        yb += 0.024 * (t_fl ** 1.15)
        vent_pts.append(((xc, yb, zc), 0.0022, 0.0022))
    vent_pip = create_tube_along_points(name + "_ventpip", vent_pts, MAT_GOLD_PIPING, segs=6, cap_start=True, cap_end=True, subdiv=0)
    assign_weights(vent_pip, peplum_weights)
    parts.append(vent_pip)

    # Gold piping along top of mandarin collar
    ct_pts = []
    for i in range(44):
        t = i / 43.0
        ang = (math.pi * 1.5 + 0.44) + t * (2.0 * math.pi - 0.88)
        xc, yc = eval_blouse_surface(1.396, ang, bust_amp=0.0, rad_pad=0.0088)
        ct_pts.append(((xc, yc, 1.396), 0.0024, 0.0024))
    ct_pip = create_tube_along_points(name + "_colpip", ct_pts, MAT_GOLD_PIPING, segs=6, cap_start=True, cap_end=True, subdiv=0)
    assign_weights(ct_pip, torso_weights)
    parts.append(ct_pip)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 24-05: STRUCTURED LONG-SLEEVE BLOUSE (IVORY SATIN + ASYMMETRICAL PLEATS + BISHOP SLEEVES + BACK BUTTONS)
# ------------------------------------------------------------
def build_24_05_structured_long_sleeve():
    name = "blouse_24_05_structured_long_sleeve"
    parts = []

    # High-neck fitted ivory satin bodice with sculpted asymmetrical diagonal front pleats!
    def sculpt_05(x, y, z, ca, sa, ang, tv):
        if sa < -0.18:
            # Diagonal coordinate running from left shoulder (+x, high z) down to right waist (-x, low z)
            w_f = smoothstep(-0.18, -0.68, sa) * smoothstep(1.074, 1.110, z) * smoothstep(1.356, 1.320, z)
            diag = (z - 1.21) * 1.15 - x * 1.05
            # 5 crisp asymmetrical satin pleat ridges across the front chest
            pleat = (0.5 + 0.5 * math.sin(diag * 78.0)) ** 1.6
            # Push outward slightly in front (-Y) to create realistic 3D pleated folds
            y -= 0.0052 * pleat * w_f
        return (x, y, z)

    body = create_blouse_bodice(
        name + "_body", MAT_05_IVORY, z_bot=1.074, z_top=1.356, segs=96, nz=32,
        sculpt_fn=sculpt_05, solidify=0.0022,
    )
    assign_weights(body, torso_weights)
    parts.append(body)

    # High mock/crew collar band (z=1.352 .. 1.388)
    collar = create_blouse_bodice(
        name + "_collar", MAT_05_IVORY, z_bot=1.350, z_top=1.388, segs=64, nz=6,
        solidify=0.0024, subdiv=1, rad_pad=0.0018,
    )
    assign_weights(collar, torso_weights)
    parts.append(collar)

    # Extra sculptural 3D diagonal pleated satin ribbons over the front for crisp side/front depth
    for pi, z_off in enumerate((-0.036, 0.0, 0.036)):
        drape_pts = []
        for k in range(14):
            t = k / 13.0
            # Sweep from left shoulder/collar (+0.095) down across chest to right waist (-0.115)
            xc = 0.098 - t * 0.210
            zc = (1.334 + z_off * 0.65) - t * 0.215
            zc = max(1.080, min(1.348, zc))
            ang = math.pi * 1.5 + math.atan2(xc, 0.115)
            xf, yf = eval_blouse_surface(zc, ang, bust_amp=0.0398, rad_pad=0.0046 + 0.0015 * math.sin(t * math.pi))
            drape_pts.append(((xf, yf, zc), (0.55, 0.0, 0.84)))
        rib = create_ribbon_strip(f"{name}_pleat_{pi}", drape_pts, width=0.022, mat=MAT_05_IVORY, solidify=0.0018, subdiv=0)
        assign_weights(rib, torso_weights)
        parts.append(rib)

    # Full vertical row of 16 delicate ivory fabric-covered buttons down the center back!
    cb_pts = []
    for i in range(10):
        zc = 1.076 + (i / 9.0) * (1.384 - 1.076)
        _, yb = eval_blouse_surface(zc, math.pi * 0.5, rad_pad=0.0026)
        cb_pts.append(((0.0, yb, zc), 0.0042, 0.0016))
    cb = create_tube_along_points(name + "_backplacket", cb_pts, MAT_05_IVORY, segs=8, cap_start=True, cap_end=True, subdiv=0)
    assign_weights(cb, torso_weights)
    parts.append(cb)

    for bi in range(16):
        zb = 1.088 + bi * ((1.376 - 1.088) / 15.0)
        _, yb = eval_blouse_surface(zb, math.pi * 0.5, rad_pad=0.0050)
        btn = create_button(f"{name}_backbtn_{bi}", (0.0, yb, zb), 0.0038, MAT_05_BTN, scale_y=0.68)
        assign_weights(btn, torso_weights)
        parts.append(btn)

    # Structured Puff-Shoulder Long Bishop Sleeves with Tailored Buttoned Wrist Cuffs!
    for sx, stag in ((1.0, "L"), (-1.0, "R")):
        aw = make_arm_weights(sx)
        # Puff shoulder -> softly gathered arm -> billowing bishop lower sleeve -> pinched into cuff
        slv_pts = [
            ((sx * 0.112, 0.001, 1.336), 0.042, 0.042),
            ((sx * 0.146, 0.002, 1.334), 0.064, 0.058),   # Structured puff shoulder peak!
            ((sx * 0.168, 0.002, 1.304), 0.060, 0.056),
            ((sx * 0.184, 0.003, 1.248), 0.052, 0.050),
            ((sx * 0.198, 0.004, 1.170), 0.048, 0.047),
            (eval_arm_center(sx, 1.095), 0.049, 0.048),
            (eval_arm_center(sx, 1.015), 0.055, 0.054),   # Billowing bishop volume above cuff!
            (eval_arm_center(sx, 0.955), 0.054, 0.052),
            (eval_arm_center(sx, 0.922), 0.032, 0.031),   # Gathered cleanly into cuff top
        ]
        slv = create_tube_along_points(f"{name}_bishop_{stag}", slv_pts, MAT_05_IVORY, segs=24, subdiv=1)
        assign_weights(slv, aw)
        parts.append(slv)

        # Long tailored fitted wrist cuff (z=0.924 down to z=0.848)
        cuff_pts = [
            (eval_arm_center(sx, 0.924), 0.0325, 0.0315),
            (eval_arm_center(sx, 0.886), 0.0300, 0.0290),
            (eval_arm_center(sx, 0.848), 0.0280, 0.0270),
        ]
        cuff = create_tube_along_points(f"{name}_cuff_{stag}", cuff_pts, MAT_05_IVORY, segs=22, subdiv=0)
        assign_weights(cuff, aw)
        parts.append(cuff)

        # 3 tiny ivory fabric-covered cuff buttons on outer wrist
        for ci in range(3):
            zc = 0.862 + ci * 0.022
            cx_a, cy_a, _ = eval_arm_center(sx, zc)
            btn = create_button(f"{name}_cuffbtn_{stag}_{ci}", (cx_a + sx * 0.029, cy_a + 0.006, zc), 0.0030, MAT_05_BTN, scale_y=0.75)
            assign_weights(btn, aw)
            parts.append(btn)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 24-06: CONTEMPORARY ASYMMETRICAL BLOUSE (PLUM ONE-SHOULDER + DOUBLE CASCADE RUFFLES + DIAGONAL BACK STRAP)
# ------------------------------------------------------------
def build_24_06_asymmetrical():
    name = "blouse_24_06_asymmetrical"
    parts = []

    # 1. One-shoulder asymmetrical plum bodice (bare right shoulder, covered left shoulder, open back above z=1.158)
    def asym_top_z(ca, sa, x):
        if sa < 0.0:
            # Front: sweeps diagonally from left shoulder (x=+0.11, z=1.346) down to right underarm (x=-0.145, z=1.224)
            tx = smoothstep(-0.145, 0.110, x)
            z_front = 1.224 + 0.122 * (tx ** 1.08)
            w_f = smoothstep(0.0, -0.35, sa)
            return 1.205 * (1.0 - w_f) + z_front * w_f
        else:
            # Back: open horizontal lower back band at z=1.158, rising slightly at sides
            w_b = smoothstep(0.0, 0.42, sa)
            z_side = 1.224 if x < 0 else 1.255
            return z_side * (1.0 - w_b) + 1.158 * w_b

    def sculpt_06(x, y, z, ca, sa, ang, tv):
        zt = asym_top_z(ca, sa, x)
        zb = 1.076
        z_new = zb + tv * (zt - zb)
        xn, yn = eval_blouse_surface(z_new, ang, bust_amp=0.0402, rad_pad=0.0010)
        return (xn, yn, z_new)

    body = create_blouse_bodice(
        name + "_body", MAT_06_PLUM, z_bot=1.076, z_top=1.346, segs=96, nz=24,
        sculpt_fn=sculpt_06, solidify=0.0024,
    )
    assign_weights(body, torso_weights)
    parts.append(body)

    # Center-back hook-and-eye closure on the lower horizontal back band
    he_parts = build_hook_and_eye_row(name + "_back", 1.078, 1.156, 4, MAT_06_PLUM, MAT_GOLD_HOOK, rad_pad=0.0024)
    for hp in he_parts:
        assign_weights(hp, torso_weights)
        parts.append(hp)

    # 2. Single wide diagonal back strap sweeping cleanly from left shoulder crown across the open back to right lower back!
    strap_pts = [
        ((0.098, -0.056, 1.344), (1.0, 0.0, 0.0)),
        ((0.102, -0.020, 1.368), (1.0, 0.0, 0.0)),
        ((0.102,  0.018, 1.370), (0.92, 0.0, 0.38)),
        ((0.094,  0.056, 1.348), (0.76, 0.0, 0.65)),
    ]
    for i in range(12):
        t = i / 11.0
        xc = 0.088 - t * 0.214
        zc = 1.334 - t * (1.334 - 1.156)
        ang = math.pi * 0.5 - math.atan2(xc, 0.105)
        xb, yb = eval_blouse_surface(zc, ang, bust_amp=0.0, rad_pad=0.0068)
        strap_pts.append(((xb, yb, zc), (-0.58, 0.0, 0.81)))
    diag_strap = create_ribbon_strip(name + "_diag_strap", strap_pts, width=0.036, mat=MAT_06_PLUM, solidify=0.0030, subdiv=1)
    assign_weights(diag_strap, torso_weights)
    parts.append(diag_strap)

    # 3. Dramatic Cascading Double-Layered Vertical Ruffles over left shoulder, left chest (cascading below hem!) & left back!
    def build_cascade_ruffle(rname, layer_idx, width_scale, y_pad, freq, amp):
        mesh = bpy.data.meshes.new(rname)
        obj = bpy.data.objects.new(rname, mesh)
        bpy.context.collection.objects.link(obj)
        bm = bmesh.new()
        uv_layer = bm.loops.layers.uv.new("UVMap")

        # Anchor path runs from front cascading pointed tip (z=0.988, x=+0.018)
        # up diagonally across left chest -> over left shoulder -> down left back (z=1.148, x=+0.088)
        path_nodes = [
            (0.016, -0.104, 0.986, 0.012),  # Pointed cascading hem tip below waist!
            (0.024, -0.112, 1.045, 0.048),
            (0.036, -0.122, 1.110, 0.068),
            (0.050, -0.136, 1.175, 0.078),
            (0.068, -0.134, 1.235, 0.080),
            (0.086, -0.108, 1.292, 0.074),
            (0.102, -0.056, 1.338, 0.066),
            (0.106,  0.004, 1.352, 0.062),  # Left shoulder crown
            (0.102,  0.056, 1.326, 0.060),
            (0.096,  0.082, 1.268, 0.056),
            (0.090,  0.092, 1.208, 0.048),
            (0.086,  0.092, 1.148, 0.022),  # Back cascade end
        ]
        # Subdivide path smoothly for lush ruffled waves
        n_s = 44
        n_w = 7
        grid = []
        for iseg in range(n_s):
            ts = iseg / (n_s - 1)
            fidx = ts * (len(path_nodes) - 1)
            i0 = min(len(path_nodes) - 2, int(fidx))
            lt = fidx - i0
            p0, p1 = path_nodes[i0], path_nodes[i0 + 1]
            ax = p0[0] * (1 - lt) + p1[0] * lt + layer_idx * 0.012
            ay = p0[1] * (1 - lt) + p1[1] * lt
            az = p0[2] * (1 - lt) + p1[2] * lt
            w_loc = (p0[3] * (1 - lt) + p1[3] * lt) * width_scale

            # Outward normal direction for the ruffle flounce
            out_y = -1.0 if ay < 0.0 else 1.0
            row = []
            for iw in range(n_w):
                tw = iw / (n_w - 1)  # 0 at attached seam, 1 at outer fluttering edge
                # Deep sculptural S-wave flounce folds along the outer edge!
                wave_z = amp * (tw ** 1.25) * math.sin(ts * freq * math.pi + layer_idx * 1.1)
                wave_y = amp * 0.92 * (tw ** 1.15) * math.cos(ts * freq * math.pi + layer_idx * 1.1)
                # Flare outward (+X) and slightly forward/back away from body
                px = ax + tw * w_loc * 0.92
                py = ay + out_y * (y_pad + tw * w_loc * 0.44) + wave_y
                pz = az - tw * 0.018 + wave_z
                row.append(bm.verts.new((px, py, pz)))
            grid.append(row)

        for iseg in range(n_s - 1):
            for iw in range(n_w - 1):
                f = bm.faces.new((grid[iseg][iw], grid[iseg][iw + 1], grid[iseg + 1][iw + 1], grid[iseg + 1][iw]))
                f.smooth = True
                f.loops[0][uv_layer].uv = (iw / (n_w - 1), iseg / (n_s - 1))
                f.loops[1][uv_layer].uv = ((iw + 1) / (n_w - 1), iseg / (n_s - 1))
                f.loops[2][uv_layer].uv = ((iw + 1) / (n_w - 1), (iseg + 1) / (n_s - 1))
                f.loops[3][uv_layer].uv = (iw / (n_w - 1), (iseg + 1) / (n_s - 1))

        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(mesh)
        bm.free()
        obj.data.materials.append(MAT_06_PLUM)
        smod = obj.modifiers.new("Solidify", 'SOLIDIFY')
        smod.thickness = 0.0020
        smod.offset = 0.0
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=smod.name)
        assign_weights(obj, torso_weights)
        return obj

    ruffle_inner = build_cascade_ruffle(name + "_ruffle_inner", 0, width_scale=1.05, y_pad=0.004, freq=7.5, amp=0.014)
    ruffle_outer = build_cascade_ruffle(name + "_ruffle_outer", 1, width_scale=0.82, y_pad=0.014, freq=8.5, amp=0.016)
    parts.extend([ruffle_inner, ruffle_outer])

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# SHARED REFERENCE CREAM KERALA DRAPE SKIRT (FOR STANDALONE BLOUSE WEAR)
# ------------------------------------------------------------
def build_shared_ref_cream_skirt():
    name = "blouse_24_ref_skirt"
    sections = [
        (0.044, 0.0,  0.003, 0.220, 0.164, 0.020, 0.020),
        (0.140, 0.0,  0.003, 0.208, 0.155, 0.019, 0.019),
        (0.260, 0.0,  0.004, 0.194, 0.144, 0.018, 0.018),
        (0.400, 0.0,  0.004, 0.181, 0.132, 0.018, 0.016),
        (0.540, 0.0,  0.005, 0.172, 0.123, 0.019, 0.014),
        (0.680, 0.0,  0.005, 0.172, 0.118, 0.023, 0.012),
        (0.810, 0.0,  0.005, 0.176, 0.117, 0.030, 0.010),
        (0.895, 0.0,  0.003, 0.166, 0.111, 0.026, 0.009),
        (0.955, 0.0,  0.000, 0.143, 0.096, 0.013, 0.007),
        (1.004, 0.0, -0.004, 0.124, 0.085, 0.004, 0.006),
    ]
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    segs = 72
    rings = []
    z_min, z_max = sections[0][0], sections[-1][0]
    for sec in sections:
        z, cx, cy, rx, ry, bb, fb = sec
        ring = []
        for i in range(segs):
            ang = math.pi * 0.5 + 2.0 * math.pi * i / segs
            ca, sa = math.cos(ang), math.sin(ang)
            x = cx + rx * ca
            y = cy + ry * sa
            if sa < 0.0:
                y -= fb * ((-sa) ** 1.6)
                if abs(ca) < 0.35:
                    pl = math.cos(ca * 32.0) * 0.0055 * smoothstep(1.004, 0.65, z)
                    y -= pl
            else:
                y += bb * (sa ** 1.4)
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)

    for si in range(len(sections) - 1):
        r0, r1 = rings[si], rings[si + 1]
        v0 = (sections[si][0] - z_min) / (z_max - z_min)
        v1 = (sections[si + 1][0] - z_min) / (z_max - z_min)
        for i in range(segs):
            ni = (i + 1) % segs
            f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (i / segs, v0)
            f.loops[1][uv_layer].uv = ((i + 1) / segs, v0)
            f.loops[2][uv_layer].uv = ((i + 1) / segs, v1)
            f.loops[3][uv_layer].uv = (i / segs, v1)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(MAT_REF_SKIRT)
    mod = obj.modifiers.new("Subsurf", 'SUBSURF')
    mod.levels = 1
    mod.render_levels = 1
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    assign_weights(obj, skirt_weights)
    attach_armature(obj)
    return obj


# Build & export all 6 Batch 24 Designer Blouses + shared reference cream skirt
b24_1 = build_24_01_corset()
b24_2 = build_24_02_cape_sleeve()
b24_3 = build_24_03_peplum()
b24_4 = build_24_04_jacket_style()
b24_5 = build_24_05_structured_long_sleeve()
b24_6 = build_24_06_asymmetrical()
ref_skirt = build_shared_ref_cream_skirt()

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
print(f"Exported Batch 24 Designer Blouses GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 4. RENDER STUDIO 3D THUMBNAIL ATLAS (3x2) + BACK & SIDE CHECK SHEETS
# ============================================================
BLOUSE_LIST = [
    "blouse_24_01_corset",
    "blouse_24_02_cape_sleeve",
    "blouse_24_03_peplum",
    "blouse_24_04_jacket_style",
    "blouse_24_05_structured_long_sleeve",
    "blouse_24_06_asymmetrical",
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
scene.cycles.transparent_max_bounces = 8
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

world = bpy.data.worlds.new("Batch24ThumbWorld")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.78, 0.76, 0.74, 1.0)
bg.inputs["Strength"].default_value = 0.76


def add_area(name, loc, rot_deg, energy, size, color):
    ld = bpy.data.lights.new(name, type='AREA')
    ld.energy = energy
    ld.size = size
    ld.color = color
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    lo.rotation_euler = Euler([math.radians(a) for a in rot_deg], 'XYZ')
    scene.collection.objects.link(lo)


add_area("Key", (1.8, -1.8, 2.0), (58, 0, 42), 125, 1.4, (1.0, 0.98, 0.94))
add_area("Fill", (-2.0, -1.5, 1.4), (72, 0, -50), 62, 2.0, (0.92, 0.95, 1.0))
add_area("Rim", (-0.3, 2.0, 1.9), (-58, 0, 180), 90, 1.6, (1.0, 0.94, 0.84))

cam_d = bpy.data.cameras.new("ThumbCam")
cam_d.lens = 65
cam_o = bpy.data.objects.new("ThumbCam", cam_d)
scene.collection.objects.link(cam_o)
scene.camera = cam_o

bpy.ops.import_scene.gltf(filepath=SISHNA_GLB)
keep_sishna = {
    "sishna_body", "sishna_eyes", "sishna_eyelashes", "sishna_eyelid_L", "sishna_eyelid_R",
    "hair_royal_bun",
}
for o in list(bpy.data.objects):
    if o.type == 'MESH':
        is_keep = any(o.name == k or o.name.startswith(k + ".") for k in keep_sishna)
        o.hide_render = not is_keep
        o.hide_viewport = not is_keep

bpy.ops.import_scene.gltf(filepath=OUT_GLB)

blouse_objs = {}
for o in list(bpy.data.objects):
    if o.type == 'MESH':
        base_name = o.name.split(".")[0]
        if base_name == "blouse_24_ref_skirt":
            o.hide_render = False
            o.hide_viewport = False
        elif base_name.startswith("blouse_24_"):
            blouse_objs[base_name] = o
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


def render_contact_sheet(cam_loc, target, suffix, out_path):
    cam_o.location = Vector(cam_loc)
    cam_o.rotation_euler = (Vector(target) - cam_o.location).to_track_quat('-Z', 'Y').to_euler()
    COLS, ROWS = 3, 2
    sheet = Image.new("RGBA", (COLS * TILE_W, ROWS * TILE_H), (0, 0, 0, 0))
    for idx, sname in enumerate(BLOUSE_LIST):
        for k, obj in blouse_objs.items():
            obj.hide_render = (k != sname)
            obj.hide_viewport = (k != sname)
        out_tile = os.path.join(TMP_THUMBS, f"{sname}_{suffix}.png")
        scene.render.filepath = out_tile
        bpy.ops.render.render(write_still=True)
        sheet.paste(make_studio_card(out_tile), ((idx % COLS) * TILE_W, (idx // COLS) * TILE_H))
    sheet.save(out_path)
    print(f"Saved {suffix} sheet -> {out_path} ({sheet.size})")


# 1. Official 3x2 Studio Front Thumbnail Atlas
render_contact_sheet((0.12, -1.94, 1.28), (0.0, 0.0, 1.22), "front", OUT_ATLAS)
# 2. Back-View inspection contact sheet
render_contact_sheet((-0.10, 1.94, 1.28), (0.0, 0.0, 1.22), "back", "/tmp/batch24_back_check.png")
# 3. Side-View inspection contact sheet
render_contact_sheet((1.92, -0.18, 1.28), (0.0, 0.0, 1.22), "side", "/tmp/batch24_side_check.png")
