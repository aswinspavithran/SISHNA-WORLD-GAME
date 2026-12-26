"""
Headless Blender script to sculpt and export realistic 3D Underwater World hero models:
  1. assets/models/underwater_world/sea_god_statue.glb       (Sunken Ruins giant Sea-God holding golden trident)
  2. assets/models/underwater_world/passenger_submarine.glb  (Detailed passenger submarine with glass nose & interior seats)
  3. assets/models/underwater_world/travel_pod.glb           (Compact transparent underwater travel pod with interior)
  4. assets/models/underwater_world/whale.glb                (Realistic sculpted humpback whale)
  5. assets/models/underwater_world/sea_turtle.glb           (Realistic sculpted sea turtle with shell scutes & flippers)
  6. assets/models/underwater_world/manta_ray.glb            (Realistic wide-winged manta ray)
  7. assets/models/underwater_world/anglerfish.glb           (Deep-sea anglerfish with glowing esca lure)

Run with:
  blender --background --python scripts/build_underwater_assets.py
"""
import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

OUT_DIR = "/workspace/assets/models/underwater_world"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.45, metallic=0.0, alpha=1.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if "Alpha" in bsdf.inputs:
            bsdf.inputs["Alpha"].default_value = alpha
        if alpha < 0.99:
            mat.blend_method = 'BLEND' if hasattr(mat, 'blend_method') else 'HASHED'
        if emission is not None and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_lofted_tube(bm, points, radii, segments=12, scale_xy=None):
    """Creates a smooth organic lofted tube along 3D control points."""
    rings = []
    n = len(points)
    for i in range(n):
        p = Vector(points[i])
        r = radii[i]
        sx, sy = scale_xy[i] if scale_xy else (1.0, 1.0)
        if i == 0:
            tangent = (Vector(points[1]) - p).normalized()
        elif i == n - 1:
            tangent = (p - Vector(points[i - 1])).normalized()
        else:
            tangent = (Vector(points[i + 1]) - Vector(points[i - 1])).normalized()

        up = Vector((0, 0, 1)) if abs(tangent.z) < 0.92 else Vector((1, 0, 0))
        side = tangent.cross(up).normalized()
        ortho_up = side.cross(tangent).normalized()

        ring = []
        for s in range(segments):
            ang = (s / segments) * math.tau
            offset = side * (math.cos(ang) * r * sx) + ortho_up * (math.sin(ang) * r * sy)
            ring.append(bm.verts.new(p + offset))
        rings.append(ring)

    for i in range(n - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(segments):
            sn = (s + 1) % segments
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))

    if len(rings[0]) >= 3:
        bm.faces.new(list(reversed(rings[0])))
    if len(rings[-1]) >= 3:
        bm.faces.new(rings[-1])


def add_ellipsoid(bm, center, scale, rot_euler=(0, 0, 0), u_segs=14, v_segs=10):
    mat = (
        Matrix.Translation(Vector(center))
        @ Euler(rot_euler, 'XYZ').to_matrix().to_4x4()
        @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
    )
    bmesh.ops.create_uvsphere(bm, u_segments=u_segs, v_segments=v_segs, radius=1.0, matrix=mat)


def add_box(bm, center, size, rot_euler=(0, 0, 0)):
    mat = (
        Matrix.Translation(Vector(center))
        @ Euler(rot_euler, 'XYZ').to_matrix().to_4x4()
        @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    )
    bmesh.ops.create_cube(bm, size=1.0, matrix=mat)


def add_cyl(bm, center, r1, r2, depth, segs=16, rot_euler=(0, 0, 0)):
    mat = Matrix.Translation(Vector(center)) @ Euler(rot_euler, 'XYZ').to_matrix().to_4x4()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=r1,
        radius2=r2,
        depth=depth,
        matrix=mat,
    )


