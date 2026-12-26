"""
Build Batch 23 — Traditional Indian Blouses (6 unique, wearable, fully rigged 3D blouses
plus a shared cream Kerala drape reference skirt for standalone preview/wear)
into assets/models/clothing/batch23_traditional_blouses.glb,
and render studio-lit 3D thumbnails into assets/ui/traditional_blouses_batch23_thumbs.png.

Six Unique Designs (matching Batch 23 reference collage):
1. 23-01 Classic Kerala Saree Blouse (blouse_23_01_kerala_classic):
   Warm cream/ivory handloom cotton-silk with wide rounded U-neckline, deep U-scoop back
   with vertical center hook-and-eye seam, subtle princess dart seams, and fitted short
   sleeves finished with woven metallic gold Kasavu border cuffs.
2. 23-02 Kanchipuram-Style Blouse (blouse_23_02_kanchipuram):
   Deep maroon silk brocade woven with small scattered gold motifs, sweetheart-notch front
   neckline with fine gold piping, deep square-rounded open back with top tie-string dori bow,
   and fitted short sleeves with rich ornate gold zari border cuffs.
3. 23-03 Elbow-Sleeve Structured Blouse (blouse_23_03_elbow_structured):
   Deep emerald green jacquard brocade silk, structured sweetheart front neckline, deep
   rounded U-back neckline with center seam, tailored princess seams, and fitted elbow-length
   sleeves finished with subtle gold-edged piping.
4. 23-04 High-Neck Traditional Blouse (blouse_23_04_high_neck):
   Deep navy blue raw silk with high standing mandarin collar edged in gold piping,
   center-front gold-piped button placket with 9 metallic gold buttons, upper-back teardrop
   keyhole cutout with gold piping & lower back gold-piped seam/band, and elbow-length sleeves
   with woven gold zari border bands.
5. 23-05 Back-Tie Traditional Blouse (blouse_23_05_back_tie):
   Olive/moss green silk woven with small scattered gold butti motifs, sweetheart front
   neckline with gold piping, deep open back with DUAL tie-string doris (upper & lower bows)
   and hanging olive-and-gold conical bell tassels (latkans), and short sleeves with gold zari borders.
6. 23-06 Contemporary Designer Blouse (blouse_23_06_contemporary_designer):
   Dusty rose/mauve floral silk brocade with wide boat/round front neckline and small chest
   teardrop keyhole edged in gold piping, sheer rose illusion-mesh back with ornate vertical
   gold-embroidered center strip and lower U-frame, and sleek short cap-sleeves with gold zari cuffs.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch23_blouses_tex"
TMP_THUMBS = "/tmp/batch23_blouses_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch23_traditional_blouses.glb"
OUT_ATLAS = "/workspace/assets/ui/traditional_blouses_batch23_thumbs.png"
SISHNA_GLB = "/workspace/assets/models/sishna.glb"

os.makedirs(TMP_TEX, exist_ok=True)
os.makedirs(TMP_THUMBS, exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(OUT_ATLAS), exist_ok=True)


# ============================================================
# 0. PROCEDURAL HIGH-RES INDIAN FABRIC PBR TEXTURES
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


def make_silk_weave(h, w, slub_amp=0.22, freq=2.2, seed=23001):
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
    rough_base=0.58,
    detail_rough=0.28,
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

    h_comb = np.clip(w_arr * 0.45 + d_arr * 0.55, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    rough = np.clip(rough_base * (1.0 - d_arr * 0.65) + detail_rough * (d_arr * 0.65) + (0.5 - w_arr) * 0.06, 0.16, 0.92)
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))

    if metal_img is not None and metal_file is not None:
        metal_img.resize((tex_size, tex_size), Image.BILINEAR).save(os.path.join(TMP_TEX, metal_file))

    return albedo_file, normal_file, rough_file, metal_file


def draw_small_gold_butti(d, md, ed, cx, cy, size=8, gold=(206, 160, 54), hi=(244, 210, 114), metal_val=215):
    """Delicate woven Indian silk brocade floral/diamond butti motif."""
    pts = [(cx, cy - size), (cx + int(size * 0.72), cy), (cx, cy + size), (cx - int(size * 0.72), cy)]
    d.polygon(pts, fill=(*gold, 235), outline=(*hi, 245))
    md.polygon(pts, fill=metal_val)
    ed.polygon(pts, fill=215)
    r = max(2, size // 3)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(*hi, 245))
    ed.ellipse([cx - r, cy - r, cx + r, cy + r], fill=240)
    # 4 corner micro-dots
    for dx, dy in ((0, -size - 3), (0, size + 3), (-int(size * 0.85), 0), (int(size * 0.85), 0)):
        d.ellipse([cx + dx - 1, cy + dy - 1, cx + dx + 1, cy + dy + 1], fill=(*hi, 215))
        md.ellipse([cx + dx - 1, cy + dy - 1, cx + dx + 1, cy + dy + 1], fill=metal_val)


def make_zari_border_tex(key, base_rgb, gold_rgb=(208, 162, 54), hi_rgb=(246, 214, 118), pattern="kasavu", seed=23900):
    """Woven metallic gold Kasavu / Kanchipuram zari border strip texture."""
    W, H = 512, 256
    weave = make_silk_weave(H, W, slub_amp=0.16, freq=2.8, seed=seed)
    r = np.full((H, W), gold_rgb[0], dtype=np.float32) + (weave - 0.5) * 18.0
    g = np.full((H, W), gold_rgb[1], dtype=np.float32) + (weave - 0.5) * 16.0
    b = np.full((H, W), gold_rgb[2], dtype=np.float32) + (weave - 0.5) * 10.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    metal = Image.new("L", (W, H), 218)
    md = ImageDraw.Draw(metal)
    emb = Image.new("L", (W, H), 150)
    ed = ImageDraw.Draw(emb)

    # Top and bottom framing selvedge bands
    d.rectangle([0, 0, W, 18], fill=(*base_rgb, 255))
    md.rectangle([0, 0, W, 18], fill=20)
    d.rectangle([0, H - 16, W, H], fill=(*base_rgb, 255))
    md.rectangle([0, H - 16, W, H], fill=20)

    d.rectangle([0, 18, W, 28], fill=(*hi_rgb, 250))
    d.rectangle([0, H - 26, W, H - 16], fill=(*hi_rgb, 250))
    ed.rectangle([0, 18, W, 28], fill=230)
    ed.rectangle([0, H - 26, W, H - 16], fill=230)

    # Fine woven horizontal zari shimmer lines
    for y in range(30, H - 28, 4):
        col = hi_rgb if (y // 4) % 2 == 0 else (152, 108, 28)
        d.line([(0, y), (W, y)], fill=(*col, 72), width=1)

    if pattern == "kanchipuram":
        # Rich diamond-and-temple woven zari motifs
        step = 32
        cy = H // 2
        for x in range(16, W, step):
            pts = [(x, cy - 42), (x + 12, cy), (x, cy + 42), (x - 12, cy)]
            d.polygon(pts, fill=(*base_rgb, 140), outline=(*hi_rgb, 240))
            ed.polygon(pts, fill=240)
            d.ellipse([x - 4, cy - 4, x + 4, cy + 4], fill=(*hi_rgb, 250))
        # Tiny temple triangles along top & bottom edges
        for x in range(0, W, 16):
            d.polygon([(x, 28), (x + 8, 46), (x + 16, 28)], fill=(*base_rgb, 165))
            d.polygon([(x, H - 26), (x + 8, H - 44), (x + 16, H - 26)], fill=(*base_rgb, 165))
    elif pattern == "navy_zari":
        # Crisp double navy-and-gold striped zari band (matching 23-04)
        d.rectangle([0, 48, W, 74], fill=(*base_rgb, 240))
        md.rectangle([0, 48, W, 74], fill=25)
        d.rectangle([0, H - 74, W, H - 48], fill=(*base_rgb, 240))
        md.rectangle([0, H - 74, W, H - 48], fill=25)
        cy = H // 2
        for x in range(12, W, 24):
            d.polygon([(x, cy - 22), (x + 9, cy), (x, cy + 22), (x - 9, cy)], outline=(*hi_rgb, 235), width=2)
            ed.polygon([(x, cy - 22), (x + 9, cy), (x, cy + 22), (x - 9, cy)], fill=235)
    else:
        # Authentic Kerala Kasavu gold weave with subtle thin selvedge highlight
        for x in range(0, W, 8):
            d.line([(x, 28), (x, H - 26)], fill=(*hi_rgb, 36), width=1)
        d.rectangle([0, 34, W, 40], fill=(142, 98, 24, 150))
        d.rectangle([0, H - 40, W, H - 34], fill=(142, 98, 24, 150))

    return save_pbr_maps(key, img, emb, weave, metal_img=metal, rough_base=0.28, detail_rough=0.20, normal_strength=0.92, tex_size=512)


# 01: Cream Kerala Cotton-Silk
def make_01_cream_tex():
    W, H = 512, 512
    weave = make_silk_weave(H, W, slub_amp=0.30, freq=2.0, seed=23101)
    soft = value_noise_2d(H, W, 16, 16, seed=23102) - 0.5
    r = 238.0 + (weave - 0.5) * 10.0 + soft * 6.0
    g = 228.0 + (weave - 0.5) * 10.0 + soft * 6.0
    b = 204.0 + (weave - 0.5) * 9.0 + soft * 5.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 26)
    ed = ImageDraw.Draw(emb)
    # Subtle princess dart & center back seam shading
    for sx in (int(W * 0.38), int(W * 0.62)):
        d.line([(sx, int(H * 0.28)), (sx, H)], fill=(208, 196, 172, 110), width=2)
        ed.line([(sx, int(H * 0.28)), (sx, H)], fill=90, width=2)
    return save_pbr_maps("b23_01_cream", img, emb, weave, rough_base=0.64, detail_rough=0.58, normal_strength=0.88)


# 02: Deep Maroon Kanchipuram Silk Brocade with small gold motifs
def make_02_maroon_brocade_tex():
    W, H = 512, 512
    weave = make_silk_weave(H, W, slub_amp=0.18, freq=2.6, seed=23201)
    soft = value_noise_2d(H, W, 14, 14, seed=23202) - 0.5
    r = 86.0 + (weave - 0.5) * 12.0 + soft * 6.0
    g = 15.0 + (weave - 0.5) * 5.0 + soft * 3.0
    b = 22.0 + (weave - 0.5) * 5.0 + soft * 3.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    metal = Image.new("L", (W, H), 12)
    md = ImageDraw.Draw(metal)
    emb = Image.new("L", (W, H), 22)
    ed = ImageDraw.Draw(emb)

    # Diagonal lattice of small traditional Kanchipuram gold woven motifs
    step = 48
    for row_i, cy in enumerate(range(16, H, step)):
        off = (step // 2) if (row_i % 2 == 1) else 0
        for cx in range(off, W, step):
            draw_small_gold_butti(d, md, ed, cx % W, cy % H, size=8, gold=(196, 148, 46), hi=(240, 204, 108), metal_val=205)
            d.ellipse([cx - 16, cy - 16, cx + 16, cy + 16], outline=(112, 26, 34, 75), width=1)

    return save_pbr_maps("b23_02_maroon", img, emb, weave, metal_img=metal, rough_base=0.46, detail_rough=0.24, normal_strength=1.12)


# 03: Deep Emerald Green Jacquard Brocade Silk
def make_03_emerald_brocade_tex():
    W, H = 512, 512
    weave = make_silk_weave(H, W, slub_amp=0.16, freq=2.8, seed=23301)
    soft = value_noise_2d(H, W, 16, 16, seed=23302) - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    damask = (
        np.sin(xx * 0.14 + np.sin(yy * 0.12) * 1.4) * np.cos(yy * 0.14 - np.cos(xx * 0.10) * 1.1)
    ) * 0.5 + 0.5
    damask = np.power(np.clip(damask, 0.0, 1.0), 1.45)

    r = 8.0 + (weave - 0.5) * 7.0 + damask * 12.0 + soft * 4.0
    g = 68.0 + (weave - 0.5) * 12.0 + damask * 24.0 + soft * 6.0
    b = 46.0 + (weave - 0.5) * 9.0 + damask * 16.0 + soft * 4.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.fromarray(np.clip(damask * 180.0 + 25.0, 0, 255).astype(np.uint8), mode="L")
    ed = ImageDraw.Draw(emb)

    step = 44
    for row_i, cy in enumerate(range(14, H, step)):
        off = (step // 2) if (row_i % 2 == 1) else 0
        for cx in range(off, W, step):
            d.ellipse([cx - 6, cy - 6, cx + 6, cy + 6], outline=(30, 108, 76, 130), width=1)
            d.ellipse([cx - 2, cy - 2, cx + 2, cy + 2], fill=(48, 132, 94, 155))
            ed.ellipse([cx - 5, cy - 5, cx + 5, cy + 5], fill=210)

    return save_pbr_maps("b23_03_emerald", img, emb, weave, rough_base=0.44, detail_rough=0.34, normal_strength=1.08)


# 04: Deep Navy Blue Raw Silk
def make_04_navy_raw_silk_tex():
    W, H = 512, 512
    weave = make_silk_weave(H, W, slub_amp=0.34, freq=2.4, seed=23401)
    soft = value_noise_2d(H, W, 18, 18, seed=23402) - 0.5
    r = 16.0 + (weave - 0.5) * 9.0 + soft * 4.0
    g = 30.0 + (weave - 0.5) * 11.0 + soft * 5.0
    b = 62.0 + (weave - 0.5) * 14.0 + soft * 6.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 30)
    return save_pbr_maps("b23_04_navy", img, emb, weave, rough_base=0.54, detail_rough=0.48, normal_strength=1.02)


# 05: Olive/Moss Green Silk with scattered gold woven butti motifs
def make_05_olive_butti_tex():
    W, H = 512, 512
    weave = make_silk_weave(H, W, slub_amp=0.22, freq=2.4, seed=23501)
    soft = value_noise_2d(H, W, 16, 16, seed=23502) - 0.5
    r = 56.0 + (weave - 0.5) * 10.0 + soft * 5.0
    g = 68.0 + (weave - 0.5) * 11.0 + soft * 5.0
    b = 30.0 + (weave - 0.5) * 8.0 + soft * 4.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    metal = Image.new("L", (W, H), 10)
    md = ImageDraw.Draw(metal)
    emb = Image.new("L", (W, H), 24)
    ed = ImageDraw.Draw(emb)

    step = 42
    for row_i, cy in enumerate(range(14, H, step)):
        off = (step // 2) if (row_i % 2 == 1) else 0
        for cx in range(off, W, step):
            draw_small_gold_butti(d, md, ed, cx % W, cy % H, size=7, gold=(198, 158, 56), hi=(242, 212, 118), metal_val=200)

    return save_pbr_maps("b23_05_olive", img, emb, weave, metal_img=metal, rough_base=0.48, detail_rough=0.24, normal_strength=1.10)


# 06: Dusty Rose / Antique Mauve Floral Silk Brocade + Ornate Vertical Center Embroidered Strip
def make_06_rose_brocade_tex():
    W, H = 512, 512
    weave = make_silk_weave(H, W, slub_amp=0.18, freq=2.6, seed=23601)
    soft = value_noise_2d(H, W, 16, 16, seed=23602) - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    floral = (
        np.sin(xx * 0.13 + np.cos(yy * 0.11) * 1.3) * np.cos(yy * 0.13 + np.sin(xx * 0.11) * 1.2)
    ) * 0.5 + 0.5
    floral = np.power(np.clip(floral, 0.0, 1.0), 1.35)

    r = 166.0 + (weave - 0.5) * 11.0 + floral * 22.0 + soft * 5.0
    g = 94.0 + (weave - 0.5) * 9.0 + floral * 18.0 + soft * 4.0
    b = 104.0 + (weave - 0.5) * 9.0 + floral * 16.0 + soft * 4.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.fromarray(np.clip(floral * 175.0 + 25.0, 0, 255).astype(np.uint8), mode="L")
    ed = ImageDraw.Draw(emb)

    step = 48
    for row_i, cy in enumerate(range(16, H, step)):
        off = (step // 2) if (row_i % 2 == 1) else 0
        for cx in range(off, W, step):
            for p in range(6):
                ang = p * (math.pi / 3.0)
                px = cx + int(math.cos(ang) * 7)
                py = cy + int(math.sin(ang) * 7)
                d.ellipse([px - 3, py - 3, px + 3, py + 3], fill=(204, 144, 150, 125))
                ed.ellipse([px - 3, py - 3, px + 3, py + 3], fill=210)
            d.ellipse([cx - 2, cy - 2, cx + 2, cy + 2], fill=(228, 194, 140, 155))

    return save_pbr_maps("b23_06_rose", img, emb, weave, rough_base=0.46, detail_rough=0.32, normal_strength=1.06)


def make_06_back_embroidered_strip_tex():
    """Ornate vertical gold-and-rose embroidered spine strip for Blouse 23-06 back."""
    W, H = 128, 512
    weave = make_silk_weave(H, W, slub_amp=0.14, freq=3.0, seed=23650)
    r = np.full((H, W), 192.0, dtype=np.float32) + (weave - 0.5) * 10.0
    g = np.full((H, W), 126.0, dtype=np.float32) + (weave - 0.5) * 8.0
    b = np.full((H, W), 130.0, dtype=np.float32) + (weave - 0.5) * 8.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    metal = Image.new("L", (W, H), 60)
    md = ImageDraw.Draw(metal)
    emb = Image.new("L", (W, H), 70)
    ed = ImageDraw.Draw(emb)

    # Gold border rails on left and right edges
    for x0, x1 in ((0, 16), (W - 16, W)):
        d.rectangle([x0, 0, x1, H], fill=(214, 174, 78, 255))
        md.rectangle([x0, 0, x1, H], fill=215)
        ed.rectangle([x0, 0, x1, H], fill=225)
    # Repeating vertical gold floral-diamond embroidery medallions down center
    cx = W // 2
    for cy in range(24, H, 40):
        pts = [(cx, cy - 16), (cx + 26, cy), (cx, cy + 16), (cx - 26, cy)]
        d.polygon(pts, fill=(228, 192, 102, 245), outline=(248, 224, 146, 255))
        md.polygon(pts, fill=215)
        ed.polygon(pts, fill=245)
        d.ellipse([cx - 6, cy - 6, cx + 6, cy + 6], fill=(182, 106, 114, 240))
        d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=(248, 226, 152, 255))

    return save_pbr_maps("b23_06_strip", img, emb, weave, metal_img=metal, rough_base=0.34, detail_rough=0.22, normal_strength=1.18, tex_size=256)


# Shared Cream Kerala Drape Skirt texture (for standalone blouse preview & wear, matching reference collage)
def make_ref_cream_skirt_tex():
    W, H = 512, 512
    weave = make_silk_weave(H, W, slub_amp=0.28, freq=2.0, seed=23991)
    soft = value_noise_2d(H, W, 16, 16, seed=23992) - 0.5
    r = 240.0 + (weave - 0.5) * 10.0 + soft * 6.0
    g = 232.0 + (weave - 0.5) * 10.0 + soft * 6.0
    b = 212.0 + (weave - 0.5) * 9.0 + soft * 5.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    metal = Image.new("L", (W, H), 0)
    md = ImageDraw.Draw(metal)
    emb = Image.new("L", (W, H), 24)
    ed = ImageDraw.Draw(emb)

    # Bottom metallic gold Kasavu border (v=0 -> y near H)
    d.rectangle([0, H - 46, W, H - 8], fill=(204, 158, 52, 250))
    md.rectangle([0, H - 46, W, H - 8], fill=212)
    ed.rectangle([0, H - 46, W, H - 8], fill=180)
    d.rectangle([0, H - 52, W, H - 48], fill=(204, 158, 52, 220))
    md.rectangle([0, H - 52, W, H - 48], fill=190)

    # Subtle diagonal waist-tuck gold pin-stripe near upper waist
    d.rectangle([0, 6, W, 14], fill=(214, 174, 72, 185))
    md.rectangle([0, 6, W, 14], fill=170)

    return save_pbr_maps("b23_ref_skirt", img, emb, weave, metal_img=metal, rough_base=0.66, detail_rough=0.24, normal_strength=0.90)


TEX_01_CREAM = make_01_cream_tex()
TEX_01_KASAVU = make_zari_border_tex("b23_01_kasavu", (236, 226, 202), pattern="kasavu", seed=23110)

TEX_02_MAROON = make_02_maroon_brocade_tex()
TEX_02_ZARI = make_zari_border_tex("b23_02_zari", (102, 22, 30), pattern="kanchipuram", seed=23210)

TEX_03_EMERALD = make_03_emerald_brocade_tex()

TEX_04_NAVY = make_04_navy_raw_silk_tex()
TEX_04_ZARI = make_zari_border_tex("b23_04_zari", (22, 40, 76), pattern="navy_zari", seed=23410)

TEX_05_OLIVE = make_05_olive_butti_tex()
TEX_05_ZARI = make_zari_border_tex("b23_05_zari", (68, 80, 40), pattern="kanchipuram", seed=23510)

TEX_06_ROSE = make_06_rose_brocade_tex()
TEX_06_ZARI = make_zari_border_tex("b23_06_zari", (184, 114, 122), gold_rgb=(218, 178, 86), hi_rgb=(248, 224, 144), pattern="kasavu", seed=23610)
TEX_06_STRIP = make_06_back_embroidered_strip_tex()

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
    roughness=0.55,
    metallic=0.0,
    sheen=0.38,
    alpha=1.0,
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
    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
    if alpha < 0.99:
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


# Materials for Batch 23 Blouses
MAT_GOLD_PIPING = make_blouse_mat("Mat_Blouse23_GoldPiping", base_color=(0.82, 0.63, 0.22), roughness=0.24, metallic=0.84, sheen=0.25)
MAT_GOLD_BUTTON = make_blouse_mat("Mat_Blouse23_GoldButton", base_color=(0.86, 0.68, 0.26), roughness=0.20, metallic=0.90, sheen=0.20)

MAT_01_CREAM = make_blouse_mat("Mat_Blouse23_01_CreamCottonSilk", roughness=0.64, sheen=0.34, tex_tuple=TEX_01_CREAM, uv_scale=(2.2, 1.5), normal_strength=0.42)
MAT_01_KASAVU = make_blouse_mat("Mat_Blouse23_01_GoldKasavu", roughness=0.26, metallic=0.80, sheen=0.30, tex_tuple=TEX_01_KASAVU, uv_scale=(2.0, 1.0), normal_strength=0.48)

MAT_02_MAROON = make_blouse_mat("Mat_Blouse23_02_MaroonBrocade", roughness=0.46, sheen=0.54, tex_tuple=TEX_02_MAROON, uv_scale=(2.6, 1.8), normal_strength=0.54)
MAT_02_ZARI = make_blouse_mat("Mat_Blouse23_02_GoldZari", roughness=0.24, metallic=0.82, sheen=0.32, tex_tuple=TEX_02_ZARI, uv_scale=(2.2, 1.0), normal_strength=0.54)
MAT_02_DORI = make_blouse_mat("Mat_Blouse23_02_MaroonDori", base_color=(0.36, 0.07, 0.10), roughness=0.52, metallic=0.14, sheen=0.40)

MAT_03_EMERALD = make_blouse_mat("Mat_Blouse23_03_EmeraldBrocade", roughness=0.44, sheen=0.58, tex_tuple=TEX_03_EMERALD, uv_scale=(2.8, 2.0), normal_strength=0.56)
MAT_03_EMERALD_SL = make_blouse_mat("Mat_Blouse23_03_EmeraldSleeve", roughness=0.44, sheen=0.58, tex_tuple=TEX_03_EMERALD, uv_scale=(1.4, 1.6), normal_strength=0.54)

MAT_04_NAVY = make_blouse_mat("Mat_Blouse23_04_NavyRawSilk", roughness=0.52, sheen=0.44, tex_tuple=TEX_04_NAVY, uv_scale=(2.4, 1.8), normal_strength=0.48)
MAT_04_ZARI = make_blouse_mat("Mat_Blouse23_04_GoldZari", roughness=0.26, metallic=0.80, sheen=0.30, tex_tuple=TEX_04_ZARI, uv_scale=(2.2, 1.0), normal_strength=0.50)

MAT_05_OLIVE = make_blouse_mat("Mat_Blouse23_05_OliveSilk", roughness=0.48, sheen=0.48, tex_tuple=TEX_05_OLIVE, uv_scale=(2.6, 1.8), normal_strength=0.52)
MAT_05_ZARI = make_blouse_mat("Mat_Blouse23_05_GoldZari", roughness=0.26, metallic=0.80, sheen=0.30, tex_tuple=TEX_05_ZARI, uv_scale=(2.2, 1.0), normal_strength=0.52)
MAT_05_TASSEL = make_blouse_mat("Mat_Blouse23_05_OliveTassel", base_color=(0.24, 0.29, 0.14), roughness=0.56, metallic=0.06, sheen=0.38)

MAT_06_ROSE = make_blouse_mat("Mat_Blouse23_06_RoseBrocade", roughness=0.46, sheen=0.56, tex_tuple=TEX_06_ROSE, uv_scale=(2.6, 1.8), normal_strength=0.52)
MAT_06_ZARI = make_blouse_mat("Mat_Blouse23_06_GoldZari", roughness=0.26, metallic=0.78, sheen=0.34, tex_tuple=TEX_06_ZARI, uv_scale=(2.0, 1.0), normal_strength=0.48)
MAT_06_SHEER = make_blouse_mat("Mat_Blouse23_06_SheerBack", base_color=(0.82, 0.56, 0.58), roughness=0.44, metallic=0.0, sheen=0.60, alpha=0.42)
MAT_06_STRIP = make_blouse_mat("Mat_Blouse23_06_EmbroideredStrip", roughness=0.32, metallic=0.55, sheen=0.42, tex_tuple=TEX_06_STRIP, uv_scale=(1.0, 1.0), normal_strength=0.58)

MAT_REF_SKIRT = make_blouse_mat("Mat_Blouse23_RefCreamSkirt", roughness=0.66, sheen=0.28, tex_tuple=TEX_REF_SKIRT, uv_scale=(2.4, 1.0), normal_strength=0.44)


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


# Exact tailored Sishna torso cross-section profile (fits cleanly over skin AND cleanly under Batch 01-06 saree pallus!)
def eval_blouse_surface(z, ang, bust_amp=0.0392, rad_pad=0.0):
    """Evaluate exact (x, y) on Sishna's tailored blouse surface at height z and angle ang (ang=pi/2 is back, 3*pi/2 is front)."""
    # Interpolate Sishna's anatomical cross-section rings
    rings = [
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


def create_blouse_bodice(
    name,
    mat,
    z_bot=1.076,
    z_top=1.352,
    segs=88,
    nz=24,
    sculpt_fn=None,
    cutout_fn=None,
    solidify=0.0022,
    subdiv=0,
    rad_pad=0.0,
):
    """High-resolution anatomically fitted blouse bodice with optional true geometric cutouts (keyholes/open backs)."""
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
            x, y = eval_blouse_surface(zc, ang, rad_pad=rad_pad)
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

    # Remove unused vertices left by cutouts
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


def create_button(name, pos, radius, mat):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=radius)
    for v in bm.verts:
        v.co.y *= 0.48
        v.co += Vector(pos)
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def create_latkan_tassel(name, top_pos, mat_body, mat_cap, length=0.026, rad=0.0085):
    """3D Indian conical bell tassel (latkan) hanging from a dori cord."""
    parts = []
    # Gold cap bead at top
    cap = create_button(f"{name}_cap", top_pos, rad * 0.45, mat_cap)
    parts.append(cap)
    # Conical bell skirt
    p0 = Vector(top_pos)
    pts = [
        ((p0.x, p0.y, p0.z - 0.002), rad * 0.28, rad * 0.28),
        ((p0.x, p0.y + 0.001, p0.z - length * 0.55), rad * 0.72, rad * 0.72),
        ((p0.x, p0.y + 0.002, p0.z - length), rad, rad),
    ]
    bell = create_tube_along_points(f"{name}_bell", pts, mat_body, segs=12, cap_start=True, cap_end=True, subdiv=0)
    parts.append(bell)
    # Gold bottom trim ring
    rim_pts = [
        ((p0.x, p0.y + 0.002, p0.z - length + 0.003), rad * 1.03, rad * 1.03),
        ((p0.x, p0.y + 0.002, p0.z - length - 0.001), rad * 1.05, rad * 1.05),
    ]
    rim = create_tube_along_points(f"{name}_rim", rim_pts, mat_cap, segs=12, cap_start=False, cap_end=False, subdiv=0)
    parts.append(rim)
    return parts


