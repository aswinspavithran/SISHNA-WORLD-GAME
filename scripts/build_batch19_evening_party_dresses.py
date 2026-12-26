"""
Build Batch 19 — Evening and Party Dresses (6 unique, wearable, fully rigged 3D dress outfits)
into assets/models/clothing/batch19_evening_party_dresses.glb, using Sishna's exact 33-bone
SishnaRig armature and anatomical body measurements with guaranteed positive clearance,
1:1 torso/arm/hip/skirt-physics/cape-trail skinning, distinct 3D construction, and per-fabric PBR materials.

Six Unique Designs (matching Batch 19 reference collage):
1. 19-01 Floor-Length Evening Gown (dress_19_01_evening_gown):
   Deep royal/midnight sapphire blue V-neck evening gown with delicate beaded/sequin floral lace
   embellished bodice, thin straps, plunging V-back, opaque royal satin lining, and a voluminous
   floor-length sparkling tulle A-line skirt.
2. 19-02 Satin Slip Dress (dress_19_02_satin_slip):
   Rich burgundy/wine liquid silk-satin bias-cut slip dress with softly draped cowl neckline,
   ultra-thin spaghetti straps, low open back, midi/ankle-length fluid skirt, and a high front-left
   leg slit.
3. 19-03 Ball Gown (dress_19_03_ball_gown):
   Soft blush pink princess ball gown with off-shoulder draped cuff bands, sweetheart floral-lace
   bodice, authentic 3D lace-up corset back, and a grand voluminous floor-length tulle skirt adorned
   with delicate ivory-blush floral lace embroidery.
4. 19-04 Cocktail Dress (dress_19_04_cocktail):
   Sleek jet-black above-knee one-shoulder cocktail dress with dramatic 3D diagonal ruffle trim
   sweeping across the front and back neckline, ruched fitted silhouette, cascading side-hip ruffle
   panel, and a flounced mini hem.
5. 19-05 Cape Gown (dress_19_05_cape_gown):
   Deep emerald green floor-length evening gown featuring an ornate floral lace bodice with front
   and back teardrop keyhole cutouts, soft pleated chiffon-over-satin skirt, and dramatic twin
   floor-length sheer chiffon cape sleeves draping from both shoulders to the floor.
6. 19-06 Structured Corset Evening Dress (dress_19_06_corset_evening):
   Dramatic jet-black strapless sweetheart structured boned corset bodice with matte-velvet panels
   and raised 3D boning channels, paired with a lustrous draped/gathered duchesse satin wrap skirt,
   front-left hip gather knot, and a high front-left leg slit.

Also renders a 3x2 studio thumbnail atlas of Sishna wearing each of the 6 actual 3D dresses
to assets/ui/evening_party_dresses_batch19_thumbs.png.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch19_dresses_tex"
TMP_THUMBS = "/tmp/batch19_dresses_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch19_evening_party_dresses.glb"
OUT_ATLAS = "/workspace/assets/ui/evening_party_dresses_batch19_thumbs.png"
SISHNA_GLB = "/workspace/assets/models/sishna.glb"

os.makedirs(TMP_TEX, exist_ok=True)
os.makedirs(TMP_THUMBS, exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(OUT_ATLAS), exist_ok=True)


# ============================================================
# 0. PROCEDURAL PBR FABRIC TEXTURE MAPS (DISTINCT LUXURY FABRICS)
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


def make_satin_weave(h, w, seed=19001):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    # Fine directional silk-satin micro-twill
    twill = (np.sin(xx * 4.2 + yy * 1.4) * 0.5 + 0.5) * 0.55 + (np.sin(yy * 5.0) * 0.5 + 0.5) * 0.45
    micro = value_noise_2d(h, w, 140, 140, seed=seed)
    return np.clip(twill * 0.62 + micro * 0.38, 0.0, 1.0)


def make_velvet_pile(h, w, seed=19011):
    fine = value_noise_2d(h, w, 240, 240, seed=seed)
    nap = value_noise_2d(h, w, 46, 82, seed=seed + 1)
    return np.clip(fine * 0.58 + nap * 0.42, 0.0, 1.0)


def make_chiffon_weave(h, w, seed=19021):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    fine = (np.sin(xx * 4.8) * 0.5 + 0.5) * 0.5 + (np.sin(yy * 4.8) * 0.5 + 0.5) * 0.5
    grain = value_noise_2d(h, w, 210, 210, seed=seed)
    return np.clip(fine * 0.48 + grain * 0.52, 0.0, 1.0)


def save_pbr_maps(
    key,
    img,
    detail_mask_img,
    weave,
    rough_base=0.72,
    detail_rough=0.45,
    normal_strength=1.15,
    tex_size=512,
    rough_min=0.22,
    rough_max=0.95,
):
    albedo_file = f"{key}_albedo.png"
    normal_file = f"{key}_normal.png"
    rough_file = f"{key}_rough.png"
    img.save(os.path.join(TMP_TEX, albedo_file))

    d_arr = np.asarray(detail_mask_img.resize((tex_size, tex_size), Image.BILINEAR), dtype=np.float32) / 255.0
    w_arr = np.asarray(
        Image.fromarray(np.clip(weave * 255.0, 0, 255).astype(np.uint8), mode="L").resize((tex_size, tex_size), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0

    h_comb = np.clip(w_arr * 0.42 + d_arr * 0.58, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    rough = np.clip(
        rough_base * (1.0 - d_arr * 0.65) + detail_rough * (d_arr * 0.65) + (0.5 - w_arr) * 0.05,
        rough_min,
        rough_max,
    )
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))
    return albedo_file, normal_file, rough_file


# ---- 1. ROYAL BLUE BEADED SEQUIN BODICE + SPARKLING TULLE (19-01 EVENING GOWN) ----
def make_royal_beaded_bodice_tex(key="dress19_01_royal_bodice", size=512):
    W, H = size, size
    weave = make_satin_weave(H, W, seed=19101)
    soft = value_noise_2d(H, W, 28, 28, seed=19102) - 0.5

    # Deep rich midnight-sapphire blue satin ground
    r = 9.0 + (weave - 0.5) * 5.0 + soft * 3.0
    g = 22.0 + (weave - 0.5) * 7.0 + soft * 4.0
    b = 72.0 + (weave - 0.5) * 12.0 + soft * 7.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 18)
    ed = ImageDraw.Draw(emb)

    rng = np.random.default_rng(19107)
    # Ornate silver-sapphire beaded floral lace vines & fine micro-sequins
    vine_col = (28, 56, 132, 225)
    bead_hi = (118, 158, 232, 235)
    bead_mid = (58, 96, 186, 225)
    sequin_glint = (196, 218, 255, 230)

    for _ in range(44):
        x0 = float(rng.uniform(0, W))
        y0 = float(rng.uniform(0, H))
        ang = float(rng.uniform(0, math.pi * 2.0))
        pts = [(x0, y0)]
        cx, cy = x0, y0
        for _step in range(8):
            ang += float(rng.uniform(-0.55, 0.55))
            cx += math.cos(ang) * 15.0
            cy += math.sin(ang) * 15.0
            pts.append((cx, cy))
        for ox in (-W, 0, W):
            for oy in (-H, 0, H):
                spts = [(px + ox, py + oy) for (px, py) in pts]
                if all(px < -30 or px > W + 30 for px, _ in spts):
                    continue
                if all(py < -30 or py > H + 30 for _, py in spts):
                    continue
                d.line(spts, fill=vine_col, width=3)
                ed.line(spts, fill=165, width=3)
                for px, py in spts[1:]:
                    rad = float(rng.uniform(1.6, 2.8))
                    col = sequin_glint if rng.random() < 0.24 else bead_hi
                    d.ellipse([px - rad, py - rad, px + rad, py + rad], fill=col)
                    ed.ellipse([px - rad, py - rad, px + rad, py + rad], fill=240)

    for _ in range(320):
        cx = float(rng.uniform(0, W))
        cy = float(rng.uniform(0, H))
        rad = float(rng.uniform(1.2, 2.3))
        col = sequin_glint if rng.random() < 0.18 else (bead_hi if rng.random() < 0.45 else bead_mid)
        d.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=col)
        ed.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=240)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.60, detail_rough=0.28, normal_strength=1.55, tex_size=size, rough_min=0.24)


def make_royal_lining_tex(key="dress19_01_royal_lining", size=512):
    W, H = size, size
    weave = make_satin_weave(H, W, seed=19115)
    soft = value_noise_2d(H, W, 24, 24, seed=19116) - 0.5
    r = 8.0 + (weave - 0.5) * 4.5 + soft * 2.5
    g = 19.0 + (weave - 0.5) * 6.5 + soft * 3.5
    b = 62.0 + (weave - 0.5) * 10.0 + soft * 5.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 16)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.52, detail_rough=0.44, normal_strength=0.62, tex_size=size)


def make_royal_sparkle_tulle_tex(key="dress19_01_royal_tulle", size=512):
    W, H = size, size
    weave = make_chiffon_weave(H, W, seed=19121)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    mesh = np.abs(np.sin((xx + yy) * 0.55)) * np.abs(np.sin((xx - yy) * 0.55))
    pleat_shade = np.sin(xx * (2.0 * math.pi * 8.0 / W)) * 0.5 + 0.5

    # Deep sapphire tulle with subtle fine vertical pleat shading & refined starry micro-shimmer
    r = 10.0 + (weave - 0.5) * 5.0 + mesh * 4.0 + (pleat_shade - 0.5) * 4.0
    g = 26.0 + (weave - 0.5) * 7.0 + mesh * 7.0 + (pleat_shade - 0.5) * 6.0
    b = 82.0 + (weave - 0.5) * 11.0 + mesh * 12.0 + (pleat_shade - 0.5) * 12.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.fromarray(np.clip(mesh * 45.0 + pleat_shade * 35.0 + 14.0, 0, 255).astype(np.uint8), mode="L")
    ed = ImageDraw.Draw(emb)

    rng = np.random.default_rng(19129)
    # Fine starry shimmer specks (smaller & denser near upper skirt, delicate rather than noisy dots)
    for _ in range(260):
        cx = float(rng.uniform(0, W))
        cy = float(rng.uniform(0, H))
        rad = float(rng.uniform(0.7, 1.5))
        bright = rng.random() < 0.25
        col = (188, 212, 255, 215) if bright else (76, 118, 206, 185)
        d.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=col)
        ed.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=220 if bright else 160)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.66, detail_rough=0.28, normal_strength=0.92, tex_size=size, rough_min=0.24)


# ---- 2. RICH BURGUNDY LIQUID SILK-SATIN (19-02 SATIN SLIP DRESS) ----
def make_burgundy_satin_tex(key="dress19_02_burgundy_satin", size=512):
    W, H = size, size
    weave = make_satin_weave(H, W, seed=19201)
    soft = value_noise_2d(H, W, 18, 22, seed=19202) - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    bias_sheen = np.sin((xx * 0.038 + yy * 0.055)) * 0.5 + 0.5

    # Deep sumptuous wine-burgundy matching reference 19-02 (richer, less washed-out)
    r = 88.0 + (weave - 0.5) * 7.0 + soft * 5.0 + (bias_sheen - 0.5) * 11.0
    g = 14.0 + (weave - 0.5) * 3.5 + soft * 2.5 + (bias_sheen - 0.5) * 3.5
    b = 28.0 + (weave - 0.5) * 5.0 + soft * 3.5 + (bias_sheen - 0.5) * 5.5

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.fromarray(np.clip(bias_sheen * 28.0 + 18.0, 0, 255).astype(np.uint8), mode="L")
    return save_pbr_maps(key, img, emb, weave, rough_base=0.44, detail_rough=0.36, normal_strength=0.52, tex_size=size, rough_min=0.34)


# ---- 3. BLUSH PINK FLORAL LACE BALLGOWN BODICE & TULLE (19-03 BALL GOWN) ----
def make_blush_ballgown_lace_tex(key="dress19_03_blush_ballgown", size=512):
    W, H = size, size
    weave = make_chiffon_weave(H, W, seed=19301)
    soft = value_noise_2d(H, W, 24, 24, seed=19302) - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    tulle_grid = np.abs(np.sin((xx + yy) * 0.45)) * np.abs(np.sin((xx - yy) * 0.45))

    # Warm romantic blush-rose tulle matching reference 19-03
    r = 228.0 + (weave - 0.5) * 7.0 + soft * 5.0 - (1.0 - tulle_grid) * 9.0
    g = 160.0 + (weave - 0.5) * 7.0 + soft * 4.5 - (1.0 - tulle_grid) * 10.0
    b = 166.0 + (weave - 0.5) * 7.0 + soft * 4.5 - (1.0 - tulle_grid) * 10.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.fromarray(np.clip(tulle_grid * 48.0 + 14.0, 0, 255).astype(np.uint8), mode="L")
    ed = ImageDraw.Draw(emb)

    rng = np.random.default_rng(19309)
    lace_ivory = (255, 240, 240, 238)
    lace_pink = (244, 198, 202, 220)
    lace_outline = (255, 248, 248, 242)
    lace_shadow = (196, 128, 136, 175)

    # Flowing vertical-cascading floral lace embroidery vines matching reference 19-03
    for _ in range(52):
        x0 = float(rng.uniform(0, W))
        y0 = float(rng.uniform(0, H))
        ang = float(rng.uniform(math.pi * 0.40, math.pi * 0.60))
        pts = [(x0, y0)]
        cx, cy = x0, y0
        for _step in range(9):
            ang += float(rng.uniform(-0.38, 0.38))
            cx += math.cos(ang) * 16.0
            cy += math.sin(ang) * 16.0
            pts.append((cx, cy))
        for ox in (-W, 0, W):
            for oy in (-H, 0, H):
                spts = [(px + ox, py + oy) for (px, py) in pts]
                if all(px < -40 or px > W + 40 for px, _ in spts):
                    continue
                if all(py < -40 or py > H + 40 for _, py in spts):
                    continue
                d.line(spts, fill=lace_pink, width=2)
                ed.line(spts, fill=175, width=2)
                for px, py in spts[1::2]:
                    d.ellipse([px - 4.8, py - 2.6, px + 4.8, py + 2.6], fill=lace_ivory, outline=lace_outline)
                    ed.ellipse([px - 4.8, py - 2.6, px + 4.8, py + 2.6], fill=215)

    # Crisp embroidered floral lace clusters
    for _ in range(74):
        cx = int(rng.integers(0, W))
        cy = int(rng.integers(0, H))
        rad = float(rng.uniform(5.5, 11.0))
        ang0 = float(rng.uniform(0, math.pi * 2.0))
        for ox in (-W, 0, W):
            for oy in (-H, 0, H):
                fx, fy = cx + ox, cy + oy
                if fx < -32 or fx > W + 32 or fy < -32 or fy > H + 32:
                    continue
                for p in range(5):
                    pa = ang0 + p * (2.0 * math.pi / 5.0)
                    px = fx + math.cos(pa) * (rad * 0.56)
                    py = fy + math.sin(pa) * (rad * 0.56)
                    pr = rad * 0.40
                    d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=lace_ivory, outline=lace_outline)
                    ed.ellipse([px - pr, py - pr, px + pr, py + pr], fill=235)
                d.ellipse([fx - rad * 0.26, fy - rad * 0.26, fx + rad * 0.26, fy + rad * 0.26], fill=lace_shadow, outline=lace_outline)
                ed.ellipse([fx - rad * 0.26, fy - rad * 0.26, fx + rad * 0.26, fy + rad * 0.26], fill=195)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.72, detail_rough=0.56, normal_strength=1.42, tex_size=size)


def make_blush_satin_ribbon_tex(key="dress19_03_blush_ribbon", size=256):
    W, H = size, size
    weave = make_satin_weave(H, W, seed=19321)
    r = 240.0 + (weave - 0.5) * 6.0
    g = 184.0 + (weave - 0.5) * 6.0
    b = 188.0 + (weave - 0.5) * 6.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 16)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.48, detail_rough=0.40, normal_strength=0.55, tex_size=size)


# ---- 4. SLEEK JET BLACK COCKTAIL CREPE-SATIN (19-04 COCKTAIL DRESS) ----
def make_black_cocktail_tex(key="dress19_04_black_cocktail", size=512):
    W, H = size, size
    weave = make_satin_weave(H, W, seed=19401)
    soft = value_noise_2d(H, W, 24, 24, seed=19402) - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    micro_ruche = np.sin(yy * 0.28 + xx * 0.08) * 0.5 + 0.5

    # Deep true jet-black evening crepe-satin (matte enough to never turn grey/plastic!)
    r = 10.0 + (weave - 0.5) * 3.5 + soft * 2.0 + (micro_ruche - 0.5) * 2.0
    g = 10.0 + (weave - 0.5) * 3.5 + soft * 2.0 + (micro_ruche - 0.5) * 2.0
    b = 13.0 + (weave - 0.5) * 4.0 + soft * 2.5 + (micro_ruche - 0.5) * 2.5

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.fromarray(np.clip(micro_ruche * 42.0 + 18.0, 0, 255).astype(np.uint8), mode="L")
    return save_pbr_maps(key, img, emb, weave, rough_base=0.62, detail_rough=0.52, normal_strength=0.92, tex_size=size, rough_min=0.46)


# ---- 5. DEEP EMERALD LACE BODICE, LINING & SHEER CHIFFON CAPE (19-05 CAPE GOWN) ----
def make_emerald_lace_tex(key="dress19_05_emerald_lace", size=512):
    W, H = size, size
    weave = make_chiffon_weave(H, W, seed=19501)
    soft = value_noise_2d(H, W, 24, 24, seed=19502) - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    mesh = np.abs(np.sin((xx + yy) * 0.45)) * np.abs(np.sin((xx - yy) * 0.45))

    # Deep rich forest emerald green matching reference 19-05
    r = 10.0 + (weave - 0.5) * 4.0 + soft * 2.5 + mesh * 4.0
    g = 54.0 + (weave - 0.5) * 8.0 + soft * 4.5 + mesh * 8.0
    b = 40.0 + (weave - 0.5) * 6.5 + soft * 3.5 + mesh * 6.5

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.fromarray(np.clip(mesh * 50.0 + 18.0, 0, 255).astype(np.uint8), mode="L")
    ed = ImageDraw.Draw(emb)

    rng = np.random.default_rng(19509)
    lace_hi = (32, 106, 80, 230)
    lace_mid = (18, 78, 58, 220)
    bead_hi = (66, 152, 118, 235)

    for _ in range(48):
        x0 = float(rng.uniform(0, W))
        y0 = float(rng.uniform(0, H))
        ang = float(rng.uniform(0, math.pi * 2.0))
        pts = [(x0, y0)]
        cx, cy = x0, y0
        for _step in range(7):
            ang += float(rng.uniform(-0.55, 0.55))
            cx += math.cos(ang) * 16.0
            cy += math.sin(ang) * 16.0
            pts.append((cx, cy))
        for ox in (-W, 0, W):
            for oy in (-H, 0, H):
                spts = [(px + ox, py + oy) for (px, py) in pts]
                if all(px < -35 or px > W + 35 for px, _ in spts):
                    continue
                if all(py < -35 or py > H + 35 for _, py in spts):
                    continue
                d.line(spts, fill=lace_mid, width=2)
                ed.line(spts, fill=180, width=2)
                for px, py in spts[1::2]:
                    d.ellipse([px - 4.0, py - 2.4, px + 4.0, py + 2.4], fill=lace_hi)
                    ed.ellipse([px - 4.0, py - 2.4, px + 4.0, py + 2.4], fill=220)

    for _ in range(76):
        cx = int(rng.integers(0, W))
        cy = int(rng.integers(0, H))
        rad = float(rng.uniform(5.5, 10.5))
        ang0 = float(rng.uniform(0, math.pi * 2.0))
        for ox in (-W, 0, W):
            for oy in (-H, 0, H):
                fx, fy = cx + ox, cy + oy
                if fx < -28 or fx > W + 28 or fy < -28 or fy > H + 28:
                    continue
                for p in range(5):
                    pa = ang0 + p * (2.0 * math.pi / 5.0)
                    px = fx + math.cos(pa) * (rad * 0.55)
                    py = fy + math.sin(pa) * (rad * 0.55)
                    pr = rad * 0.42
                    d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=lace_hi)
                    ed.ellipse([px - pr, py - pr, px + pr, py + pr], fill=235)
                d.ellipse([fx - 2.2, fy - 2.2, fx + 2.2, fy + 2.2], fill=bead_hi)
                ed.ellipse([fx - 2.2, fy - 2.2, fx + 2.2, fy + 2.2], fill=248)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.66, detail_rough=0.44, normal_strength=1.48, tex_size=size)


def make_emerald_lining_tex(key="dress19_05_emerald_lining", size=512):
    W, H = size, size
    weave = make_satin_weave(H, W, seed=19515)
    soft = value_noise_2d(H, W, 24, 24, seed=19516) - 0.5
    r = 9.0 + (weave - 0.5) * 4.0 + soft * 2.5
    g = 46.0 + (weave - 0.5) * 7.0 + soft * 4.0
    b = 34.0 + (weave - 0.5) * 6.0 + soft * 3.5
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 16)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.56, detail_rough=0.46, normal_strength=0.65, tex_size=size)


def make_emerald_chiffon_tex(key="dress19_05_emerald_chiffon", size=512):
    W, H = size, size
    weave = make_chiffon_weave(H, W, seed=19521)
    soft = value_noise_2d(H, W, 20, 20, seed=19522) - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    pleat = np.sin(xx * (2.0 * math.pi * 10.0 / W)) * 0.5 + 0.5
    r = 12.0 + (weave - 0.5) * 5.0 + soft * 3.0 + (pleat - 0.5) * 4.0
    g = 62.0 + (weave - 0.5) * 9.0 + soft * 5.0 + (pleat - 0.5) * 10.0
    b = 46.0 + (weave - 0.5) * 8.0 + soft * 4.0 + (pleat - 0.5) * 8.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.fromarray(np.clip(pleat * 42.0 + 18.0, 0, 255).astype(np.uint8), mode="L")
    ed = ImageDraw.Draw(emb)
    d.line([(0, H - 4), (W, H - 4)], fill=(24, 92, 70, 225), width=4)
    ed.line([(0, H - 4), (W, H - 4)], fill=150, width=4)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.64, detail_rough=0.52, normal_strength=0.82, tex_size=size)


# ---- 6. BLACK STRUCTURED MATTE-VELVET CORSET & LUSTROUS DRAPED SATIN (19-06 CORSET DRESS) ----
def make_black_corset_velvet_tex(key="dress19_06_corset_velvet", size=512):
    W, H = size, size
    pile = make_velvet_pile(H, W, seed=19601)
    soft = value_noise_2d(H, W, 24, 24, seed=19602) - 0.5

    # Deep jet-black matte-velvet / coutil with crisp vertical boning channels
    r = 9.0 + (pile - 0.5) * 3.5 + soft * 2.0
    g = 9.0 + (pile - 0.5) * 3.5 + soft * 2.0
    b = 12.0 + (pile - 0.5) * 4.0 + soft * 2.5

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.fromarray(np.clip(pile * 34.0 + 14.0, 0, 255).astype(np.uint8), mode="L")
    ed = ImageDraw.Draw(emb)

    # 8 crisp vertical structured corset boning channels around circumference
    bone_hi = (26, 26, 33, 225)
    bone_edge = (5, 5, 8, 230)
    for k in range(8):
        bx = int((k + 0.5) * W / 8.0)
        d.line([(bx - 4, 0), (bx - 4, H)], fill=bone_edge, width=2)
        d.line([(bx, 0), (bx, H)], fill=bone_hi, width=4)
        d.line([(bx + 4, 0), (bx + 4, H)], fill=bone_edge, width=2)
        ed.line([(bx, 0), (bx, H)], fill=235, width=5)

    return save_pbr_maps(key, img, emb, pile, rough_base=0.80, detail_rough=0.56, normal_strength=1.45, tex_size=size, rough_min=0.50)


def make_black_draped_satin_tex(key="dress19_06_corset_satin", size=512):
    W, H = size, size
    weave = make_satin_weave(H, W, seed=19611)
    soft = value_noise_2d(H, W, 22, 22, seed=19612) - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    sheen_wave = np.sin(xx * 0.045 + yy * 0.065) * 0.5 + 0.5

    # Rich deep jet-black duchesse satin (controlled silk sheen, zero plastic glare!)
    r = 11.0 + (weave - 0.5) * 4.0 + soft * 2.5 + (sheen_wave - 0.5) * 3.5
    g = 11.0 + (weave - 0.5) * 4.0 + soft * 2.5 + (sheen_wave - 0.5) * 3.5
    b = 14.0 + (weave - 0.5) * 4.5 + soft * 3.0 + (sheen_wave - 0.5) * 4.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.fromarray(np.clip(sheen_wave * 34.0 + 18.0, 0, 255).astype(np.uint8), mode="L")
    return save_pbr_maps(key, img, emb, weave, rough_base=0.50, detail_rough=0.42, normal_strength=0.74, tex_size=size, rough_min=0.38)


# Generate all PBR texture sets
TEX_01_BODICE = make_royal_beaded_bodice_tex("dress19_01_royal_bodice")
TEX_01_LINING = make_royal_lining_tex("dress19_01_royal_lining")
TEX_01_TULLE = make_royal_sparkle_tulle_tex("dress19_01_royal_tulle")
TEX_02_SATIN = make_burgundy_satin_tex("dress19_02_burgundy_satin")
TEX_03_LACE = make_blush_ballgown_lace_tex("dress19_03_blush_ballgown")
TEX_03_RIBBON = make_blush_satin_ribbon_tex("dress19_03_blush_ribbon")
TEX_04_BLACK = make_black_cocktail_tex("dress19_04_black_cocktail")
TEX_05_LACE = make_emerald_lace_tex("dress19_05_emerald_lace")
TEX_05_LINING = make_emerald_lining_tex("dress19_05_emerald_lining")
TEX_05_CHIFFON = make_emerald_chiffon_tex("dress19_05_emerald_chiffon")
TEX_06_CORSET = make_black_corset_velvet_tex("dress19_06_corset_velvet")
TEX_06_SATIN = make_black_draped_satin_tex("dress19_06_corset_satin")


def load_packed_image(filename, colorspace="sRGB"):
    path = os.path.join(TMP_TEX, filename)
    img = bpy.data.images.load(path, check_existing=True)
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    img.pack()
    return img


def make_garment_mat(
    name,
    base_color=(1.0, 1.0, 1.0),
    roughness=0.72,
    metallic=0.0,
    sheen=0.30,
    alpha=1.0,
    tex_tuple=None,
    uv_scale=(1.0, 1.0),
    normal_strength=0.52,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = False
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if alpha < 0.999:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(mat, "blend_method"):
            mat.blend_method = 'BLEND'
    if sheen > 0.0 and "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = sheen

    if tex_tuple is not None:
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


# Materials for Batch 19 (distinct physical surface finishes — rich luxury fabrics, zero plastic glare!)
MAT_01_BODICE = make_garment_mat("Mat_Dress19_01_EveningBodice", roughness=0.52, metallic=0.10, sheen=0.45, tex_tuple=TEX_01_BODICE, uv_scale=(2.4, 1.5), normal_strength=0.82)
MAT_01_LINING = make_garment_mat("Mat_Dress19_01_EveningLining", roughness=0.52, sheen=0.48, tex_tuple=TEX_01_LINING, uv_scale=(1.8, 2.2), normal_strength=0.36)
MAT_01_TULLE = make_garment_mat("Mat_Dress19_01_EveningTulle", roughness=0.64, metallic=0.05, sheen=0.62, alpha=0.86, tex_tuple=TEX_01_TULLE, uv_scale=(2.6, 2.8), normal_strength=0.54)

MAT_02_SATIN = make_garment_mat("Mat_Dress19_02_BurgundySatin", roughness=0.44, metallic=0.02, sheen=0.68, tex_tuple=TEX_02_SATIN, uv_scale=(1.8, 2.2), normal_strength=0.40)

MAT_03_BODICE = make_garment_mat("Mat_Dress19_03_BallGownBodice", roughness=0.68, sheen=0.44, tex_tuple=TEX_03_LACE, uv_scale=(2.2, 1.4), normal_strength=0.74)
MAT_03_TULLE = make_garment_mat("Mat_Dress19_03_BallGownTulle", roughness=0.70, sheen=0.50, tex_tuple=TEX_03_LACE, uv_scale=(3.6, 3.2), normal_strength=0.76)
MAT_03_RIBBON = make_garment_mat("Mat_Dress19_03_BallGownRibbon", roughness=0.48, sheen=0.56, tex_tuple=TEX_03_RIBBON, uv_scale=(1.0, 1.0), normal_strength=0.34)

MAT_04_BLACK = make_garment_mat("Mat_Dress19_04_BlackCocktail", roughness=0.60, sheen=0.38, tex_tuple=TEX_04_BLACK, uv_scale=(2.0, 2.0), normal_strength=0.56)

MAT_05_LACE = make_garment_mat("Mat_Dress19_05_EmeraldLace", roughness=0.64, sheen=0.44, tex_tuple=TEX_05_LACE, uv_scale=(2.4, 1.6), normal_strength=0.78)
MAT_05_LINING = make_garment_mat("Mat_Dress19_05_EmeraldLining", roughness=0.56, sheen=0.44, tex_tuple=TEX_05_LINING, uv_scale=(1.8, 2.2), normal_strength=0.38)
MAT_05_CHIFFON = make_garment_mat("Mat_Dress19_05_EmeraldCapeChiffon", roughness=0.62, sheen=0.62, alpha=0.78, tex_tuple=TEX_05_CHIFFON, uv_scale=(2.2, 2.4), normal_strength=0.42)

MAT_06_CORSET = make_garment_mat("Mat_Dress19_06_CorsetVelvet", roughness=0.76, sheen=0.34, tex_tuple=TEX_06_CORSET, uv_scale=(1.0, 1.0), normal_strength=0.84)
MAT_06_SATIN = make_garment_mat("Mat_Dress19_06_CorsetSatin", roughness=0.48, metallic=0.02, sheen=0.56, tex_tuple=TEX_06_SATIN, uv_scale=(2.0, 2.4), normal_strength=0.48)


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


def bust_offset(x, z, sa, amp=0.045):
    if sa >= -0.06:
        return 0.0
    dy = 0.0
    for sx in (1.0, -1.0):
        dx = (x - sx * 0.065) / 0.072
        dz = (z - 1.196) / 0.076
        d2 = dx * dx + dz * dz
        if d2 < 1.0:
            dy -= ((1.0 - d2) ** 1.85) * amp
    return dy


def create_loft_mesh(name, sections, mat, segs=80, subdiv=1, sculpt_fn=None, solidify=0.0, slit_cfg=None):
    """Creates a UV-unwrapped lofted garment mesh.
    ang starts at pi/2 (+Y, centre-back) so u=0 and u=1 are centre-back and u=0.5 is centre-front (-Y).
    Optional slit_cfg=(slit_ang_rad, slit_z_top, slit_max_gap_rad) opens a true clean 3D slit below slit_z_top.
    """
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    rings = []
    uv_layer = bm.loops.layers.uv.new("UVMap")

    z_min = min(s[0] for s in sections)
    z_max = max(s[0] for s in sections)
    n_sec = len(sections)

    ang0 = slit_cfg[0] if slit_cfg is not None else math.pi * 0.5
    slit_z_top = slit_cfg[1] if slit_cfg is not None else -999.0
    slit_gap = slit_cfg[2] if slit_cfg is not None else 0.0

    for si, sec in enumerate(sections):
        z, cx, cy, rx, ry = sec[:5]
        back_b = sec[5] if len(sec) > 5 else 0.0
        front_b = sec[6] if len(sec) > 6 else 0.0
        v_norm = si / max(1, n_sec - 1)
        ring = []
        n_cols = segs + 1 if slit_cfg is not None else segs
        open_t = smoothstep(slit_z_top, z_min, z) if (slit_cfg is not None and z < slit_z_top) else 0.0
        half_gap = 0.5 * slit_gap * open_t
        for i in range(n_cols):
            u = i / segs
            ang = ang0 + half_gap + (2.0 * math.pi - 2.0 * half_gap) * u
            ca, sa = math.cos(ang), math.sin(ang)
            x = cx + rx * ca
            y = cy + ry * sa
            if sa < 0.0:
                front_w = (-sa) ** 1.6 * (0.68 + 0.32 * (1.0 - ca * ca))
                y -= front_b * front_w
            else:
                y += back_b * (sa ** 1.4)
            if sculpt_fn is not None:
                x, y, z_mod = sculpt_fn(x, y, z, ca, sa, ang, v_norm)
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
            ni = i + 1 if slit_cfg is not None else (i + 1) % segs
            f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            f.smooth = True
            u0 = i / segs
            u1 = (i + 1) / segs
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)

    if slit_cfg is not None:
        weld_verts = []
        for si, sec in enumerate(sections):
            if sec[0] >= slit_z_top:
                weld_verts.append(rings[si][0])
                weld_verts.append(rings[si][-1])
        if weld_verts:
            bmesh.ops.remove_doubles(bm, verts=weld_verts, dist=0.0005)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    if solidify > 0.0:
        smod = obj.modifiers.new("Solidify", 'SOLIDIFY')
        smod.thickness = solidify
        smod.offset = 1.0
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


def create_grid_panel(name, grid_pts, mat, solidify=0.0022, subdiv=0):
    """Builds a smooth UV-mapped open cloth panel from an [nv][nu] grid of (x, y, z) points."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    n_v = len(grid_pts)
    n_u = len(grid_pts[0])
    verts = [[bm.verts.new(pt) for pt in row] for row in grid_pts]

    for iv in range(n_v - 1):
        for iu in range(n_u - 1):
            f = bm.faces.new((verts[iv][iu], verts[iv][iu + 1], verts[iv + 1][iu + 1], verts[iv + 1][iu]))
            f.smooth = True
            u0, u1 = iu / max(1, n_u - 1), (iu + 1) / max(1, n_u - 1)
            v0, v1 = 1.0 - iv / max(1, n_v - 1), 1.0 - (iv + 1) / max(1, n_v - 1)
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    if solidify > 0.0:
        smod = obj.modifiers.new("Solidify", 'SOLIDIFY')
        smod.thickness = solidify
        smod.offset = 1.0
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=smod.name)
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