def finalize_mesh(name, bm, mat, smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    # Generate simple box-projected UVs so TEXCOORD_0 is always present
    uv_layer = mesh.uv_layers.new(name="UVMap")
    for poly in mesh.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in poly.loop_indices:
            v = mesh.vertices[mesh.loops[li].vertex_index].co
            if az >= ax and az >= ay:
                uv_layer.data[li].uv = (v.x * 0.5, v.y * 0.5)
            elif ax >= ay:
                uv_layer.data[li].uv = (v.y * 0.5, v.z * 0.5)
            else:
                uv_layer.data[li].uv = (v.x * 0.5, v.z * 0.5)

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    return obj


def ground_and_export(filename, center_y=False):
    objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    if not objs:
        return
    min_z = min(min((o.matrix_world @ v.co).z for v in o.data.vertices) for o in objs)
    if not center_y:
        for o in objs:
            o.location.z -= min_z
    bpy.context.view_layer.update()
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(OUT_DIR, filename),
        export_format='GLB',
        export_lights=False,
        export_materials='EXPORT',
        export_texcoords=True,
        export_normals=True,
    )
    print(f"Exported {filename} ({len(objs)} meshes)")


# ============================================================================
# 1. GIANT SEA-GOD STATUE (Location 09 — Sunken Ruins)
# ============================================================================
def build_sea_god_statue():
    clear_scene()
    stone_mat = make_mat("AncientSeaStone", (0.34, 0.48, 0.46), roughness=0.82, metallic=0.05)
    moss_mat = make_mat("SeaMoss", (0.16, 0.42, 0.32), roughness=0.92, metallic=0.0)
    gold_mat = make_mat("AncientGoldTrident", (0.86, 0.68, 0.24), roughness=0.28, metallic=0.88, emission=(0.45, 0.32, 0.08), emission_strength=0.45)

    bm = bmesh.new()
    # Stepped ancient stone pedestal
    add_box(bm, (0, 0, 0.35), (3.4, 3.4, 0.7))
    add_box(bm, (0, 0, 1.0), (2.7, 2.7, 0.65))
    add_box(bm, (0, 0, 1.6), (2.1, 2.1, 0.55))

    # Legs & draped ancient robe
    add_lofted_tube(bm, [(-0.42, 0.05, 1.85), (-0.44, 0.08, 2.85), (-0.36, 0.02, 3.85)], [0.34, 0.30, 0.36], 12)
    add_lofted_tube(bm, [(0.42, -0.05, 1.85), (0.44, -0.04, 2.85), (0.36, 0.0, 3.85)], [0.34, 0.30, 0.36], 12)
    # Flowing draped waist cloth & cape folds
    add_lofted_tube(
        bm,
        [(0, -0.08, 2.05), (0, -0.06, 2.85), (0, -0.02, 3.85), (0, 0.0, 4.15)],
        [0.92, 0.78, 0.68, 0.64],
        16,
        scale_xy=[(1.15, 0.82), (1.12, 0.8), (1.1, 0.78), (1.05, 0.75)],
    )
    # Muscular torso & broad shoulders
    add_lofted_tube(
        bm,
        [(0, 0, 4.0), (0, 0.02, 4.75), (0, 0.04, 5.45), (0, 0.02, 5.95)],
        [0.58, 0.72, 0.86, 0.42],
        16,
        scale_xy=[(1.12, 0.72), (1.22, 0.78), (1.32, 0.76), (1.0, 0.9)],
    )
    # Sculpted pectorals
    add_ellipsoid(bm, (-0.34, 0.36, 5.25), (0.34, 0.22, 0.26), (0.1, 0.0, -0.15))
    add_ellipsoid(bm, (0.34, 0.36, 5.25), (0.34, 0.22, 0.26), (0.1, 0.0, 0.15))
    # Shoulder pauldrons / mantle drape
    add_ellipsoid(bm, (-0.98, 0.02, 5.48), (0.42, 0.38, 0.36))
    add_ellipsoid(bm, (0.98, 0.02, 5.48), (0.42, 0.38, 0.36))

    # Left arm (resting heroically at hip/side)
    add_lofted_tube(
        bm,
        [(-1.02, 0.02, 5.42), (-1.28, 0.12, 4.65), (-1.12, 0.38, 4.02), (-0.82, 0.48, 3.88)],
        [0.28, 0.24, 0.20, 0.17],
        10,
    )
    # Right arm (raised & gripping the giant trident)
    add_lofted_tube(
        bm,
        [(1.02, 0.02, 5.42), (1.42, 0.24, 5.12), (1.56, 0.58, 5.52), (1.56, 0.66, 5.82)],
        [0.28, 0.24, 0.21, 0.18],
        10,
    )

    # Noble head, flowing beard & royal sea hair
    add_ellipsoid(bm, (0, 0.06, 6.42), (0.42, 0.46, 0.52), u_segs=16, v_segs=12)
    # Flowing beard waves
    add_lofted_tube(
        bm,
        [(0, 0.38, 6.24), (0, 0.48, 5.75), (0, 0.42, 5.25), (0, 0.32, 4.88)],
        [0.34, 0.30, 0.22, 0.08],
        10,
        scale_xy=[(1.1, 0.7), (1.05, 0.65), (1.0, 0.6), (0.9, 0.5)],
    )
    # Flowing hair locks behind head
    for ang in (-0.8, -0.4, 0.0, 0.4, 0.8):
        x0 = math.sin(ang) * 0.42
        y0 = -math.cos(ang) * 0.34
        add_lofted_tube(
            bm,
            [(x0, y0, 6.52), (x0 * 1.25, y0 - 0.12, 5.92), (x0 * 1.38, y0 - 0.18, 5.38)],
            [0.18, 0.16, 0.10],
            8,
        )
    finalize_mesh("SeaGodBody", bm, stone_mat)

    # Moss accents on shoulders & pedestal
    bm_m = bmesh.new()
    for pos, sc in [
        ((-0.88, 0.15, 5.72), (0.28, 0.24, 0.12)),
        ((0.86, 0.12, 5.74), (0.26, 0.22, 0.12)),
        ((-1.15, 1.05, 0.72), (0.48, 0.42, 0.16)),
        ((1.05, -0.95, 1.32), (0.44, 0.38, 0.15)),
        ((-0.52, 0.88, 1.86), (0.36, 0.32, 0.14)),
    ]:
        add_ellipsoid(bm_m, pos, sc, u_segs=10, v_segs=8)
    finalize_mesh("SeaGodMoss", bm_m, moss_mat)

    # Crown & Monumental Golden Trident
    bm_g = bmesh.new()
    # Royal sea crown
    add_cyl(bm_g, (0, 0.06, 6.84), 0.42, 0.46, 0.18, 16)
    for k in range(7):
        a = (k / 7.0) * math.tau
        add_cyl(bm_g, (math.sin(a) * 0.42, 0.06 + math.cos(a) * 0.42, 7.08), 0.07, 0.01, 0.38, 6)

    # Giant Trident shaft (held in right hand at x=1.56, y=0.66)
    tx, ty = 1.56, 0.66
    add_cyl(bm_g, (tx, ty, 4.75), 0.08, 0.085, 6.2, 12)
    # Ornate crossbar
    add_lofted_tube(
        bm_g,
        [(tx - 0.68, ty, 8.15), (tx - 0.35, ty, 7.82), (tx, ty, 7.75), (tx + 0.35, ty, 7.82), (tx + 0.68, ty, 8.15)],
        [0.06, 0.08, 0.11, 0.08, 0.06],
        10,
    )
    # Center prong (tallest)
    add_cyl(bm_g, (tx, ty, 8.55), 0.08, 0.015, 1.65, 8)
    # Left & right barbed prongs
    add_cyl(bm_g, (tx - 0.68, ty, 8.65), 0.065, 0.012, 1.15, 8)
    add_cyl(bm_g, (tx + 0.68, ty, 8.65), 0.065, 0.012, 1.15, 8)
    finalize_mesh("SeaGodTridentAndCrown", bm_g, gold_mat)

    ground_and_export("sea_god_statue.glb")


