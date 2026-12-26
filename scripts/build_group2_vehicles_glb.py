"""
Build all 14 Group 2 realistic 3D GLB vehicles for SISHNA-WORLD:

GECT Thrissur Batch 2 (2):
  1. assets/models/vehicles/gect_campus_buggy.glb     (6-passenger white/black open-air electric campus buggy)
  2. assets/models/vehicles/gect_campus_shuttle.glb   (12-passenger white/black low-floor electric shuttle with yellow handrails & GECT THRISSUR LED)

Rapid Tech Batch 1 (5):
  3. assets/models/vehicles/rt_electric_scooter.glb   (Bright metallic blue electric scooter)
  4. assets/models/vehicles/rt_commuter_motorcycle.glb(Black/red commuter motorcycle)
  5. assets/models/vehicles/rt_sport_motorcycle.glb   (Black/gold/red street-sport motorcycle)
  6. assets/models/vehicles/rt_standard_bicycle.glb   (Matte black/blue MTB bicycle)
  7. assets/models/vehicles/rt_tandem_bicycle.glb     (Crimson red double tandem bicycle)

Rapid Tech Batch 2 (2):
  8. assets/models/vehicles/rt_compact_car.glb        (Metallic cobalt-blue 5-door hatchback with opening doors/boot & full interior)
  9. assets/models/vehicles/rt_utility_van.glb        (White technical utility van with sliding side door, twin rear cargo doors & tool racks)

Hugga Mug Cafe Batch 1 (5):
 10. assets/models/vehicles/hm_retro_scooter.glb      (Cream & brown retro-style scooter)
 11. assets/models/vehicles/hm_electric_scooter.glb   (Slate-blue modern electric scooter)
 12. assets/models/vehicles/hm_motorcycle.glb         (Dark forest-green & black retro-roadster motorcycle)
 13. assets/models/vehicles/hm_standard_bicycle.glb   (Olive green hybrid bicycle)
 14. assets/models/vehicles/hm_tandem_bicycle.glb     (Deep crimson classic tandem bicycle)

Conventions (matching Group 1, normalized in Three.js via model.rotation.y = Math.PI):
  - Forward = +Y in Blender
  - Up = +Z in Blender
  - Grounded cleanly at min_z = 0 (minY = 0 on export)
  - Articulated named parts: Wheel_*, Door_*, Tailgate, Crank_Front, Crank_Rear, Steering

Run with:
  blender --background --python scripts/build_group2_vehicles_glb.py
"""

import math
import os
import bpy
from mathutils import Vector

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


def add_sphere(name, loc, radius, mat, scale=(1, 1, 1), parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=radius, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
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
    pivot = bpy.data.objects.new(name, None)
    pivot.location = center
    bpy.context.collection.objects.link(pivot)
    if parent is not None:
        pivot.parent = parent

    bpy.ops.mesh.primitive_torus_add(
        major_radius=outer_r - tube_r,
        minor_radius=tube_r,
        major_segments=26,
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

    rim_r = outer_r - tube_r * 1.45
    add_cyl(
        f"{name}_Rim",
        (0, 0, 0),
        rim_r,
        tube_r * 1.35,
        mat_rim,
        rot=(0, math.pi / 2, 0),
        verts=20,
        parent=pivot,
    )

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
            verts=16,
            parent=pivot,
        )

    return pivot


def add_car_seat(name, loc, mat_seat, mat_trim, parent=None, scale=1.0):
    g = bpy.data.objects.new(name, None)
    g.location = loc
    bpy.context.collection.objects.link(g)
    if parent is not None:
        g.parent = parent
    add_box(f"{name}_Base", (0, 0, 0), (0.48 * scale, 0.48 * scale, 0.12 * scale), mat_seat, parent=g, bevel=0.02)
    add_box(f"{name}_Back", (0, -0.20 * scale, 0.30 * scale), (0.46 * scale, 0.11 * scale, 0.54 * scale), mat_seat, rot=(-0.16, 0, 0), parent=g, bevel=0.02)
    add_box(f"{name}_Headrest", (0, -0.24 * scale, 0.62 * scale), (0.24 * scale, 0.09 * scale, 0.16 * scale), mat_trim, parent=g, bevel=0.02)
    return g


def add_steering_wheel(name, loc, mat_wheel, parent=None):
    g = bpy.data.objects.new(name, None)
    g.location = loc
    bpy.context.collection.objects.link(g)
    if parent is not None:
        g.parent = parent
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.17, minor_radius=0.02, major_segments=20, minor_segments=8,
        location=(0, 0, 0), rotation=(math.pi / 2 - 0.35, 0, 0),
    )
    o = bpy.context.active_object
    o.name = f"{name}_Rim"
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    o.data.materials.append(mat_wheel)
    set_smooth(o)
    add_uv_box(o)
    o.parent = g
    add_cyl(f"{name}_Col", (0, 0.10, -0.06), 0.032, 0.24, mat_wheel, rot=(math.pi / 2 - 0.35, 0, 0), verts=10, parent=g)
    return g


def ground_and_export(filename):
    bpy.context.view_layer.update()
    min_z = 1e9
    for obj in bpy.context.scene.objects:
        if obj.type == "MESH":
            for corner in obj.bound_box:
                wc = obj.matrix_world @ Vector(corner)
                if wc.z < min_z:
                    min_z = wc.z
    if min_z < 1e8 and abs(min_z) > 1e-4:
        for obj in bpy.context.scene.objects:
            if obj.parent is None:
                obj.location.z -= min_z
    out_path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_lights=False,
        export_materials="EXPORT",
        export_yup=True,
    )
    print(f"Exported {out_path}")