def build_dori_bow(name, z_height, half_span, y_back, cord_mat, tassel_mat=None, gold_mat=MAT_GOLD_PIPING, hang_len=0.075):
    """3D back tie-string dori spanning across an open back with center knot, twin bow loops, and hanging cords/latkans."""
    parts = []
    r_cord = 0.0024
    # Horizontal span string from left edge to right edge
    span_pts = []
    for i in range(9):
        t = i / 8.0
        x = -half_span + t * (2.0 * half_span)
        sag = -0.0035 * math.sin(t * math.pi)
        # Follow gentle back curve
        y_c = y_back + 0.004 * (1.0 - (2.0 * t - 1.0) ** 2)
        span_pts.append(((x, y_c, z_height + sag), r_cord, r_cord))
    parts.append(create_tube_along_points(f"{name}_span", span_pts, cord_mat, segs=8, cap_start=True, cap_end=True, subdiv=0))

    # Center knot
    knot_y = y_back + 0.006
    knot_z = z_height - 0.003
    parts.append(create_button(f"{name}_knot", (0.0, knot_y, knot_z), 0.0052, cord_mat))

    # Twin bow loops (left and right)
    for sx, stag in ((1.0, "L"), (-1.0, "R")):
        loop_pts = [
            ((0.0, knot_y, knot_z), r_cord * 0.9, r_cord * 0.9),
            ((sx * 0.015, knot_y + 0.004, knot_z + 0.008), r_cord * 0.95, r_cord * 0.95),
            ((sx * 0.024, knot_y + 0.005, knot_z + 0.001), r_cord * 0.95, r_cord * 0.95),
            ((sx * 0.014, knot_y + 0.003, knot_z - 0.007), r_cord * 0.95, r_cord * 0.95),
            ((0.0, knot_y, knot_z), r_cord * 0.9, r_cord * 0.9),
        ]
        parts.append(create_tube_along_points(f"{name}_loop_{stag}", loop_pts, cord_mat, segs=6, subdiv=0))

        # Hanging cord end
        end_x = sx * 0.010
        end_y = knot_y + 0.005
        end_z = knot_z - hang_len
        hang_pts = [
            ((sx * 0.002, knot_y, knot_z - 0.002), r_cord * 0.88, r_cord * 0.88),
            ((sx * 0.006, knot_y + 0.003, knot_z - hang_len * 0.45), r_cord * 0.88, r_cord * 0.88),
            ((end_x, end_y, end_z), r_cord * 0.85, r_cord * 0.85),
        ]
        parts.append(create_tube_along_points(f"{name}_hang_{stag}", hang_pts, cord_mat, segs=6, cap_end=True, subdiv=0))

        if tassel_mat is not None:
            parts.extend(create_latkan_tassel(f"{name}_latkan_{stag}", (end_x, end_y, end_z), tassel_mat, gold_mat, length=0.024, rad=0.0075))
    return parts


