"""
Build Batch 20 — Special Occasion and Travel Outfits (6 unique, wearable, fully rigged 3D outfits)
into assets/models/clothing/batch20_special_travel.glb,
AND 4 Universal Accessories (Straw Sun Hat, Black Leather Backpack, Black Leather Handbag, Plaid Tartan Scarf)
into assets/models/clothing/batch20_accessories.glb (compatible with ALL 56 hairstyles & all outfits!).

Six Unique Designs (matching Batch 20 reference collage):
1. 20-01 Birthday Party Outfit (special_20_01_birthday_party):
   Dusty rose/blush pink sequin & floral lace sweetheart spaghetti-strap skater mini dress
   with a 2-tier ruffled skirt and a sculpted 3D satin ribbon bow at the back waist.
2. 20-02 Elegant Dinner Outfit (special_20_02_elegant_dinner):
   Deep burgundy/wine lustrous silk-satin one-shoulder draped maxi gown with ruched waist,
   left-hip gathered rosette/drape cascade, high front-left leg slit, and asymmetric thin back strap.
3. 20-03 Beach Vacation Outfit (special_20_03_beach_vacation):
   White tie-front bikini/bralette crop top, high-waisted white-and-coastal-blue palm-leaf printed
   wide-leg palazzo pants, and a flowing matching palm-print open-front 3/4-sleeve kimono cover-up.
4. 20-04 Travel Outfit — Comfort Layering (special_20_04_travel_comfort):
   Separate white ribbed scoop-neck tank top, olive-green cargo jogger pants with drawstring waist,
   3D thigh cargo flap pockets & elastic ankle cuffs, layered under an open beige hooded utility parka.
5. 20-05 Winter Outfit with Coat and Trousers (special_20_05_winter_coat):
   Separate black ribbed turtleneck knit sweater, grey Glen-check plaid wide-leg tailored trousers,
   layered under a light heather-grey structured wool overcoat with notched lapels and back waist belt.
6. 20-06 Festive Modern Party Outfit (special_20_06_festive_modern):
   Lavender/lilac heavily embroidered sleeveless sweetheart crop choli with open tie-back & dangling
   tassels, matching flowing pleated lavender palazzo/skirt trousers, and sheer embroidered lavender
   organza cape/dupatta draped over both shoulders to the floor.

Four Universal Accessories (batch20_accessories.glb):
- acc_straw_sun_hat (Head socket — adapts to all 56 hairstyles)
- acc_black_backpack (Chest socket — clears hair & outerwear)
- acc_black_handbag (Hand_R socket — swings naturally with right hand)
- acc_plaid_scarf (Chest socket — drapes cleanly over tops & coats)

Also renders:
- assets/ui/special_travel_batch20_thumbs.png (3x2 studio 3D atlas)
- assets/ui/batch20_accessories_thumbs.png (2x2 studio 3D atlas)
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch20_special_tex"
TMP_THUMBS = "/tmp/batch20_special_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch20_special_travel.glb"
OUT_ACC_GLB = "/workspace/assets/models/clothing/batch20_accessories.glb"
OUT_ATLAS = "/workspace/assets/ui/special_travel_batch20_thumbs.png"
OUT_ACC_ATLAS = "/workspace/assets/ui/batch20_accessories_thumbs.png"
SISHNA_GLB = "/workspace/assets/models/sishna.glb"

os.makedirs(TMP_TEX, exist_ok=True)
os.makedirs(TMP_THUMBS, exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(OUT_ATLAS), exist_ok=True)


# ============================================================
# 0. PROCEDURAL PBR FABRIC TEXTURE MAPS
# ============================================================
def value_noise_2d(h, w, scale_y, scale_x, seed=42):
    rng = np.random.default_rng(seed)
    gh = max(2, int(scale_y))
    gw = max(2, int(scale_x))
    grid = rng.random((gh, gw), dtype=np.float32)
    img = Image.fromarray((grid * 255).astype(np.uint8), mode="L").resize((w, h), Image.BICUBIC)
    return np.asarray(img, dtype=np.float32) / 255.0


def height_to_normal_png(height_arr, out_path, strength=1.15):
    gy, gx = np.gradient(height_arr)
    nx = -gx * strength
    ny = gy * strength
    nz = np.ones_like(height_arr)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    r = np.clip((nx / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    g = np.clip((ny / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    b = np.clip((nz / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    Image.fromarray(np.stack([r, g, b], axis=-1), mode="RGB").save(out_path)


def make_woven_weave(h, w, freq=4.5, seed=20001):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    weave = (np.sin(xx * freq) * 0.5 + 0.5) * 0.5 + (np.sin(yy * freq) * 0.5 + 0.5) * 0.5
    micro = value_noise_2d(h, w, 160, 160, seed=seed)
    return np.clip(weave * 0.55 + micro * 0.45, 0.0, 1.0)


def make_satin_weave(h, w, seed=20011):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    twill = (np.sin(xx * 4.2 + yy * 1.4) * 0.5 + 0.5) * 0.55 + (np.sin(yy * 5.0) * 0.5 + 0.5) * 0.45
    micro = value_noise_2d(h, w, 140, 140, seed=seed)
    return np.clip(twill * 0.62 + micro * 0.38, 0.0, 1.0)


def save_pbr_maps(
    key,
    img,
    detail_mask_img,
    weave,
    rough_base=0.72,
    detail_rough=0.45,
    normal_strength=1.15,
    tex_size=512,
    rough_min=0.25,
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


# ---- 20-01: DUSTY ROSE SEQUIN & LACE + SATIN BOW ----
def make_rose_sequin_lace_tex(key="sp20_01_rose_lace", size=512):
    W, H = size, size
    weave = make_woven_weave(H, W, freq=5.0, seed=20101)
    soft = value_noise_2d(H, W, 24, 24, seed=20102) - 0.5
    # Warm dusty-rose pink matching reference 20-01
    r = 198.0 + (weave - 0.5) * 8.0 + soft * 6.0
    g = 114.0 + (weave - 0.5) * 7.0 + soft * 5.0
    b = 128.0 + (weave - 0.5) * 7.0 + soft * 5.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 24)
    ed = ImageDraw.Draw(emb)

    rng = np.random.default_rng(20107)
    lace_hi = (238, 178, 190, 225)
    lace_lo = (166, 86, 102, 200)
    seq_hi = (255, 228, 236, 235)
    # Ornate floral lace vines + subtle rose-gold sequins
    for _ in range(44):
        x0, y0 = float(rng.uniform(0, W)), float(rng.uniform(0, H))
        ang = float(rng.uniform(0, math.pi * 2.0))
        pts = [(x0, y0)]
        cx, cy = x0, y0
        for _s in range(7):
            ang += float(rng.uniform(-0.55, 0.55))
            cx += math.cos(ang) * 16.0
            cy += math.sin(ang) * 16.0
            pts.append((cx, cy))
        for ox in (-W, 0, W):
            for oy in (-H, 0, H):
                spts = [(px + ox, py + oy) for (px, py) in pts]
                if all(px < -35 or px > W + 35 for px, _ in spts) or all(py < -35 or py > H + 35 for _, py in spts):
                    continue
                d.line(spts, fill=lace_lo, width=2)
                ed.line(spts, fill=165, width=2)
                for px, py in spts[1::2]:
                    d.ellipse([px - 4.0, py - 2.4, px + 4.0, py + 2.4], fill=lace_hi)
                    ed.ellipse([px - 4.0, py - 2.4, px + 4.0, py + 2.4], fill=215)
    for _ in range(340):
        cx, cy = float(rng.uniform(0, W)), float(rng.uniform(0, H))
        rad = float(rng.uniform(1.1, 2.2))
        col = seq_hi if rng.random() < 0.30 else lace_hi
        d.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=col)
        ed.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=242)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.64, detail_rough=0.28, normal_strength=1.45, tex_size=size, rough_min=0.24)


def make_rose_satin_bow_tex(key="sp20_01_rose_bow", size=256):
    W, H = size, size
    weave = make_satin_weave(H, W, seed=20121)
    r = 194.0 + (weave - 0.5) * 7.0
    g = 110.0 + (weave - 0.5) * 6.0
    b = 124.0 + (weave - 0.5) * 6.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 16)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.44, detail_rough=0.36, normal_strength=0.55, tex_size=size)


# ---- 20-02: DEEP BURGUNDY WINE LIQUID SATIN ----
def make_wine_satin_tex(key="sp20_02_wine_satin", size=512):
    W, H = size, size
    weave = make_satin_weave(H, W, seed=20201)
    soft = value_noise_2d(H, W, 20, 24, seed=20202) - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    drape_sheen = np.sin(xx * 0.04 + yy * 0.06) * 0.5 + 0.5
    r = 104.0 + (weave - 0.5) * 7.0 + soft * 5.0 + (drape_sheen - 0.5) * 12.0
    g = 15.0 + (weave - 0.5) * 3.5 + soft * 2.5 + (drape_sheen - 0.5) * 3.5
    b = 24.0 + (weave - 0.5) * 4.5 + soft * 3.0 + (drape_sheen - 0.5) * 4.5
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.fromarray(np.clip(drape_sheen * 30.0 + 18.0, 0, 255).astype(np.uint8), mode="L")
    return save_pbr_maps(key, img, emb, weave, rough_base=0.42, detail_rough=0.34, normal_strength=0.56, tex_size=size, rough_min=0.32)


# ---- 20-03: WHITE-AND-BLUE TROPICAL PALM LEAF PRINT + WHITE LINEN ----
def make_palm_print_tex(key="sp20_03_palm_print", size=512):
    W, H = size, size
    weave = make_woven_weave(H, W, freq=4.6, seed=20301)
    soft = value_noise_2d(H, W, 24, 24, seed=20302) - 0.5
    # Crisp warm ivory-white linen base
    r = 242.0 + (weave - 0.5) * 6.0 + soft * 4.0
    g = 240.0 + (weave - 0.5) * 6.0 + soft * 4.0
    b = 234.0 + (weave - 0.5) * 6.0 + soft * 4.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 16)

    rng = np.random.default_rng(20311)
    palm_dark = (42, 88, 152, 232)
    palm_mid = (72, 122, 184, 222)
    palm_light = (128, 168, 214, 195)

    # Draw realistic multi-frond coastal-blue tropical palm leaf clusters tiled seamlessly!
    centers = [
        (85, 95, 1.0), (260, 75, 0.9), (430, 120, 1.05),
        (165, 255, 1.05), (365, 270, 0.95),
        (75, 420, 0.95), (265, 435, 1.05), (445, 400, 0.90),
    ]
    for cx0, cy0, sc in centers:
        base_ang = float(rng.uniform(0, math.pi * 2.0))
        for ox in (-W, 0, W):
            for oy in (-H, 0, H):
                cx, cy = cx0 + ox, cy0 + oy
                if cx < -110 or cx > W + 110 or cy < -110 or cy > H + 110:
                    continue
                # 7 radiating palm fronds per cluster
                for k in range(7):
                    fa = base_ang + k * (2.0 * math.pi / 7.0) + float(rng.uniform(-0.12, 0.12))
                    flen = 58.0 * sc * float(rng.uniform(0.82, 1.15))
                    ex = cx + math.cos(fa) * flen
                    ey = cy + math.sin(fa) * flen
                    d.line([(cx, cy), (ex, ey)], fill=palm_dark, width=3)
                    # Leaflets along each frond
                    perp = fa + math.pi * 0.5
                    for s_i in range(2, 9):
                        t = s_i / 9.0
                        lx = cx + math.cos(fa) * (flen * t)
                        ly = cy + math.sin(fa) * (flen * t)
                        leaf_l = 18.0 * sc * math.sin(t * math.pi)
                        for side in (-1.0, 1.0):
                            la = fa + side * 0.65
                            tx = lx + math.cos(la) * leaf_l
                            ty = ly + math.sin(la) * leaf_l
                            col = palm_mid if (s_i % 2 == 0) else palm_light
                            d.line([(lx, ly), (tx, ty)], fill=col, width=3)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.76, detail_rough=0.70, normal_strength=0.72, tex_size=size)


def make_solid_fabric_tex(key, rgb, weave_freq=5.0, rough_base=0.78, seed=20350, rib_x=0.0):
    W, H = 512, 512
    weave = make_woven_weave(H, W, freq=weave_freq, seed=seed)
    soft = value_noise_2d(H, W, 24, 24, seed=seed + 1) - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    rib = (np.sin(xx * rib_x) * 0.5 + 0.5) if rib_x > 0.0 else np.full((H, W), 0.5, dtype=np.float32)
    r = rgb[0] + (weave - 0.5) * 6.0 + soft * 4.0 + (rib - 0.5) * (10.0 if rib_x > 0 else 0.0)
    g = rgb[1] + (weave - 0.5) * 6.0 + soft * 4.0 + (rib - 0.5) * (10.0 if rib_x > 0 else 0.0)
    b = rgb[2] + (weave - 0.5) * 6.0 + soft * 4.0 + (rib - 0.5) * (10.0 if rib_x > 0 else 0.0)
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.fromarray(np.clip(rib * 120.0 + 20.0, 0, 255).astype(np.uint8), mode="L") if rib_x > 0 else Image.new("L", (W, H), 16)
    return save_pbr_maps(key, img, emb, weave, rough_base=rough_base, detail_rough=max(0.45, rough_base - 0.08), normal_strength=1.15 if rib_x > 0 else 0.78, tex_size=512)


# ---- 20-05: GREY GLEN-CHECK PLAID TROUSERS + LIGHT GREY WOOL COAT ----
def make_grey_plaid_trouser_tex(key="sp20_05_grey_plaid", size=512):
    W, H = size, size
    weave = make_woven_weave(H, W, freq=5.5, seed=20501)
    soft = value_noise_2d(H, W, 28, 28, seed=20502) - 0.5
    r = 104.0 + (weave - 0.5) * 9.0 + soft * 4.0
    g = 104.0 + (weave - 0.5) * 9.0 + soft * 4.0
    b = 108.0 + (weave - 0.5) * 9.0 + soft * 4.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 20)
    ed = ImageDraw.Draw(emb)

    # Classic Glen-check / windowpane plaid matching reference 20-05
    step = 64
    for pos in range(0, W, step):
        # Dark charcoal bands
        d.rectangle([pos, 0, pos + 10, H], fill=(56, 56, 62, 130))
        d.rectangle([0, pos, W, pos + 10], fill=(56, 56, 62, 130))
        # Fine crisp ivory/light-grey windowpane overcheck lines
        d.line([(pos + 32, 0), (pos + 32, H)], fill=(192, 192, 198, 175), width=2)
        d.line([(0, pos + 32), (W, pos + 32)], fill=(192, 192, 198, 175), width=2)
        ed.line([(pos + 32, 0), (pos + 32, H)], fill=90, width=2)
        ed.line([(0, pos + 32), (W, pos + 32)], fill=90, width=2)
        # Fine micro-check lines
        for sub in (16, 48):
            d.line([(pos + sub, 0), (pos + sub, H)], fill=(72, 72, 78, 120), width=1)
            d.line([(0, pos + sub), (W, pos + sub)], fill=(72, 72, 78, 120), width=1)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.80, detail_rough=0.72, normal_strength=0.88, tex_size=size)


# ---- 20-06: LAVENDER EMBROIDERED CHOLI, PLEATED PALAZZO & SHEER ORGANZA CAPE ----
def make_lavender_embroidery_tex(key="sp20_06_lav_choli", size=512):
    W, H = size, size
    weave = make_satin_weave(H, W, seed=20601)
    soft = value_noise_2d(H, W, 24, 24, seed=20602) - 0.5
    # Soft pastel lavender-lilac matching reference 20-06
    r = 178.0 + (weave - 0.5) * 8.0 + soft * 5.0
    g = 152.0 + (weave - 0.5) * 7.0 + soft * 5.0
    b = 196.0 + (weave - 0.5) * 9.0 + soft * 6.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 22)
    ed = ImageDraw.Draw(emb)

    rng = np.random.default_rng(20611)
    zari_silver = (232, 224, 244, 238)
    zari_gold = (224, 200, 152, 232)
    lav_deep = (132, 102, 154, 215)
    # Rich symmetrical floral zari & pearl embroidery motifs
    for row in range(6):
        for col in range(6):
            cx = int((col + 0.5) * W / 6.0)
            cy = int((row + 0.5) * H / 6.0)
            d.ellipse([cx - 22, cy - 22, cx + 22, cy + 22], outline=zari_gold, width=2)
            ed.ellipse([cx - 22, cy - 22, cx + 22, cy + 22], outline=210, width=2)
            for p in range(6):
                pa = p * (math.pi / 3.0)
                px = cx + math.cos(pa) * 12.0
                py = cy + math.sin(pa) * 12.0
                d.ellipse([px - 5, py - 5, px + 5, py + 5], fill=zari_silver, outline=lav_deep)
                ed.ellipse([px - 5, py - 5, px + 5, py + 5], fill=235)
            d.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], fill=zari_gold)
            ed.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], fill=248)
    for _ in range(180):
        px, py = float(rng.uniform(0, W)), float(rng.uniform(0, H))
        d.ellipse([px - 1.8, py - 1.8, px + 1.8, py + 1.8], fill=zari_silver)
        ed.ellipse([px - 1.8, py - 1.8, px + 1.8, py + 1.8], fill=230)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.60, detail_rough=0.26, normal_strength=1.55, tex_size=size, rough_min=0.22)


def make_lavender_pleated_tex(key="sp20_06_lav_palazzo", size=512):
    W, H = size, size
    weave = make_satin_weave(H, W, seed=20621)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    pleat = np.sin(xx * (2.0 * math.pi * 16.0 / W)) * 0.5 + 0.5
    r = 176.0 + (weave - 0.5) * 6.0 + (pleat - 0.5) * 16.0
    g = 150.0 + (weave - 0.5) * 6.0 + (pleat - 0.5) * 15.0
    b = 196.0 + (weave - 0.5) * 7.0 + (pleat - 0.5) * 18.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.fromarray(np.clip(pleat * 65.0 + 18.0, 0, 255).astype(np.uint8), mode="L")
    ed = ImageDraw.Draw(emb)
    # Embroidered silver-gold scalloped border near bottom hem (v ~ 0 -> y near H)
    d.rectangle([0, H - 28, W, H - 18], fill=(224, 202, 158, 220))
    ed.rectangle([0, H - 28, W, H - 18], fill=220)
    for bx in range(0, W, 16):
        d.ellipse([bx - 4, H - 16, bx + 4, H - 6], fill=(238, 232, 248, 235))
        ed.ellipse([bx - 4, H - 16, bx + 4, H - 6], fill=235)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.56, detail_rough=0.34, normal_strength=0.95, tex_size=size)


def make_lavender_sheer_cape_tex(key="sp20_06_lav_cape", size=512):
    W, H = size, size
    weave = make_woven_weave(H, W, freq=5.2, seed=20631)
    r = 186.0 + (weave - 0.5) * 8.0
    g = 162.0 + (weave - 0.5) * 8.0
    b = 208.0 + (weave - 0.5) * 9.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 16)
    ed = ImageDraw.Draw(emb)
    # Ornate embroidered border along left/right edges (u ~ 0 and u ~ 1) + scattered pearl dots
    for ex in (14, W - 14):
        d.rectangle([ex - 10, 0, ex + 10, H], fill=(228, 212, 184, 220))
        ed.rectangle([ex - 10, 0, ex + 10, H], fill=225)
    rng = np.random.default_rng(20639)
    for _ in range(160):
        px, py = float(rng.uniform(28, W - 28)), float(rng.uniform(0, H))
        d.ellipse([px - 2.4, py - 2.4, px + 2.4, py + 2.4], fill=(240, 234, 248, 225))
        ed.ellipse([px - 2.4, py - 2.4, px + 2.4, py + 2.4], fill=220)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.60, detail_rough=0.32, normal_strength=0.82, tex_size=size)


# ---- ACCESSORIES PBR TEXTURES (STRAW HAT, PEBBLE LEATHER, PLAID SCARF) ----
def make_woven_straw_tex(key="acc20_straw", size=512):
    W, H = size, size
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    braid = (np.sin(yy * 0.85) * 0.5 + 0.5) * 0.65 + (np.sin(xx * 1.9 + np.sin(yy * 0.85) * 2.0) * 0.5 + 0.5) * 0.35
    soft = value_noise_2d(H, W, 32, 32, seed=20701) - 0.5
    r = 212.0 + (braid - 0.5) * 24.0 + soft * 10.0
    g = 178.0 + (braid - 0.5) * 22.0 + soft * 8.0
    b = 128.0 + (braid - 0.5) * 18.0 + soft * 7.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.fromarray(np.clip(braid * 165.0 + 30.0, 0, 255).astype(np.uint8), mode="L")
    return save_pbr_maps(key, img, emb, braid, rough_base=0.84, detail_rough=0.76, normal_strength=1.45, tex_size=size)


def make_pebble_leather_tex(key="acc20_leather", size=512):
    W, H = size, size
    pebble = value_noise_2d(H, W, 110, 110, seed=20711)
    fine = value_noise_2d(H, W, 220, 220, seed=20712)
    grain = np.clip(pebble * 0.65 + fine * 0.35, 0.0, 1.0)
    r = 20.0 + (grain - 0.5) * 7.0
    g = 20.0 + (grain - 0.5) * 7.0
    b = 23.0 + (grain - 0.5) * 8.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.fromarray(np.clip(grain * 150.0 + 20.0, 0, 255).astype(np.uint8), mode="L")
    return save_pbr_maps(key, img, emb, grain, rough_base=0.46, detail_rough=0.38, normal_strength=1.18, tex_size=size, rough_min=0.32)


def make_tartan_scarf_tex(key="acc20_plaid_scarf", size=512):
    W, H = size, size
    weave = make_woven_weave(H, W, freq=5.0, seed=20721)
    # Cozy beige-taupe-charcoal-cream tartan plaid matching reference 20-05 scarf!
    r = np.full((H, W), 178.0, dtype=np.float32) + (weave - 0.5) * 10.0
    g = np.full((H, W), 166.0, dtype=np.float32) + (weave - 0.5) * 10.0
    b = np.full((H, W), 148.0, dtype=np.float32) + (weave - 0.5) * 10.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 22)
    for pos in range(0, W, 128):
        # Wide dark charcoal plaid bands
        d.rectangle([pos, 0, pos + 36, H], fill=(28, 28, 32, 190))
        d.rectangle([0, pos, W, pos + 36], fill=(28, 28, 32, 190))
        # Cream accent stripes
        d.rectangle([pos + 54, 0, pos + 72, H], fill=(238, 232, 222, 185))
        d.rectangle([0, pos + 54, W, pos + 72], fill=(238, 232, 222, 185))
        # Subtle warm grey/brown lines
        d.rectangle([pos + 96, 0, pos + 104, H], fill=(82, 74, 66, 170))
        d.rectangle([0, pos + 96, W, pos + 104], fill=(82, 74, 66, 170))
    return save_pbr_maps(key, img, emb, weave, rough_base=0.86, detail_rough=0.80, normal_strength=0.95, tex_size=size)


# Generate all textures
TEX_01_LACE = make_rose_sequin_lace_tex()
TEX_01_BOW = make_rose_satin_bow_tex()
TEX_02_WINE = make_wine_satin_tex()
TEX_03_PALM = make_palm_print_tex()
TEX_03_WHITE = make_solid_fabric_tex("sp20_03_white_top", (245, 243, 240), weave_freq=5.4, rough_base=0.72, seed=20341)
TEX_04_TANK = make_solid_fabric_tex("sp20_04_white_tank", (244, 244, 242), weave_freq=5.0, rough_base=0.78, seed=20401, rib_x=0.65)
TEX_04_OLIVE = make_solid_fabric_tex("sp20_04_olive_cargo", (98, 102, 76), weave_freq=5.2, rough_base=0.82, seed=20411)
TEX_04_PARKA = make_solid_fabric_tex("sp20_04_beige_parka", (210, 196, 176), weave_freq=4.8, rough_base=0.80, seed=20421)
TEX_05_TURTLE = make_solid_fabric_tex("sp20_05_black_turtle", (22, 22, 26), weave_freq=5.2, rough_base=0.84, seed=20511, rib_x=0.58)
TEX_05_PLAID = make_grey_plaid_trouser_tex()
TEX_05_COAT = make_solid_fabric_tex("sp20_05_grey_coat", (190, 192, 194), weave_freq=4.2, rough_base=0.86, seed=20521)
TEX_06_CHOLI = make_lavender_embroidery_tex()
TEX_06_PALAZZO = make_lavender_pleated_tex()
TEX_06_CAPE = make_lavender_sheer_cape_tex()
TEX_ACC_STRAW = make_woven_straw_tex()
TEX_ACC_LEATHER = make_pebble_leather_tex()
TEX_ACC_SCARF = make_tartan_scarf_tex()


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


# Materials for Batch 20 Outfits
MAT_01_LACE = make_garment_mat("Mat_Sp20_01_RoseSequinLace", roughness=0.58, metallic=0.06, sheen=0.46, tex_tuple=TEX_01_LACE, uv_scale=(2.4, 1.8), normal_strength=0.76)
MAT_01_BOW = make_garment_mat("Mat_Sp20_01_RoseSatinBow", roughness=0.44, sheen=0.62, tex_tuple=TEX_01_BOW, uv_scale=(1.0, 1.0), normal_strength=0.32)
MAT_02_WINE = make_garment_mat("Mat_Sp20_02_WineSatin", roughness=0.42, metallic=0.02, sheen=0.70, tex_tuple=TEX_02_WINE, uv_scale=(1.8, 2.2), normal_strength=0.42)
MAT_03_WHITE = make_garment_mat("Mat_Sp20_03_WhiteTop", roughness=0.72, sheen=0.25, tex_tuple=TEX_03_WHITE, uv_scale=(1.5, 1.5), normal_strength=0.35)
MAT_03_PALM = make_garment_mat("Mat_Sp20_03_PalmLinen", roughness=0.76, sheen=0.22, tex_tuple=TEX_03_PALM, uv_scale=(2.2, 2.6), normal_strength=0.44)
MAT_04_TANK = make_garment_mat("Mat_Sp20_04_WhiteTank", roughness=0.78, sheen=0.20, tex_tuple=TEX_04_TANK, uv_scale=(2.2, 1.4), normal_strength=0.52)
MAT_04_OLIVE = make_garment_mat("Mat_Sp20_04_OliveCargo", roughness=0.82, sheen=0.16, tex_tuple=TEX_04_OLIVE, uv_scale=(2.0, 2.4), normal_strength=0.48)
MAT_04_PARKA = make_garment_mat("Mat_Sp20_04_BeigeParka", roughness=0.80, sheen=0.18, tex_tuple=TEX_04_PARKA, uv_scale=(2.0, 2.0), normal_strength=0.46)
MAT_04_CORD = make_garment_mat("Mat_Sp20_04_Cord", base_color=(0.24, 0.26, 0.20), roughness=0.85, sheen=0.10)
MAT_05_TURTLE = make_garment_mat("Mat_Sp20_05_BlackTurtle", roughness=0.84, sheen=0.20, tex_tuple=TEX_05_TURTLE, uv_scale=(2.4, 1.6), normal_strength=0.56)
MAT_05_PLAID = make_garment_mat("Mat_Sp20_05_GreyPlaid", roughness=0.80, sheen=0.22, tex_tuple=TEX_05_PLAID, uv_scale=(2.4, 3.2), normal_strength=0.46)
MAT_05_COAT = make_garment_mat("Mat_Sp20_05_GreyWoolCoat", roughness=0.86, sheen=0.30, tex_tuple=TEX_05_COAT, uv_scale=(2.2, 2.2), normal_strength=0.54)
MAT_06_CHOLI = make_garment_mat("Mat_Sp20_06_LavCholi", roughness=0.52, metallic=0.14, sheen=0.48, tex_tuple=TEX_06_CHOLI, uv_scale=(2.2, 1.2), normal_strength=0.82)
MAT_06_PALAZZO = make_garment_mat("Mat_Sp20_06_LavPalazzo", roughness=0.56, sheen=0.58, tex_tuple=TEX_06_PALAZZO, uv_scale=(2.8, 1.0), normal_strength=0.52)
MAT_06_CAPE = make_garment_mat("Mat_Sp20_06_LavCape", roughness=0.58, sheen=0.66, alpha=0.66, tex_tuple=TEX_06_CAPE, uv_scale=(1.0, 2.2), normal_strength=0.45)
MAT_06_TASSEL = make_garment_mat("Mat_Sp20_06_LavTassel", base_color=(0.82, 0.72, 0.62), roughness=0.42, metallic=0.35, sheen=0.40)


# ============================================================
# 1. EXACT 33-BONE SISHNA RIG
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


def create_loft_mesh(name, sections, mat, segs=80, subdiv=1, sculpt_fn=None, solidify=0.0, slit_cfg=None, open_front_gap=0.0):
    """Creates a UV-unwrapped lofted garment mesh.
    open_front_gap > 0 opens a clean front opening centered at -Y (ang = -pi/2) for open jackets/kimonos/coats!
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

    is_open = (slit_cfg is not None) or (open_front_gap > 0.0)
    ang0 = -math.pi * 0.5 if open_front_gap > 0.0 else (slit_cfg[0] if slit_cfg is not None else math.pi * 0.5)
    slit_z_top = slit_cfg[1] if slit_cfg is not None else -999.0
    slit_gap = slit_cfg[2] if slit_cfg is not None else 0.0

    for si, sec in enumerate(sections):
        z, cx, cy, rx, ry = sec[:5]
        back_b = sec[5] if len(sec) > 5 else 0.0
        front_b = sec[6] if len(sec) > 6 else 0.0
        v_norm = si / max(1, n_sec - 1)
        ring = []
        n_cols = segs + 1 if is_open else segs
        if open_front_gap > 0.0:
            half_gap = 0.5 * open_front_gap
        else:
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
            ni = i + 1 if is_open else (i + 1) % segs
            f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            f.smooth = True
            u0 = i / segs
            u1 = (i + 1) / segs
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)

    if slit_cfg is not None and open_front_gap <= 0.0:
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