# ==============================================================================
# 1. GECT THRISSUR — ELECTRIC CAMPUS BUGGY (6-passenger white/black open shuttle)
# ==============================================================================
def build_gect_campus_buggy():
    clear_scene()
    white = make_mat("BuggyWhite", (0.94, 0.95, 0.97), roughness=0.22, metallic=0.12, clearcoat=0.6)
    black = make_mat("BuggyBlack", (0.09, 0.10, 0.12), roughness=0.45, metallic=0.3)
    seat_mat = make_mat("BuggyLeather", (0.14, 0.15, 0.18), roughness=0.52, metallic=0.05)
    chrome = make_mat("BuggyChrome", (0.82, 0.85, 0.90), roughness=0.16, metallic=0.88)
    tire = make_mat("BuggyTire", (0.07, 0.08, 0.09), roughness=0.88, metallic=0.02)
    glass = make_mat("BuggyGlass", (0.80, 0.92, 0.98), roughness=0.06, alpha=0.34)
    headlight = make_mat("BuggyLED", (0.98, 0.99, 1.0), roughness=0.08, emission=(0.98, 0.99, 1.0), emission_strength=3.4)
    taillight = make_mat("BuggyTail", (0.95, 0.10, 0.12), roughness=0.12, emission=(0.95, 0.10, 0.12), emission_strength=2.8)
    dash_screen = make_mat("BuggyDash", (0.08, 0.45, 0.85), roughness=0.15, emission=(0.12, 0.55, 0.95), emission_strength=1.4)

    # Low-step white/black chassis floor
    add_box("ChassisFloor", (0, 0.0, 0.36), (1.46, 3.68, 0.14), black, bevel=0.02)
    add_box("LowerBodyWhite", (0, 0.02, 0.56), (1.50, 3.60, 0.30), white, bevel=0.04)
    # Front cowl & sculpted nose
    add_box("FrontNose", (0, 1.56, 0.72), (1.44, 0.68, 0.44), white, rot=(0.12, 0, 0), bevel=0.06)
    add_box("FrontGrille", (0, 1.90, 0.54), (1.06, 0.08, 0.22), black, bevel=0.015)
    add_box("PlateFront", (0, 1.93, 0.46), (0.44, 0.03, 0.11), black)
    add_box("FrontBumper", (0, 1.94, 0.34), (1.48, 0.16, 0.16), black, bevel=0.03)
    add_box("RearBumper", (0, -1.88, 0.36), (1.48, 0.16, 0.18), black, bevel=0.03)
    add_box("RearUtilityRack", (0, -1.58, 0.92), (1.30, 0.48, 0.08), black, bevel=0.02)

    for sx in (-1, 1):
        add_box(f"Headlight_{sx}", (sx * 0.52, 1.88, 0.76), (0.24, 0.07, 0.11), headlight, bevel=0.015)
        add_box(f"Taillight_{sx}", (sx * 0.58, -1.84, 0.68), (0.14, 0.06, 0.22), taillight, bevel=0.01)
        # Side grab rails & step bars
        add_box(f"SideStep_{sx}", (sx * 0.78, -0.05, 0.28), (0.14, 2.30, 0.05), black)
        add_tube(f"SideRail_{sx}", (sx * 0.70, 0.85, 0.82), (sx * 0.70, -1.25, 0.82), 0.022, chrome)
        # Canopy pillars (front, mid, rear)
        add_tube(f"PillarF_{sx}", (sx * 0.64, 1.24, 0.88), (sx * 0.62, 0.94, 1.96), 0.028, black)
        add_tube(f"PillarM_{sx}", (sx * 0.64, -0.18, 0.72), (sx * 0.62, -0.18, 1.96), 0.026, black)
        add_tube(f"PillarR_{sx}", (sx * 0.64, -1.42, 0.72), (sx * 0.62, -1.42, 1.96), 0.028, black)

    # Full-length glossy black canopy roof
    add_box("CanopyRoof", (0, -0.22, 2.00), (1.42, 2.72, 0.09), black, bevel=0.03)
    add_box("Windshield", (0, 1.09, 1.44), (1.24, 0.04, 0.96), glass, rot=(0.28, 0, 0))

    # Dashboard & steering wheel (RHD/LHD neutral left-side driver matching Seat 0)
    add_box("Dashboard", (0, 1.18, 0.92), (1.32, 0.34, 0.22), black, bevel=0.02)
    add_box("DashScreen", (0.30, 1.02, 0.98), (0.28, 0.04, 0.14), dash_screen)
    add_steering_wheel("Steering", (0.34, 0.90, 0.98), black)

    # 3 rows x 2 individual contoured seats (6 passengers)
    for row_y in (0.42, -0.44, -1.16):
        add_box(f"SeatPedestal_{row_y:.1f}", (0, row_y, 0.50), (1.28, 0.44, 0.24), white, bevel=0.02)
        for sx in (-0.33, 0.33):
            add_car_seat(f"Seat_{row_y:.1f}_{sx:.1f}", (sx, row_y, 0.64), seat_mat, black, scale=0.88)

    # 4 alloy wheels
    for name, wx, wy in [
        ("Wheel_FL", 0.76, 1.24),
        ("Wheel_FR", -0.76, 1.24),
        ("Wheel_RL", 0.76, -1.26),
        ("Wheel_RR", -0.76, -1.26),
    ]:
        add_torus_wheel(name, (wx, wy, 0.30), 0.30, 0.095, tire, chrome, spokes=5)

    ground_and_export("gect_campus_buggy.glb")


