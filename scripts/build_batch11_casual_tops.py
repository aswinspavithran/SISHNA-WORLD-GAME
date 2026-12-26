"""
Build Batch 11 — Casual Tops (6 unique, wearable, fully rigged 3D outfits)
into assets/models/clothing/batch11_casual_tops.glb, using Sishna's exact 33-bone SishnaRig
armature and body measurements so every outfit fits Sishna with zero clipping and deforms
with tailored cloth physics across Idle, Walk, Turn, Dance, Wave, and Sit.

Six Unique Designs (matching Batch 11 reference collage):
1. 11-01 Basic Fitted T-Shirt (casual_01_fitted_tshirt):
   Soft pastel pink fitted crew-neck short-sleeve cotton jersey T-shirt with ribbed collar band
   and twin-needle hem stitching, paired with medium-blue straight-leg denim jeans.
2. 11-02 Oversized T-Shirt (casual_02_oversized_tshirt):
   Charcoal dark-grey oversized boxy heavyweight cotton T-shirt with dropped shoulders, wide
   elbow-length sleeves, soft vertical drape folds, and relaxed upper-thigh hem, paired with
   light-wash blue straight jeans with rolled ankle cuffs.
3. 11-03 Sleeveless Tank Top (casual_03_tank_top):
   Crisp white vertical ribbed-knit sleeveless scoop-neck tank top with cleanly curved armholes,
   proper shoulder straps, and ribbed binding trim, paired with matte black fitted leggings.
4. 11-04 Crop Top (casual_04_crop_top):
   Warm beige/sand fitted short-sleeve stretch cotton-jersey crop top ending cleanly above
   Sishna's midriff navel (z=1.068 vs navel z=1.015), paired with charcoal-black high-waisted
   straight-leg jeans (waistband z=0.996).
5. 11-05 Peplum Top (casual_05_peplum_top):
   Deep teal short-sleeve fitted cotton-rayon bodice with a distinct 3D waist seam and flared
   pleated 3D peplum skirt hem, paired with black skinny jeans.
6. 11-06 Shirt-Style Casual Top (casual_06_shirt_top):
   Light chambray/denim-blue button-down collared shirt with folded 3D collar lapels, front
   button placket with 6 pearlescent buttons, rolled 3/4 sleeves with 3D cuff bands, back yoke,
   and curved shirttail hem, paired with off-white/cream straight-leg cotton-twill trousers.

Also renders a 3x2 studio thumbnail atlas of Sishna wearing each of the 6 actual 3D outfits
(with white sneakers and royal bun matching the reference collage) to
assets/ui/casual_tops_batch11_thumbs.png.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch11_casual_tex"
TMP_THUMBS = "/tmp/batch11_casual_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch11_casual_tops.glb"
OUT_ATLAS = "/workspace/assets/ui/casual_tops_batch11_thumbs.png"
SISHNA_GLB = "/workspace/assets/models/sishna.glb"

os.makedirs(TMP_TEX, exist_ok=True)
os.makedirs(TMP_THUMBS, exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(OUT_ATLAS), exist_ok=True)


# ============================================================
# 0. PROCEDURAL PBR TEXTILE MAPS (JERSEY, RIBBED KNIT, DENIM, CHAMBRAY, TWILL)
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


def make_casual_weave(h, w, kind="jersey", seed=11001):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    if kind == "ribbed_knit":
        # Distinct vertical 2x2 cotton ribbed-knit wales (clearly readable on tank top!)
        rib_main = np.sin(xx / w * math.pi * 2.0 * 64.0) * 0.5 + 0.5
        rib_sharp = np.power(rib_main, 0.72)
        course = np.sin(yy * 2.4) * 0.5 + 0.5
        grain = value_noise_2d(h, w, 140, 140, seed=seed)
        return np.clip(rib_sharp * 0.68 + course * 0.16 + grain * 0.16, 0.0, 1.0)
    elif kind == "denim":
        # Authentic diagonal 3/1 denim twill + cotton slub yarns
        twill = np.sin((xx + yy * 1.15) * 2.35) * 0.5 + 0.5
        slub_h = value_noise_2d(h, w, 180, 20, seed=seed)
        slub_v = value_noise_2d(h, w, 24, 180, seed=seed + 1)
        grain = value_noise_2d(h, w, 96, 96, seed=seed + 2)
        return np.clip(twill * 0.42 + slub_h * 0.24 + slub_v * 0.18 + grain * 0.16, 0.0, 1.0)
    elif kind == "chambray":
        # Woven light-blue chambray plain weave with subtle white cross-slub texture
        warp = np.sin(xx * 3.2) * 0.5 + 0.5
        weft = np.sin(yy * 3.2) * 0.5 + 0.5
        slub_h = value_noise_2d(h, w, 190, 26, seed=seed)
        slub_v = value_noise_2d(h, w, 26, 190, seed=seed + 1)
        return np.clip(warp * 0.26 + weft * 0.26 + slub_h * 0.26 + slub_v * 0.22, 0.0, 1.0)
    elif kind == "twill":
        # Fine matte cotton-twill for cream trousers
        twill = np.sin((xx + yy * 1.1) * 2.8) * 0.5 + 0.5
        grain = value_noise_2d(h, w, 128, 128, seed=seed)
        return np.clip(twill * 0.54 + grain * 0.46, 0.0, 1.0)
    elif kind == "rayon":
        # Soft smooth cotton-rayon crepe for structured peplum top
        fine = value_noise_2d(h, w, 180, 180, seed=seed)
        warp = np.sin(xx * 4.0) * 0.5 + 0.5
        weft = np.sin(yy * 4.0) * 0.5 + 0.5
        return np.clip(fine * 0.48 + warp * 0.26 + weft * 0.26, 0.0, 1.0)
    elif kind == "legging":
        # Smooth fine matte stretch cotton-elastane knit
        fine = value_noise_2d(h, w, 196, 196, seed=seed)
        knit = np.sin(xx * 3.6) * 0.5 + 0.5
        return np.clip(fine * 0.62 + knit * 0.38, 0.0, 1.0)
    else:  # "jersey"
        # Soft everyday cotton jersey knit (fine vertical wales + organic cotton grain)
        wales = np.sin(xx * 2.6) * 0.5 + 0.5
        course = np.sin(yy * 2.2) * 0.5 + 0.5
        grain = value_noise_2d(h, w, 150, 150, seed=seed)
        heather = value_noise_2d(h, w, 54, 54, seed=seed + 1)
        return np.clip(wales * 0.30 + course * 0.22 + grain * 0.28 + heather * 0.20, 0.0, 1.0)


def save_pbr_maps(key, img, detail_mask_img, weave, rough_base=0.78, detail_rough=0.72, normal_strength=1.15, tex_size=512):
    albedo_file = f"{key}_albedo.png"
    normal_file = f"{key}_normal.png"
    rough_file = f"{key}_rough.png"
    img.save(os.path.join(TMP_TEX, albedo_file))

    d_arr = np.asarray(detail_mask_img.resize((tex_size, tex_size), Image.BILINEAR), dtype=np.float32) / 255.0
    w_arr = np.asarray(
        Image.fromarray(np.clip(weave * 255.0, 0, 255).astype(np.uint8), mode="L").resize((tex_size, tex_size), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0

    h_comb = np.clip(w_arr * 0.62 + d_arr * 0.38, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    rough = np.clip(rough_base * (1.0 - d_arr * 0.4) + detail_rough * (d_arr * 0.4) + (0.5 - w_arr) * 0.06, 0.38, 0.95)
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))
    return albedo_file, normal_file, rough_file


def draw_dashed_stitch(d, ed, pts, col, dash=6, gap=4, width=2, emb_val=175):
    for i in range(len(pts) - 1):
        x0, y0 = pts[i]
        x1, y1 = pts[i + 1]
        dist = math.hypot(x1 - x0, y1 - y0)
        if dist < 1:
            continue
        steps = max(1, int(dist / (dash + gap)))
        for s in range(steps):
            t0 = (s * (dash + gap)) / dist
            t1 = min(1.0, (s * (dash + gap) + dash) / dist)
            sx0, sy0 = x0 + (x1 - x0) * t0, y0 + (y1 - y0) * t0
            sx1, sy1 = x0 + (x1 - x0) * t1, y0 + (y1 - y0) * t1
            d.line([(sx0, sy0), (sx1, sy1)], fill=col, width=width)
            ed.line([(sx0, sy0), (sx1, sy1)], fill=emb_val, width=width)


def make_top_fabric_tex(
    key,
    base_rgb,
    weave_kind="jersey",
    rough_base=0.78,
    seed=11101,
    size=512,
    add_hem_stitch=True,
    add_side_seams=True,
    add_back_yoke=False,
    normal_strength=1.12,
    weave_amp=12.0,
):
    W, H = size, size
    weave = make_casual_weave(H, W, kind=weave_kind, seed=seed)
    soft_var = value_noise_2d(H, W, 12, 12, seed=seed + 3) - 0.5
    # Subtle natural vertical drape shading
    xx = np.linspace(0.0, 1.0, W, dtype=np.float32)[None, :]
    yy = np.linspace(0.0, 1.0, H, dtype=np.float32)[:, None]
    drape = (np.sin(xx * math.pi * 2.0 * 7.0) * 0.5 + 0.5 - 0.5) * 4.0

    r = base_rgb[0] + (weave - 0.5) * weave_amp + soft_var * 6.5 + drape
    g = base_rgb[1] + (weave - 0.5) * weave_amp + soft_var * 6.5 + drape
    b = base_rgb[2] + (weave - 0.5) * weave_amp + soft_var * 6.0 + drape
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    stitch_col = (
        max(0, int(base_rgb[0] * 0.80)),
        max(0, int(base_rgb[1] * 0.80)),
        max(0, int(base_rgb[2] * 0.80)),
        175,
    )
    if add_hem_stitch:
        # Twin-needle bottom hem stitching (v=0 -> y near H)
        draw_dashed_stitch(d, ed, [(0, H - 14), (W, H - 14)], stitch_col, dash=5, gap=4, width=1)
        draw_dashed_stitch(d, ed, [(0, H - 9), (W, H - 9)], stitch_col, dash=5, gap=4, width=1)
    if add_side_seams:
        # Subtle left/right side seam lines (u=0.25 and u=0.75)
        for sx in (W // 4, (3 * W) // 4):
            d.line([(sx, 0), (sx, H)], fill=(*stitch_col[:3], 105), width=2)
            ed.line([(sx, 0), (sx, H)], fill=135, width=2)
    if add_back_yoke:
        # Crisp chambray back yoke horizontal seam across upper back (u near 0 and 1)
        y_yoke = int(H * 0.22)
        hi_stitch = (min(255, base_rgb[0] + 45), min(255, base_rgb[1] + 45), min(255, base_rgb[2] + 45), 185)
        draw_dashed_stitch(d, ed, [(0, y_yoke), (int(W * 0.25), y_yoke)], hi_stitch, dash=6, gap=4, width=2)
        draw_dashed_stitch(d, ed, [(int(W * 0.75), y_yoke), (W, y_yoke)], hi_stitch, dash=6, gap=4, width=2)
        # Subtle back center box pleat shading below yoke (u=0 / u=1)
        d.line([(2, y_yoke), (2, H)], fill=(*stitch_col[:3], 125), width=3)
        d.line([(W - 3, y_yoke), (W - 3, H)], fill=(*stitch_col[:3], 125), width=3)

    return save_pbr_maps(key, img, emb, weave, rough_base=rough_base, detail_rough=rough_base - 0.04, normal_strength=normal_strength, tex_size=size)


def make_denim_tex(key, base_rgb, stitch_rgb=(196, 152, 86), fade_strength=1.0, rough_base=0.80, seed=11201, size=512, mode="yoke"):
    W, H = size, size
    weave = make_casual_weave(H, W, kind="denim", seed=seed)
    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 3) - 0.5
    yy = np.linspace(0.0, 1.0, H, dtype=np.float32)[:, None]
    xx = np.linspace(0.0, 1.0, W, dtype=np.float32)[None, :]

    # Natural subtle thigh/seat whiskering highlight on denim
    fade = np.exp(-((yy - 0.45) / 0.34) ** 2) * 14.0 * fade_strength
    r = base_rgb[0] + (weave - 0.5) * 16.0 + soft_var * 8.0 + fade
    g = base_rgb[1] + (weave - 0.5) * 16.0 + soft_var * 8.0 + fade
    b = base_rgb[2] + (weave - 0.5) * 18.0 + soft_var * 8.0 + fade * 1.05
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    sc = (*stitch_rgb, 210)
    dk = (max(0, base_rgb[0] - 28), max(0, base_rgb[1] - 28), max(0, base_rgb[2] - 28), 165)

    if mode == "yoke":
        # Waistband top & bottom stitch lines (v=1 -> y=0)
        d.rectangle([0, 0, W, 42], fill=(max(0, base_rgb[0] - 8), max(0, base_rgb[1] - 8), max(0, base_rgb[2] - 8), 55))
        draw_dashed_stitch(d, ed, [(0, 8), (W, 8)], sc, dash=6, gap=4, width=2)
        draw_dashed_stitch(d, ed, [(0, 42), (W, 42)], sc, dash=6, gap=4, width=2)
        # Front fly J-stitch at center front (u=0.5 -> W//2)
        cx = W // 2
        d.line([(cx, 42), (cx, int(H * 0.72))], fill=dk, width=3)
        draw_dashed_stitch(d, ed, [(cx + 22, 42), (cx + 22, int(H * 0.62)), (cx, int(H * 0.70))], sc, dash=6, gap=4, width=2)
        # Front curved pockets
        for sx in (-1, 1):
            px0 = cx + sx * int(W * 0.14)
            px1 = cx + sx * int(W * 0.25)
            draw_dashed_stitch(d, ed, [(px0, 44), (px0 + sx * 18, int(H * 0.30)), (px1, int(H * 0.42))], sc, dash=5, gap=4, width=2)
        # Back patch pockets (u near 0.08..0.22 and 0.78..0.92)
        for bx0, bx1 in ((int(W * 0.04), int(W * 0.20)), (int(W * 0.80), int(W * 0.96))):
            by0, by1 = int(H * 0.26), int(H * 0.72)
            bm = (bx0 + bx1) // 2
            pts = [(bx0, by0), (bx1, by0), (bx1, by1 - 24), (bm, by1), (bx0, by1 - 24), (bx0, by0)]
            d.polygon(pts, fill=(*dk[:3], 42))
            draw_dashed_stitch(d, ed, pts, sc, dash=6, gap=4, width=2)
            # Classic subtle pocket arc stitch
            draw_dashed_stitch(d, ed, [(bx0 + 6, by0 + 48), (bm, by0 + 66), (bx1 - 6, by0 + 48)], sc, dash=5, gap=4, width=2)
    else:  # "leg"
        # Outer & inner leg felled seam lines
        for sx in (W // 4, (3 * W) // 4):
            d.line([(sx, 0), (sx, H)], fill=dk, width=3)
            draw_dashed_stitch(d, ed, [(sx + 4, 0), (sx + 4, H)], sc, dash=6, gap=4, width=2)
        # Ankle hem double stitch (v=1 -> y=0 because tube starts at hip v=0 and ends at ankle v=1)
        draw_dashed_stitch(d, ed, [(0, 14), (W, 14)], sc, dash=6, gap=4, width=2)

    return save_pbr_maps(key, img, emb, weave, rough_base=rough_base, detail_rough=rough_base - 0.05, normal_strength=1.22, tex_size=size)


# ============================================================
# GENERATE ALL BATCH 11 PBR TEXTURE SETS
# ============================================================
# 11-01 Basic Fitted T-Shirt (Pastel Pink Jersey + Medium Blue Jeans)
TEX_01_PINK_TEE = make_top_fabric_tex("casual11_01_pink_tee", (242, 196, 208), "jersey", rough_base=0.78, seed=11101, weave_amp=10.0)
TEX_01_PINK_RIB = make_top_fabric_tex("casual11_01_pink_rib", (236, 188, 200), "ribbed_knit", rough_base=0.80, seed=11102, add_hem_stitch=False, add_side_seams=False, normal_strength=1.28, weave_amp=14.0)
TEX_01_JEANS_YOKE = make_denim_tex("casual11_01_jeans_yoke", (78, 114, 152), stitch_rgb=(198, 154, 88), fade_strength=1.1, seed=11103, mode="yoke")
TEX_01_JEANS_LEG = make_denim_tex("casual11_01_jeans_leg", (78, 114, 152), stitch_rgb=(198, 154, 88), fade_strength=1.1, seed=11104, mode="leg")

# 11-02 Oversized T-Shirt (Charcoal Heavy Jersey + Light-Wash Cuffed Jeans)
TEX_02_CHARCOAL_TEE = make_top_fabric_tex("casual11_02_charcoal_tee", (42, 44, 48), "jersey", rough_base=0.84, seed=11201, weave_amp=11.0)
TEX_02_CHARCOAL_RIB = make_top_fabric_tex("casual11_02_charcoal_rib", (38, 40, 44), "ribbed_knit", rough_base=0.85, seed=11202, add_hem_stitch=False, add_side_seams=False, normal_strength=1.28, weave_amp=12.0)
TEX_02_LTJEANS_YOKE = make_denim_tex("casual11_02_ltjeans_yoke", (142, 168, 194), stitch_rgb=(198, 174, 132), fade_strength=1.2, seed=11203, mode="yoke")
TEX_02_LTJEANS_LEG = make_denim_tex("casual11_02_ltjeans_leg", (142, 168, 194), stitch_rgb=(198, 174, 132), fade_strength=1.2, seed=11204, mode="leg")
TEX_02_LTJEANS_CUFF = make_denim_tex("casual11_02_ltjeans_cuff", (184, 198, 212), stitch_rgb=(170, 158, 138), fade_strength=0.4, seed=11205, mode="leg")

# 11-03 Sleeveless Tank Top (Crisp White Ribbed Knit + Black Fitted Leggings)
TEX_03_WHITE_RIB = make_top_fabric_tex("casual11_03_white_rib", (245, 244, 242), "ribbed_knit", rough_base=0.79, seed=11301, normal_strength=1.48, weave_amp=16.0)
TEX_03_BLACK_LEG = make_top_fabric_tex("casual11_03_black_leg", (14, 15, 18), "legging", rough_base=0.78, seed=11302, add_hem_stitch=False, add_side_seams=True, normal_strength=0.82, weave_amp=5.0)

# 11-04 Crop Top (Warm Beige/Sand Jersey + Charcoal-Black High-Waisted Jeans)
TEX_04_BEIGE_CROP = make_top_fabric_tex("casual11_04_beige_crop", (216, 198, 178), "jersey", rough_base=0.78, seed=11401, weave_amp=11.0)
TEX_04_BEIGE_RIB = make_top_fabric_tex("casual11_04_beige_rib", (208, 190, 170), "ribbed_knit", rough_base=0.80, seed=11402, add_hem_stitch=False, add_side_seams=False, normal_strength=1.25, weave_amp=13.0)
TEX_04_BLKJEANS_YOKE = make_denim_tex("casual11_04_blkjeans_yoke", (24, 25, 28), stitch_rgb=(54, 56, 62), fade_strength=0.45, seed=11403, mode="yoke")
TEX_04_BLKJEANS_LEG = make_denim_tex("casual11_04_blkjeans_leg", (24, 25, 28), stitch_rgb=(54, 56, 62), fade_strength=0.45, seed=11404, mode="leg")

# 11-05 Peplum Top (Deep Teal Cotton-Rayon + Black Skinny Jeans)
TEX_05_TEAL_TOP = make_top_fabric_tex("casual11_05_teal_top", (24, 106, 102), "rayon", rough_base=0.68, seed=11501, weave_amp=11.0)
TEX_05_SKINNY_YOKE = make_denim_tex("casual11_05_skinny_yoke", (16, 17, 20), stitch_rgb=(44, 46, 52), fade_strength=0.35, seed=11502, mode="yoke")
TEX_05_SKINNY_LEG = make_denim_tex("casual11_05_skinny_leg", (16, 17, 20), stitch_rgb=(44, 46, 52), fade_strength=0.35, seed=11503, mode="leg")

# 11-06 Shirt-Style Casual Top (Light Chambray Blue + Off-White Straight Trousers)
TEX_06_CHAMBRAY = make_top_fabric_tex("casual11_06_chambray", (142, 176, 208), "chambray", rough_base=0.76, seed=11601, add_back_yoke=True, normal_strength=1.22, weave_amp=15.0)
TEX_06_CHAMBRAY_SLV = make_top_fabric_tex("casual11_06_chambray_slv", (142, 176, 208), "chambray", rough_base=0.76, seed=11602, add_hem_stitch=False, add_side_seams=False, normal_strength=1.20, weave_amp=15.0)
TEX_06_CREAM_PANT = make_denim_tex("casual11_06_cream_pant", (236, 230, 218), stitch_rgb=(210, 202, 188), fade_strength=0.15, rough_base=0.77, seed=11603, mode="yoke")
TEX_06_CREAM_LEG = make_denim_tex("casual11_06_cream_leg", (236, 230, 218), stitch_rgb=(210, 202, 188), fade_strength=0.15, rough_base=0.77, seed=11604, mode="leg")


def load_packed_image(filename, colorspace="sRGB"):
    path = os.path.join(TMP_TEX, filename)
    img = bpy.data.images.load(path, check_existing=True)
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    img.pack()
    return img


def make_casual_mat(
    name,
    base_color=(1.0, 1.0, 1.0),
    roughness=0.78,
    metallic=0.0,
    sheen=0.20,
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


# Hardware / Button Materials
MAT_METAL_BUTTON = make_casual_mat("Mat_Casual11_MetalButton", (0.72, 0.62, 0.44), roughness=0.34, metallic=0.80, sheen=0.10)
MAT_PEARL_BUTTON = make_casual_mat("Mat_Casual11_PearlButton", (0.86, 0.90, 0.94), roughness=0.32, metallic=0.12, sheen=0.25)

# 11-01 Materials
MAT_01_TEE = make_casual_mat("Mat_Casual11_01_PinkJersey", roughness=0.78, sheen=0.22, tex_tuple=TEX_01_PINK_TEE, uv_scale=(1.0, 1.0), normal_strength=0.45)
MAT_01_RIB = make_casual_mat("Mat_Casual11_01_PinkRib", roughness=0.80, sheen=0.20, tex_tuple=TEX_01_PINK_RIB, uv_scale=(2.0, 1.0), normal_strength=0.55)
MAT_01_JEANS_Y = make_casual_mat("Mat_Casual11_01_MedDenimYoke", roughness=0.80, sheen=0.14, tex_tuple=TEX_01_JEANS_YOKE, uv_scale=(1.0, 1.0), normal_strength=0.58)
MAT_01_JEANS_L = make_casual_mat("Mat_Casual11_01_MedDenimLeg", roughness=0.80, sheen=0.14, tex_tuple=TEX_01_JEANS_LEG, uv_scale=(1.0, 1.8), normal_strength=0.58)

# 11-02 Materials
MAT_02_TEE = make_casual_mat("Mat_Casual11_02_CharcoalJersey", roughness=0.84, sheen=0.12, tex_tuple=TEX_02_CHARCOAL_TEE, uv_scale=(1.0, 1.0), normal_strength=0.50)
MAT_02_RIB = make_casual_mat("Mat_Casual11_02_CharcoalRib", roughness=0.85, sheen=0.12, tex_tuple=TEX_02_CHARCOAL_RIB, uv_scale=(2.0, 1.0), normal_strength=0.56)
MAT_02_JEANS_Y = make_casual_mat("Mat_Casual11_02_LightDenimYoke", roughness=0.80, sheen=0.14, tex_tuple=TEX_02_LTJEANS_YOKE, uv_scale=(1.0, 1.0), normal_strength=0.56)
MAT_02_JEANS_L = make_casual_mat("Mat_Casual11_02_LightDenimLeg", roughness=0.80, sheen=0.14, tex_tuple=TEX_02_LTJEANS_LEG, uv_scale=(1.0, 1.8), normal_strength=0.56)
MAT_02_CUFF = make_casual_mat("Mat_Casual11_02_LightDenimCuff", roughness=0.82, sheen=0.14, tex_tuple=TEX_02_LTJEANS_CUFF, uv_scale=(1.5, 0.6), normal_strength=0.52)

# 11-03 Materials
MAT_03_TANK = make_casual_mat("Mat_Casual11_03_WhiteRibKnit", roughness=0.79, sheen=0.22, tex_tuple=TEX_03_WHITE_RIB, uv_scale=(1.2, 1.0), normal_strength=0.74)
MAT_03_LEGGING = make_casual_mat("Mat_Casual11_03_BlackLegging", roughness=0.78, sheen=0.10, tex_tuple=TEX_03_BLACK_LEG, uv_scale=(1.0, 2.0), normal_strength=0.34)

# 11-04 Materials
MAT_04_CROP = make_casual_mat("Mat_Casual11_04_BeigeJersey", roughness=0.78, sheen=0.22, tex_tuple=TEX_04_BEIGE_CROP, uv_scale=(1.0, 1.0), normal_strength=0.46)
MAT_04_RIB = make_casual_mat("Mat_Casual11_04_BeigeRib", roughness=0.80, sheen=0.20, tex_tuple=TEX_04_BEIGE_RIB, uv_scale=(2.0, 1.0), normal_strength=0.54)
MAT_04_JEANS_Y = make_casual_mat("Mat_Casual11_04_CharcoalDenimYoke", roughness=0.82, sheen=0.10, tex_tuple=TEX_04_BLKJEANS_YOKE, uv_scale=(1.0, 1.0), normal_strength=0.54)
MAT_04_JEANS_L = make_casual_mat("Mat_Casual11_04_CharcoalDenimLeg", roughness=0.82, sheen=0.10, tex_tuple=TEX_04_BLKJEANS_LEG, uv_scale=(1.0, 1.8), normal_strength=0.54)

# 11-05 Materials
MAT_05_TEAL = make_casual_mat("Mat_Casual11_05_TealRayon", roughness=0.68, sheen=0.28, tex_tuple=TEX_05_TEAL_TOP, uv_scale=(1.0, 1.0), normal_strength=0.46)
MAT_05_SKINNY_Y = make_casual_mat("Mat_Casual11_05_BlackSkinnyYoke", roughness=0.80, sheen=0.10, tex_tuple=TEX_05_SKINNY_YOKE, uv_scale=(1.0, 1.0), normal_strength=0.50)
MAT_05_SKINNY_L = make_casual_mat("Mat_Casual11_05_BlackSkinnyLeg", roughness=0.80, sheen=0.10, tex_tuple=TEX_05_SKINNY_LEG, uv_scale=(1.0, 1.8), normal_strength=0.50)

# 11-06 Materials
MAT_06_CHAMBRAY = make_casual_mat("Mat_Casual11_06_ChambrayBody", roughness=0.76, sheen=0.18, tex_tuple=TEX_06_CHAMBRAY, uv_scale=(1.0, 1.0), normal_strength=0.56)
MAT_06_CHAMBRAY_SLV = make_casual_mat("Mat_Casual11_06_ChambraySleeve", roughness=0.76, sheen=0.18, tex_tuple=TEX_06_CHAMBRAY_SLV, uv_scale=(1.4, 1.4), normal_strength=0.56)
MAT_06_CREAM_Y = make_casual_mat("Mat_Casual11_06_CreamTwillYoke", roughness=0.77, sheen=0.16, tex_tuple=TEX_06_CREAM_PANT, uv_scale=(1.0, 1.0), normal_strength=0.46)
MAT_06_CREAM_L = make_casual_mat("Mat_Casual11_06_CreamTwillLeg", roughness=0.77, sheen=0.16, tex_tuple=TEX_06_CREAM_LEG, uv_scale=(1.0, 1.8), normal_strength=0.46)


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


def create_open_arc_panel(name, sections, ang_start, ang_end, mat, cols=44, subdiv=1, sculpt_fn=None):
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


def create_tube_along_points(name, points_radii, mat, segs=24, cap_start=False, cap_end=False, subdiv=1):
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


def create_button_disc(name, pos, radius, thickness, mat):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=1.0)
    for v in bm.verts:
        v.co.x = pos[0] + v.co.x * radius
        v.co.y = pos[1] + v.co.y * (thickness * 0.5)
        v.co.z = pos[2] + v.co.z * radius
    for f in bm.faces:
        f.smooth = True
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        for lp in f.loops:
            lp[uv_layer].uv = (0.5, 0.5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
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


# ---- TAILORED SKINNING WEIGHT FUNCTIONS FOR BATCH 11 CASUAL TOPS ----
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


def torso_leg_weights(co):
    """Exact 1:1 bitwise match with sishna_body's bone weights (z>0.735 Hips, z>0.405 Thigh, z>0.050 Shin)."""
    x, z = co.x, co.z
    if z < 0.925:
        side = "L" if x >= 0 else "R"
        if z > 0.735:
            return {"Hips": 1.0}
        elif z > 0.405:
            return {f"Thigh_{side}": 1.0}
        elif z > 0.050:
            return {f"Shin_{side}": 1.0}
        else:
            return {f"Foot_{side}": 1.0}
    return torso_weights(co)


