"""
Build shared architectural & fantasy palace hero props (assets/models/palace_props.glb)
using UV-projected PBR textures for both the Login Screen (Ref B) and Main Lobby (Ref C).
Upgraded: smooth curved archways with hanging lanterns & flowering vines, ornate 3-tier
fountains, feathery curved palm trees, lush flowering garden hedges, arched stone bridge,
marble garden bench, Arabian/palace domes, and detailed fairytale castle.
"""
import bpy
import bmesh
import math
import os
import shutil
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)

TEX_DIR = "/workspace/assets/textures"
TMP_TEX = "/tmp/palace_tex"
os.makedirs(TMP_TEX, exist_ok=True)
for fn in ("marble_floor.png", "palace_stone.png", "foliage_flowers.png"):
    src = os.path.join(TEX_DIR, fn)
    if os.path.exists(src):
        shutil.copy2(src, os.path.join(TMP_TEX, fn))


def load_tex(fn):
    p = os.path.join(TMP_TEX, fn)
    if not os.path.exists(p):
        return None
    img = bpy.data.images.load(p, check_existing=True)
    img.pack()
    return img


def make_mat(name, color, roughness=0.5, metallic=0.0, tex=None, uv_scale=1.0, emission=None, em_str=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = em_str
    if tex:
        img = load_tex(tex)
        if img:
            tc = nt.nodes.new("ShaderNodeTexCoord")
            mp = nt.nodes.new("ShaderNodeMapping")
            mp.inputs["Scale"].default_value = (uv_scale, uv_scale, uv_scale)
            tn = nt.nodes.new("ShaderNodeTexImage")
            tn.image = img
            nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])
            nt.links.new(mp.outputs["Vector"], tn.inputs["Vector"])
            nt.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


MAT_MARBLE = make_mat("Palace_Marble", (0.94, 0.90, 0.84), roughness=0.24, tex="marble_floor.png", uv_scale=1.6)
MAT_STONE = make_mat("Palace_Stone", (0.88, 0.82, 0.74), roughness=0.46, tex="palace_stone.png", uv_scale=1.8)
MAT_GOLD = make_mat("Palace_Gold", (0.92, 0.74, 0.32), roughness=0.22, metallic=0.88)
MAT_LANTERN_GLOW = make_mat("Palace_LanternGlow", (1.0, 0.84, 0.50), roughness=0.22, emission=(1.0, 0.72, 0.32), em_str=2.1)
MAT_DARK_BRASS = make_mat("Palace_Brass", (0.26, 0.20, 0.14), roughness=0.35, metallic=0.84)
MAT_WATER = make_mat("Palace_Water", (0.22, 0.58, 0.70), roughness=0.06, metallic=0.15, emission=(0.08, 0.24, 0.32), em_str=0.4)
MAT_TRUNK = make_mat("Palm_Trunk", (0.34, 0.24, 0.16), roughness=0.80)
MAT_FROND = make_mat("Palm_Frond", (0.14, 0.34, 0.16), roughness=0.52)
MAT_FOLIAGE = make_mat("Garden_Foliage", (0.95, 0.95, 0.95), roughness=0.68, tex="foliage_flowers.png", uv_scale=2.2)
MAT_FLOWER_PINK = make_mat("Flower_Pink", (0.92, 0.38, 0.62), roughness=0.55, emission=(0.25, 0.08, 0.16), em_str=0.35)
MAT_FLOWER_GOLD = make_mat("Flower_Gold", (0.96, 0.78, 0.28), roughness=0.55, emission=(0.25, 0.18, 0.05), em_str=0.3)
MAT_WICKER = make_mat("Sofa_Wicker", (0.48, 0.35, 0.23), roughness=0.74)
MAT_CUSHION = make_mat("Sofa_Cushion", (0.94, 0.90, 0.82), roughness=0.68)
MAT_BALLOON_A = make_mat("Balloon_Pink", (0.90, 0.44, 0.62), roughness=0.40, emission=(0.45, 0.18, 0.28), em_str=0.65)
MAT_BALLOON_B = make_mat("Balloon_Gold", (0.96, 0.78, 0.34), roughness=0.36, emission=(0.55, 0.40, 0.12), em_str=0.65)
MAT_BALLOON_C = make_mat("Balloon_Teal", (0.36, 0.68, 0.84), roughness=0.40, emission=(0.16, 0.32, 0.44), em_str=0.60)
MAT_CASTLE_ROOF = make_mat("Castle_Roof", (0.24, 0.34, 0.64), roughness=0.34, metallic=0.28)
MAT_CASTLE_WALL = make_mat("Castle_Wall", (0.86, 0.78, 0.72), roughness=0.48, tex="palace_stone.png", uv_scale=2.2)
MAT_CASTLE_WIN = make_mat("Castle_Window", (1.0, 0.80, 0.42), roughness=0.22, emission=(1.0, 0.72, 0.30), em_str=1.7)
MAT_DOME_TEAL = make_mat("Dome_Teal", (0.34, 0.50, 0.58), roughness=0.32, metallic=0.30)


