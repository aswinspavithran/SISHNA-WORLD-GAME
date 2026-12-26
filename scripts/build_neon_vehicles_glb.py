"""
Build hyper-realistic 3D GLB vehicle assets for SISHNA-WORLD Neon City:
  1. assets/models/neon_city/neon_supercar.glb   (Sculpted aerodynamic sports car with articulated wheel pivots)
  2. assets/models/neon_city/neon_luxury_yacht.glb (Multi-deck luxury yacht with teak deck, glass bridge & LED waterline)
  3. assets/models/neon_city/neon_airship.glb    (Futuristic NEON CITY blimp with tail fins, gondola & glowing panels)

Run with:
  blender --background --python scripts/build_neon_vehicles_glb.py
"""
import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix

OUT_DIR = "/workspace/assets/models/neon_city"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.35, metallic=0.2, emission=None, emission_strength=0.0, alpha=1.0, clearcoat=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if clearcoat > 0.0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = clearcoat
        bsdf.inputs["Coat Roughness"].default_value = 0.08
    if emission is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = "BLEND"
    return mat


def add_uv_box_projection(obj):
    """Simple tri-planar / cube UV projection so every mesh has valid TEXCOORD_0."""
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_layer = mesh.uv_layers.active.data
    for poly in mesh.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop_idx in poly.loop_indices:
            v = mesh.vertices[mesh.loops[loop_idx].vertex_index].co
            if az >= ax and az >= ay:
                uv_layer[loop_idx].uv = (v.x * 0.5 + 0.5, v.y * 0.5 + 0.5)
            elif ax >= ay and ax >= az:
                uv_layer[loop_idx].uv = (v.y * 0.5 + 0.5, v.z * 0.5 + 0.5)
            else:
                uv_layer[loop_idx].uv = (v.x * 0.5 + 0.5, v.z * 0.5 + 0.5)


def set_smooth(obj):
    for p in obj.data.polygons:
        p.use_smooth = True


def ground_root_objects(objs):
    """Shift all objects in Z so the lowest vertex sits cleanly at Z = 0."""
    min_z = 1e9
    for obj in objs:
        if obj.type != "MESH":
            continue
        mw = obj.matrix_world
        for v in obj.data.vertices:
            wz = (mw @ v.co).z
            if wz < min_z:
                min_z = wz
    if min_z < 1e8 and abs(min_z) > 1e-4:
        for obj in objs:
            if obj.parent is None:
                obj.location.z -= min_z


def export_glb(filepath):
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        export_lights=False,
        export_cameras=False,
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
    )
    print(f"[EXPORTED] {filepath}")


