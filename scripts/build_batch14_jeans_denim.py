"""
Build Batch 14 — Jeans & Denim Bottoms (6 unique, wearable, fully rigged 3D denim outfits)
into assets/models/clothing/batch14_jeans_denim.glb, using Sishna's exact 33-bone
SishnaRig armature and anatomical body measurements with guaranteed positive clearance,
1:1 leg/hip/torso skinning, distinct 3D denim construction, and tailored cloth physics.

Six Unique Designs (matching Batch 14 reference collage):
1. 14-01 Skinny Jeans (jeans_01_skinny):
   Dark indigo stretch skinny jeans following thighs, knees, and calves closely to a
   snug tapered ankle, with contoured waistband, metal button, 3D fly, belt loops,
   front/coin pockets with copper rivets, 3D back patch pockets, and contrast ochre stitching.
2. 14-02 Straight-Leg Jeans (jeans_02_straight):
   Classic mid-blue straight-leg jeans with consistent uniform leg width from mid-thigh
   to ankle hem, structured waistband, leather back patch, belt loops, 3D fly, pockets,
   rivets, and authentic slubbed denim twill weave.
3. 14-03 Wide-Leg Jeans (jeans_03_wide_leg):
   Light-wash vintage sky-blue relaxed wide-leg jeans with a dramatically wider, flowing
   A-line silhouette from upper thigh to sweeping floor-grazing hem, vertical drape folds,
   and soft lower-leg cloth physics sway.
4. 14-04 Bootcut Jeans (jeans_04_bootcut):
   Medium-blue classic bootcut jeans fitted through the thigh and contoured at the knee,
   opening smoothly below the knee into a balanced, natural bootcut flare toward the hem.
5. 14-05 Flared Jeans (jeans_05_flared):
   Dark-blue indigo flared jeans fitted snugly through the upper leg and knee with a
   pronounced, dramatic bell-bottom flare below the knee, vertical bell folds, and lively
   lower-hem cloth movement.
6. 14-06 Cargo Jeans (jeans_06_cargo):
   Light-wash relaxed utility cargo denim jeans featuring prominent 3D pleated outer-thigh
   cargo pockets with overhanging buttoned flaps, horizontal knee seams, and gathered/cinched
   elasticized ankle cuffs.

Each design also exports a matching white ribbed crop tank top (<name>__tank) as shown in
the reference collage, while keeping the denim bottom independent so it can be seamlessly
paired with existing tops in Wardrobe.

Also renders a 3x2 studio thumbnail atlas of Sishna wearing each of the 6 actual 3D outfits
to assets/ui/jeans_denim_batch14_thumbs.png.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch14_jeans_tex"
TMP_THUMBS = "/tmp/batch14_jeans_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch14_jeans_denim.glb"
OUT_ATLAS = "/workspace/assets/ui/jeans_denim_batch14_thumbs.png"
SISHNA_GLB = "/workspace/assets/models/sishna.glb"

os.makedirs(TMP_TEX, exist_ok=True)
os.makedirs(TMP_THUMBS, exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(OUT_ATLAS), exist_ok=True)


# ============================================================
# 0. PROCEDURAL PBR DENIM & RIBBED-KNIT TEXTURE MAPS
# ============================================================
def value_noise_2d(h, w, scale_y, scale_x, seed=42):
    rng = np.random.default_rng(seed)
    gh = max(2, int(scale_y))
    gw = max(2, int(scale_x))
    grid = rng.random((gh, gw), dtype=np.float32)
    img = Image.fromarray((grid * 255).astype(np.uint8), mode="L").resize((w, h), Image.BICUBIC)
    return np.asarray(img, dtype=np.float32) / 255.0


def height_to_normal_png(height_arr, out_path, strength=1.24):
    gy, gx = np.gradient(height_arr)
    nx = -gx * strength
    ny = gy * strength
    nz = np.ones_like(height_arr)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    r = np.clip((nx / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    g = np.clip((ny / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    b = np.clip((nz / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    Image.fromarray(np.stack([r, g, b], axis=-1), mode="RGB").save(out_path)


def make_denim_weave(h, w, seed=14001, slub_boost=1.0):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    # Classic 3x1 right-hand diagonal denim twill + warp/weft slubbing + cotton micro-grain
    twill = np.sin((xx * 1.15 + yy * 1.25) * 2.55) * 0.5 + 0.5
    fine_twill = np.sin((xx * 2.3 + yy * 2.5) * 2.2) * 0.5 + 0.5
    warp_slub = value_noise_2d(h, w, 22, 190, seed=seed)
    weft_slub = value_noise_2d(h, w, 190, 22, seed=seed + 1)
    grain = value_noise_2d(h, w, 110, 110, seed=seed + 2)
    base = twill * 0.38 + fine_twill * 0.14 + warp_slub * (0.22 * slub_boost) + weft_slub * (0.16 * slub_boost) + grain * 0.10
    return np.clip(base, 0.0, 1.0)


def make_ribbed_knit_weave(h, w, seed=14901):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    ribs = np.sin(xx / w * math.pi * 2.0 * 74.0) * 0.5 + 0.5
    micro = value_noise_2d(h, w, 160, 160, seed=seed)
    return np.clip(ribs * 0.64 + micro * 0.36, 0.0, 1.0)


def save_pbr_maps(key, img, detail_mask_img, weave, rough_base=0.82, detail_rough=0.72, normal_strength=1.28, tex_size=512):
    albedo_file = f"{key}_albedo.png"
    normal_file = f"{key}_normal.png"
    rough_file = f"{key}_rough.png"
    img.save(os.path.join(TMP_TEX, albedo_file))

    d_arr = np.asarray(detail_mask_img.resize((tex_size, tex_size), Image.BILINEAR), dtype=np.float32) / 255.0
    w_arr = np.asarray(
        Image.fromarray(np.clip(weave * 255.0, 0, 255).astype(np.uint8), mode="L").resize((tex_size, tex_size), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0

    h_comb = np.clip(w_arr * 0.58 + d_arr * 0.42, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    rough = np.clip(rough_base * (1.0 - d_arr * 0.24) + detail_rough * (d_arr * 0.24) + (0.5 - w_arr) * 0.08, 0.38, 0.96)
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))
    return albedo_file, normal_file, rough_file


def draw_dashed_stitch(d, ed, pts, col, dash=6, gap=4, width=2, emb_val=185):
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


def make_denim_tex(
    key,
    base_rgb,
    stitch_rgb=(196, 150, 84),
    fade_strength=1.0,
    whisker_strength=0.65,
    rough_base=0.82,
    seed=14101,
    size=512,
    mode="yoke",
    knee_seam=False,
):
    W, H = size, size
    weave = make_denim_weave(H, W, seed=seed, slub_boost=1.05 if fade_strength > 0.9 else 0.92)
    soft_var = value_noise_2d(H, W, 12, 12, seed=seed + 3) - 0.5
    yy = np.linspace(0.0, 1.0, H, dtype=np.float32)[:, None]
    xx = np.linspace(0.0, 1.0, W, dtype=np.float32)[None, :]

    # Natural vertical thigh/knee wash fade + subtle horizontal hip/knee whiskering
    if mode == "leg":
        # Front of leg tube is at u=0.25 (ang=pi/2 -> up=(0,-1,0) = -Y front); sides are u=0 and u=0.5
        v_fade = np.exp(-((yy - 0.44) / 0.32) ** 2)
        u_fade = np.exp(-(((xx - 0.25 + 0.5) % 1.0 - 0.5) / 0.18) ** 2)
        fade = v_fade * (0.25 + 0.75 * u_fade) * 20.0 * fade_strength
        # Subtle knee crease whiskering around v = 0.48
        whisker = np.exp(-((yy - 0.48) / 0.05) ** 2) * np.sin(yy * 90.0) * 3.6 * whisker_strength
    elif mode == "yoke":
        # Natural upper-hip whiskering + lighter seat fade
        fade = np.exp(-((yy - 0.52) / 0.36) ** 2) * 14.0 * fade_strength
        whisker = np.exp(-((yy - 0.65) / 0.14) ** 2) * np.sin(yy * 75.0) * 3.4 * whisker_strength
    else:  # waistband / pocket / cuff
        fade = np.exp(-((yy - 0.50) / 0.38) ** 2) * 9.0 * fade_strength
        whisker = 0.0

    # Weft yarn whiteness showing slightly through faded indigo
    r = base_rgb[0] + (weave - 0.5) * 18.0 + soft_var * 9.0 + fade + whisker
    g = base_rgb[1] + (weave - 0.5) * 18.0 + soft_var * 9.0 + fade * 1.02 + whisker
    b = base_rgb[2] + (weave - 0.5) * 20.0 + soft_var * 9.0 + fade * 1.06 + whisker
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    sc = (*stitch_rgb, 225)
    dk = (max(0, base_rgb[0] - 30), max(0, base_rgb[1] - 30), max(0, base_rgb[2] - 28), 175)
    lt = (min(255, base_rgb[0] + 24), min(255, base_rgb[1] + 24), min(255, base_rgb[2] + 24), 75)

    if mode == "yoke":
        # Waistband top/bottom twin topstitching (note: UV v=1 is top -> y=0 in PIL is top!)
        d.rectangle([0, 0, W, 38], fill=(max(0, base_rgb[0] - 8), max(0, base_rgb[1] - 8), max(0, base_rgb[2] - 8), 55))
        draw_dashed_stitch(d, ed, [(0, 8), (W, 8)], sc, dash=6, gap=4, width=2)
        draw_dashed_stitch(d, ed, [(0, 36), (W, 36)], sc, dash=6, gap=4, width=2)
        # Center-front J-fly seam + twin topstitching (u=0.5 is front center because ang=pi/2 + 2pi*u -> u=0.5 is -pi/2 = front!)
        cx = W // 2
        d.line([(cx, 38), (cx, int(H * 0.74))], fill=dk, width=3)
        draw_dashed_stitch(d, ed, [(cx + 22, 38), (cx + 22, int(H * 0.62)), (cx + 10, int(H * 0.70)), (cx, int(H * 0.73))], sc, dash=6, gap=4, width=2)
        # Front scoop pockets + right coin pocket
        for sx in (-1, 1):
            px0 = cx + sx * int(W * 0.13)
            px1 = cx + sx * int(W * 0.25)
            d.line([(px0, 40), (px0 + sx * 16, int(H * 0.28)), (px1, int(H * 0.40))], fill=dk, width=3)
            draw_dashed_stitch(d, ed, [(px0 + sx * 4, 42), (px0 + sx * 20, int(H * 0.27)), (px1, int(H * 0.38))], sc, dash=5, gap=4, width=2)
        # Coin pocket on right front side (cx - 0.16*W)
        cpx0, cpx1 = cx - int(W * 0.20), cx - int(W * 0.145)
        cpy0, cpy1 = int(H * 0.14), int(H * 0.26)
        draw_dashed_stitch(d, ed, [(cpx0, cpy0), (cpx1, cpy0), (cpx1, cpy1), (cpx0, cpy1), (cpx0, cpy0)], sc, dash=4, gap=3, width=2)
        # Back V-yoke seam (u=0 and u=1 wrap around back center!)
        d.line([(0, int(H * 0.18)), (int(W * 0.24), int(H * 0.12))], fill=dk, width=3)
        d.line([(W, int(H * 0.18)), (int(W * 0.76), int(H * 0.12))], fill=dk, width=3)
        draw_dashed_stitch(d, ed, [(0, int(H * 0.19)), (int(W * 0.24), int(H * 0.13))], sc, dash=6, gap=4, width=2)
        draw_dashed_stitch(d, ed, [(W, int(H * 0.19)), (int(W * 0.76), int(H * 0.13))], sc, dash=6, gap=4, width=2)
        # Back patch pocket outlines + classic denim arcuate stitching
        for bx0, bx1 in ((int(W * 0.045), int(W * 0.205)), (int(W * 0.795), int(W * 0.955))):
            by0, by1 = int(H * 0.24), int(H * 0.70)
            bm = (bx0 + bx1) // 2
            pts = [(bx0, by0), (bx1, by0), (bx1, by1 - 24), (bm, by1), (bx0, by1 - 24), (bx0, by0)]
            d.polygon(pts, fill=(*dk[:3], 34))
            draw_dashed_stitch(d, ed, pts, sc, dash=6, gap=4, width=2)
            draw_dashed_stitch(d, ed, [(bx0 + 6, by0 + 44), (bm, by0 + 64), (bx1 - 6, by0 + 44)], sc, dash=5, gap=4, width=2)
    elif mode == "leg":
        # Outseam & inseam double-felled denim seams along outer/inner sides (u=0 and u=0.5)!
        for sx in (3, W // 2):
            d.line([(sx, 0), (sx, H)], fill=dk, width=3)
            d.line([(sx + 3, 0), (sx + 3, H)], fill=lt, width=2)
            draw_dashed_stitch(d, ed, [(sx + 5, 0), (sx + 5, H)], sc, dash=6, gap=4, width=2)
        # Bottom chain-stitched denim hem roping
        d.rectangle([0, H - 22, W, H], fill=(*dk[:3], 42))
        d.line([(0, H - 22), (W, H - 22)], fill=lt, width=2)
        draw_dashed_stitch(d, ed, [(0, H - 16), (W, H - 16)], sc, dash=6, gap=4, width=2)
        if knee_seam:
            # Utility horizontal knee panel seam for Cargo Jeans!
            ky = int(H * 0.52)
            d.line([(0, ky), (W, ky)], fill=dk, width=3)
            draw_dashed_stitch(d, ed, [(0, ky - 4), (W, ky - 4)], sc, dash=6, gap=4, width=2)
            draw_dashed_stitch(d, ed, [(0, ky + 4), (W, ky + 4)], sc, dash=6, gap=4, width=2)
    elif mode == "pocket":
        # 3D stitched pocket panel with crisp double-needle perimeter topstitching
        pad = 16
        d.rectangle([pad, pad, W - pad, H - pad], outline=dk, width=3)
        draw_dashed_stitch(
            d, ed,
            [(pad + 6, pad + 6), (W - pad - 6, pad + 6), (W - pad - 6, H - pad - 6), (pad + 6, H - pad - 6), (pad + 6, pad + 6)],
            sc, dash=7, gap=5, width=3,
        )
    else:  # cuff / waistband
        draw_dashed_stitch(d, ed, [(0, 14), (W, 14)], sc, dash=6, gap=4, width=2)
        draw_dashed_stitch(d, ed, [(0, H - 14), (W, H - 14)], sc, dash=6, gap=4, width=2)

    return save_pbr_maps(key, img, emb, weave, rough_base=rough_base, detail_rough=rough_base - 0.06, normal_strength=1.32, tex_size=size)


def make_white_rib_tank_tex(key="jeans14_white_rib_tank", size=512):
    W, H = size, size
    weave = make_ribbed_knit_weave(H, W, seed=14901)
    soft_var = value_noise_2d(H, W, 14, 14, seed=14902) - 0.5
    base = (246, 247, 249)
    r = base[0] + (weave - 0.5) * 14.0 + soft_var * 4.5
    g = base[1] + (weave - 0.5) * 14.0 + soft_var * 4.5
    b = base[2] + (weave - 0.5) * 14.0 + soft_var * 4.5
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)
    draw_dashed_stitch(d, ed, [(0, H - 12), (W, H - 12)], (214, 216, 222, 165), dash=5, gap=4, width=2)
    return save_pbr_maps(key, img, emb, weave, rough_base=0.78, detail_rough=0.72, normal_strength=1.30, tex_size=size)


# ============================================================
# GENERATE ALL BATCH 14 PBR TEXTURE SETS
# ============================================================
TEX_TANK = make_white_rib_tank_tex("jeans14_white_rib_tank")

# 14-01 Skinny Jeans — Deep Dark Indigo Stretch Denim
TEX_01_Y = make_denim_tex("jeans14_01_skinny_y", (30, 50, 78), stitch_rgb=(194, 146, 80), fade_strength=0.68, whisker_strength=0.55, rough_base=0.79, seed=14101, mode="yoke")
TEX_01_L = make_denim_tex("jeans14_01_skinny_l", (30, 50, 78), stitch_rgb=(194, 146, 80), fade_strength=0.78, whisker_strength=0.60, rough_base=0.79, seed=14102, mode="leg")
TEX_01_P = make_denim_tex("jeans14_01_skinny_p", (28, 48, 75), stitch_rgb=(194, 146, 80), fade_strength=0.45, whisker_strength=0.20, rough_base=0.80, seed=14103, mode="pocket")

# 14-02 Straight-Leg Jeans — Classic Mid-Blue Denim
TEX_02_Y = make_denim_tex("jeans14_02_straight_y", (64, 102, 142), stitch_rgb=(202, 154, 86), fade_strength=0.95, whisker_strength=0.70, rough_base=0.82, seed=14201, mode="yoke")
TEX_02_L = make_denim_tex("jeans14_02_straight_l", (64, 102, 142), stitch_rgb=(202, 154, 86), fade_strength=1.05, whisker_strength=0.75, rough_base=0.82, seed=14202, mode="leg")
TEX_02_P = make_denim_tex("jeans14_02_straight_p", (60, 98, 138), stitch_rgb=(202, 154, 86), fade_strength=0.60, whisker_strength=0.25, rough_base=0.82, seed=14203, mode="pocket")

# 14-03 Wide-Leg Jeans — Light-Wash Sky-Blue Vintage Denim
TEX_03_Y = make_denim_tex("jeans14_03_wide_y", (146, 178, 208), stitch_rgb=(190, 172, 138), fade_strength=1.18, whisker_strength=0.55, rough_base=0.83, seed=14301, mode="yoke")
TEX_03_L = make_denim_tex("jeans14_03_wide_l", (146, 178, 208), stitch_rgb=(190, 172, 138), fade_strength=1.24, whisker_strength=0.50, rough_base=0.83, seed=14302, mode="leg")
TEX_03_P = make_denim_tex("jeans14_03_wide_p", (142, 174, 204), stitch_rgb=(190, 172, 138), fade_strength=0.75, whisker_strength=0.25, rough_base=0.83, seed=14303, mode="pocket")

# 14-04 Bootcut Jeans — Medium-Blue Classic Denim
TEX_04_Y = make_denim_tex("jeans14_04_bootcut_y", (56, 92, 132), stitch_rgb=(198, 150, 84), fade_strength=0.92, whisker_strength=0.68, rough_base=0.81, seed=14401, mode="yoke")
TEX_04_L = make_denim_tex("jeans14_04_bootcut_l", (56, 92, 132), stitch_rgb=(198, 150, 84), fade_strength=1.02, whisker_strength=0.72, rough_base=0.81, seed=14402, mode="leg")
TEX_04_P = make_denim_tex("jeans14_04_bootcut_p", (52, 88, 128), stitch_rgb=(198, 150, 84), fade_strength=0.55, whisker_strength=0.25, rough_base=0.81, seed=14403, mode="pocket")

# 14-05 Flared Jeans — Deep Dark-Blue Bell-Bottom Denim
TEX_05_Y = make_denim_tex("jeans14_05_flared_y", (38, 64, 98), stitch_rgb=(192, 144, 78), fade_strength=0.82, whisker_strength=0.62, rough_base=0.80, seed=14501, mode="yoke")
TEX_05_L = make_denim_tex("jeans14_05_flared_l", (38, 64, 98), stitch_rgb=(192, 144, 78), fade_strength=0.92, whisker_strength=0.68, rough_base=0.80, seed=14502, mode="leg")
TEX_05_P = make_denim_tex("jeans14_05_flared_p", (35, 60, 94), stitch_rgb=(192, 144, 78), fade_strength=0.50, whisker_strength=0.20, rough_base=0.80, seed=14503, mode="pocket")

# 14-06 Cargo Jeans — Light-Wash Utility Denim (with knee seams & cargo pockets)
TEX_06_Y = make_denim_tex("jeans14_06_cargo_y", (136, 168, 200), stitch_rgb=(186, 166, 130), fade_strength=1.12, whisker_strength=0.65, rough_base=0.84, seed=14601, mode="yoke")
TEX_06_L = make_denim_tex("jeans14_06_cargo_l", (136, 168, 200), stitch_rgb=(186, 166, 130), fade_strength=1.18, whisker_strength=0.68, rough_base=0.84, seed=14602, mode="leg", knee_seam=True)
TEX_06_P = make_denim_tex("jeans14_06_cargo_p", (132, 164, 196), stitch_rgb=(186, 166, 130), fade_strength=0.80, whisker_strength=0.30, rough_base=0.84, seed=14603, mode="pocket")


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
    sheen=0.16,
    tex_tuple=None,
    uv_scale=(1.0, 1.0),
    normal_strength=0.58,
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


# Hardware / Trim & Tank Materials
MAT_WHITE_TANK = make_garment_mat("Mat_Jeans14_WhiteRibTank", roughness=0.78, sheen=0.22, tex_tuple=TEX_TANK, uv_scale=(1.0, 1.0), normal_strength=0.52)
MAT_BRASS_BTN = make_garment_mat("Mat_Jeans14_BrassButton", (0.76, 0.64, 0.44), roughness=0.30, metallic=0.86, sheen=0.08)
MAT_SILVER_BTN = make_garment_mat("Mat_Jeans14_SilverButton", (0.80, 0.82, 0.86), roughness=0.26, metallic=0.88, sheen=0.08)
MAT_COPPER_RIVET = make_garment_mat("Mat_Jeans14_CopperRivet", (0.78, 0.50, 0.34), roughness=0.32, metallic=0.84, sheen=0.08)
MAT_LEATHER_PATCH = make_garment_mat("Mat_Jeans14_LeatherPatch", (0.56, 0.38, 0.24), roughness=0.74, metallic=0.0, sheen=0.14)

# Per-Design Denim Materials
MAT_01_Y = make_garment_mat("Mat_Jeans14_01_SkinnyYoke", roughness=0.79, sheen=0.14, tex_tuple=TEX_01_Y, uv_scale=(1.0, 1.0), normal_strength=0.58)
MAT_01_L = make_garment_mat("Mat_Jeans14_01_SkinnyLeg", roughness=0.79, sheen=0.14, tex_tuple=TEX_01_L, uv_scale=(1.0, 1.0), normal_strength=0.58)
MAT_01_P = make_garment_mat("Mat_Jeans14_01_SkinnyPocket", roughness=0.80, sheen=0.14, tex_tuple=TEX_01_P, uv_scale=(1.0, 1.0), normal_strength=0.60)

MAT_02_Y = make_garment_mat("Mat_Jeans14_02_StraightYoke", roughness=0.82, sheen=0.14, tex_tuple=TEX_02_Y, uv_scale=(1.0, 1.0), normal_strength=0.60)
MAT_02_L = make_garment_mat("Mat_Jeans14_02_StraightLeg", roughness=0.82, sheen=0.14, tex_tuple=TEX_02_L, uv_scale=(1.0, 1.0), normal_strength=0.60)
MAT_02_P = make_garment_mat("Mat_Jeans14_02_StraightPocket", roughness=0.82, sheen=0.14, tex_tuple=TEX_02_P, uv_scale=(1.0, 1.0), normal_strength=0.62)

MAT_03_Y = make_garment_mat("Mat_Jeans14_03_WideYoke", roughness=0.83, sheen=0.14, tex_tuple=TEX_03_Y, uv_scale=(1.0, 1.0), normal_strength=0.58)
MAT_03_L = make_garment_mat("Mat_Jeans14_03_WideLeg", roughness=0.83, sheen=0.14, tex_tuple=TEX_03_L, uv_scale=(1.0, 1.0), normal_strength=0.58)
MAT_03_P = make_garment_mat("Mat_Jeans14_03_WidePocket", roughness=0.83, sheen=0.14, tex_tuple=TEX_03_P, uv_scale=(1.0, 1.0), normal_strength=0.60)

MAT_04_Y = make_garment_mat("Mat_Jeans14_04_BootcutYoke", roughness=0.81, sheen=0.14, tex_tuple=TEX_04_Y, uv_scale=(1.0, 1.0), normal_strength=0.60)
MAT_04_L = make_garment_mat("Mat_Jeans14_04_BootcutLeg", roughness=0.81, sheen=0.14, tex_tuple=TEX_04_L, uv_scale=(1.0, 1.0), normal_strength=0.60)
MAT_04_P = make_garment_mat("Mat_Jeans14_04_BootcutPocket", roughness=0.81, sheen=0.14, tex_tuple=TEX_04_P, uv_scale=(1.0, 1.0), normal_strength=0.62)

MAT_05_Y = make_garment_mat("Mat_Jeans14_05_FlaredYoke", roughness=0.80, sheen=0.14, tex_tuple=TEX_05_Y, uv_scale=(1.0, 1.0), normal_strength=0.60)
MAT_05_L = make_garment_mat("Mat_Jeans14_05_FlaredLeg", roughness=0.80, sheen=0.14, tex_tuple=TEX_05_L, uv_scale=(1.0, 1.0), normal_strength=0.60)
MAT_05_P = make_garment_mat("Mat_Jeans14_05_FlaredPocket", roughness=0.80, sheen=0.14, tex_tuple=TEX_05_P, uv_scale=(1.0, 1.0), normal_strength=0.62)

MAT_06_Y = make_garment_mat("Mat_Jeans14_06_CargoYoke", roughness=0.84, sheen=0.14, tex_tuple=TEX_06_Y, uv_scale=(1.0, 1.0), normal_strength=0.62)
MAT_06_L = make_garment_mat("Mat_Jeans14_06_CargoLeg", roughness=0.84, sheen=0.14, tex_tuple=TEX_06_L, uv_scale=(1.0, 1.0), normal_strength=0.62)
MAT_06_P = make_garment_mat("Mat_Jeans14_06_CargoPocket", roughness=0.84, sheen=0.14, tex_tuple=TEX_06_P, uv_scale=(1.0, 1.0), normal_strength=0.66)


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


def create_tube_along_points(name, points_radii, mat, segs=28, cap_start=False, cap_end=False, subdiv=1, fold_amp=0.0, fold_freq=7.0, fold_z_start=0.50):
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
        ring = []
        for i in range(segs):
            ang = 2.0 * math.pi * i / segs
            ripple = 1.0 + fold_amp * fold_t * (math.sin(ang * fold_freq) * 0.72 + math.sin(ang * (fold_freq * 2.0) + 0.9) * 0.28)
            pos = p + side * (math.cos(ang) * rx * ripple) + up * (math.sin(ang) * ry * ripple)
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


def create_curved_back_pocket(name, sx, mat, hip_rx=0.172, hip_ry=0.112, z_top=0.908, z_bot=0.798, scale_w=1.0):
    """Creates a contoured 3D pentagon denim back patch pocket hugging Sishna's glute surface."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    n_rows, n_cols = 7, 9
    grid = []
    # Back center is ang = pi/2; left/right back pockets sit around ang = pi/2 +/- 0.42 rad
    ang_center = math.pi * 0.5 - sx * 0.44
    half_ang = 0.31 * scale_w

    for r in range(n_rows):
        v = r / float(n_rows - 1)  # 0 at bottom tip -> 1 at top edge
        # Pentagon taper at bottom 25% of pocket
        taper = 1.0 if v > 0.28 else (0.28 + 0.72 * (v / 0.28))
        z = z_bot + v * (z_top - z_bot)
        # Match yoke contour radius & glute bulge at this z
        t_glute = math.exp(-((z - 0.865) / 0.065) ** 2)
        rx_z = hip_rx * (0.94 + 0.08 * t_glute)
        ry_z = hip_ry * (0.94 + 0.08 * t_glute)
        back_b = 0.016 + 0.022 * t_glute
        row = []
        for c in range(n_cols):
            u = c / float(n_cols - 1)
            ang = ang_center + (u * 2.0 - 1.0) * half_ang * taper
            ca, sa = math.cos(ang), math.sin(ang)
            # Flush-fitted 2.2mm relief off yoke surface for crisp tailored 3D pocket silhouette!
            bump = 0.0022 + 0.0008 * math.sin(u * math.pi) * math.sin(v * math.pi)
            x = (rx_z + bump) * ca
            y = 0.004 + (ry_z + bump) * sa + back_b * (max(0.0, sa) ** 1.4)
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)

    for r in range(n_rows - 1):
        v0 = r / float(n_rows - 1)
        v1 = (r + 1) / float(n_rows - 1)
        for c in range(n_cols - 1):
            u0 = c / float(n_cols - 1)
            u1 = (c + 1) / float(n_cols - 1)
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