def build_neckline_piping(name, sculpt_fn, mat, z_top=1.352, segs=72, radius=0.0028, rad_pad=0.0015):
    """Follows the exact top edge of a sculpted neckline around front & back with a crisp 3D piping tube."""
    pts = []
    for i in range(segs + 1):
        u = (i % segs) / segs
        ang = math.pi * 0.5 + 2.0 * math.pi * u
        ca, sa = math.cos(ang), math.sin(ang)
        x, y = eval_blouse_surface(z_top, ang, rad_pad=rad_pad)
        if sculpt_fn is not None:
            x, y, z_mod = sculpt_fn(x, y, z_top, ca, sa, ang, 1.0)
        else:
            z_mod = z_top
        pts.append(((x, y, z_mod), radius, radius))
    return create_tube_along_points(name, pts, mat, segs=8, subdiv=0)


def build_hem_piping(name, z_bot, mat, segs=64, radius=0.0026, rad_pad=0.0018):
    pts = []
    for i in range(segs + 1):
        u = (i % segs) / segs
        ang = math.pi * 0.5 + 2.0 * math.pi * u
        x, y = eval_blouse_surface(z_bot, ang, rad_pad=rad_pad)
        pts.append(((x, y, z_bot), radius, radius))
    return create_tube_along_points(name, pts, mat, segs=8, subdiv=0)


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