def create_sleeve(name, side_sign, mat, end_t=0.88, r_top=0.056, r_mid=0.052, r_end=0.046, cuff_flare=0.0, segs=24):
    """Builds a smooth anatomically aligned sleeve with rounded shoulder cap along Sishna's UpperArm -> Forearm axis."""
    sx = side_sign
    p_cap = Vector((sx * 0.128, 0.0, 1.348))
    p_sh = Vector((sx * 0.162, 0.0, 1.324))
    p_el = Vector((sx * 0.206, 0.004, 1.07))
    p_wr = Vector((sx * 0.244, -0.010, 0.83))

    def arm_pt(t):
        if t <= 0.5:
            return p_sh.lerp(p_el, t / 0.5)
        return p_el.lerp(p_wr, (t - 0.5) / 0.5)

    pts = [
        (tuple(p_cap), r_top * 0.58, r_top * 0.56),
        (tuple(p_cap.lerp(p_sh, 0.55)), r_top * 0.88, r_top * 0.84),
    ]
    n_steps = 10
    for i in range(n_steps):
        t = (i / (n_steps - 1)) * end_t
        pt = arm_pt(t)
        if t < 0.5:
            u = t / 0.5
            r = r_top * (1.0 - u) + r_mid * u
        else:
            u = (t - 0.5) / max(0.01, end_t - 0.5)
            r = r_mid * (1.0 - u) + r_end * u
        if i == n_steps - 1 and cuff_flare != 0.0:
            r += cuff_flare
        pts.append((tuple(pt), r, r * 0.96))
    return create_tube_along_points(name, pts, mat, segs=segs, cap_start=True, cap_end=False, subdiv=1)