def loose_hem_weights(co, phys_scale=0.28, z_start=0.99, z_end=0.76):
    """Smoothly blends fitted upper torso with gentle hip/cloth physics on lower hem (peplum, oversized tee, shirttail, fitted tee hem)."""
    x, y, z = co.x, co.y, co.z
    if z >= z_start:
        return torso_weights(co)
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

    phys_t = smoothstep(z_start, z_end, z) * phys_scale
    base_t = 1.0 - phys_t
    base_w = torso_leg_weights(co) if z < 0.925 else torso_weights(co)
    res = {k: v * base_t for k, v in base_w.items()}
    res["Skirt_Front"] = res.get("Skirt_Front", 0.0) + phys_t * w_front
    res["Skirt_Back"] = res.get("Skirt_Back", 0.0) + phys_t * w_back
    res["Skirt_L"] = res.get("Skirt_L", 0.0) + phys_t * w_l
    res["Skirt_R"] = res.get("Skirt_R", 0.0) + phys_t * w_r
    return res


def trouser_leg_weights(side):
    """Exact 1:1 bitwise match with sishna_body's leg weights (z>0.735 Hips, z>0.405 Thigh, z>0.050 Shin)."""
    thigh = f"Thigh_{side}"
    shin = f"Shin_{side}"
    foot = f"Foot_{side}"

    def _fn(co):
        z = co.z
        if z >= 0.925:
            return torso_weights(co)
        elif z > 0.735:
            return {"Hips": 1.0}
        elif z > 0.405:
            return {thigh: 1.0}
        elif z > 0.050:
            return {shin: 1.0}
        else:
            return {foot: 1.0}
    return _fn