def apply_box_uv(obj, scale=0.6):
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                loop[uv].uv = (co.x * scale, co.y * scale)
            elif ax >= ay:
                loop[uv].uv = (co.y * scale, co.z * scale)
            else:
                loop[uv].uv = (co.x * scale, co.z * scale)
    bm.to_mesh(mesh)
    bm.free()


def finish_group(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    res = bpy.context.view_layer.objects.active
    res.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    min_z = min(v.co.z for v in res.data.vertices)
    for v in res.data.vertices:
        v.co.z -= min_z
    res.location = (0, 0, 0)
    apply_box_uv(res, 0.55)
    for p in res.data.polygons:
        p.use_smooth = True
    return res


def lathe_mesh(name, profile_rz, mat, segs=24, loc=(0, 0, 0)):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    rings = []
    for r, z in profile_rz:
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((rings[k][i], rings[k][ni], rings[k + 1][ni], rings[k + 1][i])).smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    obj.location = loc
    return obj


# ============================================================
# 1. TIERED MARBLE FOUNTAIN (Reference C)
# ============================================================
f_parts = []
f_parts.append(lathe_mesh("f_rim", [
    (1.75, 0.0), (1.84, 0.14), (1.78, 0.44), (1.88, 0.52), (1.60, 0.52), (1.56, 0.08), (0.05, 0.08)
], MAT_MARBLE, segs=32))
bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=1.58, depth=0.05, location=(0, 0, 0.38))
fw = bpy.context.active_object
fw.data.materials.append(MAT_WATER)
f_parts.append(fw)
f_parts.append(lathe_mesh("f_pedestal", [
    (0.48, 0.08), (0.36, 0.55), (0.28, 0.98), (1.06, 1.22), (1.12, 1.32), (0.94, 1.30), (0.25, 1.14),
    (0.21, 1.72), (0.74, 1.94), (0.78, 2.02), (0.64, 2.00), (0.17, 1.86),
    (0.15, 2.34), (0.42, 2.48), (0.44, 2.55), (0.30, 2.52), (0.11, 2.42),
    (0.09, 2.74), (0.02, 2.94)
], MAT_MARBLE, segs=28))
fountain_obj = finish_group(f_parts, "prop_fountain")


# ============================================================
# 2. CARVED MARBLE BALUSTRADE SECTION WITH PIER & PLANTER
# ============================================================
b_parts = []
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.13))
plinth = bpy.context.active_object
plinth.scale = (2.6, 0.34, 0.26)
plinth.data.materials.append(MAT_MARBLE)
b_parts.append(plinth)

bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.98))
rail = bpy.context.active_object
rail.scale = (2.68, 0.38, 0.14)
rail.data.materials.append(MAT_MARBLE)
b_parts.append(rail)

