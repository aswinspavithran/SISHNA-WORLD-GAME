"""
Build Batch 02 — South Indian Silk Sarees (6 distinct, wearable, fully rigged 3D silk sarees)
into assets/models/clothing/batch02_south_indian_silk_sarees.glb, using Sishna's exact 33-bone
SishnaRig armature and body measurements so every saree fits Sishna with zero clipping
and deforms naturally with tailored silk cloth physics across Idle, Walk, Turn, Dance, Wave, and Sit.

Six Unique Designs (matching Batch 02 reference collage):
1. Kanchipuram Silk Saree     — Deep crimson silk, scattered gold buttis, wide korvai gold zari border, back dori tie.
2. Mysore Silk Saree          — Smooth luminous ivory/cream crepe silk, deep emerald green & gold zari borders, emerald blouse.
3. Banarasi Silk Saree        — Royal magenta/purple silk with all-over gold brocade floral/paisley jaal, ornate gold border & pallu.
4. Temple-Border Silk Saree   — Royal cobalt blue silk, tall gold temple-spire (zig-zag) borders on skirt & pallu, back dori tie.
5. Soft Silk Saree            — Pastel rose-pink fluid silk, delicate woven botanical floral champagne-gold zari border & wide flowing pallu.
6. South Indian Bridal Saree  — Grand crimson & gold heavy bridal brocade, multi-layer zari borders, 3D gold kamarbandh waistbelt, back dori tie.

Also renders a 3x2 studio thumbnail atlas of Sishna wearing each of the 6 actual 3D sarees
to assets/ui/saree_batch02_thumbs.png.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch02_silk_tex"
TMP_THUMBS = "/tmp/batch02_silk_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch02_south_indian_silk_sarees.glb"
OUT_ATLAS = "/workspace/assets/ui/saree_batch02_thumbs.png"
SISHNA_GLB = "/workspace/assets/models/sishna.glb"

os.makedirs(TMP_TEX, exist_ok=True)
os.makedirs(TMP_THUMBS, exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(OUT_ATLAS), exist_ok=True)


# ============================================================
# 0. HIGH-RES PROCEDURAL SILK, ZARI & BROCADE PBR GENERATORS
# ============================================================
def value_noise_2d(h, w, scale_y, scale_x, seed=42):
    rng = np.random.default_rng(seed)
    gh = max(2, int(scale_y))
    gw = max(2, int(scale_x))
    grid = rng.random((gh, gw), dtype=np.float32)
    img = Image.fromarray((grid * 255).astype(np.uint8), mode="L").resize((w, h), Image.BICUBIC)
    return np.asarray(img, dtype=np.float32) / 255.0


def height_to_normal_png(height_arr, out_path, strength=1.2):
    gy, gx = np.gradient(height_arr)
    nx = -gx * strength
    ny = gy * strength
    nz = np.ones_like(height_arr)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    r = np.clip((nx / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    g = np.clip((ny / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    b = np.clip((nz / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    Image.fromarray(np.stack([r, g, b], axis=-1), mode="RGB").save(out_path)


def make_silk_weave(h, w, warp_freq=2.2, weft_freq=2.3, slub_amp=0.14, sheen_grain=0.16, seed=101):
    """Fine lustrous mulberry/crepe silk twill weave with subtle natural thread sheen variation."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    warp = np.sin(xx * warp_freq) * 0.5 + 0.5
    weft = np.sin(yy * weft_freq) * 0.5 + 0.5
    twill = np.sin((xx * 1.45 + yy * 1.45)) * 0.5 + 0.5
    slub_h = value_noise_2d(h, w, 240, 28, seed=seed) - 0.5
    slub_v = value_noise_2d(h, w, 28, 240, seed=seed + 1) - 0.5
    micro = value_noise_2d(h, w, 160, 160, seed=seed + 2) - 0.5
    weave = (
        warp * 0.28
        + weft * 0.28
        + twill * 0.22
        + (slub_h * 0.65 + slub_v * 0.35) * slub_amp
        + micro * sheen_grain
    )
    return np.clip(weave, 0.0, 1.0)


def draw_zari_butti(draw, metal_draw, cx, cy, scale=1.0, gold_rgb=(212, 166, 52), hi_rgb=(248, 216, 114), deep_rgb=(150, 108, 24), metal_val=222):
    """Woven South Indian zari lotus/paisley butti motif."""
    r_out = max(4, int(14 * scale))
    r_in = max(2, int(6 * scale))
    gold_main = (*gold_rgb, 242)
    gold_hi = (*hi_rgb, 250)
    gold_deep = (*deep_rgb, 230)

    for k in range(6):
        ang = k * (math.pi * 2.0 / 6.0)
        px = cx + math.cos(ang) * r_out * 0.68
        py = cy + math.sin(ang) * r_out * 0.85
        pr = max(2, int(3.8 * scale))
        draw.ellipse([px - pr, py - pr, px + pr, py + pr], fill=gold_main, outline=gold_hi, width=1)
        metal_draw.ellipse([px - pr, py - pr, px + pr, py + pr], fill=metal_val)

    # Finial teardrop tip
    tip = [
        (cx, cy - int(r_out * 1.38)),
        (cx + max(2, int(4 * scale)), cy - int(r_out * 0.70)),
        (cx - max(2, int(4 * scale)), cy - int(r_out * 0.70)),
    ]
    draw.polygon(tip, fill=gold_hi)
    metal_draw.polygon(tip, fill=metal_val)

    dia = [
        (cx, cy - int(r_in * 1.25)),
        (cx + r_in, cy),
        (cx, cy + int(r_in * 1.25)),
        (cx - r_in, cy),
    ]
    draw.polygon(dia, fill=gold_deep, outline=gold_hi, width=1)
    metal_draw.polygon(dia, fill=metal_val)


def draw_banarasi_floral_medallion(draw, metal_draw, cx, cy, scale=1.0, gold_rgb=(218, 174, 62), hi_rgb=(252, 224, 128), deep_rgb=(156, 114, 28), metal_val=225):
    """Rich woven Banarasi floral-paisley brocade medallion for all-over jaal."""
    r_out = max(6, int(24 * scale))
    r_mid = max(4, int(13 * scale))
    gold_main = (*gold_rgb, 238)
    gold_hi = (*hi_rgb, 246)
    gold_deep = (*deep_rgb, 224)

    # Outer 8-petal floral rosette
    for k in range(8):
        ang = k * (math.pi * 2.0 / 8.0)
        px = cx + math.cos(ang) * r_out * 0.72
        py = cy + math.sin(ang) * r_out * 0.84
        pr = max(2, int(6.2 * scale))
        draw.ellipse([px - pr, py - pr, px + pr, py + pr], fill=gold_main, outline=gold_hi, width=1)
        metal_draw.ellipse([px - pr, py - pr, px + pr, py + pr], fill=metal_val)

    # Connecting diagonal brocade vine stems
    v_off = int(r_out * 1.18)
    for dx, dy in ((-v_off, -v_off), (v_off, -v_off), (-v_off, v_off), (v_off, v_off)):
        draw.line([(cx, cy), (cx + dx, cy + dy)], fill=(*gold_rgb, 175), width=max(1, int(2.2 * scale)))
        metal_draw.line([(cx, cy), (cx + dx, cy + dy)], fill=int(metal_val * 0.82), width=max(1, int(2.2 * scale)))
        lr = max(2, int(3.6 * scale))
        mx, my = cx + dx // 2, cy + dy // 2
        draw.ellipse([mx - lr, my - lr, mx + lr, my + lr], fill=gold_hi)
        metal_draw.ellipse([mx - lr, my - lr, mx + lr, my + lr], fill=metal_val)

    # Center woven lotus core
    draw.ellipse([cx - r_mid, cy - r_mid, cx + r_mid, cy + r_mid], fill=gold_deep, outline=gold_hi, width=2)
    metal_draw.ellipse([cx - r_mid, cy - r_mid, cx + r_mid, cy + r_mid], fill=metal_val)
    c_r = max(2, int(5.0 * scale))
    draw.ellipse([cx - c_r, cy - c_r, cx + c_r, cy + c_r], fill=gold_hi)
    metal_draw.ellipse([cx - c_r, cy - c_r, cx + c_r, cy + c_r], fill=metal_val)


def draw_botanical_floral_spray(draw, metal_draw, cx, cy, scale=1.0, gold_rgb=(224, 192, 134), hi_rgb=(250, 232, 188), accent_rgb=(176, 138, 92), metal_val=192):
    """Delicate Soft Silk woven botanical floral & leaf vine motif."""
    r = max(4, int(14 * scale))
    # Gentle curved vine stem
    draw.arc([cx - r * 2, cy - r, cx + r * 2, cy + r], start=200, end=340, fill=(*gold_rgb, 210), width=max(1, int(2 * scale)))
    metal_draw.arc([cx - r * 2, cy - r, cx + r * 2, cy + r], start=200, end=340, fill=int(metal_val * 0.85), width=max(1, int(2 * scale)))
    # 5-petal blossom
    for k in range(5):
        ang = k * (math.pi * 2.0 / 5.0) - math.pi * 0.5
        px = cx + math.cos(ang) * r * 0.65
        py = cy + math.sin(ang) * r * 0.65
        pr = max(2, int(4.4 * scale))
        draw.ellipse([px - pr, py - pr, px + pr, py + pr], fill=(*hi_rgb, 232), outline=(*gold_rgb, 240), width=1)
        metal_draw.ellipse([px - pr, py - pr, px + pr, py + pr], fill=metal_val)
    # Flanking leaves
    for sx in (-1, 1):
        lx = cx + sx * int(r * 1.45)
        ly = cy + int(r * 0.25)
        draw.ellipse([lx - int(6 * scale), ly - int(3 * scale), lx + int(6 * scale), ly + int(3 * scale)], fill=(*accent_rgb, 220), outline=(*hi_rgb, 200), width=1)
        metal_draw.ellipse([lx - int(6 * scale), ly - int(3 * scale), lx + int(6 * scale), ly + int(3 * scale)], fill=int(metal_val * 0.88))
    cr = max(2, int(3.0 * scale))
    draw.ellipse([cx - cr, cy - cr, cx + cr, cy + cr], fill=(*gold_rgb, 248))
    metal_draw.ellipse([cx - cr, cy - cr, cx + cr, cy + cr], fill=metal_val)


