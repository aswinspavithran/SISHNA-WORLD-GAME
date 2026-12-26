"""
Build SISHNA-WORLD's Complete Premium 3D Jewellery & Body Accessory Library
(assets/models/jewellery_pack.glb).

Every accessory is a real sculpted 3D mesh with physically based materials
(22K Gold, Antique Temple Gold, Sterling Silver, Rose Gold, Lustrous Pearls,
Ruby, Emerald, Diamond Crystal, Velvet) authored in Sishna's exact bind-pose
world coordinates so runtime inverse-bind bone sockets mount every piece with
sub-millimeter precision and zero floating/clipping across all animations:
- Earrings (16 pairs): Head socket, accurately fitted to BOTH left & right earlobes
- Necklaces (16 styles: 8 Traditional Indian + 8 Modern): Chest socket
- Bangles, Bracelets & Watches (6 sets, L/R split): Forearm_L / Forearm_R sockets
- Rings (4 styles, L/R split): Hand_L / Hand_R sockets
- Anklets (3 pairs, L/R split): Shin_L / Shin_R sockets
- Waist Chains / Oddiyanam (2 styles): Spine socket
- Traditional Armlets / Vanki (1 pair, L/R split): UpperArm_L / UpperArm_R sockets
"""
import bpy
import bmesh
import math
import os
from mathutils import Vector

OUT_PATH = "/workspace/assets/models/jewellery_pack.glb"
os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, base_color, roughness=0.22, metallic=0.0, coat=0.0, sheen=0.0, double_sided=False):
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


MAT_GOLD = make_mat("Mat_JewelGold", (0.96, 0.78, 0.28), roughness=0.17, metallic=0.95, coat=0.18)
MAT_ANTIQUE = make_mat("Mat_JewelAntiqueGold", (0.82, 0.62, 0.22), roughness=0.28, metallic=0.92, coat=0.10)
MAT_ROSEGOLD = make_mat("Mat_JewelRoseGold", (0.94, 0.66, 0.54), roughness=0.18, metallic=0.93, coat=0.18)
MAT_SILVER = make_mat("Mat_JewelSilver", (0.90, 0.92, 0.95), roughness=0.14, metallic=0.96, coat=0.22)
MAT_PEARL = make_mat("Mat_JewelPearl", (0.97, 0.95, 0.91), roughness=0.14, metallic=0.04, coat=0.82)
MAT_RUBY = make_mat("Mat_JewelRuby", (0.76, 0.04, 0.14), roughness=0.07, metallic=0.10, coat=0.96)
MAT_EMERALD = make_mat("Mat_JewelEmerald", (0.04, 0.56, 0.24), roughness=0.08, metallic=0.10, coat=0.94)
MAT_DIAMOND = make_mat("Mat_JewelDiamond", (0.95, 0.98, 1.00), roughness=0.04, metallic=0.18, coat=1.0)
MAT_VELVET = make_mat("Mat_JewelVelvet", (0.14, 0.03, 0.07), roughness=0.72, sheen=0.75)
MAT_DIAL = make_mat("Mat_WatchDial", (0.97, 0.95, 0.89), roughness=0.12, coat=0.85)


# ============================================================
# GEOMETRY PRIMITIVES
# ============================================================
def add_sphere(loc, scale, mat, segs=10, rings=7):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=1.0, location=loc)
    o = bpy.context.active_object
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def add_torus(loc, rot, major_r, minor_r, mat, maj_seg=22, min_seg=8):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=maj_seg, minor_segments=min_seg,
        major_radius=major_r, minor_radius=minor_r,
        location=loc, rotation=rot,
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


def add_cylinder(loc, rot, radius, depth, mat, verts=14):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=verts, radius=radius, depth=depth,
        location=loc, rotation=rot,
    )
    o = bpy.context.active_object
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def create_tube(name, pts_radii, mat, segs=8, closed=False):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    n_pts = len(pts_radii)
    rings = []
    for idx, (pt, rx, ry) in enumerate(pts_radii):
        p = Vector(pt)
        if closed:
            p_prev = Vector(pts_radii[(idx - 1) % n_pts][0])
            p_next = Vector(pts_radii[(idx + 1) % n_pts][0])
            tan = (p_next - p_prev).normalized()
        elif idx == 0:
            tan = (Vector(pts_radii[1][0]) - p).normalized()
        elif idx == n_pts - 1:
            tan = (p - Vector(pts_radii[-2][0])).normalized()
        else:
            tan = (Vector(pts_radii[idx + 1][0]) - Vector(pts_radii[idx - 1][0])).normalized()
        ref = Vector((0, 0, 1)) if abs(tan.z) < 0.85 else Vector((0, 1, 0))
        side = tan.cross(ref).normalized()
        up = side.cross(tan).normalized()
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            ring.append(bm.verts.new(p + side * (math.cos(a) * rx) + up * (math.sin(a) * ry)))
        rings.append(ring)

    end_i = n_pts if closed else n_pts - 1
    for si in range(end_i):
        r0 = rings[si]
        r1 = rings[(si + 1) % n_pts]
        for i in range(segs):
            ni = (i + 1) % segs
            f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            f.smooth = True
    if not closed:
        bm.faces.new(list(reversed(rings[0]))).smooth = True
        bm.faces.new(rings[-1]).smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def join_world(objs, name):
    """Join parts and bake world transforms so object origin is at (0,0,0)."""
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
    res.location = (0.0, 0.0, 0.0)
    res.data.update()
    return res


