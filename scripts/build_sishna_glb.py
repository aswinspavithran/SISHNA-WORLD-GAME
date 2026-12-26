"""
Build Sishna's ultra-realistic, fully rigged, modular 3D human avatar (assets/models/sishna.glb).

Realism & Physics Rebuild:
- Approved face 100% preserved: exact head_sections, sculpt_head_vertex, 1024x1024 reference-projected
  face albedo/roughness/normal maps, lifelike eyes, and tucked blink eyelids (Eyelid_L/R).
- Seamless Head-to-Neck-to-Torso integration: neck extends smoothly into skull base (z=1.495) with
  matched Head/Neck weights, sculpted sternocleidomastoid tendons, suprasternal notch, refined
  collarbones, smooth trapezius slope, and 1024x1024 body skin PBR maps matched to the exact face tone.
- Anatomical limbs & articulated hands: sculpted deltoid-bicep-elbow-forearm-wrist transitions,
  anatomical palms (thenar/hypothenar pads, knuckle arch), 5 multi-segment curved fingers with
  fingernails, and dedicated Fingers_L/R articulation bones.
- Lush multi-layered black human hair: 1024x1024 fine strand PBR maps, soft center-part hairline,
  full inner volume mantle, staggered salon-cut S-wave ribbon clumps (zero jagged sawtooth), shoulder
  waves, face-framing tendrils, and a 5-bone hair physics rig (HairBack -> HairBack_Mid -> HairBack_Tip,
  HairFront_L, HairFront_R).
- Premium PBR clothing with real cloth-physics bones (Skirt_Front/Back/L/R, Pallu_Trail):
  - Royal Emerald & Gold Saree: tailored emerald silk blouse (choli) with short sleeves, sculpted
    3D pleated skirt, woven gold zari border, and flush body-hugging draped pallu with physics tail.
  - Maroon Zari Kurti & Cream Trousers: rich raw-silk normal maps, 3D drape folds, gold zari placket/hem.
  - Starlight Gown, Lavender Blouse, Teal Lehenga, Rose Midi, Pink Butterfly Knit, Blue Wide-Leg Denim:
    woven fabric normal/roughness maps, 3D pleats/folds, and guaranteed body-clearance envelopes.
"""
import bpy
import bmesh
import math
import os
import shutil
import numpy as np
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)

TEX_DIR = "/workspace/assets/textures"
TMP_TEX = "/tmp/sishna_tex"
os.makedirs(TMP_TEX, exist_ok=True)
for fn in ("kurti_embroidery.png", "denim_blue.png"):
    src = os.path.join(TEX_DIR, fn)
    if os.path.exists(src):
        shutil.copy2(src, os.path.join(TMP_TEX, fn))


# ============================================================
# 0. PROCEDURAL + PAINTED HIGH-RES PBR TEXTURES (NUMPY + PIL)
# ============================================================
def value_noise_2d(h, w, scale_y, scale_x, seed=42):
    rng = np.random.default_rng(seed)
    gh = max(2, int(scale_y))
    gw = max(2, int(scale_x))
    grid = rng.random((gh, gw), dtype=np.float32)
    img = Image.fromarray((grid * 255).astype(np.uint8), mode="L").resize((w, h), Image.BICUBIC)
    return np.asarray(img, dtype=np.float32) / 255.0


