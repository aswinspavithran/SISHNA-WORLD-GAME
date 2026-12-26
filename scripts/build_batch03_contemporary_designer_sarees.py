"""
Build Batch 03 — Contemporary & Designer Sarees (6 distinct, wearable, fully rigged 3D designer sarees)
into assets/models/clothing/batch03_contemporary_designer_sarees.glb, using Sishna's exact 33-bone
SishnaRig armature and body measurements so every outfit fits Sishna with zero clipping
and deforms naturally with tailored cloth physics across Idle, Walk, Turn, Dance, Wave, and Sit.

Six Unique Designs (matching Batch 03 reference collage):
1. Pre-stitched Saree   — Dusty mauve/rose crepe, heavily embroidered sleeveless blouse, embellished waist belt,
                          structured pre-stitched front pleats, cascading front-left ruffle flap, draped pallu.
2. Ruffle-layered Saree — Powder/slate blue georgette/organza, sleeveless V-neck satin blouse, multi-tiered 3D
                          ruffle flounces along hem & diagonal drape, wide fluttering ruffled shoulder pallu.
3. Cape-style Saree     — Blush pink chiffon, embroidered bodice, sleek silver-bordered draped saree, and a
                          separate sheer floral-embroidered 3D capelet with flowing split wing-sleeves.
4. Dhoti-draped Saree   — Ivory/cream silk-crepe with metallic gold zari borders, high-collar embroidered sleeveless
                          blouse, gold-buckled waist belt, authentic twin-leg tulip/cowl dhoti drape & tapered cuffs.
5. Pant-style Saree     — Deep maroon/wine crepe, sleeveless embroidered blouse, separate tailored fitted trousers,
                          gold-buckled waist belt, split-front cascading saree drape & long pleated shoulder pallu.
6. Gown-style Saree     — Midnight navy blue, sparkling silver-embellished bodice & waistband, voluminous pleated
                          floor-length gown skirt with diagonal beaded drape & back tiers, sheer shoulder pallu.

Also renders a 3x2 studio thumbnail atlas of Sishna wearing each of the 6 actual 3D outfits
to assets/ui/saree_batch03_thumbs.png.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch03_contemp_tex"
TMP_THUMBS = "/tmp/batch03_contemp_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch03_contemporary_designer_sarees.glb"
OUT_ATLAS = "/workspace/assets/ui/saree_batch03_thumbs.png"
SISHNA_GLB = "/workspace/assets/models/sishna.glb"

os.makedirs(TMP_TEX, exist_ok=True)
os.makedirs(TMP_THUMBS, exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(OUT_ATLAS), exist_ok=True)


# ============================================================
# 0. HIGH-RES PROCEDURAL DESIGNER FABRIC & EMBROIDERY PBR GENERATORS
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


def make_crepe_weave(h, w, freq=2.4, grain=0.18, seed=301):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    warp = np.sin(xx * freq) * 0.5 + 0.5
    weft = np.sin(yy * (freq * 1.05)) * 0.5 + 0.5
    crinkle = value_noise_2d(h, w, 180, 180, seed=seed)
    micro = value_noise_2d(h, w, 90, 90, seed=seed + 1)
    return np.clip(warp * 0.25 + weft * 0.25 + crinkle * (0.32 + grain * 0.4) + micro * 0.18, 0.0, 1.0)


def draw_floral_embroidery_spray(draw, metal_draw, cx, cy, scale=1.0, main_rgb=(236, 224, 214), hi_rgb=(255, 250, 244), metal_val=215, alpha_draw=None):
    """Delicate beaded floral & leaf couture embroidery spray (for mauve, blush cape, ivory dhoti, navy gown)."""
    r = max(4, int(14 * scale))
    for k in range(6):
        ang = k * (math.pi * 2.0 / 6.0)
        px = cx + math.cos(ang) * r * 0.72
        py = cy + math.sin(ang) * r * 0.72
        pr = max(2, int(4.0 * scale))
        draw.ellipse([px - pr, py - pr, px + pr, py + pr], fill=(*main_rgb, 240), outline=(*hi_rgb, 255), width=1)
        if metal_draw:
            metal_draw.ellipse([px - pr, py - pr, px + pr, py + pr], fill=metal_val)
        if alpha_draw:
            alpha_draw.ellipse([px - pr - 1, py - pr - 1, px + pr + 1, py + pr + 1], fill=248)
    cr = max(2, int(3.2 * scale))
    draw.ellipse([cx - cr, cy - cr, cx + cr, cy + cr], fill=(*hi_rgb, 255))
    if metal_draw:
        metal_draw.ellipse([cx - cr, cy - cr, cx + cr, cy + cr], fill=240)
    if alpha_draw:
        alpha_draw.ellipse([cx - cr - 1, cy - cr - 1, cx + cr + 1, cy + cr + 1], fill=255)
    # Delicate curving vine tendrils + seed-bead dots
    for sx in (-1, 1):
        vx = cx + sx * int(r * 1.45)
        vy = cy + int(r * 0.45)
        draw.line([(cx, cy), (vx, vy)], fill=(*main_rgb, 210), width=max(1, int(1.8 * scale)))
        if alpha_draw:
            alpha_draw.line([(cx, cy), (vx, vy)], fill=230, width=max(2, int(2.6 * scale)))
        br = max(1, int(2.4 * scale))
        draw.ellipse([vx - br, vy - br, vx + br, vy + br], fill=(*hi_rgb, 245))
        if metal_draw:
            metal_draw.ellipse([vx - br, vy - br, vx + br, vy + br], fill=metal_val)
        if alpha_draw:
            alpha_draw.ellipse([vx - br - 1, vy - br - 1, vx + br + 1, vy + br + 1], fill=245)


def generate_fabric_set(
    key,
    base_rgb,
    rough_base=0.42,
    metal_base=0.03,
    pleat_freq=0,
    pleat_amp=0.05,
    border_rgb=None,
    border_hi_rgb=None,
    border_frac=0.0,
    border_metal=0.75,
    embroidery_allover=False,
    emb_rgb=(238, 228, 216),
    emb_hi_rgb=(255, 252, 246),
    emb_metal=0.78,
    hem_sparkle=False,
    normal_strength=1.0,
    seed=3001,
):
    W, H = 1024, 1024
    weave = make_crepe_weave(H, W, freq=2.4, grain=0.16, seed=seed)
    soft_var = value_noise_2d(H, W, 12, 12, seed=seed + 7) - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u_norm = xx / W
    v_norm = 1.0 - yy / H

    pleat_ao = np.ones((H, W), dtype=np.float32)
    if pleat_freq > 0:
        pleat_ao = 1.0 - pleat_amp * (0.5 - 0.5 * np.cos(u_norm * math.pi * 2.0 * pleat_freq)) * (0.7 + 0.3 * (1.0 - v_norm))

    luster = 0.96 + 0.06 * (1.0 - np.abs(v_norm - 0.50) * 0.7)
    r = (base_rgb[0] + (weave - 0.5) * 14.0 + soft_var * 8.0) * pleat_ao * luster
    g = (base_rgb[1] + (weave - 0.5) * 14.0 + soft_var * 7.0) * pleat_ao * luster
    b = (base_rgb[2] + (weave - 0.5) * 14.0 + soft_var * 7.0) * pleat_ao * luster

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    metal_u8 = int(np.clip(metal_base * 255.0, 0, 255))
    metal_img = Image.new("L", (W, H), metal_u8)
    md = ImageDraw.Draw(metal_img)

    if embroidery_allover:
        rows_n = 11
        cols_n = 11
        em_u8 = int(np.clip(emb_metal * 255.0, 0, 255))
        for row in range(rows_n):
            cy = int((row + 0.5) * H / rows_n)
            shift = (W // (cols_n * 2)) if (row % 2 == 1) else 0
            for col in range(cols_n):
                cx = (int((col + 0.5) * W / cols_n) + shift) % W
                draw_floral_embroidery_spray(d, md, cx, cy, scale=0.86, main_rgb=emb_rgb, hi_rgb=emb_hi_rgb, metal_val=em_u8)

    if hem_sparkle:
        rng = np.random.default_rng(seed + 99)
        em_u8 = int(np.clip(emb_metal * 255.0, 0, 255))
        # Scattered starry silver-crystal micro-beads concentrated toward lower gown hem
        for _ in range(950):
            sx = int(rng.integers(0, W))
            t_y = float(rng.random()) ** 0.45
            sy = int(H * (0.58 + 0.41 * t_y))
            sr = int(rng.choice([1, 2, 2, 3]))
            d.ellipse([sx - sr, sy - sr, sx + sr, sy + sr], fill=(*emb_hi_rgb, 238))
            md.ellipse([sx - sr, sy - sr, sx + sr, sy + sr], fill=em_u8)

    if border_rgb is not None and border_frac > 0.0:
        b_px = max(14, int(H * border_frac))
        y0 = H - b_px
        b_hi = border_hi_rgb if border_hi_rgb is not None else border_rgb
        bm_u8 = int(np.clip(border_metal * 255.0, 0, 255))
        d.rectangle([0, y0, W, H], fill=(*border_rgb, 255))
        md.rectangle([0, y0, W, H], fill=bm_u8)
        d.rectangle([0, y0 - 4, W, y0 + 3], fill=(*b_hi, 250))
        md.rectangle([0, y0 - 4, W, y0 + 3], fill=bm_u8)
        # Fine geometric/floral scalloped beadwork along border
        mid_y = (y0 + H) // 2
        for x in range(18, W, 36):
            pts = [(x, mid_y - int(b_px * 0.28)), (x + 11, mid_y), (x, mid_y + int(b_px * 0.28)), (x - 11, mid_y)]
            d.polygon(pts, outline=(*b_hi, 230), width=2)
            d.ellipse([x - 3, mid_y - 3, x + 3, mid_y + 3], fill=(*b_hi, 245))
            md.ellipse([x - 4, mid_y - 4, x + 4, mid_y + 4], fill=bm_u8)

    albedo_file = f"{key}_albedo.png"
    normal_file = f"{key}_normal.png"
    rough_file = f"{key}_rough.png"
    metal_file = f"{key}_metal.png"
    img.save(os.path.join(TMP_TEX, albedo_file))

    m512 = metal_img.resize((512, 512), Image.BILINEAR)
    m512.save(os.path.join(TMP_TEX, metal_file))
    m_arr = np.asarray(m512, dtype=np.float32) / 255.0

    h512 = np.asarray(
        Image.fromarray(np.clip(weave * 255.0, 0, 255).astype(np.uint8), mode="L").resize((512, 512), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0
    h_comb = np.clip(h512 * 0.72 + m_arr * 0.28, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    emb_blend = np.clip((m_arr - metal_base) / max(0.10, 0.85 - metal_base), 0.0, 1.0)
    rough = rough_base * (1.0 - emb_blend) + 0.18 * emb_blend + (0.5 - h512) * 0.05
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))
    return albedo_file, normal_file, rough_file, metal_file


def generate_sheer_embroidered_cape_textures(key, base_rgb=(224, 178, 180), emb_rgb=(246, 236, 234), hi_rgb=(255, 252, 250), seed=3303):
    """RGBA sheer tulle texture with opaque silver-white floral embroidery & scalloped hem border for Cape-style Saree."""
    W, H = 1024, 1024
    weave = make_crepe_weave(H, W, freq=3.2, grain=0.10, seed=seed)
    r = np.clip(base_rgb[0] + (weave - 0.5) * 12.0, 0, 255)
    g = np.clip(base_rgb[1] + (weave - 0.5) * 12.0, 0, 255)
    b = np.clip(base_rgb[2] + (weave - 0.5) * 12.0, 0, 255)

    rgb_img = Image.fromarray(np.stack([r, g, b], axis=-1).astype(np.uint8), mode="RGB")
    alpha_img = Image.new("L", (W, H), 124)  # Translucent sheer blush tulle base (~0.48 opacity)
    metal_img = Image.new("L", (W, H), 14)

    d = ImageDraw.Draw(rgb_img, "RGBA")
    ad = ImageDraw.Draw(alpha_img)
    md = ImageDraw.Draw(metal_img)

    # Rich scattered floral silver-white embroidery across the sheer capelet
    rows_n = 8
    cols_n = 9
    for row in range(rows_n):
        cy = int(H * (0.08 + row * 0.105))
        shift = (W // (cols_n * 2)) if (row % 2 == 1) else 0
        for col in range(cols_n):
            cx = (int((col + 0.5) * W / cols_n) + shift) % W
            draw_floral_embroidery_spray(d, md, cx, cy, scale=0.92, main_rgb=emb_rgb, hi_rgb=hi_rgb, metal_val=210, alpha_draw=ad)

    # Scalloped beaded embroidery trim along bottom & side edges
    for x in range(0, W, 32):
        d.ellipse([x - 18, H - 36, x + 18, H + 4], fill=(*emb_rgb, 248), outline=(*hi_rgb, 255), width=2)
        ad.ellipse([x - 18, H - 36, x + 18, H + 4], fill=252)
        md.ellipse([x - 18, H - 36, x + 18, H + 4], fill=205)

    rgba_img = rgb_img.convert("RGBA")
    rgba_img.putalpha(alpha_img)
    albedo_file = f"{key}_rgba.png"
    normal_file = f"{key}_normal.png"
    metal_file = f"{key}_metal.png"
    rgba_img.save(os.path.join(TMP_TEX, albedo_file))

    m512 = metal_img.resize((512, 512), Image.BILINEAR)
    m512.save(os.path.join(TMP_TEX, metal_file))
    m_arr = np.asarray(m512, dtype=np.float32) / 255.0
    height_to_normal_png(m_arr * 0.75 + 0.15, os.path.join(TMP_TEX, normal_file), strength=1.4)
    return albedo_file, normal_file, metal_file


def generate_metallic_trim_textures(key, base_rgb, hi_rgb, seed=3900):
    W, H = 512, 512
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    weave = make_crepe_weave(H, W, freq=2.2, grain=0.14, seed=seed)
    diamond = np.abs(np.sin((xx + yy) * 0.16)) * np.abs(np.sin((xx - yy) * 0.16))
    pat = weave * 0.36 + diamond * 0.64
    r = base_rgb[0] * 0.78 + pat * (hi_rgb[0] - base_rgb[0] * 0.60)
    g = base_rgb[1] * 0.78 + pat * (hi_rgb[1] - base_rgb[1] * 0.60)
    b = base_rgb[2] * 0.78 + pat * (hi_rgb[2] - base_rgb[2] * 0.60)
    albedo_file = f"{key}_albedo.png"
    normal_file = f"{key}_normal.png"
    Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB").save(
        os.path.join(TMP_TEX, albedo_file)
    )
    height_to_normal_png(pat, os.path.join(TMP_TEX, normal_file), strength=1.7)
    return albedo_file, normal_file


# ============================================================
# GENERATE ALL 6 DISTINCT BATCH 03 PBR TEXTURE SETS
# ============================================================
# 01. Pre-Stitched Saree (Dusty mauve crepe + champagne-silver beaded blouse & belt)
TEX_01_DRAPE = generate_fabric_set(
    "contemp01_mauve_drape", base_rgb=(176, 138, 150), rough_base=0.40, metal_base=0.04,
    pleat_freq=26, pleat_amp=0.045, normal_strength=0.95, seed=3101,
)
TEX_01_BLOUSE = generate_fabric_set(
    "contemp01_mauve_blouse", base_rgb=(170, 134, 146), rough_base=0.34, metal_base=0.12,
    embroidery_allover=True, emb_rgb=(234, 220, 214), emb_hi_rgb=(254, 248, 242), emb_metal=0.82,
    normal_strength=1.35, seed=3102,
)
TEX_01_BELT = generate_metallic_trim_textures("contemp01_belt", (214, 198, 194), (252, 246, 244), seed=3103)

# 02. Ruffle-Layered Saree (Powder/slate blue georgette/organza + satin V-neck blouse)
TEX_02_RUFFLE = generate_fabric_set(
    "contemp02_blue_ruffle", base_rgb=(134, 158, 184), rough_base=0.34, metal_base=0.03,
    border_rgb=(164, 186, 212), border_hi_rgb=(208, 224, 242), border_frac=0.045, border_metal=0.22,
    normal_strength=0.85, seed=3201,
)
TEX_02_LINING = generate_fabric_set(
    "contemp02_blue_lining", base_rgb=(122, 148, 176), rough_base=0.30, metal_base=0.05,
    normal_strength=0.75, seed=3202,
)

# 03. Cape-Style Saree (Blush pink chiffon + embroidered bodice + sheer floral embroidered capelet)
TEX_03_DRAPE = generate_fabric_set(
    "contemp03_blush_drape", base_rgb=(218, 168, 170), rough_base=0.38, metal_base=0.03,
    pleat_freq=24, pleat_amp=0.04,
    border_rgb=(234, 214, 214), border_hi_rgb=(254, 248, 248), border_frac=0.058, border_metal=0.68,
    normal_strength=0.92, seed=3301,
)
TEX_03_BLOUSE = generate_fabric_set(
    "contemp03_blush_blouse", base_rgb=(214, 162, 166), rough_base=0.34, metal_base=0.10,
    embroidery_allover=True, emb_rgb=(242, 232, 232), emb_hi_rgb=(255, 252, 252), emb_metal=0.78,
    normal_strength=1.32, seed=3302,
)
TEX_03_CAPE = generate_sheer_embroidered_cape_textures("contemp03_cape", seed=3303)
TEX_03_TRIM = generate_metallic_trim_textures("contemp03_trim", (236, 220, 220), (255, 250, 250), seed=3304)

# 04. Dhoti-Draped Saree (Ivory/cream crepe silk + antique gold zari border + embroidered high-collar blouse)
TEX_04_DRAPE = generate_fabric_set(
    "contemp04_ivory_drape", base_rgb=(236, 228, 210), rough_base=0.36, metal_base=0.03,
    pleat_freq=18, pleat_amp=0.035,
    border_rgb=(208, 166, 62), border_hi_rgb=(248, 220, 128), border_frac=0.062, border_metal=0.88,
    normal_strength=0.92, seed=3401,
)
TEX_04_BLOUSE = generate_fabric_set(
    "contemp04_ivory_blouse", base_rgb=(232, 222, 202), rough_base=0.34, metal_base=0.12,
    embroidery_allover=True, emb_rgb=(212, 174, 78), emb_hi_rgb=(250, 228, 148), emb_metal=0.86,
    normal_strength=1.32, seed=3402,
)
TEX_04_GOLD = generate_metallic_trim_textures("contemp04_gold", (208, 166, 56), (250, 224, 128), seed=3403)

# 05. Pant-Style Saree (Deep maroon/wine crepe + tailored trousers + tonal embroidered blouse + gold buckle)
TEX_05_DRAPE = generate_fabric_set(
    "contemp05_wine_drape", base_rgb=(98, 22, 36), rough_base=0.40, metal_base=0.04,
    pleat_freq=22, pleat_amp=0.048, normal_strength=0.96, seed=3501,
)
TEX_05_PANT = generate_fabric_set(
    "contemp05_wine_pant", base_rgb=(88, 18, 32), rough_base=0.44, metal_base=0.03,
    normal_strength=0.88, seed=3502,
)
TEX_05_BLOUSE = generate_fabric_set(
    "contemp05_wine_blouse", base_rgb=(92, 20, 34), rough_base=0.34, metal_base=0.10,
    embroidery_allover=True, emb_rgb=(172, 122, 92), emb_hi_rgb=(232, 192, 132), emb_metal=0.72,
    normal_strength=1.28, seed=3503,
)

# 06. Gown-Style Saree (Midnight navy blue + silver/crystal embellished bodice + starry pleated gown skirt + sheer pallu)
TEX_06_GOWN = generate_fabric_set(
    "contemp06_navy_gown", base_rgb=(24, 40, 74), rough_base=0.36, metal_base=0.05,
    pleat_freq=38, pleat_amp=0.06, hem_sparkle=True,
    emb_rgb=(198, 212, 236), emb_hi_rgb=(242, 248, 255), emb_metal=0.88,
    normal_strength=1.05, seed=3601,
)
TEX_06_BODICE = generate_fabric_set(
    "contemp06_navy_bodice", base_rgb=(22, 36, 68), rough_base=0.30, metal_base=0.16,
    embroidery_allover=True, emb_rgb=(194, 208, 232), emb_hi_rgb=(246, 250, 255), emb_metal=0.90,
    normal_strength=1.38, seed=3602,
)
TEX_06_SILVER = generate_metallic_trim_textures("contemp06_silver", (184, 198, 224), (245, 250, 255), seed=3603)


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
    roughness=0.38,
    metallic=0.04,
    sheen=0.55,
    alpha=1.0,
    tex_file=None,
    normal_file=None,
    rough_file=None,
    metal_file=None,
    use_tex_alpha=False,
    uv_scale=(1.0, 1.0),
    normal_strength=0.55,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = False
    if alpha < 0.99 or use_tex_alpha:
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
        nt.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])
        if use_tex_alpha and "Alpha" in bsdf.inputs:
            nt.links.new(tn.outputs["Alpha"], bsdf.inputs["Alpha"])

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


# Materials for all 6 Contemporary & Designer Sarees
MAT_01_DRAPE = make_cloth_mat(
    "Mat_Contemp01_Mauve_Drape", roughness=0.40, metallic=0.04, sheen=0.58,
    tex_file=TEX_01_DRAPE[0], normal_file=TEX_01_DRAPE[1], rough_file=TEX_01_DRAPE[2], metal_file=TEX_01_DRAPE[3],
)
MAT_01_BLOUSE = make_cloth_mat(
    "Mat_Contemp01_Mauve_Blouse", roughness=0.34, metallic=0.12, sheen=0.52,
    tex_file=TEX_01_BLOUSE[0], normal_file=TEX_01_BLOUSE[1], rough_file=TEX_01_BLOUSE[2], metal_file=TEX_01_BLOUSE[3],
    uv_scale=(1.4, 1.4), normal_strength=0.65,
)
MAT_01_BELT = make_cloth_mat(
    "Mat_Contemp01_Mauve_Belt", (0.86, 0.80, 0.78), roughness=0.22, metallic=0.82, sheen=0.30,
    tex_file=TEX_01_BELT[0], normal_file=TEX_01_BELT[1], uv_scale=(4.0, 1.2), normal_strength=0.68,
)

MAT_02_LINING = make_cloth_mat(
    "Mat_Contemp02_Blue_Lining", roughness=0.32, metallic=0.05, sheen=0.68,
    tex_file=TEX_02_LINING[0], normal_file=TEX_02_LINING[1], rough_file=TEX_02_LINING[2], metal_file=TEX_02_LINING[3],
)
MAT_02_RUFFLE = make_cloth_mat(
    "Mat_Contemp02_Blue_Ruffle", roughness=0.34, metallic=0.04, sheen=0.74, alpha=0.86,
    tex_file=TEX_02_RUFFLE[0], normal_file=TEX_02_RUFFLE[1], rough_file=TEX_02_RUFFLE[2], metal_file=TEX_02_RUFFLE[3],
    normal_strength=0.48,
)

MAT_03_DRAPE = make_cloth_mat(
    "Mat_Contemp03_Blush_Drape", roughness=0.38, metallic=0.04, sheen=0.62,
    tex_file=TEX_03_DRAPE[0], normal_file=TEX_03_DRAPE[1], rough_file=TEX_03_DRAPE[2], metal_file=TEX_03_DRAPE[3],
)
MAT_03_BLOUSE = make_cloth_mat(
    "Mat_Contemp03_Blush_Blouse", roughness=0.34, metallic=0.10, sheen=0.58,
    tex_file=TEX_03_BLOUSE[0], normal_file=TEX_03_BLOUSE[1], rough_file=TEX_03_BLOUSE[2], metal_file=TEX_03_BLOUSE[3],
    uv_scale=(1.4, 1.4), normal_strength=0.62,
)
MAT_03_CAPE = make_cloth_mat(
    "Mat_Contemp03_Blush_CapeSheer", roughness=0.36, metallic=0.10, sheen=0.68, alpha=0.72,
    tex_file=TEX_03_CAPE[0], normal_file=TEX_03_CAPE[1], metal_file=TEX_03_CAPE[2],
    use_tex_alpha=True, uv_scale=(1.2, 1.2), normal_strength=0.55,
)
MAT_03_TRIM = make_cloth_mat(
    "Mat_Contemp03_Blush_Trim", (0.94, 0.88, 0.88), roughness=0.24, metallic=0.74, sheen=0.38,
    tex_file=TEX_03_TRIM[0], normal_file=TEX_03_TRIM[1], uv_scale=(3.2, 1.0), normal_strength=0.62,
)

MAT_04_DRAPE = make_cloth_mat(
    "Mat_Contemp04_Ivory_Drape", roughness=0.36, metallic=0.03, sheen=0.64,
    tex_file=TEX_04_DRAPE[0], normal_file=TEX_04_DRAPE[1], rough_file=TEX_04_DRAPE[2], metal_file=TEX_04_DRAPE[3],
)
MAT_04_BLOUSE = make_cloth_mat(
    "Mat_Contemp04_Ivory_Blouse", roughness=0.34, metallic=0.12, sheen=0.56,
    tex_file=TEX_04_BLOUSE[0], normal_file=TEX_04_BLOUSE[1], rough_file=TEX_04_BLOUSE[2], metal_file=TEX_04_BLOUSE[3],
    uv_scale=(1.4, 1.4), normal_strength=0.66,
)
MAT_04_GOLD = make_cloth_mat(
    "Mat_Contemp04_Ivory_GoldTrim", (0.86, 0.68, 0.22), roughness=0.18, metallic=0.92, sheen=0.28,
    tex_file=TEX_04_GOLD[0], normal_file=TEX_04_GOLD[1], uv_scale=(3.4, 1.2), normal_strength=0.65,
)

MAT_05_DRAPE = make_cloth_mat(
    "Mat_Contemp05_Wine_Drape", roughness=0.40, metallic=0.04, sheen=0.58,
    tex_file=TEX_05_DRAPE[0], normal_file=TEX_05_DRAPE[1], rough_file=TEX_05_DRAPE[2], metal_file=TEX_05_DRAPE[3],
)
MAT_05_PANT = make_cloth_mat(
    "Mat_Contemp05_Wine_Pant", roughness=0.44, metallic=0.03, sheen=0.48,
    tex_file=TEX_05_PANT[0], normal_file=TEX_05_PANT[1], rough_file=TEX_05_PANT[2], metal_file=TEX_05_PANT[3],
)
MAT_05_BLOUSE = make_cloth_mat(
    "Mat_Contemp05_Wine_Blouse", roughness=0.34, metallic=0.10, sheen=0.55,
    tex_file=TEX_05_BLOUSE[0], normal_file=TEX_05_BLOUSE[1], rough_file=TEX_05_BLOUSE[2], metal_file=TEX_05_BLOUSE[3],
    uv_scale=(1.4, 1.4), normal_strength=0.62,
)

MAT_06_GOWN = make_cloth_mat(
    "Mat_Contemp06_Navy_Gown", roughness=0.36, metallic=0.06, sheen=0.66,
    tex_file=TEX_06_GOWN[0], normal_file=TEX_06_GOWN[1], rough_file=TEX_06_GOWN[2], metal_file=TEX_06_GOWN[3],
    normal_strength=0.58,
)
MAT_06_BODICE = make_cloth_mat(
    "Mat_Contemp06_Navy_Bodice", roughness=0.30, metallic=0.18, sheen=0.62,
    tex_file=TEX_06_BODICE[0], normal_file=TEX_06_BODICE[1], rough_file=TEX_06_BODICE[2], metal_file=TEX_06_BODICE[3],
    uv_scale=(1.5, 1.5), normal_strength=0.72,
)
MAT_06_PALLU_SHEER = make_cloth_mat(
    "Mat_Contemp06_Navy_SheerPallu", (0.10, 0.17, 0.32), roughness=0.34, metallic=0.05, sheen=0.74, alpha=0.68,
    normal_file=TEX_06_GOWN[1], uv_scale=(1.5, 2.0), normal_strength=0.42,
)
MAT_06_SILVER = make_cloth_mat(
    "Mat_Contemp06_Navy_SilverTrim", (0.78, 0.84, 0.94), roughness=0.18, metallic=0.92, sheen=0.34,
    tex_file=TEX_06_SILVER[0], normal_file=TEX_06_SILVER[1], uv_scale=(3.6, 1.2), normal_strength=0.70,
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
# 2. GEOMETRY PRIMITIVES & SKINNING WEIGHT HELPERS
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


def create_draped_ribbon(
    name,
    ctrl_pts,
    mat,
    across=17,
    thickness=0.0024,
    pleat_amp=0.0046,
    pleat_count=5,
    ruffle_edge_amp=0.0,
    ruffle_freq=16.0,
    steps_per_seg=3,
    subdiv=1,
):
    """Draped 3D fabric ribbon/pallu/flounce with optional fluted ruffle edge waves."""
    spine_pts = resample_spine(ctrl_pts, steps_per_seg=steps_per_seg)
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    n_pts = len(spine_pts)
    rings = []
    u_coords = [k / (across - 1) for k in range(across)] + [k / (across - 1) for k in range(across - 2, 0, -1)]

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
        tail_relax = 1.0 + 0.48 * smoothstep(0.55, 1.0, v_frac)

        ring = []
        for pass_i, sign_t in ((0, 0.5), (1, -0.5)):
            ks = range(across) if pass_i == 0 else range(across - 2, 0, -1)
            for k in ks:
                s = -1.0 + 2.0 * k / (across - 1)
                cup = -(s * s) * cup_depth
                ph = s * math.pi * pleat_count
                fold = (math.sin(ph) + 0.30 * math.sin(2.0 * ph)) * pleat_amp * tail_relax * (1.0 - 0.20 * s * s)
                if ruffle_edge_amp > 0.0:
                    edge_w = abs(s) ** 1.65
                    fold += math.sin(v_frac * math.pi * ruffle_freq + s * 2.2) * ruffle_edge_amp * edge_w
                pos = p + side * (s * hw) + out_n * (cup + fold + thickness * sign_t)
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
            f.loops[0][uv_layer].uv = (u_coords[i], v0)
            f.loops[1][uv_layer].uv = (u_coords[ni], v0)
            f.loops[2][uv_layer].uv = (u_coords[ni], v1)
            f.loops[3][uv_layer].uv = (u_coords[i], v1)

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


def create_surface_sheet(name, grid_pts, mat, u_range=(0.0, 1.0), v_range=(0.0, 1.0), subdiv=1):
    """Open 2D curved fabric panel (for ruffle tiers, cape wing-sleeves, dhoti tulip drapes, split-front panels)."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rows = len(grid_pts)
    cols = len(grid_pts[0])
    v_grid = [[bm.verts.new(Vector(p)) for p in row] for row in grid_pts]

    for r in range(rows - 1):
        v0 = v_range[0] + (v_range[1] - v_range[0]) * (r / max(1, rows - 1))
        v1 = v_range[0] + (v_range[1] - v_range[0]) * ((r + 1) / max(1, rows - 1))
        for c in range(cols - 1):
            u0 = u_range[0] + (u_range[1] - u_range[0]) * (c / max(1, cols - 1))
            u1 = u_range[0] + (u_range[1] - u_range[0]) * ((c + 1) / max(1, cols - 1))
            f = bm.faces.new((v_grid[r][c], v_grid[r][c + 1], v_grid[r + 1][c + 1], v_grid[r + 1][c]))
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


