"""
Build Batch 17 — Casual Western Dresses (6 unique, wearable, fully rigged 3D dress outfits)
into assets/models/clothing/batch17_casual_dresses.glb, using Sishna's exact 33-bone
SishnaRig armature and anatomical body measurements with guaranteed positive clearance,
1:1 torso/arm/hip/skirt-physics skinning, distinct 3D construction, and per-fabric cloth physics.

Six Unique Designs (matching Batch 17 reference collage):
1. 17-01 Shirt Dress (dress_17_01_shirt):
   Light blue & white vertical striped crisp cotton poplin shirt dress with structured pointed
   collar, full-length front button placket with buttons, left chest patch pocket, rolled 3/4
   sleeves with button tabs, self-tie waist belt with 3D bow, horizontal-striped back yoke,
   and curved shirttail hem.
2. 17-02 Wrap Dress (dress_17_02_wrap):
   Dusty rose/terracotta botanical floral-print soft viscose wrap dress with true overlapping
   surplice V-neckline, airy short flutter sleeves, waist tie with 3D side bow, and asymmetric
   high-low wrap skirt trimmed with a 3D diagonal cascading ruffle flounce.
3. 17-03 A-Line Dress (dress_17_03_a_line):
   Mustard yellow/gold ditsy floral-print sleeveless woven cotton A-line dress with clean
   round/scoop neckline, tailored fitted bodice, and naturally flared knee-length A-line skirt.
4. 17-04 Sundress with Straps (dress_17_04_sundress):
   Cream/ivory vintage floral-print lightweight cotton tiered midi sundress with delicate thin
   shoulder straps, fitted smocked bodice, and 2-tier overlapping ruffled midi skirt.
5. 17-05 Smock Dress (dress_17_05_smock):
   Olive green slubbed linen-cotton smock mini dress with square front/back neckline, short
   elasticated puff sleeves, back upper-keyhole tie bow, and 2-tier gathered smock skirt.
6. 17-06 Overall / Pinafore Dress (dress_17_06_pinafore):
   Classic indigo washed denim overall/pinafore mini dress layered over a crisp white
   short-sleeve crew-neck tee, with structured chest bib & stitched pocket, metallic overall
   buckles, side hip buttons, criss-cross X-back straps, 3D back patch pockets, ochre contrast
   topstitching, and frayed raw denim hem.

Also renders a 3x2 studio thumbnail atlas of Sishna wearing each of the 6 actual 3D dresses
to assets/ui/casual_dresses_batch17_thumbs.png.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch17_dresses_tex"
TMP_THUMBS = "/tmp/batch17_dresses_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch17_casual_dresses.glb"
OUT_ATLAS = "/workspace/assets/ui/casual_dresses_batch17_thumbs.png"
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


def make_poplin_weave(h, w, seed=17001):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    plain = (np.sin(xx * 3.8) * 0.5 + 0.5) * 0.5 + (np.sin(yy * 3.8) * 0.5 + 0.5) * 0.5
    fine = value_noise_2d(h, w, 170, 170, seed=seed)
    return np.clip(plain * 0.52 + fine * 0.48, 0.0, 1.0)


def make_crepe_weave(h, w, seed=17011):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    plain = (np.sin(xx * 3.2) * 0.5 + 0.5) * 0.5 + (np.sin(yy * 3.2) * 0.5 + 0.5) * 0.5
    pebble = value_noise_2d(h, w, 185, 185, seed=seed)
    soft = value_noise_2d(h, w, 68, 68, seed=seed + 1)
    return np.clip(plain * 0.28 + pebble * 0.46 + soft * 0.26, 0.0, 1.0)


def make_linen_weave(h, w, seed=17021):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    warp = np.sin(xx * 2.8) * 0.5 + 0.5
    weft = np.sin(yy * 2.8) * 0.5 + 0.5
    slub_h = value_noise_2d(h, w, 190, 26, seed=seed)
    slub_v = value_noise_2d(h, w, 26, 190, seed=seed + 1)
    grain = value_noise_2d(h, w, 140, 140, seed=seed + 2)
    return np.clip((warp + weft) * 0.22 + slub_h * 0.22 + slub_v * 0.16 + grain * 0.18, 0.0, 1.0)


def make_twill_weave(h, w, seed=17031, fine=False):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    freq = 3.0 if fine else 2.0
    twill = np.sin((xx * 1.15 + yy * 1.35) * freq) * 0.5 + 0.5
    grain = value_noise_2d(h, w, 140, 140, seed=seed)
    slub = value_noise_2d(h, w, 34, 175, seed=seed + 1)
    return np.clip(twill * 0.48 + grain * 0.32 + slub * 0.20, 0.0, 1.0)


def save_pbr_maps(key, img, detail_mask_img, weave, rough_base=0.78, detail_rough=0.66, normal_strength=1.15, tex_size=512):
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

    rough = np.clip(rough_base * (1.0 - d_arr * 0.22) + detail_rough * (d_arr * 0.22) + (0.5 - w_arr) * 0.06, 0.36, 0.95)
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


# ---- 1. LIGHT BLUE & WHITE STRIPED POPLIN (17-01 SHIRT DRESS) ----
def make_striped_shirt_tex(key="dress17_01_stripe", size=512, horizontal=False):
    W, H = size, size
    weave = make_poplin_weave(H, W, seed=17101 if not horizontal else 17105)
    soft = value_noise_2d(H, W, 24, 24, seed=17102) - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

    # Crisp medium-fine sky-blue & crisp white cotton poplin stripes
    coord = yy if horizontal else xx
    period = W / 36.0
    phase = (coord % period) / period
    # Crisp sky-blue stripe (width ~52%) alternating with crisp white (~48%)
    is_blue = ((phase > 0.08) & (phase < 0.58)).astype(np.float32)
    # Soft anti-aliased edge
    edge_soft = np.clip((phase - 0.04) / 0.06, 0.0, 1.0) * np.clip((0.62 - phase) / 0.06, 0.0, 1.0)
    m = is_blue * 0.5 + edge_soft * 0.5

    # White ground (244, 247, 252) -> Cornflower/sky blue stripe (114, 152, 204)
    r = 244.0 * (1.0 - m) + 112.0 * m + (weave - 0.5) * 9.0 + soft * 4.0
    g = 247.0 * (1.0 - m) + 148.0 * m + (weave - 0.5) * 9.0 + soft * 4.0
    b = 252.0 * (1.0 - m) + 202.0 * m + (weave - 0.5) * 10.0 + soft * 4.5

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 24)
    ed = ImageDraw.Draw(emb)

    if not horizontal:
        stitch = (96, 128, 174, 165)
        draw_dashed_stitch(d, ed, [(0, H - 10), (W, H - 10)], stitch, dash=5, gap=4, width=2, emb_val=135)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.78, detail_rough=0.68, normal_strength=0.96, tex_size=size)


# ---- 2. DUSTY ROSE / TERRACOTTA FLORAL VISCOSE (17-02 WRAP DRESS) ----
def make_rose_floral_tex(key="dress17_02_rose_floral", size=512):
    W, H = size, size
    weave = make_crepe_weave(H, W, seed=17201)
    soft = value_noise_2d(H, W, 22, 22, seed=17202) - 0.5

    # Warm dusty-rose / terracotta-blush viscose crepe ground
    r = 198.0 + (weave - 0.5) * 10.0 + soft * 6.0
    g = 128.0 + (weave - 0.5) * 9.0 + soft * 5.0
    b = 126.0 + (weave - 0.5) * 9.0 + soft * 5.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 16)
    ed = ImageDraw.Draw(emb)

    rng = np.random.default_rng(17205)
    cream = (244, 232, 224, 210)
    blush = (232, 188, 182, 195)
    twig = (224, 198, 192, 165)
    deep_rose = (162, 88, 88, 185)

    # Dense delicate botanical cream/blush floral silhouettes matching reference 17-02
    for _ in range(185):
        cx = int(rng.integers(0, W))
        cy = int(rng.integers(0, H))
        rad = float(rng.uniform(4.2, 8.2))
        ang0 = float(rng.uniform(0, math.pi * 2.0))
        is_flower = rng.random() > 0.25
        for ox in (-W, 0, W):
            for oy in (-H, 0, H):
                fx, fy = cx + ox, cy + oy
                if fx < -24 or fx > W + 24 or fy < -24 or fy > H + 24:
                    continue
                if is_flower:
                    # Delicate twig & leaves
                    lx = fx + math.cos(ang0) * (rad * 1.5)
                    ly = fy + math.sin(ang0) * (rad * 1.5)
                    d.line([(fx, fy), (lx, ly)], fill=twig, width=1)
                    d.ellipse([lx - 3.2, ly - 1.8, lx + 3.2, ly + 1.8], fill=blush)
                    # 5-petal cream botanical blossom
                    for p in range(5):
                        pa = ang0 + p * (2.0 * math.pi / 5.0)
                        px = fx + math.cos(pa) * (rad * 0.62)
                        py = fy + math.sin(pa) * (rad * 0.62)
                        pr = rad * 0.44
                        d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=cream)
                        ed.ellipse([px - pr, py - pr, px + pr, py + pr], fill=82)
                    d.ellipse([fx - 2.0, fy - 2.0, fx + 2.0, fy + 2.0], fill=deep_rose)
                else:
                    # Delicate botanical leaf sprig
                    for k in range(3):
                        ka = ang0 + (k - 1) * 0.55
                        lx = fx + math.cos(ka) * (rad * 1.1)
                        ly = fy + math.sin(ka) * (rad * 1.1)
                        d.ellipse([lx - 3.4, ly - 1.9, lx + 3.4, ly + 1.9], fill=blush)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.75, detail_rough=0.66, normal_strength=0.98, tex_size=size)


# ---- 3. MUSTARD YELLOW / GOLD DAISY FLORAL COTTON (17-03 A-LINE DRESS) ----
def make_mustard_floral_tex(key="dress17_03_mustard_floral", size=512):
    W, H = size, size
    weave = make_poplin_weave(H, W, seed=17301)
    soft = value_noise_2d(H, W, 20, 20, seed=17302) - 0.5

    # Warm sunny mustard-ochre woven cotton ground
    r = 226.0 + (weave - 0.5) * 11.0 + soft * 7.0
    g = 176.0 + (weave - 0.5) * 10.0 + soft * 6.0
    b = 58.0 + (weave - 0.5) * 8.0 + soft * 5.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 16)
    ed = ImageDraw.Draw(emb)

    rng = np.random.default_rng(17305)
    white_petal = (252, 248, 234, 228)
    cream_leaf = (242, 226, 174, 185)
    ochre_center = (196, 134, 34, 230)

    # Charming all-over white ditsy daisy & botanical print matching reference 17-03
    for _ in range(210):
        cx = int(rng.integers(0, W))
        cy = int(rng.integers(0, H))
        rad = float(rng.uniform(3.6, 6.8))
        ang0 = float(rng.uniform(0, math.pi * 2.0))
        for ox in (-W, 0, W):
            for oy in (-H, 0, H):
                fx, fy = cx + ox, cy + oy
                if fx < -20 or fx > W + 20 or fy < -20 or fy > H + 20:
                    continue
                # Tiny warm cream leaves
                lx = fx + math.cos(ang0) * (rad * 1.4)
                ly = fy + math.sin(ang0) * (rad * 1.4)
                d.ellipse([lx - 2.8, ly - 1.6, lx + 2.8, ly + 1.6], fill=cream_leaf)
                # 6-petal crisp white daisy
                for p in range(6):
                    pa = ang0 + p * (2.0 * math.pi / 6.0)
                    px = fx + math.cos(pa) * (rad * 0.65)
                    py = fy + math.sin(pa) * (rad * 0.65)
                    pr = rad * 0.42
                    d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=white_petal)
                    ed.ellipse([px - pr, py - pr, px + pr, py + pr], fill=86)
                d.ellipse([fx - 1.9, fy - 1.9, fx + 1.9, fy + 1.9], fill=ochre_center)

    stitch = (182, 136, 38, 175)
    draw_dashed_stitch(d, ed, [(0, H - 10), (W, H - 10)], stitch, dash=5, gap=4, width=2, emb_val=130)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.80, detail_rough=0.70, normal_strength=1.00, tex_size=size)


# ---- 4. CREAM / IVORY VINTAGE FLORAL COTTON (17-04 SUNDRESS WITH STRAPS) ----
def make_cream_sundress_floral_tex(key="dress17_04_cream_floral", size=512):
    W, H = size, size
    weave = make_crepe_weave(H, W, seed=17401)
    soft = value_noise_2d(H, W, 22, 22, seed=17402) - 0.5

    # Soft luminous cream/ivory lightweight summer cotton
    r = 244.0 + (weave - 0.5) * 9.0 + soft * 5.0
    g = 238.0 + (weave - 0.5) * 9.0 + soft * 5.0
    b = 224.0 + (weave - 0.5) * 9.0 + soft * 5.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 16)
    ed = ImageDraw.Draw(emb)

    rng = np.random.default_rng(17405)
    petal_palettes = [
        (208, 108, 92, 228),   # coral terracotta rose
        (224, 146, 132, 220),  # soft peach blossom
        (192, 86, 82, 220),    # vintage crimson-rose
        (228, 178, 118, 215),  # warm butter-apricot
    ]
    leaf_col = (114, 136, 94, 200)
    leaf_dark = (88, 108, 74, 185)
    center_col = (238, 198, 110, 235)

    # Medium-scale romantic garden floral bouquets matching reference 17-04
    for _ in range(92):
        cx = int(rng.integers(0, W))
        cy = int(rng.integers(0, H))
        rad = float(rng.uniform(5.8, 10.6))
        pcol = petal_palettes[int(rng.integers(0, len(petal_palettes)))]
        ang0 = float(rng.uniform(0, math.pi * 2.0))
        for ox in (-W, 0, W):
            for oy in (-H, 0, H):
                fx, fy = cx + ox, cy + oy
                if fx < -32 or fx > W + 32 or fy < -32 or fy > H + 32:
                    continue
                # Botanical sage-green leaves around each rose cluster
                for lidx in range(3):
                    la = ang0 + lidx * 2.1
                    lx = fx + math.cos(la) * (rad * 1.45)
                    ly = fy + math.sin(la) * (rad * 1.45)
                    d.line([(fx, fy), (lx, ly)], fill=leaf_dark, width=1)
                    d.ellipse([lx - 4.5, ly - 2.6, lx + 4.5, ly + 2.6], fill=leaf_col)
                # 5-petal garden flower
                for p in range(5):
                    pa = ang0 + p * (2.0 * math.pi / 5.0)
                    px = fx + math.cos(pa) * (rad * 0.58)
                    py = fy + math.sin(pa) * (rad * 0.58)
                    pr = rad * 0.48
                    d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=pcol)
                    ed.ellipse([px - pr, py - pr, px + pr, py + pr], fill=92)
                d.ellipse([fx - 2.4, fy - 2.4, fx + 2.4, fy + 2.4], fill=center_col)

    stitch = (214, 202, 180, 175)
    draw_dashed_stitch(d, ed, [(0, 12), (W, 12)], stitch, dash=5, gap=4, width=2, emb_val=145)
    draw_dashed_stitch(d, ed, [(0, H - 10), (W, H - 10)], stitch, dash=5, gap=4, width=2, emb_val=130)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.80, detail_rough=0.72, normal_strength=1.02, tex_size=size)


# ---- 5. OLIVE GREEN SLUBBED LINEN-COTTON (17-05 SMOCK DRESS) ----
def make_olive_linen_tex(key="dress17_05_olive_linen", size=512):
    W, H = size, size
    weave = make_linen_weave(H, W, seed=17501)
    soft = value_noise_2d(H, W, 18, 28, seed=17502) - 0.5

    # Rich earthy olive-moss linen-cotton matching reference 17-05
    r = 92.0 + (weave - 0.5) * 16.0 + soft * 8.0
    g = 102.0 + (weave - 0.5) * 16.0 + soft * 8.0
    b = 62.0 + (weave - 0.5) * 12.0 + soft * 6.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 24)
    ed = ImageDraw.Draw(emb)

    stitch = (68, 76, 44, 195)
    draw_dashed_stitch(d, ed, [(0, 14), (W, 14)], stitch, dash=5, gap=4, width=2, emb_val=145)
    draw_dashed_stitch(d, ed, [(0, H - 10), (W, H - 10)], stitch, dash=5, gap=4, width=2, emb_val=135)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.84, detail_rough=0.74, normal_strength=1.18, tex_size=size)


# ---- 6. CLASSIC INDIGO DENIM + FRAYED HEM & WHITE TEE (17-06 PINAFORE DRESS) ----
def make_pinafore_denim_tex(key="dress17_06_denim", size=512):
    W, H = size, size
    weave = make_twill_weave(H, W, seed=17601, fine=False)
    fade_v = value_noise_2d(H, W, 18, 92, seed=17602) - 0.5
    slub = value_noise_2d(H, W, 180, 32, seed=17603) - 0.5

    # Classic medium-dark indigo denim
    r = 42.0 + (weave - 0.5) * 18.0 + fade_v * 14.0 + slub * 10.0
    g = 70.0 + (weave - 0.5) * 20.0 + fade_v * 16.0 + slub * 11.0
    b = 114.0 + (weave - 0.5) * 24.0 + fade_v * 18.0 + slub * 12.0

    # Subtle authentic vertical wash along front skirt (u ~ 0.42 and 0.58)
    xx = np.linspace(0.0, 1.0, W, dtype=np.float32)[None, :]
    yy = np.linspace(0.0, 1.0, H, dtype=np.float32)[:, None]
    wash_l = np.exp(-((xx - 0.43) / 0.09) ** 2) * np.exp(-((yy - 0.56) / 0.28) ** 2)
    wash_r = np.exp(-((xx - 0.57) / 0.09) ** 2) * np.exp(-((yy - 0.56) / 0.28) ** 2)
    wash = (wash_l + wash_r) * 15.0
    r += wash * 0.95
    g += wash * 1.05
    b += wash * 1.15

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    ochre = (196, 150, 82, 224)
    dk_seam = (24, 40, 68, 195)

    # Waist seam & side seams with ochre contrast topstitching
    draw_dashed_stitch(d, ed, [(0, 14), (W, 14)], ochre, dash=6, gap=4, width=2)
    for sx in (3, int(W * 0.25), int(W * 0.50), int(W * 0.75)):
        d.line([(sx, 0), (sx, H - 18)], fill=dk_seam, width=2)
        draw_dashed_stitch(d, ed, [(sx + 4, 0), (sx + 4, H - 18)], ochre, dash=6, gap=4, width=2)

    # Bottom frayed raw denim hem band (pale distressed threads at bottom edge!)
    rng = np.random.default_rng(17609)
    for fx in range(0, W, 2):
        fh = int(rng.integers(7, 16))
        col_f = (212, 220, 232, 235) if rng.random() > 0.35 else (142, 166, 198, 225)
        d.line([(fx, H - fh), (fx, H)], fill=col_f, width=2)
        ed.line([(fx, H - fh), (fx, H)], fill=165, width=2)
    draw_dashed_stitch(d, ed, [(0, H - 17), (W, H - 17)], ochre, dash=5, gap=4, width=2)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.86, detail_rough=0.72, normal_strength=1.35, tex_size=size)


def make_denim_solid_tex(key="dress17_06_denim_solid", size=512):
    """Clean indigo denim twill without bottom fray (for bib, pockets, straps)."""
    W, H = size, size
    weave = make_twill_weave(H, W, seed=17611, fine=False)
    fade_v = value_noise_2d(H, W, 20, 60, seed=17612) - 0.5
    r = 44.0 + (weave - 0.5) * 18.0 + fade_v * 12.0
    g = 72.0 + (weave - 0.5) * 20.0 + fade_v * 14.0
    b = 116.0 + (weave - 0.5) * 24.0 + fade_v * 16.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)
    ochre = (196, 150, 82, 224)
    # Perimeter contrast topstitching (great on bib, pockets & straps!)
    draw_dashed_stitch(d, ed, [(12, 12), (W - 12, 12)], ochre, dash=7, gap=5, width=3)
    draw_dashed_stitch(d, ed, [(12, H - 12), (W - 12, H - 12)], ochre, dash=7, gap=5, width=3)
    draw_dashed_stitch(d, ed, [(12, 12), (12, H - 12)], ochre, dash=7, gap=5, width=3)
    draw_dashed_stitch(d, ed, [(W - 12, 12), (W - 12, H - 12)], ochre, dash=7, gap=5, width=3)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.86, detail_rough=0.72, normal_strength=1.32, tex_size=size)


def make_white_tee_tex(key="dress17_06_white_tee", size=512):
    W, H = size, size
    weave = make_poplin_weave(H, W, seed=17621)
    r = 245.0 + (weave - 0.5) * 8.0
    g = 244.0 + (weave - 0.5) * 8.0
    b = 242.0 + (weave - 0.5) * 8.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 12)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.80, detail_rough=0.72, normal_strength=0.85, tex_size=size)


# Generate all PBR texture sets
TEX_01_STRIPE_V = make_striped_shirt_tex("dress17_01_stripe_v", horizontal=False)
TEX_01_STRIPE_H = make_striped_shirt_tex("dress17_01_stripe_h", horizontal=True)
TEX_02_ROSE = make_rose_floral_tex("dress17_02_rose_floral")
TEX_03_MUSTARD = make_mustard_floral_tex("dress17_03_mustard_floral")
TEX_04_CREAM = make_cream_sundress_floral_tex("dress17_04_cream_floral")
TEX_05_OLIVE = make_olive_linen_tex("dress17_05_olive_linen")
TEX_06_DENIM = make_pinafore_denim_tex("dress17_06_denim")
TEX_06_DENIM_SOLID = make_denim_solid_tex("dress17_06_denim_solid")
TEX_06_WHITE_TEE = make_white_tee_tex("dress17_06_white_tee")


def load_packed_image(filename, colorspace="sRGB"):
    path = os.path.join(TMP_TEX, filename)
    img = bpy.data.images.load(path, check_existing=True)
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    img.pack()
    return img


def make_garment_mat(name, base_color=(1.0, 1.0, 1.0), roughness=0.78, metallic=0.0, sheen=0.24, tex_tuple=None, uv_scale=(1.0, 1.0), normal_strength=0.50):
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


# Materials for Batch 17
MAT_NAVY_BTN = make_garment_mat("Mat_Dress17_NavyButton", (0.12, 0.16, 0.24), roughness=0.32, metallic=0.10, sheen=0.10)
MAT_SILVER_HARDWARE = make_garment_mat("Mat_Dress17_SilverHardware", (0.76, 0.78, 0.80), roughness=0.26, metallic=0.90, sheen=0.06)

MAT_01_STRIPE_V = make_garment_mat("Mat_Dress17_01_ShirtStripe", roughness=0.78, sheen=0.24, tex_tuple=TEX_01_STRIPE_V, uv_scale=(1.4, 1.0), normal_strength=0.46)
MAT_01_STRIPE_H = make_garment_mat("Mat_Dress17_01_ShirtYoke", roughness=0.78, sheen=0.24, tex_tuple=TEX_01_STRIPE_H, uv_scale=(1.0, 1.2), normal_strength=0.46)
MAT_02_ROSE = make_garment_mat("Mat_Dress17_02_WrapRose", roughness=0.74, sheen=0.34, tex_tuple=TEX_02_ROSE, uv_scale=(2.2, 2.0), normal_strength=0.46)
MAT_03_MUSTARD = make_garment_mat("Mat_Dress17_03_ALineMustard", roughness=0.79, sheen=0.26, tex_tuple=TEX_03_MUSTARD, uv_scale=(2.2, 1.9), normal_strength=0.48)
MAT_04_CREAM = make_garment_mat("Mat_Dress17_04_SundressCream", roughness=0.80, sheen=0.28, tex_tuple=TEX_04_CREAM, uv_scale=(2.4, 1.5), normal_strength=0.46)
MAT_05_OLIVE = make_garment_mat("Mat_Dress17_05_SmockOlive", roughness=0.84, sheen=0.20, tex_tuple=TEX_05_OLIVE, uv_scale=(1.8, 1.4), normal_strength=0.56)
MAT_06_DENIM = make_garment_mat("Mat_Dress17_06_PinaforeDenim", roughness=0.86, sheen=0.14, tex_tuple=TEX_06_DENIM, uv_scale=(1.0, 1.0), normal_strength=0.62)
MAT_06_DENIM_SOLID = make_garment_mat("Mat_Dress17_06_PinaforeBib", roughness=0.86, sheen=0.14, tex_tuple=TEX_06_DENIM_SOLID, uv_scale=(1.0, 1.0), normal_strength=0.60)
MAT_06_WHITE_TEE = make_garment_mat("Mat_Dress17_06_WhiteTee", roughness=0.80, sheen=0.22, tex_tuple=TEX_06_WHITE_TEE, uv_scale=(1.0, 1.0), normal_strength=0.42)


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


def create_loft_mesh(name, sections, mat, segs=64, subdiv=1, sculpt_fn=None, solidify=0.0):
    """Creates a UV-unwrapped lofted garment mesh.
    ang starts at pi/2 (+Y, centre-back) so u=0 and u=1 are centre-back and u=0.5 is centre-front (-Y).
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


