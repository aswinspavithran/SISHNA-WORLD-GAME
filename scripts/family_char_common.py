"""
Shared production-quality 3D human character pipeline for SISHNA-WORLD family characters
(Swapna, Mohanan, Sahishna), matching Sishna and Aswin's exact mesh, PBR skin/fabric,
armature, and GLTF morph-target standard.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFilter


def clamp(v, lo, hi):
    return max(lo, min(hi, v))


def smoothstep(e0, e1, x):
    t = clamp((x - e0) / (e1 - e0 + 1e-9), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def value_noise_2d(h, w, scale_y, scale_x, seed=42):
    rng = np.random.default_rng(seed)
    gh = max(2, int(scale_y))
    gw = max(2, int(scale_x))
    grid = rng.random((gh, gw), dtype=np.float32)
    img = Image.fromarray((grid * 255).astype(np.uint8), mode="L").resize((w, h), Image.BICUBIC)
    return np.asarray(img, dtype=np.float32) / 255.0


def height_to_normal_png(height_arr, out_path, strength=1.5):
    gy, gx = np.gradient(height_arr)
    nx = -gx * strength
    ny = gy * strength
    nz = np.ones_like(height_arr)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    r = np.clip((nx / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    g = np.clip((ny / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    b = np.clip((nz / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    Image.fromarray(np.stack([r, g, b], axis=-1), mode="RGB").save(out_path)


def generate_face_textures_from_ref(
    ref_path,
    crop_box,
    landmarks,
    albedo_path,
    rough_path,
    normal_path,
    root_col_rgb=(20.0, 17.0, 17.0),
    hair_arch_top=0.815,
    seed_base=13,
    radiance_style="mother",
):
    """
    Projects the approved front-face panel from ref_path onto the Sishna-grade 3D head UV map
    with sub-millimeter landmark calibration (eyes at v=0.5168, lips at v=0.2226, chin at v=0.0708),
    tight oval hair/background exclusion mask, radiant non-plastic skin finish, and dual eye catchlights.
    """
    W, H = 1024, 1024
    ref_img = Image.open(ref_path).convert("RGB")
    crop = ref_img.crop(crop_box)
    cw, ch = crop.size
    crop_arr = np.asarray(crop, dtype=np.float32).copy()

    # Sample true skin tone from well-lit cheeks & forehead
    ch_y0, ch_y1 = int(ch * landmarks["cheek_y0"]), int(ch * landmarks["cheek_y1"])
    cheek_l = crop_arr[ch_y0:ch_y1, int(cw * 0.28):int(cw * 0.39)]
    cheek_r = crop_arr[ch_y0:ch_y1, int(cw * 0.61):int(cw * 0.72)]
    forehead = crop_arr[int(ch * landmarks["forehead_y0"]):int(ch * landmarks["forehead_y1"]), int(cw * 0.41):int(cw * 0.59)]
    skin_rgb = (
        cheek_l.mean(axis=(0, 1)) * 0.35
        + cheek_r.mean(axis=(0, 1)) * 0.35
        + forehead.mean(axis=(0, 1)) * 0.30
    )
    skin_rgb = np.clip(skin_rgb * 1.035, 0, 255)

    # Organic base skin canvas (matching Sishna's warm velvety micro-variation)
    n1 = value_noise_2d(H, W, 28, 28, seed=seed_base) - 0.5
    n2 = value_noise_2d(H, W, 110, 110, seed=seed_base + 16) - 0.5
    n3 = value_noise_2d(H, W, 240, 240, seed=seed_base + 30) - 0.5
    base = np.zeros((H, W, 3), dtype=np.float32)
    base[:, :, 0] = skin_rgb[0] + n1 * 4.2 + n2 * 2.2 + n3 * 1.1
    base[:, :, 1] = skin_rgb[1] + n1 * 3.4 + n2 * 1.8 + n3 * 0.95
    base[:, :, 2] = skin_rgb[2] + n1 * 2.9 + n2 * 1.5 + n3 * 0.85

    cx_px = cw * landmarks["cx_ratio"]
    half_w_px = cw * landmarks["half_w_ratio"]
    eye_y_px = ch * landmarks["eye_y_ratio"]
    px_per_v = ch * landmarks["px_per_v_ratio"]

    # Match Sishna's exact head-width profile so cheeks, temples, and jawline never distort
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

    sampled = (
        crop_arr[y0, x0] * (1.0 - fx) * (1.0 - fy)
        + crop_arr[y0, x1] * fx * (1.0 - fy)
        + crop_arr[y1, x0] * (1.0 - fx) * fy
        + crop_arr[y1, x1] * fx * fy
    )

    # Soft, luminous skin finish matching Sishna: gently lift mid-dark shadows while keeping
    # eyes, lashes, eyebrows, and Mohanan's neat moustache crisp (<0.20 luma).
    s_norm = np.clip(sampled / 255.0, 0.0, 1.0)
    luma = 0.299 * s_norm[:, :, 0] + 0.587 * s_norm[:, :, 1] + 0.114 * s_norm[:, :, 2]
    lift_amt = 0.068 if radiance_style == "teen" else (0.056 if radiance_style == "mother" else 0.044)
    skin_shadow_mask = np.clip((luma - 0.19) / 0.18, 0.0, 1.0) * np.clip((0.76 - luma) / 0.32, 0.0, 1.0)
    sampled = np.clip((s_norm + skin_shadow_mask[:, :, None] * lift_amt) * 255.0 * 1.03, 0, 255)

    def smooth_np(e0, e1, val):
        t = np.clip((val - e0) / np.maximum(1e-6, e1 - e0), 0.0, 1.0)
        return t * t * (3.0 - 2.0 * t)

    # Tight, smooth oval facial mask (exact Sishna pattern) so hair, headbands, ears, and
    # backdrop pixels NEVER bleed onto the 3D cheeks, temples, forehead, or neck!
    top_lo = landmarks.get("mask_top_lo", 0.65)
    top_hi = landmarks.get("mask_top_hi", 0.73)
    temple_narrow = 0.24 * smooth_np(0.55, 0.72, v_grid)
    jaw_narrow = 0.25 * (1.0 - smooth_np(0.10, 0.30, v_grid))
    m_front = 1.0 - smooth_np(-0.46, -0.14, sa)
    m_horiz = 1.0 - smooth_np(0.58 - temple_narrow - jaw_narrow, 0.76 - temple_narrow - jaw_narrow, np.abs(ca))
    m_top = 1.0 - smooth_np(top_lo, top_hi, v_grid)
    m_bot = smooth_np(0.095, 0.165, v_grid)
    mask = (m_front * m_horiz * m_top * m_bot)[:, :, None]

    final_rgb = base * (1.0 - mask) + sampled * mask

    # Ultra-soft natural hair root feathering ONLY high above the hairline & back scalp
    hair_arch_v = hair_arch_top - 0.055 * np.minimum(1.0, (np.abs(ca) / 0.75) ** 1.5)
    back_hair_v = 0.360
    eff_hair_v = hair_arch_v * (1.0 - smooth_np(-0.08, 0.35, sa)) + back_hair_v * smooth_np(-0.08, 0.35, sa)
    root_blend = smooth_np(eff_hair_v, eff_hair_v + 0.060, v_grid)
    root_col = np.array(root_col_rgb, dtype=np.float32)[None, None, :]
    final_rgb = final_rgb * (1.0 - root_blend[:, :, None] * 0.80) + root_col * (root_blend[:, :, None] * 0.80)

    img = Image.fromarray(np.clip(final_rgb, 0, 255).astype(np.uint8), mode="RGB")

    def soft_ellipse(u, v, ru, rv, color, blur=18):
        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        cx, cy = u * W, (1.0 - v) * H
        d.ellipse([cx - ru * W, cy - rv * H, cx + ru * W, cy + rv * H], fill=color)
        if blur > 0:
            layer = layer.filter(ImageFilter.GaussianBlur(blur))
        img.paste(layer, (0, 0), layer)

    # Tailored natural skin radiance (matching Sishna's beauty standard while keeping age authenticity)
    if radiance_style == "teen":
        # Sahishna: fresh youthful rosy-peach cheek warmth, bright under-eye, soft petal-rose lips
        for su in (-1, 1):
            soft_ellipse(0.50 + su * 0.086, 0.414, 0.046, 0.030, (236, 136, 132, 36), blur=28)
            soft_ellipse(0.50 + su * 0.074, 0.486, 0.028, 0.013, (246, 214, 194, 40), blur=16)
            soft_ellipse(0.50 + su * 0.084, 0.452, 0.024, 0.012, (255, 238, 222, 22), blur=18)
        soft_ellipse(0.50, 0.435, 0.010, 0.046, (255, 240, 226, 20), blur=14)
        soft_ellipse(0.50, 0.222, 0.035, 0.016, (202, 102, 108, 38), blur=12)
        soft_ellipse(0.50, 0.214, 0.016, 0.007, (245, 184, 180, 28), blur=6)
    elif radiance_style == "mother":
        # Swapna: warm graceful motherly radiance, gentle cheek warmth, soft under-eye lift
        for su in (-1, 1):
            soft_ellipse(0.50 + su * 0.086, 0.414, 0.044, 0.028, (228, 134, 124, 24), blur=28)
            soft_ellipse(0.50 + su * 0.074, 0.486, 0.026, 0.012, (242, 208, 184, 30), blur=16)
        soft_ellipse(0.50, 0.435, 0.010, 0.044, (252, 234, 216, 16), blur=14)
        soft_ellipse(0.50, 0.222, 0.034, 0.016, (192, 98, 100, 28), blur=12)
    else:
        # Mohanan: warm healthy natural masculine tone, subtle under-eye lift
        for su in (-1, 1):
            soft_ellipse(0.50 + su * 0.074, 0.486, 0.024, 0.011, (236, 198, 174, 22), blur=16)
        soft_ellipse(0.50, 0.435, 0.010, 0.040, (248, 226, 206, 12), blur=14)

    # Crisp, sparkling dual wet-cornea catchlights centered on irises (exact Sishna u=0.50 ± 0.075, v=0.517)
    for su in (-1, 1):
        soft_ellipse(0.50 + su * 0.074 - 0.004, 0.522, 0.0044, 0.0044, (255, 254, 250, 240), blur=1)
        soft_ellipse(0.50 + su * 0.074 + 0.003, 0.512, 0.0024, 0.0024, (255, 248, 238, 175), blur=1)

    img.save(albedo_path)

    # Velvety anatomical roughness map (matching Sishna: zero plastic sheen, glossy wet cornea)
    RW, RH = 512, 512
    base_rough = 0.54 if radiance_style == "teen" else (0.55 if radiance_style == "mother" else 0.57)
    rough = np.full((RH, RW), base_rough, dtype=np.float32)
    rn = value_noise_2d(RH, RW, 128, 128, seed=seed_base + 80) - 0.5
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
    r_spot(0.50, 0.40, 0.014, 0.06, 0.42, blur=10, alpha=145)
    for su in (-1, 1):
        r_spot(0.50 + su * 0.086, 0.42, 0.044, 0.028, 0.45, blur=14, alpha=135)
    lip_rough = 0.24 if radiance_style == "teen" else (0.28 if radiance_style == "mother" else 0.36)
    r_spot(0.50, 0.222, 0.042, 0.020, lip_rough, blur=8, alpha=215)
    for su in (-1, 1):
        r_spot(0.50 + su * 0.074, 0.517, 0.026, 0.018, 0.02, blur=2, alpha=255)
    r_img.save(rough_path)

    # Extra-soft fine multi-scale skin micro-pore normal map (matching Sishna's 0.09 velvety strength)
    h_pore = value_noise_2d(RH, RW, 240, 240, seed=seed_base + 95) * 0.60 + value_noise_2d(RH, RW, 90, 90, seed=seed_base + 96) * 0.40
    height_to_normal_png(h_pore, normal_path, strength=0.09 if radiance_style != "father" else 0.11)
    return skin_rgb


def generate_body_skin_textures(skin_rgb, albedo_path, rough_path, normal_path, seed_base=220):
    W, H = 512, 512
    n_broad = value_noise_2d(H, W, 18, 18, seed=seed_base) - 0.5
    n_med = value_noise_2d(H, W, 64, 64, seed=seed_base + 1) - 0.5
    n_fine = value_noise_2d(H, W, 160, 160, seed=seed_base + 2) - 0.5
    warm_var = value_noise_2d(H, W, 24, 24, seed=seed_base + 3) - 0.5

    arr = np.zeros((H, W, 3), dtype=np.float32)
    arr[:, :, 0] = skin_rgb[0] + n_broad * 4.5 + n_med * 2.8 + n_fine * 1.6 + warm_var * 3.0
    arr[:, :, 1] = skin_rgb[1] + n_broad * 3.6 + n_med * 2.2 + n_fine * 1.3 - warm_var * 1.0
    arr[:, :, 2] = skin_rgb[2] + n_broad * 3.0 + n_med * 1.8 + n_fine * 1.1 - warm_var * 1.3
    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB").save(albedo_path)

    rn1 = value_noise_2d(H, W, 48, 48, seed=seed_base + 4) - 0.5
    rn2 = value_noise_2d(H, W, 140, 140, seed=seed_base + 5) - 0.5
    rough = np.clip(0.56 + rn1 * 0.042 + rn2 * 0.022, 0.46, 0.66)
    Image.fromarray((rough * 255.0).astype(np.uint8), mode="L").save(rough_path)

    h_skin = value_noise_2d(H, W, 200, 200, seed=seed_base + 6) * 0.55 + value_noise_2d(H, W, 80, 80, seed=seed_base + 7) * 0.45
    height_to_normal_png(h_skin, normal_path, strength=0.14)


def generate_hair_textures(albedo_path, normal_path, base_rgb=(20, 17, 17), grey_streaks=0.0, seed=401):
    W, H = 512, 512
    n_strand = value_noise_2d(H, W, 12, 200, seed=seed)
    n_fine = value_noise_2d(H, W, 24, 340, seed=seed + 1)
    strand = n_strand * 0.65 + n_fine * 0.35

    arr = np.zeros((H, W, 3), dtype=np.float32)
    arr[:, :, 0] = base_rgb[0] + strand * 16.0
    arr[:, :, 1] = base_rgb[1] + strand * 14.0
    arr[:, :, 2] = base_rgb[2] + strand * 13.0

    if grey_streaks > 0.0:
        g_mask = (value_noise_2d(H, W, 6, 140, seed=seed + 7) > (1.0 - grey_streaks)).astype(np.float32)
        g_soft = g_mask * (0.45 + 0.55 * n_fine)
        arr[:, :, 0] = arr[:, :, 0] * (1.0 - g_soft) + 148.0 * g_soft
        arr[:, :, 1] = arr[:, :, 1] * (1.0 - g_soft) + 146.0 * g_soft
        arr[:, :, 2] = arr[:, :, 2] * (1.0 - g_soft) + 144.0 * g_soft

    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB").save(albedo_path)
    height_to_normal_png(strand, normal_path, strength=1.15)


def make_pbr_mat(
    name,
    color_path=None,
    rough_path=None,
    normal_path=None,
    base_color=(0.8, 0.8, 0.8, 1.0),
    roughness=0.5,
    metallic=0.0,
    normal_strength=0.45,
    subsurf=0.0,
    coat=0.0,
    coat_rough=0.35,
    sheen=0.0,
    sheen_rough=0.65,
    specular=0.45,
    double_sided=False,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = base_color
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if subsurf > 0.0 and "Subsurface Weight" in bsdf.inputs:
        bsdf.inputs["Subsurface Weight"].default_value = subsurf
        if "Subsurface Scale" in bsdf.inputs:
            bsdf.inputs["Subsurface Scale"].default_value = 0.008
    if coat > 0.0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = coat_rough
    if sheen > 0.0 and "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = sheen
        bsdf.inputs["Sheen Roughness"].default_value = sheen_rough

    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    if color_path and os.path.exists(color_path):
        img = bpy.data.images.load(color_path, check_existing=True)
        img.colorspace_settings.name = 'sRGB'
        img.pack()
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = img
        links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])

    if rough_path and os.path.exists(rough_path):
        img = bpy.data.images.load(rough_path, check_existing=True)
        img.colorspace_settings.name = 'Non-Color'
        img.pack()
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = img
        links.new(tex.outputs["Color"], bsdf.inputs["Roughness"])

    if normal_path and os.path.exists(normal_path):
        img = bpy.data.images.load(normal_path, check_existing=True)
        img.colorspace_settings.name = 'Non-Color'
        img.pack()
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = img
        nmap = nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = normal_strength
        links.new(tex.outputs["Color"], nmap.inputs["Color"])
        links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def create_loft_mesh(
    name,
    sections,
    mat,
    cap_bottom=True,
    cap_top=True,
    segs=36,
    subdiv=1,
    sculpt_fn=None,
    uv_v_mode="index",
    z_uv_min=0.0,
    z_uv_max=1.0,
):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    rings = []
    n_sec = len(sections)
    for z, cx, cy, rx, ry, back_bulge, front_bulge in sections:
        ring = []
        for i in range(segs):
            ang = math.pi * 0.5 + 2.0 * math.pi * i / segs
            ca, sa = math.cos(ang), math.sin(ang)
            x = cx + rx * ca
            y = cy + ry * sa
            if sa > 0:
                y += back_bulge * (sa ** 1.4)
            else:
                y -= front_bulge * ((-sa) ** 1.4)
            if sculpt_fn:
                x, y, z_mod = sculpt_fn(x, y, z, ca, sa)
            else:
                z_mod = z
            ring.append(bm.verts.new((x, y, z_mod)))
        rings.append(ring)

    def v_for(si):
        if uv_v_mode == "z":
            return clamp((sections[si][0] - z_uv_min) / max(1e-6, z_uv_max - z_uv_min), 0.0, 1.0)
        return si / max(1, n_sec - 1)

    for si in range(n_sec - 1):
        r0, r1 = rings[si], rings[si + 1]
        v0, v1 = v_for(si), v_for(si + 1)
        for i in range(segs):
            ni = (i + 1) % segs
            u0 = i / segs
            u1 = (i + 1) / segs
            f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)

    if cap_bottom:
        f = bm.faces.new(list(reversed(rings[0])))
        f.smooth = True
    if cap_top:
        f = bm.faces.new(rings[-1])
        f.smooth = True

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


def create_tube_along_points(name, pts_radii, mat, cap_start=True, cap_end=True, segs=18, subdiv=1):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    rings = []
    n_pts = len(pts_radii)
    for idx, (pt, rx, ry) in enumerate(pts_radii):
        p = Vector(pt)
        if idx == 0:
            tan = (Vector(pts_radii[1][0]) - p).normalized()
        elif idx == n_pts - 1:
            tan = (p - Vector(pts_radii[-2][0])).normalized()
        else:
            tan = (Vector(pts_radii[idx + 1][0]) - Vector(pts_radii[idx - 1][0])).normalized()

        ref = Vector((0, 1, 0)) if abs(tan.y) < 0.9 else Vector((1, 0, 0))
        u_vec = tan.cross(ref).normalized()
        v_vec = tan.cross(u_vec).normalized()

        ring = []
        for i in range(segs):
            ang = 2.0 * math.pi * i / segs
            pos = p + u_vec * (rx * math.cos(ang)) + v_vec * (ry * math.sin(ang))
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


def attach_armature(obj, arm_obj):
    obj.parent = arm_obj
    mod = obj.modifiers.new("Armature", 'ARMATURE')
    mod.object = arm_obj


def bind_to_armature(obj, arm_obj, weight_fn):
    assign_weights(obj, weight_fn)
    attach_armature(obj, arm_obj)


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


def build_human_armature(name, h_scale=1.0, extra_bones=None):
    """
    Creates the standard 28-bone SISHNA-WORLD human rig scaled cleanly by h_scale,
    plus any optional secondary-motion bones (e.g. Pony_L/R, Pallu).
    """
    s = h_scale
    bpy.ops.object.armature_add(enter_editmode=True, location=(0, 0, 0))
    arm_obj = bpy.context.active_object
    arm_obj.name = name
    arm = arm_obj.data
    arm.name = f"{name}Data"
    for b in list(arm.edit_bones):
        arm.edit_bones.remove(b)

    def add_bone(bname, head, tail, parent=None):
        b = arm.edit_bones.new(bname)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent:
            b.parent = arm.edit_bones[parent]
        return b

    add_bone("Hips", (0, 0, 0.92 * s), (0, 0, 1.03 * s))
    add_bone("Spine", (0, 0, 1.03 * s), (0, 0, 1.18 * s), "Hips")
    add_bone("Chest", (0, 0, 1.18 * s), (0, 0, 1.38 * s), "Spine")
    add_bone("Neck", (0, 0, 1.38 * s), (0, 0, 1.49 * s), "Chest")
    add_bone("Head", (0, 0, 1.49 * s), (0, 0, 1.72 * s), "Neck")
    add_bone("HairTop", (0, 0.01, 1.66 * s), (0, 0.02, 1.75 * s), "Head")
    add_bone("Eyelid_L", (0.032 * s, -0.072 * s, 1.612 * s), (0.032 * s, -0.088 * s, 1.612 * s), "Head")
    add_bone("Eyelid_R", (-0.032 * s, -0.072 * s, 1.612 * s), (-0.032 * s, -0.088 * s, 1.612 * s), "Head")

    for sx, side in ((1.0, "L"), (-1.0, "R")):
        add_bone(f"Shoulder_{side}", (sx * 0.05 * s, 0, 1.35 * s), (sx * 0.17 * s, 0, 1.36 * s), "Chest")
        add_bone(f"UpperArm_{side}", (sx * 0.17 * s, 0, 1.36 * s), (sx * 0.23 * s, 0.005 * s, 1.11 * s), f"Shoulder_{side}")
        add_bone(f"Forearm_{side}", (sx * 0.23 * s, 0.005 * s, 1.11 * s), (sx * 0.26 * s, 0, 0.87 * s), f"UpperArm_{side}")
        add_bone(f"Hand_{side}", (sx * 0.26 * s, 0, 0.87 * s), (sx * 0.265 * s, 0, 0.77 * s), f"Forearm_{side}")
        add_bone(f"Fingers_{side}", (sx * 0.265 * s, 0, 0.77 * s), (sx * 0.265 * s, 0, 0.70 * s), f"Hand_{side}")

        add_bone(f"Thigh_{side}", (sx * 0.090 * s, 0, 0.90 * s), (sx * 0.090 * s, -0.005 * s, 0.48 * s), "Hips")
        add_bone(f"Shin_{side}", (sx * 0.090 * s, -0.005 * s, 0.48 * s), (sx * 0.090 * s, 0.008 * s, 0.09 * s), f"Thigh_{side}")
        add_bone(f"Foot_{side}", (sx * 0.090 * s, 0.008 * s, 0.09 * s), (sx * 0.090 * s, -0.11 * s, 0.03 * s), f"Shin_{side}")

    if extra_bones:
        for bname, head, tail, parent in extra_bones:
            add_bone(bname, head, tail, parent)

    bpy.ops.object.mode_set(mode='OBJECT')
    return arm_obj


def add_facial_morph_targets(obj, eye_z, mouth_z, brow_z, scale=1.0):
    """Adds the 6 standard SISHNA-WORLD GLTF facial expression shape keys."""
    obj.shape_key_add(name="Basis", from_mix=False)
    for kname in ("expr_blink", "expr_smile", "expr_happy", "expr_surprised", "expr_talk_a", "expr_talk_o"):
        sk = obj.shape_key_add(name=kname, from_mix=False)
        for v_idx, v in enumerate(obj.data.vertices):
            co = v.co
            dx, dy, dz = 0.0, 0.0, 0.0
            if co.y < -0.03 * scale and co.z > (mouth_z - 0.06 * scale):
                if kname == "expr_blink":
                    for sx in (1.0, -1.0):
                        ex = (co.x - sx * 0.033 * scale) / (0.020 * scale)
                        ez = (co.z - (eye_z + 0.005 * scale)) / (0.009 * scale)
                        d2 = ex * ex + ez * ez
                        if d2 < 1.0:
                            dz -= ((1.0 - d2) ** 1.5) * 0.0075 * scale
                elif kname in ("expr_smile", "expr_happy"):
                    amp = 1.0 if kname == "expr_smile" else 1.45
                    for sx in (1.0, -1.0):
                        mx = (co.x - sx * 0.022 * scale) / (0.018 * scale)
                        mz = (co.z - mouth_z) / (0.015 * scale)
                        d2 = mx * mx + mz * mz
                        if d2 < 1.0:
                            w = (1.0 - d2) ** 1.6
                            dz += w * 0.0048 * amp * scale
                            dy += w * 0.0032 * amp * scale
                            dx += sx * w * 0.0022 * amp * scale
                        # Cheek lift
                        cx = (co.x - sx * 0.038 * scale) / (0.026 * scale)
                        cz = (co.z - (eye_z - 0.024 * scale)) / (0.020 * scale)
                        dc2 = cx * cx + cz * cz
                        if dc2 < 1.0:
                            dz += ((1.0 - dc2) ** 1.7) * 0.0022 * amp * scale
                            dy -= ((1.0 - dc2) ** 1.7) * 0.0018 * amp * scale
                elif kname == "expr_surprised":
                    for sx in (1.0, -1.0):
                        bx = (co.x - sx * 0.033 * scale) / (0.025 * scale)
                        bz = (co.z - brow_z) / (0.015 * scale)
                        d2 = bx * bx + bz * bz
                        if d2 < 1.0:
                            dz += ((1.0 - d2) ** 1.6) * 0.0065 * scale
                    mx = co.x / (0.020 * scale)
                    mz = (co.z - (mouth_z - 0.006 * scale)) / (0.013 * scale)
                    dm2 = mx * mx + mz * mz
                    if dm2 < 1.0:
                        dz -= ((1.0 - dm2) ** 1.5) * 0.0075 * scale
                elif kname == "expr_talk_a":
                    mx = co.x / (0.023 * scale)
                    mz = (co.z - (mouth_z - 0.007 * scale)) / (0.016 * scale)
                    dm2 = mx * mx + mz * mz
                    if dm2 < 1.0:
                        dz -= ((1.0 - dm2) ** 1.5) * 0.0082 * scale
                        dy += ((1.0 - dm2) ** 1.6) * 0.0025 * scale
                elif kname == "expr_talk_o":
                    mx = co.x / (0.018 * scale)
                    mz = (co.z - (mouth_z - 0.005 * scale)) / (0.015 * scale)
                    dm2 = mx * mx + mz * mz
                    if dm2 < 1.0:
                        dz -= ((1.0 - dm2) ** 1.5) * 0.0052 * scale
                        dy -= ((1.0 - dm2) ** 1.5) * 0.0038 * scale
                        dx -= co.x * ((1.0 - dm2) ** 1.5) * 0.14
            sk.data[v_idx].co = Vector((co.x + dx, co.y + dy, co.z + dz))


def make_scaled_weight_fns(h_scale=1.0):
    s = h_scale

    def torso_weights(co):
        z = co.z / s
        if z < 0.96:
            return {"Hips": 1.0}
        elif z < 1.09:
            t = smoothstep(0.96, 1.09, z)
            return {"Hips": 1.0 - t, "Spine": t}
        elif z < 1.24:
            t = smoothstep(1.09, 1.24, z)
            return {"Spine": 1.0 - t, "Chest": t}
        elif z < 1.395:
            return {"Chest": 1.0}
        elif z < 1.475:
            t = smoothstep(1.395, 1.475, z)
            return {"Chest": 1.0 - t, "Neck": t}
        elif z < 1.515:
            t = smoothstep(1.475, 1.515, z)
            return {"Neck": 1.0 - t, "Head": t}
        else:
            return {"Head": 1.0}

    def arm_weights(side):
        def _fn(co):
            x, z = abs(co.x) / s, co.z / s
            if z > 1.27 and x < 0.215:
                t = smoothstep(0.135, 0.215, x)
                sh = math.sin(t * math.pi) * 0.34
                chest_w = max(0.0, (1.0 - t) * (1.0 - sh * 0.5))
                arm_w = max(0.0, t * (1.0 - sh * 0.5))
                return {"Chest": chest_w, f"Shoulder_{side}": sh, f"UpperArm_{side}": arm_w}
            elif z > 1.155:
                return {f"UpperArm_{side}": 1.0}
            elif z > 1.045:
                t = smoothstep(1.155, 1.045, z)
                return {f"UpperArm_{side}": 1.0 - t, f"Forearm_{side}": t}
            elif z > 0.895:
                return {f"Forearm_{side}": 1.0}
            elif z > 0.820:
                t = smoothstep(0.895, 0.820, z)
                return {f"Forearm_{side}": 1.0 - t, f"Hand_{side}": t}
            elif z > 0.765:
                return {f"Hand_{side}": 1.0}
            else:
                t = smoothstep(0.765, 0.730, z)
                return {f"Hand_{side}": 1.0 - t, f"Fingers_{side}": t}
        return _fn

    def torso_leg_weights(co):
        x, z = co.x, co.z / s
        if z < 0.955:
            side = "L" if x >= 0 else "R"
            if z > 0.760:
                t = smoothstep(0.955, 0.760, z)
                return {"Hips": 1.0 - t, f"Thigh_{side}": t}
            elif z > 0.530:
                return {f"Thigh_{side}": 1.0}
            elif z > 0.420:
                t = smoothstep(0.530, 0.420, z)
                return {f"Thigh_{side}": 1.0 - t, f"Shin_{side}": t}
            elif z > 0.125:
                return {f"Shin_{side}": 1.0}
            elif z > 0.055:
                t = smoothstep(0.125, 0.055, z)
                return {f"Shin_{side}": 1.0 - t, f"Foot_{side}": t}
            else:
                return {f"Foot_{side}": 1.0}
        return torso_weights(co)

    return torso_weights, arm_weights, torso_leg_weights


def build_beautiful_head_sections(s, lower_sections, face_w=1.0, jaw_w=1.0):
    """
    Appends Sishna's exact 26-ring smooth anatomical head topology (z = 1.484*s .. 1.710*s,
    dz = 0.226*s) onto lower neck/chest sections so facial UV v in [0, 1] aligns 1:1 with
    Sishna's approved face proportions (eyes at v=0.5168 -> 1.6008*s, lips at v=0.2226 -> 1.5343*s).
    """
    # Exact Sishna head rings shifted by +0.038 (1.446 -> 1.484, 1.672 -> 1.710)
    sishna_head = [
        (1.484, 0.0, -0.005, 0.041, 0.053, 0.000, 0.002),
        (1.494, 0.0, -0.007, 0.042, 0.061, 0.000, 0.003),  # Chin
        (1.502, 0.0, -0.007, 0.045, 0.068, 0.000, 0.003),
        (1.510, 0.0, -0.006, 0.048, 0.073, 0.000, 0.003),
        (1.517, 0.0, -0.005, 0.051, 0.077, 0.000, 0.003),
        (1.523, 0.0, -0.005, 0.054, 0.080, 0.000, 0.004),
        (1.528, 0.0, -0.004, 0.057, 0.082, 0.000, 0.004),
        (1.534, 0.0, -0.004, 0.059, 0.084, 0.000, 0.004),  # Lips
        (1.542, 0.0, -0.003, 0.062, 0.086, 0.001, 0.004),
        (1.550, 0.0, -0.002, 0.065, 0.088, 0.002, 0.004),
        (1.558, 0.0, -0.002, 0.068, 0.090, 0.003, 0.004),
        (1.568, 0.0, -0.001, 0.071, 0.091, 0.004, 0.004),  # Cheekbones / nose tip
        (1.578, 0.0, -0.001, 0.072, 0.092, 0.005, 0.004),
        (1.588, 0.0,  0.000, 0.072, 0.092, 0.006, 0.003),
        (1.595, 0.0,  0.000, 0.072, 0.092, 0.006, 0.003),
        (1.601, 0.0,  0.000, 0.072, 0.092, 0.007, 0.003),  # Eyes (v = 0.5168)
        (1.607, 0.0,  0.000, 0.072, 0.092, 0.007, 0.003),
        (1.614, 0.0,  0.001, 0.072, 0.092, 0.008, 0.003),
        (1.623, 0.0,  0.002, 0.072, 0.092, 0.009, 0.002),  # Brow
        (1.635, 0.0,  0.003, 0.072, 0.092, 0.010, 0.002),
        (1.649, 0.0,  0.004, 0.071, 0.091, 0.011, 0.001),
        (1.665, 0.0,  0.006, 0.068, 0.087, 0.010, 0.000),
        (1.682, 0.0,  0.007, 0.059, 0.076, 0.008, 0.000),
        (1.696, 0.0,  0.008, 0.044, 0.056, 0.004, 0.000),
        (1.706, 0.0,  0.008, 0.025, 0.032, 0.002, 0.000),
        (1.710, 0.0,  0.008, 0.009, 0.012, 0.000, 0.000),
    ]
    out = list(lower_sections)
    for z0, cx0, cy0, rx0, ry0, bb0, fb0 in sishna_head:
        # Blend jaw_w in lower face (1.49..1.56), face_w across full head
        t_jaw = 1.0 - smoothstep(1.500, 1.568, z0)
        w_mult = face_w * (1.0 + (jaw_w - 1.0) * t_jaw)
        out.append((z0 * s, cx0 * s, cy0 * s, rx0 * w_mult * s, ry0 * face_w * s, bb0 * s, fb0 * s))
    return out


def sculpt_face_features(x, y, z, ca, sa, s=1.0, feminine=False, style=None):
    """
    Sishna-grade anatomical South Indian facial sculpting scaled cleanly by s.
    Aligned 1:1 to build_beautiful_head_sections (eyes=1.6008*s, lips=1.5343*s, chin=1.5000*s).
    """
    if style is None:
        style = "mother" if feminine else "father"

    eye_z = 1.6008 * s
    brow_z = 1.6224 * s
    nose_tip_z = 1.5628 * s
    mouth_z = 1.5343 * s
    chin_z = 1.5040 * s

    if sa < -0.12:
        for sx in (1.0, -1.0):
            ex = x - sx * 0.0320 * s
            ez = (z - eye_z) - sx * ex * (0.09 if style != "father" else 0.04)

            # Soft, luminous eye contour (gentle anatomical depth, zero sunken/ugly shadows!)
            ds2 = (ex / (0.0215 * s)) ** 2 + (ez / (0.0150 * s)) ** 2
            if ds2 < 1.0:
                y += ((1.0 - ds2) ** 1.8) * (0.0028 if style == "teen" else 0.0032) * s

            # Gentle eyeball fullness
            de2 = (ex / (0.0135 * s)) ** 2 + (ez / (0.0076 * s)) ** 2
            if de2 < 1.0:
                y -= ((1.0 - de2) ** 1.5) * 0.0024 * s

            # Soft upper & lower eyelid cushions
            du2 = (ex / (0.0190 * s)) ** 2 + ((ez - 0.0085 * s) / (0.0056 * s)) ** 2
            if du2 < 1.0:
                y -= ((1.0 - du2) ** 1.8) * 0.0014 * s
            dl2 = (ex / (0.0180 * s)) ** 2 + ((ez + 0.0082 * s) / (0.0052 * s)) ** 2
            if dl2 < 1.0:
                y -= ((1.0 - dl2) ** 1.8) * 0.0008 * s

            # Brow ridge (delicate for teen/mother, natural structured for father)
            db2 = ((x - sx * 0.033 * s) / (0.027 * s)) ** 2 + ((z - brow_z) / (0.012 * s)) ** 2
            if db2 < 1.0:
                brow_d = 0.0012 if style == "teen" else (0.0015 if style == "mother" else 0.0024)
                y -= ((1.0 - db2) ** 2.0) * brow_d * s

        # Subtle nasion dip between eyes
        dna2 = (x / (0.010 * s)) ** 2 + ((z - eye_z) / (0.009 * s)) ** 2
        if dna2 < 1.0:
            y += ((1.0 - dna2) ** 2.0) * 0.0012 * s

        # Delicate anatomical nose bridge & soft rounded tip
        if 1.553 * s < z < 1.603 * s and abs(x) < 0.021 * s:
            t_n = clamp((1.601 * s - z) / (0.039 * s), 0.0, 1.0)
            w_n = (0.0063 if style == "teen" else (0.0066 if style == "mother" else 0.0074)) * s + 0.0032 * s * t_n
            gx = math.exp(-((x / w_n) ** 2) * 1.55)
            if z >= nose_tip_z:
                gz = (t_n ** 0.92) * (math.sin(min(1.0, t_n) * math.pi * 0.5) ** 0.35)
            else:
                gz = math.exp(-(((nose_tip_z - z) / (0.0056 * s)) ** 2))
            nose_h = 0.0106 if style == "teen" else (0.0114 if style == "mother" else 0.0132)
            y -= gx * gz * nose_h * s

        # Soft rounded nose tip & alae (nostril wings)
        dnt2 = (x / (0.0086 * s)) ** 2 + ((z - nose_tip_z) / (0.0070 * s)) ** 2
        if dnt2 < 1.0:
            y -= ((1.0 - dnt2) ** 1.8) * 0.0036 * s
        for sx in (1.0, -1.0):
            da2 = ((x - sx * 0.0088 * s) / (0.0068 * s)) ** 2 + ((z - (nose_tip_z - 0.0050 * s)) / (0.0052 * s)) ** 2
            if da2 < 1.0:
                y -= ((1.0 - da2) ** 1.8) * 0.0023 * s

        # Soft mouth barrel & plush cupid's-bow lips
        dm2 = (x / (0.031 * s)) ** 2 + ((z - mouth_z) / (0.019 * s)) ** 2
        if dm2 < 1.0:
            y -= ((1.0 - dm2) ** 2.0) * 0.0020 * s

        if abs(x) < 0.024 * s:
            cupid = 0.0011 * s * math.exp(-(((abs(x) - 0.0050 * s) / (0.0044 * s)) ** 2)) - 0.0007 * s * math.exp(-((x / (0.0035 * s)) ** 2))
            corner_curve = 0.0012 * s * ((x / (0.022 * s)) ** 2)
            z_ul = mouth_z + 0.0047 * s + cupid + corner_curve
            dul2 = (x / (0.0205 * s)) ** 2 + ((z - z_ul) / (0.0048 * s)) ** 2
            if dul2 < 1.0:
                y -= ((1.0 - dul2) ** 1.6) * 0.0028 * s

            z_mc = mouth_z + corner_curve
            dmc2 = (x / (0.0195 * s)) ** 2 + ((z - z_mc) / (0.0026 * s)) ** 2
            if dmc2 < 1.0:
                y += ((1.0 - dmc2) ** 1.9) * 0.0008 * s

            z_ll = mouth_z - 0.0055 * s + corner_curve * 0.65
            dll2 = (x / (0.0188 * s)) ** 2 + ((z - z_ll) / (0.0058 * s)) ** 2
            if dll2 < 1.0:
                y -= ((1.0 - dll2) ** 1.6) * 0.0031 * s

        # Soft cheek apples & smooth rounded chin
        cheek_amt = 0.0040 if style == "teen" else (0.0036 if style == "mother" else 0.0030)
        for sx in (1.0, -1.0):
            dc2 = ((x - sx * 0.041 * s) / (0.032 * s)) ** 2 + ((z - 1.574 * s) / (0.026 * s)) ** 2
            if dc2 < 1.0:
                y -= ((1.0 - dc2) ** 1.9) * cheek_amt * s

        dch2 = (x / (0.021 * s)) ** 2 + ((z - chin_z) / (0.014 * s)) ** 2
        if dch2 < 1.0:
            chin_amt = 0.0025 if style == "teen" else (0.0028 if style == "mother" else 0.0036)
            y -= ((1.0 - dch2) ** 1.8) * chin_amt * s

    return (x, y, z)


def build_arms_and_hands(prefix, skin_mat, arm_obj, arm_weights_fn, s=1.0, slim=1.0):
    """Builds realistic sculpted arms, hands, and thumbs rigged to arm bones."""
    parts = []
    for sx, side in ((1.0, "L"), (-1.0, "R")):
        aw = arm_weights_fn(side)
        arm_pts = [
            ((sx * 0.140 * s, 0.002 * s, 1.365 * s), 0.056 * s * slim, 0.054 * s * slim),
            ((sx * 0.184 * s, 0.002 * s, 1.350 * s), 0.050 * s * slim, 0.049 * s * slim),
            ((sx * 0.214 * s, 0.004 * s, 1.240 * s), 0.043 * s * slim, 0.043 * s * slim),
            ((sx * 0.232 * s, 0.005 * s, 1.115 * s), 0.038 * s * slim, 0.038 * s * slim),
            ((sx * 0.248 * s, 0.003 * s, 0.990 * s), 0.033 * s * slim, 0.033 * s * slim),
            ((sx * 0.258 * s, 0.000 * s, 0.875 * s), 0.025 * s * slim, 0.023 * s * slim),
            ((sx * 0.262 * s, -0.002 * s, 0.820 * s), 0.028 * s * slim, 0.016 * s * slim),
            ((sx * 0.264 * s, -0.003 * s, 0.768 * s), 0.026 * s * slim, 0.014 * s * slim),
            ((sx * 0.264 * s, -0.004 * s, 0.715 * s), 0.018 * s * slim, 0.010 * s * slim),
        ]
        arm_o = create_tube_along_points(f"{prefix}_arm_{side}", arm_pts, skin_mat, segs=18, subdiv=1)
        assign_weights(arm_o, aw)
        parts.append(arm_o)

        # Thumb
        thumb_pts = [
            ((sx * 0.254 * s, -0.012 * s, 0.835 * s), 0.010 * s * slim, 0.009 * s * slim),
            ((sx * 0.244 * s, -0.026 * s, 0.798 * s), 0.008 * s * slim, 0.008 * s * slim),
            ((sx * 0.240 * s, -0.034 * s, 0.768 * s), 0.006 * s * slim, 0.006 * s * slim),
        ]
        th_o = create_tube_along_points(f"{prefix}_thumb_{side}", thumb_pts, skin_mat, segs=10, subdiv=1)
        assign_weights(th_o, aw)
        parts.append(th_o)

    joined = join_objects(parts, f"{prefix}_arms")
    attach_armature(joined, arm_obj)
    return joined


def build_ears(prefix, skin_mat, arm_obj, s=1.0):
    parts = []
    for sx, side in ((1.0, "L"), (-1.0, "R")):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=1.0, location=(sx * 0.075 * s, 0.008 * s, 1.598 * s))
        ear = bpy.context.active_object
        ear.scale = (0.011 * s, 0.019 * s, 0.028 * s)
        ear.rotation_euler = (0, 0, sx * math.radians(-12))
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        ear.data.materials.append(skin_mat)
        for p in ear.data.polygons:
            p.use_smooth = True
        parts.append(ear)
    joined = join_objects(parts, f"{prefix}_ears")
    bind_to_armature(joined, arm_obj, lambda _co: {"Head": 1.0})
    return joined


def build_sandals_and_feet(prefix, skin_mat, leather_mat, gold_mat, arm_obj, s=1.0, gold_bead=False):
    """Builds realistic bare feet in brown leather Kerala thong sandals grounded at z = 0."""
    parts = []
    for sx, side in ((1.0, "L"), (-1.0, "R")):
        cx = sx * 0.090 * s
        # Leather sandal sole (z = 0.0 .. 0.018*s)
        sole_sec = [
            (0.000, cx, -0.048 * s, 0.046 * s, 0.118 * s, 0.0, 0.0),
            (0.018 * s, cx, -0.048 * s, 0.047 * s, 0.119 * s, 0.0, 0.0),
        ]
        parts.append(create_loft_mesh(f"{prefix}_sole_{side}", sole_sec, leather_mat, segs=22, subdiv=1))

        # Foot resting cleanly on sandal sole
        foot_sec = [
            (0.017 * s, cx, -0.045 * s, 0.040 * s, 0.106 * s, 0.0, 0.0),
            (0.042 * s, cx, -0.032 * s, 0.038 * s, 0.092 * s, 0.0, 0.0),
            (0.068 * s, cx, 0.000, 0.034 * s, 0.052 * s, 0.0, 0.0),
            (0.110 * s, cx, 0.008 * s, 0.035 * s, 0.040 * s, 0.0, 0.0),
        ]
        parts.append(create_loft_mesh(f"{prefix}_foot_{side}", foot_sec, skin_mat, segs=20, subdiv=1))

        # V-shaped leather sandal straps
        for dir_x in (-1.0, 1.0):
            strap_pts = [
                ((cx, -0.106 * s, 0.044 * s), 0.007 * s, 0.004 * s),
                ((cx + dir_x * 0.028 * s, -0.066 * s, 0.052 * s), 0.008 * s, 0.004 * s),
                ((cx + dir_x * 0.043 * s, -0.025 * s, 0.020 * s), 0.007 * s, 0.004 * s),
            ]
            parts.append(create_tube_along_points(f"{prefix}_strap_{side}_{dir_x}", strap_pts, leather_mat, segs=8, subdiv=0))

        if gold_bead and gold_mat:
            bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.007 * s, location=(cx, -0.094 * s, 0.050 * s))
            bead = bpy.context.active_object
            bead.data.materials.append(gold_mat)
            parts.append(bead)

    joined = join_objects(parts, f"{prefix}_sandals")
    bind_to_armature(joined, arm_obj, lambda co: {("Foot_L" if co.x >= 0 else "Foot_R"): 1.0})
    return joined


def export_character_glb(arm_obj, ground_obj, out_path):
    min_z = min(v.co.z for v in ground_obj.data.vertices)
    if abs(min_z) > 1e-4:
        arm_obj.location.z -= min_z
        bpy.context.view_layer.update()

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
        export_image_quality=86,
    )
    print(f"Exported {out_path} ({os.path.getsize(out_path)} bytes)")
