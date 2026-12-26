"""
Build Batch 18 — Modern Fashion Dresses (6 unique, wearable, fully rigged 3D dress outfits)
into assets/models/clothing/batch18_modern_fashion_dresses.glb, using Sishna's exact 33-bone
SishnaRig armature and anatomical body measurements with guaranteed positive clearance,
1:1 torso/arm/hip/skirt-physics skinning, distinct 3D construction, and per-fabric cloth physics.

Six Unique Designs (matching Batch 18 reference collage):
1. 18-01 Bodycon Dress (dress_18_01_bodycon):
   Deep burgundy/maroon vertical ribbed stretch-knit midi bodycon dress with thin spaghetti
   straps, straight/square neckline, figure-hugging sculpted silhouette, and a subtle center-back
   hem slit/vent.
2. 18-02 Off-Shoulder Dress (dress_18_02_off_shoulder):
   Slate/periwinkle blue off-shoulder knee-length skater dress with a wide ruffled fold-over
   flounce draping across the chest, upper arms, and back, fitted waist seam, and flared A-line
   skirt.
3. 18-03 One-Shoulder Dress (dress_18_03_one_shoulder):
   Deep emerald green draped one-shoulder dress with asymmetrical single left-shoulder strap,
   diagonally ruched bodice, gathered waist, and asymmetrical cascading draped tulip/waterfall hem.
4. 18-04 Mermaid-Cut Dress (dress_18_04_mermaid):
   Blush pink textured floral lace floor-length mermaid gown with thin spaghetti straps,
   sweetheart neckline, form-fitting bodice/hips, and dramatic fluted floor-length mermaid hem.
5. 18-05 High-Low Dress (dress_18_05_high_low):
   Deep midnight navy sleeveless V-neck wrap-bodice high-low dress with deep V-back, sculpted
   3D center-back waist ribbon bow, opaque inner mini lining, and two-tier sheer chiffon/organza
   high-low skirt (short ruffled front, long sweeping sheer back train).
6. 18-06 Two-Piece Coordinated Dress (dress_18_06_two_piece):
   Cream/ivory romantic rose floral-print two-piece set with a cropped sweetheart spaghetti-strap
   bustier top, bare midriff gap, and matching high-waisted floor-length maxi skirt with a high
   front-left leg slit.

Also renders a 3x2 studio thumbnail atlas of Sishna wearing each of the 6 actual 3D dresses
to assets/ui/modern_fashion_dresses_batch18_thumbs.png.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch18_dresses_tex"
TMP_THUMBS = "/tmp/batch18_dresses_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch18_modern_fashion_dresses.glb"
OUT_ATLAS = "/workspace/assets/ui/modern_fashion_dresses_batch18_thumbs.png"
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


def make_crepe_weave(h, w, seed=18011):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    plain = (np.sin(xx * 3.2) * 0.5 + 0.5) * 0.5 + (np.sin(yy * 3.2) * 0.5 + 0.5) * 0.5
    pebble = value_noise_2d(h, w, 185, 185, seed=seed)
    soft = value_noise_2d(h, w, 68, 68, seed=seed + 1)
    return np.clip(plain * 0.28 + pebble * 0.46 + soft * 0.26, 0.0, 1.0)


def make_chiffon_weave(h, w, seed=18021):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    fine = (np.sin(xx * 4.5) * 0.5 + 0.5) * 0.5 + (np.sin(yy * 4.5) * 0.5 + 0.5) * 0.5
    grain = value_noise_2d(h, w, 210, 210, seed=seed)
    return np.clip(fine * 0.45 + grain * 0.55, 0.0, 1.0)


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

    h_comb = np.clip(w_arr * 0.52 + d_arr * 0.48, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    rough = np.clip(rough_base * (1.0 - d_arr * 0.26) + detail_rough * (d_arr * 0.26) + (0.5 - w_arr) * 0.06, 0.34, 0.95)
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))
    return albedo_file, normal_file, rough_file


def draw_dashed_stitch(d, ed, pts, col, dash=6, gap=4, width=2, emb_val=170):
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


# ---- 1. DEEP BURGUNDY RIBBED STRETCH KNIT (18-01 BODYCON DRESS) ----
def make_burgundy_ribbed_knit_tex(key="dress18_01_burgundy_rib", size=512):
    W, H = size, size
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    # Crisp vertical knit ribbing (48 ribs per tile -> ~96 ribs around body with uv_scale=(2.0, 1.0))
    rib_phase = (xx / W) * 48.0 * 2.0 * math.pi
    rib = 0.5 + 0.5 * np.cos(rib_phase)
    # Fine knit V-loop micro-texture along each vertical rib
    knit_v = 0.5 + 0.5 * np.sin(yy * 2.4 + np.abs(np.sin(rib_phase * 0.5)) * 2.2)
    soft = value_noise_2d(H, W, 28, 28, seed=18101) - 0.5

    weave = np.clip(rib * 0.70 + knit_v * 0.18 + (soft + 0.5) * 0.12, 0.0, 1.0)

    # Rich deep burgundy/wine-maroon matching reference 18-01
    rib_shade = (rib - 0.5) * 26.0
    r = 108.0 + rib_shade * 1.05 + (knit_v - 0.5) * 6.0 + soft * 5.0
    g = 34.0 + rib_shade * 0.42 + (knit_v - 0.5) * 3.0 + soft * 3.0
    b = 48.0 + rib_shade * 0.54 + (knit_v - 0.5) * 4.0 + soft * 3.5

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.fromarray(np.clip(rib * 210.0 + 25.0, 0, 255).astype(np.uint8), mode="L")
    ed = ImageDraw.Draw(emb)

    stitch = (78, 22, 34, 185)
    draw_dashed_stitch(d, ed, [(0, 10), (W, 10)], stitch, dash=5, gap=4, width=2, emb_val=155)
    draw_dashed_stitch(d, ed, [(0, H - 10), (W, H - 10)], stitch, dash=5, gap=4, width=2, emb_val=155)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.80, detail_rough=0.72, normal_strength=1.55, tex_size=size)


# ---- 2. SLATE / PERIWINKLE BLUE WOVEN CREPE (18-02 OFF-SHOULDER DRESS) ----
def make_slate_blue_crepe_tex(key="dress18_02_slate_blue", size=512):
    W, H = size, size
    weave = make_crepe_weave(H, W, seed=18201)
    soft = value_noise_2d(H, W, 22, 22, seed=18202) - 0.5

    # Dusty periwinkle / slate cornflower blue matching reference 18-02
    r = 104.0 + (weave - 0.5) * 11.0 + soft * 6.0
    g = 138.0 + (weave - 0.5) * 12.0 + soft * 7.0
    b = 178.0 + (weave - 0.5) * 13.0 + soft * 8.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 20)
    ed = ImageDraw.Draw(emb)

    stitch = (78, 106, 142, 175)
    draw_dashed_stitch(d, ed, [(0, 10), (W, 10)], stitch, dash=5, gap=4, width=2, emb_val=135)
    draw_dashed_stitch(d, ed, [(0, H - 10), (W, H - 10)], stitch, dash=5, gap=4, width=2, emb_val=135)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.74, detail_rough=0.64, normal_strength=0.95, tex_size=size)


# ---- 3. DEEP EMERALD GREEN DRAPED CREPE-JERSEY (18-03 ONE-SHOULDER DRESS) ----
def make_emerald_drape_tex(key="dress18_03_emerald", size=512):
    W, H = size, size
    weave = make_crepe_weave(H, W, seed=18301)
    soft = value_noise_2d(H, W, 24, 34, seed=18302) - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    # Subtle micro-drape diagonal luster grain
    drape_grain = np.sin((xx * 0.08 + yy * 0.14)) * 0.5 + 0.5

    # Deep rich emerald / pine-forest green matching reference 18-03
    r = 25.0 + (weave - 0.5) * 8.0 + soft * 4.5 + (drape_grain - 0.5) * 3.5
    g = 80.0 + (weave - 0.5) * 12.0 + soft * 6.5 + (drape_grain - 0.5) * 6.0
    b = 58.0 + (weave - 0.5) * 10.0 + soft * 5.0 + (drape_grain - 0.5) * 4.5

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 22)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.70, detail_rough=0.60, normal_strength=0.92, tex_size=size)


# ---- 4. BLUSH PINK TEXTURED FLORAL LACE OVER SATIN (18-04 MERMAID-CUT DRESS) ----
def make_blush_lace_tex(key="dress18_04_blush_lace", size=512):
    W, H = size, size
    weave = make_crepe_weave(H, W, seed=18401)
    soft = value_noise_2d(H, W, 24, 24, seed=18402) - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

    # Fine diamond tulle-lace mesh grid on blush-rose satin lining
    mesh_a = np.abs(np.sin((xx + yy) * 0.42))
    mesh_b = np.abs(np.sin((xx - yy) * 0.42))
    tulle_grid = np.clip((mesh_a * mesh_b), 0.0, 1.0)

    # Blush pink satin ground slightly darker in recessed mesh hollows
    r = 218.0 + (weave - 0.5) * 8.0 + soft * 5.0 - (1.0 - tulle_grid) * 10.0
    g = 152.0 + (weave - 0.5) * 8.0 + soft * 4.5 - (1.0 - tulle_grid) * 9.0
    b = 154.0 + (weave - 0.5) * 8.0 + soft * 4.5 - (1.0 - tulle_grid) * 9.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.fromarray(np.clip(tulle_grid * 60.0 + 16.0, 0, 255).astype(np.uint8), mode="L")
    ed = ImageDraw.Draw(emb)

    # Organic staggered couture guipure floral lace vines & blossoms
    rng = np.random.default_rng(18409)
    lace_hi = (242, 194, 195, 210)
    lace_mid = (232, 174, 176, 190)
    lace_outline = (248, 212, 212, 220)
    lace_shadow = (196, 134, 138, 155)

    # Flowing organic lace vine scrolls
    for _ in range(38):
        x0 = float(rng.uniform(0, W))
        y0 = float(rng.uniform(0, H))
        ang = float(rng.uniform(0, math.pi * 2.0))
        pts = [(x0, y0)]
        cx, cy = x0, y0
        for _step in range(7):
            ang += float(rng.uniform(-0.55, 0.55))
            cx += math.cos(ang) * 18.0
            cy += math.sin(ang) * 18.0
            pts.append((cx, cy))
        for ox in (-W, 0, W):
            for oy in (-H, 0, H):
                spts = [(px + ox, py + oy) for (px, py) in pts]
                if all(px < -40 or px > W + 40 for px, _ in spts):
                    continue
                if all(py < -40 or py > H + 40 for _, py in spts):
                    continue
                d.line(spts, fill=lace_mid, width=2)
                ed.line(spts, fill=165, width=2)
                for px, py in spts[1::2]:
                    d.ellipse([px - 4.2, py - 2.4, px + 4.2, py + 2.4], fill=lace_hi)
                    ed.ellipse([px - 4.2, py - 2.4, px + 4.2, py + 2.4], fill=195)

    # Organic scattered guipure lace blossoms (varied scales & rotations)
    for _ in range(68):
        cx = int(rng.integers(0, W))
        cy = int(rng.integers(0, H))
        rad = float(rng.uniform(6.5, 12.5))
        ang0 = float(rng.uniform(0, math.pi * 2.0))
        for ox in (-W, 0, W):
            for oy in (-H, 0, H):
                fx, fy = cx + ox, cy + oy
                if fx < -36 or fx > W + 36 or fy < -36 or fy > H + 36:
                    continue
                for p in range(5):
                    pa = ang0 + p * (2.0 * math.pi / 5.0)
                    px = fx + math.cos(pa) * (rad * 0.58)
                    py = fy + math.sin(pa) * (rad * 0.58)
                    pr = rad * 0.44
                    d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=lace_hi, outline=lace_outline)
                    ed.ellipse([px - pr, py - pr, px + pr, py + pr], fill=225)
                d.ellipse([fx - rad * 0.30, fy - rad * 0.30, fx + rad * 0.30, fy + rad * 0.30], fill=lace_shadow, outline=lace_outline)
                ed.ellipse([fx - rad * 0.30, fy - rad * 0.30, fx + rad * 0.30, fy + rad * 0.30], fill=185)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.72, detail_rough=0.58, normal_strength=1.42, tex_size=size)


# ---- 5. DEEP MIDNIGHT NAVY BODICE & SHEER CHIFFON (18-05 HIGH-LOW DRESS) ----
def make_navy_bodice_tex(key="dress18_05_navy_bodice", size=512):
    W, H = size, size
    weave = make_crepe_weave(H, W, seed=18501)
    soft = value_noise_2d(H, W, 24, 24, seed=18502) - 0.5
    # Deep midnight navy blue matching reference 18-05
    r = 26.0 + (weave - 0.5) * 7.0 + soft * 4.0
    g = 42.0 + (weave - 0.5) * 8.0 + soft * 4.5
    b = 80.0 + (weave - 0.5) * 11.0 + soft * 6.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 18)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.68, detail_rough=0.58, normal_strength=0.88, tex_size=size)


def make_navy_chiffon_tex(key="dress18_05_navy_chiffon", size=512):
    W, H = size, size
    weave = make_chiffon_weave(H, W, seed=18511)
    soft = value_noise_2d(H, W, 20, 20, seed=18512) - 0.5
    # Slightly luminous sheer navy organza/chiffon
    r = 32.0 + (weave - 0.5) * 8.0 + soft * 5.0
    g = 52.0 + (weave - 0.5) * 10.0 + soft * 5.5
    b = 98.0 + (weave - 0.5) * 13.0 + soft * 7.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 16)
    ed = ImageDraw.Draw(emb)
    # Rolled delicate chiffon hem edge
    d.line([(0, H - 4), (W, H - 4)], fill=(44, 68, 122, 220), width=4)
    ed.line([(0, H - 4), (W, H - 4)], fill=150, width=4)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.58, detail_rough=0.48, normal_strength=0.78, tex_size=size)


# ---- 6. CREAM / IVORY ROSE FLORAL PRINT (18-06 TWO-PIECE COORDINATED DRESS) ----
def make_ivory_rose_floral_tex(key="dress18_06_ivory_floral", size=512):
    W, H = size, size
    weave = make_crepe_weave(H, W, seed=18601)
    soft = value_noise_2d(H, W, 22, 22, seed=18602) - 0.5

    # Warm cream / ivory woven cotton-viscose ground matching reference 18-06
    r = 244.0 + (weave - 0.5) * 9.0 + soft * 5.0
    g = 238.0 + (weave - 0.5) * 9.0 + soft * 5.0
    b = 224.0 + (weave - 0.5) * 9.0 + soft * 5.0

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 16)
    ed = ImageDraw.Draw(emb)

    rng = np.random.default_rng(18607)
    rose_outer = [
        (228, 138, 146, 232),  # soft blush-rose pink
        (218, 108, 120, 228),  # deeper dusty coral-rose
        (238, 166, 164, 226),  # pale petal pink
    ]
    rose_inner = (192, 82, 98, 235)
    leaf_sage = (122, 148, 106, 215)
    leaf_dark = (88, 114, 78, 200)
    gold_bud = (232, 194, 126, 220)

    # Romantic clustered rose bouquets & sage foliage matching reference 18-06
    for _ in range(74):
        cx = int(rng.integers(0, W))
        cy = int(rng.integers(0, H))
        rad = float(rng.uniform(7.5, 13.5))
        pcol = rose_outer[int(rng.integers(0, len(rose_outer)))]
        ang0 = float(rng.uniform(0, math.pi * 2.0))
        for ox in (-W, 0, W):
            for oy in (-H, 0, H):
                fx, fy = cx + ox, cy + oy
                if fx < -36 or fx > W + 36 or fy < -36 or fy > H + 36:
                    continue
                # Sage green rose leaves fanning around each cluster
                for lidx in range(4):
                    la = ang0 + lidx * 1.55 + 0.3
                    lx = fx + math.cos(la) * (rad * 1.38)
                    ly = fy + math.sin(la) * (rad * 1.38)
                    d.line([(fx, fy), (lx, ly)], fill=leaf_dark, width=1)
                    d.ellipse([lx - 5.5, ly - 3.0, lx + 5.5, ly + 3.0], fill=leaf_sage)
                # Layered multi-petal rose bloom
                for p in range(5):
                    pa = ang0 + p * (2.0 * math.pi / 5.0)
                    px = fx + math.cos(pa) * (rad * 0.50)
                    py = fy + math.sin(pa) * (rad * 0.50)
                    pr = rad * 0.54
                    d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=pcol)
                    ed.ellipse([px - pr, py - pr, px + pr, py + pr], fill=95)
                d.ellipse([fx - rad * 0.36, fy - rad * 0.36, fx + rad * 0.36, fy + rad * 0.36], fill=rose_inner)
                d.ellipse([fx - 2.2, fy - 2.2, fx + 2.2, fy + 2.2], fill=gold_bud)

    # Small delicate filler buds
    for _ in range(60):
        cx = int(rng.integers(0, W))
        cy = int(rng.integers(0, H))
        rad = float(rng.uniform(3.2, 5.4))
        for ox in (-W, 0, W):
            for oy in (-H, 0, H):
                fx, fy = cx + ox, cy + oy
                if fx < -16 or fx > W + 16 or fy < -16 or fy > H + 16:
                    continue
                d.ellipse([fx - rad, fy - rad, fx + rad, fy + rad], fill=rose_outer[0])
                d.ellipse([fx - rad * 0.45, fy - rad * 0.45, fx + rad * 0.45, fy + rad * 0.45], fill=rose_inner)

    stitch = (212, 200, 180, 175)
    draw_dashed_stitch(d, ed, [(0, 10), (W, 10)], stitch, dash=5, gap=4, width=2, emb_val=130)
    draw_dashed_stitch(d, ed, [(0, H - 10), (W, H - 10)], stitch, dash=5, gap=4, width=2, emb_val=130)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.78, detail_rough=0.70, normal_strength=0.98, tex_size=size)


# Generate all PBR texture sets
TEX_01_BURGUNDY = make_burgundy_ribbed_knit_tex("dress18_01_burgundy_rib")
TEX_02_SLATE = make_slate_blue_crepe_tex("dress18_02_slate_blue")
TEX_03_EMERALD = make_emerald_drape_tex("dress18_03_emerald")
TEX_04_LACE = make_blush_lace_tex("dress18_04_blush_lace")
TEX_05_NAVY_BODICE = make_navy_bodice_tex("dress18_05_navy_bodice")
TEX_05_NAVY_CHIFFON = make_navy_chiffon_tex("dress18_05_navy_chiffon")
TEX_06_IVORY_FLORAL = make_ivory_rose_floral_tex("dress18_06_ivory_floral")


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
    roughness=0.76,
    metallic=0.0,
    sheen=0.26,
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


# Materials for Batch 18
MAT_01_BURGUNDY = make_garment_mat("Mat_Dress18_01_BodyconBurgundy", roughness=0.80, sheen=0.28, tex_tuple=TEX_01_BURGUNDY, uv_scale=(2.0, 1.2), normal_strength=0.68)
MAT_02_SLATE = make_garment_mat("Mat_Dress18_02_OffShoulderSlate", roughness=0.74, sheen=0.34, tex_tuple=TEX_02_SLATE, uv_scale=(1.6, 1.4), normal_strength=0.44)
MAT_03_EMERALD = make_garment_mat("Mat_Dress18_03_OneShoulderEmerald", roughness=0.70, sheen=0.42, tex_tuple=TEX_03_EMERALD, uv_scale=(1.6, 1.6), normal_strength=0.46)
MAT_04_LACE = make_garment_mat("Mat_Dress18_04_MermaidBlushLace", roughness=0.70, sheen=0.44, tex_tuple=TEX_04_LACE, uv_scale=(2.6, 3.2), normal_strength=0.74)
MAT_05_NAVY_BODICE = make_garment_mat("Mat_Dress18_05_HighLowNavyBodice", roughness=0.68, sheen=0.38, tex_tuple=TEX_05_NAVY_BODICE, uv_scale=(1.5, 1.5), normal_strength=0.42)
MAT_05_NAVY_CHIFFON = make_garment_mat("Mat_Dress18_05_HighLowNavyChiffon", roughness=0.58, sheen=0.68, alpha=0.80, tex_tuple=TEX_05_NAVY_CHIFFON, uv_scale=(1.8, 1.8), normal_strength=0.36)
MAT_06_IVORY_FLORAL = make_garment_mat("Mat_Dress18_06_TwoPieceFloral", roughness=0.78, sheen=0.28, tex_tuple=TEX_06_IVORY_FLORAL, uv_scale=(2.2, 2.2), normal_strength=0.46)
MAT_06_IVORY_FLORAL_TOP = make_garment_mat("Mat_Dress18_06_TwoPieceFloralTop", roughness=0.78, sheen=0.28, tex_tuple=TEX_06_IVORY_FLORAL, uv_scale=(2.2, 0.52), normal_strength=0.46)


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


def create_loft_mesh(name, sections, mat, segs=72, subdiv=1, sculpt_fn=None, solidify=0.0, slit_cfg=None):
    """Creates a UV-unwrapped lofted garment mesh.
    ang starts at pi/2 (+Y, centre-back) so u=0 and u=1 are centre-back and u=0.5 is centre-front (-Y).
    Optional slit_cfg=(slit_ang_rad, slit_z_top, slit_max_gap_rad) opens a true clean 3D slit below slit_z_top!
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

    # If a slit is requested, start the seam right at slit_ang_rad so the open edges are cleanly parted
    ang0 = slit_cfg[0] if slit_cfg is not None else math.pi * 0.5
    slit_z_top = slit_cfg[1] if slit_cfg is not None else -999.0
    slit_gap = slit_cfg[2] if slit_cfg is not None else 0.0

    for si, sec in enumerate(sections):
        z, cx, cy, rx, ry = sec[:5]
        back_b = sec[5] if len(sec) > 5 else 0.0
        front_b = sec[6] if len(sec) > 6 else 0.0
        v_norm = si / max(1, n_sec - 1)
        ring = []
        # When slit_cfg is set, create segs + 1 vertices per ring so edge 0 and edge segs can part smoothly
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

    # Weld seam vertices above slit_z_top so there's zero shading crease above the slit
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