def create_open_arc_panel(name, sections, ang_start, ang_end, mat, cols=36, subdiv=1, sculpt_fn=None, solidify=0.0):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    z_min = min(s[0] for s in sections)
    z_max = max(s[0] for s in sections)
    rows = []
    for sec in sections:
        z, cx, cy, rx, ry = sec[:5]
        back_b = sec[5] if len(sec) > 5 else 0.0
        front_b = sec[6] if len(sec) > 6 else 0.0
        row = []
        for ci in range(cols):
            u = ci / max(1, cols - 1)
            ang = ang_start + (ang_end - ang_start) * u
            ca, sa = math.cos(ang), math.sin(ang)
            x = cx + rx * ca
            y = cy + ry * sa
            if sa < 0.0:
                y -= front_b * ((-sa) ** 1.5)
            else:
                y += back_b * (sa ** 1.4)
            if sculpt_fn is not None:
                x, y, z_mod = sculpt_fn(x, y, z, ca, sa, u)
            else:
                z_mod = z
            row.append(bm.verts.new((x, y, z_mod)))
        rows.append(row)

    for ri in range(len(sections) - 1):
        v0 = (sections[ri][0] - z_min) / max(1e-5, z_max - z_min)
        v1 = (sections[ri + 1][0] - z_min) / max(1e-5, z_max - z_min)
        for ci in range(cols - 1):
            u0 = ci / max(1, cols - 1)
            u1 = (ci + 1) / max(1, cols - 1)
            f = bm.faces.new((rows[ri][ci], rows[ri][ci + 1], rows[ri + 1][ci + 1], rows[ri + 1][ci]))
            f.smooth = True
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