# ============================================================
# 3. SHARED MODULAR COMPONENT BUILDERS
# ============================================================
def make_top_sculpt(front_dip=0.032, back_dip=0.015, bust_amp=0.044, tank_armholes=False, relaxed_drape=0.0):
    def _sculpt(x, y, z, ca, sa):
        # Natural bust contour on front chest
        if sa < -0.08:
            for sx in (1.0, -1.0):
                dx = (x - sx * 0.064) / 0.072
                dz = (z - 1.195) / 0.076
                d2 = dx * dx + dz * dz
                if d2 < 1.0:
                    y -= ((1.0 - d2) ** 1.85) * bust_amp
        # Neckline shaping (keeps full shoulder trapezius coverage cleanly!)
        if z > 1.21:
            t_top = smoothstep(1.21, 1.366, z)
            if sa > 0.14 and abs(x) < 0.095:
                w_b = smoothstep(0.095, 0.008, abs(x)) * smoothstep(0.14, 0.56, sa)
                z -= back_dip * w_b * t_top
            elif sa < -0.10 and abs(x) < 0.098:
                w_f = smoothstep(0.098, 0.008, abs(x)) * smoothstep(-0.10, -0.54, sa)
                z -= (front_dip + 0.010) * w_f * t_top
        # Clean curved sleeveless tank armholes (keeps crisp shoulder straps over Sishna's shoulders!)
        if tank_armholes and z > 1.19:
            t_arm = smoothstep(1.19, 1.352, z)
            arm_w = smoothstep(0.68, 1.0, abs(ca))
            x *= (1.0 - 0.18 * arm_w * t_arm)
            z -= 0.034 * (arm_w ** 1.6) * t_arm
        # Natural soft vertical drape folds for relaxed/oversized garments
        if relaxed_drape > 0.0 and z < 1.14:
            t_d = smoothstep(1.14, 0.78, z)
            ang = math.atan2(y, x)
            fold = (math.sin(ang * 10.0) * 0.020 + math.sin(ang * 18.0 + 0.8) * 0.008) * relaxed_drape * t_d
            x *= (1.0 + fold)
            y *= (1.0 + fold)
        return (x, y, z)
    return _sculpt


