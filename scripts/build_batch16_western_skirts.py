"""
Build Batch 16 — Western Skirts (6 unique, wearable, fully rigged 3D skirt outfits)
into assets/models/clothing/batch16_western_skirts.glb, using Sishna's exact 33-bone
SishnaRig armature and anatomical body measurements with guaranteed positive clearance,
1:1 hip/thigh/skirt-physics skinning, distinct 3D construction, and per-silhouette cloth physics.

Six Unique Designs (matching Batch 16 reference collage):
1. 16-01 Pleated Mini Skirt (skirt_01_pleated_mini):
   Pastel pink/rose tartan plaid knife-pleated mini skirt with fitted matching waistband,
   24 crisp radial 3D knife pleats flaring into a preppy mini silhouette, and woven tartan twill,
   paired with a crisp white fitted sleeveless scoop-neck tank top.
2. 16-02 A-Line Skirt (skirt_02_a_line):
   Classic indigo washed denim button-front A-line mini skirt with structured waistband,
   centre-front overlapping button placket, 6 metallic antique-brass buttons, ochre contrast
   topstitching, and structured A-line trapezoid silhouette, paired with a white fitted tank top.
3. 16-03 Pencil Skirt (skirt_03_pencil):
   Sleek jet-black high-waisted knee-length tailored pencil skirt with contoured hip/thigh fit,
   real 3D centre-back walking slit, matte wool-crepe suiting, and tailored darts,
   paired with a crisp white fitted V-neck sleeveless blouse.
4. 16-04 Circular Skater Skirt (skirt_04_circular_skater):
   Powder-blue full 360-degree circular skater mini skirt with fitted waistband, generous circular
   volume, and 10 soft billowing radial godet folds in bouncy crepe-jersey, paired with a white tank top.
5. 16-05 Tiered Maxi Skirt (skirt_05_tiered_maxi):
   Cream/warm-peach vintage ditsy-floral 4-tier maxi skirt constructed from 4 separate overlapping
   horizontal gathered tiers with crisp ruffle seam steps flowing to the ankle, paired with a white crop tank.
6. 16-06 Asymmetrical Long Skirt (skirt_06_asymmetrical_long):
   Olive-green high-low asymmetrical draped wrap maxi skirt with a sweeping high-front / ankle-back
   hemline and a separate overlapping 3D front-left wrap panel with a cascading waterfall ruffle flounce,
   paired with a white fitted tank top.

Each design exports its reference-matched top (<name>__tank) while keeping the skirt mesh
independent so it can be paired seamlessly with existing tops in Wardrobe.

Also renders a 3x2 studio thumbnail atlas of Sishna wearing each of the 6 actual 3D outfits
to assets/ui/western_skirts_batch16_thumbs.png.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch16_skirts_tex"
TMP_THUMBS = "/tmp/batch16_skirts_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch16_western_skirts.glb"
OUT_ATLAS = "/workspace/assets/ui/western_skirts_batch16_thumbs.png"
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


def make_twill_weave(h, w, seed=16001, fine=True):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    freq = 3.2 if fine else 2.0
    twill = np.sin((xx * 1.15 + yy * 1.35) * freq) * 0.5 + 0.5
    grain = value_noise_2d(h, w, 140, 140, seed=seed)
    slub = value_noise_2d(h, w, 36, 170, seed=seed + 1)
    return np.clip(twill * 0.48 + grain * 0.32 + slub * 0.20, 0.0, 1.0)


def make_crepe_weave(h, w, seed=16011):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    plain = (np.sin(xx * 3.4) * 0.5 + 0.5) * 0.5 + (np.sin(yy * 3.4) * 0.5 + 0.5) * 0.5
    pebble = value_noise_2d(h, w, 190, 190, seed=seed)
    soft = value_noise_2d(h, w, 72, 72, seed=seed + 1)
    return np.clip(plain * 0.30 + pebble * 0.45 + soft * 0.25, 0.0, 1.0)


def make_ribbed_knit_weave(h, w, seed=16901, ribs_count=72.0):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    ribs = np.sin(xx / w * math.pi * 2.0 * ribs_count) * 0.5 + 0.5
    micro = value_noise_2d(h, w, 150, 150, seed=seed)
    return np.clip(ribs * 0.64 + micro * 0.36, 0.0, 1.0)


def save_pbr_maps(key, img, detail_mask_img, weave, rough_base=0.78, detail_rough=0.64, normal_strength=1.18, tex_size=512):
    albedo_file = f"{key}_albedo.png"
    normal_file = f"{key}_normal.png"
    rough_file = f"{key}_rough.png"
    img.save(os.path.join(TMP_TEX, albedo_file))

    d_arr = np.asarray(detail_mask_img.resize((tex_size, tex_size), Image.BILINEAR), dtype=np.float32) / 255.0
    w_arr = np.asarray(
        Image.fromarray(np.clip(weave * 255.0, 0, 255).astype(np.uint8), mode="L").resize((tex_size, tex_size), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0

    h_comb = np.clip(w_arr * 0.56 + d_arr * 0.44, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    rough = np.clip(rough_base * (1.0 - d_arr * 0.24) + detail_rough * (d_arr * 0.24) + (0.5 - w_arr) * 0.06, 0.36, 0.95)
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


# ---- 1. PINK TARTAN PLAID TEXTURE (16-01 PLEATED MINI SKIRT) ----
def make_pink_tartan_tex(key="skirt16_01_tartan", size=512):
    W, H = size, size
    weave = make_twill_weave(H, W, seed=16101, fine=True)
    # Base blush-pink woven tartan
    base = np.zeros((H, W, 3), dtype=np.float32)
    base[:, :, 0] = 236.0
    base[:, :, 1] = 192.0
    base[:, :, 2] = 204.0

    # Tileable tartan sett (repeats 4x horizontally, 3x vertically)
    def sett_band(coord, period):
        return (coord % period) / period

    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    ux = sett_band(xx, W / 5.0)
    uy = sett_band(yy, H / 3.0)

    def blend_stripe(arr, mask, col, alpha):
        m = mask[:, :, None] * alpha
        return arr * (1.0 - m) + np.array(col, dtype=np.float32)[None, None, :] * m

    # Broad rose-pink bands
    rose_x = ((ux > 0.14) & (ux < 0.38)) | ((ux > 0.64) & (ux < 0.80))
    rose_y = ((uy > 0.14) & (uy < 0.38)) | ((uy > 0.64) & (uy < 0.80))
    base = blend_stripe(base, rose_x.astype(np.float32), (204, 128, 148), 0.56)
    base = blend_stripe(base, rose_y.astype(np.float32), (204, 128, 148), 0.56)

    # Crisp cream-white accent checks
    white_x = ((ux > 0.45) & (ux < 0.51)) | ((ux > 0.89) & (ux < 0.93))
    white_y = ((uy > 0.45) & (uy < 0.51)) | ((uy > 0.89) & (uy < 0.93))
    base = blend_stripe(base, white_x.astype(np.float32), (250, 244, 246), 0.68)
    base = blend_stripe(base, white_y.astype(np.float32), (250, 244, 246), 0.68)

    # Fine charcoal/deep-plum tartan pin-stripes (giving authentic Scottish/preppy plaid contrast)
    dark_x = ((ux > 0.24) & (ux < 0.275)) | ((ux > 0.55) & (ux < 0.575)) | ((ux > 0.71) & (ux < 0.73))
    dark_y = ((uy > 0.24) & (uy < 0.275)) | ((uy > 0.55) & (uy < 0.575)) | ((uy > 0.71) & (uy < 0.73))
    base = blend_stripe(base, dark_x.astype(np.float32), (66, 56, 70), 0.62)
    base = blend_stripe(base, dark_y.astype(np.float32), (66, 56, 70), 0.62)

    # Subtle crimson thin overcheck
    crim_x = (ux > 0.04) & (ux < 0.06)
    crim_y = (uy > 0.04) & (uy < 0.06)
    base = blend_stripe(base, crim_x.astype(np.float32), (176, 62, 88), 0.48)
    base = blend_stripe(base, crim_y.astype(np.float32), (176, 62, 88), 0.48)

    # Add diagonal twill weave micro-variation
    base += (weave[:, :, None] - 0.5) * 14.0
    img = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 30)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.79, detail_rough=0.68, normal_strength=1.12, tex_size=size)


# ---- 2. INDIGO DENIM A-LINE TEXTURE (16-02 A-LINE SKIRT) ----
def make_indigo_denim_tex(key="skirt16_02_denim", size=512):
    W, H = size, size
    weave = make_twill_weave(H, W, seed=16201, fine=False)
    fade_v = value_noise_2d(H, W, 18, 90, seed=16202) - 0.5
    slub = value_noise_2d(H, W, 180, 32, seed=16203) - 0.5

    # Classic medium-dark indigo blue denim
    r = 44.0 + (weave - 0.5) * 18.0 + fade_v * 14.0 + slub * 10.0
    g = 72.0 + (weave - 0.5) * 20.0 + fade_v * 16.0 + slub * 11.0
    b = 114.0 + (weave - 0.5) * 24.0 + fade_v * 18.0 + slub * 12.0

    # Subtle lighter washed vertical highlight along front thighs (u ~ 0.42 and 0.58)
    xx = np.linspace(0.0, 1.0, W, dtype=np.float32)[None, :]
    yy = np.linspace(0.0, 1.0, H, dtype=np.float32)[:, None]
    wash_l = np.exp(-((xx - 0.42) / 0.08) ** 2) * np.exp(-((yy - 0.52) / 0.30) ** 2)
    wash_r = np.exp(-((xx - 0.58) / 0.08) ** 2) * np.exp(-((yy - 0.52) / 0.30) ** 2)
    wash = (wash_l + wash_r) * 16.0
    r += wash * 0.95
    g += wash * 1.05
    b += wash * 1.15

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    ochre = (192, 148, 82, 220)
    dk_seam = (24, 38, 64, 195)

    # Waistband top & bottom ochre contrast topstitching (top 11% of UV)
    draw_dashed_stitch(d, ed, [(0, 10), (W, 10)], ochre, dash=6, gap=4, width=2)
    draw_dashed_stitch(d, ed, [(0, 44), (W, 44)], ochre, dash=6, gap=4, width=2)

    # Bottom hem double denim topstitching
    draw_dashed_stitch(d, ed, [(0, H - 14), (W, H - 14)], ochre, dash=6, gap=4, width=2)
    draw_dashed_stitch(d, ed, [(0, H - 7), (W, H - 7)], dk_seam, dash=6, gap=4, width=2)

    # Side seams & back centre seam with contrast topstitching
    for sx in (3, int(W * 0.25), int(W * 0.75)):
        d.line([(sx, 44), (sx, H - 14)], fill=dk_seam, width=3)
        draw_dashed_stitch(d, ed, [(sx + 5, 44), (sx + 5, H - 14)], ochre, dash=6, gap=4, width=2)

    # Centre-front placket seam framing (u = 0.50)
    cx = W // 2
    draw_dashed_stitch(d, ed, [(cx - 16, 44), (cx - 16, H - 14)], ochre, dash=5, gap=4, width=2)
    draw_dashed_stitch(d, ed, [(cx + 16, 44), (cx + 16, H - 14)], ochre, dash=5, gap=4, width=2)

    # Subtle curved front side-pocket stitching
    for sign in (-1, 1):
        pts = [
            (cx + sign * int(W * 0.14), 46),
            (cx + sign * int(W * 0.17), 96),
            (cx + sign * int(W * 0.22), 132),
            (cx + sign * int(W * 0.25), 144),
        ]
        draw_dashed_stitch(d, ed, pts, ochre, dash=5, gap=3, width=2)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.86, detail_rough=0.72, normal_strength=1.35, tex_size=size)


# ---- 3. BLACK SUITING CREPE TEXTURE (16-03 PENCIL SKIRT) ----
def make_black_suiting_tex(key="skirt16_03_black", size=512):
    W, H = size, size
    weave = make_crepe_weave(H, W, seed=16301)
    soft = value_noise_2d(H, W, 24, 24, seed=16302) - 0.5

    # Rich matte charcoal-black suiting (preserves silhouette & tailoring contrast)
    r = 28.0 + (weave - 0.5) * 9.0 + soft * 4.0
    g = 29.0 + (weave - 0.5) * 9.0 + soft * 4.0
    b = 33.0 + (weave - 0.5) * 10.0 + soft * 4.5

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    seam_col = (18, 19, 22, 200)
    stitch_col = (46, 48, 54, 150)

    # Sleek high waistband seam & darts
    d.line([(0, 42), (W, 42)], fill=seam_col, width=3)
    draw_dashed_stitch(d, ed, [(0, 40), (W, 40)], stitch_col, dash=5, gap=4, width=1, emb_val=135)
    # Tailored front & back waist darts
    for dx in (int(W * 0.39), int(W * 0.61), int(W * 0.11), int(W * 0.89)):
        d.line([(dx, 42), (dx, 138)], fill=seam_col, width=2)
        ed.line([(dx, 42), (dx, 138)], fill=145, width=2)
    # Side seams & clean blind hem
    for sx in (int(W * 0.25), int(W * 0.75)):
        d.line([(sx, 42), (sx, H)], fill=seam_col, width=2)
        ed.line([(sx, 42), (sx, H)], fill=140, width=2)
    draw_dashed_stitch(d, ed, [(0, H - 12), (W, H - 12)], stitch_col, dash=4, gap=4, width=1, emb_val=120)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.78, detail_rough=0.68, normal_strength=1.08, tex_size=size)


# ---- 4. POWDER-BLUE SKATER CREPE-JERSEY TEXTURE (16-04 CIRCULAR SKATER) ----
def make_powder_blue_tex(key="skirt16_04_blue", size=512):
    W, H = size, size
    weave = make_crepe_weave(H, W, seed=16401)
    soft = value_noise_2d(H, W, 18, 18, seed=16402) - 0.5

    r = 144.0 + (weave - 0.5) * 10.0 + soft * 6.0
    g = 176.0 + (weave - 0.5) * 11.0 + soft * 6.0
    b = 220.0 + (weave - 0.5) * 12.0 + soft * 6.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    stitch = (118, 148, 192, 170)
    draw_dashed_stitch(d, ed, [(0, 34), (W, 34)], stitch, dash=5, gap=4, width=2, emb_val=130)
    draw_dashed_stitch(d, ed, [(0, H - 10), (W, H - 10)], stitch, dash=5, gap=4, width=2, emb_val=125)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.70, detail_rough=0.62, normal_strength=0.92, tex_size=size)


# ---- 5. CREAM/PEACH DITSY FLORAL VOILE TEXTURE (16-05 TIERED MAXI) ----
def make_floral_tiered_tex(key="skirt16_05_floral", size=512):
    W, H = size, size
    weave = make_crepe_weave(H, W, seed=16501)
    soft = value_noise_2d(H, W, 20, 20, seed=16502) - 0.5

    # Warm cream/soft-peach cotton-chiffon ground
    r = 242.0 + (weave - 0.5) * 10.0 + soft * 6.0
    g = 223.0 + (weave - 0.5) * 10.0 + soft * 6.0
    b = 198.0 + (weave - 0.5) * 10.0 + soft * 6.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    rng = np.random.default_rng(16505)
    # Scatter delicate tileable vintage ditsy flowers, buds & sage leaves
    petal_palettes = [
        (206, 112, 88, 225),   # warm terracotta coral
        (220, 144, 138, 220),  # blush peach-rose
        (214, 166, 98, 215),   # soft ochre marigold
        (194, 96, 86, 215),    # muted rose-rust
    ]
    leaf_col = (122, 144, 102, 195)
    stem_col = (138, 152, 114, 170)
    center_col = (242, 204, 118, 235)

    for _ in range(135):
        cx = int(rng.integers(0, W))
        cy = int(rng.integers(0, H))
        rad = float(rng.uniform(4.2, 7.6))
        pcol = petal_palettes[int(rng.integers(0, len(petal_palettes)))]
        # Wrap around edges for seamless tiling
        for ox in (-W, 0, W):
            for oy in (-H, 0, H):
                fx, fy = cx + ox, cy + oy
                if fx < -24 or fx > W + 24 or fy < -24 or fy > H + 24:
                    continue
                # Delicate stem & 2 tiny sage leaves
                ang_l = float(rng.uniform(0, math.pi * 2.0))
                lx1 = fx + math.cos(ang_l) * (rad * 1.55)
                ly1 = fy + math.sin(ang_l) * (rad * 1.55)
                d.line([(fx, fy), (lx1, ly1)], fill=stem_col, width=1)
                d.ellipse([lx1 - 3.2, ly1 - 2.0, lx1 + 3.2, ly1 + 2.0], fill=leaf_col)
                lx2 = fx + math.cos(ang_l + 2.1) * (rad * 1.35)
                ly2 = fy + math.sin(ang_l + 2.1) * (rad * 1.35)
                d.ellipse([lx2 - 2.8, ly2 - 1.8, lx2 + 2.8, ly2 + 1.8], fill=leaf_col)

                # 5-petal ditsy blossom
                for p in range(5):
                    pa = ang_l + p * (2.0 * math.pi / 5.0)
                    px = fx + math.cos(pa) * (rad * 0.62)
                    py = fy + math.sin(pa) * (rad * 0.62)
                    pr = rad * 0.48
                    d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=pcol)
                    ed.ellipse([px - pr, py - pr, px + pr, py + pr], fill=95)
                d.ellipse([fx - 2.1, fy - 2.1, fx + 2.1, fy + 2.1], fill=center_col)

    # Soft gathering seam stitch along top of each tier UV
    stitch = (206, 178, 146, 175)
    draw_dashed_stitch(d, ed, [(0, 12), (W, 12)], stitch, dash=5, gap=4, width=2, emb_val=145)
    draw_dashed_stitch(d, ed, [(0, H - 10), (W, H - 10)], stitch, dash=5, gap=4, width=2, emb_val=130)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.80, detail_rough=0.72, normal_strength=1.02, tex_size=size)


# ---- 6. OLIVE-GREEN FLOWING CREPE TEXTURE (16-06 ASYMMETRICAL LONG) ----
def make_olive_crepe_tex(key="skirt16_06_olive", size=512):
    W, H = size, size
    weave = make_crepe_weave(H, W, seed=16601)
    soft = value_noise_2d(H, W, 16, 32, seed=16602) - 0.5

    # Rich earthy olive-moss georgette/viscose crepe
    r = 98.0 + (weave - 0.5) * 12.0 + soft * 7.0
    g = 104.0 + (weave - 0.5) * 12.0 + soft * 7.0
    b = 68.0 + (weave - 0.5) * 10.0 + soft * 6.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    stitch = (74, 80, 50, 185)
    draw_dashed_stitch(d, ed, [(0, 28), (W, 28)], stitch, dash=5, gap=4, width=2, emb_val=135)
    draw_dashed_stitch(d, ed, [(0, H - 10), (W, H - 10)], stitch, dash=5, gap=4, width=2, emb_val=130)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.76, detail_rough=0.68, normal_strength=1.04, tex_size=size)


# ---- WHITE RIBBED KNIT TOP TEXTURE ----
def make_white_knit_tex(key="skirt16_white_knit", size=512):
    W, H = size, size
    weave = make_ribbed_knit_weave(H, W, seed=16901, ribs_count=72.0)
    r = 244.0 + (weave - 0.5) * 11.0
    g = 243.0 + (weave - 0.5) * 11.0
    b = 240.0 + (weave - 0.5) * 11.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 0)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.78, detail_rough=0.70, normal_strength=0.92, tex_size=size)


# Generate all PBR texture sets
TEX_WHITE_KNIT = make_white_knit_tex("skirt16_white_knit")
TEX_01_TARTAN = make_pink_tartan_tex("skirt16_01_tartan")
TEX_02_DENIM = make_indigo_denim_tex("skirt16_02_denim")
TEX_03_BLACK = make_black_suiting_tex("skirt16_03_black")
TEX_04_BLUE = make_powder_blue_tex("skirt16_04_blue")
TEX_05_FLORAL = make_floral_tiered_tex("skirt16_05_floral")
TEX_06_OLIVE = make_olive_crepe_tex("skirt16_06_olive")


def load_packed_image(filename, colorspace="sRGB"):
    path = os.path.join(TMP_TEX, filename)
    img = bpy.data.images.load(path, check_existing=True)
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    img.pack()
    return img


def make_garment_mat(name, base_color=(1.0, 1.0, 1.0), roughness=0.78, metallic=0.0, sheen=0.24, tex_tuple=None, uv_scale=(1.0, 1.0), normal_strength=0.52):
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


# Materials for Batch 16
MAT_WHITE_KNIT = make_garment_mat("Mat_Skirts16_WhiteKnit", roughness=0.78, sheen=0.24, tex_tuple=TEX_WHITE_KNIT, normal_strength=0.45)
MAT_BRASS_BTN = make_garment_mat("Mat_Skirts16_BrassButton", (0.76, 0.60, 0.32), roughness=0.28, metallic=0.88, sheen=0.08)

MAT_01_TARTAN = make_garment_mat("Mat_Skirts16_01_PinkTartan", roughness=0.79, sheen=0.24, tex_tuple=TEX_01_TARTAN, uv_scale=(2.4, 1.0), normal_strength=0.50)
MAT_02_DENIM = make_garment_mat("Mat_Skirts16_02_IndigoDenim", roughness=0.86, sheen=0.14, tex_tuple=TEX_02_DENIM, uv_scale=(1.0, 1.0), normal_strength=0.62)
MAT_03_BLACK = make_garment_mat("Mat_Skirts16_03_BlackSuiting", roughness=0.78, sheen=0.26, tex_tuple=TEX_03_BLACK, uv_scale=(1.0, 1.0), normal_strength=0.48)
MAT_04_BLUE = make_garment_mat("Mat_Skirts16_04_PowderBlue", roughness=0.68, sheen=0.38, tex_tuple=TEX_04_BLUE, uv_scale=(1.5, 1.0), normal_strength=0.42)
MAT_05_FLORAL = make_garment_mat("Mat_Skirts16_05_FloralTier", roughness=0.80, sheen=0.28, tex_tuple=TEX_05_FLORAL, uv_scale=(2.6, 0.85), normal_strength=0.46)
MAT_06_OLIVE = make_garment_mat("Mat_Skirts16_06_OliveCrepe", roughness=0.75, sheen=0.34, tex_tuple=TEX_06_OLIVE, uv_scale=(1.6, 1.4), normal_strength=0.48)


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


def create_loft_mesh(name, sections, mat, segs=64, subdiv=1, sculpt_fn=None, open_back_slit_z=None, solidify=0.0):
    """Creates a UV-unwrapped lofted garment mesh.
    ang starts at pi/2 (+Y, centre-back) so u=0 and u=1 are centre-back and u=0.5 is centre-front (-Y).
    If open_back_slit_z is set, faces crossing the centre-back seam below that z are omitted to form a real walking slit!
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

    for si, sec in enumerate(sections):
        z, cx, cy, rx, ry = sec[:5]
        back_b = sec[5] if len(sec) > 5 else 0.0
        front_b = sec[6] if len(sec) > 6 else 0.0
        v_norm = si / max(1, n_sec - 1)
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
                x, y, z_mod = sculpt_fn(x, y, z, ca, sa, ang, v_norm)
            else:
                z_mod = z
            ring.append(bm.verts.new((x, y, z_mod)))
        rings.append(ring)

    for si in range(n_sec - 1):
        r0, r1 = rings[si], rings[si + 1]
        z0 = sections[si][0]
        z1 = sections[si + 1][0]
        # Top of garment -> v=1.0 (y=0 in PIL), bottom hem -> v=0.0 (y=H in PIL)
        v0 = (z0 - z_min) / max(1e-5, z_max - z_min)
        v1 = (z1 - z_min) / max(1e-5, z_max - z_min)
        for i in range(segs):
            ni = (i + 1) % segs
            # Leave real centre-back walking slit open below open_back_slit_z
            if open_back_slit_z is not None and (i == 0 or i == segs - 1):
                if min(z0, z1) < open_back_slit_z:
                    continue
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