for i in range(6):
    bx = -1.0 + i * 0.40
    bal = lathe_mesh(f"bal_{i}", [
        (0.078, 0.25), (0.054, 0.34), (0.098, 0.52), (0.048, 0.74), (0.070, 0.86), (0.078, 0.92)
    ], MAT_MARBLE, segs=14, loc=(bx, 0, 0))
    b_parts.append(bal)

# End pier post
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(1.32, 0, 0.56))
pier = bpy.context.active_object
pier.scale = (0.42, 0.42, 1.12)
pier.data.materials.append(MAT_MARBLE)
b_parts.append(pier)
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(1.32, 0, 1.15))
pcap = bpy.context.active_object
pcap.scale = (0.48, 0.48, 0.08)
pcap.data.materials.append(MAT_MARBLE)
b_parts.append(pcap)
balustrade_obj = finish_group(b_parts, "prop_balustrade")


# ============================================================
# 3. ORNATE PALACE ARCHWAY COLONNADE WITH LANTERN & HANGING VINES
# ============================================================
a_parts = []
for sx in (-1.60, 1.60):
    col = lathe_mesh(f"col_{sx}", [
        (0.36, 0.0), (0.36, 0.28), (0.27, 0.40), (0.23, 2.90), (0.34, 3.12), (0.38, 3.28)
    ], MAT_STONE, segs=20, loc=(sx, 0, 0))
    a_parts.append(col)

# Smooth semicircular stone arch using a continuous extruded mesh!
arch_mesh = bpy.data.meshes.new("smooth_arch")
arch_obj_part = bpy.data.objects.new("smooth_arch", arch_mesh)
bpy.context.collection.objects.link(arch_obj_part)
bm = bmesh.new()
n_a = 20
r_in, r_out = 1.34, 1.82
thick = 0.28
rings_a = []
for i in range(n_a + 1):
    ang = math.pi * i / n_a
    ca, sa = math.cos(ang), math.sin(ang)
    cz = 3.22
    v0 = bm.verts.new((r_in * ca, -thick, cz + r_in * sa))
    v1 = bm.verts.new((r_out * ca, -thick, cz + r_out * sa))
    v2 = bm.verts.new((r_out * ca, thick, cz + r_out * sa))
    v3 = bm.verts.new((r_in * ca, thick, cz + r_in * sa))
    rings_a.append((v0, v1, v2, v3))
for i in range(n_a):
    r0, r1 = rings_a[i], rings_a[i + 1]
    for k in range(4):
        nk = (k + 1) % 4
        bm.faces.new((r0[k], r0[nk], r1[nk], r1[k])).smooth = True
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(arch_mesh)
bm.free()
arch_obj_part.data.materials.append(MAT_STONE)
a_parts.append(arch_obj_part)

# Spandrel wall fill + ornate cornice
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 5.10))
cornice = bpy.context.active_object
cornice.scale = (4.05, 0.72, 0.42)
cornice.data.materials.append(MAT_STONE)
a_parts.append(cornice)
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 5.38))
cornice_top = bpy.context.active_object
cornice_top.scale = (4.24, 0.84, 0.16)
cornice_top.data.materials.append(MAT_MARBLE)
a_parts.append(cornice_top)

# Hanging warm brass lantern inside the archway (Ref C!)
bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.018, depth=0.65, location=(0, 0, 4.25))
chain = bpy.context.active_object
chain.data.materials.append(MAT_DARK_BRASS)
a_parts.append(chain)
bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.14, depth=0.34, location=(0, 0, 3.82))
lglass = bpy.context.active_object
lglass.data.materials.append(MAT_LANTERN_GLOW)
a_parts.append(lglass)
a_parts.append(lathe_mesh("hl_cap", [(0.19, 3.98), (0.08, 4.10), (0.02, 4.16)], MAT_DARK_BRASS, segs=10))