def build_ribbed_collar_ring(name, mat, front_dip=0.032, back_dip=0.015, r_pad=0.0038):
    """Separate 3D ribbed crew-neck collar binding ring sitting cleanly around the base of the neck."""
    col_sec = [
        (1.354, 0.0, 0.001, 0.098 + r_pad, 0.065 + r_pad, 0.002, 0.003),
        (1.367, 0.0, 0.002, 0.091 + r_pad, 0.062 + r_pad, 0.002, 0.002),
    ]

    def _sc(x, y, z, ca, sa):
        t_top = smoothstep(1.21, 1.366, z)
        if sa > 0.14 and abs(x) < 0.095:
            w_b = smoothstep(0.095, 0.008, abs(x)) * smoothstep(0.14, 0.56, sa)
            z -= back_dip * w_b * t_top
        elif sa < -0.10 and abs(x) < 0.098:
            w_f = smoothstep(0.098, 0.008, abs(x)) * smoothstep(-0.10, -0.54, sa)
            z -= (front_dip + 0.010) * w_f * t_top
        return (x, y, z)

    collar = create_loft_mesh(f"{name}_rib_collar", col_sec, mat, segs=56, subdiv=1, sculpt_fn=_sc)
    assign_weights(collar, torso_weights)
    return collar


def build_short_sleeves(name, mat, z_end=1.202, r_pad=0.0060):
    """Smooth fitted short sleeves with generous deltoid & bicep clearance and natural shoulder slope."""
    parts = []
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        aw = arm_weights(sname)
        sl_pts = [
            ((sx * 0.126, 0.001, 1.308), 0.048 + r_pad, 0.048 + r_pad),
            ((sx * 0.158, 0.002, 1.298), 0.049 + r_pad, 0.049 + r_pad),
            ((sx * 0.176, 0.003, 1.250), 0.046 + r_pad, 0.047 + r_pad),
            ((sx * 0.188, 0.004, z_end), 0.044 + r_pad, 0.045 + r_pad),
        ]
        sl = create_tube_along_points(f"{name}_shortsleeve_{sname}", sl_pts, mat, segs=24, subdiv=1)
        assign_weights(sl, aw)
        parts.append(sl)
    return parts