def create_tube_along_points(name, points_radii, mat, segs=16, cap_start=False, cap_end=False, subdiv=1):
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


def create_button_disc(name, pos, radius, thickness, mat):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=8, radius=1.0)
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


def make_skirt_weights(phys_scale=0.42, z_hem=0.58, pencil=False):
    """Anatomical skirt skinning: locked waistband to Spine/Hips, smooth Thigh/Shin leg tracking,
    and progressive Skirt_Front/Back/L/R real-time cloth-physics sway toward the hemline.
    """
    def _fn(co):
        x, y, z = co.x, co.y, co.z
        if z >= 0.94:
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

        # Zero physics at waistband, ramping smoothly down toward hem
        phys_t = smoothstep(0.92, max(0.14, z_hem), z) * phys_scale
        rem = 1.0 - phys_t

        if z > 0.78:
            t = smoothstep(0.94, 0.78, z) * (0.78 if pencil else 0.70)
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
            leg_share = (0.90 if pencil else 0.84) * rem
            hips_share = (0.10 if pencil else 0.16) * rem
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
            thigh_w = rem * 0.88 * (1.0 - 0.52 * shin_t)
            shin_w = rem * 0.88 * (0.52 * shin_t)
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


def bust_offset(x, z, sa, amp=0.044):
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
# 3. REFERENCE-MATCHED WHITE TOPS (<name>__tank)
# ============================================================
def build_white_tank_top(base_name, vneck=False, cropped=False):
    """Crisp white fitted sleeveless tank top (scoop-neck or V-neck for Pencil Skirt)."""
    parts = []
    z_bot = 1.024 if cropped else 0.970
    r_bot_x = 0.141 if cropped else 0.129
    r_bot_y = 0.098 if cropped else 0.087
    tank_sec = [
        (z_bot, 0.0, -0.004, r_bot_x, r_bot_y, 0.007, 0.008),
        (1.055, 0.0, -0.005, 0.145, 0.102, 0.009, 0.012),
        (1.125, 0.0, -0.005, 0.150, 0.105, 0.009, 0.013),
        (1.195, 0.0, -0.007, 0.159, 0.112, 0.009, 0.017),
        (1.275, 0.0, -0.004, 0.152, 0.097, 0.008, 0.011),
        (1.324, 0.0, -0.001, 0.143, 0.082, 0.006, 0.006),
        (1.350, 0.0,  0.001, 0.126, 0.071, 0.004, 0.004),
        (1.362, 0.0,  0.002, 0.103, 0.063, 0.003, 0.003),
    ]

    def sculpt_tank(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.044)
        if z > 1.19:
            t_top = smoothstep(1.19, 1.362, z)
            if sa < -0.10 and abs(x) < 0.096:
                if vneck:
                    # Tailored V-neck plunge matching 16-03 Pencil Skirt reference
                    wf = max(0.0, 1.0 - abs(x) / 0.094) * smoothstep(-0.10, -0.52, sa)
                    z -= 0.172 * wf * t_top
                else:
                    wf = smoothstep(0.096, 0.008, abs(x)) * smoothstep(-0.10, -0.54, sa)
                    z -= 0.142 * wf * t_top
            elif sa > 0.12 and abs(x) < 0.092:
                wb = smoothstep(0.092, 0.008, abs(x)) * smoothstep(0.12, 0.56, sa)
                z -= (0.045 if vneck else 0.112) * wb * t_top
            if abs(ca) > 0.56:
                wa = smoothstep(0.56, 0.94, abs(ca)) * t_top
                z -= 0.092 * wa
        return (x, y, z)

    tank = create_loft_mesh(f"{base_name}_tank_body", tank_sec, MAT_WHITE_KNIT, segs=64, subdiv=1, sculpt_fn=sculpt_tank)
    assign_weights(tank, torso_weights)
    parts.append(tank)

    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        strap_w = 0.022 if vneck else 0.018
        strap_pts = [
            ((sx * 0.096, -0.068, 1.286), strap_w, 0.0052),
            ((sx * 0.102, -0.042, 1.332), strap_w + 0.001, 0.0052),
            ((sx * 0.104, -0.004, 1.357), strap_w + 0.001, 0.0052),
            ((sx * 0.100,  0.036, 1.342), strap_w + 0.001, 0.0052),
            ((sx * 0.092,  0.068, 1.298), strap_w, 0.0052),
        ]
        strap = create_tube_along_points(f"{base_name}_strap_{sname}", strap_pts, MAT_WHITE_KNIT, segs=14, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(strap, torso_weights)
        parts.append(strap)

    obj = join_objects(parts, f"{base_name}__tank")
    attach_armature(obj)
    return obj


# ============================================================
# 4. BUILD ALL 6 DISTINCT BATCH 16 WESTERN SKIRTS
# ============================================================

# ------------------------------------------------------------
# 16-01: PLEATED MINI SKIRT (Pink Tartan Plaid Knife-Pleated)
# ------------------------------------------------------------
def build_01_pleated_mini():
    name = "skirt_01_pleated_mini"
    parts = []

    # 1. Fitted structured tartan waistband (z = 0.992 -> 0.946)
    wb_sec = [
        (0.946, 0.0, -0.002, 0.152, 0.101, 0.014, 0.009),
        (0.968, 0.0, -0.003, 0.143, 0.095, 0.011, 0.009),
        (0.992, 0.0, -0.004, 0.136, 0.091, 0.009, 0.009),
    ]
    wb = create_loft_mesh(f"{name}_wb", wb_sec, MAT_01_TARTAN, segs=64, subdiv=1, solidify=0.004)
    assign_weights(wb, torso_weights)
    parts.append(wb)

    # 2. 24 crisp radial 3D knife pleats (z = 0.950 -> 0.612)
    pleat_sec = [
        (0.612, 0.0,  0.002, 0.256, 0.194, 0.022, 0.014),
        (0.665, 0.0,  0.002, 0.244, 0.181, 0.024, 0.014),
        (0.725, 0.0,  0.001, 0.230, 0.167, 0.027, 0.013),
        (0.790, 0.0,  0.001, 0.214, 0.151, 0.029, 0.012),
        (0.855, 0.0,  0.000, 0.196, 0.133, 0.028, 0.011),
        (0.905, 0.0, -0.001, 0.175, 0.116, 0.021, 0.010),
        (0.948, 0.0, -0.002, 0.154, 0.103, 0.014, 0.009),
    ]

    n_pleats = 24.0

    def knife_pleat_sculpt(x, y, z, ca, sa, ang, v_norm):
        # Asymmetric sawtooth knife-pleat profile (sharp outer ridge, tucked inner valley)
        phase = ((ang / (2.0 * math.pi)) * n_pleats) % 1.0
        if phase < 0.28:
            saw = (phase / 0.28) * 2.0 - 1.0
        else:
            saw = 1.0 - ((phase - 0.28) / 0.72) * 2.0
        # Zero depth at waistband seam, crisp full pleat depth toward hem
        depth_t = smoothstep(0.948, 0.78, z)
        rad_amp = (0.008 + 0.010 * smoothstep(0.82, 0.612, z)) * depth_t
        # Slight tangential twist for authentic pressed knife pleat overhang
        r_len = math.hypot(x, y)
        if r_len > 1e-5:
            ux, uy = x / r_len, y / r_len
            tx, ty = -uy, ux
            x += ux * (saw * rad_amp) + tx * (saw * rad_amp * 0.22)
            y += uy * (saw * rad_amp) + ty * (saw * rad_amp * 0.22)
        return (x, y, z)

    # High circumferential segments (192 = 8 verts per pleat) with subdiv=0 to preserve razor-crisp pleats!
    skirt = create_loft_mesh(f"{name}_pleats", pleat_sec, MAT_01_TARTAN, segs=192, subdiv=0, sculpt_fn=knife_pleat_sculpt, solidify=0.0032)
    assign_weights(skirt, make_skirt_weights(phys_scale=0.36, z_hem=0.612))
    parts.append(skirt)

    bottom_obj = join_objects(parts, name)
    attach_armature(bottom_obj)
    top_obj = build_white_tank_top(name, vneck=False, cropped=False)
    return bottom_obj, top_obj


# ------------------------------------------------------------
# 16-02: A-LINE SKIRT (Classic Indigo Denim Button-Front Mini)
# ------------------------------------------------------------
def build_02_a_line():
    name = "skirt_02_a_line"
    parts = []

    # Clean structured denim A-line silhouette (waistband to mid-thigh, z = 0.994 -> 0.585)
    aline_sec = [
        (0.585, 0.0,  0.002, 0.246, 0.172, 0.020, 0.012),
        (0.650, 0.0,  0.002, 0.232, 0.159, 0.023, 0.012),
        (0.720, 0.0,  0.001, 0.217, 0.146, 0.027, 0.011),
        (0.790, 0.0,  0.001, 0.203, 0.135, 0.031, 0.010),
        (0.860, 0.0,  0.000, 0.193, 0.125, 0.032, 0.010),
        (0.915, 0.0, -0.001, 0.172, 0.111, 0.022, 0.009),
        (0.950, 0.0, -0.002, 0.151, 0.100, 0.014, 0.009),
        (0.972, 0.0, -0.003, 0.142, 0.095, 0.011, 0.009),
        (0.994, 0.0, -0.004, 0.136, 0.091, 0.009, 0.009),
    ]

    def denim_sculpt(x, y, z, ca, sa, ang, v_norm):
        # Very subtle structured denim panel contour (no floppy pleats)
        if z > 0.950:
            # Slightly proud waistband ridge
            r_len = math.hypot(x, y)
            if r_len > 1e-5:
                x += (x / r_len) * 0.0025
                y += (y / r_len) * 0.0025
        return (x, y, z)

    body = create_loft_mesh(f"{name}_body", aline_sec, MAT_02_DENIM, segs=72, subdiv=1, sculpt_fn=denim_sculpt, solidify=0.0045)
    assign_weights(body, make_skirt_weights(phys_scale=0.22, z_hem=0.585))
    parts.append(body)

    # 3D Centre-Front Overlapping Denim Button Placket (running full height from waistband to hem!)
    placket_pts = [
        ((0.0, -0.107, 0.988), 0.017, 0.0060),
        ((0.0, -0.118, 0.946), 0.017, 0.0060),
        ((0.0, -0.144, 0.860), 0.018, 0.0060),
        ((0.0, -0.165, 0.720), 0.018, 0.0060),
        ((0.0, -0.189, 0.588), 0.019, 0.0060),
    ]
    placket = create_tube_along_points(f"{name}_placket", placket_pts, MAT_02_DENIM, segs=14, cap_start=True, cap_end=True, subdiv=1)
    assign_weights(placket, make_skirt_weights(phys_scale=0.22, z_hem=0.585))
    parts.append(placket)

    # 6 Realistic 3D Antique-Brass Metallic Denim Buttons proudly seated down the front placket
    btn_positions = [
        (0.0, -0.116, 0.972),
        (0.0, -0.134, 0.908),
        (0.0, -0.153, 0.840),
        (0.0, -0.165, 0.770),
        (0.0, -0.178, 0.700),
        (0.0, -0.191, 0.630),
    ]
    for bi, bpos in enumerate(btn_positions):
        btn = create_button_disc(f"{name}_btn_{bi}", bpos, 0.0074, 0.0052, MAT_BRASS_BTN)
        assign_weights(btn, make_skirt_weights(phys_scale=0.22, z_hem=0.585))
        parts.append(btn)

    bottom_obj = join_objects(parts, name)
    attach_armature(bottom_obj)
    top_obj = build_white_tank_top(name, vneck=False, cropped=False)
    return bottom_obj, top_obj


# ------------------------------------------------------------
# 16-03: PENCIL SKIRT (Sleek Black High-Waisted w/ Back Slit)
# ------------------------------------------------------------
def build_03_pencil():
    name = "skirt_03_pencil"
    parts = []

    # Sleek high-waisted knee-length tailored pencil silhouette (z = 1.004 -> 0.432)
    pencil_sec = [
        (0.432, 0.0,  0.004, 0.156, 0.106, 0.010, 0.006),
        (0.478, 0.0,  0.003, 0.162, 0.110, 0.012, 0.007),
        (0.528, 0.0,  0.002, 0.170, 0.114, 0.014, 0.008),
        (0.568, 0.0,  0.002, 0.177, 0.117, 0.016, 0.008),
        (0.640, 0.0,  0.001, 0.186, 0.122, 0.020, 0.009),
        (0.720, 0.0,  0.001, 0.193, 0.126, 0.026, 0.009),
        (0.800, 0.0,  0.000, 0.197, 0.129, 0.032, 0.010),
        (0.870, 0.0,  0.000, 0.194, 0.127, 0.034, 0.010),
        (0.925, 0.0, -0.001, 0.168, 0.109, 0.021, 0.009),
        (0.962, 0.0, -0.002, 0.145, 0.097, 0.012, 0.009),
        (1.004, 0.0, -0.004, 0.135, 0.090, 0.008, 0.009),
    ]

    # Real 3D centre-back walking slit from z = 0.432 up to z = 0.568!
    skirt = create_loft_mesh(
        f"{name}_body", pencil_sec, MAT_03_BLACK, segs=72, subdiv=1,
        open_back_slit_z=0.568, solidify=0.0038,
    )
    assign_weights(skirt, make_skirt_weights(phys_scale=0.14, z_hem=0.432, pencil=True))
    parts.append(skirt)

    bottom_obj = join_objects(parts, name)
    attach_armature(bottom_obj)
    top_obj = build_white_tank_top(name, vneck=True, cropped=False)
    return bottom_obj, top_obj


# ------------------------------------------------------------
# 16-04: CIRCULAR SKATER SKIRT (Powder-Blue Full-Flare)
# ------------------------------------------------------------
def build_04_circular_skater():
    name = "skirt_04_circular_skater"
    parts = []

    # 1. Clean narrow fitted waistband (z = 0.990 -> 0.954)
    wb_sec = [
        (0.954, 0.0, -0.002, 0.149, 0.099, 0.013, 0.009),
        (0.972, 0.0, -0.003, 0.142, 0.094, 0.010, 0.009),
        (0.990, 0.0, -0.004, 0.136, 0.091, 0.009, 0.009),
    ]
    wb = create_loft_mesh(f"{name}_wb", wb_sec, MAT_04_BLUE, segs=64, subdiv=1, solidify=0.0036)
    assign_weights(wb, torso_weights)
    parts.append(wb)

    # 2. Full 360-degree circular skater flare with 10 lush undulating radial godet folds (z = 0.956 -> 0.585)
    skater_sec = [
        (0.585, 0.0,  0.003, 0.308, 0.248, 0.026, 0.016),
        (0.640, 0.0,  0.002, 0.285, 0.224, 0.026, 0.015),
        (0.700, 0.0,  0.002, 0.258, 0.197, 0.027, 0.014),
        (0.765, 0.0,  0.001, 0.231, 0.171, 0.028, 0.013),
        (0.830, 0.0,  0.000, 0.205, 0.145, 0.027, 0.012),
        (0.895, 0.0, -0.001, 0.178, 0.120, 0.020, 0.010),
        (0.956, 0.0, -0.002, 0.150, 0.100, 0.013, 0.009),
    ]

    def skater_fold_sculpt(x, y, z, ca, sa, ang, v_norm):
        flare_t = smoothstep(0.956, 0.585, z) ** 1.25
        # 9 deep, lush, rounded circular skater flutes matching reference 16-04
        wave = (
            math.sin(ang * 9.0 + 0.35) * 0.80
            + math.sin(ang * 4.5 - 0.5) * 0.20
        )
        r_len = math.hypot(x, y)
        if r_len > 1e-5:
            rad_off = wave * 0.048 * flare_t
            x += (x / r_len) * rad_off
            y += (y / r_len) * rad_off
        # Subtle organic hemline wave where flutes dip/rise slightly
        z += wave * 0.011 * (flare_t ** 1.5)
        return (x, y, z)

    skirt = create_loft_mesh(f"{name}_flare", skater_sec, MAT_04_BLUE, segs=128, subdiv=1, sculpt_fn=skater_fold_sculpt, solidify=0.0032)
    assign_weights(skirt, make_skirt_weights(phys_scale=0.58, z_hem=0.585))
    parts.append(skirt)

    bottom_obj = join_objects(parts, name)
    attach_armature(bottom_obj)
    top_obj = build_white_tank_top(name, vneck=False, cropped=False)
    return bottom_obj, top_obj


# ------------------------------------------------------------
# 16-05: TIERED MAXI SKIRT (Cream/Peach Floral 4-Tier Maxi)
# ------------------------------------------------------------
def build_05_tiered_maxi():
    name = "skirt_05_tiered_maxi"
    parts = []

    # 1. Softly gathered waistband (z = 0.986 -> 0.952)
    wb_sec = [
        (0.952, 0.0, -0.002, 0.150, 0.101, 0.014, 0.009),
        (0.970, 0.0, -0.003, 0.143, 0.095, 0.011, 0.009),
        (0.986, 0.0, -0.004, 0.137, 0.091, 0.009, 0.009),
    ]
    wb = create_loft_mesh(f"{name}_wb", wb_sec, MAT_05_FLORAL, segs=64, subdiv=1, solidify=0.0036)
    assign_weights(wb, torso_weights)
    parts.append(wb)

    # 2. Four distinct overlapping 3D horizontal gathered tiers (waist -> ankle!)
    # Each tier starts tucked slightly inside the lower edge of the tier above, then puffs outward with gathers!
    tiers_cfg = [
        # (tier_idx, z_top, z_bot, rx_top, ry_top, rx_bot, ry_bot, gather_freq, gather_amp, phase, phys_scale)
        (1, 0.954, 0.742, 0.152, 0.103, 0.214, 0.156, 20.0, 0.008, 0.00, 0.24),
        (2, 0.754, 0.532, 0.210, 0.152, 0.256, 0.194, 24.0, 0.012, 0.52, 0.38),
        (3, 0.544, 0.324, 0.250, 0.188, 0.298, 0.234, 28.0, 0.015, 1.05, 0.50),
        (4, 0.336, 0.118, 0.292, 0.228, 0.342, 0.278, 32.0, 0.018, 1.58, 0.62),
    ]

    for tidx, z_top, z_bot, rxt, ryt, rxb, ryb, gfreq, gamp, gphase, pscale in tiers_cfg:
        n_rings = 6
        t_sec = []
        for ri in range(n_rings):
            t = ri / (n_rings - 1)  # 0 at bottom, 1 at top
            z_cur = z_bot + (z_top - z_bot) * t
            # Slight puff right below the top gathering seam so each tier has unmistakable 3D step volume!
            puff = math.sin(min(1.0, (1.0 - t) * 3.0) * math.pi * 0.5) * (0.012 if tidx > 1 else 0.005)
            rx_cur = rxb + (rxt - rxb) * t + puff
            ry_cur = ryb + (ryt - ryb) * t + puff * 0.88
            back_b = 0.026 * smoothstep(0.45, 0.85, z_cur) + 0.014
            front_b = 0.010
            t_sec.append((z_cur, 0.0, 0.003 * (1.0 - t), rx_cur, ry_cur, back_b, front_b))

        def make_tier_sculpt(freq=gfreq, amp=gamp, phase=gphase, zt=z_top, zb=z_bot):
            def _sc(x, y, z, ca, sa, ang, v_norm):
                # Gathers radiate from top seam down to hem
                gt = 0.35 + 0.65 * smoothstep(zt, zb, z)
                wave = (
                    math.sin(ang * freq + phase) * 0.62
                    + math.sin(ang * (freq * 0.5) - phase * 1.4) * 0.38
                )
                r_len = math.hypot(x, y)
                if r_len > 1e-5:
                    x += (x / r_len) * (wave * amp * gt)
                    y += (y / r_len) * (wave * amp * gt)
                return (x, y, z)
            return _sc

        tier_mesh = create_loft_mesh(
            f"{name}_tier{tidx}", t_sec, MAT_05_FLORAL, segs=96, subdiv=1,
            sculpt_fn=make_tier_sculpt(), solidify=0.0028,
        )
        assign_weights(tier_mesh, make_skirt_weights(phys_scale=pscale, z_hem=0.118))
        parts.append(tier_mesh)

    bottom_obj = join_objects(parts, name)
    attach_armature(bottom_obj)
    top_obj = build_white_tank_top(name, vneck=False, cropped=True)
    return bottom_obj, top_obj


# ------------------------------------------------------------
# 16-06: ASYMMETRICAL LONG SKIRT (Olive-Green High-Low Wrap)
# ------------------------------------------------------------
def build_06_asymmetrical_long():
    name = "skirt_06_asymmetrical_long"
    parts = []

    # 1. Fitted olive crepe waistband (z = 0.990 -> 0.954)
    wb_sec = [
        (0.954, 0.0, -0.002, 0.149, 0.099, 0.013, 0.009),
        (0.972, 0.0, -0.003, 0.142, 0.094, 0.010, 0.009),
        (0.990, 0.0, -0.004, 0.136, 0.091, 0.009, 0.009),
    ]
    wb = create_loft_mesh(f"{name}_wb", wb_sec, MAT_06_OLIVE, segs=64, subdiv=1, solidify=0.0036)
    assign_weights(wb, torso_weights)
    parts.append(wb)

    # 2. Flowing High-Low Main Skirt (short curved front at z~0.50 -> sweeping ankle-length back at z~0.115!)
    # Parameterize vertically with 10 rings from v=0 (hem) to v=1 (waist)
    n_rings = 10
    base_sec = []
    for ri in range(n_rings):
        t = ri / (n_rings - 1)  # 0 at bottom hem, 1 at waist seam
        z_ref = 0.115 + (0.956 - 0.115) * t
        flare = (1.0 - t) ** 1.15
        rx = 0.150 + 0.195 * flare
        ry = 0.100 + 0.165 * flare
        back_b = 0.026 * smoothstep(0.55, 0.88, z_ref) + 0.012
        front_b = 0.010
        base_sec.append((z_ref, 0.0, 0.012 * flare, rx, ry, back_b, front_b))

    def high_low_sculpt(x, y, z, ca, sa, ang, v_norm):
        # v_norm = 0 at hem, 1 at waist
        # Front (sa = -1) hem rises to z = 0.505; sides (sa = 0) sweep down to z = 0.265; back (sa = +1) hits z = 0.115!
        front_factor = max(0.0, -sa) ** 1.25
        side_factor = (1.0 - abs(sa)) ** 1.5
        hem_z_local = 0.115 + 0.390 * front_factor + 0.120 * side_factor
        # Remap ring height cleanly from waistband (0.956) down to local hem_z_local
        z_new = hem_z_local + (0.956 - hem_z_local) * v_norm

        # Lush flowing vertical drape folds (deeper toward the sweeping back & side hems)
        fold_t = (1.0 - v_norm) ** 1.25
        wave = (
            math.sin(ang * 12.0 + 0.4) * 0.65
            + math.sin(ang * 6.0 - 0.7) * 0.35
        )
        r_len = math.hypot(x, y)
        if r_len > 1e-5:
            amp = (0.022 + 0.014 * max(0.0, sa)) * fold_t
            x += (x / r_len) * (wave * amp)
            y += (y / r_len) * (wave * amp)
        return (x, y, z_new)

    main_skirt = create_loft_mesh(
        f"{name}_highlow", base_sec, MAT_06_OLIVE, segs=128, subdiv=1,
        sculpt_fn=high_low_sculpt, solidify=0.0030,
    )
    assign_weights(main_skirt, make_skirt_weights(phys_scale=0.56, z_hem=0.115))
    parts.append(main_skirt)

    # 3. Separate 3D Overlapping Front-Left Wrap Panel with Graceful Diagonal Waterfall Ruffle Flounce!
    # Sweeps diagonally from left hip (z=0.90) down and outward toward lower-left hem (z=0.34), tapering cleanly!
    mesh = bpy.data.meshes.new(f"{name}_wrap_ruffle")
    ruffle_obj = bpy.data.objects.new(f"{name}_wrap_ruffle", mesh)
    bpy.context.collection.objects.link(ruffle_obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    n_v = 26  # vertical steps along diagonal waterfall curve
    n_u = 14  # width across the ruffled flounce ribbon
    grid = []
    for iv in range(n_v):
        tv = iv / (n_v - 1)  # 0 = upper hip anchor (z=0.935), 1 = flowing lower-left tip (z=0.335)
        z_base = 0.935 - tv * 0.600
        # Diagonal sweep from front-left-of-center (ang ~ -0.34*pi) outward toward left side (ang ~ -0.10*pi)
        ang_inner = -math.pi * 0.38 + tv * 0.24
        # Ribbon widens gracefully in the middle and tapers gently at top & bottom
        span = 0.16 + 0.22 * math.sin(tv * math.pi) ** 0.75
        ang_outer = ang_inner + span
        flare_v = tv ** 1.15
        rx_s = 0.156 + 0.198 * flare_v
        ry_s = 0.106 + 0.168 * flare_v
        row = []
        for iu in range(n_u):
            tu = iu / (n_u - 1)  # 0 = cascading ruffled free edge, 1 = anchored into skirt seam
            ang = ang_inner + (ang_outer - ang_inner) * tu
            ca, sa = math.cos(ang), math.sin(ang)
            edge_w = (1.0 - tu) ** 1.45
            end_taper = math.sin(tv * math.pi) ** 0.55
            ruffle_wave = math.sin(tv * math.pi * 7.0) * 0.028 * edge_w * end_taper
            clearance = 0.008 + 0.022 * edge_w * end_taper
            x = (rx_s + clearance + ruffle_wave) * ca
            y = (ry_s + clearance + ruffle_wave) * sa
            z_cur = z_base - 0.035 * (1.0 - tu) * end_taper + math.cos(tv * math.pi * 7.0) * 0.010 * edge_w * end_taper
            row.append(bm.verts.new((x, y, z_cur)))
        grid.append(row)

    for iv in range(n_v - 1):
        for iu in range(n_u - 1):
            v00 = grid[iv][iu]
            v01 = grid[iv][iu + 1]
            v11 = grid[iv + 1][iu + 1]
            v10 = grid[iv + 1][iu]
            f = bm.faces.new((v00, v01, v11, v10))
            f.smooth = True
            u0, u1 = iu / (n_u - 1), (iu + 1) / (n_u - 1)
            vt0, vt1 = 1.0 - iv / (n_v - 1), 1.0 - (iv + 1) / (n_v - 1)
            f.loops[0][uv_layer].uv = (u0, vt0)
            f.loops[1][uv_layer].uv = (u1, vt0)
            f.loops[2][uv_layer].uv = (u1, vt1)
            f.loops[3][uv_layer].uv = (u0, vt1)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    ruffle_obj.data.materials.append(MAT_06_OLIVE)
    smod = ruffle_obj.modifiers.new("Solidify", 'SOLIDIFY')
    smod.thickness = 0.0028
    smod.offset = 1.0
    bpy.context.view_layer.objects.active = ruffle_obj
    bpy.ops.object.modifier_apply(modifier=smod.name)
    assign_weights(ruffle_obj, make_skirt_weights(phys_scale=0.62, z_hem=0.33))
    parts.append(ruffle_obj)

    bottom_obj = join_objects(parts, name)
    attach_armature(bottom_obj)
    top_obj = build_white_tank_top(name, vneck=False, cropped=False)
    return bottom_obj, top_obj


outfit_01 = build_01_pleated_mini()
outfit_02 = build_02_a_line()
outfit_03 = build_03_pencil()
outfit_04 = build_04_circular_skater()
outfit_05 = build_05_tiered_maxi()
outfit_06 = build_06_asymmetrical_long()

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
print(f"Exported Batch 16 Western Skirts GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 5. RENDER BALANCED STUDIO 3D THUMBNAILS (3x2 ATLAS)
# ============================================================
OUTFIT_NAMES = [
    "skirt_01_pleated_mini",
    "skirt_02_a_line",
    "skirt_03_pencil",
    "skirt_04_circular_skater",
    "skirt_05_tiered_maxi",
    "skirt_06_asymmetrical_long",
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

world = bpy.data.worlds.new("SkirtsThumbWorld")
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
    if o.type == 'MESH' and o.name.startswith("skirt_"):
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
print(f"Saved Batch 16 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")
