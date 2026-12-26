"""
Build Batch 07 — Anarkali & Long Indian Dresses (6 unique, wearable, fully rigged 3D outfits)
into assets/models/clothing/batch07_anarkalis.glb, using Sishna's exact 33-bone SishnaRig
armature and body measurements so every outfit fits Sishna with zero clipping and deforms
with tailored cloth physics across Idle, Walk, Turn, Dance, Wave, and Sit.

Six Unique Designs (matching Batch 07 reference collage):
1. 07-01 Traditional Floor-Length Anarkali (anarkali_01_traditional):
   Cream/ivory silk-georgette floor-length flared anarkali with gold embroidered yoke,
   full sleeves with gold cuffs, wide floral gold hem border, scoop back, and sheer
   cream-gold dupatta draped over the left shoulder.
2. 07-02 Short Anarkali Suit (anarkali_02_short_suit):
   Peacock teal knee-length flared anarkali kurti with gold motifs and wide gold hem
   border, 3/4 sleeves, back tie-string dori with tassels, matching teal fitted
   churidar/leggings, and sheer teal-gold dupatta over the left shoulder.
3. 07-03 Jacket-Layered Anarkali (anarkali_03_jacket):
   Deep maroon/burgundy floor-length inner anarkali layered with a separate open-front
   heavily gold-embroidered long ethnic jacket with 3/4 sleeves and front tie tassels.
4. 07-04 Angrakha-Style Anarkali (anarkali_04_angrakha):
   Dusty rose/mauve wrap-front angrakha bodice with diagonal gold trim & side tie with
   tassels, full sleeves, floor-length flared skirt with vertical embroidered panel &
   gold border, and matching sheer dusty rose dupatta.
5. 07-05 Floor-Length Flared Ethnic Gown (anarkali_05_ethnic_gown):
   Deep midnight navy blue sleeveless flared ethnic gown with rich gold embroidery on
   the bodice and tall floral gold embroidery on the lower skirt, plus a sheer navy
   dupatta over the left shoulder.
6. 07-06 Asymmetrical Indo-Western Anarkali (anarkali_06_asymmetrical):
   Sage/olive green high-low asymmetrical waterfall hem anarkali with champagne-gold
   embroidered yoke & V-back panel, 3/4 sleeves, and matching olive fitted trousers.

Also renders a 3x2 studio thumbnail atlas of Sishna wearing each of the 6 actual 3D outfits
to assets/ui/anarkali_batch07_thumbs.png.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch07_anarkali_tex"
TMP_THUMBS = "/tmp/batch07_anarkali_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch07_anarkalis.glb"
OUT_ATLAS = "/workspace/assets/ui/anarkali_batch07_thumbs.png"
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


def height_to_normal_png(height_arr, out_path, strength=1.20):
    gy, gx = np.gradient(height_arr)
    nx = -gx * strength
    ny = gy * strength
    nz = np.ones_like(height_arr)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    r = np.clip((nx / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    g = np.clip((ny / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    b = np.clip((nz / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    Image.fromarray(np.stack([r, g, b], axis=-1), mode="RGB").save(out_path)


def make_fabric_weave(h, w, kind="georgette", seed=701):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    if kind == "georgette":
        # Crinkled fine matte-sheer silk-georgette crepe grain
        warp = np.sin(xx * 3.4) * 0.5 + 0.5
        weft = np.sin(yy * 3.6) * 0.5 + 0.5
        crinkle = value_noise_2d(h, w, 96, 96, seed=seed)
        fine = value_noise_2d(h, w, 192, 192, seed=seed + 1)
        return np.clip(warp * 0.20 + weft * 0.20 + crinkle * 0.36 + fine * 0.24, 0.0, 1.0)
    elif kind == "silk_crepe":
        # Smooth lustrous silk-crepe with subtle organic slub
        warp = np.sin(xx * 2.6) * 0.5 + 0.5
        weft = np.sin(yy * 2.8) * 0.5 + 0.5
        slub_y = value_noise_2d(h, w, 160, 20, seed=seed)
        fine = value_noise_2d(h, w, 128, 128, seed=seed + 1)
        return np.clip(warp * 0.28 + weft * 0.28 + slub_y * 0.24 + fine * 0.20, 0.0, 1.0)
    elif kind == "brocade":
        # Heavy structured velvet-silk brocade weave
        warp = np.sin(xx * 2.2) * 0.5 + 0.5
        weft = np.sin(yy * 2.4) * 0.5 + 0.5
        grain = value_noise_2d(h, w, 110, 110, seed=seed)
        return np.clip(warp * 0.26 + weft * 0.26 + grain * 0.48, 0.0, 1.0)
    else:  # net / chiffon
        mesh_x = np.sin(xx * 4.2) * 0.5 + 0.5
        mesh_y = np.sin(yy * 4.2) * 0.5 + 0.5
        fine = value_noise_2d(h, w, 140, 140, seed=seed)
        return np.clip(mesh_x * 0.30 + mesh_y * 0.30 + fine * 0.40, 0.0, 1.0)


def draw_small_butti(draw, md, cx, cy, scale=1.0, main_rgb=(214, 172, 68), hi_rgb=(250, 228, 148), metal_val=222):
    r = max(3, int(9 * scale))
    pts = [
        (cx, cy - int(r * 1.35)),
        (cx + int(r * 0.78), cy - int(r * 0.1)),
        (cx + int(r * 0.52), cy + int(r * 0.92)),
        (cx, cy + int(r * 1.15)),
        (cx - int(r * 0.52), cy + int(r * 0.92)),
        (cx - int(r * 0.78), cy - int(r * 0.1)),
    ]
    draw.polygon(pts, fill=(*main_rgb, 238), outline=(*hi_rgb, 250))
    if md:
        md.polygon(pts, fill=metal_val)
    ir = max(2, int(r * 0.34))
    draw.ellipse([cx - ir, cy - ir, cx + ir, cy + ir], fill=(*hi_rgb, 255))
    if md:
        md.ellipse([cx - ir, cy - ir, cx + ir, cy + ir], fill=min(252, metal_val + 16))


def draw_floral_spire(draw, md, cx, y_base, height, width, main_rgb, hi_rgb, metal_val=228):
    y_top = y_base - height
    pts = [
        (cx, y_top),
        (cx + int(width * 0.30), y_top + int(height * 0.26)),
        (cx + int(width * 0.48), y_top + int(height * 0.62)),
        (cx + int(width * 0.38), y_base),
        (cx - int(width * 0.38), y_base),
        (cx - int(width * 0.48), y_top + int(height * 0.62)),
        (cx - int(width * 0.30), y_top + int(height * 0.26)),
    ]
    draw.polygon(pts, fill=(*main_rgb, 224), outline=(*hi_rgb, 248))
    if md:
        md.polygon(pts, fill=metal_val)
    for frac, rad_f in ((0.22, 0.15), (0.48, 0.22), (0.74, 0.26)):
        my = y_top + int(height * frac)
        mr = max(3, int(width * rad_f))
        draw.ellipse([cx - mr, my - mr, cx + mr, my + mr], outline=(*hi_rgb, 248), width=2)
        draw.ellipse([cx - max(2, mr // 2), my - max(2, mr // 2), cx + max(2, mr // 2), my + max(2, mr // 2)], fill=(*hi_rgb, 244))
        if md:
            md.ellipse([cx - mr, my - mr, cx + mr, my + mr], fill=min(250, metal_val + 14))
    for sx in (-1, 1):
        for frac in (0.36, 0.64, 0.84):
            lx = cx + sx * int(width * 0.46)
            ly = y_top + int(height * frac)
            draw.ellipse([lx - 5, ly - 8, lx + 5, ly + 8], fill=(*hi_rgb, 226))
            if md:
                md.ellipse([lx - 5, ly - 8, lx + 5, ly + 8], fill=metal_val)


def draw_zari_border_band(
    draw,
    md,
    W,
    y0,
    y1,
    gold_rgb=(208, 166, 62),
    hi_rgb=(250, 226, 146),
    dark_rgb=(138, 100, 26),
    ornate=True,
    accent_rgb=None,
    metal_val=230,
):
    h = max(6, y1 - y0)
    draw.rectangle([0, y0, W, y1], fill=(*gold_rgb, 255))
    if md:
        md.rectangle([0, y0, W, y1], fill=metal_val)
    for y in range(y0, y1, 3):
        c = hi_rgb if ((y - y0) % 6 == 0) else dark_rgb
        draw.line([(0, y), (W, y)], fill=(*c, 120), width=1)
    draw.rectangle([0, y0, W, y0 + max(2, int(h * 0.08))], fill=(*hi_rgb, 248))
    draw.rectangle([0, y1 - max(2, int(h * 0.08)), W, y1], fill=(*dark_rgb, 248))
    if ornate and h >= 18:
        mid_y = (y0 + y1) // 2
        dh = int(h * 0.30)
        step = max(24, int(h * 0.50))
        for x in range(step // 2, W, step):
            pts = [(x, mid_y - dh), (x + step // 3, mid_y), (x, mid_y + dh), (x - step // 3, mid_y)]
            if accent_rgb:
                draw.polygon(pts, fill=(*accent_rgb, 222), outline=(*hi_rgb, 246))
            else:
                draw.polygon(pts, outline=(*hi_rgb, 240), width=2)
            draw.ellipse([x - 3, mid_y - 3, x + 3, mid_y + 3], fill=(*hi_rgb, 250))
            if md:
                md.polygon(pts, fill=min(252, metal_val + 10))


def save_pbr_maps(key, img, metal_img, weave, rough_base, metal_base, normal_strength=1.12, tex_size=512):
    albedo_file = f"{key}_albedo.png"
    normal_file = f"{key}_normal.png"
    rough_file = f"{key}_rough.png"
    metal_file = f"{key}_metal.png"
    img.save(os.path.join(TMP_TEX, albedo_file))

    m_small = metal_img.resize((tex_size, tex_size), Image.BILINEAR)
    m_small.save(os.path.join(TMP_TEX, metal_file))
    m_arr = np.asarray(m_small, dtype=np.float32) / 255.0

    w_small = np.asarray(
        Image.fromarray(np.clip(weave * 255.0, 0, 255).astype(np.uint8), mode="L").resize((tex_size, tex_size), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0
    h_comb = np.clip(w_small * 0.58 + m_arr * 0.42, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    zari_blend = np.clip((m_arr - metal_base) / max(0.10, 0.85 - metal_base), 0.0, 1.0)
    rough = np.clip(rough_base * (1.0 - zari_blend) + 0.22 * zari_blend + (0.5 - w_small) * 0.05, 0.14, 0.92)
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))
    return albedo_file, normal_file, rough_file, metal_file


def generate_anarkali_skirt_fabric(
    key,
    base_rgb,
    design_mode,  # "cream_trad", "teal_short", "maroon_inner", "maroon_jacket", "rose_angrakha", "navy_gown", "olive_asym"
    weave_kind="georgette",
    rough_base=0.46,
    metal_base=0.03,
    normal_strength=1.10,
    seed=7100,
):
    W, H = 1024, 1024
    weave = make_fabric_weave(H, W, kind=weave_kind, seed=seed)
    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 7) - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u_norm = xx / W
    v_norm = 1.0 - yy / H  # v=0 at hem (bottom of image y=H), v=1 at waist (top y=0)

    pleat_freq = 22.0 if design_mode in ("cream_trad", "rose_angrakha", "navy_gown") else 18.0
    fold_depth = 0.068 if design_mode != "maroon_jacket" else 0.036
    fold_ao = 1.0 - fold_depth * (0.5 - 0.5 * np.cos(u_norm * math.pi * 2.0 * pleat_freq)) * (0.35 + 0.65 * (1.0 - v_norm))

    luster = 0.96 + 0.05 * (1.0 - np.abs(v_norm - 0.45) * 0.7)
    r = (base_rgb[0] + (weave - 0.5) * 13.0 + soft_var * 7.0) * fold_ao * luster
    g = (base_rgb[1] + (weave - 0.5) * 12.0 + soft_var * 7.0) * fold_ao * luster
    b = (base_rgb[2] + (weave - 0.5) * 12.0 + soft_var * 6.0) * fold_ao * luster

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    metal_img = Image.new("L", (W, H), int(np.clip(metal_base * 255.0, 0, 255)))
    md = ImageDraw.Draw(metal_img)

    GOLD = (198, 158, 72)
    GOLD_HI = (244, 218, 142)
    GOLD_DK = (138, 102, 34)
    ANTIQUE = (206, 166, 68)
    ANTIQUE_HI = (248, 224, 146)
    CHAMP = (210, 192, 134)
    CHAMP_HI = (244, 232, 186)

    if design_mode == "cream_trad":
        # 07-01: Cream/ivory silk-georgette with scattered tiny vertical gold buttis, rising floral gold spires, and wide ornate floral gold border
        n_spires = 16
        for i in range(n_spires):
            cx = int((i + 0.5) * W / n_spires)
            for row in range(6):
                cy = int(H * (0.08 + row * 0.095))
                if (i + row) % 2 == 0:
                    draw_small_butti(d, md, cx, cy, scale=0.52, main_rgb=GOLD, hi_rgb=GOLD_HI, metal_val=210)
            draw_floral_spire(d, md, cx, int(H * 0.805), int(H * 0.165), int(W / n_spires * 0.72), GOLD, GOLD_HI, metal_val=222)
        draw_zari_border_band(d, md, W, int(H * 0.805), int(H * 0.822), GOLD, GOLD_HI, GOLD_DK, ornate=False, metal_val=226)
        draw_zari_border_band(d, md, W, int(H * 0.830), int(H * 0.925), GOLD, GOLD_HI, GOLD_DK, ornate=True, accent_rgb=(228, 214, 186), metal_val=228)
        draw_zari_border_band(d, md, W, int(H * 0.934), int(H * 0.986), GOLD, GOLD_HI, GOLD_DK, ornate=True, accent_rgb=(218, 200, 168), metal_val=230)
        draw_zari_border_band(d, md, W, 0, 18, GOLD, GOLD_HI, GOLD_DK, ornate=False, metal_val=224)

    elif design_mode == "teal_short":
        # 07-02: Peacock teal knee-length flared kurti with dense scattered gold motifs & wide antique gold hem border
        n_cols = 14
        for i in range(n_cols):
            cx = int((i + 0.5) * W / n_cols)
            for row in range(7):
                cy = int(H * (0.06 + row * 0.095))
                ox = (W // (n_cols * 2)) if (row % 2 == 1) else 0
                draw_small_butti(d, md, (cx + ox) % W, cy, scale=0.68, main_rgb=ANTIQUE, hi_rgb=ANTIQUE_HI, metal_val=226)
        draw_zari_border_band(d, md, W, int(H * 0.735), int(H * 0.758), ANTIQUE, ANTIQUE_HI, GOLD_DK, ornate=False, metal_val=232)
        draw_zari_border_band(d, md, W, int(H * 0.768), int(H * 0.910), ANTIQUE, ANTIQUE_HI, GOLD_DK, ornate=True, accent_rgb=(16, 86, 98), metal_val=236)
        draw_zari_border_band(d, md, W, int(H * 0.920), int(H * 0.985), ANTIQUE, ANTIQUE_HI, GOLD_DK, ornate=True, accent_rgb=(12, 68, 78), metal_val=238)

    elif design_mode == "maroon_inner":
        # 07-03 inner dress: rich solid deep maroon/burgundy silk-crepe with subtle hem sheen & fine piping
        draw_zari_border_band(d, md, W, int(H * 0.974), int(H * 0.992), (146, 34, 44), (186, 62, 72), (76, 12, 18), ornate=False, metal_val=42)

    elif design_mode == "maroon_jacket":
        # 07-03 outer jacket: heavily gold-embroidered maroon brocade/velvet-silk floral jaal + bold gold edges & hem border
        n_cols = 14
        for i in range(n_cols):
            cx = int((i + 0.5) * W / n_cols)
            for row in range(11):
                cy = int(H * (0.04 + row * 0.080))
                ox = (W // (n_cols * 2)) if (row % 2 == 1) else 0
                draw_small_butti(d, md, (cx + ox) % W, cy, scale=0.95, main_rgb=ANTIQUE, hi_rgb=ANTIQUE_HI, metal_val=236)
                # Interconnecting vine flourishes
                px = (cx + ox + 18) % W
                d.ellipse([px - 4, cy - 4, px + 4, cy + 4], fill=(*ANTIQUE_HI, 220))
                md.ellipse([px - 4, cy - 4, px + 4, cy + 4], fill=228)
        # Wide heavy gold brocade border along bottom hem & front opening edges (u near 0 and 1!)
        draw_zari_border_band(d, md, W, int(H * 0.875), int(H * 0.988), ANTIQUE, ANTIQUE_HI, GOLD_DK, ornate=True, accent_rgb=(98, 18, 28), metal_val=242)
        for x0, x1 in ((0, 34), (W - 34, W)):
            d.rectangle([x0, 0, x1, H], fill=(*ANTIQUE, 255))
            md.rectangle([x0, 0, x1, H], fill=240)
            mid_x = (x0 + x1) // 2
            for y in range(14, H, 26):
                d.polygon([(mid_x, y - 7), (mid_x + 8, y), (mid_x, y + 7), (mid_x - 8, y)], fill=(98, 18, 28, 220), outline=(*ANTIQUE_HI, 250))
                md.ellipse([mid_x - 5, y - 5, mid_x + 5, y + 5], fill=246)

    elif design_mode == "rose_angrakha":
        # 07-04: Dusty rose/mauve silk-georgette with scattered gold floral motifs, vertical gold Angrakha placket line & wide gold hem border
        n_cols = 14
        for i in range(n_cols):
            cx = int((i + 0.5) * W / n_cols)
            for row in range(8):
                cy = int(H * (0.07 + row * 0.095))
                ox = (W // (n_cols * 2)) if (row % 2 == 1) else 0
                draw_small_butti(d, md, (cx + ox) % W, cy, scale=0.58, main_rgb=CHAMP, hi_rgb=CHAMP_HI, metal_val=208)
        # Distinctive vertical gold Angrakha front-left overlap placket line (at front-left u ~ 0.67)
        px = int(W * 0.66)
        d.rectangle([px - 10, 0, px + 10, H], fill=(*GOLD, 245))
        d.line([(px, 0), (px, H)], fill=(*GOLD_HI, 255), width=2)
        md.rectangle([px - 10, 0, px + 10, H], fill=232)
        draw_zari_border_band(d, md, W, int(H * 0.835), int(H * 0.852), GOLD, GOLD_HI, GOLD_DK, ornate=False, metal_val=224)
        draw_zari_border_band(d, md, W, int(H * 0.860), int(H * 0.942), GOLD, GOLD_HI, GOLD_DK, ornate=True, accent_rgb=(172, 114, 118), metal_val=228)
        draw_zari_border_band(d, md, W, int(H * 0.950), int(H * 0.988), GOLD, GOLD_HI, GOLD_DK, ornate=False, metal_val=226)
        draw_zari_border_band(d, md, W, 0, 18, GOLD, GOLD_HI, GOLD_DK, ornate=False, metal_val=222)

    elif design_mode == "navy_gown":
        # 07-05: Deep midnight navy gown with fine gold sparkles above and tall dramatic ornate gold botanical spires rising from heavy gold hem
        n_spires = 14
        for i in range(n_spires):
            cx = int((i + 0.5) * W / n_spires)
            for row in range(6):
                cy = int(H * (0.06 + row * 0.075))
                ox = (W // (n_spires * 2)) if (row % 2 == 1) else 0
                draw_small_butti(d, md, (cx + ox) % W, cy, scale=0.44, main_rgb=ANTIQUE, hi_rgb=ANTIQUE_HI, metal_val=218)
            # Tall dramatic botanical gold spire rising from hem up 44% of the skirt!
            draw_floral_spire(d, md, cx, int(H * 0.875), int(H * 0.36), int(W / n_spires * 0.78), ANTIQUE, ANTIQUE_HI, metal_val=238)
        draw_zari_border_band(d, md, W, int(H * 0.875), int(H * 0.988), ANTIQUE, ANTIQUE_HI, GOLD_DK, ornate=True, accent_rgb=(18, 32, 62), metal_val=242)
        draw_zari_border_band(d, md, W, 0, 16, ANTIQUE, ANTIQUE_HI, GOLD_DK, ornate=False, metal_val=234)

    elif design_mode == "olive_asym":
        # 07-06: Soft sage/olive green lightweight georgette-crepe — clean fluid modern drape with subtle rolled hem & delicate waist stitch
        d.rectangle([0, int(H * 0.978), W, H], fill=(122, 134, 96, 255))
        d.line([(0, int(H * 0.978)), (W, int(H * 0.978))], fill=(176, 186, 148, 200), width=2)
        md.rectangle([0, int(H * 0.982), W, H], fill=48)

    return save_pbr_maps(key, img, metal_img, weave, rough_base, metal_base, normal_strength=normal_strength, tex_size=512)


def generate_bodice_fabric(
    key,
    base_rgb,
    emb_rgb=(208, 166, 62),
    emb_hi=(248, 224, 146),
    pattern="yoke",  # "yoke", "allover_dense", "angrakha", "olive_yoke", "solid_maroon"
    weave_kind="georgette",
    rough_base=0.44,
    metal_base=0.04,
    normal_strength=1.18,
    seed=7300,
):
    W, H = 512, 512
    weave = make_fabric_weave(H, W, kind=weave_kind, seed=seed)
    soft_var = value_noise_2d(H, W, 12, 12, seed=seed + 3) - 0.5
    r = base_rgb[0] + (weave - 0.5) * 12.0 + soft_var * 6.0
    g = base_rgb[1] + (weave - 0.5) * 11.0 + soft_var * 6.0
    b = base_rgb[2] + (weave - 0.5) * 10.0 + soft_var * 5.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    metal_img = Image.new("L", (W, H), int(np.clip(metal_base * 255.0, 0, 255)))
    md = ImageDraw.Draw(metal_img)

    if pattern == "allover_dense":
        n_grid = 11
        for row in range(n_grid):
            cy = int((row + 0.5) * H / n_grid)
            shift = (W // (n_grid * 2)) if (row % 2 == 1) else 0
            for col in range(n_grid):
                cx = (int((col + 0.5) * W / n_grid) + shift) % W
                draw_small_butti(d, md, cx, cy, scale=0.84, main_rgb=emb_rgb, hi_rgb=emb_hi, metal_val=236)
        draw_zari_border_band(d, md, W, int(H * 0.89), H, emb_rgb, emb_hi, (132, 96, 26), ornate=True, metal_val=236)
    elif pattern == "yoke":
        # Ornate embroidered chest yoke (upper-mid bodice) + subtle waist band
        n_cols = 10
        for row in range(6):
            cy = int(H * (0.14 + row * 0.115))
            shift = (W // (n_cols * 2)) if (row % 2 == 1) else 0
            for col in range(n_cols):
                cx = (int((col + 0.5) * W / n_cols) + shift) % W
                draw_small_butti(d, md, cx, cy, scale=0.72, main_rgb=emb_rgb, hi_rgb=emb_hi, metal_val=224)
        draw_zari_border_band(d, md, W, int(H * 0.88), H, emb_rgb, emb_hi, (132, 96, 26), ornate=True, metal_val=228)
    elif pattern == "angrakha":
        # Delicate all-over floral embroidery + clean embroidered waist band
        n_cols = 9
        for row in range(7):
            cy = int(H * (0.12 + row * 0.115))
            shift = (W // (n_cols * 2)) if (row % 2 == 1) else 0
            for col in range(n_cols):
                cx = (int((col + 0.5) * W / n_cols) + shift) % W
                draw_small_butti(d, md, cx, cy, scale=0.56, main_rgb=emb_rgb, hi_rgb=emb_hi, metal_val=214)
        draw_zari_border_band(d, md, W, int(H * 0.89), H, emb_rgb, emb_hi, (138, 96, 44), ornate=True, metal_val=224)
    elif pattern == "olive_yoke":
        # 07-06: Embroidered champagne-gold front chest yoke + V-shaped embroidered upper back panel!
        # In loft UV: u=0.5 is front center (-y), u=0.0/1.0 is back center (+y)
        for row in range(7):
            cy = int(H * (0.12 + row * 0.11))
            # Front chest yoke (u in 0.25..0.75)
            for col in range(8):
                cx = int(W * (0.26 + col * 0.068))
                draw_small_butti(d, md, cx, cy, scale=0.68, main_rgb=emb_rgb, hi_rgb=emb_hi, metal_val=208)
            # V-shaped embroidered panel on upper back (u near 0 and 1, tapering down!)
            half_v = max(0.02, 0.14 * (1.0 - row / 7.2))
            for u_b in (half_v * 0.5, 1.0 - half_v * 0.5):
                draw_small_butti(d, md, int(W * u_b), cy, scale=0.62, main_rgb=emb_rgb, hi_rgb=emb_hi, metal_val=206)
        draw_zari_border_band(d, md, W, int(H * 0.90), H, emb_rgb, emb_hi, (132, 126, 86), ornate=False, metal_val=192)
    elif pattern == "solid_maroon":
        # Clean deep maroon inner bodice with subtle neckline sheen
        pass

    return save_pbr_maps(key, img, metal_img, weave, rough_base, metal_base, normal_strength=normal_strength, tex_size=512)


def generate_dupatta_fabric(
    key,
    base_rgb,
    border_rgb=(208, 166, 62),
    hi_rgb=(248, 224, 146),
    edge_frac=0.11,
    allover_butti=True,
    rough_base=0.34,
    metal_base=0.02,
    normal_strength=0.86,
    seed=7500,
):
    W, H = 512, 1024
    weave = make_fabric_weave(H, W, kind="net", seed=seed)
    soft_var = value_noise_2d(H, W, 16, 10, seed=seed + 5) - 0.5
    r = base_rgb[0] + (weave - 0.5) * 10.0 + soft_var * 5.0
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
                draw_small_butti(d, md, cx, cy, scale=0.50, main_rgb=border_rgb, hi_rgb=hi_rgb, metal_val=214)

    if edge_frac > 0.001:
        bw = max(10, int(W * edge_frac))
        for x0, x1 in ((0, bw), (W - bw, W)):
            d.rectangle([x0, 0, x1, H], fill=(*border_rgb, 255))
            md.rectangle([x0, 0, x1, H], fill=228)
            mid_x = (x0 + x1) // 2
            for y in range(14, H, 24):
                d.polygon([(mid_x, y - 6), (mid_x + 7, y), (mid_x, y + 6), (mid_x - 7, y)], outline=(*hi_rgb, 245))
                md.ellipse([mid_x - 4, y - 4, mid_x + 4, y + 4], fill=240)
        draw_zari_border_band(d, md, W, int(H * 0.012), int(H * 0.064), border_rgb, hi_rgb, (132, 96, 22), ornate=True, metal_val=230)
        draw_zari_border_band(d, md, W, int(H * 0.936), int(H * 0.988), border_rgb, hi_rgb, (132, 96, 22), ornate=True, metal_val=230)

    albedo_file = f"{key}_albedo.png"
    normal_file = f"{key}_normal.png"
    rough_file = f"{key}_rough.png"
    metal_file = f"{key}_metal.png"
    img.save(os.path.join(TMP_TEX, albedo_file))

    m256 = metal_img.resize((256, 512), Image.BILINEAR)
    m256.save(os.path.join(TMP_TEX, metal_file))
    m_arr = np.asarray(m256, dtype=np.float32) / 255.0

    h256 = np.asarray(
        Image.fromarray(np.clip(weave * 255.0, 0, 255).astype(np.uint8), mode="L").resize((256, 512), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0
    h_comb = np.clip(h256 * 0.62 + m_arr * 0.38, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    zari_blend = np.clip((m_arr - metal_base) / max(0.10, 0.85 - metal_base), 0.0, 1.0)
    rough = np.clip(rough_base * (1.0 - zari_blend) + 0.22 * zari_blend + (0.5 - h256) * 0.05, 0.14, 0.90)
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))
    return albedo_file, normal_file, rough_file, metal_file


def generate_metallic_trim(key, base_rgb=(206, 164, 58), hi_rgb=(248, 224, 142), seed=7901):
    W, H = 512, 512
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    weave = make_fabric_weave(H, W, kind="brocade", seed=seed)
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
    height_to_normal_png(pat, os.path.join(TMP_TEX, normal_file), strength=1.45)
    return albedo_file, normal_file


# ============================================================
# GENERATE ALL 6 DISTINCT BATCH 07 PBR TEXTURE SETS
# ============================================================
TEX_GOLD_ZARI = generate_metallic_trim("anark07_gold_zari", (206, 164, 58), (248, 224, 142), seed=7901)
TEX_CHAMP_ZARI = generate_metallic_trim("anark07_champ_zari", (208, 188, 130), (244, 232, 186), seed=7902)

# 07-01: Traditional Floor-Length Anarkali (Cream/Ivory Silk-Georgette & Gold)
TEX_01_BODICE = generate_bodice_fabric("anark07_01_bodice", (236, 224, 200), pattern="yoke", weave_kind="georgette", rough_base=0.44, metal_base=0.04, seed=7101)
TEX_01_SKIRT = generate_anarkali_skirt_fabric("anark07_01_skirt", (238, 226, 202), "cream_trad", weave_kind="georgette", rough_base=0.45, metal_base=0.03, seed=7102)
TEX_01_DUP = generate_dupatta_fabric("anark07_01_dup", (242, 232, 210), edge_frac=0.10, allover_butti=False, rough_base=0.34, seed=7103)

# 07-02: Short Anarkali Suit (Peacock Teal Silk-Georgette + Churidar + Sheer Dupatta)
TEX_02_BODICE = generate_bodice_fabric("anark07_02_bodice", (16, 94, 108), pattern="yoke", weave_kind="georgette", rough_base=0.42, metal_base=0.05, seed=7201)
TEX_02_SKIRT = generate_anarkali_skirt_fabric("anark07_02_skirt", (15, 90, 104), "teal_short", weave_kind="georgette", rough_base=0.42, metal_base=0.05, seed=7202)
TEX_02_DUP = generate_dupatta_fabric("anark07_02_dup", (20, 102, 116), edge_frac=0.11, allover_butti=True, rough_base=0.32, seed=7203)

# 07-03: Jacket-Layered Anarkali (Deep Maroon Inner Anarkali + Heavily Gold-Embroidered Long Jacket)
TEX_03_INNER_BOD = generate_bodice_fabric("anark07_03_inner_bod", (92, 18, 28), pattern="solid_maroon", weave_kind="silk_crepe", rough_base=0.44, metal_base=0.02, seed=7301)
TEX_03_INNER_SKT = generate_anarkali_skirt_fabric("anark07_03_inner_skt", (90, 16, 26), "maroon_inner", weave_kind="silk_crepe", rough_base=0.44, metal_base=0.02, seed=7302)
TEX_03_JACKET = generate_anarkali_skirt_fabric("anark07_03_jacket", (102, 20, 32), "maroon_jacket", weave_kind="brocade", rough_base=0.36, metal_base=0.14, normal_strength=1.28, seed=7303)
TEX_03_JACKET_SLV = generate_bodice_fabric("anark07_03_jkt_slv", (102, 20, 32), pattern="allover_dense", weave_kind="brocade", rough_base=0.36, metal_base=0.14, normal_strength=1.24, seed=7304)

# 07-04: Angrakha-Style Anarkali (Dusty Rose/Mauve Silk-Georgette & Gold)
TEX_04_BODICE = generate_bodice_fabric("anark07_04_bodice", (184, 122, 126), emb_rgb=(210, 182, 118), emb_hi=(246, 228, 174), pattern="angrakha", weave_kind="georgette", rough_base=0.46, metal_base=0.04, seed=7401)
TEX_04_SKIRT = generate_anarkali_skirt_fabric("anark07_04_skirt", (186, 124, 128), "rose_angrakha", weave_kind="georgette", rough_base=0.46, metal_base=0.04, seed=7402)
TEX_04_DUP = generate_dupatta_fabric("anark07_04_dup", (194, 134, 138), border_rgb=(210, 182, 118), hi_rgb=(246, 228, 174), edge_frac=0.10, allover_butti=True, rough_base=0.34, seed=7403)

# 07-05: Floor-Length Flared Ethnic Gown (Deep Midnight Navy & Rich Gold Embroidery)
TEX_05_BODICE = generate_bodice_fabric("anark07_05_bodice", (18, 32, 62), pattern="allover_dense", weave_kind="silk_crepe", rough_base=0.36, metal_base=0.12, normal_strength=1.26, seed=7501)
TEX_05_SKIRT = generate_anarkali_skirt_fabric("anark07_05_skirt", (17, 30, 58), "navy_gown", weave_kind="silk_crepe", rough_base=0.38, metal_base=0.10, normal_strength=1.24, seed=7502)
TEX_05_DUP = generate_dupatta_fabric("anark07_05_dup", (22, 38, 72), edge_frac=0.10, allover_butti=False, rough_base=0.30, seed=7503)

# 07-06: Asymmetrical Indo-Western Anarkali (Sage/Olive Green Georgette-Crepe + Fitted Trousers)
TEX_06_BODICE = generate_bodice_fabric("anark07_06_bodice", (142, 152, 114), emb_rgb=(212, 196, 140), emb_hi=(246, 236, 194), pattern="olive_yoke", weave_kind="georgette", rough_base=0.48, metal_base=0.04, seed=7601)
TEX_06_SKIRT = generate_anarkali_skirt_fabric("anark07_06_skirt", (144, 154, 116), "olive_asym", weave_kind="georgette", rough_base=0.48, metal_base=0.02, normal_strength=0.92, seed=7602)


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
    sheen=0.52,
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


# Materials for Batch 07
MAT_GOLD_ZARI = make_cloth_mat(
    "Mat_Anark07_GoldZari", (0.84, 0.65, 0.22), roughness=0.22, metallic=0.88, sheen=0.28,
    tex_file=TEX_GOLD_ZARI[0], normal_file=TEX_GOLD_ZARI[1], uv_scale=(3.0, 1.2), normal_strength=0.62,
)
MAT_CHAMP_ZARI = make_cloth_mat(
    "Mat_Anark07_ChampZari", (0.85, 0.76, 0.50), roughness=0.26, metallic=0.78, sheen=0.32,
    tex_file=TEX_CHAMP_ZARI[0], normal_file=TEX_CHAMP_ZARI[1], uv_scale=(3.0, 1.2), normal_strength=0.58,
)
MAT_TASSEL_TEAL = make_cloth_mat("Mat_Anark07_TasselTeal", (0.06, 0.36, 0.42), roughness=0.40, metallic=0.12, sheen=0.48)
MAT_TASSEL_MAROON = make_cloth_mat("Mat_Anark07_TasselMaroon", (0.42, 0.08, 0.12), roughness=0.38, metallic=0.14, sheen=0.50)
MAT_TASSEL_ROSE = make_cloth_mat("Mat_Anark07_TasselRose", (0.74, 0.48, 0.50), roughness=0.42, metallic=0.10, sheen=0.50)

# 07-01
MAT_01_BODICE = make_cloth_mat(
    "Mat_Anark07_01_CreamBodice", roughness=0.44, metallic=0.04, sheen=0.56,
    tex_file=TEX_01_BODICE[0], normal_file=TEX_01_BODICE[1], rough_file=TEX_01_BODICE[2], metal_file=TEX_01_BODICE[3],
    uv_scale=(1.2, 1.2), normal_strength=0.56,
)
MAT_01_SKIRT = make_cloth_mat(
    "Mat_Anark07_01_CreamSkirt", roughness=0.45, metallic=0.03, sheen=0.58,
    tex_file=TEX_01_SKIRT[0], normal_file=TEX_01_SKIRT[1], rough_file=TEX_01_SKIRT[2], metal_file=TEX_01_SKIRT[3],
    normal_strength=0.58,
)
MAT_01_DUP = make_cloth_mat(
    "Mat_Anark07_01_CreamDupatta", roughness=0.34, metallic=0.02, sheen=0.70, alpha=0.76,
    tex_file=TEX_01_DUP[0], normal_file=TEX_01_DUP[1], rough_file=TEX_01_DUP[2], metal_file=TEX_01_DUP[3],
    normal_strength=0.42,
)

# 07-02
MAT_02_BODICE = make_cloth_mat(
    "Mat_Anark07_02_TealBodice", roughness=0.42, metallic=0.05, sheen=0.60,
    tex_file=TEX_02_BODICE[0], normal_file=TEX_02_BODICE[1], rough_file=TEX_02_BODICE[2], metal_file=TEX_02_BODICE[3],
    uv_scale=(1.2, 1.2), normal_strength=0.58,
)
MAT_02_SKIRT = make_cloth_mat(
    "Mat_Anark07_02_TealSkirt", roughness=0.42, metallic=0.05, sheen=0.60,
    tex_file=TEX_02_SKIRT[0], normal_file=TEX_02_SKIRT[1], rough_file=TEX_02_SKIRT[2], metal_file=TEX_02_SKIRT[3],
    normal_strength=0.60,
)
MAT_02_CHURIDAR = make_cloth_mat(
    "Mat_Anark07_02_TealChuridar", (0.06, 0.34, 0.40), roughness=0.52, metallic=0.02, sheen=0.44,
)
MAT_02_DUP = make_cloth_mat(
    "Mat_Anark07_02_TealDupatta", roughness=0.32, metallic=0.03, sheen=0.72, alpha=0.78,
    tex_file=TEX_02_DUP[0], normal_file=TEX_02_DUP[1], rough_file=TEX_02_DUP[2], metal_file=TEX_02_DUP[3],
    normal_strength=0.44,
)

# 07-03
MAT_03_INNER_BOD = make_cloth_mat(
    "Mat_Anark07_03_MaroonInnerBodice", roughness=0.44, metallic=0.02, sheen=0.58,
    tex_file=TEX_03_INNER_BOD[0], normal_file=TEX_03_INNER_BOD[1], rough_file=TEX_03_INNER_BOD[2], metal_file=TEX_03_INNER_BOD[3],
    normal_strength=0.48,
)
MAT_03_INNER_SKT = make_cloth_mat(
    "Mat_Anark07_03_MaroonInnerSkirt", roughness=0.44, metallic=0.02, sheen=0.58,
    tex_file=TEX_03_INNER_SKT[0], normal_file=TEX_03_INNER_SKT[1], rough_file=TEX_03_INNER_SKT[2], metal_file=TEX_03_INNER_SKT[3],
    normal_strength=0.50,
)
MAT_03_JACKET = make_cloth_mat(
    "Mat_Anark07_03_MaroonJacket", roughness=0.36, metallic=0.14, sheen=0.64,
    tex_file=TEX_03_JACKET[0], normal_file=TEX_03_JACKET[1], rough_file=TEX_03_JACKET[2], metal_file=TEX_03_JACKET[3],
    normal_strength=0.68,
)
MAT_03_JACKET_SLV = make_cloth_mat(
    "Mat_Anark07_03_MaroonJacketSleeve", roughness=0.36, metallic=0.14, sheen=0.64,
    tex_file=TEX_03_JACKET_SLV[0], normal_file=TEX_03_JACKET_SLV[1], rough_file=TEX_03_JACKET_SLV[2], metal_file=TEX_03_JACKET_SLV[3],
    uv_scale=(1.2, 1.2), normal_strength=0.64,
)

# 07-04
MAT_04_BODICE = make_cloth_mat(
    "Mat_Anark07_04_RoseBodice", roughness=0.46, metallic=0.04, sheen=0.56,
    tex_file=TEX_04_BODICE[0], normal_file=TEX_04_BODICE[1], rough_file=TEX_04_BODICE[2], metal_file=TEX_04_BODICE[3],
    uv_scale=(1.2, 1.2), normal_strength=0.56,
)
MAT_04_SKIRT = make_cloth_mat(
    "Mat_Anark07_04_RoseSkirt", roughness=0.46, metallic=0.04, sheen=0.58,
    tex_file=TEX_04_SKIRT[0], normal_file=TEX_04_SKIRT[1], rough_file=TEX_04_SKIRT[2], metal_file=TEX_04_SKIRT[3],
    normal_strength=0.58,
)
MAT_04_DUP = make_cloth_mat(
    "Mat_Anark07_04_RoseDupatta", roughness=0.34, metallic=0.03, sheen=0.72, alpha=0.78,
    tex_file=TEX_04_DUP[0], normal_file=TEX_04_DUP[1], rough_file=TEX_04_DUP[2], metal_file=TEX_04_DUP[3],
    normal_strength=0.44,
)

# 07-05
MAT_05_BODICE = make_cloth_mat(
    "Mat_Anark07_05_NavyBodice", roughness=0.36, metallic=0.12, sheen=0.66,
    tex_file=TEX_05_BODICE[0], normal_file=TEX_05_BODICE[1], rough_file=TEX_05_BODICE[2], metal_file=TEX_05_BODICE[3],
    uv_scale=(1.2, 1.2), normal_strength=0.66,
)
MAT_05_SKIRT = make_cloth_mat(
    "Mat_Anark07_05_NavySkirt", roughness=0.38, metallic=0.10, sheen=0.66,
    tex_file=TEX_05_SKIRT[0], normal_file=TEX_05_SKIRT[1], rough_file=TEX_05_SKIRT[2], metal_file=TEX_05_SKIRT[3],
    normal_strength=0.66,
)
MAT_05_DUP = make_cloth_mat(
    "Mat_Anark07_05_NavyDupatta", roughness=0.30, metallic=0.03, sheen=0.76, alpha=0.70,
    tex_file=TEX_05_DUP[0], normal_file=TEX_05_DUP[1], rough_file=TEX_05_DUP[2], metal_file=TEX_05_DUP[3],
    normal_strength=0.40,
)

# 07-06
MAT_06_BODICE = make_cloth_mat(
    "Mat_Anark07_06_OliveBodice", roughness=0.48, metallic=0.04, sheen=0.50,
    tex_file=TEX_06_BODICE[0], normal_file=TEX_06_BODICE[1], rough_file=TEX_06_BODICE[2], metal_file=TEX_06_BODICE[3],
    uv_scale=(1.0, 1.0), normal_strength=0.54,
)
MAT_06_SKIRT = make_cloth_mat(
    "Mat_Anark07_06_OliveSkirt", roughness=0.48, metallic=0.02, sheen=0.52,
    tex_file=TEX_06_SKIRT[0], normal_file=TEX_06_SKIRT[1], rough_file=TEX_06_SKIRT[2], metal_file=TEX_06_SKIRT[3],
    normal_strength=0.46,
)
MAT_06_TROUSERS = make_cloth_mat(
    "Mat_Anark07_06_OliveTrousers", (0.50, 0.54, 0.39), roughness=0.54, metallic=0.02, sheen=0.40,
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
    thickness=0.0022,
    pleat_amp=0.0042,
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


# ---- TAILORED SKINNING WEIGHT FUNCTIONS FOR ANARKALI SILHOUETTES ----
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


def anarkali_skirt_weights(co, phys_scale=0.46, z_start=0.98):
    x, y, z = co.x, co.y, co.z
    if z >= z_start:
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
    phys_t = smoothstep(z_start, 0.18, z) * phys_scale
    if z > 0.76:
        t = smoothstep(z_start, 0.76, z) * 0.80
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
        leg_share = 0.86 * (1.0 - phys_t)
        hips_share = 0.14 * (1.0 - phys_t)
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
        thigh_w = rem * 0.88 * (1.0 - 0.56 * shin_t)
        shin_w = rem * 0.88 * (0.56 * shin_t)
        return {
            "Hips": rem * 0.12,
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
    """Crisp anatomical churidar/trouser leg weights — zero skirt-bone distortion."""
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


def side_dupatta_weights(co, trail_strength=0.84):
    if co.z < 1.24:
        t = smoothstep(1.24, 0.68, co.z)
        if co.y > 0.04:
            return {"Chest": 1.0 - t * trail_strength, "Pallu_Trail": t * trail_strength}
        else:
            return {"Chest": 1.0 - t * 0.42, "Pallu_Trail": t * 0.24, "Skirt_L": t * 0.18}
    return torso_weights(co)


# ============================================================
# 3. ANARKALI BODICE, SLEEVE, CHURIDAR & DUPATTA BUILDERS
# ============================================================
def build_anarkali_bodice(
    name,
    bodice_mat,
    trim_mat=MAT_GOLD_ZARI,
    waist_z=1.028,
    front_dip=0.088,
    back_dip=0.132,
    v_wrap_front=False,
    sleeve_style="full",  # "full", "three_quarter", "sleeveless"
    sleeve_mat=None,
    back_dori=False,
    dori_mat=None,
    tassel_mat=None,
    radius_pad=0.0,
):
    parts = []
    s_mat = sleeve_mat or bodice_mat

    def sculpt_bodice(x, y, z, ca, sa):
        if sa < -0.08:
            for sx in (1.0, -1.0):
                dx = (x - sx * 0.064) / 0.067
                dz = (z - 1.195) / 0.070
                d2 = dx * dx + dz * dz
                if d2 < 1.0:
                    y -= ((1.0 - d2) ** 1.85) * 0.042
        if z > 1.210:
            t_top = smoothstep(1.210, 1.352, z)
            if sa > 0.18 and abs(x) < 0.104:
                w_b = smoothstep(0.104, 0.010, abs(x)) * smoothstep(0.18, 0.64, sa)
                z -= back_dip * w_b * t_top
            elif sa < -0.14 and abs(x) < 0.106:
                if v_wrap_front:
                    # Crisp V-shaped Angrakha wrap neckline
                    w_v = max(0.0, 1.0 - abs(x) / 0.100) * smoothstep(-0.14, -0.62, sa)
                    z -= (front_dip + 0.056) * w_v * t_top
                else:
                    w_f = smoothstep(0.106, 0.010, abs(x)) * smoothstep(-0.14, -0.60, sa)
                    z -= (front_dip + 0.036) * w_f * t_top
        return (x, y, z)

    bod_sec = [
        (waist_z,        0.0, -0.004, 0.129 + radius_pad, 0.089 + radius_pad, 0.004, 0.008),
        (waist_z + 0.052, 0.0, -0.005, 0.137 + radius_pad, 0.095 + radius_pad, 0.004, 0.011),
        (1.195,          0.0, -0.007, 0.151 + radius_pad, 0.105 + radius_pad, 0.004, 0.014),
        (1.268,          0.0, -0.004, 0.152 + radius_pad, 0.095 + radius_pad, 0.004, 0.010),
        (1.324,          0.0, -0.001, 0.138 + radius_pad, 0.078 + radius_pad, 0.003, 0.005),
        (1.348,          0.0,  0.001, 0.112 + radius_pad, 0.065 + radius_pad, 0.003, 0.003),
    ]
    body = create_loft_mesh(f"{name}_bodice", bod_sec, bodice_mat, segs=56, subdiv=1, sculpt_fn=sculpt_bodice)
    assign_weights(body, torso_weights)
    parts.append(body)

    if trim_mat is not None:
        neck_sec = [
            (1.341, 0.0, 0.000, 0.115 + radius_pad, 0.067 + radius_pad, 0.003, 0.003),
            (1.349, 0.0, 0.001, 0.112 + radius_pad, 0.066 + radius_pad, 0.003, 0.003),
        ]
        ntrim = create_loft_mesh(f"{name}_neck_trim", neck_sec, trim_mat, segs=56, subdiv=0, sculpt_fn=sculpt_bodice)
        assign_weights(ntrim, torso_weights)
        parts.append(ntrim)

    # Sleeves
    if sleeve_style == "full":
        for sx, sname in ((1.0, "L"), (-1.0, "R")):
            aw = arm_weights(sname)
            sl_pts = [
                ((sx * 0.128,  0.001, 1.328), 0.054 + radius_pad, 0.055 + radius_pad),
                ((sx * 0.160,  0.002, 1.302), 0.048 + radius_pad, 0.049 + radius_pad),
                ((sx * 0.178,  0.003, 1.242), 0.043 + radius_pad, 0.044 + radius_pad),
                ((sx * 0.192,  0.004, 1.164), 0.041 + radius_pad, 0.042 + radius_pad),
                ((sx * 0.206,  0.005, 1.072), 0.036 + radius_pad, 0.037 + radius_pad),
                ((sx * 0.222,  0.000, 0.985), 0.036 + radius_pad, 0.035 + radius_pad),
                ((sx * 0.236, -0.006, 0.895), 0.031 + radius_pad, 0.030 + radius_pad),
                ((sx * 0.242, -0.009, 0.858), 0.029 + radius_pad, 0.028 + radius_pad),
            ]
            sl_obj = create_tube_along_points(f"{name}_fullsleeve_{sname}", sl_pts, s_mat, segs=22, subdiv=1)
            assign_weights(sl_obj, aw)
            parts.append(sl_obj)

            if trim_mat is not None:
                cuff_pts = [
                    ((sx * 0.240, -0.008, 0.868), 0.031 + radius_pad, 0.030 + radius_pad),
                    ((sx * 0.244, -0.010, 0.840), 0.030 + radius_pad, 0.029 + radius_pad),
                ]
                cuff = create_tube_along_points(f"{name}_fullcuff_{sname}", cuff_pts, trim_mat, segs=22, subdiv=0)
                assign_weights(cuff, aw)
                parts.append(cuff)

    elif sleeve_style == "three_quarter":
        for sx, sname in ((1.0, "L"), (-1.0, "R")):
            aw = arm_weights(sname)
            sl_pts = [
                ((sx * 0.128,  0.001, 1.328), 0.054 + radius_pad, 0.055 + radius_pad),
                ((sx * 0.160,  0.002, 1.302), 0.048 + radius_pad, 0.049 + radius_pad),
                ((sx * 0.178,  0.003, 1.242), 0.043 + radius_pad, 0.044 + radius_pad),
                ((sx * 0.192,  0.004, 1.164), 0.041 + radius_pad, 0.042 + radius_pad),
                ((sx * 0.206,  0.005, 1.072), 0.037 + radius_pad, 0.038 + radius_pad),
                ((sx * 0.222,  0.000, 0.985), 0.037 + radius_pad, 0.036 + radius_pad),
                ((sx * 0.226, -0.002, 0.958), 0.036 + radius_pad, 0.035 + radius_pad),
            ]
            sl_obj = create_tube_along_points(f"{name}_3qsleeve_{sname}", sl_pts, s_mat, segs=22, subdiv=1)
            assign_weights(sl_obj, aw)
            parts.append(sl_obj)

            if trim_mat is not None:
                cuff_pts = [
                    ((sx * 0.224, -0.001, 0.968), 0.038 + radius_pad, 0.037 + radius_pad),
                    ((sx * 0.228, -0.003, 0.942), 0.037 + radius_pad, 0.036 + radius_pad),
                ]
                cuff = create_tube_along_points(f"{name}_3qcuff_{sname}", cuff_pts, trim_mat, segs=22, subdiv=0)
                assign_weights(cuff, aw)
                parts.append(cuff)

    # Optional back tie-string dori & tassels (for Design 07-02 Short Anarkali Suit)
    if back_dori:
        dm = dori_mat or trim_mat or MAT_GOLD_ZARI
        tm = tassel_mat or dm
        dori_z = 1.292
        dori_y = 0.088
        dori_pts = [
            ((-0.072, dori_y - 0.008, dori_z + 0.004), 0.0024, 0.0024),
            ((-0.036, dori_y + 0.000, dori_z + 0.001), 0.0022, 0.0022),
            (( 0.000, dori_y + 0.004, dori_z),         0.0032, 0.0032),
            (( 0.036, dori_y + 0.000, dori_z + 0.001), 0.0022, 0.0022),
            (( 0.072, dori_y - 0.008, dori_z + 0.004), 0.0024, 0.0024),
        ]
        dori = create_tube_along_points(f"{name}_back_dori", dori_pts, dm, segs=8, cap_start=True, cap_end=True, subdiv=0)
        assign_weights(dori, torso_weights)
        parts.append(dori)
        for ti, (tx, clen) in enumerate(((-0.011, 0.088), (0.011, 0.106))):
            tas = create_tassel_bell(f"{name}_back_tassel_{ti}", (tx, dori_y + 0.008, dori_z), 0.022, 0.0095, tm, cord_len=clen)
            assign_weights(tas, torso_weights)
            parts.append(tas)

    return parts


def build_waist_trim(name, mat, z_center=1.028, half_h=0.009, radius_pad=0.003):
    sec = [
        (z_center - half_h, 0.0, -0.004, 0.130 + radius_pad, 0.090 + radius_pad, 0.005, 0.008),
        (z_center,          0.0, -0.004, 0.132 + radius_pad, 0.092 + radius_pad, 0.005, 0.008),
        (z_center + half_h, 0.0, -0.004, 0.129 + radius_pad, 0.089 + radius_pad, 0.004, 0.008),
    ]
    wb = create_loft_mesh(f"{name}_waist_trim", sec, mat, segs=56, subdiv=0)
    assign_weights(wb, torso_weights)
    return wb


def build_fitted_churidar_or_trousers(name, mat, ankle_gathers=True):
    """Fitted lower-body churidar leggings (07-02) or tailored olive trousers (07-06) with zero leg clipping."""
    parts = []
    pant_waist = create_loft_mesh(
        f"{name}_pant_waist",
        [
            (0.780, 0.0,  0.006, 0.158, 0.104, 0.024, 0.005),
            (0.840, 0.0,  0.005, 0.163, 0.107, 0.027, 0.005),
            (0.890, 0.0,  0.004, 0.167, 0.109, 0.028, 0.005),
            (0.950, 0.0,  0.000, 0.142, 0.095, 0.010, 0.005),
            (1.005, 0.0, -0.004, 0.126, 0.086, 0.004, 0.005),
        ],
        mat, segs=44, subdiv=1,
    )
    assign_weights(pant_waist, torso_weights)
    parts.append(pant_waist)

    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        if ankle_gathers:
            # Churidar leggings with subtle gathered churi folds near the ankles!
            leg_pts = [
                ((sx * 0.086,  0.004, 0.875), 0.078, 0.082),
                ((sx * 0.088,  0.002, 0.680), 0.068, 0.072),
                ((sx * 0.087, -0.004, 0.460), 0.054, 0.056),
                ((sx * 0.086,  0.004, 0.280), 0.048, 0.050),
                ((sx * 0.086,  0.007, 0.190), 0.044, 0.046),
                ((sx * 0.086,  0.008, 0.162), 0.047, 0.049),
                ((sx * 0.086,  0.008, 0.136), 0.043, 0.045),
                ((sx * 0.086,  0.009, 0.110), 0.047, 0.049),
                ((sx * 0.086,  0.009, 0.084), 0.043, 0.045),
            ]
        else:
            # Clean tailored slim-fit trousers (07-06)
            leg_pts = [
                ((sx * 0.086,  0.004, 0.875), 0.080, 0.084),
                ((sx * 0.088,  0.002, 0.680), 0.070, 0.074),
                ((sx * 0.087, -0.004, 0.460), 0.057, 0.059),
                ((sx * 0.086,  0.005, 0.260), 0.051, 0.053),
                ((sx * 0.086,  0.008, 0.092), 0.045, 0.047),
            ]
        leg_obj = create_tube_along_points(f"{name}_pant_leg_{sname}", leg_pts, mat, segs=22, subdiv=1)
        assign_weights(leg_obj, trouser_leg_weights(sname))
        parts.append(leg_obj)
    return parts


def build_left_shoulder_dupatta(
    name,
    dup_mat,
    width=0.070,
    front_end_z=0.42,
    back_end_z=0.30,
    pleat_amp=0.0040,
    pleat_count=4,
    trail_strength=0.86,
):
    pw = width
    ctrl = [
        (( 0.202, -0.156, front_end_z), pw * 1.18, ( 0.42, -0.90, -0.02), 0.010),
        (( 0.178, -0.144, 0.760),       pw * 1.12, ( 0.40, -0.91,  0.00), 0.011),
        (( 0.146, -0.132, 1.020),       pw * 1.04, ( 0.36, -0.93,  0.04), 0.011),
        (( 0.120, -0.140, 1.210),       pw * 0.96, ( 0.30, -0.94,  0.14), 0.011),
        (( 0.106, -0.094, 1.320),       pw * 0.86, ( 0.36, -0.66,  0.65), 0.010),
        (( 0.108,  0.006, 1.364),       pw * 0.80, ( 0.28,  0.06,  0.95), 0.009),
        (( 0.118,  0.102, 1.265),       pw * 0.94, ( 0.28,  0.94,  0.16), 0.010),
        (( 0.140,  0.148, 1.030),       pw * 1.08, ( 0.26,  0.96,  0.00), 0.011),
        (( 0.168,  0.194, 0.760),       pw * 1.18, ( 0.24,  0.97, -0.02), 0.012),
        (( 0.194,  0.244, 0.520),       pw * 1.26, ( 0.22,  0.97, -0.04), 0.013),
        (( 0.212,  0.286, back_end_z),  pw * 1.32, ( 0.20,  0.98, -0.05), 0.013),
    ]
    dup = create_draped_dupatta_ribbon(
        f"{name}_dupatta", ctrl, dup_mat,
        across=19, thickness=0.0020, pleat_amp=pleat_amp, pleat_count=pleat_count, steps_per_seg=3, subdiv=1,
    )
    assign_weights(dup, lambda co: side_dupatta_weights(co, trail_strength))
    return [dup]


def make_anarkali_skirt_sections(z_waist=1.028, z_hem=0.044, hem_rx=0.380, hem_ry=0.312):
    return [
        (z_hem,   0.0,  0.004, hem_rx,        hem_ry,        0.038, 0.026),
        (0.160,   0.0,  0.004, hem_rx * 0.92, hem_ry * 0.91, 0.034, 0.024),
        (0.300,   0.0,  0.004, hem_rx * 0.82, hem_ry * 0.80, 0.030, 0.020),
        (0.450,   0.0,  0.005, hem_rx * 0.72, hem_ry * 0.69, 0.028, 0.018),
        (0.600,   0.0,  0.005, hem_rx * 0.62, hem_ry * 0.58, 0.026, 0.015),
        (0.750,   0.0,  0.005, hem_rx * 0.52, hem_ry * 0.47, 0.024, 0.012),
        (0.880,   0.0,  0.004, 0.178,         0.126,         0.020, 0.010),
        (0.960,   0.0,  0.000, 0.148,         0.102,         0.010, 0.008),
        (z_waist, 0.0, -0.004, 0.129,         0.089,         0.004, 0.008),
    ]


# ============================================================
# 4. SIX UNIQUE BATCH 07 ANARKALI & LONG INDIAN DRESS DESIGNS
# ============================================================

# ------------------------------------------------------------
# DESIGN 01: TRADITIONAL FLOOR-LENGTH ANARKALI (Cream/Ivory & Gold)
# ------------------------------------------------------------
def build_design_01_traditional():
    name = "anarkali_01_traditional"
    parts = []
    parts.extend(build_anarkali_bodice(
        name, MAT_01_BODICE, trim_mat=MAT_GOLD_ZARI, waist_z=1.028,
        front_dip=0.084, back_dip=0.142, sleeve_style="full",
    ))
    parts.append(build_waist_trim(name, MAT_GOLD_ZARI, z_center=1.028, half_h=0.008))

    skirt_sec = make_anarkali_skirt_sections(z_waist=1.028, z_hem=0.044, hem_rx=0.382, hem_ry=0.314)

    def sculpt_anarkali(x, y, z, ca, sa):
        t_hem = smoothstep(1.028, 0.044, z)
        ang = math.atan2(y, x)
        g = (
            math.sin(ang * 16.0 + 0.15) * 0.032
            + math.sin(ang * 26.0 - 0.35) * 0.012
            + math.cos(ang * 8.0 + z * 1.0) * 0.008
        ) * (0.12 + 0.88 * (t_hem ** 0.80))
        return (x * (1.0 + g), y * (1.0 + g), z)

    skirt = create_loft_mesh(f"{name}_skirt", skirt_sec, MAT_01_SKIRT, segs=108, subdiv=1, sculpt_fn=sculpt_anarkali)
    assign_weights(skirt, lambda co: anarkali_skirt_weights(co, 0.48, z_start=1.00))
    parts.append(skirt)

    parts.extend(build_left_shoulder_dupatta(
        name, MAT_01_DUP, width=0.072, front_end_z=0.36, back_end_z=0.28,
        pleat_amp=0.0040, pleat_count=4, trail_strength=0.88,
    ))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 02: SHORT ANARKALI SUIT (Peacock Teal Kurti + Churidar + Dupatta)
# ------------------------------------------------------------
def build_design_02_short_suit():
    name = "anarkali_02_short_suit"
    parts = []
    # Fitted peacock teal bodice with 3/4 sleeves and back tie-string dori & tassels
    parts.extend(build_anarkali_bodice(
        name, MAT_02_BODICE, trim_mat=MAT_GOLD_ZARI, waist_z=1.028,
        front_dip=0.088, back_dip=0.146, sleeve_style="three_quarter",
        back_dori=True, dori_mat=MAT_GOLD_ZARI, tassel_mat=MAT_TASSEL_TEAL,
    ))
    parts.append(build_waist_trim(name, MAT_GOLD_ZARI, z_center=1.028, half_h=0.008))

    # Matching fitted peacock teal churidar leggings
    parts.extend(build_fitted_churidar_or_trousers(name, MAT_02_CHURIDAR, ankle_gathers=True))

    # Knee-length flared Anarkali kurti skirt (z=1.028 -> z=0.495!)
    short_sec = [
        (0.495, 0.0,  0.005, 0.286, 0.236, 0.030, 0.020),
        (0.600, 0.0,  0.005, 0.254, 0.206, 0.028, 0.018),
        (0.720, 0.0,  0.005, 0.218, 0.172, 0.025, 0.015),
        (0.840, 0.0,  0.004, 0.184, 0.136, 0.022, 0.012),
        (0.945, 0.0,  0.001, 0.150, 0.104, 0.011, 0.008),
        (1.028, 0.0, -0.004, 0.130, 0.090, 0.004, 0.008),
    ]

    def sculpt_short_anarkali(x, y, z, ca, sa):
        t_hem = smoothstep(1.028, 0.495, z)
        ang = math.atan2(y, x)
        g = (math.sin(ang * 16.0 + 0.2) * 0.034 + math.sin(ang * 28.0) * 0.012) * (0.14 + 0.86 * (t_hem ** 0.78))
        return (x * (1.0 + g), y * (1.0 + g), z)

    short_skirt = create_loft_mesh(f"{name}_short_skirt", short_sec, MAT_02_SKIRT, segs=96, subdiv=1, sculpt_fn=sculpt_short_anarkali)
    assign_weights(short_skirt, lambda co: anarkali_skirt_weights(co, 0.42, z_start=1.00))
    parts.append(short_skirt)

    parts.extend(build_left_shoulder_dupatta(
        name, MAT_02_DUP, width=0.068, front_end_z=0.34, back_end_z=0.30,
        pleat_amp=0.0040, pleat_count=4, trail_strength=0.90,
    ))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 03: JACKET-LAYERED ANARKALI (Deep Maroon Inner + Embroidered Long Jacket)
# ------------------------------------------------------------
def build_design_03_jacket():
    name = "anarkali_03_jacket"
    parts = []

    # 1. INNER FLOOR-LENGTH DEEP MAROON ANARKALI DRESS (sleeveless bodice + full flared skirt)
    parts.extend(build_anarkali_bodice(
        f"{name}_inner", MAT_03_INNER_BOD, trim_mat=None, waist_z=1.028,
        front_dip=0.072, back_dip=0.092, sleeve_style="sleeveless", radius_pad=0.0,
    ))
    inner_sec = make_anarkali_skirt_sections(z_waist=1.028, z_hem=0.044, hem_rx=0.352, hem_ry=0.290)

    def sculpt_inner_maroon(x, y, z, ca, sa):
        t_hem = smoothstep(1.028, 0.044, z)
        ang = math.atan2(y, x)
        g = (math.sin(ang * 18.0) * 0.026 + math.sin(ang * 30.0) * 0.010) * (0.14 + 0.86 * (t_hem ** 0.82))
        return (x * (1.0 + g), y * (1.0 + g), z)

    inner_skirt = create_loft_mesh(f"{name}_inner_skirt", inner_sec, MAT_03_INNER_SKT, segs=96, subdiv=1, sculpt_fn=sculpt_inner_maroon)
    assign_weights(inner_skirt, lambda co: anarkali_skirt_weights(co, 0.42, z_start=1.00))
    parts.append(inner_skirt)

    # 2. SEPARATE OUTER OPEN-FRONT HEAVILY GOLD-EMBROIDERED LONG ETHNIC JACKET!
    # Wraps around shoulders, back, sides, and opens cleanly down the front center revealing the maroon inner anarkali!
    nr, nc = 22, 68
    jkt_mesh = bpy.data.meshes.new(f"{name}_jacket_shell")
    jkt_obj = bpy.data.objects.new(f"{name}_jacket_shell", jkt_mesh)
    bpy.context.collection.objects.link(jkt_obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    # Vertical profile from collar (z=1.348) -> chest -> waist (z=1.04) -> flared open jacket hem (z=0.145)
    # Physical clearance (+0.010..0.026m) outside inner dress so zero clipping ever occurs!
    jkt_profile = [
        # (z, cy, rx, ry, back_b, front_b, open_half_deg)
        (1.348,  0.001, 0.128, 0.075, 0.005, 0.004, 34.0),
        (1.318, -0.001, 0.155, 0.088, 0.005, 0.006, 26.0),
        (1.265, -0.004, 0.165, 0.106, 0.006, 0.012, 18.0),
        (1.195, -0.007, 0.163, 0.116, 0.006, 0.016, 12.0),
        (1.110, -0.005, 0.148, 0.105, 0.006, 0.012,  7.0),
        (1.055, -0.004, 0.140, 0.098, 0.006, 0.010,  5.0),  # Waist tie pinch point!
        (0.960,  0.000, 0.162, 0.116, 0.014, 0.010, 12.0),
        (0.860,  0.004, 0.194, 0.142, 0.024, 0.012, 18.0),
        (0.740,  0.005, 0.228, 0.176, 0.028, 0.014, 24.0),
        (0.600,  0.005, 0.264, 0.214, 0.032, 0.016, 29.0),
        (0.450,  0.005, 0.304, 0.252, 0.035, 0.019, 34.0),
        (0.300,  0.004, 0.344, 0.290, 0.038, 0.022, 38.0),
        (0.148,  0.004, 0.382, 0.326, 0.042, 0.025, 42.0),  # Stops above maroon floor hem (z=0.044)!
    ]

    grid = []
    for r_idx, (z_val, cy, rx, ry, back_b, front_b, open_deg) in enumerate(jkt_profile):
        v_frac = r_idx / float(len(jkt_profile) - 1)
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
                # Bust contour clearance
                for sx in (1.0, -1.0):
                    dx = (x - sx * 0.064) / 0.072
                    dz = (z_val - 1.195) / 0.075
                    d2 = dx * dx + dz * dz
                    if d2 < 1.0:
                        y -= ((1.0 - d2) ** 1.8) * 0.044
            else:
                y += back_b * (sa ** 1.4)
            # Subtle structured brocade jacket flare folds below waist
            if z_val < 1.04:
                t_h = smoothstep(1.04, 0.148, z_val)
                fold = math.sin(ang * 14.0) * 0.018 * t_h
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
    jkt_obj.data.materials.append(MAT_03_JACKET)
    mod = jkt_obj.modifiers.new("Subsurf", 'SUBSURF')
    mod.levels = 1
    mod.render_levels = 1
    bpy.context.view_layer.objects.active = jkt_obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    assign_weights(jkt_obj, lambda co: anarkali_skirt_weights(co, 0.36, z_start=1.02))
    parts.append(jkt_obj)

    # 3. 3/4 Heavily Gold-Embroidered Jacket Sleeves
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        aw = arm_weights(sname)
        sl_pts = [
            ((sx * 0.130,  0.001, 1.328), 0.056, 0.057),
            ((sx * 0.160,  0.002, 1.302), 0.050, 0.051),
            ((sx * 0.178,  0.003, 1.242), 0.045, 0.046),
            ((sx * 0.192,  0.004, 1.164), 0.043, 0.044),
            ((sx * 0.206,  0.005, 1.072), 0.039, 0.040),
            ((sx * 0.222,  0.000, 0.985), 0.038, 0.037),
            ((sx * 0.226, -0.002, 0.958), 0.037, 0.036),
        ]
        sl_obj = create_tube_along_points(f"{name}_jkt_sleeve_{sname}", sl_pts, MAT_03_JACKET_SLV, segs=22, subdiv=1)
        assign_weights(sl_obj, aw)
        parts.append(sl_obj)
        cuff_pts = [
            ((sx * 0.224, -0.001, 0.968), 0.039, 0.038),
            ((sx * 0.228, -0.003, 0.942), 0.038, 0.037),
        ]
        cuff = create_tube_along_points(f"{name}_jkt_cuff_{sname}", cuff_pts, MAT_GOLD_ZARI, segs=22, subdiv=0)
        assign_weights(cuff, aw)
        parts.append(cuff)

    # 4. Front Waist Tie-Up Dori Cord & Hanging Gold/Maroon Tassels!
    tie_z = 1.058
    tie_y = -0.116
    tie_pts = [
        ((-0.022, tie_y + 0.004, tie_z), 0.0028, 0.0028),
        (( 0.000, tie_y - 0.004, tie_z), 0.0038, 0.0038),
        (( 0.022, tie_y + 0.004, tie_z), 0.0028, 0.0028),
    ]
    tie_cord = create_tube_along_points(f"{name}_front_tie", tie_pts, MAT_GOLD_ZARI, segs=8, cap_start=True, cap_end=True, subdiv=0)
    assign_weights(tie_cord, torso_weights)
    parts.append(tie_cord)
    for ti, (tx, clen) in enumerate(((-0.014, 0.145), (0.014, 0.170))):
        tas = create_tassel_bell(f"{name}_front_tassel_{ti}", (tx, tie_y - 0.008, tie_z), 0.024, 0.010, MAT_GOLD_ZARI if ti == 0 else MAT_TASSEL_MAROON, cord_len=clen)
        assign_weights(tas, lambda co: anarkali_skirt_weights(co, 0.25, z_start=1.02))
        parts.append(tas)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 04: ANGRAKHA-STYLE ANARKALI (Dusty Rose/Mauve Wrap & Side Tassels)
# ------------------------------------------------------------
def build_design_04_angrakha():
    name = "anarkali_04_angrakha"
    parts = []
    # Wrap-front V-neck dusty rose bodice with full sleeves
    parts.extend(build_anarkali_bodice(
        name, MAT_04_BODICE, trim_mat=MAT_CHAMP_ZARI, waist_z=1.028,
        front_dip=0.090, back_dip=0.132, v_wrap_front=True, sleeve_style="full",
    ))
    parts.append(build_waist_trim(name, MAT_CHAMP_ZARI, z_center=1.028, half_h=0.008))

    # 3D Diagonal Angrakha Overlap Gold Piping sweeping from right shoulder across bust to left waist tie!
    wrap_ctrl = [
        ((-0.072, -0.088, 1.325), 0.010, (-0.28, -0.94, 0.18), 0.002),
        ((-0.032, -0.138, 1.245), 0.011, (-0.12, -0.98, 0.08), 0.002),
        (( 0.018, -0.146, 1.168), 0.011, ( 0.08, -0.99, 0.02), 0.002),
        (( 0.064, -0.120, 1.095), 0.011, ( 0.34, -0.94, 0.00), 0.002),
        (( 0.094, -0.090, 1.032), 0.010, ( 0.56, -0.82, 0.00), 0.002),
    ]
    wrap_trim = create_draped_dupatta_ribbon(
        f"{name}_angrakha_wrap_trim", wrap_ctrl, MAT_CHAMP_ZARI,
        across=7, thickness=0.0024, pleat_amp=0.0, pleat_count=1, steps_per_seg=3, subdiv=1,
    )
    assign_weights(wrap_trim, torso_weights)
    parts.append(wrap_trim)

    # 3D Side-Waist Angrakha Tie-Up Dori & Double Hanging Tassels on front-left waist (+x)!
    knot_pt = (0.098, -0.090, 1.028)
    for ti, (dx, dy, clen) in enumerate(((0.004, -0.006, 0.095), (0.018, -0.002, 0.140))):
        tas = create_tassel_bell(
            f"{name}_side_tassel_{ti}",
            (knot_pt[0] + dx, knot_pt[1] + dy, knot_pt[2]),
            0.024, 0.010, MAT_TASSEL_ROSE if ti == 0 else MAT_CHAMP_ZARI, cord_len=clen,
        )
        assign_weights(tas, lambda co: anarkali_skirt_weights(co, 0.28, z_start=1.00))
        parts.append(tas)

    # Floor-length flared dusty rose skirt
    skirt_sec = make_anarkali_skirt_sections(z_waist=1.028, z_hem=0.044, hem_rx=0.376, hem_ry=0.310)

    def sculpt_angrakha_skirt(x, y, z, ca, sa):
        t_hem = smoothstep(1.028, 0.044, z)
        ang = math.atan2(y, x)
        g = (math.sin(ang * 16.0 - 0.2) * 0.030 + math.sin(ang * 26.0) * 0.012) * (0.14 + 0.86 * (t_hem ** 0.82))
        return (x * (1.0 + g), y * (1.0 + g), z)

    skirt = create_loft_mesh(f"{name}_skirt", skirt_sec, MAT_04_SKIRT, segs=104, subdiv=1, sculpt_fn=sculpt_angrakha_skirt)
    assign_weights(skirt, lambda co: anarkali_skirt_weights(co, 0.46, z_start=1.00))
    parts.append(skirt)

    parts.extend(build_left_shoulder_dupatta(
        name, MAT_04_DUP, width=0.068, front_end_z=0.40, back_end_z=0.30,
        pleat_amp=0.0038, pleat_count=4, trail_strength=0.88,
    ))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 05: FLOOR-LENGTH FLARED ETHNIC GOWN (Deep Navy Sleeveless & Gold)
# ------------------------------------------------------------
def build_design_05_ethnic_gown():
    name = "anarkali_05_ethnic_gown"
    parts = []
    # Sleeveless richly gold-embroidered midnight navy bodice
    parts.extend(build_anarkali_bodice(
        name, MAT_05_BODICE, trim_mat=MAT_GOLD_ZARI, waist_z=1.028,
        front_dip=0.094, back_dip=0.144, sleeve_style="sleeveless",
    ))
    parts.append(build_waist_trim(name, MAT_GOLD_ZARI, z_center=1.028, half_h=0.009))

    # Grand voluminous floor-length midnight navy ethnic gown skirt
    skirt_sec = make_anarkali_skirt_sections(z_waist=1.028, z_hem=0.042, hem_rx=0.404, hem_ry=0.332)

    def sculpt_navy_gown(x, y, z, ca, sa):
        t_hem = smoothstep(1.028, 0.042, z)
        ang = math.atan2(y, x)
        g = (
            math.sin(ang * 14.0 + 0.1) * 0.036
            + math.sin(ang * 24.0 - 0.3) * 0.014
            + math.cos(ang * 7.0) * 0.009
        ) * (0.14 + 0.86 * (t_hem ** 0.84))
        return (x * (1.0 + g), y * (1.0 + g), z)

    skirt = create_loft_mesh(f"{name}_skirt", skirt_sec, MAT_05_SKIRT, segs=112, subdiv=1, sculpt_fn=sculpt_navy_gown)
    assign_weights(skirt, lambda co: anarkali_skirt_weights(co, 0.44, z_start=1.00))
    parts.append(skirt)

    parts.extend(build_left_shoulder_dupatta(
        name, MAT_05_DUP, width=0.072, front_end_z=0.38, back_end_z=0.28,
        pleat_amp=0.0042, pleat_count=4, trail_strength=0.92,
    ))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 06: ASYMMETRICAL INDO-WESTERN ANARKALI (Sage/Olive High-Low + Trousers)
# ------------------------------------------------------------
def build_design_06_asymmetrical():
    name = "anarkali_06_asymmetrical"
    parts = []
    # Fitted sage/olive bodice with embroidered yoke, V-back embroidery & 3/4 sleeves
    parts.extend(build_anarkali_bodice(
        name, MAT_06_BODICE, trim_mat=MAT_CHAMP_ZARI, waist_z=1.028,
        front_dip=0.084, back_dip=0.104, sleeve_style="three_quarter",
    ))

    # Matching fitted sage/olive tailored trousers (clearly visible beneath the high front hem!)
    parts.extend(build_fitted_churidar_or_trousers(name, MAT_06_TROUSERS, ankle_gathers=False))

    # Authentic 3D HIGH-LOW ASYMMETRICAL WATERFALL SKIRT!
    # Front center rises high (~z=0.56 above knees), sweeping diagonally down sides to flowing back train (~z=0.14)!
    n_rings = 14
    n_segs = 104
    mesh = bpy.data.meshes.new(f"{name}_asym_skirt")
    asym_obj = bpy.data.objects.new(f"{name}_asym_skirt", mesh)
    bpy.context.collection.objects.link(asym_obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    rings = []
    for ri in range(n_rings):
        t = ri / float(n_rings - 1)  # 0 = waist (z=1.028), 1 = asymmetrical bottom hem
        ring = []
        for si in range(n_segs):
            ang = math.pi * 0.5 + 2.0 * math.pi * si / n_segs
            ca, sa = math.cos(ang), math.sin(ang)
            # Target bottom hem Z varies smoothly with angle:
            # Front (sa = -1): high hem z = 0.555
            # Sides (sa = 0): sweeping waterfall points dipping to z = 0.285
            # Back (sa = +1): long flowing back tail z = 0.145 with subtle central dip/peak!
            front_to_back = 0.5 * (sa + 1.0)  # 0 at front (-y), 1 at back (+y)
            side_point = 0.065 * (ca * ca) * math.sin(front_to_back * math.pi)
            z_hem_ang = 0.555 * ((1.0 - front_to_back) ** 1.25) + 0.145 * (1.0 - (1.0 - front_to_back) ** 1.25) - side_point
            z = 1.028 * (1.0 - t) + z_hem_ang * t

            # Radial flare proportional to drop distance from waist (natural bias-cut waterfall drape!)
            drop = max(0.0, 1.028 - z)
            rx = 0.130 + 0.255 * (drop ** 0.92)
            ry = 0.090 + 0.215 * (drop ** 0.92)
            x = rx * ca
            y = (-0.004 * (1.0 - t) + 0.005 * t) + ry * sa
            if sa > 0.0:
                y += (0.005 + 0.028 * t) * (sa ** 1.4)
            else:
                y -= (0.008 + 0.014 * t) * ((-sa) ** 1.5)

            # Soft fluid georgette waterfall folds
            g = (math.sin(ang * 16.0 + 0.3) * 0.036 + math.sin(ang * 26.0 - 0.2) * 0.014) * (0.12 + 0.88 * (t ** 0.80))
            ring.append(bm.verts.new((x * (1.0 + g), y * (1.0 + g), z)))
        rings.append(ring)

    for ri in range(n_rings - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        v0 = 1.0 - ri / float(n_rings - 1)
        v1 = 1.0 - (ri + 1) / float(n_rings - 1)
        for si in range(n_segs):
            ni = (si + 1) % n_segs
            f = bm.faces.new((r0[si], r0[ni], r1[ni], r1[si]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (si / n_segs, v0)
            f.loops[1][uv_layer].uv = ((si + 1) / n_segs, v0)
            f.loops[2][uv_layer].uv = ((si + 1) / n_segs, v1)
            f.loops[3][uv_layer].uv = (si / n_segs, v1)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    asym_obj.data.materials.append(MAT_06_SKIRT)
    mod = asym_obj.modifiers.new("Subsurf", 'SUBSURF')
    mod.levels = 1
    mod.render_levels = 1
    bpy.context.view_layer.objects.active = asym_obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    assign_weights(asym_obj, lambda co: anarkali_skirt_weights(co, 0.50, z_start=1.00))
    parts.append(asym_obj)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# Build all 6 unique Batch 07 outfits!
outfit_01 = build_design_01_traditional()
outfit_02 = build_design_02_short_suit()
outfit_03 = build_design_03_jacket()
outfit_04 = build_design_04_angrakha()
outfit_05 = build_design_05_ethnic_gown()
outfit_06 = build_design_06_asymmetrical()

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
print(f"Exported Batch 07 Anarkali & Long Indian Dresses GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 5. RENDER BALANCED STUDIO 3D THUMBNAILS (3x2 ATLAS)
# ============================================================
OUTFIT_NAMES = [
    "anarkali_01_traditional",
    "anarkali_02_short_suit",
    "anarkali_03_jacket",
    "anarkali_04_angrakha",
    "anarkali_05_ethnic_gown",
    "anarkali_06_asymmetrical",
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

world = bpy.data.worlds.new("AnarkaliThumbWorld")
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
    if o.type == 'MESH' and o.name.startswith("anarkali_"):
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
print(f"Saved Batch 07 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")
