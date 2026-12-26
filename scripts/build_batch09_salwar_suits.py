"""
Build Batch 09 — Salwar & Indian Suit Sets (6 unique, wearable, fully rigged 3D outfits)
into assets/models/clothing/batch09_salwar_suits.glb, using Sishna's exact 33-bone SishnaRig
armature and body measurements so every outfit fits Sishna with zero clipping and deforms
with tailored cloth physics across Idle, Walk, Turn, Dance, Wave, and Sit.

Six Unique Designs (matching Batch 09 reference collage):
1. 09-01 Traditional Punjabi Salwar Kameez (salwar_01_punjabi_patiala):
   Cream/ivory straight mid-thigh kameez with hot-pink/magenta floral/paisley yoke, scattered
   pink buttis, wide pink hem & 3/4 sleeve borders, real 3D side slits; voluminous hot-pink
   Patiala salwar with deep radial pleats and tapered poncha ankle cuffs; matching hot-pink
   dupatta draped across the front collarbone/neck and flowing down both sides of the back.
2. 09-02 Churidar Suit (salwar_02_churidar):
   Deep peacock-teal straight below-knee kameez with antique-gold neckline yoke embroidery,
   gold buttis, wide gold hem & 3/4 sleeve borders, real 3D side slits; fitted peacock-teal
   churidar legs with authentic stacked gathered ankle churi folds; matching sheer peacock-teal
   dupatta with wide gold zari borders draped over the left shoulder.
3. 09-03 Palazzo Suit (salwar_03_palazzo):
   Cream/ivory cotton-chanderi straight below-knee kameez with crisp square front neckline,
   all-over pastel pink rose & sage-green botanical floral print, 3/4 sleeves & side slits;
   wide-leg floor-grazing cream palazzo trousers with deep soft pleats and floral hem borders;
   matching floral-printed cream dupatta draped over the left shoulder.
4. 09-04 Sharara Suit (salwar_04_sharara):
   Soft lavender/lilac embellished georgette mid-thigh kameez with silver-champagne sequin yoke,
   all-over sparkling scatter, wide silver-ivory hem & 3/4 sleeve borders; dramatically flared
   two-legged lavender sharara bottoms with gathered mid-thigh silver joint and voluminous
   floor-length flared legs with ornate silver-ivory borders; matching sheer lavender dupatta.
5. 09-05 Gharara Suit (salwar_05_gharara):
   Deep maroon/burgundy silk-georgette mid-thigh kameez with rich antique-gold neckline yoke,
   gold buttis, wide gold hem & 3/4 sleeve borders; authentic Lucknowi gharara bottoms with
   fitted upper thigh section, distinctive ornate gold knee-level band, and heavily pleated
   flared lower section with wide gold hem borders; matching sheer maroon dupatta.
6. 09-06 Dhoti-Salwar Suit (salwar_06_dhoti_salwar):
   Rich mustard-yellow/ochre silk-cotton mid-thigh kameez with ornate gold front placket,
   open U-back with gold tie-up dori & tassels, 3/4 sleeves with gold cuffs & hem border;
   draped mustard dhoti-salwar with layered U-shaped cowl folds and gold-trimmed tapered
   ankle cuffs; matching mustard dupatta with gold zari border draped over the left shoulder.

Also renders a 3x2 studio thumbnail atlas of Sishna wearing each of the 6 actual 3D outfits
to assets/ui/salwar_batch09_thumbs.png.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch09_salwar_tex"
TMP_THUMBS = "/tmp/batch09_salwar_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch09_salwar_suits.glb"
OUT_ATLAS = "/workspace/assets/ui/salwar_batch09_thumbs.png"
SISHNA_GLB = "/workspace/assets/models/sishna.glb"

os.makedirs(TMP_TEX, exist_ok=True)
os.makedirs(TMP_THUMBS, exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(OUT_ATLAS), exist_ok=True)


# ============================================================
# 0. PROCEDURAL PBR TEXTILE, EMBROIDERY & FLORAL PRINT MAPS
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


def make_textile_weave(h, w, kind="cotton_silk", seed=901):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    if kind == "georgette":
        # Fine crinkled matte-sheer georgette crepe grain
        crinkle = value_noise_2d(h, w, 190, 190, seed=seed)
        fine = value_noise_2d(h, w, 96, 96, seed=seed + 1)
        warp = np.sin(xx * 4.0) * 0.5 + 0.5
        return np.clip(crinkle * 0.48 + fine * 0.30 + warp * 0.22, 0.0, 1.0)
    elif kind == "silk":
        # Fine lustrous silk tabby with subtle horizontal slub
        warp = np.sin(xx * 4.4) * 0.5 + 0.5
        weft = np.sin(yy * 4.2) * 0.5 + 0.5
        slub = value_noise_2d(h, w, 140, 22, seed=seed)
        return np.clip(warp * 0.34 + weft * 0.34 + slub * 0.32, 0.0, 1.0)
    elif kind == "chanderi":
        # Crisp breathable cotton-chanderi with delicate airy weave
        warp = np.sin(xx * 3.6) * 0.5 + 0.5
        weft = np.sin(yy * 3.6) * 0.5 + 0.5
        grain = value_noise_2d(h, w, 150, 150, seed=seed)
        return np.clip(warp * 0.32 + weft * 0.32 + grain * 0.36, 0.0, 1.0)
    else:  # "cotton_silk"
        warp = np.sin(xx * 3.8) * 0.5 + 0.5
        weft = np.sin(yy * 3.8) * 0.5 + 0.5
        slub = value_noise_2d(h, w, 110, 32, seed=seed)
        fine = value_noise_2d(h, w, 170, 170, seed=seed + 1)
        return np.clip(warp * 0.28 + weft * 0.28 + slub * 0.22 + fine * 0.22, 0.0, 1.0)


def save_pbr_maps(key, img, emb_mask_img, weave, rough_base=0.66, emb_rough=0.34, normal_strength=1.24, tex_size=512):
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

    h_comb = np.clip(w_small * 0.44 + e_arr * 0.56, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    rough = np.clip(rough_base * (1.0 - e_arr) + emb_rough * e_arr + (0.5 - w_small) * 0.06, 0.22, 0.92)
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))
    return albedo_file, normal_file, rough_file


def draw_floral_butti(d, ed, cx, cy, main_col, accent_col, r=8):
    # Central blossom + 4 petals + tiny stem
    d.ellipse([cx - r // 2, cy - r // 2, cx + r // 2, cy + r // 2], fill=(*accent_col, 245))
    for k in range(5):
        ang = k * (2.0 * math.pi / 5.0) - math.pi * 0.5
        px = cx + int(math.cos(ang) * r * 0.72)
        py = cy + int(math.sin(ang) * r * 0.72)
        pr = max(2, int(r * 0.44))
        d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=(*main_col, 238))
        ed.ellipse([px - pr, py - pr, px + pr, py + pr], fill=215)
    ed.ellipse([cx - r // 2, cy - r // 2, cx + r // 2, cy + r // 2], fill=245)


def draw_ornate_zari_border(d, ed, W, y0, y1, band_bg, zari_main, zari_hi, accent_col=None, scallop_top=False):
    h = max(10, y1 - y0)
    d.rectangle([0, y0, W, y1], fill=(*band_bg, 238))
    ed.rectangle([0, y0, W, y1], fill=145)
    # Crisp framing lines
    d.rectangle([0, y0, W, y0 + 3], fill=(*zari_hi, 255))
    d.rectangle([0, y0 + 5, W, y0 + 8], fill=(*zari_main, 250))
    d.rectangle([0, y1 - 8, W, y1 - 5], fill=(*zari_main, 250))
    d.rectangle([0, y1 - 3, W, y1], fill=(*zari_hi, 255))
    ed.rectangle([0, y0, W, y0 + 8], fill=228)
    ed.rectangle([0, y1 - 8, W, y1], fill=228)

    mid = (y0 + y1) // 2
    step = max(22, int(h * 0.62))
    rad = max(5, int(h * 0.24))
    for x in range(step // 2, W, step):
        pts = [(x, mid - rad), (x + rad, mid), (x, mid + rad), (x - rad, mid)]
        d.polygon(pts, fill=(*zari_main, 248), outline=(*zari_hi, 255))
        ed.polygon(pts, fill=236)
        ir = max(2, rad // 2)
        c_col = accent_col if accent_col else zari_hi
        d.ellipse([x - ir, mid - ir, x + ir, mid + ir], fill=(*c_col, 255))
        ed.ellipse([x - ir, mid - ir, x + ir, mid + ir], fill=252)
        if scallop_top:
            sy = max(0, y0 - int(h * 0.42))
            d.polygon([(x, sy), (x + rad // 2, y0), (x - rad // 2, y0)], fill=(*zari_main, 238), outline=(*zari_hi, 245))
            d.ellipse([x - 3, sy - 3, x + 3, sy + 3], fill=(*zari_hi, 250))
            ed.polygon([(x, sy), (x + rad // 2, y0), (x - rad // 2, y0)], fill=220)


def draw_yoke_placket(d, ed, cx, y0, y1, half_w, main_col, hi_col, bg_col=None):
    if bg_col:
        d.rectangle([cx - half_w, y0, cx + half_w, y1], fill=(*bg_col, 175))
    for sx in (-1, 1):
        bx = cx + sx * (half_w - 3)
        d.line([(bx, y0), (bx, y1)], fill=(*hi_col, 255), width=3)
        bx2 = cx + sx * (half_w - 9)
        d.line([(bx2, y0), (bx2, y1)], fill=(*main_col, 242), width=2)
        ed.line([(bx, y0), (bx, y1)], fill=232, width=4)
    # Bottom pointed yoke tip
    tip_h = max(14, int(half_w * 0.65))
    d.polygon([(cx - half_w, y1), (cx + half_w, y1), (cx, y1 + tip_h)], fill=(*main_col, 228), outline=(*hi_col, 255))
    ed.polygon([(cx - half_w, y1), (cx + half_w, y1), (cx, y1 + tip_h)], fill=235)
    step = max(18, int(half_w * 0.72))
    for y in range(y0 + step // 2, y1 - step // 3, step):
        draw_floral_butti(d, ed, cx, y, main_col, hi_col, r=max(6, int(half_w * 0.30)))


def make_solid_fabric_tex(key, base_rgb, weave_kind="cotton_silk", rough_base=0.66, seed=9001, size=512):
    W, H = size, size
    weave = make_textile_weave(H, W, kind=weave_kind, seed=seed)
    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 3) - 0.5
    r = base_rgb[0] + (weave - 0.5) * 14.0 + soft_var * 7.0
    g = base_rgb[1] + (weave - 0.5) * 14.0 + soft_var * 7.0
    b = base_rgb[2] + (weave - 0.5) * 13.0 + soft_var * 6.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 0)
    return save_pbr_maps(key, img, emb, weave, rough_base=rough_base, emb_rough=rough_base, normal_strength=1.06, tex_size=size)


def make_dupatta_tex(key, base_rgb, border_bg, zari_main, zari_hi, butti_col=None, seed=9501, weave_kind="georgette"):
    """Dupatta ribbon texture: u=0..1 across width (ornate borders along u=0..0.11 & u=0.89..1.0), v=0..1 length."""
    W, H = 512, 1024
    weave = make_textile_weave(H, W, kind=weave_kind, seed=seed)
    soft_var = value_noise_2d(H, W, 16, 10, seed=seed + 2) - 0.5
    r = base_rgb[0] + (weave - 0.5) * 12.0 + soft_var * 6.0
    g = base_rgb[1] + (weave - 0.5) * 12.0 + soft_var * 6.0
    b = base_rgb[2] + (weave - 0.5) * 12.0 + soft_var * 6.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    # Side borders along both long edges of dupatta
    bw = 46
    for x0, x1 in ((0, bw), (W - bw, W)):
        d.rectangle([x0, 0, x1, H], fill=(*border_bg, 238))
        d.line([(x0 + 3, 0), (x0 + 3, H)], fill=(*zari_hi, 255), width=3)
        d.line([(x1 - 3, 0), (x1 - 3, H)], fill=(*zari_hi, 255), width=3)
        ed.rectangle([x0, 0, x1, H], fill=185)
        mx = (x0 + x1) // 2
        for y in range(18, H, 32):
            d.polygon([(mx, y - 9), (mx + 10, y), (mx, y + 9), (mx - 10, y)], fill=(*zari_main, 250), outline=(*zari_hi, 255))
            ed.ellipse([mx - 10, y - 9, mx + 10, y + 9], fill=235)

    # End borders at both tips of dupatta (y near 0 and y near H)
    draw_ornate_zari_border(d, ed, W, 6, 62, border_bg, zari_main, zari_hi)
    draw_ornate_zari_border(d, ed, W, H - 62, H - 6, border_bg, zari_main, zari_hi)

    # Delicate scattered buttis in center field
    if butti_col:
        for ri in range(14):
            cy = int(85 + (ri + 0.5) * (H - 170) / 14)
            for ci in range(4):
                cx = int(74 + (ci + 0.5 + (0.35 if ri % 2 else 0.0)) * (W - 148) / 4)
                if cx < W - 64:
                    draw_floral_butti(d, ed, cx, cy, butti_col, zari_hi, r=5)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.62, emb_rough=0.34, normal_strength=1.18, tex_size=512)


# ---- DESIGN 01: PUNJABI PATIALA SUIT TEXTURES ----
def generate_01_punjabi_kameez_tex(key, mode="front", seed=9101):
    """Cream/ivory cotton-silk kameez with hot-pink/magenta floral yoke & hem border."""
    W, H = (512, 512) if mode in ("sleeve", "bodice") else (1024, 1024)
    weave = make_textile_weave(H, W, kind="cotton_silk", seed=seed)
    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 3) - 0.5
    base = (242, 232, 212)  # Warm cream ivory
    r = base[0] + (weave - 0.5) * 12.0 + soft_var * 6.0
    g = base[1] + (weave - 0.5) * 12.0 + soft_var * 6.0
    b = base[2] + (weave - 0.5) * 11.0 + soft_var * 6.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    pink_main = (206, 26, 102)
    pink_hi = (244, 110, 162)
    gold_acc = (218, 174, 86)

    if mode == "bodice":
        # Rich pink floral yoke framing front neckline (u=0.5 -> W//2, top of image y near 0)
        draw_yoke_placket(d, ed, W // 2, int(H * 0.14), int(H * 0.62), half_w=46, main_col=pink_main, hi_col=pink_hi)
        # Neckline collar embroidery halo
        for x in range(int(W * 0.30), int(W * 0.70), 18):
            draw_floral_butti(d, ed, x, int(H * 0.10), pink_main, gold_acc, r=6)
        # Scattered small pink floral buttis
        for ri in range(5):
            cy = int(H * (0.24 + ri * 0.16))
            for ci in range(8):
                cx = int((ci + 0.5) * W / 8)
                if abs(cx - W // 2) > 58:
                    draw_floral_butti(d, ed, cx, cy, pink_main, gold_acc, r=5)
    elif mode in ("front", "back"):
        # Scattered pink floral motifs + wide pink floral hem border at bottom (v=0 -> y=H)
        cols = 10 if mode == "front" else 6
        rows = 6 if mode == "front" else 4
        for ri in range(rows):
            cy = int((ri + 0.5) * H * 0.74 / rows)
            shift = (W // (cols * 2)) if (ri % 2 == 1) else 0
            for ci in range(cols):
                cx = (int((ci + 0.5) * W / cols) + shift) % W
                draw_floral_butti(d, ed, cx, cy, pink_main, gold_acc, r=8 if mode == "front" else 6)
        # Rising pink floral motifs right above hem border
        for x in range(44, W, 92):
            draw_floral_butti(d, ed, x, int(H * 0.78), pink_main, pink_hi, r=15)
        draw_ornate_zari_border(d, ed, W, int(H * 0.835), int(H * 0.978), (232, 214, 194), pink_main, pink_hi, gold_acc, scallop_top=True)
    elif mode == "sleeve":
        # Cuff is at v=1 -> y=0 in PIL!
        draw_ornate_zari_border(d, ed, W, int(H * 0.02), int(H * 0.22), (232, 214, 194), pink_main, pink_hi, gold_acc)
        for ri in range(4):
            cy = int(H * (0.34 + ri * 0.16))
            for ci in range(6):
                cx = int((ci + 0.5) * W / 6)
                draw_floral_butti(d, ed, cx, cy, pink_main, gold_acc, r=4)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.68, emb_rough=0.44, normal_strength=1.22, tex_size=512)


# ---- DESIGN 02: CHURIDAR SUIT TEXTURES (Deep Peacock Teal + Antique Gold) ----
def generate_02_teal_kameez_tex(key, mode="front", seed=9201):
    W, H = (512, 512) if mode in ("sleeve", "bodice") else (1024, 1024)
    weave = make_textile_weave(H, W, kind="silk", seed=seed)
    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 3) - 0.5
    base = (16, 98, 114)  # Deep peacock teal
    r = base[0] + (weave - 0.5) * 10.0 + soft_var * 6.0
    g = base[1] + (weave - 0.5) * 13.0 + soft_var * 7.0
    b = base[2] + (weave - 0.5) * 14.0 + soft_var * 8.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    gold_main = (206, 166, 78)
    gold_hi = (242, 214, 128)
    teal_dk = (12, 68, 82)

    if mode == "bodice":
        draw_yoke_placket(d, ed, W // 2, int(H * 0.12), int(H * 0.62), half_w=42, main_col=gold_main, hi_col=gold_hi)
        for x in range(int(W * 0.30), int(W * 0.70), 16):
            d.ellipse([x - 4, int(H * 0.08), x + 4, int(H * 0.08) + 8], fill=(*gold_hi, 245))
            ed.ellipse([x - 4, int(H * 0.08), x + 4, int(H * 0.08) + 8], fill=235)
        for ri in range(5):
            cy = int(H * (0.24 + ri * 0.16))
            for ci in range(8):
                cx = int((ci + 0.5) * W / 8)
                if abs(cx - W // 2) > 54:
                    draw_floral_butti(d, ed, cx, cy, gold_main, gold_hi, r=4)
    elif mode in ("front", "back"):
        for ri in range(9):
            cy = int((ri + 0.5) * H * 0.76 / 9)
            shift = 48 if (ri % 2 == 1) else 0
            for ci in range(10):
                cx = (int((ci + 0.5) * W / 10) + shift) % W
                draw_floral_butti(d, ed, cx, cy, gold_main, gold_hi, r=6)
        if mode == "front":
            for x in range(44, W, 88):
                draw_floral_butti(d, ed, x, int(H * 0.80), gold_main, gold_hi, r=14)
        draw_ornate_zari_border(d, ed, W, int(H * 0.855), int(H * 0.980), teal_dk, gold_main, gold_hi, scallop_top=True)
    elif mode == "sleeve":
        draw_ornate_zari_border(d, ed, W, int(H * 0.02), int(H * 0.22), teal_dk, gold_main, gold_hi)
        for ri in range(4):
            cy = int(H * (0.34 + ri * 0.16))
            for ci in range(6):
                cx = int((ci + 0.5) * W / 6)
                draw_floral_butti(d, ed, cx, cy, gold_main, gold_hi, r=4)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.56, emb_rough=0.28, normal_strength=1.24, tex_size=512)


# ---- DESIGN 03: PALAZZO SUIT TEXTURES (Cream Pastel Pink & Sage Floral Print) ----
def generate_03_palazzo_floral_tex(key, mode="kameez", seed=9301):
    """Cream/ivory cotton-chanderi with romantic pastel pink rose & sage-green botanical print."""
    W, H = (512, 512) if mode in ("sleeve", "palazzo_leg") else (1024, 1024)
    weave = make_textile_weave(H, W, kind="chanderi", seed=seed)
    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 3) - 0.5
    base = (242, 236, 224)  # Soft cream-ivory
    r = base[0] + (weave - 0.5) * 11.0 + soft_var * 6.0
    g = base[1] + (weave - 0.5) * 11.0 + soft_var * 6.0
    b = base[2] + (weave - 0.5) * 10.0 + soft_var * 5.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    rose_dk = (214, 122, 134)
    rose_lt = (238, 168, 176)
    leaf_dk = (114, 142, 106)
    leaf_lt = (152, 176, 138)
    peach = (232, 186, 152)

    if mode in ("kameez", "sleeve", "dupatta"):
        rng = np.random.default_rng(seed + 17)
        n_clusters = 28 if mode == "sleeve" else (58 if mode == "dupatta" else 76)
        for i in range(n_clusters):
            cx = int(rng.integers(0, W))
            cy = int(rng.integers(0, H))
            sc = float(rng.uniform(0.75, 1.32)) * (0.68 if mode == "sleeve" else 1.0)
            fcol = rose_dk if (i % 3 == 0) else (rose_lt if (i % 3 == 1) else peach)
            for ox in (-W, 0, W):
                for oy in (-H, 0, H):
                    fx, fy = cx + ox, cy + oy
                    if fx < -70 or fx > W + 70 or fy < -70 or fy > H + 70:
                        continue
                    for li in range(5):
                        ang = li * 1.25 + (i % 7) * 0.4
                        lx = fx + int(math.cos(ang) * 24 * sc)
                        ly = fy + int(math.sin(ang) * 24 * sc)
                        d.line([(fx, fy), (lx, ly)], fill=(*leaf_dk, 200), width=2)
                        d.ellipse([lx - int(8 * sc), ly - int(4.5 * sc), lx + int(8 * sc), ly + int(4.5 * sc)],
                                  fill=(*(leaf_dk if li % 2 == 0 else leaf_lt), 220))
                    for pi in range(6):
                        ang = pi * (math.pi / 3.0) + (i % 5) * 0.2
                        px = fx + int(math.cos(ang) * 10 * sc)
                        py = fy + int(math.sin(ang) * 10 * sc)
                        pr = max(4, int(9 * sc))
                        d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=(*fcol, 232))
                        ed.ellipse([px - pr, py - pr, px + pr, py + pr], fill=90)
                    cr = max(3, int(5 * sc))
                    d.ellipse([fx - cr, fy - cr, fx + cr, fy + cr], fill=(224, 186, 118, 245))
        # Subtle delicate pastel hem border
        if mode == "kameez":
            draw_ornate_zari_border(d, ed, W, int(H * 0.91), int(H * 0.982), (236, 228, 214), rose_dk, leaf_dk, peach)
        elif mode == "sleeve":
            draw_ornate_zari_border(d, ed, W, int(H * 0.02), int(H * 0.16), (236, 228, 214), rose_dk, leaf_dk, peach)
    elif mode == "palazzo_leg":
        # Clean cream palazzo leg with delicate matching floral border right at the floor hem (v=0 -> y=H)
        draw_ornate_zari_border(d, ed, W, int(H * 0.905), int(H * 0.985), (236, 228, 214), rose_dk, leaf_dk, peach, scallop_top=True)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.72, emb_rough=0.58, normal_strength=1.08, tex_size=512)


# ---- DESIGN 04: SHARARA SUIT TEXTURES (Soft Lavender + Silver-Champagne Sequins) ----
def generate_04_lavender_tex(key, mode="front", seed=9401):
    W, H = (512, 512) if mode in ("sleeve", "bodice") else (1024, 1024)
    weave = make_textile_weave(H, W, kind="georgette", seed=seed)
    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 3) - 0.5
    base = (168, 146, 198)  # Soft pastel lavender-lilac
    r = base[0] + (weave - 0.5) * 13.0 + soft_var * 7.0
    g = base[1] + (weave - 0.5) * 13.0 + soft_var * 7.0
    b = base[2] + (weave - 0.5) * 14.0 + soft_var * 7.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    silv_main = (224, 218, 228)
    silv_hi = (248, 245, 252)
    champ = (228, 214, 186)
    lav_dk = (128, 106, 162)

    if mode == "bodice":
        draw_yoke_placket(d, ed, W // 2, int(H * 0.12), int(H * 0.64), half_w=44, main_col=silv_main, hi_col=silv_hi, bg_col=lav_dk)
        for ri in range(8):
            cy = int((ri + 0.5) * H / 8)
            for ci in range(10):
                cx = int((ci + 0.5 + (0.5 if ri % 2 else 0.0)) * W / 10) % W
                d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=(*silv_hi, 238))
                ed.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=240)
    elif mode in ("front", "back"):
        for ri in range(12):
            cy = int((ri + 0.5) * H * 0.78 / 12)
            for ci in range(14):
                cx = int((ci + 0.5 + (0.5 if ri % 2 else 0.0)) * W / 14) % W
                draw_floral_butti(d, ed, cx, cy, silv_main, champ, r=5)
        draw_ornate_zari_border(d, ed, W, int(H * 0.82), int(H * 0.980), lav_dk, silv_main, silv_hi, champ, scallop_top=True)
    elif mode == "sharara_lo":
        # Dramatic tall vertical silver floral embroidery spires + wide silver hem border!
        for ri in range(10):
            cy = int((ri + 0.5) * H * 0.74 / 10)
            for ci in range(12):
                cx = int((ci + 0.5 + (0.5 if ri % 2 else 0.0)) * W / 12) % W
                draw_floral_butti(d, ed, cx, cy, silv_main, champ, r=7)
        for x in range(42, W, 84):
            draw_floral_butti(d, ed, x, int(H * 0.78), silv_main, silv_hi, r=16)
        draw_ornate_zari_border(d, ed, W, int(H * 0.835), int(H * 0.985), lav_dk, silv_main, silv_hi, champ, scallop_top=True)
        # Top gathered silver band at knee/mid-thigh join (v=1 -> y=0)
        draw_ornate_zari_border(d, ed, W, int(H * 0.01), int(H * 0.095), lav_dk, silv_main, silv_hi, champ)
    elif mode == "sleeve":
        draw_ornate_zari_border(d, ed, W, int(H * 0.02), int(H * 0.22), lav_dk, silv_main, silv_hi, champ)
        for ri in range(5):
            cy = int(H * (0.30 + ri * 0.15))
            for ci in range(7):
                cx = int((ci + 0.5) * W / 7)
                d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=(*silv_hi, 232))
                ed.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=230)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.58, emb_rough=0.24, normal_strength=1.28, tex_size=512)


# ---- DESIGN 05: GHARARA SUIT TEXTURES (Deep Maroon/Burgundy + Antique Gold) ----
def generate_05_maroon_tex(key, mode="front", seed=9501):
    W, H = (512, 512) if mode in ("sleeve", "bodice") else (1024, 1024)
    weave = make_textile_weave(H, W, kind="silk", seed=seed)
    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 3) - 0.5
    base = (116, 22, 34)  # Deep royal maroon/burgundy
    r = base[0] + (weave - 0.5) * 13.0 + soft_var * 7.0
    g = base[1] + (weave - 0.5) * 8.0 + soft_var * 4.0
    b = base[2] + (weave - 0.5) * 9.0 + soft_var * 5.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    gold_main = (212, 168, 76)
    gold_hi = (248, 220, 134)
    mar_dk = (74, 12, 22)

    if mode == "bodice":
        draw_yoke_placket(d, ed, W // 2, int(H * 0.12), int(H * 0.62), half_w=42, main_col=gold_main, hi_col=gold_hi)
        for ri in range(5):
            cy = int(H * (0.24 + ri * 0.16))
            for ci in range(8):
                cx = int((ci + 0.5) * W / 8)
                if abs(cx - W // 2) > 54:
                    draw_floral_butti(d, ed, cx, cy, gold_main, gold_hi, r=5)
    elif mode in ("front", "back"):
        for ri in range(7):
            cy = int((ri + 0.5) * H * 0.72 / 7)
            shift = 50 if (ri % 2 == 1) else 0
            for ci in range(9):
                cx = (int((ci + 0.5) * W / 9) + shift) % W
                draw_floral_butti(d, ed, cx, cy, gold_main, gold_hi, r=7)
        for x in range(44, W, 86):
            draw_floral_butti(d, ed, x, int(H * 0.77), gold_main, gold_hi, r=16)
        draw_ornate_zari_border(d, ed, W, int(H * 0.83), int(H * 0.980), mar_dk, gold_main, gold_hi, scallop_top=True)
    elif mode == "gharara_lo":
        # Rich gold buttis + wide ornate gold bridal-style gharara hem border!
        for ri in range(8):
            cy = int((ri + 0.5) * H * 0.72 / 8)
            shift = 42 if (ri % 2 == 1) else 0
            for ci in range(11):
                cx = (int((ci + 0.5) * W / 11) + shift) % W
                draw_floral_butti(d, ed, cx, cy, gold_main, gold_hi, r=7)
        for x in range(40, W, 78):
            draw_floral_butti(d, ed, x, int(H * 0.77), gold_main, gold_hi, r=17)
        draw_ornate_zari_border(d, ed, W, int(H * 0.83), int(H * 0.985), mar_dk, gold_main, gold_hi, scallop_top=True)
    elif mode == "sleeve":
        draw_ornate_zari_border(d, ed, W, int(H * 0.02), int(H * 0.24), mar_dk, gold_main, gold_hi)
        for ri in range(4):
            cy = int(H * (0.34 + ri * 0.16))
            for ci in range(6):
                cx = int((ci + 0.5) * W / 6)
                draw_floral_butti(d, ed, cx, cy, gold_main, gold_hi, r=4)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.52, emb_rough=0.26, normal_strength=1.28, tex_size=512)


# ---- DESIGN 06: DHOTI-SALWAR SUIT TEXTURES (Mustard Yellow/Ochre + Antique Gold) ----
def generate_06_mustard_tex(key, mode="front", seed=9601):
    W, H = (512, 512) if mode in ("sleeve", "bodice") else (1024, 1024)
    weave = make_textile_weave(H, W, kind="cotton_silk", seed=seed)
    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 3) - 0.5
    base = (218, 162, 34)  # Rich festive mustard yellow / ochre
    r = base[0] + (weave - 0.5) * 14.0 + soft_var * 8.0
    g = base[1] + (weave - 0.5) * 12.0 + soft_var * 7.0
    b = base[2] + (weave - 0.5) * 8.0 + soft_var * 5.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    gold_main = (232, 198, 110)
    gold_hi = (252, 234, 168)
    ochre_dk = (162, 114, 18)

    if mode == "bodice":
        draw_yoke_placket(d, ed, W // 2, int(H * 0.12), int(H * 0.64), half_w=42, main_col=gold_main, hi_col=gold_hi, bg_col=ochre_dk)
        for ri in range(6):
            cy = int(H * (0.20 + ri * 0.14))
            for ci in range(8):
                cx = int((ci + 0.5) * W / 8)
                if abs(cx - W // 2) > 54:
                    d.ellipse([cx - 2, cy - 2, cx + 2, cy + 2], fill=(*gold_hi, 220))
                    ed.ellipse([cx - 2, cy - 2, cx + 2, cy + 2], fill=195)
    elif mode == "front":
        for ri in range(8):
            cy = int((ri + 0.5) * H * 0.78 / 8)
            for ci in range(10):
                cx = int((ci + 0.5 + (0.5 if ri % 2 else 0.0)) * W / 10) % W
                d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=(*gold_hi, 224))
                ed.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=195)
        draw_ornate_zari_border(d, ed, W, int(H * 0.875), int(H * 0.980), ochre_dk, gold_main, gold_hi, scallop_top=False)
    elif mode == "back":
        # Clean mustard back with subtle hem border matching reference
        draw_ornate_zari_border(d, ed, W, int(H * 0.915), int(H * 0.980), ochre_dk, gold_main, gold_hi)
    elif mode == "sleeve":
        draw_ornate_zari_border(d, ed, W, int(H * 0.02), int(H * 0.22), ochre_dk, gold_main, gold_hi)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.60, emb_rough=0.30, normal_strength=1.18, tex_size=512)


# ============================================================
# GENERATE ALL BATCH 09 PBR TEXTURE SETS
# ============================================================
# 09-01 Punjabi Patiala Suit
TEX_01_BODICE = generate_01_punjabi_kameez_tex("salwar09_01_bodice", "bodice", seed=9101)
TEX_01_FRONT = generate_01_punjabi_kameez_tex("salwar09_01_front", "front", seed=9102)
TEX_01_BACK = generate_01_punjabi_kameez_tex("salwar09_01_back", "back", seed=9103)
TEX_01_SLEEVE = generate_01_punjabi_kameez_tex("salwar09_01_sleeve", "sleeve", seed=9104)
TEX_01_PATIALA = make_solid_fabric_tex("salwar09_01_patiala", (206, 18, 98), "cotton_silk", rough_base=0.58, seed=9105)
TEX_01_DUP = make_dupatta_tex("salwar09_01_dup", (212, 22, 102), (166, 14, 78), (232, 192, 110), (252, 232, 170), butti_col=(244, 152, 194), seed=9106)

# 09-02 Churidar Suit
TEX_02_BODICE = generate_02_teal_kameez_tex("salwar09_02_bodice", "bodice", seed=9201)
TEX_02_FRONT = generate_02_teal_kameez_tex("salwar09_02_front", "front", seed=9202)
TEX_02_BACK = generate_02_teal_kameez_tex("salwar09_02_back", "back", seed=9203)
TEX_02_SLEEVE = generate_02_teal_kameez_tex("salwar09_02_sleeve", "sleeve", seed=9204)
TEX_02_CHURIDAR = make_solid_fabric_tex("salwar09_02_churidar", (14, 92, 108), "cotton_silk", rough_base=0.62, seed=9205)
TEX_02_DUP = make_dupatta_tex("salwar09_02_dup", (16, 98, 114), (10, 66, 78), (210, 170, 82), (246, 220, 134), butti_col=(214, 176, 88), seed=9206)

# 09-03 Palazzo Suit
TEX_03_KAMEEZ = generate_03_palazzo_floral_tex("salwar09_03_kameez", "kameez", seed=9301)
TEX_03_SLEEVE = generate_03_palazzo_floral_tex("salwar09_03_sleeve", "sleeve", seed=9302)
TEX_03_PALAZZO = generate_03_palazzo_floral_tex("salwar09_03_palazzo", "palazzo_leg", seed=9303)
TEX_03_PALAZZO_WAIST = make_solid_fabric_tex("salwar09_03_pwaist", (242, 236, 224), "chanderi", rough_base=0.72, seed=9304)
TEX_03_DUP = generate_03_palazzo_floral_tex("salwar09_03_dup", "dupatta", seed=9305)

# 09-04 Sharara Suit
TEX_04_BODICE = generate_04_lavender_tex("salwar09_04_bodice", "bodice", seed=9401)
TEX_04_FRONT = generate_04_lavender_tex("salwar09_04_front", "front", seed=9402)
TEX_04_SLEEVE = generate_04_lavender_tex("salwar09_04_sleeve", "sleeve", seed=9403)
TEX_04_SHARARA_UP = make_solid_fabric_tex("salwar09_04_sh_up", (168, 146, 198), "georgette", rough_base=0.60, seed=9404)
TEX_04_SHARARA_LO = generate_04_lavender_tex("salwar09_04_sh_lo", "sharara_lo", seed=9405)
TEX_04_DUP = make_dupatta_tex("salwar09_04_dup", (174, 152, 204), (132, 110, 166), (228, 222, 234), (250, 248, 255), butti_col=(236, 230, 242), seed=9406)

# 09-05 Gharara Suit
TEX_05_BODICE = generate_05_maroon_tex("salwar09_05_bodice", "bodice", seed=9501)
TEX_05_FRONT = generate_05_maroon_tex("salwar09_05_front", "front", seed=9502)
TEX_05_SLEEVE = generate_05_maroon_tex("salwar09_05_sleeve", "sleeve", seed=9503)
TEX_05_GHARARA_UP = make_solid_fabric_tex("salwar09_05_gh_up", (116, 22, 34), "silk", rough_base=0.54, seed=9504)
TEX_05_GHARARA_LO = generate_05_maroon_tex("salwar09_05_gh_lo", "gharara_lo", seed=9505)
TEX_05_DUP = make_dupatta_tex("salwar09_05_dup", (118, 24, 36), (76, 14, 24), (216, 174, 80), (248, 222, 138), butti_col=(222, 180, 86), seed=9506)

# 09-06 Dhoti-Salwar Suit
TEX_06_BODICE = generate_06_mustard_tex("salwar09_06_bodice", "bodice", seed=9601)
TEX_06_FRONT = generate_06_mustard_tex("salwar09_06_front", "front", seed=9602)
TEX_06_BACK = generate_06_mustard_tex("salwar09_06_back", "back", seed=9603)
TEX_06_SLEEVE = generate_06_mustard_tex("salwar09_06_sleeve", "sleeve", seed=9604)
TEX_06_DHOTI = make_solid_fabric_tex("salwar09_06_dhoti", (218, 162, 34), "cotton_silk", rough_base=0.58, seed=9605)
TEX_06_DUP = make_dupatta_tex("salwar09_06_dup", (222, 166, 38), (166, 118, 20), (234, 200, 112), (252, 236, 172), butti_col=(244, 214, 128), seed=9606)


def load_packed_image(filename, colorspace="sRGB"):
    path = os.path.join(TMP_TEX, filename)
    img = bpy.data.images.load(path, check_existing=True)
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    img.pack()
    return img


def make_salwar_mat(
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


# Shared metallic zari trim materials
MAT_GOLD_ZARI = make_salwar_mat("Mat_Salwar09_GoldZari", (0.86, 0.68, 0.28), roughness=0.30, metallic=0.82, sheen=0.20)
MAT_SILVER_ZARI = make_salwar_mat("Mat_Salwar09_SilverZari", (0.88, 0.86, 0.92), roughness=0.28, metallic=0.84, sheen=0.22)

# 09-01 Punjabi Patiala Suit Materials
MAT_01_BODICE = make_salwar_mat("Mat_Salwar09_01_CreamBodice", roughness=0.68, sheen=0.26, tex_tuple=TEX_01_BODICE, normal_strength=0.62)
MAT_01_FRONT = make_salwar_mat("Mat_Salwar09_01_CreamFront", roughness=0.68, sheen=0.26, tex_tuple=TEX_01_FRONT, normal_strength=0.62)
MAT_01_BACK = make_salwar_mat("Mat_Salwar09_01_CreamBack", roughness=0.68, sheen=0.26, tex_tuple=TEX_01_BACK, normal_strength=0.60)
MAT_01_SLEEVE = make_salwar_mat("Mat_Salwar09_01_CreamSleeve", roughness=0.68, sheen=0.26, tex_tuple=TEX_01_SLEEVE, normal_strength=0.60)
MAT_01_PATIALA = make_salwar_mat("Mat_Salwar09_01_PinkPatiala", roughness=0.56, sheen=0.42, tex_tuple=TEX_01_PATIALA, uv_scale=(2.4, 2.4), normal_strength=0.52)
MAT_01_DUP = make_salwar_mat("Mat_Salwar09_01_PinkDupatta", roughness=0.56, sheen=0.52, alpha=0.86, tex_tuple=TEX_01_DUP, normal_strength=0.50)

# 09-02 Churidar Suit Materials
MAT_02_BODICE = make_salwar_mat("Mat_Salwar09_02_TealBodice", roughness=0.56, sheen=0.46, tex_tuple=TEX_02_BODICE, normal_strength=0.64)
MAT_02_FRONT = make_salwar_mat("Mat_Salwar09_02_TealFront", roughness=0.56, sheen=0.46, tex_tuple=TEX_02_FRONT, normal_strength=0.64)
MAT_02_BACK = make_salwar_mat("Mat_Salwar09_02_TealBack", roughness=0.56, sheen=0.46, tex_tuple=TEX_02_BACK, normal_strength=0.60)
MAT_02_SLEEVE = make_salwar_mat("Mat_Salwar09_02_TealSleeve", roughness=0.56, sheen=0.46, tex_tuple=TEX_02_SLEEVE, normal_strength=0.62)
MAT_02_CHURIDAR = make_salwar_mat("Mat_Salwar09_02_TealChuridar", roughness=0.62, sheen=0.34, tex_tuple=TEX_02_CHURIDAR, uv_scale=(2.0, 3.0), normal_strength=0.50)
MAT_02_DUP = make_salwar_mat("Mat_Salwar09_02_TealDupatta", roughness=0.54, sheen=0.56, alpha=0.76, tex_tuple=TEX_02_DUP, normal_strength=0.52)

# 09-03 Palazzo Suit Materials
MAT_03_KAMEEZ = make_salwar_mat("Mat_Salwar09_03_FloralKameez", roughness=0.72, sheen=0.22, tex_tuple=TEX_03_KAMEEZ, normal_strength=0.52)
MAT_03_SLEEVE = make_salwar_mat("Mat_Salwar09_03_FloralSleeve", roughness=0.72, sheen=0.22, tex_tuple=TEX_03_SLEEVE, normal_strength=0.50)
MAT_03_PALAZZO = make_salwar_mat("Mat_Salwar09_03_CreamPalazzo", roughness=0.72, sheen=0.24, tex_tuple=TEX_03_PALAZZO, normal_strength=0.50)
MAT_03_PALAZZO_W = make_salwar_mat("Mat_Salwar09_03_CreamPalazzoW", roughness=0.72, sheen=0.24, tex_tuple=TEX_03_PALAZZO_WAIST, uv_scale=(2.0, 2.0), normal_strength=0.46)
MAT_03_DUP = make_salwar_mat("Mat_Salwar09_03_FloralDupatta", roughness=0.66, sheen=0.34, alpha=0.84, tex_tuple=TEX_03_DUP, uv_scale=(1.0, 1.8), normal_strength=0.48)

# 09-04 Sharara Suit Materials
MAT_04_BODICE = make_salwar_mat("Mat_Salwar09_04_LavBodice", roughness=0.58, sheen=0.48, tex_tuple=TEX_04_BODICE, normal_strength=0.66)
MAT_04_FRONT = make_salwar_mat("Mat_Salwar09_04_LavFront", roughness=0.58, sheen=0.48, tex_tuple=TEX_04_FRONT, normal_strength=0.66)
MAT_04_SLEEVE = make_salwar_mat("Mat_Salwar09_04_LavSleeve", roughness=0.58, sheen=0.48, tex_tuple=TEX_04_SLEEVE, normal_strength=0.64)
MAT_04_SH_UP = make_salwar_mat("Mat_Salwar09_04_LavShararaUp", roughness=0.60, sheen=0.44, tex_tuple=TEX_04_SHARARA_UP, uv_scale=(2.0, 2.0), normal_strength=0.50)
MAT_04_SH_LO = make_salwar_mat("Mat_Salwar09_04_LavShararaLo", roughness=0.56, sheen=0.50, tex_tuple=TEX_04_SHARARA_LO, normal_strength=0.66)
MAT_04_DUP = make_salwar_mat("Mat_Salwar09_04_LavDupatta", roughness=0.52, sheen=0.60, alpha=0.72, tex_tuple=TEX_04_DUP, normal_strength=0.54)

# 09-05 Gharara Suit Materials
MAT_05_BODICE = make_salwar_mat("Mat_Salwar09_05_MaroonBodice", roughness=0.52, sheen=0.52, tex_tuple=TEX_05_BODICE, normal_strength=0.66)
MAT_05_FRONT = make_salwar_mat("Mat_Salwar09_05_MaroonFront", roughness=0.52, sheen=0.52, tex_tuple=TEX_05_FRONT, normal_strength=0.66)
MAT_05_SLEEVE = make_salwar_mat("Mat_Salwar09_05_MaroonSleeve", roughness=0.52, sheen=0.52, tex_tuple=TEX_05_SLEEVE, normal_strength=0.64)
MAT_05_GH_UP = make_salwar_mat("Mat_Salwar09_05_MaroonGhararaUp", roughness=0.54, sheen=0.46, tex_tuple=TEX_05_GHARARA_UP, uv_scale=(2.0, 2.0), normal_strength=0.52)
MAT_05_GH_LO = make_salwar_mat("Mat_Salwar09_05_MaroonGhararaLo", roughness=0.52, sheen=0.52, tex_tuple=TEX_05_GHARARA_LO, normal_strength=0.66)
MAT_05_DUP = make_salwar_mat("Mat_Salwar09_05_MaroonDupatta", roughness=0.50, sheen=0.58, alpha=0.74, tex_tuple=TEX_05_DUP, normal_strength=0.54)

# 09-06 Dhoti-Salwar Suit Materials
MAT_06_BODICE = make_salwar_mat("Mat_Salwar09_06_MustardBodice", roughness=0.60, sheen=0.40, tex_tuple=TEX_06_BODICE, normal_strength=0.60)
MAT_06_FRONT = make_salwar_mat("Mat_Salwar09_06_MustardFront", roughness=0.60, sheen=0.40, tex_tuple=TEX_06_FRONT, normal_strength=0.60)
MAT_06_BACK = make_salwar_mat("Mat_Salwar09_06_MustardBack", roughness=0.60, sheen=0.40, tex_tuple=TEX_06_BACK, normal_strength=0.56)
MAT_06_SLEEVE = make_salwar_mat("Mat_Salwar09_06_MustardSleeve", roughness=0.60, sheen=0.40, tex_tuple=TEX_06_SLEEVE, normal_strength=0.58)
MAT_06_DHOTI = make_salwar_mat("Mat_Salwar09_06_MustardDhoti", roughness=0.58, sheen=0.42, tex_tuple=TEX_06_DHOTI, uv_scale=(2.2, 2.2), normal_strength=0.52)
MAT_06_DUP = make_salwar_mat("Mat_Salwar09_06_MustardDupatta", roughness=0.56, sheen=0.50, alpha=0.80, tex_tuple=TEX_06_DUP, normal_strength=0.52)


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


def create_open_arc_panel(name, sections, ang_start, ang_end, mat, cols=36, subdiv=1, sculpt_fn=None):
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


def create_surface_sheet(name, grid_pts, mat, subdiv=1):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    nr = len(grid_pts)
    nc = len(grid_pts[0])
    vgrid = [[bm.verts.new(pt) for pt in row] for row in grid_pts]
    for r in range(nr - 1):
        v0 = 1.0 - r / max(1, nr - 1)
        v1 = 1.0 - (r + 1) / max(1, nr - 1)
        for c in range(nc - 1):
            u0 = c / max(1, nc - 1)
            u1 = (c + 1) / max(1, nc - 1)
            f = bm.faces.new((vgrid[r][c], vgrid[r][c + 1], vgrid[r + 1][c + 1], vgrid[r + 1][c]))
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


def create_draped_dupatta_ribbon(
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

        tail_relax = 1.0 + 0.36 * smoothstep(0.50, 1.0, v_frac)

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


def create_tassel_bell(name, top_pt, bell_len, bell_rad, mat, cord_len=0.06):
    pts = [
        ((top_pt[0], top_pt[1], top_pt[2]), 0.0022, 0.0022),
        ((top_pt[0], top_pt[1], top_pt[2] - cord_len * 0.5), 0.0020, 0.0020),
        ((top_pt[0], top_pt[1], top_pt[2] - cord_len), 0.0034, 0.0034),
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


# ---- TAILORED SKINNING WEIGHT FUNCTIONS FOR SALWAR & SUIT SILHOUETTES ----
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
        if z > 1.23 and x < 0.184:
            t = smoothstep(0.118, 0.184, x)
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


def kameez_lower_weights(co, phys_scale=0.34, z_start=0.90):
    x, y, z = co.x, co.y, co.z
    if z >= z_start:
        return torso_weights(co)
    w_left = smoothstep(-0.045, 0.045, x)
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

    phys_t = smoothstep(z_start, 0.34, z) * phys_scale
    if z > 0.72:
        t = smoothstep(z_start, 0.72, z) * 0.74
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
    else:
        leg_share = 0.82 * (1.0 - phys_t)
        hips_share = 0.18 * (1.0 - phys_t)
        return {
            "Hips": hips_share,
            "Thigh_L": leg_share * w_left,
            "Thigh_R": leg_share * w_right,
            "Skirt_Front": phys_t * w_front,
            "Skirt_Back": phys_t * w_back,
            "Skirt_L": phys_t * w_l,
            "Skirt_R": phys_t * w_r,
        }


def trouser_leg_weights(side):
    """Crisp anatomical leg weights for fitted churidar & upper gharara."""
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
    """Independent left/right leg weights blended with soft Skirt_* cloth physics for Patiala, Palazzo, Sharara, Gharara, Dhoti!"""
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


def side_dupatta_weights(co, trail_strength=0.86):
    if co.z < 1.24:
        t = smoothstep(1.24, 0.62, co.z)
        if co.y > 0.04:
            return {"Chest": 1.0 - t * trail_strength, "Pallu_Trail": t * trail_strength}
        else:
            return {"Chest": 1.0 - t * 0.42, "Pallu_Trail": t * 0.24, "Skirt_L": t * 0.18}
    return torso_weights(co)


def punjabi_neck_dupatta_weights(co, trail_strength=0.82):
    """Punjabi two-shoulder neck-drape dupatta: collarbone sits on Chest, back tails swing on Pallu_Trail + Skirt_L/R."""
    if co.y > 0.04 and co.z < 1.26:
        t = smoothstep(1.26, 0.56, co.z)
        side_bone = "Skirt_L" if co.x >= 0 else "Skirt_R"
        return {
            "Chest": 1.0 - t * trail_strength,
            "Pallu_Trail": t * trail_strength * 0.76,
            side_bone: t * trail_strength * 0.24,
        }
    return torso_weights(co)


# ============================================================
# 3. SHARED KAMEEZ, SLEEVE & DUPATTA COMPONENT BUILDERS
# ============================================================
def make_kameez_bodice_sculpt(front_dip=0.088, back_dip=0.082, square_neck=False):
    def _sculpt(x, y, z, ca, sa):
        if sa < -0.08:
            for sx in (1.0, -1.0):
                dx = (x - sx * 0.064) / 0.068
                dz = (z - 1.195) / 0.072
                d2 = dx * dx + dz * dz
                if d2 < 1.0:
                    y -= ((1.0 - d2) ** 1.85) * 0.042
        if z > 1.200:
            t_top = smoothstep(1.200, 1.348, z)
            if sa > 0.16 and abs(x) < 0.102:
                w_b = smoothstep(0.102, 0.010, abs(x)) * smoothstep(0.16, 0.60, sa)
                z -= back_dip * w_b * t_top
            elif sa < -0.10 and abs(x) < 0.106:
                if square_neck:
                    # Crisp square neckline for Palazzo Suit (09-03)
                    w_sq = smoothstep(0.098, 0.068, abs(x)) * smoothstep(-0.14, -0.44, sa)
                    z -= (front_dip + 0.022) * w_sq * t_top
                else:
                    w_f = smoothstep(0.106, 0.008, abs(x)) * smoothstep(-0.10, -0.52, sa)
                    z -= (front_dip + 0.026) * w_f * t_top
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


def build_straight_kameez(
    name,
    bodice_mat,
    front_mat,
    back_mat,
    sleeve_mat,
    hem_z=0.560,
    slit_top_z=0.820,
    hem_rx=0.206,
    hem_ry=0.156,
    front_dip=0.088,
    back_dip=0.095,
    square_neck=False,
    phys_scale=0.34,
    back_dori=False,
):
    """Modular kameez: upper bodice + separate 3/4 sleeves + separate front & back slit panels."""
    parts = []
    parts.extend(build_3q_sleeves(name, sleeve_mat))

    # Upper torso (slit_top_z -> shoulders 1.348)
    upper_sec = [
        (slit_top_z, 0.0,  0.004, 0.184, 0.130, 0.024, 0.012),
        (0.920,      0.0,  0.001, 0.165, 0.114, 0.016, 0.010),
        (1.020,      0.0, -0.003, 0.145, 0.099, 0.007, 0.010),
        (1.110,      0.0, -0.005, 0.148, 0.101, 0.005, 0.012),
        (1.195,      0.0, -0.007, 0.156, 0.108, 0.005, 0.015),
        (1.268,      0.0, -0.004, 0.155, 0.097, 0.004, 0.010),
        (1.324,      0.0, -0.001, 0.140, 0.080, 0.003, 0.005),
        (1.348,      0.0,  0.001, 0.114, 0.067, 0.003, 0.003),
    ]
    upper = create_loft_mesh(
        f"{name}_upper", upper_sec, bodice_mat, segs=60, subdiv=1,
        sculpt_fn=make_kameez_bodice_sculpt(front_dip=front_dip, back_dip=back_dip, square_neck=square_neck),
    )
    assign_weights(upper, lambda co: kameez_lower_weights(co, 0.18, z_start=0.92))
    parts.append(upper)

    # Optional back tie-up dori & gold tassels (for Design 09-06 Dhoti-Salwar Suit)
    if back_dori:
        dori_z = 1.292
        dori_y = 0.088
        dori_pts = [
            ((-0.072, dori_y - 0.008, dori_z + 0.004), 0.0024, 0.0024),
            ((-0.036, dori_y + 0.000, dori_z + 0.001), 0.0022, 0.0022),
            (( 0.000, dori_y + 0.004, dori_z),         0.0032, 0.0032),
            (( 0.036, dori_y + 0.000, dori_z + 0.001), 0.0022, 0.0022),
            (( 0.072, dori_y - 0.008, dori_z + 0.004), 0.0024, 0.0024),
        ]
        dori = create_tube_along_points(f"{name}_back_dori", dori_pts, MAT_GOLD_ZARI, segs=8, cap_start=True, cap_end=True, subdiv=0)
        assign_weights(dori, torso_weights)
        parts.append(dori)
        for ti, (tx, clen) in enumerate(((-0.011, 0.082), (0.011, 0.098))):
            tas = create_tassel_bell(f"{name}_back_tassel_{ti}", (tx, dori_y + 0.008, dori_z), 0.020, 0.0085, MAT_GOLD_ZARI, cord_len=clen)
            assign_weights(tas, torso_weights)
            parts.append(tas)

    # Lower Front & Back Panels with REAL 3D SIDE SLITS (hem_z -> slit_top_z + 0.006 overlap)
    n_steps = 5
    lower_sec = []
    for i in range(n_steps):
        t = i / float(n_steps - 1)  # 0 = hem, 1 = slit top
        z = hem_z + t * (slit_top_z + 0.006 - hem_z)
        rx = hem_rx * (1.0 - t) + 0.184 * t
        ry = hem_ry * (1.0 - t) + 0.130 * t
        lower_sec.append((z, 0.0, 0.005, rx, ry, 0.024, 0.014))

    def sculpt_panel(x, y, z, ca, sa, u):
        t_hem = smoothstep(slit_top_z, hem_z, z)
        f = math.sin(u * math.pi * 6.0) * 0.007 * t_hem
        edge_dist = min(u, 1.0 - u)
        slit_flare = smoothstep(0.18, 0.0, edge_dist) * 0.014 * t_hem
        return (x * (1.0 + f), y * (1.0 + f) + (slit_flare * (-1.0 if sa < 0 else 1.0)), z)

    front_p = create_open_arc_panel(
        f"{name}_front_panel", lower_sec, -math.pi + 0.16, -0.16, front_mat,
        cols=38, subdiv=1, sculpt_fn=sculpt_panel,
    )
    assign_weights(front_p, lambda co: kameez_lower_weights(co, phys_scale, z_start=slit_top_z + 0.04))
    parts.append(front_p)

    back_p = create_open_arc_panel(
        f"{name}_back_panel", lower_sec, 0.16, math.pi - 0.16, back_mat,
        cols=38, subdiv=1, sculpt_fn=sculpt_panel,
    )
    assign_weights(back_p, lambda co: kameez_lower_weights(co, phys_scale, z_start=slit_top_z + 0.04))
    parts.append(back_p)
    return parts


def build_left_shoulder_dupatta(
    name,
    dup_mat,
    width=0.072,
    front_end_z=0.34,
    back_end_z=0.28,
    pleat_amp=0.0042,
    pleat_count=4,
    trail_strength=0.88,
):
    """Left-shoulder cascading dupatta (used for 09-02, 09-03, 09-04, 09-05, 09-06)."""
    pw = width
    ctrl = [
        (( 0.214, -0.172, front_end_z), pw * 1.24, ( 0.42, -0.90, -0.02), 0.011),
        (( 0.184, -0.158, 0.760),       pw * 1.14, ( 0.40, -0.91,  0.00), 0.011),
        (( 0.152, -0.142, 1.020),       pw * 1.04, ( 0.36, -0.93,  0.04), 0.011),
        (( 0.124, -0.146, 1.210),       pw * 0.96, ( 0.30, -0.94,  0.14), 0.011),
        (( 0.110, -0.098, 1.320),       pw * 0.86, ( 0.36, -0.66,  0.65), 0.010),
        (( 0.112,  0.006, 1.366),       pw * 0.80, ( 0.28,  0.06,  0.95), 0.009),
        (( 0.122,  0.106, 1.265),       pw * 0.94, ( 0.28,  0.94,  0.16), 0.010),
        (( 0.148,  0.158, 1.030),       pw * 1.08, ( 0.26,  0.96,  0.00), 0.011),
        (( 0.176,  0.204, 0.760),       pw * 1.18, ( 0.24,  0.97, -0.02), 0.012),
        (( 0.202,  0.252, 0.520),       pw * 1.26, ( 0.22,  0.97, -0.04), 0.013),
        (( 0.220,  0.292, back_end_z),  pw * 1.34, ( 0.20,  0.98, -0.05), 0.013),
    ]
    dup = create_draped_dupatta_ribbon(
        f"{name}_dupatta", ctrl, dup_mat,
        across=19, thickness=0.0020, pleat_amp=pleat_amp, pleat_count=pleat_count, steps_per_seg=3, subdiv=1,
    )
    assign_weights(dup, lambda co: side_dupatta_weights(co, trail_strength))
    return [dup]


def build_punjabi_neck_dupatta(name, dup_mat, width=0.058, back_end_z=0.45):
    """
    Signature Punjabi two-shoulder neck-drape dupatta (matching 09-01 Front, Back, Side views):
    Wraps gracefully across the front upper collarbone/neck, passes cleanly over BOTH left & right
    shoulders, and flows symmetrically down both sides of the back!
    """
    pw = width
    ctrl = [
        # Right back hanging tail (-x, +y)
        ((-0.186,  0.214, back_end_z), pw * 1.34, (-0.30,  0.95, -0.04), 0.012),
        ((-0.168,  0.186, 0.760),      pw * 1.22, (-0.30,  0.95, -0.02), 0.011),
        ((-0.144,  0.150, 1.040),      pw * 1.10, (-0.30,  0.95,  0.02), 0.010),
        ((-0.122,  0.104, 1.265),      pw * 0.94, (-0.34,  0.92,  0.18), 0.009),
        # Over Right Shoulder (-x)
        ((-0.112,  0.006, 1.366),      pw * 0.74, (-0.28,  0.04,  0.96), 0.008),
        ((-0.094, -0.072, 1.334),      pw * 0.62, (-0.36, -0.78,  0.50), 0.007),
        # Across Front Collarbone / Upper Neck (soft gathered U-drape!)
        ((-0.048, -0.098, 1.300),      pw * 0.56, (-0.18, -0.96,  0.22), 0.006),
        (( 0.000, -0.106, 1.290),      pw * 0.56, ( 0.00, -0.98,  0.20), 0.006),
        (( 0.048, -0.098, 1.300),      pw * 0.56, ( 0.18, -0.96,  0.22), 0.006),
        # Over Left Shoulder (+x)
        (( 0.094, -0.072, 1.334),      pw * 0.62, ( 0.36, -0.78,  0.50), 0.007),
        (( 0.112,  0.006, 1.366),      pw * 0.74, ( 0.28,  0.04,  0.96), 0.008),
        # Left back hanging tail (+x, +y)
        (( 0.122,  0.104, 1.265),      pw * 0.94, ( 0.34,  0.92,  0.18), 0.009),
        (( 0.144,  0.150, 1.040),      pw * 1.10, ( 0.30,  0.95,  0.02), 0.010),
        (( 0.168,  0.186, 0.760),      pw * 1.22, ( 0.30,  0.95, -0.02), 0.011),
        (( 0.186,  0.214, back_end_z), pw * 1.34, ( 0.30,  0.95, -0.04), 0.012),
    ]
    dup = create_draped_dupatta_ribbon(
        f"{name}_punjabi_dupatta", ctrl, dup_mat,
        across=17, thickness=0.0020, pleat_amp=0.0038, pleat_count=4, steps_per_seg=3, subdiv=1,
    )
    assign_weights(dup, lambda co: punjabi_neck_dupatta_weights(co, 0.84))
    return [dup]


def build_bottom_waist_yoke(name, mat, z_bot=0.770, z_top=1.005):
    """Shared hip/waist yoke connecting both legs cleanly under the kameez with zero crotch gap."""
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


# ============================================================
# 4. SIX UNIQUE BATCH 09 SALWAR & INDIAN SUIT DESIGNS
# ============================================================

# ------------------------------------------------------------
# DESIGN 01: 09-01 TRADITIONAL PUNJABI SALWAR KAMEEZ (PATIALA)
# ------------------------------------------------------------
def build_salwar_01_punjabi_patiala():
    name = "salwar_01_punjabi_patiala"
    parts = []

    # 1. Cream/ivory straight mid-thigh kameez with hot-pink embroidery & side slits
    parts.extend(build_straight_kameez(
        name, MAT_01_BODICE, MAT_01_FRONT, MAT_01_BACK, MAT_01_SLEEVE,
        hem_z=0.585, slit_top_z=0.815, hem_rx=0.228, hem_ry=0.174,
        front_dip=0.104, back_dip=0.122, square_neck=False, phys_scale=0.30,
    ))

    # 2. Voluminous Hot-Pink PATIALA SALWAR (numerous deep vertical & curved pleats + tapered poncha cuffs!)
    parts.append(build_bottom_waist_yoke(name, MAT_01_PATIALA, z_bot=0.760, z_top=1.000))

    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        # Dramatic balloon-pleated Patiala leg: tucked cleanly under kameez at hip, billowing wide below hem, tapering to ankle poncha!
        pat_sec = [
            (0.095, sx * 0.086,  0.008, 0.056, 0.058, 0.004, 0.004),  # Fitted ankle poncha cuff
            (0.145, sx * 0.090,  0.008, 0.080, 0.084, 0.008, 0.008),  # Sharp gather above poncha
            (0.240, sx * 0.108,  0.006, 0.126, 0.130, 0.014, 0.014),  # Billowing lower calf folds
            (0.380, sx * 0.114,  0.004, 0.146, 0.148, 0.016, 0.016),  # Maximum Patiala pleat volume!
            (0.520, sx * 0.108,  0.004, 0.138, 0.136, 0.014, 0.012),
            (0.640, sx * 0.096,  0.004, 0.108, 0.104, 0.010, 0.008),
            (0.770, sx * 0.088,  0.004, 0.094, 0.092, 0.008, 0.006),
            (0.875, sx * 0.086,  0.004, 0.084, 0.086, 0.008, 0.006),
        ]

        def sculpt_patiala(x, y, z, ca, sa, _sx=sx):
            cx_est = _sx * 0.104
            dx = x - cx_est
            ang = math.atan2(y, dx)
            # Peak pleat depth across the billowing exposed section (z=0.14..0.58)
            t_billow = math.sin(smoothstep(0.095, 0.720, z) * math.pi) ** 0.70
            pleats = (
                math.sin(ang * 14.0 + z * 3.5) * 0.085
                + math.sin(ang * 22.0 - z * 2.2) * 0.032
            ) * t_billow
            return (cx_est + dx * (1.0 + pleats), y * (1.0 + pleats), z)

        leg_obj = create_loft_mesh(f"{name}_patiala_leg_{sname}", pat_sec, MAT_01_PATIALA, segs=64, subdiv=1, sculpt_fn=sculpt_patiala)
        assign_weights(leg_obj, flowing_leg_weights(sname, phys_scale=0.32, flare_z_start=0.76))
        parts.append(leg_obj)

    # 3. Signature Punjabi Two-Shoulder Neck-Drape Dupatta
    parts.extend(build_punjabi_neck_dupatta(name, MAT_01_DUP, width=0.058, back_end_z=0.44))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 02: 09-02 CHURIDAR SUIT (Deep Peacock Teal & Gold)
# ------------------------------------------------------------
def build_salwar_02_churidar():
    name = "salwar_02_churidar"
    parts = []

    # 1. Deep peacock-teal straight below-knee kameez with gold embroidery & side slits
    parts.extend(build_straight_kameez(
        name, MAT_02_BODICE, MAT_02_FRONT, MAT_02_BACK, MAT_02_SLEEVE,
        hem_z=0.420, slit_top_z=0.800, hem_rx=0.200, hem_ry=0.148,
        front_dip=0.104, back_dip=0.122, square_neck=False, phys_scale=0.34,
    ))

    # 2. Fitted Peacock-Teal CHURIDAR with authentic stacked horizontal ankle churi gathers!
    parts.append(build_bottom_waist_yoke(name, MAT_02_CHURIDAR, z_bot=0.775, z_top=1.005))

    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        churi_pts = [
            ((sx * 0.086,  0.004, 0.875), 0.078, 0.082),
            ((sx * 0.088,  0.002, 0.680), 0.068, 0.072),
            ((sx * 0.087, -0.004, 0.460), 0.054, 0.056),
            ((sx * 0.086,  0.004, 0.290), 0.048, 0.050),
            # Stacked horizontal gathered churi rings around lower calf & ankle!
            ((sx * 0.086,  0.006, 0.238), 0.045, 0.047),
            ((sx * 0.086,  0.007, 0.214), 0.051, 0.053),
            ((sx * 0.086,  0.007, 0.192), 0.043, 0.045),
            ((sx * 0.086,  0.008, 0.168), 0.052, 0.054),
            ((sx * 0.086,  0.008, 0.146), 0.043, 0.045),
            ((sx * 0.086,  0.009, 0.122), 0.052, 0.054),
            ((sx * 0.086,  0.009, 0.100), 0.044, 0.046),
            ((sx * 0.086,  0.009, 0.084), 0.048, 0.050),
        ]
        leg_obj = create_tube_along_points(f"{name}_churidar_leg_{sname}", churi_pts, MAT_02_CHURIDAR, segs=24, subdiv=1)
        assign_weights(leg_obj, trouser_leg_weights(sname))
        parts.append(leg_obj)

    # 3. Sheer Peacock-Teal & Gold Left-Shoulder Dupatta
    parts.extend(build_left_shoulder_dupatta(
        name, MAT_02_DUP, width=0.076, front_end_z=0.30, back_end_z=0.26,
        pleat_amp=0.0042, pleat_count=4, trail_strength=0.90,
    ))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 03: 09-03 PALAZZO SUIT (Cream Floral + Wide-Leg Palazzo)
# ------------------------------------------------------------
def build_salwar_03_palazzo():
    name = "salwar_03_palazzo"
    parts = []

    # 1. Cream floral-printed straight kameez with crisp SQUARE front neckline & side slits
    parts.extend(build_straight_kameez(
        name, MAT_03_KAMEEZ, MAT_03_KAMEEZ, MAT_03_KAMEEZ, MAT_03_SLEEVE,
        hem_z=0.450, slit_top_z=0.800, hem_rx=0.208, hem_ry=0.158,
        front_dip=0.112, back_dip=0.120, square_neck=True, phys_scale=0.34,
    ))

    # 2. Wide-Leg Floor-Grazing Cream PALAZZO TROUSERS (two distinct wide pleated legs + floral hem!)
    parts.append(build_bottom_waist_yoke(name, MAT_03_PALAZZO_W, z_bot=0.765, z_top=1.005))

    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        pal_sec = [
            (0.048, sx * 0.132, 0.006, 0.138, 0.148, 0.014, 0.012),  # Sweeping wide palazzo floor hem
            (0.180, sx * 0.124, 0.005, 0.128, 0.136, 0.013, 0.011),
            (0.340, sx * 0.114, 0.004, 0.118, 0.124, 0.012, 0.010),
            (0.500, sx * 0.104, 0.004, 0.108, 0.112, 0.011, 0.009),
            (0.660, sx * 0.096, 0.004, 0.098, 0.102, 0.010, 0.008),
            (0.840, sx * 0.088, 0.004, 0.088, 0.092, 0.010, 0.008),
        ]

        def sculpt_palazzo(x, y, z, ca, sa, _sx=sx):
            cx_est = _sx * 0.114
            dx = x - cx_est
            ang = math.atan2(y, dx)
            t_hem = smoothstep(0.840, 0.048, z)
            # Flowing soft vertical palazzo drapery folds
            g = (math.sin(ang * 10.0 + 0.3) * 0.048 + math.sin(ang * 18.0) * 0.016) * (0.20 + 0.80 * t_hem)
            return (cx_est + dx * (1.0 + g), y * (1.0 + g), z)

        leg_obj = create_loft_mesh(f"{name}_palazzo_leg_{sname}", pal_sec, MAT_03_PALAZZO, segs=60, subdiv=1, sculpt_fn=sculpt_palazzo)
        assign_weights(leg_obj, flowing_leg_weights(sname, phys_scale=0.38, flare_z_start=0.72))
        parts.append(leg_obj)

    # 3. Matching Cream Floral-Printed Left-Shoulder Dupatta
    parts.extend(build_left_shoulder_dupatta(
        name, MAT_03_DUP, width=0.074, front_end_z=0.34, back_end_z=0.30,
        pleat_amp=0.0040, pleat_count=4, trail_strength=0.88,
    ))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 04: 09-04 SHARARA SUIT (Soft Lavender + Silver Sequins)
# ------------------------------------------------------------
def build_salwar_04_sharara():
    name = "salwar_04_sharara"
    parts = []

    # 1. Soft lavender embellished mid-thigh kameez with silver sequin yoke & hem border
    parts.extend(build_straight_kameez(
        name, MAT_04_BODICE, MAT_04_FRONT, MAT_04_FRONT, MAT_04_SLEEVE,
        hem_z=0.565, slit_top_z=0.805, hem_rx=0.208, hem_ry=0.158,
        front_dip=0.106, back_dip=0.124, square_neck=False, phys_scale=0.32,
    ))

    # 2. Dramatically Flared Tiered Lavender SHARARA Bottoms (two wide flared legs below mid-thigh!)
    parts.append(build_bottom_waist_yoke(name, MAT_04_SH_UP, z_bot=0.765, z_top=1.000))

    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        # Upper fitted thigh section under kameez (z=0.86 -> 0.54)
        up_pts = [
            ((sx * 0.088, 0.004, 0.865), 0.086, 0.088),
            ((sx * 0.094, 0.003, 0.700), 0.084, 0.086),
            ((sx * 0.100, 0.003, 0.545), 0.088, 0.090),
        ]
        up_leg = create_tube_along_points(f"{name}_sharara_up_{sname}", up_pts, MAT_04_SH_UP, segs=28, subdiv=1)
        assign_weights(up_leg, trouser_leg_weights(sname))
        parts.append(up_leg)

        # Lower dramatically flared gathered sharara skirt-leg (z=0.558 -> floor z=0.044!)
        lo_sec = [
            (0.044, sx * 0.156, 0.005, 0.172, 0.186, 0.018, 0.014),
            (0.165, sx * 0.146, 0.005, 0.158, 0.168, 0.016, 0.012),
            (0.305, sx * 0.132, 0.004, 0.142, 0.148, 0.014, 0.010),
            (0.440, sx * 0.118, 0.004, 0.122, 0.126, 0.012, 0.008),
            (0.558, sx * 0.102, 0.003, 0.098, 0.100, 0.008, 0.006),
        ]

        def sculpt_sharara_lo(x, y, z, ca, sa, _sx=sx):
            cx_est = _sx * 0.132
            dx = x - cx_est
            ang = math.atan2(y, dx)
            t_b = smoothstep(0.558, 0.044, z)
            g = (math.sin(ang * 14.0 + 0.2) * 0.044 + math.sin(ang * 24.0) * 0.016) * (0.22 + 0.78 * (t_b ** 0.78))
            return (cx_est + dx * (1.0 + g), y * (1.0 + g), z)

        lo_leg = create_loft_mesh(f"{name}_sharara_lo_{sname}", lo_sec, MAT_04_SH_LO, segs=72, subdiv=1, sculpt_fn=sculpt_sharara_lo)
        assign_weights(lo_leg, flowing_leg_weights(sname, phys_scale=0.44, flare_z_start=0.56))
        parts.append(lo_leg)

    # 3. Sheer Lavender Embroidered Left-Shoulder Dupatta
    parts.extend(build_left_shoulder_dupatta(
        name, MAT_04_DUP, width=0.074, front_end_z=0.30, back_end_z=0.28,
        pleat_amp=0.0044, pleat_count=4, trail_strength=0.92,
    ))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 05: 09-05 GHARARA SUIT (Deep Maroon + Gold Knee Band)
# ------------------------------------------------------------
def build_salwar_05_gharara():
    name = "salwar_05_gharara"
    parts = []

    # 1. Deep maroon/burgundy silk-georgette mid-thigh kameez with rich gold embroidery
    parts.extend(build_straight_kameez(
        name, MAT_05_BODICE, MAT_05_FRONT, MAT_05_FRONT, MAT_05_SLEEVE,
        hem_z=0.555, slit_top_z=0.805, hem_rx=0.208, hem_ry=0.158,
        front_dip=0.104, back_dip=0.124, square_neck=False, phys_scale=0.30,
    ))

    # 2. Authentic Lucknowi GHARARA Bottoms:
    #    Fitted upper thigh -> DISTINCTIVE 3D GOLD KNEE-LEVEL BAND -> Heavily pleated flared lower skirt legs!
    parts.append(build_bottom_waist_yoke(name, MAT_05_GH_UP, z_bot=0.770, z_top=1.000))

    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        # Fitted upper thigh section (z=0.87 -> knee z=0.485)
        up_pts = [
            ((sx * 0.086,  0.004, 0.870), 0.082, 0.085),
            ((sx * 0.088,  0.002, 0.680), 0.072, 0.075),
            ((sx * 0.088, -0.002, 0.515), 0.064, 0.066),
            ((sx * 0.088, -0.002, 0.485), 0.064, 0.066),
        ]
        up_leg = create_tube_along_points(f"{name}_gharara_up_{sname}", up_pts, MAT_05_GH_UP, segs=28, subdiv=1)
        assign_weights(up_leg, trouser_leg_weights(sname))
        parts.append(up_leg)

        # DISTINCTIVE ORNATE 3D GOLD KNEE-LEVEL JOINT BAND (z=0.482..0.522) clearly visible below kameez!
        band_sec = [
            (0.482, sx * 0.090, -0.002, 0.072, 0.074, 0.004, 0.004),
            (0.502, sx * 0.090, -0.002, 0.075, 0.077, 0.004, 0.004),
            (0.522, sx * 0.089, -0.002, 0.071, 0.073, 0.004, 0.004),
        ]
        knee_band = create_loft_mesh(f"{name}_gharara_kneeband_{sname}", band_sec, MAT_GOLD_ZARI, segs=40, subdiv=0)
        assign_weights(knee_band, trouser_leg_weights(sname))
        parts.append(knee_band)

        # Heavily gathered & dramatically flared lower gharara leg below knee band (z=0.492 -> floor z=0.044!)
        lo_sec = [
            (0.044, sx * 0.160,  0.004, 0.178, 0.192, 0.018, 0.014),
            (0.155, sx * 0.148,  0.003, 0.162, 0.172, 0.016, 0.012),
            (0.280, sx * 0.132,  0.002, 0.142, 0.148, 0.014, 0.010),
            (0.395, sx * 0.114,  0.000, 0.118, 0.122, 0.010, 0.008),
            (0.492, sx * 0.090, -0.002, 0.074, 0.076, 0.004, 0.004),  # Tightly gathered into the gold knee band!
        ]

        def sculpt_gharara_lo(x, y, z, ca, sa, _sx=sx):
            cx_est = _sx * 0.130
            dx = x - cx_est
            ang = math.atan2(y, dx)
            t_b = smoothstep(0.492, 0.044, z)
            # Crisp deep vertical gathers bursting right from the gold knee band!
            g = (math.sin(ang * 16.0 + 0.1) * 0.052 + math.sin(ang * 26.0) * 0.018) * (0.28 + 0.72 * (t_b ** 0.72))
            return (cx_est + dx * (1.0 + g), y * (1.0 + g), z)

        lo_leg = create_loft_mesh(f"{name}_gharara_lo_{sname}", lo_sec, MAT_05_GH_LO, segs=76, subdiv=1, sculpt_fn=sculpt_gharara_lo)
        assign_weights(lo_leg, flowing_leg_weights(sname, phys_scale=0.42, flare_z_start=0.50))
        parts.append(lo_leg)

    # 3. Sheer Deep Maroon & Gold Left-Shoulder Dupatta
    parts.extend(build_left_shoulder_dupatta(
        name, MAT_05_DUP, width=0.074, front_end_z=0.32, back_end_z=0.28,
        pleat_amp=0.0040, pleat_count=4, trail_strength=0.88,
    ))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 06: 09-06 DHOTI-SALWAR SUIT (Mustard Yellow & Gold)
# ------------------------------------------------------------
def build_salwar_06_dhoti_salwar():
    name = "salwar_06_dhoti_salwar"
    parts = []

    # 1. Rich mustard-yellow mid-thigh kameez with gold placket, hem border & BACK TIE-UP DORI!
    parts.extend(build_straight_kameez(
        name, MAT_06_BODICE, MAT_06_FRONT, MAT_06_BACK, MAT_06_SLEEVE,
        hem_z=0.545, slit_top_z=0.795, hem_rx=0.214, hem_ry=0.162,
        front_dip=0.104, back_dip=0.140, square_neck=False, phys_scale=0.30,
        back_dori=True,
    ))

    # 2. Draped Mustard DHOTI-SALWAR (closed seamless cowl-folded dhoti legs + gold-trimmed tapered ankles!)
    parts.append(build_bottom_waist_yoke(name, MAT_06_DHOTI, z_bot=0.765, z_top=1.000))

    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        # Closed sculpted cowl-draped dhoti leg (zero open-edge dark seam shadow!)
        dhoti_sec = [
            (0.112, sx * 0.086,  0.008, 0.048, 0.050, 0.004, 0.004),  # Tapered ankle above gold cuff
            (0.170, sx * 0.090,  0.007, 0.068, 0.072, 0.008, 0.008),
            (0.280, sx * 0.104,  0.005, 0.112, 0.110, 0.014, 0.014),  # Lower sweeping cowl folds
            (0.410, sx * 0.114,  0.003, 0.144, 0.132, 0.018, 0.016),  # Widest draped dhoti cowl wing!
            (0.530, sx * 0.106,  0.003, 0.134, 0.122, 0.014, 0.012),
            (0.660, sx * 0.094,  0.004, 0.102, 0.098, 0.010, 0.008),
            (0.840, sx * 0.086,  0.004, 0.084, 0.086, 0.008, 0.006),
        ]

        def sculpt_dhoti_cowl(x, y, z, ca, sa, _sx=sx):
            cx_est = _sx * 0.104
            dx = x - cx_est
            ang = math.atan2(y, dx)
            t_b = math.sin(smoothstep(0.112, 0.660, z) * math.pi) ** 0.72
            # Signature U-shaped diagonal dhoti cowl folds curving downward toward center!
            cowl_r = (math.sin(z * 48.0 + abs(dx) * 18.0) * 0.065 + math.sin(ang * 8.0) * 0.032) * t_b
            z_drop = -0.042 * smoothstep(0.14, 0.0, abs(x)) * t_b
            return (cx_est + dx * (1.0 + cowl_r), y * (1.0 + cowl_r), z + z_drop)

        leg_obj = create_loft_mesh(f"{name}_dhoti_leg_{sname}", dhoti_sec, MAT_06_DHOTI, segs=64, subdiv=1, sculpt_fn=sculpt_dhoti_cowl)
        assign_weights(leg_obj, flowing_leg_weights(sname, phys_scale=0.34, flare_z_start=0.72))
        parts.append(leg_obj)

        # Gold-trimmed tapered ankle cuff (matching 09-06 Front/Back/Side views!)
        cuff_pts = [
            ((sx * 0.086, 0.008, 0.142), 0.052, 0.054),
            ((sx * 0.086, 0.009, 0.104), 0.049, 0.051),
        ]
        cuff = create_tube_along_points(f"{name}_dhoti_cuff_{sname}", cuff_pts, MAT_GOLD_ZARI, segs=22, subdiv=0)
        assign_weights(cuff, trouser_leg_weights(sname))
        parts.append(cuff)

    # 3. Matching Mustard Yellow & Gold Left-Shoulder Dupatta
    parts.extend(build_left_shoulder_dupatta(
        name, MAT_06_DUP, width=0.074, front_end_z=0.34, back_end_z=0.30,
        pleat_amp=0.0040, pleat_count=4, trail_strength=0.88,
    ))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# Build all 6 unique Batch 09 Salwar & Indian Suit Sets!
outfit_01 = build_salwar_01_punjabi_patiala()
outfit_02 = build_salwar_02_churidar()
outfit_03 = build_salwar_03_palazzo()
outfit_04 = build_salwar_04_sharara()
outfit_05 = build_salwar_05_gharara()
outfit_06 = build_salwar_06_dhoti_salwar()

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
print(f"Exported Batch 09 Salwar & Indian Suit Sets GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 5. RENDER BALANCED STUDIO 3D THUMBNAILS (3x2 ATLAS)
# ============================================================
OUTFIT_NAMES = [
    "salwar_01_punjabi_patiala",
    "salwar_02_churidar",
    "salwar_03_palazzo",
    "salwar_04_sharara",
    "salwar_05_gharara",
    "salwar_06_dhoti_salwar",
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

world = bpy.data.worlds.new("SalwarThumbWorld")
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
    "hair_royal_bun", "shoes_gold_juttis",
}
for o in list(bpy.data.objects):
    if o.type == 'MESH':
        is_keep = any(o.name == k or o.name.startswith(k + ".") for k in keep_sishna)
        o.hide_render = not is_keep
        o.hide_viewport = not is_keep

bpy.ops.import_scene.gltf(filepath=OUT_GLB)
outfit_objs = {}
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.name.startswith("salwar_"):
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
print(f"Saved Batch 09 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")