def create_tube_along_points(name, points_radii, mat, segs=14, cap_start=False, cap_end=False, subdiv=1):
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
    """Creates a crisp 3D fabric waist bow (center knot + 2 loops + 2 ribbon tails)."""
    parts = []
    y_dir = -1.0 if facing_front else 1.0
    cz, sz = math.cos(rot_z), math.sin(rot_z)

    def xform(lx, ly, lz):
        rx = lx * cz - ly * sz
        ry = lx * sz + ly * cz
        return (pos[0] + rx * scale, pos[1] + ry * scale, pos[2] + lz * scale)

    knot = create_button_disc(f"{name}_knot", pos, 0.012 * scale, 0.015 * scale, mat)
    parts.append(knot)

    for sign, tag in ((-1.0, "R"), (1.0, "L")):
        loop_pts = [
            (xform(0.0, 0.0, 0.0), 0.008 * scale, 0.005 * scale),
            (xform(sign * 0.025, y_dir * 0.014, 0.016), 0.011 * scale, 0.005 * scale),
            (xform(sign * 0.052, y_dir * 0.018, 0.004), 0.012 * scale, 0.0048 * scale),
            (xform(sign * 0.028, y_dir * 0.014, -0.014), 0.010 * scale, 0.005 * scale),
            (xform(0.0, 0.0, 0.0), 0.007 * scale, 0.005 * scale),
        ]
        lp = create_tube_along_points(f"{name}_loop_{tag}", loop_pts, mat, segs=12, cap_start=True, cap_end=True, subdiv=1)
        parts.append(lp)

        tail_pts = [
            (xform(sign * 0.007, y_dir * 0.005, -0.004), 0.009 * scale, 0.004 * scale),
            (xform(sign * 0.022, y_dir * 0.018, -0.060), 0.012 * scale, 0.0038 * scale),
            (xform(sign * 0.032, y_dir * 0.030, -0.125), 0.014 * scale, 0.0035 * scale),
            (xform(sign * 0.038, y_dir * 0.040, -0.185), 0.013 * scale, 0.0030 * scale),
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


def off_shoulder_flounce_weights(co):
    """Smoothly blends off-shoulder flounce between Chest (front/back) and UpperArm_L/R over arms."""
    ax = abs(co.x)
    side = "L" if co.x >= 0.0 else "R"
    arm_t = smoothstep(0.140, 0.225, ax)
    if arm_t <= 0.01:
        return torso_weights(co)
    sh = math.sin(arm_t * math.pi) * 0.22
    arm_w = arm_t * 0.62
    chest_w = max(0.05, 1.0 - arm_w - sh)
    return {"Chest": chest_w, f"Shoulder_{side}": sh, f"UpperArm_{side}": arm_w}


def make_dress_weights(phys_scale=0.40, z_hem=0.45, phys_start_z=0.94):
    """Full-body dress skinning: exact Chest/Spine/Hips bodice tracking above waist,
    smooth Thigh/Shin leg tracking + progressive Skirt_Front/Back/L/R cloth physics below phys_start_z.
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

        phys_t = smoothstep(phys_start_z, max(0.06, z_hem), z) * phys_scale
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
            shin_t = smoothstep(0.46, 0.10, z)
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
# 3. BUILD ALL 6 DISTINCT BATCH 18 MODERN FASHION DRESSES
# ============================================================

# ------------------------------------------------------------
# 18-01: BODYCON DRESS (Deep Burgundy Ribbed Knit Midi + Back Slit)
# ------------------------------------------------------------
def build_01_bodycon_dress():
    name = "dress_18_01_bodycon"
    parts = []
    dw = make_dress_weights(phys_scale=0.14, z_hem=0.35, phys_start_z=0.72)

    # Sculpted figure-following ribbed knit midi silhouette with positive anatomical clearance
    body_sec = [
        (0.350, 0.0,  0.002, 0.152, 0.108, 0.012, 0.010),  # mid-calf hem
        (0.410, 0.0,  0.002, 0.156, 0.111, 0.013, 0.010),
        (0.455, 0.0,  0.001, 0.160, 0.114, 0.015, 0.010),  # top of subtle back slit
        (0.540, 0.0,  0.001, 0.172, 0.122, 0.018, 0.011),
        (0.640, 0.0,  0.000, 0.184, 0.128, 0.024, 0.011),
        (0.750, 0.0,  0.000, 0.194, 0.132, 0.032, 0.011),
        (0.840, 0.0, -0.001, 0.192, 0.128, 0.035, 0.010),  # hip curve
        (0.915, 0.0, -0.002, 0.164, 0.110, 0.020, 0.010),
        (0.985, 0.0, -0.003, 0.138, 0.094, 0.009, 0.010),  # cinched waist
        (1.060, 0.0, -0.004, 0.146, 0.102, 0.009, 0.012),
        (1.135, 0.0, -0.005, 0.153, 0.108, 0.009, 0.014),
        (1.200, 0.0, -0.007, 0.160, 0.114, 0.009, 0.017),
        (1.252, 0.0, -0.005, 0.153, 0.101, 0.008, 0.012),
        (1.272, 0.0, -0.004, 0.148, 0.095, 0.007, 0.009),  # straight square neckline
    ]

    def sculpt_bodycon(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.045)
        # Clean straight/square front & back top edge with gentle underarm curve
        if z > 1.21:
            t_top = smoothstep(1.21, 1.272, z)
            if abs(ca) > 0.64:
                z -= 0.024 * smoothstep(0.64, 0.96, abs(ca)) * t_top
            elif sa > 0.25:
                # Straight slightly lower horizontal back matching reference 18-01
                z -= 0.012 * smoothstep(0.25, 0.55, sa) * t_top
        return (x, y, z)

    # True subtle center-back vent/slit at ang = pi/2 (+Y) from z = 0.350..0.455
    body = create_loft_mesh(
        f"{name}_body", body_sec, MAT_01_BURGUNDY, segs=80, subdiv=1,
        sculpt_fn=sculpt_bodycon, solidify=0.0034,
        slit_cfg=(math.pi * 0.5, 0.455, 0.11),
    )
    assign_weights(body, dw)
    parts.append(body)

    # Delicate thin burgundy spaghetti straps over both shoulders
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        strap_pts = [
            ((sx * 0.092, -0.096, 1.258), 0.0055, 0.0032),
            ((sx * 0.104, -0.056, 1.320), 0.0055, 0.0032),
            ((sx * 0.106, -0.004, 1.356), 0.0055, 0.0032),
            ((sx * 0.098,  0.048, 1.330), 0.0055, 0.0032),
            ((sx * 0.088,  0.088, 1.254), 0.0055, 0.0032),
        ]
        strap = create_tube_along_points(f"{name}_strap_{sname}", strap_pts, MAT_01_BURGUNDY, segs=12, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(strap, torso_weights)
        parts.append(strap)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 18-02: OFF-SHOULDER DRESS (Slate Blue Ruffled Flounce Skater Dress)
# ------------------------------------------------------------
def build_02_off_shoulder_dress():
    name = "dress_18_02_off_shoulder"
    parts = []
    dw = make_dress_weights(phys_scale=0.46, z_hem=0.455, phys_start_z=0.95)

    # 1. Fitted off-shoulder bodice + flared knee-length A-line skater skirt
    dress_sec = [
        (0.455, 0.0,  0.004, 0.318, 0.248, 0.024, 0.015),  # knee-length skater flare
        (0.545, 0.0,  0.003, 0.284, 0.218, 0.026, 0.014),
        (0.640, 0.0,  0.002, 0.250, 0.188, 0.028, 0.013),
        (0.740, 0.0,  0.001, 0.218, 0.158, 0.030, 0.012),
        (0.840, 0.0,  0.000, 0.188, 0.130, 0.028, 0.011),
        (0.920, 0.0, -0.001, 0.160, 0.109, 0.016, 0.010),
        (0.985, 0.0, -0.003, 0.141, 0.095, 0.010, 0.010),  # fitted waist seam
        (1.055, 0.0, -0.004, 0.147, 0.102, 0.009, 0.012),
        (1.130, 0.0, -0.005, 0.154, 0.108, 0.009, 0.014),
        (1.198, 0.0, -0.007, 0.161, 0.114, 0.009, 0.017),
        (1.248, 0.0, -0.005, 0.156, 0.104, 0.008, 0.012),  # off-shoulder upper edge
    ]

    def sculpt_skater(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.044)
        if z < 0.985:
            fl_t = smoothstep(0.985, 0.455, z) ** 1.25
            wave = math.sin(ang * 10.0 + 0.35) * 0.72 + math.sin(ang * 5.0 - 0.5) * 0.28
            r_len = math.hypot(x, y)
            if r_len > 1e-5:
                rad_off = wave * 0.024 * fl_t
                x += (x / r_len) * rad_off
                y += (y / r_len) * rad_off
            z += wave * 0.005 * (fl_t ** 1.3)
        return (x, y, z)

    body = create_loft_mesh(f"{name}_body", dress_sec, MAT_02_SLATE, segs=104, subdiv=1, sculpt_fn=sculpt_skater, solidify=0.0032)
    assign_weights(body, dw)
    parts.append(body)

    # 2. Wide Ruffled Off-Shoulder Fold-Over Flounce wrapping chest, upper arms & back!
    flounce_sec = [
        (1.136, 0.0, -0.004, 0.286, 0.172, 0.016, 0.022),  # bottom ruffled edge over upper arms
        (1.178, 0.0, -0.005, 0.268, 0.156, 0.014, 0.024),
        (1.216, 0.0, -0.005, 0.246, 0.138, 0.012, 0.022),
        (1.246, 0.0, -0.005, 0.222, 0.118, 0.010, 0.016),
        (1.256, 0.0, -0.004, 0.204, 0.107, 0.009, 0.013),  # elasticated off-shoulder top edge
    ]

    def sculpt_flounce(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.036)
        # Keep top edge hugging upper arms securely while bottom flounce ripples outward
        fl_t = 1.0 - v_norm  # 1 at bottom, 0 at top neckline
        wave = math.sin(ang * 14.0 + 0.4) * 0.65 + math.sin(ang * 7.0 - 0.5) * 0.35
        r_len = math.hypot(x, y)
        if r_len > 1e-5:
            amp = 0.016 * (fl_t ** 1.15)
            x += (x / r_len) * (wave * amp)
            y += (y / r_len) * (wave * amp)
        # Subtle graceful dip over the upper arms
        arm_dip = (abs(ca) ** 2.2) * 0.012 * fl_t
        z -= arm_dip - wave * 0.004 * fl_t
        return (x, y, z)

    flounce = create_loft_mesh(f"{name}_flounce", flounce_sec, MAT_02_SLATE, segs=112, subdiv=1, sculpt_fn=sculpt_flounce, solidify=0.0030)
    assign_weights(flounce, off_shoulder_flounce_weights)
    parts.append(flounce)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 18-03: ONE-SHOULDER DRESS (Deep Emerald Draped Asymmetric Gown)
# ------------------------------------------------------------
def build_03_one_shoulder_dress():
    name = "dress_18_03_one_shoulder"
    parts = []
    dw = make_dress_weights(phys_scale=0.50, z_hem=0.14, phys_start_z=0.88)

    # 1. Draped asymmetric one-shoulder dress body (high center-front knee -> low left ankle cascade!)
    dress_sec = []
    n_skirt = 10
    for si in range(n_skirt):
        t = si / (n_skirt - 1)  # 0 = lowest hem (0.14), 1 = waist (0.98)
        z_ref = 0.140 + (0.980 - 0.140) * t
        flare = (1.0 - t) ** 1.10
        # Sleek draped silhouette over hips, flowing gently toward the asymmetric hem
        rx = 0.142 + 0.125 * flare + 0.032 * math.sin(t * math.pi)
        ry = 0.096 + 0.095 * flare + 0.022 * math.sin(t * math.pi)
        back_b = 0.034 * smoothstep(0.55, 0.86, z_ref) + 0.012
        front_b = 0.012
        dress_sec.append((z_ref, 0.0, 0.004 * flare, rx, ry, back_b, front_b))

    # Fitted diagonally draped bodice up to left shoulder height
    dress_sec.extend([
        (1.055, 0.0, -0.004, 0.148, 0.102, 0.009, 0.012),
        (1.130, 0.0, -0.005, 0.155, 0.108, 0.009, 0.014),
        (1.200, 0.0, -0.007, 0.162, 0.114, 0.009, 0.017),
        (1.260, 0.0, -0.005, 0.156, 0.103, 0.008, 0.012),
        (1.312, 0.0, -0.002, 0.146, 0.088, 0.006, 0.008),
    ])

    def sculpt_one_shoulder(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.044)
        # Asymmetric one-shoulder neckline: high on wearer's LEFT (+X), slopes down to bare RIGHT (-X)
        if z > 1.15:
            t_top = smoothstep(1.15, 1.312, z)
            # Slope from +X (ca=+1 -> 0 drop) to -X (ca=-1 -> -0.105 drop under right arm)
            right_t = smoothstep(0.45, -0.85, ca)
            z -= 0.098 * right_t * t_top
            # Smooth diagonal drape ruching across bodice
            ruche = math.sin(z * 52.0 - x * 24.0) * 0.0032 * smoothstep(1.00, 1.24, z)
            r_len = math.hypot(x, y)
            if r_len > 1e-5:
                x += (x / r_len) * ruche
                y += (y / r_len) * ruche

        # Asymmetric cascading tulip hemline below waist matching reference 18-03 (front, back, side!)
        if z < 0.980:
            sk_t = smoothstep(0.980, 0.140, z)
            # Front-center (-Y, ca ~ 0) lifts up to knee (~0.44); back-right (-X, +Y) lifts to ~0.46;
            # Wearer's LEFT side (+X, ca > 0.35) drops all the way to ankle (~0.14)!
            front_lift = (max(0.0, -sa) ** 1.35) * (0.285 * (1.0 - 0.55 * max(0.0, ca)))
            right_lift = (max(0.0, -ca) ** 1.25) * (0.220 + 0.110 * max(0.0, sa))
            z += (front_lift + right_lift) * sk_t

            # Soft draped vertical folds
            wave = math.sin(ang * 9.0 + 0.5) * 0.65 + math.sin(ang * 4.0 - 0.4) * 0.35
            r_len = math.hypot(x, y)
            if r_len > 1e-5:
                amp = 0.015 * (sk_t ** 1.2)
                x += (x / r_len) * (wave * amp)
                y += (y / r_len) * (wave * amp)
        return (x, y, z)

    body = create_loft_mesh(f"{name}_body", dress_sec, MAT_03_EMERALD, segs=104, subdiv=1, sculpt_fn=sculpt_one_shoulder, solidify=0.0032)
    assign_weights(body, dw)
    parts.append(body)

    # 2. Broad Sculpted Left One-Shoulder Strap (wearer's left = +X)
    strap_pts = [
        ((0.068, -0.096, 1.268), 0.026, 0.0052),
        ((0.096, -0.064, 1.326), 0.025, 0.0054),
        ((0.105, -0.006, 1.356), 0.024, 0.0052),
        ((0.096,  0.048, 1.330), 0.025, 0.0054),
        ((0.076,  0.088, 1.268), 0.026, 0.0052),
    ]
    strap = create_tube_along_points(f"{name}_left_strap", strap_pts, MAT_03_EMERALD, segs=14, cap_start=True, cap_end=True, subdiv=1)
    assign_weights(strap, torso_weights)
    parts.append(strap)

    # 3. Cascading 3D Waterfall Drape Panel from left waist gather down to left ankle!
    mesh = bpy.data.meshes.new(f"{name}_cascade_drape")
    drape_obj = bpy.data.objects.new(f"{name}_cascade_drape", mesh)
    bpy.context.collection.objects.link(drape_obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    n_v = 26
    n_u = 14
    grid = []
    for iv in range(n_v):
        tv = iv / (n_v - 1)  # 0 = waist gather (0.96), 1 = low cascade tip (0.12)
        z_cur = 0.960 - tv * 0.835
        ang_c = -math.pi * 0.24 + tv * (math.pi * 0.22)  # sweeps from front-left to outer-left
        flare_v = tv ** 1.05
        rx_s = 0.150 + 0.128 * flare_v + 0.028 * math.sin(tv * math.pi)
        ry_s = 0.104 + 0.098 * flare_v + 0.020 * math.sin(tv * math.pi)
        row = []
        for iu in range(n_u):
            tu = iu / (n_u - 1)
            ang = ang_c + (tu - 0.5) * (0.48 + 0.24 * tv)
            ca, sa = math.cos(ang), math.sin(ang)
            fold = math.sin(tu * math.pi * 3.0 + tv * 2.0) * 0.016 * (0.3 + 0.7 * tv)
            clearance = 0.010 + 0.014 * tu * tv + fold
            x = (rx_s + clearance) * ca
            y = (ry_s + clearance) * sa
            z_mod = z_cur - 0.055 * (1.0 - tu) * tv
            row.append(bm.verts.new((x, y, z_mod)))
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
    drape_obj.data.materials.append(MAT_03_EMERALD)
    smod = drape_obj.modifiers.new("Solidify", 'SOLIDIFY')
    smod.thickness = 0.0028
    smod.offset = 1.0
    bpy.context.view_layer.objects.active = drape_obj
    bpy.ops.object.modifier_apply(modifier=smod.name)
    assign_weights(drape_obj, make_dress_weights(phys_scale=0.58, z_hem=0.12, phys_start_z=0.90))
    parts.append(drape_obj)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 18-04: MERMAID-CUT DRESS (Blush Pink Floral Lace Floor Gown)
# ------------------------------------------------------------
def build_04_mermaid_dress():
    name = "dress_18_04_mermaid"
    parts = []
    # Fitted upper body/hips down to knee (z=0.50), then dramatic trumpet physics flare below!
    dw = make_dress_weights(phys_scale=0.46, z_hem=0.04, phys_start_z=0.52)

    mermaid_sec = [
        (0.038, 0.0,  0.016, 0.428, 0.360, 0.042, 0.018),  # full floor-sweeping mermaid trumpet hem
        (0.120, 0.0,  0.012, 0.372, 0.308, 0.036, 0.016),
        (0.220, 0.0,  0.008, 0.308, 0.248, 0.030, 0.014),
        (0.320, 0.0,  0.005, 0.246, 0.190, 0.024, 0.012),
        (0.410, 0.0,  0.003, 0.194, 0.144, 0.020, 0.011),
        (0.495, 0.0,  0.002, 0.168, 0.120, 0.018, 0.010),  # sleek fitted mermaid knee contour
        (0.600, 0.0,  0.001, 0.178, 0.125, 0.022, 0.011),
        (0.720, 0.0,  0.000, 0.190, 0.130, 0.030, 0.011),
        (0.835, 0.0, -0.001, 0.192, 0.128, 0.036, 0.011),  # sculpted hips
        (0.915, 0.0, -0.002, 0.164, 0.110, 0.020, 0.010),
        (0.985, 0.0, -0.003, 0.139, 0.095, 0.009, 0.010),  # cinched waist
        (1.060, 0.0, -0.004, 0.146, 0.102, 0.009, 0.012),
        (1.135, 0.0, -0.005, 0.154, 0.108, 0.009, 0.014),
        (1.200, 0.0, -0.007, 0.161, 0.114, 0.009, 0.017),
        (1.258, 0.0, -0.005, 0.153, 0.101, 0.008, 0.012),  # sweetheart bustline
    ]

    def sculpt_mermaid(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.046)
        # Romantic sweetheart neckline at front, clean straight-dipped back
        if z > 1.18:
            t_top = smoothstep(1.18, 1.258, z)
            if sa < -0.15:
                # Center-front sweetheart dip (x=0 dips by 5.2 cm; bust peaks at |x|~0.068 stay high)
                sw_dip = math.exp(-((x / 0.044) ** 2)) * 0.052 * smoothstep(-0.15, -0.55, sa)
                z -= sw_dip * t_top
            if abs(ca) > 0.64:
                z -= 0.026 * smoothstep(0.64, 0.96, abs(ca)) * t_top
            elif sa > 0.25:
                z -= 0.018 * smoothstep(0.25, 0.60, sa) * t_top
        # Lush sculpted trumpet godet flutes below knee (z < 0.50)
        if z < 0.50:
            fl_t = smoothstep(0.50, 0.038, z) ** 1.25
            wave = math.sin(ang * 12.0 + 0.25) * 0.72 + math.sin(ang * 6.0 - 0.4) * 0.28
            r_len = math.hypot(x, y)
            if r_len > 1e-5:
                rad_off = wave * 0.032 * fl_t
                x += (x / r_len) * rad_off
                y += (y / r_len) * rad_off
        return (x, y, z)

    body = create_loft_mesh(f"{name}_body", mermaid_sec, MAT_04_LACE, segs=120, subdiv=1, sculpt_fn=sculpt_mermaid, solidify=0.0032)
    assign_weights(body, dw)
    parts.append(body)

    # Delicate thin blush-pink spaghetti straps
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        strap_pts = [
            ((sx * 0.082, -0.104, 1.248), 0.0048, 0.0028),
            ((sx * 0.100, -0.058, 1.320), 0.0048, 0.0028),
            ((sx * 0.104, -0.004, 1.356), 0.0048, 0.0028),
            ((sx * 0.096,  0.048, 1.330), 0.0048, 0.0028),
            ((sx * 0.086,  0.088, 1.240), 0.0048, 0.0028),
        ]
        strap = create_tube_along_points(f"{name}_strap_{sname}", strap_pts, MAT_04_LACE, segs=10, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(strap, torso_weights)
        parts.append(strap)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 18-05: HIGH-LOW DRESS (Midnight Navy Wrap V-Neck + Sheer Layered Train)
# ------------------------------------------------------------
def build_05_high_low_dress():
    name = "dress_18_05_high_low"
    parts = []
    dw_sheer = make_dress_weights(phys_scale=0.60, z_hem=0.10, phys_start_z=0.95)
    dw_liner = make_dress_weights(phys_scale=0.36, z_hem=0.52, phys_start_z=0.95)

    # 1. Sleeveless Navy Surplice V-Neck Bodice + Deep V-Back
    bodice_sec = [
        (0.975, 0.0, -0.003, 0.142, 0.096, 0.010, 0.010),
        (1.050, 0.0, -0.004, 0.148, 0.103, 0.009, 0.012),
        (1.125, 0.0, -0.005, 0.155, 0.108, 0.009, 0.014),
        (1.198, 0.0, -0.007, 0.162, 0.114, 0.009, 0.017),
        (1.272, 0.0, -0.004, 0.153, 0.098, 0.008, 0.011),
        (1.324, 0.0, -0.001, 0.142, 0.083, 0.006, 0.006),
        (1.356, 0.0,  0.001, 0.120, 0.068, 0.004, 0.004),
    ]

    def sculpt_v_bodice(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.044)
        if z > 1.12:
            t_top = smoothstep(1.12, 1.356, z)
            # Deep front surplice V-neck
            if sa < -0.10 and abs(x) < 0.096:
                wf = max(0.0, 1.0 - abs(x) / 0.096) * smoothstep(-0.10, -0.50, sa)
                z -= 0.195 * wf * t_top
            # Matching graceful deep V-back down toward the waist bow!
            elif sa > 0.10 and abs(x) < 0.094:
                wb = max(0.0, 1.0 - abs(x) / 0.094) * smoothstep(0.10, 0.50, sa)
                z -= 0.195 * wb * t_top
            # Sleeveless armhole cut
            if abs(ca) > 0.66:
                z -= 0.092 * smoothstep(0.66, 0.96, abs(ca)) * t_top
        return (x, y, z)

    bodice = create_loft_mesh(f"{name}_bodice", bodice_sec, MAT_05_NAVY_BODICE, segs=80, subdiv=1, sculpt_fn=sculpt_v_bodice, solidify=0.0032)
    assign_weights(bodice, torso_weights)
    parts.append(bodice)

    # Clean sleeveless shoulder straps & overlapping front surplice wrap seam
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        sh_pts = [
            ((sx * 0.094, -0.072, 1.298), 0.020, 0.0052),
            ((sx * 0.104, -0.036, 1.340), 0.020, 0.0052),
            ((sx * 0.106,  0.000, 1.358), 0.020, 0.0052),
            ((sx * 0.102,  0.038, 1.340), 0.020, 0.0052),
            ((sx * 0.092,  0.072, 1.296), 0.020, 0.0052),
        ]
        sh = create_tube_along_points(f"{name}_shoulder_{sname}", sh_pts, MAT_05_NAVY_BODICE, segs=12, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(sh, torso_weights)
        parts.append(sh)

    cross_pts = [
        ((-0.088, -0.076, 1.312), 0.011, 0.0042),
        ((-0.042, -0.146, 1.222), 0.011, 0.0042),
        (( 0.006, -0.142, 1.132), 0.011, 0.0042),
        (( 0.056, -0.114, 1.045), 0.011, 0.0042),
    ]
    cross_edge = create_tube_along_points(f"{name}_surplice", cross_pts, MAT_05_NAVY_BODICE, segs=10, cap_start=True, cap_end=True, subdiv=1)
    assign_weights(cross_edge, torso_weights)
    parts.append(cross_edge)

    # 2. Fitted Waistband + Signature 3D Center-Back Navy Ribbon Bow!
    wb_sec = [
        (0.964, 0.0, -0.003, 0.153, 0.106, 0.013, 0.013),
        (0.984, 0.0, -0.003, 0.152, 0.105, 0.012, 0.013),
        (1.004, 0.0, -0.003, 0.151, 0.104, 0.012, 0.012),
    ]
    wb = create_loft_mesh(f"{name}_wb", wb_sec, MAT_05_NAVY_BODICE, segs=64, subdiv=1, solidify=0.0038)
    assign_weights(wb, torso_weights)
    parts.append(wb)

    back_bow = create_bow_knot(f"{name}_back_bow", (0.0, 0.118, 0.986), MAT_05_NAVY_BODICE, scale=1.18, facing_front=False, rot_z=0.0)
    for bp in back_bow:
        assign_weights(bp, dw_liner)
        parts.append(bp)

    # 3. Opaque Inner Navy Mini-Skirt Lining (z = 0.565..0.980) tucked cleanly inside sheer chiffon
    liner_sec = [
        (0.565, 0.0,  0.001, 0.228, 0.168, 0.020, 0.012),
        (0.670, 0.0,  0.001, 0.210, 0.150, 0.024, 0.011),
        (0.780, 0.0,  0.000, 0.192, 0.132, 0.028, 0.011),
        (0.890, 0.0, -0.001, 0.168, 0.114, 0.020, 0.010),
        (0.980, 0.0, -0.003, 0.143, 0.097, 0.010, 0.010),
    ]
    liner = create_loft_mesh(f"{name}_liner", liner_sec, MAT_05_NAVY_BODICE, segs=72, subdiv=1, solidify=0.0022)
    assign_weights(liner, dw_liner)
    parts.append(liner)

    # 4. Lower Full Sheer Navy Chiffon High-Low Skirt (short front z~0.48 -> sweeping back train z~0.09!)
    low_sec = []
    n_lo = 10
    for si in range(n_lo):
        t = si / (n_lo - 1)  # 0 = back train floor (0.09), 1 = waist (0.980)
        z_ref = 0.090 + (0.980 - 0.090) * t
        flare = (1.0 - t) ** 1.05
        rx = 0.145 + 0.285 * flare
        ry = 0.099 + 0.242 * flare
        back_b = 0.034 * smoothstep(0.45, 0.88, z_ref) + 0.018
        front_b = 0.013
        low_sec.append((z_ref, 0.0, 0.036 * flare, rx, ry, back_b, front_b))

    def sculpt_high_low_lower(x, y, z, ca, sa, ang, v_norm):
        sk_t = smoothstep(0.980, 0.090, z)
        # Dramatic high-low curve: front (-Y, sa=-1) lifts +0.39 m to z~0.48; back (+Y, sa=+1) sweeps to z~0.09!
        front_factor = (0.5 - 0.5 * sa) ** 1.30
        z += 0.395 * front_factor * sk_t
        # Lush sheer chiffon pleats/waves
        wave = math.sin(ang * 14.0 + 0.3) * 0.65 + math.sin(ang * 7.0 - 0.5) * 0.35
        r_len = math.hypot(x, y)
        if r_len > 1e-5:
            amp = 0.022 * (sk_t ** 1.2)
            x += (x / r_len) * (wave * amp)
            y += (y / r_len) * (wave * amp)
        return (x, y, z)

    skirt_low = create_loft_mesh(f"{name}_chiffon_lower", low_sec, MAT_05_NAVY_CHIFFON, segs=112, subdiv=1, sculpt_fn=sculpt_high_low_lower, solidify=0.0018)
    assign_weights(skirt_low, dw_sheer)
    parts.append(skirt_low)

    # 5. Upper Cascading Sheer Chiffon Tier (short front z~0.57 -> mid-calf back tier z~0.24!)
    up_sec = []
    n_up = 8
    for si in range(n_up):
        t = si / (n_up - 1)
        z_ref = 0.240 + (0.980 - 0.240) * t
        flare = (1.0 - t) ** 1.05
        rx = 0.148 + 0.252 * flare
        ry = 0.102 + 0.215 * flare
        back_b = 0.032 * smoothstep(0.50, 0.88, z_ref) + 0.018
        front_b = 0.015
        up_sec.append((z_ref, 0.0, 0.024 * flare, rx, ry, back_b, front_b))

    def sculpt_high_low_upper(x, y, z, ca, sa, ang, v_norm):
        sk_t = smoothstep(0.980, 0.240, z)
        front_factor = (0.5 - 0.5 * sa) ** 1.25
        z += 0.335 * front_factor * sk_t
        wave = math.sin(ang * 16.0 - 0.6) * 0.65 + math.sin(ang * 8.0 + 0.4) * 0.35
        r_len = math.hypot(x, y)
        if r_len > 1e-5:
            amp = 0.020 * (sk_t ** 1.2)
            x += (x / r_len) * (wave * amp)
            y += (y / r_len) * (wave * amp)
        return (x, y, z)

    skirt_up = create_loft_mesh(f"{name}_chiffon_upper", up_sec, MAT_05_NAVY_CHIFFON, segs=112, subdiv=1, sculpt_fn=sculpt_high_low_upper, solidify=0.0018)
    assign_weights(skirt_up, dw_sheer)
    parts.append(skirt_up)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# 18-06: TWO-PIECE COORDINATED DRESS (Ivory Floral Crop Top + Slit Maxi)
# ------------------------------------------------------------
def build_06_two_piece_dress():
    name = "dress_18_06_two_piece"
    parts = []
    dw = make_dress_weights(phys_scale=0.56, z_hem=0.05, phys_start_z=0.95)

    # 1. Piece 1: Cropped Sweetheart Bustier Top (z = 1.088..1.256, leaving crisp bare midriff 1.028..1.088!)
    crop_sec = [
        (1.088, 0.0, -0.005, 0.150, 0.105, 0.009, 0.013),  # clean cropped hem
        (1.135, 0.0, -0.005, 0.155, 0.109, 0.009, 0.015),
        (1.198, 0.0, -0.007, 0.162, 0.115, 0.009, 0.018),
        (1.256, 0.0, -0.005, 0.154, 0.102, 0.008, 0.012),  # sweetheart bustline
    ]

    def sculpt_crop_top(x, y, z, ca, sa, ang, v_norm):
        y += bust_offset(x, z, sa, amp=0.045)
        if z > 1.18:
            t_top = smoothstep(1.18, 1.256, z)
            if sa < -0.15:
                sw_dip = math.exp(-((x / 0.044) ** 2)) * 0.046 * smoothstep(-0.15, -0.55, sa)
                z -= sw_dip * t_top
            if abs(ca) > 0.64:
                z -= 0.024 * smoothstep(0.64, 0.96, abs(ca)) * t_top
            elif sa > 0.25:
                z -= 0.018 * smoothstep(0.25, 0.60, sa) * t_top
        return (x, y, z)

    crop_top = create_loft_mesh(f"{name}_crop_top", crop_sec, MAT_06_IVORY_FLORAL_TOP, segs=80, subdiv=1, sculpt_fn=sculpt_crop_top, solidify=0.0032)
    assign_weights(crop_top, torso_weights)
    parts.append(crop_top)

    # Delicate floral spaghetti straps
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        strap_pts = [
            ((sx * 0.084, -0.102, 1.246), 0.0058, 0.0032),
            ((sx * 0.102, -0.056, 1.320), 0.0058, 0.0032),
            ((sx * 0.106, -0.004, 1.356), 0.0058, 0.0032),
            ((sx * 0.098,  0.048, 1.330), 0.0058, 0.0032),
            ((sx * 0.088,  0.088, 1.238), 0.0058, 0.0032),
        ]
        strap = create_tube_along_points(f"{name}_strap_{sname}", strap_pts, MAT_06_IVORY_FLORAL_TOP, segs=12, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(strap, torso_weights)
        parts.append(strap)

    # 2. Piece 2: High-Waisted Floor-Length Floral Maxi Skirt with High Front-Left Leg Slit!
    # Slit sits on wearer's left front leg (+X, -Y -> ang = -math.pi * 0.30), opening from z=0.64 down to 0.05
    maxi_sec = []
    n_rings = 12
    for si in range(n_rings):
        t = si / (n_rings - 1)  # 0 = floor hem (0.05), 1 = high waistband top (1.028)
        z_cur = 0.050 + (1.028 - 0.050) * t
        if z_cur >= 0.985:
            # Clean fitted high waistband
            rx = 0.143 + (1.028 - z_cur) * 0.06
            ry = 0.097 + (1.028 - z_cur) * 0.04
            back_b = 0.011
            front_b = 0.010
        else:
            ft = smoothstep(0.985, 0.050, z_cur) ** 1.05
            rx = 0.148 + 0.228 * ft
            ry = 0.102 + 0.188 * ft
            back_b = 0.032 * smoothstep(0.42, 0.88, z_cur) + 0.014
            front_b = 0.012
        maxi_sec.append((z_cur, 0.0, 0.006 * (1.0 - t), rx, ry, back_b, front_b))

    def sculpt_maxi_slit(x, y, z, ca, sa, ang, v_norm):
        if z < 0.985:
            fl_t = smoothstep(0.985, 0.050, z) ** 1.15
            wave = math.sin(ang * 14.0 + 0.4) * 0.65 + math.sin(ang * 7.0 - 0.5) * 0.35
            r_len = math.hypot(x, y)
            if r_len > 1e-5:
                rad_off = wave * 0.020 * fl_t
                x += (x / r_len) * rad_off
                y += (y / r_len) * rad_off
        return (x, y, z)

    maxi_skirt = create_loft_mesh(
        f"{name}_maxi_skirt", maxi_sec, MAT_06_IVORY_FLORAL, segs=112, subdiv=1,
        sculpt_fn=sculpt_maxi_slit, solidify=0.0030,
        slit_cfg=(-math.pi * 0.30, 0.640, 0.36),
    )
    assign_weights(maxi_skirt, dw)
    parts.append(maxi_skirt)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


outfit_01 = build_01_bodycon_dress()
outfit_02 = build_02_off_shoulder_dress()
outfit_03 = build_03_one_shoulder_dress()
outfit_04 = build_04_mermaid_dress()
outfit_05 = build_05_high_low_dress()
outfit_06 = build_06_two_piece_dress()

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
print(f"Exported Batch 18 Modern Fashion Dresses GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 4. RENDER BALANCED STUDIO 3D THUMBNAILS (3x2 ATLAS)
# ============================================================
OUTFIT_NAMES = [
    "dress_18_01_bodycon",
    "dress_18_02_off_shoulder",
    "dress_18_03_one_shoulder",
    "dress_18_04_mermaid",
    "dress_18_05_high_low",
    "dress_18_06_two_piece",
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
scene.view_settings.exposure = -0.20

world = bpy.data.worlds.new("Dresses18ThumbWorld")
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
cam_o.location = Vector((0.24, -2.96, 0.90))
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
    if o.type == 'MESH' and o.name.startswith("dress_18_"):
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
print(f"Saved Batch 18 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")
