"""
Build Batch 06 — Lehenga & Ghagra (6 unique, wearable, fully rigged 3D outfits)
into assets/models/clothing/batch06_lehengas.glb, using Sishna's exact 33-bone SishnaRig
armature and body measurements so every outfit fits Sishna with zero clipping, showcases
her subtle realistic midriff navel naturally, and deforms with tailored cloth physics across
Idle, Walk, Turn, Dance, Wave, and Sit.

Six Unique Designs (matching Batch 06 reference collage):
1. Traditional Circular Lehenga — Deep crimson red & antique gold zari; short-sleeve embroidered
   choli with back tie-up dori & double tassels, full circular flared skirt with radial folds,
   tall ornate gold motifs & heavy gold border, crimson & gold-bordered dupatta.
2. Panelled Lehenga — Deep peacock teal & antique gold zari; sleeveless U-neck choli with back
   dori & tassels, 12-panel kalidar skirt with sculpted convex panels, recessed vertical gold
   panel seams & vertical kalidar motifs, teal & gold-bordered dupatta.
3. Mermaid-Cut Lehenga — Soft blush pink & silver/pearl embroidery; sleeveless sweetheart-neck
   choli with back dori, fitted hip-to-knee silhouette flaring out dramatically below the knees
   into a fluted mermaid skirt, sheer blush dupatta with silver border.
4. Layered Ruffle Lehenga — Soft lavender/lilac; silver-embellished choli with 3D double-layered
   sheer organza flutter sleeves & back dori, 5-tier overlapping ruffled organza skirt over satin
   lining, sheer lavender dupatta with beaded edge.
5. Sharara-Inspired Lehenga Set — Warm mustard/marigold yellow & ivory-gold embroidery; full-sleeve
   embroidered choli with back dori, authentic two-legged tiered sharara lower garment (divided
   upper peplum/shorts yoke with two separate wide-flared pleated sharara legs), mustard dupatta.
6. Traditional Bridal Lehenga — Deep bridal red & heavy antique gold zari; half-sleeve heavily
   embroidered bridal choli with double bridal tassels, grand voluminous bridal lehenga skirt with
   ornate panelled bridal arches & monumental hem border, sheer red bridal veil/dupatta draped
   over the head/back and framing both shoulders.

Also renders a 3x2 studio thumbnail atlas of Sishna wearing each of the 6 actual 3D outfits
to assets/ui/lehenga_batch06_thumbs.png.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch06_lehenga_tex"
TMP_THUMBS = "/tmp/batch06_lehenga_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch06_lehengas.glb"
OUT_ATLAS = "/workspace/assets/ui/lehenga_batch06_thumbs.png"
SISHNA_GLB = "/workspace/assets/models/sishna.glb"

os.makedirs(TMP_TEX, exist_ok=True)
os.makedirs(TMP_THUMBS, exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(OUT_ATLAS), exist_ok=True)


# ============================================================
# 0. HIGH-RES PROCEDURAL PBR FABRIC, ZARI & EMBROIDERY GENERATORS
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


def make_silk_weave(h, w, freq=2.8, slub=0.14, seed=601):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    warp = np.sin(xx * freq) * 0.5 + 0.5
    weft = np.sin(yy * (freq * 1.05)) * 0.5 + 0.5
    slub_y = value_noise_2d(h, w, 180, 18, seed=seed)
    slub_x = value_noise_2d(h, w, 18, 180, seed=seed + 1)
    fine = value_noise_2d(h, w, 128, 128, seed=seed + 2)
    return np.clip(
        warp * 0.25 + weft * 0.25 + (slub_y * 0.5 + slub_x * 0.5) * (0.26 + slub * 0.44) + fine * 0.16,
        0.0,
        1.0,
    )


def draw_motif_spire(draw, md, cx, y_base, height, width, main_rgb, hi_rgb, metal_val=230):
    """Ornate Indian floral/paisley spire motif rising from lower lehenga border."""
    y_top = y_base - height
    pts = [
        (cx, y_top),
        (cx + int(width * 0.34), y_top + int(height * 0.30)),
        (cx + int(width * 0.50), y_top + int(height * 0.66)),
        (cx + int(width * 0.38), y_base),
        (cx - int(width * 0.38), y_base),
        (cx - int(width * 0.50), y_top + int(height * 0.66)),
        (cx - int(width * 0.34), y_top + int(height * 0.30)),
    ]
    draw.polygon(pts, fill=(*main_rgb, 232), outline=(*hi_rgb, 252))
    if md:
        md.polygon(pts, fill=metal_val)
    # Inner filigree lotus/floral medallions
    for frac, rad_f in ((0.26, 0.16), (0.52, 0.24), (0.78, 0.28)):
        my = y_top + int(height * frac)
        mr = max(3, int(width * rad_f))
        draw.ellipse([cx - mr, my - mr, cx + mr, my + mr], outline=(*hi_rgb, 250), width=2)
        draw.ellipse([cx - max(2, mr // 2), my - max(2, mr // 2), cx + max(2, mr // 2), my + max(2, mr // 2)], fill=(*hi_rgb, 245))
        if md:
            md.ellipse([cx - mr, my - mr, cx + mr, my + mr], fill=min(250, metal_val + 14))
    # Flanking tiny leaf scrolls
    for sx in (-1, 1):
        for frac in (0.44, 0.70):
            lx = cx + sx * int(width * 0.48)
            ly = y_top + int(height * frac)
            draw.ellipse([lx - 5, ly - 8, lx + 5, ly + 8], fill=(*hi_rgb, 225))
            if md:
                md.ellipse([lx - 5, ly - 8, lx + 5, ly + 8], fill=metal_val)


def draw_small_butti(draw, md, cx, cy, scale=1.0, main_rgb=(218, 174, 58), hi_rgb=(252, 228, 142), metal_val=224):
    r = max(3, int(9 * scale))
    pts = [
        (cx, cy - int(r * 1.35)),
        (cx + int(r * 0.78), cy - int(r * 0.1)),
        (cx + int(r * 0.52), cy + int(r * 0.92)),
        (cx, cy + int(r * 1.15)),
        (cx - int(r * 0.52), cy + int(r * 0.92)),
        (cx - int(r * 0.78), cy - int(r * 0.1)),
    ]
    draw.polygon(pts, fill=(*main_rgb, 240), outline=(*hi_rgb, 252))
    if md:
        md.polygon(pts, fill=metal_val)
    ir = max(2, int(r * 0.35))
    draw.ellipse([cx - ir, cy - ir, cx + ir, cy + ir], fill=(*hi_rgb, 255))
    if md:
        md.ellipse([cx - ir, cy - ir, cx + ir, cy + ir], fill=min(252, metal_val + 16))


def draw_zari_border_band(
    draw,
    md,
    W,
    y0,
    y1,
    gold_rgb=(210, 164, 50),
    hi_rgb=(250, 226, 138),
    dark_rgb=(142, 102, 22),
    ornate=True,
    accent_rgb=None,
    metal_val=232,
):
    h = max(6, y1 - y0)
    draw.rectangle([0, y0, W, y1], fill=(*gold_rgb, 255))
    if md:
        md.rectangle([0, y0, W, y1], fill=metal_val)
    for y in range(y0, y1, 3):
        c = hi_rgb if ((y - y0) % 6 == 0) else dark_rgb
        draw.line([(0, y), (W, y)], fill=(*c, 128), width=1)
    draw.rectangle([0, y0, W, y0 + max(2, int(h * 0.08))], fill=(*hi_rgb, 250))
    draw.rectangle([0, y1 - max(2, int(h * 0.08)), W, y1], fill=(*dark_rgb, 250))
    if ornate and h >= 20:
        mid_y = (y0 + y1) // 2
        dh = int(h * 0.30)
        step = max(24, int(h * 0.52))
        for x in range(step // 2, W, step):
            pts = [(x, mid_y - dh), (x + step // 3, mid_y), (x, mid_y + dh), (x - step // 3, mid_y)]
            if accent_rgb:
                draw.polygon(pts, fill=(*accent_rgb, 225), outline=(*hi_rgb, 248))
            else:
                draw.polygon(pts, outline=(*hi_rgb, 242), width=2)
            draw.ellipse([x - 3, mid_y - 3, x + 3, mid_y + 3], fill=(*hi_rgb, 252))
            if md:
                md.polygon(pts, fill=min(252, metal_val + 10))


def generate_lehenga_skirt_fabric(
    key,
    base_rgb,
    design_mode,  # "circular", "panelled", "mermaid", "ruffle", "sharara_upper", "sharara_lower", "bridal"
    rough_base=0.40,
    metal_base=0.04,
    normal_strength=1.18,
    seed=6100,
):
    W, H = 1024, 1024
    weave = make_silk_weave(H, W, freq=2.8, slub=0.13, seed=seed)
    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 7) - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u_norm = xx / W
    v_norm = 1.0 - yy / H  # v=0 at hem (bottom of image y=H), v=1 at waist (top y=0)

    fold_ao = np.ones((H, W), dtype=np.float32)
    if design_mode == "circular":
        fold_ao = 1.0 - 0.068 * (0.5 - 0.5 * np.cos(u_norm * math.pi * 2.0 * 18.0)) * (0.40 + 0.60 * (1.0 - v_norm))
    elif design_mode == "panelled":
        # 12 distinct vertical panels (kalis) with crisp seam darkening
        seam_wave = np.abs(np.sin(u_norm * math.pi * 12.0))
        fold_ao = 0.88 + 0.12 * np.clip(seam_wave / 0.18, 0.0, 1.0)
    elif design_mode == "mermaid":
        # Subtle flutes appearing in lower flared half (v < 0.48)
        flare_m = np.clip((0.50 - v_norm) / 0.35, 0.0, 1.0)
        fold_ao = 1.0 - 0.055 * flare_m * (0.5 - 0.5 * np.cos(u_norm * math.pi * 2.0 * 16.0))
    elif design_mode == "ruffle":
        fold_ao = 1.0 - 0.045 * (0.5 - 0.5 * np.cos(u_norm * math.pi * 2.0 * 24.0))
    elif design_mode in ("sharara_upper", "sharara_lower"):
        fold_ao = 1.0 - 0.055 * (0.5 - 0.5 * np.cos(u_norm * math.pi * 2.0 * 16.0))
    elif design_mode == "bridal":
        seam_wave = np.abs(np.sin(u_norm * math.pi * 14.0))
        fold_ao = 0.90 + 0.10 * np.clip(seam_wave / 0.16, 0.0, 1.0)

    luster = 0.95 + 0.06 * (1.0 - np.abs(v_norm - 0.45) * 0.7)
    r = (base_rgb[0] + (weave - 0.5) * 14.0 + soft_var * 7.0) * fold_ao * luster
    g = (base_rgb[1] + (weave - 0.5) * 13.0 + soft_var * 7.0) * fold_ao * luster
    b = (base_rgb[2] + (weave - 0.5) * 12.0 + soft_var * 6.0) * fold_ao * luster

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    metal_img = Image.new("L", (W, H), int(np.clip(metal_base * 255.0, 0, 255)))
    md = ImageDraw.Draw(metal_img)

    GOLD = (214, 168, 52)
    GOLD_HI = (252, 228, 140)
    GOLD_DK = (146, 106, 22)
    SILVER = (232, 230, 238)
    SILVER_HI = (254, 254, 255)
    SILVER_DK = (168, 164, 178)
    IVORY_GOLD = (242, 224, 178)
    IVORY_HI = (255, 248, 228)

    if design_mode == "circular":
        # Design 01: Deep crimson circular lehenga with vertical gold sprays, tall ornate floral spires & grand heavy gold hem
        n_spires = 14
        for i in range(n_spires):
            cx = int((i + 0.5) * W / n_spires)
            # Fine vertical gold vine lines descending from waist
            for y_dot in range(36, int(H * 0.56), 34):
                draw_small_butti(d, md, cx, y_dot, scale=0.62, main_rgb=GOLD, hi_rgb=GOLD_HI)
            # Tall ornate antique-gold floral spire rising from hem border
            draw_motif_spire(d, md, cx, int(H * 0.790), int(H * 0.255), int(W / n_spires * 0.72), GOLD, GOLD_HI, metal_val=232)
        # Grand multi-band antique gold zari hem border
        draw_zari_border_band(d, md, W, int(H * 0.790), int(H * 0.808), GOLD, GOLD_HI, GOLD_DK, ornate=False)
        draw_zari_border_band(d, md, W, int(H * 0.816), int(H * 0.922), GOLD, GOLD_HI, GOLD_DK, ornate=True, accent_rgb=(132, 16, 26))
        draw_zari_border_band(d, md, W, int(H * 0.930), int(H * 0.986), GOLD, GOLD_HI, GOLD_DK, ornate=True, accent_rgb=(112, 12, 20))
        # Subtle gold waist piping near y=0
        draw_zari_border_band(d, md, W, 0, 18, GOLD, GOLD_HI, GOLD_DK, ornate=False)

    elif design_mode == "panelled":
        # Design 02: 12-panel peacock teal kalidar lehenga with visible vertical gold panel seam piping & panel motifs
        n_panels = 12
        pw = W / n_panels
        for i in range(n_panels):
            x_seam = int(round(i * pw))
            cx = int(round((i + 0.5) * pw))
            # Crisp gold zari seam piping along every panel boundary from waist to hem!
            d.rectangle([max(0, x_seam - 4), 0, min(W, x_seam + 4), H], fill=(*GOLD, 248))
            d.line([(x_seam, 0), (x_seam, H)], fill=(*GOLD_HI, 255), width=2)
            md.rectangle([max(0, x_seam - 4), 0, min(W, x_seam + 4), H], fill=236)
            # Fine vertical gold dot-trail inside each panel
            for y_dot in range(52, int(H * 0.58), 44):
                draw_small_butti(d, md, cx, y_dot, scale=0.68, main_rgb=GOLD, hi_rgb=GOLD_HI)
            # Tall kalidar gold motif centered in each panel above the border
            draw_motif_spire(d, md, cx, int(H * 0.796), int(H * 0.245), int(pw * 0.68), GOLD, GOLD_HI, metal_val=234)
        # Wide layered antique-gold zari hem border
        draw_zari_border_band(d, md, W, int(H * 0.796), int(H * 0.814), GOLD, GOLD_HI, GOLD_DK, ornate=False)
        draw_zari_border_band(d, md, W, int(H * 0.822), int(H * 0.928), GOLD, GOLD_HI, GOLD_DK, ornate=True, accent_rgb=(16, 68, 82))
        draw_zari_border_band(d, md, W, int(H * 0.938), int(H * 0.988), GOLD, GOLD_HI, GOLD_DK, ornate=True, accent_rgb=(12, 54, 68))
        draw_zari_border_band(d, md, W, 0, 16, GOLD, GOLD_HI, GOLD_DK, ornate=False)

    elif design_mode == "mermaid":
        # Design 03: Blush pink mermaid lehenga with delicate silver/pearl floral vine embroidery & scalloped silver hem
        n_vines = 12
        for i in range(n_vines):
            cx = int((i + 0.5) * W / n_vines)
            # Graceful undulating silver/pearl floral vines from hip through flare
            for row in range(11):
                cy = int(H * (0.06 + row * 0.082))
                ox = int(math.sin(row * 1.15 + i * 0.7) * 14)
                draw_small_butti(d, md, (cx + ox) % W, cy, scale=0.82 + 0.35 * (row / 11.0), main_rgb=SILVER, hi_rgb=SILVER_HI, metal_val=215)
                # Tiny pearl dots flanking vine
                for sx in (-1, 1):
                    px = (cx + ox + sx * 16) % W
                    d.ellipse([px - 3, cy - 3, px + 3, cy + 3], fill=(255, 252, 254, 240))
                    md.ellipse([px - 3, cy - 3, px + 3, cy + 3], fill=205)
            # Ornate silver embroidered bouquet in the lower mermaid flare
            draw_motif_spire(d, md, cx, int(H * 0.935), int(H * 0.24), int(W / n_vines * 0.74), SILVER, SILVER_HI, metal_val=222)
        # Delicate scalloped silver-pearl hem border
        draw_zari_border_band(d, md, W, int(H * 0.938), int(H * 0.990), SILVER, SILVER_HI, SILVER_DK, ornate=True, accent_rgb=(218, 164, 168), metal_val=222)
        draw_zari_border_band(d, md, W, 0, 16, SILVER, SILVER_HI, SILVER_DK, ornate=False, metal_val=216)

    elif design_mode == "ruffle":
        # Design 04: Soft lavender/lilac organza ruffle tier with subtle iridescent sheen & delicate rolled hem edge
        d.rectangle([0, int(H * 0.945), W, H], fill=(214, 198, 232, 255))
        d.line([(0, int(H * 0.945)), (W, int(H * 0.945))], fill=(238, 228, 248, 235), width=2)
        md.rectangle([0, int(H * 0.955), W, H], fill=92)

    elif design_mode == "sharara_upper":
        # Design 05 upper divided peplum/yoke: mustard yellow with dense vertical ivory-gold floral vines & heavy knee-seam border
        n_cols = 14
        for i in range(n_cols):
            cx = int((i + 0.5) * W / n_cols)
            for row in range(6):
                cy = int(H * (0.08 + row * 0.12))
                draw_small_butti(d, md, cx, cy, scale=0.82, main_rgb=IVORY_GOLD, hi_rgb=IVORY_HI, metal_val=190)
        draw_zari_border_band(d, md, W, int(H * 0.780), int(H * 0.975), IVORY_GOLD, IVORY_HI, (186, 148, 72), ornate=True, accent_rgb=(194, 134, 24), metal_val=205)
        draw_zari_border_band(d, md, W, 0, 22, IVORY_GOLD, IVORY_HI, (186, 148, 72), ornate=False, metal_val=198)

    elif design_mode == "sharara_lower":
        # Design 05 lower wide-flared sharara legs: mustard yellow with vertical ivory-gold vines, tall lower motifs & rich embroidered hem
        n_cols = 10
        for i in range(n_cols):
            cx = int((i + 0.5) * W / n_cols)
            for row in range(6):
                cy = int(H * (0.08 + row * 0.10))
                draw_small_butti(d, md, cx, cy, scale=0.72, main_rgb=IVORY_GOLD, hi_rgb=IVORY_HI, metal_val=192)
            draw_motif_spire(d, md, cx, int(H * 0.815), int(H * 0.22), int(W / n_cols * 0.72), IVORY_GOLD, IVORY_HI, metal_val=205)
        draw_zari_border_band(d, md, W, int(H * 0.815), int(H * 0.980), IVORY_GOLD, IVORY_HI, (186, 148, 72), ornate=True, accent_rgb=(190, 130, 22), metal_val=212)

    elif design_mode == "bridal":
        # Design 06: Grand deep bridal red with ornate vertical gold panelled arches, dense royal jaal & monumental bridal hem border
        n_panels = 14
        pw = W / n_panels
        for i in range(n_panels):
            x_seam = int(round(i * pw))
            cx = int(round((i + 0.5) * pw))
            # Heavy ornate vertical gold zari bands framing every bridal panel
            d.rectangle([max(0, x_seam - 6), 0, min(W, x_seam + 6), H], fill=(*GOLD, 252))
            d.line([(x_seam, 0), (x_seam, H)], fill=(*GOLD_HI, 255), width=2)
            md.rectangle([max(0, x_seam - 6), 0, min(W, x_seam + 6), H], fill=242)
            # Dense royal bridal floral jaal inside upper panel
            for row in range(7):
                cy = int(H * (0.06 + row * 0.082))
                draw_small_butti(d, md, cx, cy, scale=0.88, main_rgb=GOLD, hi_rgb=GOLD_HI, metal_val=236)
            # Ornate architectural bridal arch medallion above hem border
            draw_motif_spire(d, md, cx, int(H * 0.725), int(H * 0.24), int(pw * 0.74), GOLD, GOLD_HI, metal_val=242)
        # Monumental 3-tier heavy antique gold bridal zari border
        draw_zari_border_band(d, md, W, int(H * 0.725), int(H * 0.752), GOLD, GOLD_HI, GOLD_DK, ornate=False, metal_val=240)
        draw_zari_border_band(d, md, W, int(H * 0.760), int(H * 0.865), GOLD, GOLD_HI, GOLD_DK, ornate=True, accent_rgb=(136, 10, 20), metal_val=244)
        draw_zari_border_band(d, md, W, int(H * 0.875), int(H * 0.988), GOLD, GOLD_HI, GOLD_DK, ornate=True, accent_rgb=(112, 8, 16), metal_val=246)
        draw_zari_border_band(d, md, W, 0, 24, GOLD, GOLD_HI, GOLD_DK, ornate=True, accent_rgb=(136, 10, 20), metal_val=242)

    albedo_file = f"{key}_albedo.png"
    normal_file = f"{key}_normal.png"
    rough_file = f"{key}_rough.png"
    metal_file = f"{key}_metal.png"
    img.save(os.path.join(TMP_TEX, albedo_file))

    m512 = metal_img.resize((512, 512), Image.BILINEAR)
    m512.save(os.path.join(TMP_TEX, metal_file))
    m_arr = np.asarray(m512, dtype=np.float32) / 255.0

    h512 = np.asarray(
        Image.fromarray(np.clip(weave * 255.0, 0, 255).astype(np.uint8), mode="L").resize((512, 512), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0
    h_comb = np.clip(h512 * 0.56 + m_arr * 0.44, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    zari_blend = np.clip((m_arr - metal_base) / max(0.10, 0.85 - metal_base), 0.0, 1.0)
    rough = rough_base * (1.0 - zari_blend) + 0.20 * zari_blend + (0.5 - h512) * 0.05
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))
    return albedo_file, normal_file, rough_file, metal_file


def generate_choli_fabric(
    key,
    base_rgb,
    emb_rgb=(218, 174, 56),
    emb_hi=(252, 230, 146),
    density="medium",  # "medium", "dense", "beaded_silver", "ivory_floral"
    rough_base=0.38,
    metal_base=0.06,
    normal_strength=1.22,
    seed=6300,
):
    W, H = 512, 512
    weave = make_silk_weave(H, W, freq=2.8, slub=0.12, seed=seed)
    soft_var = value_noise_2d(H, W, 12, 12, seed=seed + 3) - 0.5
    r = base_rgb[0] + (weave - 0.5) * 12.0 + soft_var * 6.0
    g = base_rgb[1] + (weave - 0.5) * 11.0 + soft_var * 6.0
    b = base_rgb[2] + (weave - 0.5) * 10.0 + soft_var * 5.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    metal_img = Image.new("L", (W, H), int(np.clip(metal_base * 255.0, 0, 255)))
    md = ImageDraw.Draw(metal_img)

    n_grid = 12 if density in ("dense", "beaded_silver") else 9
    for row in range(n_grid):
        cy = int((row + 0.5) * H / n_grid)
        shift = (W // (n_grid * 2)) if (row % 2 == 1) else 0
        for col in range(n_grid):
            cx = (int((col + 0.5) * W / n_grid) + shift) % W
            if density == "beaded_silver":
                d.polygon([(cx, cy - 11), (cx + 11, cy), (cx, cy + 11), (cx - 11, cy)], outline=(*emb_rgb, 215), width=1)
                d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=(*emb_hi, 250))
                md.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], fill=222)
            else:
                draw_small_butti(d, md, cx, cy, scale=0.78 if density == "dense" else 0.68, main_rgb=emb_rgb, hi_rgb=emb_hi, metal_val=232 if density == "dense" else 218)
    # Embroidered lower hem band along bottom of choli (y near H)
    draw_zari_border_band(d, md, W, int(H * 0.87), H, emb_rgb, emb_hi, (132, 96, 26), ornate=True, metal_val=234)

    albedo_file = f"{key}_albedo.png"
    normal_file = f"{key}_normal.png"
    rough_file = f"{key}_rough.png"
    metal_file = f"{key}_metal.png"
    img.save(os.path.join(TMP_TEX, albedo_file))
    metal_img.save(os.path.join(TMP_TEX, metal_file))

    m_arr = np.asarray(metal_img, dtype=np.float32) / 255.0
    h_comb = np.clip(weave * 0.58 + m_arr * 0.42, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    zari_blend = np.clip((m_arr - metal_base) / max(0.10, 0.85 - metal_base), 0.0, 1.0)
    rough = rough_base * (1.0 - zari_blend) + 0.22 * zari_blend + (0.5 - weave) * 0.05
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))
    return albedo_file, normal_file, rough_file, metal_file


def generate_dupatta_fabric(
    key,
    base_rgb,
    border_rgb=(214, 168, 52),
    hi_rgb=(252, 228, 140),
    edge_frac=0.12,
    allover_butti=True,
    rough_base=0.34,
    metal_base=0.03,
    normal_strength=0.92,
    seed=6500,
):
    W, H = 512, 1024
    weave = make_silk_weave(H, W, freq=3.0, slub=0.09, seed=seed)
    soft_var = value_noise_2d(H, W, 16, 10, seed=seed + 5) - 0.5
    r = base_rgb[0] + (weave - 0.5) * 11.0 + soft_var * 5.0
    g = base_rgb[1] + (weave - 0.5) * 10.0 + soft_var * 5.0
    b = base_rgb[2] + (weave - 0.5) * 10.0 + soft_var * 5.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    metal_img = Image.new("L", (W, H), int(np.clip(metal_base * 255.0, 0, 255)))
    md = ImageDraw.Draw(metal_img)

    if allover_butti:
        for row in range(14):
            cy = int((row + 0.5) * H / 14)
            for col in range(3):
                cx = int(W * (0.26 + col * 0.24))
                draw_small_butti(d, md, cx, cy, scale=0.58, main_rgb=border_rgb, hi_rgb=hi_rgb, metal_val=220)

    if edge_frac > 0.001:
        bw = max(10, int(W * edge_frac))
        for x0, x1 in ((0, bw), (W - bw, W)):
            d.rectangle([x0, 0, x1, H], fill=(*border_rgb, 255))
            md.rectangle([x0, 0, x1, H], fill=232)
            mid_x = (x0 + x1) // 2
            for y in range(14, H, 24):
                d.polygon([(mid_x, y - 6), (mid_x + 7, y), (mid_x, y + 6), (mid_x - 7, y)], outline=(*hi_rgb, 245))
                md.ellipse([mid_x - 4, y - 4, mid_x + 4, y + 4], fill=244)
        draw_zari_border_band(d, md, W, int(H * 0.012), int(H * 0.068), border_rgb, hi_rgb, (132, 96, 22), ornate=True)
        draw_zari_border_band(d, md, W, int(H * 0.932), int(H * 0.988), border_rgb, hi_rgb, (132, 96, 22), ornate=True)

    albedo_file = f"{key}_albedo.png"
    normal_file = f"{key}_normal.png"
    rough_file = f"{key}_rough.png"
    metal_file = f"{key}_metal.png"
    img.save(os.path.join(TMP_TEX, albedo_file))

    m512 = metal_img.resize((256, 512), Image.BILINEAR)
    m512.save(os.path.join(TMP_TEX, metal_file))
    m_arr = np.asarray(m512, dtype=np.float32) / 255.0

    h512 = np.asarray(
        Image.fromarray(np.clip(weave * 255.0, 0, 255).astype(np.uint8), mode="L").resize((256, 512), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0
    h_comb = np.clip(h512 * 0.62 + m_arr * 0.38, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    zari_blend = np.clip((m_arr - metal_base) / max(0.10, 0.85 - metal_base), 0.0, 1.0)
    rough = rough_base * (1.0 - zari_blend) + 0.20 * zari_blend + (0.5 - h512) * 0.05
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))
    return albedo_file, normal_file, rough_file, metal_file


def generate_metallic_trim(key, base_rgb=(212, 166, 50), hi_rgb=(252, 228, 138), seed=6901):
    W, H = 512, 512
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    weave = make_silk_weave(H, W, freq=2.4, slub=0.14, seed=seed)
    rib = np.abs(np.sin(yy * 0.28)) * 0.35 + np.abs(np.sin((xx + yy) * 0.14)) * 0.35
    pat = np.clip(weave * 0.42 + rib * 0.58, 0.0, 1.0)
    r = base_rgb[0] * 0.78 + pat * (hi_rgb[0] - base_rgb[0] * 0.58)
    g = base_rgb[1] * 0.78 + pat * (hi_rgb[1] - base_rgb[1] * 0.58)
    b = base_rgb[2] * 0.78 + pat * (hi_rgb[2] - base_rgb[2] * 0.58)
    albedo_file = f"{key}_albedo.png"
    normal_file = f"{key}_normal.png"
    Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB").save(
        os.path.join(TMP_TEX, albedo_file)
    )
    height_to_normal_png(pat, os.path.join(TMP_TEX, normal_file), strength=1.5)
    return albedo_file, normal_file


# ============================================================
# GENERATE ALL 6 DISTINCT BATCH 06 PBR TEXTURE SETS
# ============================================================
TEX_GOLD_ZARI = generate_metallic_trim("leh06_gold_zari", (212, 166, 50), (252, 228, 138), seed=6901)
TEX_SILVER_ZARI = generate_metallic_trim("leh06_silver_zari", (216, 214, 224), (252, 252, 255), seed=6902)

# 01. Traditional Circular Lehenga (Deep Crimson Red & Antique Gold Zari)
TEX_01_CHOLI = generate_choli_fabric("leh06_01_choli", (142, 16, 28), density="dense", rough_base=0.36, metal_base=0.08, seed=6101)
TEX_01_SKIRT = generate_lehenga_skirt_fabric("leh06_01_skirt", (140, 15, 27), "circular", rough_base=0.38, metal_base=0.06, seed=6102)
TEX_01_DUP = generate_dupatta_fabric("leh06_01_dup", (146, 18, 30), edge_frac=0.14, allover_butti=True, rough_base=0.34, seed=6103)

# 02. Panelled Lehenga (Deep Peacock Teal & Antique Gold Zari)
TEX_02_CHOLI = generate_choli_fabric("leh06_02_choli", (18, 78, 94), density="medium", rough_base=0.38, metal_base=0.06, seed=6201)
TEX_02_SKIRT = generate_lehenga_skirt_fabric("leh06_02_skirt", (16, 74, 90), "panelled", rough_base=0.38, metal_base=0.06, seed=6202)
TEX_02_DUP = generate_dupatta_fabric("leh06_02_dup", (20, 82, 98), edge_frac=0.13, allover_butti=True, rough_base=0.34, seed=6203)

# 03. Mermaid-Cut Lehenga (Blush Pink & Silver/Pearl Embroidery)
TEX_03_CHOLI = generate_choli_fabric(
    "leh06_03_choli", (224, 176, 178), emb_rgb=(234, 232, 240), emb_hi=(255, 255, 255),
    density="beaded_silver", rough_base=0.36, metal_base=0.10, seed=6301,
)
TEX_03_SKIRT = generate_lehenga_skirt_fabric("leh06_03_skirt", (226, 178, 180), "mermaid", rough_base=0.38, metal_base=0.08, seed=6302)
TEX_03_DUP = generate_dupatta_fabric(
    "leh06_03_dup", (232, 188, 192), border_rgb=(232, 230, 238), hi_rgb=(255, 255, 255),
    edge_frac=0.10, allover_butti=True, rough_base=0.32, seed=6303,
)

# 04. Layered Ruffle Lehenga (Soft Lavender/Lilac Organza & Embellished Choli)
TEX_04_CHOLI = generate_choli_fabric(
    "leh06_04_choli", (182, 158, 206), emb_rgb=(230, 224, 242), emb_hi=(254, 252, 255),
    density="beaded_silver", rough_base=0.36, metal_base=0.10, seed=6401,
)
TEX_04_SKIRT = generate_lehenga_skirt_fabric("leh06_04_skirt", (186, 162, 212), "ruffle", rough_base=0.34, metal_base=0.02, normal_strength=0.82, seed=6402)
TEX_04_DUP = generate_dupatta_fabric(
    "leh06_04_dup", (192, 170, 218), border_rgb=(230, 224, 242), hi_rgb=(254, 252, 255),
    edge_frac=0.08, allover_butti=False, rough_base=0.32, seed=6403,
)

# 05. Sharara-Inspired Lehenga Set (Mustard/Marigold Yellow & Ivory-Gold Embroidery)
TEX_05_CHOLI = generate_choli_fabric(
    "leh06_05_choli", (202, 142, 28), emb_rgb=(244, 228, 186), emb_hi=(255, 248, 228),
    density="dense", rough_base=0.40, metal_base=0.06, seed=6501,
)
TEX_05_UPPER = generate_lehenga_skirt_fabric("leh06_05_upper", (204, 144, 28), "sharara_upper", rough_base=0.40, metal_base=0.05, seed=6502)
TEX_05_LOWER = generate_lehenga_skirt_fabric("leh06_05_lower", (200, 140, 26), "sharara_lower", rough_base=0.40, metal_base=0.05, seed=6503)
TEX_05_DUP = generate_dupatta_fabric(
    "leh06_05_dup", (210, 152, 34), border_rgb=(244, 228, 186), hi_rgb=(255, 248, 228),
    edge_frac=0.12, allover_butti=True, rough_base=0.36, seed=6504,
)

# 06. Traditional Bridal Lehenga (Deep Bridal Red & Heavy Antique Gold Zari + Sheer Red Veil)
TEX_06_CHOLI = generate_choli_fabric("leh06_06_choli", (146, 12, 22), density="dense", rough_base=0.34, metal_base=0.12, seed=6601)
TEX_06_SKIRT = generate_lehenga_skirt_fabric("leh06_06_skirt", (144, 11, 20), "bridal", rough_base=0.34, metal_base=0.12, normal_strength=1.28, seed=6602)
TEX_06_VEIL = generate_dupatta_fabric("leh06_06_veil", (152, 14, 24), edge_frac=0.15, allover_butti=True, rough_base=0.32, seed=6603)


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
    roughness=0.40,
    metallic=0.04,
    sheen=0.52,
    alpha=1.0,
    tex_file=None,
    normal_file=None,
    rough_file=None,
    metal_file=None,
    uv_scale=(1.0, 1.0),
    normal_strength=0.58,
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
        nt.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])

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


# Materials for Batch 06
MAT_GOLD_ZARI = make_cloth_mat(
    "Mat_Leh06_GoldZari", (0.86, 0.66, 0.18), roughness=0.20, metallic=0.90, sheen=0.28,
    tex_file=TEX_GOLD_ZARI[0], normal_file=TEX_GOLD_ZARI[1], uv_scale=(3.2, 1.2), normal_strength=0.64,
)
MAT_SILVER_ZARI = make_cloth_mat(
    "Mat_Leh06_SilverZari", (0.90, 0.89, 0.94), roughness=0.20, metallic=0.88, sheen=0.30,
    tex_file=TEX_SILVER_ZARI[0], normal_file=TEX_SILVER_ZARI[1], uv_scale=(3.2, 1.2), normal_strength=0.62,
)
MAT_TASSEL_CRIMSON = make_cloth_mat("Mat_Leh06_TasselCrimson", (0.56, 0.06, 0.10), roughness=0.38, metallic=0.12, sheen=0.48)
MAT_TASSEL_TEAL = make_cloth_mat("Mat_Leh06_TasselTeal", (0.06, 0.30, 0.36), roughness=0.40, metallic=0.10, sheen=0.46)
MAT_TASSEL_BLUSH = make_cloth_mat("Mat_Leh06_TasselBlush", (0.88, 0.70, 0.72), roughness=0.38, metallic=0.12, sheen=0.52)
MAT_TASSEL_LILAC = make_cloth_mat("Mat_Leh06_TasselLilac", (0.72, 0.62, 0.84), roughness=0.38, metallic=0.10, sheen=0.52)
MAT_TASSEL_MUSTARD = make_cloth_mat("Mat_Leh06_TasselMustard", (0.80, 0.56, 0.11), roughness=0.42, metallic=0.10, sheen=0.46)

# 01
MAT_01_CHOLI = make_cloth_mat(
    "Mat_Leh06_01_CircularCholi", roughness=0.36, metallic=0.08, sheen=0.64,
    tex_file=TEX_01_CHOLI[0], normal_file=TEX_01_CHOLI[1], rough_file=TEX_01_CHOLI[2], metal_file=TEX_01_CHOLI[3],
    uv_scale=(1.4, 1.4), normal_strength=0.62,
)
MAT_01_SKIRT = make_cloth_mat(
    "Mat_Leh06_01_CircularSkirt", roughness=0.38, metallic=0.06, sheen=0.66,
    tex_file=TEX_01_SKIRT[0], normal_file=TEX_01_SKIRT[1], rough_file=TEX_01_SKIRT[2], metal_file=TEX_01_SKIRT[3],
    normal_strength=0.64,
)
MAT_01_DUP = make_cloth_mat(
    "Mat_Leh06_01_CircularDupatta", roughness=0.34, metallic=0.04, sheen=0.72, alpha=0.84,
    tex_file=TEX_01_DUP[0], normal_file=TEX_01_DUP[1], rough_file=TEX_01_DUP[2], metal_file=TEX_01_DUP[3],
    normal_strength=0.50,
)

# 02
MAT_02_CHOLI = make_cloth_mat(
    "Mat_Leh06_02_PanelledCholi", roughness=0.38, metallic=0.06, sheen=0.62,
    tex_file=TEX_02_CHOLI[0], normal_file=TEX_02_CHOLI[1], rough_file=TEX_02_CHOLI[2], metal_file=TEX_02_CHOLI[3],
    uv_scale=(1.4, 1.4), normal_strength=0.58,
)
MAT_02_SKIRT = make_cloth_mat(
    "Mat_Leh06_02_PanelledSkirt", roughness=0.38, metallic=0.06, sheen=0.64,
    tex_file=TEX_02_SKIRT[0], normal_file=TEX_02_SKIRT[1], rough_file=TEX_02_SKIRT[2], metal_file=TEX_02_SKIRT[3],
    normal_strength=0.64,
)
MAT_02_DUP = make_cloth_mat(
    "Mat_Leh06_02_PanelledDupatta", roughness=0.34, metallic=0.04, sheen=0.72, alpha=0.82,
    tex_file=TEX_02_DUP[0], normal_file=TEX_02_DUP[1], rough_file=TEX_02_DUP[2], metal_file=TEX_02_DUP[3],
    normal_strength=0.48,
)

# 03
MAT_03_CHOLI = make_cloth_mat(
    "Mat_Leh06_03_MermaidCholi", roughness=0.36, metallic=0.10, sheen=0.62,
    tex_file=TEX_03_CHOLI[0], normal_file=TEX_03_CHOLI[1], rough_file=TEX_03_CHOLI[2], metal_file=TEX_03_CHOLI[3],
    uv_scale=(1.4, 1.4), normal_strength=0.64,
)
MAT_03_SKIRT = make_cloth_mat(
    "Mat_Leh06_03_MermaidSkirt", roughness=0.38, metallic=0.08, sheen=0.64,
    tex_file=TEX_03_SKIRT[0], normal_file=TEX_03_SKIRT[1], rough_file=TEX_03_SKIRT[2], metal_file=TEX_03_SKIRT[3],
    normal_strength=0.62,
)
MAT_03_DUP = make_cloth_mat(
    "Mat_Leh06_03_MermaidDupatta", roughness=0.32, metallic=0.04, sheen=0.74, alpha=0.76,
    tex_file=TEX_03_DUP[0], normal_file=TEX_03_DUP[1], rough_file=TEX_03_DUP[2], metal_file=TEX_03_DUP[3],
    normal_strength=0.42,
)

# 04
MAT_04_CHOLI = make_cloth_mat(
    "Mat_Leh06_04_RuffleCholi", roughness=0.36, metallic=0.10, sheen=0.64,
    tex_file=TEX_04_CHOLI[0], normal_file=TEX_04_CHOLI[1], rough_file=TEX_04_CHOLI[2], metal_file=TEX_04_CHOLI[3],
    uv_scale=(1.4, 1.4), normal_strength=0.62,
)
MAT_04_LINING = make_cloth_mat(
    "Mat_Leh06_04_RuffleLining", (0.70, 0.60, 0.82), roughness=0.44, metallic=0.02, sheen=0.54,
)
MAT_04_RUFFLE = make_cloth_mat(
    "Mat_Leh06_04_RuffleOrganza", roughness=0.34, metallic=0.02, sheen=0.78, alpha=0.88,
    tex_file=TEX_04_SKIRT[0], normal_file=TEX_04_SKIRT[1], rough_file=TEX_04_SKIRT[2], metal_file=TEX_04_SKIRT[3],
    normal_strength=0.42,
)
MAT_04_DUP = make_cloth_mat(
    "Mat_Leh06_04_RuffleDupatta", roughness=0.32, metallic=0.02, sheen=0.78, alpha=0.74,
    tex_file=TEX_04_DUP[0], normal_file=TEX_04_DUP[1], rough_file=TEX_04_DUP[2], metal_file=TEX_04_DUP[3],
    normal_strength=0.38,
)

# 05
MAT_05_CHOLI = make_cloth_mat(
    "Mat_Leh06_05_ShararaCholi", roughness=0.40, metallic=0.06, sheen=0.58,
    tex_file=TEX_05_CHOLI[0], normal_file=TEX_05_CHOLI[1], rough_file=TEX_05_CHOLI[2], metal_file=TEX_05_CHOLI[3],
    uv_scale=(1.4, 1.4), normal_strength=0.60,
)
MAT_05_UPPER = make_cloth_mat(
    "Mat_Leh06_05_ShararaUpper", roughness=0.40, metallic=0.05, sheen=0.58,
    tex_file=TEX_05_UPPER[0], normal_file=TEX_05_UPPER[1], rough_file=TEX_05_UPPER[2], metal_file=TEX_05_UPPER[3],
    normal_strength=0.58,
)
MAT_05_LOWER = make_cloth_mat(
    "Mat_Leh06_05_ShararaLower", roughness=0.40, metallic=0.05, sheen=0.60,
    tex_file=TEX_05_LOWER[0], normal_file=TEX_05_LOWER[1], rough_file=TEX_05_LOWER[2], metal_file=TEX_05_LOWER[3],
    normal_strength=0.58,
)
MAT_05_DUP = make_cloth_mat(
    "Mat_Leh06_05_ShararaDupatta", roughness=0.36, metallic=0.04, sheen=0.68, alpha=0.82,
    tex_file=TEX_05_DUP[0], normal_file=TEX_05_DUP[1], rough_file=TEX_05_DUP[2], metal_file=TEX_05_DUP[3],
    normal_strength=0.46,
)

# 06
MAT_06_CHOLI = make_cloth_mat(
    "Mat_Leh06_06_BridalCholi", roughness=0.34, metallic=0.12, sheen=0.66,
    tex_file=TEX_06_CHOLI[0], normal_file=TEX_06_CHOLI[1], rough_file=TEX_06_CHOLI[2], metal_file=TEX_06_CHOLI[3],
    uv_scale=(1.4, 1.4), normal_strength=0.68,
)
MAT_06_SKIRT = make_cloth_mat(
    "Mat_Leh06_06_BridalSkirt", roughness=0.34, metallic=0.12, sheen=0.68,
    tex_file=TEX_06_SKIRT[0], normal_file=TEX_06_SKIRT[1], rough_file=TEX_06_SKIRT[2], metal_file=TEX_06_SKIRT[3],
    normal_strength=0.70,
)
MAT_06_VEIL = make_cloth_mat(
    "Mat_Leh06_06_BridalVeil", roughness=0.32, metallic=0.08, sheen=0.74, alpha=0.74,
    tex_file=TEX_06_VEIL[0], normal_file=TEX_06_VEIL[1], rough_file=TEX_06_VEIL[2], metal_file=TEX_06_VEIL[3],
    normal_strength=0.54,
)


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


def create_tassel_bell(name, top_pt, bell_len, bell_rad, mat, cord_len=0.06):
    pts = [
        ((top_pt[0], top_pt[1], top_pt[2]), 0.0024, 0.0024),
        ((top_pt[0], top_pt[1], top_pt[2] - cord_len * 0.5), 0.0022, 0.0022),
        ((top_pt[0], top_pt[1], top_pt[2] - cord_len), 0.0036, 0.0036),
        ((top_pt[0], top_pt[1], top_pt[2] - cord_len - bell_len * 0.35), bell_rad * 0.72, bell_rad * 0.72),
        ((top_pt[0], top_pt[1], top_pt[2] - cord_len - bell_len), bell_rad, bell_rad),
    ]
    return create_tube_along_points(name, pts, mat, segs=10, cap_start=True, cap_end=True, subdiv=0)


def create_draped_dupatta_ribbon(
    name,
    ctrl_pts,
    mat,
    across=19,
    thickness=0.0024,
    pleat_amp=0.0044,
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

        tail_relax = 1.0 + 0.40 * smoothstep(0.50, 1.0, v_frac)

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


# ---- TAILORED SKINNING WEIGHT FUNCTIONS FOR EACH LEHENGA SILHOUETTE ----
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


def lehenga_skirt_weights(co, phys_scale=0.46):
    x, y, z = co.x, co.y, co.z
    if z >= 0.92:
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
    phys_t = smoothstep(0.90, 0.20, z) * phys_scale
    if z > 0.76:
        t = smoothstep(0.92, 0.76, z) * 0.84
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
        leg_share = 0.88 * (1.0 - phys_t)
        hips_share = 0.12 * (1.0 - phys_t)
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
        shin_t = smoothstep(0.46, 0.14, z)
        rem = 1.0 - phys_t
        thigh_w = rem * 0.90 * (1.0 - 0.56 * shin_t)
        shin_w = rem * 0.90 * (0.56 * shin_t)
        return {
            "Hips": rem * 0.10,
            "Thigh_L": thigh_w * w_left,
            "Thigh_R": thigh_w * w_right,
            "Shin_L": shin_w * w_left,
            "Shin_R": shin_w * w_right,
            "Skirt_Front": phys_t * w_front,
            "Skirt_Back": phys_t * w_back,
            "Skirt_L": phys_t * w_l,
            "Skirt_R": phys_t * w_r,
        }


def mermaid_skirt_weights(co):
    """Fitted upper hip-to-knee tracks thighs closely; flared lower mermaid tail sways dynamically."""
    x, y, z = co.x, co.y, co.z
    if z >= 0.92:
        return torso_weights(co)
    w_left = smoothstep(-0.045, 0.045, x)
    w_right = 1.0 - w_left
    ang = math.atan2(y, x)
    w_front = max(0.0, -math.sin(ang)) ** 1.4
    w_back = max(0.0, math.sin(ang)) ** 1.4
    w_l = max(0.0, math.cos(ang)) ** 1.4
    w_r = max(0.0, -math.cos(ang)) ** 1.4
    w_sum = max(1e-5, w_front + w_back + w_l + w_r)
    w_front /= w_sum
    w_back /= w_sum
    w_l /= w_sum
    w_r /= w_sum
    # Minimal cloth sway above knees (z > 0.49), lush mermaid flare sway below knees!
    phys_t = 0.06 * smoothstep(0.88, 0.50, z) + 0.46 * smoothstep(0.50, 0.12, z)
    if z > 0.49:
        t = smoothstep(0.92, 0.74, z) * 0.90
        rem = 1.0 - phys_t
        return {
            "Hips": (1.0 - t) * rem,
            "Thigh_L": t * rem * w_left,
            "Thigh_R": t * rem * w_right,
            "Skirt_Front": phys_t * w_front,
            "Skirt_Back": phys_t * w_back,
            "Skirt_L": phys_t * w_l,
            "Skirt_R": phys_t * w_r,
        }
    else:
        shin_t = smoothstep(0.49, 0.14, z)
        rem = 1.0 - phys_t
        thigh_w = rem * 0.92 * (1.0 - 0.62 * shin_t)
        shin_w = rem * 0.92 * (0.62 * shin_t)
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


def sharara_leg_weights(side):
    """Dedicated per-leg skinning for two-legged wide-flared sharara so left & right legs move independently."""
    def _fn(co):
        z = co.z
        if z >= 0.92:
            return torso_weights(co)
        ang = math.atan2(co.y, co.x)
        w_front = max(0.0, -math.sin(ang)) ** 1.3
        w_back = max(0.0, math.sin(ang)) ** 1.3
        w_side = max(0.0, math.cos(ang) if side == "L" else -math.cos(ang)) ** 1.3
        w_sum = max(1e-5, w_front + w_back + w_side)
        w_front /= w_sum
        w_back /= w_sum
        w_side /= w_sum
        phys_t = smoothstep(0.58, 0.12, z) * 0.34
        rem = 1.0 - phys_t
        if z > 0.74:
            t = smoothstep(0.92, 0.74, z) * 0.86
            return {"Hips": (1.0 - t) * rem, f"Thigh_{side}": t * rem, f"Skirt_{side}": phys_t}
        elif z > 0.48:
            return {
                "Hips": 0.08 * rem,
                f"Thigh_{side}": 0.92 * rem,
                "Skirt_Front": phys_t * w_front,
                "Skirt_Back": phys_t * w_back,
                f"Skirt_{side}": phys_t * w_side,
            }
        else:
            shin_t = smoothstep(0.48, 0.14, z)
            return {
                f"Thigh_{side}": rem * (1.0 - 0.68 * shin_t),
                f"Shin_{side}": rem * (0.68 * shin_t),
                "Skirt_Front": phys_t * w_front,
                "Skirt_Back": phys_t * w_back,
                f"Skirt_{side}": phys_t * w_side,
            }
    return _fn


def side_dupatta_weights(co, trail_strength=0.84):
    """Left-shoulder lehenga dupatta: shoulder anchor on Chest, hanging front/back tails follow Pallu_Trail."""
    if co.z < 1.24:
        t = smoothstep(1.24, 0.72, co.z)
        if co.y > 0.04:
            return {"Chest": 1.0 - t * trail_strength, "Pallu_Trail": t * trail_strength}
        else:
            # Front hanging side drape sways subtly with Chest + light Pallu_Trail + Skirt_L
            return {"Chest": 1.0 - t * 0.42, "Pallu_Trail": t * 0.24, "Skirt_L": t * 0.18}
    return torso_weights(co)


def bridal_veil_weights(co):
    """Sheer bridal red veil draped over head crown, framing shoulders, and cascading down back."""
    z = co.z
    if z >= 1.44:
        return {"Head": 1.0}
    elif z >= 1.32:
        t = smoothstep(1.44, 1.32, z)
        return {"Head": 1.0 - t, "Chest": t}
    else:
        t = smoothstep(1.32, 0.78, z)
        if co.y > 0.05:
            return {"Chest": 1.0 - t * 0.78, "Pallu_Trail": t * 0.78}
        else:
            return {"Chest": 1.0 - t * 0.35, "Pallu_Trail": t * 0.35}


# ============================================================
# 3. LEHENGA CHOLI, WAISTBAND & DUPATTA BUILDERS
# ============================================================
def build_lehenga_choli(
    name,
    choli_mat,
    trim_mat=MAT_GOLD_ZARI,
    hem_z=1.074,
    front_dip=0.092,
    back_dip=0.146,
    sweetheart=False,
    sleeve_style="short",  # "short", "sleeveless", "flutter", "full"
    flutter_mat=None,
    dori_mat=None,
    tassel_mat=None,
    bridal_double_tassel=False,
):
    parts = []
    if dori_mat is None:
        dori_mat = trim_mat
    if tassel_mat is None:
        tassel_mat = trim_mat

    def sculpt_choli(x, y, z, ca, sa):
        if sa < -0.08:
            for sx in (1.0, -1.0):
                dx = (x - sx * 0.064) / 0.067
                dz = (z - 1.195) / 0.070
                d2 = dx * dx + dz * dz
                if d2 < 1.0:
                    y -= ((1.0 - d2) ** 1.85) * 0.041
        if z > 1.242:
            t_top = smoothstep(1.242, 1.352, z)
            if sa > 0.20 and abs(x) < 0.102:
                w_b = smoothstep(0.102, 0.012, abs(x)) * smoothstep(0.20, 0.68, sa)
                z -= back_dip * w_b * t_top
            elif sa < -0.18 and abs(x) < 0.106:
                if sweetheart:
                    # Sweetheart neckline: deeper center notch + curved cups
                    w_f = smoothstep(0.106, 0.010, abs(x)) * smoothstep(-0.18, -0.66, sa)
                    notch = 0.026 * math.exp(-((x / 0.024) ** 2))
                    z -= ((front_dip + 0.024) * w_f + notch * smoothstep(-0.30, -0.72, sa)) * t_top
                else:
                    w_f = smoothstep(0.106, 0.012, abs(x)) * smoothstep(-0.18, -0.66, sa)
                    z -= (front_dip + 0.026) * w_f * t_top
        return (x, y, z)

    choli_sec = [
        (hem_z,         0.0, -0.005, 0.127, 0.088, 0.003, 0.008),
        (hem_z + 0.044, 0.0, -0.005, 0.137, 0.095, 0.004, 0.011),
        (1.195,         0.0, -0.007, 0.150, 0.104, 0.004, 0.014),
        (1.268,         0.0, -0.004, 0.154, 0.095, 0.004, 0.010),
        (1.324,         0.0, -0.001, 0.148, 0.079, 0.003, 0.005),
        (1.350,         0.0,  0.001, 0.120, 0.066, 0.003, 0.003),
    ]
    body = create_loft_mesh(f"{name}_choli", choli_sec, choli_mat, segs=56, subdiv=1, sculpt_fn=sculpt_choli)
    assign_weights(body, torso_weights)
    parts.append(body)

    # Embroidered neckline piping
    neck_sec = [
        (1.342, 0.0, 0.000, 0.124, 0.069, 0.004, 0.004),
        (1.352, 0.0, 0.001, 0.120, 0.067, 0.004, 0.004),
    ]
    ntrim = create_loft_mesh(f"{name}_neck_trim", neck_sec, trim_mat, segs=56, subdiv=0, sculpt_fn=sculpt_choli)
    assign_weights(ntrim, torso_weights)
    parts.append(ntrim)

    # Sleeve constructions
    if sleeve_style == "short":
        for sx, sname in ((1.0, "L"), (-1.0, "R")):
            aw = arm_weights(sname)
            sl_pts = [
                ((sx * 0.128, 0.000, 1.328), 0.054, 0.056),
                ((sx * 0.158, 0.001, 1.304), 0.052, 0.054),
                ((sx * 0.175, 0.002, 1.248), 0.047, 0.048),
                ((sx * 0.184, 0.003, 1.208), 0.046, 0.047),
            ]
            sl_obj = create_tube_along_points(f"{name}_sleeve_{sname}", sl_pts, choli_mat, segs=22, subdiv=1)
            assign_weights(sl_obj, aw)
            parts.append(sl_obj)

            cuff_pts = [
                ((sx * 0.182, 0.003, 1.214), 0.048, 0.049),
                ((sx * 0.189, 0.003, 1.184), 0.047, 0.048),
            ]
            cuff = create_tube_along_points(f"{name}_cuff_{sname}", cuff_pts, trim_mat, segs=22, subdiv=0)
            assign_weights(cuff, aw)
            parts.append(cuff)

    elif sleeve_style == "full":
        # Design 05: Full-sleeve fitted mustard embroidered choli reaching the wrists!
        for sx, sname in ((1.0, "L"), (-1.0, "R")):
            aw = arm_weights(sname)
            sl_pts = [
                ((sx * 0.128,  0.001, 1.328), 0.054, 0.055),
                ((sx * 0.160,  0.002, 1.302), 0.048, 0.049),
                ((sx * 0.178,  0.003, 1.242), 0.043, 0.044),
                ((sx * 0.192,  0.004, 1.164), 0.041, 0.042),
                ((sx * 0.206,  0.005, 1.072), 0.036, 0.037),
                ((sx * 0.222,  0.000, 0.985), 0.036, 0.035),
                ((sx * 0.236, -0.006, 0.895), 0.031, 0.030),
                ((sx * 0.242, -0.009, 0.858), 0.029, 0.028),
            ]
            sl_obj = create_tube_along_points(f"{name}_fullsleeve_{sname}", sl_pts, choli_mat, segs=22, subdiv=1)
            assign_weights(sl_obj, aw)
            parts.append(sl_obj)

            cuff_pts = [
                ((sx * 0.240, -0.008, 0.866), 0.031, 0.030),
                ((sx * 0.244, -0.010, 0.840), 0.030, 0.029),
            ]
            cuff = create_tube_along_points(f"{name}_fullcuff_{sname}", cuff_pts, trim_mat, segs=22, subdiv=0)
            assign_weights(cuff, aw)
            parts.append(cuff)

    elif sleeve_style == "flutter":
        # Design 04: Double-layered 3D sheer lavender organza flutter sleeves over both shoulders!
        fmat = flutter_mat or choli_mat
        for sx, sname in ((1.0, "L"), (-1.0, "R")):
            aw = arm_weights(sname)
            for layer_idx, (rad_scale, z_drop, y_spread) in enumerate(((1.0, 0.0, 0.0), (1.22, -0.026, 0.014))):
                ctrl = [
                    ((sx * 0.118, -0.068 - y_spread, 1.298 + z_drop * 0.5), 0.036 * rad_scale, (sx * 0.48, -0.78, 0.38), 0.008),
                    ((sx * 0.148, -0.044 - y_spread, 1.338 + z_drop * 0.4), 0.048 * rad_scale, (sx * 0.65, -0.35, 0.68), 0.010),
                    ((sx * 0.168,  0.002,            1.348 + z_drop * 0.5), 0.056 * rad_scale, (sx * 0.72,  0.00, 0.68), 0.012),
                    ((sx * 0.148,  0.048 + y_spread, 1.336 + z_drop * 0.4), 0.048 * rad_scale, (sx * 0.65,  0.38, 0.65), 0.010),
                    ((sx * 0.118,  0.072 + y_spread, 1.296 + z_drop * 0.5), 0.036 * rad_scale, (sx * 0.48,  0.80, 0.36), 0.008),
                ]
                flut = create_draped_dupatta_ribbon(
                    f"{name}_flutter_{sname}_{layer_idx}", ctrl, fmat,
                    across=13, thickness=0.0018, pleat_amp=0.0075, pleat_count=4, steps_per_seg=3, subdiv=1,
                )
                assign_weights(flut, aw)
                parts.append(flut)

    # Back tie-up dori & tassels
    dori_z = 1.294
    dori_y = 0.088
    dori_pts = [
        ((-0.072, dori_y - 0.008, dori_z + 0.004), 0.0024, 0.0024),
        ((-0.036, dori_y + 0.000, dori_z + 0.001), 0.0022, 0.0022),
        (( 0.000, dori_y + 0.004, dori_z),         0.0032, 0.0032),
        (( 0.036, dori_y + 0.000, dori_z + 0.001), 0.0022, 0.0022),
        (( 0.072, dori_y - 0.008, dori_z + 0.004), 0.0024, 0.0024),
    ]
    dori = create_tube_along_points(f"{name}_back_dori", dori_pts, dori_mat, segs=8, cap_start=True, cap_end=True, subdiv=0)
    assign_weights(dori, torso_weights)
    parts.append(dori)

    tassel_specs = [(-0.011, 0.084), (0.011, 0.100)]
    if bridal_double_tassel:
        tassel_specs = [(-0.014, 0.074), (0.014, 0.092), (-0.009, 0.130), (0.009, 0.150)]
    for ti, (tx, clen) in enumerate(tassel_specs):
        tas = create_tassel_bell(
            f"{name}_dori_tassel_{ti}", (tx, dori_y + 0.008, dori_z), 0.022, 0.0095, tassel_mat, cord_len=clen
        )
        assign_weights(tas, torso_weights)
        parts.append(tas)

    return parts


def build_lehenga_waistband(name, mat, z_center=0.988, half_h=0.011, radius_pad=0.004):
    """Low-mid waist lehenga band sitting cleanly below Sishna's realistic navel (z=1.015)."""
    sec = [
        (z_center - half_h, 0.0, -0.003, 0.128 + radius_pad, 0.088 + radius_pad, 0.006, 0.006),
        (z_center,          0.0, -0.003, 0.130 + radius_pad, 0.090 + radius_pad, 0.006, 0.006),
        (z_center + half_h, 0.0, -0.003, 0.127 + radius_pad, 0.087 + radius_pad, 0.005, 0.006),
    ]
    wb = create_loft_mesh(f"{name}_waistband", sec, mat, segs=56, subdiv=0)
    assign_weights(wb, torso_weights)
    return wb