# ---- EXACT 1:1 SKINNING WEIGHT FUNCTIONS ----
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


def off_shoulder_band_weights(co):
    ax = abs(co.x)
    side = "L" if co.x >= 0.0 else "R"
    arm_t = smoothstep(0.140, 0.228, ax)
    if arm_t <= 0.01:
        return torso_weights(co)
    sh = math.sin(arm_t * math.pi) * 0.22
    arm_w = arm_t * 0.60
    chest_w = max(0.05, 1.0 - arm_w - sh)
    return {"Chest": chest_w, f"Shoulder_{side}": sh, f"UpperArm_{side}": arm_w}


def make_cape_weights(side_sign):
    """Smoothly pins cape sleeves at Chest/Shoulder_L/R at top, transitioning into flowing Pallu_Trail + Skirt_Back/L/R below."""
    side = "L" if side_sign > 0 else "R"

    def _fn(co):
        z = co.z
        if z >= 1.28:
            sh_t = smoothstep(0.09, 0.17, abs(co.x)) * 0.45
            return {"Chest": 1.0 - sh_t, f"Shoulder_{side}": sh_t}
        drop_t = smoothstep(1.28, 0.06, z)
        chest_w = (1.0 - drop_t) * 0.80
        pallu_w = drop_t * 0.52
        back_w = drop_t * 0.28
        side_w = drop_t * 0.20
        return {
            "Chest": max(0.04, chest_w),
            "Pallu_Trail": pallu_w,
            "Skirt_Back": back_w,
            f"Skirt_{side}": side_w,
        }

    return _fn


