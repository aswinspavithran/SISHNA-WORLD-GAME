"""
Builds a sleek, realistic futuristic Personal Spacecraft (.glb) for SISHNA-WORLD: Galaxy Zone.
- Multi-part metallic composite hull, swept delta wings, panoramic tinted cockpit canopy,
  twin glowing ion thruster nacelles, ventral landing struts, and navigation beacons.
- Grounded at min_z = 0 (minY = 0 in glTF), UV-unwrapped with vertex colors + PBR materials.
"""
import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix

OUT_DIR = "/workspace/assets/models/galaxy_zone"
OUT_PATH = os.path.join(OUT_DIR, "personal_spacecraft.glb")
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr_mat(name, base_color, metallic=0.5, roughness=0.35, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_box_uv(obj):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=66.0, island_margin=0.02)
    bpy.ops.object.mode_set(mode='OBJECT')
    obj.select_set(False)


def build_fuselage(mat_hull, mat_trim):
    bm = bmesh.new()
    # Profile rings along Y (nose at +Y, tail at -Y)
    # (y, half_width, top_z, bot_z)
    stations = [
        (3.40, 0.04, 0.86, 0.80),   # sleek nose tip
        (2.85, 0.34, 1.02, 0.72),   # forward nose cone
        (2.05, 0.68, 1.24, 0.64),   # cockpit forward
        (1.00, 0.96, 1.48, 0.56),   # mid cockpit peak
        (-0.20, 1.08, 1.46, 0.54),  # cabin spine
        (-1.45, 1.02, 1.32, 0.58),  # rear deck
        (-2.35, 0.82, 1.12, 0.66),  # engine bulkhead
        (-2.65, 0.64, 0.98, 0.72),  # tail cap
    ]
    segs = 14
    rings = []
    for y, hw, tz, bz in stations:
        cz = 0.5 * (tz + bz)
        rz = 0.5 * (tz - bz)
        ring = []
        for i in range(segs):
            a = (i / segs) * math.tau
            ca = math.cos(a)
            sa = math.sin(a)
            # Subtle flattened belly, sculpted upper chine
            x = ca * hw
            z = cz + (sa * rz * (0.85 if sa < 0 else 1.05))
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)

    for r in range(len(rings) - 1):
        r0, r1 = rings[r], rings[r + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))

    # Cap nose & tail
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new("HullMesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("SpacecraftHull", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat_hull)
    for p in obj.data.polygons:
        p.use_smooth = True
    add_box_uv(obj)
    return obj


def build_cockpit_canopy(mat_glass):
    bm = bmesh.new()
    stations = [
        (2.15, 0.14, 1.18, 1.14),
        (1.60, 0.46, 1.48, 1.16),
        (0.85, 0.62, 1.66, 1.18),
        (0.05, 0.58, 1.62, 1.18),
        (-0.65, 0.36, 1.44, 1.18),
    ]
    segs = 12
    rings = []
    for y, hw, tz, bz in stations:
        cz = 0.5 * (tz + bz)
        rz = 0.5 * (tz - bz)
        ring = []
        for i in range(segs):
            a = (i / segs) * math.tau
            x = math.cos(a) * hw
            z = cz + math.sin(a) * rz
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)

    for r in range(len(rings) - 1):
        r0, r1 = rings[r], rings[r + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new("CanopyMesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("CockpitCanopy", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat_glass)
    for p in obj.data.polygons:
        p.use_smooth = True
    add_box_uv(obj)
    return obj


def build_wings(mat_hull, mat_trim, mat_cyan):
    objs = []
    for side in (-1.0, 1.0):
        bm = bmesh.new()
        # Swept delta wing cross-sections from root to tip
        # (x, y_front, y_back, z_mid, thickness)
        sections = [
            (0.82 * side, 0.95, -1.75, 0.88, 0.22),
            (1.65 * side, 0.25, -1.95, 0.84, 0.16),
            (2.65 * side, -0.55, -2.15, 0.78, 0.10),
            (3.10 * side, -1.05, -2.10, 0.96, 0.07),  # canted wingtip
        ]
        rings = []
        for x, yf, yb, zm, th in sections:
            ym = 0.5 * (yf + yb)
            pts = [
                (x, yf, zm),
                (x, ym, zm + th * 0.6),
                (x, yb, zm),
                (x, ym, zm - th * 0.45),
            ]
            rings.append([bm.verts.new(p) for p in pts])

        for r in range(len(rings) - 1):
            r0, r1 = rings[r], rings[r + 1]
            for i in range(4):
                ni = (i + 1) % 4
                if side > 0:
                    bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
                else:
                    bm.faces.new((r0[ni], r0[i], r1[i], r1[ni]))
        bm.faces.new(rings[-1] if side > 0 else list(reversed(rings[-1])))
        bm.faces.new(list(reversed(rings[0])) if side > 0 else rings[0])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

        mesh = bpy.data.meshes.new(f"WingMesh_{'R' if side > 0 else 'L'}")
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new(f"Wing_{'R' if side > 0 else 'L'}", mesh)
        bpy.context.collection.objects.link(obj)
        obj.data.materials.append(mat_hull)
        add_box_uv(obj)
        objs.append(obj)

        # Glowing wingtip light bar
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(3.08 * side, -1.55, 0.96))
        tip = bpy.context.active_object
        tip.name = f"WingBeacon_{'R' if side > 0 else 'L'}"
        tip.scale = (0.08, 0.85, 0.08)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        tip.data.materials.append(mat_cyan)
        add_box_uv(tip)
        objs.append(tip)

        # Twin engine nacelles + glowing thruster cores
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=16, radius=0.34, depth=1.85,
            location=(1.18 * side, -1.45, 0.90),
            rotation=(math.pi * 0.5, 0.0, 0.0)
        )
        nac = bpy.context.active_object
        nac.name = f"Nacelle_{'R' if side > 0 else 'L'}"
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        nac.data.materials.append(mat_trim)
        for p in nac.data.polygons:
            p.use_smooth = True
        add_box_uv(nac)
        objs.append(nac)

        bpy.ops.mesh.primitive_cylinder_add(
            vertices=16, radius=0.25, depth=0.18,
            location=(1.18 * side, -2.38, 0.90),
            rotation=(math.pi * 0.5, 0.0, 0.0)
        )
        thr = bpy.context.active_object
        thr.name = f"ThrusterCore_{'R' if side > 0 else 'L'}"
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        thr.data.materials.append(mat_cyan)
        add_box_uv(thr)
        objs.append(thr)

    # Central dorsal tail fin
    bm = bmesh.new()
    fin_pts = [
        (0.0, -0.45, 1.42),
        (0.0, -2.20, 1.15),
        (0.0, -2.35, 2.05),
        (0.0, -1.55, 2.02),
    ]
    v_l = [bm.verts.new((-0.055, y, z)) for _, y, z in fin_pts]
    v_r = [bm.verts.new((0.055, y, z)) for _, y, z in fin_pts]
    bm.faces.new(v_l)
    bm.faces.new(list(reversed(v_r)))
    for i in range(4):
        ni = (i + 1) % 4
        bm.faces.new((v_l[i], v_r[i], v_r[ni], v_l[ni]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    fmesh = bpy.data.meshes.new("TailFinMesh")
    bm.to_mesh(fmesh)
    bm.free()
    fin = bpy.data.objects.new("DorsalFin", fmesh)
    bpy.context.collection.objects.link(fin)
    fin.data.materials.append(mat_trim)
    add_box_uv(fin)
    objs.append(fin)

    # Center main thruster ring
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=18, radius=0.36, depth=0.20,
        location=(0.0, -2.66, 0.85),
        rotation=(math.pi * 0.5, 0.0, 0.0)
    )
    cthr = bpy.context.active_object
    cthr.name = "CenterThruster"
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    cthr.data.materials.append(mat_cyan)
    add_box_uv(cthr)
    objs.append(cthr)

    return objs


def build_landing_gear(mat_dark, mat_gold):
    objs = []
    # Three grounded landing struts + pads (min_z = 0.0)
    pads = [
        (0.0, 1.75),
        (-1.12, -1.10),
        (1.12, -1.10),
    ]
    for idx, (px, py) in enumerate(pads):
        # Strut
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=10, radius=0.065, depth=0.62,
            location=(px, py, 0.36)
        )
        strut = bpy.context.active_object
        strut.name = f"LandingStrut_{idx}"
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        strut.data.materials.append(mat_dark)
        add_box_uv(strut)
        objs.append(strut)

        # Foot pad grounded at z = 0.0
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=12, radius=0.22, depth=0.08,
            location=(px, py, 0.04)
        )
        pad = bpy.context.active_object
        pad.name = f"LandingPad_{idx}"
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        pad.data.materials.append(mat_gold)
        add_box_uv(pad)
        objs.append(pad)

    return objs