def build_side_shoulder_dupatta(
    name,
    dup_mat,
    width=0.072,
    front_end_z=0.52,
    back_end_z=0.34,
    pleat_amp=0.0042,
    pleat_count=4,
    trail_strength=0.84,
):
    """
    Authentic Lehenga left-shoulder dupatta drape (matching Designs 01–05 in Batch 06 reference):
    Drapes neatly over Sishna's left shoulder (+x) and cascades gracefully down the left front
    and left back, keeping the embroidered choli center and bare midriff/navel clearly visible!
    """
    pw = width
    ctrl = [
        # Front-left hanging end (clear of skirt flare & midriff)
        (( 0.196, -0.148, front_end_z), pw * 1.18, ( 0.42, -0.90, -0.02), 0.010),
        (( 0.172, -0.138, 0.780),       pw * 1.12, ( 0.40, -0.91,  0.00), 0.011),
        (( 0.142, -0.128, 1.020),       pw * 1.04, ( 0.36, -0.93,  0.04), 0.011),
        (( 0.118, -0.138, 1.210),       pw * 0.96, ( 0.30, -0.94,  0.14), 0.011),
        (( 0.106, -0.094, 1.318),       pw * 0.86, ( 0.36, -0.66,  0.65), 0.010),
        # Over left shoulder peak (+x)
        (( 0.108,  0.006, 1.362),       pw * 0.80, ( 0.28,  0.06,  0.95), 0.009),
        # Cascading down left back (generous clearance behind back & skirt!)
        (( 0.118,  0.100, 1.265),       pw * 0.94, ( 0.28,  0.94,  0.16), 0.010),
        (( 0.138,  0.144, 1.040),       pw * 1.08, ( 0.26,  0.96,  0.00), 0.011),
        (( 0.164,  0.188, 0.780),       pw * 1.18, ( 0.24,  0.97, -0.02), 0.012),
        (( 0.188,  0.236, 0.540),       pw * 1.26, ( 0.22,  0.97, -0.04), 0.013),
        (( 0.205,  0.278, back_end_z),  pw * 1.32, ( 0.20,  0.98, -0.05), 0.013),
    ]
    dup = create_draped_dupatta_ribbon(
        f"{name}_dupatta", ctrl, dup_mat,
        across=19, thickness=0.0022, pleat_amp=pleat_amp, pleat_count=pleat_count, steps_per_seg=3, subdiv=1,
    )
    assign_weights(dup, lambda co: side_dupatta_weights(co, trail_strength))
    return [dup]