# Cascading flowering vines draping over the cornice (Ref C!)
for vx, vz, sx, sz in (
    (-1.4, 5.25, 0.55, 0.45), (-0.5, 5.30, 0.75, 0.35), (0.6, 5.28, 0.65, 0.42),
    (1.45, 5.20, 0.52, 0.55), (-1.55, 4.70, 0.35, 0.52), (1.55, 4.65, 0.38, 0.58),
):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.0, location=(vx, -0.34, vz))
    vine = bpy.context.active_object
    vine.scale = (sx, 0.24, sz)
    vine.data.materials.append(MAT_FOLIAGE)
    a_parts.append(vine)

arch_obj = finish_group(a_parts, "prop_palace_arch")


# ============================================================
# 4. PALACE LANTERN POST
# ============================================================
l_parts = []
l_parts.append(lathe_mesh("lp_base", [
    (0.22, 0.0), (0.17, 0.15), (0.06, 0.38), (0.045, 1.78), (0.15, 1.88)
], MAT_DARK_BRASS, segs=14))
bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.14, depth=0.36, location=(0, 0, 2.06))
glass = bpy.context.active_object
glass.data.materials.append(MAT_LANTERN_GLOW)
l_parts.append(glass)
l_parts.append(lathe_mesh("lp_cap", [
    (0.20, 2.22), (0.12, 2.36), (0.03, 2.50)
], MAT_DARK_BRASS, segs=12))
lantern_obj = finish_group(l_parts, "prop_lantern")


# ============================================================
# 5. LUXURY TERRACE LOUNGE SOFA & CARVED MARBLE BENCH
# ============================================================
s_parts = []
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.22))
sbase = bpy.context.active_object
sbase.scale = (2.5, 0.94, 0.36)
sbase.data.materials.append(MAT_WICKER)
s_parts.append(sbase)
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0.39, 0.58))
sback = bpy.context.active_object
sback.scale = (2.5, 0.18, 0.58)
sback.data.materials.append(MAT_WICKER)
s_parts.append(sback)
for cx in (-0.76, 0.0, 0.76):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx, -0.04, 0.46))
    c = bpy.context.active_object
    c.scale = (0.74, 0.78, 0.16)
    c.data.materials.append(MAT_CUSHION)
    s_parts.append(c)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx, 0.22, 0.68))
    bc = bpy.context.active_object
    bc.scale = (0.70, 0.20, 0.36)
    bc.rotation_euler = (math.radians(-12), 0, 0)
    bc.data.materials.append(MAT_CUSHION)
    s_parts.append(bc)
sofa_obj = finish_group(s_parts, "prop_lounge_sofa")

# Carved Marble Bench (Ref C bottom-right)
mb_parts = []
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.48))
mseat = bpy.context.active_object
mseat.scale = (2.0, 0.64, 0.12)
mseat.data.materials.append(MAT_MARBLE)
mb_parts.append(mseat)
for lx in (-0.72, 0.72):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(lx, 0, 0.22))
    leg = bpy.context.active_object
    leg.scale = (0.20, 0.52, 0.44)
    leg.data.materials.append(MAT_MARBLE)
    mb_parts.append(leg)
bench_obj = finish_group(mb_parts, "prop_marble_bench")


# ============================================================
# 6. GRACEFUL CURVED TROPICAL PALM TREE (Tapered Feathery Fronds!)
# ============================================================
p_parts = []
# Smooth curved trunk loft
trunk_mesh = bpy.data.meshes.new("palm_trunk")
trunk_obj = bpy.data.objects.new("palm_trunk", trunk_mesh)
bpy.context.collection.objects.link(trunk_obj)
bm = bmesh.new()
t_rings = []
n_t = 14
for i in range(n_t + 1):
    t = i / n_t
    z = t * 5.6
    cx = math.sin(t * 1.35) * 0.55
    rad = 0.23 * (1.0 - t * 0.48) + (0.014 if i % 2 == 0 else 0.0)
    ring = []
    for k in range(12):
        a = 2.0 * math.pi * k / 12
        ring.append(bm.verts.new((cx + rad * math.cos(a), rad * math.sin(a), z)))
    t_rings.append(ring)