def create_pocket_box(name, center, size_xyz, mat, rot_z=0.0, rot_x=0.0, taper_bottom=0.0, bevel_w=0.0028):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    sx, sy, sz = size_xyz
    cz, sz_r = math.cos(rot_z), math.sin(rot_z)
    cx_r, sx_r = math.cos(rot_x), math.sin(rot_x)
    for v in bm.verts:
        lx = v.co.x * sx
        ly = v.co.y * sy
        lz = v.co.z * sz
        if taper_bottom > 0.0 and v.co.z < 0.0:
            lx *= (1.0 - taper_bottom)
        # Pitch around X then yaw around Z
        ly1 = ly * cx_r - lz * sx_r
        lz1 = ly * sx_r + lz * cx_r
        rx = lx * cz - ly1 * sz_r
        ry = lx * sz_r + ly1 * cz
        v.co.x = center[0] + rx
        v.co.y = center[1] + ry
        v.co.z = center[2] + lz1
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


def create_bow_knot(name, pos, mat, scale=1.0, facing_front=True, rot_z=0.0):
    """Creates a neat 3D fabric waist/back bow (center knot + 2 loops + 2 hanging ribbon tails)."""
    parts = []
    y_dir = -1.0 if facing_front else 1.0
    cz, sz = math.cos(rot_z), math.sin(rot_z)

    def xform(lx, ly, lz):
        rx = lx * cz - ly * sz
        ry = lx * sz + ly * cz
        return (pos[0] + rx * scale, pos[1] + ry * scale, pos[2] + lz * scale)

    knot = create_button_disc(f"{name}_knot", pos, 0.011 * scale, 0.014 * scale, mat)
    parts.append(knot)

    for sign, tag in ((-1.0, "R"), (1.0, "L")):
        loop_pts = [
            (xform(0.0, 0.0, 0.0), 0.007 * scale, 0.005 * scale),
            (xform(sign * 0.022, y_dir * 0.012, 0.014), 0.009 * scale, 0.005 * scale),
            (xform(sign * 0.044, y_dir * 0.016, 0.004), 0.010 * scale, 0.0045 * scale),
            (xform(sign * 0.024, y_dir * 0.012, -0.012), 0.008 * scale, 0.005 * scale),
            (xform(0.0, 0.0, 0.0), 0.006 * scale, 0.005 * scale),
        ]
        lp = create_tube_along_points(f"{name}_loop_{tag}", loop_pts, mat, segs=12, cap_start=True, cap_end=True, subdiv=1)
        parts.append(lp)

        tail_pts = [
            (xform(sign * 0.006, y_dir * 0.004, -0.004), 0.008 * scale, 0.004 * scale),
            (xform(sign * 0.018, y_dir * 0.014, -0.055), 0.010 * scale, 0.0038 * scale),
            (xform(sign * 0.026, y_dir * 0.022, -0.115), 0.012 * scale, 0.0035 * scale),
            (xform(sign * 0.030, y_dir * 0.028, -0.165), 0.011 * scale, 0.0030 * scale),
        ]
        tl = create_tube_along_points(f"{name}_tail_{tag}", tail_pts, mat, segs=10, cap_start=True, cap_end=True, subdiv=1)
        parts.append(tl)

    return parts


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


