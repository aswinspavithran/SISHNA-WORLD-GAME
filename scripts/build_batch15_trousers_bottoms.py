"""
Build Batch 15 — Trousers & Casual Bottoms (6 unique, wearable, fully rigged 3D bottom outfits)
into assets/models/clothing/batch15_trousers_bottoms.glb, using Sishna's exact 33-bone
SishnaRig armature and anatomical body measurements with guaranteed positive clearance,
1:1 leg/hip/torso/arm skinning, distinct 3D tailoring, and per-silhouette cloth physics.

Six Unique Designs (matching Batch 15 reference collage):
1. 15-01 Tailored Formal Trousers (trousers_01_tailored):
   Warm beige/oatmeal tailored formal trousers with structured waistband, belt loops,
   concealed front fly, slant side pockets, pressed front/back leg creases, rear welt
   pockets, and straight/gently tapered ankle legs, paired with a crisp tucked-in white
   button-down shirt with open collar and 3/4 rolled sleeves.
2. 15-02 Wide-Leg Trousers (trousers_02_wide_leg):
   Deep midnight-navy high-waisted wide-leg trousers with flat tailored front waistband,
   gold waist button, sculpted front pleats, gathered back waist, and clean sweeping
   wide drape, paired with a white fitted sleeveless scoop-neck tank top.
3. 15-03 Palazzo Pants (trousers_03_palazzo):
   Sage/mint green flowing wide palazzo pants with gathered drawstring waist and hanging
   tie, generous A-line leg volume with vertical drape folds, and ornate gold/cream Indian
   botanical embroidered hem border on both legs, paired with a white fitted crop tee.
4. 15-04 Cargo Pants (trousers_04_cargo):
   Olive green matte utility twill cargo pants with gathered drawstring waist, relaxed
   utility legs, large 3D pleated outer-thigh flap pockets, rear flap pockets, and
   elasticated ankle cuffs, paired with a white fitted sleeveless tank top.
5. 15-05 Jogger Pants (trousers_05_jogger):
   Heather grey marled brushed cotton-fleece jogger pants with thick elasticated drawstring
   waist, relaxed hip/thigh tapering smoothly into snug vertical-ribbed ankle cuffs,
   paired with a white fitted short-sleeve crop tee.
6. 15-06 Dhoti-Style Casual Pants (trousers_06_dhoti):
   Warm sand/beige draped dhoti-style casual pants with gathered drawstring waist, deep
   cascading front/side/back tulip cowl folds billowing over the thighs and upper calves,
   and sharply tapered ankle cuffs with outer-ankle buttons, paired with a white tank top.

Each design also exports its reference-matched top (<name>__tank) while keeping the bottom
mesh independent so it can be paired seamlessly with existing tops in Wardrobe.

Also renders a 3x2 studio thumbnail atlas of Sishna wearing each of the 6 actual 3D outfits
to assets/ui/trousers_bottoms_batch15_thumbs.png.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch15_trousers_tex"
TMP_THUMBS = "/tmp/batch15_trousers_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch15_trousers_bottoms.glb"
OUT_ATLAS = "/workspace/assets/ui/trousers_bottoms_batch15_thumbs.png"
SISHNA_GLB = "/workspace/assets/models/sishna.glb"

os.makedirs(TMP_TEX, exist_ok=True)
os.makedirs(TMP_THUMBS, exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(OUT_ATLAS), exist_ok=True)


# ============================================================
# 0. PROCEDURAL PBR FABRIC TEXTURE MAPS (6 DISTINCT MATERIALS)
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


def make_twill_weave(h, w, seed=15001, fine=True):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    freq = 3.2 if fine else 2.2
    twill = np.sin((xx * 1.1 + yy * 1.35) * freq) * 0.5 + 0.5
    grain = value_noise_2d(h, w, 130, 130, seed=seed)
    slub = value_noise_2d(h, w, 40, 160, seed=seed + 1)
    return np.clip(twill * 0.45 + grain * 0.35 + slub * 0.20, 0.0, 1.0)


def make_viscose_weave(h, w, seed=15011):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    plain = (np.sin(xx * 3.1) * 0.5 + 0.5) * 0.5 + (np.sin(yy * 3.1) * 0.5 + 0.5) * 0.5
    slub_h = value_noise_2d(h, w, 170, 26, seed=seed)
    slub_v = value_noise_2d(h, w, 26, 170, seed=seed + 1)
    soft = value_noise_2d(h, w, 80, 80, seed=seed + 2)
    return np.clip(plain * 0.32 + slub_h * 0.26 + slub_v * 0.22 + soft * 0.20, 0.0, 1.0)


def make_heather_fleece_weave(h, w, seed=15021):
    f1 = value_noise_2d(h, w, 180, 180, seed=seed)
    f2 = value_noise_2d(h, w, 90, 210, seed=seed + 1)
    f3 = value_noise_2d(h, w, 45, 45, seed=seed + 2)
    return np.clip(f1 * 0.45 + f2 * 0.35 + f3 * 0.20, 0.0, 1.0)


def make_ribbed_knit_weave(h, w, seed=15901, ribs_count=76.0):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    ribs = np.sin(xx / w * math.pi * 2.0 * ribs_count) * 0.5 + 0.5
    micro = value_noise_2d(h, w, 150, 150, seed=seed)
    return np.clip(ribs * 0.66 + micro * 0.34, 0.0, 1.0)


def save_pbr_maps(key, img, detail_mask_img, weave, rough_base=0.80, detail_rough=0.66, normal_strength=1.22, tex_size=512):
    albedo_file = f"{key}_albedo.png"
    normal_file = f"{key}_normal.png"
    rough_file = f"{key}_rough.png"
    img.save(os.path.join(TMP_TEX, albedo_file))

    d_arr = np.asarray(detail_mask_img.resize((tex_size, tex_size), Image.BILINEAR), dtype=np.float32) / 255.0
    w_arr = np.asarray(
        Image.fromarray(np.clip(weave * 255.0, 0, 255).astype(np.uint8), mode="L").resize((tex_size, tex_size), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0

    h_comb = np.clip(w_arr * 0.54 + d_arr * 0.46, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    rough = np.clip(rough_base * (1.0 - d_arr * 0.26) + detail_rough * (d_arr * 0.26) + (0.5 - w_arr) * 0.07, 0.36, 0.96)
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


def make_trouser_tex(
    key,
    base_rgb,
    weave_kind="twill_fine",
    stitch_rgb=None,
    rough_base=0.80,
    seed=15101,
    size=512,
    mode="yoke",
    emb_border=False,
    heather_marl=False,
    gathered_waist=False,
    formal_crease=False,
):
    W, H = size, size
    if weave_kind == "twill_fine":
        weave = make_twill_weave(H, W, seed=seed, fine=True)
    elif weave_kind == "twill_heavy":
        weave = make_twill_weave(H, W, seed=seed, fine=False)
    elif weave_kind == "viscose":
        weave = make_viscose_weave(H, W, seed=seed)
    elif weave_kind == "fleece":
        weave = make_heather_fleece_weave(H, W, seed=seed)
    elif weave_kind == "rib":
        weave = make_ribbed_knit_weave(H, W, seed=seed, ribs_count=64.0)
    else:
        weave = make_viscose_weave(H, W, seed=seed)

    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 5) - 0.5
    marl = (value_noise_2d(H, W, 220, 220, seed=seed + 9) - 0.5) * 24.0 if heather_marl else 0.0
    amp = 11.0 if weave_kind in ("twill_fine", "viscose") else 16.0

    r = base_rgb[0] + (weave - 0.5) * amp + soft_var * 6.5 + marl
    g = base_rgb[1] + (weave - 0.5) * amp + soft_var * 6.5 + marl
    b = base_rgb[2] + (weave - 0.5) * amp + soft_var * 6.5 + marl

    if gathered_waist and mode == "yoke":
        yy = np.linspace(0.0, 1.0, H, dtype=np.float32)[:, None]
        xx = np.linspace(0.0, 1.0, W, dtype=np.float32)[None, :]
        # Soft vertical gathering pleats radiating down from elastic waistband
        g_env = np.exp(-((yy - 0.14) / 0.24) ** 2)
        g_wave = np.sin(xx * math.pi * 2.0 * 34.0) * 9.5 * g_env
        r = r + g_wave
        g = g + g_wave
        b = b + g_wave

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    if stitch_rgb is None:
        stitch_rgb = (max(0, base_rgb[0] - 24), max(0, base_rgb[1] - 24), max(0, base_rgb[2] - 22))
    sc = (*stitch_rgb, 190)
    dk = (max(0, base_rgb[0] - 32), max(0, base_rgb[1] - 32), max(0, base_rgb[2] - 30), 175)
    lt = (min(255, base_rgb[0] + 22), min(255, base_rgb[1] + 22), min(255, base_rgb[2] + 22), 95)

    if mode == "yoke":
        # Waistband top & bottom seam stitching
        d.rectangle([0, 0, W, 34], fill=(max(0, base_rgb[0] - 8), max(0, base_rgb[1] - 8), max(0, base_rgb[2] - 8), 42))
        draw_dashed_stitch(d, ed, [(0, 9), (W, 9)], sc, dash=6, gap=4, width=2)
        draw_dashed_stitch(d, ed, [(0, 32), (W, 32)], sc, dash=6, gap=4, width=2)
        if gathered_waist:
            # Elastic casing twin stitching lines
            draw_dashed_stitch(d, ed, [(0, 19), (W, 19)], dk, dash=5, gap=4, width=2)
            for gx in range(8, W, 16):
                d.line([(gx, 4), (gx, 42)], fill=(*dk[:3], 68), width=2)
                ed.line([(gx, 4), (gx, 42)], fill=135, width=2)
        else:
            # Tailored trouser center front fly & angled slant side pockets
            cx = W // 2
            d.line([(cx, 34), (cx, int(H * 0.72))], fill=dk, width=3)
            draw_dashed_stitch(d, ed, [(cx + 18, 34), (cx + 18, int(H * 0.60)), (cx + 8, int(H * 0.68)), (cx, int(H * 0.71))], sc, dash=5, gap=4, width=2)
            for sx in (-1, 1):
                px0 = cx + sx * int(W * 0.16)
                px1 = cx + sx * int(W * 0.25)
                d.line([(px0, 36), (px1, int(H * 0.44))], fill=dk, width=3)
                draw_dashed_stitch(d, ed, [(px0 + sx * 4, 38), (px1 + sx * 4, int(H * 0.44))], sc, dash=5, gap=4, width=2)
            # Clean tailored rear welt pockets (near u=0 and u=1 which is back center)
            for bx0, bx1 in ((int(W * 0.06), int(W * 0.18)), (int(W * 0.82), int(W * 0.94))):
                wy = int(H * 0.34)
                d.rectangle([bx0, wy - 3, bx1, wy + 5], fill=(*dk[:3], 130))
                draw_dashed_stitch(d, ed, [(bx0, wy - 4), (bx1, wy - 4)], sc, dash=4, gap=3, width=2)
                draw_dashed_stitch(d, ed, [(bx0, wy + 6), (bx1, wy + 6)], sc, dash=4, gap=3, width=2)

    elif mode == "leg":
        # Outseam & inseam clean tailoring seams
        for sx in (3, W // 2):
            d.line([(sx, 0), (sx, H)], fill=dk, width=2)
            draw_dashed_stitch(d, ed, [(sx + 4, 0), (sx + 4, H)], sc, dash=6, gap=4, width=2)
        if formal_crease:
            # Crisp front (u=0.25) & back (u=0.75) pressed trouser crease highlight + shadow
            for ux in (int(W * 0.25), int(W * 0.75)):
                d.line([(ux - 2, 0), (ux - 2, H)], fill=(*dk[:3], 72), width=3)
                d.line([(ux, 0), (ux, H)], fill=(*lt[:3], 125), width=2)
                ed.line([(ux, 0), (ux, H)], fill=190, width=3)

        # Hem topstitching at bottom (y near H)
        d.line([(0, H - 16), (W, H - 16)], fill=(*dk[:3], 90), width=2)
        draw_dashed_stitch(d, ed, [(0, H - 12), (W, H - 12)], sc, dash=6, gap=4, width=2)

        if emb_border:
            # Ornate cream & champagne-gold Indian botanical/paisley hem embroidery for 15-03 Palazzo Pants!
            gold = (232, 206, 138, 245)
            cream = (250, 244, 224, 240)
            accent = (192, 166, 102, 228)
            y_top = int(H * 0.76)
            y_bot = H - 6
            # Subtle deeper sage backing under embroidery
            d.rectangle([0, y_top, W, y_bot], fill=(110, 156, 134, 96))
            # Top & bottom horizontal embroidered border bands
            for y_line in (y_top + 4, y_top + 11, y_bot - 11, y_bot - 4):
                d.line([(0, y_line), (W, y_line)], fill=gold, width=3)
                ed.line([(0, y_line), (W, y_line)], fill=225, width=3)
            # Scalloped repeating lotus / paisley motifs all around circumference
            step = 32
            ym = (y_top + y_bot) // 2
            for cx in range(step // 2, W, step):
                pts_outer = [
                    (cx, y_top + 15),
                    (cx + 13, ym),
                    (cx, y_bot - 15),
                    (cx - 13, ym),
                    (cx, y_top + 15),
                ]
                d.line(pts_outer, fill=gold, width=3)
                ed.line(pts_outer, fill=240, width=3)
                d.ellipse([cx - 7, ym - 15, cx + 7, ym + 15], outline=cream, width=2)
                ed.ellipse([cx - 7, ym - 15, cx + 7, ym + 15], outline=230, width=2)
                d.ellipse([cx - 3, ym - 3, cx + 3, ym + 3], fill=cream)
                ed.ellipse([cx - 3, ym - 3, cx + 3, ym + 3], fill=250)
                d.line([(cx - 13, ym), (cx - 16, ym - 10)], fill=accent, width=2)
                d.line([(cx + 13, ym), (cx + 16, ym - 10)], fill=accent, width=2)
                d.ellipse([cx - 16, y_top + 20, cx - 12, y_top + 24], fill=cream)
                d.ellipse([cx + 12, y_bot - 24, cx + 16, y_bot - 20], fill=cream)
                ed.ellipse([cx - 16, y_top + 20, cx - 12, y_top + 24], fill=225)
                ed.ellipse([cx + 12, y_bot - 24, cx + 16, y_bot - 20], fill=225)

    elif mode == "pocket":
        pad = 16
        d.rectangle([pad, pad, W - pad, H - pad], outline=dk, width=3)
        draw_dashed_stitch(
            d, ed,
            [(pad + 6, pad + 6), (W - pad - 6, pad + 6), (W - pad - 6, H - pad - 6), (pad + 6, H - pad - 6), (pad + 6, pad + 6)],
            sc, dash=6, gap=4, width=2,
        )

    return save_pbr_maps(key, img, emb, weave, rough_base=rough_base, detail_rough=rough_base - 0.12 if emb_border else rough_base - 0.06, normal_strength=1.28, tex_size=size)


def make_white_poplin_tex(key="trousers15_white_poplin", size=512):
    W, H = size, size
    weave = make_viscose_weave(H, W, seed=15910)
    soft_var = value_noise_2d(H, W, 12, 12, seed=15911) - 0.5
    base = (247, 248, 250)
    r = base[0] + (weave - 0.5) * 9.0 + soft_var * 4.0
    g = base[1] + (weave - 0.5) * 9.0 + soft_var * 4.0
    b = base[2] + (weave - 0.5) * 9.0 + soft_var * 4.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)
    cx = W // 2
    # Crisp shirt front placket vertical seams
    draw_dashed_stitch(d, ed, [(cx - 12, 0), (cx - 12, H)], (215, 218, 224, 180), dash=5, gap=4, width=2)
    draw_dashed_stitch(d, ed, [(cx + 12, 0), (cx + 12, H)], (215, 218, 224, 180), dash=5, gap=4, width=2)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.70, detail_rough=0.66, normal_strength=1.08, tex_size=size)


def make_white_knit_tex(key="trousers15_white_knit", size=512):
    W, H = size, size
    weave = make_ribbed_knit_weave(H, W, seed=15920, ribs_count=72.0)
    soft_var = value_noise_2d(H, W, 14, 14, seed=15921) - 0.5
    base = (246, 247, 249)
    r = base[0] + (weave - 0.5) * 12.0 + soft_var * 4.0
    g = base[1] + (weave - 0.5) * 12.0 + soft_var * 4.0
    b = base[2] + (weave - 0.5) * 12.0 + soft_var * 4.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)
    draw_dashed_stitch(d, ed, [(0, H - 12), (W, H - 12)], (214, 216, 222, 160), dash=5, gap=4, width=2)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.78, detail_rough=0.72, normal_strength=1.22, tex_size=size)


# ============================================================
# GENERATE ALL BATCH 15 PBR TEXTURE SETS
# ============================================================
TEX_WHITE_POPLIN = make_white_poplin_tex("trousers15_white_poplin")
TEX_WHITE_KNIT = make_white_knit_tex("trousers15_white_knit")

# 15-01 Tailored Formal Trousers — Warm Beige / Oatmeal Structured Tailoring Twill
TEX_01_Y = make_trouser_tex("tr15_01_tailored_y", (198, 182, 158), weave_kind="twill_fine", rough_base=0.74, seed=15101, mode="yoke")
TEX_01_L = make_trouser_tex("tr15_01_tailored_l", (198, 182, 158), weave_kind="twill_fine", rough_base=0.74, seed=15102, mode="leg", formal_crease=True)

# 15-02 Wide-Leg Trousers — Deep Midnight Navy Suiting Crepe-Twill
TEX_02_Y = make_trouser_tex("tr15_02_wide_y", (16, 30, 58), weave_kind="twill_fine", rough_base=0.73, seed=15201, mode="yoke")
TEX_02_L = make_trouser_tex("tr15_02_wide_l", (16, 30, 58), weave_kind="twill_fine", rough_base=0.73, seed=15202, mode="leg")

# 15-03 Palazzo Pants — Sage / Mint Green Flowing Viscose + Gold/Cream Embroidered Hem
TEX_03_Y = make_trouser_tex("tr15_03_palazzo_y", (142, 190, 166), weave_kind="viscose", rough_base=0.78, seed=15301, mode="yoke", gathered_waist=True)
TEX_03_L = make_trouser_tex("tr15_03_palazzo_l", (142, 190, 166), weave_kind="viscose", rough_base=0.78, seed=15302, mode="leg", emb_border=True)

# 15-04 Cargo Pants — Matte Olive Green Rugged Utility Twill
TEX_04_Y = make_trouser_tex("tr15_04_cargo_y", (88, 98, 72), weave_kind="twill_heavy", rough_base=0.85, seed=15401, mode="yoke", gathered_waist=True)
TEX_04_L = make_trouser_tex("tr15_04_cargo_l", (88, 98, 72), weave_kind="twill_heavy", rough_base=0.85, seed=15402, mode="leg")
TEX_04_P = make_trouser_tex("tr15_04_cargo_p", (84, 94, 68), weave_kind="twill_heavy", rough_base=0.85, seed=15403, mode="pocket")

# 15-05 Jogger Pants — Heather Grey Marled Soft Fleece + Ribbed Cuffs
TEX_05_Y = make_trouser_tex("tr15_05_jogger_y", (174, 178, 182), weave_kind="fleece", rough_base=0.88, seed=15501, mode="yoke", gathered_waist=True, heather_marl=True)
TEX_05_L = make_trouser_tex("tr15_05_jogger_l", (174, 178, 182), weave_kind="fleece", rough_base=0.88, seed=15502, mode="leg", heather_marl=True)
TEX_05_RIB = make_trouser_tex("tr15_05_jogger_rib", (166, 170, 175), weave_kind="rib", rough_base=0.88, seed=15503, mode="cuff", heather_marl=True)

# 15-06 Dhoti-Style Casual Pants — Warm Sand/Beige Soft Draped Cotton-Linen
TEX_06_Y = make_trouser_tex("tr15_06_dhoti_y", (206, 186, 158), weave_kind="viscose", rough_base=0.82, seed=15601, mode="yoke", gathered_waist=True)
TEX_06_L = make_trouser_tex("tr15_06_dhoti_l", (206, 186, 158), weave_kind="viscose", rough_base=0.82, seed=15602, mode="leg")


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
    roughness=0.80,
    metallic=0.0,
    sheen=0.18,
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


# Hardware / Trim & Reference Tops Materials
MAT_WHITE_POPLIN = make_garment_mat("Mat_Trousers15_WhitePoplin", roughness=0.70, sheen=0.22, tex_tuple=TEX_WHITE_POPLIN, normal_strength=0.45)
MAT_WHITE_KNIT = make_garment_mat("Mat_Trousers15_WhiteKnit", roughness=0.78, sheen=0.24, tex_tuple=TEX_WHITE_KNIT, normal_strength=0.48)
MAT_GOLD_BTN = make_garment_mat("Mat_Trousers15_GoldButton", (0.86, 0.72, 0.36), roughness=0.24, metallic=0.90, sheen=0.08)
MAT_PEARL_BTN = make_garment_mat("Mat_Trousers15_PearlButton", (0.94, 0.93, 0.90), roughness=0.26, metallic=0.06, sheen=0.24)
MAT_HORN_BTN = make_garment_mat("Mat_Trousers15_HornButton", (0.56, 0.44, 0.30), roughness=0.42, metallic=0.05, sheen=0.12)
MAT_SAGE_CORD = make_garment_mat("Mat_Trousers15_SageCord", (0.44, 0.62, 0.52), roughness=0.78, sheen=0.20)
MAT_OLIVE_CORD = make_garment_mat("Mat_Trousers15_OliveCord", (0.28, 0.32, 0.22), roughness=0.84, sheen=0.14)
MAT_GREY_CORD = make_garment_mat("Mat_Trousers15_GreyCord", (0.64, 0.66, 0.68), roughness=0.86, sheen=0.18)
MAT_SAND_CORD = make_garment_mat("Mat_Trousers15_SandCord", (0.72, 0.63, 0.50), roughness=0.80, sheen=0.18)

# Per-Design Bottom Materials
MAT_01_Y = make_garment_mat("Mat_Trousers15_01_TailoredYoke", roughness=0.74, sheen=0.20, tex_tuple=TEX_01_Y, normal_strength=0.50)
MAT_01_L = make_garment_mat("Mat_Trousers15_01_TailoredLeg", roughness=0.74, sheen=0.20, tex_tuple=TEX_01_L, normal_strength=0.54)

MAT_02_Y = make_garment_mat("Mat_Trousers15_02_NavyYoke", roughness=0.73, sheen=0.24, tex_tuple=TEX_02_Y, normal_strength=0.48)
MAT_02_L = make_garment_mat("Mat_Trousers15_02_NavyLeg", roughness=0.73, sheen=0.24, tex_tuple=TEX_02_L, normal_strength=0.50)

MAT_03_Y = make_garment_mat("Mat_Trousers15_03_PalazzoYoke", roughness=0.78, sheen=0.26, tex_tuple=TEX_03_Y, normal_strength=0.52)
MAT_03_L = make_garment_mat("Mat_Trousers15_03_PalazzoLeg", roughness=0.78, sheen=0.28, tex_tuple=TEX_03_L, normal_strength=0.60)

MAT_04_Y = make_garment_mat("Mat_Trousers15_04_CargoYoke", roughness=0.85, sheen=0.14, tex_tuple=TEX_04_Y, normal_strength=0.60)
MAT_04_L = make_garment_mat("Mat_Trousers15_04_CargoLeg", roughness=0.85, sheen=0.14, tex_tuple=TEX_04_L, normal_strength=0.60)
MAT_04_P = make_garment_mat("Mat_Trousers15_04_CargoPocket", roughness=0.85, sheen=0.14, tex_tuple=TEX_04_P, normal_strength=0.64)

MAT_05_Y = make_garment_mat("Mat_Trousers15_05_JoggerYoke", roughness=0.88, sheen=0.22, tex_tuple=TEX_05_Y, normal_strength=0.52)
MAT_05_L = make_garment_mat("Mat_Trousers15_05_JoggerLeg", roughness=0.88, sheen=0.22, tex_tuple=TEX_05_L, normal_strength=0.52)
MAT_05_RIB = make_garment_mat("Mat_Trousers15_05_JoggerRib", roughness=0.88, sheen=0.22, tex_tuple=TEX_05_RIB, normal_strength=0.68)

MAT_06_Y = make_garment_mat("Mat_Trousers15_06_DhotiYoke", roughness=0.82, sheen=0.22, tex_tuple=TEX_06_Y, normal_strength=0.52)
MAT_06_L = make_garment_mat("Mat_Trousers15_06_DhotiLeg", roughness=0.82, sheen=0.22, tex_tuple=TEX_06_L, normal_strength=0.56)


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


def create_tube_along_points(
    name,
    points_radii,
    mat,
    segs=32,
    cap_start=False,
    cap_end=False,
    subdiv=1,
    fold_amp=0.0,
    fold_freq=7.0,
    fold_z_start=0.55,
    crease_amp=0.0,
    ring_sculpt_fn=None,
):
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
        fold_t = smoothstep(fold_z_start, 0.08, p.z) if fold_amp > 0.0 else 0.0
        v_norm = idx / max(1, n_pts - 1)
        ring = []
        for i in range(segs):
            ang = 2.0 * math.pi * i / segs
            ca, sa = math.cos(ang), math.sin(ang)
            ripple = 1.0 + fold_amp * fold_t * (math.sin(ang * fold_freq) * 0.72 + math.sin(ang * (fold_freq * 2.0) + 0.9) * 0.28)
            if crease_amp > 0.0:
                # Crisp formal pressed crease along front (sa ~ 1/-1) and back
                crease_w = abs(sa) ** 10.0
                ripple += crease_amp * crease_w * smoothstep(0.84, 0.68, p.z)
            pos = p + side * (ca * rx * ripple) + up * (sa * ry * ripple)
            if ring_sculpt_fn is not None:
                pos = ring_sculpt_fn(pos, p, ang, ca, sa, v_norm)
            ring.append(bm.verts.new(pos))
        rings.append(ring)

    for si in range(n_pts - 1):
        r0, r1 = rings[si], rings[si + 1]
        # Top of tube (si=0) -> v=1.0 (y=0 in PIL), bottom hem (si=n-1) -> v=0.0 (y=H in PIL)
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


def create_pocket_box(name, center, size_xyz, mat, rot_z=0.0, taper_bottom=0.0, bevel_w=0.003):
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


def create_button_disc(name, pos, radius, thickness, mat, axis='Y'):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=1.0)
    for v in bm.verts:
        if axis == 'X':
            v.co.x = pos[0] + v.co.x * (thickness * 0.5)
            v.co.y = pos[1] + v.co.y * radius
            v.co.z = pos[2] + v.co.z * radius
        else:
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


def yoke_weights(co):
    x, z = co.x, co.z
    if z >= 0.925:
        return torso_weights(co)
    elif z > 0.735:
        return {"Hips": 1.0}
    else:
        side = "L" if x >= 0 else "R"
        return {f"Thigh_{side}": 1.0}


def trouser_leg_weights(side, hem_sway=0.0, sway_z_start=0.40):
    """Exact 1:1 sishna.glb leg skinning with optional gentle Skirt_* sway on wide/palazzo/dhoti drapes."""
    thigh = f"Thigh_{side}"
    shin = f"Shin_{side}"
    foot = f"Foot_{side}"

    def _fn(co):
        x, y, z = co.x, co.y, co.z
        if z >= 0.925:
            base = torso_weights(co)
        elif z > 0.735:
            base = {"Hips": 1.0}
        elif z > 0.405:
            base = {thigh: 1.0}
        elif z > 0.050:
            base = {shin: 1.0}
        else:
            base = {foot: 1.0}

        if hem_sway > 0.0 and z < sway_z_start:
            st = smoothstep(sway_z_start, 0.07, z) * hem_sway
            ang = math.atan2(y, x)
            wf = max(0.0, -math.sin(ang)) ** 1.4
            wb = max(0.0, math.sin(ang)) ** 1.4
            wl = max(0.0, math.cos(ang)) ** 1.4
            wr = max(0.0, -math.cos(ang)) ** 1.4
            ws = max(1e-5, wf + wb + wl + wr)
            res = {k: v * (1.0 - st) for k, v in base.items()}
            res["Skirt_Front"] = res.get("Skirt_Front", 0.0) + st * (wf / ws)
            res["Skirt_Back"] = res.get("Skirt_Back", 0.0) + st * (wb / ws)
            res["Skirt_L"] = res.get("Skirt_L", 0.0) + st * (wl / ws)
            res["Skirt_R"] = res.get("Skirt_R", 0.0) + st * (wr / ws)
            return res
        return base

    return _fn


def bust_offset(x, z, sa, amp=0.042):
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
# 3. REFERENCE-MATCHED TOPS (<name>__tank)
#    (1) Tucked White Button-Down Shirt w/ 3/4 Sleeves (15-01)
#    (2) Fitted White Scoop Tank Top (15-02, 15-04, 15-06)
#    (3) Fitted White Short-Sleeve Crop Tee (15-03, 15-05)
# ============================================================
def build_white_button_shirt(base_name):
    """Crisp white tucked-in button-down shirt with open collar & 3/4 rolled sleeves (15-01 reference)."""
    parts = []
    shirt_sec = [
        (0.968, 0.0, -0.004, 0.130, 0.088, 0.007, 0.008),
        (1.035, 0.0, -0.005, 0.147, 0.104, 0.009, 0.013),
        (1.115, 0.0, -0.005, 0.155, 0.108, 0.010, 0.014),
        (1.195, 0.0, -0.006, 0.163, 0.115, 0.010, 0.018),
        (1.275, 0.0, -0.004, 0.158, 0.100, 0.009, 0.012),
        (1.330, 0.0, -0.001, 0.152, 0.086, 0.007, 0.007),
        (1.362, 0.0,  0.002, 0.112, 0.068, 0.004, 0.004),
        (1.385, 0.0,  0.003, 0.064, 0.056, 0.002, 0.002),
    ]

    def sculpt_shirt(x, y, z, ca, sa):
        y += bust_offset(x, z, sa, amp=0.044)
        # Clean open V-collar plunge in front
        if z > 1.245 and sa < -0.15 and abs(x) < 0.062:
            t_top = smoothstep(1.245, 1.385, z)
            wv = smoothstep(0.062, 0.004, abs(x)) * smoothstep(-0.15, -0.65, sa)
            z -= 0.095 * wv * t_top
        return (x, y, z)

    body = create_loft_mesh(f"{base_name}_shirt_body", shirt_sec, MAT_WHITE_POPLIN, segs=64, subdiv=1, sculpt_fn=sculpt_shirt)
    assign_weights(body, torso_weights)
    parts.append(body)

    # 3D Folded Shirt Collar Stand & Open Lapel Points
    collar_pts = [
        ((-0.050, -0.060, 1.326), 0.009, 0.016),
        ((-0.064, -0.025, 1.362), 0.010, 0.018),
        ((-0.058,  0.032, 1.384), 0.010, 0.019),
        (( 0.000,  0.058, 1.392), 0.010, 0.019),
        (( 0.058,  0.032, 1.384), 0.010, 0.019),
        (( 0.064, -0.025, 1.362), 0.010, 0.018),
        (( 0.050, -0.060, 1.326), 0.009, 0.016),
    ]
    collar = create_tube_along_points(f"{base_name}_collar", collar_pts, MAT_WHITE_POPLIN, segs=12, cap_start=True, cap_end=True, subdiv=1)
    assign_weights(collar, torso_weights)
    parts.append(collar)

    # 3D Front Button Placket + Pearl Buttons
    for bi, bz in enumerate((1.245, 1.185, 1.125, 1.065, 1.010)):
        by = -0.118 - (0.014 if bz > 1.15 and bz < 1.24 else 0.0)
        btn = create_button_disc(f"{base_name}_sbtn_{bi}", (0.0, by, bz), 0.0046, 0.0028, MAT_PEARL_BTN)
        assign_weights(btn, torso_weights)
        parts.append(btn)

    # 3/4 Tailored Sleeves with Rolled-Up Cuff Band (Left & Right)
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        slv_pts = [
            ((sx * 0.136, 0.000, 1.318), 0.044, 0.046),
            ((sx * 0.168, 0.002, 1.258), 0.049, 0.051),
            ((sx * 0.194, 0.004, 1.150), 0.047, 0.049),
            ((sx * 0.214, 0.001, 1.030), 0.044, 0.046),
            ((sx * 0.228, -0.004, 0.945), 0.041, 0.043),
        ]
        slv = create_tube_along_points(f"{base_name}_slv_{sname}", slv_pts, MAT_WHITE_POPLIN, segs=24, subdiv=1)
        assign_weights(slv, arm_weights(sname))
        parts.append(slv)

        cuff_pts = [
            ((sx * 0.226, -0.003, 0.962), 0.045, 0.047),
            ((sx * 0.230, -0.005, 0.934), 0.044, 0.046),
        ]
        cuff = create_tube_along_points(f"{base_name}_scuff_{sname}", cuff_pts, MAT_WHITE_POPLIN, segs=24, subdiv=0)
        assign_weights(cuff, arm_weights(sname))
        parts.append(cuff)

    obj = join_objects(parts, f"{base_name}__tank")
    attach_armature(obj)
    return obj


def build_white_fitted_tank(base_name, tucked=True):
    """Crisp white fitted sleeveless scoop-neck tank top (15-02, 15-04, 15-06 reference)."""
    parts = []
    z_bot = 0.972 if tucked else 1.045
    tank_sec = [
        (z_bot, 0.0, -0.004, 0.129 if tucked else 0.144, 0.087 if tucked else 0.101, 0.007, 0.008),
        (1.055, 0.0, -0.005, 0.145, 0.102, 0.009, 0.012),
        (1.125, 0.0, -0.005, 0.150, 0.105, 0.009, 0.013),
        (1.195, 0.0, -0.007, 0.159, 0.112, 0.009, 0.017),
        (1.275, 0.0, -0.004, 0.152, 0.097, 0.008, 0.011),
        (1.324, 0.0, -0.001, 0.143, 0.082, 0.006, 0.006),
        (1.350, 0.0,  0.001, 0.126, 0.071, 0.004, 0.004),
        (1.362, 0.0,  0.002, 0.103, 0.063, 0.003, 0.003),
    ]

    def sculpt_tank(x, y, z, ca, sa):
        y += bust_offset(x, z, sa, amp=0.044)
        if z > 1.19:
            t_top = smoothstep(1.19, 1.362, z)
            if sa < -0.10 and abs(x) < 0.096:
                wf = smoothstep(0.096, 0.008, abs(x)) * smoothstep(-0.10, -0.54, sa)
                z -= 0.142 * wf * t_top
            elif sa > 0.12 and abs(x) < 0.092:
                wb = smoothstep(0.092, 0.008, abs(x)) * smoothstep(0.12, 0.56, sa)
                z -= 0.112 * wb * t_top
            if abs(ca) > 0.56:
                wa = smoothstep(0.56, 0.94, abs(ca)) * t_top
                z -= 0.092 * wa
        return (x, y, z)

    tank = create_loft_mesh(f"{base_name}_tank_body", tank_sec, MAT_WHITE_KNIT, segs=64, subdiv=1, sculpt_fn=sculpt_tank)
    assign_weights(tank, torso_weights)
    parts.append(tank)

    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        strap_pts = [
            ((sx * 0.096, -0.068, 1.286), 0.018, 0.0052),
            ((sx * 0.102, -0.042, 1.332), 0.019, 0.0052),
            ((sx * 0.104, -0.004, 1.357), 0.019, 0.0052),
            ((sx * 0.100,  0.036, 1.342), 0.019, 0.0052),
            ((sx * 0.092,  0.068, 1.298), 0.018, 0.0052),
        ]
        strap = create_tube_along_points(f"{base_name}_strap_{sname}", strap_pts, MAT_WHITE_KNIT, segs=14, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(strap, torso_weights)
        parts.append(strap)

    obj = join_objects(parts, f"{base_name}__tank")
    attach_armature(obj)
    return obj


def build_white_crop_tee(base_name):
    """Crisp white fitted short-sleeve crop t-shirt (15-03 Palazzo & 15-05 Jogger reference)."""
    parts = []
    tee_sec = [
        (1.032, 0.0, -0.005, 0.145, 0.102, 0.009, 0.012),
        (1.110, 0.0, -0.005, 0.151, 0.106, 0.009, 0.013),
        (1.195, 0.0, -0.007, 0.160, 0.113, 0.009, 0.017),
        (1.275, 0.0, -0.004, 0.155, 0.098, 0.008, 0.011),
        (1.332, 0.0, -0.001, 0.148, 0.084, 0.006, 0.006),
        (1.362, 0.0,  0.002, 0.110, 0.066, 0.004, 0.004),
    ]

    def sculpt_tee(x, y, z, ca, sa):
        y += bust_offset(x, z, sa, amp=0.044)
        if z > 1.26 and sa < -0.10 and abs(x) < 0.086:
            t_top = smoothstep(1.26, 1.362, z)
            wf = smoothstep(0.086, 0.008, abs(x)) * smoothstep(-0.10, -0.58, sa)
            z -= 0.072 * wf * t_top
        return (x, y, z)

    body = create_loft_mesh(f"{base_name}_tee_body", tee_sec, MAT_WHITE_KNIT, segs=64, subdiv=1, sculpt_fn=sculpt_tee)
    assign_weights(body, torso_weights)
    parts.append(body)

    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        slv_pts = [
            ((sx * 0.136, 0.000, 1.318), 0.043, 0.045),
            ((sx * 0.165, 0.002, 1.266), 0.048, 0.050),
            ((sx * 0.183, 0.003, 1.202), 0.046, 0.048),
        ]
        slv = create_tube_along_points(f"{base_name}_tslv_{sname}", slv_pts, MAT_WHITE_KNIT, segs=22, subdiv=1)
        assign_weights(slv, arm_weights(sname))
        parts.append(slv)

    obj = join_objects(parts, f"{base_name}__tank")
    attach_armature(obj)
    return obj


# ============================================================
# 4. DRAWSTRING BOW & WAISTBAND HELPERS
# ============================================================
def add_drawstring_tie(parts, name, z_waist, cord_mat, y_front=-0.102):
    """Adds a realistic 3D knotted drawstring waistband bow with hanging cord ends."""
    knot = create_button_disc(f"{name}_knot", (0.0, y_front, z_waist - 0.017), 0.0065, 0.007, cord_mat)
    assign_weights(knot, torso_weights)
    parts.append(knot)

    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        # Hanging tie cord
        cord_pts = [
            ((sx * 0.004, y_front - 0.002, z_waist - 0.019), 0.0024, 0.0024),
            ((sx * 0.012, y_front - 0.006, z_waist - 0.068), 0.0023, 0.0023),
            ((sx * 0.016, y_front - 0.008, z_waist - 0.125), 0.0021, 0.0021),
        ]
        cord = create_tube_along_points(f"{name}_cord_{sname}", cord_pts, cord_mat, segs=8, cap_start=True, cap_end=True, subdiv=0)
        assign_weights(cord, yoke_weights)
        parts.append(cord)

        # Small soft bow loop
        loop_pts = [
            ((0.0, y_front - 0.002, z_waist - 0.016), 0.0022, 0.0022),
            ((sx * 0.018, y_front - 0.007, z_waist - 0.008), 0.0024, 0.0024),
            ((sx * 0.024, y_front - 0.006, z_waist - 0.022), 0.0024, 0.0024),
            ((0.0, y_front - 0.002, z_waist - 0.019), 0.0022, 0.0022),
        ]
        loop = create_tube_along_points(f"{name}_bow_{sname}", loop_pts, cord_mat, segs=8, cap_start=True, cap_end=True, subdiv=0)
        assign_weights(loop, torso_weights)
        parts.append(loop)


def build_base_yoke_and_waistband(
    parts,
    name,
    yoke_mat,
    z_waist=0.986,
    hip_ease=1.0,
    waist_style="tailored",  # "tailored" | "wide_pleat" | "elastic_drawstring"
    btn_mat=MAT_HORN_BTN,
    cord_mat=None,
):
    hip_rx = 0.172 * hip_ease
    hip_ry = 0.112 * hip_ease

    def sculpt_yoke(x, y, z, ca, sa):
        if waist_style == "wide_pleat" and sa < -0.15:
            # Two crisp tailored front pleats descending from the high waistband on each side
            p_env = smoothstep(0.79, 0.94, z) * smoothstep(-0.15, -0.55, sa)
            for px in (-0.068, -0.036, 0.036, 0.068):
                d2 = ((x - px) / 0.014) ** 2
                if d2 < 2.2:
                    y -= math.exp(-d2) * 0.0065 * p_env
        elif waist_style == "elastic_drawstring":
            # Soft circumferential gathers below elastic casing
            g_env = smoothstep(0.83, z_waist - 0.025, z)
            ang = math.atan2(sa, ca)
            ripple = math.sin(ang * 22.0) * 0.0026 * g_env
            x += ca * ripple
            y += sa * ripple
        return (x, y, z)

    yoke_sec = [
        (0.768, 0.0,  0.005, hip_rx * 0.72, hip_ry * 0.70, 0.012, 0.005),
        (0.805, 0.0,  0.006, hip_rx * 0.93, hip_ry * 0.92, 0.028, 0.008),
        (0.848, 0.0,  0.005, hip_rx * 1.01, hip_ry * 1.01, 0.036, 0.010),
        (0.892, 0.0,  0.004, hip_rx * 1.01, hip_ry * 1.02, 0.034, 0.010),
        (0.934, 0.0,  0.001, 0.153 * (0.98 + 0.02 * hip_ease), 0.101 * (0.98 + 0.02 * hip_ease), 0.018, 0.008),
        (z_waist - 0.030, 0.0, -0.003, 0.136, 0.093, 0.010, 0.008),
        (z_waist,         0.0, -0.004, 0.132, 0.090, 0.008, 0.008),
    ]
    yoke = create_loft_mesh(f"{name}_yoke", yoke_sec, yoke_mat, segs=60, subdiv=1, sculpt_fn=sculpt_yoke)
    assign_weights(yoke, yoke_weights)
    parts.append(yoke)

    # Raised 3D Waistband
    wb_sec = [
        (z_waist - 0.036, 0.0, -0.003, 0.139, 0.096, 0.010, 0.009),
        (z_waist - 0.018, 0.0, -0.004, 0.137, 0.095, 0.009, 0.009),
        (z_waist + 0.003, 0.0, -0.004, 0.134, 0.092, 0.008, 0.008),
    ]
    wb = create_loft_mesh(f"{name}_waistband", wb_sec, yoke_mat, segs=56, subdiv=0)
    assign_weights(wb, torso_weights)
    parts.append(wb)

    if waist_style == "tailored":
        # Concealed fly placket + 5 tailored belt loops
        fly_pts = [
            ((0.003, -0.104, z_waist - 0.032), 0.010, 0.0030),
            ((0.003, -0.111, z_waist - 0.090), 0.010, 0.0030),
            ((0.002, -0.114, z_waist - 0.145), 0.008, 0.0026),
        ]
        fly = create_tube_along_points(f"{name}_fly", fly_pts, yoke_mat, segs=10, cap_start=True, cap_end=True, subdiv=0)
        assign_weights(fly, yoke_weights)
        parts.append(fly)

        for li, ang_deg in enumerate((-62, -22, 22, 62, 180)):
            ang = math.radians(ang_deg - 90)
            ca, sa = math.cos(ang), math.sin(ang)
            lx = 0.140 * ca
            ly = -0.003 + 0.098 * sa + (0.008 if sa > 0 else -0.008)
            lp_pts = [
                ((lx, ly, z_waist - 0.037), 0.0044, 0.0028),
                ((lx * 1.020, ly * 1.020, z_waist - 0.017), 0.0044, 0.0030),
                ((lx, ly, z_waist + 0.002), 0.0044, 0.0028),
            ]
            lp = create_tube_along_points(f"{name}_bloop_{li}", lp_pts, yoke_mat, segs=8, cap_start=True, cap_end=True, subdiv=0)
            assign_weights(lp, torso_weights)
            parts.append(lp)

        # Subtle rear welt pocket buttons
        for sx, sname in ((1.0, "L"), (-1.0, "R")):
            wbtn = create_button_disc(f"{name}_welt_btn_{sname}", (sx * 0.070, 0.126, z_waist - 0.088), 0.0040, 0.0024, btn_mat)
            assign_weights(wbtn, yoke_weights)
            parts.append(wbtn)

    elif waist_style == "wide_pleat":
        # Prominent gold waist button at center front (matching 15-02 reference!)
        btn = create_button_disc(f"{name}_gold_btn", (0.0, -0.105, z_waist - 0.017), 0.0082, 0.0052, btn_mat)
        assign_weights(btn, torso_weights)
        parts.append(btn)

    elif waist_style == "elastic_drawstring" and cord_mat is not None:
        add_drawstring_tie(parts, name, z_waist, cord_mat, y_front=-0.104)


# ============================================================
# 5. BUILD ALL SIX DISTINCT BATCH 15 TROUSERS & CASUAL BOTTOMS
# ============================================================

# ------------------------------------------------------------
# 15-01 TAILORED FORMAL TROUSERS (Warm Beige + White Button-Down Shirt)
# ------------------------------------------------------------
def build_01_tailored():
    name = "trousers_01_tailored"
    parts = []
    build_base_yoke_and_waistband(parts, name, MAT_01_Y, z_waist=0.986, hip_ease=1.005, waist_style="tailored", btn_mat=MAT_HORN_BTN)

    # Smart straight-to-gently-tapered formal trouser legs with crisp front/back pressed creases
    profile = [
        # (z,     dx_out,  cy,     rx,     ry)
        (0.895,  0.004,   0.004,  0.085,  0.090),
        (0.745,  0.005,   0.002,  0.079,  0.083),
        (0.585,  0.005,  -0.001,  0.071,  0.075),
        (0.465,  0.005,  -0.002,  0.066,  0.070),
        (0.390,  0.005,   0.003,  0.064,  0.068),
        (0.300,  0.005,   0.009,  0.062,  0.066),
        (0.190,  0.004,   0.010,  0.058,  0.062),
        (0.096,  0.004,   0.010,  0.055,  0.059),
    ]
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        pts = [((sx * (0.086 + dx), cy, z), rx, ry) for z, dx, cy, rx, ry in profile]
        leg = create_tube_along_points(
            f"{name}_leg_{sname}", pts, MAT_01_L, segs=36, subdiv=1,
            fold_amp=0.0, crease_amp=0.065,
        )
        assign_weights(leg, trouser_leg_weights(sname, hem_sway=0.02, sway_z_start=0.26))
        parts.append(leg)

    bottom_obj = join_objects(parts, name)
    attach_armature(bottom_obj)
    top_obj = build_white_button_shirt(name)
    return bottom_obj, top_obj


# ------------------------------------------------------------
# 15-02 WIDE-LEG TROUSERS (Deep Navy + Gold Waist Button + White Tank)
# ------------------------------------------------------------
def build_02_wide_leg():
    name = "trousers_02_wide_leg"
    parts = []
    build_base_yoke_and_waistband(parts, name, MAT_02_Y, z_waist=0.992, hip_ease=1.05, waist_style="wide_pleat", btn_mat=MAT_GOLD_BTN)

    # High-waisted dramatically wide sweeping tailored trousers
    profile = [
        (0.895,  0.004,   0.004,  0.088,  0.095),
        (0.755,  0.013,   0.002,  0.098,  0.105),
        (0.585,  0.022,   0.000,  0.108,  0.115),
        (0.460,  0.028,   0.000,  0.115,  0.123),
        (0.360,  0.032,   0.004,  0.122,  0.130),
        (0.250,  0.036,   0.008,  0.129,  0.138),
        (0.155,  0.039,   0.009,  0.135,  0.145),
        (0.068,  0.042,   0.009,  0.140,  0.150),
    ]
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        pts = [((sx * (0.086 + dx), cy, z), rx, ry) for z, dx, cy, rx, ry in profile]
        leg = create_tube_along_points(
            f"{name}_leg_{sname}", pts, MAT_02_L, segs=36, subdiv=1,
            fold_amp=0.022, fold_freq=7.0, fold_z_start=0.68,
        )
        assign_weights(leg, trouser_leg_weights(sname, hem_sway=0.14, sway_z_start=0.46))
        parts.append(leg)

    bottom_obj = join_objects(parts, name)
    attach_armature(bottom_obj)
    top_obj = build_white_fitted_tank(name, tucked=True)
    return bottom_obj, top_obj


# ------------------------------------------------------------
# 15-03 PALAZZO PANTS (Sage/Mint Green + Gold Embroidered Hem + White Crop Tee)
# ------------------------------------------------------------
def build_03_palazzo():
    name = "trousers_03_palazzo"
    parts = []
    build_base_yoke_and_waistband(parts, name, MAT_03_Y, z_waist=0.988, hip_ease=1.06, waist_style="elastic_drawstring", cord_mat=MAT_SAGE_CORD)

    # Extremely flowing, voluminous A-line palazzo legs with graceful vertical drape folds
    profile = [
        (0.895,  0.005,   0.004,  0.090,  0.096),
        (0.755,  0.015,   0.002,  0.104,  0.111),
        (0.585,  0.026,   0.000,  0.118,  0.125),
        (0.455,  0.033,   0.000,  0.128,  0.136),
        (0.350,  0.039,   0.004,  0.136,  0.145),
        (0.240,  0.044,   0.008,  0.144,  0.154),
        (0.145,  0.048,   0.009,  0.150,  0.160),
        (0.066,  0.052,   0.009,  0.155,  0.166),
    ]
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        pts = [((sx * (0.086 + dx), cy, z), rx, ry) for z, dx, cy, rx, ry in profile]
        leg = create_tube_along_points(
            f"{name}_leg_{sname}", pts, MAT_03_L, segs=40, subdiv=1,
            fold_amp=0.036, fold_freq=8.0, fold_z_start=0.76,
        )
        assign_weights(leg, trouser_leg_weights(sname, hem_sway=0.18, sway_z_start=0.54))
        parts.append(leg)

    bottom_obj = join_objects(parts, name)
    attach_armature(bottom_obj)
    top_obj = build_white_crop_tee(name)
    return bottom_obj, top_obj


# ------------------------------------------------------------
# 15-04 CARGO PANTS (Olive Green Utility Twill + 3D Flap Pockets + Cuffs + White Tank)
# ------------------------------------------------------------
def build_04_cargo():
    name = "trousers_04_cargo"
    parts = []
    build_base_yoke_and_waistband(parts, name, MAT_04_Y, z_waist=0.986, hip_ease=1.04, waist_style="elastic_drawstring", cord_mat=MAT_OLIVE_CORD)

    # Relaxed utility cargo legs gathering cleanly into elasticated ankle cuffs
    profile = [
        (0.895,  0.004,   0.004,  0.087,  0.093),
        (0.745,  0.009,   0.002,  0.086,  0.090),
        (0.585,  0.011,   0.000,  0.083,  0.087),
        (0.465,  0.011,   0.000,  0.079,  0.083),
        (0.380,  0.010,   0.004,  0.077,  0.081),
        (0.275,  0.009,   0.009,  0.074,  0.078),
        (0.165,  0.008,   0.010,  0.068,  0.072),
        (0.120,  0.005,   0.010,  0.056,  0.060),
    ]
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        pts = [((sx * (0.086 + dx), cy, z), rx, ry) for z, dx, cy, rx, ry in profile]
        leg = create_tube_along_points(
            f"{name}_leg_{sname}", pts, MAT_04_L, segs=32, subdiv=1,
            fold_amp=0.016, fold_freq=7.0, fold_z_start=0.28,
        )
        assign_weights(leg, trouser_leg_weights(sname, hem_sway=0.02, sway_z_start=0.24))
        parts.append(leg)

        # Prominent 3D pleated outer-thigh utility cargo pockets with overhanging flaps
        px = sx * (0.086 + 0.011 + 0.081 + 0.003)
        p_pouch = create_pocket_box(f"{name}_cargo_pouch_{sname}", (px, 0.000, 0.595), (0.022, 0.106, 0.150), MAT_04_P, bevel_w=0.0040)
        assign_weights(p_pouch, trouser_leg_weights(sname, hem_sway=0.0))
        parts.append(p_pouch)

        p_pleat = create_pocket_box(f"{name}_cargo_pleat_{sname}", (px + sx * 0.010, 0.000, 0.585), (0.006, 0.024, 0.122), MAT_04_Y, bevel_w=0.0018)
        assign_weights(p_pleat, trouser_leg_weights(sname, hem_sway=0.0))
        parts.append(p_pleat)

        p_flap = create_pocket_box(f"{name}_cargo_flap_{sname}", (px + sx * 0.003, 0.000, 0.665), (0.021, 0.110, 0.042), MAT_04_P, bevel_w=0.0032)
        assign_weights(p_flap, trouser_leg_weights(sname, hem_sway=0.0))
        parts.append(p_flap)

        # Rear flap pockets on glutes (matching 15-04 back view!)
        bp_flap = create_pocket_box(
            f"{name}_back_flap_{sname}",
            (sx * 0.072, 0.124, 0.902),
            (0.084, 0.012, 0.032),
            MAT_04_P,
            rot_z=-sx * 0.24,
            bevel_w=0.0024,
        )
        assign_weights(bp_flap, yoke_weights)
        parts.append(bp_flap)

        # Elasticated ankle cuffs
        cuff_pts = [
            ((sx * 0.091, 0.010, 0.124), 0.052, 0.056),
            ((sx * 0.089, 0.010, 0.112), 0.043, 0.047),
            ((sx * 0.087, 0.010, 0.096), 0.040, 0.044),
            ((sx * 0.086, 0.010, 0.086), 0.039, 0.043),
        ]
        cuff = create_tube_along_points(f"{name}_cuff_{sname}", cuff_pts, MAT_04_Y, segs=28, subdiv=1)
        assign_weights(cuff, trouser_leg_weights(sname, hem_sway=0.0))
        parts.append(cuff)

    bottom_obj = join_objects(parts, name)
    attach_armature(bottom_obj)
    top_obj = build_white_fitted_tank(name, tucked=True)
    return bottom_obj, top_obj


# ------------------------------------------------------------
# 15-05 JOGGER PANTS (Heather Grey Fleece + Ribbed Cuffs + White Crop Tee)
# ------------------------------------------------------------
def build_05_jogger():
    name = "trousers_05_jogger"
    parts = []
    build_base_yoke_and_waistband(parts, name, MAT_05_Y, z_waist=0.986, hip_ease=1.03, waist_style="elastic_drawstring", cord_mat=MAT_GREY_CORD)

    # Relaxed cozy fleece thighs tapering smoothly to snug ribbed ankle cuffs
    profile = [
        (0.895,  0.004,   0.004,  0.087,  0.093),
        (0.745,  0.006,   0.002,  0.083,  0.087),
        (0.585,  0.006,   0.000,  0.076,  0.080),
        (0.465,  0.005,  -0.001,  0.068,  0.072),
        (0.380,  0.004,   0.004,  0.065,  0.069),
        (0.275,  0.003,   0.009,  0.062,  0.066),
        (0.175,  0.002,   0.010,  0.056,  0.060),
        (0.132,  0.001,   0.010,  0.049,  0.053),
    ]
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        pts = [((sx * (0.086 + dx), cy, z), rx, ry) for z, dx, cy, rx, ry in profile]
        leg = create_tube_along_points(
            f"{name}_leg_{sname}", pts, MAT_05_L, segs=32, subdiv=1,
            fold_amp=0.012, fold_freq=6.0, fold_z_start=0.26,
        )
        assign_weights(leg, trouser_leg_weights(sname, hem_sway=0.0))
        parts.append(leg)

        # Tall vertical-ribbed jogger ankle cuff (distinctive feature of 15-05!)
        cuff_pts = [
            ((sx * 0.087, 0.010, 0.136), 0.046, 0.050),
            ((sx * 0.086, 0.010, 0.118), 0.041, 0.045),
            ((sx * 0.086, 0.010, 0.100), 0.039, 0.043),
            ((sx * 0.086, 0.010, 0.086), 0.038, 0.042),
        ]
        cuff = create_tube_along_points(f"{name}_ribcuff_{sname}", cuff_pts, MAT_05_RIB, segs=28, subdiv=1)
        assign_weights(cuff, trouser_leg_weights(sname, hem_sway=0.0))
        parts.append(cuff)

    bottom_obj = join_objects(parts, name)
    attach_armature(bottom_obj)
    top_obj = build_white_crop_tee(name)
    return bottom_obj, top_obj


# ------------------------------------------------------------
# 15-06 DHOTI-STYLE CASUAL PANTS (Warm Sand + Cascading Cowl Drapes + Buttoned Cuffs)
# ------------------------------------------------------------
def build_06_dhoti():
    name = "trousers_06_dhoti"
    parts = []
    build_base_yoke_and_waistband(parts, name, MAT_06_Y, z_waist=0.988, hip_ease=1.06, waist_style="elastic_drawstring", cord_mat=MAT_SAND_CORD)

    # Billowing dhoti-style legs: dramatically full on outer thighs/knees, tapering sharply to snug buttoned cuffs!
    profile = [
        (0.895,  0.005,   0.004,  0.091,  0.098),
        (0.770,  0.018,   0.004,  0.108,  0.116),
        (0.640,  0.026,   0.004,  0.118,  0.125),
        (0.510,  0.024,   0.004,  0.112,  0.120),
        (0.395,  0.016,   0.006,  0.090,  0.098),
        (0.285,  0.006,   0.009,  0.068,  0.074),
        (0.185,  0.002,   0.010,  0.053,  0.058),
        (0.118,  0.000,   0.010,  0.045,  0.049),
    ]
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        pts = [((sx * (0.086 + dx), cy, z), rx, ry) for z, dx, cy, rx, ry in profile]

        def dhoti_sculpt(pos, p, ang, ca, sa, v_norm, sx=sx):
            # Sculpt crisp diagonal cascading U-shaped cowl pleats on front/outer thigh/knee
            mid_env = math.sin(max(0.0, min(1.0, (v_norm - 0.04) / 0.72)) * math.pi) ** 1.15
            outer_w = max(0.0, sx * ca) ** 1.2
            cowl_phase = v_norm * 18.0 - outer_w * 4.5
            cowl_wave = math.sin(cowl_phase) * 0.015 * mid_env * (0.55 + 0.45 * outer_w)
            out_dir = Vector((pos.x - p.x, pos.y - p.y, 0.0))
            if out_dir.length > 1e-5:
                out_dir.normalize()
                pos = pos + out_dir * (cowl_wave + 0.012 * mid_env * outer_w)
            return pos

        leg = create_tube_along_points(
            f"{name}_leg_{sname}", pts, MAT_06_L, segs=44, subdiv=1,
            fold_amp=0.024, fold_freq=8.0, fold_z_start=0.84,
            ring_sculpt_fn=dhoti_sculpt,
        )
        assign_weights(leg, trouser_leg_weights(sname, hem_sway=0.11, sway_z_start=0.66))
        parts.append(leg)

        # Layered 3D sweeping outer cowl drape fold (gives authentic overlapping dhoti silhouette!)
        drape_pts = [
            ((sx * 0.135, -0.032, 0.905), 0.022, 0.044),
            ((sx * 0.184, -0.026, 0.750), 0.032, 0.068),
            ((sx * 0.204, -0.014, 0.580), 0.036, 0.078),
            ((sx * 0.176,  0.000, 0.435), 0.028, 0.062),
            ((sx * 0.122,  0.008, 0.315), 0.016, 0.038),
        ]
        drape = create_tube_along_points(f"{name}_cowl_{sname}", drape_pts, MAT_06_L, segs=22, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(drape, trouser_leg_weights(sname, hem_sway=0.14, sway_z_start=0.72))
        parts.append(drape)

        # Tapered ankle cuff band with small outer-ankle button (matching 15-06 side view!)
        cuff_pts = [
            ((sx * 0.086, 0.010, 0.122), 0.045, 0.049),
            ((sx * 0.086, 0.010, 0.104), 0.042, 0.046),
            ((sx * 0.086, 0.010, 0.090), 0.040, 0.044),
        ]
        cuff = create_tube_along_points(f"{name}_dcuff_{sname}", cuff_pts, MAT_06_Y, segs=28, subdiv=1)
        assign_weights(cuff, trouser_leg_weights(sname, hem_sway=0.0))
        parts.append(cuff)

        abtn = create_button_disc(f"{name}_ankle_btn_{sname}", (sx * (0.086 + 0.044), 0.010, 0.106), 0.0052, 0.0036, MAT_HORN_BTN, axis='X')
        assign_weights(abtn, trouser_leg_weights(sname, hem_sway=0.0))
        parts.append(abtn)

    bottom_obj = join_objects(parts, name)
    attach_armature(bottom_obj)
    top_obj = build_white_fitted_tank(name, tucked=True)
    return bottom_obj, top_obj


outfit_01 = build_01_tailored()
outfit_02 = build_02_wide_leg()
outfit_03 = build_03_palazzo()
outfit_04 = build_04_cargo()
outfit_05 = build_05_jogger()
outfit_06 = build_06_dhoti()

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
print(f"Exported Batch 15 Trousers & Casual Bottoms GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 6. RENDER BALANCED STUDIO 3D THUMBNAILS (3x2 ATLAS)
# ============================================================
OUTFIT_NAMES = [
    "trousers_01_tailored",
    "trousers_02_wide_leg",
    "trousers_03_palazzo",
    "trousers_04_cargo",
    "trousers_05_jogger",
    "trousers_06_dhoti",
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

world = bpy.data.worlds.new("TrousersThumbWorld")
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
cam_o.location = Vector((0.24, -2.96, 0.90))
look_dir = Vector((0.0, 0.0, 0.80)) - cam_o.location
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
    if o.type == 'MESH' and o.name.startswith("trousers_"):
        base_name = o.name.split(".")[0]
        outfit_objs[base_name] = o
        o.hide_render = True
        o.hide_viewport = True

COLS, ROWS = 3, 2
atlas = Image.new("RGBA", (COLS * TILE_W, ROWS * TILE_H), (0, 0, 0, 0))

for idx, sname in enumerate(OUTFIT_NAMES):
    tank_key = f"{sname}__tank"
    for k, obj in outfit_objs.items():
        show = (k == sname or k == tank_key)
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
print(f"Saved Batch 15 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")