def make_circular_skirt_sections(z_waist=0.988, z_hem=0.044, hem_rx=0.388, hem_ry=0.318):
    return [
        (z_hem,   0.0,  0.004, hem_rx,        hem_ry,        0.040, 0.028),
        (0.160,   0.0,  0.004, hem_rx * 0.92, hem_ry * 0.91, 0.036, 0.025),
        (0.300,   0.0,  0.004, hem_rx * 0.82, hem_ry * 0.80, 0.032, 0.022),
        (0.450,   0.0,  0.005, hem_rx * 0.72, hem_ry * 0.69, 0.030, 0.019),
        (0.600,   0.0,  0.005, hem_rx * 0.62, hem_ry * 0.58, 0.028, 0.016),
        (0.740,   0.0,  0.005, hem_rx * 0.52, hem_ry * 0.47, 0.026, 0.013),
        (0.855,   0.0,  0.004, 0.176,         0.124,         0.022, 0.010),
        (0.930,   0.0,  0.001, 0.148,         0.103,         0.012, 0.008),
        (z_waist, 0.0, -0.003, 0.128,         0.088,         0.005, 0.006),
    ]


# ============================================================
# 4. SIX UNIQUE BATCH 06 LEHENGA & GHAGRA DESIGNS
# ============================================================