def make_arm_weights(sx):
    sh = "Shoulder_L" if sx > 0 else "Shoulder_R"
    ua = "UpperArm_L" if sx > 0 else "UpperArm_R"
    fa = "Forearm_L" if sx > 0 else "Forearm_R"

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
        else:
            t = smoothstep(1.125, 1.020, z)
            return {ua: 1.0 - t, fa: t}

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


def build_tailored_sleeve(name, sx, z_end, main_mat, cuff_mat=None, cuff_h=0.028, pip_mat=None):
    """Fitted traditional Indian blouse sleeve following Sishna's UpperArm bone seamlessly with natural deltoid slope."""
    parts = []
    stag = "L" if sx > 0 else "R"
    aw = make_arm_weights(sx)

    def arm_center(z):
        t = (1.33 - z) / (1.33 - 1.07)
        x = sx * (0.154 + (0.206 - 0.154) * t)
        y = 0.001 + 0.003 * t
        return (x, y, z)

    def arm_rad(z):
        # Smooth anatomical upper-arm taper with tailored clearance
        t = max(0.0, min(1.0, (1.30 - z) / 0.24))
        return 0.0475 - 0.0080 * t

    n_rings = 7 if z_end < 1.15 else 5
    # Sleek shoulder cap covering Sishna's deltoid crown cleanly (zero skin poke-through, zero bump!)
    slv_pts = [
        ((sx * 0.112, 0.001, 1.334), 0.0405, 0.0415),
        ((sx * 0.142, 0.002, 1.324), 0.0495, 0.0485),
        ((sx * 0.160, 0.002, 1.300), 0.0480, 0.0470),
    ]
    for i in range(1, n_rings):
        t = i / max(1, n_rings - 1)
        zc = 1.302 - t * (1.302 - z_end)
        r = arm_rad(zc)
        slv_pts.append((arm_center(zc), r, r * 0.98))

    slv = create_tube_along_points(f"{name}_slv_{stag}", slv_pts, main_mat, segs=22, subdiv=1)
    assign_weights(slv, aw)
    parts.append(slv)

    if cuff_mat is not None and cuff_h > 0.0:
        z_c0 = z_end + cuff_h
        z_c1 = z_end - 0.002
        r0 = arm_rad(z_c0) + 0.0016
        r1 = arm_rad(z_c1) + 0.0014
        cuff_pts = [
            (arm_center(z_c0), r0, r0 * 0.98),
            (arm_center((z_c0 + z_c1) * 0.5), (r0 + r1) * 0.5, (r0 + r1) * 0.49),
            (arm_center(z_c1), r1, r1 * 0.98),
        ]
        cuff = create_tube_along_points(f"{name}_cuff_{stag}", cuff_pts, cuff_mat, segs=22, subdiv=0)
        assign_weights(cuff, aw)
        parts.append(cuff)
    elif pip_mat is not None:
        r_e = arm_rad(z_end) + 0.0014
        pip_pts = [
            (arm_center(z_end + 0.005), r_e, r_e * 0.98),
            (arm_center(z_end - 0.002), r_e, r_e * 0.98),
        ]
        pip = create_tube_along_points(f"{name}_pip_{stag}", pip_pts, pip_mat, segs=22, subdiv=0)
        assign_weights(pip, aw)
        parts.append(pip)

    return parts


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
# 3. SIX UNIQUE BATCH 23 TRADITIONAL BLOUSE BUILDERS
# ============================================================