for i in range(n_t):
    for k in range(12):
        nk = (k + 1) % 12
        bm.faces.new((t_rings[i][k], t_rings[i][nk], t_rings[i + 1][nk], t_rings[i + 1][k])).smooth = True
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(trunk_mesh)
bm.free()
trunk_obj.data.materials.append(MAT_TRUNK)
p_parts.append(trunk_obj)

# 14 Arched, tapered curved palm fronds (smooth pointed leaf blades!)
top_x = math.sin(1.35) * 0.55
for fi in range(14):
    ang = 2.0 * math.pi * fi / 14.0 + (0.18 if fi % 2 else 0.0)
    pitch = math.radians(22 + (fi % 3) * 14)
    length = 2.4 + (fi % 3) * 0.35
    fmesh = bpy.data.meshes.new(f"frond_{fi}")
    fobj = bpy.data.objects.new(f"frond_{fi}", fmesh)
    bpy.context.collection.objects.link(fobj)
    bm = bmesh.new()
    n_f = 7
    ca, sa = math.cos(ang), math.sin(ang)
    px_dir, py_dir = -sa, ca
    rows = []
    for s in range(n_f + 1):
        u = s / n_f
        d = 0.12 + u * length
        z_h = 5.55 + math.sin(pitch) * d - 1.15 * (u ** 2.1)
        w = 0.38 * math.sin(u * math.pi) ** 0.72 + 0.02
        droop = 0.09 * math.sin(u * math.pi)
        cx_p = top_x + ca * d
        cy_p = sa * d
        vL = bm.verts.new((cx_p - px_dir * w, cy_p - py_dir * w, z_h - droop))
        vM = bm.verts.new((cx_p, cy_p, z_h + 0.03))
        vR = bm.verts.new((cx_p + px_dir * w, cy_p + py_dir * w, z_h - droop))
        rows.append((vL, vM, vR))
    for s in range(n_f):
        r0, r1 = rows[s], rows[s + 1]
        bm.faces.new((r0[0], r0[1], r1[1], r1[0])).smooth = True
        bm.faces.new((r0[1], r0[2], r1[2], r1[1])).smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(fmesh)
    bm.free()
    fobj.data.materials.append(MAT_FROND)
    p_parts.append(fobj)
palm_obj = finish_group(p_parts, "prop_palm_tree")


# ============================================================
# 7. LUSH FLOWERING GARDEN BUSH & MARBLE URN PLANTER (Replaces blobs!)
# ============================================================
fl_parts = []
mounds = [
    (0.0, 0.0, 0.32, 0.78, 0.56, 0.42),
    (-0.52, 0.18, 0.25, 0.52, 0.44, 0.34),
    (0.55, -0.14, 0.26, 0.56, 0.46, 0.36),
    (0.12, 0.36, 0.22, 0.48, 0.40, 0.30),
    (-0.28, -0.30, 0.24, 0.46, 0.38, 0.32),
]
for idx, (mx, my, mz, sx, sy, sz) in enumerate(mounds):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.0, location=(mx, my, mz))
    m = bpy.context.active_object
    m.scale = (sx, sy, sz)
    m.data.materials.append(MAT_FOLIAGE)
    fl_parts.append(m)
# Vibrant blossom clusters nestled on top
blossoms = [
    (-0.35, 0.15, 0.56, MAT_FLOWER_PINK),
    (0.18, -0.12, 0.68, MAT_FLOWER_PINK),
    (0.50, 0.08, 0.54, MAT_FLOWER_GOLD),
    (-0.12, -0.26, 0.52, MAT_FLOWER_GOLD),
    (0.32, 0.25, 0.50, MAT_FLOWER_PINK),
    (-0.58, -0.05, 0.46, MAT_FLOWER_PINK),
]
for bx, by, bz, bmat in blossoms:
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.11, location=(bx, by, bz))
    bl = bpy.context.active_object
    bl.scale = (1.1, 1.0, 0.7)
    bl.data.materials.append(bmat)
    fl_parts.append(bl)
bush_obj = finish_group(fl_parts, "prop_flower_bush")