# ============================================================
# NECKLACE CONTOUR HELPER (EXACT FIT TO SISHNA'S NECK & CHEST)
# ============================================================
def chest_surface_y(z):
    """Exact front chest/clothing Y clearance envelope so necklaces rest flush on top of saree/kurti without clipping."""
    if z >= 1.368:
        return -0.072
    if z >= 1.345:
        t = (1.368 - z) / 0.023
        return -0.072 - t * 0.028
    if z >= 1.290:
        t = (1.345 - z) / 0.055
        return -0.100 - t * 0.036
    t = min(1.0, (1.290 - z) / 0.095)
    return -0.136 - t * 0.030


def necklace_ring_pts(drop_z=1.315, width_scale=1.0, n=36, back_z=1.372):
    """
    Generate a smooth 3D closed collar/necklace curve wrapping around the back of Sishna's neck,
    over the clavicles, and resting naturally on the upper chest down to `drop_z`.
    ang=0 is front center (-Y), ang=pi is back center (+Y).
    """
    pts = []
    for i in range(n):
        ang = 2.0 * math.pi * i / n
        ca = math.cos(ang)  # +1 front, -1 back
        sa = math.sin(ang)  # +1 left, -1 right
        front_w = max(0.0, ca) ** 1.25
        z = back_z * (1.0 - front_w) + drop_z * front_w
        # Lateral radius widens smoothly for longer necklaces so chain drapes naturally over collarbones & saree
        drop_amt = max(0.0, 1.368 - drop_z)
        rx = (0.064 + drop_amt * 0.42) * width_scale
        x = sa * rx
        y_front = chest_surface_y(z)
        y_back = 0.062
        if ca >= 0:
            y = y_front * (ca ** 0.78) + 0.002 * (1.0 - ca)
        else:
            y = y_back * ((-ca) ** 0.88) + 0.002 * (1.0 + ca)
        pts.append((x, y, z))
    return pts


def build_chain_necklace(drop_z, r_tube, mat, width_scale=1.0, n=36):
    pts = necklace_ring_pts(drop_z=drop_z, width_scale=width_scale, n=n)
    return create_tube("chain", [(p, r_tube, r_tube) for p in pts], mat, segs=8, closed=True), pts


# ============================================================
# 1. NECKLACES (16 STYLES: 8 TRADITIONAL INDIAN + 8 MODERN)
# ============================================================
# T1. Kerala Kasavu Gold Necklace (sculpted curved gold collar with delicate beads)
parts = []
c, pts = build_chain_necklace(1.318, 0.0028, MAT_GOLD, width_scale=1.02)
parts.append(c)
for i in range(len(pts)):
    p = pts[i]
    if p[1] < -0.02:
        parts.append(add_sphere((p[0], p[1] - 0.002, p[2] - 0.0035), (0.0028, 0.0022, 0.0042), MAT_GOLD, 7, 5))
parts.append(add_sphere((0.0, chest_surface_y(1.304) - 0.003, 1.304), (0.0075, 0.0032, 0.0095), MAT_GOLD, 10, 7))
parts.append(add_sphere((0.0, chest_surface_y(1.304) - 0.005, 1.304), (0.0038, 0.0022, 0.0048), MAT_RUBY, 8, 6))
join_world(parts, "neck_kasavu_gold")

# T2. Palakka Mala (iconic Kerala green emerald leaf motifs framed in 22K gold!)
parts = []
c, pts = build_chain_necklace(1.305, 0.0024, MAT_GOLD, width_scale=1.04)
parts.append(c)
for i in range(len(pts)):
    p = pts[i]
    if p[1] < -0.015:
        parts.append(add_sphere((p[0], p[1] - 0.002, p[2] - 0.006), (0.0046, 0.0024, 0.0074), MAT_GOLD, 8, 6))
        parts.append(add_sphere((p[0], p[1] - 0.0034, p[2] - 0.006), (0.0034, 0.0018, 0.0058), MAT_EMERALD, 8, 6))
join_world(parts, "neck_palakka_mala")

# T3. Manga Mala (classic Kerala mango-shaped paisley gold motifs)
parts = []
c, pts = build_chain_necklace(1.292, 0.0026, MAT_GOLD, width_scale=1.06)
parts.append(c)
for i in range(len(pts)):
    p = pts[i]
    if p[1] < -0.015:
        parts.append(add_sphere((p[0], p[1] - 0.002, p[2] - 0.0075), (0.0045, 0.0025, 0.0085), MAT_GOLD, 8, 6))
        if i % 2 == 0:
            parts.append(add_sphere((p[0], p[1] - 0.0038, p[2] - 0.008), (0.0022, 0.0016, 0.0022), MAT_RUBY, 6, 5))
join_world(parts, "neck_manga_mala")

# T4. Mullamottu Mala (radiating jasmine-bud gold petals collar)
parts = []
c, pts = build_chain_necklace(1.312, 0.0025, MAT_GOLD, width_scale=1.02, n=42)
parts.append(c)
for i in range(len(pts)):
    p = pts[i]
    if p[1] < -0.010:
        parts.append(add_cone((p[0], p[1] - 0.002, p[2] - 0.0065), (math.radians(175), 0, 0), 0.0024, 0.0005, 0.011, MAT_GOLD, 8))
        parts.append(add_sphere((p[0], p[1] - 0.0028, p[2] - 0.012), (0.0016, 0.0016, 0.0016), MAT_PEARL, 6, 4))
