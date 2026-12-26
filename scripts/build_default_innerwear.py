"""
Build Sishna's modest default innerwear set (assets/models/clothing/default_innerwear.glb).

Contains two independent, fully rigged SkinnedMesh objects bound to Sishna's 33-bone SishnaRig:
1. innerwear_camisole: Soft cream-blush fitted cotton-modal camisole top with delicate shoulder straps
   and subtle blush neckline/hem trim (covers bust and torso cleanly with zero skin clipping).
2. innerwear_shorts: Matching soft cream-blush modest fitted shorts with soft elastic waistband
   and clean mid-upper-thigh hem (covers pelvis and upper thighs cleanly with zero skin clipping).
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector
from PIL import Image

bpy.ops.wm.read_factory_settings(use_empty=True)

TMP_TEX = "/tmp/default_innerwear_tex"
OUT_GLB = "/workspace/assets/models/clothing/default_innerwear.glb"
os.makedirs(TMP_TEX, exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)


def value_noise_2d(h, w, scale_y, scale_x, seed=42):
    rng = np.random.default_rng(seed)
    gh = max(2, int(scale_y))
    gw = max(2, int(scale_x))
    grid = rng.random((gh, gw), dtype=np.float32)
    img = Image.fromarray((grid * 255).astype(np.uint8), mode="L").resize((w, h), Image.BICUBIC)
    return np.asarray(img, dtype=np.float32) / 255.0


def height_to_normal_png(height_arr, out_path, strength=0.85):
    gy, gx = np.gradient(height_arr)
    nx = -gx * strength
    ny = gy * strength
    nz = np.ones_like(height_arr)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    r = np.clip((nx / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    g = np.clip((ny / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    b = np.clip((nz / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    Image.fromarray(np.stack([r, g, b], axis=-1), mode="RGB").save(out_path)


def make_modal_knit_maps(key, rgb, seed=9101):
    W, H = 512, 512
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    knit = (np.sin(xx * 5.2) * 0.5 + 0.5) * 0.55 + (np.sin(yy * 4.6) * 0.5 + 0.5) * 0.45
    micro = value_noise_2d(H, W, 160, 160, seed=seed)
    soft = value_noise_2d(H, W, 24, 24, seed=seed + 1) - 0.5
    weave = np.clip(knit * 0.55 + micro * 0.45, 0.0, 1.0)

    r = rgb[0] + (weave - 0.5) * 6.0 + soft * 3.5
    g = rgb[1] + (weave - 0.5) * 6.0 + soft * 3.5
    b = rgb[2] + (weave - 0.5) * 6.0 + soft * 3.5
    albedo_path = os.path.join(TMP_TEX, f"{key}_albedo.png")
    normal_path = os.path.join(TMP_TEX, f"{key}_normal.png")
    rough_path = os.path.join(TMP_TEX, f"{key}_rough.png")

    Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), mode="RGB").save(albedo_path)
    height_to_normal_png(weave, normal_path, strength=0.75)
    rough = np.clip(0.80 + (0.5 - weave) * 0.06, 0.68, 0.92)
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(rough_path)
    return albedo_path, normal_path, rough_path


def make_mat(name, tex_paths, roughness=0.80, sheen=0.28, uv_scale=(2.4, 2.4)):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = roughness
    if "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = sheen
    if "Sheen Roughness" in bsdf.inputs:
        bsdf.inputs["Sheen Roughness"].default_value = 0.65
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (uv_scale[0], uv_scale[1], 1.0)
    nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])

    albedo_p, normal_p, rough_p = tex_paths

    t_alb = nt.nodes.new("ShaderNodeTexImage")
    t_alb.image = bpy.data.images.load(albedo_p)
    t_alb.image.pack()
    nt.links.new(mp.outputs["Vector"], t_alb.inputs["Vector"])
    nt.links.new(t_alb.outputs["Color"], bsdf.inputs["Base Color"])

    t_rgh = nt.nodes.new("ShaderNodeTexImage")
    t_rgh.image = bpy.data.images.load(rough_p)
    t_rgh.image.colorspace_settings.name = "Non-Color"
    t_rgh.image.pack()
    nt.links.new(mp.outputs["Vector"], t_rgh.inputs["Vector"])
    nt.links.new(t_rgh.outputs["Color"], bsdf.inputs["Roughness"])

    t_nrm = nt.nodes.new("ShaderNodeTexImage")
    t_nrm.image = bpy.data.images.load(normal_p)
    t_nrm.image.colorspace_settings.name = "Non-Color"
    t_nrm.image.pack()
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = 0.35
    nt.links.new(mp.outputs["Vector"], t_nrm.inputs["Vector"])
    nt.links.new(t_nrm.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


TEX_MAIN = make_modal_knit_maps("inner_blush_rose", (244, 194, 210), seed=9101)
TEX_TRIM = make_modal_knit_maps("inner_dusty_rose_trim", (198, 122, 148), seed=9105)

MAT_INNER_MAIN = make_mat("Mat_Innerwear_Main", TEX_MAIN, roughness=0.78, sheen=0.28, uv_scale=(2.4, 2.2))
MAT_INNER_TRIM = make_mat("Mat_Innerwear_Trim", TEX_TRIM, roughness=0.74, sheen=0.32, uv_scale=(3.0, 1.5))

# Exact 33-bone SishnaRig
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


def smoothstep(edge0, edge1, x):
    if edge0 > edge1:
        t = max(0.0, min(1.0, (edge0 - x) / max(1e-6, edge0 - edge1)))
    else:
        t = max(0.0, min(1.0, (x - edge0) / max(1e-6, edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def bust_offset(x, z, sa, amp=0.046):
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


def create_tube_along_points(name, points_radii, mat, segs=12, cap_start=True, cap_end=True, subdiv=1):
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


def pelvis_and_legs_weights(x, y, z):
    if z > 0.86:
        t = smoothstep(0.86, 0.96, z)
        return {
            "Hips": 0.35 + 0.65 * t,
            "Spine": 0.12 * smoothstep(0.94, 1.01, z),
            ("Thigh_L" if x >= 0 else "Thigh_R"): 0.65 * (1.0 - t),
        }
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


# ============================================================
# 1. MODEST FITTED CAMISOLE TOP (innerwear_camisole)
# ============================================================
def build_innerwear_camisole():
    parts = []
    cam_sec = [
        (0.945, 0.0, 0.001, 0.145, 0.095, 0.012, 0.008),
        (0.995, 0.0, 0.001, 0.138, 0.091, 0.009, 0.008),
        (1.065, 0.0, 0.0,   0.135, 0.089, 0.008, 0.008),
        (1.140, 0.0, 0.0,   0.145, 0.095, 0.008, 0.014),
        (1.208, 0.0, 0.0,   0.151, 0.097, 0.008, 0.014),
        (1.262, 0.0, 0.0,   0.141, 0.087, 0.006, 0.006),
    ]

    def sculpt_cam(x, y, z, ca, sa, ang, vn):
        y += bust_offset(x, z, sa, amp=0.044)
        if z > 1.210:
            t = smoothstep(1.210, 1.262, z)
            if sa < 0.0:
                center = max(0.0, 1.0 - abs(x) / 0.095)
                z -= 0.032 * center * t
            else:
                center_b = max(0.0, 1.0 - abs(x) / 0.105)
                z -= 0.026 * center_b * t
        return (x, y, z)

    body = create_loft_mesh("inner_cam_body", cam_sec, MAT_INNER_MAIN, segs=64, subdiv=1, sculpt_fn=sculpt_cam, solidify=0.0020)
    assign_weights(body, torso_weights)
    parts.append(body)

    # Soft blush hem band at waist
    hem_sec = [
        (0.938, 0.0, 0.001, 0.147, 0.097, 0.013, 0.008),
        (0.954, 0.0, 0.001, 0.145, 0.096, 0.012, 0.008),
    ]
    hem = create_loft_mesh("inner_cam_hem", hem_sec, MAT_INNER_TRIM, segs=56, subdiv=1, solidify=0.0022)
    assign_weights(hem, torso_weights)
    parts.append(hem)

    # Delicate camisole shoulder straps
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        spts = [
            ((sx * 0.084, -0.094, 1.244), 0.012, 0.0040),
            ((sx * 0.090, -0.062, 1.314), 0.0115, 0.0040),
            ((sx * 0.092,  0.002, 1.353), 0.0115, 0.0040),
            ((sx * 0.086,  0.062, 1.314), 0.0115, 0.0040),
            ((sx * 0.078,  0.086, 1.242), 0.012, 0.0040),
        ]
        strap = create_tube_along_points(f"inner_cam_strap_{tag}", spts, MAT_INNER_TRIM, segs=10, subdiv=1)
        assign_weights(strap, torso_weights)
        parts.append(strap)

    obj = join_objects(parts, "innerwear_camisole")
    attach_armature(obj)
    return obj


# ============================================================
# 2. MODEST FITTED SHORTS (innerwear_shorts)
# ============================================================
def build_innerwear_shorts():
    parts = []
    pelvis_sec = [
        (0.775, 0.0, 0.006, 0.171, 0.113, 0.030, 0.008),
        (0.840, 0.0, 0.004, 0.167, 0.111, 0.033, 0.008),
        (0.898, 0.0, 0.002, 0.150, 0.099, 0.020, 0.008),
        (0.942, 0.0, 0.0,   0.137, 0.091, 0.012, 0.006),
    ]
    pelvis = create_loft_mesh("inner_sh_pelvis", pelvis_sec, MAT_INNER_MAIN, segs=64, subdiv=1, solidify=0.0020)
    assign_weights(pelvis, pelvis_and_legs_weights)
    parts.append(pelvis)

    # Soft elastic waistband trim
    wb_sec = [
        (0.922, 0.0, 0.001, 0.143, 0.095, 0.015, 0.007),
        (0.946, 0.0, 0.0,   0.138, 0.092, 0.012, 0.006),
    ]
    wb = create_loft_mesh("inner_sh_wb", wb_sec, MAT_INNER_TRIM, segs=56, subdiv=1, solidify=0.0024)
    assign_weights(wb, pelvis_and_legs_weights)
    parts.append(wb)

    # Modest upper-thigh shorts legs (left & right)
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        leg_sec = [
            (0.718, sx * 0.091, 0.002, 0.087, 0.093, 0.010, 0.006),
            (0.765, sx * 0.090, 0.003, 0.087, 0.093, 0.012, 0.006),
            (0.832, sx * 0.088, 0.004, 0.086, 0.092, 0.014, 0.006),
        ]
        leg = create_loft_mesh(f"inner_sh_leg_{tag}", leg_sec, MAT_INNER_MAIN, segs=40, subdiv=1, solidify=0.0020)
        assign_weights(leg, pelvis_and_legs_weights)
        parts.append(leg)

        cuff_sec = [
            (0.714, sx * 0.091, 0.002, 0.088, 0.094, 0.010, 0.006),
            (0.728, sx * 0.091, 0.002, 0.088, 0.094, 0.010, 0.006),
        ]
        cuff = create_loft_mesh(f"inner_sh_cuff_{tag}", cuff_sec, MAT_INNER_TRIM, segs=36, subdiv=1, solidify=0.0022)
        assign_weights(cuff, pelvis_and_legs_weights)
        parts.append(cuff)

    obj = join_objects(parts, "innerwear_shorts")
    attach_armature(obj)
    return obj


build_innerwear_camisole()
build_innerwear_shorts()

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
print("Exported default innerwear to:", OUT_GLB)