# ------------------------------------------------------------
# DESIGN 01: TRADITIONAL CIRCULAR LEHENGA (Crimson & Antique Gold)
# ------------------------------------------------------------
def build_design_01_circular():
    name = "lehenga_01_circular"
    parts = []
    parts.extend(build_lehenga_choli(
        name, MAT_01_CHOLI, trim_mat=MAT_GOLD_ZARI, hem_z=1.072,
        front_dip=0.090, back_dip=0.146, sleeve_style="short",
        dori_mat=MAT_GOLD_ZARI, tassel_mat=MAT_TASSEL_CRIMSON, bridal_double_tassel=True,
    ))
    parts.append(build_lehenga_waistband(name, MAT_GOLD_ZARI, z_center=0.988, half_h=0.011))

    skirt_sec = make_circular_skirt_sections(z_waist=0.988, z_hem=0.044, hem_rx=0.392, hem_ry=0.320)

    def sculpt_circular(x, y, z, ca, sa):
        t_hem = smoothstep(0.988, 0.044, z)
        ang = math.atan2(y, x)
        # Authentic deep radial circular-ghagra gathers radiating smoothly from waist to floor
        g = (
            math.sin(ang * 14.0 + 0.15) * 0.034
            + math.sin(ang * 24.0 - 0.4) * 0.014
            + math.cos(ang * 7.0 + z * 1.1) * 0.010
        ) * (0.14 + 0.86 * (t_hem ** 0.82))
        return (x * (1.0 + g), y * (1.0 + g), z)

    skirt = create_loft_mesh(f"{name}_circular_skirt", skirt_sec, MAT_01_SKIRT, segs=108, subdiv=1, sculpt_fn=sculpt_circular)
    assign_weights(skirt, lambda co: lehenga_skirt_weights(co, 0.48))
    parts.append(skirt)

    parts.extend(build_side_shoulder_dupatta(
        name, MAT_01_DUP, width=0.074, front_end_z=0.50, back_end_z=0.32,
        pleat_amp=0.0044, pleat_count=4, trail_strength=0.86,
    ))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 02: PANELLED LEHENGA (Peacock Teal & Antique Gold)
