"""
Build Batch 01 — Kerala Traditional Sarees (6 distinct, wearable, fully rigged 3D sarees)
into assets/models/clothing/batch01_kerala_sarees.glb, using Sishna's exact 33-bone
SishnaRig armature and body measurements so every saree fits Sishna with zero clipping
and deforms naturally with cloth physics across Idle, Walk, Turn, Dance, Wave, and Sit.

V2 Realism Upgrade:
- Smooth, organic lower-body saree silhouette hugging the waist & hips, tapering gently
  along the thighs, and flowing naturally to the ankles (NO stiff faceted cone!).
- High-resolution 88-seg x 19-ring sculpted saree wrap + dedicated layered 3D front
  kuchi pleats with crisp fabric folds and subtle diagonal hip-wrap tension.
- Catmull-Rom spline-smoothed, body-cupped layered pallu/neriyathu curving organically
  from the right waist across the bust, over the left shoulder, and cascading down the back.
- Full PBR albedo + woven normal + roughness + per-texel METALLIC maps so golden Kasavu
  borders and woven bridal zari motifs gleam like real metallic zari while handloom
  cotton/silk bodies stay soft and authentic.
- Clean, closely tailored blouses (with sleek sleeves or sleeveless gold brocade) fitted
  to Sishna's exact anatomy with zero skin clipping.

Also renders a 3x2 studio thumbnail atlas of Sishna wearing each of the 6 actual 3D sarees
to assets/ui/saree_batch01_thumbs.png.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch01_saree_tex"
TMP_THUMBS = "/tmp/batch01_saree_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch01_kerala_sarees.glb"
OUT_ATLAS = "/workspace/assets/ui/saree_batch01_thumbs.png"
SISHNA_GLB = "/workspace/assets/models/sishna.glb"

os.makedirs(TMP_TEX, exist_ok=True)
os.makedirs(TMP_THUMBS, exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(OUT_ATLAS), exist_ok=True)


# ============================================================
# 0. PROCEDURAL HIGH-RES FABRIC PBR TEXTURE GENERATORS (ALBEDO + NORMAL + ROUGH + METAL)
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


def make_handloom_weave(h, w, warp_freq=1.35, weft_freq=1.45, slub_amp=0.28, seed=101):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    warp = np.sin(xx * warp_freq) * 0.5 + 0.5
    weft = np.sin(yy * weft_freq) * 0.5 + 0.5
    slub_h = value_noise_2d(h, w, 210, 22, seed=seed) - 0.5
    slub_v = value_noise_2d(h, w, 22, 210, seed=seed + 1) - 0.5
    micro = value_noise_2d(h, w, 128, 128, seed=seed + 2) - 0.5
    weave = warp * 0.34 + weft * 0.34 + (slub_h * 0.62 + slub_v * 0.38) * slub_amp + micro * 0.14
    return np.clip(weave, 0.0, 1.0)


def draw_gold_band(
    draw,
    metal_draw,
    w,
    y0,
    y1,
    gold_rgb=(196, 148, 44),
    highlight_rgb=(240, 202, 98),
    deep_rgb=(138, 96, 24),
    kara_rgb=(122, 42, 34),
    metal_val=215,
    temple_edge=False,
    stripes_only=False,
):
    if stripes_only:
        band_h = max(10, y1 - y0)
        s1 = max(5, int(band_h * 0.24))
        s2 = max(3, int(band_h * 0.13))
        stripes = [
            (y0, y0 + s2, (168, 126, 48), int(metal_val * 0.72)),
            (y0 + s2 + 7, y0 + s2 + 7 + s1, gold_rgb, metal_val),
            (y1 - s1 - s2 - 9, y1 - s2 - 9, gold_rgb, metal_val),
            (y1 - s2, y1, (158, 118, 44), int(metal_val * 0.72)),
        ]
        for sy0, sy1, col, mv in stripes:
            draw.rectangle([0, sy0, w, sy1], fill=(*col, 250))
            metal_draw.rectangle([0, sy0, w, sy1], fill=mv)
        return

    # Fine traditional Kerala kara pin-line above the kasavu border
    draw.rectangle([0, y0 - 11, w, y0 - 8], fill=(*kara_rgb, 210))
    draw.rectangle([0, y0 - 6, w, y0 - 3], fill=(*gold_rgb, 242))
    metal_draw.rectangle([0, y0 - 6, w, y0 - 3], fill=int(metal_val * 0.85))

    # Main woven metallic kasavu zari band
    draw.rectangle([0, y0, w, y1], fill=(*gold_rgb, 255))
    metal_draw.rectangle([0, y0, w, y1], fill=metal_val)

    # Crisp top highlight & bottom selvedge anchor
    draw.rectangle([0, y0, w, y0 + 3], fill=(*highlight_rgb, 250))
    draw.rectangle([0, y1 - 4, w, y1], fill=(*deep_rgb, 250))

    # Woven horizontal & vertical zari twill micro-striations
    for y in range(y0 + 4, y1 - 4, 3):
        c = highlight_rgb if (y // 3) % 2 == 0 else deep_rgb
        alpha = 72 if (y // 3) % 2 == 0 else 44
        draw.line([(0, y), (w, y)], fill=(*c, alpha), width=1)
    for x in range(0, w, 6):
        draw.line([(x, y0 + 2), (x, y1 - 2)], fill=(*highlight_rgb, 26), width=1)

    # Subtle woven diamond filigree inside wider borders
    band_h = y1 - y0
    if band_h >= 42:
        mid_y = (y0 + y1) // 2
        half_h = max(8, int(band_h * 0.28))
        step = 28
        for x in range(14, w, step):
            pts = [(x, mid_y - half_h), (x + 10, mid_y), (x, mid_y + half_h), (x - 10, mid_y)]
            draw.polygon(pts, outline=(*highlight_rgb, 175), width=2)
            draw.ellipse([x - 3, mid_y - 3, x + 3, mid_y + 3], fill=(*deep_rgb, 175))

    if temple_edge:
        step = 20
        for x in range(0, w, step):
            pts = [(x, y0), (x + step // 2, y0 - 16), (x + step, y0)]
            draw.polygon(pts, fill=(*gold_rgb, 250))
            metal_draw.polygon(pts, fill=metal_val)
            draw.line([(x, y0), (x + step // 2, y0 - 16), (x + step, y0)], fill=(*highlight_rgb, 210), width=1)
            draw.ellipse([x + step // 2 - 2, y0 - 20, x + step // 2 + 2, y0 - 16], fill=(*highlight_rgb, 245))
            metal_draw.ellipse([x + step // 2 - 2, y0 - 20, x + step // 2 + 2, y0 - 16], fill=metal_val)


def draw_bridal_zari_butti(draw, metal_draw, cx, cy, scale=1.0, metal_val=215):
    """Refined woven gold zari lotus-paisley bridal motif (crisp diamond & petal filigree)."""
    r_out = int(20 * scale)
    r_in = int(9 * scale)
    gold_main = (196, 148, 42, 240)
    gold_hi = (242, 204, 104, 248)
    gold_deep = (144, 102, 26, 225)

    # Outer 8-petal woven zari lotus rosette
    for k in range(8):
        ang = k * (math.pi * 2.0 / 8.0)
        px = cx + math.cos(ang) * r_out * 0.72
        py = cy + math.sin(ang) * r_out * 0.90
        pr = max(2, int(4.6 * scale))
        draw.ellipse([px - pr, py - pr, px + pr, py + pr], fill=gold_main, outline=gold_hi, width=1)
        metal_draw.ellipse([px - pr, py - pr, px + pr, py + pr], fill=metal_val)

    # Delicate upper temple-finial tip
    tip_pts = [
        (cx, cy - int(r_out * 1.42)),
        (cx + int(5 * scale), cy - int(r_out * 0.78)),
        (cx - int(5 * scale), cy - int(r_out * 0.78)),
    ]
    draw.polygon(tip_pts, fill=gold_hi)
    metal_draw.polygon(tip_pts, fill=metal_val)

    # Inner diamond zari core
    dia_pts = [
        (cx, cy - int(r_in * 1.25)),
        (cx + r_in, cy),
        (cx, cy + int(r_in * 1.25)),
        (cx - r_in, cy),
    ]
    draw.polygon(dia_pts, fill=gold_deep, outline=gold_hi, width=1)
    metal_draw.polygon(dia_pts, fill=metal_val)
    c_r = max(2, int(3.4 * scale))
    draw.ellipse([cx - c_r, cy - c_r, cx + c_r, cy + c_r], fill=gold_hi)


def generate_saree_texture_set(
    key,
    base_rgb,
    gold_rgb,
    gold_hi_rgb,
    base_rough=0.58,
    gold_rough=0.20,
    base_metal=0.0,
    gold_metal=0.84,
    border_frac=0.095,
    temple_edge=False,
    stripes_only=False,
    tissue_shimmer=False,
    bridal_motifs=False,
    slub_amp=0.30,
    normal_strength=1.15,
    seed=100,
):
    W, H = 1024, 1024
    weave = make_handloom_weave(H, W, warp_freq=1.35, weft_freq=1.45, slub_amp=slub_amp, seed=seed)
    soft_var = value_noise_2d(H, W, 12, 12, seed=seed + 10) - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

    # Subtle organic handloom tonal variation (NO artificial uniform vertical sine-stripe faceting!)
    u_norm = xx / W
    v_norm = 1.0 - yy / H
    # Very gentle occlusion only inside the front center kuchi pleat zone (u around 0.50)
    front_mask = np.exp(-(((u_norm - 0.50) / 0.085) ** 2))
    kuchi_ao = 1.0 - 0.055 * front_mask * (0.5 - 0.5 * np.cos((u_norm - 0.50) * math.pi * 2.0 * 32.0)) * (1.0 - 0.25 * v_norm)
    # Soft natural waist-to-hem gravity gradient
    hem_grad = 0.96 + 0.04 * (1.0 - np.abs(v_norm - 0.55) * 0.7)

    amp_w = 18.0 if tissue_shimmer else 13.0
    r = (base_rgb[0] + (weave - 0.5) * amp_w + soft_var * 7.0) * kuchi_ao * hem_grad
    g = (base_rgb[1] + (weave - 0.5) * amp_w + soft_var * 6.0) * kuchi_ao * hem_grad
    b = (base_rgb[2] + (weave - 0.5) * (amp_w * 0.85) + soft_var * 5.0) * kuchi_ao * hem_grad

    if tissue_shimmer:
        # Fine woven metallic gold tissue sheen threads
        t_warp = (np.sin(xx * 0.55) * 0.5 + 0.5) * (np.sin(yy * 0.45) * 0.5 + 0.5)
        damask = (np.sin(xx * 0.08 + np.sin(yy * 0.05) * 1.6) * np.cos(yy * 0.08)) * 0.5 + 0.5
        r += t_warp * 14.0 + damask * 14.0
        g += t_warp * 11.0 + damask * 11.0
        b += t_warp * 4.0 + damask * 3.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")

    # Per-texel metallic mask (1024x1024 -> downscaled to 512x512)
    metal_base_u8 = int(np.clip(base_metal * 255.0, 0, 255))
    metal_gold_u8 = int(np.clip(gold_metal * 255.0, 0, 255))
    metal_img = Image.new("L", (W, H), metal_base_u8)
    md = ImageDraw.Draw(metal_img)

    # Bottom kasavu border (UV v=0 is at y=H in PIL)
    border_px = int(H * border_frac)
    y0_b = H - border_px - 6
    y1_b = H - 3
    draw_gold_band(
        d, md, W, y0_b, y1_b,
        gold_rgb=gold_rgb,
        highlight_rgb=gold_hi_rgb,
        metal_val=metal_gold_u8,
        temple_edge=temple_edge,
        stripes_only=stripes_only,
    )

    if bridal_motifs:
        # Lower border row of woven bridal zari medallions
        for col in range(8):
            cx = int((col + 0.5) * W / 8)
            draw_bridal_zari_butti(d, md, cx, y0_b - 58, scale=1.18, metal_val=metal_gold_u8)
        # Scattered delicate woven zari buttis across the silk body
        for row in range(3):
            cy = int(H * (0.32 + row * 0.15))
            shift = (W // 20) if (row % 2 == 1) else 0
            for col in range(10):
                cx = (int((col + 0.5) * W / 10) + shift) % W
                draw_bridal_zari_butti(d, md, cx, cy, scale=0.44, metal_val=int(metal_gold_u8 * 0.92))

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

    # Combine handloom weave height with slight raised zari relief on metallic regions
    h512 = np.asarray(
        Image.fromarray(np.clip(weave * 255.0, 0, 255).astype(np.uint8), mode="L").resize((512, 512), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0
    h512_comb = np.clip(h512 * 0.82 + metal_arr * 0.18, 0.0, 1.0)
    height_to_normal_png(h512_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    # Per-texel roughness driven by metallic mask so gold zari is glossy while cotton stays matte!
    zari_blend = np.clip((metal_arr - base_metal) / max(0.08, gold_metal - base_metal), 0.0, 1.0)
    rough = base_rough * (1.0 - zari_blend) + gold_rough * zari_blend + (0.5 - h512) * 0.07
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(
        os.path.join(TMP_TEX, rough_file)
    )

    # Dedicated Pallu / Neriyathu PBR textures (512x1024 albedo + 512x512 metal/rough)
    PW, PH = 512, 1024
    pw_weave = make_handloom_weave(PH, PW, warp_freq=1.25, weft_freq=1.35, slub_amp=slub_amp, seed=seed + 50)
    px_u = np.linspace(0.0, 1.0, PW, dtype=np.float32)[None, :]
    # Subtle soft pleat shading matching our 5 longitudinal pallu pleats
    p_pleat = 1.0 - 0.045 * (0.5 + 0.5 * np.sin(px_u * math.pi * 2.0 * 5.0))
    pr = (base_rgb[0] + (pw_weave - 0.5) * amp_w) * p_pleat
    pg = (base_rgb[1] + (pw_weave - 0.5) * amp_w) * p_pleat
    pb = (base_rgb[2] + (pw_weave - 0.5) * (amp_w * 0.85)) * p_pleat
    if tissue_shimmer:
        pyy, pxx = np.mgrid[0:PH, 0:PW].astype(np.float32)
        tw = (np.sin(pxx * 0.5) * 0.5 + 0.5) * (np.sin(pyy * 0.45) * 0.5 + 0.5)
        pr += tw * 16.0
        pg += tw * 12.0
        pb += tw * 4.0

    pimg = Image.fromarray(np.clip(np.stack([pr, pg, pb], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    pd = ImageDraw.Draw(pimg, "RGBA")
    pmetal_img = Image.new("L", (PW, PH), metal_base_u8)
    pmd = ImageDraw.Draw(pmetal_img)

    # Crisp gold kasavu selvedge borders along BOTH left & right edges of the pallu
    edge_w = int(PW * (0.145 if border_frac >= 0.095 else (0.105 if not stripes_only else 0.075)))
    if stripes_only:
        for x_off in (8, 22, 34, PW - 40, PW - 28, PW - 14):
            pd.rectangle([x_off, 0, x_off + 6, PH], fill=(*gold_rgb, 248))
            pmd.rectangle([x_off, 0, x_off + 6, PH], fill=metal_gold_u8)
    else:
        pd.rectangle([0, 0, edge_w, PH], fill=(*gold_rgb, 255))
        pd.rectangle([PW - edge_w, 0, PW, PH], fill=(*gold_rgb, 255))
        pmd.rectangle([0, 0, edge_w, PH], fill=metal_gold_u8)
        pmd.rectangle([PW - edge_w, 0, PW, PH], fill=metal_gold_u8)
        pd.rectangle([edge_w + 4, 0, edge_w + 8, PH], fill=(*gold_hi_rgb, 245))
        pd.rectangle([PW - edge_w - 8, 0, PW - edge_w - 4, PH], fill=(*gold_hi_rgb, 245))
        pmd.rectangle([edge_w + 4, 0, edge_w + 8, PH], fill=metal_gold_u8)
        pmd.rectangle([PW - edge_w - 8, 0, PW - edge_w - 4, PH], fill=metal_gold_u8)
        # Woven zari shimmer lines along edges
        for y in range(0, PH, 4):
            pd.line([(0, y), (edge_w, y)], fill=(*gold_hi_rgb, 55), width=1)
            pd.line([(PW - edge_w, y), (PW, y)], fill=(*gold_hi_rgb, 55), width=1)

    # Horizontal kasavu end-bands (mundani) near hanging pallu tip (v near 1 -> y near 0 in PIL)
    if stripes_only:
        for y_s, h_s in ((16, 14), (38, 26), (74, 12), (96, 10), (116, 7)):
            pd.rectangle([0, y_s, PW, y_s + h_s], fill=(*gold_rgb, 250))
            pmd.rectangle([0, y_s, PW, y_s + h_s], fill=metal_gold_u8)
    else:
        end_band_h = int(PH * (0.14 if border_frac >= 0.095 else 0.105))
        draw_gold_band(
            pd, pmd, PW, 16, 16 + end_band_h,
            gold_rgb=gold_rgb, highlight_rgb=gold_hi_rgb,
            metal_val=metal_gold_u8, temple_edge=False,
        )
        pd.rectangle([0, 26 + end_band_h, PW, 40 + end_band_h], fill=(*gold_rgb, 250))
        pmd.rectangle([0, 26 + end_band_h, PW, 40 + end_band_h], fill=metal_gold_u8)
        pd.rectangle([0, 50 + end_band_h, PW, 60 + end_band_h], fill=(*gold_hi_rgb, 240))
        pmd.rectangle([0, 50 + end_band_h, PW, 60 + end_band_h], fill=metal_gold_u8)

    if bridal_motifs:
        for ym in (225, 345, 465):
            draw_bridal_zari_butti(pd, pmd, PW // 2, ym, scale=1.02, metal_val=metal_gold_u8)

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


def generate_gold_brocade_textures(key, base_rgb=(196, 148, 52), hi_rgb=(242, 204, 108), seed=601):
    W, H = 512, 512
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    weave = make_handloom_weave(H, W, warp_freq=1.5, weft_freq=1.5, slub_amp=0.16, seed=seed)
    diamond = np.abs(np.sin((xx + yy) * 0.14)) * np.abs(np.sin((xx - yy) * 0.14))
    pat = weave * 0.42 + diamond * 0.58

    r = base_rgb[0] * 0.80 + pat * (hi_rgb[0] - base_rgb[0] * 0.66)
    g = base_rgb[1] * 0.80 + pat * (hi_rgb[1] - base_rgb[1] * 0.66)
    b = base_rgb[2] * 0.80 + pat * (hi_rgb[2] - base_rgb[2] * 0.66)
    albedo_file = f"{key}_albedo.png"
    normal_file = f"{key}_normal.png"
    Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB").save(
        os.path.join(TMP_TEX, albedo_file)
    )
    height_to_normal_png(pat, os.path.join(TMP_TEX, normal_file), strength=1.85)
    return albedo_file, normal_file


# Rich authentic warm Kerala handloom cream/ivory tones with real metallic zari borders!
TEX_01 = generate_saree_texture_set(
    "kerala01_kasavu",
    base_rgb=(228, 217, 196),
    gold_rgb=(196, 146, 40),
    gold_hi_rgb=(242, 204, 98),
    base_rough=0.60,
    gold_rough=0.22,
    base_metal=0.0,
    gold_metal=0.84,
    border_frac=0.092,
    temple_edge=False,
    stripes_only=False,
    slub_amp=0.32,
    normal_strength=1.15,
    seed=101,
)
TEX_02 = generate_saree_texture_set(
    "kerala02_set",
    base_rgb=(232, 221, 200),
    gold_rgb=(202, 150, 38),
    gold_hi_rgb=(246, 208, 102),
    base_rough=0.46,
    gold_rough=0.18,
    base_metal=0.02,
    gold_metal=0.88,
    border_frac=0.132,
    temple_edge=True,
    stripes_only=False,
    slub_amp=0.24,
    normal_strength=1.08,
    seed=202,
)
TEX_03 = generate_saree_texture_set(
    "kerala03_cotton",
    base_rgb=(220, 208, 186),
    gold_rgb=(180, 138, 54),
    gold_hi_rgb=(218, 180, 92),
    base_rough=0.84,
    gold_rough=0.42,
    base_metal=0.0,
    gold_metal=0.48,
    border_frac=0.074,
    temple_edge=False,
    stripes_only=True,
    slub_amp=0.52,
    normal_strength=1.55,
    seed=303,
)
TEX_04 = generate_saree_texture_set(
    "kerala04_tissue",
    base_rgb=(222, 194, 138),
    gold_rgb=(208, 160, 52),
    gold_hi_rgb=(248, 218, 128),
    base_rough=0.30,
    gold_rough=0.18,
    base_metal=0.36,
    gold_metal=0.86,
    border_frac=0.118,
    temple_edge=False,
    stripes_only=False,
    tissue_shimmer=True,
    slub_amp=0.22,
    normal_strength=1.12,
    seed=404,
)
TEX_05 = generate_saree_texture_set(
    "kerala05_bridal",
    base_rgb=(232, 220, 198),
    gold_rgb=(204, 152, 36),
    gold_hi_rgb=(248, 212, 104),
    base_rough=0.38,
    gold_rough=0.17,
    base_metal=0.04,
    gold_metal=0.90,
    border_frac=0.140,
    temple_edge=True,
    stripes_only=False,
    bridal_motifs=True,
    slub_amp=0.20,
    normal_strength=1.15,
    seed=505,
)
TEX_06 = generate_saree_texture_set(
    "kerala06_contemp",
    base_rgb=(229, 219, 202),
    gold_rgb=(196, 148, 48),
    gold_hi_rgb=(238, 198, 98),
    base_rough=0.48,
    gold_rough=0.22,
    base_metal=0.02,
    gold_metal=0.82,
    border_frac=0.078,
    temple_edge=False,
    stripes_only=True,
    slub_amp=0.22,
    normal_strength=1.02,
    seed=606,
)
TEX_BROCADE = generate_gold_brocade_textures("kerala_gold_brocade", seed=707)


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
    roughness=0.5,
    metallic=0.0,
    sheen=0.35,
    alpha=1.0,
    tex_file=None,
    normal_file=None,
    rough_file=None,
    metal_file=None,
    uv_scale=(1.0, 1.0),
    normal_strength=0.60,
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


# Shared metallic trim & brocade materials
MAT_GOLD_KASAVU = make_cloth_mat(
    "Mat_Kerala_GoldKasavu", (0.80, 0.58, 0.18), roughness=0.20, metallic=0.84, sheen=0.28,
    tex_file=TEX_BROCADE[0], normal_file=TEX_BROCADE[1], uv_scale=(2.2, 2.2), normal_strength=0.52,
)
MAT_GOLD_KASAVU_MATTE = make_cloth_mat(
    "Mat_Kerala_GoldCottonTrim", (0.74, 0.56, 0.24), roughness=0.40, metallic=0.48, sheen=0.20,
    normal_file=TEX_03[1], uv_scale=(3.0, 3.0), normal_strength=0.46, direct_tex=False,
)
MAT_GOLD_BROCADE_BLOUSE = make_cloth_mat(
    "Mat_Kerala06_GoldBrocadeBlouse", (1.0, 1.0, 1.0), roughness=0.26, metallic=0.68, sheen=0.34,
    tex_file=TEX_BROCADE[0], normal_file=TEX_BROCADE[1], uv_scale=(3.4, 3.4), normal_strength=0.72,
)
MAT_TASSEL_CREAM = make_cloth_mat(
    "Mat_Kerala_TasselCream", (0.87, 0.81, 0.70), roughness=0.68, metallic=0.04, sheen=0.25,
)
MAT_TASSEL_GOLD = make_cloth_mat(
    "Mat_Kerala_TasselGold", (0.84, 0.64, 0.22), roughness=0.25, metallic=0.78, sheen=0.25,
)

# Per-design Skirt, Blouse, and Pallu materials (with per-texel metallic + roughness maps!)
MAT_01_SKIRT = make_cloth_mat(
    "Mat_Kerala01_Skirt", roughness=0.60, metallic=0.0, sheen=0.35,
    tex_file=TEX_01[0], normal_file=TEX_01[1], rough_file=TEX_01[2], metal_file=TEX_01[3], normal_strength=0.55,
)
MAT_01_BLOUSE = make_cloth_mat(
    "Mat_Kerala01_Blouse", (0.88, 0.82, 0.72), roughness=0.56, metallic=0.0, sheen=0.34,
    normal_file=TEX_01[1], uv_scale=(3.0, 3.0), normal_strength=0.46, direct_tex=False,
)
MAT_01_PALLU = make_cloth_mat(
    "Mat_Kerala01_Pallu", roughness=0.56, metallic=0.0, sheen=0.38,
    tex_file=TEX_01[4], normal_file=TEX_01[1], rough_file=TEX_01[6], metal_file=TEX_01[5], normal_strength=0.50,
)

MAT_02_SKIRT = make_cloth_mat(
    "Mat_Kerala02_Skirt", roughness=0.46, metallic=0.02, sheen=0.48,
    tex_file=TEX_02[0], normal_file=TEX_02[1], rough_file=TEX_02[2], metal_file=TEX_02[3], normal_strength=0.50,
)
MAT_02_BLOUSE = make_cloth_mat(
    "Mat_Kerala02_Blouse", (0.90, 0.84, 0.74), roughness=0.44, metallic=0.02, sheen=0.45,
    normal_file=TEX_02[1], uv_scale=(3.0, 3.0), normal_strength=0.42, direct_tex=False,
)
MAT_02_PALLU = make_cloth_mat(
    "Mat_Kerala02_Pallu", roughness=0.44, metallic=0.02, sheen=0.50,
    tex_file=TEX_02[4], normal_file=TEX_02[1], rough_file=TEX_02[6], metal_file=TEX_02[5], normal_strength=0.48,
)

MAT_03_SKIRT = make_cloth_mat(
    "Mat_Kerala03_Skirt", roughness=0.84, metallic=0.0, sheen=0.14,
    tex_file=TEX_03[0], normal_file=TEX_03[1], rough_file=TEX_03[2], metal_file=TEX_03[3], normal_strength=0.72,
)
MAT_03_BLOUSE = make_cloth_mat(
    "Mat_Kerala03_Blouse", (0.85, 0.79, 0.69), roughness=0.84, metallic=0.0, sheen=0.12,
    normal_file=TEX_03[1], uv_scale=(3.4, 3.4), normal_strength=0.66, direct_tex=False,
)
MAT_03_PALLU = make_cloth_mat(
    "Mat_Kerala03_Pallu", roughness=0.82, metallic=0.0, sheen=0.14,
    tex_file=TEX_03[4], normal_file=TEX_03[1], rough_file=TEX_03[6], metal_file=TEX_03[5], normal_strength=0.68,
)

MAT_04_SKIRT = make_cloth_mat(
    "Mat_Kerala04_TissueSkirt", roughness=0.30, metallic=0.36, sheen=0.65,
    tex_file=TEX_04[0], normal_file=TEX_04[1], rough_file=TEX_04[2], metal_file=TEX_04[3], normal_strength=0.50,
)
MAT_04_BLOUSE = make_cloth_mat(
    "Mat_Kerala04_TissueBlouse", (0.84, 0.71, 0.46), roughness=0.28, metallic=0.42, sheen=0.62,
    normal_file=TEX_04[1], uv_scale=(3.2, 3.2), normal_strength=0.48, direct_tex=False,
)
MAT_04_PALLU = make_cloth_mat(
    "Mat_Kerala04_TissuePallu", roughness=0.26, metallic=0.40, sheen=0.72, alpha=0.88,
    tex_file=TEX_04[4], normal_file=TEX_04[1], rough_file=TEX_04[6], metal_file=TEX_04[5], normal_strength=0.46,
)

MAT_05_SKIRT = make_cloth_mat(
    "Mat_Kerala05_BridalSkirt", roughness=0.38, metallic=0.04, sheen=0.58,
    tex_file=TEX_05[0], normal_file=TEX_05[1], rough_file=TEX_05[2], metal_file=TEX_05[3], normal_strength=0.54,
)
MAT_05_BLOUSE = make_cloth_mat(
    "Mat_Kerala05_BridalBlouse", (0.90, 0.84, 0.73), roughness=0.38, metallic=0.06, sheen=0.52,
    normal_file=TEX_05[1], uv_scale=(3.0, 3.0), normal_strength=0.44, direct_tex=False,
)
MAT_05_PALLU = make_cloth_mat(
    "Mat_Kerala05_BridalPallu", roughness=0.36, metallic=0.05, sheen=0.60,
    tex_file=TEX_05[4], normal_file=TEX_05[1], rough_file=TEX_05[6], metal_file=TEX_05[5], normal_strength=0.52,
)

MAT_06_SKIRT = make_cloth_mat(
    "Mat_Kerala06_ContempSkirt", roughness=0.48, metallic=0.02, sheen=0.44,
    tex_file=TEX_06[0], normal_file=TEX_06[1], rough_file=TEX_06[2], metal_file=TEX_06[3], normal_strength=0.48,
)
MAT_06_PALLU = make_cloth_mat(
    "Mat_Kerala06_ContempPallu", roughness=0.46, metallic=0.02, sheen=0.46,
    tex_file=TEX_06[4], normal_file=TEX_06[1], rough_file=TEX_06[6], metal_file=TEX_06[5], normal_strength=0.48,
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
    """Smoothly interpolate (point, half_width, normal_hint, cup_depth) via Catmull-Rom spline."""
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
    """
    Smooth Catmull-Rom draped pallu cloth with body-hugging concave cupping and
    realistic overlapping knife-pleat folds (or billowing open folds for Tissue saree).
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

        # Pleats are tighter over shoulder (v ~ 0.45) and fan softly down the trailing back!
        tail_relax = 1.0 + 0.55 * smoothstep(0.55, 1.0, v_frac)

        ring = []
        for k in range(across):
            s = -1.0 + 2.0 * k / (across - 1)
            # Concave cupping hugs torso/bust/shoulder so edges never float off the body
            cup = -(s * s) * cup_depth
            if open_drape:
                # Soft organic billowing waves for flowing open tissue pallu
                phase = s * math.pi * 2.6 + math.sin(v_frac * math.pi * 2.0) * 0.45
                fold = (math.sin(phase) * 0.75 + math.sin(phase * 2.0) * 0.25) * pleat_amp * tail_relax * (1.0 - 0.18 * s * s)
            else:
                # Asymmetric overlapping knife-edge pleats (layered cloth look!)
                ph = s * math.pi * pleat_count
                fold = (math.sin(ph) + 0.34 * math.sin(2.0 * ph)) * pleat_amp * tail_relax * (1.0 - 0.22 * s * s)
            pos = p + side * (s * hw) + out_n * (cup + fold + thickness * 0.5)
            ring.append(bm.verts.new(pos))

        for k in range(across - 2, 0, -1):
            s = -1.0 + 2.0 * k / (across - 1)
            cup = -(s * s) * cup_depth
            if open_drape:
                phase = s * math.pi * 2.6 + math.sin(v_frac * math.pi * 2.0) * 0.45
                fold = (math.sin(phase) * 0.65 + math.sin(phase * 2.0) * 0.20) * pleat_amp * tail_relax * (1.0 - 0.18 * s * s)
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


