"""
Build Batch 22 — Nightwear and Loungewear (6 unique, wearable, fully rigged 3D outfits)
into assets/models/clothing/batch22_nightwear_loungewear.glb,
and render studio-lit 3D thumbnails into assets/ui/nightwear_loungewear_batch22_thumbs.png.

Six Unique Designs (matching Batch 22 reference collage):
1. 22-01 Traditional Cotton Nightgown (nightwear_22_01_cotton_nightgown):
   Cream/off-white ankle-length woven cotton nightgown with delicate red/pink floral sprig print,
   round neckline with crisp red piping, front & back gathered yokes with red piping,
   short front button placket with red piping and buttons, and relaxed short sleeves.
2. 22-02 Modern Nightdress (nightwear_22_02_modern_nightdress):
   Soft lavender/lilac knee-length cotton-jersey nightdress with subtle white scatter print,
   round crew neckline with 3-button front placket, short sleeves, and a gathered ruffle flounce hem.
3. 22-03 Pyjama and Shirt Set (nightwear_22_03_pyjama_shirt_set):
   Soft blush-pink two-piece cotton pyjama set with delicate white pin-dot floral print,
   notched-collar button-down long-sleeve shirt with left chest pocket and crisp white contrast piping
   on collar, placket, pocket, and cuffs, paired with matching straight-leg pyjama trousers with piped cuffs.
4. 22-04 Lounge T-shirt and Shorts (nightwear_22_04_lounge_tshirt_shorts):
   Heather-grey relaxed short-sleeve cotton-jersey T-shirt with crisp white "RELAX" chest print,
   paired with soft pastel-pink elastic-waist lounge shorts with front drawstring bow and ruffled hem.
5. 22-05 Co-ord Lounge Set (nightwear_22_05_coord_lounge_set):
   Sage-green soft melange-knit two-piece lounge co-ord with relaxed scoop-neck short-sleeve top
   and matching high-waisted wide-leg drawstring lounge trousers.
6. 22-06 Robe-style Nightwear (nightwear_22_06_robe_nightwear):
   Soft powder-blue rose-floral wrap robe with plush shawl collar, waist tie belt with knot & long
   draped ties, three-quarter kimono sleeves, and twin front patch pockets, worn over a matching inner slip.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter, ImageFont

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/batch22_nightwear_tex"
TMP_THUMBS = "/tmp/batch22_nightwear_thumbs"
OUT_GLB = "/workspace/assets/models/clothing/batch22_nightwear_loungewear.glb"
OUT_ATLAS = "/workspace/assets/ui/nightwear_loungewear_batch22_thumbs.png"
SISHNA_GLB = "/workspace/assets/models/sishna.glb"

os.makedirs(TMP_TEX, exist_ok=True)
os.makedirs(TMP_THUMBS, exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(OUT_ATLAS), exist_ok=True)


# ============================================================
# 0. PROCEDURAL PBR SOFT NIGHTWEAR FABRIC TEXTURE MAPS
# ============================================================
def value_noise_2d(h, w, scale_y, scale_x, seed=42):
    rng = np.random.default_rng(seed)
    gh = max(2, int(scale_y))
    gw = max(2, int(scale_x))
    grid = rng.random((gh, gw), dtype=np.float32)
    img = Image.fromarray((grid * 255).astype(np.uint8), mode="L").resize((w, h), Image.BICUBIC)
    return np.asarray(img, dtype=np.float32) / 255.0


def height_to_normal_png(height_arr, out_path, strength=0.95):
    gy, gx = np.gradient(height_arr)
    nx = -gx * strength
    ny = gy * strength
    nz = np.ones_like(height_arr)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    r = np.clip((nx / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    g = np.clip((ny / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    b = np.clip((nz / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    Image.fromarray(np.stack([r, g, b], axis=-1), mode="RGB").save(out_path)


def make_cotton_weave(h, w, pitch=4.2, seed=22001):
    """Fine breathable plain-woven cotton crosshatch texture."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    warp = np.sin(xx * (2.0 * math.pi / pitch)) * 0.5 + 0.5
    weft = np.sin(yy * (2.0 * math.pi / pitch)) * 0.5 + 0.5
    weave = warp * 0.5 + weft * 0.5
    micro = value_noise_2d(h, w, 160, 160, seed=seed)
    return np.clip(weave * 0.52 + micro * 0.48, 0.0, 1.0)