# =============================================================================
# 1. HYPER-REALISTIC FUTURISTIC SPORTS CAR (Forward = +Y in Blender -> +Z in GLTF)
# =============================================================================
def build_supercar():
    clear_scene()

    paint_mat = make_mat("CarPaint", (0.06, 0.22, 0.58), roughness=0.14, metallic=0.82, clearcoat=1.0)
    carbon_mat = make_mat("CarbonFiber", (0.06, 0.07, 0.09), roughness=0.36, metallic=0.45)
    glass_mat = make_mat("TintedGlass", (0.04, 0.08, 0.14), roughness=0.06, metallic=0.35, alpha=0.82, clearcoat=1.0)
    tyre_mat = make_mat("RubberTyre", (0.04, 0.045, 0.055), roughness=0.84, metallic=0.05)
    alloy_mat = make_mat("AlloyRim", (0.76, 0.82, 0.90), roughness=0.18, metallic=0.92)
    caliper_mat = make_mat("BrakeCaliper", (0.95, 0.14, 0.22), roughness=0.28, metallic=0.6)
    headlight_mat = make_mat("HeadlightLED", (0.85, 0.98, 1.0), roughness=0.1, metallic=0.0, emission=(0.55, 0.95, 1.0), emission_strength=4.5)
    taillight_mat = make_mat("TaillightLED", (1.0, 0.12, 0.35), roughness=0.1, metallic=0.0, emission=(1.0, 0.1, 0.38), emission_strength=4.2)
    neon_trim_mat = make_mat("NeonAccent", (0.2, 0.9, 1.0), roughness=0.15, metallic=0.1, emission=(0.18, 0.88, 1.0), emission_strength=3.2)

    all_objs = []

    # Sculpted lofted sports car body via cross-section profiles along Y (-2.35 rear to +2.45 front)
    # Each profile: (y, half_width, bottom_z, belt_z, top_z, cabin_half_w)
    profiles = [
        (-2.35, 0.88, 0.22, 0.68, 0.72, 0.72),
        (-2.10, 0.98, 0.20, 0.78, 0.84, 0.78),
        (-1.65, 1.04, 0.18, 0.84, 0.92, 0.80),
        (-1.05, 1.02, 0.17, 0.82, 1.08, 0.68),
        (-0.35, 0.98, 0.17, 0.79, 1.24, 0.60),
        (0.35,  0.99, 0.17, 0.78, 1.21, 0.58),
        (0.95,  1.03, 0.18, 0.76, 0.86, 0.76),
        (1.65,  1.01, 0.18, 0.68, 0.74, 0.80),
        (2.15,  0.90, 0.19, 0.54, 0.58, 0.72),
        (2.42,  0.74, 0.21, 0.40, 0.43, 0.58),
    ]

    bm = bmesh.new()
    rings = []
    for y, hw, bz, belt_z, tz, chw in profiles:
        # 10-vertex symmetric cross section (CCW looking from +Y)
        pts = [
            Vector((0.0, y, bz)),
            Vector((hw * 0.72, y, bz + 0.02)),
            Vector((hw, y, bz + 0.24)),
            Vector((hw * 0.97, y, belt_z)),
            Vector((chw, y, tz)),
            Vector((0.0, y, tz + 0.04)),
            Vector((-chw, y, tz)),
            Vector((-hw * 0.97, y, belt_z)),
            Vector((-hw, y, bz + 0.24)),
            Vector((-hw * 0.72, y, bz + 0.02)),
        ]
        rings.append([bm.verts.new(p) for p in pts])

    for i in range(len(rings) - 1):
        r0 = rings[i]
        r1 = rings[i + 1]
        n = len(r0)
        for j in range(n):
            jn = (j + 1) % n
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))

    # Cap front & rear
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    body_mesh = bpy.data.meshes.new("SupercarBodyMesh")
    bm.to_mesh(body_mesh)
    bm.free()

    body_obj = bpy.data.objects.new("SupercarBody", body_mesh)
    bpy.context.collection.objects.link(body_obj)
    body_obj.data.materials.append(paint_mat)
    # Apply 1 level of Catmull-Clark subdivision for smooth hyper-real curves
    mod = body_obj.modifiers.new("Subsurf", "SUBSURF")
    mod.levels = 1
    mod.render_levels = 1
    bpy.context.view_layer.objects.active = body_obj
    bpy.ops.object.modifier_apply(modifier="Subsurf")
    set_smooth(body_obj)
    add_uv_box_projection(body_obj)
    all_objs.append(body_obj)

    # Sculpted Glass Canopy Dome (separate smooth glass shell seated on cabin)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=1.0, location=(0, -0.05, 0.88))
    canopy = bpy.context.active_object
    canopy.name = "SupercarCanopy"
    canopy.scale = (0.64, 1.18, 0.40)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    canopy.data.materials.append(glass_mat)
    set_smooth(canopy)
    add_uv_box_projection(canopy)
    all_objs.append(canopy)

    # Carbon Front Splitter, Side Skirts, Rear Diffuser & Aero Rear Wing
    def add_box(name, loc, scale, mat, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
        o = bpy.context.active_object
        o.name = name
        o.scale = scale
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        o.data.materials.append(mat)
        add_uv_box_projection(o)
        all_objs.append(o)
        return o

    add_box("FrontSplitter", (0, 2.36, 0.21), (1.92, 0.42, 0.06), carbon_mat)
    add_box("RearDiffuser", (0, -2.30, 0.23), (1.84, 0.36, 0.16), carbon_mat)
    for sx in (-1, 1):
        add_box(f"SideSkirt_{sx}", (sx * 1.01, 0.0, 0.20), (0.10, 2.75, 0.09), carbon_mat)
        add_box(f"SideNeon_{sx}", (sx * 1.04, 0.0, 0.24), (0.04, 2.55, 0.045), neon_trim_mat)
        add_box(f"WingStrut_{sx}", (sx * 0.66, -2.14, 0.86), (0.07, 0.28, 0.36), carbon_mat, (0.18, 0, 0))
        add_box(f"SideMirror_{sx}", (sx * 0.94, 0.62, 0.90), (0.22, 0.14, 0.09), paint_mat, (0, 0, sx * -0.18))
        # Swept LED Headlight Blades
        add_box(f"Headlight_{sx}", (sx * 0.66, 2.24, 0.50), (0.38, 0.14, 0.065), headlight_mat, (0.12, 0, sx * -0.26))
        # Hood aero vent accent
        add_box(f"HoodVent_{sx}", (sx * 0.34, 1.48, 0.72), (0.22, 0.46, 0.04), carbon_mat, (-0.16, 0, 0))

    # Rear Aero Wing + Glowing Edge
    add_box("RearWing", (0, -2.22, 1.05), (2.06, 0.34, 0.06), carbon_mat, (-0.10, 0, 0))
    add_box("RearWingGlow", (0, -2.38, 1.05), (2.04, 0.04, 0.04), neon_trim_mat)
    # Full-Width Taillight Bar
    add_box("TaillightBar", (0, -2.34, 0.62), (1.76, 0.06, 0.085), taillight_mat)

    # 4 Articulated Wheels (parented to Empty pivots at exact hub centers!)
    wheel_specs = [
        ("Wheel_FL", -0.96, 1.44, 0.37, 0.32),
        ("Wheel_FR",  0.96, 1.44, 0.37, 0.32),
        ("Wheel_RL", -0.99, -1.38, 0.39, 0.36),
        ("Wheel_RR",  0.99, -1.38, 0.39, 0.36),
    ]
    for wname, wx, wy, wr, ww in wheel_specs:
        pivot = bpy.data.objects.new(wname, None)
        pivot.location = (wx, wy, wr)
        bpy.context.collection.objects.link(pivot)
        all_objs.append(pivot)

        # Tyre cylinder
        bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=wr, depth=ww, location=(0, 0, 0), rotation=(0, math.pi / 2, 0))
        tyre = bpy.context.active_object
        tyre.name = f"{wname}_Tyre"
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        tyre.data.materials.append(tyre_mat)
        set_smooth(tyre)
        add_uv_box_projection(tyre)
        tyre.parent = pivot
        all_objs.append(tyre)

        # Alloy Rim
        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=wr * 0.68, depth=ww + 0.02, location=(0, 0, 0), rotation=(0, math.pi / 2, 0))
        rim = bpy.context.active_object
        rim.name = f"{wname}_Rim"
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        rim.data.materials.append(alloy_mat)
        set_smooth(rim)
        add_uv_box_projection(rim)
        rim.parent = pivot
        all_objs.append(rim)

        # Neon Rim Ring
        bpy.ops.mesh.primitive_torus_add(
            major_radius=wr * 0.66,
            minor_radius=0.024,
            major_segments=24,
            minor_segments=8,
            location=(math.copysign(ww * 0.51, wx), 0, 0),
            rotation=(0, math.pi / 2, 0),
        )
        ring = bpy.context.active_object
        ring.name = f"{wname}_NeonRing"
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        ring.data.materials.append(neon_trim_mat)
        set_smooth(ring)
        add_uv_box_projection(ring)
        ring.parent = pivot
        all_objs.append(ring)

        # Brake Caliper accent
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(math.copysign(ww * 0.25, wx), 0.12, 0.06))
        cal = bpy.context.active_object
        cal.name = f"{wname}_Caliper"
        cal.scale = (0.12, 0.16, 0.20)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        cal.data.materials.append(caliper_mat)
        add_uv_box_projection(cal)
        cal.parent = pivot
        all_objs.append(cal)

    bpy.context.view_layer.update()
    ground_root_objects(all_objs)
    export_glb(os.path.join(OUT_DIR, "neon_supercar.glb"))


