"""
Build Batch 13 — Shirts & Outerwear (6 unique, wearable, fully rigged 3D outfits)
into assets/models/clothing/batch13_shirts_outerwear.glb, using Sishna's exact 33-bone
SishnaRig armature and anatomical body measurements with guaranteed positive clearance,
1:1 leg/torso/arm skinning, distinct 3D garment construction, and tailored cloth physics.

Six Unique Designs (matching Batch 13 reference collage):
1. 13-01 Classic Fitted Shirt (shirts_01_classic_fitted):
   Crisp white tailored cotton-poplin button-down shirt with pointed fold-over collar,
   raised front button placket with pearlescent buttons, back shoulder yoke seam,
   long fitted sleeves with buttoned wrist cuffs, and curved hip-length hem, paired
   with dark indigo skinny jeans.
2. 13-02 Oversized Button-Down Shirt (shirts_02_oversized_striped):
   Light sky-blue & white vertical pinstripe oversized button-down shirt with dropped
   shoulders, relaxed boxy drape, pointed collar, front button placket, rolled/cuffed
   3/4 sleeves, and long curved shirttail hem, paired with light-wash wide-leg jeans.
3. 13-03 Cropped Shirt (shirts_03_cropped_utility):
   Olive-green cropped utility twill button-down shirt with pointed collar, front
   button placket with matte horn buttons, twin 3D chest flap pockets with buttons,
   cropped straight hem band above bare midriff, and buttoned long sleeves, paired
   with washed charcoal-black high-waisted wide-leg cargo pants with 3D side cargo pockets.
4. 13-04 Denim Jacket (shirts_04_denim_jacket):
   Medium-wash blue trucker denim jacket worn open over a crisp white fitted inner top,
   featuring pointed collar, separate left/right front opening panels, twin 3D chest flap
   pockets, vertical trucker seams, metal shank buttons, structured waistband hem, and
   buttoned denim cuffs, paired with charcoal-black skinny jeans.
5. 13-05 Long Cardigan (shirts_05_long_cardigan):
   Warm beige/oatmeal chunky vertical ribbed-knit long open-front duster cardigan reaching
   mid-calf with ribbed front placket bands, side hem slits, twin 3D hip patch pockets,
   and long ribbed-cuff sleeves, layered over a black scoop-neck inner top and black leggings.
6. 13-06 Hoodie / Sweatshirt (shirts_06_hoodie):
   Dusty rose/blush-pink soft cotton-fleece pullover hoodie with sculpted 3D back-draped
   hood, silver eyelets and crisp white hanging drawstrings, 3D front kangaroo pouch pocket,
   ribbed waistband hem, and ribbed wrist cuffs, paired with matte-black fitted leggings.

Also renders a 3x2 studio thumbnail atlas of Sishna wearing each of the 6 actual 3D outfits
to assets/ui/shirts_outerwear_batch13_thumbs.png.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch13_shirts_tex"
TMP_THUMBS = "/tmp/batch13_shirts_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch13_shirts_outerwear.glb"
OUT_ATLAS = "/workspace/assets/ui/shirts_outerwear_batch13_thumbs.png"
SISHNA_GLB = "/workspace/assets/models/sishna.glb"

os.makedirs(TMP_TEX, exist_ok=True)
os.makedirs(TMP_THUMBS, exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(OUT_ATLAS), exist_ok=True)


# ============================================================
# 0. PROCEDURAL PBR TEXTILE MAPS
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


def make_textile_weave(h, w, kind="poplin", seed=13001):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    if kind == "poplin":
        # Crisp fine plain-weave shirt poplin
        warp = np.sin(xx * 4.2) * 0.5 + 0.5
        weft = np.sin(yy * 4.2) * 0.5 + 0.5
        fine = value_noise_2d(h, w, 190, 190, seed=seed)
        return np.clip(warp * 0.28 + weft * 0.28 + fine * 0.44, 0.0, 1.0)
    elif kind == "twill":
        # Crisp diagonal utility cotton twill
        diag = np.sin((xx * 1.15 + yy * 1.05) * 2.8) * 0.5 + 0.5
        slub = value_noise_2d(h, w, 140, 140, seed=seed)
        return np.clip(diag * 0.55 + slub * 0.45, 0.0, 1.0)
    elif kind == "denim":
        twill = np.sin((xx + yy * 1.15) * 2.4) * 0.5 + 0.5
        slub_h = value_noise_2d(h, w, 180, 20, seed=seed)
        slub_v = value_noise_2d(h, w, 24, 180, seed=seed + 1)
        grain = value_noise_2d(h, w, 96, 96, seed=seed + 2)
        return np.clip(twill * 0.44 + slub_h * 0.24 + slub_v * 0.18 + grain * 0.14, 0.0, 1.0)
    elif kind == "chunky_rib":
        # Warm chunky vertical ribbed knit for the long beige cardigan!
        ribs = np.sin(xx / w * math.pi * 2.0 * 44.0) * 0.5 + 0.5
        purl = np.sin(yy / h * math.pi * 2.0 * 110.0) * 0.5 + 0.5
        wool = value_noise_2d(h, w, 160, 160, seed=seed)
        return np.clip(ribs * 0.62 + purl * 0.18 + wool * 0.20, 0.0, 1.0)
    elif kind == "fine_rib":
        # Ribbed cuff/hem trim for hoodie
        ribs = np.sin(xx / w * math.pi * 2.0 * 64.0) * 0.5 + 0.5
        grain = value_noise_2d(h, w, 140, 140, seed=seed)
        return np.clip(ribs * 0.68 + grain * 0.32, 0.0, 1.0)
    elif kind == "fleece":
        # Soft brushed cotton sweatshirt fleece
        soft = value_noise_2d(h, w, 120, 120, seed=seed)
        micro = value_noise_2d(h, w, 240, 240, seed=seed + 1)
        return np.clip(soft * 0.55 + micro * 0.45, 0.0, 1.0)
    else:  # jersey / matte legging
        fine = value_noise_2d(h, w, 190, 190, seed=seed)
        wales = np.sin(xx * 3.4) * 0.5 + 0.5
        return np.clip(fine * 0.58 + wales * 0.42, 0.0, 1.0)


def save_pbr_maps(key, img, detail_mask_img, weave, rough_base=0.72, detail_rough=0.62, normal_strength=1.18, tex_size=512):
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

    rough = np.clip(rough_base * (1.0 - d_arr * 0.30) + detail_rough * (d_arr * 0.30) + (0.5 - w_arr) * 0.07, 0.28, 0.96)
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


def make_solid_fabric_tex(
    key,
    base_rgb,
    weave_kind="poplin",
    rough_base=0.72,
    seed=13101,
    size=512,
    normal_strength=1.18,
    weave_amp=12.0,
    add_hem_stitch=True,
    add_yoke_stitch=False,
):
    W, H = size, size
    weave = make_textile_weave(H, W, kind=weave_kind, seed=seed)
    soft_var = value_noise_2d(H, W, 12, 12, seed=seed + 3) - 0.5

    r = base_rgb[0] + (weave - 0.5) * weave_amp + soft_var * 6.0
    g = base_rgb[1] + (weave - 0.5) * weave_amp + soft_var * 6.0
    b = base_rgb[2] + (weave - 0.5) * weave_amp + soft_var * 5.5
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    stitch_col = (
        max(0, int(base_rgb[0] * 0.78)),
        max(0, int(base_rgb[1] * 0.78)),
        max(0, int(base_rgb[2] * 0.78)),
        175,
    )
    if add_hem_stitch:
        draw_dashed_stitch(d, ed, [(0, H - 12), (W, H - 12)], stitch_col, dash=5, gap=4, width=2)
    if add_yoke_stitch:
        y_yoke = int(H * 0.22)
        draw_dashed_stitch(d, ed, [(0, y_yoke), (W, y_yoke)], stitch_col, dash=5, gap=4, width=2)

    return save_pbr_maps(key, img, emb, weave, rough_base=rough_base, detail_rough=max(0.32, rough_base - 0.06), normal_strength=normal_strength, tex_size=size)


def make_striped_shirt_tex(key, blue_rgb=(156, 190, 232), white_rgb=(246, 248, 252), num_stripes=38, seed=13201, size=512):
    """Crisp light-blue & white vertical pinstripe cotton poplin for 13-02 Oversized Button-Down Shirt."""
    W, H = size, size
    weave = make_textile_weave(H, W, kind="poplin", seed=seed)
    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 3) - 0.5
    xx = np.linspace(0.0, float(num_stripes), W, dtype=np.float32)[None, :]
    phase = np.mod(xx, 1.0)
    # Crisp 55% sky-blue / 45% pure white vertical pinstripe with soft anti-aliased transition
    mask = np.clip((phase - 0.44) / 0.04, 0.0, 1.0) * (1.0 - np.clip((phase - 0.96) / 0.04, 0.0, 1.0))

    r = white_rgb[0] * (1.0 - mask) + blue_rgb[0] * mask + (weave - 0.5) * 9.0 + soft_var * 5.0
    g = white_rgb[1] * (1.0 - mask) + blue_rgb[1] * mask + (weave - 0.5) * 9.0 + soft_var * 5.0
    b = white_rgb[2] * (1.0 - mask) + blue_rgb[2] * mask + (weave - 0.5) * 9.0 + soft_var * 5.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)
    draw_dashed_stitch(d, ed, [(0, H - 10), (W, H - 10)], (132, 162, 198, 175), dash=5, gap=4, width=2)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.69, detail_rough=0.62, normal_strength=1.10, tex_size=size)


def make_denim_tex(key, base_rgb, stitch_rgb=(204, 154, 82), fade_strength=1.0, rough_base=0.81, seed=13301, size=512, mode="yoke"):
    W, H = size, size
    weave = make_textile_weave(H, W, kind="denim", seed=seed)
    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 3) - 0.5
    yy = np.linspace(0.0, 1.0, H, dtype=np.float32)[:, None]

    fade = np.exp(-((yy - 0.45) / 0.34) ** 2) * 16.0 * fade_strength
    r = base_rgb[0] + (weave - 0.5) * 16.0 + soft_var * 8.0 + fade
    g = base_rgb[1] + (weave - 0.5) * 16.0 + soft_var * 8.0 + fade
    b = base_rgb[2] + (weave - 0.5) * 18.0 + soft_var * 8.0 + fade * 1.06
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    sc = (*stitch_rgb, 215)
    dk = (max(0, base_rgb[0] - 28), max(0, base_rgb[1] - 28), max(0, base_rgb[2] - 28), 165)

    if mode == "yoke":
        d.rectangle([0, 0, W, 42], fill=(max(0, base_rgb[0] - 8), max(0, base_rgb[1] - 8), max(0, base_rgb[2] - 8), 52))
        draw_dashed_stitch(d, ed, [(0, 8), (W, 8)], sc, dash=6, gap=4, width=2)
        draw_dashed_stitch(d, ed, [(0, 42), (W, 42)], sc, dash=6, gap=4, width=2)
        cx = W // 2
        d.line([(cx, 42), (cx, int(H * 0.72))], fill=dk, width=3)
        draw_dashed_stitch(d, ed, [(cx + 22, 42), (cx + 22, int(H * 0.62)), (cx, int(H * 0.70))], sc, dash=6, gap=4, width=2)
        for sx in (-1, 1):
            px0 = cx + sx * int(W * 0.14)
            px1 = cx + sx * int(W * 0.25)
            draw_dashed_stitch(d, ed, [(px0, 44), (px0 + sx * 18, int(H * 0.30)), (px1, int(H * 0.42))], sc, dash=5, gap=4, width=2)
        for bx0, bx1 in ((int(W * 0.04), int(W * 0.20)), (int(W * 0.80), int(W * 0.96))):
            by0, by1 = int(H * 0.26), int(H * 0.72)
            bm = (bx0 + bx1) // 2
            pts = [(bx0, by0), (bx1, by0), (bx1, by1 - 24), (bm, by1), (bx0, by1 - 24), (bx0, by0)]
            d.polygon(pts, fill=(*dk[:3], 40))
            draw_dashed_stitch(d, ed, pts, sc, dash=6, gap=4, width=2)
            draw_dashed_stitch(d, ed, [(bx0 + 6, by0 + 48), (bm, by0 + 66), (bx1 - 6, by0 + 48)], sc, dash=5, gap=4, width=2)
    elif mode == "jacket":
        # Trucker denim jacket twin-needle ochre topstitching along yoke & vertical panel seams
        y_yoke = int(H * 0.24)
        draw_dashed_stitch(d, ed, [(0, y_yoke), (W, y_yoke)], sc, dash=6, gap=4, width=2)
        draw_dashed_stitch(d, ed, [(0, y_yoke + 6), (W, y_yoke + 6)], sc, dash=6, gap=4, width=2)
        for fx in (0.18, 0.34, 0.66, 0.82):
            sx = int(W * fx)
            d.line([(sx, y_yoke), (sx, H)], fill=dk, width=2)
            draw_dashed_stitch(d, ed, [(sx + 4, y_yoke), (sx + 4, H)], sc, dash=6, gap=4, width=2)
        draw_dashed_stitch(d, ed, [(0, H - 16), (W, H - 16)], sc, dash=6, gap=4, width=2)
    else:
        for sx in (W // 4, (3 * W) // 4):
            d.line([(sx, 0), (sx, H)], fill=dk, width=3)
            draw_dashed_stitch(d, ed, [(sx + 4, 0), (sx + 4, H)], sc, dash=6, gap=4, width=2)
        draw_dashed_stitch(d, ed, [(0, 14), (W, 14)], sc, dash=6, gap=4, width=2)

    return save_pbr_maps(key, img, emb, weave, rough_base=rough_base, detail_rough=rough_base - 0.05, normal_strength=1.28, tex_size=size)


# ============================================================
# GENERATE ALL BATCH 13 PBR TEXTURE SETS
# ============================================================
# 13-01 Classic Fitted Shirt (Crisp White Cotton Poplin + Dark Indigo Skinny Jeans)
TEX_01_WHITE_SHIRT = make_solid_fabric_tex("shirts13_01_white_poplin", (245, 246, 248), "poplin", rough_base=0.68, seed=13101, weave_amp=8.0, add_yoke_stitch=True)
TEX_01_DARK_JEANS_Y = make_denim_tex("shirts13_01_dark_jeans_y", (36, 52, 78), stitch_rgb=(176, 136, 76), fade_strength=0.85, rough_base=0.80, seed=13102, mode="yoke")
TEX_01_DARK_JEANS_L = make_denim_tex("shirts13_01_dark_jeans_l", (36, 52, 78), stitch_rgb=(176, 136, 76), fade_strength=0.95, rough_base=0.80, seed=13103, mode="leg")

# 13-02 Oversized Button-Down Shirt (Light Blue & White Vertical Pinstripe Poplin + Light-Wash Wide-Leg Jeans)
TEX_02_STRIPED_BODY = make_striped_shirt_tex("shirts13_02_striped_body", blue_rgb=(150, 186, 232), white_rgb=(246, 248, 252), num_stripes=38, seed=13201)
TEX_02_STRIPED_SLV = make_striped_shirt_tex("shirts13_02_striped_slv", blue_rgb=(150, 186, 232), white_rgb=(246, 248, 252), num_stripes=18, seed=13202)
TEX_02_LIGHT_JEANS_Y = make_denim_tex("shirts13_02_light_jeans_y", (134, 166, 202), stitch_rgb=(198, 164, 108), fade_strength=1.10, rough_base=0.81, seed=13203, mode="yoke")
TEX_02_LIGHT_JEANS_L = make_denim_tex("shirts13_02_light_jeans_l", (134, 166, 202), stitch_rgb=(198, 164, 108), fade_strength=1.20, rough_base=0.81, seed=13204, mode="leg")

# 13-03 Cropped Utility Shirt (Olive Green Cotton Twill + Washed Charcoal Wide-Leg Cargo Pants)
TEX_03_OLIVE_TWILL = make_solid_fabric_tex("shirts13_03_olive_twill", (94, 102, 72), "twill", rough_base=0.78, seed=13301, normal_strength=1.26, weave_amp=14.0, add_yoke_stitch=True)
TEX_03_CARGO_Y = make_denim_tex("shirts13_03_cargo_y", (42, 44, 48), stitch_rgb=(74, 76, 82), fade_strength=0.45, rough_base=0.83, seed=13302, mode="yoke")
TEX_03_CARGO_L = make_denim_tex("shirts13_03_cargo_l", (42, 44, 48), stitch_rgb=(74, 76, 82), fade_strength=0.50, rough_base=0.83, seed=13303, mode="leg")

# 13-04 Denim Jacket (Medium-Wash Blue Trucker Denim + White Inner Top + Black Skinny Jeans)
TEX_04_DENIM_JKT = make_denim_tex("shirts13_04_denim_jkt", (80, 112, 152), stitch_rgb=(208, 158, 86), fade_strength=1.15, rough_base=0.82, seed=13401, mode="jacket")
TEX_04_DENIM_SLV = make_denim_tex("shirts13_04_denim_slv", (80, 112, 152), stitch_rgb=(208, 158, 86), fade_strength=1.05, rough_base=0.82, seed=13402, mode="leg")
TEX_04_WHITE_INNER = make_solid_fabric_tex("shirts13_04_white_inner", (245, 245, 247), "jersey", rough_base=0.76, seed=13403, weave_amp=8.0, add_hem_stitch=False)
TEX_04_BLACK_JEANS_Y = make_denim_tex("shirts13_04_black_jeans_y", (30, 32, 36), stitch_rgb=(56, 58, 64), fade_strength=0.42, rough_base=0.81, seed=13404, mode="yoke")
TEX_04_BLACK_JEANS_L = make_denim_tex("shirts13_04_black_jeans_l", (30, 32, 36), stitch_rgb=(56, 58, 64), fade_strength=0.45, rough_base=0.81, seed=13405, mode="leg")

# 13-05 Long Cardigan (Warm Beige/Oatmeal Chunky Ribbed Knit + Black Inner Top & Leggings)
TEX_05_CARDI_KNIT = make_solid_fabric_tex("shirts13_05_beige_ribknit", (214, 194, 170), "chunky_rib", rough_base=0.86, seed=13501, normal_strength=1.65, weave_amp=22.0, add_hem_stitch=False)
TEX_05_BLACK_KNIT = make_solid_fabric_tex("shirts13_05_black_knit", (22, 23, 27), "jersey", rough_base=0.80, seed=13502, normal_strength=0.90, weave_amp=7.0, add_hem_stitch=False)

# 13-06 Hoodie / Sweatshirt (Dusty Rose Soft Cotton Fleece + Ribbed Cuffs/Hem + Black Leggings)
TEX_06_HOODIE_FLEECE = make_solid_fabric_tex("shirts13_06_rose_fleece", (212, 160, 166), "fleece", rough_base=0.84, seed=13601, normal_strength=1.18, weave_amp=13.0, add_hem_stitch=False)
TEX_06_HOODIE_RIB = make_solid_fabric_tex("shirts13_06_rose_rib", (206, 154, 160), "fine_rib", rough_base=0.85, seed=13602, normal_strength=1.42, weave_amp=16.0, add_hem_stitch=False)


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
    sheen=0.22,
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


# Hardware / Trim Materials
MAT_PEARL_BTN = make_garment_mat("Mat_Shirts13_PearlButton", (0.94, 0.93, 0.90), roughness=0.28, metallic=0.08, sheen=0.26)
MAT_OLIVE_BTN = make_garment_mat("Mat_Shirts13_OliveButton", (0.20, 0.22, 0.16), roughness=0.40, metallic=0.10, sheen=0.14)
MAT_METAL_SHANK = make_garment_mat("Mat_Shirts13_MetalButton", (0.74, 0.68, 0.56), roughness=0.30, metallic=0.84, sheen=0.10)
MAT_SILVER_EYELET = make_garment_mat("Mat_Shirts13_SilverEyelet", (0.82, 0.84, 0.88), roughness=0.26, metallic=0.88, sheen=0.10)
MAT_WHITE_CORD = make_garment_mat("Mat_Shirts13_WhiteCord", (0.96, 0.96, 0.97), roughness=0.72, metallic=0.0, sheen=0.22)

# Garment Materials
MAT_01_SHIRT = make_garment_mat("Mat_Shirts13_01_WhitePoplin", roughness=0.68, sheen=0.24, tex_tuple=TEX_01_WHITE_SHIRT, uv_scale=(1.2, 1.0), normal_strength=0.46)
MAT_01_JEANS_Y = make_garment_mat("Mat_Shirts13_01_DarkDenimYoke", roughness=0.80, sheen=0.14, tex_tuple=TEX_01_DARK_JEANS_Y, uv_scale=(1.0, 1.0), normal_strength=0.54)
MAT_01_JEANS_L = make_garment_mat("Mat_Shirts13_01_DarkDenimLeg", roughness=0.80, sheen=0.14, tex_tuple=TEX_01_DARK_JEANS_L, uv_scale=(1.0, 1.8), normal_strength=0.54)

MAT_02_STRIPED = make_garment_mat("Mat_Shirts13_02_StripedPoplin", roughness=0.69, sheen=0.24, tex_tuple=TEX_02_STRIPED_BODY, uv_scale=(1.0, 1.0), normal_strength=0.44)
MAT_02_STRIPED_SLV = make_garment_mat("Mat_Shirts13_02_StripedSleeve", roughness=0.69, sheen=0.24, tex_tuple=TEX_02_STRIPED_SLV, uv_scale=(1.0, 1.0), normal_strength=0.44)
MAT_02_JEANS_Y = make_garment_mat("Mat_Shirts13_02_LightDenimYoke", roughness=0.81, sheen=0.14, tex_tuple=TEX_02_LIGHT_JEANS_Y, uv_scale=(1.0, 1.0), normal_strength=0.54)
MAT_02_JEANS_L = make_garment_mat("Mat_Shirts13_02_LightDenimLeg", roughness=0.81, sheen=0.14, tex_tuple=TEX_02_LIGHT_JEANS_L, uv_scale=(1.0, 1.8), normal_strength=0.54)

MAT_03_OLIVE = make_garment_mat("Mat_Shirts13_03_OliveTwill", roughness=0.78, sheen=0.18, tex_tuple=TEX_03_OLIVE_TWILL, uv_scale=(1.2, 1.0), normal_strength=0.58)
MAT_03_CARGO_Y = make_garment_mat("Mat_Shirts13_03_CargoYoke", roughness=0.83, sheen=0.12, tex_tuple=TEX_03_CARGO_Y, uv_scale=(1.0, 1.0), normal_strength=0.56)
MAT_03_CARGO_L = make_garment_mat("Mat_Shirts13_03_CargoLeg", roughness=0.83, sheen=0.12, tex_tuple=TEX_03_CARGO_L, uv_scale=(1.0, 1.8), normal_strength=0.56)

MAT_04_DENIM_JKT = make_garment_mat("Mat_Shirts13_04_DenimJacket", roughness=0.82, sheen=0.14, tex_tuple=TEX_04_DENIM_JKT, uv_scale=(1.0, 1.0), normal_strength=0.62)
MAT_04_DENIM_SLV = make_garment_mat("Mat_Shirts13_04_DenimSleeve", roughness=0.82, sheen=0.14, tex_tuple=TEX_04_DENIM_SLV, uv_scale=(1.0, 1.2), normal_strength=0.60)
MAT_04_WHITE_INNER = make_garment_mat("Mat_Shirts13_04_WhiteInner", roughness=0.76, sheen=0.22, tex_tuple=TEX_04_WHITE_INNER, uv_scale=(1.0, 1.0), normal_strength=0.38)
MAT_04_BLACK_JEANS_Y = make_garment_mat("Mat_Shirts13_04_BlackDenimYoke", roughness=0.81, sheen=0.10, tex_tuple=TEX_04_BLACK_JEANS_Y, uv_scale=(1.0, 1.0), normal_strength=0.52)
MAT_04_BLACK_JEANS_L = make_garment_mat("Mat_Shirts13_04_BlackDenimLeg", roughness=0.81, sheen=0.10, tex_tuple=TEX_04_BLACK_JEANS_L, uv_scale=(1.0, 1.8), normal_strength=0.52)

MAT_05_CARDI = make_garment_mat("Mat_Shirts13_05_BeigeRibKnit", roughness=0.86, sheen=0.24, tex_tuple=TEX_05_CARDI_KNIT, uv_scale=(1.2, 1.4), normal_strength=0.76)
MAT_05_CARDI_SLV = make_garment_mat("Mat_Shirts13_05_BeigeRibSleeve", roughness=0.86, sheen=0.24, tex_tuple=TEX_05_CARDI_KNIT, uv_scale=(0.6, 1.1), normal_strength=0.74)
MAT_05_BLACK_INNER = make_garment_mat("Mat_Shirts13_05_BlackInner", roughness=0.80, sheen=0.16, tex_tuple=TEX_05_BLACK_KNIT, uv_scale=(1.0, 1.4), normal_strength=0.38)

MAT_06_HOODIE = make_garment_mat("Mat_Shirts13_06_RoseFleece", roughness=0.84, sheen=0.26, tex_tuple=TEX_06_HOODIE_FLEECE, uv_scale=(1.2, 1.0), normal_strength=0.54)
MAT_06_HOODIE_RIB = make_garment_mat("Mat_Shirts13_06_RoseRib", roughness=0.85, sheen=0.24, tex_tuple=TEX_06_HOODIE_RIB, uv_scale=(1.4, 0.5), normal_strength=0.64)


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


def create_open_arc_panel(name, sections, ang_start, ang_end, mat, cols=48, subdiv=1, sculpt_fn=None):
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


def create_ribbon_sheet(name, rows_pts, mat, subdiv=1):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    n_rows = len(rows_pts)
    n_cols = len(rows_pts[0])
    grid = []
    for r in range(n_rows):
        row = []
        for c in range(n_cols):
            row.append(bm.verts.new(rows_pts[r][c]))
        grid.append(row)
    for r in range(n_rows - 1):
        v0 = r / max(1, n_rows - 1)
        v1 = (r + 1) / max(1, n_rows - 1)
        for c in range(n_cols - 1):
            u0 = c / max(1, n_cols - 1)
            u1 = (c + 1) / max(1, n_cols - 1)
            f = bm.faces.new((grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]))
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


def create_pocket_box(name, center, size_xyz, mat, rot_z=0.0, taper_bottom=0.0, bevel_w=0.003):
    """Creates a clean 3D stitched patch/cargo pocket or flap with smooth beveled edges."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    sx, sy, sz = size_xyz
    cz = math.cos(rot_z)
    sz_r = math.sin(rot_z)
    for v in bm.verts:
        lx = v.co.x * sx
        ly = v.co.y * sy
        lz = v.co.z * sz
        if taper_bottom > 0.0 and v.co.z < 0.0:
            lx *= (1.0 - taper_bottom)
        rx = lx * cz - ly * sz_r
        ry = lx * sz_r + ly * cz
        v.co.x = center[0] + rx
        v.co.y = center[1] + ry
        v.co.z = center[2] + lz
    if bevel_w > 0.0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel_w, segments=2, affect='EDGES', clamp_overlap=True)
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        f.smooth = True
        for lp in f.loops:
            co = lp.vert.co
            lp[uv_layer].uv = ((co.x - center[0]) / max(1e-4, sx) + 0.5, (co.z - center[2]) / max(1e-4, sz) + 0.5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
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


def trouser_leg_weights(side):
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


def loose_hem_weights(co, phys_scale=0.24, z_start=0.99, z_end=0.72):
    """Smoothly blends fitted upper torso with gentle hip/cloth physics on lower hems & cardigan panels."""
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


def bust_offset(x, z, sa, amp=0.040):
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


# ============================================================
# 3. SHARED ZERO-CLIPPING BOTTOMS, COLLARS & SLEEVES
# ============================================================
def build_bottoms(
    name,
    yoke_mat,
    leg_mat,
    z_waist=0.968,
    hem_z=0.095,
    thigh_scale=0.98,
    calf_scale=0.96,
    ankle_scale=0.94,
    add_button=True,
    add_belt_loops=True,
    add_cargo_pockets=False,
):
    parts = []
    hip_rx = 0.172 * (0.97 + 0.03 * max(1.0, thigh_scale))
    hip_ry = 0.112 * (0.97 + 0.03 * max(1.0, thigh_scale))
    yoke_sec = [
        (0.795, 0.0,  0.006, hip_rx * 0.92, hip_ry * 0.90, 0.028, 0.008),
        (0.848, 0.0,  0.005, hip_rx * 1.00, hip_ry * 1.00, 0.036, 0.009),
        (0.895, 0.0,  0.004, hip_rx * 1.01, hip_ry * 1.02, 0.034, 0.009),
        (0.942, 0.0,  0.000, 0.148,         0.098,         0.016, 0.008),
        (z_waist, 0.0, -0.004, 0.131,       0.090,         0.008, 0.008),
    ]
    yoke = create_loft_mesh(f"{name}_bottom_yoke", yoke_sec, yoke_mat, segs=48, subdiv=1)
    assign_weights(yoke, torso_leg_weights)
    parts.append(yoke)

    if add_button:
        btn = create_button_disc(f"{name}_waist_btn", (0.0, -0.100, z_waist - 0.012), 0.0072, 0.0045, MAT_METAL_SHANK)
        assign_weights(btn, torso_weights)
        parts.append(btn)

    if add_belt_loops:
        for li, ang_deg in enumerate((-62, -20, 20, 62, 180)):
            ang = math.radians(ang_deg - 90)
            ca, sa = math.cos(ang), math.sin(ang)
            lx = 0.137 * ca
            ly = -0.003 + 0.096 * sa
            lp_pts = [
                ((lx, ly, z_waist - 0.026), 0.0042, 0.0028),
                ((lx * 1.02, ly * 1.02, z_waist - 0.014), 0.0042, 0.0028),
                ((lx, ly, z_waist - 0.002), 0.0042, 0.0028),
            ]
            lp = create_tube_along_points(f"{name}_bloop_{li}", lp_pts, yoke_mat, segs=8, cap_start=True, cap_end=True, subdiv=0)
            assign_weights(lp, torso_weights)
            parts.append(lp)

    # Anatomical leg tube with guaranteed positive clearance; supports skinny -> wide-leg/cargo!
    th_pad = 0.011 + 0.036 * max(0.0, thigh_scale - 0.90)
    kn_pad = 0.011 + 0.056 * max(0.0, calf_scale - 0.85)
    cf_pad = 0.010 + 0.062 * max(0.0, calf_scale - 0.85)
    ak_pad = 0.009 + 0.088 * max(0.0, ankle_scale - 0.78)
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        # For wide-leg trousers/cargo, shift leg center slightly outward so inner thighs don't overlap!
        wide_x = 0.014 * max(0.0, ankle_scale - 1.0)
        pts = [
            ((sx * 0.088,              0.004, 0.885), 0.074 + th_pad * 0.75, 0.078 + th_pad * 0.85),
            ((sx * (0.088 + wide_x * 0.4), 0.002, 0.740), 0.064 + th_pad,        0.068 + th_pad),
            ((sx * (0.087 + wide_x * 0.7), -0.002, 0.585), 0.052 + th_pad,        0.056 + th_pad),
            ((sx * (0.086 + wide_x * 0.9), -0.004, 0.465), 0.044 + kn_pad,        0.048 + kn_pad),
            ((sx * (0.086 + wide_x * 1.0),  0.002, 0.410), 0.043 + kn_pad,        0.047 + kn_pad),
            ((sx * (0.086 + wide_x * 1.0),  0.010, 0.325), 0.047 + cf_pad,        0.052 + cf_pad),
            ((sx * (0.086 + wide_x * 1.0),  0.010, 0.200), 0.036 + cf_pad * 1.08, 0.040 + cf_pad * 1.08),
            ((sx * (0.086 + wide_x * 1.0),  0.010, hem_z), 0.028 + ak_pad,        0.032 + ak_pad),
        ]
        leg = create_tube_along_points(f"{name}_leg_{sname}", pts, leg_mat, segs=28, subdiv=1)
        assign_weights(leg, trouser_leg_weights(sname))
        parts.append(leg)

        if add_cargo_pockets:
            # 3D pleated side cargo pockets with overlapping top flaps on outer thighs!
            px = sx * (0.087 + wide_x * 0.6 + 0.052 + th_pad + 0.007)
            p_pouch = create_pocket_box(
                f"{name}_cargo_pouch_{sname}",
                (px, 0.002, 0.615),
                (0.018, 0.096, 0.132),
                leg_mat,
                bevel_w=0.0035,
            )
            assign_weights(p_pouch, trouser_leg_weights(sname))
            parts.append(p_pouch)

            p_flap = create_pocket_box(
                f"{name}_cargo_flap_{sname}",
                (px + sx * 0.003, 0.002, 0.672),
                (0.016, 0.100, 0.036),
                yoke_mat,
                bevel_w=0.0028,
            )
            assign_weights(p_flap, trouser_leg_weights(sname))
            parts.append(p_flap)

    return parts


def build_folded_shirt_collar(name, mat, collar_pad=0.0, flap_drop=0.056):
    """Crisp 3D structured collar stand + folded pointed front collar flaps."""
    parts = []
    collar_band_sec = [
        (1.360, 0.0, 0.002, 0.084 + collar_pad, 0.066 + collar_pad, 0.002, 0.002),
        (1.374, 0.0, 0.002, 0.073 + collar_pad, 0.059 + collar_pad, 0.002, 0.002),
        (1.386, 0.0, 0.002, 0.067 + collar_pad, 0.055 + collar_pad, 0.002, 0.002),
    ]
    collar_band = create_open_arc_panel(
        f"{name}_collar_band", collar_band_sec, -math.pi * 0.5 + 0.42, math.pi * 1.5 - 0.42,
        mat, cols=36, subdiv=1,
    )
    assign_weights(collar_band, torso_weights)
    parts.append(collar_band)

    flap_sec = [
        (1.334, 0.0, 0.002, 0.116 + collar_pad, 0.090 + collar_pad, 0.005, 0.009),
        (1.362, 0.0, 0.002, 0.095 + collar_pad, 0.074 + collar_pad, 0.003, 0.005),
        (1.386, 0.0, 0.002, 0.069 + collar_pad, 0.057 + collar_pad, 0.002, 0.002),
    ]

    def sculpt_collar_flap(x, y, z, ca, sa, u):
        edge_d = min(u, 1.0 - u)
        t_bot = smoothstep(1.386, 1.334, z)
        tip_dip = -flap_drop * smoothstep(0.28, 0.0, edge_d) * t_bot
        tip_out = 0.014 * smoothstep(0.28, 0.0, edge_d) * t_bot
        return (x, y - tip_out, z + tip_dip)

    collar_flap = create_open_arc_panel(
        f"{name}_collar_flap", flap_sec, -math.pi * 0.5 + 0.26, math.pi * 1.5 - 0.26,
        mat, cols=42, subdiv=1, sculpt_fn=sculpt_collar_flap,
    )
    assign_weights(collar_flap, torso_weights)
    parts.append(collar_flap)
    return parts


def build_long_sleeves(
    name,
    mat,
    cuff_mat=None,
    btn_mat=None,
    r_pad=0.008,
    cuff_pad=0.005,
    z_wrist=0.848,
    dropped_shoulder=False,
    slouch_elbow=False,
):
    """Full-length anatomical sleeves following Sishna's arm bones down to wrists with structured 3D cuffs."""
    parts = []
    c_mat = cuff_mat if cuff_mat is not None else mat
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        aw = arm_weights(sname)
        sh_x = 0.118 if not dropped_shoulder else 0.132
        sh_r = (0.042 + r_pad * 0.7) if not dropped_shoulder else (0.048 + r_pad * 0.7)
        el_r = (0.041 + r_pad) + (0.008 if slouch_elbow else 0.0)
        wr_r = 0.032 + r_pad * 0.72
        sl_pts = [
            ((sx * sh_x,  0.000, 1.318), sh_r,          sh_r),
            ((sx * 0.158, 0.002, 1.300), 0.048 + r_pad, 0.048 + r_pad),
            ((sx * 0.182, 0.003, 1.215), 0.045 + r_pad, 0.046 + r_pad),
            ((sx * 0.198, 0.004, 1.135), 0.042 + r_pad, 0.043 + r_pad),
            ((sx * 0.208, 0.004, 1.065), el_r,          el_r),
            ((sx * 0.222, -0.002, 0.975), 0.038 + r_pad * 0.9, 0.039 + r_pad * 0.9),
            ((sx * 0.236, -0.007, 0.902), 0.035 + r_pad * 0.8 + (0.006 if slouch_elbow else 0.0), 0.036 + r_pad * 0.8 + (0.006 if slouch_elbow else 0.0)),
            ((sx * 0.242, -0.010, z_wrist + 0.032), wr_r, wr_r),
        ]
        sl = create_tube_along_points(f"{name}_sleeve_{sname}", sl_pts, mat, segs=24, subdiv=1)
        assign_weights(sl, aw)
        parts.append(sl)

        # Structured 3D wrist cuff band
        cr = wr_r + cuff_pad
        cuff_pts = [
            ((sx * 0.240, -0.009, z_wrist + 0.044), cr * 0.98, cr * 0.98),
            ((sx * 0.242, -0.010, z_wrist + 0.022), cr,        cr),
            ((sx * 0.244, -0.011, z_wrist),         cr * 0.96, cr * 0.96),
        ]
        cuff = create_tube_along_points(f"{name}_cuff_{sname}", cuff_pts, c_mat, segs=24, subdiv=1)
        assign_weights(cuff, aw)
        parts.append(cuff)

        if btn_mat is not None:
            cbtn = create_button_disc(
                f"{name}_cuff_btn_{sname}",
                (sx * (0.242 + cr + 0.002), -0.010, z_wrist + 0.022),
                0.0044, 0.0032, btn_mat,
            )
            assign_weights(cbtn, aw)
            parts.append(cbtn)

    return parts


def build_inner_scoop_top(name, mat, z_bot=0.935, front_dip=0.068, back_dip=0.028):
    """Fitted sleeveless/tank inner top layered cleanly underneath open jackets & cardigans with zero clipping."""
    inner_sec = [
        (z_bot, 0.0,  0.000, 0.151, 0.104, 0.014, 0.010),
        (0.990, 0.0, -0.003, 0.141, 0.098, 0.009, 0.010),
        (1.095, 0.0, -0.005, 0.145, 0.101, 0.008, 0.012),
        (1.195, 0.0, -0.007, 0.155, 0.108, 0.008, 0.016),
        (1.275, 0.0, -0.004, 0.151, 0.095, 0.007, 0.010),
        (1.324, 0.0, -0.001, 0.144, 0.082, 0.005, 0.006),
        (1.350, 0.0,  0.001, 0.128, 0.070, 0.003, 0.004),
        (1.362, 0.0,  0.002, 0.102, 0.062, 0.002, 0.002),
    ]

    def sculpt_inner(x, y, z, ca, sa):
        y += bust_offset(x, z, sa, amp=0.042)
        if z > 1.21:
            t_top = smoothstep(1.21, 1.362, z)
            if sa > 0.14 and abs(x) < 0.092:
                w_b = smoothstep(0.092, 0.008, abs(x)) * smoothstep(0.14, 0.56, sa)
                z -= back_dip * w_b * t_top
            elif sa < -0.10 and abs(x) < 0.098:
                w_f = smoothstep(0.098, 0.008, abs(x)) * smoothstep(-0.10, -0.54, sa)
                z -= front_dip * w_f * t_top
        return (x, y, z)

    inner = create_loft_mesh(f"{name}_inner_top", inner_sec, mat, segs=60, subdiv=1, sculpt_fn=sculpt_inner)
    assign_weights(inner, torso_weights)
    return inner


# ============================================================
# 4. SIX UNIQUE BATCH 13 SHIRTS & OUTERWEAR DESIGNS
# ============================================================

# ------------------------------------------------------------
# DESIGN 01: 13-01 CLASSIC FITTED SHIRT (Crisp White Cotton Poplin + Dark Indigo Skinny Jeans)
# ------------------------------------------------------------
def build_shirts_01_classic_fitted():
    name = "shirts_01_classic_fitted"
    parts = []

    # 1. Dark indigo-blue skinny jeans
    parts.extend(
        build_bottoms(
            name, MAT_01_JEANS_Y, MAT_01_JEANS_L,
            z_waist=0.962, hem_z=0.094,
            thigh_scale=0.93, calf_scale=0.87, ankle_scale=0.80,
            add_button=True, add_belt_loops=True,
        )
    )

    # 2. Tailored Crisp White Button-Down Shirt Torso (fitted waist, gentle curved hip hem)
    shirt_sec = [
        (0.878, 0.0,  0.003, 0.175, 0.120, 0.024, 0.013),
        (0.940, 0.0,  0.000, 0.160, 0.111, 0.015, 0.012),
        (1.015, 0.0, -0.003, 0.149, 0.104, 0.010, 0.011),
        (1.110, 0.0, -0.005, 0.153, 0.107, 0.009, 0.013),
        (1.198, 0.0, -0.007, 0.163, 0.114, 0.009, 0.016),
        (1.275, 0.0, -0.004, 0.165, 0.101, 0.008, 0.010),
        (1.324, 0.0, -0.001, 0.173, 0.088, 0.006, 0.006),
        (1.350, 0.0,  0.001, 0.152, 0.075, 0.004, 0.004),
        (1.368, 0.0,  0.002, 0.088, 0.062, 0.002, 0.002),
    ]

    def sculpt_fitted_shirt(x, y, z, ca, sa):
        y += bust_offset(x, z, sa, amp=0.042)
        # Open top-button V-collar notch
        if z > 1.23 and sa < -0.15 and abs(x) < 0.080:
            t_top = smoothstep(1.23, 1.368, z)
            w_v = max(0.0, 1.0 - abs(x) / 0.076) * smoothstep(-0.15, -0.60, sa)
            z -= 0.086 * w_v * t_top
        # Gentle tailored curved hem (rises subtly at sides)
        if z < 0.96:
            t_hem = smoothstep(0.96, 0.878, z)
            z += 0.028 * (abs(ca) ** 2.2) * t_hem
        return (x, y, z)

    shirt = create_loft_mesh(f"{name}_white_body", shirt_sec, MAT_01_SHIRT, segs=68, subdiv=1, sculpt_fn=sculpt_fitted_shirt)
    assign_weights(shirt, lambda co: loose_hem_weights(co, phys_scale=0.14, z_start=0.97, z_end=0.878))
    parts.append(shirt)

    # 3. 3D Center-Front Button Placket + 6 Pearlescent White Buttons
    placket_sec = [
        (0.882, 0.0, -0.132, 0.014, 0.0042),
        (0.955, 0.0, -0.123, 0.014, 0.0042),
        (1.045, 0.0, -0.118, 0.014, 0.0042),
        (1.145, 0.0, -0.129, 0.014, 0.0042),
        (1.215, 0.0, -0.127, 0.014, 0.0042),
        (1.274, 0.0, -0.112, 0.014, 0.0042),
    ]
    placket = create_loft_mesh(f"{name}_placket", placket_sec, MAT_01_SHIRT, segs=16, subdiv=0)
    assign_weights(placket, lambda co: loose_hem_weights(co, phys_scale=0.14, z_start=0.97, z_end=0.878))
    parts.append(placket)

    for bi, (bz, by) in enumerate(zip([1.252, 1.186, 1.116, 1.046, 0.976, 0.908], [-0.121, -0.133, -0.128, -0.122, -0.126, -0.134])):
        btn = create_button_disc(f"{name}_btn_{bi}", (0.0, by, bz), 0.0052, 0.0034, MAT_PEARL_BTN)
        assign_weights(btn, lambda co: loose_hem_weights(co, phys_scale=0.14, z_start=0.97, z_end=0.878))
        parts.append(btn)

    # 4. Crisp 3D Folded Pointed Shirt Collar
    parts.extend(build_folded_shirt_collar(name, MAT_01_SHIRT, collar_pad=0.0, flap_drop=0.044))

    # 5. Fitted Long Sleeves with Structured 3D Buttoned Wrist Cuffs
    parts.extend(build_long_sleeves(name, MAT_01_SHIRT, cuff_mat=MAT_01_SHIRT, btn_mat=MAT_PEARL_BTN, r_pad=0.0075, cuff_pad=0.0045))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 02: 13-02 OVERSIZED BUTTON-DOWN SHIRT (Light-Blue/White Striped + Light-Wash Wide-Leg Jeans)
# ------------------------------------------------------------
def build_shirts_02_oversized_striped():
    name = "shirts_02_oversized_striped"
    parts = []

    # 1. Light-wash blue wide-leg relaxed straight jeans
    parts.extend(
        build_bottoms(
            name, MAT_02_JEANS_Y, MAT_02_JEANS_L,
            z_waist=0.960, hem_z=0.088,
            thigh_scale=1.16, calf_scale=1.30, ankle_scale=1.40,
            add_button=False, add_belt_loops=False,
        )
    )

    # 2. Voluminous Oversized Striped Shirt Body (dropped shoulders, relaxed boxy drape, long curved shirttail!)
    over_sec = [
        (0.720, 0.0,  0.008, 0.228, 0.162, 0.028, 0.018),
        (0.820, 0.0,  0.006, 0.222, 0.156, 0.026, 0.017),
        (0.935, 0.0,  0.003, 0.214, 0.148, 0.022, 0.016),
        (1.060, 0.0, -0.001, 0.208, 0.142, 0.018, 0.016),
        (1.185, 0.0, -0.004, 0.204, 0.136, 0.014, 0.016),
        (1.275, 0.0, -0.003, 0.202, 0.120, 0.010, 0.011),
        (1.324, 0.0, -0.001, 0.194, 0.100, 0.007, 0.007),
        (1.350, 0.0,  0.001, 0.166, 0.082, 0.005, 0.004),
        (1.368, 0.0,  0.002, 0.092, 0.064, 0.002, 0.002),
    ]

    def sculpt_oversized_shirt(x, y, z, ca, sa):
        y += bust_offset(x, z, sa, amp=0.018)
        # Open relaxed V-collar notch
        if z > 1.22 and sa < -0.15 and abs(x) < 0.086:
            t_top = smoothstep(1.22, 1.368, z)
            w_v = max(0.0, 1.0 - abs(x) / 0.082) * smoothstep(-0.15, -0.58, sa)
            z -= 0.098 * w_v * t_top
        # Pronounced curved shirttail hem (high side curve, dipping longer in back!)
        if z < 0.96:
            t_hem = smoothstep(0.96, 0.720, z)
            side_lift = 0.092 * (abs(ca) ** 2.1) * t_hem
            back_dip = -0.036 * (max(0.0, sa) ** 1.5) * t_hem
            z += side_lift + back_dip
            # Natural soft oversized shirt pleats & volume
            ang = math.atan2(y, x)
            fold = (math.sin(ang * 10.0) * 0.022 + math.sin(ang * 18.0 + 0.7) * 0.009) * t_hem
            x *= (1.0 + fold)
            y *= (1.0 + fold)
        return (x, y, z)

    shirt = create_loft_mesh(f"{name}_striped_body", over_sec, MAT_02_STRIPED, segs=76, subdiv=1, sculpt_fn=sculpt_oversized_shirt)
    assign_weights(shirt, lambda co: loose_hem_weights(co, phys_scale=0.30, z_start=1.02, z_end=0.70))
    parts.append(shirt)

    # 3. 3D Button Placket + 7 Pearlescent White Buttons
    placket_sec = [
        (0.732, 0.0, -0.172, 0.015, 0.0044),
        (0.840, 0.0, -0.167, 0.015, 0.0044),
        (0.955, 0.0, -0.161, 0.015, 0.0044),
        (1.075, 0.0, -0.158, 0.015, 0.0044),
        (1.185, 0.0, -0.156, 0.015, 0.0044),
        (1.262, 0.0, -0.134, 0.015, 0.0044),
    ]
    placket = create_loft_mesh(f"{name}_placket", placket_sec, MAT_02_STRIPED_SLV, segs=16, subdiv=0)
    assign_weights(placket, lambda co: loose_hem_weights(co, phys_scale=0.30, z_start=1.02, z_end=0.70))
    parts.append(placket)

    for bi, (bz, by) in enumerate(zip([1.242, 1.164, 1.084, 1.004, 0.924, 0.844, 0.764], [-0.146, -0.162, -0.164, -0.165, -0.168, -0.172, -0.176])):
        btn = create_button_disc(f"{name}_btn_{bi}", (0.0, by, bz), 0.0056, 0.0036, MAT_PEARL_BTN)
        assign_weights(btn, lambda co: loose_hem_weights(co, phys_scale=0.30, z_start=1.02, z_end=0.70))
        parts.append(btn)

    # 4. Crisp 3D Folded Shirt Collar
    parts.extend(build_folded_shirt_collar(name, MAT_02_STRIPED_SLV, collar_pad=0.003, flap_drop=0.050))

    # 5. Dropped-Shoulder Voluminous Rolled 3/4 Sleeves + Thick 3D Rolled Cuff Bands!
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        aw = arm_weights(sname)
        sl_pts = [
            ((sx * 0.132,  0.001, 1.318), 0.056, 0.056),
            ((sx * 0.178,  0.002, 1.272), 0.065, 0.066),
            ((sx * 0.200,  0.003, 1.175), 0.064, 0.066),
            ((sx * 0.214,  0.003, 1.082), 0.062, 0.064),
            ((sx * 0.226, -0.002, 1.002), 0.058, 0.060),
        ]
        sl = create_tube_along_points(f"{name}_oversized_sleeve_{sname}", sl_pts, MAT_02_STRIPED_SLV, segs=26, subdiv=1)
        assign_weights(sl, aw)
        parts.append(sl)

        # Distinct thicker 3D rolled-up cuff fold at 3/4 forearm!
        cuff_pts = [
            ((sx * 0.221,  0.000, 1.036), 0.065, 0.067),
            ((sx * 0.225, -0.002, 1.012), 0.068, 0.070),
            ((sx * 0.228, -0.004, 0.988), 0.066, 0.068),
        ]
        cuff = create_tube_along_points(f"{name}_rolled_cuff_{sname}", cuff_pts, MAT_02_STRIPED_SLV, segs=26, subdiv=1)
        assign_weights(cuff, aw)
        parts.append(cuff)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 03: 13-03 CROPPED SHIRT (Olive Utility Cropped Shirt + Charcoal Wide-Leg Cargo Pants)
# ------------------------------------------------------------
def build_shirts_03_cropped_utility():
    name = "shirts_03_cropped_utility"
    parts = []

    # 1. Washed charcoal-black high-waisted wide-leg cargo pants with 3D side cargo pockets!
    parts.extend(
        build_bottoms(
            name, MAT_03_CARGO_Y, MAT_03_CARGO_L,
            z_waist=0.996, hem_z=0.090,
            thigh_scale=1.18, calf_scale=1.34, ankle_scale=1.44,
            add_button=True, add_belt_loops=True,
            add_cargo_pockets=True,
        )
    )

    # 2. Olive-Green Cropped Utility Shirt Torso (clean straight cropped hem at z=1.064 above bare midriff!)
    crop_sec = [
        (1.064, 0.0, -0.004, 0.156, 0.110, 0.010, 0.013),
        (1.132, 0.0, -0.005, 0.160, 0.113, 0.009, 0.014),
        (1.198, 0.0, -0.007, 0.166, 0.117, 0.009, 0.017),
        (1.275, 0.0, -0.004, 0.168, 0.103, 0.008, 0.011),
        (1.324, 0.0, -0.001, 0.175, 0.089, 0.006, 0.006),
        (1.350, 0.0,  0.001, 0.154, 0.076, 0.004, 0.004),
        (1.368, 0.0,  0.002, 0.089, 0.062, 0.002, 0.002),
    ]

    def sculpt_cropped_utility(x, y, z, ca, sa):
        y += bust_offset(x, z, sa, amp=0.042)
        if z > 1.24 and sa < -0.15 and abs(x) < 0.078:
            t_top = smoothstep(1.24, 1.368, z)
            w_v = max(0.0, 1.0 - abs(x) / 0.074) * smoothstep(-0.15, -0.60, sa)
            z -= 0.072 * w_v * t_top
        return (x, y, z)

    crop_shirt = create_loft_mesh(f"{name}_olive_body", crop_sec, MAT_03_OLIVE, segs=68, subdiv=1, sculpt_fn=sculpt_cropped_utility)
    assign_weights(crop_shirt, torso_weights)
    parts.append(crop_shirt)

    # Finished cropped bottom hem band
    hem_band = create_loft_mesh(
        f"{name}_crop_hem_band",
        [
            (1.062, 0.0, -0.004, 0.158, 0.112, 0.010, 0.013),
            (1.080, 0.0, -0.004, 0.158, 0.112, 0.010, 0.013),
        ],
        MAT_03_OLIVE, segs=56, subdiv=0,
    )
    assign_weights(hem_band, torso_weights)
    parts.append(hem_band)

    # 3. 3D Front Button Placket + 4 Matte Olive/Horn Buttons
    placket_sec = [
        (1.064, 0.0, -0.127, 0.015, 0.0045),
        (1.135, 0.0, -0.132, 0.015, 0.0045),
        (1.205, 0.0, -0.134, 0.015, 0.0045),
        (1.280, 0.0, -0.114, 0.015, 0.0045),
    ]
    placket = create_loft_mesh(f"{name}_placket", placket_sec, MAT_03_OLIVE, segs=16, subdiv=0)
    assign_weights(placket, torso_weights)
    parts.append(placket)

    for bi, (bz, by) in enumerate(zip([1.264, 1.204, 1.142, 1.082], [-0.123, -0.138, -0.137, -0.132])):
        btn = create_button_disc(f"{name}_btn_{bi}", (0.0, by, bz), 0.0056, 0.0036, MAT_OLIVE_BTN)
        assign_weights(btn, torso_weights)
        parts.append(btn)

    # 4. Twin 3D Utility Chest Patch Pockets with Pointed Button-Down Flaps!
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        px = sx * 0.068
        py = -0.152
        p_body = create_pocket_box(
            f"{name}_chest_pkt_{sname}",
            (px, py, 1.168),
            (0.068, 0.012, 0.068),
            MAT_03_OLIVE,
            rot_z=-sx * 0.24,
            bevel_w=0.0025,
        )
        assign_weights(p_body, torso_weights)
        parts.append(p_body)

        p_flap = create_pocket_box(
            f"{name}_chest_flap_{sname}",
            (px, py - 0.004, 1.198),
            (0.072, 0.010, 0.024),
            MAT_03_OLIVE,
            rot_z=-sx * 0.24,
            taper_bottom=0.22,
            bevel_w=0.0020,
        )
        assign_weights(p_flap, torso_weights)
        parts.append(p_flap)

        p_btn = create_button_disc(f"{name}_pkt_btn_{sname}", (px, py - 0.010, 1.193), 0.0046, 0.0032, MAT_OLIVE_BTN)
        assign_weights(p_btn, torso_weights)
        parts.append(p_btn)

    # 5. Structured Pointed Shirt Collar + Tailored Long Sleeves with Buttoned Cuffs
    parts.extend(build_folded_shirt_collar(name, MAT_03_OLIVE, collar_pad=0.001, flap_drop=0.044))
    parts.extend(build_long_sleeves(name, MAT_03_OLIVE, cuff_mat=MAT_03_OLIVE, btn_mat=MAT_OLIVE_BTN, r_pad=0.0085, cuff_pad=0.0048))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 04: 13-04 DENIM JACKET (Open Medium-Wash Trucker Denim Jacket + White Inner Top + Black Skinny Jeans)
# ------------------------------------------------------------
def build_shirts_04_denim_jacket():
    name = "shirts_04_denim_jacket"
    parts = []

    # 1. Charcoal-black skinny jeans
    parts.extend(
        build_bottoms(
            name, MAT_04_BLACK_JEANS_Y, MAT_04_BLACK_JEANS_L,
            z_waist=0.970, hem_z=0.094,
            thigh_scale=0.93, calf_scale=0.87, ankle_scale=0.80,
            add_button=True, add_belt_loops=True,
        )
    )

    # 2. Crisp White Fitted Inner Top (cleanly layered inside the open denim jacket!)
    parts.append(build_inner_scoop_top(name, MAT_04_WHITE_INNER, z_bot=0.942, front_dip=0.064, back_dip=0.022))

    # 3. Structured Open-Front Trucker Denim Jacket Shell (separate left & right front opening panels!)
    #    Generous +16..20mm clearance outside white inner top so inner layer NEVER clips through jacket!
    jkt_sec = [
        (0.972, 0.0, -0.002, 0.168, 0.119, 0.015, 0.014),
        (1.035, 0.0, -0.004, 0.168, 0.120, 0.013, 0.014),
        (1.115, 0.0, -0.006, 0.172, 0.124, 0.012, 0.016),
        (1.198, 0.0, -0.007, 0.178, 0.129, 0.012, 0.018),
        (1.275, 0.0, -0.004, 0.178, 0.114, 0.010, 0.012),
        (1.326, 0.0, -0.001, 0.184, 0.098, 0.007, 0.007),
        (1.352, 0.0,  0.001, 0.160, 0.083, 0.005, 0.005),
        (1.370, 0.0,  0.002, 0.094, 0.068, 0.003, 0.003),
    ]

    def sculpt_denim_jkt(x, y, z, ca, sa, u):
        y += bust_offset(x, z, sa, amp=0.036)
        return (x, y, z)

    # Open arc leaving a clean ~0.095m front opening (ang from -pi/2 + 0.34 to +3*pi/2 - 0.34)
    jkt_body = create_open_arc_panel(
        f"{name}_denim_shell", jkt_sec, -math.pi * 0.5 + 0.34, math.pi * 1.5 - 0.34,
        MAT_04_DENIM_JKT, cols=64, subdiv=1, sculpt_fn=sculpt_denim_jkt,
    )
    assign_weights(jkt_body, torso_weights)
    parts.append(jkt_body)

    # Structured 3D bottom denim waistband hem (matching trucker jacket waist band!)
    wb_sec = [
        (0.966, 0.0, -0.002, 0.172, 0.123, 0.016, 0.015),
        (1.002, 0.0, -0.003, 0.171, 0.122, 0.015, 0.014),
    ]
    wb = create_open_arc_panel(
        f"{name}_denim_waistband", wb_sec, -math.pi * 0.5 + 0.34, math.pi * 1.5 - 0.34,
        MAT_04_DENIM_SLV, cols=56, subdiv=0,
    )
    assign_weights(wb, torso_weights)
    parts.append(wb)

    # 4. Raised 3D Front Opening Placket Strips + 5 Metal Shank Buttons on Left/Right Edges!
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        pl_pts = [
            ((sx * 0.056, -0.128, 0.968), 0.014, 0.0052),
            ((sx * 0.058, -0.130, 1.055), 0.014, 0.0052),
            ((sx * 0.060, -0.144, 1.155), 0.014, 0.0052),
            ((sx * 0.058, -0.146, 1.235), 0.014, 0.0052),
            ((sx * 0.052, -0.118, 1.320), 0.014, 0.0052),
            ((sx * 0.036, -0.074, 1.366), 0.013, 0.0050),
        ]
        pl = create_tube_along_points(f"{name}_front_placket_{sname}", pl_pts, MAT_04_DENIM_SLV, segs=12, cap_start=True, cap_end=True, subdiv=0)
        assign_weights(pl, torso_weights)
        parts.append(pl)

        # Twin 3D Trucker Chest Flap Pockets with Metal Shank Buttons
        px = sx * 0.098
        py = -0.144
        p_body = create_pocket_box(
            f"{name}_jkt_pkt_{sname}",
            (px, py, 1.186),
            (0.062, 0.013, 0.064),
            MAT_04_DENIM_SLV,
            rot_z=-sx * 0.38,
            bevel_w=0.0025,
        )
        assign_weights(p_body, torso_weights)
        parts.append(p_body)

        p_flap = create_pocket_box(
            f"{name}_jkt_flap_{sname}",
            (px, py - 0.004, 1.216),
            (0.066, 0.011, 0.025),
            MAT_04_DENIM_SLV,
            rot_z=-sx * 0.38,
            taper_bottom=0.25,
            bevel_w=0.0020,
        )
        assign_weights(p_flap, torso_weights)
        parts.append(p_flap)

        p_btn = create_button_disc(f"{name}_jkt_pkt_btn_{sname}", (px, py - 0.011, 1.212), 0.0052, 0.0036, MAT_METAL_SHANK)
        assign_weights(p_btn, torso_weights)
        parts.append(p_btn)

    # 5 Metal Shank Buttons along the right front placket edge
    for bi, (bz, by) in enumerate(zip([1.300, 1.224, 1.148, 1.072, 0.990], [-0.129, -0.152, -0.148, -0.136, -0.134])):
        btn = create_button_disc(f"{name}_jkt_btn_{bi}", (-0.056, by, bz), 0.0062, 0.0042, MAT_METAL_SHANK)
        assign_weights(btn, torso_weights)
        parts.append(btn)

    # 5. Structured Pointed Denim Collar + Long Structured Denim Sleeves with Metal-Buttoned Cuffs
    parts.extend(build_folded_shirt_collar(name, MAT_04_DENIM_SLV, collar_pad=0.004, flap_drop=0.048))
    parts.extend(build_long_sleeves(name, MAT_04_DENIM_SLV, cuff_mat=MAT_04_DENIM_SLV, btn_mat=MAT_METAL_SHANK, r_pad=0.0115, cuff_pad=0.0055))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 05: 13-05 LONG CARDIGAN (Warm Beige Ribbed-Knit Open Duster + Black Inner Top & Leggings)
# ------------------------------------------------------------
def build_shirts_05_long_cardigan():
    name = "shirts_05_long_cardigan"
    parts = []

    # 1. Sleek matte-black fitted ankle leggings
    parts.extend(
        build_bottoms(
            name, MAT_05_BLACK_INNER, MAT_05_BLACK_INNER,
            z_waist=0.968, hem_z=0.095,
            thigh_scale=0.91, calf_scale=0.84, ankle_scale=0.77,
            add_button=False, add_belt_loops=False,
        )
    )

    # 2. Matte-Black Scoop-Neck Inner Top layered cleanly underneath the open cardigan
    parts.append(build_inner_scoop_top(name, MAT_05_BLACK_INNER, z_bot=0.930, front_dip=0.072, back_dip=0.025))

    # 3. Warm Beige/Oatmeal Chunky Ribbed-Knit Upper Cardigan Body (z=0.585 -> shoulders 1.370)
    #    Open front leaves a clean ~0.11m center-front gap showing the black inner top & leggings!
    cardi_upper_sec = [
        (0.585, 0.0,  0.008, 0.214, 0.156, 0.026, 0.016),
        (0.710, 0.0,  0.007, 0.208, 0.150, 0.028, 0.016),
        (0.840, 0.0,  0.006, 0.202, 0.144, 0.032, 0.016),
        (0.960, 0.0,  0.001, 0.184, 0.130, 0.020, 0.015),
        (1.080, 0.0, -0.003, 0.178, 0.126, 0.014, 0.015),
        (1.195, 0.0, -0.006, 0.182, 0.130, 0.013, 0.017),
        (1.275, 0.0, -0.004, 0.182, 0.115, 0.010, 0.011),
        (1.326, 0.0, -0.001, 0.186, 0.099, 0.007, 0.007),
        (1.352, 0.0,  0.001, 0.162, 0.084, 0.005, 0.005),
        (1.370, 0.0,  0.002, 0.094, 0.068, 0.003, 0.003),
    ]

    def sculpt_cardi(x, y, z, ca, sa, u):
        y += bust_offset(x, z, sa, amp=0.032)
        if z < 0.98:
            t_d = smoothstep(0.98, 0.38, z)
            ang = math.atan2(y, x)
            wave = math.sin(ang * 10.0) * 0.016 * t_d
            x *= (1.0 + wave)
            y *= (1.0 + wave)
        return (x, y, z)

    cardi_upper = create_open_arc_panel(
        f"{name}_cardi_upper", cardi_upper_sec, -math.pi * 0.5 + 0.36, math.pi * 1.5 - 0.36,
        MAT_05_CARDI, cols=68, subdiv=1, sculpt_fn=sculpt_cardi,
    )
    assign_weights(cardi_upper, lambda co: loose_hem_weights(co, phys_scale=0.30, z_start=0.98, z_end=0.38))
    parts.append(cardi_upper)

    # 4. Lower Cardigan Panels BELOW Side Slits (z=0.380 -> 0.592) — 3 separate panels (Left Front, Back, Right Front)
    #    so the signature left & right side hem slits from the reference side view are real 3D geometry!
    lower_sec = [
        (0.380, 0.0, 0.010, 0.226, 0.168, 0.024, 0.016),
        (0.485, 0.0, 0.009, 0.220, 0.162, 0.025, 0.016),
        (0.592, 0.0, 0.008, 0.214, 0.156, 0.026, 0.016),
    ]
    slit_panels = [
        ("front_L", -math.pi * 0.5 + 0.36, -0.06),
        ("back",    0.06,                  math.pi - 0.06),
        ("front_R", math.pi + 0.06,        math.pi * 1.5 - 0.36),
    ]
    for pname, a0, a1 in slit_panels:
        sp = create_open_arc_panel(
            f"{name}_cardi_lower_{pname}", lower_sec, a0, a1,
            MAT_05_CARDI, cols=24, subdiv=1, sculpt_fn=sculpt_cardi,
        )
        assign_weights(sp, lambda co: loose_hem_weights(co, phys_scale=0.34, z_start=0.98, z_end=0.38))
        parts.append(sp)

    # 5. Thick 3D Vertical Ribbed Front Placket / Shawl Edge Bands (left & right, running collar to mid-calf hem!)
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        pl_pts = [
            ((sx * 0.080, -0.166, 0.382), 0.017, 0.0075),
            ((sx * 0.076, -0.154, 0.585), 0.017, 0.0075),
            ((sx * 0.072, -0.146, 0.785), 0.017, 0.0075),
            ((sx * 0.066, -0.136, 0.960), 0.017, 0.0075),
            ((sx * 0.066, -0.144, 1.150), 0.017, 0.0075),
            ((sx * 0.062, -0.138, 1.260), 0.017, 0.0075),
            ((sx * 0.044, -0.076, 1.366), 0.016, 0.0070),
        ]
        pl = create_tube_along_points(f"{name}_cardi_placket_{sname}", pl_pts, MAT_05_CARDI, segs=14, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(pl, lambda co: loose_hem_weights(co, phys_scale=0.34, z_start=0.98, z_end=0.38))
        parts.append(pl)

        # Twin 3D Ribbed-Knit Front Patch Pockets at Hip Level!
        pkt = create_pocket_box(
            f"{name}_cardi_pkt_{sname}",
            (sx * 0.142, -0.118, 0.790),
            (0.086, 0.016, 0.106),
            MAT_05_CARDI,
            rot_z=-sx * 0.56,
            bevel_w=0.0040,
        )
        assign_weights(pkt, lambda co: loose_hem_weights(co, phys_scale=0.30, z_start=0.98, z_end=0.38))
        parts.append(pkt)

    # Back neck shawl collar band joining left & right front ribbed plackets cleanly behind neck
    neck_shawl = create_open_arc_panel(
        f"{name}_cardi_neck_shawl",
        [
            (1.362, 0.0, 0.002, 0.092, 0.068, 0.003, 0.003),
            (1.384, 0.0, 0.002, 0.078, 0.062, 0.003, 0.003),
        ],
        0.15, math.pi - 0.15, MAT_05_CARDI, cols=28, subdiv=1,
    )
    assign_weights(neck_shawl, torso_weights)
    parts.append(neck_shawl)

    # 6. Long Relaxed Chunky-Knit Sleeves with Ribbed Cuffs
    parts.extend(build_long_sleeves(name, MAT_05_CARDI_SLV, cuff_mat=MAT_05_CARDI_SLV, btn_mat=None, r_pad=0.0135, cuff_pad=0.0055, slouch_elbow=True))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 06: 13-06 HOODIE / SWEATSHIRT (Dusty Rose Pullover Hoodie + Black Leggings)
# ------------------------------------------------------------
def build_shirts_06_hoodie():
    name = "shirts_06_hoodie"
    parts = []

    # 1. Sleek matte-black fitted ankle leggings
    parts.extend(
        build_bottoms(
            name, MAT_05_BLACK_INNER, MAT_05_BLACK_INNER,
            z_waist=0.968, hem_z=0.095,
            thigh_scale=0.91, calf_scale=0.84, ankle_scale=0.77,
            add_button=False, add_belt_loops=False,
        )
    )

    # 2. Dusty Rose Brushed-Fleece Pullover Hoodie Body (relaxed athletic drape, slightly gathered above ribbed hem!)
    hoodie_sec = [
        (0.930, 0.0,  0.001, 0.194, 0.140, 0.020, 0.016),
        (1.010, 0.0, -0.002, 0.192, 0.138, 0.016, 0.016),
        (1.105, 0.0, -0.004, 0.190, 0.136, 0.013, 0.016),
        (1.198, 0.0, -0.005, 0.192, 0.134, 0.012, 0.016),
        (1.275, 0.0, -0.003, 0.190, 0.118, 0.010, 0.011),
        (1.326, 0.0, -0.001, 0.186, 0.100, 0.007, 0.007),
        (1.352, 0.0,  0.001, 0.160, 0.084, 0.005, 0.005),
        (1.372, 0.0,  0.002, 0.096, 0.068, 0.003, 0.003),
    ]

    def sculpt_hoodie_body(x, y, z, ca, sa):
        y += bust_offset(x, z, sa, amp=0.022)
        if z < 1.08:
            t_b = smoothstep(1.08, 0.930, z)
            ang = math.atan2(y, x)
            # Soft sweatshirt blouson gathering just above ribbed waistband
            blouson = 0.035 * math.sin(t_b * math.pi)
            fold = math.sin(ang * 12.0) * 0.014 * t_b
            x *= (1.0 + blouson + fold)
            y *= (1.0 + blouson + fold)
        return (x, y, z)

    body = create_loft_mesh(f"{name}_fleece_body", hoodie_sec, MAT_06_HOODIE, segs=72, subdiv=1, sculpt_fn=sculpt_hoodie_body)
    assign_weights(body, lambda co: loose_hem_weights(co, phys_scale=0.18, z_start=1.02, z_end=0.88))
    parts.append(body)

    # 3. Thick 3D Ribbed Waistband Hem Band (hugging slightly inward at upper hip z=0.882..0.938)
    hem_sec = [
        (0.882, 0.0,  0.002, 0.182, 0.130, 0.020, 0.014),
        (0.910, 0.0,  0.001, 0.186, 0.133, 0.020, 0.015),
        (0.938, 0.0,  0.001, 0.190, 0.136, 0.020, 0.016),
    ]
    rib_hem = create_loft_mesh(f"{name}_rib_hem", hem_sec, MAT_06_HOODIE_RIB, segs=64, subdiv=1)
    assign_weights(rib_hem, lambda co: loose_hem_weights(co, phys_scale=0.18, z_start=1.02, z_end=0.88))
    parts.append(rib_hem)

    # 4. 3D Front Kangaroo Pouch Pocket (sculpted curved trapezoid hugging the front stomach!)
    n_r, n_c = 10, 18
    k_rows = []
    for ri in range(n_r):
        v = ri / float(n_r - 1)  # 0 at bottom z=0.942 -> 1 at top z=1.088
        z = 0.942 + v * 0.146
        # Wider at bottom (0.148), tapering inward at top (0.098) for slanted side openings!
        half_w = 0.148 * (1.0 - v) + 0.098 * v
        row = []
        for ci in range(n_c):
            u = ci / float(n_c - 1)
            x = -half_w + 2.0 * half_w * u
            xn = min(0.92, abs(x) / 0.195)
            y_surf = -0.003 - 0.156 * math.sqrt(max(0.08, 1.0 - xn * xn))
            # Pouch bulge outward in center, tucking cleanly at top/bottom/edges
            bulge = 0.016 * math.sin(u * math.pi) * (0.35 + 0.65 * math.sin(v * math.pi))
            row.append((x, y_surf - bulge, z))
        k_rows.append(row)
    kangaroo = create_ribbon_sheet(f"{name}_kangaroo_pocket", k_rows, MAT_06_HOODIE, subdiv=1)
    assign_weights(kangaroo, lambda co: loose_hem_weights(co, phys_scale=0.18, z_start=1.02, z_end=0.88))
    parts.append(kangaroo)

    # 5. Sculpted 3D Hood resting smoothly around neck and draping down upper back (visible from front, side & back!)
    hood_sec = [
        (1.356, 0.0,  0.008, 0.112, 0.088, 0.012, 0.008),
        (1.376, 0.0,  0.016, 0.114, 0.094, 0.020, 0.008),
        (1.394, 0.0,  0.026, 0.106, 0.092, 0.026, 0.006),
        (1.404, 0.0,  0.036, 0.094, 0.086, 0.028, 0.004),
    ]

    def sculpt_hood_collar(x, y, z, ca, sa):
        t_top = smoothstep(1.356, 1.404, z)
        # Smooth continuous hood profile: dips cleanly in front throat, rests rounded on sides, drapes down back
        back_w = max(0.0, sa) ** 1.25
        front_w = max(0.0, -sa) ** 1.35
        side_w = (1.0 - abs(sa)) ** 1.5
        z -= (0.145 * back_w + 0.042 * front_w + 0.026 * side_w) * t_top
        y += (0.046 * back_w - 0.006 * front_w) * t_top
        return (x, y, z)

    hood_mesh = create_loft_mesh(f"{name}_hood_drape", hood_sec, MAT_06_HOODIE, segs=64, subdiv=1, sculpt_fn=sculpt_hood_collar)
    assign_weights(hood_mesh, torso_weights)
    parts.append(hood_mesh)

    # Extra sculpted outer back hood lobe for crisp silhouette in Back & Side views!
    n_hr, n_hc = 10, 20
    back_hood_rows = []
    for ri in range(n_hr):
        v = ri / float(n_hr - 1)  # 0 at bottom back hem z=1.225 -> 1 at upper hood fold z=1.412
        z = 1.225 + v * 0.187
        w_half = 0.072 + 0.056 * math.sin(v * math.pi * 0.85)
        row = []
        for ci in range(n_hc):
            u = ci / float(n_hc - 1)
            ang = -math.pi * 0.5 + u * math.pi  # -pi/2 .. +pi/2
            x = math.sin(ang) * w_half
            # Back depth bulges naturally behind neck & upper shoulder blades
            depth = 0.118 + 0.058 * math.cos(ang) * (0.45 + 0.55 * math.sin(v * math.pi))
            z_curve = z - 0.022 * (1.0 - math.cos(ang)) * (1.0 - v)
            row.append((x, depth, z_curve))
        back_hood_rows.append(row)
    hood_back = create_ribbon_sheet(f"{name}_hood_back_lobe", back_hood_rows, MAT_06_HOODIE, subdiv=1)
    assign_weights(hood_back, torso_weights)
    parts.append(hood_back)

    # 6. Two Silver Eyelets + Crisp White Hanging 3D Drawstrings!
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        eyelet = create_button_disc(f"{name}_eyelet_{sname}", (sx * 0.026, -0.098, 1.348), 0.0046, 0.0030, MAT_SILVER_EYELET)
        assign_weights(eyelet, torso_weights)
        parts.append(eyelet)

        cord_pts = [
            ((sx * 0.026, -0.100, 1.348), 0.0030, 0.0030),
            ((sx * 0.030, -0.128, 1.298), 0.0030, 0.0030),
            ((sx * 0.032, -0.150, 1.230), 0.0030, 0.0030),
            ((sx * 0.031, -0.154, 1.158), 0.0030, 0.0030),
        ]
        cord = create_tube_along_points(f"{name}_drawstring_{sname}", cord_pts, MAT_WHITE_CORD, segs=10, cap_start=True, cap_end=True, subdiv=0)
        assign_weights(cord, torso_weights)
        parts.append(cord)

    # 7. Relaxed Slouchy Long Sleeves with Distinct 3D Ribbed Wrist Cuffs
    parts.extend(
        build_long_sleeves(
            name, MAT_06_HOODIE, cuff_mat=MAT_06_HOODIE_RIB, btn_mat=None,
            r_pad=0.0145, cuff_pad=0.0030, dropped_shoulder=True, slouch_elbow=True,
        )
    )

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# Build all 6 unique Batch 13 Shirts & Outerwear designs!
outfit_01 = build_shirts_01_classic_fitted()
outfit_02 = build_shirts_02_oversized_striped()
outfit_03 = build_shirts_03_cropped_utility()
outfit_04 = build_shirts_04_denim_jacket()
outfit_05 = build_shirts_05_long_cardigan()
outfit_06 = build_shirts_06_hoodie()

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
print(f"Exported Batch 13 Shirts & Outerwear GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 5. RENDER BALANCED STUDIO 3D THUMBNAILS (3x2 ATLAS)
# ============================================================
OUTFIT_NAMES = [
    "shirts_01_classic_fitted",
    "shirts_02_oversized_striped",
    "shirts_03_cropped_utility",
    "shirts_04_denim_jacket",
    "shirts_05_long_cardigan",
    "shirts_06_hoodie",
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

world = bpy.data.worlds.new("ShirtsOuterwearThumbWorld")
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
    if o.type == 'MESH' and o.name.startswith("shirts_"):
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
print(f"Saved Batch 13 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")