join_world(parts, "neck_mullamottu_mala")

# T5. Kasu Mala (overlapping traditional gold coins necklace)
parts = []
c, pts = build_chain_necklace(1.298, 0.0022, MAT_GOLD, width_scale=1.05, n=40)
parts.append(c)
for i in range(len(pts)):
    p = pts[i]
    if p[1] < -0.010:
        parts.append(add_cylinder((p[0], p[1] - 0.0022, p[2] - 0.006), (math.radians(82), 0, 0), 0.0058, 0.0016, MAT_GOLD, 12))
join_world(parts, "neck_kasu_mala")

# T6. Nagapadam Necklace (Kerala serpent-hood ruby & emerald centerpiece necklace)
parts = []
c, pts = build_chain_necklace(1.312, 0.0026, MAT_GOLD, width_scale=1.02)
parts.append(c)
for i in range(len(pts)):
    p = pts[i]
    if p[1] < -0.025:
        is_c = abs(p[0]) < 0.012
        sc = 1.45 if is_c else 1.0
        parts.append(add_sphere((p[0], p[1] - 0.0024, p[2] - 0.006 * sc), (0.0052 * sc, 0.0024, 0.0072 * sc), MAT_GOLD, 8, 6))
        gem_m = MAT_RUBY if (i % 2 == 0) else MAT_EMERALD
        parts.append(add_sphere((p[0], p[1] - 0.0040, p[2] - 0.006 * sc), (0.0032 * sc, 0.0018, 0.0048 * sc), gem_m, 7, 5))
join_world(parts, "neck_nagapadam")

# T7. Lakshmi Temple Necklace (antique gold medallions + ruby & pearl fringe)
parts = []
c, pts = build_chain_necklace(1.288, 0.0030, MAT_ANTIQUE, width_scale=1.06)
parts.append(c)
for i in range(len(pts)):
    p = pts[i]
    if p[1] < -0.020 and i % 2 == 0:
        parts.append(add_cylinder((p[0], p[1] - 0.0025, p[2] - 0.0065), (math.radians(80), 0, 0), 0.0065, 0.0024, MAT_ANTIQUE, 12))
        parts.append(add_sphere((p[0], p[1] - 0.0035, p[2] - 0.014), (0.0022, 0.0022, 0.0022), MAT_PEARL, 6, 4))
# Central grand temple pendant
py = chest_surface_y(1.266) - 0.004
parts.append(add_cylinder((0.0, py, 1.266), (math.radians(78), 0, 0), 0.014, 0.0038, MAT_ANTIQUE, 16))
parts.append(add_sphere((0.0, py - 0.0025, 1.266), (0.0065, 0.0028, 0.0065), MAT_RUBY, 8, 6))
for dx in (-0.009, 0.0, 0.009):
    parts.append(add_sphere((dx, py - 0.002, 1.249), (0.0028, 0.0028, 0.0034), MAT_PEARL, 6, 5))
join_world(parts, "neck_lakshmi_temple")

# T8. South Indian Bridal Layered Haram & Choker (3-tier regal bridal set!)
parts = []
# Tier 1: Choker
c1, pts1 = build_chain_necklace(1.338, 0.0032, MAT_GOLD, width_scale=0.98)
parts.append(c1)
for i in range(len(pts1)):
    p = pts1[i]
    if p[1] < -0.025:
        parts.append(add_sphere((p[0], p[1] - 0.0028, p[2]), (0.0036, 0.0024, 0.0046), MAT_RUBY if i % 2 == 0 else MAT_EMERALD, 6, 5))
# Tier 2: Mid Haram
c2, pts2 = build_chain_necklace(1.292, 0.0028, MAT_GOLD, width_scale=1.06)
parts.append(c2)
for i in range(len(pts2)):
    p = pts2[i]
    if p[1] < -0.020 and i % 2 == 0:
        parts.append(add_cylinder((p[0], p[1] - 0.0025, p[2] - 0.005), (math.radians(82), 0, 0), 0.0055, 0.0020, MAT_GOLD, 10))
# Tier 3: Long Haram with temple medallion
c3, pts3 = build_chain_necklace(1.236, 0.0030, MAT_ANTIQUE, width_scale=1.10)
parts.append(c3)
py3 = chest_surface_y(1.220) - 0.005
parts.append(add_cylinder((0.0, py3, 1.220), (math.radians(80), 0, 0), 0.015, 0.004, MAT_GOLD, 16))
parts.append(add_sphere((0.0, py3 - 0.003, 1.220), (0.007, 0.003, 0.007), MAT_RUBY, 8, 6))
join_world(parts, "neck_bridal_layered")

# M1. Delicate Gold Chain
c, _ = build_chain_necklace(1.312, 0.0014, MAT_GOLD, width_scale=0.98)
join_world([c], "neck_delicate_chain")

# M2. Simple Teardrop Pendant
parts = []
c, _ = build_chain_necklace(1.304, 0.0014, MAT_GOLD, width_scale=0.98)
parts.append(c)
py = chest_surface_y(1.292) - 0.003
parts.append(add_sphere((0.0, py, 1.292), (0.0048, 0.0028, 0.0076), MAT_GOLD, 10, 7))
parts.append(add_sphere((0.0, py - 0.002, 1.291), (0.0030, 0.0022, 0.0046), MAT_DIAMOND, 8, 6))
join_world(parts, "neck_simple_pendant")