def create_front_pleat_panel(name, skirt_sec, mat, n_pleats=5, pleat_depth=0.014, subdiv=1):
    """
    Real 3D layered center-front kuchi pleat panel tucked cleanly at the waist and
    fanning gracefully down to the ankle hem with crisp overlapping accordion folds.
    """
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
        # Pleats gather narrowly at the waist tuck and fan naturally toward the hem
        half_w = 0.056 + 0.064 * (t_down ** 0.85)
        depth_here = pleat_depth * (0.25 + 0.75 * (t_down ** 0.7))
        ring = []
        for k in range(across):
            s = -1.0 + 2.0 * k / (across - 1)
            x = cx + 0.008 + s * half_w
            # Follow underlying saree ellipse curvature at front (sa ~ -1)
            nx_ratio = max(-0.92, min(0.92, x / max(0.05, rx)))
            sa = -math.sqrt(max(0.05, 1.0 - nx_ratio * nx_ratio))
            ca = nx_ratio
            base_y = cy + ry * sa - front_b * ((-sa) ** 1.6) * (0.68 + 0.32 * (1.0 - ca * ca))
            # Crisp asymmetric overlapping knife-pleat folds
            ph = (k / float(across - 1)) * n_pleats * math.pi * 2.0
            knife = math.sin(ph) + 0.42 * math.sin(2.0 * ph) + 0.14 * math.sin(3.0 * ph)
            edge_fade = smoothstep(1.0, 0.86, abs(s))
            # Stand cleanly proud of inner wrap so zero z-fighting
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
            # Map U around 0.42..0.58 so kasavu border & motifs align 1:1 with the skirt!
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
# 3. PARAMETRIC REALISTIC KERALA SAREE BUILDER (V2 COUTURE DRAPE)
# ============================================================
def build_kerala_saree(
    name,
    skirt_mat,
    blouse_mat,
    pallu_mat,
    border_mat,
    tassel_mat,
    sleeveless=False,
    sleeve_len_z=1.204,
    sleeve_cuff_h=0.020,
    sleeve_ornate=False,
    back_neck_dip=0.100,
    front_neck_dip=0.082,
    blouse_hem_z=1.084,
    skirt_flare=1.0,
    pleat_depth=0.015,
    n_front_pleats=5,
    border_band_h=0.072,
    pallu_end_z=0.45,
    pallu_width=0.084,
    open_flowing_pallu=False,
    bridal_back_trim=False,
):
    parts = []

    # ---- A. CLOSELY TAILORED 3D BLOUSE (CHOLI) FITTED TO SISHNA'S EXACT ANATOMY ----
    def sculpt_blouse(x, y, z, ca, sa):
        if sa < -0.08:
            for sx in (1.0, -1.0):
                dx = (x - sx * 0.064) / 0.067
                dz = (z - 1.195) / 0.070
                d2 = dx * dx + dz * dz
                if d2 < 1.0:
                    y -= ((1.0 - d2) ** 1.85) * 0.041
        if z > 1.275:
            t_top = smoothstep(1.275, 1.352, z)
            # Back U-neck cutout
            if sa > 0.20 and abs(x) < 0.094:
                w_b = smoothstep(0.094, 0.012, abs(x)) * smoothstep(0.20, 0.70, sa)
                z -= back_neck_dip * w_b * t_top
            # Front graceful scoop neckline exposing collarbones naturally
            elif sa < -0.20 and abs(x) < 0.092:
                w_f = smoothstep(0.092, 0.012, abs(x)) * smoothstep(-0.20, -0.70, sa)
                z -= front_neck_dip * w_f * t_top
            if sleeveless and abs(ca) > 0.62:
                arm_in = smoothstep(0.62, 0.96, abs(ca)) * t_top
                x *= (1.0 - 0.16 * arm_in)
        return (x, y, z)

    top_rx = 0.120 if sleeveless else 0.148
    blouse_sec = [
        (blouse_hem_z,         0.0, -0.005, 0.129, 0.089, 0.003, 0.008),
        (blouse_hem_z + 0.045, 0.0, -0.005, 0.138, 0.097, 0.004, 0.011),
        (1.195,                0.0, -0.007, 0.150, 0.104, 0.004, 0.014),
        (1.268,                0.0, -0.004, 0.154, 0.095, 0.004, 0.010),
        (1.324,                0.0, -0.001, top_rx, 0.079, 0.003, 0.005),
        (1.350,                0.0,  0.001, 0.110 if sleeveless else 0.120, 0.066, 0.003, 0.003),
    ]
    blouse_body = create_loft_mesh(
        f"{name}_blouse", blouse_sec, blouse_mat, segs=56, subdiv=1, sculpt_fn=sculpt_blouse
    )
    assign_weights(blouse_body, torso_weights)
    parts.append(blouse_body)

    if bridal_back_trim:
        btrim = create_loft_mesh(
            f"{name}_bnecktrim",
            [
                (1.341, 0.0, 0.001, 0.122, 0.068, 0.004, 0.004),
                (1.352, 0.0, 0.001, 0.118, 0.066, 0.004, 0.004),
            ],
            border_mat, segs=48, subdiv=0, sculpt_fn=sculpt_blouse,
        )
        assign_weights(btrim, torso_weights)
        parts.append(btrim)

    # Sleek fitted short sleeves wrapping seamlessly over the deltoid (zero shoulder skin gap!)
    if not sleeveless:
        for sx, sname in ((1.0, "L"), (-1.0, "R")):
            aw = arm_weights(sname)
            slv_pts = [
                ((sx * 0.116, 0.001, 1.338), 0.0440, 0.0430),
                ((sx * 0.144, 0.002, 1.326), 0.0525, 0.0505),
                ((sx * 0.163, 0.002, 1.300), 0.0485, 0.0475),
                ((sx * 0.174, 0.003, (1.300 + sleeve_len_z) * 0.5), 0.0455, 0.0450),
                ((sx * 0.182, 0.004, sleeve_len_z), 0.0435, 0.0435),
            ]
            slv = create_tube_along_points(f"{name}_slv_{sname}", slv_pts, blouse_mat, segs=22, subdiv=1)
            assign_weights(slv, aw)
            parts.append(slv)

            cuff_pts = [
                ((sx * 0.177, 0.004, sleeve_len_z + sleeve_cuff_h), 0.0452, 0.0452),
                ((sx * 0.183, 0.004, sleeve_len_z - 0.002), 0.0448, 0.0448),
            ]
            cuff = create_tube_along_points(f"{name}_cuff_{sname}", cuff_pts, border_mat, segs=22, subdiv=0)
            assign_weights(cuff, aw)
            parts.append(cuff)

            if sleeve_ornate:
                mid_pts = [
                    ((sx * 0.166, 0.003, sleeve_len_z + sleeve_cuff_h + 0.032), 0.0458, 0.0458),
                    ((sx * 0.173, 0.003, sleeve_len_z + sleeve_cuff_h + 0.010), 0.0452, 0.0452),
                ]
                orn = create_tube_along_points(f"{name}_orn_{sname}", mid_pts, border_mat, segs=22, subdiv=0)
                assign_weights(orn, aw)
                parts.append(orn)

    # ---- B. ORGANIC DRAPED SAREE SKIRT / MUNDU (HUGS HIPS, GRACEFUL TAPER, FLUID HEM!) ----
    sf = skirt_flare
    # 16 dense vertical rings from ankle hem (0.044) to natural saree waist (1.008)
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
        # Soft, organic low-frequency cloth drape waves toward the hem (zero faceted striping!)
        soft_drape = (
            math.sin(ang * 5.0 + z * 1.6) * 0.010
            + math.sin(ang * 8.0 - z * 1.1 + 0.7) * 0.005
        ) * (t_hem ** 1.25)
        # Subtle asymmetric diagonal hip tension fold pulling from right hip to left waist
        diag_fold = math.sin((z * 11.0 + x * 7.5)) * 0.0032 * smoothstep(0.55, 0.88, z) * smoothstep(1.00, 0.90, z)
        r_scale = 1.0 + soft_drape + diag_fold
        x *= r_scale
        y *= r_scale
        return (x, y, z)

    skirt_obj = create_loft_mesh(
        f"{name}_skirt", skirt_sec, skirt_mat, segs=84, subdiv=1, sculpt_fn=sculpt_skirt
    )
    assign_weights(skirt_obj, dress_skirt_weights)
    parts.append(skirt_obj)

    # Dedicated 3D layered center-front kuchi pleat panel (real depth & crisp vertical folds!)
    pleat_panel = create_front_pleat_panel(
        f"{name}_kuchi_pleats", skirt_sec, skirt_mat, n_pleats=n_front_pleats, pleat_depth=pleat_depth * 1.18, subdiv=1
    )
    assign_weights(pleat_panel, dress_skirt_weights)
    parts.append(pleat_panel)

    # Soft tucked saree waistband roll (always matches saree body fabric, never a gold belt!)
    waist_tuck_mat = MAT_06_SKIRT if sleeveless else blouse_mat
    waist_roll = create_loft_mesh(
        f"{name}_waist_tuck",
        [
            (0.992, 0.0, -0.003, 0.130, 0.089, 0.005, 0.008),
            (1.005, 0.0, -0.004, 0.128, 0.088, 0.004, 0.009),
            (1.016, 0.0, -0.004, 0.124, 0.085, 0.003, 0.007),
        ],
        waist_tuck_mat, segs=56, subdiv=1,
    )
    assign_weights(waist_roll, torso_weights)
    parts.append(waist_roll)

    # ---- C. ICONIC KERALA DIAGONAL BACK-WRAP GOLD KASAVU BORDER RIBBON (FLUSH ON BACK!) ----
    diag_ctrl = []
    for k in range(10):
        u = k / 9.0
        z_d = 0.09 + u * 0.74
        # Sweep cleanly across the back of the saree (from lower-left-back to upper-right-back)
        ang = math.radians(122.0 - u * 74.0)
        t_low = smoothstep(0.65, 0.044, z_d)
        rx_d = 0.173 * (1.0 - t_low) + (0.220 * sf) * t_low + 0.0025
        ry_d = 0.118 * (1.0 - t_low) + (0.165 * sf) * t_low + 0.0035
        px = -math.cos(ang) * rx_d
        py = math.sin(ang) * ry_d + 0.022 * (max(0.0, math.sin(ang)) ** 1.4)
        nh = (-math.cos(ang), max(0.35, math.sin(ang)), 0.03)
        diag_ctrl.append(((px, py, z_d), border_band_h * 0.34, nh, 0.004))
    diag_rib = create_draped_pallu(
        f"{name}_diag_border", diag_ctrl, border_mat, across=7, thickness=0.0020,
        pleat_amp=0.0, pleat_count=1, open_drape=False, steps_per_seg=2, subdiv=1,
    )
    assign_weights(diag_rib, dress_skirt_weights)
    parts.append(diag_rib)

    # ---- D. NATURAL LAYERED 3D DRAPED PALLU / NERIYATHU (CURVES SMOOTHLY OVER BUST & SHOULDER!) ----
    if open_flowing_pallu:
        # Wide, airy, softly billowing open tissue pallu
        pallu_ctrl = [
            ((-0.138, -0.028, 0.968), 0.072, (-0.82, -0.55, 0.00), 0.012),
            ((-0.092, -0.092, 1.045), 0.096, (-0.48, -0.87, 0.00), 0.016),
            ((-0.022, -0.140, 1.135), 0.116, (-0.12, -0.99, 0.05), 0.018),
            (( 0.044, -0.152, 1.218), 0.114, ( 0.18, -0.97, 0.14), 0.018),
            (( 0.092, -0.096, 1.312), 0.094, ( 0.42, -0.66, 0.62), 0.015),
            (( 0.105,  0.004, 1.356), 0.088, ( 0.32,  0.06, 0.95), 0.012),
            (( 0.106,  0.092, 1.268), 0.124, ( 0.28,  0.94, 0.18), 0.014),
            (( 0.098,  0.122, 1.070), 0.156, ( 0.22,  0.97, 0.00), 0.016),
            (( 0.088,  0.144, 0.820), 0.176, ( 0.16,  0.98, 0.00), 0.018),
            (( 0.078,  0.168, 0.540), 0.186, ( 0.12,  0.99, -0.03), 0.018),
            (( 0.072,  0.188, pallu_end_z), 0.194, ( 0.10,  0.99, -0.05), 0.018),
        ]
        pallu_obj = create_draped_pallu(
            f"{name}_pallu", pallu_ctrl, pallu_mat, across=21, thickness=0.0022,
            pleat_amp=0.0075, pleat_count=4, open_drape=True, steps_per_seg=3, subdiv=1,
        )
    else:
        pw = pallu_width
        # Broad, natural pleated traditional Kerala pallu hugging waist -> bust -> left shoulder -> back
        pallu_ctrl = [
            ((-0.140, -0.026, 0.964), pw * 0.94, (-0.82, -0.55, 0.00), 0.012),
            ((-0.094, -0.092, 1.042), pw * 1.18, (-0.48, -0.87, 0.00), 0.015),
            ((-0.022, -0.142, 1.136), pw * 1.34, (-0.12, -0.99, 0.05), 0.018),
            (( 0.044, -0.152, 1.220), pw * 1.20, ( 0.18, -0.97, 0.14), 0.017),
            (( 0.090, -0.096, 1.314), pw * 0.92, ( 0.40, -0.66, 0.63), 0.014),
            (( 0.102,  0.004, 1.356), pw * 0.84, ( 0.28,  0.06, 0.95), 0.011),
            (( 0.103,  0.090, 1.270), pw * 0.94, ( 0.26,  0.94, 0.18), 0.012),
            (( 0.100,  0.118, 1.090), pw * 1.02, ( 0.22,  0.97, 0.00), 0.013),
            (( 0.096,  0.138, 0.880), pw * 1.10, ( 0.18,  0.98, 0.00), 0.014),
            (( 0.092,  0.158, 0.670), pw * 1.16, ( 0.14,  0.99, -0.03), 0.014),
            (( 0.088,  0.176, pallu_end_z), pw * 1.22, ( 0.12,  0.99, -0.04), 0.015),
        ]
        pallu_obj = create_draped_pallu(
            f"{name}_pallu", pallu_ctrl, pallu_mat, across=19, thickness=0.0028,
            pleat_amp=0.0048, pleat_count=5, open_drape=False, steps_per_seg=3, subdiv=1,
        )
    assign_weights(pallu_obj, pallu_weights)
    parts.append(pallu_obj)

    # ---- E. 3D KNOTTED PALLU TASSEL FRINGES (KUNCHALAM) ----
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
# 4. BUILD ALL 6 DISTINCT BATCH 01 KERALA SAREES
# ============================================================
saree_01 = build_kerala_saree(
    "saree_kerala_01_kasavu",
    skirt_mat=MAT_01_SKIRT,
    blouse_mat=MAT_01_BLOUSE,
    pallu_mat=MAT_01_PALLU,
    border_mat=MAT_GOLD_KASAVU,
    tassel_mat=MAT_TASSEL_CREAM,
    sleeveless=False,
    sleeve_len_z=1.206,
    sleeve_cuff_h=0.018,
    back_neck_dip=0.095,
    front_neck_dip=0.080,
    blouse_hem_z=1.084,
    skirt_flare=0.98,
    pleat_depth=0.015,
    n_front_pleats=5,
    border_band_h=0.072,
    pallu_end_z=0.47,
    pallu_width=0.082,
)