def create_front_pleat_panel(name, skirt_sec, mat, n_pleats=6, pleat_depth=0.016, subdiv=1):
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
        half_w = 0.056 + 0.068 * (t_down ** 0.85)
        depth_here = pleat_depth * (0.28 + 0.72 * (t_down ** 0.72))
        ring = []
        for k in range(across):
            s = -1.0 + 2.0 * k / (across - 1)
            x = cx + 0.008 + s * half_w
            nx_ratio = max(-0.92, min(0.92, x / max(0.05, rx)))
            sa = -math.sqrt(max(0.05, 1.0 - nx_ratio * nx_ratio))
            ca = nx_ratio
            base_y = cy + ry * sa - front_b * ((-sa) ** 1.6) * (0.68 + 0.32 * (1.0 - ca * ca))
            ph = (k / float(across - 1)) * n_pleats * math.pi * 2.0
            knife = math.sin(ph) + 0.42 * math.sin(2.0 * ph) + 0.14 * math.sin(3.0 * ph)
            edge_fade = smoothstep(1.0, 0.86, abs(s))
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
            u0 = 0.40 + 0.20 * (k / float(across - 1))
            u1 = 0.40 + 0.20 * ((k + 1) / float(across - 1))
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


def create_oval_buckle(name, center, rx, ry, rz, mat):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=8, radius=1.0)
    cx, cy, cz = center
    for v in bm.verts:
        v.co = Vector((cx + v.co.x * rx, cy + v.co.y * ry, cz + v.co.z * rz))
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        f.smooth = True
        for loop in f.loops:
            loop[uv_layer].uv = (0.5, 0.5)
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
        t = smoothstep(1.345, 1.428, z)
        return {"Chest": 1.0 - t, "Neck": t}


