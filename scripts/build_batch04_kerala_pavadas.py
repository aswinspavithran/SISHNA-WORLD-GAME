"""
Build Batch 04 — Kerala Traditional Skirts & Pavadas (6 distinct, wearable, fully rigged 3D outfits)
into assets/models/clothing/batch04_kerala_pavadas.glb, using Sishna's exact 33-bone SishnaRig
armature and body measurements so every outfit fits Sishna with zero clipping and deforms naturally
with tailored cloth physics across Idle, Walk, Turn, Dance, Wave, and Sit.

Six Unique Designs (matching Batch 04 reference collage):
1. Traditional Kerala Pavada and Blouse — Deep forest green puff-sleeve blouse with gold sleeve trim
   + cream/off-white gathered full-length pavada skirt with wide gold kasavu hem border.
2. White-and-Gold Festive Pavada — Cream/ivory puff-sleeve blouse with gold trim + cream/ivory pavada
   skirt with scattered gold butti motifs and ornate multi-band gold kasavu/brocade border.
3. Full-Length Traditional Silk Pavada — Rich crimson/maroon brocade silk blouse with wide gold zari
   sleeve borders + matching crimson/maroon voluminous silk pavada with woven gold motifs, front accent
   band, and wide ornate gold zari hem border.
4. Traditional Pleated Pavada — Deep wine/maroon silk blouse with wide gold zari sleeve cuffs +
   cream/ivory sharply knife-pleated full-length pavada skirt with wide gold kasavu hem border.
5. Layered Kerala Traditional Skirt — Deep forest green blouse with 3D flutter/ruffle sleeves edged
   in gold + multi-tiered overlapping cream-and-gold kasavu skirt with non-intersecting 3D tiers.
6. Traditional Embroidered Pavada Set — Dusty rose/pink embroidered blouse with deep U-back tie-up
   dori & tassels + cream pavada skirt with colourful traditional floral & ceremonial elephant
   embroidery along the lower border and a 3D gold waist tassel (latkan).

Also renders a 3x2 studio thumbnail atlas of Sishna wearing each of the 6 actual 3D outfits
to assets/ui/pavada_batch04_thumbs.png.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch04_pavada_tex"
TMP_THUMBS = "/tmp/batch04_pavada_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch04_kerala_pavadas.glb"
OUT_ATLAS = "/workspace/assets/ui/pavada_batch04_thumbs.png"
SISHNA_GLB = "/workspace/assets/models/sishna.glb"

os.makedirs(TMP_TEX, exist_ok=True)
os.makedirs(TMP_THUMBS, exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(OUT_ATLAS), exist_ok=True)


# ============================================================
# 0. HIGH-RES PROCEDURAL KERALA COTTON, SILK, KASAVU & EMBROIDERY PBR GENERATORS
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


def make_handloom_weave(h, w, freq=2.6, slub=0.18, seed=401):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    warp = np.sin(xx * freq) * 0.5 + 0.5
    weft = np.sin(yy * (freq * 1.04)) * 0.5 + 0.5
    slub_y = value_noise_2d(h, w, 180, 16, seed=seed)
    slub_x = value_noise_2d(h, w, 16, 180, seed=seed + 1)
    fine = value_noise_2d(h, w, 120, 120, seed=seed + 2)
    return np.clip(warp * 0.26 + weft * 0.26 + (slub_y * 0.5 + slub_x * 0.5) * (0.28 + slub * 0.45) + fine * 0.16, 0.0, 1.0)


def draw_gold_butti(draw, md, cx, cy, scale=1.0, gold_rgb=(210, 166, 56), hi_rgb=(248, 222, 130), metal_val=225):
    """Traditional woven South Indian teardrop/paisley gold zari butti motif."""
    r = max(4, int(11 * scale))
    pts = [
        (cx, cy - int(r * 1.35)),
        (cx + int(r * 0.78), cy - int(r * 0.15)),
        (cx + int(r * 0.55), cy + int(r * 0.92)),
        (cx, cy + int(r * 1.15)),
        (cx - int(r * 0.55), cy + int(r * 0.92)),
        (cx - int(r * 0.78), cy - int(r * 0.15)),
    ]
    draw.polygon(pts, fill=(*gold_rgb, 242), outline=(*hi_rgb, 255))
    if md:
        md.polygon(pts, fill=metal_val)
    ir = max(2, int(r * 0.36))
    draw.ellipse([cx - ir, cy - ir, cx + ir, cy + ir], fill=(*hi_rgb, 255))
    if md:
        md.ellipse([cx - ir, cy - ir, cx + ir, cy + ir], fill=245)


def draw_kasavu_band(draw, md, W, y0, y1, gold_rgb=(196, 152, 46), hi_rgb=(242, 212, 118), dark_rgb=(146, 108, 24), ornate=False):
    """Woven metallic gold kasavu border with fine thread lines & optional brocade diamonds."""
    h = max(6, y1 - y0)
    draw.rectangle([0, y0, W, y1], fill=(*gold_rgb, 255))
    if md:
        md.rectangle([0, y0, W, y1], fill=226)
    # Fine woven horizontal warp striations so gold looks like woven zari threads, never flat paint!
    for y in range(y0, y1, 3):
        c = hi_rgb if ((y - y0) % 6 == 0) else dark_rgb
        draw.line([(0, y), (W, y)], fill=(*c, 130), width=1)
    # Crisp selvedge edges
    draw.rectangle([0, y0, W, y0 + max(2, int(h * 0.08))], fill=(*hi_rgb, 248))
    draw.rectangle([0, y1 - max(2, int(h * 0.08)), W, y1], fill=(*dark_rgb, 248))
    if ornate and h >= 26:
        mid_y = (y0 + y1) // 2
        dh = int(h * 0.28)
        step = max(24, int(h * 0.55))
        for x in range(step // 2, W, step):
            pts = [(x, mid_y - dh), (x + step // 3, mid_y), (x, mid_y + dh), (x - step // 3, mid_y)]
            draw.polygon(pts, outline=(*hi_rgb, 235), width=2)
            draw.ellipse([x - 3, mid_y - 3, x + 3, mid_y + 3], fill=(*hi_rgb, 250))
            if md:
                md.polygon(pts, fill=242)


def draw_embroidered_elephant(draw, md, cx, cy, scale=1.0):
    """Traditional Kerala ceremonial embroidered elephant motif (sage-forest green body, coral & gold caparison)."""
    s = scale
    # Body oval
    bx0, by0 = int(cx - 20 * s), int(cy - 13 * s)
    bx1, by1 = int(cx + 16 * s), int(cy + 12 * s)
    draw.ellipse([bx0, by0, bx1, by1], fill=(64, 96, 72, 252), outline=(218, 178, 72, 255), width=max(1, int(2 * s)))
    # Head + trunk on right
    hx0, hy0 = int(cx + 8 * s), int(cy - 16 * s)
    hx1, hy1 = int(cx + 26 * s), int(cy + 4 * s)
    draw.ellipse([hx0, hy0, hx1, hy1], fill=(68, 102, 76, 252), outline=(218, 178, 72, 255), width=max(1, int(1.5 * s)))
    # Curled trunk
    trunk = [
        (int(cx + 23 * s), int(cy - 4 * s)),
        (int(cx + 29 * s), int(cy + 8 * s)),
        (int(cx + 26 * s), int(cy + 18 * s)),
        (int(cx + 21 * s), int(cy + 16 * s)),
    ]
    draw.line(trunk, fill=(64, 96, 72, 255), width=max(3, int(5 * s)))
    # Legs (4 sturdy pillars)
    for lx in (-13, -5, 4, 11):
        draw.rectangle(
            [int(cx + (lx - 2.5) * s), int(cy + 8 * s), int(cx + (lx + 2.5) * s), int(cy + 22 * s)],
            fill=(56, 86, 64, 255),
        )
    # Festive coral-pink & gold ceremonial saddle blanket (Nettipattam / caparison)
    draw.rectangle(
        [int(cx - 10 * s), int(cy - 12 * s), int(cx + 9 * s), int(cy + 3 * s)],
        fill=(216, 112, 118, 252), outline=(238, 198, 92, 255), width=max(1, int(2 * s)),
    )
    # Gold forehead ornament
    draw.polygon(
        [(int(cx + 18 * s), int(cy - 13 * s)), (int(cx + 24 * s), int(cy - 7 * s)), (int(cx + 19 * s), int(cy - 2 * s))],
        fill=(238, 198, 86, 255),
    )
    if md:
        md.rectangle([int(cx - 10 * s), int(cy - 12 * s), int(cx + 9 * s), int(cy + 3 * s)], fill=150)
        md.ellipse([int(cx + 16 * s), int(cy - 14 * s), int(cx + 25 * s), int(cy - 2 * s)], fill=220)


def draw_embroidered_floral_vine(draw, md, cx, cy, height=130, scale=1.0):
    """Colourful traditional coral-pink, dusty-rose, gold & sage-green embroidered floral stem."""
    s = scale
    # Curving sage-green stem
    pts = [
        (cx, cy),
        (cx - int(8 * s), cy - int(height * 0.35)),
        (cx + int(6 * s), cy - int(height * 0.70)),
        (cx, cy - height),
    ]
    draw.line(pts, fill=(84, 118, 78, 245), width=max(2, int(3.2 * s)))
    # Leaves along stem
    for frac, side in ((0.28, -1), (0.50, 1), (0.72, -1), (0.85, 1)):
        ly = cy - int(height * frac)
        lx = cx + side * int(14 * s)
        draw.ellipse([lx - int(9 * s), ly - int(4 * s), lx + int(9 * s), ly + int(4 * s)], fill=(96, 134, 86, 245))
    # Main coral-rose embroidered lotus blossom at top
    fx, fy = cx, cy - height
    for k in range(7):
        ang = k * (math.pi * 2.0 / 7.0)
        px = fx + math.cos(ang) * 14 * s
        py = fy + math.sin(ang) * 14 * s
        pr = max(4, int(7.5 * s))
        draw.ellipse([px - pr, py - pr, px + pr, py + pr], fill=(216, 114, 122, 250), outline=(244, 210, 152, 255), width=1)
    cr = max(3, int(6 * s))
    draw.ellipse([fx - cr, fy - cr, fx + cr, fy + cr], fill=(238, 196, 88, 255))
    if md:
        md.ellipse([fx - cr - 2, fy - cr - 2, fx + cr + 2, fy + cr + 2], fill=210)
    # Secondary side buds
    for sx, frac in ((-1, 0.56), (1, 0.40)):
        bx = cx + sx * int(22 * s)
        by = cy - int(height * frac)
        draw.line([(cx, cy - int(height * (frac - 0.10))), (bx, by)], fill=(84, 118, 78, 240), width=max(1, int(2 * s)))
        br = max(3, int(7 * s))
        draw.ellipse([bx - br, by - br, bx + br, by + br], fill=(224, 132, 136, 248), outline=(242, 204, 116, 255), width=1)
        if md:
            md.ellipse([bx - 3, by - 3, bx + 3, by + 3], fill=190)


def generate_pavada_fabric(
    key,
    base_rgb,
    rough_base=0.52,
    metal_base=0.02,
    pleat_freq=0,
    pleat_amp=0.05,
    kasavu_style="none",  # "none", "classic", "festive_multi", "crimson_silk", "pleated_wide", "tier_edge", "embroidered_floral"
    allover_butti=False,
    butti_rows=7,
    butti_cols=10,
    blouse_embroidery=False,
    normal_strength=1.05,
    seed=4001,
):
    W, H = 1024, 1024
    weave = make_handloom_weave(H, W, freq=2.6, slub=0.16, seed=seed)
    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 7) - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u_norm = xx / W
    v_norm = 1.0 - yy / H  # v=0 at bottom (hem), v=1 at top (waist)

    pleat_ao = np.ones((H, W), dtype=np.float32)
    if pleat_freq > 0:
        pleat_ao = 1.0 - pleat_amp * (0.5 - 0.5 * np.cos(u_norm * math.pi * 2.0 * pleat_freq)) * (0.55 + 0.45 * (1.0 - v_norm))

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
            cy = int(H * (0.08 + row * (0.64 / max(1, butti_rows))))
            shift = (W // (butti_cols * 2)) if (row % 2 == 1) else 0
            for col in range(butti_cols):
                cx = (int((col + 0.5) * W / butti_cols) + shift) % W
                draw_gold_butti(d, md, cx, cy, scale=0.88 if kasavu_style == "crimson_silk" else 0.76)

    if blouse_embroidery:
        # Rich gold & ivory-rose floral zari embroidery for Design 06 dusty-rose blouse
        for row in range(10):
            cy = int((row + 0.5) * H / 10)
            shift = (W // 20) if (row % 2 == 1) else 0
            for col in range(10):
                cx = (int((col + 0.5) * W / 10) + shift) % W
                draw_gold_butti(d, md, cx, cy, scale=0.72, gold_rgb=(224, 186, 86), hi_rgb=(252, 232, 162), metal_val=215)
                # Tiny coral-cream embroidered dots around motif
                for a in (0, 2.1, 4.2):
                    px = cx + int(math.cos(a) * 18)
                    py = cy + int(math.sin(a) * 18)
                    d.ellipse([px - 4, py - 4, px + 4, py + 4], fill=(244, 224, 188, 240))

    # Border constructions mapped near v=0 (bottom of image: y close to H)
    if kasavu_style == "classic":
        # Design 01: Classic wide Kerala kasavu hem border + slim twin accent lines above
        draw_kasavu_band(d, md, W, int(H * 0.855), int(H * 0.985), ornate=False)
        draw_kasavu_band(d, md, W, int(H * 0.834), int(H * 0.844), ornate=False)
        draw_kasavu_band(d, md, W, int(H * 0.820), int(H * 0.826), ornate=False)
    elif kasavu_style == "festive_multi":
        # Design 02: Ornate multi-band festive gold kasavu/brocade border + rising gold temple/paisley frieze
        draw_kasavu_band(d, md, W, int(H * 0.935), int(H * 0.992), ornate=False)
        draw_kasavu_band(d, md, W, int(H * 0.855), int(H * 0.922), ornate=True)
        draw_kasavu_band(d, md, W, int(H * 0.818), int(H * 0.842), ornate=False)
        draw_kasavu_band(d, md, W, int(H * 0.794), int(H * 0.806), ornate=False)
        # Rising festive gold paisley arches along lower skirt
        for col in range(12):
            cx = int((col + 0.5) * W / 12)
            draw_gold_butti(d, md, cx, int(H * 0.742), scale=1.35)
    elif kasavu_style == "crimson_silk":
        # Design 03: Grand wide traditional South Indian gold zari temple & brocade hem border
        draw_kasavu_band(d, md, W, int(H * 0.805), int(H * 0.988), gold_rgb=(204, 158, 44), hi_rgb=(250, 222, 122), ornate=True)
        draw_kasavu_band(d, md, W, int(H * 0.778), int(H * 0.794), gold_rgb=(210, 166, 52), hi_rgb=(250, 224, 130), ornate=False)
        # Temple spire zig-zag crest along top of zari border
        step = 28
        for x in range(0, W, step):
            pts = [(x, int(H * 0.778)), (x + step // 2, int(H * 0.746)), (x + step, int(H * 0.778))]
            d.polygon(pts, fill=(214, 170, 56, 250), outline=(250, 226, 138, 255))
            md.polygon(pts, fill=232)
    elif kasavu_style == "pleated_wide":
        # Design 04: Crisp wide Kerala gold kasavu hem border + twin fine stripes above (follows every knife pleat)
        draw_kasavu_band(d, md, W, int(H * 0.848), int(H * 0.986), ornate=False)
        draw_kasavu_band(d, md, W, int(H * 0.824), int(H * 0.836), ornate=False)
        draw_kasavu_band(d, md, W, int(H * 0.808), int(H * 0.815), ornate=False)
    elif kasavu_style == "tier_edge":
        # Design 05: Each individual skirt tier has a crisp gold kasavu border at its lower 22% edge
        draw_kasavu_band(d, md, W, int(H * 0.755), int(H * 0.985), ornate=False)
        draw_kasavu_band(d, md, W, int(H * 0.715), int(H * 0.735), ornate=False)
    elif kasavu_style == "embroidered_floral":
        # Design 06: Traditional Kerala embroidered lower border with colourful floral vines & ceremonial elephants!
        # Lower woven rose-and-gold scalloped hem band
        draw_kasavu_band(d, md, W, int(H * 0.935), int(H * 0.992), gold_rgb=(212, 172, 74), hi_rgb=(248, 224, 146), ornate=False)
        d.rectangle([0, int(H * 0.892), W, int(H * 0.932)], fill=(214, 124, 128, 245))
        draw_kasavu_band(d, md, W, int(H * 0.880), int(H * 0.892), gold_rgb=(218, 178, 76), hi_rgb=(250, 228, 152), ornate=False)
        # Repeating scalloped floral dots inside the rose hem band
        for x in range(18, W, 32):
            d.ellipse([x - 7, int(H * 0.903), x + 7, int(H * 0.922)], fill=(244, 214, 134, 248))
            md.ellipse([x - 6, int(H * 0.904), x + 6, int(H * 0.921)], fill=200)
        # Ceremonial embroidered elephants alternating with lush floral lotus vines!
        n_rep = 8
        for i in range(n_rep):
            ex = int((i + 0.28) * W / n_rep)
            vx = int((i + 0.76) * W / n_rep)
            draw_embroidered_elephant(d, md, ex, int(H * 0.835), scale=1.22)
            draw_embroidered_floral_vine(d, md, vx, int(H * 0.875), height=175, scale=1.18)
        # Scattered dainty floral sprigs in upper/mid skirt
        for row in range(4):
            cy = int(H * (0.16 + row * 0.13))
            shift = 48 if (row % 2 == 1) else 0
            for col in range(10):
                cx = (int((col + 0.5) * W / 10) + shift) % W
                d.ellipse([cx - 5, cy - 5, cx + 5, cy + 5], fill=(214, 120, 126, 238))
                d.ellipse([cx - 2, cy - 2, cx + 2, cy + 2], fill=(238, 198, 88, 250))
                md.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=170)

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
    h_comb = np.clip(h512 * 0.68 + m_arr * 0.32, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    zari_blend = np.clip((m_arr - metal_base) / max(0.10, 0.85 - metal_base), 0.0, 1.0)
    rough = rough_base * (1.0 - zari_blend) + 0.22 * zari_blend + (0.5 - h512) * 0.05
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))
    return albedo_file, normal_file, rough_file, metal_file


def generate_gold_zari_trim(key, base_rgb=(204, 160, 48), hi_rgb=(248, 222, 128), seed=4901):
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
# GENERATE ALL 6 DISTINCT BATCH 04 PBR TEXTURE SETS
# ============================================================
TEX_GOLD_ZARI = generate_gold_zari_trim("pav04_gold_zari", seed=4901)

# 01. Traditional Kerala Pavada and Blouse (Deep forest green cotton-silk blouse + cream kasavu gathered skirt)
TEX_01_BLOUSE = generate_pavada_fabric(
    "pav01_forest_blouse", base_rgb=(26, 62, 46), rough_base=0.52, metal_base=0.02, normal_strength=0.95, seed=4101
)
TEX_01_SKIRT = generate_pavada_fabric(
    "pav01_cream_skirt", base_rgb=(240, 230, 206), rough_base=0.56, metal_base=0.02,
    pleat_freq=22, pleat_amp=0.045, kasavu_style="classic", normal_strength=1.0, seed=4102
)

# 02. White-and-Gold Festive Pavada (Cream-ivory brocade blouse + ivory festive pavada with scattered gold buttis & multi-band kasavu)
TEX_02_BLOUSE = generate_pavada_fabric(
    "pav02_ivory_blouse", base_rgb=(242, 234, 214), rough_base=0.44, metal_base=0.04,
    allover_butti=True, butti_rows=8, butti_cols=10, normal_strength=1.05, seed=4201
)
TEX_02_SKIRT = generate_pavada_fabric(
    "pav02_festive_skirt", base_rgb=(242, 234, 214), rough_base=0.46, metal_base=0.03,
    pleat_freq=24, pleat_amp=0.04, kasavu_style="festive_multi",
    allover_butti=True, butti_rows=6, butti_cols=11, normal_strength=1.12, seed=4202
)

# 03. Full-Length Traditional Silk Pavada (Rich crimson/maroon heavy silk brocade blouse + crimson silk skirt with gold motifs & wide zari border)
TEX_03_BLOUSE = generate_pavada_fabric(
    "pav03_crimson_blouse", base_rgb=(124, 20, 28), rough_base=0.34, metal_base=0.06,
    allover_butti=True, butti_rows=9, butti_cols=11, normal_strength=1.18, seed=4301
)
TEX_03_SKIRT = generate_pavada_fabric(
    "pav03_crimson_skirt", base_rgb=(122, 18, 26), rough_base=0.34, metal_base=0.05,
    pleat_freq=20, pleat_amp=0.052, kasavu_style="crimson_silk",
    allover_butti=True, butti_rows=7, butti_cols=12, normal_strength=1.22, seed=4302
)

# 04. Traditional Pleated Pavada (Deep wine/maroon silk blouse + sharply knife-pleated cream kasavu skirt)
TEX_04_BLOUSE = generate_pavada_fabric(
    "pav04_wine_blouse", base_rgb=(92, 24, 40), rough_base=0.36, metal_base=0.04, normal_strength=0.98, seed=4401
)
TEX_04_SKIRT = generate_pavada_fabric(
    "pav04_pleated_skirt", base_rgb=(239, 229, 204), rough_base=0.48, metal_base=0.02,
    pleat_freq=32, pleat_amp=0.068, kasavu_style="pleated_wide", normal_strength=1.08, seed=4402
)

# 05. Layered Kerala Traditional Skirt (Deep forest green flutter-sleeve blouse + 4-tier cream & gold kasavu skirt)
TEX_05_BLOUSE = generate_pavada_fabric(
    "pav05_forest_blouse", base_rgb=(25, 58, 42), rough_base=0.50, metal_base=0.02, normal_strength=0.95, seed=4501
)
TEX_05_TIER = generate_pavada_fabric(
    "pav05_layered_tier", base_rgb=(241, 232, 208), rough_base=0.54, metal_base=0.02,
    pleat_freq=26, pleat_amp=0.042, kasavu_style="tier_edge", normal_strength=1.02, seed=4502
)

# 06. Traditional Embroidered Pavada Set (Dusty rose/pink embroidered blouse + cream floral & elephant embroidered skirt)
TEX_06_BLOUSE = generate_pavada_fabric(
    "pav06_rose_blouse", base_rgb=(202, 114, 124), rough_base=0.42, metal_base=0.08,
    blouse_embroidery=True, normal_strength=1.26, seed=4601
)
TEX_06_SKIRT = generate_pavada_fabric(
    "pav06_embroidered_skirt", base_rgb=(240, 232, 212), rough_base=0.50, metal_base=0.02,
    pleat_freq=20, pleat_amp=0.04, kasavu_style="embroidered_floral", normal_strength=1.24, seed=4602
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
    roughness=0.46,
    metallic=0.03,
    sheen=0.42,
    tex_file=None,
    normal_file=None,
    rough_file=None,
    metal_file=None,
    uv_scale=(1.0, 1.0),
    normal_strength=0.55,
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


# Materials for Batch 04
MAT_GOLD_ZARI = make_cloth_mat(
    "Mat_Pav04_GoldZari", (0.84, 0.64, 0.18), roughness=0.22, metallic=0.88, sheen=0.26,
    tex_file=TEX_GOLD_ZARI[0], normal_file=TEX_GOLD_ZARI[1], uv_scale=(3.2, 1.2), normal_strength=0.62,
)
MAT_ROSE_TASSEL = make_cloth_mat("Mat_Pav04_RoseTassel", (0.76, 0.36, 0.42), roughness=0.46, metallic=0.08, sheen=0.44)

MAT_01_BLOUSE = make_cloth_mat(
    "Mat_Pav01_Cotton_Blouse", roughness=0.52, metallic=0.02, sheen=0.26,
    tex_file=TEX_01_BLOUSE[0], normal_file=TEX_01_BLOUSE[1], rough_file=TEX_01_BLOUSE[2], metal_file=TEX_01_BLOUSE[3],
    uv_scale=(1.6, 1.6), normal_strength=0.48,
)
MAT_01_SKIRT = make_cloth_mat(
    "Mat_Pav01_Cotton_Skirt", roughness=0.56, metallic=0.02, sheen=0.24,
    tex_file=TEX_01_SKIRT[0], normal_file=TEX_01_SKIRT[1], rough_file=TEX_01_SKIRT[2], metal_file=TEX_01_SKIRT[3],
    normal_strength=0.52,
)

MAT_02_BLOUSE = make_cloth_mat(
    "Mat_Pav02_Kasavu_Blouse", roughness=0.44, metallic=0.04, sheen=0.44,
    tex_file=TEX_02_BLOUSE[0], normal_file=TEX_02_BLOUSE[1], rough_file=TEX_02_BLOUSE[2], metal_file=TEX_02_BLOUSE[3],
    uv_scale=(1.4, 1.4), normal_strength=0.54,
)
MAT_02_SKIRT = make_cloth_mat(
    "Mat_Pav02_Kasavu_Skirt", roughness=0.46, metallic=0.03, sheen=0.46,
    tex_file=TEX_02_SKIRT[0], normal_file=TEX_02_SKIRT[1], rough_file=TEX_02_SKIRT[2], metal_file=TEX_02_SKIRT[3],
    normal_strength=0.58,
)

MAT_03_BLOUSE = make_cloth_mat(
    "Mat_Pav03_Silk_Blouse", roughness=0.34, metallic=0.06, sheen=0.66,
    tex_file=TEX_03_BLOUSE[0], normal_file=TEX_03_BLOUSE[1], rough_file=TEX_03_BLOUSE[2], metal_file=TEX_03_BLOUSE[3],
    uv_scale=(1.5, 1.5), normal_strength=0.60,
)
MAT_03_SKIRT = make_cloth_mat(
    "Mat_Pav03_Silk_Skirt", roughness=0.34, metallic=0.05, sheen=0.68,
    tex_file=TEX_03_SKIRT[0], normal_file=TEX_03_SKIRT[1], rough_file=TEX_03_SKIRT[2], metal_file=TEX_03_SKIRT[3],
    normal_strength=0.64,
)

MAT_04_BLOUSE = make_cloth_mat(
    "Mat_Pav04_Pleated_Blouse", roughness=0.36, metallic=0.04, sheen=0.58,
    tex_file=TEX_04_BLOUSE[0], normal_file=TEX_04_BLOUSE[1], rough_file=TEX_04_BLOUSE[2], metal_file=TEX_04_BLOUSE[3],
    uv_scale=(1.6, 1.6), normal_strength=0.50,
)
MAT_04_SKIRT = make_cloth_mat(
    "Mat_Pav04_Pleated_Skirt", roughness=0.48, metallic=0.02, sheen=0.42,
    tex_file=TEX_04_SKIRT[0], normal_file=TEX_04_SKIRT[1], rough_file=TEX_04_SKIRT[2], metal_file=TEX_04_SKIRT[3],
    normal_strength=0.56,
)

MAT_05_BLOUSE = make_cloth_mat(
    "Mat_Pav05_Layered_Blouse", roughness=0.50, metallic=0.02, sheen=0.28,
    tex_file=TEX_05_BLOUSE[0], normal_file=TEX_05_BLOUSE[1], rough_file=TEX_05_BLOUSE[2], metal_file=TEX_05_BLOUSE[3],
    uv_scale=(1.6, 1.6), normal_strength=0.48,
)
MAT_05_TIER = make_cloth_mat(
    "Mat_Pav05_Layered_Skirt", roughness=0.54, metallic=0.02, sheen=0.30,
    tex_file=TEX_05_TIER[0], normal_file=TEX_05_TIER[1], rough_file=TEX_05_TIER[2], metal_file=TEX_05_TIER[3],
    normal_strength=0.54,
)

MAT_06_BLOUSE = make_cloth_mat(
    "Mat_Pav06_Embroidered_Blouse", roughness=0.40, metallic=0.08, sheen=0.52,
    tex_file=TEX_06_BLOUSE[0], normal_file=TEX_06_BLOUSE[1], rough_file=TEX_06_BLOUSE[2], metal_file=TEX_06_BLOUSE[3],
    uv_scale=(1.4, 1.4), normal_strength=0.68,
)
MAT_06_SKIRT = make_cloth_mat(
    "Mat_Pav06_Embroidered_Skirt", roughness=0.48, metallic=0.03, sheen=0.42,
    tex_file=TEX_06_SKIRT[0], normal_file=TEX_06_SKIRT[1], rough_file=TEX_06_SKIRT[2], metal_file=TEX_06_SKIRT[3],
    normal_strength=0.68,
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


def create_tassel_bell(name, top_pt, bell_len, bell_rad, mat, cord_len=0.06, cord_mat=None):
    """3D hanging decorative tassel (latkan) with cord & flared bell."""
    pts = [
        ((top_pt[0], top_pt[1], top_pt[2]), 0.0028, 0.0028),
        ((top_pt[0], top_pt[1], top_pt[2] - cord_len * 0.5), 0.0026, 0.0026),
        ((top_pt[0], top_pt[1], top_pt[2] - cord_len), 0.0040, 0.0040),
        ((top_pt[0], top_pt[1], top_pt[2] - cord_len - bell_len * 0.35), bell_rad * 0.72, bell_rad * 0.72),
        ((top_pt[0], top_pt[1], top_pt[2] - cord_len - bell_len), bell_rad, bell_rad),
    ]
    return create_tube_along_points(name, pts, mat, segs=12, cap_start=True, cap_end=True, subdiv=0)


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


def pavada_skirt_weights(co, phys_scale=0.46):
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


# ============================================================
# 3. BLOUSE, SLEEVE & WAISTBAND BUILDERS
# ============================================================
def build_pavada_blouse(
    name,
    blouse_mat,
    trim_mat=MAT_GOLD_ZARI,
    hem_z=1.005,
    front_dip=0.092,
    back_dip=0.125,
    sleeve_style="puff",   # "puff", "short_zari", "half_zari", "flutter", "short_plain"
    gold_neck_piping=False,
    has_back_dori=False,
    dori_mat=MAT_GOLD_ZARI,
    tassel_mat=MAT_ROSE_TASSEL,
):
    parts = []

    def sculpt_blouse(x, y, z, ca, sa):
        if sa < -0.08:
            for sx in (1.0, -1.0):
                dx = (x - sx * 0.064) / 0.067
                dz = (z - 1.195) / 0.070
                d2 = dx * dx + dz * dz
                if d2 < 1.0:
                    y -= ((1.0 - d2) ** 1.85) * 0.041
        if z > 1.270:
            t_top = smoothstep(1.270, 1.352, z)
            if sa > 0.20 and abs(x) < 0.096:
                w_b = smoothstep(0.096, 0.012, abs(x)) * smoothstep(0.20, 0.70, sa)
                z -= back_dip * w_b * t_top
            elif sa < -0.20 and abs(x) < 0.092:
                w_f = smoothstep(0.092, 0.012, abs(x)) * smoothstep(-0.20, -0.70, sa)
                z -= front_dip * w_f * t_top
        return (x, y, z)

    blouse_sec = [
        (hem_z,         0.0, -0.004, 0.128, 0.089, 0.004, 0.007),
        (hem_z + 0.060, 0.0, -0.005, 0.135, 0.095, 0.004, 0.010),
        (1.135,         0.0, -0.006, 0.143, 0.100, 0.004, 0.012),
        (1.195,         0.0, -0.007, 0.151, 0.105, 0.004, 0.014),
        (1.268,         0.0, -0.004, 0.154, 0.095, 0.004, 0.010),
        (1.324,         0.0, -0.001, 0.148, 0.079, 0.003, 0.005),
        (1.350,         0.0,  0.001, 0.120, 0.066, 0.003, 0.003),
    ]
    body = create_loft_mesh(f"{name}_blouse", blouse_sec, blouse_mat, segs=56, subdiv=1, sculpt_fn=sculpt_blouse)
    assign_weights(body, torso_weights)
    parts.append(body)

    if gold_neck_piping:
        neck_sec = [
            (1.342, 0.0, 0.000, 0.126, 0.070, 0.003, 0.004),
            (1.352, 0.0, 0.001, 0.122, 0.068, 0.003, 0.004),
        ]
        ntrim = create_loft_mesh(f"{name}_neck_trim", neck_sec, trim_mat, segs=56, subdiv=1, sculpt_fn=sculpt_blouse)
        assign_weights(ntrim, torso_weights)
        parts.append(ntrim)

    # ---- SLEEVES (Distinct 3D geometry per style!) ----
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        if sleeve_style == "puff":
            # Authentic Kerala gathered puff sleeves with gold kasavu cuff band
            sl_pts = [
                ((sx * 0.130, 0.000, 1.326), 0.056, 0.058),
                ((sx * 0.156, 0.001, 1.322), 0.068, 0.070),
                ((sx * 0.174, 0.002, 1.292), 0.072, 0.074),  # Full puffed volume!
                ((sx * 0.180, 0.002, 1.258), 0.064, 0.066),
                ((sx * 0.182, 0.002, 1.234), 0.049, 0.050),  # Gathered cuff constriction
            ]
            sl_obj = create_tube_along_points(f"{name}_sleeve_{sname}", sl_pts, blouse_mat, segs=24, subdiv=1)
            assign_weights(sl_obj, arm_weights(sname))
            parts.append(sl_obj)

            cuff_pts = [
                ((sx * 0.181, 0.002, 1.242), 0.050, 0.051),
                ((sx * 0.184, 0.002, 1.224), 0.048, 0.049),
            ]
            cuff = create_tube_along_points(f"{name}_cuff_{sname}", cuff_pts, trim_mat, segs=24, subdiv=0)
            assign_weights(cuff, arm_weights(sname))
            parts.append(cuff)

        elif sleeve_style == "short_zari":
            # Fitted traditional silk short sleeve with wide ornate gold zari cuff border
            sl_pts = [
                ((sx * 0.132, 0.000, 1.325), 0.056, 0.058),
                ((sx * 0.160, 0.001, 1.304), 0.055, 0.057),
                ((sx * 0.176, 0.002, 1.256), 0.051, 0.052),
                ((sx * 0.184, 0.002, 1.222), 0.049, 0.050),
            ]
            sl_obj = create_tube_along_points(f"{name}_sleeve_{sname}", sl_pts, blouse_mat, segs=22, subdiv=1)
            assign_weights(sl_obj, arm_weights(sname))
            parts.append(sl_obj)

            cuff_pts = [
                ((sx * 0.182, 0.002, 1.230), 0.051, 0.052),
                ((sx * 0.190, 0.003, 1.192), 0.049, 0.050),
            ]
            cuff = create_tube_along_points(f"{name}_cuff_{sname}", cuff_pts, trim_mat, segs=22, subdiv=0)
            assign_weights(cuff, arm_weights(sname))
            parts.append(cuff)

        elif sleeve_style == "half_zari":
            # Longer half/elbow-approaching deep wine silk sleeve with broad gold zari cuff (Design 04)
            sl_pts = [
                ((sx * 0.132, 0.000, 1.325), 0.056, 0.058),
                ((sx * 0.160, 0.001, 1.302), 0.054, 0.056),
                ((sx * 0.178, 0.002, 1.244), 0.049, 0.050),
                ((sx * 0.192, 0.003, 1.178), 0.046, 0.047),
            ]
            sl_obj = create_tube_along_points(f"{name}_sleeve_{sname}", sl_pts, blouse_mat, segs=22, subdiv=1)
            assign_weights(sl_obj, arm_weights(sname))
            parts.append(sl_obj)

            cuff_pts = [
                ((sx * 0.190, 0.003, 1.186), 0.048, 0.049),
                ((sx * 0.198, 0.003, 1.148), 0.046, 0.047),
            ]
            cuff = create_tube_along_points(f"{name}_cuff_{sname}", cuff_pts, trim_mat, segs=22, subdiv=0)
            assign_weights(cuff, arm_weights(sname))
            parts.append(cuff)

        elif sleeve_style == "flutter":
            # Flared ruffled flutter sleeves edged with gold trim (Design 05)
            # Build flared open bell-like cap sleeve with wavy fluted outer edge!
            mesh = bpy.data.meshes.new(f"{name}_flutter_{sname}")
            fobj = bpy.data.objects.new(f"{name}_flutter_{sname}", mesh)
            bpy.context.collection.objects.link(fobj)
            bm = bmesh.new()
            uv_layer = bm.loops.layers.uv.new("UVMap")
            segs = 28
            rings = []
            # 4 concentric rings flaring outward from shoulder seam into a ruffled flutter cap
            ring_defs = [
                (0.128, 1.330, 0.050, 0.054, 0.000),
                (0.156, 1.326, 0.062, 0.066, 0.004),
                (0.184, 1.308, 0.076, 0.080, 0.010),
                (0.208, 1.278, 0.088, 0.092, 0.016),
            ]
            for r_idx, (ox, oz, rad_y, rad_z, wave_a) in enumerate(ring_defs):
                ring = []
                for i in range(segs):
                    ang = 2.0 * math.pi * i / segs
                    flute = math.sin(ang * 7.0) * wave_a
                    # Open flutter cap drapes over top/front/back of shoulder, curving gently down
                    py = math.cos(ang) * (rad_y + flute)
                    pz = oz + math.sin(ang) * (rad_z * 0.55) - (r_idx * 0.012) + flute * 0.45
                    px = sx * (ox + abs(math.sin(ang)) * 0.008 + flute * 0.5)
                    ring.append(bm.verts.new((px, py, pz)))
                rings.append(ring)
            for si in range(len(rings) - 1):
                r0, r1 = rings[si], rings[si + 1]
                for i in range(segs):
                    ni = (i + 1) % segs
                    f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
                    f.smooth = True
                    f.loops[0][uv_layer].uv = (i / segs, si / 3.0)
                    f.loops[1][uv_layer].uv = ((i + 1) / segs, si / 3.0)
                    f.loops[2][uv_layer].uv = ((i + 1) / segs, (si + 1) / 3.0)
                    f.loops[3][uv_layer].uv = (i / segs, (si + 1) / 3.0)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            bm.to_mesh(mesh)
            bm.free()
            fobj.data.materials.append(blouse_mat)
            assign_weights(fobj, arm_weights(sname))
            parts.append(fobj)

            # Gold trim rim along the outer flutter edge
            rim_pts = []
            ox, oz, rad_y, rad_z, wave_a = ring_defs[-1]
            for i in range(segs + 1):
                ang = 2.0 * math.pi * (i % segs) / segs
                flute = math.sin(ang * 7.0) * wave_a
                py = math.cos(ang) * (rad_y + flute)
                pz = oz + math.sin(ang) * (rad_z * 0.55) - (3 * 0.012) + flute * 0.45
                px = sx * (ox + abs(math.sin(ang)) * 0.008 + flute * 0.5)
                rim_pts.append(((px, py, pz), 0.0038, 0.0038))
            rim = create_tube_along_points(f"{name}_flutter_rim_{sname}", rim_pts, trim_mat, segs=8, subdiv=0)
            assign_weights(rim, arm_weights(sname))
            parts.append(rim)

        elif sleeve_style == "short_plain":
            # Fitted embroidered short sleeves (Design 06) with slim gold border
            sl_pts = [
                ((sx * 0.132, 0.000, 1.325), 0.056, 0.058),
                ((sx * 0.160, 0.001, 1.304), 0.055, 0.057),
                ((sx * 0.178, 0.002, 1.246), 0.050, 0.051),
                ((sx * 0.186, 0.003, 1.206), 0.048, 0.049),
            ]
            sl_obj = create_tube_along_points(f"{name}_sleeve_{sname}", sl_pts, blouse_mat, segs=22, subdiv=1)
            assign_weights(sl_obj, arm_weights(sname))
            parts.append(sl_obj)

            cuff_pts = [
                ((sx * 0.184, 0.003, 1.214), 0.049, 0.050),
                ((sx * 0.188, 0.003, 1.200), 0.048, 0.049),
            ]
            cuff = create_tube_along_points(f"{name}_cuff_{sname}", cuff_pts, trim_mat, segs=20, subdiv=0)
            assign_weights(cuff, arm_weights(sname))
            parts.append(cuff)

    # ---- BACK TIE-UP DORI & TASSELS (Design 06) ----
    if has_back_dori:
        dori_pts = [
            ((-0.072, 0.078, 1.292), 0.0030, 0.0030),
            ((-0.036, 0.086, 1.278), 0.0030, 0.0030),
            (( 0.000, 0.090, 1.272), 0.0036, 0.0036),
            (( 0.036, 0.086, 1.278), 0.0030, 0.0030),
            (( 0.072, 0.078, 1.292), 0.0030, 0.0030),
        ]
        dori = create_tube_along_points(f"{name}_back_dori", dori_pts, dori_mat, segs=8, subdiv=0)
        assign_weights(dori, torso_weights)
        parts.append(dori)
        for idx, (tx, tz, clen) in enumerate(((-0.010, 1.272, 0.115), (0.010, 1.272, 0.145))):
            tas = create_tassel_bell(f"{name}_dori_tassel_{idx}", (tx, 0.096, tz), 0.026, 0.011, tassel_mat, cord_len=clen)
            assign_weights(tas, torso_weights)
            parts.append(tas)

    return parts


def build_waistband(name, mat, z_center=1.004, half_h=0.012, radius_pad=0.004):
    sec = [
        (z_center - half_h, 0.0, -0.004, 0.130 + radius_pad, 0.090 + radius_pad, 0.006, 0.007),
        (z_center,          0.0, -0.004, 0.132 + radius_pad, 0.092 + radius_pad, 0.006, 0.007),
        (z_center + half_h, 0.0, -0.004, 0.129 + radius_pad, 0.089 + radius_pad, 0.005, 0.007),
    ]
    wb = create_loft_mesh(f"{name}_waistband", sec, mat, segs=56, subdiv=0)
    assign_weights(wb, torso_weights)
    return wb


# ============================================================
# 4. SIX UNIQUE BATCH 04 KERALA PAVADA & SKIRT DESIGNS
# ============================================================
def make_gathered_pavada_sections(z_waist=1.005, z_hem=0.048, hem_rx=0.315, hem_ry=0.260):
    """Full-length Kerala pavada skirt profile with generous natural gathers and leg clearance."""
    return [
        (z_hem,        0.0,  0.004, hem_rx,        hem_ry,        0.036, 0.024),
        (0.150,        0.0,  0.004, hem_rx * 0.94, hem_ry * 0.93, 0.034, 0.022),
        (0.280,        0.0,  0.004, hem_rx * 0.86, hem_ry * 0.84, 0.032, 0.020),
        (0.430,        0.0,  0.005, hem_rx * 0.78, hem_ry * 0.74, 0.030, 0.018),
        (0.580,        0.0,  0.005, hem_rx * 0.70, hem_ry * 0.64, 0.028, 0.016),
        (0.720,        0.0,  0.005, hem_rx * 0.63, hem_ry * 0.56, 0.028, 0.014),
        (0.845,        0.0,  0.004, 0.180,         0.128,         0.026, 0.011),
        (0.935,        0.0,  0.001, 0.152,         0.106,         0.015, 0.009),
        (z_waist,      0.0, -0.004, 0.130,         0.091,         0.005, 0.007),
    ]


# ------------------------------------------------------------
# DESIGN 01: TRADITIONAL KERALA PAVADA AND BLOUSE
# ------------------------------------------------------------
def build_design_01_traditional():
    name = "pavada_kerala_01_traditional"
    parts = []
    parts.extend(build_pavada_blouse(
        name, MAT_01_BLOUSE, trim_mat=MAT_GOLD_ZARI, hem_z=1.002,
        front_dip=0.092, back_dip=0.118, sleeve_style="puff",
    ))
    parts.append(build_waistband(name, MAT_01_SKIRT, z_center=1.000, half_h=0.010))

    skirt_sec = make_gathered_pavada_sections(z_waist=1.002, z_hem=0.048, hem_rx=0.312, hem_ry=0.256)

    def sculpt_gathers(x, y, z, ca, sa):
        t_hem = smoothstep(0.98, 0.048, z)
        ang = math.atan2(y, x)
        # Soft organic handloom gathers (irregular natural folds)
        g = (
            math.sin(ang * 14.0 + 0.3) * 0.022
            + math.sin(ang * 23.0 - 0.7) * 0.012
            + math.cos(ang * 7.0 + z * 1.6) * 0.010
        ) * (0.18 + 0.82 * (t_hem ** 0.85))
        return (x * (1.0 + g), y * (1.0 + g), z)

    skirt = create_loft_mesh(f"{name}_skirt", skirt_sec, MAT_01_SKIRT, segs=88, subdiv=1, sculpt_fn=sculpt_gathers)
    assign_weights(skirt, lambda co: pavada_skirt_weights(co, 0.48))
    parts.append(skirt)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 02: WHITE-AND-GOLD FESTIVE PAVADA
# ------------------------------------------------------------
def build_design_02_festive():
    name = "pavada_kerala_02_festive"
    parts = []
    # Cream/ivory puff-sleeve blouse with gold neckline piping & sleeve trim
    parts.extend(build_pavada_blouse(
        name, MAT_02_BLOUSE, trim_mat=MAT_GOLD_ZARI, hem_z=1.022,
        front_dip=0.090, back_dip=0.122, sleeve_style="puff", gold_neck_piping=True,
    ))
    # Subtle gold-piped cream waistband
    parts.append(build_waistband(name, MAT_GOLD_ZARI, z_center=1.014, half_h=0.008, radius_pad=0.005))

    skirt_sec = make_gathered_pavada_sections(z_waist=1.012, z_hem=0.046, hem_rx=0.324, hem_ry=0.264)

    def sculpt_festive(x, y, z, ca, sa):
        t_hem = smoothstep(0.99, 0.046, z)
        ang = math.atan2(y, x)
        g = (
            math.sin(ang * 16.0) * 0.020
            + math.sin(ang * 26.0 + 0.5) * 0.010
            + math.cos(ang * 8.0 + z * 1.2) * 0.011
        ) * (0.20 + 0.80 * (t_hem ** 0.82))
        return (x * (1.0 + g), y * (1.0 + g), z)

    skirt = create_loft_mesh(f"{name}_skirt", skirt_sec, MAT_02_SKIRT, segs=92, subdiv=1, sculpt_fn=sculpt_festive)
    assign_weights(skirt, lambda co: pavada_skirt_weights(co, 0.45))
    parts.append(skirt)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 03: FULL-LENGTH TRADITIONAL SILK PAVADA
# ------------------------------------------------------------
def build_design_03_silk():
    name = "pavada_kerala_03_silk"
    parts = []
    # Rich crimson/maroon brocade silk blouse with wide gold zari sleeve cuffs & neckline piping
    parts.extend(build_pavada_blouse(
        name, MAT_03_BLOUSE, trim_mat=MAT_GOLD_ZARI, hem_z=1.018,
        front_dip=0.092, back_dip=0.124, sleeve_style="short_zari", gold_neck_piping=True,
    ))
    parts.append(build_waistband(name, MAT_GOLD_ZARI, z_center=1.010, half_h=0.010, radius_pad=0.005))

    # Grand voluminous full-length crimson silk pavada with structured heavy silk folds
    skirt_sec = make_gathered_pavada_sections(z_waist=1.008, z_hem=0.042, hem_rx=0.344, hem_ry=0.280)

    def sculpt_heavy_silk(x, y, z, ca, sa):
        t_hem = smoothstep(0.98, 0.042, z)
        ang = math.atan2(y, x)
        # Deeper, broader structured mulberry silk box-gathers
        g = (
            math.sin(ang * 12.0 + 0.2) * 0.030
            + math.sin(ang * 24.0) * 0.012
            + math.cos(ang * 6.0) * 0.010
        ) * (0.16 + 0.84 * (t_hem ** 0.90))
        return (x * (1.0 + g), y * (1.0 + g), z)

    skirt = create_loft_mesh(f"{name}_skirt", skirt_sec, MAT_03_SKIRT, segs=96, subdiv=1, sculpt_fn=sculpt_heavy_silk)
    assign_weights(skirt, lambda co: pavada_skirt_weights(co, 0.38))
    parts.append(skirt)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 04: TRADITIONAL PLEATED PAVADA (SHARP 3D KNIFE PLEATS!)
# ------------------------------------------------------------
def build_design_04_pleated():
    name = "pavada_kerala_04_pleated"
    parts = []
    # Deep wine/maroon silk blouse with half sleeves & broad gold zari cuffs
    parts.extend(build_pavada_blouse(
        name, MAT_04_BLOUSE, trim_mat=MAT_GOLD_ZARI, hem_z=1.005,
        front_dip=0.094, back_dip=0.124, sleeve_style="half_zari",
    ))
    parts.append(build_waistband(name, MAT_04_SKIRT, z_center=1.004, half_h=0.012, radius_pad=0.004))

    # Sharply knife-pleated full-length cream-and-gold pavada!
    # Use high circumferential segment count (160) & sharp sawtooth/accordion knife pleats so every pleat reads crisply!
    skirt_sec = make_gathered_pavada_sections(z_waist=1.004, z_hem=0.046, hem_rx=0.326, hem_ry=0.268)
    N_PLEATS = 32

    def sculpt_knife_pleats(x, y, z, ca, sa):
        t_hem = smoothstep(1.004, 0.046, z)
        ang = math.atan2(y, x)
        # Sharp knife-pleat sawtooth-like harmonic wave (consistent crisp pleats from waist to hem!)
        ph = ang * N_PLEATS
        knife = math.sin(ph) + 0.36 * math.sin(2.0 * ph) + 0.14 * math.sin(3.0 * ph)
        amp = (0.016 + 0.026 * (t_hem ** 0.72))
        s = 1.0 + knife * amp
        return (x * s, y * s, z)

    # subdiv=0 with 160 radial segments preserves razor-crisp knife pleat creases instead of smoothing them out!
    skirt = create_loft_mesh(f"{name}_pleated_skirt", skirt_sec, MAT_04_SKIRT, segs=160, subdiv=0, sculpt_fn=sculpt_knife_pleats)
    assign_weights(skirt, lambda co: pavada_skirt_weights(co, 0.42))
    parts.append(skirt)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 05: LAYERED KERALA TRADITIONAL SKIRT (4-TIER OVERLAPPING KASAVU!)
# ------------------------------------------------------------
def build_design_05_layered():
    name = "pavada_kerala_05_layered"
    parts = []
    # Deep forest green fitted blouse with 3D ruffled flutter sleeves edged in gold!
    parts.extend(build_pavada_blouse(
        name, MAT_05_BLOUSE, trim_mat=MAT_GOLD_ZARI, hem_z=1.005,
        front_dip=0.092, back_dip=0.122, sleeve_style="flutter",
    ))
    parts.append(build_waistband(name, MAT_05_TIER, z_center=1.002, half_h=0.010, radius_pad=0.004))

    # Inner slip/under-skirt lining so there are ZERO gaps between overlapping tiers during Walk/Dance!
    lining_sec = make_gathered_pavada_sections(z_waist=1.002, z_hem=0.110, hem_rx=0.258, hem_ry=0.214)
    lining = create_loft_mesh(f"{name}_lining", lining_sec, MAT_01_SKIRT, segs=56, subdiv=0)
    assign_weights(lining, lambda co: pavada_skirt_weights(co, 0.46))
    parts.append(lining)

    # 4 distinct, non-intersecting overlapping 3D tiers matching Design 05 reference collage!
    # Each tier starts tucked safely inside the tier above it (smaller top radius) and flares cleanly outward
    # with its own gathered cream fabric and woven metallic gold kasavu border at its lower edge!
    tier_specs = [
        # (z_top, z_bot, rx_top, ry_top, rx_bot, ry_bot, gathers_freq, phys_scale)
        (1.002, 0.720, 0.132, 0.093, 0.236, 0.184, 18.0, 0.42),  # Tier 1 (waist -> upper thigh)
        (0.768, 0.490, 0.194, 0.148, 0.278, 0.220, 20.0, 0.46),  # Tier 2 (upper thigh -> knee)
        (0.538, 0.262, 0.236, 0.184, 0.314, 0.252, 22.0, 0.50),  # Tier 3 (knee -> calf)
        (0.308, 0.048, 0.268, 0.212, 0.348, 0.282, 24.0, 0.54),  # Tier 4 (calf -> ankle hem)
    ]
    for ti, (zt, zb, rxt, ryt, rxb, ryb, gfreq, pscale) in enumerate(tier_specs):
        # 5 vertical rings per tier for smooth gathered flare
        t_sec = []
        for k in range(5):
            u = k / 4.0  # 0 = bottom hem of tier, 1 = top attachment
            zz = zb * (1.0 - u) + zt * u
            flare_u = (1.0 - u) ** 0.85
            rx_k = rxt + (rxb - rxt) * flare_u
            ry_k = ryt + (ryb - ryt) * flare_u
            bb = 0.012 + 0.020 * flare_u
            fb = 0.008 + 0.014 * flare_u
            t_sec.append((zz, 0.0, 0.003 * flare_u, rx_k, ry_k, bb, fb))

        def make_tier_sculpt(zt_c=zt, zb_c=zb, gf=gfreq, phase=ti * 0.7):
            def _sc(x, y, z, ca, sa):
                t_low = smoothstep(zt_c, zb_c, z)
                ang = math.atan2(y, x)
                g = (math.sin(ang * gf + phase) * 0.024 + math.sin(ang * (gf * 1.5) - phase) * 0.010) * (0.25 + 0.75 * t_low)
                return (x * (1.0 + g), y * (1.0 + g), z)
            return _sc

        tier_obj = create_loft_mesh(
            f"{name}_tier_{ti+1}", t_sec, MAT_05_TIER, segs=84, subdiv=1, sculpt_fn=make_tier_sculpt()
        )
        assign_weights(tier_obj, lambda co, ps=pscale: pavada_skirt_weights(co, ps))
        parts.append(tier_obj)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 06: TRADITIONAL EMBROIDERED PAVADA SET
# ------------------------------------------------------------
def build_design_06_embroidered():
    name = "pavada_kerala_06_embroidered"
    parts = []
    # Dusty rose/pink richly embroidered blouse with deep U-back tie-up dori & hanging pink tassels!
    parts.extend(build_pavada_blouse(
        name, MAT_06_BLOUSE, trim_mat=MAT_GOLD_ZARI, hem_z=1.032,
        front_dip=0.090, back_dip=0.145, sleeve_style="short_plain",
        gold_neck_piping=True, has_back_dori=True, dori_mat=MAT_GOLD_ZARI, tassel_mat=MAT_ROSE_TASSEL,
    ))
    parts.append(build_waistband(name, MAT_06_SKIRT, z_center=1.012, half_h=0.012, radius_pad=0.004))

    # Cream pavada skirt with colourful traditional floral & ceremonial elephant embroidery along lower border
    skirt_sec = make_gathered_pavada_sections(z_waist=1.012, z_hem=0.048, hem_rx=0.318, hem_ry=0.262)

    def sculpt_emb_skirt(x, y, z, ca, sa):
        t_hem = smoothstep(0.99, 0.048, z)
        ang = math.atan2(y, x)
        g = (
            math.sin(ang * 15.0 + 0.4) * 0.020
            + math.sin(ang * 25.0 - 0.3) * 0.010
            + math.cos(ang * 7.0 + z * 1.1) * 0.009
        ) * (0.18 + 0.82 * (t_hem ** 0.86))
        return (x * (1.0 + g), y * (1.0 + g), z)

    skirt = create_loft_mesh(f"{name}_skirt", skirt_sec, MAT_06_SKIRT, segs=92, subdiv=1, sculpt_fn=sculpt_emb_skirt)
    assign_weights(skirt, lambda co: pavada_skirt_weights(co, 0.46))
    parts.append(skirt)

    # Signature 3D hanging gold waist tassel (latkan) on front-left hip (matching Design 06 front view!)
    latkan = create_tassel_bell(
        f"{name}_waist_tassel", (0.088, -0.105, 1.008), 0.038, 0.016, MAT_GOLD_ZARI, cord_len=0.078
    )
    assign_weights(latkan, lambda co: pavada_skirt_weights(co, 0.35))
    parts.append(latkan)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# Build all 6 unique Batch 04 outfits!
outfit_01 = build_design_01_traditional()
outfit_02 = build_design_02_festive()
outfit_03 = build_design_03_silk()
outfit_04 = build_design_04_pleated()
outfit_05 = build_design_05_layered()
outfit_06 = build_design_06_embroidered()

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
print(f"Exported Batch 04 Kerala Traditional Skirts & Pavadas GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 5. RENDER BALANCED STUDIO 3D THUMBNAILS (3x2 ATLAS)
# ============================================================
OUTFIT_NAMES = [
    "pavada_kerala_01_traditional",
    "pavada_kerala_02_festive",
    "pavada_kerala_03_silk",
    "pavada_kerala_04_pleated",
    "pavada_kerala_05_layered",
    "pavada_kerala_06_embroidered",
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

world = bpy.data.worlds.new("PavadaThumbWorld")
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
    if o.type == 'MESH' and o.name.startswith("pavada_kerala_"):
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
print(f"Saved Batch 04 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")