saree_02 = build_kerala_saree(
    "saree_kerala_02_set",
    skirt_mat=MAT_02_SKIRT,
    blouse_mat=MAT_02_BLOUSE,
    pallu_mat=MAT_02_PALLU,
    border_mat=MAT_GOLD_KASAVU,
    tassel_mat=MAT_TASSEL_GOLD,
    sleeveless=False,
    sleeve_len_z=1.196,
    sleeve_cuff_h=0.034,
    back_neck_dip=0.110,
    front_neck_dip=0.086,
    blouse_hem_z=1.082,
    skirt_flare=1.02,
    pleat_depth=0.016,
    n_front_pleats=5,
    border_band_h=0.098,
    pallu_end_z=0.42,
    pallu_width=0.086,
)

saree_03 = build_kerala_saree(
    "saree_kerala_03_cotton",
    skirt_mat=MAT_03_SKIRT,
    blouse_mat=MAT_03_BLOUSE,
    pallu_mat=MAT_03_PALLU,
    border_mat=MAT_GOLD_KASAVU_MATTE,
    tassel_mat=MAT_TASSEL_CREAM,
    sleeveless=False,
    sleeve_len_z=1.206,
    sleeve_cuff_h=0.013,
    back_neck_dip=0.088,
    front_neck_dip=0.074,
    blouse_hem_z=1.086,
    skirt_flare=0.96,
    pleat_depth=0.017,
    n_front_pleats=6,
    border_band_h=0.048,
    pallu_end_z=0.49,
    pallu_width=0.078,
)