# ------------------------------------------------------------
# 23-01: CLASSIC KERALA SAREE BLOUSE
# ------------------------------------------------------------
def build_23_01_kerala_classic():
    name = "blouse_23_01_kerala_classic"
    parts = []

    def sculpt_01(x, y, z, ca, sa, ang, tv):
        if z > 1.240:
            t_top = smoothstep(1.240, 1.352, z)
            # Wide graceful rounded U-neckline in front
            if sa < -0.18 and abs(x) < 0.098:
                w_f = smoothstep(0.098, 0.008, abs(x)) * smoothstep(-0.18, -0.68, sa)
                z -= 0.088 * w_f * t_top
            # Deep wide rounded U-scoop back
            elif sa > 0.18 and abs(x) < 0.098:
                w_b = smoothstep(0.098, 0.008, abs(x)) * smoothstep(0.18, 0.68, sa)
                z -= 0.128 * w_b * t_top
        return (x, y, z)

    body = create_blouse_bodice(name + "_body", MAT_01_CREAM, z_bot=1.076, z_top=1.352, segs=88, nz=24, sculpt_fn=sculpt_01)
    assign_weights(body, torso_weights)
    parts.append(body)

    # Subtle center-back hook-and-eye closure seam strip below the U-back
    cb_pts = []
    for i in range(6):
        zc = 1.078 + (i / 5.0) * (1.224 - 1.078)
        xb, yb = eval_blouse_surface(zc, math.pi * 0.5, rad_pad=0.0022)
        cb_pts.append(((xb, yb, zc), 0.0036, 0.0018))
    cb = create_tube_along_points(name + "_backseam", cb_pts, MAT_01_CREAM, segs=8, cap_start=True, cap_end=True, subdiv=0)
    assign_weights(cb, torso_weights)
    parts.append(cb)

    # Fitted short sleeves with metallic gold Kasavu border cuffs
    for sx in (1.0, -1.0):
        parts.extend(build_tailored_sleeve(name, sx, 1.198, MAT_01_CREAM, cuff_mat=MAT_01_KASAVU, cuff_h=0.032))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 23-02: KANCHIPURAM-STYLE BLOUSE