def create_trouser_leg(name, side_sign, mat, z_top=0.83, z_bot=0.06, r_top=0.102, r_knee=0.095, r_bot=0.092, cuff_cinch=0.0, segs=36, pleat_amp=0.0):
    """Builds one anatomically aligned trouser leg along Sishna's Thigh -> Shin axis."""
    sx = side_sign
    sections = []
    n_s = 12
    for i in range(n_s):
        t = i / (n_s - 1)  # 0 = bottom, 1 = top
        z = z_bot + (z_top - z_bot) * t
        cx = sx * (0.086 + 0.004 * t)
        cy = 0.008 * (1.0 - t) - 0.002 * t
        if z >= 0.46:
            u = smoothstep(0.46, z_top, z)
            r = r_knee * (1.0 - u) + r_top * u
        else:
            u = smoothstep(z_bot, 0.46, z)
            r = r_bot * (1.0 - u) + r_knee * u
        if cuff_cinch > 0.0 and z < z_bot + 0.055:
            ct = smoothstep(z_bot + 0.055, z_bot, z)
            r = r * (1.0 - ct) + (0.058) * ct
        sections.append((z, cx, cy, r, r * 0.96, 0.008 * t, 0.006 * t))

    def sculpt_leg(x, y, z, ca, sa, ang, v_norm):
        if pleat_amp > 0.0:
            pt = smoothstep(z_top, z_bot, z)
            w = math.sin(ang * 10.0) * pleat_amp * (0.35 + 0.65 * pt)
            x += ca * w
            y += sa * w
        return (x, y, z)

    return create_loft_mesh(name, sections, mat, segs=segs, subdiv=1, sculpt_fn=sculpt_leg if pleat_amp > 0 else None, solidify=0.0024)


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
        t = smoothstep(1.345, 1.430, z)
        return {"Chest": 1.0 - t, "Neck": t}


def make_sleeve_weights(side_sign):
    side = "L" if side_sign > 0 else "R"

    def _fn(co):
        z = co.z
        if z > 1.26:
            t = smoothstep(1.34, 1.26, z)
            return {"Chest": (1.0 - t) * 0.45, f"Shoulder_{side}": (1.0 - t) * 0.35, f"UpperArm_{side}": 0.20 + t * 0.80}
        elif z > 1.04:
            t = smoothstep(1.12, 1.04, z)
            return {f"UpperArm_{side}": 1.0 - t * 0.5, f"Forearm_{side}": t * 0.5}
        else:
            t = smoothstep(1.04, 0.96, z)
            return {f"UpperArm_{side}": (1.0 - t) * 0.5, f"Forearm_{side}": 0.5 + t * 0.5}

    return _fn


def make_leg_weights(side_sign, phys_scale=0.14, z_hem=0.06):
    side = "L" if side_sign > 0 else "R"

    def _fn(co):
        z = co.z
        if z >= 0.86:
            t = smoothstep(0.96, 0.86, z)
            return {"Hips": 1.0 - t * 0.6, f"Thigh_{side}": t * 0.6}
        elif z > 0.46:
            t = smoothstep(0.56, 0.46, z)
            return {f"Thigh_{side}": 1.0 - t * 0.35, f"Shin_{side}": t * 0.35}
        else:
            p = smoothstep(0.46, z_hem, z) * phys_scale
            t = smoothstep(0.46, 0.32, z)
            rem = 1.0 - p
            w_th = rem * (0.65 * (1.0 - t) + 0.12 * t)
            w_sh = rem - w_th
            return {
                f"Thigh_{side}": w_th,
                f"Shin_{side}": w_sh,
                f"Skirt_{side}": p * 0.5,
                "Skirt_Front": p * 0.25,
                "Skirt_Back": p * 0.25,
            }

    return _fn


