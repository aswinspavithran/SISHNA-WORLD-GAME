"""
Headless Blender script to sculpt and export high-detail Ice Land hero sculptures
for the Ice Sculpture Garden (Location 06):
  1. assets/models/ice_land/ice_pegasus.glb  (Grand Rearing Winged Horse centerpiece)
  2. assets/models/ice_land/ice_wolf.glb     (Carved Arctic Wolf sculpture)
  3. assets/models/ice_land/ice_dancer.glb   (Carved Ice Ballerina/Dancer sculpture)

Run with:
  blender --background --python scripts/build_ice_land_sculptures.py
"""
import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

OUT_DIR = "/workspace/assets/models/ice_land"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_ice_material(name="PolishedSculptureIce"):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.72, 0.92, 1.0, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.08
        bsdf.inputs["Metallic"].default_value = 0.05
        if "IOR" in bsdf.inputs:
            bsdf.inputs["IOR"].default_value = 1.31
        if "Alpha" in bsdf.inputs:
            bsdf.inputs["Alpha"].default_value = 0.84
    return mat


def add_metaball_or_tube_limb(bm, points, radii, segments=12):
    """Creates a smooth organic lofted tube along 3D control points with per-ring radius."""
    rings = []
    n = len(points)
    for i in range(n):
        p = Vector(points[i])
        r = radii[i]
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
            offset = (side * math.cos(ang) + ortho_up * math.sin(ang)) * r
            ring.append(bm.verts.new(p + offset))
        rings.append(ring)

    for i in range(n - 1):
        r0 = rings[i]
        r1 = rings[i + 1]
        for s in range(segments):
            s_next = (s + 1) % segments
            bm.faces.new((r0[s], r0[s_next], r1[s_next], r1[s]))

    # Cap ends
    if len(rings[0]) >= 3:
        bm.faces.new(list(reversed(rings[0])))
    if len(rings[-1]) >= 3:
        bm.faces.new(rings[-1])


def add_ellipsoid(bm, center, scale, rot_euler=(0, 0, 0), u_segs=14, v_segs=10):
    """Adds a smooth ellipsoid directly into bmesh."""
    mat = Matrix.Translation(Vector(center)) @ Euler(rot_euler, 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
    bmesh.ops.create_uvsphere(bm, u_segments=u_segs, v_segments=v_segs, radius=1.0, matrix=mat)


def add_feather(bm, root, direction, length, width, thickness, roll=0.0):
    """Creates a sculpted tapering curved wing feather."""
    d = Vector(direction).normalized()
    up = Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((0, 1, 0))
    side = d.cross(up).normalized()
    normal = side.cross(d).normalized()
    rot_m = Matrix.Rotation(roll, 3, d)
    side = rot_m @ side
    normal = rot_m @ normal

    steps = 6
    rings = []
    for i in range(steps):
        t = i / (steps - 1)
        # Gentle backward/upward feather arch
        pos = Vector(root) + d * (t * length) + normal * (math.sin(t * math.pi) * length * 0.08)
        w = width * math.sin(max(0.08, t) * math.pi * 0.85) * (1.0 - t * 0.35)
        th = thickness * (1.0 - t * 0.72)
        if i == steps - 1:
            w = max(0.012, width * 0.08)
            th = max(0.008, thickness * 0.25)

        v0 = bm.verts.new(pos + side * w)
        v1 = bm.verts.new(pos + normal * th)
        v2 = bm.verts.new(pos - side * w)
        v3 = bm.verts.new(pos - normal * th)
        rings.append([v0, v1, v2, v3])

    for i in range(steps - 1):
        r0 = rings[i]
        r1 = rings[i + 1]
        for k in range(4):
            kn = (k + 1) % 4
            bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])


def finalize_and_export(obj, filepath):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)

    # Smooth shading
    for poly in obj.data.polygons:
        poly.use_smooth = True

    # Recalculate normals
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    # Smart UV projection so TEXCOORD_0 exists cleanly
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.02)
    bpy.ops.object.mode_set(mode='OBJECT')

    # Apply transforms and ground min_z = 0 (which exports as minY = 0 in glTF)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bbox = [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]
    min_z = min(v.z for v in bbox)
    cx = (min(v.x for v in bbox) + max(v.x for v in bbox)) * 0.5
    cy = (min(v.y for v in bbox) + max(v.y for v in bbox)) * 0.5
    obj.location.x -= cx
    obj.location.y -= cy
    obj.location.z -= min_z
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format='GLB',
        use_selection=True,
        export_lights=False,
        export_materials='EXPORT',
        export_normals=True,
        export_texcoords=True,
    )
    print(f"Exported {filepath} ({len(obj.data.vertices)} verts, {len(obj.data.polygons)} polys)")