# ------------------------------------------------------------
def build_design_02_panelled():
    name = "lehenga_02_panelled"
    parts = []
    parts.extend(build_lehenga_choli(
        name, MAT_02_CHOLI, trim_mat=MAT_GOLD_ZARI, hem_z=1.074,
        front_dip=0.094, back_dip=0.148, sleeve_style="sleeveless",
        dori_mat=MAT_GOLD_ZARI, tassel_mat=MAT_TASSEL_TEAL,
    ))
    parts.append(build_lehenga_waistband(name, MAT_GOLD_ZARI, z_center=0.988, half_h=0.011))

    # Crisp A-line panelled kalidar skirt with 12 distinct sculpted convex panels (kalis)
    skirt_sec = make_circular_skirt_sections(z_waist=0.988, z_hem=0.044, hem_rx=0.354, hem_ry=0.290)
    N_PANELS = 12

    def sculpt_kalidar_panels(x, y, z, ca, sa):
        t_hem = smoothstep(0.988, 0.044, z)
        ang = math.atan2(y, x)
        # Align panel seams with UV u = 0, 1/12, 2/12 ... (ang starts at +pi/2)
        u_ang = (ang - math.pi * 0.5) % (2.0 * math.pi)
        panel_phase = (u_ang / (2.0 * math.pi)) * N_PANELS
        frac = panel_phase - math.floor(panel_phase)  # 0..1 across each panel
        # Distinct convex dome across each panel with crisp recessed vertical seam at frac=0 and frac=1
        arch = math.sin(frac * math.pi) ** 0.65
        panel_amp = 0.016 + 0.030 * (t_hem ** 0.78)
        s = 1.0 + (arch - 0.55) * panel_amp
        return (x * s, y * s, z)

    # 144 radial segments (12 per panel) with subdiv=0 keeps every kalidar panel seam razor-distinct!
    skirt = create_loft_mesh(f"{name}_panelled_skirt", skirt_sec, MAT_02_SKIRT, segs=144, subdiv=0, sculpt_fn=sculpt_kalidar_panels)
    assign_weights(skirt, lambda co: lehenga_skirt_weights(co, 0.38))
    parts.append(skirt)

    parts.extend(build_side_shoulder_dupatta(
        name, MAT_02_DUP, width=0.072, front_end_z=0.52, back_end_z=0.34,
        pleat_amp=0.0042, pleat_count=4, trail_strength=0.82,
    ))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 03: MERMAID-CUT LEHENGA (Blush Pink & Silver/Pearl)