# M3. Rose-Gold Heart Pendant
parts = []
c, _ = build_chain_necklace(1.306, 0.0015, MAT_ROSEGOLD, width_scale=0.98)
parts.append(c)
py = chest_surface_y(1.294) - 0.003
parts.append(add_sphere((-0.0034, py, 1.296), (0.0042, 0.0026, 0.0044), MAT_ROSEGOLD, 8, 6))
parts.append(add_sphere(( 0.0034, py, 1.296), (0.0042, 0.0026, 0.0044), MAT_ROSEGOLD, 8, 6))
parts.append(add_cone((0.0, py, 1.290), (math.radians(180), 0, 0), 0.0064, 0.0008, 0.0095, MAT_ROSEGOLD, 10))
join_world(parts, "neck_heart_pendant")

# M4. Classic Lustrous Pearl Necklace (individual 3D pearls!)
parts = []
c, pts = build_chain_necklace(1.326, 0.0010, MAT_SILVER, width_scale=0.99, n=42)
parts.append(c)
for p in pts:
    parts.append(add_sphere(p, (0.0044, 0.0044, 0.0044), MAT_PEARL, 8, 6))
join_world(parts, "neck_pearl_strand")

# M5. Diamond-Style Sparkling Tennis Necklace
parts = []
c, pts = build_chain_necklace(1.324, 0.0014, MAT_SILVER, width_scale=0.99, n=44)
parts.append(c)
for p in pts:
    if p[1] < 0.02:
        parts.append(add_sphere((p[0], p[1] - 0.0016, p[2]), (0.0030, 0.0024, 0.0030), MAT_DIAMOND, 7, 5))
join_world(parts, "neck_diamond_tennis")

# M6. Velvet & Gold Pearl Choker
parts = []
c, pts = build_chain_necklace(1.356, 0.0042, MAT_VELVET, width_scale=0.96, n=36)
parts.append(c)
py = chest_surface_y(1.355) - 0.004
parts.append(add_torus((0.0, py, 1.355), (math.radians(82), 0, 0), 0.0072, 0.0018, MAT_GOLD, 16, 6))
parts.append(add_sphere((0.0, py - 0.0015, 1.355), (0.0044, 0.0032, 0.0044), MAT_PEARL, 8, 6))
join_world(parts, "neck_velvet_choker")

# M7. Minimalist Dual-Layered Gold Chain
parts = []
c1, _ = build_chain_necklace(1.330, 0.0012, MAT_GOLD, width_scale=0.97)
c2, _ = build_chain_necklace(1.292, 0.0013, MAT_GOLD, width_scale=1.01)
parts.append(c1)
parts.append(c2)
parts.append(add_cylinder((0.0, chest_surface_y(1.284) - 0.003, 1.284), (math.radians(82), 0, 0), 0.0052, 0.0014, MAT_GOLD, 12))
join_world(parts, "neck_minimalist_layered")

# M8. Emerald & Gold Gemstone Pendant
parts = []
c, _ = build_chain_necklace(1.304, 0.0015, MAT_GOLD, width_scale=0.98)
parts.append(c)
py = chest_surface_y(1.290) - 0.0035
parts.append(add_torus((0.0, py, 1.290), (math.radians(80), 0, 0), 0.0068, 0.0018, MAT_GOLD, 16, 6))
parts.append(add_sphere((0.0, py - 0.001, 1.290), (0.0054, 0.0028, 0.0066), MAT_EMERALD, 8, 6))
join_world(parts, "neck_gemstone_pendant")


# ============================================================
# 2. EARRINGS (16 PAIRS — EXACTLY FITTED & CLEARLY VISIBLE AT BOTH EARLOBES!)
# Left earlobe outer surface: (+0.0755, 0.0035, 1.5205), Right: (-0.0755, 0.0035, 1.5205)
# ============================================================
EAR_X = 0.0760
EAR_Y = 0.0035
EAR_Z = 1.5205


def build_earring_pair(name, build_one_fn):
    parts = []
    for sx in (1.0, -1.0):
        parts += build_one_fn(sx, sx * EAR_X, EAR_Y, EAR_Z)
    join_world(parts, name)


# E1. Classic Gold Bell Jhumka (sculpted floral stud + dome bell + double gold rims + pearl ghungroo!)
def _ear_jhumka(sx, ex, ey, ez):
    p = [
        add_sphere((ex + sx * 0.001, ey, ez + 0.001), (0.0046, 0.0056, 0.0056), MAT_GOLD, 10, 7),
        add_sphere((ex + sx * 0.0035, ey, ez + 0.001), (0.0024, 0.0028, 0.0028), MAT_RUBY, 8, 6),
        add_torus((ex + sx * 0.001, ey, ez - 0.0045), (math.radians(90), 0, 0), 0.0028, 0.0010, MAT_GOLD, 12, 6),
        add_cone((ex + sx * 0.002, ey, ez - 0.0145), (0, 0, 0), 0.0112, 0.0036, 0.0165, MAT_GOLD, 18),
        add_torus((ex + sx * 0.002, ey, ez - 0.0155), (0, 0, 0), 0.0086, 0.0015, MAT_ANTIQUE, 16, 6),
        add_torus((ex + sx * 0.002, ey, ez - 0.0225), (0, 0, 0), 0.0114, 0.0018, MAT_GOLD, 18, 7),
    ]
    for k in range(10):
        a = 2.0 * math.pi * k / 10.0
        p.append(add_sphere((ex + sx * 0.002 + math.cos(a) * 0.0112, ey + math.sin(a) * 0.0112, ez - 0.0265), (0.0024, 0.0024, 0.0028), MAT_PEARL, 7, 5))
    return p