# ------------------------------------------------------------
def build_23_02_kanchipuram():
    name = "blouse_23_02_kanchipuram"
    parts = []

    def sculpt_02(x, y, z, ca, sa, ang, tv):
        if z > 1.210:
            t_top = smoothstep(1.210, 1.352, z)
            # Wide sweetheart-notch front neckline
            if sa < -0.18 and abs(x) < 0.098:
                u_x = abs(x) / 0.098
                # Sweetheart arch dipping sharply at center notch
                sw = (1.0 - u_x * u_x) ** 0.72
                notch = 0.022 * math.exp(-((x / 0.015) ** 2))
                w_f = smoothstep(-0.18, -0.68, sa)
                z -= (0.082 * sw + notch) * w_f * t_top
            # Deep square-rounded open U-back
            elif sa > 0.18 and abs(x) < 0.092:
                u_x = abs(x) / 0.092
                sq_u = max(0.0, 1.0 - (u_x ** 3.2))
                w_b = smoothstep(0.18, 0.65, sa)
                z -= 0.182 * sq_u * w_b * t_top
        return (x, y, z)

    body = create_blouse_bodice(name + "_body", MAT_02_MAROON, z_bot=1.074, z_top=1.352, segs=92, nz=26, sculpt_fn=sculpt_02)
    assign_weights(body, torso_weights)
    parts.append(body)

    # Crisp metallic gold piping along the sweetheart-notch front & deep U-back neckline
    neck_pip = build_neckline_piping(name + "_neckpip", sculpt_02, MAT_GOLD_PIPING, z_top=1.352, segs=84, radius=0.0028)
    assign_weights(neck_pip, torso_weights)
    parts.append(neck_pip)

    # Fine gold hem piping
    hem_pip = build_hem_piping(name + "_hempip", 1.074, MAT_GOLD_PIPING, segs=64, radius=0.0024)
    assign_weights(hem_pip, torso_weights)
    parts.append(hem_pip)

    # Upper back tie-string dori with bow & hanging cords across the deep open back
    _, yb_top = eval_blouse_surface(1.312, math.pi * 0.5, rad_pad=0.002)
    dori_parts = build_dori_bow(name + "_dori", 1.312, 0.088, yb_top, MAT_02_DORI, tassel_mat=None, hang_len=0.115)
    for dp in dori_parts:
        assign_weights(dp, torso_weights)
        parts.append(dp)

    # Fitted short sleeves with rich ornate Kanchipuram gold zari borders
    for sx in (1.0, -1.0):
        parts.extend(build_tailored_sleeve(name, sx, 1.198, MAT_02_MAROON, cuff_mat=MAT_02_ZARI, cuff_h=0.036))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 23-03: ELBOW-SLEEVE STRUCTURED BLOUSE
# ------------------------------------------------------------
def build_23_03_elbow_structured():
    name = "blouse_23_03_elbow_structured"
    parts = []

    def sculpt_03(x, y, z, ca, sa, ang, tv):
        if z > 1.230:
            t_top = smoothstep(1.230, 1.352, z)
            # Crisp structured sweetheart neckline in front
            if sa < -0.18 and abs(x) < 0.098:
                u_x = abs(x) / 0.098
                # Distinct twin-arch sweetheart curve meeting at center V-point
                arch = math.sin(min(1.0, u_x) * math.pi) * 0.014
                base_dip = (1.0 - u_x * u_x) ** 0.80
                center_v = 0.024 * math.exp(-((x / 0.022) ** 2))
                w_f = smoothstep(-0.18, -0.68, sa)
                z -= (0.076 * base_dip + center_v - arch) * w_f * t_top
            # Deep classic U-shaped back neckline
            elif sa > 0.18 and abs(x) < 0.096:
                w_b = smoothstep(0.096, 0.008, abs(x)) * smoothstep(0.18, 0.68, sa)
                z -= 0.145 * w_b * t_top
        return (x, y, z)

    body = create_blouse_bodice(name + "_body", MAT_03_EMERALD, z_bot=1.074, z_top=1.352, segs=88, nz=24, sculpt_fn=sculpt_03)
    assign_weights(body, torso_weights)
    parts.append(body)

    # Subtle matching emerald-piped neckline & hem finish
    neck_pip = build_neckline_piping(name + "_neckpip", sculpt_03, MAT_03_EMERALD, z_top=1.352, segs=80, radius=0.0028)
    assign_weights(neck_pip, torso_weights)
    parts.append(neck_pip)

    # Fitted elbow-length sleeves (extending cleanly down to z=1.088 with Forearm blend)
    for sx in (1.0, -1.0):
        parts.extend(build_tailored_sleeve(name, sx, 1.088, MAT_03_EMERALD_SL, cuff_mat=None, pip_mat=MAT_03_EMERALD))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 23-04: HIGH-NECK TRADITIONAL BLOUSE
# ------------------------------------------------------------
def build_23_04_high_neck():
    name = "blouse_23_04_high_neck"
    parts = []

    # True geometric teardrop keyhole cutout on the upper-mid back (y > 0)
    def cutout_04(cx, cy, cz):
        if cy <= 0.02:
            return False
        # Teardrop shape from z=1.185 to z=1.335
        if 1.182 <= cz <= 1.336:
            tz = (cz - 1.182) / (1.336 - 1.182)  # 0 at bottom, 1 at top tip
            # Wider rounded lower belly, tapering to crisp upper point
            half_w = 0.046 * math.sin(tz * math.pi) * (1.18 - 0.52 * tz)
            if abs(cx) < half_w:
                return True
        return False

    body = create_blouse_bodice(
        name + "_body", MAT_04_NAVY, z_bot=1.074, z_top=1.356, segs=96, nz=28,
        sculpt_fn=None, cutout_fn=cutout_04,
    )
    assign_weights(body, torso_weights)
    parts.append(body)

    # High standing Mandarin Collar (z=1.352 to z=1.404)
    collar = create_blouse_bodice(
        name + "_collar", MAT_04_NAVY, z_bot=1.350, z_top=1.404, segs=64, nz=6,
        solidify=0.0028, subdiv=1, rad_pad=0.002,
    )
    assign_weights(collar, torso_weights)
    parts.append(collar)

    # Crisp gold piping along top & base of mandarin collar
    c_top_pip = build_hem_piping(name + "_ctop_pip", 1.404, MAT_GOLD_PIPING, segs=56, radius=0.0026, rad_pad=0.0032)
    assign_weights(c_top_pip, torso_weights)
    parts.append(c_top_pip)
    c_bot_pip = build_hem_piping(name + "_cbot_pip", 1.352, MAT_GOLD_PIPING, segs=56, radius=0.0022, rad_pad=0.0026)
    assign_weights(c_bot_pip, torso_weights)
    parts.append(c_bot_pip)

    # Center-front gold-piped placket rails + 9 gleaming metallic gold buttons
    for sx_p, ptag in ((-0.009, "R"), (0.009, "L")):
        pl_pts = []
        for i in range(14):
            zc = 1.076 + (i / 13.0) * (1.398 - 1.076)
            ang = math.pi * 1.5 + sx_p * 1.1
            xf, yf = eval_blouse_surface(zc, ang, rad_pad=0.0032)
            pl_pts.append(((sx_p, yf, zc), 0.0020, 0.0020))
        pl = create_tube_along_points(name + f"_placket_{ptag}", pl_pts, MAT_GOLD_PIPING, segs=6, cap_start=True, cap_end=True, subdiv=0)
        assign_weights(pl, torso_weights)
        parts.append(pl)

    for bi in range(9):
        zb = 1.096 + bi * ((1.376 - 1.096) / 8.0)
        _, yf = eval_blouse_surface(zb, math.pi * 1.5, rad_pad=0.0046)
        btn = create_button(name + f"_btn_{bi}", (0.0, yf, zb), 0.0050, MAT_GOLD_BUTTON)
        assign_weights(btn, torso_weights)
        parts.append(btn)

    # Gold piping outlining the back teardrop keyhole cutout + vertical lower back seam + horizontal band
    kh_pts = []
    n_kh = 32
    for i in range(n_kh + 1):
        th = 2.0 * math.pi * (i % n_kh) / n_kh
        tz = 0.5 - 0.5 * math.cos(th)
        zc = 1.182 + tz * (1.336 - 1.182)
        half_w = 0.046 * math.sin(tz * math.pi) * (1.18 - 0.52 * tz)
        xc = math.sin(th) * half_w
        ang = math.pi * 0.5 - math.atan2(xc, 0.095)
        _, yb = eval_blouse_surface(zc, ang, rad_pad=0.0032)
        kh_pts.append(((xc, yb, zc), 0.0026, 0.0026))
    kh_pip = create_tube_along_points(name + "_keyhole_pip", kh_pts, MAT_GOLD_PIPING, segs=6, subdiv=0)
    assign_weights(kh_pip, torso_weights)
    parts.append(kh_pip)

    # Vertical gold-piped back seam below keyhole (z=1.076 to z=1.182)
    vb_pts = []
    for i in range(6):
        zc = 1.076 + (i / 5.0) * (1.182 - 1.076)
        _, yb = eval_blouse_surface(zc, math.pi * 0.5, rad_pad=0.0030)
        vb_pts.append(((0.0, yb, zc), 0.0024, 0.0024))
    vb = create_tube_along_points(name + "_backseam_pip", vb_pts, MAT_GOLD_PIPING, segs=6, cap_start=True, cap_end=True, subdiv=0)
    assign_weights(vb, torso_weights)
    parts.append(vb)

    # Horizontal gold piping band across lower back (z=1.112)
    hb_pts = []
    for i in range(24):
        u = -0.22 + (i / 23.0) * 0.44
        ang = math.pi * 0.5 + u * math.pi * 2.0
        xb, yb = eval_blouse_surface(1.112, ang, rad_pad=0.0028)
        hb_pts.append(((xb, yb, 1.112), 0.0022, 0.0022))
    hb = create_tube_along_points(name + "_backband_pip", hb_pts, MAT_GOLD_PIPING, segs=6, cap_start=True, cap_end=True, subdiv=0)
    assign_weights(hb, torso_weights)
    parts.append(hb)

    # Elbow-length sleeves with navy-and-gold woven zari border bands
    for sx in (1.0, -1.0):
        parts.extend(build_tailored_sleeve(name, sx, 1.096, MAT_04_NAVY, cuff_mat=MAT_04_ZARI, cuff_h=0.030))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 23-05: BACK-TIE TRADITIONAL BLOUSE (DUAL DORIS & LATKANS)