# ------------------------------------------------------------
def build_design_03_mermaid():
    name = "lehenga_03_mermaid"
    parts = []
    parts.extend(build_lehenga_choli(
        name, MAT_03_CHOLI, trim_mat=MAT_SILVER_ZARI, hem_z=1.076,
        front_dip=0.094, back_dip=0.148, sweetheart=True, sleeve_style="sleeveless",
        dori_mat=MAT_SILVER_ZARI, tassel_mat=MAT_TASSEL_BLUSH,
    ))
    parts.append(build_lehenga_waistband(name, MAT_SILVER_ZARI, z_center=0.988, half_h=0.010))

    # Authentic Mermaid-Cut Silhouette: fitted waist -> sculpted hips -> tapered knees (z=0.49) -> dramatic fluted flare!
    mermaid_sec = [
        (0.044, 0.0,  0.004, 0.368, 0.302, 0.036, 0.024),  # Dramatic flared mermaid hem
        (0.150, 0.0,  0.004, 0.326, 0.262, 0.032, 0.020),
        (0.270, 0.0,  0.004, 0.272, 0.214, 0.028, 0.016),
        (0.385, 0.0,  0.003, 0.210, 0.158, 0.024, 0.012),
        (0.490, 0.0,  0.002, 0.158, 0.108, 0.018, 0.009),  # Fitted knee pinch (clears both knees cleanly!)
        (0.595, 0.0,  0.002, 0.164, 0.110, 0.020, 0.009),  # Lower thigh contour
        (0.715, 0.0,  0.004, 0.172, 0.114, 0.024, 0.009),  # Upper thigh / lower hip
        (0.845, 0.0,  0.005, 0.174, 0.114, 0.028, 0.008),  # Sculpted hip curve
        (0.925, 0.0,  0.001, 0.146, 0.098, 0.012, 0.007),
        (0.988, 0.0, -0.003, 0.128, 0.088, 0.005, 0.006),  # Fitted waist
    ]

    def sculpt_mermaid(x, y, z, ca, sa):
        # Smoothly fitted above knees; lush fluted godet waves ONLY below knee pinch (z < 0.49)!
        t_flare = smoothstep(0.51, 0.044, z)
        ang = math.atan2(y, x)
        flute = (
            math.sin(ang * 14.0 + 0.2) * 0.038
            + math.sin(ang * 24.0 - 0.3) * 0.014
        ) * (t_flare ** 1.15)
        return (x * (1.0 + flute), y * (1.0 + flute), z)

    skirt = create_loft_mesh(f"{name}_mermaid_skirt", mermaid_sec, MAT_03_SKIRT, segs=104, subdiv=1, sculpt_fn=sculpt_mermaid)
    assign_weights(skirt, mermaid_skirt_weights)
    parts.append(skirt)

    parts.extend(build_side_shoulder_dupatta(
        name, MAT_03_DUP, width=0.070, front_end_z=0.52, back_end_z=0.34,
        pleat_amp=0.0038, pleat_count=4, trail_strength=0.88,
    ))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 04: LAYERED RUFFLE LEHENGA (Soft Lavender/Lilac 5-Tier Organza)