# ==============================================================================
# 2. GECT THRISSUR — CAMPUS SHUTTLE (12-passenger low-floor electric minibus)
# ==============================================================================
def build_gect_campus_shuttle():
    clear_scene()
    white = make_mat("ShuttleWhite", (0.95, 0.96, 0.98), roughness=0.22, metallic=0.14, clearcoat=0.6)
    black = make_mat("ShuttleBlack", (0.08, 0.09, 0.11), roughness=0.35, metallic=0.25)
    yellow = make_mat("HandrailYellow", (0.96, 0.78, 0.10), roughness=0.32, metallic=0.35)
    blue_seat = make_mat("ShuttleSeatBlue", (0.14, 0.36, 0.68), roughness=0.65, metallic=0.05)
    floor_mat = make_mat("ShuttleFloor", (0.20, 0.22, 0.26), roughness=0.75)
    chrome = make_mat("ShuttleAlloy", (0.80, 0.84, 0.88), roughness=0.18, metallic=0.86)
    tire = make_mat("ShuttleTire", (0.07, 0.08, 0.09), roughness=0.88)
    glass = make_mat("ShuttleGlass", (0.16, 0.24, 0.32), roughness=0.06, metallic=0.2, alpha=0.36)
    led_amber = make_mat("GECTLedSign", (1.0, 0.72, 0.12), roughness=0.15, emission=(1.0, 0.70, 0.10), emission_strength=3.2)
    headlight = make_mat("ShuttleHeadlight", (0.98, 0.99, 1.0), roughness=0.08, emission=(0.98, 0.99, 1.0), emission_strength=3.6)
    taillight = make_mat("ShuttleTail", (0.95, 0.08, 0.10), roughness=0.1, emission=(0.95, 0.08, 0.10), emission_strength=3.0)

    # Low-floor chassis & white lower body
    add_box("LowFloor", (0, 0.0, 0.42), (2.12, 5.65, 0.16), floor_mat)
    add_box("LowerHullFront", (0, 2.38, 0.72), (2.14, 0.98, 0.66), white, bevel=0.06)
    add_box("LowerHullRear", (0, -2.35, 0.88), (2.14, 1.02, 0.96), white, bevel=0.06)
    add_box("LowerSideLeft", (1.02, 0.0, 0.76), (0.12, 4.90, 0.68), white, bevel=0.03)
    # Right side split around low-floor double passenger entry door
    add_box("LowerSideRightF", (-1.02, 1.55, 0.76), (0.12, 1.75, 0.68), white, bevel=0.03)
    add_box("LowerSideRightR", (-1.02, -1.45, 0.76), (0.12, 2.15, 0.68), white, bevel=0.03)

    # Glossy black window-surround fascia & pillars
    add_box("FrontBlackMask", (0, 2.86, 0.88), (1.92, 0.08, 0.44), black, bevel=0.02)
    add_box("FrontPlate", (0, 2.89, 0.56), (0.52, 0.04, 0.13), black)
    add_box("Windshield", (0, 2.84, 1.66), (1.96, 0.06, 1.18), glass, rot=(0.08, 0, 0))
    # Illuminated amber "GECT THRISSUR" destination LED header bar
    add_box("LedHeaderBox", (0, 2.80, 2.32), (1.76, 0.14, 0.24), black, bevel=0.02)
    add_box("LedHeaderGlow", (0, 2.87, 2.32), (1.46, 0.03, 0.14), led_amber)

    # Roof & roof-mounted HVAC unit
    add_box("ShuttleRoof", (0, 0.0, 2.52), (2.14, 5.56, 0.14), white, bevel=0.05)
    add_box("RoofHVAC", (0, 0.25, 2.66), (1.28, 1.75, 0.18), white, bevel=0.04)
    add_box("RoofVentRear", (0, -1.45, 2.62), (0.92, 0.68, 0.10), black, bevel=0.02)

    # Window pillars & panoramic side/rear glazing
    for py in (2.78, 1.50, 0.55, -0.55, -1.65, -2.78):
        for sx in (-1.02, 1.02):
            add_box(f"Pillar_{sx:.1f}_{py:.1f}", (sx, py, 1.78), (0.10, 0.12, 1.38), black)
    add_box("GlassLeft", (1.03, 0.0, 1.78), (0.04, 5.20, 1.24), glass)
    add_box("GlassRightF", (-1.03, 1.65, 1.78), (0.04, 1.90, 1.24), glass)
    add_box("GlassRightR", (-1.03, -1.65, 1.78), (0.04, 1.95, 1.24), glass)
    add_box("GlassRear", (0, -2.84, 1.84), (1.84, 0.04, 0.96), glass)

    # Functional bi-fold low-floor passenger entry doors on right side (hinged)
    for dname, py, side_sign in [("Door_FR", 0.52, 1), ("Door_RR", -0.52, -1)]:
        piv = bpy.data.objects.new(dname, None)
        piv.location = (-1.02, py, 1.38)
        bpy.context.collection.objects.link(piv)
        offset_y = -0.24 * side_sign
        add_box(f"{dname}_Frame", (0, offset_y, 0), (0.07, 0.48, 1.88), black, parent=piv)
        add_box(f"{dname}_Glass", (0, offset_y, 0.12), (0.04, 0.40, 1.44), glass, parent=piv)
        add_tube(f"{dname}_Rail", (0.06, offset_y, -0.5), (0.06, offset_y, 0.5), 0.018, yellow, parent=piv)

    # Driver cabin (steering wheel, dashboard, driver seat)
    add_box("DriverDash", (0.42, 2.48, 1.06), (1.05, 0.42, 0.28), black, bevel=0.02)
    add_steering_wheel("Steering", (0.52, 2.24, 1.18), black)
    add_car_seat("DriverSeat", (0.52, 1.82, 0.72), blue_seat, black, scale=0.95)

    # 12 interior passenger seats (two facing/forward rows along left & right walls) + yellow handrails
    for ry in (1.05, 0.20, -0.65, -1.50, -2.25):
        add_car_seat(f"SeatL_{ry:.1f}", (0.64, ry, 0.66), blue_seat, yellow, scale=0.86)
        if ry < -0.5 or ry > 0.8:
            add_car_seat(f"SeatR_{ry:.1f}", (-0.64, ry, 0.66), blue_seat, yellow, scale=0.86)
    add_car_seat("SeatRearCenter", (0.0, -2.25, 0.66), blue_seat, yellow, scale=0.86)

    # Yellow interior vertical stanchions & overhead grab rails
    for sx in (-0.42, 0.42):
        add_tube(f"TopGrabRail_{sx:.1f}", (sx, 1.65, 2.24), (sx, -2.10, 2.24), 0.020, yellow)
        for sy in (1.20, -0.25, -1.65):
            add_tube(f"Stanchion_{sx:.1f}_{sy:.1f}", (sx, sy, 0.50), (sx, sy, 2.24), 0.020, yellow)

    # Headlights & Rear lights
    for sx in (-1, 1):
        add_box(f"Headlight_{sx}", (sx * 0.76, 2.86, 0.72), (0.34, 0.07, 0.16), headlight, bevel=0.015)
        add_box(f"Taillight_{sx}", (sx * 0.82, -2.85, 0.84), (0.14, 0.06, 0.48), taillight, bevel=0.015)

    # 4 heavy-duty shuttle wheels
    for name, wx, wy in [
        ("Wheel_FL", 0.98, 1.72),
        ("Wheel_FR", -0.98, 1.72),
        ("Wheel_RL", 0.98, -1.68),
        ("Wheel_RR", -0.98, -1.68),
    ]:
        add_torus_wheel(name, (wx, wy, 0.40), 0.40, 0.13, tire, chrome, spokes=6)

    ground_and_export("gect_campus_shuttle.glb")


# ==============================================================================
# SHARED BUILDERS FOR SCOOTERS, MOTORCYCLES, AND BICYCLES (DISTINCT DESIGNS)
# ==============================================================================
def build_modern_electric_scooter(filename, body_rgb, accent_rgb=(0.12, 0.14, 0.18)):
    clear_scene()
    paint = make_mat("ScooterPaint", body_rgb, roughness=0.22, metallic=0.42, clearcoat=0.75)
    dark = make_mat("ScooterDark", accent_rgb, roughness=0.48, metallic=0.22)
    seat_mat = make_mat("ScooterSeat", (0.11, 0.12, 0.15), roughness=0.62)
    chrome = make_mat("ScooterChrome", (0.82, 0.85, 0.90), roughness=0.16, metallic=0.88)
    tire = make_mat("ScooterTire", (0.07, 0.08, 0.09), roughness=0.88)
    headlight = make_mat("ScooterHead", (0.95, 0.99, 1.0), roughness=0.08, emission=(0.95, 0.99, 1.0), emission_strength=3.4)
    taillight = make_mat("ScooterTail", (0.95, 0.08, 0.10), roughness=0.10, emission=(0.95, 0.08, 0.10), emission_strength=3.0)

    # Front shield & floorboard
    add_box("FrontShield", (0, 0.56, 0.64), (0.42, 0.24, 0.62), paint, rot=(0.24, 0, 0), bevel=0.04)
    add_box("Floorboard", (0, 0.06, 0.28), (0.42, 0.72, 0.08), dark, bevel=0.015)
    add_box("SideBody", (0, -0.36, 0.56), (0.44, 0.94, 0.36), paint, bevel=0.05)
    add_box("Seat", (0, -0.34, 0.78), (0.34, 0.76, 0.13), seat_mat, bevel=0.04)
    add_tube("GrabRailL", (0.16, -0.68, 0.76), (0.12, -0.84, 0.80), 0.016, chrome)
    add_tube("GrabRailR", (-0.16, -0.68, 0.76), (-0.12, -0.84, 0.80), 0.016, chrome)
    add_tube("GrabRailBack", (0.12, -0.84, 0.80), (-0.12, -0.84, 0.80), 0.016, chrome)
    add_box("Headlight", (0, 0.70, 0.66), (0.24, 0.05, 0.10), headlight, bevel=0.01)
    add_box("Taillight", (0, -0.84, 0.68), (0.22, 0.05, 0.09), taillight)

    # Handlebar & mirrors
    steer = bpy.data.objects.new("Steering", None)
    steer.location = (0, 0.44, 0.98)
    bpy.context.collection.objects.link(steer)
    add_box("HandleCowl", (0, 0.04, 0.02), (0.34, 0.18, 0.14), paint, parent=steer, bevel=0.025)
    add_tube("HandleBar", (-0.34, -0.02, 0.02), (0.34, -0.02, 0.02), 0.018, dark, parent=steer)
    for sx in (-1, 1):
        add_tube(f"MirrorStem_{sx}", (sx * 0.22, 0.0, 0.06), (sx * 0.28, -0.02, 0.22), 0.008, dark, parent=steer)
        add_box(f"Mirror_{sx}", (sx * 0.30, -0.03, 0.23), (0.11, 0.03, 0.07), dark, parent=steer, bevel=0.01)

    add_tube("FrontForkL", (0.08, 0.48, 0.82), (0.08, 0.66, 0.26), 0.022, dark)
    add_tube("FrontForkR", (-0.08, 0.48, 0.82), (-0.08, 0.66, 0.26), 0.022, dark)
    add_torus_wheel("Wheel_Front", (0, 0.66, 0.26), 0.26, 0.068, tire, chrome, spokes=5)
    add_torus_wheel("Wheel_Rear", (0, -0.58, 0.26), 0.26, 0.072, tire, chrome, spokes=5)

    ground_and_export(filename)


