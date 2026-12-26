"""
Build SISHNA-WORLD's Reference-Faithful, Ultra-Realistic 56-Hairstyle 3D Library
& High-Detail Traditional Indian / Modern Hair Accessories.

Major Upgrades:
- Completely shingles every hairstyle's crown with 24-30 arched, directional, cupped
  alpha-mapped hair-card ribbons originating from the true centre/side parting with
  authentic salon root lift (+18..26mm) -> ZERO flat painted swimming-cap look!
- Explicit anatomical ear-pocket clearance in the inner scalp base so Sishna's ears
  and all 16 pairs of 3D earrings are 100% visible without clipping or burial.
- Lush front-shoulder & collarbone draping cascades on all open/wavy/curly/layered
  styles matching the 5-view reference turnaround sheets.
- Full, chunky 3-strand sculpted diagonal-chevron braids with root-to-tip UV.y [0..1]
  so braids bend smoothly in real-time GPU hair physics instead of pivoting like sticks.
- High-detail 3D Mullappoo jasmine garlands, Gajra, Red Roses, Gold Rakodi, graduated
  Jadai Billai with Kunjalam tassel, Netti Chutti, Maang Tikka, Hairbands, and Clips
  positioned cleanly outside the voluminous hair with zero clipping.

All meshes are built in Sishna's exact Head-bone local space (world_z - 1.44).
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector

OUT_DIR = "/workspace/assets/models/hair"
os.makedirs(OUT_DIR, exist_ok=True)

HEAD_Z0 = 1.44  # Exact Head bone world Z in sishna.glb


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, base_color, roughness=0.45, metallic=0.0, coat=0.0, sheen=0.20, double_sided=True):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if coat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if sheen > 0 and "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = sheen
    return mat


def create_pack_materials():
    return {
        # 3 specialized hair material slots upgraded at runtime to anisotropic micro-strand shaders
        "dense": make_mat("Mat_HairDense", (0.042, 0.034, 0.035), roughness=0.52, sheen=0.25, double_sided=True),
        "card": make_mat("Mat_HairCard", (0.045, 0.036, 0.037), roughness=0.48, sheen=0.28, double_sided=True),
        "wisp": make_mat("Mat_HairWisp", (0.048, 0.038, 0.039), roughness=0.46, sheen=0.30, double_sided=True),
        # Traditional Indian jewellery & floral materials
        "gold": make_mat("Mat_AccGold", (0.98, 0.80, 0.30), roughness=0.16, metallic=0.96, coat=0.26, double_sided=True),
        "antique": make_mat("Mat_AccAntiqueGold", (0.85, 0.65, 0.24), roughness=0.24, metallic=0.93, coat=0.16, double_sided=True),
        "jasmine": make_mat("Mat_AccJasmine", (0.99, 0.98, 0.92), roughness=0.44, sheen=0.52, double_sided=True),
        "stamen": make_mat("Mat_AccStamen", (0.96, 0.84, 0.42), roughness=0.46, double_sided=True),
        "leaf": make_mat("Mat_AccLeaf", (0.14, 0.44, 0.16), roughness=0.48, double_sided=True),
        "rose": make_mat("Mat_AccRose", (0.72, 0.05, 0.10), roughness=0.40, sheen=0.62, double_sided=True),
        "pearl": make_mat("Mat_AccPearl", (0.98, 0.96, 0.91), roughness=0.12, coat=0.86, double_sided=False),
        "ruby": make_mat("Mat_AccRuby", (0.82, 0.03, 0.14), roughness=0.06, metallic=0.12, coat=0.96, double_sided=False),
        "emerald": make_mat("Mat_AccEmerald", (0.04, 0.62, 0.26), roughness=0.07, metallic=0.12, coat=0.95, double_sided=False),
        "tie": make_mat("Mat_HairTie", (0.06, 0.05, 0.06), roughness=0.64, double_sided=False),
    }


# ============================================================
# ULTRA-FINE HAIR-CARD & SCULPTED GEOMETRY PRIMITIVES
# ============================================================
def create_loft(name, sections, mat, segs=32, cap_bottom=False, cap_top=True, sculpt_fn=None):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    z_min, z_max = sections[0][0], sections[-1][0]
    rings = []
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
                y -= front_b * ((-sa) ** 1.5)
            else:
                y += back_b * (sa ** 1.4)
            z_mod = z
            if sculpt_fn is not None:
                x, y, z_mod = sculpt_fn(x, y, z, ca, sa)
            ring.append(bm.verts.new((x, y, z_mod)))
        rings.append(ring)

    for si in range(len(sections) - 1):
        r0, r1 = rings[si], rings[si + 1]
        v0 = (sections[si][0] - z_min) / max(1e-5, z_max - z_min)
        v1 = (sections[si + 1][0] - z_min) / max(1e-5, z_max - z_min)
        for i in range(segs):
            ni = (i + 1) % segs
            f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (i / segs, v0)
            f.loops[1][uv_layer].uv = ((i + 1) / segs, v0)
            f.loops[2][uv_layer].uv = ((i + 1) / segs, v1)
            f.loops[3][uv_layer].uv = (i / segs, v1)
    if cap_bottom:
        bm.faces.new(list(reversed(rings[0]))).smooth = True
    if cap_top:
        bm.faces.new(rings[-1]).smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def create_hair_card(name, spine_pts, mat, across=5, cup=0.0055):
    """
    Single-surface curved alpha-mapped hair card.
    Blender UV.y runs 1.0 (scalp root) -> 0.0 (feathery tip) so after glTF V-flip
    Three.js receives uv.y = 0.0 at ROOT and uv.y = 1.0 at TIP.
    """
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    n_pts = len(spine_pts)
    rows = []
    for idx, (pt, hw, nhint) in enumerate(spine_pts):
        p = Vector(pt)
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
        t_len = idx / max(1, n_pts - 1)
        row = []
        for k in range(across):
            u = k / (across - 1)
            s = -1.0 + 2.0 * u
            arch = (1.0 - s * s) * cup * (1.0 - 0.30 * t_len)
            row.append(bm.verts.new(p + side * (s * hw) + out_n * arch))
        rows.append(row)

    for si in range(n_pts - 1):
        r0, r1 = rows[si], rows[si + 1]
        v0 = 1.0 - si / max(1, n_pts - 1)
        v1 = 1.0 - (si + 1) / max(1, n_pts - 1)
        for k in range(across - 1):
            u0 = k / (across - 1)
            u1 = (k + 1) / (across - 1)
            f = bm.faces.new((r0[k], r0[k + 1], r1[k + 1], r1[k]))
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


def create_tube(name, pts_radii, mat, segs=12, cap_start=True, cap_end=True, uv_v_scale=1.0, uv_v_range=None):
    """
    Create a smooth lofted tube along pts_radii.
    When uv_v_range=(v_start, v_end) is passed (e.g. (1.0, 0.0) for braids),
    Blender UV.y runs cleanly from v_start to v_end so glTF exports exact
    root-to-tip uv.y in [0.0, 1.0] for smooth GPU vertex bending!
    """
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    n_pts = len(pts_radii)
    rings = []
    for idx, (pt, rx, ry) in enumerate(pts_radii):
        p = Vector(pt)
        if idx == 0:
            tan = (Vector(pts_radii[1][0]) - p).normalized()
        elif idx == n_pts - 1:
            tan = (p - Vector(pts_radii[-2][0])).normalized()
        else:
            tan = (Vector(pts_radii[idx + 1][0]) - Vector(pts_radii[idx - 1][0])).normalized()
        ref = Vector((0, 1, 0)) if abs(tan.y) < 0.9 else Vector((1, 0, 0))
        side = tan.cross(ref).normalized()
        up = side.cross(tan).normalized()
        ring = []
        for i in range(segs):
            ang = 2.0 * math.pi * i / segs
            ring.append(bm.verts.new(p + side * (math.cos(ang) * rx) + up * (math.sin(ang) * ry)))
        rings.append(ring)

    for si in range(n_pts - 1):
        r0, r1 = rings[si], rings[si + 1]
        t0 = si / max(1, n_pts - 1)
        t1 = (si + 1) / max(1, n_pts - 1)
        if uv_v_range is not None:
            v0 = uv_v_range[0] + (uv_v_range[1] - uv_v_range[0]) * t0
            v1 = uv_v_range[0] + (uv_v_range[1] - uv_v_range[0]) * t1
        else:
            v0 = t0 * uv_v_scale
            v1 = t1 * uv_v_scale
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
    return obj


def add_sphere(loc, scale, mat, segs=10, rings=8):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=1.0, location=loc)
    o = bpy.context.active_object
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def add_torus(loc, rot, major_r, minor_r, mat, maj_seg=20, min_seg=8):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=maj_seg, minor_segments=min_seg,
        major_radius=major_r, minor_radius=minor_r,
        location=loc, rotation=rot
    )
    o = bpy.context.active_object
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def add_cone(loc, rot, r1, r2, depth, mat, verts=14):
    bpy.ops.mesh.primitive_cone_add(
        vertices=verts, radius1=r1, radius2=r2, depth=depth,
        location=loc, rotation=rot,
    )
    o = bpy.context.active_object
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def join_and_pivot(objs, name, pivot_world):
    """Join objects, bake world transforms, then shift vertices into local space of pivot_world."""
    for o in objs:
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    res = bpy.context.view_layer.objects.active
    res.name = name
    px, py, pz = pivot_world
    for v in res.data.vertices:
        v.co.x -= px
        v.co.y -= py
        v.co.z -= pz
    res.location = (px, py, pz - HEAD_Z0)
    res.data.update()
    return res


# ============================================================
# REUSABLE ULTRA-REALISTIC HAIR COMPONENT BUILDERS
# ============================================================
def make_scalp_crown(mats, part="center", volume=1.0, sleek=False, open_mantle=False, updo_pull=False):
    """
    Smooth, lush, rounded 3D salon hair crown:
    1. Contoured inner scalp base with explicit ear-pocket relief AND a natural tapered V-nape
       hairline at the back of the neck (zero straight horizontal cutoff!).
    2. 24 smooth 9-point dome-hugging arched hair-card ribbons shingling the entire crown
       from the exact parting (centre, side_l, side_r, or swept-back) with smooth rounded
       salon root lift (ZERO pointy ridges or stair-stepped edges!).
    """
    dm = mats["dense"]
    cm = mats["card"]
    wm = mats["wisp"]
    part_x = 0.0 if part == "center" else (0.024 if part == "side_l" else (-0.024 if part == "side_r" else 0.0))

    v_lift = 0.014 if sleek else (0.018 + 0.006 * max(0.0, volume - 0.95))
    side_vol = 0.007 if sleek else (0.011 + 0.005 * max(0.0, volume - 0.95))
    back_vol = 0.012 if sleek else (0.016 + 0.004 * max(0.0, volume - 0.95))

    def sculpt_fn(x, y, z, ca, sa):
        # 1. Smooth dome lift & gentle part valley
        top_w = max(0.0, min(1.0, (z - 1.580) / 0.092))
        if top_w > 0.0:
            z += (top_w ** 1.15) * v_lift
            if part != "none" and sa < 0.50:
                dx = (x - part_x) / 0.020
                if abs(dx) < 1.0:
                    z -= ((1.0 - dx * dx) ** 2.0) * (0.0038 if sleek else 0.0050) * top_w

        # 2. Explicit ear-pocket recess so ears & earrings stay 100% clear and visible!
        if abs(ca) > 0.62 and 1.500 <= z <= 1.576 and -0.020 <= y <= 0.032:
            ez = 1.0 - min(1.0, abs(z - 1.540) / 0.038)
            ey = 1.0 - min(1.0, abs(y - 0.005) / 0.026)
            ear_w = (ez * ey) ** 0.8 * min(1.0, (abs(ca) - 0.62) / 0.25)
            x *= (1.0 - 0.14 * ear_w)

        # 3. Natural tapered V-nape hairline at the back of the neck (no harsh horizontal cutoff!)
        if sa > 0.35 and z < 1.512:
            nape_w = min(1.0, (sa - 0.35) / 0.55)
            center_w = max(0.0, 1.0 - abs(ca) * 1.35)
            z -= nape_w * (0.012 + 0.018 * center_w) * ((1.512 - z) / 0.028)

        # 4. Clean natural arched hairline across forehead
        if sa < -0.05:
            front_w = min(1.0, (-sa - 0.05) / 0.60)
            y += front_w * (back_vol * 0.78)
            arch_t = min(1.0, (abs(x - part_x * 0.35) / 0.068) ** 1.45)
            z_arch = 1.630 - arch_t * 0.038
            if z < z_arch:
                below = min(1.0, (z_arch - z) / 0.022)
                y += front_w * (below ** 1.15) * 0.028
            elif z < z_arch + 0.026:
                bevel_t = 1.0 - (z - z_arch) / 0.026
                y += front_w * (bevel_t ** 1.5) * 0.0050
        return (x, y, z)

    sv = side_vol
    bv = back_vol
    crown_sec = [
        (1.484, 0.0, 0.022, 0.058 + sv * 0.25, 0.082 + bv * 0.38, 0.010, -0.034),
        (1.504, 0.0, 0.016, 0.066 + sv * 0.35, 0.088 + bv * 0.48, 0.012, -0.028),
        (1.536, 0.0, 0.012, 0.072 + sv * 0.45, 0.094 + bv * 0.62, 0.014, -0.022),
        (1.572, 0.0, 0.009, 0.076 + sv * 0.75, 0.096 + bv * 0.76, 0.015, -0.012),
        (1.596, 0.0, 0.008, 0.078 + sv * 0.90, 0.096 + bv * 0.86, 0.016, -0.005),
        (1.618, 0.0, 0.008, 0.076 + sv * 0.90, 0.093 + bv * 0.88, 0.015, -0.002),
        (1.638, 0.0, 0.009, 0.069 + sv * 0.78, 0.085 + bv * 0.78, 0.013,  0.000),
        (1.656, 0.0, 0.009, 0.056 + sv * 0.56, 0.069 + bv * 0.55, 0.009,  0.000),
        (1.670, 0.0, 0.009, 0.036 + sv * 0.30, 0.045 + bv * 0.30, 0.004,  0.000),
        (1.678, 0.0, 0.009, 0.012,             0.015,             0.000,  0.000),
    ]
    parts = [create_loft("crown_base", crown_sec, dm, segs=56, cap_bottom=False, cap_top=True, sculpt_fn=sculpt_fn)]

    if open_mantle:
        mantle_sec = [
            (1.375, 0.0, 0.070, 0.084 + sv * 0.45, 0.072 + bv * 0.38, 0.018, -0.050),
            (1.435, 0.0, 0.052, 0.082 + sv * 0.62, 0.080 + bv * 0.55, 0.018, -0.044),
            (1.490, 0.0, 0.034, 0.078 + sv * 0.68, 0.086 + bv * 0.68, 0.016, -0.036),
            (1.545, 0.0, 0.018, 0.075 + sv * 0.65, 0.092 + bv * 0.74, 0.014, -0.026),
            (1.592, 0.0, 0.009, 0.074 + sv * 0.70, 0.094 + bv * 0.76, 0.012, -0.018),
        ]
        def mantle_sculpt(x, y, z, ca, sa):
            if sa < -0.10:
                fw = min(1.0, (-sa - 0.10) / 0.50)
                y += fw * 0.056
                x *= (1.0 - fw * 0.14)
            return (x, y, z)
        parts.append(create_loft("crown_inner_mantle", mantle_sec, dm, segs=36, cap_bottom=False, cap_top=False, sculpt_fn=mantle_sculpt))

    # =========================================================================
    # SMOOTH DOME-HUGGING 9-POINT CROWN HAIR-CARD RIBBONS (ZERO FLOATING GAPS!)
    # =========================================================================
    # Ellipsoidal dome center & radii hugging crown_base tightly (+2..3mm)
    dome_cy = 0.009
    dome_cz = 1.586
    dome_rx = 0.079 + sv * 0.88
    dome_ry = 0.098 + bv * 0.86
    dome_rz = 0.091 + v_lift * 0.86

    if part == "none":
        # Smooth swept-back meridional ribbons hugging the rounded dome from hairline to crown/nape
        n_ribs = 15
        for i in range(n_ribs):
            u = -1.0 + 2.0 * i / (n_ribs - 1)
            az_base = u * math.radians(74)
            m = wm if (i % 4 == 0) else cm
            spine = []
            for s in range(9):
                t = s / 8.0
                phi = -0.78 + t * (1.82 if updo_pull else 2.06)
                az = az_base * (1.0 - (0.58 if updo_pull else 0.30) * (t ** 1.35))
                sp, cp = math.sin(phi), math.cos(phi)
                sa_r, ca_r = math.sin(az), math.cos(az)
                nx = sa_r * cp
                ny = sp * ca_r
                nz = cp * ca_r
                x = nx * dome_rx * (0.98 + 0.025 * math.sin(t * math.pi))
                y = dome_cy + ny * dome_ry * (0.94 + 0.08 * t)
                z = dome_cz + nz * dome_rz
                if z < 1.555 and abs(x) > 0.068:
                    x *= 0.94
                hw = 0.014 + 0.010 * math.sin(t * math.pi)
                nh = (nx, ny, max(0.12, nz))
                spine.append(((x, y, z), hw, nh))
            parts.append(create_hair_card(f"crown_sweep_{i}", spine, m, across=5, cup=0.0020))
    else:
        # Smooth parted dome ribbons: 10 overlapping smoothly-curved ribbons per side hugging the rounded skull!
        for sx in (1.0, -1.0):
            side_boost = 1.04 if (part == "side_l" and sx < 0) or (part == "side_r" and sx > 0) else 1.0
            n_side = 10
            for k in range(n_side):
                t_fb = k / (n_side - 1)  # 0 = front hairline, 1 = back crown
                # Start slightly behind the forehead hairline (-0.60) so ribbons never jut out over forehead
                y_frac_start = -0.60 + t_fb * 1.24  # -0.60 (front) -> +0.64 (back)
                m = wm if (k % 3 == 0) else cm
                spine = []
                for s in range(9):
                    t = s / 8.0
                    theta = 0.03 + t * (1.28 if updo_pull else 1.40)
                    y_frac = y_frac_start + (t ** 1.25) * (0.58 - 0.26 * t_fb)
                    y_frac = max(-0.74, min(0.95, y_frac))
                    st, ct = math.sin(theta), math.cos(theta)
                    # Gentle natural root lift beside part (never floating away from crown_base!)
                    lift_bump = math.sin(min(1.0, t * 2.0) * math.pi) * (0.0020 if sleek else 0.0036) * side_boost * (1.0 - 0.35 * t_fb)
                    r_xy = math.sqrt(max(0.08, 1.0 - y_frac * y_frac * 0.55))
                    x = part_x * (1.0 - t) + sx * st * dome_rx * side_boost * r_xy
                    y = dome_cy + y_frac * dome_ry * (0.88 + 0.14 * st)
                    z = dome_cz + ct * dome_rz * math.sqrt(max(0.18, 1.0 - y_frac * y_frac * 0.42)) + lift_bump
                    if z < 1.568 and y < 0.025 and abs(x) > 0.072:
                        y += (1.568 - z) * 0.50
                    hw = (0.013 if s == 0 else (0.022 if s < 7 else 0.015))
                    nh = (sx * st * 0.85, y_frac * 0.55, max(0.15, ct))
                    spine.append(((x, y, z), hw, nh))
                parts.append(create_hair_card(f"crown_part_{sx}_{k}", spine, m, across=5, cup=0.0020))

    # Soft feathered temple hairline wisps (flush against the rounded dome)
    for sx in (1.0, -1.0):
        for w_idx, (y_s, z_s, x_m, y_m, z_m, w_hw) in enumerate((
            (-0.064, 1.634 + v_lift * 0.25, 0.044, -0.066, 1.620 + v_lift * 0.14, 0.011),
            (-0.052, 1.644 + v_lift * 0.30, 0.064, -0.048, 1.604 + v_lift * 0.12, 0.013),
        )):
            spine_h = [
                ((part_x + sx * 0.004, y_s, z_s), w_hw * 0.45, (sx * 0.20, -0.60, 0.76)),
                ((sx * x_m, y_m, z_m), w_hw * 0.88, (sx * 0.58, -0.74, 0.32)),
                ((sx * (0.076 + sv * 0.35), -0.012, 1.572), w_hw * 0.80, (sx * 0.86, -0.40, 0.22)),
                ((sx * (0.072 + sv * 0.25),  0.020, 1.546), w_hw * 0.52, (sx * 0.88, 0.35, 0.12)),
            ]
            parts.append(create_hair_card(f"hairline_feather_{sx}_{w_idx}", spine_h, wm, across=5, cup=0.0016))

    return parts


def _smoothstep(edge0, edge1, x):
    t = max(0.0, min(1.0, (x - edge0) / max(1e-6, edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


# Exact anatomical head/face/cheek/jaw/neck cross-section table from sishna.glb
# Tuple: (z, cy, rx, ry_front, ry_back)
_HEAD_FACE_PROFILE = (
    (1.368,  0.002, 0.076, 0.052, 0.052),
    (1.408,  0.001, 0.043, 0.044, 0.044),
    (1.440, -0.002, 0.042, 0.049, 0.046),
    (1.462, -0.007, 0.043, 0.068, 0.061),  # chin
    (1.478, -0.006, 0.049, 0.078, 0.073),  # lower jaw
    (1.496, -0.004, 0.058, 0.088, 0.082),  # lips / mid jaw
    (1.516, -0.002, 0.066, 0.094, 0.088),  # lower cheek
    (1.534, -0.001, 0.072, 0.099, 0.094),  # cheek apples
    (1.552,  0.000, 0.073, 0.098, 0.096),  # cheekbone / eyes
    (1.584,  0.002, 0.073, 0.096, 0.100),  # brow / temple
    (1.610,  0.004, 0.072, 0.093, 0.102),  # forehead
    (1.626,  0.006, 0.069, 0.088, 0.097),  # upper forehead / hairline
    (1.644,  0.007, 0.060, 0.077, 0.084),  # upper crown
    (1.658,  0.008, 0.045, 0.057, 0.060),
    (1.672,  0.008, 0.012, 0.014, 0.014),
)


def _sample_head_profile(z):
    prof = _HEAD_FACE_PROFILE
    if z <= prof[0][0]:
        return prof[0][1:]
    if z >= prof[-1][0]:
        return prof[-1][1:]
    for i in range(len(prof) - 1):
        z0 = prof[i][0]
        z1 = prof[i + 1][0]
        if z0 <= z <= z1:
            t = (z - z0) / max(1e-6, z1 - z0)
            return (
                prof[i][1] + (prof[i + 1][1] - prof[i][1]) * t,
                prof[i][2] + (prof[i + 1][2] - prof[i][2]) * t,
                prof[i][3] + (prof[i + 1][3] - prof[i][3]) * t,
                prof[i][4] + (prof[i + 1][4] - prof[i][4]) * t,
            )
    return prof[-1][1:]


def push_outside_head_face(x, y, z, margin=0.009, face_extra=0.005):
    """
    Guarantee a world-space point (x, y, z) lies strictly outside Sishna's anatomical
    head, forehead, temples, cheeks, jawline, chin, and neck contour.
    """
    if z < 1.368 or z > 1.668:
        return (x, y, z)
    cy, rx, ry_f, ry_b = _sample_head_profile(z)
    dy = y - cy
    is_front = dy < 0.0
    # Extra clearance over cheeks/face (z in 1.45..1.62, front half) so no strand ever touches skin
    face_zone = _smoothstep(1.435, 1.475, z) * (1.0 - _smoothstep(1.615, 1.650, z)) if is_front else 0.0
    m_x = margin + face_extra * face_zone
    m_y = margin + face_extra * 0.75 * face_zone
    rx_m = rx + m_x
    ry_m = (ry_f if is_front else ry_b) + m_y

    nx = x / max(1e-5, rx_m)
    ny = dy / max(1e-5, ry_m)
    r2 = nx * nx + ny * ny
    if r2 < 1.0:
        r = math.sqrt(max(1e-8, r2))
        # On the front face/cheek zone, bias pushout laterally (±X) so hair frames the outer
        # cheek/jawline gracefully instead of floating straight in front of eyes or nose
        if is_front and abs(x) > 0.008 and z < 1.625:
            sx = 1.0 if x >= 0.0 else -1.0
            # Keep y at current depth (or slightly outside) and push x cleanly outside the ellipse
            y_ratio = min(0.96, abs(dy) / max(1e-5, ry_m))
            x_needed = rx_m * math.sqrt(max(0.0, 1.0 - y_ratio * y_ratio))
            x = sx * max(abs(x), x_needed)
        else:
            scale = 1.0 / r
            x = nx * scale * rx_m
            y = cy + ny * scale * ry_m
    return (x, y, z)


def enforce_mesh_head_clearance(objs, margin=0.008, face_extra=0.005, z_max=1.648):
    """Post-process every vertex in a list of Blender hair objects to guarantee zero face/cheek/head clipping."""
    for obj in objs:
        mesh = obj.data
        changed = False
        for v in mesh.vertices:
            vx, vy, vz = v.co.x, v.co.y, v.co.z
            if 1.368 <= vz <= z_max:
                px, py, pz = push_outside_head_face(vx, vy, vz, margin=margin, face_extra=face_extra)
                if abs(px - vx) > 1e-6 or abs(py - vy) > 1e-6:
                    v.co.x = px
                    v.co.y = py
                    v.co.z = pz
                    changed = True
        if changed:
            mesh.update()


def make_face_tendrils(mats, style="soft", side_bias=0.0):
    """
    Smooth 12-point curved face-framing tendrils & curtain bangs that originate cleanly
    outside the temple hairline and drape along the outer cheekbone & jawline contour
    with guaranteed anatomical skin clearance (ZERO cheek/face clipping!).
    """
    wm = mats["wisp"]
    cm = mats["card"]
    parts = []
    for sx in (1.0, -1.0):
        if style == "minimal":
            spine = [
                ((sx * 0.062, -0.056, 1.616), 0.007, (sx * 0.72, -0.62, 0.30)),
                ((sx * 0.079, -0.028, 1.590), 0.008, (sx * 0.88, -0.42, 0.18)),
                ((sx * 0.083, -0.006, 1.564), 0.007, (sx * 0.94, -0.22, 0.10)),
                ((sx * 0.081,  0.008, 1.542), 0.004, (sx * 0.95,  0.10, 0.05)),
            ]
            parts.append(create_hair_card(f"wisp_{sx}_0", spine, wm, across=4, cup=0.0014))
            continue

        if style == "curtain":
            specs = [
                (-0.032, 1.466, 0.013, cm, 0.005),
                (-0.024, 1.404, 0.013, cm, 0.007),
                (-0.018, 1.348, 0.011, wm, 0.008),
            ]
        elif style == "korean":
            specs = [
                (-0.034, 1.480, 0.012, wm, 0.005),
                (-0.026, 1.418, 0.012, cm, 0.007),
                (-0.018, 1.360, 0.011, wm, 0.007),
            ]
        elif style == "loose":
            specs = [
                (-0.024, 1.460, 0.010, wm, 0.004),
                (-0.016, 1.408, 0.009, wm, 0.005),
            ]
        elif style == "side_sweep":
            if sx < 0:
                specs = [
                    (-0.032, 1.436, 0.013, cm, 0.006),
                    (-0.024, 1.366, 0.012, cm, 0.008),
                ]
            else:
                specs = [
                    (-0.022, 1.470, 0.009, wm, 0.004),
                ]
        else:  # soft
            specs = [
                (-0.026, 1.428, 0.011, cm, 0.005),
                (-0.018, 1.360, 0.011, wm, 0.006),
            ]
        for k, (yf, z_end, w, m, flare_x) in enumerate(specs):
            # Outward-facing normal keeps card width tangent to outer cheek/jawline (never slicing inward!)
            nh = (sx * 0.88, -0.44, 0.14)
            n_seg = 12
            spine = []
            for s in range(n_seg):
                t = s / (n_seg - 1)
                z = 1.644 * (1.0 - t) + z_end * t
                arc = math.sin(t * math.pi * 0.86)
                # Sweep smoothly from outer temple hairline (x ~ 0.048) around outer cheekbone (x ~ 0.086)
                # and gently taper past the outer jawline (never crossing mid-cheek!)
                x_raw = sx * (0.048 + 0.036 * _smoothstep(0.0, 0.42, t) + flare_x * arc) + side_bias * ((1.0 - t) ** 1.4)
                y_raw = -0.062 * ((1.0 - t) ** 1.45) + (yf - 0.014 * (t ** 1.5)) * (t ** 0.72)
                px, py, pz = push_outside_head_face(x_raw, y_raw, z, margin=0.010, face_extra=0.006)
                hw = w * (0.40 + 0.60 * math.sin(min(1.0, t * 1.15) * math.pi * 0.85))
                if s == n_seg - 1:
                    hw = w * 0.30
                spine.append(((px, py, pz), hw, nh))
            parts.append(create_hair_card(f"wisp_{sx}_{k}", spine, m, across=5, cup=0.0020))
    return parts


def make_open_cascade(
    mats,
    length_z=1.00,
    wave_amp=0.014,
    wave_freq=1.6,
    n_locks=22,
    layers=False,
    spread=1.0,
    side_sweep=0.0,
    curl_spiral=0.0,
    tuck_ears=False,
    front_drape=True,
):
    """
    Smooth high-resolution 3-shell back cascade + silky, naturally layered 16-point
    front-shoulder draping cascades that hug the outer temple/jawline cleanly OUTSIDE
    the cheeks (ZERO face penetration) and drape smoothly over the collarbone & shoulders!
    """
    cm = mats["card"]
    wm = mats["wisp"]
    back_parts = []
    front_parts = []

    # Shell 1: Dense inner volume foundation cards (smooth root tuck + clear shoulder-blade drape)
    for i in range(12):
        frac = (i / 11.0) * 2.0 - 1.0
        ang = math.radians(frac * 74.0)
        ca, sa = math.sin(ang), math.cos(ang)
        z_end = length_z + 0.025 + (frac * frac) * 0.080
        nh = (ca * 0.80, max(0.36, sa), 0.10)
        z_steps = np.linspace(1.652, z_end, 14)
        spine = []
        for si, zs in enumerate(z_steps):
            t = si / 13.0
            zf = float(zs)
            root_tuck = 0.78 + 0.22 * _smoothstep(0.0, 0.22, t)
            sh_clear = _smoothstep(1.46, 1.30, zf) * 0.032
            x = (0.068 + 0.052 * (t ** 0.85)) * ca * spread * root_tuck + side_sweep * (t ** 1.35)
            y = 0.016 + (0.078 + 0.038 * t) * sa * root_tuck + 0.056 * (t ** 0.88) + sh_clear
            hw = 0.016 if si == 0 else (0.038 + 0.013 * math.sin(t * math.pi * 0.72))
            if si == 13:
                hw = 0.020
            spine.append(((x, y, zf), hw, nh))
        back_parts.append(create_hair_card(f"inner_card_{i}", spine, cm, across=5, cup=0.0046))

    # Shell 2: Primary sculpted 3D-cupped flowing locks (16 smooth points -> zero polygon kinks!)
    for i in range(n_locks):
        frac = (i / max(1, n_locks - 1)) * 2.0 - 1.0
        ang = math.radians(frac * 82.0)
        ca, sa = math.sin(ang), math.cos(ang)
        rx, ry = 0.079 * ca, 0.084 * sa
        phase = i * 1.37
        if layers:
            tier = i % 3
            layer_lift = 0.15 * (tier * 0.54) + (abs(frac) ** 1.35) * 0.14
        else:
            layer_lift = (frac * frac) * 0.095
        z_end = length_z + layer_lift + math.sin(i * 2.3) * 0.020
        n_seg = 16
        z_steps = np.linspace(1.656, z_end, n_seg)
        nh = (ca, max(0.28, sa), 0.12)
        spine = []
        for si, zs in enumerate(z_steps):
            t = si / (n_seg - 1)
            zf = float(zs)
            root_tuck = 0.76 + 0.24 * _smoothstep(0.0, 0.22, t)
            sh_clear = _smoothstep(1.46, 1.30, zf) * (0.036 + 0.018 * (1.0 - sa))
            w_lat = math.sin(t * math.pi * wave_freq + phase) * wave_amp * (t ** 1.05)
            w_dep = math.cos(t * math.pi * wave_freq + phase) * (wave_amp * 0.58) * (t ** 1.05)
            if curl_spiral > 0.0:
                w_lat += math.sin(t * math.pi * 4.4 + phase) * curl_spiral * (t ** 1.10)
                w_dep += math.cos(t * math.pi * 4.4 + phase) * curl_spiral * 0.70 * (t ** 1.10)
            flare = (0.86 + 0.48 * (t ** 0.84)) * spread
            x = rx * flare * root_tuck + w_lat + side_sweep * (t ** 1.35)
            y = 0.018 + ry * (0.86 + 0.36 * t) * root_tuck + 0.062 * (t ** 0.92) + sh_clear + w_dep
            hw = 0.013 if si == 0 else (0.031 + 0.012 * math.sin(t * math.pi * 0.72))
            if si == n_seg - 1:
                hw = 0.017
            spine.append(((x, y, zf), hw, nh))
        back_parts.append(create_hair_card(f"mid_card_{i}", spine, cm, across=5, cup=0.0052))

    # Shell 3: Outer airy silky wisps (14 smooth points)
    for i in range(14):
        frac = (i / 13.0) * 2.0 - 1.0
        ang = math.radians(frac * 80.0)
        ca, sa = math.sin(ang), math.cos(ang)
        phase = i * 1.9 + 0.7
        z_end = length_z + 0.040 + (i % 3) * 0.068
        z_steps = np.linspace(1.658, z_end, 14)
        nh = (ca, max(0.30, sa), 0.14)
        spine = []
        for si, zs in enumerate(z_steps):
            t = si / 13.0
            zf = float(zs)
            root_tuck = 0.76 + 0.24 * _smoothstep(0.0, 0.22, t)
            sh_clear = _smoothstep(1.46, 1.30, zf) * (0.040 + 0.018 * (1.0 - sa))
            w_lat = math.sin(t * math.pi * (wave_freq + 0.35) + phase) * (wave_amp + 0.007) * (t ** 1.05)
            w_dep = math.cos(t * math.pi * (wave_freq + 0.35) + phase) * (wave_amp * 0.55 + 0.004) * (t ** 1.05)
            flare = (0.88 + 0.54 * (t ** 0.85)) * spread
            x = 0.083 * ca * flare * root_tuck + w_lat + side_sweep * (t ** 1.35)
            y = 0.020 + 0.086 * sa * (0.86 + 0.38 * t) * root_tuck + 0.068 * (t ** 0.92) + sh_clear + w_dep
            hw = 0.011 if si == 0 else (0.024 + 0.010 * math.sin(t * math.pi * 0.8))
            spine.append(((x, y, zf), hw, nh))
        back_parts.append(create_hair_card(f"outer_wisp_{i}", spine, wm, across=5, cup=0.0042))

    # Smooth 16-point Front-Shoulder & Side-Framing Draping Cascades:
    # Starts seamlessly on the outer crown dome (NEVER inside skull!), sweeps gracefully
    # outside the temple & cheekbone, and drapes straight & silky down over collarbone/shoulders
    # with natural multi-depth layering (ZERO thick bunched tubes or face clipping!).
    if front_drape:
        for sx in (1.0, -1.0):
            count = 8 if (side_sweep == 0.0 or sx * side_sweep > 0) else 6
            for j in range(count):
                t_j = j / max(1, count - 1)  # 0 = front-most face-framing lock, 1 = outer side lock blending to back
                # Root anchored cleanly on outer upper crown dome
                z_start = 1.652 - t_j * 0.008
                x_root = sx * (0.044 + t_j * 0.024)
                y_root = -0.054 + t_j * 0.048

                # Side-head / cheek-clearing depth: front locks frame outer cheek, rear locks sit behind ear
                y_side = (0.020 if tuck_ears else -0.012) + t_j * 0.042
                # Natural layered depth over collarbone/bust/shoulder (spread across Y so no thick pipe!)
                y_chest = (-0.092 if not tuck_ears else -0.068) + t_j * 0.056

                ze = max(length_z + 0.045, 1.04 + (j % 3) * 0.028 + t_j * 0.030)
                phase = j * 1.45 + (0.6 if sx < 0 else 0.0)
                # Smoothly rotate normal from forward-outer (front locks) to side-outer (rear locks)
                nh = (sx * (0.82 + 0.14 * t_j), -0.54 + 0.62 * t_j, 0.16)
                m = wm if (j % 3 == 2 or j == count - 1) else cm
                n_seg = 16
                spine = []
                for si in range(n_seg):
                    t = si / (n_seg - 1)
                    z = z_start * (1.0 - t) + ze * t
                    # Smooth outward wrap over temple/cheekbone, then natural vertical hang over collarbone/shoulder
                    temple_wrap = _smoothstep(0.0, 0.24, t)
                    shoulder_settle = _smoothstep(0.30, 0.72, t) * (0.014 + t_j * 0.018)
                    wave_x = math.sin(t * math.pi * max(1.2, wave_freq) + phase) * (wave_amp * 0.70 + 0.0022) * (t ** 1.30)
                    wave_y = math.cos(t * math.pi * max(1.2, wave_freq) + phase) * (wave_amp * 0.35 + 0.0015) * (t ** 1.30)

                    x_raw = sx * (x_root * sx + (0.042 - t_j * 0.008) * temple_wrap + shoulder_settle) * (0.97 + 0.03 * spread) + wave_x
                    if t < 0.26:
                        u_e = _smoothstep(0.0, 0.26, t)
                        y_raw = y_root * (1.0 - u_e) + y_side * u_e
                    else:
                        u_c = _smoothstep(0.26, 0.66, t)
                        y_raw = y_side * (1.0 - u_c) + y_chest * u_c + wave_y

                    px, py, pz = push_outside_head_face(x_raw, y_raw, z, margin=0.010, face_extra=0.005)
                    # Silky, refined ribbon width & soft cup (eliminates thick plastic hose silhouette!)
                    hw = 0.009 if si == 0 else (0.021 + 0.004 * t_j) * (0.78 + 0.22 * math.sin(t * math.pi * 0.82))
                    if si == n_seg - 1:
                        hw = 0.012
                    spine.append(((px, py, pz), hw, nh))
                front_parts.append(create_hair_card(f"sh_card_{sx}_{j}", spine, m, across=5, cup=0.0028))
    return back_parts, front_parts


def make_ponytail_tail(mats, root_pt, length=0.46, wave_amp=0.018, volume=1.0, side_x=0.0, arch_lift=0.056):
    """Voluminous hair-wrapped ponytail cuff + 26 arched, bouncy layered hair cards."""
    dm = mats["dense"]
    cm = mats["card"]
    wm = mats["wisp"]
    tm = mats["tie"]
    rx0, ry0, rz0 = root_pt
    parts = [
        add_torus((rx0, ry0, rz0), (math.radians(74), 0, math.radians(-side_x * 40)), 0.025 * volume, 0.0095, dm, 20, 8),
        add_torus((rx0, ry0 - 0.004, rz0), (math.radians(74), 0, math.radians(-side_x * 40)), 0.024 * volume, 0.0048, tm, 16, 6),
    ]
    n_cards = 26
    for i in range(n_cards):
        ang = 2.0 * math.pi * i / n_cards
        ca, sa = math.cos(ang), math.sin(ang)
        is_outer = (i % 3 == 0)
        m = wm if is_outer else cm
        phase = i * 1.15
        len_var = length * (0.86 + 0.20 * ((i * 7) % 5) / 4.0)
        n_seg = 14
        spine = []
        for si in range(n_seg):
            t = si / (n_seg - 1)
            arch_y = math.sin(t * math.pi * 0.62) * (0.058 + 0.028 * volume)
            spread_r = (0.016 + (0.044 if is_outer else 0.035) * math.sin(t * math.pi * 0.78)) * volume
            w_x = math.sin(t * math.pi * 2.5 + phase) * wave_amp * t
            w_y = math.cos(t * math.pi * 2.5 + phase) * wave_amp * 0.65 * t
            fwd_shift = -abs(side_x) * (t ** 1.15) * 0.16
            x = rx0 + side_x * (t ** 1.05) * 0.16 + ca * spread_r + w_x
            y = ry0 + arch_y + sa * spread_r * 0.82 + t * 0.046 + fwd_shift + w_y
            z = rz0 + math.sin(t * math.pi * 0.36) * arch_lift - t * len_var
            hw = (0.021 + 0.014 * volume * math.sin(t * math.pi * 0.78)) * (0.85 if is_outer else 1.0)
            if si == n_seg - 1:
                hw = 0.013
            nh = (ca * 0.72, max(0.28, sa * 0.62 + 0.48), 0.18)
            spine.append(((x, y, z), hw, nh))
        parts.append(create_hair_card(f"pt_card_{i}", spine, m, across=5, cup=0.0058))
    return parts


def make_braid_strand(mats, start_pt, end_pt, radius=0.035, n_links=22, side_curve=0.0, taper=0.42, include_tassel=True):
    """
    Tightly woven, continuous glossy 3-strand interlocking diagonal-chevron braid:
    - Proper root-to-tip UV.y (1.0 -> 0.0 in Blender => 0.0 -> 1.0 in Three.js)
    - Tightly overlapping sculpted 7-point rounded chevron plaits (no beady gaps!)
    - Gleaming gold-trimmed hair tie + lush feathery multi-card brush tassel.
    """
    dm = mats["dense"]
    cm = mats["card"]
    wm = mats["wisp"]
    tm = mats["tie"]
    gm = mats["gold"]
    parts = []
    p0 = Vector(start_pt)
    p1 = Vector(end_pt)
    n_links = max(n_links, 22)

    drapes_forward = (p0.y > 0.0 and p1.y < 0.0)

    def braid_pt(t):
        p = p0.lerp(p1, t)
        if drapes_forward:
            # Arc cleanly outward and forward OVER the collarbone/shoulder instead of slicing through the deltoid!
            side_dir = -1.0 if p1.x < 0.0 else 1.0
            sh_arch = math.sin(min(1.0, t * 1.45) * math.pi)
            p.x += side_dir * 0.026 * sh_arch + math.sin(t * math.pi) * side_curve
            # Sweep forward earlier (by z ~ 1.35) so braid clears the front of the shoulder & chest
            u_fwd = _smoothstep(0.08, 0.52, t)
            p.y = p0.y * (1.0 - u_fwd) + (p1.y - 0.024) * u_fwd
        else:
            p.x += math.sin(t * math.pi) * side_curve
            # Clear back/shoulder blades gently
            p.y += math.sin(t * math.pi * 0.85) * 0.022
        return p

    core_pts = []
    for k in range(n_links + 1):
        t = k / n_links
        p = braid_pt(t)
        r = radius * (1.0 - taper * (t ** 1.05))
        core_pts.append(((p.x, p.y, p.z), r * 0.74, r * 0.62))
    parts.append(create_tube("braid_core", core_pts, dm, segs=12, uv_v_range=(1.0, 0.0)))

    # Tightly overlapping smooth 7-point diagonal chevron plaits
    for k in range(n_links):
        t0 = max(0.0, (k - 0.15) / n_links)
        t1 = min(1.0, (k + 1.65) / n_links)
        side_sign = 1.0 if (k % 2 == 0) else -1.0
        plait_pts = []
        for s in range(7):
            u = s / 6.0
            ts = t0 + (t1 - t0) * u
            p = braid_pt(ts)
            r = radius * (1.0 - taper * (ts ** 1.05))
            # Smooth diagonal S-weave from outer shoulder of braid cleanly across center crease
            lat = side_sign * r * (0.20 + 0.56 * math.sin(u * math.pi) - 0.36 * u)
            dep = r * (0.14 + 0.44 * math.sin(u * math.pi))
            thick = r * (0.34 + 0.30 * math.sin(u * math.pi))
            plait_pts.append(((p.x + lat, p.y + dep, p.z), thick, thick * 0.78))
        parts.append(create_tube(
            f"plait_{k}", plait_pts, dm, segs=10, cap_start=True, cap_end=True,
            uv_v_range=(1.0 - t0, 1.0 - t1)
        ))

    for k in range(0, n_links, 4):
        t = (k + 0.5) / n_links
        p = braid_pt(t)
        r = radius * (1.0 - taper * (t ** 1.05))
        sx = 1.0 if (k % 2 == 0) else -1.0
        spine = [
            ((p.x + sx * r * 0.62, p.y + r * 0.22, p.z + 0.012), 0.008, (sx * 0.7, 0.7, 0.0)),
            ((p.x + sx * r * 1.10, p.y + r * 0.40, p.z - 0.025), 0.010, (sx * 0.7, 0.7, 0.0)),
            ((p.x + sx * r * 0.92, p.y + r * 0.46, p.z - 0.062), 0.006, (sx * 0.6, 0.8, 0.0)),
        ]
        parts.append(create_hair_card(f"braid_wisp_{k}", spine, wm, across=3, cup=0.0022))

    if include_tassel:
        r_end = radius * (1.0 - taper)
        parts.append(add_torus((p1.x, p1.y, p1.z + 0.010), (math.radians(90), 0, 0), r_end * 0.92, 0.0050, tm, 14, 6))
        parts.append(add_torus((p1.x, p1.y, p1.z + 0.005), (math.radians(90), 0, 0), r_end * 0.90, 0.0024, gm, 14, 6))
        for j in range(14):
            ang = 2.0 * math.pi * j / 14.0
            ca, sa = math.cos(ang), math.sin(ang)
            m = wm if (j % 2 == 0) else cm
            spine = [
                ((p1.x + ca * r_end * 0.35, p1.y + sa * r_end * 0.35, p1.z + 0.008), 0.014, (ca, sa, 0.1)),
                ((p1.x + ca * r_end * 1.25, p1.y + sa * r_end * 1.05 + 0.005, p1.z - 0.042), 0.019, (ca, sa, 0.05)),
                ((p1.x + ca * r_end * 0.85, p1.y + sa * r_end * 0.82 + 0.008, p1.z - 0.108), 0.015, (ca, sa, 0.0)),
            ]
            parts.append(create_hair_card(f"tassel_card_{j}", spine, m, across=4, cup=0.0035))
    return parts


def make_sculpted_bun(mats, center_pt, radius=0.068, style="sleek"):
    """
    Lush, plump spiral-coiled chignon bun wrapped in sculpted hair coils + layered hair-card ribbons.
    """
    dm = mats["dense"]
    cm = mats["card"]
    wm = mats["wisp"]
    cx, cy, cz = center_pt
    parts = []

    # Full donut-chignon core
    parts.append(add_torus((cx, cy, cz), (math.radians(90), 0, 0), radius * 0.56, radius * 0.46, dm, 26, 12))
    parts.append(add_sphere((cx, cy - radius * 0.06, cz), (radius * 0.84, radius * 0.66, radius * 0.82), dm, 18, 12))

    # Helical twisted hair-coil strands wrapping the chignon
    n_wraps = 3 if style in ("braided", "messy", "romantic") else 2
    pts_per_wrap = 28
    for w_idx in range(n_wraps):
        coil_pts = []
        r_base = radius * (0.86 - w_idx * 0.22)
        y_off = (w_idx - 0.5) * radius * 0.28
        for k in range(pts_per_wrap):
            t = k / (pts_per_wrap - 1)
            ang = t * math.tau * 1.15 + w_idx * 1.8
            wobble = (math.sin(ang * 5.0) * 0.005) if style in ("messy", "romantic", "braided") else 0.0
            r_cur = r_base + wobble
            x = cx + math.cos(ang) * r_cur
            z = cz + math.sin(ang) * r_cur * 0.94
            y = cy + y_off + math.sin(ang * 2.0 + w_idx) * 0.007
            thick = radius * (0.28 if style == "sleek" else 0.32) * (0.75 + 0.25 * math.sin(t * math.pi))
            coil_pts.append(((x, y, z), thick, thick * 0.80))
        parts.append(create_tube(f"bun_coil_{w_idx}", coil_pts, dm, segs=8, uv_v_scale=3.0))

    # Layered overlapping silky hair-card ribbons hugging the bun surface (gives real combed sheen!)
    n_cards = 10 if style in ("messy", "romantic") else 7
    for k in range(n_cards):
        a = 2.0 * math.pi * k / n_cards + 0.25
        out_r = radius * (1.16 if style in ("messy", "romantic") else 1.04)
        m = wm if (k % 2 == 0) else cm
        spine = [
            ((cx + math.cos(a) * radius * 0.68, cy - 0.008, cz + math.sin(a) * radius * 0.64), 0.016, (math.cos(a), 0.6, math.sin(a))),
            ((cx + math.cos(a + 0.38) * out_r, cy + 0.020, cz + math.sin(a + 0.38) * out_r - 0.006), 0.018, (math.cos(a), 0.78, math.sin(a))),
            ((cx + math.cos(a + 0.76) * radius * 0.96, cy + 0.024, cz + math.sin(a + 0.76) * radius * 0.88 - (0.030 if style in ("messy", "romantic") else 0.012)), 0.012, (math.cos(a), 0.82, 0.0)),
        ]
        parts.append(create_hair_card(f"bun_wisp_{k}", spine, m, across=4, cup=0.004))
    return parts


def make_crown_braid_halo(mats, z_center=1.624, radius_x=0.098, radius_y=0.106):
    """Chunky interwoven 3D crown braid halo (sculpted interlocking chevron plaits)."""
    dm = mats["dense"]
    parts = []
    n = 30
    for k in range(n):
        a0 = 2.0 * math.pi * k / n
        a1 = 2.0 * math.pi * (k + 1.35) / n
        am = (a0 + a1) * 0.5
        s = 1.0 if (k % 2 == 0) else -1.0
        pts = []
        for idx, (ang, shift) in enumerate(((a0, -0.0045 * s), (am, 0.0070 * s), (a1, -0.0045 * s))):
            x = math.sin(ang) * (radius_x + 0.003)
            y = 0.012 + math.cos(ang) * (radius_y + 0.003)
            z = z_center + math.sin(ang * 2.0) * 0.005 - math.cos(ang) * 0.018 + shift
            r = 0.016 if idx == 1 else 0.010
            pts.append(((x, y, z), r, r * 0.85))
        parts.append(create_tube(f"halo_plait_{k}", pts, dm, segs=8, uv_v_scale=1.2))
    return parts


# ============================================================
# UPGRADED 100% REALISTIC INDIAN FLORAL & GOLD ACCESSORY GEOMETRY
# ============================================================
def make_jasmine_blossom(loc, scale, jas_mat, leaf_mat, stamen_mat, facing=(0.0, 1.0, 0.0)):
    """
    Sculpted 6-petal star-shaped fresh Mullappoo jasmine blossom:
    - Emerald-green tubular calyx bud
    - 6 slender pointed cupped creamy-white petals radiating naturally
    - Warm cream-gold center stamen
    """
    cx, cy, cz = loc
    fn = Vector(facing).normalized()
    ref = Vector((0, 0, 1)) if abs(fn.z) < 0.9 else Vector((1, 0, 0))
    u_ax = fn.cross(ref).normalized()
    v_ax = u_ax.cross(fn).normalized()

    parts = []
    calyx_pos = Vector((cx, cy, cz)) - fn * (scale * 0.26)
    parts.append(add_sphere(tuple(calyx_pos), (scale * 0.30, scale * 0.30, scale * 0.30), leaf_mat, 6, 4))

    mesh = bpy.data.meshes.new("jasmine_petals")
    obj = bpy.data.objects.new("jasmine_petals", mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    base_v = Vector((cx, cy, cz))
    for p in range(6):
        ang = 2.0 * math.pi * p / 6.0 + 0.2
        dir_r = u_ax * math.cos(ang) + v_ax * math.sin(ang)
        dir_t = (-u_ax * math.sin(ang) + v_ax * math.cos(ang))
        v0 = bm.verts.new(base_v + dir_r * (scale * 0.12))
        v1 = bm.verts.new(base_v + dir_r * (scale * 0.64) + dir_t * (scale * 0.30) + fn * (scale * 0.26))
        v2 = bm.verts.new(base_v + dir_r * (scale * 1.24) + fn * (scale * 0.38))
        v3 = bm.verts.new(base_v + dir_r * (scale * 0.64) - dir_t * (scale * 0.30) + fn * (scale * 0.26))
        f = bm.faces.new((v0, v1, v2, v3))
        f.smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(jas_mat)
    parts.append(obj)

    st_pos = base_v + fn * (scale * 0.18)
    parts.append(add_sphere(tuple(st_pos), (scale * 0.20, scale * 0.20, scale * 0.20), stamen_mat, 6, 4))
    return parts


def make_rose_blossom(loc, scale, rose_mat, leaf_mat, facing=(0.0, 1.0, 0.0)):
    """Layered cupped crimson bridal rose with spiraling petals & green sepal leaves."""
    cx, cy, cz = loc
    fn = Vector(facing).normalized()
    ref = Vector((0, 0, 1)) if abs(fn.z) < 0.9 else Vector((1, 0, 0))
    u_ax = fn.cross(ref).normalized()
    v_ax = u_ax.cross(fn).normalized()
    base_v = Vector((cx, cy, cz))

    parts = [add_sphere(tuple(base_v + fn * (scale * 0.14)), (scale * 0.38, scale * 0.38, scale * 0.38), rose_mat, 8, 6)]

    mesh = bpy.data.meshes.new("rose_petals")
    obj = bpy.data.objects.new("rose_petals", mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    for ring_idx, (n_pet, r_in, r_out, lift) in enumerate(((5, 0.22, 0.72, 0.38), (7, 0.44, 1.12, 0.24))):
        for p in range(n_pet):
            ang = 2.0 * math.pi * p / n_pet + ring_idx * 0.55
            dir_r = u_ax * math.cos(ang) + v_ax * math.sin(ang)
            dir_t = (-u_ax * math.sin(ang) + v_ax * math.cos(ang))
            v0 = bm.verts.new(base_v + dir_r * (scale * r_in) + fn * (scale * 0.05))
            v1 = bm.verts.new(base_v + dir_r * (scale * (r_in + r_out) * 0.52) + dir_t * (scale * 0.44) + fn * (scale * lift))
            v2 = bm.verts.new(base_v + dir_r * (scale * r_out) + fn * (scale * (lift + 0.16)))
            v3 = bm.verts.new(base_v + dir_r * (scale * (r_in + r_out) * 0.52) - dir_t * (scale * 0.44) + fn * (scale * lift))
            f = bm.faces.new((v0, v1, v2, v3))
            f.smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(rose_mat)
    parts.append(obj)

    for p in range(3):
        a = p * 2.09 + 0.4
        lp = base_v + (u_ax * math.cos(a) + v_ax * math.sin(a)) * (scale * 0.88) - fn * (scale * 0.14)
        parts.append(add_sphere(tuple(lp), (scale * 0.44, scale * 0.18, scale * 0.30), leaf_mat, 6, 4))
    return parts


# ============================================================
# 56 DISTINCT HAIRSTYLE SPECIFICATIONS (FAITHFUL TO ALL REFERENCES)
# ============================================================
def build_single_hairstyle(style_id, mats):
    crown_parts = []
    tail_parts = []
    front_parts = []
    tail_pivot = (0.0, 0.058, 1.622)
    front_pivot = (0.0, -0.010, 1.622)

    # ---------- PACK 1: OPEN HAIRSTYLES (#1 - #6) ----------
    if style_id == "hair_01_long_straight_center":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.08, sleek=False, open_mantle=True)
        bp, fp = make_open_cascade(mats, length_z=0.95, wave_amp=0.004, wave_freq=0.8, n_locks=24, spread=1.02)
        tail_parts += bp
        front_parts += fp + make_face_tendrils(mats, "soft")
    elif style_id == "hair_02_long_straight_side":
        crown_parts += make_scalp_crown(mats, part="side_l", volume=1.12, open_mantle=True)
        bp, fp = make_open_cascade(mats, length_z=0.96, wave_amp=0.005, wave_freq=0.9, n_locks=24, side_sweep=-0.036)
        tail_parts += bp
        front_parts += fp + make_face_tendrils(mats, "side_sweep", side_bias=0.024)
    elif style_id == "hair_03_long_layered_framing":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.14, open_mantle=True)
        bp, fp = make_open_cascade(mats, length_z=0.98, wave_amp=0.012, wave_freq=1.4, n_locks=24, layers=True, spread=1.08)
        tail_parts += bp
        front_parts += fp + make_face_tendrils(mats, "curtain")
    elif style_id == "hair_04_long_soft_waves":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.18, open_mantle=True)
        bp, fp = make_open_cascade(mats, length_z=0.98, wave_amp=0.026, wave_freq=2.5, n_locks=26, spread=1.14)
        tail_parts += bp
        front_parts += fp + make_face_tendrils(mats, "soft")
    elif style_id == "hair_05_long_voluminous_curls":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.30, open_mantle=True)
        bp, fp = make_open_cascade(mats, length_z=1.00, wave_amp=0.030, wave_freq=3.4, n_locks=26, layers=True, spread=1.22, curl_spiral=0.018)
        tail_parts += bp
        front_parts += fp + make_face_tendrils(mats, "curtain")
    elif style_id == "hair_06_long_butterfly_layer":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.24, open_mantle=True)
        bp, fp = make_open_cascade(mats, length_z=1.00, wave_amp=0.020, wave_freq=2.0, n_locks=24, layers=True, spread=1.18)
        tail_parts += bp
        front_parts += fp + make_face_tendrils(mats, "curtain")

    # ---------- PACK 2: PONYTAILS (#7 - #12) ----------
    elif style_id == "hair_07_high_sleek_ponytail":
        crown_parts += make_scalp_crown(mats, part="none", volume=1.02, sleek=True, updo_pull=True)
        tail_pivot = (0.0, 0.088, 1.678)
        tail_parts += make_ponytail_tail(mats, tail_pivot, length=0.49, wave_amp=0.005, volume=1.04, arch_lift=0.058)
        front_parts += make_face_tendrils(mats, "minimal")
    elif style_id == "hair_08_high_voluminous_ponytail":
        crown_parts += make_scalp_crown(mats, part="none", volume=1.16, updo_pull=True)
        tail_pivot = (0.0, 0.084, 1.686)
        tail_parts += make_ponytail_tail(mats, tail_pivot, length=0.48, wave_amp=0.030, volume=1.40, arch_lift=0.068)
        front_parts += make_face_tendrils(mats, "loose")
    elif style_id == "hair_09_low_elegant_ponytail":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.06, sleek=True)
        tail_pivot = (0.0, 0.110, 1.508)
        tail_parts += make_ponytail_tail(mats, tail_pivot, length=0.38, wave_amp=0.015, volume=1.12, arch_lift=0.024)
        front_parts += make_face_tendrils(mats, "loose")
    elif style_id == "hair_10_side_ponytail":
        crown_parts += make_scalp_crown(mats, part="side_l", volume=1.12)
        tail_pivot = (-0.076, 0.072, 1.522)
        tail_parts += make_ponytail_tail(mats, tail_pivot, length=0.42, wave_amp=0.024, volume=1.18, side_x=-0.52, arch_lift=0.026)
        front_parts += make_face_tendrils(mats, "side_sweep", side_bias=0.022)
    elif style_id == "hair_11_wavy_high_ponytail":
        crown_parts += make_scalp_crown(mats, part="none", volume=1.14, updo_pull=True)
        tail_pivot = (0.0, 0.086, 1.682)
        tail_parts += make_ponytail_tail(mats, tail_pivot, length=0.49, wave_amp=0.034, volume=1.30, arch_lift=0.064)
        front_parts += make_face_tendrils(mats, "loose")
    elif style_id == "hair_12_ponytail_face_framing":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.12, updo_pull=True)
        tail_pivot = (0.0, 0.092, 1.648)
        tail_parts += make_ponytail_tail(mats, tail_pivot, length=0.45, wave_amp=0.018, volume=1.18, arch_lift=0.052)
        front_parts += make_face_tendrils(mats, "curtain")

    # ---------- PACK 3: BRAIDS (#13 - #18) ----------
    elif style_id == "hair_13_single_long_braid":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.08)
        tail_pivot = (0.0, 0.110, 1.520)
        tail_parts += make_braid_strand(mats, tail_pivot, (0.0, 0.146, 0.96), radius=0.036, n_links=18)
        front_parts += make_face_tendrils(mats, "loose")
    elif style_id == "hair_14_thick_loose_side_braid":
        crown_parts += make_scalp_crown(mats, part="side_l", volume=1.18)
        tail_pivot = (-0.072, 0.064, 1.518)
        # Drapes visibly over left shoulder to front chest matching hair_14 reference!
        tail_parts += make_braid_strand(mats, tail_pivot, (-0.118, -0.078, 1.04), radius=0.042, n_links=16, side_curve=-0.032)
        front_parts += make_face_tendrils(mats, "side_sweep", side_bias=0.022)
    elif style_id == "hair_15_two_symmetrical_braids":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.08)
        tail_pivot = (0.0, 0.066, 1.514)
        for sx in (1.0, -1.0):
            tail_parts += make_braid_strand(mats, (sx * 0.080, 0.062, 1.514), (sx * 0.116, -0.062, 1.06), radius=0.030, n_links=15)
        front_parts += make_face_tendrils(mats, "loose")
    elif style_id == "hair_16_french_braid":
        crown_parts += make_scalp_crown(mats, part="none", volume=1.10)
        crown_parts += make_braid_strand(mats, (0.0, 0.062, 1.686), (0.0, 0.116, 1.520), radius=0.034, n_links=8, taper=0.04, include_tassel=False)
        tail_pivot = (0.0, 0.112, 1.520)
        tail_parts += make_braid_strand(mats, tail_pivot, (0.0, 0.148, 0.98), radius=0.036, n_links=17)
        front_parts += make_face_tendrils(mats, "loose")
    elif style_id == "hair_17_dutch_braid":
        crown_parts += make_scalp_crown(mats, part="none", volume=1.14)
        crown_parts += make_braid_strand(mats, (0.0, 0.056, 1.696), (0.0, 0.122, 1.520), radius=0.040, n_links=9, taper=0.04, include_tassel=False)
        tail_pivot = (0.0, 0.118, 1.520)
        tail_parts += make_braid_strand(mats, tail_pivot, (0.0, 0.152, 0.98), radius=0.040, n_links=17)
        front_parts += make_face_tendrils(mats, "loose")
    elif style_id == "hair_18_crown_braid":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.10)
        crown_parts += make_crown_braid_halo(mats, z_center=1.628, radius_x=0.100, radius_y=0.108)
        front_parts += make_face_tendrils(mats, "loose")

    # ---------- PACK 4: BUNS (#19 - #24) ----------
    elif style_id == "hair_19_high_elegant_bun":
        crown_parts += make_scalp_crown(mats, part="none", volume=1.06, sleek=True, updo_pull=True)
        crown_parts += make_sculpted_bun(mats, (0.0, 0.044, 1.726), radius=0.068, style="sleek")
        front_parts += make_face_tendrils(mats, "minimal")
    elif style_id == "hair_20_low_messy_bun":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.16)
        crown_parts += make_sculpted_bun(mats, (0.0, 0.126, 1.536), radius=0.072, style="messy")
        front_parts += make_face_tendrils(mats, "curtain")
    elif style_id == "hair_21_sleek_low_bun":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.04, sleek=True)
        crown_parts += make_sculpted_bun(mats, (0.0, 0.122, 1.532), radius=0.066, style="sleek")
        front_parts += make_face_tendrils(mats, "minimal")
    elif style_id == "hair_22_romantic_loose_bun":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.18)
        crown_parts += make_sculpted_bun(mats, (0.0, 0.124, 1.562), radius=0.074, style="romantic")
        front_parts += make_face_tendrils(mats, "curtain")
    elif style_id == "hair_23_traditional_indian_flower_bun":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.08, sleek=False)
        crown_parts += make_sculpted_bun(mats, (0.0, 0.124, 1.552), radius=0.072, style="sleek")
        front_parts += make_face_tendrils(mats, "minimal")
    elif style_id == "hair_24_twisted_braided_bun":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.12)
        crown_parts += make_crown_braid_halo(mats, z_center=1.612, radius_x=0.098, radius_y=0.105)
        crown_parts += make_sculpted_bun(mats, (0.0, 0.126, 1.550), radius=0.072, style="braided")
        front_parts += make_face_tendrils(mats, "loose")

    # ---------- PACK 5: MODERN / HALF-UP (#25 - #30) ----------
    elif style_id == "hair_25_half_up_half_down":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.16, open_mantle=True)
        crown_parts += make_sculpted_bun(mats, (0.0, 0.094, 1.648), radius=0.044, style="romantic")
        bp, fp = make_open_cascade(mats, length_z=1.06, wave_amp=0.022, wave_freq=2.1, n_locks=22, spread=1.10)
        tail_parts += bp
        front_parts += fp + make_face_tendrils(mats, "curtain")
    elif style_id == "hair_26_half_up_ponytail_waves":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.14, open_mantle=True)
        bp, fp = make_open_cascade(mats, length_z=1.06, wave_amp=0.024, wave_freq=2.2, n_locks=20, spread=1.08)
        tail_parts += bp + make_ponytail_tail(mats, (0.0, 0.094, 1.658), length=0.36, wave_amp=0.024, volume=0.92, arch_lift=0.048)
        front_parts += fp + make_face_tendrils(mats, "curtain")
    elif style_id == "hair_27_shoulder_length_layered":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.16, open_mantle=True)
        bp, fp = make_open_cascade(mats, length_z=1.28, wave_amp=0.014, wave_freq=1.5, n_locks=22, layers=True, spread=1.10)
        tail_parts += bp
        front_parts += fp + make_face_tendrils(mats, "curtain")
    elif style_id == "hair_28_curtain_bangs_soft_waves":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.18, open_mantle=True)
        bp, fp = make_open_cascade(mats, length_z=1.10, wave_amp=0.024, wave_freq=2.2, n_locks=24, spread=1.12)
        tail_parts += bp
        front_parts += fp + make_face_tendrils(mats, "curtain")
    elif style_id == "hair_29_butterfly_voluminous_layers":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.26, open_mantle=True)
        bp, fp = make_open_cascade(mats, length_z=1.14, wave_amp=0.022, wave_freq=2.0, n_locks=24, layers=True, spread=1.20)
        tail_parts += bp
        front_parts += fp + make_face_tendrils(mats, "curtain")
    elif style_id == "hair_30_korean_soft_layered":
        crown_parts += make_scalp_crown(mats, part="side_l", volume=1.16, open_mantle=True)
        bp, fp = make_open_cascade(mats, length_z=1.20, wave_amp=0.015, wave_freq=1.6, n_locks=22, layers=True, spread=1.10)
        tail_parts += bp
        front_parts += fp + make_face_tendrils(mats, "korean")

    # ---------- PACK 6: SPECIAL HAIRSTYLES (#31 - #36) ----------
    elif style_id == "hair_31_decorative_hair_clip":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.14, open_mantle=True)
        bp, fp = make_open_cascade(mats, length_z=1.06, wave_amp=0.024, wave_freq=2.3, n_locks=24, spread=1.10)
        tail_parts += bp
        front_parts += fp + make_face_tendrils(mats, "soft")
    elif style_id == "hair_32_wavy_delicate_hairband":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.14, open_mantle=True)
        bp, fp = make_open_cascade(mats, length_z=1.04, wave_amp=0.027, wave_freq=2.4, n_locks=24, spread=1.12)
        tail_parts += bp
        front_parts += fp + make_face_tendrils(mats, "soft")
    elif style_id == "hair_33_festive_indian_jasmine_bun":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.08, sleek=False)
        crown_parts += make_sculpted_bun(mats, (0.0, 0.124, 1.546), radius=0.070, style="sleek")
        front_parts += make_face_tendrils(mats, "minimal")
    elif style_id == "hair_34_side_swept_accessories":
        crown_parts += make_scalp_crown(mats, part="side_l", volume=1.18, open_mantle=True)
        bp, fp = make_open_cascade(mats, length_z=1.04, wave_amp=0.024, wave_freq=2.2, n_locks=24, side_sweep=-0.062)
        tail_parts += bp
        front_parts += fp + make_face_tendrils(mats, "side_sweep", side_bias=0.024)
    elif style_id == "hair_35_messy_braided_half_up":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.18, open_mantle=True)
        crown_parts += make_crown_braid_halo(mats, z_center=1.624, radius_x=0.098, radius_y=0.105)
        bp, fp = make_open_cascade(mats, length_z=1.06, wave_amp=0.026, wave_freq=2.4, n_locks=24, spread=1.10)
        tail_parts += bp
        front_parts += fp + make_face_tendrils(mats, "curtain")
    elif style_id == "hair_36_double_space_buns":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.12)
        for sx in (1.0, -1.0):
            crown_parts += make_sculpted_bun(mats, (sx * 0.088, 0.022, 1.704), radius=0.054, style="messy")
        front_parts += make_face_tendrils(mats, "curtain")

    # ---------- PACK 7: INDIAN TRADITIONAL KERALA (#37 - #46) ----------
    elif style_id == "hair_37_kerala_long_mullappoo_braid":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.08, sleek=False)
        tail_pivot = (0.0, 0.112, 1.522)
        tail_parts += make_braid_strand(mats, tail_pivot, (0.0, 0.150, 0.92), radius=0.038, n_links=19)
        front_parts += make_face_tendrils(mats, "minimal")
    elif style_id == "hair_38_kerala_bridal_gold_braid":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.08, sleek=False)
        tail_pivot = (0.0, 0.112, 1.522)
        tail_parts += make_braid_strand(mats, tail_pivot, (0.0, 0.150, 0.90), radius=0.040, n_links=20)
        front_parts += make_face_tendrils(mats, "minimal")
    elif style_id == "hair_39_long_thick_jasmine_braid":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.12)
        tail_pivot = (0.0, 0.112, 1.522)
        tail_parts += make_braid_strand(mats, tail_pivot, (0.0, 0.150, 0.91), radius=0.043, n_links=19)
        front_parts += make_face_tendrils(mats, "loose")
    elif style_id == "hair_40_kerala_low_bun_garland":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.08, sleek=False)
        crown_parts += make_sculpted_bun(mats, (0.0, 0.124, 1.538), radius=0.070, style="sleek")
        front_parts += make_face_tendrils(mats, "minimal")
    elif style_id == "hair_41_kerala_festive_side_waves":
        crown_parts += make_scalp_crown(mats, part="side_l", volume=1.16, open_mantle=True)
        bp, fp = make_open_cascade(mats, length_z=1.04, wave_amp=0.026, wave_freq=2.4, n_locks=24, spread=1.10, tuck_ears=True)
        tail_parts += bp
        front_parts += fp + make_face_tendrils(mats, "side_sweep", side_bias=0.02)
    elif style_id == "hair_42_nair_style_long_braid":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.10)
        tail_pivot = (0.0, 0.112, 1.522)
        tail_parts += make_braid_strand(mats, tail_pivot, (0.0, 0.148, 0.93), radius=0.038, n_links=19)
        front_parts += make_face_tendrils(mats, "loose")
    elif style_id == "hair_43_kerala_bridal_bun_gold":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.08, sleek=False)
        crown_parts += make_sculpted_bun(mats, (0.0, 0.124, 1.544), radius=0.072, style="sleek")
        front_parts += make_face_tendrils(mats, "minimal")
    elif style_id == "hair_44_long_braid_rakodi":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.08, sleek=False)
        tail_pivot = (0.0, 0.112, 1.522)
        tail_parts += make_braid_strand(mats, tail_pivot, (0.0, 0.150, 0.91), radius=0.040, n_links=19)
        front_parts += make_face_tendrils(mats, "minimal")
    elif style_id == "hair_45_netti_chutti_bun":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.08, sleek=False)
        crown_parts += make_sculpted_bun(mats, (0.0, 0.125, 1.542), radius=0.072, style="sleek")
        front_parts += make_face_tendrils(mats, "minimal")
    elif style_id == "hair_46_kerala_temple_braid":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.08, sleek=False)
        tail_pivot = (0.0, 0.112, 1.522)
        tail_parts += make_braid_strand(mats, tail_pivot, (0.0, 0.150, 0.90), radius=0.041, n_links=20)
        front_parts += make_face_tendrils(mats, "minimal")

    # ---------- PACK 8: TAMIL JADAI, SOUTH & NORTH INDIAN BRIDAL (#47 - #56) ----------
    elif style_id == "hair_47_tamil_bridal_braid":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.10, sleek=False)
        tail_pivot = (0.0, 0.112, 1.522)
        tail_parts += make_braid_strand(mats, tail_pivot, (0.0, 0.152, 0.89), radius=0.043, n_links=21)
        front_parts += make_face_tendrils(mats, "minimal")
    elif style_id == "hair_48_jadai_billai_braid":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.10, sleek=False)
        tail_pivot = (0.0, 0.112, 1.522)
        tail_parts += make_braid_strand(mats, tail_pivot, (0.0, 0.152, 0.90), radius=0.042, n_links=20)
        front_parts += make_face_tendrils(mats, "minimal")
    elif style_id == "hair_49_south_indian_rakodi_bun":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.08, sleek=False)
        crown_parts += make_sculpted_bun(mats, (0.0, 0.125, 1.544), radius=0.074, style="sleek")
        front_parts += make_face_tendrils(mats, "minimal")
    elif style_id == "hair_50_braid_gold_chains":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.10)
        tail_pivot = (0.0, 0.112, 1.522)
        tail_parts += make_braid_strand(mats, tail_pivot, (0.0, 0.150, 0.91), radius=0.040, n_links=19)
        front_parts += make_face_tendrils(mats, "minimal")
    elif style_id == "hair_51_braid_flowers_gold":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.10)
        tail_pivot = (0.0, 0.112, 1.522)
        tail_parts += make_braid_strand(mats, tail_pivot, (0.0, 0.150, 0.90), radius=0.041, n_links=20)
        front_parts += make_face_tendrils(mats, "minimal")
    elif style_id == "hair_52_north_indian_rose_bun":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.10, sleek=False)
        crown_parts += make_sculpted_bun(mats, (0.0, 0.125, 1.544), radius=0.074, style="sleek")
        front_parts += make_face_tendrils(mats, "minimal")
    elif style_id == "hair_53_gajra_jasmine_bun":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.08, sleek=False)
        crown_parts += make_sculpted_bun(mats, (0.0, 0.125, 1.544), radius=0.072, style="sleek")
        front_parts += make_face_tendrils(mats, "minimal")
    elif style_id == "hair_54_side_parted_low_bun_pins":
        crown_parts += make_scalp_crown(mats, part="side_l", volume=1.12)
        crown_parts += make_sculpted_bun(mats, (0.0, 0.124, 1.534), radius=0.068, style="romantic")
        front_parts += make_face_tendrils(mats, "side_sweep", side_bias=0.022)
    elif style_id == "hair_55_long_wavy_maang_tikka":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.16, open_mantle=True)
        bp, fp = make_open_cascade(mats, length_z=1.02, wave_amp=0.026, wave_freq=2.3, n_locks=24, spread=1.12)
        tail_parts += bp
        front_parts += fp + make_face_tendrils(mats, "soft")
    elif style_id == "hair_56_braided_floral_jewellery":
        crown_parts += make_scalp_crown(mats, part="center", volume=1.12)
        tail_pivot = (0.0, 0.112, 1.522)
        tail_parts += make_braid_strand(mats, tail_pivot, (0.0, 0.150, 0.93), radius=0.040, n_links=19)
        front_parts += make_face_tendrils(mats, "loose")
    else:
        raise ValueError(f"Unknown style_id: {style_id}")

    root_empty = bpy.data.objects.new(style_id, None)
    bpy.context.collection.objects.link(root_empty)

    # Global anatomical head/face/cheek/jaw/neck clearance pass across ALL 56 hairstyles:
    # - Crown ribbons/feathers (excluding inner scalp cap crown_base) stay >= +4mm outside forehead/temples
    # - All back cascades, braids & ponytails stay >= +7mm outside head/neck
    # - All front-framing tendrils & shoulder drapes stay >= +9mm (+5mm cheek extra) outside face/cheeks/jaw!
    crown_cards = [o for o in crown_parts if not o.name.startswith("crown_base") and not o.name.startswith("crown_inner_mantle")]
    if crown_cards:
        enforce_mesh_head_clearance(crown_cards, margin=0.004, face_extra=0.003, z_max=1.638)
    if tail_parts:
        enforce_mesh_head_clearance(tail_parts, margin=0.007, face_extra=0.005, z_max=1.646)
    if front_parts:
        enforce_mesh_head_clearance(front_parts, margin=0.009, face_extra=0.005, z_max=1.646)

    if crown_parts:
        c_obj = join_and_pivot(crown_parts, f"{style_id}__crown", (0.0, 0.0, HEAD_Z0))
        c_obj.parent = root_empty
    if tail_parts:
        t_obj = join_and_pivot(tail_parts, f"{style_id}__tail", tail_pivot)
        t_obj.parent = root_empty
    if front_parts:
        f_obj = join_and_pivot(front_parts, f"{style_id}__front", front_pivot)
        f_obj.parent = root_empty


# ============================================================
# EXPORT ALL 8 CATEGORY PACKS (56 HAIRSTYLES TOTAL!)
# ============================================================
PACKS = {
    "pack_open": [
        "hair_01_long_straight_center",
        "hair_02_long_straight_side",
        "hair_03_long_layered_framing",
        "hair_04_long_soft_waves",
        "hair_05_long_voluminous_curls",
        "hair_06_long_butterfly_layer",
    ],
    "pack_ponytails": [
        "hair_07_high_sleek_ponytail",
        "hair_08_high_voluminous_ponytail",
        "hair_09_low_elegant_ponytail",
        "hair_10_side_ponytail",
        "hair_11_wavy_high_ponytail",
        "hair_12_ponytail_face_framing",
    ],
    "pack_braids": [
        "hair_13_single_long_braid",
        "hair_14_thick_loose_side_braid",
        "hair_15_two_symmetrical_braids",
        "hair_16_french_braid",
        "hair_17_dutch_braid",
        "hair_18_crown_braid",
    ],
    "pack_buns": [
        "hair_19_high_elegant_bun",
        "hair_20_low_messy_bun",
        "hair_21_sleek_low_bun",
        "hair_22_romantic_loose_bun",
        "hair_23_traditional_indian_flower_bun",
        "hair_24_twisted_braided_bun",
    ],
    "pack_modern": [
        "hair_25_half_up_half_down",
        "hair_26_half_up_ponytail_waves",
        "hair_27_shoulder_length_layered",
        "hair_28_curtain_bangs_soft_waves",
        "hair_29_butterfly_voluminous_layers",
        "hair_30_korean_soft_layered",
    ],
    "pack_special": [
        "hair_31_decorative_hair_clip",
        "hair_32_wavy_delicate_hairband",
        "hair_33_festive_indian_jasmine_bun",
        "hair_34_side_swept_accessories",
        "hair_35_messy_braided_half_up",
        "hair_36_double_space_buns",
    ],
    "pack_traditional_kerala": [
        "hair_37_kerala_long_mullappoo_braid",
        "hair_38_kerala_bridal_gold_braid",
        "hair_39_long_thick_jasmine_braid",
        "hair_40_kerala_low_bun_garland",
        "hair_41_kerala_festive_side_waves",
        "hair_42_nair_style_long_braid",
        "hair_43_kerala_bridal_bun_gold",
        "hair_44_long_braid_rakodi",
        "hair_45_netti_chutti_bun",
        "hair_46_kerala_temple_braid",
    ],
    "pack_traditional_bridal": [
        "hair_47_tamil_bridal_braid",
        "hair_48_jadai_billai_braid",
        "hair_49_south_indian_rakodi_bun",
        "hair_50_braid_gold_chains",
        "hair_51_braid_flowers_gold",
        "hair_52_north_indian_rose_bun",
        "hair_53_gajra_jasmine_bun",
        "hair_54_side_parted_low_bun_pins",
        "hair_55_long_wavy_maang_tikka",
        "hair_56_braided_floral_jewellery",
    ],
}

for pack_name, style_ids in PACKS.items():
    clear_scene()
    mats = create_pack_materials()
    for sid in style_ids:
        build_single_hairstyle(sid, mats)
    out_glb = os.path.join(OUT_DIR, f"{pack_name}.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format='GLB',
        export_lights=False,
        export_cameras=False,
    )
    print(f"Exported {pack_name}.glb ({len(style_ids)} styles, {os.path.getsize(out_glb)//1024} KB)")


# ============================================================
# EXPORT 14 HIGH-DETAIL 3D TRADITIONAL & MODERN HAIR ACCESSORIES
# ============================================================
clear_scene()
mats = create_pack_materials()
gm, agm, jm, sm, lm, rm, pm, rbm, emm = (
    mats["gold"], mats["antique"], mats["jasmine"], mats["stamen"],
    mats["leaf"], mats["rose"], mats["pearl"], mats["ruby"], mats["emerald"]
)


def build_acc_root(acc_id, parts, pivot=(0.0, 0.0, HEAD_Z0)):
    return join_and_pivot(parts, acc_id, pivot)


# 1. acc_mullappoo_bun: Lush 3-Row Fresh Mullappoo Garland wrapping generously around the bun (visible from front/3-4/back!)
parts = []
for ring_r, y_off, count, sc in (
    (0.090, 0.120, 26, 0.019),
    (0.080, 0.140, 22, 0.018),
    (0.068, 0.156, 16, 0.017),
):
    for k in range(count):
        a = 2.0 * math.pi * k / count + ring_r * 8.0
        x = math.cos(a) * ring_r
        z = 1.544 + math.sin(a) * ring_r * 0.94
        parts += make_jasmine_blossom(
            (x, y_off, z), sc, jm, lm, sm,
            facing=(math.cos(a) * 0.62, 0.78, math.sin(a) * 0.52)
        )
build_acc_root("acc_mullappoo_bun", parts)

# 2. acc_mullappoo_braid: Lush Double-Row Horseshoe Jasmine Garland crowning braid + blossoms marching down braid!
parts = []
for row_r, row_y, count, sc in ((0.082, 0.120, 17, 0.019), (0.068, 0.138, 13, 0.018)):
    for k in range(count):
        a = math.radians(-102 + k * (204.0 / (count - 1)))
        x = math.sin(a) * row_r
        y = row_y + math.cos(a) * 0.022
        z = 1.536 + math.cos(a) * (row_r * 0.68)
        parts += make_jasmine_blossom(
            (x, y, z), sc, jm, lm, sm,
            facing=(math.sin(a) * 0.62, 0.78, math.cos(a) * 0.42)
        )
# Sculpted jasmine rosettes down the length of the braid
for k in range(10):
    t = (k + 0.8) / 10.8
    z = 1.505 - t * 0.50
    y = 0.146 + t * 0.044
    parts += make_jasmine_blossom((0.0, y, z), 0.018 * (1.0 - t * 0.22), jm, lm, sm, facing=(0.0, 1.0, 0.12))
build_acc_root("acc_mullappoo_braid", parts, pivot=(0.0, 0.112, 1.522))

# 3. acc_mullappoo_ears: Lush Kerala Festive Jasmine Clusters tucked visibly behind & beside both ears
parts = []
for sx in (1.0, -1.0):
    ear_blossoms = [
        (sx * 0.104, -0.004, 1.574, 0.018, (sx * 0.82, -0.44, 0.25)),
        (sx * 0.112,  0.004, 1.558, 0.020, (sx * 0.86, -0.36, 0.15)),
        (sx * 0.116,  0.012, 1.540, 0.021, (sx * 0.90, -0.26, 0.05)),
        (sx * 0.114,  0.016, 1.522, 0.020, (sx * 0.88, -0.22, -0.05)),
        (sx * 0.108,  0.014, 1.504, 0.018, (sx * 0.85, -0.25, -0.14)),
        (sx * 0.106,  0.024, 1.564, 0.019, (sx * 0.82,  0.42, 0.22)),
        (sx * 0.112,  0.030, 1.546, 0.020, (sx * 0.86,  0.45, 0.08)),
        (sx * 0.108,  0.034, 1.528, 0.019, (sx * 0.85,  0.48, -0.05)),
        (sx * 0.102,  0.032, 1.510, 0.017, (sx * 0.80,  0.52, -0.14)),
    ]
    for bx, by, bz, bsc, bface in ear_blossoms:
        parts += make_jasmine_blossom((bx, by, bz), bsc, jm, lm, sm, facing=bface)
build_acc_root("acc_mullappoo_ears", parts)

# 4. acc_gold_rakodi: Grand Ornate South Indian Temple Gold Rakodi Medallion + Top Crescent Crest
parts = [
    add_torus((0.0, 0.186, 1.544), (math.radians(90), 0, 0), 0.034, 0.0062, gm, 24, 8),
    add_torus((0.0, 0.189, 1.544), (math.radians(90), 0, 0), 0.022, 0.0046, agm, 20, 8),
    add_sphere((0.0, 0.193, 1.544), (0.014, 0.007, 0.014), rbm, 12, 8),
    # Top temple gopuram crest
    add_cone((0.0, 0.184, 1.592), (0, 0, 0), 0.016, 0.003, 0.024, gm, 12),
    add_sphere((0.0, 0.188, 1.588), (0.0055, 0.0040, 0.0055), emm, 8, 6),
]
for k in range(16):
    a = 2.0 * math.pi * k / 16.0
    parts.append(add_sphere((math.cos(a) * 0.041, 0.185, 1.544 + math.sin(a) * 0.041), (0.0050, 0.0045, 0.0050), pm, 8, 5))
    parts.append(add_sphere((math.cos(a) * 0.028, 0.190, 1.544 + math.sin(a) * 0.028), (0.0036, 0.0036, 0.0036), gm, 6, 4))
# Hanging temple drop below Rakodi
parts.append(add_cone((0.0, 0.186, 1.498), (math.radians(180), 0, 0), 0.008, 0.002, 0.016, gm, 10))
parts.append(add_sphere((0.0, 0.186, 1.488), (0.0052, 0.0052, 0.0060), pm, 8, 6))
build_acc_root("acc_gold_rakodi", parts)

# 5. acc_jadai_billai: Complete Tamil Gold Jadai Billai graduated filigree discs + flared Kunjalam tassel!
parts = []
for k in range(7):
    t = k / 6.0
    z = 1.494 - t * 0.48
    y = 0.148 + t * 0.044
    rad = 0.032 * (1.0 - t * 0.38)
    parts.append(add_torus((0.0, y, z), (math.radians(88), 0, 0), rad, 0.0048, gm, 20, 7))
    parts.append(add_torus((0.0, y + 0.002, z), (math.radians(88), 0, 0), rad * 0.68, 0.0030, agm, 16, 6))
    parts.append(add_sphere((0.0, y + 0.0048, z), (rad * 0.44, 0.0055, rad * 0.44), rbm if k % 2 == 0 else emm, 10, 6))
    for b in range(8):
        ba = 2.0 * math.pi * b / 8.0
        parts.append(add_sphere((math.cos(ba) * (rad + 0.004), y + 0.001, z + math.sin(ba) * (rad + 0.004)), (0.0030, 0.0026, 0.0030), pm, 6, 4))
# Flared Gold Kunjalam Bell Tassel at bottom of braid
parts.append(add_cone((0.0, 0.184, 0.985), (0, 0, 0), 0.024, 0.008, 0.034, gm, 16))
for dx in (-0.018, -0.009, 0.0, 0.009, 0.018):
    parts.append(add_sphere((dx, 0.184, 0.962), (0.0055, 0.0055, 0.010), gm, 8, 5))
    parts.append(add_sphere((dx, 0.184, 0.948), (0.0042, 0.0042, 0.0042), pm, 6, 5))
build_acc_root("acc_jadai_billai", parts, pivot=(0.0, 0.112, 1.522))

# 6. acc_gold_hair_chains: Layered draping golden bridal hair chains (Jada Kunjalam)
parts = []
for row in range(3):
    z_top = 1.570 - row * 0.068
    y_base = 0.144 + row * 0.016
    pts = []
    for s in range(9):
        u = -1.0 + 2.0 * s / 8.0
        x = u * (0.082 - row * 0.012)
        z = z_top - (1.0 - u * u) * 0.042
        y = y_base + (1.0 - u * u) * 0.022
        pts.append(((x, y, z), 0.0032, 0.0032))
    parts.append(create_tube(f"chain_{row}", pts, gm, segs=8))
    for s in (-0.6, -0.2, 0.2, 0.6):
        x = s * (0.082 - row * 0.012)
        z = z_top - (1.0 - s * s) * 0.042 - 0.009
        parts.append(add_sphere((x, y_base + 0.020, z), (0.0048, 0.0048, 0.0060), pm, 7, 5))
build_acc_root("acc_gold_hair_chains", parts)

# 7. acc_netti_chutti: Traditional South Indian Gold Netti Chutti sitting cleanly outside elevated hairline!
parts = []
for sx in (1.0, -1.0):
    pts = []
    for k in range(11):
        t = k / 10.0
        ang = t * math.radians(84)
        x = sx * math.sin(ang) * 0.098
        y = -0.098 * math.cos(ang) + 0.012 * t
        z = 1.628 - t * 0.044 + math.sin(t * math.pi) * 0.008
        pts.append(((x, y, z), 0.0032, 0.0028))
        if k in (2, 4, 6, 8):
            parts.append(add_sphere((x * 1.02, y - 0.0035, z - 0.0048), (0.0034, 0.0030, 0.0038), pm, 7, 5))
    parts.append(create_tube(f"nc_side_{sx}", pts, gm, segs=8))
nc_mid = [
    ((0.0, -0.014, 1.702), 0.0030, 0.0026),
    ((0.0, -0.068, 1.672), 0.0030, 0.0026),
    ((0.0, -0.098, 1.624), 0.0030, 0.0026),
]
parts.append(create_tube("nc_mid", nc_mid, gm, segs=8))
parts.append(add_torus((0.0, -0.097, 1.606), (math.radians(84), 0, 0), 0.0125, 0.0032, gm, 18, 7))
parts.append(add_sphere((0.0, -0.099, 1.606), (0.0068, 0.0042, 0.0068), rbm, 10, 7))
for dx in (-0.008, 0.0, 0.008):
    parts.append(add_sphere((dx, -0.099, 1.590 - (0.003 if dx == 0 else 0.0)), (0.0036, 0.0036, 0.0046), pm, 7, 5))
build_acc_root("acc_netti_chutti", parts)

# 8. acc_maang_tikka: Classic Indian Gold & Pearl Maang Tikka sitting cleanly on elevated part & forehead!
parts = []
mt_pts = [
    ((0.0, -0.010, 1.702), 0.0028, 0.0024),
    ((0.0, -0.060, 1.674), 0.0028, 0.0024),
    ((0.0, -0.094, 1.628), 0.0028, 0.0024),
    ((0.0, -0.098, 1.608), 0.0028, 0.0024),
]
parts.append(create_tube("mt_chain", mt_pts, gm, segs=8))
parts.append(add_torus((0.0, -0.098, 1.604), (math.radians(84), 0, 0), 0.0115, 0.0030, gm, 18, 7))
parts.append(add_sphere((0.0, -0.099, 1.604), (0.0105, 0.0045, 0.0125), gm, 12, 8))
parts.append(add_sphere((0.0, -0.101, 1.604), (0.0058, 0.0038, 0.0068), rbm, 10, 7))
for a_deg in (-42, -20, 0, 20, 42):
    ar = math.radians(a_deg)
    parts.append(add_sphere((math.sin(ar) * 0.012, -0.100, 1.588 - math.cos(ar) * 0.0035), (0.0032, 0.0032, 0.0042), pm, 7, 5))
build_acc_root("acc_maang_tikka", parts)

# 9. acc_red_roses: Lush North Indian Bridal Crimson Roses circular wreath around bun
parts = []
for k in range(13):
    a = 2.0 * math.pi * k / 13.0
    x = math.cos(a) * 0.084
    z = 1.544 + math.sin(a) * 0.080
    parts += make_rose_blossom((x, 0.140, z), 0.025, rm, lm, facing=(math.cos(a) * 0.52, 0.85, math.sin(a) * 0.45))
build_acc_root("acc_red_roses", parts)

# 10. acc_decorative_pins: Delicate Pearl & Gold Hairband sitting cleanly ABOVE the elevated voluminous crown!
parts = []
hb_pts = []
for k in range(17):
    u = -1.0 + 2.0 * k / 16.0
    ang = u * math.radians(82)
    x = math.sin(ang) * 0.102
    y = -0.052 * math.cos(ang) + 0.008
    z = 1.574 + math.cos(ang) * 0.138
    hb_pts.append(((x, y, z), 0.0030, 0.0026))
    if k % 2 == 1:
        parts.append(add_sphere((x * 1.02, y - 0.0035, z + 0.0045), (0.0054, 0.0048, 0.0054), pm, 9, 7))
parts.append(create_tube("hairband", hb_pts, gm, segs=8))
build_acc_root("acc_decorative_pins", parts)

# 11. acc_gajra_garland: Grand Full Triple-Row Bridal Gajra with Crimson Rose Accents
parts = []
for ring_r, y_off, count, sc in (
    (0.092, 0.120, 26, 0.019),
    (0.080, 0.140, 20, 0.018),
    (0.068, 0.156, 14, 0.017),
):
    for k in range(count):
        a = 2.0 * math.pi * k / count
        x = math.cos(a) * ring_r
        z = 1.544 + math.sin(a) * ring_r * 0.94
        if ring_r > 0.088 and k % 5 == 0:
            parts += make_rose_blossom((x, y_off + 0.008, z), 0.022, rm, lm, facing=(math.cos(a) * 0.50, 0.86, math.sin(a) * 0.45))
        else:
            parts += make_jasmine_blossom((x, y_off, z), sc, jm, lm, sm, facing=(math.cos(a) * 0.58, 0.80, math.sin(a) * 0.48))
build_acc_root("acc_gajra_garland", parts)

# 12. acc_decorative_hairpins: Trio of Gleaming Gold & Pearl Hairpins sitting cleanly on outer temple hair
parts = []
for idx, (dz, dy) in enumerate(((0.016, -0.026), (0.000, -0.014), (-0.016, -0.002))):
    pin_pts = [
        ((0.104, dy - 0.016, 1.592 + dz), 0.0022, 0.0022),
        ((0.106, dy + 0.018, 1.588 + dz), 0.0022, 0.0022),
    ]
    parts.append(create_tube(f"hpin_{idx}", pin_pts, gm, segs=6))
    parts.append(add_sphere((0.108, dy - 0.014, 1.592 + dz), (0.0056, 0.0056, 0.0056), pm, 9, 6))
    parts.append(add_sphere((0.109, dy - 0.003, 1.591 + dz), (0.0040, 0.0040, 0.0040), gm, 7, 5))
build_acc_root("acc_decorative_hairpins", parts)

# 13. acc_crystal_hair_clip: Ornate Gold, Pearl & Ruby Floral Side Hair Clip cleanly on outer temple hair
parts = []
clip_pts = [
    ((0.104, -0.038, 1.594), 0.0036, 0.0026),
    ((0.108, -0.012, 1.590), 0.0044, 0.0028),
    ((0.105,  0.016, 1.582), 0.0036, 0.0026),
]
parts.append(create_tube("clip_bar", clip_pts, gm, segs=8))
for k in range(5):
    a = 2.0 * math.pi * k / 5.0
    parts.append(add_sphere((0.111, -0.012 + math.cos(a) * 0.013, 1.590 + math.sin(a) * 0.013), (0.0042, 0.0062, 0.0062), pm, 9, 6))
parts.append(add_sphere((0.114, -0.012, 1.590), (0.0060, 0.0060, 0.0060), rbm, 9, 6))
build_acc_root("acc_crystal_hair_clip", parts)

# 14. acc_floral_hair_pins: Romantic Side Floral & Pearl Blossom Hairpins (clearly visible on both sides!)
parts = []
for sx in (1.0, -1.0):
    for k, (dy, dz, sc) in enumerate(((-0.022, 0.018, 0.019), (0.005, -0.002, 0.016))):
        parts += make_jasmine_blossom((sx * 0.108, dy, 1.584 + dz), sc, jm, lm, sm, facing=(sx * 0.88, -0.35, 0.22))
        parts.append(add_sphere((sx * 0.111, dy + 0.006, 1.580 + dz), (0.0044, 0.0044, 0.0044), pm, 8, 5))
build_acc_root("acc_floral_hair_pins", parts)

acc_out = os.path.join(OUT_DIR, "hair_accessories.glb")
bpy.ops.export_scene.gltf(
    filepath=acc_out,
    export_format='GLB',
    export_lights=False,
    export_cameras=False,
)
print(f"Exported hair_accessories.glb (14 high-detail accessories, {os.path.getsize(acc_out)//1024} KB)")