# ------------------------------------------------------------
def build_23_05_back_tie():
    name = "blouse_23_05_back_tie"
    parts = []

    def sculpt_05(x, y, z, ca, sa, ang, tv):
        if z > 1.180:
            t_top = smoothstep(1.180, 1.352, z)
            # Sweetheart front neckline
            if sa < -0.18 and abs(x) < 0.098:
                u_x = abs(x) / 0.098
                base_dip = (1.0 - u_x * u_x) ** 0.78
                center_v = 0.022 * math.exp(-((x / 0.022) ** 2))
                w_f = smoothstep(-0.18, -0.68, sa)
                z -= (0.076 * base_dip + center_v) * w_f * t_top
            # Deep dramatic open U/V back extending down to the lower back tie
            elif sa > 0.16 and abs(x) < 0.102:
                u_x = abs(x) / 0.102
                open_u = max(0.0, 1.0 - (u_x ** 2.4))
                w_b = smoothstep(0.16, 0.62, sa)
                z -= 0.215 * open_u * w_b * t_top
        return (x, y, z)

    # Also open the small lower-back inverted-V split below the lower tie (z=1.074..1.135)
    def cutout_05(cx, cy, cz):
        if cy > 0.04 and cz < 1.132:
            t = max(0.0, (1.132 - cz) / (1.132 - 1.074))
            if abs(cx) < 0.048 * t:
                return True
        return False

    body = create_blouse_bodice(
        name + "_body", MAT_05_OLIVE, z_bot=1.074, z_top=1.352, segs=92, nz=28,
        sculpt_fn=sculpt_05, cutout_fn=cutout_05,
    )
    assign_weights(body, torso_weights)
    parts.append(body)

    # Gold piping along sweetheart front & deep open back
    neck_pip = build_neckline_piping(name + "_neckpip", sculpt_05, MAT_GOLD_PIPING, z_top=1.352, segs=88, radius=0.0028)
    assign_weights(neck_pip, torso_weights)
    parts.append(neck_pip)

    # DUAL tie-string doris with bows & olive-and-gold conical bell latkan tassels!
    _, yb_hi = eval_blouse_surface(1.318, math.pi * 0.5, rad_pad=0.002)
    dori_top = build_dori_bow(name + "_dori_top", 1.318, 0.092, yb_hi, MAT_05_TASSEL, tassel_mat=MAT_05_TASSEL, gold_mat=MAT_GOLD_PIPING, hang_len=0.082)
    for dp in dori_top:
        assign_weights(dp, torso_weights)
        parts.append(dp)

    _, yb_lo = eval_blouse_surface(1.134, math.pi * 0.5, rad_pad=0.002)
    dori_bot = build_dori_bow(name + "_dori_bot", 1.134, 0.046, yb_lo, MAT_05_TASSEL, tassel_mat=MAT_05_TASSEL, gold_mat=MAT_GOLD_PIPING, hang_len=0.068)
    for dp in dori_bot:
        assign_weights(dp, torso_weights)
        parts.append(dp)

    # Fitted short sleeves with olive-and-gold zari border cuffs
    for sx in (1.0, -1.0):
        parts.extend(build_tailored_sleeve(name, sx, 1.202, MAT_05_OLIVE, cuff_mat=MAT_05_ZARI, cuff_h=0.034))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 23-06: CONTEMPORARY DESIGNER BLOUSE (CHEST KEYHOLE + SHEER ILLUSION BACK)