def build_retro_scooter(filename):
    """Cream & saddle-brown classic retro scooter for Hugga Mug Cafe."""
    clear_scene()
    cream = make_mat("RetroCream", (0.94, 0.90, 0.80), roughness=0.20, metallic=0.14, clearcoat=0.8)
    brown = make_mat("RetroLeather", (0.36, 0.20, 0.11), roughness=0.58, metallic=0.04)
    chrome = make_mat("RetroChrome", (0.88, 0.90, 0.93), roughness=0.10, metallic=0.95)
    dark = make_mat("RetroDark", (0.14, 0.13, 0.13), roughness=0.5)
    tire = make_mat("RetroTire", (0.08, 0.08, 0.09), roughness=0.88)
    headlight = make_mat("RetroLamp", (1.0, 0.97, 0.88), roughness=0.08, emission=(1.0, 0.96, 0.84), emission_strength=3.4)
    taillight = make_mat("RetroTail", (0.92, 0.10, 0.10), roughness=0.10, emission=(0.92, 0.10, 0.10), emission_strength=2.8)

    # Rounded classic leg shield & curvy teardrop rear panels
    add_box("FrontLegShield", (0, 0.50, 0.58), (0.44, 0.22, 0.58), cream, rot=(0.20, 0, 0), bevel=0.06)
    add_box("FrontBrownTie", (0, 0.62, 0.60), (0.11, 0.05, 0.42), brown, rot=(0.20, 0, 0), bevel=0.015)
    add_box("FrontFender", (0, 0.64, 0.42), (0.20, 0.34, 0.14), cream, bevel=0.05)
    add_box("Floorboard", (0, 0.05, 0.26), (0.44, 0.66, 0.08), brown, bevel=0.02)
    add_sphere("RearCurvyBody", (0, -0.36, 0.52), 0.32, cream, scale=(0.82, 1.48, 0.72))
    # Plush brown leather saddle
    add_box("RetroSeat", (0, -0.34, 0.76), (0.34, 0.72, 0.14), brown, bevel=0.05)
    # Chrome rear grab rail
    add_tube("ChromeRailL", (0.15, -0.66, 0.76), (0.13, -0.84, 0.82), 0.015, chrome)
    add_tube("ChromeRailR", (-0.15, -0.66, 0.76), (-0.13, -0.84, 0.82), 0.015, chrome)
    add_tube("ChromeRailB", (0.13, -0.84, 0.82), (-0.13, -0.84, 0.82), 0.015, chrome)
    add_box("Taillight", (0, -0.82, 0.64), (0.14, 0.06, 0.12), taillight, bevel=0.015)

    # Classic handlebar with round chrome headlight & round chrome mirrors
    steer = bpy.data.objects.new("Steering", None)
    steer.location = (0, 0.42, 0.96)
    bpy.context.collection.objects.link(steer)
    add_cyl("RoundHeadlampBezel", (0, 0.12, 0.03), 0.095, 0.10, chrome, rot=(math.pi / 2, 0, 0), parent=steer)
    add_cyl("RoundHeadlampLens", (0, 0.17, 0.03), 0.080, 0.02, headlight, rot=(math.pi / 2, 0, 0), parent=steer)
    add_tube("RetroHandle", (-0.34, -0.01, 0.02), (0.34, -0.01, 0.02), 0.017, chrome, parent=steer)
    for sx in (-1, 1):
        add_tube(f"MirrorStem_{sx}", (sx * 0.22, 0.0, 0.04), (sx * 0.28, -0.02, 0.22), 0.007, chrome, parent=steer)
        add_cyl(f"RoundMirror_{sx}", (sx * 0.29, -0.02, 0.24), 0.052, 0.02, chrome, rot=(math.pi / 2, 0, 0), parent=steer)

    add_tube("ForkL", (0.07, 0.45, 0.80), (0.07, 0.62, 0.24), 0.020, chrome)
    add_tube("ForkR", (-0.07, 0.45, 0.80), (-0.07, 0.62, 0.24), 0.020, chrome)
    add_torus_wheel("Wheel_Front", (0, 0.62, 0.24), 0.24, 0.065, tire, chrome, spokes=5)
    add_torus_wheel("Wheel_Rear", (0, -0.56, 0.24), 0.24, 0.068, tire, chrome, spokes=5)

    ground_and_export(filename)