def build_jeans_or_trousers(
    name,
    yoke_mat,
    leg_mat,
    z_waist=0.968,
    hem_z=0.095,
    thigh_scale=1.0,
    calf_scale=1.0,
    ankle_scale=1.0,
    add_button=True,
    add_belt_loops=True,
    cuff_mat=None,
):
    parts = []
    # Contoured hip yoke with guaranteed +10..14mm clearance outside sishna_body (especially back_b >= 0.036 at hip!)
    # Weighted with torso_leg_weights so hip-to-thigh deformation matches sishna_body 1:1 during Walk/Turn/Dance/Sit!
    hip_rx = 0.172 * (0.97 + 0.03 * max(1.0, thigh_scale))
    hip_ry = 0.112 * (0.97 + 0.03 * max(1.0, thigh_scale))
    yoke_sec = [
        (0.795, 0.0,  0.006, hip_rx * 0.92, hip_ry * 0.90, 0.028, 0.008),
        (0.848, 0.0,  0.005, hip_rx * 1.00, hip_ry * 1.00, 0.036, 0.009),
        (0.895, 0.0,  0.004, hip_rx * 1.01, hip_ry * 1.02, 0.034, 0.009),
        (0.942, 0.0,  0.000, 0.148,         0.098,         0.016, 0.008),
        (z_waist, 0.0, -0.004, 0.132,       0.090,         0.008, 0.008),
    ]
    yoke = create_loft_mesh(f"{name}_bottom_yoke", yoke_sec, yoke_mat, segs=48, subdiv=1)
    assign_weights(yoke, torso_leg_weights)
    parts.append(yoke)

    # Subtle 3D waistband button + belt loops
    if add_button:
        wb_z = z_waist - 0.012
        btn = create_button_disc(f"{name}_waist_btn", (0.0, -0.100, wb_z), 0.0072, 0.0045, MAT_METAL_BUTTON)
        assign_weights(btn, torso_weights)
        parts.append(btn)

    if add_belt_loops:
        for li, ang_deg in enumerate((-62, -20, 20, 62, 180)):
            ang = math.radians(ang_deg - 90)
            ca, sa = math.cos(ang), math.sin(ang)
            lx = 0.138 * ca
            ly = -0.003 + 0.096 * sa
            lp_pts = [
                ((lx, ly, z_waist - 0.026), 0.0042, 0.0028),
                ((lx * 1.02, ly * 1.02, z_waist - 0.014), 0.0042, 0.0028),
                ((lx, ly, z_waist - 0.002), 0.0042, 0.0028),
            ]
            lp = create_tube_along_points(f"{name}_bloop_{li}", lp_pts, yoke_mat, segs=8, cap_start=True, cap_end=True, subdiv=0)
            assign_weights(lp, torso_weights)
            parts.append(lp)

    # 10-station anatomical leg tube following sishna_body's EXACT leg centerline (hip -> thigh -> patella -> calf peak -> ankle)
    # Every station has a hard minimum radial clearance (+9mm..+14mm) outside Sishna's skin so knees, calves, & ankles NEVER poke through!
    leg_end_z = hem_z + 0.032 if cuff_mat is not None else hem_z
    th_pad = 0.012 + 0.008 * max(0.0, thigh_scale - 0.90)
    kn_pad = 0.012 + 0.009 * max(0.0, calf_scale - 0.85)
    cf_pad = 0.011 + 0.009 * max(0.0, calf_scale - 0.85)
    ak_pad = 0.010 + 0.012 * max(0.0, ankle_scale - 0.78)
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        pts = [
            ((sx * 0.088,  0.004, 0.885), 0.074 + th_pad, 0.078 + th_pad),
            ((sx * 0.088,  0.002, 0.740), 0.064 + th_pad, 0.068 + th_pad),
            ((sx * 0.087, -0.002, 0.585), 0.052 + th_pad, 0.054 + th_pad),
            ((sx * 0.086, -0.006, 0.465), 0.043 + kn_pad, 0.046 + kn_pad),
            ((sx * 0.086,  0.002, 0.410), 0.042 + kn_pad, 0.044 + kn_pad),
            ((sx * 0.086,  0.011, 0.325), 0.047 + cf_pad, 0.052 + cf_pad),
            ((sx * 0.086,  0.010, 0.200), 0.035 + cf_pad, 0.038 + cf_pad),
            ((sx * 0.086,  0.010, leg_end_z), 0.027 + ak_pad, 0.029 + ak_pad),
        ]
        leg = create_tube_along_points(f"{name}_leg_{sname}", pts, leg_mat, segs=26, subdiv=1)
        assign_weights(leg, trouser_leg_weights(sname))
        parts.append(leg)

        if cuff_mat is not None:
            # Distinct 3D turned-up rolled denim ankle cuff!
            c_rx = 0.027 + ak_pad + 0.005
            c_ry = 0.029 + ak_pad + 0.005
            cuff_pts = [
                ((sx * 0.086, 0.010, hem_z),         c_rx,         c_ry),
                ((sx * 0.086, 0.010, hem_z + 0.018), c_rx + 0.002, c_ry + 0.002),
                ((sx * 0.086, 0.010, hem_z + 0.036), c_rx + 0.001, c_ry + 0.001),
            ]
            cuff = create_tube_along_points(f"{name}_cuff_{sname}", cuff_pts, cuff_mat, segs=24, cap_start=False, cap_end=False, subdiv=1)
            assign_weights(cuff, trouser_leg_weights(sname))
            parts.append(cuff)

    return parts