def draw_silk_zari_border(
    draw,
    metal_draw,
    w,
    y0,
    y1,
    gold_rgb=(210, 162, 46),
    highlight_rgb=(248, 216, 116),
    deep_rgb=(146, 102, 22),
    selvedge_rgb=(120, 18, 24),
    contrast_rgb=None,
    metal_val=224,
    temple_spires=False,
    temple_height=56,
    floral_botanical=False,
    bridal_multi_layer=False,
):
    """Rich South Indian woven zari border with twill threads, diamonds, optional emerald/contrast band, or tall temple spires."""
    band_h = max(14, y1 - y0)

    if contrast_rgb is not None:
        # Mysore Silk signature: deep emerald green border framed by crisp metallic gold zari bands
        draw.rectangle([0, y0 - 16, w, y1], fill=(*contrast_rgb, 255))
        # Upper gold zari rail
        g1_h = max(10, int(band_h * 0.24))
        draw.rectangle([0, y0 - 14, w, y0 - 14 + g1_h], fill=(*gold_rgb, 255))
        metal_draw.rectangle([0, y0 - 14, w, y0 - 14 + g1_h], fill=metal_val)
        draw.rectangle([0, y0 - 14, w, y0 - 11], fill=(*highlight_rgb, 250))
        # Lower main gold zari rail
        g2_y0 = y0 + int(band_h * 0.42)
        g2_y1 = y1 - int(band_h * 0.14)
        draw.rectangle([0, g2_y0, w, g2_y1], fill=(*gold_rgb, 255))
        metal_draw.rectangle([0, g2_y0, w, g2_y1], fill=metal_val)
        for y in range(g2_y0 + 3, g2_y1 - 2, 3):
            c = highlight_rgb if (y // 3) % 2 == 0 else deep_rgb
            draw.line([(0, y), (w, y)], fill=(*c, 74), width=1)
        # Subtle gold diamond chain in the middle emerald channel
        ch_y = (y0 - 14 + g1_h + g2_y0) // 2
        for x in range(16, w, 32):
            pts = [(x, ch_y - 6), (x + 8, ch_y), (x, ch_y + 6), (x - 8, ch_y)]
            draw.polygon(pts, outline=(*highlight_rgb, 210), fill=(*gold_rgb, 180))
            metal_draw.polygon(pts, fill=int(metal_val * 0.90))
        return

    if floral_botanical:
        # Soft Silk: luminous woven champagne-gold & rose botanical border
        draw.rectangle([0, y0, w, y1], fill=(*gold_rgb, 232))
        metal_draw.rectangle([0, y0, w, y1], fill=int(metal_val * 0.78))
        draw.rectangle([0, y0 - 7, w, y0 - 3], fill=(*highlight_rgb, 240))
        metal_draw.rectangle([0, y0 - 7, w, y0 - 3], fill=metal_val)
        draw.rectangle([0, y0, w, y0 + 3], fill=(*highlight_rgb, 245))
        draw.rectangle([0, y1 - 4, w, y1], fill=(*deep_rgb, 240))
        for y in range(y0 + 3, y1 - 3, 3):
            draw.line([(0, y), (w, y)], fill=(*highlight_rgb, 42), width=1)
        mid_y = (y0 + y1) // 2
        for x in range(36, w, 72):
            draw_botanical_floral_spray(draw, metal_draw, x, mid_y, scale=0.88, gold_rgb=gold_rgb, hi_rgb=highlight_rgb, accent_rgb=deep_rgb, metal_val=metal_val)
        return

    # Crisp selvedge pin-line above the main zari border
    draw.rectangle([0, y0 - 10, w, y0 - 6], fill=(*selvedge_rgb, 230))
    draw.rectangle([0, y0 - 5, w, y0 - 2], fill=(*highlight_rgb, 245))
    metal_draw.rectangle([0, y0 - 5, w, y0 - 2], fill=metal_val)

    # Main woven metallic gold zari band
    draw.rectangle([0, y0, w, y1], fill=(*gold_rgb, 255))
    metal_draw.rectangle([0, y0, w, y1], fill=metal_val)

    # Selvedge bottom trim
    draw.rectangle([0, y1 - 5, w, y1], fill=(*selvedge_rgb, 245))
    draw.rectangle([0, y0, w, y0 + 3], fill=(*highlight_rgb, 250))

    # Woven horizontal & vertical zari twill micro-threads
    for y in range(y0 + 4, y1 - 6, 3):
        c = highlight_rgb if (y // 3) % 2 == 0 else deep_rgb
        alpha = 78 if (y // 3) % 2 == 0 else 48
        draw.line([(0, y), (w, y)], fill=(*c, alpha), width=1)
    for x in range(0, w, 5):
        draw.line([(x, y0 + 2), (x, y1 - 5)], fill=(*highlight_rgb, 28), width=1)

    # Woven geometric diamond / rudraksha filigree inside wide borders
    if band_h >= 44:
        mid_y = (y0 + y1 - 4) // 2
        half_h = max(10, int(band_h * 0.28))
        step = 32
        for x in range(16, w, step):
            pts = [(x, mid_y - half_h), (x + 12, mid_y), (x, mid_y + half_h), (x - 12, mid_y)]
            draw.polygon(pts, outline=(*highlight_rgb, 200), width=2)
            draw.ellipse([x - 4, mid_y - 4, x + 4, mid_y + 4], fill=(*deep_rgb, 195))

    if bridal_multi_layer:
        # Extra upper ornate zari rail + temple beading for South Indian Bridal
        y_rail0 = y0 - 28
        y_rail1 = y0 - 12
        draw.rectangle([0, y_rail0, w, y_rail1], fill=(*gold_rgb, 255))
        metal_draw.rectangle([0, y_rail0, w, y_rail1], fill=metal_val)
        draw.rectangle([0, y_rail0, w, y_rail0 + 3], fill=(*highlight_rgb, 250))
        for x in range(10, w, 20):
            draw.ellipse([x - 3, (y_rail0 + y_rail1) // 2 - 3, x + 3, (y_rail0 + y_rail1) // 2 + 3], fill=(*selvedge_rgb, 220))
            pts = [(x - 8, y_rail0), (x, y_rail0 - 16), (x + 8, y_rail0)]
            draw.polygon(pts, fill=(*gold_rgb, 252))
            metal_draw.polygon(pts, fill=metal_val)
            draw.line([(x - 8, y_rail0), (x, y_rail0 - 16), (x + 8, y_rail0)], fill=(*highlight_rgb, 220), width=1)

    if temple_spires:
        # Iconic South Indian Temple-Border tall sharp korvai zig-zag gold spires!
        step = 34
        for x in range(0, w, step):
            pts = [(x, y0 + 2), (x + step // 2, y0 - temple_height), (x + step, y0 + 2)]
            draw.polygon(pts, fill=(*gold_rgb, 255))
            metal_draw.polygon(pts, fill=metal_val)
            # Inner highlight triangle for woven metallic depth
            inner_pts = [(x + 5, y0), (x + step // 2, y0 - int(temple_height * 0.72)), (x + step - 5, y0)]
            draw.polygon(inner_pts, outline=(*highlight_rgb, 225), width=2)
            # Spire tip finial dot
            draw.ellipse([x + step // 2 - 3, y0 - temple_height - 5, x + step // 2 + 3, y0 - temple_height + 1], fill=(*highlight_rgb, 252))
            metal_draw.ellipse([x + step // 2 - 3, y0 - temple_height - 5, x + step // 2 + 3, y0 - temple_height + 1], fill=metal_val)


def generate_silk_saree_texture_set(
    key,
    base_rgb,
    gold_rgb,
    gold_hi_rgb,
    gold_deep_rgb=(146, 102, 22),
    selvedge_rgb=None,
    contrast_border_rgb=None,
    base_rough=0.36,
    gold_rough=0.18,
    base_metal=0.04,
    gold_metal=0.88,
    border_frac=0.115,
    temple_spires=False,
    scattered_buttis=False,
    banarasi_jaal=False,
    bridal_jaal=False,
    floral_botanical=False,
    slub_amp=0.14,
    normal_strength=1.10,
    seed=200,
):
    W, H = 1024, 1024
    if selvedge_rgb is None:
        selvedge_rgb = (max(0, base_rgb[0] - 26), max(0, base_rgb[1] - 18), max(0, base_rgb[2] - 18))

    weave = make_silk_weave(H, W, warp_freq=2.2, weft_freq=2.3, slub_amp=slub_amp, seed=seed)
    soft_var = value_noise_2d(H, W, 10, 10, seed=seed + 10) - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

    u_norm = xx / W
    v_norm = 1.0 - yy / H
    # Gentle silk pleat shading inside center-front kuchi pleat zone
    front_mask = np.exp(-(((u_norm - 0.50) / 0.088) ** 2))
    kuchi_ao = 1.0 - 0.055 * front_mask * (0.5 - 0.5 * np.cos((u_norm - 0.50) * math.pi * 2.0 * 32.0)) * (1.0 - 0.22 * v_norm)
    # Subtle natural silk luster gradient
    hem_grad = 0.96 + 0.05 * (1.0 - np.abs(v_norm - 0.52) * 0.65)

    amp_w = 13.0
    r = (base_rgb[0] + (weave - 0.5) * amp_w + soft_var * 7.0) * kuchi_ao * hem_grad
    g = (base_rgb[1] + (weave - 0.5) * amp_w + soft_var * 6.0) * kuchi_ao * hem_grad
    b = (base_rgb[2] + (weave - 0.5) * amp_w + soft_var * 6.0) * kuchi_ao * hem_grad

    # Subtle woven silk damask shimmer for Banarasi & Bridal silk bodies
    if banarasi_jaal or bridal_jaal:
        damask = (np.sin(xx * 0.09 + np.sin(yy * 0.06) * 1.4) * np.cos(yy * 0.09)) * 0.5 + 0.5
        boost = 22.0 if bridal_jaal else 14.0
        r += damask * boost
        g += damask * (boost * 0.78)
        b += damask * (boost * 0.25)

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")

    metal_base_u8 = int(np.clip(base_metal * 255.0, 0, 255))
    metal_gold_u8 = int(np.clip(gold_metal * 255.0, 0, 255))
    metal_img = Image.new("L", (W, H), metal_base_u8)
    md = ImageDraw.Draw(metal_img)

    border_px = int(H * border_frac)
    y0_b = H - border_px - 4
    y1_b = H - 2

    # Body woven motifs
    if scattered_buttis:
        for row in range(5):
            cy = int(H * (0.18 + row * 0.145))
            shift = (W // 16) if (row % 2 == 1) else 0
            for col in range(8):
                cx = (int((col + 0.5) * W / 8) + shift) % W
                draw_zari_butti(d, md, cx, cy, scale=0.68, gold_rgb=gold_rgb, hi_rgb=gold_hi_rgb, deep_rgb=gold_deep_rgb, metal_val=int(metal_gold_u8 * 0.94))

    if banarasi_jaal:
        # Dense royal Banarasi all-over gold brocade floral/paisley jaal!
        rows_n = 9
        cols_n = 10
        for row in range(rows_n):
            cy = int(H * (0.06 + row * 0.092))
            if cy > y0_b - 24:
                continue
            shift = (W // (cols_n * 2)) if (row % 2 == 1) else 0
            for col in range(cols_n):
                cx = (int((col + 0.5) * W / cols_n) + shift) % W
                draw_banarasi_floral_medallion(d, md, cx, cy, scale=0.86, gold_rgb=gold_rgb, hi_rgb=gold_hi_rgb, deep_rgb=gold_deep_rgb, metal_val=metal_gold_u8)

    if bridal_jaal:
        # Grand South Indian Bridal heavy gold brocade damask across crimson silk!
        rows_n = 10
        cols_n = 10
        for row in range(rows_n):
            cy = int(H * (0.05 + row * 0.082))
            if cy > y0_b - 42:
                continue
            shift = (W // (cols_n * 2)) if (row % 2 == 1) else 0
            for col in range(cols_n):
                cx = (int((col + 0.5) * W / cols_n) + shift) % W
                draw_banarasi_floral_medallion(d, md, cx, cy, scale=0.98, gold_rgb=gold_rgb, hi_rgb=gold_hi_rgb, deep_rgb=gold_deep_rgb, metal_val=metal_gold_u8)

    if floral_botanical:
        # Subtle scattered floral zari buttis on soft silk
        for row in range(4):
            cy = int(H * (0.24 + row * 0.16))
            shift = (W // 14) if (row % 2 == 1) else 0
            for col in range(7):
                cx = (int((col + 0.5) * W / 7) + shift) % W
                draw_botanical_floral_spray(d, md, cx, cy, scale=0.52, gold_rgb=gold_rgb, hi_rgb=gold_hi_rgb, accent_rgb=gold_deep_rgb, metal_val=int(metal_gold_u8 * 0.72))

    # Skirt bottom zari border
    draw_silk_zari_border(
        d, md, W, y0_b, y1_b,
        gold_rgb=gold_rgb,
        highlight_rgb=gold_hi_rgb,
        deep_rgb=gold_deep_rgb,
        selvedge_rgb=selvedge_rgb,
        contrast_rgb=contrast_border_rgb,
        metal_val=metal_gold_u8,
        temple_spires=temple_spires,
        temple_height=62,
        floral_botanical=floral_botanical,
        bridal_multi_layer=bridal_jaal,
    )

    albedo_file = f"{key}_albedo.png"
    normal_file = f"{key}_normal.png"
    rough_file = f"{key}_rough.png"
    metal_file = f"{key}_metal.png"
    pallu_file = f"{key}_pallu.png"
    pallu_metal_file = f"{key}_pallu_metal.png"
    pallu_rough_file = f"{key}_pallu_rough.png"

    img.save(os.path.join(TMP_TEX, albedo_file))

    metal_512 = metal_img.resize((512, 512), Image.BILINEAR)
    metal_512.save(os.path.join(TMP_TEX, metal_file))
    metal_arr = np.asarray(metal_512, dtype=np.float32) / 255.0

    # Combine fine silk weave height with raised metallic zari/brocade relief
    h512 = np.asarray(
        Image.fromarray(np.clip(weave * 255.0, 0, 255).astype(np.uint8), mode="L").resize((512, 512), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0
    relief_w = 0.28 if (banarasi_jaal or bridal_jaal) else 0.20
    h512_comb = np.clip(h512 * (1.0 - relief_w) + metal_arr * relief_w, 0.0, 1.0)
    height_to_normal_png(h512_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    # Per-texel roughness driven by metallic zari mask
    zari_blend = np.clip((metal_arr - base_metal) / max(0.08, gold_metal - base_metal), 0.0, 1.0)
    rough = base_rough * (1.0 - zari_blend) + gold_rough * zari_blend + (0.5 - h512) * 0.05
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(
        os.path.join(TMP_TEX, rough_file)
    )

    # ---- DEDICATED PALLU PBR TEXTURES (512x1024 albedo + 512x512 metal/rough) ----
    PW, PH = 512, 1024
    pw_weave = make_silk_weave(PH, PW, warp_freq=2.0, weft_freq=2.1, slub_amp=slub_amp, seed=seed + 50)
    px_u = np.linspace(0.0, 1.0, PW, dtype=np.float32)[None, :]
    p_pleat = 1.0 - 0.042 * (0.5 + 0.5 * np.sin(px_u * math.pi * 2.0 * 5.0))
    pr = (base_rgb[0] + (pw_weave - 0.5) * amp_w) * p_pleat
    pg = (base_rgb[1] + (pw_weave - 0.5) * amp_w) * p_pleat
    pb = (base_rgb[2] + (pw_weave - 0.5) * amp_w) * p_pleat

    pimg = Image.fromarray(np.clip(np.stack([pr, pg, pb], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    pd = ImageDraw.Draw(pimg, "RGBA")
    pmetal_img = Image.new("L", (PW, PH), metal_base_u8)
    pmd = ImageDraw.Draw(pmetal_img)

    # All-over motifs on pallu body
    if scattered_buttis:
        for ym in range(280, PH - 60, 115):
            for xm in (PW // 3, (2 * PW) // 3):
                draw_zari_butti(pd, pmd, xm, ym, scale=0.62, gold_rgb=gold_rgb, hi_rgb=gold_hi_rgb, deep_rgb=gold_deep_rgb, metal_val=metal_gold_u8)
    elif banarasi_jaal or bridal_jaal:
        for ym in range(220, PH - 40, 82):
            shift_x = 34 if ((ym // 82) % 2 == 1) else 0
            for xm in (128 + shift_x, 256 + shift_x // 2, 384 - shift_x):
                draw_banarasi_floral_medallion(pd, pmd, xm, ym, scale=0.78 if banarasi_jaal else 0.88, gold_rgb=gold_rgb, hi_rgb=gold_hi_rgb, deep_rgb=gold_deep_rgb, metal_val=metal_gold_u8)
    elif floral_botanical:
        for ym in range(240, PH - 60, 96):
            for xm in (150, 256, 362):
                draw_botanical_floral_spray(pd, pmd, xm, ym, scale=0.74, gold_rgb=gold_rgb, hi_rgb=gold_hi_rgb, accent_rgb=gold_deep_rgb, metal_val=metal_gold_u8)

    # Side borders along BOTH left & right edges of the pallu
    edge_w = int(PW * (0.175 if (bridal_jaal or banarasi_jaal or border_frac >= 0.12) else 0.145))
    if contrast_border_rgb is not None:
        # Mysore Silk: deep emerald green + crisp gold side borders on pallu
        pd.rectangle([0, 0, edge_w, PH], fill=(*contrast_border_rgb, 255))
        pd.rectangle([PW - edge_w, 0, PW, PH], fill=(*contrast_border_rgb, 255))
        gw = max(14, int(edge_w * 0.44))
        pd.rectangle([10, 0, 10 + gw, PH], fill=(*gold_rgb, 255))
        pd.rectangle([PW - 10 - gw, 0, PW - 10, PH], fill=(*gold_rgb, 255))
        pmd.rectangle([10, 0, 10 + gw, PH], fill=metal_gold_u8)
        pmd.rectangle([PW - 10 - gw, 0, PW - 10, PH], fill=metal_gold_u8)
        pd.rectangle([edge_w - 6, 0, edge_w, PH], fill=(*gold_hi_rgb, 245))
        pd.rectangle([PW - edge_w, 0, PW - edge_w + 6, PH], fill=(*gold_hi_rgb, 245))
        pmd.rectangle([edge_w - 6, 0, edge_w, PH], fill=metal_gold_u8)
        pmd.rectangle([PW - edge_w, 0, PW - edge_w + 6, PH], fill=metal_gold_u8)
    else:
        pd.rectangle([0, 0, edge_w, PH], fill=(*gold_rgb, 255))
        pd.rectangle([PW - edge_w, 0, PW, PH], fill=(*gold_rgb, 255))
        pmd.rectangle([0, 0, edge_w, PH], fill=metal_gold_u8)
        pmd.rectangle([PW - edge_w, 0, PW, PH], fill=metal_gold_u8)
        # Selvedge outer strips
        pd.rectangle([0, 0, 8, PH], fill=(*selvedge_rgb, 248))
        pd.rectangle([PW - 8, 0, PW, PH], fill=(*selvedge_rgb, 248))
        # Inner highlight pin-lines
        pd.rectangle([edge_w + 3, 0, edge_w + 7, PH], fill=(*gold_hi_rgb, 242))
        pd.rectangle([PW - edge_w - 7, 0, PW - edge_w - 3, PH], fill=(*gold_hi_rgb, 242))
        pmd.rectangle([edge_w + 3, 0, edge_w + 7, PH], fill=metal_gold_u8)
        pmd.rectangle([PW - edge_w - 7, 0, PW - edge_w - 3, PH], fill=metal_gold_u8)
        for y in range(0, PH, 4):
            pd.line([(8, y), (edge_w, y)], fill=(*gold_hi_rgb, 56), width=1)
            pd.line([(PW - edge_w, y), (PW - 8, y)], fill=(*gold_hi_rgb, 56), width=1)

        # Temple spires pointing INWARD along both pallu edges for Temple-Border Silk Saree!
        if temple_spires:
            step = 32
            sp_h = 40
            for y in range(0, PH, step):
                # Left edge spire pointing right
                lpts = [(edge_w, y), (edge_w + sp_h, y + step // 2), (edge_w, y + step)]
                pd.polygon(lpts, fill=(*gold_rgb, 255))
                pmd.polygon(lpts, fill=metal_gold_u8)
                pd.line(lpts, fill=(*gold_hi_rgb, 215), width=1)
                # Right edge spire pointing left
                rpts = [(PW - edge_w, y), (PW - edge_w - sp_h, y + step // 2), (PW - edge_w, y + step)]
                pd.polygon(rpts, fill=(*gold_rgb, 255))
                pmd.polygon(rpts, fill=metal_gold_u8)
                pd.line(rpts, fill=(*gold_hi_rgb, 215), width=1)

    # Grand horizontal pallu end-panel (mundani) near hanging tip (y near 0 in PIL -> UV v near 1)
    end_band_h = int(PH * (0.21 if (bridal_jaal or banarasi_jaal) else 0.16))
    draw_silk_zari_border(
        pd, pmd, PW, 14, 14 + end_band_h,
        gold_rgb=gold_rgb,
        highlight_rgb=gold_hi_rgb,
        deep_rgb=gold_deep_rgb,
        selvedge_rgb=selvedge_rgb,
        contrast_rgb=contrast_border_rgb,
        metal_val=metal_gold_u8,
        temple_spires=False,
        floral_botanical=floral_botanical,
        bridal_multi_layer=False,
    )
    # Extra secondary zari stripe below the grand pallu end band
    pd.rectangle([0, 24 + end_band_h, PW, 42 + end_band_h], fill=(*gold_rgb, 250))
    pmd.rectangle([0, 24 + end_band_h, PW, 42 + end_band_h], fill=metal_gold_u8)

    pimg.save(os.path.join(TMP_TEX, pallu_file))
    pm512 = pmetal_img.resize((512, 512), Image.BILINEAR)
    pm512.save(os.path.join(TMP_TEX, pallu_metal_file))
    pm_arr = np.asarray(pm512, dtype=np.float32) / 255.0
    pz_blend = np.clip((pm_arr - base_metal) / max(0.08, gold_metal - base_metal), 0.0, 1.0)
    p_rough = base_rough * (1.0 - pz_blend) + gold_rough * pz_blend
    Image.fromarray(np.clip(p_rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(
        os.path.join(TMP_TEX, pallu_rough_file)
    )

    return (
        albedo_file,
        normal_file,
        rough_file,
        metal_file,
        pallu_file,
        pallu_metal_file,
        pallu_rough_file,
    )


def generate_gold_zari_trim_textures(key, base_rgb=(210, 162, 46), hi_rgb=(250, 220, 122), seed=801):
    W, H = 512, 512
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    weave = make_silk_weave(H, W, warp_freq=2.0, weft_freq=2.0, slub_amp=0.12, seed=seed)
    diamond = np.abs(np.sin((xx + yy) * 0.14)) * np.abs(np.sin((xx - yy) * 0.14))
    pat = weave * 0.42 + diamond * 0.58
    r = base_rgb[0] * 0.80 + pat * (hi_rgb[0] - base_rgb[0] * 0.65)
    g = base_rgb[1] * 0.80 + pat * (hi_rgb[1] - base_rgb[1] * 0.65)
    b = base_rgb[2] * 0.80 + pat * (hi_rgb[2] - base_rgb[2] * 0.65)
    albedo_file = f"{key}_albedo.png"
    normal_file = f"{key}_normal.png"
    Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB").save(
        os.path.join(TMP_TEX, albedo_file)
    )
    height_to_normal_png(pat, os.path.join(TMP_TEX, normal_file), strength=1.75)
    return albedo_file, normal_file


# ============================================================
# GENERATE ALL 6 DISTINCT SILK TEXTURE SETS
# ============================================================
# 01. Kanchipuram Silk Saree — Deep crimson red silk + scattered gold buttis + wide korvai gold zari border
TEX_01 = generate_silk_saree_texture_set(
    "silk01_kanchipuram",
    base_rgb=(138, 16, 22),
    gold_rgb=(210, 162, 44),
    gold_hi_rgb=(250, 218, 118),
    gold_deep_rgb=(142, 98, 20),
    selvedge_rgb=(98, 10, 16),
    base_rough=0.38,
    gold_rough=0.18,
    base_metal=0.05,
    gold_metal=0.90,
    border_frac=0.132,
    scattered_buttis=True,
    slub_amp=0.16,
    normal_strength=1.18,
    seed=1101,
)

# 02. Mysore Silk Saree — Smooth luminous ivory/cream crepe silk + deep emerald green & gold zari borders
TEX_02 = generate_silk_saree_texture_set(
    "silk02_mysore",
    base_rgb=(234, 226, 206),
    gold_rgb=(212, 166, 48),
    gold_hi_rgb=(250, 222, 126),
    gold_deep_rgb=(148, 104, 24),
    selvedge_rgb=(12, 66, 42),
    contrast_border_rgb=(14, 72, 46),
    base_rough=0.30,
    gold_rough=0.17,
    base_metal=0.03,
    gold_metal=0.88,
    border_frac=0.118,
    slub_amp=0.09,
    normal_strength=0.95,
    seed=1202,
)

# 03. Banarasi Silk Saree — Rich royal magenta/purple silk + dense all-over gold brocade floral/paisley jaal
TEX_03 = generate_silk_saree_texture_set(
    "silk03_banarasi",
    base_rgb=(122, 18, 82),
    gold_rgb=(216, 172, 58),
    gold_hi_rgb=(252, 226, 132),
    gold_deep_rgb=(152, 108, 26),
    selvedge_rgb=(88, 12, 58),
    base_rough=0.36,
    gold_rough=0.18,
    base_metal=0.08,
    gold_metal=0.90,
    border_frac=0.134,
    banarasi_jaal=True,
    slub_amp=0.14,
    normal_strength=1.28,
    seed=1303,
)

# 04. Temple-Border Silk Saree — Vibrant royal cobalt blue silk + tall sharp gold temple-spire zig-zag border
TEX_04 = generate_silk_saree_texture_set(
    "silk04_temple",
    base_rgb=(22, 52, 152),
    gold_rgb=(212, 164, 46),
    gold_hi_rgb=(250, 220, 120),
    gold_deep_rgb=(146, 102, 22),
    selvedge_rgb=(112, 16, 36),
    base_rough=0.35,
    gold_rough=0.18,
    base_metal=0.04,
    gold_metal=0.90,
    border_frac=0.115,
    temple_spires=True,
    scattered_buttis=True,
    slub_amp=0.14,
    normal_strength=1.15,
    seed=1404,
)

# 05. Soft Silk Saree — Luminous pastel rose-pink silk + delicate champagne-gold woven botanical floral border
TEX_05 = generate_silk_saree_texture_set(
    "silk05_soft",
    base_rgb=(210, 114, 124),
    gold_rgb=(224, 188, 134),
    gold_hi_rgb=(252, 232, 192),
    gold_deep_rgb=(168, 126, 86),
    selvedge_rgb=(176, 82, 96),
    base_rough=0.28,
    gold_rough=0.22,
    base_metal=0.03,
    gold_metal=0.76,
    border_frac=0.106,
    floral_botanical=True,
    slub_amp=0.10,
    normal_strength=0.92,
    seed=1505,
)

# 06. South Indian Bridal Silk Saree — Grand crimson & rich antique gold heavy bridal brocade
TEX_06 = generate_silk_saree_texture_set(
    "silk06_bridal",
    base_rgb=(166, 26, 22),
    gold_rgb=(218, 168, 44),
    gold_hi_rgb=(254, 226, 126),
    gold_deep_rgb=(152, 104, 20),
    selvedge_rgb=(122, 12, 14),
    base_rough=0.32,
    gold_rough=0.16,
    base_metal=0.14,
    gold_metal=0.94,
    border_frac=0.142,
    bridal_jaal=True,
    slub_amp=0.13,
    normal_strength=1.32,
    seed=1606,
)

TEX_ZARI_GOLD = generate_gold_zari_trim_textures("silk_zari_gold", seed=1707)
TEX_ZARI_CHAMPAGNE = generate_gold_zari_trim_textures("silk_zari_champagne", base_rgb=(222, 188, 136), hi_rgb=(252, 232, 196), seed=1808)


def load_packed_image(filename, colorspace="sRGB"):
    path = os.path.join(TMP_TEX, filename)
    img = bpy.data.images.load(path, check_existing=True)
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    img.pack()
    return img


def make_cloth_mat(
    name,
    base_color=(1.0, 1.0, 1.0),
    roughness=0.38,
    metallic=0.04,
    sheen=0.55,
    alpha=1.0,
    tex_file=None,
    normal_file=None,
    rough_file=None,
    metal_file=None,
    uv_scale=(1.0, 1.0),
    normal_strength=0.58,
    direct_tex=True,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = False
    if alpha < 0.99:
        mat.blend_method = 'BLEND'
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
    if sheen > 0.0 and "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = sheen

    mapping = None
    if tex_file or normal_file or rough_file or metal_file:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        mapping = nt.nodes.new("ShaderNodeMapping")
        mapping.inputs["Scale"].default_value = (uv_scale[0], uv_scale[1], 1.0)
        nt.links.new(tc.outputs["UV"], mapping.inputs["Vector"])

    if tex_file:
        img = load_packed_image(tex_file, "sRGB")
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = img
        nt.links.new(mapping.outputs["Vector"], tn.inputs["Vector"])
        if direct_tex:
            nt.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])
        else:
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = 'RGBA'
            mix.blend_type = 'MULTIPLY'
            mix.inputs["Factor"].default_value = 0.85
            mix.inputs[6].default_value = (*base_color, 1.0)
            nt.links.new(tn.outputs["Color"], mix.inputs[7])
            nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])

    if rough_file:
        rimg = load_packed_image(rough_file, "Non-Color")
        rn = nt.nodes.new("ShaderNodeTexImage")
        rn.image = rimg
        nt.links.new(mapping.outputs["Vector"], rn.inputs["Vector"])
        nt.links.new(rn.outputs["Color"], bsdf.inputs["Roughness"])

    if metal_file:
        mimg = load_packed_image(metal_file, "Non-Color")
        mn = nt.nodes.new("ShaderNodeTexImage")
        mn.image = mimg
        nt.links.new(mapping.outputs["Vector"], mn.inputs["Vector"])
        nt.links.new(mn.outputs["Color"], bsdf.inputs["Metallic"])

    if normal_file:
        nimg = load_packed_image(normal_file, "Non-Color")
        nn = nt.nodes.new("ShaderNodeTexImage")
        nn.image = nimg
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = normal_strength
        nt.links.new(mapping.outputs["Vector"], nn.inputs["Vector"])
        nt.links.new(nn.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


# Shared metallic zari, kamarbandh & tassel materials
MAT_ZARI_GOLD = make_cloth_mat(
    "Mat_Silk_GoldZari", (0.86, 0.65, 0.18), roughness=0.18, metallic=0.90, sheen=0.30,
    tex_file=TEX_ZARI_GOLD[0], normal_file=TEX_ZARI_GOLD[1], uv_scale=(2.4, 2.4), normal_strength=0.58,
)
MAT_ZARI_CHAMPAGNE = make_cloth_mat(
    "Mat_Silk_ChampagneZari", (0.88, 0.74, 0.52), roughness=0.22, metallic=0.78, sheen=0.38,
    tex_file=TEX_ZARI_CHAMPAGNE[0], normal_file=TEX_ZARI_CHAMPAGNE[1], uv_scale=(2.4, 2.4), normal_strength=0.46,
)
MAT_EMERALD_ZARI = make_cloth_mat(
    "Mat_Silk_EmeraldZari", (0.04, 0.22, 0.13), roughness=0.28, metallic=0.18, sheen=0.58,
    normal_file=TEX_ZARI_GOLD[1], uv_scale=(2.6, 2.6), normal_strength=0.45, direct_tex=False,
)
MAT_KAMARBANDH_GOLD = make_cloth_mat(
    "Mat_Silk_KamarbandhGold", (0.92, 0.72, 0.22), roughness=0.16, metallic=0.96, sheen=0.20,
    tex_file=TEX_ZARI_GOLD[0], normal_file=TEX_ZARI_GOLD[1], uv_scale=(4.0, 2.0), normal_strength=0.72,
)
MAT_KAMARBANDH_RUBY = make_cloth_mat(
    "Mat_Silk_KamarbandhRuby", (0.68, 0.04, 0.09), roughness=0.12, metallic=0.15, sheen=0.10,
)

# Per-design Silk Skirt, Blouse, Pallu & Tassel materials
# 01. Kanchipuram Silk
MAT_01_SKIRT = make_cloth_mat(
    "Mat_Silk01_Kanchipuram_Skirt", roughness=0.38, metallic=0.05, sheen=0.58,
    tex_file=TEX_01[0], normal_file=TEX_01[1], rough_file=TEX_01[2], metal_file=TEX_01[3], normal_strength=0.56,
)
MAT_01_BLOUSE = make_cloth_mat(
    "Mat_Silk01_Kanchipuram_Blouse", (0.50, 0.04, 0.06), roughness=0.36, metallic=0.04, sheen=0.58,
    normal_file=TEX_01[1], uv_scale=(3.2, 3.2), normal_strength=0.45, direct_tex=False,
)
MAT_01_PALLU = make_cloth_mat(
    "Mat_Silk01_Kanchipuram_Pallu", roughness=0.36, metallic=0.05, sheen=0.60,
    tex_file=TEX_01[4], normal_file=TEX_01[1], rough_file=TEX_01[6], metal_file=TEX_01[5], normal_strength=0.54,
)
MAT_01_TASSEL = make_cloth_mat("Mat_Silk01_Tassel", (0.54, 0.06, 0.08), roughness=0.48, metallic=0.12, sheen=0.40)

# 02. Mysore Silk
MAT_02_SKIRT = make_cloth_mat(
    "Mat_Silk02_Mysore_Skirt", roughness=0.30, metallic=0.03, sheen=0.68,
    tex_file=TEX_02[0], normal_file=TEX_02[1], rough_file=TEX_02[2], metal_file=TEX_02[3], normal_strength=0.42,
)
MAT_02_BLOUSE = make_cloth_mat(
    "Mat_Silk02_Mysore_Blouse", (0.04, 0.22, 0.13), roughness=0.28, metallic=0.04, sheen=0.66,
    normal_file=TEX_02[1], uv_scale=(3.2, 3.2), normal_strength=0.38, direct_tex=False,
)
MAT_02_PALLU = make_cloth_mat(
    "Mat_Silk02_Mysore_Pallu", roughness=0.28, metallic=0.03, sheen=0.70,
    tex_file=TEX_02[4], normal_file=TEX_02[1], rough_file=TEX_02[6], metal_file=TEX_02[5], normal_strength=0.42,
)
MAT_02_TASSEL = make_cloth_mat("Mat_Silk02_Tassel", (0.06, 0.26, 0.15), roughness=0.44, metallic=0.16, sheen=0.42)

# 03. Banarasi Silk
MAT_03_SKIRT = make_cloth_mat(
    "Mat_Silk03_Banarasi_Skirt", roughness=0.36, metallic=0.08, sheen=0.62,
    tex_file=TEX_03[0], normal_file=TEX_03[1], rough_file=TEX_03[2], metal_file=TEX_03[3], normal_strength=0.68,
)
MAT_03_BLOUSE = make_cloth_mat(
    "Mat_Silk03_Banarasi_Blouse", (0.44, 0.05, 0.28), roughness=0.34, metallic=0.06, sheen=0.62,
    normal_file=TEX_03[1], uv_scale=(3.2, 3.2), normal_strength=0.48, direct_tex=False,
)
MAT_03_PALLU = make_cloth_mat(
    "Mat_Silk03_Banarasi_Pallu", roughness=0.34, metallic=0.10, sheen=0.64,
    tex_file=TEX_03[4], normal_file=TEX_03[1], rough_file=TEX_03[6], metal_file=TEX_03[5], normal_strength=0.64,
)
MAT_03_TASSEL = make_cloth_mat("Mat_Silk03_Tassel", (0.48, 0.06, 0.30), roughness=0.46, metallic=0.15, sheen=0.40)

# 04. Temple-Border Silk
MAT_04_SKIRT = make_cloth_mat(
    "Mat_Silk04_Temple_Skirt", roughness=0.35, metallic=0.04, sheen=0.60,
    tex_file=TEX_04[0], normal_file=TEX_04[1], rough_file=TEX_04[2], metal_file=TEX_04[3], normal_strength=0.54,
)
MAT_04_BLOUSE = make_cloth_mat(
    "Mat_Silk04_Temple_Blouse", (0.06, 0.16, 0.56), roughness=0.34, metallic=0.04, sheen=0.60,
    normal_file=TEX_04[1], uv_scale=(3.2, 3.2), normal_strength=0.44, direct_tex=False,
)
MAT_04_PALLU = make_cloth_mat(
    "Mat_Silk04_Temple_Pallu", roughness=0.34, metallic=0.05, sheen=0.62,
    tex_file=TEX_04[4], normal_file=TEX_04[1], rough_file=TEX_04[6], metal_file=TEX_04[5], normal_strength=0.54,
)
MAT_04_TASSEL = make_cloth_mat("Mat_Silk04_Tassel", (0.46, 0.06, 0.14), roughness=0.46, metallic=0.14, sheen=0.38)

# 05. Soft Silk
MAT_05_SKIRT = make_cloth_mat(
    "Mat_Silk05_Soft_Skirt", roughness=0.28, metallic=0.03, sheen=0.72,
    tex_file=TEX_05[0], normal_file=TEX_05[1], rough_file=TEX_05[2], metal_file=TEX_05[3], normal_strength=0.40,
)
MAT_05_BLOUSE = make_cloth_mat(
    "Mat_Silk05_Soft_Blouse", (0.78, 0.38, 0.43), roughness=0.28, metallic=0.03, sheen=0.72,
    normal_file=TEX_05[1], uv_scale=(3.2, 3.2), normal_strength=0.36, direct_tex=False,
)
MAT_05_PALLU = make_cloth_mat(
    "Mat_Silk05_Soft_Pallu", roughness=0.26, metallic=0.04, sheen=0.74,
    tex_file=TEX_05[4], normal_file=TEX_05[1], rough_file=TEX_05[6], metal_file=TEX_05[5], normal_strength=0.40,
)
MAT_05_TASSEL = make_cloth_mat("Mat_Silk05_Tassel", (0.76, 0.36, 0.42), roughness=0.44, metallic=0.10, sheen=0.45)

# 06. South Indian Bridal Silk
MAT_06_SKIRT = make_cloth_mat(
    "Mat_Silk06_Bridal_Skirt", roughness=0.32, metallic=0.14, sheen=0.66,
    tex_file=TEX_06[0], normal_file=TEX_06[1], rough_file=TEX_06[2], metal_file=TEX_06[3], normal_strength=0.72,
)
MAT_06_BLOUSE = make_cloth_mat(
    "Mat_Silk06_Bridal_Blouse", (0.62, 0.08, 0.06), roughness=0.30, metallic=0.16, sheen=0.66,
    tex_file=TEX_06[0], normal_file=TEX_06[1], rough_file=TEX_06[2], metal_file=TEX_06[3], uv_scale=(2.2, 2.2), normal_strength=0.64,
)
MAT_06_PALLU = make_cloth_mat(
    "Mat_Silk06_Bridal_Pallu", roughness=0.30, metallic=0.16, sheen=0.68,
    tex_file=TEX_06[4], normal_file=TEX_06[1], rough_file=TEX_06[6], metal_file=TEX_06[5], normal_strength=0.68,
)
MAT_06_TASSEL = make_cloth_mat("Mat_Silk06_Tassel", (0.86, 0.64, 0.18), roughness=0.22, metallic=0.82, sheen=0.30)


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
# 2. HIGH-RESOLUTION DRAPED MESH BUILDERS & SKINNING WEIGHTS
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


def create_loft_mesh(name, sections, mat, segs=64, subdiv=1, sculpt_fn=None, uv_v_fn=None):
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
        v0 = uv_v_fn(z0) if uv_v_fn is not None else (z0 - z_min) / max(1e-5, z_max - z_min)
        v1 = uv_v_fn(z1) if uv_v_fn is not None else (z1 - z_min) / max(1e-5, z_max - z_min)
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


def create_draped_pallu(
    name,
    ctrl_pts,
    mat,
    across=19,
    thickness=0.0028,
    pleat_amp=0.0052,
    pleat_count=5,
    open_drape=False,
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
    u_coords = []
    for k in range(across):
        u_coords.append(k / (across - 1))
    for k in range(across - 2, 0, -1):
        u_coords.append(k / (across - 1))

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

        tail_relax = 1.0 + 0.55 * smoothstep(0.55, 1.0, v_frac)

        ring = []
        for k in range(across):
            s = -1.0 + 2.0 * k / (across - 1)
            cup = -(s * s) * cup_depth
            if open_drape:
                phase = s * math.pi * 2.4 + math.sin(v_frac * math.pi * 2.0) * 0.40
                fold = (math.sin(phase) * 0.72 + math.sin(phase * 2.0) * 0.24) * pleat_amp * tail_relax * (1.0 - 0.18 * s * s)
            else:
                ph = s * math.pi * pleat_count
                fold = (math.sin(ph) + 0.34 * math.sin(2.0 * ph)) * pleat_amp * tail_relax * (1.0 - 0.22 * s * s)
            pos = p + side * (s * hw) + out_n * (cup + fold + thickness * 0.5)
            ring.append(bm.verts.new(pos))

        for k in range(across - 2, 0, -1):
            s = -1.0 + 2.0 * k / (across - 1)
            cup = -(s * s) * cup_depth
            if open_drape:
                phase = s * math.pi * 2.4 + math.sin(v_frac * math.pi * 2.0) * 0.40
                fold = (math.sin(phase) * 0.62 + math.sin(phase * 2.0) * 0.20) * pleat_amp * tail_relax * (1.0 - 0.18 * s * s)
            else:
                ph = s * math.pi * pleat_count
                fold = (math.sin(ph) + 0.28 * math.sin(2.0 * ph)) * pleat_amp * 0.72 * tail_relax * (1.0 - 0.22 * s * s)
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
            u0 = u_coords[i]
            u1 = u_coords[ni]
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)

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


def create_front_pleat_panel(name, skirt_sec, mat, n_pleats=5, pleat_depth=0.015, subdiv=1):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    z_min = skirt_sec[0][0]
    z_max = skirt_sec[-1][0]
    across = n_pleats * 6 + 1
    rings = []

    for sec in skirt_sec:
        z, cx, cy, rx, ry = sec[:5]
        front_b = sec[6] if len(sec) > 6 else 0.0
        t_down = smoothstep(z_max, z_min, z)
        half_w = 0.056 + 0.066 * (t_down ** 0.85)
        depth_here = pleat_depth * (0.25 + 0.75 * (t_down ** 0.7))
        ring = []
        for k in range(across):
            s = -1.0 + 2.0 * k / (across - 1)
            x = cx + 0.008 + s * half_w
            nx_ratio = max(-0.92, min(0.92, x / max(0.05, rx)))
            sa = -math.sqrt(max(0.05, 1.0 - nx_ratio * nx_ratio))
            ca = nx_ratio
            base_y = cy + ry * sa - front_b * ((-sa) ** 1.6) * (0.68 + 0.32 * (1.0 - ca * ca))
            ph = (k / float(across - 1)) * n_pleats * math.pi * 2.0
            knife = math.sin(ph) + 0.42 * math.sin(2.0 * ph) + 0.14 * math.sin(3.0 * ph)
            edge_fade = smoothstep(1.0, 0.86, abs(s))
            y = base_y - (0.0055 + 0.0045 * t_down + (knife * 0.5 + 0.5) * depth_here) * edge_fade - 0.0025
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)

    n_sec = len(skirt_sec)
    for si in range(n_sec - 1):
        r0, r1 = rings[si], rings[si + 1]
        v0 = (skirt_sec[si][0] - z_min) / max(1e-5, z_max - z_min)
        v1 = (skirt_sec[si + 1][0] - z_min) / max(1e-5, z_max - z_min)
        for k in range(across - 1):
            f = bm.faces.new((r0[k], r0[k + 1], r1[k + 1], r1[k]))
            f.smooth = True
            u0 = 0.42 + 0.16 * (k / float(across - 1))
            u1 = 0.42 + 0.16 * ((k + 1) / float(across - 1))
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


def create_sphere_bead(name, center, radius, mat, segs=10, rings_n=6):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings_n, radius=radius)
    for v in bm.verts:
        v.co += Vector(center)
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        f.smooth = True
        for loop in f.loops:
            loop[uv_layer].uv = (0.5, 0.5)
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
        else:
            t = smoothstep(1.125, 1.015, z)
            return {f"UpperArm_{side}": 1.0 - t, f"Forearm_{side}": t}
    return _fn


def dress_skirt_weights(co):
    x, y, z = co.x, co.y, co.z
    if z >= 0.90:
        return torso_weights(co)
    w_left = smoothstep(-0.05, 0.05, x)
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
    phys_t = smoothstep(0.88, 0.25, z) * 0.44
    if z > 0.76:
        t = smoothstep(0.90, 0.76, z) * 0.85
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
        leg_share = 0.90 * (1.0 - phys_t)
        hips_share = 0.10 * (1.0 - phys_t)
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
        shin_t = smoothstep(0.46, 0.18, z)
        rem = 1.0 - phys_t
        thigh_w = rem * 0.92 * (1.0 - 0.52 * shin_t)
        shin_w = rem * 0.92 * (0.52 * shin_t)
        return {
            "Hips": rem * 0.08,
            "Thigh_L": thigh_w * w_left,
            "Thigh_R": thigh_w * w_right,
            "Shin_L": shin_w * w_left,
            "Shin_R": shin_w * w_right,
            "Skirt_Front": phys_t * w_front,
            "Skirt_Back": phys_t * w_back,
            "Skirt_L": phys_t * w_l,
            "Skirt_R": phys_t * w_r,
        }


def pallu_weights(co):
    if co.y > 0.068 and co.z < 1.27:
        t = smoothstep(1.27, 0.88, co.z)
        return {"Chest": 1.0 - t * 0.86, "Pallu_Trail": t * 0.86}
    return torso_weights(co)


# ============================================================
# 3. SOUTH INDIAN SILK SAREE 3D COUTURE BUILDER
# ============================================================
def build_silk_saree(
    name,
    skirt_mat,
    blouse_mat,
    pallu_mat,
    border_mat,
    tassel_mat,
    waist_mat=None,
    sleeve_len_z=1.196,
    sleeve_cuff_h=0.028,
    sleeve_ornate=False,
    back_neck_dip=0.118,
    front_neck_dip=0.084,
    blouse_hem_z=1.084,
    blouse_back_hem_trim=False,
    bridal_neck_trim=False,
    has_back_dori=False,
    dori_mat=None,
    has_kamarbandh=False,
    skirt_flare=1.0,
    pleat_depth=0.016,
    n_front_pleats=5,
    border_band_h=0.088,
    pallu_end_z=0.40,
    pallu_width=0.086,
    open_flowing_pallu=False,
):
    parts = []
    if waist_mat is None:
        waist_mat = blouse_mat
    if dori_mat is None:
        dori_mat = blouse_mat

    # ---- A. TAILORED 3D SILK BLOUSE (CHOLI) ----
    def sculpt_blouse(x, y, z, ca, sa):
        if sa < -0.08:
            for sx in (1.0, -1.0):
                dx = (x - sx * 0.064) / 0.067
                dz = (z - 1.195) / 0.070
                d2 = dx * dx + dz * dz
                if d2 < 1.0:
                    y -= ((1.0 - d2) ** 1.85) * 0.041
        if z > 1.272:
            t_top = smoothstep(1.272, 1.352, z)
            if sa > 0.20 and abs(x) < 0.096:
                w_b = smoothstep(0.096, 0.012, abs(x)) * smoothstep(0.20, 0.70, sa)
                z -= back_neck_dip * w_b * t_top
            elif sa < -0.20 and abs(x) < 0.092:
                w_f = smoothstep(0.092, 0.012, abs(x)) * smoothstep(-0.20, -0.70, sa)
                z -= front_neck_dip * w_f * t_top
        return (x, y, z)

    blouse_sec = [
        (blouse_hem_z,         0.0, -0.005, 0.129, 0.089, 0.003, 0.008),
        (blouse_hem_z + 0.045, 0.0, -0.005, 0.138, 0.097, 0.004, 0.011),
        (1.195,                0.0, -0.007, 0.150, 0.104, 0.004, 0.014),
        (1.268,                0.0, -0.004, 0.154, 0.095, 0.004, 0.010),
        (1.324,                0.0, -0.001, 0.148, 0.079, 0.003, 0.005),
        (1.350,                0.0,  0.001, 0.120, 0.066, 0.003, 0.003),
    ]
    blouse_body = create_loft_mesh(
        f"{name}_blouse", blouse_sec, blouse_mat, segs=56, subdiv=1, sculpt_fn=sculpt_blouse
    )
    assign_weights(blouse_body, torso_weights)
    parts.append(blouse_body)

    if bridal_neck_trim:
        ntrim = create_loft_mesh(
            f"{name}_necktrim",
            [
                (1.341, 0.0, 0.001, 0.122, 0.068, 0.004, 0.004),
                (1.352, 0.0, 0.001, 0.118, 0.066, 0.004, 0.004),
            ],
            border_mat, segs=48, subdiv=0, sculpt_fn=sculpt_blouse,
        )
        assign_weights(ntrim, torso_weights)
        parts.append(ntrim)

    if blouse_back_hem_trim:
        # Woven gold zari hem band along bottom edge of blouse (like Temple-Border & Kanchipuram back view)
        htrim = create_loft_mesh(
            f"{name}_hemtrim",
            [
                (blouse_hem_z - 0.001, 0.0, -0.005, 0.131, 0.091, 0.004, 0.009),
                (blouse_hem_z + 0.020, 0.0, -0.005, 0.134, 0.093, 0.004, 0.010),
            ],
            border_mat, segs=48, subdiv=0,
        )
        assign_weights(htrim, torso_weights)
        parts.append(htrim)

    # 3D Back Dori Tie with central knot & hanging twin tassel strings (Kanchipuram, Temple-Border, Bridal)
    if has_back_dori:
        dori_z = 1.304
        dori_y = 0.088
        # Horizontal tie string spanning upper back U-neck
        cord_pts = [
            ((-0.072, dori_y - 0.008, dori_z + 0.003), 0.0022, 0.0022),
            ((-0.036, dori_y + 0.001, dori_z + 0.001), 0.0020, 0.0020),
            (( 0.000, dori_y + 0.005, dori_z),         0.0028, 0.0028),
            (( 0.036, dori_y + 0.001, dori_z + 0.001), 0.0020, 0.0020),
            (( 0.072, dori_y - 0.008, dori_z + 0.003), 0.0022, 0.0022),
        ]
        cord = create_tube_along_points(f"{name}_dori_cord", cord_pts, dori_mat, segs=8, cap_start=True, cap_end=True, subdiv=0)
        assign_weights(cord, torso_weights)
        parts.append(cord)

        # Two delicate hanging dori strings with golden latkan bell tassels
        for sx, tag in ((-1.0, "R"), (1.0, "L")):
            hang_pts = [
                ((0.0, dori_y + 0.005, dori_z),                  0.0020, 0.0020),
                ((sx * 0.014, dori_y + 0.010, dori_z - 0.028),   0.0018, 0.0018),
                ((sx * 0.020, dori_y + 0.012, dori_z - 0.058),   0.0018, 0.0018),
            ]
            hang = create_tube_along_points(f"{name}_dori_hang_{tag}", hang_pts, dori_mat, segs=6, cap_end=True, subdiv=0)
            assign_weights(hang, torso_weights)
            parts.append(hang)

            latkan_pts = [
                ((sx * 0.020, dori_y + 0.012, dori_z - 0.056), 0.0032, 0.0032),
                ((sx * 0.021, dori_y + 0.013, dori_z - 0.072), 0.0068, 0.0068),
            ]
            latkan = create_tube_along_points(f"{name}_dori_latkan_{tag}", latkan_pts, MAT_ZARI_GOLD, segs=8, cap_start=True, cap_end=True, subdiv=0)
            assign_weights(latkan, torso_weights)
            parts.append(latkan)

    # Fitted silk sleeves with woven gold zari sleeve borders
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        aw = arm_weights(sname)
        slv_pts = [
            ((sx * 0.116, 0.001, 1.338), 0.0440, 0.0430),
            ((sx * 0.144, 0.002, 1.326), 0.0525, 0.0505),
            ((sx * 0.163, 0.002, 1.300), 0.0485, 0.0475),
            ((sx * 0.174, 0.003, (1.300 + sleeve_len_z) * 0.5), 0.0455, 0.0450),
            ((sx * 0.183, 0.004, sleeve_len_z), 0.0436, 0.0436),
        ]
        slv = create_tube_along_points(f"{name}_slv_{sname}", slv_pts, blouse_mat, segs=22, subdiv=1)
        assign_weights(slv, aw)
        parts.append(slv)

        cuff_pts = [
            ((sx * 0.177, 0.004, sleeve_len_z + sleeve_cuff_h), 0.0455, 0.0455),
            ((sx * 0.184, 0.004, sleeve_len_z - 0.002), 0.0450, 0.0450),
        ]
        cuff = create_tube_along_points(f"{name}_cuff_{sname}", cuff_pts, border_mat, segs=22, subdiv=0)
        assign_weights(cuff, aw)
        parts.append(cuff)

        if sleeve_ornate:
            mid_pts = [
                ((sx * 0.166, 0.003, sleeve_len_z + sleeve_cuff_h + 0.032), 0.0462, 0.0462),
                ((sx * 0.173, 0.003, sleeve_len_z + sleeve_cuff_h + 0.010), 0.0456, 0.0456),
            ]
            orn = create_tube_along_points(f"{name}_orn_{sname}", mid_pts, border_mat, segs=22, subdiv=0)
            assign_weights(orn, aw)
            parts.append(orn)

    # ---- B. ORGANIC DRAPED SILK SAREE SKIRT & 3D KUCHI PLEATS ----
    sf = skirt_flare
    skirt_sec = [
        (0.044, 0.0,  0.003, 0.222 * sf, 0.166 * sf, 0.022, 0.022),
        (0.110, 0.0,  0.003, 0.214 * sf, 0.160 * sf, 0.021, 0.021),
        (0.185, 0.0,  0.003, 0.205 * sf, 0.153 * sf, 0.020, 0.020),
        (0.265, 0.0,  0.004, 0.195 * sf, 0.145 * sf, 0.019, 0.019),
        (0.350, 0.0,  0.004, 0.186 * sf, 0.137 * sf, 0.018, 0.018),
        (0.435, 0.0,  0.004, 0.178 * sf, 0.130 * sf, 0.018, 0.016),
        (0.520, 0.0,  0.005, 0.173,      0.124,      0.018, 0.015),
        (0.605, 0.0,  0.005, 0.171,      0.120,      0.020, 0.013),
        (0.690, 0.0,  0.005, 0.172,      0.118,      0.023, 0.012),
        (0.765, 0.0,  0.005, 0.175,      0.118,      0.027, 0.011),
        (0.830, 0.0,  0.005, 0.176,      0.117,      0.031, 0.010),
        (0.880, 0.0,  0.004, 0.172,      0.114,      0.030, 0.009),
        (0.925, 0.0,  0.002, 0.156,      0.104,      0.020, 0.008),
        (0.968, 0.0, -0.001, 0.138,      0.093,      0.011, 0.007),
        (1.008, 0.0, -0.004, 0.124,      0.085,      0.004, 0.006),
    ]

    def sculpt_skirt(x, y, z, ca, sa):
        t_hem = smoothstep(0.68, 0.044, z)
        ang = math.atan2(y, x)
        soft_drape = (
            math.sin(ang * 5.0 + z * 1.6) * 0.010
            + math.sin(ang * 8.0 - z * 1.1 + 0.7) * 0.005
        ) * (t_hem ** 1.25)
        diag_fold = math.sin((z * 11.0 + x * 7.5)) * 0.0034 * smoothstep(0.55, 0.88, z) * smoothstep(1.00, 0.90, z)
        r_scale = 1.0 + soft_drape + diag_fold
        x *= r_scale
        y *= r_scale
        return (x, y, z)

    skirt_obj = create_loft_mesh(
        f"{name}_skirt", skirt_sec, skirt_mat, segs=84, subdiv=1, sculpt_fn=sculpt_skirt
    )
    assign_weights(skirt_obj, dress_skirt_weights)
    parts.append(skirt_obj)

    pleat_panel = create_front_pleat_panel(
        f"{name}_kuchi_pleats", skirt_sec, skirt_mat, n_pleats=n_front_pleats, pleat_depth=pleat_depth * 1.18, subdiv=1
    )
    assign_weights(pleat_panel, dress_skirt_weights)
    parts.append(pleat_panel)

    # Tucked silk saree waistband roll
    waist_roll = create_loft_mesh(
        f"{name}_waist_tuck",
        [
            (0.992, 0.0, -0.003, 0.130, 0.089, 0.005, 0.008),
            (1.005, 0.0, -0.004, 0.128, 0.088, 0.004, 0.009),
            (1.016, 0.0, -0.004, 0.124, 0.085, 0.003, 0.007),
        ],
        waist_mat, segs=56, subdiv=1,
    )
    assign_weights(waist_roll, torso_weights)
    parts.append(waist_roll)

    # ---- B2. 3D SCULPTED GOLD KAMARBANDH / ODDIYANAM WAISTBELT (SOUTH INDIAN BRIDAL) ----
    if has_kamarbandh:
        belt_obj = create_loft_mesh(
            f"{name}_kamarbandh",
            [
                (0.986, 0.0, -0.004, 0.136, 0.094, 0.007, 0.011),
                (1.000, 0.0, -0.004, 0.139, 0.096, 0.008, 0.013),
                (1.014, 0.0, -0.004, 0.135, 0.093, 0.007, 0.011),
            ],
            MAT_KAMARBANDH_GOLD, segs=64, subdiv=1,
        )
        assign_weights(belt_obj, torso_weights)
        parts.append(belt_obj)

        # Front central temple medallion + ruby cabochon + gold bead drops
        med_center = (0.0, -0.111, 1.000)
        med = create_sphere_bead(f"{name}_kb_med", med_center, 0.016, MAT_KAMARBANDH_GOLD, segs=12, rings_n=8)
        med.scale = (1.35, 0.45, 1.05)
        assign_weights(med, torso_weights)
        parts.append(med)

        ruby = create_sphere_bead(f"{name}_kb_ruby", (0.0, -0.118, 1.000), 0.0065, MAT_KAMARBANDH_RUBY, segs=10, rings_n=6)
        assign_weights(ruby, torso_weights)
        parts.append(ruby)

        for bi in range(-5, 6):
            ang = -math.pi * 0.5 + bi * 0.22
            bx = math.cos(ang) * 0.141
            by = math.sin(ang) * 0.109 - 0.004
            bead = create_sphere_bead(f"{name}_kb_bead_{bi}", (bx, by, 0.983), 0.0048, MAT_KAMARBANDH_GOLD, segs=8, rings_n=5)
            assign_weights(bead, torso_weights)
            parts.append(bead)

    # ---- C. DIAGONAL BACK-WRAP ZARI BORDER RIBBON (FLUSH ON BACK!) ----
    diag_ctrl = []
    for k in range(10):
        u = k / 9.0
        z_d = 0.09 + u * 0.74
        ang = math.radians(122.0 - u * 74.0)
        t_low = smoothstep(0.65, 0.044, z_d)
        t_hip = smoothstep(0.55, 0.83, z_d)
        rx_d = 0.175 * (1.0 - t_low) + (0.222 * sf) * t_low + 0.0075
        ry_d = 0.120 * (1.0 - t_low) + (0.167 * sf) * t_low + 0.0090
        back_bulge = 0.022 * (1.0 - t_hip) + 0.033 * t_hip
        px = -math.cos(ang) * rx_d
        py = math.sin(ang) * ry_d + back_bulge * (max(0.0, math.sin(ang)) ** 1.4) + 0.006
        nh = (-math.cos(ang), max(0.35, math.sin(ang)), 0.03)
        diag_ctrl.append(((px, py, z_d), border_band_h * 0.34, nh, 0.003))
    diag_rib = create_draped_pallu(
        f"{name}_diag_border", diag_ctrl, border_mat, across=7, thickness=0.0020,
        pleat_amp=0.0, pleat_count=1, open_drape=False, steps_per_seg=2, subdiv=1,
    )
    assign_weights(diag_rib, dress_skirt_weights)
    parts.append(diag_rib)

    # ---- D. NATURAL LAYERED 3D DRAPED SILK PALLU ----
    if open_flowing_pallu:
        # Soft Silk: softer, wider, fluidly cascading pallu
        pallu_ctrl = [
            ((-0.138, -0.028, 0.968), 0.074, (-0.82, -0.55, 0.00), 0.012),
            ((-0.092, -0.092, 1.045), 0.098, (-0.48, -0.87, 0.00), 0.016),
            ((-0.022, -0.140, 1.135), 0.118, (-0.12, -0.99, 0.05), 0.018),
            (( 0.044, -0.152, 1.218), 0.114, ( 0.18, -0.97, 0.14), 0.018),
            (( 0.092, -0.096, 1.312), 0.094, ( 0.42, -0.66, 0.62), 0.015),
            (( 0.105,  0.004, 1.356), 0.088, ( 0.32,  0.06, 0.95), 0.012),
            (( 0.106,  0.092, 1.268), 0.122, ( 0.28,  0.94, 0.18), 0.014),
            (( 0.098,  0.122, 1.070), 0.148, ( 0.22,  0.97, 0.00), 0.016),
            (( 0.088,  0.144, 0.820), 0.166, ( 0.16,  0.98, 0.00), 0.018),
            (( 0.078,  0.168, 0.540), 0.178, ( 0.12,  0.99, -0.03), 0.018),
            (( 0.072,  0.186, pallu_end_z), 0.186, ( 0.10,  0.99, -0.05), 0.018),
        ]
        pallu_obj = create_draped_pallu(
            f"{name}_pallu", pallu_ctrl, pallu_mat, across=21, thickness=0.0022,
            pleat_amp=0.0068, pleat_count=4, open_drape=True, steps_per_seg=3, subdiv=1,
        )
    else:
        pw = pallu_width
        pallu_ctrl = [
            ((-0.140, -0.026, 0.964), pw * 0.96, (-0.82, -0.55, 0.00), 0.012),
            ((-0.094, -0.092, 1.042), pw * 1.20, (-0.48, -0.87, 0.00), 0.015),
            ((-0.022, -0.142, 1.136), pw * 1.36, (-0.12, -0.99, 0.05), 0.018),
            (( 0.044, -0.152, 1.220), pw * 1.22, ( 0.18, -0.97, 0.14), 0.017),
            (( 0.090, -0.096, 1.314), pw * 0.94, ( 0.40, -0.66, 0.63), 0.014),
            (( 0.102,  0.004, 1.356), pw * 0.86, ( 0.28,  0.06, 0.95), 0.011),
            (( 0.103,  0.090, 1.270), pw * 0.96, ( 0.26,  0.94, 0.18), 0.012),
            (( 0.100,  0.118, 1.090), pw * 1.04, ( 0.22,  0.97, 0.00), 0.013),
            (( 0.096,  0.138, 0.880), pw * 1.12, ( 0.18,  0.98, 0.00), 0.014),
            (( 0.092,  0.158, 0.670), pw * 1.18, ( 0.14,  0.99, -0.03), 0.014),
            (( 0.088,  0.176, pallu_end_z), pw * 1.24, ( 0.12,  0.99, -0.04), 0.015),
        ]
        pallu_obj = create_draped_pallu(
            f"{name}_pallu", pallu_ctrl, pallu_mat, across=19, thickness=0.0029,
            pleat_amp=0.0050, pleat_count=5, open_drape=False, steps_per_seg=3, subdiv=1,
        )
    assign_weights(pallu_obj, pallu_weights)
    parts.append(pallu_obj)

    # ---- E. 3D KNOTTED PALLU TASSELS (KUNCHALAM) ----
    end_pt, end_hw, _, _ = pallu_ctrl[-1]
    n_tassels = 11 if open_flowing_pallu else 9
    for ti in range(n_tassels):
        frac = -0.88 + 1.76 * (ti / max(1, n_tassels - 1))
        tx = end_pt[0] + frac * end_hw * 0.90
        ty = end_pt[1] + 0.003
        tz = end_pt[2]
        t_pts = [
            ((tx, ty, tz + 0.005), 0.0030, 0.0030),
            ((tx, ty + 0.003, tz - 0.016), 0.0024, 0.0024),
            ((tx, ty + 0.006, tz - 0.036), 0.0038, 0.0038),
        ]
        tobj = create_tube_along_points(f"{name}_tassel_{ti}", t_pts, tassel_mat, segs=6, cap_end=True, subdiv=0)
        assign_weights(tobj, pallu_weights)
        parts.append(tobj)

    saree_obj = join_objects(parts, name)
    attach_armature(saree_obj)
    return saree_obj


# ============================================================
# 4. BUILD ALL 6 DISTINCT BATCH 02 SOUTH INDIAN SILK SAREES
# ============================================================
# 01. Kanchipuram Silk Saree
saree_01 = build_silk_saree(
    "saree_silk_01_kanchipuram",
    skirt_mat=MAT_01_SKIRT,
    blouse_mat=MAT_01_BLOUSE,
    pallu_mat=MAT_01_PALLU,
    border_mat=MAT_ZARI_GOLD,
    tassel_mat=MAT_01_TASSEL,
    waist_mat=MAT_01_BLOUSE,
    sleeve_len_z=1.188,
    sleeve_cuff_h=0.038,
    back_neck_dip=0.128,
    front_neck_dip=0.086,
    blouse_hem_z=1.082,
    blouse_back_hem_trim=True,
    has_back_dori=True,
    dori_mat=MAT_01_BLOUSE,
    skirt_flare=1.03,
    pleat_depth=0.017,
    n_front_pleats=5,
    border_band_h=0.098,
    pallu_end_z=0.38,
    pallu_width=0.088,
)

# 02. Mysore Silk Saree
saree_02 = build_silk_saree(
    "saree_silk_02_mysore",
    skirt_mat=MAT_02_SKIRT,
    blouse_mat=MAT_02_BLOUSE,
    pallu_mat=MAT_02_PALLU,
    border_mat=MAT_EMERALD_ZARI,
    tassel_mat=MAT_02_TASSEL,
    waist_mat=MAT_02_SKIRT,
    sleeve_len_z=1.200,
    sleeve_cuff_h=0.024,
    back_neck_dip=0.114,
    front_neck_dip=0.084,
    blouse_hem_z=1.084,
    skirt_flare=0.98,
    pleat_depth=0.014,
    n_front_pleats=5,
    border_band_h=0.084,
    pallu_end_z=0.39,
    pallu_width=0.084,
)

# 03. Banarasi Silk Saree
saree_03 = build_silk_saree(
    "saree_silk_03_banarasi",
    skirt_mat=MAT_03_SKIRT,
    blouse_mat=MAT_03_BLOUSE,
    pallu_mat=MAT_03_PALLU,
    border_mat=MAT_ZARI_GOLD,
    tassel_mat=MAT_03_TASSEL,
    waist_mat=MAT_03_BLOUSE,
    sleeve_len_z=1.190,
    sleeve_cuff_h=0.036,
    back_neck_dip=0.116,
    front_neck_dip=0.086,
    blouse_hem_z=1.082,
    skirt_flare=1.04,
    pleat_depth=0.017,
    n_front_pleats=6,
    border_band_h=0.102,
    pallu_end_z=0.36,
    pallu_width=0.090,
)

# 04. Temple-Border Silk Saree
saree_04 = build_silk_saree(
    "saree_silk_04_temple_border",
    skirt_mat=MAT_04_SKIRT,
    blouse_mat=MAT_04_BLOUSE,
    pallu_mat=MAT_04_PALLU,
    border_mat=MAT_ZARI_GOLD,
    tassel_mat=MAT_04_TASSEL,
    waist_mat=MAT_04_BLOUSE,
    sleeve_len_z=1.196,
    sleeve_cuff_h=0.030,
    back_neck_dip=0.126,
    front_neck_dip=0.084,
    blouse_hem_z=1.084,
    blouse_back_hem_trim=True,
    has_back_dori=True,
    dori_mat=MAT_04_BLOUSE,
    skirt_flare=1.01,
    pleat_depth=0.016,
    n_front_pleats=5,
    border_band_h=0.092,
    pallu_end_z=0.40,
    pallu_width=0.086,
)

# 05. Soft Silk Saree
saree_05 = build_silk_saree(
    "saree_silk_05_soft_silk",
    skirt_mat=MAT_05_SKIRT,
    blouse_mat=MAT_05_BLOUSE,
    pallu_mat=MAT_05_PALLU,
    border_mat=MAT_ZARI_CHAMPAGNE,
    tassel_mat=MAT_05_TASSEL,
    waist_mat=MAT_05_BLOUSE,
    sleeve_len_z=1.194,
    sleeve_cuff_h=0.022,
    back_neck_dip=0.114,
    front_neck_dip=0.088,
    blouse_hem_z=1.084,
    skirt_flare=1.05,
    pleat_depth=0.014,
    n_front_pleats=5,
    border_band_h=0.080,
    pallu_end_z=0.30,
    pallu_width=0.092,
    open_flowing_pallu=True,
)

# 06. South Indian Bridal Silk Saree
saree_06 = build_silk_saree(
    "saree_silk_06_bridal",
    skirt_mat=MAT_06_SKIRT,
    blouse_mat=MAT_06_BLOUSE,
    pallu_mat=MAT_06_PALLU,
    border_mat=MAT_ZARI_GOLD,
    tassel_mat=MAT_06_TASSEL,
    waist_mat=MAT_06_BLOUSE,
    sleeve_len_z=1.186,
    sleeve_cuff_h=0.036,
    sleeve_ornate=True,
    back_neck_dip=0.124,
    front_neck_dip=0.086,
    blouse_hem_z=1.080,
    blouse_back_hem_trim=True,
    bridal_neck_trim=True,
    has_back_dori=True,
    dori_mat=MAT_06_BLOUSE,
    has_kamarbandh=True,
    skirt_flare=1.07,
    pleat_depth=0.018,
    n_front_pleats=6,
    border_band_h=0.106,
    pallu_end_z=0.35,
    pallu_width=0.092,
)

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
print(f"Exported Batch 02 South Indian Silk Sarees GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 5. RENDER BALANCED STUDIO 3D THUMBNAILS (3x2 ATLAS)
# ============================================================
SAREE_NAMES = [
    "saree_silk_01_kanchipuram",
    "saree_silk_02_mysore",
    "saree_silk_03_banarasi",
    "saree_silk_04_temple_border",
    "saree_silk_05_soft_silk",
    "saree_silk_06_bridal",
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
scene.cycles.transparent_max_bounces = 3
scene.cycles.use_denoising = False

TILE_W, TILE_H = 240, 320
scene.render.resolution_x = TILE_W
scene.render.resolution_y = TILE_H
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.exposure = -0.32

world = bpy.data.worlds.new("SilkThumbWorld")
scene.world = world
world.use_nodes = True
nt = world.node_tree
bg = nt.nodes.get("Background")
bg.inputs["Color"].default_value = (0.74, 0.68, 0.62, 1.0)
bg.inputs["Strength"].default_value = 0.58


def add_area(name, loc, rot_deg, energy, size, color):
    ld = bpy.data.lights.new(name, type='AREA')
    ld.energy = energy
    ld.size = size
    ld.color = color
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    lo.rotation_euler = Euler([math.radians(a) for a in rot_deg], 'XYZ')
    scene.collection.objects.link(lo)


add_area("Key", (2.1, -2.0, 2.2), (56, 0, 44), 96, 1.5, (1.0, 0.94, 0.86))
add_area("Fill", (-2.2, -1.6, 1.3), (72, 0, -52), 38, 2.2, (0.86, 0.90, 1.0))
add_area("Rim", (-0.4, 2.2, 1.8), (-60, 0, 180), 72, 1.8, (1.0, 0.88, 0.68))

cam_d = bpy.data.cameras.new("ThumbCam")
cam_d.lens = 54
cam_o = bpy.data.objects.new("ThumbCam", cam_d)
scene.collection.objects.link(cam_o)
scene.camera = cam_o
cam_o.location = Vector((0.36, -2.85, 0.96))
look_dir = Vector((0.0, 0.0, 0.86)) - cam_o.location
cam_o.rotation_euler = look_dir.to_track_quat('-Z', 'Y').to_euler()

bpy.ops.import_scene.gltf(filepath=SISHNA_GLB)
keep_sishna = {"sishna_body", "sishna_eyes", "sishna_eyelashes", "sishna_eyelid_L", "sishna_eyelid_R",
               "hair_long_black", "shoes_gold_juttis"}
for o in list(bpy.data.objects):
    if o.type == 'MESH':
        is_keep = any(o.name == k or o.name.startswith(k + ".") for k in keep_sishna)
        o.hide_render = not is_keep
        o.hide_viewport = not is_keep

bpy.ops.import_scene.gltf(filepath=OUT_GLB)
saree_objs = {}
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.name.startswith("saree_silk_"):
        base_name = o.name.split(".")[0]
        saree_objs[base_name] = o
        o.hide_render = True
        o.hide_viewport = True

COLS, ROWS = 3, 2
atlas = Image.new("RGBA", (COLS * TILE_W, ROWS * TILE_H), (0, 0, 0, 0))

for idx, sname in enumerate(SAREE_NAMES):
    for k, obj in saree_objs.items():
        show = (k == sname)
        obj.hide_render = not show
        obj.hide_viewport = not show
    out_tile = os.path.join(TMP_THUMBS, f"{sname}.png")
    scene.render.filepath = out_tile
    bpy.ops.render.render(write_still=True)

    bg_card = Image.new("RGBA", (TILE_W, TILE_H), (28, 22, 46, 255))
    d = ImageDraw.Draw(bg_card)
    for y in range(TILE_H):
        t = y / TILE_H
        r = int(42 * (1 - t) + 18 * t)
        g = int(32 * (1 - t) + 14 * t)
        b = int(66 * (1 - t) + 32 * t)
        d.line([(0, y), (TILE_W, y)], fill=(r, g, b, 255))
    halo = Image.new("RGBA", (TILE_W, TILE_H), (0, 0, 0, 0))
    hd = ImageDraw.Draw(halo)
    hd.ellipse([26, 20, TILE_W - 26, TILE_H - 28], fill=(242, 196, 100, 46))
    halo = halo.filter(ImageFilter.GaussianBlur(28))
    bg_card.alpha_composite(halo)

    fg = Image.open(out_tile).convert("RGBA")
    bg_card.alpha_composite(fg)

    col = idx % COLS
    row = idx // COLS
    atlas.paste(bg_card, (col * TILE_W, row * TILE_H))

atlas.save(OUT_ATLAS)
print(f"Saved Batch 02 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")