def build_motorcycle(filename, tank_rgb, accent_rgb, fork_rgb=(0.75, 0.78, 0.82), style="commuter"):
    clear_scene()
    paint = make_mat("MotoPaint", tank_rgb, roughness=0.22, metallic=0.45, clearcoat=0.75)
    accent = make_mat("MotoAccent", accent_rgb, roughness=0.28, metallic=0.35)
    dark = make_mat("MotoDark", (0.10, 0.11, 0.13), roughness=0.45, metallic=0.35)
    seat_mat = make_mat("MotoSeat", (0.12, 0.12, 0.14), roughness=0.65)
    fork_mat = make_mat("MotoFork", fork_rgb, roughness=0.20, metallic=0.85)
    chrome = make_mat("MotoChrome", (0.84, 0.86, 0.90), roughness=0.14, metallic=0.90)
    tire = make_mat("MotoTire", (0.07, 0.08, 0.09), roughness=0.88)
    headlight = make_mat("MotoHead", (0.98, 0.99, 1.0), roughness=0.08, emission=(0.98, 0.99, 1.0), emission_strength=3.6)
    taillight = make_mat("MotoTail", (0.96, 0.08, 0.10), roughness=0.10, emission=(0.96, 0.08, 0.10), emission_strength=3.0)

    # Engine block & frame tubes
    add_box("EngineBlock", (0, 0.04, 0.42), (0.28, 0.44, 0.34), dark, bevel=0.03)
    add_tube("FrameTop", (0, 0.42, 0.78), (0, -0.30, 0.68), 0.024, accent if style == "sport" else dark)
    add_tube("FrameDown", (0, 0.44, 0.74), (0, 0.16, 0.32), 0.024, dark)
    add_tube("SwingarmL", (0.11, -0.14, 0.36), (0.11, -0.68, 0.32), 0.022, dark)
    add_tube("SwingarmR", (-0.11, -0.14, 0.36), (-0.11, -0.68, 0.32), 0.022, dark)
    add_tube("Exhaust", (-0.18, 0.08, 0.30), (-0.21, -0.68, 0.44 if style == "sport" else 0.34), 0.042, chrome if style != "sport" else dark)

    # Sculpted fuel tank & side shrouds
    add_box("FuelTank", (0, 0.16, 0.78), (0.34, 0.56, 0.24), paint, bevel=0.07)
    if style == "sport":
        add_box("TankShroudL", (0.20, 0.30, 0.68), (0.06, 0.34, 0.26), accent, rot=(0.25, 0.15, 0), bevel=0.02)
        add_box("TankShroudR", (-0.20, 0.30, 0.68), (0.06, 0.34, 0.26), accent, rot=(0.25, -0.15, 0), bevel=0.02)
        add_box("BellyPan", (0, 0.10, 0.24), (0.24, 0.48, 0.12), dark, bevel=0.02)
        add_box("RiderSeat", (0, -0.26, 0.72), (0.28, 0.38, 0.09), seat_mat, bevel=0.03)
        add_box("PillionSeat", (0, -0.62, 0.84), (0.24, 0.30, 0.08), seat_mat, rot=(0.14, 0, 0), bevel=0.03)
        add_box("TailCowl", (0, -0.66, 0.78), (0.28, 0.44, 0.14), accent, rot=(0.16, 0, 0), bevel=0.03)
    else:
        add_box("SidePanel", (0, -0.20, 0.56), (0.30, 0.46, 0.20), accent, bevel=0.03)
        add_box("BenchSeat", (0, -0.36, 0.74), (0.30, 0.72, 0.12), seat_mat, bevel=0.04)
        add_box("TailFairing", (0, -0.78, 0.72), (0.24, 0.22, 0.10), paint, bevel=0.02)

    add_box("Taillight", (0, -0.88, 0.76), (0.14, 0.05, 0.07), taillight)

    # Front forks, steering & headlamp
    for sx in (-0.09, 0.09):
        add_tube(f"Fork_{sx:.2f}", (sx, 0.48, 0.88), (sx, 0.72, 0.32), 0.026 if style == "sport" else 0.022, fork_mat)

    steer = bpy.data.objects.new("Steering", None)
    steer.location = (0, 0.44, 0.96)
    bpy.context.collection.objects.link(steer)
    add_tube("Handlebar", (-0.36, -0.02, 0.02), (0.36, -0.02, 0.02), 0.017, dark, parent=steer)
    for sx in (-1, 1):
        add_tube(f"MirrorStem_{sx}", (sx * 0.24, 0, 0.03), (sx * 0.30, -0.02, 0.20), 0.007, dark, parent=steer)
        add_box(f"Mirror_{sx}", (sx * 0.32, -0.02, 0.21), (0.11, 0.03, 0.06), dark, parent=steer, bevel=0.01)

    if style == "roadster":
        add_cyl("HeadlampHousing", (0, 0.62, 0.82), 0.105, 0.11, chrome, rot=(math.pi / 2, 0, 0))
        add_cyl("HeadlampLens", (0, 0.68, 0.82), 0.09, 0.02, headlight, rot=(math.pi / 2, 0, 0))
    elif style == "sport":
        add_box("SportMask", (0, 0.64, 0.80), (0.26, 0.16, 0.20), dark, rot=(0.24, 0, 0), bevel=0.03)
        add_box("HeadlightL", (0.08, 0.72, 0.78), (0.09, 0.04, 0.07), headlight)
        add_box("HeadlightR", (-0.08, 0.72, 0.78), (0.09, 0.04, 0.07), headlight)
    else:
        add_box("BikiniCowl", (0, 0.60, 0.82), (0.28, 0.18, 0.22), paint, rot=(0.20, 0, 0), bevel=0.04)
        add_box("Headlight", (0, 0.69, 0.80), (0.18, 0.04, 0.11), headlight)

    rim_mat = fork_mat if style == "roadster" else dark
    add_torus_wheel("Wheel_Front", (0, 0.72, 0.32), 0.32, 0.065, tire, rim_mat, chrome, spokes=6)
    add_torus_wheel("Wheel_Rear", (0, -0.68, 0.32), 0.32, 0.075, tire, rim_mat, chrome, spokes=6)

    ground_and_export(filename)