# ============================================================================
# 2. REALISTIC PASSENGER SUBMARINE (Location 07 & 01, Drivable!)
# ============================================================================
def build_passenger_submarine():
    clear_scene()
    hull_mat = make_mat("SubHullTitanium", (0.16, 0.25, 0.38), roughness=0.26, metallic=0.72)
    trim_mat = make_mat("SubTrimSilver", (0.72, 0.80, 0.88), roughness=0.22, metallic=0.82)
    glass_mat = make_mat("SubPanoramicGlass", (0.45, 0.88, 1.0), roughness=0.06, metallic=0.08, alpha=0.38)
    glow_mat = make_mat("SubCyanGlow", (0.38, 0.94, 1.0), roughness=0.12, metallic=0.1, emission=(0.24, 0.88, 1.0), emission_strength=2.2)
    seat_mat = make_mat("SubInteriorSeat", (0.18, 0.22, 0.30), roughness=0.62, metallic=0.1)
    floor_mat = make_mat("SubInteriorFloor", (0.28, 0.34, 0.42), roughness=0.45, metallic=0.35)

    # Outer streamlined hull (with open upper/front cockpit section so interior is visible through glass)
    bm = bmesh.new()
    # Lower keel & aft pressure hull (along +Y forward in Blender -> -Z/+Z in Three)
    # Note: In Blender +Y is forward, after GLTF export Y-up means Blender +Y -> Three -Z, Blender -Y -> Three +Z.
    # We orient forward along -Y so in Three.js forward is +Z!
    add_lofted_tube(
        bm,
        [(0, 4.4, 1.05), (0, 3.5, 1.08), (0, 1.8, 1.15), (0, -0.6, 1.15), (0, -2.5, 1.02), (0, -3.7, 0.92)],
        [0.24, 0.72, 1.18, 1.24, 1.04, 0.45],
        20,
        scale_xy=[(1.0, 0.9), (1.05, 0.92), (1.12, 0.92), (1.14, 0.88), (1.10, 0.82), (1.0, 0.75)],
    )
    # Conning tower / sail
    add_lofted_tube(
        bm,
        [(0, 0.6, 2.0), (0, 0.55, 2.65), (0, 0.45, 3.02)],
        [0.52, 0.44, 0.32],
        14,
        scale_xy=[(0.72, 1.55), (0.68, 1.48), (0.62, 1.25)],
    )
    # Hydroplanes (dive planes) & stern stabilizers
    add_box(bm, (-1.45, -1.6, 1.15), (1.05, 0.65, 0.10), (0, 0.08, 0.15))
    add_box(bm, (1.45, -1.6, 1.15), (1.05, 0.65, 0.10), (0, -0.08, -0.15))
    add_box(bm, (-1.15, 3.6, 1.05), (1.25, 0.55, 0.09), (0, 0.0, -0.2))
    add_box(bm, (1.15, 3.6, 1.05), (1.25, 0.55, 0.09), (0, 0.0, 0.2))
    add_box(bm, (0, 3.6, 1.48), (0.10, 0.72, 1.15), (0.12, 0, 0))
    # Landing / docking skids
    add_box(bm, (-0.75, 0.2, 0.14), (0.18, 4.6, 0.16))
    add_box(bm, (0.75, 0.2, 0.14), (0.18, 4.6, 0.16))
    for sy in (-1.4, 0.2, 1.8):
        add_box(bm, (-0.75, sy, 0.42), (0.12, 0.18, 0.48))
        add_box(bm, (0.75, sy, 0.42), (0.12, 0.18, 0.48))
    finalize_mesh("SubHull", bm, hull_mat)

    # Trim ribs, docking hatch & propulsion shroud
    bm_t = bmesh.new()
    add_cyl(bm_t, (0, 4.65, 1.05), 0.58, 0.52, 0.46, 20, (math.pi / 2, 0, 0))
    # Propeller hub & blades
    add_cyl(bm_t, (0, 4.72, 1.05), 0.16, 0.12, 0.42, 12, (math.pi / 2, 0, 0))
    for k in range(5):
        a = (k / 5.0) * math.tau
        add_box(bm_t, (math.cos(a) * 0.30, 4.72, 1.05 + math.sin(a) * 0.30), (0.36, 0.06, 0.14), (0.4, a, 0))
    # Side structural ribs
    for ry in (-2.4, -1.2, 0.0, 1.2, 2.4):
        add_cyl(bm_t, (0, ry, 1.15), 1.32, 1.32, 0.10, 20, (math.pi / 2, 0, 0))
    # Top docking collar
    add_cyl(bm_t, (0, 0.45, 3.06), 0.42, 0.44, 0.14, 16)
    finalize_mesh("SubTrim", bm_t, trim_mat)

    # Transparent panoramic cockpit canopy & side observation viewports
    bm_gl = bmesh.new()
    add_ellipsoid(bm_gl, (0, -3.15, 1.12), (1.06, 1.38, 0.88), u_segs=20, v_segs=14)
    add_ellipsoid(bm_gl, (0, -1.2, 1.62), (0.98, 1.95, 0.58), u_segs=18, v_segs=12)
    finalize_mesh("SubGlassCanopy", bm_gl, glass_mat)

    # Interior floor, pilot console & 4 passenger seats visible through canopy
    bm_fl = bmesh.new()
    add_box(bm_fl, (0, -1.6, 0.72), (1.45, 3.4, 0.08))
    add_box(bm_fl, (0, -3.15, 1.08), (1.05, 0.45, 0.52))  # Control console
    finalize_mesh("SubInteriorFloor", bm_fl, floor_mat)

    bm_st = bmesh.new()
    for sx in (-0.42, 0.42):
        for sy in (-2.4, -1.45, -0.55):
            add_box(bm_st, (sx, sy, 0.94), (0.46, 0.48, 0.14))  # Cushion
            add_box(bm_st, (sx, sy + 0.22, 1.28), (0.44, 0.12, 0.58), (-0.14, 0, 0))  # Backrest
    finalize_mesh("SubInteriorSeats", bm_st, seat_mat)

    # Glowing navigation strips, headlights & thruster ring
    bm_lw = bmesh.new()
    add_box(bm_lw, (-1.36, -0.5, 1.15), (0.08, 3.8, 0.10))
    add_box(bm_lw, (1.36, -0.5, 1.15), (0.08, 3.8, 0.10))
    add_ellipsoid(bm_lw, (-0.52, -4.15, 0.86), (0.14, 0.10, 0.14), u_segs=10, v_segs=8)
    add_ellipsoid(bm_lw, (0.52, -4.15, 0.86), (0.14, 0.10, 0.14), u_segs=10, v_segs=8)
    add_cyl(bm_lw, (0, 4.88, 1.05), 0.44, 0.40, 0.12, 16, (math.pi / 2, 0, 0))
    add_box(bm_lw, (0, -3.15, 1.36), (0.78, 0.18, 0.10))  # Glowing dashboard screen
    finalize_mesh("SubGlowAccents", bm_lw, glow_mat)

    ground_and_export("passenger_submarine.glb")