def make_dress_weights(phys_scale=0.36, z_hem=0.04, phys_start_z=0.95):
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
        w_front, w_back, w_l, w_r = w_front / ws, w_back / ws, w_l / ws, w_r / ws
        phys_t = smoothstep(phys_start_z, max(0.04, z_hem), z) * phys_scale
        rem = 1.0 - phys_t
        if z > 0.78:
            t = smoothstep(0.95, 0.78, z) * 0.68
            return {
                "Hips": (1.0 - t) * rem,
                "Thigh_L": t * rem * w_left,
                "Thigh_R": t * rem * w_right,
                "Skirt_Front": phys_t * w_front,
                "Skirt_Back": phys_t * w_back,
                "Skirt_L": phys_t * w_l,
                "Skirt_R": phys_t * w_r,
            }
        elif z > 0.46:
            return {
                "Hips": 0.16 * rem,
                "Thigh_L": 0.84 * rem * w_left,
                "Thigh_R": 0.84 * rem * w_right,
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


def make_cape_weights(side_sign):
    side = "L" if side_sign > 0 else "R"

    def _fn(co):
        z = co.z
        if z >= 1.28:
            sh_t = smoothstep(0.09, 0.17, abs(co.x)) * 0.45
            return {"Chest": 1.0 - sh_t, f"Shoulder_{side}": sh_t}
        drop_t = smoothstep(1.28, 0.06, z)
        return {
            "Chest": max(0.04, (1.0 - drop_t) * 0.80),
            "Pallu_Trail": drop_t * 0.52,
            "Skirt_Back": drop_t * 0.28,
            f"Skirt_{side}": drop_t * 0.20,
        }

    return _fn


# ============================================================
# 3. BUILD ALL 6 DISTINCT BATCH 20 OUTFITS
# ============================================================

# ------------------------------------------------------------
# 20-01: BIRTHDAY PARTY OUTFIT (Dusty Rose Sequin-Lace 2-Tier Mini + Back Satin Bow)
# ------------------------------------------------------------
def build_20_01_birthday_party():
    name = "special_20_01_birthday_party"
    parts = []
    dw = make_dress_weights(phys_scale=0.34, z_hem=0.52, phys_start_z=0.95)

    # 1. Fitted Sweetheart Sequin-Lace Bodice
    bodice_sec = [
        (0.938, 0.0, -0.003, 0.150, 0.102, 0.012, 0.010),
        (0.985, 0.0, -0.003, 0.141, 0.095, 0.010, 0.010),
        (1.055, 0.0, -0.004, 0.147, 0.102, 0.009, 0.012),
        (1.130, 0.0, -0.005, 0.154, 0.108, 0.009, 0.014),
        (1.198, 0.0, -0.007, 0.161, 0.114, 0.009, 0.017),
        (1.258, 0.0, -0.005, 0.153, 0.102, 0.008, 0.012),
    ]

    def sculpt_sweetheart(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.046)
        if z > 1.18:
            t_top = smoothstep(1.18, 1.258, z)
            if sa < -0.15:
                z -= math.exp(-((x / 0.044) ** 2)) * 0.048 * smoothstep(-0.15, -0.55, sa) * t_top
            if abs(ca) > 0.64:
                z -= 0.028 * smoothstep(0.64, 0.96, abs(ca)) * t_top
            elif sa > 0.25:
                z -= 0.036 * smoothstep(0.25, 0.60, sa) * t_top
        return (x, y, z)

    bodice = create_loft_mesh(f"{name}_bodice", bodice_sec, MAT_01_LACE, segs=84, subdiv=1, sculpt_fn=sculpt_sweetheart, solidify=0.0028)
    assign_weights(bodice, torso_weights)
    parts.append(bodice)

    # Spaghetti straps
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        spts = [
            ((sx * 0.086, -0.094, 1.246), 0.0038, 0.0024),
            ((sx * 0.100, -0.052, 1.322), 0.0038, 0.0024),
            ((sx * 0.104, -0.002, 1.356), 0.0038, 0.0024),
            ((sx * 0.096,  0.048, 1.324), 0.0038, 0.0024),
            ((sx * 0.086,  0.088, 1.226), 0.0038, 0.0024),
        ]
        st = create_tube_along_points(f"{name}_strap_{tag}", spts, MAT_01_BOW, segs=10, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(st, torso_weights)
        parts.append(st)

    # 2. Lower Ruffled Skater Tier (z = 0.515 .. 0.985, tucked inside bodice!)
    tier1_sec = []
    for si in range(10):
        t = si / 9.0
        z_cur = 0.515 + (0.985 - 0.515) * t
        fl = (1.0 - t) ** 0.92
        rx = 0.138 + 0.195 * fl
        ry = 0.093 + 0.168 * fl
        tier1_sec.append((z_cur, 0.0, 0.006 * fl, rx, ry, 0.028 * fl + 0.010, 0.012))

    def sculpt_tier1(x, y, z, ca, sa, ang, v_norm):
        st = smoothstep(0.96, 0.515, z)
        w = math.sin(ang * 14.0) * 0.020 * (st ** 1.15)
        r_len = max(1e-5, math.hypot(x, y))
        return (x + (x / r_len) * w, y + (y / r_len) * w, z + math.sin(ang * 14.0) * 0.006 * st)

    tier1 = create_loft_mesh(f"{name}_tier1", tier1_sec, MAT_01_LACE, segs=104, subdiv=1, sculpt_fn=sculpt_tier1, solidify=0.0022)
    assign_weights(tier1, dw)
    parts.append(tier1)

    # 3. Upper Overlapping Ruffled Skater Tier (z = 0.610 .. 0.982, flares gracefully over tier 1!)
    tier2_sec = []
    for si in range(9):
        t = si / 8.0
        z_cur = 0.610 + (0.982 - 0.610) * t
        fl = (1.0 - t) ** 0.90
        rx = 0.142 + 0.182 * fl
        ry = 0.097 + 0.156 * fl
        tier2_sec.append((z_cur, 0.0, 0.006 * fl, rx, ry, 0.028 * fl + 0.011, 0.013))

    def sculpt_tier2(x, y, z, ca, sa, ang, v_norm):
        st = smoothstep(0.96, 0.610, z)
        w = math.sin(ang * 14.0 + 0.5) * 0.022 * (st ** 1.15)
        r_len = max(1e-5, math.hypot(x, y))
        return (x + (x / r_len) * w, y + (y / r_len) * w, z + math.sin(ang * 14.0 + 0.5) * 0.007 * st)

    tier2 = create_loft_mesh(f"{name}_tier2", tier2_sec, MAT_01_LACE, segs=104, subdiv=1, sculpt_fn=sculpt_tier2, solidify=0.0022)
    assign_weights(tier2, dw)
    parts.append(tier2)

    # 4. Satin Waist Ribbon + Sculpted 3D Back Bow & Flowing Ribbon Tails (matching reference 20-01 back!)
    waist_sec = [
        (0.960, 0.0, -0.003, 0.148, 0.102, 0.012, 0.011),
        (0.984, 0.0, -0.003, 0.145, 0.100, 0.011, 0.011),
    ]
    wb = create_loft_mesh(f"{name}_waist_ribbon", waist_sec, MAT_01_BOW, segs=72, subdiv=1, solidify=0.0022)
    assign_weights(wb, torso_weights)
    parts.append(wb)

    # Center knot
    knot_pts = [
        ((-0.014, 0.114, 0.972), 0.012, 0.010),
        (( 0.000, 0.122, 0.972), 0.014, 0.011),
        (( 0.014, 0.114, 0.972), 0.012, 0.010),
    ]
    knot = create_tube_along_points(f"{name}_bow_knot", knot_pts, MAT_01_BOW, segs=10, cap_start=True, cap_end=True, subdiv=1)
    assign_weights(knot, torso_weights)
    parts.append(knot)

    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        # Sculpted bow loop
        loop_pts = [
            ((sx * 0.008, 0.118, 0.976), 0.008, 0.005),
            ((sx * 0.048, 0.132, 0.996), 0.020, 0.007),
            ((sx * 0.072, 0.130, 0.974), 0.022, 0.007),
            ((sx * 0.048, 0.126, 0.952), 0.018, 0.006),
            ((sx * 0.008, 0.116, 0.968), 0.008, 0.005),
        ]
        lp = create_tube_along_points(f"{name}_bow_loop_{tag}", loop_pts, MAT_01_BOW, segs=10, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(lp, torso_weights)
        parts.append(lp)

        # Flowing ribbon tail draping down the back skirt
        tail_pts = [
            ((sx * 0.010, 0.118, 0.965), 0.014, 0.003),
            ((sx * 0.024, 0.145, 0.880), 0.018, 0.003),
            ((sx * 0.036, 0.175, 0.785), 0.020, 0.003),
            ((sx * 0.044, 0.195, 0.710), 0.022, 0.003),
        ]
        tl = create_tube_along_points(f"{name}_bow_tail_{tag}", tail_pts, MAT_01_BOW, segs=8, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(tl, dw)
        parts.append(tl)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 20-02: ELEGANT DINNER OUTFIT (Burgundy One-Shoulder Draped Satin Maxi + High Slit)
# ------------------------------------------------------------
def build_20_02_elegant_dinner():
    name = "special_20_02_elegant_dinner"
    parts = []
    dw = make_dress_weights(phys_scale=0.38, z_hem=0.032, phys_start_z=0.92)

    # Continuous one-shoulder ruched satin gown with generous floor hem & high front-left slit!
    gown_sec = [
        (0.032, 0.0,  0.012, 0.365, 0.312, 0.036, 0.018),
        (0.160, 0.0,  0.009, 0.330, 0.278, 0.034, 0.016),
        (0.320, 0.0,  0.006, 0.288, 0.236, 0.032, 0.015),
        (0.480, 0.0,  0.004, 0.252, 0.196, 0.032, 0.014),
        (0.620, 0.0,  0.002, 0.228, 0.168, 0.034, 0.013),
        (0.730, 0.0,  0.001, 0.214, 0.150, 0.036, 0.012),
        (0.840, 0.0, -0.001, 0.200, 0.136, 0.036, 0.011),
        (0.925, 0.0, -0.002, 0.164, 0.112, 0.020, 0.010),
        (0.990, 0.0, -0.003, 0.140, 0.096, 0.010, 0.010),
        (1.065, 0.0, -0.004, 0.148, 0.103, 0.009, 0.012),
        (1.140, 0.0, -0.005, 0.155, 0.109, 0.009, 0.015),
        (1.202, 0.0, -0.007, 0.162, 0.115, 0.009, 0.018),
        (1.265, 0.0, -0.005, 0.154, 0.102, 0.008, 0.012),
        (1.312, 0.0, -0.002, 0.144, 0.088, 0.006, 0.008),
    ]

    def sculpt_dinner_gown(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.046)
        # Asymmetric one-shoulder neckline: high on wearer's LEFT (+X), lower across RIGHT (-X) & straight back
        if z > 1.15:
            t_top = smoothstep(1.15, 1.312, z)
            right_t = smoothstep(0.42, -0.80, ca)
            z -= 0.095 * right_t * t_top
            if sa > 0.25:
                z -= 0.045 * smoothstep(0.25, 0.65, sa) * t_top
        # Diagonal sculpted satin ruching across bodice & hips (z = 0.72..1.16)
        if 0.68 < z < 1.18:
            env = smoothstep(0.68, 0.78, z) * smoothstep(1.18, 1.06, z)
            ruche = math.sin(z * 52.0 - x * 24.0 + y * 8.0) * 0.0075 * env
            r_len = max(1e-5, math.hypot(x, y))
            x += (x / r_len) * ruche
            y += (y / r_len) * ruche
        # Flowing liquid satin vertical folds toward floor
        if z < 0.90:
            sk_t = smoothstep(0.90, 0.032, z) ** 1.10
            wave = (math.sin(ang * 13.0 + 0.3) * 0.62 + math.sin(ang * 6.0 - 0.4) * 0.38) * 0.024 * sk_t
            r_len = max(1e-5, math.hypot(x, y))
            x += (x / r_len) * wave
            y += (y / r_len) * wave
        return (x, y, z)

    body = create_loft_mesh(
        f"{name}_body", gown_sec, MAT_02_WINE, segs=120, subdiv=1,
        sculpt_fn=sculpt_dinner_gown, solidify=0.0026,
        slit_cfg=(-math.pi * 0.28, 0.715, 0.46),
    )
    assign_weights(body, dw)
    parts.append(body)

    # Broad draped left one-shoulder strap (+X)
    l_strap_pts = [
        ((0.068, -0.094, 1.272), 0.028, 0.0052),
        ((0.096, -0.058, 1.328), 0.027, 0.0054),
        ((0.105, -0.002, 1.358), 0.026, 0.0052),
        ((0.095,  0.052, 1.328), 0.025, 0.0052),
        ((0.072,  0.090, 1.240), 0.022, 0.0050),
    ]
    l_strap = create_tube_along_points(f"{name}_left_strap", l_strap_pts, MAT_02_WINE, segs=12, cap_start=True, cap_end=True, subdiv=1)
    assign_weights(l_strap, torso_weights)
    parts.append(l_strap)

    # Asymmetric thin spaghetti strap on right back/shoulder (-X) matching reference 20-02 back view!
    r_strap_pts = [
        ((-0.092, -0.078, 1.220), 0.0036, 0.0024),
        ((-0.104, -0.042, 1.322), 0.0036, 0.0024),
        ((-0.104,  0.004, 1.354), 0.0036, 0.0024),
        ((-0.094,  0.054, 1.320), 0.0036, 0.0024),
        ((-0.084,  0.092, 1.224), 0.0036, 0.0024),
    ]
    r_strap = create_tube_along_points(f"{name}_right_back_strap", r_strap_pts, MAT_02_WINE, segs=8, cap_start=True, cap_end=True, subdiv=1)
    assign_weights(r_strap, torso_weights)
    parts.append(r_strap)

    # Sculpted 3D gathered rosette / hip drape cascade at top of left slit (+X, -Y)
    n_vk, n_uk = 16, 10
    knot_grid = []
    for iv in range(n_vk):
        tv = iv / (n_vk - 1)
        z_cur = 0.935 - tv * 0.285
        ang_c = -math.pi * 0.25 + tv * 0.05
        rx_k = 0.178 + 0.038 * math.sin(tv * math.pi * 0.7)
        ry_k = 0.126 + 0.028 * math.sin(tv * math.pi * 0.7)
        row = []
        for iu in range(n_uk):
            tu = iu / (n_uk - 1)
            ang = ang_c + (tu - 0.5) * (0.32 - 0.08 * tv)
            ca, sa = math.cos(ang), math.sin(ang)
            pleat = math.sin(tu * math.pi * 4.5) * 0.012
            out_k = 0.010 + 0.018 * math.sin(tv * math.pi) + pleat
            row.append(((rx_k + out_k) * ca, (ry_k + out_k) * sa, z_cur))
        knot_grid.append(row)
    hip_knot = create_grid_panel(f"{name}_hip_knot", knot_grid, MAT_02_WINE, solidify=0.0024, subdiv=1)
    assign_weights(hip_knot, dw)
    parts.append(hip_knot)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 20-03: BEACH VACATION OUTFIT (White Tie-Front Crop + Blue Palm Palazzo + Flowing Palm Kimono)
# ------------------------------------------------------------
def build_20_03_beach_vacation():
    name = "special_20_03_beach_vacation"
    parts = []

    # 1. White Tie-Front Bikini / Bralette Crop Top (z = 1.135..1.258)
    top_sec = [
        (1.135, 0.0, -0.005, 0.153, 0.107, 0.009, 0.014),
        (1.175, 0.0, -0.006, 0.159, 0.112, 0.009, 0.017),
        (1.215, 0.0, -0.007, 0.161, 0.114, 0.009, 0.018),
        (1.252, 0.0, -0.005, 0.152, 0.101, 0.008, 0.012),
    ]

    def sculpt_bralette(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.048)
        if z > 1.18 and sa < -0.15:
            t_top = smoothstep(1.18, 1.252, z)
            z -= math.exp(-((x / 0.040) ** 2)) * 0.056 * smoothstep(-0.15, -0.55, sa) * t_top
        if z > 1.20 and sa > 0.20:
            z -= 0.046 * smoothstep(1.20, 1.252, z) * smoothstep(0.20, 0.60, sa)
        return (x, y, z)

    top = create_loft_mesh(f"{name}_bralette", top_sec, MAT_03_WHITE, segs=72, subdiv=1, sculpt_fn=sculpt_bralette, solidify=0.0028)
    assign_weights(top, torso_weights)
    parts.append(top)

    # White spaghetti straps + 3D front tie knot & hanging tie tails
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        spts = [
            ((sx * 0.082, -0.098, 1.240), 0.0038, 0.0024),
            ((sx * 0.098, -0.050, 1.324), 0.0038, 0.0024),
            ((sx * 0.102,  0.000, 1.356), 0.0038, 0.0024),
            ((sx * 0.094,  0.052, 1.322), 0.0038, 0.0024),
            ((sx * 0.084,  0.094, 1.204), 0.0038, 0.0024),
        ]
        st = create_tube_along_points(f"{name}_strap_{tag}", spts, MAT_03_WHITE, segs=8, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(st, torso_weights)
        parts.append(st)

        tail = create_tube_along_points(
            f"{name}_tie_{tag}",
            [
                ((sx * 0.006, -0.145, 1.158), 0.008, 0.004),
                ((sx * 0.022, -0.152, 1.112), 0.011, 0.0035),
                ((sx * 0.032, -0.148, 1.068), 0.013, 0.003),
            ],
            MAT_03_WHITE, segs=8, cap_start=True, cap_end=True, subdiv=1,
        )
        assign_weights(tail, torso_weights)
        parts.append(tail)

    knot = create_tube_along_points(
        f"{name}_front_knot",
        [((-0.014, -0.146, 1.164), 0.012, 0.010), ((0.0, -0.152, 1.164), 0.014, 0.012), ((0.014, -0.146, 1.164), 0.012, 0.010)],
        MAT_03_WHITE, segs=10, cap_start=True, cap_end=True, subdiv=1,
    )
    assign_weights(knot, torso_weights)
    parts.append(knot)

    # 2. High-Waisted Wide-Leg Blue Palm-Print Palazzo Pants (waistblock + 2 wide flowing pleated legs!)
    pelvis_sec = [
        (0.805, 0.0, -0.001, 0.204, 0.140, 0.036, 0.012),
        (0.875, 0.0, -0.002, 0.194, 0.132, 0.032, 0.011),
        (0.940, 0.0, -0.003, 0.156, 0.106, 0.016, 0.010),
        (0.990, 0.0, -0.003, 0.144, 0.098, 0.010, 0.010),
    ]
    pelvis = create_loft_mesh(f"{name}_palazzo_waist", pelvis_sec, MAT_03_PALM, segs=72, subdiv=1, solidify=0.0026)
    assign_weights(pelvis, make_dress_weights(phys_scale=0.10, z_hem=0.80, phys_start_z=0.95))
    parts.append(pelvis)

    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        leg = create_trouser_leg(
            f"{name}_palazzo_leg_{tag}", sx, MAT_03_PALM,
            z_top=0.835, z_bot=0.055, r_top=0.114, r_knee=0.136, r_bot=0.162, segs=44, pleat_amp=0.011,
        )
        assign_weights(leg, make_leg_weights(sx, phys_scale=0.34, z_hem=0.055))
        parts.append(leg)

    # 3. Separate Flowing Open-Front Palm-Print Kimono Cover-Up + Wide 3/4 Kimono Sleeves!
    kimono_sec = []
    n_k = 13
    for si in range(n_k):
        t = si / (n_k - 1)  # 0 = hem (0.14), 1 = shoulder (1.35)
        z_cur = 0.14 + (1.35 - 0.14) * t
        if z_cur > 1.05:
            u = smoothstep(1.05, 1.35, z_cur)
            rx = 0.178 * (1.0 - u) + 0.162 * u
            ry = 0.128 * (1.0 - u) + 0.104 * u
        else:
            fl = (1.05 - z_cur) / 0.91
            rx = 0.178 + 0.185 * (fl ** 0.95)
            ry = 0.128 + 0.162 * (fl ** 0.95)
        kimono_sec.append((z_cur, 0.0, 0.014 * (1.0 - t), rx, ry, 0.028 * (1.0 - t) + 0.014, 0.012))

    def sculpt_kimono(x, y, z, ca, sa, ang, v_norm):
        if z < 1.10:
            kt = smoothstep(1.10, 0.14, z)
            w = math.sin(ang * 10.0) * 0.018 * kt
            r_len = max(1e-5, math.hypot(x, y))
            x += (x / r_len) * w
            y += (y / r_len) * w
        return (x, y, z)

    kimono = create_loft_mesh(
        f"{name}_kimono_body", kimono_sec, MAT_03_PALM, segs=96, subdiv=1,
        sculpt_fn=sculpt_kimono, solidify=0.0022, open_front_gap=1.08,
    )
    assign_weights(kimono, make_dress_weights(phys_scale=0.44, z_hem=0.14, phys_start_z=1.02))
    parts.append(kimono)

    # Wide flowing 3/4 kimono sleeves
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        slv = create_sleeve(f"{name}_kimono_sleeve_{tag}", sx, MAT_03_PALM, end_t=0.68, r_top=0.068, r_mid=0.088, r_end=0.118, segs=26)
        assign_weights(slv, make_sleeve_weights(sx))
        parts.append(slv)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 20-04: TRAVEL OUTFIT — COMFORT LAYERING (White Ribbed Tank + Olive Cargo Joggers + Beige Hooded Parka)
# ------------------------------------------------------------
def build_20_04_travel_comfort():
    name = "special_20_04_travel_comfort"
    parts = []

    # 1. Separate Inner White Ribbed Scoop-Neck Tank Top (z = 0.94..1.33)
    tank_sec = [
        (0.940, 0.0, -0.003, 0.144, 0.098, 0.010, 0.010),
        (0.990, 0.0, -0.003, 0.140, 0.095, 0.010, 0.010),
        (1.060, 0.0, -0.004, 0.147, 0.102, 0.009, 0.012),
        (1.135, 0.0, -0.005, 0.154, 0.108, 0.009, 0.014),
        (1.200, 0.0, -0.007, 0.160, 0.113, 0.009, 0.017),
        (1.270, 0.0, -0.004, 0.150, 0.097, 0.008, 0.012),
        (1.330, 0.0, -0.001, 0.132, 0.080, 0.006, 0.006),
    ]

    def sculpt_tank(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.045)
        if z > 1.20:
            tt = smoothstep(1.20, 1.330, z)
            if sa < -0.15 and abs(x) < 0.085:
                z -= 0.095 * (1.0 - (abs(x) / 0.085) ** 2) * smoothstep(-0.15, -0.55, sa) * tt
            if abs(ca) > 0.64:
                z -= 0.068 * smoothstep(0.64, 0.96, abs(ca)) * tt
        return (x, y, z)

    tank = create_loft_mesh(f"{name}_white_tank", tank_sec, MAT_04_TANK, segs=72, subdiv=1, sculpt_fn=sculpt_tank, solidify=0.0024)
    assign_weights(tank, torso_weights)
    parts.append(tank)

    # 2. Olive-Green Cargo Jogger Pants (Drawstring waist + 3D outer-thigh flap pockets + elastic ankle cuffs!)
    pelvis_sec = [
        (0.805, 0.0, -0.001, 0.204, 0.139, 0.036, 0.012),
        (0.875, 0.0, -0.002, 0.194, 0.132, 0.032, 0.011),
        (0.945, 0.0, -0.003, 0.155, 0.106, 0.016, 0.011),
        (0.985, 0.0, -0.003, 0.149, 0.102, 0.012, 0.011),
    ]
    pelvis = create_loft_mesh(f"{name}_cargo_pelvis", pelvis_sec, MAT_04_OLIVE, segs=72, subdiv=1, solidify=0.0028)
    assign_weights(pelvis, make_dress_weights(phys_scale=0.06, z_hem=0.80, phys_start_z=0.95))
    parts.append(pelvis)

    # Drawstring cords hanging at center-front waist
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        cord = create_tube_along_points(
            f"{name}_cord_{tag}",
            [((sx * 0.010, -0.118, 0.968), 0.0035, 0.0035), ((sx * 0.018, -0.126, 0.900), 0.0032, 0.0032), ((sx * 0.022, -0.124, 0.848), 0.0030, 0.0030)],
            MAT_04_CORD, segs=8, cap_start=True, cap_end=True, subdiv=0,
        )
        assign_weights(cord, torso_weights)
        parts.append(cord)

    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        leg = create_trouser_leg(
            f"{name}_cargo_leg_{tag}", sx, MAT_04_OLIVE,
            z_top=0.835, z_bot=0.105, r_top=0.106, r_knee=0.088, r_bot=0.074, cuff_cinch=1.0, segs=36,
        )
        assign_weights(leg, make_leg_weights(sx, phys_scale=0.06, z_hem=0.105))
        parts.append(leg)

        # 3D Pleated Outer-Thigh Cargo Pocket + Flap!
        p_grid = []
        for iv in range(6):
            tv = iv / 5.0
            z_p = 0.695 - tv * 0.145
            row = []
            for iu in range(6):
                tu = iu / 5.0
                ang = (0.0 if sx > 0 else math.pi) + (tu - 0.5) * 0.82
                out = 0.102 + 0.014 * math.sin(tu * math.pi) * math.sin(tv * math.pi)
                row.append((sx * 0.088 + math.cos(ang) * out, math.sin(ang) * out, z_p))
            p_grid.append(row)
        pkt = create_grid_panel(f"{name}_cargo_pocket_{tag}", p_grid, MAT_04_OLIVE, solidify=0.0045, subdiv=0)
        assign_weights(pkt, make_leg_weights(sx, phys_scale=0.02, z_hem=0.50))
        parts.append(pkt)

    # 3. Separate Outer Beige/Khaki Open-Front Hooded Utility Parka (clearly layered OUTSIDE white tank!)
    parka_sec = [
        (0.625, 0.0,  0.008, 0.256, 0.194, 0.036, 0.018),
        (0.740, 0.0,  0.005, 0.236, 0.174, 0.036, 0.016),
        (0.860, 0.0,  0.003, 0.220, 0.156, 0.034, 0.015),
        (0.980, 0.0,  0.001, 0.192, 0.136, 0.022, 0.014),
        (1.110, 0.0, -0.001, 0.186, 0.132, 0.018, 0.016),
        (1.220, 0.0, -0.002, 0.184, 0.130, 0.016, 0.018),
        (1.320, 0.0,  0.000, 0.170, 0.106, 0.012, 0.010),
        (1.368, 0.0,  0.002, 0.118, 0.082, 0.008, 0.006),
    ]
    parka = create_loft_mesh(f"{name}_parka_body", parka_sec, MAT_04_PARKA, segs=88, subdiv=1, solidify=0.0042, open_front_gap=0.78)
    assign_weights(parka, make_dress_weights(phys_scale=0.22, z_hem=0.625, phys_start_z=0.98))
    parts.append(parka)

    # Sculpted 3D Back-Draped Parka Hood!
    hood_grid = []
    for iv in range(8):
        tv = iv / 7.0  # 0 = neck collar, 1 = draped back hood tip
        z_h = 1.372 - tv * 0.165 + math.sin(tv * math.pi) * 0.028
        y_h = 0.072 + tv * 0.108 + math.sin(tv * math.pi) * 0.026
        w_h = 0.102 + 0.048 * math.sin(tv * math.pi * 0.85)
        row = []
        for iu in range(10):
            tu = iu / 9.0
            ang = (tu - 0.5) * math.pi
            px = math.sin(ang) * w_h
            py = y_h - (1.0 - math.cos(ang)) * 0.042
            pz = z_h + (1.0 - math.cos(ang)) * 0.022
            row.append((px, py, pz))
        hood_grid.append(row)
    hood = create_grid_panel(f"{name}_parka_hood", hood_grid, MAT_04_PARKA, solidify=0.0055, subdiv=1)
    assign_weights(hood, torso_weights)
    parts.append(hood)

    # Rolled-up 3/4 Utility Parka Sleeves with thick rolled cuffs
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        slv = create_sleeve(f"{name}_parka_sleeve_{tag}", sx, MAT_04_PARKA, end_t=0.66, r_top=0.068, r_mid=0.064, r_end=0.060, cuff_flare=0.008, segs=24)
        assign_weights(slv, make_sleeve_weights(sx))
        parts.append(slv)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 20-05: WINTER OUTFIT WITH COAT & TROUSERS (Black Turtleneck + Grey Plaid Trousers + Light Grey Belted Overcoat)
# ------------------------------------------------------------
def build_20_05_winter_coat():
    name = "special_20_05_winter_coat"
    parts = []

    # 1. Separate Inner Charcoal-Black Ribbed Turtleneck Knit Sweater (with high folded neck collar!)
    turtle_sec = [
        (0.935, 0.0, -0.003, 0.145, 0.099, 0.010, 0.010),
        (0.990, 0.0, -0.003, 0.141, 0.096, 0.010, 0.010),
        (1.065, 0.0, -0.004, 0.148, 0.103, 0.009, 0.012),
        (1.140, 0.0, -0.005, 0.155, 0.109, 0.009, 0.015),
        (1.202, 0.0, -0.007, 0.161, 0.114, 0.009, 0.018),
        (1.275, 0.0, -0.004, 0.152, 0.098, 0.008, 0.012),
        (1.340, 0.0,  0.000, 0.108, 0.074, 0.005, 0.005),
        (1.375, 0.0,  0.002, 0.068, 0.064, 0.004, 0.004),
        (1.425, 0.0,  0.002, 0.064, 0.060, 0.004, 0.004),  # high folded turtleneck collar!
    ]

    def sculpt_turtle(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.045)
        return (x, y, z)

    turtle = create_loft_mesh(f"{name}_turtleneck", turtle_sec, MAT_05_TURTLE, segs=72, subdiv=1, sculpt_fn=sculpt_turtle, solidify=0.0030)
    assign_weights(turtle, torso_weights)
    parts.append(turtle)

    # 2. Grey Glen-Check Plaid Wide-Leg Tailored Trousers
    pelvis_sec = [
        (0.805, 0.0, -0.001, 0.203, 0.138, 0.036, 0.012),
        (0.875, 0.0, -0.002, 0.193, 0.131, 0.032, 0.011),
        (0.945, 0.0, -0.003, 0.154, 0.105, 0.016, 0.010),
        (0.988, 0.0, -0.003, 0.146, 0.100, 0.011, 0.010),
    ]
    pelvis = create_loft_mesh(f"{name}_plaid_pelvis", pelvis_sec, MAT_05_PLAID, segs=72, subdiv=1, solidify=0.0028)
    assign_weights(pelvis, make_dress_weights(phys_scale=0.08, z_hem=0.80, phys_start_z=0.95))
    parts.append(pelvis)

    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        leg = create_trouser_leg(
            f"{name}_plaid_leg_{tag}", sx, MAT_05_PLAID,
            z_top=0.835, z_bot=0.065, r_top=0.108, r_knee=0.104, r_bot=0.108, segs=40,
        )
        assign_weights(leg, make_leg_weights(sx, phys_scale=0.16, z_hem=0.065))
        parts.append(leg)

    # 3. Separate Outer Light Heather-Grey Structured Wool Overcoat (Notched lapels + Long sleeves + Back waist belt!)
    coat_sec = [
        (0.495, 0.0,  0.008, 0.278, 0.214, 0.038, 0.018),  # knee-length tailored wool coat hem
        (0.640, 0.0,  0.005, 0.252, 0.190, 0.036, 0.016),
        (0.790, 0.0,  0.003, 0.232, 0.168, 0.036, 0.015),
        (0.930, 0.0,  0.001, 0.204, 0.144, 0.024, 0.015),
        (1.060, 0.0, -0.001, 0.190, 0.136, 0.018, 0.016),
        (1.190, 0.0, -0.002, 0.188, 0.134, 0.016, 0.018),
        (1.315, 0.0,  0.000, 0.174, 0.108, 0.012, 0.010),
        (1.365, 0.0,  0.002, 0.116, 0.080, 0.008, 0.006),
    ]
    coat = create_loft_mesh(f"{name}_wool_coat", coat_sec, MAT_05_COAT, segs=92, subdiv=1, solidify=0.0052, open_front_gap=0.72)
    assign_weights(coat, make_dress_weights(phys_scale=0.26, z_hem=0.495, phys_start_z=0.98))
    parts.append(coat)

    # Tailored long wool coat sleeves
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        slv = create_sleeve(f"{name}_coat_sleeve_{tag}", sx, MAT_05_COAT, end_t=0.92, r_top=0.069, r_mid=0.062, r_end=0.052, segs=24)
        assign_weights(slv, make_sleeve_weights(sx))
        parts.append(slv)

        # Structured notched front lapel panels
        lapel = create_grid_panel(
            f"{name}_lapel_{tag}",
            [
                [(sx * 0.072, -0.095, 1.352), (sx * 0.118, -0.108, 1.330)],
                [(sx * 0.068, -0.142, 1.225), (sx * 0.128, -0.146, 1.215)],
                [(sx * 0.064, -0.146, 1.075), (sx * 0.102, -0.144, 1.070)],
            ],
            MAT_05_COAT, solidify=0.0055, subdiv=1,
        )
        assign_weights(lapel, torso_weights)
        parts.append(lapel)

    # Belted back waist strap on the wool coat (matching reference 20-05 back view!)
    belt_pts = []
    for i in range(11):
        u = i / 10.0
        ang = math.pi * 0.12 + u * (math.pi * 0.76)
        belt_pts.append(((math.cos(ang) * 0.208, math.sin(ang) * 0.174, 0.965), 0.018, 0.006))
    back_belt = create_tube_along_points(f"{name}_coat_back_belt", belt_pts, MAT_05_COAT, segs=8, cap_start=True, cap_end=True, subdiv=1)
    assign_weights(back_belt, torso_weights)
    parts.append(back_belt)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 20-06: FESTIVE MODERN PARTY OUTFIT (Lavender Embroidered Choli + Pleated Palazzo + Sheer Organza Cape)
# ------------------------------------------------------------
def build_20_06_festive_modern():
    name = "special_20_06_festive_modern"
    parts = []
    dw = make_dress_weights(phys_scale=0.40, z_hem=0.032, phys_start_z=0.95)

    # 1. Heavily Embroidered Sleeveless Sweetheart Crop Choli/Blouse (z = 1.065..1.318)
    choli_sec = [
        (1.065, 0.0, -0.004, 0.149, 0.104, 0.009, 0.012),
        (1.135, 0.0, -0.005, 0.155, 0.109, 0.009, 0.015),
        (1.200, 0.0, -0.007, 0.162, 0.115, 0.009, 0.018),
        (1.268, 0.0, -0.004, 0.153, 0.099, 0.008, 0.012),
        (1.318, 0.0, -0.001, 0.140, 0.084, 0.006, 0.007),
    ]

    def sculpt_choli(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.047)
        if z > 1.15:
            tt = smoothstep(1.15, 1.318, z)
            if sa < -0.15 and abs(x) < 0.082:
                z -= 0.095 * (1.0 - (abs(x) / 0.082) ** 2) * smoothstep(-0.15, -0.55, sa) * tt
            elif sa > 0.12 and abs(x) < 0.096:
                # Deep scooped open festive back matching reference 20-06 back!
                z -= 0.185 * (1.0 - (abs(x) / 0.096) ** 2) * smoothstep(0.12, 0.55, sa) * tt
            if abs(ca) > 0.64:
                z -= 0.068 * smoothstep(0.64, 0.96, abs(ca)) * tt
        return (x, y, z)

    choli = create_loft_mesh(f"{name}_choli", choli_sec, MAT_06_CHOLI, segs=88, subdiv=1, sculpt_fn=sculpt_choli, solidify=0.0030)
    assign_weights(choli, torso_weights)
    parts.append(choli)

    # Shoulder straps + Back tie-cord & dangling decorative festive tassels!
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        spts = [
            ((sx * 0.084, -0.088, 1.284), 0.014, 0.0040),
            ((sx * 0.100, -0.046, 1.336), 0.014, 0.0040),
            ((sx * 0.104,  0.000, 1.358), 0.014, 0.0040),
            ((sx * 0.096,  0.048, 1.334), 0.014, 0.0040),
            ((sx * 0.086,  0.086, 1.278), 0.014, 0.0040),
        ]
        st = create_tube_along_points(f"{name}_strap_{tag}", spts, MAT_06_CHOLI, segs=10, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(st, torso_weights)
        parts.append(st)

    # Back tie-cord across open back + center hanging tassel drop
    tie_cord = create_tube_along_points(
        f"{name}_back_tie_cord",
        [((-0.075, 0.108, 1.150), 0.0035, 0.0035), ((0.0, 0.118, 1.148), 0.0055, 0.0055), ((0.075, 0.108, 1.150), 0.0035, 0.0035)],
        MAT_06_TASSEL, segs=8, cap_start=True, cap_end=True, subdiv=0,
    )
    assign_weights(tie_cord, torso_weights)
    parts.append(tie_cord)

    # Hanging 3-tier pearl/gold tassel chain down the center back waist (matching reference 20-06 back!)
    tassel_chain = create_tube_along_points(
        f"{name}_back_tassel_chain",
        [((0.0, 0.120, 1.145), 0.003, 0.003), ((0.0, 0.145, 0.960), 0.003, 0.003), ((0.0, 0.175, 0.780), 0.003, 0.003)],
        MAT_06_TASSEL, segs=6, cap_start=True, cap_end=True, subdiv=0,
    )
    assign_weights(tassel_chain, dw)
    parts.append(tassel_chain)
    for tz, ty in ((0.96, 0.148), (0.87, 0.162), (0.78, 0.178)):
        bell = create_tube_along_points(
            f"{name}_tassel_{int(tz*100)}",
            [((0.0, ty, tz + 0.015), 0.006, 0.006), ((0.0, ty, tz - 0.020), 0.016, 0.016)],
            MAT_06_TASSEL, segs=10, cap_start=True, cap_end=True, subdiv=0,
        )
        assign_weights(bell, dw)
        parts.append(bell)

    # 2. High-Waisted Flowing Pleated Lavender Palazzo/Sharara Skirt (generous volume & rich vertical pleats!)
    pal_sec = []
    n_p = 14
    for si in range(n_p):
        t = si / (n_p - 1)
        z_cur = 0.032 + (0.985 - 0.032) * t
        fl = (1.0 - t) ** 0.94
        rx = 0.144 + 0.305 * fl
        ry = 0.098 + 0.275 * fl
        pal_sec.append((z_cur, 0.0, 0.014 * fl, rx, ry, 0.036 * smoothstep(0.45, 0.90, z_cur) + 0.018, 0.016))

    def sculpt_lav_palazzo(x, y, z, ca, sa, ang, v_norm):
        st = smoothstep(0.97, 0.032, z)
        w = (math.sin(ang * 20.0) * 0.55 + math.sin(ang * 10.0 + 0.4) * 0.45) * 0.026 * (st ** 1.05)
        r_len = max(1e-5, math.hypot(x, y))
        return (x + (x / r_len) * w, y + (y / r_len) * w, z)

    palazzo = create_loft_mesh(f"{name}_palazzo", pal_sec, MAT_06_PALAZZO, segs=124, subdiv=1, sculpt_fn=sculpt_lav_palazzo, solidify=0.0020)
    assign_weights(palazzo, dw)
    parts.append(palazzo)

    # 3. Sheer Embroidered Lavender Organza Cape / Dupatta draping gracefully over both shoulders to floor!
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        n_vc, n_uc = 28, 16
        cape_grid = []
        for iv in range(n_vc):
            tv = iv / (n_vc - 1)
            z_cur = 1.352 - tv * 1.290
            row = []
            for iu in range(n_uc):
                tu = iu / (n_uc - 1)
                arc_ang = (0.08 - 0.06 * tv) * (1.0 - tu) + (1.22 + 0.20 * tv) * tu
                arm_env = math.sin(min(1.0, tv * 1.6) * math.pi)
                rad_x = 0.156 + 0.066 * arm_env + 0.310 * (tv ** 1.05)
                rad_y = 0.082 + 0.032 * arm_env + 0.300 * (tv ** 1.02)
                px = sx * (0.048 + math.cos(arc_ang) * rad_x)
                py = -0.046 * (1.0 - tu) * (1.0 - tv * 0.65) + math.sin(arc_ang) * rad_y
                fold = math.sin(tu * math.pi * 4.5 + tv * 1.6) * 0.018 * (tv ** 0.80)
                px += sx * fold * 0.55
                py += fold * 0.80
                pz = z_cur - 0.022 * math.sin(tu * math.pi) * tv
                row.append((px, py, pz))
            cape_grid.append(row)
        cp = create_grid_panel(f"{name}_cape_{tag}", cape_grid, MAT_06_CAPE, solidify=0.0014, subdiv=0)
        assign_weights(cp, make_cape_weights(sx))
        parts.append(cp)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# Build & export all 6 Batch 20 Outfits
o20_1 = build_20_01_birthday_party()
o20_2 = build_20_02_elegant_dinner()
o20_3 = build_20_03_beach_vacation()
o20_4 = build_20_04_travel_comfort()
o20_5 = build_20_05_winter_coat()
o20_6 = build_20_06_festive_modern()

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
print(f"Exported Batch 20 Special & Travel Outfits GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 4. BUILD & EXPORT 4 UNIVERSAL BATCH 20 ACCESSORIES (batch20_accessories.glb)
#    Built in exact Sishna world-space bind pose for inverse-bind bone sockets!
# ============================================================
bpy.ops.wm.read_factory_settings(use_empty=True)

MAT_ACC_STRAW = make_garment_mat("Mat_Acc20_Straw", roughness=0.84, sheen=0.18, tex_tuple=TEX_ACC_STRAW, uv_scale=(3.2, 2.0), normal_strength=0.82)
MAT_ACC_RIBBON = make_garment_mat("Mat_Acc20_HatRibbon", base_color=(0.04, 0.04, 0.05), roughness=0.68, sheen=0.22)
MAT_ACC_LEATHER = make_garment_mat("Mat_Acc20_BlackLeather", roughness=0.46, sheen=0.22, tex_tuple=TEX_ACC_LEATHER, uv_scale=(2.2, 2.2), normal_strength=0.68)
MAT_ACC_SILVER = make_garment_mat("Mat_Acc20_SilverMetal", base_color=(0.76, 0.78, 0.82), roughness=0.26, metallic=0.88)
MAT_ACC_GOLD = make_garment_mat("Mat_Acc20_GoldMetal", base_color=(0.86, 0.70, 0.34), roughness=0.24, metallic=0.90)
MAT_ACC_SCARF = make_garment_mat("Mat_Acc20_PlaidScarf", roughness=0.86, sheen=0.32, tex_tuple=TEX_ACC_SCARF, uv_scale=(1.4, 3.2), normal_strength=0.62)


def build_acc_straw_sun_hat():
    """Wide-brim woven straw sun hat with snug crown fit resting naturally on Sishna's hairline/crown."""
    parts = []
    # Sishna's cranium top is z=1.671 (hair crown z=1.684), eyelashes z=1.564, hairline z~1.605.
    # Place brim-to-crown crease right at z=1.600 with a graceful 3.2-deg backward tilt so the front
    # brim clears the forehead/brows cleanly and the crown hugs her head with zero air gap!
    tilt = math.radians(3.2)
    ct, st = math.cos(tilt), math.sin(tilt)
    pivot_y, pivot_z = 0.006, 1.602

    def tilt_pt(x, y, z):
        dy = y - pivot_y
        dz = z - pivot_z
        # Tilt backward (+Y goes slightly down, -Y front goes slightly up)
        ny = pivot_y + dy * ct + dz * st
        nz = pivot_z - dy * st + dz * ct
        return (x, ny, nz)

    hat_sec = [
        (1.594, 0.0, 0.006, 0.236, 0.236, 0.0, 0.0),  # wide outer sun brim edge
        (1.599, 0.0, 0.006, 0.178, 0.178, 0.0, 0.0),
        (1.602, 0.0, 0.006, 0.106, 0.114, 0.0, 0.0),  # snug brim-to-crown crease
        (1.622, 0.0, 0.006, 0.104, 0.112, 0.0, 0.0),
        (1.656, 0.0, 0.006, 0.098, 0.106, 0.0, 0.0),
        (1.684, 0.0, 0.006, 0.084, 0.092, 0.0, 0.0),
        (1.696, 0.0, 0.006, 0.048, 0.052, 0.0, 0.0),
        (1.699, 0.0, 0.006, 0.008, 0.008, 0.0, 0.0),
    ]

    def sculpt_brim(x, y, z, ca, sa, ang, v_norm):
        r = math.hypot(x, y - 0.006)
        if r > 0.114:
            # Gentle graceful sun-hat brim wave
            t = (r - 0.114) / 0.122
            z -= 0.011 * (t ** 1.35) + math.cos(ang * 2.0) * 0.0045 * t
        return tilt_pt(x, y, z)

    hat_body = create_loft_mesh("acc_straw_hat_body", hat_sec, MAT_ACC_STRAW, segs=64, subdiv=1, sculpt_fn=sculpt_brim, solidify=0.0042)
    parts.append(hat_body)

    # Black grosgrain ribbon band around base of crown (follows exact hat tilt!)
    rib_sec = [
        (1.604, 0.0, 0.006, 0.111, 0.119, 0.0, 0.0),
        (1.628, 0.0, 0.006, 0.108, 0.116, 0.0, 0.0),
    ]
    ribbon = create_loft_mesh(
        "acc_straw_hat_ribbon",
        rib_sec,
        MAT_ACC_RIBBON,
        segs=56,
        subdiv=1,
        sculpt_fn=lambda x, y, z, ca, sa, ang, vn: tilt_pt(x, y, z),
        solidify=0.0026,
    )
    parts.append(ribbon)
    return join_objects(parts, "acc_straw_sun_hat")


def build_acc_black_backpack():
    """Structured black pebble-grain leather travel backpack with shoulder straps & silver zippers."""
    parts = []
    # Main rounded backpack body sitting cleanly behind back/parka (y = 0.128..0.242, z = 0.995..1.315)
    pack_sec = [
        (0.995, 0.0, 0.185, 0.072, 0.036, 0.0, 0.0),
        (1.015, 0.0, 0.186, 0.112, 0.056, 0.0, 0.0),
        (1.105, 0.0, 0.186, 0.118, 0.058, 0.0, 0.0),
        (1.205, 0.0, 0.182, 0.114, 0.055, 0.0, 0.0),
        (1.285, 0.0, 0.174, 0.096, 0.048, 0.0, 0.0),
        (1.318, 0.0, 0.168, 0.052, 0.028, 0.0, 0.0),
        (1.324, 0.0, 0.166, 0.010, 0.008, 0.0, 0.0),
    ]
    body = create_loft_mesh("acc_bp_body", pack_sec, MAT_ACC_LEATHER, segs=36, subdiv=1, solidify=0.0)
    parts.append(body)

    # Outer zippered pouch on back face (+Y)
    pouch_sec = [
        (1.022, 0.0, 0.242, 0.088, 0.022, 0.0, 0.0),
        (1.095, 0.0, 0.244, 0.092, 0.024, 0.0, 0.0),
        (1.152, 0.0, 0.240, 0.084, 0.020, 0.0, 0.0),
        (1.162, 0.0, 0.232, 0.035, 0.008, 0.0, 0.0),
    ]
    pouch = create_loft_mesh("acc_bp_pouch", pouch_sec, MAT_ACC_LEATHER, segs=28, subdiv=1, solidify=0.0)
    parts.append(pouch)

    # Metallic silver zipper trims
    zip1 = create_tube_along_points(
        "acc_bp_zip1",
        [((-0.080, 0.264, 1.142), 0.0032, 0.0032), ((0.0, 0.268, 1.148), 0.0032, 0.0032), ((0.080, 0.264, 1.142), 0.0032, 0.0032)],
        MAT_ACC_SILVER, segs=8, cap_start=True, cap_end=True, subdiv=0,
    )
    parts.append(zip1)

    # Top carry handle loop
    handle = create_tube_along_points(
        "acc_bp_handle",
        [((-0.028, 0.168, 1.318), 0.006, 0.004), ((0.0, 0.168, 1.356), 0.006, 0.004), ((0.028, 0.168, 1.318), 0.006, 0.004)],
        MAT_ACC_LEATHER, segs=8, cap_start=True, cap_end=True, subdiv=1,
    )
    parts.append(handle)

    # Dual sculpted shoulder straps curving cleanly over Sishna's shoulders/outerwear
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        spts = [
            ((sx * 0.068,  0.145, 1.298), 0.016, 0.005),
            ((sx * 0.122,  0.070, 1.358), 0.018, 0.005),
            ((sx * 0.136, -0.022, 1.352), 0.018, 0.005),
            ((sx * 0.144, -0.105, 1.245), 0.017, 0.005),
            ((sx * 0.158, -0.082, 1.110), 0.015, 0.005),
            ((sx * 0.148,  0.048, 1.035), 0.014, 0.005),
            ((sx * 0.105,  0.145, 1.028), 0.014, 0.005),
        ]
        st = create_tube_along_points(f"acc_bp_strap_{tag}", spts, MAT_ACC_LEATHER, segs=10, cap_start=True, cap_end=True, subdiv=1)
        parts.append(st)

    return join_objects(parts, "acc_black_backpack")


def build_acc_black_handbag():
    """Structured black pebble-grain leather handbag positioned at Sishna's right hand (Hand_R socket)."""
    parts = []
    # Hand_R is at (-0.256, -0.014, 0.745); bag hangs cleanly outside right hip/thigh!
    hx, hy = -0.268, -0.015
    bag_sec = [
        (0.495, hx, hy, 0.044, 0.112, 0.0, 0.0),
        (0.510, hx, hy, 0.054, 0.132, 0.0, 0.0),
        (0.595, hx, hy, 0.052, 0.126, 0.0, 0.0),
        (0.668, hx, hy, 0.044, 0.114, 0.0, 0.0),
        (0.678, hx, hy, 0.020, 0.095, 0.0, 0.0),
    ]
    body = create_loft_mesh("acc_hb_body", bag_sec, MAT_ACC_LEATHER, segs=32, subdiv=1, solidify=0.0)
    parts.append(body)

    # Twin arched leather top handles meeting right inside Hand_R grip (z ~ 0.745)
    for dx, tag in ((-0.022, "outer"), (0.022, "inner")):
        hpts = [
            ((hx + dx, hy - 0.068, 0.668), 0.0065, 0.0055),
            ((hx + dx * 0.7, hy - 0.042, 0.735), 0.0065, 0.0055),
            ((hx + dx * 0.4, hy,         0.752), 0.0065, 0.0055),
            ((hx + dx * 0.7, hy + 0.042, 0.735), 0.0065, 0.0055),
            ((hx + dx, hy + 0.068, 0.668), 0.0065, 0.0055),
        ]
        hd = create_tube_along_points(f"acc_hb_handle_{tag}", hpts, MAT_ACC_LEATHER, segs=10, cap_start=True, cap_end=True, subdiv=1)
        parts.append(hd)

    # Gold clasp hardware on outer face
    clasp = create_tube_along_points(
        "acc_hb_clasp",
        [((hx - 0.054, hy - 0.020, 0.625), 0.005, 0.005), ((hx - 0.056, hy, 0.625), 0.006, 0.006), ((hx - 0.054, hy + 0.020, 0.625), 0.005, 0.005)],
        MAT_ACC_GOLD, segs=8, cap_start=True, cap_end=True, subdiv=0,
    )
    parts.append(clasp)
    return join_objects(parts, "acc_black_handbag")


def build_acc_plaid_scarf():
    """Cozy woven tartan plaid fringed scarf draped around neck & hanging down front chest (Chest socket)."""
    parts = []
    # Neck wrap loop (z = 1.335..1.402, clears turtleneck & hair cleanly)
    wrap_sec = [
        (1.332, 0.0, 0.004, 0.114, 0.104, 0.008, 0.012),
        (1.368, 0.0, 0.003, 0.102, 0.094, 0.006, 0.010),
        (1.404, 0.0, 0.002, 0.094, 0.088, 0.005, 0.008),
    ]
    wrap = create_loft_mesh("acc_scarf_neck", wrap_sec, MAT_ACC_SCARF, segs=48, subdiv=1, solidify=0.012)
    parts.append(wrap)

    # Two flowing plaid scarf tails hanging down left & right front chest (z = 0.85..1.36)
    for sx, tag, z_end, y_off in ((1.0, "L", 0.845, -0.006), (-1.0, "R", 0.865, 0.0)):
        grid = []
        n_v, n_u = 16, 8
        for iv in range(n_v):
            tv = iv / (n_v - 1)
            z_cur = 1.358 - tv * (1.358 - z_end)
            # Curve smoothly over bust & coat lapels
            cx = sx * (0.088 + 0.016 * math.sin(tv * math.pi * 0.8))
            cy = -0.096 - 0.072 * math.sin(min(1.0, tv * 1.4) * math.pi * 0.65) - 0.018 * tv + y_off
            w_sc = 0.048 + 0.012 * tv
            row = []
            for iu in range(n_u):
                tu = iu / (n_u - 1)
                off = (tu - 0.5) * 2.0 * w_sc
                ripple = math.sin(tu * math.pi * 2.5 + tv * 3.0) * 0.006 * tv
                row.append((cx + off * 0.94, cy + ripple + abs(off) * 0.18, z_cur))
            grid.append(row)
        tail = create_grid_panel(f"acc_scarf_tail_{tag}", grid, MAT_ACC_SCARF, solidify=0.0065, subdiv=1)
        parts.append(tail)

    return join_objects(parts, "acc_plaid_scarf")


acc_hat = build_acc_straw_sun_hat()
acc_bp = build_acc_black_backpack()
acc_hb = build_acc_black_handbag()
acc_sc = build_acc_plaid_scarf()

bpy.ops.export_scene.gltf(
    filepath=OUT_ACC_GLB,
    export_format='GLB',
    export_lights=False,
    export_cameras=False,
    export_image_format='WEBP',
    export_image_quality=88,
)
print(f"Exported Batch 20 Universal Accessories GLB -> {OUT_ACC_GLB} ({os.path.getsize(OUT_ACC_GLB)} bytes)")


# ============================================================
# 5. RENDER STUDIO 3D THUMBNAIL ATLASES (BATCH 20 OUTFITS + ACCESSORIES)
# ============================================================
OUTFIT_CONFIGS = [
    ("special_20_01_birthday_party", []),
    ("special_20_02_elegant_dinner", []),
    ("special_20_03_beach_vacation", ["acc_straw_sun_hat"]),
    ("special_20_04_travel_comfort", ["acc_black_backpack"]),
    ("special_20_05_winter_coat", ["acc_plaid_scarf", "acc_black_handbag"]),
    ("special_20_06_festive_modern", []),
]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 16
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

world = bpy.data.worlds.new("Batch20ThumbWorld")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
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
cam_o.location = Vector((0.24, -3.10, 0.90))
cam_o.rotation_euler = (Vector((0.0, 0.0, 0.84)) - cam_o.location).to_track_quat('-Z', 'Y').to_euler()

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
bpy.ops.import_scene.gltf(filepath=OUT_ACC_GLB)

outfit_objs = {}
acc_objs = {}
for o in list(bpy.data.objects):
    if o.type == 'MESH':
        base_name = o.name.split(".")[0]
        if base_name.startswith("special_20_"):
            outfit_objs[base_name] = o
            o.hide_render = True
            o.hide_viewport = True
        elif base_name.startswith("acc_") and base_name in ("acc_straw_sun_hat", "acc_black_backpack", "acc_black_handbag", "acc_plaid_scarf"):
            acc_objs[base_name] = o
            o.hide_render = True
            o.hide_viewport = True


def make_studio_card(fg_path):
    bg_card = Image.new("RGBA", (TILE_W, TILE_H), (26, 22, 46, 255))
    d = ImageDraw.Draw(bg_card)
    for y in range(TILE_H):
        t = y / TILE_H
        d.line([(0, y), (TILE_W, y)], fill=(int(42 * (1 - t) + 18 * t), int(32 * (1 - t) + 14 * t), int(68 * (1 - t) + 32 * t), 255))
    halo = Image.new("RGBA", (TILE_W, TILE_H), (0, 0, 0, 0))
    ImageDraw.Draw(halo).ellipse([24, 18, TILE_W - 24, TILE_H - 26], fill=(242, 196, 100, 56))
    bg_card.alpha_composite(halo.filter(ImageFilter.GaussianBlur(28)))
    bg_card.alpha_composite(Image.open(fg_path).convert("RGBA"))
    return bg_card


# 5A. Render 3x2 Batch 20 Outfits Atlas
COLS, ROWS = 3, 2
atlas = Image.new("RGBA", (COLS * TILE_W, ROWS * TILE_H), (0, 0, 0, 0))
for idx, (sname, req_accs) in enumerate(OUTFIT_CONFIGS):
    for k, obj in outfit_objs.items():
        obj.hide_render = (k != sname)
        obj.hide_viewport = (k != sname)
    for k, obj in acc_objs.items():
        show_a = k in req_accs
        obj.hide_render = not show_a
        obj.hide_viewport = not show_a
    out_tile = os.path.join(TMP_THUMBS, f"{sname}.png")
    scene.render.filepath = out_tile
    bpy.ops.render.render(write_still=True)
    atlas.paste(make_studio_card(out_tile), ((idx % COLS) * TILE_W, (idx // COLS) * TILE_H))

atlas.save(OUT_ATLAS)
print(f"Saved Batch 20 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")

# 5B. Render 2x2 Universal Accessories Atlas (close-up framing per accessory!)
ACC_RENDER_CFG = [
    ("acc_straw_sun_hat", Vector((0.20, -1.25, 1.66)), Vector((0.0, 0.0, 1.56)), "special_20_03_beach_vacation"),
    ("acc_black_backpack", Vector((-0.35, 1.45, 1.25)), Vector((0.0, 0.08, 1.15)), "special_20_04_travel_comfort"),
    ("acc_black_handbag", Vector((-0.95, -1.05, 0.68)), Vector((-0.24, 0.0, 0.62)), "special_20_05_winter_coat"),
    ("acc_plaid_scarf", Vector((0.18, -1.35, 1.28)), Vector((0.0, -0.04, 1.18)), "special_20_05_winter_coat"),
]
acc_atlas = Image.new("RGBA", (2 * TILE_W, 2 * TILE_H), (0, 0, 0, 0))
for idx, (aname, cloc, ctgt, outfit_bg) in enumerate(ACC_RENDER_CFG):
    for k, obj in outfit_objs.items():
        obj.hide_render = (k != outfit_bg)
        obj.hide_viewport = (k != outfit_bg)
    for k, obj in acc_objs.items():
        obj.hide_render = (k != aname)
        obj.hide_viewport = (k != aname)
    cam_o.location = cloc
    cam_o.rotation_euler = (ctgt - cloc).to_track_quat('-Z', 'Y').to_euler()
    out_tile = os.path.join(TMP_THUMBS, f"{aname}.png")
    scene.render.filepath = out_tile
    bpy.ops.render.render(write_still=True)
    acc_atlas.paste(make_studio_card(out_tile), ((idx % 2) * TILE_W, (idx // 2) * TILE_H))

acc_atlas.save(OUT_ACC_ATLAS)
print(f"Saved Batch 20 Accessories 3D Thumbnail Atlas -> {OUT_ACC_ATLAS} ({acc_atlas.size})")