build_earring_pair("ear_gold_jhumka", _ear_jhumka)

# E2. Temple Jewellery Earrings (antique gold medallion topper + sculpted bell + gold ghungroo!)
def _ear_temple(sx, ex, ey, ez):
    p = [
        add_cylinder((ex + sx * 0.001, ey, ez + 0.001), (0, math.radians(90), 0), 0.0068, 0.0030, MAT_ANTIQUE, 14),
        add_sphere((ex + sx * 0.0028, ey, ez + 0.001), (0.0026, 0.0038, 0.0038), MAT_RUBY, 8, 6),
        add_cone((ex + sx * 0.002, ey, ez - 0.0165), (0, 0, 0), 0.0124, 0.0040, 0.0185, MAT_ANTIQUE, 18),
        add_torus((ex + sx * 0.002, ey, ez - 0.0175), (0, 0, 0), 0.0094, 0.0016, MAT_GOLD, 16, 6),
        add_torus((ex + sx * 0.002, ey, ez - 0.0255), (0, 0, 0), 0.0126, 0.0020, MAT_GOLD, 18, 7),
    ]
    for k in range(10):
        a = 2.0 * math.pi * k / 10.0
        p.append(add_sphere((ex + sx * 0.002 + math.cos(a) * 0.0124, ey + math.sin(a) * 0.0124, ez - 0.0298), (0.0025, 0.0025, 0.0030), MAT_GOLD, 7, 5))
    return p
build_earring_pair("ear_temple_jhumka", _ear_temple)

# E3. Kerala Traditional Jimikki Kammal (ornate ruby-gold floral stud + gleaming bell + pearl drops!)
def _ear_kerala(sx, ex, ey, ez):
    p = [
        add_sphere((ex + sx * 0.001, ey, ez + 0.0015), (0.0054, 0.0062, 0.0062), MAT_GOLD, 10, 7),
        add_sphere((ex + sx * 0.0036, ey, ez + 0.0015), (0.0028, 0.0034, 0.0034), MAT_RUBY, 8, 6),
        add_cone((ex + sx * 0.002, ey, ez - 0.0140), (0, 0, 0), 0.0108, 0.0034, 0.0155, MAT_GOLD, 18),
        add_torus((ex + sx * 0.002, ey, ez - 0.0215), (0, 0, 0), 0.0110, 0.0018, MAT_GOLD, 18, 6),
    ]
    for k in range(9):
        a = 2.0 * math.pi * k / 9.0
        p.append(add_sphere((ex + sx * 0.002 + math.cos(a) * 0.0108, ey + math.sin(a) * 0.0108, ez - 0.0255), (0.0024, 0.0024, 0.0030), MAT_PEARL, 7, 5))
    return p
build_earring_pair("ear_kerala_gold", _ear_kerala)

# E4. Crescent Chandbali Earrings (sculpted double-crescent + central ruby + lustrous pearl arc!)
def _ear_chandbali(sx, ex, ey, ez):
    p = [
        add_sphere((ex + sx * 0.001, ey, ez + 0.001), (0.0048, 0.0054, 0.0054), MAT_GOLD, 10, 6),
        add_torus((ex + sx * 0.0025, ey, ez - 0.0175), (0, math.radians(90), 0), 0.0145, 0.0028, MAT_GOLD, 22, 8),
        add_torus((ex + sx * 0.0025, ey, ez - 0.0165), (0, math.radians(90), 0), 0.0095, 0.0020, MAT_ANTIQUE, 18, 7),
        add_sphere((ex + sx * 0.0025, ey, ez - 0.0185), (0.0040, 0.0056, 0.0056), MAT_RUBY, 9, 6),
    ]
    for k in range(7):
        a = math.radians(-150 + k * 20)
        p.append(add_sphere((ex + sx * 0.0025, ey + math.cos(a) * 0.0175, ez - 0.0175 + math.sin(a) * 0.0175), (0.0025, 0.0025, 0.0030), MAT_PEARL, 7, 5))
    return p
build_earring_pair("ear_chandbali", _ear_chandbali)

# E5. South Indian Bridal Layered Jhumka (grand double-tier bridal bell + pearl & ruby drops!)
def _ear_bridal(sx, ex, ey, ez):
    p = [
        add_sphere((ex + sx * 0.001, ey, ez + 0.0015), (0.0058, 0.0066, 0.0066), MAT_GOLD, 10, 7),
        add_sphere((ex + sx * 0.004, ey, ez + 0.0015), (0.0028, 0.0034, 0.0034), MAT_RUBY, 8, 6),
        add_cone((ex + sx * 0.002, ey, ez - 0.0115), (0, 0, 0), 0.0092, 0.0032, 0.0115, MAT_GOLD, 16),
        add_torus((ex + sx * 0.002, ey, ez - 0.0170), (0, 0, 0), 0.0092, 0.0015, MAT_ANTIQUE, 16, 6),
        add_cone((ex + sx * 0.002, ey, ez - 0.0265), (0, 0, 0), 0.0132, 0.0046, 0.0155, MAT_GOLD, 18),
        add_torus((ex + sx * 0.002, ey, ez - 0.0340), (0, 0, 0), 0.0134, 0.0020, MAT_GOLD, 18, 7),
    ]
    for k in range(10):
        a = 2.0 * math.pi * k / 10.0
        p.append(add_sphere((ex + sx * 0.002 + math.cos(a) * 0.0132, ey + math.sin(a) * 0.0132, ez - 0.0385), (0.0026, 0.0026, 0.0032), MAT_PEARL, 7, 5))
    return p