saree_04 = build_kerala_saree(
    "saree_kerala_04_tissue",
    skirt_mat=MAT_04_SKIRT,
    blouse_mat=MAT_04_BLOUSE,
    pallu_mat=MAT_04_PALLU,
    border_mat=MAT_GOLD_KASAVU,
    tassel_mat=MAT_TASSEL_GOLD,
    sleeveless=False,
    sleeve_len_z=1.190,
    sleeve_cuff_h=0.024,
    back_neck_dip=0.100,
    front_neck_dip=0.088,
    blouse_hem_z=1.082,
    skirt_flare=1.04,
    pleat_depth=0.014,
    n_front_pleats=5,
    border_band_h=0.090,
    pallu_end_z=0.28,
    pallu_width=0.094,
    open_flowing_pallu=True,
)

saree_05 = build_kerala_saree(
    "saree_kerala_05_bridal",
    skirt_mat=MAT_05_SKIRT,
    blouse_mat=MAT_05_BLOUSE,
    pallu_mat=MAT_05_PALLU,
    border_mat=MAT_GOLD_KASAVU,
    tassel_mat=MAT_TASSEL_GOLD,
    sleeveless=False,
    sleeve_len_z=1.194,
    sleeve_cuff_h=0.034,
    sleeve_ornate=True,
    back_neck_dip=0.115,
    front_neck_dip=0.086,
    blouse_hem_z=1.080,
    skirt_flare=1.06,
    pleat_depth=0.017,
    n_front_pleats=6,
    border_band_h=0.104,
    pallu_end_z=0.40,
    pallu_width=0.088,
    bridal_back_trim=True,
)