# ============================================================================
# 3. COMPACT UNDERWATER TRAVEL POD
# ============================================================================
def build_travel_pod():
    clear_scene()
    frame_mat = make_mat("PodFrame", (0.76, 0.82, 0.90), roughness=0.22, metallic=0.82)
    glass_mat = make_mat("PodGlass", (0.52, 0.92, 1.0), roughness=0.05, metallic=0.05, alpha=0.34)
    seat_mat = make_mat("PodSeats", (0.20, 0.26, 0.36), roughness=0.58, metallic=0.1)
    glow_mat = make_mat("PodGlow", (0.35, 0.92, 1.0), roughness=0.15, metallic=0.1, emission=(0.25, 0.88, 1.0), emission_strength=2.0)

    bm_f = bmesh.new()
    # Structural chassis & rear thruster nacelles
    add_ellipsoid(bm_f, (0, 0.45, 0.95), (1.12, 1.25, 0.82), u_segs=18, v_segs=12)
    add_cyl(bm_f, (-0.98, 1.15, 0.95), 0.28, 0.24, 0.85, 14, (math.pi / 2, 0, 0))
    add_cyl(bm_f, (0.98, 1.15, 0.95), 0.28, 0.24, 0.85, 14, (math.pi / 2, 0, 0))
    add_box(bm_f, (-0.65, 0.0, 0.10), (0.14, 1.85, 0.12))
    add_box(bm_f, (0.65, 0.0, 0.10), (0.14, 1.85, 0.12))
    finalize_mesh("PodFrame", bm_f, frame_mat)

    bm_g = bmesh.new()
    add_ellipsoid(bm_g, (0, -0.35, 1.02), (1.06, 1.32, 0.96), u_segs=20, v_segs=14)
    finalize_mesh("PodCanopy", bm_g, glass_mat)

    bm_s = bmesh.new()
    for sx in (-0.36, 0.36):
        add_box(bm_s, (sx, -0.25, 0.72), (0.42, 0.46, 0.12))
        add_box(bm_s, (sx, -0.02, 1.04), (0.40, 0.10, 0.54), (-0.12, 0, 0))
    finalize_mesh("PodSeats", bm_s, seat_mat)

    bm_l = bmesh.new()
    add_cyl(bm_l, (-0.98, 1.60, 0.95), 0.20, 0.18, 0.10, 12, (math.pi / 2, 0, 0))
    add_cyl(bm_l, (0.98, 1.60, 0.95), 0.20, 0.18, 0.10, 12, (math.pi / 2, 0, 0))
    add_ellipsoid(bm_l, (0, -1.58, 0.75), (0.24, 0.08, 0.10), u_segs=10, v_segs=8)
    finalize_mesh("PodLights", bm_l, glow_mat)

    ground_and_export("travel_pod.glb")