# =============================================================================
# 2. HYPER-REALISTIC LUXURY YACHT / HARBOUR SHIP (Forward = +Y -> +Z in GLTF)
# =============================================================================
def build_luxury_yacht():
    clear_scene()

    hull_white = make_mat("YachtHullWhite", (0.93, 0.96, 1.0), roughness=0.16, metallic=0.22, clearcoat=1.0)
    hull_navy = make_mat("YachtHullNavy", (0.06, 0.11, 0.24), roughness=0.22, metallic=0.38, clearcoat=0.8)
    teak_mat = make_mat("TeakDeck", (0.48, 0.31, 0.17), roughness=0.62, metallic=0.04)
    glass_mat = make_mat("YachtGlass", (0.05, 0.12, 0.22), roughness=0.06, metallic=0.45, clearcoat=1.0)
    warm_win = make_mat("WarmCabinWindow", (1.0, 0.86, 0.58), roughness=0.15, metallic=0.0, emission=(1.0, 0.78, 0.42), emission_strength=2.8)
    neon_cyan = make_mat("YachtNeonCyan", (0.28, 0.92, 1.0), roughness=0.15, metallic=0.1, emission=(0.18, 0.88, 1.0), emission_strength=3.4)
    chrome_mat = make_mat("YachtChrome", (0.85, 0.90, 0.96), roughness=0.12, metallic=0.95)

    all_objs = []

    # Sculpted yacht hull lofted along Y (-6.2 stern to +7.8 pointed bow)
    hull_profiles = [
        (-6.2, 2.05, 0.00, 1.35),
        (-4.5, 2.25, -0.05, 1.48),
        (-1.5, 2.38, -0.08, 1.58),
        (2.0,  2.15, -0.04, 1.72),
        (4.8,  1.42, 0.12, 1.92),
        (6.6,  0.58, 0.42, 2.08),
        (7.8,  0.06, 0.95, 2.22),
    ]
    bm = bmesh.new()
    rings = []
    for y, hw, kz, dz in hull_profiles:
        pts = [
            Vector((0.0, y, kz)),
            Vector((hw * 0.65, y, kz + (dz - kz) * 0.32)),
            Vector((hw, y, dz)),
            Vector((0.0, y, dz + 0.04)),
            Vector((-hw, y, dz)),
            Vector((-hw * 0.65, y, kz + (dz - kz) * 0.32)),
        ]
        rings.append([bm.verts.new(p) for p in pts])

    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        n = len(r0)
        for j in range(n):
            jn = (j + 1) % n
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    hull_mesh = bpy.data.meshes.new("YachtHullMesh")
    bm.to_mesh(hull_mesh)
    bm.free()
    hull_obj = bpy.data.objects.new("YachtHull", hull_mesh)
    bpy.context.collection.objects.link(hull_obj)
    hull_obj.data.materials.append(hull_white)
    mod = hull_obj.modifiers.new("Subsurf", "SUBSURF")
    mod.levels = 1
    bpy.context.view_layer.objects.active = hull_obj
    bpy.ops.object.modifier_apply(modifier="Subsurf")
    set_smooth(hull_obj)
    add_uv_box_projection(hull_obj)
    all_objs.append(hull_obj)

    def add_box(name, loc, scale, mat, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
        o = bpy.context.active_object
        o.name = name
        o.scale = scale
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        o.data.materials.append(mat)
        add_uv_box_projection(o)
        all_objs.append(o)
        return o

    # Teak Aft Deck & Swim Platform
    add_box("TeakDeck", (0, -0.5, 1.56), (3.85, 10.6, 0.14), teak_mat)
    add_box("SwimPlatform", (0, -6.55, 0.52), (3.8, 1.15, 0.18), teak_mat)

    # Lower Deck Superstructure & Warm Illuminated Cabin Windows
    add_box("MainCabin", (0, -0.4, 2.38), (3.35, 6.8, 1.55), hull_white)
    add_box("MainGlassWrap", (0, 0.25, 2.48), (3.42, 5.2, 0.78), glass_mat)
    add_box("WarmInteriorGlow", (0, -0.2, 2.45), (3.44, 4.4, 0.44), warm_win)

    # Upper Flybridge Deck, Helm Windshield & Radar Arch
    add_box("UpperDeck", (0, -0.7, 3.30), (3.1, 5.4, 0.24), hull_white)
    add_box("FlybridgeGlass", (0, 1.65, 3.72), (2.7, 1.25, 0.68), glass_mat, (-0.32, 0, 0))
    add_box("RadarArchTop", (0, -1.65, 4.78), (3.15, 0.65, 0.22), hull_white)
    add_box("RadarArchGlow", (0, -1.65, 4.92), (3.05, 0.18, 0.08), neon_cyan)
    for sx in (-1, 1):
        add_box(f"ArchStrut_{sx}", (sx * 1.42, -1.55, 4.05), (0.24, 0.58, 1.45), hull_white, (-0.25, 0, 0))
        add_box(f"HullStripe_{sx}", (sx * 2.18, 0.0, 1.38), (0.14, 11.2, 0.16), hull_navy)
        add_box(f"WaterlineNeon_{sx}", (sx * 2.14, -0.2, 1.16), (0.10, 10.8, 0.09), neon_cyan)
        add_box(f"BowRail_{sx}", (sx * 1.45, 4.2, 2.18), (0.06, 4.4, 0.06), chrome_mat, (0.08, 0, sx * 0.22))

    # Sat-dome on Radar Arch
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=8, radius=0.34, location=(0, -1.65, 5.15))
    dome = bpy.context.active_object
    dome.name = "RadarDome"
    dome.data.materials.append(hull_white)
    set_smooth(dome)
    add_uv_box_projection(dome)
    all_objs.append(dome)

    bpy.context.view_layer.update()
    ground_root_objects(all_objs)
    export_glb(os.path.join(OUT_DIR, "neon_luxury_yacht.glb"))


