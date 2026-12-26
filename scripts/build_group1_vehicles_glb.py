"""
Build all 17 Group 1 realistic 3D GLB vehicles for SISHNA-WORLD:

Sishna's Mansion (5):
  1. assets/models/vehicles/mansion_luxury_suv.glb
  2. assets/models/vehicles/mansion_electric_golf_cart.glb
  3. assets/models/vehicles/mansion_electric_buggy.glb
  4. assets/models/vehicles/mansion_standard_bicycle.glb
  5. assets/models/vehicles/mansion_tandem_bicycle.glb

Jyothi Engineering College (7):
  6. assets/models/vehicles/jec_electric_scooter.glb
  7. assets/models/vehicles/jec_commuter_motorcycle.glb
  8. assets/models/vehicles/jec_sport_motorcycle.glb
  9. assets/models/vehicles/jec_standard_bicycle.glb
 10. assets/models/vehicles/jec_tandem_bicycle.glb
 11. assets/models/vehicles/jec_campus_buggy.glb
 12. assets/models/vehicles/jec_compact_hatchback.glb

GECT Thrissur (5):
 13. assets/models/vehicles/gect_electric_scooter.glb
 14. assets/models/vehicles/gect_commuter_motorcycle.glb
 15. assets/models/vehicles/gect_sport_motorcycle.glb
 16. assets/models/vehicles/gect_standard_bicycle.glb
 17. assets/models/vehicles/gect_tandem_bicycle.glb

Conventions:
  - Forward = +Y in Blender (-> +Z in GLTF / Three.js)
  - Up = +Z in Blender (-> +Y in GLTF / Three.js)
  - Grounded cleanly at min_z = 0 (minY = 0 on export)
  - Articulated named parts with proper pivot origins:
      Wheel_FL, Wheel_FR, Wheel_RL, Wheel_RR (or Wheel_Front, Wheel_Rear)
      Door_FL, Door_FR, Door_RL, Door_RR, Tailgate (hinge-pivoted)
      Crank_Front, Crank_Rear (axle-pivoted for bicycles/tandems)
      Steering (handlebar / steering wheel)

Run with:
  blender --background --python scripts/build_group1_vehicles_glb.py
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix

OUT_DIR = "/workspace/assets/models/vehicles"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(
    name,
    color,
    roughness=0.35,
    metallic=0.2,
    emission=None,
    emission_strength=0.0,
    alpha=1.0,
    clearcoat=0.0,
):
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


def add_uv_box(obj):
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_layer = mesh.uv_layers.active.data
    for poly in mesh.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in poly.loop_indices:
            v = mesh.vertices[mesh.loops[li].vertex_index].co
            if az >= ax and az >= ay:
                uv_layer[li].uv = (v.x * 0.5 + 0.5, v.y * 0.5 + 0.5)
            elif ax >= ay and ax >= az:
                uv_layer[li].uv = (v.y * 0.5 + 0.5, v.z * 0.5 + 0.5)
            else:
                uv_layer[li].uv = (v.x * 0.5 + 0.5, v.z * 0.5 + 0.5)


def set_smooth(obj):
    for p in obj.data.polygons:
        p.use_smooth = True


def add_box(name, loc, scale, mat, rot=(0, 0, 0), parent=None, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if bevel > 0.0:
        mod = o.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier="Bevel")
        set_smooth(o)
    o.data.materials.append(mat)
    add_uv_box(o)
    if parent is not None:
        o.parent = parent
    return o


def add_cyl(name, loc, radius, depth, mat, rot=(0, 0, 0), verts=18, parent=None):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot
    )
    o = bpy.context.active_object
    o.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    o.data.materials.append(mat)
    set_smooth(o)
    add_uv_box(o)
    if parent is not None:
        o.parent = parent
    return o


def add_tube(name, p0, p1, radius, mat, verts=12, parent=None):
    v0 = Vector(p0)
    v1 = Vector(p1)
    diff = v1 - v0
    length = diff.length
    if length < 1e-5:
        return None
    mid = (v0 + v1) * 0.5
    quat = Vector((0, 0, 1)).rotation_difference(diff.normalized())
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=length, location=mid)
    o = bpy.context.active_object
    o.name = name
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = quat
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    o.data.materials.append(mat)
    set_smooth(o)
    add_uv_box(o)
    if parent is not None:
        o.parent = parent
    return o


def add_torus_wheel(name, center, outer_r, tube_r, mat_tire, mat_rim, mat_disc=None, spokes=6, parent=None):
    """Create a realistic wheel centered at `center` with pivot at its axle."""
    pivot = bpy.data.objects.new(name, None)
    pivot.location = center
    bpy.context.collection.objects.link(pivot)
    if parent is not None:
        pivot.parent = parent

    # Tire torus rotated so axle is along X
    bpy.ops.mesh.primitive_torus_add(
        major_radius=outer_r - tube_r,
        minor_radius=tube_r,
        major_segments=28,
        minor_segments=12,
        location=(0, 0, 0),
        rotation=(0, math.pi / 2, 0),
    )
    tire = bpy.context.active_object
    tire.name = f"{name}_Tire"
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    tire.data.materials.append(mat_tire)
    set_smooth(tire)
    add_uv_box(tire)
    tire.parent = pivot

    # Rim outer barrel
    rim_r = outer_r - tube_r * 1.45
    rim = add_cyl(
        f"{name}_Rim",
        (0, 0, 0),
        rim_r,
        tube_r * 1.35,
        mat_rim,
        rot=(0, math.pi / 2, 0),
        verts=22,
        parent=pivot,
    )

    # Spokes
    for i in range(spokes):
        ang = (i / spokes) * math.pi * 2
        y1 = math.cos(ang) * rim_r * 0.92
        z1 = math.sin(ang) * rim_r * 0.92
        add_tube(
            f"{name}_Spoke_{i}",
            (0, 0, 0),
            (0, y1, z1),
            max(0.008, rim_r * 0.08),
            mat_rim,
            verts=6,
            parent=pivot,
        )

    # Hub
    add_cyl(
        f"{name}_Hub",
        (0, 0, 0),
        rim_r * 0.24,
        tube_r * 1.5,
        mat_rim,
        rot=(0, math.pi / 2, 0),
        verts=12,
        parent=pivot,
    )

    if mat_disc is not None:
        add_cyl(
            f"{name}_Disc",
            (0, 0, 0),
            rim_r * 0.62,
            0.025,
            mat_disc,
            rot=(0, math.pi / 2, 0),
            verts=18,
            parent=pivot,
        )

    return pivot


def add_car_seat(name, loc, mat_leather, mat_trim, parent=None, scale=1.0):
    g = bpy.data.objects.new(name, None)
    g.location = loc
    bpy.context.collection.objects.link(g)
    if parent is not None:
        g.parent = parent
    # Cushion
    add_box(f"{name}_Base", (0, 0, 0.08 * scale), (0.50 * scale, 0.50 * scale, 0.14 * scale), mat_leather, parent=g, bevel=0.03)
    # Backrest
    add_box(f"{name}_Back", (0, -0.22 * scale, 0.42 * scale), (0.48 * scale, 0.13 * scale, 0.60 * scale), mat_leather, rot=(-0.18, 0, 0), parent=g, bevel=0.03)
    # Headrest
    add_box(f"{name}_Head", (0, -0.28 * scale, 0.78 * scale), (0.26 * scale, 0.10 * scale, 0.18 * scale), mat_leather, parent=g, bevel=0.025)
    # Side bolsters
    for sx in (-0.23, 0.23):
        add_box(f"{name}_Bolster_{sx:.2f}", (sx * scale, 0.02 * scale, 0.14 * scale), (0.08 * scale, 0.44 * scale, 0.14 * scale), mat_trim, parent=g, bevel=0.02)
    return g


def add_steering_wheel(name, loc, mat_dark, mat_metal, parent=None, tilt=-0.45, radius=0.19):
    pivot = bpy.data.objects.new(name, None)
    pivot.location = loc
    bpy.context.collection.objects.link(pivot)
    if parent is not None:
        pivot.parent = parent
    bpy.ops.mesh.primitive_torus_add(
        major_radius=radius,
        minor_radius=0.022,
        major_segments=22,
        minor_segments=10,
        location=(0, 0, 0),
        rotation=(math.pi / 2 + tilt, 0, 0),
    )
    rim = bpy.context.active_object
    rim.name = f"{name}_Rim"
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    rim.data.materials.append(mat_dark)
    set_smooth(rim)
    add_uv_box(rim)
    rim.parent = pivot
    add_cyl(f"{name}_Hub", (0, 0, 0), 0.065, 0.045, mat_metal, rot=(math.pi / 2 + tilt, 0, 0), verts=14, parent=pivot)
    add_tube(f"{name}_Col", (0, 0, 0), (0, 0.28, -0.14), 0.035, mat_dark, verts=10, parent=pivot)
    return pivot


def ground_scene():
    bpy.context.view_layer.update()
    min_z = 1e9
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH":
            continue
        mw = obj.matrix_world
        for v in obj.data.vertices:
            wz = (mw @ v.co).z
            if wz < min_z:
                min_z = wz
    if min_z < 1e8 and abs(min_z) > 1e-4:
        for obj in bpy.context.scene.objects:
            if obj.parent is None:
                obj.location.z -= min_z


def export_glb(filename):
    ground_scene()
    filepath = os.path.join(OUT_DIR, filename)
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
# 1. MANSION: LUXURY FAMILY SUV (Pearl White/Silver, Cream 5-Seat Interior, Functional Doors)
# =============================================================================
def build_mansion_luxury_suv():
    clear_scene()
    paint = make_mat("PearlWhiteSUV", (0.88, 0.87, 0.84), roughness=0.14, metallic=0.45, clearcoat=1.0)
    dark_trim = make_mat("SUVBlackTrim", (0.06, 0.065, 0.075), roughness=0.42, metallic=0.25)
    chrome = make_mat("SUVChrome", (0.85, 0.88, 0.92), roughness=0.12, metallic=0.95)
    glass = make_mat("SUVGlass", (0.06, 0.11, 0.16), roughness=0.06, metallic=0.25, alpha=0.46, clearcoat=1.0)
    leather = make_mat("CreamLeather", (0.88, 0.82, 0.72), roughness=0.52, metallic=0.02)
    dash_mat = make_mat("DarkDash", (0.10, 0.10, 0.12), roughness=0.48, metallic=0.1)
    wood_trim = make_mat("WoodInlay", (0.28, 0.16, 0.09), roughness=0.28, metallic=0.05)
    screen_mat = make_mat("Infotainment", (0.12, 0.45, 0.85), roughness=0.12, emission=(0.15, 0.55, 1.0), emission_strength=1.4)
    tire = make_mat("RubberTire", (0.05, 0.055, 0.06), roughness=0.86, metallic=0.02)
    alloy = make_mat("MultiSpokeAlloy", (0.76, 0.79, 0.84), roughness=0.18, metallic=0.92)
    disc = make_mat("BrakeDisc", (0.55, 0.58, 0.62), roughness=0.32, metallic=0.85)
    headlight = make_mat("LEDHeadlight", (0.95, 0.98, 1.0), roughness=0.08, emission=(0.95, 0.98, 1.0), emission_strength=3.6)
    taillight = make_mat("LEDTaillight", (0.95, 0.08, 0.12), roughness=0.1, emission=(0.95, 0.08, 0.12), emission_strength=3.2)

    # Lower chassis floor & rocker panels
    add_box("ChassisFloor", (0, 0.0, 0.36), (1.76, 4.45, 0.14), dark_trim)
    add_box("FrontBumper", (0, 2.22, 0.52), (1.92, 0.38, 0.42), paint, bevel=0.05)
    add_box("RearBumper", (0, -2.22, 0.52), (1.92, 0.34, 0.42), paint, bevel=0.05)
    add_box("FrontSkidPlate", (0, 2.34, 0.34), (1.35, 0.16, 0.16), chrome, bevel=0.02)
    add_box("RearDiffuser", (0, -2.35, 0.34), (1.42, 0.14, 0.16), dark_trim, bevel=0.02)

    # Sculpted front hood & fenders
    add_box("Hood", (0, 1.52, 1.02), (1.84, 1.38, 0.30), paint, rot=(0.06, 0, 0), bevel=0.06)
    add_box("FrontGrille", (0, 2.38, 0.80), (1.22, 0.10, 0.46), dark_trim, bevel=0.02)
    add_box("GrilleChromeTop", (0, 2.42, 1.02), (1.30, 0.05, 0.05), chrome)
    for sx in (-1, 1):
        # Front & rear fenders with wheel arch cladding
        add_box(f"FrontFender_{sx}", (sx * 0.92, 1.48, 0.80), (0.14, 1.32, 0.54), paint, bevel=0.03)
        add_box(f"RearQuarter_{sx}", (sx * 0.92, -1.52, 0.86), (0.14, 1.28, 0.64), paint, bevel=0.03)
        add_box(f"RockerSkirt_{sx}", (sx * 0.92, 0.0, 0.38), (0.12, 2.52, 0.14), dark_trim)
        # Headlights & fog lights
        add_box(f"Headlight_{sx}", (sx * 0.72, 2.36, 0.94), (0.40, 0.10, 0.12), headlight, bevel=0.015)
        add_box(f"FogLight_{sx}", (sx * 0.78, 2.36, 0.58), (0.18, 0.08, 0.22), chrome, bevel=0.015)
        # Taillights
        add_box(f"Taillight_{sx}", (sx * 0.74, -2.36, 1.06), (0.38, 0.08, 0.14), taillight, bevel=0.015)
        # Exhaust tips
        add_cyl(f"Exhaust_{sx}", (sx * 0.62, -2.36, 0.32), 0.055, 0.18, chrome, rot=(math.pi / 2, 0, 0))
        # A, B, C, D Pillars
        add_tube(f"APillar_{sx}", (sx * 0.84, 0.92, 1.12), (sx * 0.74, 0.42, 1.72), 0.048, dark_trim)
        add_tube(f"BPillar_{sx}", (sx * 0.84, -0.02, 1.12), (sx * 0.76, -0.02, 1.74), 0.052, dark_trim)
        add_tube(f"CPillar_{sx}", (sx * 0.84, -1.04, 1.12), (sx * 0.76, -1.04, 1.74), 0.058, paint)
        add_tube(f"DPillar_{sx}", (sx * 0.84, -2.02, 1.12), (sx * 0.74, -1.86, 1.72), 0.068, paint)
        # Rear quarter glass
        add_box(f"QuarterGlass_{sx}", (sx * 0.82, -1.52, 1.42), (0.04, 0.82, 0.52), glass)
        # Roof rails
        add_tube(f"RoofRail_{sx}", (sx * 0.64, 0.35, 1.80), (sx * 0.64, -1.75, 1.80), 0.028, chrome)

    # Roof with panoramic sunroof glass
    add_box("RoofMain", (0, -0.72, 1.74), (1.52, 2.30, 0.09), paint, bevel=0.03)
    add_box("PanoramicSunroof", (0, -0.58, 1.78), (1.10, 1.48, 0.04), glass)
    # Windshield
    add_box("Windshield", (0, 0.68, 1.42), (1.52, 0.06, 0.78), glass, rot=(0.64, 0, 0))

    # Functional Hinged Doors (Door_FL, Door_FR, Door_RL, Door_RR) + Tailgate
    door_specs = [
        ("Door_FL", -0.90, 0.86, -0.88, 1.02, True),
        ("Door_FR",  0.90, 0.86,  0.88, 1.02, True),
        ("Door_RL", -0.90, -0.08, -0.88, 0.96, False),
        ("Door_RR",  0.90, -0.08,  0.88, 0.96, False),
    ]
    for dname, hx, hy, sx_val, dlen, has_mirror in door_specs:
        dpiv = bpy.data.objects.new(dname, None)
        dpiv.location = (hx, hy, 0.78)
        bpy.context.collection.objects.link(dpiv)
        sign = -1 if hx < 0 else 1
        add_box(f"{dname}_Panel", (0, -dlen * 0.5, 0), (0.10, dlen, 0.66), paint, parent=dpiv, bevel=0.025)
        add_box(f"{dname}_Glass", (-sign * 0.04, -dlen * 0.5, 0.58), (0.04, dlen * 0.86, 0.52), glass, parent=dpiv)
        add_box(f"{dname}_FrameTop", (-sign * 0.07, -dlen * 0.5, 0.86), (0.05, dlen * 0.92, 0.05), dark_trim, parent=dpiv)
        add_box(f"{dname}_Handle", (sign * 0.06, -dlen * 0.78, 0.22), (0.04, 0.16, 0.04), chrome, parent=dpiv)
        add_box(f"{dname}_InnerTrim", (-sign * 0.06, -dlen * 0.5, -0.02), (0.06, dlen * 0.88, 0.56), leather, parent=dpiv)
        if has_mirror:
            add_box(f"{dname}_Mirror", (sign * 0.16, -0.18, 0.36), (0.20, 0.14, 0.12), paint, parent=dpiv, bevel=0.02)

    # Functional Tailgate pivoted at top roof edge
    tg = bpy.data.objects.new("Tailgate", None)
    tg.location = (0, -1.94, 1.72)
    bpy.context.collection.objects.link(tg)
    add_box("Tailgate_Lower", (0, -0.22, -0.82), (1.66, 0.12, 0.68), paint, parent=tg, bevel=0.03)
    add_box("Tailgate_Glass", (0, -0.14, -0.28), (1.46, 0.05, 0.50), glass, rot=(-0.22, 0, 0), parent=tg)
    add_box("Tailgate_Plate", (0, -0.30, -0.86), (0.48, 0.03, 0.14), dark_trim, parent=tg)

    # Full 5-Seat Cream Leather Interior, Dashboard, Steering Wheel & Console
    add_box("Dashboard", (0, 0.78, 0.94), (1.62, 0.52, 0.32), dash_mat, bevel=0.03)
    add_box("DashWoodInlay", (0, 0.56, 0.96), (1.54, 0.08, 0.09), wood_trim)
    add_box("CenterConsole", (0, 0.12, 0.60), (0.34, 1.15, 0.34), dash_mat, bevel=0.02)
    add_box("InfotainmentScreen", (0, 0.54, 1.10), (0.34, 0.04, 0.18), screen_mat)
    add_steering_wheel("Steering", (-0.42, 0.48, 0.98), dash_mat, chrome)
    # Front seats
    add_car_seat("Seat_Driver", (-0.44, 0.06, 0.44), leather, dash_mat)
    add_car_seat("Seat_FrontPass", (0.44, 0.06, 0.44), leather, dash_mat)
    # Rear 3-seat bench
    add_car_seat("Seat_RearLeft", (-0.48, -0.96, 0.44), leather, dash_mat, scale=0.95)
    add_car_seat("Seat_RearRight", (0.48, -0.96, 0.44), leather, dash_mat, scale=0.95)
    add_box("Seat_RearCenter", (0, -0.96, 0.52), (0.42, 0.46, 0.14), leather, bevel=0.02)
    add_box("Seat_RearCenterBack", (0, -1.16, 0.84), (0.40, 0.12, 0.54), leather, rot=(-0.15, 0, 0), bevel=0.02)

    # 4 Multi-Spoke Alloy Wheels with brake discs
    add_torus_wheel("Wheel_FL", (-0.94, 1.42, 0.40), 0.40, 0.12, tire, alloy, disc, spokes=8)
    add_torus_wheel("Wheel_FR", ( 0.94, 1.42, 0.40), 0.40, 0.12, tire, alloy, disc, spokes=8)
    add_torus_wheel("Wheel_RL", (-0.94, -1.42, 0.40), 0.40, 0.12, tire, alloy, disc, spokes=8)
    add_torus_wheel("Wheel_RR", ( 0.94, -1.42, 0.40), 0.40, 0.12, tire, alloy, disc, spokes=8)

    export_glb("mansion_luxury_suv.glb")


# =============================================================================
# 2. MANSION: ELECTRIC GOLF CART (Forest Green, Beige Canopy & Seats, Luggage Rack)
# =============================================================================
def build_mansion_golf_cart():
    clear_scene()
    green = make_mat("ForestGreenCart", (0.06, 0.22, 0.11), roughness=0.18, metallic=0.35, clearcoat=0.9)
    beige = make_mat("BeigeCanopy", (0.86, 0.80, 0.68), roughness=0.48, metallic=0.02)
    dark = make_mat("CartFrameBlack", (0.07, 0.08, 0.09), roughness=0.45, metallic=0.35)
    glass = make_mat("CartWindshield", (0.80, 0.92, 0.98), roughness=0.06, alpha=0.34)
    tire = make_mat("CartTire", (0.05, 0.055, 0.06), roughness=0.86)
    alloy = make_mat("CartAlloy", (0.78, 0.81, 0.85), roughness=0.2, metallic=0.88)
    headlight = make_mat("CartHeadlight", (1.0, 0.98, 0.9), roughness=0.1, emission=(1.0, 0.96, 0.85), emission_strength=3.0)
    taillight = make_mat("CartTail", (0.95, 0.1, 0.1), roughness=0.1, emission=(0.95, 0.1, 0.1), emission_strength=2.4)

    # Chassis & floor deck
    add_box("FloorDeck", (0, 0.0, 0.34), (1.22, 2.55, 0.10), dark)
    add_box("FrontCowl", (0, 0.98, 0.64), (1.24, 0.72, 0.52), green, bevel=0.05)
    add_box("FrontBumper", (0, 1.38, 0.38), (1.26, 0.14, 0.16), dark, bevel=0.02)
    add_box("RearBody", (0, -0.78, 0.64), (1.24, 1.05, 0.52), green, bevel=0.04)
    for sx in (-1, 1):
        add_box(f"SideSkirt_{sx}", (sx * 0.60, 0.05, 0.42), (0.08, 1.55, 0.16), green)
        add_box(f"Headlight_{sx}", (sx * 0.44, 1.34, 0.72), (0.20, 0.06, 0.12), headlight, bevel=0.01)
        add_box(f"Taillight_{sx}", (sx * 0.48, -1.31, 0.66), (0.14, 0.05, 0.10), taillight)
        # Canopy roof posts
        add_tube(f"FrontPost_{sx}", (sx * 0.54, 0.82, 0.88), (sx * 0.52, 0.62, 1.84), 0.024, dark)
        add_tube(f"RearPost_{sx}", (sx * 0.54, -0.72, 0.88), (sx * 0.52, -0.78, 1.84), 0.024, dark)
        # Side armrests
        add_tube(f"Armrest_{sx}", (sx * 0.56, 0.18, 0.96), (sx * 0.56, -0.32, 0.96), 0.022, dark)

    # Clear folding windshield
    add_box("Windshield", (0, 0.72, 1.34), (1.02, 0.03, 0.88), glass, rot=(0.20, 0, 0))
    # Beige canopy roof
    add_box("CanopyRoof", (0, -0.06, 1.86), (1.28, 1.92, 0.08), beige, bevel=0.03)

    # Dashboard & steering wheel
    add_box("Dashboard", (0, 0.68, 0.92), (1.16, 0.28, 0.18), dark, bevel=0.02)
    add_steering_wheel("Steering", (-0.30, 0.52, 0.96), dark, alloy, radius=0.16)

    # Front beige cushioned seats (Driver & Front Passenger)
    add_car_seat("Seat_FL", (-0.28, -0.02, 0.72), beige, dark, scale=0.88)
    add_car_seat("Seat_FR", (0.28, -0.02, 0.72), beige, dark, scale=0.88)

    # Rear luggage rack / utility basket & fold-out rear bench
    add_box("RearRackBase", (0, -1.08, 0.90), (1.06, 0.52, 0.06), dark)
    for sx in (-0.50, 0.50):
        add_tube(f"RackRail_{sx}", (sx, -0.84, 1.18), (sx, -1.32, 1.18), 0.018, dark)
        add_tube(f"RackPostF_{sx}", (sx, -0.84, 0.90), (sx, -0.84, 1.18), 0.018, dark)
        add_tube(f"RackPostR_{sx}", (sx, -1.32, 0.90), (sx, -1.32, 1.18), 0.018, dark)
    add_tube("RackRailBack", (-0.50, -1.32, 1.18), (0.50, -1.32, 1.18), 0.018, dark)
    # Rear cushion pad
    add_box("RearBenchCushion", (0, -1.02, 0.95), (0.96, 0.36, 0.09), beige, bevel=0.02)

    # 4 Compact alloy wheels
    add_torus_wheel("Wheel_FL", (-0.64, 0.92, 0.28), 0.28, 0.09, tire, alloy, spokes=6)
    add_torus_wheel("Wheel_FR", ( 0.64, 0.92, 0.28), 0.28, 0.09, tire, alloy, spokes=6)
    add_torus_wheel("Wheel_RL", (-0.64, -0.86, 0.28), 0.28, 0.09, tire, alloy, spokes=6)
    add_torus_wheel("Wheel_RR", ( 0.64, -0.86, 0.28), 0.28, 0.09, tire, alloy, spokes=6)

    export_glb("mansion_electric_golf_cart.glb")


# =============================================================================
# 3. MANSION: ELECTRIC BUGGY (Matte Olive-Green UTV, Roll Cage, Bucket Seats, Cargo Bed)
# =============================================================================
def build_mansion_electric_buggy():
    clear_scene()
    olive = make_mat("MatteOliveUTV", (0.20, 0.25, 0.16), roughness=0.62, metallic=0.18)
    cage = make_mat("RollCageBlack", (0.06, 0.065, 0.07), roughness=0.45, metallic=0.55)
    seat_mat = make_mat("BucketLeather", (0.09, 0.095, 0.105), roughness=0.48, metallic=0.05)
    glass = make_mat("UTVGlass", (0.78, 0.88, 0.95), roughness=0.08, alpha=0.35)
    tire = make_mat("KnobbyTire", (0.045, 0.05, 0.052), roughness=0.90)
    rim = make_mat("UTVRim", (0.22, 0.24, 0.27), roughness=0.28, metallic=0.82)
    spring = make_mat("ShockSpring", (0.85, 0.22, 0.10), roughness=0.35, metallic=0.6)
    headlight = make_mat("UTVHead", (0.98, 0.99, 1.0), roughness=0.1, emission=(0.95, 0.98, 1.0), emission_strength=3.6)
    taillight = make_mat("UTVTail", (0.95, 0.1, 0.1), roughness=0.1, emission=(0.95, 0.1, 0.1), emission_strength=2.8)

    # High-clearance chassis
    add_box("Chassis", (0, 0.0, 0.48), (1.38, 2.75, 0.16), cage)
    add_box("FrontHood", (0, 1.05, 0.92), (1.36, 0.82, 0.42), olive, rot=(0.12, 0, 0), bevel=0.04)
    add_box("FrontGrille", (0, 1.48, 0.84), (0.88, 0.08, 0.28), cage)
    add_box("FrontBullBar", (0, 1.56, 0.66), (1.12, 0.12, 0.22), cage, bevel=0.02)

    # Rear utility cargo bed
    add_box("CargoBedFloor", (0, -0.98, 0.82), (1.40, 0.96, 0.10), cage)
    add_box("CargoBedWallL", (-0.68, -0.98, 1.04), (0.08, 0.96, 0.38), olive, bevel=0.015)
    add_box("CargoBedWallR", ( 0.68, -0.98, 1.04), (0.08, 0.96, 0.38), olive, bevel=0.015)
    add_box("CargoBedTail", (0, -1.44, 1.04), (1.40, 0.08, 0.38), olive, bevel=0.015)

    for sx in (-1, 1):
        add_box(f"WheelFlareF_{sx}", (sx * 0.78, 1.05, 0.88), (0.24, 0.72, 0.08), cage)
        add_box(f"WheelFlareR_{sx}", (sx * 0.78, -0.96, 0.90), (0.24, 0.72, 0.08), cage)
        add_box(f"Headlight_{sx}", (sx * 0.54, 1.46, 0.88), (0.18, 0.07, 0.14), headlight)
        add_box(f"Taillight_{sx}", (sx * 0.58, -1.49, 0.98), (0.14, 0.05, 0.16), taillight)
        # Tubular Roll Cage
        add_tube(f"CageA_{sx}", (sx * 0.62, 0.80, 1.04), (sx * 0.56, 0.42, 1.92), 0.032, cage)
        add_tube(f"CageB_{sx}", (sx * 0.62, -0.44, 1.04), (sx * 0.56, -0.52, 1.92), 0.032, cage)
        add_tube(f"CageTop_{sx}", (sx * 0.56, 0.42, 1.92), (sx * 0.56, -0.52, 1.92), 0.032, cage)
        add_tube(f"CageBrace_{sx}", (sx * 0.56, -0.52, 1.92), (sx * 0.62, -0.92, 1.20), 0.026, cage)
        # Suspension shock coils
        add_tube(f"ShockF_{sx}", (sx * 0.56, 1.04, 0.76), (sx * 0.74, 1.04, 0.42), 0.042, spring)
        add_tube(f"ShockR_{sx}", (sx * 0.56, -0.98, 0.76), (sx * 0.74, -0.98, 0.42), 0.042, spring)

    add_tube("CageCrossF", (-0.56, 0.42, 1.92), (0.56, 0.42, 1.92), 0.032, cage)
    add_tube("CageCrossR", (-0.56, -0.52, 1.92), (0.56, -0.52, 1.92), 0.032, cage)
    add_box("UTVRoof", (0, -0.05, 1.95), (1.22, 1.05, 0.06), cage, bevel=0.02)
    add_box("Windshield", (0, 0.62, 1.48), (1.12, 0.03, 0.82), glass, rot=(0.40, 0, 0))

    # Dashboard, Steering & 2 Sport Bucket Seats
    add_box("Dashboard", (0, 0.68, 1.02), (1.24, 0.30, 0.22), cage, bevel=0.02)
    add_steering_wheel("Steering", (-0.34, 0.48, 1.06), seat_mat, rim, radius=0.17)
    add_car_seat("Seat_Driver", (-0.34, -0.06, 0.60), seat_mat, cage, scale=0.92)
    add_car_seat("Seat_Pass", ( 0.34, -0.06, 0.60), seat_mat, cage, scale=0.92)

    # 4 Rugged Off-Road Wheels
    add_torus_wheel("Wheel_FL", (-0.82, 1.04, 0.38), 0.38, 0.14, tire, rim, spokes=6)
    add_torus_wheel("Wheel_FR", ( 0.82, 1.04, 0.38), 0.38, 0.14, tire, rim, spokes=6)
    add_torus_wheel("Wheel_RL", (-0.82, -0.98, 0.38), 0.38, 0.14, tire, rim, spokes=6)
    add_torus_wheel("Wheel_RR", ( 0.82, -0.98, 0.38), 0.38, 0.14, tire, rim, spokes=6)

    export_glb("mansion_electric_buggy.glb")


# =============================================================================
# SHARED REALISTIC BICYCLE BUILDER (Standard & Double Tandem with Dual Cranks)
# =============================================================================
def build_standard_bicycle_glb(filename, frame_rgb, accent_rgb, has_rack=False, frame_rough=0.35):
    clear_scene()
    frame_mat = make_mat("BikeFrame", frame_rgb, roughness=frame_rough, metallic=0.45, clearcoat=0.5)
    dark_mat = make_mat("BikeBlack", (0.06, 0.065, 0.075), roughness=0.45, metallic=0.35)
    metal_mat = make_mat("BikeMetal", (0.72, 0.76, 0.80), roughness=0.22, metallic=0.9)
    tire_mat = make_mat("BikeTire", (0.045, 0.05, 0.055), roughness=0.88)
    accent_mat = make_mat("BikeAccent", accent_rgb, roughness=0.3, metallic=0.5)
    reflector = make_mat("Reflector", (0.95, 0.15, 0.1), roughness=0.1, emission=(0.95, 0.15, 0.1), emission_strength=1.5)

    # Wheel centers: Rear at y=-0.56, Front at y=+0.56, z=0.34
    wheel_r = 0.34
    add_torus_wheel("Wheel_Rear", (0, -0.56, wheel_r), wheel_r, 0.036, tire_mat, dark_mat, metal_mat, spokes=10)
    add_torus_wheel("Wheel_Front", (0,  0.56, wheel_r), wheel_r, 0.036, tire_mat, dark_mat, metal_mat, spokes=10)

    # Diamond frame geometry
    bb = (0, -0.06, 0.30)
    seat_top = (0, -0.22, 0.78)
    head_top = (0, 0.38, 0.86)
    head_bot = (0, 0.42, 0.70)
    rear_axle = (0, -0.56, wheel_r)

    add_tube("SeatTube", bb, seat_top, 0.020, frame_mat)
    add_tube("DownTube", bb, head_bot, 0.024, frame_mat)
    add_tube("TopTube", seat_top, head_top, 0.019, frame_mat)
    add_tube("HeadTube", head_bot, head_top, 0.024, frame_mat)
    for sx in (-0.055, 0.055):
        add_tube(f"ChainStay_{sx}", (sx * 0.4, bb[1], bb[2]), (sx, rear_axle[1], rear_axle[2]), 0.012, frame_mat)
        add_tube(f"SeatStay_{sx}", (sx * 0.3, seat_top[1], seat_top[2] - 0.05), (sx, rear_axle[1], rear_axle[2]), 0.011, frame_mat)
        # Front suspension fork
        add_tube(f"ForkUpper_{sx}", (sx, head_bot[1], head_bot[2]), (sx, 0.49, 0.52), 0.018, dark_mat)
        add_tube(f"ForkLower_{sx}", (sx, 0.49, 0.52), (sx, 0.56, wheel_r), 0.014, metal_mat)

    # Handlebars & stem
    stem_top = (0, 0.35, 0.96)
    add_tube("Stem", head_top, stem_top, 0.016, dark_mat)
    steer = bpy.data.objects.new("Steering", None)
    steer.location = stem_top
    bpy.context.collection.objects.link(steer)
    add_tube("Handlebar", (-0.31, -0.03, 0.02), (0.31, -0.03, 0.02), 0.014, dark_mat, parent=steer)
    for sx in (-0.27, 0.27):
        add_cyl(f"Grip_{sx}", (sx, -0.03, 0.02), 0.020, 0.12, accent_mat, rot=(0, math.pi / 2, 0), parent=steer)

    # Saddle & seatpost
    add_tube("SeatPost", seat_top, (0, -0.25, 0.92), 0.014, dark_mat)
    add_box("Saddle", (0, -0.25, 0.95), (0.14, 0.27, 0.06), dark_mat, bevel=0.02)
    add_box("RearReflector", (0, -0.38, 0.84), (0.04, 0.03, 0.05), reflector)

    # Crankset & pedals (pivoted at bb)
    crank = bpy.data.objects.new("Crank_Front", None)
    crank.location = bb
    bpy.context.collection.objects.link(crank)
    add_cyl("Chainring", (0.04, 0, 0), 0.095, 0.012, dark_mat, rot=(0, math.pi / 2, 0), parent=crank)
    add_tube("CrankArmR", (0.06, 0, 0), (0.06, 0.0, -0.16), 0.012, dark_mat, parent=crank)
    add_tube("CrankArmL", (-0.06, 0, 0), (-0.06, 0.0, 0.16), 0.012, dark_mat, parent=crank)
    add_box("PedalR", (0.12, 0.0, -0.16), (0.10, 0.08, 0.025), dark_mat, parent=crank)
    add_box("PedalL", (-0.12, 0.0, 0.16), (0.10, 0.08, 0.025), dark_mat, parent=crank)

    # Chain & kickstand
    add_tube("ChainTop", (0.04, bb[1], bb[2] + 0.08), (0.04, rear_axle[1], rear_axle[2] + 0.04), 0.006, metal_mat)
    add_tube("ChainBot", (0.04, bb[1], bb[2] - 0.08), (0.04, rear_axle[1], rear_axle[2] - 0.04), 0.006, metal_mat)
    add_tube("Kickstand", (-0.05, -0.28, 0.30), (-0.18, -0.34, 0.02), 0.009, dark_mat)

    if has_rack:
        add_box("RearRackTop", (0, -0.58, 0.74), (0.14, 0.38, 0.025), dark_mat)
        for sx in (-0.06, 0.06):
            add_tube(f"RackLeg_{sx}", (sx, -0.72, 0.74), (sx, rear_axle[1], rear_axle[2]), 0.009, dark_mat)
            add_tube(f"RackStay_{sx}", (sx, -0.40, 0.74), (sx * 0.5, seat_top[1], seat_top[2] - 0.06), 0.008, dark_mat)

    export_glb(filename)


def build_tandem_bicycle_glb(filename, frame_rgb, accent_rgb, has_rack=True):
    """Genuine elongated two-person tandem bicycle with 2 seats, 2 handlebars, 2 cranksets & timing chain."""
    clear_scene()
    frame_mat = make_mat("TandemFrame", frame_rgb, roughness=0.25, metallic=0.65, clearcoat=0.7)
    accent_mat = make_mat("TandemAccent", accent_rgb, roughness=0.28, metallic=0.75)
    dark_mat = make_mat("TandemBlack", (0.06, 0.065, 0.075), roughness=0.45, metallic=0.35)
    metal_mat = make_mat("TandemMetal", (0.74, 0.78, 0.82), roughness=0.22, metallic=0.9)
    tire_mat = make_mat("TandemTire", (0.045, 0.05, 0.055), roughness=0.88)
    reflector = make_mat("TandemRefl", (0.95, 0.15, 0.1), roughness=0.1, emission=(0.95, 0.15, 0.1), emission_strength=1.5)

    wheel_r = 0.34
    # Elongated wheelbase: Rear at -0.92, Front at +0.92
    rear_axle = (0, -0.92, wheel_r)
    front_axle = (0, 0.92, wheel_r)
    add_torus_wheel("Wheel_Rear", rear_axle, wheel_r, 0.036, tire_mat, accent_mat, metal_mat, spokes=10)
    add_torus_wheel("Wheel_Front", front_axle, wheel_r, 0.036, tire_mat, accent_mat, metal_mat, spokes=10)

    # Tandem key nodes
    bb_front = (0, 0.30, 0.30)
    bb_rear = (0, -0.42, 0.30)
    seat_f_top = (0, 0.16, 0.78)
    seat_r_top = (0, -0.56, 0.78)
    head_top = (0, 0.74, 0.86)
    head_bot = (0, 0.78, 0.70)

    # Full engineered tandem triangle + keel tube + lateral diagonal boom tube
    add_tube("HeadTube", head_bot, head_top, 0.025, frame_mat)
    add_tube("TopTubeFront", head_top, seat_f_top, 0.020, frame_mat)
    add_tube("TopTubeRear", seat_f_top, seat_r_top, 0.020, frame_mat)
    add_tube("DownTubeFront", head_bot, bb_front, 0.024, frame_mat)
    add_tube("KeelTube", bb_front, bb_rear, 0.024, frame_mat)
    add_tube("DiagonalBoom", head_bot, bb_rear, 0.018, accent_mat)
    add_tube("SeatTubeFront", bb_front, seat_f_top, 0.021, frame_mat)
    add_tube("SeatTubeRear", bb_rear, seat_r_top, 0.021, frame_mat)

    for sx in (-0.055, 0.055):
        add_tube(f"ChainStay_{sx}", (sx * 0.4, bb_rear[1], bb_rear[2]), (sx, rear_axle[1], rear_axle[2]), 0.013, frame_mat)
        add_tube(f"SeatStay_{sx}", (sx * 0.3, seat_r_top[1], seat_r_top[2] - 0.05), (sx, rear_axle[1], rear_axle[2]), 0.012, frame_mat)
        add_tube(f"ForkUpper_{sx}", (sx, head_bot[1], head_bot[2]), (sx, 0.85, 0.52), 0.018, dark_mat)
        add_tube(f"ForkLower_{sx}", (sx, 0.85, 0.52), (sx, front_axle[1], wheel_r), 0.014, metal_mat)

    # Front captain handlebar & stem
    stem_f = (0, 0.71, 0.96)
    add_tube("StemFront", head_top, stem_f, 0.016, dark_mat)
    steer = bpy.data.objects.new("Steering", None)
    steer.location = stem_f
    bpy.context.collection.objects.link(steer)
    add_tube("HandlebarFront", (-0.30, -0.02, 0.02), (0.30, -0.02, 0.02), 0.014, dark_mat, parent=steer)

    # Rear stoker handlebar mounted off front seatpost!
    add_tube("StokerStem", (0, 0.14, 0.84), (0, -0.04, 0.94), 0.015, dark_mat)
    add_tube("HandlebarRear", (-0.28, -0.04, 0.96), (0.28, -0.04, 0.96), 0.014, dark_mat)

    # Two separate saddles
    add_tube("SeatPostFront", seat_f_top, (0, 0.13, 0.92), 0.014, dark_mat)
    add_box("SaddleFront", (0, 0.13, 0.95), (0.14, 0.27, 0.06), dark_mat, bevel=0.02)
    add_tube("SeatPostRear", seat_r_top, (0, -0.59, 0.92), 0.014, dark_mat)
    add_box("SaddleRear", (0, -0.59, 0.95), (0.14, 0.27, 0.06), dark_mat, bevel=0.02)
    add_box("RearReflector", (0, -0.72, 0.84), (0.04, 0.03, 0.05), reflector)

    # Two synchronized cranksets & pedals
    for cname, loc in [("Crank_Front", bb_front), ("Crank_Rear", bb_rear)]:
        crank = bpy.data.objects.new(cname, None)
        crank.location = loc
        bpy.context.collection.objects.link(crank)
        add_cyl(f"{cname}_Ring", (0.04, 0, 0), 0.092, 0.012, dark_mat, rot=(0, math.pi / 2, 0), parent=crank)
        add_tube(f"{cname}_ArmR", (0.06, 0, 0), (0.06, 0.0, -0.16), 0.012, dark_mat, parent=crank)
        add_tube(f"{cname}_ArmL", (-0.06, 0, 0), (-0.06, 0.0, 0.16), 0.012, dark_mat, parent=crank)
        add_box(f"{cname}_PedalR", (0.12, 0.0, -0.16), (0.10, 0.08, 0.025), dark_mat, parent=crank)
        add_box(f"{cname}_PedalL", (-0.12, 0.0, 0.16), (0.10, 0.08, 0.025), dark_mat, parent=crank)

    # Timing chain between front & rear cranksets + drive chain to rear hub
    add_tube("TimingChainTop", (-0.04, bb_front[1], bb_front[2] + 0.075), (-0.04, bb_rear[1], bb_rear[2] + 0.075), 0.006, metal_mat)
    add_tube("TimingChainBot", (-0.04, bb_front[1], bb_front[2] - 0.075), (-0.04, bb_rear[1], bb_rear[2] - 0.075), 0.006, metal_mat)
    add_tube("DriveChainTop", (0.04, bb_rear[1], bb_rear[2] + 0.075), (0.04, rear_axle[1], rear_axle[2] + 0.04), 0.006, metal_mat)
    add_tube("DriveChainBot", (0.04, bb_rear[1], bb_rear[2] - 0.075), (0.04, rear_axle[1], rear_axle[2] - 0.04), 0.006, metal_mat)
    add_tube("Kickstand", (-0.05, -0.62, 0.30), (-0.18, -0.68, 0.02), 0.010, dark_mat)

    if has_rack:
        add_box("RearRackTop", (0, -0.94, 0.74), (0.15, 0.40, 0.025), dark_mat)
        for sx in (-0.065, 0.065):
            add_tube(f"RackLeg_{sx}", (sx, -1.08, 0.74), (sx, rear_axle[1], rear_axle[2]), 0.009, dark_mat)
            add_tube(f"RackStay_{sx}", (sx, -0.76, 0.74), (sx * 0.5, seat_r_top[1], seat_r_top[2] - 0.06), 0.008, dark_mat)

    export_glb(filename)


# =============================================================================
# SHARED ELECTRIC SCOOTER BUILDER (Jyothi Green/White & GECT Metallic Steel-Blue)
# =============================================================================
def build_electric_scooter_glb(filename, body_rgb, apron_rgb):
    clear_scene()
    body_mat = make_mat("ScooterBody", body_rgb, roughness=0.18, metallic=0.45, clearcoat=0.9)
    apron_mat = make_mat("ScooterApron", apron_rgb, roughness=0.22, metallic=0.25, clearcoat=0.6)
    dark_mat = make_mat("ScooterBlack", (0.07, 0.075, 0.085), roughness=0.52, metallic=0.18)
    seat_mat = make_mat("ScooterSeat", (0.11, 0.115, 0.13), roughness=0.62)
    metal_mat = make_mat("ScooterMetal", (0.76, 0.80, 0.84), roughness=0.2, metallic=0.9)
    tire_mat = make_mat("ScooterTire", (0.045, 0.05, 0.055), roughness=0.88)
    headlight = make_mat("ScooterHead", (0.96, 0.99, 1.0), roughness=0.08, emission=(0.95, 0.98, 1.0), emission_strength=3.6)
    taillight = make_mat("ScooterTail", (0.95, 0.1, 0.1), roughness=0.1, emission=(0.95, 0.1, 0.1), emission_strength=3.0)

    # Compact 12-inch scooter wheels
    add_torus_wheel("Wheel_Front", (0,  0.64, 0.24), 0.24, 0.07, tire_mat, dark_mat, metal_mat, spokes=5)
    add_torus_wheel("Wheel_Rear",  (0, -0.58, 0.24), 0.24, 0.07, tire_mat, dark_mat, metal_mat, spokes=5)

    # Flat footboard & underbody
    add_box("Footboard", (0, 0.04, 0.28), (0.44, 0.68, 0.12), dark_mat, bevel=0.02)
    add_box("LowerFairing", (0, 0.02, 0.22), (0.46, 0.78, 0.10), apron_mat, bevel=0.02)

    # Sculpted front leg shield & apron
    add_box("FrontApron", (0, 0.52, 0.64), (0.44, 0.24, 0.66), body_mat, rot=(-0.22, 0, 0), bevel=0.05)
    add_box("FrontAccentPanel", (0, 0.62, 0.66), (0.28, 0.08, 0.50), apron_mat, rot=(-0.22, 0, 0), bevel=0.03)
    add_box("FrontFender", (0, 0.66, 0.42), (0.18, 0.30, 0.08), body_mat, bevel=0.02)
    add_box("Headlight", (0, 0.68, 0.62), (0.22, 0.05, 0.10), headlight, bevel=0.01)

    # Rear sculpted side panels & dual-rider seat
    add_box("RearBody", (0, -0.44, 0.56), (0.46, 0.86, 0.34), body_mat, bevel=0.06)
    add_box("SeatMain", (0, -0.34, 0.78), (0.34, 0.74, 0.14), seat_mat, bevel=0.04)
    add_box("Taillight", (0, -0.88, 0.66), (0.22, 0.05, 0.09), taillight)
    add_tube("GrabRailL", (-0.16, -0.68, 0.82), (-0.14, -0.88, 0.84), 0.016, metal_mat)
    add_tube("GrabRailR", ( 0.16, -0.68, 0.82), ( 0.14, -0.88, 0.84), 0.016, metal_mat)
    add_tube("GrabRailBack", (-0.14, -0.88, 0.84), (0.14, -0.88, 0.84), 0.016, metal_mat)

    # Handlebar cowl, digital display & mirrors
    steer = bpy.data.objects.new("Steering", None)
    steer.location = (0, 0.44, 1.02)
    bpy.context.collection.objects.link(steer)
    add_box("HandleCowl", (0, 0.02, 0.02), (0.38, 0.18, 0.14), body_mat, parent=steer, bevel=0.03)
    add_tube("HandleBar", (-0.34, -0.02, 0.02), (0.34, -0.02, 0.02), 0.018, dark_mat, parent=steer)
    for sx in (-0.22, 0.22):
        add_tube(f"MirrorStem_{sx}", (sx, 0.0, 0.08), (sx * 1.35, -0.02, 0.22), 0.008, dark_mat, parent=steer)
        add_box(f"MirrorHead_{sx}", (sx * 1.42, -0.02, 0.24), (0.11, 0.04, 0.07), dark_mat, parent=steer, bevel=0.01)

    add_tube("SideStand", (-0.16, -0.12, 0.22), (-0.28, -0.22, 0.02), 0.011, dark_mat)
    export_glb(filename)


# =============================================================================
# SHARED COMMUTER MOTORCYCLE BUILDER (Jyothi Dark Blue & GECT Glossy Black/Red)
# =============================================================================
def build_commuter_motorcycle_glb(filename, tank_rgb, accent_rgb, engine_silver=True):
    clear_scene()
    tank_mat = make_mat("MotoTank", tank_rgb, roughness=0.15, metallic=0.65, clearcoat=1.0)
    accent_mat = make_mat("MotoAccent", accent_rgb, roughness=0.22, metallic=0.4)
    dark_mat = make_mat("MotoBlack", (0.06, 0.065, 0.075), roughness=0.45, metallic=0.35)
    metal_mat = make_mat("MotoChrome", (0.78, 0.82, 0.86), roughness=0.16, metallic=0.94)
    engine_mat = metal_mat if engine_silver else make_mat("BlackEngine", (0.12, 0.13, 0.15), roughness=0.35, metallic=0.75)
    seat_mat = make_mat("MotoSeat", (0.09, 0.095, 0.11), roughness=0.65)
    tire_mat = make_mat("MotoTire", (0.045, 0.05, 0.055), roughness=0.88)
    headlight = make_mat("MotoHead", (0.98, 0.99, 1.0), roughness=0.08, emission=(0.98, 0.99, 1.0), emission_strength=3.6)
    taillight = make_mat("MotoTail", (0.95, 0.08, 0.1), roughness=0.1, emission=(0.95, 0.08, 0.1), emission_strength=3.0)

    wheel_r = 0.31
    rim_mat = metal_mat if engine_silver else dark_mat
    add_torus_wheel("Wheel_Front", (0,  0.66, wheel_r), wheel_r, 0.055, tire_mat, rim_mat, metal_mat, spokes=5)
    add_torus_wheel("Wheel_Rear",  (0, -0.62, wheel_r), wheel_r, 0.060, tire_mat, rim_mat, metal_mat, spokes=5)

    # Engine block, cylinder fins & frame cradle
    add_box("EngineCase", (0, 0.04, 0.38), (0.28, 0.36, 0.30), engine_mat, bevel=0.03)
    add_box("CylinderHead", (0, 0.14, 0.56), (0.22, 0.22, 0.22), engine_mat, rot=(0.25, 0, 0), bevel=0.02)
    add_tube("ExhaustPipe", (0.14, 0.18, 0.42), (0.18, -0.72, 0.38), 0.036, metal_mat if engine_silver else dark_mat)
    add_cyl("Muffler", (0.19, -0.58, 0.40), 0.055, 0.56, metal_mat if engine_silver else dark_mat, rot=(math.pi / 2 + 0.08, 0, 0))

    # Sculpted fuel tank & side panels
    add_box("FuelTank", (0, 0.16, 0.84), (0.34, 0.58, 0.26), tank_mat, rot=(-0.08, 0, 0), bevel=0.06)
    add_box("TankStripe", (0, 0.16, 0.84), (0.355, 0.42, 0.06), accent_mat, rot=(-0.08, 0, 0))
    add_box("SidePanel", (0, -0.22, 0.64), (0.30, 0.42, 0.22), tank_mat, bevel=0.03)
    add_box("SeatLong", (0, -0.40, 0.80), (0.28, 0.72, 0.13), seat_mat, bevel=0.04)
    add_box("TailCowl", (0, -0.80, 0.78), (0.22, 0.26, 0.14), tank_mat, bevel=0.03)
    add_box("Taillight", (0, -0.94, 0.76), (0.14, 0.04, 0.08), taillight)

    # Front forks, fender, headlight cowl & handlebars
    for sx in (-0.10, 0.10):
        add_tube(f"FrontFork_{sx}", (sx, 0.44, 0.96), (sx, 0.66, wheel_r), 0.022, metal_mat)
        add_tube(f"RearShock_{sx}", (sx * 1.1, -0.44, 0.72), (sx * 1.1, -0.62, wheel_r), 0.022, metal_mat)
        add_tube(f"Swingarm_{sx}", (sx * 1.0, -0.10, 0.34), (sx * 1.0, -0.62, wheel_r), 0.018, dark_mat)
    add_box("FrontFender", (0, 0.66, 0.56), (0.15, 0.38, 0.06), tank_mat, bevel=0.02)

    steer = bpy.data.objects.new("Steering", None)
    steer.location = (0, 0.44, 0.98)
    bpy.context.collection.objects.link(steer)
    add_box("HeadCowl", (0, 0.12, -0.04), (0.26, 0.20, 0.24), tank_mat, parent=steer, bevel=0.04)
    add_box("Headlight", (0, 0.23, -0.04), (0.18, 0.04, 0.12), headlight, parent=steer)
    add_tube("Handlebar", (-0.36, -0.02, 0.06), (0.36, -0.02, 0.06), 0.016, dark_mat, parent=steer)
    for sx in (-0.22, 0.22):
        add_tube(f"MirrorStem_{sx}", (sx, 0.0, 0.08), (sx * 1.35, 0.0, 0.24), 0.008, dark_mat, parent=steer)
        add_box(f"Mirror_{sx}", (sx * 1.42, 0.0, 0.26), (0.11, 0.04, 0.07), dark_mat, parent=steer, bevel=0.01)

    add_tube("GrabRailL", (-0.13, -0.66, 0.84), (-0.11, -0.88, 0.86), 0.013, metal_mat)
    add_tube("GrabRailR", ( 0.13, -0.66, 0.84), ( 0.11, -0.88, 0.86), 0.013, metal_mat)
    add_tube("GrabRailB", (-0.11, -0.88, 0.86), (0.11, -0.88, 0.86), 0.013, metal_mat)

    export_glb(filename)


# =============================================================================
# SHARED SPORT MOTORCYCLE BUILDER (Jyothi Naked Street-Sport & GECT Full-Faired)
# =============================================================================
def build_sport_motorcycle_glb(filename, body_rgb, full_fairing=False):
    clear_scene()
    red_mat = make_mat("SportRed", body_rgb, roughness=0.14, metallic=0.68, clearcoat=1.0)
    black_mat = make_mat("SportBlack", (0.06, 0.065, 0.075), roughness=0.38, metallic=0.35)
    metal_mat = make_mat("SportMetal", (0.76, 0.80, 0.85), roughness=0.20, metallic=0.92)
    gold_fork = make_mat("GoldUSD", (0.82, 0.66, 0.22), roughness=0.22, metallic=0.88)
    glass_mat = make_mat("SportWindscreen", (0.06, 0.08, 0.12), roughness=0.06, alpha=0.52)
    seat_mat = make_mat("SportSeat", (0.09, 0.095, 0.11), roughness=0.60)
    tire_mat = make_mat("SportTire", (0.04, 0.045, 0.05), roughness=0.86)
    headlight = make_mat("SportHead", (0.96, 0.99, 1.0), roughness=0.08, emission=(0.95, 0.99, 1.0), emission_strength=4.0)
    taillight = make_mat("SportTail", (1.0, 0.08, 0.10), roughness=0.1, emission=(1.0, 0.08, 0.10), emission_strength=3.5)

    wheel_r = 0.31
    add_torus_wheel("Wheel_Front", (0,  0.68, wheel_r), wheel_r, 0.065, tire_mat, black_mat, metal_mat, spokes=6)
    add_torus_wheel("Wheel_Rear",  (0, -0.64, wheel_r), wheel_r, 0.082, tire_mat, black_mat, metal_mat, spokes=6)

    # Muscular engine & trellis frame
    add_box("Engine", (0, 0.06, 0.42), (0.32, 0.42, 0.36), black_mat, bevel=0.03)
    add_box("BellyPan", (0, 0.16, 0.24), (0.28, 0.48, 0.14), red_mat, bevel=0.02)
    # Sculpted aggressive fuel tank
    add_box("FuelTank", (0, 0.18, 0.86), (0.40, 0.56, 0.28), red_mat, rot=(-0.12, 0, 0), bevel=0.06)
    # Split stepped sport seat & sharp upswept tail
    add_box("RiderSeat", (0, -0.26, 0.78), (0.28, 0.38, 0.10), seat_mat, bevel=0.03)
    add_box("PillionSeat", (0, -0.62, 0.90), (0.22, 0.30, 0.10), seat_mat, rot=(0.14, 0, 0), bevel=0.03)
    add_box("TailUnit", (0, -0.62, 0.82), (0.26, 0.54, 0.14), red_mat, rot=(0.22, 0, 0), bevel=0.03)
    add_box("Taillight", (0, -0.90, 0.92), (0.14, 0.05, 0.07), taillight)

    # Upswept sport exhaust
    add_cyl("SportExhaust", (0.20, -0.44, 0.46), 0.068, 0.54, metal_mat, rot=(math.pi / 2 + 0.32, 0, 0))

    # Front USD forks & rear monoshock swingarm
    fork_m = gold_fork if full_fairing else black_mat
    for sx in (-0.11, 0.11):
        add_tube(f"FrontFork_{sx}", (sx, 0.44, 0.92), (sx, 0.68, wheel_r), 0.026, fork_m)
        add_tube(f"Swingarm_{sx}", (sx * 1.15, -0.10, 0.36), (sx * 1.15, -0.64, wheel_r), 0.024, black_mat)
    add_box("FrontFender", (0, 0.68, 0.56), (0.16, 0.34, 0.06), red_mat, bevel=0.02)

    if full_fairing:
        # Full-faired superbike side panels & front nose cone + clear windscreen (GECT)
        for sx in (-0.21, 0.21):
            add_box(f"SideFairing_{sx}", (sx, 0.32, 0.62), (0.06, 0.64, 0.44), red_mat, bevel=0.03)
        add_box("FrontNose", (0, 0.62, 0.88), (0.38, 0.36, 0.26), red_mat, rot=(0.30, 0, 0), bevel=0.04)
        add_box("Windscreen", (0, 0.56, 1.08), (0.32, 0.28, 0.04), glass_mat, rot=(-0.68, 0, 0))
        add_box("HeadlightL", (-0.11, 0.78, 0.84), (0.11, 0.04, 0.07), headlight)
        add_box("HeadlightR", ( 0.11, 0.78, 0.84), (0.11, 0.04, 0.07), headlight)
    else:
        # Street-sport tank shrouds & compact streetfighter LED headlight mask (Jyothi)
        for sx in (-0.22, 0.22):
            add_box(f"TankShroud_{sx}", (sx, 0.36, 0.72), (0.06, 0.36, 0.26), black_mat, rot=(0.15, 0, 0), bevel=0.02)
        add_box("StreetHeadMask", (0, 0.58, 0.88), (0.24, 0.18, 0.24), black_mat, rot=(0.18, 0, 0), bevel=0.03)
        add_box("HeadlightLED", (0, 0.68, 0.86), (0.16, 0.04, 0.14), headlight)

    # Clip-on / sport handlebars
    steer = bpy.data.objects.new("Steering", None)
    steer.location = (0, 0.44, 0.94)
    bpy.context.collection.objects.link(steer)
    add_tube("ClipOnL", (-0.08, 0.0, 0.02), (-0.34, -0.06, 0.0), 0.015, black_mat, parent=steer)
    add_tube("ClipOnR", ( 0.08, 0.0, 0.02), ( 0.34, -0.06, 0.0), 0.015, black_mat, parent=steer)

    export_glb(filename)


# =============================================================================
# 11. JYOTHI: ELECTRIC CAMPUS BUGGY (White & Black 6-Passenger 3-Row Shuttle)
# =============================================================================
def build_jec_campus_buggy():
    clear_scene()
    white = make_mat("CampusWhite", (0.94, 0.95, 0.96), roughness=0.16, metallic=0.22, clearcoat=0.9)
    black = make_mat("CampusBlack", (0.07, 0.075, 0.085), roughness=0.45, metallic=0.30)
    beige = make_mat("CampusBeigeSeat", (0.82, 0.74, 0.60), roughness=0.52)
    glass = make_mat("CampusGlass", (0.82, 0.92, 0.98), roughness=0.06, alpha=0.36)
    tire = make_mat("CampusTire", (0.045, 0.05, 0.055), roughness=0.86)
    alloy = make_mat("CampusAlloy", (0.78, 0.82, 0.86), roughness=0.20, metallic=0.9)
    headlight = make_mat("CampusHead", (0.98, 0.99, 1.0), roughness=0.08, emission=(0.95, 0.98, 1.0), emission_strength=3.4)
    taillight = make_mat("CampusTail", (0.95, 0.1, 0.1), roughness=0.1, emission=(0.95, 0.1, 0.1), emission_strength=2.8)

    # Long 6-passenger shuttle chassis (length ~3.7m)
    add_box("FloorDeck", (0, 0.0, 0.36), (1.42, 3.65, 0.12), black)
    add_box("FrontCowl", (0, 1.48, 0.70), (1.44, 0.78, 0.56), white, bevel=0.05)
    add_box("FrontBumper", (0, 1.90, 0.42), (1.46, 0.16, 0.18), black, bevel=0.02)
    add_box("RearUtilityBox", (0, -1.52, 0.72), (1.42, 0.64, 0.62), white, bevel=0.04)
    add_box("RearPanelBlack", (0, -1.85, 0.78), (1.10, 0.04, 0.36), black)

    for sx in (-1, 1):
        add_box(f"SideStep_{sx}", (sx * 0.72, 0.0, 0.34), (0.08, 2.55, 0.08), alloy)
        add_box(f"Headlight_{sx}", (sx * 0.48, 1.88, 0.78), (0.22, 0.06, 0.12), headlight)
        add_box(f"Taillight_{sx}", (sx * 0.58, -1.85, 0.68), (0.14, 0.05, 0.14), taillight)
        # 4 pairs of black roof support pillars
        for py in (1.28, 0.32, -0.56, -1.48):
            add_tube(f"Pillar_{sx}_{py:.1f}", (sx * 0.66, py, 0.92), (sx * 0.64, py - 0.06, 1.98), 0.026, black)
        # Side mirrors
        add_box(f"Mirror_{sx}", (sx * 0.80, 1.24, 1.38), (0.14, 0.08, 0.18), black, bevel=0.015)

    # Full-length white canopy roof & tall front windshield
    add_box("CanopyRoof", (0, -0.10, 2.02), (1.48, 3.22, 0.10), white, bevel=0.03)
    add_box("Windshield", (0, 1.24, 1.46), (1.28, 0.04, 0.96), glass, rot=(0.14, 0, 0))

    # Dashboard & Steering wheel
    add_box("Dashboard", (0, 1.14, 0.96), (1.34, 0.28, 0.20), black, bevel=0.02)
    add_steering_wheel("Steering", (-0.36, 0.98, 1.00), black, alloy, radius=0.17)

    # 3 Rows of Beige Cushioned Bench Seats (6 passengers!)
    for idx, ry in enumerate([0.42, -0.44, -1.16]):
        add_box(f"SeatBase_{idx}", (0, ry, 0.58), (1.22, 0.46, 0.34), black)
        add_car_seat(f"SeatL_{idx}", (-0.32, ry, 0.74), beige, black, scale=0.86)
        add_car_seat(f"SeatR_{idx}", ( 0.32, ry, 0.74), beige, black, scale=0.86)

    # 4 Wheels
    add_torus_wheel("Wheel_FL", (-0.74, 1.36, 0.30), 0.30, 0.095, tire, alloy, spokes=6)
    add_torus_wheel("Wheel_FR", ( 0.74, 1.36, 0.30), 0.30, 0.095, tire, alloy, spokes=6)
    add_torus_wheel("Wheel_RL", (-0.74, -1.26, 0.30), 0.30, 0.095, tire, alloy, spokes=6)
    add_torus_wheel("Wheel_RR", ( 0.74, -1.26, 0.30), 0.30, 0.095, tire, alloy, spokes=6)

    export_glb("jec_campus_buggy.glb")


# =============================================================================
# 12. JYOTHI: COMPACT HATCHBACK (Metallic Steel-Blue, 5-Seat Interior, Functional Doors)
# =============================================================================
def build_jec_compact_hatchback():
    clear_scene()
    paint = make_mat("SteelBlueHatch", (0.14, 0.28, 0.46), roughness=0.14, metallic=0.72, clearcoat=1.0)
    dark_trim = make_mat("HatchBlack", (0.06, 0.065, 0.075), roughness=0.45, metallic=0.22)
    chrome = make_mat("HatchChrome", (0.82, 0.85, 0.90), roughness=0.14, metallic=0.94)
    glass = make_mat("HatchGlass", (0.06, 0.11, 0.16), roughness=0.06, metallic=0.2, alpha=0.46, clearcoat=1.0)
    seat_beige = make_mat("HatchSeatBeige", (0.82, 0.76, 0.66), roughness=0.55)
    dash_mat = make_mat("HatchDash", (0.09, 0.095, 0.11), roughness=0.48)
    screen_mat = make_mat("HatchScreen", (0.12, 0.48, 0.90), roughness=0.12, emission=(0.15, 0.55, 1.0), emission_strength=1.4)
    tire = make_mat("HatchTire", (0.045, 0.05, 0.055), roughness=0.86)
    alloy = make_mat("HatchAlloy", (0.76, 0.80, 0.85), roughness=0.18, metallic=0.92)
    disc = make_mat("HatchDisc", (0.55, 0.58, 0.62), roughness=0.32, metallic=0.85)
    headlight = make_mat("HatchHead", (0.96, 0.98, 1.0), roughness=0.08, emission=(0.95, 0.98, 1.0), emission_strength=3.6)
    taillight = make_mat("HatchTail", (0.95, 0.08, 0.10), roughness=0.1, emission=(0.95, 0.08, 0.10), emission_strength=3.2)

    # Compact hatchback footprint (~3.85m long, 1.72m wide)
    add_box("ChassisFloor", (0, 0.0, 0.30), (1.58, 3.68, 0.12), dark_trim)
    add_box("FrontBumper", (0, 1.84, 0.44), (1.72, 0.34, 0.36), paint, bevel=0.05)
    add_box("RearBumper", (0, -1.80, 0.44), (1.72, 0.30, 0.36), paint, bevel=0.05)
    add_box("FrontGrille", (0, 2.00, 0.56), (1.16, 0.08, 0.30), dark_trim, bevel=0.02)
    add_box("Hood", (0, 1.28, 0.86), (1.66, 1.12, 0.24), paint, rot=(0.10, 0, 0), bevel=0.06)

    for sx in (-1, 1):
        add_box(f"FrontFender_{sx}", (sx * 0.83, 1.26, 0.68), (0.12, 1.06, 0.46), paint, bevel=0.03)
        add_box(f"RearQuarter_{sx}", (sx * 0.83, -1.26, 0.74), (0.12, 0.98, 0.54), paint, bevel=0.03)
        add_box(f"Headlight_{sx}", (sx * 0.64, 1.96, 0.76), (0.34, 0.08, 0.11), headlight, bevel=0.015)
        add_box(f"Taillight_{sx}", (sx * 0.64, -1.94, 0.90), (0.34, 0.07, 0.14), taillight, bevel=0.015)
        add_tube(f"APillar_{sx}", (sx * 0.76, 0.76, 0.96), (sx * 0.66, 0.24, 1.48), 0.042, paint)
        add_tube(f"BPillar_{sx}", (sx * 0.76, -0.06, 0.96), (sx * 0.68, -0.06, 1.50), 0.045, dark_trim)
        add_tube(f"CPillar_{sx}", (sx * 0.76, -1.42, 0.98), (sx * 0.66, -1.16, 1.48), 0.068, paint)

    add_box("Roof", (0, -0.46, 1.50), (1.36, 1.52, 0.08), paint, bevel=0.03)
    add_box("Windshield", (0, 0.50, 1.22), (1.38, 0.05, 0.72), glass, rot=(0.70, 0, 0))

    # 4 Functional Hinged Doors + Functional Hatchback Tailgate
    door_specs = [
        ("Door_FL", -0.82, 0.74, 0.86, True),
        ("Door_FR",  0.82, 0.74, 0.86, True),
        ("Door_RL", -0.82, -0.14, 0.78, False),
        ("Door_RR",  0.82, -0.14, 0.78, False),
    ]
    for dname, hx, hy, dlen, has_mirror in door_specs:
        dpiv = bpy.data.objects.new(dname, None)
        dpiv.location = (hx, hy, 0.68)
        bpy.context.collection.objects.link(dpiv)
        sign = -1 if hx < 0 else 1
        add_box(f"{dname}_Panel", (0, -dlen * 0.5, 0), (0.09, dlen, 0.58), paint, parent=dpiv, bevel=0.02)
        add_box(f"{dname}_Glass", (-sign * 0.04, -dlen * 0.5, 0.48), (0.035, dlen * 0.84, 0.44), glass, parent=dpiv)
        add_box(f"{dname}_Handle", (sign * 0.05, -dlen * 0.78, 0.18), (0.035, 0.14, 0.035), paint, parent=dpiv)
        if has_mirror:
            add_box(f"{dname}_Mirror", (sign * 0.15, -0.16, 0.30), (0.18, 0.12, 0.10), paint, parent=dpiv, bevel=0.015)

    tg = bpy.data.objects.new("Tailgate", None)
    tg.location = (0, -1.24, 1.48)
    bpy.context.collection.objects.link(tg)
    add_box("Tailgate_Lower", (0, -0.48, -0.70), (1.46, 0.10, 0.58), paint, parent=tg, bevel=0.03)
    add_box("Tailgate_Glass", (0, -0.26, -0.24), (1.28, 0.04, 0.48), glass, rot=(-0.48, 0, 0), parent=tg)

    # Full 5-Seat Two-Tone Interior, Dashboard & Steering
    add_box("Dashboard", (0, 0.62, 0.80), (1.44, 0.44, 0.26), dash_mat, bevel=0.03)
    add_box("Infotainment", (0, 0.42, 0.92), (0.28, 0.04, 0.16), screen_mat)
    add_steering_wheel("Steering", (-0.36, 0.38, 0.84), dash_mat, chrome, radius=0.17)
    add_car_seat("Seat_Driver", (-0.38, 0.02, 0.38), seat_beige, dash_mat, scale=0.88)
    add_car_seat("Seat_FrontPass", (0.38, 0.02, 0.38), seat_beige, dash_mat, scale=0.88)
    add_car_seat("Seat_RearL", (-0.40, -0.82, 0.38), seat_beige, dash_mat, scale=0.85)
    add_car_seat("Seat_RearR", ( 0.40, -0.82, 0.38), seat_beige, dash_mat, scale=0.85)
    add_box("Seat_RearMid", (0, -0.82, 0.45), (0.34, 0.42, 0.12), seat_beige, bevel=0.02)

    # 4 Bi-Tone Alloy Wheels
    add_torus_wheel("Wheel_FL", (-0.84, 1.22, 0.32), 0.32, 0.095, tire, alloy, disc, spokes=5)
    add_torus_wheel("Wheel_FR", ( 0.84, 1.22, 0.32), 0.32, 0.095, tire, alloy, disc, spokes=5)
    add_torus_wheel("Wheel_RL", (-0.84, -1.18, 0.32), 0.32, 0.095, tire, alloy, disc, spokes=5)
    add_torus_wheel("Wheel_RR", ( 0.84, -1.18, 0.32), 0.32, 0.095, tire, alloy, disc, spokes=5)

    export_glb("jec_compact_hatchback.glb")


# =============================================================================
# MAIN: BUILD ALL 17 DISTINCT GROUP 1 VEHICLES
# =============================================================================
def main():
    # --- A. Sishna's Mansion (5 vehicles) ---
    build_mansion_luxury_suv()
    build_mansion_golf_cart()
    build_mansion_electric_buggy()
    build_standard_bicycle_glb(
        "mansion_standard_bicycle.glb",
        frame_rgb=(0.22, 0.28, 0.19),  # Olive-green mountain bike
        accent_rgb=(0.12, 0.14, 0.12),
        has_rack=False,
        frame_rough=0.42,
    )
    build_tandem_bicycle_glb(
        "mansion_tandem_bicycle.glb",
        frame_rgb=(0.08, 0.16, 0.32),  # Deep navy blue tandem
        accent_rgb=(0.68, 0.72, 0.78),
        has_rack=True,
    )

    # --- B. Jyothi Engineering College (7 vehicles) ---
    build_electric_scooter_glb(
        "jec_electric_scooter.glb",
        body_rgb=(0.08, 0.36, 0.20),   # College green
        apron_rgb=(0.92, 0.94, 0.95),  # Crisp white apron
    )
    build_commuter_motorcycle_glb(
        "jec_commuter_motorcycle.glb",
        tank_rgb=(0.08, 0.17, 0.38),   # Dark metallic blue
        accent_rgb=(0.74, 0.78, 0.84), # Silver graphics
        engine_silver=True,
    )
    build_sport_motorcycle_glb(
        "jec_sport_motorcycle.glb",
        body_rgb=(0.68, 0.08, 0.10),   # Metallic red & matte black street-sport
        full_fairing=False,
    )
    build_standard_bicycle_glb(
        "jec_standard_bicycle.glb",
        frame_rgb=(0.14, 0.38, 0.22),  # Green & black commuter hardtail with rear rack
        accent_rgb=(0.08, 0.09, 0.10),
        has_rack=True,
        frame_rough=0.28,
    )
    build_tandem_bicycle_glb(
        "jec_tandem_bicycle.glb",
        frame_rgb=(0.10, 0.20, 0.42),  # Dark-blue & silver aluminum tandem
        accent_rgb=(0.78, 0.82, 0.88),
        has_rack=False,
    )
    build_jec_campus_buggy()
    build_jec_compact_hatchback()

    # --- C. GECT Thrissur (5 vehicles) ---
    build_electric_scooter_glb(
        "gect_electric_scooter.glb",
        body_rgb=(0.12, 0.28, 0.44),   # Metallic steel-blue
        apron_rgb=(0.10, 0.12, 0.15),  # Dark trim
    )
    build_commuter_motorcycle_glb(
        "gect_commuter_motorcycle.glb",
        tank_rgb=(0.05, 0.055, 0.065), # Glossy black
        accent_rgb=(0.82, 0.12, 0.14), # Red accents
        engine_silver=False,
    )
    build_sport_motorcycle_glb(
        "gect_sport_motorcycle.glb",
        body_rgb=(0.72, 0.06, 0.08),   # Crimson red & black full-faired sport bike
        full_fairing=True,
    )
    build_standard_bicycle_glb(
        "gect_standard_bicycle.glb",
        frame_rgb=(0.07, 0.075, 0.085), # Matte black hardtail
        accent_rgb=(0.88, 0.90, 0.92),  # White accents
        has_rack=False,
        frame_rough=0.58,
    )
    build_tandem_bicycle_glb(
        "gect_tandem_bicycle.glb",
        frame_rgb=(0.08, 0.30, 0.68),  # Royal blue tandem with rear rack
        accent_rgb=(0.72, 0.78, 0.86),
        has_rack=True,
    )

    print("SUCCESS: Built all 17 Group 1 vehicle GLB models!")


if __name__ == "__main__":
    main()