# ============================================================
# 8. MAGICAL HOT-AIR BALLOON (Ref B)
# ============================================================
hb_parts = []
env_prof = [
    (0.32, 0.95), (0.68, 1.38), (1.08, 1.98), (1.32, 2.68),
    (1.24, 3.28), (0.86, 3.74), (0.26, 4.00), (0.02, 4.05)
]
hb_parts.append(lathe_mesh("hb_env", env_prof, MAT_BALLOON_A, segs=22))
hb_parts.append(lathe_mesh("hb_band1", [
    (1.28, 2.42), (1.35, 2.75), (1.28, 3.04)
], MAT_BALLOON_B, segs=22))
hb_parts.append(lathe_mesh("hb_band2", [
    (0.95, 1.72), (1.14, 2.02), (1.24, 2.26)
], MAT_BALLOON_C, segs=22))
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.26))
bsk = bpy.context.active_object
bsk.scale = (0.48, 0.48, 0.44)
bsk.data.materials.append(MAT_WICKER)
hb_parts.append(bsk)
balloon_obj = finish_group(hb_parts, "prop_hot_air_balloon")


# ============================================================
# 9. ARCHED STONE BRIDGE (Ref B & Ref C)
# ============================================================
br_parts = []
# Bridge deck
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 1.55))
deck = bpy.context.active_object
deck.scale = (9.6, 2.1, 0.34)
deck.data.materials.append(MAT_STONE)
br_parts.append(deck)
# Side parapets
for py in (-0.95, 0.95):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, py, 2.02))
    par = bpy.context.active_object
    par.scale = (9.6, 0.22, 0.64)
    par.data.materials.append(MAT_MARBLE)
    br_parts.append(par)
# Three sturdy bridge piers
for px in (-4.2, 0.0, 4.2):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(px, 0, 0.72))
    pier = bpy.context.active_object
    pier.scale = (1.15, 2.2, 1.44)
    pier.data.materials.append(MAT_STONE)
    br_parts.append(pier)
# Twin stone arch rings under deck
for ax in (-2.1, 2.1):
    for i in range(10):
        ang = math.pi * (i + 0.5) / 10
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(ax + 1.55 * math.cos(ang), 0, 0.25 + 1.20 * math.sin(ang)))
        asg = bpy.context.active_object
        asg.scale = (0.52, 2.05, 0.32)
        asg.rotation_euler = (0, -ang, 0)
        asg.data.materials.append(MAT_STONE)
        br_parts.append(asg)
# Glowing warm bridge post lanterns
for lx in (-3.2, 0.0, 3.2):
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.14, depth=0.32, location=(lx, -0.95, 2.52))
    gl = bpy.context.active_object
    gl.data.materials.append(MAT_LANTERN_GLOW)
    br_parts.append(gl)
bridge_obj = finish_group(br_parts, "prop_stone_bridge")


# ============================================================
# 10. DETAILED FAIRY-TALE CASTLE (Ref B)
# ============================================================
c_parts = []
# Base terraced castle keep wall
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0.2, 1.4))
keep = bpy.context.active_object
keep.scale = (6.8, 3.2, 2.8)
keep.data.materials.append(MAT_CASTLE_WALL)
c_parts.append(keep)