def height_to_normal_png(height_arr, out_path, strength=1.5):
    """Convert 2D float32 heightmap [0,1] into tangent-space normal map PNG."""
    gy, gx = np.gradient(height_arr)
    nx = -gx * strength
    ny = gy * strength
    nz = np.ones_like(height_arr)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    r = np.clip((nx / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    g = np.clip((ny / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    b = np.clip((nz / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    Image.fromarray(np.stack([r, g, b], axis=-1), mode="RGB").save(out_path)


def generate_face_textures(albedo_path, rough_path, normal_path):
    """
    SISHNA 3D FACE TEXTURE GENERATOR (BUILT FROM UPLOADED SISHNA FACE DETAILS REFERENCE SHEET):
    Projects the front-facing neutral portrait from assets/textures/sishna_face_reference_sheet.png
    onto Sishna's 3D head UV map with sub-millimeter landmark alignment (eyes, eyebrows, nose,
    lips, cheeks, jawline, chin), removes the small reference bindi dot so the default forehead is
    100% clean & natural, and generates matched Indian Fair (Warm Undertone) skin tone, micro-pore
    normal map, and realistic roughness map (no plastic/wax sheen).
    Returns (skin_rgb_srgb_array, skin_linear_rgb_tuple) so body skin matches 100%.
    """
    W, H = 1024, 1024
    ref_path = os.path.join(TEX_DIR, "sishna_face_reference_sheet.png")
    if not os.path.exists(ref_path):
        ref_path = os.path.join(TEX_DIR, "sishna_face_ref.png")
    ref_img = Image.open(ref_path).convert("RGB")
    rw_full, rh_full = ref_img.size

    # Top-left front-facing neutral portrait panel of the 1254x1254 reference sheet
    crop = ref_img.crop((0, 0, int(rw_full * 0.3652), int(rh_full * 0.4163)))
    cw, ch = crop.size
    crop_arr = np.asarray(crop, dtype=np.float32).copy()

    # Cleanly heal/remove the small forehead bindi dot at (233/458, 194/522) using bright upper-forehead
    # skin directly above the dot so the default forehead is 100% pure & seamless.
    bx = int(round(cw * (233.0 / 458.0)))
    by = int(round(ch * (194.0 / 522.0)))
    fh_above = crop_arr[max(0, by - 28):max(1, by - 14), max(0, bx - 14):min(cw, bx + 14)]
    fh_fill = fh_above.mean(axis=(0, 1))
    yy_b, xx_b = np.mgrid[0:ch, 0:cw]
    db = np.sqrt((xx_b - bx) ** 2 + (yy_b - by) ** 2)
    b_mask = np.clip((11.0 - db) / 5.0, 0.0, 1.0)[:, :, None]
    crop_arr = crop_arr * (1.0 - b_mask) + fh_fill[None, None, :] * b_mask

    # Sample true Indian Fair (Warm Undertone) skin tone from well-lit cheek & forehead centers
    cheek_l = crop_arr[int(ch * 0.54):int(ch * 0.62), int(cw * 0.32):int(cw * 0.42)]
    cheek_r = crop_arr[int(ch * 0.54):int(ch * 0.62), int(cw * 0.58):int(cw * 0.68)]
    forehead = crop_arr[int(ch * 0.25):int(ch * 0.33), int(cw * 0.43):int(cw * 0.57)]
    skin_rgb = (
        cheek_l.mean(axis=(0, 1)) * 0.42
        + cheek_r.mean(axis=(0, 1)) * 0.26
        + forehead.mean(axis=(0, 1)) * 0.32
    )
    skin_rgb = np.clip(skin_rgb * 1.03, 0, 255)

    # Organic base skin canvas (subtle warm micro-variation + soft pore texture for sides/back/neck)
    n1 = value_noise_2d(H, W, 28, 28, seed=11) - 0.5
    n2 = value_noise_2d(H, W, 110, 110, seed=23) - 0.5
    n3 = value_noise_2d(H, W, 240, 240, seed=37) - 0.5
    base = np.zeros((H, W, 3), dtype=np.float32)
    base[:, :, 0] = skin_rgb[0] + n1 * 4.5 + n2 * 2.4 + n3 * 1.2
    base[:, :, 1] = skin_rgb[1] + n1 * 3.6 + n2 * 2.0 + n3 * 1.0
    base[:, :, 2] = skin_rgb[2] + n1 * 3.2 + n2 * 1.7 + n3 * 0.9

    # Exact landmark-calibrated cylindrical-to-orthographic projection:
    # - Mid-eye X = 228.5/458, Inter-eye = 129/458 -> half_w_px = 145.1/458
    # - Eyes at v = 0.5168 (z = 1.5628) -> py = 220.5/522
    # - Lips at v = 0.2226 (z = 1.4963) -> py = 361.0/522
    # - Chin at v = 0.0708 (z = 1.4620) -> py = 433.5/522
    cx_px = cw * (228.5 / 458.0)
    half_w_px = cw * (145.1 / 458.0)
    eye_y_px = ch * (220.5 / 522.0)
    px_per_v = ch * (477.6 / 522.0)

    rx_profile_v = np.array([0.00, 0.05, 0.12, 0.22, 0.34, 0.46, 0.58, 0.72, 0.85, 1.00], dtype=np.float32)
    rx_profile_w = np.array([0.52, 0.62, 0.74, 0.84, 0.93, 0.98, 1.00, 0.99, 0.91, 0.50], dtype=np.float32)

    u_grid = np.linspace(0.0, 1.0, W, endpoint=False, dtype=np.float32)[None, :]
    v_grid = np.linspace(1.0, 0.0, H, dtype=np.float32)[:, None]

    ang = math.pi * 0.5 + 2.0 * math.pi * u_grid
    ca = np.cos(ang)
    sa = np.sin(ang)

    rx_ratio = np.interp(v_grid[:, 0], rx_profile_v, rx_profile_w)[:, None]

    px = cx_px + ca * rx_ratio * half_w_px
    py = eye_y_px + (0.5168 - v_grid) * px_per_v

    px_clamped = np.clip(px, 0.0, cw - 1.001)
    py_clamped = np.clip(py, 0.0, ch - 1.001)
    x0 = np.floor(px_clamped).astype(np.int32)
    y0 = np.floor(py_clamped).astype(np.int32)
    x1 = np.minimum(x0 + 1, cw - 1)
    y1 = np.minimum(y0 + 1, ch - 1)
    fx = (px_clamped - x0)[:, :, None]
    fy = (py_clamped - y0)[:, :, None]

    c00 = crop_arr[y0, x0]
    c10 = crop_arr[y0, x1]
    c01 = crop_arr[y1, x0]
    c11 = crop_arr[y1, x1]
    sampled = (
        c00 * (1.0 - fx) * (1.0 - fy)
        + c10 * fx * (1.0 - fy)
        + c01 * (1.0 - fx) * fy
        + c11 * fx * fy
    )
    # Soft, radiant doll-like skin finish: gently smooth mid-dark shadows so skin looks velvety & luminous
    s_norm = np.clip(sampled / 255.0, 0.0, 1.0)
    luma = 0.299 * s_norm[:, :, 0] + 0.587 * s_norm[:, :, 1] + 0.114 * s_norm[:, :, 2]
    # Lift mid-dark skin shadows (luma 0.22..0.72) while keeping dark eyes/brows/lashes crisp (<0.20)
    skin_shadow_mask = np.clip((luma - 0.20) / 0.18, 0.0, 1.0) * np.clip((0.76 - luma) / 0.32, 0.0, 1.0)
    sampled = np.clip((s_norm + skin_shadow_mask[:, :, None] * 0.072) * 255.0 * 1.035, 0, 255)

    def smooth_np(e0, e1, val):
        t = np.clip((val - e0) / np.maximum(1e-6, e1 - e0), 0.0, 1.0)
        return t * t * (3.0 - 2.0 * t)

    # Smooth oval facial mask: narrows above brow line (excludes temple hair) AND along lower jaw/chin
    temple_narrow = 0.24 * smooth_np(0.56, 0.74, v_grid)
    jaw_narrow = 0.26 * (1.0 - smooth_np(0.10, 0.30, v_grid))
    m_front = 1.0 - smooth_np(-0.46, -0.14, sa)
    m_horiz = 1.0 - smooth_np(0.60 - temple_narrow - jaw_narrow, 0.78 - temple_narrow - jaw_narrow, np.abs(ca))
    m_top = 1.0 - smooth_np(0.66, 0.74, v_grid)
    m_bot = smooth_np(0.105, 0.175, v_grid)
    mask = (m_front * m_horiz * m_top * m_bot)[:, :, None]

    final_rgb = base * (1.0 - mask) + sampled * mask

    # Ultra-soft natural baby-hair root feathering ONLY high above the arched hairline (v > 0.80)
    hair_arch_v = 0.830 - 0.055 * np.minimum(1.0, (np.abs(ca) / 0.75) ** 1.5)
    root_blend = smooth_np(hair_arch_v, hair_arch_v + 0.055, v_grid) * (0.45 + 0.55 * smooth_np(-0.20, 0.40, sa))
    root_col = np.array([24.0, 18.0, 19.0], dtype=np.float32)[None, None, :]
    final_rgb = final_rgb * (1.0 - root_blend[:, :, None] * 0.78) + root_col * (root_blend[:, :, None] * 0.78)

    img = Image.fromarray(np.clip(final_rgb, 0, 255).astype(np.uint8), mode="RGB")

    def uv_to_px(u, v):
        return (u * W, (1.0 - v) * H)

    def soft_ellipse(u, v, ru, rv, color, blur=24):
        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        cx, cy = uv_to_px(u, v)
        d.ellipse([cx - ru * W, cy - rv * H, cx + ru * W, cy + rv * H], fill=color)
        if blur > 0:
            layer = layer.filter(ImageFilter.GaussianBlur(blur))
        img.paste(layer, (0, 0), layer)

    # Soft doll-like natural radiance: rosy-peach cheek apples, luminous under-eye, soft nose/chin glow, petal-rose lips!
    for su in (-1, 1):
        # Soft rosy-peach doll blush on cheek apples
        soft_ellipse(0.50 + su * 0.088, 0.414, 0.048, 0.032, (238, 134, 132, 42), blur=30)
        soft_ellipse(0.50 + su * 0.084, 0.422, 0.030, 0.020, (246, 160, 152, 28), blur=22)
        # Fresh warm under-eye brightener
        soft_ellipse(0.50 + su * 0.075, 0.486, 0.028, 0.013, (250, 222, 206, 46), blur=16)
        # Subtle warm champagne glow on upper cheekbone
        soft_ellipse(0.50 + su * 0.086, 0.452, 0.026, 0.012, (255, 242, 228, 26), blur=18)
    # Delicate nose bridge, cute nose tip & forehead glow
    soft_ellipse(0.50, 0.435, 0.010, 0.048, (255, 244, 232, 24), blur=14)
    soft_ellipse(0.50, 0.354, 0.012, 0.010, (255, 236, 224, 30), blur=10)
    soft_ellipse(0.50, 0.655, 0.068, 0.036, (255, 242, 228, 22), blur=26)
    # Soft natural petal-rose lip warmth & gentle cupid's bow sheen
    soft_ellipse(0.50, 0.222, 0.036, 0.017, (206, 98, 106, 46), blur=12)
    soft_ellipse(0.50, 0.214, 0.018, 0.007, (248, 186, 184, 34), blur=6)
    # Crisp, sparkling dual doll-like wet-cornea eye catchlights
    for su in (-1, 1):
        soft_ellipse(0.50 + su * 0.075 - 0.005, 0.523, 0.0048, 0.0048, (255, 254, 250, 250), blur=1)
        soft_ellipse(0.50 + su * 0.075 + 0.004, 0.512, 0.0026, 0.0026, (255, 248, 238, 185), blur=1)

    img.save(albedo_path)

    # Anatomical roughness map: velvety soft porcelain-warm skin (0.55), dewy cheekbone/nose glow,
    # plush satin-moist lips (0.22), glossy wet cornea on eyes (0.02)
    RW, RH = 512, 512
    rough = np.full((RH, RW), 0.55, dtype=np.float32)
    rn = value_noise_2d(RH, RW, 128, 128, seed=91) - 0.5
    rough += rn * 0.024
    r_img = Image.fromarray(np.clip(rough * 255, 0, 255).astype(np.uint8), mode="L")

    def r_spot(u, v, ru, rv, val, blur=12, alpha=210):
        ly = Image.new("RGBA", (RW, RH), (0, 0, 0, 0))
        d = ImageDraw.Draw(ly)
        cx, cy = u * RW, (1.0 - v) * RH
        c = int(val * 255)
        d.ellipse([cx - ru * RW, cy - rv * RH, cx + ru * RW, cy + rv * RH], fill=(c, c, c, alpha))
        if blur > 0:
            ly = ly.filter(ImageFilter.GaussianBlur(blur))
        r_img.paste(ly.convert("L"), (0, 0), ly.split()[3])

    r_spot(0.50, 0.68, 0.09, 0.05, 0.47, blur=18, alpha=130)
    r_spot(0.50, 0.40, 0.014, 0.06, 0.40, blur=10, alpha=150)
    for su in (-1, 1):
        r_spot(0.50 + su * 0.088, 0.42, 0.044, 0.028, 0.44, blur=14, alpha=140)
    r_spot(0.50, 0.222, 0.042, 0.021, 0.22, blur=8, alpha=220)
    for su in (-1, 1):
        r_spot(0.50 + su * 0.075, 0.517, 0.026, 0.018, 0.02, blur=2, alpha=255)
    r_img.save(rough_path)

    # Fine multi-scale human skin micro-pore normal map (extra soft & velvety)
    h_pore = value_noise_2d(RH, RW, 240, 240, seed=105) * 0.60 + value_noise_2d(RH, RW, 90, 90, seed=106) * 0.40
    height_to_normal_png(h_pore, normal_path, strength=0.09)

    srgb = skin_rgb / 255.0
    lin = np.where(srgb <= 0.04045, srgb / 12.92, ((srgb + 0.055) / 1.055) ** 2.4)
    return skin_rgb, (float(lin[0]), float(lin[1]), float(lin[2]))


def generate_body_skin_textures(skin_rgb, albedo_path, rough_path, normal_path):
    """
    1024x1024 realistic body skin albedo, roughness, and micro-pore normal maps matched 100%
    to the exact sampled face skin_rgb so neck, shoulders, chest, arms, hands, and legs have
    the same luminous, non-plastic organic skin quality as the approved face.
    """
    W, H = 1024, 1024
    n_broad = value_noise_2d(H, W, 18, 18, seed=201) - 0.5
    n_med = value_noise_2d(H, W, 64, 64, seed=202) - 0.5
    n_fine = value_noise_2d(H, W, 180, 180, seed=203) - 0.5

    # Subtle warm blood-flow undertone modulation (subsurface vitality)
    warm_var = value_noise_2d(H, W, 24, 24, seed=204) - 0.5

    arr = np.zeros((H, W, 3), dtype=np.float32)
    arr[:, :, 0] = skin_rgb[0] + n_broad * 4.5 + n_med * 3.0 + n_fine * 1.8 + warm_var * 3.5
    arr[:, :, 1] = skin_rgb[1] + n_broad * 3.8 + n_med * 2.4 + n_fine * 1.4 - warm_var * 1.0
    arr[:, :, 2] = skin_rgb[2] + n_broad * 3.2 + n_med * 2.0 + n_fine * 1.2 - warm_var * 1.5
    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB").save(albedo_path)

    # Velvety skin roughness matching face (0.52 - 0.58) with micro-variation
    RW, RH = 512, 512
    rn1 = value_noise_2d(RH, RW, 48, 48, seed=205) - 0.5
    rn2 = value_noise_2d(RH, RW, 160, 160, seed=206) - 0.5
    rough = np.clip(0.55 + rn1 * 0.045 + rn2 * 0.025, 0.45, 0.65)
    Image.fromarray((rough * 255.0).astype(np.uint8), mode="L").save(rough_path)

    # Fine skin pore + micro-grain normal map
    h_pore = value_noise_2d(RH, RW, 220, 220, seed=207) * 0.6 + value_noise_2d(RH, RW, 84, 84, seed=208) * 0.4
    height_to_normal_png(h_pore, normal_path, strength=0.20)


def generate_torso_skin_textures(skin_rgb, albedo_path, rough_path, normal_path):
    """
    1024x1024 torso-specific skin PBR maps (uv_scale=1.0, 100% matched SKIN_SRGB) with a
    subtle, anatomically realistic navel (belly button) and delicate linea alba midriff contour
    at (u=0.50, v=0.384 -> z=1.015). Keeps arms, legs, and ears clean on MAT_SKIN.
    """
    W, H = 1024, 1024
    n_broad = value_noise_2d(H, W, 18, 18, seed=211) - 0.5
    n_med = value_noise_2d(H, W, 64, 64, seed=212) - 0.5
    n_fine = value_noise_2d(H, W, 180, 180, seed=213) - 0.5
    warm_var = value_noise_2d(H, W, 24, 24, seed=214) - 0.5

    arr = np.zeros((H, W, 3), dtype=np.float32)
    arr[:, :, 0] = skin_rgb[0] + n_broad * 4.5 + n_med * 3.0 + n_fine * 1.8 + warm_var * 3.5
    arr[:, :, 1] = skin_rgb[1] + n_broad * 3.8 + n_med * 2.4 + n_fine * 1.4 - warm_var * 1.0
    arr[:, :, 2] = skin_rgb[2] + n_broad * 3.2 + n_med * 2.0 + n_fine * 1.2 - warm_var * 1.5

    # UV grid: u in [0, 1] (u=0.50 is exact front center), v in [0, 1] (v=0 at z=0.795, v=1 at z=1.368)
    u_grid = np.linspace(0.0, 1.0, W, endpoint=False, dtype=np.float32)[None, :]
    v_grid = np.linspace(1.0, 0.0, H, dtype=np.float32)[:, None]

    # Navel center: z=1.015 -> v = (1.015 - 0.795) / (1.368 - 0.795) = 0.384
    nv_u = 0.500
    nv_v = 0.384
    du = (u_grid - nv_u) / 0.0145   # ~1.0 cm horizontal half-width on waist circumference (~70cm)
    dv = (v_grid - nv_v) / 0.0175   # ~1.0 cm vertical half-height (natural vertical almond oval)
    r2 = du * du + dv * dv

    # Outer soft ambient dimple around navel
    outer_dimple = np.exp(-r2 * 0.55)
    # Inner vertical-oval cavity shadow (deepest slightly toward upper hood)
    dv_in = (v_grid - (nv_v + 0.0022)) / 0.0098
    du_in = (u_grid - nv_u) / 0.0068
    inner_cav = np.exp(-(du_in * du_in + dv_in * dv_in) * 1.35)
    # Soft upper hood shadow crescent
    dv_hood = (v_grid - (nv_v + 0.0055)) / 0.0052
    du_hood = (u_grid - nv_u) / 0.0095
    upper_hood = np.exp(-(du_hood * du_hood + dv_hood * dv_hood) * 1.6)
    # Delicate soft lower rim highlight catching palace light
    dv_rim = (v_grid - (nv_v - 0.0135)) / 0.0065
    du_rim = (u_grid - nv_u) / 0.0110
    lower_rim = np.exp(-(du_rim * du_rim + dv_rim * dv_rim) * 1.4)

    # Very subtle vertical linea alba midline shading above navel
    du_la = (u_grid - nv_u) / 0.011
    dv_la = (v_grid - 0.485) / 0.075
    linea_alba = np.exp(-(du_la * du_la + dv_la * dv_la)) * 0.032

    # Warm-brown anatomical skin shadow tone (never muddy grey!)
    shadow_factor = np.clip(outer_dimple * 0.085 + inner_cav * 0.34 + upper_hood * 0.16 + linea_alba, 0.0, 0.46)
    arr[:, :, 0] = arr[:, :, 0] * (1.0 - shadow_factor * 0.86) + lower_rim * 7.5
    arr[:, :, 1] = arr[:, :, 1] * (1.0 - shadow_factor * 1.02) + lower_rim * 6.0
    arr[:, :, 2] = arr[:, :, 2] * (1.0 - shadow_factor * 1.08) + lower_rim * 5.0
    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB").save(albedo_path)

    # Roughness: slightly more matte inside the navel recess (0.66) vs velvety midriff skin (0.54)
    RW, RH = 512, 512
    rn1 = value_noise_2d(RH, RW, 48, 48, seed=215) - 0.5
    rn2 = value_noise_2d(RH, RW, 160, 160, seed=216) - 0.5
    inner_cav_512 = np.asarray(
        Image.fromarray(np.clip(inner_cav * 255.0, 0, 255).astype(np.uint8), mode="L").resize((RW, RH), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0
    rough = np.clip(0.55 + rn1 * 0.042 + rn2 * 0.022 + inner_cav_512 * 0.12, 0.45, 0.72)
    Image.fromarray((rough * 255.0).astype(np.uint8), mode="L").save(rough_path)

    # Normal map: micro-pore grain + smooth inward navel depression & subtle upper hood lip
    h_pore = value_noise_2d(RH, RW, 220, 220, seed=217) * 0.6 + value_noise_2d(RH, RW, 84, 84, seed=218) * 0.4
    outer_512 = np.asarray(
        Image.fromarray(np.clip(outer_dimple * 255.0, 0, 255).astype(np.uint8), mode="L").resize((RW, RH), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0
    rim_512 = np.asarray(
        Image.fromarray(np.clip(lower_rim * 255.0, 0, 255).astype(np.uint8), mode="L").resize((RW, RH), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0
    h_navel = np.clip(h_pore * 0.22 + 0.55 - outer_512 * 0.22 - inner_cav_512 * 0.45 + rim_512 * 0.08, 0.0, 1.0)
    height_to_normal_png(h_navel, normal_path, strength=1.15)



def generate_eye_texture(out_path):
    S = 512
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    cx, cy = S * 0.5, S * 0.5
    dx = (xx - cx) / (S * 0.5)
    dy = (yy - cy) / (S * 0.5)
    r = np.sqrt(dx * dx + dy * dy)
    theta = np.arctan2(dy, dx)

    img = np.zeros((S, S, 3), dtype=np.float32)
    sclera_grad = np.clip((r - 0.42) / 0.58, 0.0, 1.0)
    img[:, :, 0] = 242.0 - sclera_grad * 12.0
    img[:, :, 1] = 236.0 - sclera_grad * 24.0
    img[:, :, 2] = 232.0 - sclera_grad * 28.0

    iris_r = 0.52
    pupil_r = 0.21
    rng = np.random.default_rng(19)
    n_rays = 240
    ray_vals = rng.random(n_rays).astype(np.float32)
    ang_idx = ((theta + math.pi) / (2.0 * math.pi) * n_rays) % n_rays
    idx0 = np.floor(ang_idx).astype(np.int32)
    idx1 = (idx0 + 1) % n_rays
    frac = ang_idx - idx0
    fibers = ray_vals[idx0] * (1.0 - frac) + ray_vals[idx1] * frac
    fibers2 = np.sin(theta * 28.0 + r * 14.0) * 0.5 + 0.5
    stroma = fibers * 0.65 + fibers2 * 0.35

    t_iris = np.clip((r - pupil_r) / max(1e-4, iris_r - pupil_r), 0.0, 1.0)
    limbal = np.clip((t_iris - 0.70) / 0.30, 0.0, 1.0) ** 1.4
    inner_glow = np.exp(-((t_iris - 0.24) / 0.20) ** 2)

    ir_r = (36.0 + stroma * 38.0 + inner_glow * 34.0) * (1.0 - limbal * 0.72)
    ir_g = (19.0 + stroma * 22.0 + inner_glow * 20.0) * (1.0 - limbal * 0.75)
    ir_b = (12.0 + stroma * 12.0 + inner_glow * 9.0) * (1.0 - limbal * 0.78)

    lid_shadow = 1.0 - 0.34 * np.clip((-dy - 0.08) / 0.55, 0.0, 1.0)

    iris_mask = np.clip((iris_r + 0.022 - r) / 0.036, 0.0, 1.0)
    img[:, :, 0] = img[:, :, 0] * (1.0 - iris_mask) + ir_r * iris_mask
    img[:, :, 1] = img[:, :, 1] * (1.0 - iris_mask) + ir_g * iris_mask
    img[:, :, 2] = img[:, :, 2] * (1.0 - iris_mask) + ir_b * iris_mask

    pupil_mask = np.clip((pupil_r + 0.015 - r) / 0.024, 0.0, 1.0)
    img[:, :, 0] = img[:, :, 0] * (1.0 - pupil_mask) + 6.0 * pupil_mask
    img[:, :, 1] = img[:, :, 1] * (1.0 - pupil_mask) + 5.0 * pupil_mask
    img[:, :, 2] = img[:, :, 2] * (1.0 - pupil_mask) + 6.0 * pupil_mask

    img *= lid_shadow[:, :, None]

    pil = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(pil, "RGBA")
    d.ellipse([cx - 46, cy - 54, cx - 22, cy - 30], fill=(255, 250, 240, 235))
    d.ellipse([cx + 26, cy + 28, cx + 38, cy + 40], fill=(255, 242, 224, 145))
    pil.save(out_path)


def generate_hair_textures(albedo_path, normal_path, rough_path):
    """
    1024x1024 ultra-fine longitudinal hair strand PBR maps:
    - Rich jet-espresso black with subtle warm dark-mahogany anisotropic strand highlights
    - Deeper root shading at top (v=0) and soft glossy mid-length band
    - Crisp multi-frequency fiber normal map so hair catches palace light like real silk strands
    """
    W, H = 1024, 1024
    rng = np.random.default_rng(55)
    col_ultra = rng.random((1, W)).astype(np.float32)
    col_fine = value_noise_2d(H, W, 10, 480, seed=57)
    col_med = value_noise_2d(H, W, 6, 180, seed=56)
    col_clump = value_noise_2d(H, W, 4, 42, seed=58)

    # Subtle gentle wave modulation along length
    yy = np.linspace(0.0, 1.0, H, dtype=np.float32)[:, None]
    xx = np.linspace(0.0, 1.0, W, dtype=np.float32)[None, :]
    micro_strand = np.sin(xx * math.pi * 2.0 * 140.0 + np.sin(yy * math.pi * 4.0) * 1.4) * 0.5 + 0.5

    strand = col_fine * 0.40 + col_med * 0.25 + micro_strand * 0.20 + col_clump * 0.10 + col_ultra * 0.05

    # Natural root depth & glossy mid-shaft highlight band
    root_dark = 0.62 + 0.38 * np.clip(yy * 2.6, 0.0, 1.0)
    aniso_band = 1.0 + 0.22 * np.exp(-(((yy - 0.32) / 0.16) ** 2)) + 0.14 * np.exp(-(((yy - 0.68) / 0.18) ** 2))

    # Rich natural jet-espresso black (never flat #000000 void, never grey plastic)
    r = (10.0 + strand * 22.0) * root_dark * aniso_band
    g = (7.5 + strand * 15.0) * root_dark * aniso_band
    b = (9.5 + strand * 13.5) * root_dark * aniso_band
    Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB").save(albedo_path)

    # Downscale height to 512 for compact normal/roughness
    h512 = np.asarray(
        Image.fromarray(np.clip(strand * 255.0, 0, 255).astype(np.uint8), mode="L").resize((512, 512), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0
    height_to_normal_png(h512, normal_path, strength=3.0)
    rough = np.clip((0.24 + (1.0 - h512) * 0.22) * 255.0, 0, 255).astype(np.uint8)
    Image.fromarray(rough, mode="L").save(rough_path)


def generate_emerald_saree_textures(albedo_path, normal_path, rough_path):
    """
    1024x1024 luxurious Banarasi emerald silk saree texture:
    - Fine cross-hatched silk weave with subtle gold zari floral buttis (motifs)
    - Soft vertical pleat & drape shading
    - Woven silk normal map + satin roughness variation
    """
    W, H = 1024, 1024
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

    # Fine silk warp & weft micro-weave
    warp = np.sin(xx * 0.95) * 0.5 + 0.5
    weft = np.sin(yy * 1.15) * 0.5 + 0.5
    silk_tex = warp * 0.52 + weft * 0.48
    slub = value_noise_2d(H, W, 240, 24, seed=301) - 0.5
    drape_shade = np.sin(xx / W * math.pi * 2.0 * 14.0) * 0.5 + 0.5
    soft_var = value_noise_2d(H, W, 16, 16, seed=302) - 0.5

    # Rich royal emerald green silk (#0d5c42 -> luminous teal-emerald sheen)
    r = 16.0 + silk_tex * 14.0 + drape_shade * 12.0 + soft_var * 8.0 + slub * 6.0
    g = 86.0 + silk_tex * 24.0 + drape_shade * 26.0 + soft_var * 14.0 + slub * 10.0
    b = 62.0 + silk_tex * 18.0 + drape_shade * 20.0 + soft_var * 10.0 + slub * 8.0

    # Delicate woven gold zari diamond/floral buttis spaced gracefully across the silk
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    gold_motif = (218, 178, 86, 135)
    gold_dot = (242, 208, 120, 175)
    for row in range(8):
        cy = int((row + 0.5) * H / 8)
        x_shift = (W // 16) if (row % 2 == 1) else 0
        for col in range(8):
            cx = (int((col + 0.5) * W / 8) + x_shift) % W
            pts = [(cx, cy - 11), (cx + 8, cy), (cx, cy + 11), (cx - 8, cy)]
            d.polygon(pts, fill=gold_motif)
            d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=gold_dot)

    # Rich woven gold zari border band along bottom (v near 0 -> y near H)
    for y_band, h_band, col_b in (
        (H - 120, 14, (215, 172, 74, 230)),
        (H - 98, 72, (194, 148, 56, 220)),
        (H - 18, 18, (226, 186, 88, 240)),
    ):
        d.rectangle([0, y_band, W, y_band + h_band], fill=col_b)
    # Intricate diamond zari pattern inside border
    for x in range(16, W, 32):
        cy = H - 62
        d.polygon([(x, cy - 22), (x + 12, cy), (x, cy + 22), (x - 12, cy)], outline=(248, 220, 138, 220), width=2)
        d.ellipse([x - 4, cy - 4, x + 4, cy + 4], fill=(252, 228, 154, 230))

    img.save(albedo_path)

    # Silk weave + subtle pleat normal map
    h_arr = silk_tex * 0.45 + drape_shade * 0.35 + (slub + 0.5) * 0.20
    h512 = np.asarray(
        Image.fromarray(np.clip(h_arr * 255.0, 0, 255).astype(np.uint8), mode="L").resize((512, 512), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0
    height_to_normal_png(h512, normal_path, strength=1.35)

    # Silk sheen roughness (0.34 - 0.46, shinier on zari border)
    rough = 0.36 + (1.0 - h512) * 0.12
    rough[int(512 * 0.88):, :] = 0.24
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(rough_path)


def generate_gold_zari_textures(albedo_path, normal_path):
    """512x512 woven metallic antique-gold zari brocade texture for saree pallu & trims."""
    W, H = 512, 512
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    weave = (np.sin(xx * 1.4) * 0.5 + 0.5) * 0.5 + (np.sin(yy * 1.4) * 0.5 + 0.5) * 0.5
    chevron = np.sin((xx * 0.25 + np.abs(yy - H * 0.5) * 0.18)) * 0.5 + 0.5
    pat = weave * 0.55 + chevron * 0.45

    r = 198.0 + pat * 44.0
    g = 152.0 + pat * 42.0
    b = 62.0 + pat * 30.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(img, "RGBA")
    # Delicate emerald & gold woven selvedge edges along left/right of pallu ribbon
    d.rectangle([0, 0, 34, H], fill=(16, 84, 58, 225))
    d.rectangle([W - 34, 0, W, H], fill=(16, 84, 58, 225))
    d.rectangle([34, 0, 44, H], fill=(242, 206, 114, 240))
    d.rectangle([W - 44, 0, W - 34, H], fill=(242, 206, 114, 240))
    img.save(albedo_path)
    height_to_normal_png(pat, normal_path, strength=1.8)


def generate_fabric_weave_normal(out_path, freq=1.2, strength=1.1, seed=401):
    """512x512 reusable fine woven silk/cotton-linen fabric normal map for premium cloth shading."""
    W, H = 512, 512
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    warp = np.sin(xx * freq) * 0.5 + 0.5
    weft = np.sin(yy * freq * 1.1) * 0.5 + 0.5
    slub = value_noise_2d(H, W, 140, 20, seed=seed) * 0.35 + value_noise_2d(H, W, 36, 36, seed=seed + 1) * 0.25
    h = warp * 0.25 + weft * 0.25 + slub
    height_to_normal_png(h, out_path, strength=strength)


def generate_pink_knit_textures(albedo_path, normal_path):
    W, H = 1024, 1024
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    rib = np.sin(xx / W * 2.0 * math.pi * 128.0) * 0.5 + 0.5
    stitch = np.sin(yy / H * 2.0 * math.pi * 220.0 + rib * 1.4) * 0.5 + 0.5
    heather = value_noise_2d(H, W, 160, 160, seed=71) - 0.5
    knit_h = rib * 0.72 + stitch * 0.20 + heather * 0.16

    r = 216.0 + (knit_h - 0.5) * 26.0 + heather * 10.0
    g = 118.0 + (knit_h - 0.5) * 24.0 + heather * 8.0
    b = 148.0 + (knit_h - 0.5) * 24.0 + heather * 9.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")

    cx, cy = int(W * 0.50), int(H * (1.0 - 0.66))
    bf = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(bf)
    outline_col = (28, 10, 18, 255)
    wing_outer = (128, 36, 68, 248)
    wing_inner = (212, 106, 138, 238)
    for sx in (-1, 1):
        uw = [
            (cx + sx * 4, cy - 3),
            (cx + sx * 22, cy - 38),
            (cx + sx * 48, cy - 46),
            (cx + sx * 52, cy - 22),
            (cx + sx * 32, cy + 3),
        ]
        d.polygon(uw, fill=wing_outer, outline=outline_col, width=4)
        uw_in = [
            (cx + sx * 9, cy - 5),
            (cx + sx * 23, cy - 30),
            (cx + sx * 39, cy - 32),
            (cx + sx * 41, cy - 16),
            (cx + sx * 27, cy - 1),
        ]
        d.polygon(uw_in, fill=wing_inner)
        d.line([(cx + sx * 6, cy - 4), (cx + sx * 42, cy - 36)], fill=outline_col, width=3)
        d.line([(cx + sx * 6, cy - 1), (cx + sx * 44, cy - 18)], fill=outline_col, width=3)

        lw = [
            (cx + sx * 4, cy + 4),
            (cx + sx * 30, cy + 6),
            (cx + sx * 36, cy + 30),
            (cx + sx * 19, cy + 38),
            (cx + sx * 5, cy + 22),
        ]
        d.polygon(lw, fill=wing_outer, outline=outline_col, width=4)
        lw_in = [
            (cx + sx * 8, cy + 8),
            (cx + sx * 24, cy + 11),
            (cx + sx * 27, cy + 26),
            (cx + sx * 16, cy + 30),
        ]
        d.polygon(lw_in, fill=wing_inner)
        d.line([(cx + sx * 3, cy - 18), (cx + sx * 12, cy - 44), (cx + sx * 19, cy - 50)], fill=outline_col, width=3)

    d.ellipse([cx - 5, cy - 22, cx + 5, cy + 28], fill=outline_col)
    img.paste(bf, (0, 0), bf)
    img.save(albedo_path)

    h_small = np.asarray(
        Image.fromarray(np.clip(knit_h * 255, 0, 255).astype(np.uint8), mode="L").resize((512, 512), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0
    height_to_normal_png(h_small, normal_path, strength=1.8)


def generate_denim_textures(albedo_path, normal_path):
    W, H = 1024, 1024
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    twill = np.sin((xx + yy * 1.6) * 0.42) * 0.5 + 0.5
    warp = np.sin(xx * 0.85) * 0.5 + 0.5
    fade = value_noise_2d(H, W, 18, 18, seed=82)
    fine = value_noise_2d(H, W, 220, 220, seed=83) - 0.5
    weave = twill * 0.55 + warp * 0.25 + fine * 0.25

    r = 56.0 + fade * 28.0 + weave * 20.0
    g = 88.0 + fade * 34.0 + weave * 22.0
    b = 128.0 + fade * 38.0 + weave * 24.0
    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB")

    d = ImageDraw.Draw(img, "RGBA")
    stitch = (204, 158, 92, 185)
    for sx_u in (0.25, 0.75):
        x0 = int(sx_u * W)
        for y in range(0, H, 14):
            d.line([(x0 - 3, y), (x0 - 3, y + 8)], fill=stitch, width=2)
            d.line([(x0 + 3, y), (x0 + 3, y + 8)], fill=stitch, width=2)
    for y_off in (H - 26, H - 18):
        for x in range(0, W, 14):
            d.line([(x, y_off), (x + 8, y_off)], fill=stitch, width=2)

    img.save(albedo_path)

    h_small = np.asarray(
        Image.fromarray(np.clip(weave * 255, 0, 255).astype(np.uint8), mode="L").resize((512, 512), Image.BILINEAR),
        dtype=np.float32,
    ) / 255.0
    height_to_normal_png(h_small, normal_path, strength=1.5)


SKIN_SRGB, SKIN_LINEAR_RGB = generate_face_textures(
    os.path.join(TMP_TEX, "sishna_face_albedo.png"),
    os.path.join(TMP_TEX, "sishna_face_rough.png"),
    os.path.join(TMP_TEX, "sishna_face_normal.png"),
)
generate_body_skin_textures(
    SKIN_SRGB,
    os.path.join(TMP_TEX, "sishna_body_albedo.png"),
    os.path.join(TMP_TEX, "sishna_body_rough.png"),
    os.path.join(TMP_TEX, "sishna_body_normal.png"),
)
generate_torso_skin_textures(
    SKIN_SRGB,
    os.path.join(TMP_TEX, "sishna_torso_albedo.png"),
    os.path.join(TMP_TEX, "sishna_torso_rough.png"),
    os.path.join(TMP_TEX, "sishna_torso_normal.png"),
)
generate_eye_texture(os.path.join(TMP_TEX, "sishna_eye_albedo.png"))
generate_hair_textures(
    os.path.join(TMP_TEX, "sishna_hair_albedo.png"),
    os.path.join(TMP_TEX, "sishna_hair_normal.png"),
    os.path.join(TMP_TEX, "sishna_hair_rough.png"),
)
generate_emerald_saree_textures(
    os.path.join(TMP_TEX, "sishna_saree_albedo.png"),
    os.path.join(TMP_TEX, "sishna_saree_normal.png"),
    os.path.join(TMP_TEX, "sishna_saree_rough.png"),
)
generate_gold_zari_textures(
    os.path.join(TMP_TEX, "sishna_zari_albedo.png"),
    os.path.join(TMP_TEX, "sishna_zari_normal.png"),
)
generate_fabric_weave_normal(os.path.join(TMP_TEX, "sishna_silk_normal.png"), freq=1.35, strength=1.1, seed=411)
generate_pink_knit_textures(
    os.path.join(TMP_TEX, "sishna_pink_knit_albedo.png"),
    os.path.join(TMP_TEX, "sishna_pink_knit_normal.png"),
)
generate_denim_textures(
    os.path.join(TMP_TEX, "sishna_denim_albedo.png"),
    os.path.join(TMP_TEX, "sishna_denim_normal.png"),
)


def load_packed_image(filename, colorspace="sRGB"):
    path = os.path.join(TMP_TEX, filename)
    if not os.path.exists(path):
        return None
    img = bpy.data.images.load(path, check_existing=True)
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    img.pack()
    return img


def make_pbr_mat(
    name,
    base_color,
    roughness=0.5,
    metallic=0.0,
    subsurface=0.0,
    tex_file=None,
    normal_file=None,
    rough_file=None,
    uv_scale=1.0,
    coat=0.0,
    coat_rough=0.25,
    sheen=0.0,
    normal_strength=0.6,
    direct_tex=False,
    double_sided=False,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if subsurface > 0.0 and "Subsurface Weight" in bsdf.inputs:
        bsdf.inputs["Subsurface Weight"].default_value = subsurface
    if coat > 0.0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
        if "Coat Roughness" in bsdf.inputs:
            bsdf.inputs["Coat Roughness"].default_value = coat_rough
    if sheen > 0.0 and "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = sheen

    tex_coord = None
    mapping = None
    if tex_file or normal_file or rough_file:
        tex_coord = nt.nodes.new("ShaderNodeTexCoord")
        mapping = nt.nodes.new("ShaderNodeMapping")
        mapping.inputs["Scale"].default_value = (uv_scale, uv_scale, uv_scale)
        nt.links.new(tex_coord.outputs["UV"], mapping.inputs["Vector"])

    if tex_file:
        img = load_packed_image(tex_file, "sRGB")
        if img:
            tex_node = nt.nodes.new("ShaderNodeTexImage")
            tex_node.image = img
            nt.links.new(mapping.outputs["Vector"], tex_node.inputs["Vector"])
            if direct_tex:
                nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
            else:
                mix = nt.nodes.new("ShaderNodeMix")
                mix.data_type = 'RGBA'
                mix.blend_type = 'MULTIPLY'
                mix.inputs["Factor"].default_value = 0.85
                mix.inputs[6].default_value = (*base_color, 1.0)
                nt.links.new(tex_node.outputs["Color"], mix.inputs[7])
                nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])

    if rough_file:
        r_img = load_packed_image(rough_file, "Non-Color")
        if r_img:
            r_node = nt.nodes.new("ShaderNodeTexImage")
            r_node.image = r_img
            nt.links.new(mapping.outputs["Vector"], r_node.inputs["Vector"])
            nt.links.new(r_node.outputs["Color"], bsdf.inputs["Roughness"])

    if normal_file:
        n_img = load_packed_image(normal_file, "Non-Color")
        if n_img:
            n_node = nt.nodes.new("ShaderNodeTexImage")
            n_node.image = n_img
            nmap = nt.nodes.new("ShaderNodeNormalMap")
            nmap.inputs["Strength"].default_value = normal_strength
            nt.links.new(mapping.outputs["Vector"], n_node.inputs["Vector"])
            nt.links.new(n_node.outputs["Color"], nmap.inputs["Color"])
            nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


# Materials palette — MAT_SKIN now shares exact sampled albedo/roughness/pore-normal with MAT_FACE!
MAT_SKIN = make_pbr_mat(
    "Mat_Skin", (1.0, 1.0, 1.0), roughness=0.55, subsurface=0.24,
    tex_file="sishna_body_albedo.png", rough_file="sishna_body_rough.png",
    normal_file="sishna_body_normal.png", uv_scale=2.0, normal_strength=0.14,
    coat=0.02, coat_rough=0.60, sheen=0.14, direct_tex=True,
)
MAT_TORSO_SKIN = make_pbr_mat(
    "Mat_TorsoSkin", (1.0, 1.0, 1.0), roughness=0.55, subsurface=0.24,
    tex_file="sishna_torso_albedo.png", rough_file="sishna_torso_rough.png",
    normal_file="sishna_torso_normal.png", uv_scale=1.0, normal_strength=0.32,
    coat=0.02, coat_rough=0.60, sheen=0.14, direct_tex=True,
)
MAT_NAIL = make_pbr_mat(
    "Mat_Nail", (0.76, 0.56, 0.52), roughness=0.22, coat=0.55, coat_rough=0.16,
)
MAT_FACE = make_pbr_mat(
    "Mat_Face", (1.0, 1.0, 1.0), roughness=0.56, subsurface=0.24,
    tex_file="sishna_face_albedo.png", rough_file="sishna_face_rough.png",
    normal_file="sishna_face_normal.png", uv_scale=1.0, normal_strength=0.14,
    coat=0.02, coat_rough=0.58, sheen=0.14, direct_tex=True,
)
MAT_EYE = make_pbr_mat(
    "Mat_Eye", (1.0, 1.0, 1.0), roughness=0.04, coat=0.95, coat_rough=0.03,
    tex_file="sishna_eye_albedo.png", uv_scale=1.0, direct_tex=True,
)
MAT_HAIR = make_pbr_mat(
    "Mat_Hair", (1.0, 1.0, 1.0), roughness=0.36, coat=0.18, coat_rough=0.38, sheen=0.28,
    tex_file="sishna_hair_albedo.png", normal_file="sishna_hair_normal.png",
    rough_file="sishna_hair_rough.png", uv_scale=1.0, normal_strength=0.82, direct_tex=True,
    double_sided=True,
)

# Login outfit
MAT_PINK_TOP = make_pbr_mat(
    "Mat_PinkTop", (1.0, 1.0, 1.0), roughness=0.72, sheen=0.45,
    tex_file="sishna_pink_knit_albedo.png", normal_file="sishna_pink_knit_normal.png",
    uv_scale=1.0, normal_strength=0.75, direct_tex=True, double_sided=True,
)
MAT_DENIM = make_pbr_mat(
    "Mat_Denim", (1.0, 1.0, 1.0), roughness=0.78, sheen=0.22,
    tex_file="sishna_denim_albedo.png", normal_file="sishna_denim_normal.png",
    uv_scale=1.0, normal_strength=0.65, direct_tex=True, double_sided=True,
)

# Lobby default outfit (Maroon Zari Kurti + Cream Trousers)
MAT_KURTI = make_pbr_mat(
    "Mat_Kurti", (0.44, 0.08, 0.18), roughness=0.54, sheen=0.42,
    tex_file="kurti_embroidery.png", normal_file="sishna_silk_normal.png",
    uv_scale=2.4, normal_strength=0.45, double_sided=True,
)
MAT_GOLD_TRIM = make_pbr_mat(
    "Mat_GoldTrim", (1.0, 1.0, 1.0), roughness=0.28, metallic=0.68, sheen=0.25,
    tex_file="sishna_zari_albedo.png", normal_file="sishna_zari_normal.png",
    uv_scale=1.0, normal_strength=0.65, direct_tex=True, double_sided=True,
)
MAT_CREAM_PANT = make_pbr_mat(
    "Mat_CreamPant", (0.91, 0.87, 0.79), roughness=0.62, sheen=0.22,
    normal_file="sishna_silk_normal.png", uv_scale=3.0, normal_strength=0.32, double_sided=True,
)

# Extra Wardrobe items — all with woven PBR fabric normals & double-sided hems!
MAT_LAVENDER = make_pbr_mat(
    "Mat_Lavender", (0.68, 0.56, 0.85), roughness=0.38, sheen=0.48,
    normal_file="sishna_silk_normal.png", uv_scale=2.5, normal_strength=0.35, double_sided=True,
)
MAT_STARLIGHT = make_pbr_mat(
    "Mat_Starlight", (0.07, 0.11, 0.29), roughness=0.36, metallic=0.18, sheen=0.45,
    normal_file="sishna_silk_normal.png", uv_scale=3.0, normal_strength=0.42, double_sided=True,
)
MAT_EMERALD = make_pbr_mat(
    "Mat_Emerald", (1.0, 1.0, 1.0), roughness=0.38, metallic=0.12, sheen=0.48,
    tex_file="sishna_saree_albedo.png", normal_file="sishna_saree_normal.png",
    rough_file="sishna_saree_rough.png", uv_scale=1.0, normal_strength=0.58,
    direct_tex=True, double_sided=True,
)
MAT_TEAL_SKIRT = make_pbr_mat(
    "Mat_TealSkirt", (0.08, 0.36, 0.42), roughness=0.46, sheen=0.38,
    normal_file="sishna_silk_normal.png", uv_scale=3.2, normal_strength=0.42, double_sided=True,
)
MAT_ROSE_SKIRT = make_pbr_mat(
    "Mat_RoseSkirt", (0.76, 0.42, 0.52), roughness=0.50, sheen=0.35,
    normal_file="sishna_silk_normal.png", uv_scale=3.0, normal_strength=0.40, double_sided=True,
)

# Footwear & Accessories
MAT_WHITE_SHOE = make_pbr_mat("Mat_WhiteShoe", (0.95, 0.95, 0.96), roughness=0.34, coat=0.15)
MAT_SHOE_SOLE = make_pbr_mat("Mat_ShoeSole", (0.87, 0.87, 0.89), roughness=0.56)
MAT_SHOE_LACE = make_pbr_mat("Mat_ShoeLace", (0.97, 0.97, 0.98), roughness=0.75)
MAT_GOLD_METAL = make_pbr_mat("Mat_GoldMetal", (0.95, 0.78, 0.35), roughness=0.18, metallic=0.94)
MAT_PEARL = make_pbr_mat("Mat_Pearl", (0.96, 0.93, 0.88), roughness=0.14, coat=0.72)


# ============================================================
# 1. CREATE ARMATURE (33-Bone Rig: 22 Core + Hair/Cloth/Hand Physics!)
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

    # Multi-segment Hair Physics Chain
    ("HairBack", "Head", (0, 0.075, 1.52), (0, 0.095, 1.34)),
    ("HairBack_Mid", "HairBack", (0, 0.095, 1.34), (0, 0.115, 1.16)),
    ("HairBack_Tip", "HairBack_Mid", (0, 0.115, 1.16), (0, 0.125, 0.97)),
    ("HairFront_L", "Head", (0.088, -0.015, 1.50), (0.118, -0.055, 1.18)),
    ("HairFront_R", "Head", (-0.088, -0.015, 1.50), (-0.118, -0.055, 1.18)),

    # Approved Blink Eyelids
    ("Eyelid_L", "Head", (0.032, -0.078, 1.563), (0.032, -0.098, 1.563)),
    ("Eyelid_R", "Head", (-0.032, -0.078, 1.563), (-0.032, -0.098, 1.563)),

    # Left Arm + Articulated Fingers
    ("Shoulder_L", "Chest", (0.04, 0, 1.33), (0.158, 0, 1.33)),
    ("UpperArm_L", "Shoulder_L", (0.158, 0, 1.33), (0.206, 0.004, 1.07)),
    ("Forearm_L", "UpperArm_L", (0.206, 0.004, 1.07), (0.244, -0.010, 0.83)),
    ("Hand_L", "Forearm_L", (0.244, -0.010, 0.83), (0.256, -0.014, 0.745)),
    ("Fingers_L", "Hand_L", (0.256, -0.014, 0.745), (0.246, -0.018, 0.685)),

    # Right Arm + Articulated Fingers
    ("Shoulder_R", "Chest", (-0.04, 0, 1.33), (-0.158, 0, 1.33)),
    ("UpperArm_R", "Shoulder_R", (-0.158, 0, 1.33), (-0.206, 0.004, 1.07)),
    ("Forearm_R", "UpperArm_R", (-0.206, 0.004, 1.07), (-0.244, -0.010, 0.83)),
    ("Hand_R", "Forearm_R", (-0.244, -0.010, 0.83), (-0.256, -0.014, 0.745)),
    ("Fingers_R", "Hand_R", (-0.256, -0.014, 0.745), (-0.246, -0.018, 0.685)),

    # Legs
    ("Thigh_L", "Hips", (0.088, 0, 0.87), (0.086, -0.004, 0.46)),
    ("Shin_L", "Thigh_L", (0.086, -0.004, 0.46), (0.086, 0.010, 0.08)),
    ("Foot_L", "Shin_L", (0.086, 0.010, 0.08), (0.086, -0.110, 0.02)),

    ("Thigh_R", "Hips", (-0.088, 0, 0.87), (-0.086, -0.004, 0.46)),
    ("Shin_R", "Thigh_R", (-0.086, -0.004, 0.46), (-0.086, 0.010, 0.08)),
    ("Foot_R", "Shin_R", (-0.086, 0.010, 0.08), (-0.086, -0.110, 0.02)),

    # Cloth Physics Bones (Skirt Drape + Saree Pallu Tail)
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
# MESH BUILDER HELPERS
# ============================================================
def create_loft_mesh(
    name,
    sections,
    mat,
    cap_bottom=True,
    cap_top=True,
    segs=36,
    subdiv=1,
    front_uv=False,
    sculpt_fn=None,
    face_mat_fn=None,
    extra_mats=None,
    uv_v_fn=None,
):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    rings = []
    uv_layer = bm.loops.layers.uv.new("UVMap")

    z_min = sections[0][0]
    z_max = sections[-1][0]
    n_sec = len(sections)

    for si, sec in enumerate(sections):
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
            if face_mat_fn is not None:
                center = (r0[i].co + r0[ni].co + r1[ni].co + r1[i].co) * 0.25
                f.material_index = face_mat_fn(center)

    if cap_bottom:
        cf = bm.faces.new(list(reversed(rings[0])))
        cf.smooth = True
        for lp in cf.loops:
            lp[uv_layer].uv = (0.5, 0.0)
    if cap_top:
        cf = bm.faces.new(rings[-1])
        cf.smooth = True
        for lp in cf.loops:
            lp[uv_layer].uv = (0.5, 1.0)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj.data.materials.append(mat)
    if extra_mats:
        for em in extra_mats:
            obj.data.materials.append(em)

    if subdiv > 0:
        mod = obj.modifiers.new("Subsurf", 'SUBSURF')
        mod.levels = subdiv
        mod.render_levels = subdiv
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj


def create_tube_along_points(name, points_radii, mat, segs=16, cap_start=True, cap_end=True, subdiv=1, sculpt_fn=None):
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
            if sculpt_fn is not None:
                pos = Vector(sculpt_fn(pos.x, pos.y, pos.z, idx / max(1, n_pts - 1), ang))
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


def create_hair_ribbon(name, spine_pts, mat, across=5, thickness=0.0045, cup=0.007, subdiv=1):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    n_pts = len(spine_pts)
    rings = []
    for idx, (pt, hw, nhint) in enumerate(spine_pts):
        p = Vector(pt)
        if idx == 0:
            tan = (Vector(spine_pts[1][0]) - p).normalized()
        elif idx == n_pts - 1:
            tan = (p - Vector(spine_pts[-2][0])).normalized()
        else:
            tan = (Vector(spine_pts[idx + 1][0]) - Vector(spine_pts[idx - 1][0])).normalized()

        out_n = Vector(nhint)
        out_n = (out_n - tan * out_n.dot(tan))
        if out_n.length < 1e-4:
            out_n = Vector((0, 1, 0))
        out_n.normalize()
        side = tan.cross(out_n).normalized()

        t_tip = idx / max(1, n_pts - 1)
        th = thickness * (1.0 - 0.65 * (t_tip ** 1.8))
        ring = []
        for k in range(across):
            s = -1.0 + 2.0 * k / (across - 1)
            arch = (1.0 - s * s)
            pos = p + side * (s * hw) + out_n * (cup * arch + th * arch)
            ring.append(bm.verts.new(pos))
        for k in range(across - 2, 0, -1):
            s = -1.0 + 2.0 * k / (across - 1)
            arch = (1.0 - s * s)
            pos = p + side * (s * hw) + out_n * (cup * arch - th * 0.7 * arch)
            ring.append(bm.verts.new(pos))
        rings.append(ring)

    n_ring = len(rings[0])
    for si in range(n_pts - 1):
        r0, r1 = rings[si], rings[si + 1]
        v0, v1 = si / max(1, n_pts - 1), (si + 1) / max(1, n_pts - 1)
        for i in range(n_ring):
            ni = (i + 1) % n_ring
            f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            f.smooth = True
            u0 = i / n_ring
            u1 = (i + 1) / n_ring
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)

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


def attach_armature(obj):
    obj.parent = arm_obj
    mod = obj.modifiers.new("Armature", 'ARMATURE')
    mod.object = arm_obj


def bind_to_armature(obj, weight_fn):
    assign_weights(obj, weight_fn)
    attach_armature(obj)


def smoothstep(edge0, edge1, x):
    t = max(0.0, min(1.0, (x - edge0) / max(1e-6, edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


# ============================================================
# SMOOTH ANATOMICAL SKINNING WEIGHTS (ZERO JOINT COLLAPSE!)
# ============================================================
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
    elif z < 1.428:
        t = smoothstep(1.345, 1.428, z)
        return {"Chest": 1.0 - t, "Neck": t}
    elif z < 1.468:
        # Chin/front jaw follows Head slightly earlier so turning/tilting head keeps crisp natural chin while throat stretches smoothly
        z_start = 1.434 if co.y < -0.025 else 1.428
        z_end = 1.464 if co.y < -0.025 else 1.470
        t = smoothstep(z_start, z_end, z)
        return {"Neck": 1.0 - t, "Head": t}
    else:
        return {"Head": 1.0}


def head_seamless_weights(co):
    return torso_weights(co)


def arm_weights(side):
    def _fn(co):
        x, z = abs(co.x), co.z
        if z > 1.23 and x < 0.184:
            # Wide smooth deltoid-to-chest blend prevents shoulder pinching when arms raise/dance
            t = smoothstep(0.118, 0.184, x)
            sh = math.sin(t * math.pi) * 0.34
            chest_w = max(0.0, (1.0 - t) * (1.0 - sh * 0.5))
            arm_w = max(0.0, t * (1.0 - sh * 0.5))
            return {"Chest": chest_w, f"Shoulder_{side}": sh, f"UpperArm_{side}": arm_w}
        elif z > 1.125:
            return {f"UpperArm_{side}": 1.0}
        elif z > 1.015:
            # Smooth anatomical elbow bend zone
            t = smoothstep(1.125, 1.015, z)
            return {f"UpperArm_{side}": 1.0 - t, f"Forearm_{side}": t}
        elif z > 0.870:
            return {f"Forearm_{side}": 1.0}
        elif z > 0.800:
            # Smooth wrist rotation zone
            t = smoothstep(0.870, 0.800, z)
            return {f"Forearm_{side}": 1.0 - t, f"Hand_{side}": t}
        elif z > 0.748:
            return {f"Hand_{side}": 1.0}
        else:
            t = smoothstep(0.748, 0.716, z)
            return {f"Hand_{side}": 1.0 - t, f"Fingers_{side}": t}
    return _fn


def torso_leg_weights(co):
    x, z = co.x, co.z
    if z < 0.925:
        side = "L" if x >= 0 else "R"
        if z > 0.735:
            # Smooth hip-to-thigh deformation zone
            t = smoothstep(0.925, 0.735, z)
            return {"Hips": 1.0 - t, f"Thigh_{side}": t}
        elif z > 0.515:
            return {f"Thigh_{side}": 1.0}
        elif z > 0.405:
            # Smooth knee bend zone
            t = smoothstep(0.515, 0.405, z)
            return {f"Thigh_{side}": 1.0 - t, f"Shin_{side}": t}
        elif z > 0.120:
            return {f"Shin_{side}": 1.0}
        elif z > 0.050:
            # Smooth ankle flex zone
            t = smoothstep(0.120, 0.050, z)
            return {f"Shin_{side}": 1.0 - t, f"Foot_{side}": t}
        else:
            return {f"Foot_{side}": 1.0}
    return torso_weights(co)


full_body_weights = torso_leg_weights


def dress_skirt_weights(co):
    """
    Hybrid Leg-Follow + Cloth-Physics Skirt Weighting:
    - Above z=0.90: exact torso_weights (100% lockstep with body, zero chest/back clipping!).
    - Below z=0.90: smoothly blends Thigh/Shin leg follow with directional Skirt_Front/Back/L/R
      cloth physics bones so the hem sways organically with velocity & NEVER lets legs poke through!
    """
    x, y, z = co.x, co.y, co.z
    if z >= 0.90:
        return torso_weights(co)

    w_left = smoothstep(-0.05, 0.05, x)
    w_right = 1.0 - w_left

    # Directional skirt physics bone weights based on angle around waist
    ang = math.atan2(y, x)  # -pi/2 = front, +pi/2 = back, 0 = L, pi = R
    w_front = max(0.0, -math.sin(ang)) ** 1.4
    w_back = max(0.0, math.sin(ang)) ** 1.4
    w_l = max(0.0, math.cos(ang)) ** 1.4
    w_r = max(0.0, -math.cos(ang)) ** 1.4
    w_dir_sum = max(1e-5, w_front + w_back + w_l + w_r)
    w_front /= w_dir_sum
    w_back /= w_dir_sum
    w_l /= w_dir_sum
    w_r /= w_dir_sum

    # Cloth physics influence increases gracefully toward the hem (0% at waist -> 48% at lower hem)
    phys_t = smoothstep(0.88, 0.25, z) * 0.48

    if z > 0.76:
        t = smoothstep(0.90, 0.76, z) * 0.85
        leg_share = t * (1.0 - phys_t)
        hips_share = (1.0 - t) * (1.0 - phys_t)
        res = {
            "Hips": hips_share,
            "Thigh_L": leg_share * w_left,
            "Thigh_R": leg_share * w_right,
            "Skirt_Front": phys_t * w_front,
            "Skirt_Back": phys_t * w_back,
            "Skirt_L": phys_t * w_l,
            "Skirt_R": phys_t * w_r,
        }
        return res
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
        shin_t = smoothstep(0.46, 0.18, z)
        rem = 1.0 - phys_t
        thigh_w = rem * 0.92 * (1.0 - 0.52 * shin_t)
        shin_w = rem * 0.92 * (0.52 * shin_t)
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


def pallu_weights(co):
    """
    Front & shoulder wrap stay locked to torso_weights (flush on chest & shoulder, zero floating!).
    Hanging back tail (y > 0.08 and z < 1.24) transitions smoothly to Pallu_Trail cloth physics bone!
    """
    if co.y > 0.075 and co.z < 1.26:
        t = smoothstep(1.26, 0.96, co.z)
        return {"Chest": 1.0 - t * 0.85, "Pallu_Trail": t * 0.85}
    return torso_weights(co)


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


# ============================================================
# 2. SCULPTED ANATOMICAL FEMALE BODY, SEAMLESS NECK & ARTICULATED HANDS
# ============================================================
def sculpt_torso_vertex(x, y, z, ca, sa):
    # Front anatomical sculpting: bust, sternum, collarbones, suprasternal notch, SCM neck muscles
    if sa < -0.08:
        # Natural feminine bust
        for sx in (1.0, -1.0):
            dx = (x - sx * 0.064) / 0.063
            dz = (z - 1.195) / 0.066
            d2 = dx * dx + dz * dz
            if d2 < 1.0:
                y -= ((1.0 - d2) ** 1.9) * 0.036

        # Delicate collarbone (clavicle) ridges sweeping gently outward & slightly up
        for sx in (1.0, -1.0):
            cl_z = 1.326 + abs(x) * 0.085
            dx = (x - sx * 0.076) / 0.064
            dz = (z - cl_z) / 0.013
            d2 = dx * dx + dz * dz
            if d2 < 1.0:
                y -= ((1.0 - d2) ** 1.8) * 0.0062

        # Subtle suprasternal notch (throat hollow between inner clavicles)
        dx_sn = x / 0.022
        dz_sn = (z - 1.334) / 0.016
        dsn2 = dx_sn * dx_sn + dz_sn * dz_sn
        if dsn2 < 1.0:
            y += ((1.0 - dsn2) ** 2.0) * 0.0048

        # Subtle sternocleidomastoid (SCM) neck contour lines
        if 1.345 < z < 1.445:
            t_nk = (z - 1.345) / 0.100
            for sx in (1.0, -1.0):
                scm_x = sx * (0.018 + t_nk * 0.026)
                dx_m = (x - scm_x) / 0.014
                if abs(dx_m) < 1.0:
                    y -= ((1.0 - dx_m * dx_m) ** 2.0) * 0.0022 * math.sin(t_nk * math.pi)

        # Subtle, anatomically realistic navel (belly button) indentation centered at z=1.015
        dx_nv = x / 0.0115
        dz_nv = (z - 1.015) / 0.0135
        dnv2 = dx_nv * dx_nv + dz_nv * dz_nv
        if dnv2 < 1.0:
            # Smooth inward recess (deepest slightly above center, never pokes outward)
            y += ((1.0 - dnv2) ** 1.85) * 0.0058
        # Very soft upper-hood contour right above navel
        dx_nh = x / 0.0135
        dz_nh = (z - 1.024) / 0.0075
        dnh2 = dx_nh * dx_nh + dz_nh * dz_nh
        if dnh2 < 1.0:
            y -= ((1.0 - dnh2) ** 2.0) * 0.0009

    # Back anatomical sculpting: soft spine furrow & shoulder blade fullness
    if sa > 0.35 and 0.94 < z < 1.34:
        dx = x / 0.024
        if abs(dx) < 1.0:
            y -= ((1.0 - dx * dx) ** 2.0) * 0.0085
        # Subtle scapulae (shoulder blades)
        for sx in (1.0, -1.0):
            dx_sc = (x - sx * 0.068) / 0.048
            dz_sc = (z - 1.245) / 0.062
            dsc2 = dx_sc * dx_sc + dz_sc * dz_sc
            if dsc2 < 1.0:
                y += ((1.0 - dsc2) ** 2.0) * 0.0065
    return (x, y, z)


# ============================================================
# 2 & 3. UNIFIED CONTINUOUS HEAD + JAWLINE + NECK + TORSO & ANATOMICAL LIMBS
# Approved face (z >= 1.470) is 100% preserved in geometry, sculpt, and UV projection!
# ============================================================
def sculpt_head_vertex(x, y, z, ca, sa):
    if sa < -0.12:
        for sx in (1.0, -1.0):
            ex = x - sx * 0.0320
            ez = (z - 1.5628) - sx * ex * 0.10

            # Soft, luminous eye contour (gentle anatomical depth, zero sunken/scary shadow sockets!)
            dx_s = ex / 0.0215
            dz_s = ez / 0.0150
            ds2 = dx_s * dx_s + dz_s * dz_s
            if ds2 < 1.0:
                y += ((1.0 - ds2) ** 1.8) * 0.0032

            dx_e = ex / 0.0135
            dz_e = ez / 0.0076
            de2 = dx_e * dx_e + dz_e * dz_e
            if de2 < 1.0:
                y -= ((1.0 - de2) ** 1.5) * 0.0024

            dx_u = ex / 0.0190
            dz_u = (ez - 0.0085) / 0.0056
            du2 = dx_u * dx_u + dz_u * dz_u
            if du2 < 1.0:
                y -= ((1.0 - du2) ** 1.8) * 0.0014

            dx_l = ex / 0.0180
            dz_l = (ez + 0.0082) / 0.0052
            dl2 = dx_l * dx_l + dz_l * dz_l
            if dl2 < 1.0:
                y -= ((1.0 - dl2) ** 1.8) * 0.0008

            dx_b = (x - sx * 0.033) / 0.027
            dz_b = (z - 1.5844) / 0.012
            db2 = dx_b * dx_b + dz_b * dz_b
            if db2 < 1.0:
                y -= ((1.0 - db2) ** 2.0) * 0.0014

        dx_na = x / 0.010
        dz_na = (z - 1.563) / 0.009
        dna2 = dx_na * dx_na + dz_na * dz_na
        if dna2 < 1.0:
            y += ((1.0 - dna2) ** 2.0) * 0.0012

        # Delicate petite feminine Indian nose bridge & soft rounded doll tip
        if 1.515 < z < 1.565 and abs(x) < 0.020:
            t_n = max(0.0, min(1.0, (1.563 - z) / 0.039))
            w_n = 0.0064 + 0.0032 * t_n
            gx = math.exp(-((x / w_n) ** 2) * 1.55)
            if z >= 1.524:
                gz = (t_n ** 0.92) * math.sin(min(1.0, t_n) * math.pi * 0.5) ** 0.35
            else:
                gz = math.exp(-(((1.524 - z) / 0.0056) ** 2))
            y -= gx * gz * 0.0112

        dx_nt = x / 0.0086
        dz_nt = (z - 1.5248) / 0.0070
        dnt2 = dx_nt * dx_nt + dz_nt * dz_nt
        if dnt2 < 1.0:
            y -= ((1.0 - dnt2) ** 1.8) * 0.0038

        for sx in (1.0, -1.0):
            dx_a = (x - sx * 0.0088) / 0.0068
            dz_a = (z - 1.5198) / 0.0052
            da2 = dx_a * dx_a + dz_a * dz_a
            if da2 < 1.0:
                y -= ((1.0 - da2) ** 1.8) * 0.0024

        dx_p = x / 0.0052
        dz_p = (z - 1.5095) / 0.0066
        dp2 = dx_p * dx_p + dz_p * dz_p
        if dp2 < 1.0:
            y += ((1.0 - dp2) ** 2.0) * 0.0008

        dx_m = x / 0.031
        dz_m = (z - 1.496) / 0.019
        dm2 = dx_m * dx_m + dz_m * dz_m
        if dm2 < 1.0:
            y -= ((1.0 - dm2) ** 2.0) * 0.0020

        # Soft, plush, gently smiling doll-like cupid's-bow lips
        if abs(x) < 0.024:
            cupid = 0.0012 * math.exp(-(((abs(x) - 0.0050) / 0.0044) ** 2)) - 0.0008 * math.exp(-((x / 0.0035) ** 2))
            corner_curve = 0.0013 * ((x / 0.022) ** 2)
            z_ul = 1.5010 + cupid + corner_curve
            dx_ul = x / 0.0205
            dz_ul = (z - z_ul) / 0.0048
            dul2 = dx_ul * dx_ul + dz_ul * dz_ul
            if dul2 < 1.0:
                y -= ((1.0 - dul2) ** 1.6) * 0.0028

            z_mc = 1.4963 + corner_curve
            dx_mc = x / 0.0195
            dz_mc = (z - z_mc) / 0.0026
            dmc2 = dx_mc * dx_mc + dz_mc * dz_mc
            if dmc2 < 1.0:
                y += ((1.0 - dmc2) ** 1.9) * 0.0008

            z_ll = 1.4908 + corner_curve * 0.65
            dx_ll = x / 0.0188
            dz_ll = (z - z_ll) / 0.0058
            dll2 = dx_ll * dx_ll + dz_ll * dz_ll
            if dll2 < 1.0:
                y -= ((1.0 - dll2) ** 1.6) * 0.0031

        dx_ml = x / 0.020
        dz_ml = (z - 1.4802) / 0.0072
        dml2 = dx_ml * dx_ml + dz_ml * dz_ml
        if dml2 < 1.0:
            y += ((1.0 - dml2) ** 2.0) * 0.0009

        # Soft, plump youthful doll-like cheek apples & delicate petite rounded chin
        for sx in (1.0, -1.0):
            dx_c = (x - sx * 0.041) / 0.032
            dz_c = (z - 1.536) / 0.026
            dc2 = dx_c * dx_c + dz_c * dz_c
            if dc2 < 1.0:
                y -= ((1.0 - dc2) ** 1.9) * 0.0038
        dx_ch = x / 0.021
        dz_ch = (z - 1.466) / 0.014
        dch2 = dx_ch * dx_ch + dz_ch * dz_ch
        if dch2 < 1.0:
            y -= ((1.0 - dch2) ** 1.8) * 0.0026

    return (x, y, z)


def sculpt_unified_head_torso(x, y, z, ca, sa):
    """
    Continuous anatomical sculpt across torso -> neck -> submental curve -> jawline -> approved face.
    - Above z=1.452: soft harmonious sculpt_head_vertex
    - Below z=1.448: exact sculpt_torso_vertex (bust, collarbones, suprasternal notch, SCM, spine)
    - Smooth submental & lateral jawline transition eliminating any harsh shelf, jowl bulge, or dark shadow ring.
    """
    if z <= 1.448:
        x, y, z = sculpt_torso_vertex(x, y, z, ca, sa)
    if z >= 1.450:
        x, y, z = sculpt_head_vertex(x, y, z, ca, sa)
    # Very gentle submental contour beneath chin (zero harsh overhang shadow!)
    if 1.436 < z < 1.458 and sa < -0.25:
        t_sub = math.sin(smoothstep(1.436, 1.458, z) * math.pi)
        front_m = smoothstep(-0.25, -0.85, sa)
        y += t_sub * front_m * 0.0018
    return (x, y, z)


# ONE continuous topological loft from hips -> waist -> bust -> collarbone -> trapezius -> neck -> smooth oval jawline -> head!
unified_head_torso_sections = [
    # Torso & Hips (dense midriff rings around navel z=1.015 for clean anatomical contour)
    (0.795, 0.0,  0.006, 0.144, 0.088, 0.022, 0.000),
    (0.865, 0.0,  0.005, 0.158, 0.096, 0.028, 0.000),
    (0.935, 0.0,  0.000, 0.132, 0.083, 0.008, 0.000),
    (0.975, 0.0, -0.002, 0.121, 0.078, 0.003, 0.000),
    (1.000, 0.0, -0.003, 0.115, 0.075, 0.001, 0.000),
    (1.015, 0.0, -0.004, 0.112, 0.074, 0.000, 0.000),
    (1.030, 0.0, -0.004, 0.111, 0.074, 0.000, 0.000),
    (1.060, 0.0, -0.004, 0.117, 0.079, 0.000, 0.002),
    (1.105, 0.0, -0.005, 0.125, 0.085, 0.000, 0.006),
    (1.195, 0.0, -0.007, 0.139, 0.093, 0.000, 0.010),
    (1.275, 0.0, -0.004, 0.146, 0.086, 0.000, 0.006),
    (1.324, 0.0, -0.001, 0.154, 0.072, 0.000, 0.002),  # Shoulder / deltoid line
    (1.348, 0.0,  0.001, 0.128, 0.062, 0.000, 0.000),  # Smooth trapezius slope
    (1.368, 0.0,  0.002, 0.076, 0.052, 0.000, 0.000),  # Lower neck flare
    (1.388, 0.0,  0.002, 0.048, 0.045, 0.000, 0.000),  # Neck base
    (1.408, 0.0,  0.001, 0.042, 0.043, 0.000, 0.000),  # Mid neck (slender graceful curve)
    (1.426, 0.0,  0.000, 0.041, 0.044, 0.000, 0.000),  # Upper-mid neck
    (1.440, 0.0, -0.002, 0.041, 0.046, 0.000, 0.001),  # Upper neck / throat transition
    (1.452, 0.0, -0.005, 0.041, 0.053, 0.000, 0.002),  # Smooth gradual under-chin curve
    (1.462, 0.0, -0.007, 0.042, 0.061, 0.000, 0.003),  # Petite rounded doll chin
    # Soft harmonious heart-oval Indian doll face (delicate V-taper jaw, soft full cheeks!)
    (1.470, 0.0, -0.007, 0.045, 0.068, 0.0, 0.003),
    (1.478, 0.0, -0.006, 0.048, 0.073, 0.0, 0.003),
    (1.485, 0.0, -0.005, 0.051, 0.077, 0.0, 0.003),
    (1.491, 0.0, -0.005, 0.054, 0.080, 0.0, 0.004),
    (1.496, 0.0, -0.004, 0.057, 0.082, 0.0, 0.004),
    (1.501, 0.0, -0.004, 0.059, 0.084, 0.0, 0.004),
    (1.508, 0.0, -0.003, 0.062, 0.086, 0.001, 0.004),
    (1.516, 0.0, -0.002, 0.065, 0.088, 0.002, 0.004),
    (1.524, 0.0, -0.002, 0.068, 0.090, 0.003, 0.004),
    (1.534, 0.0, -0.001, 0.071, 0.091, 0.004, 0.004),
    (1.544, 0.0, -0.001, 0.072, 0.092, 0.005, 0.004),
    (1.552, 0.0,  0.000, 0.072, 0.092, 0.006, 0.003),
    (1.558, 0.0,  0.000, 0.072, 0.092, 0.006, 0.003),
    (1.563, 0.0,  0.000, 0.072, 0.092, 0.007, 0.003),
    (1.568, 0.0,  0.000, 0.072, 0.092, 0.007, 0.003),
    (1.575, 0.0,  0.001, 0.072, 0.092, 0.008, 0.003),
    (1.584, 0.0,  0.002, 0.072, 0.092, 0.009, 0.002),
    (1.596, 0.0,  0.003, 0.072, 0.092, 0.010, 0.002),
    (1.610, 0.0,  0.004, 0.071, 0.091, 0.011, 0.001),
    (1.626, 0.0,  0.006, 0.068, 0.087, 0.010, 0.0),
    (1.644, 0.0,  0.007, 0.059, 0.076, 0.008, 0.0),
    (1.658, 0.0,  0.008, 0.044, 0.056, 0.004, 0.0),
    (1.668, 0.0,  0.008, 0.025, 0.032, 0.002, 0.0),
    (1.672, 0.0,  0.008, 0.009, 0.012, 0.0, 0.0),
]


def unified_head_torso_uv_v(z):
    # Preserve EXACT face UV mapping for z >= 1.446 so face_albedo aligns to the millimeter!
    # Below 1.446, map smoothly across pure skin region (v in [0.002, 0.014] on MAT_FACE or [0, 1] on MAT_TORSO_SKIN).
    if z >= 1.446:
        return (z - 1.446) / (1.672 - 1.446)
    if z >= 1.368:
        return 0.003 + 0.010 * ((z - 1.368) / (1.446 - 1.368))
    return (z - 0.795) / (1.368 - 0.795)


def unified_head_torso_mat(center):
    # MAT_FACE (index 0) covers entire head + jawline + full neck down to collarbone (z >= 1.368),
    # MAT_TORSO_SKIN (index 1) covers chest/torso/midriff below collarbone with 100% matched SKIN_SRGB & navel!
    return 0 if center.z >= 1.368 else 1


torso_head_obj = create_loft_mesh(
    "sishna_head_torso",
    unified_head_torso_sections,
    MAT_FACE,
    extra_mats=[MAT_TORSO_SKIN],
    segs=72,
    subdiv=1,
    sculpt_fn=sculpt_unified_head_torso,
    face_mat_fn=unified_head_torso_mat,
    uv_v_fn=unified_head_torso_uv_v,
)
assign_weights(torso_head_obj, torso_leg_weights)

ear_objs = []
for sx in (1.0, -1.0):
    # Realistic anatomical 3D ear matching reference Ear Detail:
    # 1. Outer curved helix rim sweeping from anterior root over top down to rounded earlobe
    helix_pts = [
        ((sx * 0.0680, -0.0020, 1.556), 0.0026, 0.0032),  # Crus of helix (front root)
        ((sx * 0.0725,  0.0035, 1.566), 0.0032, 0.0038),  # Superior helix arch
        ((sx * 0.0772,  0.0115, 1.561), 0.0034, 0.0040),  # Upper posterior helix
        ((sx * 0.0775,  0.0145, 1.547), 0.0032, 0.0038),  # Mid helix rim
        ((sx * 0.0748,  0.0110, 1.532), 0.0036, 0.0044),  # Lower helix transition
        ((sx * 0.0715,  0.0045, 1.521), 0.0048, 0.0062),  # Soft rounded earlobe
        ((sx * 0.0672, -0.0010, 1.523), 0.0038, 0.0046),  # Earlobe attachment to jaw
    ]
    helix_o = create_tube_along_points(f"ear_helix_{sx}", helix_pts, MAT_SKIN, segs=10, subdiv=1)
    assign_weights(helix_o, lambda co: {"Head": 1.0})
    ear_objs.append(helix_o)

    # 2. Inner ear pinna / antihelix & concha shell backing
    pinna_pts = [
        ((sx * 0.0685, 0.0030, 1.525), 0.0042, 0.0065),
        ((sx * 0.0732, 0.0080, 1.538), 0.0044, 0.0105),
        ((sx * 0.0735, 0.0085, 1.553), 0.0042, 0.0105),
        ((sx * 0.0695, 0.0040, 1.562), 0.0034, 0.0065),
    ]
    pinna_o = create_tube_along_points(f"ear_pinna_{sx}", pinna_pts, MAT_SKIN, segs=10, subdiv=1)
    assign_weights(pinna_o, lambda co: {"Head": 1.0})
    ear_objs.append(pinna_o)

    # 3. Delicate tragus bump in front of ear canal
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=8, ring_count=6, radius=1.0,
        location=(sx * 0.0698, -0.0018, 1.539)
    )
    tragus = bpy.context.active_object
    tragus.scale = (0.0030, 0.0034, 0.0046)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    tragus.data.materials.append(MAT_SKIN)
    for p in tragus.data.polygons:
        p.use_smooth = True
    assign_weights(tragus, lambda co: {"Head": 1.0})
    ear_objs.append(tragus)

body_parts = [torso_head_obj] + ear_objs

for sx, sname in ((1.0, "L"), (-1.0, "R")):
    # Continuous sculpted Leg -> Knee -> Calf -> Slim Ankle -> Heel -> Forefoot (ZERO ankle seam!)
    leg_foot_pts = [
        ((sx * 0.088,  0.004, 0.885), 0.074, 0.078),  # Hip socket (deep blend into pelvis)
        ((sx * 0.088,  0.002, 0.740), 0.064, 0.068),  # Mid thigh
        ((sx * 0.087, -0.002, 0.585), 0.052, 0.054),  # Lower thigh
        ((sx * 0.086, -0.006, 0.465), 0.043, 0.046),  # Anatomical knee / patella
        ((sx * 0.086,  0.002, 0.410), 0.042, 0.044),  # Below knee
        ((sx * 0.086,  0.011, 0.325), 0.047, 0.052),  # Sculpted gastrocnemius calf peak
        ((sx * 0.086,  0.010, 0.200), 0.035, 0.038),  # Lower calf taper
        ((sx * 0.086,  0.010, 0.095), 0.027, 0.029),  # Slim ankle
        ((sx * 0.086,  0.014, 0.042), 0.028, 0.030),  # Ankle-to-heel turn
        ((sx * 0.086, -0.018, 0.026), 0.031, 0.022),  # Instep / arch
        ((sx * 0.086, -0.078, 0.019), 0.034, 0.016),  # Ball of foot
        ((sx * 0.086, -0.118, 0.015), 0.031, 0.012),  # Forefoot
        ((sx * 0.086, -0.132, 0.012), 0.020, 0.009),  # Rounded toe end
    ]
    leg_o = create_tube_along_points(f"leg_foot_{sname}", leg_foot_pts, MAT_SKIN, segs=22, subdiv=1)
    assign_weights(leg_o, torso_leg_weights)
    body_parts.append(leg_o)

    # Continuous sculpted Arm -> Deltoid -> Bicep -> Elbow -> Forearm -> Wrist -> Anatomical Palm (ZERO wrist seam!)
    aw = arm_weights(sname)

    def sculpt_arm_palm(x, y, z, t_len, ang, _sx=sx):
        # Sculpt subtle anatomical palmar thenar/hypothenar pads & slightly flattened palm dorsum
        if 0.742 <= z <= 0.818:
            t_p = math.sin(smoothstep(0.742, 0.818, z) * math.pi)
            # Inner palm (facing torso: x closer to 0) gets subtle hollow, thumb side (y < -0.014) gets thenar fullness
            if y < -0.016:
                y -= t_p * 0.0032
        return (x, y, z)

    arm_palm_pts = [
        ((sx * 0.118,  0.002, 1.326), 0.050, 0.048),  # Deep inner pectoral/deltoid torso blend
        ((sx * 0.146,  0.002, 1.322), 0.046, 0.045),  # Shoulder joint cap
        ((sx * 0.164,  0.002, 1.304), 0.042, 0.042),  # Rounded outer deltoid
        ((sx * 0.176,  0.003, 1.248), 0.037, 0.038),  # Lower deltoid taper
        ((sx * 0.190,  0.004, 1.168), 0.035, 0.036),  # Bicep / tricep fullness
        ((sx * 0.206,  0.006, 1.072), 0.029, 0.031),  # Anatomical elbow joint
        ((sx * 0.220,  0.001, 1.002), 0.031, 0.030),  # Upper forearm brachioradialis
        ((sx * 0.233, -0.005, 0.912), 0.025, 0.024),  # Lower forearm taper
        ((sx * 0.244, -0.010, 0.836), 0.0205, 0.0170),  # Slender smooth wrist
        ((sx * 0.248, -0.012, 0.812), 0.0245, 0.0142),  # Heel of palm (continuous!)
        ((sx * 0.254, -0.014, 0.778), 0.0282, 0.0124),  # Broad palm center
        ((sx * 0.256, -0.015, 0.748), 0.0278, 0.0108),  # Metacarpal knuckle arch
        ((sx * 0.255, -0.015, 0.738), 0.0238, 0.0084),  # Smooth distal knuckle edge
    ]
    arm_o = create_tube_along_points(
        f"arm_palm_{sname}", arm_palm_pts, MAT_SKIN, segs=22, subdiv=1, sculpt_fn=sculpt_arm_palm
    )
    assign_weights(arm_o, aw)
    body_parts.append(arm_o)

    # 4 Sculpted multi-segment curved fingers with flared metacarpal roots (embedded seamlessly into knuckle arch!)
    finger_specs = [
        # (y_off, length, base_rad, z_start, inward_curl)
        (-0.0180, 0.056, 0.0056, 0.750, 0.014),  # Index
        (-0.0058, 0.064, 0.0058, 0.748, 0.016),  # Middle
        ( 0.0064, 0.059, 0.0054, 0.749, 0.017),  # Ring
        ( 0.0172, 0.047, 0.0048, 0.752, 0.016),  # Pinky
    ]
    for fi, (foff, flen, frad, zs, curl) in enumerate(finger_specs):
        f_pts = [
            ((sx * 0.256, -0.014 + foff, zs + 0.006), frad * 1.18, frad * 1.12),  # Flared root inside palm arch
            ((sx * 0.256, -0.014 + foff, zs - 0.006), frad * 1.02, frad * 0.96),  # MCP knuckle
            ((sx * (0.255 - curl * 0.16), -0.015 + foff, zs - flen * 0.36), frad * 0.92, frad * 0.88),  # Proximal phalanx / PIP
            ((sx * (0.251 - curl * 0.48), -0.016 + foff, zs - flen * 0.68), frad * 0.79, frad * 0.75),  # Middle phalanx / DIP
            ((sx * (0.244 - curl * 0.90), -0.017 + foff, zs - flen * 0.90), frad * 0.66, frad * 0.60),  # Distal phalanx
            ((sx * (0.240 - curl * 1.12), -0.017 + foff, zs - flen),        frad * 0.46, frad * 0.40),  # Tapered fingertip
        ]
        fo = create_tube_along_points(f"finger_{sname}_{fi}", f_pts, MAT_SKIN, segs=12, cap_start=False, subdiv=1)
        assign_weights(fo, aw)
        body_parts.append(fo)

        # Delicate sculpted fingernail on outer fingertip
        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=8, ring_count=6, radius=1.0,
            location=(sx * (0.244 - curl * 0.80), -0.017 + foff, zs - flen * 0.91)
        )
        nail = bpy.context.active_object
        nail.scale = (frad * 0.36, frad * 0.56, flen * 0.10)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        nail.data.materials.append(MAT_NAIL)
        for p in nail.data.polygons:
            p.use_smooth = True
        assign_weights(nail, aw)
        body_parts.append(nail)

    # Interdigital webbing bridges between fingers so the hand reads as one continuous human hand
    for wi in range(3):
        y_mid = -0.014 + 0.5 * (finger_specs[wi][0] + finger_specs[wi + 1][0])
        z_web = 0.5 * (finger_specs[wi][3] + finger_specs[wi + 1][3]) - 0.008
        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=8, ring_count=6, radius=1.0,
            location=(sx * 0.255, y_mid, z_web)
        )
        web = bpy.context.active_object
        web.scale = (0.0068, 0.0052, 0.0085)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        web.data.materials.append(MAT_SKIN)
        for p in web.data.polygons:
            p.use_smooth = True
        assign_weights(web, aw)
        body_parts.append(web)

    # Natural opposable thumb with broad thenar eminence smoothly embedded into palm
    th_pts = [
        ((sx * 0.250, -0.019, 0.804), 0.0112, 0.0102),  # Broad thenar root inside palm
        ((sx * 0.247, -0.028, 0.788), 0.0088, 0.0080),  # Thumb CMC/MCP
        ((sx * 0.243, -0.038, 0.768), 0.0069, 0.0063),  # Proximal thumb
        ((sx * 0.238, -0.046, 0.748), 0.0056, 0.0052),  # Distal thumb
        ((sx * 0.234, -0.050, 0.733), 0.0044, 0.0038),  # Thumb tip
    ]
    tho = create_tube_along_points(f"thumb_{sname}", th_pts, MAT_SKIN, segs=12, cap_start=False, subdiv=1)
    assign_weights(tho, aw)
    body_parts.append(tho)

sishna_body = join_objects(body_parts, "sishna_body")

# ============================================================
# 2B. FACIAL EXPRESSION & FACE-SHAPE MORPH TARGETS (GLTF SHAPE KEYS)
# ============================================================
def add_face_shape_keys(body_obj):
    """
    Creates 22 anatomically smooth, bounded GLTF morph targets on Sishna's head/face:
    - 6 Facial Expressions: expr_blink, expr_smile, expr_happy, expr_surprised, expr_talk_a, expr_talk_o
    - 16 Face Shape Controls: face_width, cheek_fullness, cheekbone_def, jaw_width, chin_shape,
      chin_length, forehead, nose_width, nose_bridge, nose_tip, lip_upper, lip_lower,
      eye_size, eye_spacing, eye_tilt, brow_height
    """
    basis = body_obj.shape_key_add(name="Basis", from_mix=False)
    basis.interpolation = 'KEY_LINEAR'
    verts = body_obj.data.vertices
    n_verts = len(verts)

    # Pre-cache rest coordinates and filter to head/face vertices for fast generation
    face_indices = [i for i in range(n_verts) if verts[i].co.z >= 1.440 and verts[i].co.y < 0.065]

    def g2(dx, dz, sx, sz):
        return math.exp(-((dx / sx) ** 2 + (dz / sz) ** 2))

    def build_key(name, fn):
        sk = body_obj.shape_key_add(name=name, from_mix=False)
        sk.slider_min = -1.0
        sk.slider_max = 1.0
        for idx in face_indices:
            co = verts[idx].co
            dx, dy, dz = fn(co.x, co.y, co.z)
            if dx != 0.0 or dy != 0.0 or dz != 0.0:
                sk.data[idx].co = (co.x + dx, co.y + dy, co.z + dz)

    # ---- EXPRESSIONS ----
    def expr_blink(x, y, z):
        if y > -0.045:
            return (0.0, 0.0, 0.0)
        dz = 0.0
        dy = 0.0
        for sx in (1.0, -1.0):
            # Horizontally taper cleanly across the eye opening (inner to outer corner)
            wx = math.exp(-(((x - sx * 0.032) / 0.0165) ** 2))
            if wx < 1e-4:
                continue
            # Strictly monotonic upper eyelid sweep downward + subtle lower eyelid rise
            wu = math.exp(-(((z - 1.5695) / 0.0095) ** 2))
            wl = math.exp(-(((z - 1.5555) / 0.0060) ** 2))
            dz += wx * (-0.0058 * wu + 0.0015 * wl)
            # Tiny smooth forward curve following eyeball contour (zero bulge/clipping)
            dy -= wx * wu * 0.0004
        return (0.0, dy, dz)

    def expr_smile(x, y, z):
        if y > -0.040:
            return (0.0, 0.0, 0.0)
        dx = dy = dz = 0.0
        # Gentle corner lift & slight outward widen
        for sx in (1.0, -1.0):
            wc = g2(x - sx * 0.022, z - 1.496, 0.014, 0.011)
            dx += sx * wc * 0.0028
            dz += wc * 0.0038
            dy += wc * 0.0026
            # Subtle warm cheek apple lift
            wch = g2(x - sx * 0.042, z - 1.530, 0.024, 0.020)
            dz += wch * 0.0022
            dy -= wch * 0.0020
        return (dx, dy, dz)

    def expr_happy(x, y, z):
        if y > -0.040:
            return (0.0, 0.0, 0.0)
        dx = dy = dz = 0.0
        for sx in (1.0, -1.0):
            wc = g2(x - sx * 0.023, z - 1.496, 0.015, 0.012)
            dx += sx * wc * 0.0046
            dz += wc * 0.0060
            dy += wc * 0.0040
            wch = g2(x - sx * 0.043, z - 1.532, 0.025, 0.022)
            dz += wch * 0.0038
            dy -= wch * 0.0032
            # Soft smiling lower-eyelid crinkle
            wl = g2(x - sx * 0.032, z - 1.554, 0.016, 0.006)
            dz += wl * 0.0016
        # Slight joyful mouth part
        wlo = g2(x, z - 1.490, 0.016, 0.0065)
        dz -= wlo * 0.0024
        dy += wlo * 0.0015
        return (dx, dy, dz)

    def expr_surprised(x, y, z):
        if y > -0.040:
            return (0.0, 0.0, 0.0)
        dx = dy = dz = 0.0
        for sx in (1.0, -1.0):
            # Eyebrows & upper lids lift softly
            wb = g2(x - sx * 0.032, z - 1.584, 0.024, 0.013)
            dz += wb * 0.0052
            wl = g2(x - sx * 0.032, z - 1.570, 0.016, 0.007)
            dz += wl * 0.0024
        # Gentle parted 'oh' mouth
        wlo = g2(x, z - 1.488, 0.017, 0.010)
        dz -= wlo * 0.0052
        dy += wlo * 0.0022
        wup = g2(x, z - 1.502, 0.015, 0.006)
        dz += wup * 0.0014
        return (dx, dy, dz)

    def expr_talk_a(x, y, z):
        if y > -0.035:
            return (0.0, 0.0, 0.0)
        # Jaw & lower lip open naturally for vowel 'ah'
        wlo = g2(x, z - 1.486, 0.024, 0.016)
        wchin = g2(x, z - 1.468, 0.030, 0.016)
        dz = -(wlo * 0.0065 + wchin * 0.0038)
        dy = wlo * 0.0024
        return (0.0, dy, dz)

    def expr_talk_o(x, y, z):
        if y > -0.035:
            return (0.0, 0.0, 0.0)
        # Lips purse slightly forward & inward for vowel 'oh'
        wm = g2(x, z - 1.495, 0.022, 0.014)
        dx = -x * wm * 0.14
        dy = -wm * 0.0038
        wlo = g2(x, z - 1.488, 0.015, 0.009)
        dz = -wlo * 0.0036
        return (dx, dy, dz)

    # ---- FACE SHAPE CUSTOMISATION MORPHS (signed -1..+1 safe bounds) ----
    def shape_face_width(x, y, z):
        w = smoothstep(1.455, 1.500, z) * (1.0 - smoothstep(1.605, 1.655, z)) * smoothstep(0.055, -0.040, y)
        return (x * w * 0.075, 0.0, 0.0)

    def shape_cheek_fullness(x, y, z):
        if y > -0.020:
            return (0.0, 0.0, 0.0)
        dx = dy = 0.0
        for sx in (1.0, -1.0):
            w = g2(x - sx * 0.044, z - 1.524, 0.026, 0.024)
            dx += sx * w * 0.0048
            dy -= w * 0.0044
        return (dx, dy, 0.0)

    def shape_cheekbone_def(x, y, z):
        if y > -0.015:
            return (0.0, 0.0, 0.0)
        dx = dy = dz = 0.0
        for sx in (1.0, -1.0):
            w = g2(x - sx * 0.050, z - 1.544, 0.022, 0.016)
            dx += sx * w * 0.0045
            dy -= w * 0.0036
            dz += w * 0.0014
        return (dx, dy, dz)

    def shape_jaw_width(x, y, z):
        w = g2(abs(x) - 0.046, z - 1.486, 0.024, 0.022) * smoothstep(0.040, -0.020, y)
        sx = 1.0 if x >= 0 else -1.0
        return (sx * w * 0.0058, 0.0, 0.0)

    def shape_chin_shape(x, y, z):
        # +1 = softly pointed delicate chin, -1 = fuller rounded chin
        if y > -0.025:
            return (0.0, 0.0, 0.0)
        w = g2(x, z - 1.466, 0.026, 0.016)
        dx = -x * w * 0.14
        dy = -w * 0.0024
        dz = -w * 0.0022
        return (dx, dy, dz)

    def shape_chin_length(x, y, z):
        if y > -0.020:
            return (0.0, 0.0, 0.0)
        w = g2(x, z - 1.466, 0.032, 0.018)
        return (0.0, 0.0, -w * 0.0055)

    def shape_forehead(x, y, z):
        if y > -0.020:
            return (0.0, 0.0, 0.0)
        w = g2(x, z - 1.612, 0.052, 0.028)
        return (0.0, -w * 0.0038, w * 0.0040)

    def shape_nose_width(x, y, z):
        if y > -0.050:
            return (0.0, 0.0, 0.0)
        w = g2(x, z - 1.522, 0.016, 0.012)
        return (x * w * 0.22, 0.0, 0.0)

    def shape_nose_bridge(x, y, z):
        if y > -0.055:
            return (0.0, 0.0, 0.0)
        w = g2(x, z - 1.546, 0.010, 0.018)
        return (0.0, -w * 0.0036, 0.0)

    def shape_nose_tip(x, y, z):
        if y > -0.055:
            return (0.0, 0.0, 0.0)
        w = g2(x, z - 1.524, 0.012, 0.010)
        return (0.0, -w * 0.0036, w * 0.0028)

    def shape_lip_upper(x, y, z):
        if y > -0.055:
            return (0.0, 0.0, 0.0)
        w = g2(x, z - 1.501, 0.020, 0.0055)
        return (0.0, -w * 0.0028, w * 0.0018)

    def shape_lip_lower(x, y, z):
        if y > -0.055:
            return (0.0, 0.0, 0.0)
        w = g2(x, z - 1.491, 0.019, 0.0062)
        return (0.0, -w * 0.0032, -w * 0.0020)

    def shape_eye_size(x, y, z):
        if y > -0.050:
            return (0.0, 0.0, 0.0)
        dx = dy = dz = 0.0
        for sx in (1.0, -1.0):
            ex = x - sx * 0.032
            ez = z - 1.563
            w = g2(ex, ez, 0.018, 0.012)
            dx += ex * w * 0.14
            dz += ez * w * 0.18
            dy -= w * 0.0016
        return (dx, dy, dz)

    def shape_eye_spacing(x, y, z):
        if y > -0.050:
            return (0.0, 0.0, 0.0)
        dx = 0.0
        for sx in (1.0, -1.0):
            w = g2(x - sx * 0.032, z - 1.563, 0.020, 0.014)
            dx += sx * w * 0.0035
        return (dx, 0.0, 0.0)

    def shape_eye_tilt(x, y, z):
        if y > -0.050:
            return (0.0, 0.0, 0.0)
        dz = 0.0
        for sx in (1.0, -1.0):
            # Lift outer corner (+1) or soften/lower outer corner (-1)
            w_out = g2(x - sx * 0.043, z - 1.564, 0.012, 0.010)
            dz += w_out * 0.0032
        return (0.0, 0.0, dz)

    def shape_brow_height(x, y, z):
        if y > -0.045:
            return (0.0, 0.0, 0.0)
        dz = 0.0
        for sx in (1.0, -1.0):
            w = g2(x - sx * 0.033, z - 1.584, 0.024, 0.011)
            dz += w * 0.0042
        return (0.0, 0.0, dz)

    for key_name, fn in [
        ("expr_blink", expr_blink),
        ("expr_smile", expr_smile),
        ("expr_happy", expr_happy),
        ("expr_surprised", expr_surprised),
        ("expr_talk_a", expr_talk_a),
        ("expr_talk_o", expr_talk_o),
        ("shape_face_width", shape_face_width),
        ("shape_cheek_fullness", shape_cheek_fullness),
        ("shape_cheekbone_def", shape_cheekbone_def),
        ("shape_jaw_width", shape_jaw_width),
        ("shape_chin_shape", shape_chin_shape),
        ("shape_chin_length", shape_chin_length),
        ("shape_forehead", shape_forehead),
        ("shape_nose_width", shape_nose_width),
        ("shape_nose_bridge", shape_nose_bridge),
        ("shape_nose_tip", shape_nose_tip),
        ("shape_lip_upper", shape_lip_upper),
        ("shape_lip_lower", shape_lip_lower),
        ("shape_eye_size", shape_eye_size),
        ("shape_eye_spacing", shape_eye_spacing),
        ("shape_eye_tilt", shape_eye_tilt),
        ("shape_brow_height", shape_brow_height),
    ]:
        build_key(key_name, fn)

add_face_shape_keys(sishna_body)
attach_armature(sishna_body)

# Smooth, noise-free 3D upper eyelash band hugging the exact upper lash line and bound to Eyelid_L/R
# (Obsolete tucked sishna_eyelid_L/R spheres removed so they never poke through eye corners during blink!)
MAT_LASH = make_pbr_mat("Mat_Eyelash", (0.022, 0.015, 0.017), roughness=0.58, double_sided=True)
lash_parts = []
for sx, sname in ((1.0, "L"), (-1.0, "R")):
    # Build one sleek, continuous, gracefully arched & softly winged upper-lash ribbon per eye
    # (zero sub-pixel needle aliasing/noise, exact surface fit to sishna_body!)
    mesh_l = bpy.data.meshes.new(f"lash_band_{sname}")
    obj_l = bpy.data.objects.new(f"lash_band_{sname}", mesh_l)
    bpy.context.collection.objects.link(obj_l)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    n_seg = 18
    root_ring = []
    mid_ring = []
    tip_ring = []
    for k in range(n_seg + 1):
        t = k / float(n_seg)  # 0 = inner corner, 1 = outer corner
        lx = sx * (0.0195 + t * 0.0245)
        arch = math.sin(t * math.pi)
        # Sit directly flush on Sishna's real upper lash line (z ≈ 1.5624..1.5654)
        lz = 1.5624 + arch * 0.0025 + t * 0.0006
        # Exact front face surface Y from head loft + sculpt_head_vertex
        ca = max(-0.98, min(0.98, lx / 0.072))
        sa = -math.sqrt(max(0.0, 1.0 - ca * ca))
        y0 = 0.092 * sa - 0.003 * ((-sa) ** 1.6) * (0.68 + 0.32 * (1.0 - ca * ca))
        _, y_surf, _ = sculpt_head_vertex(lx, y0, lz, ca, sa)

        # Taper gracefully from delicate inner corner to lush softly winged outer lash
        taper = math.sin(t * math.pi) ** 0.55 * (0.72 + 0.58 * t)
        wing = max(0.0, (t - 0.65) / 0.35) ** 1.5
        out_len = (0.0014 + 0.0015 * taper + 0.0010 * wing)
        lift_z = (0.0004 + 0.0011 * taper + 0.0009 * wing)
        flare_x = sx * (0.0006 * t + 0.0014 * wing)

        v_root = bm.verts.new((lx, y_surf - 0.0006, lz - 0.0003))
        v_mid = bm.verts.new((lx + flare_x * 0.45, y_surf - 0.0006 - out_len * 0.55, lz + lift_z * 0.40))
        v_tip = bm.verts.new((lx + flare_x, y_surf - 0.0006 - out_len, lz + lift_z))
        root_ring.append(v_root)
        mid_ring.append(v_mid)
        tip_ring.append(v_tip)

    for k in range(n_seg):
        u0, u1 = k / float(n_seg), (k + 1) / float(n_seg)
        f1 = bm.faces.new((root_ring[k], root_ring[k + 1], mid_ring[k + 1], mid_ring[k]))
        f1.smooth = True
        f1.loops[0][uv_layer].uv = (u0, 0.0)
        f1.loops[1][uv_layer].uv = (u1, 0.0)
        f1.loops[2][uv_layer].uv = (u1, 0.5)
        f1.loops[3][uv_layer].uv = (u0, 0.5)

        f2 = bm.faces.new((mid_ring[k], mid_ring[k + 1], tip_ring[k + 1], tip_ring[k]))
        f2.smooth = True
        f2.loops[0][uv_layer].uv = (u0, 0.5)
        f2.loops[1][uv_layer].uv = (u1, 0.5)
        f2.loops[2][uv_layer].uv = (u1, 1.0)
        f2.loops[3][uv_layer].uv = (u0, 1.0)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh_l)
    bm.free()
    obj_l.data.materials.append(MAT_LASH)

    mod = obj_l.modifiers.new("Subsurf", 'SUBSURF')
    mod.levels = 1
    mod.render_levels = 1
    bpy.context.view_layer.objects.active = obj_l
    bpy.ops.object.modifier_apply(modifier=mod.name)
    lash_parts.append(obj_l)

sishna_eyelashes = join_objects(lash_parts, "sishna_eyelashes")
bind_to_armature(sishna_eyelashes, lambda co: {("Eyelid_L" if co.x >= 0 else "Eyelid_R"): 1.0})


# ============================================================
# 4. LUSH, VOLUMINOUS, LAYERED BLACK HUMAN HAIR + MULTI-BONE PHYSICS
# ============================================================
def hair_long_weights(co):
    """
    Smooth multi-segment physics chain:
    - Scalp/crown (z > 1.48): 100% Head
    - Front shoulder locks (y < -0.008 and z < 1.48): blend Head -> HairFront_L / HairFront_R
    - Back flowing cascade: Head -> HairBack -> HairBack_Mid -> HairBack_Tip
    """
    x, y, z = co.x, co.y, co.z
    if z > 1.50:
        return {"Head": 1.0}
    if y < -0.006 and abs(x) > 0.045:
        side = "L" if x >= 0 else "R"
        t = smoothstep(1.50, 1.24, z)
        return {"Head": 1.0 - t * 0.78, f"HairFront_{side}": t * 0.78}

    # Back cascade progressive chain
    if z > 1.36:
        t = smoothstep(1.50, 1.36, z)
        return {"Head": 1.0 - t * 0.55, "HairBack": t * 0.55}
    elif z > 1.18:
        t = smoothstep(1.36, 1.18, z)
        return {"Head": 0.20 * (1.0 - t), "HairBack": 0.80 - t * 0.35, "HairBack_Mid": t * 0.55}
    else:
        t = smoothstep(1.18, 0.96, z)
        return {"HairBack": 0.25 * (1.0 - t), "HairBack_Mid": 0.55 * (1.0 - t * 0.5), "HairBack_Tip": 0.20 + t * 0.525}


def sculpt_crown_part(x, y, z, ca, sa):
    # Soft natural center-part groove & slight temple fullness (follows head organically)
    if z > 1.605 and sa < 0.40:
        dx = (x - 0.003) / 0.015
        if abs(dx) < 1.0:
            z -= ((1.0 - dx * dx) ** 2.0) * 0.0032
    # Gentle volume lift on upper sides of crown (salon blowout fullness, never a flat cap)
    if 1.56 < z < 1.66 and abs(ca) > 0.45:
        x *= 1.045
    return (x, y, z)


crown_sec = [
    (1.508, 0.0, 0.036, 0.082, 0.084, 0.022, -0.030),
    (1.560, 0.0, 0.022, 0.086, 0.096, 0.020, -0.020),
    (1.614, 0.0, 0.014, 0.085, 0.100, 0.018, -0.008),
    (1.656, 0.0, 0.011, 0.070, 0.084, 0.012,  0.002),
    (1.685, 0.0, 0.010, 0.034, 0.044, 0.004,  0.000),
]

hair_parts = [
    create_loft_mesh("hair_crown", crown_sec, MAT_HAIR, cap_bottom=False, segs=40, subdiv=1, sculpt_fn=sculpt_crown_part)
]

# Layer 0: Smooth inner back-volume curtain (prevents bald gaps when outer wave clumps sway!)
inner_mantle_ribbons = 9
for i in range(inner_mantle_ribbons):
    frac = (i / (inner_mantle_ribbons - 1)) * 2.0 - 1.0  # -1 .. +1
    ang = math.radians(frac * 72.0)
    ca, sa = math.sin(ang), math.cos(ang)
    # Soft U-shaped natural salon hemline (longest at center back, tapering smoothly at sides)
    z_end = 1.04 + (frac * frac) * 0.14
    nh = (ca * 0.8, max(0.35, sa), 0.1)
    spine = [
        ((0.064 * ca, 0.018 + 0.068 * sa, 1.640), 0.032, nh),
        ((0.088 * ca, 0.030 + 0.088 * sa, 1.525), 0.042, nh),
        ((0.112 * ca, 0.048 + 0.098 * sa, 1.385), 0.046, nh),
        ((0.124 * ca, 0.068 + 0.102 * sa, 1.225), 0.042, nh),
        ((0.118 * ca, 0.076 + 0.096 * sa, z_end), 0.020, nh),
    ]
    hair_parts.append(create_hair_ribbon(f"hair_inner_{i}", spine, MAT_HAIR, across=4, thickness=0.005, cup=0.007, subdiv=1))

# Layer 1: 18 Overlapping, staggered-length, soft S-wave back hair clumps (smooth U-cut, NO jagged sawtooth!)
for i in range(18):
    frac = (i / 17.0) * 2.0 - 1.0  # -1 .. +1
    ang = math.radians(frac * 84.0)
    ca, sa = math.sin(ang), math.cos(ang)
    rx = 0.084 * ca
    ry = 0.084 * sa
    phase = i * 1.15
    # Organic flowing S-waves (soft & natural, varied per lock)
    w1 = math.sin(phase) * 0.014
    w2 = math.sin(phase + 1.65) * 0.019
    w3 = math.sin(phase + 3.25) * 0.016
    depth_wave = math.cos(phase * 0.8) * 0.009

    # Graceful U-shaped layered salon hemline with subtle natural length stagger
    z_end = 0.995 + (frac * frac) * 0.165 + math.sin(i * 2.3) * 0.028
    z_mid2 = (1.28 + z_end) * 0.5
    nh = (ca, max(0.25, sa), 0.12)
    spine = [
        ((rx * 0.68, 0.015 + ry * 0.72, 1.658), 0.024, nh),
        ((rx * 1.04, 0.026 + ry * 1.04, 1.555), 0.035, nh),
        ((rx * 1.25 + w1, 0.046 + ry * 1.15 + depth_wave, 1.425), 0.039, nh),
        ((rx * 1.40 + w2, 0.066 + ry * 1.19 - depth_wave * 0.6, 1.280), 0.036, nh),
        ((rx * 1.42 + w3, 0.078 + ry * 1.15 + depth_wave * 0.7, z_mid2), 0.027, nh),
        ((rx * 1.32 + w1 * 0.4, 0.084 + ry * 1.08, z_end), 0.008, nh),
    ]
    hair_parts.append(create_hair_ribbon(f"hair_back_{i}", spine, MAT_HAIR, across=5, thickness=0.0048, cup=0.0085, subdiv=1))

# Layer 2: 8 Outer highlight wave locks for 3D depth & silky light-catching curls at the back
for i in range(8):
    frac = (i / 7.0) * 2.0 - 1.0
    ang = math.radians(frac * 62.0)
    ca, sa = math.sin(ang), math.cos(ang)
    phase = i * 1.6 + 0.5
    w1 = math.cos(phase) * 0.018
    w2 = -math.sin(phase) * 0.020
    z_end = 1.05 + (frac * frac) * 0.14 + (i % 2) * 0.035
    nh = (ca, max(0.35, sa), 0.15)
    spine = [
        ((0.056 * ca, 0.020 + 0.074 * sa, 1.660), 0.018, nh),
        ((0.095 * ca + w1 * 0.5, 0.038 + 0.104 * sa, 1.520), 0.026, nh),
        ((0.126 * ca + w1, 0.062 + 0.118 * sa, 1.355), 0.028, nh),
        ((0.132 * ca + w2, 0.080 + 0.118 * sa, 1.195), 0.022, nh),
        ((0.122 * ca + w1 * 0.5, 0.088 + 0.108 * sa, z_end), 0.006, nh),
    ]
    hair_parts.append(create_hair_ribbon(f"hair_outer_{i}", spine, MAT_HAIR, across=4, thickness=0.0038, cup=0.007, subdiv=1))

# Layer 3: Lush shoulder-draping waves + wispy face-framing tendrils (cleared from face/neck/clothes!)
for sx in (1.0, -1.0):
    shoulder_locks = [
        # (x_mid, y_mid, x_end, y_end, z_end, max_w, wave_amp)
        (0.094, -0.004, 0.134, -0.058, 1.13, 0.030,  0.014),
        (0.098, -0.022, 0.122, -0.078, 1.18, 0.026, -0.012),
        (0.090, -0.040, 0.104, -0.084, 1.24, 0.022,  0.010),
        (0.084,  0.020, 0.150, -0.022, 1.10, 0.032, -0.014),
        (0.096, -0.014, 0.138, -0.042, 1.21, 0.020,  0.012),
    ]
    for j, (xm, ym, xe, ye, ze, mw, wamp) in enumerate(shoulder_locks):
        nh = (sx * 0.85, -0.45, 0.25)
        spine = [
            ((sx * 0.009, -0.042 + j * 0.009, 1.670), mw * 0.52, (sx * 0.3, -0.3, 0.9)),
            ((sx * 0.068, -0.044 + j * 0.011, 1.616), mw * 0.88, (sx * 0.75, -0.55, 0.35)),
            ((sx * (xm + 0.008), ym, 1.500), mw, nh),
            ((sx * (xm + 0.030 + wamp), (ym + ye) * 0.5, 1.375), mw * 0.92, nh),
            ((sx * (xe - wamp * 0.5), ye, (1.375 + ze) * 0.5), mw * 0.68, nh),
            ((sx * (xe + wamp * 0.3), ye - 0.008, ze), mw * 0.18, nh),
        ]
        hair_parts.append(create_hair_ribbon(f"hair_sh_{sx}_{j}", spine, MAT_HAIR, across=5, thickness=0.0042, cup=0.0075, subdiv=1))

    # Delicate face-framing waves sweeping gracefully past temples, cheekbones & jawline
    for k, (y_face, z_end, w_wisp) in enumerate(((-0.056, 1.39, 0.015), (-0.046, 1.31, 0.018))):
        nh = (sx * 0.72, -0.68, 0.15)
        spine = [
            ((sx * 0.006, -0.058, 1.656), w_wisp * 0.65, (sx * 0.2, -0.45, 0.88)),
            ((sx * 0.044, -0.072, 1.622), w_wisp * 1.05, (sx * 0.55, -0.78, 0.28)),
            ((sx * 0.072, -0.062, 1.572), w_wisp * 1.02, nh),
            ((sx * 0.080, y_face, 1.520), w_wisp * 0.96, nh),
            ((sx * 0.086, y_face - 0.008, 1.455), w_wisp * 0.76, nh),
            ((sx * 0.098, y_face - 0.015, z_end), w_wisp * 0.18, nh),
        ]
        hair_parts.append(create_hair_ribbon(f"hair_wisp_{sx}_{k}", spine, MAT_HAIR, across=4, thickness=0.0032, cup=0.0055, subdiv=1))

hair_long_black = join_objects(hair_parts, "hair_long_black")
bind_to_armature(hair_long_black, hair_long_weights)

# Royal Updo Bun (sculpted chignon + braided gold pin + delicate face-framing tendrils)
bun_parts = [create_loft_mesh("bun_cap", crown_sec, MAT_HAIR, cap_bottom=False, segs=32, subdiv=1, sculpt_fn=sculpt_crown_part)]
bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.062, location=(0.0, 0.114, 1.546))
bun_ball = bpy.context.active_object
bun_ball.scale = (1.16, 0.86, 0.96)
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
bun_ball.data.materials.append(MAT_HAIR)
for p in bun_ball.data.polygons:
    p.use_smooth = True
bun_parts.append(bun_ball)
bpy.ops.mesh.primitive_torus_add(major_radius=0.060, minor_radius=0.0044, location=(0.0, 0.104, 1.546), rotation=(math.radians(78), 0, 0))
pin = bpy.context.active_object
pin.data.materials.append(MAT_GOLD_METAL)
bun_parts.append(pin)
for sx in (1.0, -1.0):
    nh = (sx * 0.7, -0.7, 0.15)
    spine = [
        ((sx * 0.010, -0.052, 1.658), 0.009, nh),
        ((sx * 0.064, -0.056, 1.590), 0.013, nh),
        ((sx * 0.076, -0.044, 1.515), 0.011, nh),
        ((sx * 0.072, -0.036, 1.455), 0.004, nh),
    ]
    bun_parts.append(create_hair_ribbon(f"bun_wisp_{sx}", spine, MAT_HAIR, across=4, thickness=0.003, cup=0.004, subdiv=1))
hair_royal_bun = join_objects(bun_parts, "hair_royal_bun")
bind_to_armature(hair_royal_bun, lambda co: {"Head": 1.0})

# Soft Shoulder Waves (layered bouncy lob with natural curled ends)
wave_parts = [create_loft_mesh("wave_cap", crown_sec, MAT_HAIR, cap_bottom=False, segs=32, subdiv=1, sculpt_fn=sculpt_crown_part)]
for i in range(16):
    frac = (i / 15.0) * 2.0 - 1.0
    ang = math.radians(frac * 94.0)
    ca, sa = math.sin(ang), math.cos(ang)
    w_curl = math.sin(i * 1.4) * 0.012
    z_end = 1.295 + (frac * frac) * 0.045 + math.cos(i * 2.1) * 0.014
    nh = (ca, max(0.15, sa), 0.15)
    spine = [
        ((0.076 * ca, 0.016 + 0.078 * sa, 1.646), 0.025, nh),
        ((0.104 * ca + w_curl * 0.5, 0.028 + 0.098 * sa, 1.520), 0.035, nh),
        ((0.130 * ca + w_curl, 0.042 + 0.106 * sa, 1.385), 0.032, nh),
        ((0.118 * ca, 0.044 + 0.098 * sa, z_end), 0.010, nh),
    ]
    wave_parts.append(create_hair_ribbon(f"wave_{i}", spine, MAT_HAIR, across=5, thickness=0.0045, cup=0.008, subdiv=1))
hair_soft_waves = join_objects(wave_parts, "hair_soft_waves")
bind_to_armature(hair_soft_waves, hair_long_weights)


# ============================================================
# 5. PREMIUM PBR MODULAR TOPS / DRESSES / SAREES (ZERO CLIPPING!)
# ============================================================
def sculpt_top_bust(x, y, z, ca, sa):
    if sa < -0.1:
        for sx in (1.0, -1.0):
            dx = (x - sx * 0.065) / 0.068
            dz = (z - 1.195) / 0.072
            d2 = dx * dx + dz * dz
            if d2 < 1.0:
                y -= ((1.0 - d2) ** 1.85) * 0.040
    return (x, y, z)


def sculpt_drape_folds(x, y, z, ca, sa, z_waist=0.98, z_hem=0.06, n_folds=10, amp=0.012):
    """Add organic 3D vertical fabric drape folds below the waist."""
    x, y, z = sculpt_top_bust(x, y, z, ca, sa)
    if z < z_waist:
        t = smoothstep(z_waist, z_hem, z)
        ang = math.atan2(y, x)
        fold = math.sin(ang * n_folds + z * 2.2) * 0.65 + math.sin(ang * (n_folds * 2 - 1) - z * 1.5) * 0.35
        r_scale = 1.0 + fold * amp * t
        x *= r_scale
        y *= r_scale
    return (x, y, z)


# 5A. Pink Ribbed-Knit Sleeveless Top with Butterfly Emblem (Login Signature)
pink_sec = [
    (0.935, 0.0, -0.002, 0.148, 0.100, 0.010, 0.004),
    (0.985, 0.0, -0.004, 0.136, 0.092, 0.006, 0.004),
    (1.045, 0.0, -0.004, 0.125, 0.087, 0.003, 0.006),
    (1.125, 0.0, -0.005, 0.140, 0.098, 0.003, 0.010),
    (1.200, 0.0, -0.007, 0.152, 0.106, 0.003, 0.014),
    (1.275, 0.0, -0.004, 0.150, 0.096, 0.003, 0.008),
    (1.326, 0.0,  0.000, 0.124, 0.074, 0.002, 0.004),
    (1.350, 0.0,  0.001, 0.068, 0.058, 0.002, 0.002),
]
pink_top_body = create_loft_mesh(
    "pink_top_body", pink_sec, MAT_PINK_TOP, cap_bottom=False, cap_top=False,
    segs=40, subdiv=1, sculpt_fn=sculpt_top_bust
)
collar_sec = [
    (1.342, 0.0, 0.001, 0.071, 0.061, 0.002, 0.002),
    (1.358, 0.0, 0.001, 0.060, 0.054, 0.002, 0.002),
]
pink_collar = create_loft_mesh("pink_collar", collar_sec, MAT_PINK_TOP, cap_bottom=False, cap_top=False, segs=32, subdiv=0)
top_pink_butterfly = join_objects([pink_top_body, pink_collar], "top_pink_butterfly")
bind_to_armature(top_pink_butterfly, torso_weights)


# 5B. Lobby Maroon Embroidered Zari Kurti (Matches Reference Image!)
kurti_sec = [
    (0.45, 0.0,  0.002, 0.258, 0.184, 0.020, 0.014),
    (0.62, 0.0,  0.004, 0.242, 0.174, 0.022, 0.014),
    (0.78, 0.0,  0.005, 0.228, 0.160, 0.028, 0.012),
    (0.90, 0.0,  0.002, 0.208, 0.140, 0.024, 0.010),
    (0.98, 0.0, -0.002, 0.166, 0.112, 0.010, 0.008),
    (1.05, 0.0, -0.004, 0.146, 0.100, 0.004, 0.008),
    (1.14, 0.0, -0.005, 0.154, 0.108, 0.004, 0.012),
    (1.20, 0.0, -0.007, 0.162, 0.114, 0.004, 0.016),
    (1.29, 0.0, -0.004, 0.166, 0.104, 0.004, 0.010),
    (1.334, 0.0, -0.001, 0.166, 0.086, 0.003, 0.006),
    (1.354, 0.0,  0.001, 0.146, 0.072, 0.002, 0.003),  # Tailored shoulder coverage (flush with deltoid!)
    (1.368, 0.0,  0.002, 0.086, 0.058, 0.001, 0.001),  # Clean boat/round neckline
]
kurti_body_o = create_loft_mesh(
    "kurti_body", kurti_sec, MAT_KURTI, cap_bottom=False, cap_top=False,
    segs=44, subdiv=1,
    sculpt_fn=lambda x, y, z, ca, sa: sculpt_drape_folds(x, y, z, ca, sa, z_waist=0.96, z_hem=0.45, n_folds=8, amp=0.022),
)
assign_weights(kurti_body_o, dress_skirt_weights)
kurti_parts = [kurti_body_o]

for sx, sname in ((1.0, "L"), (-1.0, "R")):
    aw = arm_weights(sname)
    slv_pts = [
        ((sx * 0.122,  0.002, 1.342), 0.058, 0.056),
        ((sx * 0.158,  0.002, 1.324), 0.054, 0.052),
        ((sx * 0.184,  0.004, 1.205), 0.046, 0.046),
        ((sx * 0.206,  0.005, 1.070), 0.041, 0.041),
        ((sx * 0.230, -0.004, 0.948), 0.038, 0.037),
    ]
    slv_o = create_tube_along_points(f"kurti_slv_{sname}", slv_pts, MAT_KURTI, cap_end=False, segs=18, subdiv=1)
    assign_weights(slv_o, aw)
    kurti_parts.append(slv_o)

    cuff_pts = [
        ((sx * 0.226, -0.002, 0.972), 0.040, 0.039),
        ((sx * 0.231, -0.004, 0.944), 0.040, 0.039),
    ]
    cuff_o = create_tube_along_points(f"kurti_cuff_{sname}", cuff_pts, MAT_GOLD_TRIM, cap_start=False, cap_end=False, segs=18, subdiv=0)
    assign_weights(cuff_o, aw)
    kurti_parts.append(cuff_o)

hem_sec = [
    (0.448, 0.0, 0.002, 0.262, 0.188, 0.020, 0.014),
    (0.490, 0.0, 0.002, 0.258, 0.184, 0.020, 0.014),
]
hem_o = create_loft_mesh(
    "kurti_hem_gold", hem_sec, MAT_GOLD_TRIM, cap_bottom=False, cap_top=False, segs=44, subdiv=0,
    sculpt_fn=lambda x, y, z, ca, sa: sculpt_drape_folds(x, y, z, ca, sa, z_waist=0.96, z_hem=0.45, n_folds=8, amp=0.022),
)
assign_weights(hem_o, dress_skirt_weights)
kurti_parts.append(hem_o)

for sx in (1.0, -1.0):
    v_pts = [
        ((sx * 0.056, -0.072, 1.356), 0.010, 0.0032),
        ((sx * 0.036, -0.114, 1.295), 0.010, 0.0032),
        ((sx * 0.016, -0.142, 1.230), 0.010, 0.0032),
        ((0.0,        -0.144, 1.175), 0.011, 0.0032),
    ]
    vn_o = create_tube_along_points(f"kurti_vneck_{sx}", v_pts, MAT_GOLD_TRIM, segs=8, subdiv=0)
    assign_weights(vn_o, torso_weights)
    kurti_parts.append(vn_o)

top_maroon_kurti = join_objects(kurti_parts, "top_maroon_kurti")
attach_armature(top_maroon_kurti)


# 5C. Lavender Silk Blouse
lav_body_o = create_loft_mesh(
    "lav_body", pink_sec[:-1], MAT_LAVENDER, cap_bottom=False, cap_top=False,
    segs=36, subdiv=1, sculpt_fn=sculpt_top_bust
)
assign_weights(lav_body_o, torso_weights)
lav_parts = [lav_body_o]
for sx, sname in ((1.0, "L"), (-1.0, "R")):
    slv_pts = [
        ((sx * 0.142, 0.002, 1.338), 0.055, 0.053),
        ((sx * 0.162, 0.002, 1.320), 0.052, 0.050),
        ((sx * 0.186, 0.004, 1.220), 0.050, 0.050),
        ((sx * 0.196, 0.004, 1.158), 0.039, 0.039),
    ]
    ls_o = create_tube_along_points(f"lav_slv_{sname}", slv_pts, MAT_LAVENDER, cap_end=False, segs=18, subdiv=1)
    assign_weights(ls_o, arm_weights(sname))
    lav_parts.append(ls_o)
top_lavender_blouse = join_objects(lav_parts, "top_lavender_blouse")
attach_armature(top_lavender_blouse)


# 5D. Starlight Evening Gown (Sculpted bodice + flowing 3D pleated skirt!)
gown_sec = [
    (0.06, 0.0,  0.004, 0.37, 0.29, 0.030, 0.015),
    (0.32, 0.0,  0.004, 0.31, 0.24, 0.025, 0.015),
    (0.64, 0.0,  0.006, 0.25, 0.18, 0.025, 0.012),
    (0.90, 0.0,  0.002, 0.196, 0.134, 0.020, 0.008),
    (1.03, 0.0, -0.004, 0.138, 0.098, 0.005, 0.008),
    (1.11, 0.0, -0.005, 0.148, 0.108, 0.005, 0.012),
    (1.20, 0.0, -0.007, 0.162, 0.116, 0.005, 0.018),
    (1.28, 0.0, -0.004, 0.164, 0.106, 0.004, 0.012),
    (1.318, 0.0, -0.001, 0.156, 0.090, 0.003, 0.008),
]
gown_body = create_loft_mesh(
    "gown_body", gown_sec, MAT_STARLIGHT, cap_bottom=False, cap_top=False,
    segs=48, subdiv=1,
    sculpt_fn=lambda x, y, z, ca, sa: sculpt_drape_folds(x, y, z, ca, sa, z_waist=1.00, z_hem=0.06, n_folds=12, amp=0.038),
)
gown_belt = create_loft_mesh("gown_belt", [
    (1.015, 0.0, -0.004, 0.144, 0.102, 0.005, 0.008),
    (1.052, 0.0, -0.004, 0.144, 0.102, 0.005, 0.008),
], MAT_GOLD_TRIM, cap_bottom=False, cap_top=False, segs=36, subdiv=0)
dress_starlight_gown = join_objects([gown_body, gown_belt], "dress_starlight_gown")
bind_to_armature(dress_starlight_gown, dress_skirt_weights)


# 5E. ROYAL EMERALD & GOLD SAREE — COMPLETELY REBUILT!
def sculpt_saree_body(x, y, z, ca, sa):
    # Bust sculpting with generous clearance
    if sa < -0.1:
        for sx in (1.0, -1.0):
            dx = (x - sx * 0.065) / 0.070
            dz = (z - 1.195) / 0.075
            d2 = dx * dx + dz * dz
            if d2 < 1.0:
                y -= ((1.0 - d2) ** 1.8) * 0.044
    # Real 3D saree vertical drape folds + crisp front kuchi pleats below waist!
    if z < 0.98:
        t = smoothstep(0.98, 0.08, z)
        ang = math.atan2(y, x)
        fold = math.sin(ang * 10.0 + z * 1.8) * 0.016
        if sa < -0.45 and abs(x) < 0.14:
            pleat_mask = smoothstep(0.14, 0.02, abs(x))
            kuchi = math.sin(x * 165.0) * 0.011 * pleat_mask
            y -= kuchi * (0.35 + 0.65 * t)
        r_scale = 1.0 + fold * t
        x *= r_scale
        y *= r_scale
    return (x, y, z)


saree_sec = [
    (0.055, 0.0,  0.004, 0.292, 0.226, 0.025, 0.015),
    (0.280, 0.0,  0.004, 0.278, 0.212, 0.025, 0.015),
    (0.520, 0.0,  0.005, 0.258, 0.190, 0.026, 0.014),
    (0.760, 0.0,  0.006, 0.226, 0.158, 0.028, 0.012),
    (0.880, 0.0,  0.004, 0.194, 0.134, 0.024, 0.010),
    (0.955, 0.0,  0.000, 0.162, 0.112, 0.012, 0.010),
    (1.030, 0.0, -0.004, 0.136, 0.096, 0.006, 0.010),
    (1.115, 0.0, -0.005, 0.148, 0.106, 0.006, 0.014),
    (1.200, 0.0, -0.007, 0.160, 0.114, 0.006, 0.018),
    (1.280, 0.0, -0.004, 0.162, 0.104, 0.005, 0.012),
    (1.332, 0.0, -0.001, 0.160, 0.084, 0.004, 0.006),  # Full shoulder cap coverage
    (1.354, 0.0,  0.001, 0.128, 0.068, 0.003, 0.003),  # Tailored choli shoulder slope
    (1.366, 0.0,  0.002, 0.088, 0.058, 0.002, 0.002),  # Graceful boat neckline
]
saree_base = create_loft_mesh(
    "saree_base", saree_sec, MAT_EMERALD, cap_bottom=False, cap_top=False,
    segs=48, subdiv=1, sculpt_fn=sculpt_saree_body
)
assign_weights(saree_base, dress_skirt_weights)

saree_parts = [saree_base]

# Tailored short choli sleeves with delicate gold zari sleeve cuffs (connected cleanly at shoulder!)
for sx, sname in ((1.0, "L"), (-1.0, "R")):
    aw = arm_weights(sname)
    bslv_pts = [
        ((sx * 0.136, 0.002, 1.338), 0.055, 0.053),
        ((sx * 0.156, 0.002, 1.320), 0.050, 0.049),
        ((sx * 0.172, 0.003, 1.258), 0.045, 0.045),
        ((sx * 0.184, 0.004, 1.208), 0.042, 0.042),
    ]
    bslv = create_tube_along_points(f"saree_slv_{sname}", bslv_pts, MAT_EMERALD, cap_end=False, segs=18, subdiv=1)
    assign_weights(bslv, aw)
    saree_parts.append(bslv)

    bcuff_pts = [
        ((sx * 0.180, 0.004, 1.224), 0.044, 0.044),
        ((sx * 0.185, 0.004, 1.204), 0.044, 0.044),
    ]
    bcuff = create_tube_along_points(f"saree_cuff_{sname}", bcuff_pts, MAT_GOLD_TRIM, cap_start=False, cap_end=False, segs=18, subdiv=0)
    assign_weights(bcuff, aw)
    saree_parts.append(bcuff)

# Woven gold zari lower border following the exact sculpted skirt drape
saree_border = create_loft_mesh(
    "saree_border",
    [
        (0.054, 0.0, 0.004, 0.296, 0.230, 0.025, 0.015),
        (0.118, 0.0, 0.004, 0.290, 0.224, 0.025, 0.015),
    ],
    MAT_GOLD_TRIM, cap_bottom=False, cap_top=False, segs=48, subdiv=0,
    sculpt_fn=sculpt_saree_body,
)
assign_weights(saree_border, dress_skirt_weights)
saree_parts.append(saree_border)

# Flush, body-hugging draped gold zari pallu sash:
# Cleared cleanly over the sculpted bust (+8mm exterior clearance -> ZERO bust clipping, ZERO back floating!)
pallu_ribbon = [
    ((-0.156, -0.068, 0.920), 0.044, (-0.75, -0.66, 0.0)),
    ((-0.104, -0.118, 1.035), 0.052, (-0.42, -0.90, 0.0)),
    ((-0.024, -0.166, 1.150), 0.056, (-0.10, -0.99, 0.08)),
    (( 0.054, -0.174, 1.235), 0.052, ( 0.22, -0.95, 0.18)),
    (( 0.098, -0.102, 1.325), 0.046, ( 0.40, -0.60, 0.68)),
    (( 0.106,  0.004, 1.364), 0.044, ( 0.28,  0.08, 0.95)),  # Rests flush on left shoulder!
    (( 0.106,  0.098, 1.275), 0.050, ( 0.30,  0.92, 0.22)),  # Hugs upper back cleanly!
    (( 0.104,  0.118, 1.120), 0.055, ( 0.24,  0.97, 0.00)),  # Smooth back drape
    (( 0.102,  0.138, 0.950), 0.058, ( 0.20,  0.98, 0.00)),
    (( 0.100,  0.166, 0.780), 0.062, ( 0.16,  0.98, -0.05)), # Graceful hanging pallu tail (physics-driven!)
]
saree_pallu = create_hair_ribbon("saree_pallu", pallu_ribbon, MAT_GOLD_TRIM, across=6, thickness=0.0032, cup=0.0035, subdiv=1)
assign_weights(saree_pallu, pallu_weights)
saree_parts.append(saree_pallu)

saree_royal_gold = join_objects(saree_parts, "saree_royal_gold")
attach_armature(saree_royal_gold)


# ============================================================
# 6. MODULAR BOTTOMS (Denim, Cream Trousers, Lehenga, Midi Skirt)
# ============================================================
jeans_waist_sec = [
    (0.80, 0.0,  0.006, 0.166, 0.106, 0.028, 0.004),
    (0.88, 0.0,  0.004, 0.176, 0.114, 0.034, 0.004),
    (0.95, 0.0,  0.000, 0.148, 0.100, 0.012, 0.004),
    (0.995, 0.0, -0.004, 0.134, 0.094, 0.004, 0.004),
]
jeans_parts = [create_loft_mesh("jeans_waist", jeans_waist_sec, MAT_DENIM, cap_bottom=False, cap_top=False, segs=36, subdiv=1)]
wb_sec = [
    (0.962, 0.0, -0.003, 0.144, 0.098, 0.006, 0.005),
    (0.998, 0.0, -0.004, 0.137, 0.096, 0.004, 0.005),
]
jeans_parts.append(create_loft_mesh("jeans_wb", wb_sec, MAT_DENIM, cap_bottom=False, cap_top=False, segs=32, subdiv=0))
bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.0075, depth=0.005, location=(0.0, -0.102, 0.980), rotation=(math.radians(90), 0, 0))
btn = bpy.context.active_object
btn.data.materials.append(MAT_GOLD_METAL)
jeans_parts.append(btn)

for sx, sname in ((1.0, "L"), (-1.0, "R")):
    jleg = [
        ((sx * 0.088,  0.004, 0.89), 0.078, 0.082),
        ((sx * 0.088,  0.002, 0.72), 0.084, 0.088),
        ((sx * 0.087, -0.004, 0.46), 0.080, 0.084),
        ((sx * 0.086,  0.004, 0.26), 0.078, 0.082),
        ((sx * 0.086,  0.006, 0.125), 0.074, 0.078),
    ]
    jeans_parts.append(create_tube_along_points(f"jeans_leg_{sname}", jleg, MAT_DENIM, cap_start=False, cap_end=False, segs=22, subdiv=1))
bottom_blue_jeans = join_objects(jeans_parts, "bottom_blue_jeans")
bind_to_armature(bottom_blue_jeans, full_body_weights)

# Lobby Cream Tailored Trousers
cream_waist_sec = [
    (0.80, 0.0,  0.006, 0.160, 0.104, 0.025, 0.004),
    (0.88, 0.0,  0.004, 0.170, 0.110, 0.030, 0.004),
    (0.95, 0.0,  0.000, 0.144, 0.096, 0.010, 0.004),
    (0.995, 0.0, -0.004, 0.128, 0.088, 0.004, 0.004),
]
cream_parts = [create_loft_mesh("cream_waist", cream_waist_sec, MAT_CREAM_PANT, cap_bottom=False, cap_top=False, segs=36, subdiv=1)]
for sx, sname in ((1.0, "L"), (-1.0, "R")):
    cleg = [
        ((sx * 0.088,  0.004, 0.86), 0.078, 0.082),
        ((sx * 0.088,  0.002, 0.68), 0.070, 0.074),
        ((sx * 0.087, -0.004, 0.46), 0.056, 0.058),
        ((sx * 0.086,  0.005, 0.26), 0.052, 0.054),
        ((sx * 0.086,  0.008, 0.10), 0.046, 0.048),
    ]
    cream_parts.append(create_tube_along_points(f"cream_leg_{sname}", cleg, MAT_CREAM_PANT, cap_end=False, segs=20, subdiv=1))
bottom_cream_trousers = join_objects(cream_parts, "bottom_cream_trousers")
bind_to_armature(bottom_cream_trousers, full_body_weights)

# Traditional Royal Teal Lehenga Skirt (with 3D pleats & woven gold zari border!)
leh_sec = [
    (0.07, 0.0,  0.004, 0.37, 0.29, 0.030, 0.015),
    (0.38, 0.0,  0.004, 0.30, 0.23, 0.025, 0.015),
    (0.70, 0.0,  0.006, 0.23, 0.16, 0.025, 0.010),
    (0.99, 0.0, -0.004, 0.142, 0.100, 0.006, 0.004),
]
leh_sculpt = lambda x, y, z, ca, sa: sculpt_drape_folds(x, y, z, ca, sa, z_waist=0.98, z_hem=0.07, n_folds=14, amp=0.036)
leh_main = create_loft_mesh("leh_main", leh_sec, MAT_TEAL_SKIRT, cap_bottom=False, cap_top=False, segs=48, subdiv=1, sculpt_fn=leh_sculpt)
leh_trim = create_loft_mesh("leh_trim", [
    (0.068, 0.0, 0.004, 0.374, 0.294, 0.030, 0.015),
    (0.135, 0.0, 0.004, 0.358, 0.280, 0.030, 0.015),
], MAT_GOLD_TRIM, cap_bottom=False, cap_top=False, segs=48, subdiv=0, sculpt_fn=leh_sculpt)
bottom_lehenga_skirt = join_objects([leh_main, leh_trim], "bottom_lehenga_skirt")
bind_to_armature(bottom_lehenga_skirt, dress_skirt_weights)

# Rose Pleated Midi Skirt (with real crisp 3D pleats!)
pleat_sec = [
    (0.42, 0.0,  0.004, 0.28, 0.22, 0.025, 0.015),
    (0.70, 0.0,  0.006, 0.22, 0.16, 0.025, 0.010),
    (0.99, 0.0, -0.004, 0.142, 0.100, 0.006, 0.004),
]
bottom_pleated_skirt = create_loft_mesh(
    "bottom_pleated_skirt", pleat_sec, MAT_ROSE_SKIRT, cap_bottom=False, cap_top=False, segs=48, subdiv=1,
    sculpt_fn=lambda x, y, z, ca, sa: sculpt_drape_folds(x, y, z, ca, sa, z_waist=0.98, z_hem=0.42, n_folds=16, amp=0.032),
)
bind_to_armature(bottom_pleated_skirt, dress_skirt_weights)


# ============================================================
# 7. MODULAR FOOTWEAR
# ============================================================
def make_sneaker_shoe(name, upper_mat, sole_mat, heel_lift=0.0, with_laces=False):
    parts = []
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        cx = sx * 0.086
        sole_sec = [
            (0.000, cx, -0.048, 0.046, 0.114, 0.0, 0.0),
            (0.025, cx, -0.048, 0.047, 0.115, 0.0, 0.0),
        ]
        parts.append(create_loft_mesh(f"{name}_sole_{sname}", sole_sec, sole_mat, segs=24, subdiv=1))

        upper_sec = [
            (0.023, cx, -0.046, 0.044, 0.108, 0.0, 0.0),
            (0.048, cx, -0.036, 0.043, 0.094, 0.0, 0.0),
            (0.070 + heel_lift, cx, -0.004, 0.038, 0.056, 0.0, 0.0),
            (0.086 + heel_lift, cx,  0.010, 0.035, 0.041, 0.0, 0.0),
        ]
        parts.append(create_loft_mesh(f"{name}_upper_{sname}", upper_sec, upper_mat, segs=24, subdiv=1))

        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=1.0, location=(cx, -0.114, 0.033))
        toe = bpy.context.active_object
        toe.scale = (0.042, 0.044, 0.021)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        toe.data.materials.append(upper_mat)
        for p in toe.data.polygons:
            p.use_smooth = True
        parts.append(toe)

        if with_laces:
            for li in range(4):
                t_l = li / 3.0
                ly = -0.096 + t_l * 0.054
                lz = 0.046 + t_l * 0.028
                for dir_x in (-1.0, 1.0):
                    l_pts = [
                        ((cx - dir_x * 0.017, ly, lz), 0.0022, 0.0014),
                        ((cx, ly + 0.006, lz + 0.004), 0.0022, 0.0014),
                        ((cx + dir_x * 0.017, ly + 0.011, lz + 0.005), 0.0022, 0.0014),
                    ]
                    parts.append(create_tube_along_points(f"{name}_lace_{sname}_{li}_{dir_x}", l_pts, MAT_SHOE_LACE, segs=6, subdiv=0))

    obj = join_objects(parts, name)
    bind_to_armature(obj, lambda co: {("Foot_L" if co.x >= 0 else "Foot_R"): 1.0})
    return obj


shoes_white_sneakers = make_sneaker_shoe("shoes_white_sneakers", MAT_WHITE_SHOE, MAT_SHOE_SOLE, with_laces=True)
shoes_gold_juttis = make_sneaker_shoe("shoes_gold_juttis", MAT_GOLD_TRIM, MAT_GOLD_METAL)
shoes_pearl_heels = make_sneaker_shoe("shoes_pearl_heels", MAT_PEARL, MAT_GOLD_METAL, heel_lift=0.014)


# ============================================================
# 8. MODULAR ACCESSORIES
# ============================================================
ear_hoops = []
for sx in (1.0, -1.0):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.0125, minor_radius=0.0018,
        location=(sx * 0.077, -0.002, 1.504),
        rotation=(0, math.radians(90), 0)
    )
    h = bpy.context.active_object
    h.data.materials.append(MAT_GOLD_METAL)
    ear_hoops.append(h)
acc_hoop_earrings = join_objects(ear_hoops, "acc_hoop_earrings")
bind_to_armature(acc_hoop_earrings, lambda co: {"Head": 1.0})

bracelets = []
for sx, offsets in ((1.0, (0.848, 0.860)), (-1.0, (0.854,))):
    for zb in offsets:
        bpy.ops.mesh.primitive_torus_add(
            major_radius=0.025, minor_radius=0.0024,
            location=(sx * 0.242, -0.009, zb),
            rotation=(math.radians(8), sx * math.radians(-10), 0)
        )
        br = bpy.context.active_object
        br.data.materials.append(MAT_GOLD_METAL)
        bracelets.append(br)
acc_gold_bracelet = join_objects(bracelets, "acc_gold_bracelet")
bind_to_armature(acc_gold_bracelet, lambda co: {("Forearm_L" if co.x >= 0 else "Forearm_R"): 1.0})

bpy.ops.mesh.primitive_torus_add(
    major_radius=0.062, minor_radius=0.0016,
    location=(0.0, -0.010, 1.346),
    rotation=(math.radians(24), 0, 0)
)
chain = bpy.context.active_object
chain.data.materials.append(MAT_GOLD_METAL)
bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.006, location=(0.0, -0.072, 1.316))
pendant = bpy.context.active_object
pendant.scale = (1.35, 0.32, 0.95)
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
pendant.data.materials.append(MAT_GOLD_METAL)
acc_butterfly_necklace = join_objects([chain, pendant], "acc_butterfly_necklace")
bind_to_armature(acc_butterfly_necklace, lambda co: {"Chest": 1.0})

# Ground precisely at z = 0
min_z = min(v.co.z for v in shoes_white_sneakers.data.vertices)
if abs(min_z) > 1e-4:
    arm_obj.location.z -= min_z
    bpy.context.view_layer.update()

out_path = "/workspace/assets/models/sishna.glb"
os.makedirs(os.path.dirname(out_path), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=out_path,
    export_format='GLB',
    export_lights=False,
    export_cameras=False,
    export_skins=True,
    export_def_bones=True,
    export_morph=True,
    export_morph_normal=True,
    export_image_format='WEBP',
    export_image_quality=88,
)
print(f"Exported ultra-realistic Sishna avatar to {out_path} (size: {os.path.getsize(out_path)} bytes)")
