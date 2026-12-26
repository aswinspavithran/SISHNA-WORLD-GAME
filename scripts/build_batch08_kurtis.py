"""
Build Batch 08 — Kurtis & Indian Tunics (6 unique, wearable, fully rigged 3D outfits)
into assets/models/clothing/batch08_kurtis.glb, using Sishna's exact 33-bone SishnaRig
armature and body measurements so every outfit fits Sishna with zero clipping and deforms
with tailored cloth physics across Idle, Walk, Turn, Dance, Wave, and Sit.

Six Unique Designs (matching Batch 08 reference collage):
1. 08-01 Straight-Cut Long Kurti (kurti_01_straight_cut):
   Cream/ivory woven cotton with vertical geometric embroidered placket, 3/4 sleeves with
   matching border, straight silhouette with real 3D side slits, wide geometric hem border,
   and cream straight ankle trousers.
2. 08-02 A-Line Flared Kurti (kurti_02_a_line):
   Sage green floral-printed cotton/linen with V-neckline, soft waist gathers, generously
   flared A-line calf-length skirt, 3/4 sleeves, and cream straight ankle trousers.
3. 08-03 Angrakha-Style Kurti (kurti_03_angrakha):
   Dusty rose/mauve natural linen with genuine 3D overlapping wrap-front V-neck panel,
   curved overlapping layered hem, embroidered edge borders, side waist tie-up with
   3 hanging tassels, 3/4 sleeves with borders, and cream straight ankle trousers.
4. 08-04 Front-Slit Long Kurti (kurti_04_front_slit):
   Deep petrol-teal/indigo cotton-linen long kurti with real 3D center-front slit & side
   slits, cream botanical embroidery framing neckline, front slit edges & 3/4 sleeve cuffs,
   cream embroidered inner layer visible inside the slit, and cream straight trousers.
5. 08-05 Asymmetrical Kurti (kurti_05_asymmetrical):
   Mustard yellow cotton/linen designer tunic with button placket, bold asymmetrical
   handkerchief outer hem layered over a grey-and-white diagonally striped contrast
   under-layer and diagonal front inset panel, 3/4 sleeves with striped cuffs, and
   cream straight trousers.
6. 08-06 Layered Jacket-Style Kurti (kurti_06_layered_jacket):
   Deep charcoal-navy hand-block-printed long open-front ethnic jacket with ornate
   vertical front & hem borders, side slits, and 3/4 sleeves layered over a cream
   straight inner kurti with front placket buttons and dark charcoal straight trousers.

Also renders a 3x2 studio thumbnail atlas of Sishna wearing each of the 6 actual 3D outfits
to assets/ui/kurti_batch08_thumbs.png.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch08_kurti_tex"
TMP_THUMBS = "/tmp/batch08_kurti_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch08_kurtis.glb"
OUT_ATLAS = "/workspace/assets/ui/kurti_batch08_thumbs.png"
SISHNA_GLB = "/workspace/assets/models/sishna.glb"

os.makedirs(TMP_TEX, exist_ok=True)
os.makedirs(TMP_THUMBS, exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(OUT_ATLAS), exist_ok=True)


# ============================================================
# 0. PROCEDURAL PBR COTTON, LINEN, FLORAL & BLOCK-PRINT MAPS
# ============================================================
def value_noise_2d(h, w, scale_y, scale_x, seed=42):
    rng = np.random.default_rng(seed)
    gh = max(2, int(scale_y))
    gw = max(2, int(scale_x))
    grid = rng.random((gh, gw), dtype=np.float32)
    img = Image.fromarray((grid * 255).astype(np.uint8), mode="L").resize((w, h), Image.BICUBIC)
    return np.asarray(img, dtype=np.float32) / 255.0


def height_to_normal_png(height_arr, out_path, strength=1.18):
    gy, gx = np.gradient(height_arr)
    nx = -gx * strength
    ny = gy * strength
    nz = np.ones_like(height_arr)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    r = np.clip((nx / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    g = np.clip((ny / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    b = np.clip((nz / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    Image.fromarray(np.stack([r, g, b], axis=-1), mode="RGB").save(out_path)


def make_textile_weave(h, w, kind="cotton", seed=801):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    if kind == "linen":
        # Authentic slubbed natural linen: uneven organic warp/weft threads
        warp = np.sin(xx * 2.8) * 0.5 + 0.5
        weft = np.sin(yy * 2.9) * 0.5 + 0.5
        slub_h = value_noise_2d(h, w, 180, 18, seed=seed)
        slub_v = value_noise_2d(h, w, 18, 180, seed=seed + 1)
        grain = value_noise_2d(h, w, 160, 160, seed=seed + 2)
        return np.clip(warp * 0.22 + weft * 0.22 + slub_h * 0.24 + slub_v * 0.16 + grain * 0.16, 0.0, 1.0)
    elif kind == "twill":
        # Fine woven cotton-twill for tailored trousers
        diag = np.sin((xx + yy * 1.15) * 3.1) * 0.5 + 0.5
        fine = value_noise_2d(h, w, 140, 140, seed=seed)
        return np.clip(diag * 0.45 + fine * 0.55, 0.0, 1.0)
    else:  # "cotton" / "blockprint"
        # Crisp breathable matte handloom cotton tabby weave
        warp = np.sin(xx * 3.5) * 0.5 + 0.5
        weft = np.sin(yy * 3.5) * 0.5 + 0.5
        slub = value_noise_2d(h, w, 96, 36, seed=seed)
        fine = value_noise_2d(h, w, 180, 180, seed=seed + 1)
        return np.clip(warp * 0.26 + weft * 0.26 + slub * 0.22 + fine * 0.26, 0.0, 1.0)


def save_pbr_cotton_maps(key, img, emb_mask_img, weave, rough_base=0.76, emb_rough=0.52, normal_strength=1.18, tex_size=512):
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

    h_comb = np.clip(w_small * 0.52 + e_arr * 0.48, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    # Cotton/linen stays authentically matte; embroidery threads have slightly smoother satin-cotton sheen
    rough = np.clip(rough_base * (1.0 - e_arr) + emb_rough * e_arr + (0.5 - w_small) * 0.06, 0.36, 0.94)
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))
    return albedo_file, normal_file, rough_file


def draw_geo_border_band(draw, ed, W, y0, y1, rust=(154, 74, 56), dark=(68, 46, 38), sand=(194, 166, 132), cream=(236, 226, 210)):
    """Geometric terracotta/brown/cream ethnic woven border band for Straight-Cut Kurti (08-01)."""
    h = max(8, y1 - y0)
    draw.rectangle([0, y0, W, y1], fill=(*sand, 255))
    ed.rectangle([0, y0, W, y1], fill=130)
    # Crisp framing lines
    draw.rectangle([0, y0, W, y0 + 3], fill=(*dark, 255))
    draw.rectangle([0, y0 + 5, W, y0 + 8], fill=(*rust, 255))
    draw.rectangle([0, y1 - 8, W, y1 - 5], fill=(*rust, 255))
    draw.rectangle([0, y1 - 3, W, y1], fill=(*dark, 255))
    ed.rectangle([0, y0, W, y0 + 8], fill=210)
    ed.rectangle([0, y1 - 8, W, y1], fill=210)

    mid_y = (y0 + y1) // 2
    dh = max(5, int(h * 0.28))
    step = max(20, int(h * 0.56))
    for x in range(step // 2, W, step):
        pts = [(x, mid_y - dh), (x + step // 3, mid_y), (x, mid_y + dh), (x - step // 3, mid_y)]
        draw.polygon(pts, fill=(*rust, 245), outline=(*dark, 255))
        ed.polygon(pts, fill=225)
        ir = max(2, dh // 3)
        draw.polygon([(x, mid_y - ir), (x + ir, mid_y), (x, mid_y + ir), (x - ir, mid_y)], fill=(*cream, 255))
        ed.ellipse([x - ir, mid_y - ir, x + ir, mid_y + ir], fill=245)


def draw_vertical_placket(draw, ed, cx, y0, y1, half_w, rust=(150, 72, 54), dark=(68, 46, 38), sand=(196, 168, 134), cream=(238, 228, 212)):
    """Vertical geometric embroidered placket down center-front of Design 08-01."""
    draw.rectangle([cx - half_w, y0, cx + half_w, y1], fill=(*sand, 248))
    ed.rectangle([cx - half_w, y0, cx + half_w, y1], fill=150)
    for sx in (-1, 1):
        bx = cx + sx * (half_w - 3)
        draw.line([(bx, y0), (bx, y1)], fill=(*dark, 255), width=3)
        bx2 = cx + sx * (half_w - 8)
        draw.line([(bx2, y0), (bx2, y1)], fill=(*rust, 255), width=2)
        ed.line([(bx, y0), (bx, y1)], fill=220, width=4)

    step = max(16, int(half_w * 0.82))
    dh = max(5, int(step * 0.36))
    dw = max(5, int(half_w * 0.42))
    for y in range(y0 + step // 2, y1 - step // 2, step):
        pts = [(cx, y - dh), (cx + dw, y), (cx, y + dh), (cx - dw, y)]
        draw.polygon(pts, fill=(*rust, 248), outline=(*dark, 255))
        ed.polygon(pts, fill=232)
        draw.ellipse([cx - 3, y - 3, cx + 3, y + 3], fill=(*cream, 255))
        ed.ellipse([cx - 3, y - 3, cx + 3, y + 3], fill=250)


def draw_tiny_motif(draw, ed, cx, cy, col=(152, 76, 56), accent=(92, 66, 52), r=5):
    pts = [(cx, cy - r), (cx + int(r * 0.65), cy), (cx, cy + r), (cx - int(r * 0.65), cy)]
    draw.polygon(pts, fill=(*col, 232), outline=(*accent, 210))
    ed.polygon(pts, fill=190)


def generate_01_straight_kurti_tex(key, has_placket=True, has_hem_border=True, seed=8101):
    W, H = 1024, 1024
    weave = make_textile_weave(H, W, kind="cotton", seed=seed)
    soft_var = value_noise_2d(H, W, 16, 16, seed=seed + 5) - 0.5
    base = (232, 222, 206)  # Warm cream/ivory cotton
    r = base[0] + (weave - 0.5) * 14.0 + soft_var * 7.0
    g = base[1] + (weave - 0.5) * 14.0 + soft_var * 7.0
    b = base[2] + (weave - 0.5) * 13.0 + soft_var * 6.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    # Scattered small terracotta & brown cotton woven motifs across front & back
    cols, rows = 16, 14
    for ri in range(rows):
        cy = int((ri + 0.5) * H * (0.82 if has_hem_border else 0.96) / rows)
        shift = (W // (cols * 2)) if (ri % 2 == 1) else 0
        for ci in range(cols):
            cx = (int((ci + 0.5) * W / cols) + shift) % W
            draw_tiny_motif(d, ed, cx, cy, col=(156, 78, 58) if (ci + ri) % 2 == 0 else (118, 86, 68), r=5)

    # Vertical embroidered center placket on front (u = 0.5 for loft/panel UV)
    if has_placket:
        draw_vertical_placket(d, ed, W // 2, 0, int(H * 0.84) if has_hem_border else H, half_w=34)

    # Wide horizontal geometric ethnic border band at bottom hem (v=0 -> y=H)
    if has_hem_border:
        draw_geo_border_band(d, ed, W, int(H * 0.835), int(H * 0.975))

    return save_pbr_cotton_maps(key, img, emb, weave, rough_base=0.78, emb_rough=0.56, normal_strength=1.22)


def generate_01_sleeve_tex(key, seed=8110):
    W, H = 512, 512
    weave = make_textile_weave(H, W, kind="cotton", seed=seed)
    base = (232, 222, 206)
    r = base[0] + (weave - 0.5) * 14.0
    g = base[1] + (weave - 0.5) * 14.0
    b = base[2] + (weave - 0.5) * 13.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    for ri in range(7):
        cy = int((ri + 0.5) * H * 0.72 / 7)
        for ci in range(8):
            cx = int((ci + 0.5 + (0.5 if ri % 2 else 0.0)) * W / 8) % W
            draw_tiny_motif(d, ed, cx, cy, r=4)
    # Matching wide geometric border at sleeve cuff (v=1 -> y=0 in tube UV; draw at both ends or bottom?
    # Note: create_tube_along_points maps v=0 at shoulder (pt 0) -> v=1 at cuff (pt -1).
    # In PIL, y=0 is v=1 (cuff) and y=H is v=0 (shoulder)!
    draw_geo_border_band(d, ed, W, int(H * 0.02), int(H * 0.24))
    return save_pbr_cotton_maps(key, img, emb, weave, rough_base=0.78, emb_rough=0.56, normal_strength=1.20)


def generate_02_sage_floral_tex(key, seed=8201):
    """Sage green cotton-linen with hand-painted muted coral/rose/cream botanical floral print."""
    W, H = 1024, 1024
    weave = make_textile_weave(H, W, kind="linen", seed=seed)
    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 3) - 0.5
    base = (142, 156, 130)  # Soft sage green
    r = base[0] + (weave - 0.5) * 15.0 + soft_var * 8.0
    g = base[1] + (weave - 0.5) * 15.0 + soft_var * 8.0
    b = base[2] + (weave - 0.5) * 13.0 + soft_var * 7.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    rng = np.random.default_rng(seed + 19)
    leaf_dk = (82, 102, 74)
    leaf_lt = (112, 130, 96)
    coral = (204, 118, 110)
    blush = (224, 162, 154)
    cream = (228, 216, 186)
    ochre = (196, 164, 106)

    # Tileable botanical clusters (wrap across edges so zero UV seam!)
    n_clusters = 84
    for i in range(n_clusters):
        cx = int(rng.integers(0, W))
        cy = int(rng.integers(0, H))
        sc = float(rng.uniform(0.75, 1.35))
        flower_col = coral if (i % 3 == 0) else (blush if (i % 3 == 1) else cream)
        center_col = ochre if flower_col != cream else coral

        for ox in (-W, 0, W):
            for oy in (-H, 0, H):
                fx, fy = cx + ox, cy + oy
                if fx < -70 or fx > W + 70 or fy < -70 or fy > H + 70:
                    continue
                # Leaves & stems radiating around blossom
                for li in range(5):
                    ang = li * 1.25 + (i % 7) * 0.4
                    lx = fx + int(math.cos(ang) * 26 * sc)
                    ly = fy + int(math.sin(ang) * 26 * sc)
                    d.line([(fx, fy), (lx, ly)], fill=(*leaf_dk, 210), width=2)
                    d.ellipse([lx - int(9 * sc), ly - int(5 * sc), lx + int(9 * sc), ly + int(5 * sc)],
                              fill=(*(leaf_dk if li % 2 == 0 else leaf_lt), 228))
                # Multi-petal botanical flower
                for pi in range(6):
                    ang = pi * (math.pi / 3.0) + (i % 5) * 0.2
                    px = fx + int(math.cos(ang) * 11 * sc)
                    py = fy + int(math.sin(ang) * 11 * sc)
                    pr = max(5, int(9.5 * sc))
                    d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=(*flower_col, 238))
                    ed.ellipse([px - pr, py - pr, px + pr, py + pr], fill=80)
                cr = max(3, int(6 * sc))
                d.ellipse([fx - cr, fy - cr, fx + cr, fy + cr], fill=(*center_col, 248))
                ed.ellipse([fx - cr, fy - cr, fx + cr, fy + cr], fill=110)

    return save_pbr_cotton_maps(key, img, emb, weave, rough_base=0.74, emb_rough=0.66, normal_strength=1.08)


def generate_03_rose_linen_tex(key, has_hem_border=True, cuff_mode=False, seed=8301):
    """Warm dusty rose/mauve natural slubbed linen with delicate beige-cream ethnic floral border."""
    W, H = (512, 512) if cuff_mode else (1024, 1024)
    weave = make_textile_weave(H, W, kind="linen", seed=seed)
    soft_var = value_noise_2d(H, W, 12, 12, seed=seed + 4) - 0.5
    base = (196, 110, 118)  # Warm dusty rose/terracotta-mauve linen
    r = base[0] + (weave - 0.5) * 18.0 + soft_var * 9.0
    g = base[1] + (weave - 0.5) * 15.0 + soft_var * 8.0
    b = base[2] + (weave - 0.5) * 15.0 + soft_var * 8.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    cream = (236, 224, 202)
    sand = (208, 178, 146)
    rose_dk = (146, 70, 78)

    def draw_rose_border(y0, y1):
        h = max(8, y1 - y0)
        d.rectangle([0, y0, W, y1], fill=(*rose_dk, 210))
        d.rectangle([0, y0, W, y0 + 3], fill=(*cream, 250))
        d.rectangle([0, y1 - 3, W, y1], fill=(*cream, 250))
        ed.rectangle([0, y0, W, y1], fill=165)
        mid = (y0 + y1) // 2
        step = max(18, int(h * 0.72))
        rad = max(4, int(h * 0.28))
        for x in range(step // 2, W, step):
            d.ellipse([x - rad, mid - rad, x + rad, mid + rad], outline=(*cream, 248), width=2)
            d.ellipse([x - rad // 2, mid - rad // 2, x + rad // 2, mid + rad // 2], fill=(*sand, 248))
            ed.ellipse([x - rad, mid - rad, x + rad, mid + rad], fill=235)

    if cuff_mode:
        draw_rose_border(int(H * 0.02), int(H * 0.19))
    elif has_hem_border:
        draw_rose_border(int(H * 0.90), int(H * 0.975))

    return save_pbr_cotton_maps(key, img, emb, weave, rough_base=0.80, emb_rough=0.58, normal_strength=1.24)


def generate_03_trim_tex(key, seed=8320):
    """Embroidered beige-cream decorative border trim for Angrakha wrap edge."""
    W, H = 256, 512
    weave = make_textile_weave(H, W, kind="linen", seed=seed)
    base = (214, 186, 152)
    r = base[0] + (weave - 0.5) * 14.0
    g = base[1] + (weave - 0.5) * 14.0
    b = base[2] + (weave - 0.5) * 12.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 140)
    ed = ImageDraw.Draw(emb)
    d.rectangle([0, 0, 22, H], fill=(154, 76, 84, 255))
    d.rectangle([W - 22, 0, W, H], fill=(154, 76, 84, 255))
    for y in range(16, H, 32):
        d.polygon([(W // 2, y - 10), (W // 2 + 28, y), (W // 2, y + 10), (W // 2 - 28, y)],
                  fill=(242, 232, 214, 255), outline=(154, 76, 84, 255))
        ed.ellipse([W // 2 - 20, y - 10, W // 2 + 20, y + 10], fill=240)
    return save_pbr_cotton_maps(key, img, emb, weave, rough_base=0.62, emb_rough=0.48, normal_strength=1.30, tex_size=256)


def generate_04_teal_slit_tex(key, mode="front_panel", seed=8401):
    """
    Deep petrol-teal/indigo cotton-linen for Design 08-04 Front-Slit Long Kurti.
    mode:
      - 'bodice': solid deep teal with embroidered neckline & center front placket
      - 'front_slit_L' / 'front_slit_R': vertical cream floral embroidery along the slit edge!
      - 'back': clean solid deep teal cotton-linen
      - 'sleeve': deep teal with cream floral embroidered cuff band
    """
    W, H = (512, 512) if mode in ("sleeve", "bodice") else (1024, 1024)
    weave = make_textile_weave(H, W, kind="linen", seed=seed)
    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 5) - 0.5
    base = (34, 79, 98)  # Deep petrol teal / indigo cotton-linen
    r = base[0] + (weave - 0.5) * 14.0 + soft_var * 7.0
    g = base[1] + (weave - 0.5) * 15.0 + soft_var * 8.0
    b = base[2] + (weave - 0.5) * 16.0 + soft_var * 8.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    cream = (232, 224, 208)
    silver_beige = (196, 188, 172)

    def draw_floral_vine_vertical(cx, y0, y1, band_w=38):
        d.line([(cx - band_w // 2, y0), (cx - band_w // 2, y1)], fill=(*cream, 220), width=2)
        d.line([(cx + band_w // 2, y0), (cx + band_w // 2, y1)], fill=(*cream, 220), width=2)
        ed.line([(cx - band_w // 2, y0), (cx - band_w // 2, y1)], fill=210, width=3)
        ed.line([(cx + band_w // 2, y0), (cx + band_w // 2, y1)], fill=210, width=3)
        step = max(24, int(band_w * 0.92))
        for y in range(y0 + step // 2, y1 - step // 2, step):
            # Delicate botanical diamond & leaves
            d.polygon([(cx, y - 10), (cx + 11, y), (cx, y + 10), (cx - 11, y)], outline=(*cream, 245), width=2)
            d.ellipse([cx - 4, y - 4, cx + 4, y + 4], fill=(*cream, 250))
            d.ellipse([cx - 14, y - 14, cx - 8, y - 8], fill=(*silver_beige, 225))
            d.ellipse([cx + 8, y + 8, cx + 14, y + 14], fill=(*silver_beige, 225))
            ed.ellipse([cx - 12, y - 12, cx + 12, y + 12], fill=235)

    if mode == "bodice":
        # Center-front vertical embroidery band (u=0.5 -> x=W//2) + collar embroidery near top
        draw_floral_vine_vertical(W // 2, int(H * 0.06), H, band_w=34)
        # Neckline embroidery halo across front chest (u in 0.30..0.70, top of image y in 0..85)
        for x in range(int(W * 0.30), int(W * 0.70), 18):
            d.ellipse([x - 4, 24, x + 4, 32], fill=(*cream, 240))
            d.ellipse([x - 2, 40, x + 2, 44], fill=(*silver_beige, 220))
            ed.ellipse([x - 4, 24, x + 4, 32], fill=225)
    elif mode == "front_slit_L":
        # u=0 is center-front slit edge! Put rich vertical embroidery right along u=0..0.14
        draw_floral_vine_vertical(int(W * 0.065), 0, H, band_w=72)
    elif mode == "front_slit_R":
        # u=1 is center-front slit edge! Put rich vertical embroidery right along u=0.86..1.0
        draw_floral_vine_vertical(int(W * 0.935), 0, H, band_w=72)
    elif mode == "sleeve":
        # Cream floral embroidered cuff near v=1 (y near 0)
        d.rectangle([0, int(H * 0.02), W, int(H * 0.04)], fill=(*cream, 235))
        d.rectangle([0, int(H * 0.22), W, int(H * 0.24)], fill=(*cream, 235))
        ed.rectangle([0, int(H * 0.02), W, int(H * 0.24)], fill=150)
        for x in range(20, W, 38):
            cy = int(H * 0.13)
            d.polygon([(x, cy - 16), (x + 12, cy), (x, cy + 16), (x - 12, cy)], outline=(*cream, 248), width=2)
            d.ellipse([x - 5, cy - 5, x + 5, cy + 5], fill=(*cream, 255))
            ed.ellipse([x - 12, cy - 14, x + 12, cy + 14], fill=238)

    return save_pbr_cotton_maps(key, img, emb, weave, rough_base=0.76, emb_rough=0.52, normal_strength=1.22)


def generate_05_mustard_tex(key, seed=8501):
    """Rich warm mustard/ochre yellow matte cotton-linen for Design 08-05."""
    W, H = 512, 512
    weave = make_textile_weave(H, W, kind="linen", seed=seed)
    soft_var = value_noise_2d(H, W, 12, 12, seed=seed + 3) - 0.5
    base = (216, 158, 44)  # Warm mustard yellow
    r = base[0] + (weave - 0.5) * 16.0 + soft_var * 9.0
    g = base[1] + (weave - 0.5) * 14.0 + soft_var * 8.0
    b = base[2] + (weave - 0.5) * 10.0 + soft_var * 5.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 0)
    return save_pbr_cotton_maps(key, img, emb, weave, rough_base=0.78, emb_rough=0.65, normal_strength=1.12, tex_size=512)


def generate_05_stripe_tex(key, seed=8510):
    """Crisp grey-and-white diagonal striped cotton contrast fabric for Design 08-05."""
    W, H = 512, 512
    weave = make_textile_weave(H, W, kind="cotton", seed=seed)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    # Crisp diagonal stripes (grey #5e636b & off-white #eeede8)
    phase = ((xx + yy * 0.85) / 14.0) % 1.0
    is_grey = (phase < 0.46).astype(np.float32)
    r = (94 * is_grey + 238 * (1.0 - is_grey)) + (weave - 0.5) * 12.0
    g = (98 * is_grey + 237 * (1.0 - is_grey)) + (weave - 0.5) * 12.0
    b = (106 * is_grey + 232 * (1.0 - is_grey)) + (weave - 0.5) * 11.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 0)
    return save_pbr_cotton_maps(key, img, emb, weave, rough_base=0.76, emb_rough=0.64, normal_strength=1.08, tex_size=512)


def generate_06_blockprint_jacket_tex(key, cuff_mode=False, seed=8601):
    """
    Deep charcoal-navy hand-block-printed cotton (Ajrakh/Kalamkari diamond-floral motifs
    in terracotta-rust, mustard-ochre, and warm cream) with ornate front-edge & hem borders.
    """
    W, H = (512, 512) if cuff_mode else (1024, 1024)
    weave = make_textile_weave(H, W, kind="cotton", seed=seed)
    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 3) - 0.5
    base = (30, 38, 48)  # Deep charcoal-navy cotton
    r = base[0] + (weave - 0.5) * 12.0 + soft_var * 6.0
    g = base[1] + (weave - 0.5) * 12.0 + soft_var * 6.0
    b = base[2] + (weave - 0.5) * 14.0 + soft_var * 6.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    rust = (196, 94, 62)
    ochre = (212, 156, 74)
    cream = (232, 220, 198)
    teal_dk = (48, 76, 86)

    # All-over Ajrakh/Kalamkari diamond block-print lattice
    cols = 10 if cuff_mode else 18
    rows = 10 if cuff_mode else 18
    cw = W / cols
    ch = H / rows
    for ri in range(rows):
        cy = int((ri + 0.5) * ch)
        shift = int(cw * 0.5) if (ri % 2 == 1) else 0
        for ci in range(cols):
            cx = (int((ci + 0.5) * cw) + shift) % W
            dw = int(cw * 0.36)
            dh = int(ch * 0.38)
            pts = [(cx, cy - dh), (cx + dw, cy), (cx, cy + dh), (cx - dw, cy)]
            d.polygon(pts, fill=(*teal_dk, 175), outline=(*cream, 220))
            ed.polygon(pts, fill=120)
            idw, idh = max(4, dw // 2), max(4, dh // 2)
            ipts = [(cx, cy - idh), (cx + idw, cy), (cx, cy + idh), (cx - idw, cy)]
            d.polygon(ipts, fill=(*(rust if (ci + ri) % 2 == 0 else ochre), 235), outline=(*cream, 235))
            d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=(*cream, 250))
            ed.ellipse([cx - idw, cy - idh, cx + idw, cy + idh], fill=175)

    def draw_ornate_border_h(y0, y1):
        h = max(10, y1 - y0)
        d.rectangle([0, y0, W, y1], fill=(*rust, 255))
        d.rectangle([0, y0, W, y0 + 4], fill=(*cream, 255))
        d.rectangle([0, y1 - 4, W, y1], fill=(*cream, 255))
        d.rectangle([0, y0 + 6, W, y1 - 6], fill=(38, 44, 52, 245))
        ed.rectangle([0, y0, W, y1], fill=190)
        mid = (y0 + y1) // 2
        step = max(22, int(h * 0.62))
        rad = max(5, int(h * 0.24))
        for x in range(step // 2, W, step):
            d.polygon([(x, mid - rad), (x + rad, mid), (x, mid + rad), (x - rad, mid)],
                      fill=(*ochre, 250), outline=(*cream, 255))
            d.ellipse([x - 3, mid - 3, x + 3, mid + 3], fill=(*rust, 255))
            ed.ellipse([x - rad, mid - rad, x + rad, mid + rad], fill=230)

    if cuff_mode:
        draw_ornate_border_h(int(H * 0.02), int(H * 0.22))
    else:
        # Wide ornate hem border at bottom (v=0 -> y=H)
        draw_ornate_border_h(int(H * 0.895), int(H * 0.985))
        # Bold ornate vertical borders along BOTH open front edges (u near 0 and u near 1)!
        bw = 42
        for x0, x1 in ((0, bw), (W - bw, W)):
            d.rectangle([x0, 0, x1, H], fill=(*rust, 255))
            d.rectangle([x0 + 5, 0, x1 - 5, H], fill=(38, 44, 52, 248))
            d.line([(x0 + 2, 0), (x0 + 2, H)], fill=(*cream, 255), width=2)
            d.line([(x1 - 2, 0), (x1 - 2, H)], fill=(*cream, 255), width=2)
            ed.rectangle([x0, 0, x1, H], fill=200)
            mx = (x0 + x1) // 2
            for y in range(16, H, 28):
                d.polygon([(mx, y - 9), (mx + 10, y), (mx, y + 9), (mx - 10, y)],
                          fill=(*ochre, 252), outline=(*cream, 255))
                d.ellipse([mx - 3, y - 3, mx + 3, y + 3], fill=(*rust, 255))
                ed.ellipse([mx - 9, y - 9, mx + 9, y + 9], fill=235)

    return save_pbr_cotton_maps(key, img, emb, weave, rough_base=0.74, emb_rough=0.56, normal_strength=1.20)


def generate_solid_cotton_tex(key, base_rgb, weave_kind="twill", rough_base=0.78, seed=8701):
    W, H = 512, 512
    weave = make_textile_weave(H, W, kind=weave_kind, seed=seed)
    soft_var = value_noise_2d(H, W, 12, 12, seed=seed + 2) - 0.5
    r = base_rgb[0] + (weave - 0.5) * 12.0 + soft_var * 6.0
    g = base_rgb[1] + (weave - 0.5) * 12.0 + soft_var * 6.0
    b = base_rgb[2] + (weave - 0.5) * 12.0 + soft_var * 6.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 0)
    return save_pbr_cotton_maps(key, img, emb, weave, rough_base=rough_base, emb_rough=rough_base, normal_strength=0.96, tex_size=512)


# ============================================================
# GENERATE ALL BATCH 08 PBR TEXTURE SETS
# ============================================================
TEX_CREAM_TROUSER = generate_solid_cotton_tex("kurti08_cream_trouser", (236, 229, 216), "twill", 0.78, seed=8701)
TEX_DARK_TROUSER = generate_solid_cotton_tex("kurti08_dark_trouser", (32, 34, 40), "twill", 0.80, seed=8702)
TEX_CREAM_INNER = generate_solid_cotton_tex("kurti08_cream_inner", (238, 230, 216), "cotton", 0.76, seed=8703)

# 08-01 Straight-Cut Long Kurti
TEX_01_FRONT = generate_01_straight_kurti_tex("kurti08_01_front", has_placket=True, has_hem_border=True, seed=8101)
TEX_01_BACK = generate_01_straight_kurti_tex("kurti08_01_back", has_placket=False, has_hem_border=True, seed=8102)
TEX_01_BODICE = generate_01_straight_kurti_tex("kurti08_01_bodice", has_placket=True, has_hem_border=False, seed=8103)
TEX_01_SLEEVE = generate_01_sleeve_tex("kurti08_01_sleeve", seed=8104)

# 08-02 A-Line Flared Kurti
TEX_02_FLORAL = generate_02_sage_floral_tex("kurti08_02_floral", seed=8201)

# 08-03 Angrakha-Style Kurti
TEX_03_LINEN = generate_03_rose_linen_tex("kurti08_03_linen", has_hem_border=True, cuff_mode=False, seed=8301)
TEX_03_PLAIN = generate_03_rose_linen_tex("kurti08_03_plain", has_hem_border=False, cuff_mode=False, seed=8302)
TEX_03_SLEEVE = generate_03_rose_linen_tex("kurti08_03_sleeve", has_hem_border=False, cuff_mode=True, seed=8303)
TEX_03_TRIM = generate_03_trim_tex("kurti08_03_trim", seed=8304)

# 08-04 Front-Slit Long Kurti
TEX_04_BODICE = generate_04_teal_slit_tex("kurti08_04_bodice", mode="bodice", seed=8401)
TEX_04_SLIT_L = generate_04_teal_slit_tex("kurti08_04_slit_L", mode="front_slit_L", seed=8402)
TEX_04_SLIT_R = generate_04_teal_slit_tex("kurti08_04_slit_R", mode="front_slit_R", seed=8403)
TEX_04_BACK = generate_04_teal_slit_tex("kurti08_04_back", mode="back", seed=8404)
TEX_04_SLEEVE = generate_04_teal_slit_tex("kurti08_04_sleeve", mode="sleeve", seed=8405)

# 08-05 Asymmetrical Kurti
TEX_05_MUSTARD = generate_05_mustard_tex("kurti08_05_mustard", seed=8501)
TEX_05_STRIPE = generate_05_stripe_tex("kurti08_05_stripe", seed=8502)

# 08-06 Layered Jacket-Style Kurti
TEX_06_JACKET = generate_06_blockprint_jacket_tex("kurti08_06_jacket", cuff_mode=False, seed=8601)
TEX_06_SLEEVE = generate_06_blockprint_jacket_tex("kurti08_06_sleeve", cuff_mode=True, seed=8602)


def load_packed_image(filename, colorspace="sRGB"):
    path = os.path.join(TMP_TEX, filename)
    img = bpy.data.images.load(path, check_existing=True)
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    img.pack()
    return img


def make_kurti_mat(
    name,
    base_color=(1.0, 1.0, 1.0),
    roughness=0.76,
    metallic=0.0,
    sheen=0.18,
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


# Materials (authentically matte cotton/linen/twill — zero artificial silk gloss!)
MAT_CREAM_TROUSER = make_kurti_mat("Mat_Kurti08_CreamTrouser", roughness=0.78, sheen=0.14, tex_tuple=TEX_CREAM_TROUSER, uv_scale=(2.0, 3.0), normal_strength=0.45)
MAT_DARK_TROUSER = make_kurti_mat("Mat_Kurti08_DarkTrouser", roughness=0.80, sheen=0.14, tex_tuple=TEX_DARK_TROUSER, uv_scale=(2.0, 3.0), normal_strength=0.45)
MAT_CREAM_INNER = make_kurti_mat("Mat_Kurti08_CreamInner", roughness=0.76, sheen=0.16, tex_tuple=TEX_CREAM_INNER, uv_scale=(2.0, 2.0), normal_strength=0.45)
MAT_WOOD_BUTTON = make_kurti_mat("Mat_Kurti08_WoodButton", (0.24, 0.16, 0.10), roughness=0.48, metallic=0.05, sheen=0.0)
MAT_TASSEL_CREAM = make_kurti_mat("Mat_Kurti08_TasselCream", (0.90, 0.85, 0.76), roughness=0.72, sheen=0.20)
MAT_TASSEL_ROSE = make_kurti_mat("Mat_Kurti08_TasselRose", (0.76, 0.43, 0.46), roughness=0.74, sheen=0.20)

MAT_01_FRONT = make_kurti_mat("Mat_Kurti08_01_CottonFront", roughness=0.78, sheen=0.16, tex_tuple=TEX_01_FRONT, normal_strength=0.62)
MAT_01_BACK = make_kurti_mat("Mat_Kurti08_01_CottonBack", roughness=0.78, sheen=0.16, tex_tuple=TEX_01_BACK, normal_strength=0.60)
MAT_01_BODICE = make_kurti_mat("Mat_Kurti08_01_CottonBodice", roughness=0.78, sheen=0.16, tex_tuple=TEX_01_BODICE, normal_strength=0.60)
MAT_01_SLEEVE = make_kurti_mat("Mat_Kurti08_01_CottonSleeve", roughness=0.78, sheen=0.16, tex_tuple=TEX_01_SLEEVE, normal_strength=0.60)

MAT_02_FLORAL_BOD = make_kurti_mat("Mat_Kurti08_02_SageFloralBod", roughness=0.74, sheen=0.18, tex_tuple=TEX_02_FLORAL, uv_scale=(1.2, 0.9), normal_strength=0.52)
MAT_02_FLORAL_SKT = make_kurti_mat("Mat_Kurti08_02_SageFloralSkt", roughness=0.74, sheen=0.18, tex_tuple=TEX_02_FLORAL, uv_scale=(2.2, 1.4), normal_strength=0.54)
MAT_02_FLORAL_SLV = make_kurti_mat("Mat_Kurti08_02_SageFloralSlv", roughness=0.74, sheen=0.18, tex_tuple=TEX_02_FLORAL, uv_scale=(0.8, 0.9), normal_strength=0.50)

MAT_03_LINEN = make_kurti_mat("Mat_Kurti08_03_RoseLinen", roughness=0.80, sheen=0.16, tex_tuple=TEX_03_LINEN, normal_strength=0.64)
MAT_03_PLAIN = make_kurti_mat("Mat_Kurti08_03_RosePlain", roughness=0.80, sheen=0.16, tex_tuple=TEX_03_PLAIN, normal_strength=0.62)
MAT_03_SLEEVE = make_kurti_mat("Mat_Kurti08_03_RoseSleeve", roughness=0.80, sheen=0.16, tex_tuple=TEX_03_SLEEVE, normal_strength=0.62)
MAT_03_TRIM = make_kurti_mat("Mat_Kurti08_03_RoseTrim", roughness=0.62, sheen=0.22, tex_tuple=TEX_03_TRIM, uv_scale=(1.0, 2.4), normal_strength=0.68)

MAT_04_BODICE = make_kurti_mat("Mat_Kurti08_04_TealBodice", roughness=0.76, sheen=0.18, tex_tuple=TEX_04_BODICE, normal_strength=0.62)
MAT_04_SLIT_L = make_kurti_mat("Mat_Kurti08_04_TealSlitL", roughness=0.76, sheen=0.18, tex_tuple=TEX_04_SLIT_L, normal_strength=0.62)
MAT_04_SLIT_R = make_kurti_mat("Mat_Kurti08_04_TealSlitR", roughness=0.76, sheen=0.18, tex_tuple=TEX_04_SLIT_R, normal_strength=0.62)
MAT_04_BACK = make_kurti_mat("Mat_Kurti08_04_TealBack", roughness=0.76, sheen=0.18, tex_tuple=TEX_04_BACK, normal_strength=0.58)
MAT_04_SLEEVE = make_kurti_mat("Mat_Kurti08_04_TealSleeve", roughness=0.76, sheen=0.18, tex_tuple=TEX_04_SLEEVE, normal_strength=0.62)

MAT_05_MUSTARD = make_kurti_mat("Mat_Kurti08_05_MustardLinen", roughness=0.78, sheen=0.16, tex_tuple=TEX_05_MUSTARD, uv_scale=(2.0, 2.0), normal_strength=0.56)
MAT_05_STRIPE = make_kurti_mat("Mat_Kurti08_05_StripeCotton", roughness=0.76, sheen=0.16, tex_tuple=TEX_05_STRIPE, uv_scale=(2.4, 2.4), normal_strength=0.54)
MAT_05_CUFF = make_kurti_mat("Mat_Kurti08_05_StripeCuff", roughness=0.76, sheen=0.16, tex_tuple=TEX_05_STRIPE, uv_scale=(1.4, 0.7), normal_strength=0.54)

MAT_06_JACKET = make_kurti_mat("Mat_Kurti08_06_BlockPrintJacket", roughness=0.74, sheen=0.18, tex_tuple=TEX_06_JACKET, normal_strength=0.64)
MAT_06_SLEEVE = make_kurti_mat("Mat_Kurti08_06_BlockPrintSleeve", roughness=0.74, sheen=0.18, tex_tuple=TEX_06_SLEEVE, normal_strength=0.62)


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
    """
    Create an open curved garment panel (for real side slits, front slits, or jacket panels).
    sections: list of (z, cx, cy, rx, ry, back_b, front_b) from bottom (v=0) to top (v=1).
    ang_start -> ang_end in radians (e.g. -pi + 0.22 -> -0.22 for a front panel with side slits).
    """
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


def create_ribbon(name, ctrl_pts, mat, across=9, thickness=0.0022, steps_per_seg=3, subdiv=1):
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
        if idx == 0:
            tan = (Vector(spine_pts[1][0]) - p).normalized()
        elif idx == n_pts - 1:
            tan = (p - Vector(spine_pts[-2][0])).normalized()
        else:
            tan = (Vector(spine_pts[idx + 1][0]) - Vector(spine_pts[idx - 1][0])).normalized()

        out_n = Vector(nhint)
        out_n = out_n - tan * out_n.dot(tan)
        if out_n.length < 1e-4:
            out_n = Vector((0, -1, 0))
        out_n.normalize()
        side = tan.cross(out_n).normalized()

        ring = []
        for k in range(across):
            s = -1.0 + 2.0 * k / (across - 1)
            cup = -(s * s) * cup_depth
            pos = p + side * (s * hw) + out_n * (cup + thickness * 0.5)
            ring.append(bm.verts.new(pos))
        for k in range(across - 2, 0, -1):
            s = -1.0 + 2.0 * k / (across - 1)
            cup = -(s * s) * cup_depth
            pos = p + side * (s * hw) + out_n * (cup - thickness * 0.5)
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


def create_button(name, pos, rad=0.0046, mat=MAT_WOOD_BUTTON):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=rad)
    for v in bm.verts:
        v.co.y *= 0.45
        v.co += Vector(pos)
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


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


# ---- TAILORED SKINNING WEIGHT FUNCTIONS FOR KURTI SILHOUETTES ----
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


def kurti_lower_weights(co, phys_scale=0.38, z_start=0.92):
    """Smooth hip-to-calf kurti weights with directional Skirt_* physics bones and zero leg clipping."""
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

    phys_t = smoothstep(z_start, 0.28, z) * phys_scale
    if z > 0.74:
        t = smoothstep(z_start, 0.74, z) * 0.76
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
    elif z > 0.46:
        leg_share = 0.84 * (1.0 - phys_t)
        hips_share = 0.16 * (1.0 - phys_t)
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
        shin_t = smoothstep(0.46, 0.24, z)
        rem = 1.0 - phys_t
        thigh_w = rem * 0.86 * (1.0 - 0.52 * shin_t)
        shin_w = rem * 0.86 * (0.52 * shin_t)
        return {
            "Hips": rem * 0.14,
            "Thigh_L": thigh_w * w_left,
            "Thigh_R": thigh_w * w_right,
            "Shin_L": shin_w * w_left,
            "Shin_R": shin_w * w_right,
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


# ============================================================
# 3. SHARED KURTI BODICE, 3/4 SLEEVE & STRAIGHT TROUSER BUILDERS
# ============================================================
def build_straight_trousers(name, mat):
    """Tailored straight-cut Indian ankle trousers (clean straight leg, zero leg clipping)."""
    parts = []
    waist = create_loft_mesh(
        f"{name}_trouser_waist",
        [
            (0.780, 0.0,  0.006, 0.160, 0.105, 0.024, 0.005),
            (0.840, 0.0,  0.005, 0.165, 0.108, 0.026, 0.005),
            (0.890, 0.0,  0.004, 0.168, 0.110, 0.027, 0.005),
            (0.950, 0.0,  0.000, 0.143, 0.095, 0.010, 0.005),
            (1.005, 0.0, -0.004, 0.127, 0.087, 0.004, 0.005),
        ],
        mat, segs=44, subdiv=1,
    )
    assign_weights(waist, torso_weights)
    parts.append(waist)

    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        leg_pts = [
            ((sx * 0.086,  0.004, 0.875), 0.081, 0.085),
            ((sx * 0.088,  0.002, 0.680), 0.072, 0.076),
            ((sx * 0.087, -0.003, 0.460), 0.062, 0.065),
            ((sx * 0.086,  0.004, 0.260), 0.058, 0.061),
            ((sx * 0.086,  0.007, 0.096), 0.054, 0.057),
        ]
        leg_obj = create_tube_along_points(f"{name}_trouser_leg_{sname}", leg_pts, mat, segs=24, subdiv=1)
        assign_weights(leg_obj, trouser_leg_weights(sname))
        parts.append(leg_obj)
    return parts


def build_3q_sleeves(name, sleeve_mat, cuff_mat=None, radius_pad=0.0):
    """3/4 sleeves ending cleanly at mid-forearm (z=0.950), with smooth shoulder cap transition."""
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

        if cuff_mat is not None:
            cuff_pts = [
                ((sx * 0.219,  0.001, 1.000), 0.041 + radius_pad, 0.040 + radius_pad),
                ((sx * 0.224, -0.001, 0.972), 0.041 + radius_pad, 0.040 + radius_pad),
                ((sx * 0.228, -0.003, 0.946), 0.041 + radius_pad, 0.040 + radius_pad),
            ]
            cuff = create_tube_along_points(f"{name}_3qcuff_{sname}", cuff_pts, cuff_mat, segs=22, subdiv=0)
            assign_weights(cuff, aw)
            parts.append(cuff)
    return parts


def make_kurti_bodice_sculpt(front_dip=0.092, back_dip=0.048, v_neck=False):
    def _sculpt(x, y, z, ca, sa):
        # Natural bust shaping
        if sa < -0.08:
            for sx in (1.0, -1.0):
                dx = (x - sx * 0.064) / 0.068
                dz = (z - 1.195) / 0.072
                d2 = dx * dx + dz * dz
                if d2 < 1.0:
                    y -= ((1.0 - d2) ** 1.85) * 0.042
        # Clean sculpted collarbone neckline cut (U-neck or crisp V-neck)
        if z > 1.200:
            t_top = smoothstep(1.200, 1.348, z)
            if sa > 0.16 and abs(x) < 0.098:
                w_b = smoothstep(0.098, 0.008, abs(x)) * smoothstep(0.16, 0.58, sa)
                z -= back_dip * w_b * t_top
            elif sa < -0.10 and abs(x) < 0.106:
                if v_neck:
                    w_v = max(0.0, 1.0 - abs(x) / 0.094) * smoothstep(-0.10, -0.52, sa)
                    z -= (front_dip + 0.048) * w_v * t_top
                else:
                    w_f = smoothstep(0.106, 0.008, abs(x)) * smoothstep(-0.10, -0.52, sa)
                    z -= (front_dip + 0.026) * w_f * t_top
        return (x, y, z)
    return _sculpt


# ============================================================
# 4. SIX UNIQUE BATCH 08 KURTI & INDIAN TUNIC DESIGNS
# ============================================================

# ------------------------------------------------------------
# DESIGN 01: STRAIGHT-CUT LONG KURTI (Cream Cotton, Side Slits, Geometric Placket)
# ------------------------------------------------------------
def build_kurti_01_straight_cut():
    name = "kurti_01_straight_cut"
    parts = []
    parts.extend(build_straight_trousers(name, MAT_CREAM_TROUSER))
    parts.extend(build_3q_sleeves(name, MAT_01_SLEEVE))

    # Upper torso (from side-slit top z=0.835 up to shoulders z=1.348)
    upper_sec = [
        (0.835, 0.0,  0.004, 0.180, 0.122, 0.024, 0.010),
        (0.920, 0.0,  0.001, 0.165, 0.112, 0.016, 0.010),
        (1.020, 0.0, -0.003, 0.145, 0.098, 0.007, 0.010),
        (1.110, 0.0, -0.005, 0.148, 0.100, 0.005, 0.012),
        (1.195, 0.0, -0.007, 0.156, 0.107, 0.005, 0.015),
        (1.268, 0.0, -0.004, 0.155, 0.097, 0.004, 0.010),
        (1.324, 0.0, -0.001, 0.140, 0.080, 0.003, 0.005),
        (1.348, 0.0,  0.001, 0.114, 0.067, 0.003, 0.003),
    ]
    upper = create_loft_mesh(
        f"{name}_upper", upper_sec, MAT_01_BODICE, segs=60, subdiv=1,
        sculpt_fn=make_kurti_bodice_sculpt(front_dip=0.078, back_dip=0.044, v_neck=False),
    )
    assign_weights(upper, lambda co: kurti_lower_weights(co, 0.18, z_start=0.92))
    parts.append(upper)

    # Lower Straight Panels with REAL 3D SIDE SLITS (z=0.340 -> z=0.840)
    lower_sec = [
        (0.340, 0.0, 0.005, 0.194, 0.140, 0.022, 0.014),
        (0.460, 0.0, 0.005, 0.191, 0.137, 0.022, 0.013),
        (0.585, 0.0, 0.005, 0.188, 0.133, 0.023, 0.012),
        (0.710, 0.0, 0.005, 0.184, 0.128, 0.024, 0.011),
        (0.840, 0.0, 0.004, 0.180, 0.122, 0.024, 0.010),
    ]

    def sculpt_slit_straight(x, y, z, ca, sa, u):
        t_hem = smoothstep(0.840, 0.340, z)
        # Subtle crisp cotton vertical fall fold
        f = math.sin(u * math.pi * 6.0) * 0.006 * t_hem
        # Slight side-slit opening flare near hem so slit reads clearly from side!
        edge_dist = min(u, 1.0 - u)
        slit_flare = smoothstep(0.18, 0.0, edge_dist) * 0.012 * t_hem
        return (x * (1.0 + f), y * (1.0 + f) + (slit_flare * (-1.0 if sa < 0 else 1.0)), z)

    # Front panel (-pi + 0.18 to -0.18) -> clean side slit gaps at 0 and -pi!
    front_p = create_open_arc_panel(
        f"{name}_front_panel", lower_sec, -math.pi + 0.18, -0.18, MAT_01_FRONT,
        cols=38, subdiv=1, sculpt_fn=sculpt_slit_straight,
    )
    assign_weights(front_p, lambda co: kurti_lower_weights(co, 0.36, z_start=0.86))
    parts.append(front_p)

    # Back panel (0.18 to pi - 0.18)
    back_p = create_open_arc_panel(
        f"{name}_back_panel", lower_sec, 0.18, math.pi - 0.18, MAT_01_BACK,
        cols=38, subdiv=1, sculpt_fn=sculpt_slit_straight,
    )
    assign_weights(back_p, lambda co: kurti_lower_weights(co, 0.36, z_start=0.86))
    parts.append(back_p)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 02: A-LINE FLARED KURTI (Sage Green Floral, V-Neck, Waist Gathers)
# ------------------------------------------------------------
def build_kurti_02_a_line():
    name = "kurti_02_a_line"
    parts = []
    parts.extend(build_straight_trousers(name, MAT_CREAM_TROUSER))
    parts.extend(build_3q_sleeves(name, MAT_02_FLORAL_SLV))

    # Fitted sage-floral bodice with V-neck (z=1.035 -> 1.348)
    bod_sec = [
        (1.035, 0.0, -0.004, 0.133, 0.092, 0.005, 0.009),
        (1.115, 0.0, -0.005, 0.143, 0.098, 0.005, 0.011),
        (1.195, 0.0, -0.007, 0.153, 0.106, 0.005, 0.014),
        (1.268, 0.0, -0.004, 0.154, 0.096, 0.004, 0.010),
        (1.324, 0.0, -0.001, 0.139, 0.079, 0.003, 0.005),
        (1.348, 0.0,  0.001, 0.113, 0.066, 0.003, 0.003),
    ]
    bodice = create_loft_mesh(
        f"{name}_bodice", bod_sec, MAT_02_FLORAL_BOD, segs=58, subdiv=1,
        sculpt_fn=make_kurti_bodice_sculpt(front_dip=0.092, back_dip=0.056, v_neck=True),
    )
    assign_weights(bodice, torso_weights)
    parts.append(bodice)

    # Generous A-Line Flared Skirt with soft waist gathers (z=0.355 -> z=1.038)
    aline_sec = [
        (0.355, 0.0,  0.005, 0.292, 0.236, 0.032, 0.022),
        (0.475, 0.0,  0.005, 0.264, 0.210, 0.030, 0.020),
        (0.600, 0.0,  0.005, 0.234, 0.182, 0.028, 0.017),
        (0.730, 0.0,  0.005, 0.204, 0.154, 0.025, 0.014),
        (0.860, 0.0,  0.003, 0.175, 0.126, 0.020, 0.012),
        (0.955, 0.0, -0.001, 0.152, 0.106, 0.010, 0.010),
        (1.038, 0.0, -0.004, 0.133, 0.092, 0.005, 0.009),
    ]

    def sculpt_aline(x, y, z, ca, sa):
        t_hem = smoothstep(1.038, 0.355, z)
        ang = math.atan2(y, x)
        # Soft waist gathers radiating into flowing A-line folds!
        g = (
            math.sin(ang * 14.0 + 0.2) * 0.036
            + math.sin(ang * 24.0 - 0.4) * 0.014
            + math.cos(ang * 7.0) * 0.008
        ) * (0.18 + 0.82 * (t_hem ** 0.72))
        return (x * (1.0 + g), y * (1.0 + g), z)

    skirt = create_loft_mesh(f"{name}_aline_skirt", aline_sec, MAT_02_FLORAL_SKT, segs=96, subdiv=1, sculpt_fn=sculpt_aline)
    assign_weights(skirt, lambda co: kurti_lower_weights(co, 0.46, z_start=1.00))
    parts.append(skirt)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 03: ANGRAKHA-STYLE KURTI (Dusty Rose Linen, Wrap Panel, Side Tassels)
# ------------------------------------------------------------
def build_kurti_03_angrakha():
    name = "kurti_03_angrakha"
    parts = []
    parts.extend(build_straight_trousers(name, MAT_CREAM_TROUSER))
    parts.extend(build_3q_sleeves(name, MAT_03_SLEEVE))

    # 1. Base Inner Kurti & Back Shell (gentle A-line dusty rose linen, z=0.350 -> 1.348)
    base_sec = [
        (0.350, 0.0,  0.005, 0.224, 0.172, 0.026, 0.016),
        (0.490, 0.0,  0.005, 0.208, 0.156, 0.025, 0.014),
        (0.640, 0.0,  0.005, 0.192, 0.140, 0.024, 0.012),
        (0.790, 0.0,  0.004, 0.178, 0.124, 0.022, 0.010),
        (0.920, 0.0,  0.001, 0.156, 0.106, 0.014, 0.010),
        (1.025, 0.0, -0.003, 0.138, 0.094, 0.006, 0.010),
        (1.115, 0.0, -0.005, 0.146, 0.100, 0.005, 0.012),
        (1.195, 0.0, -0.007, 0.154, 0.106, 0.005, 0.015),
        (1.268, 0.0, -0.004, 0.154, 0.096, 0.004, 0.010),
        (1.324, 0.0, -0.001, 0.139, 0.079, 0.003, 0.005),
        (1.348, 0.0,  0.001, 0.113, 0.066, 0.003, 0.003),
    ]

    def sculpt_ang_base(x, y, z, ca, sa):
        x, y, z = make_kurti_bodice_sculpt(front_dip=0.102, back_dip=0.052, v_neck=True)(x, y, z, ca, sa)
        if z < 1.02:
            t_hem = smoothstep(1.02, 0.350, z)
            ang = math.atan2(y, x)
            g = math.sin(ang * 12.0) * 0.016 * t_hem
            return (x * (1.0 + g), y * (1.0 + g), z)
        return (x, y, z)

    base_shell = create_loft_mesh(f"{name}_base", base_sec, MAT_03_LINEN, segs=72, subdiv=1, sculpt_fn=sculpt_ang_base)
    assign_weights(base_shell, lambda co: kurti_lower_weights(co, 0.38, z_start=0.98))
    parts.append(base_shell)

    # 2. SEPARATE 3D OVERLAPPING WRAP-FRONT ANGRAKHA PANEL!
    # Sweeps from model's right side (-x) across chest to left waist (+x, z=1.02),
    # then curves gracefully back down across the front to right hem (-x, z=0.40),
    # exposing the inner hem panel underneath on the lower-left front!
    n_rows, n_cols = 20, 28
    mesh = bpy.data.meshes.new(f"{name}_wrap_panel")
    wrap_obj = bpy.data.objects.new(f"{name}_wrap_panel", mesh)
    bpy.context.collection.objects.link(wrap_obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    def sample_body_r(z_val):
        if z_val < 1.025:
            u = smoothstep(0.350, 1.025, z_val)
            rx = 0.238 * (1.0 - u) + 0.148 * u
            ry = 0.186 * (1.0 - u) + 0.104 * u
            cy = 0.005 * (1.0 - u) - 0.003 * u
            fb = 0.020 * (1.0 - u) + 0.012 * u
        else:
            u = smoothstep(1.025, 1.320, z_val)
            rx = 0.148 * (1.0 - u) + 0.156 * math.sin(u * math.pi) * 0.10 + 0.142 * u
            ry = 0.104 * (1.0 - u) + 0.088 * u
            cy = -0.003 * (1.0 - u) - 0.005 * u
            fb = 0.015
        return cy, rx, ry, fb

    grid = []
    edge_pts_3d = []
    for ri in range(n_rows):
        tv = ri / float(n_rows - 1)  # 0 = bottom (z=0.395), 1 = top (z=1.315)
        z_val = 0.395 + tv * (1.315 - 0.395)
        cy, rx, ry, fb = sample_body_r(z_val)

        ang_right_seam = -math.pi + 0.10
        if z_val >= 1.02:
            k = smoothstep(1.02, 1.315, z_val)
            ang_edge = -0.34 * (1.0 - k) + (-math.pi * 0.5 - 0.44) * k
        else:
            k = smoothstep(1.02, 0.395, z_val)
            # Sweeping curved Angrakha overlap across the lower front!
            ang_edge = -0.34 - 2.08 * (k ** 1.15)

        row = []
        for ci in range(n_cols):
            tu = ci / float(n_cols - 1)
            ang = ang_right_seam + tu * (ang_edge - ang_right_seam)
            ca, sa = math.cos(ang), math.sin(ang)
            x = rx * ca
            y = cy + ry * sa
            if sa < 0.0:
                y -= fb * ((-sa) ** 1.5)
                for sx in (1.0, -1.0):
                    dx = (x - sx * 0.064) / 0.072
                    dz = (z_val - 1.195) / 0.076
                    d2 = dx * dx + dz * dz
                    if d2 < 1.0:
                        y -= ((1.0 - d2) ** 1.8) * 0.044
            lift = smoothstep(0.68, 1.0, tu) * 0.010
            x += ca * lift
            y += sa * lift
            vtx = bm.verts.new((x, y, z_val))
            row.append(vtx)
            if ci == n_cols - 1:
                # Offset embroidered trim cleanly +0.005m outside the wrap edge so it never clips!
                edge_pts_3d.append(((x + ca * 0.005, y + sa * 0.005, z_val), 0.013, (ca, sa, 0.05), 0.002))
        grid.append(row)

    for ri in range(n_rows - 1):
        v0 = ri / float(n_rows - 1)
        v1 = (ri + 1) / float(n_rows - 1)
        for ci in range(n_cols - 1):
            u0 = ci / float(n_cols - 1)
            u1 = (ci + 1) / float(n_cols - 1)
            f = bm.faces.new((grid[ri][ci], grid[ri][ci + 1], grid[ri + 1][ci + 1], grid[ri + 1][ci]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    wrap_obj.data.materials.append(MAT_03_PLAIN)
    mod = wrap_obj.modifiers.new("Subsurf", 'SUBSURF')
    mod.levels = 1
    mod.render_levels = 1
    bpy.context.view_layer.objects.active = wrap_obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    assign_weights(wrap_obj, lambda co: kurti_lower_weights(co, 0.42, z_start=0.98))
    parts.append(wrap_obj)

    # 3. 3D Embroidered Trim Ribbon along the ENTIRE Angrakha diagonal & curved overlap edge!
    trim_ribbon = create_ribbon(f"{name}_overlap_trim", edge_pts_3d, MAT_03_TRIM, across=7, thickness=0.0030, steps_per_seg=2, subdiv=1)
    assign_weights(trim_ribbon, lambda co: kurti_lower_weights(co, 0.42, z_start=0.98))
    parts.append(trim_ribbon)

    # 4. Left-Waist Angrakha Side Tie-Up & 3 Staggered Hanging Bell Tassels (model's left side, +x!)
    knot_pt = (0.148, -0.056, 1.022)
    bow_pts = [
        ((knot_pt[0] - 0.014, knot_pt[1] - 0.014, knot_pt[2] + 0.006), 0.0036, 0.0036),
        ((knot_pt[0] + 0.006, knot_pt[1] - 0.006, knot_pt[2]),         0.0054, 0.0054),
        ((knot_pt[0] + 0.016, knot_pt[1] + 0.010, knot_pt[2] - 0.005), 0.0036, 0.0036),
    ]
    bow = create_tube_along_points(f"{name}_side_bow", bow_pts, MAT_TASSEL_ROSE, segs=8, cap_start=True, cap_end=True, subdiv=0)
    assign_weights(bow, torso_weights)
    parts.append(bow)

    for ti, (dx, dy, clen, mat_t) in enumerate((
        (0.012, -0.016, 0.095, MAT_TASSEL_CREAM),
        (0.024, -0.006, 0.148, MAT_TASSEL_ROSE),
        (0.018,  0.006, 0.198, MAT_TASSEL_CREAM),
    )):
        tas = create_tassel_bell(
            f"{name}_side_tassel_{ti}",
            (knot_pt[0] + dx, knot_pt[1] + dy, knot_pt[2]),
            0.024, 0.0105, mat_t, cord_len=clen,
        )
        assign_weights(tas, lambda co: kurti_lower_weights(co, 0.30, z_start=1.00))
        parts.append(tas)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 04: FRONT-SLIT LONG KURTI (Deep Teal/Indigo, Center Front Slit + Cream Inner Layer)
# ------------------------------------------------------------
def build_kurti_04_front_slit():
    name = "kurti_04_front_slit"
    parts = []
    parts.extend(build_straight_trousers(name, MAT_CREAM_TROUSER))
    parts.extend(build_3q_sleeves(name, MAT_04_SLEEVE))

    # Cream inner kurti layer visible inside the center-front slit (z=0.415 -> z=0.840)
    inner_sec = [
        (0.415, 0.0, 0.004, 0.172, 0.122, 0.016, 0.010),
        (0.560, 0.0, 0.004, 0.172, 0.120, 0.018, 0.010),
        (0.700, 0.0, 0.004, 0.172, 0.118, 0.020, 0.009),
        (0.840, 0.0, 0.004, 0.170, 0.114, 0.020, 0.008),
    ]
    inner_layer = create_loft_mesh(f"{name}_cream_inner", inner_sec, MAT_01_BACK, segs=48, subdiv=1)
    assign_weights(inner_layer, lambda co: kurti_lower_weights(co, 0.24, z_start=0.86))
    parts.append(inner_layer)

    # Upper deep teal embroidered bodice & waist (z=0.795 -> z=1.348)
    upper_sec = [
        (0.795, 0.0,  0.004, 0.184, 0.128, 0.024, 0.012),
        (0.910, 0.0,  0.001, 0.164, 0.114, 0.016, 0.011),
        (1.020, 0.0, -0.003, 0.143, 0.098, 0.007, 0.010),
        (1.110, 0.0, -0.005, 0.147, 0.100, 0.005, 0.012),
        (1.195, 0.0, -0.007, 0.155, 0.107, 0.005, 0.015),
        (1.268, 0.0, -0.004, 0.155, 0.097, 0.004, 0.010),
        (1.324, 0.0, -0.001, 0.140, 0.080, 0.003, 0.005),
        (1.348, 0.0,  0.001, 0.114, 0.067, 0.003, 0.003),
    ]
    upper = create_loft_mesh(
        f"{name}_upper", upper_sec, MAT_04_BODICE, segs=60, subdiv=1,
        sculpt_fn=make_kurti_bodice_sculpt(front_dip=0.082, back_dip=0.044, v_neck=False),
    )
    assign_weights(upper, lambda co: kurti_lower_weights(co, 0.16, z_start=0.92))
    parts.append(upper)

    # Lower 3-Panel Split Construction (z=0.300 -> z=0.800):
    lower_sec = [
        (0.300, 0.0, 0.005, 0.214, 0.154, 0.026, 0.018),
        (0.425, 0.0, 0.005, 0.206, 0.148, 0.026, 0.016),
        (0.550, 0.0, 0.005, 0.198, 0.141, 0.025, 0.014),
        (0.675, 0.0, 0.005, 0.191, 0.135, 0.025, 0.013),
        (0.800, 0.0, 0.004, 0.184, 0.128, 0.024, 0.012),
    ]

    def sculpt_front_slit(side_sign):
        def _fn(x, y, z, ca, sa, u):
            t_hem = smoothstep(0.800, 0.300, z)
            slit_open = 0.034 * t_hem * smoothstep(0.55, 0.0, u if side_sign > 0 else (1.0 - u))
            x_mod = x + side_sign * slit_open
            y_mod = y - 0.008 * t_hem * smoothstep(0.45, 0.0, u if side_sign > 0 else (1.0 - u))
            return (x_mod, y_mod, z)
        return _fn

    fl_panel = create_open_arc_panel(
        f"{name}_front_L", lower_sec, -math.pi * 0.5 + 0.09, -0.14, MAT_04_SLIT_L,
        cols=24, subdiv=1, sculpt_fn=sculpt_front_slit(1.0),
    )
    assign_weights(fl_panel, lambda co: kurti_lower_weights(co, 0.44, z_start=0.82))
    parts.append(fl_panel)

    fr_panel = create_open_arc_panel(
        f"{name}_front_R", lower_sec, -math.pi + 0.14, -math.pi * 0.5 - 0.09, MAT_04_SLIT_R,
        cols=24, subdiv=1, sculpt_fn=sculpt_front_slit(-1.0),
    )
    assign_weights(fr_panel, lambda co: kurti_lower_weights(co, 0.44, z_start=0.82))
    parts.append(fr_panel)

    back_panel = create_open_arc_panel(
        f"{name}_back_panel", lower_sec, 0.14, math.pi - 0.14, MAT_04_BACK,
        cols=38, subdiv=1,
    )
    assign_weights(back_panel, lambda co: kurti_lower_weights(co, 0.38, z_start=0.82))
    parts.append(back_panel)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 05: ASYMMETRICAL KURTI (Mustard Yellow + Grey-White Striped Layers)
# ------------------------------------------------------------
def build_kurti_05_asymmetrical():
    name = "kurti_05_asymmetrical"
    parts = []
    parts.extend(build_straight_trousers(name, MAT_CREAM_TROUSER))
    parts.extend(build_3q_sleeves(name, MAT_05_MUSTARD, cuff_mat=MAT_05_CUFF))

    # 1. Mustard Yellow Upper Bodice with crisp V-notch neckline & 5-button placket
    bod_sec = [
        (1.020, 0.0, -0.003, 0.142, 0.097, 0.006, 0.010),
        (1.110, 0.0, -0.005, 0.147, 0.100, 0.005, 0.012),
        (1.195, 0.0, -0.007, 0.155, 0.107, 0.005, 0.015),
        (1.268, 0.0, -0.004, 0.154, 0.096, 0.004, 0.010),
        (1.324, 0.0, -0.001, 0.139, 0.079, 0.003, 0.005),
        (1.348, 0.0,  0.001, 0.113, 0.066, 0.003, 0.003),
    ]
    bodice = create_loft_mesh(
        f"{name}_bodice", bod_sec, MAT_05_MUSTARD, segs=58, subdiv=1,
        sculpt_fn=make_kurti_bodice_sculpt(front_dip=0.090, back_dip=0.048, v_neck=True),
    )
    assign_weights(bodice, torso_weights)
    parts.append(bodice)

    # 5 dark wooden placket buttons down center-front chest
    for bi in range(5):
        bz = 1.224 - bi * 0.030
        by = -0.142 if bz > 1.15 else -0.129
        btn = create_button(f"{name}_btn_{bi}", (0.0, by, bz), rad=0.0044, mat=MAT_WOOD_BUTTON)
        assign_weights(btn, torso_weights)
        parts.append(btn)

    # 2. INNER GREY-AND-WHITE DIAGONAL STRIPED ASYMMETRICAL UNDER-TUNIC LAYER!
    n_rings, n_segs = 14, 88
    st_mesh = bpy.data.meshes.new(f"{name}_striped_under")
    st_obj = bpy.data.objects.new(f"{name}_striped_under", st_mesh)
    bpy.context.collection.objects.link(st_obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rings = []
    for ri in range(n_rings):
        t = ri / float(n_rings - 1)
        ring = []
        for si in range(n_segs):
            ang = math.pi * 0.5 + 2.0 * math.pi * si / n_segs
            ca, sa = math.cos(ang), math.sin(ang)
            z_hem = 0.50 - 0.15 * max(0.0, -sa) ** 1.5 - 0.21 * max(0.0, sa) ** 1.5
            z = 1.030 * (1.0 - t) + z_hem * t
            drop = max(0.0, 1.030 - z)
            rx = 0.140 + 0.180 * (drop ** 0.90)
            ry = 0.095 + 0.145 * (drop ** 0.90)
            x = rx * ca
            y = (-0.003 * (1.0 - t) + 0.005 * t) + ry * sa
            if sa > 0.0:
                y += (0.006 + 0.022 * t) * (sa ** 1.4)
            else:
                y -= (0.009 + 0.012 * t) * ((-sa) ** 1.4)
            g = math.sin(ang * 14.0) * 0.022 * (t ** 0.8)
            ring.append(bm.verts.new((x * (1.0 + g), y * (1.0 + g), z)))
        rings.append(ring)

    for ri in range(n_rings - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        v0, v1 = 1.0 - ri / float(n_rings - 1), 1.0 - (ri + 1) / float(n_rings - 1)
        for si in range(n_segs):
            ni = (si + 1) % n_segs
            f = bm.faces.new((r0[si], r0[ni], r1[ni], r1[si]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (si / n_segs, v0)
            f.loops[1][uv_layer].uv = ((si + 1) / n_segs, v0)
            f.loops[2][uv_layer].uv = ((si + 1) / n_segs, v1)
            f.loops[3][uv_layer].uv = (si / n_segs, v1)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(st_mesh)
    bm.free()
    st_obj.data.materials.append(MAT_05_STRIPE)
    mod = st_obj.modifiers.new("Subsurf", 'SUBSURF')
    mod.levels = 1
    mod.render_levels = 1
    bpy.context.view_layer.objects.active = st_obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    assign_weights(st_obj, lambda co: kurti_lower_weights(co, 0.44, z_start=1.00))
    parts.append(st_obj)

    # 3. OUTER MUSTARD YELLOW ASYMMETRICAL HANDKERCHIEF LAYER!
    out_mesh = bpy.data.meshes.new(f"{name}_mustard_outer")
    out_obj = bpy.data.objects.new(f"{name}_mustard_outer", out_mesh)
    bpy.context.collection.objects.link(out_obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rings = []
    for ri in range(n_rings):
        t = ri / float(n_rings - 1)
        ring = []
        for si in range(n_segs):
            ang = math.pi * 0.5 + 2.0 * math.pi * si / n_segs
            ca, sa = math.cos(ang), math.sin(ang)
            if sa <= 0.0:
                z_hem = 0.58 - 0.23 * (abs(ca) ** 1.25) - 0.03 * max(0.0, -ca)
            else:
                z_hem = 0.49 + 0.11 * ca - 0.08 * (ca * ca)

            z = 1.028 * (1.0 - t) + z_hem * t
            drop = max(0.0, 1.028 - z)
            rx = 0.146 + 0.225 * (drop ** 0.88)
            ry = 0.102 + 0.180 * (drop ** 0.88)
            x = rx * ca
            y = (-0.003 * (1.0 - t) + 0.005 * t) + ry * sa
            if sa > 0.0:
                y += (0.007 + 0.026 * t) * (sa ** 1.4)
            else:
                y -= (0.010 + 0.018 * t) * ((-sa) ** 1.4)
            g = (math.sin(ang * 14.0 + 0.3) * 0.030 + math.sin(ang * 22.0) * 0.010) * (0.14 + 0.86 * (t ** 0.78))
            ring.append(bm.verts.new((x * (1.0 + g), y * (1.0 + g), z)))
        rings.append(ring)

    for ri in range(n_rings - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        v0, v1 = 1.0 - ri / float(n_rings - 1), 1.0 - (ri + 1) / float(n_rings - 1)
        for si in range(n_segs):
            ni = (si + 1) % n_segs
            f = bm.faces.new((r0[si], r0[ni], r1[ni], r1[si]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (si / n_segs, v0)
            f.loops[1][uv_layer].uv = ((si + 1) / n_segs, v0)
            f.loops[2][uv_layer].uv = ((si + 1) / n_segs, v1)
            f.loops[3][uv_layer].uv = (si / n_segs, v1)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(out_mesh)
    bm.free()
    out_obj.data.materials.append(MAT_05_MUSTARD)
    mod = out_obj.modifiers.new("Subsurf", 'SUBSURF')
    mod.levels = 1
    mod.render_levels = 1
    bpy.context.view_layer.objects.active = out_obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    assign_weights(out_obj, lambda co: kurti_lower_weights(co, 0.50, z_start=1.00))
    parts.append(out_obj)

    # 4. SIGNATURE DIAGONAL STRIPED TRIANGULAR WEDGE INSET PANEL (z=0.52 -> z=1.08, +x front!)
    # Starts as a sleek diagonal point below the placket and flares gracefully downward-right!
    wr, wc = 12, 18
    w_mesh = bpy.data.meshes.new(f"{name}_striped_wedge")
    w_obj = bpy.data.objects.new(f"{name}_striped_wedge", w_mesh)
    bpy.context.collection.objects.link(w_obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    w_grid = []
    for ri in range(wr):
        tv = ri / float(wr - 1)  # 0 = bottom diagonal edge, 1 = top apex
        z_base = 0.54 + tv * (1.075 - 0.54)
        drop = max(0.0, 1.075 - z_base)
        rx = 0.148 + 0.232 * (drop ** 0.88)
        ry = 0.105 + 0.186 * (drop ** 0.88)
        # Angular width tapers from wide at bottom (-pi/2 -> -0.35) to a crisp point at top (-pi/2 -> -pi/2+0.04)!
        ang_l = -math.pi * 0.50
        ang_r = -math.pi * 0.50 + 0.04 + (1.0 - tv) * 1.12
        row = []
        for ci in range(wc):
            tu = ci / float(wc - 1)
            ang = ang_l + tu * (ang_r - ang_l)
            ca, sa = math.cos(ang), math.sin(ang)
            # Slanted diagonal hem at bottom (rises slightly toward outer right edge)
            z_mod = z_base + (1.0 - tv) * tu * 0.09
            x = rx * ca
            y = -0.002 + ry * sa - (0.014 + 0.018 * (1.0 - tv)) * ((-sa) ** 1.4) - 0.006
            fold = math.sin(tu * math.pi * 5.0) * 0.008 * (1.0 - tv)
            row.append(bm.verts.new((x * (1.0 + fold), y * (1.0 + fold), z_mod)))
        w_grid.append(row)

    for ri in range(wr - 1):
        v0, v1 = ri / float(wr - 1), (ri + 1) / float(wr - 1)
        for ci in range(wc - 1):
            u0, u1 = ci / float(wc - 1), (ci + 1) / float(wc - 1)
            f = bm.faces.new((w_grid[ri][ci], w_grid[ri][ci + 1], w_grid[ri + 1][ci + 1], w_grid[ri + 1][ci]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(w_mesh)
    bm.free()
    w_obj.data.materials.append(MAT_05_STRIPE)
    mod = w_obj.modifiers.new("Subsurf", 'SUBSURF')
    mod.levels = 1
    mod.render_levels = 1
    bpy.context.view_layer.objects.active = w_obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    assign_weights(w_obj, lambda co: kurti_lower_weights(co, 0.48, z_start=1.00))
    parts.append(w_obj)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 06: LAYERED JACKET-STYLE KURTI (Charcoal-Navy Block-Print Open Jacket + Cream Inner + Dark Trousers)
# ------------------------------------------------------------
def build_kurti_06_layered_jacket():
    name = "kurti_06_layered_jacket"
    parts = []
    # Dark charcoal-black straight trousers (unique to Design 06!)
    parts.extend(build_straight_trousers(name, MAT_DARK_TROUSER))

    # 1. INNER STRAIGHT CREAM/IVORY KURTI (z=0.380 -> 1.348)
    inner_sec = [
        (0.380, 0.0,  0.004, 0.180, 0.130, 0.020, 0.012),
        (0.540, 0.0,  0.004, 0.178, 0.127, 0.020, 0.011),
        (0.700, 0.0,  0.004, 0.176, 0.123, 0.022, 0.010),
        (0.840, 0.0,  0.004, 0.174, 0.118, 0.022, 0.010),
        (0.940, 0.0,  0.000, 0.156, 0.106, 0.012, 0.009),
        (1.030, 0.0, -0.003, 0.138, 0.094, 0.006, 0.009),
        (1.120, 0.0, -0.005, 0.145, 0.099, 0.005, 0.011),
        (1.195, 0.0, -0.007, 0.152, 0.105, 0.005, 0.014),
        (1.268, 0.0, -0.004, 0.152, 0.095, 0.004, 0.010),
        (1.324, 0.0, -0.001, 0.138, 0.078, 0.003, 0.005),
        (1.348, 0.0,  0.001, 0.112, 0.065, 0.003, 0.003),
    ]
    inner_kurti = create_loft_mesh(
        f"{name}_inner_cream", inner_sec, MAT_CREAM_INNER, segs=56, subdiv=1,
        sculpt_fn=make_kurti_bodice_sculpt(front_dip=0.062, back_dip=0.034, v_neck=False),
    )
    assign_weights(inner_kurti, lambda co: kurti_lower_weights(co, 0.28, z_start=0.92))
    parts.append(inner_kurti)

    # 4 tiny placket buttons on the cream inner kurti neckline
    for bi in range(4):
        bz = 1.245 - bi * 0.028
        by = -0.136 if bz > 1.16 else -0.125
        btn = create_button(f"{name}_inner_btn_{bi}", (0.0, by, bz), rad=0.0036, mat=MAT_WOOD_BUTTON)
        assign_weights(btn, torso_weights)
        parts.append(btn)

    # 2. SEPARATE OUTER LONG OPEN-FRONT BLOCK-PRINTED JACKET (z=0.300 -> z=1.348)!
    # Physical radial clearance (+0.014..0.026m) outside cream inner kurti so ZERO clipping ever occurs!
    nc = 68
    jkt_mesh = bpy.data.meshes.new(f"{name}_outer_jacket")
    jkt_obj = bpy.data.objects.new(f"{name}_outer_jacket", jkt_mesh)
    bpy.context.collection.objects.link(jkt_obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    # Open straight vertical front gap (~18..22 deg half-angle) revealing cream inner kurti from top to bottom!
    jkt_profile = [
        # (z, cy, rx, ry, back_b, front_b, open_half_deg)
        (1.348,  0.001, 0.126, 0.075, 0.005, 0.004, 24.0),
        (1.318, -0.001, 0.154, 0.088, 0.005, 0.006, 20.0),
        (1.265, -0.004, 0.166, 0.106, 0.006, 0.012, 18.0),
        (1.195, -0.007, 0.167, 0.118, 0.006, 0.016, 17.5),
        (1.110, -0.005, 0.160, 0.112, 0.007, 0.013, 17.0),
        (1.020, -0.003, 0.156, 0.110, 0.009, 0.012, 17.0),
        (0.920,  0.001, 0.172, 0.122, 0.016, 0.013, 17.5),
        (0.810,  0.004, 0.190, 0.136, 0.025, 0.014, 18.5),
        (0.680,  0.005, 0.204, 0.148, 0.027, 0.015, 19.5),
        (0.550,  0.005, 0.218, 0.158, 0.028, 0.017, 20.5),
        (0.425,  0.005, 0.232, 0.168, 0.030, 0.018, 21.5),
        (0.300,  0.005, 0.246, 0.178, 0.032, 0.020, 22.5),
    ]

    grid = []
    for r_idx, (z_val, cy, rx, ry, back_b, front_b, open_deg) in enumerate(jkt_profile):
        split_rad = math.radians(open_deg)
        row = []
        for c_idx in range(nc):
            u_frac = c_idx / float(nc - 1)  # 0 = front-left edge -> left -> back -> right -> 1 = front-right edge
            ang = (-math.pi * 0.5 + split_rad) + u_frac * (2.0 * math.pi - 2.0 * split_rad)
            ca, sa = math.cos(ang), math.sin(ang)
            x = rx * ca
            y = cy + ry * sa
            if sa < 0.0:
                front_w = (-sa) ** 1.6 * (0.68 + 0.32 * (1.0 - ca * ca))
                y -= front_b * front_w
                for sx in (1.0, -1.0):
                    dx = (x - sx * 0.064) / 0.072
                    dz = (z_val - 1.195) / 0.076
                    d2 = dx * dx + dz * dz
                    if d2 < 1.0:
                        y -= ((1.0 - d2) ** 1.8) * 0.044
            else:
                y += back_b * (sa ** 1.4)
            if z_val < 0.96:
                t_h = smoothstep(0.96, 0.300, z_val)
                fold = math.sin(ang * 12.0) * 0.014 * t_h
                x *= (1.0 + fold)
                y *= (1.0 + fold)
            row.append(bm.verts.new((x, y, z_val)))
        grid.append(row)

    for r_idx in range(len(jkt_profile) - 1):
        v0 = 1.0 - r_idx / float(len(jkt_profile) - 1)
        v1 = 1.0 - (r_idx + 1) / float(len(jkt_profile) - 1)
        for c_idx in range(nc - 1):
            u0 = c_idx / float(nc - 1)
            u1 = (c_idx + 1) / float(nc - 1)
            f = bm.faces.new((grid[r_idx][c_idx], grid[r_idx][c_idx + 1], grid[r_idx + 1][c_idx + 1], grid[r_idx + 1][c_idx]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(jkt_mesh)
    bm.free()
    jkt_obj.data.materials.append(MAT_06_JACKET)
    mod = jkt_obj.modifiers.new("Subsurf", 'SUBSURF')
    mod.levels = 1
    mod.render_levels = 1
    bpy.context.view_layer.objects.active = jkt_obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    assign_weights(jkt_obj, lambda co: kurti_lower_weights(co, 0.42, z_start=0.96))
    parts.append(jkt_obj)

    # 3. 3/4 Block-Printed Jacket Sleeves
    parts.extend(build_3q_sleeves(name, MAT_06_SLEEVE, radius_pad=0.002))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# Build all 6 unique Batch 08 Kurti & Indian Tunic outfits!
outfit_01 = build_kurti_01_straight_cut()
outfit_02 = build_kurti_02_a_line()
outfit_03 = build_kurti_03_angrakha()
outfit_04 = build_kurti_04_front_slit()
outfit_05 = build_kurti_05_asymmetrical()
outfit_06 = build_kurti_06_layered_jacket()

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
print(f"Exported Batch 08 Kurtis & Indian Tunics GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 5. RENDER BALANCED STUDIO 3D THUMBNAILS (3x2 ATLAS)
# ============================================================
OUTFIT_NAMES = [
    "kurti_01_straight_cut",
    "kurti_02_a_line",
    "kurti_03_angrakha",
    "kurti_04_front_slit",
    "kurti_05_asymmetrical",
    "kurti_06_layered_jacket",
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

world = bpy.data.worlds.new("KurtiThumbWorld")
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
    if o.type == 'MESH' and o.name.startswith("kurti_"):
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
print(f"Saved Batch 08 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")