def dress_skirt_weights(co, phys_scale=0.44):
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
    phys_t = smoothstep(0.88, 0.22, z) * phys_scale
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
        shin_t = smoothstep(0.46, 0.16, z)
        rem = 1.0 - phys_t
        thigh_w = rem * 0.92 * (1.0 - 0.54 * shin_t)
        shin_w = rem * 0.92 * (0.54 * shin_t)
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


def trouser_leg_weights(side):
    """Crisp anatomical trouser leg weights — zero skirt-bone distortion."""
    thigh = f"Thigh_{side}"
    shin = f"Shin_{side}"
    def _fn(co):
        z = co.z
        if z >= 0.88:
            return torso_weights(co)
        elif z > 0.78:
            t = smoothstep(0.88, 0.78, z)
            return {"Hips": 1.0 - t, thigh: t}
        elif z > 0.50:
            return {thigh: 1.0}
        elif z > 0.40:
            t = smoothstep(0.50, 0.40, z)
            return {thigh: 1.0 - t, shin: t}
        else:
            return {shin: 1.0}
    return _fn


def dhoti_leg_weights(side):
    """Per-leg dhoti fold weights: tracks Thigh/Shin cleanly with gentle outer Skirt secondary sway."""
    thigh = f"Thigh_{side}"
    shin = f"Shin_{side}"
    skirt_side = f"Skirt_{side}"
    def _fn(co):
        z = co.z
        if z >= 0.90:
            return torso_weights(co)
        phys_t = smoothstep(0.86, 0.35, z) * smoothstep(0.14, 0.32, z) * 0.22
        rem = 1.0 - phys_t
        if z > 0.78:
            t = smoothstep(0.90, 0.78, z)
            return {"Hips": rem * (1.0 - t), thigh: rem * t, skirt_side: phys_t}
        elif z > 0.48:
            return {thigh: rem, skirt_side: phys_t}
        elif z > 0.36:
            t = smoothstep(0.48, 0.36, z)
            return {thigh: rem * (1.0 - t), shin: rem * t, skirt_side: phys_t}
        else:
            return {shin: rem, skirt_side: phys_t}
    return _fn