def main():
    clear_scene()

    mat_hull = make_pbr_mat("CraftHull", (0.86, 0.90, 0.96), metallic=0.62, roughness=0.26)
    mat_trim = make_pbr_mat("CraftTrim", (0.14, 0.18, 0.28), metallic=0.72, roughness=0.34)
    mat_glass = make_pbr_mat("CraftCanopy", (0.08, 0.34, 0.56), metallic=0.18, roughness=0.08, emission=(0.14, 0.55, 0.85), emission_strength=0.45)
    mat_cyan = make_pbr_mat("CraftThrusterCyan", (0.36, 0.92, 1.0), metallic=0.1, roughness=0.2, emission=(0.32, 0.88, 1.0), emission_strength=3.2)
    mat_gold = make_pbr_mat("CraftGoldTrim", (0.88, 0.72, 0.38), metallic=0.82, roughness=0.28)
    mat_dark = make_pbr_mat("CraftGearDark", (0.12, 0.14, 0.18), metallic=0.75, roughness=0.42)

    all_objs = []
    all_objs.append(build_fuselage(mat_hull, mat_trim))
    all_objs.append(build_cockpit_canopy(mat_glass))
    all_objs.extend(build_wings(mat_hull, mat_trim, mat_cyan))
    all_objs.extend(build_landing_gear(mat_dark, mat_gold))

    # Ensure exact grounding min_z = 0
    min_z = min(
        (obj.matrix_world @ Vector(corner)).z
        for obj in all_objs
        for corner in obj.bound_box
    )
    if abs(min_z) > 1e-4:
        for obj in all_objs:
            obj.location.z -= min_z

    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=OUT_PATH,
        export_format='GLB',
        export_lights=False,
        export_yup=True,
    )
    print(f"Exported {OUT_PATH} ({os.path.getsize(OUT_PATH)} bytes)")


if __name__ == "__main__":
    main()