# ------------------------------------------------------------
def build_design_04_ruffle():
    name = "lehenga_04_ruffle"
    parts = []
    # Embellished lavender choli with 3D double-layered sheer flutter sleeves
    parts.extend(build_lehenga_choli(
        name, MAT_04_CHOLI, trim_mat=MAT_SILVER_ZARI, hem_z=1.076,
        front_dip=0.092, back_dip=0.146, sleeve_style="flutter", flutter_mat=MAT_04_RUFFLE,
        dori_mat=MAT_TASSEL_LILAC, tassel_mat=MAT_TASSEL_LILAC,
    ))
    parts.append(build_lehenga_waistband(name, MAT_04_CHOLI, z_center=0.988, half_h=0.011))

    # Solid inner satin lining prevents any leg visibility or gaps between overlapping organza tiers
    lining_sec = make_circular_skirt_sections(z_waist=0.988, z_hem=0.095, hem_rx=0.285, hem_ry=0.232)
    lining = create_loft_mesh(f"{name}_lining", lining_sec, MAT_04_LINING, segs=64, subdiv=0)
    assign_weights(lining, lambda co: lehenga_skirt_weights(co, 0.36))
    parts.append(lining)

    # 5 DISTINCT, PHYSICALLY OVERLAPPING 3D RUFFLE TIERS (matching reference's 5-tier cascade!)
    tiers = [
        # (z_top, z_bot, top_rx, top_ry, bot_rx, bot_ry, wave_freq, wave_amp, phys_scale)
        (0.988, 0.775, 0.130, 0.090, 0.244, 0.190, 22.0, 0.044, 0.24),
        (0.812, 0.590, 0.174, 0.132, 0.286, 0.228, 24.0, 0.048, 0.32),
        (0.628, 0.405, 0.212, 0.164, 0.328, 0.266, 26.0, 0.052, 0.40),
        (0.444, 0.222, 0.248, 0.196, 0.368, 0.300, 28.0, 0.054, 0.46),
        (0.262, 0.044, 0.284, 0.228, 0.408, 0.334, 30.0, 0.056, 0.52),
    ]
    for ti, (zt, zb, trx, try_, brx, bry, wfreq, wamp, psc) in enumerate(tiers):
        zm = 0.5 * (zt + zb)
        t_sec = [
            (zb,  0.0,  0.004, brx,                 bry,                 0.032, 0.022),
            (zm,  0.0,  0.004, 0.45 * trx + 0.55 * brx, 0.45 * try_ + 0.55 * bry, 0.024, 0.016),
            (zt,  0.0,  0.002 if ti > 0 else -0.003, trx, try_, 0.016 if ti > 0 else 0.005, 0.010 if ti > 0 else 0.006),
        ]

        def make_ruffle_sculpt(z_top=zt, z_bot=zb, freq=wfreq, amp=wamp, phase=ti * 1.15):
            def _sculpt(x, y, z, ca, sa):
                t_b = smoothstep(z_top, z_bot, z)
                ang = math.atan2(y, x)
                w = (math.sin(ang * freq + phase) + 0.35 * math.sin(ang * (freq * 1.5) - phase)) * amp * (0.22 + 0.78 * (t_b ** 0.75))
                # Gentle undulating ruffle hemline lift
                z_lift = math.sin(ang * freq + phase) * 0.009 * (t_b ** 1.2)
                return (x * (1.0 + w), y * (1.0 + w), z + z_lift)
            return _sculpt

        tier_obj = create_loft_mesh(
            f"{name}_ruffle_tier_{ti + 1}", t_sec, MAT_04_RUFFLE, segs=108, subdiv=1, sculpt_fn=make_ruffle_sculpt()
        )
        assign_weights(tier_obj, lambda co, _p=psc: lehenga_skirt_weights(co, _p))
        parts.append(tier_obj)

    parts.extend(build_side_shoulder_dupatta(
        name, MAT_04_DUP, width=0.072, front_end_z=0.50, back_end_z=0.34,
        pleat_amp=0.0040, pleat_count=4, trail_strength=0.92,
    ))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 05: SHARARA-INSPIRED LEHENGA SET (Mustard Yellow & Ivory-Gold)