def pallu_weights(co):
    if co.y > 0.068 and co.z < 1.27:
        t = smoothstep(1.27, 0.85, co.z)
        return {"Chest": 1.0 - t * 0.86, "Pallu_Trail": t * 0.86}
    return torso_weights(co)


def cape_wing_weights(side):
    """Independent sheer cape wing-sleeve weights: anchored to Shoulder/UpperArm with trailing Pallu/Skirt sway."""
    sh = f"Shoulder_{side}"
    ua = f"UpperArm_{side}"
    sk = f"Skirt_{side}"
    def _fn(co):
        z = co.z
        t_drop = smoothstep(1.32, 0.56, z)
        sway_w = t_drop * 0.52
        arm_w = (1.0 - sway_w) * smoothstep(0.08, 0.16, abs(co.x)) * 0.65
        chest_w = max(0.0, 1.0 - sway_w - arm_w)
        return {"Chest": chest_w * 0.70, sh: chest_w * 0.30, ua: arm_w, "Pallu_Trail": sway_w * 0.55, sk: sway_w * 0.45}
    return _fn


def build_sleeveless_blouse(name, mat, hem_z=1.084, front_dip=0.098, back_dip=0.122, high_collar=False, v_back=False):
    """Tailored sleeveless designer blouse/bodice matched to Sishna's exact torso & bust."""
    def sculpt_blouse(x, y, z, ca, sa):
        if sa < -0.08:
            for sx in (1.0, -1.0):
                dx = (x - sx * 0.064) / 0.067
                dz = (z - 1.195) / 0.070
                d2 = dx * dx + dz * dz
                if d2 < 1.0:
                    y -= ((1.0 - d2) ** 1.85) * 0.041
        if z > 1.268:
            t_top = smoothstep(1.268, 1.352, z)
            if sa > 0.20 and abs(x) < 0.098:
                w_b = smoothstep(0.098, 0.010, abs(x)) * smoothstep(0.20, 0.70, sa)
                if v_back:
                    w_b = (1.0 - min(1.0, abs(x) / 0.095)) * smoothstep(0.20, 0.70, sa)
                z -= back_dip * w_b * t_top
            elif not high_collar and sa < -0.20 and abs(x) < 0.092:
                w_f = smoothstep(0.092, 0.010, abs(x)) * smoothstep(-0.20, -0.70, sa)
                z -= front_dip * w_f * t_top
        return (x, y, z)

    sec = [
        (hem_z,         0.0, -0.005, 0.128, 0.089, 0.003, 0.008),
        (hem_z + 0.046, 0.0, -0.005, 0.138, 0.097, 0.004, 0.011),
        (1.195,         0.0, -0.007, 0.150, 0.104, 0.004, 0.014),
        (1.268,         0.0, -0.004, 0.149, 0.094, 0.004, 0.010),
        (1.324,         0.0, -0.001, 0.135, 0.078, 0.003, 0.005),
        (1.350,         0.0,  0.001, 0.114, 0.066, 0.003, 0.003),
    ]
    if high_collar:
        sec.append((1.384, 0.0, 0.003, 0.068, 0.059, 0.002, 0.002))
        sec.append((1.404, 0.0, 0.004, 0.062, 0.056, 0.002, 0.002))

    obj = create_loft_mesh(f"{name}_blouse", sec, mat, segs=56, subdiv=1, sculpt_fn=sculpt_blouse)
    assign_weights(obj, torso_weights)
    return obj


def build_waist_belt(name, mat, z_center=1.000, half_h=0.015, buckle_mat=None, buckle_x=0.0):
    belt_parts = []
    belt = create_loft_mesh(
        f"{name}_belt",
        [
            (z_center - half_h, 0.0, -0.004, 0.136, 0.094, 0.007, 0.011),
            (z_center,          0.0, -0.004, 0.139, 0.096, 0.008, 0.013),
            (z_center + half_h, 0.0, -0.004, 0.135, 0.093, 0.007, 0.011),
        ],
        mat, segs=60, subdiv=1,
    )
    assign_weights(belt, torso_weights)
    belt_parts.append(belt)
    if buckle_mat is not None:
        # Place oval metallic buckle cleanly flush on the front of the belt
        by = -0.109 * math.sqrt(max(0.2, 1.0 - (buckle_x / 0.14) ** 2)) - 0.002
        buckle = create_oval_buckle(f"{name}_buckle", (buckle_x, by, z_center), 0.018, 0.006, 0.014, buckle_mat)
        assign_weights(buckle, torso_weights)
        belt_parts.append(buckle)
    return belt_parts


def build_standard_skirt_sections(sf=1.0, z_min=0.045, z_top=1.008):
    return [
        (z_min, 0.0,  0.003, 0.220 * sf, 0.165 * sf, 0.022, 0.022),
        (0.115, 0.0,  0.003, 0.212 * sf, 0.158 * sf, 0.021, 0.021),
        (0.195, 0.0,  0.003, 0.204 * sf, 0.151 * sf, 0.020, 0.020),
        (0.280, 0.0,  0.004, 0.194 * sf, 0.143 * sf, 0.019, 0.019),
        (0.370, 0.0,  0.004, 0.185 * sf, 0.136 * sf, 0.018, 0.018),
        (0.460, 0.0,  0.004, 0.178 * sf, 0.130 * sf, 0.018, 0.016),
        (0.550, 0.0,  0.005, 0.173,      0.124,      0.018, 0.015),
        (0.640, 0.0,  0.005, 0.171,      0.120,      0.020, 0.013),
        (0.730, 0.0,  0.005, 0.174,      0.118,      0.025, 0.011),
        (0.820, 0.0,  0.005, 0.176,      0.117,      0.030, 0.010),
        (0.885, 0.0,  0.004, 0.171,      0.114,      0.029, 0.009),
        (0.935, 0.0,  0.002, 0.154,      0.103,      0.019, 0.008),
        (0.975, 0.0, -0.001, 0.136,      0.092,      0.010, 0.007),
        (z_top, 0.0, -0.004, 0.124,      0.085,      0.004, 0.006),
    ]