def make_dress_weights(phys_scale=0.40, z_hem=0.54):
    """Full-body dress skinning: exact Chest/Spine/Hips bodice tracking above waist,
    smooth Thigh/Shin leg tracking + progressive Skirt_Front/Back/L/R cloth physics below waist.
    """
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

        phys_t = smoothstep(0.94, max(0.18, z_hem), z) * phys_scale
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
            shin_t = smoothstep(0.46, 0.18, z)
            thigh_w = rem * 0.88 * (1.0 - 0.50 * shin_t)
            shin_w = rem * 0.88 * (0.50 * shin_t)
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
# 3. SHARED STRUCTURAL GARMENT HELPERS (COLLARS, SLEEVES)
# ============================================================
def build_folded_shirt_collar(name, mat, collar_pad=0.002, flap_drop=0.056):
    parts = []
    collar_band_sec = [
        (1.360, 0.0, 0.002, 0.084 + collar_pad, 0.066 + collar_pad, 0.002, 0.002),
        (1.374, 0.0, 0.002, 0.073 + collar_pad, 0.059 + collar_pad, 0.002, 0.002),
        (1.386, 0.0, 0.002, 0.067 + collar_pad, 0.055 + collar_pad, 0.002, 0.002),
    ]
    collar_band = create_open_arc_panel(
        f"{name}_collar_band", collar_band_sec, -math.pi * 0.5 + 0.42, math.pi * 1.5 - 0.42,
        mat, cols=36, subdiv=1, solidify=0.0028,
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
        f"{name}_collar_flap", flap_sec, -math.pi * 0.5 + 0.24, math.pi * 1.5 - 0.24,
        mat, cols=42, subdiv=1, sculpt_fn=sculpt_collar_flap, solidify=0.0028,
    )
    assign_weights(collar_flap, torso_weights)
    parts.append(collar_flap)
    return parts


# ============================================================
# 4. BUILD ALL 6 DISTINCT BATCH 17 CASUAL WESTERN DRESSES
# ============================================================

# ------------------------------------------------------------
# 17-01: SHIRT DRESS (Light Blue & White Striped Cotton Poplin)
# ------------------------------------------------------------
def build_01_shirt_dress():
    name = "dress_17_01_shirt"
    parts = []
    dw = make_dress_weights(phys_scale=0.34, z_hem=0.575)

    # 1. Relaxed tailored shirt-dress body (collar -> curved shirttail above-knee hem)
    body_sec = [
        (0.575, 0.0,  0.003, 0.236, 0.168, 0.022, 0.013),
        (0.650, 0.0,  0.002, 0.228, 0.160, 0.025, 0.013),
        (0.735, 0.0,  0.001, 0.218, 0.150, 0.029, 0.012),
        (0.820, 0.0,  0.001, 0.208, 0.140, 0.032, 0.011),
        (0.900, 0.0,  0.000, 0.194, 0.128, 0.028, 0.011),
        (0.960, 0.0, -0.002, 0.160, 0.108, 0.015, 0.011),
        (0.995, 0.0, -0.003, 0.146, 0.101, 0.010, 0.011),  # cinched waist under belt
        (1.060, 0.0, -0.004, 0.156, 0.109, 0.011, 0.013),
        (1.135, 0.0, -0.005, 0.162, 0.114, 0.011, 0.015),
        (1.205, 0.0, -0.007, 0.168, 0.120, 0.010, 0.018),
        (1.280, 0.0, -0.004, 0.160, 0.104, 0.008, 0.012),
        (1.330, 0.0, -0.001, 0.149, 0.088, 0.006, 0.006),
        (1.356, 0.0,  0.001, 0.128, 0.075, 0.004, 0.004),
        (1.368, 0.0,  0.002, 0.092, 0.068, 0.003, 0.003),
    ]

    def sculpt_shirt_dress(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.044)
        # Open V-notch at collar top
        if z > 1.24 and sa < -0.15 and abs(x) < 0.056:
            t_top = smoothstep(1.24, 1.368, z)
            wf = max(0.0, 1.0 - abs(x) / 0.056) * smoothstep(-0.15, -0.60, sa)
            z -= 0.082 * wf * t_top
        # Classic curved shirttail hem: sides (|ca| -> 1) curve UP by ~7.5 cm!
        if z < 0.72:
            hem_t = smoothstep(0.72, 0.575, z)
            side_curve = (abs(ca) ** 2.6) * 0.074 * hem_t
            z += side_curve
        # Soft vertical gathers radiating from waist belt
        if 0.60 < z < 1.05:
            gt = math.sin(smoothstep(0.60, 1.05, z) * math.pi)
            wave = math.sin(ang * 14.0) * 0.005 * gt
            r_len = math.hypot(x, y)
            if r_len > 1e-5:
                x += (x / r_len) * wave
                y += (y / r_len) * wave
        return (x, y, z)

    body = create_loft_mesh(f"{name}_body", body_sec, MAT_01_STRIPE_V, segs=72, subdiv=1, sculpt_fn=sculpt_shirt_dress, solidify=0.0035)
    assign_weights(body, dw)
    parts.append(body)

    # 2. Horizontal-striped upper back yoke panel (signature detail in Back View!)
    yoke_sec = [
        (1.245, 0.0, -0.003, 0.165, 0.114, 0.011, 0.0),
        (1.300, 0.0, -0.002, 0.158, 0.100, 0.008, 0.0),
        (1.345, 0.0,  0.000, 0.140, 0.082, 0.005, 0.0),
        (1.366, 0.0,  0.002, 0.098, 0.070, 0.003, 0.0),
    ]
    yoke = create_open_arc_panel(
        f"{name}_back_yoke", yoke_sec, math.pi * 0.18, math.pi * 0.82,
        MAT_01_STRIPE_H, cols=28, subdiv=1, solidify=0.0022,
    )
    assign_weights(yoke, torso_weights)
    parts.append(yoke)

    # 3. Structured pointed folded shirt collar
    parts.extend(build_folded_shirt_collar(name, MAT_01_STRIPE_V, collar_pad=0.003, flap_drop=0.056))

    # 4. Full-length centre-front button placket + 8 small navy buttons
    placket_pts = [
        ((0.0, -0.098, 1.290), 0.014, 0.0055),
        ((0.0, -0.148, 1.200), 0.014, 0.0055),
        ((0.0, -0.128, 1.080), 0.014, 0.0055),
        ((0.0, -0.116, 0.995), 0.014, 0.0055),
        ((0.0, -0.145, 0.880), 0.015, 0.0055),
        ((0.0, -0.164, 0.740), 0.015, 0.0055),
        ((0.0, -0.183, 0.585), 0.015, 0.0055),
    ]
    placket = create_tube_along_points(f"{name}_placket", placket_pts, MAT_01_STRIPE_V, segs=12, cap_start=True, cap_end=True, subdiv=1)
    assign_weights(placket, dw)
    parts.append(placket)

    btn_coords = [
        (0.0, -0.124, 1.265),
        (0.0, -0.153, 1.195),
        (0.0, -0.138, 1.120),
        (0.0, -0.124, 1.045),
        (0.0, -0.137, 0.915),
        (0.0, -0.154, 0.825),
        (0.0, -0.168, 0.730),
        (0.0, -0.182, 0.635),
    ]
    for bi, bpos in enumerate(btn_coords):
        btn = create_button_disc(f"{name}_btn_{bi}", bpos, 0.0056, 0.0042, MAT_NAVY_BTN)
        assign_weights(btn, dw)
        parts.append(btn)

    # 5. Left chest stitched patch pocket (wearer's left = +X)
    pocket = create_pocket_box(
        f"{name}_chest_pocket",
        (0.068, -0.152, 1.205),
        (0.066, 0.010, 0.074),
        MAT_01_STRIPE_V,
        rot_z=-0.22,
        taper_bottom=0.08,
        bevel_w=0.0022,
    )
    assign_weights(pocket, torso_weights)
    parts.append(pocket)

    # 6. Rolled 3/4 sleeves with full shoulder-cap coverage, turned-up 3D cuff & buttoned roll-tab strap
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        aw = arm_weights(sname)
        sl_pts = [
            ((sx * 0.114,  0.000, 1.334), 0.056, 0.056),
            ((sx * 0.156,  0.002, 1.314), 0.062, 0.062),
            ((sx * 0.184,  0.003, 1.215), 0.054, 0.055),
            ((sx * 0.198,  0.004, 1.135), 0.050, 0.051),
            ((sx * 0.210,  0.004, 1.062), 0.048, 0.049),
            ((sx * 0.220, -0.001, 1.005), 0.046, 0.047),
        ]
        sl = create_tube_along_points(f"{name}_sleeve_{sname}", sl_pts, MAT_01_STRIPE_V, segs=24, subdiv=1)
        assign_weights(sl, aw)
        parts.append(sl)

        # Crisp turned-up 3/4 rolled cuff
        cuff_pts = [
            ((sx * 0.216,  0.001, 1.032), 0.052, 0.053),
            ((sx * 0.220, -0.001, 1.010), 0.053, 0.054),
            ((sx * 0.223, -0.003, 0.990), 0.051, 0.052),
        ]
        cuff = create_tube_along_points(f"{name}_cuff_{sname}", cuff_pts, MAT_01_STRIPE_H, segs=24, subdiv=1)
        assign_weights(cuff, aw)
        parts.append(cuff)

        # Roll-up tab strap + small navy button on outer sleeve
        tab = create_pocket_box(
            f"{name}_tab_{sname}",
            (sx * 0.268, 0.002, 1.044),
            (0.008, 0.018, 0.058),
            MAT_01_STRIPE_V,
            bevel_w=0.0018,
        )
        assign_weights(tab, aw)
        parts.append(tab)
        tbtn = create_button_disc(f"{name}_tbtn_{sname}", (sx * 0.273, 0.002, 1.062), 0.0046, 0.0036, MAT_NAVY_BTN)
        assign_weights(tbtn, aw)
        parts.append(tbtn)

    # 7. Self-fabric striped waist tie belt + 3D knotted bow & tails
    belt_sec = [
        (0.980, 0.0, -0.003, 0.156, 0.109, 0.013, 0.013),
        (0.998, 0.0, -0.003, 0.154, 0.108, 0.012, 0.013),
        (1.016, 0.0, -0.003, 0.156, 0.109, 0.012, 0.013),
    ]
    belt = create_loft_mesh(f"{name}_belt", belt_sec, MAT_01_STRIPE_H, segs=64, subdiv=1, solidify=0.004)
    assign_weights(belt, torso_weights)
    parts.append(belt)

    bow_parts = create_bow_knot(f"{name}_bow", (0.048, -0.122, 0.994), MAT_01_STRIPE_V, scale=1.08, facing_front=True, rot_z=-0.22)
    for bp in bow_parts:
        assign_weights(bp, dw)
        parts.append(bp)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 17-02: WRAP DRESS (Dusty Rose Floral Surplice & Asymmetric Ruffle)