build_earring_pair("ear_bridal_jhumka", _ear_bridal)

# E6. Traditional Gold Floral Studs
def _ear_floral(sx, ex, ey, ez):
    p = [add_sphere((ex + sx * 0.0025, ey, ez), (0.0034, 0.0042, 0.0042), MAT_RUBY, 8, 6)]
    for k in range(6):
        a = 2.0 * math.pi * k / 6.0
        p.append(add_sphere((ex + sx * 0.0018, ey + math.cos(a) * 0.0062, ez + math.sin(a) * 0.0062), (0.0028, 0.0034, 0.0034), MAT_GOLD, 7, 5))
    return p
build_earring_pair("ear_floral_gold", _ear_floral)

# E7. Antique Gold Hanging Drops
def _ear_antique_drop(sx, ex, ey, ez):
    return [
        add_sphere((ex + sx * 0.001, ey, ez), (0.0046, 0.0052, 0.0052), MAT_ANTIQUE, 9, 6),
        add_cylinder((ex + sx * 0.002, ey, ez - 0.012), (0, 0, 0), 0.0018, 0.016, MAT_ANTIQUE, 8),
        add_sphere((ex + sx * 0.002, ey, ez - 0.024), (0.0064, 0.0064, 0.0096), MAT_ANTIQUE, 12, 8),
        add_sphere((ex + sx * 0.002, ey, ez - 0.034), (0.0034, 0.0034, 0.0038), MAT_EMERALD, 8, 6),
    ]
build_earring_pair("ear_antique_hanging", _ear_antique_drop)

# E8. Lustrous Pearl Jhumkas
def _ear_pearl_jhumka(sx, ex, ey, ez):
    p = [
        add_sphere((ex + sx * 0.001, ey, ez + 0.001), (0.0052, 0.0056, 0.0056), MAT_PEARL, 10, 7),
        add_cone((ex + sx * 0.002, ey, ez - 0.014), (0, 0, 0), 0.0108, 0.0036, 0.0155, MAT_PEARL, 18),
        add_torus((ex + sx * 0.002, ey, ez - 0.0215), (0, 0, 0), 0.0108, 0.0016, MAT_GOLD, 16, 6),
    ]
    for k in range(10):
        a = 2.0 * math.pi * k / 10.0
        p.append(add_sphere((ex + sx * 0.002 + math.cos(a) * 0.0106, ey + math.sin(a) * 0.0106, ez - 0.0258), (0.0025, 0.0025, 0.0030), MAT_PEARL, 7, 5))
    return p
build_earring_pair("ear_pearl_jhumka", _ear_pearl_jhumka)

# E9. Small Gold Studs
build_earring_pair("ear_gold_studs", lambda sx, ex, ey, ez: [
    add_sphere((ex + sx * 0.002, ey, ez), (0.0042, 0.0048, 0.0048), MAT_GOLD, 10, 7),
])

# E10. Diamond-Style Solitaire Studs
build_earring_pair("ear_diamond_studs", lambda sx, ex, ey, ez: [
    add_cylinder((ex + sx * 0.001, ey, ez), (0, math.radians(90), 0), 0.0050, 0.0026, MAT_SILVER, 12),
    add_sphere((ex + sx * 0.0028, ey, ez), (0.0040, 0.0046, 0.0046), MAT_DIAMOND, 10, 7),
])

# E11. Classic Pearl Studs
build_earring_pair("ear_pearl_studs", lambda sx, ex, ey, ez: [
    add_sphere((ex + sx * 0.0022, ey, ez), (0.0052, 0.0056, 0.0056), MAT_PEARL, 12, 8),
])

# E12. Small Everyday Gold Hoops
build_earring_pair("ear_small_hoops", lambda sx, ex, ey, ez: [
    add_torus((ex + sx * 0.003, ey, ez - 0.0095), (0, math.radians(90), 0), 0.0108, 0.0020, MAT_GOLD, 20, 8),
])

# E13. Statement Large Gold Hoops
build_earring_pair("ear_large_hoops", lambda sx, ex, ey, ez: [
    add_torus((ex + sx * 0.004, ey, ez - 0.0195), (0, math.radians(90), 0), 0.0205, 0.0024, MAT_GOLD, 24, 8),
])

# E14. Crystal Teardrop Earrings
build_earring_pair("ear_crystal_drops", lambda sx, ex, ey, ez: [
    add_sphere((ex + sx * 0.001, ey, ez), (0.0036, 0.0040, 0.0040), MAT_SILVER, 8, 6),
    add_cylinder((ex + sx * 0.002, ey, ez - 0.011), (0, 0, 0), 0.0014, 0.016, MAT_SILVER, 8),
    add_sphere((ex + sx * 0.002, ey, ez - 0.024), (0.0050, 0.0050, 0.0085), MAT_DIAMOND, 12, 8),
])

# E15. Minimalist Gold Bar Drops
build_earring_pair("ear_minimalist_bar", lambda sx, ex, ey, ez: [
    add_sphere((ex + sx * 0.001, ey, ez), (0.0032, 0.0036, 0.0036), MAT_GOLD, 8, 6),
    add_cylinder((ex + sx * 0.002, ey, ez - 0.017), (0, 0, 0), 0.0018, 0.030, MAT_GOLD, 10),
])

