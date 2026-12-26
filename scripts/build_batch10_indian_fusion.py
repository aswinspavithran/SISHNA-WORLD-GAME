"""
Build Batch 10 — Indian Fusion Clothing (6 unique, wearable, fully rigged 3D outfits)
into assets/models/clothing/batch10_indian_fusion.glb, using Sishna's exact 33-bone SishnaRig
armature and body measurements so every outfit fits Sishna with zero clipping and deforms
with tailored cloth physics across Idle, Walk, Turn, Dance, Wave, and Sit.

Six Unique Designs (matching Batch 10 reference collage):
1. 10-01 Long Ethnic Jacket with Trousers (fusion_01_ethnic_jacket):
   Cream/ivory floral-embroidered long open-front ethnic jacket (standing mandarin collar,
   3/4 sleeves with ornate cuffs, wide terracotta-gold front & hem borders, ankle/lower-calf
   A-line silhouette) layered over a fitted sleeveless ivory inner top and tailored straight
   ivory ankle trousers with a delicate gold waist trim.
2. 10-02 Dhoti Pants with a Short Ethnic Top (fusion_02_dhoti_top):
   Deep maroon/burgundy sleeveless fitted peplum ethnic top with wide U-front neckline, deep
   scooped U-back with gold tie-up dori & tassels, antique-gold floral motifs & peplum border,
   paired with voluminous draped ivory/cream dhoti pants with deep cascading U-shaped cowl
   folds and tapered fitted ankle cuffs.
3. 10-03 Saree-Inspired Gown (fusion_03_saree_gown):
   Dusty rose / blush pink embroidered sleeveless bodice with deep U-back and champagne-silver
   floral beadwork, flowing floor-length pleated chiffon/georgette gown skirt, diagonal
   saree drape across the chest & front skirt with beaded trim, layered curved back hip cowl,
   and a long sheer pleated left-shoulder pallu trail.
4. 10-04 Kurti with a Cape (fusion_04_kurti_cape):
   Deep slate-blue / dark teal-navy sleeveless straight knee-length kurti with side slits and
   matching tailored slim ankle trousers, layered beneath a dramatic sheer floral-embroidered
   navy-slate high-low cape with a front tie-up ribbon bow, fluttering elbow cape sides,
   gold-bordered edges, and sweeping calf-length back cascade.
5. 10-05 Asymmetrical Ethnic Tunic with Pants (fusion_05_asym_tunic):
   Vibrant mustard-yellow / marigold embroidered 3/4-sleeve ethnic tunic with round slit
   neckline, floral chest/cuff/hem embroidery, dramatic multi-layered asymmetrical handkerchief
   high-low hem with hanging mustard-gold tassel tips, paired with fitted ivory ankle pants.
6. 10-06 Indo-Western Layered Dress (fusion_06_layered_dress):
   Earthy olive-green sleeveless textured slub-linen bodice with crisp V-back and metallic
   antique-gold buckled waist belt, layered split-front cascading asymmetrical olive overskirt
   with tiered waterfall flaps over a finely pleated airy cream/ivory chiffon inner skirt.

Also renders a 3x2 studio thumbnail atlas of Sishna wearing each of the 6 actual 3D outfits
to assets/ui/fusion_batch10_thumbs.png.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch10_fusion_tex"
TMP_THUMBS = "/tmp/batch10_fusion_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch10_indian_fusion.glb"
OUT_ATLAS = "/workspace/assets/ui/fusion_batch10_thumbs.png"
SISHNA_GLB = "/workspace/assets/models/sishna.glb"

os.makedirs(TMP_TEX, exist_ok=True)
os.makedirs(TMP_THUMBS, exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(OUT_ATLAS), exist_ok=True)


# ============================================================
# 0. PROCEDURAL PBR TEXTILE, EMBROIDERY & PRINT MAPS
# ============================================================
def value_noise_2d(h, w, scale_y, scale_x, seed=42):
    rng = np.random.default_rng(seed)
    gh = max(2, int(scale_y))
    gw = max(2, int(scale_x))
    grid = rng.random((gh, gw), dtype=np.float32)
    img = Image.fromarray((grid * 255).astype(np.uint8), mode="L").resize((w, h), Image.BICUBIC)
    return np.asarray(img, dtype=np.float32) / 255.0


def height_to_normal_png(height_arr, out_path, strength=1.22):
    gy, gx = np.gradient(height_arr)
    nx = -gx * strength
    ny = gy * strength
    nz = np.ones_like(height_arr)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    r = np.clip((nx / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    g = np.clip((ny / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    b = np.clip((nz / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    Image.fromarray(np.stack([r, g, b], axis=-1), mode="RGB").save(out_path)


def make_textile_weave(h, w, kind="cotton_silk", seed=1001):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    if kind == "chiffon":
        crinkle = value_noise_2d(h, w, 210, 210, seed=seed)
        fine = value_noise_2d(h, w, 108, 108, seed=seed + 1)
        warp = np.sin(xx * 4.2) * 0.5 + 0.5
        return np.clip(crinkle * 0.50 + fine * 0.28 + warp * 0.22, 0.0, 1.0)
    elif kind == "jacquard":
        warp = np.sin(xx * 4.0) * 0.5 + 0.5
        weft = np.sin(yy * 4.0) * 0.5 + 0.5
        slub = value_noise_2d(h, w, 120, 48, seed=seed)
        diamond = (np.sin((xx + yy) * 0.35) * np.sin((xx - yy) * 0.35)) * 0.5 + 0.5
        return np.clip(warp * 0.26 + weft * 0.26 + slub * 0.24 + diamond * 0.24, 0.0, 1.0)
    elif kind == "linen":
        warp = np.sin(xx * 3.4) * 0.5 + 0.5
        weft = np.sin(yy * 3.4) * 0.5 + 0.5
        slub_h = value_noise_2d(h, w, 160, 18, seed=seed)
        slub_v = value_noise_2d(h, w, 18, 160, seed=seed + 1)
        return np.clip(warp * 0.22 + weft * 0.22 + slub_h * 0.30 + slub_v * 0.26, 0.0, 1.0)
    elif kind == "crepe":
        grain = value_noise_2d(h, w, 170, 170, seed=seed)
        fine = value_noise_2d(h, w, 84, 84, seed=seed + 1)
        return np.clip(grain * 0.56 + fine * 0.44, 0.0, 1.0)
    elif kind == "silk":
        warp = np.sin(xx * 4.4) * 0.5 + 0.5
        weft = np.sin(yy * 4.2) * 0.5 + 0.5
        slub = value_noise_2d(h, w, 140, 22, seed=seed)
        return np.clip(warp * 0.34 + weft * 0.34 + slub * 0.32, 0.0, 1.0)
    else:  # "cotton_silk"
        warp = np.sin(xx * 3.8) * 0.5 + 0.5
        weft = np.sin(yy * 3.8) * 0.5 + 0.5
        slub = value_noise_2d(h, w, 110, 32, seed=seed)
        fine = value_noise_2d(h, w, 170, 170, seed=seed + 1)
        return np.clip(warp * 0.28 + weft * 0.28 + slub * 0.22 + fine * 0.22, 0.0, 1.0)


def save_pbr_maps(key, img, emb_mask_img, weave, rough_base=0.66, emb_rough=0.34, normal_strength=1.22, tex_size=512):
    albedo_file = f"{key}_albedo.png"
    normal_file = f"{key}_normal.png"
    rough_file = f"{key}_rough.png"
    img.save(os.path.join(TMP_TEX, albedo_file))

    e_small = emb_mask_img.resize((tex_size, tex_size), Image.BILINEAR)
    e_arr = np.asarray(e_small, dtype=np.float32) / 255.0

    w_small = np.asarray(
        Image.fromarray(np.clip(weave * 255.0, 0, 255).astype(np.uint8), mode="L").resize((tex_size, tex_size), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0

    h_comb = np.clip(w_small * 0.42 + e_arr * 0.58, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    rough = np.clip(rough_base * (1.0 - e_arr) + emb_rough * e_arr + (0.5 - w_small) * 0.06, 0.20, 0.94)
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))
    return albedo_file, normal_file, rough_file


def draw_floral_butti(d, ed, cx, cy, main_col, accent_col, leaf_col=None, r=8):
    if leaf_col:
        for ang in (-0.8, 0.8, 2.35, -2.35):
            lx = cx + int(math.cos(ang) * r * 1.15)
            ly = cy + int(math.sin(ang) * r * 1.15)
            lr = max(2, int(r * 0.36))
            d.ellipse([lx - lr, ly - lr, lx + lr, ly + lr], fill=(*leaf_col, 224))
            ed.ellipse([lx - lr, ly - lr, lx + lr, ly + lr], fill=150)
    for k in range(5):
        ang = k * (2.0 * math.pi / 5.0) - math.pi * 0.5
        px = cx + int(math.cos(ang) * r * 0.70)
        py = cy + int(math.sin(ang) * r * 0.70)
        pr = max(2, int(r * 0.44))
        d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=(*main_col, 240))
        ed.ellipse([px - pr, py - pr, px + pr, py + pr], fill=215)
    cr = max(2, r // 2)
    d.ellipse([cx - cr, cy - cr, cx + cr, cy + cr], fill=(*accent_col, 250))
    ed.ellipse([cx - cr, cy - cr, cx + cr, cy + cr], fill=248)


def draw_ornate_border(d, ed, W, y0, y1, band_bg, main_col, hi_col, accent_col=None, vertical=False, H=None):
    if not vertical:
        h = max(10, y1 - y0)
        d.rectangle([0, y0, W, y1], fill=(*band_bg, 242))
        ed.rectangle([0, y0, W, y1], fill=148)
        d.rectangle([0, y0, W, y0 + 3], fill=(*hi_col, 255))
        d.rectangle([0, y0 + 5, W, y0 + 8], fill=(*main_col, 250))
        d.rectangle([0, y1 - 8, W, y1 - 5], fill=(*main_col, 250))
        d.rectangle([0, y1 - 3, W, y1], fill=(*hi_col, 255))
        ed.rectangle([0, y0, W, y0 + 8], fill=232)
        ed.rectangle([0, y1 - 8, W, y1], fill=232)
        mid = (y0 + y1) // 2
        step = max(20, int(h * 0.62))
        rad = max(5, int(h * 0.24))
        for x in range(step // 2, W, step):
            pts = [(x, mid - rad), (x + rad, mid), (x, mid + rad), (x - rad, mid)]
            d.polygon(pts, fill=(*main_col, 248), outline=(*hi_col, 255))
            ed.polygon(pts, fill=236)
            ir = max(2, rad // 2)
            c_col = accent_col if accent_col else hi_col
            d.ellipse([x - ir, mid - ir, x + ir, mid + ir], fill=(*c_col, 255))
            ed.ellipse([x - ir, mid - ir, x + ir, mid + ir], fill=250)
    else:
        x0, x1 = y0, y1
        w_band = max(10, x1 - x0)
        d.rectangle([x0, 0, x1, H], fill=(*band_bg, 242))
        ed.rectangle([x0, 0, x1, H], fill=148)
        d.rectangle([x0, 0, x0 + 3, H], fill=(*hi_col, 255))
        d.rectangle([x0 + 5, 0, x0 + 8, H], fill=(*main_col, 250))
        d.rectangle([x1 - 8, 0, x1 - 5, H], fill=(*main_col, 250))
        d.rectangle([x1 - 3, 0, x1, H], fill=(*hi_col, 255))
        ed.rectangle([x0, 0, x0 + 8, H], fill=232)
        ed.rectangle([x1 - 8, 0, x1, H], fill=232)
        mid = (x0 + x1) // 2
        step = max(20, int(w_band * 0.62))
        rad = max(5, int(w_band * 0.24))
        for y in range(step // 2, H, step):
            pts = [(mid, y - rad), (mid + rad, y), (mid, y + rad), (mid - rad, y)]
            d.polygon(pts, fill=(*main_col, 248), outline=(*hi_col, 255))
            ed.polygon(pts, fill=236)
            ir = max(2, rad // 2)
            c_col = accent_col if accent_col else hi_col
            d.ellipse([mid - ir, y - ir, mid + ir, y + ir], fill=(*c_col, 255))
            ed.ellipse([mid - ir, y - ir, mid + ir, y + ir], fill=250)


def make_solid_fabric_tex(key, base_rgb, weave_kind="cotton_silk", rough_base=0.66, seed=10001, size=512):
    W, H = size, size
    weave = make_textile_weave(H, W, kind=weave_kind, seed=seed)
    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 3) - 0.5
    r = base_rgb[0] + (weave - 0.5) * 14.0 + soft_var * 7.0
    g = base_rgb[1] + (weave - 0.5) * 14.0 + soft_var * 7.0
    b = base_rgb[2] + (weave - 0.5) * 13.0 + soft_var * 6.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 0)
    return save_pbr_maps(key, img, emb, weave, rough_base=rough_base, emb_rough=rough_base, normal_strength=1.08, tex_size=size)


# ---- DESIGN 01: LONG ETHNIC JACKET WITH TROUSERS (Cream Jacquard + Terracotta/Sage Floral) ----
def generate_01_jacket_tex(key, mode="body", seed=10101):
    W, H = (512, 512) if mode == "sleeve" else (1024, 1024)
    weave = make_textile_weave(H, W, kind="jacquard", seed=seed)
    soft_var = value_noise_2d(H, W, 16, 16, seed=seed + 2) - 0.5
    base = (236, 226, 206)  # Warm cream/ivory ethnic jacquard
    r = base[0] + (weave - 0.5) * 14.0 + soft_var * 6.0
    g = base[1] + (weave - 0.5) * 13.0 + soft_var * 6.0
    b = base[2] + (weave - 0.5) * 12.0 + soft_var * 5.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    terra = (194, 96, 74)
    coral = (224, 138, 108)
    sage = (108, 126, 94)
    gold = (196, 152, 80)
    band_bg = (224, 208, 182)

    # Rich all-over Indian floral vine tapestry matching reference collage
    rng = np.random.default_rng(seed + 19)
    n_vines = 10 if mode == "sleeve" else 16
    for vi in range(n_vines):
        vx = int((vi + 0.5) * W / n_vines)
        pts = []
        for s in range(0, H + 16, 28):
            ox = int(math.sin(s * 0.024 + vi * 1.4) * (12 if mode == "sleeve" else 18))
            pts.append((vx + ox, s))
        if len(pts) >= 2:
            d.line(pts, fill=(*sage, 188), width=2 if mode == "sleeve" else 3)
            ed.line(pts, fill=125, width=2 if mode == "sleeve" else 3)
        step_y = 58 if mode == "sleeve" else 76
        for y in range(28, H - 24, step_y):
            ox = int(math.sin(y * 0.024 + vi * 1.4) * (12 if mode == "sleeve" else 18))
            bx = vx + ox
            fcol = terra if ((vi + y // step_y) % 2 == 0) else coral
            draw_floral_butti(d, ed, bx, y, fcol, gold, leaf_col=sage, r=8 if mode == "sleeve" else 12)
            # Small secondary bud
            bx2 = bx + (14 if (vi % 2 == 0) else -14)
            by2 = y + step_y // 2
            if 12 < by2 < H - 12:
                draw_floral_butti(d, ed, bx2, by2, gold, coral, leaf_col=sage, r=5 if mode == "sleeve" else 7)

    if mode == "body":
        # Wide ornate terracotta-gold hem border along bottom (v=0 -> y=H)
        draw_ornate_border(d, ed, W, int(H * 0.905), int(H * 0.985), band_bg, terra, gold, sage)
        # Ornate vertical front-opening borders along BOTH open front edges (u=0 and u=1!)
        bw = int(W * 0.062)
        draw_ornate_border(d, ed, W, 0, bw, band_bg, terra, gold, sage, vertical=True, H=H)
        draw_ornate_border(d, ed, W, W - bw, W, band_bg, terra, gold, sage, vertical=True, H=H)
    elif mode == "sleeve":
        # Cuff is at v=1 -> y=0 in PIL
        draw_ornate_border(d, ed, W, int(H * 0.02), int(H * 0.22), band_bg, terra, gold, sage)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.66, emb_rough=0.40, normal_strength=1.28, tex_size=512)


# ---- DESIGN 02: DHOTI PANTS WITH SHORT ETHNIC TOP (Deep Maroon + Antique Gold) ----
def generate_02_maroon_top_tex(key, mode="bodice", seed=10201):
    W, H = (512, 512) if mode == "bodice" else (1024, 512)
    weave = make_textile_weave(H, W, kind="silk", seed=seed)
    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 3) - 0.5
    base = (106, 18, 32)  # Deep royal maroon/burgundy
    r = base[0] + (weave - 0.5) * 12.0 + soft_var * 6.0
    g = base[1] + (weave - 0.5) * 7.0 + soft_var * 4.0
    b = base[2] + (weave - 0.5) * 8.0 + soft_var * 4.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    gold_main = (214, 172, 80)
    gold_hi = (248, 224, 142)
    mar_dk = (66, 10, 20)

    if mode == "bodice":
        # Central vertical gold floral vine placket on front (u=0.5 -> W//2)
        cx = W // 2
        d.line([(cx - 18, int(H * 0.14)), (cx - 18, int(H * 0.94))], fill=(*gold_main, 235), width=2)
        d.line([(cx + 18, int(H * 0.14)), (cx + 18, int(H * 0.94))], fill=(*gold_main, 235), width=2)
        for y in range(int(H * 0.20), int(H * 0.92), 34):
            draw_floral_butti(d, ed, cx, y, gold_main, gold_hi, r=8)
        # Scattered gold motifs across bodice
        for ri in range(6):
            cy = int((ri + 0.5) * H / 6)
            for ci in range(10):
                px = int((ci + 0.5 + (0.5 if ri % 2 else 0.0)) * W / 10) % W
                if abs(px - cx) > 34:
                    draw_floral_butti(d, ed, px, cy, gold_main, gold_hi, r=5)
        # Waist piping band at bottom of bodice (y near H)
        draw_ornate_border(d, ed, W, int(H * 0.90), int(H * 0.98), mar_dk, gold_main, gold_hi)
    else:  # "peplum"
        for ri in range(4):
            cy = int((ri + 0.5) * H * 0.72 / 4)
            for ci in range(16):
                px = int((ci + 0.5 + (0.5 if ri % 2 else 0.0)) * W / 16) % W
                draw_floral_butti(d, ed, px, cy, gold_main, gold_hi, r=7)
        # Rich wide antique-gold peplum hem border (v=0 -> y=H)
        draw_ornate_border(d, ed, W, int(H * 0.74), int(H * 0.975), mar_dk, gold_main, gold_hi)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.52, emb_rough=0.26, normal_strength=1.28, tex_size=512)


# ---- DESIGN 03: SAREE-INSPIRED GOWN (Dusty Rose Chiffon & Embellished Bodice) ----
def generate_03_rose_gown_tex(key, mode="bodice", seed=10301):
    W, H = (512, 512) if mode == "bodice" else (512, 1024)
    weave = make_textile_weave(H, W, kind="chiffon", seed=seed)
    soft_var = value_noise_2d(H, W, 16, 12, seed=seed + 2) - 0.5
    base = (206, 144, 140)  # Romantic dusty rose / blush pink
    r = base[0] + (weave - 0.5) * 12.0 + soft_var * 6.0
    g = base[1] + (weave - 0.5) * 11.0 + soft_var * 5.0
    b = base[2] + (weave - 0.5) * 11.0 + soft_var * 5.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    pearl = (244, 232, 228)
    champ = (232, 206, 186)
    rose_dk = (164, 98, 96)

    if mode == "bodice":
        # Rich champagne-pearl beaded floral embroidery all over bodice
        for ri in range(8):
            cy = int((ri + 0.5) * H / 8)
            for ci in range(10):
                cx = int((ci + 0.5 + (0.5 if ri % 2 else 0.0)) * W / 10) % W
                draw_floral_butti(d, ed, cx, cy, champ, pearl, r=7)
        draw_ornate_border(d, ed, W, int(H * 0.88), int(H * 0.98), rose_dk, champ, pearl)
    elif mode == "drape":
        # Sheer pleated chiffon saree drape with delicate silver-champagne beaded edge trim along u=0..0.08 & u=0.92..1.0
        bw = 26
        for x0, x1 in ((0, bw), (W - bw, W)):
            d.rectangle([x0, 0, x1, H], fill=(*rose_dk, 210))
            ed.rectangle([x0, 0, x1, H], fill=190)
            mx = (x0 + x1) // 2
            for y in range(8, H, 16):
                d.ellipse([mx - 5, y - 4, mx + 5, y + 4], fill=(*pearl, 250))
                ed.ellipse([mx - 5, y - 4, mx + 5, y + 4], fill=245)
        # Subtle delicate pleated vertical shading lines
        for x in range(bw + 14, W - bw, 24):
            d.line([(x, 0), (x, H)], fill=(182, 120, 118, 60), width=2)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.56 if mode == "bodice" else 0.58, emb_rough=0.24, normal_strength=1.24, tex_size=512)


# ---- DESIGN 04: KURTI WITH A CAPE (Deep Slate-Blue + Sheer Floral Navy Cape) ----
def generate_04_cape_floral_tex(key, seed=10401):
    """Sheer navy-slate cape printed/embroidered with terracotta, cream & sage floral vines + gold border."""
    W, H = 1024, 1024
    weave = make_textile_weave(H, W, kind="chiffon", seed=seed)
    soft_var = value_noise_2d(H, W, 16, 16, seed=seed + 3) - 0.5
    base = (34, 58, 82)  # Deep slate-navy sheer georgette
    r = base[0] + (weave - 0.5) * 10.0 + soft_var * 5.0
    g = base[1] + (weave - 0.5) * 12.0 + soft_var * 6.0
    b = base[2] + (weave - 0.5) * 14.0 + soft_var * 7.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    peach = (218, 134, 102)
    cream = (238, 224, 196)
    sage = (106, 146, 128)
    gold = (212, 174, 96)
    navy_dk = (20, 38, 56)

    # Vertical delicate floral vine pattern matching 10-04 reference
    n_vines = 16
    for vi in range(n_vines):
        vx = int((vi + 0.5) * W / n_vines)
        pts = [(vx + int(math.sin(y * 0.022 + vi * 1.1) * 10), y) for y in range(0, H + 16, 28)]
        if len(pts) >= 2:
            d.line(pts, fill=(*sage, 185), width=2)
            ed.line(pts, fill=120, width=2)
        for y in range(32, H - 48, 72):
            ox = int(math.sin(y * 0.022 + vi * 1.1) * 10)
            col = peach if ((vi + y // 72) % 2 == 0) else cream
            draw_floral_butti(d, ed, vx + ox, y, col, gold, leaf_col=sage, r=9)

    # Crisp antique-gold metallic border along bottom hem (y near H) AND both front edges (x near 0 and W)
    draw_ornate_border(d, ed, W, int(H * 0.945), int(H * 0.992), navy_dk, gold, cream)
    bw = 30
    draw_ornate_border(d, ed, W, 0, bw, navy_dk, gold, cream, vertical=True, H=H)
    draw_ornate_border(d, ed, W, W - bw, W, navy_dk, gold, cream, vertical=True, H=H)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.58, emb_rough=0.30, normal_strength=1.20, tex_size=512)


# ---- DESIGN 05: ASYMMETRICAL ETHNIC TUNIC WITH PANTS (Mustard Yellow Embroidered) ----
def generate_05_mustard_tunic_tex(key, mode="bodice", seed=10501):
    W, H = (512, 512) if mode in ("bodice", "sleeve") else (1024, 1024)
    weave = make_textile_weave(H, W, kind="cotton_silk", seed=seed)
    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 2) - 0.5
    base = (224, 168, 34)  # Vibrant marigold / mustard yellow
    r = base[0] + (weave - 0.5) * 14.0 + soft_var * 7.0
    g = base[1] + (weave - 0.5) * 12.0 + soft_var * 6.0
    b = base[2] + (weave - 0.5) * 8.0 + soft_var * 5.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    cream = (248, 238, 206)
    gold = (242, 212, 118)
    sage = (126, 138, 86)
    ochre_dk = (170, 118, 16)

    if mode == "bodice":
        # Delicate floral vine embroidery framing front neckline & placket (u=0.5 -> W//2)
        cx = W // 2
        d.line([(cx, int(H * 0.16)), (cx, int(H * 0.62))], fill=(*ochre_dk, 230), width=3)
        for y in range(int(H * 0.20), int(H * 0.64), 32):
            for sx in (-1, 1):
                draw_floral_butti(d, ed, cx + sx * 24, y, cream, gold, leaf_col=sage, r=7)
        for x in range(int(W * 0.30), int(W * 0.70), 22):
            draw_floral_butti(d, ed, x, int(H * 0.14), cream, gold, r=5)
        for ri in range(4):
            cy = int(H * (0.34 + ri * 0.16))
            for ci in range(8):
                px = int((ci + 0.5) * W / 8)
                if abs(px - cx) > 48:
                    draw_floral_butti(d, ed, px, cy, cream, gold, r=4)
    elif mode == "skirt":
        # Scattered delicate motifs + rich floral embroidery band near asymmetric hem (v=0 -> y=H)
        for ri in range(6):
            cy = int((ri + 0.5) * H * 0.72 / 6)
            for ci in range(10):
                px = int((ci + 0.5 + (0.5 if ri % 2 else 0.0)) * W / 10) % W
                draw_floral_butti(d, ed, px, cy, cream, gold, leaf_col=sage, r=6)
        for x in range(44, W, 72):
            draw_floral_butti(d, ed, x, int(H * 0.80), cream, gold, leaf_col=sage, r=14)
        draw_ornate_border(d, ed, W, int(H * 0.875), int(H * 0.980), ochre_dk, gold, cream, sage)
    elif mode == "sleeve":
        draw_ornate_border(d, ed, W, int(H * 0.02), int(H * 0.20), ochre_dk, gold, cream, sage)
        for ci in range(6):
            draw_floral_butti(d, ed, int((ci + 0.5) * W / 6), int(H * 0.30), cream, gold, leaf_col=sage, r=6)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.62, emb_rough=0.34, normal_strength=1.20, tex_size=512)


# ---- DESIGN 06: INDO-WESTERN LAYERED DRESS (Olive Slub-Linen + Gold Edge Trim) ----
def generate_06_olive_tex(key, mode="overskirt", seed=10601):
    W, H = 512, 512
    weave = make_textile_weave(H, W, kind="linen", seed=seed)
    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 2) - 0.5
    base = (104, 114, 68)  # Earthy sage/olive green textured slub linen
    r = base[0] + (weave - 0.5) * 18.0 + soft_var * 8.0
    g = base[1] + (weave - 0.5) * 18.0 + soft_var * 8.0
    b = base[2] + (weave - 0.5) * 14.0 + soft_var * 6.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    gold = (206, 174, 96)
    olive_dk = (70, 78, 44)

    if mode == "overskirt":
        # Subtle antique-gold stitched piping along hem (y near H) & split-front edge (x near 0 & W)
        d.rectangle([0, H - 14, W, H], fill=(*olive_dk, 220))
        d.rectangle([0, H - 10, W, H - 4], fill=(*gold, 240))
        ed.rectangle([0, H - 14, W, H], fill=190)
        for x0, x1 in ((0, 10), (W - 10, W)):
            d.rectangle([x0, 0, x1, H], fill=(*gold, 230))
            ed.rectangle([x0, 0, x1, H], fill=185)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.74, emb_rough=0.40, normal_strength=1.18, tex_size=512)


# ============================================================
# GENERATE ALL BATCH 10 PBR TEXTURE SETS
# ============================================================
TEX_IVORY_CREPE = make_solid_fabric_tex("fusion10_ivory_crepe", (238, 230, 214), "crepe", rough_base=0.64, seed=10011)
TEX_IVORY_COTTON = make_solid_fabric_tex("fusion10_ivory_cotton", (242, 238, 228), "cotton_silk", rough_base=0.72, seed=10012)
TEX_IVORY_CHIFFON = make_solid_fabric_tex("fusion10_ivory_chiffon", (244, 236, 220), "chiffon", rough_base=0.58, seed=10013)

# 10-01 Long Ethnic Jacket with Trousers
TEX_01_JACKET_BODY = generate_01_jacket_tex("fusion10_01_jkt_body", "body", seed=10101)
TEX_01_JACKET_SLEEVE = generate_01_jacket_tex("fusion10_01_jkt_sleeve", "sleeve", seed=10102)

# 10-02 Dhoti Pants with a Short Ethnic Top
TEX_02_BODICE = generate_02_maroon_top_tex("fusion10_02_bodice", "bodice", seed=10201)
TEX_02_PEPLUM = generate_02_maroon_top_tex("fusion10_02_peplum", "peplum", seed=10202)
TEX_02_DHOTI = make_solid_fabric_tex("fusion10_02_dhoti", (236, 224, 198), "crepe", rough_base=0.60, seed=10203)

# 10-03 Saree-Inspired Gown
TEX_03_BODICE = generate_03_rose_gown_tex("fusion10_03_bodice", "bodice", seed=10301)
TEX_03_SKIRT = make_solid_fabric_tex("fusion10_03_skirt", (206, 144, 140), "chiffon", rough_base=0.58, seed=10302)
TEX_03_DRAPE = generate_03_rose_gown_tex("fusion10_03_drape", "drape", seed=10303)

# 10-04 Kurti with a Cape
TEX_04_SLATE = make_solid_fabric_tex("fusion10_04_slate", (36, 62, 86), "crepe", rough_base=0.62, seed=10401)
TEX_04_CAPE = generate_04_cape_floral_tex("fusion10_04_cape", seed=10402)

# 10-05 Asymmetrical Ethnic Tunic with Pants
TEX_05_BODICE = generate_05_mustard_tunic_tex("fusion10_05_bodice", "bodice", seed=10501)
TEX_05_SKIRT = generate_05_mustard_tunic_tex("fusion10_05_skirt", "skirt", seed=10502)
TEX_05_SLEEVE = generate_05_mustard_tunic_tex("fusion10_05_sleeve", "sleeve", seed=10503)

# 10-06 Indo-Western Layered Dress
TEX_06_OLIVE_BOD = generate_06_olive_tex("fusion10_06_olive_bod", "bodice", seed=10601)
TEX_06_OLIVE_SKT = generate_06_olive_tex("fusion10_06_olive_skt", "overskirt", seed=10602)


def load_packed_image(filename, colorspace="sRGB"):
    path = os.path.join(TMP_TEX, filename)
    img = bpy.data.images.load(path, check_existing=True)
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    img.pack()
    return img


def make_fusion_mat(
    name,
    base_color=(1.0, 1.0, 1.0),
    roughness=0.62,
    metallic=0.0,
    sheen=0.35,
    alpha=1.0,
    tex_tuple=None,
    uv_scale=(1.0, 1.0),
    normal_strength=0.58,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = False
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if alpha < 0.99 and "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = 'BLEND'
    if sheen > 0.0 and "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = sheen

    if tex_tuple:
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


# Shared metallic & accent materials
MAT_GOLD_TRIM = make_fusion_mat("Mat_Fusion10_GoldTrim", (0.85, 0.68, 0.28), roughness=0.30, metallic=0.82, sheen=0.20)
MAT_SILVER_PEARL = make_fusion_mat("Mat_Fusion10_SilverPearl", (0.90, 0.84, 0.82), roughness=0.28, metallic=0.72, sheen=0.25)
MAT_NAVY_TIE = make_fusion_mat("Mat_Fusion10_NavyTie", (0.10, 0.19, 0.28), roughness=0.58, sheen=0.30)
MAT_MUSTARD_TASSEL = make_fusion_mat("Mat_Fusion10_MustardTassel", (0.84, 0.62, 0.14), roughness=0.46, metallic=0.18, sheen=0.40)

# 10-01 Long Ethnic Jacket with Trousers Materials
MAT_01_INNER = make_fusion_mat("Mat_Fusion10_01_IvoryInner", roughness=0.66, sheen=0.26, tex_tuple=TEX_IVORY_CREPE, uv_scale=(2.0, 2.0), normal_strength=0.46)
MAT_01_JACKET = make_fusion_mat("Mat_Fusion10_01_JacketBody", roughness=0.64, sheen=0.34, tex_tuple=TEX_01_JACKET_BODY, normal_strength=0.66)
MAT_01_SLEEVE = make_fusion_mat("Mat_Fusion10_01_JacketSleeve", roughness=0.64, sheen=0.34, tex_tuple=TEX_01_JACKET_SLEEVE, normal_strength=0.64)

# 10-02 Dhoti Pants with Short Ethnic Top Materials
MAT_02_BODICE = make_fusion_mat("Mat_Fusion10_02_MaroonBodice", roughness=0.52, sheen=0.50, tex_tuple=TEX_02_BODICE, normal_strength=0.66)
MAT_02_PEPLUM = make_fusion_mat("Mat_Fusion10_02_MaroonPeplum", roughness=0.52, sheen=0.50, tex_tuple=TEX_02_PEPLUM, normal_strength=0.66)
MAT_02_DHOTI = make_fusion_mat("Mat_Fusion10_02_IvoryDhoti", roughness=0.60, sheen=0.42, tex_tuple=TEX_02_DHOTI, uv_scale=(2.4, 2.4), normal_strength=0.50)

# 10-03 Saree-Inspired Gown Materials
MAT_03_BODICE = make_fusion_mat("Mat_Fusion10_03_RoseBodice", roughness=0.50, sheen=0.54, tex_tuple=TEX_03_BODICE, normal_strength=0.68)
MAT_03_SKIRT = make_fusion_mat("Mat_Fusion10_03_RoseChiffon", roughness=0.58, sheen=0.62, tex_tuple=TEX_03_SKIRT, uv_scale=(2.6, 2.6), normal_strength=0.48)
MAT_03_DRAPE = make_fusion_mat("Mat_Fusion10_03_RoseDrape", roughness=0.56, sheen=0.66, alpha=0.84, tex_tuple=TEX_03_DRAPE, normal_strength=0.54)

# 10-04 Kurti with a Cape Materials
MAT_04_KURTI = make_fusion_mat("Mat_Fusion10_04_SlateKurti", roughness=0.60, sheen=0.38, tex_tuple=TEX_04_SLATE, uv_scale=(2.2, 2.2), normal_strength=0.48)
MAT_04_CAPE = make_fusion_mat("Mat_Fusion10_04_SheerCape", roughness=0.56, sheen=0.60, alpha=0.78, tex_tuple=TEX_04_CAPE, normal_strength=0.56)

# 10-05 Asymmetrical Ethnic Tunic with Pants Materials
MAT_05_BODICE = make_fusion_mat("Mat_Fusion10_05_MustardBodice", roughness=0.60, sheen=0.40, tex_tuple=TEX_05_BODICE, normal_strength=0.62)
MAT_05_SKIRT = make_fusion_mat("Mat_Fusion10_05_MustardSkirt", roughness=0.60, sheen=0.40, tex_tuple=TEX_05_SKIRT, normal_strength=0.62)
MAT_05_SLEEVE = make_fusion_mat("Mat_Fusion10_05_MustardSleeve", roughness=0.60, sheen=0.40, tex_tuple=TEX_05_SLEEVE, normal_strength=0.60)
MAT_05_PANTS = make_fusion_mat("Mat_Fusion10_05_IvoryPants", roughness=0.72, sheen=0.18, tex_tuple=TEX_IVORY_COTTON, uv_scale=(2.0, 2.5), normal_strength=0.46)

# 10-06 Indo-Western Layered Dress Materials
MAT_06_OLIVE_BOD = make_fusion_mat("Mat_Fusion10_06_OliveBodice", roughness=0.74, sheen=0.22, tex_tuple=TEX_06_OLIVE_BOD, uv_scale=(2.2, 2.2), normal_strength=0.58)
MAT_06_OLIVE_SKT = make_fusion_mat("Mat_Fusion10_06_OliveOverskirt", roughness=0.74, sheen=0.24, tex_tuple=TEX_06_OLIVE_SKT, normal_strength=0.60)
MAT_06_IVORY_SKT = make_fusion_mat("Mat_Fusion10_06_IvoryPleated", roughness=0.58, sheen=0.52, tex_tuple=TEX_IVORY_CHIFFON, uv_scale=(3.0, 2.0), normal_strength=0.46)


# ============================================================
# 1. EXACT 33-BONE SISHNA RIG (1:1 MATCH WITH sishna.glb!)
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


def catmull_rom_vec(p0, p1, p2, p3, t):
    t2 = t * t
    t3 = t2 * t
    return 0.5 * (
        (2.0 * p1)
        + (-p0 + p2) * t
        + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
        + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
    )


def resample_spine(ctrl_pts, steps_per_seg=3):
    n = len(ctrl_pts)
    if n < 2:
        return ctrl_pts
    out = []
    for i in range(n - 1):
        p0 = ctrl_pts[max(0, i - 1)]
        p1 = ctrl_pts[i]
        p2 = ctrl_pts[i + 1]
        p3 = ctrl_pts[min(n - 1, i + 2)]
        sub = steps_per_seg if i < n - 2 else steps_per_seg + 1
        for k in range(sub):
            t = k / float(steps_per_seg)
            pt = catmull_rom_vec(Vector(p0[0]), Vector(p1[0]), Vector(p2[0]), Vector(p3[0]), t)
            hw = p1[1] * (1.0 - t) + p2[1] * t
            nh = (Vector(p1[2]) * (1.0 - t) + Vector(p2[2]) * t).normalized()
            cup = p1[3] * (1.0 - t) + p2[3] * t
            out.append(((pt.x, pt.y, pt.z), hw, (nh.x, nh.y, nh.z), cup))
    return out


def create_loft_mesh(name, sections, mat, segs=64, subdiv=1, sculpt_fn=None):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    rings = []
    uv_layer = bm.loops.layers.uv.new("UVMap")

    z_min = sections[0][0]
    z_max = sections[-1][0]
    n_sec = len(sections)

    for sec in sections:
        z, cx, cy, rx, ry = sec[:5]
        back_b = sec[5] if len(sec) > 5 else 0.0
        front_b = sec[6] if len(sec) > 6 else 0.0
        ring = []
        for i in range(segs):
            ang = math.pi * 0.5 + 2.0 * math.pi * i / segs
            ca, sa = math.cos(ang), math.sin(ang)
            x = cx + rx * ca
            y = cy + ry * sa
            if sa < 0.0:
                front_w = (-sa) ** 1.6 * (0.68 + 0.32 * (1.0 - ca * ca))
                y -= front_b * front_w
            else:
                y += back_b * (sa ** 1.4)
            if sculpt_fn is not None:
                x, y, z_mod = sculpt_fn(x, y, z, ca, sa)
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
    if subdiv > 0:
        mod = obj.modifiers.new("Subsurf", 'SUBSURF')
        mod.levels = subdiv
        mod.render_levels = subdiv
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj


def create_open_arc_panel(name, sections, ang_start, ang_end, mat, cols=48, subdiv=1, sculpt_fn=None):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    z_min = sections[0][0]
    z_max = sections[-1][0]
    grid = []
    for sec in sections:
        z, cx, cy, rx, ry = sec[:5]
        back_b = sec[5] if len(sec) > 5 else 0.0
        front_b = sec[6] if len(sec) > 6 else 0.0
        row = []
        for ci in range(cols):
            u = ci / float(cols - 1)
            ang = ang_start + u * (ang_end - ang_start)
            ca, sa = math.cos(ang), math.sin(ang)
            x = cx + rx * ca
            y = cy + ry * sa
            if sa < 0.0:
                front_w = (-sa) ** 1.6 * (0.68 + 0.32 * (1.0 - ca * ca))
                y -= front_b * front_w
            else:
                y += back_b * (sa ** 1.4)
            if sculpt_fn is not None:
                x, y, z_mod = sculpt_fn(x, y, z, ca, sa, u)
            else:
                z_mod = z
            row.append(bm.verts.new((x, y, z_mod)))
        grid.append(row)

    for si in range(len(sections) - 1):
        v0 = (sections[si][0] - z_min) / max(1e-5, z_max - z_min)
        v1 = (sections[si + 1][0] - z_min) / max(1e-5, z_max - z_min)
        for ci in range(cols - 1):
            u0 = ci / float(cols - 1)
            u1 = (ci + 1) / float(cols - 1)
            f = bm.faces.new((grid[si][ci], grid[si][ci + 1], grid[si + 1][ci + 1], grid[si + 1][ci]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)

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


def create_tube_along_points(name, points_radii, mat, segs=22, cap_start=False, cap_end=False, subdiv=1):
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
        v0, v1 = si / max(1, n_pts - 1), (si + 1) / max(1, n_pts - 1)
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


def create_draped_ribbon(
    name,
    ctrl_pts,
    mat,
    across=19,
    thickness=0.0020,
    pleat_amp=0.0040,
    pleat_count=4,
    steps_per_seg=3,
    subdiv=1,
):
    spine_pts = resample_spine(ctrl_pts, steps_per_seg=steps_per_seg)
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    n_pts = len(spine_pts)
    rings = []
    u_coords = [k / (across - 1) for k in range(across)] + [k / (across - 1) for k in range(across - 2, 0, -1)]

    for idx, (pt, hw, nhint, cup_depth) in enumerate(spine_pts):
        p = Vector(pt)
        v_frac = idx / max(1, n_pts - 1)
        if idx == 0:
            tan = (Vector(spine_pts[1][0]) - p).normalized()
        elif idx == n_pts - 1:
            tan = (p - Vector(spine_pts[-2][0])).normalized()
        else:
            tan = (Vector(spine_pts[idx + 1][0]) - Vector(spine_pts[idx - 1][0])).normalized()

        out_n = Vector(nhint)
        out_n = out_n - tan * out_n.dot(tan)
        if out_n.length < 1e-4:
            out_n = Vector((0, 1, 0))
        out_n.normalize()
        side = tan.cross(out_n).normalized()

        tail_relax = 1.0 + 0.34 * smoothstep(0.50, 1.0, v_frac)

        ring = []
        for k in range(across):
            s = -1.0 + 2.0 * k / (across - 1)
            cup = -(s * s) * cup_depth
            ph = s * math.pi * pleat_count
            fold = (math.sin(ph) + 0.28 * math.sin(2.0 * ph)) * pleat_amp * tail_relax * (1.0 - 0.16 * s * s)
            pos = p + side * (s * hw) + out_n * (cup + fold + thickness * 0.5)
            ring.append(bm.verts.new(pos))

        for k in range(across - 2, 0, -1):
            s = -1.0 + 2.0 * k / (across - 1)
            cup = -(s * s) * cup_depth
            ph = s * math.pi * pleat_count
            fold = (math.sin(ph) + 0.24 * math.sin(2.0 * ph)) * pleat_amp * 0.72 * tail_relax * (1.0 - 0.16 * s * s)
            pos = p + side * (s * hw) + out_n * (cup + fold - thickness * 0.5)
            ring.append(bm.verts.new(pos))

        rings.append(ring)

    n_ring = len(rings[0])
    for si in range(n_pts - 1):
        r0, r1 = rings[si], rings[si + 1]
        v0 = si / max(1, n_pts - 1)
        v1 = (si + 1) / max(1, n_pts - 1)
        for i in range(n_ring):
            ni = (i + 1) % n_ring
            f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (u_coords[i], v0)
            f.loops[1][uv_layer].uv = (u_coords[ni], v0)
            f.loops[2][uv_layer].uv = (u_coords[ni], v1)
            f.loops[3][uv_layer].uv = (u_coords[i], v1)

    bm.faces.new(list(reversed(rings[0]))).smooth = True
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


def create_tassel_bell(name, top_pt, bell_len, bell_rad, mat, cord_len=0.05):
    pts = [
        ((top_pt[0], top_pt[1], top_pt[2]), 0.0020, 0.0020),
        ((top_pt[0], top_pt[1], top_pt[2] - cord_len * 0.5), 0.0018, 0.0018),
        ((top_pt[0], top_pt[1], top_pt[2] - cord_len), 0.0032, 0.0032),
        ((top_pt[0], top_pt[1], top_pt[2] - cord_len - bell_len * 0.35), bell_rad * 0.72, bell_rad * 0.72),
        ((top_pt[0], top_pt[1], top_pt[2] - cord_len - bell_len), bell_rad, bell_rad),
    ]
    return create_tube_along_points(name, pts, mat, segs=10, cap_start=True, cap_end=True, subdiv=0)


def assign_weights(obj, weight_fn):
    vgroups = {}
    for v in obj.data.vertices:
        weights = weight_fn(v.co)
        total = sum(weights.values())
        if total <= 1e-6:
            weights = {"Hips": 1.0}
            total = 1.0
        for bname, w in weights.items():
            if w <= 1e-4:
                continue
            if bname not in vgroups:
                vgroups[bname] = obj.vertex_groups.new(name=bname)
            vgroups[bname].add([v.index], w / total, 'REPLACE')


def join_objects(objs, new_name):
    for o in objs:
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    res = bpy.context.view_layer.objects.active
    res.name = new_name
    return res


def attach_armature(obj):
    obj.parent = arm_obj
    mod = obj.modifiers.new("Armature", 'ARMATURE')
    mod.object = arm_obj


# ---- TAILORED SKINNING WEIGHT FUNCTIONS FOR BATCH 10 INDIAN FUSION ----
def torso_weights(co):
    z = co.z
    if z < 0.93:
        return {"Hips": 1.0}
    elif z < 1.05:
        t = smoothstep(0.93, 1.05, z)
        return {"Hips": 1.0 - t, "Spine": t}
    elif z < 1.20:
        t = smoothstep(1.05, 1.20, z)
        return {"Spine": 1.0 - t, "Chest": t}
    elif z < 1.345:
        return {"Chest": 1.0}
    else:
        t = smoothstep(1.345, 1.428, z)
        return {"Chest": 1.0 - t, "Neck": t}


def arm_weights(side):
    def _fn(co):
        x, z = abs(co.x), co.z
        if z > 1.23 and x < 0.186:
            t = smoothstep(0.118, 0.186, x)
            sh = math.sin(t * math.pi) * 0.34
            chest_w = max(0.0, (1.0 - t) * (1.0 - sh * 0.5))
            arm_w = max(0.0, t * (1.0 - sh * 0.5))
            return {"Chest": chest_w, f"Shoulder_{side}": sh, f"UpperArm_{side}": arm_w}
        elif z > 1.125:
            return {f"UpperArm_{side}": 1.0}
        elif z > 1.015:
            t = smoothstep(1.125, 1.015, z)
            return {f"UpperArm_{side}": 1.0 - t, f"Forearm_{side}": t}
        else:
            return {f"Forearm_{side}": 1.0}
    return _fn


def skirt_lower_weights(co, phys_scale=0.44, z_start=0.98):
    x, y, z = co.x, co.y, co.z
    if z >= z_start:
        return torso_weights(co)
    w_left = smoothstep(-0.048, 0.048, x)
    w_right = 1.0 - w_left
    ang = math.atan2(y, x)
    w_front = max(0.0, -math.sin(ang)) ** 1.4
    w_back = max(0.0, math.sin(ang)) ** 1.4
    w_l = max(0.0, math.cos(ang)) ** 1.4
    w_r = max(0.0, -math.cos(ang)) ** 1.4
    w_dir_sum = max(1e-5, w_front + w_back + w_l + w_r)
    w_front /= w_dir_sum
    w_back /= w_dir_sum
    w_l /= w_dir_sum
    w_r /= w_dir_sum

    phys_t = smoothstep(z_start, 0.14, z) * phys_scale
    if z > 0.72:
        t = smoothstep(z_start, 0.72, z) * 0.68
        leg_share = t * (1.0 - phys_t)
        hips_share = (1.0 - t) * (1.0 - phys_t)
        return {
            "Hips": hips_share,
            "Thigh_L": leg_share * w_left,
            "Thigh_R": leg_share * w_right,
            "Skirt_Front": phys_t * w_front,
            "Skirt_Back": phys_t * w_back,
            "Skirt_L": phys_t * w_l,
            "Skirt_R": phys_t * w_r,
        }
    elif z > 0.36:
        t_shin = smoothstep(0.50, 0.36, z) * 0.38
        leg_share = 0.76 * (1.0 - phys_t)
        hips_share = 0.24 * (1.0 - phys_t)
        return {
            "Hips": hips_share,
            "Thigh_L": leg_share * (1.0 - t_shin) * w_left,
            "Thigh_R": leg_share * (1.0 - t_shin) * w_right,
            "Shin_L": leg_share * t_shin * w_left,
            "Shin_R": leg_share * t_shin * w_right,
            "Skirt_Front": phys_t * w_front,
            "Skirt_Back": phys_t * w_back,
            "Skirt_L": phys_t * w_l,
            "Skirt_R": phys_t * w_r,
        }
    else:
        leg_share = 0.64 * (1.0 - phys_t)
        hips_share = 0.36 * (1.0 - phys_t)
        return {
            "Hips": hips_share,
            "Thigh_L": leg_share * 0.45 * w_left,
            "Thigh_R": leg_share * 0.45 * w_right,
            "Shin_L": leg_share * 0.55 * w_left,
            "Shin_R": leg_share * 0.55 * w_right,
            "Skirt_Front": phys_t * w_front,
            "Skirt_Back": phys_t * w_back,
            "Skirt_L": phys_t * w_l,
            "Skirt_R": phys_t * w_r,
        }


def trouser_leg_weights(side):
    thigh = f"Thigh_{side}"
    shin = f"Shin_{side}"

    def _fn(co):
        z = co.z
        if z >= 0.88:
            return torso_weights(co)
        elif z > 0.78:
            t = smoothstep(0.88, 0.78, z)
            return {"Hips": 1.0 - t, thigh: t}
        elif z > 0.50:
            return {thigh: 1.0}
        elif z > 0.40:
            t = smoothstep(0.50, 0.40, z)
            return {thigh: 1.0 - t, shin: t}
        else:
            return {shin: 1.0}
    return _fn


def flowing_leg_weights(side, phys_scale=0.34, flare_z_start=0.72):
    thigh = f"Thigh_{side}"
    shin = f"Shin_{side}"
    skirt_side = f"Skirt_{side}"

    def _fn(co):
        z = co.z
        if z >= 0.88:
            return torso_weights(co)
        phys_t = smoothstep(flare_z_start, 0.08, z) * phys_scale
        rem = 1.0 - phys_t
        w_f = smoothstep(0.02, -0.10, co.y) * 0.45
        w_b = smoothstep(-0.02, 0.10, co.y) * 0.45
        w_s = max(0.25, 1.0 - w_f - w_b)
        ws = w_f + w_b + w_s
        p_f, p_b, p_s = phys_t * (w_f / ws), phys_t * (w_b / ws), phys_t * (w_s / ws)

        if z > 0.76:
            t = smoothstep(0.88, 0.76, z)
            return {"Hips": rem * (1.0 - t), thigh: rem * t, "Skirt_Front": p_f, "Skirt_Back": p_b, skirt_side: p_s}
        elif z > 0.50:
            return {thigh: rem, "Skirt_Front": p_f, "Skirt_Back": p_b, skirt_side: p_s}
        elif z > 0.36:
            t = smoothstep(0.50, 0.36, z)
            return {thigh: rem * (1.0 - t), shin: rem * t, "Skirt_Front": p_f, "Skirt_Back": p_b, skirt_side: p_s}
        else:
            return {shin: rem, "Skirt_Front": p_f, "Skirt_Back": p_b, skirt_side: p_s}
    return _fn


def cape_weights(co):
    """Flowing high-low cape: anchored at shoulders/Chest, sweeps with Pallu_Trail + Skirt_Back/L/R."""
    z = co.z
    if z >= 1.27:
        return torso_weights(co)
    t_flow = smoothstep(1.27, 0.32, z)
    if co.y >= 0.02:
        p_trail = t_flow * 0.52
        p_back = t_flow * 0.28
        chest_w = 1.0 - p_trail - p_back
        return {"Chest": max(0.15, chest_w), "Pallu_Trail": p_trail, "Skirt_Back": p_back}
    else:
        side_bone = "Skirt_L" if co.x >= 0 else "Skirt_R"
        arm_bone = "UpperArm_L" if co.x >= 0 else "UpperArm_R"
        arm_inf = smoothstep(0.14, 0.26, abs(co.x)) * smoothstep(0.86, 1.24, z) * 0.34
        p_side = t_flow * 0.36
        chest_w = max(0.18, 1.0 - p_side - arm_inf)
        return {"Chest": chest_w, side_bone: p_side, arm_bone: arm_inf}


def pallu_trail_weights(co, trail_strength=0.88):
    if co.z < 1.24 and co.y > 0.04:
        t = smoothstep(1.24, 0.22, co.z)
        return {"Chest": 1.0 - t * trail_strength, "Pallu_Trail": t * trail_strength}
    if co.z < 1.02:
        return skirt_lower_weights(co, 0.42, z_start=1.02)
    return torso_weights(co)


# ============================================================
# 3. SHARED MODULAR COMPONENT BUILDERS
# ============================================================
def make_bodice_sculpt(front_dip=0.095, back_dip=0.085, v_back=False, square_front=False, bust_amp=0.042):
    def _sculpt(x, y, z, ca, sa):
        if sa < -0.08:
            for sx in (1.0, -1.0):
                dx = (x - sx * 0.064) / 0.068
                dz = (z - 1.195) / 0.072
                d2 = dx * dx + dz * dz
                if d2 < 1.0:
                    y -= ((1.0 - d2) ** 1.85) * bust_amp
        if z > 1.185:
            t_top = smoothstep(1.185, 1.348, z)
            if sa > 0.14 and abs(x) < 0.108:
                if v_back:
                    w_b = max(0.0, 1.0 - abs(x) / 0.098) * smoothstep(0.14, 0.56, sa)
                    z -= back_dip * w_b * t_top
                else:
                    w_b = smoothstep(0.108, 0.010, abs(x)) * smoothstep(0.14, 0.56, sa)
                    z -= back_dip * w_b * t_top
            elif sa < -0.10 and abs(x) < 0.108:
                if square_front:
                    w_sq = smoothstep(0.102, 0.068, abs(x)) * smoothstep(-0.14, -0.44, sa)
                    z -= (front_dip + 0.018) * w_sq * t_top
                else:
                    w_f = smoothstep(0.108, 0.008, abs(x)) * smoothstep(-0.10, -0.52, sa)
                    z -= (front_dip + 0.020) * w_f * t_top
        return (x, y, z)
    return _sculpt


def build_3q_sleeves(name, sleeve_mat, radius_pad=0.0):
    parts = []
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        aw = arm_weights(sname)
        sl_pts = [
            ((sx * 0.126,  0.001, 1.328), 0.055 + radius_pad, 0.056 + radius_pad),
            ((sx * 0.160,  0.002, 1.302), 0.050 + radius_pad, 0.051 + radius_pad),
            ((sx * 0.178,  0.003, 1.240), 0.045 + radius_pad, 0.046 + radius_pad),
            ((sx * 0.192,  0.004, 1.162), 0.043 + radius_pad, 0.044 + radius_pad),
            ((sx * 0.206,  0.005, 1.070), 0.040 + radius_pad, 0.041 + radius_pad),
            ((sx * 0.222,  0.000, 0.985), 0.040 + radius_pad, 0.039 + radius_pad),
            ((sx * 0.227, -0.002, 0.952), 0.040 + radius_pad, 0.039 + radius_pad),
        ]
        sl_obj = create_tube_along_points(f"{name}_3qsleeve_{sname}", sl_pts, sleeve_mat, segs=22, subdiv=1)
        assign_weights(sl_obj, aw)
        parts.append(sl_obj)
    return parts


def build_bottom_waist_yoke(name, mat, z_bot=0.770, z_top=1.005):
    yoke = create_loft_mesh(
        f"{name}_bottom_waist",
        [
            (z_bot, 0.0,  0.006, 0.164, 0.108, 0.024, 0.006),
            (0.840, 0.0,  0.005, 0.168, 0.110, 0.026, 0.006),
            (0.895, 0.0,  0.004, 0.168, 0.110, 0.026, 0.006),
            (0.950, 0.0,  0.000, 0.142, 0.094, 0.010, 0.005),
            (z_top, 0.0, -0.004, 0.126, 0.086, 0.004, 0.005),
        ],
        mat, segs=44, subdiv=1,
    )
    assign_weights(yoke, torso_weights)
    return yoke


def build_tailored_trousers(name, mat, hem_z=0.105, leg_r_scale=1.0):
    parts = [build_bottom_waist_yoke(name, mat, z_bot=0.775, z_top=1.008)]
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        pts = [
            ((sx * 0.086,  0.004, 0.875), 0.080 * leg_r_scale, 0.084 * leg_r_scale),
            ((sx * 0.088,  0.002, 0.690), 0.073 * leg_r_scale, 0.076 * leg_r_scale),
            ((sx * 0.087, -0.003, 0.470), 0.064 * leg_r_scale, 0.067 * leg_r_scale),
            ((sx * 0.086,  0.004, 0.280), 0.060 * leg_r_scale, 0.063 * leg_r_scale),
            ((sx * 0.086,  0.008, hem_z), 0.059 * leg_r_scale, 0.062 * leg_r_scale),
        ]
        leg = create_tube_along_points(f"{name}_trouser_{sname}", pts, mat, segs=24, subdiv=1)
        assign_weights(leg, trouser_leg_weights(sname))
        parts.append(leg)
    return parts


# ============================================================
# 4. SIX UNIQUE BATCH 10 INDIAN FUSION CLOTHING DESIGNS
# ============================================================

# ------------------------------------------------------------
# DESIGN 01: 10-01 LONG ETHNIC JACKET WITH TROUSERS
# ------------------------------------------------------------
def build_fusion_01_ethnic_jacket():
    name = "fusion_01_ethnic_jacket"
    parts = []

    # 1. Tailored straight-leg ivory trousers + delicate gold waist trim
    parts.extend(build_tailored_trousers(name, MAT_01_INNER, hem_z=0.095, leg_r_scale=1.05))
    waist_band = create_loft_mesh(
        f"{name}_waist_trim",
        [
            (0.992, 0.0, -0.003, 0.130, 0.090, 0.004, 0.006),
            (1.012, 0.0, -0.004, 0.129, 0.089, 0.004, 0.006),
        ],
        MAT_GOLD_TRIM, segs=44, subdiv=0,
    )
    assign_weights(waist_band, torso_weights)
    parts.append(waist_band)

    # 2. Fitted sleeveless ivory inner top (cleanly visible inside the open-front jacket!)
    inner_top_sec = [
        (0.995, 0.0, -0.004, 0.127, 0.087, 0.004, 0.008),
        (1.080, 0.0, -0.005, 0.136, 0.092, 0.005, 0.011),
        (1.195, 0.0, -0.007, 0.146, 0.100, 0.005, 0.014),
        (1.268, 0.0, -0.004, 0.144, 0.091, 0.004, 0.009),
        (1.324, 0.0, -0.001, 0.132, 0.075, 0.003, 0.004),
        (1.345, 0.0,  0.001, 0.108, 0.063, 0.003, 0.003),
    ]
    inner_top = create_loft_mesh(
        f"{name}_inner_top", inner_top_sec, MAT_01_INNER, segs=54, subdiv=1,
        sculpt_fn=make_bodice_sculpt(front_dip=0.118, back_dip=0.070, bust_amp=0.038),
    )
    assign_weights(inner_top, torso_weights)
    parts.append(inner_top)

    # 3. Cream Floral-Embroidered 3/4 Jacket Sleeves (slightly padded outside arm for tailored jacket feel)
    parts.extend(build_3q_sleeves(name, MAT_01_SLEEVE, radius_pad=0.0045))

    # 4. Separate Long Open-Front Ethnic Jacket (z=0.195 -> shoulders 1.354, open front gap showing inner top & trousers!)
    jkt_sec = [
        (0.195, 0.0,  0.008, 0.296, 0.228, 0.030, 0.018),
        (0.380, 0.0,  0.007, 0.270, 0.204, 0.028, 0.016),
        (0.580, 0.0,  0.006, 0.244, 0.178, 0.026, 0.014),
        (0.780, 0.0,  0.004, 0.214, 0.150, 0.024, 0.012),
        (0.920, 0.0,  0.001, 0.184, 0.126, 0.016, 0.011),
        (1.030, 0.0, -0.003, 0.158, 0.109, 0.008, 0.011),
        (1.120, 0.0, -0.005, 0.160, 0.112, 0.006, 0.013),
        (1.198, 0.0, -0.007, 0.167, 0.118, 0.006, 0.017),
        (1.272, 0.0, -0.004, 0.164, 0.106, 0.005, 0.011),
        (1.330, 0.0, -0.001, 0.146, 0.087, 0.004, 0.006),
        (1.354, 0.0,  0.001, 0.118, 0.072, 0.004, 0.004),
    ]

    def sculpt_open_jacket(x, y, z, ca, sa, u):
        # Bust contour on upper front jacket lapels
        if sa < -0.08 and z > 1.05:
            for sx in (1.0, -1.0):
                dx = (x - sx * 0.068) / 0.072
                dz = (z - 1.195) / 0.076
                d2 = dx * dx + dz * dz
                if d2 < 1.0:
                    y -= ((1.0 - d2) ** 1.8) * 0.044
        # Clean tailored front opening widening gently from collar down to ankle hem!
        t_hem = smoothstep(1.30, 0.195, z)
        edge_d = min(u, 1.0 - u)
        # Keep the open front edges crisp and parted slightly outward
        if edge_d < 0.14:
            part = smoothstep(0.14, 0.0, edge_d) * (0.018 + 0.036 * t_hem)
            x += (part if x >= 0 else -part)
            y -= 0.006 * smoothstep(0.14, 0.0, edge_d)
        # Subtle tailored drape ripples in the lower A-line jacket hem
        if z < 0.96:
            f = math.sin(u * math.pi * 10.0) * 0.014 * smoothstep(0.96, 0.195, z)
            x *= (1.0 + f)
            y *= (1.0 + f)
        return (x, y, z)

    # Open arc wrapping from front-left (-pi/2 + 0.28) all the way around back to front-right (+3pi/2 - 0.28)
    jacket = create_open_arc_panel(
        f"{name}_long_jacket", jkt_sec, -math.pi * 0.5 + 0.28, math.pi * 1.5 - 0.28,
        MAT_01_JACKET, cols=76, subdiv=1, sculpt_fn=sculpt_open_jacket,
    )
    assign_weights(jacket, lambda co: skirt_lower_weights(co, 0.42, z_start=0.98))
    parts.append(jacket)

    # 5. Standing Mandarin Collar framing the neck & open front top!
    collar_sec = [
        (1.346, 0.0, 0.001, 0.088, 0.076, 0.002, 0.002),
        (1.366, 0.0, 0.001, 0.084, 0.072, 0.002, 0.002),
        (1.384, 0.0, 0.001, 0.082, 0.070, 0.002, 0.002),
    ]
    collar = create_open_arc_panel(
        f"{name}_mandarin_collar", collar_sec, -math.pi * 0.5 + 0.34, math.pi * 1.5 - 0.34,
        MAT_01_SLEEVE, cols=36, subdiv=1,
    )
    assign_weights(collar, torso_weights)
    parts.append(collar)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 02: 10-02 DHOTI PANTS WITH A SHORT ETHNIC TOP
# ------------------------------------------------------------
def build_fusion_02_dhoti_top():
    name = "fusion_02_dhoti_top"
    parts = []

    # 1. Deep Maroon/Burgundy Sleeveless Fitted Bodice (wide U-front, deep scooped U-back!)
    bod_sec = [
        (1.015, 0.0, -0.003, 0.138, 0.095, 0.006, 0.010),
        (1.105, 0.0, -0.005, 0.144, 0.099, 0.005, 0.012),
        (1.195, 0.0, -0.007, 0.153, 0.106, 0.005, 0.015),
        (1.268, 0.0, -0.004, 0.148, 0.094, 0.004, 0.010),
        (1.324, 0.0, -0.001, 0.132, 0.077, 0.003, 0.005),
        (1.348, 0.0,  0.001, 0.108, 0.064, 0.003, 0.003),
    ]
    bodice = create_loft_mesh(
        f"{name}_maroon_bodice", bod_sec, MAT_02_BODICE, segs=60, subdiv=1,
        sculpt_fn=make_bodice_sculpt(front_dip=0.114, back_dip=0.158, square_front=True),
    )
    assign_weights(bodice, torso_weights)
    parts.append(bodice)

    # 2. Gold Back Tie-Up Dori & Hanging Gold Tassels (matching 10-02 Back View!)
    dori_z = 1.298
    dori_y = 0.086
    dori_pts = [
        ((-0.074, dori_y - 0.010, dori_z + 0.004), 0.0024, 0.0024),
        ((-0.036, dori_y + 0.000, dori_z + 0.001), 0.0022, 0.0022),
        (( 0.000, dori_y + 0.004, dori_z),         0.0034, 0.0034),
        (( 0.036, dori_y + 0.000, dori_z + 0.001), 0.0022, 0.0022),
        (( 0.074, dori_y - 0.010, dori_z + 0.004), 0.0024, 0.0024),
    ]
    dori = create_tube_along_points(f"{name}_back_dori", dori_pts, MAT_GOLD_TRIM, segs=8, cap_start=True, cap_end=True, subdiv=0)
    assign_weights(dori, torso_weights)
    parts.append(dori)
    for ti, (tx, clen) in enumerate(((-0.010, 0.086), (0.010, 0.104))):
        tas = create_tassel_bell(f"{name}_back_tassel_{ti}", (tx, dori_y + 0.008, dori_z), 0.022, 0.0088, MAT_GOLD_TRIM, cord_len=clen)
        assign_weights(tas, torso_weights)
        parts.append(tas)

    # 3. Separate Crisp Pleated Maroon PEPLUM Flounce Skirt (z=0.790 -> waist 1.022!)
    pep_sec = [
        (0.790, 0.0,  0.004, 0.252, 0.194, 0.028, 0.020),
        (0.855, 0.0,  0.003, 0.228, 0.172, 0.024, 0.018),
        (0.925, 0.0,  0.001, 0.192, 0.140, 0.016, 0.014),
        (0.980, 0.0, -0.002, 0.156, 0.110, 0.009, 0.011),
        (1.022, 0.0, -0.003, 0.140, 0.097, 0.006, 0.010),
    ]

    def sculpt_peplum(x, y, z, ca, sa):
        t = smoothstep(1.022, 0.790, z)
        ang = math.atan2(y, x)
        # Crisp joyful peplum pleats flaring evenly all around waist!
        g = (math.sin(ang * 18.0) * 0.056 + math.sin(ang * 36.0) * 0.016) * (0.18 + 0.82 * (t ** 0.78))
        return (x * (1.0 + g), y * (1.0 + g), z)

    peplum = create_loft_mesh(f"{name}_maroon_peplum", pep_sec, MAT_02_PEPLUM, segs=88, subdiv=1, sculpt_fn=sculpt_peplum)
    assign_weights(peplum, lambda co: skirt_lower_weights(co, 0.34, z_start=1.01))
    parts.append(peplum)

    # 4. Draped Ivory/Cream DHOTI PANTS (lush cascading U-shaped cowl folds + fitted tapered ankles!)
    parts.append(build_bottom_waist_yoke(name, MAT_02_DHOTI, z_bot=0.745, z_top=1.000))

    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        dhoti_sec = [
            (0.095, sx * 0.086,  0.008, 0.047, 0.049, 0.004, 0.004),  # Sleek tapered ankle cuff
            (0.155, sx * 0.090,  0.007, 0.068, 0.072, 0.008, 0.008),
            (0.270, sx * 0.106,  0.005, 0.118, 0.114, 0.014, 0.014),
            (0.415, sx * 0.120,  0.003, 0.156, 0.140, 0.018, 0.016),  # Lush cascading cowl volume
            (0.565, sx * 0.122,  0.003, 0.162, 0.144, 0.018, 0.016),  # Widest draped dhoti hip folds!
            (0.710, sx * 0.110,  0.004, 0.136, 0.124, 0.014, 0.012),
            (0.845, sx * 0.090,  0.004, 0.092, 0.094, 0.010, 0.008),
        ]

        def sculpt_dhoti_folds(x, y, z, ca, sa, _sx=sx):
            cx_est = _sx * 0.110
            dx = x - cx_est
            ang = math.atan2(y, dx)
            t_b = math.sin(smoothstep(0.095, 0.800, z) * math.pi) ** 0.65
            # Signature layered U-shaped diagonal dhoti pleats curving toward center!
            cowl_r = (math.sin(z * 54.0 + abs(dx) * 20.0) * 0.072 + math.sin(ang * 10.0) * 0.036) * t_b
            z_drop = -0.048 * smoothstep(0.15, 0.0, abs(x)) * t_b
            return (cx_est + dx * (1.0 + cowl_r), y * (1.0 + cowl_r), z + z_drop)

        leg = create_loft_mesh(f"{name}_dhoti_leg_{sname}", dhoti_sec, MAT_02_DHOTI, segs=68, subdiv=1, sculpt_fn=sculpt_dhoti_folds)
        assign_weights(leg, flowing_leg_weights(sname, phys_scale=0.38, flare_z_start=0.78))
        parts.append(leg)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 03: 10-03 SAREE-INSPIRED GOWN (Dusty Rose Pleated Chiffon)
# ------------------------------------------------------------
def build_fusion_03_saree_gown():
    name = "fusion_03_saree_gown"
    parts = []

    # 1. Dusty-Rose Embellished Sleeveless Bodice (deep U-back, delicate shoulder straps)
    bod_sec = [
        (1.005, 0.0, -0.003, 0.137, 0.094, 0.006, 0.010),
        (1.100, 0.0, -0.005, 0.144, 0.099, 0.005, 0.012),
        (1.195, 0.0, -0.007, 0.153, 0.106, 0.005, 0.015),
        (1.268, 0.0, -0.004, 0.146, 0.093, 0.004, 0.009),
        (1.324, 0.0, -0.001, 0.128, 0.074, 0.003, 0.004),
        (1.346, 0.0,  0.001, 0.106, 0.062, 0.003, 0.003),
    ]
    bodice = create_loft_mesh(
        f"{name}_rose_bodice", bod_sec, MAT_03_BODICE, segs=60, subdiv=1,
        sculpt_fn=make_bodice_sculpt(front_dip=0.116, back_dip=0.168, square_front=True),
    )
    assign_weights(bodice, torso_weights)
    parts.append(bodice)

    # 2. Voluminous Floor-Length Finely Pleated Dusty-Rose Chiffon Gown Skirt (z=0.042 -> 1.015)
    gown_sec = [
        (0.042, 0.0,  0.008, 0.435, 0.375, 0.042, 0.026),
        (0.200, 0.0,  0.007, 0.375, 0.318, 0.036, 0.022),
        (0.400, 0.0,  0.006, 0.312, 0.258, 0.032, 0.018),
        (0.600, 0.0,  0.005, 0.254, 0.204, 0.028, 0.016),
        (0.800, 0.0,  0.004, 0.202, 0.152, 0.024, 0.014),
        (0.920, 0.0,  0.000, 0.164, 0.118, 0.014, 0.011),
        (1.015, 0.0, -0.003, 0.139, 0.096, 0.006, 0.010),
    ]

    def sculpt_pleated_gown(x, y, z, ca, sa):
        t = smoothstep(1.015, 0.042, z)
        ang = math.atan2(y, x)
        # Soft cascading chiffon gown pleats!
        g = (math.sin(ang * 26.0) * 0.034 + math.sin(ang * 13.0 + 0.4) * 0.022) * (0.20 + 0.80 * (t ** 0.72))
        return (x * (1.0 + g), y * (1.0 + g), z)

    gown_skirt = create_loft_mesh(f"{name}_pleated_skirt", gown_sec, MAT_03_SKIRT, segs=104, subdiv=1, sculpt_fn=sculpt_pleated_gown)
    assign_weights(gown_skirt, lambda co: skirt_lower_weights(co, 0.56, z_start=1.00))
    parts.append(gown_skirt)

    # 3. Diagonal Front Saree Drape + Long Flowing Left-Shoulder Back Pallu Trail!
    # Sweeps from right lower hip (-x, front) diagonally across waist & chest, over left shoulder (+x),
    # and cascades all the way down the left back almost to the floor!
    pw = 0.094
    saree_ctrl = [
        # Diagonal front cascading wrap starting at lower right thigh
        ((-0.240, -0.175, 0.360), pw * 1.15, (-0.52, -0.84, -0.04), 0.012),
        ((-0.178, -0.172, 0.620), pw * 1.18, (-0.42, -0.90,  0.00), 0.012),
        ((-0.105, -0.152, 0.860), pw * 1.12, (-0.28, -0.95,  0.06), 0.012),
        ((-0.028, -0.144, 1.045), pw * 1.02, (-0.12, -0.98,  0.10), 0.011),
        (( 0.044, -0.156, 1.185), pw * 0.94, ( 0.14, -0.96,  0.18), 0.011),
        (( 0.096, -0.118, 1.305), pw * 0.82, ( 0.30, -0.74,  0.58), 0.010),
        # Over Left Shoulder (+x)
        (( 0.110,  0.004, 1.366), pw * 0.74, ( 0.28,  0.06,  0.96), 0.009),
        # Flowing sheer vertical pleated pallu down left back (+x, +y)
        (( 0.126,  0.108, 1.255), pw * 0.88, ( 0.28,  0.94,  0.18), 0.010),
        (( 0.156,  0.168, 0.980), pw * 1.04, ( 0.24,  0.97,  0.00), 0.012),
        (( 0.184,  0.224, 0.680), pw * 1.16, ( 0.22,  0.97, -0.02), 0.013),
        (( 0.214,  0.282, 0.380), pw * 1.26, ( 0.20,  0.98, -0.04), 0.014),
        (( 0.236,  0.326, 0.155), pw * 1.34, ( 0.18,  0.98, -0.05), 0.014),
    ]
    saree_drape = create_draped_ribbon(
        f"{name}_saree_drape", saree_ctrl, MAT_03_DRAPE,
        across=21, thickness=0.0022, pleat_amp=0.0046, pleat_count=5, steps_per_seg=3, subdiv=1,
    )
    assign_weights(saree_drape, lambda co: pallu_trail_weights(co, 0.90))
    parts.append(saree_drape)

    # 4. Signature Sweeping Layered Back Hip Cowl Drape (matching 10-03 Back & Side Views!)
    cowl_sec = [
        (0.320, 0.0, 0.022, 0.338, 0.288, 0.036, 0.012),
        (0.490, 0.0, 0.018, 0.292, 0.242, 0.032, 0.012),
        (0.670, 0.0, 0.014, 0.242, 0.194, 0.028, 0.012),
        (0.840, 0.0, 0.009, 0.198, 0.150, 0.022, 0.010),
        (0.995, 0.0, 0.002, 0.150, 0.108, 0.010, 0.008),
    ]

    def sculpt_back_cowl(x, y, z, ca, sa, u):
        # Asymmetric diagonal dip curving low across the center-right back!
        t = smoothstep(0.995, 0.320, z)
        dip = -0.14 * math.sin(u * math.pi) * t
        # Soft horizontal cascading chiffon cowl waves
        wave = math.sin(z * 42.0 + u * 3.0) * 0.014 * t
        return (x * (1.0 + wave), y * (1.0 + wave) + 0.012 * t, z + dip)

    back_cowl = create_open_arc_panel(
        f"{name}_back_cowl", cowl_sec, -0.25, math.pi + 0.12,
        MAT_03_DRAPE, cols=44, subdiv=1, sculpt_fn=sculpt_back_cowl,
    )
    assign_weights(back_cowl, lambda co: skirt_lower_weights(co, 0.52, z_start=0.98))
    parts.append(back_cowl)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 04: 10-04 KURTI WITH A CAPE (Slate-Blue Kurti + Sheer Floral High-Low Cape)
# ------------------------------------------------------------
def build_fusion_04_kurti_cape():
    name = "fusion_04_kurti_cape"
    parts = []

    # 1. Tailored Slim-Straight Deep Slate-Blue Ankle Trousers
    parts.extend(build_tailored_trousers(name, MAT_04_KURTI, hem_z=0.105, leg_r_scale=0.98))

    # 2. Inner Deep Slate-Blue Sleeveless Straight Knee-Length Kurti with Real Side Slits
    upper_sec = [
        (0.805, 0.0,  0.004, 0.180, 0.126, 0.022, 0.011),
        (0.920, 0.0,  0.001, 0.160, 0.111, 0.014, 0.010),
        (1.020, 0.0, -0.003, 0.141, 0.096, 0.006, 0.010),
        (1.110, 0.0, -0.005, 0.145, 0.099, 0.005, 0.012),
        (1.195, 0.0, -0.007, 0.153, 0.106, 0.005, 0.015),
        (1.268, 0.0, -0.004, 0.150, 0.095, 0.004, 0.010),
        (1.324, 0.0, -0.001, 0.134, 0.077, 0.003, 0.005),
        (1.346, 0.0,  0.001, 0.110, 0.064, 0.003, 0.003),
    ]
    kurti_upper = create_loft_mesh(
        f"{name}_inner_kurti_upper", upper_sec, MAT_04_KURTI, segs=58, subdiv=1,
        sculpt_fn=make_bodice_sculpt(front_dip=0.076, back_dip=0.056),
    )
    assign_weights(kurti_upper, lambda co: skirt_lower_weights(co, 0.16, z_start=0.92))
    parts.append(kurti_upper)

    lower_sec = [
        (0.440, 0.0, 0.005, 0.200, 0.146, 0.024, 0.014),
        (0.560, 0.0, 0.005, 0.193, 0.139, 0.024, 0.013),
        (0.680, 0.0, 0.005, 0.186, 0.132, 0.023, 0.012),
        (0.812, 0.0, 0.004, 0.180, 0.126, 0.022, 0.011),
    ]
    kf = create_open_arc_panel(f"{name}_kurti_front", lower_sec, -math.pi + 0.15, -0.15, MAT_04_KURTI, cols=34, subdiv=1)
    assign_weights(kf, lambda co: skirt_lower_weights(co, 0.28, z_start=0.84))
    parts.append(kf)

    kb = create_open_arc_panel(f"{name}_kurti_back", lower_sec, 0.15, math.pi - 0.15, MAT_04_KURTI, cols=34, subdiv=1)
    assign_weights(kb, lambda co: skirt_lower_weights(co, 0.28, z_start=0.84))
    parts.append(kb)

    # 3. SEPARATE DRAMATIC SHEER FLORAL-EMBROIDERED HIGH-LOW CAPE!
    # Fastened at front collar, open down center front, sweeping over shoulders & upper arms,
    # flaring into dramatic fluttering elbow/side wings and cascading down the back to lower calf!
    cape_sec = [
        (0.320, 0.0,  0.036, 0.365, 0.295, 0.044, 0.014),
        (0.540, 0.0,  0.028, 0.340, 0.264, 0.038, 0.014),
        (0.760, 0.0,  0.020, 0.312, 0.232, 0.032, 0.014),
        (0.960, 0.0,  0.012, 0.284, 0.198, 0.024, 0.014),
        (1.130, 0.0,  0.004, 0.252, 0.162, 0.016, 0.015),
        (1.255, 0.0,  0.000, 0.214, 0.128, 0.010, 0.014),
        (1.332, 0.0,  0.000, 0.164, 0.096, 0.006, 0.008),
        (1.362, 0.0,  0.001, 0.104, 0.074, 0.004, 0.004),
    ]

    def sculpt_high_low_cape(x, y, z, ca, sa, u):
        # High-low silhouette: shorter at open front edges (u near 0 & 1 -> z rises to ~0.92),
        # mid-length fluttering over arms/sides, sweeping long & dramatic down the back (u=0.5 -> z=0.28)!
        t_drop = smoothstep(1.355, 0.320, z)
        # front_ness: 1 at open front edges, 0 at center back
        front_ness = max(0.0, -sa) ** 1.15
        side_ness = (abs(ca) ** 1.4) * (1.0 - 0.35 * max(0.0, sa))
        z_lift = (0.56 * front_ness + 0.16 * side_ness) * t_drop
        z_new = z + z_lift

        # Part open cleanly in front so the slate kurti shines through!
        edge_d = min(u, 1.0 - u)
        if edge_d < 0.16:
            part = smoothstep(0.16, 0.0, edge_d) * (0.016 + 0.068 * t_drop)
            x += (part if x >= 0 else -part)
            y -= 0.008 * smoothstep(0.16, 0.0, edge_d)

        # Flowing airy sheer cape ripples & outer shoulder-drape clearance over arms!
        arm_clear = 0.026 * side_ness * smoothstep(1.34, 1.08, z)
        ripple = (math.sin(u * math.pi * 14.0) * 0.028 + math.sin(u * math.pi * 24.0) * 0.010) * (t_drop ** 0.85)
        x = x * (1.0 + ripple) + (arm_clear if x >= 0 else -arm_clear)
        y = y * (1.0 + ripple)
        return (x, y, z_new)

    cape = create_open_arc_panel(
        f"{name}_sheer_cape", cape_sec, -math.pi * 0.5 + 0.14, math.pi * 1.5 - 0.14,
        MAT_04_CAPE, cols=84, subdiv=1, sculpt_fn=sculpt_high_low_cape,
    )
    assign_weights(cape, cape_weights)
    parts.append(cape)

    # 4. Delicate Front Neckline Tie-Up Ribbon Bow & Hanging Cords (matching 10-04 Front View!)
    knot = (0.0, -0.098, 1.318)
    for sx in (-1.0, 1.0):
        loop_pts = [
            (knot, 0.0032, 0.0032),
            ((sx * 0.020, -0.104, 1.324), 0.0042, 0.0024),
            ((sx * 0.026, -0.106, 1.314), 0.0036, 0.0022),
            ((sx * 0.012, -0.102, 1.310), 0.0030, 0.0022),
            (knot, 0.0030, 0.0030),
        ]
        bow_l = create_tube_along_points(f"{name}_tie_bow_{'L' if sx > 0 else 'R'}", loop_pts, MAT_NAVY_TIE, segs=8, subdiv=0)
        assign_weights(bow_l, torso_weights)
        parts.append(bow_l)

        tail_pts = [
            (knot, 0.0026, 0.0026),
            ((sx * 0.012, -0.118, 1.250), 0.0024, 0.0024),
            ((sx * 0.018, -0.130, 1.175), 0.0022, 0.0022),
        ]
        tie_t = create_tube_along_points(f"{name}_tie_tail_{'L' if sx > 0 else 'R'}", tail_pts, MAT_NAVY_TIE, segs=8, cap_end=True, subdiv=0)
        assign_weights(tie_t, torso_weights)
        parts.append(tie_t)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 05: 10-05 ASYMMETRICAL ETHNIC TUNIC WITH PANTS
# ------------------------------------------------------------
def build_fusion_05_asym_tunic():
    name = "fusion_05_asym_tunic"
    parts = []

    # 1. Crisp Fitted Ivory Ankle-Length Straight Pants
    parts.extend(build_tailored_trousers(name, MAT_05_PANTS, hem_z=0.105, leg_r_scale=1.0))

    # 2. Mustard-Yellow 3/4 Embroidered Sleeves
    parts.extend(build_3q_sleeves(name, MAT_05_SLEEVE))

    # 3. Mustard-Yellow Embroidered Upper Bodice (z=0.985 -> shoulders 1.348)
    bod_sec = [
        (0.985, 0.0, -0.002, 0.146, 0.101, 0.008, 0.011),
        (1.095, 0.0, -0.005, 0.148, 0.101, 0.005, 0.012),
        (1.195, 0.0, -0.007, 0.155, 0.108, 0.005, 0.015),
        (1.268, 0.0, -0.004, 0.154, 0.097, 0.004, 0.010),
        (1.324, 0.0, -0.001, 0.139, 0.080, 0.003, 0.005),
        (1.348, 0.0,  0.001, 0.114, 0.067, 0.003, 0.003),
    ]
    bodice = create_loft_mesh(
        f"{name}_mustard_bodice", bod_sec, MAT_05_BODICE, segs=60, subdiv=1,
        sculpt_fn=make_bodice_sculpt(front_dip=0.092, back_dip=0.058),
    )
    assign_weights(bodice, torso_weights)
    parts.append(bodice)

    # 4. DRAMATIC MULTI-LAYERED ASYMMETRICAL HIGH-LOW / HANDKERCHIEF TUNIC SKIRT!
    # Shorter in center front (~0.62) revealing the crisp ivory pants, sweeping sharply down
    # into long pointed asymmetrical handkerchief tails on both sides and diagonal back!
    n_rings, n_segs = 14, 96
    sk_mesh = bpy.data.meshes.new(f"{name}_asym_skirt")
    sk_obj = bpy.data.objects.new(f"{name}_asym_skirt", sk_mesh)
    bpy.context.collection.objects.link(sk_obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rings = []
    tassel_tips = []

    for ri in range(n_rings):
        t = ri / float(n_rings - 1)  # 0 = waist (0.995), 1 = asymmetric hem!
        ring = []
        for si in range(n_segs):
            ang = math.pi * 0.5 + 2.0 * math.pi * si / n_segs
            ca, sa = math.cos(ang), math.sin(ang)
            # High at center front (sa = -1 -> z=0.635), plunging to pointed side tails (|ca|=1 -> z=0.335),
            # diagonal asymmetrical sweep across back (right side -x dips lower to z=0.295, left back ~0.48)!
            front_high = 0.215 * (max(0.0, -sa) ** 1.35)
            side_plunge = -0.115 * (abs(ca) ** 1.7)
            back_asym = (-0.110 * max(0.0, -ca) + 0.055 * max(0.0, ca)) * max(0.0, sa)
            z_hem = 0.440 + front_high + side_plunge + back_asym
            z = 0.995 * (1.0 - t) + z_hem * t
            drop = max(0.0, 0.995 - z)

            rx = 0.146 + 0.255 * (drop ** 0.92)
            ry = 0.101 + 0.205 * (drop ** 0.92)
            x = rx * ca
            y = (-0.002 * (1.0 - t) + 0.006 * t) + ry * sa
            if sa > 0.0:
                y += (0.008 + 0.024 * t) * (sa ** 1.4)
            else:
                y -= (0.010 + 0.014 * t) * ((-sa) ** 1.4)
            # Soft flowing handkerchief gathers
            g = (math.sin(ang * 14.0) * 0.042 + math.sin(ang * 24.0 + 0.5) * 0.015) * (t ** 0.78)
            vx, vy, vz = x * (1.0 + g), y * (1.0 + g), z
            ring.append(bm.verts.new((vx, vy, vz)))
            if ri == n_rings - 1 and si in (22, 34, 62, 74):
                tassel_tips.append((vx, vy, vz))
        rings.append(ring)

    for ri in range(n_rings - 1):
        v0 = 1.0 - ri / float(n_rings - 1)
        v1 = 1.0 - (ri + 1) / float(n_rings - 1)
        for si in range(n_segs):
            ni = (si + 1) % n_segs
            f = bm.faces.new((rings[ri][si], rings[ri][ni], rings[ri + 1][ni], rings[ri + 1][si]))
            f.smooth = True
            u0 = si / float(n_segs)
            u1 = (si + 1) / float(n_segs)
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(sk_mesh)
    bm.free()
    sk_obj.data.materials.append(MAT_05_SKIRT)
    mod = sk_obj.modifiers.new("Subsurf", 'SUBSURF')
    mod.levels = 1
    mod.render_levels = 1
    bpy.context.view_layer.objects.active = sk_obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    assign_weights(sk_obj, lambda co: skirt_lower_weights(co, 0.48, z_start=0.98))
    parts.append(sk_obj)

    # 5. Second Outer Cascading Asymmetric Flounce Overlay on front-sides (adds real multi-layer depth!)
    layer2_sec = [
        (0.450, 0.0, 0.004, 0.285, 0.228, 0.024, 0.018),
        (0.640, 0.0, 0.002, 0.242, 0.188, 0.020, 0.016),
        (0.830, 0.0, 0.000, 0.194, 0.144, 0.014, 0.013),
        (0.992, 0.0, -0.002, 0.150, 0.105, 0.008, 0.011),
    ]

    def sculpt_layer2(x, y, z, ca, sa):
        t = smoothstep(0.992, 0.450, z)
        ang = math.atan2(y, x)
        # Shorter overlapping high-low wave floating cleanly outside base tunic!
        z_wave = (0.19 * max(0.0, -sa) + 0.14 * max(0.0, sa) - 0.06 * abs(ca)) * t
        g = math.sin(ang * 12.0 + 0.7) * 0.055 * t
        return (x * (1.03 + g), y * (1.03 + g), z + z_wave)

    layer2 = create_loft_mesh(f"{name}_asym_overlay", layer2_sec, MAT_05_SKIRT, segs=80, subdiv=1, sculpt_fn=sculpt_layer2)
    assign_weights(layer2, lambda co: skirt_lower_weights(co, 0.52, z_start=0.98))
    parts.append(layer2)

    # 6. Decorative Hanging Mustard-Gold Bell Tassels at the Pointed Asymmetric Hem Tips!
    for ti, tip in enumerate(tassel_tips):
        tas = create_tassel_bell(f"{name}_hem_tassel_{ti}", tip, 0.024, 0.009, MAT_MUSTARD_TASSEL, cord_len=0.028)
        assign_weights(tas, lambda co: skirt_lower_weights(co, 0.48, z_start=0.98))
        parts.append(tas)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 06: 10-06 INDO-WESTERN LAYERED DRESS (Olive Bodice + Gold Belt + Layered Overskirt + Pleated Ivory)
# ------------------------------------------------------------
def build_fusion_06_layered_dress():
    name = "fusion_06_layered_dress"
    parts = []

    # 1. Olive-Green Sleeveless Textured Bodice (clean boat front, crisp deep V-back!)
    bod_sec = [
        (1.012, 0.0, -0.003, 0.137, 0.094, 0.006, 0.010),
        (1.105, 0.0, -0.005, 0.144, 0.099, 0.005, 0.012),
        (1.195, 0.0, -0.007, 0.153, 0.106, 0.005, 0.015),
        (1.268, 0.0, -0.004, 0.146, 0.093, 0.004, 0.009),
        (1.324, 0.0, -0.001, 0.128, 0.075, 0.003, 0.004),
        (1.348, 0.0,  0.001, 0.106, 0.063, 0.003, 0.003),
    ]
    bodice = create_loft_mesh(
        f"{name}_olive_bodice", bod_sec, MAT_06_OLIVE_BOD, segs=60, subdiv=1,
        sculpt_fn=make_bodice_sculpt(front_dip=0.078, back_dip=0.175, v_back=True),
    )
    assign_weights(bodice, torso_weights)
    parts.append(bodice)

    # 2. Burnished Antique-Gold Waist Belt + Ornate Front Clasp Buckle
    belt_sec = [
        (0.996, 0.0, -0.003, 0.144, 0.101, 0.007, 0.012),
        (1.014, 0.0, -0.003, 0.147, 0.104, 0.007, 0.012),
        (1.032, 0.0, -0.003, 0.144, 0.101, 0.007, 0.012),
    ]
    belt = create_loft_mesh(f"{name}_gold_belt", belt_sec, MAT_GOLD_TRIM, segs=56, subdiv=0)
    assign_weights(belt, torso_weights)
    parts.append(belt)

    buckle = create_loft_mesh(
        f"{name}_belt_buckle",
        [
            (0.994, 0.0, -0.118, 0.022, 0.008),
            (1.014, 0.0, -0.121, 0.025, 0.010),
            (1.034, 0.0, -0.118, 0.022, 0.008),
        ],
        MAT_GOLD_TRIM, segs=20, subdiv=0,
    )
    assign_weights(buckle, torso_weights)
    parts.append(buckle)

    # 3. Finely Pleated Airy Cream/Ivory Chiffon Inner Skirt (z=0.175 -> waist 1.010, handkerchief wave hem!)
    inner_sec = [
        (0.175, 0.0,  0.006, 0.348, 0.296, 0.032, 0.020),
        (0.360, 0.0,  0.005, 0.300, 0.252, 0.028, 0.018),
        (0.560, 0.0,  0.004, 0.250, 0.204, 0.024, 0.016),
        (0.760, 0.0,  0.003, 0.200, 0.156, 0.020, 0.013),
        (0.910, 0.0,  0.000, 0.164, 0.120, 0.012, 0.010),
        (1.010, 0.0, -0.003, 0.138, 0.095, 0.006, 0.010),
    ]

    def sculpt_ivory_pleated(x, y, z, ca, sa):
        t = smoothstep(1.010, 0.175, z)
        ang = math.atan2(y, x)
        # Crisp fine accordion pleats + subtle handkerchief hem undulation
        pleats = math.sin(ang * 34.0) * 0.030 * (0.25 + 0.75 * (t ** 0.70))
        z_wave = math.sin(ang * 4.0) * 0.038 * (t ** 1.1)
        return (x * (1.0 + pleats), y * (1.0 + pleats), z + z_wave)

    inner_skirt = create_loft_mesh(f"{name}_ivory_pleated_skirt", inner_sec, MAT_06_IVORY_SKT, segs=108, subdiv=1, sculpt_fn=sculpt_ivory_pleated)
    assign_weights(inner_skirt, lambda co: skirt_lower_weights(co, 0.50, z_start=1.00))
    parts.append(inner_skirt)

    # 4. LAYERED ASYMMETRICAL SPLIT-FRONT OLIVE OVERSKIRT (two cascading waterfall tiers!)
    # Tier 1 (longer sweeping lower olive overskirt opening at center front to reveal pleated ivory!)
    over1_sec = [
        (0.240, 0.0,  0.008, 0.382, 0.326, 0.038, 0.022),
        (0.440, 0.0,  0.007, 0.332, 0.278, 0.034, 0.020),
        (0.640, 0.0,  0.005, 0.278, 0.228, 0.028, 0.017),
        (0.840, 0.0,  0.003, 0.218, 0.172, 0.022, 0.014),
        (1.008, 0.0, -0.003, 0.145, 0.102, 0.007, 0.011),
    ]

    def sculpt_over1(x, y, z, ca, sa, u):
        t = smoothstep(1.008, 0.240, z)
        # Open dramatically in center front (u near 0 & 1 rises diagonally to reveal pleated ivory!)
        edge_d = min(u, 1.0 - u)
        front_cut = smoothstep(0.32, 0.0, edge_d) * 0.34 * t
        part = smoothstep(0.22, 0.0, edge_d) * 0.055 * t
        x += (part if x >= 0 else -part)
        # Cascading waterfall ruffle waves
        wave = (math.sin(u * math.pi * 12.0) * 0.044 + math.sin(u * math.pi * 20.0) * 0.016) * (t ** 0.78)
        return (x * (1.0 + wave), y * (1.0 + wave), z + front_cut)

    over1 = create_open_arc_panel(
        f"{name}_olive_overskirt_lo", over1_sec, -math.pi * 0.5 + 0.16, math.pi * 1.5 - 0.16,
        MAT_06_OLIVE_SKT, cols=84, subdiv=1, sculpt_fn=sculpt_over1,
    )
    assign_weights(over1, lambda co: skirt_lower_weights(co, 0.52, z_start=1.00))
    parts.append(over1)

    # Tier 2 (shorter upper cascading peplum-style ruffled olive overskirt flap!)
    over2_sec = [
        (0.510, 0.0,  0.008, 0.340, 0.282, 0.032, 0.020),
        (0.680, 0.0,  0.006, 0.282, 0.230, 0.026, 0.017),
        (0.850, 0.0,  0.003, 0.218, 0.172, 0.020, 0.014),
        (1.010, 0.0, -0.003, 0.148, 0.105, 0.008, 0.012),
    ]

    def sculpt_over2(x, y, z, ca, sa, u):
        t = smoothstep(1.010, 0.510, z)
        edge_d = min(u, 1.0 - u)
        front_cut = smoothstep(0.28, 0.0, edge_d) * 0.22 * t
        part = smoothstep(0.20, 0.0, edge_d) * 0.048 * t
        x += (part if x >= 0 else -part)
        # Asymmetric diagonal dip on back/sides + crisp waterfall ripples
        asym = math.sin(u * math.pi * 2.0) * 0.055 * t
        wave = math.sin(u * math.pi * 14.0 + 0.4) * 0.052 * (t ** 0.78)
        return (x * (1.03 + wave), y * (1.03 + wave), z + front_cut + asym)

    over2 = create_open_arc_panel(
        f"{name}_olive_overskirt_hi", over2_sec, -math.pi * 0.5 + 0.20, math.pi * 1.5 - 0.20,
        MAT_06_OLIVE_SKT, cols=76, subdiv=1, sculpt_fn=sculpt_over2,
    )
    assign_weights(over2, lambda co: skirt_lower_weights(co, 0.54, z_start=1.00))
    parts.append(over2)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# Build all 6 unique Batch 10 Indian Fusion Clothing designs!
outfit_01 = build_fusion_01_ethnic_jacket()
outfit_02 = build_fusion_02_dhoti_top()
outfit_03 = build_fusion_03_saree_gown()
outfit_04 = build_fusion_04_kurti_cape()
outfit_05 = build_fusion_05_asym_tunic()
outfit_06 = build_fusion_06_layered_dress()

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
print(f"Exported Batch 10 Indian Fusion Clothing GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 5. RENDER BALANCED STUDIO 3D THUMBNAILS (3x2 ATLAS)
# ============================================================
OUTFIT_NAMES = [
    "fusion_01_ethnic_jacket",
    "fusion_02_dhoti_top",
    "fusion_03_saree_gown",
    "fusion_04_kurti_cape",
    "fusion_05_asym_tunic",
    "fusion_06_layered_dress",
]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 18
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.05
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 2
scene.cycles.transparent_max_bounces = 4
scene.cycles.use_denoising = False

TILE_W, TILE_H = 240, 320
scene.render.resolution_x = TILE_W
scene.render.resolution_y = TILE_H
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.exposure = -0.22

world = bpy.data.worlds.new("FusionThumbWorld")
scene.world = world
world.use_nodes = True
nt = world.node_tree
bg = nt.nodes.get("Background")
bg.inputs["Color"].default_value = (0.78, 0.74, 0.68, 1.0)
bg.inputs["Strength"].default_value = 0.64


def add_area(name, loc, rot_deg, energy, size, color):
    ld = bpy.data.lights.new(name, type='AREA')
    ld.energy = energy
    ld.size = size
    ld.color = color
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    lo.rotation_euler = Euler([math.radians(a) for a in rot_deg], 'XYZ')
    scene.collection.objects.link(lo)


add_area("Key", (2.1, -2.0, 2.2), (56, 0, 44), 108, 1.5, (1.0, 0.97, 0.91))
add_area("Fill", (-2.2, -1.6, 1.3), (72, 0, -52), 46, 2.2, (0.88, 0.92, 1.0))
add_area("Rim", (-0.4, 2.2, 1.8), (-60, 0, 180), 76, 1.8, (1.0, 0.92, 0.78))

cam_d = bpy.data.cameras.new("ThumbCam")
cam_d.lens = 54
cam_o = bpy.data.objects.new("ThumbCam", cam_d)
scene.collection.objects.link(cam_o)
scene.camera = cam_o
cam_o.location = Vector((0.26, -2.86, 0.96))
look_dir = Vector((0.0, 0.0, 0.86)) - cam_o.location
cam_o.rotation_euler = look_dir.to_track_quat('-Z', 'Y').to_euler()

bpy.ops.import_scene.gltf(filepath=SISHNA_GLB)
keep_sishna = {
    "sishna_body", "sishna_eyes", "sishna_eyelashes", "sishna_eyelid_L", "sishna_eyelid_R",
    "hair_royal_bun", "shoes_pearl_heels",
}
for o in list(bpy.data.objects):
    if o.type == 'MESH':
        is_keep = any(o.name == k or o.name.startswith(k + ".") for k in keep_sishna)
        o.hide_render = not is_keep
        o.hide_viewport = not is_keep

bpy.ops.import_scene.gltf(filepath=OUT_GLB)
outfit_objs = {}
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.name.startswith("fusion_"):
        base_name = o.name.split(".")[0]
        outfit_objs[base_name] = o
        o.hide_render = True
        o.hide_viewport = True

COLS, ROWS = 3, 2
atlas = Image.new("RGBA", (COLS * TILE_W, ROWS * TILE_H), (0, 0, 0, 0))

for idx, sname in enumerate(OUTFIT_NAMES):
    for k, obj in outfit_objs.items():
        show = (k == sname)
        obj.hide_render = not show
        obj.hide_viewport = not show
    out_tile = os.path.join(TMP_THUMBS, f"{sname}.png")
    scene.render.filepath = out_tile
    bpy.ops.render.render(write_still=True)

    bg_card = Image.new("RGBA", (TILE_W, TILE_H), (26, 22, 46, 255))
    d = ImageDraw.Draw(bg_card)
    for y in range(TILE_H):
        t = y / TILE_H
        r = int(42 * (1 - t) + 18 * t)
        g = int(32 * (1 - t) + 14 * t)
        b = int(68 * (1 - t) + 32 * t)
        d.line([(0, y), (TILE_W, y)], fill=(r, g, b, 255))
    halo = Image.new("RGBA", (TILE_W, TILE_H), (0, 0, 0, 0))
    hd = ImageDraw.Draw(halo)
    hd.ellipse([24, 18, TILE_W - 24, TILE_H - 26], fill=(242, 196, 100, 52))
    halo = halo.filter(ImageFilter.GaussianBlur(28))
    bg_card.alpha_composite(halo)

    fg = Image.open(out_tile).convert("RGBA")
    bg_card.alpha_composite(fg)

    col = idx % COLS
    row = idx // COLS
    atlas.paste(bg_card, (col * TILE_W, row * TILE_H))

atlas.save(OUT_ATLAS)
print(f"Saved Batch 10 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")