# ------------------------------------------------------------
def build_23_06_contemporary_designer():
    name = "blouse_23_06_contemporary_designer"
    parts = []

    def sculpt_06_solid(x, y, z, ca, sa, ang, tv):
        if z > 1.210:
            t_top = smoothstep(1.210, 1.352, z)
            # Wide graceful boat/round front neckline
            if sa < -0.18 and abs(x) < 0.104:
                u_x = abs(x) / 0.104
                w_f = (1.0 - u_x * u_x) * smoothstep(-0.18, -0.68, sa)
                z -= 0.056 * w_f * t_top
            # Deep solid-brocade U-cutout in back (covered by sheer illusion mesh!)
            elif sa > 0.18 and abs(x) < 0.096:
                u_x = abs(x) / 0.096
                sq_u = max(0.0, 1.0 - (u_x ** 2.8))
                w_b = smoothstep(0.18, 0.65, sa)
                z -= 0.186 * sq_u * w_b * t_top
        return (x, y, z)

    # Small chest teardrop keyhole cutout just below the front boat neckline
    def cutout_06_front(cx, cy, cz):
        if cy >= -0.02:
            return False
        if 1.234 <= cz <= 1.284:
            tz = (cz - 1.234) / (1.284 - 1.234)
            half_w = 0.023 * math.sin(tz * math.pi) * (1.16 - 0.48 * tz)
            if abs(cx) < half_w:
                return True
        return False

    body = create_blouse_bodice(
        name + "_body", MAT_06_ROSE, z_bot=1.074, z_top=1.352, segs=96, nz=28,
        sculpt_fn=sculpt_06_solid, cutout_fn=cutout_06_front,
    )
    assign_weights(body, torso_weights)
    parts.append(body)

    # Gold piping along front boat neckline & back U-frame
    neck_pip = build_neckline_piping(name + "_neckpip", sculpt_06_solid, MAT_GOLD_PIPING, z_top=1.352, segs=88, radius=0.0024)
    assign_weights(neck_pip, torso_weights)
    parts.append(neck_pip)

    # Delicate gold piping around small front chest teardrop keyhole
    fkh_pts = []
    for i in range(25):
        th = 2.0 * math.pi * (i % 24) / 24
        tz = 0.5 - 0.5 * math.cos(th)
        zc = 1.234 + tz * (1.284 - 1.234)
        half_w = 0.023 * math.sin(tz * math.pi) * (1.16 - 0.48 * tz)
        xc = math.sin(th) * half_w
        ang = math.pi * 1.5 + math.atan2(xc, 0.115)
        _, yf = eval_blouse_surface(zc, ang, rad_pad=0.0032)
        fkh_pts.append(((xc, yf, zc), 0.0017, 0.0017))
    fkh = create_tube_along_points(name + "_chest_kh_pip", fkh_pts, MAT_GOLD_PIPING, segs=6, subdiv=0)
    assign_weights(fkh, torso_weights)
    parts.append(fkh)

    # Subtle center-front vertical gold-piped seam below the chest keyhole
    cf_pts = []
    for i in range(8):
        zc = 1.076 + (i / 7.0) * (1.234 - 1.076)
        _, yf = eval_blouse_surface(zc, math.pi * 1.5, rad_pad=0.0028)
        cf_pts.append(((0.0, yf, zc), 0.0018, 0.0018))
    cf = create_tube_along_points(name + "_frontseam", cf_pts, MAT_GOLD_PIPING, segs=6, cap_start=True, cap_end=True, subdiv=0)
    assign_weights(cf, torso_weights)
    parts.append(cf)

    # Sheer rose illusion-mesh back panel spanning across the open U-back (z=1.164 to z=1.348)
    def cutout_06_sheer_only(cx, cy, cz):
        # Keep ONLY the back U-cutout region!
        if cy <= 0.025:
            return True
        if abs(cx) > 0.098:
            return True
        return False

    sheer_back = create_blouse_bodice(
        name + "_sheer_back", MAT_06_SHEER, z_bot=1.162, z_top=1.348, segs=64, nz=14,
        sculpt_fn=None, cutout_fn=cutout_06_sheer_only, solidify=0.0008, subdiv=0, rad_pad=0.0008,
    )
    assign_weights(sheer_back, torso_weights)
    parts.append(sheer_back)

    # Ornate vertical gold-and-rose embroidered center strip down the sheer back (width ~2.6 cm)
    strip_mesh = bpy.data.meshes.new(name + "_back_strip")
    strip_obj = bpy.data.objects.new(name + "_back_strip", strip_mesh)
    bpy.context.collection.objects.link(strip_obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    nz_s, nx_s = 16, 4
    grid = []
    for iz in range(nz_s):
        tv = iz / (nz_s - 1)
        zc = 1.158 + tv * (1.350 - 1.158)
        row = []
        for ix in range(nx_s):
            tu = ix / (nx_s - 1)
            xc = (tu - 0.5) * 0.026
            ang = math.pi * 0.5 - math.atan2(xc, 0.095)
            _, yb = eval_blouse_surface(zc, ang, rad_pad=0.0026)
            row.append(bm.verts.new((xc, yb, zc)))
        grid.append(row)
    for iz in range(nz_s - 1):
        for ix in range(nx_s - 1):
            f = bm.faces.new((grid[iz][ix], grid[iz][ix + 1], grid[iz + 1][ix + 1], grid[iz + 1][ix]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (ix / (nx_s - 1), iz / (nz_s - 1))
            f.loops[1][uv_layer].uv = ((ix + 1) / (nx_s - 1), iz / (nz_s - 1))
            f.loops[2][uv_layer].uv = ((ix + 1) / (nx_s - 1), (iz + 1) / (nz_s - 1))
            f.loops[3][uv_layer].uv = (ix / (nx_s - 1), (iz + 1) / (nz_s - 1))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(strip_mesh)
    bm.free()
    strip_obj.data.materials.append(MAT_06_STRIP)
    smod = strip_obj.modifiers.new("Solidify", 'SOLIDIFY')
    smod.thickness = 0.0022
    smod.offset = 1.0
    bpy.context.view_layer.objects.active = strip_obj
    bpy.ops.object.modifier_apply(modifier=smod.name)
    assign_weights(strip_obj, torso_weights)
    parts.append(strip_obj)

    # Sleek short cap-sleeves with rose-and-gold zari cuffs
    for sx in (1.0, -1.0):
        parts.extend(build_tailored_sleeve(name, sx, 1.226, MAT_06_ROSE, cuff_mat=MAT_06_ZARI, cuff_h=0.026))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# SHARED REFERENCE CREAM KERALA DRAPE SKIRT (FOR STANDALONE BLOUSE WEAR)
# ------------------------------------------------------------
def build_shared_ref_cream_skirt():
    name = "blouse_23_ref_skirt"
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
                # Subtle soft front saree pleat ripples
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


# Build & export all 6 Batch 23 Traditional Blouses + shared reference cream skirt
b23_1 = build_23_01_kerala_classic()
b23_2 = build_23_02_kanchipuram()
b23_3 = build_23_03_elbow_structured()
b23_4 = build_23_04_high_neck()
b23_5 = build_23_05_back_tie()
b23_6 = build_23_06_contemporary_designer()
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
print(f"Exported Batch 23 Traditional Blouses GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 4. RENDER STUDIO 3D THUMBNAIL ATLAS (3x2) — UPPER-BODY BLOUSE FOCUS
# ============================================================
BLOUSE_LIST = [
    "blouse_23_01_kerala_classic",
    "blouse_23_02_kanchipuram",
    "blouse_23_03_elbow_structured",
    "blouse_23_04_high_neck",
    "blouse_23_05_back_tie",
    "blouse_23_06_contemporary_designer",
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
scene.view_settings.exposure = -0.10

world = bpy.data.worlds.new("Batch23ThumbWorld")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.78, 0.76, 0.74, 1.0)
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


add_area("Key", (1.8, -1.8, 2.0), (58, 0, 42), 120, 1.4, (1.0, 0.98, 0.94))
add_area("Fill", (-2.0, -1.5, 1.4), (72, 0, -50), 58, 2.0, (0.92, 0.95, 1.0))
add_area("Rim", (-0.3, 2.0, 1.9), (-58, 0, 180), 86, 1.6, (1.0, 0.94, 0.84))

# Frame Sishna from head to upper hips so every blouse neckline, sleeve & gold zari border is crystal clear!
cam_d = bpy.data.cameras.new("ThumbCam")
cam_d.lens = 65
cam_o = bpy.data.objects.new("ThumbCam", cam_d)
scene.collection.objects.link(cam_o)
scene.camera = cam_o
cam_o.location = Vector((0.12, -1.88, 1.30))
cam_o.rotation_euler = (Vector((0.0, 0.0, 1.24)) - cam_o.location).to_track_quat('-Z', 'Y').to_euler()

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
        if base_name == "blouse_23_ref_skirt":
            o.hide_render = False
            o.hide_viewport = False
        elif base_name.startswith("blouse_23_"):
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


COLS, ROWS = 3, 2
atlas = Image.new("RGBA", (COLS * TILE_W, ROWS * TILE_H), (0, 0, 0, 0))
for idx, sname in enumerate(BLOUSE_LIST):
    for k, obj in blouse_objs.items():
        obj.hide_render = (k != sname)
        obj.hide_viewport = (k != sname)
    out_tile = os.path.join(TMP_THUMBS, f"{sname}.png")
    scene.render.filepath = out_tile
    bpy.ops.render.render(write_still=True)
    atlas.paste(make_studio_card(out_tile), ((idx % COLS) * TILE_W, (idx // COLS) * TILE_H))

atlas.save(OUT_ATLAS)
print(f"Saved Batch 23 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")

# Also render a 3x2 Back-View inspection contact sheet to /tmp/batch23_back_check.png
cam_o.location = Vector((-0.10, 1.88, 1.30))
cam_o.rotation_euler = (Vector((0.0, 0.0, 1.24)) - cam_o.location).to_track_quat('-Z', 'Y').to_euler()
back_atlas = Image.new("RGBA", (COLS * TILE_W, ROWS * TILE_H), (0, 0, 0, 0))
for idx, sname in enumerate(BLOUSE_LIST):
    for k, obj in blouse_objs.items():
        obj.hide_render = (k != sname)
        obj.hide_viewport = (k != sname)
    out_tile = os.path.join(TMP_THUMBS, f"{sname}_back.png")
    scene.render.filepath = out_tile
    bpy.ops.render.render(write_still=True)
    back_atlas.paste(make_studio_card(out_tile), ((idx % COLS) * TILE_W, (idx // COLS) * TILE_H))
back_atlas.save("/tmp/batch23_back_check.png")
print("Saved Back-View check sheet -> /tmp/batch23_back_check.png")