# ============================================================================
# 4. REALISTIC HUMPBACK WHALE
# ============================================================================
def build_whale():
    clear_scene()
    top_mat = make_mat("WhaleBackSkin", (0.12, 0.24, 0.36), roughness=0.38, metallic=0.04)
    belly_mat = make_mat("WhaleBelly", (0.58, 0.70, 0.78), roughness=0.45, metallic=0.02)

    bm = bmesh.new()
    # Streamlined whale body (head at -Y -> +Z in Three.js)
    pts = [
        (0, -5.2, 0.0),
        (0, -4.0, 0.12),
        (0, -2.2, 0.24),
        (0, -0.2, 0.20),
        (0, 1.8, 0.08),
        (0, 3.6, -0.04),
        (0, 5.2, -0.08),
        (0, 6.2, -0.08),
    ]
    rads = [0.28, 0.98, 1.38, 1.32, 0.98, 0.56, 0.26, 0.12]
    sxy = [(1.1, 0.75), (1.05, 0.88), (0.98, 0.94), (0.94, 0.92), (0.85, 0.88), (0.72, 0.85), (0.65, 0.78), (1.2, 0.45)]
    add_lofted_tube(bm, pts, rads, 18, scale_xy=sxy)

    # Dorsal fin
    add_lofted_tube(bm, [(0, 1.1, 1.05), (0, 1.45, 1.48), (0, 1.78, 1.62)], [0.32, 0.18, 0.05], 8, scale_xy=[(0.35, 1.1), (0.3, 1.0), (0.25, 0.8)])

    # Long graceful humpback pectoral flippers
    for side in (-1, 1):
        add_lofted_tube(
            bm,
            [(side * 1.02, -1.6, -0.35), (side * 2.25, -0.95, -0.58), (side * 3.45, -0.15, -0.72), (side * 4.15, 0.45, -0.76)],
            [0.44, 0.36, 0.24, 0.08],
            10,
            scale_xy=[(0.35, 1.35), (0.28, 1.35), (0.22, 1.25), (0.2, 1.0)],
        )

    # Broad horizontal tail flukes
    for side in (-1, 1):
        add_lofted_tube(
            bm,
            [(0, 6.0, -0.08), (side * 1.15, 6.45, -0.08), (side * 2.25, 6.92, -0.06), (side * 2.75, 7.18, -0.05)],
            [0.34, 0.46, 0.28, 0.07],
            8,
            scale_xy=[(0.25, 1.2), (0.18, 1.45), (0.16, 1.35), (0.15, 1.0)],
        )
    finalize_mesh("WhaleBody", bm, top_mat)

    # Pale throat pleats / underbelly
    bm_b = bmesh.new()
    add_ellipsoid(bm_b, (0, -2.0, -0.45), (1.02, 2.85, 0.72), u_segs=14, v_segs=10)
    finalize_mesh("WhaleBelly", bm_b, belly_mat)

    ground_and_export("whale.glb", center_y=True)