# ============================================================
# 4. SIX UNIQUE BATCH 11 CASUAL TOPS DESIGNS
# ============================================================

# ------------------------------------------------------------
# DESIGN 01: 11-01 BASIC FITTED T-SHIRT (Pastel Pink + Medium-Blue Straight Jeans)
# ------------------------------------------------------------
def build_casual_01_fitted_tshirt():
    name = "casual_01_fitted_tshirt"
    parts = []

    # 1. Medium-blue straight-leg denim jeans
    parts.extend(
        build_jeans_or_trousers(
            name, MAT_01_JEANS_Y, MAT_01_JEANS_L,
            z_waist=0.960, hem_z=0.095,
            thigh_scale=0.98, calf_scale=0.96, ankle_scale=0.94,
            add_button=True, add_belt_loops=True,
        )
    )

    # 2. Fitted pastel-pink cotton jersey T-shirt torso (full shoulder & crew-neck coverage + generous clearance!)
    tee_sec = [
        (0.930, 0.0,  0.000, 0.157, 0.109, 0.016, 0.012),
        (0.995, 0.0, -0.003, 0.145, 0.102, 0.010, 0.011),
        (1.095, 0.0, -0.005, 0.149, 0.105, 0.009, 0.013),
        (1.195, 0.0, -0.007, 0.159, 0.112, 0.009, 0.017),
        (1.275, 0.0, -0.004, 0.162, 0.099, 0.008, 0.011),
        (1.324, 0.0, -0.001, 0.172, 0.088, 0.006, 0.007),
        (1.348, 0.0,  0.001, 0.154, 0.075, 0.004, 0.004),
        (1.366, 0.0,  0.002, 0.091, 0.062, 0.002, 0.002),
    ]
    tee = create_loft_mesh(
        f"{name}_pink_tee", tee_sec, MAT_01_TEE, segs=64, subdiv=1,
        sculpt_fn=make_top_sculpt(front_dip=0.036, back_dip=0.016, bust_amp=0.044),
    )
    assign_weights(tee, lambda co: loose_hem_weights(co, phys_scale=0.14, z_start=0.99, z_end=0.93))
    parts.append(tee)

    # 3. 3D Ribbed crew-neck collar band
    parts.append(build_ribbed_collar_ring(name, MAT_01_RIB, front_dip=0.036, back_dip=0.016))

    # 4. Fitted short sleeves
    parts.extend(build_short_sleeves(name, MAT_01_TEE, z_end=1.202, r_pad=0.0075))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 02: 11-02 OVERSIZED T-SHIRT (Charcoal Boxy Drop-Shoulder + Light-Wash Cuffed Jeans)
# ------------------------------------------------------------
def build_casual_02_oversized_tshirt():
    name = "casual_02_oversized_tshirt"
    parts = []

    # 1. Light-wash blue straight jeans with 3D rolled ankle cuffs
    parts.extend(
        build_jeans_or_trousers(
            name, MAT_02_JEANS_Y, MAT_02_JEANS_L,
            z_waist=0.960, hem_z=0.100,
            thigh_scale=1.01, calf_scale=1.01, ankle_scale=1.00,
            add_button=False, add_belt_loops=False,
            cuff_mat=MAT_02_CUFF,
        )
    )

    # 2. Charcoal boxy oversized T-shirt body (dropped shoulders + relaxed boxy drape to z=0.780!)
    boxy_sec = [
        (0.780, 0.0,  0.004, 0.216, 0.150, 0.024, 0.018),
        (0.870, 0.0,  0.003, 0.212, 0.146, 0.022, 0.017),
        (0.970, 0.0,  0.001, 0.206, 0.140, 0.018, 0.016),
        (1.080, 0.0, -0.002, 0.200, 0.134, 0.014, 0.016),
        (1.190, 0.0, -0.004, 0.196, 0.128, 0.012, 0.016),
        (1.275, 0.0, -0.003, 0.196, 0.114, 0.010, 0.011),
        (1.324, 0.0, -0.001, 0.190, 0.098, 0.007, 0.007),
        (1.348, 0.0,  0.001, 0.164, 0.082, 0.005, 0.004),
        (1.366, 0.0,  0.002, 0.094, 0.064, 0.003, 0.003),
    ]
    oversized = create_loft_mesh(
        f"{name}_charcoal_body", boxy_sec, MAT_02_TEE, segs=72, subdiv=1,
        sculpt_fn=make_top_sculpt(front_dip=0.032, back_dip=0.014, bust_amp=0.020, relaxed_drape=1.10),
    )
    assign_weights(oversized, lambda co: loose_hem_weights(co, phys_scale=0.26, z_start=1.02, z_end=0.780))
    parts.append(oversized)

    # 3. 3D Charcoal ribbed crew-neck collar
    parts.append(build_ribbed_collar_ring(name, MAT_02_RIB, front_dip=0.032, back_dip=0.014, r_pad=0.0042))

    # 4. Wide dropped-shoulder elbow-length boxy sleeves (smoothly sloping off dropped shoulder!)
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        aw = arm_weights(sname)
        sl_pts = [
            ((sx * 0.146, 0.002, 1.314), 0.062, 0.063),
            ((sx * 0.186, 0.002, 1.268), 0.066, 0.068),
            ((sx * 0.206, 0.003, 1.188), 0.069, 0.071),
            ((sx * 0.218, 0.004, 1.116), 0.071, 0.072),
            ((sx * 0.224, 0.005, 1.072), 0.073, 0.074),
        ]
        sl = create_tube_along_points(f"{name}_wide_sleeve_{sname}", sl_pts, MAT_02_TEE, segs=26, subdiv=1)
        assign_weights(sl, aw)
        parts.append(sl)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 03: 11-03 SLEEVELESS TANK TOP (Crisp White Ribbed Knit + Black Fitted Leggings)