def build_bicycle(filename, frame_rgb, accent_rgb=(0.14, 0.16, 0.20), tandem=False):
    clear_scene()
    frame = make_mat("BikeFrame", frame_rgb, roughness=0.28, metallic=0.45, clearcoat=0.5)
    dark = make_mat("BikeDark", accent_rgb, roughness=0.48, metallic=0.25)
    chrome = make_mat("BikeChrome", (0.82, 0.85, 0.90), roughness=0.16, metallic=0.90)
    tire = make_mat("BikeTire", (0.07, 0.08, 0.09), roughness=0.88)
    saddle = make_mat("BikeSaddle", (0.10, 0.10, 0.12), roughness=0.65)

    r_wheel = 0.34
    if not tandem:
        wy_f, wy_r = 0.56, -0.54
        bb = (0, -0.06, 0.32)
        head_top = (0, 0.38, 0.82)
        head_bot = (0, 0.44, 0.66)
        seat_top = (0, -0.20, 0.76)

        add_tube("TopTube", head_top, seat_top, 0.018, frame)
        add_tube("DownTube", head_bot, bb, 0.020, frame)
        add_tube("SeatTube", bb, seat_top, 0.018, frame)
        add_tube("HeadTube", head_bot, head_top, 0.022, frame)
        for sx in (-0.05, 0.05):
            add_tube(f"ChainStay_{sx:.2f}", bb, (sx, wy_r, r_wheel), 0.012, frame)
            add_tube(f"SeatStay_{sx:.2f}", seat_top, (sx, wy_r, r_wheel), 0.011, frame)
            add_tube(f"Fork_{sx:.2f}", head_bot, (sx, wy_f, r_wheel), 0.015, dark)

        add_tube("SeatPost", seat_top, (0, -0.23, 0.89), 0.014, dark)
        add_box("Saddle", (0, -0.23, 0.91), (0.15, 0.27, 0.06), saddle, bevel=0.02)

        steer = bpy.data.objects.new("Steering", None)
        steer.location = (0, 0.36, 0.94)
        bpy.context.collection.objects.link(steer)
        add_tube("Stem", (0, 0.02, -0.10), (0, 0, 0), 0.016, dark, parent=steer)
        add_tube("Handlebar", (-0.32, -0.02, 0.01), (0.32, -0.02, 0.01), 0.014, dark, parent=steer)

        crank = bpy.data.objects.new("Crank_Front", None)
        crank.location = bb
        bpy.context.collection.objects.link(crank)
        add_cyl("Chainring", (0.04, 0, 0), 0.095, 0.012, dark, rot=(0, math.pi / 2, 0), parent=crank)
        add_tube("CrankL", (0.05, 0, 0), (0.05, 0.14, 0), 0.011, chrome, parent=crank)
        add_tube("CrankR", (-0.05, 0, 0), (-0.05, -0.14, 0), 0.011, chrome, parent=crank)
        add_box("PedalL", (0.09, 0.14, 0), (0.09, 0.07, 0.025), dark, parent=crank)
        add_box("PedalR", (-0.09, -0.14, 0), (0.09, 0.07, 0.025), dark, parent=crank)

        add_torus_wheel("Wheel_Front", (0, wy_f, r_wheel), r_wheel, 0.036, tire, chrome, chrome, spokes=10)
        add_torus_wheel("Wheel_Rear", (0, wy_r, r_wheel), r_wheel, 0.036, tire, chrome, chrome, spokes=10)
    else:
        # True 2-person Double Tandem Bicycle: 2 saddles, 2 handlebars, 2 cranksets!
        wy_f, wy_r = 0.92, -0.92
        bb_f = (0, 0.28, 0.32)
        bb_r = (0, -0.44, 0.32)
        head_top = (0, 0.74, 0.84)
        head_bot = (0, 0.80, 0.68)
        seat_f = (0, 0.14, 0.78)
        seat_r = (0, -0.58, 0.78)

        add_tube("TopTubeF", head_top, seat_f, 0.019, frame)
        add_tube("TopTubeR", seat_f, seat_r, 0.019, frame)
        add_tube("DownTubeF", head_bot, bb_f, 0.022, frame)
        add_tube("BoomTube", bb_f, bb_r, 0.024, frame)
        add_tube("DiagTube", seat_f, bb_r, 0.018, frame)
        add_tube("SeatTubeF", bb_f, seat_f, 0.018, frame)
        add_tube("SeatTubeR", bb_r, seat_r, 0.018, frame)
        add_tube("HeadTube", head_bot, head_top, 0.023, frame)
        for sx in (-0.05, 0.05):
            add_tube(f"ChainStay_{sx:.2f}", bb_r, (sx, wy_r, r_wheel), 0.012, frame)
            add_tube(f"SeatStay_{sx:.2f}", seat_r, (sx, wy_r, r_wheel), 0.011, frame)
            add_tube(f"Fork_{sx:.2f}", head_bot, (sx, wy_f, r_wheel), 0.016, frame)

        # Two saddles
        add_tube("SeatPostF", seat_f, (0, 0.11, 0.90), 0.014, dark)
        add_box("SaddleFront", (0, 0.11, 0.92), (0.16, 0.27, 0.06), saddle, bevel=0.02)
        add_tube("SeatPostR", seat_r, (0, -0.61, 0.90), 0.014, dark)
        add_box("SaddleRear", (0, -0.61, 0.92), (0.16, 0.27, 0.06), saddle, bevel=0.02)

        # Front & Rear handlebars
        steer = bpy.data.objects.new("Steering", None)
        steer.location = (0, 0.72, 0.96)
        bpy.context.collection.objects.link(steer)
        add_tube("StemF", (0, 0.02, -0.10), (0, 0, 0), 0.016, chrome, parent=steer)
        add_tube("HandlebarFront", (-0.32, -0.02, 0.02), (0.32, -0.02, 0.02), 0.014, dark, parent=steer)

        add_tube("StokerStem", (0, 0.12, 0.85), (0, -0.10, 0.92), 0.015, chrome)
        add_tube("HandlebarRear", (-0.28, -0.10, 0.92), (0.28, -0.10, 0.92), 0.014, dark)

        # Rear cargo rack
        add_box("RearRack", (0, -0.94, 0.74), (0.18, 0.36, 0.02), dark)

        # Two separate cranksets & pedals
        for cname, loc in [("Crank_Front", bb_f), ("Crank_Rear", bb_r)]:
            crank = bpy.data.objects.new(cname, None)
            crank.location = loc
            bpy.context.collection.objects.link(crank)
            add_cyl(f"{cname}_Ring", (0.04, 0, 0), 0.095, 0.012, dark, rot=(0, math.pi / 2, 0), parent=crank)
            add_tube(f"{cname}_L", (0.05, 0, 0), (0.05, 0.14, 0), 0.011, chrome, parent=crank)
            add_tube(f"{cname}_R", (-0.05, 0, 0), (-0.05, -0.14, 0), 0.011, chrome, parent=crank)
            add_box(f"{cname}_PedL", (0.09, 0.14, 0), (0.09, 0.07, 0.025), dark, parent=crank)
            add_box(f"{cname}_PedR", (-0.09, -0.14, 0), (0.09, 0.07, 0.025), dark, parent=crank)

        add_torus_wheel("Wheel_Front", (0, wy_f, r_wheel), r_wheel, 0.036, tire, chrome, chrome, spokes=10)
        add_torus_wheel("Wheel_Rear", (0, wy_r, r_wheel), r_wheel, 0.036, tire, chrome, chrome, spokes=10)

    ground_and_export(filename)