# ------------------------------------------------------------
def build_02_wrap_dress():
    name = "dress_17_02_wrap"
    parts = []
    dw = make_dress_weights(phys_scale=0.52, z_hem=0.445)

    # 1. Surplice V-neck bodice + flowing high-low asymmetric wrap skirt
    n_skirt = 8
    dress_sec = []
    for si in range(n_skirt):
        t = si / (n_skirt - 1)  # 0 = hem, 1 = waist (0.985)
        z_ref = 0.450 + (0.985 - 0.450) * t
        flare = (1.0 - t) ** 1.15
        rx = 0.146 + 0.148 * flare
        ry = 0.100 + 0.118 * flare
        back_b = 0.028 * smoothstep(0.60, 0.88, z_ref) + 0.012
        front_b = 0.011
        dress_sec.append((z_ref, 0.0, 0.005 * flare, rx, ry, back_b, front_b))

    # Add fitted surplice bodice rings above waist
    dress_sec.extend([
        (1.055, 0.0, -0.004, 0.150, 0.104, 0.009, 0.013),
        (1.130, 0.0, -0.005, 0.156, 0.109, 0.009, 0.015),
        (1.200, 0.0, -0.007, 0.163, 0.115, 0.009, 0.018),
        (1.275, 0.0, -0.004, 0.154, 0.098, 0.008, 0.011),
        (1.326, 0.0, -0.001, 0.145, 0.084, 0.006, 0.006),
        (1.352, 0.0,  0.001, 0.126, 0.072, 0.004, 0.004),
        (1.364, 0.0,  0.002, 0.098, 0.064, 0.003, 0.003),
    ])

    def sculpt_wrap_dress(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.044)
        # Deep graceful surplice V-neckline in front
        if z > 1.12 and sa < -0.12 and abs(x) < 0.098:
            t_top = smoothstep(1.12, 1.364, z)
            wf = max(0.0, 1.0 - abs(x) / 0.098) * smoothstep(-0.12, -0.52, sa)
            z -= 0.205 * wf * t_top
        # Clean shallow back neckline
        if z > 1.24 and sa > 0.18 and abs(x) < 0.084:
            t_top = smoothstep(1.24, 1.364, z)
            wb = smoothstep(0.084, 0.010, abs(x)) * smoothstep(0.18, 0.56, sa)
            z -= 0.048 * wb * t_top
        # High-low asymmetric tulip wrap hemline (higher at front-right, lower at back)
        if z < 0.985:
            sk_t = smoothstep(0.985, 0.450, z)
            front_lift = max(0.0, -sa) ** 1.3 * (0.088 + 0.042 * max(0.0, -ca))
            z += front_lift * sk_t
            # Soft romantic viscose vertical drape flutes
            wave = math.sin(ang * 12.0 + 0.3) * 0.65 + math.sin(ang * 6.0 - 0.6) * 0.35
            r_len = math.hypot(x, y)
            if r_len > 1e-5:
                amp = 0.018 * (sk_t ** 1.25)
                x += (x / r_len) * (wave * amp)
                y += (y / r_len) * (wave * amp)
        return (x, y, z)

    body = create_loft_mesh(f"{name}_body", dress_sec, MAT_02_ROSE, segs=96, subdiv=1, sculpt_fn=sculpt_wrap_dress, solidify=0.0030)
    assign_weights(body, dw)
    parts.append(body)

    # 2. Separate 3D Overlapping Surplice Bodice Cross-Edge (adds unmistakable wrap construction!)
    cross_pts = [
        ((-0.092, -0.072, 1.318), 0.012, 0.0045),
        ((-0.044, -0.146, 1.225), 0.013, 0.0045),
        (( 0.004, -0.142, 1.135), 0.013, 0.0045),
        (( 0.048, -0.120, 1.055), 0.013, 0.0045),
        (( 0.084, -0.102, 0.988), 0.012, 0.0045),
    ]
    cross_edge = create_tube_along_points(f"{name}_surplice_edge", cross_pts, MAT_02_ROSE, segs=12, cap_start=True, cap_end=True, subdiv=1)
    assign_weights(cross_edge, torso_weights)
    parts.append(cross_edge)

    # 3. Short Airy 3D Flutter Sleeves with full shoulder-cap coverage
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        aw = arm_weights(sname)
        fl_pts = [
            ((sx * 0.114, 0.000, 1.334), 0.054, 0.054),
            ((sx * 0.156, 0.002, 1.312), 0.062, 0.062),
            ((sx * 0.186, 0.003, 1.242), 0.070, 0.068),
            ((sx * 0.214, 0.004, 1.182), 0.084, 0.078),
        ]
        fl = create_tube_along_points(f"{name}_flutter_{sname}", fl_pts, MAT_02_ROSE, segs=28, subdiv=1)
        for v in fl.data.vertices:
            if v.co.z < 1.26:
                ft = smoothstep(1.26, 1.18, v.co.z)
                ang_s = math.atan2(v.co.y, v.co.x - sx * 0.19)
                w = math.sin(ang_s * 6.0) * 0.009 * ft
                v.co.x += math.cos(ang_s) * w
                v.co.y += math.sin(ang_s) * w
        assign_weights(fl, aw)
        parts.append(fl)

    # 4. Waistband + 3D Side Tie Bow on wearer's left hip (+X)
    wb_sec = [
        (0.972, 0.0, -0.003, 0.152, 0.105, 0.011, 0.011),
        (0.996, 0.0, -0.003, 0.149, 0.104, 0.010, 0.011),
    ]
    wb = create_loft_mesh(f"{name}_wb", wb_sec, MAT_02_ROSE, segs=64, subdiv=1, solidify=0.0036)
    assign_weights(wb, torso_weights)
    parts.append(wb)

    bow_parts = create_bow_knot(f"{name}_side_bow", (0.122, -0.088, 0.982), MAT_02_ROSE, scale=1.05, facing_front=True, rot_z=-0.72)
    for bp in bow_parts:
        assign_weights(bp, dw)
        parts.append(bp)

    # 5. Cascading 3D Diagonal Wrap Ruffle Flounce + Overlapping Hem Ruffle (zero gap!)
    mesh = bpy.data.meshes.new(f"{name}_wrap_ruffle")
    ruffle_obj = bpy.data.objects.new(f"{name}_wrap_ruffle", mesh)
    bpy.context.collection.objects.link(ruffle_obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    n_v = 28
    n_u = 12
    grid = []
    for iv in range(n_v):
        tv = iv / (n_v - 1)
        z_base = 0.970 - tv * 0.425
        ang_anchor = -math.pi * 0.20 - tv * (math.pi * 0.56)
        flare_v = tv ** 1.15
        rx_s = 0.152 + 0.148 * flare_v
        ry_s = 0.106 + 0.118 * flare_v
        row = []
        for iu in range(n_u):
            tu = iu / (n_u - 1)
            edge_w = tu ** 1.35
            end_taper = math.sin(tv * math.pi) ** 0.45
            flounce_w = (0.048 + 0.024 * tv) * end_taper
            ca, sa = math.cos(ang_anchor), math.sin(ang_anchor)
            r_wave = math.sin(tv * math.pi * 10.0) * 0.022 * edge_w * end_taper
            clearance = 0.008 + 0.018 * edge_w + r_wave
            x = (rx_s + clearance) * ca
            y = (ry_s + clearance) * sa
            z_cur = z_base - flounce_w * tu + math.cos(tv * math.pi * 10.0) * 0.009 * edge_w * end_taper
            row.append(bm.verts.new((x, y, z_cur)))
        grid.append(row)

    for iv in range(n_v - 1):
        for iu in range(n_u - 1):
            f = bm.faces.new((grid[iv][iu], grid[iv][iu + 1], grid[iv + 1][iu + 1], grid[iv + 1][iu]))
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
    ruffle_obj.data.materials.append(MAT_02_ROSE)
    smod = ruffle_obj.modifiers.new("Solidify", 'SOLIDIFY')
    smod.thickness = 0.0026
    smod.offset = 1.0
    bpy.context.view_layer.objects.active = ruffle_obj
    bpy.ops.object.modifier_apply(modifier=smod.name)
    assign_weights(ruffle_obj, make_dress_weights(phys_scale=0.58, z_hem=0.445))
    parts.append(ruffle_obj)

    # Bottom hem ruffle band overlapping smoothly with the main skirt (zero gap!)
    hem_sec = [
        (0.420, 0.0, 0.007, 0.312, 0.236, 0.022, 0.014),
        (0.468, 0.0, 0.005, 0.294, 0.219, 0.020, 0.012),
        (0.525, 0.0, 0.004, 0.272, 0.198, 0.018, 0.011),
    ]

    def sculpt_hem_ruffle(x, y, z, ca, sa, ang, v_norm):
        sk_t = smoothstep(0.985, 0.450, min(z, 0.525))
        front_lift = max(0.0, -sa) ** 1.3 * (0.088 + 0.042 * max(0.0, -ca)) * sk_t
        z += front_lift
        fl_t = 1.0 - v_norm
        wave = math.sin(ang * 20.0) * 0.013 * fl_t
        r_len = math.hypot(x, y)
        if r_len > 1e-5:
            x += (x / r_len) * wave
            y += (y / r_len) * wave
        return (x, y, z)

    hem_rf = create_loft_mesh(f"{name}_hem_ruffle", hem_sec, MAT_02_ROSE, segs=112, subdiv=1, sculpt_fn=sculpt_hem_ruffle, solidify=0.0026)
    assign_weights(hem_rf, make_dress_weights(phys_scale=0.58, z_hem=0.420))
    parts.append(hem_rf)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 17-03: A-LINE DRESS (Mustard Yellow/Gold Floral Sleeveless Fit-and-Flare)
# ------------------------------------------------------------
def build_03_a_line_dress():
    name = "dress_17_03_a_line"
    parts = []
    dw = make_dress_weights(phys_scale=0.44, z_hem=0.540)

    aline_sec = [
        (0.540, 0.0,  0.003, 0.304, 0.236, 0.024, 0.015),
        (0.610, 0.0,  0.002, 0.276, 0.210, 0.026, 0.014),
        (0.685, 0.0,  0.002, 0.248, 0.184, 0.028, 0.013),
        (0.760, 0.0,  0.001, 0.220, 0.158, 0.030, 0.012),
        (0.840, 0.0,  0.000, 0.194, 0.134, 0.028, 0.011),
        (0.915, 0.0, -0.001, 0.166, 0.112, 0.018, 0.010),
        (0.978, 0.0, -0.003, 0.141, 0.095, 0.010, 0.010),
        (1.045, 0.0, -0.004, 0.147, 0.102, 0.009, 0.012),
        (1.120, 0.0, -0.005, 0.153, 0.107, 0.009, 0.014),
        (1.195, 0.0, -0.007, 0.161, 0.113, 0.009, 0.017),
        (1.275, 0.0, -0.004, 0.152, 0.096, 0.007, 0.011),
        (1.324, 0.0, -0.001, 0.141, 0.082, 0.005, 0.006),
        (1.350, 0.0,  0.001, 0.123, 0.071, 0.004, 0.004),
        (1.362, 0.0,  0.002, 0.100, 0.063, 0.003, 0.003),
    ]

    def sculpt_aline(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.044)
        # Clean rounded jewel-scoop neckline & sleeveless armholes matching 17-03
        if z > 1.22:
            t_top = smoothstep(1.22, 1.362, z)
            if sa < -0.10 and abs(x) < 0.086:
                wf = math.sqrt(max(0.0, 1.0 - (abs(x) / 0.086) ** 2)) * smoothstep(-0.10, -0.48, sa)
                z -= 0.068 * wf * t_top
            elif sa > 0.12 and abs(x) < 0.082:
                wb = smoothstep(0.082, 0.008, abs(x)) * smoothstep(0.12, 0.54, sa)
                z -= 0.036 * wb * t_top
            if abs(ca) > 0.65:
                wa = smoothstep(0.65, 0.96, abs(ca)) * t_top
                z -= 0.088 * wa
        if z < 0.978:
            fl_t = smoothstep(0.978, 0.540, z) ** 1.25
            wave = math.sin(ang * 10.0 + 0.4) * 0.72 + math.sin(ang * 5.0 - 0.5) * 0.28
            r_len = math.hypot(x, y)
            if r_len > 1e-5:
                rad_off = wave * 0.024 * fl_t
                x += (x / r_len) * rad_off
                y += (y / r_len) * rad_off
            z += wave * 0.005 * (fl_t ** 1.4)
        return (x, y, z)

    body = create_loft_mesh(f"{name}_body", aline_sec, MAT_03_MUSTARD, segs=112, subdiv=1, sculpt_fn=sculpt_aline, solidify=0.0034)
    assign_weights(body, dw)
    parts.append(body)

    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        sh_pts = [
            ((sx * 0.098, -0.068, 1.298), 0.026, 0.0058),
            ((sx * 0.106, -0.040, 1.338), 0.027, 0.0058),
            ((sx * 0.108, -0.002, 1.360), 0.027, 0.0058),
            ((sx * 0.104,  0.036, 1.344), 0.027, 0.0058),
            ((sx * 0.096,  0.068, 1.302), 0.026, 0.0058),
        ]
        sh = create_tube_along_points(f"{name}_shoulder_{sname}", sh_pts, MAT_03_MUSTARD, segs=14, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(sh, torso_weights)
        parts.append(sh)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 17-04: SUNDRESS WITH STRAPS (Cream Floral 2-Tier Ruffled Midi)
# ------------------------------------------------------------
def build_04_sundress_straps():
    name = "dress_17_04_sundress"
    parts = []
    dw = make_dress_weights(phys_scale=0.56, z_hem=0.255)

    # 1. Fitted smocked straight-neckline bodice (tucked cleanly into tier1 waist!)
    bodice_sec = [
        (0.972, 0.0, -0.003, 0.141, 0.095, 0.009, 0.009),
        (1.045, 0.0, -0.004, 0.148, 0.103, 0.009, 0.012),
        (1.115, 0.0, -0.005, 0.154, 0.108, 0.009, 0.014),
        (1.190, 0.0, -0.007, 0.161, 0.114, 0.009, 0.017),
        (1.252, 0.0, -0.005, 0.155, 0.102, 0.008, 0.013),
        (1.276, 0.0, -0.004, 0.149, 0.095, 0.007, 0.010),
    ]

    def sculpt_bodice(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.044)
        if z > 1.22:
            t_top = smoothstep(1.22, 1.276, z)
            if abs(ca) > 0.62:
                z -= 0.022 * smoothstep(0.62, 0.95, abs(ca)) * t_top
        if sa > 0.25 and z > 1.05:
            sm_w = smoothstep(0.25, 0.55, sa)
            ridge = math.sin(ang * 36.0) * 0.0022 * sm_w
            r_len = math.hypot(x, y)
            if r_len > 1e-5:
                x += (x / r_len) * ridge
                y += (y / r_len) * ridge
        return (x, y, z)

    bodice = create_loft_mesh(f"{name}_bodice", bodice_sec, MAT_04_CREAM, segs=72, subdiv=1, sculpt_fn=sculpt_bodice, solidify=0.0032)
    assign_weights(bodice, torso_weights)
    parts.append(bodice)

    # 2. Delicate Thin Spaghetti Shoulder Straps
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        strap_pts = [
            ((sx * 0.094, -0.095, 1.254), 0.0072, 0.0036),
            ((sx * 0.104, -0.056, 1.320), 0.0072, 0.0036),
            ((sx * 0.106, -0.004, 1.356), 0.0072, 0.0036),
            ((sx * 0.100,  0.046, 1.332), 0.0072, 0.0036),
            ((sx * 0.092,  0.088, 1.260), 0.0072, 0.0036),
        ]
        strap = create_tube_along_points(f"{name}_strap_{sname}", strap_pts, MAT_04_CREAM, segs=12, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(strap, torso_weights)
        parts.append(strap)

    # 3. 2-Tier Overlapping Gathered Midi Skirt (waist 0.996 -> mid-calf 0.255!)
    tiers_cfg = [
        (1, 0.996, 0.505, 0.147, 0.101, 0.264, 0.204, 22.0, 0.012, 0.00, 0.36),
        (2, 0.525, 0.255, 0.258, 0.198, 0.326, 0.264, 28.0, 0.017, 0.65, 0.58),
    ]
    for tidx, z_top, z_bot, rxt, ryt, rxb, ryb, gfreq, gamp, gphase, pscale in tiers_cfg:
        n_rings = 7
        t_sec = []
        for ri in range(n_rings):
            t = ri / (n_rings - 1)
            z_cur = z_bot + (z_top - z_bot) * t
            puff = math.sin(min(1.0, (1.0 - t) * 2.8) * math.pi * 0.5) * (0.014 if tidx == 2 else 0.008)
            rx_cur = rxb + (rxt - rxb) * t + puff
            ry_cur = ryb + (ryt - ryb) * t + puff * 0.88
            back_b = 0.028 * smoothstep(0.45, 0.88, z_cur) + 0.012
            front_b = 0.011
            t_sec.append((z_cur, 0.0, 0.004 * (1.0 - t), rx_cur, ry_cur, back_b, front_b))

        def make_tier_sculpt(freq=gfreq, amp=gamp, phase=gphase, zt=z_top, zb=z_bot):
            def _sc(x, y, z, ca, sa, ang, v_norm):
                gt = 0.32 + 0.68 * smoothstep(zt, zb, z)
                wave = math.sin(ang * freq + phase) * 0.62 + math.sin(ang * (freq * 0.5) - phase * 1.3) * 0.38
                r_len = math.hypot(x, y)
                if r_len > 1e-5:
                    x += (x / r_len) * (wave * amp * gt)
                    y += (y / r_len) * (wave * amp * gt)
                return (x, y, z)
            return _sc

        tier = create_loft_mesh(f"{name}_tier{tidx}", t_sec, MAT_04_CREAM, segs=104, subdiv=1, sculpt_fn=make_tier_sculpt(), solidify=0.0028)
        assign_weights(tier, make_dress_weights(phys_scale=pscale, z_hem=0.255))
        parts.append(tier)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 17-05: SMOCK DRESS (Olive Green Linen Square-Neck Puff-Sleeve 2-Tier Mini)
# ------------------------------------------------------------
def build_05_smock_dress():
    name = "dress_17_05_smock"
    parts = []

    # 1. Square-neck empire-waist olive linen bodice (tucked cleanly into tier1!)
    bodice_sec = [
        (1.018, 0.0, -0.004, 0.149, 0.103, 0.009, 0.012),
        (1.105, 0.0, -0.005, 0.157, 0.111, 0.010, 0.015),
        (1.185, 0.0, -0.007, 0.164, 0.116, 0.010, 0.018),
        (1.265, 0.0, -0.004, 0.155, 0.100, 0.008, 0.012),
        (1.318, 0.0, -0.001, 0.145, 0.085, 0.006, 0.006),
        (1.348, 0.0,  0.001, 0.128, 0.073, 0.004, 0.004),
    ]

    def sculpt_square_bodice(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.044)
        if z > 1.22:
            t_top = smoothstep(1.22, 1.348, z)
            if sa < -0.10 and abs(x) < 0.095:
                wf = smoothstep(0.096, 0.076, abs(x)) * smoothstep(-0.10, -0.45, sa)
                z -= 0.098 * wf * t_top
            elif sa > 0.10 and abs(x) < 0.092:
                wb = smoothstep(0.094, 0.074, abs(x)) * smoothstep(0.10, 0.45, sa)
                z -= 0.092 * wb * t_top
        return (x, y, z)

    bodice = create_loft_mesh(f"{name}_bodice", bodice_sec, MAT_05_OLIVE, segs=72, subdiv=1, sculpt_fn=sculpt_square_bodice, solidify=0.0034)
    assign_weights(bodice, torso_weights)
    parts.append(bodice)

    # 2. Cute Back Upper-Neckline Tie Bow Detail
    back_bow = create_bow_knot(f"{name}_back_bow", (0.0, 0.092, 1.248), MAT_05_OLIVE, scale=0.68, facing_front=False, rot_z=0.0)
    for bp in back_bow:
        assign_weights(bp, torso_weights)
        parts.append(bp)

    # 3. Short Elasticated Puff Sleeves
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        aw = arm_weights(sname)
        puff_pts = [
            ((sx * 0.116, 0.000, 1.332), 0.052, 0.052),
            ((sx * 0.158, 0.002, 1.314), 0.070, 0.068),
            ((sx * 0.184, 0.003, 1.258), 0.078, 0.076),
            ((sx * 0.198, 0.003, 1.202), 0.070, 0.068),
            ((sx * 0.205, 0.004, 1.158), 0.048, 0.048),
        ]
        puff = create_tube_along_points(f"{name}_puff_{sname}", puff_pts, MAT_05_OLIVE, segs=28, subdiv=1)
        for v in puff.data.vertices:
            if 1.16 < v.co.z < 1.30:
                ang_s = math.atan2(v.co.y, v.co.x - sx * 0.175)
                gt = math.sin(smoothstep(1.16, 1.30, v.co.z) * math.pi)
                w = math.sin(ang_s * 10.0) * 0.0045 * gt
                v.co.x += math.cos(ang_s) * w
                v.co.y += math.sin(ang_s) * w
        assign_weights(puff, aw)
        parts.append(puff)

        cuff_pts = [
            ((sx * 0.204, 0.004, 1.164), 0.050, 0.050),
            ((sx * 0.206, 0.004, 1.148), 0.049, 0.049),
        ]
        cuff = create_tube_along_points(f"{name}_cuff_{sname}", cuff_pts, MAT_05_OLIVE, segs=22, subdiv=1)
        assign_weights(cuff, aw)
        parts.append(cuff)

    # 4. 2-Tier Gathered Smock Mini Skirt
    tiers_cfg = [
        (1, 1.046, 0.770, 0.156, 0.110, 0.246, 0.184, 24.0, 0.011, 0.00, 0.30),
        (2, 0.790, 0.545, 0.242, 0.180, 0.308, 0.242, 28.0, 0.016, 0.60, 0.48),
    ]
    for tidx, z_top, z_bot, rxt, ryt, rxb, ryb, gfreq, gamp, gphase, pscale in tiers_cfg:
        n_rings = 7
        t_sec = []
        for ri in range(n_rings):
            t = ri / (n_rings - 1)
            z_cur = z_bot + (z_top - z_bot) * t
            puff = math.sin(min(1.0, (1.0 - t) * 2.8) * math.pi * 0.5) * (0.014 if tidx == 2 else 0.010)
            rx_cur = rxb + (rxt - rxb) * t + puff
            ry_cur = ryb + (ryt - ryb) * t + puff * 0.88
            back_b = 0.026 * smoothstep(0.55, 0.90, z_cur) + 0.012
            front_b = 0.012
            t_sec.append((z_cur, 0.0, 0.003 * (1.0 - t), rx_cur, ry_cur, back_b, front_b))

        def make_tier_sculpt(freq=gfreq, amp=gamp, phase=gphase, zt=z_top, zb=z_bot):
            def _sc(x, y, z, ca, sa, ang, v_norm):
                gt = 0.36 + 0.64 * smoothstep(zt, zb, z)
                wave = math.sin(ang * freq + phase) * 0.62 + math.sin(ang * (freq * 0.5) - phase * 1.2) * 0.38
                r_len = math.hypot(x, y)
                if r_len > 1e-5:
                    x += (x / r_len) * (wave * amp * gt)
                    y += (y / r_len) * (wave * amp * gt)
                return (x, y, z)
            return _sc

        tier = create_loft_mesh(f"{name}_tier{tidx}", t_sec, MAT_05_OLIVE, segs=104, subdiv=1, sculpt_fn=make_tier_sculpt(), solidify=0.0032)
        assign_weights(tier, make_dress_weights(phys_scale=pscale, z_hem=0.545))
        parts.append(tier)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 17-06: OVERALL / PINAFORE DRESS (Indigo Denim + Crisp White Tee)
# ------------------------------------------------------------
def build_06_pinafore_dress():
    name = "dress_17_06_pinafore"
    parts = []
    dw = make_dress_weights(phys_scale=0.22, z_hem=0.555)

    # 1. Inner Crisp White Short-Sleeve Crew-Neck T-Shirt
    tee_sec = [
        (0.955, 0.0, -0.002, 0.144, 0.097, 0.012, 0.009),
        (1.030, 0.0, -0.004, 0.146, 0.101, 0.009, 0.012),
        (1.115, 0.0, -0.005, 0.151, 0.105, 0.009, 0.014),
        (1.195, 0.0, -0.007, 0.158, 0.111, 0.009, 0.017),
        (1.275, 0.0, -0.004, 0.152, 0.096, 0.008, 0.011),
        (1.325, 0.0, -0.001, 0.144, 0.083, 0.006, 0.006),
        (1.352, 0.0,  0.001, 0.127, 0.072, 0.004, 0.004),
        (1.366, 0.0,  0.002, 0.094, 0.064, 0.003, 0.003),
    ]

    def sculpt_tee(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.043)
        if z > 1.24:
            t_top = smoothstep(1.24, 1.366, z)
            if sa < -0.12 and abs(x) < 0.082:
                wf = smoothstep(0.082, 0.008, abs(x)) * smoothstep(-0.12, -0.55, sa)
                z -= 0.068 * wf * t_top
            elif sa > 0.14 and abs(x) < 0.078:
                wb = smoothstep(0.078, 0.008, abs(x)) * smoothstep(0.14, 0.56, sa)
                z -= 0.028 * wb * t_top
        return (x, y, z)

    tee_body = create_loft_mesh(f"{name}_tee_body", tee_sec, MAT_06_WHITE_TEE, segs=64, subdiv=1, sculpt_fn=sculpt_tee, solidify=0.0028)
    assign_weights(tee_body, torso_weights)
    parts.append(tee_body)

    # Short T-shirt sleeves with full shoulder-cap coverage
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        aw = arm_weights(sname)
        tsl_pts = [
            ((sx * 0.114, 0.000, 1.334), 0.054, 0.054),
            ((sx * 0.156, 0.002, 1.312), 0.060, 0.060),
            ((sx * 0.180, 0.003, 1.225), 0.052, 0.053),
            ((sx * 0.194, 0.004, 1.168), 0.050, 0.051),
        ]
        tsl = create_tube_along_points(f"{name}_tee_slv_{sname}", tsl_pts, MAT_06_WHITE_TEE, segs=22, subdiv=1)
        assign_weights(tsl, aw)
        parts.append(tsl)

    # 2. Structured Indigo Denim Pinafore Skirt (waist 1.012 -> above-knee frayed raw hem 0.555)
    skirt_sec = [
        (0.555, 0.0,  0.002, 0.252, 0.178, 0.022, 0.013),
        (0.625, 0.0,  0.002, 0.238, 0.165, 0.024, 0.013),
        (0.700, 0.0,  0.001, 0.223, 0.152, 0.028, 0.012),
        (0.780, 0.0,  0.001, 0.208, 0.140, 0.032, 0.011),
        (0.860, 0.0,  0.000, 0.196, 0.130, 0.032, 0.011),
        (0.925, 0.0, -0.001, 0.175, 0.116, 0.022, 0.011),
        (0.975, 0.0, -0.002, 0.159, 0.108, 0.015, 0.012),
        (1.012, 0.0, -0.003, 0.155, 0.106, 0.013, 0.012),
    ]
    denim_skirt = create_loft_mesh(f"{name}_skirt", skirt_sec, MAT_06_DENIM, segs=72, subdiv=1, solidify=0.0048)
    assign_weights(denim_skirt, dw)
    parts.append(denim_skirt)

    # 3. Structured Front Denim Chest Bib (overlaps waist seam cleanly at z = 0.990!)
    bib_sec = [
        (0.990, 0.0, -0.003, 0.158, 0.109, 0.0, 0.014),
        (1.075, 0.0, -0.005, 0.159, 0.113, 0.0, 0.018),
        (1.150, 0.0, -0.007, 0.165, 0.120, 0.0, 0.022),
        (1.215, 0.0, -0.008, 0.168, 0.122, 0.0, 0.024),
        (1.258, 0.0, -0.006, 0.160, 0.112, 0.0, 0.016),
    ]

    def sculpt_bib(x, y, z, ca, sa, u):
        y += bust_offset(x, z, sa, amp=0.044)
        # Taper bib slightly narrower toward top corners (trapezoid overall bib shape!)
        t_top = smoothstep(1.004, 1.258, z)
        x *= (1.0 - 0.14 * t_top)
        return (x, y - 0.007, z)

    bib = create_open_arc_panel(
        f"{name}_bib", bib_sec, -math.pi * 0.78, -math.pi * 0.22,
        MAT_06_DENIM_SOLID, cols=28, subdiv=1, sculpt_fn=sculpt_bib, solidify=0.0048,
    )
    assign_weights(bib, torso_weights)
    parts.append(bib)

    # Centered 3D stitched chest bib pocket
    bib_pocket = create_pocket_box(
        f"{name}_bib_pocket",
        (0.0, -0.164, 1.168),
        (0.118, 0.010, 0.094),
        MAT_06_DENIM_SOLID,
        rot_x=0.14,
        taper_bottom=0.06,
        bevel_w=0.0025,
    )
    assign_weights(bib_pocket, torso_weights)
    parts.append(bib_pocket)

    # 4. Back Upper Denim Triangle/V-Panel (connects waist to criss-cross back straps!)
    back_bib_sec = [
        (1.004, 0.0, -0.002, 0.157, 0.108, 0.014, 0.0),
        (1.080, 0.0, -0.003, 0.155, 0.108, 0.013, 0.0),
        (1.155, 0.0, -0.004, 0.154, 0.108, 0.012, 0.0),
    ]

    def sculpt_back_bib(x, y, z, ca, sa, u):
        t_top = smoothstep(1.004, 1.155, z)
        x *= (1.0 - 0.34 * t_top)
        return (x, y + 0.006, z)

    back_bib = create_open_arc_panel(
        f"{name}_back_bib", back_bib_sec, math.pi * 0.26, math.pi * 0.74,
        MAT_06_DENIM_SOLID, cols=22, subdiv=1, sculpt_fn=sculpt_back_bib, solidify=0.0046,
    )
    assign_weights(back_bib, torso_weights)
    parts.append(back_bib)

    # 5. Denim Shoulder Straps with Criss-Cross X-Back Construction + Metallic Overall Buckles!
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        # Front strap -> over shoulder -> crosses diagonally across upper back to opposite waist side!
        strap_pts = [
            ((sx * 0.088, -0.128, 1.248), 0.016, 0.0046),
            ((sx * 0.098, -0.086, 1.318), 0.016, 0.0046),
            ((sx * 0.104, -0.008, 1.366), 0.016, 0.0046),
            ((sx * 0.094,  0.068, 1.334), 0.016, 0.0046),
            ((sx * 0.044,  0.114, 1.258), 0.016, 0.0046),
            ((0.0,         0.122 + (0.004 if sx > 0 else 0.0), 1.202), 0.016, 0.0046),
            ((-sx * 0.048, 0.122, 1.132), 0.016, 0.0046),
            ((-sx * 0.072, 0.118, 1.072), 0.016, 0.0046),
        ]
        strap = create_tube_along_points(f"{name}_strap_{sname}", strap_pts, MAT_06_DENIM_SOLID, segs=12, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(strap, torso_weights)
        parts.append(strap)

        # Metallic overall clasp buckle + shank button at bib top corner
        buckle = create_pocket_box(
            f"{name}_buckle_{sname}",
            (sx * 0.088, -0.135, 1.254),
            (0.026, 0.008, 0.022),
            MAT_SILVER_HARDWARE,
            rot_z=-sx * 0.35,
            bevel_w=0.0022,
        )
        assign_weights(buckle, torso_weights)
        parts.append(buckle)
        bbtn = create_button_disc(f"{name}_bib_btn_{sname}", (sx * 0.088, -0.141, 1.240), 0.0072, 0.0050, MAT_SILVER_HARDWARE)
        assign_weights(bbtn, torso_weights)
        parts.append(bbtn)

        # 3 metallic side-hip overall buttons on each side
        for bi, bz in enumerate((0.996, 0.962, 0.928)):
            bx = sx * (0.162 + (0.996 - bz) * 0.24)
            sbtn = create_button_disc(f"{name}_side_btn_{sname}_{bi}", (bx, -0.012, bz), 0.0068, 0.0055, MAT_SILVER_HARDWARE)
            assign_weights(sbtn, dw)
            parts.append(sbtn)

        # 3D stitched back denim patch pockets
        bpock = create_pocket_box(
            f"{name}_back_pocket_{sname}",
            (sx * 0.076, 0.158, 0.848),
            (0.098, 0.011, 0.116),
            MAT_06_DENIM_SOLID,
            rot_z=sx * 0.24,
            taper_bottom=0.14,
            bevel_w=0.0025,
        )
        assign_weights(bpock, dw)
        parts.append(bpock)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


outfit_01 = build_01_shirt_dress()
outfit_02 = build_02_wrap_dress()
outfit_03 = build_03_a_line_dress()
outfit_04 = build_04_sundress_straps()
outfit_05 = build_05_smock_dress()
outfit_06 = build_06_pinafore_dress()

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
print(f"Exported Batch 17 Casual Western Dresses GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 5. RENDER BALANCED STUDIO 3D THUMBNAILS (3x2 ATLAS)
# ============================================================
OUTFIT_NAMES = [
    "dress_17_01_shirt",
    "dress_17_02_wrap",
    "dress_17_03_a_line",
    "dress_17_04_sundress",
    "dress_17_05_smock",
    "dress_17_06_pinafore",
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
scene.view_settings.exposure = -0.20

world = bpy.data.worlds.new("DressesThumbWorld")
scene.world = world
world.use_nodes = True
nt = world.node_tree
bg = nt.nodes.get("Background")
bg.inputs["Color"].default_value = (0.78, 0.74, 0.68, 1.0)
bg.inputs["Strength"].default_value = 0.66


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
cam_o.location = Vector((0.24, -2.96, 0.92))
look_dir = Vector((0.0, 0.0, 0.84)) - cam_o.location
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
    if o.type == 'MESH' and o.name.startswith("dress_17_"):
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
print(f"Saved Batch 17 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")