towers = [
    (0.0,  -0.1, 1.42, 6.4, 3.2),
    (-1.55, -0.5, 0.85, 5.2, 2.4),
    (1.55,  -0.5, 0.85, 5.2, 2.4),
    (-2.85,  0.2, 0.96, 4.4, 2.1),
    (2.85,   0.2, 0.96, 4.4, 2.1),
    (-0.75, -1.1, 0.58, 4.8, 1.9),
    (0.75,  -1.1, 0.58, 4.8, 1.9),
    (-4.2,   0.6, 0.78, 3.3, 1.7),
    (4.2,    0.6, 0.78, 3.3, 1.7),
]
for tx, ty, rad, h, rh in towers:
    bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=rad, depth=h, location=(tx, ty, h * 0.5))
    tw = bpy.context.active_object
    tw.data.materials.append(MAT_CASTLE_WALL)
    c_parts.append(tw)
    # Corbel turret ring
    bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=rad * 1.12, depth=0.32, location=(tx, ty, h - 0.12))
    ring = bpy.context.active_object
    ring.data.materials.append(MAT_MARBLE)
    c_parts.append(ring)
    # Tall fairy-tale spire roof + golden finial
    bpy.ops.mesh.primitive_cone_add(vertices=18, radius1=rad * 1.18, radius2=0.04, depth=rh, location=(tx, ty, h + rh * 0.5))
    rf = bpy.context.active_object
    rf.data.materials.append(MAT_CASTLE_ROOF)
    c_parts.append(rf)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.12, location=(tx, ty, h + rh + 0.08))
    fin = bpy.context.active_object
    fin.data.materials.append(MAT_GOLD)
    c_parts.append(fin)
    # Multiple glowing warm windows per tower
    for wh_frac in (0.45, 0.72):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(tx, ty - rad * 0.96, h * wh_frac))
        wn = bpy.context.active_object
        wn.scale = (rad * 0.34, 0.12, rad * 0.58)
        wn.data.materials.append(MAT_CASTLE_WIN)
        c_parts.append(wn)

# Grand glowing golden castle entrance arch
bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.82, depth=0.45, location=(0, -1.42, 0.95), rotation=(math.radians(90), 0, 0))
gt = bpy.context.active_object
gt.data.materials.append(MAT_CASTLE_WIN)
c_parts.append(gt)
castle_obj = finish_group(c_parts, "prop_fairy_castle")


# ============================================================
# 11. ROYAL PALACE DOMED PAVILION & MINARETS (Ref C Vista!)
# ============================================================
pd_parts = []
# Main palace block
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 2.1))
pbase = bpy.context.active_object
pbase.scale = (5.4, 3.2, 4.2)
pbase.data.materials.append(MAT_STONE)
pd_parts.append(pbase)
# Onion/royal dome
pd_parts.append(lathe_mesh("main_dome", [
    (1.45, 4.2), (1.65, 4.9), (1.35, 5.7), (0.65, 6.3), (0.12, 6.7), (0.04, 7.2)
], MAT_DOME_TEAL, segs=22))
# Tall flanking minaret tower (Ref C!)
pd_parts.append(lathe_mesh("minaret", [
    (0.78, 0.0), (0.72, 4.5), (0.86, 4.75), (0.65, 5.0), (0.62, 6.8), (0.78, 7.05),
    (0.66, 7.6), (0.35, 8.2), (0.06, 8.7), (0.03, 9.2)
], MAT_STONE, segs=18, loc=(-2.9, 0.2, 0)))
pd_parts.append(lathe_mesh("minaret_dome", [
    (0.68, 7.05), (0.72, 7.5), (0.42, 8.1), (0.05, 8.65)
], MAT_DOME_TEAL, segs=18, loc=(-2.9, 0.2, 0)))
# Glowing arched windows on palace & minaret
for wx, wz, ws in ((-1.3, 2.2, 0.65), (0.0, 2.4, 0.85), (1.3, 2.2, 0.65), (-2.9, 5.8, 0.42), (-2.9, 3.2, 0.42)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(wx, -1.62 if wx > -2.0 else -0.45, wz))
    pw = bpy.context.active_object
    pw.scale = (ws, 0.14, ws * 1.4)
    pw.data.materials.append(MAT_CASTLE_WIN)
    pd_parts.append(pw)
palace_dome_obj = finish_group(pd_parts, "prop_palace_dome")


out_path = "/workspace/assets/models/palace_props.glb"
os.makedirs(os.path.dirname(out_path), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=out_path,
    export_format='GLB',
    export_lights=False,
    export_cameras=False,
    export_image_format='WEBP',
    export_image_quality=85,
)
print(f"Exported upgraded palace props to {out_path} (size: {os.path.getsize(out_path)} bytes)")