# =============================================================================
# 3. FUTURISTIC NEON CITY AIRSHIP / BLIMP (Forward = +Y -> +Z in GLTF)
# =============================================================================
def build_neon_airship():
    clear_scene()

    env_mat = make_mat("AirshipEnvelope", (0.10, 0.16, 0.42), roughness=0.28, metallic=0.55, clearcoat=0.6)
    rib_mat = make_mat("AirshipRibs", (0.22, 0.30, 0.58), roughness=0.32, metallic=0.68)
    gondola_mat = make_mat("GondolaBody", (0.12, 0.16, 0.26), roughness=0.32, metallic=0.72)
    glass_mat = make_mat("GondolaGlass", (0.18, 0.65, 0.95), roughness=0.10, metallic=0.25, emission=(0.14, 0.62, 0.98), emission_strength=1.8)
    neon_cyan = make_mat("BlimpCyan", (0.35, 0.95, 1.0), roughness=0.15, metallic=0.1, emission=(0.22, 0.92, 1.0), emission_strength=3.8)
    neon_mag = make_mat("BlimpMagenta", (1.0, 0.32, 0.88), roughness=0.15, metallic=0.1, emission=(0.98, 0.24, 0.86), emission_strength=3.6)

    all_objs = []

    # Sleek elongated teardrop airship envelope
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=18, radius=1.0, location=(0, 0, 5.2))
    env = bpy.context.active_object
    env.name = "AirshipEnvelope"
    env.scale = (3.4, 9.6, 3.2)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    # Taper the rear slightly for realistic teardrop blimp silhouette
    for v in env.data.vertices:
        if v.co.y < 0:
            t = min(1.0, abs(v.co.y) / 9.6)
            taper = 1.0 - 0.28 * (t ** 1.6)
            v.co.x *= taper
            v.co.z *= taper
    env.data.materials.append(env_mat)
    set_smooth(env)
    add_uv_box_projection(env)
    all_objs.append(env)

    # Glowing Neon Equatorial Rings around the envelope
    for ry, rad, mat in [(-5.4, 2.35, neon_mag), (-1.5, 3.34, neon_cyan), (3.2, 3.12, neon_cyan), (6.5, 2.35, neon_mag)]:
        bpy.ops.mesh.primitive_torus_add(
            major_radius=rad,
            minor_radius=0.12,
            major_segments=32,
            minor_segments=8,
            location=(0, ry, 5.2),
            rotation=(math.pi / 2, 0, 0),
        )
        ring = bpy.context.active_object
        ring.name = f"BlimpRing_{ry}"
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        ring.data.materials.append(mat)
        set_smooth(ring)
        add_uv_box_projection(ring)
        all_objs.append(ring)

    def add_box(name, loc, scale, mat, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
        o = bpy.context.active_object
        o.name = name
        o.scale = scale
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        o.data.materials.append(mat)
        add_uv_box_projection(o)
        all_objs.append(o)
        return o

    # 4 Tail Stabilizer Fins (Top, Bottom, Left, Right) with glowing magenta edges
    add_box("FinTop", (0, -7.2, 7.2), (0.22, 3.8, 2.2), rib_mat, (-0.18, 0, 0))
    add_box("FinTopGlow", (0, -7.4, 8.25), (0.26, 3.4, 0.14), neon_mag)
    add_box("FinBot", (0, -7.2, 3.2), (0.22, 3.5, 1.8), rib_mat, (0.18, 0, 0))
    for sx in (-1, 1):
        add_box(f"FinSide_{sx}", (sx * 2.5, -7.2, 5.2), (2.2, 3.6, 0.22), rib_mat, (0, 0, sx * 0.14))
        add_box(f"FinSideGlow_{sx}", (sx * 3.55, -7.4, 5.2), (0.14, 3.2, 0.26), neon_cyan)
        # Side illuminated LED billboard frames
        add_box(f"SidePanelFrame_{sx}", (sx * 3.42, 0.4, 5.2), (0.14, 7.6, 1.85), neon_cyan)

    # Suspended Panoramic Gondola Cabin underneath
    add_box("GondolaHull", (0, 0.6, 1.45), (1.75, 5.4, 1.35), gondola_mat)
    add_box("GondolaWindows", (0, 0.8, 1.55), (1.82, 4.5, 0.62), glass_mat)
    add_box("GondolaKeelGlow", (0, 0.6, 0.78), (1.45, 4.8, 0.12), neon_cyan)

    # Twin Side Engine Thruster Pods
    for sx in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.42, depth=1.6, location=(sx * 1.45, -0.4, 1.45), rotation=(math.pi / 2, 0, 0))
        pod = bpy.context.active_object
        pod.name = f"Thruster_{sx}"
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        pod.data.materials.append(gondola_mat)
        set_smooth(pod)
        add_uv_box_projection(pod)
        all_objs.append(pod)

        bpy.ops.mesh.primitive_torus_add(major_radius=0.38, minor_radius=0.07, major_segments=16, minor_segments=8, location=(sx * 1.45, -1.22, 1.45), rotation=(math.pi / 2, 0, 0))
        glow = bpy.context.active_object
        glow.name = f"ThrusterGlow_{sx}"
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        glow.data.materials.append(neon_mag)
        set_smooth(glow)
        add_uv_box_projection(glow)
        all_objs.append(glow)

    bpy.context.view_layer.update()
    ground_root_objects(all_objs)
    export_glb(os.path.join(OUT_DIR, "neon_airship.glb"))


if __name__ == "__main__":
    build_supercar()
    build_luxury_yacht()
    build_neon_airship()
    print("ALL NEON CITY VEHICLE GLBs BUILT SUCCESSFULLY.")