def make_jersey_knit(h, w, seed=22011):
    """Soft combed cotton-jersey / modal knit texture."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    knit = (np.sin(xx * 5.2) * 0.5 + 0.5) * 0.55 + (np.sin(yy * 4.4 + np.sin(xx * 5.2) * 0.4) * 0.5 + 0.5) * 0.45
    micro = value_noise_2d(h, w, 150, 150, seed=seed)
    return np.clip(knit * 0.50 + micro * 0.50, 0.0, 1.0)


def make_heather_knit(h, w, seed=22021):
    """Melange heathered jersey knit with subtle multi-tone cotton flecking."""
    base = make_jersey_knit(h, w, seed=seed)
    fleck_fine = value_noise_2d(h, w, 240, 120, seed=seed + 3)
    fleck_med = value_noise_2d(h, w, 70, 48, seed=seed + 7)
    return np.clip(base * 0.42 + fleck_fine * 0.36 + fleck_med * 0.22, 0.0, 1.0)


def save_pbr_maps(
    key,
    img,
    detail_mask_img,
    weave,
    rough_base=0.82,
    detail_rough=0.74,
    normal_strength=0.85,
    tex_size=512,
    rough_min=0.52,
    rough_max=0.96,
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

    h_comb = np.clip(w_arr * 0.55 + d_arr * 0.45, 0.0, 1.0)
    height_to_normal_png(h_comb, os.path.join(TMP_TEX, normal_file), strength=normal_strength)

    rough = np.clip(
        rough_base * (1.0 - d_arr * 0.40) + detail_rough * (d_arr * 0.40) + (0.5 - w_arr) * 0.06,
        rough_min,
        rough_max,
    )
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(os.path.join(TMP_TEX, rough_file))
    return albedo_file, normal_file, rough_file


def make_solid_soft_tex(key, rgb, kind="cotton", rough_base=0.82, seed=22100, heather_amp=0.0):
    W, H = 512, 512
    if kind == "heather":
        weave = make_heather_knit(H, W, seed=seed)
    elif kind == "jersey":
        weave = make_jersey_knit(H, W, seed=seed)
    else:
        weave = make_cotton_weave(H, W, seed=seed)
    soft = value_noise_2d(H, W, 22, 22, seed=seed + 1) - 0.5
    amp = 8.0 + heather_amp
    r = rgb[0] + (weave - 0.5) * amp + soft * 5.0
    g = rgb[1] + (weave - 0.5) * amp + soft * 5.0
    b = rgb[2] + (weave - 0.5) * amp + soft * 5.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    emb = Image.new("L", (W, H), 24)
    return save_pbr_maps(key, img, emb, weave, rough_base=rough_base, detail_rough=rough_base - 0.06, normal_strength=0.82, tex_size=512)


def make_01_cream_floral_cotton_tex(key="nw22_01_cream_floral", size=512):
    """Cream/off-white woven cotton with delicate scattered red/coral-pink floral sprigs & tiny sage leaves."""
    W, H = size, size
    weave = make_cotton_weave(H, W, seed=22101)
    soft = value_noise_2d(H, W, 24, 24, seed=22102) - 0.5
    r = 244.0 + (weave - 0.5) * 6.5 + soft * 4.0
    g = 238.0 + (weave - 0.5) * 6.5 + soft * 4.0
    b = 230.0 + (weave - 0.5) * 6.0 + soft * 3.5
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 22)
    ed = ImageDraw.Draw(emb)

    rng = np.random.default_rng(22109)
    # Seamless tiled scatter of delicate tiny rose-red floral sprigs
    grid_n = 7
    cell = W / grid_n
    for gy in range(grid_n):
        for gx in range(grid_n):
            cx = int((gx + 0.25 + rng.random() * 0.50) * cell) % W
            cy = int((gy + 0.25 + rng.random() * 0.50) * cell) % H
            ang = rng.random() * math.pi * 2.0
            scale = 0.85 + rng.random() * 0.35
            is_crimson = rng.random() > 0.35
            petal_col = (188, 66, 76, 225) if is_crimson else (216, 118, 124, 220)
            center_col = (232, 182, 112, 235)
            leaf_col = (128, 146, 114, 200)

            for ox in (-W, 0, W):
                for oy in (-H, 0, H):
                    px = cx + ox
                    py = cy + oy
                    if px < -24 or px > W + 24 or py < -24 or py > H + 24:
                        continue
                    # Tiny stem & 2 leaves
                    sx2 = px + int(math.cos(ang + 1.4) * 11 * scale)
                    sy2 = py + int(math.sin(ang + 1.4) * 11 * scale)
                    d.line([(px, py), (sx2, sy2)], fill=leaf_col, width=2)
                    lx1 = px + int(math.cos(ang + 0.8) * 7 * scale)
                    ly1 = py + int(math.sin(ang + 0.8) * 7 * scale)
                    d.ellipse([lx1 - 4, ly1 - 2, lx1 + 4, ly1 + 2], fill=leaf_col)
                    lx2 = px + int(math.cos(ang + 2.1) * 7 * scale)
                    ly2 = py + int(math.sin(ang + 2.1) * 7 * scale)
                    d.ellipse([lx2 - 3, ly2 - 2, lx2 + 3, ly2 + 2], fill=leaf_col)
                    # 5 tiny petals (richer crimson-rose for clear visibility)
                    for p in range(5):
                        pa = ang + p * (2.0 * math.pi / 5.0)
                        bx = px + int(math.cos(pa) * 5.2 * scale)
                        by = py + int(math.sin(pa) * 5.2 * scale)
                        pr = max(2, int(3.8 * scale))
                        d.ellipse([bx - pr, by - pr, bx + pr, by + pr], fill=petal_col)
                        ed.ellipse([bx - pr, by - pr, bx + pr, by + pr], fill=70)
                    d.ellipse([px - 2, py - 2, px + 2, py + 2], fill=center_col)
                    # Small companion bud nearby
                    bud_x = px + int(math.cos(ang - 0.9) * 11 * scale)
                    bud_y = py + int(math.sin(ang - 0.9) * 11 * scale)
                    d.ellipse([bud_x - 3, bud_y - 3, bud_x + 3, bud_y + 3], fill=(198, 76, 86, 225))

    return save_pbr_maps(key, img, emb, weave, rough_base=0.84, detail_rough=0.78, normal_strength=0.78, tex_size=size)


def make_02_lavender_scatter_tex(key="nw22_02_lavender_scatter", size=512):
    """Soft pastel lavender/lilac cotton-jersey with subtle white scatter micro-hearts/florets."""
    W, H = size, size
    weave = make_jersey_knit(H, W, seed=22201)
    soft = value_noise_2d(H, W, 24, 24, seed=22202) - 0.5
    r = 196.0 + (weave - 0.5) * 7.5 + soft * 5.0
    g = 174.0 + (weave - 0.5) * 7.0 + soft * 4.5
    b = 216.0 + (weave - 0.5) * 7.5 + soft * 5.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 22)
    ed = ImageDraw.Draw(emb)

    rng = np.random.default_rng(22209)
    grid_n = 7
    cell = W / grid_n
    for gy in range(grid_n):
        for gx in range(grid_n):
            cx = int((gx + 0.22 + rng.random() * 0.56) * cell) % W
            cy = int((gy + 0.22 + rng.random() * 0.56) * cell) % H
            kind = int(rng.integers(0, 3))
            col = (250, 246, 254, 215)
            for ox in (-W, 0, W):
                for oy in (-H, 0, H):
                    px, py = cx + ox, cy + oy
                    if px < -16 or px > W + 16 or py < -16 or py > H + 16:
                        continue
                    if kind == 0:
                        # Soft tiny white heart/blossom
                        d.ellipse([px - 5, py - 5, px, py], fill=col)
                        d.ellipse([px, py - 5, px + 5, py], fill=col)
                        d.polygon([(px - 5, py - 1), (px + 5, py - 1), (px, py + 5)], fill=col)
                        ed.ellipse([px - 5, py - 5, px + 5, py + 5], fill=62)
                    elif kind == 1:
                        # Delicate 4-petal white floret
                        for dx, dy in ((-4, 0), (4, 0), (0, -4), (0, 4)):
                            d.ellipse([px + dx - 2, py + dy - 2, px + dx + 2, py + dy + 2], fill=col)
                        ed.ellipse([px - 5, py - 5, px + 5, py + 5], fill=58)
                    else:
                        # Soft white polka dot
                        d.ellipse([px - 3, py - 3, px + 3, py + 3], fill=(250, 246, 254, 190))
                        ed.ellipse([px - 3, py - 3, px + 3, py + 3], fill=50)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.80, detail_rough=0.74, normal_strength=0.76, tex_size=size)


def make_03_blush_pyjama_tex(key="nw22_03_blush_pyjama", size=512):
    """Soft blush-pink woven cotton pyjama fabric with delicate white pin-dot & micro-blossom scatter."""
    W, H = size, size
    weave = make_cotton_weave(H, W, seed=22301)
    soft = value_noise_2d(H, W, 22, 22, seed=22302) - 0.5
    r = 236.0 + (weave - 0.5) * 7.0 + soft * 4.5
    g = 182.0 + (weave - 0.5) * 6.5 + soft * 4.0
    b = 194.0 + (weave - 0.5) * 6.5 + soft * 4.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 22)
    ed = ImageDraw.Draw(emb)

    rng = np.random.default_rng(22309)
    grid_n = 11
    cell = W / grid_n
    for gy in range(grid_n):
        for gx in range(grid_n):
            cx = int((gx + 0.25 + rng.random() * 0.50) * cell) % W
            cy = int((gy + 0.25 + rng.random() * 0.50) * cell) % H
            for ox in (-W, 0, W):
                for oy in (-H, 0, H):
                    px, py = cx + ox, cy + oy
                    if px < -10 or px > W + 10 or py < -10 or py > H + 10:
                        continue
                    if (gx + gy) % 2 == 0:
                        d.ellipse([px - 2, py - 2, px + 2, py + 2], fill=(252, 246, 248, 205))
                        ed.ellipse([px - 2, py - 2, px + 2, py + 2], fill=55)
                    else:
                        d.ellipse([px - 3, py - 2, px + 3, py + 2], fill=(252, 244, 246, 175))
                        d.ellipse([px - 2, py - 3, px + 2, py + 3], fill=(252, 244, 246, 175))
                        ed.ellipse([px - 3, py - 3, px + 3, py + 3], fill=52)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.76, detail_rough=0.70, normal_strength=0.76, tex_size=size)


def make_04_heather_relax_tee_tex(key="nw22_04_relax_tee", size=512):
    """
    Heather-grey cotton jersey with crisp white 'RELAX' chest typography!
    In create_loft_mesh: u=0.50 is center front (y<0), u increases left->right as viewed from front;
    v=0 is bottom hem (y=H in PIL), v=1 is top neckline (y=0 in PIL).
    For z in [0.892, 1.352], chest z=1.225 -> v = 0.724 -> PIL y = 0.276 * H.
    """
    W, H = size, size
    weave = make_heather_knit(H, W, seed=22401)
    soft = value_noise_2d(H, W, 28, 28, seed=22402) - 0.5
    r = 158.0 + (weave - 0.5) * 20.0 + soft * 6.0
    g = 162.0 + (weave - 0.5) * 20.0 + soft * 6.0
    b = 168.0 + (weave - 0.5) * 20.0 + soft * 6.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 24)

    font_candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/workspace/assets/fonts/VarelaRound-Regular.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
    font = None
    for fp in font_candidates:
        if os.path.exists(fp):
            try:
                font = ImageFont.truetype(fp, 56)
                break
            except Exception:
                pass
    if font is None:
        font = ImageFont.load_default()

    # Draw crisp white 'RELAX' centered on front chest (u=0.50, y~0.285*H)
    text = "RELAX"
    cx = int(W * 0.50)
    cy = int(H * 0.295)
    bbox = d.textbbox((0, 0), text, font=font)
    th = bbox[3] - bbox[1]
    spacing = 4
    char_widths = [d.textbbox((0, 0), ch, font=font)[2] - d.textbbox((0, 0), ch, font=font)[0] for ch in text]
    total_w = sum(char_widths) + spacing * (len(text) - 1)
    pad = 16
    txt_img = Image.new("RGBA", (total_w + pad * 2, th + pad * 2), (0, 0, 0, 0))
    td = ImageDraw.Draw(txt_img, "RGBA")
    cur_x = pad
    for idx, ch in enumerate(text):
        for ox, oy in ((0, 0), (1, 0), (0, 1)):
            td.text((cur_x + ox, pad - bbox[1] + oy), ch, font=font, fill=(252, 253, 255, 255))
        cur_x += char_widths[idx] + spacing
    # Torso circ (~0.95m) vs height (~0.46m) -> squash X to ~0.58 so letters look naturally proportioned on chest
    scaled_w = max(24, int(txt_img.width * 0.56))
    scaled_h = max(18, int(txt_img.height * 0.96))
    txt_scaled = txt_img.resize((scaled_w, scaled_h), Image.LANCZOS)
    img.paste(txt_scaled, (cx - scaled_w // 2, cy - scaled_h // 2), txt_scaled)

    alpha_mask = txt_scaled.split()[3]
    emb.paste(Image.new("L", txt_scaled.size, 96), (cx - scaled_w // 2, cy - scaled_h // 2), alpha_mask)

    return save_pbr_maps(key, img, emb, weave, rough_base=0.84, detail_rough=0.66, normal_strength=0.82, tex_size=size)


def make_06_powder_blue_floral_robe_tex(key="nw22_06_blue_floral_robe", size=512):
    """Soft powder-blue woven viscose/cotton with romantic peach-pink rose bouquets & sage leaves."""
    W, H = size, size
    weave = make_cotton_weave(H, W, pitch=3.8, seed=22601)
    soft = value_noise_2d(H, W, 24, 24, seed=22602) - 0.5
    r = 166.0 + (weave - 0.5) * 7.0 + soft * 5.0
    g = 188.0 + (weave - 0.5) * 7.0 + soft * 5.0
    b = 206.0 + (weave - 0.5) * 7.5 + soft * 5.5
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    emb = Image.new("L", (W, H), 20)
    ed = ImageDraw.Draw(emb)

    rng = np.random.default_rng(22609)
    # Seamless rose bouquets scattered across the powder-blue ground
    grid_n = 5
    cell = W / grid_n
    for gy in range(grid_n):
        for gx in range(grid_n):
            cx = int((gx + 0.25 + rng.random() * 0.50) * cell) % W
            cy = int((gy + 0.25 + rng.random() * 0.50) * cell) % H
            ang = rng.random() * math.pi * 2.0
            scale = 0.85 + rng.random() * 0.35

            for ox in (-W, 0, W):
                for oy in (-H, 0, H):
                    px, py = cx + ox, cy + oy
                    if px < -44 or px > W + 44 or py < -44 or py > H + 44:
                        continue
                    # Soft sage-green botanical leaves around the rose cluster
                    for li in range(5):
                        la = ang + li * (2.0 * math.pi / 5.0) + 0.3
                        lx = px + int(math.cos(la) * 18 * scale)
                        ly = py + int(math.sin(la) * 18 * scale)
                        lw = int(10 * scale)
                        lh = int(5 * scale)
                        lcol = (132, 158, 134, 215) if li % 2 == 0 else (112, 142, 120, 210)
                        d.ellipse([lx - lw, ly - lh, lx + lw, ly + lh], fill=lcol)
                        ed.ellipse([lx - lw, ly - lh, lx + lw, ly + lh], fill=55)

                    # Main layered peach-pink rose blossom
                    r_outer = int(14 * scale)
                    r_mid = int(9 * scale)
                    r_in = int(5 * scale)
                    d.ellipse([px - r_outer, py - r_outer, px + r_outer, py + r_outer], fill=(238, 178, 174, 232))
                    for p in range(6):
                        pa = ang + p * (math.pi / 3.0)
                        bx = px + int(math.cos(pa) * 6 * scale)
                        by = py + int(math.sin(pa) * 6 * scale)
                        d.ellipse([bx - r_mid // 2, by - r_mid // 2, bx + r_mid // 2, by + r_mid // 2], fill=(246, 202, 194, 225))
                    d.ellipse([px - r_in, py - r_in, px + r_in, py + r_in], fill=(214, 128, 128, 235))
                    d.ellipse([px - 3, py - 3, px + 3, py + 3], fill=(246, 214, 152, 235))
                    ed.ellipse([px - r_outer, py - r_outer, px + r_outer, py + r_outer], fill=82)

                    # Secondary smaller blush bud beside main rose
                    sx = px + int(math.cos(ang + 0.9) * 19 * scale)
                    sy = py + int(math.sin(ang + 0.9) * 19 * scale)
                    sr = int(8 * scale)
                    d.ellipse([sx - sr, sy - sr, sx + sr, sy + sr], fill=(242, 192, 184, 226))
                    d.ellipse([sx - 4, sy - 4, sx + 4, sy + 4], fill=(216, 136, 134, 228))

                    # Tiny cream-white filler blossoms
                    tx = px + int(math.cos(ang - 1.2) * 21 * scale)
                    ty = py + int(math.sin(ang - 1.2) * 21 * scale)
                    d.ellipse([tx - 4, ty - 4, tx + 4, ty + 4], fill=(248, 242, 236, 215))

    return save_pbr_maps(key, img, emb, weave, rough_base=0.68, detail_rough=0.62, normal_strength=0.72, tex_size=size)


# Generate all Batch 22 PBR Texture Sets
TEX_01_FLORAL = make_01_cream_floral_cotton_tex()
TEX_01_RED_PIPE = make_solid_soft_tex("nw22_01_red_pipe", (174, 52, 62), kind="cotton", rough_base=0.78, seed=22120)
TEX_02_LAVENDER = make_02_lavender_scatter_tex()
TEX_03_BLUSH_PJ = make_03_blush_pyjama_tex()
TEX_03_WHITE_PIPE = make_solid_soft_tex("nw22_03_white_pipe", (248, 246, 248), kind="cotton", rough_base=0.74, seed=22320)
TEX_04_RELAX_TEE = make_04_heather_relax_tee_tex()
TEX_04_GREY_PLAIN = make_solid_soft_tex("nw22_04_grey_plain", (166, 170, 174), kind="heather", rough_base=0.84, seed=22410, heather_amp=12.0)
TEX_04_PINK_SHORTS = make_solid_soft_tex("nw22_04_pink_shorts", (244, 206, 214), kind="jersey", rough_base=0.82, seed=22420)
TEX_05_SAGE_KNIT = make_solid_soft_tex("nw22_05_sage_knit", (154, 168, 152), kind="heather", rough_base=0.84, seed=22501, heather_amp=10.0)
TEX_06_BLUE_ROBE = make_06_powder_blue_floral_robe_tex()
TEX_06_SLIP = make_solid_soft_tex("nw22_06_blue_slip", (184, 204, 218), kind="jersey", rough_base=0.66, seed=22620)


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
    sheen=0.28,
    tex_tuple=None,
    uv_scale=(1.0, 1.0),
    normal_strength=0.40,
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


# Batch 22 Soft Nightwear & Loungewear PBR Materials
MAT_01_FLORAL = make_garment_mat("Mat_NW22_01_CreamFloral", roughness=0.84, sheen=0.26, tex_tuple=TEX_01_FLORAL, uv_scale=(2.4, 3.6), normal_strength=0.42)
MAT_01_FLORAL_SL = make_garment_mat("Mat_NW22_01_CreamFloralSleeve", roughness=0.84, sheen=0.26, tex_tuple=TEX_01_FLORAL, uv_scale=(1.2, 1.0), normal_strength=0.42)
MAT_01_RED_PIPE = make_garment_mat("Mat_NW22_01_RedPiping", roughness=0.76, sheen=0.20, tex_tuple=TEX_01_RED_PIPE, uv_scale=(1.0, 1.0), normal_strength=0.30)
MAT_PEARL_BTN = make_garment_mat("Mat_NW22_PearlButton", base_color=(0.94, 0.92, 0.90), roughness=0.32, metallic=0.05, sheen=0.15)
MAT_02_LAV = make_garment_mat("Mat_NW22_02_LavenderJersey", roughness=0.80, sheen=0.30, tex_tuple=TEX_02_LAVENDER, uv_scale=(2.2, 2.8), normal_strength=0.40)
MAT_02_LAV_SL = make_garment_mat("Mat_NW22_02_LavenderSleeve", roughness=0.80, sheen=0.30, tex_tuple=TEX_02_LAVENDER, uv_scale=(1.2, 1.0), normal_strength=0.40)
MAT_03_BLUSH_TOP = make_garment_mat("Mat_NW22_03_BlushPyjamaTop", roughness=0.76, sheen=0.26, tex_tuple=TEX_03_BLUSH_PJ, uv_scale=(2.0, 2.2), normal_strength=0.40)
MAT_03_BLUSH_PANT = make_garment_mat("Mat_NW22_03_BlushPyjamaPant", roughness=0.76, sheen=0.26, tex_tuple=TEX_03_BLUSH_PJ, uv_scale=(1.8, 2.8), normal_strength=0.40)
MAT_03_WHITE_PIPE = make_garment_mat("Mat_NW22_03_WhitePiping", roughness=0.72, sheen=0.22, tex_tuple=TEX_03_WHITE_PIPE, uv_scale=(1.0, 1.0), normal_strength=0.28)
MAT_04_RELAX_TEE = make_garment_mat("Mat_NW22_04_RelaxTee", roughness=0.84, sheen=0.26, tex_tuple=TEX_04_RELAX_TEE, uv_scale=(1.0, 1.0), normal_strength=0.44)
MAT_04_GREY_PLAIN = make_garment_mat("Mat_NW22_04_GreyPlain", roughness=0.84, sheen=0.26, tex_tuple=TEX_04_GREY_PLAIN, uv_scale=(1.6, 1.4), normal_strength=0.44)
MAT_04_PINK_SHORTS = make_garment_mat("Mat_NW22_04_PinkShorts", roughness=0.82, sheen=0.28, tex_tuple=TEX_04_PINK_SHORTS, uv_scale=(2.0, 1.4), normal_strength=0.42)
MAT_04_CORD = make_garment_mat("Mat_NW22_04_PinkCord", base_color=(0.94, 0.82, 0.86), roughness=0.78, sheen=0.20)
MAT_05_SAGE_TOP = make_garment_mat("Mat_NW22_05_SageTop", roughness=0.84, sheen=0.28, tex_tuple=TEX_05_SAGE_KNIT, uv_scale=(2.2, 1.8), normal_strength=0.46)
MAT_05_SAGE_PANT = make_garment_mat("Mat_NW22_05_SagePant", roughness=0.84, sheen=0.28, tex_tuple=TEX_05_SAGE_KNIT, uv_scale=(2.2, 3.0), normal_strength=0.46)
MAT_05_CORD = make_garment_mat("Mat_NW22_05_SageCord", base_color=(0.56, 0.62, 0.55), roughness=0.80, sheen=0.18)
MAT_06_ROBE = make_garment_mat("Mat_NW22_06_BlueFloralRobe", roughness=0.68, sheen=0.34, tex_tuple=TEX_06_BLUE_ROBE, uv_scale=(2.4, 3.2), normal_strength=0.38)
MAT_06_ROBE_SL = make_garment_mat("Mat_NW22_06_BlueFloralSleeve", roughness=0.68, sheen=0.34, tex_tuple=TEX_06_BLUE_ROBE, uv_scale=(1.2, 1.4), normal_strength=0.38)
MAT_06_SLIP = make_garment_mat("Mat_NW22_06_BlueSlip", roughness=0.64, sheen=0.36, tex_tuple=TEX_06_SLIP, uv_scale=(2.0, 2.4), normal_strength=0.30)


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


def bust_offset(x, z, sa, amp=0.042):
    if sa >= -0.06:
        return 0.0
    dy = 0.0
    for sx in (1.0, -1.0):
        dx = (x - sx * 0.065) / 0.075
        dz = (z - 1.196) / 0.080
        d2 = dx * dx + dz * dz
        if d2 < 1.0:
            dy -= ((1.0 - d2) ** 1.80) * amp
    return dy


def create_loft_mesh(name, sections, mat, segs=72, subdiv=1, sculpt_fn=None, solidify=0.0):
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
            u = i / segs
            ang = math.pi * 0.5 + 2.0 * math.pi * u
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


def create_button(name, pos, radius, mat):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=radius)
    for v in bm.verts:
        v.co.y *= 0.42  # Flatten front-to-back like a real shirt/nighty button
        v.co += Vector(pos)
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def create_patch_pocket(name, center_x, front_y, z_bot, z_top, width, mat, top_trim_mat=None):
    """Curved 3D sewn patch pocket hugging the front torso/skirt surface."""
    parts = []
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    nx, nz = 8, 6
    grid = []
    for iz in range(nz):
        tz = iz / (nz - 1)
        zc = z_bot + tz * (z_top - z_bot)
        row = []
        for ix in range(nx):
            tx = (ix / (nx - 1)) - 0.5
            xc = center_x + tx * width
            # Subtle curvature matching chest/hip contour + slight pouch fullness
            curve = (tx * tx) * 0.014
            bulge = -0.004 * (1.0 - 4.0 * tx * tx) * math.sin(tz * math.pi)
            yc = front_y + curve + bulge
            row.append(bm.verts.new((xc, yc, zc)))
        grid.append(row)
    for iz in range(nz - 1):
        for ix in range(nx - 1):
            f = bm.faces.new((grid[iz][ix], grid[iz][ix + 1], grid[iz + 1][ix + 1], grid[iz + 1][ix]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (ix / (nx - 1), iz / (nz - 1))
            f.loops[1][uv_layer].uv = ((ix + 1) / (nx - 1), iz / (nz - 1))
            f.loops[2][uv_layer].uv = ((ix + 1) / (nx - 1), (iz + 1) / (nz - 1))
            f.loops[3][uv_layer].uv = (ix / (nx - 1), (iz + 1) / (nz - 1))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    smod = obj.modifiers.new("Solidify", 'SOLIDIFY')
    smod.thickness = 0.0024
    smod.offset = 1.0
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=smod.name)
    parts.append(obj)

    if top_trim_mat is not None:
        tpts = []
        for ix in range(nx):
            tx = (ix / (nx - 1)) - 0.5
            xc = center_x + tx * width
            yc = front_y + (tx * tx) * 0.014 - 0.0025
            tpts.append(((xc, yc, z_top), 0.0026, 0.0022))
        trim = create_tube_along_points(f"{name}_trim", tpts, top_trim_mat, segs=6, cap_start=True, cap_end=True, subdiv=0)
        parts.append(trim)
    return parts


def assign_weights(obj, weight_fn):
    groups = {}
    for v in obj.data.vertices:
        wdict = weight_fn(v.co.x, v.co.y, v.co.z)
        total = sum(wdict.values())
        if total <= 1e-6:
            wdict = {"Spine": 1.0}
            total = 1.0
        for bname, w in wdict.items():
            if w <= 1e-5:
                continue
            vg = groups.get(bname)
            if vg is None:
                vg = obj.vertex_groups.get(bname) or obj.vertex_groups.new(name=bname)
                groups[bname] = vg
            vg.add([v.index], w / total, 'REPLACE')


def torso_weights(x, y, z):
    if z > 1.35:
        t = smoothstep(1.35, 1.42, z)
        return {"Chest": 1.0 - t * 0.55, "Neck": t * 0.55}
    if z > 1.13:
        t = smoothstep(1.13, 1.24, z)
        w = {"Chest": t, "Spine": 1.0 - t}
        if abs(x) > 0.125 and z > 1.22:
            sh = smoothstep(0.125, 0.165, abs(x)) * smoothstep(1.22, 1.32, z) * 0.45
            bname = "Shoulder_L" if x >= 0 else "Shoulder_R"
            w = {"Chest": w["Chest"] * (1.0 - sh), "Spine": w["Spine"] * (1.0 - sh), bname: sh}
        return w
    if z > 0.96:
        t = smoothstep(0.96, 1.13, z)
        return {"Spine": t, "Hips": 1.0 - t}
    return {"Hips": 1.0}


def dress_and_gown_weights(x, y, z):
    """Smooth full-length dress/nightgown/robe weighting blending torso -> hips -> 4 skirt cloth bones."""
    if z > 0.98:
        return torso_weights(x, y, z)
    if z > 0.87:
        t = smoothstep(0.87, 0.98, z)
        return {"Spine": 0.45 * t, "Hips": 1.0 - 0.45 * t}
    # Below z=0.87 blend smoothly into Skirt_Front/Back/L/R for soft real-time cloth sway
    w_hip = smoothstep(0.56, 0.87, z) * 0.65
    w_sk = 1.0 - w_hip
    ang = math.atan2(y, x)
    sf = max(0.0, -math.sin(ang)) ** 1.3
    sb = max(0.0, math.sin(ang)) ** 1.3
    sl = max(0.0, math.cos(ang)) ** 1.3
    sr = max(0.0, -math.cos(ang)) ** 1.3
    s_tot = sf + sb + sl + sr + 1e-6
    return {
        "Hips": w_hip,
        "Skirt_Front": w_sk * sf / s_tot,
        "Skirt_Back": w_sk * sb / s_tot,
        "Skirt_L": w_sk * sl / s_tot,
        "Skirt_R": w_sk * sr / s_tot,
    }


def make_arm_weights(sx):
    sh = "Shoulder_L" if sx > 0 else "Shoulder_R"
    ua = "UpperArm_L" if sx > 0 else "UpperArm_R"
    fa = "Forearm_L" if sx > 0 else "Forearm_R"

    def fn(x, y, z):
        if z > 1.26:
            t = smoothstep(1.26, 1.34, z)
            return {ua: 1.0 - t * 0.65, sh: t * 0.45, "Chest": t * 0.20}
        if z > 1.07:
            t = smoothstep(1.07, 1.16, z)
            return {ua: 0.20 + 0.80 * t, fa: 0.80 * (1.0 - t)}
        return {fa: 1.0}

    return fn


def make_leg_weights(sx):
    th = "Thigh_L" if sx > 0 else "Thigh_R"
    sh = "Shin_L" if sx > 0 else "Shin_R"

    def fn(x, y, z):
        if z > 0.84:
            t = smoothstep(0.84, 0.93, z)
            return {"Hips": t, th: 1.0 - t}
        if z > 0.44:
            t = smoothstep(0.44, 0.54, z)
            return {th: t, sh: 1.0 - t}
        return {sh: 1.0}

    return fn


def pelvis_and_legs_weights(x, y, z):
    if z > 0.86:
        t = smoothstep(0.86, 0.96, z)
        return {"Hips": 0.35 + 0.65 * t, "Spine": 0.12 * smoothstep(0.94, 1.01, z), ("Thigh_L" if x >= 0 else "Thigh_R"): 0.65 * (1.0 - t)}
    sx = 1.0 if x >= 0 else -1.0
    th = "Thigh_L" if sx > 0 else "Thigh_R"
    sh = "Shin_L" if sx > 0 else "Shin_R"
    if z > 0.45:
        t = smoothstep(0.45, 0.55, z)
        return {th: t, sh: 1.0 - t}
    return {sh: 1.0}


def join_objects(objs, final_name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    res = bpy.context.view_layer.objects.active
    res.name = final_name
    res.data.name = final_name + "_Mesh"
    return res


def attach_armature(obj):
    obj.parent = arm_obj
    mod = obj.modifiers.new("Armature", 'ARMATURE')
    mod.object = arm_obj


def build_relaxed_sleeve(name, sx, z_end, mat, rad_scale=1.10, flare_end=0.0, cuff_pipe_mat=None):
    """Builds a soft, natural-shoulder nightwear/loungewear sleeve following the arm bone axis."""
    parts = []

    def arm_pt(z):
        if z >= 1.07:
            t = (1.33 - z) / (1.33 - 1.07)
            x = sx * (0.146 + (0.206 - 0.146) * t)
            y = 0.0 + 0.004 * t
        else:
            t = (1.07 - z) / (1.07 - 0.83)
            x = sx * (0.206 + (0.244 - 0.206) * t)
            y = 0.004 + (-0.010 - 0.004) * t
        return (x, y, z)

    # Smooth natural shoulder cap nestled cleanly along the deltoid slope (no puff bump above z=1.34!)
    cap_scale = min(rad_scale, 1.04)
    pts = [
        ((sx * 0.108, 0.001, 1.336), 0.028 * cap_scale, 0.036 * cap_scale),
        ((sx * 0.138, 0.001, 1.320), 0.044 * cap_scale, 0.046 * cap_scale),
    ]
    n_s = 12 if z_end < 1.0 else 7
    for i in range(n_s):
        t = i / (n_s - 1)
        zc = 1.304 - t * (1.304 - z_end)
        # Gradually ease from fitted shoulder cap to relaxed sleeve body
        ease_t = smoothstep(0.0, 0.35, t)
        cur_scale = cap_scale * (1.0 - ease_t) + rad_scale * ease_t
        if zc > 1.24:
            r = (0.052 - 0.002 * smoothstep(1.304, 1.24, zc)) * cur_scale
        elif zc > 1.05:
            r = (0.050 - 0.004 * smoothstep(1.24, 1.05, zc)) * cur_scale
        else:
            r = (0.046 - 0.004 * smoothstep(1.05, 0.82, zc)) * cur_scale
        r += flare_end * (t ** 1.6)
        pts.append((arm_pt(zc), r, r * 0.96))

    sl = create_tube_along_points(f"{name}_sl_{'L' if sx > 0 else 'R'}", pts, mat, segs=24, cap_start=True, subdiv=1)
    assign_weights(sl, make_arm_weights(sx))
    parts.append(sl)

    if cuff_pipe_mat is not None:
        ax, ay, az = arm_pt(z_end + 0.014)
        r_cuff = pts[-1][1] + 0.0022
        cpts = []
        for i in range(25):
            ang = 2.0 * math.pi * i / 24.0
            cpts.append(((ax + math.cos(ang) * r_cuff, ay + math.sin(ang) * (r_cuff * 0.96), az), 0.0028, 0.0025))
        cp = create_tube_along_points(f"{name}_cpipe_{'L' if sx > 0 else 'R'}", cpts, cuff_pipe_mat, segs=6, subdiv=0)
        assign_weights(cp, make_arm_weights(sx))
        parts.append(cp)

    return parts


def add_drawstring_bow(parts, name, z_waist, front_y, cord_mat):
    """Sculpted 3D elastic-waist drawstring knot, twin bow loops, and hanging cord ties."""
    knot = create_button(f"{name}_knot", (0.0, front_y - 0.008, z_waist), 0.0076, cord_mat)
    assign_weights(knot, pelvis_and_legs_weights)
    parts.append(knot)
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        loop_pts = [
            ((0.0, front_y - 0.007, z_waist), 0.0030, 0.0028),
            ((sx * 0.018, front_y - 0.014, z_waist + 0.012), 0.0028, 0.0026),
            ((sx * 0.030, front_y - 0.015, z_waist + 0.003), 0.0028, 0.0026),
            ((sx * 0.016, front_y - 0.012, z_waist - 0.007), 0.0028, 0.0026),
            ((0.0, front_y - 0.007, z_waist - 0.001), 0.0028, 0.0026),
        ]
        lp = create_tube_along_points(f"{name}_bow_{tag}", loop_pts, cord_mat, segs=8, cap_start=True, cap_end=True, subdiv=0)
        assign_weights(lp, pelvis_and_legs_weights)
        parts.append(lp)

        tail_pts = [
            ((sx * 0.005, front_y - 0.008, z_waist - 0.002), 0.0028, 0.0026),
            ((sx * 0.012, front_y - 0.016, z_waist - 0.038), 0.0026, 0.0024),
            ((sx * 0.016, front_y - 0.018, z_waist - 0.076), 0.0025, 0.0023),
            ((sx * 0.019, front_y - 0.015, z_waist - 0.108), 0.0025, 0.0023),
        ]
        tl = create_tube_along_points(f"{name}_tail_{tag}", tail_pts, cord_mat, segs=8, cap_start=True, cap_end=True, subdiv=0)
        assign_weights(tl, pelvis_and_legs_weights)
        parts.append(tl)


def build_relaxed_trousers(name, mat, z_waist=0.935, z_hem=0.110, style="straight", cuff_pipe_mat=None):
    """Builds relaxed comfortable pyjama / wide-leg lounge trousers with smooth pelvis & separate legs."""
    parts = []
    ease = 0.016 if style == "straight" else 0.022
    pelvis_sec = [
        (0.785, 0.0, 0.005, 0.164 + ease, 0.104 + ease, 0.026, 0.006),
        (0.840, 0.0, 0.004, 0.166 + ease, 0.106 + ease, 0.032, 0.008),
        (0.895, 0.0, 0.002, 0.152 + ease * 0.7, 0.098 + ease * 0.7, 0.022, 0.008),
        (z_waist - 0.040, 0.0, 0.0, 0.136 + ease * 0.5, 0.090 + ease * 0.5, 0.014, 0.006),
        (z_waist, 0.0, 0.0, 0.132 + ease * 0.4, 0.088 + ease * 0.4, 0.012, 0.005),
    ]

    def sculpt_pelvis(x, y, z, ca, sa, ang, vn):
        if z < 0.835:
            low = smoothstep(0.835, 0.785, z)
            outer = (abs(ca) ** 1.5)
            z += 0.026 * outer * low
            x *= (1.0 - 0.025 * low)
            y *= (1.0 - 0.030 * low)
        return (x, y, z)

    pelvis = create_loft_mesh(f"{name}_pelvis", pelvis_sec, mat, segs=64, subdiv=1, sculpt_fn=sculpt_pelvis, solidify=0.0020)
    assign_weights(pelvis, pelvis_and_legs_weights)
    parts.append(pelvis)

    # Elastic waistband gathering band
    wb_sec = [
        (z_waist - 0.044, 0.0, 0.0, 0.138 + ease * 0.5, 0.092 + ease * 0.5, 0.014, 0.007),
        (z_waist + 0.004, 0.0, 0.0, 0.134 + ease * 0.4, 0.090 + ease * 0.4, 0.012, 0.006),
    ]

    def sculpt_wb(x, y, z, ca, sa, ang, vn):
        g = math.sin(ang * 26.0) * 0.0018
        r = max(1e-5, math.hypot(x, y))
        return (x + (x / r) * g, y + (y / r) * g, z)

    wb = create_loft_mesh(f"{name}_wb", wb_sec, mat, segs=72, subdiv=1, sculpt_fn=sculpt_wb, solidify=0.0024)
    assign_weights(wb, pelvis_and_legs_weights)
    parts.append(wb)

    # Separate Left & Right relaxed trouser legs
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        leg_sec = []
        n_l = 16
        for i in range(n_l):
            t = i / (n_l - 1)  # 0 at hem, 1 at upper hip
            zc = z_hem + t * (0.868 - z_hem)
            cx = sx * (0.088 + 0.002 * smoothstep(0.46, 0.868, zc))
            cy = 0.010 * (1.0 - smoothstep(0.08, 0.46, zc)) - 0.004 * smoothstep(0.46, 0.868, zc)
            if style == "wide":
                # Flowing wide-leg lounge palazzo trousers
                rx = 0.096 - 0.004 * t + 0.008 * smoothstep(0.70, 0.868, zc)
                ry = 0.104 - 0.004 * t + 0.008 * smoothstep(0.70, 0.868, zc)
            else:
                # Classic relaxed straight-leg pyjama trousers
                rx = 0.072 + 0.018 * (t ** 1.2)
                ry = 0.078 + 0.020 * (t ** 1.2)
            leg_sec.append((zc, cx, cy, rx, ry, 0.010 * t, 0.006 * t))

        def sculpt_leg(x, y, z, ca, sa, ang, vn):
            # Subtle soft vertical drape folds along relaxed trouser legs
            drape = math.sin(ang * 7.0 + sx * 0.8) * (0.0032 if style == "wide" else 0.0018) * smoothstep(0.84, 0.20, z)
            lx = x - sx * 0.088
            r = max(1e-5, math.hypot(lx, y))
            return (x + (lx / r) * drape, y + (y / r) * drape, z)

        leg = create_loft_mesh(f"{name}_leg_{tag}", leg_sec, mat, segs=44, subdiv=1, sculpt_fn=sculpt_leg, solidify=0.0020)
        assign_weights(leg, make_leg_weights(sx))
        parts.append(leg)

        if cuff_pipe_mat is not None:
            # Crisp white contrast piping band near pyjama trouser ankle cuff
            cpts = []
            zc_p = z_hem + 0.024
            cx_p = sx * 0.088
            cy_p = 0.009
            for i in range(33):
                ang = 2.0 * math.pi * i / 32.0
                cpts.append(((cx_p + math.cos(ang) * 0.075, cy_p + math.sin(ang) * 0.081, zc_p), 0.0026, 0.0024))
            cp = create_tube_along_points(f"{name}_ankpipe_{tag}", cpts, cuff_pipe_mat, segs=6, subdiv=0)
            assign_weights(cp, make_leg_weights(sx))
            parts.append(cp)

    return parts


# ============================================================
# 3. BUILD ALL 6 BATCH 22 NIGHTWEAR & LOUNGEWEAR OUTFITS
# ============================================================

# ------------------------------------------------------------
# OUTFIT 22-01: Traditional Cotton Nightgown (Cream Floral + Red Piping Yoke & Placket)
# ------------------------------------------------------------
def build_22_01_cotton_nightgown():
    name = "nightwear_22_01_cotton_nightgown"
    parts = []

    # Full ankle-length A-line cotton nightgown (z = 0.125 .. 1.356)
    gown_sec = []
    n_g = 24
    for i in range(n_g):
        t = i / (n_g - 1)
        zc = 0.125 + t * (1.356 - 0.125)
        if zc >= 1.245:
            # Smooth fitted upper shoulder/chest yoke
            u = (zc - 1.245) / (1.356 - 1.245)
            rx = 0.162 - 0.074 * (u ** 1.35)
            ry = 0.106 - 0.034 * (u ** 1.35)
            bb, fb = 0.008 * (1.0 - u), 0.012 * (1.0 - u)
        else:
            # Gentle flowing A-line nightgown from yoke (1.245) to ankle hem (0.125)
            d = (1.245 - zc) / (1.245 - 0.125)
            rx = 0.166 + 0.132 * (d ** 0.92)
            ry = 0.112 + 0.098 * (d ** 0.92)
            bb = 0.012 + 0.026 * smoothstep(1.22, 0.72, zc)
            fb = 0.014 + 0.012 * smoothstep(1.22, 0.90, zc)
        gown_sec.append((zc, 0.0, 0.004 * (1.0 - t), rx, ry, bb, fb))

    def sculpt_nightgown(x, y, z, ca, sa, ang, vn):
        y += bust_offset(x, z, sa, amp=0.036)
        # Round scoop neckline cutout
        if z > 1.290:
            nt = smoothstep(1.290, 1.356, z)
            if sa < 0.0:
                center = max(0.0, 1.0 - abs(x) / 0.095)
                z -= 0.044 * center * nt
            else:
                center = max(0.0, 1.0 - abs(x) / 0.088)
                z -= 0.018 * center * nt
        # Soft gathered vertical folds starting just below the chest/back yoke seam (z < 1.245)
        if z < 1.245:
            gt = smoothstep(1.245, 1.150, z) * (0.65 + 0.35 * smoothstep(1.15, 0.25, z))
            # More pronounced gathers across front & back center panels
            panel_w = 0.45 + 0.55 * (abs(sa) ** 1.2)
            fold = (math.sin(ang * 16.0) * 0.0065 + math.sin(ang * 8.0 + 0.6) * 0.0045) * gt * panel_w
            r = max(1e-5, math.hypot(x, y))
            x += (x / r) * fold
            y += (y / r) * fold
        return (x, y, z)

    gown = create_loft_mesh(f"{name}_gown", gown_sec, MAT_01_FLORAL, segs=96, subdiv=1, sculpt_fn=sculpt_nightgown, solidify=0.0020)
    assign_weights(gown, dress_and_gown_weights)
    parts.append(gown)

    # Crisp red piping around the round neckline
    nk_pts = []
    for i in range(41):
        ang = 2.0 * math.pi * i / 40.0
        ca, sa = math.cos(ang), math.sin(ang)
        px = 0.092 * ca
        py = 0.002 + 0.074 * sa
        pz = 1.352 - (0.044 * max(0.0, 1.0 - abs(px) / 0.095) if sa < 0 else 0.018 * max(0.0, 1.0 - abs(px) / 0.088))
        nk_pts.append(((px, py, pz), 0.0032, 0.0028))
    nk_pipe = create_tube_along_points(f"{name}_neck_pipe", nk_pts, MAT_01_RED_PIPE, segs=8, subdiv=0)
    assign_weights(nk_pipe, torso_weights)
    parts.append(nk_pipe)

    # Crisp red horizontal yoke piping across front chest (z ≈ 1.242) & matching back yoke
    for is_front, tag in ((True, "front"), (False, "back")):
        yk_pts = []
        for i in range(21):
            t = i / 20.0
            ang = (-math.pi * 0.88 + t * math.pi * 0.76) if is_front else (math.pi * 0.12 + t * math.pi * 0.76)
            ca, sa = math.cos(ang), math.sin(ang)
            px = 0.168 * ca
            py = 0.112 * sa + (bust_offset(px, 1.242, sa, amp=0.036) - 0.014 * ((-sa) ** 1.4) if is_front else 0.010 * (sa ** 1.4))
            # Gentle curved yoke dip at front center
            pz = 1.244 - (0.012 * (1.0 - abs(ca)) if is_front else 0.0)
            yk_pts.append(((px, py, pz), 0.0028, 0.0026))
        yp = create_tube_along_points(f"{name}_yoke_pipe_{tag}", yk_pts, MAT_01_RED_PIPE, segs=6, cap_start=True, cap_end=True, subdiv=0)
        assign_weights(yp, torso_weights)
        parts.append(yp)

    # Short center-front button placket with red piping border & 4 tiny buttons (z = 1.155 .. 1.308)
    for sx_p, ptag in ((-0.011, "R"), (0.011, "L")):
        pl_pts = [
            ((sx_p, -0.092, 1.308), 0.0022, 0.0020),
            ((sx_p, -0.118, 1.245), 0.0022, 0.0020),
            ((sx_p, -0.132, 1.195), 0.0022, 0.0020),
            ((sx_p, -0.130, 1.152), 0.0022, 0.0020),
        ]
        pl = create_tube_along_points(f"{name}_placket_pipe_{ptag}", pl_pts, MAT_01_RED_PIPE, segs=6, cap_start=True, cap_end=True, subdiv=0)
        assign_weights(pl, torso_weights)
        parts.append(pl)

    for bz, by in ((1.292, -0.099), (1.258, -0.115), (1.224, -0.128), (1.188, -0.133)):
        btn = create_button(f"{name}_btn_{bz:.3f}", (0.0, by - 0.002, bz), 0.0042, MAT_01_RED_PIPE)
        assign_weights(btn, torso_weights)
        parts.append(btn)

    # Relaxed short sleeves with red piping hem trim
    for sx in (1.0, -1.0):
        parts.extend(build_relaxed_sleeve(name, sx, 1.158, MAT_01_FLORAL_SL, rad_scale=1.22, flare_end=0.008, cuff_pipe_mat=MAT_01_RED_PIPE))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# OUTFIT 22-02: Modern Nightdress (Soft Lavender Knee-Length Jersey + Ruffle Hem)
# ------------------------------------------------------------
def build_22_02_modern_nightdress():
    name = "nightwear_22_02_modern_nightdress"
    parts = []

    # Main knee-length jersey nightdress body (z = 0.562 .. 1.354)
    body_sec = []
    n_b = 18
    for i in range(n_b):
        t = i / (n_b - 1)
        zc = 0.562 + t * (1.354 - 0.562)
        if zc >= 1.240:
            u = (zc - 1.240) / (1.354 - 1.240)
            rx = 0.158 - 0.072 * (u ** 1.35)
            ry = 0.104 - 0.032 * (u ** 1.35)
            bb, fb = 0.008 * (1.0 - u), 0.014 * (1.0 - u)
        elif zc >= 0.960:
            u = (zc - 0.960) / (1.240 - 0.960)
            rx = 0.154 + 0.004 * u
            ry = 0.102 + 0.002 * u
            bb, fb = 0.016 * (1.0 - u) + 0.008, 0.012
        else:
            d = (0.960 - zc) / (0.960 - 0.562)
            rx = 0.154 + 0.092 * (d ** 0.88)
            ry = 0.102 + 0.074 * (d ** 0.88)
            bb = 0.026 * smoothstep(0.56, 0.88, zc) + 0.010
            fb = 0.012
        body_sec.append((zc, 0.0, 0.003 * (1.0 - t), rx, ry, bb, fb))

    def sculpt_body(x, y, z, ca, sa, ang, vn):
        y += bust_offset(x, z, sa, amp=0.042)
        if z > 1.292:
            nt = smoothstep(1.292, 1.354, z)
            if sa < 0.0:
                center = max(0.0, 1.0 - abs(x) / 0.090)
                z -= 0.038 * center * nt
            else:
                center = max(0.0, 1.0 - abs(x) / 0.084)
                z -= 0.014 * center * nt
        if z < 0.960:
            dr = smoothstep(0.960, 0.562, z)
            wave = math.sin(ang * 9.0) * 0.0055 * dr
            r = max(1e-5, math.hypot(x, y))
            x += (x / r) * wave
            y += (y / r) * wave
        return (x, y, z)

    dress = create_loft_mesh(f"{name}_body", body_sec, MAT_02_LAV, segs=84, subdiv=1, sculpt_fn=sculpt_body, solidify=0.0022)
    assign_weights(dress, dress_and_gown_weights)
    parts.append(dress)

    # Distinct Gathered Ruffle Flounce Hem (z = 0.445 .. 0.568)
    ruf_sec = []
    n_r = 8
    for i in range(n_r):
        t = i / (n_r - 1)  # 0 at bottom ruffle edge (0.445), 1 at seam (0.568)
        zc = 0.445 + t * (0.568 - 0.445)
        fl = (1.0 - t) ** 0.90
        rx = 0.244 + 0.046 * fl
        ry = 0.175 + 0.040 * fl
        ruf_sec.append((zc, 0.0, 0.003, rx, ry, 0.010, 0.010))

    def sculpt_ruffle(x, y, z, ca, sa, ang, vn):
        low = smoothstep(0.565, 0.445, z)
        # Soft multi-frequency gathered flounce ripples around the entire hem!
        ripple = (math.sin(ang * 18.0) * 0.014 + math.sin(ang * 9.0 + 0.8) * 0.008) * (low ** 0.85)
        r = max(1e-5, math.hypot(x, y))
        z_undul = math.sin(ang * 18.0) * 0.005 * low
        return (x + (x / r) * ripple, y + (y / r) * ripple, z + z_undul)

    ruffle = create_loft_mesh(f"{name}_ruffle", ruf_sec, MAT_02_LAV, segs=112, subdiv=1, sculpt_fn=sculpt_ruffle, solidify=0.0020)
    assign_weights(ruffle, dress_and_gown_weights)
    parts.append(ruffle)

    # Crew neckline rib trim
    nk_pts = []
    for i in range(41):
        ang = 2.0 * math.pi * i / 40.0
        ca, sa = math.cos(ang), math.sin(ang)
        px = 0.090 * ca
        py = 0.002 + 0.074 * sa
        pz = 1.351 - (0.038 * max(0.0, 1.0 - abs(px) / 0.090) if sa < 0 else 0.014 * max(0.0, 1.0 - abs(px) / 0.084))
        nk_pts.append(((px, py, pz), 0.0040, 0.0034))
    nk_band = create_tube_along_points(f"{name}_neckband", nk_pts, MAT_02_LAV, segs=8, subdiv=0)
    assign_weights(nk_band, torso_weights)
    parts.append(nk_band)

    # Front 3-button placket (z = 1.185 .. 1.312)
    pl_pts = [
        ((0.0, -0.093, 1.312), 0.010, 0.0028),
        ((0.0, -0.118, 1.248), 0.010, 0.0028),
        ((0.0, -0.130, 1.185), 0.010, 0.0028),
    ]
    placket = create_tube_along_points(f"{name}_placket", pl_pts, MAT_02_LAV, segs=8, cap_start=True, cap_end=True, subdiv=0)
    assign_weights(placket, torso_weights)
    parts.append(placket)

    for bz, by in ((1.292, -0.103), (1.250, -0.120), (1.206, -0.131)):
        btn = create_button(f"{name}_btn_{bz:.3f}", (0.0, by - 0.002, bz), 0.0044, MAT_PEARL_BTN)
        assign_weights(btn, torso_weights)
        parts.append(btn)

    # Relaxed short sleeves
    for sx in (1.0, -1.0):
        parts.extend(build_relaxed_sleeve(name, sx, 1.168, MAT_02_LAV_SL, rad_scale=1.18, flare_end=0.005))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# OUTFIT 22-03: Pyjama and Shirt Set (Blush Pink Notched-Collar Shirt + Trousers + White Piping)
# ------------------------------------------------------------
def build_22_03_pyjama_shirt_set():
    name = "nightwear_22_03_pyjama_shirt_set"
    parts = []

    # 1. Relaxed Button-Down Pyjama Shirt (z = 0.785 .. 1.358)
    shirt_sec = [
        (0.785, 0.0, 0.004, 0.194, 0.134, 0.022, 0.012),
        (0.865, 0.0, 0.003, 0.184, 0.126, 0.024, 0.012),
        (0.960, 0.0, 0.002, 0.168, 0.114, 0.016, 0.012),
        (1.060, 0.0, 0.001, 0.164, 0.110, 0.012, 0.014),
        (1.160, 0.0, 0.0,   0.168, 0.112, 0.010, 0.018),
        (1.255, 0.0, 0.0,   0.162, 0.104, 0.008, 0.012),
        (1.328, 0.0, 0.002, 0.144, 0.088, 0.006, 0.006),
        (1.358, 0.0, 0.004, 0.084, 0.074, 0.003, 0.003),
    ]

    def sculpt_shirt(x, y, z, ca, sa, ang, vn):
        y += bust_offset(x, z, sa, amp=0.036)
        # Open V-neck below notched collar
        if z > 1.248 and sa < -0.35:
            t = smoothstep(1.248, 1.358, z)
            v_w = 0.016 + 0.048 * t
            if abs(x) < v_w:
                dip = (1.0 - abs(x) / v_w) ** 1.15
                z -= 0.095 * dip * t
        return (x, y, z)

    shirt = create_loft_mesh(f"{name}_shirt", shirt_sec, MAT_03_BLUSH_TOP, segs=76, subdiv=1, sculpt_fn=sculpt_shirt, solidify=0.0024)
    assign_weights(shirt, torso_weights)
    parts.append(shirt)

    # Structured Notched Pyjama Collar + Crisp White Contrast Piping!
    col_sec = [
        (1.346, 0.0, 0.004, 0.112, 0.098, 0.008, 0.008),
        (1.374, 0.0, 0.004, 0.092, 0.082, 0.004, 0.004),
        (1.394, 0.0, 0.004, 0.080, 0.072, 0.002, 0.002),
    ]

    def sculpt_pj_collar(x, y, z, ca, sa, ang, vn):
        if sa < -0.25:
            v_open = max(0.0, 1.0 - abs(x) / 0.056)
            z -= 0.072 * v_open
            y -= 0.012 * v_open
        return (x, y, z)

    collar = create_loft_mesh(f"{name}_collar", col_sec, MAT_03_BLUSH_TOP, segs=60, subdiv=1, sculpt_fn=sculpt_pj_collar, solidify=0.0028)
    assign_weights(collar, torso_weights)
    parts.append(collar)

    # Crisp white piping tracing the notched lapel V-neck and outer collar edge
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        lap_pts = [
            ((sx * 0.005, -0.118, 1.248), 0.0026, 0.0024),
            ((sx * 0.036, -0.106, 1.290), 0.0026, 0.0024),
            ((sx * 0.068, -0.082, 1.334), 0.0026, 0.0024),
            ((sx * 0.096, -0.032, 1.350), 0.0026, 0.0024),
            ((sx * 0.082,  0.056, 1.352), 0.0026, 0.0024),
            ((0.0,         0.098, 1.350), 0.0026, 0.0024),
        ]
        lp = create_tube_along_points(f"{name}_lapel_pipe_{tag}", lap_pts, MAT_03_WHITE_PIPE, segs=6, cap_start=True, cap_end=True, subdiv=0)
        assign_weights(lp, torso_weights)
        parts.append(lp)

    # Full-length center-front button placket with white piping edge + 5 white pearl buttons
    pl_pipe_pts = [
        ((0.010, -0.120, 1.248), 0.0024, 0.0022),
        ((0.010, -0.136, 1.160), 0.0024, 0.0022),
        ((0.010, -0.130, 1.050), 0.0024, 0.0022),
        ((0.010, -0.132, 0.940), 0.0024, 0.0022),
        ((0.010, -0.146, 0.788), 0.0024, 0.0022),
    ]
    pl_pipe = create_tube_along_points(f"{name}_placket_pipe", pl_pipe_pts, MAT_03_WHITE_PIPE, segs=6, cap_start=True, cap_end=True, subdiv=0)
    assign_weights(pl_pipe, torso_weights)
    parts.append(pl_pipe)

    for bz, by in ((1.225, -0.126), (1.140, -0.138), (1.050, -0.131), (0.958, -0.131), (0.865, -0.140)):
        btn = create_button(f"{name}_btn_{bz:.3f}", (0.0, by - 0.003, bz), 0.0046, MAT_PEARL_BTN)
        assign_weights(btn, torso_weights)
        parts.append(btn)

    # Left Chest Patch Pocket with White Piping Top Trim (on Sishna's left = +x)
    pock_parts = create_patch_pocket(f"{name}_pocket", 0.068, -0.140, 1.135, 1.212, 0.064, MAT_03_BLUSH_TOP, top_trim_mat=MAT_03_WHITE_PIPE)
    for pp in pock_parts:
        assign_weights(pp, torso_weights)
        parts.append(pp)

    # Relaxed Long Pyjama Sleeves with White Cuff Piping
    for sx in (1.0, -1.0):
        parts.extend(build_relaxed_sleeve(name, sx, 0.842, MAT_03_BLUSH_TOP, rad_scale=1.20, flare_end=0.004, cuff_pipe_mat=MAT_03_WHITE_PIPE))

    # 2. Matching Blush-Pink Straight-Leg Pyjama Trousers with White Ankle Cuff Piping
    parts.extend(build_relaxed_trousers(f"{name}_trousers", MAT_03_BLUSH_PANT, z_waist=0.925, z_hem=0.112, style="straight", cuff_pipe_mat=MAT_03_WHITE_PIPE))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# OUTFIT 22-04: Lounge T-shirt and Shorts (Heather Grey "RELAX" Tee + Pastel Pink Ruffle Shorts)
# ------------------------------------------------------------
def build_22_04_lounge_tshirt_shorts():
    name = "nightwear_22_04_lounge_tshirt_shorts"
    parts = []

    # 1. Heather-Grey Relaxed Crew-Neck Lounge T-Shirt with "RELAX" Chest Print (z = 0.885 .. 1.352)
    tee_sec = [
        (0.885, 0.0, 0.002, 0.162, 0.108, 0.018, 0.010),
        (0.955, 0.0, 0.001, 0.156, 0.104, 0.014, 0.010),
        (1.045, 0.0, 0.0,   0.154, 0.102, 0.010, 0.012),
        (1.145, 0.0, 0.0,   0.162, 0.106, 0.010, 0.018),
        (1.235, 0.0, 0.0,   0.164, 0.104, 0.008, 0.014),
        (1.318, 0.0, 0.002, 0.144, 0.088, 0.006, 0.006),
        (1.352, 0.0, 0.004, 0.084, 0.072, 0.003, 0.003),
    ]

    def sculpt_tee(x, y, z, ca, sa, ang, vn):
        y += bust_offset(x, z, sa, amp=0.042)
        if z > 1.292:
            nt = smoothstep(1.292, 1.352, z)
            if sa < 0.0:
                center = max(0.0, 1.0 - abs(x) / 0.088)
                z -= 0.036 * center * nt
            else:
                center = max(0.0, 1.0 - abs(x) / 0.082)
                z -= 0.014 * center * nt
        # Slight soft relaxed tuck dip at front waist so drawstring bow shows cleanly below
        if z < 0.940 and sa < -0.25:
            z += 0.022 * ((-sa) ** 1.4) * smoothstep(0.940, 0.885, z)
        return (x, y, z)

    tee = create_loft_mesh(f"{name}_tee", tee_sec, MAT_04_RELAX_TEE, segs=76, subdiv=1, sculpt_fn=sculpt_tee, solidify=0.0022)
    assign_weights(tee, torso_weights)
    parts.append(tee)

    # Crew neck rib collar
    nk_pts = []
    for i in range(41):
        ang = 2.0 * math.pi * i / 40.0
        ca, sa = math.cos(ang), math.sin(ang)
        px = 0.088 * ca
        py = 0.002 + 0.074 * sa
        pz = 1.349 - (0.036 * max(0.0, 1.0 - abs(px) / 0.088) if sa < 0 else 0.014 * max(0.0, 1.0 - abs(px) / 0.082))
        nk_pts.append(((px, py, pz), 0.0042, 0.0036))
    nk = create_tube_along_points(f"{name}_neckrib", nk_pts, MAT_04_GREY_PLAIN, segs=8, subdiv=0)
    assign_weights(nk, torso_weights)
    parts.append(nk)

    # Relaxed short T-shirt sleeves
    for sx in (1.0, -1.0):
        parts.extend(build_relaxed_sleeve(name, sx, 1.150, MAT_04_GREY_PLAIN, rad_scale=1.22, flare_end=0.006))

    # 2. Soft Pastel-Pink Elastic-Waist Lounge Shorts with Drawstring & Ruffled Hem (z = 0.675 .. 0.938)
    pelvis_sec = [
        (0.770, 0.0, 0.005, 0.176, 0.118, 0.030, 0.008),
        (0.840, 0.0, 0.004, 0.172, 0.114, 0.034, 0.008),
        (0.896, 0.0, 0.002, 0.154, 0.102, 0.020, 0.008),
        (0.938, 0.0, 0.0,   0.140, 0.094, 0.012, 0.006),
    ]
    pelvis = create_loft_mesh(f"{name}_shorts_pelvis", pelvis_sec, MAT_04_PINK_SHORTS, segs=64, subdiv=1, solidify=0.0022)
    assign_weights(pelvis, pelvis_and_legs_weights)
    parts.append(pelvis)

    # Gathered elastic waistband
    wb_sec = [
        (0.894, 0.0, 0.001, 0.156, 0.104, 0.020, 0.008),
        (0.940, 0.0, 0.0,   0.142, 0.096, 0.012, 0.006),
    ]

    def sculpt_shorts_wb(x, y, z, ca, sa, ang, vn):
        g = math.sin(ang * 28.0) * 0.0022
        r = max(1e-5, math.hypot(x, y))
        return (x + (x / r) * g, y + (y / r) * g, z)

    wb = create_loft_mesh(f"{name}_shorts_wb", wb_sec, MAT_04_PINK_SHORTS, segs=72, subdiv=1, sculpt_fn=sculpt_shorts_wb, solidify=0.0024)
    assign_weights(wb, pelvis_and_legs_weights)
    parts.append(wb)

    # Drawstring bow at front center waist
    add_drawstring_bow(parts, f"{name}_ds", z_waist=0.912, front_y=-0.104, cord_mat=MAT_04_CORD)

    # Separate relaxed short legs with delicate wavy ruffled hem (z = 0.675 .. 0.835)
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        sh_sec = [
            (0.675, sx * 0.092, 0.002, 0.096, 0.102, 0.010, 0.006),
            (0.720, sx * 0.091, 0.003, 0.092, 0.098, 0.012, 0.006),
            (0.775, sx * 0.090, 0.004, 0.090, 0.096, 0.014, 0.006),
            (0.835, sx * 0.088, 0.004, 0.088, 0.094, 0.014, 0.006),
        ]

        def sculpt_ruffle_short(x, y, z, ca, sa, ang, vn):
            if z < 0.725:
                low = smoothstep(0.725, 0.675, z)
                wave = math.sin(ang * 14.0) * 0.0055 * low
                lx = x - sx * 0.092
                r = max(1e-5, math.hypot(lx, y))
                x += (lx / r) * wave
                y += (y / r) * wave
                z += math.sin(ang * 14.0) * 0.0038 * low
            return (x, y, z)

        sleg = create_loft_mesh(f"{name}_shortleg_{tag}", sh_sec, MAT_04_PINK_SHORTS, segs=56, subdiv=1, sculpt_fn=sculpt_ruffle_short, solidify=0.0020)
        assign_weights(sleg, make_leg_weights(sx))
        parts.append(sleg)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# OUTFIT 22-05: Co-ord Lounge Set (Sage Green Soft-Knit Top + Wide-Leg Drawstring Trousers)
# ------------------------------------------------------------
def build_22_05_coord_lounge_set():
    name = "nightwear_22_05_coord_lounge_set"
    parts = []

    # 1. Relaxed Scoop-Neck Soft-Knit Lounge Top (z = 0.858 .. 1.352)
    top_sec = [
        (0.858, 0.0, 0.003, 0.172, 0.114, 0.020, 0.010),
        (0.935, 0.0, 0.002, 0.164, 0.108, 0.016, 0.010),
        (1.035, 0.0, 0.0,   0.158, 0.104, 0.012, 0.012),
        (1.140, 0.0, 0.0,   0.166, 0.108, 0.010, 0.018),
        (1.235, 0.0, 0.0,   0.164, 0.104, 0.008, 0.014),
        (1.318, 0.0, 0.002, 0.144, 0.088, 0.006, 0.006),
        (1.352, 0.0, 0.004, 0.088, 0.074, 0.003, 0.003),
    ]

    def sculpt_coord_top(x, y, z, ca, sa, ang, vn):
        y += bust_offset(x, z, sa, amp=0.040)
        # Open relaxed scoop neckline
        if z > 1.285:
            nt = smoothstep(1.285, 1.352, z)
            if sa < 0.0:
                center = max(0.0, 1.0 - abs(x) / 0.102)
                z -= 0.048 * center * nt
            else:
                center = max(0.0, 1.0 - abs(x) / 0.088)
                z -= 0.016 * center * nt
        # Gentle casual front-tuck arch at center waist so the trouser drawstring bow sits cleanly below
        if z < 0.945 and sa < -0.20:
            tuck = ((-sa) ** 1.3) * smoothstep(0.945, 0.858, z)
            z += 0.046 * tuck
            y -= 0.005 * math.sin(tuck * math.pi)
        return (x, y, z)

    top = create_loft_mesh(f"{name}_top", top_sec, MAT_05_SAGE_TOP, segs=76, subdiv=1, sculpt_fn=sculpt_coord_top, solidify=0.0024)
    assign_weights(top, torso_weights)
    parts.append(top)

    # Relaxed short sleeves
    for sx in (1.0, -1.0):
        parts.extend(build_relaxed_sleeve(name, sx, 1.158, MAT_05_SAGE_TOP, rad_scale=1.16, flare_end=0.008))

    # 2. Matching Sage-Green Wide-Leg Drawstring Lounge Trousers (z = 0.068 .. 0.954)
    parts.extend(build_relaxed_trousers(f"{name}_trousers", MAT_05_SAGE_PANT, z_waist=0.954, z_hem=0.068, style="wide"))

    # Matching Sage Drawstring Bow & Ties at center-front waist
    add_drawstring_bow(parts, f"{name}_ds", z_waist=0.916, front_y=-0.114, cord_mat=MAT_05_CORD)

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# ------------------------------------------------------------
# OUTFIT 22-06: Robe-style Nightwear (Powder-Blue Floral Wrap Robe + Shawl Collar + Belt + Inner Slip)
# ------------------------------------------------------------
def build_22_06_robe_nightwear():
    name = "nightwear_22_06_robe_nightwear"
    parts = []

    # 1. Soft Powder-Blue Inner Night Slip/Chemise underneath the wrap robe (z = 0.420 .. 1.245)
    slip_sec = [
        (0.420, 0.0, 0.002, 0.215, 0.145, 0.012, 0.008),
        (0.700, 0.0, 0.002, 0.175, 0.115, 0.022, 0.008),
        (0.950, 0.0, 0.0,   0.138, 0.092, 0.012, 0.008),
        (1.180, 0.0, 0.0,   0.150, 0.098, 0.008, 0.014),
        (1.245, 0.0, 0.0,   0.142, 0.092, 0.006, 0.008),
    ]

    def sculpt_slip(x, y, z, ca, sa, ang, vn):
        y += bust_offset(x, z, sa, amp=0.040)
        if z > 1.200 and sa < 0.0:
            z -= 0.026 * max(0.0, 1.0 - abs(x) / 0.095) * smoothstep(1.200, 1.245, z)
        return (x, y, z)

    slip = create_loft_mesh(f"{name}_slip", slip_sec, MAT_06_SLIP, segs=64, subdiv=1, sculpt_fn=sculpt_slip, solidify=0.0018)
    assign_weights(slip, dress_and_gown_weights)
    parts.append(slip)

    # 2. Powder-Blue Rose-Floral Mid-Calf Wrap Robe Body (z = 0.345 .. 1.358)
    robe_sec = []
    n_rb = 22
    for i in range(n_rb):
        t = i / (n_rb - 1)
        zc = 0.345 + t * (1.358 - 0.345)
        if zc >= 1.250:
            u = (zc - 1.250) / (1.358 - 1.250)
            rx = 0.172 - 0.080 * (u ** 1.35)
            ry = 0.114 - 0.036 * (u ** 1.35)
            bb, fb = 0.010 * (1.0 - u), 0.014 * (1.0 - u)
        elif zc >= 0.985:
            # Cinched gently at the tie-belt waist (z ~ 0.985)
            u = (zc - 0.985) / (1.250 - 0.985)
            rx = 0.152 + 0.020 * (u ** 0.9)
            ry = 0.104 + 0.010 * (u ** 0.9)
            bb, fb = 0.014, 0.016
        else:
            # Flowing mid-calf A-line wrap skirt below waist belt
            d = (0.985 - zc) / (0.985 - 0.345)
            rx = 0.152 + 0.136 * (d ** 0.90)
            ry = 0.104 + 0.106 * (d ** 0.90)
            bb = 0.028 * smoothstep(0.45, 0.90, zc) + 0.012
            fb = 0.014 + 0.010 * d
        robe_sec.append((zc, 0.0, 0.004 * (1.0 - t), rx, ry, bb, fb))

    def sculpt_robe(x, y, z, ca, sa, ang, vn):
        y += bust_offset(x, z, sa, amp=0.038)
        # Deep wrap V-neckline at front
        if z > 1.150 and sa < -0.25:
            t = smoothstep(1.150, 1.358, z)
            v_w = 0.020 + 0.068 * t
            if abs(x) < v_w:
                dip = (1.0 - abs(x) / v_w) ** 1.15
                z -= 0.165 * dip * t
        # Soft vertical wrap-skirt folds below the waist belt
        if z < 0.985:
            dr = smoothstep(0.985, 0.500, z)
            fold = (math.sin(ang * 12.0) * 0.0085 + math.sin(ang * 6.0 + 0.5) * 0.0055) * dr
            r = max(1e-5, math.hypot(x, y))
            x += (x / r) * fold
            y += (y / r) * fold
        return (x, y, z)

    robe = create_loft_mesh(f"{name}_robe", robe_sec, MAT_06_ROBE, segs=96, subdiv=1, sculpt_fn=sculpt_robe, solidify=0.0026)
    assign_weights(robe, dress_and_gown_weights)
    parts.append(robe)

    # 3. Plush Continuous Shawl Collar Band wrapping back neck -> V-front lapels -> waist overlap!
    shawl_pts = [
        ((-0.035, -0.118, 0.995), 0.022, 0.0075),  # Right lapel tucks under waist belt
        ((-0.048, -0.132, 1.110), 0.024, 0.0080),
        ((-0.066, -0.128, 1.215), 0.025, 0.0085),
        ((-0.088, -0.072, 1.318), 0.026, 0.0090),
        ((-0.084,  0.024, 1.362), 0.026, 0.0090),
        (( 0.0,    0.088, 1.372), 0.028, 0.0095),  # Back neck shawl collar
        (( 0.084,  0.024, 1.362), 0.026, 0.0090),
        (( 0.088, -0.072, 1.318), 0.026, 0.0090),
        (( 0.066, -0.128, 1.215), 0.025, 0.0085),
        (( 0.040, -0.136, 1.110), 0.024, 0.0080),
        (( 0.005, -0.128, 0.995), 0.024, 0.0080),  # Left lapel crosses over front at waist
    ]
    shawl = create_tube_along_points(f"{name}_shawl_collar", shawl_pts, MAT_06_ROBE, segs=14, cap_start=True, cap_end=True, subdiv=1)
    assign_weights(shawl, torso_weights)
    parts.append(shawl)

    # Subtle front wrap overlap trim seam running down from waist to hem
    ov_pts = [
        ((-0.015, -0.128, 0.985), 0.010, 0.0032),
        ((-0.022, -0.148, 0.800), 0.011, 0.0032),
        ((-0.030, -0.178, 0.580), 0.012, 0.0032),
        ((-0.038, -0.214, 0.352), 0.012, 0.0032),
    ]
    overlap = create_tube_along_points(f"{name}_wrap_edge", ov_pts, MAT_06_ROBE, segs=8, cap_start=True, cap_end=True, subdiv=0)
    assign_weights(overlap, dress_and_gown_weights)
    parts.append(overlap)

    # 4. Matching Fabric Waist Tie Belt + Front Knot & Two Long Draped Hanging Ties!
    belt_sec = [
        (0.964, 0.0, 0.0, 0.160, 0.114, 0.014, 0.016),
        (1.006, 0.0, 0.0, 0.160, 0.114, 0.014, 0.016),
    ]
    belt = create_loft_mesh(f"{name}_belt", belt_sec, MAT_06_ROBE, segs=64, subdiv=1, solidify=0.0038)
    assign_weights(belt, torso_weights)
    parts.append(belt)

    knot = create_button(f"{name}_belt_knot", (0.018, -0.132, 0.985), 0.015, MAT_06_ROBE)
    assign_weights(knot, torso_weights)
    parts.append(knot)

    # Two graceful flat-ribbon hanging robe belt ends draping down the front skirt
    tie_l_pts = [
        ((0.024, -0.136, 0.978), 0.016, 0.0042),
        ((0.044, -0.150, 0.870), 0.018, 0.0040),
        ((0.056, -0.168, 0.750), 0.019, 0.0038),
        ((0.064, -0.186, 0.640), 0.020, 0.0036),
    ]
    tie_r_pts = [
        ((0.008, -0.136, 0.978), 0.016, 0.0042),
        ((-0.006, -0.150, 0.875), 0.018, 0.0040),
        ((-0.016, -0.166, 0.765), 0.019, 0.0038),
        ((-0.022, -0.182, 0.665), 0.020, 0.0036),
    ]
    for tname, tpts in (("tie_L", tie_l_pts), ("tie_R", tie_r_pts)):
        tb = create_tube_along_points(f"{name}_{tname}", tpts, MAT_06_ROBE, segs=10, cap_start=True, cap_end=True, subdiv=1)
        assign_weights(tb, dress_and_gown_weights)
        parts.append(tb)

    # 5. Twin Front Patch Pockets on Robe Hips
    for sx, ptag in ((1.0, "L"), (-1.0, "R")):
        pock_parts = create_patch_pocket(f"{name}_pocket_{ptag}", sx * 0.112, -0.148, 0.740, 0.855, 0.088, MAT_06_ROBE)
        for pp in pock_parts:
            assign_weights(pp, dress_and_gown_weights)
            parts.append(pp)

    # 6. Three-Quarter Relaxed Kimono-Style Robe Sleeves (z_end = 0.972)
    for sx in (1.0, -1.0):
        parts.extend(build_relaxed_sleeve(name, sx, 0.972, MAT_06_ROBE_SL, rad_scale=1.32, flare_end=0.022))

    obj = join_objects(parts, name)
    attach_armature(obj)
    return obj


# Build & export all 6 Batch 22 Nightwear & Loungewear Outfits
o22_1 = build_22_01_cotton_nightgown()
o22_2 = build_22_02_modern_nightdress()
o22_3 = build_22_03_pyjama_shirt_set()
o22_4 = build_22_04_lounge_tshirt_shorts()
o22_5 = build_22_05_coord_lounge_set()
o22_6 = build_22_06_robe_nightwear()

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
print(f"Exported Batch 22 Nightwear & Loungewear GLB -> {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


# ============================================================
# 4. RENDER STUDIO 3D THUMBNAIL ATLAS (3x2) — BAREFOOT PER REFERENCE
# ============================================================
OUTFIT_LIST = [
    "nightwear_22_01_cotton_nightgown",
    "nightwear_22_02_modern_nightdress",
    "nightwear_22_03_pyjama_shirt_set",
    "nightwear_22_04_lounge_tshirt_shorts",
    "nightwear_22_05_coord_lounge_set",
    "nightwear_22_06_robe_nightwear",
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

world = bpy.data.worlds.new("Batch22ThumbWorld")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.78, 0.76, 0.74, 1.0)
bg.inputs["Strength"].default_value = 0.72


def add_area(name, loc, rot_deg, energy, size, color):
    ld = bpy.data.lights.new(name, type='AREA')
    ld.energy = energy
    ld.size = size
    ld.color = color
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    lo.rotation_euler = Euler([math.radians(a) for a in rot_deg], 'XYZ')
    scene.collection.objects.link(lo)


add_area("Key", (2.1, -2.0, 2.2), (56, 0, 44), 118, 1.5, (1.0, 0.98, 0.95))
add_area("Fill", (-2.2, -1.6, 1.3), (72, 0, -52), 56, 2.2, (0.90, 0.94, 1.0))
add_area("Rim", (-0.4, 2.2, 1.8), (-60, 0, 180), 82, 1.8, (1.0, 0.94, 0.84))

cam_d = bpy.data.cameras.new("ThumbCam")
cam_d.lens = 52
cam_o = bpy.data.objects.new("ThumbCam", cam_d)
scene.collection.objects.link(cam_o)
scene.camera = cam_o
cam_o.location = Vector((0.22, -3.12, 0.90))
cam_o.rotation_euler = (Vector((0.0, 0.0, 0.84)) - cam_o.location).to_track_quat('-Z', 'Y').to_euler()

bpy.ops.import_scene.gltf(filepath=SISHNA_GLB)
keep_sishna = {
    "sishna_body", "sishna_eyes", "sishna_eyelashes", "sishna_eyelid_L", "sishna_eyelid_R",
    "hair_royal_bun",
}
for o in list(bpy.data.objects):
    if o.type == 'MESH':
        is_keep = any(o.name == k or o.name.startswith(k + ".") for k in keep_sishna)
        o.hide_render = not is_keep
        o.hide_viewport = not is_keep

bpy.ops.import_scene.gltf(filepath=OUT_GLB)

outfit_objs = {}
for o in list(bpy.data.objects):
    if o.type == 'MESH':
        base_name = o.name.split(".")[0]
        if base_name.startswith("nightwear_22_"):
            outfit_objs[base_name] = o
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


COLS, ROWS = 3, 2
atlas = Image.new("RGBA", (COLS * TILE_W, ROWS * TILE_H), (0, 0, 0, 0))
for idx, sname in enumerate(OUTFIT_LIST):
    for k, obj in outfit_objs.items():
        obj.hide_render = (k != sname)
        obj.hide_viewport = (k != sname)
    out_tile = os.path.join(TMP_THUMBS, f"{sname}.png")
    scene.render.filepath = out_tile
    bpy.ops.render.render(write_still=True)
    atlas.paste(make_studio_card(out_tile), ((idx % COLS) * TILE_W, (idx // COLS) * TILE_H))

atlas.save(OUT_ATLAS)
print(f"Saved Batch 22 3D Thumbnail Atlas -> {OUT_ATLAS} ({atlas.size})")