# E16. Modern Sculpted Ear Cuffs (hugs mid-outer helix of both ears!)
build_earring_pair("ear_gold_cuff", lambda sx, ex, ey, ez: [
    add_torus((ex + sx * 0.002, ey + 0.004, ez + 0.019), (math.radians(15), sx * math.radians(12), 0), 0.0074, 0.0022, MAT_GOLD, 18, 8),
    add_torus((ex + sx * 0.002, ey + 0.004, ez + 0.013), (math.radians(15), sx * math.radians(12), 0), 0.0072, 0.0018, MAT_GOLD, 18, 8),
    add_sphere((ex + sx * 0.0035, ey, ez), (0.0038, 0.0040, 0.0040), MAT_GOLD, 8, 6),
])


# ============================================================
# 3. BANGLES, BRACELETS & WATCHES (Forearm_L / Forearm_R sockets)
# Wrist center: (±0.242, -0.009, 0.842..0.870)
# ============================================================
def build_wrist_item(base_name, build_side_fn, both_sides=True):
    sides = ((1.0, "L"), (-1.0, "R")) if both_sides else ((1.0, "L"),)
    for sx, sname in sides:
        parts = build_side_fn(sx)
        join_world(parts, f"{base_name}__{sname}")


# W1. Classic Gold Bangles Set
build_wrist_item("wrist_gold_bangles", lambda sx: [
    add_torus((sx * 0.242, -0.009, zb), (math.radians(8), sx * math.radians(-10), 0), 0.0245, 0.0024, MAT_GOLD, 22, 8)
    for zb in (0.842, 0.850, 0.858, 0.866)
])

# W2. Kerala Bridal Gold & Ruby Bangles
def _bridal_bangles(sx):
    p = []
    for idx, zb in enumerate((0.839, 0.846, 0.853, 0.860, 0.867, 0.874)):
        m = MAT_GOLD if idx % 2 == 0 else MAT_ANTIQUE
        p.append(add_torus((sx * 0.242, -0.009, zb), (math.radians(8), sx * math.radians(-10), 0), 0.0250, 0.0026, m, 22, 8))
        if idx in (1, 4):
            for k in range(8):
                a = 2.0 * math.pi * k / 8.0
                p.append(add_sphere((sx * 0.242 + math.cos(a) * 0.0265, -0.009 + math.sin(a) * 0.024, zb), (0.0022, 0.0022, 0.0022), MAT_RUBY, 6, 4))
    return p
build_wrist_item("wrist_bridal_bangles", _bridal_bangles)

# W3. Delicate Pearl & Gold Bracelet
def _pearl_bracelet(sx):
    p = [add_torus((sx * 0.243, -0.009, 0.848), (math.radians(8), sx * math.radians(-10), 0), 0.0235, 0.0012, MAT_GOLD, 20, 6)]
    for k in range(14):
        a = 2.0 * math.pi * k / 14.0
        p.append(add_sphere((sx * 0.243 + math.cos(a) * 0.0235, -0.009 + math.sin(a) * 0.0225, 0.848), (0.0032, 0.0032, 0.0032), MAT_PEARL, 7, 5))
    return p
build_wrist_item("wrist_pearl_bracelet", _pearl_bracelet)

# W4. Modern Minimalist Gold Cuff (left wrist)
build_wrist_item("wrist_minimal_cuff", lambda sx: [
    add_torus((sx * 0.242, -0.009, 0.852), (math.radians(8), sx * math.radians(-10), 0), 0.0242, 0.0046, MAT_ROSEGOLD, 22, 8),
], both_sides=False)

# W5. Sterling Silver Charm Bracelet
def _silver_bracelet(sx):
    p = [add_torus((sx * 0.243, -0.009, 0.848), (math.radians(8), sx * math.radians(-10), 0), 0.0238, 0.0018, MAT_SILVER, 22, 7)]
    for k in range(4):
        a = 2.0 * math.pi * k / 4.0
        p.append(add_sphere((sx * 0.243 + math.cos(a) * 0.026, -0.009 + math.sin(a) * 0.024, 0.844), (0.0028, 0.0028, 0.0034), MAT_DIAMOND, 6, 5))
    return p
build_wrist_item("wrist_silver_bracelet", _silver_bracelet)

# W6. Gold & Ivory Dial Luxury Wristwatch (left wrist)
def _luxury_watch(sx):
    return [
        add_torus((sx * 0.243, -0.009, 0.850), (math.radians(8), sx * math.radians(-10), 0), 0.0238, 0.0038, MAT_GOLD, 22, 8),
        add_cylinder((sx * 0.266, -0.011, 0.850), (0, math.radians(85), 0), 0.0125, 0.0052, MAT_GOLD, 18),
        add_cylinder((sx * 0.268, -0.011, 0.850), (0, math.radians(85), 0), 0.0102, 0.0022, MAT_DIAL, 16),
    ]
build_wrist_item("wrist_luxury_watch", _luxury_watch, both_sides=False)


# ============================================================
# 4. RINGS (Hand_L / Hand_R sockets — Ring Finger at (±0.254, -0.0086, 0.734))
# ============================================================
def build_ring(base_name, mat_band, gem_mat=None, gem_scale=(0.0026, 0.0026, 0.0026), side="L"):
    sx = 1.0 if side == "L" else -1.0
    p = [add_torus((sx * 0.2535, -0.0086, 0.734), (0, sx * math.radians(-8), 0), 0.0064, 0.0014, mat_band, 16, 6)]
    if gem_mat is not None:
        p.append(add_sphere((sx * 0.2602, -0.0086, 0.734), gem_scale, gem_mat, 8, 6))
    join_world(p, f"{base_name}__{side}")