# ============================================================
# 3. BUILD ALL 6 DISTINCT BATCH 03 CONTEMPORARY & DESIGNER SAREES
# ============================================================

# ------------------------------------------------------------
# DESIGN 01: PRE-STITCHED SAREE (Dusty Mauve, Embroidered Blouse, Waist Belt, Structured Pleats & Cascade)
# ------------------------------------------------------------
def build_design_01_prestitched():
    name = "saree_contemp_01_prestitched"
    parts = []
    parts.append(build_sleeveless_blouse(name, MAT_01_BLOUSE, hem_z=1.062, front_dip=0.106, back_dip=0.118))
    parts.extend(build_waist_belt(name, MAT_01_BELT, z_center=1.000, half_h=0.016))

    skirt_sec = build_standard_skirt_sections(sf=0.98)
    def sculpt_pre(x, y, z, ca, sa):
        t_hem = smoothstep(0.66, 0.045, z)
        ang = math.atan2(y, x)
        # Diagonal cowl gathers across hips/back + clean vertical pleats below knee
        cowl = math.sin(z * 16.0 - x * 6.0) * 0.0048 * smoothstep(0.55, 0.88, z) * smoothstep(1.00, 0.90, z)
        flutes = math.sin(ang * 10.0) * 0.0075 * (t_hem ** 1.2)
        s = 1.0 + cowl + flutes
        return (x * s, y * s, z)

    skirt = create_loft_mesh(f"{name}_skirt", skirt_sec, MAT_01_DRAPE, segs=80, subdiv=1, sculpt_fn=sculpt_pre)
    assign_weights(skirt, lambda co: dress_skirt_weights(co, 0.34))
    parts.append(skirt)

    # Structured pre-stitched vertical front pleats
    pleats = create_front_pleat_panel(f"{name}_pleats", skirt_sec, MAT_01_DRAPE, n_pleats=6, pleat_depth=0.018, subdiv=1)
    assign_weights(pleats, lambda co: dress_skirt_weights(co, 0.32))
    parts.append(pleats)

    # Signature cascading ruffled diagonal drape flap across front-left thigh (matching front & side views!)
    cascade_ctrl = [
        ((-0.092, -0.108, 0.960), 0.036, (-0.52, -0.85, 0.05), 0.006),
        ((-0.024, -0.132, 0.840), 0.048, (-0.18, -0.98, 0.02), 0.008),
        (( 0.052, -0.138, 0.700), 0.054, ( 0.26, -0.96, 0.00), 0.010),
        (( 0.118, -0.120, 0.560), 0.056, ( 0.58, -0.81, 0.00), 0.010),
        (( 0.158, -0.088, 0.420), 0.052, ( 0.80, -0.60, 0.00), 0.008),
    ]
    cascade = create_draped_ribbon(
        f"{name}_cascade", cascade_ctrl, MAT_01_DRAPE, across=13, thickness=0.0022,
        pleat_amp=0.003, pleat_count=3, ruffle_edge_amp=0.011, ruffle_freq=14.0, subdiv=1,
    )
    assign_weights(cascade, lambda co: dress_skirt_weights(co, 0.44))
    parts.append(cascade)

    # Neatly pleated mauve pallu tucked under belt -> left shoulder -> ruffled back cascade
    pallu_ctrl = [
        ((-0.126, -0.045, 0.990), 0.058, (-0.80, -0.58, 0.00), 0.010),
        ((-0.082, -0.098, 1.062), 0.072, (-0.45, -0.88, 0.02), 0.012),
        ((-0.016, -0.144, 1.150), 0.082, (-0.10, -0.99, 0.06), 0.014),
        (( 0.046, -0.150, 1.235), 0.078, ( 0.20, -0.96, 0.15), 0.013),
        (( 0.088, -0.094, 1.318), 0.066, ( 0.40, -0.65, 0.64), 0.011),
        (( 0.098,  0.004, 1.356), 0.062, ( 0.26,  0.06, 0.96), 0.009),
        (( 0.104,  0.092, 1.268), 0.074, ( 0.28,  0.94, 0.18), 0.011),
        (( 0.106,  0.122, 1.050), 0.088, ( 0.26,  0.96, 0.00), 0.012),
        (( 0.104,  0.144, 0.780), 0.098, ( 0.22,  0.97, 0.00), 0.013),
        (( 0.098,  0.168, 0.440), 0.106, ( 0.18,  0.98, -0.03), 0.014),
    ]
    pallu = create_draped_ribbon(
        f"{name}_pallu", pallu_ctrl, MAT_01_DRAPE, across=17, thickness=0.0024,
        pleat_amp=0.0045, pleat_count=5, ruffle_edge_amp=0.0085, ruffle_freq=16.0, subdiv=1,
    )
    assign_weights(pallu, pallu_weights)
    parts.append(pallu)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 02: RUFFLE-LAYERED SAREE (Powder Blue, Multi-Tiered Individual Ruffle Flounces + Shoulder Wing)
# ------------------------------------------------------------
def build_design_02_ruffle():
    name = "saree_contemp_02_ruffle"
    parts = []
    parts.append(build_sleeveless_blouse(name, MAT_02_LINING, hem_z=1.084, front_dip=0.112, back_dip=0.126))

    # Fitted under-skirt lining so translucent organza ruffles have rich depth & zero skin exposure
    lining_sec = build_standard_skirt_sections(sf=0.94, z_min=0.075)
    lining = create_loft_mesh(f"{name}_lining", lining_sec, MAT_02_LINING, segs=64, subdiv=1)
    assign_weights(lining, lambda co: dress_skirt_weights(co, 0.36))
    parts.append(lining)

    # 3 Distinct Horizontal Multi-Tiered Hem Ruffle Flounces (separate layered 3D fluted ribbons!)
    hem_tiers = [
        ("tier_low",  0.048, 0.215, 0.210, 0.156, 0.056, 15, 0.026),
        ("tier_mid",  0.195, 0.365, 0.196, 0.146, 0.052, 14, 0.024),
        ("tier_high", 0.345, 0.515, 0.186, 0.138, 0.048, 13, 0.022),
    ]
    for tname, z_bot, z_top, rx_top, ry_top, flare_add, n_waves, wave_amp in hem_tiers:
        segs = 88
        n_rows = 7
        grid = []
        for r in range(n_rows):
            v = r / (n_rows - 1)  # 0 = top attachment seam, 1 = outer fluttering ruffle hem
            z_base = z_top * (1.0 - v) + z_bot * v
            rx = rx_top + flare_add * (v ** 1.15)
            ry = ry_top + flare_add * 0.85 * (v ** 1.15)
            row = []
            for i in range(segs + 1):
                ang = math.pi * 0.5 + 2.0 * math.pi * i / segs
                ca, sa = math.cos(ang), math.sin(ang)
                w_disp = math.sin(ang * n_waves + v * 1.4) * wave_amp * (v ** 1.25)
                z_w = math.cos(ang * n_waves) * 0.012 * (v ** 1.3)
                back_b = 0.022 * (max(0.0, sa) ** 1.4)
                front_b = 0.018 * (max(0.0, -sa) ** 1.5)
                x = (rx + w_disp) * ca
                y = 0.004 + (ry + w_disp) * sa + back_b - front_b
                row.append((x, y, z_base + z_w))
            grid.append(row)
        tier_obj = create_surface_sheet(f"{name}_{tname}", grid, MAT_02_RUFFLE, subdiv=1)
        assign_weights(tier_obj, lambda co: dress_skirt_weights(co, 0.54))
        parts.append(tier_obj)

    # 2 Sweeping Diagonal Cascading Ruffle Flounces across Front Thighs & Back Hips!
    for d_idx, z_shift in enumerate((0.0, -0.17)):
        diag_ctrl = []
        for k in range(11):
            u = k / 10.0
            ang = math.radians(-130.0 + u * 235.0)
            z_d = 0.94 + z_shift - u * 0.50
            rx_d = 0.168 + 0.036 * u
            ry_d = 0.122 + 0.032 * u
            ca, sa = math.cos(ang), math.sin(ang)
            px = rx_d * ca
            py = ry_d * sa + 0.022 * (max(0.0, sa) ** 1.4) - 0.016 * (max(0.0, -sa) ** 1.5)
            nh = (ca, sa, -0.18)
            diag_ctrl.append(((px, py, z_d), 0.068 + 0.018 * u, nh, 0.008))
        d_ruff = create_draped_ribbon(
            f"{name}_diag_ruffle_{d_idx}", diag_ctrl, MAT_02_RUFFLE, across=13, thickness=0.0018,
            pleat_amp=0.003, pleat_count=2, ruffle_edge_amp=0.018, ruffle_freq=20.0, subdiv=1,
        )
        assign_weights(d_ruff, lambda co: dress_skirt_weights(co, 0.52))
        parts.append(d_ruff)

    # Dramatic Multi-Ruffled Shoulder Pallu + Fluttering Left Shoulder Wing Flounce!
    pallu_ctrl = [
        ((-0.140, -0.035, 0.945), 0.088, (-0.80, -0.58, 0.00), 0.012),
        ((-0.092, -0.100, 1.035), 0.106, (-0.48, -0.87, 0.02), 0.014),
        ((-0.018, -0.148, 1.135), 0.116, (-0.12, -0.99, 0.06), 0.016),
        (( 0.052, -0.156, 1.228), 0.114, ( 0.22, -0.96, 0.15), 0.015),
        (( 0.104, -0.096, 1.320), 0.108, ( 0.48, -0.62, 0.62), 0.013),
        (( 0.116,  0.005, 1.360), 0.102, ( 0.36,  0.06, 0.93), 0.011),
        (( 0.114,  0.098, 1.265), 0.124, ( 0.32,  0.93, 0.18), 0.013),
        (( 0.108,  0.132, 1.030), 0.144, ( 0.26,  0.96, 0.00), 0.015),
        (( 0.102,  0.158, 0.740), 0.158, ( 0.20,  0.98, 0.00), 0.016),
        (( 0.094,  0.182, 0.390), 0.168, ( 0.16,  0.98, -0.04), 0.016),
    ]
    pallu = create_draped_ribbon(
        f"{name}_pallu", pallu_ctrl, MAT_02_RUFFLE, across=19, thickness=0.0020,
        pleat_amp=0.005, pleat_count=4, ruffle_edge_amp=0.022, ruffle_freq=22.0, subdiv=1,
    )
    assign_weights(pallu, pallu_weights)
    parts.append(pallu)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 03: CAPE-STYLE SAREE (Blush Pink, Embroidered Bodice, Sleek Saree + Separate Sheer Floral Capelet)