def yoke_weights(co):
    x, z = co.x, co.z
    if z >= 0.925:
        return torso_weights(co)
    elif z > 0.735:
        return {"Hips": 1.0}
    else:
        side = "L" if x >= 0 else "R"
        return {f"Thigh_{side}": 1.0}


def jeans_leg_weights(side, hem_sway=0.0, sway_z_start=0.36):
    """Exact 1:1 sishna.glb leg skinning with optional gentle Skirt_* sway ONLY on wide/flared lower hems."""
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
            # Subtle cloth sway on wide/flared lower hems (guaranteed zero shin collision because clearance > 4cm)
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
# 3. SHARED WHITE RIBBED CROP TANK TOP (REFERENCE LOOK)
# ============================================================
def build_white_crop_tank(base_name):
    """Crisp white vertical ribbed-knit sleeveless scoop-neck crop tank (matches Batch 14 reference)."""
    parts = []
    tank_sec = [
        (1.050, 0.0, -0.005, 0.145, 0.102, 0.009, 0.012),
        (1.115, 0.0, -0.005, 0.150, 0.105, 0.009, 0.013),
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
            # Clean scoop front neckline
            if sa < -0.10 and abs(x) < 0.096:
                wf = smoothstep(0.096, 0.008, abs(x)) * smoothstep(-0.10, -0.54, sa)
                z -= 0.142 * wf * t_top
            # Clean scoop back neckline
            elif sa > 0.12 and abs(x) < 0.092:
                wb = smoothstep(0.092, 0.008, abs(x)) * smoothstep(0.12, 0.56, sa)
                z -= 0.112 * wb * t_top
            # Sleeveless tank armhole cutouts on left & right sides
            if abs(ca) > 0.56:
                wa = smoothstep(0.56, 0.94, abs(ca)) * t_top
                z -= 0.092 * wa
        return (x, y, z)

    tank = create_loft_mesh(f"{base_name}_tank_body", tank_sec, MAT_WHITE_TANK, segs=68, subdiv=1, sculpt_fn=sculpt_tank)
    assign_weights(tank, torso_weights)
    parts.append(tank)

    # Clean 3D ribbed shoulder straps arching smoothly over shoulders
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        strap_pts = [
            ((sx * 0.096, -0.068, 1.286), 0.018, 0.0052),
            ((sx * 0.102, -0.042, 1.332), 0.019, 0.0052),
            ((sx * 0.104, -0.004, 1.357), 0.019, 0.0052),
            ((sx * 0.100,  0.036, 1.342), 0.019, 0.0052),
            ((sx * 0.092,  0.068, 1.298), 0.018, 0.0052),
        ]
        strap = create_tube_along_points(f"{base_name}_strap_{sname}", strap_pts, MAT_WHITE_TANK, segs=14, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(strap, torso_weights)
        parts.append(strap)

    tank_obj = join_objects(parts, f"{base_name}__tank")
    attach_armature(tank_obj)
    return tank_obj


# ============================================================
# 4. CORE 3D DENIM JEANS TAILORING BUILDER
# ============================================================
def build_tailored_jeans(
    name,
    yoke_mat,
    leg_mat,
    pocket_mat,
    leg_profile,
    z_waist=0.986,
    hip_ease=1.0,
    btn_mat=MAT_BRASS_BTN,
    add_leather_patch=True,
    pocket_scale=1.0,
    fold_amp=0.0,
    fold_freq=7.0,
    fold_z_start=0.45,
    hem_sway=0.0,
    sway_z_start=0.38,
    add_cargo_pockets=False,
    add_cinched_cuffs=False,
):
    """
    Constructs a genuine 3D tailored pair of denim jeans:
    - Contoured high-waisted hip/seat yoke
    - Separate raised 3D waistband with button, 5 belt loops, and optional back leather patch
    - Raised 3D front J-fly placket + 4 metallic front pocket rivets
    - Separate contoured 3D left & right back patch pockets
    - Separate left & right leg geometry following `leg_profile` (list of (z, dx_out, cy, rx, ry))
    - Optional 3D pleated side cargo pockets with buttoned flaps & cinched elastic ankle cuffs
    """
    parts = []

    hip_rx = 0.172 * hip_ease
    hip_ry = 0.112 * hip_ease

    # 1. Contoured Denim Hip & Seat Yoke (smoothly tapering into upper thighs with zero horizontal shelf!)
    yoke_sec = [
        (0.768, 0.0,  0.005, hip_rx * 0.72, hip_ry * 0.70, 0.012, 0.005),
        (0.805, 0.0,  0.006, hip_rx * 0.92, hip_ry * 0.90, 0.028, 0.008),
        (0.848, 0.0,  0.005, hip_rx * 1.00, hip_ry * 1.00, 0.036, 0.009),
        (0.892, 0.0,  0.004, hip_rx * 1.01, hip_ry * 1.02, 0.034, 0.009),
        (0.934, 0.0,  0.001, 0.152 * (0.98 + 0.02 * hip_ease), 0.100 * (0.98 + 0.02 * hip_ease), 0.018, 0.008),
        (z_waist - 0.030, 0.0, -0.003, 0.136, 0.093, 0.010, 0.008),
        (z_waist,         0.0, -0.004, 0.131, 0.089, 0.008, 0.008),
    ]
    yoke = create_loft_mesh(f"{name}_yoke", yoke_sec, yoke_mat, segs=56, subdiv=1)
    assign_weights(yoke, yoke_weights)
    parts.append(yoke)

    # 2. Separate Raised 3D Structured Denim Waistband (crisp thickness step at top of jeans!)
    wb_sec = [
        (z_waist - 0.036, 0.0, -0.003, 0.139, 0.096, 0.010, 0.009),
        (z_waist - 0.018, 0.0, -0.004, 0.136, 0.094, 0.009, 0.009),
        (z_waist + 0.002, 0.0, -0.004, 0.133, 0.092, 0.008, 0.008),
    ]
    wb = create_loft_mesh(f"{name}_waistband", wb_sec, yoke_mat, segs=56, subdiv=0)
    assign_weights(wb, torso_weights)
    parts.append(wb)

    # 3. 3D Front Shank Button + Raised 3D Fly Placket Strip
    btn = create_button_disc(f"{name}_waist_btn", (0.0, -0.104, z_waist - 0.016), 0.0076, 0.0048, btn_mat)
    assign_weights(btn, torso_weights)
    parts.append(btn)

    fly_pts = [
        ((0.004, -0.104, z_waist - 0.032), 0.011, 0.0034),
        ((0.004, -0.111, z_waist - 0.088), 0.011, 0.0034),
        ((0.002, -0.114, z_waist - 0.145), 0.009, 0.0030),
    ]
    fly = create_tube_along_points(f"{name}_fly", fly_pts, yoke_mat, segs=10, cap_start=True, cap_end=True, subdiv=0)
    assign_weights(fly, yoke_weights)
    parts.append(fly)

    # 4. Five 3D Belt Loops around Waistband
    for li, ang_deg in enumerate((-62, -22, 22, 62, 180)):
        ang = math.radians(ang_deg - 90)
        ca, sa = math.cos(ang), math.sin(ang)
        lx = 0.140 * ca
        ly = -0.003 + 0.098 * sa + (0.008 if sa > 0 else -0.008)
        lp_pts = [
            ((lx, ly, z_waist - 0.037), 0.0046, 0.0030),
            ((lx * 1.022, ly * 1.022, z_waist - 0.018), 0.0046, 0.0032),
            ((lx, ly, z_waist + 0.001), 0.0046, 0.0030),
        ]
        lp = create_tube_along_points(f"{name}_bloop_{li}", lp_pts, yoke_mat, segs=8, cap_start=True, cap_end=True, subdiv=0)
        assign_weights(lp, torso_weights)
        parts.append(lp)

    # 5. Four Metallic Front Pocket Rivets (left/right scoop pocket corners + coin pocket)
    rivet_positions = [
        ( 0.088, -0.092, z_waist - 0.044),
        (-0.088, -0.092, z_waist - 0.044),
        (-0.116, -0.072, z_waist - 0.056),
        ( 0.132, -0.052, z_waist - 0.068),
    ]
    for ri, rpos in enumerate(rivet_positions):
        rv = create_button_disc(f"{name}_rivet_{ri}", rpos, 0.0032, 0.0024, MAT_COPPER_RIVET)
        assign_weights(rv, yoke_weights)
        parts.append(rv)

    # 6. Contoured 3D Back Patch Pockets (Left & Right) + Optional Leather Brand Patch
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        bp = create_curved_back_pocket(
            f"{name}_back_pkt_{sname}", sx, pocket_mat,
            hip_rx=hip_rx, hip_ry=hip_ry,
            z_top=z_waist - 0.072, z_bot=z_waist - 0.184,
            scale_w=pocket_scale,
        )
        assign_weights(bp, yoke_weights)
        parts.append(bp)

    if add_leather_patch:
        lpatch = create_pocket_box(
            f"{name}_leather_patch",
            (-0.068, 0.090, z_waist - 0.017),
            (0.042, 0.004, 0.022),
            MAT_LEATHER_PATCH,
            rot_z=0.38,
            bevel_w=0.0012,
        )
        assign_weights(lpatch, torso_weights)
        parts.append(lpatch)

    # 7. Separate Left & Right 3D Leg Geometry
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        pts = []
        for z, dx_out, cy, rx, ry in leg_profile:
            pts.append(((sx * (0.086 + dx_out), cy, z), rx, ry))
        leg = create_tube_along_points(
            f"{name}_leg_{sname}", pts, leg_mat, segs=32, subdiv=1,
            fold_amp=fold_amp, fold_freq=fold_freq, fold_z_start=fold_z_start,
        )
        assign_weights(leg, jeans_leg_weights(sname, hem_sway=hem_sway, sway_z_start=sway_z_start))
        parts.append(leg)

        if add_cargo_pockets:
            # Prominent 3D pleated outer-thigh utility cargo pockets with buttoned top flaps
            px = sx * (0.086 + 0.012 + 0.081 + 0.002)
            p_pouch = create_pocket_box(
                f"{name}_cargo_pouch_{sname}",
                (px, 0.000, 0.618),
                (0.020, 0.104, 0.144),
                pocket_mat,
                bevel_w=0.0040,
            )
            assign_weights(p_pouch, jeans_leg_weights(sname, hem_sway=0.0))
            parts.append(p_pouch)

            # Vertical center box-pleat ridge on cargo pocket
            p_pleat = create_pocket_box(
                f"{name}_cargo_pleat_{sname}",
                (px + sx * 0.010, 0.000, 0.606),
                (0.006, 0.024, 0.118),
                yoke_mat,
                bevel_w=0.0018,
            )
            assign_weights(p_pleat, jeans_leg_weights(sname, hem_sway=0.0))
            parts.append(p_pleat)

            # Overhanging 3D top pocket flap
            p_flap = create_pocket_box(
                f"{name}_cargo_flap_{sname}",
                (px + sx * 0.003, 0.000, 0.684),
                (0.019, 0.108, 0.040),
                pocket_mat,
                bevel_w=0.0032,
            )
            assign_weights(p_flap, jeans_leg_weights(sname, hem_sway=0.0))
            parts.append(p_flap)

            # Pocket flap snap button
            p_btn = create_button_disc(
                f"{name}_cargo_btn_{sname}",
                (px + sx * 0.014, 0.000, 0.676),
                0.0048, 0.0034, btn_mat,
            )
            assign_weights(p_btn, jeans_leg_weights(sname, hem_sway=0.0))
            parts.append(p_btn)

        if add_cinched_cuffs:
            # Gathered / cinched elasticized denim ankle cuff band (matching 14-06 reference!)
            cuff_pts = [
                ((sx * 0.095, 0.010, 0.124), 0.056, 0.060),
                ((sx * 0.092, 0.010, 0.114), 0.044, 0.048),
                ((sx * 0.089, 0.010, 0.102), 0.040, 0.044),
                ((sx * 0.088, 0.010, 0.092), 0.039, 0.043),
            ]
            cuff = create_tube_along_points(f"{name}_cinch_cuff_{sname}", cuff_pts, yoke_mat, segs=28, subdiv=1)
            assign_weights(cuff, jeans_leg_weights(sname, hem_sway=0.0))
            parts.append(cuff)

    jeans_obj = join_objects(parts, name)
    attach_armature(jeans_obj)
    tank_obj = build_white_crop_tank(name)
    return jeans_obj, tank_obj


# ============================================================
# 5. BUILD ALL SIX DISTINCT BATCH 14 JEANS & DENIM DESIGNS
# ============================================================

# 14-01 SKINNY JEANS: Dark indigo stretch-fitted skinny silhouette hugging thigh, knee, calf & ankle
PROFILE_01_SKINNY = [
    # (z,     dx_out,  cy,     rx,     ry)
    (0.895,  0.002,   0.004,  0.083,  0.088),
    (0.750,  0.002,   0.002,  0.074,  0.078),
    (0.590,  0.001,  -0.002,  0.061,  0.065),
    (0.465,  0.000,  -0.004,  0.053,  0.057),
    (0.405,  0.000,   0.002,  0.052,  0.056),
    (0.320,  0.000,   0.010,  0.056,  0.060),
    (0.200,  0.000,   0.010,  0.044,  0.048),
    (0.094,  0.000,   0.010,  0.037,  0.041),
]
outfit_01 = build_tailored_jeans(
    "jeans_01_skinny", MAT_01_Y, MAT_01_L, MAT_01_P,
    PROFILE_01_SKINNY,
    z_waist=0.986, hip_ease=1.00, btn_mat=MAT_BRASS_BTN, add_leather_patch=False,
    pocket_scale=0.96, fold_amp=0.0, hem_sway=0.0,
)

# 14-02 STRAIGHT-LEG JEANS: Classic mid-blue uniform straight tube from mid-thigh to ankle hem
PROFILE_02_STRAIGHT = [
    (0.895,  0.004,   0.004,  0.086,  0.091),
    (0.745,  0.006,   0.002,  0.081,  0.085),
    (0.585,  0.009,  -0.001,  0.075,  0.079),
    (0.465,  0.011,  -0.002,  0.073,  0.077),
    (0.395,  0.011,   0.003,  0.073,  0.077),
    (0.310,  0.012,   0.009,  0.073,  0.077),
    (0.190,  0.012,   0.009,  0.073,  0.077),
    (0.078,  0.012,   0.009,  0.074,  0.078),
]
outfit_02 = build_tailored_jeans(
    "jeans_02_straight", MAT_02_Y, MAT_02_L, MAT_02_P,
    PROFILE_02_STRAIGHT,
    z_waist=0.988, hip_ease=1.015, btn_mat=MAT_BRASS_BTN, add_leather_patch=True,
    pocket_scale=1.02, fold_amp=0.010, fold_freq=6.0, fold_z_start=0.35, hem_sway=0.04, sway_z_start=0.28,
)

# 14-03 WIDE-LEG JEANS: Light-wash dramatically wide flowing legs from upper thigh to sweeping hem
PROFILE_03_WIDE = [
    (0.895,  0.008,   0.004,  0.092,  0.096),
    (0.745,  0.014,   0.002,  0.095,  0.100),
    (0.585,  0.020,   0.000,  0.101,  0.107),
    (0.460,  0.024,   0.000,  0.106,  0.113),
    (0.380,  0.026,   0.004,  0.110,  0.118),
    (0.280,  0.029,   0.008,  0.116,  0.125),
    (0.175,  0.032,   0.009,  0.121,  0.130),
    (0.068,  0.035,   0.009,  0.126,  0.136),
]
outfit_03 = build_tailored_jeans(
    "jeans_03_wide_leg", MAT_03_Y, MAT_03_L, MAT_03_P,
    PROFILE_03_WIDE,
    z_waist=0.988, hip_ease=1.04, btn_mat=MAT_SILVER_BTN, add_leather_patch=False,
    pocket_scale=1.08, fold_amp=0.020, fold_freq=8.0, fold_z_start=0.58, hem_sway=0.14, sway_z_start=0.44,
)

# 14-04 BOOTCUT JEANS: Medium-blue fitted thigh/knee with moderate, balanced flare below knee
PROFILE_04_BOOTCUT = [
    (0.895,  0.002,   0.004,  0.084,  0.088),
    (0.745,  0.003,   0.002,  0.075,  0.079),
    (0.585,  0.002,  -0.002,  0.064,  0.068),
    (0.465,  0.002,  -0.004,  0.056,  0.060),
    (0.390,  0.005,   0.002,  0.062,  0.066),
    (0.295,  0.010,   0.008,  0.073,  0.078),
    (0.185,  0.016,   0.009,  0.084,  0.090),
    (0.072,  0.021,   0.009,  0.094,  0.100),
]
outfit_04 = build_tailored_jeans(
    "jeans_04_bootcut", MAT_04_Y, MAT_04_L, MAT_04_P,
    PROFILE_04_BOOTCUT,
    z_waist=0.986, hip_ease=1.005, btn_mat=MAT_BRASS_BTN, add_leather_patch=False,
    pocket_scale=0.98, fold_amp=0.014, fold_freq=7.0, fold_z_start=0.38, hem_sway=0.08, sway_z_start=0.34,
)

# 14-05 FLARED JEANS: Dark-blue snug upper leg & knee with dramatic bell-bottom flare below knee
PROFILE_05_FLARED = [
    (0.895,  0.002,   0.004,  0.083,  0.087),
    (0.745,  0.002,   0.002,  0.074,  0.078),
    (0.585,  0.001,  -0.002,  0.062,  0.066),
    (0.465,  0.001,  -0.004,  0.054,  0.058),
    (0.390,  0.008,   0.002,  0.069,  0.074),
    (0.295,  0.018,   0.007,  0.094,  0.100),
    (0.185,  0.027,   0.009,  0.118,  0.125),
    (0.066,  0.035,   0.009,  0.136,  0.144),
]
outfit_05 = build_tailored_jeans(
    "jeans_05_flared", MAT_05_Y, MAT_05_L, MAT_05_P,
    PROFILE_05_FLARED,
    z_waist=0.988, hip_ease=1.00, btn_mat=MAT_BRASS_BTN, add_leather_patch=False,
    pocket_scale=0.98, fold_amp=0.022, fold_freq=8.0, fold_z_start=0.40, hem_sway=0.16, sway_z_start=0.38,
)

# 14-06 CARGO JEANS: Light-wash relaxed utility silhouette with 3D outer-thigh cargo pockets & cinched cuffs
PROFILE_06_CARGO = [
    (0.895,  0.006,   0.004,  0.089,  0.094),
    (0.745,  0.010,   0.002,  0.087,  0.091),
    (0.585,  0.012,   0.000,  0.084,  0.088),
    (0.465,  0.013,   0.000,  0.082,  0.086),
    (0.385,  0.013,   0.004,  0.081,  0.085),
    (0.280,  0.013,   0.009,  0.080,  0.084),
    (0.165,  0.012,   0.010,  0.076,  0.080),
    (0.122,  0.009,   0.010,  0.062,  0.066),
]
outfit_06 = build_tailored_jeans(
    "jeans_06_cargo", MAT_06_Y, MAT_06_L, MAT_06_P,
    PROFILE_06_CARGO,
    z_waist=0.988, hip_ease=1.035, btn_mat=MAT_SILVER_BTN, add_leather_patch=False,
    pocket_scale=1.06, fold_amp=0.018, fold_freq=7.0, fold_z_start=0.26, hem_sway=0.03, sway_z_start=0.25,
    add_cargo_pockets=True, add_cinched_cuffs=True,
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
print(f"Exported Batch 14 Jeans & Denim GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 6. RENDER BALANCED STUDIO 3D THUMBNAILS (3x2 ATLAS)
# ============================================================
OUTFIT_NAMES = [
    "jeans_01_skinny",
    "jeans_02_straight",
    "jeans_03_wide_leg",
    "jeans_04_bootcut",
    "jeans_05_flared",
    "jeans_06_cargo",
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

world = bpy.data.worlds.new("JeansDenimThumbWorld")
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
# Slightly lower full-body framing so all 6 leg silhouettes & ankle hems are crystal clear!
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
    if o.type == 'MESH' and o.name.startswith("jeans_"):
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
print(f"Saved Batch 14 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")
