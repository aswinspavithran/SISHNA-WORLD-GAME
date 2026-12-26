"""
Build Batch 05 — Half Sarees & Langa Voni (6 unique, wearable, fully rigged 3D outfits)
into assets/models/clothing/batch05_half_sarees.glb, using Sishna's exact 33-bone SishnaRig
armature and body measurements so every outfit fits Sishna with zero clipping and deforms naturally
with tailored cloth physics across Idle, Walk, Turn, Dance, Wave, and Sit.

Six Unique Designs (matching Batch 05 reference collage):
1. Traditional South Indian Half Saree — Forest-green elbow-sleeve blouse with gold zari sleeve border
   & back dori tie, cream/ivory pleated langa with wide maroon-and-gold woven zari border, and sheer
   maroon/burgundy voni with gold zari border draped over the left shoulder & waist.
2. Kerala-Inspired Half Saree — Forest-green elbow-sleeve blouse with gold zari border & back dori tie,
   cream/ivory kasavu langa with subtle gold motifs and wide green-and-gold temple/peacock kasavu border,
   and cream/ivory kasavu voni with metallic gold zari border.
3. Pattu Pavada with Voni Drape — Magenta/rani-pink silk blouse with gold zari borders & back dori tassels,
   rich teal-blue pattu pavada with woven gold butti motifs and wide magenta-and-gold zari border,
   magenta-pink silk voni with gold zari border, and 3D gold waist belt (kamarbandh).
4. Pleated Half Saree with Structured Dupatta — Lavender/violet silk elbow-sleeve blouse with gold zari
   sleeve borders & back dori tie, matching lavender/violet finely knife-pleated silk langa with wide
   gold zari border, and structured lavender/violet silk dupatta with gold zari border.
5. Contemporary Half Saree (Modern Blouse) — Sleeveless champagne-blush embroidered/beaded modern blouse
   with deep V-back tie-strings, blush-pink floral-printed flared langa, and ruffled/layered blush-pink
   chiffon voni draped over the left shoulder with cascading 3D ruffle edges.
6. Bridal-Style Half Saree — Deep crimson-red heavily embroidered bridal elbow-sleeve blouse with back
   dori & ornate bridal tassels, champagne-gold brocade/embroidered bridal langa with wide crimson-and-gold
   scalloped bridal border, and deep crimson-red embroidered voni with gold zari border.

Also renders a 3x2 studio thumbnail atlas of Sishna wearing each of the 6 actual 3D outfits
to assets/ui/halfsaree_batch05_thumbs.png.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch05_halfsaree_tex"
TMP_THUMBS = "/tmp/batch05_halfsaree_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch05_half_sarees.glb"
OUT_ATLAS = "/workspace/assets/ui/halfsaree_batch05_thumbs.png"
SISHNA_GLB = "/workspace/assets/models/sishna.glb"

os.makedirs(TMP_TEX, exist_ok=True)
os.makedirs(TMP_THUMBS, exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(OUT_ATLAS), exist_ok=True)


# ============================================================
# 0. HIGH-RES PROCEDURAL PBR FABRIC, ZARI, FLORAL & BRIDAL GENERATORS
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


def make_handloom_weave(h, w, freq=2.6, slub=0.16, seed=501):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    warp = np.sin(xx * freq) * 0.5 + 0.5
    weft = np.sin(yy * (freq * 1.04)) * 0.5 + 0.5
    slub_y = value_noise_2d(h, w, 180, 16, seed=seed)
    slub_x = value_noise_2d(h, w, 16, 180, seed=seed + 1)
    fine = value_noise_2d(h, w, 120, 120, seed=seed + 2)
    return np.clip(
        warp * 0.26 + weft * 0.26 + (slub_y * 0.5 + slub_x * 0.5) * (0.26 + slub * 0.44) + fine * 0.16,
        0.0,
        1.0,
    )


def draw_gold_butti(draw, md, cx, cy, scale=1.0, gold_rgb=(212, 168, 56), hi_rgb=(250, 226, 134), metal_val=228):
    """Woven South Indian teardrop/paisley gold zari butti motif."""
    r = max(4, int(11 * scale))
    pts = [
        (cx, cy - int(r * 1.38)),
        (cx + int(r * 0.80), cy - int(r * 0.15)),
        (cx + int(r * 0.56), cy + int(r * 0.94)),
        (cx, cy + int(r * 1.18)),
        (cx - int(r * 0.56), cy + int(r * 0.94)),
        (cx - int(r * 0.80), cy - int(r * 0.15)),
    ]
    draw.polygon(pts, fill=(*gold_rgb, 244), outline=(*hi_rgb, 255))
    if md:
        md.polygon(pts, fill=metal_val)
    ir = max(2, int(r * 0.36))
    draw.ellipse([cx - ir, cy - ir, cx + ir, cy + ir], fill=(*hi_rgb, 255))
    if md:
        md.ellipse([cx - ir, cy - ir, cx + ir, cy + ir], fill=248)


def draw_zari_band(
    draw,
    md,
    W,
    y0,
    y1,
    gold_rgb=(202, 156, 46),
    hi_rgb=(246, 218, 124),
    dark_rgb=(142, 102, 22),
    ornate=False,
    accent_rgb=None,
):
    """Woven metallic gold zari border with fine warp striations & optional brocade diamonds."""
    h = max(6, y1 - y0)
    draw.rectangle([0, y0, W, y1], fill=(*gold_rgb, 255))
    if md:
        md.rectangle([0, y0, W, y1], fill=226)
    for y in range(y0, y1, 3):
        c = hi_rgb if ((y - y0) % 6 == 0) else dark_rgb
        draw.line([(0, y), (W, y)], fill=(*c, 132), width=1)
    draw.rectangle([0, y0, W, y0 + max(2, int(h * 0.08))], fill=(*hi_rgb, 248))
    draw.rectangle([0, y1 - max(2, int(h * 0.08)), W, y1], fill=(*dark_rgb, 248))
    if ornate and h >= 22:
        mid_y = (y0 + y1) // 2
        dh = int(h * 0.30)
        step = max(22, int(h * 0.52))
        for x in range(step // 2, W, step):
            pts = [(x, mid_y - dh), (x + step // 3, mid_y), (x, mid_y + dh), (x - step // 3, mid_y)]
            if accent_rgb:
                draw.polygon(pts, fill=(*accent_rgb, 225), outline=(*hi_rgb, 245))
            else:
                draw.polygon(pts, outline=(*hi_rgb, 238), width=2)
            draw.ellipse([x - 3, mid_y - 3, x + 3, mid_y + 3], fill=(*hi_rgb, 252))
            if md:
                md.polygon(pts, fill=240)


def draw_rose_blossom(draw, cx, cy, scale=1.0, rng=None):
    """Soft watercolour blush/coral rose with sage-green leaves for Design 05 contemporary floral langa."""
    s = scale
    # 2-3 sage-green leaves behind flower
    for ang_deg in (-35, 40, 155):
        ang = math.radians(ang_deg)
        lx = cx + math.cos(ang) * 18 * s
        ly = cy + math.sin(ang) * 18 * s
        lr = int(9 * s)
        draw.ellipse([lx - lr, ly - int(lr * 0.55), lx + lr, ly + int(lr * 0.55)], fill=(124, 152, 114, 210))
    # Outer soft blush petals
    for k in range(6):
        ang = k * (math.pi * 2.0 / 6.0) + 0.25
        px = cx + math.cos(ang) * 9.5 * s
        py = cy + math.sin(ang) * 9.5 * s
        pr = max(4, int(8.5 * s))
        draw.ellipse([px - pr, py - pr, px + pr, py + pr], fill=(238, 158, 170, 225))
    # Mid deeper rose petals
    for k in range(5):
        ang = k * (math.pi * 2.0 / 5.0) + 0.6
        px = cx + math.cos(ang) * 5.2 * s
        py = cy + math.sin(ang) * 5.2 * s
        pr = max(3, int(5.5 * s))
        draw.ellipse([px - pr, py - pr, px + pr, py + pr], fill=(216, 108, 128, 235))
    # Warm rosebud centre
    cr = max(2, int(4.0 * s))
    draw.ellipse([cx - cr, cy - cr, cx + cr, cy + cr], fill=(192, 76, 102, 245))


def generate_langa_fabric(
    key,
    base_rgb,
    rough_base=0.46,
    metal_base=0.03,
    pleat_freq=22,
    pleat_amp=0.048,
    border_style="none",
    allover_butti=False,
    butti_rows=7,
    butti_cols=11,
    butti_scale=0.85,
    floral_print=False,
    bridal_jaal=False,
    normal_strength=1.08,
    seed=5001,
):
    W, H = 1024, 1024
    weave = make_handloom_weave(H, W, freq=2.6, slub=0.14, seed=seed)
    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 7) - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u_norm = xx / W
    v_norm = 1.0 - yy / H  # v=0 at bottom hem, v=1 at waist

    pleat_ao = np.ones((H, W), dtype=np.float32)
    if pleat_freq > 0:
        pleat_ao = 1.0 - pleat_amp * (0.5 - 0.5 * np.cos(u_norm * math.pi * 2.0 * pleat_freq)) * (0.52 + 0.48 * (1.0 - v_norm))

    luster = 0.96 + 0.05 * (1.0 - np.abs(v_norm - 0.45) * 0.7)
    r = (base_rgb[0] + (weave - 0.5) * 14.0 + soft_var * 7.0) * pleat_ao * luster
    g = (base_rgb[1] + (weave - 0.5) * 13.0 + soft_var * 7.0) * pleat_ao * luster
    b = (base_rgb[2] + (weave - 0.5) * 12.0 + soft_var * 6.0) * pleat_ao * luster

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    metal_img = Image.new("L", (W, H), int(np.clip(metal_base * 255.0, 0, 255)))
    md = ImageDraw.Draw(metal_img)

    if allover_butti:
        for row in range(butti_rows):
            cy = int(H * (0.07 + row * (0.64 / max(1, butti_rows))))
            shift = (W // (butti_cols * 2)) if (row % 2 == 1) else 0
            for col in range(butti_cols):
                cx = (int((col + 0.5) * W / butti_cols) + shift) % W
                draw_gold_butti(d, md, cx, cy, scale=butti_scale)

    if floral_print:
        # Design 05: Romantic blush-pink watercolour rose print across the flared langa
        rng = np.random.default_rng(seed + 55)
        for row in range(9):
            cy_base = int((row + 0.45) * H / 9)
            for col in range(9):
                cx = int(((col + (0.5 if row % 2 else 0.15)) * W / 9) + rng.integers(-18, 18)) % W
                cy = int(np.clip(cy_base + rng.integers(-16, 16), 24, H - 24))
                sc = float(rng.uniform(0.85, 1.38))
                draw_rose_blossom(d, cx, cy, scale=sc, rng=rng)
                # Secondary tiny rosebud nearby
                bx = (cx + int(rng.integers(24, 42))) % W
                by = int(np.clip(cy + int(rng.integers(-22, 22)), 18, H - 18))
                d.ellipse([bx - 6, by - 6, bx + 6, by + 6], fill=(228, 128, 146, 215))
                d.ellipse([bx - 2, by - 2, bx + 2, by + 2], fill=(198, 86, 108, 230))

    if bridal_jaal:
        # Design 06: Champagne-gold bridal brocade with dense diamond jaal & woven gold floral medallions
        step = 64
        for y in range(0, int(H * 0.78), step):
            for x in range(0, W, step):
                pts = [(x + step // 2, y), (x + step, y + step // 2), (x + step // 2, y + step), (x, y + step // 2)]
                d.polygon(pts, outline=(210, 170, 74, 155), width=2)
                md.polygon(pts, outline=195)
                draw_gold_butti(d, md, x + step // 2, y + step // 2, scale=0.82, gold_rgb=(214, 174, 72), hi_rgb=(250, 226, 142), metal_val=215)

    # ---- DISTINCT HEM BORDER CONSTRUCTIONS (bottom of image: y near H) ----
    if border_style == "maroon_gold":
        # Design 01: Wide maroon-and-gold South Indian zari hem border (maroon upper & lower bands framing ornate gold zari)
        d.rectangle([0, int(H * 0.778), W, int(H * 0.996)], fill=(104, 18, 28, 255))
        draw_zari_band(d, md, W, int(H * 0.782), int(H * 0.794), ornate=False)
        draw_zari_band(d, md, W, int(H * 0.818), int(H * 0.946), ornate=True, accent_rgb=(112, 20, 32))
        draw_zari_band(d, md, W, int(H * 0.968), int(H * 0.986), ornate=False)
        # Fine gold temple triangles along upper maroon edge
        step = 26
        for x in range(0, W, step):
            pts = [(x, int(H * 0.778)), (x + step // 2, int(H * 0.758)), (x + step, int(H * 0.778))]
            d.polygon(pts, fill=(198, 154, 48, 245))
            md.polygon(pts, fill=220)

    elif border_style == "kerala_green_gold":
        # Design 02: Kerala green-and-gold temple/peacock kasavu hem border
        draw_zari_band(d, md, W, int(H * 0.816), int(H * 0.840), ornate=False)
        # Wide green-and-gold woven temple/peacock frieze band
        d.rectangle([0, int(H * 0.840), W, int(H * 0.942)], fill=(34, 78, 52, 255))
        draw_zari_band(d, md, W, int(H * 0.942), int(H * 0.992), ornate=False)
        # Woven gold peacock/temple paisley arches inside the green kasavu frieze
        n_rep = 14
        for i in range(n_rep):
            cx = int((i + 0.5) * W / n_rep)
            cy = int(H * 0.892)
            # Ornate gold medallion / stylized peacock paisley
            draw_gold_butti(d, md, cx, cy, scale=1.65, gold_rgb=(210, 168, 54), hi_rgb=(250, 226, 134), metal_val=234)
            # Twin gold leaf accents flanking motif
            for sx in (-1, 1):
                lx = cx + sx * 22
                d.ellipse([lx - 7, cy - 12, lx + 7, cy + 12], outline=(238, 202, 102, 245), width=2)
                md.ellipse([lx - 7, cy - 12, lx + 7, cy + 12], outline=220)
        # Subtle gold twin pinstripes above kasavu
        draw_zari_band(d, md, W, int(H * 0.796), int(H * 0.805), ornate=False)

    elif border_style == "magenta_gold_pattu":
        # Design 03: Rich magenta-and-gold korvai zari border on teal pattu pavada
        d.rectangle([0, int(H * 0.774), W, int(H * 0.996)], fill=(154, 22, 82, 255))
        # Temple spires along top korvai seam
        step = 28
        for x in range(0, W, step):
            pts = [(x, int(H * 0.774)), (x + step // 2, int(H * 0.742)), (x + step, int(H * 0.774))]
            d.polygon(pts, fill=(162, 24, 88, 252), outline=(228, 184, 72, 255))
            md.polygon(pts, outline=225)
        draw_zari_band(d, md, W, int(H * 0.782), int(H * 0.800), ornate=False)
        draw_zari_band(d, md, W, int(H * 0.820), int(H * 0.950), ornate=True, accent_rgb=(156, 22, 84))
        draw_zari_band(d, md, W, int(H * 0.968), int(H * 0.988), ornate=False)

    elif border_style == "lavender_gold_wide":
        # Design 04: Wide ornate champagne-gold zari border on finely knife-pleated lavender silk
        draw_zari_band(d, md, W, int(H * 0.800), int(H * 0.986), gold_rgb=(210, 170, 70), hi_rgb=(252, 232, 152), ornate=True, accent_rgb=(128, 96, 174))
        draw_zari_band(d, md, W, int(H * 0.776), int(H * 0.790), gold_rgb=(214, 176, 76), hi_rgb=(252, 234, 158), ornate=False)
        draw_zari_band(d, md, W, int(H * 0.758), int(H * 0.766), gold_rgb=(214, 176, 76), hi_rgb=(252, 234, 158), ornate=False)

    elif border_style == "bridal_crimson_scallop":
        # Design 06: Grand crimson-and-gold scalloped bridal border on champagne-gold langa
        d.rectangle([0, int(H * 0.812), W, int(H * 0.996)], fill=(134, 14, 22, 255))
        # Scalloped crimson arches rising into the champagne-gold skirt
        n_arch = 12
        arch_w = W // n_arch
        for i in range(n_arch):
            cx = int((i + 0.5) * W / n_arch)
            r_arch = arch_w // 2
            d.pieslice([cx - r_arch, int(H * 0.768), cx + r_arch, int(H * 0.858)], 180, 360, fill=(134, 14, 22, 255), outline=(232, 188, 72, 255), width=4)
            md.pieslice([cx - r_arch, int(H * 0.768), cx + r_arch, int(H * 0.858)], 180, 360, outline=240)
            draw_gold_butti(d, md, cx, int(H * 0.842), scale=1.55, gold_rgb=(220, 176, 60), hi_rgb=(254, 232, 142), metal_val=238)
        draw_zari_band(d, md, W, int(H * 0.916), int(H * 0.962), ornate=True, accent_rgb=(134, 14, 22))
        draw_zari_band(d, md, W, int(H * 0.974), int(H * 0.992), ornate=False)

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
    h_comb = np.clip(h512 * 0.66 + m_arr * 0.34, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    zari_blend = np.clip((m_arr - metal_base) / max(0.10, 0.85 - metal_base), 0.0, 1.0)
    rough = rough_base * (1.0 - zari_blend) + 0.20 * zari_blend + (0.5 - h512) * 0.05
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))
    return albedo_file, normal_file, rough_file, metal_file


def generate_voni_fabric(
    key,
    base_rgb,
    rough_base=0.38,
    metal_base=0.03,
    edge_zari_frac=0.12,
    gold_rgb=(210, 166, 54),
    hi_rgb=(250, 226, 134),
    accent_edge_rgb=None,
    allover_butti=False,
    end_pallu_bars=True,
    normal_strength=0.92,
    seed=5501,
):
    """
    Voni/dupatta UV layout:
    u in [0, 1] runs ACROSS the width of the voni (gold zari borders along u near 0 and u near 1!).
    v in [0, 1] runs ALONG the length of the voni (v near 1 = hanging pallu end!).
    """
    W, H = 512, 1024
    weave = make_handloom_weave(H, W, freq=2.8, slub=0.10, seed=seed)
    soft_var = value_noise_2d(H, W, 16, 10, seed=seed + 5) - 0.5
    r = base_rgb[0] + (weave - 0.5) * 12.0 + soft_var * 6.0
    g = base_rgb[1] + (weave - 0.5) * 11.0 + soft_var * 6.0
    b = base_rgb[2] + (weave - 0.5) * 10.0 + soft_var * 5.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    metal_img = Image.new("L", (W, H), int(np.clip(metal_base * 255.0, 0, 255)))
    md = ImageDraw.Draw(metal_img)

    if allover_butti:
        for row in range(12):
            cy = int((row + 0.5) * H / 12)
            for col in range(3):
                cx = int(W * (0.26 + col * 0.24))
                draw_gold_butti(d, md, cx, cy, scale=0.72, gold_rgb=gold_rgb, hi_rgb=hi_rgb)

    if edge_zari_frac > 0.001:
        bw = max(8, int(W * edge_zari_frac))
        # Left and right long-edge gold zari borders (u near 0 and u near 1)
        for x0, x1 in ((0, bw), (W - bw, W)):
            d.rectangle([x0, 0, x1, H], fill=(*gold_rgb, 255))
            md.rectangle([x0, 0, x1, H], fill=228)
            for x in range(x0, x1, 3):
                c = hi_rgb if ((x - x0) % 6 == 0) else (142, 104, 24)
                d.line([(x, 0), (x, H)], fill=(*c, 130), width=1)
            if accent_edge_rgb:
                inner_x = x1 - 4 if x0 == 0 else x0
                d.rectangle([inner_x, 0, inner_x + 4, H], fill=(*accent_edge_rgb, 245))
            # Fine gold diamond weave dots along border
            mid_x = (x0 + x1) // 2
            for y in range(18, H, 28):
                d.polygon([(mid_x, y - 6), (mid_x + 6, y), (mid_x, y + 6), (mid_x - 6, y)], outline=(*hi_rgb, 235))
                md.ellipse([mid_x - 4, y - 4, mid_x + 4, y + 4], fill=244)

    if end_pallu_bars and edge_zari_frac > 0.001:
        # Woven gold end-border stripes near v=1 (top of image y near 0)
        draw_zari_band(d, md, W, int(H * 0.015), int(H * 0.068), gold_rgb=gold_rgb, hi_rgb=hi_rgb, ornate=True)
        draw_zari_band(d, md, W, int(H * 0.080), int(H * 0.094), gold_rgb=gold_rgb, hi_rgb=hi_rgb, ornate=False)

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
    h_comb = np.clip(h512 * 0.68 + m_arr * 0.32, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    zari_blend = np.clip((m_arr - metal_base) / max(0.10, 0.85 - metal_base), 0.0, 1.0)
    rough = rough_base * (1.0 - zari_blend) + 0.20 * zari_blend + (0.5 - h512) * 0.05
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))
    return albedo_file, normal_file, rough_file, metal_file


def generate_blouse_fabric(
    key,
    base_rgb,
    rough_base=0.42,
    metal_base=0.04,
    embroidery_mode="none",  # "none", "beaded_champagne", "bridal_crimson"
    normal_strength=1.0,
    seed=5701,
):
    W, H = 512, 512
    weave = make_handloom_weave(H, W, freq=2.6, slub=0.14, seed=seed)
    soft_var = value_noise_2d(H, W, 12, 12, seed=seed + 3) - 0.5
    r = base_rgb[0] + (weave - 0.5) * 12.0 + soft_var * 6.0
    g = base_rgb[1] + (weave - 0.5) * 11.0 + soft_var * 6.0
    b = base_rgb[2] + (weave - 0.5) * 10.0 + soft_var * 5.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    metal_img = Image.new("L", (W, H), int(np.clip(metal_base * 255.0, 0, 255)))
    md = ImageDraw.Draw(metal_img)

    if embroidery_mode == "beaded_champagne":
        # Design 05: Delicate pearl, silver & champagne-gold sequin embroidery across sleeveless modern blouse
        for row in range(14):
            cy = int((row + 0.5) * H / 14)
            shift = 18 if row % 2 else 0
            for col in range(14):
                cx = (int((col + 0.5) * W / 14) + shift) % W
                # Diamond bead lattice
                d.polygon([(cx, cy - 11), (cx + 11, cy), (cx, cy + 11), (cx - 11, cy)], outline=(238, 212, 184, 210), width=1)
                d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=(254, 246, 234, 248))
                md.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], fill=215)
    elif embroidery_mode == "bridal_crimson":
        # Design 06: Dense gold zari floral & paisley bridal embroidery on deep crimson blouse
        for row in range(10):
            cy = int((row + 0.5) * H / 10)
            shift = 24 if row % 2 else 0
            for col in range(10):
                cx = (int((col + 0.5) * W / 10) + shift) % W
                draw_gold_butti(d, md, cx, cy, scale=0.75, gold_rgb=(218, 174, 56), hi_rgb=(254, 232, 144), metal_val=230)
                for a in (0, 1.57, 3.14, 4.71):
                    px = cx + int(math.cos(a) * 16)
                    py = cy + int(math.sin(a) * 16)
                    d.ellipse([px - 3, py - 3, px + 3, py + 3], fill=(246, 212, 118, 242))
                    md.ellipse([px - 3, py - 3, px + 3, py + 3], fill=225)

    albedo_file = f"{key}_albedo.png"
    normal_file = f"{key}_normal.png"
    rough_file = f"{key}_rough.png"
    metal_file = f"{key}_metal.png"
    img.save(os.path.join(TMP_TEX, albedo_file))
    metal_img.save(os.path.join(TMP_TEX, metal_file))

    m_arr = np.asarray(metal_img, dtype=np.float32) / 255.0
    h_comb = np.clip(weave * 0.64 + m_arr * 0.36, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    zari_blend = np.clip((m_arr - metal_base) / max(0.10, 0.85 - metal_base), 0.0, 1.0)
    rough = rough_base * (1.0 - zari_blend) + 0.22 * zari_blend + (0.5 - weave) * 0.05
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))
    return albedo_file, normal_file, rough_file, metal_file


def generate_gold_zari_trim(key, base_rgb=(208, 162, 48), hi_rgb=(252, 226, 132), seed=5901):
    W, H = 512, 512
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    weave = make_handloom_weave(H, W, freq=2.4, slub=0.14, seed=seed)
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
# GENERATE ALL 6 DISTINCT BATCH 05 PBR TEXTURE SETS
# ============================================================
TEX_GOLD_ZARI = generate_gold_zari_trim("half05_gold_zari", seed=5901)

# 01. Traditional South Indian Half Saree (Forest-green blouse, cream langa w/ maroon-gold border, sheer maroon voni)
TEX_01_BLOUSE = generate_blouse_fabric("half05_01_blouse", (24, 66, 44), rough_base=0.44, metal_base=0.03, seed=5101)
TEX_01_LANGA = generate_langa_fabric(
    "half05_01_langa", (240, 232, 212), rough_base=0.50, metal_base=0.02,
    pleat_freq=26, pleat_amp=0.054, border_style="maroon_gold", normal_strength=1.08, seed=5102,
)
TEX_01_VONI = generate_voni_fabric(
    "half05_01_voni", (112, 20, 32), rough_base=0.36, metal_base=0.03,
    edge_zari_frac=0.11, accent_edge_rgb=(82, 12, 20), allover_butti=False, normal_strength=0.88, seed=5103,
)

# 02. Kerala-Inspired Half Saree (Forest-green blouse, cream kasavu langa w/ green-gold border, cream kasavu voni)
TEX_02_BLOUSE = generate_blouse_fabric("half05_02_blouse", (24, 68, 44), rough_base=0.46, metal_base=0.03, seed=5201)
TEX_02_LANGA = generate_langa_fabric(
    "half05_02_langa", (242, 235, 216), rough_base=0.52, metal_base=0.02,
    pleat_freq=22, pleat_amp=0.044, border_style="kerala_green_gold",
    allover_butti=True, butti_rows=6, butti_cols=10, butti_scale=0.68, normal_strength=1.06, seed=5202,
)
TEX_02_VONI = generate_voni_fabric(
    "half05_02_voni", (243, 236, 218), rough_base=0.48, metal_base=0.03,
    edge_zari_frac=0.13, accent_edge_rgb=(36, 82, 54), allover_butti=False, normal_strength=0.92, seed=5203,
)

# 03. Pattu Pavada with Voni Drape (Magenta silk blouse, teal pattu pavada w/ gold buttis & magenta-gold border, magenta voni)
TEX_03_BLOUSE = generate_blouse_fabric("half05_03_blouse", (158, 22, 86), rough_base=0.32, metal_base=0.05, seed=5301)
TEX_03_LANGA = generate_langa_fabric(
    "half05_03_langa", (14, 96, 112), rough_base=0.34, metal_base=0.05,
    pleat_freq=22, pleat_amp=0.052, border_style="magenta_gold_pattu",
    allover_butti=True, butti_rows=6, butti_cols=11, butti_scale=0.98, normal_strength=1.18, seed=5302,
)
TEX_03_VONI = generate_voni_fabric(
    "half05_03_voni", (162, 24, 90), rough_base=0.32, metal_base=0.05,
    edge_zari_frac=0.13, accent_edge_rgb=(122, 16, 66), allover_butti=True, normal_strength=0.98, seed=5303,
)

# 04. Pleated Half Saree with Structured Dupatta (Lavender/violet silk blouse, sharply knife-pleated lavender langa, structured lavender dupatta)
TEX_04_BLOUSE = generate_blouse_fabric("half05_04_blouse", (134, 102, 184), rough_base=0.34, metal_base=0.04, seed=5401)
TEX_04_LANGA = generate_langa_fabric(
    "half05_04_langa", (132, 100, 182), rough_base=0.34, metal_base=0.04,
    pleat_freq=32, pleat_amp=0.070, border_style="lavender_gold_wide", normal_strength=1.14, seed=5402,
)
TEX_04_VONI = generate_voni_fabric(
    "half05_04_voni", (142, 110, 192), rough_base=0.34, metal_base=0.04,
    edge_zari_frac=0.12, gold_rgb=(214, 178, 82), hi_rgb=(252, 236, 164),
    allover_butti=True, normal_strength=0.96, seed=5403,
)

# 05. Contemporary Half Saree with Modern Blouse (Sleeveless champagne-blush beaded blouse, blush floral langa, ruffled blush chiffon voni)
TEX_05_BLOUSE = generate_blouse_fabric(
    "half05_05_blouse", (226, 198, 186), rough_base=0.38, metal_base=0.12,
    embroidery_mode="beaded_champagne", normal_strength=1.22, seed=5501,
)
TEX_05_LANGA = generate_langa_fabric(
    "half05_05_langa", (246, 224, 226), rough_base=0.44, metal_base=0.01,
    pleat_freq=18, pleat_amp=0.036, border_style="none", floral_print=True, normal_strength=0.86, seed=5502,
)
TEX_05_VONI = generate_voni_fabric(
    "half05_05_voni", (240, 178, 192), rough_base=0.36, metal_base=0.01,
    edge_zari_frac=0.0, end_pallu_bars=False, allover_butti=False, normal_strength=0.72, seed=5503,
)

# 06. Bridal-Style Half Saree (Crimson heavily embroidered bridal blouse, champagne-gold brocade langa w/ crimson scalloped border, crimson embroidered voni)
TEX_06_BLOUSE = generate_blouse_fabric(
    "half05_06_blouse", (138, 16, 24), rough_base=0.34, metal_base=0.10,
    embroidery_mode="bridal_crimson", normal_strength=1.28, seed=5601,
)
TEX_06_LANGA = generate_langa_fabric(
    "half05_06_langa", (228, 206, 162), rough_base=0.36, metal_base=0.12,
    pleat_freq=22, pleat_amp=0.048, border_style="bridal_crimson_scallop",
    bridal_jaal=True, normal_strength=1.26, seed=5602,
)
TEX_06_VONI = generate_voni_fabric(
    "half05_06_voni", (142, 16, 26), rough_base=0.34, metal_base=0.08,
    edge_zari_frac=0.14, gold_rgb=(218, 174, 54), hi_rgb=(254, 232, 144),
    accent_edge_rgb=(104, 10, 18), allover_butti=True, normal_strength=1.18, seed=5603,
)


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
    roughness=0.44,
    metallic=0.03,
    sheen=0.45,
    alpha=1.0,
    tex_file=None,
    normal_file=None,
    rough_file=None,
    metal_file=None,
    uv_scale=(1.0, 1.0),
    normal_strength=0.56,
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


# Materials for Batch 05
MAT_GOLD_ZARI = make_cloth_mat(
    "Mat_Half05_GoldZari", (0.86, 0.66, 0.18), roughness=0.20, metallic=0.90, sheen=0.28,
    tex_file=TEX_GOLD_ZARI[0], normal_file=TEX_GOLD_ZARI[1], uv_scale=(3.2, 1.2), normal_strength=0.62,
)
MAT_KAMARBANDH = make_cloth_mat(
    "Mat_Half05_Kamarbandh", (0.92, 0.72, 0.22), roughness=0.16, metallic=0.95, sheen=0.22,
    tex_file=TEX_GOLD_ZARI[0], normal_file=TEX_GOLD_ZARI[1], uv_scale=(4.0, 1.8), normal_strength=0.70,
)
MAT_TASSEL_GREEN = make_cloth_mat("Mat_Half05_TasselGreen", (0.10, 0.28, 0.18), roughness=0.46, metallic=0.06, sheen=0.40)
MAT_TASSEL_TEAL = make_cloth_mat("Mat_Half05_TasselTeal", (0.06, 0.36, 0.42), roughness=0.42, metallic=0.08, sheen=0.46)
MAT_TASSEL_LAV = make_cloth_mat("Mat_Half05_TasselLav", (0.50, 0.36, 0.70), roughness=0.40, metallic=0.08, sheen=0.48)
MAT_TASSEL_BLUSH = make_cloth_mat("Mat_Half05_TasselBlush", (0.92, 0.74, 0.76), roughness=0.42, metallic=0.10, sheen=0.50)
MAT_TASSEL_CRIMSON = make_cloth_mat("Mat_Half05_TasselCrimson", (0.56, 0.06, 0.10), roughness=0.38, metallic=0.14, sheen=0.48)

# 01
MAT_01_BLOUSE = make_cloth_mat(
    "Mat_Half05_01_Blouse", roughness=0.44, metallic=0.03, sheen=0.42,
    tex_file=TEX_01_BLOUSE[0], normal_file=TEX_01_BLOUSE[1], rough_file=TEX_01_BLOUSE[2], metal_file=TEX_01_BLOUSE[3],
    uv_scale=(1.6, 1.6), normal_strength=0.50,
)
MAT_01_LANGA = make_cloth_mat(
    "Mat_Half05_01_Langa", roughness=0.50, metallic=0.02, sheen=0.34,
    tex_file=TEX_01_LANGA[0], normal_file=TEX_01_LANGA[1], rough_file=TEX_01_LANGA[2], metal_file=TEX_01_LANGA[3],
    normal_strength=0.56,
)
MAT_01_VONI = make_cloth_mat(
    "Mat_Half05_01_MaroonVoni", roughness=0.36, metallic=0.03, sheen=0.66, alpha=0.88,
    tex_file=TEX_01_VONI[0], normal_file=TEX_01_VONI[1], rough_file=TEX_01_VONI[2], metal_file=TEX_01_VONI[3],
    normal_strength=0.48,
)

# 02
MAT_02_BLOUSE = make_cloth_mat(
    "Mat_Half05_02_Blouse", roughness=0.46, metallic=0.03, sheen=0.38,
    tex_file=TEX_02_BLOUSE[0], normal_file=TEX_02_BLOUSE[1], rough_file=TEX_02_BLOUSE[2], metal_file=TEX_02_BLOUSE[3],
    uv_scale=(1.6, 1.6), normal_strength=0.48,
)
MAT_02_LANGA = make_cloth_mat(
    "Mat_Half05_02_KasavuLanga", roughness=0.52, metallic=0.02, sheen=0.34,
    tex_file=TEX_02_LANGA[0], normal_file=TEX_02_LANGA[1], rough_file=TEX_02_LANGA[2], metal_file=TEX_02_LANGA[3],
    normal_strength=0.56,
)
MAT_02_VONI = make_cloth_mat(
    "Mat_Half05_02_KasavuVoni", roughness=0.48, metallic=0.03, sheen=0.40,
    tex_file=TEX_02_VONI[0], normal_file=TEX_02_VONI[1], rough_file=TEX_02_VONI[2], metal_file=TEX_02_VONI[3],
    normal_strength=0.50,
)

# 03
MAT_03_BLOUSE = make_cloth_mat(
    "Mat_Half05_03_PattuBlouse", roughness=0.32, metallic=0.05, sheen=0.68,
    tex_file=TEX_03_BLOUSE[0], normal_file=TEX_03_BLOUSE[1], rough_file=TEX_03_BLOUSE[2], metal_file=TEX_03_BLOUSE[3],
    uv_scale=(1.5, 1.5), normal_strength=0.54,
)
MAT_03_LANGA = make_cloth_mat(
    "Mat_Half05_03_PattuLanga", roughness=0.34, metallic=0.05, sheen=0.68,
    tex_file=TEX_03_LANGA[0], normal_file=TEX_03_LANGA[1], rough_file=TEX_03_LANGA[2], metal_file=TEX_03_LANGA[3],
    normal_strength=0.64,
)
MAT_03_VONI = make_cloth_mat(
    "Mat_Half05_03_PattuVoni", roughness=0.32, metallic=0.05, sheen=0.70,
    tex_file=TEX_03_VONI[0], normal_file=TEX_03_VONI[1], rough_file=TEX_03_VONI[2], metal_file=TEX_03_VONI[3],
    normal_strength=0.56,
)

# 04
MAT_04_BLOUSE = make_cloth_mat(
    "Mat_Half05_04_PleatedBlouse", roughness=0.34, metallic=0.04, sheen=0.64,
    tex_file=TEX_04_BLOUSE[0], normal_file=TEX_04_BLOUSE[1], rough_file=TEX_04_BLOUSE[2], metal_file=TEX_04_BLOUSE[3],
    uv_scale=(1.5, 1.5), normal_strength=0.52,
)
MAT_04_LANGA = make_cloth_mat(
    "Mat_Half05_04_PleatedLanga", roughness=0.34, metallic=0.04, sheen=0.66,
    tex_file=TEX_04_LANGA[0], normal_file=TEX_04_LANGA[1], rough_file=TEX_04_LANGA[2], metal_file=TEX_04_LANGA[3],
    normal_strength=0.62,
)
MAT_04_VONI = make_cloth_mat(
    "Mat_Half05_04_PleatedVoni", roughness=0.34, metallic=0.04, sheen=0.68,
    tex_file=TEX_04_VONI[0], normal_file=TEX_04_VONI[1], rough_file=TEX_04_VONI[2], metal_file=TEX_04_VONI[3],
    normal_strength=0.54,
)

# 05
MAT_05_BLOUSE = make_cloth_mat(
    "Mat_Half05_05_ModernBlouse", roughness=0.36, metallic=0.14, sheen=0.58,
    tex_file=TEX_05_BLOUSE[0], normal_file=TEX_05_BLOUSE[1], rough_file=TEX_05_BLOUSE[2], metal_file=TEX_05_BLOUSE[3],
    uv_scale=(1.5, 1.5), normal_strength=0.64,
)
MAT_05_LANGA = make_cloth_mat(
    "Mat_Half05_05_FloralLanga", roughness=0.44, metallic=0.01, sheen=0.48,
    tex_file=TEX_05_LANGA[0], normal_file=TEX_05_LANGA[1], rough_file=TEX_05_LANGA[2], metal_file=TEX_05_LANGA[3],
    normal_strength=0.44,
)
MAT_05_VONI = make_cloth_mat(
    "Mat_Half05_05_ChiffonVoni", roughness=0.36, metallic=0.01, sheen=0.72, alpha=0.86,
    tex_file=TEX_05_VONI[0], normal_file=TEX_05_VONI[1], rough_file=TEX_05_VONI[2], metal_file=TEX_05_VONI[3],
    normal_strength=0.38,
)

# 06
MAT_06_BLOUSE = make_cloth_mat(
    "Mat_Half05_06_BridalBlouse", roughness=0.32, metallic=0.12, sheen=0.66,
    tex_file=TEX_06_BLOUSE[0], normal_file=TEX_06_BLOUSE[1], rough_file=TEX_06_BLOUSE[2], metal_file=TEX_06_BLOUSE[3],
    uv_scale=(1.5, 1.5), normal_strength=0.68,
)
MAT_06_LANGA = make_cloth_mat(
    "Mat_Half05_06_BridalLanga", roughness=0.34, metallic=0.14, sheen=0.64,
    tex_file=TEX_06_LANGA[0], normal_file=TEX_06_LANGA[1], rough_file=TEX_06_LANGA[2], metal_file=TEX_06_LANGA[3],
    normal_strength=0.68,
)
MAT_06_VONI = make_cloth_mat(
    "Mat_Half05_06_BridalVoni", roughness=0.34, metallic=0.09, sheen=0.68,
    tex_file=TEX_06_VONI[0], normal_file=TEX_06_VONI[1], rough_file=TEX_06_VONI[2], metal_file=TEX_06_VONI[3],
    normal_strength=0.64,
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


def create_draped_voni_ribbon(
    name,
    ctrl_pts,
    mat,
    across=19,
    thickness=0.0024,
    pleat_amp=0.0048,
    pleat_count=4,
    ruffle_edge=0.0,
    steps_per_seg=3,
    subdiv=1,
):
    """
    Create a volumetric, double-sided draped voni/dupatta ribbon with organic pleats
    and optional 3D cascading ruffle flounces along its outer edges (for Design 05).
    """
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

        tail_relax = 1.0 + 0.45 * smoothstep(0.55, 1.0, v_frac)

        ring = []
        for k in range(across):
            s = -1.0 + 2.0 * k / (across - 1)
            cup = -(s * s) * cup_depth
            ph = s * math.pi * pleat_count
            fold = (math.sin(ph) + 0.30 * math.sin(2.0 * ph)) * pleat_amp * tail_relax * (1.0 - 0.18 * s * s)
            ruffle_n = 0.0
            ruffle_s = 0.0
            if ruffle_edge > 0.0:
                edge_w = (abs(s) ** 2.2)
                rwave = math.sin(v_frac * math.pi * 16.0 + s * 2.2)
                ruffle_n = rwave * ruffle_edge * edge_w
                ruffle_s = math.cos(v_frac * math.pi * 16.0) * (ruffle_edge * 0.45) * edge_w * (1.0 if s >= 0 else -1.0)
            pos = p + side * (s * hw + ruffle_s) + out_n * (cup + fold + ruffle_n + thickness * 0.5)
            ring.append(bm.verts.new(pos))

        for k in range(across - 2, 0, -1):
            s = -1.0 + 2.0 * k / (across - 1)
            cup = -(s * s) * cup_depth
            ph = s * math.pi * pleat_count
            fold = (math.sin(ph) + 0.24 * math.sin(2.0 * ph)) * pleat_amp * 0.72 * tail_relax * (1.0 - 0.18 * s * s)
            ruffle_n = 0.0
            ruffle_s = 0.0
            if ruffle_edge > 0.0:
                edge_w = (abs(s) ** 2.2)
                rwave = math.sin(v_frac * math.pi * 16.0 + s * 2.2)
                ruffle_n = rwave * ruffle_edge * edge_w
                ruffle_s = math.cos(v_frac * math.pi * 16.0) * (ruffle_edge * 0.45) * edge_w * (1.0 if s >= 0 else -1.0)
            pos = p + side * (s * hw + ruffle_s) + out_n * (cup + fold + ruffle_n - thickness * 0.5)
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


# ---- SKINNING WEIGHT FUNCTIONS ----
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


def langa_skirt_weights(co, phys_scale=0.45):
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
    phys_t = smoothstep(0.90, 0.22, z) * phys_scale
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
        shin_t = smoothstep(0.46, 0.16, z)
        rem = 1.0 - phys_t
        thigh_w = rem * 0.90 * (1.0 - 0.54 * shin_t)
        shin_w = rem * 0.90 * (0.54 * shin_t)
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


def voni_shoulder_weights(co, trail_strength=0.86):
    # Hanging back tail (y > 0.068, z < 1.27) drives from Pallu_Trail spring bone!
    if co.y > 0.068 and co.z < 1.27:
        t = smoothstep(1.27, 0.86, co.z)
        return {"Chest": 1.0 - t * trail_strength, "Pallu_Trail": t * trail_strength}
    return torso_weights(co)


# ============================================================
# 3. COORDINATED 3-COMPONENT HALF-SAREE BUILDERS (BLOUSE + LANGA + VONI)
# ============================================================
def build_halfsaree_blouse(
    name,
    blouse_mat,
    trim_mat=MAT_GOLD_ZARI,
    hem_z=1.068,
    front_dip=0.088,
    back_dip=0.140,
    v_back=False,
    sleeve_style="elbow_zari",  # "elbow_zari", "sleeveless"
    gold_neck_piping=False,
    has_back_dori=True,
    dori_mat=None,
    tassel_mat=None,
    bridal_double_tassel=False,
):
    parts = []
    if dori_mat is None:
        dori_mat = blouse_mat
    if tassel_mat is None:
        tassel_mat = MAT_GOLD_ZARI

    def sculpt_blouse(x, y, z, ca, sa):
        if sa < -0.08:
            for sx in (1.0, -1.0):
                dx = (x - sx * 0.064) / 0.067
                dz = (z - 1.195) / 0.070
                d2 = dx * dx + dz * dz
                if d2 < 1.0:
                    y -= ((1.0 - d2) ** 1.85) * 0.041
        if z > 1.258:
            t_top = smoothstep(1.258, 1.352, z)
            if sa > 0.20 and abs(x) < 0.098:
                if v_back:
                    # Sharp contemporary deep V-back neckline (Design 05)
                    w_b = max(0.0, 1.0 - abs(x) / 0.096) * smoothstep(0.20, 0.68, sa)
                else:
                    w_b = smoothstep(0.098, 0.012, abs(x)) * smoothstep(0.20, 0.70, sa)
                z -= back_dip * w_b * t_top
            elif sa < -0.20 and abs(x) < 0.092:
                w_f = smoothstep(0.092, 0.012, abs(x)) * smoothstep(-0.20, -0.70, sa)
                z -= front_dip * w_f * t_top
        return (x, y, z)

    blouse_sec = [
        (hem_z,         0.0, -0.005, 0.129, 0.089, 0.003, 0.008),
        (hem_z + 0.048, 0.0, -0.005, 0.138, 0.096, 0.004, 0.011),
        (1.195,         0.0, -0.007, 0.150, 0.104, 0.004, 0.014),
        (1.268,         0.0, -0.004, 0.154, 0.095, 0.004, 0.010),
        (1.324,         0.0, -0.001, 0.148, 0.079, 0.003, 0.005),
        (1.350,         0.0,  0.001, 0.120, 0.066, 0.003, 0.003),
    ]
    body = create_loft_mesh(f"{name}_blouse", blouse_sec, blouse_mat, segs=56, subdiv=1, sculpt_fn=sculpt_blouse)
    assign_weights(body, torso_weights)
    parts.append(body)

    if gold_neck_piping:
        neck_sec = [
            (1.342, 0.0, 0.000, 0.124, 0.069, 0.004, 0.004),
            (1.352, 0.0, 0.001, 0.120, 0.067, 0.004, 0.004),
        ]
        ntrim = create_loft_mesh(f"{name}_neck_trim", neck_sec, trim_mat, segs=56, subdiv=0, sculpt_fn=sculpt_blouse)
        assign_weights(ntrim, torso_weights)
        parts.append(ntrim)

    # Sleeves (elbow-length with wide gold zari border OR sleeveless modern cut)
    if sleeve_style == "elbow_zari":
        for sx, sname in ((1.0, "L"), (-1.0, "R")):
            aw = arm_weights(sname)
            sl_pts = [
                ((sx * 0.128, 0.000, 1.328), 0.054, 0.056),
                ((sx * 0.158, 0.001, 1.304), 0.052, 0.054),
                ((sx * 0.176, 0.002, 1.246), 0.047, 0.048),
                ((sx * 0.188, 0.003, 1.190), 0.045, 0.046),
            ]
            sl_obj = create_tube_along_points(f"{name}_sleeve_{sname}", sl_pts, blouse_mat, segs=22, subdiv=1)
            assign_weights(sl_obj, aw)
            parts.append(sl_obj)

            cuff_pts = [
                ((sx * 0.186, 0.003, 1.198), 0.047, 0.048),
                ((sx * 0.194, 0.003, 1.162), 0.045, 0.046),
            ]
            cuff = create_tube_along_points(f"{name}_cuff_{sname}", cuff_pts, trim_mat, segs=22, subdiv=0)
            assign_weights(cuff, aw)
            parts.append(cuff)

    # Back tie-strings (dori) & tassels
    if has_back_dori:
        dori_z = 1.294 if not v_back else 1.298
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

        tassel_specs = [(-0.011, 0.082), (0.011, 0.098)]
        if bridal_double_tassel:
            tassel_specs = [(-0.014, 0.075), (0.014, 0.092), (-0.008, 0.132), (0.008, 0.152)]
        for ti, (tx, clen) in enumerate(tassel_specs):
            tas = create_tassel_bell(
                f"{name}_dori_tassel_{ti}", (tx, dori_y + 0.008, dori_z), 0.022, 0.0095, tassel_mat, cord_len=clen
            )
            assign_weights(tas, torso_weights)
            parts.append(tas)

    return parts


def build_waistband(name, mat, z_center=1.006, half_h=0.011, radius_pad=0.004):
    sec = [
        (z_center - half_h, 0.0, -0.004, 0.130 + radius_pad, 0.090 + radius_pad, 0.006, 0.007),
        (z_center,          0.0, -0.004, 0.132 + radius_pad, 0.092 + radius_pad, 0.006, 0.007),
        (z_center + half_h, 0.0, -0.004, 0.129 + radius_pad, 0.089 + radius_pad, 0.005, 0.007),
    ]
    wb = create_loft_mesh(f"{name}_waistband", sec, mat, segs=56, subdiv=0)
    assign_weights(wb, torso_weights)
    return wb


def make_langa_sections(z_waist=1.006, z_hem=0.046, hem_rx=0.318, hem_ry=0.260):
    """Full-length half-saree langa/pavada skirt profile with generous flare & leg clearance."""
    return [
        (z_hem,   0.0,  0.004, hem_rx,        hem_ry,        0.036, 0.024),
        (0.150,   0.0,  0.004, hem_rx * 0.94, hem_ry * 0.93, 0.034, 0.022),
        (0.280,   0.0,  0.004, hem_rx * 0.86, hem_ry * 0.84, 0.032, 0.020),
        (0.430,   0.0,  0.005, hem_rx * 0.78, hem_ry * 0.74, 0.030, 0.018),
        (0.580,   0.0,  0.005, hem_rx * 0.70, hem_ry * 0.64, 0.028, 0.016),
        (0.720,   0.0,  0.005, hem_rx * 0.63, hem_ry * 0.56, 0.028, 0.014),
        (0.845,   0.0,  0.004, 0.180,         0.128,         0.026, 0.011),
        (0.935,   0.0,  0.001, 0.152,         0.106,         0.015, 0.009),
        (z_waist, 0.0, -0.004, 0.130,         0.091,         0.005, 0.007),
    ]


def build_halfsaree_voni(
    name,
    voni_mat,
    tassel_mat=None,
    voni_width=0.088,
    back_tail_end_z=0.36,
    pleat_amp=0.0046,
    pleat_count=4,
    ruffle_edge=0.0,
    trail_strength=0.86,
    add_end_tassels=True,
    hip_wrap_width=0.082,
):
    """
    Authentic South Indian Half-Saree / Langa Voni 2-piece coordinated drape:
    1) Main shoulder-to-waist diagonal drape: sweeps from Sishna's right hip (-x) diagonally
       up across her front chest to her left shoulder (+x), wraps cleanly over the left shoulder,
       and cascades down her left back to knee/calf level (driven by Pallu_Trail spring bone).
    2) Back-hip diagonal waist wrap: tucks at left waist (+x), sweeps diagonally across the back
       hips down to the right hip (-x) and wraps into the front right hip so Front, Back, and Side
       views match the authentic traditional Langa Voni wrap in the Batch 05 reference collage!
    """
    parts = []
    pw = voni_width

    # 1. Main diagonal front -> left shoulder -> back hanging tail
    main_ctrl = [
        # Start neatly tucked at right-lower hip (-x) with clearance over langa skirt
        ((-0.188, -0.020, 0.805), pw * 1.18, (-0.88, -0.45, 0.00), 0.014),
        ((-0.154, -0.086, 0.905), pw * 1.24, (-0.64, -0.76, 0.00), 0.016),
        ((-0.096, -0.122, 1.018), pw * 1.28, (-0.36, -0.93, 0.02), 0.018),
        ((-0.024, -0.148, 1.132), pw * 1.32, (-0.12, -0.99, 0.05), 0.018),
        (( 0.046, -0.156, 1.222), pw * 1.18, ( 0.18, -0.97, 0.14), 0.017),
        (( 0.092, -0.098, 1.316), pw * 0.92, ( 0.40, -0.66, 0.63), 0.014),
        # Over left shoulder peak (+x)
        (( 0.104,  0.004, 1.360), pw * 0.84, ( 0.28,  0.06, 0.95), 0.011),
        # Down left back (with generous clearance behind back & skirt!)
        (( 0.106,  0.096, 1.268), pw * 0.96, ( 0.26,  0.94, 0.18), 0.012),
        (( 0.104,  0.132, 1.075), pw * 1.06, ( 0.22,  0.97, 0.00), 0.013),
        (( 0.102,  0.168, 0.845), pw * 1.14, ( 0.18,  0.98, 0.00), 0.014),
        (( 0.100,  0.208, 0.605), pw * 1.22, ( 0.14,  0.99, -0.02), 0.015),
        (( 0.098,  0.242, back_tail_end_z), pw * 1.28, ( 0.12,  0.99, -0.04), 0.015),
    ]
    main_voni = create_draped_voni_ribbon(
        f"{name}_voni_main",
        main_ctrl,
        voni_mat,
        across=21 if ruffle_edge > 0.0 else 19,
        thickness=0.0022 if ruffle_edge > 0.0 else 0.0026,
        pleat_amp=pleat_amp,
        pleat_count=pleat_count,
        ruffle_edge=ruffle_edge,
        steps_per_seg=3,
        subdiv=1,
    )
    assign_weights(main_voni, lambda co: voni_shoulder_weights(co, trail_strength))
    parts.append(main_voni)

    # 2. Diagonal back-hip wrap (from left waist +x across lower back/hips down to right hip -x)
    # Follows the outer contour of the langa skirt cleanly with +1.6cm clearance so it never clips!
    hw = hip_wrap_width
    wrap_ctrl = [
        (( 0.138,  0.036, 0.992), hw * 0.78, ( 0.90,  0.42, 0.06), 0.008),
        (( 0.092,  0.124, 0.958), hw * 0.98, ( 0.42,  0.90, 0.04), 0.010),
        (( 0.000,  0.156, 0.905), hw * 1.16, ( 0.00,  1.00, 0.02), 0.012),
        ((-0.108,  0.144, 0.835), hw * 1.22, (-0.52,  0.85, 0.00), 0.012),
        ((-0.188,  0.072, 0.778), hw * 1.18, (-0.90,  0.42, 0.00), 0.012),
        ((-0.194, -0.018, 0.798), hw * 1.06, (-0.96, -0.26, 0.00), 0.010),
    ]
    wrap_voni = create_draped_voni_ribbon(
        f"{name}_voni_hipwrap",
        wrap_ctrl,
        voni_mat,
        across=15,
        thickness=0.0022,
        pleat_amp=pleat_amp * 0.65,
        pleat_count=3,
        ruffle_edge=ruffle_edge * 0.55,
        steps_per_seg=3,
        subdiv=1,
    )
    assign_weights(wrap_voni, lambda co: langa_skirt_weights(co, 0.36))
    parts.append(wrap_voni)

    # Optional delicate gold/matching knotted tassels at bottom of hanging back voni tail
    if add_end_tassels and tassel_mat is not None:
        end_pt, end_hw, _, _ = main_ctrl[-1]
        n_t = 7
        for ti in range(n_t):
            frac = -0.82 + 1.64 * (ti / max(1, n_t - 1))
            tx = end_pt[0] + frac * end_hw * 0.85
            ty = end_pt[1] + 0.004
            tz = end_pt[2]
            t_pts = [
                ((tx, ty, tz + 0.004), 0.0026, 0.0026),
                ((tx, ty + 0.003, tz - 0.015), 0.0022, 0.0022),
                ((tx, ty + 0.006, tz - 0.032), 0.0034, 0.0034),
            ]
            tobj = create_tube_along_points(f"{name}_vtassel_{ti}", t_pts, tassel_mat, segs=6, cap_end=True, subdiv=0)
            assign_weights(tobj, lambda co: voni_shoulder_weights(co, trail_strength))
            parts.append(tobj)

    return parts


# ============================================================
# 4. SIX UNIQUE BATCH 05 HALF-SAREE & LANGA VONI DESIGNS
# ============================================================

# ------------------------------------------------------------
# DESIGN 01: TRADITIONAL SOUTH INDIAN HALF SAREE
# ------------------------------------------------------------
def build_design_01_traditional():
    name = "halfsaree_01_traditional"
    parts = []
    # Forest-green elbow-sleeve blouse with wide gold zari cuffs & back dori
    parts.extend(build_halfsaree_blouse(
        name, MAT_01_BLOUSE, trim_mat=MAT_GOLD_ZARI, hem_z=1.064,
        front_dip=0.088, back_dip=0.140, sleeve_style="elbow_zari",
        has_back_dori=True, dori_mat=MAT_01_BLOUSE, tassel_mat=MAT_TASSEL_GREEN,
    ))
    parts.append(build_waistband(name, MAT_01_LANGA, z_center=1.006, half_h=0.011))

    # Cream/ivory pleated langa with wide maroon-and-gold woven zari border
    skirt_sec = make_langa_sections(z_waist=1.006, z_hem=0.046, hem_rx=0.318, hem_ry=0.258)

    def sculpt_gathers(x, y, z, ca, sa):
        t_hem = smoothstep(0.99, 0.046, z)
        ang = math.atan2(y, x)
        g = (
            math.sin(ang * 20.0 + 0.2) * 0.022
            + math.sin(ang * 32.0 - 0.5) * 0.010
            + math.cos(ang * 8.0 + z * 1.4) * 0.008
        ) * (0.18 + 0.82 * (t_hem ** 0.84))
        return (x * (1.0 + g), y * (1.0 + g), z)

    skirt = create_loft_mesh(f"{name}_langa", skirt_sec, MAT_01_LANGA, segs=96, subdiv=1, sculpt_fn=sculpt_gathers)
    assign_weights(skirt, lambda co: langa_skirt_weights(co, 0.46))
    parts.append(skirt)

    # Sheer maroon/burgundy voni with gold zari border
    parts.extend(build_halfsaree_voni(
        name, MAT_01_VONI, tassel_mat=MAT_GOLD_ZARI,
        voni_width=0.088, back_tail_end_z=0.36, pleat_amp=0.0044, pleat_count=4,
        trail_strength=0.90, add_end_tassels=True, hip_wrap_width=0.086,
    ))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 02: KERALA-INSPIRED HALF SAREE
# ------------------------------------------------------------
def build_design_02_kerala():
    name = "halfsaree_02_kerala"
    parts = []
    # Forest-green elbow-sleeve blouse with gold zari cuffs & back dori
    parts.extend(build_halfsaree_blouse(
        name, MAT_02_BLOUSE, trim_mat=MAT_GOLD_ZARI, hem_z=1.064,
        front_dip=0.088, back_dip=0.142, sleeve_style="elbow_zari",
        has_back_dori=True, dori_mat=MAT_02_BLOUSE, tassel_mat=MAT_TASSEL_GREEN,
    ))
    parts.append(build_waistband(name, MAT_GOLD_ZARI, z_center=1.006, half_h=0.010))

    # Cream/ivory kasavu langa with subtle gold buttis & wide green-and-gold temple/peacock border
    skirt_sec = make_langa_sections(z_waist=1.006, z_hem=0.046, hem_rx=0.320, hem_ry=0.262)

    def sculpt_kasavu(x, y, z, ca, sa):
        t_hem = smoothstep(0.99, 0.046, z)
        ang = math.atan2(y, x)
        g = (
            math.sin(ang * 16.0 + 0.4) * 0.021
            + math.sin(ang * 26.0 - 0.6) * 0.010
            + math.cos(ang * 7.0 + z * 1.2) * 0.009
        ) * (0.18 + 0.82 * (t_hem ** 0.85))
        return (x * (1.0 + g), y * (1.0 + g), z)

    skirt = create_loft_mesh(f"{name}_langa", skirt_sec, MAT_02_LANGA, segs=92, subdiv=1, sculpt_fn=sculpt_kasavu)
    assign_weights(skirt, lambda co: langa_skirt_weights(co, 0.45))
    parts.append(skirt)

    # Cream/ivory kasavu voni with metallic gold zari border
    parts.extend(build_halfsaree_voni(
        name, MAT_02_VONI, tassel_mat=MAT_GOLD_ZARI,
        voni_width=0.090, back_tail_end_z=0.34, pleat_amp=0.0046, pleat_count=4,
        trail_strength=0.84, add_end_tassels=True, hip_wrap_width=0.088,
    ))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 03: PATTU PAVADA WITH VONI DRAPE (+ GOLD KAMARBANDH!)
# ------------------------------------------------------------
def build_design_03_pattu_pavada():
    name = "halfsaree_03_pattu_pavada"
    parts = []
    # Magenta/rani-pink silk blouse with gold zari borders & back dori with teal-gold tassels
    parts.extend(build_halfsaree_blouse(
        name, MAT_03_BLOUSE, trim_mat=MAT_GOLD_ZARI, hem_z=1.066,
        front_dip=0.088, back_dip=0.144, sleeve_style="elbow_zari",
        gold_neck_piping=True, has_back_dori=True, dori_mat=MAT_03_BLOUSE, tassel_mat=MAT_TASSEL_TEAL,
    ))
    parts.append(build_waistband(name, MAT_03_BLOUSE, z_center=1.006, half_h=0.011))

    # Rich teal-blue pattu pavada with gold woven butti motifs & wide magenta-and-gold korvai border
    skirt_sec = make_langa_sections(z_waist=1.006, z_hem=0.044, hem_rx=0.336, hem_ry=0.274)

    def sculpt_pattu(x, y, z, ca, sa):
        t_hem = smoothstep(0.99, 0.044, z)
        ang = math.atan2(y, x)
        # Deeper structured Kanchipuram silk box-pleats
        g = (
            math.sin(ang * 14.0 + 0.1) * 0.028
            + math.sin(ang * 28.0) * 0.011
            + math.cos(ang * 6.0) * 0.009
        ) * (0.16 + 0.84 * (t_hem ** 0.88))
        return (x * (1.0 + g), y * (1.0 + g), z)

    skirt = create_loft_mesh(f"{name}_langa", skirt_sec, MAT_03_LANGA, segs=96, subdiv=1, sculpt_fn=sculpt_pattu)
    assign_weights(skirt, lambda co: langa_skirt_weights(co, 0.39))
    parts.append(skirt)

    # Magenta-pink silk voni with gold zari border
    parts.extend(build_halfsaree_voni(
        name, MAT_03_VONI, tassel_mat=MAT_GOLD_ZARI,
        voni_width=0.088, back_tail_end_z=0.35, pleat_amp=0.0048, pleat_count=5,
        trail_strength=0.80, add_end_tassels=True, hip_wrap_width=0.084,
    ))

    # Signature thin sculpted 3D gold waist belt (kamarbandh) cinching the voni over the waist!
    kb_sec = [
        (0.994, 0.0, -0.004, 0.142, 0.102, 0.012, 0.022),
        (1.004, 0.0, -0.004, 0.145, 0.104, 0.013, 0.024),
        (1.014, 0.0, -0.004, 0.142, 0.102, 0.012, 0.022),
    ]
    kb = create_loft_mesh(f"{name}_kamarbandh", kb_sec, MAT_KAMARBANDH, segs=64, subdiv=0)
    assign_weights(kb, torso_weights)
    parts.append(kb)

    # Delicate gold drop beads along front of kamarbandh
    for bi in range(-5, 6):
        ang = -math.pi * 0.5 + bi * 0.22
        bx = math.cos(ang) * 0.146
        by = math.sin(ang) * 0.124 - 0.004
        bead = create_sphere_bead(f"{name}_kb_bead_{bi}", (bx, by, 0.990), 0.0042, MAT_KAMARBANDH, segs=8, rings_n=5)
        assign_weights(bead, torso_weights)
        parts.append(bead)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 04: PLEATED HALF SAREE WITH STRUCTURED DUPATTA
# ------------------------------------------------------------
def build_design_04_pleated():
    name = "halfsaree_04_pleated"
    parts = []
    # Lavender/violet silk elbow-sleeve blouse with gold zari borders & back dori
    parts.extend(build_halfsaree_blouse(
        name, MAT_04_BLOUSE, trim_mat=MAT_GOLD_ZARI, hem_z=1.066,
        front_dip=0.088, back_dip=0.140, sleeve_style="elbow_zari",
        gold_neck_piping=True, has_back_dori=True, dori_mat=MAT_04_BLOUSE, tassel_mat=MAT_TASSEL_LAV,
    ))
    parts.append(build_waistband(name, MAT_04_BLOUSE, z_center=1.006, half_h=0.012))

    # Sharply knife-pleated lavender/violet silk langa with wide gold zari hem border
    skirt_sec = make_langa_sections(z_waist=1.006, z_hem=0.046, hem_rx=0.326, hem_ry=0.268)
    N_PLEATS = 32

    def sculpt_knife_pleats(x, y, z, ca, sa):
        t_hem = smoothstep(1.006, 0.046, z)
        ang = math.atan2(y, x)
        ph = ang * N_PLEATS
        knife = math.sin(ph) + 0.36 * math.sin(2.0 * ph) + 0.14 * math.sin(3.0 * ph)
        amp = 0.016 + 0.025 * (t_hem ** 0.72)
        s = 1.0 + knife * amp
        return (x * s, y * s, z)

    # subdiv=0 with 160 radial segments preserves razor-crisp knife pleats!
    skirt = create_loft_mesh(f"{name}_pleated_langa", skirt_sec, MAT_04_LANGA, segs=160, subdiv=0, sculpt_fn=sculpt_knife_pleats)
    assign_weights(skirt, lambda co: langa_skirt_weights(co, 0.42))
    parts.append(skirt)

    # Structured lavender/violet silk dupatta neatly pleated over left shoulder
    parts.extend(build_halfsaree_voni(
        name, MAT_04_VONI, tassel_mat=MAT_GOLD_ZARI,
        voni_width=0.084, back_tail_end_z=0.34, pleat_amp=0.0052, pleat_count=5,
        trail_strength=0.78, add_end_tassels=True, hip_wrap_width=0.080,
    ))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 05: CONTEMPORARY HALF SAREE WITH MODERN BLOUSE (RUFFLE VONI!)
# ------------------------------------------------------------
def build_design_05_contemporary():
    name = "halfsaree_05_contemporary"
    parts = []
    # Sleeveless champagne-blush embroidered/beaded modern blouse with deep V-back tie-strings!
    parts.extend(build_halfsaree_blouse(
        name, MAT_05_BLOUSE, trim_mat=MAT_GOLD_ZARI, hem_z=1.068,
        front_dip=0.094, back_dip=0.168, v_back=True, sleeve_style="sleeveless",
        gold_neck_piping=False, has_back_dori=True, dori_mat=MAT_TASSEL_BLUSH, tassel_mat=MAT_TASSEL_BLUSH,
    ))
    parts.append(build_waistband(name, MAT_05_VONI, z_center=1.006, half_h=0.011))

    # Blush-pink floral-printed flared langa
    skirt_sec = make_langa_sections(z_waist=1.006, z_hem=0.044, hem_rx=0.340, hem_ry=0.278)

    def sculpt_floral_flare(x, y, z, ca, sa):
        t_hem = smoothstep(0.99, 0.044, z)
        ang = math.atan2(y, x)
        g = (
            math.sin(ang * 12.0 + 0.5) * 0.026
            + math.sin(ang * 20.0 - 0.3) * 0.012
            + math.cos(ang * 5.0 + z * 1.4) * 0.010
        ) * (0.16 + 0.84 * (t_hem ** 0.80))
        return (x * (1.0 + g), y * (1.0 + g), z)

    skirt = create_loft_mesh(f"{name}_floral_langa", skirt_sec, MAT_05_LANGA, segs=96, subdiv=1, sculpt_fn=sculpt_floral_flare)
    assign_weights(skirt, lambda co: langa_skirt_weights(co, 0.50))
    parts.append(skirt)

    # Ruffled/layered blush-pink chiffon voni with cascading 3D ruffle edges!
    parts.extend(build_halfsaree_voni(
        name, MAT_05_VONI, tassel_mat=None,
        voni_width=0.096, back_tail_end_z=0.14, pleat_amp=0.0056, pleat_count=3,
        ruffle_edge=0.020, trail_strength=0.94, add_end_tassels=False, hip_wrap_width=0.088,
    ))

    # Secondary cascading outer chiffon ruffle flounce along the front chest & back cascade (signature look of Design 05!)
    flounce_ctrl = [
        ((-0.140, -0.098, 0.930), 0.048, (-0.56, -0.82, 0.02), 0.008),
        ((-0.056, -0.150, 1.065), 0.056, (-0.22, -0.97, 0.06), 0.010),
        (( 0.028, -0.168, 1.195), 0.058, ( 0.14, -0.98, 0.14), 0.010),
        (( 0.088, -0.106, 1.318), 0.052, ( 0.42, -0.66, 0.62), 0.008),
        (( 0.106,  0.006, 1.366), 0.048, ( 0.30,  0.06, 0.95), 0.008),
        (( 0.112,  0.108, 1.255), 0.068, ( 0.28,  0.94, 0.16), 0.010),
        (( 0.114,  0.156, 0.960), 0.092, ( 0.20,  0.98, 0.00), 0.012),
        (( 0.112,  0.206, 0.640), 0.108, ( 0.16,  0.99, -0.02), 0.012),
        (( 0.108,  0.252, 0.260), 0.122, ( 0.12,  0.99, -0.04), 0.012),
    ]
    flounce = create_draped_voni_ribbon(
        f"{name}_ruffle_flounce", flounce_ctrl, MAT_05_VONI,
        across=17, thickness=0.0018, pleat_amp=0.0040, pleat_count=2,
        ruffle_edge=0.024, steps_per_seg=3, subdiv=1,
    )
    assign_weights(flounce, lambda co: voni_shoulder_weights(co, 0.95))
    parts.append(flounce)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 06: BRIDAL-STYLE HALF SAREE
# ------------------------------------------------------------
def build_design_06_bridal():
    name = "halfsaree_06_bridal"
    parts = []
    # Deep crimson-red heavily embroidered bridal elbow-sleeve blouse with ornate bridal dori & tiered tassels
    parts.extend(build_halfsaree_blouse(
        name, MAT_06_BLOUSE, trim_mat=MAT_GOLD_ZARI, hem_z=1.066,
        front_dip=0.088, back_dip=0.146, sleeve_style="elbow_zari",
        gold_neck_piping=True, has_back_dori=True, dori_mat=MAT_GOLD_ZARI,
        tassel_mat=MAT_TASSEL_CRIMSON, bridal_double_tassel=True,
    ))
    parts.append(build_waistband(name, MAT_GOLD_ZARI, z_center=1.006, half_h=0.012, radius_pad=0.005))

    # Champagne-gold brocade/embroidered bridal langa with wide crimson-and-gold scalloped bridal border
    skirt_sec = make_langa_sections(z_waist=1.006, z_hem=0.042, hem_rx=0.344, hem_ry=0.280)

    def sculpt_bridal_langa(x, y, z, ca, sa):
        t_hem = smoothstep(0.99, 0.042, z)
        ang = math.atan2(y, x)
        # Regal voluminous bridal brocade box-gathers
        g = (
            math.sin(ang * 14.0 + 0.25) * 0.028
            + math.sin(ang * 28.0 - 0.2) * 0.011
            + math.cos(ang * 7.0) * 0.010
        ) * (0.16 + 0.84 * (t_hem ** 0.90))
        return (x * (1.0 + g), y * (1.0 + g), z)

    skirt = create_loft_mesh(f"{name}_bridal_langa", skirt_sec, MAT_06_LANGA, segs=96, subdiv=1, sculpt_fn=sculpt_bridal_langa)
    assign_weights(skirt, lambda co: langa_skirt_weights(co, 0.36))
    parts.append(skirt)

    # Deep crimson-red embroidered bridal voni with wide gold zari border
    parts.extend(build_halfsaree_voni(
        name, MAT_06_VONI, tassel_mat=MAT_GOLD_ZARI,
        voni_width=0.092, back_tail_end_z=0.33, pleat_amp=0.0048, pleat_count=5,
        trail_strength=0.76, add_end_tassels=True, hip_wrap_width=0.088,
    ))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# Build all 6 unique Batch 05 outfits!
outfit_01 = build_design_01_traditional()
outfit_02 = build_design_02_kerala()
outfit_03 = build_design_03_pattu_pavada()
outfit_04 = build_design_04_pleated()
outfit_05 = build_design_05_contemporary()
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
print(f"Exported Batch 05 Half Sarees & Langa Voni GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 5. RENDER BALANCED STUDIO 3D THUMBNAILS (3x2 ATLAS)
# ============================================================
OUTFIT_NAMES = [
    "halfsaree_01_traditional",
    "halfsaree_02_kerala",
    "halfsaree_03_pattu_pavada",
    "halfsaree_04_pleated",
    "halfsaree_05_contemporary",
    "halfsaree_06_bridal",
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

world = bpy.data.worlds.new("HalfSareeThumbWorld")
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
cam_o.location = Vector((0.32, -2.85, 0.96))
look_dir = Vector((0.0, 0.0, 0.86)) - cam_o.location
cam_o.rotation_euler = look_dir.to_track_quat('-Z', 'Y').to_euler()

bpy.ops.import_scene.gltf(filepath=SISHNA_GLB)
keep_sishna = {
    "sishna_body", "sishna_eyes", "sishna_eyelashes", "sishna_eyelid_L", "sishna_eyelid_R",
    "hair_long_black", "shoes_gold_juttis",
}
for o in list(bpy.data.objects):
    if o.type == 'MESH':
        is_keep = any(o.name == k or o.name.startswith(k + ".") for k in keep_sishna)
        o.hide_render = not is_keep
        o.hide_viewport = not is_keep

bpy.ops.import_scene.gltf(filepath=OUT_GLB)
outfit_objs = {}
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.name.startswith("halfsaree_"):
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
print(f"Saved Batch 05 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")