# ------------------------------------------------------------
def build_design_05_sharara():
    name = "lehenga_05_sharara"
    parts = []
    # Full-sleeve embroidered mustard choli
    parts.extend(build_lehenga_choli(
        name, MAT_05_CHOLI, trim_mat=MAT_GOLD_ZARI, hem_z=1.074,
        front_dip=0.090, back_dip=0.144, sleeve_style="full",
        dori_mat=MAT_GOLD_ZARI, tassel_mat=MAT_TASSEL_MUSTARD,
    ))
    parts.append(build_lehenga_waistband(name, MAT_GOLD_ZARI, z_center=0.988, half_h=0.011))

    # 1. Upper fitted-to-gathered waist/hip yoke (z=0.988 -> 0.790) transitioning into two divided sharara legs
    yoke_sec = [
        (0.790, 0.0,  0.004, 0.184, 0.128, 0.024, 0.012),
        (0.865, 0.0,  0.004, 0.172, 0.118, 0.022, 0.010),
        (0.930, 0.0,  0.001, 0.148, 0.102, 0.012, 0.008),
        (0.988, 0.0, -0.003, 0.128, 0.088, 0.005, 0.006),
    ]
    yoke = create_loft_mesh(
        f"{name}_sharara_yoke", yoke_sec, MAT_05_UPPER, segs=64, subdiv=1,
        uv_v_fn=lambda z: 0.34 + 0.60 * ((z - 0.790) / (0.988 - 0.790)),
    )
    assign_weights(yoke, lambda co: lehenga_skirt_weights(co, 0.18))
    parts.append(yoke)

    # 2. TWO SEPARATE SHARARA LEGS (Upper mid-thigh tier + Lower wide-flared gathered sharara tier!)
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        # Upper divided sharara thigh tier (z=0.840 -> 0.548) with crisp ivory-gold embroidered knee-band hem!
        up_leg_sec = [
            (0.548, sx * 0.104, 0.003, 0.116, 0.114, 0.010, 0.008),
            (0.640, sx * 0.098, 0.003, 0.108, 0.106, 0.010, 0.008),
            (0.745, sx * 0.092, 0.004, 0.102, 0.100, 0.012, 0.008),
            (0.845, sx * 0.086, 0.004, 0.096, 0.096, 0.012, 0.008),
        ]

        def sculpt_up_leg(x, y, z, ca, sa, _cx=sx * 0.098):
            t_b = smoothstep(0.845, 0.548, z)
            ang = math.atan2(y, x - _cx)
            g = math.sin(ang * 12.0) * 0.018 * (0.3 + 0.7 * t_b)
            return (_cx + (x - _cx) * (1.0 + g), y * (1.0 + g), z)

        up_leg = create_loft_mesh(f"{name}_sharara_up_{sname}", up_leg_sec, MAT_05_UPPER, segs=56, subdiv=1, sculpt_fn=sculpt_up_leg)
        assign_weights(up_leg, sharara_leg_weights(sname))
        parts.append(up_leg)

        # Lower wide-flared sharara leg tier (gathered at z=0.562, flaring dramatically to ankle z=0.044!)
        lo_leg_sec = [
            (0.044, sx * 0.156, 0.004, 0.172, 0.188, 0.018, 0.014),
            (0.165, sx * 0.146, 0.004, 0.158, 0.170, 0.016, 0.012),
            (0.305, sx * 0.132, 0.004, 0.142, 0.150, 0.014, 0.010),
            (0.440, sx * 0.118, 0.003, 0.124, 0.128, 0.012, 0.008),
            (0.562, sx * 0.104, 0.003, 0.102, 0.102, 0.008, 0.006),
        ]

        def sculpt_lo_leg(x, y, z, ca, sa, _cx=sx * 0.132):
            t_b = smoothstep(0.562, 0.044, z)
            ang = math.atan2(y, x - _cx)
            # Rich gathered sharara pleats flaring below knee seam
            g = (math.sin(ang * 14.0 + 0.3) * 0.036 + math.sin(ang * 24.0) * 0.014) * (0.24 + 0.76 * (t_b ** 0.80))
            return (_cx + (x - _cx) * (1.0 + g), y * (1.0 + g), z)

        lo_leg = create_loft_mesh(f"{name}_sharara_lo_{sname}", lo_leg_sec, MAT_05_LOWER, segs=72, subdiv=1, sculpt_fn=sculpt_lo_leg)
        assign_weights(lo_leg, sharara_leg_weights(sname))
        parts.append(lo_leg)

    parts.extend(build_side_shoulder_dupatta(
        name, MAT_05_DUP, width=0.074, front_end_z=0.50, back_end_z=0.34,
        pleat_amp=0.0042, pleat_count=4, trail_strength=0.86,
    ))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 06: TRADITIONAL BRIDAL LEHENGA (Deep Bridal Red & Gold + Head Veil)
# ------------------------------------------------------------
def build_design_06_bridal():
    name = "lehenga_06_bridal"
    parts = []
    parts.extend(build_lehenga_choli(
        name, MAT_06_CHOLI, trim_mat=MAT_GOLD_ZARI, hem_z=1.072,
        front_dip=0.090, back_dip=0.146, sleeve_style="short",
        dori_mat=MAT_GOLD_ZARI, tassel_mat=MAT_TASSEL_CRIMSON, bridal_double_tassel=True,
    ))
    parts.append(build_lehenga_waistband(name, MAT_GOLD_ZARI, z_center=0.988, half_h=0.012, radius_pad=0.005))

    # Monumental royal bridal lehenga silhouette (grandest volume in Batch 06!)
    skirt_sec = make_circular_skirt_sections(z_waist=0.988, z_hem=0.042, hem_rx=0.418, hem_ry=0.342)

    def sculpt_bridal(x, y, z, ca, sa):
        t_hem = smoothstep(0.988, 0.042, z)
        ang = math.atan2(y, x)
        # Regal structured heavy bridal panels/gathers
        g = (
            math.sin(ang * 14.0 + 0.2) * 0.028
            + math.sin(ang * 28.0 - 0.2) * 0.010
            + math.cos(ang * 7.0) * 0.010
        ) * (0.14 + 0.86 * (t_hem ** 0.88))
        return (x * (1.0 + g), y * (1.0 + g), z)

    skirt = create_loft_mesh(f"{name}_bridal_skirt", skirt_sec, MAT_06_SKIRT, segs=112, subdiv=1, sculpt_fn=sculpt_bridal)
    assign_weights(skirt, lambda co: lehenga_skirt_weights(co, 0.36))
    parts.append(skirt)

    # Signature Sheer Bridal Red Veil / Long Dupatta draped over the crown of Sishna's head,
    # framing both sides of her face & shoulders with heavy gold zari borders, and flowing down her back!
    # 1. Back flowing sheer veil canopy from head crown (z=1.696) down back to lower calf (z=0.38)
    veil_back_ctrl = [
        (( 0.000, -0.024, 1.696), 0.112, (0.00, -0.18, 0.98), 0.042),  # Crown of head (clears hair!)
        (( 0.000,  0.072, 1.668), 0.156, (0.00,  0.55, 0.83), 0.056),  # Upper back of head
        (( 0.000,  0.142, 1.545), 0.198, (0.00,  0.94, 0.34), 0.054),  # Behind neck / upper hair
        (( 0.000,  0.164, 1.360), 0.236, (0.00,  0.99, 0.12), 0.048),  # Across shoulders
        (( 0.000,  0.192, 1.120), 0.268, (0.00,  0.99, 0.04), 0.042),  # Mid back
        (( 0.000,  0.242, 0.840), 0.304, (0.00,  0.99, 0.00), 0.036),  # Over hips/lehenga flare
        (( 0.000,  0.304, 0.580), 0.340, (0.00,  0.99, -0.02), 0.032),
        (( 0.000,  0.354, 0.360), 0.368, (0.00,  0.99, -0.04), 0.028),
    ]
    veil_back = create_draped_dupatta_ribbon(
        f"{name}_bridal_veil_back", veil_back_ctrl, MAT_06_VEIL,
        across=23, thickness=0.0020, pleat_amp=0.0052, pleat_count=5, steps_per_seg=3, subdiv=1,
    )
    assign_weights(veil_back, bridal_veil_weights)
    parts.append(veil_back)

    # 2. Left & right sheer bridal veil side-framing drapes sweeping from crown over both shoulders down the front sides
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        side_ctrl = [
            ((sx * 0.048, -0.022, 1.692), 0.048, (sx * 0.32, -0.22, 0.92), 0.012),
            ((sx * 0.104, -0.016, 1.605), 0.056, (sx * 0.88, -0.34, 0.32), 0.014),
            ((sx * 0.128, -0.012, 1.465), 0.062, (sx * 0.94, -0.32, 0.08), 0.014),
            ((sx * 0.168, -0.034, 1.325), 0.068, (sx * 0.86, -0.48, 0.14), 0.014),
            ((sx * 0.212, -0.064, 1.120), 0.074, (sx * 0.78, -0.62, 0.02), 0.012),
            ((sx * 0.244, -0.082, 0.860), 0.078, (sx * 0.72, -0.68, -0.02), 0.012),
            ((sx * 0.268, -0.094, 0.620), 0.082, (sx * 0.68, -0.72, -0.04), 0.012),
        ]
        vside = create_draped_dupatta_ribbon(
            f"{name}_bridal_veil_side_{sname}", side_ctrl, MAT_06_VEIL,
            across=15, thickness=0.0018, pleat_amp=0.0036, pleat_count=3, steps_per_seg=3, subdiv=1,
        )
        assign_weights(vside, bridal_veil_weights)
        parts.append(vside)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# Build all 6 unique Batch 06 outfits!
outfit_01 = build_design_01_circular()
outfit_02 = build_design_02_panelled()
outfit_03 = build_design_03_mermaid()
outfit_04 = build_design_04_ruffle()
outfit_05 = build_design_05_sharara()
outfit_06 = build_design_06_bridal()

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
print(f"Exported Batch 06 Lehenga & Ghagra GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 5. RENDER BALANCED STUDIO 3D THUMBNAILS (3x2 ATLAS)
# ============================================================
OUTFIT_NAMES = [
    "lehenga_01_circular",
    "lehenga_02_panelled",
    "lehenga_03_mermaid",
    "lehenga_04_ruffle",
    "lehenga_05_sharara",
    "lehenga_06_bridal",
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
scene.view_settings.exposure = -0.26

world = bpy.data.worlds.new("LehengaThumbWorld")
scene.world = world
world.use_nodes = True
nt = world.node_tree
bg = nt.nodes.get("Background")
bg.inputs["Color"].default_value = (0.78, 0.72, 0.66, 1.0)
bg.inputs["Strength"].default_value = 0.62


def add_area(name, loc, rot_deg, energy, size, color):
    ld = bpy.data.lights.new(name, type='AREA')
    ld.energy = energy
    ld.size = size
    ld.color = color
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    lo.rotation_euler = Euler([math.radians(a) for a in rot_deg], 'XYZ')
    scene.collection.objects.link(lo)


add_area("Key", (2.1, -2.0, 2.2), (56, 0, 44), 104, 1.5, (1.0, 0.96, 0.89))
add_area("Fill", (-2.2, -1.6, 1.3), (72, 0, -52), 44, 2.2, (0.88, 0.91, 1.0))
add_area("Rim", (-0.4, 2.2, 1.8), (-60, 0, 180), 76, 1.8, (1.0, 0.91, 0.75))

cam_d = bpy.data.cameras.new("ThumbCam")
cam_d.lens = 54
cam_o = bpy.data.objects.new("ThumbCam", cam_d)
scene.collection.objects.link(cam_o)
scene.camera = cam_o
cam_o.location = Vector((0.30, -2.92, 0.96))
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
    if o.type == 'MESH' and o.name.startswith("lehenga_"):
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
print(f"Saved Batch 06 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")