def make_dress_weights(phys_scale=0.45, z_hem=0.05, phys_start_z=0.95):
    """Full-body dress skinning with Chest/Spine/Hips bodice tracking + Thigh/Shin leg tracking + Skirt_* physics."""
    def _fn(co):
        x, y, z = co.x, co.y, co.z
        if z >= 0.95:
            return torso_weights(co)
        w_left = smoothstep(-0.045, 0.045, x)
        w_right = 1.0 - w_left
        ang = math.atan2(y, x)
        w_front = max(0.0, -math.sin(ang)) ** 1.4
        w_back = max(0.0, math.sin(ang)) ** 1.4
        w_l = max(0.0, math.cos(ang)) ** 1.4
        w_r = max(0.0, -math.cos(ang)) ** 1.4
        ws = max(1e-5, w_front + w_back + w_l + w_r)
        w_front /= ws
        w_back /= ws
        w_l /= ws
        w_r /= ws

        phys_t = smoothstep(phys_start_z, max(0.05, z_hem), z) * phys_scale
        rem = 1.0 - phys_t

        if z > 0.78:
            t = smoothstep(0.95, 0.78, z) * 0.68
            leg_share = t * rem
            hips_share = (1.0 - t) * rem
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
            leg_share = 0.84 * rem
            hips_share = 0.16 * rem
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
            shin_t = smoothstep(0.46, 0.08, z)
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

    return _fn