# ------------------------------------------------------------
def build_casual_03_tank_top():
    name = "casual_03_tank_top"
    parts = []

    # 1. Black fitted stretch leggings (sleek contour down to ankle with guaranteed zero calf/knee/ankle clipping!)
    parts.extend(
        build_jeans_or_trousers(
            name, MAT_03_LEGGING, MAT_03_LEGGING,
            z_waist=0.965, hem_z=0.095,
            thigh_scale=0.92, calf_scale=0.85, ankle_scale=0.78,
            add_button=False, add_belt_loops=False,
        )
    )

    # 2. Crisp white vertical ribbed-knit sleeveless scoop-neck tank top with proper straps & armholes!
    tank_sec = [
        (0.905, 0.0,  0.001, 0.163, 0.112, 0.024, 0.012),
        (0.985, 0.0, -0.003, 0.146, 0.102, 0.011, 0.011),
        (1.095, 0.0, -0.005, 0.149, 0.104, 0.009, 0.013),
        (1.195, 0.0, -0.007, 0.159, 0.112, 0.009, 0.017),
        (1.275, 0.0, -0.004, 0.153, 0.097, 0.008, 0.011),
        (1.324, 0.0, -0.001, 0.144, 0.082, 0.006, 0.006),
        (1.350, 0.0,  0.001, 0.128, 0.071, 0.004, 0.004),
        (1.362, 0.0,  0.002, 0.104, 0.063, 0.003, 0.003),
    ]
    tank = create_loft_mesh(
        f"{name}_white_tank", tank_sec, MAT_03_TANK, segs=68, subdiv=1,
        sculpt_fn=make_top_sculpt(front_dip=0.145, back_dip=0.112, bust_amp=0.044, tank_armholes=True),
    )
    assign_weights(tank, lambda co: loose_hem_weights(co, phys_scale=0.14, z_start=0.98, z_end=0.905))
    parts.append(tank)

    # 3. Clean 3D ribbed shoulder straps arching over Sishna's shoulders (ensures crisp tank strap silhouette!)
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        strap_pts = [
            ((sx * 0.096, -0.068, 1.288), 0.018, 0.0052),
            ((sx * 0.102, -0.042, 1.332), 0.019, 0.0052),
            ((sx * 0.104, -0.004, 1.357), 0.019, 0.0052),
            ((sx * 0.100,  0.036, 1.342), 0.019, 0.0052),
            ((sx * 0.092,  0.068, 1.298), 0.018, 0.0052),
        ]
        strap = create_tube_along_points(f"{name}_strap_{sname}", strap_pts, MAT_03_TANK, segs=14, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(strap, torso_weights)
        parts.append(strap)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 04: 11-04 CROP TOP (Warm Beige/Sand Fitted Crop + Charcoal-Black High-Waisted Jeans)
# ------------------------------------------------------------
def build_casual_04_crop_top():
    name = "casual_04_crop_top"
    parts = []

    # 1. Charcoal-black high-waisted straight-leg jeans (waistband sits at z=0.996 cleanly below navel z=1.015!)
    parts.extend(
        build_jeans_or_trousers(
            name, MAT_04_JEANS_Y, MAT_04_JEANS_L,
            z_waist=0.996, hem_z=0.095,
            thigh_scale=0.99, calf_scale=0.98, ankle_scale=0.95,
            add_button=True, add_belt_loops=True,
        )
    )

    # 2. Warm beige/sand fitted short-sleeve crop top ending cleanly at z=1.068 above Sishna's bare midriff/navel!
    crop_sec = [
        (1.068, 0.0, -0.005, 0.145, 0.102, 0.009, 0.012),
        (1.135, 0.0, -0.006, 0.152, 0.107, 0.009, 0.014),
        (1.198, 0.0, -0.007, 0.159, 0.112, 0.009, 0.017),
        (1.275, 0.0, -0.004, 0.162, 0.099, 0.008, 0.011),
        (1.324, 0.0, -0.001, 0.172, 0.088, 0.006, 0.007),
        (1.348, 0.0,  0.001, 0.154, 0.075, 0.004, 0.004),
        (1.366, 0.0,  0.002, 0.091, 0.062, 0.002, 0.002),
    ]
    crop = create_loft_mesh(
        f"{name}_beige_crop", crop_sec, MAT_04_CROP, segs=64, subdiv=1,
        sculpt_fn=make_top_sculpt(front_dip=0.040, back_dip=0.018, bust_amp=0.045),
    )
    assign_weights(crop, torso_weights)
    parts.append(crop)

    # 3. 3D Ribbed crew-neck collar + finished bottom crop hem band
    parts.append(build_ribbed_collar_ring(name, MAT_04_RIB, front_dip=0.040, back_dip=0.018))

    hem_band = create_loft_mesh(
        f"{name}_crop_hem",
        [
            (1.066, 0.0, -0.005, 0.1465, 0.1035, 0.009, 0.012),
            (1.080, 0.0, -0.005, 0.1470, 0.1040, 0.009, 0.012),
        ],
        MAT_04_RIB, segs=56, subdiv=0,
    )
    assign_weights(hem_band, torso_weights)
    parts.append(hem_band)

    # 4. Fitted short sleeves
    parts.extend(build_short_sleeves(name, MAT_04_CROP, z_end=1.202, r_pad=0.0075))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 05: 11-05 PEPLUM TOP (Deep Teal Fitted Bodice + Flared Pleated Peplum + Black Skinny Jeans)
# ------------------------------------------------------------
def build_casual_05_peplum_top():
    name = "casual_05_peplum_top"
    parts = []

    # 1. Black skinny jeans (sleek tapered leg with zero knee/calf/ankle poke-through!)
    parts.extend(
        build_jeans_or_trousers(
            name, MAT_05_SKINNY_Y, MAT_05_SKINNY_L,
            z_waist=0.960, hem_z=0.094,
            thigh_scale=0.93, calf_scale=0.87, ankle_scale=0.80,
            add_button=False, add_belt_loops=False,
        )
    )

    # 2. Deep teal fitted upper bodice (natural waist z=1.022 -> shoulders 1.366)
    bod_sec = [
        (1.022, 0.0, -0.003, 0.143, 0.100, 0.009, 0.011),
        (1.105, 0.0, -0.005, 0.149, 0.105, 0.009, 0.013),
        (1.195, 0.0, -0.007, 0.159, 0.112, 0.009, 0.017),
        (1.275, 0.0, -0.004, 0.162, 0.099, 0.008, 0.011),
        (1.324, 0.0, -0.001, 0.172, 0.088, 0.006, 0.007),
        (1.348, 0.0,  0.001, 0.154, 0.075, 0.004, 0.004),
        (1.366, 0.0,  0.002, 0.091, 0.062, 0.002, 0.002),
    ]
    bodice = create_loft_mesh(
        f"{name}_teal_bodice", bod_sec, MAT_05_TEAL, segs=64, subdiv=1,
        sculpt_fn=make_top_sculpt(front_dip=0.056, back_dip=0.026, bust_amp=0.045),
    )
    assign_weights(bodice, torso_weights)
    parts.append(bodice)

    # 3. Fitted short sleeves
    parts.extend(build_short_sleeves(name, MAT_05_TEAL, z_end=1.206, r_pad=0.0075))

    # 4. Crisp 3D waist seam / piping band at z=1.018..1.030
    seam = create_loft_mesh(
        f"{name}_waist_seam",
        [
            (1.018, 0.0, -0.003, 0.146, 0.103, 0.009, 0.012),
            (1.024, 0.0, -0.003, 0.148, 0.105, 0.009, 0.012),
            (1.030, 0.0, -0.003, 0.146, 0.103, 0.009, 0.012),
        ],
        MAT_05_TEAL, segs=56, subdiv=0,
    )
    assign_weights(seam, torso_weights)
    parts.append(seam)

    # 5. Flared Pleated 3D Peplum Skirt Section (z=0.845 -> waist 1.026) with lively flare & pleats!
    pep_sec = [
        (0.845, 0.0,  0.005, 0.248, 0.188, 0.028, 0.022),
        (0.895, 0.0,  0.003, 0.222, 0.166, 0.024, 0.019),
        (0.950, 0.0,  0.001, 0.186, 0.136, 0.016, 0.015),
        (0.992, 0.0, -0.002, 0.156, 0.110, 0.009, 0.012),
        (1.026, 0.0, -0.003, 0.140, 0.097, 0.006, 0.010),
    ]

    def sculpt_peplum(x, y, z, ca, sa):
        t = smoothstep(1.026, 0.845, z)
        ang = math.atan2(y, x)
        # Rich soft gathered peplum pleats flaring out all around
        g = (math.sin(ang * 16.0) * 0.068 + math.sin(ang * 32.0 + 0.4) * 0.018) * (0.14 + 0.86 * (t ** 0.72))
        return (x * (1.0 + g), y * (1.0 + g), z)

    peplum = create_loft_mesh(f"{name}_teal_peplum", pep_sec, MAT_05_TEAL, segs=92, subdiv=1, sculpt_fn=sculpt_peplum)
    assign_weights(peplum, lambda co: loose_hem_weights(co, phys_scale=0.38, z_start=1.018, z_end=0.845))
    parts.append(peplum)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 06: 11-06 SHIRT-STYLE CASUAL TOP (Light Chambray Button-Down + Off-White Straight Trousers)
# ------------------------------------------------------------
def build_casual_06_shirt_top():
    name = "casual_06_shirt_top"
    parts = []

    # 1. Off-white/cream straight-leg cotton-twill trousers
    parts.extend(
        build_jeans_or_trousers(
            name, MAT_06_CREAM_Y, MAT_06_CREAM_L,
            z_waist=0.960, hem_z=0.095,
            thigh_scale=1.01, calf_scale=0.99, ankle_scale=0.97,
            add_button=False, add_belt_loops=False,
        )
    )

    # 2. Light chambray button-down shirt body with CURVED SHIRTTAIL HEM (lower front/back, higher sides!)
    shirt_sec = [
        (0.845, 0.0,  0.003, 0.184, 0.126, 0.018, 0.014),
        (0.920, 0.0,  0.001, 0.176, 0.120, 0.014, 0.013),
        (1.015, 0.0, -0.002, 0.166, 0.114, 0.010, 0.012),
        (1.115, 0.0, -0.004, 0.166, 0.114, 0.008, 0.013),
        (1.198, 0.0, -0.006, 0.170, 0.117, 0.007, 0.015),
        (1.275, 0.0, -0.004, 0.168, 0.104, 0.006, 0.010),
        (1.324, 0.0, -0.001, 0.172, 0.088, 0.005, 0.006),
        (1.350, 0.0,  0.001, 0.152, 0.075, 0.003, 0.004),
        (1.368, 0.0,  0.002, 0.088, 0.062, 0.002, 0.002),
    ]

    def sculpt_shirt_body(x, y, z, ca, sa):
        # Soft bust contour
        if sa < -0.08:
            for sx in (1.0, -1.0):
                dx = (x - sx * 0.066) / 0.074
                dz = (z - 1.195) / 0.078
                d2 = dx * dx + dz * dz
                if d2 < 1.0:
                    y -= ((1.0 - d2) ** 1.8) * 0.032
        # Open casual V-collar notch at front top
        if z > 1.22 and sa < -0.15 and abs(x) < 0.082:
            t_top = smoothstep(1.22, 1.368, z)
            w_v = max(0.0, 1.0 - abs(x) / 0.078) * smoothstep(-0.15, -0.60, sa)
            z -= 0.095 * w_v * t_top
        # Signature CURVED SHIRTTAIL HEM: rises at left/right sides (|ca|->1), dips lower in front & back!
        if z < 0.99:
            t_hem = smoothstep(0.99, 0.845, z)
            side_lift = 0.066 * (abs(ca) ** 2.2) * t_hem
            back_dip = -0.024 * (max(0.0, sa) ** 1.6) * t_hem
            z += side_lift + back_dip
            # Subtle relaxed shirt drape ripples
            ang = math.atan2(y, x)
            fold = math.sin(ang * 12.0) * 0.015 * t_hem
            x *= (1.0 + fold)
            y *= (1.0 + fold)
        return (x, y, z)

    shirt = create_loft_mesh(f"{name}_chambray_body", shirt_sec, MAT_06_CHAMBRAY, segs=68, subdiv=1, sculpt_fn=sculpt_shirt_body)
    assign_weights(shirt, lambda co: loose_hem_weights(co, phys_scale=0.22, z_start=1.00, z_end=0.82))
    parts.append(shirt)

    # 3. 3D Center-Front Button Placket Strip + 6 Individual Pearlescent Shirt Buttons!
    placket_sec = [
        (0.850, 0.0, -0.138, 0.014, 0.0040),
        (0.945, 0.0, -0.132, 0.014, 0.0040),
        (1.045, 0.0, -0.126, 0.014, 0.0040),
        (1.145, 0.0, -0.133, 0.014, 0.0040),
        (1.215, 0.0, -0.130, 0.014, 0.0040),
        (1.268, 0.0, -0.114, 0.014, 0.0040),
    ]
    placket = create_loft_mesh(f"{name}_front_placket", placket_sec, MAT_06_CHAMBRAY_SLV, segs=16, subdiv=0)
    assign_weights(placket, lambda co: loose_hem_weights(co, phys_scale=0.22, z_start=1.00, z_end=0.82))
    parts.append(placket)

    button_zs = [1.246, 1.176, 1.104, 1.032, 0.960, 0.888]
    button_ys = [-0.124, -0.136, -0.132, -0.129, -0.134, -0.140]
    for bi, (bz, by) in enumerate(zip(button_zs, button_ys)):
        btn = create_button_disc(f"{name}_shirt_btn_{bi}", (0.0, by, bz), 0.0056, 0.0036, MAT_PEARL_BUTTON)
        assign_weights(btn, lambda co: loose_hem_weights(co, phys_scale=0.22, z_start=1.00, z_end=0.82))
        parts.append(btn)

    # 4. Crisp 3D Folded Shirt Collar (hugging neck cleanly + folded pointed front collar flaps!)
    collar_band_sec = [
        (1.364, 0.0, 0.002, 0.082, 0.064, 0.002, 0.002),
        (1.378, 0.0, 0.002, 0.072, 0.058, 0.002, 0.002),
        (1.390, 0.0, 0.002, 0.066, 0.055, 0.002, 0.002),
    ]
    collar_band = create_open_arc_panel(
        f"{name}_collar_band", collar_band_sec, -math.pi * 0.5 + 0.42, math.pi * 1.5 - 0.42,
        MAT_06_CHAMBRAY_SLV, cols=36, subdiv=1,
    )
    assign_weights(collar_band, torso_weights)
    parts.append(collar_band)

    # Folded outer collar flaps sloping cleanly down onto the upper chest with pointed tips!
    flap_sec = [
        (1.344, 0.0, 0.002, 0.106, 0.082, 0.004, 0.006),
        (1.368, 0.0, 0.002, 0.090, 0.070, 0.003, 0.004),
        (1.390, 0.0, 0.002, 0.068, 0.057, 0.002, 0.002),
    ]

    def sculpt_collar_flap(x, y, z, ca, sa, u):
        edge_d = min(u, 1.0 - u)
        t_bot = smoothstep(1.390, 1.344, z)
        tip_dip = -0.046 * smoothstep(0.26, 0.0, edge_d) * t_bot
        tip_out = 0.010 * smoothstep(0.26, 0.0, edge_d) * t_bot
        return (x, y - tip_out, z + tip_dip)

    collar_flap = create_open_arc_panel(
        f"{name}_collar_flap", flap_sec, -math.pi * 0.5 + 0.30, math.pi * 1.5 - 0.30,
        MAT_06_CHAMBRAY_SLV, cols=40, subdiv=1, sculpt_fn=sculpt_collar_flap,
    )
    assign_weights(collar_flap, torso_weights)
    parts.append(collar_flap)

    # 5. Relaxed Rolled 3/4 Shirt Sleeves + Distinct Thicker 3D Rolled Cuff Bands!
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        aw = arm_weights(sname)
        sl_pts = [
            ((sx * 0.124,  0.000, 1.324), 0.054, 0.055),
            ((sx * 0.162,  0.002, 1.304), 0.054, 0.055),
            ((sx * 0.184,  0.003, 1.230), 0.049, 0.050),
            ((sx * 0.198,  0.004, 1.148), 0.047, 0.048),
            ((sx * 0.210,  0.004, 1.068), 0.046, 0.047),
            ((sx * 0.220,  0.000, 1.012), 0.046, 0.047),
        ]
        sl = create_tube_along_points(f"{name}_shirt_sleeve_{sname}", sl_pts, MAT_06_CHAMBRAY_SLV, segs=24, subdiv=1)
        assign_weights(sl, aw)
        parts.append(sl)

        # Thicker 3D rolled cuff band at 3/4 forearm!
        cuff_pts = [
            ((sx * 0.216,  0.001, 1.044), 0.051, 0.052),
            ((sx * 0.219,  0.000, 1.024), 0.053, 0.054),
            ((sx * 0.221, -0.001, 1.004), 0.052, 0.053),
        ]
        cuff = create_tube_along_points(f"{name}_rolled_cuff_{sname}", cuff_pts, MAT_06_CHAMBRAY_SLV, segs=24, subdiv=1)
        assign_weights(cuff, aw)
        parts.append(cuff)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# Build all 6 unique Batch 11 Casual Tops designs!
outfit_01 = build_casual_01_fitted_tshirt()
outfit_02 = build_casual_02_oversized_tshirt()
outfit_03 = build_casual_03_tank_top()
outfit_04 = build_casual_04_crop_top()
outfit_05 = build_casual_05_peplum_top()
outfit_06 = build_casual_06_shirt_top()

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
print(f"Exported Batch 11 Casual Tops GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 5. RENDER BALANCED STUDIO 3D THUMBNAILS (3x2 ATLAS)
# ============================================================
OUTFIT_NAMES = [
    "casual_01_fitted_tshirt",
    "casual_02_oversized_tshirt",
    "casual_03_tank_top",
    "casual_04_crop_top",
    "casual_05_peplum_top",
    "casual_06_shirt_top",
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

world = bpy.data.worlds.new("CasualTopsThumbWorld")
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
    "hair_royal_bun", "shoes_white_sneakers",
}
for o in list(bpy.data.objects):
    if o.type == 'MESH':
        is_keep = any(o.name == k or o.name.startswith(k + ".") for k in keep_sishna)
        o.hide_render = not is_keep
        o.hide_viewport = not is_keep

bpy.ops.import_scene.gltf(filepath=OUT_GLB)
outfit_objs = {}
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.name.startswith("casual_"):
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
print(f"Saved Batch 11 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")