# ------------------------------------------------------------
def build_design_03_cape():
    name = "saree_contemp_03_cape"
    parts = []
    parts.append(build_sleeveless_blouse(name, MAT_03_BLOUSE, hem_z=1.076, front_dip=0.094, back_dip=0.128))

    # Sleek fluid blush-pink saree skirt + front pleats
    skirt_sec = build_standard_skirt_sections(sf=0.99)
    skirt = create_loft_mesh(f"{name}_skirt", skirt_sec, MAT_03_DRAPE, segs=80, subdiv=1)
    assign_weights(skirt, lambda co: dress_skirt_weights(co, 0.42))
    parts.append(skirt)

    pleats = create_front_pleat_panel(f"{name}_pleats", skirt_sec, MAT_03_DRAPE, n_pleats=5, pleat_depth=0.014, subdiv=1)
    assign_weights(pleats, lambda co: dress_skirt_weights(co, 0.40))
    parts.append(pleats)

    # Draped blush saree diagonal front pallu with delicate silver-white embroidered edge trim
    pallu_ctrl = [
        ((-0.136, -0.032, 0.960), 0.072, (-0.82, -0.56, 0.00), 0.011),
        ((-0.090, -0.096, 1.045), 0.088, (-0.48, -0.87, 0.00), 0.014),
        ((-0.020, -0.144, 1.140), 0.098, (-0.12, -0.99, 0.05), 0.016),
        (( 0.044, -0.152, 1.225), 0.092, ( 0.18, -0.97, 0.14), 0.015),
        (( 0.086, -0.094, 1.314), 0.078, ( 0.38, -0.66, 0.64), 0.012),
        (( 0.098,  0.004, 1.356), 0.072, ( 0.26,  0.06, 0.96), 0.010),
        (( 0.100,  0.092, 1.268), 0.084, ( 0.26,  0.94, 0.18), 0.011),
        (( 0.094,  0.124, 1.020), 0.096, ( 0.22,  0.97, 0.00), 0.012),
        (( 0.086,  0.148, 0.700), 0.108, ( 0.16,  0.98, 0.00), 0.013),
        (( 0.078,  0.172, 0.340), 0.116, ( 0.12,  0.99, -0.03), 0.013),
    ]
    pallu = create_draped_ribbon(
        f"{name}_pallu", pallu_ctrl, MAT_03_DRAPE, across=17, thickness=0.0022,
        pleat_amp=0.0044, pleat_count=5, subdiv=1,
    )
    assign_weights(pallu, pallu_weights)
    parts.append(pallu)

    # Diagonal beaded trim border along the front pallu leading edge
    trim_ctrl = [
        ((-0.112, -0.065, 0.920), 0.014, (-0.70, -0.70, 0.00), 0.002),
        ((-0.050, -0.128, 1.055), 0.015, (-0.30, -0.95, 0.02), 0.002),
        (( 0.022, -0.164, 1.195), 0.015, ( 0.10, -0.99, 0.08), 0.002),
        (( 0.088, -0.114, 1.318), 0.014, ( 0.36, -0.72, 0.58), 0.002),
    ]
    trim = create_draped_ribbon(f"{name}_pallu_trim", trim_ctrl, MAT_03_TRIM, across=7, thickness=0.0016, pleat_amp=0.0, pleat_count=1, subdiv=0)
    assign_weights(trim, torso_weights)
    parts.append(trim)

    # ---- SEPARATE 3D SHEER EMBROIDERED CAPELET COMPONENT ----
    # 1) Upper-back sheer embroidered capelet panel (falling cleanly to mid-waist z = 1.04)
    back_grid = []
    n_r, n_c = 10, 25
    for r in range(n_r):
        v = r / (n_r - 1)  # 0 = shoulder/nape line, 1 = scalloped mid-back hem
        z_row = 1.348 * (1.0 - v) + 1.038 * v
        rad_x = 0.146 + 0.064 * (v ** 0.9)
        rad_y = 0.092 + 0.056 * (v ** 1.1)
        row = []
        for c in range(n_c):
            u = -1.0 + 2.0 * c / (n_c - 1)  # -1 = right shoulder, +1 = left shoulder
            ang = math.pi * 0.5 - u * math.radians(82.0)
            wave = math.sin(u * math.pi * 5.0) * 0.010 * (v ** 1.3)
            x = (rad_x + wave) * math.cos(ang)
            y = (rad_y + wave) * math.sin(ang) + 0.014 * (v ** 0.8)
            # Gentle U-neck dip at nape center
            z_mod = z_row - 0.042 * (1.0 - v) * max(0.0, 1.0 - abs(u) * 2.1)
            row.append((x, y, z_mod))
        back_grid.append(row)
    cape_back = create_surface_sheet(f"{name}_cape_back", back_grid, MAT_03_CAPE, subdiv=1)
    assign_weights(cape_back, lambda co: {"Chest": 0.45 + 0.45 * smoothstep(1.04, 1.32, co.z), "Pallu_Trail": 0.55 * smoothstep(1.32, 1.04, co.z)})
    parts.append(cape_back)

    # 2) Left & Right Flowing Split-Front Sheer Wing-Sleeves (draping gracefully over shoulders down to mid-thigh z ~ 0.50!)
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        wing_grid = []
        nr, nc = 14, 15
        for r in range(nr):
            v = r / (nr - 1)  # 0 = shoulder cap, 1 = flowing wing tip at mid-thigh
            z_w = 1.352 * (1.0 - v) + 0.495 * v
            base_x = sx * (0.128 + 0.122 * (v ** 0.72) + 0.014 * math.sin(v * math.pi * 1.8))
            base_y = 0.004 + 0.048 * (v ** 1.15)
            half_arc_y = 0.072 + 0.088 * (v ** 0.85)
            row = []
            for c in range(nc):
                s = -1.0 + 2.0 * c / (nc - 1)  # -1 = front split edge, +1 = back cape edge
                y_off = s * half_arc_y
                x_curve = sx * (0.022 + 0.024 * v) * (1.0 - s * s * 0.65)
                flute = sx * math.sin(s * math.pi * 2.5 + v * 4.0) * 0.009 * (v ** 1.1)
                z_hem = z_w - 0.038 * (s * 0.5 + 0.5) * v
                row.append((base_x + x_curve + flute, base_y + y_off, z_hem))
            wing_grid.append(row)
        wing = create_surface_sheet(f"{name}_cape_wing_{sname}", wing_grid, MAT_03_CAPE, subdiv=1)
        assign_weights(wing, cape_wing_weights(sname))
        parts.append(wing)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 04: DHOTI-DRAPED SAREE (Ivory & Gold, High-Collar Blouse, Belt, Authentic Twin-Leg Tulip Dhoti)