# ============================================================================
# 5. REALISTIC SEA TURTLE
# ============================================================================
def build_sea_turtle():
    clear_scene()
    shell_mat = make_mat("TurtleCarapace", (0.24, 0.34, 0.20), roughness=0.42, metallic=0.05)
    skin_mat = make_mat("TurtleSkin", (0.34, 0.46, 0.28), roughness=0.52, metallic=0.02)
    plastron_mat = make_mat("TurtlePlastron", (0.76, 0.72, 0.52), roughness=0.55, metallic=0.02)

    bm_sh = bmesh.new()
    # Sculpted domed carapace shell
    add_ellipsoid(bm_sh, (0, 0.0, 0.14), (0.72, 0.94, 0.34), u_segs=18, v_segs=12)
    # Raised scute ridge plates along back
    for sy, sz, sx in [(-0.42, 0.42, 0.34), (0.0, 0.47, 0.40), (0.42, 0.40, 0.32)]:
        add_ellipsoid(bm_sh, (0, sy, sz), (sx, 0.22, 0.07), u_segs=10, v_segs=6)
    finalize_mesh("TurtleShell", bm_sh, shell_mat)

    bm_p = bmesh.new()
    add_ellipsoid(bm_p, (0, 0.0, -0.06), (0.64, 0.84, 0.14), u_segs=14, v_segs=8)
    finalize_mesh("TurtlePlastron", bm_p, plastron_mat)

    bm_sk = bmesh.new()
    # Neck & head with beak
    add_lofted_tube(bm_sk, [(0, -0.78, 0.04), (0, -1.08, 0.08), (0, -1.36, 0.06)], [0.22, 0.21, 0.14], 12)
    add_ellipsoid(bm_sk, (0, -1.26, 0.08), (0.20, 0.26, 0.17), u_segs=12, v_segs=8)
    # Front swimming flippers
    for side in (-1, 1):
        add_lofted_tube(
            bm_sk,
            [(side * 0.55, -0.45, 0.0), (side * 1.08, -0.28, -0.02), (side * 1.52, 0.08, -0.04), (side * 1.72, 0.36, -0.05)],
            [0.20, 0.22, 0.15, 0.05],
            10,
            scale_xy=[(0.32, 1.35), (0.24, 1.45), (0.20, 1.3), (0.18, 1.0)],
        )
        # Rear flippers
        add_lofted_tube(
            bm_sk,
            [(side * 0.36, 0.72, -0.02), (side * 0.62, 1.04, -0.04), (side * 0.72, 1.24, -0.05)],
            [0.14, 0.15, 0.06],
            8,
            scale_xy=[(0.28, 1.3), (0.22, 1.35), (0.18, 1.0)],
        )
    finalize_mesh("TurtleHeadAndFlippers", bm_sk, skin_mat)

    ground_and_export("sea_turtle.glb", center_y=True)