# ==============================================================================
# 8. RAPID TECH — COMPACT CAR (Metallic Cobalt Blue 5-Door Hatchback)
# ==============================================================================
def build_rt_compact_car():
    clear_scene()
    paint = make_mat("RTBluePaint", (0.12, 0.34, 0.66), roughness=0.18, metallic=0.62, clearcoat=0.85)
    dark = make_mat("RTDarkTrim", (0.10, 0.11, 0.14), roughness=0.45, metallic=0.25)
    interior = make_mat("RTInterior", (0.16, 0.18, 0.21), roughness=0.72)
    chrome = make_mat("RTChrome", (0.82, 0.86, 0.90), roughness=0.14, metallic=0.92)
    tire = make_mat("RTTire", (0.07, 0.08, 0.09), roughness=0.88)
    glass = make_mat("RTGlass", (0.16, 0.24, 0.34), roughness=0.05, metallic=0.18, alpha=0.36)
    headlight = make_mat("RTHead", (0.98, 0.99, 1.0), roughness=0.08, emission=(0.98, 0.99, 1.0), emission_strength=3.5)
    taillight = make_mat("RTTail", (0.96, 0.08, 0.12), roughness=0.10, emission=(0.96, 0.08, 0.12), emission_strength=3.0)
    screen = make_mat("RTScreen", (0.12, 0.56, 0.96), roughness=0.15, emission=(0.14, 0.58, 0.98), emission_strength=1.5)

    # Underbody, hood, bumpers, roof
    add_box("FloorPan", (0, 0.0, 0.32), (1.68, 3.80, 0.12), dark)
    add_box("Hood", (0, 1.32, 0.86), (1.66, 1.14, 0.26), paint, rot=(0.08, 0, 0), bevel=0.06)
    add_box("FrontBumper", (0, 1.92, 0.50), (1.72, 0.26, 0.42), paint, bevel=0.05)
    add_box("FrontGrille", (0, 2.04, 0.56), (1.12, 0.06, 0.24), dark, bevel=0.015)
    add_box("RearBumper", (0, -1.86, 0.48), (1.72, 0.24, 0.38), paint, bevel=0.05)
    add_box("Roof", (0, -0.26, 1.48), (1.46, 1.88, 0.09), paint, bevel=0.04)
    add_box("Windshield", (0, 0.68, 1.22), (1.44, 0.05, 0.68), glass, rot=(0.66, 0, 0))

    # Pillars & fenders
    for sx in (-1, 1):
        add_box(f"FrontFender_{sx}", (sx * 0.82, 1.26, 0.68), (0.14, 1.16, 0.46), paint, bevel=0.03)
        add_box(f"RearFender_{sx}", (sx * 0.82, -1.26, 0.72), (0.14, 1.04, 0.52), paint, bevel=0.03)
        add_tube(f"APillar_{sx}", (sx * 0.72, 0.90, 0.94), (sx * 0.68, 0.48, 1.46), 0.032, paint)
        add_tube(f"BPillar_{sx}", (sx * 0.72, -0.22, 0.92), (sx * 0.68, -0.22, 1.46), 0.032, dark)
        add_tube(f"CPillar_{sx}", (sx * 0.72, -1.32, 0.94), (sx * 0.68, -1.08, 1.46), 0.045, paint)
        add_box(f"Headlight_{sx}", (sx * 0.66, 1.98, 0.72), (0.34, 0.08, 0.11), headlight, bevel=0.015)
        add_box(f"Taillight_{sx}", (sx * 0.64, -1.94, 0.84), (0.34, 0.08, 0.14), taillight, bevel=0.015)

    # 4 hinged opening doors
    for dname, sx, hy, dlen in [
        ("Door_FL", 1, 0.82, 0.94),
        ("Door_FR", -1, 0.82, 0.94),
        ("Door_RL", 1, -0.14, 0.86),
        ("Door_RR", -1, -0.14, 0.86),
    ]:
        piv = bpy.data.objects.new(dname, None)
        piv.location = (sx * 0.82, hy, 0.72)
        bpy.context.collection.objects.link(piv)
        add_box(f"{dname}_Panel", (0, -dlen * 0.5, 0), (0.08, dlen, 0.54), paint, parent=piv, bevel=0.02)
        add_box(f"{dname}_Glass", (-sx * 0.04, -dlen * 0.5, 0.44), (0.04, dlen * 0.84, 0.36), glass, rot=(0, sx * 0.14, 0), parent=piv)
        add_box(f"{dname}_Handle", (sx * 0.05, -dlen * 0.78, 0.14), (0.03, 0.14, 0.04), dark, parent=piv)

    # Opening rear hatchback tailgate
    tg = bpy.data.objects.new("Tailgate", None)
    tg.location = (0, -1.24, 1.46)
    bpy.context.collection.objects.link(tg)
    add_box("Tailgate_Glass", (0, -0.44, -0.24), (1.36, 0.05, 0.50), glass, rot=(-0.48, 0, 0), parent=tg)
    add_box("Tailgate_Lower", (0, -0.64, -0.66), (1.56, 0.10, 0.44), paint, parent=tg, bevel=0.03)

    # Full interior: dashboard, infotainment, steering wheel, 5 seats
    add_box("Dashboard", (0, 0.78, 0.82), (1.46, 0.42, 0.24), dark, bevel=0.02)
    add_box("Infotainment", (0, 0.58, 0.90), (0.26, 0.04, 0.15), screen)
    add_steering_wheel("Steering", (0.38, 0.52, 0.86), dark)
    add_car_seat("Seat_FL", (0.38, 0.02, 0.42), interior, dark, scale=0.88)
    add_car_seat("Seat_FR", (-0.38, 0.02, 0.42), interior, dark, scale=0.88)
    add_car_seat("Seat_RL", (0.40, -0.82, 0.44), interior, dark, scale=0.84)
    add_car_seat("Seat_RC", (0.0, -0.82, 0.44), interior, dark, scale=0.80)
    add_car_seat("Seat_RR", (-0.40, -0.82, 0.44), interior, dark, scale=0.84)

    for name, wx, wy in [
        ("Wheel_FL", 0.86, 1.24),
        ("Wheel_FR", -0.86, 1.24),
        ("Wheel_RL", 0.86, -1.22),
        ("Wheel_RR", -0.86, -1.22),
    ]:
        add_torus_wheel(name, (wx, wy, 0.33), 0.33, 0.10, tire, chrome, spokes=5)

    ground_and_export("rt_compact_car.glb")