# ============================================================
# 3. BUILD ALL 6 DISTINCT BATCH 19 EVENING & PARTY DRESSES
# ============================================================

# ------------------------------------------------------------
# 19-01: FLOOR-LENGTH EVENING GOWN (Royal Blue Beaded Bodice + Sparkling Tulle)
# ------------------------------------------------------------
def build_01_evening_gown():
    name = "dress_19_01_evening_gown"
    parts = []
    dw_lining = make_dress_weights(phys_scale=0.38, z_hem=0.045, phys_start_z=0.95)
    dw_tulle = make_dress_weights(phys_scale=0.48, z_hem=0.028, phys_start_z=0.95)

    # 1. Embellished V-Neck / Deep V-Back Beaded Lace Bodice (overlaps cleanly onto upper hip)
    bodice_sec = [
        (0.928, 0.0, -0.002, 0.156, 0.106, 0.014, 0.011),
        (0.960, 0.0, -0.003, 0.145, 0.098, 0.011, 0.010),
        (0.992, 0.0, -0.003, 0.141, 0.095, 0.010, 0.010),
        (1.055, 0.0, -0.004, 0.147, 0.102, 0.009, 0.012),
        (1.128, 0.0, -0.005, 0.154, 0.108, 0.009, 0.014),
        (1.198, 0.0, -0.007, 0.161, 0.114, 0.009, 0.017),
        (1.268, 0.0, -0.004, 0.153, 0.099, 0.008, 0.012),
        (1.318, 0.0, -0.001, 0.141, 0.084, 0.006, 0.007),
    ]

    def sculpt_v_evening(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.046)
        if z > 1.10:
            t_top = smoothstep(1.10, 1.318, z)
            if sa < -0.10 and abs(x) < 0.092:
                wf = max(0.0, 1.0 - abs(x) / 0.092) * smoothstep(-0.10, -0.50, sa)
                z -= 0.175 * wf * t_top
            elif sa > 0.10 and abs(x) < 0.102:
                wb = max(0.0, 1.0 - abs(x) / 0.102) * smoothstep(0.10, 0.50, sa)
                z -= 0.210 * wb * t_top
            if abs(ca) > 0.64:
                z -= 0.070 * smoothstep(0.64, 0.96, abs(ca)) * t_top
        return (x, y, z)

    bodice = create_loft_mesh(f"{name}_bodice", bodice_sec, MAT_01_BODICE, segs=88, subdiv=1, sculpt_fn=sculpt_v_evening, solidify=0.0028)
    assign_weights(bodice, torso_weights)
    parts.append(bodice)

    # Thin delicate beaded royal-blue straps
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        strap_pts = [
            ((sx * 0.088, -0.086, 1.284), 0.0082, 0.0036),
            ((sx * 0.100, -0.048, 1.334), 0.0080, 0.0036),
            ((sx * 0.104, -0.002, 1.358), 0.0078, 0.0036),
            ((sx * 0.098,  0.046, 1.332), 0.0080, 0.0036),
            ((sx * 0.090,  0.084, 1.278), 0.0082, 0.0036),
        ]
        strap = create_tube_along_points(f"{name}_strap_{sname}", strap_pts, MAT_01_BODICE, segs=12, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(strap, torso_weights)
        parts.append(strap)

    # 2. Opaque Royal Blue Satin Inner A-Line Skirt Lining (tucked cleanly inside waist, generous shoe clearance!)
    lining_sec = []
    for si in range(11):
        t = si / 10.0
        z_cur = 0.046 + (0.990 - 0.046) * t
        fl = (1.0 - t) ** 0.98
        rx = 0.136 + 0.268 * fl
        ry = 0.091 + 0.242 * fl
        back_b = 0.032 * smoothstep(0.45, 0.88, z_cur) + 0.016
        lining_sec.append((z_cur, 0.0, 0.008 * fl, rx, ry, back_b, 0.014))

    lining = create_loft_mesh(f"{name}_lining", lining_sec, MAT_01_LINING, segs=88, subdiv=1, solidify=0.0018)
    assign_weights(lining, dw_lining)
    parts.append(lining)

    # 3. Voluminous Floor-Length Sparkling Tulle Over-Skirt (tucked inside waist — zero white rim!)
    tulle_sec = []
    for si in range(14):
        t = si / 13.0
        z_cur = 0.028 + (0.986 - 0.028) * t
        fl = (1.0 - t) ** 0.96
        rx = 0.140 + 0.340 * fl
        ry = 0.095 + 0.308 * fl
        back_b = 0.036 * smoothstep(0.42, 0.88, z_cur) + 0.022
        tulle_sec.append((z_cur, 0.0, 0.014 * fl, rx, ry, back_b, 0.016))

    def sculpt_sparkle_tulle(x, y, z, ca, sa, ang, v_norm):
        sk_t = smoothstep(0.970, 0.028, z)
        wave = (
            math.sin(ang * 18.0 + 0.2) * 0.52
            + math.sin(ang * 9.0 - 0.5) * 0.32
            + math.sin(ang * 5.0 + 0.9) * 0.16
        )
        r_len = math.hypot(x, y)
        if r_len > 1e-5:
            amp = 0.032 * (sk_t ** 1.08)
            x += (x / r_len) * (wave * amp)
            y += (y / r_len) * (wave * amp)
        return (x, y, z)

    tulle = create_loft_mesh(f"{name}_tulle", tulle_sec, MAT_01_TULLE, segs=128, subdiv=1, sculpt_fn=sculpt_sparkle_tulle, solidify=0.0014)
    assign_weights(tulle, dw_tulle)
    parts.append(tulle)

    # Matching royal beaded waist seam trim so bodice-to-skirt transition is seamless
    waist_sec = [
        (0.958, 0.0, -0.003, 0.149, 0.102, 0.012, 0.011),
        (0.980, 0.0, -0.003, 0.146, 0.100, 0.011, 0.011),
    ]
    waist_band = create_loft_mesh(f"{name}_waist_trim", waist_sec, MAT_01_BODICE, segs=72, subdiv=1, solidify=0.0022)
    assign_weights(waist_band, torso_weights)
    parts.append(waist_band)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 19-02: SATIN SLIP DRESS (Burgundy Silk-Satin Cowl Neck + Open Back + High Slit)
# ------------------------------------------------------------
def build_02_satin_slip():
    name = "dress_19_02_satin_slip"
    parts = []
    dw = make_dress_weights(phys_scale=0.34, z_hem=0.185, phys_start_z=0.90)

    # Bias-cut figure-skimming midi/ankle silk-satin silhouette with generous leg/ankle clearance & high front-left slit
    slip_sec = [
        (0.185, 0.0,  0.006, 0.258, 0.204, 0.022, 0.014),  # fluid flared ankle hem (zero shoe poke-through!)
        (0.295, 0.0,  0.004, 0.238, 0.184, 0.024, 0.013),
        (0.420, 0.0,  0.003, 0.220, 0.164, 0.025, 0.012),
        (0.540, 0.0,  0.002, 0.208, 0.150, 0.027, 0.011),
        (0.640, 0.0,  0.001, 0.202, 0.142, 0.030, 0.011),  # top of high front-left slit
        (0.750, 0.0,  0.000, 0.200, 0.138, 0.035, 0.011),
        (0.845, 0.0, -0.001, 0.194, 0.131, 0.036, 0.011),  # sculpted hip curve
        (0.920, 0.0, -0.002, 0.160, 0.109, 0.018, 0.010),
        (0.990, 0.0, -0.003, 0.138, 0.094, 0.009, 0.010),  # bias-cut cinched waist
        (1.070, 0.0, -0.004, 0.148, 0.103, 0.009, 0.013),
        (1.145, 0.0, -0.006, 0.157, 0.111, 0.009, 0.016),
        (1.205, 0.0, -0.008, 0.163, 0.117, 0.009, 0.020),
        (1.258, 0.0, -0.006, 0.153, 0.103, 0.008, 0.016),  # draped cowl top edge
    ]

    def sculpt_satin_slip(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.046)
        if z > 1.12:
            t_top = smoothstep(1.12, 1.258, z)
            if sa < -0.15:
                cowl_w = math.exp(-((x / 0.068) ** 2)) * smoothstep(-0.15, -0.55, sa)
                z -= 0.058 * cowl_w * t_top
                cowl_fold = math.sin((z - 1.15) * 72.0) * 0.0065 * cowl_w * smoothstep(1.14, 1.24, z)
                y -= (0.010 * cowl_w * t_top + cowl_fold)
            elif sa > 0.15:
                back_w = smoothstep(0.15, 0.55, sa)
                z -= 0.104 * back_w * t_top
            if abs(ca) > 0.62:
                z -= 0.044 * smoothstep(0.62, 0.96, abs(ca)) * t_top

        # Liquid satin soft bias-cut drape folds below waist
        if z < 0.96:
            sk_t = smoothstep(0.96, 0.185, z) ** 1.12
            wave = math.sin(ang * 9.0 + 0.4) * 0.60 + math.sin(ang * 5.0 - 0.3) * 0.40
            r_len = math.hypot(x, y)
            if r_len > 1e-5:
                amp = 0.017 * sk_t
                x += (x / r_len) * (wave * amp)
                y += (y / r_len) * (wave * amp)
        return (x, y, z)

    body = create_loft_mesh(
        f"{name}_body", slip_sec, MAT_02_SATIN, segs=112, subdiv=1,
        sculpt_fn=sculpt_satin_slip, solidify=0.0026,
        slit_cfg=(-math.pi * 0.29, 0.640, 0.34),
    )
    assign_weights(body, dw)
    parts.append(body)

    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        strap_pts = [
            ((sx * 0.088, -0.098, 1.244), 0.0038, 0.0024),
            ((sx * 0.102, -0.054, 1.320), 0.0038, 0.0024),
            ((sx * 0.105, -0.002, 1.356), 0.0038, 0.0024),
            ((sx * 0.096,  0.052, 1.322), 0.0038, 0.0024),
            ((sx * 0.084,  0.092, 1.225), 0.0038, 0.0024),
            ((sx * 0.072,  0.096, 1.156), 0.0038, 0.0024),
        ]
        strap = create_tube_along_points(f"{name}_strap_{sname}", strap_pts, MAT_02_SATIN, segs=10, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(strap, torso_weights)
        parts.append(strap)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 19-03: BALL GOWN (Blush Pink Off-Shoulder Sweetheart + Lace-Up Corset Back + Voluminous Tulle)
# ------------------------------------------------------------
def build_03_ball_gown():
    name = "dress_19_03_ball_gown"
    parts = []
    dw = make_dress_weights(phys_scale=0.38, z_hem=0.028, phys_start_z=0.96)

    # 1. Fitted Sweetheart Floral Lace Bodice
    bodice_sec = [
        (0.935, 0.0, -0.003, 0.152, 0.103, 0.013, 0.010),
        (0.985, 0.0, -0.003, 0.141, 0.095, 0.010, 0.010),
        (1.050, 0.0, -0.004, 0.147, 0.102, 0.009, 0.012),
        (1.125, 0.0, -0.005, 0.154, 0.108, 0.009, 0.014),
        (1.198, 0.0, -0.007, 0.161, 0.114, 0.009, 0.017),
        (1.258, 0.0, -0.005, 0.154, 0.102, 0.008, 0.012),
    ]

    def sculpt_sweetheart_bodice(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.047)
        if z > 1.18:
            t_top = smoothstep(1.18, 1.258, z)
            if sa < -0.15:
                sw_dip = math.exp(-((x / 0.045) ** 2)) * 0.048 * smoothstep(-0.15, -0.55, sa)
                z -= sw_dip * t_top
            if abs(ca) > 0.64:
                z -= 0.024 * smoothstep(0.64, 0.96, abs(ca)) * t_top
            elif sa > 0.25:
                z -= 0.016 * smoothstep(0.25, 0.60, sa) * t_top
        return (x, y, z)

    bodice = create_loft_mesh(f"{name}_bodice", bodice_sec, MAT_03_BODICE, segs=88, subdiv=1, sculpt_fn=sculpt_sweetheart_bodice, solidify=0.0030)
    assign_weights(bodice, torso_weights)
    parts.append(bodice)

    # 2. Draped Off-Shoulder Cuff Band wrapping smoothly across chest, upper arms & back
    off_sec = [
        (1.202, 0.0, -0.005, 0.242, 0.132, 0.014, 0.020),
        (1.228, 0.0, -0.005, 0.236, 0.126, 0.013, 0.019),
        (1.252, 0.0, -0.004, 0.220, 0.114, 0.011, 0.015),
    ]

    def sculpt_off_cuff(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.036)
        if sa < -0.25:
            sw = math.exp(-((x / 0.055) ** 2)) * 0.030 * smoothstep(-0.25, -0.60, sa)
            z -= sw
        z -= (abs(ca) ** 2.0) * 0.018
        return (x, y, z)

    off_band = create_loft_mesh(f"{name}_off_shoulder", off_sec, MAT_03_BODICE, segs=96, subdiv=1, sculpt_fn=sculpt_off_cuff, solidify=0.0030)
    assign_weights(off_band, off_shoulder_band_weights)
    parts.append(off_band)

    # 3. Authentic 3D Lace-Up Corset Back
    for sx, tag in ((-1.0, "R"), (1.0, "L")):
        placket_pts = [
            ((sx * 0.026, 0.105, 0.995), 0.0048, 0.0032),
            ((sx * 0.029, 0.115, 1.075), 0.0048, 0.0032),
            ((sx * 0.032, 0.121, 1.155), 0.0048, 0.0032),
            ((sx * 0.035, 0.114, 1.232), 0.0048, 0.0032),
        ]
        pl = create_tube_along_points(f"{name}_placket_{tag}", placket_pts, MAT_03_RIBBON, segs=8, cap_start=True, cap_end=True, subdiv=0)
        assign_weights(pl, torso_weights)
        parts.append(pl)

    z_laces = [1.015, 1.055, 1.095, 1.135, 1.175, 1.215]
    for idx in range(len(z_laces) - 1):
        za, zb = z_laces[idx], z_laces[idx + 1]
        ya = 0.116 + 0.010 * math.sin((za - 0.98) * 9.0)
        yb = 0.116 + 0.010 * math.sin((zb - 0.98) * 9.0)
        wa = 0.024 + (za - 0.98) * 0.042
        wb = 0.024 + (zb - 0.98) * 0.042
        for s_dir in (1.0, -1.0):
            r_pts = [
                ((-s_dir * wa, ya, za), 0.0028, 0.0018),
                ((0.0, 0.5 * (ya + yb) + 0.003, 0.5 * (za + zb)), 0.0028, 0.0018),
                ((s_dir * wb, yb, zb), 0.0028, 0.0018),
            ]
            rb = create_tube_along_points(f"{name}_lace_{idx}_{int(s_dir)}", r_pts, MAT_03_RIBBON, segs=6, cap_start=True, cap_end=True, subdiv=0)
            assign_weights(rb, torso_weights)
            parts.append(rb)

    # 4. Grand Voluminous Pleated Princess Floor-Length Tulle Ballgown Skirt (tucked inside waist!)
    ball_sec = []
    n_rings = 15
    for si in range(n_rings):
        t = si / (n_rings - 1)
        z_cur = 0.028 + (0.986 - 0.028) * t
        dome = math.sin((1.0 - t) * math.pi * 0.52) ** 0.86
        rx = 0.138 + 0.405 * dome
        ry = 0.094 + 0.368 * dome
        back_b = 0.038 * dome + 0.016
        ball_sec.append((z_cur, 0.0, 0.020 * dome, rx, ry, back_b, 0.018))

    def sculpt_ballgown_skirt(x, y, z, ca, sa, ang, v_norm):
        sk_t = smoothstep(0.972, 0.028, z)
        wave = (
            math.sin(ang * 16.0 + 0.3) * 0.54
            + math.sin(ang * 8.0 - 0.4) * 0.30
            + math.sin(ang * 4.0 + 0.8) * 0.16
        )
        r_len = math.hypot(x, y)
        if r_len > 1e-5:
            amp = 0.036 * (sk_t ** 1.05)
            x += (x / r_len) * (wave * amp)
            y += (y / r_len) * (wave * amp)
        return (x, y, z)

    skirt = create_loft_mesh(f"{name}_skirt", ball_sec, MAT_03_TULLE, segs=128, subdiv=1, sculpt_fn=sculpt_ballgown_skirt, solidify=0.0022)
    assign_weights(skirt, dw)
    parts.append(skirt)

    # Seamless blush satin waist seam ribbon
    waist_sec = [
        (0.962, 0.0, -0.003, 0.148, 0.101, 0.011, 0.011),
        (0.982, 0.0, -0.003, 0.145, 0.099, 0.010, 0.010),
    ]
    waist_band = create_loft_mesh(f"{name}_waist_ribbon", waist_sec, MAT_03_RIBBON, segs=72, subdiv=1, solidify=0.0020)
    assign_weights(waist_band, torso_weights)
    parts.append(waist_band)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 19-04: COCKTAIL DRESS (Black One-Shoulder Diagonal Ruffle Mini + Side Cascade)
# ------------------------------------------------------------
def build_04_cocktail_dress():
    name = "dress_19_04_cocktail"
    parts = []
    dw = make_dress_weights(phys_scale=0.20, z_hem=0.510, phys_start_z=0.76)

    # 1. Fitted Sleek Jet-Black One-Shoulder Mini Body with Pronounced Diagonal Ruching & Flounced Hem
    mini_sec = [
        (0.510, 0.0,  0.002, 0.218, 0.158, 0.020, 0.012),
        (0.558, 0.0,  0.001, 0.196, 0.140, 0.021, 0.011),
        (0.625, 0.0,  0.001, 0.190, 0.133, 0.024, 0.011),
        (0.730, 0.0,  0.000, 0.197, 0.135, 0.032, 0.011),
        (0.835, 0.0, -0.001, 0.195, 0.131, 0.036, 0.011),
        (0.915, 0.0, -0.002, 0.164, 0.111, 0.020, 0.010),
        (0.985, 0.0, -0.003, 0.139, 0.095, 0.009, 0.010),
        (1.060, 0.0, -0.004, 0.147, 0.102, 0.009, 0.012),
        (1.135, 0.0, -0.005, 0.154, 0.108, 0.009, 0.014),
        (1.200, 0.0, -0.007, 0.161, 0.114, 0.009, 0.017),
        (1.262, 0.0, -0.005, 0.155, 0.102, 0.008, 0.012),
        (1.310, 0.0, -0.002, 0.145, 0.088, 0.006, 0.008),
    ]

    def sculpt_cocktail(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.045)
        if z > 1.15:
            t_top = smoothstep(1.15, 1.310, z)
            right_t = smoothstep(0.45, -0.85, ca)
            z -= 0.098 * right_t * t_top
        # Crisp diagonal waist/hip ruching folds matching reference 19-04
        if 0.62 < z < 1.04:
            env = smoothstep(0.62, 0.70, z) * smoothstep(1.04, 0.94, z)
            ruche = math.sin(z * 58.0 - x * 18.0) * 0.0052 * env
            r_len = math.hypot(x, y)
            if r_len > 1e-5:
                x += (x / r_len) * ruche
                y += (y / r_len) * ruche
        if z < 0.59:
            hm_t = smoothstep(0.59, 0.510, z) ** 1.15
            wave = math.sin(ang * 14.0 + 0.3) * 0.70 + math.sin(ang * 7.0 - 0.4) * 0.30
            r_len = math.hypot(x, y)
            if r_len > 1e-5:
                amp = 0.015 * hm_t
                x += (x / r_len) * (wave * amp)
                y += (y / r_len) * (wave * amp)
            z += wave * 0.006 * hm_t
        return (x, y, z)

    body = create_loft_mesh(f"{name}_body", mini_sec, MAT_04_BLACK, segs=108, subdiv=1, sculpt_fn=sculpt_cocktail, solidify=0.0030)
    assign_weights(body, dw)
    parts.append(body)

    # 2. Broad Left One-Shoulder Strap (+X)
    strap_pts = [
        ((0.072, -0.094, 1.272), 0.026, 0.0052),
        ((0.098, -0.060, 1.328), 0.025, 0.0054),
        ((0.106, -0.004, 1.358), 0.024, 0.0052),
        ((0.096,  0.050, 1.330), 0.025, 0.0054),
        ((0.076,  0.088, 1.270), 0.026, 0.0052),
    ]
    strap = create_tube_along_points(f"{name}_left_strap", strap_pts, MAT_04_BLACK, segs=14, cap_start=True, cap_end=True, subdiv=1)
    assign_weights(strap, torso_weights)
    parts.append(strap)

    # 3. Sculpted 3D Diagonal Ruffle Flounce hugging the one-shoulder neckline cleanly
    n_u_ruf, n_v_ruf = 64, 8
    ruf_grid = []
    for iv in range(n_v_ruf):
        tv = iv / (n_v_ruf - 1)
        row = []
        for iu in range(n_u_ruf):
            tu = iu / (n_u_ruf - 1)
            ang = tu * 2.0 * math.pi
            ca, sa = math.cos(ang), math.sin(ang)
            right_t = smoothstep(0.45, -0.85, ca)
            z_base = 1.312 - 0.102 * right_t + max(0.0, ca) ** 1.8 * 0.036
            rx_n = 0.154
            ry_n = 0.104 + (0.040 if sa < -0.1 else 0.009)
            bx = rx_n * ca
            by = ry_n * sa + bust_offset(bx, z_base, sa, amp=0.024)
            wave = math.sin(tu * math.pi * 16.0) * 0.013 * (tv ** 1.1)
            out_r = 0.004 + tv * (0.034 + 0.012 * max(0.0, ca)) + wave
            r_len = max(1e-5, math.hypot(bx, by))
            px = bx + (bx / r_len) * out_r
            py = by + (by / r_len) * out_r
            pz = z_base - tv * 0.052 + math.cos(tu * math.pi * 16.0) * 0.008 * tv
            row.append((px, py, pz))
        ruf_grid.append(row)

    neck_ruffle = create_grid_panel(f"{name}_neck_ruffle", ruf_grid, MAT_04_BLACK, solidify=0.0022, subdiv=1)
    assign_weights(neck_ruffle, torso_weights)
    parts.append(neck_ruffle)

    # 4. Integrated Cascading Side-Skirt Ruffle Panel along wearer's LEFT hip/thigh (+X, -Y)
    n_vs, n_us = 22, 12
    side_grid = []
    for iv in range(n_vs):
        tv = iv / (n_vs - 1)
        z_cur = 0.925 - tv * 0.415
        ang_c = -math.pi * 0.24 + tv * (math.pi * 0.10)
        rx_s = 0.172 + 0.028 * math.sin(tv * math.pi * 0.85) + 0.014 * tv
        ry_s = 0.120 + 0.020 * math.sin(tv * math.pi * 0.85) + 0.012 * tv
        row = []
        for iu in range(n_us):
            tu = iu / (n_us - 1)
            ang = ang_c + (tu - 0.30) * 0.30
            ca, sa = math.cos(ang), math.sin(ang)
            fold = math.sin(tv * math.pi * 6.5 + tu * 2.2) * 0.013 * (tu ** 1.15)
            out_c = 0.004 + tu * 0.034 + fold
            px = (rx_s + out_c) * ca
            py = (ry_s + out_c) * sa
            pz = z_cur - 0.018 * tu + math.cos(tv * math.pi * 6.5) * 0.007 * tu
            row.append((px, py, pz))
        side_grid.append(row)

    side_ruffle = create_grid_panel(f"{name}_side_ruffle", side_grid, MAT_04_BLACK, solidify=0.0022, subdiv=1)
    assign_weights(side_ruffle, make_dress_weights(phys_scale=0.28, z_hem=0.51, phys_start_z=0.90))
    parts.append(side_ruffle)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 19-05: CAPE GOWN (Emerald Green Lace Keyhole Bodice + Flowing Draped Chiffon Cape Sleeves)
# ------------------------------------------------------------
def build_05_cape_gown():
    name = "dress_19_05_cape_gown"
    parts = []
    dw_lining = make_dress_weights(phys_scale=0.36, z_hem=0.045, phys_start_z=0.95)
    dw_chiffon = make_dress_weights(phys_scale=0.46, z_hem=0.028, phys_start_z=0.95)

    # 1. Ornate Emerald Floral Lace Bodice with High Neck & Front/Back Teardrop Keyhole Cutouts
    bodice_sec = [
        (0.932, 0.0, -0.003, 0.154, 0.104, 0.013, 0.010),
        (0.985, 0.0, -0.003, 0.141, 0.095, 0.010, 0.010),
        (1.050, 0.0, -0.004, 0.147, 0.102, 0.009, 0.012),
        (1.125, 0.0, -0.005, 0.154, 0.108, 0.009, 0.014),
        (1.198, 0.0, -0.007, 0.161, 0.114, 0.009, 0.017),
        (1.268, 0.0, -0.004, 0.152, 0.098, 0.008, 0.012),
        (1.324, 0.0, -0.001, 0.138, 0.082, 0.006, 0.007),
        (1.358, 0.0,  0.001, 0.108, 0.066, 0.004, 0.004),
    ]

    def sculpt_keyhole_bodice(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.045)
        if z > 1.18:
            t_top = smoothstep(1.18, 1.358, z)
            if sa < -0.25 and abs(x) < 0.048:
                wf = max(0.0, 1.0 - abs(x) / 0.048) * smoothstep(-0.25, -0.65, sa)
                z -= 0.120 * wf * t_top
            elif sa > 0.25 and abs(x) < 0.050:
                wb = max(0.0, 1.0 - abs(x) / 0.050) * smoothstep(0.25, 0.65, sa)
                z -= 0.140 * wb * t_top
            if abs(ca) > 0.68:
                z -= 0.050 * smoothstep(0.68, 0.96, abs(ca)) * t_top
        return (x, y, z)

    bodice = create_loft_mesh(f"{name}_bodice", bodice_sec, MAT_05_LACE, segs=88, subdiv=1, sculpt_fn=sculpt_keyhole_bodice, solidify=0.0028)
    assign_weights(bodice, torso_weights)
    parts.append(bodice)

    # Smooth emerald lace collar framing the front & back keyhole cutouts
    collar_sec = [
        (1.348, 0.0, 0.001, 0.072, 0.062, 0.004, 0.004),
        (1.366, 0.0, 0.001, 0.068, 0.059, 0.004, 0.004),
    ]
    collar = create_loft_mesh(f"{name}_collar", collar_sec, MAT_05_LACE, segs=48, subdiv=1, solidify=0.0028)
    assign_weights(collar, torso_weights)
    parts.append(collar)

    # Smooth contoured shoulder lace yokes (blends organically into the chiffon cape sleeves)
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        cap_pts = [
            ((sx * 0.066, -0.064, 1.344), 0.022, 0.0045),
            ((sx * 0.115, -0.022, 1.352), 0.028, 0.0048),
            ((sx * 0.154,  0.002, 1.334), 0.026, 0.0048),
            ((sx * 0.115,  0.036, 1.348), 0.028, 0.0048),
            ((sx * 0.066,  0.066, 1.342), 0.022, 0.0045),
        ]
        cap = create_tube_along_points(f"{name}_shcap_{sname}", cap_pts, MAT_05_LACE, segs=12, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(cap, torso_weights)
        parts.append(cap)

    # 2. Opaque Emerald Inner Lining Skirt (tucked inside waist, generous shoe clearance!)
    lining_sec = []
    for si in range(11):
        t = si / 10.0
        z_cur = 0.045 + (0.988 - 0.045) * t
        fl = (1.0 - t) ** 0.98
        rx = 0.136 + 0.252 * fl
        ry = 0.091 + 0.228 * fl
        back_b = 0.034 * smoothstep(0.45, 0.88, z_cur) + 0.016
        lining_sec.append((z_cur, 0.0, 0.008 * fl, rx, ry, back_b, 0.014))

    lining = create_loft_mesh(f"{name}_lining", lining_sec, MAT_05_LINING, segs=88, subdiv=1, solidify=0.0018)
    assign_weights(lining, dw_lining)
    parts.append(lining)

    # 3. Flowing Pleated Sheer Emerald Chiffon Outer Skirt (tucked inside waist — zero white rim!)
    chiff_sec = []
    for si in range(14):
        t = si / 13.0
        z_cur = 0.028 + (0.984 - 0.028) * t
        fl = (1.0 - t) ** 0.96
        rx = 0.140 + 0.312 * fl
        ry = 0.095 + 0.284 * fl
        back_b = 0.038 * smoothstep(0.42, 0.88, z_cur) + 0.020
        chiff_sec.append((z_cur, 0.0, 0.014 * fl, rx, ry, back_b, 0.016))

    def sculpt_emerald_chiffon(x, y, z, ca, sa, ang, v_norm):
        sk_t = smoothstep(0.968, 0.028, z)
        wave = (
            math.sin(ang * 16.0 + 0.4) * 0.56
            + math.sin(ang * 8.0 - 0.3) * 0.28
            + math.sin(ang * 4.0 + 0.9) * 0.16
        )
        r_len = math.hypot(x, y)
        if r_len > 1e-5:
            amp = 0.028 * (sk_t ** 1.08)
            x += (x / r_len) * (wave * amp)
            y += (y / r_len) * (wave * amp)
        return (x, y, z)

    chiff_skirt = create_loft_mesh(f"{name}_chiffon_skirt", chiff_sec, MAT_05_CHIFFON, segs=120, subdiv=1, sculpt_fn=sculpt_emerald_chiffon, solidify=0.0014)
    assign_weights(chiff_skirt, dw_chiffon)
    parts.append(chiff_skirt)

    # Matching emerald waist seam trim
    waist_sec = [
        (0.958, 0.0, -0.003, 0.148, 0.101, 0.011, 0.011),
        (0.978, 0.0, -0.003, 0.145, 0.099, 0.010, 0.010),
    ]
    waist_band = create_loft_mesh(f"{name}_waist_trim", waist_sec, MAT_05_LACE, segs=72, subdiv=1, solidify=0.0020)
    assign_weights(waist_band, torso_weights)
    parts.append(waist_band)

    # 4. Redesigned Soft Flowing Sheer Chiffon Cape Sleeves (curved drape over shoulders/arms -> billowing pleated floor sweep!)
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        n_vc, n_uc = 30, 18
        cape_grid = []
        for iv in range(n_vc):
            tv = iv / (n_vc - 1)
            z_cur = 1.352 - tv * 1.318
            # Smooth C-arc around the outer arm & back, billowing gracefully toward floor
            row = []
            for iu in range(n_uc):
                tu = iu / (n_uc - 1)  # 0 = front-arm drape edge, 0.5 = outer arm/hip, 1 = flowing back edge
                # Arc angle wraps gently around outer shoulder/arm
                arc_ang = (0.12 - 0.08 * tv) * (1.0 - tu) + (1.28 + 0.18 * tv) * tu
                arm_env = math.sin(min(1.0, tv * 1.65) * math.pi)
                rad_x = 0.155 + 0.068 * arm_env + 0.345 * (tv ** 1.05)
                rad_y = 0.082 + 0.032 * arm_env + 0.335 * (tv ** 1.02)

                px = sx * (0.048 + math.cos(arc_ang) * rad_x)
                py = -0.042 * (1.0 - tu) * (1.0 - tv * 0.7) + math.sin(arc_ang) * rad_y

                # Rich organic billowing chiffon pleats
                fold = (
                    math.sin(tu * math.pi * 5.0 + tv * 1.8) * 0.022
                    + math.sin(tu * math.pi * 2.5 - tv * 1.2) * 0.014
                ) * (tv ** 0.78)
                px += sx * fold * 0.55
                py += fold * 0.82
                pz = z_cur - 0.024 * math.sin(tu * math.pi) * tv
                row.append((px, py, pz))
            cape_grid.append(row)

        cape_obj = create_grid_panel(f"{name}_cape_{sname}", cape_grid, MAT_05_CHIFFON, solidify=0.0014, subdiv=0)
        assign_weights(cape_obj, make_cape_weights(sx))
        parts.append(cape_obj)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 19-06: STRUCTURED CORSET EVENING DRESS (Black Strapless Boned Corset + Draped Satin Slit Skirt)
# ------------------------------------------------------------
def build_06_corset_evening():
    name = "dress_19_06_corset_evening"
    parts = []
    dw = make_dress_weights(phys_scale=0.38, z_hem=0.032, phys_start_z=0.92)

    # 1. Dramatic Strapless Sweetheart Structured Boned Corset Bodice (deep matte-velvet)
    corset_sec = [
        (0.935, 0.0, -0.003, 0.150, 0.102, 0.013, 0.011),
        (1.005, 0.0, -0.003, 0.138, 0.094, 0.009, 0.010),
        (1.072, 0.0, -0.004, 0.146, 0.102, 0.009, 0.012),
        (1.138, 0.0, -0.005, 0.154, 0.109, 0.009, 0.015),
        (1.202, 0.0, -0.007, 0.163, 0.116, 0.009, 0.019),
        (1.258, 0.0, -0.005, 0.154, 0.102, 0.008, 0.012),
    ]

    def sculpt_corset(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.050)
        if z > 1.18:
            t_top = smoothstep(1.18, 1.258, z)
            if sa < -0.15:
                sw_dip = math.exp(-((x / 0.042) ** 2)) * 0.058 * smoothstep(-0.15, -0.55, sa)
                z -= sw_dip * t_top
            if abs(ca) > 0.62:
                z -= 0.032 * smoothstep(0.62, 0.96, abs(ca)) * t_top
            elif sa > 0.25:
                z -= 0.034 * smoothstep(0.25, 0.60, sa) * t_top
        if z < 0.99 and sa < -0.25:
            basque = math.exp(-((x / 0.060) ** 2)) * 0.024 * smoothstep(0.99, 0.945, z) * smoothstep(-0.25, -0.60, sa)
            z -= basque
        return (x, y, z)

    corset = create_loft_mesh(f"{name}_corset", corset_sec, MAT_06_CORSET, segs=96, subdiv=1, sculpt_fn=sculpt_corset, solidify=0.0036)
    assign_weights(corset, torso_weights)
    parts.append(corset)

    # Raised 3D structural boning ribs along front & back corset panels
    for ang_deg in (-150, -120, -60, -30, 35, 75, 105, 145):
        ar = math.radians(ang_deg)
        ca, sa = math.cos(ar), math.sin(ar)
        pts = []
        for z_b in (0.955, 1.030, 1.112, 1.188, 1.232):
            rx_b = 0.141 + 0.022 * smoothstep(0.955, 1.202, z_b)
            ry_b = 0.097 + 0.019 * smoothstep(0.955, 1.202, z_b)
            bx = rx_b * ca
            by = ry_b * sa + bust_offset(bx, z_b, sa, amp=0.049)
            r_len = max(1e-5, math.hypot(bx, by))
            pts.append(((bx + (bx / r_len) * 0.0046, by + (by / r_len) * 0.0046, z_b), 0.0032, 0.0022))
        rib = create_tube_along_points(f"{name}_bone_{ang_deg}", pts, MAT_06_SATIN, segs=6, cap_start=True, cap_end=True, subdiv=0)
        assign_weights(rib, torso_weights)
        parts.append(rib)

    # 2. Lustrous Draped/Gathered Jet-Black Duchesse Satin Wrap Skirt (tucked inside corset waist + generous footwear/slit clearance!)
    skirt_sec = []
    n_sk = 15
    for si in range(n_sk):
        t = si / (n_sk - 1)
        z_cur = 0.032 + (0.980 - 0.032) * t
        fl = (1.0 - t) ** 0.96
        # Pronounced sculpted draped fullness over hips transitioning into sweeping floor-length hem
        hip_drape = 0.030 * math.sin(smoothstep(0.54, 0.96, z_cur) * math.pi)
        rx = 0.142 + 0.278 * fl + hip_drape
        ry = 0.096 + 0.244 * fl + hip_drape * 0.85
        back_b = 0.042 * smoothstep(0.45, 0.88, z_cur) + 0.022
        skirt_sec.append((z_cur, 0.0, 0.014 * fl, rx, ry, back_b, 0.016))

    def sculpt_draped_wrap_skirt(x, y, z, ca, sa, ang, v_norm):
        sk_t = smoothstep(0.965, 0.032, z)
        r_len = math.hypot(x, y)
        if r_len > 1e-5:
            # Deep dramatic asymmetric diagonal cowl ruching across front & back hips (matches reference 19-06!)
            hip_env = smoothstep(0.42, 0.72, z) * smoothstep(0.965, 0.86, z)
            diag_drape = (
                math.sin(z * 42.0 - x * 24.0 + y * 10.0) * 0.019
                + math.sin(z * 21.0 - x * 12.0) * 0.010
            ) * hip_env
            # Lush flowing vertical folds toward the floor hem
            hem_wave = (
                math.sin(ang * 13.0 + 0.4) * 0.60
                + math.sin(ang * 6.0 - 0.3) * 0.40
            ) * 0.025 * (sk_t ** 1.12)
            rad_off = diag_drape + hem_wave
            x += (x / r_len) * rad_off
            y += (y / r_len) * rad_off
        return (x, y, z)

    # High front-left leg slit shifted cleanly over left thigh (+X, -Y -> ang = -math.pi * 0.28) with generous clearance
    skirt = create_loft_mesh(
        f"{name}_satin_skirt", skirt_sec, MAT_06_SATIN, segs=124, subdiv=1,
        sculpt_fn=sculpt_draped_wrap_skirt, solidify=0.0026,
        slit_cfg=(-math.pi * 0.28, 0.710, 0.48),
    )
    assign_weights(skirt, dw)
    parts.append(skirt)

    # Seamless satin waist drape band covering corset-to-skirt join (zero white rim!)
    waist_sec = [
        (0.938, 0.0, -0.003, 0.156, 0.107, 0.015, 0.013),
        (0.968, 0.0, -0.003, 0.148, 0.101, 0.012, 0.012),
    ]
    waist_wrap = create_loft_mesh(f"{name}_waist_wrap", waist_sec, MAT_06_SATIN, segs=80, subdiv=1, solidify=0.0024)
    assign_weights(waist_wrap, torso_weights)
    parts.append(waist_wrap)

    # 3. Prominent Sculpted 3D Gathered Satin Hip Knot & Cascading Wrap Sash at top of front-left slit!
    n_vk, n_uk = 18, 12
    knot_grid = []
    for iv in range(n_vk):
        tv = iv / (n_vk - 1)
        z_cur = 0.945 - tv * 0.340
        ang_c = -math.pi * 0.27 + tv * 0.06
        rx_k = 0.172 + 0.048 * math.sin(tv * math.pi * 0.72)
        ry_k = 0.124 + 0.036 * math.sin(tv * math.pi * 0.72)
        row = []
        for iu in range(n_uk):
            tu = iu / (n_uk - 1)
            ang = ang_c + (tu - 0.5) * (0.40 - 0.12 * tv)
            ca, sa = math.cos(ang), math.sin(ang)
            pleat = math.sin(tu * math.pi * 5.0) * 0.014
            out_k = 0.014 + 0.020 * math.sin(tv * math.pi) + pleat
            row.append(((rx_k + out_k) * ca, (ry_k + out_k) * sa, z_cur))
        knot_grid.append(row)

    hip_drape_knot = create_grid_panel(f"{name}_hip_drape_knot", knot_grid, MAT_06_SATIN, solidify=0.0026, subdiv=1)
    assign_weights(hip_drape_knot, dw)
    parts.append(hip_drape_knot)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


outfit_01 = build_01_evening_gown()
outfit_02 = build_02_satin_slip()
outfit_03 = build_03_ball_gown()
outfit_04 = build_04_cocktail_dress()
outfit_05 = build_05_cape_gown()
outfit_06 = build_06_corset_evening()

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
print(f"Exported Batch 19 Evening & Party Dresses GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 4. RENDER BALANCED STUDIO 3D THUMBNAILS (3x2 ATLAS)
# ============================================================
OUTFIT_NAMES = [
    "dress_19_01_evening_gown",
    "dress_19_02_satin_slip",
    "dress_19_03_ball_gown",
    "dress_19_04_cocktail",
    "dress_19_05_cape_gown",
    "dress_19_06_corset_evening",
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
scene.view_settings.exposure = -0.15

world = bpy.data.worlds.new("Dresses19ThumbWorld")
scene.world = world
world.use_nodes = True
nt = world.node_tree
bg = nt.nodes.get("Background")
bg.inputs["Color"].default_value = (0.78, 0.74, 0.68, 1.0)
bg.inputs["Strength"].default_value = 0.68


def add_area(name, loc, rot_deg, energy, size, color):
    ld = bpy.data.lights.new(name, type='AREA')
    ld.energy = energy
    ld.size = size
    ld.color = color
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    lo.rotation_euler = Euler([math.radians(a) for a in rot_deg], 'XYZ')
    scene.collection.objects.link(lo)


add_area("Key", (2.1, -2.0, 2.2), (56, 0, 44), 115, 1.5, (1.0, 0.97, 0.92))
add_area("Fill", (-2.2, -1.6, 1.3), (72, 0, -52), 52, 2.2, (0.88, 0.92, 1.0))
add_area("Rim", (-0.4, 2.2, 1.8), (-60, 0, 180), 82, 1.8, (1.0, 0.92, 0.80))

cam_d = bpy.data.cameras.new("ThumbCam")
cam_d.lens = 52
cam_o = bpy.data.objects.new("ThumbCam", cam_d)
scene.collection.objects.link(cam_o)
scene.camera = cam_o
cam_o.location = Vector((0.24, -3.05, 0.90))
look_dir = Vector((0.0, 0.0, 0.82)) - cam_o.location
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
    if o.type == 'MESH' and o.name.startswith("dress_19_"):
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
    hd.ellipse([24, 18, TILE_W - 24, TILE_H - 26], fill=(242, 196, 100, 56))
    halo = halo.filter(ImageFilter.GaussianBlur(28))
    bg_card.alpha_composite(halo)

    fg = Image.open(out_tile).convert("RGBA")
    bg_card.alpha_composite(fg)

    col = idx % COLS
    row = idx // COLS
    atlas.paste(bg_card, (col * TILE_W, row * TILE_H))

atlas.save(OUT_ATLAS)
print(f"Saved Batch 19 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")