# ============================================================================
# 6. REALISTIC MANTA RAY
# ============================================================================
def build_manta_ray():
    clear_scene()
    top_mat = make_mat("MantaBack", (0.10, 0.18, 0.28), roughness=0.34, metallic=0.06)
    belly_mat = make_mat("MantaBelly", (0.82, 0.88, 0.94), roughness=0.45, metallic=0.02)

    bm = bmesh.new()
    # Central flattened body
    add_ellipsoid(bm, (0, 0.0, 0.06), (0.72, 1.18, 0.22), u_segs=16, v_segs=10)
    # Wide sweeping diamond pectoral wings
    for side in (-1, 1):
        add_lofted_tube(
            bm,
            [(side * 0.42, -0.15, 0.05), (side * 1.25, -0.02, 0.08), (side * 2.15, 0.22, 0.10), (side * 2.85, 0.45, 0.08)],
            [0.48, 0.56, 0.36, 0.07],
            10,
            scale_xy=[(0.24, 1.65), (0.18, 1.68), (0.14, 1.45), (0.12, 1.0)],
        )
        # Cephalic feeding lobes in front
        add_lofted_tube(
            bm,
            [(side * 0.34, -0.92, 0.02), (side * 0.36, -1.35, 0.0), (side * 0.30, -1.62, -0.02)],
            [0.10, 0.08, 0.04],
            8,
        )
    # Long slender whip tail
    add_lofted_tube(
        bm,
        [(0, 1.05, 0.02), (0, 2.05, 0.0), (0, 3.15, -0.02), (0, 4.15, -0.03)],
        [0.12, 0.06, 0.03, 0.012],
        8,
    )
    finalize_mesh("MantaRayTop", bm, top_mat)

    bm_b = bmesh.new()
    add_ellipsoid(bm_b, (0, 0.0, -0.03), (0.68, 1.05, 0.12), u_segs=14, v_segs=8)
    finalize_mesh("MantaRayBelly", bm_b, belly_mat)

    ground_and_export("manta_ray.glb", center_y=True)


