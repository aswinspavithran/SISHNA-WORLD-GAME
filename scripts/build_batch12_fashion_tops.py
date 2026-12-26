"""
Build Batch 12 — Fashion Tops (6 unique, wearable, fully rigged 3D outfits)
into assets/models/clothing/batch12_fashion_tops.glb, using Sishna's exact 33-bone SishnaRig
armature and anatomical body measurements with guaranteed positive clearance and exact
1:1 leg/torso/arm skinning + tailored cloth physics.

Six Unique Designs (matching Batch 12 reference collage):
1. 12-01 Off-Shoulder Top (fashion_01_off_shoulder):
   Deep burgundy/maroon off-shoulder stretch-crepe top with bare shoulders, elastic off-shoulder
   band, wide 3D ruffled flounce sweeping across chest, upper arms, and back, and fitted bodice,
   paired with cream/ivory high-waisted straight jeans.
2. 12-02 One-Shoulder Top (fashion_02_one_shoulder):
   Dusty rose/mauve asymmetric one-shoulder draped top covering Sishna's right shoulder with
   a dramatic long flowing draped cape-sleeve hanging down the right-back past the hip and
   asymmetric back hem, paired with sleek black high-waisted jeans.
3. 12-03 Corset-Style Top (fashion_03_corset_top):
   Lavender/lilac structured strapless sweetheart-neck corset top with sculpted 3D vertical
   boning seam ribs, pointed front basque V-hem, and open lace-up back with 3D crisscrossed
   satin cords, grommets, and hanging bow ribbons, paired with medium-blue straight jeans.
4. 12-04 Wrap-Style Top (fashion_04_wrap_top):
   Sage green long-sleeve cropped wrap top with true overlapping 3D front wrap panels forming
   a deep V-neck, gathered wrist cuffs, side wrap tie drape, and a 3D back-waist tied bow with
   hanging ribbon tails, paired with cream/ivory high-waisted jeans.
5. 12-05 Halter-Neck Top (fashion_05_halter_top):
   Cream/off-white textured linen-crepe halter-neck crop top with crossed halter neck collar,
   back neck pearl button, real geometric front keyhole cutout, open bare back, center-back
   button placket, and pointed inverted-V back hem, paired with black high-waisted jeans.
6. 12-06 Ruffle or Layered Top (fashion_06_ruffle_layered):
   Slate/dusty-blue spaghetti-strap chiffon/georgette camisole with inner lining bodice and
   three distinct overlapping 3D flowing undulating ruffle tiers cascading slightly longer in
   back, paired with crisp white high-waisted jeans.

Also renders a 3x2 studio thumbnail atlas of Sishna wearing each of the 6 actual 3D outfits
to assets/ui/fashion_tops_batch12_thumbs.png.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch12_fashion_tex"
TMP_THUMBS = "/tmp/batch12_fashion_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch12_fashion_tops.glb"
OUT_ATLAS = "/workspace/assets/ui/fashion_tops_batch12_thumbs.png"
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


def make_fashion_weave(h, w, kind="crepe", seed=12001):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    if kind == "satin":
        # Fine luminous satin twill with delicate diagonal sheen lines
        tw = np.sin((xx * 1.4 + yy * 0.45) * 2.8) * 0.5 + 0.5
        fine = value_noise_2d(h, w, 180, 180, seed=seed)
        return np.clip(tw * 0.52 + fine * 0.48, 0.0, 1.0)
    elif kind == "chiffon":
        # Airy open-weave georgette/chiffon micro-crinkle
        warp = np.sin(xx * 3.8) * 0.5 + 0.5
        weft = np.sin(yy * 3.8) * 0.5 + 0.5
        crinkle = value_noise_2d(h, w, 120, 120, seed=seed)
        return np.clip(warp * 0.28 + weft * 0.28 + crinkle * 0.44, 0.0, 1.0)
    elif kind == "linen":
        # Crisp textured linen-crepe with organic slub yarns
        warp = np.sin(xx * 3.0) * 0.5 + 0.5
        weft = np.sin(yy * 3.0) * 0.5 + 0.5
        slub_h = value_noise_2d(h, w, 180, 22, seed=seed)
        slub_v = value_noise_2d(h, w, 22, 180, seed=seed + 1)
        return np.clip(warp * 0.24 + weft * 0.24 + slub_h * 0.28 + slub_v * 0.24, 0.0, 1.0)
    elif kind == "rib_wrap":
        # Soft fine matte knit with subtle vertical drape grain
        wales = np.sin(xx / w * math.pi * 2.0 * 96.0) * 0.5 + 0.5
        grain = value_noise_2d(h, w, 150, 150, seed=seed)
        return np.clip(wales * 0.52 + grain * 0.48, 0.0, 1.0)
    elif kind == "draped_jersey":
        # Smooth silky modal jersey with subtle diagonal ruche ripples
        ruche = np.sin((yy * 0.26 + xx * 0.08)) * 0.5 + 0.5
        fine = value_noise_2d(h, w, 160, 160, seed=seed)
        return np.clip(ruche * 0.45 + fine * 0.55, 0.0, 1.0)
    elif kind == "denim":
        twill = np.sin((xx + yy * 1.15) * 2.35) * 0.5 + 0.5
        slub_h = value_noise_2d(h, w, 180, 20, seed=seed)
        slub_v = value_noise_2d(h, w, 24, 180, seed=seed + 1)
        grain = value_noise_2d(h, w, 96, 96, seed=seed + 2)
        return np.clip(twill * 0.42 + slub_h * 0.24 + slub_v * 0.18 + grain * 0.16, 0.0, 1.0)
    else:  # "crepe"
        fine = value_noise_2d(h, w, 190, 190, seed=seed)
        wales = np.sin(xx * 3.0) * 0.5 + 0.5
        course = np.sin(yy * 2.6) * 0.5 + 0.5
        return np.clip(fine * 0.46 + wales * 0.28 + course * 0.26, 0.0, 1.0)


def save_pbr_maps(key, img, detail_mask_img, weave, rough_base=0.68, detail_rough=0.60, normal_strength=1.15, tex_size=512):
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

    rough = np.clip(rough_base * (1.0 - d_arr * 0.35) + detail_rough * (d_arr * 0.35) + (0.5 - w_arr) * 0.06, 0.26, 0.94)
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


def make_fashion_fabric_tex(
    key,
    base_rgb,
    weave_kind="crepe",
    rough_base=0.68,
    seed=12101,
    size=512,
    normal_strength=1.15,
    weave_amp=12.0,
    add_boning_seams=False,
    add_hem_stitch=True,
):
    W, H = size, size
    weave = make_fashion_weave(H, W, kind=weave_kind, seed=seed)
    soft_var = value_noise_2d(H, W, 12, 12, seed=seed + 3) - 0.5
    xx = np.linspace(0.0, 1.0, W, dtype=np.float32)[None, :]
    drape = (np.sin(xx * math.pi * 2.0 * 9.0) * 0.5 + 0.5 - 0.5) * 4.5

    r = base_rgb[0] + (weave - 0.5) * weave_amp + soft_var * 6.5 + drape
    g = base_rgb[1] + (weave - 0.5) * weave_amp + soft_var * 6.5 + drape
    b = base_rgb[2] + (weave - 0.5) * weave_amp + soft_var * 6.0 + drape
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    stitch_col = (
        max(0, int(base_rgb[0] * 0.76)),
        max(0, int(base_rgb[1] * 0.76)),
        max(0, int(base_rgb[2] * 0.76)),
        180,
    )
    hi_col = (
        min(255, int(base_rgb[0] * 1.15 + 14)),
        min(255, int(base_rgb[1] * 1.15 + 14)),
        min(255, int(base_rgb[2] * 1.15 + 14)),
        150,
    )
    if add_boning_seams:
        # 8 crisp satin corset boning channels with twin-needle topstitching
        for bi in range(8):
            bx = int((bi + 0.5) * W / 8.0)
            d.rectangle([bx - 5, 0, bx + 5, H], fill=(*hi_col[:3], 68))
            d.line([(bx - 6, 0), (bx - 6, H)], fill=stitch_col, width=2)
            d.line([(bx + 6, 0), (bx + 6, H)], fill=stitch_col, width=2)
            ed.rectangle([bx - 4, 0, bx + 4, H], fill=215)
        # Top sweetheart trim & bottom piping
        draw_dashed_stitch(d, ed, [(0, 10), (W, 10)], stitch_col, dash=5, gap=4, width=2)
        draw_dashed_stitch(d, ed, [(0, H - 10), (W, H - 10)], stitch_col, dash=5, gap=4, width=2)
    elif add_hem_stitch:
        draw_dashed_stitch(d, ed, [(0, H - 12), (W, H - 12)], stitch_col, dash=5, gap=4, width=1)

    return save_pbr_maps(key, img, emb, weave, rough_base=rough_base, detail_rough=max(0.28, rough_base - 0.08), normal_strength=normal_strength, tex_size=size)


def make_denim_tex(key, base_rgb, stitch_rgb=(196, 152, 86), fade_strength=1.0, rough_base=0.80, seed=12201, size=512, mode="yoke"):
    W, H = size, size
    weave = make_fashion_weave(H, W, kind="denim", seed=seed)
    soft_var = value_noise_2d(H, W, 14, 14, seed=seed + 3) - 0.5
    yy = np.linspace(0.0, 1.0, H, dtype=np.float32)[:, None]

    fade = np.exp(-((yy - 0.45) / 0.34) ** 2) * 14.0 * fade_strength
    r = base_rgb[0] + (weave - 0.5) * 15.0 + soft_var * 7.5 + fade
    g = base_rgb[1] + (weave - 0.5) * 15.0 + soft_var * 7.5 + fade
    b = base_rgb[2] + (weave - 0.5) * 17.0 + soft_var * 7.5 + fade * 1.05
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 0)
    ed = ImageDraw.Draw(emb)

    sc = (*stitch_rgb, 205)
    dk = (max(0, base_rgb[0] - 26), max(0, base_rgb[1] - 26), max(0, base_rgb[2] - 26), 160)

    if mode == "yoke":
        d.rectangle([0, 0, W, 42], fill=(max(0, base_rgb[0] - 8), max(0, base_rgb[1] - 8), max(0, base_rgb[2] - 8), 50))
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
            d.polygon(pts, fill=(*dk[:3], 38))
            draw_dashed_stitch(d, ed, pts, sc, dash=6, gap=4, width=2)
            draw_dashed_stitch(d, ed, [(bx0 + 6, by0 + 48), (bm, by0 + 66), (bx1 - 6, by0 + 48)], sc, dash=5, gap=4, width=2)
    else:
        for sx in (W // 4, (3 * W) // 4):
            d.line([(sx, 0), (sx, H)], fill=dk, width=3)
            draw_dashed_stitch(d, ed, [(sx + 4, 0), (sx + 4, H)], sc, dash=6, gap=4, width=2)
        draw_dashed_stitch(d, ed, [(0, 14), (W, 14)], sc, dash=6, gap=4, width=2)

    return save_pbr_maps(key, img, emb, weave, rough_base=rough_base, detail_rough=rough_base - 0.05, normal_strength=1.20, tex_size=size)


# ============================================================
# GENERATE ALL BATCH 12 PBR TEXTURE SETS
# ============================================================
# 12-01 Off-Shoulder Top (Deep Burgundy Crepe + Cream Jeans)
TEX_01_BURGUNDY = make_fashion_fabric_tex("fashion12_01_burgundy", (84, 24, 34), "crepe", rough_base=0.72, seed=12101, weave_amp=12.0)
TEX_CREAM_JEANS_Y = make_denim_tex("fashion12_cream_jeans_y", (236, 229, 215), stitch_rgb=(208, 198, 180), fade_strength=0.18, rough_base=0.78, seed=12102, mode="yoke")
TEX_CREAM_JEANS_L = make_denim_tex("fashion12_cream_jeans_l", (236, 229, 215), stitch_rgb=(208, 198, 180), fade_strength=0.18, rough_base=0.78, seed=12103, mode="leg")

# 12-02 One-Shoulder Top (Dusty Rose Draped Jersey + Black Jeans)
TEX_02_ROSE = make_fashion_fabric_tex("fashion12_02_dusty_rose", (202, 142, 152), "draped_jersey", rough_base=0.62, seed=12201, normal_strength=1.25, weave_amp=14.0)
TEX_BLACK_JEANS_Y = make_denim_tex("fashion12_black_jeans_y", (22, 23, 27), stitch_rgb=(50, 52, 58), fade_strength=0.38, rough_base=0.81, seed=12202, mode="yoke")
TEX_BLACK_JEANS_L = make_denim_tex("fashion12_black_jeans_l", (22, 23, 27), stitch_rgb=(50, 52, 58), fade_strength=0.38, rough_base=0.81, seed=12203, mode="leg")

# 12-03 Corset-Style Top (Lavender Satin-Twill Boned Corset + Medium Blue Jeans)
TEX_03_CORSET = make_fashion_fabric_tex("fashion12_03_lavender_corset", (166, 152, 204), "satin", rough_base=0.44, seed=12301, normal_strength=1.42, weave_amp=10.0, add_boning_seams=True)
TEX_03_LACE_RIBBON = make_fashion_fabric_tex("fashion12_03_lavender_ribbon", (152, 138, 194), "satin", rough_base=0.38, seed=12302, normal_strength=0.90, weave_amp=8.0, add_hem_stitch=False)
TEX_BLUE_JEANS_Y = make_denim_tex("fashion12_blue_jeans_y", (104, 142, 182), stitch_rgb=(198, 160, 96), fade_strength=1.15, rough_base=0.80, seed=12303, mode="yoke")
TEX_BLUE_JEANS_L = make_denim_tex("fashion12_blue_jeans_l", (104, 142, 182), stitch_rgb=(198, 160, 96), fade_strength=1.15, rough_base=0.80, seed=12304, mode="leg")

# 12-04 Wrap-Style Top (Sage Green Wrap Knit + Cream Jeans)
TEX_04_SAGE = make_fashion_fabric_tex("fashion12_04_sage_wrap", (142, 160, 136), "rib_wrap", rough_base=0.76, seed=12401, normal_strength=1.22, weave_amp=13.0)

# 12-05 Halter-Neck Top (Cream Linen-Crepe + Black Jeans)
TEX_05_CREAM_HALTER = make_fashion_fabric_tex("fashion12_05_cream_halter", (232, 224, 210), "linen", rough_base=0.74, seed=12501, normal_strength=1.28, weave_amp=14.0)

# 12-06 Ruffle / Layered Top (Slate-Blue Chiffon/Georgette + Crisp White Jeans)
TEX_06_SLATE_CHIFFON = make_fashion_fabric_tex("fashion12_06_slate_chiffon", (112, 140, 178), "chiffon", rough_base=0.58, seed=12601, normal_strength=1.08, weave_amp=12.0, add_hem_stitch=False)
TEX_WHITE_JEANS_Y = make_denim_tex("fashion12_white_jeans_y", (245, 244, 240), stitch_rgb=(218, 216, 210), fade_strength=0.10, rough_base=0.78, seed=12602, mode="yoke")
TEX_WHITE_JEANS_L = make_denim_tex("fashion12_white_jeans_l", (245, 244, 240), stitch_rgb=(218, 216, 210), fade_strength=0.10, rough_base=0.78, seed=12603, mode="leg")


def load_packed_image(filename, colorspace="sRGB"):
    path = os.path.join(TMP_TEX, filename)
    img = bpy.data.images.load(path, check_existing=True)
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    img.pack()
    return img


def make_fashion_mat(
    name,
    base_color=(1.0, 1.0, 1.0),
    roughness=0.68,
    metallic=0.0,
    sheen=0.28,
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
MAT_METAL_BUTTON = make_fashion_mat("Mat_Fashion12_MetalButton", (0.76, 0.66, 0.48), roughness=0.32, metallic=0.82, sheen=0.10)
MAT_SILVER_EYELET = make_fashion_mat("Mat_Fashion12_SilverEyelet", (0.82, 0.84, 0.88), roughness=0.28, metallic=0.86, sheen=0.10)
MAT_PEARL_BUTTON = make_fashion_mat("Mat_Fashion12_PearlButton", (0.92, 0.90, 0.86), roughness=0.30, metallic=0.10, sheen=0.28)

# Shared Jeans Materials
MAT_CREAM_JEANS_Y = make_fashion_mat("Mat_Fashion12_CreamDenimYoke", roughness=0.78, sheen=0.14, tex_tuple=TEX_CREAM_JEANS_Y, uv_scale=(1.0, 1.0), normal_strength=0.48)
MAT_CREAM_JEANS_L = make_fashion_mat("Mat_Fashion12_CreamDenimLeg", roughness=0.78, sheen=0.14, tex_tuple=TEX_CREAM_JEANS_L, uv_scale=(1.0, 1.8), normal_strength=0.48)
MAT_BLACK_JEANS_Y = make_fashion_mat("Mat_Fashion12_BlackDenimYoke", roughness=0.81, sheen=0.10, tex_tuple=TEX_BLACK_JEANS_Y, uv_scale=(1.0, 1.0), normal_strength=0.52)
MAT_BLACK_JEANS_L = make_fashion_mat("Mat_Fashion12_BlackDenimLeg", roughness=0.81, sheen=0.10, tex_tuple=TEX_BLACK_JEANS_L, uv_scale=(1.0, 1.8), normal_strength=0.52)
MAT_BLUE_JEANS_Y = make_fashion_mat("Mat_Fashion12_BlueDenimYoke", roughness=0.80, sheen=0.14, tex_tuple=TEX_BLUE_JEANS_Y, uv_scale=(1.0, 1.0), normal_strength=0.56)
MAT_BLUE_JEANS_L = make_fashion_mat("Mat_Fashion12_BlueDenimLeg", roughness=0.80, sheen=0.14, tex_tuple=TEX_BLUE_JEANS_L, uv_scale=(1.0, 1.8), normal_strength=0.56)
MAT_WHITE_JEANS_Y = make_fashion_mat("Mat_Fashion12_WhiteDenimYoke", roughness=0.78, sheen=0.14, tex_tuple=TEX_WHITE_JEANS_Y, uv_scale=(1.0, 1.0), normal_strength=0.46)
MAT_WHITE_JEANS_L = make_fashion_mat("Mat_Fashion12_WhiteDenimLeg", roughness=0.78, sheen=0.14, tex_tuple=TEX_WHITE_JEANS_L, uv_scale=(1.0, 1.8), normal_strength=0.46)

# Six Unique Top Materials
MAT_01_BURGUNDY = make_fashion_mat("Mat_Fashion12_01_BurgundyCrepe", roughness=0.72, sheen=0.30, tex_tuple=TEX_01_BURGUNDY, uv_scale=(1.2, 1.0), normal_strength=0.48)
MAT_02_ROSE = make_fashion_mat("Mat_Fashion12_02_DustyRoseJersey", roughness=0.60, sheen=0.40, tex_tuple=TEX_02_ROSE, uv_scale=(1.0, 1.0), normal_strength=0.54)
MAT_03_CORSET = make_fashion_mat("Mat_Fashion12_03_LavenderCorset", roughness=0.44, sheen=0.58, tex_tuple=TEX_03_CORSET, uv_scale=(1.0, 1.0), normal_strength=0.64)
MAT_03_RIBBON = make_fashion_mat("Mat_Fashion12_03_LavenderRibbon", roughness=0.38, sheen=0.62, tex_tuple=TEX_03_LACE_RIBBON, uv_scale=(1.0, 1.0), normal_strength=0.40)
MAT_04_SAGE = make_fashion_mat("Mat_Fashion12_04_SageWrapKnit", roughness=0.76, sheen=0.22, tex_tuple=TEX_04_SAGE, uv_scale=(1.2, 1.0), normal_strength=0.52)
MAT_05_CREAM = make_fashion_mat("Mat_Fashion12_05_CreamHalterLinen", roughness=0.74, sheen=0.24, tex_tuple=TEX_05_CREAM_HALTER, uv_scale=(1.2, 1.0), normal_strength=0.56)
MAT_06_CHIFFON = make_fashion_mat("Mat_Fashion12_06_SlateBlueChiffon", roughness=0.56, sheen=0.44, tex_tuple=TEX_06_SLATE_CHIFFON, uv_scale=(1.2, 1.0), normal_strength=0.46)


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


def create_ribbon_sheet(name, rows_pts, mat, subdiv=1):
    """Builds a smooth 3D fabric sheet/drape from a 2D list of Vector/tuple points (rows x cols)."""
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


def ruffle_flow_weights(co, phys_scale=0.30, z_top=1.24, z_bot=0.90):
    """Smoothly blends torso stability with lively outward-only Skirt_* cloth physics for ruffles & flowing tiers."""
    x, y, z = co.x, co.y, co.z
    base_w = torso_leg_weights(co) if z < 0.925 else torso_weights(co)
    if z >= z_top:
        return base_w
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

    phys_t = smoothstep(z_top, z_bot, z) * phys_scale
    base_t = 1.0 - phys_t
    res = {k: v * base_t for k, v in base_w.items()}
    res["Skirt_Front"] = res.get("Skirt_Front", 0.0) + phys_t * w_front
    res["Skirt_Back"] = res.get("Skirt_Back", 0.0) + phys_t * w_back
    res["Skirt_L"] = res.get("Skirt_L", 0.0) + phys_t * w_l
    res["Skirt_R"] = res.get("Skirt_R", 0.0) + phys_t * w_r
    return res


def drape_cape_weights(co, z_top=1.30, z_bot=0.68):
    """Smoothly anchors cape top to Chest/Shoulder_R and blends hanging tail to Pallu_Trail for fluid sway."""
    z = co.z
    if z >= z_top:
        return {"Chest": 0.72, "Shoulder_R": 0.28}
    t = smoothstep(z_top, z_bot, z)
    pallu_w = 0.78 * t
    chest_w = (1.0 - pallu_w) * (0.70 + 0.30 * t)
    sh_w = (1.0 - pallu_w) * 0.30 * (1.0 - t)
    return {"Chest": chest_w, "Shoulder_R": sh_w, "Pallu_Trail": pallu_w}


# ============================================================
# 3. SHARED ZERO-CLIPPING JEANS BUILDER
# ============================================================
def build_high_waist_jeans(name, yoke_mat, leg_mat, z_waist=0.985, hem_z=0.095, thigh_scale=0.99, calf_scale=0.97, ankle_scale=0.94):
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
    yoke = create_loft_mesh(f"{name}_jeans_yoke", yoke_sec, yoke_mat, segs=48, subdiv=1)
    assign_weights(yoke, torso_leg_weights)
    parts.append(yoke)

    # Waistband metal button + 5 belt loops
    btn = create_button_disc(f"{name}_jeans_btn", (0.0, -0.100, z_waist - 0.012), 0.0072, 0.0045, MAT_METAL_BUTTON)
    assign_weights(btn, torso_weights)
    parts.append(btn)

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

    # 10-station anatomical leg tube matching sishna_body centerline with guaranteed positive clearance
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
            ((sx * 0.086,  0.010, hem_z), 0.027 + ak_pad, 0.029 + ak_pad),
        ]
        leg = create_tube_along_points(f"{name}_leg_{sname}", pts, leg_mat, segs=26, subdiv=1)
        assign_weights(leg, trouser_leg_weights(sname))
        parts.append(leg)
    return parts


def bust_offset(x, z, sa, amp=0.044):
    if sa >= -0.06:
        return 0.0
    dy = 0.0
    for sx in (1.0, -1.0):
        dx = (x - sx * 0.064) / 0.072
        dz = (z - 1.195) / 0.076
        d2 = dx * dx + dz * dz
        if d2 < 1.0:
            dy -= ((1.0 - d2) ** 1.85) * amp
    return dy


# ============================================================
# 4. SIX UNIQUE BATCH 12 FASHION TOPS
# ============================================================

# ------------------------------------------------------------
# DESIGN 01: 12-01 OFF-SHOULDER TOP (Deep Burgundy Ruffle Flounce + Cream Jeans)
# ------------------------------------------------------------
def build_fashion_01_off_shoulder():
    name = "fashion_01_off_shoulder"
    parts = []

    # 1. Cream/ivory high-waisted straight jeans
    parts.extend(build_high_waist_jeans(name, MAT_CREAM_JEANS_Y, MAT_CREAM_JEANS_L, z_waist=0.985, thigh_scale=0.99, calf_scale=0.97, ankle_scale=0.94))

    # 2. Fitted burgundy off-shoulder bodice (z=0.968 -> straight off-shoulder neckline at z=1.258, bare shoulders!)
    bod_sec = [
        (0.968, 0.0, -0.003, 0.140, 0.097, 0.010, 0.010),
        (1.035, 0.0, -0.004, 0.132, 0.092, 0.007, 0.010),
        (1.115, 0.0, -0.005, 0.144, 0.100, 0.007, 0.012),
        (1.195, 0.0, -0.007, 0.156, 0.108, 0.008, 0.016),
        (1.258, 0.0, -0.005, 0.158, 0.100, 0.007, 0.012),
    ]

    def sculpt_bod(x, y, z, ca, sa):
        y += bust_offset(x, z, sa, amp=0.045)
        return (x, y, z)

    bod = create_loft_mesh(f"{name}_bodice", bod_sec, MAT_01_BURGUNDY, segs=64, subdiv=1, sculpt_fn=sculpt_bod)
    assign_weights(bod, torso_weights)
    parts.append(bod)

    # 3. Elastic gathered off-shoulder neckline band wrapping smoothly around upper chest, upper arms, and back!
    band_sec = [
        (1.246, 0.0, -0.003, 0.222, 0.114, 0.010, 0.016),
        (1.256, 0.0, -0.003, 0.225, 0.116, 0.010, 0.016),
        (1.266, 0.0, -0.003, 0.218, 0.112, 0.010, 0.015),
    ]

    def sculpt_band(x, y, z, ca, sa):
        y += bust_offset(x, z, sa, amp=0.032)
        ang = math.atan2(y, x)
        gather = math.sin(ang * 28.0) * 0.004
        return (x * (1.0 + gather), y * (1.0 + gather), z)

    band = create_loft_mesh(f"{name}_elastic_band", band_sec, MAT_01_BURGUNDY, segs=72, subdiv=1, sculpt_fn=sculpt_band)

    def off_shoulder_weights(co):
        x = abs(co.x)
        if x > 0.148:
            side = "L" if co.x >= 0 else "R"
            t = smoothstep(0.148, 0.215, x)
            return {"Chest": 1.0 - t * 0.72, f"UpperArm_{side}": t * 0.72}
        return {"Chest": 1.0}

    assign_weights(band, off_shoulder_weights)
    parts.append(band)

    # 4. Wide 3D Ruffled Flounce sweeping over chest, upper arms, and back (z=1.138 -> 1.262) with rich pleats!
    flounce_sec = [
        (1.138, 0.0, -0.002, 0.268, 0.158, 0.018, 0.026),
        (1.175, 0.0, -0.003, 0.256, 0.148, 0.015, 0.022),
        (1.215, 0.0, -0.003, 0.240, 0.134, 0.012, 0.019),
        (1.258, 0.0, -0.003, 0.222, 0.116, 0.010, 0.016),
    ]

    def sculpt_flounce(x, y, z, ca, sa):
        y += bust_offset(x, z, sa, amp=0.036)
        t = smoothstep(1.258, 1.138, z)
        ang = math.atan2(y, x)
        # Lush multi-harmonic vertical ruffle waves all around chest, arms, and back
        wave = (math.sin(ang * 18.0) * 0.068 + math.sin(ang * 36.0 + 0.5) * 0.018) * (0.18 + 0.82 * (t ** 0.78))
        z_scallop = math.cos(ang * 18.0) * 0.011 * t
        return (x * (1.0 + wave), y * (1.0 + wave), z + z_scallop)

    flounce = create_loft_mesh(f"{name}_ruffle_flounce", flounce_sec, MAT_01_BURGUNDY, segs=96, subdiv=1, sculpt_fn=sculpt_flounce)

    def flounce_weights(co):
        x = abs(co.x)
        t_bot = smoothstep(1.24, 1.138, co.z)
        base = off_shoulder_weights(co)
        # Gentle outward flutter on lower flounce edge
        if t_bot < 0.01:
            return base
        ang = math.atan2(co.y, co.x)
        wf = max(0.0, -math.sin(ang)) ** 1.4
        wb = max(0.0, math.sin(ang)) ** 1.4
        wl = max(0.0, math.cos(ang)) ** 1.4
        wr = max(0.0, -math.cos(ang)) ** 1.4
        ws = max(1e-5, wf + wb + wl + wr)
        pt = t_bot * 0.20
        res = {k: v * (1.0 - pt) for k, v in base.items()}
        res["Skirt_Front"] = res.get("Skirt_Front", 0.0) + pt * wf / ws
        res["Skirt_Back"] = res.get("Skirt_Back", 0.0) + pt * wb / ws
        res["Skirt_L"] = res.get("Skirt_L", 0.0) + pt * wl / ws
        res["Skirt_R"] = res.get("Skirt_R", 0.0) + pt * wr / ws
        return res

    assign_weights(flounce, flounce_weights)
    parts.append(flounce)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 02: 12-02 ONE-SHOULDER TOP (Dusty Rose Asymmetric + Long Cape Drape + Black Jeans)
# ------------------------------------------------------------
def build_fashion_02_one_shoulder():
    name = "fashion_02_one_shoulder"
    parts = []

    # 1. Sleek black high-waisted jeans
    parts.extend(build_high_waist_jeans(name, MAT_BLACK_JEANS_Y, MAT_BLACK_JEANS_L, z_waist=0.985, thigh_scale=0.96, calf_scale=0.92, ankle_scale=0.88))

    # 2. Asymmetric One-Shoulder Dusty Rose Bodice:
    #    - Covers Sishna's RIGHT shoulder (x < 0, viewer's left in front view, viewer's right in back view)
    #    - Leaves Sishna's LEFT shoulder (x > 0) completely exposed with a diagonal neckline!
    #    - Soft ruched waist draping + asymmetric pointed back hem!
    one_sec = [
        (0.955, 0.0, -0.002, 0.146, 0.100, 0.012, 0.010),
        (1.015, 0.0, -0.004, 0.135, 0.094, 0.008, 0.010),
        (1.095, 0.0, -0.005, 0.143, 0.100, 0.007, 0.012),
        (1.185, 0.0, -0.007, 0.155, 0.108, 0.008, 0.016),
        (1.255, 0.0, -0.004, 0.156, 0.096, 0.007, 0.011),
        (1.318, 0.0, -0.001, 0.154, 0.082, 0.005, 0.006),
        (1.352, 0.0,  0.001, 0.132, 0.070, 0.003, 0.004),
    ]

    def sculpt_one_shoulder(x, y, z, ca, sa):
        y += bust_offset(x, z, sa, amp=0.044)
        # Diagonal asymmetric neckline: high over RIGHT shoulder (ca < 0), sloping down under LEFT arm (ca > 0)!
        if z > 1.18:
            t_top = smoothstep(1.18, 1.352, z)
            # Slope down smoothly from right shoulder (ca=-0.7 -> dip 0) to left underarm (ca=+0.9 -> dip 0.155)
            slope_t = smoothstep(-0.55, 0.85, ca)
            # Keep right shoulder strap band clean (width ~ 0.055 around x=-0.10) and scoop gently near neck center
            neck_scoop = 0.055 * math.exp(-((ca + 0.05) / 0.38) ** 2)
            z -= (0.145 * slope_t + neck_scoop) * t_top
            # Pull outer left edge smoothly inward to sit cleanly under left arm
            if ca > 0.35:
                x *= (1.0 - 0.06 * smoothstep(0.35, 1.0, ca) * t_top)
        # Subtle horizontal waist ruching ripples
        if 0.96 < z < 1.15:
            ruche = math.sin(z * 110.0 + x * 12.0) * 0.0032
            x *= (1.0 + ruche)
            y *= (1.0 + ruche)
        # Asymmetric pointed back tail on left-back (matching reference collage back view!)
        if z < 1.01 and sa > 0.15:
            t_hem = smoothstep(1.01, 0.955, z)
            point = math.exp(-(((ca - 0.45) / 0.55) ** 2)) * smoothstep(0.15, 0.70, sa)
            z -= 0.068 * point * t_hem
        return (x, y, z)

    bodice = create_loft_mesh(f"{name}_asym_bodice", one_sec, MAT_02_ROSE, segs=72, subdiv=1, sculpt_fn=sculpt_one_shoulder)
    assign_weights(bodice, lambda co: ruffle_flow_weights(co, phys_scale=0.14, z_top=1.00, z_bot=0.89))
    parts.append(bodice)

    # 3. Clean 3D Right-Shoulder Strap Band anchoring the top of the one-shoulder & cape seamlessly over right shoulder
    strap_pts = [
        ((-0.105, -0.062, 1.295), 0.022, 0.0055),
        ((-0.114, -0.032, 1.334), 0.024, 0.0055),
        ((-0.118,  0.004, 1.356), 0.024, 0.0055),
        ((-0.114,  0.040, 1.338), 0.024, 0.0055),
        ((-0.108,  0.072, 1.292), 0.022, 0.0055),
    ]
    r_strap = create_tube_along_points(f"{name}_right_strap", strap_pts, MAT_02_ROSE, segs=16, cap_start=True, cap_end=True, subdiv=1)
    assign_weights(r_strap, torso_weights)
    parts.append(r_strap)

    # 4. Dramatic Long Flowing Draped Cape-Sleeve hanging from Sishna's Right Shoulder down past hip/thigh (z=1.34 -> z=0.64)!
    #    Matches front/back/side collage views: gathers cleanly at right shoulder cap, billows softly outside right arm/back,
    #    and tapers to an elegant asymmetric diagonal pointed hem!
    n_rows = 14
    n_cols = 14
    cape_rows = []
    for ri in range(n_rows):
        v = ri / float(n_rows - 1)  # 0 at shoulder top -> 1 at flowing lower tip
        z_base = 1.345 - v * 0.640  # 1.345 down to 0.705 (outer edge dips even lower to 0.635)
        row = []
        for ci in range(n_cols):
            u = ci / float(n_cols - 1)  # 0 = inner back edge -> 1 = outer arm/side drape edge
            # Arc wrapping from upper back (x=-0.08, y=+0.09) around outer right deltoid/arm (x=-0.24, y=+0.03)
            ang = math.radians(100.0 + u * 88.0)  # +Y back toward -X right side
            ca, sa = math.cos(ang), math.sin(ang)
            rx = 0.152 + 0.112 * (v ** 0.72) + 0.018 * math.sin(u * math.pi)
            ry = 0.095 + 0.064 * (v ** 0.78)
            cx = -0.048 - 0.035 * v
            cy = 0.022 + 0.025 * v
            # Organic vertical silk-jersey drape folds
            fold = (math.sin(u * math.pi * 4.0) * 0.014 + math.sin(u * math.pi * 8.0 + 0.4) * 0.005) * (0.20 + 0.80 * v)
            x = cx + (rx + fold) * ca
            y = cy + (ry + fold) * sa
            # Asymmetric pointed cape hem: outer edge (u->1) sweeps longer down to mid-thigh!
            z_mod = z_base - 0.075 * (u ** 1.3) * (v ** 1.5)
            row.append((x, y, z_mod))
        cape_rows.append(row)

    cape = create_ribbon_sheet(f"{name}_cape_drape", cape_rows, MAT_02_ROSE, subdiv=1)
    assign_weights(cape, lambda co: drape_cape_weights(co, z_top=1.30, z_bot=0.68))
    parts.append(cape)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 03: 12-03 CORSET-STYLE TOP (Lavender Boned Sweetheart Corset + Lace-Up Back + Blue Jeans)
# ------------------------------------------------------------
def build_fashion_03_corset_top():
    name = "fashion_03_corset_top"
    parts = []

    # 1. Medium-blue high-waisted straight-leg denim jeans
    parts.extend(build_high_waist_jeans(name, MAT_BLUE_JEANS_Y, MAT_BLUE_JEANS_L, z_waist=0.985, thigh_scale=0.99, calf_scale=0.97, ankle_scale=0.94))

    # 2. Structured Strapless Sweetheart Lavender Corset (open center-back lacing slit!)
    #    Panel wraps from back-left lacing edge (+pi/2 - 0.22) around front (-pi/2) to back-right lacing edge (+pi/2 + 0.22)
    #    Wait: in standard atan2, front = -pi/2, back = +pi/2.
    #    So an open arc from ang_start = +pi/2 + 0.22 around through +pi, +1.5*pi (front), +2*pi to +2.5*pi - 0.22
    #    leaves a crisp 0.44 rad open lacing V-channel cleanly at center back (+pi/2)!
    corset_sec = [
        (0.982, 0.0, -0.003, 0.139, 0.095, 0.008, 0.010),
        (1.035, 0.0, -0.004, 0.130, 0.090, 0.007, 0.010),
        (1.105, 0.0, -0.005, 0.141, 0.097, 0.007, 0.012),
        (1.185, 0.0, -0.007, 0.155, 0.107, 0.008, 0.016),
        (1.248, 0.0, -0.005, 0.154, 0.100, 0.007, 0.013),
    ]

    def sculpt_corset(x, y, z, ca, sa, u):
        y += bust_offset(x, z, sa, amp=0.048)
        # Sweetheart neckline at top (z near 1.248): rises over bust cups (|x|~0.065), dips at center sternum (x~0) & back!
        t_top = smoothstep(1.15, 1.248, z)
        if sa < -0.15:
            cup_peak = 0.022 * math.exp(-(((abs(x) - 0.065) / 0.044) ** 2))
            center_dip = -0.038 * math.exp(-((x / 0.032) ** 2))
            z += (cup_peak + center_dip) * t_top * smoothstep(-0.15, -0.65, sa)
        elif sa > 0.10:
            # Straight lower corset back line (z ~ 1.215)
            z -= 0.032 * t_top * smoothstep(0.10, 0.55, sa)
        # Pointed Basque V-hem at front bottom (dips cleanly over jeans waistband at x=0!)
        t_bot = smoothstep(1.06, 0.982, z)
        if sa < -0.20:
            v_point = -0.042 * math.exp(-((x / 0.068) ** 2)) * smoothstep(-0.20, -0.75, sa)
            z += v_point * t_bot
        # Sculpted 3D vertical boning ridges (6 crisp vertical boning ribs!)
        rib = math.pow(max(0.0, math.cos(u * math.pi * 8.0)), 6.0) * 0.0028
        x *= (1.0 + rib * 0.8)
        y *= (1.0 + rib)
        return (x, y, z)

    corset = create_open_arc_panel(
        f"{name}_corset_body",
        corset_sec,
        math.pi * 0.5 + 0.22,
        math.pi * 2.5 - 0.22,
        MAT_03_CORSET,
        cols=64,
        subdiv=1,
        sculpt_fn=sculpt_corset,
    )
    assign_weights(corset, torso_weights)
    parts.append(corset)

    # 3. Modesty panel subtly backing the open lace-up back (recessed slightly inside the lacing cords)
    mod_sec = [
        (0.988, 0.0, -0.002, 0.134, 0.091, 0.006, 0.0),
        (1.095, 0.0, -0.003, 0.136, 0.093, 0.006, 0.0),
        (1.212, 0.0, -0.004, 0.148, 0.094, 0.006, 0.0),
    ]
    modesty = create_open_arc_panel(
        f"{name}_back_modesty", mod_sec, math.pi * 0.5 - 0.26, math.pi * 0.5 + 0.26, MAT_03_RIBBON, cols=16, subdiv=1
    )
    assign_weights(modesty, torso_weights)
    parts.append(modesty)

    # 4. Crisp 3D Back Grommets/Eyelets + Crisscrossed Satin Corset Lacing Cords + Hanging Bow Ribbons!
    lace_zs = [1.204, 1.168, 1.132, 1.096, 1.060, 1.024, 0.994]
    lace_ys = [0.104, 0.105, 0.104, 0.102, 0.098, 0.097, 0.099]
    lace_xs = [0.032, 0.031, 0.029, 0.028, 0.027, 0.027, 0.028]
    for li, (lz, ly, lx) in enumerate(zip(lace_zs, lace_ys, lace_xs)):
        for sx in (-1.0, 1.0):
            ey = create_button_disc(f"{name}_eyelet_{li}_{int(sx)}", (sx * lx, ly, lz), 0.0036, 0.0028, MAT_SILVER_EYELET)
            assign_weights(ey, torso_weights)
            parts.append(ey)
        if li < len(lace_zs) - 1:
            lz2, ly2, lx2 = lace_zs[li + 1], lace_ys[li + 1], lace_xs[li + 1]
            # X-cross satin cords
            c1 = create_tube_along_points(
                f"{name}_cordA_{li}",
                [((lx, ly + 0.002, lz), 0.0024, 0.0018), ((0.0, (ly + ly2) * 0.5 + 0.004, (lz + lz2) * 0.5), 0.0024, 0.0018), ((-lx2, ly2 + 0.002, lz2), 0.0024, 0.0018)],
                MAT_03_RIBBON, segs=8, cap_start=True, cap_end=True, subdiv=0,
            )
            c2 = create_tube_along_points(
                f"{name}_cordB_{li}",
                [((-lx, ly + 0.002, lz), 0.0024, 0.0018), ((0.0, (ly + ly2) * 0.5 + 0.0055, (lz + lz2) * 0.5), 0.0024, 0.0018), ((lx2, ly2 + 0.002, lz2), 0.0024, 0.0018)],
                MAT_03_RIBBON, segs=8, cap_start=True, cap_end=True, subdiv=0,
            )
            assign_weights(c1, torso_weights)
            assign_weights(c2, torso_weights)
            parts.extend([c1, c2])

    # Hanging satin bow & twin trailing ribbon tails at lower back (with subtle Pallu_Trail sway!)
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        bow_pts = [
            ((0.0, 0.104, 0.992), 0.0035, 0.0025),
            ((sx * 0.022, 0.112, 1.002), 0.0050, 0.0025),
            ((sx * 0.032, 0.114, 0.990), 0.0045, 0.0025),
            ((0.0, 0.104, 0.992), 0.0035, 0.0025),
        ]
        bow = create_tube_along_points(f"{name}_bow_{sname}", bow_pts, MAT_03_RIBBON, segs=8, subdiv=1)
        assign_weights(bow, torso_weights)
        parts.append(bow)

        tail_pts = [
            ((sx * 0.005, 0.105, 0.990), 0.0038, 0.0018),
            ((sx * 0.012, 0.122, 0.935), 0.0042, 0.0018),
            ((sx * 0.016, 0.136, 0.875), 0.0045, 0.0018),
            ((sx * 0.018, 0.140, 0.825), 0.0042, 0.0016),
        ]
        tail = create_tube_along_points(f"{name}_ribbon_tail_{sname}", tail_pts, MAT_03_RIBBON, segs=8, cap_end=True, subdiv=1)
        assign_weights(tail, lambda co: ruffle_flow_weights(co, phys_scale=0.35, z_top=0.99, z_bot=0.82))
        parts.append(tail)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 04: 12-04 WRAP-STYLE TOP (Sage Green Long-Sleeve Wrap + Side/Back Bow + Cream Jeans)
# ------------------------------------------------------------
def build_fashion_04_wrap_top():
    name = "fashion_04_wrap_top"
    parts = []

    # 1. Cream/ivory high-waisted straight jeans
    parts.extend(build_high_waist_jeans(name, MAT_CREAM_JEANS_Y, MAT_CREAM_JEANS_L, z_waist=0.985, thigh_scale=0.99, calf_scale=0.97, ankle_scale=0.94))

    # 2. Inner Base Wrap Bodice (full back + shoulders + inner right-to-left diagonal front wrap panel!)
    wrap_sec = [
        (1.032, 0.0, -0.004, 0.136, 0.094, 0.007, 0.010),
        (1.105, 0.0, -0.005, 0.145, 0.100, 0.007, 0.012),
        (1.195, 0.0, -0.007, 0.157, 0.109, 0.008, 0.016),
        (1.275, 0.0, -0.004, 0.160, 0.097, 0.006, 0.010),
        (1.324, 0.0, -0.001, 0.169, 0.086, 0.005, 0.006),
        (1.348, 0.0,  0.001, 0.151, 0.074, 0.003, 0.004),
        (1.366, 0.0,  0.002, 0.091, 0.062, 0.002, 0.002),
    ]

    def sculpt_wrap_base(x, y, z, ca, sa):
        y += bust_offset(x, z, sa, amp=0.044)
        # Deep crisp V-neckline in front (dips down to z=1.125 at center sternum!)
        if z > 1.12 and sa < -0.15 and abs(x) < 0.096:
            t_top = smoothstep(1.12, 1.366, z)
            w_v = max(0.0, 1.0 - abs(x) / 0.092) * smoothstep(-0.15, -0.58, sa)
            z -= 0.215 * w_v * t_top
        # Clean shallow scoop at back neck
        if z > 1.24 and sa > 0.15 and abs(x) < 0.092:
            t_top = smoothstep(1.24, 1.366, z)
            w_b = smoothstep(0.092, 0.008, abs(x)) * smoothstep(0.15, 0.56, sa)
            z -= 0.024 * w_b * t_top
        return (x, y, z)

    wrap_base = create_loft_mesh(f"{name}_wrap_base", wrap_sec, MAT_04_SAGE, segs=68, subdiv=1, sculpt_fn=sculpt_wrap_base)
    assign_weights(wrap_base, torso_weights)
    parts.append(wrap_base)

    # 3. True Overlapping Outer 3D Front Wrap Panel (sweeping diagonally from right shoulder down to left waist tie!)
    #    Raised +4mm outside the inner wrap panel so the crisp diagonal overlap edge casts real 3D shadow!
    outer_sec = [
        (1.028, 0.0, -0.008, 0.141, 0.098, 0.005, 0.011),
        (1.105, 0.0, -0.009, 0.150, 0.104, 0.005, 0.013),
        (1.195, 0.0, -0.011, 0.161, 0.113, 0.005, 0.017),
        (1.275, 0.0, -0.008, 0.163, 0.100, 0.005, 0.011),
        (1.330, 0.0, -0.004, 0.158, 0.084, 0.004, 0.006),
    ]

    def sculpt_outer_panel(x, y, z, ca, sa, u):
        y += bust_offset(x, z, sa, amp=0.044)
        # Diagonal wrap cut: at top (z=1.33) stops at right collarbone (x=-0.06); at bottom (z=1.03) reaches left waist (x=+0.12)!
        t_z = smoothstep(1.028, 1.330, z)
        diag_x = 0.115 - t_z * 0.185
        if x > diag_x:
            # Smoothly pull excess onto the crisp diagonal wrap hem line
            x = diag_x
        return (x, y, z)

    outer_wrap = create_open_arc_panel(
        f"{name}_outer_wrap_panel", outer_sec, -math.pi * 0.92, -math.pi * 0.14, MAT_04_SAGE, cols=34, subdiv=1, sculpt_fn=sculpt_outer_panel
    )
    assign_weights(outer_wrap, torso_weights)
    parts.append(outer_wrap)

    # 4. 3D Wrap Waist Sash Band + Left-Hip Knot & Hanging Sash Tails + Center-Back Tied Bow!
    sash_sec = [
        (1.024, 0.0, -0.004, 0.142, 0.099, 0.009, 0.012),
        (1.044, 0.0, -0.004, 0.144, 0.101, 0.009, 0.012),
        (1.060, 0.0, -0.004, 0.141, 0.098, 0.009, 0.011),
    ]
    sash = create_loft_mesh(f"{name}_waist_sash", sash_sec, MAT_04_SAGE, segs=56, subdiv=1)
    assign_weights(sash, torso_weights)
    parts.append(sash)

    # Left-side front wrap knot & two hanging sash ribbons (viewer's right in front view = Sishna's left hip x > 0)
    knot_pts = [
        ((0.122, -0.056, 1.048), 0.015, 0.012),
        ((0.132, -0.062, 1.034), 0.016, 0.013),
        ((0.126, -0.058, 1.020), 0.014, 0.011),
    ]
    knot = create_tube_along_points(f"{name}_side_knot", knot_pts, MAT_04_SAGE, segs=12, cap_start=True, cap_end=True, subdiv=1)
    assign_weights(knot, torso_weights)
    parts.append(knot)

    for ti, (dx, dy, len_z) in enumerate(((0.018, -0.010, 0.185), (0.004, -0.018, 0.155))):
        st_pts = [
            ((0.128, -0.060, 1.028), 0.012, 0.004),
            ((0.142 + dx, -0.064 + dy, 0.960), 0.015, 0.004),
            ((0.154 + dx, -0.060 + dy, 1.028 - len_z), 0.017, 0.0035),
        ]
        st = create_tube_along_points(f"{name}_side_tie_{ti}", st_pts, MAT_04_SAGE, segs=10, cap_end=True, subdiv=1)
        assign_weights(st, lambda co: ruffle_flow_weights(co, phys_scale=0.34, z_top=1.02, z_bot=0.84))
        parts.append(st)

    # Back waist tied bow + twin hanging tails (matching back view in collage!)
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        bb_pts = [
            ((0.0, 0.104, 1.034), 0.008, 0.004),
            ((sx * 0.036, 0.118, 1.048), 0.014, 0.005),
            ((sx * 0.052, 0.122, 1.028), 0.013, 0.005),
            ((0.0, 0.104, 1.034), 0.008, 0.004),
        ]
        bb = create_tube_along_points(f"{name}_back_bow_{sname}", bb_pts, MAT_04_SAGE, segs=10, subdiv=1)
        assign_weights(bb, torso_weights)
        parts.append(bb)

        bt_pts = [
            ((sx * 0.008, 0.106, 1.028), 0.011, 0.0035),
            ((sx * 0.020, 0.128, 0.955), 0.015, 0.0035),
            ((sx * 0.028, 0.144, 0.875), 0.018, 0.0032),
        ]
        bt = create_tube_along_points(f"{name}_back_tail_{sname}", bt_pts, MAT_04_SAGE, segs=10, cap_end=True, subdiv=1)
        assign_weights(bt, lambda co: ruffle_flow_weights(co, phys_scale=0.34, z_top=1.02, z_bot=0.87))
        parts.append(bt)

    # 5. Long Slightly-Bloused Sleeves with Gathered 3D Wrist Cuffs (down to z=0.848!)
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        aw = arm_weights(sname)
        sl_pts = [
            ((sx * 0.122,  0.002, 1.324), 0.058, 0.057),
            ((sx * 0.158,  0.002, 1.306), 0.055, 0.055),
            ((sx * 0.178,  0.003, 1.242), 0.048, 0.049),
            ((sx * 0.193,  0.004, 1.158), 0.046, 0.047),
            ((sx * 0.208,  0.005, 1.068), 0.044, 0.045),
            ((sx * 0.222,  0.000, 0.985), 0.044, 0.044),
            ((sx * 0.236, -0.006, 0.900), 0.042, 0.041),
            ((sx * 0.242, -0.009, 0.868), 0.036, 0.034),
            ((sx * 0.244, -0.010, 0.848), 0.029, 0.026),
        ]
        sl = create_tube_along_points(f"{name}_long_sleeve_{sname}", sl_pts, MAT_04_SAGE, segs=24, subdiv=1)
        assign_weights(sl, aw)
        parts.append(sl)

        cuff_pts = [
            ((sx * 0.242, -0.009, 0.866), 0.032, 0.029),
            ((sx * 0.244, -0.010, 0.854), 0.031, 0.028),
            ((sx * 0.245, -0.010, 0.844), 0.030, 0.027),
        ]
        cuff = create_tube_along_points(f"{name}_wrist_cuff_{sname}", cuff_pts, MAT_04_SAGE, segs=20, subdiv=1)
        assign_weights(cuff, aw)
        parts.append(cuff)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 05: 12-05 HALTER-NECK TOP (Cream Keyhole Halter + Open Back + V-Hem + Black Jeans)
# ------------------------------------------------------------
def build_fashion_05_halter_top():
    name = "fashion_05_halter_top"
    parts = []

    # 1. Black high-waisted jeans
    parts.extend(build_high_waist_jeans(name, MAT_BLACK_JEANS_Y, MAT_BLACK_JEANS_L, z_waist=0.985, thigh_scale=0.97, calf_scale=0.94, ankle_scale=0.90))

    # 2. Lower Halter Bodice wrapping front & lower back (z=1.015 -> z=1.240 in front, z=1.135 in back, open upper back!)
    #    Includes the signature POINTED INVERTED-V BACK HEM (dips to z=0.945 at center back!)
    lower_sec = [
        (1.012, 0.0, -0.004, 0.138, 0.095, 0.008, 0.010),
        (1.075, 0.0, -0.005, 0.143, 0.099, 0.008, 0.012),
        (1.135, 0.0, -0.006, 0.150, 0.104, 0.008, 0.014),
        (1.195, 0.0, -0.007, 0.156, 0.109, 0.008, 0.016),
        (1.242, 0.0, -0.005, 0.146, 0.102, 0.007, 0.013),
    ]

    def sculpt_halter_lower(x, y, z, ca, sa):
        y += bust_offset(x, z, sa, amp=0.045)
        # Open bare back: above z=1.135, pull back top edge smoothly down to z=1.135 so upper back & shoulders are 100% bare!
        if z > 1.125 and sa > -0.18:
            t_top = smoothstep(1.125, 1.242, z)
            w_open = smoothstep(-0.18, 0.45, sa)
            z -= 0.108 * w_open * t_top
        # Clean diagonal halter armholes along front-sides (|x| narrows upward toward halter straps!)
        if z > 1.15 and sa <= -0.10:
            t_up = smoothstep(1.15, 1.242, z)
            x *= (1.0 - 0.16 * t_up)
        # Signature pointed inverted-V hem in back (dips to z=0.945 at center back x=0, sa=+1!)
        if z < 1.07 and sa > 0.15:
            t_bot = smoothstep(1.07, 1.012, z)
            v_back = -0.068 * math.exp(-((x / 0.078) ** 2)) * smoothstep(0.15, 0.72, sa)
            z += v_back * t_bot
        return (x, y, z)

    lower_bod = create_loft_mesh(f"{name}_halter_bodice", lower_sec, MAT_05_CREAM, segs=68, subdiv=1, sculpt_fn=sculpt_halter_lower)
    assign_weights(lower_bod, torso_weights)
    parts.append(lower_bod)

    # 3. Left & Right Sculpted Front Halter Panels framing a REAL GEOMETRIC KEYHOLE CUTOUT (z=1.235..1.355)!
    #    Each panel sweeps upward from bust (x=+-0.118..+-0.002) inward to meet at the twisted halter neck (z=1.368),
    #    with generous forward clearance outside Sishna's chest & collarbones so the teardrop keyhole reads crisply!
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        n_r, n_c = 12, 10
        panel_rows = []
        for ri in range(n_r):
            v = ri / float(n_r - 1)  # 0 at bust z=1.215 -> 1 at halter neck z=1.372
            z = 1.215 + v * 0.157
            # Inner edge curves cleanly around the teardrop keyhole opening then meets at top (v->1) & bottom (v->0)
            keyhole_w = 0.020 * (math.sin(v * math.pi) ** 0.80)
            x_in = sx * (0.001 + keyhole_w)
            # Outer edge tapers smoothly from bust side (0.128) to neck side (0.048)
            x_out = sx * (0.128 * (1.0 - v) + 0.048 * v)
            row = []
            for ci in range(n_c):
                u = ci / float(n_c - 1)
                x = x_in + (x_out - x_in) * u
                # Follow exact chest/clavicle front curvature with guaranteed +14mm forward clearance!
                rx_ref = 0.160 * (1.0 - v) + 0.086 * v
                ry_ref = 0.116 * (1.0 - v) + 0.068 * v
                xn = min(0.95, abs(x) / max(0.045, rx_ref))
                y_surf = -0.008 - ry_ref * math.sqrt(max(0.06, 1.0 - xn * xn))
                y_surf += bust_offset(x, z, -0.90, amp=0.046 * (1.0 - v * 0.80))
                pleat = math.sin(u * math.pi * 4.0) * 0.0028 * (0.3 + 0.7 * v)
                row.append((x, y_surf - pleat, z))
            panel_rows.append(row)
        p_obj = create_ribbon_sheet(f"{name}_halter_panel_{sname}", panel_rows, MAT_05_CREAM, subdiv=1)
        assign_weights(p_obj, torso_weights)
        parts.append(p_obj)

    # 4. Crisp 3D Halter Neck Collar Band wrapping securely around Sishna's neck (z=1.365..1.394) + Back Neck Pearl Button!
    neck_sec = [
        (1.362, 0.0, 0.002, 0.064, 0.058, 0.002, 0.004),
        (1.378, 0.0, 0.002, 0.056, 0.053, 0.002, 0.004),
        (1.394, 0.0, 0.002, 0.051, 0.050, 0.002, 0.003),
    ]
    collar = create_loft_mesh(f"{name}_halter_collar", neck_sec, MAT_05_CREAM, segs=40, subdiv=1)
    assign_weights(collar, torso_weights)
    parts.append(collar)

    # Back neck pearl button + center-back seam buttons (matching back view in collage!)
    neck_btn = create_button_disc(f"{name}_neck_btn", (0.0, 0.056, 1.378), 0.0048, 0.0032, MAT_PEARL_BUTTON)
    assign_weights(neck_btn, torso_weights)
    parts.append(neck_btn)

    back_btn = create_button_disc(f"{name}_back_btn", (0.0, 0.107, 1.118), 0.0046, 0.0032, MAT_PEARL_BUTTON)
    assign_weights(back_btn, torso_weights)
    parts.append(back_btn)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# DESIGN 06: 12-06 RUFFLE / LAYERED TOP (Slate-Blue 3-Tier Chiffon Camisole + Crisp White Jeans)
# ------------------------------------------------------------
def build_fashion_06_ruffle_layered():
    name = "fashion_06_ruffle_layered"
    parts = []

    # 1. Crisp white high-waisted straight jeans
    parts.extend(build_high_waist_jeans(name, MAT_WHITE_JEANS_Y, MAT_WHITE_JEANS_L, z_waist=0.985, thigh_scale=0.98, calf_scale=0.96, ankle_scale=0.93))

    # 2. Inner Fitted Lining Camisole Bodice (ensures zero skin poke-through beneath airy chiffon tiers!)
    inner_sec = [
        (0.975, 0.0, -0.003, 0.144, 0.099, 0.009, 0.010),
        (1.065, 0.0, -0.005, 0.146, 0.101, 0.008, 0.012),
        (1.165, 0.0, -0.006, 0.155, 0.108, 0.008, 0.015),
        (1.248, 0.0, -0.004, 0.152, 0.098, 0.007, 0.012),
    ]

    def sculpt_cami_inner(x, y, z, ca, sa):
        y += bust_offset(x, z, sa, amp=0.044)
        t_top = smoothstep(1.14, 1.248, z)
        if sa < -0.15:
            # Front V-neck camisole scoop
            v_dip = -0.056 * math.exp(-((x / 0.048) ** 2)) * smoothstep(-0.15, -0.68, sa)
            z += v_dip * t_top
        elif sa > 0.10:
            # Low scoop camisole back
            b_dip = -0.068 * math.exp(-((x / 0.088) ** 2)) * smoothstep(0.10, 0.58, sa)
            z += b_dip * t_top
        return (x, y, z)

    inner_cami = create_loft_mesh(f"{name}_inner_cami", inner_sec, MAT_06_CHIFFON, segs=64, subdiv=1, sculpt_fn=sculpt_cami_inner)
    assign_weights(inner_cami, torso_weights)
    parts.append(inner_cami)

    # 3. Delicate 3D Spaghetti Straps arching cleanly over both shoulders from front V-peaks to scoop back!
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        sp_pts = [
            ((sx * 0.094, -0.092, 1.238), 0.0056, 0.0036),
            ((sx * 0.098, -0.056, 1.320), 0.0056, 0.0036),
            ((sx * 0.100, -0.004, 1.358), 0.0056, 0.0036),
            ((sx * 0.098,  0.044, 1.336), 0.0056, 0.0036),
            ((sx * 0.094,  0.088, 1.210), 0.0056, 0.0036),
        ]
        strap = create_tube_along_points(f"{name}_spaghetti_{sname}", sp_pts, MAT_06_CHIFFON, segs=12, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(strap, torso_weights)
        parts.append(strap)

    # 4. THREE DISTINCT OVERLAPPING 3D FLOWING CHIFFON RUFFLE TIERS!
    #    Each tier has its own radius progression, wave frequency/phase, and slight high-low sweep (longer in back)!
    tier_specs = [
        # (tier_idx, z_top, z_bot, rx_top, ry_top, rx_bot, ry_bot, wave_freq, phase, wave_amp, phys_scale)
        (1, 1.248, 1.095, 0.155, 0.103, 0.214, 0.152, 12.0, 0.0, 0.068, 0.24),
        (2, 1.130, 1.005, 0.168, 0.116, 0.228, 0.164, 14.0, 0.9, 0.074, 0.32),
        (3, 1.038, 0.920, 0.178, 0.124, 0.242, 0.176, 16.0, 1.7, 0.078, 0.40),
    ]
    for tid, z_top, z_bot, rxt, ryt, rxb, ryb, freq, phase, wamp, pscale in tier_specs:
        z_mid = 0.5 * (z_top + z_bot)
        t_sec = [
            (z_bot, 0.0,  0.002, rxb,                ryb,                0.016, 0.018),
            (z_mid, 0.0, -0.002, 0.5 * (rxt + rxb),  0.5 * (ryt + ryb),  0.012, 0.016),
            (z_top, 0.0, -0.004, rxt,                ryt,                0.008, 0.014),
        ]

        def make_tier_sculpt(_tid=tid, _zt=z_top, _zb=z_bot, _f=freq, _ph=phase, _wa=wamp):
            def _sc(x, y, z, ca, sa):
                y += bust_offset(x, z, sa, amp=0.042 if _tid == 1 else 0.018)
                t_b = smoothstep(_zt, _zb, z)
                ang = math.atan2(y, x)
                # Flowing undulating chiffon ruffles
                wave = (math.sin(ang * _f + _ph) * _wa + math.sin(ang * (_f * 2.0) + _ph * 1.3) * (_wa * 0.26)) * (0.12 + 0.88 * (t_b ** 0.72))
                x *= (1.0 + wave)
                y *= (1.0 + wave)
                # High-low back sweep (slightly longer in back matching side & back collage views)
                if sa > 0.0:
                    z -= 0.030 * (sa ** 1.4) * t_b
                # Top tier follows the camisole V-neck front & scoop back cleanly
                if _tid == 1:
                    t_u = smoothstep(_zb + 0.04, _zt, z)
                    if sa < -0.15:
                        z -= 0.056 * math.exp(-((x / 0.048) ** 2)) * smoothstep(-0.15, -0.68, sa) * t_u
                    elif sa > 0.10:
                        z -= 0.068 * math.exp(-((x / 0.088) ** 2)) * smoothstep(0.10, 0.58, sa) * t_u
                # Soft organic hem undulation
                z += math.cos(ang * _f + _ph) * 0.009 * t_b
                return (x, y, z)
            return _sc

        tier_obj = create_loft_mesh(f"{name}_tier_{tid}", t_sec, MAT_06_CHIFFON, segs=88, subdiv=1, sculpt_fn=make_tier_sculpt())
        assign_weights(tier_obj, lambda co, _ps=pscale, _zt=z_top, _zb=z_bot: ruffle_flow_weights(co, phys_scale=_ps, z_top=_zt, z_bot=_zb))
        parts.append(tier_obj)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# Build all 6 unique Batch 12 Fashion Tops!
outfit_01 = build_fashion_01_off_shoulder()
outfit_02 = build_fashion_02_one_shoulder()
outfit_03 = build_fashion_03_corset_top()
outfit_04 = build_fashion_04_wrap_top()
outfit_05 = build_fashion_05_halter_top()
outfit_06 = build_fashion_06_ruffle_layered()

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
print(f"Exported Batch 12 Fashion Tops GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 5. RENDER BALANCED STUDIO 3D THUMBNAILS (3x2 ATLAS)
# ============================================================
OUTFIT_NAMES = [
    "fashion_01_off_shoulder",
    "fashion_02_one_shoulder",
    "fashion_03_corset_top",
    "fashion_04_wrap_top",
    "fashion_05_halter_top",
    "fashion_06_ruffle_layered",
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

world = bpy.data.worlds.new("FashionTopsThumbWorld")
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
    if o.type == 'MESH' and o.name.startswith("fashion_"):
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
print(f"Saved Batch 12 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")