# ------------------------------------------------------------
def build_design_04_dhoti():
    name = "saree_contemp_04_dhoti"
    parts = []
    # High-neck mandarin collar embroidered sleeveless blouse + twin nape dori ties
    parts.append(build_sleeveless_blouse(name, MAT_04_BLOUSE, hem_z=1.084, front_dip=0.010, back_dip=0.148, high_collar=True))
    parts.extend(build_waist_belt(name, MAT_04_GOLD, z_center=1.000, half_h=0.015, buckle_mat=MAT_04_GOLD, buckle_x=0.0))

    # Fitted hip/pelvis yoke + tapered ivory dhoti ankle cuffs on BOTH legs (revealing ankles!)
    yoke_sec = [
        (0.795, 0.0,  0.006, 0.168, 0.112, 0.026, 0.008),
        (0.875, 0.0,  0.004, 0.174, 0.114, 0.030, 0.008),
        (0.948, 0.0,  0.000, 0.146, 0.098, 0.012, 0.006),
        (1.002, 0.0, -0.004, 0.128, 0.088, 0.004, 0.006),
    ]
    yoke = create_loft_mesh(f"{name}_yoke", yoke_sec, MAT_04_DRAPE, segs=48, subdiv=1)
    assign_weights(yoke, torso_weights)
    parts.append(yoke)

    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        # Tapered inner dhoti leg trouser base (z = 0.135 ankle cuff up to hip 0.86)
        leg_pts = [
            ((sx * 0.088,  0.004, 0.860), 0.084, 0.086),
            ((sx * 0.090,  0.002, 0.670), 0.082, 0.084),
            ((sx * 0.088, -0.004, 0.450), 0.070, 0.072),
            ((sx * 0.086,  0.004, 0.250), 0.056, 0.058),
            ((sx * 0.086,  0.008, 0.135), 0.047, 0.049),
        ]
        leg_base = create_tube_along_points(f"{name}_dhoti_base_{sname}", leg_pts, MAT_04_DRAPE, segs=22, subdiv=1)
        assign_weights(leg_base, dhoti_leg_weights(sname))
        parts.append(leg_base)

        # Signature voluminous curved tulip/cowl-folded dhoti outer drape wrapping each leg!
        nr, nc = 16, 22
        d_grid = []
        for r in range(nr):
            v = r / (nr - 1)  # 0 = waist, 1 = tapered inner ankle
            z_base = 0.985 * (1.0 - v) + 0.155 * v
            # Dhoti billows wide at mid-thigh (v ~ 0.42) then tapers sharply to the ankle cuff!
            billow = math.sin(v * math.pi) ** 0.72
            cx_leg = sx * (0.068 + 0.042 * billow)
            rx_d = 0.072 + 0.066 * billow
            ry_d = 0.072 + 0.048 * billow
            row = []
            for c in range(nc):
                u = c / (nc - 1)  # 0 = center front seam -> wraps outward around hip -> 1 = center back seam
                ang = -math.pi * 0.5 + u * math.pi * 1.92 if sx > 0 else -math.pi * 0.5 - u * math.pi * 1.92
                ca, sa = math.cos(ang), math.sin(ang)
                # Deep horizontal/diagonal dhoti cowl folds curving down toward center!
                cowl_fold = math.sin(v * math.pi * 7.5 + abs(u - 0.5) * 3.2) * 0.011 * billow
                z_curve = z_base - 0.055 * (1.0 - abs(u - 0.5) * 2.0) * billow
                x = cx_leg + (rx_d + cowl_fold) * ca
                y = 0.002 + (ry_d + cowl_fold) * sa
                row.append((x, y, z_curve))
            d_grid.append(row)
        dhoti_panel = create_surface_sheet(f"{name}_dhoti_drape_{sname}", d_grid, MAT_04_DRAPE, subdiv=1)
        assign_weights(dhoti_panel, dhoti_leg_weights(sname))
        parts.append(dhoti_panel)

        # Iconic 3D Gold Zari Tulip Border tracing the overlapping front & back dhoti curves!
        tulip_front_ctrl = [
            ((sx * 0.012, -0.106, 0.960), 0.016, (sx * 0.15, -0.98, 0.00), 0.003),
            ((sx * 0.088, -0.132, 0.760), 0.018, (sx * 0.42, -0.90, 0.00), 0.003),
            ((sx * 0.146, -0.118, 0.540), 0.018, (sx * 0.68, -0.73, 0.00), 0.003),
            ((sx * 0.134, -0.092, 0.340), 0.017, (sx * 0.60, -0.80, 0.00), 0.003),
            ((sx * 0.082, -0.058, 0.175), 0.015, (sx * 0.30, -0.95, 0.00), 0.002),
        ]
        tb = create_draped_ribbon(f"{name}_gold_tulip_{sname}", tulip_front_ctrl, MAT_04_GOLD, across=7, thickness=0.0020, pleat_amp=0.0, pleat_count=1, subdiv=1)
        assign_weights(tb, dhoti_leg_weights(sname))
        parts.append(tb)

    # Central vertical ivory & gold-bordered dhoti pleat strip down front & back center
    for sign_y, tag in ((-1.0, "F"), (1.0, "B")):
        c_ctrl = [
            ((0.0, sign_y * 0.108, 0.975), 0.034, (0.0, sign_y, 0.0), 0.006),
            ((0.0, sign_y * 0.128, 0.720), 0.044, (0.0, sign_y, 0.0), 0.008),
            ((0.0, sign_y * 0.116, 0.440), 0.038, (0.0, sign_y, 0.0), 0.007),
            ((0.0, sign_y * 0.086, 0.210), 0.024, (0.0, sign_y, 0.0), 0.005),
        ]
        c_strip = create_draped_ribbon(f"{name}_center_{tag}", c_ctrl, MAT_04_DRAPE, across=11, thickness=0.0022, pleat_amp=0.004, pleat_count=3, subdiv=1)
        assign_weights(c_strip, lambda co: dress_skirt_weights(co, 0.28))
        parts.append(c_strip)

    # Crisp ivory-and-gold pallu rising from waist belt over left shoulder & down back
    pallu_ctrl = [
        ((-0.122, -0.045, 0.992), 0.056, (-0.78, -0.60, 0.00), 0.009),
        ((-0.076, -0.100, 1.072), 0.068, (-0.42, -0.90, 0.02), 0.011),
        ((-0.012, -0.146, 1.162), 0.076, (-0.08, -0.99, 0.06), 0.013),
        (( 0.048, -0.150, 1.245), 0.072, ( 0.22, -0.96, 0.14), 0.012),
        (( 0.088, -0.092, 1.322), 0.064, ( 0.40, -0.64, 0.65), 0.010),
        (( 0.098,  0.004, 1.356), 0.060, ( 0.26,  0.06, 0.96), 0.008),
        (( 0.100,  0.092, 1.268), 0.072, ( 0.26,  0.94, 0.18), 0.010),
        (( 0.096,  0.124, 1.020), 0.084, ( 0.22,  0.97, 0.00), 0.011),
        (( 0.090,  0.148, 0.720), 0.094, ( 0.16,  0.98, 0.00), 0.012),
        (( 0.084,  0.168, 0.380), 0.102, ( 0.12,  0.99, -0.03), 0.012),
    ]
    pallu = create_draped_ribbon(f"{name}_pallu", pallu_ctrl, MAT_04_DRAPE, across=15, thickness=0.0024, pleat_amp=0.0044, pleat_count=4, subdiv=1)
    assign_weights(pallu, pallu_weights)
    parts.append(pallu)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 05: PANT-STYLE SAREE (Deep Maroon/Wine, Separate Tailored Trousers + Belted Split-Front Drape & Pallu)
# ------------------------------------------------------------
def build_design_05_pant():
    name = "saree_contemp_05_pant"
    parts = []
    parts.append(build_sleeveless_blouse(name, MAT_05_BLOUSE, hem_z=1.084, front_dip=0.104, back_dip=0.126))
    parts.extend(build_waist_belt(name, MAT_05_DRAPE, z_center=1.000, half_h=0.015, buckle_mat=MAT_04_GOLD, buckle_x=0.032))

    # ---- SEPARATE TAILORED FITTED TROUSERS COMPONENT ----
    pant_waist = create_loft_mesh(
        f"{name}_pant_waist",
        [
            (0.780, 0.0,  0.006, 0.160, 0.104, 0.025, 0.005),
            (0.840, 0.0,  0.005, 0.165, 0.108, 0.028, 0.005),
            (0.890, 0.0,  0.004, 0.170, 0.110, 0.029, 0.005),
            (0.950, 0.0,  0.000, 0.145, 0.097, 0.010, 0.005),
            (1.000, 0.0, -0.004, 0.129, 0.089, 0.004, 0.005),
        ],
        MAT_05_PANT, segs=44, subdiv=1,
    )
    assign_weights(pant_waist, torso_weights)
    parts.append(pant_waist)

    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        leg_pts = [
            ((sx * 0.086,  0.004, 0.875), 0.080, 0.084),
            ((sx * 0.088,  0.002, 0.680), 0.071, 0.075),
            ((sx * 0.087, -0.004, 0.460), 0.057, 0.059),
            ((sx * 0.086,  0.005, 0.260), 0.052, 0.054),
            ((sx * 0.086,  0.008, 0.105), 0.046, 0.048),
        ]
        leg_obj = create_tube_along_points(f"{name}_pant_leg_{sname}", leg_pts, MAT_05_PANT, segs=22, subdiv=1)
        assign_weights(leg_obj, trouser_leg_weights(sname))
        parts.append(leg_obj)

    # ---- SPLIT-FRONT CASCADING SAREE OVER-DRAPE (LEAVING CENTER TROUSERS CLEARLY VISIBLE!) ----
    # Wraps continuously from front-left hip -> left side -> full pleated back -> right side -> front-right hip,
    # parting cleanly in the front center so both tailored maroon trouser legs are unmistakably visible!
    nr, nc = 16, 56
    over_grid = []
    for r in range(nr):
        v = r / (nr - 1)  # 0 = waist belt, 1 = ankle hem
        z_row = 0.990 * (1.0 - v) + 0.062 * v
        # Front center opening widens smoothly from waist (18 deg) down to mid-thigh/ankle (56 deg)!
        split_half_ang = math.radians(14.0 + 44.0 * (v ** 0.72))
        rx_o = 0.146 + 0.095 * (v ** 0.85)
        ry_o = 0.104 + 0.082 * (v ** 0.85)
        row = []
        for c in range(nc):
            u = c / (nc - 1)  # 0 = front-left split edge -> goes around left, back, right -> 1 = front-right split edge
            # Start at -pi/2 + split_half_ang, wrap all the way around to +3*pi/2 - split_half_ang
            ang = (-math.pi * 0.5 + split_half_ang) + u * (2.0 * math.pi - 2.0 * split_half_ang)
            ca, sa = math.cos(ang), math.sin(ang)
            pleat = math.sin(u * math.pi * 18.0) * 0.011 * (0.25 + 0.75 * v)
            back_b = 0.028 * (max(0.0, sa) ** 1.4)
            front_b = 0.014 * (max(0.0, -sa) ** 1.5)
            x = (rx_o + pleat) * ca
            y = 0.004 + (ry_o + pleat) * sa + back_b - front_b
            row.append((x, y, z_row))
        over_grid.append(row)
    over_drape = create_surface_sheet(f"{name}_saree_overdrape", over_grid, MAT_05_DRAPE, subdiv=1)
    assign_weights(over_drape, lambda co: dress_skirt_weights(co, 0.48))
    parts.append(over_drape)

    # Long pleated wine-maroon pallu rising from belt over left shoulder & cascading down to ankle!
    pallu_ctrl = [
        ((-0.126, -0.044, 0.992), 0.064, (-0.80, -0.58, 0.00), 0.010),
        ((-0.078, -0.100, 1.072), 0.076, (-0.42, -0.90, 0.02), 0.012),
        ((-0.012, -0.148, 1.164), 0.084, (-0.08, -0.99, 0.06), 0.014),
        (( 0.048, -0.152, 1.246), 0.080, ( 0.22, -0.96, 0.14), 0.013),
        (( 0.090, -0.094, 1.324), 0.070, ( 0.40, -0.64, 0.65), 0.011),
        (( 0.102,  0.004, 1.358), 0.066, ( 0.28,  0.06, 0.96), 0.009),
        (( 0.104,  0.094, 1.268), 0.078, ( 0.28,  0.94, 0.18), 0.011),
        (( 0.102,  0.128, 1.010), 0.092, ( 0.24,  0.97, 0.00), 0.012),
        (( 0.096,  0.156, 0.680), 0.106, ( 0.18,  0.98, 0.00), 0.013),
        (( 0.090,  0.182, 0.360), 0.118, ( 0.14,  0.99, -0.02), 0.014),
        (( 0.086,  0.204, 0.095), 0.128, ( 0.12,  0.99, -0.04), 0.014),
    ]
    pallu = create_draped_ribbon(f"{name}_pallu", pallu_ctrl, MAT_05_DRAPE, across=17, thickness=0.0024, pleat_amp=0.0052, pleat_count=5, subdiv=1)
    assign_weights(pallu, pallu_weights)
    parts.append(pallu)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 06: GOWN-STYLE SAREE (Midnight Navy, Embellished Bodice, Voluminous Gown Skirt, Diagonal Beaded Drape & Sheer Pallu)