# ============================================================================
# 7. DEEP-SEA ANGLERFISH (Location 06 — Deep Ocean Zone)
# ============================================================================
def build_anglerfish():
    clear_scene()
    skin_mat = make_mat("AnglerSkin", (0.10, 0.12, 0.20), roughness=0.48, metallic=0.12)
    tooth_mat = make_mat("AnglerTeeth", (0.85, 0.90, 0.96), roughness=0.22, metallic=0.05)
    lure_mat = make_mat("AnglerBioLure", (0.45, 0.96, 1.0), roughness=0.10, metallic=0.0, emission=(0.35, 0.92, 1.0), emission_strength=3.5)

    bm = bmesh.new()
    # Globular abyssal body tapering to tail
    add_lofted_tube(
        bm,
        [(0, -0.75, 0.02), (0, -0.15, 0.05), (0, 0.55, 0.0), (0, 1.15, -0.02), (0, 1.55, -0.02)],
        [0.44, 0.58, 0.42, 0.18, 0.06],
        14,
        scale_xy=[(0.92, 0.95), (0.95, 1.0), (0.85, 0.92), (0.65, 0.85), (0.35, 1.8)],
    )
    # Tail fin & side fins
    add_box(bm, (0, 1.72, -0.02), (0.04, 0.48, 0.56))
    add_box(bm, (-0.52, 0.15, -0.10), (0.38, 0.24, 0.05), (0, 0.25, -0.35))
    add_box(bm, (0.52, 0.15, -0.10), (0.38, 0.24, 0.05), (0, -0.25, 0.35))
    # Illicium fishing rod stalk arching over forehead
    add_lofted_tube(
        bm,
        [(0, -0.28, 0.48), (0, -0.68, 0.88), (0, -1.18, 0.82), (0, -1.42, 0.42)],
        [0.035, 0.024, 0.018, 0.015],
        8,
    )
    finalize_mesh("AnglerBody", bm, skin_mat)

    # Needle teeth around jaw
    bm_t = bmesh.new()
    for k in range(7):
        ang = -0.9 + (k / 6.0) * 1.8
        tx = math.sin(ang) * 0.34
        ty = -0.82 - math.cos(ang) * 0.22
        add_cyl(bm_t, (tx, ty, -0.20), 0.022, 0.004, 0.22, 5, (0.2, 0, 0))
        add_cyl(bm_t, (tx, ty, 0.04), 0.018, 0.004, 0.16, 5, (math.pi - 0.2, 0, 0))
    finalize_mesh("AnglerTeeth", bm_t, tooth_mat)

    # Bioluminescent esca bulb & lateral glow dots
    bm_l = bmesh.new()
    add_ellipsoid(bm_l, (0, -1.42, 0.34), (0.11, 0.11, 0.13), u_segs=12, v_segs=10)
    for side in (-1, 1):
        for ly in (-0.25, 0.12, 0.48, 0.82):
            add_ellipsoid(bm_l, (side * 0.46, ly, 0.14), (0.03, 0.03, 0.03), u_segs=6, v_segs=6)
    finalize_mesh("AnglerBioLure", bm_l, lure_mat)

    ground_and_export("anglerfish.glb", center_y=True)


if __name__ == "__main__":
    build_sea_god_statue()
    build_passenger_submarine()
    build_travel_pod()
    build_whale()
    build_sea_turtle()
    build_manta_ray()
    build_anglerfish()
    print("ALL UNDERWATER WORLD GLB ASSETS GENERATED SUCCESSFULLY!")