def build_pegasus():
    """
    Sculpts the Grand Ice Pegasus centerpiece from Collage 03:
    Dynamic rearing pose facing +Y (exported facing +Z in glTF),
    with muscular chest, arched neck, sculpted horse head, flowing mane & tail,
    rearing forelegs, planted hindlegs on crystalline rock base, and grand feathered wings.
    """
    clear_scene()
    bm = bmesh.new()

    # 1. Crystalline sculpted ice rock base under hind hooves
    add_ellipsoid(bm, (0, -0.35, 0.22), (0.85, 1.05, 0.28), u_segs=14, v_segs=8)
    add_ellipsoid(bm, (-0.32, -0.15, 0.34), (0.42, 0.48, 0.22), (0.1, 0.2, 0.3), u_segs=10, v_segs=7)
    add_ellipsoid(bm, (0.35, -0.25, 0.30), (0.44, 0.46, 0.20), (-0.1, -0.15, -0.2), u_segs=10, v_segs=7)

    # 2. Muscular Rearing Torso (lofted spine from croup to barrel to deep chest)
    torso_pts = [
        (0, -0.82, 1.48),  # croup / rump
        (0, -0.42, 1.66),  # loin
        (0,  0.02, 1.94),  # mid barrel
        (0,  0.46, 2.28),  # deep chest
        (0,  0.76, 2.52),  # shoulder / withers
    ]
    torso_rad = [0.34, 0.36, 0.40, 0.45, 0.34]
    add_metaball_or_tube_limb(bm, torso_pts, torso_rad, segments=16)

    # Broad chest & haunch sculpt volumes
    add_ellipsoid(bm, (0, 0.56, 2.34), (0.42, 0.48, 0.44), (0.42, 0, 0), 16, 12)
    add_ellipsoid(bm, (0, -0.68, 1.54), (0.40, 0.46, 0.42), (-0.25, 0, 0), 16, 12)

    # 3. Gracefully Arched Neck
    neck_pts = [
        (0, 0.58, 2.48),
        (0, 0.72, 2.86),
        (0, 0.80, 3.24),
        (0, 0.86, 3.52),
    ]
    neck_rad = [0.30, 0.25, 0.20, 0.16]
    add_metaball_or_tube_limb(bm, neck_pts, neck_rad, segments=14)

    # 4. Noble Horse Head & Muzzle
    add_ellipsoid(bm, (0, 0.94, 3.58), (0.16, 0.24, 0.19), (-0.25, 0, 0), 14, 10)
    muzzle_pts = [
        (0, 0.96, 3.55),
        (0, 1.18, 3.42),
        (0, 1.38, 3.28),
        (0, 1.46, 3.22),
    ]
    muzzle_rad = [0.15, 0.12, 0.095, 0.075]
    add_metaball_or_tube_limb(bm, muzzle_pts, muzzle_rad, segments=12)

    # Pointed alert ears
    for side in (-1, 1):
        add_metaball_or_tube_limb(
            bm,
            [(side * 0.09, 0.86, 3.70), (side * 0.13, 0.88, 3.88), (side * 0.15, 0.91, 3.98)],
            [0.045, 0.028, 0.008],
            segments=8,
        )

    # 5. Flowing Sculpted Ice Mane waves along crest of neck
    for i in range(9):
        t = i / 8.0
        y = 0.78 - t * 0.42
        z = 3.66 - t * 1.05
        strand_len = 0.34 + math.sin(t * math.pi) * 0.26
        add_feather(
            bm,
            (0.0, y, z),
            (0.10 * math.sin(i * 1.4), -0.88, -0.35 + t * 0.15),
            strand_len,
            0.09,
            0.035,
            roll=0.25 * math.sin(i),
        )

    # 6. Planted Muscular Hind Legs (grounded onto ice base)
    for side, z_off, y_off in [(-1, 0.0, -0.05), (1, 0.0, 0.12)]:
        sx = side * 0.24
        hind_pts = [
            (sx, -0.68 + y_off, 1.50),       # hip
            (sx * 1.1, -0.52 + y_off, 1.14), # stifle
            (sx * 1.05, -0.78 + y_off, 0.76),# hock
            (sx * 1.0, -0.58 + y_off, 0.34), # fetlock
            (sx * 1.0, -0.46 + y_off, 0.18), # hoof
        ]
        hind_rad = [0.22, 0.15, 0.10, 0.075, 0.09]
        add_metaball_or_tube_limb(bm, hind_pts, hind_rad, segments=10)

    # 7. Dynamic Rearing Forelegs (tucked & pawing the air)
    # Left foreleg raised high
    add_metaball_or_tube_limb(
        bm,
        [(-0.26, 0.62, 2.32), (-0.30, 0.98, 2.18), (-0.32, 1.24, 1.98), (-0.30, 1.04, 1.66), (-0.28, 0.94, 1.54)],
        [0.18, 0.12, 0.09, 0.07, 0.085],
        segments=10,
    )
    # Right foreleg reaching forward
    add_metaball_or_tube_limb(
        bm,
        [(0.26, 0.64, 2.34), (0.30, 1.04, 2.30), (0.32, 1.38, 2.12), (0.30, 1.56, 1.84), (0.28, 1.60, 1.72)],
        [0.18, 0.12, 0.09, 0.07, 0.085],
        segments=10,
    )

    # 8. Flowing Sculpted Ice Tail
    tail_pts = [
        (0.0, -0.96, 1.52),
        (0.0, -1.28, 1.38),
        (0.04, -1.52, 1.08),
        (0.08, -1.64, 0.72),
        (0.05, -1.58, 0.42),
    ]
    tail_rad = [0.11, 0.15, 0.14, 0.10, 0.04]
    add_metaball_or_tube_limb(bm, tail_pts, tail_rad, segments=10)
    # Extra sculpted tail plumes
    for k in (-1, 1):
        add_feather(bm, (k * 0.05, -1.16, 1.36), (k * 0.18, -0.78, -0.62), 0.72, 0.13, 0.04)

    # 9. MAJESTIC OUTSTRETCHED FEATHERED WINGS (signature silhouette from Collage 03!)
    for side in (-1, 1):
        # Wing arm / leading-edge arch sweeping up, out, and back
        arm_pts = [
            (side * 0.30, 0.34, 2.46),  # shoulder root
            (side * 0.72, 0.22, 2.86),  # mid arm
            (side * 1.18, 0.02, 3.38),  # wrist joint
            (side * 1.68, -0.26, 3.84), # wingtip leading edge
        ]
        arm_rad = [0.14, 0.11, 0.085, 0.05]
        add_metaball_or_tube_limb(bm, arm_pts, arm_rad, segments=10)

        # Primary long flight feathers (10 grand fanned feathers sweeping upward & backward)
        for f in range(10):
            u = f / 9.0
            # Interpolate root along wing arm
            if u < 0.5:
                k = u * 2.0
                rx = side * (0.42 + k * 0.68)
                ry = 0.26 - k * 0.22
                rz = 2.62 + k * 0.68
            else:
                k = (u - 0.5) * 2.0
                rx = side * (1.10 + k * 0.60)
                ry = 0.04 - k * 0.32
                rz = 3.30 + k * 0.56

            # Fan direction outward & backward
            dx = side * (0.45 + u * 0.55)
            dy = -0.85 - (1.0 - u) * 0.18
            dz = 0.12 + u * 0.62
            flen = 0.92 + math.sin(u * math.pi * 0.85) * 0.78
            fwid = 0.125 + (1.0 - u) * 0.04
            add_feather(bm, (rx, ry, rz), (dx, dy, dz), flen, fwid, 0.036, roll=side * (0.22 - u * 0.15))

        # Secondary coverts (8 overlapping mid-layer feathers for rich sculptural depth)
        for f in range(8):
            u = f / 7.0
            rx = side * (0.36 + u * 1.08)
            ry = 0.30 - u * 0.34
            rz = 2.54 + u * 0.96
            dx = side * (0.38 + u * 0.45)
            dy = -0.88
            dz = -0.08 + u * 0.42
            flen = 0.56 + math.sin(u * math.pi) * 0.36
            add_feather(bm, (rx, ry, rz), (dx, dy, dz), flen, 0.11, 0.032, roll=side * 0.18)

    mesh = bpy.data.meshes.new("IcePegasusMesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("IcePegasus", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(make_ice_material("PolishedSculptureIce"))
    finalize_and_export(obj, os.path.join(OUT_DIR, "ice_pegasus.glb"))


def build_ice_wolf():
    """Sculpts a noble standing/howling Arctic Wolf ice sculpture (Collage 03)."""
    clear_scene()
    bm = bmesh.new()

    # Rock plinth base
    add_ellipsoid(bm, (0, 0, 0.14), (0.65, 0.85, 0.18), u_segs=12, v_segs=8)

    # Torso
    add_metaball_or_tube_limb(
        bm,
        [(0, -0.58, 0.92), (0, -0.18, 0.96), (0, 0.25, 1.04), (0, 0.52, 1.12)],
        [0.21, 0.22, 0.27, 0.25],
        segments=14,
    )
    # Thick winter ruff / shoulders
    add_ellipsoid(bm, (0, 0.44, 1.14), (0.28, 0.30, 0.30), (0.2, 0, 0), 12, 10)

    # Neck & Head lifted proudly
    add_metaball_or_tube_limb(
        bm,
        [(0, 0.48, 1.22), (0, 0.62, 1.48), (0, 0.72, 1.66)],
        [0.21, 0.17, 0.14],
        segments=12,
    )
    add_ellipsoid(bm, (0, 0.76, 1.72), (0.14, 0.18, 0.15), (-0.15, 0, 0), 12, 10)
    # Snout
    add_metaball_or_tube_limb(
        bm,
        [(0, 0.82, 1.70), (0, 1.02, 1.66), (0, 1.14, 1.63)],
        [0.10, 0.075, 0.05],
        segments=10,
    )
    # Pointed wolf ears
    for side in (-1, 1):
        add_metaball_or_tube_limb(
            bm,
            [(side * 0.08, 0.68, 1.82), (side * 0.11, 0.69, 1.98)],
            [0.045, 0.012],
            segments=8,
        )

    # Four sturdy legs
    for side in (-1, 1):
        # Front legs
        add_metaball_or_tube_limb(
            bm,
            [(side * 0.16, 0.44, 1.00), (side * 0.17, 0.48, 0.58), (side * 0.17, 0.52, 0.18)],
            [0.11, 0.075, 0.065],
            segments=10,
        )
        # Hind legs
        add_metaball_or_tube_limb(
            bm,
            [(side * 0.17, -0.48, 0.90), (side * 0.18, -0.58, 0.54), (side * 0.17, -0.46, 0.18)],
            [0.12, 0.08, 0.065],
            segments=10,
        )

    # Bushy swept tail
    add_metaball_or_tube_limb(
        bm,
        [(0, -0.66, 0.92), (0, -0.96, 0.78), (0.04, -1.16, 0.52), (0.06, -1.24, 0.36)],
        [0.09, 0.13, 0.11, 0.04],
        segments=10,
    )

    mesh = bpy.data.meshes.new("IceWolfMesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("IceWolf", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(make_ice_material("PolishedSculptureIce"))
    finalize_and_export(obj, os.path.join(OUT_DIR, "ice_wolf.glb"))


def build_ice_dancer():
    """Sculpts a graceful Ice Ballerina/Dancer sculpture (Collage 03)."""
    clear_scene()
    bm = bmesh.new()

    # Fluted crystal base
    add_ellipsoid(bm, (0, 0, 0.12), (0.48, 0.48, 0.14), u_segs=14, v_segs=8)

    # Standing leg en pointe + gracefully raised arabesque leg
    add_metaball_or_tube_limb(
        bm,
        [(0.02, 0.0, 0.16), (0.02, 0.02, 0.62), (0.0, 0.0, 1.08)],
        [0.045, 0.068, 0.09],
        segments=10,
    )
    add_metaball_or_tube_limb(
        bm,
        [(-0.04, -0.02, 1.08), (-0.18, -0.32, 1.04), (-0.34, -0.62, 1.12)],
        [0.08, 0.06, 0.038],
        segments=10,
    )

    # Flowing crystalline tutu / skirt petals
    for k in range(10):
        ang = (k / 10.0) * math.tau
        dx = math.cos(ang)
        dy = math.sin(ang)
        add_feather(bm, (dx * 0.08, dy * 0.08, 1.14), (dx * 0.85, dy * 0.85, -0.32), 0.44, 0.14, 0.03)

    # Sculpted bodice, waist, shoulders, neck & head
    add_metaball_or_tube_limb(
        bm,
        [(0, 0, 1.08), (0, 0.02, 1.32), (0, 0.04, 1.56), (0, 0.03, 1.68)],
        [0.10, 0.085, 0.125, 0.055],
        segments=12,
    )
    add_ellipsoid(bm, (0, 0.04, 1.82), (0.105, 0.12, 0.135), (0, 0, 0), 12, 10)
    # Crown / hair bun
    add_ellipsoid(bm, (0, -0.06, 1.94), (0.065, 0.065, 0.065), (0, 0, 0), 10, 8)

    # Graceful raised dancer arms
    add_metaball_or_tube_limb(
        bm,
        [(-0.14, 0.04, 1.54), (-0.36, 0.14, 1.78), (-0.28, 0.18, 2.08), (-0.12, 0.16, 2.22)],
        [0.045, 0.038, 0.032, 0.024],
        segments=8,
    )
    add_metaball_or_tube_limb(
        bm,
        [(0.14, 0.04, 1.54), (0.42, 0.18, 1.66), (0.64, 0.28, 1.82)],
        [0.045, 0.036, 0.025],
        segments=8,
    )

    mesh = bpy.data.meshes.new("IceDancerMesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("IceDancer", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(make_ice_material("PolishedSculptureIce"))
    finalize_and_export(obj, os.path.join(OUT_DIR, "ice_dancer.glb"))


if __name__ == "__main__":
    build_pegasus()
    build_ice_wolf()
    build_ice_dancer()