saree_06 = build_kerala_saree(
    "saree_kerala_06_contemporary",
    skirt_mat=MAT_06_SKIRT,
    blouse_mat=MAT_GOLD_BROCADE_BLOUSE,
    pallu_mat=MAT_06_PALLU,
    border_mat=MAT_GOLD_KASAVU,
    tassel_mat=MAT_TASSEL_CREAM,
    sleeveless=True,
    back_neck_dip=0.104,
    front_neck_dip=0.092,
    blouse_hem_z=1.084,
    skirt_flare=0.95,
    pleat_depth=0.015,
    n_front_pleats=5,
    border_band_h=0.054,
    pallu_end_z=0.46,
    pallu_width=0.078,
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
print(f"Exported Batch 01 Kerala Sarees GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 5. RENDER BALANCED STUDIO 3D THUMBNAILS (FULL HEM VISIBLE!)
# ============================================================
SAREE_NAMES = [
    "saree_kerala_01_kasavu",
    "saree_kerala_02_set",
    "saree_kerala_03_cotton",
    "saree_kerala_04_tissue",
    "saree_kerala_05_bridal",
    "saree_kerala_06_contemporary",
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
scene.view_settings.exposure = -0.35

world = bpy.data.worlds.new("SareeThumbWorld")
scene.world = world
world.use_nodes = True
nt = world.node_tree
bg = nt.nodes.get("Background")
bg.inputs["Color"].default_value = (0.72, 0.66, 0.60, 1.0)
bg.inputs["Strength"].default_value = 0.55


def add_area(name, loc, rot_deg, energy, size, color):
    ld = bpy.data.lights.new(name, type='AREA')
    ld.energy = energy
    ld.size = size
    ld.color = color
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    lo.rotation_euler = Euler([math.radians(a) for a in rot_deg], 'XYZ')
    scene.collection.objects.link(lo)


# Raking studio key light so fabric folds, pleats, and metallic kasavu gold pop with rich dimensionality!
add_area("Key", (2.1, -2.0, 2.2), (56, 0, 44), 92, 1.5, (1.0, 0.94, 0.86))
add_area("Fill", (-2.2, -1.6, 1.3), (72, 0, -52), 36, 2.2, (0.86, 0.90, 1.0))
add_area("Rim", (-0.4, 2.2, 1.8), (-60, 0, 180), 68, 1.8, (1.0, 0.88, 0.68))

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
    if o.type == 'MESH' and o.name.startswith("saree_kerala_"):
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
    hd.ellipse([26, 20, TILE_W - 26, TILE_H - 28], fill=(242, 196, 100, 44))
    halo = halo.filter(ImageFilter.GaussianBlur(28))
    bg_card.alpha_composite(halo)

    fg = Image.open(out_tile).convert("RGBA")
    bg_card.alpha_composite(fg)

    col = idx % COLS
    row = idx // COLS
    atlas.paste(bg_card, (col * TILE_W, row * TILE_H))

atlas.save(OUT_ATLAS)
print(f"Saved Batch 01 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")