# ------------------------------------------------------------
def build_design_06_gown():
    name = "saree_contemp_06_gown"
    parts = []
    # Heavily silver-embellished sleeveless bodice seamlessly meeting the jeweled waistband
    parts.append(build_sleeveless_blouse(name, MAT_06_BODICE, hem_z=1.004, front_dip=0.088, back_dip=0.148, v_back=True))
    parts.extend(build_waist_belt(name, MAT_06_SILVER, z_center=1.000, half_h=0.015))

    # Grand voluminous floor-length pleated midnight-navy gown skirt (flared A-line silhouette!)
    gown_sec = [
        (0.042, 0.0,  0.004, 0.345, 0.285, 0.036, 0.026),
        (0.140, 0.0,  0.004, 0.322, 0.264, 0.034, 0.024),
        (0.250, 0.0,  0.004, 0.296, 0.240, 0.032, 0.022),
        (0.370, 0.0,  0.004, 0.268, 0.214, 0.030, 0.020),
        (0.500, 0.0,  0.005, 0.240, 0.188, 0.028, 0.018),
        (0.640, 0.0,  0.005, 0.214, 0.162, 0.026, 0.015),
        (0.770, 0.0,  0.005, 0.190, 0.136, 0.026, 0.012),
        (0.875, 0.0,  0.004, 0.172, 0.118, 0.024, 0.010),
        (0.945, 0.0,  0.001, 0.148, 0.102, 0.014, 0.008),
        (1.002, 0.0, -0.004, 0.128, 0.089, 0.005, 0.007),
    ]
    def sculpt_gown(x, y, z, ca, sa):
        t_hem = smoothstep(0.95, 0.042, z)
        ang = math.atan2(y, x)
        accordion = math.sin(ang * 20.0) * 0.014 * (t_hem ** 1.15) + math.sin(ang * 7.0 + z * 1.4) * 0.012 * (t_hem ** 1.2)
        s = 1.0 + accordion
        return (x * s, y * s, z)

    gown_skirt = create_loft_mesh(f"{name}_gown_skirt", gown_sec, MAT_06_GOWN, segs=96, subdiv=1, sculpt_fn=sculpt_gown)
    assign_weights(gown_skirt, lambda co: dress_skirt_weights(co, 0.48))
    parts.append(gown_skirt)

    # Signature diagonal saree-style draped overlay + sparkling silver beaded diagonal border flush on the gown!
    diag_border_ctrl = []
    for k in range(14):
        u = k / 13.0
        z_d = 0.985 - u * 0.88
        # Exact linear interpolation along gown_sec so the diagonal silver border sits flush (+0.007m) with ZERO floating!
        sec_rx, sec_ry, sec_fb = 0.128, 0.089, 0.007
        for si in range(len(gown_sec) - 1):
            z0, _, _, rx0, ry0, _, fb0 = gown_sec[si]
            z1, _, _, rx1, ry1, _, fb1 = gown_sec[si + 1]
            if z0 <= z_d <= z1:
                ft = (z_d - z0) / max(1e-5, z1 - z0)
                sec_rx = rx0 * (1.0 - ft) + rx1 * ft
                sec_ry = ry0 * (1.0 - ft) + ry1 * ft
                sec_fb = fb0 * (1.0 - ft) + fb1 * ft
                break
        ang = math.radians(-52.0 - u * 96.0)  # Left hip -> diagonally across front -> right lower hem!
        ca, sa = math.cos(ang), math.sin(ang)
        t_hem = smoothstep(0.95, 0.042, z_d)
        pleat_max = (0.014 + 0.012) * (t_hem ** 1.15)
        rx_d = sec_rx * (1.0 + pleat_max) + 0.007
        ry_d = sec_ry * (1.0 + pleat_max) + 0.007
        front_w = ((-sa) ** 1.6) * (0.68 + 0.32 * (1.0 - ca * ca)) if sa < 0.0 else 0.0
        px = rx_d * ca
        py = 0.004 + ry_d * sa - sec_fb * front_w - 0.004
        diag_border_ctrl.append(((px, py, z_d), 0.014, (ca, sa, 0.02), 0.002))
    diag_trim = create_draped_ribbon(f"{name}_diag_silver", diag_border_ctrl, MAT_06_SILVER, across=7, thickness=0.0022, pleat_amp=0.0, pleat_count=1, subdiv=1)
    assign_weights(diag_trim, lambda co: dress_skirt_weights(co, 0.48))
    parts.append(diag_trim)

    # Multi-tiered cascading diagonal drape flounces on the back & right side of the gown (matching back & side views!)
    for tier_i, (z_start, z_end) in enumerate(((0.94, 0.56), (0.76, 0.36), (0.56, 0.16))):
        t_ctrl = []
        for k in range(10):
            u = k / 9.0
            z_d = z_start * (1.0 - u) + z_end * u
            t_low = smoothstep(0.95, 0.042, z_d)
            ang = math.radians(168.0 - u * 145.0)  # Sweeps across back & side
            rx_d = (0.148 * (1.0 - t_low) + 0.358 * t_low) + 0.014
            ry_d = (0.106 * (1.0 - t_low) + 0.298 * t_low) + 0.016
            ca, sa = math.cos(ang), math.sin(ang)
            px = rx_d * ca
            py = ry_d * sa + 0.032 * (max(0.0, sa) ** 1.4)
            t_ctrl.append(((px, py, z_d), 0.068 + 0.018 * u, (ca, sa, -0.15), 0.008))
        flounce = create_draped_ribbon(
            f"{name}_back_tier_{tier_i}", t_ctrl, MAT_06_GOWN, across=11, thickness=0.0020,
            pleat_amp=0.003, pleat_count=2, ruffle_edge_amp=0.012, ruffle_freq=14.0, subdiv=1,
        )
        assign_weights(flounce, lambda co: dress_skirt_weights(co, 0.50))
        parts.append(flounce)

    # Sheer translucent midnight-navy shoulder pallu draped diagonally across embellished bodice -> floating down back-left!
    pallu_ctrl = [
        ((-0.128, -0.042, 0.995), 0.066, (-0.80, -0.58, 0.00), 0.010),
        ((-0.078, -0.100, 1.076), 0.080, (-0.42, -0.90, 0.02), 0.012),
        ((-0.012, -0.148, 1.168), 0.088, (-0.08, -0.99, 0.06), 0.014),
        (( 0.050, -0.152, 1.248), 0.084, ( 0.22, -0.96, 0.14), 0.013),
        (( 0.092, -0.094, 1.324), 0.074, ( 0.42, -0.64, 0.64), 0.011),
        (( 0.104,  0.004, 1.358), 0.070, ( 0.28,  0.06, 0.96), 0.009),
        (( 0.112,  0.098, 1.268), 0.096, ( 0.30,  0.93, 0.18), 0.012),
        (( 0.120,  0.144, 0.980), 0.122, ( 0.28,  0.96, 0.00), 0.014),
        (( 0.126,  0.194, 0.640), 0.144, ( 0.24,  0.97, 0.00), 0.015),
        (( 0.130,  0.246, 0.280), 0.160, ( 0.20,  0.98, -0.04), 0.016),
    ]
    sheer_pallu = create_draped_ribbon(
        f"{name}_sheer_pallu", pallu_ctrl, MAT_06_PALLU_SHEER, across=17, thickness=0.0018,
        pleat_amp=0.0048, pleat_count=4, subdiv=1,
    )
    assign_weights(sheer_pallu, pallu_weights)
    parts.append(sheer_pallu)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# Build all 6 unique outfits!
outfit_01 = build_design_01_prestitched()
outfit_02 = build_design_02_ruffle()
outfit_03 = build_design_03_cape()
outfit_04 = build_design_04_dhoti()
outfit_05 = build_design_05_pant()
outfit_06 = build_design_06_gown()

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
print(f"Exported Batch 03 Contemporary & Designer Sarees GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 4. RENDER BALANCED STUDIO 3D THUMBNAILS (3x2 ATLAS)
# ============================================================
OUTFIT_NAMES = [
    "saree_contemp_01_prestitched",
    "saree_contemp_02_ruffle",
    "saree_contemp_03_cape",
    "saree_contemp_04_dhoti",
    "saree_contemp_05_pant",
    "saree_contemp_06_gown",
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
scene.view_settings.exposure = -0.32

world = bpy.data.worlds.new("ContempThumbWorld")
scene.world = world
world.use_nodes = True
nt = world.node_tree
bg = nt.nodes.get("Background")
bg.inputs["Color"].default_value = (0.74, 0.68, 0.64, 1.0)
bg.inputs["Strength"].default_value = 0.60


def add_area(name, loc, rot_deg, energy, size, color):
    ld = bpy.data.lights.new(name, type='AREA')
    ld.energy = energy
    ld.size = size
    ld.color = color
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    lo.rotation_euler = Euler([math.radians(a) for a in rot_deg], 'XYZ')
    scene.collection.objects.link(lo)


add_area("Key", (2.1, -2.0, 2.2), (56, 0, 44), 98, 1.5, (1.0, 0.95, 0.88))
add_area("Fill", (-2.2, -1.6, 1.3), (72, 0, -52), 40, 2.2, (0.86, 0.90, 1.0))
add_area("Rim", (-0.4, 2.2, 1.8), (-60, 0, 180), 74, 1.8, (1.0, 0.90, 0.74))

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
               "hair_long_black", "shoes_pearl_heels"}
for o in list(bpy.data.objects):
    if o.type == 'MESH':
        is_keep = any(o.name == k or o.name.startswith(k + ".") for k in keep_sishna)
        o.hide_render = not is_keep
        o.hide_viewport = not is_keep

bpy.ops.import_scene.gltf(filepath=OUT_GLB)
outfit_objs = {}
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.name.startswith("saree_contemp_"):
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
    hd.ellipse([26, 20, TILE_W - 26, TILE_H - 28], fill=(242, 196, 100, 46))
    halo = halo.filter(ImageFilter.GaussianBlur(28))
    bg_card.alpha_composite(halo)

    fg = Image.open(out_tile).convert("RGBA")
    bg_card.alpha_composite(fg)

    col = idx % COLS
    row = idx // COLS
    atlas.paste(bg_card, (col * TILE_W, row * TILE_H))

atlas.save(OUT_ATLAS)
print(f"Saved Batch 03 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")