# ==============================================================================
# 9. RAPID TECH — TECHNICAL UTILITY VAN (White van + sliding door + tool racks)
# ==============================================================================
def build_rt_utility_van():
    clear_scene()
    white = make_mat("VanWhite", (0.95, 0.96, 0.97), roughness=0.26, metallic=0.14, clearcoat=0.5)
    black = make_mat("VanBlack", (0.10, 0.11, 0.13), roughness=0.52, metallic=0.22)
    seat_mat = make_mat("VanSeat", (0.18, 0.20, 0.23), roughness=0.72)
    rack_metal = make_mat("VanRack", (0.42, 0.46, 0.52), roughness=0.35, metallic=0.75)
    case_yellow = make_mat("ToolYellow", (0.94, 0.68, 0.10), roughness=0.38, metallic=0.1)
    case_blue = make_mat("ToolBlue", (0.12, 0.46, 0.84), roughness=0.35, metallic=0.15)
    chrome = make_mat("VanAlloy", (0.78, 0.82, 0.86), roughness=0.20, metallic=0.84)
    tire = make_mat("VanTire", (0.07, 0.08, 0.09), roughness=0.88)
    glass = make_mat("VanGlass", (0.16, 0.24, 0.32), roughness=0.06, alpha=0.36)
    headlight = make_mat("VanHead", (0.98, 0.99, 1.0), roughness=0.08, emission=(0.98, 0.99, 1.0), emission_strength=3.4)
    taillight = make_mat("VanTail", (0.95, 0.08, 0.10), roughness=0.10, emission=(0.95, 0.08, 0.10), emission_strength=3.0)

    # Chassis floor & tall cargo body
    add_box("FloorPan", (0, 0.0, 0.42), (1.92, 4.72, 0.14), black)
    add_box("FrontHood", (0, 1.88, 1.02), (1.84, 0.92, 0.40), white, rot=(0.14, 0, 0), bevel=0.05)
    add_box("FrontBumper", (0, 2.38, 0.56), (1.94, 0.24, 0.44), black, bevel=0.04)
    add_box("FrontGrille", (0, 2.42, 0.82), (1.24, 0.06, 0.28), black, bevel=0.015)
    add_box("RearBumper", (0, -2.38, 0.48), (1.94, 0.20, 0.28), black, bevel=0.03)
    add_box("VanRoof", (0, -0.34, 2.10), (1.88, 3.92, 0.12), white, bevel=0.05)
    add_box("Windshield", (0, 1.48, 1.56), (1.76, 0.05, 0.86), glass, rot=(0.44, 0, 0))

    # Left solid cargo wall & right rear quarter wall (leaving opening for sliding side door)
    add_box("CargoWallLeft", (0.92, -0.78, 1.28), (0.10, 3.06, 1.56), white, bevel=0.02)
    add_box("CargoWallRightRear", (-0.92, -1.56, 1.28), (0.10, 1.48, 1.56), white, bevel=0.02)
    add_box("BulkheadDivider", (0, 0.36, 1.24), (1.78, 0.08, 1.50), black)

    # Front doors (hinged)
    for dname, sx in [("Door_FL", 1), ("Door_FR", -1)]:
        piv = bpy.data.objects.new(dname, None)
        piv.location = (sx * 0.92, 1.38, 0.94)
        bpy.context.collection.objects.link(piv)
        add_box(f"{dname}_Panel", (0, -0.48, 0), (0.09, 0.96, 0.84), white, parent=piv, bevel=0.02)
        add_box(f"{dname}_Glass", (-sx * 0.03, -0.48, 0.64), (0.04, 0.84, 0.56), glass, parent=piv)
        add_box(f"{dname}_Handle", (sx * 0.05, -0.78, 0.14), (0.03, 0.16, 0.05), black, parent=piv)

    # Right sliding side cargo door
    slide = bpy.data.objects.new("Door_SlideR", None)
    slide.location = (-0.94, -0.22, 1.26)
    bpy.context.collection.objects.link(slide)
    add_box("SlideDoor_Panel", (0, 0, 0), (0.08, 1.18, 1.50), white, parent=slide, bevel=0.02)
    add_box("SlideDoor_Handle", (-0.05, 0.42, -0.10), (0.03, 0.16, 0.05), black, parent=slide)

    # Twin rear cargo doors (hinged on left & right rear corners)
    for dname, sx in [("Door_RL", 1), ("Door_RR", -1)]:
        piv = bpy.data.objects.new(dname, None)
        piv.location = (sx * 0.90, -2.32, 1.28)
        bpy.context.collection.objects.link(piv)
        add_box(f"{dname}_Panel", (-sx * 0.45, 0, 0), (0.88, 0.09, 1.52), white, parent=piv, bevel=0.02)
        add_box(f"{dname}_Handle", (-sx * 0.78, -0.05, -0.16), (0.05, 0.04, 0.16), black, parent=piv)

    # Front cabin seats, dashboard & steering wheel
    add_box("Dashboard", (0, 1.38, 1.06), (1.72, 0.44, 0.28), black, bevel=0.02)
    add_steering_wheel("Steering", (0.48, 1.14, 1.14), black)
    add_car_seat("VanSeat_L", (0.48, 0.72, 0.66), seat_mat, black, scale=0.92)
    add_car_seat("VanSeat_R", (-0.48, 0.72, 0.66), seat_mat, black, scale=0.92)

    # Technical robotics & engineering cargo shelves + yellow/blue equipment cases
    add_box("ToolShelfLeft", (0.64, -1.02, 1.16), (0.42, 2.18, 0.06), rack_metal)
    add_box("ToolShelfLeftTop", (0.64, -1.02, 1.62), (0.42, 2.18, 0.06), rack_metal)
    add_box("ToolShelfLeftLow", (0.64, -1.02, 0.72), (0.42, 2.18, 0.06), rack_metal)
    add_box("RoboticsCase1", (0.62, -0.45, 0.92), (0.36, 0.56, 0.34), case_yellow, bevel=0.02)
    add_box("RoboticsCase2", (0.62, -1.15, 0.92), (0.36, 0.52, 0.32), black, bevel=0.02)
    add_box("RoboticsCase3", (0.62, -1.75, 1.38), (0.34, 0.48, 0.30), case_blue, bevel=0.02)
    add_box("EquipmentCrate", (-0.42, -1.65, 0.74), (0.58, 0.72, 0.46), black, bevel=0.02)
    add_box("ToolCaseTop", (-0.42, -1.65, 1.08), (0.46, 0.52, 0.20), case_yellow, bevel=0.02)

    for sx in (-1, 1):
        add_box(f"Headlight_{sx}", (sx * 0.74, 2.36, 0.88), (0.32, 0.08, 0.16), headlight, bevel=0.015)
        add_box(f"Taillight_{sx}", (sx * 0.84, -2.36, 0.96), (0.14, 0.06, 0.42), taillight, bevel=0.015)

    for name, wx, wy in [
        ("Wheel_FL", 0.94, 1.52),
        ("Wheel_FR", -0.94, 1.52),
        ("Wheel_RL", 0.94, -1.48),
        ("Wheel_RR", -0.94, -1.48),
    ]:
        add_torus_wheel(name, (wx, wy, 0.38), 0.38, 0.12, tire, chrome, spokes=5)

    ground_and_export("rt_utility_van.glb")


# ==============================================================================
# MAIN: GENERATE ALL 14 GROUP 2 VEHICLES
# ==============================================================================
if __name__ == "__main__":
    # GECT Thrissur Batch 2 (2)
    build_gect_campus_buggy()
    build_gect_campus_shuttle()

    # Rapid Tech Batch 1 (5)
    build_modern_electric_scooter("rt_electric_scooter.glb", (0.08, 0.42, 0.82), (0.10, 0.12, 0.16))
    build_motorcycle("rt_commuter_motorcycle.glb", (0.12, 0.13, 0.16), (0.80, 0.14, 0.16), style="commuter")
    build_motorcycle("rt_sport_motorcycle.glb", (0.12, 0.13, 0.15), (0.82, 0.14, 0.16), fork_rgb=(0.86, 0.68, 0.18), style="sport")
    build_bicycle("rt_standard_bicycle.glb", (0.12, 0.14, 0.18), (0.10, 0.46, 0.84), tandem=False)
    build_bicycle("rt_tandem_bicycle.glb", (0.76, 0.10, 0.14), (0.12, 0.12, 0.14), tandem=True)

    # Rapid Tech Batch 2 (2)
    build_rt_compact_car()
    build_rt_utility_van()

    # Hugga Mug Cafe Batch 1 (5)
    build_retro_scooter("hm_retro_scooter.glb")
    build_modern_electric_scooter("hm_electric_scooter.glb", (0.28, 0.38, 0.48), (0.10, 0.12, 0.15))
    build_motorcycle("hm_motorcycle.glb", (0.10, 0.24, 0.16), (0.12, 0.13, 0.15), fork_rgb=(0.76, 0.64, 0.28), style="roadster")
    build_bicycle("hm_standard_bicycle.glb", (0.26, 0.34, 0.20), (0.12, 0.13, 0.14), tandem=False)
    build_bicycle("hm_tandem_bicycle.glb", (0.58, 0.10, 0.14), (0.14, 0.12, 0.12), tandem=True)

    print("ALL 14 GROUP 2 VEHICLE GLBS BUILT SUCCESSFULLY!")