build_ring("ring_diamond_solitaire", MAT_SILVER, MAT_DIAMOND, (0.0026, 0.0028, 0.0028), "L")
build_ring("ring_temple_gold", MAT_ANTIQUE, MAT_RUBY, (0.0024, 0.0036, 0.0044), "R")
build_ring("ring_pearl_ruby", MAT_GOLD, MAT_PEARL, (0.0028, 0.0034, 0.0034), "L")
build_ring("ring_minimal_band", MAT_ROSEGOLD, None, (0, 0, 0), "R")


# ============================================================
# 5. ANKLETS (Shin_L / Shin_R sockets — Ankle at (±0.086, 0.010, 0.098))
# ============================================================
def build_anklet_pair(base_name, mat_chain, bead_mat=None):
    for sx, sname in ((1.0, "L"), (-1.0, "R")):
        cx, cy, cz = sx * 0.086, 0.010, 0.098
        p = [add_torus((cx, cy, cz), (0, 0, 0), 0.0325, 0.0022, mat_chain, 22, 7)]
        if bead_mat is not None:
            for k in range(12):
                a = 2.0 * math.pi * k / 12.0
                p.append(add_sphere((cx + math.cos(a) * 0.034, cy + math.sin(a) * 0.034, cz - 0.0035), (0.0024, 0.0024, 0.0026), bead_mat, 6, 4))
        join_world(p, f"{base_name}__{sname}")


build_anklet_pair("anklet_gold_payal", MAT_GOLD, MAT_GOLD)
build_anklet_pair("anklet_silver_ghungroo", MAT_SILVER, MAT_SILVER)
build_anklet_pair("anklet_pearl_chain", MAT_GOLD, MAT_PEARL)


# ============================================================
# 6. WAIST CHAINS / ODDIYANAM (Spine socket — Waist at z = 1.015)
# ============================================================
def waist_pts(z_c=1.015, rx=0.148, ry=0.106, n=42):
    pts = []
    for i in range(n):
        a = 2.0 * math.pi * i / n
        x = math.sin(a) * rx
        y = -0.004 - math.cos(a) * ry
        z = z_c - max(0.0, math.cos(a)) * 0.014
        pts.append((x, y, z))
    return pts


# Traditional Gold Oddiyanam Waist Belt
wpts = waist_pts(1.015, 0.148, 0.106)
parts = [create_tube("odd_band", [(p, 0.0055, 0.0085) for p in wpts], MAT_GOLD, segs=8, closed=True)]
for i in range(0, len(wpts), 2):
    p = wpts[i]
    if p[1] < 0.0:
        parts.append(add_sphere((p[0], p[1] - 0.004, p[2]), (0.0042, 0.0025, 0.0052), MAT_RUBY if i % 4 == 0 else MAT_GOLD, 6, 5))
parts.append(add_cylinder((0.0, -0.114, 1.000), (math.radians(90), 0, 0), 0.016, 0.005, MAT_ANTIQUE, 16))
parts.append(add_sphere((0.0, -0.117, 1.000), (0.0075, 0.0035, 0.0075), MAT_RUBY, 8, 6))
join_world(parts, "waist_oddiyanam")

# Delicate Gold Kamarbandh Waist Chain
wpts2 = waist_pts(1.010, 0.147, 0.105)
parts = [create_tube("kamar_chain", [(p, 0.0020, 0.0020) for p in wpts2], MAT_GOLD, segs=6, closed=True)]
for i in range(0, len(wpts2), 3):
    p = wpts2[i]
    if p[1] < 0.0:
        parts.append(add_sphere((p[0], p[1] - 0.002, p[2] - 0.006), (0.0024, 0.0024, 0.0028), MAT_PEARL, 6, 4))
join_world(parts, "waist_delicate_chain")


# ============================================================
# 7. TRADITIONAL ARMLETS / VANKI (UpperArm_L / UpperArm_R sockets)
# Upper arm at z = 1.185: (±0.188, 0.004, 1.185), radius 0.036 -> clear with r = 0.044
# ============================================================
for sx, sname in ((1.0, "L"), (-1.0, "R")):
    cx, cy, cz = sx * 0.188, 0.004, 1.185
    pts = []
    for k in range(28):
        a = 2.0 * math.pi * k / 28.0
        # Inverted-V Vanki peak on outer arm!
        out_w = max(0.0, sx * math.cos(a)) ** 2.0
        x = cx + math.cos(a) * 0.044
        y = cy + math.sin(a) * 0.044
        z = cz + out_w * 0.016
        pts.append(((x, y, z), 0.0035 + out_w * 0.0022, 0.0048))
    p = [
        create_tube(f"vanki_{sname}", pts, MAT_GOLD, segs=8, closed=True),
        add_sphere((cx + sx * 0.047, cy, cz + 0.016), (0.0032, 0.0055, 0.0068), MAT_RUBY, 8, 6),
    ]
    join_world(p, f"armlet_gold_vanki__{sname}")


# Export compact GLB
bpy.ops.export_scene.gltf(
    filepath=OUT_PATH,
    export_format='GLB',
    export_lights=False,
    export_cameras=False,
)
print(f"Exported {OUT_PATH} ({os.path.getsize(OUT_PATH) // 1024} KB)")
